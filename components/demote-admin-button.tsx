'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { ShieldOff, CheckCircle, AlertTriangle, Loader2 } from 'lucide-react'

interface DemoteAdminButtonProps {
  memberId: string
  memberName: string
}

/**
 * Removes admin privileges from an admin account (role -> member).
 * The API refuses to demote the signed-in admin or the last remaining admin;
 * the button hides itself for the signed-in admin so the trap is never offered.
 */
export function DemoteAdminButton({ memberId, memberName }: DemoteAdminButtonProps) {
  const { data: session } = useSession()
  const [isOpen, setIsOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const router = useRouter()

  // An admin can never demote themselves - don't show the control at all
  if (session?.user?.id === memberId) {
    return null
  }

  const handleDemote = async () => {
    setLoading(true)
    setError('')

    try {
      const response = await fetch(`/api/admin/members/${memberId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'demote-to-member'
        }),
      })

      if (response.ok) {
        setSuccess(true)
        setTimeout(() => {
          router.refresh()
          handleClose()
        }, 1500)
      } else {
        const errorData = await response.json()
        setError(errorData.error || 'Failed to remove admin access')
      }
    } catch (error) {
      setError('An error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    setSuccess(false)
    setError('')
    setIsOpen(false)
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setIsOpen(true)}
        className="text-gray-600 border-gray-300 hover:bg-gray-100 w-8 h-8 p-0"
        title="Remove Admin Access"
        data-testid="demote-admin-button"
      >
        <ShieldOff className="w-4 h-4" />
      </Button>

      <AlertDialog open={isOpen} onOpenChange={(open) => { if (!open && !loading) handleClose() }}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center text-gray-900">
              <AlertTriangle className="w-5 h-5 mr-2 text-amber-600 flex-shrink-0" />
              Remove admin access?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-left">
              <span className="block mb-2">
                <strong>{memberName}</strong> will become a regular member. They will lose access to all admin
                pages immediately, but their bookings, scores and profile are unchanged.
              </span>
              <span className="block text-xs text-gray-500">
                You can promote them again at any time.
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-md p-3">
              <div className="text-red-800 text-sm">{error}</div>
            </div>
          )}
          {success && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-3 flex items-center">
              <CheckCircle className="w-5 h-5 text-green-600 mr-2 flex-shrink-0" />
              <p className="text-green-700 text-sm font-medium">{memberName} is now a regular member.</p>
            </div>
          )}

          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <AlertDialogCancel disabled={loading || success} className="w-full sm:w-auto min-h-[44px] sm:min-h-0 mt-0">
              Keep as admin
            </AlertDialogCancel>
            <Button
              type="button"
              onClick={handleDemote}
              disabled={loading || success}
              className="bg-red-600 hover:bg-red-700 text-white w-full sm:w-auto min-h-[44px] sm:min-h-0 disabled:opacity-50"
              data-testid="confirm-demote-button"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Removing...
                </>
              ) : (
                <>
                  <ShieldOff className="w-4 h-4 mr-2" />
                  Remove admin access
                </>
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
