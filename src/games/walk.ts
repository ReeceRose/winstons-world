import { hypot, sin } from '../leaderboard/exact.ts'
import { clamp, plural, Rules, type Ending, type Hud, type RuleOptions } from './rules.ts'

/** The lead, in metres: let right out, and reeled in. */
export const LONG = 4.6, SHORT = 1.25
/** From his chest to his nose. */
export const NOSE = 0.95
/** Metres of each kind of country. They come round again. */
export const STRETCH = 130
export const COUNTRY = ['The woods', 'The goose meadow', 'The snowy hill']
export type FindKind = 'smell' | 'sausage' | 'muck' | 'goose'
export interface Find { kind: FindKind; x: number; z: number; /** Set once he is done with it. */ done: boolean; /** Seconds since then. */ t: number }
export interface Tree { x: number; z: number; /** Seconds the lead has been touching it. */ rub: number; done: boolean }
/** What holds everyone up, if anything. */
export type Fuss = 'muck' | 'goose' | 'tree'

const SNIFF = 0.42, TRUNK = 0.25, RUB = 0.22
const FUSS: Record<Fuss, { secs: number; mood: number; says: string[] }> = {
  muck: { secs: 1.1, mood: 21, says: ['He rolled in it!', 'Oh, Winston. No.', 'Bath tonight!'] },
  goose: { secs: 0.9, mood: 26, says: ['HONK!', 'Grumpy goose!', 'The goose won.'] },
  tree: { secs: 1.2, mood: 16, says: ['Tangled!', 'Wrong side of the tree!', 'Round and round…'] },
}
const bad = (f: Find) => f.kind === 'muck' || f.kind === 'goose'

/** A hike with Winston on a lead. You walk on by yourself; hold to reel him in, let go to let him roam. z goes up the trail. */
export class WalkRules extends Rules {
  /** Whoever has the other end of the lead. */
  you = { z: 0, step: 0 }
  /** Where his chest is. A heading of 0 is straight on, and turns towards positive x. */
  dog = { x: 0, z: 2.4, heading: 0, v: 0, gait: 0 }
  lead = LONG
  /** 0 to 100. At 0 he has had enough, and lies down. */
  mood = 100
  sniffs = 0
  streak = 0
  /** What he is after. */
  target?: Find
  /** How far through a sniff he is, from 0 to 1. */
  nosing = 0
  finds: Find[] = []
  trees: Tree[] = []
  fuss?: Fuss
  fussed = 0
  private space = false
  private laid = 7
  private side = 1
  private country = 0

  constructor(o: RuleOptions = {}) {
    super(o)
    this.lay()
    this.say('Let him sniff. Hold to reel him in!', true)
  }

  act(down: boolean) { this.space = down }
  get reeling() { return !this.over && (!!this.finger || this.space) }
  get times() { return Math.min(5, 1 + Math.floor(this.streak / 6)) }
  get metres() { return Math.floor(this.you.z) }
  /** 0 at the gate, rising towards 1. */
  get hard() { return this.you.z / (this.you.z + 260) }
  get pace() { return 2.2 + 1.7 * this.hard }

  /** Puts things beside the trail, well ahead of him. */
  private lay() {
    while (this.laid < this.you.z + 48) {
      const z = this.laid, hard = z / (z + 260), land = Math.floor(z / STRETCH) % COUNTRY.length, n = this.random()
      this.side = this.random() < 0.7 ? -this.side : this.side
      const nasty = z < 14 ? 0 : 0.26 + 0.26 * hard
      const goose = land === 1 ? 0.8 : land === 0 ? 0.3 : 0.5
      const kind: FindKind = n < nasty ? (this.random() < goose ? 'goose' : 'muck') : n > 0.95 ? 'sausage' : 'smell'
      const x = this.side * (1.4 + this.random() * 1.75)
      this.finds.push({ kind, x, z, done: false, t: 0 })
      // A tree between him and the trail, so that the lead can catch on it.
      if (z > 22 && Math.abs(x) > 2 && this.random() < (land === 0 ? 0.85 : 0.55)) this.trees.push({ x: this.side * (1.2 + this.random() * 0.4), z: z - 1 + this.random() * 0.7, rub: 0, done: false })
      this.laid += 2.7 + this.random() * 1.4
    }
  }

  /** The nearest thing he can smell. He can't tell a good idea from a bad one. */
  private smell() {
    const { dog, you } = this
    let best: Find | undefined, near = Infinity
    for (const f of this.finds) {
      if (f.done || f.z < you.z + 0.4 || f.z > dog.z + 4 || hypot(f.x, f.z - you.z) > LONG + NOSE - 0.2) continue
      const d = hypot(f.x - dog.x, f.z - dog.z)
      if (d < near) { near = d; best = f }
    }
    return best
  }

  /** How close the lead is to a tree. */
  gap(t: Tree) {
    const { dog, you } = this, dx = dog.x, dz = dog.z - you.z, k = clamp((t.x * dx + (t.z - you.z) * dz) / (dx * dx + dz * dz || 1), 0, 1)
    return hypot(t.x - dx * k, t.z - you.z - dz * k)
  }

  private upset(fuss: Fuss) {
    this.fuss = fuss; this.fussed = 0
    this.streak = 0; this.nosing = 0; this.target = undefined
    this.mood = Math.max(0, this.mood - FUSS[fuss].mood)
    this.say(this.pick(FUSS[fuss].says)); this.buzz()
    this.sound(fuss === 'muck' ? 'splash' : fuss === 'goose' ? 'squeak' : 'bump')
    if (fuss === 'muck') this.burst(this.dog.x, 0.4, this.dog.z + NOSE, '#6b4a2f', 12)
  }

  private enjoy(f: Find) {
    f.done = true
    this.target = undefined; this.nosing = 0
    const sausage = f.kind === 'sausage'
    this.sniffs++; this.streak++
    const points = (sausage ? 30 : 10) * this.times
    this.score += points
    this.mood = Math.min(100, this.mood + (sausage ? 30 : 19))
    if (sausage) { this.treats += 2; this.say(`Trail sausage! +${points}`) } else if (this.streak % 6 === 0 && this.times > 1) this.say(`Sniff streak! ×${this.times}`)
    if (this.sniffs % 4 === 0) this.treats++
    this.sound(sausage ? 'munch' : 'treat')
    this.burst(f.x, 0.5, f.z, sausage ? '#ffe39a' : '#f7a8c4', 6)
  }

  protected step(dt: number) {
    for (const f of this.finds) if (f.done) f.t += dt
    if (this.over) { this.dog.v = 0; return }
    const { dog, you } = this
    if (this.fuss) {
      this.fussed += dt
      dog.v = 0
      if (this.fussed < FUSS[this.fuss].secs) return
      this.fuss = undefined
      // Everyone back on the path.
      this.lead = SHORT
    }
    if (this.mood <= 0) { this.end(); return }

    const was = you.z
    you.z += this.pace * dt; you.step += this.pace * dt
    this.score += Math.floor(you.z) - Math.floor(was)
    // He gets tired faster as the walk goes on, and being held back is no fun.
    this.mood = Math.max(0, this.mood - (2.8 + 5.4 * this.hard) * (this.reeling ? 1.35 : 1) * dt)
    const land = Math.floor(you.z / STRETCH)
    if (land !== this.country) { this.country = land; this.say(COUNTRY[land % COUNTRY.length]); this.sound('zoom') }
    this.lay()

    this.lead = this.reeling ? Math.max(SHORT, this.lead - 7 * dt) : Math.min(LONG, this.lead + 7 * dt)
    if (this.reeling) { this.target = undefined; this.nosing = 0 }
    else {
      if (this.target && (this.target.done || this.target.z < you.z)) { this.target = undefined; this.nosing = 0 }
      this.target ??= this.smell()
    }

    // Walk.
    const f = this.target, ax = f ? f.x - dog.x : (this.reeling ? (dog.x < 0 ? -0.7 : 0.7) : sin(this.t * 1.3) * 0.7) - dog.x, az = f ? f.z - dog.z : you.z + (this.reeling ? 1.1 : 2.8) - dog.z, d = hypot(ax, az)
    const there = !!f && d <= NOSE + 0.08
    if (f && there) {
      dog.v = 0
      if (bad(f)) { f.done = true; this.upset(f.kind as Fuss) }
      else if (f.kind === 'sausage' || (this.nosing += dt / SNIFF) >= 1) this.enjoy(f)
      else if (Math.floor(this.nosing * 4) !== Math.floor((this.nosing - dt / SNIFF) * 4)) this.sound('dig')
    } else {
      dog.v = Math.min(d / dt, f ? this.pace + 2 : this.pace + clamp(d * 2, 0, 2))
      if (d > 0.05) { dog.x += (ax / d) * dog.v * dt; dog.z += (az / d) * dog.v * dt }
      dog.gait += dog.v * dt
    }
    // Turn towards what he wants. He never turns right round.
    const want = f ? clamp(ax / Math.max(0.3, az + Math.abs(ax) * 0.4), -1.3, 1.3) : clamp(ax * 0.4, -0.4, 0.4)
    dog.heading += (want - dog.heading) * Math.min(1, dt * 9)

    // The lead only reaches so far.
    const out = hypot(dog.x, dog.z - you.z)
    if (out > this.lead) { const k = this.lead / out; dog.x *= k; dog.z = you.z + (dog.z - you.z) * k }

    for (const t of this.trees) {
      if (t.done || t.z < you.z - 1 || t.z > dog.z + 1) continue
      // He goes round trunks, not through them.
      const x = dog.x - t.x, z = dog.z - t.z, near = hypot(x, z)
      if (near < 0.45 && near > 0) { dog.x = t.x + (x / near) * 0.45; dog.z = t.z + (z / near) * 0.45 }
      // Reeling him in brings him back round before it can catch.
      if (this.reeling || this.gap(t) > TRUNK) { t.rub = 0; continue }
      if ((t.rub += dt) > RUB) { t.done = true; this.upset('tree') }
    }
    this.finds = this.finds.filter((q) => q.z > you.z - 9)
    this.trees = this.trees.filter((q) => q.z > you.z - 9)
  }

  hud(): Hud { return [[String(this.score), 'score'], [`×${this.times}`, `${this.streak} in a row`], [`${Math.ceil(this.mood)}%`, 'happy']] }
  ending(): Ending { return { title: 'He’s had enough', big: String(this.score), detail: `${this.metres} m and ${plural(this.sniffs, 'good sniff')}. You carried him home.` } }
}
