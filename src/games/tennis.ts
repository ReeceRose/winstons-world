import { hypot } from '../leaderboard/exact.ts'
import { NAMES } from './bowl.ts'
import { clamp, plural, Rules, type Ending, type Hud, type RuleOptions, type Touch } from './rules.ts'

/** Half the court's width and length, and the net. Winston plays at the near end, where z is positive. */
export const HALF = 2.3
export const DEEP = 5.6
export const NET = 0.55
/** How far from the net each of them meets the ball, and how far to Winston's right he likes it. */
const LINE = 4.7
export const ARM = 0.95
/** Balls each. A miss costs one. */
export const BALLS = 3
/** What beating the badger is worth. Every return is worth 1. */
const WIN = 10
const GRAVITY = 9.8, BOUNCE = 0.72
/** How much of its speed along the ground the ball keeps when it bounces. */
const KEEP = 0.62
/** From the start of a swipe to the racket meeting the ball. How fast the finger goes is judged until then. */
export const WIND = 0.07
/** A swipe is a swing once it has gone this far, where 1 is half the longer side of the screen. */
const SWIPE = 0.07
/** Swipe speeds that hit softest and hardest, in the same measure each second. */
const SOFT = 1, HARD = 5
/** How far the badger reaches, how far to his side he likes the ball, and how long he takes to see where a shot is going. */
const REACH = 0.75, BESIDE = 0.68, NOTICE = 0.15

const between = (a: number, b: number, k: number) => a + (b - a) * k

/** One player's turn at the badger. */
export interface Side { score: number; balls: number; /** Whether the first miss, before hitting anything, has been let off. */ spared: boolean; /** Shots returned, which is what makes the badger quicker. */ hits: number; wins: number; longest: number }

/** Winston runs to the ball himself. Swipe as it reaches him: early goes left, late goes right, and faster is harder. */
export class TennisRules extends Rules {
  phase: 'ready' | 'serve' | 'coming' | 'going' | 'point' = 'serve'
  ball = { x: 0, y: 1, z: -LINE, vx: 0, vy: 0, vz: 0 }
  dog = { x: 0, z: LINE + 0.6, vx: 0 }
  badger = { x: 0, vx: 0, /** Which side his racket is on. */ side: -1, /** Seconds since he last swung. */ swung: 9 }
  /** Winston's latest swing. t is seconds since it began. */
  swing = { t: 9, power: 0, /** Whether it met the ball. */ hit: false }
  /** Where the ball will bounce, and when it will reach whoever is next to hit it. */
  land = { x: 0, z: 0 }
  due = 0
  bounced = false
  /** Who won the last point. */
  won = false
  /** Shots returned since the last miss. */
  rally = 0
  up = 0
  /** Shots returned in this point. */
  private shots = 0
  sides: Side[]
  private out = false
  /** Whether the last miss was let off. */
  private practice = false
  private wait = 0
  /** How far across the ball will be when it is due. */
  private meet = 0
  /** Swung too soon, so this ball is lost. */
  private tried = false
  /** Where the badger was when Winston hit the ball. */
  private from = 0
  /** When Winston hit it. */
  private struck = 0
  private path: { t: number; sx: number; sy: number }[] = []
  /** Whether this touch has already swung. One swing for each. */
  private mine = false

  /** The level is the number of players. 0 is one player, on the leaderboard. */
  constructor(o: RuleOptions = {}) {
    super(o)
    this.sides = Array.from({ length: clamp(this.level, 1, 2) }, () => ({ score: 0, balls: BALLS, spared: false, hits: 0, wins: 0, longest: 0 }))
    this.wait = -0.9
    if (this.alone) this.say('Swipe as the ring closes on the ball', true)
    else { this.phase = 'ready'; this.say(`${NAMES[0]} goes first. Tap when you’re ready`, true) }
  }

  get alone() { return this.sides.length === 1 }
  get side() { return this.sides[this.up] }
  /** From 0 towards 1, as the player keeps going. Each point speeds up as it goes on, so winning one brings some relief. */
  private get hard() { const n = this.side.hits * 0.4 + this.shots * 2.2; return n / (n + 26) }
  /** Seconds either side of the perfect moment that aim at each edge of the court. */
  get margin() { return between(0.17, 0.03, this.hard) }
  /** Seconds either side that still hit the ball. */
  private get chance() { return this.margin * 1.45 }

  // Input
  protected onPress(p: Touch) {
    this.path = [{ t: this.t, sx: p.sx, sy: p.sy }]
    this.mine = false
    if (this.phase === 'ready') this.begin()
  }
  drag(p: Touch) { super.drag(p); if (this.finger) this.follow(p) }
  protected onRelease(p: Touch) { this.follow(p); this.path = [] }
  private follow(p: Touch) {
    if (!this.path.length || this.over) return
    this.path.push({ t: this.t, sx: p.sx, sy: p.sy })
    while (this.path.length > 2 && this.path[1].t <= this.t - 0.1) this.path.shift()
    const a = this.path[0], far = hypot(p.sx - a.sx, p.sy - a.sy), speed = far / Math.max(0.025, this.t - a.t), power = clamp((speed - SOFT) / (HARD - SOFT), 0, 1)
    const { swing } = this
    if (this.mine) { if (swing.t < WIND) swing.power = Math.max(swing.power, power) } else if (far > SWIPE && speed > 0.35) { this.mine = true; this.start(power) }
  }
  /** On a keyboard, up hits harder and down softer. */
  act(down: boolean) {
    if (!down || this.over) return
    if (this.phase === 'ready') this.begin()
    else this.start(0.5 - this.axis.z / 2)
  }
  private begin() { this.phase = 'serve'; this.wait = -0.5; this.path = [] }

  start(power: number) {
    if (this.over || this.phase === 'ready' || this.swing.t < WIND || this.tried) return
    this.swing = { t: 0, power, hit: false }
  }

  // Play
  protected step(dt: number) {
    this.badger.swung += dt
    const { swing, ball } = this, ready = swing.t < WIND
    if ((swing.t += dt) >= WIND && ready) this.strike()
    this.runDog(dt); this.runBadger(dt)

    if (this.phase === 'ready' || this.phase === 'serve') {
      // Thrown up, then hit on the way down.
      const k = clamp(this.wait / 0.7, 0, 1)
      Object.assign(ball, { x: this.badger.x - 0.55, y: 0.9 + 3 * k * (1 - k), z: -LINE + 0.25 })
      if (this.phase === 'serve' && (this.wait += dt) > 0.7) this.reply(true)
      return
    }
    this.fly(dt)
    if (this.phase === 'coming') { if (this.t > this.due + this.chance && swing.t > WIND) this.lose(this.tried ? '' : 'Missed!') } else if (this.phase === 'going') {
      if (this.out) { if (this.bounced) this.lose('Out!') } else if (this.t >= this.due) {
        if (Math.abs(ball.x - this.badger.x) <= REACH) this.reply()
        else this.win()
      }
    } else if (!this.over && (this.wait += dt) > 1.5) this.next()
  }

  private fly(dt: number) {
    const b = this.ball
    b.x += b.vx * dt; b.z += b.vz * dt
    b.y += b.vy * dt - (GRAVITY / 2) * dt * dt; b.vy -= GRAVITY * dt
    if (b.y > 0 || b.vy > 0) return
    b.y = 0; b.vy *= -BOUNCE
    if (!this.bounced) { b.vx *= KEEP; b.vz *= KEEP; this.bounced = true; this.sound('dig') } else { b.vx *= 0.8; b.vz *= 0.8 }
  }
  /** Sends the ball to bounce at a spot, and reach the far player's line after `secs`. */
  private send(x: number, z: number, secs: number) {
    const b = this.ball, side = Math.sign(z)
    let fly = 0
    // Deeper if need be, to clear the net.
    for (let deep = Math.abs(z); deep < 4.2; deep += 0.2) {
      z = side * deep
      fly = secs / (1 + (side * LINE - z) / ((z - b.z) * KEEP))
      b.vx = (x - b.x) / fly; b.vz = (z - b.z) / fly; b.vy = (GRAVITY * fly) / 2 - b.y / fly
      const t = -b.z / b.vz
      if (b.y + b.vy * t - (GRAVITY / 2) * t * t > NET + 0.12) break
    }
    this.land = { x, z }; this.due = this.t + secs; this.bounced = false
    this.meet = x + b.vx * KEEP * (secs - fly)
  }

  /** Winston's racket comes through. */
  private strike() {
    const { swing, side, ball } = this
    if (this.phase !== 'coming') return
    const late = this.t - this.due
    // Practice swings are free until the ball is over the net. After that there is one try, so waving at it doesn't work.
    if (late < -this.chance) { if (ball.z > 0) { this.tried = true; this.say('Too early!') } return }
    if (late > this.chance) return
    const { power } = swing
    swing.hit = true
    this.phase = 'going'; this.from = this.badger.x; this.struck = this.t
    // A gentle shot always stays in. A hard one near the edge can go out.
    const x = clamp(late / this.margin, -1, 1) * HALF * (0.9 + power * 0.25)
    this.out = Math.abs(x) > HALF + 0.08
    this.send(x, -between(2.5, 3.7, power), between(1.45, 0.72, power))
    this.badger.side = this.meet < this.badger.x ? -1 : 1
    this.rally++; this.shots++; side.hits++; side.score++
    side.longest = Math.max(side.longest, this.rally)
    this.tally()
    this.sound('pock')
    this.burst(ball.x, ball.y, ball.z, '#f3c622', power > 0.7 ? 7 : 3)
    if (power > 0.7) this.buzz()
    if (side.hits % 2 === 0) this.treats++
    if (this.rally % 10 === 0) { this.say(`${this.rally} in a row!`); this.sound('zoom') }
    if (this.up === 0 && side.hits === 2) this.say('Swipe early to hit left, late to hit right', true)
    if (this.up === 0 && side.hits === 6) this.say('Swipe faster to hit harder', true)
  }

  /** The badger hits it back. */
  private reply(serve = false) {
    const { badger, hard } = this, r = () => this.random() * 2 - 1
    // Hit it straight to him and he hits it back hard. Make him run, and he can only pop it up.
    const ran = serve ? 1 : clamp((Math.abs(this.ball.x - this.from) - 0.2) / 1.2, 0, 1)
    badger.swung = 0
    const secs = between(1.6, 0.78, hard) * (1 + r() * between(0.04, 0.2, hard)) * between(0.76, 1.22, ran)
    this.phase = 'coming'; this.tried = false
    this.send(r() * between(0.9, 1.75, hard) * between(1, 0.5, ran), 2.2 + this.random() * 1.1, secs)
    this.sound('pock')
  }

  private runDog(dt: number) {
    const d = this.dog, { swing } = this, coming = this.phase === 'coming'
    const to = coming ? this.meet - ARM : this.phase === 'going' ? d.x * 0.6 : -ARM / 2
    // He always gets there, so only the swipe matters.
    const v = coming ? (to - d.x) / Math.max(0.12, this.due - this.t - 0.25) : clamp((to - d.x) * 3, -2.5, 2.5)
    d.vx += (clamp(v, -8, 8) - d.vx) * Math.min(1, dt * 14)
    d.x += d.vx * dt
    // Leaps out to an early ball, and back for a late one.
    const leap = swing.t < WIND + 0.05 && coming ? clamp(this.ball.z + 0.8, LINE - 0.7, LINE + 1.6) : LINE + 0.6
    d.z += (leap - d.z) * Math.min(1, dt * (swing.t < WIND + 0.05 ? 30 : 7))
  }
  private runBadger(dt: number) {
    const b = this.badger, going = this.phase === 'going'
    let v = 0
    if (going) { if (!this.out && this.t - this.struck > NOTICE) v = clamp((this.meet - b.side * BESIDE - b.x) * 12, -1, 1) * between(1.05, 2.8, this.hard) } else v = clamp(-b.x * 6, -1, 1) * between(0.8, 1.5, this.hard)
    b.vx = v; b.x += v * dt
  }

  // Points
  private tally() { this.score = Math.max(...this.sides.map((s) => s.score)) }
  private win() {
    const { side } = this
    side.wins++; side.score += WIN; this.treats += 3
    this.tally()
    this.phase = 'point'; this.wait = 0; this.won = true
    this.say(this.swing.power > 0.8 ? `Smash! +${WIN}` : `Past him! +${WIN}`)
    this.sound('zoom'); this.sound('bark')
    this.burst(this.ball.x, 0.6, -LINE - 0.4, '#ffd23c', 10)
  }
  private lose(why: string) {
    const { side } = this
    const spare = !side.hits && !side.spared
    this.practice = spare
    if (spare) side.spared = true
    else side.balls--
    this.phase = 'point'; this.wait = 0; this.won = false; this.rally = 0
    if (why) this.say(why)
    if (spare) this.say('That one was for practice. Swipe as the ring closes on the ball', true)
    this.sound('bump'); this.buzz()
    if (this.sides.every((s) => !s.balls)) this.end()
  }
  private next() {
    this.wait = 0; this.shots = 0; this.tried = false; this.phase = 'serve'
    if (this.won || this.practice || this.alone) return
    // A miss hands over to the other player.
    this.up = 1 - this.up
    this.phase = 'ready'; this.finger = undefined; this.path = []
    const best = this.sides[1 - this.up].score
    this.say(`${NAMES[this.up]}’s turn. ${NAMES[1 - this.up]} has ${best}. Tap when you’re ready`, true)
  }

  hud(): Hud {
    const { side } = this
    return [[String(side.score), this.alone ? 'score' : NAMES[this.up]], [String(this.rally), 'in a row'], [String(side.balls), side.balls === 1 ? 'ball left' : 'balls left']]
  }
  ending(): Ending {
    const { hits, wins, score, longest } = this.sides[0]
    if (this.alone) return { title: score >= 150 ? 'Top dog!' : score >= 60 ? 'Very good boy!' : 'Good boy!', big: String(score), detail: `${plural(hits, 'shot')} returned, ${longest} in a row. Beat the badger ${wins === 1 ? 'once' : `${wins} times`}.` }
    const [a, b] = this.sides.map((s, i) => ({ name: NAMES[i], n: s.score })).sort((p, q) => q.n - p.n)
    return { title: a.n === b.n ? 'It’s a draw!' : `${a.name} wins!`, big: String(a.n), detail: `${a.name} ${a.n}, ${b.name} ${b.n}.` }
  }
}
