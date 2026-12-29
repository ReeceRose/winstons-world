import { atan2, cos, hypot, sin } from '../leaderboard/exact.ts'
import { clamp, plural, Rules, type Ending, type Hud, type RuleOptions, type Spot, type Touch } from './rules.ts'
import { Stick } from './stick.ts'
import { Walker } from './walker.ts'

export const RADIUS = 29
const START = 1.7, LONGEST = 26, FOOD = 200, WALK = 4.3, DASH = 7.6
export const NAMES = ['Biscuit', 'Mabel', 'Pickle', 'Duke', 'Waffles', 'Luna', 'Otis', 'Peanut', 'Bruno']

export interface Bite extends Spot { kind: 'bone' | 'sausage'; grow: number; look: number }
export class Runner {
  dog: Walker
  name: string
  /** 0 is Winston. The rest pick a coat. */
  coat: number
  /** What he will grow to. */
  full = START
  want: Spot = { x: 0, z: -1 }
  dash = false
  out = false
  /** Seconds until a popped rival comes back. */
  rest = 0
  bold = 0
  /** Points along his body, and a box round them, refreshed as he moves. */
  spots: Spot[] = []
  box = { x0: 0, x1: 0, z0: 0, z1: 0 }
  constructor(name: string, coat: number, dog: Walker) { this.name = name; this.coat = coat; this.dog = dog; this.measure() }

  /** Longer dogs are fatter too. */
  get size() { return 1 + clamp((this.dog.len - 3) / 23, 0, 1) * 0.75 }
  /** How far his body reaches either side of its middle. */
  get half() { return 0.27 * this.size }

  measure() {
    const { dog, box } = this, gap = 0.4 * this.size
    this.spots.length = 0
    box.x0 = box.z0 = 1e9; box.x1 = box.z1 = -1e9
    for (let b = 0; b <= dog.len + 0.1; b += gap) {
      const p = dog.body(b)
      this.spots.push(p)
      if (p.x < box.x0) box.x0 = p.x
      if (p.x > box.x1) box.x1 = p.x
      if (p.z < box.z0) box.z0 = p.z
      if (p.z > box.z1) box.z1 = p.z
    }
  }
  get nose() { return this.dog.body(-0.45 * this.size) }
}

/** Ten long dogs, one park. Every rival is played by the computer, so it needs no connection. */
export class ParkRules extends Rules {
  me: Runner
  rivals: Runner[]
  food: Bite[] = []
  bonked = 0
  longest = START
  place = 1
  private stick = new Stick()
  private tick = 0
  private drip = 0

  constructor(o: RuleOptions = {}) {
    super(o)
    this.me = new Runner('Winston', 0, new Walker(0, 0, 0, START))
    this.rivals = NAMES.map((name, i) => {
      const r = new Runner(name, i + 1, new Walker(0, 0))
      this.enter(r, 1.7 + this.random() * 5)
      return r
    })
    while (this.food.length < FOOD) this.grow()
    this.say('Drag to steer. Don’t bump into other dogs!', true)
  }

  get all() { return [this.me, ...this.rivals] }
  get dog() { return this.me.dog }
  get cm() { return this.length(this.longest) }
  length(len: number) { return Math.round(46 * len) }

  protected onPress(p: Touch) { this.stick.press(p) }
  act(down: boolean) { this.me.dash = down }

  /** Somewhere in the park, evenly spread. */
  private anywhere(edge: number): Spot {
    const a = this.random() * Math.PI * 2, r = Math.sqrt(this.random()) * (RADIUS - edge)
    return { x: cos(a) * r, z: sin(a) * r }
  }
  private grow() { this.food.push({ ...this.anywhere(1), kind: 'bone', grow: 0.07, look: this.random() }) }

  /** Puts a rival in the emptiest of a few places, well away from Winston. */
  private enter(r: Runner, len: number) {
    let best = this.anywhere(5), room = -1
    for (let i = 0; i < 8; i++) {
      const p = this.anywhere(5)
      let d = hypot(p.x - this.me.dog.x, p.z - this.me.dog.z) * 0.6
      for (const o of this.rivals ?? []) if (o !== r && !o.out) for (const s of o.spots) d = Math.min(d, hypot(p.x - s.x, p.z - s.z))
      if (d > room) { room = d; best = p }
    }
    // Facing the middle, so nobody starts by running into the fence.
    r.dog = new Walker(best.x, best.z, atan2(best.x, best.z), Math.min(len, 3))
    r.full = len; r.out = false; r.dash = false
    r.bold = this.random()
    r.want = { x: -best.x, z: -best.z }
    r.measure()
  }

  protected step(dt: number) {
    this.tick++
    const { me } = this
    if (!this.over) {
      if (this.finger) me.want = this.stick.read(this.finger) ?? me.want
      else if (this.axis.x || this.axis.z) me.want = { ...this.axis }
    }
    const dogs = this.all
    dogs.forEach((r, i) => {
      if (r.out) { if (i && (r.rest -= dt) <= 0) this.enter(r, 1.7 + this.random() * 4); return }
      // Each rival thinks six times a second, taking turns.
      if (i && (this.tick + i * 2) % 20 === 0) this.think(r)
      const fast = r.dash && r.full > 2
      if (fast) r.full -= dt * 0.55
      r.dog.move(dt, r.want, fast ? DASH : WALK, 4.6 / r.size)
      r.dog.len += clamp(r.full - r.dog.len, -dt * 1.5, dt * 1.5)
    })
    // Dashing leaves treats behind.
    if ((this.drip -= dt) <= 0) {
      this.drip = 0.22
      for (const r of dogs) if (!r.out && r.dash && r.full > 2) { const p = r.dog.body(r.dog.len + 0.2); this.food.push({ x: p.x, z: p.z, kind: 'bone', grow: 0.07, look: this.random() }) }
    }
    if (this.tick % 4) return
    for (const r of dogs) if (!r.out) r.measure()
    this.eat(dogs)
    this.bump(dogs)
    while (this.food.length < FOOD) this.grow()
    this.longest = Math.max(this.longest, me.dog.len)
    this.place = 1 + this.rivals.filter((r) => !r.out && r.full > me.full).length
    this.score = Math.max(this.score, Math.round((this.longest - START) * 100) + this.bonked * 100)
  }

  private eat(dogs: Runner[]) {
    for (const r of dogs) {
      if (r.out) continue
      const n = r.nose, reach = 0.55 + 0.35 * r.size
      let ate = 0
      this.food = this.food.filter((f) => {
        const dx = f.x - n.x, dz = f.z - n.z
        if (dx > reach || dx < -reach || dz > reach || dz < -reach || dx * dx + dz * dz > reach * reach) return true
        r.full = Math.min(LONGEST, r.full + f.grow)
        ate = Math.max(ate, f.kind === 'sausage' ? 2 : 1)
        if (r === this.me && f.kind === 'sausage' && this.random() < 0.34) this.treats++
        return false
      })
      if (ate && r === this.me) this.sound(ate > 1 ? 'munch' : 'treat')
    }
  }

  /** Anyone whose nose meets the fence, or somebody else's side, is out. */
  private bump(dogs: Runner[]) {
    for (const r of dogs) {
      if (r.out || (r === this.me && this.over)) continue
      const n = r.nose
      let by: Runner | undefined, hit = n.x * n.x + n.z * n.z > RADIUS * RADIUS
      for (const o of dogs) {
        if (hit || o === r || o.out) continue
        const gap = r.half * 0.7 + o.half, { box } = o
        if (n.x < box.x0 - gap || n.x > box.x1 + gap || n.z < box.z0 - gap || n.z > box.z1 + gap) continue
        if (o.spots.some((s) => { const dx = s.x - n.x, dz = s.z - n.z; return dx * dx + dz * dz < gap * gap })) { hit = true; by = o }
      }
      if (hit) this.pop(r, by)
    }
  }

  private pop(r: Runner, by?: Runner) {
    r.out = true; r.rest = 3
    // He turns into a trail of sausages.
    const n = Math.min(26, Math.ceil(r.dog.len / 0.6))
    for (let i = 0; i < n; i++) {
      const p = r.dog.body((i / n) * r.dog.len)
      const x = p.x + (this.random() - 0.5) * 0.5, z = p.z + (this.random() - 0.5) * 0.5, d = hypot(x, z), k = d > RADIUS - 0.8 ? (RADIUS - 0.8) / d : 1
      this.food.push({ x: x * k, z: z * k, kind: 'sausage', grow: 0.26, look: this.random() })
    }
    if (r === this.me) {
      this.say(by ? `Bonked into ${by.name}!` : 'Into the fence!'); this.sound('bump'); this.buzz()
      this.burst(r.dog.x, 0.8, r.dog.z, '#fff4dc', 16)
      return this.end()
    }
    if (by === this.me && !this.over) {
      this.bonked++; this.treats += 2
      this.say(`${r.name} hit you! +100`); this.sound('zoom'); this.sound('bark')
    }
    if (hypot(r.dog.x - this.me.dog.x, r.dog.z - this.me.dog.z) < 16) this.burst(r.dog.x, 0.7, r.dog.z, '#ffd98a', 12)
  }

  /** How bad it would be to head this way: 0 is clear. */
  private danger(r: Runner, x: number, z: number) {
    let bad = 0
    for (const ahead of [1.1, 2.4, 4]) {
      const px = r.dog.x + x * ahead * r.size, pz = r.dog.z + z * ahead * r.size, weight = 5 / ahead
      if (px * px + pz * pz > (RADIUS - 1.3) * (RADIUS - 1.3)) bad += weight * 2
      for (const o of this.all) {
        if (o === r || o.out) continue
        const gap = r.half + o.half + 0.5, { box } = o
        if (px < box.x0 - gap || px > box.x1 + gap || pz < box.z0 - gap || pz > box.z1 + gap) continue
        if (o.spots.some((s) => { const dx = s.x - px, dz = s.z - pz; return dx * dx + dz * dz < gap * gap })) bad += weight
      }
    }
    return bad
  }

  private think(r: Runner) {
    const { dog } = r
    let tx = -dog.x, tz = -dog.z, near = 1e9
    for (const f of this.food) {
      const dx = f.x - dog.x, dz = f.z - dog.z, d = (dx * dx + dz * dz) * (f.kind === 'sausage' ? 0.25 : 1)
      if (d < near && d < 120) { near = d; tx = dx; tz = dz }
    }
    r.dash = false
    // Bold rivals cut across in front of a dog nearby.
    if (r.bold > 0.75 && r.full > 3) {
      const o = this.me.out ? undefined : this.me
      if (o) {
        const fx = -sin(o.dog.heading), fz = -cos(o.dog.heading), dx = o.dog.x + fx * 4 - dog.x, dz = o.dog.z + fz * 4 - dog.z, d = hypot(dx, dz)
        if (d < 6 + r.bold * 3) { tx = dx; tz = dz; r.dash = d > 2 && r.bold > 0.9 }
      }
    }
    const aim = atan2(-tx, -tz)
    let best = Infinity
    for (let i = -4; i <= 4; i++) {
      const h = dog.heading + i * 0.42, x = -sin(h), z = -cos(h)
      const off = atan2(sin(aim - h), cos(aim - h))
      // A little carelessness, so they do make mistakes.
      const cost = this.danger(r, x, z) * (0.75 + this.random() * 0.5) + Math.abs(off) * 0.8 + Math.abs(i) * 0.08
      if (cost < best) { best = cost; r.want = { x, z } }
    }
    if (best > 3) r.dash = false
  }

  hud(): Hud {
    const p = this.place, th = p === 1 ? 'st' : p === 2 ? 'nd' : p === 3 ? 'rd' : 'th'
    return [[String(this.score), 'score'], [`${this.length(this.me.dog.len)} cm`, 'of Winston'], [`${p}${th}`, `of ${this.rivals.length + 1}`]]
  }
  ending(): Ending { return { title: 'Out of the park', big: String(this.score), detail: `${this.cm} cm at his longest. ${plural(this.bonked, 'dog')} ran into him.` } }
}
