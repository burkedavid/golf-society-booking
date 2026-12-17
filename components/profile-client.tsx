'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { User, Mail, Phone, Trophy, Save, Loader2, Lock, Key, Copy, Check, Camera, MapPin, Calendar, Scissors } from 'lucide-react'
import { ProfilePhotoUpload } from '@/components/profile-photo-upload'

interface HandicapCut {
  id: string
  amount: number
  reason: string | null
  appliedAt: string
  expiresAt: string
  daysUntilExpiry: number
}

interface User {
  id: string
  name: string
  email: string
  phone: string | null
  memberNumber: string
  handicap: number
  role: string
  profileImageUrl?: string | null
  homeGolfClub?: string | null
}

interface ProfileClientProps {
  user: User
  initialCuts?: HandicapCut[]
  initialTotalCut?: number
}

export function ProfileClient({ user, initialCuts, initialTotalCut }: ProfileClientProps) {
  // Use local state for current user data that can be updated
  const [currentUser, setCurrentUser] = useState(user)
  const [profileImageUrl, setProfileImageUrl] = useState(user.profileImageUrl)
  const [formData, setFormData] = useState({
    email: user.email,
    phone: user.phone || '',
    handicap: user.handicap,
    homeGolfClub: user.homeGolfClub || ''
  })
  const [handicapInputValue, setHandicapInputValue] = useState(user.handicap.toString())
  const [handicapError, setHandicapError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null)
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  })
  const [isChangingPassword, setIsChangingPassword] = useState(false)
  const [passwordMessage, setPasswordMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const [handicapCuts, setHandicapCuts] = useState<HandicapCut[]>(initialCuts || [])
  const [cutsLoading, setCutsLoading] = useState(!initialCuts)
  const [totalCut, setTotalCut] = useState(initialTotalCut ?? 0)
  const router = useRouter()

  // Only fetch client-side if no initial data was provided (fallback)
  useEffect(() => {
    if (initialCuts) return
    const fetchCuts = async () => {
      try {
        const response = await fetch('/api/profile/handicap-cuts')
        if (response.ok) {
          const data = await response.json()
          setHandicapCuts(data.cuts || [])
          setTotalCut(data.totalCut || 0)
        }
      } catch (error) {
        console.error('Error fetching handicap cuts:', error)
      } finally {
        setCutsLoading(false)
      }
    }
    fetchCuts()
  }, [initialCuts])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setMessage(null)
    setHandicapError(null)

    // Validate the raw handicap input at submit time - never coerce empty to 0
    const trimmed = handicapInputValue.trim()
    const handicap = trimmed === '' ? NaN : Number(trimmed)
    if (!Number.isFinite(handicap) || handicap < 0 || handicap > 54) {
      setHandicapError('Handicap must be between 0 and 54')
      return
    }

    setIsSubmitting(true)
    const payload = { ...formData, handicap }

    try {
      const response = await fetch('/api/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })

      if (response.ok) {
        const result = await response.json()
        setMessage({ type: 'success', text: 'Profile updated successfully!' })
        setFormData(prev => ({ ...prev, handicap }))
        setHandicapInputValue(handicap.toString())

        // Update the local user state with the new data
        setCurrentUser(prev => ({
          ...prev,
          email: formData.email,
          phone: formData.phone || null,
          handicap,
          homeGolfClub: formData.homeGolfClub || null
        }))
        
        // Refresh the page to update session data
        router.refresh()
      } else {
        const error = await response.json()
        setMessage({ type: 'error', text: error.message || 'Failed to update profile' })
      }
    } catch (error) {
      console.error('Error updating profile:', error)
      setMessage({ type: 'error', text: 'An error occurred while updating your profile' })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleInputChange = (field: string, value: string | number) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }))
  }

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsChangingPassword(true)
    setPasswordMessage(null)

    // Validation
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordMessage({ type: 'error', text: 'New passwords do not match' })
      setIsChangingPassword(false)
      return
    }

    if (passwordData.newPassword.length < 8) {
      setPasswordMessage({ type: 'error', text: 'Password must be at least 8 characters long' })
      setIsChangingPassword(false)
      return
    }

    try {
      const response = await fetch('/api/profile/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          currentPassword: passwordData.currentPassword,
          newPassword: passwordData.newPassword
        }),
      })

      if (response.ok) {
        setPasswordMessage({ type: 'success', text: 'Password changed successfully!' })
        setPasswordData({
          currentPassword: '',
          newPassword: '',
          confirmPassword: ''
        })
      } else {
        const error = await response.json()
        setPasswordMessage({ type: 'error', text: error.message || 'Failed to change password' })
      }
    } catch (error) {
      console.error('Error changing password:', error)
      setPasswordMessage({ type: 'error', text: 'An error occurred while changing your password' })
    } finally {
      setIsChangingPassword(false)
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

    setPasswordData(prev => ({
      ...prev,
      newPassword: password,
      confirmPassword: password
    }))
    setCopied(false)
  }

  const copyToClipboard = async () => {
    if (passwordData.newPassword) {
      try {
        await navigator.clipboard.writeText(passwordData.newPassword)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      } catch (err) {
        console.error('Failed to copy password:', err)
      }
    }
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Member Info - Compact inline display */}
      <div className="flex items-center justify-between flex-wrap gap-2 text-sm bg-green-50 rounded-lg p-3 border border-green-200">
        <div className="flex items-center gap-4">
          <span className="text-green-700">{currentUser.name}</span>
          <span className="text-green-600">#{currentUser.memberNumber}</span>
        </div>
        <div className="flex items-center gap-1 text-emerald-700 font-semibold">
          <Trophy className="w-4 h-4" />
          Handicap: {currentUser.handicap}
        </div>
      </div>

      {/* Handicap Cuts Section - Only show if member has cuts or loading */}
      {(cutsLoading || totalCut > 0) && (
        <Card className="bg-white border-amber-200">
          <CardHeader className="p-3 sm:p-4 pb-2 bg-amber-50 rounded-t-lg">
            <CardTitle className="text-base flex items-center text-amber-800">
              <Scissors className="w-4 h-4 mr-2" />
              Handicap Cuts
              {totalCut > 0 && (
                <span className="ml-2 bg-amber-600 text-white text-xs px-2 py-0.5 rounded-full">
                  -{totalCut}
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 sm:p-4 pt-2">
            {cutsLoading ? (
              <div className="flex items-center justify-center py-4 text-gray-500 text-sm">
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Loading cuts...
              </div>
            ) : (
              <div className="space-y-3">
                {/* Summary */}
                <div className="bg-amber-50 rounded-lg p-3 border border-amber-200">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-amber-700">Base Handicap:</span>
                    <span className="font-medium">{currentUser.handicap}</span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-amber-700">Total Cut:</span>
                    <span className="font-medium text-red-600">-{totalCut}</span>
                  </div>
                  <div className="flex justify-between items-center text-sm font-semibold border-t border-amber-200 pt-2 mt-2">
                    <span className="text-amber-800">Playing Handicap:</span>
                    <span className="text-emerald-700">{Math.max(0, currentUser.handicap - totalCut).toFixed(1)}</span>
                  </div>
                </div>

                {/* Active Cuts List */}
                {handicapCuts.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs text-gray-500 uppercase font-medium">Active Cuts</p>
                    {handicapCuts.map(cut => (
                      <div key={cut.id} className="flex items-center gap-2 text-sm py-1.5 border-b last:border-b-0">
                        <span className="bg-red-100 text-red-800 px-1.5 py-0.5 rounded text-xs font-medium flex-shrink-0">
                          -{cut.amount}
                        </span>
                        <span className="truncate flex-1 min-w-0">
                          {cut.reason || 'Competition win'}
                        </span>
                        <span className="text-xs text-gray-400 flex-shrink-0">
                          exp {new Date(cut.expiresAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' })}
                        </span>
                        {cut.daysUntilExpiry <= 90 && (
                          <span className={`text-xs flex-shrink-0 ${cut.daysUntilExpiry <= 30 ? 'text-red-600 font-medium' : 'text-amber-600'}`}>
                            {cut.daysUntilExpiry}d
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <p className="text-xs text-gray-500 text-center">
                  Cuts expire 1 year after being applied
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Profile Photo - Compact */}
      <Card className="bg-white border-gray-200">
        <CardHeader className="p-3 sm:p-4 pb-2">
          <CardTitle className="text-base flex items-center text-gray-800">
            <Camera className="w-4 h-4 mr-2" />
            Profile Photo
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 sm:p-4 pt-0">
          <ProfilePhotoUpload
            user={{ name: currentUser.name, profileImageUrl }}
            onPhotoChange={(url) => {
              setProfileImageUrl(url)
              router.refresh()
            }}
          />
        </CardContent>
      </Card>

      {/* Update Form - Compact */}
      <Card className="bg-white border-gray-200">
        <CardHeader className="p-3 sm:p-4 pb-2">
          <CardTitle className="text-base flex items-center text-gray-800">
            <Save className="w-4 h-4 mr-2" />
            Update Your Information
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 sm:p-4 pt-0">
          <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
            {/* Email */}
            <div className="space-y-2">
              <Label htmlFor="email" className="flex items-center text-sm font-medium">
                <Mail className="w-3 h-3 sm:w-4 sm:h-4 mr-2 text-green-600" />
                Email Address
              </Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => handleInputChange('email', e.target.value)}
                className="w-full"
                required
                style={{ fontSize: '16px' }}
              />
              <p className="text-xs text-gray-500">
                This email will be used for booking confirmations and society communications
              </p>
            </div>

            {/* Phone */}
            <div className="space-y-2">
              <Label htmlFor="phone" className="flex items-center text-sm font-medium">
                <Phone className="w-3 h-3 sm:w-4 sm:h-4 mr-2 text-emerald-600" />
                Phone Number
              </Label>
              <Input
                id="phone"
                type="tel"
                value={formData.phone}
                onChange={(e) => handleInputChange('phone', e.target.value)}
                className="w-full"
                placeholder="e.g., +44 7123 456789"
                style={{ fontSize: '16px' }}
              />
              <p className="text-xs text-gray-500">
                Optional - for urgent communications about outings
              </p>
            </div>

            {/* Handicap */}
            <div className="space-y-2">
              <Label htmlFor="handicap" className="flex items-center text-sm font-medium">
                <Trophy className="w-3 h-3 sm:w-4 sm:h-4 mr-2 text-yellow-600" />
                Golf Handicap
              </Label>
              <Input
                id="handicap"
                type="text"
                inputMode="decimal"
                pattern="[0-9]*\.?[0-9]*"
                value={handicapInputValue}
                onChange={(e) => {
                  // Keep the raw string (allows intermediate states like "31." while typing);
                  // range validation happens at submit time
                  setHandicapInputValue(e.target.value.replace(/[^0-9.]/g, ''))
                  if (handicapError) setHandicapError(null)
                }}
                className={`w-full ${handicapError ? 'border-red-500 focus-visible:ring-red-500' : ''}`}
                placeholder="e.g., 17.2"
                aria-invalid={!!handicapError}
                aria-describedby={handicapError ? 'handicap-error' : undefined}
                style={{ fontSize: '16px' }}
              />
              {handicapError ? (
                <p id="handicap-error" className="text-xs text-red-600" role="alert">
                  {handicapError}
                </p>
              ) : (
                <p className="text-xs text-gray-500">
                  Keep this updated for accurate pairing and competition purposes
                </p>
              )}
            </div>

            {/* Home Golf Club */}
            <div className="space-y-2">
              <Label htmlFor="homeGolfClub" className="flex items-center text-sm font-medium">
                <MapPin className="w-3 h-3 sm:w-4 sm:h-4 mr-2 text-blue-600" />
                Home Golf Club
              </Label>
              <Input
                id="homeGolfClub"
                type="text"
                value={formData.homeGolfClub}
                onChange={(e) => handleInputChange('homeGolfClub', e.target.value)}
                className="w-full"
                placeholder="e.g., Muirfield Golf Club"
                style={{ fontSize: '16px' }}
              />
              <p className="text-xs text-gray-500">
                Displayed in the member directory so others can find members at their club
              </p>
            </div>

            {/* Message Display */}
            {message && (
              <div className={`p-3 sm:p-4 rounded-lg text-sm sm:text-base ${
                message.type === 'success' 
                  ? 'bg-green-50 border border-green-200 text-green-800' 
                  : 'bg-red-50 border border-red-200 text-red-800'
              }`}>
                {message.text}
              </div>
            )}

            {/* Submit Button */}
            <div className="flex justify-end pt-2">
              <Button
                type="submit"
                disabled={isSubmitting}
                className="bg-club-green hover:bg-emerald-900 text-white px-6 sm:px-8 py-2 text-sm sm:text-base"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3 h-3 sm:w-4 sm:h-4 mr-2 animate-spin" />
                    Updating...
                  </>
                ) : (
                  <>
                    <Save className="w-3 h-3 sm:w-4 sm:h-4 mr-2" />
                    Update Profile
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Change Password - Compact */}
      <Card className="bg-white border-gray-200">
        <CardHeader className="p-3 sm:p-4 pb-2">
          <CardTitle className="text-base flex items-center text-gray-800">
            <Lock className="w-4 h-4 mr-2" />
            Change Password
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 sm:p-4 pt-0">
          <form onSubmit={handlePasswordChange} className="space-y-3 sm:space-y-4">
            {/* Current Password */}
            <div className="space-y-2">
              <Label htmlFor="currentPassword" className="flex items-center text-sm font-medium">
                <Lock className="w-3 h-3 sm:w-4 sm:h-4 mr-2 text-gray-600" />
                Current Password
              </Label>
              <Input
                id="currentPassword"
                type="password"
                value={passwordData.currentPassword}
                onChange={(e) => setPasswordData(prev => ({ ...prev, currentPassword: e.target.value }))}
                className="w-full"
                placeholder="Enter your current password"
                required
                style={{ fontSize: '16px' }}
              />
            </div>

            {/* New Password */}
            <div className="space-y-2">
              <Label htmlFor="newPassword" className="flex items-center text-sm font-medium">
                <Lock className="w-3 h-3 sm:w-4 sm:h-4 mr-2 text-green-600" />
                New Password
              </Label>
              <div className="relative">
                <Input
                  id="newPassword"
                  type="text"
                  value={passwordData.newPassword}
                  onChange={(e) => setPasswordData(prev => ({ ...prev, newPassword: e.target.value }))}
                  className="w-full pr-24"
                  placeholder="Enter new password (min 8 characters)"
                  required
                  minLength={8}
                  style={{ fontSize: '16px' }}
                />
                <div className="absolute inset-y-0 right-0 flex items-center gap-1 pr-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={copyToClipboard}
                    disabled={!passwordData.newPassword}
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
              <p className="text-xs text-gray-500">
                Password must be at least 8 characters long
              </p>
            </div>

            {/* Confirm Password */}
            <div className="space-y-2">
              <Label htmlFor="confirmPassword" className="flex items-center text-sm font-medium">
                <Lock className="w-3 h-3 sm:w-4 sm:h-4 mr-2 text-emerald-600" />
                Confirm New Password
              </Label>
              <Input
                id="confirmPassword"
                type="password"
                value={passwordData.confirmPassword}
                onChange={(e) => setPasswordData(prev => ({ ...prev, confirmPassword: e.target.value }))}
                className="w-full"
                placeholder="Re-enter new password"
                required
                minLength={8}
                style={{ fontSize: '16px' }}
              />
            </div>

            {/* Message Display */}
            {passwordMessage && (
              <div className={`p-3 sm:p-4 rounded-lg text-sm sm:text-base ${
                passwordMessage.type === 'success'
                  ? 'bg-green-50 border border-green-200 text-green-800'
                  : 'bg-red-50 border border-red-200 text-red-800'
              }`}>
                {passwordMessage.text}
              </div>
            )}

            {/* Submit Button */}
            <div className="flex justify-end pt-2">
              <Button
                type="submit"
                disabled={isChangingPassword}
                className="bg-blue-600 hover:bg-blue-700 text-white px-6 sm:px-8 py-2 text-sm sm:text-base"
              >
                {isChangingPassword ? (
                  <>
                    <Loader2 className="w-3 h-3 sm:w-4 sm:h-4 mr-2 animate-spin" />
                    Changing...
                  </>
                ) : (
                  <>
                    <Lock className="w-3 h-3 sm:w-4 sm:h-4 mr-2" />
                    Change Password
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
} 