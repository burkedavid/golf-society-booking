'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Settings, Loader2 } from 'lucide-react'

interface ManageOutingButtonProps {
  outingId: string
}

export function ManageOutingButton({ outingId }: ManageOutingButtonProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const handleClick = () => {
    setLoading(true)
    router.push(`/admin/bookings/${outingId}`)
  }

  return (
    <Button
      size="sm"
      data-testid="manage-outing-button"
      className="bg-white text-club-green border border-club-line hover:bg-emerald-50 h-11 px-2 sm:px-3"
      onClick={handleClick}
      disabled={loading}
    >
      {loading ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin sm:mr-1" />
      ) : (
        <Settings aria-hidden className="hidden sm:block w-4 h-4 sm:mr-1" />
      )}
      <span>{loading ? 'Loading...' : 'Manage'}</span>
    </Button>
  )
}
