'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { MemberEditModal } from '@/components/member-edit-modal'
import { PasswordResetButton } from '@/components/password-reset-button'
import { SubscriptionEmailButton } from '@/components/subscription-email-button'
import { ProfileAvatar } from '@/components/profile-avatar'
import { ProfilePhotoDialog } from '@/components/profile-photo-dialog'
import { ChevronDown, Users, Trophy, Search, X, CheckCircle, XCircle, ChevronLeft, ChevronRight, Filter, RotateCcw, Shield } from 'lucide-react'
import { PromoteAdminButton } from '@/components/promote-admin-button'
import { DemoteAdminButton } from '@/components/demote-admin-button'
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

interface AdminMembersClientProps {
  members: Member[]
  totalMembers: number
  currentPage: number
  totalPages: number
  pageSize: number
  searchTerm: string
  subscriptionFilter?: string
  membershipFilter?: string // 'all', 'full', 'associate'
  handicapMin?: number
  handicapMax?: number
  sortBy?: string // 'name', 'joined', 'handicap'
}

export function AdminMembersClient({ members: initialMembers, totalMembers, currentPage, totalPages, pageSize, searchTerm: initialSearchTerm, subscriptionFilter, membershipFilter, handicapMin, handicapMax, sortBy }: AdminMembersClientProps) {
  const [searchTerm, setSearchTerm] = useState(initialSearchTerm)
  const [members, setMembers] = useState(initialMembers)
  const [openMember, setOpenMember] = useState<string | null>(null)
  const [showFilters, setShowFilters] = useState(false)
  const [previewMember, setPreviewMember] = useState<Member | null>(null)
  const router = useRouter()

  // Sync members when props change (e.g., pagination, filters)
  useEffect(() => {
    setMembers(initialMembers)
  }, [initialMembers])

  // Build URL params with all current filters
  const buildUrlParams = (overrides: Record<string, string | undefined> = {}) => {
    const params = new URLSearchParams()

    const finalSearchTerm = overrides.search !== undefined ? overrides.search : initialSearchTerm
    const finalSubscription = overrides.subscription !== undefined ? overrides.subscription : subscriptionFilter
    const finalMembership = overrides.membership !== undefined ? overrides.membership : membershipFilter
    const finalHandicapMin = overrides.handicapMin !== undefined ? overrides.handicapMin : handicapMin?.toString()
    const finalHandicapMax = overrides.handicapMax !== undefined ? overrides.handicapMax : handicapMax?.toString()
    const finalSort = overrides.sort !== undefined ? overrides.sort : sortBy
    const finalPage = overrides.page !== undefined ? overrides.page : currentPage.toString()

    if (finalSearchTerm) params.set('search', finalSearchTerm)
    if (finalSubscription) params.set('subscription', finalSubscription)
    if (finalMembership) params.set('membership', finalMembership)
    if (finalHandicapMin) params.set('handicapMin', finalHandicapMin)
    if (finalHandicapMax) params.set('handicapMax', finalHandicapMax)
    if (finalSort && finalSort !== 'name') params.set('sort', finalSort)
    if (finalPage !== '1') params.set('page', finalPage)

    return params
  }

  // Handle search with URL updates
  const handleSearch = (value: string) => {
    setSearchTerm(value)
    const params = buildUrlParams({ search: value.trim() || undefined, page: '1' })
    const newUrl = `/admin/members?${params.toString()}`
    router.push(newUrl)
  }

  // Handle pagination
  const handlePageChange = (page: number) => {
    const params = buildUrlParams({ page: page.toString() })
    const newUrl = `/admin/members?${params.toString()}`
    router.push(newUrl)
  }

  // Handle filters
  const handleFilterChange = (filterType: string, value: string | undefined) => {
    const params = buildUrlParams({ [filterType]: value, page: '1' })
    const newUrl = `/admin/members?${params.toString()}`
    router.push(newUrl)
  }

  // Clear all filters
  const clearAllFilters = () => {
    router.push('/admin/members')
  }

  // Since we're doing server-side filtering, we don't need client-side filtering
  const filteredMembers = members

  const clearSearch = () => {
    setSearchTerm('')
    handleSearch('')
  }

  // Handle cut changes from the edit modal
  const handleCutChange = (memberId: string, newTotalCut: number) => {
    setMembers(prev => prev.map(m =>
      m.id === memberId
        ? { ...m, handicapCut: newTotalCut }
        : m
    ))
  }

  // Handle member updates from the edit modal (no page reload needed)
  const handleMemberUpdate = (updatedMember: Partial<Member> & { id: string }) => {
    setMembers(prev => prev.map(m =>
      m.id === updatedMember.id
        ? { ...m, ...updatedMember }
        : m
    ))
  }

  const toggleSubscription = async (memberId: string, currentStatus: boolean, currentYear: number) => {
    const newStatus = !currentStatus

    // Optimistic update - immediately update UI
    setMembers(prev => prev.map(m =>
      m.id === memberId
        ? { ...m, subscriptionPaid: newStatus, subscriptionPaidDate: newStatus ? new Date() : null }
        : m
    ))

    try {
      const response = await fetch(`/api/admin/members/${memberId}/subscription`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          subscriptionPaid: newStatus,
          subscriptionYear: currentYear,
        }),
      })

      if (!response.ok) {
        // Revert on error
        setMembers(prev => prev.map(m =>
          m.id === memberId
            ? { ...m, subscriptionPaid: currentStatus, subscriptionPaidDate: null }
            : m
        ))
        const errorData = await response.json()
        alert(errorData.error || 'Failed to update subscription status')
      }
    } catch (error) {
      // Revert on error
      setMembers(prev => prev.map(m =>
        m.id === memberId
          ? { ...m, subscriptionPaid: currentStatus, subscriptionPaidDate: null }
          : m
      ))
      console.error('Error updating subscription:', error)
      alert('An error occurred while updating subscription status')
    }
  }

  return (
    <Card className="border-club-line shadow-none">
      <CardContent className="p-4 sm:p-6">
        {/* Search Filter - Mobile Optimized */}
        <div className="mb-4 sm:mb-6">
          <div className="relative w-full sm:max-w-md">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-4 h-4 sm:h-5 sm:w-5 text-gray-400" />
            </div>
            <Input
              type="text"
              aria-label="Search members" placeholder="Search members..."
              value={searchTerm}
              onChange={(e) => handleSearch(e.target.value)}
              className="pl-9 sm:pl-10 pr-9 sm:pr-10 py-2 sm:py-3 w-full border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm sm:text-base"
              style={{ fontSize: '16px' }}
            />
            {searchTerm && (
              <button
                onClick={clearSearch}
                className="absolute inset-y-0 right-0 pr-3 flex items-center"
              >
                <X className="h-4 h-4 sm:h-5 sm:w-5 text-gray-400 hover:text-gray-600" />
              </button>
            )}
          </div>
          <div className="mt-2 flex flex-col sm:flex-row sm:justify-between sm:items-center text-xs sm:text-sm text-gray-600">
            <div>
              Showing {members.length} of {totalMembers} members
              {searchTerm && (
                <span className="ml-2 text-indigo-600 font-medium">
                  matching "{searchTerm}"
                </span>
              )}
            </div>
            {totalPages > 1 && (
              <div className="mt-1 sm:mt-0">
                Page {currentPage} of {totalPages}
              </div>
            )}
          </div>
          
          {/* Advanced Filters */}
          <div className="mt-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowFilters(!showFilters)}
              className="flex items-center"
            >
              <Filter className="w-4 h-4 mr-2" />
              Filters
              {(subscriptionFilter || membershipFilter || handicapMin !== undefined || handicapMax !== undefined || (sortBy && sortBy !== 'name')) && (
                <span className="ml-2 bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded-full">
                  Active
                </span>
              )}
            </Button>
            
            {showFilters && (
              <div className="mt-4 p-4 bg-gray-50 rounded-lg border">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Sort by</label>
                    <Select value={sortBy || 'name'} onValueChange={(value) => handleFilterChange('sort', value === 'name' ? undefined : value)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Name" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="name">Name (A-Z)</SelectItem>
                        <SelectItem value="joined">Joined (newest)</SelectItem>
                        <SelectItem value="handicap">Handicap (low-high)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Subscription</label>
                    <Select value={subscriptionFilter || 'all'} onValueChange={(value) => handleFilterChange('subscription', value === 'all' ? undefined : value)}>
                      <SelectTrigger>
                        <SelectValue placeholder="All members" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All members</SelectItem>
                        <SelectItem value="paid">Paid only</SelectItem>
                        <SelectItem value="unpaid">Unpaid only</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Membership Type</label>
                    <Select value={membershipFilter || 'all'} onValueChange={(value) => handleFilterChange('membership', value === 'all' ? undefined : value)}>
                      <SelectTrigger>
                        <SelectValue placeholder="All types" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All types</SelectItem>
                        <SelectItem value="full">Full Members</SelectItem>
                        <SelectItem value="associate">Associates</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Min Handicap</label>
                    <Input
                      type="number"
                      min="0"
                      max="54"
                      step="0.1"
                      placeholder="e.g. 0"
                      value={handicapMin || ''}
                      onChange={(e) => handleFilterChange('handicapMin', e.target.value || undefined)}
                      style={{ fontSize: '16px' }}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Max Handicap</label>
                    <Input
                      type="number"
                      min="0"
                      max="54"
                      step="0.1"
                      placeholder="e.g. 28"
                      value={handicapMax || ''}
                      onChange={(e) => handleFilterChange('handicapMax', e.target.value || undefined)}
                      style={{ fontSize: '16px' }}
                    />
                  </div>

                  <div className="flex items-end">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={clearAllFilters}
                      className="w-full"
                    >
                      <RotateCcw className="w-4 h-4 mr-2" />
                      Clear All
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {filteredMembers.length === 0 ? (
          <div className="text-center py-12 sm:py-16">
            <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-full w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center mx-auto mb-4 sm:mb-6">
              {searchTerm ? (
                <Search className="h-10 w-10 sm:h-12 sm:w-12 text-gray-400" />
              ) : (
                <Users className="h-10 w-10 sm:h-12 sm:w-12 text-gray-400" />
              )}
            </div>
            <h3 className="text-lg sm:text-xl font-semibold text-gray-900 mb-2">
              {searchTerm ? 'No members found' : 'No members found'}
            </h3>
            <p className="text-gray-600 text-sm sm:text-base">
              {searchTerm 
                ? `No members match "${searchTerm}". Try a different search term.`
                : 'Start by adding your first member to the system.'
              }
            </p>
            {searchTerm && (
              <button
                onClick={clearSearch}
                className="mt-4 text-indigo-600 hover:text-indigo-800 font-medium text-sm sm:text-base"
              >
                Clear search
              </button>
            )}
          </div>
        ) : (
          <div className="admin-directory">
            <table className="w-full border-collapse bg-white sm:rounded-lg overflow-hidden shadow-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b w-[18%]">Member</th>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b w-[22%]">Contact</th>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b w-[10%]">Golf</th>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b w-[18%]">Club</th>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b w-[18%]">Origin</th>
                  <th className="px-3 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider border-b w-20">Actions</th>
                  <th className="px-2 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider border-b w-14">Paid</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredMembers.map((member: Member) => (
                    <tr key={member.id} data-expanded={openMember === member.id} className="hover:bg-gray-50">
                      <td className="px-3 py-3">
                        <div className="flex items-center min-w-0">
                          <ProfileAvatar
                            user={{ name: member.name, profileImageUrl: member.profileImageUrl }}
                            size="sm"
                            onClick={member.profileImageUrl ? () => setPreviewMember(member) : undefined}
                          />
                          <button
                            type="button"
                            className="ml-2 flex min-w-0 flex-1 items-center gap-1 text-left lg:hidden"
                            aria-expanded={openMember === member.id}
                            aria-label={`Details for ${member.name}`}
                            onClick={() => setOpenMember(openMember === member.id ? null : member.id)}
                          >
                            <span className="min-w-0 flex-1">
                              <strong className="block text-[15px] font-semibold">{member.name}</strong>
                              <span className="text-xs text-club-muted">
                                #{member.memberNumber} · HC {member.handicap}
                                {member.role === 'admin' && ' · Admin'}
                                {member.membershipType === 'associate' && ' · Associate'}
                              </span>
                            </span>
                            <ChevronDown size={18} aria-hidden className={openMember === member.id ? 'rotate-180' : ''} />
                          </button>
                          <div className="ml-2 hidden min-w-0 flex-1 lg:block">
                            <div className="text-[15px] font-semibold text-club-ink flex flex-wrap items-center gap-1.5">
                              {member.name}
                              {member.role === 'admin' && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-xs font-medium bg-purple-100 text-purple-700 border border-purple-200">
                                  <Shield className="w-3 h-3" />
                                  Admin
                                </span>
                              )}
                              {member.membershipType === 'associate' && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-700 border border-amber-200">
                                  Associate
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-gray-500">#{member.memberNumber} · {formatDateUK(member.createdAt)}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="min-w-0">
                          <span className="text-xs text-club-muted lg:hidden">Joined {formatDateUK(member.createdAt)}</span>
                          <div className="text-sm text-gray-900 truncate">{member.email}</div>
                          {member.phone && <div className="text-xs text-gray-500 truncate">{member.phone}</div>}
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="text-sm">
                          {member.handicapCut > 0 ? (
                            <div className="text-gray-900 font-medium">
                              <div className="flex items-center gap-1.5">
                                <span className="text-amber-700">Playing: {(member.handicap - member.handicapCut).toFixed(1)}</span>
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-700 border border-amber-200">
                                  <Trophy className="w-3 h-3" />
                                  <span>↓{member.handicapCut}</span>
                                </span>
                              </div>
                              <div className="text-xs text-gray-500">Official: {member.handicap}</div>
                            </div>
                          ) : (
                            <div className="text-gray-900 font-medium">HC: {member.handicap}</div>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-sm text-gray-600">
                        <div className="truncate" title={member.homeGolfClub || ''}>
                          {member.homeGolfClub || <span className="text-gray-300">-</span>}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-sm text-gray-600">
                        <div className="truncate" title={member.placeOfBirth || ''}>
                          {member.placeOfBirth || <span className="text-gray-300">-</span>}
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-right">
                        <div className="flex items-center justify-start gap-1 lg:justify-end">
                          <MemberEditModal member={member} onCutChange={handleCutChange} onMemberUpdate={handleMemberUpdate} />
                          {member.role !== 'admin' ? (
                            <>
                              <PasswordResetButton memberId={member.id} memberName={member.name} />
                              <PromoteAdminButton memberId={member.id} memberName={member.name} />
                            </>
                          ) : (
                            <DemoteAdminButton memberId={member.id} memberName={member.name} />
                          )}
                          <SubscriptionEmailButton
                            memberId={member.id}
                            memberName={member.name}
                            memberEmail={member.email}
                          />
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <button
                          data-testid="subscription-status"
                          aria-label={`Subscription for ${member.name}: ${member.subscriptionPaid ? "paid" : "unpaid"}. Mark as ${member.subscriptionPaid ? "unpaid" : "paid"}`}
                          onClick={() => toggleSubscription(member.id, member.subscriptionPaid, member.subscriptionYear)}
                          className="mx-auto flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-lg hover:bg-club-paper"
                          title={member.subscriptionPaid ? 'Click to mark as unpaid' : 'Click to mark as paid'}
                        >
                          {member.subscriptionPaid ? (
                            <CheckCircle className="w-6 h-6 text-green-500" />
                          ) : (
                            <XCircle className="w-6 h-6 text-red-400" />
                          )}
                          <span className="text-xs font-semibold lg:hidden">{member.subscriptionPaid ? 'Paid' : 'Unpaid'}</span>
                        </button>
                      </td>
                    </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="mt-8 flex flex-col sm:flex-row sm:items-center sm:justify-between border-t pt-6">
            <div className="text-sm text-gray-700 mb-4 sm:mb-0">
              Showing <span className="font-medium">{((currentPage - 1) * pageSize) + 1}</span> to{' '}
              <span className="font-medium">{Math.min(currentPage * pageSize, totalMembers)}</span> of{' '}
              <span className="font-medium">{totalMembers}</span> members
            </div>

            <div className="flex items-center space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
                className="flex items-center"
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                Previous
              </Button>

              <div className="flex items-center space-x-1">
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pageNumber
                  if (totalPages <= 5) {
                    pageNumber = i + 1
                  } else if (currentPage <= 3) {
                    pageNumber = i + 1
                  } else if (currentPage >= totalPages - 2) {
                    pageNumber = totalPages - 4 + i
                  } else {
                    pageNumber = currentPage - 2 + i
                  }

                  return (
                    <Button
                      key={pageNumber}
                      variant={currentPage === pageNumber ? "default" : "outline"}
                      size="sm"
                      onClick={() => handlePageChange(pageNumber)}
                      className="w-8 h-8 p-0"
                    >
                      {pageNumber}
                    </Button>
                  )
                })}
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages}
                className="flex items-center"
              >
                Next
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>

      {/* Profile Photo Preview Dialog */}
      <ProfilePhotoDialog
        open={!!previewMember}
        onOpenChange={(open) => !open && setPreviewMember(null)}
        name={previewMember?.name || ''}
        profileImageUrl={previewMember?.profileImageUrl || null}
        handicap={previewMember?.handicap}
      />
    </Card>
  )
} 