import './admin.css'
import { ViewModeMarker } from '@/components/view-mode-marker'

// Any visit to an /admin page marks the admin side as the last-used view, so
// reopening the app at "/" returns there (see app/page.tsx).
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="admin-shell">
      <ViewModeMarker mode="admin" />
      {children}
    </div>
  )
}
