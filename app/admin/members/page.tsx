import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import Link from 'next/link'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { AdminHeader } from '@/components/admin-header'
import { AddMemberModal } from '@/components/add-member-modal'
import { AdminMembersClient } from '@/components/admin-members-client'
import { SubscriptionResetButton } from '@/components/subscription-reset-button'
import { ResetCurrentYearButton } from '@/components/reset-current-year-button'
import { BulkSubscriptionEmailButton } from '@/components/bulk-subscription-email-button'
import { InviteMemberModal } from '@/components/invite-member-modal'
import { MembersExcelExport } from '@/components/members-excel-export'
import { ClipboardList } from 'lucide-react'

interface Member {
  id: string
  name: string
  email: string
  phone: string | undefined
  memberNumber: string
  handicap: number
  handicapCut: number // Calculated from active HandicapCut records
  createdAt: Date
  subscriptionPaid: boolean
  subscriptionYear: number
  subscriptionPaidDate: Date | null
  profileImageUrl?: string | null
  homeGolfClub?: string | null
  placeOfBirth?: string | null
  role: string
  membershipType: string // 'full' or 'associate'
  _count: {
    bookings: number
  }
  bookings: {
    totalCost: number
    createdAt: Date
  }[]
}

interface PageProps {
  searchParams: Promise<{
    page?: string
    search?: string
    subscription?: string
    membership?: string // 'full' or 'associate'
    handicapMin?: string
    handicapMax?: string
    sort?: string // 'name' | 'joined' | 'handicap'
  }>
}

export default async function MembersPage({ searchParams }: PageProps) {
  const resolvedSearchParams = await searchParams
  const session = await getServerSession(authOptions)

  if (!session || session.user.role !== 'admin') {
    redirect('/auth/signin')
  }

  // Pagination setup
  const currentPage = parseInt(resolvedSearchParams.page || '1')
  const pageSize = 50
  const skip = (currentPage - 1) * pageSize
  const searchTerm = resolvedSearchParams.search || ''
  const subscriptionFilter = resolvedSearchParams.subscription
  const membershipFilter = resolvedSearchParams.membership
  const handicapMin = resolvedSearchParams.handicapMin ? parseFloat(resolvedSearchParams.handicapMin) : undefined
  const handicapMax = resolvedSearchParams.handicapMax ? parseFloat(resolvedSearchParams.handicapMax) : undefined
  const sortBy = resolvedSearchParams.sort || 'name'

  // Build where clause for search and filters
  // Include all users (members and admins) so admins are visible in the list
  const whereClause = {
    ...(searchTerm && {
      OR: [
        { name: { contains: searchTerm, mode: 'insensitive' as const } },
        { email: { contains: searchTerm, mode: 'insensitive' as const } },
        { memberNumber: { contains: searchTerm, mode: 'insensitive' as const } },
        { phone: { contains: searchTerm, mode: 'insensitive' as const } }
      ]
    }),
    ...(subscriptionFilter === 'paid' && { subscriptionPaid: true }),
    ...(subscriptionFilter === 'unpaid' && { subscriptionPaid: false }),
    ...(membershipFilter && { membershipType: membershipFilter }),
    ...(handicapMin !== undefined && { handicap: { gte: handicapMin } }),
    ...(handicapMax !== undefined && {
      handicap: {
        ...(handicapMin !== undefined ? { gte: handicapMin, lte: handicapMax } : { lte: handicapMax })
      }
    })
  }

  // Fetch total count for pagination (search/filter scoped)
  const totalMembers = await prisma.user.count({
    where: whereClause
  })

  // Unfiltered count of accounts the subscription reset routes actually touch
  // (updateMany where role = 'member'). The reset dialogs must show THIS, never
  // the filtered count above, or a search for three members would say
  // "3 affected" and wipe everyone.
  const resettableMemberCount = await prisma.user.count({
    where: { role: 'member' }
  })

  // Fetch paginated members with their booking statistics, subscription data, and active cuts
  const now = new Date()
  const rawMembers = await prisma.user.findMany({
    where: whereClause,
    include: {
      _count: {
        select: {
          bookings: true
        }
      },
      bookings: {
        select: {
          totalCost: true,
          createdAt: true
        }
      },
      handicapCuts: {
        where: {
          expiresAt: { gt: now } // Only active cuts
        },
        select: {
          amount: true
        }
      }
    },
    orderBy: sortBy === 'joined'
      ? { createdAt: 'desc' }
      : sortBy === 'handicap'
        ? { handicap: 'asc' }
        : { name: 'asc' },
    skip,
    take: pageSize
  })

  // Transform the data to match our Member interface, calculating total cut
  const members: Member[] = rawMembers.map((member: any) => ({
    ...member,
    phone: member.phone || undefined,
    handicapCut: member.handicapCuts.reduce((sum: number, cut: { amount: number }) => sum + cut.amount, 0)
  }))

  const totalPages = Math.ceil(totalMembers / pageSize)

  // Get current subscription year from any member
  const sampleMember = await prisma.user.findFirst({
    where: { role: 'member' },
    select: { subscriptionYear: true }
  })
  const currentSubscriptionYear = sampleMember?.subscriptionYear || 2025

  // Get unpaid count for bulk email button
  const unpaidCount = await prisma.user.count({
    where: { role: 'member', subscriptionPaid: false }
  })

  return (
    <div className="admin-page">
      
      <AdminHeader title={`Members (${totalMembers})`} />
      <div className="admin-toolbar">
        <AddMemberModal data-testid="add-member-button" />
        <InviteMemberModal />
        <Link href="/admin/invites" className="club-secondary"><ClipboardList size={17} aria-hidden />Invites</Link>
        <MembersExcelExport />
        <details className="admin-renewals">
          <summary>Subscriptions · {currentSubscriptionYear}</summary>
          <div className="flex flex-wrap items-center gap-2 py-2">
            <BulkSubscriptionEmailButton unpaidCount={unpaidCount} />
            <SubscriptionResetButton currentYear={currentSubscriptionYear} totalMembers={resettableMemberCount} data-testid="reset-subscriptions" />
            <ResetCurrentYearButton currentYear={currentSubscriptionYear} totalMembers={resettableMemberCount} />
          </div>
        </details>
      </div>
      {/* Main Content */}
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
        {/* Members List with Pagination */}
        <AdminMembersClient
          members={members}
          totalMembers={totalMembers}
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          searchTerm={searchTerm}
          subscriptionFilter={subscriptionFilter}
          membershipFilter={membershipFilter}
          handicapMin={handicapMin}
          handicapMax={handicapMax}
          sortBy={sortBy}
        />
      </div>
    </div>
  )
} 