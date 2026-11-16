/**
 * Seating plan PDFs, built in the browser with jsPDF (loaded on demand).
 *
 * - Plan pack: table diagrams with numbered seats and names, meals and dietary notes
 *   by seat (for the venue), and an A to Z "find your seat" list for the door.
 * - Place cards: fold-over tent cards, 8 per A4, name readable from both sides.
 *
 * Every page carries the plan version and who saved it, so an old printout is obvious.
 */
import { seatPositions, surnameSortKey, type SeatingTable, type Assignments } from '@/lib/seating'

export interface PdfPerson {
  key: string
  bookingId: string
  name: string
  isGuest: boolean
  hostName: string
  meals: { starter: string; main: string; dessert: string }
  dietary: string
}

export interface PdfInput {
  outing: { name: string; date: string; time?: string | null; venue?: string | null; dressCode?: string | null }
  tables: SeatingTable[]
  people: PdfPerson[]
  assignments: Assignments
  version: number
  updatedAt?: string | null
  updatedByName?: string | null
}

const PARTY_RGB: [number, number, number][] = [
  [187, 247, 208], [191, 219, 254], [254, 215, 170], [233, 213, 255], [254, 202, 202],
  [167, 243, 208], [253, 230, 138], [199, 210, 254], [251, 207, 232], [204, 251, 241],
]

export function partyColourIndex(bookingIds: string[]): Map<string, number> {
  return new Map(bookingIds.map((id, i) => [id, i % PARTY_RGB.length]))
}

function stamp(input: PdfInput): string {
  const when = input.updatedAt
    ? new Date(input.updatedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : 'not yet saved'
  return `Version ${input.version} · updated ${when}${input.updatedByName ? ` by ${input.updatedByName}` : ''}`
}

function eventLine(input: PdfInput): string {
  const date = new Date(input.outing.date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })
  return [date, input.outing.time, input.outing.venue, input.outing.dressCode ? `Dress: ${input.outing.dressCode}` : null]
    .filter(Boolean)
    .join('  ·  ')
}

function seatedAt(input: PdfInput) {
  const byPerson = new Map(input.people.map(p => [p.key, p]))
  const grid = new Map<string, (PdfPerson | null)[]>()
  for (const t of input.tables) grid.set(t.id, Array(t.seats).fill(null))
  for (const [key, ref] of Object.entries(input.assignments)) {
    const person = byPerson.get(key)
    const row = grid.get(ref.tableId)
    if (person && row && ref.seat < row.length) row[ref.seat] = person
  }
  return grid
}

function addFooters(doc: any, input: PdfInput) {
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    const w = doc.internal.pageSize.getWidth()
    const h = doc.internal.pageSize.getHeight()
    doc.setFontSize(7)
    doc.setTextColor(120)
    doc.text(stamp(input), 10, h - 6)
    doc.text(`Page ${i} of ${pages}`, w - 10, h - 6, { align: 'right' })
  }
  doc.setTextColor(0)
}

function fitText(doc: any, text: string, maxWidth: number): string {
  if (doc.getTextWidth(text) <= maxWidth) return text
  let t = text
  while (t.length > 1 && doc.getTextWidth(`${t}…`) > maxWidth) t = t.slice(0, -1)
  return `${t}…`
}

/** Plan pack: diagrams, meals by seat, A to Z. */
export async function buildSeatingPack(input: PdfInput) {
  const { default: jsPDF } = await import('jspdf')
  const { default: autoTable } = await import('jspdf-autotable')
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const grid = seatedAt(input)
  const colours = partyColourIndex(Array.from(new Set(input.people.map(p => p.bookingId))))
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()

  // --- 1. Table plan: 6 tables per landscape page
  const cols = 3
  const rows = 2
  const cellW = (pageW - 20) / cols
  const cellH = (pageH - 34) / rows
  const header = (title: string) => {
    doc.setFontSize(15)
    doc.setFont('helvetica', 'bold')
    doc.text(`${input.outing.name} - ${title}`, 10, 13)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(90)
    doc.text(eventLine(input), 10, 19)
    doc.setTextColor(0)
  }

  if (input.tables.length === 0) {
    header('Seating plan')
    doc.setFontSize(11)
    doc.text('No tables have been set up yet.', 10, 35)
  }
  input.tables.forEach((table, index) => {
    const slot = index % (cols * rows)
    if (slot === 0) {
      if (index > 0) doc.addPage()
      header('Seating plan')
    }
    const cx0 = 10 + (slot % cols) * cellW
    const cy0 = 25 + Math.floor(slot / cols) * cellH
    const seats = grid.get(table.id) || []
    const seatedCount = seats.filter(Boolean).length

    doc.setDrawColor(210)
    doc.roundedRect(cx0 + 1, cy0 + 1, cellW - 2, cellH - 2, 2, 2)
    doc.setFontSize(10)
    doc.setFont('helvetica', 'bold')
    doc.text(fitText(doc, table.name, cellW - 30), cx0 + 4, cy0 + 7)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(110)
    doc.text(`${seatedCount}/${table.seats}`, cx0 + cellW - 4, cy0 + 7, { align: 'right' })
    doc.setTextColor(0)

    // Diagram
    const box = 38
    const bx = cx0 + 4
    const by = cy0 + 10
    doc.setDrawColor(120)
    doc.setFillColor(245, 245, 240)
    if (table.shape === 'round') {
      doc.circle(bx + box / 2, by + box / 2, box * 0.27, 'FD')
    } else {
      doc.rect(bx + box * 0.1, by + box * 0.32, box * 0.8, box * 0.36, 'FD')
    }
    seatPositions(table.shape, table.seats).forEach((pos, seat) => {
      const person = seats[seat]
      const sx = bx + pos.x * box
      const sy = by + pos.y * box
      if (person) {
        const [r, g, b] = PARTY_RGB[colours.get(person.bookingId) ?? 0]
        doc.setFillColor(r, g, b)
      } else {
        doc.setFillColor(255, 255, 255)
      }
      doc.setDrawColor(90)
      doc.circle(sx, sy, 2.6, 'FD')
      doc.setFontSize(5.5)
      doc.text(String(seat + 1), sx, sy + 0.9, { align: 'center' })
    })

    // Names list beside the diagram
    const lx = bx + box + 4
    const maxW = cx0 + cellW - 3 - lx
    const lineH = Math.min(3.6, (cellH - 14) / Math.max(table.seats, 1))
    doc.setFontSize(Math.min(7.5, lineH * 2.1))
    seats.forEach((person, seat) => {
      const y = by + 2 + seat * lineH
      const label = person ? `${seat + 1}. ${person.name}${person.isGuest ? ` (guest of ${person.hostName.split(' ')[0]})` : ''}` : `${seat + 1}. -`
      doc.setTextColor(person ? 0 : 160)
      doc.text(fitText(doc, label, maxW), lx, y)
    })
    doc.setTextColor(0)
  })

  // --- 2. Meals and dietary notes by seat (portrait reads better as a table)
  doc.addPage('a4', 'portrait')
  doc.setFontSize(15)
  doc.setFont('helvetica', 'bold')
  doc.text(`${input.outing.name} - Meals by table`, 10, 13)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(90)
  doc.text(eventLine(input), 10, 19)
  doc.setTextColor(0)
  let y = 24
  for (const table of input.tables) {
    const seats = grid.get(table.id) || []
    const body = seats
      .map((p, seat) => (p ? [String(seat + 1), p.name, p.meals.starter, p.meals.main, p.meals.dessert, p.dietary] : null))
      .filter(Boolean) as string[][]
    if (body.length === 0) continue
    autoTable(doc, {
      startY: y,
      head: [[{ content: table.name, colSpan: 6, styles: { halign: 'left', fillColor: [21, 128, 61] } }], ['Seat', 'Name', 'Starter', 'Main', 'Dessert', 'Dietary / notes']],
      body,
      styles: { fontSize: 8, cellPadding: 1.5 },
      headStyles: { fillColor: [22, 101, 52] },
      columnStyles: { 0: { cellWidth: 10, halign: 'center' }, 1: { cellWidth: 38 } },
      margin: { left: 10, right: 10, bottom: 12 },
    })
    y = (doc as any).lastAutoTable.finalY + 6
  }
  // People booked but not yet given a seat: still on the meal order, flagged so the venue
  // and the organiser can see the plan is not finished
  const notSeated = input.people.filter(p => !input.assignments[p.key])
  if (notSeated.length > 0) {
    autoTable(doc, {
      startY: y,
      head: [
        [{ content: `Not seated yet (${notSeated.length}) - still to be given a seat`, colSpan: 6, styles: { halign: 'left', fillColor: [217, 119, 6] } }],
        ['', 'Name', 'Starter', 'Main', 'Dessert', 'Dietary / notes'],
      ],
      body: notSeated.map(p => [
        '-',
        p.isGuest ? `${p.name} (guest of ${p.hostName} - sits with them)` : p.name,
        p.meals.starter, p.meals.main, p.meals.dessert, p.dietary,
      ]),
      styles: { fontSize: 8, cellPadding: 1.5, fillColor: [255, 247, 237] },
      headStyles: { fillColor: [180, 83, 9] },
      columnStyles: { 0: { cellWidth: 10, halign: 'center' }, 1: { cellWidth: 38 } },
      margin: { left: 10, right: 10, bottom: 12 },
    })
    y = (doc as any).lastAutoTable.finalY + 6
  }
  if (y === 24) {
    doc.setFontSize(10)
    doc.text('Nobody is booked yet.', 10, 30)
  }

  // --- 3. A to Z find-your-seat list
  doc.addPage('a4', 'portrait')
  doc.setFontSize(15)
  doc.setFont('helvetica', 'bold')
  doc.text(`${input.outing.name} - Find your seat`, 10, 13)
  doc.setFont('helvetica', 'normal')
  const tableName = new Map(input.tables.map(t => [t.id, t.name]))
  const azRows = [...input.people]
    .sort((a, b) => surnameSortKey(a.name).localeCompare(surnameSortKey(b.name)))
    .map(p => {
      const ref = input.assignments[p.key]
      return [p.name, ref ? tableName.get(ref.tableId) || '' : 'Not yet seated', ref ? String(ref.seat + 1) : '']
    })
  autoTable(doc, {
    startY: 19,
    head: [['Name', 'Table', 'Seat']],
    body: azRows,
    styles: { fontSize: 10, cellPadding: 2 },
    headStyles: { fillColor: [22, 101, 52] },
    columnStyles: { 2: { cellWidth: 16, halign: 'center' } },
    margin: { left: 10, right: 10, bottom: 12 },
  })

  addFooters(doc, input)
  return doc
}

/** Fold-over place cards for everyone seated, in table and seat order. */
export async function buildPlaceCards(input: PdfInput) {
  const { default: jsPDF } = await import('jspdf')
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const grid = seatedAt(input)
  const cards: { name: string; table: string }[] = []
  for (const t of input.tables) {
    for (const p of grid.get(t.id) || []) if (p) cards.push({ name: p.name, table: t.name })
  }

  const cols = 2
  const rows = 4
  const margin = 10
  const w = (210 - margin * 2) / cols
  const h = (297 - margin * 2 - 6) / rows

  if (cards.length === 0) {
    doc.setFontSize(12)
    doc.text('Nobody is seated yet, so there are no place cards to print.', margin, 20)
  }
  cards.forEach((card, i) => {
    const slot = i % (cols * rows)
    if (slot === 0 && i > 0) doc.addPage()
    const x = margin + (slot % cols) * w
    const y = margin + Math.floor(slot / cols) * h
    const mid = y + h / 2
    const cx = x + w / 2

    doc.setDrawColor(200)
    doc.setLineDashPattern([], 0)
    doc.rect(x, y, w, h)
    doc.setLineDashPattern([1.5, 1.5], 0)
    doc.line(x, mid, x + w, mid) // fold here
    doc.setLineDashPattern([], 0)

    // Size the name to fit the card width
    doc.setFont('helvetica', 'bold')
    let size = 22
    doc.setFontSize(size)
    while (size > 11 && doc.getTextWidth(card.name) > w - 10) {
      size -= 1
      doc.setFontSize(size)
    }
    // Front (lower half, upright)
    doc.text(card.name, cx, mid + h / 4, { align: 'center' })
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor(90)
    doc.text(card.table, cx, mid + h / 4 + 8, { align: 'center' })
    // Back (upper half, upside down so it reads from the other side once folded)
    doc.setTextColor(0)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(size)
    const nameW = doc.getTextWidth(card.name)
    doc.text(card.name, cx + nameW / 2, mid - h / 4, { angle: 180 })
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor(90)
    const tableW = doc.getTextWidth(card.table)
    doc.text(card.table, cx + tableW / 2, mid - h / 4 - 8, { angle: 180 })
    doc.setTextColor(0)
  })

  addFooters(doc, input)
  return doc
}

export function seatingFileName(outingName: string, version: number, kind: 'plan' | 'place-cards'): string {
  const slug = outingName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return `${slug}-${kind === 'plan' ? 'seating-plan' : 'place-cards'}-v${version}.pdf`
}
