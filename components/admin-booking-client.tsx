'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Edit } from 'lucide-react'
import { OutingEditModal } from '@/components/outing-edit-modal'
import { OutingDeleteButton } from '@/components/outing-delete-button'
import { MenuManagementModal } from '@/components/menu-management-modal'

interface AdminBookingClientProps {
  outing: {
    id: string
    name: string
    description: string
    date: string
    time: string
    venue: string
    capacity: number
    memberPrice: number
    guestPrice: number
    registrationDeadline: string
    mealOrderingEnabled?: boolean
    mealOrderingDeadline?: string | null
    eventType?: string
  }
  bookingCount: number
  menu?: {
    starterOptions: string
    mainCourseOptions: string
    dessertOptions: string
  } | null
}

export function AdminBookingClient({ outing, bookingCount, menu }: AdminBookingClientProps) {
  const [showEditModal, setShowEditModal] = useState(false)

  return (
    <div className="flex flex-col sm:flex-row gap-2">
      <MenuManagementModal
        outingId={outing.id}
        outingName={outing.name}
        currentMenu={menu || null}
      />

      <Button
        variant="outline"
        size="sm"
        className="bg-white/10 border-white/20 text-white hover:bg-white/20 w-full sm:w-auto"
        onClick={() => setShowEditModal(true)}
      >
        <Edit className="w-4 h-4 sm:mr-2" />
        <span className="sm:inline ml-2">Edit Outing</span>
      </Button>

      <OutingDeleteButton
        outingId={outing.id}
        outingName={outing.name}
        bookingCount={bookingCount}
      />

      <OutingEditModal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        outing={outing}
      />
    </div>
  )
} 