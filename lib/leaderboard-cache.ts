/**
 * In-memory cache for the member-facing live leaderboard, shared between the
 * leaderboard route (read/write) and the scorecard route (invalidation).
 * Protects the Neon free tier: 40 phones polling every 30s = 80 req/min →
 * with a 15s cache that is ~4 DB queries/min. Same-instance only on Vercel.
 */

const CACHE_TTL_MS = 15_000
const cache = new Map<string, { data: unknown; timestamp: number }>()

export function getCachedLeaderboard(outingId: string) {
  const entry = cache.get(outingId)
  if (entry && Date.now() - entry.timestamp < CACHE_TTL_MS) {
    return entry.data
  }
  return null
}

export function setCachedLeaderboard(outingId: string, data: unknown) {
  cache.set(outingId, { data, timestamp: Date.now() })
  // Prevent memory leak - clear stale entries older than 5 minutes
  cache.forEach((val, key) => {
    if (Date.now() - val.timestamp > 300_000) cache.delete(key)
  })
}

/** Bust the cache after a scorecard write (same Vercel instance only). */
export function invalidateLeaderboardCache(outingId: string) {
  cache.delete(outingId)
}
