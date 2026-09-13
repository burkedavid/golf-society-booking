'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Image from 'next/image'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Trophy, Mail, Lock, Users, MapPin, UserPlus, Phone, Target, Building, Eye, EyeOff, Shield, AlertCircle, Loader2 } from 'lucide-react'
import { TurnstileWidget } from '@/components/turnstile-widget'

export default function JoinPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams.get('token')

  const [loading, setLoading] = useState(false)
  const [validating, setValidating] = useState(true)
  const [tokenValid, setTokenValid] = useState(false)
  const [tokenError, setTokenError] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Pre-populated from invite
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteName, setInviteName] = useState('')

  // Form state
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [handicap, setHandicap] = useState<number | ''>('')
  const [phone, setPhone] = useState('')
  const [placeOfBirth, setPlaceOfBirth] = useState('')
  const [homeGolfClub, setHomeGolfClub] = useState('')
  const [proposingMember, setProposingMember] = useState('')
  const [bornInIreland, setBornInIreland] = useState<boolean | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  // CAPTCHA
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const [showCaptcha, setShowCaptcha] = useState(false)
  // Set when the widget/script fails to load or render; bumping the key re-mounts the widget on Retry
  const [captchaError, setCaptchaError] = useState<string | null>(null)
  const [captchaKey, setCaptchaKey] = useState(0)
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
  const formRef = useRef<HTMLFormElement>(null)

  const handleCaptchaError = (code: string) => {
    setCaptchaToken(null)
    setCaptchaError(code)
  }
  const retryCaptcha = () => {
    setCaptchaError(null)
    setCaptchaKey(k => k + 1)
  }

  // Auto-submit when CAPTCHA is verified
  useEffect(() => {
    if (captchaToken && showCaptcha && formRef.current) {
      setLoading(true)
      formRef.current.requestSubmit()
    }
  }, [captchaToken, showCaptcha])

  // Validate token on mount
  useEffect(() => {
    async function validateToken() {
      if (!token) {
        setTokenError('No invitation token provided. Please use the link from your invite email.')
        setValidating(false)
        return
      }

      try {
        const response = await fetch(`/api/auth/invite?token=${encodeURIComponent(token)}`)
        const data = await response.json()

        if (data.valid) {
          setTokenValid(true)
          setInviteEmail(data.email)
          if (data.name) {
            setInviteName(data.name)
            setName(data.name)
          }
        } else {
          setTokenError(data.error || 'Invalid invitation link')
        }
      } catch {
        setTokenError('Failed to validate invitation. Please try again.')
      } finally {
        setValidating(false)
      }
    }
    validateToken()
  }, [token])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setSuccess('')
    setFieldErrors({})

    if (bornInIreland === null) {
      setFieldErrors({ bornInIreland: 'Please select where you were born' })
      setError('Please select whether you were born in Ireland')
      setLoading(false)
      return
    }

    if (handicap === '' || handicap === undefined) {
      setFieldErrors({ handicap: 'Handicap is required' })
      setError('Please enter your handicap')
      setLoading(false)
      return
    }

    if (!phone.trim()) {
      setFieldErrors({ phone: 'Phone number is required' })
      setError('Please enter your phone number')
      setLoading(false)
      return
    }

    // Show CAPTCHA if needed
    if (!captchaToken && turnstileSiteKey) {
      setShowCaptcha(true)
      setLoading(false)
      return
    }

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: inviteEmail,
          password,
          name,
          handicap: Number(handicap),
          phone: phone || undefined,
          placeOfBirth: placeOfBirth || undefined,
          homeGolfClub: homeGolfClub || undefined,
          proposingMember: proposingMember || undefined,
          membershipType: bornInIreland === true ? 'full' : 'associate',
          captchaToken: captchaToken || undefined,
          inviteToken: token
        })
      })

      const data = await response.json()

      if (!response.ok) {
        if (data.details && Array.isArray(data.details)) {
          const errors: Record<string, string> = {}
          data.details.forEach((err: any) => {
            if (err.path && err.path.length > 0) {
              errors[err.path[0]] = err.message
            }
          })
          setFieldErrors(errors)
          setError('Please fix the errors highlighted above')
        } else {
          setError(data.error || 'Registration failed')
        }
      } else {
        setSuccess('Account created successfully! Redirecting to sign in...')
        setTimeout(() => {
          router.push('/auth/signin')
        }, 2000)
      }
    } catch {
      setError('An error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // Loading state
  if (validating) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-800 via-green-700 to-emerald-800 flex items-center justify-center">
        <div className="text-center text-white">
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4" />
          <p>Validating your invitation...</p>
        </div>
      </div>
    )
  }

  // Invalid token
  if (!tokenValid) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-800 via-green-700 to-emerald-800 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-green-900/20 to-emerald-900/20"></div>
        <div className="relative min-h-screen flex items-center justify-center px-4 py-8">
          <div className="w-full max-w-md space-y-6">
            <div className="text-center">
              <div className="flex justify-center mb-4">
                <Image
                  src="/image-640x886.png"
                  alt="Irish Golf Society Scotland Logo"
                  width={90}
                  height={125}
                  priority
                  className="w-auto h-[100px] rounded-lg shadow-2xl object-contain"
                />
              </div>
            </div>
            <Card className="bg-white/95 backdrop-blur-sm shadow-2xl border-0 rounded-2xl">
              <CardContent className="pt-6 px-6 pb-6">
                <div className="text-center">
                  <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
                    <AlertCircle className="w-6 h-6 text-red-600" />
                  </div>
                  <h2 className="text-xl font-bold text-gray-900 mb-2">Invitation Invalid</h2>
                  <p className="text-gray-600 mb-6">{tokenError}</p>
                  <div className="bg-gray-50 rounded-lg p-4 text-left">
                    <p className="text-sm text-gray-700 font-medium mb-1">Need help?</p>
                    <p className="text-sm text-gray-600">
                      Contact the Irish Golf Society Scotland to request a new invitation.
                    </p>
                  </div>
                  <Button
                    onClick={() => router.push('/auth/signin')}
                    className="mt-4 bg-green-600 hover:bg-green-700"
                  >
                    Go to Sign In
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    )
  }

  // Valid token - show registration form
  return (
    <div className="min-h-screen bg-gradient-to-br from-green-800 via-green-700 to-emerald-800 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-green-900/20 to-emerald-900/20"></div>
      <div className="absolute inset-0" style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.05'%3E%3Ccircle cx='30' cy='30' r='2'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
      }}></div>

      <div className="relative min-h-screen flex items-center justify-center px-4 sm:px-6 lg:px-8 py-8">
        <div className="w-full max-w-md sm:max-w-lg lg:max-w-xl space-y-6 sm:space-y-8">
          {/* Header */}
          <div className="text-center">
            <div className="flex justify-center mb-4 sm:mb-6">
              <Image
                src="/image-640x886.png"
                alt="Irish Golf Society Scotland Logo"
                width={90}
                height={125}
                priority
                className="w-auto h-[100px] sm:h-[130px] rounded-lg shadow-2xl object-contain"
              />
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white mb-2 flex items-center justify-center">
              <Trophy className="w-6 h-6 sm:w-8 sm:h-8 mr-2 sm:mr-3 text-yellow-400" />
              Accept Your Invitation
            </h1>
            <p className="text-green-100 text-base sm:text-lg">
              Complete your registration to join the society
            </p>
          </div>

          <Card className="bg-white/95 backdrop-blur-sm shadow-2xl border-0 rounded-2xl overflow-hidden">
            <CardHeader className="text-center pb-4 px-4 sm:px-6">
              <CardTitle className="text-xl sm:text-2xl font-bold text-green-800">
                Irish Golf Society Scotland
              </CardTitle>
              <CardDescription className="text-gray-600 text-sm sm:text-base">
                Create your member account
              </CardDescription>
            </CardHeader>

            <CardContent className="px-4 sm:px-6 lg:px-8 pb-6 sm:pb-8">
              <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
                {/* Email - readonly */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Email Address
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Mail className="h-5 w-5 text-gray-400" />
                    </div>
                    <input
                      type="email"
                      value={inviteEmail}
                      readOnly
                      className="w-full pl-10 pr-4 py-3 border-2 border-gray-200 rounded-lg bg-gray-100 text-gray-600 cursor-not-allowed text-base"
                      style={{ fontSize: '16px' }}
                    />
                  </div>
                  <p className="mt-1 text-xs text-gray-500">This email is linked to your invitation and cannot be changed</p>
                </div>

                {/* Password */}
                <div>
                  <div className="flex items-baseline justify-between mb-2">
                    <label htmlFor="join-password" className="text-sm font-semibold text-gray-700">
                      Password *
                    </label>
                    <span className="text-xs text-gray-500">Must be at least 8 characters</span>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Lock className="h-5 w-5 text-gray-400" />
                    </div>
                    <input
                      id="join-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={8}
                      className={`w-full pl-10 pr-12 py-3 border-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-gray-50 hover:bg-white text-base ${
                        fieldErrors.password ? 'border-red-500' : 'border-gray-200'
                      }`}
                      placeholder="Minimum 8 characters"
                      style={{ fontSize: '16px' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
                    >
                      {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                  {fieldErrors.password && <p className="mt-1 text-sm text-red-600">{fieldErrors.password}</p>}
                </div>

                {/* Name */}
                <div>
                  <label htmlFor="join-name" className="block text-sm font-semibold text-gray-700 mb-2">
                    Full Name *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Users className="h-5 w-5 text-gray-400" />
                    </div>
                    <input
                      id="join-name"
                      type="text"
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      className={`w-full pl-10 pr-4 py-3 border-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-gray-50 hover:bg-white text-base ${
                        fieldErrors.name ? 'border-red-500' : 'border-gray-200'
                      }`}
                      placeholder="e.g. Seamus O'Connor"
                      style={{ fontSize: '16px' }}
                    />
                  </div>
                  {fieldErrors.name && <p className="mt-1 text-sm text-red-600">{fieldErrors.name}</p>}
                </div>

                {/* Membership Type */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Where were you born? *
                  </label>
                  <div className={`space-y-2 p-3 rounded-lg border-2 ${
                    fieldErrors.bornInIreland ? 'border-red-500 bg-red-50' : 'border-gray-200 bg-gray-50'
                  }`}>
                    <label className={`flex items-start p-3 rounded-lg cursor-pointer transition-all ${
                      bornInIreland === true
                        ? 'bg-green-100 border-2 border-green-500'
                        : 'bg-white border-2 border-gray-200 hover:border-green-300'
                    }`}>
                      <input
                        type="radio"
                        name="bornInIreland"
                        checked={bornInIreland === true}
                        onChange={() => setBornInIreland(true)}
                        className="mt-0.5 h-4 w-4 text-green-600 focus:ring-green-500"
                      />
                      <div className="ml-3">
                        <span className="font-medium text-gray-900">Ireland</span>
                        <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800 border border-green-200">
                          Full Member
                        </span>
                        <p className="text-xs text-gray-500 mt-0.5">Born on the island of Ireland</p>
                      </div>
                    </label>

                    <label className={`flex items-start p-3 rounded-lg cursor-pointer transition-all ${
                      bornInIreland === false
                        ? 'bg-amber-100 border-2 border-amber-500'
                        : 'bg-white border-2 border-gray-200 hover:border-amber-300'
                    }`}>
                      <input
                        type="radio"
                        name="bornInIreland"
                        checked={bornInIreland === false}
                        onChange={() => setBornInIreland(false)}
                        className="mt-0.5 h-4 w-4 text-amber-600 focus:ring-amber-500"
                      />
                      <div className="ml-3">
                        <span className="font-medium text-gray-900">Outside Ireland</span>
                        <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-700 border border-amber-200">
                          Associate Member
                        </span>
                        <p className="text-xs text-gray-500 mt-0.5">Born outside the island of Ireland</p>
                      </div>
                    </label>
                  </div>
                  {fieldErrors.bornInIreland && <p className="mt-1 text-sm text-red-600">{fieldErrors.bornInIreland}</p>}
                </div>

                {/* Handicap and Phone */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="join-handicap" className="block text-sm font-semibold text-gray-700 mb-2">
                      Handicap *
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Target className="h-5 w-5 text-gray-400" />
                      </div>
                      <input
                        id="join-handicap"
                        type="number"
                        min="0"
                        max="54"
                        step="0.1"
                        value={handicap}
                        onChange={(e) => setHandicap(e.target.value === '' ? '' : Number(e.target.value))}
                        className={`w-full pl-10 pr-4 py-3 border-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-gray-50 hover:bg-white text-base ${
                          fieldErrors.handicap ? 'border-red-500' : 'border-gray-200'
                        }`}
                        placeholder="e.g. 18.5"
                        style={{ fontSize: '16px' }}
                      />
                    </div>
                    {fieldErrors.handicap && <p className="mt-1 text-sm text-red-600">{fieldErrors.handicap}</p>}
                  </div>

                  <div>
                    <label htmlFor="join-phone" className="block text-sm font-semibold text-gray-700 mb-2">
                      Phone *
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Phone className="h-5 w-5 text-gray-400" />
                      </div>
                      <input
                        id="join-phone"
                        type="tel"
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        required
                        className={`w-full pl-10 pr-4 py-3 border-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-gray-50 hover:bg-white text-base ${
                          fieldErrors.phone ? 'border-red-500' : 'border-gray-200'
                        }`}
                        placeholder="07700 900000"
                        style={{ fontSize: '16px' }}
                      />
                    </div>
                    {fieldErrors.phone && <p className="mt-1 text-sm text-red-600">{fieldErrors.phone}</p>}
                  </div>
                </div>

                {/* Optional fields */}
                <div>
                  <label htmlFor="join-place-of-birth" className="block text-sm font-semibold text-gray-700 mb-2">
                    Place of Birth (Optional)
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <MapPin className="h-5 w-5 text-gray-400" />
                    </div>
                    <input
                      id="join-place-of-birth"
                      type="text"
                      value={placeOfBirth}
                      onChange={(e) => setPlaceOfBirth(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-gray-50 hover:bg-white text-base"
                      placeholder="e.g. Dublin, Ireland"
                      style={{ fontSize: '16px' }}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="join-home-golf-club" className="block text-sm font-semibold text-gray-700 mb-2">
                    Home Golf Club (Optional)
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Building className="h-5 w-5 text-gray-400" />
                    </div>
                    <input
                      id="join-home-golf-club"
                      type="text"
                      value={homeGolfClub}
                      onChange={(e) => setHomeGolfClub(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-gray-50 hover:bg-white text-base"
                      placeholder="e.g. Muirfield Golf Club"
                      style={{ fontSize: '16px' }}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="join-proposing-member" className="block text-sm font-semibold text-gray-700 mb-2">
                    Member Referral (Optional)
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Users className="h-5 w-5 text-gray-400" />
                    </div>
                    <input
                      id="join-proposing-member"
                      type="text"
                      value={proposingMember}
                      onChange={(e) => setProposingMember(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-gray-50 hover:bg-white text-base"
                      placeholder="e.g. Seamus O'Connor"
                      style={{ fontSize: '16px' }}
                    />
                  </div>
                </div>

                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <p className="text-xs text-blue-700">
                    After signing up, visit your profile to upload a photo so other members can recognise you at outings!
                  </p>
                </div>

                {/* CAPTCHA */}
                {turnstileSiteKey && showCaptcha && (
                  captchaError ? (
                    <div className="rounded-lg border border-red-200 bg-red-50 p-4 space-y-3" role="alert">
                      <div className="flex items-start gap-2 text-sm text-red-800">
                        <Shield className="w-4 h-4 mt-0.5 flex-shrink-0" />
                        <span>Security check couldn&apos;t load. Refresh the page or try a different network, then try again.</span>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={retryCaptcha}
                        className="w-full min-h-[44px] border-red-300 text-red-800 hover:bg-red-100"
                      >
                        Retry
                      </Button>
                    </div>
                  ) : (
                    <div className={`flex flex-col items-center rounded-lg p-4 border ${
                      captchaToken ? 'bg-green-50 border-green-200' : 'bg-amber-50 border-amber-200'
                    }`}>
                      <div className={`flex items-center gap-2 mb-2 text-sm font-medium ${
                        captchaToken ? 'text-green-700' : 'text-amber-800'
                      }`}>
                        <Shield className="w-4 h-4" />
                        <span>{captchaToken ? 'Security check complete' : 'Security check in progress...'}</span>
                      </div>
                      <TurnstileWidget
                        key={captchaKey}
                        siteKey={turnstileSiteKey}
                        onVerify={setCaptchaToken}
                        onExpire={() => setCaptchaToken(null)}
                        onError={handleCaptchaError}
                      />
                    </div>
                  )
                )}

                <Button
                  type="submit"
                  disabled={loading || (showCaptcha && !captchaToken)}
                  className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white font-semibold py-3 px-4 rounded-lg shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-0.5 text-base"
                >
                  {loading ? (
                    <div className="flex items-center justify-center">
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                      Creating account...
                    </div>
                  ) : (
                    <div className="flex items-center justify-center">
                      <UserPlus className="w-5 h-5 mr-2" />
                      Join the Society
                    </div>
                  )}
                </Button>
              </form>

              {error && (
                <div className="mt-4 bg-red-50 border-l-4 border-red-400 p-3 sm:p-4 rounded-md">
                  <div className="text-red-700 text-sm font-medium">{error}</div>
                </div>
              )}

              {success && (
                <div className="mt-4 bg-green-50 border-l-4 border-green-400 p-3 sm:p-4 rounded-md">
                  <div className="text-green-700 text-sm font-medium">{success}</div>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="text-center text-green-100">
            <p className="text-xs text-green-200">
              Already have an account?{' '}
              <a href="/auth/signin" className="underline hover:text-white">Sign in here</a>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
