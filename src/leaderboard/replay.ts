/**
 * Records a run as inputs, and plays it back to work out the score. Shared by
 * every ranked game, and run by both the browser and the server.
 */

/** Ranked rules always move on by exactly this much, whatever the screen's refresh rate. */
export const STEPS_PER_SECOND = 120
export const STEP = 1 / STEPS_PER_SECOND

/** A run in progress. */
export interface Play {
  /** Do what the player did. False if these numbers don't mean anything in this game. */
  input(values: number[]): boolean
  step(): void
  readonly over: boolean
  /** Higher scores are better. `detail` is the second number on the board, such as Winston's length. */
  result(): { score: number; detail: number }
}

/** What a game needs to have a leaderboard. No drawing, sound, storage or browser code. */
export interface RankedGame<P extends Play = Play> {
  /** Kept in the database, so it must never change. */
  id: string
  /**
   * Raise this whenever the rules change in a way that could alter a score. Runs
   * started under the old rules are then turned away, not replayed wrongly.
   */
  version: number
  /** Runs are ranked on this much play, and saved with the score they had by then. */
  maxSeconds: number
  /** Whether a run can start this way. What the number means is up to the game: a lesson, a level. */
  validSetup(setup: number): boolean
  start(seed: number, setup: number): P
}

/** The same seed gives the same numbers in every browser and in Node. */
export function seeded(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Steps since the previous input, then what the player did. Whole numbers only. */
export type Input = number[]

/** Plays a game in fixed steps and remembers every input. */
export class Recording<P extends Play = Play> {
  steps = 0
  readonly inputs: Input[] = []
  readonly play: P
  private last = 0
  private readonly most: number

  constructor(game: RankedGame, play: P) {
    this.play = play
    this.most = game.maxSeconds * STEPS_PER_SECOND
  }

  input(...values: number[]) {
    if (this.play.over || !this.play.input(values) || this.steps >= this.most) return
    this.inputs.push([this.steps - this.last, ...values])
    this.last = this.steps
  }

  step() {
    this.play.step()
    if (!this.play.over) this.steps++
  }

  /** The step the player has got to, if the game isn't over. The server stops its replay there. */
  get left() { return this.play.over ? undefined : this.steps }
}

export interface Outcome { score: number; detail: number; seconds: number }

/**
 * Plays a recorded run again. Returns undefined if it can't be a real one.
 * `left` is the step the player left at, for a run that wasn't played to its end.
 */
export function replay(game: RankedGame, seed: number, setup: number, inputs: Input[], left = Infinity): Outcome | undefined {
  const play = game.start(seed, setup), most = game.maxSeconds * STEPS_PER_SECOND
  let steps = 0, next = 0, due = inputs[0]?.[0]
  while (!play.over && steps < most) {
    // Before stopping, because the last inputs can land on the step he left at.
    while (due === steps && next < inputs.length) {
      if (!play.input(inputs[next].slice(1))) return
      if (++next < inputs.length) due += inputs[next][0]
    }
    if (steps >= left) break
    play.step()
    steps++
  }
  // Nobody can press anything after the run has ended.
  if (next < inputs.length) return
  return { ...play.result(), seconds: steps / STEPS_PER_SECOND }
}
