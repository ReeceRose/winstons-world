import { cos, hypot, sin } from '../leaderboard/exact.ts'
import { clamp, Rules, type Ending, type Hud, type RuleOptions, type SheetBox, type Touch } from './rules.ts'

/** Half the width of the lane, how far off the head pin is, and where the leaf pile stops him. */
export const HALF = 1.55
export const HEAD = 14
export const BACK = HEAD + 3.9
export const FRAMES = 10
/** One for each player. */
export const NAMES = ['Winston', 'Tony', 'Tones', 'Winstony']
/** Half of Winston's length, and how fat he and the pins are. */
export const BODY = 0.7
const FAT = 0.27, PIN = 0.19
/** How much heavier he is than a pin. Side on, his weight is spread out, so he is easier to stop. */
const HEAVY = 5, SPREAD = 1.2
const SIDEWAYS = Math.PI / 2
/** A flick is judged on this many seconds at most. */
const FLICK = 0.3

export interface Pin { x: number; z: number; y: number; vx: number; vz: number; vy: number; down: boolean; /** Seconds since it was hit. */ t: number; gone: boolean }

/** Whether this frame needs no more rolls. */
export function done(frame: number[], i: number) {
  if (i < FRAMES - 1) return frame.length === 2 || frame[0] === 10
  return frame.length === 3 || (frame.length === 2 && frame[0] + frame[1] < 10)
}
/** The score so far after each frame, by the usual rules of tenpin. Rolls still to come count as nothing. */
export function totals(frames: number[][]) {
  const rolls = frames.flat()
  let at = 0, sum = 0
  return frames.map((f, i) => {
    const bonus = i < FRAMES - 1 && (f[0] === 10 || f[0] + f[1] === 10)
    for (let k = 0; k < (bonus ? 3 : f.length); k++) sum += rolls[at + k] ?? 0
    at += f.length
    return sum
  })
}
/** How a frame is written on a score card: X for a strike, / for a spare. */
export function marks(frame: number[]) {
  let left = 10, fresh = true
  return frame.map((n) => {
    const all = n === left, mark = all ? (fresh ? 'X' : '/') : n ? String(n) : '–'
    left = all ? 10 : left - n; fresh = all
    return mark
  }).join(' ')
}

/** Winston is the ball. Drag to line up, flick to bowl, tap to turn side on. z counts up towards the pins. */
export class BowlRules extends Rules {
  phase: 'aim' | 'slide' | 'gutter' | 'settle' | 'result' = 'aim'
  /** His middle. */
  x = 0
  z = -BODY
  vx = 0
  vz = 0
  /** Which way he points: 0 is at the pins, and positive is to the right. */
  yaw = 0
  /** 0 is nose first, 1 is side on. */
  turned = 0
  turning = 0
  charge = 0
  charging = false
  pins: Pin[] = []
  /** Which player is up. */
  up = 0
  /** Every player's frames, each a list of pins knocked down. */
  frames: number[][][]
  strikes = 0
  spares = 0
  last = 0
  private bend = 0
  private hit = false
  private wait = 0
  private before = 0
  /** Where the finger has been lately, and where it and he were when it landed. */
  private path: { t: number; sx: number; sy: number }[] = []
  private from = { sx: 0, x: 0 }

  /** The level is the number of players. 0 is one player, on the leaderboard. */
  constructor(o: RuleOptions = {}) {
    super(o)
    this.frames = Array.from({ length: clamp(this.level, 1, NAMES.length) }, () => [[]])
    this.rack()
    this.sheet = this.write()
    this.say(this.alone ? 'Drag to line up, then flick up' : `${NAMES[0]} goes first. Drag to line up, then flick up`, true)
  }

  private get alone() { return this.frames.length === 1 }
  get frame() { return this.frames[this.up].length - 1 }
  get standing() { return this.pins.reduce((n, p) => n + (p.down ? 0 : 1), 0) }

  private rack() {
    this.pins = []
    // Never quite in the same place, so there is no one flick that always works.
    const nudge = () => (this.random() - 0.5) * 0.07
    for (let row = 0; row < 4; row++) for (let i = 0; i <= row; i++) this.pins.push({ x: (i - row / 2) * 0.86 + nudge(), z: HEAD + row * 0.75 + nudge(), y: 0, vx: 0, vz: 0, vy: 0, down: false, t: 0, gone: false })
  }

  protected onPress(p: Touch) {
    if (this.phase === 'aim') this.begin(p)
    else if (this.phase === 'slide') this.turn(p.sx < 0 ? -1 : 1)
  }
  private begin(p: Touch) { this.path = [{ t: this.t, sx: p.sx, sy: p.sy }]; this.from = { sx: p.sx, x: this.x } }
  drag(p: Touch) {
    super.drag(p)
    if (!this.finger || this.phase !== 'aim' || this.over) return
    if (!this.path.length) return this.begin(p)
    this.track(p)
    // Once the flick starts, he stays where he was put.
    if (p.sy - this.low().sy < 0.05) this.x = clamp(this.from.x + (p.sx - this.from.sx) * HALF * 1.3, 0.3 - HALF, HALF - 0.3)
  }
  private track(p: Touch) {
    this.path.push({ t: this.t, sx: p.sx, sy: p.sy })
    while (this.path.length > 1 && this.path[1].t <= this.t - FLICK) this.path.shift()
  }
  /** Where the flick began: the lowest the finger has just been. */
  private low() { return this.path.reduce((a, b) => (b.sy <= a.sy ? b : a)) }
  protected onRelease(p: Touch) {
    if (this.phase !== 'aim' || !this.path.length) return
    this.track(p)
    const a = this.low(), rise = p.sy - a.sy, across = p.sx - a.sx, secs = Math.max(0.05, this.t - a.t)
    let bow = 0
    for (const q of this.path) if (q.t >= a.t) { const off = (q.sx - a.sx - (across * (q.sy - a.sy)) / Math.max(rise, 0.01)) / Math.max(rise, 0.01); if (Math.abs(off) > Math.abs(bow)) bow = off }
    this.path = []
    if (rise < 0.12) return
    // A thumb never draws a perfectly straight line, so small bends don't count.
    const curl = Math.sign(bow) * clamp((Math.abs(bow) - 0.08) * 3.5, 0, 1)
    this.bowl(clamp((rise / secs) * 0.16 + rise * 0.35, 0, 1), clamp(across / rise, -1, 1), curl)
  }
  act(down: boolean) {
    if (this.over) return
    if (this.phase === 'slide' && down) this.turn(this.axis.x < 0 ? -1 : 1)
    if (this.phase !== 'aim') return
    if (down) { this.charging = true; this.charge = 0; this.before = this.t } else if (this.charging) this.bowl(this.charge, 0, -this.axis.x)
  }

  /** power runs from 0 to 1. aim is how far to the side, and curl how far he swings out on the way, both from -1 to 1. */
  bowl(power: number, aim: number, curl = 0) {
    // He follows the path the finger drew, so a curl changes how he meets the pins, not where.
    const out = curl * 0.75, slope = clamp(aim * 0.16, -0.13, 0.13) + (4 * out) / HEAD
    this.vz = 8 + power * 5; this.vx = slope * this.vz
    this.bend = (-8 * out) / (HEAD * HEAD)
    this.phase = 'slide'; this.turned = this.turning = 0; this.hit = this.charging = false; this.charge = 0
    this.before = this.standing
    this.path = []
    this.sound('jump'); this.sound('bark')
    if (this.frames[0].length === 1 && this.up === 0) this.say(this.frames[0][0].length ? 'Tap near the pins to turn sideways' : 'Wheeee!', !!this.frames[0][0].length)
  }
  private turn(way: number) { if (!this.turning && this.z > 0) { this.turning = way; this.sound('squeak') } }

  protected step(dt: number) {
    this.movePins(dt)
    if (this.phase === 'aim') {
      if (this.charging) this.charge = 1 - Math.abs((((this.t - this.before) / 0.9) % 2) - 1)
      else if (this.axis.x) this.x = clamp(this.x + this.axis.x * 1.7 * dt, 0.3 - HALF, HALF - 0.3)
    } else if (this.phase === 'slide') this.slide(dt)
    else if (this.phase === 'gutter') { this.z += this.vz * dt; if (this.z > BACK - 0.6) this.stop() } else if ((this.wait += dt) > 0.7) {
      if (this.phase === 'result') this.next()
      else if (this.wait > 2.4 || !this.pins.some((p) => hypot(p.vx, p.vz) > 0.25)) this.count()
    }
  }

  private slide(dt: number) {
    if (!this.hit) this.vx += this.bend * this.vz * this.vz * dt
    if (this.turning) this.turned = Math.min(1, this.turned + dt / 0.22)
    // Side on, he drags. Turn too soon and he won't get there.
    const v = hypot(this.vx, this.vz), slow = Math.max(0, 1 - ((this.turned > 0.5 ? 11 : 0.5) * dt) / Math.max(v, 0.01))
    this.vx *= slow; this.vz *= slow
    this.x += this.vx * dt; this.z += this.vz * dt
    const k = this.turned
    this.yaw = this.turning * SIDEWAYS * k * k * (3 - 2 * k) + (1 - k) * (this.vx / Math.max(this.vz, 2))
    this.shove()
    if (Math.abs(this.x) > HALF && this.z < HEAD + 2.4) {
      this.phase = 'gutter'; this.x = Math.sign(this.x) * (HALF + 0.3); this.vx = 0; this.vz = Math.max(this.vz, 6); this.yaw = 0; this.turned = 0
      this.sound('bump'); this.buzz()
      return
    }
    if (this.z > BACK - 0.6 || v < 0.4) this.stop()
  }
  private stop() {
    if (this.z > BACK - 1) { this.sound('splash'); this.burst(this.x, 0.5, -BACK, '#e08a2e', 14); this.burst(this.x, 0.5, -BACK, '#c9542b', 10) }
    else if (!this.hit && this.phase === 'slide') this.say('Turned too soon!')
    this.vx = this.vz = 0; this.phase = 'settle'; this.wait = 0
  }

  /** Winston against the pins. */
  private shove() {
    const fx = sin(this.yaw), fz = cos(this.yaw), heavy = HEAVY + (SPREAD - HEAVY) * this.turned
    for (const p of this.pins) {
      if (p.gone) continue
      const along = clamp((p.x - this.x) * fx + (p.z - this.z) * fz, -BODY, BODY)
      let nx = p.x - this.x - fx * along, nz = p.z - this.z - fz * along
      const d = hypot(nx, nz)
      if (d >= FAT + PIN || d < 1e-6) continue
      nx /= d; nz /= d
      p.x += nx * (FAT + PIN - d); p.z += nz * (FAT + PIN - d)
      const speed = (this.vx - p.vx) * nx + (this.vz - p.vz) * nz
      if (speed <= 0) continue
      const push = (1.55 * speed) / (1 + 1 / heavy)
      this.vx -= (push / heavy) * nx; this.vz -= (push / heavy) * nz
      this.knock(p, push * nx, push * nz)
      if (!this.hit) { this.hit = true; this.buzz() }
    }
  }
  private knock(p: Pin, vx: number, vz: number) {
    p.vx += vx; p.vz += vz
    if (p.down) return
    p.down = true; p.vy = Math.min(4.5, 1 + hypot(vx, vz) * 0.3)
    this.sound('boing')
    this.burst(p.x, 0.7, -p.z, '#fff4dc', 2)
  }
  private movePins(dt: number) {
    for (const p of this.pins) {
      if (!p.down || p.gone) continue
      p.t += dt
      const v = hypot(p.vx, p.vz), slow = Math.max(0, 1 - ((p.y > 0 ? 1.5 : 7) * dt) / Math.max(v, 0.01))
      p.vx *= slow; p.vz *= slow
      p.x += p.vx * dt; p.z += p.vz * dt
      p.vy -= 16 * dt; p.y = Math.max(0, p.y + p.vy * dt)
      if (p.y === 0) p.vy = 0
      // The side boards send pins back in, as they do in a real alley.
      if (Math.abs(p.x) > HALF + 0.5) { p.x = Math.sign(p.x) * (HALF + 0.5); p.vx *= -0.55 }
      if (p.z > BACK) { p.z = BACK; p.vz *= -0.2 }
      // A falling pin reaches further than a standing one.
      const reach = PIN * 2 + Math.min(1, p.t / 0.2) * 0.06
      for (const q of this.pins) {
        if (q.down || q.gone) continue
        let nx = q.x - p.x, nz = q.z - p.z
        const d = hypot(nx, nz)
        if (d >= reach || d < 1e-6) continue
        nx /= d; nz /= d
        const speed = p.vx * nx + p.vz * nz
        if (speed < 0.7) continue
        const push = 0.65 * speed
        p.vx -= push * nx; p.vz -= push * nz
        this.knock(q, push * nx, push * nz)
      }
    }
  }

  /** Adds the roll to the score card. */
  private count() {
    const mine = this.frames[this.up], frame = mine[mine.length - 1], n = this.before - this.standing, all = this.standing === 0
    frame.push(n)
    this.last = n
    this.phase = 'result'; this.wait = 0
    if (marks(frame).endsWith('X')) {
      this.strikes++; this.treats += 3
      const run = this.run(mine)
      this.say(run > 3 ? `${run} strikes in a row!` : run === 3 ? 'Turkey!' : run === 2 ? 'Double!' : 'Strike!')
      this.sound('zoom'); this.buzz(); this.party(26)
    } else if (all) { this.spares++; this.treats += 2; this.say('Spare!'); this.sound('zoom'); this.party(14) }
    else if (Math.abs(this.x) > HALF && !n) { this.say('Gutter dog!'); this.sound('over') }
    else this.say(n ? `${n} pin${n === 1 ? '' : 's'}` : 'Missed!')
    this.sheet = this.write()
    this.score = this.alone ? this.total(0) : Math.max(...this.frames.map((_, i) => this.total(i)))
  }
  private party(n: number) { for (const [x, c] of [[-1, '#ffd23c'], [0, '#1c94a6'], [1, '#e8536f']] as const) this.burst(x, 1.2, -HEAD - 1, c, n / 2) }
  /** Strikes in a row, up to now. */
  private run(mine: number[][]) {
    const all = mine.map(marks).join(' ').split(' ')
    let n = 0
    while (all[all.length - 1 - n] === 'X') n++
    return n
  }
  total(i: number) { return totals(this.frames[i]).at(-1) ?? 0 }

  private next() {
    const mine = this.frames[this.up], over = done(mine[mine.length - 1], mine.length - 1)
    if (over) {
      if (mine.length === FRAMES && this.up === this.frames.length - 1) return this.end('zoom')
      this.up = (this.up + 1) % this.frames.length
      const theirs = this.frames[this.up]
      if (theirs[0].length) theirs.push([])
      if (!this.alone) this.say(`${NAMES[this.up]}’s turn`, true)
    }
    if (over || !this.standing) this.rack()
    else for (const p of this.pins) if (p.down) p.gone = true
    this.phase = 'aim'; this.x = 0; this.z = -BODY; this.yaw = this.turned = this.turning = 0
    this.finger = undefined; this.path = []
    this.sheet = this.write()
  }

  private write(): SheetBox[] {
    const mine = this.frames[this.up], sums = totals(mine)
    return Array.from({ length: FRAMES }, (_, i) => {
      const f = mine[i]
      return { top: f ? marks(f) : '', low: f?.length ? String(sums[i]) : '', now: i === mine.length - 1 }
    })
  }

  hud(): Hud {
    return [[String(this.total(this.up)), this.alone ? 'score' : NAMES[this.up]], [`${this.frame + 1} of ${FRAMES}`, 'frame'], [String(this.standing), 'standing']]
  }
  ending(): Ending {
    if (this.alone) return { title: this.score >= 200 ? 'Top dog!' : this.score >= 120 ? 'Very good boy!' : 'Good boy!', big: String(this.score), detail: `${this.strikes} strike${this.strikes === 1 ? '' : 's'} and ${this.spares} spare${this.spares === 1 ? '' : 's'}.` }
    const all = this.frames.map((_, i) => ({ name: NAMES[i], n: this.total(i) })).sort((a, b) => b.n - a.n), first = all.filter((p) => p.n === all[0].n)
    return { title: first.length > 1 ? 'It’s a draw!' : `${first[0].name} wins!`, big: String(all[0].n), detail: `${all.map((p) => `${p.name} ${p.n}`).join(', ')}.` }
  }
}
