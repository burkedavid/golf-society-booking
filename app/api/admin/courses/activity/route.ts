import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { Prisma } from '@prisma/client'

// GET - Course/tee change activity (audit trail viewer)
// Query: ?page=1&limit=50&search=&action=&days=90
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const page = Math.max(parseInt(searchParams.get('page') || '1', 10), 1)
    const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '50', 10), 1), 200)
    const search = searchParams.get('search')?.trim()
    const action = searchParams.get('action')?.trim()
    const days = parseInt(searchParams.get('days') || '90', 10)

    const where: Prisma.CourseAuditLogWhereInput = {
      createdAt: { gte: new Date(Date.now() - days * 24 * 60 * 60 * 1000) },
      ...(action ? { action } : {}),
      ...(search
        ? {
            OR: [
              { userName: { contains: search, mode: 'insensitive' } },
              { courseName: { contains: search, mode: 'insensitive' } },
              { teeName: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    }

    const [events, total, actionCounts] = await Promise.all([
      prisma.courseAuditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.courseAuditLog.count({ where }),
      prisma.courseAuditLog.groupBy({
        by: ['action'],
        where,
        _count: true,
      }),
    ])

    return NextResponse.json({
      events,
      total,
      page,
      totalPages: Math.max(Math.ceil(total / limit), 1),
      stats: Object.fromEntries(actionCounts.map(a => [a.action, a._count])),
    })
  } catch (error) {
    console.error('Error fetching course activity:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE - Purge old activity rows (Neon hygiene), ?olderThanDays=180
export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const olderThanDays = parseInt(searchParams.get('olderThanDays') || '180', 10)
    if (isNaN(olderThanDays) || olderThanDays < 30) {
      return NextResponse.json(
        { error: 'olderThanDays must be at least 30' },
        { status: 400 }
      )
    }

    const threshold = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000)
    const result = await prisma.courseAuditLog.deleteMany({
      where: { createdAt: { lt: threshold } },
    })

    return NextResponse.json({
      success: true,
      deletedCount: result.count,
      message: `Deleted ${result.count} activity record(s) older than ${olderThanDays} days`,
    })
  } catch (error) {
    console.error('Error purging course activity:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
