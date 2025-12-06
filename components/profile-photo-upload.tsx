'use client'

import { useState, useRef } from 'react'
import { Camera, Trash2, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ProfileAvatar } from '@/components/profile-avatar'
import { useToast } from '@/components/ui/use-toast'

interface ProfilePhotoUploadProps {
  user: {
    name: string
    profileImageUrl?: string | null
  }
  onPhotoChange?: (url: string | null) => void
}

export function ProfilePhotoUpload({ user, onPhotoChange }: ProfilePhotoUploadProps) {
  const [profileImageUrl, setProfileImageUrl] = useState(user.profileImageUrl)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [isDeleting, setIsDeleting] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { toast } = useToast()

  const handleFileSelect = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    // Reset input so same file can be selected again
    event.target.value = ''

    // Client-side validation
    const validTypes = ['image/jpeg', 'image/png', 'image/webp']
    if (!validTypes.includes(file.type)) {
      toast({
        title: 'Invalid file type',
        description: 'Please upload a JPEG, PNG, or WebP image',
        variant: 'destructive',
      })
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: 'File too large',
        description: 'Image must be less than 5MB',
        variant: 'destructive',
      })
      return
    }

    // Upload with progress
    setIsUploading(true)
    setUploadProgress(0)

    const formData = new FormData()
    formData.append('file', file)

    const xhr = new XMLHttpRequest()

    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) {
        const percent = Math.round((event.loaded / event.total) * 100)
        setUploadProgress(percent)
      }
    })

    xhr.addEventListener('load', () => {
      setIsUploading(false)
      if (xhr.status === 200) {
        try {
          const response = JSON.parse(xhr.responseText)
          setProfileImageUrl(response.url)
          onPhotoChange?.(response.url)
          toast({
            title: 'Photo uploaded',
            description: 'Your profile photo has been updated',
          })
        } catch {
          toast({
            title: 'Upload failed',
            description: 'Could not process response',
            variant: 'destructive',
          })
        }
      } else {
        try {
          const response = JSON.parse(xhr.responseText)
          toast({
            title: 'Upload failed',
            description: response.error || 'Please try again',
            variant: 'destructive',
          })
        } catch {
          toast({
            title: 'Upload failed',
            description: 'Please try again',
            variant: 'destructive',
          })
        }
      }
    })

    xhr.addEventListener('error', () => {
      setIsUploading(false)
      toast({
        title: 'Upload failed',
        description: 'Check your connection and try again',
        variant: 'destructive',
      })
    })

    xhr.open('POST', '/api/profile/photo')
    xhr.send(formData)
  }

  const handleDelete = async () => {
    if (!profileImageUrl) return

    setIsDeleting(true)

    try {
      const response = await fetch('/api/profile/photo', {
        method: 'DELETE',
      })

      if (response.ok) {
        setProfileImageUrl(null)
        onPhotoChange?.(null)
        toast({
          title: 'Photo removed',
          description: 'Your profile photo has been removed',
        })
      } else {
        const data = await response.json()
        toast({
          title: 'Failed to remove photo',
          description: data.error || 'Please try again',
          variant: 'destructive',
        })
      }
    } catch {
      toast({
        title: 'Failed to remove photo',
        description: 'Please try again',
        variant: 'destructive',
      })
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="flex flex-col items-center space-y-4">
      {/* Avatar with upload progress overlay */}
      <div className="relative">
        <ProfileAvatar
          user={{ ...user, profileImageUrl }}
          size="xl"
          className={isUploading ? 'opacity-50' : ''}
        />

        {/* Upload progress overlay */}
        {isUploading && (
          <div className="absolute inset-0 bg-black/50 rounded-full flex flex-col items-center justify-center">
            <div className="w-20 h-2 bg-gray-300 rounded-full overflow-hidden">
              <div
                className="h-full bg-white transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
            <span className="text-white text-xs mt-2">
              {uploadProgress < 100 ? `${uploadProgress}%` : 'Processing...'}
            </span>
          </div>
        )}
      </div>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="user"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Action buttons */}
      <div className="flex flex-col sm:flex-row gap-2 w-full max-w-xs">
        <Button
          onClick={handleFileSelect}
          disabled={isUploading || isDeleting}
          className="flex-1"
          variant={profileImageUrl ? 'outline' : 'default'}
        >
          {isUploading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Uploading...
            </>
          ) : (
            <>
              <Camera className="w-4 h-4 mr-2" />
              {profileImageUrl ? 'Change Photo' : 'Upload Photo'}
            </>
          )}
        </Button>

        {profileImageUrl && (
          <Button
            onClick={handleDelete}
            disabled={isUploading || isDeleting}
            variant="destructive"
            className="flex-1 sm:flex-none"
          >
            {isDeleting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Removing...
              </>
            ) : (
              <>
                <Trash2 className="w-4 h-4 mr-2" />
                Remove
              </>
            )}
          </Button>
        )}
      </div>

      {/* Help text */}
      <p className="text-xs text-gray-500 text-center">
        JPG, PNG or WebP (max 5MB)
      </p>
    </div>
  )
}
