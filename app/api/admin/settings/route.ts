import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'

export async function GET() {
  try {
    // GET is publicly accessible so sign-in page can check if registration is enabled
    // No authentication required

    // Get or create system settings
    let settings = await prisma.systemSettings.findFirst()

    if (!settings) {
      // Create default settings if none exist - default registration to DISABLED for safety
      settings = await prisma.systemSettings.create({
        data: {
          registrationEnabled: false,
          maintenanceMode: false,
          updatedBy: 'system'
        }
      })
    }

    return NextResponse.json({
      registrationEnabled: settings.registrationEnabled,
      maintenanceMode: settings.maintenanceMode,
      updatedAt: settings.updatedAt
    }, {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      }
    })

  } catch (error) {
    console.error('Settings fetch error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch settings' },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    if (session.user.role !== 'admin') {
      return NextResponse.json(
        { error: 'Admin access required' },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { registrationEnabled, maintenanceMode } = body

    // Get or create system settings
    let settings = await prisma.systemSettings.findFirst()

    if (!settings) {
      // Create settings if none exist - default registration to DISABLED for safety
      settings = await prisma.systemSettings.create({
        data: {
          registrationEnabled: registrationEnabled ?? false,
          maintenanceMode: maintenanceMode ?? false,
          updatedBy: session.user.id
        }
      })
    } else {
      // Update existing settings
      settings = await prisma.systemSettings.update({
        where: { id: settings.id },
        data: {
          ...(registrationEnabled !== undefined && { registrationEnabled }),
          ...(maintenanceMode !== undefined && { maintenanceMode }),
          updatedBy: session.user.id
        }
      })
    }

    return NextResponse.json({
      registrationEnabled: settings.registrationEnabled,
      maintenanceMode: settings.maintenanceMode,
      updatedAt: settings.updatedAt,
      message: 'Settings updated successfully'
    })

  } catch (error) {
    console.error('Settings update error:', error)
    return NextResponse.json(
      { error: 'Failed to update settings' },
      { status: 500 }
    )
  }
}
