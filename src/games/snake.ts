import { hypot } from '../leaderboard/exact.ts'
import { Rules, type Ending, type Hud, type RuleOptions, type Spot, type Touch } from './rules.ts'
import { Stick } from './stick.ts'
import { Walker } from './walker.ts'

export const PIT = { x: 4.4, z: 7 }
export interface Snack extends Spot { gold: boolean; life: number }
const START = 1.5, GROW = 0.42

/** Winston, but he never stops getting longer. */
export class SnakeRules extends Rules {
  dog = new Walker(0, 4, 0, START)
  snacks: Snack[] = []
  buckets: Spot[] = []
  eaten = 0
  want: Spot = { x: 0, z: -1 }
  private full = START
  private stick = new Stick()
  private goldIn = 9

  constructor(o: RuleOptions = {}) {
    super(o)
    this.snacks.push({ x: 0, z: 0, gold: false, life: Infinity })
    this.say('Drag any way to steer', true)
  }

  protected onPress(p: Touch) { this.stick.press(p) }
  get cm() { return Math.round(46 * this.full) }

  private free(): Spot {
    let best: Spot = { x: 0, z: 0 }, room = -1
    for (let i = 0; i < 14; i++) {
      const p = { x: (this.random() * 2 - 1) * (PIT.x - 0.9), z: (this.random() * 2 - 1) * (PIT.z - 0.9) }
      let d = hypot(p.x - this.dog.x, p.z - this.dog.z) - 0.8
      for (let b = 0; b < this.dog.len; b += 0.4) { const q = this.dog.body(b); d = Math.min(d, hypot(p.x - q.x, p.z - q.z)) }
      for (const s of [...this.snacks, ...this.buckets]) d = Math.min(d, hypot(p.x - s.x, p.z - s.z))
      if (d > room) { room = d; best = p }
      if (d > 1.6) break
    }
    return best
  }

  protected step(dt: number) {
    const { dog } = this
    if (this.over) return
    if (this.finger) this.want = this.stick.read(this.finger) ?? this.want
    else if (this.axis.x || this.axis.z) this.want = { ...this.axis }
    dog.move(dt, this.want, Math.min(5, 3.1 + this.eaten * 0.045), 4.6)
    if (dog.len < this.full) dog.len = Math.min(this.full, dog.len + dt * 1.2)

    this.snacks = this.snacks.filter((s) => {
      s.life -= dt
      const nose = dog.body(-0.35)
      if (hypot(s.x - nose.x, s.z - nose.z) > 0.7) return s.life > 0
      this.eaten++
      this.full += GROW
      this.score += s.gold ? 50 : 10
      if (s.gold) this.treats += 3; else if (this.eaten % 2 === 0) this.treats++
      this.sound(s.gold ? 'zoom' : 'munch')
      if (s.gold) this.say('Golden! +50')
      else if (this.eaten % 10 === 0) this.say(`${this.cm} cm of dog!`)
      this.burst(s.x, 0.5, s.z, s.gold ? '#ffe27a' : '#ffd98a')
      if (this.eaten % 8 === 0 && this.buckets.length < 4) this.buckets.push(this.free())
      return false
    })
    if (!this.snacks.some((s) => !s.gold)) this.snacks.push({ ...this.free(), gold: false, life: Infinity })
    if ((this.goldIn -= dt) < 0) { this.goldIn = 14; this.snacks.push({ ...this.free(), gold: true, life: 6 }) }

    const nose = dog.body(-0.4)
    if (Math.abs(nose.x) > PIT.x || Math.abs(nose.z) > PIT.z) return this.bonk('Bonk!')
    if (this.buckets.some((b) => hypot(b.x - nose.x, b.z - nose.z) < 0.55)) return this.bonk('Bucket!')
    for (let b = 1.5; b < dog.len + 0.1; b += 0.2) {
      const q = dog.body(b)
      if (hypot(q.x - nose.x, q.z - nose.z) < 0.42) return this.bonk('Is that… me?')
    }
  }

  private bonk(text: string) {
    this.say(text); this.sound('bump'); this.buzz()
    this.burst(this.dog.x, 0.8, this.dog.z, '#fff4dc', 12)
    this.dog.v = 0
    this.end()
  }

  hud(): Hud { return [[String(this.score), 'score'], [`${this.cm} cm`, 'of Winston'], [String(this.eaten), 'sausages']] }
  ending(): Ending { return { title: 'All tangled up', big: String(this.score), detail: `${this.cm} cm long after ${this.eaten} sausage${this.eaten === 1 ? '' : 's'}.` } }
}
