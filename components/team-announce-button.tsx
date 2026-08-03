'use client'

import { useState, useEffect, useCallback } from 'react'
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
import { Megaphone, Loader2, CheckCircle, AlertTriangle, Send, FlaskConical, RotateCcw } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

interface TeamAnnounceButtonProps {
  outingId: string
  onAnnounced: () => void
}

interface PreviewData {
  outing: {
    id: string
    name: string
    teamAnnouncedAt: string | null
    registrationDeadline: string | null
    deadlinePassed: boolean
    priceMissing?: boolean
  }
  pickedCount: number
  reserveCount: number
  alreadySentPicked: number
  alreadySentReserve: number
  willReceivePicked: number
  willReceiveReserve: number
  pickedEmailPreview: { subject: string; html: string }
  reserveEmailPreview: { subject: string; html: string }
}

interface SendResult {
  sent: number
  failed: number
  skipped: number
  isTest?: boolean
}

export function TeamAnnounceButton({ outingId, onAnnounced }: TeamAnnounceButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isLoadingPreview, setIsLoadingPreview] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [preview, setPreview] = useState<PreviewData | null>(null)
  const [result, setResult] = useState<SendResult | null>(null)
  const [error, setError] = useState('')
  const [isTestMode, setIsTestMode] = useState(false)
  const [testEmail, setTestEmail] = useState('')
  const [isResetting, setIsResetting] = useState(false)
  const [customMessage, setCustomMessage] = useState('')
  const [previewTemplate, setPreviewTemplate] = useState<'picked' | 'reserve'>('picked')
  const [showEmailPreview, setShowEmailPreview] = useState(false)

  const fetchPreview = useCallback(async () => {
    setIsLoadingPreview(true)
    setError('')
    try {
      const response = await fetch(`/api/admin/outings/${outingId}/team-announce`)
      if (response.ok) {
        setPreview(await response.json())
      } else {
        const errorData = await response.json()
        setError(errorData.error || 'Failed to load preview')
      }
    } catch {
      setError('Failed to load preview')
    } finally {
      setIsLoadingPreview(false)
    }
  }, [outingId])

  useEffect(() => {
    if (isOpen && !result) {
      fetchPreview()
    }
  }, [isOpen, result, fetchPreview])

  const handleSend = async () => {
    setIsSending(true)
    setError('')
    try {
      const response = await fetch(`/api/admin/outings/${outingId}/team-announce`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(isTestMode ? { testEmail } : {}),
          customMessage: customMessage || undefined,
        })
      })

      if (response.ok) {
        const data = await response.json()
        setResult({ ...data.results, isTest: data.isTest })
        setTimeout(() => {
          handleOpenChange(false)
          if (!data.isTest) onAnnounced()
        }, 3000)
      } else {
        const errorData = await response.json()
        setError(errorData.error || 'Failed to send emails')
      }
    } catch {
      setError('An error occurred while sending emails')
    } finally {
      setIsSending(false)
    }
  }

  const handleReset = async () => {
    setIsResetting(true)
    setError('')
    try {
      const response = await fetch(`/api/admin/outings/${outingId}/team-announce`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      })
      if (response.ok) {
        await fetchPreview()
      } else {
        const errorData = await response.json()
        setError(errorData.error || 'Failed to reset')
      }
    } catch {
      setError('Failed to reset notification logs')
    } finally {
      setIsResetting(false)
    }
  }

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open)
    if (!open) {
      setPreview(null)
      setResult(null)
      setError('')
      setIsTestMode(false)
      setTestEmail('')
      setCustomMessage('')
      setShowEmailPreview(false)
      setPreviewTemplate('picked')
    }
  }

  const willReceiveTotal = preview ? preview.willReceivePicked + preview.willReceiveReserve : 0
  const alreadySentTotal = preview ? preview.alreadySentPicked + preview.alreadySentReserve : 0
  const isReAnnounce = !!preview?.outing.teamAnnouncedAt

  return (
    <TooltipProvider>
    <AlertDialog open={isOpen} onOpenChange={handleOpenChange}>
      <Tooltip>
        <TooltipTrigger asChild>
          <AlertDialogTrigger asChild>
            <Button
              className="bg-amber-600 hover:bg-amber-700 text-white min-h-[44px]"
              data-testid="announce-team-button"
            >
              <Megaphone className="w-4 h-4 mr-2" />
              Announce Team
            </Button>
          </AlertDialogTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-[260px]">
          <p>Email the team selection: picked members get a &quot;complete your booking&quot; link, everyone else gets the reserve-list email. Opens booking for the team. Each member is only ever emailed once.</p>
        </TooltipContent>
      </Tooltip>

      <AlertDialogContent className="sm:max-w-[600px] max-h-[85vh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center text-xl">
            <Megaphone className="w-5 h-5 mr-2 text-amber-600" />
            Announce the Team
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-4 pt-2 text-sm text-muted-foreground">
              {result ? (
                <div className="space-y-4">
                  <div className={`${result.isTest ? 'bg-purple-50 border-purple-200' : 'bg-green-50 border-green-200'} border rounded-lg p-4 flex items-start gap-3`}>
                    <CheckCircle className={`w-5 h-5 ${result.isTest ? 'text-purple-600' : 'text-green-600'} mt-0.5`} />
                    <div>
                      <p className={`${result.isTest ? 'text-purple-800' : 'text-green-800'} font-semibold`}>
                        {result.isTest ? 'Test Emails Sent!' : 'Team Announced!'}
                      </p>
                      <p className={`${result.isTest ? 'text-purple-700' : 'text-green-700'} text-sm mt-1`}>
                        {result.isTest ? (
                          <>Both templates sent to {testEmail}. <strong>This was only a test - the team has NOT been announced.</strong> Turn Test Mode off and send again to announce for real.</>
                        ) : (
                          <>
                            {result.sent} email{result.sent !== 1 ? 's' : ''} sent
                            {result.failed > 0 ? `, ${result.failed} failed` : ''}
                            {result.skipped > 0 ? `, ${result.skipped} already notified` : ''}
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  <p className="text-gray-500 text-center text-sm">This dialog will close automatically...</p>
                </div>
              ) : (
                <>
                  <p className="text-gray-600">
                    Picked members get a <strong>&ldquo;You&apos;re in - complete your booking&rdquo;</strong> email.
                    Everyone else on the interest list gets a <strong>reserve list</strong> email (their position is never revealed).
                    Announcing opens booking for picked members.
                  </p>

                  {/* Early announce warning */}
                  {preview && !preview.outing.deadlinePassed && (
                    <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-orange-600 mt-0.5 flex-shrink-0" />
                      <p className="text-orange-800 text-sm">
                        The interest deadline hasn&apos;t passed yet. Announcing now will lock interest registration for everyone.
                      </p>
                    </div>
                  )}

                  {/* Price missing - blocks a real announce */}
                  {preview && preview.outing.priceMissing && (
                    <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" />
                      <p className="text-red-800 text-sm">
                        The member price is still TBC. Set it via <strong>Edit Outing</strong> before announcing - picked members are asked to book and pay. (Test emails still work.)
                      </p>
                    </div>
                  )}

                  {/* No picks warning */}
                  {preview && preview.pickedCount === 0 && (
                    <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" />
                      <p className="text-red-800 text-sm">
                        No members have been picked yet - pick the team before announcing.
                      </p>
                    </div>
                  )}

                  {/* Custom message */}
                  <div className="space-y-2">
                    <Label htmlFor="team-custom-message" className="text-sm font-medium text-gray-700">
                      Optional message from the captain (added to both emails)
                    </Label>
                    <Textarea
                      id="team-custom-message"
                      placeholder="e.g. Meet at the clubhouse at 8:30am sharp..."
                      value={customMessage}
                      onChange={(e) => setCustomMessage(e.target.value)}
                      rows={3}
                      style={{ fontSize: '16px' }}
                    />
                  </div>

                  {/* Preview Section */}
                  {isLoadingPreview ? (
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 flex items-center justify-center">
                      <Loader2 className="w-5 h-5 animate-spin text-gray-400 mr-2" />
                      <span className="text-gray-500">Loading preview...</span>
                    </div>
                  ) : preview ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-center">
                          <p className="text-gray-600 text-xs mb-1">&ldquo;You&apos;re in&rdquo; emails</p>
                          <p className="text-2xl font-bold text-green-700">{preview.willReceivePicked}</p>
                          {preview.alreadySentPicked > 0 && (
                            <p className="text-[11px] text-amber-600 mt-0.5">{preview.alreadySentPicked} already sent</p>
                          )}
                        </div>
                        <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 text-center">
                          <p className="text-gray-600 text-xs mb-1">Reserve list emails</p>
                          <p className="text-2xl font-bold text-gray-700">{preview.willReceiveReserve}</p>
                          {preview.alreadySentReserve > 0 && (
                            <p className="text-[11px] text-amber-600 mt-0.5">{preview.alreadySentReserve} already sent</p>
                          )}
                        </div>
                      </div>

                      {alreadySentTotal > 0 && (
                        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-2">
                          <div className="flex items-start gap-2">
                            <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5" />
                            <p className="text-amber-700 text-sm">
                              {alreadySentTotal} member{alreadySentTotal !== 1 ? 's have' : ' has'} already been notified and will be skipped - only new picks and reserves receive emails.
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
                                Reset &amp; Send to All Again
                              </>
                            )}
                          </Button>
                        </div>
                      )}

                      {/* Email template preview */}
                      <div className="border border-gray-200 rounded-lg overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setShowEmailPreview(!showEmailPreview)}
                          className="w-full px-4 py-2.5 bg-gray-50 text-left text-sm font-medium text-gray-700 hover:bg-gray-100"
                        >
                          {showEmailPreview ? 'Hide' : 'Show'} email preview
                        </button>
                        {showEmailPreview && (
                          <div className="p-3 space-y-2">
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => setPreviewTemplate('picked')}
                                className={`flex-1 px-3 py-1.5 rounded-md text-xs font-medium ${
                                  previewTemplate === 'picked' ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-600'
                                }`}
                              >
                                Picked email
                              </button>
                              <button
                                type="button"
                                onClick={() => setPreviewTemplate('reserve')}
                                className={`flex-1 px-3 py-1.5 rounded-md text-xs font-medium ${
                                  previewTemplate === 'reserve' ? 'bg-gray-600 text-white' : 'bg-gray-100 text-gray-600'
                                }`}
                              >
                                Reserve email
                              </button>
                            </div>
                            <iframe
                              title="Email preview"
                              srcDoc={previewTemplate === 'picked' ? preview.pickedEmailPreview.html : preview.reserveEmailPreview.html}
                              className="w-full h-96 border border-gray-200 rounded bg-white"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  ) : null}

                  {/* Test Mode Toggle */}
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <FlaskConical className="w-4 h-4 text-purple-600" />
                        <Label htmlFor="test-mode-team" className="text-sm font-medium text-gray-700 cursor-pointer">
                          Test Mode
                        </Label>
                      </div>
                      <button
                        type="button"
                        id="test-mode-team"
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
                        <Label htmlFor="test-email-team" className="text-xs text-gray-500">
                          Send both templates to a single email (no logging, doesn&apos;t announce):
                        </Label>
                        <Input
                          id="test-email-team"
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
                (isTestMode
                  ? !testEmail || !testEmail.includes('@')
                  : (!preview || preview.pickedCount === 0 || willReceiveTotal === 0 || preview.outing.priceMissing))
              }
              className={isTestMode ? 'bg-purple-600 hover:bg-purple-700 text-white' : 'bg-amber-600 hover:bg-amber-700 text-white'}
            >
              {isSending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Sending...
                </>
              ) : isTestMode ? (
                <>
                  <FlaskConical className="w-4 h-4 mr-2" />
                  Send Test Emails
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 mr-2" />
                  Announce to {willReceiveTotal} Member{willReceiveTotal !== 1 ? 's' : ''}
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
