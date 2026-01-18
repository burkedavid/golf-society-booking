'use client'

import { useState, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { LayoutDashboard, Users, Trophy, PlusCircle, Flag, Scissors, Loader2, Home } from 'lucide-react'

export function AdminBottomNav() {
  const { data: session } = useSession()
  const pathname = usePathname()
  const [loadingHref, setLoadingHref] = useState<string | null>(null)

  // Reset loading state when pathname changes (navigation complete)
  useEffect(() => {
    setLoadingHref(null)
  }, [pathname])

  // Only show for logged-in admin users
  if (!session || session.user.role !== 'admin') {
    return null
  }

  const navItems = [
    { href: '/dashboard', icon: Home, label: 'Member' },
    { href: '/admin/dashboard', icon: LayoutDashboard, label: 'Admin' },
    { href: '/admin/members', icon: Users, label: 'Members' },
    { href: '/admin/outings/create', icon: PlusCircle, label: 'Create' },
    { href: '/admin/competitions', icon: Trophy, label: 'Compete' },
    { href: '/admin/cuts', icon: Scissors, label: 'Cuts' },
  ]

  const handleNavClick = (href: string, isActive: boolean) => {
    // Only show loading if navigating to a different page
    if (!isActive) {
      setLoadingHref(href)
    }
  }

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-[100] sm:hidden safe-bottom pointer-events-auto transform-gpu"
      style={{ touchAction: 'none' }}
      onTouchMove={(e) => e.stopPropagation()}
    >
      <div className="flex justify-around items-center h-16">
        {navItems.map((item) => {
          const isActive = pathname === item.href ||
            (item.href !== '/admin/dashboard' && item.href !== '/dashboard' && pathname.startsWith(item.href))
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
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : (
                <Icon className={`w-6 h-6 ${isActive ? 'stroke-[2.5]' : ''}`} />
              )}
              <span className={`text-[11px] mt-1 ${isActive || isLoading ? 'font-semibold' : ''}`}>
                {item.label}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
