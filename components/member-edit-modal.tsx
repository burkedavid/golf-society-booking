'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Edit, X, Save, Trash2, AlertTriangle, Trophy, Plus, Calendar } from 'lucide-react'
import { useMobileDialog } from '@/hooks/use-mobile-dialog'
import { useToast } from '@/components/ui/use-toast'

interface Member {
  id: string
  name: string
  email: string
  phone?: string
  memberNumber: string
  handicap: number
  handicapCut?: number
  homeGolfClub?: string | null
  placeOfBirth?: string | null
  membershipType?: string // 'full' or 'associate'
}

interface HandicapCutRecord {
  id: string
  amount: number
  reason: string | null
  appliedAt: string
  expiresAt: string
  daysUntilExpiry?: number
  outing?: { id: string; name: string; date: string } | null
}

interface MemberEditModalProps {
  member: Member
  onCutChange?: (memberId: string, newTotalCut: number) => void
  onMemberUpdate?: (updatedMember: Partial<Member> & { id: string }) => void
}

export function MemberEditModal({ member, onCutChange, onMemberUpdate }: MemberEditModalProps) {
  const { toast } = useToast()
  const router = useRouter()
  const [isOpen, setIsOpen] = useMobileDialog()
  const [activeTab, setActiveTab] = useState<'details' | 'cuts'>('details')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const getInitialFormData = () => ({
    name: member.name,
    email: member.email,
    phone: member.phone || '',
    handicap: member.handicap.toString(),
    homeGolfClub: member.homeGolfClub || '',
    placeOfBirth: member.placeOfBirth || '',
    membershipType: member.membershipType || 'full'
  })
  const [formData, setFormData] = useState(getInitialFormData)

  // Re-seed from the member prop every time the dialog opens so abandoned edits never replay
  const handleOpenChange = (open: boolean) => {
    setIsOpen(open)
    if (open) {
      setFormData(getInitialFormData())
      setError('')
      setActiveTab('details')
    }
  }

  // Cuts state
  const [cutsLoading, setCutsLoading] = useState(false)
  const [activeCuts, setActiveCuts] = useState<HandicapCutRecord[]>([])
  const [expiredCuts, setExpiredCuts] = useState<HandicapCutRecord[]>([])
  const [totalCut, setTotalCut] = useState(0)
  const [addingCut, setAddingCut] = useState(false)
  const [newCutReason, setNewCutReason] = useState('')

  const fetchCuts = async () => {
    setCutsLoading(true)
    try {
      const response = await fetch(`/api/admin/members/${member.id}/handicap-cuts`)
      if (response.ok) {
        const data = await response.json()
        setActiveCuts(data.activeCuts || [])
        setExpiredCuts(data.expiredCuts || [])
        const newTotalCut = data.member?.totalCut || 0
        setTotalCut(newTotalCut)
        // Notify parent of cut change for immediate UI update
        onCutChange?.(member.id, newTotalCut)
      }
    } catch (error) {
      console.error('Error fetching cuts:', error)
    } finally {
      setCutsLoading(false)
    }
  }

  useEffect(() => {
    if (isOpen && activeTab === 'cuts') {
      fetchCuts()
    }
  }, [isOpen, activeTab, member.id])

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
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          phone: formData.phone || null,
          handicap: parseFloat(formData.handicap),
          homeGolfClub: formData.homeGolfClub || null,
          placeOfBirth: formData.placeOfBirth || null,
          membershipType: formData.membershipType
        }),
      })

      if (response.ok) {
        setIsOpen(false)
        toast({ title: 'Member updated', description: `${formData.name}'s details were saved.` })
        // Update parent state if callback provided, otherwise reload
        if (onMemberUpdate) {
          onMemberUpdate({
            id: member.id,
            name: formData.name,
            email: formData.email,
            phone: formData.phone || undefined,
            handicap: parseFloat(formData.handicap),
            homeGolfClub: formData.homeGolfClub || null,
            placeOfBirth: formData.placeOfBirth || null,
            membershipType: formData.membershipType
          })
        } else {
          window.location.reload()
        }
      } else {
        const errorData = await response.json()
        setError(errorData.error || 'Failed to update member')
      }
    } catch {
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
        window.location.reload()
      } else {
        const errorData = await response.json()
        setError(errorData.error || 'Failed to delete member')
      }
    } catch {
      setError('An error occurred while deleting the member')
    } finally {
      setIsDeleting(false)
    }
  }

  const handleAddCut = async () => {
    if (!newCutReason.trim()) return
    setAddingCut(true)

    try {
      const response = await fetch(`/api/admin/members/${member.id}/handicap-cuts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: newCutReason.trim() })
      })

      if (response.ok) {
        setNewCutReason('')
        fetchCuts()
        router.refresh() // Revalidate server components (dashboard, profile)
      }
    } catch (error) {
      console.error('Error adding cut:', error)
    } finally {
      setAddingCut(false)
    }
  }

  const handleCancelCut = async (cutId: string) => {
    try {
      const response = await fetch(`/api/admin/members/${member.id}/handicap-cuts?cutId=${cutId}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        fetchCuts()
        router.refresh() // Revalidate server components (dashboard, profile)
      }
    } catch (error) {
      console.error('Error cancelling cut:', error)
    }
  }

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: '2-digit'
    })
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => handleOpenChange(true)}
        className="text-blue-600 border-blue-200 hover:bg-blue-50 w-8 h-8 p-0"
        title="Edit Member"
        aria-label="Edit Member"
        data-testid="edit-member-button"
      >
        <Edit className="w-4 h-4" />
      </Button>

      <Dialog open={isOpen} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold text-blue-600">Edit Member</DialogTitle>
            <DialogDescription>
              {member.name} • #{member.memberNumber}
            </DialogDescription>
          </DialogHeader>

          {/* Tab buttons */}
          <div className="flex gap-2 border-b pb-2">
            <Button
              variant={activeTab === 'details' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setActiveTab('details')}
              className={activeTab === 'details' ? 'bg-blue-600' : ''}
            >
              Details
            </Button>
            <Button
              variant={activeTab === 'cuts' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setActiveTab('cuts')}
              className={activeTab === 'cuts' ? 'bg-amber-600' : ''}
            >
              <Trophy className="w-4 h-4 mr-1" />
              Cuts {totalCut > 0 && `(${totalCut})`}
            </Button>
          </div>

          {/* Details Tab */}
          {activeTab === 'details' && (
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
                  style={{ fontSize: '16px' }}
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
                  style={{ fontSize: '16px' }}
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
                  style={{ fontSize: '16px' }}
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
                  required
                  className="mt-1"
                  style={{ fontSize: '16px' }}
                />
              </div>

              <div>
                <Label htmlFor="homeGolfClub">Home Golf Club</Label>
                <Input
                  id="homeGolfClub"
                  name="homeGolfClub"
                  value={formData.homeGolfClub}
                  onChange={handleInputChange}
                  placeholder="e.g., Muirfield Golf Club"
                  className="mt-1"
                  style={{ fontSize: '16px' }}
                />
              </div>

              <div>
                <Label htmlFor="placeOfBirth">Place of Birth (Origin)</Label>
                <Input
                  id="placeOfBirth"
                  name="placeOfBirth"
                  value={formData.placeOfBirth}
                  onChange={handleInputChange}
                  placeholder="e.g., Dublin, Ireland"
                  className="mt-1"
                  style={{ fontSize: '16px' }}
                />
              </div>

              <div>
                <Label htmlFor="membershipType">Membership Type</Label>
                <Select
                  value={formData.membershipType}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, membershipType: value }))}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="full">
                      <span className="flex items-center gap-2">
                        Full Member
                        <span className="text-xs text-green-600">(Irish-born)</span>
                      </span>
                    </SelectItem>
                    <SelectItem value="associate">
                      <span className="flex items-center gap-2">
                        Associate Member
                        <span className="text-xs text-amber-600">(Non-Irish)</span>
                      </span>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 rounded-md p-3">
                  <div className="text-red-800 text-sm">{error}</div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:justify-between items-stretch sm:items-center gap-3 pt-4 border-t">
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => setShowDeleteDialog(true)}
                  className="bg-red-600 hover:bg-red-700 order-3 sm:order-1"
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete
                </Button>
                <div className="flex gap-3 order-1 sm:order-2">
                  <Button type="button" variant="outline" onClick={() => setIsOpen(false)} disabled={loading} className="flex-1 sm:flex-none">
                    Cancel
                  </Button>
                  <Button type="submit" disabled={loading} className="bg-blue-600 hover:bg-blue-700 flex-1 sm:flex-none">
                    <Save className="w-4 h-4 mr-2" />
                    {loading ? 'Saving...' : 'Save'}
                  </Button>
                </div>
              </div>
            </form>
          )}

          {/* Cuts Tab */}
          {activeTab === 'cuts' && (
            <div className="space-y-4">
              {/* Summary */}
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                <div className="flex justify-between items-center text-sm">
                  <span>Base Handicap:</span>
                  <span className="font-medium">{member.handicap}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span>Total Cut:</span>
                  <span className="font-medium text-amber-700">-{totalCut}</span>
                </div>
                <div className="flex justify-between items-center text-sm font-semibold border-t border-amber-200 pt-2 mt-2">
                  <span>Playing Handicap:</span>
                  <span>{Math.max(0, member.handicap - totalCut).toFixed(1)}</span>
                </div>
              </div>

              {/* Add Manual Cut */}
              <div className="space-y-2">
                <Label className="text-sm">Add Manual Cut</Label>
                <div className="flex gap-2">
                  <Input
                    value={newCutReason}
                    onChange={(e) => setNewCutReason(e.target.value)}
                    placeholder="Reason (e.g., Committee decision)"
                    className="flex-1"
                    style={{ fontSize: '16px' }}
                  />
                  <Button
                    onClick={handleAddCut}
                    disabled={!newCutReason.trim() || addingCut}
                    className="bg-amber-600 hover:bg-amber-700"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
                <p className="text-xs text-gray-500">Adds -1 stroke, expires in 1 year</p>
              </div>

              {/* Active Cuts */}
              {cutsLoading ? (
                <div className="text-center py-4 text-gray-500">Loading cuts...</div>
              ) : activeCuts.length > 0 ? (
                <div className="space-y-2">
                  <Label className="text-sm">Active Cuts ({activeCuts.length})</Label>
                  {activeCuts.map(cut => (
                    <div key={cut.id} className="bg-white border rounded-lg p-3">
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded text-sm font-medium">
                              -{cut.amount}
                            </span>
                            <span className="text-sm font-medium truncate">
                              {cut.reason || 'No reason'}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 text-xs text-gray-500 mt-1">
                            <Calendar className="w-3 h-3" />
                            <span>Expires: {formatDate(cut.expiresAt)}</span>
                            {cut.daysUntilExpiry !== undefined && (
                              <span className={cut.daysUntilExpiry <= 30 ? 'text-amber-600' : ''}>
                                ({cut.daysUntilExpiry} days)
                              </span>
                            )}
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleCancelCut(cut.id)}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50 h-8 px-2"
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-4 text-gray-500 text-sm">
                  No active handicap cuts
                </div>
              )}

              {/* Expired Cuts */}
              {expiredCuts.length > 0 && (
                <Accordion type="single" collapsible>
                  <AccordionItem value="expired" className="border-0">
                    <AccordionTrigger className="text-sm text-gray-500 py-2">
                      Expired Cuts ({expiredCuts.length})
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="space-y-2">
                        {expiredCuts.map(cut => (
                          <div key={cut.id} className="bg-gray-50 border rounded-lg p-3 opacity-60">
                            <div className="flex items-center gap-2">
                              <span className="bg-gray-200 text-gray-600 px-2 py-0.5 rounded text-sm font-medium line-through">
                                -{cut.amount}
                              </span>
                              <span className="text-sm text-gray-500 truncate">
                                {cut.reason || 'No reason'}
                              </span>
                            </div>
                            <div className="text-xs text-gray-400 mt-1">
                              Expired: {formatDate(cut.expiresAt)}
                            </div>
                          </div>
                        ))}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              )}

              <div className="pt-4 border-t">
                <Button variant="outline" onClick={() => setIsOpen(false)} className="w-full">
                  Close
                </Button>
              </div>
            </div>
          )}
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
                  <p className="text-red-800 text-sm font-medium">Warning:</p>
                  <ul className="text-red-700 text-sm mt-2 space-y-1">
                    <li>• This action cannot be undone</li>
                    <li>• All member bookings will also be deleted</li>
                    <li>• All handicap cuts will be deleted</li>
                  </ul>
                </div>
              </div>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)} disabled={isDeleting} className="w-full sm:w-auto">
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isDeleting} className="w-full sm:w-auto bg-red-600 hover:bg-red-700">
              {isDeleting ? 'Deleting...' : (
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
