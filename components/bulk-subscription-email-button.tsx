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
import { Input } from '@/components/ui/input'
import { Mail, Loader2, CheckCircle, AlertTriangle, Send, FlaskConical } from 'lucide-react'
import { EMAIL_TYPE_INFO, type SubscriptionEmailType } from '@/lib/subscription-emails'
import { EmailPreviewEditor } from '@/components/email-preview-editor'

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
  isTest?: boolean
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
  const [isTestMode, setIsTestMode] = useState(false)
  const [testEmail, setTestEmail] = useState('')
  const [customSubject, setCustomSubject] = useState('')
  const [customMessage, setCustomMessage] = useState('')
  const [previewHtml, setPreviewHtml] = useState<string | null>(null)
  const [isLoadingEmailPreview, setIsLoadingEmailPreview] = useState(false)
  const router = useRouter()

  // Fetch preview when dialog opens or parameters change
  useEffect(() => {
    if (isOpen && !result) {
      fetchPreview()
    }
  }, [isOpen, emailType, skipAlreadySent])

  useEffect(() => {
    setPreviewHtml(null)
  }, [emailType])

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
        if (data.emailPreview) {
          setPreviewHtml(data.emailPreview.html)
          setCustomSubject(data.emailPreview.subject)
        }
      } else {
        setError('Failed to load preview')
      }
    } catch (err) {
      setError('Failed to load preview')
    } finally {
      setIsLoadingPreview(false)
    }
  }

  const handleRequestPreview = async () => {
    setIsLoadingEmailPreview(true)
    try {
      const response = await fetch('/api/admin/email-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateType: 'subscription',
          entityId: 'n/a',
          emailSubType: emailType,
          customSubject: customSubject || undefined,
          customMessage: customMessage || undefined,
        })
      })
      if (response.ok) {
        const data = await response.json()
        setPreviewHtml(data.html)
      }
    } catch {}
    finally { setIsLoadingEmailPreview(false) }
  }

  const handleSend = async () => {
    setIsSending(true)
    setError('')

    try {
      const payload = {
        emailType,
        skipAlreadySent,
        ...(isTestMode ? { testEmail } : {}),
        customSubject: customSubject || undefined,
        customMessage: customMessage || undefined,
      }

      const response = await fetch('/api/admin/members/send-bulk-subscription-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      if (response.ok) {
        const data = await response.json()
        setResult({ ...data.results, isTest: data.isTest })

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
      setEmailType('welcome')
      setSkipAlreadySent(true)
      setPreview(null)
      setResult(null)
      setError('')
      setIsTestMode(false)
      setTestEmail('')
      setCustomSubject('')
      setCustomMessage('')
      setPreviewHtml(null)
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
                size="sm"
                className="h-9 text-xs sm:text-sm sm:bg-white/10 sm:border-white/30 sm:text-white sm:hover:bg-white/20"
                disabled={unpaidCount === 0}
              >
                <Mail className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 sm:mr-1.5" />
                Email
                <span className="hidden sm:inline ml-1">Unpaid</span>
              </Button>
            </AlertDialogTrigger>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <p>Send subscription reminder emails to unpaid members</p>
          </TooltipContent>
        </Tooltip>

        <AlertDialogContent className="sm:max-w-[600px]">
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
                    <div className={`${result.isTest ? 'bg-purple-50 border-purple-200' : 'bg-green-50 border-green-200'} border rounded-lg p-4 flex items-start gap-3`}>
                      <CheckCircle className={`w-5 h-5 ${result.isTest ? 'text-purple-600' : 'text-green-600'} mt-0.5`} />
                      <div>
                        <p className={`${result.isTest ? 'text-purple-800' : 'text-green-800'} font-semibold`}>
                          {result.isTest ? 'Test Email Sent!' : 'Emails Sent Successfully!'}
                        </p>
                        <p className={`${result.isTest ? 'text-purple-700' : 'text-green-700'} text-sm mt-1`}>
                          {result.isTest ? (
                            <>Test email sent to {testEmail}</>
                          ) : (
                            <>
                              {result.sent} emails sent{result.failed > 0 ? `, ${result.failed} failed` : ''}{result.skipped > 0 ? `, ${result.skipped} skipped` : ''}
                            </>
                          )}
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

                    <EmailPreviewEditor
                      subject={customSubject}
                      onSubjectChange={setCustomSubject}
                      customMessage={customMessage}
                      onMessageChange={setCustomMessage}
                      previewHtml={previewHtml}
                      isLoadingPreview={isLoadingEmailPreview}
                      onRequestPreview={handleRequestPreview}
                    />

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

                    {/* Test Mode Toggle */}
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <FlaskConical className="w-4 h-4 text-purple-600" />
                          <Label htmlFor="test-mode-sub" className="text-sm font-medium text-gray-700 cursor-pointer">
                            Test Mode
                          </Label>
                        </div>
                        <button
                          type="button"
                          id="test-mode-sub"
                          role="switch"
                          aria-checked={isTestMode}
                          onClick={() => setIsTestMode(!isTestMode)}
                          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                            isTestMode ? 'bg-purple-600' : 'bg-gray-300'
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                              isTestMode ? 'translate-x-6' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </div>
                      {isTestMode && (
                        <div className="space-y-2">
                          <Label htmlFor="test-email-sub" className="text-xs text-gray-500">
                            Send to single email (no logging):
                          </Label>
                          <Input
                            id="test-email-sub"
                            type="email"
                            placeholder="test@example.com"
                            value={testEmail}
                            onChange={(e) => setTestEmail(e.target.value)}
                            className="text-sm"
                            style={{ fontSize: '16px' }}
                          />
                        </div>
                      )}
                    </div>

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
                disabled={
                  isSending ||
                  isLoadingPreview ||
                  (isTestMode ? !testEmail || !testEmail.includes('@') : (!preview || preview.willReceiveCount === 0))
                }
                className={isTestMode ? 'bg-purple-600 hover:bg-purple-700 text-white' : `text-white ${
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
                ) : isTestMode ? (
                  <>
                    <FlaskConical className="w-4 h-4 mr-2" />
                    Send Test Email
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
