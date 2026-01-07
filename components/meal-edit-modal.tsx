'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Utensils, Save, X } from 'lucide-react'

interface MealEditModalProps {
  booking: any
  outing: any
}

export function MealEditModal({ booking, outing }: MealEditModalProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  // Parse existing data
  const guests = JSON.parse(booking.guests || '[]')
  const memberMeals = JSON.parse(booking.memberMeals || '{}')
  const guestMeals = JSON.parse(booking.guestMeals || '[]')

  // Form state - meals only
  const [memberStarter, setMemberStarter] = useState(memberMeals.starter || '')
  const [memberMainCourse, setMemberMainCourse] = useState(memberMeals.mainCourse || '')
  const [memberDessert, setMemberDessert] = useState(memberMeals.dessert || '')
  const [memberSpecialRequests, setMemberSpecialRequests] = useState(memberMeals.specialRequests || '')
  const [guestMealChoices, setGuestMealChoices] = useState(guestMeals)

  // Parse menu options
  const menuOptions = outing.menu ? {
    starter: JSON.parse(outing.menu.starterOptions || '[]').map((item: any) => item.name),
    mainCourse: JSON.parse(outing.menu.mainCourseOptions || '[]').map((item: any) => item.name),
    dessert: JSON.parse(outing.menu.dessertOptions || '[]').map((item: any) => item.name)
  } : { starter: [], mainCourse: [], dessert: [] }

  const hasStarters = menuOptions.starter.length > 0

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
      // Prepare meal data
      const updatedMemberMeals: any = {
        mainCourse: memberMainCourse,
        dessert: memberDessert,
        specialRequests: memberSpecialRequests
      }

      // Only include starter if the menu has starters
      if (hasStarters) {
        updatedMemberMeals.starter = memberStarter
      }

      // Prepare the full update payload (keeping existing booking data)
      const response = await fetch(`/api/admin/bookings/${booking.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          // Keep existing booking data
          memberHandicap: booking.memberHandicap,
          guests: guests,
          paymentStatus: booking.paymentStatus,
          // Update only meals
          memberMeals: updatedMemberMeals,
          guestMeals: guestMealChoices,
        }),
      })

      if (response.ok) {
        setOpen(false)
        router.refresh()
      } else {
        const error = await response.json()
        alert(`Update failed: ${error.message}`)
      }
    } catch (error) {
      console.error('Error updating meal selections:', error)
      alert('An error occurred while updating meal selections')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="text-orange-600 border-orange-200 hover:bg-orange-50" data-testid="edit-meals-button">
          <Utensils className="w-4 h-4 mr-2" />
          Meals
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            <Utensils className="w-5 h-5 mr-2 text-orange-600" />
            Edit Meal Selections - {booking.user.name}
          </DialogTitle>
          <DialogDescription>
            Update meal choices and dietary requirements for member and guests
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Member Meals */}
          <div className="border rounded-lg p-6 bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
            <h3 className="font-semibold text-green-900 mb-4 flex items-center">
              <Utensils className="w-5 h-5 mr-2" />
              Member Meals - {booking.user.name}
            </h3>
            <div className={`grid grid-cols-1 ${hasStarters ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-4`}>
              {/* Starter - Only show if menu has starters */}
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

              {/* Main Course */}
              <div>
                <Label htmlFor="memberMainCourse">Main Course *</Label>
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

              {/* Dessert */}
              <div>
                <Label htmlFor="memberDessert">Dessert *</Label>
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

            {/* Member Special Requests */}
            <div className="mt-4">
              <Label htmlFor="memberSpecialRequests">Special Dietary Requirements</Label>
              <Textarea
                id="memberSpecialRequests"
                value={memberSpecialRequests}
                onChange={(e) => setMemberSpecialRequests(e.target.value)}
                placeholder="Any allergies, dietary requirements, or special requests..."
                className="mt-1"
                rows={2}
              />
            </div>
          </div>

          {/* Guest Meals - Only show if there are guests */}
          {guests.length > 0 && outing.eventType !== 'agm' && (
            <div className="border rounded-lg p-6 bg-gradient-to-br from-blue-50 to-sky-50 border-blue-200">
              <h3 className="font-semibold text-blue-900 mb-4 flex items-center">
                <Utensils className="w-5 h-5 mr-2" />
                Guest Meals ({guests.length})
              </h3>
              <div className="space-y-6">
                {guests.map((guest: any, index: number) => (
                  <div key={index} className="bg-white rounded-lg p-4 border border-blue-200">
                    <h4 className="font-medium text-blue-900 mb-3">
                      Guest {index + 1}: {guest.name}
                    </h4>
                    <div className={`grid grid-cols-1 ${hasStarters ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-4`}>
                      {/* Guest Starter */}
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

                      {/* Guest Main Course */}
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

                      {/* Guest Dessert */}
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
                    </div>

                    {/* Guest Special Requests */}
                    <div className="mt-4">
                      <Label htmlFor={`guest-requests-${index}`}>Special Dietary Requirements</Label>
                      <Textarea
                        id={`guest-requests-${index}`}
                        value={guestMealChoices[index]?.specialRequests || ''}
                        onChange={(e) => handleGuestMealChange(index, 'specialRequests', e.target.value)}
                        placeholder="Any allergies, dietary requirements, or special requests..."
                        className="mt-1"
                        rows={2}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex justify-end space-x-3 pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={loading}
            >
              <X className="w-4 h-4 mr-2" />
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="bg-orange-600 hover:bg-orange-700 text-white"
            >
              <Save className="w-4 h-4 mr-2" />
              {loading ? 'Saving...' : 'Save Meal Selections'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
