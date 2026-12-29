import { exp } from '../leaderboard/exact.ts'
import { clamp, Rules, type Ending, type Hud, type RuleOptions, type Touch } from './rules.ts'

export const HALF = 4.4
export const THROWS = 6
const G = 15
export interface Hazard { kind: 'puddle' | 'dog'; x: number; z: number; r: number; hit: boolean; look: number }

/** Flick to throw, then steer Winston under the ball. z counts up the further he goes. */
export class FetchRules extends Rules {
  phase: 'aim' | 'chase' | 'caught' | 'lost' = 'aim'
  x = 0
  z = 0
  v = 0
  side = 0
  gait = 0
  ball = { x: 0.7, y: 0.5, z: 1.2, vx: 0, vy: 0, vz: 0 }
  bounces = 0
  throwNo = 1
  hazards: Hazard[] = []
  /** Comes for the ball if it is left lying about. */
  gull?: { x: number; y: number; z: number; has: boolean }
  /** Where the ball will next land. */
  land?: { x: number; z: number }
  caught = 0
  charge = 0
  longest = 0
  private start = 0
  private from?: Touch
  private fromT = 0
  private wait = 0
  private slow = 0
  private flown = 0
  private lying = 0
  private charging = false

  constructor(o: RuleOptions = {}) {
    super(o)
    this.say('Flick up to throw', true)
  }

  protected onPress(p: Touch) { if (this.phase === 'aim') { this.from = p; this.fromT = this.t } }
  protected onRelease(p: Touch) {
    if (this.phase !== 'aim' || !this.from) return
    const up = p.sy - this.from.sy, across = p.sx - this.from.sx, secs = Math.max(0.05, this.t - this.fromT)
    this.from = undefined
    if (up < 0.12) { this.say('Flick up to throw', true); return }
    this.throw(clamp((up / secs) * 0.16 + up * 0.35, 0.15, 1), clamp(across / up, -1, 1))
  }
  act(down: boolean) {
    if (this.phase !== 'aim') return
    if (down) { this.charging = true; this.charge = 0 } else if (this.charging) { this.charging = false; this.throw(Math.max(0.15, this.charge), this.axis.x * 0.6) }
  }

  /** power runs from 0 to 1. aim is how far to the side, from -1 to 1. */
  throw(power: number, aim: number) {
    // Winston can just get under a hard throw if nothing slows him down. Later ones need a bounce.
    const b = this.ball, far = 7 + power * (2.2 + this.throwNo * 0.22)
    Object.assign(b, { y: 1.2, vx: aim * 3 + (this.random() - 0.5) * 2.4, vy: 9 + power * 4, vz: far })
    this.phase = 'chase'; this.bounces = 0; this.flown = 0; this.start = this.z; this.lying = 0; this.charge = 0; this.wait = 0
    this.finger = undefined
    this.hazards = []
    this.predict()
    const n = 1 + this.throwNo, land = this.land!, run = land.z - this.z
    for (let i = 0; i < n; i++) {
      const kind = this.throwNo > 1 && this.random() < 0.45 ? 'dog' : 'puddle', z = this.z + 5 + ((i + this.random() * 0.6) / n) * run
      let x = (this.random() * 2 - 1) * (HALF - 0.8)
      // Never right where the ball comes down.
      if (Math.abs(z - land.z) < 2.5 && Math.abs(x - land.x) < 1.8) x = land.x + (land.x > 0 ? -1.8 : 1.8)
      this.hazards.push({ kind, x, z, r: 0.8, hit: false, look: this.random() })
    }
    this.sound('jump'); this.sound('bark')
    if (this.throwNo === 1) this.say('Drag to steer under it', true)
  }

  private predict() {
    const b = this.ball, t = (b.vy + Math.sqrt(Math.max(0, b.vy * b.vy + 2 * G * b.y))) / G
    this.land = b.vy === 0 && b.y < 0.2 ? undefined : { x: this.fold(b.x + b.vx * t), z: b.z + b.vz * t }
  }
  /** Allows for the speed lost bouncing off a fence. */
  private fold(x: number) { const over = Math.abs(x) - HALF; return over > 0 ? Math.sign(x) * (HALF - over * 0.7) : x }

  protected step(dt: number) {
    const b = this.ball
    if (this.charging) this.charge = Math.abs(((this.t * 0.9 + 1) % 2) - 1)
    if (this.phase === 'aim') { this.v = 0; b.x = this.x + 0.75; b.z = this.z + 1.1; b.y = 0.7 + this.charge * 0.8; return }
    if (this.phase === 'caught' || this.phase === 'lost') {
      this.v *= exp(-dt * 5); this.z += this.v * dt; this.gait += this.v * dt * 4.2; this.side = 0
      if (this.phase === 'caught') Object.assign(b, { x: this.x, y: 0.95, z: this.z + 0.85 })
      else if (this.gull) { this.gull.y += dt * 5; this.gull.z += dt * 6; Object.assign(b, { x: this.gull.x, y: this.gull.y - 0.3, z: this.gull.z }) }
      if ((this.wait -= dt) > 0 || this.over) return
      if (this.throwNo >= THROWS) return this.end('zoom')
      this.throwNo++; this.phase = 'aim'; this.gull = undefined; this.land = undefined; this.hazards = []
      this.finger = undefined
      return
    }

    // The ball.
    this.flown += dt
    b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt
    if (Math.abs(b.x) > HALF) { b.x = Math.sign(b.x) * HALF; b.vx *= -0.7 }
    if (b.y > 0.17 || b.vy > 0) b.vy -= G * dt
    if (b.y <= 0.17 && b.vy <= 0) {
      b.y = 0.17
      if (b.vy < -1.6) { b.vy *= -0.64; b.vz *= 0.8; b.vx *= 0.8; this.bounces++; this.sound('boing'); this.predict() }
      else { b.vy = 0; b.vz *= exp(-dt * 1.2); b.vx *= exp(-dt * 1.2); this.lying += dt; this.land = undefined }
    }

    // Winston runs by himself. The player only steers.
    this.slow = Math.max(0, this.slow - dt)
    const gap = b.z - this.z - 0.7
    const top = this.slow > 0 ? 3.5 : 11.5
    this.v += (clamp(gap * 5 + b.vz, 0, top) - this.v) * Math.min(1, dt * 4)
    this.z += this.v * dt
    this.gait += this.v * dt * 3.2
    const want = this.finger ? this.finger.sx * HALF * 1.15 : this.x + this.axis.x * 2
    const move = clamp((clamp(want, -HALF, HALF) - this.x) * 9, -7.5, 7.5)
    this.side += (move - this.side) * Math.min(1, dt * 12)
    this.x += this.side * dt
    for (const h of this.hazards) {
      if (h.hit || Math.abs(h.z - this.z) > 0.9 || Math.abs(h.x - this.x) > h.r) continue
      h.hit = true
      if (h.kind === 'puddle') { this.slow = 0.7; this.sound('splash'); this.say('Splosh!'); this.burst(h.x, 0.2, -h.z, '#a9e2f3', 12) }
      else { this.slow = 1; this.v = 1; this.sound('bark'); this.say('Sniff sniff'); this.buzz() }
    }

    // Not straight off the launcher.
    if (this.flown > 0.6 && Math.abs(b.x - this.x) < 0.85 && Math.abs(b.z - this.z - 0.6) < 0.95 && b.y < 1.45) return this.grab()
    if (this.lying > 1.4 && !this.gull) { this.gull = { x: b.x - 7, y: 6, z: b.z + 5, has: false }; this.say('Watch out for the gull!') }
    if (this.gull) {
      const g = this.gull, dx = b.x - g.x, dy = b.y + 0.3 - g.y, dz = b.z - g.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz)
      if (d < 0.4) { g.has = true; this.phase = 'lost'; this.wait = 1.5; this.say('Oi! Gull got it'); this.sound('squeak'); return }
      const s = Math.min(1, (6 * dt) / d)
      g.x += dx * s; g.y += dy * s; g.z += dz * s
    }
  }

  private grab() {
    const metres = Math.round(this.z - this.start), times = this.bounces === 0 ? 3 : this.bounces === 1 ? 2 : 1
    const points = metres * times
    this.phase = 'caught'; this.wait = 1.3; this.gull = undefined; this.land = undefined
    this.caught++; this.score += points; this.treats += times
    this.longest = Math.max(this.longest, metres)
    this.say(times === 3 ? `Full catch! ${metres} m ×3` : times === 2 ? `One bounce! ${metres} m ×2` : `Got it! ${metres} m`)
    this.sound(times > 1 ? 'zoom' : 'munch')
    this.burst(this.x, 1, -this.z - 0.8, '#f3c622', 6 * times)
  }

  hud(): Hud { return [[String(this.score), 'score'], [`${Math.min(this.throwNo, THROWS)} of ${THROWS}`, 'throw'], [this.phase === 'chase' ? `×${this.bounces === 0 ? 3 : this.bounces === 1 ? 2 : 1}` : String(this.caught), this.phase === 'chase' ? 'if caught' : 'catches']] }
  ending(): Ending { return { title: this.caught === THROWS ? 'Very good boy!' : 'Good boy!', big: String(this.score), detail: `${this.caught} of ${THROWS} caught. Longest fetch ${this.longest} m.` } }
}
