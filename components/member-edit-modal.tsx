'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Edit, X, Save, Trash2, AlertTriangle, Trophy, Info } from 'lucide-react'

interface Member {
  id: string
  name: string
  email: string
  phone?: string
  memberNumber: string
  handicap: number
  handicapCut?: number
  handicapCutReason?: string | null
}

interface MemberEditModalProps {
  member: Member
}

export function MemberEditModal({ member }: MemberEditModalProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [formData, setFormData] = useState({
    name: member.name,
    email: member.email,
    phone: member.phone || '',
    handicap: member.handicap.toString(),
    handicapCut: (member.handicapCut || 0).toString(),
    handicapCutReason: member.handicapCutReason || ''
  })

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const response = await fetch(`/api/admin/members/${member.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          phone: formData.phone || null,
          handicap: parseFloat(formData.handicap),
          handicapCut: parseInt(formData.handicapCut) || 0,
          handicapCutReason: formData.handicapCutReason || null
        }),
      })

      if (response.ok) {
        setIsOpen(false)
        window.location.reload() // Refresh the page to show updated data
      } else {
        const errorData = await response.json()
        setError(errorData.error || 'Failed to update member')
      }
    } catch (error) {
      setError('An error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    setIsDeleting(true)
    
    try {
      const response = await fetch(`/api/admin/members/${member.id}`, {
        method: 'DELETE',
      })

      if (response.ok) {
        setShowDeleteDialog(false)
        setIsOpen(false)
        window.location.reload() // Refresh the page to show updated member list
      } else {
        const errorData = await response.json()
        setError(errorData.error || 'Failed to delete member')
      }
    } catch (error) {
      console.error('Error deleting member:', error)
      setError('An error occurred while deleting the member')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setIsOpen(true)}
        className="text-blue-600 border-blue-200 hover:bg-blue-50 w-8 h-8 p-0"
        title="Edit Member"
      >
        <Edit className="w-4 h-4" />
      </Button>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl font-semibold text-blue-600 text-left p-0 m-0">Edit Member</DialogTitle>
            <DialogDescription>
              Update member information
            </DialogDescription>
          </DialogHeader>
          
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="name">Full Name *</Label>
              <Input
                id="name"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                required
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="email">Email Address *</Label>
              <Input
                id="email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleInputChange}
                required
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="phone">Phone Number</Label>
              <Input
                id="phone"
                name="phone"
                type="tel"
                value={formData.phone}
                onChange={handleInputChange}
                placeholder="Optional"
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="handicap">Handicap *</Label>
              <Input
                id="handicap"
                name="handicap"
                type="number"
                min="0"
                max="54"
                step="0.1"
                value={formData.handicap}
                onChange={handleInputChange}
                placeholder="e.g., 17.2"
                required
                className="mt-1"
              />
            </div>

            {/* Handicap Cut Section */}
            <div className="border-t pt-4 mt-4">
              <div className="flex items-center gap-2 mb-3">
                <Trophy className="w-4 h-4 text-amber-500" />
                <Label className="text-base font-medium">Handicap Cut</Label>
              </div>

              <div className="space-y-3">
                <div>
                  <Label htmlFor="handicapCut" className="text-sm">Cut strokes</Label>
                  <Select
                    value={formData.handicapCut}
                    onValueChange={(value) => setFormData(prev => ({ ...prev, handicapCut: value }))}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Select cut" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">0 - No cut</SelectItem>
                      <SelectItem value="1">1 stroke</SelectItem>
                      <SelectItem value="2">2 strokes</SelectItem>
                      <SelectItem value="3">3 strokes</SelectItem>
                      <SelectItem value="4">4 strokes</SelectItem>
                      <SelectItem value="5">5 strokes</SelectItem>
                      <SelectItem value="6">6 strokes</SelectItem>
                      <SelectItem value="7">7 strokes</SelectItem>
                      <SelectItem value="8">8 strokes</SelectItem>
                      <SelectItem value="9">9 strokes</SelectItem>
                      <SelectItem value="10">10 strokes</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="handicapCutReason" className="text-sm">Reason (optional)</Label>
                  <Input
                    id="handicapCutReason"
                    name="handicapCutReason"
                    value={formData.handicapCutReason}
                    onChange={handleInputChange}
                    placeholder="e.g., Won Spring Open 2026"
                    className="mt-1"
                  />
                </div>

                {parseInt(formData.handicapCut) > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setFormData(prev => ({ ...prev, handicapCut: '0', handicapCutReason: '' }))}
                    className="w-full text-amber-700 border-amber-200 hover:bg-amber-50"
                  >
                    Clear Cut
                  </Button>
                )}

                <div className="flex items-start gap-2 text-xs text-gray-500 bg-gray-50 p-2 rounded">
                  <Info className="w-3 h-3 mt-0.5 flex-shrink-0" />
                  <span>Cuts reduce playing handicap for outings only. Matchplay uses official handicap. Cuts are cleared on year reset.</span>
                </div>
              </div>
            </div>

            <div className="text-sm text-gray-600 bg-gray-50 p-3 rounded">
              <strong>Member #{member.memberNumber}</strong>
              <br />
              Member number cannot be changed
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-md p-3">
                <div className="text-red-800 text-sm">{error}</div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:justify-between items-stretch sm:items-center gap-3 pt-4 border-t mt-6">
              <Button
                type="button"
                variant="destructive"
                onClick={() => setShowDeleteDialog(true)}
                className="bg-red-600 hover:bg-red-700 order-3 sm:order-1"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Delete Member
              </Button>
              <div className="flex gap-3 order-1 sm:order-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsOpen(false)}
                  className="flex-1 sm:flex-none"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={loading}
                  className="bg-blue-600 hover:bg-blue-700 flex-1 sm:flex-none"
                >
                  <Save className="w-4 h-4 mr-2" />
                  {loading ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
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
                  <p className="font-semibold text-gray-900">{member.name}</p>
                  <p className="text-gray-600 text-sm">Member #{member.memberNumber}</p>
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
              onClick={() => setShowDeleteDialog(false)}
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
    </>
  )
} 