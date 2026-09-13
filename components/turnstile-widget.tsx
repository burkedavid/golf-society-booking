'use client'

import { useEffect, useRef } from 'react'
import Script from 'next/script'

interface TurnstileWidgetProps {
  siteKey: string
  onVerify: (token: string) => void
  onExpire?: () => void
  onError?: (error: string) => void
  theme?: 'light' | 'dark' | 'auto'
  size?: 'normal' | 'compact'
}

declare global {
  interface Window {
    turnstile: {
      render: (container: string | HTMLElement, options: any) => string
      reset: (widgetId: string) => void
      remove: (widgetId: string) => void
    }
    onTurnstileLoad?: () => void
  }
}

export function TurnstileWidget({
  siteKey,
  onVerify,
  onExpire,
  onError,
  theme = 'light',
  size = 'normal',
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const widgetIdRef = useRef<string | null>(null)
  const scriptLoadedRef = useRef(false)
  const renderedRef = useRef(false)

  // Use refs to store callbacks so widget doesn't re-render when they change
  const onVerifyRef = useRef(onVerify)
  const onExpireRef = useRef(onExpire)
  const onErrorRef = useRef(onError)

  // Update refs when callbacks change (without triggering re-render)
  useEffect(() => {
    onVerifyRef.current = onVerify
    onExpireRef.current = onExpire
    onErrorRef.current = onError
  }, [onVerify, onExpire, onError])

  // Load timeout: fire onError('timeout') once if the widget hasn't rendered within 15s of mount
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const clearLoadTimeout = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
  }

  const renderWidget = () => {
    if (!containerRef.current || !window.turnstile || widgetIdRef.current || renderedRef.current) {
      return
    }

    try {
      renderedRef.current = true
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        callback: (token: string) => onVerifyRef.current(token),
        'expired-callback': () => onExpireRef.current?.(),
        'error-callback': (error: string) => onErrorRef.current?.(error),
        theme,
        size,
      })
      clearLoadTimeout()
    } catch (error) {
      console.error('Failed to render Turnstile widget:', error)
      renderedRef.current = false
      clearLoadTimeout()
      onErrorRef.current?.('render-failed')
    }
  }

  useEffect(() => {
    // Start the load timeout before attempting to render
    timeoutRef.current = setTimeout(() => {
      timeoutRef.current = null
      if (!widgetIdRef.current) {
        onErrorRef.current?.('timeout')
      }
    }, 15000)

    // If script already loaded, render immediately
    if (window.turnstile && !renderedRef.current) {
      renderWidget()
    }

    // Also set up the global callback in case the script loads after mount
    const prevCallback = window.onTurnstileLoad
    window.onTurnstileLoad = () => {
      prevCallback?.()
      renderWidget()
    }

    // Cleanup on unmount
    return () => {
      clearLoadTimeout()
      window.onTurnstileLoad = prevCallback
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current)
        } catch (e) {
          // Widget might already be removed
        }
        widgetIdRef.current = null
        renderedRef.current = false
      }
    }
  }, [siteKey, theme, size]) // Only re-render if these change, not callbacks

  const handleScriptLoad = () => {
    scriptLoadedRef.current = true
    renderWidget()
  }

  const handleScriptError = () => {
    clearLoadTimeout()
    onErrorRef.current?.('script-failed')
  }

  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onTurnstileLoad&render=explicit"
        strategy="afterInteractive"
        onLoad={handleScriptLoad}
        onError={handleScriptError}
      />
      <div
        ref={containerRef}
        className="flex justify-center my-4"
      />
    </>
  )
}
