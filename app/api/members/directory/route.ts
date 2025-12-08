import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'

// Cache this route for 5 minutes, revalidate in background
export const revalidate = 300

export async function GET() {
  try {
    const session = await getServerSession(authOptions)

    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Fetch only the data needed for the directory (minimal payload)
    const members = await prisma.user.findMany({
      where: {
        role: 'member'
      },
      select: {
        id: true,
        name: true,
        profileImageUrl: true,
        handicap: true,
        memberNumber: true,
        homeGolfClub: true
      }
    })

    // Sort by surname (last word in name), then first name
    members.sort((a, b) => {
      const aNames = a.name.trim().split(' ')
      const bNames = b.name.trim().split(' ')
      const aSurname = aNames[aNames.length - 1].toLowerCase()
      const bSurname = bNames[bNames.length - 1].toLowerCase()

      if (aSurname !== bSurname) {
        return aSurname.localeCompare(bSurname)
      }

      // If surnames match, sort by first name
      const aFirst = aNames[0].toLowerCase()
      const bFirst = bNames[0].toLowerCase()
      return aFirst.localeCompare(bFirst)
    })

    // Return with cache headers for browser caching
    return NextResponse.json({
      members,
      cachedAt: new Date().toISOString()
    }, {
      headers: {
        // Browser can cache for 2 minutes, then must revalidate
        'Cache-Control': 'public, max-age=120, stale-while-revalidate=300',
      }
    })
  } catch (error) {
    console.error('Error fetching member directory:', error)
    return NextResponse.json(
      { error: 'Failed to fetch member directory' },
      { status: 500 }
    )
  }
}
