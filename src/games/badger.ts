import { hypot } from '../leaderboard/exact.ts'
import { clamp, plural, Rules, type Ending, type Hud, type RuleOptions, type Spot } from './rules.ts'

export const HOLES: Spot[] = [-3.6, -1.2, 1.2, 3.6].flatMap((z) => [-2.4, 0, 2.4].map((x) => ({ x, z })))
const HOME = 5.8
export type PopKind = 'badger' | 'helmet' | 'gold' | 'hedgehog'
export interface Pop { hole: number; kind: PopKind; /** Seconds since it started to rise. */ t: number; stay: number; taps: number; /** Set when booped or gone home. */ out?: 'booped' | 'fled'; outT: number }

/** Badgers are after the sausages. Boop them back down, but leave the hedgehogs be. */
export class BadgerRules extends Rules {
  pops: Pop[] = []
  sausages = 5
  combo = 0
  booped = 0
  /** Where Winston is, and the hole he is leaping at. */
  dog = { x: 0, z: HOME, fromX: 0, fromZ: HOME, toX: 0, toZ: HOME, k: 1, heading: 0 }
  /** For the keyboard. */
  cursor = 7
  keys = false
  private next = 0.8
  private moved = false
  private rest = 0

  constructor(o: RuleOptions = {}) {
    super(o)
    this.say('Tap badgers. Not hedgehogs!', true)
  }

  protected onPress(p: Spot) {
    this.keys = false
    let best = 0
    HOLES.forEach((h, i) => { if (hypot(h.x - p.x, (h.z - p.z - 0.35) * 0.8) < hypot(HOLES[best].x - p.x, (HOLES[best].z - p.z - 0.35) * 0.8)) best = i })
    if (hypot(HOLES[best].x - p.x, HOLES[best].z - p.z) < 1.9) this.boop(best)
  }
  act(down: boolean) { if (down && !this.over) { this.keys = true; this.boop(this.cursor) } }

  boop(hole: number) {
    if (this.over) return
    const h = HOLES[hole], d = this.dog
    Object.assign(d, { fromX: d.x, fromZ: d.z, toX: h.x, toZ: h.z + 1.05, k: 0 })
    this.rest = 0
    d.heading = clamp((d.fromX - d.toX) * 0.2, -0.5, 0.5)
    const p = this.pops.find((q) => q.hole === hole && !q.out)
    if (!p) { this.sound('dig'); this.combo = 0; return }
    if (p.kind === 'hedgehog') {
      p.out = 'booped'; this.combo = 0
      this.lose('Ouch! Prickly'); this.sound('bark')
      return
    }
    if (--p.taps > 0) { this.sound('bump'); this.burst(h.x, 0.9, h.z, '#c8d2da', 5); return }
    p.out = 'booped'
    this.booped++; this.combo++
    const points = (p.kind === 'gold' ? 50 : p.kind === 'helmet' ? 20 : 10) * this.times
    this.score += points
    if (p.kind === 'gold') { this.treats += 3; this.say(`Golden badger! +${points}`); this.sound('zoom') } else this.sound('squeak')
    if (this.booped % 6 === 0) this.treats++
    if (this.combo % 10 === 0) this.say(`${this.combo} boops!`)
    this.burst(h.x, 0.8, h.z, p.kind === 'gold' ? '#ffe27a' : '#fff4dc', 7)
  }

  get times() { return Math.min(5, 1 + Math.floor(this.combo / 8)) }
  private lose(text: string) {
    this.sausages--
    this.say(text); this.buzz()
    if (this.sausages <= 0) this.end()
  }

  protected step(dt: number) {
    const d = this.dog
    d.k = Math.min(1, d.k + dt / 0.14)
    // Back to guarding the sausages, so he never hides a hole for long.
    if (d.k === 1 && d.toZ !== HOME && (this.rest += dt) > 0.4) Object.assign(d, { fromX: d.x, fromZ: d.z, toX: 0, toZ: HOME, k: 0, heading: 0 })
    const e = 1 - (1 - d.k) * (1 - d.k)
    d.x = d.fromX + (d.toX - d.fromX) * e; d.z = d.fromZ + (d.toZ - d.fromZ) * e
    if (this.axis.x || this.axis.z) {
      if (!this.moved) { const c = this.cursor % 3, r = Math.floor(this.cursor / 3); this.cursor = clamp(r + Math.sign(this.axis.z), 0, 3) * 3 + clamp(c + Math.sign(this.axis.x), 0, 2) }
      this.moved = this.keys = true
    } else this.moved = false

    for (const p of this.pops) {
      if (p.out) { p.outT += dt; continue }
      if ((p.t += dt) < p.stay || this.over) continue
      p.out = 'fled'
      if (p.kind === 'badger' || p.kind === 'helmet') { this.combo = 0; this.lose('Badger got a sausage!'); this.sound('bump') }
    }
    this.pops = this.pops.filter((p) => p.outT < 0.35)
    if (this.over || (this.next -= dt) > 0) return
    const hard = Math.min(1, this.t / 75)
    this.next = 1.05 - hard * 0.62 + this.random() * 0.25
    const free = HOLES.map((_, i) => i).filter((i) => !this.pops.some((p) => p.hole === i))
    if (this.pops.filter((p) => !p.out).length > 2 + hard * 3 || !free.length) return
    const n = this.random()
    const kind: PopKind = n < 0.05 ? 'gold' : n < 0.05 + 0.1 + hard * 0.12 ? 'hedgehog' : n < 0.17 + hard * 0.33 && this.t > 15 ? 'helmet' : 'badger'
    this.pops.push({ hole: this.pick(free), kind, t: 0, stay: (kind === 'gold' ? 1.1 : 2.1) - hard * (kind === 'gold' ? 0.3 : 0.85) + (kind === 'helmet' ? 0.35 : 0), taps: kind === 'helmet' ? 2 : 1, outT: 0 })
  }

  hud(): Hud { return [[String(this.score), 'score'], [`×${this.times}`, `${this.combo} in a row`], [String(this.sausages), 'sausages']] }
  ending(): Ending { return { title: 'The badgers feast', big: String(this.score), detail: `${plural(this.booped, 'badger')} booped before the sausages ran out.` } }
}
