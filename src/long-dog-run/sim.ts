import { LANE, RAMP, ROOF, STAGE_LEN, VAN } from './layout.ts'

const GRAVITY = 25
const JUMP = 9
const DUCK_TIME = 0.75
const BASE_LEN = 1.5
const PER_SAUSAGE = 0.55
const MAX_SAUSAGES = 10
/** Metres before another bandana or golden sausage can turn up. */
const BANDANA_GAP = 1100, GOLD_GAP = 700
/** The most a crash can cost, from the fourth street on. */
const MAX_COST = 5
const STREET_TREATS = 10

export type LessonTopic = 'lane' | 'jump' | 'duck' | 'sausage' | 'stream'
export type SimEvent =
  | { type: 'jump' | 'bone' | 'zoomies' | 'bandana' | 'saved' | 'bonk' | 'crash' | 'splash' | 'over' | 'finished' }
  | { type: 'sausage'; max: boolean }
  | { type: 'lost'; sausages: number }
  | { type: 'street'; street: number; points: number; treats: number }
  | { type: 'lesson'; about: LessonTopic }

export interface Block {
  kind: 'van' | 'jump' | 'duck'
  /** Between lanes while it rolls. */
  lane: number
  z: number; len: number; ramp: boolean; v: number
  /** Set for something rolling from side to side, in lanes a second. */
  roll?: number
  /** 0..1, so a renderer can vary how it looks. */
  look: number
  /** Set once it has been knocked away. x, y and z are offsets, spin is in radians. */
  hit?: { x: number; y: number; z: number; spin: number; vx: number; vy: number }
}
export interface Stream { z: number; w: number }
export interface Pickup { kind: 'bone' | 'sausage' | 'gold' | 'bandana'; x: number; y: number; z: number }
export interface SimOptions {
  emit?: (e: SimEvent) => void
  /** Swap in a seeded source to replay the same course. */
  random?: () => number
  lesson?: boolean
  /** Seconds between the last crash and 'finished'. */
  endDelay?: number
}

/**
 * The rules of Long Dog Run. No drawing, sound, storage or browser code in
 * here: it reports what happened through `emit`, and renderers read its fields.
 *
 * The leaderboard replays runs on the server, so every browser must get the same
 * result: use only arithmetic and `this.random`, never Math.sin or its relatives.
 * If a change could alter a score, raise the version in ranked.ts.
 */
export class Sim {
  d = 0
  x = 0
  h = 0
  vy = 0
  lane = 0
  sausages = 1
  len = BASE_LEN + PER_SAUSAGE
  speed = 14
  duck = 0
  zoom = 0
  safe = 0
  /** Where he last ducked. A roll travels down his body from here. */
  rolledAt = -100
  /** Wearing his bandana: the next crash is free. */
  bandana = false
  score = 0
  bones = 0
  longest = 1
  over = false
  blocks: Block[] = []
  streams: Stream[] = []
  pickups: Pickup[] = []

  side = 0
  low = 0
  t = 0
  phase = 0
  shake = 0
  /** 1 when he has just crashed out, falling to 0 as the ending plays. */
  ending = 0
  grounded = true

  private from = 0
  private jumpBuffer = 0
  private coyote = 0
  private spawnZ = 45
  /** Lane and distance where the last obstacle leaves him. */
  private way = 0
  private clearZ = 12
  private bandanaZ = 150
  private goldZ = 250
  private lessons: { z: number; about: LessonTopic }[] = []
  private trail: { d: number; x: number; h: number }[] = [{ d: -20, x: 0, h: 0 }]
  private emit: (e: SimEvent) => void
  private random: () => number
  private endDelay: number

  constructor(o: SimOptions = {}) {
    this.emit = o.emit ?? (() => {})
    this.random = o.random ?? Math.random
    this.endDelay = o.endDelay ?? 1.7
    if (o.lesson) this.lesson()
  }

  /** The first run teaches each move once, with room to react. */
  private lesson() {
    const say = (z: number, about: LessonTopic) => this.lessons.push({ z, about })
    say(4, 'lane')
    this.van(0, 42, false)
    say(48, 'jump')
    for (const l of [-1, 0, 1]) this.add('jump', l, 82)
    say(88, 'duck')
    for (const l of [-1, 0, 1]) this.add('duck', l, 120)
    say(126, 'sausage')
    for (const l of [-1, 0, 1]) this.drop('sausage', l, 142)
    say(152, 'stream')
    this.stream(180, 1.5)
    this.spawnZ = 215
    this.clearZ = 186
  }

  /** Still in the first-run lesson. */
  get learning() { return this.lessons.length > 0 }

  // Input
  move(dir: -1 | 1) {
    if (this.over) return
    const to = Math.max(-1, Math.min(1, this.lane + dir))
    if (to === this.lane) return
    this.from = this.lane
    this.lane = to
  }
  jump() { if (!this.over) this.jumpBuffer = 0.15 }
  dive() {
    if (this.over) return
    this.duck = DUCK_TIME
    this.rolledAt = this.d
    if (!this.grounded) this.vy = Math.min(this.vy, -15)
  }

  // Course building
  private add(kind: 'jump' | 'duck', lane: number, z: number) {
    this.blocks.push({ kind, lane, z, len: 0.6, ramp: false, v: 0, look: this.random() })
  }
  private van(lane: number, z: number, ramp: boolean, v = 0) {
    this.blocks.push({ kind: 'van', lane, z, len: VAN, ramp, v, look: this.random() })
  }
  private stream(z: number, w: number) { this.streams.push({ z, w }) }
  private drop(kind: Pickup['kind'], lane: number, z: number, y = 0.6) { this.pickups.push({ kind, x: lane * LANE, y, z }) }
  private row(lane: number, z: number, n: number, y = 0.6) { for (let i = 0; i < n; i++) this.drop('bone', lane, z + i * 1.5, y) }

  /** Treats across the gap, easing from the lane he left to the lane he should take next. */
  private lead(to: number, z: number) {
    const from = this.way, a = this.clearZ + 2, n = Math.floor((z - 3 - a) / 1.7)
    for (let i = 0; i <= n; i++) {
      const u = n ? i / n : 1, k = Math.min(1, Math.max(0, (u - 0.2) / 0.6))
      this.drop('bone', from + (to - from) * k * k * (3 - 2 * k), a + i * 1.7)
    }
  }

  /** A Fisher-Yates shuffle. Sorting by random numbers gives different orders in different browsers. */
  private shuffled() {
    const lanes = [-1, 0, 1]
    for (let i = lanes.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1)), swap = lanes[i]
      lanes[i] = lanes[j]
      lanes[j] = swap
    }
    return lanes
  }

  private spawn() {
    const hard = Math.min(1, this.d / 1800)
    const z = this.spawnZ
    // Which street this lands on, from 0. It decides what can turn up.
    const street = Math.floor(z / STAGE_LEN)
    const lanes = this.shuffled()
    const small = (): 'jump' | 'duck' => (this.random() < 0.55 ? 'jump' : 'duck')
    const roll = this.random()
    // The lane to come in by, and the lane he ends up in.
    let enter = lanes[0], used = 1, leave: number | undefined
    if (street > 0 && this.random() < Math.min(0.6, 0.2 + 0.07 * street)) {
      [enter, used, leave] = this.special(street, z, lanes)
    } else if (roll < 0.2) {
      // Vans in one or two lanes, something small in the open one.
      enter = lanes[2]
      this.van(lanes[0], z, false)
      if (this.random() < 0.5 + 0.35 * hard) this.van(lanes[1], z, false)
      else this.add(small(), lanes[1], z + 1)
      if (this.random() < 0.3 + hard * 0.4) this.add(small(), enter, z + 4)
      else this.row(enter, z, 5)
      used = VAN
    } else if (roll < 0.34) {
      // Up the ramp and along the roofs.
      const n = 2 + Math.floor(this.random() * 2)
      for (let i = 0; i < n; i++) this.van(enter, z + RAMP + i * (VAN + 0.05), i === 0)
      this.row(enter, z + RAMP + 1, n * 5 - 2, ROOF + 0.6)
      if (this.random() < 0.6) this.drop('sausage', enter, z + RAMP + n * VAN - 1.6, ROOF + 0.6)
      this.add(small(), lanes[1], z + RAMP + 6)
      if (hard > 0.3) this.van(lanes[2], z + RAMP, false)
      else this.add(small(), lanes[2], z + RAMP + 9)
      used = RAMP + n * VAN
    } else if (roll < 0.66) {
      // A gate across the whole street. Treats lead through the way out.
      const way = small()
      this.add(way, enter, z)
      if (way === 'jump') for (let i = -2; i <= 2; i++) this.drop('bone', enter, z + 0.3 + i * 1.5, 2 - i * i * 0.3)
      else this.row(enter, z - 2.7, 5, 0.4)
      this.add(way === 'jump' ? 'duck' : 'jump', lanes[1], z)
      if (this.d > 250 && this.random() < 0.6) { this.van(lanes[2], z, false); used = VAN }
      else this.add(small(), lanes[2], z)
    } else if (roll < 0.76) {
      const w = 1.4 + this.random() * (1.6 + 1.8 * hard)
      this.stream(z, w)
      this.row(enter, z + w + 2, 3)
      used = w
    } else {
      this.row(enter, z, 6)
      this.add(small(), lanes[1], z + 4)
      this.add(small(), lanes[2], z + 4)
      used = 9
    }
    this.lead(enter, z)
    this.way = leave ?? enter
    this.clearZ = z + used

    // Tighter as he speeds up, with a gentle first stretch. It never quite stops getting tighter.
    const far = Math.max(0, z - 1800), late = far / (far + 6000)
    const rest = this.speed * (0.98 - 0.16 * hard - 0.26 * late) + 2 + Math.max(0, 5 - this.d * 0.03)
    const s = this.random(), mid = z + used + rest * 0.5
    if (s < 0.05) {
      if (z > this.goldZ) { this.drop('gold', lanes[2], mid, 0.8); this.goldZ = z + GOLD_GAP }
    } else if (s < 0.1) {
      if (z > this.bandanaZ && !this.bandana) { this.drop('bandana', lanes[2], mid, 0.8); this.bandanaZ = z + BANDANA_GAP }
    } else if (s < 0.1 + Math.max(0.14, 0.34 - 0.04 * street)) this.drop('sausage', lanes[Math.floor(this.random() * 3)], mid)
    this.spawnZ = z + used + rest
  }

  /**
   * Each street brings one of these, and keeps those from the streets before.
   * The newest is the likeliest. Returns the lane to come in by, the length and the lane he leaves by.
   */
  private special(street: number, z: number, lanes: number[]): [enter: number, used: number, leave: number] {
    const newest = Math.min(street, 5)
    const pick = this.random() < 0.4 ? newest : 1 + Math.floor(this.random() * newest)
    if (pick === 1) {
      // Someone is driving the wrong way.
      this.van(lanes[0], z + 12, false, -7)
      this.row(lanes[1], z, 6)
      return [lanes[1], 22, lanes[1]]
    }
    if (pick === 2) {
      // Hurdles across the whole street: over then under, or under then over.
      const n = street > 6 && this.random() < 0.5 ? 3 : 2, gap = this.speed * 0.85
      let kind: 'jump' | 'duck' = this.random() < 0.5 ? 'jump' : 'duck'
      for (let i = 0; i < n; i++) {
        for (const l of [-1, 0, 1]) this.add(kind, l, z + i * gap)
        kind = kind === 'jump' ? 'duck' : 'jump'
      }
      return [lanes[0], (n - 1) * gap, lanes[0]]
    }
    if (pick === 3) {
      // Vans with one way through, which moves over a lane each time.
      const step = VAN + this.speed * 0.6, first = lanes[0]
      let open = first
      for (let i = 0; i < 3; i++) {
        for (const l of [-1, 0, 1]) if (l !== open) this.van(l, z + i * step, false)
        this.row(open, z + i * step + 1, 4)
        if (i < 2) open = open ? 0 : this.random() < 0.5 ? -1 : 1
      }
      return [first, 2 * step + VAN, open]
    }
    if (pick === 4) {
      // Rolling from kerb to kerb. Jump them, or time it.
      const n = street > 6 ? 3 : 2, gap = this.speed * 0.8
      for (let i = 0; i < n; i++) {
        const side = this.random() < 0.5 ? -1 : 1
        this.blocks.push({ kind: 'jump', lane: side, z: z + i * gap, len: 0.6, ramp: false, v: 0, roll: -side * (0.8 + this.random() * 0.5), look: this.random() })
      }
      return [lanes[0], (n - 1) * gap, lanes[0]]
    }
    // Rush hour: two lanes of oncoming vans.
    this.van(lanes[0], z + 12, false, -7)
    this.van(lanes[1], z + 24, false, -7)
    this.row(lanes[2], z, 8)
    return [lanes[2], 34, lanes[2]]
  }

  /** Where the body is, a distance behind the chest. The rear follows the path the front took. */
  at = (behind: number) => {
    const goal = this.d - behind
    for (let i = this.trail.length - 1; i > 0; i--) {
      const a = this.trail[i - 1], b = this.trail[i]
      if (a.d <= goal) {
        const k = b.d === a.d ? 1 : Math.min(1, (goal - a.d) / (b.d - a.d))
        return { x: a.x + (b.x - a.x) * k, y: a.h + (b.h - a.h) * k }
      }
    }
    return { x: this.trail[0].x, y: this.trail[0].h }
  }

  /** Height of the surface under a point: road, ramp or van roof. */
  private floor(x: number, z: number) {
    let top = 0
    for (const b of this.blocks) {
      if (b.kind !== 'van' || b.hit || Math.abs(x - b.lane * LANE) > 1.1) continue
      if (z >= b.z && z <= b.z + b.len) top = Math.max(top, ROOF)
      else if (b.ramp && z > b.z - RAMP && z < b.z) top = Math.max(top, (ROOF * (z - b.z + RAMP)) / RAMP)
    }
    return top
  }

  update(dt: number) {
    this.t += dt
    this.shake = Math.max(0, this.shake - dt * 3)
    for (const { hit } of this.blocks) if (hit) {
      hit.vy -= 26 * dt
      hit.x += hit.vx * dt; hit.y += hit.vy * dt; hit.z += 14 * dt; hit.spin += dt
    }
    if (this.over) {
      if (this.ending > 0) {
        this.ending = Math.max(0, this.ending - dt / this.endDelay)
        if (this.ending === 0) this.emit({ type: 'finished' })
      }
      return
    }

    // Quick to build at first, then slower and slower, but it never stops.
    const base = 14 + 22 * (this.d / (this.d + 3600)), street = this.street
    this.zoom = Math.max(0, this.zoom - dt)
    this.safe = Math.max(0, this.safe - dt)
    this.duck = Math.max(0, this.duck - dt)
    this.speed += ((this.zoom > 0 ? base * 1.45 : base) - this.speed) * Math.min(1, dt * 4)
    this.d += this.speed * dt
    if (this.street > street) this.arrive()
    this.phase += dt * (9 + this.speed * 0.55)
    this.score += this.speed * dt * this.multiplier * 1.5
    this.len += (BASE_LEN + this.sausages * PER_SAUSAGE - this.len) * Math.min(1, dt * 7)
    this.longest = Math.max(this.longest, this.sausages)
    while (this.lessons.length && this.lessons[0].z < this.d) this.emit({ type: 'lesson', about: this.lessons.shift()!.about })

    // A longer dog takes longer to steer.
    const before = this.x
    const rate = LANE / (0.15 + this.sausages * 0.011)
    this.x += Math.max(-rate * dt, Math.min(rate * dt, this.lane * LANE - this.x))
    this.side += ((this.x - before) / Math.max(dt, 0.001) - this.side) * Math.min(1, dt * 14)

    const floor = this.floor(this.x, this.d)
    this.jumpBuffer -= dt
    this.coyote = this.grounded ? 0.09 : this.coyote - dt
    if (this.jumpBuffer > 0 && this.coyote > 0) {
      this.vy = JUMP; this.grounded = false; this.duck = 0
      this.jumpBuffer = this.coyote = 0
      this.emit({ type: 'jump' })
    }
    if (this.grounded) {
      if (floor >= this.h - 0.12 && floor - this.h < 0.7) this.h = floor
      else if (floor < this.h) { this.grounded = false; this.vy = 0 }
    } else {
      this.vy -= GRAVITY * dt
      this.h += this.vy * dt
      if (this.vy <= 0 && this.h <= floor && floor - this.h < 0.8) { this.h = floor; this.vy = 0; this.grounded = true }
    }
    this.low += ((this.duck > 0 && this.grounded ? 1 : 0) - this.low) * Math.min(1, dt * 20)
    this.trail.push({ d: this.d, x: this.x, h: this.h })
    while (this.trail.length > 2 && this.trail[1].d < this.d - this.len - 1.5) this.trail.shift()

    while (this.spawnZ < this.d + 115) this.spawn()
    for (const b of this.blocks) if (!b.hit && b.z - this.d < 50) {
      b.z += b.v * dt
      if (b.roll) {
        b.lane += b.roll * dt
        if (b.lane > 1) { b.lane = 1; b.roll = -b.roll } else if (b.lane < -1) { b.lane = -1; b.roll = -b.roll }
      }
    }
    this.collide()
    this.clean()
  }

  private collide() {
    const front = this.d + 0.5, rear = this.d - this.len
    if (this.h < 0.05 && this.grounded && this.zoom <= 0) {
      // He only gets wet when both ends are over the water.
      const s = this.streams.find((s) => rear + 0.1 > s.z && this.d < s.z + s.w)
      if (s) {
        this.emit({ type: 'splash' })
        if (this.safe <= 0) this.mishap(this.crashCost)
        if (!this.over) { this.vy = 8; this.grounded = false }
      }
    }

    const top = this.h + (this.low > 0.4 ? 0.85 : 1.3)
    for (const b of this.blocks) {
      if (b.hit) continue
      const bx = b.lane * LANE
      const wide = b.kind === 'van' ? 1.12 : 1.15
      const nose = Math.abs(this.x - bx) < wide && front > b.z && this.d - 0.3 < b.z + b.len
      if (!nose) continue
      if (b.kind === 'van' && this.h > ROOF - 0.5) continue
      if (b.kind === 'van' && b.ramp && this.h > ROOF - 1 && this.d < b.z + 1) continue
      if (b.kind === 'jump' && this.h > 0.55) continue
      if (b.kind === 'duck' && (top < 0.95 || this.h > 2.1)) continue

      if (this.zoom > 0) {
        this.fling(b); this.score += 25; this.emit({ type: 'bonk' }); continue
      }
      // Sliding into the side of a van just bounces him back.
      const alongside = b.kind === 'van' && this.d > b.z + 1 && this.x !== this.lane * LANE
      if (alongside) {
        const back = this.from
        this.from = this.lane; this.lane = back
        if (this.safe <= 0) { this.safe = 0.7; this.shake = 0.6; this.emit({ type: 'bonk' }); if (this.sausages > 0) this.mishap(1) }
        continue
      }
      if (this.safe > 0) continue
      this.fling(b)
      this.emit({ type: 'crash' })
      if (this.bandana) {
        this.bandana = false
        this.safe = 1.5
        this.emit({ type: 'saved' })
        continue
      }
      this.mishap(this.crashCost)
      if (this.over) return
    }

    this.pickups = this.pickups.filter((p) => {
      const got = Math.abs(p.z - this.d - 0.2) < 0.85 && Math.abs(p.x - this.x) < 1.05 && Math.abs(p.y - this.h - 0.6) < 0.95
      if (!got) return true
      if (p.kind === 'bone') { this.bones++; this.score += 2; this.emit({ type: 'bone' }) }
      else if (p.kind === 'bandana') { this.bandana = true; this.emit({ type: 'bandana' }) }
      else if (p.kind === 'gold') { this.zoom = 5; this.emit({ type: 'zoomies' }) }
      else {
        const max = this.sausages >= MAX_SAUSAGES
        this.score += max ? 50 : 10
        if (!max) this.sausages++
        this.emit({ type: 'sausage', max })
      }
      return false
    })
  }

  private fling(b: Block) { b.hit = { x: 0, y: 0, z: 0, spin: 0, vx: (this.random() < 0.5 ? -1 : 1) * 7, vy: 11 } }

  private arrive() {
    const points = this.street * 100
    this.score += points
    this.bones += STREET_TREATS
    this.emit({ type: 'street', street: this.street + 1, points, treats: STREET_TREATS })
  }

  /** Clipping a van costs 1 and never ends a run. A crash he can't pay for does. */
  private mishap(cost: number) {
    this.shake = Math.max(this.shake, 0.8)
    if (this.sausages < cost) {
      this.over = true
      this.ending = 1
      this.emit({ type: 'over' })
      return
    }
    this.sausages -= cost
    this.safe = Math.max(this.safe, cost === 1 ? 0.7 : 1.5)
    this.emit({ type: 'lost', sausages: cost })
  }

  private clean() {
    const gone = this.d - 14
    this.blocks = this.blocks.filter((b) => b.z + b.len > gone)
    this.streams = this.streams.filter((s) => s.z + s.w > gone)
    this.pickups = this.pickups.filter((p) => p.z > gone)
  }

  /** How many streets he has finished. */
  get street() { return Math.floor(this.d / STAGE_LEN) }
  /** Sausages lost in a crash. One more on each street, up to a limit. */
  get crashCost() { return Math.min(MAX_COST, 2 + this.street) }
  /** The next crash would end the run. */
  get risky() { return !this.bandana && this.sausages < this.crashCost }
  /** Every sausage adds 0.2, and every street finished adds 0.5. */
  get multiplier() { return 1 + this.sausages * 0.2 + this.street * 0.5 }
  lengthCm(n = this.sausages) { return 55 + n * 12 }
}
