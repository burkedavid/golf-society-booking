'use client'

import React, { useState, useEffect, useRef, lazy, Suspense } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRefreshOnResume } from '@/lib/use-refresh-on-resume'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { CalendarDays, Users, Clock, MapPin, PoundSterling, TreePine, UserCheck, History, ChevronDown, ChevronRight, Settings, Trophy, Copy, CheckCircle, Utensils, Star, Shirt } from 'lucide-react'
import { WhosGoing } from '@/components/whos-going'
import { DASHBOARD_TAB_EVENT } from '@/components/dashboard-tab-shortcut'
import { formatDateUK } from '@/lib/utils'
import { calculatePlayingHandicap, getHoleCount } from '@/lib/stableford'
import { getCaptainsPickPhase } from '@/lib/captains-pick'
import { isGolfEvent } from '@/lib/booking'

const DashboardLeaderboardCard = lazy(() =>
  import('@/components/dashboard-leaderboard-card').then(mod => ({ default: mod.DashboardLeaderboardCard }))
)

// Helper: Check if an event day is still "current"
function isEventDayCurrent(eventDate: Date | string): boolean {
  const now = new Date()
  const eventDateObj = new Date(eventDate)
  const endOfEventDay = new Date(eventDateObj)
  endOfEventDay.setDate(endOfEventDay.getDate() + 1)
  endOfEventDay.setHours(0, 0, 0, 0)
  return now < endOfEventDay
}

function getEventConfig(eventType: string) {
  switch (eventType) {
    case 'agm':
      return {
        icon: UserCheck,
        colors: {
          iconColor: 'text-blue-600',
          cardBg: 'bg-gradient-to-r from-white to-blue-50',
          cardBorder: 'border-blue-100'
        }
      }
    case 'christmas_dinner':
      return {
        icon: TreePine,
        colors: {
          iconColor: 'text-red-600',
          cardBg: 'bg-gradient-to-r from-white to-red-50',
          cardBorder: 'border-red-100'
        }
      }
    case 'captains_pick':
      return {
        icon: Star,
        colors: {
          iconColor: 'text-amber-600',
          cardBg: 'bg-gradient-to-r from-white to-amber-50',
          cardBorder: 'border-amber-100'
        }
      }
    default:
      return {
        icon: CalendarDays,
        colors: {
          iconColor: 'text-green-600',
          cardBg: 'bg-gradient-to-r from-white to-green-50',
          cardBorder: 'border-green-100'
        }
      }
  }
}

interface DashboardTabsProps {
  upcomingOutings: any[]
  userBookings: any[]
  pastUserBookings: any[]
  session: {
    user: {
      handicap: number
      handicapCut: number
    }
  }
  liveLeaderboardOutingId?: string
  currentUserId?: string
  myInterests?: { outingId: string; picked: boolean }[]
}

export function DashboardTabsClient({ upcomingOutings, userBookings, pastUserBookings, session, liveLeaderboardOutingId, currentUserId, myInterests = [] }: DashboardTabsProps) {
  // Server-rendered bookings: re-fetch when the member comes back to the app, or the
  // installed iPhone app keeps showing the page as it was when they left
  const router = useRouter()
  useRefreshOnResume(() => router.refresh())
  const now = new Date()
  // Members with an upcoming booking land on My Bookings (older members could not find
  // their booking behind the Events tab). Tab positions are unchanged.
  const defaultTab = userBookings.length > 0 ? 'bookings' : 'events'
  const [activeTab, setActiveTab] = useState<string>(defaultTab)
  const tabsRef = useRef<HTMLDivElement>(null)
  const showBookings = () => setActiveTab('bookings')

  // Stat tiles above the tabs act as shortcuts (see DashboardTabShortcut)
  useEffect(() => {
    const onShowTab = (e: Event) => {
      const tab = (e as CustomEvent<string>).detail
      if (tab !== 'events' && tab !== 'bookings') return
      setActiveTab(tab)
      tabsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
    window.addEventListener(DASHBOARD_TAB_EVENT, onShowTab)
    return () => window.removeEventListener(DASHBOARD_TAB_EVENT, onShowTab)
  }, [])
  const [copiedRef, setCopiedRef] = useState<string | null>(null)
  const [expandedAttendees, setExpandedAttendees] = useState<Set<string>>(new Set())

  const copyReference = async (ref: string) => {
    try {
      await navigator.clipboard.writeText(ref)
      setCopiedRef(ref)
      setTimeout(() => setCopiedRef(null), 2000)
    } catch (err) {
      console.error('Failed to copy:', err)
    }
  }

  return (
    <>
    {liveLeaderboardOutingId && (
      <Suspense fallback={null}>
        <DashboardLeaderboardCard outingId={liveLeaderboardOutingId} currentUserId={currentUserId} />
      </Suspense>
    )}
    <div ref={tabsRef} className="scroll-mt-2">
    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
      <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm border-b border-gray-200 rounded-t-lg overflow-hidden">
        <TabsList className="grid w-full grid-cols-2 h-12 bg-gray-100 rounded-none p-1">
          <TabsTrigger
            value="events"
            data-testid="tab-events"
            className="min-h-[44px] text-sm font-semibold data-[state=active]:bg-white data-[state=active]:text-green-700 data-[state=active]:shadow-sm rounded-md"
          >
            <CalendarDays className="w-4 h-4 mr-1.5" />
            Events ({upcomingOutings.length})
          </TabsTrigger>
          <TabsTrigger
            value="bookings"
            data-testid="tab-bookings"
            className="min-h-[44px] text-sm font-semibold data-[state=active]:bg-white data-[state=active]:text-blue-700 data-[state=active]:shadow-sm rounded-md"
          >
            <Users className="w-4 h-4 mr-1.5" />
            My Bookings ({userBookings.length})
          </TabsTrigger>
        </TabsList>
      </div>

      {/* Events Tab */}
      <TabsContent value="events" className="mt-0 p-3 sm:p-6">
        {upcomingOutings.length === 0 ? (
          <div className="text-center py-8 sm:py-16">
            <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-full w-16 h-16 sm:w-24 sm:h-24 flex items-center justify-center mx-auto mb-3 sm:mb-6">
              <CalendarDays className="h-8 w-8 sm:h-12 sm:w-12 text-gray-400" />
            </div>
            <h3 className="text-base sm:text-xl font-semibold text-gray-900 mb-2">
              {userBookings.length > 0 ? 'No new outings to book' : 'No upcoming events'}
            </h3>
            <p className="text-gray-600 max-w-md mx-auto text-sm sm:text-base">
              {userBookings.length > 0
                ? `You're already booked on ${userBookings.length === 1 ? 'an outing' : `${userBookings.length} outings`}. New society events will appear here.`
                : 'Check back soon for new society events.'}
            </p>
            {userBookings.length > 0 && (
              <Button
                type="button"
                onClick={showBookings}
                className="mt-4 min-h-[48px] px-6 text-base bg-green-600 hover:bg-green-700 text-white"
                data-testid="events-empty-see-bookings"
              >
                See my booking{userBookings.length > 1 ? 's' : ''}
              </Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:gap-8 xl:grid-cols-2 xl:items-start">
            {upcomingOutings.map((outing: any) => {
              const totalPeople = outing.bookings.reduce((total: number, booking: any) => {
                const guests = JSON.parse(booking.guests || '[]')
                return total + 1 + guests.length
              }, 0)
              const availableSpaces = outing.capacity - totalPeople
              const progressPercentage = (totalPeople / outing.capacity) * 100
              const daysUntilDeadline = outing.registrationDeadline
                ? Math.ceil((new Date(outing.registrationDeadline).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
                : null
              const registrationOpen = outing.registrationDeadline
                ? new Date(outing.registrationDeadline) >= now
                : false

              const eventConfig = getEventConfig(outing.eventType)
              const EventIcon = eventConfig.icon

              // Draft outings are "save the date" announcements: details may not be
              // known yet, so the card hides unknowns instead of printing TBC.
              const isComingSoon = outing.status === 'draft'
              const daysUntilEvent = Math.ceil((new Date(outing.date).getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
              const eventCountdown = daysUntilEvent > 1 ? `in ${daysUntilEvent} days` : daysUntilEvent === 1 ? 'tomorrow' : daysUntilEvent === 0 ? 'today' : null

              // Captain's Pick card state
              const isCaptainsPick = outing.eventType === 'captains_pick'
              const cpPhase = isCaptainsPick ? getCaptainsPickPhase(outing) : null
              const myInterest = isCaptainsPick ? myInterests.find(i => i.outingId === outing.id) : undefined
              const interestCount = outing._count?.interests ?? 0

              return (
                <div key={outing.id} data-testid="outing-card" className={`${eventConfig.colors.cardBg} border-2 ${eventConfig.colors.cardBorder} rounded-xl p-3 sm:p-8 hover:shadow-lg transition-all duration-300`}>
                  <div className="flex flex-col lg:flex-row lg:justify-between lg:items-start gap-3 lg:gap-6">
                    <div className="flex-1 min-w-0">
                      <h3 className="text-base sm:text-2xl font-bold text-gray-900 mb-1 sm:mb-3 flex flex-wrap items-center gap-y-1">
                        <EventIcon className={`w-4 h-4 sm:w-6 sm:h-6 mr-1 sm:mr-3 ${eventConfig.colors.iconColor}`} />
                        <span className="min-w-0 break-words">{outing.name}</span>
                        {isComingSoon && (
                          <span className="ml-2 inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-medium bg-amber-100 text-amber-800 border border-amber-200 whitespace-nowrap flex-shrink-0">
                            <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-pulse"></span>
                            Coming Soon
                          </span>
                        )}
                      </h3>
                      <p className="text-gray-600 mb-3 sm:mb-6 text-xs sm:text-lg leading-relaxed">{outing.description}</p>

                      {/* Info Grid */}
                      <div className={`grid ${isComingSoon ? 'grid-cols-2 md:grid-cols-3' : 'grid-cols-3 md:grid-cols-4'} sm:grid-cols-2 gap-1.5 sm:gap-4 lg:gap-6 mb-2 sm:mb-4`}>
                        <div className="bg-blue-50 rounded-lg p-1.5 sm:p-4 border border-blue-100">
                          <div className="flex items-center mb-0.5 sm:mb-2">
                            <CalendarDays className="w-2.5 h-2.5 sm:w-4 sm:h-4 mr-0.5 sm:mr-2 text-blue-600" />
                            <span className="font-semibold text-blue-800 text-[10px] sm:text-sm">Date</span>
                          </div>
                          <p className="text-gray-900 font-medium text-[10px] sm:text-base leading-tight">{formatDateUK(outing.date)}</p>
                          <p className="text-gray-600 text-[9px] sm:text-sm mt-0 sm:mt-1">{outing.time || eventCountdown || 'Time TBC'}</p>
                        </div>

                        {!isComingSoon && (
                        <div className="bg-yellow-50 rounded-lg p-1.5 sm:p-4 border border-yellow-100">
                          <div className="flex items-center mb-0.5 sm:mb-2">
                            <Clock className="w-2.5 h-2.5 sm:w-4 sm:h-4 mr-0.5 sm:mr-2 text-yellow-600" />
                            <span className="font-semibold text-yellow-800 text-[10px] sm:text-sm">Deadline</span>
                          </div>
                          <p className="text-gray-900 font-medium text-[10px] sm:text-base leading-tight">
                            {daysUntilDeadline === null ? 'TBC' :
                             daysUntilDeadline > 0 ? `${daysUntilDeadline} days` : 'Closed'}
                          </p>
                        </div>
                        )}

                        <div className="bg-green-50 rounded-lg p-1.5 sm:p-4 border border-green-100">
                          <div className="flex items-center mb-0.5 sm:mb-2">
                            <PoundSterling className="w-2.5 h-2.5 sm:w-4 sm:h-4 mr-0.5 sm:mr-2 text-green-600" />
                            <span className="font-semibold text-green-800 text-[10px] sm:text-sm">Price</span>
                          </div>
                          <p className="text-gray-900 font-medium text-[10px] sm:text-base leading-tight">
                            {outing.memberPrice != null ? `£${outing.memberPrice}` : 'To be confirmed'}
                          </p>
                          {outing.guestsEnabled ? (
                            <p className="text-gray-600 text-[9px] sm:text-xs mt-0 sm:mt-1">
                              {outing.guestPrice != null ? `Guest: £${outing.guestPrice}` : 'Guests welcome'}
                            </p>
                          ) : (
                            <p className="text-purple-600 text-[9px] sm:text-xs mt-0 sm:mt-1 font-medium">
                              Members only
                            </p>
                          )}
                        </div>

                        <div className={`bg-cyan-50 rounded-lg p-1.5 sm:p-4 border border-cyan-100 ${isComingSoon ? 'col-span-2' : 'col-span-3'} sm:col-span-1`}>
                          <div className="flex items-center mb-0.5 sm:mb-2">
                            <MapPin className="w-2.5 h-2.5 sm:w-4 sm:h-4 mr-0.5 sm:mr-2 text-cyan-600 flex-shrink-0" />
                            <span className="font-semibold text-cyan-700 text-[10px] sm:text-sm">Venue</span>
                          </div>
                          <p className="text-gray-900 font-medium text-[10px] sm:text-base leading-snug break-words">{outing.venue}</p>
                        </div>
                      </div>

                      {/* Booking Status */}
                      {outing.status !== 'draft' && (
                        <div className="bg-gray-50 rounded-lg p-2 sm:p-4 border border-gray-200">
                          <div className="flex items-center justify-between mb-2 sm:mb-3">
                            <div className="flex items-center">
                              <Users className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2 text-gray-600" />
                              <span className="font-semibold text-gray-800 text-xs sm:text-sm">Status</span>
                            </div>
                            {isCaptainsPick ? (
                              <span className={`inline-flex items-center gap-1.5 px-1 sm:px-2 py-0.5 sm:py-1 rounded-full text-xs font-medium whitespace-nowrap ${
                                cpPhase === 'interest_open' ? 'bg-amber-100 text-amber-800' :
                                cpPhase === 'picking' ? 'bg-orange-100 text-orange-800' :
                                cpPhase === 'team_announced' ? 'bg-blue-100 text-blue-700' :
                                'bg-red-100 text-red-700'
                              }`}>
                                {(cpPhase === 'interest_open' || cpPhase === 'picking') && (
                                  <span className={`w-1.5 h-1.5 rounded-full animate-pulse ${cpPhase === 'interest_open' ? 'bg-amber-500' : 'bg-orange-500'}`}></span>
                                )}
                                {cpPhase === 'interest_open' ? 'Interest Open' :
                                 cpPhase === 'picking' ? 'Team Being Selected' :
                                 cpPhase === 'team_announced' ? 'Team Selected' : 'Closed'}
                              </span>
                            ) : (
                            <span className={`px-1 sm:px-2 py-0.5 sm:py-1 rounded-full text-xs font-medium ${
                              outing.status === 'open' && daysUntilDeadline !== null && daysUntilDeadline > 7 ? 'bg-green-100 text-green-700' :
                              outing.status === 'open' && daysUntilDeadline !== null && daysUntilDeadline > 0 ? 'bg-yellow-100 text-yellow-700' :
                              'bg-red-100 text-red-700'
                            }`}>
                              {outing.status === 'open' && daysUntilDeadline !== null && daysUntilDeadline > 7 ? 'Open' :
                               outing.status === 'open' && daysUntilDeadline !== null && daysUntilDeadline > 0 ? 'Closing Soon' : 'Closed'}
                            </span>
                            )}
                          </div>

                          {isCaptainsPick && cpPhase !== 'team_announced' ? (
                            <div className="mb-1 sm:mb-2">
                              <div className="flex justify-between text-xs sm:text-sm text-gray-600 mb-1">
                                <span>{interestCount} interested</span>
                                <span>{outing.capacity} places</span>
                              </div>
                              <div className="w-full bg-gray-200 rounded-full h-2 sm:h-3">
                                <div
                                  className="h-2 sm:h-3 rounded-full transition-all duration-300 bg-amber-500"
                                  style={{ width: `${Math.min((interestCount / outing.capacity) * 100, 100)}%` }}
                                ></div>
                              </div>
                              <div className="text-center text-xs text-gray-500 mt-0.5 sm:mt-1">
                                The captain picks the team from interested members
                              </div>
                            </div>
                          ) : (
                          <div className="mb-1 sm:mb-2">
                            <div className="flex justify-between text-xs sm:text-sm text-gray-600 mb-1">
                              <span>{totalPeople} booked</span>
                              <span>{availableSpaces} left</span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-2 sm:h-3">
                              <div
                                className={`h-2 sm:h-3 rounded-full transition-all duration-300 ${
                                  progressPercentage >= 90 ? 'bg-red-500' :
                                  progressPercentage >= 70 ? 'bg-yellow-500' : 'bg-green-500'
                                }`}
                                style={{ width: `${Math.min(progressPercentage, 100)}%` }}
                              ></div>
                            </div>
                            <div className="text-center text-xs text-gray-500 mt-0.5 sm:mt-1">
                              {Math.round(progressPercentage)}% full &bull; {outing.capacity} total
                            </div>
                          </div>
                          )}
                        </div>
                      )}

                      {/* Who's Going — Captain's Pick shows who's interested pre-announce
                          and the picked team after; other events show booked attendees */}
                      {isCaptainsPick && cpPhase === 'team_announced' && (outing.interests?.filter((i: any) => i.picked).length ?? 0) > 0 ? (
                        <div className="mt-3">
                          <WhosGoing
                            title="The Team"
                            attendees={outing.interests.filter((i: any) => i.picked).map((i: any) => i.user?.name || 'Member').sort()}
                            guestCount={0}
                          />
                        </div>
                      ) : isCaptainsPick && (cpPhase === 'interest_open' || cpPhase === 'picking') && (outing.interests?.length ?? 0) > 0 ? (
                        <div className="mt-3">
                          <WhosGoing
                            title="Who's Interested"
                            attendees={outing.interests.map((i: any) => i.user?.name || 'Member').sort()}
                            guestCount={0}
                          />
                        </div>
                      ) : !isCaptainsPick && outing.status === 'open' && outing.bookings?.length > 0 ? (
                        <div className="mt-3">
                          <WhosGoing
                            attendees={outing.bookings.map((b: any) => b.user?.name || 'Member').sort()}
                            guestCount={outing.bookings.reduce((sum: number, b: any) => sum + JSON.parse(b.guests || '[]').length, 0)}
                          />
                        </div>
                      ) : null}
                    </div>

                    {/* Book Now Button */}
                    <div className="flex-shrink-0 lg:ml-8">
                      <div className="text-center lg:text-right">
                        {isCaptainsPick && cpPhase !== 'closed' ? (
                          cpPhase === 'interest_open' ? (
                            myInterest ? (
                              <Link href={`/book/${outing.id}`} data-testid="captains-pick-interested-link">
                                <Button
                                  variant="outline"
                                  className="w-full lg:w-auto border-green-300 bg-green-50 text-green-800 hover:bg-green-100 font-semibold px-4 sm:px-8 py-2 sm:py-4 rounded-lg text-sm sm:text-lg min-w-[120px] sm:min-w-[140px]"
                                >
                                  <CheckCircle className="w-4 h-4 mr-1.5" />
                                  Interested
                                </Button>
                              </Link>
                            ) : (
                              <Link href={`/book/${outing.id}`} data-testid="register-interest-link">
                                <Button className="w-full lg:w-auto bg-amber-600 hover:bg-amber-700 text-white font-semibold px-4 sm:px-8 py-2 sm:py-4 rounded-lg shadow-lg hover:shadow-xl transition-all duration-300 text-sm sm:text-lg min-w-[120px] sm:min-w-[140px]">
                                  Register Interest
                                </Button>
                              </Link>
                            )
                          ) : cpPhase === 'picking' ? (
                            <Button
                              disabled
                              className="w-full lg:w-auto bg-orange-500 text-white font-semibold px-4 sm:px-8 py-2 sm:py-4 rounded-lg text-sm sm:text-lg min-w-[120px] sm:min-w-[140px] opacity-70 cursor-not-allowed"
                            >
                              Picking Team...
                            </Button>
                          ) : cpPhase === 'team_announced' && myInterest?.picked ? (
                            <Link href={`/book/${outing.id}`} data-testid="complete-booking-link">
                              <Button className="w-full lg:w-auto bg-green-600 hover:bg-green-700 text-white font-semibold px-4 sm:px-8 py-2 sm:py-4 rounded-lg shadow-lg hover:shadow-xl transition-all duration-300 text-sm sm:text-lg min-w-[120px] sm:min-w-[140px] animate-pulse">
                                You&apos;re In — Book Now
                              </Button>
                            </Link>
                          ) : cpPhase === 'team_announced' && myInterest ? (
                            <Link href={`/book/${outing.id}`}>
                              <Button
                                variant="outline"
                                className="w-full lg:w-auto border-gray-300 bg-gray-50 text-gray-600 font-semibold px-4 sm:px-8 py-2 sm:py-4 rounded-lg text-sm sm:text-lg min-w-[120px] sm:min-w-[140px]"
                              >
                                Reserve List
                              </Button>
                            </Link>
                          ) : (
                            <Button
                              disabled
                              className="w-full lg:w-auto bg-gray-400 text-white font-semibold px-4 sm:px-8 py-2 sm:py-4 rounded-lg text-sm sm:text-lg min-w-[120px] sm:min-w-[140px] opacity-50 cursor-not-allowed"
                            >
                              Team Selected
                            </Button>
                          )
                        ) : outing.status === 'open' && registrationOpen ? (
                          <Link href={`/book/${outing.id}`} data-testid="book-now-button">
                            <Button
                              className={`w-full lg:w-auto ${outing.eventType === 'christmas_dinner' ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'} text-white font-semibold px-4 sm:px-8 py-2 sm:py-4 rounded-lg shadow-lg hover:shadow-xl transition-all duration-300 text-sm sm:text-lg min-w-[120px] sm:min-w-[140px]`}
                            >
                              Book Now
                            </Button>
                          </Link>
                        ) : isComingSoon ? (
                          <div
                            data-testid="coming-soon-banner"
                            className={`w-full lg:w-auto flex items-center justify-center gap-2 ${outing.eventType === 'christmas_dinner' ? 'bg-red-50 border-red-200 text-red-800' : 'bg-amber-50 border-amber-200 text-amber-800'} border rounded-lg px-4 sm:px-6 py-2.5 sm:py-3 text-sm sm:text-base font-semibold`}
                          >
                            <CalendarDays className="w-4 h-4 flex-shrink-0" />
                            <span>Save the date &bull; Booking opens soon</span>
                          </div>
                        ) : (
                          <Button
                            className={`w-full lg:w-auto ${outing.eventType === 'christmas_dinner' ? 'bg-red-600' : 'bg-green-600'} text-white font-semibold px-4 sm:px-8 py-2 sm:py-4 rounded-lg shadow-lg transition-all duration-300 text-sm sm:text-lg min-w-[120px] sm:min-w-[140px] opacity-50 cursor-not-allowed`}
                            disabled
                          >
                            {outing.status === 'cancelled' ? 'Cancelled' : 'Reg Closed'}
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </TabsContent>

      {/* My Bookings Tab */}
      <TabsContent value="bookings" data-testid="my-event-bookings" className="mt-0 p-3 sm:p-6">
        {userBookings.length === 0 ? (
          <div className="bg-green-50 border border-green-200 rounded-xl p-4 sm:p-6 text-center mb-4">
            <CalendarDays className="w-10 h-10 text-green-300 mx-auto mb-2" />
            <h3 className="text-sm sm:text-base font-semibold text-green-800 mb-1">No Upcoming Bookings</h3>
            <p className="text-xs sm:text-sm text-green-600">
              When you book an outing, your booking details and meal choices will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-3 sm:space-y-6">
            {userBookings.map((booking: any) => {
              // Inter-society outings ignore handicap cuts
              const memberCut = booking.outing?.applyHandicapCuts === false ? 0 : session.user.handicapCut
              const guests = JSON.parse(booking.guests || '[]')
              const memberMeals = JSON.parse(booking.memberMeals || '{}')
              const guestMeals = JSON.parse(booking.guestMeals || '[]')
              const bookingEventConfig = getEventConfig(booking.outing.eventType)

              return (
                <div key={booking.id} className={`${bookingEventConfig.colors.cardBg} border-2 ${bookingEventConfig.colors.cardBorder} rounded-xl p-3 sm:p-6 hover:shadow-lg transition-all duration-300`}>
                  <div className="flex flex-col space-y-3 sm:space-y-4">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2 sm:gap-3">
                        <div className="flex-1 min-w-0">
                          <h4 className="text-base sm:text-xl font-bold text-gray-900 mb-1 sm:mb-2 flex items-start">
                            {React.createElement(bookingEventConfig.icon, { className: `w-3 h-3 sm:w-5 sm:h-5 mr-1 sm:mr-2 flex-shrink-0 mt-1 ${bookingEventConfig.colors.iconColor}` })}
                            <span>{booking.outing.name}</span>
                          </h4>
                          <div className="space-y-0.5 sm:space-y-2 text-gray-600 text-xs sm:text-base">
                            <p className="flex items-start">
                              <MapPin className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2 text-red-500 flex-shrink-0 mt-0.5" />
                              <span className="break-words leading-snug">{booking.outing.venue}</span>
                            </p>
                            <p className="flex items-center">
                              <CalendarDays className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2 text-green-500 flex-shrink-0" />
                              <span>{formatDateUK(booking.outing.date)} at {booking.outing.time || 'TBC'}</span>
                            </p>
                            {booking.outing.dressCode && (
                              <p className="flex items-center" data-testid="booking-card-dress-code">
                                <Shirt className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2 text-purple-500 flex-shrink-0" />
                                <span>Dress code: <span className="font-semibold">{booking.outing.dressCode}</span></span>
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex-shrink-0">
                          <div className="bg-blue-600 text-white rounded-lg px-2 py-1.5 sm:p-4 shadow-md text-center">
                            <div className="text-sm sm:text-2xl font-bold">
                              £{(booking.costOverride ?? booking.totalCost).toFixed(2)}
                              {booking.costOverride !== null && (
                                <span className="ml-1 text-xs sm:text-sm line-through opacity-60">
                                  £{booking.totalCost.toFixed(0)}
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-blue-100">
                              {guests.length === 0 ? 'Solo' : `+${guests.length} guest${guests.length !== 1 ? 's' : ''}`}
                            </div>
                          </div>
                        </div>
                      </div>

                      {booking.paymentReference && (
                        <button
                          onClick={() => copyReference(booking.paymentReference)}
                          className="w-full px-2 py-1.5 bg-gray-50 border border-gray-200 rounded-lg active:bg-gray-100 transition-colors touch-manipulation"
                        >
                          <p className="text-xs text-gray-500 text-center flex items-center justify-center gap-1.5">
                            Payment Ref: <span className="font-mono font-semibold text-gray-700">{booking.paymentReference}</span>
                            {copiedRef === booking.paymentReference ? (
                              <CheckCircle className="w-3.5 h-3.5 text-green-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-gray-400" />
                            )}
                          </p>
                        </button>
                      )}

                      {isEventDayCurrent(booking.outing.date) && (
                        <div className="w-full flex gap-2">
                          <Link href={`/manage-booking/${booking.id}`} className="flex-1">
                            <Button className="w-full bg-green-600 hover:bg-green-700 text-white shadow-md font-medium py-2 sm:py-1">
                              <Settings className="w-4 h-4 mr-2" />
                              Manage Booking
                            </Button>
                          </Link>
                          {isGolfEvent(booking.outing.eventType) && booking.outing.scoresStatus && booking.outing.scoresStatus !== 'no_scores' && (
                            <Link href={`/outings/${booking.outing.id}/leaderboard`}>
                              <Button className="bg-yellow-500 hover:bg-yellow-600 text-white shadow-md font-medium py-2 sm:py-1 px-3">
                                <Trophy className="w-4 h-4 sm:mr-2" />
                                <span className="hidden sm:inline">Results</span>
                              </Button>
                            </Link>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Golf Info - compact single line — show if member has a handicap (from profile, not just booking) */}
                    {booking.outing.eventType !== 'christmas_dinner' && session.user.handicap != null && (
                      booking.outing.courseSetup ? (
                        <div className="bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
                          <div className="flex items-center justify-between">
                            <p className="text-xs text-blue-600">
                              ⛳ {booking.outing.courseSetup.tee.name} Tee • Par {booking.outing.courseSetup.tee.par}
                            </p>
                            <div className="flex items-center gap-3 text-xs">
                              <span className="text-gray-500">HI <span className="font-semibold text-gray-700">{(session.user.handicap - memberCut).toFixed(1)}</span></span>
                              <span className="text-blue-700 font-bold text-sm bg-blue-100 px-1.5 py-0.5 rounded">PH {calculatePlayingHandicap(session.user.handicap - memberCut, booking.outing.courseSetup.tee.courseRating, booking.outing.courseSetup.tee.slopeRating, booking.outing.courseSetup.tee.par, getHoleCount(booking.outing.courseSetup.tee))}</span>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-gray-500">HI: <span className="font-semibold text-gray-700">{(session.user.handicap - memberCut).toFixed(1)}</span>
                              {memberCut > 0 && <span className="text-amber-600 ml-1">↓{memberCut}</span>}
                            </span>
                            <span className="text-gray-400 italic">CH &amp; PH once course is set</span>
                          </div>
                        </div>
                      )
                    )}

                    {/* Who's Going */}
                    {(booking.outing.attendees?.length ?? 0) > 0 && (
                      <WhosGoing
                        attendees={booking.outing.attendees as string[]}
                        guestCount={booking.outing.guestCount ?? 0}
                      />
                    )}

                    {/* Booking Details — only show if there's content */}
                    {(() => {
                      const showHandicap = booking.outing.eventType !== 'christmas_dinner' && session.user.handicap != null && !booking.outing.courseSetup
                      const hasMeals = memberMeals.starter || memberMeals.mainCourse || memberMeals.dessert
                      const hasGuests = guests.length > 0
                      if (!showHandicap && !hasMeals && !hasGuests) return null
                      return (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 sm:gap-4">
                      {(showHandicap || hasMeals) && (
                      <div className="bg-green-50 rounded-lg p-2 sm:p-4 border border-green-200">
                        <h5 className="font-semibold text-green-800 mb-2 sm:mb-3 flex items-center text-xs sm:text-sm">
                          {hasMeals ? (
                            <><Utensils className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" /> Your Meal Order</>
                          ) : (
                            <><Users className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" /> Your Booking</>
                          )}
                        </h5>
                        <div className="space-y-1 sm:space-y-2 text-xs sm:text-sm">
                          {!!showHandicap && (
                            <div className="flex justify-between items-center">
                              <span className="text-gray-600">Handicap:</span>
                              <span className="font-medium flex items-center gap-1">
                                {memberCut > 0 ? (
                                  <>
                                    {(session.user.handicap - memberCut).toFixed(1)}
                                    <span className="inline-flex items-center gap-0.5 text-amber-600">
                                      <Trophy className="w-3 h-3" />
                                      <span className="text-[10px] font-semibold">&darr;{memberCut}</span>
                                    </span>
                                  </>
                                ) : (
                                  session.user.handicap
                                )}
                              </span>
                            </div>
                          )}
                          {memberMeals.starter && (
                            <p className="text-xs sm:text-sm text-gray-700"><span className="text-gray-500">Starter:</span> {memberMeals.starter}</p>
                          )}
                          {memberMeals.mainCourse && (
                            <p className="text-xs sm:text-sm text-gray-700"><span className="text-gray-500">Main:</span> {memberMeals.mainCourse}</p>
                          )}
                          {memberMeals.dessert && (
                            <p className="text-xs sm:text-sm text-gray-700"><span className="text-gray-500">Dessert:</span> {memberMeals.dessert}</p>
                          )}
                        </div>
                      </div>
                      )}

                      {guests.length > 0 && (
                        <div className="bg-blue-50 rounded-lg p-2 sm:p-4 border border-blue-200">
                          <h5 className="font-semibold text-blue-800 mb-2 sm:mb-3 flex items-center text-xs sm:text-sm">
                            <Users className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                            Guest{guests.length > 1 ? 's' : ''} ({guests.length})
                          </h5>
                          <div className="space-y-2 sm:space-y-3">
                            {guests.map((guest: any, index: number) => {
                              const guestMeal = guestMeals[index] || {}
                              return (
                                <div key={index} className="bg-white rounded p-2 sm:p-3 border border-blue-100">
                                  <div className="flex justify-between items-center mb-1 sm:mb-2">
                                    <span className="font-medium text-xs sm:text-sm">{guest.name}</span>
                                    {booking.outing.eventType !== 'christmas_dinner' && guest.handicap != null && (
                                      <div className="flex items-center gap-2 text-xs text-gray-500">
                                        <span>HI: {guest.handicap}</span>
                                        {booking.outing.courseSetup && (
                                          <span className="text-blue-700 font-bold bg-blue-100 px-1.5 py-0.5 rounded">PH: {calculatePlayingHandicap(guest.handicap, booking.outing.courseSetup.tee.courseRating, booking.outing.courseSetup.tee.slopeRating, booking.outing.courseSetup.tee.par, getHoleCount(booking.outing.courseSetup.tee))}</span>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                  {guestMeal.starter && (
                                    <p className="text-xs text-gray-600 mt-1"><span className="text-gray-400">Starter:</span> {guestMeal.starter}</p>
                                  )}
                                  {guestMeal.mainCourse && (
                                    <p className="text-xs text-gray-600"><span className="text-gray-400">Main:</span> {guestMeal.mainCourse}</p>
                                  )}
                                  {guestMeal.dessert && (
                                    <p className="text-xs text-gray-600"><span className="text-gray-400">Dessert:</span> {guestMeal.dessert}</p>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                      )
                    })()}

                    {memberMeals.specialRequests && (
                      <div className="bg-yellow-50 rounded-lg p-2 sm:p-3 border border-yellow-200">
                        <h6 className="font-semibold text-yellow-800 text-xs sm:text-sm mb-1 sm:mb-2">Special Requests:</h6>
                        <p className="text-xs sm:text-sm text-gray-700">{memberMeals.specialRequests}</p>
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Previous Bookings */}
        {pastUserBookings.length > 0 && (
          <div className="mt-8 pt-6 border-t border-gray-200">
            <details className="group">
              <summary className="cursor-pointer list-none">
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors border border-gray-200">
                  <div className="flex items-center">
                    <History className="w-4 h-4 mr-2 text-gray-600" />
                    <h3 className="font-semibold text-gray-700">Previous Bookings</h3>
                    <span className="ml-2 text-sm text-gray-500">({pastUserBookings.length})</span>
                  </div>
                  <div className="text-gray-500 group-open:rotate-180 transition-transform">
                    <ChevronDown className="w-5 h-5" />
                  </div>
                </div>
              </summary>

              <div className="mt-3 space-y-2">
                {pastUserBookings.map((booking: any) => {
                  const guests = JSON.parse(booking.guests || '[]')
                  const eventConfig = getEventConfig(booking.outing.eventType)
                  const EventIcon = eventConfig.icon
                  const guestCount = guests.length
                  const hasScores = isGolfEvent(booking.outing.eventType) && booking.outing.scoresStatus && booking.outing.scoresStatus !== 'no_scores'

                  return (
                    <div key={booking.id} className="flex items-center gap-3 bg-white border border-gray-200 rounded-lg px-3 py-2.5">
                      <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0">
                        <EventIcon className={`w-4 h-4 ${eventConfig.colors.iconColor}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{booking.outing.name}</p>
                        <p className="text-xs text-gray-500">
                          {formatDateUK(booking.outing.date)}
                          {guestCount > 0 && ` · +${guestCount} guest${guestCount > 1 ? 's' : ''}`}
                        </p>
                      </div>
                      {hasScores ? (
                        <Link
                          href={`/outings/${booking.outing.id}/leaderboard`}
                          className="flex items-center gap-1 text-[10px] font-medium bg-yellow-100 text-yellow-800 px-2 py-1 rounded-full flex-shrink-0 hover:bg-yellow-200 transition-colors min-h-[28px]"
                        >
                          <Trophy className="w-3 h-3" />
                          Results
                        </Link>
                      ) : (
                        <span className="text-[10px] font-medium bg-green-100 text-green-700 px-2 py-0.5 rounded-full flex-shrink-0">
                          Attended
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
            </details>
          </div>
        )}
      </TabsContent>
    </Tabs>
    </div>
    </>
  )
}
