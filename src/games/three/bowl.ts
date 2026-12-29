import * as THREE from 'three'
import { Dog } from '../../long-dog-run/three/dog'
import { bake, ball, box, solid, tube, type Part } from '../../long-dog-run/three/toon'
import { fences, heaps, hedges, trees } from '../../long-dog-run/three/town'
import type { Outfit } from '../../save'
import { BACK, BODY, HALF, HEAD, type BowlRules } from '../bowl'
import { AUTUMN, decal, Stage, type StageOptions } from './stage'

/** The top of the lane. */
const TOP = 0.16
const LEN = 1.55
/** What the other players wear. The first wears whatever is on in the wardrobe. */
export const KIT: Outfit[] = [{ body: 'bee' }, { body: 'hotdog' }, { body: 'raincoat' }, { body: 'jumper' }]

/** White, with a teal collar like Winston's. */
export const pin = bake([
  { g: new THREE.LatheGeometry([[0, 0], [0.1, 0], [0.13, 0.05], [0.19, 0.3], [0.17, 0.45], [0.085, 0.64], [0.08, 0.7], [0.115, 0.82], [0.1, 0.92], [0.05, 0.97], [0, 0.98]].map(([x, y]) => new THREE.Vector2(x, y)), 20), c: '#fffaf0' },
  { g: new THREE.TorusGeometry(0.086, 0.026, 8, 20), c: '#1c94a6', r: [Math.PI / 2, 0, 0], p: [0, 0.66, 0] }, { g: ball(0.035, 8), c: '#f3c035', p: [0, 0.62, 0.1] },
])
const long = HEAD + 5.4, middle = 0.6 - long / 2
/** Long boxes are cut up, so that they follow the curve of the world. */
const strip = (w: number, h: number) => new THREE.BoxGeometry(w, h, long, 1, 1, 24)
const lane = bake([
  ...Array.from({ length: 7 }, (_, i): Part => ({ g: strip((HALF * 2) / 7, TOP), c: ['#e0ad6b', '#d8a05c', '#e6b678'][i % 3], p: [((i - 3) * HALF * 2) / 7, TOP / 2, middle] })),
  ...[-1, 1].flatMap((x): Part[] => [{ g: strip(0.6, 0.04), c: '#7a5039', p: [x * (HALF + 0.3), 0.03, middle] }, { g: strip(0.16, 0.34), c: '#a63d2a', p: [x * (HALF + 0.68), 0.17, middle] }]),
])
/** Where he takes his run-up. */
const mat = bake([{ g: new THREE.BoxGeometry(HALF * 2 + 1.5, TOP, 5, 1, 1, 6), c: '#c98d52', p: [0, TOP / 2, 3.1] }, { g: box(HALF * 2, 0.012, 0.09), c: '#4b2d22', p: [0, TOP + 0.004, 0.1] }])
const arch = bake([
  ...[-1, 1].flatMap((x): Part[] => [{ g: tube(0.15, 0.18, 2.9, 12), c: '#6b4a3a', p: [x * (HALF + 0.95), 1.45, 0] }, { g: ball(0.24, 14), c: '#f3c035', p: [x * (HALF + 0.95), 3.0, 0] }]),
  { g: new THREE.CapsuleGeometry(0.24, HALF * 2 + 1.3, 8, 18), c: '#b84a33', r: [0, 0, Math.PI / 2], p: [0, 2.55, 0] }, { g: new THREE.CapsuleGeometry(0.06, HALF * 2 + 0.6, 4, 10), c: '#d9705a', r: [0, 0, Math.PI / 2], p: [0, 2.68, 0.19] },
])
const arrow = new THREE.ShapeGeometry(new THREE.Shape([[0, 0.34], [0.13, 0], [0, 0.09], [-0.13, 0]].map(([x, y]) => new THREE.Vector2(x, y)))).rotateX(-Math.PI / 2)

export class BowlStage extends Stage<BowlRules> {
  private dogs: Dog[]
  private guide: THREE.Mesh[] = []
  private camZ = 0
  private camX = 0
  private slid = 0
  /** Seconds since he came back to the line. */
  private fresh = 1
  private was = 'aim'

  constructor(o: StageOptions<BowlRules>) {
    super(o, { ...AUTUMN, near: 34, far: 95 })
    const others = KIT.filter((k) => k.body !== o.worn.body)
    this.dogs = [this.dog, ...o.rules.frames.slice(1).map((_, i) => new Dog(others[i], 'game'))]
    for (const d of this.dogs.slice(1)) this.scene.add(d.group)
    this.ground('#86ba58', -0.02, 220, 0, -40)
    this.put(lane, 0, 0); this.put(mat, 0, 0); this.put(arch, 0, -HEAD - 2.9)
    for (const [x, z, k] of [[-1.3, 0.1, 1.5], [0, -0.3, 1.8], [1.3, 0.1, 1.5]]) this.put(heaps[0], x, -BACK - 0.5 + z, x, k)
    for (const x of [-2, -1, 0, 1, 2]) { const a = decal(arrow, '#7a4a2c'); a.position.set(x * 0.52, TOP + 0.01, -4.6 + Math.abs(x) * 0.5); this.scene.add(a) }
    for (let i = 0; i < 9; i++) { const g = decal(arrow, '#fffaf0', 0.95 - i * 0.09); g.position.y = TOP + 0.015; this.guide.push(g); this.scene.add(g) }
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
      this.put(fences[0], s * 4.6, 1 - i * 8, 0, 1, false)
      this.put(hedges[0], s * 5.5, 1 - i * 8)
      this.put(trees[(i + s + 3) % 3][0], s * (7.6 + (i % 2) * 1.6), -2 - i * 7 + s, i, 1 + (i % 2) * 0.25)
      if ((i + s) % 2) this.put(heaps[0], s * 3.5, -4 - i * 6, i, 0.7)
    }
    for (const x of [-9, -3, 3, 9]) this.put(trees[Math.abs(x) % 3][0], x, -BACK - 10, x, 1.4)
  }

  protected frame(tall: boolean) { this.camera.fov = tall ? 50 : 36; this.camera.updateProjectionMatrix() }

  protected sync(dt: number) {
    const { rules: r, camera } = this, moving = r.phase === 'slide' || r.phase === 'gutter', aiming = r.phase === 'aim'
    if (aiming && this.was !== 'aim') this.fresh = 0
    this.was = r.phase
    this.fresh = Math.min(1, this.fresh + dt / 0.55)
    this.dog = this.dogs[r.up]
    this.slid += ((moving || r.phase === 'settle' || r.phase === 'result' ? 1 : 0) - this.slid) * (1 - Math.exp(-dt * 14))
    if (aiming && this.fresh < 0.1) this.slid = 0

    const { group } = this.dog, gutter = Math.abs(r.x) > HALF && r.z < BACK - 1 || r.phase === 'gutter'
    const trot = aiming ? (1 - this.fresh) * 2.4 : 0, wound = r.charging ? r.charge * 0.35 : 0, fx = Math.sin(r.yaw), fz = Math.cos(r.yaw)
    group.position.set(r.x + fx * BODY, gutter ? 0.05 : TOP, -(r.z + fz * BODY) + trot + wound)
    group.rotation.y = -r.yaw
    const cheer = r.phase === 'result' && r.standing === 0 && !this.calm ? Math.abs(Math.sin(this.clock * 11)) * 0.28 : 0
    group.position.y += cheer
    this.pose({ len: LEN, low: this.slid, phase: trot ? this.clock * 13 : 0, run: trot ? 0.8 : 0, side: r.vx * 0.6 + (r.turning && r.turned < 1 ? r.turning * 3 : 0), pose: aiming && !r.charging && this.fresh === 1 && !r.finger ? 0.55 : 0, glance: -1 })
    // Whoever is waiting watches from beside the lane.
    let seat = 0
    this.dogs.forEach((d, i) => {
      if (i === r.up) return
      const side = seat % 2 ? 1 : -1, back = Math.floor(seat++ / 2)
      const happy = r.phase === 'result' && r.standing === 0 && !this.calm ? Math.abs(Math.sin(this.clock * 10 + i)) * 0.25 : 0
      d.group.position.set(side * (HALF + 1.25), happy, -3.2 - back * 2.6); d.group.rotation.y = side * 0.35
      d.update({ len: LEN, at: () => ({ x: 0, y: 0 }), phase: 0, run: 0, air: false, vy: 0, low: 0, side: 0, t: this.clock + i * 2, pose: moving ? 0 : 0.6, glance: side, bandana: false, rolled: 1e3, rollLength: 5 })
    })

    this.each(r, r.pins, () => { const g = new THREE.Group(); g.rotation.order = 'YXZ'; g.add(solid(pin)); return g }, (o, p) => {
      o.visible = !p.gone
      // Tips over the way it was hit, about its base.
      const tip = p.down ? Math.min(1, p.t / 0.28) : 0
      if (p.down && p.t < 0.3 && Math.hypot(p.vx, p.vz) > 0.1) o.rotation.y = Math.atan2(p.vx, -p.vz)
      o.rotation.x = tip * (Math.PI / 2)
      o.children[0].rotation.y = p.down ? p.t * 5 * Math.max(0, 1 - p.t) : 0
      const out = Math.abs(p.x) > HALF
      o.position.set(p.x, (out && p.y < 0.1 ? 0.05 : TOP) + p.y + tip * 0.16, -p.z)
    })

    // Shows which way is straight on, and how hard he will go.
    const reach = r.charging ? 1 + r.charge * 8 : 5
    this.guide.forEach((g, i) => { g.visible = aiming && i < reach; g.position.x = r.x + (r.charging ? -r.axis.x * 0.02 * i * (8 - i) : 0); g.position.z = -1.1 - i * 0.62 - ((this.clock * 0.6) % 1) * 0.3 })

    const tall = camera.aspect < 1, end = HEAD - (tall ? 5.2 : 4.6)
    // Stop short of the pins, to see all of them fall.
    const wantZ = aiming ? 0 : Math.max(0, Math.min(end, r.z + 0.6)), wantX = aiming ? r.x * 0.35 : r.x * 0.2 * (1 - this.camZ / HEAD)
    const quick = 1 - Math.exp(-dt * (aiming ? 5 : 8))
    this.camZ += (wantZ - this.camZ) * quick; this.camX += (wantX - this.camX) * quick
    const near = this.camZ / end
    camera.position.set(this.camX, (tall ? 4.1 : 3.1) + near * 0.5, -this.camZ + (tall ? 5.4 : 5.6) - near * 0.8)
    camera.lookAt(this.camX * 0.8, tall ? 0.5 + near * 0.3 : 0.75, -this.camZ - 5.6)
    this.shine(0, -this.camZ - 6)
  }
}
