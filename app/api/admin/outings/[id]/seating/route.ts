import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import { Prisma } from '@prisma/client'
import {
  memberKey,
  guestKey,
  sanitizeAssignments,
  MIN_SEATS,
  MAX_SEATS,
  MAX_TABLES,
  type SeatingTable,
  type Assignments,
} from '@/lib/seating'

/**
 * Christmas Dinner seating plan (admin only).
 *
 * GET returns the people derived live from bookings (member + named guests, with
 * meals and dietary notes) and the saved plan, cleaned of anyone who has since
 * cancelled. PUT saves the plan with optimistic concurrency: the client sends the
 * version it loaded and gets 409 + the current plan if another admin saved first.
 */

export interface SeatingPerson {
  key: string
  bookingId: string
  name: string
  isGuest: boolean
  hostName: string
  meals: { starter: string; main: string; dessert: string }
  dietary: string
}

async function requireAdmin() {
  const session = await getServerSession(authOptions)
  if (!session?.user || session.user.role !== 'admin') return null
  return session
}

function parseJson<T>(value: unknown, fallback: T): T {
  if (typeof value !== 'string') return (value as T) ?? fallback
  try {
    return JSON.parse(value) as T
  } catch {
    return fallback
  }
}

async function loadPeople(outingId: string): Promise<{ people: SeatingPerson[]; parties: { bookingId: string; keys: string[] }[] }> {
  const bookings = await prisma.booking.findMany({
    where: { outingId },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      guests: true,
      memberMeals: true,
      guestMeals: true,
      dietaryRequirements: true,
      user: { select: { name: true } },
    },
  })

  const people: SeatingPerson[] = []
  const parties: { bookingId: string; keys: string[] }[] = []
  for (const b of bookings) {
    const guests = parseJson<{ name?: string }[]>(b.guests, [])
    const memberMeals = parseJson<{ starter?: string; mainCourse?: string; dessert?: string; specialRequests?: string }>(b.memberMeals, {})
    const guestMeals = parseJson<{ starter?: string; mainCourse?: string; dessert?: string; specialRequests?: string }[]>(b.guestMeals, [])
    const host = b.user.name
    const keys = [memberKey(b.id)]
    people.push({
      key: memberKey(b.id),
      bookingId: b.id,
      name: host,
      isGuest: false,
      hostName: host,
      meals: { starter: memberMeals.starter || '', main: memberMeals.mainCourse || '', dessert: memberMeals.dessert || '' },
      dietary: [b.dietaryRequirements, memberMeals.specialRequests].filter(Boolean).join('; '),
    })
    guests.forEach((g, i) => {
      const meal = guestMeals[i] || {}
      keys.push(guestKey(b.id, i))
      people.push({
        key: guestKey(b.id, i),
        bookingId: b.id,
        name: (g.name || '').trim() || `Guest ${i + 1} of ${host}`,
        isGuest: true,
        hostName: host,
        meals: { starter: meal.starter || '', main: meal.mainCourse || '', dessert: meal.dessert || '' },
        dietary: meal.specialRequests || '',
      })
    })
    parties.push({ bookingId: b.id, keys })
  }
  return { people, parties }
}

function serialisePlan(
  plan: { tables: unknown; assignments: unknown; pinned: unknown; version: number; updatedAt: Date; updatedByName: string | null } | null,
  validKeys: Set<string>
) {
  if (!plan) return null
  const tables = parseJson<SeatingTable[]>(plan.tables, [])
  const assignments = sanitizeAssignments(tables, parseJson<Assignments>(plan.assignments, {}), validKeys)
  const pinned = parseJson<string[]>(plan.pinned, []).filter(k => assignments[k])
  return { tables, assignments, pinned, version: plan.version, updatedAt: plan.updatedAt.toISOString(), updatedByName: plan.updatedByName }
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await requireAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const { id: outingId } = await params

    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
      select: { id: true, name: true, date: true, time: true, venue: true, eventType: true, dressCode: true },
    })
    if (!outing) return NextResponse.json({ error: 'Outing not found' }, { status: 404 })

    const [{ people, parties }, plan] = await Promise.all([
      loadPeople(outingId),
      prisma.seatingPlan.findUnique({ where: { outingId } }),
    ])

    return NextResponse.json({
      outing: { ...outing, date: outing.date.toISOString() },
      people,
      parties,
      plan: serialisePlan(plan, new Set(people.map(p => p.key))),
    })
  } catch (error) {
    console.error('Error loading seating plan:', error)
    return NextResponse.json({ error: 'Failed to load seating plan' }, { status: 500 })
  }
}

const tableSchema = z.object({
  id: z.string().min(1).max(40),
  name: z.string().trim().min(1).max(40),
  shape: z.enum(['round', 'rect']),
  seats: z.number().int().min(MIN_SEATS).max(MAX_SEATS),
})

const saveSchema = z.object({
  version: z.number().int().min(0), // 0 = no plan saved yet
  tables: z.array(tableSchema).max(MAX_TABLES),
  assignments: z.record(z.string(), z.object({ tableId: z.string(), seat: z.number().int().min(0) })),
  pinned: z.array(z.string()).max(500),
})

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAdmin()
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const { id: outingId } = await params

    const parsed = saveSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid seating plan', details: parsed.error.flatten() }, { status: 400 })
    }
    const body = parsed.data

    const ids = body.tables.map(t => t.id)
    if (new Set(ids).size !== ids.length) {
      return NextResponse.json({ error: 'Each table needs a unique id' }, { status: 400 })
    }

    const outing = await prisma.outing.findUnique({ where: { id: outingId }, select: { id: true } })
    if (!outing) return NextResponse.json({ error: 'Outing not found' }, { status: 404 })

    const { people } = await loadPeople(outingId)
    const validKeys = new Set(people.map(p => p.key))
    const assignments = sanitizeAssignments(body.tables, body.assignments, validKeys)
    const pinned = Array.from(new Set(body.pinned)).filter(k => assignments[k])

    const existing = await prisma.seatingPlan.findUnique({ where: { outingId } })
    const currentVersion = existing?.version ?? 0
    if (body.version !== currentVersion) {
      return NextResponse.json(
        {
          error: `${existing?.updatedByName || 'Another admin'} changed this plan since you opened it`,
          plan: serialisePlan(existing, validKeys),
        },
        { status: 409 }
      )
    }

    const data = {
      tables: body.tables as unknown as Prisma.InputJsonValue,
      assignments: assignments as unknown as Prisma.InputJsonValue,
      pinned: pinned as unknown as Prisma.InputJsonValue,
      updatedByName: session.user.name || 'Admin',
    }
    // Conditional update on the version we checked, so two simultaneous saves cannot both win
    let saved
    if (existing) {
      const result = await prisma.seatingPlan.updateMany({
        where: { outingId, version: currentVersion },
        data: { ...data, version: { increment: 1 } },
      })
      if (result.count === 0) {
        const latest = await prisma.seatingPlan.findUnique({ where: { outingId } })
        return NextResponse.json(
          { error: `${latest?.updatedByName || 'Another admin'} changed this plan since you opened it`, plan: serialisePlan(latest, validKeys) },
          { status: 409 }
        )
      }
      saved = await prisma.seatingPlan.findUnique({ where: { outingId } })
    } else {
      saved = await prisma.seatingPlan.create({ data: { outingId, ...data } })
    }

    return NextResponse.json({ plan: serialisePlan(saved, validKeys) })
  } catch (error) {
    console.error('Error saving seating plan:', error)
    return NextResponse.json({ error: 'Failed to save seating plan' }, { status: 500 })
  }
}
