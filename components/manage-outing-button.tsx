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
      className="bg-blue-600 hover:bg-blue-700 text-white h-8 px-3"
      onClick={handleClick}
      disabled={loading}
    >
      {loading ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin sm:mr-1" />
      ) : (
        <Settings className="w-3.5 h-3.5 sm:mr-1" />
      )}
      <span className="hidden sm:inline">{loading ? 'Loading...' : 'Manage'}</span>
    </Button>
  )
}
