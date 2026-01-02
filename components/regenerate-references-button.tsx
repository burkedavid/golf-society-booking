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
import { RefreshCw, Loader2, CheckCircle } from 'lucide-react'

interface RegenerateReferencesButtonProps {
  currentYear: number
  totalMembers: number
}

export function RegenerateReferencesButton({ currentYear, totalMembers }: RegenerateReferencesButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const router = useRouter()

  const handleRegenerate = async () => {
    setIsLoading(true)
    setError('')
    setSuccess(false)

    try {
      const response = await fetch('/api/admin/members/regenerate-references', {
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
          router.refresh()
        }, 1500)

        console.log(`Successfully regenerated ${data.count} references for year ${data.year}`)
      } else {
        const errorData = await response.json()
        setError(errorData.error || 'Failed to regenerate references')
      }
    } catch (error) {
      console.error('Error regenerating references:', error)
      setError('An error occurred while regenerating references')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <TooltipProvider>
      <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
        <Tooltip>
          <TooltipTrigger asChild>
            <AlertDialogTrigger asChild>
              <Button
                variant="outline"
                className="w-full sm:w-auto border-gray-300 text-gray-700 hover:bg-gray-100 hover:border-gray-400 transition-all duration-200"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                <span className="hidden sm:inline">Reset Current Year ({currentYear})</span>
                <span className="sm:hidden">Reset {currentYear}</span>
              </Button>
            </AlertDialogTrigger>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <p>Reset all {totalMembers} members to unpaid for {currentYear} and regenerate payment references</p>
          </TooltipContent>
        </Tooltip>
      <AlertDialogContent className="sm:max-w-[500px]">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center text-xl">
            <RefreshCw className="w-5 h-5 mr-2 text-amber-600" />
            Reset Current Year ({currentYear})?
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3 pt-2 text-sm text-muted-foreground">
              <p className="text-gray-700 font-medium">
                This will reset all members for the current year:
              </p>
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Members affected:</span>
                  <span className="text-lg font-bold text-amber-700">{totalMembers}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Year:</span>
                  <span className="text-lg font-bold text-gray-700">{currentYear} (unchanged)</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Reference format:</span>
                  <span className="text-sm font-mono font-bold text-amber-700">SUB{String(currentYear).slice(-2)}-SURNAME-001</span>
                </div>
              </div>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-sm text-blue-800">
                  <strong>Example:</strong> John O'Sullivan (IGS005) → <span className="font-mono">SUB{String(currentYear).slice(-2)}-OSULL-005</span>
                </p>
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
                <li className="flex items-start">
                  <span className="text-amber-500 mr-2">•</span>
                  <span>References updated to new readable format</span>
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
                  <p className="text-green-700 text-sm font-medium">Reset completed successfully!</p>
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
              handleRegenerate()
            }}
            disabled={isLoading || success}
            className="bg-amber-600 hover:bg-amber-700 text-white"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Regenerating...
              </>
            ) : success ? (
              <>
                <CheckCircle className="w-4 h-4 mr-2" />
                Done!
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4 mr-2" />
                Regenerate All
              </>
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
      </AlertDialog>
    </TooltipProvider>
  )
}
