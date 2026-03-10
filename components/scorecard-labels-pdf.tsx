'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Tag, Loader2 } from 'lucide-react'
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

interface ScorecardLabelsPDFProps {
  groups: FourBallGroup[]
  outingName: string
  outingDate?: string
  courseSetup?: CourseSetup | null
  asMenuItem?: boolean
}

// Avery L7157 / 3489 compatible: 64mm x 24.3mm, 3 columns x 10 rows = 30 per A4
// Small labels sized to fit the player name area on a golf scorecard top-right
const LABEL = {
  width: 64,
  height: 24.3,
  cols: 3,
  rows: 10,
  perPage: 30,
  marginLeft: 6,     // (210 - 3*64) / 2 = 9, but Avery spec ~6
  marginTop: 10.8,   // (297 - 10*24.3) / 2 ≈ 10.5
  gapX: 2,           // small gap between columns
  gapY: 0,
}

export function ScorecardLabelsPDF({ groups, outingName, outingDate, courseSetup, asMenuItem }: ScorecardLabelsPDFProps) {
  const [isGenerating, setIsGenerating] = useState(false)

  const generatePDF = async () => {
    if (!groups || groups.length === 0) return
    setIsGenerating(true)

    try {
      const jsPDF = (await import('jspdf')).default

      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })

      // Collect all players in group order
      const allPlayers = groups.flatMap(g => g.players)

      // Find host names for guests
      const hostNameByBookingId = new Map<string, string>()
      for (const p of allPlayers) {
        if (!p.isGuest) {
          hostNameByBookingId.set(p.bookingId, p.name.split(' ')[0])
        }
      }

      const getPlayingHcp = (hcpIndex: number): number | null => {
        if (!courseSetup) return null
        return calculatePlayingHandicap(
          hcpIndex,
          courseSetup.courseRating || courseSetup.par,
          courseSetup.slopeRating || 113,
          courseSetup.par
        )
      }

      // Colours
      const darkText: [number, number, number] = [31, 41, 55]
      const grayText: [number, number, number] = [130, 130, 130]
      const guestOrange: [number, number, number] = [194, 65, 12]

      let labelIndex = 0

      for (let pi = 0; pi < allPlayers.length; pi++) {
        if (labelIndex > 0 && labelIndex % LABEL.perPage === 0) {
          doc.addPage()
        }

        const posOnPage = labelIndex % LABEL.perPage
        const col = posOnPage % LABEL.cols
        const row = Math.floor(posOnPage / LABEL.cols)

        const x = LABEL.marginLeft + col * (LABEL.width + LABEL.gapX)
        const y = LABEL.marginTop + row * (LABEL.height + LABEL.gapY)

        const player = allPlayers[pi]
        const playingHcp = getPlayingHcp(player.handicap)

        // Find which group this player is in
        let groupNum = 0
        for (let gi = 0; gi < groups.length; gi++) {
          if (groups[gi].players.some(p => p.id === player.id)) {
            groupNum = gi + 1
            break
          }
        }

        // --- Label content: compact, fits scorecard player area ---
        // Layout (64mm x 24.3mm):
        //   Row 1: Name (bold)                    Group N
        //   Row 2: Guest of X / IGS042            Hcp 18.5
        //   ─────────────────────────────────────
        //   Row 3: Playing Hcp: 21                 Par 72

        // Row 1: Player name (bold, left) + Group number (right)
        doc.setFontSize(9)
        doc.setFont('helvetica', 'bold')
        doc.setTextColor(darkText[0], darkText[1], darkText[2])
        const displayName = player.name.length > 20
          ? player.name.substring(0, 20) + '..'
          : player.name
        doc.text(displayName, x + 1.5, y + 6)

        // Group number (right)
        doc.setFontSize(7)
        doc.setFont('helvetica', 'bold')
        doc.setTextColor(grayText[0], grayText[1], grayText[2])
        doc.text(`Grp ${groupNum}`, x + LABEL.width - 1.5, y + 6, { align: 'right' })

        // Row 2: Guest/Member info (left) + Official Handicap (right)
        doc.setFontSize(6)
        doc.setFont('helvetica', 'normal')

        if (player.isGuest) {
          doc.setTextColor(guestOrange[0], guestOrange[1], guestOrange[2])
          const hostName = hostNameByBookingId.get(player.bookingId)
          doc.text(hostName ? `Guest of ${hostName}` : 'Guest', x + 1.5, y + 11)
        } else if (player.memberNumber) {
          doc.setTextColor(grayText[0], grayText[1], grayText[2])
          doc.text(player.memberNumber, x + 1.5, y + 11)
        }

        // Official handicap (always shown, right side)
        doc.setTextColor(darkText[0], darkText[1], darkText[2])
        doc.setFontSize(6.5)
        doc.setFont('helvetica', 'bold')
        doc.text(`Hcp ${player.handicap.toFixed(1)}`, x + LABEL.width - 1.5, y + 11, { align: 'right' })

        // Thin separator
        doc.setDrawColor(200, 200, 200)
        doc.setLineWidth(0.15)
        doc.line(x + 1.5, y + 13.5, x + LABEL.width - 1.5, y + 13.5)

        // Row 3: Playing handicap (large, left) + Course info (right)
        if (courseSetup && playingHcp !== null) {
          doc.setFontSize(5)
          doc.setFont('helvetica', 'normal')
          doc.setTextColor(grayText[0], grayText[1], grayText[2])
          doc.text('Playing Handicap', x + 1.5, y + 17)

          doc.setFontSize(11)
          doc.setFont('helvetica', 'bold')
          doc.setTextColor(darkText[0], darkText[1], darkText[2])
          doc.text(playingHcp.toString(), x + 1.5, y + 22.5)

          doc.setFontSize(5)
          doc.setFont('helvetica', 'normal')
          doc.setTextColor(grayText[0], grayText[1], grayText[2])
          doc.text(`${courseSetup.teeName} • Par ${courseSetup.par}`, x + LABEL.width - 1.5, y + 17, { align: 'right' })
        } else {
          doc.setFontSize(5)
          doc.setFont('helvetica', 'normal')
          doc.setTextColor(grayText[0], grayText[1], grayText[2])
          doc.text('Handicap', x + 1.5, y + 17)

          doc.setFontSize(11)
          doc.setFont('helvetica', 'bold')
          doc.setTextColor(darkText[0], darkText[1], darkText[2])
          doc.text(player.handicap.toFixed(1), x + 1.5, y + 22.5)
        }

        labelIndex++
      }

      // iOS-compatible download
      const fileName = `${outingName.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_scorecard_labels_${new Date().toISOString().split('T')[0]}.pdf`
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
      console.error('Error generating labels PDF:', error)
      alert('Error generating labels PDF. Please try again.')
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
          <Tag className="w-4 h-4 mr-3 flex-shrink-0" />
        )}
        <div className="text-left">
          <div className="font-medium">Scorecard Labels</div>
          <div className="text-xs text-muted-foreground">Print & stick on scorecards</div>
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
          <Tag className="w-4 h-4 mr-1" />
          <span className="hidden sm:inline">Scorecard Labels</span>
          <span className="sm:hidden">Labels</span>
        </>
      )}
    </Button>
  )
}
