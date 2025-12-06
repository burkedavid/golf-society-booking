'use client'

import { SessionProvider } from 'next-auth/react'

export function AuthProvider({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider
      refetchInterval={5 * 60}      // Check session every 5 minutes
      refetchOnWindowFocus={true}   // Check session when user returns to tab/app
    >
      {children}
    </SessionProvider>
  )
} 