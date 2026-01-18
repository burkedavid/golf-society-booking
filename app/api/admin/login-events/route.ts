import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '50')
    const search = searchParams.get('search') || ''
    const successFilter = searchParams.get('success') // 'true', 'false', or null for all
    const deviceFilter = searchParams.get('device') // 'mobile', 'desktop', 'tablet', or null
    const days = parseInt(searchParams.get('days') || '30') // Default last 30 days

    const skip = (page - 1) * limit
    const dateThreshold = new Date(Date.now() - days * 24 * 60 * 60 * 1000)

    // Build where clause
    const where: any = {
      createdAt: { gte: dateThreshold }
    }

    if (search) {
      where.email = { contains: search, mode: 'insensitive' }
    }

    if (successFilter !== null && successFilter !== '') {
      where.success = successFilter === 'true'
    }

    if (deviceFilter) {
      where.deviceType = deviceFilter
    }

    // Fetch login events with pagination
    const [events, total] = await Promise.all([
      prisma.loginEvent.findMany({
        where,
        include: {
          user: {
            select: {
              name: true,
              memberNumber: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit
      }),
      prisma.loginEvent.count({ where })
    ])

    // Rate limit window (must match lib/rate-limit.ts)
    const RATE_LIMIT_WINDOW_MINUTES = 15
    const RATE_LIMIT_MAX_ATTEMPTS = 5
    const rateLimitWindow = new Date(Date.now() - RATE_LIMIT_WINDOW_MINUTES * 60 * 1000)

    // Calculate summary stats
    const [totalToday, totalThisWeek, failedCount, deviceStats, suspiciousIpData] = await Promise.all([
      prisma.loginEvent.count({
        where: {
          success: true,
          createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) }
        }
      }),
      prisma.loginEvent.count({
        where: {
          success: true,
          createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
        }
      }),
      prisma.loginEvent.count({
        where: {
          success: false,
          createdAt: { gte: dateThreshold }
        }
      }),
      prisma.loginEvent.groupBy({
        by: ['deviceType'],
        where: {
          success: true,
          createdAt: { gte: dateThreshold }
        },
        _count: true
      }),
      // Find IPs with multiple failed attempts in rate limit window
      prisma.loginEvent.groupBy({
        by: ['ipAddress'],
        where: {
          success: false,
          createdAt: { gte: rateLimitWindow },
          ipAddress: { not: 'unknown' }
        },
        _count: true,
        having: {
          ipAddress: { _count: { gte: 3 } } // Show IPs with 3+ failures
        },
        orderBy: { _count: { ipAddress: 'desc' } }
      })
    ])

    // Format suspicious IPs and count blocked ones
    const suspiciousIps = suspiciousIpData
      .filter(item => item.ipAddress) // Filter out nulls
      .map(item => ({
        ip: item.ipAddress as string,
        attempts: item._count
      }))

    const blockedIps = suspiciousIps.filter(ip => ip.attempts >= RATE_LIMIT_MAX_ATTEMPTS).length

    const stats = {
      loginsToday: totalToday,
      loginsThisWeek: totalThisWeek,
      failedAttempts: failedCount,
      deviceBreakdown: deviceStats.reduce((acc: Record<string, number>, item) => {
        acc[item.deviceType || 'unknown'] = item._count
        return acc
      }, {}),
      suspiciousIps,
      blockedIps
    }

    return NextResponse.json({
      events,
      total,
      page,
      totalPages: Math.ceil(total / limit),
      stats
    })
  } catch (error) {
    console.error('Error fetching login events:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const olderThanDays = parseInt(searchParams.get('olderThanDays') || '90')

    const dateThreshold = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000)

    const result = await prisma.loginEvent.deleteMany({
      where: {
        createdAt: { lt: dateThreshold }
      }
    })

    return NextResponse.json({
      success: true,
      deletedCount: result.count,
      message: `Deleted ${result.count} login events older than ${olderThanDays} days`
    })
  } catch (error) {
    console.error('Error purging login events:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
