'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Edit, ChevronDown } from 'lucide-react'
import { OutingEditModal } from '@/components/outing-edit-modal'
import { OutingDeleteButton } from '@/components/outing-delete-button'
import { MenuManagementModal } from '@/components/menu-management-modal'
import { AdminMemberBookingModal } from '@/components/admin-member-booking-modal'
import { EventAnnounceButton } from '@/components/event-announce-button'
import { EventRemindButton } from '@/components/event-remind-button'

interface AdminBookingClientProps {
  outing: {
    id: string
    name: string
    description: string
    date: string
    time: string
    venue: string
    capacity: number
    memberPrice: number | null
    guestPrice: number | null
    registrationDeadline: string | null
    mealOrderingEnabled?: boolean
    mealOrderingDeadline?: string | null
    eventType?: string
    status?: string
    guestsEnabled?: boolean
    applyHandicapCuts?: boolean
    dressCode?: string | null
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

  // Add menu to outing object for the modal
  const outingWithMenu = { ...outing, menu }

  return (
    <>
      <div className="outing-actions">
        <AdminMemberBookingModal outing={outingWithMenu} />
        <details>
          <summary>Outing tools <ChevronDown aria-hidden size={17} /></summary>
          <div className="outing-tools">
            <EventAnnounceButton outing={{
              id: outing.id,
              name: outing.name,
              eventType: outing.eventType || 'golf_outing',
              date: outing.date,
              venue: outing.venue || null,
              status: outing.status || 'open'
            }} />

            <EventRemindButton outing={{
              id: outing.id,
              name: outing.name,
              eventType: outing.eventType || 'golf_outing',
              date: outing.date,
              venue: outing.venue || null,
              status: outing.status || 'open'
            }} />

            <MenuManagementModal
              outingId={outing.id}
              outingName={outing.name}
              currentMenu={menu || null}
            />

            <Button
              variant="outline"
              size="sm"
              className="bg-white/10 border-white/20 text-white hover:bg-white/20"
              onClick={() => setShowEditModal(true)}
              data-testid="edit-outing-button"
            >
              <Edit className="w-4 h-4 sm:mr-2" />
              <span className="hidden sm:inline ml-2">Edit Outing</span>
              <span className="sm:hidden ml-1 text-xs">Edit</span>
            </Button>

            <OutingDeleteButton
              outingId={outing.id}
              outingName={outing.name}
              bookingCount={bookingCount}
            />
          </div>
        </details>
      </div>

      <OutingEditModal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        outing={outing}
        bookingCount={bookingCount}
      />
    </>
  )
} 