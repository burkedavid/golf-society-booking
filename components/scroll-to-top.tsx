'use client'

import { useEffect } from 'react'

/**
 * Scrolls the page to the top on mount.
 * Used to fix mobile PWA issue where keyboard-induced scroll offset
 * persists after login navigation.
 */
export function ScrollToTop() {
  useEffect(() => {
    // Reset scroll position on mount
    window.scrollTo(0, 0)

    // Also reset the document element and body for iOS Safari
    document.documentElement.scrollTop = 0
    document.body.scrollTop = 0
  }, [])

  return null
}
