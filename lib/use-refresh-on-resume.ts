'use client'

import { useEffect, useRef } from 'react'

/**
 * Refresh a screen when the app comes back to the foreground.
 *
 * An installed iPhone app keeps the page exactly as it was when backgrounded and has
 * no pull-to-refresh, so after switching to WhatsApp and back members and admins were
 * looking at stale bookings. This calls `onResume` when the page becomes visible again
 * after at least `minAwayMs` hidden, or is restored from the back/forward cache.
 *
 * It skips the refresh while a dialog is open (an admin may be mid-edit); the caller
 * can veto further via its own `onResume` logic. Do not use it on pages holding an
 * unsaved form - a refresh there would wipe what the user typed.
 */
export function useRefreshOnResume(onResume: () => void, { minAwayMs = 15000 }: { minAwayMs?: number } = {}) {
  const callback = useRef(onResume)
  callback.current = onResume

  useEffect(() => {
    let hiddenAt: number | null = document.visibilityState === 'hidden' ? Date.now() : null

    const fire = () => {
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return
      callback.current()
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now()
      } else if (hiddenAt !== null) {
        const away = Date.now() - hiddenAt
        hiddenAt = null
        if (away >= minAwayMs) fire()
      }
    }
    const onPageShow = (e: PageTransitionEvent) => {
      // Restored from the back/forward cache: Next's router discards a soft refresh made
      // here (verified), so reload the page. Rare - an app switch arrives as visibilitychange.
      if (e.persisted && !document.querySelector('[role="dialog"], [role="alertdialog"]')) window.location.reload()
    }

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [minAwayMs])
}
