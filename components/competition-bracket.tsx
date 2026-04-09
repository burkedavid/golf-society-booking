'use client'

import { useState } from 'react'
import Image from 'next/image'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Trophy,
  User,
  Clock,
  CheckCircle2,
  Crown,
  ChevronRight,
  ChevronLeft,
  Loader2,
  RotateCcw,
  Edit2,
  Flag,
  ArrowLeftRight,
  X,
  Target,
  UserPlus
} from 'lucide-react'
import { formatDateUK } from '@/lib/utils'
import { useToast } from '@/components/ui/use-toast'
import { ProfilePhotoDialog } from '@/components/profile-photo-dialog'
import { MemberSearchSelect } from '@/components/member-search-select'

interface Player {
  id: string
  name: string
  memberNumber: string | null
  handicap: number | null
  profileImageUrl?: string | null
}

interface Match {
  id: string
  roundNumber: number
  matchNumber: number
  player1Id: string | null
  player2Id: string | null
  winnerId: string | null
  resultNotes: string | null
  status: string
  roundDeadline: string | null
  scheduledDate: string | null
  completedAt: string | null
  player1: Player | null
  player2: Player | null
  winner: Player | null
}

interface CompetitionBracketProps {
  competitionId: string
  matches: Match[]
  status: string
  isAdmin?: boolean
  currentUserId?: string
  onMatchUpdate?: () => void
}

export function CompetitionBracket({
  competitionId,
  matches,
  status,
  isAdmin = false,
  currentUserId,
  onMatchUpdate
}: CompetitionBracketProps) {
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null)
  const [resultDialogOpen, setResultDialogOpen] = useState(false)
  const [editResultDialogOpen, setEditResultDialogOpen] = useState(false)
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isResetting, setIsResetting] = useState(false)
  const [selectedWinner, setSelectedWinner] = useState<string | null>(null)
  const [resultNotes, setResultNotes] = useState('')

  // Swap mode state
  const [swapMode, setSwapMode] = useState(false)
  const [swapSelection, setSwapSelection] = useState<{ matchId: string, slot: 'player1' | 'player2' } | null>(null)
  const [isSwapping, setIsSwapping] = useState(false)

  // Photo preview state
  const [previewPlayer, setPreviewPlayer] = useState<Player | null>(null)

  // Replace BYE state
  const [replaceByeMatch, setReplaceByeMatch] = useState<Match | null>(null)
  const [replaceByeMember, setReplaceByeMember] = useState<any>(null)
  const [isReplacingBye, setIsReplacingBye] = useState(false)

  // Mobile round navigation state
  const [selectedRound, setSelectedRound] = useState<number>(1)

  const { toast } = useToast()

  // Group matches by round
  const rounds = matches.reduce((acc, match) => {
    if (!acc[match.roundNumber]) {
      acc[match.roundNumber] = []
    }
    acc[match.roundNumber].push(match)
    return acc
  }, {} as Record<number, Match[]>)

  const totalRounds = Object.keys(rounds).length

  // Check if any real matches have been played (not byes)
  const hasPlayedMatches = matches.some(m => m.winnerId && m.resultNotes !== 'Bye')

  // Can swap if admin, draw is made, and no real matches played yet
  const canSwap = isAdmin && (status === 'draw_made' || status === 'in_progress') && !hasPlayedMatches

  const getRoundName = (roundNumber: number) => {
    const roundsFromEnd = totalRounds - roundNumber

    if (roundsFromEnd === 0) return 'Final'
    if (roundsFromEnd === 1) return 'Semi-Finals'
    if (roundsFromEnd === 2) return 'Quarter-Finals'

    // For earlier rounds, calculate the "Round of X" based on how many players remain
    // Round of 16, 32, 64, 128, etc.
    const playersRemaining = Math.pow(2, roundsFromEnd + 1)
    return `Round of ${playersRemaining}`
  }

  // Short round name for mobile tabs
  const getShortRoundName = (roundNumber: number) => {
    const roundsFromEnd = totalRounds - roundNumber

    if (roundsFromEnd === 0) return 'Final'
    if (roundsFromEnd === 1) return 'Semis'
    if (roundsFromEnd === 2) return 'QFs'

    return `R${roundNumber}`
  }

  // Get completion stats for a round
  const getRoundStats = (roundNumber: number) => {
    const roundMatches = rounds[roundNumber] || []
    const completed = roundMatches.filter(m => m.winnerId).length
    const total = roundMatches.length
    return { completed, total }
  }

  // Get overall progress
  const getOverallProgress = () => {
    const totalMatches = matches.filter(m => m.status !== 'bye').length
    const completedMatches = matches.filter(m => m.winnerId && m.status !== 'bye').length
    return { completed: completedMatches, total: totalMatches }
  }

  // Find user's match in current round
  const getUserMatchInRound = (roundNumber: number) => {
    return matches.find(
      m => m.roundNumber === roundNumber &&
           (m.player1Id === currentUserId || m.player2Id === currentUserId)
    )
  }

  // Find the round where user has a pending match
  const getUserPendingRound = () => {
    const userPendingMatch = matches.find(
      m => !m.winnerId &&
           (m.player1Id === currentUserId || m.player2Id === currentUserId)
    )
    return userPendingMatch?.roundNumber
  }

  const getMatchStatusBadge = (match: Match) => {
    if (match.winnerId) {
      return <Badge className="bg-green-500 text-xs">Complete</Badge>
    }
    if (match.status === 'bye') {
      return <Badge className="bg-gray-400 text-xs">Bye</Badge>
    }
    if (!match.player1Id || !match.player2Id) {
      return <Badge className="bg-gray-300 text-xs">Awaiting</Badge>
    }
    if (match.status === 'in_progress') {
      return <Badge className="bg-blue-500 text-xs">In Progress</Badge>
    }
    return <Badge className="bg-yellow-500 text-xs">Pending</Badge>
  }

  const canReportResult = (match: Match) => {
    // Must have both players
    if (!match.player1Id || !match.player2Id) return false
    // Already completed
    if (match.winnerId) return false
    // Must be in an active competition
    if (status !== 'draw_made' && status !== 'in_progress') return false

    // Admin can always report
    if (isAdmin) return true

    // Players can report their own matches
    if (currentUserId === match.player1Id || currentUserId === match.player2Id) {
      return true
    }

    return false
  }

  const handleMatchClick = (match: Match) => {
    if (canReportResult(match)) {
      setSelectedMatch(match)
      setSelectedWinner(null)
      setResultNotes('')
      setResultDialogOpen(true)
    }
  }

  const handleSubmitResult = async () => {
    if (!selectedMatch || !selectedWinner) return

    setIsSubmitting(true)
    try {
      // Both admin and members use the same endpoint - admin check is done server-side
      const endpoint = `/api/matchplay/${competitionId}/matches/${selectedMatch.id}`

      const response = await fetch(endpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          winnerId: selectedWinner,
          resultNotes: resultNotes || undefined
        })
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to submit result')
      }

      toast({
        title: 'Result submitted',
        description: 'The match result has been recorded. Refreshing...'
      })

      setResultDialogOpen(false)
      setSelectedMatch(null)

      // Use full page reload to ensure bracket updates, preserving bracket tab
      setTimeout(() => {
        window.location.hash = 'bracket'
        window.location.reload()
      }, 500)
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive'
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  // Admin: Open edit result dialog for completed match
  const handleEditResultClick = (match: Match) => {
    setSelectedMatch(match)
    setSelectedWinner(match.winnerId)
    setResultNotes(match.resultNotes || '')
    setEditResultDialogOpen(true)
  }

  // Admin: Submit corrected result
  const handleCorrectResult = async () => {
    if (!selectedMatch || !selectedWinner) return

    setIsSubmitting(true)
    try {
      const response = await fetch(`/api/admin/competitions/${competitionId}/matches/${selectedMatch.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          winnerId: selectedWinner,
          resultNotes: resultNotes || undefined
        })
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to update result')
      }

      toast({
        title: 'Result corrected',
        description: 'The match result has been updated. Refreshing...'
      })

      setEditResultDialogOpen(false)
      setSelectedMatch(null)

      setTimeout(() => {
        window.location.hash = 'bracket'
        window.location.reload()
      }, 500)
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive'
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  // Admin: Reset match result
  const handleResetResult = async () => {
    if (!selectedMatch) return

    setIsResetting(true)
    try {
      const response = await fetch(`/api/admin/competitions/${competitionId}/matches/${selectedMatch.id}`, {
        method: 'DELETE'
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to reset result')
      }

      toast({
        title: 'Result reset',
        description: 'The match result has been cleared. Refreshing...'
      })

      setResetConfirmOpen(false)
      setEditResultDialogOpen(false)
      setSelectedMatch(null)

      setTimeout(() => {
        window.location.hash = 'bracket'
        window.location.reload()
      }, 500)
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive'
      })
    } finally {
      setIsResetting(false)
    }
  }

  // Replace BYE with late entry
  const handleReplaceBye = async () => {
    if (!replaceByeMatch || !replaceByeMember) return
    setIsReplacingBye(true)
    try {
      const response = await fetch(`/api/admin/competitions/${competitionId}/replace-bye`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          matchId: replaceByeMatch.id,
          memberId: replaceByeMember.id
        })
      })

      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Failed to replace BYE')

      toast({ title: 'Late entry added', description: data.message })
      setReplaceByeMatch(null)
      setReplaceByeMember(null)
      window.location.hash = '#bracket'
      window.location.reload()
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' })
    } finally {
      setIsReplacingBye(false)
    }
  }

  const canReplaceBye = (match: Match): boolean => {
    if (!isAdmin || swapMode) return false
    if (match.roundNumber !== 1) return false
    if (match.resultNotes !== 'Bye' || match.player2Id !== null) return false
    if (!['draw_made', 'in_progress'].includes(status)) return false

    // Check the Round 2 match hasn't been played
    const nextMatchNumber = Math.ceil(match.matchNumber / 2)
    const nextMatch = matches.find(m => m.roundNumber === 2 && m.matchNumber === nextMatchNumber)
    if (nextMatch?.winnerId && nextMatch.resultNotes !== 'Bye') return false

    return true
  }

  // Handle swap selection
  const handleSwapSelect = (matchId: string, slot: 'player1' | 'player2') => {
    if (!swapMode) return

    if (!swapSelection) {
      // First selection
      setSwapSelection({ matchId, slot })
    } else if (swapSelection.matchId === matchId && swapSelection.slot === slot) {
      // Clicked same slot - deselect
      setSwapSelection(null)
    } else {
      // Second selection - perform swap
      performSwap(swapSelection.matchId, swapSelection.slot, matchId, slot)
    }
  }

  const performSwap = async (
    match1Id: string,
    match1Slot: 'player1' | 'player2',
    match2Id: string,
    match2Slot: 'player1' | 'player2'
  ) => {
    setIsSwapping(true)
    try {
      const response = await fetch(`/api/admin/competitions/${competitionId}/swap-players`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          match1Id,
          match1Slot,
          match2Id,
          match2Slot
        })
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to swap players')
      }

      toast({
        title: 'Players swapped',
        description: 'The bracket has been updated. Refreshing...'
      })

      setSwapMode(false)
      setSwapSelection(null)

      setTimeout(() => {
        window.location.hash = 'bracket'
        window.location.reload()
      }, 500)
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive'
      })
      setSwapSelection(null)
    } finally {
      setIsSwapping(false)
    }
  }

  const PlayerSlot = ({ player, isWinner, isBye, slot, feederMatch }: { player: Player | null, isWinner: boolean, isBye: boolean, slot: 'player1' | 'player2', feederMatch?: Match | null }) => {
    const homeAwayBadge = slot === 'player1' ? (
      <span className="text-[10px] px-1 py-0.5 bg-green-100 text-green-700 rounded ml-1 flex-shrink-0">H</span>
    ) : (
      <span className="text-[10px] px-1 py-0.5 bg-blue-100 text-blue-700 rounded ml-1 flex-shrink-0">A</span>
    )

    if (isBye) {
      return (
        <div className="flex items-center justify-between p-3 sm:p-2 bg-gray-100 rounded text-gray-400 text-sm min-h-[48px] sm:min-h-0">
          <span>BYE</span>
        </div>
      )
    }

    if (!player) {
      // Get resolved display names for the feeder match
      const feederNames = feederMatch ? getFeederMatchDisplayNames(feederMatch) : { name1: null, name2: null }
      const isByeMatch = feederMatch && (feederMatch.status === 'bye' || feederMatch.resultNotes === 'Bye')

      return (
        <div className="p-3 sm:p-2 bg-gray-50 rounded border border-dashed border-gray-300 text-gray-400 text-sm min-h-[48px] sm:min-h-0">
          <div className="flex items-center justify-between">
            <span>TBD</span>
            {homeAwayBadge}
          </div>
          <PotentialOpponentsDisplay
            name1={feederNames.name1}
            name2={feederNames.name2}
            isBye={!!isByeMatch}
          />
        </div>
      )
    }

    return (
      <div className={`flex items-center p-3 sm:p-2 rounded text-sm min-h-[48px] sm:min-h-0 ${
        isWinner
          ? 'bg-green-100 border-2 border-green-500'
          : 'bg-white border border-gray-200'
      }`}>
        {/* Avatar - clickable if has profile image */}
        {player.profileImageUrl ? (
          <Image
            src={player.profileImageUrl}
            alt={player.name}
            width={32}
            height={32}
            className="w-9 h-9 sm:w-8 sm:h-8 rounded-full object-cover flex-shrink-0 cursor-pointer hover:ring-2 hover:ring-emerald-400 transition-all"
            onClick={(e) => {
              e.stopPropagation()
              setPreviewPlayer(player)
            }}
          />
        ) : (
          <div className="w-9 h-9 sm:w-8 sm:h-8 rounded-full bg-gradient-to-br from-green-400 to-blue-500 flex items-center justify-center flex-shrink-0">
            <span className="text-xs font-bold text-white">
              {player.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
            </span>
          </div>
        )}
        {/* Name and handicap */}
        <div className="flex items-center ml-2 min-w-0 flex-1">
          {isWinner && <Crown className="w-4 h-4 sm:w-3 sm:h-3 text-green-600 mr-1 flex-shrink-0" />}
          <span className={`truncate text-base sm:text-sm ${isWinner ? 'font-semibold text-green-800' : ''}`}>
            {player.name}
          </span>
          {player.handicap !== null && (
            <span className="text-sm sm:text-xs text-gray-500 ml-1 flex-shrink-0">({player.handicap})</span>
          )}
          {homeAwayBadge}
        </div>
      </div>
    )
  }

  // Helper to find feeder match that determines a TBD slot
  const getFeederMatch = (match: Match, slot: 'player1' | 'player2') => {
    if (match.roundNumber <= 1) return null
    const feederMatchNum = slot === 'player1'
      ? (2 * match.matchNumber - 1)
      : (2 * match.matchNumber)
    const feederRound = match.roundNumber - 1
    return matches.find(m => m.roundNumber === feederRound && m.matchNumber === feederMatchNum) || null
  }

  // Helper to get display names for a feeder match, recursively resolving TBDs
  const getFeederMatchDisplayNames = (feederMatch: Match | null): { name1: string | null, name2: string | null } => {
    if (!feederMatch) return { name1: null, name2: null }

    // Get player 1 name - if TBD, look deeper
    let name1: string | null = null
    if (feederMatch.player1) {
      name1 = feederMatch.player1.name
    } else if (feederMatch.roundNumber > 1) {
      // Look at the feeder match for this slot
      const deeperFeeder = getFeederMatch(feederMatch, 'player1')
      if (deeperFeeder) {
        const deeperNames = getFeederMatchDisplayNames(deeperFeeder)
        if (deeperNames.name1 && deeperNames.name2) {
          name1 = `${deeperNames.name1}/${deeperNames.name2}`
        } else if (deeperNames.name1) {
          name1 = deeperNames.name1
        }
      }
    }

    // Get player 2 name - if TBD, look deeper
    let name2: string | null = null
    if (feederMatch.player2) {
      name2 = feederMatch.player2.name
    } else if (feederMatch.status === 'bye' || feederMatch.resultNotes === 'Bye') {
      // It's actually a BYE
      name2 = null
    } else if (feederMatch.roundNumber > 1) {
      // Look at the feeder match for this slot
      const deeperFeeder = getFeederMatch(feederMatch, 'player2')
      if (deeperFeeder) {
        const deeperNames = getFeederMatchDisplayNames(deeperFeeder)
        if (deeperNames.name1 && deeperNames.name2) {
          name2 = `${deeperNames.name1}/${deeperNames.name2}`
        } else if (deeperNames.name1) {
          name2 = deeperNames.name1
        }
      }
    }

    return { name1, name2 }
  }

  // Helper to format a list of potential opponents nicely
  // When there are many names, abbreviate to "First L." format
  const formatPotentialOpponents = (namesString: string): string[] => {
    const names = namesString.split('/')
    if (names.length <= 2) {
      // Keep full names for short lists
      return names.map(n => n.trim())
    }
    // Abbreviate to "First L." format for longer lists
    return names.map(name => {
      const parts = name.trim().split(' ')
      if (parts.length >= 2) {
        const lastName = parts[parts.length - 1]
        return `${parts[0]} ${lastName[0]}.`
      }
      return name.trim()
    })
  }

  // Component to display potential opponents nicely
  const PotentialOpponentsDisplay = ({ name1, name2, isBye }: { name1: string | null, name2: string | null, isBye: boolean }) => {
    if (!name1) return null

    // Single player (BYE or waiting)
    if (!name2) {
      const formatted = formatPotentialOpponents(name1)
      if (isBye) {
        return (
          <p className="text-[10px] text-gray-400 mt-1">
            ↳ {formatted.join(', ')} (BYE)
          </p>
        )
      }
      return (
        <p className="text-[10px] text-gray-400 mt-1">
          ↳ {formatted.join(', ')}
        </p>
      )
    }

    // Two sides - format each
    const side1 = formatPotentialOpponents(name1)
    const side2 = formatPotentialOpponents(name2)
    const totalNames = side1.length + side2.length

    // If few names total, show inline
    if (totalNames <= 4) {
      return (
        <p className="text-[10px] text-gray-400 mt-1">
          ↳ {side1.join(', ')} vs {side2.join(', ')}
        </p>
      )
    }

    // Many names - show on separate lines
    return (
      <div className="text-[10px] text-gray-400 mt-1 space-y-0.5">
        <p>↳ {side1.join(', ')}</p>
        <p className="pl-2.5">vs {side2.join(', ')}</p>
      </div>
    )
  }

  const MatchCard = ({ match }: { match: Match }) => {
    const isClickable = canReportResult(match) && !swapMode
    const isBye = match.status === 'bye' || (!match.player2Id && match.player1Id && match.winnerId === match.player1Id)
    const isRound1 = match.roundNumber === 1

    // Test ID for this match (round-matchNumber format for easy targeting)
    const matchTestId = `match-r${match.roundNumber}-m${match.matchNumber}`

    // Get feeder matches for TBD slots
    const player1FeederMatch = !match.player1Id ? getFeederMatch(match, 'player1') : null
    const player2FeederMatch = !match.player2Id && !isBye ? getFeederMatch(match, 'player2') : null

    // Check if a slot is selected for swap
    const isPlayer1Selected = swapSelection?.matchId === match.id && swapSelection?.slot === 'player1'
    const isPlayer2Selected = swapSelection?.matchId === match.id && swapSelection?.slot === 'player2'

    // Render a swappable player slot
    const SwappablePlayerSlot = ({ player, slot, isWinner }: { player: Player | null, slot: 'player1' | 'player2', isWinner: boolean }) => {
      const isSelected = slot === 'player1' ? isPlayer1Selected : isPlayer2Selected
      const canSwapThis = swapMode && isRound1 && player
      const homeAwayBadge = slot === 'player1' ? (
        <span className="text-[10px] px-1 py-0.5 bg-green-100 text-green-700 rounded ml-1 flex-shrink-0">H</span>
      ) : (
        <span className="text-[10px] px-1 py-0.5 bg-blue-100 text-blue-700 rounded ml-1 flex-shrink-0">A</span>
      )

      if (!player) {
        return (
          <div className="flex items-center justify-between p-3 sm:p-2 bg-gray-50 rounded border border-dashed border-gray-300 text-gray-400 text-sm min-h-[48px] sm:min-h-0">
            <span>BYE</span>
          </div>
        )
      }

      return (
        <div
          className={`flex items-center p-3 sm:p-2 rounded text-sm transition-all min-h-[48px] sm:min-h-0 ${
            isSelected
              ? 'bg-amber-100 border-2 border-amber-500 ring-2 ring-amber-300'
              : isWinner
                ? 'bg-green-100 border-2 border-green-500'
                : canSwapThis
                  ? 'bg-white border border-gray-200 hover:border-amber-400 hover:bg-amber-50 cursor-pointer'
                  : 'bg-white border border-gray-200'
          }`}
          onClick={(e) => {
            if (canSwapThis) {
              e.stopPropagation()
              handleSwapSelect(match.id, slot)
            }
          }}
        >
          {/* Avatar - clickable if has profile image and not in swap mode */}
          {player.profileImageUrl ? (
            <Image
              src={player.profileImageUrl}
              alt={player.name}
              width={32}
              height={32}
              className={`w-9 h-9 sm:w-8 sm:h-8 rounded-full object-cover flex-shrink-0 ${!swapMode ? 'cursor-pointer hover:ring-2 hover:ring-emerald-400 transition-all' : ''}`}
              onClick={(e) => {
                if (!swapMode) {
                  e.stopPropagation()
                  setPreviewPlayer(player)
                }
              }}
            />
          ) : (
            <div className="w-9 h-9 sm:w-8 sm:h-8 rounded-full bg-gradient-to-br from-green-400 to-blue-500 flex items-center justify-center flex-shrink-0">
              <span className="text-xs font-bold text-white">
                {player.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
              </span>
            </div>
          )}
          {/* Name and handicap */}
          <div className="flex items-center ml-2 min-w-0 flex-1">
            {isWinner && <Crown className="w-4 h-4 sm:w-3 sm:h-3 text-green-600 mr-1 flex-shrink-0" />}
            {isSelected && <ArrowLeftRight className="w-4 h-4 sm:w-3 sm:h-3 text-amber-600 mr-1 flex-shrink-0" />}
            <span className={`truncate text-base sm:text-sm ${isWinner ? 'font-semibold text-green-800' : isSelected ? 'font-semibold text-amber-800' : ''}`}>
              {player.name}
            </span>
            {player.handicap !== null && (
              <span className="text-sm sm:text-xs text-gray-500 ml-1 flex-shrink-0">({player.handicap})</span>
            )}
            {homeAwayBadge}
          </div>
        </div>
      )
    }

    return (
      <div
        data-testid={matchTestId}
        data-match-id={match.id}
        data-match-status={match.winnerId ? 'completed' : 'pending'}
        className={`bg-white rounded-lg shadow-sm border p-2 mb-2 ${
          isClickable
            ? 'cursor-pointer hover:shadow-md hover:border-purple-300 transition-all'
            : ''
        } ${swapMode && isRound1 ? 'border-amber-200' : ''}`}
        onClick={() => isClickable && handleMatchClick(match)}
      >
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs text-gray-500">Match {match.matchNumber}</span>
          {getMatchStatusBadge(match)}
        </div>
        <div className="space-y-1">
          {swapMode && isRound1 ? (
            <>
              <SwappablePlayerSlot player={match.player1} slot="player1" isWinner={match.winnerId === match.player1?.id} />
              <SwappablePlayerSlot player={match.player2} slot="player2" isWinner={match.winnerId === match.player2?.id} />
            </>
          ) : (
            <>
              <PlayerSlot
                player={match.player1}
                isWinner={match.winnerId === match.player1?.id}
                isBye={false}
                slot="player1"
                feederMatch={player1FeederMatch}
              />
              {isBye ? (
                <PlayerSlot player={null} isWinner={false} isBye={true} slot="player2" />
              ) : (
                <PlayerSlot
                  player={match.player2}
                  isWinner={match.winnerId === match.player2?.id}
                  isBye={false}
                  slot="player2"
                  feederMatch={player2FeederMatch}
                />
              )}
            </>
          )}
        </div>
        {match.resultNotes && !swapMode && (
          <p className="text-xs text-gray-500 mt-1 italic">{match.resultNotes}</p>
        )}
        {match.roundDeadline && !match.winnerId && !swapMode && (
          <div className="flex items-center text-xs text-gray-400 mt-1">
            <Clock className="w-3 h-3 mr-1" />
            <span>Due: {formatDateUK(new Date(match.roundDeadline))}</span>
          </div>
        )}
        {isClickable && !swapMode && (
          <div
            data-testid={`${matchTestId}-report-btn`}
            className="mt-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium py-3 sm:py-2 px-3 rounded-md flex items-center justify-center transition-colors min-h-[44px]"
          >
            <Flag className="w-4 h-4 mr-2" />
            <span>Report Result</span>
          </div>
        )}
        {/* Admin edit button for completed matches */}
        {isAdmin && match.winnerId && !swapMode && match.resultNotes !== 'Bye' && (
          <div className="flex items-center justify-end mt-1">
            <Button
              data-testid={`${matchTestId}-edit-btn`}
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs text-gray-500 hover:text-purple-600"
              onClick={(e) => {
                e.stopPropagation()
                handleEditResultClick(match)
              }}
            >
              <Edit2 className="w-3 h-3 mr-1" />
              Edit Result
            </Button>
          </div>
        )}
        {/* Admin: Replace BYE with late entry */}
        {canReplaceBye(match) && (
          <div
            className="mt-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-sm font-medium py-3 sm:py-2 px-3 rounded-md flex items-center justify-center transition-colors min-h-[44px] cursor-pointer"
            onClick={(e) => {
              e.stopPropagation()
              setReplaceByeMember(null)
              setReplaceByeMatch(match)
            }}
          >
            <UserPlus className="w-4 h-4 mr-2" />
            <span>Add Late Entry</span>
          </div>
        )}
      </div>
    )
  }

  if (matches.length === 0) {
    return (
      <Card className="bg-white/90">
        <CardContent className="py-12 text-center">
          <Trophy className="w-12 h-12 mx-auto mb-4 text-gray-300" />
          <h3 className="text-lg font-semibold text-gray-700 mb-2">No Draw Yet</h3>
          <p className="text-gray-500 text-sm">
            The draw has not been generated for this competition.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <>
      {/* Swap Mode Controls */}
      {canSwap && (
        <div className="mb-4 flex items-center justify-between bg-amber-50 border border-amber-200 rounded-lg p-3">
          <div className="flex items-center">
            <ArrowLeftRight className="w-5 h-5 text-amber-600 mr-2" />
            <div>
              <p className="font-medium text-amber-800">
                {swapMode
                  ? swapSelection
                    ? 'Now click another player to swap with'
                    : 'Click a player in Round 1 to select them'
                  : 'Swap Players Mode'}
              </p>
              <p className="text-xs text-amber-600">
                {swapMode
                  ? 'Click players to swap their positions in the bracket'
                  : 'Rearrange the bracket before matches are played'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {swapMode && swapSelection && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSwapSelection(null)}
                className="border-amber-300 text-amber-700"
              >
                Clear Selection
              </Button>
            )}
            <Button
              variant={swapMode ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setSwapMode(!swapMode)
                setSwapSelection(null)
              }}
              disabled={isSwapping}
              className={swapMode ? "bg-amber-600 hover:bg-amber-700" : "border-amber-300 text-amber-700 hover:bg-amber-100"}
            >
              {isSwapping ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Swapping...
                </>
              ) : swapMode ? (
                <>
                  <X className="w-4 h-4 mr-2" />
                  Exit Swap Mode
                </>
              ) : (
                <>
                  <ArrowLeftRight className="w-4 h-4 mr-2" />
                  Edit Draw
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* Progress Bar */}
      {(() => {
        const progress = getOverallProgress()
        const percentage = progress.total > 0 ? (progress.completed / progress.total) * 100 : 0
        return (
          <div className="mb-4 bg-gray-100 rounded-lg p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-700">Tournament Progress</span>
              <span className="text-sm text-gray-500">{progress.completed}/{progress.total} matches</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-gradient-to-r from-purple-500 to-purple-600 h-2 rounded-full transition-all duration-500"
                style={{ width: `${percentage}%` }}
              />
            </div>
          </div>
        )
      })()}

      {/* Mobile: Round Navigation Tabs */}
      <div className="sm:hidden mb-4">
        {/* Round tabs */}
        <div className="flex gap-1 overflow-x-auto pb-2 scrollbar-hide">
          {Object.keys(rounds)
            .sort((a, b) => parseInt(a) - parseInt(b))
            .map((roundNum) => {
              const roundNumber = parseInt(roundNum)
              const stats = getRoundStats(roundNumber)
              const isActive = selectedRound === roundNumber
              const userMatch = getUserMatchInRound(roundNumber)
              const isUserRound = !!userMatch
              const isPending = userMatch && !userMatch.winnerId

              return (
                <button
                  key={roundNumber}
                  onClick={() => setSelectedRound(roundNumber)}
                  className={`flex-shrink-0 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all relative ${
                    isActive
                      ? 'bg-purple-600 text-white shadow-md'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  <div className="flex flex-col items-center min-w-[44px]">
                    <span>{getShortRoundName(roundNumber)}</span>
                    <span className={`text-[10px] ${isActive ? 'text-purple-200' : 'text-gray-400'}`}>
                      {stats.completed}/{stats.total}
                    </span>
                  </div>
                  {/* User indicator dot */}
                  {isUserRound && (
                    <span className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                      isPending ? 'bg-amber-500 animate-pulse' : 'bg-green-500'
                    }`} />
                  )}
                </button>
              )
            })}
        </div>

        {/* Help text for older users */}
        <p className="text-[10px] text-gray-400 mt-1 text-center">
          Tap a round above to view matches. Tap your match to enter result.
        </p>

        {/* Quick jump to my match */}
        {currentUserId && getUserPendingRound() && getUserPendingRound() !== selectedRound && (
          <button
            onClick={() => setSelectedRound(getUserPendingRound()!)}
            className="w-full mt-2 py-2 px-3 bg-amber-50 border border-amber-200 rounded-lg flex items-center justify-center text-amber-700 text-sm font-medium"
          >
            <Target className="w-4 h-4 mr-2" />
            Jump to My Match
          </button>
        )}

        {/* Mobile Round Content */}
        <div className="mt-4">
          {(() => {
            const roundNumber = selectedRound
            const roundMatches = rounds[roundNumber] || []
            return (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-gray-700 text-lg">
                    {getRoundName(roundNumber)}
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setSelectedRound(Math.max(1, selectedRound - 1))}
                      disabled={selectedRound === 1}
                      className="p-1.5 rounded-full bg-gray-100 text-gray-600 disabled:opacity-30"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => setSelectedRound(Math.min(totalRounds, selectedRound + 1))}
                      disabled={selectedRound === totalRounds}
                      className="p-1.5 rounded-full bg-gray-100 text-gray-600 disabled:opacity-30"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>
                </div>
                <div className="space-y-3">
                  {roundMatches
                    .sort((a, b) => a.matchNumber - b.matchNumber)
                    .map(match => {
                      const isUserMatch = match.player1Id === currentUserId || match.player2Id === currentUserId
                      return (
                        <div key={match.id} className={isUserMatch ? 'ring-2 ring-purple-300 rounded-lg' : ''}>
                          <MatchCard match={match} />
                        </div>
                      )
                    })}
                </div>
              </div>
            )
          })()}
        </div>
      </div>

      {/* Desktop: Round Navigation + Bracket */}
      <div className="hidden sm:block">
        {/* Round Navigation Bar */}
        <div className="flex items-center justify-between bg-white border-b border-gray-200 px-4 py-2 sticky top-0 z-20">
          <div className="flex items-center gap-1">
            <button
              onClick={() => {
                const container = document.getElementById('bracket-scroll-container')
                if (container) container.scrollBy({ left: -300, behavior: 'smooth' })
              }}
              className="p-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-600 transition-colors"
              aria-label="Scroll left"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="flex gap-1 mx-2">
              {Object.keys(rounds)
                .sort((a, b) => parseInt(a) - parseInt(b))
                .map((roundNum) => {
                  const stats = getRoundStats(parseInt(roundNum))
                  return (
                    <button
                      key={roundNum}
                      data-testid={`round-nav-${roundNum}`}
                      onClick={() => {
                        const element = document.getElementById(`round-${roundNum}`)
                        element?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
                      }}
                      className="px-3 py-1.5 rounded-lg text-sm font-medium bg-purple-100 hover:bg-purple-200 text-purple-700 transition-colors whitespace-nowrap"
                    >
                      {getRoundName(parseInt(roundNum))}
                      <span className="ml-1.5 text-xs text-purple-500">
                        {stats.completed}/{stats.total}
                      </span>
                    </button>
                  )
                })}
            </div>
            <button
              onClick={() => {
                const container = document.getElementById('bracket-scroll-container')
                if (container) container.scrollBy({ left: 300, behavior: 'smooth' })
              }}
              className="p-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-600 transition-colors"
              aria-label="Scroll right"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
          <p className="text-xs text-gray-500 hidden lg:block">Click a round or use arrows to navigate</p>
        </div>

        {/* Scrollable Bracket */}
        <div id="bracket-scroll-container" className="overflow-x-auto">
          <div className="inline-flex p-4 items-start gap-2">
          {Object.entries(rounds)
            .sort(([a], [b]) => parseInt(a) - parseInt(b))
            .map(([roundNumber, roundMatches], roundIndex, allRounds) => {
              const roundNum = parseInt(roundNumber)
              const isLastRound = roundIndex === allRounds.length - 1
              const matchCount = roundMatches.length
              const sortedMatches = [...roundMatches].sort((a, b) => a.matchNumber - b.matchNumber)

              // Group matches into pairs - each pair feeds one match in next round
              const matchPairs: Match[][] = []
              for (let i = 0; i < sortedMatches.length; i += 2) {
                matchPairs.push(sortedMatches.slice(i, i + 2))
              }

              return (
                <div key={roundNumber} id={`round-${roundNumber}`} className="flex items-start">
                  {/* Round column */}
                  <div className="w-64 lg:w-72 flex-shrink-0">
                    <div className="text-center mb-3 sticky top-0 bg-gradient-to-br from-green-50 via-white to-emerald-50 py-2 z-10">
                      <h3 className="font-semibold text-gray-700">
                        {getRoundName(roundNum)}
                      </h3>
                      <p className="text-xs text-gray-500">
                        {matchCount} match{matchCount !== 1 ? 'es' : ''}
                      </p>
                    </div>
                    {/* Group matches in visual pairs */}
                    <div className="space-y-6">
                      {matchPairs.map((pair, pairIndex) => {
                        const isPurplePair = pairIndex % 2 === 0
                        const nextRoundMatchNum = pairIndex + 1

                        return (
                          <div
                            key={pairIndex}
                            className={`rounded-xl p-3 ${
                              !isLastRound
                                ? isPurplePair
                                  ? 'bg-purple-50 border-2 border-purple-200'
                                  : 'bg-blue-50 border-2 border-blue-200'
                                : 'bg-gray-50 border-2 border-gray-200'
                            }`}
                          >
                            {/* Header showing where winners go */}
                            {!isLastRound && (
                              <div className={`text-xs font-semibold mb-2 px-2 py-1 rounded-full inline-block ${
                                isPurplePair
                                  ? 'bg-purple-200 text-purple-700'
                                  : 'bg-blue-200 text-blue-700'
                              }`}>
                                Winner → {getRoundName(roundNum + 1)} Match {nextRoundMatchNum}
                              </div>
                            )}
                            {isLastRound && (
                              <div className="text-xs font-semibold mb-2 px-2 py-1 rounded-full inline-block bg-yellow-200 text-yellow-700">
                                🏆 Championship Final
                              </div>
                            )}
                            {/* Matches in this pair */}
                            <div className="space-y-2">
                              {pair.map((match) => (
                                <MatchCard key={match.id} match={match} />
                              ))}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  {/* Arrow between rounds */}
                  {!isLastRound && (
                    <div className="w-6 flex-shrink-0 flex items-center justify-center pt-20">
                      <ChevronRight className="w-5 h-5 text-gray-400" />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Result Dialog */}
      <Dialog open={resultDialogOpen} onOpenChange={setResultDialogOpen}>
        <DialogContent data-testid="report-result-dialog" onOpenAutoFocus={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>Report Match Result</DialogTitle>
            <DialogDescription>
              Select the winner and optionally add notes about the match.
            </DialogDescription>
          </DialogHeader>

          {selectedMatch && (
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Select Winner</Label>
                <div className="space-y-2">
                  {selectedMatch.player1 && (
                    <div
                      data-testid="winner-option-player1"
                      data-player-id={selectedMatch.player1.id}
                      className={`p-3 border rounded-lg cursor-pointer transition-all ${
                        selectedWinner === selectedMatch.player1.id
                          ? 'border-purple-500 bg-purple-50'
                          : 'border-gray-200 hover:border-purple-300'
                      }`}
                      onClick={() => setSelectedWinner(selectedMatch.player1!.id)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <User className="w-4 h-4 text-gray-400" />
                          <span className="font-medium">{selectedMatch.player1.name}</span>
                          <span className="text-xs px-1.5 py-0.5 bg-green-100 text-green-700 rounded">Home</span>
                          {selectedMatch.player1.handicap !== null && (
                            <span className="text-sm text-gray-500">
                              ({selectedMatch.player1.handicap})
                            </span>
                          )}
                        </div>
                        {selectedWinner === selectedMatch.player1.id && (
                          <CheckCircle2 className="w-5 h-5 text-purple-600" />
                        )}
                      </div>
                    </div>
                  )}
                  {selectedMatch.player2 && (
                    <div
                      data-testid="winner-option-player2"
                      data-player-id={selectedMatch.player2.id}
                      className={`p-3 border rounded-lg cursor-pointer transition-all ${
                        selectedWinner === selectedMatch.player2.id
                          ? 'border-purple-500 bg-purple-50'
                          : 'border-gray-200 hover:border-purple-300'
                      }`}
                      onClick={() => setSelectedWinner(selectedMatch.player2!.id)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <User className="w-4 h-4 text-gray-400" />
                          <span className="font-medium">{selectedMatch.player2.name}</span>
                          <span className="text-xs px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded">Away</span>
                          {selectedMatch.player2.handicap !== null && (
                            <span className="text-sm text-gray-500">
                              ({selectedMatch.player2.handicap})
                            </span>
                          )}
                        </div>
                        {selectedWinner === selectedMatch.player2.id && (
                          <CheckCircle2 className="w-5 h-5 text-purple-600" />
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="resultNotes">Result Notes (optional)</Label>
                <Textarea
                  id="resultNotes"
                  data-testid="result-notes-input"
                  value={resultNotes}
                  onChange={(e) => setResultNotes(e.target.value)}
                  placeholder="e.g., 3&2, 19th hole, walkover..."
                  rows={2}
                />
                <p className="text-xs text-gray-500">
                  Add the match score or any relevant notes
                </p>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              data-testid="cancel-result-btn"
              variant="outline"
              onClick={() => setResultDialogOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              data-testid="submit-result-btn"
              onClick={handleSubmitResult}
              disabled={!selectedWinner || isSubmitting}
              className="bg-purple-600 hover:bg-purple-700"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 mr-2" />
                  Submit Result
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Admin Edit Result Dialog */}
      <Dialog open={editResultDialogOpen} onOpenChange={setEditResultDialogOpen}>
        <DialogContent data-testid="edit-result-dialog" onOpenAutoFocus={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>Edit Match Result</DialogTitle>
            <DialogDescription>
              Correct the winner or reset the result entirely.
            </DialogDescription>
          </DialogHeader>

          {selectedMatch && (
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Select Winner</Label>
                <div className="space-y-2">
                  {selectedMatch.player1 && (
                    <div
                      data-testid="edit-winner-option-player1"
                      data-player-id={selectedMatch.player1.id}
                      className={`p-3 border rounded-lg cursor-pointer transition-all ${
                        selectedWinner === selectedMatch.player1.id
                          ? 'border-purple-500 bg-purple-50'
                          : 'border-gray-200 hover:border-purple-300'
                      }`}
                      onClick={() => setSelectedWinner(selectedMatch.player1!.id)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <User className="w-4 h-4 text-gray-400" />
                          <span className="font-medium">{selectedMatch.player1.name}</span>
                          <span className="text-xs px-1.5 py-0.5 bg-green-100 text-green-700 rounded">Home</span>
                          {selectedMatch.player1.handicap !== null && (
                            <span className="text-sm text-gray-500">
                              ({selectedMatch.player1.handicap})
                            </span>
                          )}
                        </div>
                        {selectedWinner === selectedMatch.player1.id && (
                          <CheckCircle2 className="w-5 h-5 text-purple-600" />
                        )}
                      </div>
                    </div>
                  )}
                  {selectedMatch.player2 && (
                    <div
                      data-testid="edit-winner-option-player2"
                      data-player-id={selectedMatch.player2.id}
                      className={`p-3 border rounded-lg cursor-pointer transition-all ${
                        selectedWinner === selectedMatch.player2.id
                          ? 'border-purple-500 bg-purple-50'
                          : 'border-gray-200 hover:border-purple-300'
                      }`}
                      onClick={() => setSelectedWinner(selectedMatch.player2!.id)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <User className="w-4 h-4 text-gray-400" />
                          <span className="font-medium">{selectedMatch.player2.name}</span>
                          <span className="text-xs px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded">Away</span>
                          {selectedMatch.player2.handicap !== null && (
                            <span className="text-sm text-gray-500">
                              ({selectedMatch.player2.handicap})
                            </span>
                          )}
                        </div>
                        {selectedWinner === selectedMatch.player2.id && (
                          <CheckCircle2 className="w-5 h-5 text-purple-600" />
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="editResultNotes">Result Notes (optional)</Label>
                <Textarea
                  id="editResultNotes"
                  data-testid="edit-result-notes-input"
                  value={resultNotes}
                  onChange={(e) => setResultNotes(e.target.value)}
                  placeholder="e.g., 3&2, 19th hole, walkover..."
                  rows={2}
                />
              </div>
            </div>
          )}

          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              data-testid="reset-result-btn"
              variant="outline"
              className="text-red-600 hover:text-red-700 hover:bg-red-50"
              onClick={() => setResetConfirmOpen(true)}
              disabled={isSubmitting || isResetting}
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              Reset Result
            </Button>
            <div className="flex gap-2 ml-auto">
              <Button
                data-testid="cancel-edit-btn"
                variant="outline"
                onClick={() => setEditResultDialogOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                data-testid="save-edit-btn"
                onClick={handleCorrectResult}
                disabled={!selectedWinner || isSubmitting}
                className="bg-purple-600 hover:bg-purple-700"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    Save Changes
                  </>
                )}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset Confirmation Dialog */}
      <AlertDialog open={resetConfirmOpen} onOpenChange={setResetConfirmOpen}>
        <AlertDialogContent data-testid="reset-confirm-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>Reset Match Result?</AlertDialogTitle>
            <AlertDialogDescription>
              This will clear the winner and revert the match to pending status.
              The player will be removed from the next round.
              {selectedMatch && selectedMatch.roundNumber === Object.keys(rounds).length && (
                <span className="block mt-2 text-amber-600 font-medium">
                  This is the final match - the competition will be marked as &quot;In Progress&quot; again.
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="cancel-reset-btn" disabled={isResetting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              data-testid="confirm-reset-btn"
              onClick={handleResetResult}
              disabled={isResetting}
              className="bg-red-600 hover:bg-red-700"
            >
              {isResetting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Resetting...
                </>
              ) : (
                <>
                  <RotateCcw className="w-4 h-4 mr-2" />
                  Reset Result
                </>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Photo Preview Dialog */}
      {/* Replace BYE Dialog */}
      <Dialog open={!!replaceByeMatch} onOpenChange={(open) => { if (!open) { setReplaceByeMatch(null); setReplaceByeMember(null) } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="w-5 h-5" />
              Add Late Entry
            </DialogTitle>
            <DialogDescription>
              Replace the BYE in Match {replaceByeMatch?.matchNumber}.
              {replaceByeMatch?.player1?.name && (
                <> <strong>{replaceByeMatch.player1.name}</strong> currently advances automatically.</>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <MemberSearchSelect
              onSelect={setReplaceByeMember}
              selectedMember={replaceByeMember}
            />

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                onClick={() => { setReplaceByeMatch(null); setReplaceByeMember(null) }}
                disabled={isReplacingBye}
              >
                Cancel
              </Button>
              <Button
                onClick={handleReplaceBye}
                disabled={!replaceByeMember || isReplacingBye}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {isReplacingBye ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Adding...</>
                ) : (
                  <><UserPlus className="w-4 h-4 mr-2" />Add to Match</>
                )}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      <ProfilePhotoDialog
        open={!!previewPlayer}
        onOpenChange={(open) => !open && setPreviewPlayer(null)}
        name={previewPlayer?.name || ''}
        profileImageUrl={previewPlayer?.profileImageUrl || null}
        handicap={previewPlayer?.handicap}
      />
    </>
  )
}
