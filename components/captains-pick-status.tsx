'use client'

import { useState } from 'react'
import { PageHeader } from '@/components/page-header'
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
import { CalendarDays, Clock, ChevronLeft, CheckCircle2, Users } from 'lucide-react'
import Link from 'next/link'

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
  if (daysUntil <= 2) return { text: `${daysUntil} day${daysUntil === 1 ? '' : 's'} left to register interest`, color: 'text-orange-700' }
  if (daysUntil <= 7) return { text: `${daysUntil} days left to register interest`, color: 'text-amber-700' }
  return { text: `${daysUntil} days left to register interest`, color: 'text-club-green' }
}

function EventDetails({ outing }: { outing: CaptainsPickStatusProps['outing'] }) {
  const date = new Date(outing.date).toLocaleDateString('en-GB', {
    timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  })
  return (
    <section className="min-w-0 overflow-hidden [container-type:inline-size]" aria-label="Event details">
      <div className="outing-banner">
        <p>Team event</p>
        <h2>{outing.name}</h2>
        {outing.venue && <span>{outing.venue}</span>}
      </div>
      <div className="px-5 text-[15px] sm:px-7">
        <div className="outing-when">
          <span><CalendarDays aria-hidden />{date}</span>
          {outing.time && <span><Clock aria-hidden />{outing.time}</span>}
        </div>
        {outing.memberPrice != null && outing.memberPrice > 0 && (
          <div className="flex items-center justify-between gap-2 py-4">
            <span className="text-club-muted">Member price</span>
            <strong className="text-lg font-semibold">£{outing.memberPrice.toFixed(2)}</strong>
          </div>
        )}
      </div>
    </section>
  )
}

function SelectionStatus({ captainsPick }: { captainsPick: CaptainsPickInfo }) {
  if (captainsPick.phase === 'picking') {
    return (
      <>
        <h2 className="text-xl font-semibold">Team Being Selected</h2>
        <p>Registration has closed. The captain is choosing the team and will email the selected members.</p>
        {captainsPick.my.interested && <p className="font-semibold text-club-green">You registered your interest</p>}
      </>
    )
  }

  return captainsPick.my.interested ? (
    <>
      <h2 className="text-xl font-semibold">You&apos;re on the reserve list</h2>
      <p>The captain has selected the team. We&apos;ll email you if a place opens up.</p>
    </>
  ) : (
    <>
      <h2 className="text-xl font-semibold">Team selected</h2>
      <p>The team for this event has been selected. Booking is open to selected members only.</p>
    </>
  )
}

export function CaptainsPickStatus({ outing, captainsPick, onChanged }: CaptainsPickStatusProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { phase, my } = captainsPick
  const announced = phase === 'team_announced'
  const names = announced ? captainsPick.team : captainsPick.interested
  const deadline = outing.registrationDeadline && new Date(outing.registrationDeadline)
  const deadlineStatus = getDeadlineStatus(outing.registrationDeadline)

  async function updateInterest(method: 'POST' | 'DELETE') {
    setLoading(true)
    setError('')
    try {
      const response = await fetch(`/api/outings/${outing.id}/interest`, { method })
      if (!response.ok) {
        const data = await response.json()
        setError(data.error || 'Something went wrong')
      } else {
        await onChanged()
      }
    } catch {
      setError('Something went wrong - please try again')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="club-page">
      <PageHeader title="Captain’s Pick" maxWidth="max-w-5xl" backHref="/dashboard" backLabel="Dashboard" />
      <main className="mx-auto max-w-5xl sm:px-6 sm:py-7 lg:px-8">
        <div className="grid overflow-hidden bg-white sm:rounded-2xl sm:border sm:border-club-line md:grid-cols-2">
          <EventDetails outing={outing} />
          <section className="flex min-w-0 flex-col justify-center gap-4 border-t border-club-line px-5 py-6 sm:p-7 md:border-l md:border-t-0 lg:p-10">
            {phase === 'interest_open' ? (
              <>
                <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight sm:text-2xl">
                  {my.interested && <CheckCircle2 aria-hidden className="w-6 h-6 text-club-green" />}
                  {my.interested ? "You're interested" : 'Register your interest'}
                </h2>
                <p className="leading-relaxed text-club-muted">
                  The captain will choose the team from members who register. We&apos;ll email you if you&apos;re selected.
                </p>
                {deadline && deadlineStatus && (
                  <div className="border-t border-club-line pt-4 text-sm">
                    <p className="font-semibold">
                      Register by {deadline.toLocaleString('en-GB', {
                        timeZone: 'Europe/London', day: 'numeric', month: 'long', year: 'numeric',
                        hour: '2-digit', minute: '2-digit',
                      })}
                    </p>
                    <p className={`mt-1 ${deadlineStatus.color}`}>{deadlineStatus.text}</p>
                  </div>
                )}
                {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
                {my.interested ? (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="outline" disabled={loading} className="min-h-12 w-full text-red-700"
                        data-testid="withdraw-interest-button">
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
                        <AlertDialogAction onClick={() => updateInterest('DELETE')} className="bg-red-600 hover:bg-red-700">
                          Withdraw
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                ) : (
                  <Button onClick={() => updateInterest('POST')} disabled={loading}
                    className="w-full min-h-12 bg-club-green hover:bg-emerald-900 text-white font-semibold text-base"
                    data-testid="register-interest-button">
                    {loading ? 'Registering...' : "I'm Interested"}
                  </Button>
                )}
              </>
            ) : <SelectionStatus captainsPick={captainsPick} />}
          </section>
        </div>
        {names && names.length > 0 && (
          <section className="mt-4 bg-white px-5 py-5 sm:mt-6 sm:rounded-2xl sm:border sm:border-club-line sm:px-7">
            <h2 className="flex items-center gap-2 font-semibold">
              <Users aria-hidden className="h-5 w-5 text-club-green" />
              {announced ? 'The Team' : "Who's Interested"} ({names.length})
            </h2>
            <ul className="mt-4 grid gap-x-6 gap-y-3 border-t border-club-line pt-4 text-sm sm:grid-cols-2 md:grid-cols-3">
              {names.map((name, index) => <li key={index} className="break-words">{name}</li>)}
            </ul>
          </section>
        )}
        <Link href="/dashboard" className="club-link mx-5 my-3 sm:mx-0">
          <ChevronLeft aria-hidden className="h-4 w-4" /> Back to Dashboard
        </Link>
      </main>
    </div>
  )
}
