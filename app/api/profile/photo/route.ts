import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { put, del } from '@vercel/blob'
import { revalidatePath } from 'next/cache'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import {
  validateImageSignature,
  processProfileImage,
  validateImageDimensions,
  IMAGE_VALIDATION
} from '@/lib/image-processing'

// Rate limit: 1 minute cooldown between uploads
const UPLOAD_COOLDOWN_MS = 60000

export async function POST(request: NextRequest) {
  try {
    // 1. Verify Content-Type
    const contentType = request.headers.get('content-type')
    if (!contentType?.includes('multipart/form-data')) {
      return NextResponse.json(
        { error: 'Invalid request format' },
        { status: 400 }
      )
    }

    // 2. Verify authenticated user
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // 3. Get user and check rate limit
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        profileImageKey: true,
        lastPhotoUpload: true
      }
    })

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      )
    }

    // Rate limit check
    if (user.lastPhotoUpload) {
      const timeSinceLastUpload = Date.now() - user.lastPhotoUpload.getTime()
      if (timeSinceLastUpload < UPLOAD_COOLDOWN_MS) {
        const waitSeconds = Math.ceil((UPLOAD_COOLDOWN_MS - timeSinceLastUpload) / 1000)
        return NextResponse.json(
          { error: `Please wait ${waitSeconds} seconds before uploading again` },
          { status: 429 }
        )
      }
    }

    // 4. Parse form data
    const formData = await request.formData()
    const file = formData.get('file') as File | null

    if (!file) {
      return NextResponse.json(
        { error: 'No file provided' },
        { status: 400 }
      )
    }

    // 5. Validate MIME type
    if (!IMAGE_VALIDATION.allowedMimeTypes.includes(file.type as typeof IMAGE_VALIDATION.allowedMimeTypes[number])) {
      return NextResponse.json(
        { error: 'Please upload a JPEG, PNG, or WebP image' },
        { status: 400 }
      )
    }

    // 6. Validate file size
    if (file.size > IMAGE_VALIDATION.maxFileSize) {
      return NextResponse.json(
        { error: 'Image must be less than 5MB' },
        { status: 400 }
      )
    }

    // 7. Get buffer and validate magic bytes
    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    const imageType = validateImageSignature(buffer)
    if (!imageType) {
      return NextResponse.json(
        { error: 'Invalid image file' },
        { status: 400 }
      )
    }

    // 8. Validate dimensions
    const dimensionCheck = await validateImageDimensions(buffer)
    if (!dimensionCheck.valid) {
      return NextResponse.json(
        { error: dimensionCheck.error },
        { status: 400 }
      )
    }

    // 9. Process image (resize, compress, strip EXIF)
    let processedBuffer: Buffer
    try {
      processedBuffer = await processProfileImage(buffer)
    } catch {
      return NextResponse.json(
        { error: 'Could not process image. Try a different photo.' },
        { status: 400 }
      )
    }

    // 10. Upload to Vercel Blob
    const filename = `profile/${user.id}-${Date.now()}.jpg`
    const blob = await put(filename, processedBuffer, {
      access: 'public',
      contentType: 'image/jpeg',
    })

    // 11. Delete old photo if exists
    if (user.profileImageKey) {
      try {
        await del(user.profileImageKey)
      } catch (error) {
        console.error('Failed to delete old profile image:', error)
        // Continue even if deletion fails
      }
    }

    // 12. Update user in database
    await prisma.user.update({
      where: { id: user.id },
      data: {
        profileImageUrl: blob.url,
        profileImageKey: blob.url, // Vercel Blob uses URL as key for deletion
        lastPhotoUpload: new Date()
      }
    })

    // 13. Revalidate member directory cache
    revalidatePath('/api/members/directory')

    return NextResponse.json({
      success: true,
      url: blob.url
    })

  } catch (error) {
    console.error('Profile photo upload error:', error)
    return NextResponse.json(
      { error: 'Failed to upload photo. Please try again.' },
      { status: 500 }
    )
  }
}

export async function DELETE() {
  try {
    // 1. Verify authenticated user
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // 2. Get user's current photo
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        profileImageKey: true
      }
    })

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      )
    }

    if (!user.profileImageKey) {
      return NextResponse.json(
        { error: 'No profile photo to remove' },
        { status: 400 }
      )
    }

    // 3. Delete from Vercel Blob
    try {
      await del(user.profileImageKey)
    } catch (error) {
      console.error('Failed to delete profile image from blob:', error)
      // Continue to clear database even if blob deletion fails
    }

    // 4. Clear database fields
    await prisma.user.update({
      where: { id: user.id },
      data: {
        profileImageUrl: null,
        profileImageKey: null
      }
    })

    // 5. Revalidate member directory cache
    revalidatePath('/api/members/directory')

    return NextResponse.json({
      success: true
    })

  } catch (error) {
    console.error('Profile photo delete error:', error)
    return NextResponse.json(
      { error: 'Failed to remove photo. Please try again.' },
      { status: 500 }
    )
  }
}
