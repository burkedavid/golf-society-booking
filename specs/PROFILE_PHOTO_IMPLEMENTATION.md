# Profile Photo Feature - Implementation Plan

## Overview

Allow members to upload a profile photo that displays throughout the application. Uses Vercel Blob for storage to minimize database overhead.

---

## Technical Stack

| Component | Technology |
|-----------|------------|
| Storage | Vercel Blob (1GB free tier) |
| Upload | Next.js API Route |
| Image Processing | Sharp (resize/compress) |
| Display | Next.js `<Image>` component |
| Database | Single URL field on User model |

---

## Phase 1: Database Schema

### Migration

```prisma
// Add to User model in schema.prisma
model User {
  // ... existing fields ...

  profileImageUrl  String?  // Vercel Blob URL
  profileImageKey  String?  // Blob key for deletion
}
```

**Migration command:**
```bash
npx prisma migrate dev --name add_profile_image
```

---

## Phase 2: API Endpoints

### POST `/api/profile/photo` - Upload Photo

```typescript
// app/api/profile/photo/route.ts

import { put, del } from '@vercel/blob'
import sharp from 'sharp'

export async function POST(request: Request) {
  // 1. Verify authenticated user
  // 2. Parse multipart form data
  // 3. Validate file type (JPEG, PNG, WebP only)
  // 4. Validate file size (max 5MB upload)
  // 5. Resize image to 200x200px using Sharp
  // 6. Compress to ~20KB JPEG
  // 7. Upload to Vercel Blob
  // 8. Delete old photo if exists
  // 9. Update user.profileImageUrl in database
  // 10. Return new URL
}
```

**Request:**
- Method: `POST`
- Content-Type: `multipart/form-data`
- Body: `file` (image file)

**Response:**
```json
{
  "success": true,
  "url": "https://xxxxxx.public.blob.vercel-storage.com/profile-abc123.jpg"
}
```

### DELETE `/api/profile/photo` - Remove Photo

```typescript
// app/api/profile/photo/route.ts

export async function DELETE(request: Request) {
  // 1. Verify authenticated user
  // 2. Get user's current profileImageKey
  // 3. Delete from Vercel Blob
  // 4. Set user.profileImageUrl = null
  // 5. Return success
}
```

---

## Phase 3: Image Processing

### Magic Bytes Validation (Security)

Before processing, validate the file is actually an image by checking magic bytes:

```typescript
// lib/image-processing.ts

const IMAGE_SIGNATURES = {
  jpeg: [0xFF, 0xD8, 0xFF],
  png: [0x89, 0x50, 0x4E, 0x47],
  webp: [0x52, 0x49, 0x46, 0x46], // "RIFF" + "WEBP" at offset 8
}

function validateImageSignature(buffer: Buffer): 'jpeg' | 'png' | 'webp' | null {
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

  return null  // Not a valid image
}
```

> **Why this matters:** Someone could rename `malware.exe` to `photo.jpg` - MIME type check alone isn't enough. Magic bytes ensure it's actually an image.

### Resize & Compress Strategy

```typescript
import sharp from 'sharp'

async function processProfileImage(buffer: Buffer): Promise<Buffer> {
  return await sharp(buffer)
    .rotate()            // Auto-rotate based on EXIF, then strip it
    .resize(200, 200, {
      fit: 'cover',      // Crop to square
      position: 'center' // Center the crop
    })
    .jpeg({
      quality: 80,       // Good quality, small size
      progressive: true  // Faster perceived loading
    })
    .toBuffer()
    // Note: Sharp strips EXIF metadata by default (no .withMetadata())
}
```

### EXIF Data Stripping (Privacy)

Phone photos contain EXIF metadata including:
- GPS coordinates (where photo was taken)
- Device info
- Timestamp
- Sometimes the owner's name

**Sharp automatically strips EXIF** when outputting without `.withMetadata()`. The `.rotate()` call ensures the image is properly oriented before stripping.

**Size targets:**
| Stage | Size |
|-------|------|
| Upload limit | 5MB max |
| After processing | ~15-25KB |
| Dimensions | 200x200px |
| Format | JPEG |

---

## Phase 4: UI Components

### ProfilePhotoUpload Component

```
┌─────────────────────────────────────────────┐
│                                             │
│        ┌─────────────────────┐              │
│        │                     │              │
│        │    Current Photo    │              │
│        │    (or initials)    │              │
│        │                     │              │
│        └─────────────────────┘              │
│                                             │
│  ┌─────────────────────────────────────┐   │
│  │      📷 Upload New Photo            │   │
│  └─────────────────────────────────────┘   │
│                                             │
│  ┌─────────────────────────────────────┐   │
│  │      🗑️ Remove Photo                │   │  ← Only if photo exists
│  └─────────────────────────────────────┘   │
│                                             │
│  Accepted: JPG, PNG, WebP (max 5MB)        │
│                                             │
└─────────────────────────────────────────────┘
```

**States:**
1. **No photo** - Show initials avatar + upload button
2. **Uploading** - Show spinner overlay on current image
3. **Has photo** - Show photo + upload/remove buttons
4. **Error** - Show error toast + retry option

### ProfileAvatar Component (Reusable)

Display component used throughout the app:

```typescript
// components/profile-avatar.tsx

interface ProfileAvatarProps {
  user: {
    name: string
    profileImageUrl?: string | null
  }
  size?: 'sm' | 'md' | 'lg' | 'xl'
}

// Sizes:
// sm: 32x32px  - Booking lists, comments
// md: 40x40px  - Navigation, cards
// lg: 64x64px  - Profile page
// xl: 128x128px - Profile edit page
```

**Fallback behavior:**
- If `profileImageUrl` exists → Show image
- If no image → Show gradient background with initials

---

## Phase 5: Integration Points

### Where Photos Will Display

| Location | Size | Component |
|----------|------|-----------|
| Header user menu | sm (32px) | `ClientUserMenu` |
| Profile page | xl (128px) | `ProfileClient` |
| Admin members list | md (40px) | `AdminMembersClient` |
| Admin booking cards | md (40px) | `AdminBookingPageClient` |
| Member dashboard bookings | md (40px) | Future enhancement |
| Leaderboard | md (40px) | Future (scores feature) |

### Files to Modify

```
components/client-user-menu.tsx      - Add avatar to dropdown trigger
components/profile-client.tsx        - Add upload UI
components/admin-members-client.tsx  - Show avatars in member list
components/admin-booking-page-client.tsx - Show avatars on booking cards
```

---

## Phase 6: Environment Setup

### Vercel Blob Configuration

1. **Enable Blob Storage in Vercel Dashboard:**
   - Project Settings → Storage → Create Blob Store

2. **Environment Variables (auto-added by Vercel):**
   ```env
   BLOB_READ_WRITE_TOKEN=vercel_blob_xxxxx
   ```

3. **Install Package:**
   ```bash
   npm install @vercel/blob sharp
   npm install -D @types/sharp
   ```

---

## Validation Rules

| Rule | Value | Error Message |
|------|-------|---------------|
| Max file size | 5MB | "Image must be less than 5MB" |
| Allowed types | JPEG, PNG, WebP | "Please upload a JPEG, PNG, or WebP image" |
| Min dimensions | 50x50px | "Image must be at least 50x50 pixels" |
| Max dimensions | 5000x5000px | "Image is too large, please use a smaller image" |

---

## Security Considerations

1. **Authentication required** - All endpoints check session
2. **User isolation** - Users can only modify their own photo
3. **File type validation** - Check MIME type AND file signature (magic bytes)
4. **Size limits** - Prevent large uploads before processing
5. **Blob URL structure** - Use user ID in filename to prevent enumeration
6. **EXIF stripping** - Remove GPS and personal metadata from photos
7. **Rate limiting** - Prevent spam uploads
8. **Content-Type validation** - Verify request format

**Blob naming convention:**
```
profile/{userId}-{timestamp}.jpg
```

### Content-Type Header Validation

```typescript
export async function POST(request: Request) {
  const contentType = request.headers.get('content-type')

  if (!contentType?.includes('multipart/form-data')) {
    return NextResponse.json(
      { error: 'Invalid request format' },
      { status: 400 }
    )
  }

  // ... rest of logic
}
```

### Rate Limiting

Prevent spam uploads that could fill storage or overload image processing:

**Simple approach (no external dependencies):**

```typescript
// Add to User model
model User {
  // ... existing fields ...
  lastPhotoUpload  DateTime?  // Track last upload time
}

// In API route
export async function POST(request: Request) {
  const session = await getServerSession(authOptions)
  const user = await prisma.user.findUnique({ where: { id: session.user.id } })

  // 1-minute cooldown between uploads
  if (user?.lastPhotoUpload &&
      Date.now() - user.lastPhotoUpload.getTime() < 60000) {
    return NextResponse.json(
      { error: 'Please wait before uploading again' },
      { status: 429 }
    )
  }

  // ... process upload ...

  // Update last upload time
  await prisma.user.update({
    where: { id: session.user.id },
    data: { lastPhotoUpload: new Date() }
  })
}
```

**Alternative (Upstash Redis - for distributed rate limiting):**

```typescript
import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'

const ratelimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(5, '1 h'), // 5 uploads per hour
})

export async function POST(request: Request) {
  const session = await getServerSession(authOptions)

  const { success } = await ratelimit.limit(session.user.id)
  if (!success) {
    return NextResponse.json(
      { error: 'Too many uploads. Please try again later.' },
      { status: 429 }
    )
  }

  // ... rest of upload logic
}
```

### Blob Cleanup on User Deletion

When a user is deleted, their blob file must also be deleted to prevent orphaned storage:

```typescript
// In user deletion logic (admin or account deletion)
import { del } from '@vercel/blob'

async function deleteUser(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } })

  // Delete blob first (if exists)
  if (user?.profileImageKey) {
    try {
      await del(user.profileImageKey)
    } catch (error) {
      console.error('Failed to delete profile image blob:', error)
      // Continue with user deletion even if blob deletion fails
    }
  }

  // Then delete user from database
  await prisma.user.delete({ where: { id: userId } })
}
```

> **Important:** Update any existing user deletion code to include blob cleanup.

---

## Error Handling

| Error | User Message | Recovery |
|-------|--------------|----------|
| File too large | "Image must be less than 5MB" | Show file picker again |
| Invalid type | "Please upload a JPEG, PNG, or WebP image" | Show file picker again |
| Upload failed | "Failed to upload photo. Please try again." | Retry button |
| Processing failed | "Could not process image. Try a different photo." | Show file picker again |
| Delete failed | "Failed to remove photo. Please try again." | Retry button |

---

## Mobile Considerations

- **Camera access** - File input accepts camera on mobile
- **Touch targets** - 48px minimum for upload/remove buttons
- **Loading states** - Clear feedback during upload
- **Compression** - Important for mobile data usage

```html
<input
  type="file"
  accept="image/jpeg,image/png,image/webp"
  capture="user"
  inputMode="none"
/>
<!-- capture="user" = Prefer front camera for selfie -->
<!-- inputMode="none" = Prevents keyboard on some devices -->
```

### Upload Progress UI (Mobile)

On slow connections (3G, poor signal at golf course), members need progress feedback:

**Uploading State:**
```
┌─────────────────────────────────────────────┐
│                                             │
│        ┌─────────────────────┐              │
│        │                     │              │
│        │   ████████░░░░ 67%  │              │
│        │   Uploading...      │              │
│        │                     │              │
│        └─────────────────────┘              │
│                                             │
│  ┌─────────────────────────────────────┐   │
│  │           Cancel                    │   │
│  └─────────────────────────────────────┘   │
│                                             │
└─────────────────────────────────────────────┘
```

**Processing State (after upload completes):**
```
┌─────────────────────────────────────────────┐
│                                             │
│        ┌─────────────────────┐              │
│        │                     │              │
│        │      ⏳             │              │
│        │   Processing...     │              │
│        │                     │              │
│        └─────────────────────┘              │
│                                             │
└─────────────────────────────────────────────┘
```

**Implementation using XMLHttpRequest for progress:**

```typescript
// components/profile-photo-upload.tsx

const [uploadProgress, setUploadProgress] = useState(0)
const [isUploading, setIsUploading] = useState(false)

async function uploadPhoto(file: File) {
  setIsUploading(true)
  setUploadProgress(0)

  const formData = new FormData()
  formData.append('file', file)

  const xhr = new XMLHttpRequest()

  xhr.upload.addEventListener('progress', (event) => {
    if (event.lengthComputable) {
      const percent = Math.round((event.loaded / event.total) * 100)
      setUploadProgress(percent)
    }
  })

  xhr.addEventListener('load', () => {
    if (xhr.status === 200) {
      const response = JSON.parse(xhr.responseText)
      setProfileImageUrl(response.url)
      toast.success('Photo uploaded!')
    } else {
      toast.error('Upload failed. Please try again.')
    }
    setIsUploading(false)
  })

  xhr.addEventListener('error', () => {
    toast.error('Upload failed. Check your connection.')
    setIsUploading(false)
  })

  xhr.open('POST', '/api/profile/photo')
  xhr.send(formData)
}
```

**Progress Bar Component:**

```tsx
{isUploading && (
  <div className="absolute inset-0 bg-black/50 rounded-full flex flex-col items-center justify-center">
    <div className="w-16 h-2 bg-gray-300 rounded-full overflow-hidden">
      <div
        className="h-full bg-white transition-all duration-300"
        style={{ width: `${uploadProgress}%` }}
      />
    </div>
    <span className="text-white text-xs mt-1">
      {uploadProgress < 100 ? `${uploadProgress}%` : 'Processing...'}
    </span>
  </div>
)}
```

---

## Files to Create

```
app/api/profile/photo/route.ts       - Upload/delete API
components/profile-avatar.tsx        - Reusable avatar display
components/profile-photo-upload.tsx  - Upload UI component
lib/image-processing.ts              - Sharp resize/compress utilities
```

## Files to Modify

```
prisma/schema.prisma                 - Add profileImageUrl field
components/client-user-menu.tsx      - Show avatar in header
components/profile-client.tsx        - Add photo upload section
components/admin-members-client.tsx  - Show avatars in list
components/admin-booking-page-client.tsx - Show avatars on cards
```

---

## Estimated Effort

| Phase | Task | Complexity |
|-------|------|------------|
| 1 | Database migration | Low |
| 2 | API endpoints | Medium |
| 3 | Image processing | Low |
| 4 | UI components | Medium |
| 5 | Integration | Medium |
| 6 | Environment setup | Low |

**Total estimate:** 3-4 hours

---

## Testing Checklist

- [ ] Upload JPEG photo
- [ ] Upload PNG photo
- [ ] Upload WebP photo
- [ ] Reject file over 5MB
- [ ] Reject non-image file
- [ ] Replace existing photo
- [ ] Remove photo
- [ ] Display in header menu
- [ ] Display on profile page
- [ ] Display in admin members list
- [ ] Display on admin booking cards
- [ ] Mobile camera upload
- [ ] Fallback to initials when no photo
- [ ] Handle upload errors gracefully
- [ ] Handle slow network gracefully

---

## Security & UX Checklist

| Issue | Priority | Status |
|-------|----------|--------|
| Magic bytes validation | High | Documented |
| EXIF stripping | High | Documented (Sharp default) |
| Rate limiting | Medium | Documented (simple + Upstash options) |
| Upload progress UI | Medium | Documented with mockups |
| Blob cleanup on user delete | Medium | Documented |
| Content-Type validation | Low | Documented |

---

## Future Enhancements (Out of Scope)

1. **Crop UI** - Let users crop before upload
2. **Multiple sizes** - Generate thumbnail + full size
3. **Image moderation** - Auto-detect inappropriate content
4. **Social login photos** - Import from Google/Facebook
