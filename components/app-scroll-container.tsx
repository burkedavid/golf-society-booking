'use client'

import { usePathname } from 'next/navigation'
import { useLayoutEffect, useRef } from 'react'

export function AppScrollContainer({ children }: { children: React.ReactNode }) {
  const path = usePathname()
  const scroll = useRef<HTMLDivElement>(null)
  const admin = path.startsWith('/admin')
  useLayoutEffect(() => {
    if (!admin && scroll.current) scroll.current.scrollTop = 0
  }, [admin, path])

  return (
    <div ref={scroll} className={`pwa-scroll-container${admin ? '' : ' member-shell'}`}>
      {children}
    </div>
  )
}
