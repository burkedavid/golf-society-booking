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
import { Edit, Save, X, Utensils, Users, Minus, Plus } from 'lucide-react'

interface BookingEditModalProps {
  booking: any
  outing: any
}

export function BookingEditModal({ booking, outing }: BookingEditModalProps) {
  const router = useRouter()
  const [open, setOpen] = useMobileDialog()
  const [loading, setLoading] = useState(false)
  
  // Parse existing data
  const guests = JSON.parse(booking.guests || '[]')
  const memberMeals = JSON.parse(booking.memberMeals || '{}')
  const guestMeals = JSON.parse(booking.guestMeals || '[]')
  
  // Form state
  const [memberHandicap, setMemberHandicap] = useState(booking.memberHandicap?.toString() || '')
  const [guestData, setGuestData] = useState(guests)
  const [memberStarter, setMemberStarter] = useState(memberMeals.starter || '')
  const [memberMainCourse, setMemberMainCourse] = useState(memberMeals.mainCourse || '')
  const [memberDessert, setMemberDessert] = useState(memberMeals.dessert || '')
  const [guestMealChoices, setGuestMealChoices] = useState(guestMeals)
  const [specialRequests, setSpecialRequests] = useState(memberMeals.specialRequests || '')
  const [paymentStatus, setPaymentStatus] = useState(booking.paymentStatus)
  const [costOverride, setCostOverride] = useState<string>(booking.costOverride?.toString() || '')
  const [expectedGuests, setExpectedGuests] = useState<number>(booking.expectedGuests || 0)

  // Reset form state when modal opens to sync with latest booking data
  useEffect(() => {
    if (open) {
      const latestGuests = JSON.parse(booking.guests || '[]')
      const latestMemberMeals = JSON.parse(booking.memberMeals || '{}')
      const latestGuestMeals = JSON.parse(booking.guestMeals || '[]')

      setMemberHandicap(booking.memberHandicap?.toString() || '')
      setGuestData(latestGuests)
      setMemberStarter(latestMemberMeals.starter || '')
      setMemberMainCourse(latestMemberMeals.mainCourse || '')
      setMemberDessert(latestMemberMeals.dessert || '')
      setGuestMealChoices(latestGuestMeals)
      setSpecialRequests(latestMemberMeals.specialRequests || '')
      setPaymentStatus(booking.paymentStatus)
      setCostOverride(booking.costOverride?.toString() || '')
      setExpectedGuests(booking.expectedGuests || 0)
    }
  }, [open, booking])

  // Parse menu options from the new structure
  const menuOptions = outing.menu ? {
    starter: JSON.parse(outing.menu.starterOptions || '[]').map((item: any) => item.name),
    mainCourse: JSON.parse(outing.menu.mainCourseOptions || '[]').map((item: any) => item.name),
    dessert: JSON.parse(outing.menu.dessertOptions || '[]').map((item: any) => item.name)
  } : { starter: [], mainCourse: [], dessert: [] }

  // Check if menu has starters
  const hasStarters = menuOptions.starter.length > 0

  const handleGuestChange = (index: number, field: string, value: string | number) => {
    const updatedGuests = [...guestData]
    updatedGuests[index] = { ...updatedGuests[index], [field]: value }
    setGuestData(updatedGuests)
  }

  const handleGuestMealChange = (index: number, mealType: string, value: string) => {
    const updatedMeals = [...guestMealChoices]
    if (!updatedMeals[index]) {
      updatedMeals[index] = {}
    }
    updatedMeals[index][mealType] = value
    setGuestMealChoices(updatedMeals)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const response = await fetch(`/api/admin/bookings/${booking.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          memberHandicap: parseFloat(memberHandicap) || 0,
          guests: guestData.map((g: any) => ({ name: g.name, handicap: parseFloat(g.handicap) || 28 })),
          memberMeals: {
            starter: memberStarter,
            mainCourse: memberMainCourse,
            dessert: memberDessert,
            specialRequests
          },
          guestMeals: guestMealChoices,
          expectedGuests,
          paymentStatus,
          costOverride: costOverride ? parseFloat(costOverride) : null
        }),
      })

      if (response.ok) {
        setOpen(false)
        router.refresh()
      } else {
        const error = await response.json()
        alert(`Update failed: ${error.error || 'Unknown error'}`)
      }
    } catch (error) {
      console.error('Error updating booking:', error)
      alert('An error occurred while updating the booking')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="text-blue-600 border-blue-200 hover:bg-blue-50" data-testid="edit-booking-button">
          <Edit className="w-4 h-4 mr-2" />
          Edit
        </Button>
      </DialogTrigger>
      <DialogContent
        className="w-[calc(100vw-16px)] sm:w-[95vw] max-w-5xl max-h-[85vh] overflow-y-auto p-3 sm:p-6 rounded-lg"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center text-base sm:text-lg">
            <Edit className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
            Edit - {booking.user.name}
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm">
            Update booking details and payment status
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
          {/* Member Details */}
          <div className="border rounded-lg p-3 sm:p-6 bg-green-50 border-green-200">
            <h3 className="font-semibold text-green-900 mb-3 sm:mb-4 flex items-center text-sm sm:text-base">
              <Users className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
              Member Details
            </h3>
            <div className={`grid grid-cols-1 ${hasStarters ? 'md:grid-cols-4' : 'md:grid-cols-3'} gap-4`}>
              <div>
                <Label htmlFor="memberHandicap">Member Handicap</Label>
                <Input
                  id="memberHandicap"
                  type="number"
                  min="0"
                  max="54"
                  step="0.1"
                  value={memberHandicap}
                  onChange={(e) => setMemberHandicap(e.target.value)}
                  placeholder="Enter handicap"
                  className="w-full"
                  style={{ fontSize: '16px' }}
                />
              </div>
              {hasStarters && (
                <div>
                  <Label htmlFor="memberStarter">Starter</Label>
                  <Select value={memberStarter} onValueChange={setMemberStarter}>
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Select starter" />
                    </SelectTrigger>
                    <SelectContent>
                      {menuOptions.starter.map((option: string, index: number) => (
                        <SelectItem key={index} value={option}>
                          {option}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div>
                <Label htmlFor="memberMainCourse">Main Course</Label>
                <Select value={memberMainCourse} onValueChange={setMemberMainCourse}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select main course" />
                  </SelectTrigger>
                  <SelectContent>
                    {menuOptions.mainCourse.map((option: string, index: number) => (
                      <SelectItem key={index} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="memberDessert">Dessert</Label>
                <Select value={memberDessert} onValueChange={setMemberDessert}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select dessert" />
                  </SelectTrigger>
                  <SelectContent>
                    {menuOptions.dessert.map((option: string, index: number) => (
                      <SelectItem key={index} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Guest Details */}
          {guestData.length > 0 && (
            <div className="border rounded-lg p-3 sm:p-6 bg-blue-50 border-blue-200">
              <h3 className="font-semibold text-blue-900 mb-3 sm:mb-4 flex items-center text-sm sm:text-base">
                <Users className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
                Guests ({guestData.length})
              </h3>
              <div className="space-y-4 sm:space-y-6">
                {guestData.map((guest: any, index: number) => (
                  <div key={index} className="bg-white rounded-lg p-4 border border-blue-200">
                    <h4 className="font-medium text-blue-900 mb-3">Guest {index + 1}</h4>
                    <div className={`grid grid-cols-1 md:grid-cols-2 ${hasStarters ? 'lg:grid-cols-5' : 'lg:grid-cols-4'} gap-4`}>
                      <div>
                        <Label htmlFor={`guest-name-${index}`}>Guest Name</Label>
                        <Input
                          id={`guest-name-${index}`}
                          value={guest.name || ''}
                          onChange={(e) => handleGuestChange(index, 'name', e.target.value)}
                          required
                          className="mt-1"
                          style={{ fontSize: '16px' }}
                        />
                      </div>
                      <div>
                        <Label htmlFor={`guest-handicap-${index}`}>Handicap</Label>
                        <Input
                          id={`guest-handicap-${index}`}
                          type="number"
                          min="0"
                          max="54"
                          step="0.1"
                          value={guest.handicap ?? ''}
                          onChange={(e) => handleGuestChange(index, 'handicap', e.target.value)}
                          required
                          className="mt-1"
                          style={{ fontSize: '16px' }}
                        />
                      </div>
                      {hasStarters && (
                        <div>
                          <Label htmlFor={`guest-starter-${index}`}>Starter</Label>
                          <Select
                            value={guestMealChoices[index]?.starter || ''}
                            onValueChange={(value) => handleGuestMealChange(index, 'starter', value)}
                          >
                            <SelectTrigger className="mt-1">
                              <SelectValue placeholder="Select starter" />
                            </SelectTrigger>
                            <SelectContent>
                              {menuOptions.starter.map((option: string, optIndex: number) => (
                                <SelectItem key={optIndex} value={option}>
                                  {option}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                      <div>
                        <Label htmlFor={`guest-main-${index}`}>Main Course</Label>
                        <Select
                          value={guestMealChoices[index]?.mainCourse || ''}
                          onValueChange={(value) => handleGuestMealChange(index, 'mainCourse', value)}
                        >
                          <SelectTrigger className="mt-1">
                            <SelectValue placeholder="Select main course" />
                          </SelectTrigger>
                          <SelectContent>
                            {menuOptions.mainCourse.map((option: string, optIndex: number) => (
                              <SelectItem key={optIndex} value={option}>
                                {option}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor={`guest-dessert-${index}`}>Dessert</Label>
                        <Select
                          value={guestMealChoices[index]?.dessert || ''}
                          onValueChange={(value) => handleGuestMealChange(index, 'dessert', value)}
                        >
                          <SelectTrigger className="mt-1">
                            <SelectValue placeholder="Select dessert" />
                          </SelectTrigger>
                          <SelectContent>
                            {menuOptions.dessert.map((option: string, optIndex: number) => (
                              <SelectItem key={optIndex} value={option}>
                                {option}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className={hasStarters ? 'md:col-span-2 lg:col-span-5' : 'md:col-span-2'}>
                        <Label htmlFor={`guest-requests-${index}`}>Special Dietary Requirements</Label>
                        <Textarea
                          id={`guest-requests-${index}`}
                          value={guestMealChoices[index]?.specialRequests || ''}
                          onChange={(e) => handleGuestMealChange(index, 'specialRequests', e.target.value)}
                          placeholder="Any dietary requirements, allergies, or special requests..."
                          className="mt-1"
                          rows={2}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Payment Status Management */}
          <div className="border rounded-lg p-3 sm:p-6 bg-gradient-to-r from-emerald-50 to-green-50 border-emerald-200">
            <h3 className="font-semibold text-emerald-900 text-sm sm:text-base mb-2">Payment</h3>

            {/* Quick action buttons */}
            <div className="flex flex-wrap gap-2 mb-3">
              {paymentStatus === 'pending' && (
                <>
                  <Button
                    type="button"
                    size="sm"
                    className="bg-green-600 hover:bg-green-700 text-white h-9 text-sm px-3"
                    onClick={() => setPaymentStatus('paid')}
                  >
                    ✓ <span className="hidden sm:inline">Mark </span>Paid
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    className="bg-blue-600 hover:bg-blue-700 text-white h-9 text-sm px-3"
                    onClick={() => setPaymentStatus('comp')}
                  >
                    🎁 Comp
                  </Button>
                </>
              )}
              {paymentStatus === 'paid' && (
                <div className="bg-green-100 text-green-800 px-3 py-1.5 rounded-full text-sm font-medium">
                  ✓ Paid
                  {booking.paymentReceivedAt && (
                    <span className="ml-1 text-xs opacity-75">
                      ({new Date(booking.paymentReceivedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })})
                    </span>
                  )}
                </div>
              )}
              {paymentStatus === 'comp' && (
                <div className="bg-blue-100 text-blue-800 px-3 py-1.5 rounded-full text-sm font-medium">
                  🎁 Complimentary
                </div>
              )}
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="paymentStatus" className="text-xs sm:text-sm">Status</Label>
                <Select value={paymentStatus} onValueChange={setPaymentStatus}>
                  <SelectTrigger className="mt-1 h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">💳 Pending</SelectItem>
                    <SelectItem value="paid">✅ Paid</SelectItem>
                    <SelectItem value="comp">🎁 Comp</SelectItem>
                    <SelectItem value="refunded">💸 Refunded</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="costOverride" className="text-xs sm:text-sm">Custom Amount</Label>
                <Input
                  id="costOverride"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder={`£${booking.totalCost.toFixed(2)}`}
                  value={costOverride}
                  onChange={(e) => setCostOverride(e.target.value)}
                  className="mt-1 h-10"
                  style={{ fontSize: '16px' }}
                />
                <p className="text-[10px] sm:text-xs text-gray-500 mt-1">
                  For home club members etc.
                </p>
              </div>
            </div>
          </div>

          {/* Expected Guests (planning) */}
          {(!outing.guestsEnabled || expectedGuests > 0) && (
            <div className="border rounded-lg p-3 sm:p-6 bg-amber-50 border-amber-200">
              <h3 className="font-semibold text-amber-900 mb-2 text-sm sm:text-base">Expected Guests</h3>
              <p className="text-xs text-amber-700 mb-3">
                {outing.guestsEnabled
                  ? 'Member indicated expected guests. Adjust or set to 0 if plans changed.'
                  : 'Guest bookings are disabled. This is the member\'s indicative guest count for capacity planning.'}
              </p>
              <div className="flex items-center gap-3">
                <Label className="text-sm font-medium text-gray-700">Expected guests</Label>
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
            </div>
          )}

          {/* Special Requests */}
          <div>
            <Label htmlFor="specialRequests">Special Requests</Label>
            <Textarea
              id="specialRequests"
              value={specialRequests}
              onChange={(e) => setSpecialRequests(e.target.value)}
              rows={3}
              placeholder="Any dietary requirements or special requests..."
              className="mt-1"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end gap-2 sm:gap-3 pt-3 sm:pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setOpen(false)}
              disabled={loading}
              className="h-9 px-3 text-xs sm:text-sm"
            >
              <X className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={loading}
              className="bg-green-600 hover:bg-green-700 h-9 px-3 text-xs sm:text-sm"
            >
              <Save className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
              {loading ? 'Saving...' : 'Save'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
} 