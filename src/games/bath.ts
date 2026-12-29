import { atan2, cos, hypot, sin } from '../leaderboard/exact.ts'
import { clamp, plural, Rules, type Ending, type Hud, type RuleOptions, type Spot } from './rules.ts'
import { steer, Walker } from './walker.ts'

export const TILE = 1.15, W = 7, H = 11
/**
 * # wall, T table to hide under, S sofa (solid), o treat, W Winston, D back door.
 * Digits are the ends of each human's walk: 1 to 1, 2 to 2 and so on.
 */
export const ROOMS = [
  [
    '...D...', '.......', '.TT.TT.', '.TT.TT.', '...o...', '1.....1', '.......', '..TTT..', '..TTT..', '.......', '...W...',
  ], [
    'D......', '....SS.', '2.....2', '..TT...', '..TT.o.', '.......', 'SS...TT', '1....TT', '....1..', '.TT....', '.TT..W.',
  ], [
    '..#...D', '..#.TT.', 'o.#.TT.', '..#1...', '.......', '.TT....', '.TT1#..', '....#.o', '2.2.#TT', '.TT..TT', '.TTW...',
  ], [
    '...D...', '1.....1', '.TT.TT.', '.TT.TT.', '.......', '2.....2', 'TT.o.TT', 'TT...TT', '.......', '.SS.TT.', 'W...TT.',
  ], [
    'D..#..o', '...#...', 'TT...TT', 'TT1..TT', '.......', '.##.##.', '..1....', 'TT...TT', 'TT2.2TT', '.......', 'o..W...',
  ], [
    'o..D..o', '1.....1', '.TT.TT.', '.TT.TT.', '3.....3', '.......', '#.TTT.#', '..TTT..', '2.....2', '.TT.TT.', '.TTWTT.',
  ],
]
export const middle = (c: number, r: number): Spot => ({ x: (c - (W - 1) / 2) * TILE, z: (r - (H - 1) / 2) * TILE })
export interface Human extends Spot { a: Spot; b: Spot; heading: number; to: 'a' | 'b'; pause: number; walked: number; look: number }
export const SIGHT = 3.5, ANGLE = 0.5

/** Sneak out of the house before bath time. Hiding only counts if all of him fits. */
export class BathRules extends Rules {
  dog = new Walker(0, 0)
  humans: Human[] = []
  goodies: Spot[] = []
  door: Spot = { x: 0, z: 0 }
  grid: string[] = []
  room = 0
  lives = 3
  /** 0 to 1. At 1 he has been spotted. */
  alarm = 0
  seen = false
  hidden = false
  caught = 0
  /** Changes when the room does, so a renderer knows to rebuild it. */
  build = 0

  constructor(o: RuleOptions = {}) {
    super(o)
    this.enter()
    this.say('Sneak to the back door. Hide under tables', true)
  }

  private enter() {
    this.grid = ROOMS[this.room % ROOMS.length]
    this.build++
    this.alarm = this.caught = 0
    const ends = new Map<string, Spot[]>()
    this.goodies = []
    this.grid.forEach((row, r) => [...row].forEach((ch, c) => {
      const p = middle(c, r)
      if (ch === 'W') this.dog = new Walker(p.x, p.z, Math.PI / 2, 1.55)
      if (ch === 'D') this.door = p
      if (ch === 'o') this.goodies.push(p)
      if (ch >= '1' && ch <= '9') ends.set(ch, [...(ends.get(ch) ?? []), p])
    }))
    this.humans = [...ends.values()].map(([a, b], i) => ({ ...a, a, b, heading: atan2(-(b.x - a.x), -(b.z - a.z)), to: 'b', pause: i * 0.7, walked: 0, look: i }))
  }

  tile(x: number, z: number) {
    const c = Math.round(x / TILE + (W - 1) / 2), r = Math.round(z / TILE + (H - 1) / 2)
    return this.grid[r]?.[c] ?? '#'
  }
  private solid(x: number, z: number) { const t = this.tile(x, z); return t === '#' || t === 'S' }

  sees(h: Human, p: Spot) {
    const dx = p.x - h.x, dz = p.z - h.z, d = hypot(dx, dz)
    if (d > SIGHT) return false
    let gap = atan2(-dx, -dz) - h.heading
    gap = atan2(sin(gap), cos(gap))
    if (d > 0.6 && Math.abs(gap) > ANGLE) return false
    if (this.tile(p.x, p.z) === 'T') return false
    for (let s = 0.3; s < d; s += 0.3) if (this.solid(h.x + (dx / d) * s, h.z + (dz / d) * s)) return false
    return true
  }

  /** Moves the humans along. Separate so a test can look ahead. */
  walk(dt: number) {
    const pace = 1.25 + Math.min(1.1, this.room * 0.09)
    for (const h of this.humans) {
      const goal = h[h.to], dx = goal.x - h.x, dz = goal.z - h.z, d = hypot(dx, dz)
      let gap = atan2(-dx, -dz) - h.heading
      gap = atan2(sin(gap), cos(gap))
      if (h.pause > 0) { h.pause -= dt; continue }
      if (d < 0.06) { h.to = h.to === 'a' ? 'b' : 'a'; h.pause = 0.9; continue }
      if (Math.abs(gap) > 0.05) { h.heading += clamp(gap, -3 * dt, 3 * dt); continue }
      const s = Math.min(d, pace * dt)
      h.x += (dx / d) * s; h.z += (dz / d) * s; h.walked += s
    }
  }

  protected step(dt: number) {
    const { dog } = this
    if (this.over) return
    if (this.caught > 0) {
      // In the tub, looking unimpressed.
      if ((this.caught -= dt) <= 0) { if (this.lives) this.enter(); else this.end() }
      return
    }
    this.walk(dt)
    dog.move(dt, steer(dog, this.finger, this.axis), 3.7, 7.5)
    const R = 0.34, edgeX = (W / 2) * TILE - R, edgeZ = (H / 2) * TILE - R
    dog.shift(clamp(dog.x, -edgeX, edgeX) - dog.x, clamp(dog.z, -edgeZ, edgeZ) - dog.z)
    this.grid.forEach((row, r) => [...row].forEach((ch, c) => {
      if (ch !== '#' && ch !== 'S') return
      const p = middle(c, r), nx = clamp(dog.x, p.x - TILE / 2, p.x + TILE / 2), nz = clamp(dog.z, p.z - TILE / 2, p.z + TILE / 2)
      dog.avoid({ x: nx, z: nz }, R)
    }))
    this.goodies = this.goodies.filter((g) => {
      if (hypot(g.x - dog.x, g.z - dog.z) > 0.7) return true
      this.score += 25; this.treats += 2; this.sound('treat'); this.burst(g.x, 0.4, g.z, '#ffe08a')
      return false
    })

    const parts = [0, 0.5, 1].map((k) => dog.body(k * dog.len))
    this.hidden = parts.every((p) => this.tile(p.x, p.z) === 'T')
    const count = Math.max(0, ...this.humans.map((h) => parts.filter((p) => this.sees(h, p)).length))
    if (count && !this.seen && this.alarm < 0.1) this.sound('squeak')
    this.seen = count > 0
    this.alarm = clamp(this.alarm + dt * (count ? 0.9 + count * 0.45 : -0.55), 0, 1)
    if (this.alarm >= 1) {
      this.lives--; this.caught = 2.2
      this.say(this.lives ? 'BATH TIME!' : 'Very clean dog'); this.sound('splash'); this.buzz()
      return
    }
    if (hypot(this.door.x - dog.x, this.door.z - dog.z) < 0.75) {
      const quick = this.room + 1
      this.room++
      this.score += 100 + quick * 10; this.treats += 3
      this.say('Escaped!'); this.sound('zoom')
      this.finger = undefined
      this.enter()
    }
  }

  hud(): Hud { return [[String(this.score), 'score'], [this.caught > 0 ? 'Bath!' : this.alarm > 0.02 ? `${Math.round(this.alarm * 100)}%` : this.hidden ? 'Hidden' : 'Safe', 'spotted'], ['♥'.repeat(this.lives) || '0', 'tries left']] }
  ending(): Ending { return { title: 'Squeaky clean', big: String(this.score), detail: `Escaped ${plural(this.room, 'room')}. He is not impressed.` } }
}
