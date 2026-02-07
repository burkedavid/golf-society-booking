'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ProfileAvatar } from '@/components/profile-avatar'
import { ProfilePhotoDialog } from '@/components/profile-photo-dialog'
import { ClientUserMenu } from '@/components/client-user-menu'
import {
  Users,
  Home,
  Search,
  X,
  Loader2,
  Trophy,
  MapPin
} from 'lucide-react'

interface Member {
  id: string
  name: string
  profileImageUrl: string | null
  handicap: number | null
  memberNumber: string
  homeGolfClub: string | null
}

export default function MemberDirectoryPage() {
  const router = useRouter()
  const [members, setMembers] = useState<Member[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [previewMember, setPreviewMember] = useState<Member | null>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  // Handle Enter key to dismiss keyboard
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      searchInputRef.current?.blur()
    }
  }

  useEffect(() => {
    async function fetchMembers() {
      try {
        const response = await fetch('/api/members/directory')
        if (!response.ok) {
          throw new Error('Failed to fetch members')
        }
        const data = await response.json()
        setMembers(data.members)
      } catch (err) {
        setError('Unable to load member directory')
        console.error(err)
      } finally {
        setIsLoading(false)
      }
    }

    fetchMembers()
  }, [])

  // Filter members by search term (name or golf club)
  const filteredMembers = members.filter(member =>
    member.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (member.homeGolfClub && member.homeGolfClub.toLowerCase().includes(searchTerm.toLowerCase()))
  )

  const clearSearch = () => setSearchTerm('')

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-gradient-to-r from-green-800 via-green-700 to-emerald-800 shadow-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4 sm:py-6">
            <div className="flex items-center space-x-2 sm:space-x-4 min-w-0">
              <Link href="/dashboard" className="flex-shrink-0">
                <Button variant="ghost" size="icon" className="text-white hover:bg-green-700 w-9 h-9">
                  <Home className="w-5 h-5" />
                </Button>
              </Link>
              <div className="min-w-0">
                <h1 className="text-xl sm:text-3xl font-bold text-white flex items-center">
                  <Users className="w-5 h-5 sm:w-8 sm:h-8 mr-2 text-yellow-400" />
                  <span className="hidden sm:inline">Member Directory</span>
                  <span className="sm:hidden">Members</span>
                </h1>
                <p className="text-green-100 text-sm hidden sm:block">
                  View all society members
                </p>
              </div>
            </div>
            <ClientUserMenu variant="header" />
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <Card className="shadow-lg border-0 bg-white/90 backdrop-blur-sm">
          <CardHeader className="pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <CardTitle className="flex items-center text-lg sm:text-xl">
                  <Users className="w-5 h-5 mr-2 text-emerald-600" />
                  Society Members
                </CardTitle>
                <CardDescription>
                  {isLoading ? 'Loading...' : `${filteredMembers.length} member${filteredMembers.length !== 1 ? 's' : ''}`}
                </CardDescription>
              </div>

              {/* Search */}
              <div className="relative w-full sm:w-64">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Search className="h-4 w-4 text-gray-400" />
                </div>
                <Input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search members..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  className="pl-9 pr-9 text-base"
                  style={{ fontSize: '16px' }}
                />
                {searchTerm && (
                  <button
                    onClick={clearSearch}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                  >
                    <X className="h-4 w-4 text-gray-400 hover:text-gray-600" />
                  </button>
                )}
              </div>
            </div>
          </CardHeader>

          <CardContent>
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-emerald-600 mb-4" />
                <p className="text-gray-500">Loading members...</p>
              </div>
            ) : error ? (
              <div className="text-center py-12">
                <Users className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                <p className="text-gray-500">{error}</p>
                <Button
                  variant="outline"
                  className="mt-4"
                  onClick={() => window.location.reload()}
                >
                  Try Again
                </Button>
              </div>
            ) : filteredMembers.length === 0 ? (
              <div className="text-center py-12">
                <Search className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                <p className="text-gray-500">No members found matching "{searchTerm}"</p>
                <button
                  onClick={clearSearch}
                  className="mt-2 text-emerald-600 hover:text-emerald-700 font-medium"
                >
                  Clear search
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                {filteredMembers.map((member) => (
                  <div
                    key={member.id}
                    className="flex flex-col items-center p-4 rounded-lg bg-gray-50 hover:bg-emerald-50 transition-colors"
                  >
                    {/* Profile Photo - Clickable */}
                    <div className="mb-3">
                      <ProfileAvatar
                        user={{ name: member.name, profileImageUrl: member.profileImageUrl }}
                        size="lg"
                        onClick={member.profileImageUrl ? () => setPreviewMember(member) : undefined}
                      />
                    </div>

                    {/* Name */}
                    <p className="text-sm font-medium text-gray-900 text-center truncate w-full">
                      {member.name}
                    </p>

                    {/* Handicap */}
                    {member.handicap !== null && (
                      <p className="text-xs text-gray-500 flex items-center mt-1">
                        <Trophy className="w-3 h-3 mr-1 text-emerald-500" />
                        HC: {member.handicap}
                      </p>
                    )}

                    {/* Home Golf Club */}
                    {member.homeGolfClub && (
                      <p className="text-[10px] text-gray-400 flex items-center mt-1 text-center">
                        <MapPin className="w-2.5 h-2.5 mr-0.5 flex-shrink-0" />
                        <span className="truncate">{member.homeGolfClub}</span>
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Photo hint */}
        {!isLoading && filteredMembers.some(m => m.profileImageUrl) && (
          <p className="text-center text-sm text-gray-500 mt-4">
            Tap on a photo to see it larger
          </p>
        )}
      </div>

      {/* Profile Photo Preview Dialog */}
      <ProfilePhotoDialog
        open={!!previewMember}
        onOpenChange={(open) => !open && setPreviewMember(null)}
        name={previewMember?.name || ''}
        profileImageUrl={previewMember?.profileImageUrl || null}
        handicap={previewMember?.handicap}
      />
    </div>
  )
}
