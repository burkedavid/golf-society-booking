'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { User, Mail, Phone, Trophy, Save, Loader2, Lock, Key, Copy, Check, Camera } from 'lucide-react'
import { ProfilePhotoUpload } from '@/components/profile-photo-upload'

interface User {
  id: string
  name: string
  email: string
  phone: string | null
  memberNumber: string
  handicap: number
  role: string
  profileImageUrl?: string | null
}

interface ProfileClientProps {
  user: User
}

export function ProfileClient({ user }: ProfileClientProps) {
  // Use local state for current user data that can be updated
  const [currentUser, setCurrentUser] = useState(user)
  const [profileImageUrl, setProfileImageUrl] = useState(user.profileImageUrl)
  const [formData, setFormData] = useState({
    email: user.email,
    phone: user.phone || '',
    handicap: user.handicap
  })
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
  const router = useRouter()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    setMessage(null)

    try {
      const response = await fetch('/api/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      })

      if (response.ok) {
        const result = await response.json()
        setMessage({ type: 'success', text: 'Profile updated successfully!' })
        
        // Update the local user state with the new data
        setCurrentUser(prev => ({
          ...prev,
          email: formData.email,
          phone: formData.phone || null,
          handicap: formData.handicap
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
    <div className="space-y-6 sm:space-y-8">
      {/* Member Information Display - Mobile Optimized */}
      <Card className="bg-gradient-to-r from-green-50 to-emerald-50 border-green-200">
        <CardHeader className="pb-3 p-4 sm:p-6">
          <CardTitle className="text-base sm:text-lg flex items-center text-green-800">
            <User className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
            Member Profile
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 pt-0">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <Label className="text-xs sm:text-sm font-medium text-green-700">Full Name</Label>
              <p className="text-gray-900 font-semibold text-sm sm:text-base">{currentUser.name}</p>
            </div>
            <div>
              <Label className="text-xs sm:text-sm font-medium text-green-700">Member Number</Label>
              <p className="text-gray-900 font-semibold text-sm sm:text-base">#{currentUser.memberNumber}</p>
            </div>
            <div>
              <Label className="text-xs sm:text-sm font-medium text-emerald-700 flex items-center">
                <Trophy className="w-3 h-3 mr-1" />
                Current Handicap
              </Label>
              <p className="text-xl sm:text-2xl font-bold text-emerald-800">{currentUser.handicap}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Profile Photo - Mobile Optimized */}
      <Card className="bg-white border-gray-200">
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-lg sm:text-xl flex items-center text-gray-800">
            <Camera className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
            Profile Photo
          </CardTitle>
          <CardDescription className="text-sm sm:text-base">
            Add a photo so other members can recognize you
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 pt-0">
          <ProfilePhotoUpload
            user={{ name: currentUser.name, profileImageUrl }}
            onPhotoChange={(url) => {
              setProfileImageUrl(url)
              router.refresh()
            }}
          />
        </CardContent>
      </Card>

      {/* Update Form - Mobile Optimized */}
      <Card className="bg-white border-gray-200">
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-lg sm:text-xl flex items-center text-gray-800">
            <Save className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
            Update Your Information
          </CardTitle>
          <CardDescription className="text-sm sm:text-base">
            Keep your contact details and handicap current for the best experience
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 pt-0">
          <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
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
                className="w-full text-sm sm:text-base"
                required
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
                className="w-full text-sm sm:text-base"
                placeholder="e.g., +44 7123 456789"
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
                type="number"
                min="0"
                max="54"
                step="0.1"
                value={formData.handicap}
                onChange={(e) => handleInputChange('handicap', parseFloat(e.target.value) || 0)}
                className="w-full text-sm sm:text-base"
                placeholder="e.g., 17.2"
                required
              />
              <p className="text-xs text-gray-500">
                Keep this updated for accurate pairing and competition purposes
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
                className="bg-green-600 hover:bg-green-700 text-white px-6 sm:px-8 py-2 text-sm sm:text-base"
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

      {/* Change Password - Mobile Optimized */}
      <Card className="bg-white border-gray-200">
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-lg sm:text-xl flex items-center text-gray-800">
            <Lock className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
            Change Password
          </CardTitle>
          <CardDescription className="text-sm sm:text-base">
            Update your password to keep your account secure
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 pt-0">
          <form onSubmit={handlePasswordChange} className="space-y-4 sm:space-y-6">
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
                className="w-full text-sm sm:text-base"
                placeholder="Enter your current password"
                required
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
                  className="w-full text-sm sm:text-base pr-24"
                  placeholder="Enter new password (min 8 characters)"
                  required
                  minLength={8}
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
                className="w-full text-sm sm:text-base"
                placeholder="Re-enter new password"
                required
                minLength={8}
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