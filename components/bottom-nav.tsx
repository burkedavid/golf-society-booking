'use client'

import { useState, useEffect } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { DashboardLink } from './dashboard-link'
import { useSession } from 'next-auth/react'
import { Users, Trophy, TrendingUp, Home, Flag, CalendarCheck } from 'lucide-react'

export function BottomNav() {
  const { data: session } = useSession()
  const pathname = usePathname()
  const view = useSearchParams().get('view')
  const [loadingHref, setLoadingHref] = useState<string | null>(null)

  // Show for members, OR for admins when on member pages (not /admin/*)
  const isOnAdminPages = pathname.startsWith('/admin')
  const visible = !!session && !(session.user.role === 'admin' && isOnAdminPages)

  // Reset loading state when pathname changes (navigation complete)
  useEffect(() => {
    setLoadingHref(null)
  }, [pathname, view])

  // Tell the scroll container to reserve room for the bar (see globals.css)
  useEffect(() => {
    if (!visible) return
    document.documentElement.setAttribute('data-bottom-nav', '')
    return () => document.documentElement.removeAttribute('data-bottom-nav')
  }, [visible])

  if (!visible) {
    return null
  }

  const bookings = pathname.startsWith('/manage-booking') || pathname.startsWith('/book/') ||
    (pathname === '/dashboard' && (view === 'outings' || view === 'bookings' || view === 'events'))
  const tabs = [
    { href: '/dashboard', icon: Home, label: 'Home', active: pathname === '/dashboard' && !bookings },
    { href: '/dashboard?view=outings', icon: CalendarCheck, label: 'Bookings', active: bookings },
    { href: '/matchplay', icon: Trophy, label: 'Compete', active: pathname.startsWith('/matchplay') },
    { href: '/casual-rounds', icon: Flag, label: 'Casual', active: pathname.startsWith('/casual-rounds') },
    { href: '/member/my-golf', icon: TrendingUp, label: 'My Golf', active: pathname.startsWith('/member/my-golf') || pathname.startsWith('/member/scorecard') || pathname.startsWith('/outings/') },
    { href: '/member/directory', icon: Users, label: 'Members', active: pathname.startsWith('/member/directory') },
  ]

  return (
    <nav
      data-bottom-nav-bar
      data-testid="bottom-nav"
      aria-label="Member navigation"
      className="member-nav fixed bottom-0 left-0 right-0 z-40 border-t border-club-line bg-white desk:hidden"
      style={{
        touchAction: 'none',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        WebkitTransform: 'translateZ(0)',
        transform: 'translateZ(0)',
      }}
      onTouchMove={(e) => e.stopPropagation()}
    >
      <div className="member-nav-inner">
        {tabs.map(({ href, label, icon: Icon, active }) => {
          const NavLink = href.startsWith('/dashboard') ? DashboardLink : Link
          return (
            <NavLink key={href} href={href} aria-current={active ? 'page' : undefined} aria-busy={href === loadingHref}
              onClick={() => { if (!active) setLoadingHref(href) }}>
              <Icon aria-hidden />
              {label}
            </NavLink>
          )
        })}
      </div>
    </nav>
  )
}
