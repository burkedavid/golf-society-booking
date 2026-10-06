'use client'

import { useState, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { ProfileAvatar } from '@/components/profile-avatar'
import { TeamAnnounceButton } from '@/components/team-announce-button'
import { TeamShareButton } from '@/components/team-share-button'
import {
  Star, Users, CheckCircle, Clock, Mail, ArrowUp, ArrowDown,
  UserPlus, AlertTriangle, Loader2, ChevronDown, ChevronUp, PoundSterling, X
} from 'lucide-react'
import { formatDateShort } from '@/lib/utils'

interface TeamMember {
  id: string
  userId: string
  registeredAt: string
  addedByAdmin: boolean
  picked: boolean
  pickedAt: string | null
  promotedAt: string | null
  reservePosition: number | null
  withdrawnReason?: string | null
  hasBooked?: boolean
  paymentStatus?: string | null
  emailSent?: boolean
  user: {
    id: string
    name: string
    email: string
    memberNumber: string
    handicap: number
    phone: string | null
    profileImageUrl: string | null
  }
}

interface TeamData {
  outing: {
    id: string
    name: string
    status: string
    capacity: number
    registrationDeadline: string | null
    teamAnnouncedAt: string | null
    phase: 'interest_open' | 'picking' | 'team_announced' | 'closed'
    date?: string | null
    time?: string | null
    venue?: string | null
  }
  team: TeamMember[]
  reserves: TeamMember[]
  withdrawn: TeamMember[]
}

interface MemberOption {
  id: string
  name: string
  memberNumber: string
  handicap: number
  profileImageUrl: string | null
}

const PHASE_LABELS: Record<TeamData['outing']['phase'], { label: string; classes: string; pulse: boolean }> = {
  interest_open: { label: 'Interest Open', classes: 'bg-amber-100 text-amber-800 border-amber-200', pulse: true },
  picking: { label: 'Picking Team', classes: 'bg-orange-100 text-orange-800 border-orange-200', pulse: true },
  team_announced: { label: 'Team Announced', classes: 'bg-blue-100 text-blue-800 border-blue-200', pulse: false },
  closed: { label: 'Closed', classes: 'bg-gray-100 text-gray-700 border-gray-200', pulse: false }
}

export function TeamPickTab({ outingId }: { outingId: string }) {
  const [data, setData] = useState<TeamData | null>(null)
  const [loading, setLoading] = useState(true)
  const [actioningId, setActioningId] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [unpickConfirm, setUnpickConfirm] = useState<TeamMember | null>(null)
  const [promoteConfirm, setPromoteConfirm] = useState<TeamMember | null>(null)
  const [removeConfirm, setRemoveConfirm] = useState<TeamMember | null>(null)
  const [showWithdrawn, setShowWithdrawn] = useState(false)
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [memberOptions, setMemberOptions] = useState<MemberOption[] | null>(null)
  const [memberSearch, setMemberSearch] = useState('')

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 5000)
  }

  const fetchData = useCallback(async () => {
    try {
      const response = await fetch(`/api/admin/outings/${outingId}/team`)
      if (response.ok) {
        setData(await response.json())
      }
    } catch (error) {
      console.error('Error fetching team data:', error)
    } finally {
      setLoading(false)
    }
  }, [outingId])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const doAction = async (body: Record<string, unknown>, busyId: string, successText?: string) => {
    setActioningId(busyId)
    try {
      const response = await fetch(`/api/admin/outings/${outingId}/team`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
      const result = await response.json()
      if (!response.ok) {
        showMessage('error', result.error || 'Something went wrong')
      } else {
        if (successText) showMessage('success', successText)
        await fetchData()
      }
      return response.ok ? result : null
    } catch {
      showMessage('error', 'Something went wrong - please try again')
      return null
    } finally {
      setActioningId(null)
    }
  }

  const handleReorder = async (index: number, direction: -1 | 1) => {
    if (!data) return
    const ordered = [...data.reserves]
    const target = index + direction
    if (target < 0 || target >= ordered.length) return
    ;[ordered[index], ordered[target]] = [ordered[target], ordered[index]]
    // Optimistic update
    setData({ ...data, reserves: ordered })
    await doAction({ action: 'reorder_reserves', orderedInterestIds: ordered.map(r => r.id) }, `reorder-${index}`)
  }

  const openAddDialog = async () => {
    setAddDialogOpen(true)
    if (!memberOptions) {
      try {
        const response = await fetch('/api/admin/members')
        if (response.ok) {
          setMemberOptions(await response.json())
        }
      } catch (error) {
        console.error('Error fetching members:', error)
      }
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-amber-600 mr-2" />
        <span className="text-gray-500">Loading team data...</span>
      </div>
    )
  }

  if (!data) {
    return <p className="text-center text-gray-500 py-8">Failed to load team data.</p>
  }

  const { outing, team, reserves, withdrawn } = data
  const announced = !!outing.teamAnnouncedAt
  // Position numbers + reorder arrows only mean something once picking has
  // started (the unpicked list is then the prospective reserve order)
  const showReserveControls = announced || team.length > 0
  const phaseBadge = PHASE_LABELS[outing.phase]
  const overCapacity = team.length > outing.capacity
  const bookedCount = team.filter(t => t.hasBooked).length
  const activeUserIds = new Set([...team, ...reserves].map(m => m.userId))
  const filteredMemberOptions = (memberOptions || [])
    .filter(m => !activeUserIds.has(m.id))
    .filter(m =>
      !memberSearch ||
      m.name.toLowerCase().includes(memberSearch.toLowerCase()) ||
      m.memberNumber.toLowerCase().includes(memberSearch.toLowerCase())
    )

  return (
    <div className="space-y-6">
      {/* Transient message banner */}
      {message && (
        <div className={`rounded-lg p-3 text-sm font-medium ${
          message.type === 'success' ? 'bg-green-50 border border-green-200 text-green-800' : 'bg-red-50 border border-red-200 text-red-800'
        }`}>
          {message.text}
        </div>
      )}

      {/* Phase banner */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border whitespace-nowrap flex-shrink-0 ${phaseBadge.classes}`}>
              {phaseBadge.pulse && <span className="w-1.5 h-1.5 bg-current rounded-full animate-pulse opacity-70"></span>}
              {phaseBadge.label}
            </span>
            <div className="text-sm text-gray-700 min-w-0">
              {outing.phase === 'interest_open' && outing.registrationDeadline && (
                <span className="flex items-center gap-1 whitespace-nowrap">
                  <Clock className="w-4 h-4 text-amber-600 flex-shrink-0" />
                  Closes {formatDateShort(outing.registrationDeadline)}
                </span>
              )}
              {outing.phase === 'picking' && 'Interest closed - pick the team, then announce'}
              {outing.phase === 'team_announced' && (
                <span>{bookedCount} of {team.length} picked members have booked</span>
              )}
            </div>
          </div>
          <div className="w-full sm:w-auto [&>button]:w-full sm:[&>button]:w-auto">
            <TeamAnnounceButton outingId={outingId} onAnnounced={fetchData} />
          </div>
        </div>
        {announced && (
          <>
            <p className="text-xs text-gray-500 mt-2">
              Team announced {formatDateShort(outing.teamAnnouncedAt!)} - promoting a reserve emails them automatically.
            </p>
            {team.length > 0 && (
              <div className="mt-3">
                <p className="text-xs font-medium text-gray-600 mb-1.5">Post the team to the WhatsApp group (picked players only, reserves stay private)</p>
                <TeamShareButton
                  outing={{ name: outing.name, date: outing.date, time: outing.time, venue: outing.venue }}
                  teamNames={team.map(m => m.user.name)}
                />
              </div>
            )}
          </>
        )}
      </div>

      {/* Over-capacity warning */}
      {overCapacity && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" />
          <p className="text-red-800 text-sm">
            You&apos;ve picked {team.length} members but capacity is {outing.capacity}. Unpick someone or increase capacity via Edit Outing.
          </p>
        </div>
      )}

      {/* Team panel */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base sm:text-lg font-semibold text-gray-800 flex items-center">
            <Star className="w-5 h-5 mr-2 text-amber-600" />
            Team
            <span className={`ml-2 text-sm font-bold ${overCapacity ? 'text-red-600' : 'text-amber-700'}`}>
              {team.length} / {outing.capacity} picked
            </span>
          </h3>
        </div>

        {team.length === 0 ? (
          <p className="text-sm text-gray-500 bg-gray-50 border border-gray-200 rounded-lg p-4 text-center">
            No members picked yet - pick from the interested list below.
          </p>
        ) : (
          <div className="space-y-2">
            {team.map(member => (
              <div key={member.id} className="bg-white border border-amber-200 rounded-lg p-3 flex items-center gap-3" data-testid="team-member-card">
                <ProfileAvatar user={member.user} size="sm" />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-900 truncate">{member.user.name}</p>
                  <p className="text-xs text-gray-500 truncate">
                    HC {member.user.handicap}
                    {member.promotedAt && <span className="text-blue-600"> &bull; Promoted</span>}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                  {announced && (
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${
                      member.emailSent ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                    }`}>
                      <Mail className="w-3 h-3" />
                      {member.emailSent ? 'Emailed' : 'Not emailed'}
                    </span>
                  )}
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${
                    member.hasBooked ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                  }`}>
                    {member.hasBooked ? <CheckCircle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                    {member.hasBooked ? 'Booked' : 'Awaiting booking'}
                  </span>
                  {member.hasBooked && (
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${
                      member.paymentStatus === 'paid' ? 'bg-green-100 text-green-700' :
                      member.paymentStatus === 'comp' ? 'bg-purple-100 text-purple-700' :
                      'bg-yellow-100 text-yellow-700'
                    }`}>
                      <PoundSterling className="w-3 h-3" />
                      {member.paymentStatus === 'paid' ? 'Paid' : member.paymentStatus === 'comp' ? 'Comp' : 'Payment pending'}
                    </span>
                  )}
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="min-h-[44px] text-red-600 border-red-200 hover:bg-red-50 flex-shrink-0"
                  disabled={actioningId === member.id}
                  onClick={() => setUnpickConfirm(member)}
                >
                  Unpick
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Interested / Reserves */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base sm:text-lg font-semibold text-gray-800 flex items-center whitespace-nowrap">
            <Users className="w-5 h-5 mr-2 text-gray-600 flex-shrink-0" />
            {announced ? 'Reserves' : 'Interested'} ({reserves.length})
          </h3>
          <Button variant="outline" size="sm" className="min-h-[44px]" onClick={openAddDialog}>
            <UserPlus className="w-4 h-4 mr-1.5" />
            Add Member
          </Button>
        </div>

        {showReserveControls && reserves.length > 1 && (
          <p className="text-xs text-gray-500 mb-3 flex items-center gap-1.5">
            <span className="inline-flex items-center">
              <ArrowUp className="w-3 h-3" />
              <ArrowDown className="w-3 h-3" />
            </span>
            The arrows set the reserve order - the member at the top is first in line to be promoted if a place opens up.
          </p>
        )}

        {reserves.length === 0 ? (
          <p className="text-sm text-gray-500 bg-gray-50 border border-gray-200 rounded-lg p-4 text-center">
            {announced ? 'No reserves remaining.' : 'No interested members yet.'}
          </p>
        ) : (
          <div className="space-y-2">
            {reserves.map((member, index) => (
              <div key={member.id} className="bg-white border border-gray-200 rounded-lg p-3 flex items-center gap-2 sm:gap-3" data-testid="reserve-member-card">
                {showReserveControls && (
                  <span className="w-7 h-7 rounded-full bg-gray-100 text-gray-600 text-sm font-bold flex items-center justify-center flex-shrink-0">
                    {index + 1}
                  </span>
                )}
                <ProfileAvatar user={member.user} size="sm" />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-900 truncate">{member.user.name}</p>
                  <p className="text-xs text-gray-500 truncate">
                    HC {member.user.handicap} &bull; {formatDateShort(member.registeredAt)}
                    {member.addedByAdmin && ' • by admin'}
                  </p>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  {announced && member.emailSent && (
                    <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-green-100 text-green-700 whitespace-nowrap mr-1">
                      <Mail className="w-3 h-3" />
                      Emailed
                    </span>
                  )}
                  {showReserveControls && (
                    <>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-11 w-11"
                        disabled={index === 0 || actioningId !== null}
                        onClick={() => handleReorder(index, -1)}
                        aria-label="Move up"
                        title="Move up the reserve order (closer to promotion)"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-11 w-11"
                        disabled={index === reserves.length - 1 || actioningId !== null}
                        onClick={() => handleReorder(index, 1)}
                        aria-label="Move down"
                        title="Move down the reserve order"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </Button>
                    </>
                  )}
                  {announced ? (
                    <Button
                      size="sm"
                      className="min-h-[44px] bg-green-600 hover:bg-green-700 text-white ml-1"
                      disabled={actioningId === member.id}
                      onClick={() => setPromoteConfirm(member)}
                    >
                      {actioningId === member.id ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Promote'}
                    </Button>
                  ) : (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            size="sm"
                            className="min-h-[44px] bg-amber-600 hover:bg-amber-700 text-white ml-1"
                            disabled={actioningId === member.id}
                            onClick={() => doAction({ action: 'pick', interestId: member.id }, member.id)}
                            data-testid="pick-member-button"
                          >
                            {actioningId === member.id ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Pick'}
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom" className="max-w-[240px]">
                          <p>Add {member.user.name.split(' ')[0]} to the team. No email is sent until you announce, so you can change your mind freely.</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-11 w-11 text-gray-400 hover:text-red-600 hover:bg-red-50"
                    disabled={actioningId !== null}
                    onClick={() => setRemoveConfirm(member)}
                    aria-label="Remove from list"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Withdrawn */}
      {withdrawn.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowWithdrawn(!showWithdrawn)}
            className="flex items-center text-sm font-medium text-gray-500 hover:text-gray-700 min-h-[44px]"
          >
            {showWithdrawn ? <ChevronUp className="w-4 h-4 mr-1" /> : <ChevronDown className="w-4 h-4 mr-1" />}
            Withdrawn ({withdrawn.length})
          </button>
          {showWithdrawn && (
            <div className="space-y-2 mt-2">
              {withdrawn.map(member => (
                <div key={member.id} className="bg-gray-50 border border-gray-200 rounded-lg p-3 flex items-center gap-3 opacity-75">
                  <ProfileAvatar user={member.user} size="sm" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-700 truncate">{member.user.name}</p>
                    <p className="text-xs text-gray-500">
                      {member.withdrawnReason === 'removed_by_admin' ? 'Removed by admin' : 'Withdrew'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Unpick confirmation */}
      <AlertDialog open={!!unpickConfirm} onOpenChange={(open) => !open && setUnpickConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Unpick {unpickConfirm?.user.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              They&apos;ll move back to the {announced ? 'reserve list' : 'interested list'}.
              {unpickConfirm?.hasBooked && ' They have already booked - you must delete their booking first.'}
              {announced && unpickConfirm?.emailSent && ' They have already received a "you\'re in" email, so let them know personally.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={() => {
                if (unpickConfirm) doAction({ action: 'unpick', interestId: unpickConfirm.id }, unpickConfirm.id)
                setUnpickConfirm(null)
              }}
            >
              Unpick
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Promote confirmation */}
      <AlertDialog open={!!promoteConfirm} onOpenChange={(open) => !open && setPromoteConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Promote {promoteConfirm?.user.name} to the team?</AlertDialogTitle>
            <AlertDialogDescription>
              They&apos;ll receive the &ldquo;you&apos;ve been picked&rdquo; email immediately and can complete their booking.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-green-600 hover:bg-green-700"
              onClick={() => {
                if (promoteConfirm) {
                  doAction(
                    { action: 'promote', interestId: promoteConfirm.id },
                    promoteConfirm.id,
                    `${promoteConfirm.user.name} promoted to the team`
                  )
                }
                setPromoteConfirm(null)
              }}
            >
              Promote &amp; Email
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Remove confirmation */}
      <AlertDialog open={!!removeConfirm} onOpenChange={(open) => !open && setRemoveConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {removeConfirm?.user.name} from the list?</AlertDialogTitle>
            <AlertDialogDescription>
              Use this when they can no longer play. They won&apos;t be considered for promotion, and no email is sent. You can re-add them later if needed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={() => {
                if (removeConfirm) {
                  doAction(
                    { action: 'remove', interestId: removeConfirm.id },
                    removeConfirm.id,
                    `${removeConfirm.user.name} removed from the list`
                  )
                }
                setRemoveConfirm(null)
              }}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Add member dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="sm:max-w-[480px] max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add a member to the interested list</DialogTitle>
          </DialogHeader>
          <Input
            placeholder="Search by name or member number..."
            value={memberSearch}
            onChange={(e) => setMemberSearch(e.target.value)}
            style={{ fontSize: '16px' }}
          />
          <div className="space-y-1 mt-2">
            {memberOptions === null ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
              </div>
            ) : filteredMemberOptions.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-6">No matching members.</p>
            ) : (
              filteredMemberOptions.slice(0, 30).map(member => (
                <button
                  key={member.id}
                  type="button"
                  disabled={actioningId === member.id}
                  onClick={async () => {
                    const result = await doAction(
                      { action: 'add', memberId: member.id },
                      member.id,
                      `${member.name} added to the interested list`
                    )
                    if (result) {
                      setAddDialogOpen(false)
                      setMemberSearch('')
                    }
                  }}
                  className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-amber-50 text-left min-h-[48px]"
                >
                  <ProfileAvatar user={member} size="sm" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 truncate">{member.name}</p>
                    <p className="text-xs text-gray-500">HC {member.handicap}</p>
                  </div>
                  {actioningId === member.id && <Loader2 className="w-4 h-4 animate-spin text-amber-600" />}
                </button>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
