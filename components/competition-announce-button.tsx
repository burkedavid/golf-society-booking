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
import { Megaphone, Loader2, CheckCircle, AlertTriangle, Send, Users, Calendar, Clock, FlaskConical, RotateCcw, Bell, GitBranch } from 'lucide-react'
import { formatDateUK } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { EmailPreviewEditor } from '@/components/email-preview-editor'

interface CompetitionAnnounceButtonProps {
  competition: {
    id: string
    name: string
    startDate: string
    entryDeadline: string
    status: string
    drawGeneratedAt: string | null
  }
}

interface PreviewData {
  competition: {
    id: string
    name: string
    status: string
    startDate: string
    entryDeadline: string
  }
  totalMembers: number
  alreadySentCount: number
  willReceiveCount: number
  currentEntries: number
  enteredCount: number
}

interface SendResult {
  sent: number
  failed: number
  skipped: number
  isTest?: boolean
}

export function CompetitionAnnounceButton({ competition }: CompetitionAnnounceButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isLoadingPreview, setIsLoadingPreview] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [preview, setPreview] = useState<PreviewData | null>(null)
  const [result, setResult] = useState<SendResult | null>(null)
  const [error, setError] = useState('')
  const [isTestMode, setIsTestMode] = useState(false)
  const [testEmail, setTestEmail] = useState('')
  const [isResetting, setIsResetting] = useState(false)
  const [emailType, setEmailType] = useState<'announcement' | 'reminder' | 'draw_made'>('announcement')
  const [customSubject, setCustomSubject] = useState('')
  const [customMessage, setCustomMessage] = useState('')
  const [previewHtml, setPreviewHtml] = useState<string | null>(null)
  const [isLoadingEmailPreview, setIsLoadingEmailPreview] = useState(false)
  const router = useRouter()

  // Fetch preview when dialog opens or type changes
  useEffect(() => {
    if (isOpen && !result) {
      fetchPreview()
    }
  }, [isOpen, emailType])

  useEffect(() => {
    setPreviewHtml(null)
  }, [emailType])

  const fetchPreview = async () => {
    setIsLoadingPreview(true)
    setError('')
    try {
      const response = await fetch(`/api/admin/competitions/${competition.id}/announce?type=${emailType}`)
      if (response.ok) {
        const data = await response.json()
        setPreview(data)
        if (data.emailPreview) {
          setPreviewHtml(data.emailPreview.html)
          // Don't pre-populate subject for draw emails — each email has a unique
          // subject with the opponent's name, and the preview uses a sample name
          if (emailType !== 'draw_made') {
            setCustomSubject(data.emailPreview.subject)
          } else {
            setCustomSubject('')
          }
        }
      } else {
        const errorData = await response.json()
        setError(errorData.error || 'Failed to load preview')
      }
    } catch {
      setError('Failed to load preview')
    } finally {
      setIsLoadingPreview(false)
    }
  }

  const handleRequestPreview = async () => {
    setIsLoadingEmailPreview(true)
    try {
      const templateMap: Record<string, string> = {
        announcement: 'competition_announce',
        reminder: 'competition_remind',
        draw_made: 'competition_draw',
      }
      const response = await fetch('/api/admin/email-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateType: templateMap[emailType],
          entityId: competition.id,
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
      const response = await fetch(`/api/admin/competitions/${competition.id}/announce`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: emailType,
          ...(isTestMode ? { testEmail } : {}),
          customSubject: customSubject || undefined,
          customMessage: customMessage || undefined,
        })
      })

      if (response.ok) {
        const data = await response.json()
        setResult({ ...data.results, isTest: data.isTest })

        setTimeout(() => {
          handleOpenChange(false)
          router.refresh()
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
      const response = await fetch(`/api/admin/competitions/${competition.id}/announce`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: emailType })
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
      setEmailType('announcement')
      setCustomSubject('')
      setCustomMessage('')
      setPreviewHtml(null)
    }
  }

  const isAnnouncement = emailType === 'announcement'
  const isDraw = emailType === 'draw_made'
  const accentColor = isDraw ? 'emerald' : isAnnouncement ? 'indigo' : 'amber'

  return (
    <TooltipProvider>
      <AlertDialog open={isOpen} onOpenChange={handleOpenChange}>
        <Tooltip>
          <TooltipTrigger asChild>
            <AlertDialogTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="bg-white/10 border-white/30 text-white hover:bg-white/20 h-8 px-2 sm:px-3"
              >
                <Megaphone className="w-4 h-4 sm:mr-1" />
                <span className="hidden sm:inline">Announce</span>
              </Button>
            </AlertDialogTrigger>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <p>Email members about this competition</p>
          </TooltipContent>
        </Tooltip>

        <AlertDialogContent className="sm:max-w-[600px]">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center text-xl">
              <Megaphone className="w-5 h-5 mr-2 text-indigo-600" />
              Competition Emails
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
                          {result.isTest ? 'Test Email Sent!' : `${isDraw ? 'Draw Notifications' : isAnnouncement ? 'Announcements' : 'Reminders'} Sent!`}
                        </p>
                        <p className={`${result.isTest ? 'text-purple-700' : 'text-green-700'} text-sm mt-1`}>
                          {result.isTest ? (
                            <>Test email sent to {testEmail}</>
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
                    {/* Type Toggle */}
                    <div className="flex gap-2 p-1 bg-gray-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setEmailType('announcement')}
                        className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                          isAnnouncement
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'text-gray-600 hover:text-gray-900'
                        }`}
                      >
                        <Megaphone className="w-4 h-4" />
                        Announce
                      </button>
                      <button
                        type="button"
                        onClick={() => setEmailType('reminder')}
                        className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                          emailType === 'reminder'
                            ? 'bg-amber-600 text-white shadow-sm'
                            : 'text-gray-600 hover:text-gray-900'
                        }`}
                      >
                        <Bell className="w-4 h-4" />
                        Reminder
                      </button>
                      <button
                        type="button"
                        onClick={() => setEmailType('draw_made')}
                        disabled={!competition.drawGeneratedAt}
                        className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                          isDraw
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : !competition.drawGeneratedAt
                              ? 'text-gray-400 cursor-not-allowed'
                              : 'text-gray-600 hover:text-gray-900'
                        }`}
                      >
                        <GitBranch className="w-4 h-4" />
                        Draw
                      </button>
                    </div>

                    {/* Competition Summary */}
                    <div className={`${isDraw ? 'bg-emerald-50 border-emerald-200' : isAnnouncement ? 'bg-indigo-50 border-indigo-200' : 'bg-amber-50 border-amber-200'} border rounded-lg p-4`}>
                      <div className="font-semibold text-gray-900 mb-2">{competition.name}</div>
                      <div className="space-y-1 text-sm text-gray-600">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4" />
                          Starts: {new Date(competition.startDate).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
                        </div>
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4" />
                          Deadline: {formatDateUK(new Date(competition.entryDeadline))}
                        </div>
                      </div>
                    </div>

                    {/* Info about reminder mode */}
                    {emailType === 'reminder' && (
                      <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                        <p className="text-amber-800 text-sm">
                          Reminders are only sent to members who <strong>haven&apos;t entered</strong> the competition yet.
                        </p>
                      </div>
                    )}

                    {/* Info about draw mode */}
                    {isDraw && (
                      <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                        <p className="text-emerald-800 text-sm">
                          Each player receives a personalised email with their <strong>opponent&apos;s details</strong> including photo, handicap, and contact info.
                          The subject line is set automatically per player (e.g. &ldquo;You vs {'{'}opponent{'}'}&rdquo;).
                        </p>
                      </div>
                    )}

                    <EmailPreviewEditor
                      subject={isDraw ? undefined : customSubject}
                      onSubjectChange={isDraw ? undefined : setCustomSubject}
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
                            <span className="text-gray-600 flex items-center gap-2">
                              <Users className="w-4 h-4" />
                              {isDraw ? 'Players in draw:' : 'Total members:'}
                            </span>
                            <span className="font-semibold text-gray-900">{preview.totalMembers}</span>
                          </div>
                          {emailType === 'reminder' && (
                            <div className="flex justify-between items-center">
                              <span className="text-gray-600">Already entered:</span>
                              <span className="font-semibold text-green-600">{preview.enteredCount}</span>
                            </div>
                          )}
                          {preview.alreadySentCount > 0 && (
                            <div className="flex justify-between items-center">
                              <span className="text-gray-600">Already notified:</span>
                              <span className="font-semibold text-amber-600">{preview.alreadySentCount}</span>
                            </div>
                          )}
                        </div>

                        {preview.alreadySentCount > 0 && (
                          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-2">
                            <div className="flex items-start gap-2">
                              <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5" />
                              <p className="text-amber-700 text-sm">
                                {preview.alreadySentCount} member{preview.alreadySentCount !== 1 ? 's have' : ' has'} already been notified and will be skipped.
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
                                  Reset &amp; Send to All
                                </>
                              )}
                            </Button>
                          </div>
                        )}

                        <div className={`rounded-lg p-4 text-center ${isDraw ? 'bg-emerald-50 border-emerald-200' : isAnnouncement ? 'bg-indigo-50 border-indigo-200' : 'bg-amber-50 border-amber-200'} border`}>
                          <p className="text-gray-600 text-sm mb-1">
                            Will receive {isDraw ? 'draw notification' : isAnnouncement ? 'announcement' : 'reminder'}:
                          </p>
                          <p className={`text-3xl font-bold ${isDraw ? 'text-emerald-700' : isAnnouncement ? 'text-indigo-700' : 'text-amber-700'}`}>
                            {preview.willReceiveCount}
                          </p>
                          <p className="text-gray-500 text-xs mt-1">{isDraw ? 'player' : 'member'}{preview.willReceiveCount !== 1 ? 's' : ''}</p>
                        </div>
                      </div>
                    ) : null}

                    {/* Test Mode Toggle */}
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <FlaskConical className="w-4 h-4 text-purple-600" />
                          <Label htmlFor="test-mode-comp" className="text-sm font-medium text-gray-700 cursor-pointer">
                            Test Mode
                          </Label>
                        </div>
                        <button
                          type="button"
                          id="test-mode-comp"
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
                          <Label htmlFor="test-email-comp" className="text-xs text-gray-500">
                            Send to single email (no logging):
                          </Label>
                          <Input
                            id="test-email-comp"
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
                className={
                  isTestMode
                    ? 'bg-purple-600 hover:bg-purple-700 text-white'
                    : isDraw
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : isAnnouncement
                        ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                        : 'bg-amber-600 hover:bg-amber-700 text-white'
                }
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
