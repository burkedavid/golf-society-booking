'use client'

import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { ClientUserMenu } from '@/components/client-user-menu'

/**
 * The one member-facing page header.
 *
 * Navigation rule (iOS-style):
 * - Top-level tab screens (Dashboard, Compete, Casual, My Golf, Members, Profile)
 *   pass NO back control - they are one tap away on the bottom tab bar.
 * - Drill-down screens pass `backHref` (or `onBack`) pointing at their PARENT,
 *   not the dashboard, plus `backLabel` naming that parent. Phones and iPads get
 *   a bare chevron; mouse-driven desktops (`desk:`) also see the label.
 *
 * Carries `app-header` so the translucent iOS status bar is padded for.
 */
export interface PageHeaderProps {
  title: React.ReactNode
  /** Shorter title for phone widths (< sm). Defaults to `title`. */
  shortTitle?: React.ReactNode
  subtitle?: React.ReactNode
  /** Icon rendered before the title (pass with its own size/colour classes). */
  icon?: React.ReactNode
  /** Parent route for drill-down screens. Omit on top-level tab screens. */
  backHref?: string
  /** Alternative to backHref when leaving needs logic (e.g. flush a save first). */
  onBack?: () => void
  /** Name of the parent screen, e.g. "Compete". Shown next to the chevron on desktop. */
  backLabel?: string
  /** Rendered before the title block (e.g. the society logo on the dashboard). */
  leading?: React.ReactNode
  /** Extra controls on the right, rendered before the user menu. */
  actions?: React.ReactNode
  /** Render the user menu / sign-out control. Default true. */
  showMenu?: boolean
  /** Tailwind max-width class. MUST match the page content width. Default max-w-4xl. */
  maxWidth?: string
  sticky?: boolean
  /** Tailwind gradient classes for non-green variants (matchplay purple, guest blue). */
  gradient?: string
  /** Compact = tighter vertical padding for scoring / leaderboard screens. */
  size?: 'default' | 'compact'
  'data-testid'?: string
}

const BACK_CLASSES =
  'flex items-center flex-shrink-0 -ml-2 h-11 pl-1 pr-2 rounded-full text-white hover:bg-white/10 active:bg-white/20 transition-colors'

export function PageHeader({
  title,
  shortTitle,
  subtitle,
  icon,
  backHref,
  onBack,
  backLabel = 'Back',
  leading,
  actions,
  showMenu = true,
  maxWidth = 'max-w-4xl',
  sticky = false,
  gradient = 'from-green-800 via-green-700 to-emerald-800',
  size = 'default',
  'data-testid': testId,
}: PageHeaderProps) {
  const backContent = (
    <>
      <ChevronLeft className="w-7 h-7" strokeWidth={2.5} />
      <span className="hidden desk:inline text-sm font-medium">{backLabel}</span>
    </>
  )

  return (
    <div
      data-testid={testId}
      className={`app-header ${sticky ? 'sticky top-0 z-20' : ''} bg-gradient-to-r ${gradient} shadow-xl`}
    >
      <div className={`${maxWidth} mx-auto px-4 sm:px-6 lg:px-8`}>
        <div className={`flex justify-between items-center gap-2 ${size === 'compact' ? 'py-3 sm:py-4' : 'py-4 sm:py-6'}`}>
          <div className="flex items-center gap-2 sm:gap-4 min-w-0 flex-1">
            {backHref ? (
              <Link href={backHref} aria-label={`Back to ${backLabel}`} className={BACK_CLASSES}>
                {backContent}
              </Link>
            ) : onBack ? (
              <button type="button" onClick={onBack} aria-label={`Back to ${backLabel}`} className={BACK_CLASSES}>
                {backContent}
              </button>
            ) : null}
            {leading}
            <div className="min-w-0">
              <h1
                className={`font-bold text-white flex items-center min-w-0 ${
                  size === 'compact' ? 'text-lg sm:text-xl' : 'text-lg sm:text-2xl lg:text-3xl'
                }`}
              >
                {icon}
                {shortTitle ? (
                  <>
                    <span className="hidden sm:inline truncate">{title}</span>
                    <span className="sm:hidden truncate">{shortTitle}</span>
                  </>
                ) : (
                  <span className="truncate">{title}</span>
                )}
              </h1>
              {subtitle && (
                <div className={`text-white/85 truncate ${size === 'compact' ? 'text-xs' : 'text-xs sm:text-base'}`}>
                  {subtitle}
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">
            {actions}
            {showMenu && <ClientUserMenu variant="header" />}
          </div>
        </div>
      </div>
    </div>
  )
}
