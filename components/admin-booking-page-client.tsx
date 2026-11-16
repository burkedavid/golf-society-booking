'use client'

import { useState, useMemo, useEffect, useTransition } from 'react'
import dynamic from 'next/dynamic'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { ClientUserMenu } from '@/components/client-user-menu'
import { BookingEditModal } from '@/components/booking-edit-modal'
import { MealEditModal } from '@/components/meal-edit-modal'
import { AdminBookingClient } from '@/components/admin-booking-client'
import { BookingDeleteButton } from '@/components/booking-delete-button'
import { ProfileAvatar } from '@/components/profile-avatar'
import { ScoresTab } from '@/components/scores-tab'
import { FourBallsTab } from '@/components/four-balls-tab'
import { TeamPickTab } from '@/components/team-pick-tab'
import { SeatingPlanTab, SEATING_UNSEATED_EVENT } from '@/components/seating-plan-tab'
import { Home, Users, UsersRound, CalendarDays, Utensils, Filter, RotateCcw, ChevronDown, ChevronUp, CheckCircle, XCircle, Trophy, Mail, FileText, FileSpreadsheet, Star, Armchair, RefreshCw } from 'lucide-react'
import Link from 'next/link'
import { formatDateUK, formatDateShort } from '@/lib/utils'
import { calculatePlayingHandicap } from '@/lib/stableford'
import { isGolfEvent, paymentBalance } from '@/lib/booking'
import { useRouter } from 'next/navigation'
import { useRefreshOnResume } from '@/lib/use-refresh-on-resume'

// Lazy load heavy PDF/Excel libraries (~250KB combined) - only loaded when needed
const PDFGenerator = dynamic(
  () => import('@/components/pdf-generator').then(mod => ({ default: mod.PDFGenerator })),
  {
    ssr: false,
    loading: () => (
      <Button variant="outline" size="sm" disabled className="gap-2">
        <FileText className="w-4 h-4 animate-pulse" />
        <span className="hidden sm:inline">Loading...</span>
      </Button>
    )
  }
)

const ExcelGenerator = dynamic(
  () => import('@/components/excel-generator').then(mod => ({ default: mod.ExcelGenerator })),
  {
    ssr: false,
    loading: () => (
      <Button variant="outline" size="sm" disabled className="gap-2">
        <FileSpreadsheet className="w-4 h-4 animate-pulse" />
        <span className="hidden sm:inline">Loading...</span>
      </Button>
    )
  }
)

interface AdminBookingPageClientProps {
  outing: {
    id: string
    name: string
    description: string | null
    eventType: string
    date: string
    time: string | null
    venue: string | null
    capacity: number
    memberPrice: number | null
    guestPrice: number | null
    registrationDeadline: string | null
    mealOrderingEnabled: boolean
    mealOrderingDeadline: string | null
    status: string
    guestsEnabled: boolean
    applyHandicapCuts?: boolean
    dressCode?: string | null
    courseSetup: {
      courseName: string
      teeName: string
      par: number
      courseRating: number | null
      slopeRating: number | null
      holeCount?: number
    } | null
    bookings: {
      id: string
      memberHandicap: number | null
      guests: string
      memberMeals: string
      guestMeals: string
      totalCost: number
      costOverride: number | null
      expectedGuests: number
      paymentReference: string | null
      status: string
      paymentStatus: string
      paymentReceivedAt: string | null
      amountPaid?: number | null
      createdAt: string
      updatedAt: string
      user: {
        id: string
        name: string
        email: string
        phone: string | null
        memberNumber: string
        handicap: number
        handicapCut: number
        profileImageUrl?: string | null
      }
    }[]
    menu: {
      id: string
      starterOptions: string
      mainCourseOptions: string
      dessertOptions: string
    } | null
  }
}

type AdminTab = 'bookings' | 'scores' | 'groups' | 'team' | 'seating'

export function AdminBookingPageClient({ outing }: AdminBookingPageClientProps) {
  const router = useRouter()
  // Bookings come from the server render; refresh them when the admin comes back to
  // the app (members may have added guests meanwhile) and on demand
  const [refreshPending, startRefresh] = useTransition()
  const [loadedAt, setLoadedAt] = useState(() => new Date())
  useEffect(() => { setLoadedAt(new Date()) }, [outing])
  const refreshBookings = () => startRefresh(() => router.refresh())
  useRefreshOnResume(refreshBookings)
  const [paymentFilter, setPaymentFilter] = useState<string>('all')
  const [guestFilter, setGuestFilter] = useState<string>('all')
  const [expandedBookings, setExpandedBookings] = useState<Set<string>>(new Set())
  const [updatingPayment, setUpdatingPayment] = useState<string | null>(null)
  const [sendingReminder, setSendingReminder] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<AdminTab>(
    outing.eventType === 'captains_pick' ? 'team' : 'bookings'
  )
  // Tabs unmount on switch, so a tab with unsaved edits (Scores' pending
  // score map, Groups' unsaved drag/drop) reports dirtiness here and we
  // confirm before discarding it
  const [tabDirty, setTabDirty] = useState(false)
  const [pendingTab, setPendingTab] = useState<AdminTab | null>(null)

  const requestTab = (tab: AdminTab) => {
    if (tab === activeTab) return
    if (tabDirty) {
      setPendingTab(tab)
      return
    }
    setActiveTab(tab)
  }

  const discardAndSwitch = () => {
    if (pendingTab) setActiveTab(pendingTab)
    setTabDirty(false)
    setPendingTab(null)
  }

  // Restore tab from URL hash (e.g. #team after a reload), then keep it in sync
  useEffect(() => {
    const hash = window.location.hash.replace('#', '')
    if (hash === 'team' || hash === 'scores' || hash === 'groups' || hash === 'bookings' || (hash === 'seating' && outing.eventType === 'christmas_dinner')) {
      setActiveTab(hash)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    window.history.replaceState(null, '', `#${activeTab}`)
  }, [activeTab])

  // Reminder dialog states
  const [reminderConfirm, setReminderConfirm] = useState<{ open: boolean; bookingId: string; memberName: string; email: string } | null>(null)
  const [reminderResult, setReminderResult] = useState<{ open: boolean; success: boolean; memberName: string; error?: string } | null>(null)

  // Determine if scores tab should be shown (golf outings only)
  const eventDate = new Date(outing.date)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  eventDate.setHours(0, 0, 0, 0)
  const isEventDay = eventDate <= today
  const showScoresTab = isGolfEvent(outing.eventType)
  const showTeamTab = outing.eventType === 'captains_pick'
  const showSeatingTab = outing.eventType === 'christmas_dinner'
  // Flag on the Seating plan button: people booked but without a seat (e.g. a guest added
  // after the plan was made). Re-read whenever the bookings refresh.
  const [unseatedCount, setUnseatedCount] = useState(0)
  useEffect(() => {
    if (!showSeatingTab) return
    let cancelled = false
    fetch(`/api/admin/outings/${outing.id}/seating`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (cancelled || !d?.plan?.tables?.length) return
        setUnseatedCount(d.people.filter((p: { key: string }) => !d.plan.assignments[p.key]).length)
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [showSeatingTab, outing])
  useEffect(() => {
    const onCount = (e: Event) => setUnseatedCount((e as CustomEvent<number>).detail)
    window.addEventListener(SEATING_UNSEATED_EVENT, onCount)
    return () => window.removeEventListener(SEATING_UNSEATED_EVENT, onCount)
  }, [])

  // Calculate total people
  const totalPeople = outing.bookings.reduce((total: number, booking: any) => {
    const guests = JSON.parse(booking.guests || '[]')
    return total + 1 + guests.length
  }, 0)

  const availableSpaces = outing.capacity - totalPeople

  // Calculate total actual guests across all bookings
  const totalGuests = useMemo(() => {
    return outing.bookings.reduce((sum: number, booking: any) => {
      const guests = JSON.parse(booking.guests || '[]')
      return sum + guests.length
    }, 0)
  }, [outing.bookings])

  // Filter bookings based on payment status and guest filter
  const filteredBookings = useMemo(() => {
    return outing.bookings.filter((booking: any) => {
      if (paymentFilter !== 'all' && booking.paymentStatus !== paymentFilter) return false

      if (guestFilter !== 'all') {
        const guests = JSON.parse(booking.guests || '[]')
        if (guestFilter === 'with-guests' && guests.length === 0) return false
        if (guestFilter === 'no-guests' && guests.length > 0) return false
        if (guestFilter === 'pending-guests' && !(booking.expectedGuests > 0 && guests.length < booking.expectedGuests)) return false
      }

      return true
    })
  }, [outing.bookings, paymentFilter, guestFilter])

  // Calculate total people in filtered bookings (members + guests)
  const filteredTotalPeople = useMemo(() => {
    return filteredBookings.reduce((total: number, booking: any) => {
      const guests = JSON.parse(booking.guests || '[]')
      return total + 1 + guests.length // 1 for member + number of guests
    }, 0)
  }, [filteredBookings])

  // Clear all filters
  const clearFilters = () => {
    setPaymentFilter('all')
    setGuestFilter('all')
  }

  // Check if any filters are active
  const hasActiveFilters = paymentFilter !== 'all' || guestFilter !== 'all'

  // Toggle booking expansion
  const toggleBooking = (bookingId: string) => {
    setExpandedBookings(prev => {
      const newSet = new Set(prev)
      if (newSet.has(bookingId)) {
        newSet.delete(bookingId)
      } else {
        newSet.add(bookingId)
      }
      return newSet
    })
  }

  // Expand/collapse all bookings
  const expandAll = () => {
    setExpandedBookings(new Set(filteredBookings.map(b => b.id)))
  }

  const collapseAll = () => {
    setExpandedBookings(new Set())
  }

  // Toggle payment status
  const handlePaymentStatusToggle = async (bookingId: string, currentStatus: string) => {
    setUpdatingPayment(bookingId)

    try {
      const newStatus = currentStatus === 'paid' ? 'pending' : 'paid'

      const response = await fetch(`/api/admin/bookings/${bookingId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentStatus: newStatus })
      })

      if (!response.ok) {
        throw new Error('Failed to update payment status')
      }

      // Refresh the page data
      router.refresh()
    } catch (error) {
      console.error('Error updating payment status:', error)
      alert('Failed to update payment status. Please try again.')
    } finally {
      setUpdatingPayment(null)
    }
  }

  // Toggle complimentary status
  const handleCompStatusToggle = async (bookingId: string) => {
    setUpdatingPayment(bookingId)

    try {
      // Find current booking to check status
      const booking = outing.bookings.find(b => b.id === bookingId)
      const newStatus = booking?.paymentStatus === 'comp' ? 'pending' : 'comp'

      const response = await fetch(`/api/admin/bookings/${bookingId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentStatus: newStatus })
      })

      if (!response.ok) {
        throw new Error('Failed to update payment status')
      }

      // Refresh the page data
      router.refresh()
    } catch (error) {
      console.error('Error updating payment status:', error)
      alert('Failed to update payment status. Please try again.')
    } finally {
      setUpdatingPayment(null)
    }
  }

  // Open reminder confirmation dialog
  const openReminderConfirm = (bookingId: string, memberName: string, email: string) => {
    setReminderConfirm({ open: true, bookingId, memberName, email })
  }

  // Send payment reminder email
  const handleSendReminder = async () => {
    if (!reminderConfirm) return

    const { bookingId, memberName } = reminderConfirm
    setReminderConfirm(null)
    setSendingReminder(bookingId)

    try {
      const response = await fetch(`/api/admin/bookings/${bookingId}/send-reminder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to send reminder')
      }

      setReminderResult({ open: true, success: true, memberName })
    } catch (error) {
      console.error('Error sending reminder:', error)
      setReminderResult({
        open: true,
        success: false,
        memberName,
        error: error instanceof Error ? error.message : 'Failed to send reminder'
      })
    } finally {
      setSendingReminder(null)
    }
  }

  return (
    <>
      {/* Enhanced Header - Mobile Optimized */}
      <div className="app-header bg-gradient-to-r from-green-800 via-green-700 to-emerald-800 shadow-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-start sm:items-center py-4 sm:py-6 gap-3">
            <div className="flex items-center space-x-2 sm:space-x-4 flex-1 min-w-0">
              <Link href="/admin/dashboard">
                <Button variant="ghost" size="icon" className="text-white hover:bg-green-700 flex-shrink-0 w-9 h-9">
                  <Home className="w-5 h-5" />
                </Button>
              </Link>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-3xl font-bold text-white truncate">Manage Bookings</h1>
                <p className="text-green-100 text-xs sm:text-base truncate">{outing.name}</p>
              </div>
            </div>
            <div className="flex-shrink-0 flex items-center gap-2 sm:gap-3">
              <ClientUserMenu variant="header" />
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-12">
        {/* Outing Summary - Mobile Optimized */}
        <Card className="mb-6 sm:mb-8 shadow-xl border-0 bg-white/80 backdrop-blur-sm">
          <CardHeader className="bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-t-lg p-4 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center space-y-3 sm:space-y-0">
              <CardTitle className="flex items-center text-lg sm:text-xl">
                <CalendarDays className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
                Outing Details
              </CardTitle>
              <AdminBookingClient outing={{
                id: outing.id,
                name: outing.name,
                description: outing.description || '',
                date: outing.date,
                time: outing.time || '',
                venue: outing.venue || '',
                capacity: outing.capacity,
                memberPrice: outing.memberPrice,
                guestPrice: outing.guestPrice,
                registrationDeadline: outing.registrationDeadline,
                mealOrderingEnabled: outing.mealOrderingEnabled,
                mealOrderingDeadline: outing.mealOrderingDeadline,
                eventType: outing.eventType,
                status: outing.status,
                guestsEnabled: outing.guestsEnabled,
                applyHandicapCuts: outing.applyHandicapCuts,
                dressCode: outing.dressCode
              }} bookingCount={outing.bookings.length} menu={outing.menu} />
            </div>
          </CardHeader>
          <CardContent className="p-3 sm:p-6 space-y-2 sm:space-y-3">
            <div className="bg-blue-50 rounded-lg p-2 sm:p-4">
              <span className="font-semibold text-blue-800 text-xs sm:text-sm">Venue:</span>
              <div className="text-sm sm:text-lg font-bold text-gray-900">{outing.venue}</div>
            </div>
            {(() => {
              const totalExpectedGuests = outing.bookings.reduce((sum: number, b: any) => sum + (b.expectedGuests || 0), 0)
              const showPotential = totalExpectedGuests > 0
              const colCount = showPotential ? 'sm:grid-cols-5' : 'sm:grid-cols-4'
              return (
                <div className={`grid grid-cols-3 ${colCount} gap-1.5 sm:gap-3`}>
                  <div className="bg-green-50 rounded-lg p-1.5 sm:p-4">
                    <span className="font-semibold text-green-800 text-[10px] sm:text-sm">Date</span>
                    <div className="text-xs sm:text-lg font-bold text-gray-900 whitespace-nowrap">
                      <span className="sm:hidden">{formatDateShort(new Date(outing.date))}</span>
                      <span className="hidden sm:inline">{formatDateUK(new Date(outing.date))}</span>
                    </div>
                  </div>
                  <div className="bg-purple-50 rounded-lg p-1.5 sm:p-4">
                    <span className="font-semibold text-purple-800 text-[10px] sm:text-sm">Capacity</span>
                    <div className="text-xs sm:text-lg font-bold text-gray-900">{totalPeople}/{outing.capacity}</div>
                  </div>
                  <div className="bg-yellow-50 rounded-lg p-1.5 sm:p-4">
                    <span className="font-semibold text-yellow-800 text-[10px] sm:text-sm">Available</span>
                    <div className={`text-xs sm:text-lg font-bold ${availableSpaces > 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {availableSpaces}
                    </div>
                  </div>
                  <div className="bg-blue-50 rounded-lg p-1.5 sm:p-4">
                    <span className="font-semibold text-blue-800 text-[10px] sm:text-sm">Guests</span>
                    <div className="text-xs sm:text-lg font-bold text-gray-900">{totalGuests}</div>
                  </div>
                  {showPotential && (
                    <div className="bg-amber-50 rounded-lg p-1.5 sm:p-4">
                      <span className="font-semibold text-amber-800 text-[10px] sm:text-sm">Potential</span>
                      <div className="text-xs sm:text-lg font-bold text-amber-700">~{totalExpectedGuests}</div>
                    </div>
                  )}
                </div>
              )
            })()}
          </CardContent>
        </Card>

        {/* Freshness: when this list was loaded, with a manual refresh (no pull-to-refresh in the installed app) */}
        <div className="flex items-center justify-end gap-2 -mt-2 mb-3 text-xs text-gray-500" data-testid="bookings-updated-at">
          <span>Updated {loadedAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
          <button
            type="button"
            onClick={refreshBookings}
            disabled={refreshPending}
            className="inline-flex items-center gap-1 min-h-[44px] px-2 font-medium text-blue-600 disabled:opacity-60"
            data-testid="bookings-refresh"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshPending ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>

        {/* Tab Navigation - Only show if scores/team/seating tabs are available */}
        {(showScoresTab || showTeamTab || showSeatingTab) && (
          <div className="flex flex-wrap gap-2 mb-6">
            {showTeamTab && (
              <Button
                variant={activeTab === 'team' ? 'default' : 'outline'}
                onClick={() => requestTab('team')}
                className={activeTab === 'team' ? 'bg-amber-600 hover:bg-amber-700' : ''}
                data-testid="team-tab"
              >
                <Star className="w-4 h-4 mr-2" />
                Team
              </Button>
            )}
            <Button
              variant={activeTab === 'bookings' ? 'default' : 'outline'}
              onClick={() => requestTab('bookings')}
              className={activeTab === 'bookings' ? 'bg-blue-600 hover:bg-blue-700' : ''}
            >
              <Users className="w-4 h-4 mr-2" />
              Bookings
            </Button>
            {showSeatingTab && (
              <Button
                variant={activeTab === 'seating' ? 'default' : 'outline'}
                onClick={() => requestTab('seating')}
                className={activeTab === 'seating' ? 'bg-red-600 hover:bg-red-700' : ''}
                data-testid="seating-tab-button"
              >
                <Armchair className="w-4 h-4 mr-2" />
                Seating plan
                {unseatedCount > 0 && (
                  <span className="ml-2 inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-amber-500 text-white text-xs font-bold" data-testid="seating-unseated-badge" title={`${unseatedCount} not seated`}>
                    {unseatedCount}
                  </span>
                )}
              </Button>
            )}
            {showScoresTab && (
            <Button
              variant={activeTab === 'scores' ? 'default' : 'outline'}
              onClick={() => requestTab('scores')}
              className={activeTab === 'scores' ? 'bg-green-600 hover:bg-green-700' : ''}
              data-testid="scores-tab"
            >
              <Trophy className="w-4 h-4 mr-2" />
              Scores
            </Button>
            )}
            {showScoresTab && (
            <Button
              variant={activeTab === 'groups' ? 'default' : 'outline'}
              onClick={() => requestTab('groups')}
              className={activeTab === 'groups' ? 'bg-purple-600 hover:bg-purple-700' : ''}
            >
              <UsersRound className="w-4 h-4 mr-2" />
              Groups
            </Button>
            )}
          </div>
        )}

        {/* Seating plan (Christmas Dinner) */}
        {showSeatingTab && activeTab === 'seating' && <SeatingPlanTab outingId={outing.id} />}

        {/* Team Tab Content (Captain's Pick) */}
        {showTeamTab && activeTab === 'team' && (
          <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm">
            <CardHeader className="bg-gradient-to-r from-amber-500 to-amber-700 text-white rounded-t-lg p-4 sm:p-6">
              <CardTitle className="flex items-center text-lg sm:text-xl">
                <Star className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
                Team Selection
              </CardTitle>
              <CardDescription className="text-amber-100 text-sm">
                Pick the team from interested members, manage reserves, and announce
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 sm:p-6">
              <TeamPickTab outingId={outing.id} />
            </CardContent>
          </Card>
        )}

        {/* Scores Tab Content */}
        {showScoresTab && activeTab === 'scores' && (
          <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm">
            <CardHeader className="bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-t-lg p-4 sm:p-6">
              <CardTitle className="flex items-center text-lg sm:text-xl">
                <Trophy className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
                Scores & Leaderboard
              </CardTitle>
              <CardDescription className="text-green-100 text-sm">
                Record scores, view leaderboard, and assign prizes
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 sm:p-6">
              <ScoresTab
                outingId={outing.id}
                outingName={outing.name}
                eventDate={new Date(outing.date)}
                eventType={outing.eventType}
                onDirtyChange={setTabDirty}
              />
            </CardContent>
          </Card>
        )}

        {/* Groups Tab Content */}
        {showScoresTab && activeTab === 'groups' && (
          <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm">
            <CardHeader className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-t-lg p-4 sm:p-6">
              <CardTitle className="flex items-center text-lg sm:text-xl">
                <UsersRound className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
                4-Ball Groups
              </CardTitle>
              <CardDescription className="text-purple-100 text-sm">
                Generate and manage playing groups by handicap
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 sm:p-6">
              <FourBallsTab
                outingId={outing.id}
                outingName={outing.name}
                outingDate={outing.date?.toString()}
                outingVenue={outing.venue || undefined}
                onDirtyChange={setTabDirty}
              />
            </CardContent>
          </Card>
        )}

        {/* Bookings Tab Content - Show when bookings tab is active or when no tabs are available */}
        {(activeTab === 'bookings' || (!showScoresTab && !showTeamTab && !showSeatingTab)) && (
          <>
        {/* Meal Summary for Catering - Mobile Optimized */}
        {outing.bookings.length > 0 && (
          <Card className="mb-6 sm:mb-8 shadow-xl border-0 bg-white/80 backdrop-blur-sm">
            <CardHeader className="bg-gradient-to-r from-amber-600 to-yellow-600 text-white rounded-t-lg p-4 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center space-y-3 sm:space-y-0">
                <div>
                  <CardTitle className="flex items-center text-lg sm:text-xl">
                    <Utensils className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
                    <span className="hidden sm:inline">Meal Summary for Golf Club Catering</span>
                    <span className="sm:hidden">Meal Summary</span>
                  </CardTitle>
                  <CardDescription className="text-amber-100 text-sm">
                    <span className="hidden sm:inline">Complete breakdown of all meal choices for kitchen preparation</span>
                    <span className="sm:hidden">Meal breakdown for kitchen</span>
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <PDFGenerator
                    outing={{
                      id: outing.id,
                      name: outing.name,
                      description: outing.description || '',
                      date: new Date(outing.date),
                      time: outing.time || '',
                      venue: outing.venue || '',
                      capacity: outing.capacity,
                      memberPrice: outing.memberPrice,
                      guestPrice: outing.guestPrice,
                      registrationDeadline: outing.registrationDeadline ? new Date(outing.registrationDeadline) : null,
                      courseSetup: outing.courseSetup,
                    }}
                    bookings={outing.bookings.map((booking: any) => ({
                      id: booking.id,
                      user: {
                        name: booking.user.name,
                        email: booking.user.email,
                        phone: booking.user.phone,
                        memberNumber: booking.user.memberNumber,
                        handicap: booking.user.handicap,
                        handicapCut: booking.user.handicapCut,
                      },
                      guests: booking.guests,
                      memberMeals: booking.memberMeals,
                      guestMeals: booking.guestMeals,
                      memberHandicap: booking.memberHandicap,
                      totalCost: booking.totalCost,
                      paymentStatus: booking.paymentStatus,
                      createdAt: new Date(booking.createdAt)
                    }))}
                  />
                  <ExcelGenerator
                    outing={{
                      id: outing.id,
                      name: outing.name,
                      description: outing.description || '',
                      date: new Date(outing.date),
                      time: outing.time || '',
                      venue: outing.venue || '',
                      capacity: outing.capacity,
                      memberPrice: outing.memberPrice,
                      guestPrice: outing.guestPrice,
                      registrationDeadline: outing.registrationDeadline ? new Date(outing.registrationDeadline) : null
                    }}
                    bookings={outing.bookings.map((booking: any) => ({
                      id: booking.id,
                      user: {
                        name: booking.user.name,
                        email: booking.user.email,
                        phone: booking.user.phone,
                        memberNumber: booking.user.memberNumber
                      },
                      guests: booking.guests,
                      memberMeals: booking.memberMeals,
                      guestMeals: booking.guestMeals,
                      memberHandicap: booking.memberHandicap,
                      totalCost: booking.totalCost,
                      paymentStatus: booking.paymentStatus,
                      createdAt: new Date(booking.createdAt)
                    }))}
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-4 sm:p-6">
              {(() => {
                // Calculate meal totals
                const mealTotals = {
                  starter: {} as Record<string, number>,
                  mainCourse: {} as Record<string, number>,
                  dessert: {} as Record<string, number>
                }

                // Count member meals
                outing.bookings.forEach((booking: any) => {
                  const memberMeals = JSON.parse(booking.memberMeals || '{}')
                  if (memberMeals.starter) {
                    mealTotals.starter[memberMeals.starter] = (mealTotals.starter[memberMeals.starter] || 0) + 1
                  }
                  if (memberMeals.mainCourse) {
                    mealTotals.mainCourse[memberMeals.mainCourse] = (mealTotals.mainCourse[memberMeals.mainCourse] || 0) + 1
                  }
                  if (memberMeals.dessert) {
                    mealTotals.dessert[memberMeals.dessert] = (mealTotals.dessert[memberMeals.dessert] || 0) + 1
                  }

                  // Count guest meals
                  const guestMeals = JSON.parse(booking.guestMeals || '[]')
                  guestMeals.forEach((guestMeal: any) => {
                      if (guestMeal.starter) {
                        mealTotals.starter[guestMeal.starter] = (mealTotals.starter[guestMeal.starter] || 0) + 1
                      }
                      if (guestMeal.mainCourse) {
                        mealTotals.mainCourse[guestMeal.mainCourse] = (mealTotals.mainCourse[guestMeal.mainCourse] || 0) + 1
                      }
                      if (guestMeal.dessert) {
                        mealTotals.dessert[guestMeal.dessert] = (mealTotals.dessert[guestMeal.dessert] || 0) + 1
                      }
                    })
                })

                const totalStarters = Object.values(mealTotals.starter).reduce((sum: number, count: number) => sum + count, 0)
                const totalMainCourses = Object.values(mealTotals.mainCourse).reduce((sum: number, count: number) => sum + count, 0)
                const totalDesserts = Object.values(mealTotals.dessert).reduce((sum: number, count: number) => sum + count, 0)

                return (
                  <div className="space-y-4">
                    {/* Compact Meal Summary Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {/* Starters - Only show if there are starters */}
                      {totalStarters > 0 && (
                        <div className="bg-orange-50 rounded-lg p-4 border border-orange-200">
                          <div className="flex items-center justify-between mb-3">
                            <h4 className="font-bold text-orange-900 flex items-center text-sm">
                              <Utensils className="w-4 h-4 mr-1" />
                              Starters ({totalStarters})
                            </h4>
                          </div>
                          <div className="space-y-2">
                            {Object.entries(mealTotals.starter)
                              .sort(([,a], [,b]) => (b as number) - (a as number))
                              .map(([dish, count]) => (
                              <div key={dish} className="flex justify-between items-center text-xs">
                                <span className="text-gray-700 truncate pr-2">{dish}</span>
                                <span className="bg-orange-600 text-white px-2 py-1 rounded text-xs font-bold">{count}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Main Courses */}
                      <div className="bg-green-50 rounded-lg p-4 border border-green-200">
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="font-bold text-green-900 flex items-center text-sm">
                            <Utensils className="w-4 h-4 mr-1" />
                            Main Courses ({totalMainCourses})
                          </h4>
                        </div>
                        <div className="space-y-2">
                          {Object.entries(mealTotals.mainCourse)
                            .sort(([,a], [,b]) => (b as number) - (a as number))
                            .map(([dish, count]) => (
                            <div key={dish} className="flex justify-between items-center text-xs">
                              <span className="text-gray-700 truncate pr-2">{dish}</span>
                              <span className="bg-green-600 text-white px-2 py-1 rounded text-xs font-bold">{count}</span>
                            </div>
                          ))}
                          {Object.keys(mealTotals.mainCourse).length === 0 && (
                            <p className="text-green-700 italic text-xs">No selections yet</p>
                          )}
                        </div>
                      </div>

                      {/* Desserts */}
                      <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="font-bold text-blue-900 flex items-center text-sm">
                            <Utensils className="w-4 h-4 mr-1" />
                            Desserts ({totalDesserts})
                          </h4>
                        </div>
                        <div className="space-y-2">
                          {Object.entries(mealTotals.dessert)
                            .sort(([,a], [,b]) => (b as number) - (a as number))
                            .map(([dish, count]) => (
                            <div key={dish} className="flex justify-between items-center text-xs">
                              <span className="text-gray-700 truncate pr-2">{dish}</span>
                              <span className="bg-blue-600 text-white px-2 py-1 rounded text-xs font-bold">{count}</span>
                            </div>
                          ))}
                          {Object.keys(mealTotals.dessert).length === 0 && (
                            <p className="text-blue-700 italic text-xs">No selections yet</p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })()}

              {/* Special Dietary Requirements Summary */}
              {(() => {
                // Collect all dietary requirements with attribution
                const allRequests: { request: string; memberName: string; type: 'member' | 'guest'; guestName?: string }[] = []
                
                outing.bookings.forEach((booking: any) => {
                  const memberMeals = JSON.parse(booking.memberMeals || '{}')
                  const guestMeals = JSON.parse(booking.guestMeals || '[]')
                  const guests = JSON.parse(booking.guests || '[]')
                  
                  // Add member special requests
                  if (memberMeals.specialRequests && memberMeals.specialRequests.trim()) {
                    allRequests.push({
                      request: memberMeals.specialRequests.trim(),
                      memberName: booking.user.name,
                      type: 'member'
                    })
                  }
                  
                  // Add guest special requests
                  guestMeals.forEach((guestMeal: any, index: number) => {
                    if (guestMeal.specialRequests && guestMeal.specialRequests.trim()) {
                      const guestName = guests[index]?.name || `Guest ${index + 1}`
                      allRequests.push({
                        request: guestMeal.specialRequests.trim(),
                        memberName: booking.user.name,
                        type: 'guest',
                        guestName: guestName
                      })
                    }
                  })
                })

                if (allRequests.length > 0) {
                  return (
                    <div className="mt-4 bg-yellow-50 rounded-lg p-4 border border-yellow-200">
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="font-bold text-yellow-900 text-sm">
                          ⚠️ Dietary Requirements ({allRequests.length})
                        </h4>
                        <div className="flex gap-1 text-xs">
                          {allRequests.filter(r => r.type === 'member').length > 0 && (
                            <span className="bg-green-100 text-green-700 px-2 py-1 rounded text-xs">
                              {allRequests.filter(r => r.type === 'member').length}M
                            </span>
                          )}
                          {allRequests.filter(r => r.type === 'guest').length > 0 && (
                            <span className="bg-blue-100 text-blue-700 px-2 py-1 rounded text-xs">
                              {allRequests.filter(r => r.type === 'guest').length}G
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="space-y-1">
                        {allRequests.map((item, index) => (
                          <div key={index} className="flex items-center justify-between text-xs p-2 bg-white rounded border">
                            <div className="flex items-center gap-2">
                              <span className={`w-1 h-4 rounded ${item.type === 'member' ? 'bg-green-500' : 'bg-blue-500'}`}></span>
                              <span className="font-medium text-gray-900">
                                {item.type === 'member' 
                                  ? item.memberName 
                                  : `${item.guestName} (${item.memberName})`
                                }
                              </span>
                            </div>
                            <span className="text-red-700 font-medium">{item.request}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                }
                return null
              })()}
            </CardContent>
          </Card>
        )}

        {/* Bookings List with Filters - Mobile Optimized */}
        <Card data-testid="bookings-list" className="shadow-xl border-0 bg-white/80 backdrop-blur-sm">
          <CardHeader className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-t-lg p-4 sm:p-6">
            <div className="flex flex-col space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex-1">
                  <CardTitle className="flex items-center text-lg sm:text-xl mb-1">
                    <Users className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
                    Bookings ({filteredBookings.length}{filteredBookings.length !== outing.bookings.length && ` of ${outing.bookings.length}`}) - {filteredTotalPeople} {filteredTotalPeople === 1 ? 'Person' : 'People'}
                  </CardTitle>
                  <CardDescription className="text-blue-100 text-sm">
                    <span className="hidden sm:inline">Filter and manage member bookings, guest details, and meal choices</span>
                    <span className="sm:hidden">Filter and manage bookings</span>
                  </CardDescription>
                </div>

                {/* Compact Filter & Actions */}
                <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                  {/* Payment Filter - Compact */}
                  <div className="min-w-0 sm:min-w-[140px]">
                    <Select value={paymentFilter} onValueChange={setPaymentFilter}>
                      <SelectTrigger className="bg-white/20 border-blue-400 text-white h-9 text-sm">
                        <SelectValue placeholder="All payments" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All payments</SelectItem>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="paid">Paid</SelectItem>
                        <SelectItem value="comp">Comp</SelectItem>
                        <SelectItem value="refunded">Refunded</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Guest Filter - Compact */}
                  <div className="min-w-0 sm:min-w-[160px]">
                    <Select value={guestFilter} onValueChange={setGuestFilter}>
                      <SelectTrigger className="bg-white/20 border-blue-400 text-white h-9 text-sm">
                        <SelectValue placeholder="All bookings" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All bookings</SelectItem>
                        <SelectItem value="with-guests">Has guests</SelectItem>
                        <SelectItem value="no-guests">No guests</SelectItem>
                        <SelectItem value="pending-guests">Expected but not booked</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-1 sm:gap-2">
                    {filteredBookings.length > 0 && (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={expandAll}
                          className="text-white hover:bg-blue-700 text-xs h-9 px-2"
                        >
                          <ChevronDown className="w-3 h-3 sm:mr-1" />
                          <span className="hidden sm:inline">Expand</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={collapseAll}
                          className="text-white hover:bg-blue-700 text-xs h-9 px-2"
                        >
                          <ChevronUp className="w-3 h-3 sm:mr-1" />
                          <span className="hidden sm:inline">Collapse</span>
                        </Button>
                      </>
                    )}
                    {hasActiveFilters && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={clearFilters}
                        className="text-white hover:bg-blue-700 text-xs h-9 px-2"
                      >
                        <RotateCcw className="w-3 h-3 sm:mr-1" />
                        <span className="hidden sm:inline">Clear</span>
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-4 sm:p-6">
            {filteredBookings.length === 0 ? (
              <div className="text-center py-12 sm:py-16">
                <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-full w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center mx-auto mb-4 sm:mb-6">
                  {hasActiveFilters ? (
                    <Filter className="h-10 w-10 sm:h-12 sm:w-12 text-gray-400" />
                  ) : (
                    <Users className="h-10 w-10 sm:h-12 sm:w-12 text-gray-400" />
                  )}
                </div>
                <h3 className="text-lg sm:text-xl font-semibold text-gray-900 mb-2">
                  {hasActiveFilters ? 'No bookings match filters' : 'No bookings yet'}
                </h3>
                <p className="text-gray-600 text-sm sm:text-base">
                  {hasActiveFilters 
                    ? 'Try adjusting your filters to see more results.'
                    : 'Bookings will appear here once members start registering.'
                  }
                </p>
                {hasActiveFilters && (
                  <Button
                    variant="outline"
                    onClick={clearFilters}
                    className="mt-4"
                  >
                    <RotateCcw className="w-4 h-4 mr-2" />
                    Clear Filters
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {filteredBookings.map((booking: any) => {
                  const guests = JSON.parse(booking.guests || '[]')
                  const memberMeals = JSON.parse(booking.memberMeals || '{}')
                  const guestMeals = JSON.parse(booking.guestMeals || '[]')
                  const isExpanded = expandedBookings.has(booking.id)
                  const hasDetails = (guests.length > 0 || memberMeals.mainCourse || memberMeals.dessert)

                  return (
                    <div key={booking.id} data-testid="booking-card" className={`border border-gray-200 rounded-lg hover:shadow-md transition-all duration-200 bg-white ${
                      isExpanded ? 'p-3 sm:p-4' : 'p-2 sm:p-3'
                    }`}>
                      {/* Mobile-First Layout */}
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-3 sm:space-y-0">
                        {/* Member Info */}
                        <div className="flex items-center space-x-3 sm:space-x-4 flex-1">
                          <ProfileAvatar
                            user={{ name: booking.user.name, profileImageUrl: booking.user.profileImageUrl }}
                            size={isExpanded ? 'md' : 'sm'}
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-3">
                              <h3 className="font-semibold text-gray-900 text-sm sm:text-base truncate">{booking.user.name}</h3>
                              <div className="flex items-center space-x-1.5 text-xs text-gray-500 flex-wrap">
                                {(() => {
                                  const cutAdjusted = booking.user.handicap - booking.user.handicapCut
                                  const cs = outing.courseSetup
                                  const playingHcap = cs
                                    ? calculatePlayingHandicap(cutAdjusted, cs.courseRating, cs.slopeRating, cs.par, cs.holeCount ?? 18)
                                    : null
                                  return (
                                    <>
                                      {booking.user.handicapCut > 0 ? (
                                        <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded border border-amber-200">
                                          <span>HI: {cutAdjusted.toFixed(1)}</span>
                                          <span className="inline-flex items-center gap-0.5 font-medium">
                                            <Trophy className="w-3 h-3" />
                                            <span>↓{booking.user.handicapCut}</span>
                                          </span>
                                        </span>
                                      ) : (
                                        <span className="bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">
                                          HI: {booking.user.handicap}
                                        </span>
                                      )}
                                      {playingHcap !== null ? (
                                        <span className="bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded border border-blue-200 font-bold">
                                          PH: {playingHcap}
                                        </span>
                                      ) : isGolfEvent(outing.eventType) ? (
                                        <span className="bg-gray-50 text-gray-400 px-1.5 py-0.5 rounded border border-gray-200 italic">
                                          PH: awaiting course
                                        </span>
                                      ) : null}
                                    </>
                                  )
                                })()}
                              </div>
                            </div>
                            <div className="flex flex-col space-y-1 text-xs sm:text-sm text-gray-600 mt-1">
                              <div className="flex items-center space-x-3">
                                {guests.length > 0 && (
                                  <>
                                    <span className="flex items-center">
                                      <Users className="w-3 h-3 mr-1" />
                                      {guests.length}
                                    </span>
                                    <span>•</span>
                                  </>
                                )}
                                {booking.expectedGuests > 0 && guests.length < booking.expectedGuests && (
                                  <>
                                    <span className="flex items-center text-amber-600">
                                      <Users className="w-3 h-3 mr-1" />
                                      ~{booking.expectedGuests} expected
                                    </span>
                                    <span>•</span>
                                  </>
                                )}
                                {(memberMeals.mainCourse || memberMeals.dessert) && (
                                  <>
                                    <span className="flex items-center text-green-600">
                                      <Utensils className="w-3 h-3 mr-1" />
                                      Meals
                                    </span>
                                    <span>•</span>
                                  </>
                                )}
                                <span>{formatDateUK(new Date(booking.createdAt))}</span>
                              </div>
                              {booking.paymentReference && (
                                <div className="flex items-center space-x-2">
                                  <span className="text-gray-500 font-medium">Ref:</span>
                                  <span className="font-mono text-blue-600 bg-blue-50 px-2 py-0.5 rounded text-xs">
                                    {booking.paymentReference}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Status & Actions - Mobile Optimized */}
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3">
                          {/* Payment Status & Cost Row */}
                          <div className="flex items-center gap-2 w-full sm:w-auto">
                            {/* Payment Status Badge */}
                            <span className={`text-xs px-2 py-1 rounded-full font-medium flex-shrink-0 capitalize ${
                              booking.paymentStatus === 'paid' ? 'bg-green-100 text-green-800' :
                              booking.paymentStatus === 'comp' ? 'bg-blue-100 text-blue-800' :
                              booking.paymentStatus === 'refunded' ? 'bg-gray-100 text-gray-800' :
                              'bg-red-100 text-red-800'
                            }`}>
                              {booking.paymentStatus}
                              {booking.paymentStatus === 'paid' && booking.paymentReceivedAt && (
                                <span className="hidden sm:inline ml-1 text-[10px] opacity-75">
                                  {new Date(booking.paymentReceivedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                                </span>
                              )}
                            </span>

                            {/* Quick Payment Toggle Buttons */}
                            {booking.paymentStatus === 'pending' && (
                              <>
                                {/* Mark as Paid */}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handlePaymentStatusToggle(booking.id, 'pending')}
                                  disabled={updatingPayment === booking.id}
                                  className="h-6 w-6 p-0 flex-shrink-0 hover:bg-gray-100 touch-manipulation"
                                  title="Mark as Paid"
                                  data-testid="payment-toggle-button"
                                >
                                  {updatingPayment === booking.id ? (
                                    <div className="w-3 h-3 border-2 border-gray-300 border-t-blue-600 rounded-full animate-spin" />
                                  ) : (
                                    <CheckCircle className="w-7 h-7 text-green-600" />
                                  )}
                                </Button>
                                {/* Mark as Comp */}
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleCompStatusToggle(booking.id)}
                                  disabled={updatingPayment === booking.id}
                                  className="h-6 w-6 p-0 flex-shrink-0 border-blue-300 bg-blue-50 hover:bg-blue-100 touch-manipulation"
                                  title="Mark as Complimentary"
                                  data-testid="comp-toggle-button"
                                >
                                  🎁
                                </Button>
                              </>
                            )}
                            {booking.paymentStatus === 'paid' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handlePaymentStatusToggle(booking.id, 'paid')}
                                disabled={updatingPayment === booking.id}
                                className="h-6 w-6 p-0 flex-shrink-0 hover:bg-gray-100 touch-manipulation"
                                title="Mark as Pending"
                                data-testid="payment-toggle-button"
                              >
                                {updatingPayment === booking.id ? (
                                  <div className="w-3 h-3 border-2 border-gray-300 border-t-blue-600 rounded-full animate-spin" />
                                ) : (
                                  <XCircle className="w-7 h-7 text-red-600" />
                                )}
                              </Button>
                            )}
                            {booking.paymentStatus === 'comp' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleCompStatusToggle(booking.id)}
                                disabled={updatingPayment === booking.id}
                                className="h-6 px-1 flex-shrink-0 hover:bg-red-50 touch-manipulation text-xs text-red-600 font-medium"
                                title="Remove Complimentary Status"
                                data-testid="comp-toggle-button"
                              >
                                {updatingPayment === booking.id ? (
                                  <div className="w-3 h-3 border-2 border-gray-300 border-t-blue-600 rounded-full animate-spin" />
                                ) : (
                                  'Undo'
                                )}
                              </Button>
                            )}

                            {/* Cost */}
                            <div className="flex items-center gap-1 flex-shrink-0">
                              <span className="text-base sm:text-lg font-bold text-green-600">
                                £{(booking.costOverride ?? booking.totalCost).toFixed(2)}
                              </span>
                              {booking.costOverride !== null && (
                                <span className="text-xs text-gray-400 line-through">
                                  £{booking.totalCost.toFixed(0)}
                                </span>
                              )}
                            </div>

                            {/* Part paid: a guest was added after paying (or removed, leaving credit) */}
                            {(() => {
                              const balance = paymentBalance(booking.amountPaid, booking.costOverride ?? booking.totalCost)
                              if (balance === 0 || booking.paymentStatus === 'comp' || booking.paymentStatus === 'refunded') return null
                              return balance > 0 ? (
                                <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold whitespace-nowrap" data-testid="balance-due">
                                  £{balance.toFixed(2)} due
                                </span>
                              ) : (
                                <span className="text-[11px] px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-semibold whitespace-nowrap" data-testid="balance-overpaid">
                                  £{(-balance).toFixed(2)} overpaid
                                </span>
                              )
                            })()}

                            {/* Expand/Collapse Button */}
                            {hasDetails && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => toggleBooking(booking.id)}
                                className="h-8 w-8 p-0 ml-auto sm:ml-0"
                              >
                                {isExpanded ? (
                                  <ChevronUp className="w-4 h-4 text-gray-600" />
                                ) : (
                                  <ChevronDown className="w-4 h-4 text-gray-600" />
                                )}
                              </Button>
                            )}
                          </div>

                          {/* Action Buttons Row */}
                          <div className="flex gap-1 sm:gap-2 w-full sm:w-auto">
                            <MealEditModal booking={booking} outing={outing} />
                            <BookingEditModal booking={booking} outing={outing} />
                            {booking.paymentStatus === 'pending' && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openReminderConfirm(booking.id, booking.user.name, booking.user.email)}
                                disabled={sendingReminder === booking.id}
                                className="text-amber-700 border-amber-300 hover:bg-amber-50"
                                title="Send payment reminder email"
                                data-testid="send-reminder-button"
                              >
                                {sendingReminder === booking.id ? (
                                  <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-amber-700" />
                                ) : (
                                  <>
                                    <Mail className="w-4 h-4 mr-2" />
                                    Remind
                                  </>
                                )}
                              </Button>
                            )}
                            <BookingDeleteButton
                              bookingId={booking.id}
                              memberName={booking.user.name}
                              outingName={outing.name}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Expandable Details - Mobile Optimized */}
                      {hasDetails && isExpanded && (
                        <div className="mt-3 pt-3 border-t border-gray-100">
                          <div className="grid grid-cols-1 gap-3 sm:gap-4 text-sm">
                            {/* Member Meals */}
                            {(memberMeals.starter || memberMeals.mainCourse || memberMeals.dessert) && (
                              <div className="bg-green-50 p-3 rounded-lg">
                                <div className="font-medium text-green-800 mb-2 flex items-center text-sm">
                                  <Utensils className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
                                  Member Meals
                                </div>
                                <div className="space-y-1 text-xs sm:text-sm">
                                  {memberMeals.starter && (
                                    <div><span className="font-medium">Starter:</span> {memberMeals.starter}</div>
                                  )}
                                  {memberMeals.mainCourse && (
                                    <div><span className="font-medium">Main:</span> {memberMeals.mainCourse}</div>
                                  )}
                                  {memberMeals.dessert && (
                                    <div><span className="font-medium">Dessert:</span> {memberMeals.dessert}</div>
                                  )}
                                </div>
                              </div>
                            )}

                            {/* Guest Details */}
                            {guests.length > 0 && (
                              <div className="bg-blue-50 p-3 rounded-lg">
                                <div className="font-medium text-blue-800 mb-2 flex items-center text-sm">
                                  <Users className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
                                  Guests ({guests.length})
                                </div>
                                <div className="space-y-2">
                                  {guests.map((guest: any, index: number) => {
                                    const guestMeal = guestMeals[index] || {}
                                    return (
                                      <div key={index} className="text-xs sm:text-sm bg-white rounded p-2">
                                        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center mb-1 space-y-1 sm:space-y-0">
                                          <span className="font-medium">{guest.name}</span>
                                          {isGolfEvent(outing.eventType) && guest.handicap !== null && (
                                            <span className="flex items-center gap-1.5 flex-wrap">
                                              <span className="text-gray-500">HI: {guest.handicap}</span>
                                              {outing.courseSetup && (
                                                <span className="bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded border border-blue-200 font-bold text-xs">
                                                  PH: {calculatePlayingHandicap(guest.handicap, outing.courseSetup.courseRating, outing.courseSetup.slopeRating, outing.courseSetup.par, outing.courseSetup.holeCount ?? 18)}
                                                </span>
                                              )}
                                            </span>
                                          )}
                                        </div>
                                        {(guestMeal.starter || guestMeal.mainCourse || guestMeal.dessert) && (
                                          <div className="text-gray-600 space-y-0.5 text-xs">
                                            {guestMeal.starter && (
                                              <div>Starter: {guestMeal.starter}</div>
                                            )}
                                            {guestMeal.mainCourse && (
                                              <div>Main: {guestMeal.mainCourse}</div>
                                            )}
                                            {guestMeal.dessert && (
                                              <div>Dessert: {guestMeal.dessert}</div>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    )
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
          </>
        )}
      </div>

      {/* Unsaved tab edits guard */}
      <AlertDialog open={pendingTab !== null} onOpenChange={(open) => !open && setPendingTab(null)}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>You have unsaved scores</AlertDialogTitle>
            <AlertDialogDescription>
              Leave this tab and discard them?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel autoFocus className="sm:w-auto">Stay</AlertDialogCancel>
            <AlertDialogAction
              onClick={discardAndSwitch}
              className="bg-red-600 hover:bg-red-700 sm:w-auto"
              data-testid="discard-tab-edits"
            >
              Discard
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reminder Confirmation Dialog */}
      <AlertDialog open={reminderConfirm?.open ?? false} onOpenChange={(open) => !open && setReminderConfirm(null)}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <div className="mx-auto w-14 h-14 bg-amber-100 rounded-full flex items-center justify-center mb-3">
              <Mail className="w-7 h-7 text-amber-600" />
            </div>
            <AlertDialogTitle className="text-center text-lg">Send Payment Reminder?</AlertDialogTitle>
            <AlertDialogDescription className="text-center">
              <span className="block mt-2">
                Send a friendly payment reminder email to:
              </span>
              <span className="block mt-2 font-semibold text-gray-900">
                {reminderConfirm?.memberName}
              </span>
              <span className="block text-sm text-gray-500">
                {reminderConfirm?.email}
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="sm:justify-center gap-2 mt-4">
            <AlertDialogCancel className="sm:w-auto">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleSendReminder}
              className="bg-amber-600 hover:bg-amber-700 text-white sm:w-auto"
            >
              <Mail className="w-4 h-4 mr-2" />
              Send Reminder
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reminder Result Dialog */}
      <AlertDialog open={reminderResult?.open ?? false} onOpenChange={(open) => !open && setReminderResult(null)}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader className="text-center sm:text-center">
            {reminderResult?.success ? (
              <>
                <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
                  <CheckCircle className="w-10 h-10 text-green-600" />
                </div>
                <AlertDialogTitle className="text-xl font-bold text-gray-900">
                  Reminder Sent!
                </AlertDialogTitle>
                <AlertDialogDescription className="mt-2">
                  Payment reminder email has been sent to{' '}
                  <span className="font-semibold text-gray-900">{reminderResult?.memberName}</span>.
                  <span className="block mt-2 text-sm text-gray-500">
                    They will receive details about the booking and payment reference.
                  </span>
                </AlertDialogDescription>
              </>
            ) : (
              <>
                <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
                  <XCircle className="w-10 h-10 text-red-600" />
                </div>
                <AlertDialogTitle className="text-xl font-bold text-gray-900">
                  Failed to Send
                </AlertDialogTitle>
                <AlertDialogDescription className="mt-2">
                  Could not send reminder to{' '}
                  <span className="font-semibold text-gray-900">{reminderResult?.memberName}</span>.
                  <span className="block mt-2 text-sm text-red-600">
                    {reminderResult?.error || 'Please try again later.'}
                  </span>
                </AlertDialogDescription>
              </>
            )}
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-4 sm:justify-center">
            <AlertDialogAction
              className={`w-full sm:w-auto ${reminderResult?.success ? 'bg-green-600 hover:bg-green-700' : 'bg-gray-600 hover:bg-gray-700'} text-white font-semibold px-8`}
              onClick={() => setReminderResult(null)}
            >
              {reminderResult?.success ? 'Great!' : 'OK'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}