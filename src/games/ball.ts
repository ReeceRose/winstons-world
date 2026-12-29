import { exp, hypot } from '../leaderboard/exact.ts'
import { clamp, Rules, type Ending, type Hud, type RuleOptions, type Spot } from './rules.ts'
import { steer, Walker } from './walker.ts'

export const PITCH = { x: 4.2, z: 6.8 }
export const GOAL = 1.55
/** Asks for a cup run instead of a single level. */
export const CUP = -1
export const BALL = 0.58

export type ObstacleKind = 'pot' | 'gnome' | 'cat' | 'bush'
export interface Obstacle extends Spot { kind: ObstacleKind; r: number; /** Counts down after a bump. */ jolt: number }
interface Level { ball: Spot; things: [ObstacleKind, number, number][]; sausages?: Spot[]; mud?: (Spot & { r: number })[]; par: number }

const SIZE: Record<ObstacleKind, number> = { pot: 0.42, gnome: 0.34, cat: 0.55, bush: 0.75 }
const at = (x: number, z: number): Spot => ({ x, z })

export const LEVELS: Level[] = [
  { ball: at(0, 1), things: [], par: 7 },
  { ball: at(1.5, 1.5), things: [['pot', -1.6, -1], ['pot', 3, -3]], par: 8 },
  { ball: at(-1.5, 2), things: [['gnome', 0, -3.2], ['pot', -2.8, -1.5]], sausages: [at(2.5, 1)], par: 10 },
  { ball: at(0, 2), things: [['cat', 0, -1.5]], sausages: [at(-3, 0)], par: 11 },
  { ball: at(2, 2.5), things: [['bush', 1.6, -1], ['bush', 3.1, -1], ['pot', -2.6, -3.5]], par: 12 },
  { ball: at(0, 2), things: [['pot', -1.4, -4.6], ['pot', 1.4, -4.6], ['gnome', 0, -1]], sausages: [at(3, 3), at(-3, -2)], par: 13 },
  { ball: at(-2, 3), things: [['bush', -3.2, 0], ['bush', -1.7, 0], ['cat', 2.2, -2.4]], mud: [{ x: 1.6, z: 0.6, r: 1.1 }], par: 14 },
  { ball: at(0, 0), things: [['gnome', -1.6, -2.5], ['gnome', 0, -4], ['gnome', 1.6, -2.5]], sausages: [at(0, 4)], par: 13 },
  { ball: at(2.5, 3), things: [['bush', 0, 0.4], ['cat', -2.4, -2], ['cat', 2.4, -2]], sausages: [at(-3, 3)], par: 15 },
  { ball: at(0, 3), things: [['bush', -3.3, 0.5], ['bush', 3.3, 0.5], ['pot', 0, 0], ['pot', -1.8, -3], ['pot', 1.8, -3]], mud: [{ x: 0, z: -3, r: 1 }], par: 16 },
  { ball: at(-2.6, 3), things: [['bush', -3, 0], ['bush', -1.5, 0], ['bush', 1.9, -2.8], ['bush', 3.4, -2.8], ['gnome', -1.2, -4.8]], sausages: [at(2.8, 2)], par: 18 },
  { ball: at(0, 3.2), things: [['cat', -1.7, 0], ['cat', 1.7, 0], ['cat', 0, -3.6], ['pot', -3.4, -3], ['pot', 3.4, -3]], sausages: [at(-3.4, 2.4), at(3.4, 2.4)], par: 18 },
]

/** Nose a ball much bigger than your head into the goal. */
export class BallRules extends Rules {
  dog = new Walker(0, 5.4)
  ball = { x: 0, z: 0, vx: 0, vz: 0, h: 0 }
  things: Obstacle[] = []
  sausages: Spot[] = []
  mud: (Spot & { r: number })[] = []
  par = 0
  /** All twelve levels in a row, for points. */
  cup: boolean
  /** Seconds played in a cup run, and until the next level. */
  total = 0
  private pause = 0
  stars = 0
  clock = 0
  private quiet = 0

  constructor(o: RuleOptions = {}) {
    super(o)
    this.cup = this.level === CUP
    this.load(this.cup ? 0 : this.level % LEVELS.length)
    if (this.cup) this.say('Twelve goals. Be quick!', true)
  }

  private load(level: number) {
    this.level = level
    this.clock = this.stars = 0
    this.dog = new Walker(0, 5.4)
    const l = LEVELS[level]
    this.ball = { ...l.ball, vx: 0, vz: 0, h: 0 }
    this.things = l.things.map(([kind, x, z]) => ({ kind, x, z, r: SIZE[kind], jolt: 0 }))
    this.sausages = (l.sausages ?? []).map((s) => ({ ...s }))
    this.mud = l.mud ?? []
    this.par = l.par
  }

  starsAt(t: number) { return t <= this.par ? 3 : t <= this.par * 2 ? 2 : 1 }

  protected step(dt: number) {
    const { dog, ball } = this
    this.quiet -= dt
    if (this.pause > 0 && (this.pause -= dt) <= 0) return this.load(this.level + 1)
    const done = this.over || this.pause > 0
    if (!done) { this.clock += dt; this.total += dt }
    dog.move(dt, done ? { x: 0, z: 0 } : steer(dog, this.finger, this.axis), 4.7, 6.2 - (dog.len - 1.7) * 1.1)
    dog.shift(clamp(dog.x, -PITCH.x, PITCH.x) - dog.x, clamp(dog.z, -PITCH.z, PITCH.z) - dog.z)
    for (const o of this.things) { o.jolt = Math.max(0, o.jolt - dt); dog.avoid(o, o.r + 0.3) }
    this.sausages = this.sausages.filter((s) => {
      if (hypot(s.x - dog.x, s.z - dog.z) > 0.75) return true
      dog.len += 0.5; this.treats++
      this.sound('munch'); this.say('Longer! Harder hits'); this.burst(s.x, 0.5, s.z, '#ffd98a')
      return false
    })

    // Small steps, so a hard shot never passes through anything.
    const steps = Math.ceil((hypot(ball.vx, ball.vz) * dt) / 0.12) || 1
    for (let i = 0; i < steps; i++) this.roll(dt / steps)

    if (!done && ball.z < -PITCH.z - 0.35) {
      this.stars = this.starsAt(this.clock)
      const points = Math.round(clamp((100 * this.par) / this.clock, 10, 300))
      this.score = this.cup ? this.score + points : this.stars
      this.treats += this.stars * (this.cup ? 1 : 3)
      this.say(this.cup ? `GOAL! +${points}` : 'GOAL!'); this.sound('bark'); this.buzz()
      for (const c of ['#ffd34d', '#1c94a6', '#e8536f']) this.burst(ball.x, 1, ball.z, c, 12)
      if (this.cup && this.level < LEVELS.length - 1) { this.pause = 1.1; this.sound('zoom') } else this.end('zoom')
    }
  }

  private roll(dt: number) {
    const { ball, dog } = this
    ball.x += ball.vx * dt; ball.z += ball.vz * dt
    const muddy = this.mud.some((m) => hypot(m.x - ball.x, m.z - ball.z) < m.r)
    const slow = exp(-dt * (muddy ? 3.4 : 0.95))
    ball.vx *= slow; ball.vz *= slow

    // His nose hits hardest. The rest of him is just in the way.
    const power = 1.3 + (dog.len - 1.7) * 0.28
    for (let b = -0.5; b < dog.len; b += 0.35) {
      const p = dog.body(b), nose = b < 0.2
      this.bounce(p, 0.3, nose ? Math.max(1.6, dog.v * power) : 1.2, nose)
    }
    for (const o of this.things) {
      if (!this.bounce(o, o.r, o.kind === 'cat' ? 6.5 : 1.6, false) || o.jolt > 0) continue
      o.jolt = 0.6
      if (o.kind === 'cat') { this.say('Miaow!'); this.sound('squeak') } else this.sound('bump')
    }

    const inGoal = Math.abs(ball.x) < GOAL - BALL * 0.55
    const edge = PITCH.x + 0.35 - BALL
    if (Math.abs(ball.x) > edge) { ball.vx = -Math.sign(ball.x) * Math.abs(ball.vx) * 0.65; ball.x = Math.sign(ball.x) * edge }
    const end = PITCH.z + 0.35 - BALL
    if (ball.z > end) { ball.vz = -Math.abs(ball.vz) * 0.65; ball.z = end }
    if (ball.z < -end) {
      if (inGoal || ball.z < -end - 0.3) ball.x = clamp(ball.x, -GOAL + BALL, GOAL - BALL)
      else { ball.vz = Math.abs(ball.vz) * 0.65; ball.z = -end }
      if (ball.z < -PITCH.z - 1.1) { ball.z = -PITCH.z - 1.1; ball.vz = ball.vx = 0 }
    }
    // The lawn slopes in at the edges, so the ball never gets stuck in a corner.
    if (Math.abs(ball.x) > edge - 0.5) ball.vx -= Math.sign(ball.x) * 3.2 * dt
    if (ball.z > end - 0.5) ball.vz -= 3.2 * dt
    if (ball.z < -end + 0.5 && Math.abs(ball.x) > GOAL) ball.vz += 3.2 * dt
  }

  /** Moves the ball clear of something round, and sends it off at least this fast. */
  private bounce(o: Spot, r: number, kick: number, loud: boolean) {
    const { ball } = this, dx = ball.x - o.x, dz = ball.z - o.z, d = hypot(dx, dz) || 0.001, gap = r + BALL
    if (d >= gap) return false
    const nx = dx / d, nz = dz / d
    ball.x = o.x + nx * gap; ball.z = o.z + nz * gap
    const into = ball.vx * nx + ball.vz * nz, out = Math.max(into, -into * 0.55, kick)
    ball.vx += nx * (out - into); ball.vz += nz * (out - into)
    if (loud && this.quiet <= 0 && kick > 2.5) { this.quiet = 0.25; this.sound('boing') }
    return true
  }

  hud(): Hud {
    if (this.cup) return [[String(this.score), 'score'], [`${this.level + 1} of ${LEVELS.length}`, 'level'], [this.clock.toFixed(1), 'seconds']]
    const s = this.over ? this.stars : this.starsAt(this.clock)
    return [[`${this.level + 1} of ${LEVELS.length}`, 'level'], [this.clock.toFixed(1), 'seconds'], ['★'.repeat(s) + '☆'.repeat(3 - s), 'stars']]
  }
  ending(): Ending {
    if (this.cup) return { title: 'Cup run done!', big: String(this.score), detail: `Twelve goals in ${this.total.toFixed(0)} seconds.` }
    return { title: this.stars === 3 ? 'What a goal!' : 'Goal!', big: '★'.repeat(this.stars) + '☆'.repeat(3 - this.stars), detail: `Scored in ${this.clock.toFixed(1)} seconds.${this.stars < 3 ? ` Three stars needs ${this.par}.` : ''}`, next: 'Next level' }
  }
}
