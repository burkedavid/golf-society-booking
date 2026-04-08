'use client'

import { useEffect } from 'react'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('Global error:', error)
  }, [error])

  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>IGSS - Temporarily Unavailable</title>
      </head>
      <body style={{ margin: 0, fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif' }}>
        <div style={{
          minHeight: '100vh',
          background: 'linear-gradient(135deg, #f0fdf4, #ffffff, #ecfdf5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
        }}>
          <div style={{ maxWidth: '360px', width: '100%', textAlign: 'center' }}>
            <div style={{ fontSize: '48px', marginBottom: '24px' }}>{'\u26f3'}</div>

            <h1 style={{ fontSize: '20px', fontWeight: 700, color: '#111827', marginBottom: '12px' }}>
              Temporarily Unavailable
            </h1>

            <p style={{ fontSize: '14px', color: '#4b5563', lineHeight: 1.6, marginBottom: '24px' }}>
              The server is waking up — this usually takes a few seconds. Tap the button below to try again.
            </p>

            <button
              onClick={() => reset()}
              style={{
                width: '100%',
                backgroundColor: '#059669',
                color: '#ffffff',
                fontWeight: 600,
                fontSize: '16px',
                padding: '14px 24px',
                border: 'none',
                borderRadius: '12px',
                cursor: 'pointer',
                minHeight: '48px',
              }}
            >
              Try Again
            </button>

            <div style={{ marginTop: '16px' }}>
              <a
                href="/"
                style={{
                  display: 'inline-block',
                  color: '#047857',
                  fontSize: '14px',
                  fontWeight: 500,
                  textDecoration: 'none',
                  padding: '10px',
                  minHeight: '44px',
                  lineHeight: '24px',
                }}
              >
                Go to Home
              </a>
            </div>

            {error.digest && (
              <p style={{ fontSize: '12px', color: '#9ca3af', marginTop: '16px' }}>
                Ref: {error.digest}
              </p>
            )}
          </div>
        </div>
      </body>
    </html>
  )
}
