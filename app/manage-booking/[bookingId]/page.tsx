'use client'

import { useState, useEffect, useRef, use } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { CalendarDays, Clock, MapPin, Users, PoundSterling, Utensils, Plus, Minus, Trash2, Save, CheckCircle, CreditCard, Copy, X, Info, AlertTriangle, Trophy, ChevronDown, ChevronRight, Shirt } from 'lucide-react'
import Link from 'next/link'
import { useToast } from '@/components/ui/use-toast'
import { formatDateUK } from '@/lib/utils'
import { calculatePlayingHandicap, getHoleCount } from '@/lib/stableford'
import { PageHeader } from '@/components/page-header'

interface Booking {
  id: string
  updatedAt?: string
  totalCost: number
  memberHandicap: number
  guests: any[]
  memberMeals: any
  guestMeals: any[]
  expectedGuests: number
  specialRequests?: string
  paymentReference?: string
  outing: {
    id: string
    name: string
    description: string
    date: string
    time: string
    venue: string
    dressCode?: string | null
    memberPrice: number
    guestPrice: number
    eventType: string
    mealOrderingEnabled: boolean
    mealOrderingRequired: boolean
    applyHandicapCuts?: boolean
    mealOrderingDeadline?: string
    guestsEnabled: boolean
    maxGuests: number
    menu: {
      starter: (string | { name: string; [key: string]: any })[]
      mainCourse: (string | { name: string; [key: string]: any })[]
      dessert: (string | { name: string; [key: string]: any })[]
    }
    courseSetup?: {
      tee: { name: string; par: number; courseRating: number | null; slopeRating: number | null; holes?: unknown; course: { name: string } }
    } | null
    attendees?: string[]
    guestCount?: number
  }
}

export default function ManageBooking({ params }: { params: Promise<{ bookingId: string }> }) {
  const { bookingId } = use(params)
  const { data: session, status } = useSession()
  const router = useRouter()
  const { toast } = useToast()
  const [booking, setBooking] = useState<Booking | null>(null)
  // The JWT session copy of the handicap can be up to 5 minutes stale; read it fresh
  // so a profile change shows here immediately (same pattern as the casual-round wizard)
  const [freshHandicap, setFreshHandicap] = useState<number | null>(null)
  useEffect(() => {
    let cancelled = false
    fetch('/api/profile')
      .then(r => (r.ok ? r.json() : null))
      .then(data => { if (!cancelled && typeof data?.user?.handicap === 'number') setFreshHandicap(data.user.handicap) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showAttendees, setShowAttendees] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [formKey, setFormKey] = useState(0)
  const [successDialog, setSuccessDialog] = useState<{
    open: boolean
    additionalAmount: number
    paymentReference: string | null
  }>({ open: false, additionalAmount: 0, paymentReference: null })
  const [copiedRef, setCopiedRef] = useState(false)
  const [navigating, setNavigating] = useState(false)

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
  const [originalTotalCost, setOriginalTotalCost] = useState(0)

  // Unsaved changes are kept in sessionStorage: iOS can quietly close a backgrounded
  // app, and members were losing a half-entered guest while checking WhatsApp
  const draftKey = `booking-draft-${bookingId}`
  const loadedSnapshot = useRef<string | null>(null)
  const [draftReady, setDraftReady] = useState(false)
  const currentForm = {
    guestCount, guestNames, guestHandicaps, guestStarters, guestMainCourses, guestDesserts,
    guestSpecialRequests, memberStarter, memberMainCourse, memberDessert, specialRequests, expectedGuests,
  }
  const formJson = JSON.stringify(currentForm)
  useEffect(() => {
    if (!draftReady || !booking) return
    try {
      if (formJson === loadedSnapshot.current) sessionStorage.removeItem(draftKey)
      else sessionStorage.setItem(draftKey, JSON.stringify({ updatedAt: booking.updatedAt, form: currentForm }))
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formJson, draftReady, booking])
  const clearDraft = () => {
    try { sessionStorage.removeItem(draftKey) } catch {}
  }

  useEffect(() => {
    if (status === 'loading') return
    if (!session) {
      router.push('/auth/signin')
      return
    }
    fetchBooking()
  }, [session, status])

  const fetchBooking = async () => {
    try {
      const response = await fetch(`/api/bookings/${bookingId}`)
      if (response.ok) {
        const data = await response.json()
        setBooking(data)
        setOriginalTotalCost(data.totalCost)

        // Populate form with existing data
        const guests = data.guests || []
        const memberMeals = data.memberMeals || {}
        const guestMeals = data.guestMeals || []
        
        setGuestCount(guests.length)
        setGuestNames(guests.map((g: any) => g.name))
        setGuestHandicaps(guests.map((g: any) => String(g.handicap ?? 28)))
        setGuestStarters(guestMeals.map((g: any) => g.starter || ''))
        setGuestMainCourses(guestMeals.map((g: any) => g.mainCourse || ''))
        setGuestDesserts(guestMeals.map((g: any) => g.dessert || ''))
        setGuestSpecialRequests(guestMeals.map((g: any) => g.specialRequests || ''))
        setMemberStarter(memberMeals.starter || '')
        setMemberMainCourse(memberMeals.mainCourse || '')
        setMemberDessert(memberMeals.dessert || '')
        setSpecialRequests(memberMeals.specialRequests || '')
        setExpectedGuests(data.expectedGuests || 0)

        // Restore an unsaved draft, but only if the booking has not changed since it was made
        loadedSnapshot.current = JSON.stringify({
          guestCount: guests.length,
          guestNames: guests.map((g: any) => g.name),
          guestHandicaps: guests.map((g: any) => String(g.handicap ?? 28)),
          guestStarters: guestMeals.map((g: any) => g.starter || ''),
          guestMainCourses: guestMeals.map((g: any) => g.mainCourse || ''),
          guestDesserts: guestMeals.map((g: any) => g.dessert || ''),
          guestSpecialRequests: guestMeals.map((g: any) => g.specialRequests || ''),
          memberStarter: memberMeals.starter || '',
          memberMainCourse: memberMeals.mainCourse || '',
          memberDessert: memberMeals.dessert || '',
          specialRequests: memberMeals.specialRequests || '',
          expectedGuests: data.expectedGuests || 0,
        })
        try {
          const raw = sessionStorage.getItem(draftKey)
          const draft = raw ? JSON.parse(raw) : null
          if (draft && draft.updatedAt === data.updatedAt && draft.form) {
            const f = draft.form
            setGuestCount(f.guestCount)
            setGuestNames(f.guestNames)
            setGuestHandicaps(f.guestHandicaps)
            setGuestStarters(f.guestStarters)
            setGuestMainCourses(f.guestMainCourses)
            setGuestDesserts(f.guestDesserts)
            setGuestSpecialRequests(f.guestSpecialRequests)
            setMemberStarter(f.memberStarter)
            setMemberMainCourse(f.memberMainCourse)
            setMemberDessert(f.memberDessert)
            setSpecialRequests(f.specialRequests)
            setExpectedGuests(f.expectedGuests)
            toast({ title: 'Unsaved changes restored', description: 'Tap Save Changes to keep them.' })
          } else if (draft) {
            sessionStorage.removeItem(draftKey)
          }
        } catch {}
        setDraftReady(true)

        console.log('Booking data loaded:', {
          guestCount: guests.length,
          memberMeals,
          guestMeals,
          memberStarter: memberMeals.starter || '',
          memberMainCourse: memberMeals.mainCourse || '',
          memberDessert: memberMeals.dessert || '',
          menuData: data.outing.menu,
          starterOptions: data.outing.menu?.starter || [],
          mainCourseOptions: data.outing.menu?.mainCourse || [],
          dessertOptions: data.outing.menu?.dessert || []
        })
      } else {
        toast({ title: 'Not Found', description: 'Booking not found or you do not have permission.', variant: 'destructive' })
        window.location.href = '/dashboard'
      }
    } catch (error) {
      console.error('Error fetching booking:', error)
      toast({ title: 'Error', description: 'An error occurred while fetching booking details.', variant: 'destructive' })
      window.location.href = '/dashboard'
    } finally {
      setLoading(false)
    }
  }

  const handleGuestCountChange = (count: number) => {
    console.log(`Guest count changing from ${guestCount} to ${count}`)
    
    setGuestCount(count)
    
    // Create properly sized arrays
    const newNames = Array.from({ length: count }, (_, i) => guestNames[i] || '')
    const newHandicaps = Array.from({ length: count }, (_, i) =>
      guestHandicaps[i] ?? String(booking?.outing.eventType === 'christmas_dinner' ? 0 : 28)
    )
    const newStarters = Array.from({ length: count }, (_, i) => guestStarters[i] || '')
    const newMainCourses = Array.from({ length: count }, (_, i) => guestMainCourses[i] || '')
    const newDesserts = Array.from({ length: count }, (_, i) => guestDesserts[i] || '')
    const newSpecialRequests = Array.from({ length: count }, (_, i) => guestSpecialRequests[i] || '')
    
    console.log('New guest arrays:', {
      newNames,
      newHandicaps,
      newStarters,
      newMainCourses,
      newDesserts,
      newSpecialRequests
    })
    
    setGuestNames(newNames)
    setGuestHandicaps(newHandicaps)
    setGuestStarters(newStarters)
    setGuestMainCourses(newMainCourses)
    setGuestDesserts(newDesserts)
    setGuestSpecialRequests(newSpecialRequests)
    
    // Force form re-render
    setFormKey(prev => prev + 1)
  }

  const handleRemoveGuest = (index: number) => {
    setGuestNames(prev => prev.filter((_, i) => i !== index))
    setGuestHandicaps(prev => prev.filter((_, i) => i !== index))
    setGuestStarters(prev => prev.filter((_, i) => i !== index))
    setGuestMainCourses(prev => prev.filter((_, i) => i !== index))
    setGuestDesserts(prev => prev.filter((_, i) => i !== index))
    setGuestSpecialRequests(prev => prev.filter((_, i) => i !== index))
    setGuestCount(prev => prev - 1)
    setFormKey(prev => prev + 1)
  }

  const handleAddGuest = () => {
    const maxGuests = booking?.outing.maxGuests || 5
    if (guestCount >= maxGuests) return
    const defaultHandicap = booking?.outing.eventType === 'christmas_dinner' ? '0' : '28'
    setGuestNames(prev => [...prev, ''])
    setGuestHandicaps(prev => [...prev, defaultHandicap])
    setGuestStarters(prev => [...prev, ''])
    setGuestMainCourses(prev => [...prev, ''])
    setGuestDesserts(prev => [...prev, ''])
    setGuestSpecialRequests(prev => [...prev, ''])
    setGuestCount(prev => prev + 1)
    setFormKey(prev => prev + 1)
    // Take them straight to the new guest's name, not their own meal choices
    const newIndex = guestCount
    setTimeout(() => {
      const input = document.getElementById(`guestName${newIndex}`) as HTMLInputElement | null
      input?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      input?.focus({ preventScroll: true })
    }, 150)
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
    console.log(`Guest ${index} main course changed to:`, mainCourse)
    const newMainCourses = [...guestMainCourses]
    newMainCourses[index] = mainCourse
    setGuestMainCourses(newMainCourses)
  }

  const handleGuestDessertChange = (index: number, dessert: string) => {
    console.log(`Guest ${index} dessert changed to:`, dessert)
    const newDesserts = [...guestDesserts]
    newDesserts[index] = dessert
    setGuestDesserts(newDesserts)
  }

  const handleGuestSpecialRequestsChange = (index: number, requests: string) => {
    console.log(`Guest ${index} special requests changed to:`, requests)
    const newRequests = [...guestSpecialRequests]
    newRequests[index] = requests
    setGuestSpecialRequests(newRequests)
  }

  const handleGuestStarterChange = (index: number, starter: string) => {
    console.log(`Guest ${index} starter changed to:`, starter)
    const newStarters = [...guestStarters]
    newStarters[index] = starter
    setGuestStarters(newStarters)
  }

  const calculateTotal = () => {
    if (!booking) return 0
    return booking.outing.memberPrice + (guestCount * booking.outing.guestPrice)
  }

  const handleSaveChanges = async () => {
    if (!booking || !session) return

    setSaving(true)

    // Ensure arrays are properly sized and have valid data
    const validGuestNames = Array.from({ length: guestCount }, (_, i) => {
      const name = guestNames[i]?.trim()
      if (!name) {
        toast({ title: 'Missing Guest Name', description: `Please enter a name for Guest ${i + 1}.`, variant: 'destructive' })
        setSaving(false)
        return
      }
      return name
    })

    // Check if validation failed
    if (validGuestNames.includes(undefined)) {
      return
    }

    const requestData = {
      guestCount,
      guestNames: validGuestNames,
      guestHandicaps: Array.from({ length: guestCount }, (_, i) => {
        const defaultHc = booking?.outing.eventType === 'christmas_dinner' ? 0 : 28
        return parseFloat(guestHandicaps[i]) || defaultHc
      }),
      memberMeals: {
        starter: memberStarter || '',
        mainCourse: memberMainCourse || '',
        dessert: memberDessert || '',
        specialRequests: specialRequests || ''
      },
      guestMeals: Array.from({ length: guestCount }, (_, i) => ({
        starter: guestStarters[i] || '',
        mainCourse: guestMainCourses[i] || '',
        dessert: guestDesserts[i] || '',
        specialRequests: guestSpecialRequests[i] || ''
      })),
      expectedGuests: expectedGuests,
      totalCost: calculateTotal()
    }

    console.log('Sending booking update request:', JSON.stringify(requestData, null, 2))

    try {
      const response = await fetch(`/api/bookings/${bookingId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestData),
      })

      if (response.ok) {
        clearDraft()
        const newTotal = calculateTotal()
        const additionalAmount = newTotal - originalTotalCost

        if (additionalAmount > 0 && booking.paymentReference) {
          setCopiedRef(false)
          setSuccessDialog({
            open: true,
            additionalAmount,
            paymentReference: booking.paymentReference
          })
        } else {
          setNavigating(true)
          window.location.href = '/dashboard?booking=updated'
        }
      } else {
        let errorMessage = 'Unknown error occurred'
        try {
          const errorData = await response.json()
          console.error('API Error Response:', errorData)
          console.error('Response Status:', response.status)
          errorMessage = errorData.error || errorData.message || JSON.stringify(errorData)
        } catch (jsonError) {
          console.error('Failed to parse error response as JSON:', jsonError)
          errorMessage = `HTTP ${response.status}: ${response.statusText}`
        }
        toast({ title: 'Update Failed', description: errorMessage, variant: 'destructive' })
      }
    } catch (error) {
      console.error('Error updating booking:', error)
      toast({ title: 'Error', description: 'An error occurred while updating your booking.', variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }

  const handleCancelBooking = async () => {
    if (!booking || !session) return

    setCancelling(true)

    try {
      const response = await fetch(`/api/bookings/${bookingId}`, {
        method: 'DELETE',
      })

      if (response.ok) {
        clearDraft()
        setNavigating(true)
        window.location.href = '/dashboard'
      } else {
        const errorData = await response.json()
        console.error('API Error:', errorData)
        toast({
          title: 'Cancellation Failed',
          description: errorData.error || errorData.message || 'Unknown error occurred',
          variant: 'destructive',
        })
      }
    } catch (error) {
      console.error('Error cancelling booking:', error)
      toast({
        title: 'Error',
        description: 'An error occurred while cancelling your booking.',
        variant: 'destructive',
      })
    } finally {
      setCancelling(false)
    }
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
          <p className="mt-4 text-gray-600">Loading booking details...</p>
        </div>
      </div>
    )
  }

  if (!booking) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Booking Not Found</h1>
          <Link href="/dashboard">
            <Button className="bg-green-600 hover:bg-green-700">Back to Dashboard</Button>
          </Link>
        </div>
      </div>
    )
  }

  // Inter-society outings ignore handicap cuts
  const memberCut: number = booking.outing?.applyHandicapCuts === false ? 0 : ((session?.user as any)?.handicapCut || 0)
  const memberHandicap: number = freshHandicap ?? ((session?.user as any)?.handicap ?? 0)

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50 overflow-x-hidden">

      {/* Header */}
      <PageHeader
        maxWidth="max-w-4xl"
        backHref="/dashboard"
        backLabel="Dashboard"
        title="Manage Booking"
        subtitle="Update or cancel your booking"
      />

      {/* Main Content */}
      <div className="max-w-4xl mx-auto px-3 sm:px-4 lg:px-8 py-4 sm:py-6 lg:py-12">
        {/* Event Details Card - Compact on mobile */}
        <Card className="mb-4 sm:mb-8 shadow-xl border-0 bg-white/80 backdrop-blur-sm overflow-hidden">
          <CardHeader className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-t-lg p-2.5 sm:p-6">
            <CardTitle className="flex items-center text-base sm:text-xl lg:text-2xl">
              <CalendarDays className="w-4 h-4 sm:w-6 sm:h-6 mr-2 flex-shrink-0" />
              <span className="truncate">{booking.outing.name}</span>
            </CardTitle>
            <CardDescription className="text-blue-100 text-xs sm:text-base">
              {formatDateUK(booking.outing.date)} at {booking.outing.time}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-2.5 sm:p-4 lg:p-6 overflow-x-hidden">
            {/* Mobile: Compact inline layout */}
            <div className="sm:hidden">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <MapPin className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                  <span className="text-gray-700 truncate">{booking.outing.venue}</span>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <span className="text-gray-600">£{booking.outing.memberPrice}/£{booking.outing.guestPrice}</span>
                  <span className="font-bold text-green-700 bg-green-100 px-2 py-0.5 rounded">£{calculateTotal().toFixed(2)}</span>
                </div>
              </div>
              {booking.outing.dressCode && (
                <div className="flex items-center gap-1.5 mt-2 text-xs text-gray-700" data-testid="booking-dress-code">
                  <Shirt className="w-3.5 h-3.5 text-purple-600 flex-shrink-0" />
                  <span>Dress code: <span className="font-semibold">{booking.outing.dressCode}</span></span>
                </div>
              )}
              {booking.paymentReference && (
                <p className="text-[10px] text-gray-400 mt-1.5 text-center">
                  Ref: <span className="font-mono">{booking.paymentReference}</span>
                </p>
              )}
            </div>

            {/* Desktop: Original grid layout */}
            <div className="hidden sm:block">
              <div className="grid grid-cols-3 gap-4 text-center">
                <div className="bg-blue-50 p-4 rounded-lg overflow-hidden">
                  <MapPin className="w-6 h-6 mx-auto text-blue-600 mb-2 flex-shrink-0" />
                  <p className="font-semibold text-gray-800 text-sm line-clamp-2">{booking.outing.venue}</p>
                  {booking.outing.dressCode && (
                    <p className="text-xs text-purple-700 mt-1.5 flex items-center justify-center gap-1" data-testid="booking-dress-code-desktop">
                      <Shirt className="w-3.5 h-3.5" /> {booking.outing.dressCode}
                    </p>
                  )}
                </div>
                <div className="bg-green-50 p-4 rounded-lg overflow-hidden">
                  <PoundSterling className="w-6 h-6 mx-auto text-green-600 mb-2" />
                  <p className="font-semibold text-gray-800 text-base">£{booking.outing.memberPrice} / £{booking.outing.guestPrice}</p>
                  <p className="text-sm text-gray-600">Member / Guest</p>
                </div>
                <div className="bg-yellow-50 p-4 rounded-lg overflow-hidden">
                  <PoundSterling className="w-6 h-6 mx-auto text-yellow-600 mb-2" />
                  <p className="font-semibold text-gray-800 text-lg">£{calculateTotal().toFixed(2)}</p>
                  <p className="text-sm text-gray-600">Current Total</p>
                </div>
              </div>
              {booking.paymentReference && (
                <div className="mt-4 pt-3 border-t border-gray-200">
                  <p className="text-xs text-gray-500 text-center">
                    Payment Reference: <span className="font-mono font-semibold text-gray-700">{booking.paymentReference}</span>
                  </p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>


        {/* Golf Info Card */}
        {booking.outing.eventType !== 'christmas_dinner' && booking.memberHandicap && session?.user && (
          booking.outing.courseSetup ? (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-2.5 sm:p-4">
              <p className="text-xs sm:text-sm text-blue-600 mb-1.5 sm:mb-2">
                ⛳ {booking.outing.courseSetup.tee.course?.name || booking.outing.venue} • {booking.outing.courseSetup.tee.name} Tee
              </p>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="text-center">
                    <span className="text-[10px] text-gray-500 font-medium block">HI</span>
                    <div className="flex items-center justify-center gap-0.5 mt-0.5">
                      <span className="text-sm font-semibold text-gray-600">
                        {(memberHandicap - memberCut).toFixed(1)}
                      </span>
                      {memberCut > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-amber-600">
                          <Trophy className="w-2.5 h-2.5" />
                          <span className="text-[9px] font-semibold">&darr;{memberCut}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="text-center">
                  <span className="text-[10px] text-gray-500 font-medium block">Playing Handicap</span>
                  <span className="text-3xl sm:text-4xl font-bold text-blue-700 block leading-tight">
                    {calculatePlayingHandicap(
                      memberHandicap - memberCut,
                      booking.outing.courseSetup.tee.courseRating,
                      booking.outing.courseSetup.tee.slopeRating,
                      booking.outing.courseSetup.tee.par,
                      getHoleCount(booking.outing.courseSetup.tee)
                    )}
                  </span>
                </div>
              </div>
              <p className="text-[10px] sm:text-xs text-gray-400 mt-1">
                Par {booking.outing.courseSetup.tee.par} • SR {booking.outing.courseSetup.tee.slopeRating} • CR {booking.outing.courseSetup.tee.courseRating}
              </p>
            </div>
          ) : (
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-2.5 sm:p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1">
                  <span className="text-xs sm:text-sm text-gray-600">HI:</span>
                  <span className="text-sm sm:text-base font-semibold">
                    {(memberHandicap - memberCut).toFixed(1)}
                  </span>
                  {memberCut > 0 && (
                    <span className="inline-flex items-center gap-0.5 text-amber-600">
                      <Trophy className="w-3 h-3" />
                      <span className="text-[10px] font-semibold">&darr;{memberCut}</span>
                    </span>
                  )}
                </div>
                <span className="text-[10px] sm:text-xs text-gray-400 italic">CH &amp; PH available once course is set</span>
              </div>
            </div>
          )
        )}

        {/* Manage Booking Form */}
        <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm overflow-hidden">
          <CardHeader className="p-4 sm:p-6">
            <CardTitle className="text-lg sm:text-xl">Update Your Booking</CardTitle>
            <CardDescription className="text-sm sm:text-base">
              {booking.outing.eventType === 'captains_pick'
                ? 'Update your meal choices or cancel your booking'
                : 'Modify your guest details, meal choices, or cancel your booking'}
            </CardDescription>
          </CardHeader>
          <CardContent key={formKey} className="space-y-6 overflow-x-hidden">
            {/* Member Meal Choices */}
            {(booking.outing.menu.starter?.length > 0 || booking.outing.menu.mainCourse.length > 0) && (
              <div>
                <Label className="text-base font-semibold mb-4 block" data-testid="member-meals-heading">Your own meals{session?.user?.name ? ` (${session.user.name.split(' ')[0]})` : ''}</Label>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 p-3 sm:p-4 bg-green-50 rounded-lg border overflow-hidden">
                  {booking.outing.menu.starter?.length > 0 && (
                    <div className="min-w-0">
                      <Label className="text-sm font-medium mb-2 block">Starter</Label>
                      <Select key={`member-starter-${formKey}`} value={memberStarter} onValueChange={(value) => {
                        console.log('Member starter changed to:', value)
                        setMemberStarter(value)
                      }}>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select starter" />
                        </SelectTrigger>
                        <SelectContent>
                          {booking.outing.menu.starter.map((starter, index) => {
                            const starterName = typeof starter === 'string' ? starter : (starter as any).name || String(starter)
                            return (
                              <SelectItem key={`${starterName}-${index}`} value={starterName}>{starterName}</SelectItem>
                            )
                          })}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div className="min-w-0">
                    <Label className="text-sm font-medium mb-2 block">Main Course</Label>
                    <Select key={`member-main-${formKey}`} value={memberMainCourse} onValueChange={(value) => {
                      console.log('Member main course changed to:', value)
                      setMemberMainCourse(value)
                    }}>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select main course" />
                      </SelectTrigger>
                      <SelectContent>
                        {booking.outing.menu.mainCourse.map((course, index) => {
                          const courseName = typeof course === 'string' ? course : (course as any).name || String(course)
                          return (
                            <SelectItem key={`${courseName}-${index}`} value={courseName}>{courseName}</SelectItem>
                          )
                        })}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div className="min-w-0">
                    <Label className="text-sm font-medium mb-2 block">Dessert</Label>
                    <Select key={`member-dessert-${formKey}`} value={memberDessert} onValueChange={(value) => {
                      console.log('Member dessert changed to:', value)
                      setMemberDessert(value)
                    }}>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select dessert" />
                      </SelectTrigger>
                      <SelectContent>
                        {booking.outing.menu.dessert.map((dessert, index) => {
                          const dessertName = typeof dessert === 'string' ? dessert : (dessert as any).name || String(dessert)
                          return (
                            <SelectItem key={`${dessertName}-${index}`} value={dessertName}>{dessertName}</SelectItem>
                          )
                        })}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            )}

            {/* Guest Count - hidden entirely for Captain's Pick (members only) */}
            {booking.outing.eventType !== 'captains_pick' && (
            <div className="overflow-x-hidden">
              {booking.outing.guestsEnabled ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm sm:text-base font-semibold">Guests ({guestCount})</Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleAddGuest}
                      disabled={guestCount >= (booking.outing.maxGuests || 5)}
                      className="h-11 px-4 text-sm"
                    >
                      <Plus className="w-4 h-4 mr-1.5" />
                      Add Guest
                    </Button>
                  </div>
                  {booking.expectedGuests > 0 && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg space-y-2">
                      <p className="text-sm text-amber-800">
                        <AlertTriangle className="w-4 h-4 inline mr-1 -mt-0.5" />
                        You indicated you&apos;d bring {booking.expectedGuests} guest{booking.expectedGuests !== 1 ? 's' : ''}.
                        You currently have {guestCount} booked.
                      </p>
                      <div className="flex items-center gap-2">
                        <Label className="text-sm text-amber-700">Update expected:</Label>
                        <div className="flex items-center">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-8 w-8 rounded-full"
                            onClick={() => setExpectedGuests(Math.max(0, expectedGuests - 1))}
                            disabled={expectedGuests <= 0}
                          >
                            <Minus className="w-3 h-3" />
                          </Button>
                          <span className="w-8 text-center text-sm font-semibold">{expectedGuests}</span>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-8 w-8 rounded-full"
                            onClick={() => setExpectedGuests(Math.min(5, expectedGuests + 1))}
                            disabled={expectedGuests >= 5}
                          >
                            <Plus className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                      <p className="text-[11px] text-amber-600">
                        Set to 0 if you&apos;re no longer bringing guests.
                      </p>
                    </div>
                  )}
                </div>
              ) : guestCount > 0 ? (
                <div>
                  <Label className="text-sm sm:text-base font-semibold mb-2 block">Guests ({guestCount})</Label>
                  <p className="text-sm text-yellow-700 bg-yellow-50 p-2 rounded">
                    Adding more guests is not currently available. You can remove existing guests using the X button on each card.
                  </p>
                </div>
              ) : (
                <div>
                  <Label className="text-sm sm:text-base font-semibold mb-3 block">Guests</Label>
                  <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg space-y-2">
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
                </div>
              )}
            </div>
            )}

            {/* Guest Details */}
            {guestCount > 0 && (
              <div>
                <Label className="text-base font-semibold mb-4 block">Guest Details</Label>
                <div className="space-y-4">
                  {Array.from({ length: guestCount }, (_, i) => (
                    <div key={`guest-${i}-${guestCount}`} className="bg-blue-50 rounded-xl p-3 sm:p-4 lg:p-6 border border-blue-200 overflow-hidden">
                      <div className="flex items-center justify-between mb-4">
                        <h4 className="font-semibold text-base sm:text-lg text-blue-800">
                          Guest {i + 1}{guestNames[i] ? ` — ${guestNames[i]}` : ''}
                        </h4>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoveGuest(i)}
                          className="h-11 w-11 p-0 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-full flex-shrink-0"
                          aria-label={`Remove ${guestNames[i] || `Guest ${i + 1}`}`}
                        >
                          <X className="h-5 w-5" />
                        </Button>
                      </div>
                      
                      <div className="space-y-4">
                        {/* Guest Name and Handicap */}
                        <div className={`grid gap-4 ${booking.outing.eventType === 'christmas_dinner' ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
                          <div>
                            <Label htmlFor={`guestName${i}`} className="font-medium text-sm sm:text-base">Name</Label>
                            <Input
                              id={`guestName${i}`}
                              type="text"
                              value={guestNames[i] || ''}
                              onChange={(e) => handleGuestNameChange(i, e.target.value)}
                              placeholder="Guest name"
                              required
                              className="mt-1 h-12 text-base"
                              style={{ fontSize: '16px' }}
                            />
                          </div>
                          {booking.outing.eventType !== 'christmas_dinner' && (
                            <div>
                              <Label htmlFor={`guestHandicap${i}`} className="font-medium text-sm sm:text-base">Handicap</Label>
                              <Input
                                id={`guestHandicap${i}`}
                                type="number"
                                min="0"
                                max="54"
                                step="0.1"
                                value={guestHandicaps[i] ?? ''}
                                onChange={(e) => handleGuestHandicapChange(i, e.target.value)}
                                placeholder="e.g., 17.2"
                                className="mt-1 h-12 text-base"
                                style={{ fontSize: '16px' }}
                              />
                            </div>
                          )}
                        </div>

                        {/* Guest Meal Choices */}
                        {(booking.outing.menu.starter?.length > 0 || booking.outing.menu.mainCourse.length > 0) && (
                          <>
                          <p className="text-sm font-semibold text-blue-800 mt-4 mb-2">{guestNames[i]?.trim() ? `${guestNames[i].trim()}'s meals` : `Guest ${i + 1}'s meals`}</p>
                            {console.log(`Rendering meal choices for guest ${i}:`, {
                              starter: guestStarters[i] || 'empty',
                              mainCourse: guestMainCourses[i] || 'empty',
                              dessert: guestDesserts[i] || 'empty',
                              availableStarters: booking.outing.menu.starter,
                              availableMainCourses: booking.outing.menu.mainCourse,
                              availableDesserts: booking.outing.menu.dessert
                            })}
                          <div className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4 overflow-hidden">
                            {booking.outing.menu.starter?.length > 0 && (
                              <div className="min-w-0">
                                <Label className="font-medium text-sm sm:text-base">Starter</Label>
                                <Select key={`guest-${i}-starter-${formKey}`} value={guestStarters[i] || ''} onValueChange={(value) => handleGuestStarterChange(i, value)}>
                                  <SelectTrigger className="mt-1 h-12 w-full">
                                    <SelectValue placeholder="Select starter" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {booking.outing.menu.starter.map((starter, index) => {
                                      const starterName = typeof starter === 'string' ? starter : (starter as any).name || String(starter)
                                      return (
                                        <SelectItem key={`${starterName}-${index}`} value={starterName}>{starterName}</SelectItem>
                                      )
                                    })}
                                  </SelectContent>
                                </Select>
                              </div>
                            )}

                            <div className="min-w-0">
                              <Label className="font-medium text-sm sm:text-base">Main Course</Label>
                              <Select key={`guest-${i}-main-${formKey}`} value={guestMainCourses[i] || ''} onValueChange={(value) => handleGuestMainCourseChange(i, value)}>
                                <SelectTrigger className="mt-1 h-12 w-full">
                                  <SelectValue placeholder="Select main course" />
                                </SelectTrigger>
                                <SelectContent>
                                  {booking.outing.menu.mainCourse.map((course, index) => {
                                    const courseName = typeof course === 'string' ? course : (course as any).name || String(course)
                                    return (
                                      <SelectItem key={`${courseName}-${index}`} value={courseName}>{courseName}</SelectItem>
                                    )
                                  })}
                                </SelectContent>
                              </Select>
                            </div>
                            
                            <div className="min-w-0">
                              <Label className="font-medium text-sm sm:text-base">Dessert</Label>
                              <Select key={`guest-${i}-dessert-${formKey}`} value={guestDesserts[i] || ''} onValueChange={(value) => handleGuestDessertChange(i, value)}>
                                <SelectTrigger className="mt-1 h-12 w-full">
                                  <SelectValue placeholder="Select dessert" />
                                </SelectTrigger>
                                <SelectContent>
                                  {booking.outing.menu.dessert.map((dessert, index) => {
                                    const dessertName = typeof dessert === 'string' ? dessert : (dessert as any).name || String(dessert)
                                    return (
                                      <SelectItem key={`${dessertName}-${index}`} value={dessertName}>{dessertName}</SelectItem>
                                    )
                                  })}
                                </SelectContent>
                              </Select>
                            </div>
                            
                            {/* Guest Special Requests */}
                            <div className="md:col-span-3">
                              <Label className="font-medium text-sm sm:text-base">Special Dietary Requirements</Label>
                              <Textarea
                                key={`guest-${i}-requests-${formKey}`}
                                value={guestSpecialRequests[i] || ''}
                                onChange={(e) => handleGuestSpecialRequestsChange(i, e.target.value)}
                                placeholder="Any dietary requirements, allergies, or special requests for this guest..."
                                className="mt-1"
                                rows={2}
                              />
                            </div>
                          </div>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Special Requests */}
            <div>
              <Label className="text-base font-semibold mb-3 block">Special Requests</Label>
              <Textarea
                value={specialRequests}
                onChange={(e) => setSpecialRequests(e.target.value)}
                placeholder="Any dietary requirements, allergies, or special requests..."
                className="min-h-[100px]"
              />
            </div>

            {/* Additional Payment Warning */}
            {calculateTotal() > originalTotalCost && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 sm:p-4">
                <p className="text-amber-800 font-medium text-sm sm:text-base">
                  Additional payment required: £{(calculateTotal() - originalTotalCost).toFixed(2)}
                </p>
                <p className="text-amber-700 text-xs sm:text-sm mt-1">
                  You will need to transfer an additional £{(calculateTotal() - originalTotalCost).toFixed(2)} using your payment reference after saving.
                </p>
              </div>
            )}

            {/* Action Buttons - Mobile Optimized */}
            <div className="flex flex-col gap-3 pt-6 border-t px-0">
              <Button
                onClick={handleSaveChanges}
                disabled={saving}
                className="w-full bg-green-600 hover:bg-green-700 text-white h-11 text-sm font-semibold"
              >
                {saving ? (
                  <div className="flex items-center justify-center">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    <span>Saving...</span>
                  </div>
                ) : (
                  <div className="flex items-center justify-center">
                    <Save className="w-4 h-4 mr-2 flex-shrink-0" />
                    <span>Save Changes</span>
                  </div>
                )}
              </Button>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" disabled={cancelling} className="w-full h-11 text-sm font-semibold">
                    <div className="flex items-center justify-center">
                      <Trash2 className="w-4 h-4 mr-2 flex-shrink-0" />
                      <span>Cancel Booking</span>
                    </div>
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Cancel Booking</AlertDialogTitle>
                    <AlertDialogDescription>
                      Are you sure you want to cancel your booking for "{booking.outing.name}"?
                      This action cannot be undone and you will lose your spot for this event.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Keep Booking</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleCancelBooking}
                      className="bg-red-600 hover:bg-red-700"
                    >
                      Yes, Cancel Booking
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>

            {/* Success Dialog for Additional Payment */}
            <AlertDialog open={successDialog.open} onOpenChange={(open) => {
              if (!open) {
                setSuccessDialog({ open: false, additionalAmount: 0, paymentReference: null })
                setNavigating(true)
                window.location.href = '/dashboard?booking=updated'
              }
            }}>
              <AlertDialogContent className="max-w-md">
                <AlertDialogHeader className="text-center sm:text-center">
                  <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
                    <CheckCircle className="w-10 h-10 text-green-600" />
                  </div>
                  <AlertDialogTitle className="text-xl font-bold text-gray-900">
                    Booking Updated Successfully!
                  </AlertDialogTitle>
                  <AlertDialogDescription asChild>
                    <div className="space-y-4 mt-4">
                      <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                        <div className="flex items-center justify-center gap-2 mb-2">
                          <CreditCard className="w-5 h-5 text-amber-600" />
                          <span className="font-semibold text-amber-800">Additional Payment Required</span>
                        </div>
                        <p className="text-2xl font-bold text-amber-900 text-center">
                          £{successDialog.additionalAmount.toFixed(2)}
                        </p>
                      </div>

                      {successDialog.paymentReference && (
                        <button
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(successDialog.paymentReference!)
                              setCopiedRef(true)
                              setTimeout(() => setCopiedRef(false), 2000)
                            } catch (err) {
                              console.error('Failed to copy:', err)
                            }
                          }}
                          className="w-full bg-yellow-50 border-2 border-yellow-300 border-dashed rounded-lg p-4 text-center active:bg-yellow-100 transition-colors touch-manipulation"
                        >
                          <p className="text-xs font-medium text-yellow-800 mb-1">Payment Reference (tap to copy)</p>
                          <p className="font-mono text-lg font-bold text-gray-900 tracking-wide">
                            {successDialog.paymentReference}
                          </p>
                          {copiedRef ? (
                            <p className="text-xs text-green-600 font-medium mt-1 flex items-center justify-center">
                              <CheckCircle className="w-3.5 h-3.5 mr-1" />
                              Copied!
                            </p>
                          ) : (
                            <p className="text-xs text-yellow-600 mt-1 flex items-center justify-center">
                              <Copy className="w-3.5 h-3.5 mr-1" />
                              Tap to copy
                            </p>
                          )}
                        </button>
                      )}

                      <p className="text-sm text-gray-600 text-center">
                        Please transfer the additional amount to complete your booking update.
                      </p>
                    </div>
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter className="mt-4 sm:justify-center">
                  <AlertDialogAction
                    className="w-full sm:w-auto bg-green-600 hover:bg-green-700 text-white font-semibold px-8"
                    onClick={() => {
                      setSuccessDialog({ open: false, additionalAmount: 0, paymentReference: null })
                      setNavigating(true)
                      window.location.href = '/dashboard?booking=updated'
                    }}
                  >
                    Got it, thanks!
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}