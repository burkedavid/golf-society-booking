'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger
} from '@/components/ui/alert-dialog'
import { CalendarDays, Clock, MapPin, PoundSterling, Star, CheckCircle2, Hourglass, Users } from 'lucide-react'
import Link from 'next/link'
import { formatDateUK } from '@/lib/utils'

export interface CaptainsPickInfo {
  phase: 'interest_open' | 'picking' | 'team_announced' | 'closed'
  interestCount: number
  teamAnnouncedAt: string | null
  team?: string[]
  interested?: string[]
  my: {
    interested: boolean
    picked: boolean
  }
}

interface CaptainsPickStatusProps {
  outing: {
    id: string
    name: string
    description?: string
    date: string
    time?: string
    venue?: string
    memberPrice?: number
    registrationDeadline?: string
  }
  captainsPick: CaptainsPickInfo
  onChanged: () => void
}

function getDeadlineStatus(deadline: string | undefined) {
  if (!deadline) return null
  const deadlineDate = new Date(deadline)
  const daysUntil = Math.ceil((deadlineDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))

  if (daysUntil < 0) return { text: 'Interest closed', color: 'text-gray-500' }
  if (daysUntil === 0) return { text: 'Last day to register interest!', color: 'text-red-600' }
  if (daysUntil <= 2) return { text: `${daysUntil} day${daysUntil === 1 ? '' : 's'} left to register interest`, color: 'text-orange-600' }
  if (daysUntil <= 7) return { text: `${daysUntil} days left to register interest`, color: 'text-yellow-600' }
  return { text: `${daysUntil} days left to register interest`, color: 'text-green-600' }
}

function EventDetailsCard({ outing, interestCount }: { outing: CaptainsPickStatusProps['outing']; interestCount?: number }) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 divide-y divide-gray-100 text-left mb-6">
      <div className="flex items-center gap-3 p-3">
        <CalendarDays className="w-5 h-5 text-amber-600 flex-shrink-0" />
        <span className="text-gray-900 font-medium">{formatDateUK(outing.date)}</span>
      </div>
      {outing.time && (
        <div className="flex items-center gap-3 p-3">
          <Clock className="w-5 h-5 text-amber-600 flex-shrink-0" />
          <span className="text-gray-900 font-medium">{outing.time}</span>
        </div>
      )}
      {outing.venue && (
        <div className="flex items-center gap-3 p-3">
          <MapPin className="w-5 h-5 text-amber-600 flex-shrink-0" />
          <span className="text-gray-900 font-medium break-words">{outing.venue}</span>
        </div>
      )}
      {outing.memberPrice != null && outing.memberPrice > 0 && (
        <div className="flex items-center gap-3 p-3">
          <PoundSterling className="w-5 h-5 text-amber-600 flex-shrink-0" />
          <span className="text-gray-900 font-medium">£{outing.memberPrice.toFixed(2)}</span>
        </div>
      )}
      {interestCount != null && interestCount > 0 && (
        <div className="flex items-center gap-3 p-3">
          <Users className="w-5 h-5 text-amber-600 flex-shrink-0" />
          <span className="text-gray-900 font-medium">
            {interestCount} member{interestCount === 1 ? '' : 's'} interested
          </span>
        </div>
      )}
    </div>
  )
}

function NamesListCard({ title, names, icon }: { title: string; names?: string[]; icon?: React.ReactNode }) {
  if (!names || names.length === 0) return null
  return (
    <div className="bg-white rounded-lg border border-amber-200 text-left mb-6 overflow-hidden">
      <div className="bg-amber-50 px-3 py-2 border-b border-amber-200 flex items-center gap-2">
        {icon ?? <Star className="w-4 h-4 text-amber-600" />}
        <span className="font-semibold text-amber-800 text-sm">{title} ({names.length})</span>
      </div>
      <ul className="divide-y divide-gray-100">
        {names.map(name => (
          <li key={name} className="px-3 py-2.5 text-gray-900 font-medium text-sm">{name}</li>
        ))}
      </ul>
    </div>
  )
}

function TeamListCard({ team }: { team?: string[] }) {
  return <NamesListCard title="The Team" names={team} />
}

function ScreenShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 via-white to-orange-50 flex items-center justify-center py-8">
      <div className="text-center max-w-md mx-auto px-4 w-full">
        {children}
        <Link href="/dashboard">
          <Button variant="outline" className="mt-6 min-h-[44px]">Back to Dashboard</Button>
        </Link>
      </div>
    </div>
  )
}

export function CaptainsPickStatus({ outing, captainsPick, onChanged }: CaptainsPickStatusProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { phase, my, interestCount } = captainsPick

  const handleRegister = async () => {
    setLoading(true)
    setError('')
    try {
      const response = await fetch(`/api/outings/${outing.id}/interest`, { method: 'POST' })
      const data = await response.json()
      if (!response.ok) {
        setError(data.error || 'Something went wrong')
      } else {
        onChanged()
      }
    } catch {
      setError('Something went wrong - please try again')
    } finally {
      setLoading(false)
    }
  }

  const handleWithdraw = async () => {
    setLoading(true)
    setError('')
    try {
      const response = await fetch(`/api/outings/${outing.id}/interest`, { method: 'DELETE' })
      const data = await response.json()
      if (!response.ok) {
        setError(data.error || 'Something went wrong')
      } else {
        onChanged()
      }
    } catch {
      setError('Something went wrong - please try again')
    } finally {
      setLoading(false)
    }
  }

  const deadlineStatus = getDeadlineStatus(outing.registrationDeadline)

  // Phase: interest open
  if (phase === 'interest_open') {
    return (
      <ScreenShell>
        <div className="bg-white border border-amber-200 rounded-2xl shadow-lg p-6 sm:p-8">
          <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-amber-100 flex items-center justify-center">
            <Star className="w-7 h-7 text-amber-600" />
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-200 whitespace-nowrap mb-3">
            <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-pulse"></span>
            Captain&apos;s Pick
          </span>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">{outing.name}</h1>
          <p className="text-gray-600 mb-4">
            The captain will pick the team from interested members. Register your interest below - you&apos;ll get an email if you&apos;re selected.
          </p>
          {deadlineStatus && (
            <p className={`text-sm font-semibold mb-4 ${deadlineStatus.color}`}>{deadlineStatus.text}</p>
          )}

          <EventDetailsCard outing={outing} interestCount={interestCount} />

          <NamesListCard
            title="Who's Interested"
            names={captainsPick.interested}
            icon={<Users className="w-4 h-4 text-amber-600" />}
          />

          {error && (
            <p className="text-sm text-red-600 mb-4">{error}</p>
          )}

          {my.interested ? (
            <div className="space-y-3">
              <div className="flex items-center justify-center gap-2 bg-green-50 border border-green-200 rounded-lg p-4">
                <CheckCircle2 className="w-5 h-5 text-green-600" />
                <span className="font-semibold text-green-800">You&apos;re interested</span>
              </div>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="outline"
                    disabled={loading}
                    className="w-full min-h-[44px] text-red-600 border-red-200 hover:bg-red-50"
                    data-testid="withdraw-interest-button"
                  >
                    Withdraw Interest
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Withdraw your interest?</AlertDialogTitle>
                    <AlertDialogDescription>
                      You&apos;ll be removed from the captain&apos;s list of interested members. You can register again before the deadline.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleWithdraw} className="bg-red-600 hover:bg-red-700">
                      Withdraw
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          ) : (
            <Button
              onClick={handleRegister}
              disabled={loading}
              className="w-full min-h-[48px] bg-amber-600 hover:bg-amber-700 text-white font-semibold text-base shadow-lg"
              data-testid="register-interest-button"
            >
              {loading ? 'Registering...' : "I'm Interested"}
            </Button>
          )}
        </div>
      </ScreenShell>
    )
  }

  // Phase: picking (deadline passed, team not announced)
  if (phase === 'picking') {
    return (
      <ScreenShell>
        <div className="bg-white border border-amber-200 rounded-2xl shadow-lg p-6 sm:p-8">
          <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-amber-100 flex items-center justify-center">
            <Hourglass className="w-7 h-7 text-amber-600" />
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-200 whitespace-nowrap mb-3">
            <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-pulse"></span>
            Team Being Selected
          </span>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">{outing.name}</h1>
          <p className="text-gray-600 mb-4">
            Interest registration has closed and the captain is picking the team. You&apos;ll receive an email if you&apos;re selected.
          </p>
          {my.interested && (
            <div className="flex items-center justify-center gap-2 bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
              <CheckCircle2 className="w-5 h-5 text-green-600" />
              <span className="font-semibold text-green-800">You registered your interest</span>
            </div>
          )}
          <NamesListCard
            title="Who's Interested"
            names={captainsPick.interested}
            icon={<Users className="w-4 h-4 text-amber-600" />}
          />
          <EventDetailsCard outing={outing} />
        </div>
      </ScreenShell>
    )
  }

  // Phase: team announced, but this member was NOT picked
  if (phase === 'team_announced') {
    if (my.interested) {
      // Reserve list - deliberately no position shown
      return (
        <ScreenShell>
          <div className="bg-white border border-gray-200 rounded-2xl shadow-lg p-6 sm:p-8">
            <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center">
              <Users className="w-7 h-7 text-gray-500" />
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700 border border-gray-200 whitespace-nowrap mb-3">
              Reserve List
            </span>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">{outing.name}</h1>
            <p className="text-gray-600 mb-4">
              The captain has picked the team, and on this occasion you haven&apos;t been selected - but you&apos;re on the reserve list. If a place opens up we&apos;ll email you straight away.
            </p>
            <TeamListCard team={captainsPick.team} />
            <EventDetailsCard outing={outing} />
          </div>
        </ScreenShell>
      )
    }

    // Never registered interest
    return (
      <ScreenShell>
        <div className="bg-white border border-gray-200 rounded-2xl shadow-lg p-6 sm:p-8">
          <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center">
            <Star className="w-7 h-7 text-gray-400" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">{outing.name}</h1>
          <p className="text-gray-600 mb-4">
            The team for this event has been selected. Booking is open to picked team members only.
          </p>
          <TeamListCard team={captainsPick.team} />
          <EventDetailsCard outing={outing} />
        </div>
      </ScreenShell>
    )
  }

  return null
}
