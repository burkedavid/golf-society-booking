'use client'

import Image from 'next/image'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

interface ProfilePhotoDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  name: string
  profileImageUrl: string | null
  handicap?: number | null
}

export function ProfilePhotoDialog({
  open,
  onOpenChange,
  name,
  profileImageUrl,
  handicap
}: ProfilePhotoDialogProps) {
  if (!profileImageUrl) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="text-center">{name}</DialogTitle>
          {handicap !== null && handicap !== undefined && (
            <DialogDescription className="text-center">
              Handicap: {handicap}
            </DialogDescription>
          )}
        </DialogHeader>
        <div className="flex justify-center py-4">
          <Image
            src={profileImageUrl}
            alt={name}
            width={200}
            height={200}
            className="w-48 h-48 sm:w-56 sm:h-56 rounded-full object-cover shadow-lg"
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}
