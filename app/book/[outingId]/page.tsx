'use client'

import { useState, useEffect, use } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { UserMenu } from '@/components/user-menu'
import { BankTransferModal } from '@/components/bank-transfer-modal'
import { MealSelectionCard } from '@/components/meal-selection-card'
import { CalendarDays, Clock, MapPin, Users, PoundSterling, ArrowLeft, Utensils, Plus, Minus, Info, AlertTriangle } from 'lucide-react'
import { WhosGoing } from '@/components/whos-going'
import { CaptainsPickStatus, type CaptainsPickInfo } from '@/components/captains-pick-status'
import Link from 'next/link'
import { formatDateUK } from '@/lib/utils'

interface MenuItem {
  id?: string
  name: string
  description?: string
  dietary?: string[]
  allergens?: string[]
}

interface Outing {
  id: string
  name: string
  description: string
  date: string
  time: string
  venue: string
  memberPrice: number
  guestPrice: number
  capacity: number
  registrationDeadline: string
  eventType: string
  status: string
  mealOrderingEnabled: boolean
  mealOrderingDeadline?: string
  guestsEnabled: boolean
  menu: {
    starter: MenuItem[]
    mainCourse: MenuItem[]
    dessert: MenuItem[]
  }
  _count: {
    bookings: number
  }
  bookings?: any[]
  attendees?: string[]
  guestCount?: number
  captainsPick?: CaptainsPickInfo | null
}

export default function BookOuting({ params }: { params: Promise<{ outingId: string }> }) {
  const { outingId } = use(params)
  const { data: session, status } = useSession()
  const router = useRouter()
  const [outing, setOuting] = useState<Outing | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [showBankModal, setShowBankModal] = useState(false)
  const [navigating, setNavigating] = useState(false)
  const [showAttendees, setShowAttendees] = useState(false)
  const [bookingReference, setBookingReference] = useState('')
  const [existingBooking, setExistingBooking] = useState<any>(null)
  
  // Form state
  const [guestCount, setGuestCount] = useState(0)
  const [guestNames, setGuestNames] = useState<string[]>([])
  const [guestHandicaps, setGuestHandicaps] = useState<string[]>([])
  const [guestStarters, setGuestStarters] = useState<string[]>([])
  const [guestMainCourses, setGuestMainCourses] = useState<string[]>([])
  const [guestDesserts, setGuestDesserts] = useState<string[]>([])
  const [guestSpecialRequests, setGuestSpecialRequests] = useState<string[]>([])
  const [memberStarter, setMemberStarter] = useState('')
  const [memberMainCourse, setMemberMainCourse] = useState('')
  const [memberDessert, setMemberDessert] = useState('')
  const [specialRequests, setSpecialRequests] = useState('')
  const [expectedGuests, setExpectedGuests] = useState(0)

  useEffect(() => {
    if (status === 'loading') return
    if (!session) {
      router.push('/auth/signin')
      return
    }
    fetchOuting()
  }, [session, status])

  const fetchOuting = async () => {
    try {
      const response = await fetch(`/api/outings/${outingId}`)
      if (response.ok) {
        const data = await response.json()
        setOuting(data)
        
        // Check for existing booking by this user
        if (session?.user?.id) {
          const existingBookingResponse = await fetch(`/api/bookings/check?outingId=${outingId}&userId=${session.user.id}`)
          if (existingBookingResponse.ok) {
            const existingBookingData = await existingBookingResponse.json()
            if (existingBookingData.hasBooking) {
              setExistingBooking(existingBookingData.booking)
            }
          }
        }
      }
    } catch (error) {
      console.error('Error fetching outing:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleGuestCountChange = (count: number) => {
    setGuestCount(count)
    // Initialize arrays for new guest count
    setGuestNames(Array(count).fill(''))
    // For Christmas dinners, handicap is not relevant, so set to '0'
    const defaultHandicap = outing?.eventType === 'christmas_dinner' ? '0' : '28'
    setGuestHandicaps(Array(count).fill(defaultHandicap))
    setGuestStarters(Array(count).fill(''))
    setGuestMainCourses(Array(count).fill(''))
    setGuestDesserts(Array(count).fill(''))
    setGuestSpecialRequests(Array(count).fill(''))
  }

  const handleGuestNameChange = (index: number, name: string) => {
    const newNames = [...guestNames]
    newNames[index] = name
    setGuestNames(newNames)
  }

  const handleGuestHandicapChange = (index: number, handicap: string) => {
    const newHandicaps = [...guestHandicaps]
    newHandicaps[index] = handicap
    setGuestHandicaps(newHandicaps)
  }

  const handleGuestMainCourseChange = (index: number, mainCourse: string) => {
    const newMainCourses = [...guestMainCourses]
    newMainCourses[index] = mainCourse
    setGuestMainCourses(newMainCourses)
  }

  const handleGuestDessertChange = (index: number, dessert: string) => {
    const newDesserts = [...guestDesserts]
    newDesserts[index] = dessert
    setGuestDesserts(newDesserts)
  }

  const handleGuestSpecialRequestsChange = (index: number, requests: string) => {
    const newRequests = [...guestSpecialRequests]
    newRequests[index] = requests
    setGuestSpecialRequests(newRequests)
  }

  const handleGuestStarterChange = (index: number, starter: string) => {
    const newStarters = [...guestStarters]
    newStarters[index] = starter
    setGuestStarters(newStarters)
  }

  const calculateTotal = () => {
    if (!outing) return 0
    return outing.memberPrice + (guestCount * outing.guestPrice)
  }

  const validateMealSelections = (): { isValid: boolean; errors: string[] } => {
    const errors: string[] = []

    if (!outing || !outing.mealOrderingEnabled) {
      return { isValid: true, errors: [] }
    }

    // Check member meals
    const hasStarters = outing.menu.starter.length > 0

    if (hasStarters && !memberStarter) {
      errors.push('• You need to select a starter for yourself')
    }
    if (!memberMainCourse) {
      errors.push('• You need to select a main course for yourself')
    }
    if (!memberDessert) {
      errors.push('• You need to select a dessert for yourself')
    }

    // Check guest meals (if guests are allowed and present)
    for (let i = 0; i < guestCount; i++) {
      const guestName = guestNames[i] || `Guest ${i + 1}`

      if (hasStarters && !guestStarters[i]) {
        errors.push(`• ${guestName} needs to select a starter`)
      }
      if (!guestMainCourses[i]) {
        errors.push(`• ${guestName} needs to select a main course`)
      }
      if (!guestDesserts[i]) {
        errors.push(`• ${guestName} needs to select a dessert`)
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!outing || !session) return

    // Validate meal selections
    const validation = validateMealSelections()
    if (!validation.isValid) {
      alert(`Please complete all meal selections:\n\n${validation.errors.join('\n')}`)
      return
    }

    setSubmitting(true)

    try {
      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          outingId: outing.id,
          guestCount,
          guestNames: guestNames.filter(name => name.trim() !== ''),
          guestHandicaps: guestHandicaps.map(h => parseFloat(h) || 28),
          memberMeals: outing.mealOrderingEnabled ? {
            starter: memberStarter,
            mainCourse: memberMainCourse,
            dessert: memberDessert
          } : undefined,
          guestMeals: outing.mealOrderingEnabled ? Array.from({ length: guestCount }, (_, i) => ({
            starter: guestStarters[i],
            mainCourse: guestMainCourses[i],
            dessert: guestDesserts[i],
            specialRequests: guestSpecialRequests[i]
          })) : [],
          specialRequests,
          expectedGuests: !outing.guestsEnabled ? expectedGuests : 0,
          totalCost: calculateTotal()
        }),
      })

      if (response.ok) {
        const booking = await response.json()
        // Use payment reference from the booking
        setBookingReference(booking.paymentReference || `IGS-${booking.id.slice(-8).toUpperCase()}`)
        setShowBankModal(true)
      } else {
        const error = await response.json()
        console.error('Booking error:', error)
        alert(`Booking failed: ${error.error || error.message || 'Unknown error'}`)
      }
    } catch (error) {
      console.error('Error creating booking:', error)
      alert('An error occurred while creating your booking')
    } finally {
      setSubmitting(false)
    }
  }

  const handleModalClose = () => {
    setShowBankModal(false)
    setNavigating(true)
    // Full page reload to bypass Next.js client-side router cache
    // This ensures dashboard shows fresh data with the new booking
    window.location.href = '/dashboard?booking=success'
  }

  if (navigating) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Returning to dashboard...</p>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading outing details...</p>
        </div>
      </div>
    )
  }

  if (!outing) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Outing Not Found</h1>
          <Link href="/dashboard">
            <Button className="bg-green-600 hover:bg-green-700">Back to Dashboard</Button>
          </Link>
        </div>
      </div>
    )
  }

  // Captain's Pick: interest / picking / reserve screens replace the booking
  // form until this member is picked. Picked members (and anyone already
  // booked) fall through to the normal flow below.
  if (outing.eventType === 'captains_pick' && outing.captainsPick && !existingBooking) {
    const cp = outing.captainsPick
    if (
      cp.phase === 'interest_open' ||
      cp.phase === 'picking' ||
      (cp.phase === 'team_announced' && !cp.my.picked)
    ) {
      return (
        <CaptainsPickStatus
          outing={outing}
          captainsPick={cp}
          onChanged={fetchOuting}
        />
      )
    }
  }

  // Check if registration is closed for this outing
  if (outing.status === 'closed' || outing.status === 'draft') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto px-4">
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 mb-6">
            <h1 data-testid="registration-closed-message" className="text-2xl font-bold text-gray-900 mb-4">Registration Closed</h1>
            <p className="text-gray-600 mb-4">
              Registration for this event is not currently available.
              {outing.status === 'draft' && ' This event is still being planned.'}
              {outing.status === 'closed' && ' The registration deadline has passed.'}
            </p>
          </div>
          <Link href="/dashboard">
            <Button className="bg-green-600 hover:bg-green-700">Back to Dashboard</Button>
          </Link>
        </div>
      </div>
    )
  }

  // If user already has a booking for this outing, show booking management interface
  if (existingBooking) {
    const guests = existingBooking.guests || []
    const memberMeals = existingBooking.memberMeals || {}
    const guestMeals = existingBooking.guestMeals || []

    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-green-800 via-green-700 to-emerald-800 shadow-xl">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center py-4 sm:py-6">
              <div className="flex items-center space-x-2 sm:space-x-4 min-w-0">
                <Link href="/dashboard" className="flex-shrink-0">
                  <Button variant="ghost" size="icon" className="sm:hidden w-8 h-8 rounded-full text-white hover:bg-green-700">
                    <ArrowLeft className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="sm" className="hidden sm:flex text-white hover:bg-green-700">
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back to Dashboard
                  </Button>
                </Link>
                <div className="min-w-0">
                  <h1 className="text-lg sm:text-2xl lg:text-3xl font-bold text-white truncate">Your Booking</h1>
                  <p className="text-green-100 text-xs sm:text-base truncate">Irish Golf Society Scotland</p>
                </div>
              </div>
              <UserMenu />
            </div>
          </div>
        </div>

        {/* Existing Booking Content */}
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 lg:py-12">
          {/* Already Booked Message */}
          <Card className="mb-8 shadow-xl border-0 bg-white/80 backdrop-blur-sm">
            <CardHeader className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-t-lg">
              <CardTitle className="flex items-center text-xl sm:text-2xl">
                <Users className="w-6 h-6 mr-3" />
                You're Already Booked!
              </CardTitle>
              <CardDescription className="text-blue-100">
                You already have a booking for this outing. Here are your details:
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6">
              <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-green-400" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <p className="text-sm font-medium text-green-800">
                      Great! You're all set for {existingBooking.outing.name}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Booking Summary */}
                <div className="bg-gray-50 rounded-lg p-4">
                  <h3 className="font-semibold text-lg mb-3">Booking Summary</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span>Booking Date:</span>
                      <span className="font-medium">{formatDateUK(existingBooking.createdAt)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Total Cost:</span>
                      <span className="font-bold text-green-600">£{existingBooking.totalCost.toFixed(2)}</span>
                    </div>
                    {guests.length > 0 && (
                      <div className="flex justify-between">
                        <span>Guests:</span>
                        <span className="font-medium">{guests.length}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Status:</span>
                      <span className={`px-2 py-1 rounded text-xs font-medium ${
                        existingBooking.status === 'confirmed' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
                      }`}>
                        {existingBooking.status}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Payment:</span>
                      <span className={`px-2 py-1 rounded text-xs font-medium ${
                        existingBooking.paymentStatus === 'paid' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                      }`}>
                        {existingBooking.paymentStatus}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Meal Choices */}
                <div className="bg-gray-50 rounded-lg p-4">
                  <h3 className="font-semibold text-lg mb-3">Meal Choices</h3>
                  <div className="space-y-3">
                    <div className="bg-white rounded p-3">
                      <h4 className="font-medium text-green-800 mb-2">Your Meals</h4>
                      <div className="text-sm space-y-1">
                        {memberMeals.starter && <div><span className="font-medium">Starter:</span> {memberMeals.starter}</div>}
                        <div><span className="font-medium">Main:</span> {memberMeals.mainCourse || 'Not selected'}</div>
                        <div><span className="font-medium">Dessert:</span> {memberMeals.dessert || 'Not selected'}</div>
                      </div>
                    </div>
                    
                    {guests.length > 0 && (
                      <div className="bg-white rounded p-3">
                        <h4 className="font-medium text-blue-800 mb-2">Guest Meals</h4>
                        <div className="space-y-2">
                          {guests.map((guest: any, index: number) => {
                            const guestMeal = guestMeals[index] || {}
                            return (
                              <div key={index} className="text-sm border-l-2 border-blue-200 pl-2">
                                <div className="font-medium">{guest.name}</div>
                                <div className="text-xs text-gray-600">
                                  {guestMeal.starter && `Starter: ${guestMeal.starter} | `}
                                  Main: {guestMeal.mainCourse || 'Not selected'} |
                                  Dessert: {guestMeal.dessert || 'Not selected'}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-6 flex flex-col sm:flex-row gap-3">
                <div className="flex-1">
                  <Button
                    className="w-full bg-green-600 hover:bg-green-700"
                    onClick={() => { setNavigating(true); window.location.href = '/dashboard' }}
                  >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back to Dashboard
                  </Button>
                </div>
                <Link href={`/manage-booking/${existingBooking.id}`} className="flex-1">
                  <Button 
                    variant="outline" 
                    className="w-full border-blue-200 text-blue-600 hover:bg-blue-50"
                  >
                    <Users className="w-4 h-4 mr-2" />
                    Manage Booking
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  // Calculate total people (members + guests) not just bookings
  const totalPeople = outing.bookings?.reduce((total: number, booking: any) => {
    const guests = JSON.parse(booking.guests || '[]')
    return total + 1 + guests.length // 1 member + number of guests
  }, 0) || 0
  
  const availableSpaces = outing.capacity - totalPeople
  // Check guestsEnabled flag (applies to all event types including AGM)
  const maxGuests = !outing.guestsEnabled ? 0 : Math.min(5, availableSpaces - 1)

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">
      
      {/* Mobile-Optimized Header */}
      <div className="bg-gradient-to-r from-green-800 via-green-700 to-emerald-800 shadow-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4 sm:py-6">
            <div className="flex items-center space-x-2 sm:space-x-4 min-w-0">
              <Link href="/dashboard" className="flex-shrink-0">
                <Button variant="ghost" size="icon" className="sm:hidden w-8 h-8 rounded-full text-white hover:bg-green-700">
                  <ArrowLeft className="w-4 h-4" />
                </Button>
                <Button variant="ghost" size="sm" className="hidden sm:flex text-white hover:bg-green-700">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back to Dashboard
                </Button>
              </Link>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-2xl lg:text-3xl font-bold text-white truncate">Book Golf Outing</h1>
                <p className="text-green-100 text-xs sm:text-base truncate">Irish Golf Society Scotland</p>
              </div>
            </div>
            <UserMenu />
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 lg:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
          {/* Outing Details & Booking Form */}
          <div className="lg:col-span-2 space-y-6 lg:space-y-8">
            {/* Captain's Pick: picked-member banner */}
            {outing.eventType === 'captains_pick' && (
              <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-amber-900 text-sm sm:text-base">You&apos;ve been picked for the team!</p>
                  <p className="text-amber-800 text-xs sm:text-sm">Complete your booking below to confirm your place.</p>
                </div>
              </div>
            )}

            {/* Mobile-Optimized Outing Details */}
            <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm">
              <CardHeader className="bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-t-lg p-4 sm:p-6">
                <CardTitle className="text-lg sm:text-xl lg:text-2xl">{outing.name}</CardTitle>
                <CardDescription className="text-green-100 text-sm sm:text-base">{outing.description}</CardDescription>
              </CardHeader>
              <CardContent className="p-4 sm:p-6">
                <div className="grid grid-cols-2 gap-2 sm:gap-4 text-gray-700">
                  <div className="flex items-center bg-green-50 rounded-lg p-2 sm:p-3">
                    <CalendarDays className="w-4 h-4 sm:w-5 sm:h-5 mr-2 sm:mr-3 text-green-600 flex-shrink-0" />
                    <div>
                      <p className="text-[10px] sm:text-xs text-gray-500 uppercase tracking-wide">Date</p>
                      <p className="font-semibold text-xs sm:text-base">{formatDateUK(outing.date)}</p>
                    </div>
                  </div>
                  <div className="flex items-center bg-blue-50 rounded-lg p-2 sm:p-3">
                    <Clock className="w-4 h-4 sm:w-5 sm:h-5 mr-2 sm:mr-3 text-blue-600 flex-shrink-0" />
                    <div>
                      <p className="text-[10px] sm:text-xs text-gray-500 uppercase tracking-wide">Time</p>
                      <p className="font-semibold text-xs sm:text-base">{outing.time}</p>
                    </div>
                  </div>
                  <div className="flex items-center bg-red-50 rounded-lg p-2 sm:p-3">
                    <MapPin className="w-4 h-4 sm:w-5 sm:h-5 mr-2 sm:mr-3 text-red-600 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[10px] sm:text-xs text-gray-500 uppercase tracking-wide">Venue</p>
                      <p className="font-semibold text-xs sm:text-base truncate">{outing.venue}</p>
                    </div>
                  </div>
                  <div className="flex items-center bg-blue-50 rounded-lg p-2 sm:p-3">
                    <Users className="w-4 h-4 sm:w-5 sm:h-5 mr-2 sm:mr-3 text-blue-600 flex-shrink-0" />
                    <div>
                      <p className="text-[10px] sm:text-xs text-gray-500 uppercase tracking-wide">Available</p>
                      <p className="font-semibold text-xs sm:text-base">{availableSpaces} spaces</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Who's Going */}
            {(outing.attendees?.length ?? 0) > 0 && (
              <WhosGoing
                attendees={outing.attendees!}
                guestCount={outing.guestCount ?? 0}
              />
            )}

            {/* Mobile-Optimized Booking Form */}
            <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm">
              <CardHeader className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-t-lg p-4 sm:p-6">
                <CardTitle className="flex items-center text-lg sm:text-xl">
                  <Utensils className="w-5 h-5 sm:w-6 sm:h-6 mr-2 sm:mr-3" />
                  Booking Details
                </CardTitle>
                <CardDescription className="text-blue-100 text-sm sm:text-base">Complete your booking information</CardDescription>
              </CardHeader>
              <CardContent className="p-4 sm:p-6 lg:p-8">
                <form onSubmit={handleSubmit} className="space-y-6 sm:space-y-8">
                  {/* Guest Count - hidden for Captain's Pick (members only) */}
                  {outing.eventType !== 'captains_pick' && (
                  <div>
                      <Label htmlFor="guestCount" className="text-base sm:text-lg font-semibold text-gray-800">Number of Guests</Label>
                      {outing.guestsEnabled ? (
                        <Select value={guestCount.toString()} onValueChange={(value: string) => handleGuestCountChange(parseInt(value))}>
                          <SelectTrigger data-testid="guest-count-select" className="mt-2 h-12 text-base">
                            <SelectValue placeholder="Select number of guests" />
                          </SelectTrigger>
                          <SelectContent>
                            {Array.from({ length: maxGuests + 1 }, (_, i) => (
                              <SelectItem key={i} value={i.toString()}>
                                {i} {i === 1 ? 'guest' : 'guests'}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <div className="mt-2 p-3 bg-blue-50 border border-blue-200 rounded-lg space-y-2">
                          <p className="text-sm text-blue-800">
                            <Info className="w-4 h-4 text-blue-600 inline mr-1 -mt-0.5" />
                            Guest bookings not yet open — how many might you bring?
                          </p>
                          <div className="flex items-center gap-3">
                            <div className="flex items-center">
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-10 w-10 rounded-full touch-manipulation"
                                onClick={() => setExpectedGuests(Math.max(0, expectedGuests - 1))}
                                disabled={expectedGuests <= 0}
                              >
                                <Minus className="w-4 h-4" />
                              </Button>
                              <span className="w-10 text-center text-lg font-semibold">{expectedGuests}</span>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-10 w-10 rounded-full touch-manipulation"
                                onClick={() => setExpectedGuests(Math.min(5, expectedGuests + 1))}
                                disabled={expectedGuests >= 5}
                              >
                                <Plus className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                          <p className="text-[11px] text-blue-600">
                            For planning only — no places reserved. We&apos;ll notify you when guest bookings open.
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Meal Ordering Section - Only show if enabled */}
                  {outing.mealOrderingEnabled && (
                    <div className="bg-green-50 rounded-xl p-4 sm:p-6 border border-green-200">
                      <h3 className="text-base sm:text-lg font-semibold text-gray-800 mb-4 flex items-center">
                        <Utensils className="w-5 h-5 mr-2 text-green-600" />
                        Meal Options
                      </h3>


                      {/* Member Meal Choices - Show if pre-selecting or required */}
                      {outing.mealOrderingEnabled && (outing.menu.starter.length > 0 || outing.menu.mainCourse.length > 0) && (
                        <div className="space-y-4">
                          {outing.menu.starter.length > 0 && (
                            <MealSelectionCard
                              label="Your Starter"
                              options={outing.menu.starter}
                              value={memberStarter}
                              onChange={setMemberStarter}
                              required={outing.mealOrderingEnabled}
                              name="memberStarter"
                            />
                          )}

                          <MealSelectionCard
                            label="Your Main Course"
                            options={outing.menu.mainCourse}
                            value={memberMainCourse}
                            onChange={setMemberMainCourse}
                            required={outing.mealOrderingEnabled}
                            name="memberMainCourse"
                          />

                          <MealSelectionCard
                            label="Your Dessert"
                            options={outing.menu.dessert}
                            value={memberDessert}
                            onChange={setMemberDessert}
                            required={outing.mealOrderingEnabled}
                            name="memberDessert"
                          />
                        </div>
                      )}

                      {/* Message for "select on day" choice */}
                      {false && (
                        <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                          <p className="text-sm text-blue-800">
                            <strong>Great choice!</strong> You'll be able to select your meals from the available options on the day of the event.
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Guest Information */}
                  {guestCount > 0 && (
                    <div>
                      <Label className="text-base sm:text-lg font-semibold text-gray-800">
                        Guest Information{outing.mealOrderingEnabled && ' & Meal Choices'}
                      </Label>
                      <div className="space-y-4 sm:space-y-6 mt-4">
                        {Array.from({ length: guestCount }, (_, i) => (
                          <div key={i} className="bg-blue-50 rounded-xl p-4 sm:p-6 border border-blue-200">
                            <h4 className="font-semibold text-base sm:text-lg mb-4 text-blue-800">Guest {i + 1}</h4>
                            
                            <div className="space-y-4">
                              {/* Guest Name and Handicap */}
                              <div className={`grid gap-4 ${outing.eventType === 'golf_outing' ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
                                <div>
                                  <Label htmlFor={`guestName${i}`} className="font-medium text-sm sm:text-base">Name</Label>
                                  <Input
                                    id={`guestName${i}`}
                                    type="text"
                                    value={guestNames[i] || ''}
                                    onChange={(e) => handleGuestNameChange(i, e.target.value)}
                                    placeholder="Guest name"
                                    required
                                    autoComplete="name"
                                    enterKeyHint="next"
                                    className="mt-1 h-12 text-base focus-ring-enhanced"
                                    style={{ fontSize: '16px' }}
                                  />
                                </div>
                                {outing.eventType === 'golf_outing' && (
                                  <div>
                                    <Label htmlFor={`guestHandicap${i}`} className="font-medium text-sm sm:text-base">Handicap</Label>
                                    <Input
                                      id={`guestHandicap${i}`}
                                      type="text"
                                      inputMode="decimal"
                                      pattern="[0-9]*\.?[0-9]*"
                                      value={guestHandicaps[i]}
                                      onChange={(e) => handleGuestHandicapChange(i, e.target.value)}
                                      onFocus={(e) => e.target.select()}
                                      onBlur={(e) => {
                                        // Clean up on blur - ensure valid number or default
                                        const val = parseFloat(e.target.value)
                                        if (isNaN(val) || val < 0 || val > 54 || e.target.value.trim() === '') {
                                          handleGuestHandicapChange(i, '28')
                                        }
                                      }}
                                      enterKeyHint="next"
                                      placeholder="e.g., 17.2"
                                      className="mt-1 h-12 text-base"
                                      style={{ fontSize: '16px' }}
                                    />
                                  </div>
                                )}
                              </div>

                              {/* Guest Meal Choices - Only show if meal ordering enabled and not selecting on day */}
                              {outing.mealOrderingEnabled && (outing.menu.starter.length > 0 || outing.menu.mainCourse.length > 0) && (
                                <div className="space-y-4">
                                  {outing.menu.starter.length > 0 && (
                                    <MealSelectionCard
                                      label="Starter"
                                      options={outing.menu.starter}
                                      value={guestStarters[i] || ''}
                                      onChange={(value) => handleGuestStarterChange(i, value)}
                                      required={outing.mealOrderingEnabled}
                                      name={`guestStarter${i}`}
                                    />
                                  )}

                                  <MealSelectionCard
                                    label="Main Course"
                                    options={outing.menu.mainCourse}
                                    value={guestMainCourses[i] || ''}
                                    onChange={(value) => handleGuestMainCourseChange(i, value)}
                                    required={outing.mealOrderingEnabled}
                                    name={`guestMainCourse${i}`}
                                  />

                                  <MealSelectionCard
                                    label="Dessert"
                                    options={outing.menu.dessert}
                                    value={guestDesserts[i] || ''}
                                    onChange={(value) => handleGuestDessertChange(i, value)}
                                    required={outing.mealOrderingEnabled}
                                    name={`guestDessert${i}`}
                                  />

                                  {/* Guest Special Requests */}
                                  <div>
                                    <Label htmlFor={`guestSpecialRequests${i}`} className="font-medium text-sm sm:text-base">Special Dietary Requirements</Label>
                                    <Textarea
                                      id={`guestSpecialRequests${i}`}
                                      value={guestSpecialRequests[i] || ''}
                                      onChange={(e) => handleGuestSpecialRequestsChange(i, e.target.value)}
                                      placeholder="Any dietary requirements, allergies, or special requests for this guest..."
                                      className="mt-1"
                                      rows={2}
                                    />
                                  </div>
                                </div>
                              )}

                              {/* Message for guests when selecting on day */}
                              {false && (
                                <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                                  <p className="text-sm text-blue-800">
                                    Meals for {guestNames[i] || `Guest ${i + 1}`} will be selected on the day of the event.
                                  </p>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Special Requests */}
                  <div>
                    <Label htmlFor="specialRequests" className="text-base sm:text-lg font-semibold text-gray-800">Special Requests</Label>
                    <Textarea
                      id="specialRequests"
                      value={specialRequests}
                      onChange={(e) => setSpecialRequests(e.target.value)}
                      placeholder="Any dietary requirements or special requests..."
                      className="mt-2 min-h-[100px] text-base"
                    />
                  </div>

                  {/* Submit Button */}
                  <div className="pt-2 pb-4">
                    <Button
                      type="submit"
                      disabled={submitting}
                      data-testid="complete-booking-button"
                      className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-3.5 px-6 text-base sm:text-lg h-auto rounded-lg touch-manipulation"
                    >
                      {submitting ? 'Processing...' : `Complete Booking - £${calculateTotal().toFixed(2)}`}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>

          {/* Mobile-Optimized Booking Summary */}
          <div className="lg:col-span-1 mt-4 sm:mt-0">
            <Card className="shadow-xl border-0 bg-white/90 backdrop-blur-sm sticky top-6">
              <CardHeader className="bg-gradient-to-r from-emerald-600 to-green-600 text-white rounded-t-lg p-4 sm:p-6">
                <CardTitle className="flex items-center text-lg sm:text-xl">
                  <PoundSterling className="w-5 h-5 sm:w-6 sm:h-6 mr-2 sm:mr-3" />
                  Booking Summary
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 sm:p-6">
                <div className="space-y-4">
                  <div className="flex justify-between items-center py-2 border-b" data-testid="member-price-row">
                    <span className="text-gray-600 text-sm sm:text-base">Member</span>
                    <span data-testid="member-price" className="font-semibold text-sm sm:text-base">£{outing.memberPrice.toFixed(2)}</span>
                  </div>
                  {guestCount > 0 && (
                    <div className="flex justify-between items-center py-2 border-b" data-testid="guest-price-row">
                      <span className="text-gray-600 text-sm sm:text-base">{guestCount} Guest{guestCount > 1 ? 's' : ''}</span>
                      <span data-testid="guest-price" className="font-semibold text-sm sm:text-base">£{(guestCount * outing.guestPrice).toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center py-3 border-t-2 border-green-200" data-testid="total-cost-row">
                    <span className="text-lg font-bold text-gray-800">Total</span>
                    <span data-testid="total-cost" className="text-xl font-bold text-green-600">£{calculateTotal().toFixed(2)}</span>
                  </div>
                  
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 sm:p-4 mt-4">
                    <p className="text-xs sm:text-sm text-yellow-800">
                      <strong>Payment:</strong> After booking, please transfer the amount to the IGSS bank account. Contact the Secretary for bank details.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Bank Transfer Modal */}
      {showBankModal && (
        <BankTransferModal
          isOpen={showBankModal}
          onClose={handleModalClose}
          bookingReference={bookingReference}
          amount={calculateTotal()}
          memberName={session?.user?.name || ''}
        />
      )}
    </div>
  )
} 