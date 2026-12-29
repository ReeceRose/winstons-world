import { hypot } from '../leaderboard/exact.ts'
import { clamp, plural, Rules, type Ending, type Hud, type RuleOptions, type Spot, type Touch } from './rules.ts'

/** Metres of each kind of mountain. There is a flag at the top of each, and always another top behind it. */
export const STRETCH = 40
export const COUNTRY = ['The pine woods', 'The bare rock', 'The snow', 'Above the clouds']
/** Ledges are at most this far from the middle. */
export const SIDE = 2.15
export const MOST = 9
/** y goes up the mountain, in metres. */
export interface Hold { x: number; y: number }
export type LedgeKind = 'rock' | 'loose' | 'goat'
export interface Ledge extends Hold { kind: LedgeKind; /** Half its width. */ half: number; sausage: boolean; /** Seconds since he first put weight on it. Only loose ones mind. */ held: number; gone: boolean }
export interface Boulder extends Hold { /** Seconds until it falls. */ wait: number; hit: boolean }
/** Standing on a ledge, stretching for the next, bringing his bum up, or on his way down. */
export type Phase = 'rest' | 'reach' | 'haul' | 'slip'
/** What went wrong. */
export type Slip = 'early' | 'far' | 'goat' | 'loose' | 'boulder'

const SAYS: Record<Slip, string[]> = {
  early: ['Wait for his bum!', 'Bum first!', 'He left his bum behind!'],
  far: ['Too far!', 'Not quite long enough!', 'So close. So short.'],
  goat: ['BAAA!', 'The goat was here first!', 'Butted!'],
  loose: ['It crumbled!', 'Whoops, loose one!'],
  boulder: ['Bonk!', 'Mind the boulder!'],
}
const QUICK = 13, SLIP = 0.62, LOOSE = 1.75
/** A tap this close to a ledge counts. */
const NEAR = 0.65
/** A tap this long before his bum lands still counts. */
const EAGER = 0.13

/** Winston climbs by stretching. Tap a ledge and his front paws go to it, then his bum has to follow before he can go again. */
export class ClimbRules extends Rules {
  phase: Phase = 'rest'
  /** Where his front paws and his back paws are. */
  paws: Hold = { x: 0, y: 0 }
  bum: Hold = { x: 0, y: 0 }
  on: Ledge = { x: 0, y: 0, half: 2, kind: 'rock', sausage: false, held: 0, gone: false }
  /** The ledge his front paws have hold of while his bum comes up. */
  to?: Ledge
  ledges: Ledge[] = [this.on]
  boulders: Boulder[] = []
  sausages = 1
  /** The highest his whole body has been. */
  high = 0
  /** The top of the cloud that follows him up. */
  cloud = -10
  slip?: Slip
  slips = 0
  /** Seconds in this phase. */
  at = 0
  /** Set while he is reaching for something further than he goes. */
  strain = false
  private aim: Hold = { x: 0, y: 0 }
  private from = { paws: { x: 0, y: 0 }, bum: { x: 0, y: 0 } }
  private back: Ledge[] = []
  private laid: Hold = { x: 0, y: 0 }
  private side = 1
  private keys = false
  private eager?: Hold
  private started = false
  private nextBoulder = 6
  private country = 0
  private score10 = 0

  constructor(o: RuleOptions = {}) {
    super(o)
    this.lay()
    this.say('Tap a ledge to stretch. Then wait for his bum!', true)
  }

  /** How far his front paws go from his back ones. */
  get reach() { return 2.45 + 0.27 * this.sausages }
  /** How long his bum takes to follow. */
  get heave() { return 0.4 + 0.055 * this.sausages }
  get metres() { return Math.floor(this.high) }
  /** 0 at the bottom, rising towards 1. */
  get hard() { return this.high / (this.high + 70) }
  /** Where a touch is on the mountain. Touches are measured from his ledge, so that they stay small however high he gets. */
  private spot(p: Spot): Hold { return { x: p.x, y: this.on.y - p.z } }

  /** Puts out ledges, well above him. There is always a safe way up, even for a short dog. */
  private lay() {
    while (this.laid.y < this.paws.y + 17) {
      const { laid } = this, hard = laid.y / (laid.y + 90), y = laid.y + 1.25 + this.random() * 0.45
      this.side = Math.abs(laid.x) > 1.2 ? (laid.x > 0 ? -1 : 1) : this.random() < 0.6 ? -this.side : this.side
      const x = clamp(laid.x + this.side * (0.5 + this.random() * 1.1), -SIDE + 0.4, SIDE - 0.4)
      // Nothing may crowd the way up.
      this.ledges = this.ledges.filter((l) => l === this.on || l === this.to || !this.crowds(l, x, y))
      this.ledges.push({ x, y, half: 0.72 - 0.22 * hard, kind: 'rock', sausage: this.random() < 0.08, held: 0, gone: false })
      // Something on the other side: a shortcut, a snack or a goat.
      const s = x > 0 ? -1 : 1, ex = s * (0.85 + this.random() * 0.9), ey = y + 0.15 + this.random() * 0.7, n = this.random(), half = 0.6 - 0.12 * hard
      if (y > 2 && this.random() < 0.8 && Math.abs(ex - x) > 1.45 && !this.ledges.some((l) => this.crowds(l, ex, ey))) {
        const kind: LedgeKind = y > 9 && n < 0.22 + 0.2 * hard ? 'goat' : y > 6 && n > 0.72 - 0.3 * hard ? 'loose' : 'rock'
        this.ledges.push({ x: ex, y: ey, half, kind, sausage: kind !== 'goat' && this.random() < 0.38, held: 0, gone: false })
      }
      this.laid = { x, y }
    }
  }

  private crowds(l: Ledge, x: number, y: number) { return Math.abs(l.x - x) < 1.25 && Math.abs(l.y - y) < 1 }

  /** The ledge a tap is for, and where on it his paws would go. */
  private find(p: Hold) {
    let ledge: Ledge | undefined, near = NEAR
    for (const l of this.ledges) {
      if (l.gone || l === this.on) continue
      const d = hypot(Math.max(0, Math.abs(p.x - l.x) - l.half), p.y - l.y)
      if (d < near) { near = d; ledge = l }
    }
    if (!ledge) return
    const room = Math.max(0, ledge.half - 0.2), grip = (x: number) => ({ x: clamp(x, ledge.x - room, ledge.x + room), y: ledge.y })
    const spot = grip(p.x), easy = grip(this.bum.x)
    return { ledge, spot: this.far(spot) && !this.far(easy) ? easy : spot }
  }
  private far(p: Hold) { return hypot(p.x - this.bum.x, p.y - this.bum.y) > this.reach }
  /** Whether his front paws would get there from where he is. */
  can(l: Ledge) { return !l.gone && !this.far({ x: clamp(this.bum.x, l.x - l.half + 0.2, l.x + l.half - 0.2), y: l.y }) }

  protected onPress(p: Touch) { this.keys = false; this.go(this.spot(p)) }

  private go(p: Hold) {
    if (this.phase === 'haul') {
      if (this.heave - this.at < EAGER) this.eager = p
      else this.fall('early')
      return
    }
    if (this.phase === 'slip') return
    if (this.phase === 'rest') { this.set('reach'); this.sound('jump') }
    this.aim = p
  }

  private set(phase: Phase) {
    this.phase = phase; this.at = 0; this.strain = false
    this.from = { paws: { ...this.paws }, bum: { ...this.bum } }
  }

  /** Down he goes: back to his bum if he only let go too soon, or else a ledge further. */
  private fall(why: Slip) {
    this.slip = why; this.slips++
    this.to = undefined; this.eager = undefined
    if (why !== 'early' || this.on.gone) {
      let l = this.back.pop()
      while (l && l.gone) l = this.back.pop()
      if (l) this.on = l
    }
    this.set('slip')
    this.say(this.pick(SAYS[why])); this.buzz()
    this.sound(why === 'goat' ? 'squeak' : why === 'early' ? 'boing' : 'bump')
    if (why === 'loose' || why === 'boulder') this.burst(this.paws.x, this.paws.y, 0.5, '#9a8f8a', 9)
  }

  private grab(ledge: Ledge, spot: Hold) {
    if (ledge.kind === 'goat') return this.fall('goat')
    this.to = ledge
    this.paws = { ...spot }
    this.set('haul')
    this.sound('pock')
    if (ledge.sausage) {
      ledge.sausage = false
      this.sausages = Math.min(MOST, this.sausages + 1)
      this.score10 += 25; this.treats++
      this.sound('munch')
      this.burst(spot.x, spot.y + 0.3, 0.5, '#ffe39a', 7)
    }
  }

  /** His bum is up. */
  private land() {
    const now = this.to!
    this.started = true
    this.back.push(this.on)
    if (this.back.length > 12) this.back.shift()
    this.on = now; this.to = undefined
    this.bum = { ...this.paws }
    this.set('rest')
    this.sound('dig')
    const was = this.high
    this.high = Math.max(this.high, now.y)
    this.treats += Math.floor(this.high / 10) - Math.floor(was / 10)
    const land = Math.floor(this.high / STRETCH)
    if (land > this.country) {
      this.country = land
      this.score10 += 100; this.treats += 3
      this.say(land === 1 ? 'The top! Oh. There’s more.' : `Another top! ${COUNTRY[land % COUNTRY.length]} next.`)
      this.sound('zoom')
      this.burst(now.x, now.y + 1, 0.5, '#ffd23c', 14)
    }
    this.score = Math.floor(this.high * 10) + this.score10
    if (this.eager) { const p = this.eager; this.eager = undefined; this.go(p) }
  }

  protected step(dt: number) {
    if (this.over) return
    this.at += dt
    const { axis, paws } = this, pushing = !!(axis.x || axis.z)
    // The arrow keys push his paws about, and letting go grabs.
    if (pushing && !this.keys) {
      if (this.phase !== 'slip') { this.keys = true; this.go({ ...paws }) }
    } else if (!pushing && this.phase !== 'reach') this.keys = false

    if (this.phase === 'reach') this.stretch(dt, pushing)
    else if (this.phase === 'haul') {
      const u = Math.min(1, this.at / this.heave), k = u * u * (3 - 2 * u)
      this.bum = { x: this.from.bum.x + (paws.x - this.from.bum.x) * k, y: this.from.bum.y + (paws.y - this.from.bum.y) * k }
      if (u >= 1) this.land()
    } else if (this.phase === 'slip') {
      const u = Math.min(1, this.at / SLIP), k = u * u, { on, from } = this, x = clamp(from.bum.x, on.x - on.half + 0.2, on.x + on.half - 0.2)
      this.paws = { x: from.paws.x + (x - from.paws.x) * k, y: from.paws.y + (on.y - from.paws.y) * k }
      this.bum = { x: from.bum.x + (x - from.bum.x) * k, y: from.bum.y + (on.y - from.bum.y) * k }
      if (u >= 1) { this.slip = undefined; this.set('rest') }
    }

    // Once his bum has left a loose ledge, it can do what it likes.
    const under = this.phase === 'haul' ? this.to! : this.on
    if (under.kind === 'loose' && this.phase !== 'slip' && (under.held += dt) > LOOSE) { under.gone = true; this.fall('loose') }
    this.drop(dt)
    this.lay()
    this.ledges = this.ledges.filter((l) => l.y > this.cloud - 4 || l === this.on)

    // The cloud never falls far behind, so a good climber is still chased.
    if (this.started || this.t > 10) this.cloud = Math.max(this.high - 10 + 3 * this.hard, this.cloud + (0.65 + 1.6 * this.hard) * dt)
    if (this.cloud > this.bum.y + 0.5) this.end()
  }

  private stretch(dt: number, pushing: boolean) {
    const { paws, bum, reach } = this, holding = !!this.finger || (this.keys && pushing)
    if (this.keys) {
      this.aim.x += this.axis.x * 7 * dt; this.aim.y -= this.axis.z * 7 * dt
      const d = hypot(this.aim.x - bum.x, this.aim.y - bum.y)
      if (d > reach) this.aim = { x: bum.x + ((this.aim.x - bum.x) * reach) / d, y: bum.y + ((this.aim.y - bum.y) * reach) / d }
    } else if (this.finger) this.aim = this.spot(this.finger)
    const found = this.find(this.aim), want = found?.spot ?? this.aim
    const d = hypot(want.x - bum.x, want.y - bum.y), k = Math.min(1, reach / (d || 1)), goal = { x: bum.x + (want.x - bum.x) * k, y: bum.y + (want.y - bum.y) * k }
    this.strain = d > reach
    const dx = goal.x - paws.x, dy = goal.y - paws.y, left = hypot(dx, dy), go = QUICK * dt
    if (left > go) { this.paws = { x: paws.x + (dx / left) * go, y: paws.y + (dy / left) * go }; return }
    this.paws = goal
    if (holding) return
    this.keys = false
    if (this.strain) this.fall('far')
    else if (found) this.grab(found.ledge, goal)
    // Nothing there, so he thinks better of it.
    else { this.paws = { ...bum }; this.set('rest') }
  }

  /** Boulders come down where he is, with a warning first. */
  private drop(dt: number) {
    if (this.high > 22 && (this.nextBoulder -= dt) < 0) {
      this.nextBoulder = 6.5 - 3.5 * this.hard + this.random() * 2
      this.boulders.push({ x: clamp(this.bum.x + (this.random() - 0.5) * 0.7, -SIDE, SIDE), y: 0, wait: 1.15, hit: false })
      this.sound('bump')
    }
    const { paws, bum } = this
    for (const b of this.boulders) {
      if (b.wait > 0) { b.wait -= dt; b.y = bum.y + 8.5; continue }
      b.y -= 11 * dt
      if (b.hit || this.phase === 'slip') continue
      // Anywhere along him will do, so a long stretch is a bigger target.
      const dx = paws.x - bum.x, dy = paws.y - bum.y, k = clamp(((b.x - bum.x) * dx + (b.y - bum.y) * dy) / (dx * dx + dy * dy || 1), 0, 1)
      if (hypot(b.x - bum.x - dx * k, b.y - bum.y - dy * k) > 0.72) continue
      b.hit = true
      this.sausages = Math.max(0, this.sausages - 1)
      this.fall('boulder')
    }
    this.boulders = this.boulders.filter((b) => b.y > this.cloud - 2 || b.wait > 0)
  }

  hud(): Hud { return [[String(this.score), 'score'], [`${this.metres} m`, 'up'], [`${Math.max(0, Math.ceil(this.bum.y - this.cloud))} m`, 'to the cloud']] }
  ending(): Ending { return { title: 'Lost in the clouds', big: String(this.score), detail: `${this.metres} m up, with ${plural(this.slips, 'slip')}. Dad came to fetch him.` } }
}
