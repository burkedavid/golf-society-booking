'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Shield, CheckCircle, AlertTriangle } from 'lucide-react'

interface PromoteAdminButtonProps {
  memberId: string
  memberName: string
}

/** Last word of the member's name, used as the typed confirmation phrase */
function getSurname(name: string): string {
  const parts = name.trim().split(/\s+/)
  return parts[parts.length - 1] || name.trim()
}

export function PromoteAdminButton({ memberId, memberName }: PromoteAdminButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const router = useRouter()

  const surname = getSurname(memberName)
  const typed = confirmText.trim().toLowerCase()
  const isConfirmed = typed.length > 0 && (typed === surname.toLowerCase() || typed === 'promote')

  const handlePromote = async () => {
    if (!isConfirmed) return

    setLoading(true)
    setError('')

    try {
      const response = await fetch(`/api/admin/members/${memberId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'promote-to-admin'
        }),
      })

      if (response.ok) {
        setSuccess(true)
        // Refresh the page after a short delay to show the success state
        setTimeout(() => {
          router.refresh()
          handleClose()
        }, 1500)
      } else {
        const errorData = await response.json()
        setError(errorData.error || 'Failed to promote to admin')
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
    setConfirmText('')
    setIsOpen(false)
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setIsOpen(true)}
        className="text-purple-600 border-purple-200 hover:bg-purple-50 w-8 h-8 p-0"
        title="Promote to Admin"
        aria-label="Promote to Admin"
        data-testid="promote-admin-button"
      >
        <Shield className="w-4 h-4" />
      </Button>

      <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl font-semibold text-purple-600 text-left p-0 m-0">Promote to Admin</DialogTitle>
            <DialogDescription>
              Grant admin privileges to {memberName}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {!success ? (
              <div className="space-y-4">
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 sm:p-4">
                  <div className="flex items-start space-x-3">
                    <div className="flex-shrink-0 mt-0.5">
                      <AlertTriangle className="h-5 w-5 text-amber-600" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-medium text-amber-800 mb-2">
                        Confirm Admin Promotion
                      </h3>
                      <div className="text-sm text-amber-700 leading-relaxed">
                        <p className="mb-2">
                          You are about to promote <strong>{memberName}</strong> to admin.
                        </p>
                        <p className="text-xs">
                          This will give them full admin access including:
                        </p>
                        <ul className="list-disc list-inside text-xs mt-1 space-y-0.5">
                          <li>Manage all members and bookings</li>
                          <li>Create and edit outings</li>
                          <li>Reset member passwords</li>
                          <li>Access all admin features</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border-t pt-4">
                  <label htmlFor={`promote-confirm-${memberId}`} className="block text-sm font-medium text-gray-700 mb-2">
                    To confirm, type their surname <strong className="text-purple-700">{surname}</strong> (or <strong className="text-purple-700">PROMOTE</strong>)
                  </label>
                  <Input
                    id={`promote-confirm-${memberId}`}
                    type="text"
                    autoComplete="off"
                    placeholder={`Type ${surname} to confirm`}
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    style={{ fontSize: '16px' }}
                    className={`text-center font-mono min-h-[44px] ${
                      isConfirmed
                        ? 'border-green-500 bg-green-50 focus-visible:ring-green-500'
                        : confirmText.length > 0
                          ? 'border-red-300'
                          : ''
                    }`}
                    disabled={loading}
                  />
                  {isConfirmed && (
                    <p className="text-green-600 text-sm mt-1 flex items-center gap-1">
                      <CheckCircle className="w-4 h-4" />
                      Confirmed - you can now promote
                    </p>
                  )}
                </div>

                {error && (
                  <div className="bg-red-50 border border-red-200 rounded-md p-3">
                    <div className="text-red-800 text-sm">{error}</div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row justify-end space-y-2 sm:space-y-0 sm:space-x-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleClose}
                    disabled={loading}
                    className="w-full sm:w-auto min-h-[44px] sm:min-h-0"
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handlePromote}
                    disabled={!isConfirmed || loading}
                    className="bg-purple-600 hover:bg-purple-700 w-full sm:w-auto min-h-[44px] sm:min-h-0 disabled:opacity-50"
                    data-testid="confirm-promote-button"
                  >
                    <Shield className="w-4 h-4 mr-2" />
                    {loading ? 'Promoting...' : 'Promote to Admin'}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-green-50 border border-green-200 rounded-lg p-3 sm:p-4">
                  <div className="flex items-start space-x-3">
                    <div className="flex-shrink-0 mt-0.5">
                      <CheckCircle className="h-5 w-5 text-green-600" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-medium text-green-800 mb-2">
                        Successfully Promoted
                      </h3>
                      <div className="text-sm text-green-700 leading-relaxed">
                        <p>
                          <strong>{memberName}</strong> is now an admin.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
