'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Tag, Loader2 } from 'lucide-react'
import { calculatePlayingHandicap, calculateCourseHandicap } from '@/lib/stableford'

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
          courseSetup.courseRating,
          courseSetup.slopeRating,
          courseSetup.par
        )
      }

      // Colours
      const darkText: [number, number, number] = [31, 41, 55]
      const grayText: [number, number, number] = [150, 150, 150]
      const guestOrange: [number, number, number] = [194, 65, 12]
      const cutLine: [number, number, number] = [200, 200, 200]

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

        // Find which group and tee time this player belongs to
        let groupNum = 0
        let groupTeeTime: string | null = null
        for (let gi = 0; gi < groups.length; gi++) {
          if (groups[gi].players.some(p => p.id === player.id)) {
            groupNum = gi + 1
            groupTeeTime = groups[gi].teeTime
            break
          }
        }

        // --- Dashed border around label for cutting ---
        doc.setDrawColor(cutLine[0], cutLine[1], cutLine[2])
        doc.setLineWidth(0.2)
        doc.setLineDashPattern([1.5, 1.5], 0)
        doc.rect(x, y, LABEL.width, LABEL.height)
        doc.setLineDashPattern([], 0)

        // --- Label layout (64mm x 24.3mm): ---
        //   ┌──────────────────────────────────┐
        //   │  PLAYER NAME         08:30 Grp 3 │
        //   │  Guest of John                   │
        //   │─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─│
        //   │  HI: 18.4     CH: 21    PH: 21  │
        //   └──────────────────────────────────┘

        const pad = 2

        // Row 1: Player name (bold, large) + Tee time & Group (right)
        doc.setFontSize(10)
        doc.setFont('helvetica', 'bold')
        doc.setTextColor(darkText[0], darkText[1], darkText[2])
        const displayName = player.name.length > 16
          ? player.name.substring(0, 16) + '..'
          : player.name
        doc.text(displayName, x + pad, y + 6.5)

        // Tee time + Group number (top-right) — tee time prominent
        const rightX = x + LABEL.width - pad
        if (groupTeeTime) {
          doc.setFontSize(9)
          doc.setFont('helvetica', 'bold')
          doc.setTextColor(darkText[0], darkText[1], darkText[2])
          doc.text(groupTeeTime, rightX, y + 6.5, { align: 'right' })
          // Group number below tee time
          doc.setFontSize(6)
          doc.setFont('helvetica', 'normal')
          doc.setTextColor(grayText[0], grayText[1], grayText[2])
          doc.text(`Group ${groupNum}`, rightX, y + 10, { align: 'right' })
        } else {
          doc.setFontSize(8)
          doc.setFont('helvetica', 'bold')
          doc.setTextColor(grayText[0], grayText[1], grayText[2])
          doc.text(`Grp ${groupNum}`, rightX, y + 6.5, { align: 'right' })
        }

        // Row 2: Guest info only (no member number)
        if (player.isGuest) {
          doc.setFontSize(7)
          doc.setFont('helvetica', 'italic')
          doc.setTextColor(guestOrange[0], guestOrange[1], guestOrange[2])
          const hostName = hostNameByBookingId.get(player.bookingId)
          doc.text(hostName ? `Guest of ${hostName}` : 'Guest', x + pad, y + 11)
        }

        // Thin separator line
        const sepY = y + 13.5
        doc.setDrawColor(cutLine[0], cutLine[1], cutLine[2])
        doc.setLineWidth(0.15)
        doc.line(x + pad, sepY, x + LABEL.width - pad, sepY)

        // Row 3: Handicap values — clear, spaced out
        const hcpY = y + 19.5

        if (courseSetup && playingHcp !== null) {
          // HI (left)
          doc.setFontSize(7)
          doc.setFont('helvetica', 'normal')
          doc.setTextColor(grayText[0], grayText[1], grayText[2])
          doc.text('HI:', x + pad, y + 18)
          doc.setFont('helvetica', 'bold')
          doc.setTextColor(darkText[0], darkText[1], darkText[2])
          doc.text(player.handicap.toFixed(1), x + pad + 5.5, y + 18)

          // CH (center)
          const centerX = x + LABEL.width / 2
          doc.setFont('helvetica', 'normal')
          doc.setTextColor(grayText[0], grayText[1], grayText[2])
          doc.text('CH:', centerX - 7, y + 18)
          doc.setFontSize(9)
          doc.setFont('helvetica', 'bold')
          doc.setTextColor(darkText[0], darkText[1], darkText[2])
          const courseHcp = calculateCourseHandicap(player.handicap, courseSetup.slopeRating)
          doc.text(courseHcp.toString(), centerX - 1, y + 18)

          // PH (right, largest)
          doc.setFontSize(7)
          doc.setFont('helvetica', 'normal')
          doc.setTextColor(grayText[0], grayText[1], grayText[2])
          doc.text('PH:', x + LABEL.width - pad - 12, y + 18)
          doc.setFontSize(12)
          doc.setFont('helvetica', 'bold')
          doc.setTextColor(darkText[0], darkText[1], darkText[2])
          doc.text(playingHcp.toString(), x + LABEL.width - pad, y + 19.5, { align: 'right' })

          // Course info tiny footer
          doc.setFontSize(5)
          doc.setFont('helvetica', 'normal')
          doc.setTextColor(grayText[0], grayText[1], grayText[2])
          doc.text(`${courseSetup.teeName} • Par ${courseSetup.par}`, x + LABEL.width - pad, y + 23, { align: 'right' })
        } else {
          // No course setup — just show handicap large
          doc.setFontSize(7)
          doc.setFont('helvetica', 'normal')
          doc.setTextColor(grayText[0], grayText[1], grayText[2])
          doc.text('Handicap:', x + pad, y + 18)

          doc.setFontSize(12)
          doc.setFont('helvetica', 'bold')
          doc.setTextColor(darkText[0], darkText[1], darkText[2])
          doc.text(player.handicap.toFixed(1), x + pad + 16, y + 19)
        }

        labelIndex++
      }

      const fileName = `${outingName.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_scorecard_labels.pdf`
      const blob = doc.output('blob')
      const file = new File([blob], fileName, { type: 'application/pdf' })

      // Mobile: native share with proper filename; Desktop: open in browser
      if (typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: fileName })
      } else {
        doc.save(fileName)
      }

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
