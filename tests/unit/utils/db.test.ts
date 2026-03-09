import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock PrismaClient before importing db module
vi.mock('@prisma/client', () => ({
  PrismaClient: vi.fn().mockImplementation(() => ({
    // Minimal mock - actual prisma instance
  })),
}))

import { upsertHoleScores } from '@/lib/db'

describe('upsertHoleScores', () => {
  let mockTx: { holeScore: { upsert: ReturnType<typeof vi.fn> } }

  beforeEach(() => {
    mockTx = {
      holeScore: {
        upsert: vi.fn().mockResolvedValue({}),
      },
    }
  })

  it('calls upsert for each hole in parallel', async () => {
    const holes = [
      { holeNumber: 1, par: 4, strokeIndex: 7, grossScore: 5, strokesReceived: 1, netScore: 4, points: 2 },
      { holeNumber: 2, par: 3, strokeIndex: 3, grossScore: 4, strokesReceived: 1, netScore: 3, points: 2 },
      { holeNumber: 3, par: 5, strokeIndex: 15, grossScore: 6, strokesReceived: 0, netScore: 6, points: 1 },
    ]

    await upsertHoleScores(mockTx as any, 'score-123', holes)

    expect(mockTx.holeScore.upsert).toHaveBeenCalledTimes(3)
  })

  it('uses composite key scoreId_holeNumber for where clause', async () => {
    const holes = [
      { holeNumber: 5, par: 4, strokeIndex: 1, grossScore: 4, strokesReceived: 2, netScore: 2, points: 4 },
    ]

    await upsertHoleScores(mockTx as any, 'score-456', holes)

    expect(mockTx.holeScore.upsert).toHaveBeenCalledWith({
      where: {
        scoreId_holeNumber: { scoreId: 'score-456', holeNumber: 5 },
      },
      update: {
        par: 4,
        strokeIndex: 1,
        grossScore: 4,
        strokesReceived: 2,
        netScore: 2,
        points: 4,
      },
      create: {
        scoreId: 'score-456',
        holeNumber: 5,
        par: 4,
        strokeIndex: 1,
        grossScore: 4,
        strokesReceived: 2,
        netScore: 2,
        points: 4,
      },
    })
  })

  it('handles null grossScore and netScore (blob)', async () => {
    const holes = [
      { holeNumber: 1, par: 4, strokeIndex: 7, grossScore: null, strokesReceived: 1, netScore: null, points: 0 },
    ]

    await upsertHoleScores(mockTx as any, 'score-789', holes)

    const call = mockTx.holeScore.upsert.mock.calls[0][0]
    expect(call.update.grossScore).toBeNull()
    expect(call.update.netScore).toBeNull()
    expect(call.update.points).toBe(0)
    expect(call.create.grossScore).toBeNull()
    expect(call.create.netScore).toBeNull()
  })

  it('handles null points', async () => {
    const holes = [
      { holeNumber: 1, par: 4, strokeIndex: 7, grossScore: 5, strokesReceived: 1, netScore: 4, points: null },
    ]

    await upsertHoleScores(mockTx as any, 'score-abc', holes)

    const call = mockTx.holeScore.upsert.mock.calls[0][0]
    expect(call.update.points).toBeNull()
  })

  it('handles empty holes array', async () => {
    await upsertHoleScores(mockTx as any, 'score-empty', [])

    expect(mockTx.holeScore.upsert).not.toHaveBeenCalled()
  })

  it('processes all 18 holes', async () => {
    const holes = Array.from({ length: 18 }, (_, i) => ({
      holeNumber: i + 1,
      par: 4,
      strokeIndex: i + 1,
      grossScore: 5,
      strokesReceived: 1,
      netScore: 4,
      points: 2,
    }))

    await upsertHoleScores(mockTx as any, 'score-full', holes)

    expect(mockTx.holeScore.upsert).toHaveBeenCalledTimes(18)
  })

  it('rejects when any upsert fails', async () => {
    mockTx.holeScore.upsert
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(new Error('Unique constraint violation'))

    const holes = [
      { holeNumber: 1, par: 4, strokeIndex: 7, grossScore: 5, strokesReceived: 1, netScore: 4, points: 2 },
      { holeNumber: 2, par: 3, strokeIndex: 3, grossScore: 4, strokesReceived: 1, netScore: 3, points: 2 },
    ]

    await expect(upsertHoleScores(mockTx as any, 'score-fail', holes)).rejects.toThrow(
      'Unique constraint violation'
    )
  })
})
