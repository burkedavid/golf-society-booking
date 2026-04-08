import { prisma } from './db'

/**
 * Get all active (non-expired) cuts for a user
 */
export async function getActiveCuts(userId: string) {
  const now = new Date()
  return prisma.handicapCut.findMany({
    where: {
      userId,
      expiresAt: { gt: now }
    },
    orderBy: { expiresAt: 'asc' },
    include: { outing: { select: { id: true, name: true, date: true } } }
  })
}

/**
 * Get all cuts for a user (including expired) - for admin view
 */
export async function getAllCuts(userId: string) {
  return prisma.handicapCut.findMany({
    where: { userId },
    orderBy: { appliedAt: 'desc' },
    include: { outing: { select: { id: true, name: true, date: true } } }
  })
}

/**
 * Get total effective cut for a user (sum of active cuts)
 */
export async function getEffectiveCut(userId: string): Promise<number> {
  const activeCuts = await getActiveCuts(userId)
  return activeCuts.reduce((sum, cut) => sum + cut.amount, 0)
}

/**
 * Apply a new cut to a user (1 stroke per win by default)
 * appliedAt/expiresAt can be overridden for retrospective cuts
 */
export async function applyCut(params: {
  userId: string
  reason: string
  outingId?: string
  amount?: number // defaults to 1
  appliedAt?: Date // defaults to now
  expiresAt?: Date // defaults to appliedAt + 1 year
}): Promise<{ id: string; amount: number; appliedAt: Date; expiresAt: Date }> {
  const appliedAt = params.appliedAt ?? new Date()
  const expiresAt = params.expiresAt ?? (() => {
    const d = new Date(appliedAt)
    d.setFullYear(d.getFullYear() + 1)
    return d
  })()

  const cut = await prisma.handicapCut.create({
    data: {
      userId: params.userId,
      amount: params.amount ?? 1,
      reason: params.reason,
      outingId: params.outingId,
      appliedAt,
      expiresAt
    }
  })

  return {
    id: cut.id,
    amount: cut.amount,
    appliedAt: cut.appliedAt,
    expiresAt: cut.expiresAt
  }
}

/**
 * Update an existing cut (admin only)
 */
export async function updateCut(cutId: string, params: {
  amount?: number
  reason?: string
  expiresAt?: Date
}): Promise<{ id: string; amount: number; expiresAt: Date }> {
  const cut = await prisma.handicapCut.update({
    where: { id: cutId },
    data: {
      ...(params.amount !== undefined ? { amount: params.amount } : {}),
      ...(params.reason !== undefined ? { reason: params.reason } : {}),
      ...(params.expiresAt !== undefined ? { expiresAt: params.expiresAt } : {}),
    }
  })

  return {
    id: cut.id,
    amount: cut.amount,
    expiresAt: cut.expiresAt
  }
}

/**
 * Remove/cancel a specific cut (admin only)
 */
export async function removeCut(cutId: string) {
  return prisma.handicapCut.delete({
    where: { id: cutId }
  })
}

/**
 * Check if a cut was already applied for a specific outing
 */
export async function hasCutForOuting(userId: string, outingId: string): Promise<boolean> {
  const existing = await prisma.handicapCut.findFirst({
    where: {
      userId,
      outingId
    }
  })
  return !!existing
}

/**
 * Get days until a cut expires
 */
export function getDaysUntilExpiry(expiresAt: Date): number {
  const now = new Date()
  const diff = expiresAt.getTime() - now.getTime()
  return Math.ceil(diff / (1000 * 60 * 60 * 24))
}

/**
 * Check if a cut is expired
 */
export function isCutExpired(expiresAt: Date): boolean {
  return new Date() > expiresAt
}
