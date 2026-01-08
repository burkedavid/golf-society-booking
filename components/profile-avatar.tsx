'use client'

import Image from 'next/image'
import { cn } from '@/lib/utils'

interface ProfileAvatarProps {
  user: {
    name: string
    profileImageUrl?: string | null
  }
  size?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
  onClick?: () => void
}

const sizeClasses = {
  sm: 'w-8 h-8 text-xs',      // 32px - Header, lists
  md: 'w-10 h-10 text-sm',    // 40px - Cards
  lg: 'w-16 h-16 text-xl',    // 64px - Profile page
  xl: 'w-32 h-32 text-4xl',   // 128px - Profile edit
}

const imageSizes = {
  sm: 32,
  md: 40,
  lg: 64,
  xl: 128,
}

// Generate initials from name
function getInitials(name: string): string {
  const parts = name.trim().split(' ').filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0][0].toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

// Generate a consistent gradient based on the name
function getGradientFromName(name: string): string {
  const gradients = [
    'from-green-400 to-blue-500',
    'from-purple-400 to-pink-500',
    'from-yellow-400 to-orange-500',
    'from-cyan-400 to-teal-500',
    'from-red-400 to-rose-500',
    'from-indigo-400 to-purple-500',
    'from-emerald-400 to-green-500',
    'from-blue-400 to-indigo-500',
  ]

  // Simple hash based on name characters
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash)
  }

  return gradients[Math.abs(hash) % gradients.length]
}

export function ProfileAvatar({ user, size = 'md', className, onClick }: ProfileAvatarProps) {
  const initials = getInitials(user.name)
  const gradient = getGradientFromName(user.name)
  const imageSize = imageSizes[size]

  const clickableClasses = onClick && user.profileImageUrl
    ? 'cursor-pointer hover:ring-2 hover:ring-emerald-400 transition-all'
    : ''

  if (user.profileImageUrl) {
    return (
      <div
        data-testid="profile-avatar"
        className={cn(
          'relative rounded-full overflow-hidden flex-shrink-0',
          sizeClasses[size],
          clickableClasses,
          className
        )}
        onClick={onClick}
      >
        <Image
          src={user.profileImageUrl}
          alt={`${user.name}'s profile photo`}
          width={imageSize}
          height={imageSize}
          className="object-cover w-full h-full"
          unoptimized // Vercel Blob URLs are already optimized
        />
      </div>
    )
  }

  // Fallback to initials with gradient
  return (
    <div
      data-testid="profile-avatar"
      className={cn(
        'rounded-full flex items-center justify-center font-bold text-white flex-shrink-0',
        `bg-gradient-to-br ${gradient}`,
        sizeClasses[size],
        className
      )}>
      {initials}
    </div>
  )
}
