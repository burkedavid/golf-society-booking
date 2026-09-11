/**
 * Renders the iOS/iPadOS launch screens (public/splash/*.png) and the iPad
 * home-screen icons (152/167) from the society logo. Uses sharp, so run it on
 * Windows (node_modules holds the win32 sharp binary):
 *
 *   npm run pwa:assets
 *
 * Sizes live in scripts/pwa-splash-sizes.json, which components/pwa-splash-links.tsx
 * also reads to emit the matching <link rel="apple-touch-startup-image"> tags.
 * Design: the same 135deg #065f46 -> #059669 gradient as the critical CSS in
 * app/layout.tsx, with the logo centred at ~32% of the short edge.
 */
const path = require('path')
const fs = require('fs')
const sharp = require('sharp')

const root = path.resolve(__dirname, '..')
const { devices } = require('./pwa-splash-sizes.json')
const logoPath = path.join(root, 'public/image-640x886.png')
const iconPath = path.join(root, 'public/web-app-manifest-512x512.png')
const outDir = path.join(root, 'public/splash')

function gradientSvg(w, h) {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#065f46"/><stop offset="1" stop-color="#059669"/>
      </linearGradient></defs>
      <rect width="100%" height="100%" fill="url(#g)"/>
    </svg>`
  )
}

async function render(w, h, file) {
  const logoH = Math.round(Math.min(w, h) * 0.32)
  const logo = await sharp(logoPath).resize({ height: logoH }).toBuffer()
  await sharp(gradientSvg(w, h))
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
    await render(W, H, `${base}-portrait.png`)
    await render(H, W, `${base}-landscape.png`)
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
