import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query'] : ['error'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma

/**
 * Retry a database operation up to `maxRetries` times with delay between attempts.
 * Handles transient Neon connection failures (cold starts, pooler blips).
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 2,
  delayMs = 1000
): Promise<T> {
  let lastError: unknown
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn()
    } catch (error: unknown) {
      lastError = error
      const isConnectionError =
        error instanceof Error &&
        (error.message.includes("Can't reach database server") ||
         error.message.includes('Connection refused') ||
         error.message.includes('Connection timed out') ||
         error.name === 'PrismaClientInitializationError')
      if (!isConnectionError || attempt === maxRetries) throw error
      await new Promise(r => setTimeout(r, delayMs * (attempt + 1)))
    }
  }
  throw lastError
}

// Upsert hole scores in parallel — avoids delete+recreate pattern
// which causes lock contention and brief windows of missing data
export async function upsertHoleScores(
  tx: Parameters<Parameters<PrismaClient['$transaction']>[0]>[0],
  scoreId: string,
  holes: Array<{
    holeNumber: number
    par: number
    strokeIndex: number
    grossScore: number | null
    strokesReceived: number
    netScore: number | null
    points: number | null
  }>
) {
  await Promise.all(
    holes.map(hole =>
      tx.holeScore.upsert({
        where: {
          scoreId_holeNumber: { scoreId, holeNumber: hole.holeNumber }
        },
        update: {
          par: hole.par,
          strokeIndex: hole.strokeIndex,
          grossScore: hole.grossScore,
          strokesReceived: hole.strokesReceived,
          netScore: hole.netScore,
          points: hole.points,
        },
        create: {
          scoreId,
          ...hole,
        },
      })
    )
  )
}