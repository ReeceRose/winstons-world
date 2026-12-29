import { GARDEN_LISTINGS } from '../games/ranked.ts'
import { longDogRun } from '../long-dog-run/ranked.ts'
import type { RankedGame } from './replay.ts'

export interface Listing {
  game: RankedGame
  name: string
  /** How the second number on the board is written. */
  detail: (n: number) => string
}

/** Every game with a leaderboard. The server and the screens both work from this list. */
export const LISTINGS: Listing[] = [
  { game: longDogRun, name: 'Long Dog Run', detail: (n) => `${n} cm` },
  ...GARDEN_LISTINGS,
]

export const listing = (id: unknown) => LISTINGS.find((l) => l.game.id === id)
