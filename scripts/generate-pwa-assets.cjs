/**
 * Renders the iOS/iPadOS launch screens (public/splash/*.png) and the iPad
 * home-screen icons (152/167) from the society logo. Uses sharp, so run it on
 * Windows (node_modules holds the win32 sharp binary):
 *
 *   npm run pwa:assets
 *
 * Sizes live in scripts/pwa-splash-sizes.json, which components/pwa-splash-links.tsx
 * also reads to emit the matching <link rel="apple-touch-startup-image"> tags.
 * Match the navy launch screen and centred crest in app/layout.tsx.
 */
const path = require('path')
const fs = require('fs')
const sharp = require('sharp')

const root = path.resolve(__dirname, '..')
const { devices } = require('./pwa-splash-sizes.json')
const logoPath = path.join(root, 'public/image-640x886.png')
const iconPath = path.join(root, 'public/web-app-manifest-512x512.png')
const outDir = path.join(root, 'public/splash')

async function render(w, h, ratio, file) {
  const logoH = Math.round(Math.min(Math.min(w, h) * 0.28, 136 * ratio))
  const logo = await sharp(logoPath).resize({ height: logoH }).toBuffer()
  await sharp({ create: { width: w, height: h, channels: 3, background: '#140d4c' } })
    .composite([{ input: logo, gravity: 'centre' }])
    .png({ compressionLevel: 9 })
    .toFile(file)
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true })
  for (const d of devices) {
    const W = d.width * d.ratio
    const H = d.height * d.ratio
    const base = path.join(outDir, `${d.width}x${d.height}@${d.ratio}`)
    await render(W, H, d.ratio, `${base}-portrait.png`)
    await render(H, W, d.ratio, `${base}-landscape.png`)
    console.log(`✓ ${d.name}`)
  }
  for (const size of [152, 167]) {
    await sharp(iconPath).resize(size, size).png().toFile(path.join(root, `public/apple-touch-icon-${size}x${size}.png`))
    console.log(`✓ apple-touch-icon-${size}x${size}.png`)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
