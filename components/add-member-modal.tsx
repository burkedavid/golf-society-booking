'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogFooter, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger 
} from '@/components/ui/dialog'
import { UserPlus, Loader2, Mail, Phone, Trophy, Lock, User, Key, Copy, Check, MapPin, Building, Users } from 'lucide-react'
import { useToast } from '@/components/ui/use-toast'

interface AddMemberModalProps {
  onMemberAdded?: () => void
}

export function AddMemberModal({ onMemberAdded }: AddMemberModalProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const router = useRouter()
  const { toast } = useToast()

  const getInitialFormData = () => ({
    name: '',
    email: '',
    phone: '',
    handicap: '28',
    password: '',
    placeOfBirth: '',
    homeGolfClub: '',
    proposingMember: ''
  })

  const [formData, setFormData] = useState(getInitialFormData()) 

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError('')

    try {
      const response = await fetch('/api/admin/members', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...formData,
          handicap: parseFloat(formData.handicap) || 28,
          phone: formData.phone || undefined,
          placeOfBirth: formData.placeOfBirth || undefined,
          homeGolfClub: formData.homeGolfClub || undefined,
          proposingMember: formData.proposingMember || undefined
        }),
      })

      if (response.ok) {
        const memberName = formData.name
        setIsOpen(false)
        setFormData(getInitialFormData())

        toast({
          title: 'Member created',
          description: `${memberName} has been added successfully.`
        })

        // Refresh the page to show the new member
        router.refresh()

        if (onMemberAdded) {
          onMemberAdded()
        }
      } else {
        const errorData = await response.json()
        setError(errorData.error || 'Failed to create member')
      }
    } catch (error) {
      console.error('Error creating member:', error)
      setError('An error occurred while creating the member')
    } finally {
      setIsLoading(false)
    }
  }

  const handleInputChange = (field: string, value: string | number) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }))
  }

  // Track when user switches away from the app (e.g., to WhatsApp)
  // to prevent the dialog from closing on mobile app-switch
  const wasHiddenRef = useRef(false)

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        wasHiddenRef.current = true
      } else {
        // Clear the flag after a short delay to allow any pending
        // close events triggered by the app-switch to be ignored
        setTimeout(() => { wasHiddenRef.current = false }, 500)
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [])

  const handleOpenChange = (open: boolean) => {
    // Prevent dialog from closing when returning from another app on mobile
    if (!open && wasHiddenRef.current) return
    setIsOpen(open)
    if (open) {
      // Reset form when opening modal
      setFormData(getInitialFormData())
      setError('')
      setCopied(false)
    }
  }

  const generatePassword = () => {
    // Generate a secure random password
    const length = 12
    const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*'
    let password = ''

    // Ensure at least one of each type
    password += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(Math.random() * 26)] // Uppercase
    password += 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)] // Lowercase
    password += '0123456789'[Math.floor(Math.random() * 10)] // Number
    password += '!@#$%^&*'[Math.floor(Math.random() * 8)] // Special char

    // Fill the rest randomly
    for (let i = password.length; i < length; i++) {
      password += charset[Math.floor(Math.random() * charset.length)]
    }

    // Shuffle the password
    password = password.split('').sort(() => Math.random() - 0.5).join('')

    handleInputChange('password', password)
    setCopied(false)
  }

  const copyToClipboard = async () => {
    if (formData.password) {
      try {
        await navigator.clipboard.writeText(formData.password)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      } catch (err) {
        console.error('Failed to copy password:', err)
      }
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white h-9">
          <UserPlus className="w-4 h-4 sm:mr-1.5" />
          <span className="hidden sm:inline">Add Member</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center text-xl">
            <UserPlus className="w-5 h-5 mr-2 text-blue-600" />
            Add New Member
          </DialogTitle>
          <DialogDescription>
            Create a new member account for the Irish Golf Society Scotland
          </DialogDescription>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Personal Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center">
              <User className="w-4 h-4 mr-2 text-green-600" />
              Personal Information
            </h3>
            
            <div>
              <Label htmlFor="name" className="text-sm font-medium">Full Name *</Label>
              <Input
                id="name"
                type="text"
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                placeholder="Enter full name"
                required
                className="mt-1"
                style={{ fontSize: '16px' }}
              />
            </div>

            <div>
              <Label htmlFor="email" className="text-sm font-medium">Email Address *</Label>
              <div className="relative mt-1">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail className="h-4 w-4 text-gray-400" />
                </div>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                  placeholder="Enter email address"
                  required
                  className="pl-10"
                  autoComplete="off"
                  style={{ fontSize: '16px' }}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="phone" className="text-sm font-medium">Phone Number</Label>
              <div className="relative mt-1">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Phone className="h-4 w-4 text-gray-400" />
                </div>
                <Input
                  id="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => handleInputChange('phone', e.target.value)}
                  placeholder="Enter phone number (optional)"
                  className="pl-10"
                  style={{ fontSize: '16px' }}
                />
              </div>
            </div>
          </div>

          {/* Golf Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center">
              <Trophy className="w-4 h-4 mr-2 text-green-600" />
              Golf Information
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="handicap" className="text-sm font-medium">Handicap *</Label>
                <Input
                  id="handicap"
                  type="number"
                  min="0"
                  max="54"
                  step="0.1"
                  value={formData.handicap}
                  onChange={(e) => handleInputChange('handicap', e.target.value)}
                  placeholder="e.g. 17.2"
                  required
                  className="mt-1"
                  style={{ fontSize: '16px' }}
                />
              </div>

              <div>
                <Label htmlFor="homeGolfClub" className="text-sm font-medium">Home Golf Club</Label>
                <div className="relative mt-1">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Building className="h-4 w-4 text-gray-400" />
                  </div>
                  <Input
                    id="homeGolfClub"
                    type="text"
                    value={formData.homeGolfClub}
                    onChange={(e) => handleInputChange('homeGolfClub', e.target.value)}
                    placeholder="e.g. Muirfield"
                    className="pl-10"
                    style={{ fontSize: '16px' }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Additional Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center">
              <MapPin className="w-4 h-4 mr-2 text-green-600" />
              Additional Information
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="placeOfBirth" className="text-sm font-medium">Place of Birth</Label>
                <div className="relative mt-1">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <MapPin className="h-4 w-4 text-gray-400" />
                  </div>
                  <Input
                    id="placeOfBirth"
                    type="text"
                    value={formData.placeOfBirth}
                    onChange={(e) => handleInputChange('placeOfBirth', e.target.value)}
                    placeholder="e.g. Dublin, Ireland"
                    className="pl-10"
                    style={{ fontSize: '16px' }}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="proposingMember" className="text-sm font-medium">Member Referral</Label>
                <div className="relative mt-1">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Users className="h-4 w-4 text-gray-400" />
                  </div>
                  <Input
                    id="proposingMember"
                    type="text"
                    value={formData.proposingMember}
                    onChange={(e) => handleInputChange('proposingMember', e.target.value)}
                    placeholder="e.g. Seamus O'Connor"
                    className="pl-10"
                    style={{ fontSize: '16px' }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Account Security */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center">
              <Lock className="w-4 h-4 mr-2 text-green-600" />
              Account Security
            </h3>
            
            <div>
              <Label htmlFor="password" className="text-sm font-medium">Password *</Label>
              <div className="relative mt-1">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-4 w-4 text-gray-400" />
                </div>
                <Input
                  id="password"
                  type="text"
                  value={formData.password}
                  onChange={(e) => handleInputChange('password', e.target.value)}
                  placeholder="Enter password (min 8 characters)"
                  required
                  minLength={8}
                  className="pl-10 pr-24"
                  autoComplete="new-password"
                  style={{ fontSize: '16px' }}
                />
                <div className="absolute inset-y-0 right-0 flex items-center gap-1 pr-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={copyToClipboard}
                    disabled={!formData.password}
                    className="h-7 w-7 p-0 hover:bg-green-100"
                    title="Copy password"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5 text-green-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-gray-500" />
                    )}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={generatePassword}
                    className="h-7 w-7 p-0 hover:bg-blue-100"
                    title="Generate password"
                  >
                    <Key className="h-3.5 w-3.5 text-blue-600" />
                  </Button>
                </div>
              </div>
              <div className="flex items-center justify-between mt-1">
                <p className="text-xs text-gray-500">
                  Password must be at least 8 characters long
                </p>
                {copied && (
                  <p className="text-xs text-green-600 font-medium">
                    Copied!
                  </p>
                )}
              </div>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3">
              <p className="text-red-700 text-sm font-medium">{error}</p>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isLoading}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4 mr-2" />
                  Create Member
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
} 