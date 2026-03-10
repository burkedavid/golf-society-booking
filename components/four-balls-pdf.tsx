'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { FileText, Loader2 } from 'lucide-react'
import { calculatePlayingHandicap } from '@/lib/stableford'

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

interface CourseSetup {
  courseName: string
  teeName: string
  par: number
  courseRating: number | null
  slopeRating: number | null
}

interface FourBallsPDFProps {
  groups: FourBallGroup[]
  outingName: string
  outingDate?: string
  outingVenue?: string
  courseSetup?: CourseSetup | null
  asMenuItem?: boolean
}

export function FourBallsPDF({ groups, outingName, outingDate, outingVenue, courseSetup, asMenuItem }: FourBallsPDFProps) {
  const [isGenerating, setIsGenerating] = useState(false)

  const generatePDF = async () => {
    if (!groups || groups.length === 0) return
    setIsGenerating(true)

    try {
      const jsPDF = (await import('jspdf')).default
      const autoTable = (await import('jspdf-autotable')).default

      // A4 portrait — fewer pages to print
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })

      // A4 portrait = 210 x 297 mm
      const pageW = 210

      // Colours
      const purple: [number, number, number] = [124, 58, 237]
      const textColor: [number, number, number] = [31, 41, 55]
      const lightGray: [number, number, number] = [243, 244, 246]

      // Header bar
      doc.setFillColor(purple[0], purple[1], purple[2])
      doc.rect(0, 0, pageW, 22, 'F')

      doc.setTextColor(255, 255, 255)
      doc.setFontSize(14)
      doc.setFont('helvetica', 'bold')
      doc.text('Playing Groups — Tee Sheet', 8, 10)

      doc.setFontSize(9)
      doc.setFont('helvetica', 'normal')
      doc.text(outingName, 8, 17)

      // Right side: date + venue + course
      const rightInfo: string[] = []
      if (outingDate) {
        try {
          rightInfo.push(new Date(outingDate).toLocaleDateString('en-GB', {
            weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
          }))
        } catch {
          rightInfo.push(outingDate)
        }
      }
      if (outingVenue) rightInfo.push(outingVenue)
      if (rightInfo.length > 0) {
        doc.setFontSize(8)
        doc.text(rightInfo.join('  •  '), pageW - 8, 10, { align: 'right' })
      }

      // Course info line
      const courseInfo: string[] = []
      if (courseSetup) {
        courseInfo.push(`${courseSetup.courseName} (${courseSetup.teeName} Tees)`)
        courseInfo.push(`Par ${courseSetup.par}`)
        if (courseSetup.courseRating) courseInfo.push(`CR ${courseSetup.courseRating}`)
        if (courseSetup.slopeRating) courseInfo.push(`Slope ${courseSetup.slopeRating}`)
      }
      const totalPlayers = groups.reduce((sum, g) => sum + g.players.length, 0)
      courseInfo.push(`${totalPlayers} players`)
      courseInfo.push(`${groups.length} groups`)

      doc.setFontSize(7)
      doc.text(courseInfo.join('  •  '), pageW - 8, 17, { align: 'right' })

      // Helper to get playing handicap
      const hasCourse = !!courseSetup
      const getPlayingHandicap = (handicapIndex: number): number | null => {
        if (!courseSetup) return null
        return calculatePlayingHandicap(
          handicapIndex,
          courseSetup.courseRating || courseSetup.par,
          courseSetup.slopeRating || 113,
          courseSetup.par
        )
      }

      // Build table data
      const tableBody: any[][] = []
      const groupStartRows: number[] = []

      // Find host names for guests
      const allPlayers = groups.flatMap(g => g.players)
      const hostNameByBookingId = new Map<string, string>()
      for (const p of allPlayers) {
        if (!p.isGuest) {
          hostNameByBookingId.set(p.bookingId, p.name.split(' ')[0])
        }
      }

      // Column indexes change based on whether we have course setup
      // With course: Group | Tee | Name | Member# | Type | Hcp Index | Playing Hcp
      // Without:     Group | Tee | Name | Member# | Type | Handicap

      groups.forEach((group, gi) => {
        groupStartRows.push(tableBody.length)

        group.players.forEach((player, pi) => {
          const groupLabel = pi === 0 ? `Group ${gi + 1}` : ''
          const teeTime = pi === 0 ? (group.teeTime || '') : ''
          const type = player.isGuest
            ? (hostNameByBookingId.get(player.bookingId)
              ? `${hostNameByBookingId.get(player.bookingId)}'s Guest`
              : 'Guest')
            : 'Member'

          const row: any[] = [
            groupLabel,
            teeTime,
            player.name,
            player.memberNumber || '',
            type,
            player.handicap.toFixed(1),
          ]

          if (hasCourse) {
            const ph = getPlayingHandicap(player.handicap)
            row.push(ph !== null ? ph.toString() : '')
          }

          tableBody.push(row)
        })
      })

      const head = hasCourse
        ? [['Group', 'Tee Time', 'Name', 'Member #', 'Type', 'Hcp Index', 'Playing Hcp']]
        : [['Group', 'Tee Time', 'Name', 'Member #', 'Type', 'Handicap']]

      const columnStyles: Record<number, any> = {
        0: { cellWidth: 18, fontStyle: 'bold', fontSize: 7 },  // Group
        1: { cellWidth: 16, halign: 'center' },                // Tee Time
        2: { cellWidth: 'auto' },                              // Name (flex)
        3: { cellWidth: 18, halign: 'center' },                // Member #
        4: { cellWidth: 24 },                                  // Type
        5: { cellWidth: 16, halign: 'center' },                // Hcp Index
      }

      if (hasCourse) {
        columnStyles[6] = { cellWidth: 14, halign: 'center', fontStyle: 'bold' } // Playing Hcp
      } else {
        columnStyles[5] = { ...columnStyles[5], fontStyle: 'bold' }
      }

      // Index of the playing hcp column (or handicap column if no course)
      const hcpColorCol = hasCourse ? 6 : 5

      autoTable(doc, {
        startY: 26,
        head,
        body: tableBody,
        theme: 'grid',
        headStyles: {
          fillColor: purple,
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 7,
          cellPadding: 1.5,
        },
        styles: {
          fontSize: 6.5,
          cellPadding: 1.5,
          lineColor: [200, 200, 200],
          lineWidth: 0.2,
          textColor: textColor,
        },
        columnStyles,
        margin: { left: 6, right: 6 },
        didParseCell: (data: any) => {
          if (data.section !== 'body') return
          const rowIndex = data.row.index

          // Alternate group backgrounds
          const groupIndex = groupStartRows.filter(r => r <= rowIndex).length - 1
          if (groupIndex % 2 === 0) {
            data.cell.styles.fillColor = [255, 255, 255]
          } else {
            data.cell.styles.fillColor = lightGray
          }

          // First row of each group gets a top border
          if (groupStartRows.includes(rowIndex) && groupIndex > 0) {
            data.cell.styles.lineWidth = { top: 0.5, right: 0.2, bottom: 0.2, left: 0.2 }
            data.cell.styles.lineColor = { top: [150, 150, 150], right: [200, 200, 200], bottom: [200, 200, 200], left: [200, 200, 200] }
          }

          // Guest type column in orange
          if (data.column.index === 4) {
            const cellText = String(data.cell.raw || '')
            if (cellText.includes('Guest')) {
              data.cell.styles.textColor = [194, 65, 12]
              data.cell.styles.fontSize = 6.5
            }
          }

          // Handicap colour coding on the bold column (playing hcp or handicap)
          if (data.column.index === hcpColorCol) {
            const hcp = parseFloat(String(data.cell.raw || '0'))
            if (hcp <= 10) {
              data.cell.styles.textColor = [22, 101, 52]
            } else if (hcp <= 20) {
              data.cell.styles.textColor = [30, 64, 175]
            } else {
              data.cell.styles.textColor = [154, 52, 18]
            }
          }
        },
        didDrawPage: (data: any) => {
          const ph = doc.internal.pageSize.height || doc.internal.pageSize.getHeight()
          doc.setFontSize(7)
          doc.setTextColor(150, 150, 150)
          doc.text(
            `Generated: ${new Date().toLocaleString('en-GB')}`,
            6,
            ph - 5
          )
          doc.text(
            'Irish Golf Society Scotland',
            pageW - 6,
            ph - 5,
            { align: 'right' }
          )
        }
      })

      // iOS-compatible download
      const fileName = `${outingName.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_tee_sheet_${new Date().toISOString().split('T')[0]}.pdf`
      const blob = doc.output('blob')
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = fileName
      link.style.display = 'none'
      document.body.appendChild(link)

      setTimeout(() => {
        link.click()
        setTimeout(() => {
          document.body.removeChild(link)
          URL.revokeObjectURL(url)
        }, 100)
      }, 10)

    } catch (error) {
      console.error('Error generating PDF:', error)
      alert('Error generating PDF. Please try again.')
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
          <FileText className="w-4 h-4 mr-3 flex-shrink-0" />
        )}
        <div className="text-left">
          <div className="font-medium">Tee Sheet PDF</div>
          <div className="text-xs text-muted-foreground">Groups, tee times & handicaps</div>
        </div>
      </button>
    )
  }

  return (
    <Button
      onClick={generatePDF}
      disabled={isGenerating || !groups || groups.length === 0}
      variant="outline"
      size="sm"
    >
      {isGenerating ? (
        <>
          <Loader2 className="w-4 h-4 mr-1 animate-spin" />
          <span className="hidden sm:inline">Generating...</span>
        </>
      ) : (
        <>
          <FileText className="w-4 h-4 mr-1" />
          <span className="hidden sm:inline">Tee Sheet PDF</span>
          <span className="sm:hidden">PDF</span>
        </>
      )}
    </Button>
  )
}
