import { plural, Rules, type Ending, type Hud, type RuleOptions } from './rules.ts'

/** Seconds per half beat. */
export const STEP = 60 / 112 / 2
/** How long a toy is in the air before it lands. */
export const AIR = STEP * 6
const PERFECT = 0.075, GOOD = 0.16
/** Which half beats have a toy, one bar of eight at a time, from easy to hard. */
const BARS = [
  ['x...x...', 'x...x...', 'x...x.x.', 'x...x...'],
  ['x.x.x...', 'x...x.x.', 'x.x.x.x.', 'x.x.x...'],
  ['x.x.xx..', 'x..x..x.', 'x.x.x.x.', 'xx..x.x.'],
  ['x.xxx.x.', 'xx.xx.x.', 'x..x..xx', 'x.x.xxx.'],
]
const REPEATS = 2
const CHORDS = [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]]
const TUNE = [24, 26, 28, 31, 28, 31, 33, 31, 33, 31, 28, 26, 24, 28, 26, 28, 29, 31, 33, 29, 31, 33, 36, 33, 31, 29, 26, 23, 26, 29, 31, 35]
export interface Toy { at: number; step: number; look: number; side: number; hit?: 'perfect' | 'good' | 'miss'; hitAt: number }

export function chart(random: () => number): Toy[] {
  const toys: Toy[] = []
  let step = 16
  for (const part of BARS) for (let r = 0; r < REPEATS; r++) for (const bar of part) {
    for (let i = 0; i < 8; i++) if (bar[i] === 'x') toys.push({ at: (step + i) * STEP, step: step + i, look: Math.floor(random() * 4), side: random() * 2 - 1, hitAt: 0 })
    step += 8
  }
  return toys
}

/** Tap as each toy lands. The tune only plays if he splashes in time. */
export class PoolRules extends Rules {
  toys: Toy[]
  combo = 0
  top = 0
  hits = 0
  perfect = 0
  /** 1 at the moment of a splash, fading to 0. */
  splash = 0
  private step8 = -1
  private stop: number

  constructor(o: RuleOptions = {}) {
    super(o)
    this.toys = chart(this.random)
    this.stop = this.toys[this.toys.length - 1].at + 1.6
    this.say('Tap when the ring closes', true)
  }

  get beat() { return this.t / STEP }
  protected onPress() { this.tap() }
  act(down: boolean) { if (down) this.tap() }

  tap() {
    if (this.over) return
    this.splash = 1
    let best: Toy | undefined
    for (const n of this.toys) if (!n.hit && Math.abs(n.at - this.t) < GOOD && (!best || Math.abs(n.at - this.t) < Math.abs(best.at - this.t))) best = n
    if (!best) { this.sound('dig'); if (this.t > 16 * STEP) this.combo = 0; return }
    const good = Math.abs(best.at - this.t) < PERFECT
    best.hit = good ? 'perfect' : 'good'; best.hitAt = this.t
    this.hits++; if (good) this.perfect++
    this.combo++; this.top = Math.max(this.top, this.combo)
    this.score += (good ? 20 : 10) * this.times
    if (this.combo % 20 === 0) { this.treats += 3; this.say(`${this.combo} in a row!`); this.sound('zoom') }
    this.note(TUNE[best.step % 32], true); this.sound('splash')
    this.burst(best.side * 0.8, 0.5, -0.9, good ? '#ffffff' : '#a9e2f3', good ? 9 : 4)
  }

  get times() { return Math.min(4, 1 + Math.floor(this.combo / 10)) }

  protected step(dt: number) {
    this.splash = Math.max(0, this.splash - dt * 4)
    const s = Math.floor(this.beat)
    if (s !== this.step8 && !this.over) {
      this.step8 = s
      const chord = CHORDS[Math.floor(s / 8) % 4]
      if (s % 4 === 0) this.note(chord[0] - 12)
      if (s % 4 === 2) for (const n of chord) this.note(n + 12)
    }
    for (const n of this.toys) if (!n.hit && this.t > n.at + GOOD) { n.hit = 'miss'; n.hitAt = this.t; this.combo = 0 }
    if (this.t > this.stop && !this.over) { this.treats += Math.floor(this.hits / 12); this.end('zoom') }
  }

  hud(): Hud { return [[String(this.score), 'score'], [String(this.combo), 'in a row'], [`×${this.times}`, 'points']] }
  ending(): Ending {
    const p = Math.round((this.hits / this.toys.length) * 100)
    return { title: p === 100 ? 'Flawless splashing!' : p > 75 ? 'Splash hit!' : 'Good and wet', big: String(this.score), detail: `${p}% in time, ${this.perfect} perfect. Best run: ${plural(this.top, 'splash').replace('splashs', 'splashes')}.` }
  }
}
