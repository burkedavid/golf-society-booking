import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'

// Per-user (reads the session from request headers), so it can never be
// statically cached. Declaring it dynamic stops `next build` trying to
// pre-render it and logging a DYNAMIC_SERVER_USAGE error.
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const session = await getServerSession(authOptions)

    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Fetch only the data needed for the directory (minimal payload)
    // Include all users (members and admins are all society members), exclude system/test accounts
    // Pre-sort by name in database for initial grouping, then refine with JS for surname sort
    const members = await prisma.user.findMany({
      where: {
        NOT: {
          name: { contains: 'Admin', mode: 'insensitive' }
        }
      },
      select: {
        id: true,
        name: true,
        profileImageUrl: true,
        handicap: true,
        memberNumber: true,
        homeGolfClub: true
      },
      orderBy: {
        name: 'asc'
      }
    })

    // Refine sort by surname (last word in name), then first name
    // Note: Database can't parse surnames from "First Last" format, so JS sort is required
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
