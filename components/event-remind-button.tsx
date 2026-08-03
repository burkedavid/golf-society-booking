'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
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
import { Bell, Loader2, CheckCircle, AlertTriangle, Send, Users, Calendar, MapPin, FlaskConical, RotateCcw, UserCheck, UserX } from 'lucide-react'
import { formatDateUK } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { EmailPreviewEditor } from '@/components/email-preview-editor'

interface EventRemindButtonProps {
  outing: {
    id: string
    name: string
    eventType: string
    date: string
    venue: string | null
    status: string
  }
}

interface BookingPreviewData {
  outing: {
    id: string
    name: string
    status: string
    eventType: string
    date: string
  }
  totalMembers: number
  bookedCount: number
  unbookedCount: number
  alreadyRemindedCount: number
  willReceiveCount: number
  availableSpaces: number
  captainsPick?: { phase: 'interest' | 'picked_unbooked'; interestedCount: number } | null
}

interface GuestPreviewData {
  outing: {
    id: string
    name: string
    eventType: string
    date: string
    registrationDeadline: string | null
  }
  pendingCount: number
  willReceiveCount: number
  recipients: { name: string; expected: number; actual: number }[]
}

interface SendResult {
  sent: number
  failed: number
  skipped: number
  isTest?: boolean
}

type ReminderType = 'booking' | 'guests'

export function EventRemindButton({ outing }: EventRemindButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [reminderType, setReminderType] = useState<ReminderType>('booking')
  const [isLoadingPreview, setIsLoadingPreview] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [bookingPreview, setBookingPreview] = useState<BookingPreviewData | null>(null)
  const [guestPreview, setGuestPreview] = useState<GuestPreviewData | null>(null)
  const [result, setResult] = useState<SendResult | null>(null)
  const [error, setError] = useState('')
  const [isTestMode, setIsTestMode] = useState(false)
  const [testEmail, setTestEmail] = useState('')
  const [isResetting, setIsResetting] = useState(false)
  const [customSubject, setCustomSubject] = useState('')
  const [customMessage, setCustomMessage] = useState('')
  const [previewHtml, setPreviewHtml] = useState<string | null>(null)
  const [isLoadingEmailPreview, setIsLoadingEmailPreview] = useState(false)
  const router = useRouter()

  // Event type colors
  const eventColors: Record<string, { bg: string; text: string; border: string }> = {
    golf_outing: { bg: 'bg-green-50', text: 'text-green-700', border: 'border-green-200' },
    christmas_dinner: { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200' },
    agm: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
    captains_pick: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' }
  }
  const colors = eventColors[outing.eventType] || eventColors.golf_outing

  const preview = reminderType === 'booking' ? bookingPreview : guestPreview
  const willReceiveCount = preview?.willReceiveCount ?? 0

  // Fetch preview when dialog opens or reminder type changes
  useEffect(() => {
    if (isOpen && !result) {
      fetchPreview()
    }
  }, [isOpen, reminderType])

  const fetchPreview = async () => {
    setIsLoadingPreview(true)
    setError('')
    try {
      const endpoint = reminderType === 'booking'
        ? `/api/admin/outings/${outing.id}/remind`
        : `/api/admin/outings/${outing.id}/remind-guests`
      const response = await fetch(endpoint)
      if (response.ok) {
        const data = await response.json()
        if (reminderType === 'booking') {
          setBookingPreview(data)
        } else {
          setGuestPreview(data)
        }
        if (data.emailPreview) {
          setPreviewHtml(data.emailPreview.html)
          setCustomSubject(data.emailPreview.subject)
        }
      } else {
        const errorData = await response.json()
        setError(errorData.error || 'Failed to load preview')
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
      const templateType = reminderType === 'booking' ? 'event_remind' : 'guest_remind'
      const response = await fetch('/api/admin/email-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateType,
          entityId: outing.id,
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
      const endpoint = reminderType === 'booking'
        ? `/api/admin/outings/${outing.id}/remind`
        : `/api/admin/outings/${outing.id}/remind-guests`
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...(isTestMode ? { testEmail } : {}), customSubject: customSubject || undefined, customMessage: customMessage || undefined })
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
        setError(errorData.error || 'Failed to send reminders')
      }
    } catch (err) {
      setError('An error occurred while sending reminders')
    } finally {
      setIsSending(false)
    }
  }

  const handleReset = async () => {
    setIsResetting(true)
    setError('')
    try {
      const response = await fetch(`/api/admin/outings/${outing.id}/remind`, {
        method: 'DELETE'
      })
      if (response.ok) {
        await fetchPreview()
      } else {
        const errorData = await response.json()
        setError(errorData.error || 'Failed to reset')
      }
    } catch (err) {
      setError('Failed to reset reminder logs')
    } finally {
      setIsResetting(false)
    }
  }

  const handleReminderTypeChange = (type: ReminderType) => {
    if (type === reminderType) return
    setReminderType(type)
    setCustomSubject('')
    setCustomMessage('')
    setPreviewHtml(null)
    setError('')
  }

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open)
    if (!open) {
      setReminderType('booking')
      setBookingPreview(null)
      setGuestPreview(null)
      setResult(null)
      setError('')
      setIsTestMode(false)
      setTestEmail('')
      setCustomSubject('')
      setCustomMessage('')
      setPreviewHtml(null)
    }
  }

  const dialogTitle = reminderType === 'booking' ? 'Send Booking Reminders' : 'Chase Guest Bookings'

  return (
    <TooltipProvider>
      <AlertDialog open={isOpen} onOpenChange={handleOpenChange}>
        <Tooltip>
          <TooltipTrigger asChild>
            <AlertDialogTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="bg-white/10 border-white/20 text-white hover:bg-white/20"
              >
                <Bell className="w-4 h-4 sm:mr-2" />
                <span className="hidden sm:inline ml-2">Send Reminders</span>
                <span className="sm:hidden ml-1 text-xs">Remind</span>
              </Button>
            </AlertDialogTrigger>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <p>Send reminders to members</p>
          </TooltipContent>
        </Tooltip>

        <AlertDialogContent className="sm:max-w-[600px]">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center text-xl">
              <Bell className="w-5 h-5 mr-2 text-amber-600" />
              {dialogTitle}
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-4 pt-2 text-sm text-muted-foreground">
                {result ? (
                  // Success state
                  <div className="space-y-4">
                    <div className={`${result.isTest ? 'bg-purple-50 border-purple-200' : 'bg-amber-50 border-amber-200'} border rounded-lg p-4 flex items-start gap-3`}>
                      <CheckCircle className={`w-5 h-5 ${result.isTest ? 'text-purple-600' : 'text-amber-600'} mt-0.5`} />
                      <div>
                        <p className={`${result.isTest ? 'text-purple-800' : 'text-amber-800'} font-semibold`}>
                          {result.isTest ? 'Test Reminder Sent!' : 'Reminders Sent!'}
                        </p>
                        <p className={`${result.isTest ? 'text-purple-700' : 'text-amber-700'} text-sm mt-1`}>
                          {result.isTest ? (
                            <>Test reminder sent to {testEmail}</>
                          ) : (
                            <>
                              {result.sent} reminder{result.sent !== 1 ? 's' : ''} sent
                              {result.failed > 0 ? `, ${result.failed} failed` : ''}
                              {result.skipped > 0 ? `, ${result.skipped} skipped` : ''}
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                    <p className="text-gray-500 text-center text-sm">This dialog will close automatically...</p>
                  </div>
                ) : (
                  // Preview state
                  <>
                    {/* Reminder Type Toggle */}
                    <div className="flex rounded-lg border border-gray-200 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => handleReminderTypeChange('booking')}
                        className={`flex-1 px-3 py-2 text-sm font-medium transition-colors ${
                          reminderType === 'booking'
                            ? 'bg-amber-600 text-white'
                            : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
                        }`}
                      >
                        Outing Reminder
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReminderTypeChange('guests')}
                        className={`flex-1 px-3 py-2 text-sm font-medium transition-colors border-l border-gray-200 ${
                          reminderType === 'guests'
                            ? 'bg-amber-600 text-white'
                            : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
                        }`}
                      >
                        Guest Chase-Up
                      </button>
                    </div>

                    {/* Event Summary */}
                    <div className={`${colors.bg} ${colors.border} border rounded-lg p-4`}>
                      <div className="font-semibold text-gray-900 mb-2">{outing.name}</div>
                      <div className="space-y-1 text-sm text-gray-600">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4" />
                          {formatDateUK(new Date(outing.date))}
                        </div>
                        {outing.venue && (
                          <div className="flex items-center gap-2">
                            <MapPin className="w-4 h-4" />
                            {outing.venue}
                          </div>
                        )}
                      </div>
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
                    ) : reminderType === 'booking' && bookingPreview ? (
                      <div className="space-y-3">
                        {bookingPreview.captainsPick && (
                          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                            <p className="text-amber-800 text-sm">
                              {bookingPreview.captainsPick.phase === 'interest'
                                ? "Captain's Pick: this reminds members who haven't registered interest yet, including the interest deadline and who's in so far."
                                : "Captain's Pick: the team is announced, so this reminds picked members who haven't completed their booking."}
                            </p>
                          </div>
                        )}
                        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-2">
                          <div className="flex justify-between items-center">
                            <span className="text-gray-600 flex items-center gap-2">
                              <Users className="w-4 h-4" />
                              Total members:
                            </span>
                            <span className="font-semibold text-gray-900">{bookingPreview.totalMembers}</span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-gray-600 flex items-center gap-2">
                              <UserCheck className="w-4 h-4 text-green-600" />
                              {bookingPreview.captainsPick?.phase === 'interest' ? 'Already interested:' : 'Already booked:'}
                            </span>
                            <span className="font-semibold text-green-600">
                              {bookingPreview.captainsPick?.phase === 'interest' ? bookingPreview.captainsPick.interestedCount : bookingPreview.bookedCount}
                            </span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-gray-600 flex items-center gap-2">
                              <UserX className="w-4 h-4 text-amber-600" />
                              {bookingPreview.captainsPick?.phase === 'interest' ? 'Not yet interested:'
                                : bookingPreview.captainsPick?.phase === 'picked_unbooked' ? 'Picked, not booked:'
                                : 'Not yet booked:'}
                            </span>
                            <span className="font-semibold text-amber-600">{bookingPreview.unbookedCount}</span>
                          </div>
                          {bookingPreview.availableSpaces > 0 && (
                            <div className="flex justify-between items-center pt-1 border-t border-gray-200">
                              <span className="text-gray-600 text-xs">Spaces available:</span>
                              <span className="font-semibold text-gray-500 text-xs">{bookingPreview.availableSpaces}</span>
                            </div>
                          )}
                        </div>

                        {bookingPreview.alreadyRemindedCount > 0 && (
                          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-2">
                            <div className="flex items-start gap-2">
                              <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5" />
                              <p className="text-amber-700 text-sm">
                                {bookingPreview.alreadyRemindedCount} unbooked member{bookingPreview.alreadyRemindedCount !== 1 ? 's have' : ' has'} already been reminded and will be skipped.
                              </p>
                            </div>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={handleReset}
                              disabled={isResetting}
                              className="w-full text-amber-700 border-amber-300 hover:bg-amber-100"
                            >
                              {isResetting ? (
                                <>
                                  <Loader2 className="w-3 h-3 mr-2 animate-spin" />
                                  Resetting...
                                </>
                              ) : (
                                <>
                                  <RotateCcw className="w-3 h-3 mr-2" />
                                  Reset &amp; Remind All Unbooked
                                </>
                              )}
                            </Button>
                          </div>
                        )}

                        <div className="rounded-lg p-4 text-center bg-amber-50 border-amber-200 border">
                          <p className="text-gray-600 text-sm mb-1">Will receive reminder:</p>
                          <p className="text-3xl font-bold text-amber-600">{bookingPreview.willReceiveCount}</p>
                          <p className="text-gray-500 text-xs mt-1">unbooked member{bookingPreview.willReceiveCount !== 1 ? 's' : ''}</p>
                        </div>
                      </div>
                    ) : reminderType === 'guests' && guestPreview ? (
                      <div className="space-y-3">
                        <div className="rounded-lg p-4 text-center bg-amber-50 border-amber-200 border">
                          <p className="text-gray-600 text-sm mb-1">Members with pending guests:</p>
                          <p className="text-3xl font-bold text-amber-600">{guestPreview.pendingCount}</p>
                          <p className="text-gray-500 text-xs mt-1">
                            {guestPreview.pendingCount === 1
                              ? 'member expected guests but hasn\'t booked them all'
                              : 'members expected guests but haven\'t booked them all'}
                          </p>
                        </div>

                        {guestPreview.recipients.length > 0 && (
                          <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 max-h-40 overflow-y-auto">
                            <p className="text-xs font-medium text-gray-500 mb-2 uppercase tracking-wide">Recipients</p>
                            <div className="space-y-1.5">
                              {guestPreview.recipients.map((r, i) => (
                                <div key={i} className="flex justify-between items-center text-sm">
                                  <span className="text-gray-700">{r.name}</span>
                                  <span className="text-amber-600 text-xs font-medium">
                                    {r.actual}/{r.expected} booked
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : null}

                    {/* Test Mode Toggle */}
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <FlaskConical className="w-4 h-4 text-purple-600" />
                          <Label htmlFor="test-mode-remind" className="text-sm font-medium text-gray-700 cursor-pointer">
                            Test Mode
                          </Label>
                        </div>
                        <button
                          type="button"
                          id="test-mode-remind"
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
                          <Label htmlFor="test-email-remind" className="text-xs text-gray-500">
                            Send to single email (no logging):
                          </Label>
                          <Input
                            id="test-email-remind"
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
                  (isTestMode ? !testEmail || !testEmail.includes('@') : willReceiveCount === 0)
                }
                className={isTestMode ? "bg-purple-600 hover:bg-purple-700 text-white" : "bg-amber-600 hover:bg-amber-700 text-white"}
              >
                {isSending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Sending...
                  </>
                ) : isTestMode ? (
                  <>
                    <FlaskConical className="w-4 h-4 mr-2" />
                    Send Test Reminder
                  </>
                ) : reminderType === 'guests' ? (
                  <>
                    <Send className="w-4 h-4 mr-2" />
                    Remind {willReceiveCount} Member{willReceiveCount !== 1 ? 's' : ''} About Guests
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4 mr-2" />
                    Remind {willReceiveCount} Member{willReceiveCount !== 1 ? 's' : ''}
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
