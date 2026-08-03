'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { useMobileDialog } from '@/hooks/use-mobile-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { MemberSearchSelect } from './member-search-select'
import { Plus, X, UserPlus } from 'lucide-react'

interface Member {
  id: string
  name: string
  email: string
  memberNumber: string
  handicap: number
  phone: string | null
}

interface Guest {
  name: string
  handicap: number
}

interface AdminMemberBookingModalProps {
  outing: any
}

export function AdminMemberBookingModal({ outing }: AdminMemberBookingModalProps) {
  const router = useRouter()
  const [open, setOpen] = useMobileDialog()
  const [loading, setLoading] = useState(false)

  // Form state
  const [selectedMember, setSelectedMember] = useState<Member | null>(null)
  const [memberHandicap, setMemberHandicap] = useState<string>('')
  const [guests, setGuests] = useState<Guest[]>([])
  const [memberStarter, setMemberStarter] = useState('')
  const [memberMainCourse, setMemberMainCourse] = useState('')
  const [memberDessert, setMemberDessert] = useState('')
  const [guestMealChoices, setGuestMealChoices] = useState<any[]>([])
  const [dietaryRequirements, setDietaryRequirements] = useState('')
  const [paymentStatus, setPaymentStatus] = useState('pending')
  const [adminNotes, setAdminNotes] = useState('')

  // Parse menu options
  const menu = outing.menu ? {
    starter: JSON.parse(outing.menu.starterOptions || '[]'),
    mainCourse: JSON.parse(outing.menu.mainCourseOptions || '[]'),
    dessert: JSON.parse(outing.menu.dessertOptions || '[]')
  } : { starter: [], mainCourse: [], dessert: [] }

  const hasStarters = menu.starter.length > 0
  const isGolfOuting = outing.eventType === 'golf_outing' || outing.eventType === 'captains_pick'
  const maxGuestsAllowed = outing.guestsEnabled ? (outing.maxGuests || 5) : 0

  // Update member handicap when member is selected
  useEffect(() => {
    if (selectedMember) {
      setMemberHandicap(selectedMember.handicap.toString())
    }
  }, [selectedMember])

  // Calculate total cost
  const calculateTotalCost = () => {
    const memberCost = outing.memberPrice || 0
    const guestCost = (outing.guestPrice || 0) * guests.length
    return memberCost + guestCost
  }

  const handleAddGuest = () => {
    if (guests.length < maxGuestsAllowed) {
      setGuests([...guests, { name: '', handicap: 28 }])
      setGuestMealChoices([...guestMealChoices, {}])
    }
  }

  const handleRemoveGuest = (index: number) => {
    setGuests(guests.filter((_, i) => i !== index))
    setGuestMealChoices(guestMealChoices.filter((_, i) => i !== index))
  }

  const handleGuestChange = (index: number, field: keyof Guest, value: string | number) => {
    const updatedGuests = [...guests]
    updatedGuests[index] = { ...updatedGuests[index], [field]: value }
    setGuests(updatedGuests)
  }

  const handleGuestMealChange = (index: number, mealType: string, value: string) => {
    const updatedMeals = [...guestMealChoices]
    if (!updatedMeals[index]) {
      updatedMeals[index] = {}
    }
    updatedMeals[index][mealType] = value
    setGuestMealChoices(updatedMeals)
  }

  const validateForm = () => {
    if (!selectedMember) {
      alert('Please select a member')
      return false
    }

    if (isGolfOuting && !memberHandicap) {
      alert('Please enter member handicap for golf outing')
      return false
    }

    for (let i = 0; i < guests.length; i++) {
      if (!guests[i].name.trim()) {
        alert(`Please enter name for guest ${i + 1}`)
        return false
      }
      if (isGolfOuting && !guests[i].handicap) {
        alert(`Please enter handicap for guest ${i + 1}`)
        return false
      }
    }

    // Validate meal selections if meal ordering is enabled
    if (outing.mealOrderingEnabled) {
      if (!memberMainCourse) {
        alert('Please select main course for member')
        return false
      }
      if (!memberDessert) {
        alert('Please select dessert for member')
        return false
      }
      if (hasStarters && !memberStarter) {
        alert('Please select starter for member')
        return false
      }

      for (let i = 0; i < guests.length; i++) {
        if (!guestMealChoices[i]?.mainCourse) {
          alert(`Please select main course for ${guests[i].name}`)
          return false
        }
        if (!guestMealChoices[i]?.dessert) {
          alert(`Please select dessert for ${guests[i].name}`)
          return false
        }
        if (hasStarters && !guestMealChoices[i]?.starter) {
          alert(`Please select starter for ${guests[i].name}`)
          return false
        }
      }
    }

    return true
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateForm()) {
      return
    }

    setLoading(true)

    try {
      const bookingData = {
        userId: selectedMember!.id,
        outingId: outing.id,
        memberHandicap: isGolfOuting ? (parseFloat(memberHandicap) || 0) : null,
        guests: guests.map(g => ({ ...g, handicap: parseFloat(String(g.handicap)) || 28 })),
        memberMeals: outing.mealOrderingEnabled ? {
          starter: memberStarter,
          mainCourse: memberMainCourse,
          dessert: memberDessert
        } : {},
        guestMeals: outing.mealOrderingEnabled ? guestMealChoices : [],
        dietaryRequirements: dietaryRequirements || null,
        totalCost: calculateTotalCost(),
        paymentStatus,
        adminNotes: adminNotes || null
      }

      const response = await fetch('/api/admin/bookings/create-for-member', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(bookingData),
      })

      if (response.ok) {
        setOpen(false)
        // Reset form
        setSelectedMember(null)
        setMemberHandicap('')
        setGuests([])
        setMemberStarter('')
        setMemberMainCourse('')
        setMemberDessert('')
        setGuestMealChoices([])
        setDietaryRequirements('')
        setPaymentStatus('pending')
        setAdminNotes('')
        router.refresh()
      } else {
        const error = await response.json()
        alert(`Booking creation failed: ${error.error || 'Unknown error'}`)
      }
    } catch (error) {
      console.error('Error creating booking:', error)
      alert('An error occurred while creating the booking')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="bg-white/10 border-white/20 text-white hover:bg-white/20"
        >
          <UserPlus className="w-4 h-4 sm:mr-2" />
          <span className="hidden sm:inline ml-2">Book for Member</span>
          <span className="sm:hidden ml-1 text-xs">Book</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-visible flex flex-col">
        <DialogHeader>
          <DialogTitle>Book Member for {outing.name}</DialogTitle>
          <DialogDescription>
            Create a booking on behalf of a member. All fields marked with * are required.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          {/* Member Selection - outside scroll area for dropdown visibility */}
          <div className="relative z-50 mb-6">
            <MemberSearchSelect
              onSelect={setSelectedMember}
              selectedMember={selectedMember}
            />
          </div>

          {/* Scrollable content area */}
          <div className="flex-1 overflow-y-auto space-y-6 pr-2">
          {/* Member Handicap (Golf Outings Only) */}
          {selectedMember && isGolfOuting && (
            <div className="space-y-2">
              <Label htmlFor="memberHandicap">Member Handicap *</Label>
              <Input
                id="memberHandicap"
                type="number"
                min="0"
                max="54"
                step="0.1"
                value={memberHandicap}
                onChange={(e) => setMemberHandicap(e.target.value)}
                required
                style={{ fontSize: '16px' }}
              />
            </div>
          )}

          {/* Guests Section */}
          {selectedMember && maxGuestsAllowed > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Guests (Optional)</Label>
                {guests.length < maxGuestsAllowed && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddGuest}
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Add Guest
                  </Button>
                )}
              </div>

              {guests.map((guest, index) => (
                <div key={index} className="p-4 border rounded-lg space-y-3 bg-gray-50">
                  <div className="flex items-center justify-between">
                    <Label className="font-semibold">Guest {index + 1}</Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveGuest(index)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label htmlFor={`guest-name-${index}`}>Name *</Label>
                      <Input
                        id={`guest-name-${index}`}
                        value={guest.name}
                        onChange={(e) => handleGuestChange(index, 'name', e.target.value)}
                        placeholder="Guest name"
                        required
                        style={{ fontSize: '16px' }}
                      />
                    </div>
                    {isGolfOuting && (
                      <div>
                        <Label htmlFor={`guest-handicap-${index}`}>Handicap *</Label>
                        <Input
                          id={`guest-handicap-${index}`}
                          type="number"
                          min="0"
                          max="54"
                          step="0.1"
                          value={guest.handicap ?? ''}
                          onChange={(e) => handleGuestChange(index, 'handicap', e.target.value)}
                          required
                          style={{ fontSize: '16px' }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Guest Meal Selection */}
                  {outing.mealOrderingEnabled && (
                    <div className="space-y-3 pt-2 border-t">
                      <Label className="text-sm text-gray-600">Meal Selections for {guest.name || `Guest ${index + 1}`}</Label>

                      {hasStarters && (
                        <div>
                          <Label htmlFor={`guest-starter-${index}`}>Starter *</Label>
                          <Select
                            value={guestMealChoices[index]?.starter || ''}
                            onValueChange={(value) => handleGuestMealChange(index, 'starter', value)}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select starter" />
                            </SelectTrigger>
                            <SelectContent>
                              {menu.starter.map((item: any) => (
                                <SelectItem key={item.id} value={item.name}>
                                  {item.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}

                      <div>
                        <Label htmlFor={`guest-main-${index}`}>Main Course *</Label>
                        <Select
                          value={guestMealChoices[index]?.mainCourse || ''}
                          onValueChange={(value) => handleGuestMealChange(index, 'mainCourse', value)}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select main course" />
                          </SelectTrigger>
                          <SelectContent>
                            {menu.mainCourse.map((item: any) => (
                              <SelectItem key={item.id} value={item.name}>
                                {item.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div>
                        <Label htmlFor={`guest-dessert-${index}`}>Dessert *</Label>
                        <Select
                          value={guestMealChoices[index]?.dessert || ''}
                          onValueChange={(value) => handleGuestMealChange(index, 'dessert', value)}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select dessert" />
                          </SelectTrigger>
                          <SelectContent>
                            {menu.dessert.map((item: any) => (
                              <SelectItem key={item.id} value={item.name}>
                                {item.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Member Meal Selection */}
          {selectedMember && outing.mealOrderingEnabled && (
            <div className="space-y-3 p-4 border rounded-lg bg-green-50">
              <Label className="font-semibold">Meal Selections for {selectedMember.name}</Label>

              {hasStarters && (
                <div>
                  <Label htmlFor="member-starter">Starter *</Label>
                  <Select value={memberStarter} onValueChange={setMemberStarter}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select starter" />
                    </SelectTrigger>
                    <SelectContent>
                      {menu.starter.map((item: any) => (
                        <SelectItem key={item.id} value={item.name}>
                          {item.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div>
                <Label htmlFor="member-main">Main Course *</Label>
                <Select value={memberMainCourse} onValueChange={setMemberMainCourse}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select main course" />
                  </SelectTrigger>
                  <SelectContent>
                    {menu.mainCourse.map((item: any) => (
                      <SelectItem key={item.id} value={item.name}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="member-dessert">Dessert *</Label>
                <Select value={memberDessert} onValueChange={setMemberDessert}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select dessert" />
                  </SelectTrigger>
                  <SelectContent>
                    {menu.dessert.map((item: any) => (
                      <SelectItem key={item.id} value={item.name}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {/* Dietary Requirements */}
          {selectedMember && (
            <div className="space-y-2">
              <Label htmlFor="dietary">Dietary Requirements (Optional)</Label>
              <Textarea
                id="dietary"
                value={dietaryRequirements}
                onChange={(e) => setDietaryRequirements(e.target.value)}
                placeholder="Any allergies, dietary restrictions, or special requests..."
                rows={2}
              />
            </div>
          )}

          {/* Payment Status */}
          {selectedMember && (
            <div className="space-y-2">
              <Label htmlFor="payment-status">Payment Status</Label>
              <Select value={paymentStatus} onValueChange={setPaymentStatus}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Admin Notes */}
          {selectedMember && (
            <div className="space-y-2">
              <Label htmlFor="admin-notes">Admin Notes (Optional)</Label>
              <Textarea
                id="admin-notes"
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Internal notes about this booking (only visible to admins)..."
                rows={2}
              />
            </div>
          )}

          {/* Total Cost */}
          {selectedMember && (
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex justify-between items-center">
                <span className="font-semibold">Total Cost:</span>
                <span className="text-xl font-bold text-blue-700">£{calculateTotalCost().toFixed(2)}</span>
              </div>
              <div className="text-sm text-gray-600 mt-1">
                Member: £{outing.memberPrice.toFixed(2)}
                {guests.length > 0 && ` + ${guests.length} guest${guests.length > 1 ? 's' : ''}: £${((outing.guestPrice || 0) * guests.length).toFixed(2)}`}
              </div>
            </div>
          )}
          </div>

          {/* Submit Buttons - outside scroll area */}
          <div className="flex justify-end gap-3 pt-4 border-t mt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading || !selectedMember}
              className="bg-green-600 hover:bg-green-700"
            >
              {loading ? 'Creating Booking...' : 'Create Booking'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
