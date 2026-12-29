import type { GameId } from './list.ts'

/**
 * Treats paid for each one a game counts. Some games hand out far more than others, so these bring them all
 * close to Long Dog Run, at about 250 a minute for someone who plays well. Set with the bots in scripts/bots.ts.
 */
export const PAY: Record<GameId, number> = {
  ball: 15, beach: 5, fetch: 7, snake: 10, badger: 12, leaf: 5, pool: 20, surf: 3, bath: 15, park: 15, bowl: 20, tennis: 7, drop: 27, walk: 26, climb: 9,
}
