'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Send, RotateCcw, XCircle, Loader2, Mail, Clock, CheckCircle2, AlertCircle, Copy, Check, MessageCircle, Phone, Share2 } from 'lucide-react'
import { useToast } from '@/components/ui/use-toast'
import { formatDistanceToNow } from 'date-fns'

interface Invite {
  id: string
  email: string
  name: string | null
  status: string
  expiresAt: string
  usedAt: string | null
  resentAt: string | null
  resentCount: number
  createdAt: string
  createdByAdminId: string | null
}

export function AdminInvitesClient() {
  const [invites, setInvites] = useState<Invite[]>([])
  const [shareState, setShareState] = useState<{ url: string; email: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const { toast } = useToast()

  const fetchInvites = async () => {
    try {
      const response = await fetch('/api/admin/invites')
      if (response.ok) {
        const data = await response.json()
        setInvites(data.invites)
      }
    } catch (error) {
      console.error('Failed to fetch invites:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchInvites()
  }, [])

  const handleResend = async (id: string, email: string) => {
    setActionLoading(id)
    try {
      const response = await fetch(`/api/admin/invites/${id}/resend`, { method: 'POST' })
      if (response.ok) {
        const data = await response.json()
        toast({ title: 'Invite resent', description: 'Email sent. You can also share via WhatsApp/SMS.' })
        // Open share dialog with the fresh link
        if (data.inviteUrl) {
          setShareState({ url: data.inviteUrl, email })
          setCopied(false)
        }
        fetchInvites()
      } else {
        const data = await response.json()
        toast({ title: 'Error', description: data.error, variant: 'destructive' })
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to resend invite', variant: 'destructive' })
    } finally {
      setActionLoading(null)
    }
  }

  const shareMessage = shareState
    ? `You've been invited to join the Irish Golf Society Scotland. Click this link to sign up (valid 7 days):\n\n${shareState.url}`
    : ''

  const handleCopy = async () => {
    if (!shareState) return
    try {
      await navigator.clipboard.writeText(shareState.url)
      setCopied(true)
      toast({ title: 'Link copied' })
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast({ title: 'Could not copy', variant: 'destructive' })
    }
  }

  const handleWhatsApp = () => {
    if (!shareState) return
    window.open(`https://wa.me/?text=${encodeURIComponent(shareMessage)}`, '_blank')
  }

  const handleSms = () => {
    if (!shareState) return
    window.location.href = `sms:?body=${encodeURIComponent(shareMessage)}`
  }

  const handleNativeShare = async () => {
    if (!shareState) return
    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        await navigator.share({
          title: 'Irish Golf Society Scotland - Invitation',
          text: shareMessage,
          url: shareState.url,
        })
      } catch { /* cancelled */ }
    } else {
      handleCopy()
    }
  }

  const hasNativeShare = typeof navigator !== 'undefined' && 'share' in navigator

  const handleRevoke = async (id: string) => {
    setActionLoading(id)
    try {
      const response = await fetch(`/api/admin/invites/${id}`, { method: 'DELETE' })
      if (response.ok) {
        toast({ title: 'Invite revoked', description: 'The invitation has been revoked' })
        fetchInvites()
      } else {
        const data = await response.json()
        toast({ title: 'Error', description: data.error, variant: 'destructive' })
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to revoke invite', variant: 'destructive' })
    } finally {
      setActionLoading(null)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 border border-yellow-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 bg-yellow-500 rounded-full animate-pulse"></span>
            Pending
          </span>
        )
      case 'used':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 border border-green-200 whitespace-nowrap">
            <CheckCircle2 className="w-3 h-3" />
            Used
          </span>
        )
      case 'expired':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600 border border-gray-200 whitespace-nowrap">
            <Clock className="w-3 h-3" />
            Expired
          </span>
        )
      case 'revoked':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800 border border-red-200 whitespace-nowrap">
            <XCircle className="w-3 h-3" />
            Revoked
          </span>
        )
      default:
        return null
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-green-600" />
      </div>
    )
  }

  if (invites.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Mail className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-1">No invites yet</h3>
          <p className="text-gray-500 text-sm">
            Use the &quot;Invite&quot; button on the Members page to send an invitation.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-3">
      {invites.map((invite) => (
        <Card key={invite.id} className="overflow-hidden">
          <CardContent className="p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium text-gray-900 truncate">{invite.email}</span>
                  {getStatusBadge(invite.status)}
                </div>
                {invite.name && (
                  <p className="text-sm text-gray-600 mt-0.5">{invite.name}</p>
                )}
                <div className="flex items-center gap-x-3 gap-y-0.5 mt-1 text-xs text-gray-500 flex-wrap">
                  <span>Sent {formatDistanceToNow(new Date(invite.createdAt), { addSuffix: true })}</span>
                  {invite.status === 'pending' && (
                    <span>Expires {formatDistanceToNow(new Date(invite.expiresAt), { addSuffix: true })}</span>
                  )}
                  {invite.resentCount > 0 && (
                    <span>Resent {invite.resentCount}x</span>
                  )}
                  {invite.usedAt && (
                    <span>Used {formatDistanceToNow(new Date(invite.usedAt), { addSuffix: true })}</span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                {(invite.status === 'pending' || invite.status === 'expired') && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleResend(invite.id, invite.email)}
                    disabled={actionLoading === invite.id}
                    className="h-8"
                  >
                    {actionLoading === invite.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <>
                        <RotateCcw className="w-3.5 h-3.5 mr-1" />
                        Resend &amp; Share
                      </>
                    )}
                  </Button>
                )}
                {invite.status === 'pending' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleRevoke(invite.id)}
                    disabled={actionLoading === invite.id}
                    className="h-8 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
                  >
                    {actionLoading === invite.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <>
                        <XCircle className="w-3.5 h-3.5 mr-1" />
                        Revoke
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      ))}

      {/* Share invite link dialog — opens after resend so admin can share via WhatsApp/SMS if email fails */}
      <Dialog open={!!shareState} onOpenChange={(open) => { if (!open) setShareState(null) }}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="flex items-center text-xl">
              <Share2 className="w-5 h-5 mr-2 text-amber-600" />
              Share Invite Link
            </DialogTitle>
            <DialogDescription>
              Email sent to <strong>{shareState?.email}</strong>. If they don&apos;t receive it (common with Yahoo),
              share the link below via WhatsApp, SMS or any messaging app.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Input
                readOnly
                value={shareState?.url || ''}
                className="text-xs font-mono bg-gray-50"
                style={{ fontSize: '12px' }}
                onClick={(e) => (e.target as HTMLInputElement).select()}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleWhatsApp}
                className="h-11 bg-green-50 hover:bg-green-100 border-green-200 text-green-800"
              >
                <MessageCircle className="w-4 h-4 mr-2" />
                WhatsApp
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleSms}
                className="h-11 bg-blue-50 hover:bg-blue-100 border-blue-200 text-blue-800"
              >
                <Phone className="w-4 h-4 mr-2" />
                Text (SMS)
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" onClick={handleCopy} className="h-11">
                {copied ? <Check className="w-4 h-4 mr-2 text-green-600" /> : <Copy className="w-4 h-4 mr-2" />}
                {copied ? 'Copied!' : 'Copy link'}
              </Button>
              {hasNativeShare && (
                <Button type="button" variant="outline" onClick={handleNativeShare} className="h-11">
                  <Share2 className="w-4 h-4 mr-2" />
                  More…
                </Button>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              className="bg-amber-600 hover:bg-amber-700"
              onClick={() => setShareState(null)}
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
