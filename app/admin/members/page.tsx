import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import Link from 'next/link'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ClientUserMenu } from '@/components/client-user-menu'
import { MemberEditModal } from '@/components/member-edit-modal'
import { PasswordResetButton } from '@/components/password-reset-button'
import { AddMemberModal } from '@/components/add-member-modal'
import { AdminMembersClient } from '@/components/admin-members-client'
import { SubscriptionResetButton } from '@/components/subscription-reset-button'
import { ResetCurrentYearButton } from '@/components/reset-current-year-button'
import { BulkSubscriptionEmailButton } from '@/components/bulk-subscription-email-button'
import { InviteMemberModal } from '@/components/invite-member-modal'
import { MembersExcelExport } from '@/components/members-excel-export'
import { Home, Edit, RotateCcw, Users, Mail, Phone, Trophy, UserPlus, CalendarDays, Star, PoundSterling, UserCog, Info, Send, ClipboardList } from 'lucide-react'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { formatDateUK } from '@/lib/utils'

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
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">
      
      {/* Header — title + menu up to desktop width (phones AND iPads), the full
          inline button bar only from xl where all eight actions fit beside the title */}
      <div className="app-header bg-gradient-to-r from-green-800 via-green-700 to-emerald-800 shadow-xl">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-3">
              <Link href="/admin/dashboard">
                <Button variant="ghost" size="icon" className="text-white hover:bg-green-700 w-9 h-9">
                  <Home className="w-5 h-5" />
                </Button>
              </Link>
              <div>
                <h1 className="text-lg sm:text-2xl font-bold text-white">Members ({totalMembers})</h1>
                <p className="text-green-100 text-xs sm:text-sm hidden sm:block">Manage profiles and subscriptions</p>
              </div>
            </div>
            {/* Desktop: full button bar */}
            <div className="hidden xl:flex items-center gap-2">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-white/20 text-white border border-white/30 cursor-help">
                      <CalendarDays className="w-3.5 h-3.5" />
                      Year: {currentSubscriptionYear}
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    <p>Current subscription year for all members</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
              <ResetCurrentYearButton currentYear={currentSubscriptionYear} totalMembers={resettableMemberCount} />
              <SubscriptionResetButton currentYear={currentSubscriptionYear} totalMembers={resettableMemberCount} data-testid="reset-subscriptions" />
              <BulkSubscriptionEmailButton unpaidCount={unpaidCount} />
              <MembersExcelExport />
              <Link href="/admin/invites">
                <Button size="sm" variant="ghost" className="text-white hover:bg-green-700 h-9">
                  <ClipboardList className="w-4 h-4 mr-1.5" />
                  Manage Invites
                </Button>
              </Link>
              <InviteMemberModal />
              <AddMemberModal data-testid="add-member-button" />
              <ClientUserMenu variant="header" />
            </div>
            {/* Phone / tablet: just user menu */}
            <div className="xl:hidden">
              <ClientUserMenu variant="header" />
            </div>
          </div>
        </div>
      </div>

      {/* Phone / tablet action bar — labelled buttons in a scrollable row (wraps on tablets) */}
      <div className="xl:hidden bg-green-50 border-b border-green-200 px-3 sm:px-6 py-2.5 overflow-x-auto">
        <div className="flex items-center gap-2 min-w-max sm:min-w-0 sm:flex-wrap sm:max-w-[1600px] sm:mx-auto">
          <AddMemberModal />
          <InviteMemberModal />
          <Link href="/admin/invites">
            <Button size="sm" variant="outline" className="h-9 text-xs whitespace-nowrap">
              <ClipboardList className="w-3.5 h-3.5 mr-1" />
              Invites
            </Button>
          </Link>
          <MembersExcelExport />
          <BulkSubscriptionEmailButton unpaidCount={unpaidCount} />
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-semibold bg-green-100 text-green-800 border border-green-200 whitespace-nowrap">
            <CalendarDays className="w-3 h-3" />
            {currentSubscriptionYear}
          </span>
          <ResetCurrentYearButton currentYear={currentSubscriptionYear} totalMembers={resettableMemberCount} />
          <SubscriptionResetButton currentYear={currentSubscriptionYear} totalMembers={resettableMemberCount} />
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-12">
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