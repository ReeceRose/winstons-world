import { cos, hypot, sin } from '../leaderboard/exact.ts'
import { clamp, plural, Rules, type Ending, type Hud, type RuleOptions, type Spot } from './rules.ts'

/** How far along his body each spot is from his chest, in metres. Behind him is positive. */
export const SPOTS = { ear: -0.3, tummy: 0.95, bum: 2.05 }
export type Place = keyof typeof SPOTS
export const PLACES = Object.keys(SPOTS) as Place[]
/** Where he drops the ball, in front of his chest. */
export const NOSE = 1.4
/** He chases throws to about here. */
export const FAR = -10
/** Seconds each part takes. A poke takes a moment to sink in. */
export const TIMES = { sink: 0.16, bluff: 0.75, dodge: 0.8, got: 0.35, away: 0.75, back: 0.85 }
const START = 20, REACH = 1.05
/** Poked this often in the same place, he stops falling for it. */
const WISE = 3

/**
 * stare: he is watching you. sink: he has felt a poke. look: he is looking somewhere else.
 * offer: he has nudged the ball over, and will let you take it.
 * dodge: he snatched the ball first. got: you have it. away and back: he is fetching it.
 */
export type Phase = 'stare' | 'sink' | 'look' | 'offer' | 'dodge' | 'got' | 'away' | 'back' | 'dinner'
interface Stand extends Spot { heading: number; /** Which way he faces: 1 is right. */ side: 1 | -1 }

/** He brings the ball back, but he won't let go of it. Distract him, then grab it. */
export class DropRules extends Rules {
  phase: Phase = 'back'
  /** Seconds in this phase. */
  at = 0
  /** Seconds until dinner. Stops while he is fetching. */
  left = START
  balls = 0
  streak = 0
  bestStreak = 0
  dog: Stand
  from: Stand
  to: Stand
  /** What he is looking at. */
  lure: Place | 'squirrel' = 'bum'
  /** He took the ball round with him. */
  bluff = false
  /** He felt the poke, but he isn't falling for it. */
  ignored = false
  /** Seconds he will look away for, or leave the ball for you. */
  span = 0
  /** Your hand: where it last went, and how long ago. */
  hand = { x: 0, z: 0, t: 9, grab: false }
  bored: Record<Place, number> = { ear: 0, tummy: 0, bum: 0 }
  /** Seconds of staring until something happens by itself. */
  private next = 3
  private keyed = false

  constructor(o: RuleOptions = {}) {
    super(o)
    this.to = this.stand()
    this.from = { x: 0, z: FAR, heading: Math.PI, side: this.to.side }
    this.dog = { ...this.from }
    this.say('Poke him. When he looks round, grab the ball!', true)
  }

  /** Somewhere new to stand, with all of him in reach. */
  private stand(last?: Stand): Stand {
    const side = last ? (last.side === 1 ? -1 : 1) : this.random() < 0.5 ? -1 : 1
    const heading = -side * (2.05 + this.random() * 0.3), ahead = { x: -sin(heading), z: -cos(heading) }
    return { x: ahead.x * 0.5 + this.random() * 0.4 - 0.2, z: ahead.z * 0.5 + this.random() * 0.8 - 0.4, heading, side }
  }

  /** A point along him, with his chest at 0. */
  along(behind: number): Spot {
    const { x, z, heading } = this.dog
    return { x: x + sin(heading) * behind, z: z + cos(heading) * behind }
  }
  /** How far he has nudged the ball towards you, from 0 to 1. */
  get nudge() { return this.phase === 'offer' ? Math.min(1, this.at / 0.18) : 0 }
  get ball() { return this.along(-NOSE - this.nudge * 0.25) }
  /** Whether a grab would work now. */
  get open() { return this.phase === 'offer' || (this.phase === 'look' && !this.bluff) }
  /** Whether the ball is in his mouth. */
  get holding() { return this.phase === 'dodge' || this.phase === 'back' || this.phase === 'dinner' || (this.phase === 'look' && this.bluff) }
  get times() { return Math.min(5, 1 + Math.floor(this.streak / 4)) }

  protected onPress(p: Spot) {
    const far = (q: Spot) => hypot(q.x - p.x, q.z - p.z)
    let best: Place | undefined, near = far(this.ball)
    for (const s of PLACES) { const d = far(this.along(SPOTS[s])); if (d < near) { near = d; best = s } }
    if (near > REACH) return
    if (best) this.poke(best); else this.grab()
  }
  act(down: boolean) { if (down) this.grab() }

  private reach(p: Spot, grab: boolean) { this.hand = { x: p.x, z: p.z, t: 0, grab } }

  poke(where: Place) {
    if (this.over || this.phase !== 'stare') return
    const p = this.along(SPOTS[where])
    this.reach(p, false)
    for (const s of PLACES) if (s !== where) this.bored[s] = Math.max(0, this.bored[s] - 1)
    if (this.bored[where] >= WISE) { this.sound('bump'); this.say('He’s wise to that. Try somewhere else!'); return }
    this.lure = where
    // The first poke always works, so that the idea is clear.
    this.ignored = this.balls > 0 && this.random() < 0.18 + this.bored[where] * 0.1
    this.bluff = this.balls > 1 && this.random() < Math.min(0.5, 0.18 + this.balls * 0.012 + this.bored[where] * 0.08)
    const base = 0.38 + 0.52 / (1 + this.balls * 0.1)
    this.span = this.bluff ? TIMES.bluff : base * (where === 'bum' ? 1.15 : 1) * (1 - this.bored[where] * 0.12)
    this.bored[where]++
    this.go('sink')
    this.sound('squeak')
    this.burst(p.x, 0.9, p.z, '#fff4dc', 3)
  }

  grab() {
    if (this.over || !(this.phase === 'stare' || this.phase === 'sink' || this.phase === 'look' || this.phase === 'offer')) return
    this.reach(this.ball, true)
    if (!this.open) {
      this.streak = 0
      this.say(this.phase === 'look' ? 'He took it with him!' : this.pick(['Too slow!', 'Nope! His ball.', 'He saw that coming.', 'Mine! says Winston.']))
      this.sound('bark'); this.buzz()
      this.from = { ...this.dog }; this.to = this.stand(this.dog)
      this.go('dodge')
      return
    }
    const gift = this.phase === 'offer', quick = !gift && this.at < 0.4, squirrel = !gift && this.lure === 'squirrel'
    const points = (10 + (quick ? 5 : 0) + (squirrel ? 10 : 0)) * this.times
    this.balls++; this.streak++
    this.bestStreak = Math.max(this.bestStreak, this.streak)
    this.score += points
    if (squirrel) this.treats++
    if (this.balls % 2 === 0) this.treats++
    this.left = Math.min(START, this.left + 0.2 + 2.1 / (1 + this.balls * 0.11))
    this.say(`${gift ? 'He let you have it!' : squirrel ? 'Thanks, squirrel!' : quick ? 'Lightning hands!' : 'Got it!'} +${points}`)
    this.sound('treat')
    const b = this.ball
    this.burst(b.x, 0.4, b.z, '#f3c622', 7)
    this.go('got')
  }

  private go(phase: Phase) { this.phase = phase; this.at = 0 }

  /** Moves him from one stand to another, turning as he goes. */
  private move(k: number, turn: number) {
    const { from: a, to: b, dog } = this
    dog.x = a.x + (b.x - a.x) * k; dog.z = a.z + (b.z - a.z) * k
    dog.heading = a.heading + (b.heading - a.heading) * turn
    dog.side = b.side
  }

  protected step(dt: number) {
    this.at += dt
    this.hand.t += dt
    if (this.over) return
    const { axis } = this
    if (axis.x || axis.z) {
      if (!this.keyed) this.poke(axis.z < 0 ? 'bum' : axis.z > 0 ? 'ear' : 'tummy')
      this.keyed = true
    } else this.keyed = false

    const clock = this.phase === 'stare' || this.phase === 'sink' || this.phase === 'look' || this.phase === 'offer' || this.phase === 'dodge'
    if (clock && (this.left -= dt) <= 0) { this.left = 0; this.go('dinner'); this.end(); return }

    switch (this.phase) {
      case 'stare':
        if ((this.next -= dt) > 0) break
        this.next = 5 + this.random() * 6
        if (this.random() < 0.45) { this.span = 0.55 + 0.45 / (1 + this.balls * 0.06); this.sound('boing'); this.say('Go on, then…'); this.go('offer'); break }
        this.lure = 'squirrel'; this.bluff = false
        this.span = 0.5 + 0.5 / (1 + this.balls * 0.06)
        this.say('Squirrel!')
        this.go('look')
        break
      case 'sink':
        if (this.at < TIMES.sink) break
        if (this.ignored) this.say(this.pick(['He’s ignoring you.', 'Nice try.', 'Not falling for it.']))
        this.go(this.ignored ? 'stare' : 'look')
        break
      case 'offer':
      case 'look': if (this.at >= this.span) this.go('stare'); break
      case 'dodge': {
        const k = clamp(this.at / TIMES.dodge, 0, 1), e = k * k * (3 - 2 * k)
        this.move(e, e)
        if (k === 1) this.go('stare')
        break
      }
      case 'got':
        if (this.at < TIMES.got) break
        this.sound('jump')
        this.from = { ...this.dog }; this.to = { x: this.dog.x * 0.5, z: FAR, heading: 0, side: this.dog.side }
        this.go('away')
        break
      case 'away': {
        const k = clamp(this.at / TIMES.away, 0, 1)
        this.move(k * k, Math.min(1, k * 2.5))
        if (k < 1) break
        this.to = this.stand(this.dog)
        this.from = { x: this.dog.x, z: FAR, heading: this.to.heading > 0 ? Math.PI : -Math.PI, side: this.to.side }
        this.go('back')
        break
      }
      case 'back': {
        const k = clamp(this.at / TIMES.back, 0, 1)
        this.move(1 - (1 - k) * (1 - k), clamp((k - 0.4) / 0.6, 0, 1))
        if (k === 1) { this.sound('boing'); this.go('stare') }
        break
      }
    }
  }

  hud(): Hud { return [[String(this.score), 'score'], [`×${this.times}`, `${this.streak} in a row`], [`${Math.ceil(this.left)} s`, 'to dinner']] }
  ending(): Ending { return { title: 'Dinner time!', big: String(this.score), detail: `You got the ball off him ${plural(this.balls, 'time')}. He’d like it back.` } }
}
