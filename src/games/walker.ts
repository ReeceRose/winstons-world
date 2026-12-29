import { atan2, cos, hypot, sin } from '../leaderboard/exact.ts'
import type { Spot } from './rules.ts'

const GAP = 0.06

/** Winston on the ground. His body follows exactly where his chest has been, so he bends round corners. */
export class Walker {
  x: number
  z: number
  /** 0 faces away from the camera. Matches a turn about the y axis in the renderer. */
  heading: number
  v = 0
  len: number
  phase = 0
  /** Newest first. `s` is the distance travelled when he was there. */
  private trail: (Spot & { s: number })[] = []
  private s = 0

  constructor(x: number, z: number, heading = 0, len = 1.7) {
    this.x = x; this.z = z; this.heading = heading; this.len = len
    this.straighten()
  }

  /** Puts his body in a straight line behind him. */
  straighten() {
    const bx = sin(this.heading), bz = cos(this.heading)
    this.trail = Array.from({ length: 80 }, (_, i) => ({ x: this.x + bx * i * 0.25, z: this.z + bz * i * 0.25, s: this.s - i * 0.25 }))
  }

  /** want is a direction whose length, up to 1, is how fast to go. turn is in radians a second. */
  move(dt: number, want: Spot, top: number, turn: number) {
    const size = hypot(want.x, want.z), go = Math.min(1, size)
    if (size > 0.05) {
      let gap = atan2(-want.x, -want.z) - this.heading
      gap = atan2(sin(gap), cos(gap))
      this.heading += Math.max(-turn * dt, Math.min(turn * dt, gap))
    }
    this.v += (go * top - this.v) * Math.min(1, dt * 9)
    if (this.v < 0.02) { this.v = 0; return }
    this.shift(-sin(this.heading) * this.v * dt, -cos(this.heading) * this.v * dt)
    this.phase += this.v * dt * 4.2
  }

  shift(dx: number, dz: number) {
    this.x += dx; this.z += dz
    const [a, b] = this.trail
    this.s = b.s + hypot(this.x - b.x, this.z - b.z)
    if (this.s - b.s > GAP) this.trail.unshift({ x: this.x, z: this.z, s: this.s })
    else { a.x = this.x; a.z = this.z; a.s = this.s }
    while (this.trail.length > 3 && this.trail[this.trail.length - 2].s < this.s - this.len - 2) this.trail.pop()
  }

  /** Where his body is, some distance behind his chest. */
  body(behind: number): Spot {
    if (behind <= 0) return { x: this.x + sin(this.heading) * behind, z: this.z + cos(this.heading) * behind }
    const want = this.s - behind, { trail } = this
    let lo = 0, hi = trail.length - 1
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (trail[m].s > want) lo = m; else hi = m }
    const a = trail[lo], b = trail[hi], k = a.s === b.s ? 0 : (a.s - want) / (a.s - b.s)
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }
  }

  /** Pushes him out of a round thing. True if he was touching it. */
  avoid(o: Spot, r: number) {
    const dx = this.x - o.x, dz = this.z - o.z, d = hypot(dx, dz) || 0.001
    if (d >= r) return false
    this.shift((dx / d) * (r - d), (dz / d) * (r - d))
    return true
  }
}

/** Run towards a finger, or whichever way the arrow keys point. */
export function steer(w: Spot, finger: Spot | undefined, axis: Spot): Spot {
  if (!finger) return axis
  const x = finger.x - w.x, z = finger.z - w.z, d = hypot(x, z)
  return d < 0.35 ? { x: 0, z: 0 } : { x: (x / d) * Math.min(1, d / 1.2), z: (z / d) * Math.min(1, d / 1.2) }
}
