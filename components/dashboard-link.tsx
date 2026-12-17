'use client'

import type { ComponentProps } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

// Home, Events and My Bookings share one server payload. Switch views locally
// and keep the URL and browser Back button in sync with useSearchParams.
export function DashboardLink({ href, ...props }: Omit<ComponentProps<typeof Link>, 'href' | 'onNavigate'> & { href: string }) {
  const pathname = usePathname()
  return (
    <Link {...props} href={href} onNavigate={event => {
      if (pathname !== '/dashboard') return
      event.preventDefault()
      if (location.pathname + location.search !== href) window.history.pushState(null, '', href)
    }} />
  )
}
