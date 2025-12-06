/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ['@prisma/client', 'bcryptjs', 'sharp'],
    outputFileTracingIgnores: ['**/*'],
  },
  outputFileTracing: false,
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
  }
}

module.exports = nextConfig 