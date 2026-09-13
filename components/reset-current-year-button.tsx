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
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { RotateCcw, Loader2, CheckCircle } from 'lucide-react'

interface ResetCurrentYearButtonProps {
  currentYear: number
  /** Unfiltered count of role=member accounts - exactly what the API resets. Never pass a search-scoped count. */
  totalMembers: number
}

export function ResetCurrentYearButton({ currentYear, totalMembers }: ResetCurrentYearButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const router = useRouter()

  const handleReset = async () => {
    setIsLoading(true)
    setError('')
    setSuccess(false)

    try {
      const response = await fetch('/api/admin/members/reset-subscriptions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ incrementYear: false }),
      })

      if (response.ok) {
        const data = await response.json()
        setSuccess(true)

        setTimeout(() => {
          setIsOpen(false)
          setSuccess(false)
          router.refresh()
        }, 1500)

        console.log(`Successfully reset ${data.count} members to unpaid for year ${data.newYear}`)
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
                variant="outline"
                className="w-full sm:w-auto bg-gradient-to-r from-amber-500 to-orange-500 border-amber-600 text-white hover:from-amber-600 hover:to-orange-600 shadow-lg hover:shadow-xl transition-all duration-200 font-semibold"
              >
                <RotateCcw className="w-4 h-4 mr-2" />
                <span className="hidden sm:inline">Reset {currentYear}</span>
                <span className="sm:hidden">Reset</span>
              </Button>
            </AlertDialogTrigger>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <p>Reset all {totalMembers} members to unpaid (year stays at {currentYear}). Admins are not affected.</p>
          </TooltipContent>
        </Tooltip>
        <AlertDialogContent className="sm:max-w-[425px]">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center text-xl">
              <RotateCcw className="w-5 h-5 mr-2 text-amber-600" />
              Reset {currentYear} Subscriptions?
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 pt-2 text-sm text-muted-foreground">
                <p className="text-gray-700">
                  This will mark all members as unpaid for {currentYear}. Use this if you need to undo payment mistakes.
                </p>
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Members affected:</span>
                    <span className="font-bold text-amber-700">All {totalMembers}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Year:</span>
                    <span className="font-bold text-gray-700">{currentYear} (unchanged)</span>
                  </div>
                </div>
                <ul className="space-y-1 text-sm text-gray-600">
                  <li className="flex items-start">
                    <span className="text-amber-500 mr-2">•</span>
                    <span>All members marked as <strong>Unpaid</strong></span>
                  </li>
                  <li className="flex items-start">
                    <span className="text-amber-500 mr-2">•</span>
                    <span>Payment dates cleared</span>
                  </li>
                </ul>
                {error && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                    <p className="text-red-700 text-sm font-medium">{error}</p>
                  </div>
                )}
                {success && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-3 flex items-center">
                    <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
                    <p className="text-green-700 text-sm font-medium">Reset completed!</p>
                  </div>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isLoading || success}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                handleReset()
              }}
              disabled={isLoading || success}
              className="bg-amber-600 hover:bg-amber-700 text-white"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Resetting...
                </>
              ) : success ? (
                <>
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Done!
                </>
              ) : (
                <>
                  <RotateCcw className="w-4 h-4 mr-2" />
                  Reset All
                </>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </TooltipProvider>
  )
}
