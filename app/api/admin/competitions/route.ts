import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { parseJsonBody, isErrorResponse } from '@/lib/api-utils'
import { z } from 'zod'

const createCompetitionSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
  startDate: z.string(),
  endDate: z.string().optional(),
  entryDeadline: z.string(),
  maxEntries: z.number().positive().optional().nullable()
})

// POST - Create new competition
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await parseJsonBody(request)
    if (isErrorResponse(body)) return body

    const validatedData = createCompetitionSchema.parse(body)

    const startDate = new Date(validatedData.startDate)
    const entryDeadline = new Date(validatedData.entryDeadline)
    const endDate = validatedData.endDate ? new Date(validatedData.endDate) : null

    // Validate entry deadline is before start date
    if (entryDeadline >= startDate) {
      return NextResponse.json(
        { error: 'Entry deadline must be before start date' },
        { status: 400 }
      )
    }

    const competition = await prisma.competition.create({
      data: {
        name: validatedData.name,
        description: validatedData.description || null,
        startDate,
        endDate,
        entryDeadline,
        maxEntries: validatedData.maxEntries || null,
        createdBy: session.user.id,
        status: 'open'
      }
    })

    return NextResponse.json({ success: true, competition }, { status: 201 })

  } catch (error) {
    console.error('Error creating competition:', error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({
        error: 'Validation failed',
        details: error.errors
      }, { status: 400 })
    }

    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// GET - List all competitions
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const includeArchived = searchParams.get('includeArchived') === 'true'

    const whereClause: any = {}

    if (status) {
      whereClause.status = status
    } else if (!includeArchived) {
      // By default, exclude archived competitions
      whereClause.status = { not: 'archived' }
    }

    const competitions = await prisma.competition.findMany({
      where: whereClause,
      include: {
        _count: {
          select: {
            entries: {
              where: { withdrawn: false }
            },
            matches: true
          }
        },
        creator: {
          select: { name: true }
        }
      },
      orderBy: [
        { status: 'asc' },
        { startDate: 'desc' }
      ]
    })

    return NextResponse.json(competitions)

  } catch (error) {
    console.error('Error fetching competitions:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
