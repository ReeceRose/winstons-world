import type { GameId } from '../list'
import type { Rules } from '../rules'
import { BadgerStage } from './badger'
import { BallStage } from './ball'
import { BathStage } from './bath'
import { BeachStage } from './beach'
import { BowlStage } from './bowl'
import { DropStage } from './drop'
import { FetchStage } from './fetch'
import { LeafStage } from './leaf'
import { ParkStage } from './park'
import { PoolStage } from './pool'
import { SnakeStage } from './snake'
import type { Stage, StageOptions } from './stage'
import { SurfStage } from './surf'
import { TennisStage } from './tennis'

export const STAGES = { ball: BallStage, beach: BeachStage, fetch: FetchStage, snake: SnakeStage, badger: BadgerStage, leaf: LeafStage, pool: PoolStage, surf: SurfStage, bath: BathStage, park: ParkStage, bowl: BowlStage, tennis: TennisStage, drop: DropStage }
export const createStage = (id: GameId, o: StageOptions<Rules>) => new (STAGES[id] as unknown as new (o: StageOptions<Rules>) => Stage<Rules>)(o)
