'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { PoundSterling, CreditCard, AlertTriangle, ChevronDown, CheckCircle, Download, Loader2 } from 'lucide-react'
import { sharePdf } from '@/lib/share-pdf'

export interface OwedBookingRow {
  id: string
  member: string
  outingId: string
  outingName: string
  outingDate: string
  amount: number
  reference: string | null
}

export interface SubsMemberRow {
  id: string
  name: string
  memberNumber: string
  paid: boolean
  paidDate: string | null
  /** Upcoming golf-outing bookings / captain's-pick interest, as display strings */
  upcoming: string[]
}

const tileCard =
  'shadow-lg border-0 bg-white/80 backdrop-blur-sm hover:shadow-xl transition-all duration-300 cursor-pointer'
const tileHeader = 'text-white rounded-t-lg p-1.5 sm:p-3 lg:p-4'
const tileTitle = 'text-[10px] sm:text-sm font-medium flex items-center justify-center'
const tileContent = 'p-1.5 sm:p-4 lg:p-6 text-center'
const tileValue = 'text-sm sm:text-2xl lg:text-3xl font-bold text-gray-900'
const tileLabel = 'text-[9px] sm:text-sm text-gray-600 truncate'

/** "Owed" stat tile - opens a per-outing breakdown of unpaid booking money. */
export function OwedStatCard({ bookings }: { bookings: OwedBookingRow[] }) {
  const [open, setOpen] = useState(false)
  const [generating, setGenerating] = useState(false)
  const total = bookings.reduce((sum, b) => sum + b.amount, 0)

  // Group by outing, earliest event first
  const groups = new Map<string, { outingName: string; outingDate: string; rows: OwedBookingRow[] }>()
  for (const b of [...bookings].sort((a, z) => a.outingDate.localeCompare(z.outingDate))) {
    const g = groups.get(b.outingId) ?? { outingName: b.outingName, outingDate: b.outingDate, rows: [] }
    g.rows.push(b)
    groups.set(b.outingId, g)
  }

  const downloadPdf = async () => {
    setGenerating(true)
    try {
      const jsPDF = (await import('jspdf')).default
      const { default: autoTable } = await import('jspdf-autotable')
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })

      doc.setFontSize(16)
      doc.setFont('helvetica', 'bold')
      doc.text('Money Owed Report', 20, 18)
      doc.setFontSize(10)
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(100, 100, 100)
      doc.text(
        `Irish Golf Society Scotland — generated ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} — total owed £${total.toFixed(2)}`,
        20,
        24
      )
      doc.setTextColor(0, 0, 0)

      type PdfCell = string | { content: string; colSpan?: number; styles?: Record<string, unknown> }
      const body: PdfCell[][] = []
      for (const group of Array.from(groups.values())) {
        const subtotal = group.rows.reduce((sum, r) => sum + r.amount, 0)
        const dateStr = new Date(group.outingDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
        body.push([
          {
            content: `${group.outingName} — ${dateStr}`,
            colSpan: 3,
            styles: { fillColor: [230, 240, 230], fontStyle: 'bold' },
          },
        ])
        for (const row of group.rows) {
          body.push([row.member, row.reference ?? '', `£${row.amount.toFixed(2)}`])
        }
        body.push([
          { content: 'Subtotal', colSpan: 2, styles: { fontStyle: 'bold', halign: 'right' } },
          { content: `£${subtotal.toFixed(2)}`, styles: { fontStyle: 'bold' } },
        ])
      }
      body.push([
        { content: 'TOTAL OWED', colSpan: 2, styles: { fontStyle: 'bold', halign: 'right', fillColor: [250, 230, 230] } },
        { content: `£${total.toFixed(2)}`, styles: { fontStyle: 'bold', fillColor: [250, 230, 230] } },
      ])

      autoTable(doc, {
        startY: 30,
        head: [['Member', 'Payment reference', 'Amount']],
        body: body as never,
        theme: 'grid',
        headStyles: { fillColor: [22, 101, 52] },
        styles: { fontSize: 9, cellPadding: 1.5 },
        columnStyles: { 2: { halign: 'right', cellWidth: 25 } },
      })

      await sharePdf(doc, `money-owed-${new Date().toISOString().split('T')[0]}.pdf`, 'Money Owed Report')
    } finally {
      setGenerating(false)
    }
  }

  return (
    <>
      <Card
        className={tileCard}
        title="Unpaid booking money across all outings — tap for the breakdown"
        onClick={() => setOpen(true)}
        data-testid="owed-stat"
      >
        <CardHeader className={`bg-gradient-to-r from-red-600 to-rose-600 ${tileHeader}`}>
          <CardTitle className={tileTitle}>
            <PoundSterling className="w-3 h-3 sm:w-4 sm:h-4 mr-0.5 sm:mr-2" />
            <span className="hidden sm:inline">Owed</span>
          </CardTitle>
        </CardHeader>
        <CardContent className={tileContent}>
          <div className={tileValue}>£{total.toFixed(0)}</div>
          <p className={tileLabel}>Owed</p>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Money owed — £{total.toFixed(2)}</DialogTitle>
            <DialogDescription>
              Bookings with payment still pending, grouped by outing
            </DialogDescription>
          </DialogHeader>
          {bookings.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="w-full h-10"
              onClick={downloadPdf}
              disabled={generating}
              data-testid="owed-pdf-button"
            >
              {generating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
              Share / Download PDF report
            </Button>
          )}
          {bookings.length === 0 ? (
            <p className="text-sm text-gray-500 py-6 text-center">Nothing owed — all bookings are paid. 🎉</p>
          ) : (
            <div className="space-y-4" data-testid="owed-breakdown">
              {Array.from(groups.entries()).map(([outingId, group]) => {
                const subtotal = group.rows.reduce((sum, r) => sum + r.amount, 0)
                return (
                  <div key={outingId}>
                    <div className="flex items-center justify-between gap-2 pb-1 border-b border-gray-200">
                      <Link
                        href={`/admin/bookings/${outingId}`}
                        className="text-sm font-semibold text-green-700 hover:underline truncate"
                      >
                        {group.outingName}
                      </Link>
                      <span className="text-xs text-gray-500 whitespace-nowrap">
                        {new Date(group.outingDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                        {' · '}
                        <span className="font-bold text-red-700">£{subtotal.toFixed(2)}</span>
                      </span>
                    </div>
                    <div className="divide-y divide-gray-100">
                      {group.rows.map(row => (
                        <div key={row.id} className="flex items-center justify-between gap-2 py-1.5">
                          <div className="min-w-0">
                            <p className="text-sm text-gray-900 truncate">{row.member}</p>
                            {row.reference && (
                              <p className="text-[10px] text-gray-400 font-mono">{row.reference}</p>
                            )}
                          </div>
                          <span className="text-sm font-semibold text-red-700 whitespace-nowrap">
                            £{row.amount.toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

/**
 * "Subs Paid" stat tile - opens a paid/unpaid breakdown. Unpaid members who
 * are booked on a golf outing or interested in a captain's pick are flagged
 * first: they're active this season and need chasing (members can lapse a
 * year and come back, so plain "unpaid" isn't a to-do list by itself).
 */
export function SubsStatCard({
  members,
  totalMembers,
}: {
  members: SubsMemberRow[]
  totalMembers: number
}) {
  const [open, setOpen] = useState(false)
  const paid = members.filter(m => m.paid)
  const unpaidActive = members.filter(m => !m.paid && m.upcoming.length > 0)
  const unpaidInactive = members.filter(m => !m.paid && m.upcoming.length === 0)

  return (
    <>
      <Card
        className={tileCard}
        title="Members who've paid this year's subs — tap for the breakdown, including unpaid members with upcoming bookings"
        onClick={() => setOpen(true)}
        data-testid="subs-stat"
      >
        <CardHeader className={`bg-gradient-to-r from-teal-600 to-cyan-600 ${tileHeader}`}>
          <CardTitle className={tileTitle}>
            <CreditCard className="w-3 h-3 sm:w-4 sm:h-4 mr-0.5 sm:mr-2" />
            <span className="hidden sm:inline">Subs Paid</span>
          </CardTitle>
        </CardHeader>
        <CardContent className={tileContent}>
          <div className={tileValue}>
            {paid.length}
            <span className="text-[10px] sm:text-base text-gray-500">/{totalMembers}</span>
          </div>
          <p className={tileLabel}>Subs</p>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Subscriptions — {paid.length} of {totalMembers} paid</DialogTitle>
            <DialogDescription>
              Unpaid members who booked or registered captain&apos;s-pick interest this
              subscription year (1 Jan – 31 Dec, past events included) are listed first
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4" data-testid="subs-breakdown">
            {/* The important list: unpaid but active this season */}
            <div>
              <p className="text-sm font-semibold text-red-800 flex items-center gap-1.5 pb-1 border-b border-red-200">
                <AlertTriangle className="w-4 h-4" />
                Unpaid subs but booked / interested ({unpaidActive.length})
              </p>
              {unpaidActive.length === 0 ? (
                <p className="text-xs text-gray-500 py-2">
                  Nobody — everyone taking part this season has paid up. 🎉
                </p>
              ) : (
                <div className="divide-y divide-gray-100" data-testid="unpaid-active-list">
                  {unpaidActive.map(m => (
                    <div key={m.id} className="py-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium text-gray-900 truncate">{m.name}</p>
                        <span className="text-[10px] text-gray-400 whitespace-nowrap">{m.memberNumber}</span>
                      </div>
                      <p className="text-xs text-red-700 truncate">{m.upcoming.join(' · ')}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Unpaid with no upcoming activity - may simply be sitting the year out */}
            <details className="group">
              <summary className="cursor-pointer list-none text-sm font-semibold text-gray-700 flex items-center justify-between pb-1 border-b border-gray-200">
                <span>Unpaid — no bookings this year ({unpaidInactive.length})</span>
                <ChevronDown className="w-4 h-4 text-gray-400 group-open:rotate-180 transition-transform" />
              </summary>
              <div className="divide-y divide-gray-100">
                {unpaidInactive.map(m => (
                  <div key={m.id} className="flex items-center justify-between gap-2 py-1.5">
                    <p className="text-sm text-gray-700 truncate">{m.name}</p>
                    <span className="text-[10px] text-gray-400 whitespace-nowrap">{m.memberNumber}</span>
                  </div>
                ))}
              </div>
            </details>

            {/* Paid */}
            <details className="group">
              <summary className="cursor-pointer list-none text-sm font-semibold text-gray-700 flex items-center justify-between pb-1 border-b border-gray-200">
                <span className="flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4 text-green-600" />
                  Paid ({paid.length})
                </span>
                <ChevronDown className="w-4 h-4 text-gray-400 group-open:rotate-180 transition-transform" />
              </summary>
              <div className="divide-y divide-gray-100">
                {paid.map(m => (
                  <div key={m.id} className="flex items-center justify-between gap-2 py-1.5">
                    <p className="text-sm text-gray-700 truncate">{m.name}</p>
                    <span className="text-[10px] text-gray-400 whitespace-nowrap">
                      {m.paidDate
                        ? new Date(m.paidDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
                        : m.memberNumber}
                    </span>
                  </div>
                ))}
              </div>
            </details>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
