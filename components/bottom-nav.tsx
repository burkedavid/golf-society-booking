'use client'

import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { BookUser, Trophy, TrendingUp, User, Home } from 'lucide-react'

export function BottomNav() {
  const { data: session } = useSession()
  const pathname = usePathname()

  // Only show for logged-in non-admin users
  if (!session || session.user.role === 'admin') {
    return null
  }

  const navItems = [
    { href: '/dashboard', icon: Home, label: 'Home' },
    { href: '/matchplay', icon: Trophy, label: 'Compete' },
    { href: '/member/my-golf', icon: TrendingUp, label: 'My Golf' },
    { href: '/member/directory', icon: BookUser, label: 'Members' },
    { href: '/profile', icon: User, label: 'Profile' },
  ]

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-[100] sm:hidden safe-bottom pointer-events-auto transform-gpu"
      style={{ touchAction: 'none' }}
      onTouchMove={(e) => e.stopPropagation()}
    >
      <div className="flex justify-around items-center h-16">
        {navItems.map((item) => {
          const isActive = pathname === item.href ||
            (item.href !== '/dashboard' && pathname.startsWith(item.href))
          const Icon = item.icon

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center flex-1 h-full
                active:scale-95 active:bg-gray-100
                touch-manipulation
                transition-transform duration-75
                [-webkit-tap-highlight-color:transparent]
                ${isActive
                  ? 'text-green-600'
                  : 'text-gray-500'
                }`}
            >
              <Icon className={`w-6 h-6 ${isActive ? 'stroke-[2.5]' : ''}`} />
              <span className={`text-[11px] mt-1 ${isActive ? 'font-semibold' : ''}`}>
                {item.label}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
