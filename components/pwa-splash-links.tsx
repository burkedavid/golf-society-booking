import splash from '@/scripts/pwa-splash-sizes.json'

/**
 * iOS/iPadOS launch screens. Safari picks the image whose media query matches the
 * device, so each entry needs a portrait and a landscape link. Images are rendered
 * into public/splash by `npm run pwa:assets` from the same size list.
 */
export function PwaSplashLinks() {
  return (
    <>
      {splash.devices.map(({ width, height, ratio }) => {
        const base = `/splash/${width}x${height}@${ratio}`
        const device = `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${ratio})`
        return [
          <link
            key={`${base}-p`}
            rel="apple-touch-startup-image"
            media={`screen and ${device} and (orientation: portrait)`}
            href={`${base}-portrait.png?v=navy`}
          />,
          <link
            key={`${base}-l`}
            rel="apple-touch-startup-image"
            media={`screen and ${device} and (orientation: landscape)`}
            href={`${base}-landscape.png?v=navy`}
          />,
        ]
      })}
    </>
  )
}
