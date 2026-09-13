'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { CalendarClock, Loader2, AlertTriangle, CheckCircle } from 'lucide-react'

interface SubscriptionResetButtonProps {
  currentYear: number
  /** Unfiltered count of role=member accounts - exactly what the API resets. Never pass a search-scoped count. */
  totalMembers: number
  'data-testid'?: string
}

export function SubscriptionResetButton({ currentYear, totalMembers, 'data-testid': dataTestId }: SubscriptionResetButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [confirmYear, setConfirmYear] = useState('')
  const router = useRouter()

  const nextYear = currentYear + 1
  const isConfirmed = confirmYear === String(nextYear)

  const handleReset = async () => {
    if (!isConfirmed) return

    setIsLoading(true)
    setError('')
    setSuccess(false)

    try {
      const response = await fetch('/api/admin/members/reset-subscriptions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      if (response.ok) {
        const data = await response.json()
        setSuccess(true)

        // Close dialog after short delay to show success
        setTimeout(() => {
          setIsOpen(false)
          setSuccess(false)
          setConfirmYear('')
          router.refresh()
        }, 1500)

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

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open)
    if (!open) {
      setConfirmYear('')
      setError('')
      setSuccess(false)
    }
  }

  return (
    <TooltipProvider>
      <AlertDialog open={isOpen} onOpenChange={handleOpenChange}>
        <Tooltip>
          <TooltipTrigger asChild>
            <AlertDialogTrigger asChild>
              <Button
                data-testid={dataTestId}
                variant="outline"
                className="w-full sm:w-auto bg-gradient-to-r from-blue-600 to-indigo-600 border-blue-700 text-white hover:from-blue-700 hover:to-indigo-700 shadow-lg hover:shadow-xl transition-all duration-200 font-semibold"
              >
                <CalendarClock className="w-4 h-4 mr-2" />
                <span className="hidden sm:inline">Start {nextYear} Renewals</span>
                <span className="sm:hidden">{nextYear} Renewals</span>
              </Button>
            </AlertDialogTrigger>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <p>Advance membership year to {nextYear} and reset all {totalMembers} members to unpaid. Admins are not affected.</p>
          </TooltipContent>
        </Tooltip>
      <AlertDialogContent className="sm:max-w-[500px]">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center text-xl">
            <AlertTriangle className="w-5 h-5 mr-2 text-red-600" />
            Start New Membership Year?
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-4 pt-2 text-sm text-muted-foreground">
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <p className="text-red-800 font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  This action cannot be undone!
                </p>
                <p className="text-red-700 text-sm mt-1">
                  All payment records for {currentYear} will be cleared.
                </p>
              </div>

              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">Members affected:</span>
                  <span className="text-lg font-bold text-gray-900">All {totalMembers}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">Current year:</span>
                  <span className="text-lg font-bold text-gray-700">{currentYear}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">New year:</span>
                  <span className="text-lg font-bold text-blue-700">{nextYear}</span>
                </div>
              </div>

              <ul className="space-y-1 text-sm text-gray-600">
                <li className="flex items-start">
                  <span className="text-red-500 mr-2">•</span>
                  <span>All members set to <strong>Unpaid</strong></span>
                </li>
                <li className="flex items-start">
                  <span className="text-red-500 mr-2">•</span>
                  <span>Year changes to <strong>{nextYear}</strong></span>
                </li>
                <li className="flex items-start">
                  <span className="text-red-500 mr-2">•</span>
                  <span>Payment dates cleared</span>
                </li>
              </ul>

              <div className="border-t pt-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  To confirm, type the new year: <strong className="text-blue-700">{nextYear}</strong>
                </label>
                <Input
                  type="text"
                  placeholder={`Type ${nextYear} to confirm`}
                  value={confirmYear}
                  onChange={(e) => setConfirmYear(e.target.value)}
                  className={`text-center text-lg font-mono ${
                    isConfirmed
                      ? 'border-green-500 bg-green-50 focus-visible:ring-green-500'
                      : confirmYear.length > 0
                        ? 'border-red-300'
                        : ''
                  }`}
                  disabled={isLoading || success}
                />
                {isConfirmed && (
                  <p className="text-green-600 text-sm mt-1 flex items-center gap-1">
                    <CheckCircle className="w-4 h-4" />
                    Year confirmed - you can now proceed
                  </p>
                )}
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                  <p className="text-red-700 text-sm font-medium">{error}</p>
                </div>
              )}
              {success && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-3 flex items-center">
                  <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
                  <p className="text-green-700 text-sm font-medium">New year started successfully!</p>
                </div>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading || success}>Cancel</AlertDialogCancel>
          <Button
            onClick={handleReset}
            disabled={!isConfirmed || isLoading || success}
            className="bg-red-600 hover:bg-red-700 text-white disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Starting New Year...
              </>
            ) : success ? (
              <>
                <CheckCircle className="w-4 h-4 mr-2" />
                Done!
              </>
            ) : (
              <>
                <CalendarClock className="w-4 h-4 mr-2" />
                Start Year {nextYear}
              </>
            )}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
      </AlertDialog>
    </TooltipProvider>
  )
}
