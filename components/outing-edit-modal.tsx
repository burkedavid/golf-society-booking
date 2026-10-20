'use client'

import { useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { CalendarDays, MapPin, Users, PoundSterling, Clock, Save, X, Utensils, AlertTriangle, Shirt } from 'lucide-react'
import { DRESS_CODE_OPTIONS, DRESS_CODE_NONE } from '@/lib/dress-code'
import { useRouter } from 'next/navigation'

interface OutingEditModalProps {
  isOpen: boolean
  onClose: () => void
  outing: {
    id: string
    name: string
    description: string
    date: string
    time: string
    venue: string
    capacity: number
    memberPrice: number | null
    guestPrice: number | null
    registrationDeadline: string | null
    mealOrderingEnabled?: boolean
    mealOrderingDeadline?: string | null
    eventType?: string
    status?: string
    guestsEnabled?: boolean
    applyHandicapCuts?: boolean
    dressCode?: string | null
  }
  /** Number of existing bookings - used to confirm before cancelling/closing an outing that members have booked */
  bookingCount?: number
}

type ConfirmStatus = 'cancelled' | 'closed'

export function OutingEditModal({ isOpen, onClose, outing, bookingCount = 0 }: OutingEditModalProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [pendingStatusConfirm, setPendingStatusConfirm] = useState<ConfirmStatus | null>(null)
  const [formData, setFormData] = useState({
    name: outing.name,
    description: outing.description || '',
    status: outing.status || 'draft',
    date: new Date(outing.date).toISOString().split('T')[0],
    time: outing.time || '',
    venue: outing.venue || '',
    capacity: outing.capacity.toString(),
    memberPrice: outing.memberPrice?.toString() || '',
    guestPrice: outing.guestPrice?.toString() || '',
    registrationDeadline: outing.registrationDeadline ? new Date(outing.registrationDeadline).toISOString().split('T')[0] : '',
    mealOrderingEnabled: outing.mealOrderingEnabled || false,
    mealOrderingDeadline: outing.mealOrderingDeadline ? new Date(outing.mealOrderingDeadline).toISOString().split('T')[0] : '',
    guestsEnabled: outing.guestsEnabled !== false,  // Default to true if not set
    applyHandicapCuts: outing.applyHandicapCuts !== false,  // Default to true if not set
    dressCode: outing.dressCode || DRESS_CODE_NONE
  })

  const originalStatus = outing.status || 'draft'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Cancelling or closing an outing that members have already booked needs an explicit confirmation
    const movingToRestrictive =
      (formData.status === 'cancelled' || formData.status === 'closed') && formData.status !== originalStatus
    if (movingToRestrictive && bookingCount > 0) {
      setPendingStatusConfirm(formData.status as ConfirmStatus)
      return
    }

    await saveOuting()
  }

  const handleConfirmStatusChange = async () => {
    setPendingStatusConfirm(null)
    await saveOuting()
  }

  const saveOuting = async () => {
    setLoading(true)
    setError('')

    try {
      const response = await fetch(`/api/admin/outings/${outing.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: formData.name,
          description: formData.description,
          status: formData.status,
          date: new Date(formData.date).toISOString(),
          time: formData.time,
          venue: formData.venue,
          capacity: parseInt(formData.capacity),
          memberPrice: formData.memberPrice ? parseFloat(formData.memberPrice) : null,
          guestPrice: formData.guestPrice ? parseFloat(formData.guestPrice) : null,
          registrationDeadline: formData.registrationDeadline ? new Date(formData.registrationDeadline + 'T23:59:59').toISOString() : null,
          mealOrderingEnabled: formData.mealOrderingEnabled,
          mealOrderingDeadline: formData.mealOrderingDeadline ? new Date(formData.mealOrderingDeadline + 'T23:59:59').toISOString() : null,
          guestsEnabled: formData.guestsEnabled,
          applyHandicapCuts: formData.applyHandicapCuts,
          dressCode: formData.dressCode === DRESS_CODE_NONE ? null : formData.dressCode
        }),
      })

      if (response.ok) {
        router.refresh()
        onClose()
      } else {
        let message = 'Failed to update outing'
        try {
          const errorData = await response.json()
          if (errorData?.error) message = errorData.error
        } catch {
          // non-JSON error body - keep the generic message
        }
        setError(message)
      }
    } catch (error) {
      console.error('Error updating outing:', error)
      setError('An error occurred while saving. Please check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center text-xl">
            <CalendarDays className="w-5 h-5 mr-2 text-green-600" />
            Edit Outing Details
          </DialogTitle>
          <DialogDescription>
            Update the outing information. Changes will be reflected immediately.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Status */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <Label htmlFor="status" className="text-sm font-medium text-gray-700">
              Booking Status
            </Label>
            <Select value={formData.status} onValueChange={(value) => handleChange('status', value)}>
              <SelectTrigger className="mt-1 bg-white">
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="draft">Draft (Coming Soon)</SelectItem>
                <SelectItem value="open">Open (Accepting Bookings)</SelectItem>
                <SelectItem value="closed">Closed (Registration Ended)</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-gray-600 mt-1">
              {formData.status === 'draft' && "Event visible but bookings disabled. Use for TBC events."}
              {formData.status === 'open' && "Members can book this event."}
              {formData.status === 'closed' && "No new bookings allowed."}
              {formData.status === 'cancelled' && "Event cancelled and hidden from members."}
            </p>
          </div>

          {/* Basic Information */}
          <div className="grid grid-cols-1 gap-4">
            <div>
              <Label htmlFor="name" className="text-sm font-medium text-gray-700">
                Outing Name
              </Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => handleChange('name', e.target.value)}
                className="mt-1"
                required
              />
            </div>

            <div>
              <Label htmlFor="description" className="text-sm font-medium text-gray-700">
                Description
              </Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => handleChange('description', e.target.value)}
                className="mt-1"
                rows={3}
              />
            </div>
          </div>

          {/* Date and Time */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="date" className="text-sm font-medium text-gray-700 flex items-center">
                <CalendarDays className="w-4 h-4 mr-1" />
                Date
              </Label>
              <Input
                id="date"
                type="date"
                value={formData.date}
                onChange={(e) => handleChange('date', e.target.value)}
                className="mt-1"
                style={{ fontSize: '16px' }}
                required
              />
            </div>

            <div>
              <Label htmlFor="time" className="text-sm font-medium text-gray-700 flex items-center">
                <Clock className="w-4 h-4 mr-1" />
                {outing.eventType === 'golf_outing' || outing.eventType === 'captains_pick' ? 'Meet Time' : 'Event Time'}
              </Label>
              <Input
                id="time"
                value={formData.time}
                onChange={(e) => handleChange('time', e.target.value)}
                className="mt-1"
                placeholder={formData.status === 'draft' ? "TBC" : "e.g., 10:00 AM"}
                required={formData.status !== 'draft'}
              />
            </div>
          </div>

          {/* Venue and Capacity */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="venue" className="text-sm font-medium text-gray-700 flex items-center">
                <MapPin className="w-4 h-4 mr-1" />
                Venue
              </Label>
              <Input
                id="venue"
                value={formData.venue}
                onChange={(e) => handleChange('venue', e.target.value)}
                className="mt-1"
                placeholder={formData.status === 'draft' ? "TBC" : ""}
                required={formData.status !== 'draft'}
              />
            </div>

            <div>
              <Label htmlFor="dressCode" className="text-sm font-medium text-gray-700 flex items-center">
                <Shirt className="w-4 h-4 mr-1" />
                Dress code
              </Label>
              <Select value={formData.dressCode} onValueChange={(value) => setFormData(prev => ({ ...prev, dressCode: value }))}>
                <SelectTrigger id="dressCode" className="mt-1 bg-white">
                  <SelectValue placeholder="Not specified" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={DRESS_CODE_NONE}>Not specified</SelectItem>
                  {DRESS_CODE_OPTIONS.map(option => (
                    <SelectItem key={option} value={option}>{option}</SelectItem>
                  ))}
                  {/* Keep a value set earlier that is no longer in the list */}
                  {formData.dressCode !== DRESS_CODE_NONE && !(DRESS_CODE_OPTIONS as readonly string[]).includes(formData.dressCode) && (
                    <SelectItem value={formData.dressCode}>{formData.dressCode}</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="capacity" className="text-sm font-medium text-gray-700 flex items-center">
                <Users className="w-4 h-4 mr-1" />
                Capacity
              </Label>
              <Input
                id="capacity"
                type="number"
                value={formData.capacity}
                onChange={(e) => handleChange('capacity', e.target.value)}
                className="mt-1"
                min="1"
                required
              />
            </div>
          </div>

          {/* Pricing */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="memberPrice" className="text-sm font-medium text-gray-700 flex items-center">
                <PoundSterling className="w-4 h-4 mr-1" />
                Member Price {formData.status !== 'draft' && outing.eventType !== 'captains_pick' && '*'}
              </Label>
              <Input
                id="memberPrice"
                type="number"
                step="0.01"
                value={formData.memberPrice}
                onChange={(e) => handleChange('memberPrice', e.target.value)}
                placeholder={formData.status === 'draft' || outing.eventType === 'captains_pick' ? "TBC - leave empty" : "0.00"}
                className="mt-1"
                min="0"
                required={formData.status !== 'draft' && outing.eventType !== 'captains_pick'}
              />
              {formData.status === 'draft' ? (
                <p className="text-xs text-gray-500 mt-1">Leave empty if pricing TBC</p>
              ) : outing.eventType === 'captains_pick' ? (
                <p className="text-xs text-gray-500 mt-1">Must be set before announcing the team</p>
              ) : null}
            </div>

            <div>
              <Label htmlFor="guestPrice" className="text-sm font-medium text-gray-700 flex items-center">
                <PoundSterling className="w-4 h-4 mr-1" />
                Guest Price {formData.status !== 'draft' && formData.guestsEnabled && '*'}
              </Label>
              <Input
                id="guestPrice"
                type="number"
                step="0.01"
                value={formData.guestPrice}
                onChange={(e) => handleChange('guestPrice', e.target.value)}
                placeholder={formData.status === 'draft' || !formData.guestsEnabled ? "TBC - leave empty" : "0.00"}
                className="mt-1"
                min="0"
                required={formData.status !== 'draft' && formData.guestsEnabled}
                disabled={!formData.guestsEnabled}
              />
              {!formData.guestsEnabled && (
                <p className="text-xs text-gray-500 mt-1">Not required when guest bookings disabled</p>
              )}
            </div>
          </div>

          {/* Deadlines */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="registrationDeadline" className="text-sm font-medium text-gray-700">
                {outing.eventType === 'captains_pick' ? 'Interest Deadline' : 'Registration Deadline'} {formData.status !== 'draft' && '*'}
              </Label>
              <Input
                id="registrationDeadline"
                type="date"
                value={formData.registrationDeadline}
                onChange={(e) => handleChange('registrationDeadline', e.target.value)}
                className="mt-1"
                style={{ fontSize: '16px' }}
                required={formData.status !== 'draft'}
              />
              {formData.status === 'draft' && (
                <p className="text-xs text-gray-500 mt-1">Leave empty if deadline TBC</p>
              )}
            </div>

            <div>
              <Label htmlFor="mealOrderingDeadline" className="text-sm font-medium text-gray-700 flex items-center">
                <Utensils className="w-4 h-4 mr-1" />
                Meal Ordering Deadline
              </Label>
              <Input
                id="mealOrderingDeadline"
                type="date"
                value={formData.mealOrderingDeadline}
                onChange={(e) => handleChange('mealOrderingDeadline', e.target.value)}
                className="mt-1"
                style={{ fontSize: '16px' }}
                disabled={!formData.mealOrderingEnabled}
              />
              <p className="text-xs text-gray-500 mt-1">
                {formData.mealOrderingEnabled ? 'Optional - defaults to registration deadline' : 'Enable meal ordering to set deadline'}
              </p>
            </div>
          </div>

          {/* Guest Bookings Toggle */}
          <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
            <div className="flex items-center space-x-3">
              <input
                id="guestsEnabled"
                type="checkbox"
                checked={formData.guestsEnabled}
                onChange={(e) => setFormData(prev => ({ ...prev, guestsEnabled: e.target.checked }))}
                className="w-4 h-4 text-purple-600 rounded focus:ring-purple-500"
              />
              <Label htmlFor="guestsEnabled" className="text-sm font-medium text-gray-900 cursor-pointer flex items-center">
                <Users className="w-4 h-4 mr-2 text-purple-600" />
                Allow guest bookings
              </Label>
            </div>
            <p className="text-xs text-gray-600 mt-2 ml-7">
              {formData.guestsEnabled
                ? 'Members can bring guests to this event.'
                : 'Members can only book for themselves. Enable later to allow guest additions.'}
            </p>
          </div>

          {/* Handicap cuts toggle (golf events) */}
          {(outing.eventType === undefined || outing.eventType === 'golf_outing' || outing.eventType === 'captains_pick') && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
            <div className="flex items-center space-x-3">
              <input
                id="applyHandicapCuts"
                type="checkbox"
                checked={formData.applyHandicapCuts}
                onChange={(e) => setFormData(prev => ({ ...prev, applyHandicapCuts: e.target.checked }))}
                className="w-4 h-4 text-amber-600 rounded focus:ring-amber-500"
              />
              <Label htmlFor="applyHandicapCuts" className="text-sm font-medium text-gray-900 cursor-pointer flex items-center">
                Apply handicap cuts to this outing
              </Label>
            </div>
            <p className="text-xs text-gray-600 mt-2 ml-7">
              {formData.applyHandicapCuts
                ? 'Members play off their cut-adjusted handicap.'
                : 'Inter-society match: cuts are ignored and members play off their full handicap.'}
            </p>
          </div>
          )}

          {/* Meal Ordering Toggle */}
          <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
            <div className="flex items-center space-x-3">
              <input
                id="mealOrderingEnabled"
                type="checkbox"
                checked={formData.mealOrderingEnabled}
                onChange={(e) => setFormData(prev => ({ ...prev, mealOrderingEnabled: e.target.checked }))}
                className="w-4 h-4 text-green-600 rounded focus:ring-green-500"
              />
              <Label htmlFor="mealOrderingEnabled" className="text-sm font-medium text-gray-900 cursor-pointer flex items-center">
                <Utensils className="w-4 h-4 mr-2 text-orange-600" />
                Enable meal pre-ordering for this event
              </Label>
            </div>
            <p className="text-xs text-gray-600 mt-2 ml-7">
              When enabled, members must select meals during booking.
              {formData.status === 'draft' && ' For draft events, this can be configured later.'}
            </p>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-md p-4" role="alert">
              <div className="text-red-800 text-sm">{error}</div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex justify-end space-x-3 pt-6 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={loading}
            >
              <X className="w-4 h-4 mr-2" />
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="bg-green-600 hover:bg-green-700"
              data-testid="save-outing-button"
            >
              <Save className="w-4 h-4 mr-2" />
              {loading ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </DialogContent>

      {/* Confirm cancelling/closing an outing that already has bookings */}
      <AlertDialog
        open={pendingStatusConfirm !== null}
        onOpenChange={(open) => { if (!open) setPendingStatusConfirm(null) }}
      >
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center text-red-700">
              <AlertTriangle className="w-5 h-5 mr-2 flex-shrink-0" />
              {pendingStatusConfirm === 'cancelled' ? 'Cancel this outing?' : 'Close bookings for this outing?'}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-left">
              <span className="block mb-2">
                <strong>{bookingCount}</strong> {bookingCount === 1 ? 'member has a booking' : 'members have bookings'} for{' '}
                <strong>{outing.name}</strong>.
              </span>
              <span className="block">
                {pendingStatusConfirm === 'cancelled'
                  ? 'Cancelling hides the event from them. No email is sent automatically.'
                  : 'Closing stops any new bookings. Existing bookings are kept. No email is sent automatically.'}
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <AlertDialogCancel className="w-full sm:w-auto min-h-[44px] sm:min-h-0 mt-0">Keep as is</AlertDialogCancel>
            <Button
              type="button"
              onClick={handleConfirmStatusChange}
              className="bg-red-600 hover:bg-red-700 text-white w-full sm:w-auto min-h-[44px] sm:min-h-0"
              data-testid="confirm-status-change-button"
            >
              {pendingStatusConfirm === 'cancelled' ? 'Yes, cancel outing' : 'Yes, close bookings'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  )
} 