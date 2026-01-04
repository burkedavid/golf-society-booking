'use client'

import { useEffect } from 'react'

/**
 * Scrolls the page to the top on mount.
 * Simple backup for edge cases - main fix is in signin page.
 */
export function ScrollToTop() {
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return null
}
