import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'

const menuOptionSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1),
  description: z.string().optional(),
  dietary: z.array(z.string()).optional(),
  allergens: z.array(z.string()).optional()
})

const updateMenuSchema = z.object({
  starterOptions: z.array(menuOptionSchema).optional(),
  mainCourseOptions: z.array(menuOptionSchema),
  dessertOptions: z.array(menuOptionSchema)
})

// PUT /api/admin/outings/[id]/menu - Update menu options for an outing
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)

    if (!session || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = updateMenuSchema.parse(body)

    // Check if outing exists
    const outing = await prisma.outing.findUnique({
      where: { id: id },
      include: { menu: true }
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    // Process menu items to ensure they have IDs
    const processMenuItems = (items: any[]) => {
      return items.map((item: any) => ({
        id: item.id || item.name.toLowerCase().replace(/[^a-z0-9]/g, '-'),
        name: item.name,
        description: item.description || '',
        dietary: item.dietary || [],
        allergens: item.allergens || []
      }))
    }

    const starterOptions = processMenuItems(validatedData.starterOptions || [])
    const mainCourseOptions = processMenuItems(validatedData.mainCourseOptions)
    const dessertOptions = processMenuItems(validatedData.dessertOptions)

    // Update or create menu
    let menu
    if (outing.menu) {
      // Update existing menu
      menu = await prisma.menu.update({
        where: { id: outing.menu.id },
        data: {
          starterOptions: JSON.stringify(starterOptions),
          mainCourseOptions: JSON.stringify(mainCourseOptions),
          dessertOptions: JSON.stringify(dessertOptions)
        }
      })
    } else {
      // Create new menu
      menu = await prisma.menu.create({
        data: {
          outingId: id,
          starterOptions: JSON.stringify(starterOptions),
          mainCourseOptions: JSON.stringify(mainCourseOptions),
          dessertOptions: JSON.stringify(dessertOptions)
        }
      })

      // Enable meal ordering if creating menu
      await prisma.outing.update({
        where: { id: id },
        data: { mealOrderingEnabled: true }
      })
    }

    return NextResponse.json({
      message: 'Menu updated successfully',
      menu: {
        id: menu.id,
        starterOptions,
        mainCourseOptions,
        dessertOptions
      }
    })

  } catch (error) {
    console.error('Error updating menu:', error)

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid data', details: error.errors },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
