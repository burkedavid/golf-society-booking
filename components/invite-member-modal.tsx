'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog'
import { Send, Loader2, Mail, User, Copy, Check, MessageCircle, Share2, Phone } from 'lucide-react'
import { useToast } from '@/components/ui/use-toast'

export function InviteMemberModal() {
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const { toast } = useToast()

  const [email, setEmail] = useState('')
  const [name, setName] = useState('')

  // After successful invite creation, switch to share view
  const [inviteUrl, setInviteUrl] = useState<string | null>(null)
  const [sentEmail, setSentEmail] = useState('')
  const [copied, setCopied] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError('')

    try {
      const response = await fetch('/api/admin/invites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          name: name || undefined
        })
      })

      if (response.ok) {
        const data = await response.json()
        setInviteUrl(data.invite.inviteUrl)
        setSentEmail(email)
        toast({
          title: 'Invite created',
          description: `Email sent to ${email}. You can also share the link manually below.`
        })
      } else {
        const data = await response.json()
        setError(data.error || 'Failed to send invite')
      }
    } catch {
      setError('An error occurred while sending the invite')
    } finally {
      setIsLoading(false)
    }
  }

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open)
    if (open) {
      setEmail('')
      setName('')
      setError('')
      setInviteUrl(null)
      setSentEmail('')
      setCopied(false)
    }
  }

  const handleCopy = async () => {
    if (!inviteUrl) return
    try {
      await navigator.clipboard.writeText(inviteUrl)
      setCopied(true)
      toast({ title: 'Link copied', description: 'Paste it into a message or email.' })
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast({ title: 'Could not copy', description: 'Select the link manually.', variant: 'destructive' })
    }
  }

  const shareMessage = `You've been invited to join the Irish Golf Society Scotland. Click this link to sign up (valid 7 days):\n\n${inviteUrl}`

  const handleWhatsApp = () => {
    if (!inviteUrl) return
    window.open(`https://wa.me/?text=${encodeURIComponent(shareMessage)}`, '_blank')
  }

  const handleSms = () => {
    if (!inviteUrl) return
    // sms: scheme works on mobile; on desktop nothing happens
    window.location.href = `sms:?body=${encodeURIComponent(shareMessage)}`
  }

  const handleNativeShare = async () => {
    if (!inviteUrl) return
    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        await navigator.share({
          title: 'Irish Golf Society Scotland - Invitation',
          text: shareMessage,
          url: inviteUrl,
        })
      } catch {
        // User cancelled — ignore
      }
    } else {
      handleCopy()
    }
  }

  const hasNativeShare = typeof navigator !== 'undefined' && 'share' in navigator

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button size="sm" className="bg-amber-600 hover:bg-amber-700 text-white h-9 text-xs sm:text-sm">
          <Send className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 sm:mr-1.5" />
          Invite
          <span className="hidden sm:inline ml-1">New</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        {!inviteUrl ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center text-xl">
                <Send className="w-5 h-5 mr-2 text-amber-600" />
                Invite to Join
              </DialogTitle>
              <DialogDescription>
                Send an email invitation to join the Irish Golf Society Scotland. They can register even when public signup is disabled.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="invite-email" className="text-sm font-medium">Email Address *</Label>
                <div className="relative mt-1">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Mail className="h-4 w-4 text-gray-400" />
                  </div>
                  <Input
                    id="invite-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter their email address"
                    required
                    className="pl-10"
                    autoComplete="off"
                    style={{ fontSize: '16px' }}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="invite-name" className="text-sm font-medium">Name (Optional)</Label>
                <div className="relative mt-1">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <User className="h-4 w-4 text-gray-400" />
                  </div>
                  <Input
                    id="invite-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Their name (personalises the email)"
                    className="pl-10"
                    style={{ fontSize: '16px' }}
                  />
                </div>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                <p className="text-xs text-amber-700">
                  The invite link will be valid for 7 days. If email delivery fails (e.g. Yahoo often blocks ours),
                  you can share the link via WhatsApp or text after creating the invite.
                </p>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                  <p className="text-red-700 text-sm font-medium">{error}</p>
                </div>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleOpenChange(false)}
                  disabled={isLoading}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isLoading}
                  className="bg-amber-600 hover:bg-amber-700"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4 mr-2" />
                      Create Invite
                    </>
                  )}
                </Button>
              </DialogFooter>
            </form>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center text-xl">
                <Check className="w-5 h-5 mr-2 text-green-600" />
                Invite Created
              </DialogTitle>
              <DialogDescription>
                Email sent to <strong>{sentEmail}</strong>. If they don&apos;t receive it (common with Yahoo addresses),
                share the link via WhatsApp, text, or copy it directly.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              {/* Invite link */}
              <div>
                <Label className="text-sm font-medium">Invite Link</Label>
                <div className="mt-1 flex gap-2">
                  <Input
                    readOnly
                    value={inviteUrl}
                    className="text-xs font-mono bg-gray-50"
                    style={{ fontSize: '12px' }}
                    onClick={(e) => (e.target as HTMLInputElement).select()}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleCopy}
                    className="flex-shrink-0"
                  >
                    {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                  </Button>
                </div>
              </div>

              {/* Share buttons */}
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

              {hasNativeShare && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleNativeShare}
                  className="w-full h-11"
                >
                  <Share2 className="w-4 h-4 mr-2" />
                  More sharing options…
                </Button>
              )}

              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                <p className="text-xs text-amber-700">
                  <strong>Tip:</strong> WhatsApp and SMS work best on your phone. On desktop, copy the link and
                  paste it into any messaging app. Link expires in 7 days.
                </p>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                className="bg-amber-600 hover:bg-amber-700"
                onClick={() => handleOpenChange(false)}
              >
                Done
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
