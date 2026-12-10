'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { Trophy, Mail, Lock, Users, MapPin, UserPlus, Phone, Target, Building, Eye, EyeOff, Shield } from 'lucide-react'
import { TurnstileWidget } from '@/components/turnstile-widget'

export default function SignInPage() {
  const [activeTab, setActiveTab] = useState<'signin' | 'signup'>('signin')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [registrationEnabled, setRegistrationEnabled] = useState(false) // Default to disabled for safety
  const [isLoadingSettings, setIsLoadingSettings] = useState(true)
  const router = useRouter()

  // Load system settings on component mount
  useEffect(() => {
    async function loadSettings() {
      try {
        const response = await fetch('/api/admin/settings', { cache: 'no-store' })
        if (response.ok) {
          const data = await response.json()
          setRegistrationEnabled(data.registrationEnabled)
        }
      } catch (error) {
        console.error('Failed to load system settings:', error)
        // Default to disabled on error for security
        setRegistrationEnabled(false)
      } finally {
        setIsLoadingSettings(false)
      }
    }
    loadSettings()
  }, [])

  // Force switch to sign-in tab when registration gets disabled
  useEffect(() => {
    if (!registrationEnabled && activeTab === 'signup') {
      setActiveTab('signin')
      setError('')
      setSuccess('')
    }
  }, [registrationEnabled, activeTab])

  // Detect browser autofill and update React state
  useEffect(() => {
    // Small delay to allow browser autofill to complete
    const timer = setTimeout(() => {
      const emailInput = document.getElementById('signup-email') as HTMLInputElement
      const passwordInput = document.getElementById('signup-password') as HTMLInputElement
      const nameInput = document.getElementById('signup-name') as HTMLInputElement
      const phoneInput = document.getElementById('signup-phone') as HTMLInputElement

      // Update state if browser has filled the fields
      if (emailInput?.value && !signUpEmail) {
        setSignUpEmail(emailInput.value)
      }
      if (passwordInput?.value && !signUpPassword) {
        setSignUpPassword(passwordInput.value)
      }
      if (nameInput?.value && !signUpName) {
        setSignUpName(nameInput.value)
      }
      if (phoneInput?.value && !signUpPhone) {
        setSignUpPhone(phoneInput.value)
      }
    }, 100)

    return () => clearTimeout(timer)
  }, [activeTab]) // Re-run when switching tabs

  // PWA detection - tracks if user is using the installed app vs browser
  // This is sent to the server during login for analytics in /admin/logins
  const [isPwa, setIsPwa] = useState(false)

  // Detect PWA standalone mode on mount
  // - display-mode: standalone = Android/Desktop PWA
  // - navigator.standalone = iOS Safari "Add to Home Screen"
  useEffect(() => {
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches
      || (window.navigator as any).standalone === true
    setIsPwa(isStandalone)
  }, [])

  // Sign In Form State
  const [signInEmail, setSignInEmail] = useState('')
  const [signInPassword, setSignInPassword] = useState('')

  // CAPTCHA State - show after 2 failed attempts to stop bots
  const [failedAttempts, setFailedAttempts] = useState(0)
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const [captchaRequired, setCaptchaRequired] = useState(false)
  const [isRateLimited, setIsRateLimited] = useState(false)
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY

  // Load failed attempts from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem('loginFailedAttempts')
    if (stored) {
      const parsed = JSON.parse(stored)
      // Only count attempts from last 15 minutes
      if (parsed.timestamp && Date.now() - parsed.timestamp < 15 * 60 * 1000) {
        setFailedAttempts(parsed.count)
        setCaptchaRequired(parsed.count >= 2)
      } else {
        // Clear expired attempts
        localStorage.removeItem('loginFailedAttempts')
      }
    }
  }, [])

  // CAPTCHA verification callback
  const handleCaptchaVerify = useCallback((token: string) => {
    setCaptchaToken(token)
  }, [])

  const handleCaptchaExpire = useCallback(() => {
    setCaptchaToken(null)
  }, [])

  // CAPTCHA failure state - set when the widget/script fails to load or render;
  // bumping the key re-mounts the widget on Retry
  const [captchaError, setCaptchaError] = useState<string | null>(null)
  const [captchaKey, setCaptchaKey] = useState(0)
  const handleCaptchaError = useCallback((code: string) => {
    setCaptchaToken(null)
    setCaptchaError(code)
  }, [])
  const retryCaptcha = useCallback(() => {
    setCaptchaError(null)
    setCaptchaKey(k => k + 1)
  }, [])

  // Sign Up Form State
  const [signUpEmail, setSignUpEmail] = useState('')
  const [signUpPassword, setSignUpPassword] = useState('')
  const [signUpName, setSignUpName] = useState('')
  const [signUpHandicap, setSignUpHandicap] = useState<number | ''>('')
  const [signUpPhone, setSignUpPhone] = useState('')
  const [signUpPlaceOfBirth, setSignUpPlaceOfBirth] = useState('')
  const [signUpHomeGolfClub, setSignUpHomeGolfClub] = useState('')
  const [signUpProposingMember, setSignUpProposingMember] = useState('')
  const [signUpBornInIreland, setSignUpBornInIreland] = useState<boolean | null>(null) // null = not selected yet
  const [showSignUpPassword, setShowSignUpPassword] = useState(false)
  const [showSignInPassword, setShowSignInPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  // Sign Up CAPTCHA state (shown after user tries to submit)
  const [signUpCaptchaToken, setSignUpCaptchaToken] = useState<string | null>(null)
  const [showSignUpCaptcha, setShowSignUpCaptcha] = useState(false)
  const [signUpCaptchaError, setSignUpCaptchaError] = useState<string | null>(null)
  const [signUpCaptchaKey, setSignUpCaptchaKey] = useState(0)
  const signUpFormRef = useRef<HTMLFormElement>(null)

  const handleSignUpCaptchaError = useCallback((code: string) => {
    setSignUpCaptchaToken(null)
    setSignUpCaptchaError(code)
  }, [])
  const retrySignUpCaptcha = useCallback(() => {
    setSignUpCaptchaError(null)
    setSignUpCaptchaKey(k => k + 1)
  }, [])

  // Auto-submit sign-up form when CAPTCHA is verified
  useEffect(() => {
    if (signUpCaptchaToken && showSignUpCaptcha && signUpFormRef.current) {
      // CAPTCHA just verified - show loading and auto-submit the form
      setLoading(true)
      signUpFormRef.current.requestSubmit()
    }
  }, [signUpCaptchaToken, showSignUpCaptcha])

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    // Check if CAPTCHA is required but not completed
    if (captchaRequired && !captchaToken && turnstileSiteKey) {
      setError('Please complete the security check')
      setLoading(false)
      return
    }

    try {
      // Check rate limit before attempting login
      const rateLimitResponse = await fetch('/api/auth/rate-limit')
      if (rateLimitResponse.ok) {
        const rateLimitData = await rateLimitResponse.json()
        if (!rateLimitData.allowed) {
          setIsRateLimited(true)
          setError(rateLimitData.message || 'Too many failed login attempts. Please try again later.')
          setLoading(false)
          return
        } else {
          setIsRateLimited(false)
        }
      }

      const result = await signIn('credentials', {
        email: signInEmail,
        password: signInPassword,
        // Pass PWA status for login tracking analytics (/admin/logins)
        isPwa: isPwa ? 'true' : 'false',
        // iPadOS reports a Mac user agent; a touch screen is what tells the server it is a tablet
        isTouch: typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1 ? 'true' : 'false',
        // Pass CAPTCHA token for verification
        captchaToken: captchaToken || '',
        redirect: false,
      })

      if (result?.error) {
        // Increment failed attempts and store in localStorage
        const newFailedCount = failedAttempts + 1
        setFailedAttempts(newFailedCount)
        localStorage.setItem('loginFailedAttempts', JSON.stringify({
          count: newFailedCount,
          timestamp: Date.now()
        }))

        // Require CAPTCHA after 2 failed attempts
        if (newFailedCount >= 2) {
          setCaptchaRequired(true)
          // Don't reset captchaToken - it stays valid until it expires via onExpire callback
        }

        // Check rate limit again to show remaining attempts
        const postLoginRateLimit = await fetch('/api/auth/rate-limit')
        if (postLoginRateLimit.ok) {
          const data = await postLoginRateLimit.json()
          if (!data.allowed) {
            setIsRateLimited(true)
            setError(data.message || 'Too many failed login attempts. Please try again later.')
          } else {
            setIsRateLimited(false)
            if (data.remainingAttempts <= 2) {
              setError(`Invalid email or password. ${data.remainingAttempts} attempt${data.remainingAttempts !== 1 ? 's' : ''} remaining.`)
            } else {
              setError('Invalid email or password')
            }
          }
        } else {
          setError('Invalid email or password')
        }
      } else {
        // Success - clear failed attempts
        localStorage.removeItem('loginFailedAttempts')

        // Hard navigation guarantees scroll reset on all devices including iOS PWA
        // Client-side navigation (router.push) retains scroll state from autofill
        window.location.href = '/dashboard'
      }
    } catch (error) {
      setError('An error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setSuccess('')
    setFieldErrors({})

    // Validate membership type selection (required field)
    if (signUpBornInIreland === null) {
      setFieldErrors({ bornInIreland: 'Please select where you were born' })
      setError('Please select whether you were born in Ireland')
      setLoading(false)
      return
    }

    // Validate handicap (required field)
    if (signUpHandicap === '' || signUpHandicap === undefined) {
      setFieldErrors({ handicap: 'Handicap is required' })
      setError('Please enter your handicap')
      setLoading(false)
      return
    }

    // Validate phone (required field)
    if (!signUpPhone.trim()) {
      setFieldErrors({ phone: 'Phone number is required' })
      setError('Please enter your phone number')
      setLoading(false)
      return
    }

    // CAPTCHA is required for registration to prevent bot accounts
    // Show CAPTCHA widget if not yet completed
    if (!signUpCaptchaToken && turnstileSiteKey) {
      setShowSignUpCaptcha(true)
      setLoading(false)
      // Don't show error - just show the widget, it will auto-submit when verified
      return
    }

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: signUpEmail,
          password: signUpPassword,
          name: signUpName,
          handicap: Number(signUpHandicap),
          phone: signUpPhone || undefined,
          placeOfBirth: signUpPlaceOfBirth || undefined,
          homeGolfClub: signUpHomeGolfClub || undefined,
          proposingMember: signUpProposingMember || undefined,
          membershipType: signUpBornInIreland === true ? 'full' : 'associate',
          captchaToken: signUpCaptchaToken || undefined,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        // Handle validation errors with field-specific details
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
        // Clear form
        setSignUpEmail('')
        setSignUpPassword('')
        setSignUpName('')
        setSignUpHandicap('')
        setSignUpPhone('')
        setSignUpPlaceOfBirth('')
        setSignUpHomeGolfClub('')
        setSignUpProposingMember('')
        setSignUpBornInIreland(null)
        setSignUpCaptchaToken(null)
        setShowSignUpCaptcha(false)
        // Switch to sign in tab after successful registration
        setTimeout(() => {
          setActiveTab('signin')
          setSuccess('')
        }, 2000)
      }
    } catch (error) {
      setError('An error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-800 via-green-700 to-emerald-800 relative overflow-hidden">
      
      {/* Background Pattern */}
      <div className="absolute inset-0 bg-gradient-to-br from-green-900/20 to-emerald-900/20"></div>
      <div className="absolute inset-0" style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.05'%3E%3Ccircle cx='30' cy='30' r='2'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
      }}></div>

      <div className="relative min-h-screen flex items-center justify-center px-4 sm:px-6 lg:px-8 py-8">
        <div className="w-full max-w-md sm:max-w-lg lg:max-w-xl space-y-6 sm:space-y-8">
          {/* Mobile-Optimized Logo and Header */}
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
              {activeTab === 'signin' ? 'Member Sign In' : 'Join Our Society'}
            </h1>
            <p className="text-green-100 text-base sm:text-lg">
              {activeTab === 'signin' ? 'Access your member account' : 'Become a member and start booking'}
            </p>
          </div>

          {/* Mobile-Optimized Auth Card */}
          <Card className="bg-white/95 backdrop-blur-sm shadow-2xl border-0 rounded-2xl overflow-hidden">
            <CardHeader className="text-center pb-4 px-4 sm:px-6">
              <p className="text-xl sm:text-2xl font-bold text-green-800">
                Irish Golf Society Scotland
              </p>
              <CardDescription className="text-gray-600 text-sm sm:text-base">
                {activeTab === 'signin' ? 'Sign in to manage your golf outings' : 'Create your member account'}
              </CardDescription>
              
              {/* Tab Buttons */}
              {!isLoadingSettings && (
                <div className={`${registrationEnabled ? 'flex' : 'block'} bg-gray-100 rounded-lg p-1 mt-4`}>
                  <button
                    onClick={() => {
                      setActiveTab('signin')
                      setError('')
                      setSuccess('')
                    }}
                    className={`${registrationEnabled ? 'flex-1' : 'w-full'} py-2 px-4 rounded-md text-sm font-medium transition-all ${
                      activeTab === 'signin'
                        ? 'bg-white text-green-700 shadow-sm'
                        : 'text-gray-600 hover:text-gray-800'
                    }`}
                  >
                    <Lock className="w-4 h-4 inline mr-2" />
                    Sign In
                  </button>
                  {registrationEnabled && (
                    <button
                      onClick={() => {
                        setActiveTab('signup')
                        setError('')
                        setSuccess('')
                      }}
                      data-testid="signup-tab-button"
                      className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-all ${
                        activeTab === 'signup'
                          ? 'bg-white text-green-700 shadow-sm'
                          : 'text-gray-600 hover:text-gray-800'
                      }`}
                    >
                      <UserPlus className="w-4 h-4 inline mr-2" />
                      Sign Up
                    </button>
                  )}
                </div>
              )}
            </CardHeader>
            
            <CardContent className="px-4 sm:px-6 lg:px-8 pb-6 sm:pb-8">
              {/* Sign In Form */}
              {activeTab === 'signin' && (
                <form onSubmit={handleSignIn} className="space-y-4 sm:space-y-6">
                  <div>
                    <label htmlFor="signin-email" className="block text-sm font-semibold text-gray-700 mb-2">
                      Email Address
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Mail className="h-5 w-5 text-gray-400" />
                      </div>
                      <input
                        id="signin-email"
                        type="email"
                        autoComplete="email"
                        value={signInEmail}
                        onChange={(e) => setSignInEmail(e.target.value)}
                        required
                        className="w-full pl-10 pr-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-gray-50 placeholder:text-gray-600 hover:bg-white text-base"
                        placeholder="Enter your email"
                      />
                    </div>
                  </div>
                  
                  <div>
                    <label htmlFor="signin-password" className="block text-sm font-semibold text-gray-700 mb-2">
                      Password
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Lock className="h-5 w-5 text-gray-400" />
                      </div>
                      <input
                        id="signin-password"
                        type={showSignInPassword ? "text" : "password"}
                        autoComplete="current-password"
                        value={signInPassword}
                        onChange={(e) => setSignInPassword(e.target.value)}
                        required
                        className="w-full pl-10 pr-12 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-gray-50 placeholder:text-gray-600 hover:bg-white text-base"
                        placeholder="Enter your password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSignInPassword(!showSignInPassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
                      >
                        {showSignInPassword ? (
                          <EyeOff className="h-5 w-5" />
                        ) : (
                          <Eye className="h-5 w-5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Forgot Password Link */}
                  <div className="text-center">
                    <a
                      href="/auth/forgot-password"
                      className="text-sm text-green-700 hover:text-green-900 font-medium hover:underline transition-colors"
                    >
                      Forgot your password?
                    </a>
                  </div>

                  {/* CAPTCHA - Shows after 2 failed attempts, hidden when rate limited */}
                  {captchaRequired && turnstileSiteKey && !isRateLimited && (
                    <div className="space-y-2">
                      {captchaToken ? (
                        // Only show success banner when verified - no widget
                        <div className="flex items-center justify-center gap-2 text-sm text-green-700 bg-green-50 py-2 px-3 rounded-lg border border-green-200">
                          <Shield className="w-4 h-4" />
                          <span>Security check complete</span>
                        </div>
                      ) : captchaError ? (
                        // Widget failed to load/render - explain and offer a retry
                        <div className="rounded-lg border border-red-200 bg-red-50 p-3 space-y-2" role="alert">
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
                        // Show widget only when not yet verified
                        <>
                          <div className="flex items-center justify-center gap-2 text-sm text-amber-700 bg-amber-50 py-2 px-3 rounded-lg border border-amber-200">
                            <Shield className="w-4 h-4" />
                            <span>Automatic security check...</span>
                          </div>
                          <TurnstileWidget
                            key={captchaKey}
                            siteKey={turnstileSiteKey}
                            onVerify={handleCaptchaVerify}
                            onExpire={handleCaptchaExpire}
                            onError={handleCaptchaError}
                            theme="light"
                          />
                        </>
                      )}
                    </div>
                  )}

                  <Button
                    type="submit"
                    disabled={loading || (captchaRequired && !!turnstileSiteKey && !isRateLimited && !!captchaError)}
                    data-testid="signin-button"
                    className="w-full bg-gradient-to-r from-green-700 to-emerald-700 hover:from-green-800 hover:to-emerald-800 text-white font-semibold py-3 px-4 rounded-lg shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-0.5 text-base"
                  >
                    {loading ? (
                      <div className="flex items-center justify-center">
                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                        Signing in...
                      </div>
                    ) : (
                      <div className="flex items-center justify-center">
                        <Trophy className="w-5 h-5 mr-2" />
                        Sign In
                      </div>
                    )}
                  </Button>
                </form>
              )}

              {/* Registration Disabled Notice */}
              {activeTab === 'signup' && !registrationEnabled && (
                <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded-md">
                  <div className="flex items-center">
                    <Lock className="w-5 h-5 text-yellow-400 mr-3 flex-shrink-0" />
                    <div>
                      <h3 className="text-sm font-medium text-yellow-800">Registration Currently Unavailable</h3>
                      <p className="mt-2 text-sm text-yellow-700">
                        New member registration is currently disabled. Please contact the administrator if you would like to join the Irish Golf Society Scotland.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Sign Up Form */}
              {activeTab === 'signup' && registrationEnabled && (
                <form ref={signUpFormRef} onSubmit={handleSignUp} className="space-y-4">
                  <div>
                    <label htmlFor="signup-email" className="block text-sm font-semibold text-gray-700 mb-2">
                      Email Address *
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Mail className="h-5 w-5 text-gray-400" />
                      </div>
                      <input
                        id="signup-email"
                        type="email"
                        autoComplete="email"
                        value={signUpEmail}
                        onChange={(e) => setSignUpEmail(e.target.value)}
                        required
                        className={`w-full pl-10 pr-4 py-3 border-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-gray-50 placeholder:text-gray-600 hover:bg-white text-base ${
                          fieldErrors.email ? 'border-red-500' : 'border-gray-200'
                        }`}
                        placeholder="Enter your email"
                      />
                    </div>
                    {fieldErrors.email && (
                      <p className="mt-1 text-sm text-red-600">{fieldErrors.email}</p>
                    )}
                  </div>
                  
                  <div>
                    <div className="flex items-baseline justify-between mb-2">
                      <label htmlFor="signup-password" className="text-sm font-semibold text-gray-700">
                        Password *
                      </label>
                      <span className="text-xs text-gray-500">Must be at least 8 characters</span>
                    </div>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Lock className="h-5 w-5 text-gray-400" />
                      </div>
                      <input
                        id="signup-password"
                        type={showSignUpPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={signUpPassword}
                        onChange={(e) => setSignUpPassword(e.target.value)}
                        required
                        minLength={8}
                        className={`w-full pl-10 pr-12 py-3 border-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-gray-50 placeholder:text-gray-600 hover:bg-white text-base ${
                          fieldErrors.password ? 'border-red-500' : 'border-gray-200'
                        }`}
                        placeholder="Minimum 8 characters"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSignUpPassword(!showSignUpPassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
                      >
                        {showSignUpPassword ? (
                          <EyeOff className="h-5 w-5" />
                        ) : (
                          <Eye className="h-5 w-5" />
                        )}
                      </button>
                    </div>
                    {fieldErrors.password && (
                      <p className="mt-1 text-sm text-red-600">{fieldErrors.password}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="signup-name" className="block text-sm font-semibold text-gray-700 mb-2">
                      Full Name *
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Users className="h-5 w-5 text-gray-400" />
                      </div>
                      <input
                        id="signup-name"
                        type="text"
                        autoComplete="name"
                        value={signUpName}
                        onChange={(e) => setSignUpName(e.target.value)}
                        required
                        className={`w-full pl-10 pr-4 py-3 border-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-gray-50 placeholder:text-gray-600 hover:bg-white text-base ${
                          fieldErrors.name ? 'border-red-500' : 'border-gray-200'
                        }`}
                        placeholder="e.g. Seamus O'Connor"
                      />
                    </div>
                    {fieldErrors.name && (
                      <p className="mt-1 text-sm text-red-600">{fieldErrors.name}</p>
                    )}
                  </div>

                  {/* Membership Type Selection - Required */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Where were you born? *
                    </label>
                    <div className={`space-y-2 p-3 rounded-lg border-2 ${
                      fieldErrors.bornInIreland ? 'border-red-500 bg-red-50' : 'border-gray-200 bg-gray-50'
                    }`}>
                      {/* Ireland Option */}
                      <label className={`flex items-start p-3 rounded-lg cursor-pointer transition-all ${
                        signUpBornInIreland === true
                          ? 'bg-green-100 border-2 border-green-500'
                          : 'bg-white border-2 border-gray-200 hover:border-green-300'
                      }`}>
                        <input
                          type="radio"
                          name="bornInIreland"
                          checked={signUpBornInIreland === true}
                          onChange={() => setSignUpBornInIreland(true)}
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

                      {/* Outside Ireland Option */}
                      <label className={`flex items-start p-3 rounded-lg cursor-pointer transition-all ${
                        signUpBornInIreland === false
                          ? 'bg-amber-100 border-2 border-amber-500'
                          : 'bg-white border-2 border-gray-200 hover:border-amber-300'
                      }`}>
                        <input
                          type="radio"
                          name="bornInIreland"
                          checked={signUpBornInIreland === false}
                          onChange={() => setSignUpBornInIreland(false)}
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
                    {fieldErrors.bornInIreland && (
                      <p className="mt-1 text-sm text-red-600">{fieldErrors.bornInIreland}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="signup-handicap" className="block text-sm font-semibold text-gray-700 mb-2">
                        Handicap *
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                          <Target className="h-5 w-5 text-gray-400" />
                        </div>
                        <input
                          id="signup-handicap"
                          type="number"
                          min="0"
                          max="54"
                          step="0.1"
                          value={signUpHandicap}
                          onChange={(e) => setSignUpHandicap(e.target.value === '' ? '' : Number(e.target.value))}
                          className={`w-full pl-10 pr-4 py-3 border-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-gray-50 placeholder:text-gray-600 hover:bg-white text-base ${
                            fieldErrors.handicap ? 'border-red-500' : 'border-gray-200'
                          }`}
                          placeholder="e.g. 18.5"
                        />
                      </div>
                      {fieldErrors.handicap && (
                        <p className="mt-1 text-sm text-red-600">{fieldErrors.handicap}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="signup-phone" className="block text-sm font-semibold text-gray-700 mb-2">
                        Phone *
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                          <Phone className="h-5 w-5 text-gray-400" />
                        </div>
                        <input
                          id="signup-phone"
                          type="tel"
                          autoComplete="tel"
                          value={signUpPhone}
                          onChange={(e) => setSignUpPhone(e.target.value)}
                          required
                          className={`w-full pl-10 pr-4 py-3 border-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-gray-50 placeholder:text-gray-600 hover:bg-white text-base ${
                            fieldErrors.phone ? 'border-red-500' : 'border-gray-200'
                          }`}
                          placeholder="07700 900000"
                        />
                      </div>
                      {fieldErrors.phone && (
                        <p className="mt-1 text-sm text-red-600">{fieldErrors.phone}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="signup-place-of-birth" className="block text-sm font-semibold text-gray-700 mb-2">
                      Place of Birth (Optional)
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <MapPin className="h-5 w-5 text-gray-400" />
                      </div>
                      <input
                        id="signup-place-of-birth"
                        type="text"
                        value={signUpPlaceOfBirth}
                        onChange={(e) => setSignUpPlaceOfBirth(e.target.value)}
                        className="w-full pl-10 pr-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-gray-50 placeholder:text-gray-600 hover:bg-white text-base"
                        placeholder="e.g. Dublin, Ireland"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="signup-home-golf-club" className="block text-sm font-semibold text-gray-700 mb-2">
                      Home Golf Club (Optional)
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Building className="h-5 w-5 text-gray-400" />
                      </div>
                      <input
                        id="signup-home-golf-club"
                        type="text"
                        value={signUpHomeGolfClub}
                        onChange={(e) => setSignUpHomeGolfClub(e.target.value)}
                        className="w-full pl-10 pr-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-gray-50 placeholder:text-gray-600 hover:bg-white text-base"
                        placeholder="e.g. Muirfield Golf Club"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="signup-proposing-member" className="block text-sm font-semibold text-gray-700 mb-2">
                      Member Referral (Optional)
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Users className="h-5 w-5 text-gray-400" />
                      </div>
                      <input
                        id="signup-proposing-member"
                        type="text"
                        value={signUpProposingMember}
                        onChange={(e) => setSignUpProposingMember(e.target.value)}
                        className="w-full pl-10 pr-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-gray-50 placeholder:text-gray-600 hover:bg-white text-base"
                        placeholder="e.g. Seamus O'Connor"
                      />
                    </div>
                  </div>

                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                    <p className="text-xs text-blue-700">
                      After signing up, visit your profile to upload a photo so other members can recognise you at outings!
                    </p>
                  </div>

                  {/* CAPTCHA - Shown after user tries to submit, auto-submits when verified */}
                  {turnstileSiteKey && showSignUpCaptcha && (
                    signUpCaptchaError ? (
                      <div className="rounded-lg border border-red-200 bg-red-50 p-4 space-y-3" role="alert">
                        <div className="flex items-start gap-2 text-sm text-red-800">
                          <Shield className="w-4 h-4 mt-0.5 flex-shrink-0" />
                          <span>Security check couldn&apos;t load. Refresh the page or try a different network, then try again.</span>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={retrySignUpCaptcha}
                          className="w-full min-h-[44px] border-red-300 text-red-800 hover:bg-red-100"
                        >
                          Retry
                        </Button>
                      </div>
                    ) : (
                      <div className={`flex flex-col items-center rounded-lg p-4 border ${
                        signUpCaptchaToken
                          ? 'bg-green-50 border-green-200'
                          : 'bg-amber-50 border-amber-200'
                      }`}>
                        <div className={`flex items-center gap-2 mb-2 text-sm font-medium ${
                          signUpCaptchaToken ? 'text-green-700' : 'text-amber-800'
                        }`}>
                          <Shield className="w-4 h-4" />
                          <span>{signUpCaptchaToken ? 'Security check complete' : 'Security check in progress...'}</span>
                        </div>
                        <TurnstileWidget
                          key={signUpCaptchaKey}
                          siteKey={turnstileSiteKey}
                          onVerify={setSignUpCaptchaToken}
                          onExpire={() => setSignUpCaptchaToken(null)}
                          onError={handleSignUpCaptchaError}
                        />
                      </div>
                    )
                  )}

                  <Button
                    type="submit"
                    disabled={loading || (showSignUpCaptcha && !signUpCaptchaToken)}
                    data-testid="create-account-button"
                    className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold py-3 px-4 rounded-lg shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-0.5 text-base"
                  >
                    {loading ? (
                      <div className="flex items-center justify-center">
                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                        Creating account...
                      </div>
                    ) : (
                      <div className="flex items-center justify-center">
                        <UserPlus className="w-5 h-5 mr-2" />
                        Create Account
                      </div>
                    )}
                  </Button>
                </form>
              )}

              {/* Error and Success Messages */}
              {error && (
                <div data-testid="auth-error" className="mt-4 bg-red-50 border-l-4 border-red-400 p-3 sm:p-4 rounded-md">
                  <div className="text-red-700 text-sm font-medium">
                    {error}
                  </div>
                </div>
              )}

              {success && (
                <div className="mt-4 bg-green-50 border-l-4 border-green-400 p-3 sm:p-4 rounded-md">
                  <div className="text-green-700 text-sm font-medium">
                    {success}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Mobile-Optimized Footer */}
          <div className="text-center text-green-100">
            <div className="flex items-center justify-center mb-2">
              <MapPin className="w-4 h-4 mr-2 flex-shrink-0" />
              <span className="text-xs sm:text-sm">{new Date().getFullYear()} Golf Society Outings Across Scotland</span>
            </div>
            <p className="text-xs text-green-200">
              © {new Date().getFullYear()} Irish Golf Society Scotland. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
} 