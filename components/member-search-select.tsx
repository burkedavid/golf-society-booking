'use client'

import { useState, useEffect, useRef } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface Member {
  id: string
  name: string
  email: string
  memberNumber: string
  handicap: number
  phone: string | null
}

interface MemberSearchSelectProps {
  onSelect: (member: Member) => void
  selectedMember: Member | null
}

export function MemberSearchSelect({ onSelect, selectedMember }: MemberSearchSelectProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<Member[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(-1)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Debounce search
  useEffect(() => {
    if (searchQuery.length < 2) {
      setSearchResults([])
      setIsOpen(false)
      return
    }

    const timer = setTimeout(async () => {
      setIsLoading(true)
      try {
        const response = await fetch(`/api/admin/members/search?q=${encodeURIComponent(searchQuery)}`)
        if (response.ok) {
          const members = await response.json()
          setSearchResults(members)
          setIsOpen(members.length > 0)
          setHighlightedIndex(-1)
        }
      } catch (error) {
        console.error('Error searching members:', error)
      } finally {
        setIsLoading(false)
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [searchQuery])

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Handle keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen || searchResults.length === 0) return

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setHighlightedIndex((prev) =>
          prev < searchResults.length - 1 ? prev + 1 : prev
        )
        break
      case 'ArrowUp':
        e.preventDefault()
        setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : 0))
        break
      case 'Enter':
        e.preventDefault()
        if (highlightedIndex >= 0) {
          handleSelectMember(searchResults[highlightedIndex])
        }
        break
      case 'Escape':
        setIsOpen(false)
        break
    }
  }

  const handleSelectMember = (member: Member) => {
    onSelect(member)
    setSearchQuery('')
    setIsOpen(false)
    setSearchResults([])
  }

  const handleClearSelection = () => {
    onSelect(null as any)
    setSearchQuery('')
    inputRef.current?.focus()
  }

  return (
    <div className="space-y-2">
      <Label>Search Member</Label>

      {selectedMember ? (
        <div className="flex items-center justify-between p-3 border rounded-md bg-green-50 border-green-200">
          <div className="flex-1">
            <div className="font-medium text-green-900">{selectedMember.name}</div>
            <div className="text-sm text-green-700">
              {selectedMember.memberNumber} • Handicap: {selectedMember.handicap}
            </div>
            <div className="text-sm text-green-600">{selectedMember.email}</div>
          </div>
          <button
            type="button"
            onClick={handleClearSelection}
            className="ml-4 text-green-700 hover:text-green-900 font-medium text-sm"
          >
            Change
          </button>
        </div>
      ) : (
        <div className="relative" ref={dropdownRef}>
          <Input
            ref={inputRef}
            type="text"
            placeholder="Search by name, email, or member number..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            className="w-full"
            style={{ fontSize: '16px' }}
          />

          {isLoading && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              <div className="h-4 w-4 border-2 border-green-600 border-t-transparent rounded-full animate-spin" />
            </div>
          )}

          {isOpen && searchResults.length > 0 && (
            <div className="absolute z-[100] w-full mt-1 bg-white border-2 border-green-500 rounded-lg shadow-2xl ring-1 ring-green-500/20 max-h-[50vh] overflow-y-auto">
              <div className="bg-green-600 text-white text-xs font-medium px-3 py-1 sticky top-0 z-10">
                {searchResults.length} member{searchResults.length !== 1 ? 's' : ''} found
              </div>
              {searchResults.map((member, index) => (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => handleSelectMember(member)}
                  className={`w-full text-left px-3 py-2 hover:bg-green-100 focus:bg-green-100 focus:outline-none border-b border-gray-100 last:border-b-0 transition-colors ${
                    index === highlightedIndex ? 'bg-green-100 border-l-4 border-l-green-600' : ''
                  }`}
                  onMouseEnter={() => setHighlightedIndex(index)}
                >
                  <div className="font-semibold text-gray-900">{member.name}</div>
                  <div className="text-sm text-gray-600">
                    {member.memberNumber} • H: {member.handicap}
                  </div>
                </button>
              ))}
            </div>
          )}

          {isOpen && searchQuery.length >= 2 && searchResults.length === 0 && !isLoading && (
            <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-md shadow-lg p-4 text-center text-gray-500">
              No members found
            </div>
          )}
        </div>
      )}
    </div>
  )
}
