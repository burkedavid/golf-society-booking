'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { CalendarClock, Loader2, AlertTriangle } from 'lucide-react'

interface SubscriptionResetButtonProps {
  currentYear: number
  totalMembers: number
}

export function SubscriptionResetButton({ currentYear, totalMembers }: SubscriptionResetButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()

  const nextYear = currentYear + 1

  const handleReset = async () => {
    setIsLoading(true)
    setError('')

    try {
      const response = await fetch('/api/admin/members/reset-subscriptions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      if (response.ok) {
        const data = await response.json()
        setIsOpen(false)
        router.refresh()

        // Show success message (you could add a toast notification here)
        console.log(`Successfully reset ${data.count} member subscriptions to year ${data.newYear}`)
      } else {
        const errorData = await response.json()
        setError(errorData.error || 'Failed to reset subscriptions')
      }
    } catch (error) {
      console.error('Error resetting subscriptions:', error)
      setError('An error occurred while resetting subscriptions')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogTrigger asChild>
        <Button
          variant="outline"
          className="w-full sm:w-auto bg-gradient-to-r from-blue-600 to-indigo-600 border-blue-700 text-white hover:from-blue-700 hover:to-indigo-700 shadow-lg hover:shadow-xl transition-all duration-200 font-semibold"
          title={`Reset all ${totalMembers} member subscriptions to year ${nextYear}. All members will be marked as unpaid and subscription dates will be cleared.`}
        >
          <CalendarClock className="w-4 h-4 mr-2" />
          <span className="hidden sm:inline">Start New Year ({currentYear} → {nextYear})</span>
          <span className="sm:hidden">New Year</span>
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="sm:max-w-[500px]">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center text-xl">
            <AlertTriangle className="w-5 h-5 mr-2 text-orange-600" />
            Reset All Membership Subscriptions?
          </AlertDialogTitle>
          <AlertDialogDescription className="space-y-3 pt-2">
            <p className="text-gray-700 font-medium">
              This action will reset the subscription year for all members:
            </p>
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Members affected:</span>
                <span className="text-lg font-bold text-orange-700">{totalMembers}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Current year:</span>
                <span className="text-lg font-bold text-gray-700">{currentYear}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">New year:</span>
                <span className="text-lg font-bold text-green-700">{nextYear}</span>
              </div>
            </div>
            <ul className="space-y-1 text-sm text-gray-600">
              <li className="flex items-start">
                <span className="text-orange-500 mr-2">•</span>
                <span>All subscription statuses will be set to <strong>Unpaid</strong></span>
              </li>
              <li className="flex items-start">
                <span className="text-orange-500 mr-2">•</span>
                <span>Subscription year will increment to <strong>{nextYear}</strong></span>
              </li>
              <li className="flex items-start">
                <span className="text-orange-500 mr-2">•</span>
                <span>Payment dates will be cleared</span>
              </li>
            </ul>
            <p className="text-sm text-gray-500 italic">
              This is typically done at the start of each calendar year to reset membership renewals.
            </p>
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                <p className="text-red-700 text-sm font-medium">{error}</p>
              </div>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault()
              handleReset()
            }}
            disabled={isLoading}
            className="bg-orange-600 hover:bg-orange-700 text-white"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Resetting...
              </>
            ) : (
              <>
                <CalendarClock className="w-4 h-4 mr-2" />
                Confirm Reset
              </>
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
