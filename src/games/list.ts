import { BadgerRules } from './badger.ts'
import { BallRules } from './ball.ts'
import { BathRules } from './bath.ts'
import { BeachRules } from './beach.ts'
import { BowlRules } from './bowl.ts'
import { ClimbRules } from './climb.ts'
import { DropRules } from './drop.ts'
import { FetchRules } from './fetch.ts'
import { LeafRules } from './leaf.ts'
import { ParkRules } from './park.ts'
import { PoolRules } from './pool.ts'
import { SnakeRules } from './snake.ts'
import { SurfRules } from './surf.ts'
import { TennisRules } from './tennis.ts'
import { WalkRules } from './walk.ts'

/** The rules for each game in the garden. */
export const RULES = {
  ball: BallRules, beach: BeachRules, fetch: FetchRules, snake: SnakeRules, badger: BadgerRules,
  leaf: LeafRules, pool: PoolRules, surf: SurfRules, bath: BathRules, park: ParkRules, bowl: BowlRules,
  tennis: TennisRules, drop: DropRules, walk: WalkRules, climb: ClimbRules,
}
export type GameId = keyof typeof RULES
