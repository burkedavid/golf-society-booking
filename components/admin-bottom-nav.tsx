'use client'

import { useState, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { LayoutDashboard, Users, Trophy, PlusCircle, Flag, Scissors, Loader2 } from 'lucide-react'

export function AdminBottomNav() {
  const { data: session } = useSession()
  const pathname = usePathname()
  const [loadingHref, setLoadingHref] = useState<string | null>(null)

  // Only show for admins when on admin pages (/admin/*)
  const isOnAdminPages = pathname.startsWith('/admin')
  const visible = !!session && session.user.role === 'admin' && isOnAdminPages

  // Reset loading state when pathname changes (navigation complete)
  useEffect(() => {
    setLoadingHref(null)
  }, [pathname])

  // Tell the scroll container to reserve room for the bar (see globals.css)
  useEffect(() => {
    if (!visible) return
    document.documentElement.setAttribute('data-bottom-nav', '')
    return () => document.documentElement.removeAttribute('data-bottom-nav')
  }, [visible])

  if (!visible) {
    return null
  }

  const navItems = [
    { href: '/admin/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { href: '/admin/members', icon: Users, label: 'Members' },
    { href: '/admin/outings/create', icon: PlusCircle, label: 'Create' },
    { href: '/admin/competitions', icon: Trophy, label: 'Compete' },
    { href: '/admin/cuts', icon: Scissors, label: 'Cuts' },
    { href: '/admin/courses', icon: Flag, label: 'Courses' },
  ]

  const handleNavClick = (href: string, isActive: boolean) => {
    // Only show loading if navigating to a different page
    if (!isActive) {
      setLoadingHref(href)
    }
  }

  return (
    <nav
      data-bottom-nav-bar
      data-testid="admin-bottom-nav"
      className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-sm border-t border-gray-200 z-[100] desk:hidden pointer-events-auto"
      style={{
        touchAction: 'none',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        WebkitTransform: 'translateZ(0)',
        transform: 'translateZ(0)',
      }}
      onTouchMove={(e) => e.stopPropagation()}
    >
      <div className="flex justify-around items-center h-16 md:h-[4.5rem] max-w-2xl mx-auto">
        {navItems.map((item) => {
          const isActive = pathname === item.href ||
            (item.href !== '/admin/dashboard' && pathname.startsWith(item.href))
          const Icon = item.icon
          const isLoading = loadingHref === item.href

          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              onClick={() => handleNavClick(item.href, isActive)}
              className={`flex flex-col items-center justify-center flex-1 h-full
                touch-manipulation select-none cursor-pointer
                [-webkit-tap-highlight-color:transparent]
                ${isActive
                  ? 'text-green-600'
                  : isLoading
                    ? 'text-green-500'
                    : 'text-gray-500 active:text-gray-700'
                }`}
            >
              {isLoading ? (
                <Loader2 className="w-6 h-6 md:w-7 md:h-7 animate-spin" />
              ) : (
                <Icon className={`w-6 h-6 md:w-7 md:h-7 ${isActive ? 'stroke-[2.5]' : ''}`} />
              )}
              <span className={`text-[11px] md:text-xs mt-1 ${isActive || isLoading ? 'font-semibold' : ''}`}>
                {item.label}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
