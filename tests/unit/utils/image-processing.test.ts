import { describe, it, expect } from 'vitest'
import {
  validateImageSignature,
  IMAGE_VALIDATION,
} from '@/lib/image-processing'

// ============================================
// IMAGE_VALIDATION Constants
// ============================================

describe('IMAGE_VALIDATION', () => {
  it('has correct max file size (5MB)', () => {
    expect(IMAGE_VALIDATION.maxFileSize).toBe(5 * 1024 * 1024)
  })

  it('has correct min dimensions (50px)', () => {
    expect(IMAGE_VALIDATION.minDimensions).toBe(50)
  })

  it('has correct max dimensions (5000px)', () => {
    expect(IMAGE_VALIDATION.maxDimensions).toBe(5000)
  })

  it('allows jpeg, png, and webp types', () => {
    expect(IMAGE_VALIDATION.allowedTypes).toEqual(['jpeg', 'png', 'webp'])
  })

  it('has correct allowed MIME types', () => {
    expect(IMAGE_VALIDATION.allowedMimeTypes).toEqual([
      'image/jpeg',
      'image/png',
      'image/webp'
    ])
  })
})

// ============================================
// validateImageSignature() - Magic Byte Detection
// ============================================

describe('validateImageSignature', () => {
  describe('JPEG detection', () => {
    it('detects standard JPEG (FF D8 FF E0 - JFIF)', () => {
      const buffer = Buffer.from([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01])
      expect(validateImageSignature(buffer)).toBe('jpeg')
    })

    it('detects JPEG with EXIF (FF D8 FF E1)', () => {
      const buffer = Buffer.from([0xFF, 0xD8, 0xFF, 0xE1, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00])
      expect(validateImageSignature(buffer)).toBe('jpeg')
    })

    it('detects JPEG with other markers (FF D8 FF DB)', () => {
      const buffer = Buffer.from([0xFF, 0xD8, 0xFF, 0xDB, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00])
      expect(validateImageSignature(buffer)).toBe('jpeg')
    })

    it('detects JPEG with FF D8 FF E2 marker', () => {
      const buffer = Buffer.from([0xFF, 0xD8, 0xFF, 0xE2, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00])
      expect(validateImageSignature(buffer)).toBe('jpeg')
    })
  })

  describe('PNG detection', () => {
    it('detects standard PNG signature', () => {
      // PNG signature: 89 50 4E 47 0D 0A 1A 0A
      const buffer = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D])
      expect(validateImageSignature(buffer)).toBe('png')
    })

    it('detects PNG with any following bytes', () => {
      const buffer = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF])
      expect(validateImageSignature(buffer)).toBe('png')
    })
  })

  describe('WebP detection', () => {
    it('detects standard WebP signature', () => {
      // WebP: "RIFF" + size + "WEBP"
      const buffer = Buffer.from([
        0x52, 0x49, 0x46, 0x46, // RIFF
        0x00, 0x00, 0x00, 0x00, // file size (placeholder)
        0x57, 0x45, 0x42, 0x50  // WEBP
      ])
      expect(validateImageSignature(buffer)).toBe('webp')
    })

    it('detects WebP with actual size bytes', () => {
      const buffer = Buffer.from([
        0x52, 0x49, 0x46, 0x46, // RIFF
        0x24, 0x1A, 0x00, 0x00, // file size
        0x57, 0x45, 0x42, 0x50  // WEBP
      ])
      expect(validateImageSignature(buffer)).toBe('webp')
    })
  })

  describe('invalid/unsupported formats', () => {
    it('returns null for GIF', () => {
      // GIF signature: 47 49 46 38
      const buffer = Buffer.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00])
      expect(validateImageSignature(buffer)).toBe(null)
    })

    it('returns null for BMP', () => {
      // BMP signature: 42 4D
      const buffer = Buffer.from([0x42, 0x4D, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00])
      expect(validateImageSignature(buffer)).toBe(null)
    })

    it('returns null for TIFF (little endian)', () => {
      // TIFF LE: 49 49 2A 00
      const buffer = Buffer.from([0x49, 0x49, 0x2A, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00])
      expect(validateImageSignature(buffer)).toBe(null)
    })

    it('returns null for TIFF (big endian)', () => {
      // TIFF BE: 4D 4D 00 2A
      const buffer = Buffer.from([0x4D, 0x4D, 0x00, 0x2A, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00])
      expect(validateImageSignature(buffer)).toBe(null)
    })

    it('returns null for PDF', () => {
      // PDF signature: 25 50 44 46 (%PDF)
      const buffer = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2D, 0x31, 0x2E, 0x00, 0x00, 0x00, 0x00, 0x00])
      expect(validateImageSignature(buffer)).toBe(null)
    })

    it('returns null for ZIP', () => {
      // ZIP signature: 50 4B 03 04
      const buffer = Buffer.from([0x50, 0x4B, 0x03, 0x04, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00])
      expect(validateImageSignature(buffer)).toBe(null)
    })

    it('returns null for executable', () => {
      // EXE/PE signature: 4D 5A (MZ)
      const buffer = Buffer.from([0x4D, 0x5A, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00])
      expect(validateImageSignature(buffer)).toBe(null)
    })

    it('returns null for random bytes', () => {
      const buffer = Buffer.from([0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0A, 0x0B, 0x0C])
      expect(validateImageSignature(buffer)).toBe(null)
    })

    it('returns null for empty buffer', () => {
      const buffer = Buffer.from([])
      expect(validateImageSignature(buffer)).toBe(null)
    })

    it('returns null for buffer with only zeros', () => {
      const buffer = Buffer.from([0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00])
      expect(validateImageSignature(buffer)).toBe(null)
    })

    it('returns null for text file', () => {
      // Text: "Hello World"
      const buffer = Buffer.from('Hello World', 'utf8')
      expect(validateImageSignature(buffer)).toBe(null)
    })

    it('returns null for JSON content', () => {
      const buffer = Buffer.from('{"key":"value"}', 'utf8')
      expect(validateImageSignature(buffer)).toBe(null)
    })
  })

  describe('partial/malformed signatures', () => {
    it('returns null for partial JPEG (only FF D8)', () => {
      const buffer = Buffer.from([0xFF, 0xD8, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00])
      expect(validateImageSignature(buffer)).toBe(null)
    })

    it('returns null for partial PNG (only first 3 bytes)', () => {
      const buffer = Buffer.from([0x89, 0x50, 0x4E, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00])
      expect(validateImageSignature(buffer)).toBe(null)
    })

    it('returns null for RIFF without WEBP', () => {
      // RIFF but with "AVI " instead of "WEBP"
      const buffer = Buffer.from([
        0x52, 0x49, 0x46, 0x46, // RIFF
        0x00, 0x00, 0x00, 0x00, // size
        0x41, 0x56, 0x49, 0x20  // AVI (not WEBP)
      ])
      expect(validateImageSignature(buffer)).toBe(null)
    })

    it('returns null for RIFF with WAVE', () => {
      const buffer = Buffer.from([
        0x52, 0x49, 0x46, 0x46, // RIFF
        0x00, 0x00, 0x00, 0x00, // size
        0x57, 0x41, 0x56, 0x45  // WAVE (audio, not WEBP)
      ])
      expect(validateImageSignature(buffer)).toBe(null)
    })
  })

  describe('buffer size edge cases', () => {
    it('handles buffer smaller than 12 bytes for JPEG', () => {
      // JPEG only needs first 3 bytes
      const buffer = Buffer.from([0xFF, 0xD8, 0xFF])
      expect(validateImageSignature(buffer)).toBe('jpeg')
    })

    it('handles buffer smaller than 12 bytes for PNG', () => {
      // PNG only needs first 4 bytes
      const buffer = Buffer.from([0x89, 0x50, 0x4E, 0x47])
      expect(validateImageSignature(buffer)).toBe('png')
    })

    it('returns null for WebP with insufficient bytes', () => {
      // WebP needs 12 bytes - this has only 8
      const buffer = Buffer.from([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00])
      expect(validateImageSignature(buffer)).toBe(null)
    })

    it('handles single byte buffer', () => {
      const buffer = Buffer.from([0xFF])
      expect(validateImageSignature(buffer)).toBe(null)
    })

    it('handles two byte buffer', () => {
      const buffer = Buffer.from([0xFF, 0xD8])
      expect(validateImageSignature(buffer)).toBe(null)
    })
  })

  describe('security: polyglot detection', () => {
    it('returns null for JPEG-like data that is actually text', () => {
      // String that happens to start with FF D8 when encoded
      const buffer = Buffer.from([0xFF, 0xD8, 0x00, 0x3C, 0x73, 0x63, 0x72, 0x69, 0x70, 0x74, 0x3E, 0x00])
      // Third byte is 0x00, not 0xFF, so not valid JPEG
      expect(validateImageSignature(buffer)).toBe(null)
    })
  })
})

// ============================================
// File Size Validation Tests
// ============================================

describe('File Size Validation', () => {
  it('5MB limit is approximately 5,242,880 bytes', () => {
    expect(IMAGE_VALIDATION.maxFileSize).toBe(5242880)
  })

  it('can validate typical file sizes', () => {
    const smallFile = 100 * 1024 // 100KB
    const mediumFile = 2 * 1024 * 1024 // 2MB
    const largeFile = 4.9 * 1024 * 1024 // 4.9MB
    const tooLargeFile = 6 * 1024 * 1024 // 6MB

    expect(smallFile < IMAGE_VALIDATION.maxFileSize).toBe(true)
    expect(mediumFile < IMAGE_VALIDATION.maxFileSize).toBe(true)
    expect(largeFile < IMAGE_VALIDATION.maxFileSize).toBe(true)
    expect(tooLargeFile < IMAGE_VALIDATION.maxFileSize).toBe(false)
  })
})

// ============================================
// Dimension Validation Constants
// ============================================

describe('Dimension Validation', () => {
  it('min dimensions prevent tiny images', () => {
    expect(IMAGE_VALIDATION.minDimensions).toBeGreaterThanOrEqual(50)
  })

  it('max dimensions are reasonable for profile photos', () => {
    // 5000x5000 should be more than enough for a profile photo
    expect(IMAGE_VALIDATION.maxDimensions).toBeLessThanOrEqual(10000)
    expect(IMAGE_VALIDATION.maxDimensions).toBeGreaterThanOrEqual(1000)
  })

  it('dimension range allows standard photo sizes', () => {
    const standardSizes = [
      { name: 'thumbnail', size: 100 },
      { name: 'small', size: 200 },
      { name: 'medium', size: 500 },
      { name: 'large', size: 1000 },
      { name: 'HD', size: 1920 },
      { name: '4K', size: 3840 },
    ]

    for (const { name, size } of standardSizes) {
      const isValid = size >= IMAGE_VALIDATION.minDimensions &&
                      size <= IMAGE_VALIDATION.maxDimensions
      expect(isValid).toBe(true)
    }
  })
})
