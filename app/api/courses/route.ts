import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'

// GET - Course library for signed-in members (thin projection).
// Backs the casual-round wizard's course/tee picker; the admin variant at
// /api/admin/courses additionally carries usage counts and stays admin-only.
export async function GET() {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const courses = await prisma.course.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        location: true,
        tees: {
          orderBy: { name: 'asc' },
          select: {
            id: true,
            name: true,
            colour: true,
            gender: true,
            courseRating: true,
            slopeRating: true,
            par: true,
            holes: true,
          },
        },
      },
    })

    return NextResponse.json({ courses })
  } catch (error) {
    console.error('Error listing courses:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
