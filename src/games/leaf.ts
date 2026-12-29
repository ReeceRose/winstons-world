import { cos, sin } from '../leaderboard/exact.ts'
import { clamp, plural, Rules, type Ending, type Hud, type RuleOptions } from './rules.ts'

const G = 14, ANGLE = 0.92, SPIN = 9.5
export interface Pile { x: number; half: number }

/** Hold to wind up, let go to leap, hold again to flip. x runs along the lawn. */
export class LeafRules extends Rules {
  phase: 'ready' | 'wind' | 'fly' | 'landed' = 'ready'
  /** The middle of Winston. */
  x = 0
  y = 0
  vx = 0
  vy = 0
  /** 0 to 1 and back again while winding up. */
  power = 0
  spin = 0
  pile: Pile = { x: 6, half: 1.7 }
  leaps = 0
  lives = 3
  streak = 0
  best = 0
  /** Leaves in the air after a good landing. */
  puff = 0
  private wound = 0
  private wait = 0
  private holding = false

  constructor(o: RuleOptions = {}) {
    super(o)
    this.say('Hold to wind up, let go to leap', true)
  }

  protected onPress() { this.act(true) }
  protected onRelease() { this.act(false) }
  act(down: boolean) {
    if (this.over || down === this.holding) return
    this.holding = down
    if (down && this.phase === 'ready') { this.phase = 'wind'; this.wound = 0; this.power = 0 }
    else if (!down && this.phase === 'wind') this.leap(this.power)
  }

  static speed(power: number) { return 6 + power * 9.5 }
  /** How far a leap goes. */
  static reach(power: number) { const v = LeafRules.speed(power); return (v * v * sin(2 * ANGLE)) / G }

  leap(power: number) {
    const v = LeafRules.speed(power)
    this.vx = v * cos(ANGLE); this.vy = v * sin(ANGLE); this.spin = 0
    this.phase = 'fly'
    this.sound('jump'); this.sound('bark')
    if (this.leaps === 2) this.say('Hold in the air to flip', true)
  }

  protected step(dt: number) {
    this.puff = Math.max(0, this.puff - dt)
    if (this.phase === 'wind') { this.wound += dt / 1.05; this.power = 1 - Math.abs((this.wound % 2) - 1) }
    if (this.phase === 'fly') {
      this.x += this.vx * dt; this.vy -= G * dt; this.y += this.vy * dt
      if (this.holding) this.spin += SPIN * dt
      if (this.y <= 0) this.landed()
    }
    if (this.phase === 'landed' && (this.wait -= dt) <= 0 && !this.over) this.next()
  }

  private landed() {
    this.y = 0; this.phase = 'landed'; this.wait = 1.25; this.leaps++
    const { pile } = this, off = Math.abs(this.x - pile.x)
    const flips = Math.round(this.spin / (Math.PI * 2)), tilt = Math.abs(this.spin - flips * Math.PI * 2)
    if (off > pile.half + 0.35) {
      this.lives--; this.streak = 0
      this.say(this.x < pile.x ? 'Too short!' : 'Too far!'); this.sound('bump'); this.buzz()
      this.burst(this.x, 0.2, 0, '#8fbf5f', 8)
      if (!this.lives) this.end()
      return
    }
    const middle = off < pile.half * 0.3, clean = tilt < 0.75
    this.streak++
    let points = 50 + Math.round(clamp(1 - off / pile.half, 0, 1) * 50)
    if (flips) points += clean ? flips * 75 : 0
    points += Math.min(5, this.streak - 1) * 10
    this.score += points; this.best = Math.max(this.best, points)
    this.treats += 1 + (clean ? flips : 0) + (middle ? 1 : 0)
    this.puff = 1.25
    for (const c of ['#d9742c', '#e6a53c', '#b8452a']) this.burst(this.x, 0.6, 0, c, 14)
    this.say(flips && clean ? `${flips > 1 ? `${flips} flips` : 'Flip'}! +${points}` : flips ? `Upside down! +${points}` : middle ? `Bullseye! +${points}` : `Fwump! +${points}`)
    this.sound(middle || (flips && clean) ? 'zoom' : 'dig')
  }

  private next() {
    const n = this.leaps, k = Math.min(1, n / 14)
    this.x = clamp(this.x, this.pile.x - this.pile.half, this.pile.x + this.pile.half)
    this.spin = 0; this.power = 0; this.holding = false
    const half = 1.7 - k * 0.8, far = 4.2 + this.random() * (3 + k * 7)
    this.pile = { x: this.x + clamp(far, half + 2.6, 14.5), half }
    this.phase = 'ready'
  }

  /** Early leaps show where he would land. */
  get hint() { return this.leaps < 3 }
  hud(): Hud { return [[String(this.score), 'score'], [String(this.leaps), 'leaps'], ['♥'.repeat(this.lives) || '0', 'tries left']] }
  ending(): Ending { return { title: 'Leaves everywhere', big: String(this.score), detail: `${plural(this.leaps, 'leap')}. Best one: ${this.best} points.` } }
}
