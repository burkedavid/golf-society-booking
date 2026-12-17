'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { signIn } from 'next-auth/react'
import { SocietyBrand } from '@/components/society-brand'
import { Button } from '@/components/ui/button'
import { Lock, Eye, EyeOff, Shield } from 'lucide-react'
import { TurnstileWidget } from '@/components/turnstile-widget'

function PasswordToggle({ visible, onToggle }: { visible: boolean; onToggle: () => void }) {
  const Icon = visible ? EyeOff : Eye
  return (
    <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={onToggle}>
      <Icon aria-hidden className="h-5 w-5" />
    </button>
  )
}

export default function SignInPage() {
  const [activeTab, setActiveTab] = useState<'signin' | 'signup'>('signin')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [registrationEnabled, setRegistrationEnabled] = useState(false) // Default to disabled for safety
  const [isLoadingSettings, setIsLoadingSettings] = useState(true)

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
          switchForm('signin')
        }, 2000)
      }
    } catch (error) {
      setError('An error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const changingForm = useRef(false)
  const heading = useRef<HTMLHeadingElement>(null)

  function switchForm(next: 'signin' | 'signup') {
    changingForm.current = true
    setActiveTab(next)
    setShowSignInPassword(false)
    setShowSignUpPassword(false)
    setError('')
    setSuccess('')
  }

  useEffect(() => {
    if (!changingForm.current) return
    changingForm.current = false
    heading.current?.focus({ preventScroll: true })
    heading.current?.closest('.pwa-scroll-container')?.scrollTo({ top: 0 })
  }, [activeTab])

  return (
    <main className="access-page">
      <div className="access-panel">
        <header className="access-brand"><SocietyBrand /></header>
        <div className="access-content">
          <h1 ref={heading} tabIndex={-1}>{activeTab === 'signin' ? 'Member sign in' : 'Join the society'}</h1>
          {activeTab === 'signup' && (
            <div className="access-switch mb-5 mt-1">
              Already a member?
              <button type="button" className="access-link" onClick={() => switchForm('signin')}>Sign in</button>
            </div>
          )}

          {activeTab === 'signin' && (
            <form onSubmit={handleSignIn} className="access-form mt-7">
              <div>
                <label htmlFor="signin-email" className="mb-2">Email address</label>
                <input
                  id="signin-email"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={signInEmail}
                  onChange={(e) => setSignInEmail(e.target.value)}
                  required
                />
              </div>
              <div>
                <div className="-mt-2 flex flex-wrap items-center justify-between gap-x-2">
                  <label htmlFor="signin-password">Password</label>
                  <a href="/auth/forgot-password" className="access-link">Forgot password?</a>
                </div>
                <div className="access-password">
                  <input
                    id="signin-password"
                    type={showSignInPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={signInPassword}
                    onChange={(e) => setSignInPassword(e.target.value)}
                    required
                  />
                  <PasswordToggle visible={showSignInPassword} onToggle={() => setShowSignInPassword(!showSignInPassword)} />
                </div>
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
                className="mt-1 h-[50px] w-full rounded-lg bg-club-green text-base font-semibold text-white hover:bg-emerald-900"
              >
                {loading ? (
                  <div className="flex items-center justify-center">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                    Signing in...
                  </div>
                ) : (
                  'Sign in'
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
            <form ref={signUpFormRef} onSubmit={handleSignUp} className="access-form">
              <div>
                <label htmlFor="signup-email" className="mb-2">
                  Email address *
                </label>
                <input
                  id="signup-email"
                  type="email"
                  autoComplete="email"
                  value={signUpEmail}
                  onChange={(e) => setSignUpEmail(e.target.value)}
                  required
                  aria-invalid={!!fieldErrors.email}
                  placeholder="Enter your email"
                />
                {fieldErrors.email && (
                  <p className="mt-1 text-sm text-red-600">{fieldErrors.email}</p>
                )}
              </div>

              <div>
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-2">
                  <label htmlFor="signup-password" className="text-sm font-semibold text-gray-700">
                    Password *
                  </label>
                  <span className="text-xs text-club-muted">At least 8 characters</span>
                </div>
                <div className="access-password">
                  <input
                    id="signup-password"
                    type={showSignUpPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={signUpPassword}
                    onChange={(e) => setSignUpPassword(e.target.value)}
                    required
                    minLength={8}
                    aria-invalid={!!fieldErrors.password}
                    placeholder="Minimum 8 characters"
                  />
                  <PasswordToggle visible={showSignUpPassword} onToggle={() => setShowSignUpPassword(!showSignUpPassword)} />
                </div>
                {fieldErrors.password && (
                  <p className="mt-1 text-sm text-red-600">{fieldErrors.password}</p>
                )}
              </div>

              <div>
                <label htmlFor="signup-name" className="mb-2">
                  Full name *
                </label>
                <input
                  id="signup-name"
                  type="text"
                  autoComplete="name"
                  value={signUpName}
                  onChange={(e) => setSignUpName(e.target.value)}
                  required
                  aria-invalid={!!fieldErrors.name}
                  placeholder="e.g. Seamus O'Connor"
                />
                {fieldErrors.name && (
                  <p className="mt-1 text-sm text-red-600">{fieldErrors.name}</p>
                )}
              </div>

              <fieldset>
                <legend className="mb-2">Where were you born? *</legend>
                <div className="grid gap-2">
                  {[
                    { ireland: true, place: 'Ireland', membership: 'Full Member', detail: 'Born on the island of Ireland' },
                    { ireland: false, place: 'Outside Ireland', membership: 'Associate Member', detail: 'Born outside the island of Ireland' },
                  ].map(({ ireland, place, membership, detail }) => (
                    <label key={place} className={`cursor-pointer rounded-lg border p-3 ${signUpBornInIreland === ireland
                      ? 'border-club-green bg-emerald-50'
                      : fieldErrors.bornInIreland ? 'border-red-600' : 'border-club-line'}`}>
                      <span className="flex items-start gap-3">
                        <input
                          type="radio"
                          name="bornInIreland"
                          checked={signUpBornInIreland === ireland}
                          onChange={() => setSignUpBornInIreland(ireland)}
                          className="mt-0.5 h-4 w-4 shrink-0 accent-club-green"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                            {place}
                            <span className="text-xs font-medium text-club-green">{membership}</span>
                          </span>
                          <span className="mt-1 block text-xs font-normal text-club-muted">{detail}</span>
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
                {fieldErrors.bornInIreland && (
                  <p className="mt-1 text-sm text-red-600">{fieldErrors.bornInIreland}</p>
                )}
              </fieldset>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="signup-handicap" className="mb-2">
                    Handicap *
                  </label>
                  <input
                    id="signup-handicap"
                    type="number"
                    min="0"
                    max="54"
                    step="0.1"
                    value={signUpHandicap}
                    onChange={(e) => setSignUpHandicap(e.target.value === '' ? '' : Number(e.target.value))}
                    aria-invalid={!!fieldErrors.handicap}
                    placeholder="e.g. 18.5"
                  />
                  {fieldErrors.handicap && (
                    <p className="mt-1 text-sm text-red-600">{fieldErrors.handicap}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="signup-phone" className="mb-2">
                    Phone *
                  </label>
                  <input
                    id="signup-phone"
                    type="tel"
                    autoComplete="tel"
                    value={signUpPhone}
                    onChange={(e) => setSignUpPhone(e.target.value)}
                    required
                    aria-invalid={!!fieldErrors.phone}
                    placeholder="07700 900000"
                  />
                  {fieldErrors.phone && (
                    <p className="mt-1 text-sm text-red-600">{fieldErrors.phone}</p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="signup-place-of-birth" className="mb-2">
                  Place of birth (optional)
                </label>
                <input
                  id="signup-place-of-birth"
                  type="text"
                  value={signUpPlaceOfBirth}
                  onChange={(e) => setSignUpPlaceOfBirth(e.target.value)}
                  placeholder="e.g. Dublin, Ireland"
                />
              </div>

              <div>
                <label htmlFor="signup-home-golf-club" className="mb-2">
                  Home golf club (optional)
                </label>
                <input
                  id="signup-home-golf-club"
                  type="text"
                  value={signUpHomeGolfClub}
                  onChange={(e) => setSignUpHomeGolfClub(e.target.value)}
                  placeholder="e.g. Muirfield Golf Club"
                />
              </div>

              <div>
                <label htmlFor="signup-proposing-member" className="mb-2">
                  Member referral (optional)
                </label>
                <input
                  id="signup-proposing-member"
                  type="text"
                  value={signUpProposingMember}
                  onChange={(e) => setSignUpProposingMember(e.target.value)}
                  placeholder="e.g. Seamus O'Connor"
                />
              </div>

              <p className="text-sm text-club-muted">You can add a profile photo after joining so other members can recognise you at outings.</p>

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
                className="mt-1 h-[50px] w-full rounded-lg bg-club-green text-base font-semibold text-white hover:bg-emerald-900"
              >
                {loading ? (
                  <div className="flex items-center justify-center">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                    Creating account...
                  </div>
                ) : (
                  'Create account'
                )}
              </Button>
            </form>
          )}

          {/* Error and Success Messages */}
          {error && (
            <div role="alert" data-testid="auth-error" className="mt-4 bg-red-50 border-l-4 border-red-400 p-3 sm:p-4 rounded-md">
              <div className="text-red-700 text-sm font-medium">
                {error}
              </div>
            </div>
          )}

          {success && (
            <div role="status" className="mt-4 bg-green-50 border-l-4 border-green-400 p-3 sm:p-4 rounded-md">
              <div className="text-green-700 text-sm font-medium">
                {success}
              </div>
            </div>
          )}

          {activeTab === 'signin' && !isLoadingSettings && registrationEnabled && (
            <div className="access-switch mt-6 border-t border-club-line pt-4">
              New to the society?
              <button
                type="button"
                data-testid="signup-tab-button"
                className="access-link"
                onClick={() => switchForm('signup')}
              >
                Sign up
              </button>
            </div>
          )}
        </div>
      </div>
      <footer className="access-footer">© {new Date().getFullYear()} Irish Golf Society Scotland</footer>
    </main>
  )
}
