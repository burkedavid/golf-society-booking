'use client'

import { useState, useRef, useEffect } from 'react'
import { Check, Copy } from 'lucide-react'

export function TransferReference({ reference }: { reference: string }) {
  const [feedback, setFeedback] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => () => clearTimeout(timer.current), [])

  async function copy() {
    try {
      await navigator.clipboard.writeText(reference)
      setFeedback('Copied')
    } catch {
      setFeedback('Select to copy')
    }
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setFeedback(''), 2500)
  }

  return (
    <button type="button" onClick={copy} aria-label={`Copy transfer reference ${reference}`}
      className="mb-3 flex min-h-11 w-full flex-wrap items-center justify-between gap-x-2 text-sm text-club-muted">
      <span aria-live="polite">{feedback || 'Transfer reference'}</span>
      <span className="flex select-all items-center gap-2 break-all font-mono text-club-ink">
        {reference}
        {feedback === 'Copied' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      </span>
    </button>
  )
}
