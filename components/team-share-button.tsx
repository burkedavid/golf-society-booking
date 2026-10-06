'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useToast } from '@/components/ui/use-toast'
import { MessageCircle, Share2, Copy, Check } from 'lucide-react'
import { formatDateUK } from '@/lib/utils'

interface TeamShareButtonProps {
  outing: { name: string; date?: string | null; time?: string | null; venue?: string | null }
  /** Picked team in display order. Reserves are deliberately NOT included: they are private. */
  teamNames: string[]
}

/**
 * Lets the captain post the announced team into the society WhatsApp group.
 * Builds a plain-text message and hands it to WhatsApp, the native share sheet
 * (phones) or the clipboard. No reserve names or positions ever leave here.
 */
export function TeamShareButton({ outing, teamNames }: TeamShareButtonProps) {
  const { toast } = useToast()
  const [copied, setCopied] = useState(false)

  const lines = [
    `⛳ ${outing.name} - Team`,
    [outing.date ? formatDateUK(outing.date) : null, outing.time, outing.venue].filter(Boolean).join(' · '),
    '',
    ...teamNames.map((name, i) => `${i + 1}. ${name}`),
    '',
    'Picked players: please book and pay in the IGSS app to confirm your place.',
  ]
  const message = lines.filter((l, i) => !(i === 1 && l === '')).join('\n')

  const openWhatsApp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener')
  }

  const nativeShare = async () => {
    try {
      await navigator.share({ title: `${outing.name} - Team`, text: message })
    } catch (err) {
      if ((err as DOMException)?.name !== 'AbortError') copyToClipboard()
    }
  }

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(message)
      setCopied(true)
      toast({ title: 'Team list copied', description: 'Paste it into your WhatsApp group.' })
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast({ title: "Couldn't copy", description: 'Select the team list on screen and copy it manually.', variant: 'destructive' })
    }
  }

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  return (
    <div className="flex flex-wrap gap-2" data-testid="team-share">
      <Button
        type="button"
        onClick={openWhatsApp}
        className="min-h-[44px] bg-[#25D366] hover:bg-[#1ebe5d] text-white"
        data-testid="share-team-whatsapp"
      >
        <MessageCircle className="w-4 h-4 mr-2" />
        Share to WhatsApp
      </Button>
      {canNativeShare && (
        <Button type="button" variant="outline" onClick={nativeShare} className="min-h-[44px]" aria-label="Share team">
          <Share2 className="w-4 h-4 mr-2" />
          Share
        </Button>
      )}
      <Button type="button" variant="outline" onClick={copyToClipboard} className="min-h-[44px]" data-testid="share-team-copy">
        {copied ? <Check className="w-4 h-4 mr-2 text-green-600" /> : <Copy className="w-4 h-4 mr-2" />}
        {copied ? 'Copied' : 'Copy list'}
      </Button>
    </div>
  )
}
