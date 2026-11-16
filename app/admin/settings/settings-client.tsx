'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/components/ui/use-toast'
import { ClientUserMenu } from '@/components/client-user-menu'
import { Home, Eye, EyeOff, Mail } from 'lucide-react'

export function AdminSettingsClient() {
  const router = useRouter()
  const { toast } = useToast()

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isChangingPassword, setIsChangingPassword] = useState(false)

  // Email change state
  const [newEmail, setNewEmail] = useState('')
  const [emailPassword, setEmailPassword] = useState('')
  const [isChangingEmail, setIsChangingEmail] = useState(false)

  // Password visibility state
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [showEmailPassword, setShowEmailPassword] = useState(false)

  // System settings state
  const [registrationEnabled, setRegistrationEnabled] = useState(true)
  const [isSavingSettings, setIsSavingSettings] = useState(false)
  const [isLoadingSettings, setIsLoadingSettings] = useState(true)

  // Load current system settings
  useEffect(() => {
    async function loadSettings() {
      try {
        const response = await fetch('/api/admin/settings', { cache: 'no-store' })
        if (response.ok) {
          const data = await response.json()
          setRegistrationEnabled(data.registrationEnabled)
        }
      } catch (error) {
        console.error('Failed to load settings:', error)
      } finally {
        setIsLoadingSettings(false)
      }
    }
    loadSettings()
  }, [])

  // Handle email change
  async function handleEmailChange(e: React.FormEvent) {
    e.preventDefault()

    if (!newEmail || !emailPassword) {
      toast({
        title: 'Error',
        description: 'All fields are required',
        variant: 'destructive'
      })
      return
    }

    setIsChangingEmail(true)

    try {
      const response = await fetch('/api/admin/change-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          newEmail,
          currentPassword: emailPassword
        })
      })

      const data = await response.json()

      if (response.ok) {
        toast({
          title: 'Success',
          description: 'Email changed successfully! Please sign in again with your new email.'
        })
        setNewEmail('')
        setEmailPassword('')
        // Sign out after email change
        setTimeout(() => {
          router.push('/api/auth/signout')
        }, 2000)
      } else {
        toast({
          title: 'Error',
          description: data.error || 'Failed to change email',
          variant: 'destructive'
        })
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'An error occurred while changing email',
        variant: 'destructive'
      })
    } finally {
      setIsChangingEmail(false)
    }
  }

  // Handle password change
  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault()

    if (newPassword !== confirmPassword) {
      toast({
        title: 'Error',
        description: 'New passwords do not match',
        variant: 'destructive'
      })
      return
    }

    if (newPassword.length < 6) {
      toast({
        title: 'Error',
        description: 'Password must be at least 6 characters',
        variant: 'destructive'
      })
      return
    }

    setIsChangingPassword(true)

    try {
      const response = await fetch('/api/admin/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword,
          newPassword
        })
      })

      const data = await response.json()

      if (response.ok) {
        toast({
          title: 'Success',
          description: 'Password changed successfully'
        })
        setCurrentPassword('')
        setNewPassword('')
        setConfirmPassword('')
        setShowCurrentPassword(false)
        setShowNewPassword(false)
        setShowConfirmPassword(false)
      } else {
        toast({
          title: 'Error',
          description: data.error || 'Failed to change password',
          variant: 'destructive'
        })
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'An error occurred while changing password',
        variant: 'destructive'
      })
    } finally {
      setIsChangingPassword(false)
    }
  }

  // Handle system settings save
  async function handleSettingsSave(newRegistrationEnabled: boolean) {
    const previousValue = registrationEnabled
    setIsSavingSettings(true)

    try {
      const response = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          registrationEnabled: newRegistrationEnabled
        })
      })

      const data = await response.json()

      if (response.ok) {
        // Confirm state from API response to ensure consistency
        setRegistrationEnabled(data.registrationEnabled)
        toast({
          title: 'Success',
          description: 'System settings updated successfully'
        })
      } else {
        // Revert state on failure
        setRegistrationEnabled(previousValue)
        toast({
          title: 'Error',
          description: data.error || 'Failed to update settings',
          variant: 'destructive'
        })
      }
    } catch (error) {
      // Revert state on failure
      setRegistrationEnabled(previousValue)
      toast({
        title: 'Error',
        description: 'An error occurred while saving settings',
        variant: 'destructive'
      })
    } finally {
      setIsSavingSettings(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="app-header bg-gradient-to-r from-green-800 via-green-700 to-emerald-800 shadow-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-3">
              <Link href="/admin/dashboard">
                <Button variant="ghost" size="icon" className="text-white hover:bg-green-700 w-9 h-9">
                  <Home className="w-5 h-5" />
                </Button>
              </Link>
              <div>
                <h1 className="text-lg sm:text-2xl font-bold text-white">Settings</h1>
                <p className="text-green-100 text-xs sm:text-sm hidden sm:block">System configuration and security</p>
              </div>
            </div>
            <ClientUserMenu variant="header" />
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto p-6 max-w-4xl">
        <Link href="/admin/dashboard">
          <Button
            variant="outline"
            size="icon"
            className="mb-6 transition-all duration-150 active:scale-[0.98] w-9 h-9"
          >
            <Home className="w-5 h-5" />
          </Button>
        </Link>

        <div className="space-y-6">
        {/* Email Change Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Mail className="w-5 h-5 mr-2" />
              Change Email Address
            </CardTitle>
            <CardDescription>Update your admin email address</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleEmailChange} className="space-y-4">
              <div>
                <Label htmlFor="new-email">New Email Address</Label>
                <Input
                  id="new-email"
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="Enter new email address"
                  required
                />
              </div>
              <div>
                <Label htmlFor="email-password">Current Password</Label>
                <div className="relative">
                  <Input
                    id="email-password"
                    type={showEmailPassword ? "text" : "password"}
                    value={emailPassword}
                    onChange={(e) => setEmailPassword(e.target.value)}
                    placeholder="Verify with your current password"
                    required
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEmailPassword(!showEmailPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                  >
                    {showEmailPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  You will be signed out and need to sign in with your new email
                </p>
              </div>
              <Button
                type="submit"
                disabled={isChangingEmail}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {isChangingEmail ? 'Changing Email...' : 'Change Email'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Password Change Section */}
        <Card>
          <CardHeader>
            <CardTitle>Change Password</CardTitle>
            <CardDescription>Update your account password</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div>
                <Label htmlFor="current-password">Current Password</Label>
                <div className="relative">
                  <Input
                    id="current-password"
                    type={showCurrentPassword ? "text" : "password"}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                  >
                    {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <Label htmlFor="new-password">New Password</Label>
                <div className="relative">
                  <Input
                    id="new-password"
                    type={showNewPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={8}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <Label htmlFor="confirm-password">Confirm New Password</Label>
                <div className="relative">
                  <Input
                    id="confirm-password"
                    type={showConfirmPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={8}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <Button
                type="submit"
                disabled={isChangingPassword}
                className="bg-green-600 hover:bg-green-700"
              >
                {isChangingPassword ? 'Changing Password...' : 'Change Password'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* System Settings Section */}
        <Card>
          <CardHeader>
            <CardTitle>System Settings</CardTitle>
            <CardDescription>Control system-wide features and access</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div className="space-y-1">
                  <Label htmlFor="registration-toggle" className="text-base font-medium">
                    New Member Registration
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    {registrationEnabled
                      ? 'New members can sign up for accounts'
                      : 'New member registration is disabled'}
                  </p>
                </div>
                <Button
                  id="registration-toggle"
                  variant={registrationEnabled ? 'default' : 'outline'}
                  onClick={() => {
                    const newValue = !registrationEnabled
                    setRegistrationEnabled(newValue)
                    handleSettingsSave(newValue)
                  }}
                  disabled={isLoadingSettings || isSavingSettings}
                  className={registrationEnabled ? 'bg-green-600 hover:bg-green-700' : ''}
                >
                  {isSavingSettings ? 'Saving...' : (registrationEnabled ? 'Enabled' : 'Disabled')}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
        </div>
      </div>
    </div>
  )
}
