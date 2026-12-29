import { exp, hypot, sin } from '../leaderboard/exact.ts'
import { clamp, plural, Rules, type Ending, type Hud, type RuleOptions, type Spot } from './rules.ts'
import { steer, Walker } from './walker.ts'

export const COLS = 6, ROWS = 9, CELL = 1.25
export interface Find { id: string; name: string; points: number; /** How often it turns up. */ odds: number }
export const FINDS: Find[] = [
  { id: 'tennis', name: 'Tennis ball', points: 20, odds: 10 },
  { id: 'shell', name: 'Pink shell', points: 15, odds: 10 },
  { id: 'spiral', name: 'Twirly shell', points: 20, odds: 8 },
  { id: 'star', name: 'Starfish', points: 25, odds: 7 },
  { id: 'bone', name: 'Old bone', points: 25, odds: 7 },
  { id: 'boot', name: 'Soggy boot', points: 10, odds: 6 },
  { id: 'duck', name: 'Lost rubber duck', points: 30, odds: 5 },
  { id: 'bottle', name: 'Message in a bottle', points: 50, odds: 3 },
  { id: 'coin', name: 'Pirate coin', points: 75, odds: 2 },
  { id: 'crown', name: 'Sand queen’s crown', points: 150, odds: 1 },
]
const TOTAL = FINDS.reduce((n, f) => n + f.odds, 0)

export interface Cell extends Spot { row: number; /** 0 is untouched, 1 is dug out. */ dug: number; hides?: Find | 'crab' }
export interface Shown extends Spot { what: Find | 'crab'; t: number }

/** Dig up treasure before the tide comes in. The sea is at the far end. */
export class BeachRules extends Rules {
  dog = new Walker(0, 5, 0, 1.6)
  cells: Cell[] = []
  shown: Shown[] = []
  /** How far down the beach the water has come, in metres from the top edge. */
  tide = 0
  /** Where the water's edge is this moment, waves included. */
  water = 0
  digging = 0
  finds: Find[] = []
  round = 1
  private wave = 9
  private scrub = 0
  private last?: Spot
  private holding = false
  private stun = 0
  private scratch = 0

  constructor(o: RuleOptions = {}) {
    super(o)
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) this.cells.push({ x: (c - (COLS - 1) / 2) * CELL, z: (r - (ROWS - 1) / 2) * CELL, row: r, dug: 0 })
    this.bury()
    this.say('Hold and scrub to dig. Get warmer!', true)
  }

  static top = -(ROWS / 2) * CELL
  private dry() { return this.cells.filter((c) => c.z - CELL / 2 > BeachRules.top + this.tide + 0.4) }
  get left() { return this.cells.filter((c) => c.hides && c.hides !== 'crab').length }

  private bury() {
    const free = this.dry().filter((c) => c.dug < 0.3 && !c.hides)
    const take = () => free.splice(Math.floor(this.random() * free.length), 1)[0]
    for (let i = 0; i < 4; i++) {
      const c = take()
      if (!c) break
      let n = this.random() * TOTAL
      c.hides = FINDS.find((f) => (n -= f.odds) < 0) ?? FINDS[0]
    }
    for (let i = 0; i < Math.min(5, 1 + this.round); i++) { const c = take(); if (c) c.hides = 'crab' }
  }

  /** 0 is cold, 1 is right on top of it. */
  get warmth() {
    let d = Infinity
    for (const c of this.cells) if (c.hides && c.hides !== 'crab') d = Math.min(d, hypot(c.x - this.nose.x, c.z - this.nose.z))
    return clamp(1 - (d - 0.5) / 4, 0, 1)
  }
  get nose() { return this.dog.body(-0.5) }

  protected onPress(p: Spot) { this.last = { x: p.x, z: p.z } }
  act(down: boolean) { this.holding = down }

  protected step(dt: number) {
    const { dog } = this
    this.tide += dt * (0.12 + this.round * 0.012)
    if ((this.wave -= dt) <= 0) { this.wave = 9; this.sound('splash') }
    // Each wave rushes up the sand and slides back.
    const rush = Math.max(0, sin(clamp(9 - this.wave, 0, 3) / 3 * Math.PI)) * 1.5
    this.water = BeachRules.top - 0.4 + this.tide + rush + sin(this.t * 1.4) * 0.12
    this.stun -= dt
    for (const s of this.shown) s.t += dt
    this.shown = this.shown.filter((s) => s.t < 1.5)
    if (this.over) return dog.move(dt, { x: 0, z: 0 }, 1, 1)

    if (this.finger) {
      if (this.last) this.scrub = Math.min(1.6, this.scrub + hypot(this.finger.x - this.last.x, this.finger.z - this.last.z) * 0.7)
      this.last = { x: this.finger.x, z: this.finger.z }
    }
    this.scrub *= exp(-dt * 5)
    const { finger } = this
    // His nose, not his chest, goes to the finger.
    const n = this.nose, near = finger && hypot(finger.x - n.x, finger.z - n.z) < 0.85
    const go = this.stun > 0 || near || (this.holding && !finger) ? { x: 0, z: 0 } : steer(n, finger, this.axis)
    dog.move(dt, go, 5, 7)
    const half = (COLS / 2) * CELL - 0.2
    dog.shift(clamp(dog.x, -half, half) - dog.x, clamp(dog.z, this.water + 0.9, -BeachRules.top + 0.4) - dog.z)

    this.digging = 0
    if (this.stun <= 0 && (near || (this.holding && !finger))) {
      const aim = near ? finger! : n
      let best: Cell | undefined, d = 1.1
      for (const c of this.cells) { const e = hypot(c.x - aim.x, c.z - aim.z); if (e < d && c.dug < 1 && c.z > this.water) { d = e; best = c } }
      if (best && d < 0.85) {
        this.digging = 1
        best.dug = Math.min(1, best.dug + dt * (finger ? 0.9 + this.scrub * 1.7 : 2))
        if ((this.scratch -= dt) < 0) { this.scratch = 0.13; this.sound('dig'); this.burst(best.x, 0.15, best.z, '#e9c98a', 2) }
        if (best.dug >= 1) this.reveal(best)
      }
    }

    // The sea fills in holes, and washes away whatever was under them.
    for (const c of this.cells) if (c.z < this.water) { c.dug = Math.max(0, c.dug - dt * 2); if (c.z < BeachRules.top + this.tide) c.hides = undefined }
    if (!this.left) {
      this.round++
      this.score += 50
      this.tide = Math.max(0, this.tide - 3.2)
      for (const c of this.cells) if (c.dug < 1) c.hides = undefined; else c.dug = 0
      this.bury()
      this.say('Tide’s going out! +50'); this.sound('zoom')
    }
    if (this.tide > ROWS * CELL - 2.4) this.end()
  }

  private reveal(c: Cell) {
    const { hides } = c
    c.hides = undefined
    if (!hides) return
    this.shown.push({ x: c.x, z: c.z, what: hides, t: 0 })
    if (hides === 'crab') {
      this.stun = 1.1; this.score = Math.max(0, this.score - 10)
      this.say('Grumpy crab! −10'); this.sound('bark'); this.buzz()
      return
    }
    this.finds.push(hides)
    this.score += hides.points
    this.treats += 1
    this.found(hides.id)
    this.say(`${hides.name}! +${hides.points}`); this.sound('munch')
    this.burst(c.x, 0.5, c.z, '#ffe08a', 8)
  }

  hud(): Hud {
    const w = this.warmth
    return [[String(this.score), 'score'], [w > 0.93 ? 'Here!' : w > 0.72 ? 'Hot' : w > 0.45 ? 'Warm' : 'Cold', 'sniff'], [String(this.left), 'buried']]
  }
  ending(): Ending { return { title: 'Tide’s in!', big: String(this.score), detail: `${plural(this.finds.length, 'treasure')} dug up. The new ones are on the shelf in the garden.` } }
}
