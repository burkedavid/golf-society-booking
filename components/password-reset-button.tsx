'use client'

import { useState, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { RotateCcw, CheckCircle, AlertCircle, Copy, Check } from 'lucide-react'

interface PasswordResetButtonProps {
  memberId: string
  memberName: string
}

export function PasswordResetButton({ memberId, memberName }: PasswordResetButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [resetSuccess, setResetSuccess] = useState(false)
  const [userInfo, setUserInfo] = useState<{ name: string; email: string; memberNumber: string } | null>(null)
  const [tempPassword, setTempPassword] = useState<string>('')
  const [copied, setCopied] = useState(false)
  // Radix caches the dialog callbacks, so they can see a stale tempPassword. Read it via a ref.
  const tempPasswordRef = useRef('')
  tempPasswordRef.current = tempPassword

  const handleResetPassword = async () => {
    setLoading(true)
    setError('')

    try {
      const response = await fetch(`/api/admin/members/${memberId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'reset-password'
        }),
      })

      if (response.ok) {
        const data = await response.json()
        setResetSuccess(true)
        setUserInfo(data.userInfo)
        setTempPassword(data.tempPassword || '')
      } else {
        const errorData = await response.json()
        setError(errorData.error || 'Failed to reset password')
      }
    } catch (error) {
      setError('An error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    setResetSuccess(false)
    setUserInfo(null)
    setTempPassword('')
    setCopied(false)
    setError('')
    setIsOpen(false)
  }

  const handleCopyPassword = async () => {
    try {
      await navigator.clipboard.writeText(tempPassword)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000) // Reset after 2 seconds
    } catch (err) {
      console.error('Failed to copy password:', err)
    }
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setIsOpen(true)}
        className="text-orange-600 border-orange-200 hover:bg-orange-50 w-8 h-8 p-0"
        title="Reset Password"
        aria-label="Reset Password"
        data-testid="reset-password-button"
      >
        <RotateCcw className="w-4 h-4" />
      </Button>

      {/* While the one-time temporary password is on screen, ignore every close request
          (backdrop, Escape, focus loss). The server password has already changed and the
          value is shown exactly once, so only the explicit Done button may dismiss it. */}
      <Dialog open={isOpen} onOpenChange={(open) => { if (!open && !tempPasswordRef.current) handleClose() }}>
        <DialogContent
          className="sm:max-w-md"
          onInteractOutside={(e) => { if (tempPasswordRef.current) e.preventDefault() }}
          onEscapeKeyDown={(e) => { if (tempPasswordRef.current) e.preventDefault() }}
        >
          <DialogHeader>
            <DialogTitle className="text-2xl font-semibold text-orange-600 text-left p-0 m-0">Reset Password</DialogTitle>
            <DialogDescription>
              Generate new password for {memberName}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
                {!resetSuccess ? (
                  <div className="space-y-4">
                    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 sm:p-4">
                      <div className="flex items-start space-x-3">
                        <div className="flex-shrink-0 mt-0.5">
                          <RotateCcw className="h-5 w-5 text-yellow-600" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="text-sm font-medium text-yellow-800 mb-2">
                            Password Reset Confirmation
                          </h3>
                          <div className="text-sm text-yellow-700 leading-relaxed">
                            <p>
                              This will generate a new temporary password for <strong>{memberName}</strong>.
                              The member will need to use this new password to log in.
                            </p>
                          </div>
                        </div>
                      </div>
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
                        className="w-full sm:w-auto"
                      >
                        Cancel
                      </Button>
                      <Button
                        onClick={handleResetPassword}
                        disabled={loading}
                        className="bg-orange-600 hover:bg-orange-700 w-full sm:w-auto"
                      >
                        <RotateCcw className="w-4 h-4 mr-2" />
                        {loading ? 'Resetting...' : 'Reset Password'}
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
                            Password Reset Successful
                          </h3>
                          <div className="text-sm text-green-700 leading-relaxed">
                            <p className="mb-2">
                              A new temporary password has been generated for:
                            </p>
                            {userInfo && (
                              <div className="bg-white rounded border border-green-200 p-2 text-xs space-y-1">
                                <div><strong>Name:</strong> {userInfo.name}</div>
                                <div><strong>Email:</strong> {userInfo.email}</div>
                                <div><strong>Member #:</strong> {userInfo.memberNumber}</div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="bg-orange-50 border-2 border-orange-300 rounded-lg p-4">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-semibold text-orange-900">
                            Temporary Password
                          </h3>
                          <Button
                            size="sm"
                            onClick={handleCopyPassword}
                            className="bg-orange-600 hover:bg-orange-700 text-white"
                          >
                            {copied ? (
                              <>
                                <Check className="w-3 h-3 mr-1" />
                                Copied!
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3 mr-1" />
                                Copy
                              </>
                            )}
                          </Button>
                        </div>

                        <div className="bg-white border-2 border-orange-400 rounded p-3 text-center">
                          <code className="text-2xl font-mono font-bold text-orange-900 tracking-wider select-all">
                            {tempPassword}
                          </code>
                        </div>

                        <p className="text-xs text-orange-700">
                          ⚠️ Share this password securely with the member via email or phone. They should change it after first login.
                        </p>
                      </div>
                    </div>

                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 sm:p-4">
                      <div className="text-sm text-blue-800">
                        <p className="font-medium mb-2">Next Steps:</p>
                        <ul className="list-disc list-inside space-y-1 text-xs leading-relaxed">
                          <li>Copy the temporary password using the button above</li>
                          <li>Email or call the member with their login credentials</li>
                          <li>Advise member to change password after first login</li>
                          <li>Password is active immediately</li>
                        </ul>
                      </div>
                    </div>

                    <div className="flex justify-center sm:justify-end">
                      <Button
                        onClick={handleClose}
                        className="bg-green-600 hover:bg-green-700 w-full sm:w-auto"
                      >
                        Done
                      </Button>
                    </div>
                  </div>
                )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
} 