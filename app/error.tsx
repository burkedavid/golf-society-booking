'use client'

import { useEffect } from 'react'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('Page error:', error)
  }, [error])

  const isDbError = error.message?.includes("Can't reach database") ||
    error.message?.includes('PrismaClient') ||
    error.message?.includes('connection')

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50 flex items-center justify-center p-6">
      <div className="max-w-sm w-full text-center space-y-6">
        <div className="text-5xl">{isDbError ? '\u26f3' : '\u26a0\ufe0f'}</div>

        <h1 className="text-xl font-bold text-gray-900">
          {isDbError ? 'Temporarily Unavailable' : 'Something Went Wrong'}
        </h1>

        <p className="text-gray-600 text-sm leading-relaxed">
          {isDbError
            ? 'The server is waking up \u2014 this usually takes a few seconds. Tap the button below to try again.'
            : 'An unexpected error occurred. Please try again.'}
        </p>

        <button
          onClick={() => reset()}
          className="w-full bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-semibold py-3.5 px-6 rounded-xl text-base transition-colors"
          style={{ minHeight: '48px' }}
        >
          Try Again
        </button>

        <a
          href="/"
          className="block text-emerald-700 text-sm font-medium py-2"
          style={{ minHeight: '44px', lineHeight: '44px' }}
        >
          Go to Home
        </a>

        {error.digest && (
          <p className="text-xs text-gray-400">Ref: {error.digest}</p>
        )}
      </div>
    </div>
  )
}
