'use client'

import { useState } from 'react'
import { Utensils, Loader2 } from 'lucide-react'

interface FourBallPlayer {
  id: string
  name: string
  handicap: number
  isGuest: boolean
  bookingId: string
  memberNumber: string | null
  profileImageUrl: string | null
}

interface FourBallGroup {
  id: string
  teeTime: string | null
  players: FourBallPlayer[]
}

interface MealOrdersPDFProps {
  groups: FourBallGroup[]
  outingName: string
  outingDate?: string
  mealsByBookingId: Record<string, { memberMeals: string; guestMeals: string; guests: string }>
  asMenuItem?: boolean
}

export function MealOrdersPDF({ groups, outingName, outingDate, mealsByBookingId, asMenuItem }: MealOrdersPDFProps) {
  const [isGenerating, setIsGenerating] = useState(false)

  const generatePDF = async () => {
    if (!groups || groups.length === 0) return
    setIsGenerating(true)

    try {
      const jsPDF = (await import('jspdf')).default
      const { default: autoTable } = await import('jspdf-autotable')

      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })

      // Header
      doc.setFontSize(16)
      doc.setFont('helvetica', 'bold')
      doc.text('Kitchen Meal Orders', 20, 18)

      doc.setFontSize(10)
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(100, 100, 100)
      const dateStr = outingDate
        ? new Date(outingDate).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
        : ''
      doc.text(`${outingName}${dateStr ? ' — ' + dateStr : ''}`, 20, 24)
      doc.setTextColor(0, 0, 0)

      // Build table rows in group order
      const tableBody: string[][] = []
      const specialRequests: string[] = []

      for (let gi = 0; gi < groups.length; gi++) {
        const group = groups[gi]
        const groupLabel = `Group ${gi + 1}${group.teeTime ? ' (' + group.teeTime + ')' : ''}`

        for (const player of group.players) {
          const bookingData = mealsByBookingId[player.bookingId]
          if (!bookingData) continue

          const memberMeals = JSON.parse(bookingData.memberMeals || '{}')
          const guestMeals = JSON.parse(bookingData.guestMeals || '[]')
          const guests = JSON.parse(bookingData.guests || '[]')

          let starter = ''
          let main = ''
          let dessert = ''
          let requests = ''

          if (player.isGuest) {
            const guestIndex = guests.findIndex((g: any) => g.name === player.name)
            const guestMeal = guestIndex >= 0 ? guestMeals[guestIndex] : null
            if (guestMeal) {
              starter = guestMeal.starter || ''
              main = guestMeal.mainCourse || ''
              dessert = guestMeal.dessert || ''
              requests = guestMeal.specialRequests || ''
            }
          } else {
            starter = memberMeals.starter || ''
            main = memberMeals.mainCourse || ''
            dessert = memberMeals.dessert || ''
            requests = memberMeals.specialRequests || ''
          }

          if (requests.trim()) {
            specialRequests.push(`${player.name}: ${requests.trim()}`)
          }

          tableBody.push([
            groupLabel,
            player.name + (player.isGuest ? ' (G)' : ''),
            starter,
            main,
            dessert,
          ])
        }
      }

      if (tableBody.length === 0) {
        doc.setFontSize(12)
        doc.text('No meal orders found.', 20, 40)
        doc.save(`${outingName.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_meal_orders.pdf`)
        return
      }

      // Main table
      autoTable(doc, {
        startY: 30,
        head: [['Group', 'Name', 'Starter', 'Main', 'Dessert']],
        body: tableBody,
        theme: 'grid',
        styles: { fontSize: 8, cellPadding: 2 },
        headStyles: { fillColor: [34, 97, 60], textColor: 255, fontStyle: 'bold' },
        columnStyles: {
          0: { cellWidth: 28, fontStyle: 'bold' },
          1: { cellWidth: 32 },
        },
        margin: { left: 10, right: 10 },
        didParseCell: (data: any) => {
          // Only show group label on first player in each group
          if (data.column.index === 0 && data.section === 'body') {
            const rowIndex = data.row.index
            if (rowIndex > 0 && tableBody[rowIndex]?.[0] === tableBody[rowIndex - 1]?.[0]) {
              data.cell.text = ['']
            }
          }
        },
      })

      let nextY = (doc as any).lastAutoTable?.finalY + 10 || 200

      // Special requests section
      if (specialRequests.length > 0) {
        if (nextY > 260) { doc.addPage(); nextY = 20 }

        doc.setFontSize(12)
        doc.setFont('helvetica', 'bold')
        doc.text('Special Dietary Requirements', 10, nextY)
        nextY += 7

        doc.setFontSize(9)
        doc.setFont('helvetica', 'normal')
        for (const req of specialRequests) {
          if (nextY > 280) { doc.addPage(); nextY = 20 }
          doc.text(`• ${req}`, 12, nextY)
          nextY += 5
        }
        nextY += 5
      }

      // Meal totals summary
      const totals = { starter: {} as Record<string, number>, main: {} as Record<string, number>, dessert: {} as Record<string, number> }
      for (const row of tableBody) {
        if (row[2]) totals.starter[row[2]] = (totals.starter[row[2]] || 0) + 1
        if (row[3]) totals.main[row[3]] = (totals.main[row[3]] || 0) + 1
        if (row[4]) totals.dessert[row[4]] = (totals.dessert[row[4]] || 0) + 1
      }

      if (nextY > 240) { doc.addPage(); nextY = 20 }

      doc.setFontSize(12)
      doc.setFont('helvetica', 'bold')
      doc.text('Meal Totals', 10, nextY)
      nextY += 7

      const summaryRows: string[][] = []
      const addTotals = (label: string, counts: Record<string, number>) => {
        for (const [name, count] of Object.entries(counts).sort((a, b) => b[1] - a[1])) {
          summaryRows.push([label, name, count.toString()])
          label = ''
        }
      }
      addTotals('Starter', totals.starter)
      addTotals('Main', totals.main)
      addTotals('Dessert', totals.dessert)

      if (summaryRows.length > 0) {
        autoTable(doc, {
          startY: nextY,
          head: [['Course', 'Meal', 'Qty']],
          body: summaryRows,
          theme: 'grid',
          styles: { fontSize: 9, cellPadding: 2 },
          headStyles: { fillColor: [34, 97, 60], textColor: 255, fontStyle: 'bold' },
          columnStyles: {
            0: { cellWidth: 25, fontStyle: 'bold' },
            2: { cellWidth: 15, halign: 'center' as const },
          },
          margin: { left: 10, right: 10 },
        })
      }

      const fileName = `${outingName.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_meal_orders.pdf`
      const blob = doc.output('blob')
      const file = new File([blob], fileName, { type: 'application/pdf' })

      const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)
      if (isMobile && typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: fileName })
      } else {
        doc.save(fileName)
      }

    } catch (error) {
      console.error('Error generating meal orders PDF:', error)
      alert('Error generating meal orders PDF. Please try again.')
    } finally {
      setIsGenerating(false)
    }
  }

  if (asMenuItem) {
    return (
      <button
        onClick={generatePDF}
        disabled={isGenerating || !groups || groups.length === 0}
        className="relative flex cursor-default select-none items-center rounded-sm px-2 py-2.5 text-sm outline-none transition-colors hover:bg-accent focus:bg-accent disabled:opacity-50 w-full min-h-[44px]"
      >
        {isGenerating ? (
          <Loader2 className="w-4 h-4 mr-3 animate-spin" />
        ) : (
          <Utensils className="w-4 h-4 mr-3 flex-shrink-0" />
        )}
        <div className="text-left">
          <div className="font-medium">Meal Orders</div>
          <div className="text-xs text-muted-foreground">Kitchen sheet by group order</div>
        </div>
      </button>
    )
  }

  return null
}
