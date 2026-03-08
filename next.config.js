/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.public.blob.vercel-storage.com',
      },
    ],
  },
  async headers() {
    // Security headers — Vercel serves static assets with correct MIME types,
    // but the WSL dev server may not, so scope nosniff to non-static paths
    const securityHeaders = [
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
    ]
    return [
      {
        source: '/api/:path*',
        headers: securityHeaders,
      },
      {
        // Apply to pages but not _next/static chunks (dev server MIME issue)
        source: '/((?!_next/static).*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ]
  },
  // Disable static optimization for API routes that use database
  async rewrites() {
    return []
  },
  // Fix WSL/Windows file watcher errors
  webpack: (config, { dev }) => {
    if (dev) {
      config.watchOptions = {
        ...config.watchOptions,
        ignored: [
          '**/node_modules/**',
          '**/.git/**',
          '**/DumpStack.log.tmp',
          '**/hiberfil.sys',
          '**/pagefile.sys',
          '**/swapfile.sys',
          '/mnt/c/DumpStack.log.tmp',
          '/mnt/c/hiberfil.sys',
          '/mnt/c/pagefile.sys',
          '/mnt/c/swapfile.sys',
        ],
      }
    }
    return config
  },
}

export default nextConfig
