import { Suspense } from 'react'
import { AppScrollContainer } from '@/components/app-scroll-container'
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import './member.css'
import { AuthProvider } from '@/components/auth-provider'
import { Toaster } from '@/components/ui/toaster'
import { BottomNav } from '@/components/bottom-nav'
import { AdminBottomNav } from '@/components/admin-bottom-nav'
import { PwaSplashLinks } from '@/components/pwa-splash-links'

const inter = Inter({ subsets: ['latin'], display: 'swap' })

export const metadata: Metadata = {
  title: 'Irish Golf Society Scotland - Outing Management',
  description: 'Manage golf outings, bookings, and member information for the Irish Golf Society Scotland',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'IGS Scotland',
  },
  icons: {
    icon: [
      { url: '/favicon.png', type: 'image/png' },
      { url: '/favicon-96x96.png', sizes: '96x96', type: 'image/png' },
      { url: '/web-app-manifest-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/web-app-manifest-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
      { url: '/apple-touch-icon-167x167.png', sizes: '167x167', type: 'image/png' },
      { url: '/apple-touch-icon-152x152.png', sizes: '152x152', type: 'image/png' },
    ],
    other: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
    ],
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en-GB" data-scroll-behavior="smooth">
      <head>
        {/* Enhanced Mobile Viewport with Safe Area Support */}
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />

        {/* iOS PWA meta tags (capable / status bar / title) come from metadata.appleWebApp above */}

        {/* Android PWA Configuration */}
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="theme-color" content="#140d4c" />
        <meta name="theme-color" media="(prefers-color-scheme: light)" content="#140d4c" />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#140d4c" />

        {/* Microsoft Tiles */}
        <meta name="msapplication-TileColor" content="#140d4c" />
        <meta name="msapplication-tap-highlight" content="no" />

        {/* Performance and Security */}
        <meta name="format-detection" content="telephone=no" />
        <meta httpEquiv="x-ua-compatible" content="ie=edge" />

        {/* Icons and Manifest */}
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="apple-touch-icon" sizes="167x167" href="/apple-touch-icon-167x167.png" />
        <link rel="apple-touch-icon" sizes="152x152" href="/apple-touch-icon-152x152.png" />
        {/* iOS/iPadOS launch screens (portrait + landscape per device) */}
        <PwaSplashLinks />
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <link rel="icon" type="image/png" sizes="96x96" href="/favicon-96x96.png" />
        <link rel="manifest" href="/manifest.json" />

        {/* The launch screen sits behind the app, so it never blocks a rendered page. */}
        <style dangerouslySetInnerHTML={{ __html: `
          html { background-color: #140d4c; }
          body, .club-loading-screen::before {
            background: #140d4c url('/image-640x886.png') center / auto min(28vmin, 136px) no-repeat;
          }
          .club-loading-screen::before { content: ''; }
        `}} />
      </head>
      <body className={inter.className} suppressHydrationWarning>
        <AuthProvider>
          {/* PWA scroll container - fixed shell approach for iOS */}
          <AppScrollContainer>{children}</AppScrollContainer>
          <Suspense fallback={null}><BottomNav /></Suspense>
          <AdminBottomNav />
          <Toaster />
        </AuthProvider>
      </body>
    </html>
  )
}
