import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import Link from 'next/link'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { calculatePlayingHandicap, getHoleCount } from '@/lib/stableford'
import { formatDateUK, formatGBP } from '@/lib/utils'
import { calculateCurrentCapacity, isGolfEvent } from '@/lib/booking'
import { Card, CardContent } from '@/components/ui/card'
import { AdminOutingTabs } from '@/components/admin-outing-tabs'
import { ScrollToTop } from '@/components/scroll-to-top'
import {
  ArrowRight, Armchair, BarChart3 as ChartIcon, ChevronDown, ChevronRight, ClipboardCheck,
  ClipboardList, Flag, History, Star, UserCheck, Users,
} from 'lucide-react'
import { OwedStatCard, SubsStatCard } from '@/components/admin-stat-dialogs'
import { ManageOutingButton } from '@/components/manage-outing-button'
import { CompetitionCardLink } from '@/components/competition-card-link'
import { PastOutingCardLink } from '@/components/past-outing-card-link'
import { AdminHeader } from '@/components/admin-header'
import { OutingDate } from '@/components/outing-date'

export default async function AdminDashboard() {
  const session = await getServerSession(authOptions)

  if (!session || session.user.role !== 'admin') {
    redirect('/auth/signin')
  }

  // Fetch dashboard data
  const cutNow = new Date()
  const allOutings = await prisma.outing.findMany({
    include: {
      bookings: {
        include: {
          user: {
            include: {
              // Active cuts so the card can show each booked member's HI and PH
              handicapCuts: {
                where: { expiresAt: { gt: cutNow } },
                select: { amount: true, outingId: true }
              }
            }
          }
        }
      },
      // Tee ratings needed to derive the playing handicap on the card
      courseSetup: {
        include: { tee: { select: { name: true, par: true, courseRating: true, slopeRating: true, holes: true } } }
      },
      // Captain's Pick: active interest registrations, in sign-up order,
      // so the dashboard can show who's interested like the member view does
      interests: {
        where: { withdrawn: false },
        include: { user: { select: { name: true } } },
        orderBy: { registeredAt: 'asc' }
      },
      _count: {
        select: {
          bookings: true
        }
      }
    },
    orderBy: {
      date: 'desc'
    }
  })

  // Separate upcoming and past outings
  // Use start of today (midnight) so today's outings stay in "upcoming" until tomorrow
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const upcomingOutings = allOutings.filter(outing => new Date(outing.date) >= today).reverse() // Reverse to show earliest upcoming first
  const pastOutings = allOutings.filter(outing => new Date(outing.date) < today)

  // Separate open vs draft outings
  const openOutings = upcomingOutings.filter(outing => outing.status === 'open')
  const draftOutings = upcomingOutings.filter(outing => outing.status === 'draft')

  // Service account to exclude from member counts (admins are real members with extra privileges)
  const serviceAccountEmail = process.env.REPLY_TO_EMAIL || 'igss1994@yahoo.co.uk'

  const totalMembers = await prisma.user.count({
    where: {
      email: { not: serviceAccountEmail }
    }
  })

  // Count pending matchplay matches (matches without a winner in active competitions)
  const pendingMatches = await prisma.match.count({
    where: {
      winnerId: null,
      competition: {
        status: { in: ['draw_made', 'in_progress'] }
      },
      // Only count matches where both players are assigned (not byes or waiting for opponent)
      player1Id: { not: null },
      player2Id: { not: null }
    }
  })

  // Pending bookings with who/what for the Owed breakdown dialog
  const pendingBookings = await prisma.booking.findMany({
    where: {
      paymentStatus: 'pending'
    },
    select: {
      id: true,
      totalCost: true,
      costOverride: true,
      paymentReference: true,
      user: { select: { name: true } },
      outing: { select: { id: true, name: true, date: true } }
    }
  })

  const owedBreakdown = pendingBookings.map(booking => ({
    id: booking.id,
    member: booking.user.name,
    outingId: booking.outing.id,
    outingName: booking.outing.name,
    outingDate: booking.outing.date.toISOString(),
    // Effective cost: costOverride takes precedence over totalCost
    amount: booking.costOverride ?? booking.totalCost,
    reference: booking.paymentReference
  }))

  // Subs breakdown: every member's paid flag plus their golf/CP activity in
  // THIS subscription year (subs run the calendar year, 1 Jan - 31 Dec), so
  // unpaid-but-active members can be flagged for chasing - including anyone
  // who already played earlier in the year
  const startOfYear = new Date(today.getFullYear(), 0, 1)
  const endOfYear = new Date(today.getFullYear(), 11, 31, 23, 59, 59)
  const subsMembers = await prisma.user.findMany({
    where: {
      email: { not: serviceAccountEmail }
    },
    select: {
      id: true,
      name: true,
      memberNumber: true,
      subscriptionPaid: true,
      subscriptionPaidDate: true,
      bookings: {
        where: {
          outing: {
            date: { gte: startOfYear, lte: endOfYear },
            eventType: { in: ['golf_outing', 'captains_pick'] }
          }
        },
        select: { outing: { select: { name: true, date: true } } }
      },
      outingInterests: {
        where: {
          withdrawn: false,
          outing: { date: { gte: startOfYear, lte: endOfYear }, eventType: 'captains_pick' }
        },
        select: { outing: { select: { name: true } } }
      }
    },
    orderBy: { name: 'asc' }
  })

  const subsBreakdown = subsMembers.map(member => {
    // Booked outings (dated, past ones included) + CP interest; a
    // picked-and-booked member shows the outing once (booking wins over
    // the "(interested)" form)
    const bookedNames = Array.from(new Set(member.bookings.map(b => b.outing.name)))
    const bookedDisplay = Array.from(
      new Set(
        member.bookings.map(
          b => `${b.outing.name} (${new Date(b.outing.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })})`
        )
      )
    )
    const interestNames = member.outingInterests
      .filter(i => !bookedNames.includes(i.outing.name))
      .map(i => `${i.outing.name} (interested)`)
    return {
      id: member.id,
      name: member.name,
      memberNumber: member.memberNumber,
      paid: member.subscriptionPaid,
      paidDate: member.subscriptionPaidDate?.toISOString() ?? null,
      upcoming: [...bookedDisplay, ...Array.from(new Set(interestNames))]
    }
  })

  const approvals = await prisma.score.groupBy({
    by: ['outingId'],
    where: { enteredByMember: true, isVerified: false, totalPoints: { not: null } },
    _count: true,
  })
  const pendingApproval = approvals.reduce((count, row) => count + row._count, 0)
  const missingScores = pastOutings.filter(o =>
    o.eventType === 'golf_outing' && ['no_scores', 'partial'].includes(o.scoresStatus)
  )

  // Fetch active competitions
  const activeCompetitions = await prisma.competition.findMany({
    where: {
      status: { in: ['open', 'draw_made', 'in_progress'] }
    },
    include: {
      _count: {
        select: {
          entries: { where: { withdrawn: false } },
          matches: true
        }
      }
    },
    orderBy: { startDate: 'asc' },
    take: 3
  })

  const next = upcomingOutings.find(o => o.status !== 'cancelled')
  const booked = next ? calculateCurrentCapacity(next.bookings) : 0
  const guestCount = booked - (next?.bookings.length ?? 0)
  const todayLabel = (date: Date) => date.toLocaleDateString('en-GB', { timeZone: 'Europe/London' })
  const nextLabel = next && todayLabel(next.date) === todayLabel(new Date()) ? 'Today' : 'Next outing'

  return (
    <div className="admin-page">
      <ScrollToTop />
      <AdminHeader />
      <main className="admin-dashboard">
        <div className="min-w-0">
          {next && (
            <section aria-label="Featured outing" className="next-outing">
              <div className="outing-banner">
                <p>{nextLabel}{next.time && ` · ${next.time}`}{next.status === 'draft' && ' · Draft'}</p>
                <h2>{next.venue || next.name}</h2>
                {next.venue && next.venue !== next.name && <span>{next.name}</span>}
              </div>
              <div className="px-5 pb-4 sm:px-6">
                <div className="outing-when">
                  <OutingDate date={next.date} />
                  <div>
                    {next.eventType === 'captains_pick' && !booked
                      ? <span>{next.interests.length} interested · {next.capacity} places</span>
                      : <span>{booked} of {next.capacity} places booked</span>}
                    <span className="text-sm font-normal text-club-muted">
                      {next.bookings.length} {next.bookings.length === 1 ? 'member' : 'members'} · {guestCount} {guestCount === 1 ? 'guest' : 'guests'}
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Link className="club-primary flex-1" href={`/admin/bookings/${next.id}`}>
                    Manage bookings <ArrowRight aria-hidden size={18} />
                  </Link>
                  {isGolfEvent(next.eventType) && (
                    <Link className="club-secondary" href={`/admin/bookings/${next.id}#scores`}>
                      <ClipboardList aria-hidden size={18} /> Scores
                    </Link>
                  )}
                </div>
              </div>
            </section>
          )}

          <section className="admin-section">
            <h2>Needs attention</h2>
            {pendingApproval > 0 && (
              <details>
                <summary className="admin-task"><ClipboardCheck />{pendingApproval} {pendingApproval === 1 ? 'scorecard' : 'scorecards'} to approve <ChevronDown /></summary>
                {approvals.map(row => (
                  <Link key={row.outingId} href={`/admin/bookings/${row.outingId}#scores`} className="admin-subtask">
                    {allOutings.find(o => o.id === row.outingId)?.name} ({row._count}) <ChevronRight />
                  </Link>
                ))}
              </details>
            )}
            {missingScores.length > 0 && (
              <details>
                <summary className="admin-task"><Flag />{missingScores.length} {missingScores.length === 1 ? 'outing' : 'outings'} missing scores <ChevronDown /></summary>
                {missingScores.map(o => (
                  <Link key={o.id} href={`/admin/bookings/${o.id}#scores`} className="admin-subtask">
                    {o.name} · {formatDateUK(o.date)} <ChevronRight />
                  </Link>
                ))}
              </details>
            )}
            <OwedStatCard bookings={owedBreakdown} />
            <SubsStatCard members={subsBreakdown} totalMembers={totalMembers} />
            <details>
              <summary className="admin-task"><ChartIcon />All statistics<ChevronDown /></summary>
              <dl className="admin-stats">
                <div><dt>Open outings</dt><dd>{openOutings.length}</dd></div>
                <div title="Members see the details but cannot book yet"><dt>Draft outings</dt><dd>{draftOutings.length}</dd></div>
                <div><dt>Members</dt><dd>{totalMembers}</dd></div>
                <div><dt>Pending matches</dt><dd>{pendingMatches}</dd></div>
                <div><dt>Approvals</dt><dd>{pendingApproval}</dd></div>
                <div><dt>Missing scores</dt><dd>{missingScores.length}</dd></div>
              </dl>
            </details>
          </section>
        </div>
        <section className="admin-section admin-diary">
          <h2>Outings</h2>
          <AdminOutingTabs
            upcomingCount={upcomingOutings.length}
            pastCount={pastOutings.length}
            upcomingContent={
              <>
                {upcomingOutings.length === 0 ? (
                  <div className="py-5 text-center">
                    <p className="mb-3">No upcoming outings</p>
                    <Link className="club-primary" href="/admin/outings/create">Create Outing</Link>
                  </div>
                ) : (
                  <div className="divide-y divide-club-line">
                    {upcomingOutings.map(outing => {
                      const totalPeople = calculateCurrentCapacity(outing.bookings)
                      const totalRevenue = outing.bookings.reduce((sum, b) => sum + (b.costOverride ?? b.totalCost), 0)
                      const progressPercentage = outing.capacity ? Math.round(totalPeople / outing.capacity * 100) : 0
                      const deadline = outing.status !== 'draft' && outing.registrationDeadline && outing.registrationDeadline.getFullYear() >= 2020
                        ? formatDateUK(outing.registrationDeadline) : 'TBC'
                      return (
                        <article key={outing.id} data-testid="admin-outing-card" className="py-3">
                          <div className="flex items-center gap-3">
                            <OutingDate date={outing.date} />
                            <div className="min-w-0 flex-1 break-words">
                              <h3 className="font-semibold">{outing.name}</h3>
                              {outing.venue && outing.venue !== outing.name && <p className="text-sm text-club-muted">{outing.venue}</p>}
                              <p className="text-sm text-club-green">
                                <span className="capitalize">{outing.status}</span>{outing.time && ` · ${outing.time}`}
                              </p>
                            </div>
                            <ManageOutingButton outingId={outing.id} />
                          </div>
                          <div className="mt-2 flex flex-wrap justify-between gap-1 text-sm text-club-muted">
                            <span>{outing.eventType === 'captains_pick' && !totalPeople
                              ? `${outing.interests.length}/${outing.capacity} interested`
                              : `${totalPeople}/${outing.capacity} · ${outing.capacity - totalPeople} left`}</span>
                            <span>{formatGBP(totalRevenue)} total</span>
                          </div>
                          <progress aria-label={`${progressPercentage}% booked`} value={totalPeople} max={outing.capacity || 1} className="admin-progress" />
                          <p className="mb-1 text-sm text-club-muted">
                            {outing.memberPrice == null ? 'Price TBC' : `Member ${formatGBP(outing.memberPrice)}`}
                            {outing.guestPrice != null && outing.eventType !== 'agm' && ` · Guest ${formatGBP(outing.guestPrice)}`}
                            {' · '}Deadline {deadline}
                          </p>
                        {outing.eventType === 'christmas_dinner' && (
                          <Link
                            href={`/admin/bookings/${outing.id}#seating`}
                            className="mb-3 flex items-center justify-center gap-2 w-full min-h-[44px] rounded-lg border border-red-200 bg-red-50 text-red-800 text-sm font-semibold hover:bg-red-100"
                            data-testid="dashboard-seating-plan-link"
                          >
                            <Armchair className="w-4 h-4" /> Seating plan
                          </Link>
                        )}

                        {/* Captain's Pick: who's interested - Collapsible (parity
                            with the member dashboard's "Who's Interested" list) */}
                        {outing.eventType === 'captains_pick' && outing.interests?.length > 0 && (
                          <details className="group border-t border-gray-100 pt-3 mb-3">
                            <summary className="cursor-pointer list-none">
                              <div className="flex items-center justify-between p-2 bg-amber-50 rounded-lg hover:bg-amber-100 transition-colors">
                                <span className="text-xs font-medium text-amber-900 flex items-center">
                                  <Star className="w-3.5 h-3.5 mr-1.5" />
                                  {outing.interests.length} interested
                                  {outing.interests.filter((i: any) => i.picked).length > 0
                                    ? ` · ${outing.interests.filter((i: any) => i.picked).length} picked`
                                    : ''}
                                </span>
                                <ChevronDown className="w-4 h-4 text-amber-600 group-open:rotate-180 transition-transform" />
                              </div>
                            </summary>
                            <div className="mt-3 space-y-2 max-h-64 overflow-y-auto" data-testid="interested-list">
                              {outing.interests.map((interest: any) => (
                                <div key={interest.id} className="bg-gray-50 rounded-lg p-2 sm:p-3">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <div className="w-7 h-7 bg-gradient-to-br from-amber-400 to-orange-500 rounded-full flex items-center justify-center flex-shrink-0">
                                        <span className="text-white font-bold text-[10px]">
                                          {interest.user.name.split(' ').map((n: string) => n[0]).join('')}
                                        </span>
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-xs font-semibold text-gray-900 truncate">{interest.user.name}</p>
                                        <p className="text-[10px] text-gray-500">
                                          Registered {new Date(interest.registeredAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                                          {interest.addedByAdmin ? ' · added by admin' : ''}
                                        </p>
                                      </div>
                                    </div>
                                    {interest.picked && (
                                      <span className="text-xs font-semibold text-green-700 bg-green-100 px-2 py-0.5 rounded-full whitespace-nowrap flex items-center gap-1">
                                        <UserCheck className="w-3 h-3" />
                                        Picked
                                      </span>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </details>
                        )}

                        {/* Booking Details - Collapsible */}
                        {outing.bookings.length > 0 && (
                          <details className="group border-t border-gray-100 pt-3">
                            <summary className="cursor-pointer list-none">
                              <div className="flex items-center justify-between p-2 bg-emerald-50 rounded-lg hover:bg-emerald-100 transition-colors">
                                <span className="text-sm font-medium text-club-green flex items-center">
                                  <Users className="w-3.5 h-3.5 mr-1.5" />
                                  {outing.bookings.length} {outing.bookings.length === 1 ? 'booking' : 'bookings'} ({totalPeople} {totalPeople === 1 ? 'person' : 'people'})
                                </span>
                                <ChevronDown className="w-4 h-4 text-club-green group-open:rotate-180 transition-transform" />
                              </div>
                            </summary>
                            <div className="mt-3 space-y-2 max-h-64 overflow-y-auto">
                              {outing.bookings.map((booking: any) => {
                                const guests = JSON.parse(booking.guests || '[]')
                                // Golf events: show the member's handicap index (cut-adjusted unless the
                                // outing ignores cuts) and, once a tee is set, their playing handicap.
                                const golf = isGolfEvent(outing.eventType)
                                const cut = outing.applyHandicapCuts
                                  ? (booking.user.handicapCuts || [])
                                      .filter((c: any) => c.outingId !== outing.id)
                                      .reduce((sum: number, c: any) => sum + c.amount, 0)
                                  : 0
                                const hi = booking.user.handicap - cut
                                const tee = outing.courseSetup?.tee
                                const ph = golf && tee && tee.courseRating != null && tee.slopeRating != null
                                  ? calculatePlayingHandicap(hi, tee.courseRating, tee.slopeRating, tee.par, getHoleCount(tee))
                                  : null
                                return (
                                  <div key={booking.id} className="bg-gray-50 rounded-lg p-2 sm:p-3" data-testid="dashboard-booking-row">
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-2 min-w-0">
                                        <div className="w-7 h-7 bg-gradient-to-br from-green-400 to-blue-500 rounded-full flex items-center justify-center flex-shrink-0">
                                          <span className="text-white font-bold text-[10px]">
                                            {booking.user.name.split(' ').map((n: string) => n[0]).join('')}
                                          </span>
                                        </div>
                                        <div className="min-w-0">
                                          <p className="text-xs font-semibold text-gray-900 truncate">{booking.user.name}</p>
                                          <p className="text-[11px] text-gray-500 truncate">
                                            {golf && (
                                              <span className="text-gray-700">
                                                HI <span className="font-semibold">{hi.toFixed(1)}</span>
                                                {cut > 0 && <span className="text-amber-600"> ↓{cut}</span>}
                                                {ph !== null && <span className="text-blue-700 font-semibold"> · PH {ph}</span>}
                                              </span>
                                            )}
                                            {golf && guests.length > 0 && ' · '}
                                            {guests.length > 0 ? `+${guests.length} guest${guests.length > 1 ? 's' : ''}` : (golf ? '' : 'No guests')}
                                          </p>
                                        </div>
                                      </div>
                                      <span className="text-xs font-semibold text-green-700 bg-green-100 px-2 py-0.5 rounded-full whitespace-nowrap">
                                        {formatGBP(booking.costOverride ?? booking.totalCost)}
                                      </span>
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          </details>
                        )}
                        </article>
                      )
                    })}
                  </div>
                )}
              </>
            }
          pastContent={
            <Card className="shadow-lg border-0 bg-white/80 backdrop-blur-sm">
              <CardContent className="p-3 sm:p-6">
                {pastOutings.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <History className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                    <p className="text-sm">No previous outings yet</p>
                  </div>
                ) : (
                  <div className="space-y-2 sm:space-y-3">
                    {pastOutings.map((outing: any) => {
                      const totalPeople = outing.bookings.reduce((total: number, booking: any) => {
                        const guests = JSON.parse(booking.guests || '[]')
                        return total + 1 + guests.length
                      }, 0)
                      const totalRevenue = outing.bookings.reduce((sum: number, booking: any) => sum + (booking.costOverride ?? booking.totalCost), 0)
                      const unpaidCount = outing.bookings.filter((b: any) => b.paymentStatus === 'pending').length

                      return (
                        <PastOutingCardLink
                          key={outing.id}
                          id={outing.id}
                          name={outing.name}
                          date={new Date(outing.date)}
                          totalPeople={totalPeople}
                          totalRevenue={totalRevenue}
                          unpaidCount={unpaidCount}
                          eventType={outing.eventType}
                        />
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          }
        />
        </section>
        {activeCompetitions.length > 0 && (
          <section className="admin-section">
            <div className="flex items-center justify-between">
              <h2>Competitions</h2>
              <Link href="/admin/competitions" className="club-link">Manage all <ChevronRight size={16} /></Link>
            </div>
            {activeCompetitions.map(comp => (
              <CompetitionCardLink
                key={comp.id}
                id={comp.id}
                name={comp.name}
                status={comp.status}
                entriesCount={comp._count.entries}
                matchesCount={comp._count.matches}
                colors={{ bg: 'bg-white', border: 'border-club-line hover:border-club-green', icon: 'bg-emerald-50', accent: 'text-club-green' }}
              />
            ))}
          </section>
        )}
      </main>
    </div>
  )
}
