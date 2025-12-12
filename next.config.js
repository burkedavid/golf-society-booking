/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: false,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.public.blob.vercel-storage.com',
      },
    ],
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

module.exports = nextConfig 