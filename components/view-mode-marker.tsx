'use client'

import { useEffect } from 'react'

/**
 * Remembers which side of the app (admin or member) the user was last on, so
 * opening the PWA at "/" returns an admin to where they left off instead of
 * always landing on the admin dashboard. Read server-side in app/page.tsx.
 */
export function ViewModeMarker({ mode }: { mode: 'admin' | 'member' }) {
  useEffect(() => {
    document.cookie = `lastView=${mode}; path=/; max-age=31536000; samesite=lax`
  }, [mode])
  return null
}
