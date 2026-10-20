'use client'

/**
 * Makes a dashboard stat tile act as a shortcut to one of the dashboard tabs.
 * The tiles are rendered by the server page and the tabs live in a client
 * component, so the tile announces the wanted tab with a window event that
 * DashboardTabsClient listens for (works on repeat taps, unlike a #hash).
 */
export const DASHBOARD_TAB_EVENT = 'dashboard:show-tab'

export function DashboardTabShortcut({
  tab,
  label,
  children,
}: {
  tab: 'events' | 'bookings'
  label: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      data-testid={`stat-shortcut-${tab}`}
      onClick={() => window.dispatchEvent(new CustomEvent(DASHBOARD_TAB_EVENT, { detail: tab }))}
      className="block w-full text-left rounded-lg active:scale-[0.97] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-2"
    >
      {children}
    </button>
  )
}
