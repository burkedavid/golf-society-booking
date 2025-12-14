// Sharp is loaded dynamically to handle platforms where it's not available
let sharp: typeof import('sharp') | null = null

// Try to load sharp - it may not be available on all platforms
async function getSharp() {
  if (sharp === null) {
    try {
      sharp = (await import('sharp')).default
    } catch {
      console.warn('Sharp not available, image processing will be skipped')
      sharp = undefined as any
    }
  }
  return sharp
}

// Validate image signature (magic bytes) to ensure it's a real image
export function validateImageSignature(buffer: Buffer): 'jpeg' | 'png' | 'webp' | null {
  const bytes = new Uint8Array(buffer.slice(0, 12))

  // JPEG: starts with FF D8 FF
  if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) {
    return 'jpeg'
  }

  // PNG: starts with 89 50 4E 47
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) {
    return 'png'
  }

  // WebP: starts with "RIFF" and has "WEBP" at offset 8
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) {
    return 'webp'
  }

  return null // Not a valid image
}

// Process profile image: resize to 200x200, compress, strip EXIF
export async function processProfileImage(buffer: Buffer): Promise<Buffer> {
  const sharpModule = await getSharp()
  if (!sharpModule) {
    // If Sharp is not available, return the original buffer
    console.warn('Sharp not available, returning original image')
    return buffer
  }

  return await sharpModule(buffer)
    .rotate() // Auto-rotate based on EXIF, then strip it
    .resize(200, 200, {
      fit: 'cover',      // Crop to square
      position: 'center' // Center the crop
    })
    .flatten({ background: '#ffffff' }) // Replace transparency with white (for WebP/PNG with no background)
    .jpeg({
      quality: 80,       // Good quality, small size
      progressive: true  // Faster perceived loading
    })
    .toBuffer()
    // Note: Sharp strips EXIF metadata by default (no .withMetadata())
}

// Validation constants
export const IMAGE_VALIDATION = {
  maxFileSize: 5 * 1024 * 1024, // 5MB
  minDimensions: 50,            // 50x50px minimum
  maxDimensions: 5000,          // 5000x5000px maximum
  allowedTypes: ['jpeg', 'png', 'webp'] as const,
  allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'] as const,
}

// Validate image dimensions
export async function validateImageDimensions(buffer: Buffer): Promise<{
  valid: boolean
  width?: number
  height?: number
  error?: string
}> {
  try {
    const sharpModule = await getSharp()
    if (!sharpModule) {
      // If Sharp is not available, skip dimension validation
      console.warn('Sharp not available, skipping dimension validation')
      return { valid: true }
    }

    const metadata = await sharpModule(buffer).metadata()
    const { width, height } = metadata

    if (!width || !height) {
      return { valid: false, error: 'Could not read image dimensions' }
    }

    if (width < IMAGE_VALIDATION.minDimensions || height < IMAGE_VALIDATION.minDimensions) {
      return {
        valid: false,
        width,
        height,
        error: `Image must be at least ${IMAGE_VALIDATION.minDimensions}x${IMAGE_VALIDATION.minDimensions} pixels`
      }
    }

    if (width > IMAGE_VALIDATION.maxDimensions || height > IMAGE_VALIDATION.maxDimensions) {
      return {
        valid: false,
        width,
        height,
        error: `Image must be no larger than ${IMAGE_VALIDATION.maxDimensions}x${IMAGE_VALIDATION.maxDimensions} pixels`
      }
    }

    return { valid: true, width, height }
  } catch {
    return { valid: false, error: 'Could not process image' }
  }
}
