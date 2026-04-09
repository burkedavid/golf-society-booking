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

// Match existing society label template: 45.7mm x 25.4mm, 4 columns x 11 rows = 44 per A4
// Same dimensions as the Word template used for previous outings
const LABEL = {
  width: 45.7,
  height: 25.4,
  cols: 4,
  rows: 11,
  perPage: 44,
  marginLeft: 9.6,   // (210 - 4*45.7 - 3*2.5) / 2 ≈ 9.6
  marginTop: 5.3,    // (297 - 11*25.4) / 2 ≈ 8.8, nudge up slightly
  gapX: 2.5,         // gap between columns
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

        // --- Label layout (45.7mm x 25.4mm) — matches old Word template ---
        //   ┌──────────────────────────┐
        //   │  PLAYER NAME             │
        //   │  Course HCP: 21          │
        //   │  Group 3 (12:50)         │
        //   └──────────────────────────┘

        const pad = 1.5

        // Row 1: Player name (bold)
        doc.setFontSize(9)
        doc.setFont('helvetica', 'bold')
        doc.setTextColor(darkText[0], darkText[1], darkText[2])
        const displayName = player.name.length > 20
          ? player.name.substring(0, 20) + '..'
          : player.name
        doc.text(displayName, x + pad, y + 7)

        // Guest indicator
        if (player.isGuest) {
          doc.setFontSize(6)
          doc.setFont('helvetica', 'italic')
          doc.setTextColor(guestOrange[0], guestOrange[1], guestOrange[2])
          const hostName = hostNameByBookingId.get(player.bookingId)
          doc.text(hostName ? `Guest of ${hostName}` : 'Guest', x + pad, y + 10.5)
        }

        // Row 2: Course HCP (matching old template format)
        const hcpLineY = player.isGuest ? y + 14.5 : y + 13
        doc.setFontSize(8)
        doc.setFont('helvetica', 'normal')
        doc.setTextColor(darkText[0], darkText[1], darkText[2])
        if (courseSetup && playingHcp !== null) {
          const courseHcp = calculateCourseHandicap(player.handicap, courseSetup.slopeRating)
          doc.text(`Course HCP: ${courseHcp}`, x + pad, hcpLineY)
        } else {
          doc.text(`HCP: ${player.handicap.toFixed(1)}`, x + pad, hcpLineY)
        }

        // Row 3: Group + tee time (matching old template: "Group 3 (12:50)")
        const groupLineY = player.isGuest ? y + 19 : y + 18
        doc.setFontSize(8)
        doc.setFont('helvetica', 'normal')
        doc.setTextColor(darkText[0], darkText[1], darkText[2])
        if (groupTeeTime) {
          doc.text(`Group ${groupNum} (${groupTeeTime})`, x + pad, groupLineY)
        } else {
          doc.text(`Group ${groupNum}`, x + pad, groupLineY)
        }

        // HI and PH small in bottom-right corner
        if (courseSetup && playingHcp !== null) {
          doc.setFontSize(5.5)
          doc.setFont('helvetica', 'normal')
          doc.setTextColor(grayText[0], grayText[1], grayText[2])
          doc.text(`HI:${player.handicap.toFixed(1)} PH:${playingHcp}`, x + LABEL.width - pad, y + 23.5, { align: 'right' })
        }


        labelIndex++
      }

      const fileName = `${outingName.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_scorecard_labels.pdf`
      const blob = doc.output('blob')
      const file = new File([blob], fileName, { type: 'application/pdf' })

      // Mobile: native share for easy AirDrop/save; Desktop: direct download
      const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)
      if (isMobile && typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })) {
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
