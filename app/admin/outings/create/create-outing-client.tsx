'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Home, Calendar, MapPin, Users, PoundSterling, Utensils, Plus, X, Settings, Shirt } from 'lucide-react'
import { DRESS_CODE_OPTIONS, DRESS_CODE_NONE } from '@/lib/dress-code'
import Link from 'next/link'
import { ClientUserMenu } from '@/components/client-user-menu'

interface MenuItem {
  id: string
  name: string
  description: string
  allergens: string[]
}

export function CreateOutingClient() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [loadingMenuOptions, setLoadingMenuOptions] = useState(true)
  const [error, setError] = useState('')
  
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    eventType: 'golf_outing',
    status: 'draft',
    date: '',
    time: '',
    venue: '',
    capacity: '',
    memberPrice: '',
    guestPrice: '',
    registrationDeadline: '',
    mealOrderingEnabled: false,
    mealOrderingDeadline: '',
    guestsEnabled: true,  // Can be disabled for members-first booking
    applyHandicapCuts: true,  // Untick for inter-society matches
    dressCode: DRESS_CODE_NONE as string  // Dress code for the meal after
  })

  // Database menu options
  const [commonStarters, setCommonStarters] = useState<MenuItem[]>([])
  const [commonMainCourses, setCommonMainCourses] = useState<MenuItem[]>([])
  const [commonDesserts, setCommonDesserts] = useState<MenuItem[]>([])

  const [selectedStarters, setSelectedStarters] = useState<MenuItem[]>([])
  const [selectedMainCourses, setSelectedMainCourses] = useState<MenuItem[]>([])
  const [selectedDesserts, setSelectedDesserts] = useState<MenuItem[]>([])
  const [customStarter, setCustomStarter] = useState({ name: '', description: '', allergens: '' })
  const [customMainCourse, setCustomMainCourse] = useState({ name: '', description: '', allergens: '' })
  const [customDessert, setCustomDessert] = useState({ name: '', description: '', allergens: '' })

  // Fetch menu options from database
  useEffect(() => {
    fetchMenuOptions()
  }, [])

  const fetchMenuOptions = async () => {
    try {
      const response = await fetch('/api/admin/menu-options')
      if (response.ok) {
        const data = await response.json()
        setCommonStarters(data.starters || [])
        setCommonMainCourses(data.mainCourses)
        setCommonDesserts(data.desserts)
      } else {
        console.error('Failed to fetch menu options')
      }
    } catch (error) {
      console.error('Error fetching menu options:', error)
    } finally {
      setLoadingMenuOptions(false)
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const handleCheckboxChange = (name: string, checked: boolean) => {
    setFormData(prev => ({
      ...prev,
      [name]: checked
    }))
  }

  const handleSelectChange = (name: string, value: string) => {
    setFormData(prev => {
      const updated = {
        ...prev,
        [name]: value
      }
      
      // Auto-populate event name and meal ordering settings based on type
      if (name === 'eventType') {
        const currentYear = new Date().getFullYear()
        const shouldUpdateName = !updated.name || 
          updated.name === '' ||
          updated.name.includes('Irish Golf Society Scotland AGM') ||
          updated.name.includes('Christmas Dinner') ||
          updated.name.includes('Golf Outing')
          
        if (shouldUpdateName) {
          if (value === 'agm') {
            updated.name = `Irish Golf Society Scotland AGM ${currentYear}`
          } else if (value === 'christmas_dinner') {
            updated.name = `Christmas Dinner ${currentYear}`
          } else {
            updated.name = '' // Leave blank for golf outings to encourage custom names
          }
        }
        
        // Auto-configure settings based on event type
        if (value === 'christmas_dinner') {
          updated.mealOrderingEnabled = true
        } else if (value === 'agm') {
          updated.mealOrderingEnabled = false
          updated.guestsEnabled = false  // Default to no guests for AGM (admin can enable)
        } else if (value === 'captains_pick') {
          updated.mealOrderingEnabled = false
          updated.guestsEnabled = false  // Members only - the captain picks the team
        }
        // For golf outings, leave settings as they are (user choice)
      }
      
      return updated
    })
  }

  const getEventTypeConfig = () => {
    switch (formData.eventType) {
      case 'agm':
        return {
          title: 'AGM',
          description: 'Annual General Meeting',
          maxGuests: 5,  // AGM can now have guests (opt-in via guestsEnabled toggle)
          guestLabel: 'Guest',
          requiresMenu: false,
          requiresStarters: false,
          requiresHandicap: false
        }
      case 'christmas_dinner':
        return {
          title: 'Christmas Dinner',
          description: 'Annual Christmas Dinner',
          maxGuests: 5,
          guestLabel: 'Guest',
          requiresMenu: true,
          requiresStarters: true,
          requiresHandicap: false
        }
      case 'captains_pick':
        return {
          title: "Captain's Pick",
          description: 'Captain picks the team from interested members',
          maxGuests: 0,
          guestLabel: 'Guest',
          requiresMenu: false,
          requiresStarters: false,
          requiresHandicap: true
        }
      default:
        return {
          title: 'Golf Outing',
          description: 'Golf outing',
          maxGuests: 5,
          guestLabel: 'Guest',
          requiresMenu: false,
          requiresStarters: false,
          requiresHandicap: true
        }
    }
  }

  const addCommonStarter = (item: MenuItem) => {
    if (!selectedStarters.find(starter => starter.name === item.name)) {
      setSelectedStarters([...selectedStarters, item])
    }
  }

  const addCommonMainCourse = (item: MenuItem) => {
    if (!selectedMainCourses.find(course => course.name === item.name)) {
      setSelectedMainCourses([...selectedMainCourses, item])
    }
  }

  const addCommonDessert = (item: MenuItem) => {
    if (!selectedDesserts.find(dessert => dessert.name === item.name)) {
      setSelectedDesserts([...selectedDesserts, item])
    }
  }

  const addCustomStarter = () => {
    if (customStarter.name.trim()) {
      const newItem: MenuItem = {
        id: `custom-${Date.now()}`, // Temporary ID for custom items
        name: customStarter.name,
        description: customStarter.description,
        allergens: customStarter.allergens.split(',').map(a => a.trim()).filter(a => a)
      }
      setSelectedStarters([...selectedStarters, newItem])
      setCustomStarter({ name: '', description: '', allergens: '' })
    }
  }

  const addCustomMainCourse = () => {
    if (customMainCourse.name.trim()) {
      const newItem: MenuItem = {
        id: `custom-${Date.now()}`, // Temporary ID for custom items
        name: customMainCourse.name,
        description: customMainCourse.description,
        allergens: customMainCourse.allergens.split(',').map(a => a.trim()).filter(a => a)
      }
      setSelectedMainCourses([...selectedMainCourses, newItem])
      setCustomMainCourse({ name: '', description: '', allergens: '' })
    }
  }

  const addCustomDessert = () => {
    if (customDessert.name.trim()) {
      const newItem: MenuItem = {
        id: `custom-${Date.now()}`, // Temporary ID for custom items
        name: customDessert.name,
        description: customDessert.description,
        allergens: customDessert.allergens.split(',').map(a => a.trim()).filter(a => a)
      }
      setSelectedDesserts([...selectedDesserts, newItem])
      setCustomDessert({ name: '', description: '', allergens: '' })
    }
  }

  const removeStarter = (index: number) => {
    setSelectedStarters(selectedStarters.filter((_, i) => i !== index))
  }

  const removeMainCourse = (index: number) => {
    setSelectedMainCourses(selectedMainCourses.filter((_, i) => i !== index))
  }

  const removeDessert = (index: number) => {
    setSelectedDesserts(selectedDesserts.filter((_, i) => i !== index))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    const eventConfig = getEventTypeConfig()
    // Menu options are only mandatory when meal ordering is switched on. Event
    // types that default to meal ordering (e.g. Christmas Dinner) can still be
    // created as a "coming soon" announcement with the menu added later.
    const menuRequired = formData.mealOrderingEnabled
    const startersRequired = menuRequired && eventConfig.requiresStarters

    if (startersRequired && selectedStarters.length === 0) {
      setError('Please add at least one starter option for this event')
      setLoading(false)
      return
    }

    if (menuRequired && selectedMainCourses.length === 0) {
      setError('Please add at least one main course option for meal ordering')
      setLoading(false)
      return
    }

    if (menuRequired && selectedDesserts.length === 0) {
      setError('Please add at least one dessert option for meal ordering')
      setLoading(false)
      return
    }

    // Warn admin if prices are zero/empty for non-draft outings.
    // Captain's Pick: an EMPTY price means TBC (allowed until the team is
    // announced), so only warn there when an explicit 0 was entered.
    const priceTbc = formData.eventType === 'captains_pick' && formData.memberPrice === ''
    const memberPriceNum = formData.memberPrice ? parseFloat(formData.memberPrice) : 0
    const guestPriceNum = formData.guestPrice ? parseFloat(formData.guestPrice) : 0
    if (formData.status !== 'draft' && !priceTbc && (memberPriceNum === 0 || (formData.guestsEnabled && guestPriceNum === 0))) {
      const zeroParts = []
      if (memberPriceNum === 0) zeroParts.push('Member price is £0')
      if (formData.guestsEnabled && guestPriceNum === 0) zeroParts.push('Guest price is £0')
      if (!confirm(`${zeroParts.join(' and ')}. Members will be able to book for free. Continue?`)) {
        setLoading(false)
        return
      }
    }

    try {
      const response = await fetch('/api/admin/outings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...formData,
          status: formData.status,
          capacity: parseInt(formData.capacity),
          memberPrice: formData.memberPrice ? parseFloat(formData.memberPrice) : null,
          guestPrice: !formData.guestsEnabled ? null : (formData.guestPrice ? parseFloat(formData.guestPrice) : null),
          maxGuests: getEventTypeConfig().maxGuests,
          guestsEnabled: formData.guestsEnabled,
          guestLabel: getEventTypeConfig().guestLabel,
          date: new Date(formData.date).toISOString(),
          registrationDeadline: formData.registrationDeadline ? new Date(formData.registrationDeadline + 'T23:59:59').toISOString() : undefined,
          mealOrderingEnabled: formData.mealOrderingEnabled,
          dressCode: formData.dressCode === DRESS_CODE_NONE ? null : formData.dressCode,
          mealOrderingDeadline: formData.mealOrderingDeadline ? new Date(formData.mealOrderingDeadline).toISOString() : undefined,
          starterOptions: menuRequired ? selectedStarters : [],
          mainCourseOptions: menuRequired ? selectedMainCourses : [],
          dessertOptions: menuRequired ? selectedDesserts : []
        }),
      })

      if (response.ok) {
        window.location.href = '/admin/dashboard'
      } else {
        const errorData = await response.json()
        setError(errorData.error || 'Failed to create outing')
      }
    } catch (error) {
      setError('An error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">
      {/* Header */}
      <div className="app-header bg-gradient-to-r from-green-800 via-green-700 to-emerald-800 shadow-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-3">
              <Link href="/admin/dashboard">
                <Button variant="ghost" size="icon" className="text-white hover:bg-green-700 w-9 h-9">
                  <Home className="w-5 h-5" />
                </Button>
              </Link>
              <div>
                <h1 className="text-lg sm:text-2xl font-bold text-white">Create {getEventTypeConfig().title}</h1>
                <p className="text-green-100 text-xs sm:text-sm hidden sm:block">{getEventTypeConfig().description}</p>
              </div>
            </div>
            <ClientUserMenu variant="header" />
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Basic Outing Details */}
          <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm">
            <CardHeader className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-t-lg">
              <CardTitle>Event Details</CardTitle>
              <CardDescription className="text-blue-100">
                Fill in the details for the new {getEventTypeConfig().title.toLowerCase()}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-8">
              <div className="space-y-6">
                {/* Event Type and Status */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <Label htmlFor="eventType">Event Type *</Label>
                    <Select value={formData.eventType} onValueChange={(value) => handleSelectChange('eventType', value)}>
                      <SelectTrigger className="mt-1">
                        <SelectValue placeholder="Select event type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="golf_outing">Golf Outing</SelectItem>
                        <SelectItem value="agm">AGM (Annual General Meeting)</SelectItem>
                        <SelectItem value="christmas_dinner">Christmas Dinner</SelectItem>
                        <SelectItem value="captains_pick">Captain&apos;s Pick (Team Selection)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="status">Booking Status *</Label>
                    <Select value={formData.status} onValueChange={(value) => handleSelectChange('status', value)}>
                      <SelectTrigger className="mt-1">
                        <SelectValue placeholder="Select status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="draft">Draft (Coming Soon)</SelectItem>
                        <SelectItem value="open">Open (Accepting Bookings)</SelectItem>
                        <SelectItem value="closed">Closed (Registration Ended)</SelectItem>
                        <SelectItem value="cancelled">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-sm text-gray-500 mt-1">
                      {formData.status === 'draft' && "Event visible but bookings disabled. Use for TBC events."}
                      {formData.status === 'open' && (formData.eventType === 'captains_pick' ? "Members can register their interest." : "Members can book this event.")}
                      {formData.status === 'closed' && "No new bookings allowed."}
                      {formData.status === 'cancelled' && "Event cancelled and hidden from members."}
                    </p>
                  </div>
                </div>

                {/* Basic Information */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="md:col-span-2">
                    <Label htmlFor="name">Event Name *</Label>
                    <Input
                      id="name"
                      name="name"
                      placeholder={formData.eventType === 'agm' ? "e.g., Annual General Meeting 2025" : formData.eventType === 'christmas_dinner' ? "e.g., Christmas Dinner 2024" : "e.g., Loch Lomond Golf Club"}
                      value={formData.name}
                      onChange={handleInputChange}
                      required
                      className="mt-1"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      name="description"
                      value={formData.description}
                      onChange={handleInputChange}
                      placeholder="Brief description of the outing..."
                      rows={3}
                      className="mt-1"
                    />
                  </div>

                  <div>
                    <Label htmlFor="venue">Venue *</Label>
                    <div className="relative mt-1">
                      <MapPin className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                      <Input
                        id="venue"
                        name="venue"
                        value={formData.venue}
                        onChange={handleInputChange}
                        placeholder={
                          formData.eventType === 'agm' 
                            ? "Meeting venue name and location" 
                            : formData.eventType === 'christmas_dinner'
                            ? "Restaurant or hotel name and location"
                            : "Golf course name and location"
                        }
                        required
                        className="pl-10"
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="capacity">Capacity *</Label>
                    <div className="relative mt-1">
                      <Users className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                      <Input
                        id="capacity"
                        name="capacity"
                        type="number"
                        value={formData.capacity}
                        onChange={handleInputChange}
                        placeholder={
                          formData.eventType === 'agm' 
                            ? "Maximum number of attendees" 
                            : formData.eventType === 'christmas_dinner'
                            ? "Maximum number of diners"
                            : "Maximum number of players"
                        }
                        required
                        min="1"
                        className="pl-10"
                      />
                    </div>
                  </div>
                </div>

                {/* Date and Time */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="min-w-0 overflow-hidden">
                    <Label htmlFor="date">
                      {formData.eventType === 'agm' ? 'Meeting Date' : formData.eventType === 'christmas_dinner' ? 'Dinner Date' : 'Outing Date'} *
                    </Label>
                    <Input
                      id="date"
                      name="date"
                      type="date"
                      value={formData.date}
                      onChange={handleInputChange}
                      required
                      className="mt-1 w-full max-w-full"
                      style={{ fontSize: '16px' }}
                    />
                  </div>

                  <div>
                    <Label htmlFor="time">{formData.eventType === 'golf_outing' || formData.eventType === 'captains_pick' ? 'Meet Time' : 'Event Time'} {formData.status !== 'draft' && '*'}</Label>
                    <Input
                      id="time"
                      name="time"
                      type="text"
                      value={formData.time}
                      onChange={handleInputChange}
                      placeholder="e.g. 10:00"
                      required={formData.status !== 'draft'}
                      className="mt-1"
                    />
                    {formData.status === 'draft' && (
                      <p className="text-sm text-gray-500 mt-1">Leave empty if time not yet confirmed</p>
                    )}
                  </div>
                </div>

                {/* Guest Bookings Configuration - hidden for Captain's Pick (members only) */}
                {formData.eventType === 'captains_pick' ? (
                <div className="flex items-center justify-between p-4 bg-amber-50 border border-amber-200 rounded-lg">
                  <div>
                    <p className="font-medium text-amber-800">Members only</p>
                    <p className="text-sm text-gray-600">
                      Members register interest, then the captain picks the team. No guest bookings.
                    </p>
                  </div>
                  <Users className="w-5 h-5 text-amber-400" />
                </div>
                ) : (
                <div className="flex items-center justify-between p-4 bg-purple-50 border border-purple-200 rounded-lg">
                  <div className="flex items-center space-x-3">
                    <input
                      type="checkbox"
                      id="guestsEnabled"
                      checked={formData.guestsEnabled}
                      onChange={(e) => handleCheckboxChange('guestsEnabled', e.target.checked)}
                      className="w-4 h-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded"
                    />
                    <div>
                      <Label htmlFor="guestsEnabled" className="font-medium text-purple-800">
                        Allow guest bookings
                      </Label>
                      <p className="text-sm text-gray-600">
                        {formData.guestsEnabled
                          ? `Members can bring up to ${getEventTypeConfig().maxGuests} guests`
                          : 'Members-only booking (can enable later)'}
                      </p>
                    </div>
                  </div>
                  <Users className="w-5 h-5 text-purple-400" />
                </div>
                )}

                {/* Dress code for the meal after */}
                <div>
                  <Label htmlFor="dressCode" className="flex items-center">
                    <Shirt className="w-4 h-4 mr-1.5 text-gray-500" />
                    Dress code {formData.eventType === 'golf_outing' || formData.eventType === 'captains_pick' ? '(meal after golf)' : ''}
                  </Label>
                  <Select value={formData.dressCode} onValueChange={(value) => handleSelectChange('dressCode', value)}>
                    <SelectTrigger id="dressCode" className="mt-1">
                      <SelectValue placeholder="Not specified" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={DRESS_CODE_NONE}>Not specified</SelectItem>
                      {DRESS_CODE_OPTIONS.map(option => (
                        <SelectItem key={option} value={option}>{option}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-gray-500 mt-1">Shown to members on their booking. Leave as Not specified to hide it.</p>
                </div>

                {/* Handicap cuts (golf events only) */}
                {(formData.eventType === 'golf_outing' || formData.eventType === 'captains_pick') && (
                <div className="flex items-center justify-between p-4 bg-amber-50 border border-amber-200 rounded-lg">
                  <div className="flex items-center space-x-3">
                    <input
                      type="checkbox"
                      id="applyHandicapCuts"
                      checked={formData.applyHandicapCuts}
                      onChange={(e) => handleCheckboxChange('applyHandicapCuts', e.target.checked)}
                      className="w-4 h-4 text-amber-600 focus:ring-amber-500 border-gray-300 rounded"
                    />
                    <div>
                      <Label htmlFor="applyHandicapCuts" className="font-medium text-amber-800">
                        Apply handicap cuts
                      </Label>
                      <p className="text-sm text-gray-600">
                        {formData.applyHandicapCuts
                          ? 'Members play off their cut-adjusted handicap (normal society outing)'
                          : 'Cuts ignored - members play off their full handicap (inter-society match)'}
                      </p>
                    </div>
                  </div>
                </div>
                )}

                {/* Pricing */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <Label htmlFor="memberPrice">Member Price (£) {formData.status !== 'draft' && formData.eventType !== 'captains_pick' && '*'}</Label>
                    <div className="relative mt-1">
                      <PoundSterling className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                      <Input
                        id="memberPrice"
                        name="memberPrice"
                        type="number"
                        step="0.01"
                        value={formData.memberPrice}
                        onChange={handleInputChange}
                        placeholder={formData.status === 'draft' || formData.eventType === 'captains_pick' ? "TBC - leave empty" : "0.00"}
                        required={formData.status !== 'draft' && formData.eventType !== 'captains_pick'}
                        min="0"
                        className="pl-10"
                      />
                    </div>
                    {formData.status === 'draft' ? (
                      <p className="text-sm text-gray-500 mt-1">Leave empty if pricing not yet confirmed</p>
                    ) : formData.eventType === 'captains_pick' ? (
                      <p className="text-sm text-gray-500 mt-1">Optional while gathering interest - must be set before you announce the team</p>
                    ) : null}
                  </div>

                  {formData.guestsEnabled && (
                    <div>
                      <Label htmlFor="guestPrice">{getEventTypeConfig().guestLabel} Price (£) {formData.status !== 'draft' && '*'}</Label>
                      <div className="relative mt-1">
                        <PoundSterling className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                        <Input
                          id="guestPrice"
                          name="guestPrice"
                          type="number"
                          step="0.01"
                          value={formData.guestPrice}
                          onChange={handleInputChange}
                          placeholder={formData.status === 'draft' ? "TBC - leave empty" : "0.00"}
                          required={formData.status !== 'draft'}
                          min="0"
                          className="pl-10"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Registration / Interest Deadline */}
                <div className="min-w-0 overflow-hidden">
                  <Label htmlFor="registrationDeadline">
                    {formData.eventType === 'captains_pick' ? 'Interest Deadline' : 'Registration Deadline'} {formData.status !== 'draft' && '*'}
                  </Label>
                  <Input
                    id="registrationDeadline"
                    name="registrationDeadline"
                    type="date"
                    value={formData.registrationDeadline}
                    onChange={handleInputChange}
                    required={formData.status !== 'draft'}
                    className="mt-1 w-full max-w-full"
                    style={{ fontSize: '16px', boxSizing: 'border-box' }}
                  />
                  <p className="text-sm text-gray-500 mt-1">
                    {formData.status === 'draft'
                      ? "Optional for draft events - set when you open bookings"
                      : formData.eventType === 'captains_pick'
                      ? "Members register interest until this date - after it, you pick the team and announce"
                      : "Members won't be able to book after this date (deadline is at end of day)"}
                  </p>
                </div>

                {/* Meal Ordering Configuration */}
                <Card className="border-orange-200 bg-orange-50/50">
                  <CardHeader>
                    <CardTitle className="flex items-center text-orange-800">
                      <Utensils className="w-5 h-5 mr-2" />
                      Meal Ordering
                    </CardTitle>
                    <CardDescription>
                      Enable meal pre-ordering for events that include dining.
                      {formData.status === 'draft' && ' For draft events, this can be configured later.'}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center space-x-3">
                      <input
                        type="checkbox"
                        id="mealOrderingEnabled"
                        checked={formData.mealOrderingEnabled}
                        onChange={(e) => handleCheckboxChange('mealOrderingEnabled', e.target.checked)}
                        className="w-4 h-4 text-orange-600 focus:ring-orange-500 border-gray-300 rounded"
                      />
                      <Label htmlFor="mealOrderingEnabled" className="font-medium">
                        Enable meal pre-ordering for this event
                      </Label>
                    </div>
                    
                    {formData.mealOrderingEnabled && (
                      <div className="ml-7 space-y-4">
                        <div>
                          <Label htmlFor="mealOrderingDeadline">Meal Selection Deadline (Optional)</Label>
                          <Input
                            id="mealOrderingDeadline"
                            name="mealOrderingDeadline"
                            type="datetime-local"
                            value={formData.mealOrderingDeadline}
                            onChange={handleInputChange}
                            className="mt-1"
                          />
                          <p className="text-sm text-gray-500 mt-1">
                            Members must select their meals before this date and time
                          </p>
                        </div>

                        <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                          <h4 className="font-medium text-blue-800 mb-2">How it works:</h4>
                          <ul className="text-sm text-blue-700 space-y-1">
                            <li>• Members must pre-select their meals when booking</li>
                            <li>• Clear meal requirements for catering preparation</li>
                          </ul>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </CardContent>
          </Card>

          {/* Menu Management - Only when meal ordering is enabled */}
          {formData.mealOrderingEnabled && (
          <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm">
            <CardHeader className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-t-lg">
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle className="flex items-center">
                    <Utensils className="w-5 h-5 mr-2" />
                    Menu Options
                  </CardTitle>
                  <CardDescription className="text-blue-100">
                    Select from common options or add custom menu items
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => router.push('/admin/menu-options')}
                  className="bg-white/20 hover:bg-white/30 text-white border-white/30"
                >
                  <Settings className="w-4 h-4 mr-1" />
                  Manage Options
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-8">
              <div className="space-y-8">
                {/* Starters - Only for Christmas Dinner or when explicitly enabled */}
                {(getEventTypeConfig().requiresStarters || selectedStarters.length > 0) && (
                  <div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-4">
                      Starters {getEventTypeConfig().requiresStarters && '*'}
                    </h3>
                    
                    {/* Common Starters */}
                    <div className="mb-6">
                      <Label className="text-base font-medium">Quick Add - Common Options</Label>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mt-2">
                        {commonStarters.map((item, index) => (
                          <Button
                            key={index}
                            type="button"
                            variant="outline"
                            onClick={() => addCommonStarter(item)}
                            className="h-auto p-3 text-left justify-start hover:bg-orange-50 min-h-[80px]"
                            disabled={selectedStarters.some(starter => starter.name === item.name)}
                          >
                            <Plus className="w-4 h-4 mr-2 flex-shrink-0 mt-1" />
                            <div className="flex-1 min-w-0">
                              <div className="font-medium text-sm leading-tight mb-1 break-words">{item.name}</div>
                              <div className="text-xs text-gray-500 leading-tight break-words line-clamp-2">{item.description}</div>
                            </div>
                          </Button>
                        ))}
                      </div>
                    </div>

                    {/* Custom Starters */}
                    <div className="mb-6">
                      <Label className="text-base font-medium">Add Custom Starter</Label>
                      <div className="space-y-2 mt-2">
                        <Input
                          placeholder="Starter name"
                          value={customStarter.name}
                          onChange={(e) => setCustomStarter({...customStarter, name: e.target.value})}
                        />
                        <Input
                          placeholder="Description"
                          value={customStarter.description}
                          onChange={(e) => setCustomStarter({...customStarter, description: e.target.value})}
                        />
                        <div className="flex space-x-2">
                          <Input
                            placeholder="Allergens (comma separated)"
                            value={customStarter.allergens}
                            onChange={(e) => setCustomStarter({...customStarter, allergens: e.target.value})}
                          />
                          <Button type="button" onClick={addCustomStarter} disabled={!customStarter.name.trim()}>
                            <Plus className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </div>

                    {/* Selected Starters */}
                    {selectedStarters.length > 0 && (
                      <div>
                        <Label className="text-base font-medium">Selected Starters ({selectedStarters.length})</Label>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-2">
                          {selectedStarters.map((item, index) => (
                            <div key={index} className="flex items-center justify-between p-3 bg-orange-50 rounded-lg border border-orange-200">
                              <div className="flex-1 min-w-0">
                                <div className="font-medium text-sm text-gray-900">{item.name}</div>
                                <div className="text-xs text-gray-500 truncate">{item.description}</div>
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => removeStarter(index)}
                                className="text-red-500 hover:text-red-700 hover:bg-red-50 ml-2"
                              >
                                <X className="w-4 h-4" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Main Courses */}
                <div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-4">Main Courses *</h3>
                  
                  {/* Common Main Courses */}
                  <div className="mb-6">
                    <Label className="text-base font-medium">Quick Add - Common Options</Label>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mt-2">
                      {commonMainCourses.map((item, index) => (
                        <Button
                          key={index}
                          type="button"
                          variant="outline"
                          onClick={() => addCommonMainCourse(item)}
                          className="h-auto p-3 text-left justify-start hover:bg-green-50 min-h-[80px]"
                          disabled={selectedMainCourses.some(course => course.name === item.name)}
                        >
                          <Plus className="w-4 h-4 mr-2 flex-shrink-0 mt-1" />
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-sm leading-tight mb-1 break-words">{item.name}</div>
                            <div className="text-xs text-gray-500 leading-tight break-words line-clamp-2">{item.description}</div>
                          </div>
                        </Button>
                      ))}
                    </div>
                  </div>

                  {/* Custom Main Course */}
                  <div className="mb-6 p-4 bg-gray-50 rounded-lg">
                    <Label className="text-base font-medium">Add Custom Main Course</Label>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-2">
                      <Input
                        placeholder="Dish name"
                        value={customMainCourse.name}
                        onChange={(e) => setCustomMainCourse({...customMainCourse, name: e.target.value})}
                      />
                      <Input
                        placeholder="Description"
                        value={customMainCourse.description}
                        onChange={(e) => setCustomMainCourse({...customMainCourse, description: e.target.value})}
                      />
                      <div className="flex gap-2">
                        <Input
                          placeholder="Allergens (comma separated)"
                          value={customMainCourse.allergens}
                          onChange={(e) => setCustomMainCourse({...customMainCourse, allergens: e.target.value})}
                        />
                        <Button type="button" onClick={addCustomMainCourse} disabled={!customMainCourse.name.trim()}>
                          <Plus className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Selected Main Courses */}
                  <div>
                    <Label className="text-base font-medium">Selected Main Courses ({selectedMainCourses.length})</Label>
                    <div className="space-y-2 mt-2">
                      {selectedMainCourses.map((item, index) => (
                        <div key={index} className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                          <div>
                            <div className="font-medium">{item.name}</div>
                            <div className="text-sm text-gray-600">{item.description}</div>
                            {item.allergens.length > 0 && (
                              <div className="text-xs text-orange-600">Allergens: {item.allergens.join(', ')}</div>
                            )}
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeMainCourse(index)}
                            className="text-red-600 hover:bg-red-50"
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                      ))}
                      {selectedMainCourses.length === 0 && (
                        <p className="text-gray-500 italic">No main courses selected yet</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Desserts */}
                <div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-4">Desserts *</h3>
                  
                  {/* Common Desserts */}
                  <div className="mb-6">
                    <Label className="text-base font-medium">Quick Add - Common Options</Label>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mt-2">
                      {commonDesserts.map((item, index) => (
                        <Button
                          key={index}
                          type="button"
                          variant="outline"
                          onClick={() => addCommonDessert(item)}
                          className="h-auto p-3 text-left justify-start hover:bg-purple-50 min-h-[80px]"
                          disabled={selectedDesserts.some(dessert => dessert.name === item.name)}
                        >
                          <Plus className="w-4 h-4 mr-2 flex-shrink-0 mt-1" />
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-sm leading-tight mb-1 break-words">{item.name}</div>
                            <div className="text-xs text-gray-500 leading-tight break-words line-clamp-2">{item.description}</div>
                          </div>
                        </Button>
                      ))}
                    </div>
                  </div>

                  {/* Custom Dessert */}
                  <div className="mb-6 p-4 bg-gray-50 rounded-lg">
                    <Label className="text-base font-medium">Add Custom Dessert</Label>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-2">
                      <Input
                        placeholder="Dessert name"
                        value={customDessert.name}
                        onChange={(e) => setCustomDessert({...customDessert, name: e.target.value})}
                      />
                      <Input
                        placeholder="Description"
                        value={customDessert.description}
                        onChange={(e) => setCustomDessert({...customDessert, description: e.target.value})}
                      />
                      <div className="flex gap-2">
                        <Input
                          placeholder="Allergens (comma separated)"
                          value={customDessert.allergens}
                          onChange={(e) => setCustomDessert({...customDessert, allergens: e.target.value})}
                        />
                        <Button type="button" onClick={addCustomDessert} disabled={!customDessert.name.trim()}>
                          <Plus className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Selected Desserts */}
                  <div>
                    <Label className="text-base font-medium">Selected Desserts ({selectedDesserts.length})</Label>
                    <div className="space-y-2 mt-2">
                      {selectedDesserts.map((item, index) => (
                        <div key={index} className="flex items-center justify-between p-3 bg-purple-50 rounded-lg">
                          <div>
                            <div className="font-medium">{item.name}</div>
                            <div className="text-sm text-gray-600">{item.description}</div>
                            {item.allergens.length > 0 && (
                              <div className="text-xs text-orange-600">Allergens: {item.allergens.join(', ')}</div>
                            )}
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeDessert(index)}
                            className="text-red-600 hover:bg-red-50"
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                      ))}
                      {selectedDesserts.length === 0 && (
                        <p className="text-gray-500 italic">No desserts selected yet</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-md p-4">
              <div className="text-red-800 text-sm">{error}</div>
            </div>
          )}

          {/* Submit Buttons */}
          <div className="flex flex-col sm:flex-row justify-end gap-3 sm:gap-4 pt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700"
            >
              {loading ? 'Creating...' : `Create ${getEventTypeConfig().title}`}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
} 