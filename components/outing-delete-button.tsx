'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogFooter, 
  DialogHeader, 
  DialogTitle 
} from '@/components/ui/dialog'
import { Trash2, AlertTriangle, Loader2 } from 'lucide-react'

interface OutingDeleteButtonProps {
  outingId: string
  outingName: string
  bookingCount: number
}

export function OutingDeleteButton({ outingId, outingName, bookingCount }: OutingDeleteButtonProps) {
  const [showDialog, setShowDialog] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const router = useRouter()

  const handleDelete = async () => {
    setIsDeleting(true)
    
    try {
      const response = await fetch(`/api/admin/outings/${outingId}`, {
        method: 'DELETE',
      })

      if (response.ok) {
        const result = await response.json()
        // Redirect to admin dashboard after successful deletion
        router.push('/admin/dashboard?deleted=true')
        router.refresh()
      } else {
        const error = await response.json()
        alert(`Failed to delete outing: ${error.error}`)
      }
    } catch (error) {
      console.error('Error deleting outing:', error)
      alert('An error occurred while deleting the outing')
    } finally {
      setIsDeleting(false)
      setShowDialog(false)
    }
  }

  return (
    <>
      <Button
        variant="destructive"
        size="sm"
        onClick={() => setShowDialog(true)}
        className="bg-red-600 hover:bg-red-700 text-white"
        data-testid="delete-outing-button"
      >
        <Trash2 className="w-4 h-4 sm:mr-2" />
        <span className="hidden sm:inline ml-2">Delete Outing</span>
        <span className="sm:hidden ml-1 text-xs">Delete</span>
      </Button>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center text-red-600">
              <AlertTriangle className="w-5 h-5 mr-2" />
              Delete Outing
            </DialogTitle>
            <DialogDescription asChild>
              <div className="text-sm text-muted-foreground space-y-3">
                <p>
                  Are you sure you want to delete <strong>"{outingName}"</strong>?
                </p>

                <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                  <p className="text-red-800 font-medium">
                    ⚠️ This will permanently delete:
                  </p>
                  <ul className="text-red-700 text-sm mt-2 space-y-1">
                    {bookingCount > 0 && (
                      <li>• {bookingCount} booking{bookingCount !== 1 ? 's' : ''} with guest info</li>
                    )}
                    <li>• All scores and leaderboard data</li>
                    <li>• Prize assignments</li>
                    <li>• Meal selections</li>
                    <li>• Payment records</li>
                    <li>• Course setup</li>
                  </ul>
                </div>

                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <p className="text-blue-800 font-medium text-sm">
                    ℹ️ What will remain:
                  </p>
                  <ul className="text-blue-700 text-sm mt-1">
                    <li>• Handicap cuts earned at this outing stay active</li>
                  </ul>
                </div>

                <p className="text-gray-600 text-sm">
                  This action cannot be undone.</p>
              </div>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button 
              variant="outline" 
              onClick={() => setShowDialog(false)}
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
              data-testid="confirm-delete-button"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                <>
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete Permanently
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
} 