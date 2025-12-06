'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Trash2, AlertTriangle } from 'lucide-react'

interface MemberDeleteButtonProps {
  memberId: string
  memberName: string
  memberNumber: string
}

export function MemberDeleteButton({ memberId, memberName, memberNumber }: MemberDeleteButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const handleDelete = async () => {
    setIsDeleting(true)
    
    try {
      const response = await fetch(`/api/admin/members/${memberId}`, {
        method: 'DELETE',
      })

      if (response.ok) {
        // Refresh the page to show updated member list
        window.location.reload()
      } else {
        const errorData = await response.json()
        alert(errorData.error || 'Failed to delete member')
      }
    } catch (error) {
      console.error('Error deleting member:', error)
      alert('An error occurred while deleting the member')
    } finally {
      setIsDeleting(false)
      setIsOpen(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          variant="destructive"
          size="sm"
          className="text-xs bg-red-600 hover:bg-red-700"
        >
          <Trash2 className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-1" />
          <span className="hidden sm:inline">Delete</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center text-red-700">
            <AlertTriangle className="w-5 h-5 mr-2" />
            Delete Member
          </DialogTitle>
          <DialogDescription className="text-left">
            <div className="space-y-3">
              <p>Are you sure you want to delete this member?</p>
              
              <div className="bg-gray-50 p-3 rounded-lg border">
                <p className="font-semibold text-gray-900">{memberName}</p>
                <p className="text-gray-600 text-sm">Member #{memberNumber}</p>
              </div>
              
              <div className="bg-red-50 p-3 rounded-lg border border-red-200">
                <p className="text-red-800 text-sm font-medium">⚠️ Warning:</p>
                <ul className="text-red-700 text-sm mt-2 space-y-1">
                  <li>• This action cannot be undone</li>
                  <li>• All member bookings will also be deleted</li>
                  <li>• Member data will be permanently removed</li>
                </ul>
              </div>
            </div>
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="flex-col sm:flex-row gap-2">
          <Button
            variant="outline"
            onClick={() => setIsOpen(false)}
            disabled={isDeleting}
            className="w-full sm:w-auto"
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={isDeleting}
            className="w-full sm:w-auto bg-red-600 hover:bg-red-700"
          >
            {isDeleting ? (
              <>
                <span className="mr-2">Deleting...</span>
              </>
            ) : (
              <>
                <Trash2 className="w-4 h-4 mr-2" />
                Yes, Delete Member
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}