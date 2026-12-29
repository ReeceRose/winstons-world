import { seeded, STEP, type Play, type RankedGame } from '../leaderboard/replay.ts'
import { CUP } from './ball.ts'
import { RULES, type GameId } from './list.ts'
import { plural, type GameEvent, type Rules, type Touch } from './rules.ts'

type Made = { [K in GameId]: InstanceType<(typeof RULES)[K]> }
interface Setup<K extends GameId> {
  /** Kept in the database, so it must never change. */
  id: string
  name: string
  /** Raise this when a change could alter a score. */
  version: number
  /** Which part of a touch the rules read. Only that part is recorded. */
  touch: 'ground' | 'screen' | 'none'
  minutes: number
  /** The second number on the board. */
  detail: (r: Made[K]) => number
  show: (n: number) => string
}

/** Every garden game's place on the leaderboard. */
const GAMES: { [K in GameId]: Setup<K> } = {
  snake: { id: 'sausage-snake', name: 'Sausage Snake', version: 1, touch: 'screen', minutes: 10, detail: (r) => r.cm, show: (n) => `${n} cm` },
  park: { id: 'long-dog-park', name: 'Long Dog Park', version: 1, touch: 'screen', minutes: 10, detail: (r) => r.cm, show: (n) => `${n} cm` },
  badger: { id: 'badger-patrol', name: 'Badger Patrol', version: 1, touch: 'ground', minutes: 10, detail: (r) => r.booped, show: (n) => `${n} boops` },
  // Ranked on the cup run, which is all twelve levels in a row.
  ball: { id: 'big-ball', name: 'Big Ball Cup', version: 1, touch: 'ground', minutes: 10, detail: (r) => Math.round(r.total), show: (n) => `${n} s` },
  fetch: { id: 'fetch', name: 'Fetch!', version: 2, touch: 'screen', minutes: 10, detail: (r) => r.longest, show: (n) => `${n} m` },
  leaf: { id: 'leaf-pile-leap', name: 'Leaf Pile Leap', version: 1, touch: 'none', minutes: 15, detail: (r) => r.leaps, show: (n) => `${n} leaps` },
  pool: { id: 'paddling-pool', name: 'Paddling Pool', version: 1, touch: 'none', minutes: 5, detail: (r) => r.perfect, show: (n) => `${n} perfect` },
  bath: { id: 'bath-escape', name: 'Bath Escape', version: 1, touch: 'ground', minutes: 15, detail: (r) => r.room, show: (n) => `${n} rooms` },
  beach: { id: 'beach-day', name: 'Beach Day', version: 1, touch: 'ground', minutes: 10, detail: (r) => r.finds.length, show: (n) => `${n} finds` },
  surf: { id: 'surf-sausage', name: 'Surf Sausage', version: 1, touch: 'screen', minutes: 10, detail: (r) => Math.floor(r.z), show: (n) => `${n} m` },
  // Only a game alone is ranked. Any other level is that many players taking turns.
  bowl: { id: 'sausage-bowling', name: 'Sausage Bowling', version: 1, touch: 'screen', minutes: 15, detail: (r) => r.strikes, show: (n) => plural(n, 'strike') },
  // The same goes for tennis.
  tennis: { id: 'garden-tennis', name: 'Garden Tennis', version: 1, touch: 'screen', minutes: 10, detail: (r) => r.sides[0].longest, show: (n) => `${n} in a row` },
  drop: { id: 'drop-it', name: 'Drop It!', version: 1, touch: 'ground', minutes: 10, detail: (r) => r.balls, show: (n) => plural(n, 'ball') },
  walk: { id: 'walkies', name: 'Walkies!', version: 1, touch: 'none', minutes: 15, detail: (r) => r.metres, show: (n) => `${n} m` },
  climb: { id: 'summit-sausage', name: 'Summit Sausage', version: 1, touch: 'ground', minutes: 10, detail: (r) => r.metres, show: (n) => `${n} m` },
}

/** What each recorded input does. The numbers after it are whole, and small to keep recordings short. */
const PRESS = 0, DRAG = 1, RELEASE = 2, LET_GO = 3, AXIS = 4, ACT = 5
/** Steps for each metre on the ground, and across half the screen. */
const GRAIN = { ground: 50, screen: 250, none: 0 }
const REACH = { ground: 5000, screen: 500, none: 0 }
export type Input = number[]

/** Joins a garden game's rules to the leaderboard. */
export class GardenRun<K extends GameId = GameId> implements Play {
  readonly rules: Made[K]
  readonly id: K
  constructor(id: K, seed: number, level: number, emit?: (e: GameEvent) => void) {
    this.id = id
    this.rules = new RULES[id]({ random: seeded(seed), level, emit }) as Made[K]
  }

  private point(a: number, b: number): Touch {
    const kind = GAMES[this.id].touch, k = GRAIN[kind]
    if (kind === 'ground') return { x: a / k, z: b / k, sx: 0, sy: 0 }
    return kind === 'screen' ? { x: 0, z: 0, sx: a / k, sy: b / k } : { x: 0, z: 0, sx: 0, sy: 0 }
  }
  input([kind, a, b, ...rest]: number[]) {
    const r: Rules = this.rules, far = REACH[GAMES[this.id].touch]
    if (rest.length) return false
    if (kind === PRESS || kind === DRAG || kind === RELEASE) {
      if (a === undefined || b === undefined || Math.abs(a) > far || Math.abs(b) > far) return false
      const p = this.point(a, b)
      if (kind === PRESS) r.press(p); else if (kind === DRAG) r.drag(p); else r.release(p)
    } else if (kind === LET_GO && a === undefined) r.release()
    else if (kind === AXIS && Math.abs(a) <= 1 && Math.abs(b) <= 1) { const k = a && b ? Math.SQRT1_2 : 1; r.axis = { x: a * k, z: b * k } }
    else if (kind === ACT && (a === 0 || a === 1) && b === undefined) r.act(a === 1)
    else return false
    return true
  }
  step() { this.rules.update(STEP) }
  get over() { return this.rules.over }
  result() { return { score: Math.floor(this.rules.score), detail: GAMES[this.id].detail(this.rules) } }
}

/** Turns what the player does into inputs. */
export const inputs = {
  touch(id: GameId, kind: 'press' | 'drag' | 'release', p: Touch): Input {
    const what = GAMES[id].touch, k = GRAIN[what], fit = (v: number) => Math.max(-REACH[what], Math.min(REACH[what], Math.round(v * k))) || 0
    const [a, b] = what === 'ground' ? [p.x, p.z] : [p.sx, p.sy]
    return [{ press: PRESS, drag: DRAG, release: RELEASE }[kind], fit(a), fit(b)]
  },
  letGo: (): Input => [LET_GO],
  axis: (x: number, z: number): Input => [AXIS, x, z],
  act: (down: boolean): Input => [ACT, down ? 1 : 0],
}

const ids = Object.keys(GAMES) as GameId[]
const make = (id: GameId): RankedGame<GardenRun> => ({
  id: GAMES[id].id,
  version: GAMES[id].version,
  maxSeconds: GAMES[id].minutes * 60,
  validSetup: (setup) => setup === 0,
  start: (seed) => new GardenRun(id, seed, startLevel(id)),
})
/** The level a ranked game starts at. */
export const startLevel = (id: GameId) => (id === 'ball' ? CUP : 0)
export const RANKED = Object.fromEntries(ids.map((id) => [id, make(id)])) as Record<GameId, RankedGame<GardenRun>>
export const GARDEN_LISTINGS = ids.map((id) => ({ game: RANKED[id], name: GAMES[id].name, detail: GAMES[id].show }))
