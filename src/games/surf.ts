import { PAY } from './pay.ts'
import { exp } from '../leaderboard/exact.ts'
import { clamp, plural, Rules, type Ending, type Hud, type RuleOptions } from './rules.ts'

export const SEA = 4.2
export interface Floater { kind: 'rock' | 'buoy' | 'jelly' | 'sausage' | 'bone' | 'ramp'; x: number; z: number; r: number; used: boolean; look: number }
const BASE = 1.4, GROW = 0.4

/** Balance on a surfboard. Longer is steadier, but slower to turn. z counts up the further he goes. */
export class SurfRules extends Rules {
  x = 0
  z = 0
  h = 0
  vh = 0
  v = 7
  /** How far he is leaning, -1 to 1. Leaning steers. */
  lean = 0
  /** 0 is steady. At 1 he falls in. */
  wobble = 0
  /** Turns in the air, in radians. */
  spin = 0
  sausages = 0
  len = BASE
  safe = 0
  things: Floater[] = []
  private next = 18
  private path = 0

  constructor(o: RuleOptions = {}) {
    super(o)
    this.say('Slide side to side to lean', true)
  }

  get steady() { return 1 + this.sausages * 0.28 }

  protected step(dt: number) {
    this.len += (BASE + this.sausages * GROW - this.len) * Math.min(1, dt * 5)
    if (this.over) { this.v *= exp(-dt * 2.5); this.z += this.v * dt; this.h = Math.max(-0.75, this.h - dt * 2); return }
    this.safe = Math.max(0, this.safe - dt)
    this.v = Math.min(15, 7 + this.z / 90)
    this.z += this.v * dt
    this.score += this.v * dt

    const want = this.finger ? clamp((this.finger.sx * SEA * 1.1 - this.x) * 0.9, -1, 1) : this.axis.x
    const before = this.lean, air = this.h > 0
    if (air) {
      this.vh -= 13 * dt; this.h += this.vh * dt
      this.spin += want * 7.5 * dt
      if (this.h <= 0) this.touchDown()
    } else {
      this.lean += (want - this.lean) * Math.min(1, dt * (7.5 / Math.sqrt(this.steady)))
      this.x += this.lean * 6.2 * dt
      // Throwing his weight about is what tips him. Chop adds more as it gets faster.
      const chop = 0.035 + this.z / 9000
      this.wobble += (Math.abs(this.lean - before) * 0.3 + (Math.abs(this.lean) > 0.75 ? 0.18 : 0) * dt + chop * dt) / this.steady
      this.wobble = Math.max(0, this.wobble - dt * (Math.abs(this.lean) < 0.35 ? 0.3 : 0.05))
      if (Math.abs(this.x) > SEA) { this.x = Math.sign(this.x) * SEA; this.lean *= 0.5 }
    }

    while (this.next < this.z + 75) this.fill()
    for (const f of this.things) {
      if (f.used || Math.abs(f.x - this.x) > f.r + 0.35) continue
      const ahead = f.z - this.z
      if (ahead > 0.9 || ahead < -(f.kind === 'ramp' ? 0.4 : this.len * 0.6)) continue
      if (f.kind === 'ramp') { if (!air) { f.used = true; this.vh = 6.2; this.h = 0.01; this.spin = 0; this.sound('jump') } continue }
      if (this.h > 0.9) continue
      if (f.kind === 'sausage') { f.used = true; this.sausages = Math.min(8, this.sausages + 1); this.score += 25; this.wobble *= 0.5; this.sound('munch'); this.say('Longer! Steadier'); this.burst(f.x, 0.8, -f.z, '#ffd98a') }
      else if (f.kind === 'bone') { f.used = true; this.treats++; this.score += 5; this.sound('treat') }
      else if (this.safe <= 0) this.hit(f)
    }
    this.things = this.things.filter((f) => f.z > this.z - 8 && !(f.used && (f.kind === 'sausage' || f.kind === 'bone')))
    if (this.wobble >= 1) this.wipeOut('Wobbled off!')
  }

  private hit(f: Floater) {
    f.used = true
    this.sound('bump'); this.buzz()
    if (f.kind === 'jelly') { this.wobble += 0.45 / Math.sqrt(this.steady); this.say('Wibbly jelly!'); this.safe = 0.5; return }
    if (this.sausages < 2) return this.wipeOut('Wipe-out!')
    this.sausages -= 2; this.safe = 1.4; this.wobble = Math.min(0.6, this.wobble + 0.2)
    this.say('−2 sausages'); this.burst(this.x, 0.5, -this.z, '#dff5fb', 14)
  }

  private touchDown() {
    this.h = 0; this.vh = 0
    const turns = Math.round(Math.abs(this.spin) / (Math.PI * 2)), off = Math.abs(Math.abs(this.spin) - turns * Math.PI * 2)
    this.sound('splash'); this.burst(this.x, 0.2, -this.z, '#dff5fb', 12)
    if (turns && off < 1.1) { const p = turns * 100; this.score += p; this.treats += 2 * turns; this.wobble *= 0.4; this.say(`${turns > 1 ? `${turns} spins` : 'Spin'}! +${p}`); this.sound('zoom') }
    else if (off > 1.1) { this.wobble += 0.42 / Math.sqrt(this.steady); this.say('Wobbly landing') }
    else { this.score += 20 }
    this.spin = 0
  }

  private wipeOut(text: string) {
    this.say(text); this.sound('splash'); this.buzz()
    this.burst(this.x, 0.4, -this.z, '#dff5fb', 24)
    this.end()
  }

  /** One row of things. There is always a clear way through, close to the last one. */
  private fill() {
    const z = this.next, add = (kind: Floater['kind'], x: number, dz = 0, r = 0.6) => this.things.push({ kind, x, z: z + dz, r, used: false, look: this.random() })
    this.path = clamp(this.path + (this.random() * 2 - 1) * 3.2, -SEA + 0.9, SEA - 0.9)
    const roll = this.random(), hard = Math.min(1, z / 700)
    if (roll < 0.14 && z > 40) add('ramp', this.path, 0, 1.1)
    else {
      for (let x = -SEA + 0.4; x <= SEA; x += 1.7) {
        if (Math.abs(x - this.path) < 1.75 || this.random() > 0.42 + hard * 0.33) continue
        const k = this.random()
        add(k < 0.45 ? 'rock' : k < 0.72 ? 'buoy' : 'jelly', x, this.random() * 1.5, k < 0.45 ? 0.7 : 0.45)
      }
      if (roll > 0.8) add('sausage', this.path)
      else for (let i = 0; i < 3; i++) add('bone', this.path, i * 1.3, 0.5)
    }
    this.next += 13 - hard * 2 + this.random() * 4
  }

  hud(): Hud { return [[String(Math.floor(this.score)), 'score'], [`${Math.round((1 - clamp(this.wobble, 0, 1)) * 100)}%`, 'balance'], [String(this.treats * PAY.surf), 'treats']] }
  ending(): Ending { return { title: 'Soggy doggy', big: String(Math.floor(this.score)), detail: `Surfed ${Math.floor(this.z)} m with ${plural(this.sausages, 'sausage')} aboard.` } }
}
