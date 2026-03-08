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