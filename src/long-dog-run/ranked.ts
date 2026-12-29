import { seeded, STEP, type Play, type RankedGame } from '../leaderboard/replay.ts'
import { Sim, type SimOptions } from './sim.ts'

export const MOVES = ['left', 'right', 'jump', 'dive'] as const
export type Move = (typeof MOVES)[number]

/** Joins the rules to the leaderboard. Each input is one number: which move it was. */
export class DogRun implements Play {
  readonly sim: Sim
  constructor(seed: number, options: Omit<SimOptions, 'random'>) {
    this.sim = new Sim({ ...options, random: seeded(seed) })
    // Enough to pay for one crash on the first street.
    this.sim.sausages = 2
  }

  input([move, ...rest]: number[]) {
    if (rest.length || !(move in MOVES)) return false
    const { sim } = this, name = MOVES[move]
    if (name === 'left') sim.move(-1)
    else if (name === 'right') sim.move(1)
    else if (name === 'jump') sim.jump()
    else sim.dive()
    return true
  }
  step() { this.sim.update(STEP) }
  get over() { return this.sim.over }
  result() { return { score: Math.floor(this.sim.score), detail: this.sim.lengthCm(this.sim.longest) } }
}

export const longDogRun: RankedGame<DogRun> = {
  id: 'long-dog-run',
  version: 2,
  maxSeconds: 20 * 60,
  /** 1 plays the first-run lesson, 0 doesn't. */
  validSetup: (setup) => setup === 0 || setup === 1,
  start: (seed, setup) => new DogRun(seed, { lesson: setup === 1 }),
}
