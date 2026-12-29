import * as THREE from 'three'
import { bake, ball, solid, tube, type Part } from '../../long-dog-run/three/toon'
import { fences, heaps, hedges, trees } from '../../long-dog-run/three/town'
import { FAR, PLACES, SPOTS, TIMES, type DropRules } from '../drop'
import { decal, Stage, SUNNY, type StageOptions } from './stage'
import { favourite } from './things'

const SKIN = '#f0bd95', SLEEVE = '#e8536f'
/** Your hand, pointing down with its fingertip at the origin. The other one is open, ready to grab. */
const finger = (x: number, z: number, long: number, lean = 0): Part => ({ g: new THREE.CapsuleGeometry(0.065, long, 6, 12), c: SKIN, p: [x, long / 2 + 0.065, z], r: [0, 0, lean] })
const arm: Part[] = [{ g: ball(0.2, 20), c: SKIN, s: [1.1, 1, 0.75], p: [0, 0.56, 0] }, { g: tube(0.12, 0.12, 0.3, 14), c: SKIN, p: [0, 0.8, 0] }, { g: tube(0.21, 0.17, 6, 18), c: SLEEVE, p: [0, 3.9, 0] }, { g: tube(0.21, 0.21, 0.1, 18), c: '#ffffff', p: [0, 0.93, 0] }]
const pointing = bake([finger(-0.08, 0, 0.42), ...[0.03, 0.12].map((x): Part => ({ g: ball(0.085, 12), c: SKIN, p: [x, 0.42, 0.06] })), { g: ball(0.08, 12), c: SKIN, p: [-0.18, 0.5, 0.1] }, ...arm])
const open = bake([...[-0.16, -0.05, 0.06, 0.17].map((x) => finger(x, -0.02, 0.32, -x)), { ...finger(-0.22, 0.12, 0.22, 0.5), p: [-0.23, 0.34, 0.1] }, ...arm])

const squirrel = bake([
  { g: ball(0.2, 18), c: '#b5602f', s: [0.9, 1.15, 1], p: [0, 0.25, 0] }, { g: ball(0.13, 14), c: '#fff0da', s: [0.8, 1.2, 0.6], p: [0.13, 0.25, 0] }, { g: ball(0.14, 16), c: '#b5602f', s: [1.15, 1, 0.95], p: [0.12, 0.54, 0] },
  { g: ball(0.03, 8), c: '#2b1712', p: [0.29, 0.54, 0] }, ...[-1, 1].flatMap((z): Part[] => [{ g: ball(0.045, 8), c: '#8f4520', s: [0.7, 1.7, 0.7], p: [0.06, 0.69, z * 0.08] }, { g: ball(0.026, 8), c: '#2b1712', p: [0.21, 0.58, z * 0.1] }, { g: ball(0.07, 10), c: '#8f4520', s: [1.6, 0.6, 0.8], p: [0.08, 0.05, z * 0.1] }]),
  ...[0, 1, 2, 3, 4].map((i): Part => ({ g: ball(0.13 + Math.sin(i * 0.8) * 0.05, 12), c: i % 2 ? '#c9713a' : '#d9854a', p: [-0.2 - Math.sin(i * 0.75) * 0.16, 0.16 + i * 0.16, 0] })),
])
const SIZE = 0.24
/** How high each part of him is. */
const HEIGHT = { ear: 1.05, tummy: 0.6, bum: 0.6 }

export class DropStage extends Stage<DropRules> {
  private ball = solid(favourite(SIZE))
  private held = solid(favourite(SIZE / 1.24))
  private point = solid(pointing)
  private open = solid(open)
  private pest = solid(squirrel)
  /** Where he is looking, eased so that he whips round rather than jumps. */
  private glance = 0

  constructor(o: StageOptions<DropRules>) {
    super(o, SUNNY, 'hero')
    this.ground('#86ba58')
    for (let i = -3; i < 3; i++) { const stripe = decal(new THREE.PlaneGeometry(40, 1.6, 20, 1).rotateX(-Math.PI / 2), '#93c564'); stripe.position.z = i * 3.2; this.scene.add(stripe) }
    for (let i = -3; i < 4; i++) { this.put(fences[0], i * 8, FAR - 2.6, Math.PI / 2, 1, false); this.put(hedges[0], i * 8, FAR - 3.6, Math.PI / 2); this.put(trees[(i + 6) % 3][0], i * 4.8, FAR - 6.5, i, 1.2) }
    for (const s of [-1, 1]) { this.put(heaps[0], s * 5, -5.5, s, 1); this.put(trees[s + 1][0], s * 7.5, -5, s, 1) }
    this.held.position.set(0, -0.17, -0.66)
    this.dog.hold(this.held)
    // A whole arm's shadow would hide the ball.
    this.point.castShadow = this.open.castShadow = false
    this.scene.add(this.ball, this.point, this.open, this.pest)
  }

  protected frame(tall: boolean) { this.cover(tall ? -2.15 : -2.5, tall ? 2.15 : 2.5, -3, 2.7, tall ? 0.75 : 0.6, tall ? 0.45 : 0.4, tall ? -0.65 : -0.9) }

  /** Fingers land on Winston, not on the lawn behind him, so measure at the height of whichever part is nearest. */
  pick(sx: number, sy: number) {
    const { rules: r } = this, parts = [{ ...r.ball, up: SIZE }, ...PLACES.map((s) => ({ ...r.along(SPOTS[s]), up: HEIGHT[s] }))]
    const near = parts.map((p) => { const t = super.pick(sx, sy, p.up); return { t, d: Math.hypot(t.x - p.x, t.z - p.z) } })
    return near.reduce((a, b) => (b.d < a.d ? b : a)).t
  }

  protected sync(dt: number) {
    const { rules: r, dog } = this, d = r.dog, { phase } = r
    const running = phase === 'away' || phase === 'back', dodge = phase === 'dodge' ? r.at / TIMES.dodge : 0, hop = Math.sin(Math.min(1, dodge) * Math.PI)
    // Staring at you, he turns his head to the camera. A poke turns it to his own back end.
    const bum = phase === 'look' ? (r.lure === 'squirrel' ? -d.side * 2.2 : d.side * (r.lure === 'ear' ? 3.4 : 4.6)) : running ? 0 : d.side * 1.75
    this.glance += (bum - this.glance) * (1 - Math.exp(-dt * 20))
    dog.group.position.set(d.x, hop * 0.55, d.z)
    dog.group.rotation.y = d.heading
    const flinch = phase === 'sink' ? Math.sin((r.at / TIMES.sink) * Math.PI) : 0
    this.pose({
      len: 1.75, phase: this.clock * 19, run: running ? 0.9 : hop, air: hop > 0.3, low: phase === 'stare' ? 0.22 : phase === 'offer' ? 0.8 : 0, pose: running ? 0 : 1, glance: this.glance,
      // His back end jumps when it is poked, and his body curls round to look at it.
      at: (b) => ({ x: 0, y: flinch * 0.22 * Math.max(0, r.lure === 'ear' ? 1 - b : b / 1.75) }),
    })

    this.held.visible = r.holding
    const b = r.ball, inHand = phase === 'got' || phase === 'away'
    this.ball.visible = !r.holding
    if (phase === 'got') this.ball.position.set(r.hand.x, SIZE + (r.at / TIMES.got) * 1.1, r.hand.z)
    else if (phase === 'away') { const k = Math.min(1, r.at / (TIMES.away * 0.85)); this.ball.position.set(r.hand.x * (1 - k), SIZE + 1.1 * (1 - k) + Math.sin(k * Math.PI) * 2.6, r.hand.z + (FAR - 1 - r.hand.z) * k); this.ball.rotation.x -= dt * 14 }
    else this.ball.position.set(b.x, SIZE, b.z)

    const { hand } = r, jab = hand.t < 0.45 || phase === 'got'
    this.point.visible = jab && !hand.grab; this.open.visible = jab && hand.grab
    const fist = hand.grab ? this.open : this.point, down = Math.min(1, hand.t / 0.07), lift = phase === 'got' ? (r.at / TIMES.got) * 1.1 : Math.max(0, hand.t - 0.2) * 5
    fist.position.set(hand.x, (hand.grab ? SIZE : HEIGHT[r.lure === 'squirrel' ? 'bum' : r.lure] + 0.1) + lift, hand.z + (hand.grab ? 0.1 : 0.3) + (1 - down) * 0.8)
    // The arm comes in low, from where you are sitting.
    fist.rotation.set(1.42, 0, 0)
    if (inHand && phase === 'away') this.open.visible = false

    const pest = phase === 'look' && r.lure === 'squirrel'
    this.pest.visible = pest
    if (pest) { const k = r.at / r.span; this.pest.position.set(d.side * (-3.4 + k * 6.8), Math.abs(Math.sin(k * 16)) * 0.35, -3.6); this.pest.rotation.y = d.side > 0 ? 0 : Math.PI; this.pest.scale.setScalar(1.3) }
  }
}
