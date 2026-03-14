import { useState, useEffect, useRef, useCallback } from 'react'

/**
 * Drop-in replacement for useState(false) + onOpenChange for Radix dialogs.
 * Prevents the dialog from closing when the user switches to another app
 * (e.g., WhatsApp) and returns — a common issue on mobile devices where
 * Radix fires onOpenChange(false) on focus/visibility loss.
 *
 * Usage:
 *   const [open, setOpen] = useMobileDialog()
 *   <Dialog open={open} onOpenChange={setOpen}>
 */
export function useMobileDialog(initialOpen = false): [boolean, (open: boolean) => void] {
  const [isOpen, setIsOpen] = useState(initialOpen)
  const wasHiddenRef = useRef(false)

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        wasHiddenRef.current = true
      } else {
        // Delay clearing the flag so any pending close events
        // triggered by the app-switch are still caught
        setTimeout(() => { wasHiddenRef.current = false }, 500)
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [])

  const handleOpenChange = useCallback((open: boolean) => {
    if (!open && wasHiddenRef.current) return
    setIsOpen(open)
  }, [])

  return [isOpen, handleOpenChange]
}
