import Image from 'next/image'
import Link from 'next/link'
import { ChevronLeft, Plus, User } from 'lucide-react'
import { ClientUserMenu } from '@/components/client-user-menu'

const destinations = [
  ['/admin/members', 'Members'],
  ['/admin/competitions', 'Competitions'],
  ['/admin/courses', 'Courses'],
  ['/admin/cuts', 'Cuts'],
  ['/casual-rounds', 'Casual rounds'],
]

interface AdminHeaderProps {
  title?: string
  backHref?: string
  backLabel?: string
}

export function AdminHeader({ title, backHref = '/admin/dashboard', backLabel = 'Dashboard' }: AdminHeaderProps) {
  return (
    <header className="app-header club-header admin-header">
      <div className="mx-auto flex min-h-[70px] max-w-7xl items-center gap-1 px-4 py-2 sm:gap-3 sm:px-6 lg:px-8">
        {title ? (
          <>
            <Link href={backHref} aria-label={`Back to ${backLabel}`} className="-ml-3 grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-white/10">
              <ChevronLeft aria-hidden />
            </Link>
            <h1 className="min-w-0 flex-1 text-lg font-semibold leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-2xl">{title}</h1>
          </>
        ) : (
          <>
            <h1 className="mr-auto flex items-center gap-2" data-testid="admin-dashboard-header">
              <Image src="/image-640x886.png" width={33} height={46} alt="" priority />
              <span className="admin-wordmark">IGSS
                <small>Admin<span className="sr-only"> Dashboard</span></small>
              </span>
            </h1>
            <nav aria-label="Admin shortcuts" className="hidden items-center gap-1 text-sm font-semibold desk:flex">
              {destinations.map(([href, label]) => (
                <Link key={href} href={href} className="rounded-lg px-3 py-3 hover:bg-white/10">{label}</Link>
              ))}
              <Link href="/admin/outings/create" data-testid="create-outing-link" className="flex items-center gap-1 rounded-lg border border-white/40 px-3 py-2.5 hover:bg-white/10">
                <Plus aria-hidden size={17} /> New Outing
              </Link>
            </nav>
          </>
        )}
        <Link href="/dashboard" className="flex h-11 shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 text-sm font-semibold text-club-navy hover:bg-club-paper sm:px-3">
          <User aria-hidden size={16} />Member
        </Link>
        <ClientUserMenu variant="header" />
      </div>
    </header>
  )
}
