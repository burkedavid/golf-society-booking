'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { Mail, Loader2, CheckCircle, AlertTriangle, Send } from 'lucide-react'
import { EMAIL_TYPE_INFO, type SubscriptionEmailType } from '@/lib/subscription-emails'

interface BulkSubscriptionEmailButtonProps {
  unpaidCount: number
}

interface PreviewData {
  currentYear: number
  emailType: string
  totalUnpaid: number
  alreadySentCount: number
  willReceiveCount: number
  skipAlreadySent: boolean
}

interface SendResult {
  sent: number
  failed: number
  skipped: number
}

export function BulkSubscriptionEmailButton({ unpaidCount }: BulkSubscriptionEmailButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [emailType, setEmailType] = useState<SubscriptionEmailType>('welcome')
  const [skipAlreadySent, setSkipAlreadySent] = useState(true)
  const [isLoadingPreview, setIsLoadingPreview] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [preview, setPreview] = useState<PreviewData | null>(null)
  const [result, setResult] = useState<SendResult | null>(null)
  const [error, setError] = useState('')
  const router = useRouter()

  // Fetch preview when dialog opens or parameters change
  useEffect(() => {
    if (isOpen && !result) {
      fetchPreview()
    }
  }, [isOpen, emailType, skipAlreadySent])

  const fetchPreview = async () => {
    setIsLoadingPreview(true)
    setError('')
    try {
      const response = await fetch(
        `/api/admin/members/send-bulk-subscription-email?emailType=${emailType}&skipAlreadySent=${skipAlreadySent}`
      )
      if (response.ok) {
        const data = await response.json()
        setPreview(data)
      } else {
        setError('Failed to load preview')
      }
    } catch (err) {
      setError('Failed to load preview')
    } finally {
      setIsLoadingPreview(false)
    }
  }

  const handleSend = async () => {
    setIsSending(true)
    setError('')

    try {
      const response = await fetch('/api/admin/members/send-bulk-subscription-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emailType, skipAlreadySent })
      })

      if (response.ok) {
        const data = await response.json()
        setResult(data.results)

        // Auto-close after success
        setTimeout(() => {
          handleOpenChange(false)
          router.refresh()
        }, 3000)
      } else {
        const errorData = await response.json()
        setError(errorData.error || 'Failed to send emails')
      }
    } catch (err) {
      setError('An error occurred while sending emails')
    } finally {
      setIsSending(false)
    }
  }

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open)
    if (!open) {
      // Reset state when closing
      setEmailType('welcome')
      setSkipAlreadySent(true)
      setPreview(null)
      setResult(null)
      setError('')
    }
  }

  const emailInfo = EMAIL_TYPE_INFO[emailType]

  return (
    <TooltipProvider>
      <AlertDialog open={isOpen} onOpenChange={handleOpenChange}>
        <Tooltip>
          <TooltipTrigger asChild>
            <AlertDialogTrigger asChild>
              <Button
                variant="outline"
                className="w-full sm:w-auto bg-gradient-to-r from-emerald-600 to-teal-600 border-emerald-700 text-white hover:from-emerald-700 hover:to-teal-700 shadow-lg hover:shadow-xl transition-all duration-200 font-semibold"
                disabled={unpaidCount === 0}
              >
                <Mail className="w-4 h-4 mr-2" />
                <span className="hidden sm:inline">Send Bulk Email</span>
                <span className="sm:hidden">Bulk Email</span>
              </Button>
            </AlertDialogTrigger>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <p>Send subscription reminder emails to unpaid members</p>
          </TooltipContent>
        </Tooltip>

        <AlertDialogContent className="sm:max-w-[500px]">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center text-xl">
              <Mail className="w-5 h-5 mr-2 text-emerald-600" />
              Send Subscription Emails
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-4 pt-2 text-sm text-muted-foreground">
                {result ? (
                  // Success state
                  <div className="space-y-4">
                    <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-start gap-3">
                      <CheckCircle className="w-5 h-5 text-green-600 mt-0.5" />
                      <div>
                        <p className="text-green-800 font-semibold">Emails Sent Successfully!</p>
                        <p className="text-green-700 text-sm mt-1">
                          {result.sent} emails sent{result.failed > 0 ? `, ${result.failed} failed` : ''}{result.skipped > 0 ? `, ${result.skipped} skipped` : ''}
                        </p>
                      </div>
                    </div>
                    <p className="text-gray-500 text-center text-sm">This dialog will close automatically...</p>
                  </div>
                ) : (
                  // Configuration state
                  <>
                    {/* Email Type Selector */}
                    <div className="space-y-2">
                      <Label htmlFor="emailType" className="text-gray-700 font-medium">Email Type</Label>
                      <Select value={emailType} onValueChange={(v) => setEmailType(v as SubscriptionEmailType)}>
                        <SelectTrigger id="emailType" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="welcome">
                            <span className="flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full bg-green-500" />
                              Welcome Email - Early bird pricing info
                            </span>
                          </SelectItem>
                          <SelectItem value="reminder">
                            <span className="flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full bg-amber-500" />
                              Reminder - Deadline approaching
                            </span>
                          </SelectItem>
                          <SelectItem value="final">
                            <span className="flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full bg-red-500" />
                              Final Notice - Payment outstanding
                            </span>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Skip already sent checkbox */}
                    <div className="flex items-center space-x-3 py-2">
                      <input
                        type="checkbox"
                        id="skipAlreadySent"
                        checked={skipAlreadySent}
                        onChange={(e) => setSkipAlreadySent(e.target.checked)}
                        className="h-4 w-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                      />
                      <Label htmlFor="skipAlreadySent" className="text-gray-600 cursor-pointer">
                        Skip members who already received this email
                      </Label>
                    </div>

                    {/* Preview Section */}
                    {isLoadingPreview ? (
                      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 flex items-center justify-center">
                        <Loader2 className="w-5 h-5 animate-spin text-gray-400 mr-2" />
                        <span className="text-gray-500">Loading preview...</span>
                      </div>
                    ) : preview ? (
                      <div className="space-y-3">
                        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-2">
                          <div className="flex justify-between items-center">
                            <span className="text-gray-600">Total unpaid members:</span>
                            <span className="font-semibold text-gray-900">{preview.totalUnpaid}</span>
                          </div>
                          {preview.alreadySentCount > 0 && (
                            <div className="flex justify-between items-center">
                              <span className="text-gray-600">Already received this email:</span>
                              <span className="font-semibold text-amber-600">{preview.alreadySentCount}</span>
                            </div>
                          )}
                        </div>

                        {preview.alreadySentCount > 0 && skipAlreadySent && (
                          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-start gap-2">
                            <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5" />
                            <p className="text-amber-700 text-sm">
                              {preview.alreadySentCount} member{preview.alreadySentCount !== 1 ? 's have' : ' has'} already received the {emailInfo.name.toLowerCase()} this year and will be skipped.
                            </p>
                          </div>
                        )}

                        <div className={`rounded-lg p-4 text-center ${
                          emailType === 'welcome' ? 'bg-green-50 border border-green-200' :
                          emailType === 'reminder' ? 'bg-amber-50 border border-amber-200' :
                          'bg-red-50 border border-red-200'
                        }`}>
                          <p className="text-gray-600 text-sm mb-1">Will receive email:</p>
                          <p className={`text-3xl font-bold ${
                            emailType === 'welcome' ? 'text-green-700' :
                            emailType === 'reminder' ? 'text-amber-700' :
                            'text-red-700'
                          }`}>{preview.willReceiveCount}</p>
                          <p className="text-gray-500 text-xs mt-1">member{preview.willReceiveCount !== 1 ? 's' : ''}</p>
                        </div>
                      </div>
                    ) : null}

                    {error && (
                      <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                        <p className="text-red-700 text-sm font-medium">{error}</p>
                      </div>
                    )}
                  </>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>

          {!result && (
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isSending}>Cancel</AlertDialogCancel>
              <Button
                onClick={handleSend}
                disabled={isSending || isLoadingPreview || !preview || preview.willReceiveCount === 0}
                className={`text-white ${
                  emailType === 'welcome' ? 'bg-green-600 hover:bg-green-700' :
                  emailType === 'reminder' ? 'bg-amber-600 hover:bg-amber-700' :
                  'bg-red-600 hover:bg-red-700'
                }`}
              >
                {isSending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4 mr-2" />
                    Send to {preview?.willReceiveCount || 0} Member{preview?.willReceiveCount !== 1 ? 's' : ''}
                  </>
                )}
              </Button>
            </AlertDialogFooter>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </TooltipProvider>
  )
}
