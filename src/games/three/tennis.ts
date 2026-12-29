import * as THREE from 'three'
import { Dog } from '../../long-dog-run/three/dog'
import { bake, ball, box, curved, solid, tube, type Part } from '../../long-dog-run/three/toon'
import { fences, heaps, hedges, trees } from '../../long-dog-run/three/town'
import { DEEP, HALF, NET, WIND, type TennisRules } from '../tennis'
import { KIT } from './bowl'
import { decal, disc, Stage, SUNNY, type StageOptions } from './stage'
import { badgers, cat, favourite, gnome, pot } from './things'

const LEN = 1.45, BALL = 0.14

/** Lies along x, with the end of its handle at 0. */
export const racket = (frame: string) => bake([
  { g: new THREE.TorusGeometry(0.25, 0.034, 8, 28), c: frame, s: [1.2, 1, 1], p: [0.78, 0, 0] },
  { g: tube(0.034, 0.04, 0.34, 10), c: '#4b2d22', r: [0, 0, Math.PI / 2], p: [0.1, 0, 0] }, { g: tube(0.03, 0.03, 0.24, 10), c: frame, r: [0, 0, Math.PI / 2], p: [0.38, 0, 0] },
  ...[-2, -1, 0, 1, 2].map((i): Part => ({ g: box(0.012, 0.47 - i * i * 0.045, 0.012), c: '#fffaf0', p: [0.78 + i * 0.1, 0, 0] })),
  ...[-2, -1, 0, 1, 2].map((i): Part => ({ g: box(0.57 - i * i * 0.05, 0.012, 0.012), c: '#fffaf0', p: [0.78, i * 0.085, 0] })),
])
export const tennisNet = (half: number, height: number) => bake([
  ...[-1, 1].flatMap((x): Part[] => [{ g: tube(0.06, 0.07, height + 0.12, 12), c: '#6b4a3a', p: [x * half, height / 2 + 0.06, 0] }, { g: ball(0.09, 12), c: '#f3c035', p: [x * half, height + 0.15, 0] }]),
  { g: box(half * 2, 0.075, 0.03), c: '#ffffff', p: [0, height, 0] }, { g: box(0.06, height, 0.034), c: '#ffffff', p: [0, height / 2, 0] },
  ...Array.from({ length: Math.round(half * 14) - 1 }, (_, i): Part => ({ g: box(0.014, height - 0.06, 0.014), c: '#39545a', p: [-half + (i + 1) / 7, height / 2, 0] })),
  ...[1, 2, 3, 4].map((i): Part => ({ g: box(half * 2, 0.014, 0.014), c: '#39545a', p: [0, (i / 5) * height, 0] })),
])
const chair = bake([
  ...[-1, 1].flatMap((x) => [-1, 1].map((z): Part => ({ g: tube(0.045, 0.045, 1.5, 8), c: '#fffaf0', r: [z * -0.12, 0, x * 0.12], p: [x * 0.36, 0.72, z * 0.36] }))),
  ...[0.35, 0.7, 1.05].map((y): Part => ({ g: box(0.7 - y * 0.12, 0.05, 0.05), c: '#fffaf0', p: [0, y, 0.44 - y * 0.12] })), { g: box(0.72, 0.08, 0.66), c: '#1c94a6', p: [0, 1.46, 0] },
])
const feet = [-1, 1].map((x) => bake([{ g: ball(0.17, 14), c: '#2b272f', s: [1, 0.65, 1.5], p: [x * 0.22, 0.1, 0.1] }]))
/** His sweatband. */
const band = bake([{ g: new THREE.TorusGeometry(0.385, 0.05, 8, 32), c: '#d8433b', r: [Math.PI / 2 - 0.12, 0, 0], p: [0, 1.2, 0.03] }])
const bunting = bake([
  { g: box(9, 0.02, 0.02), c: '#fffaf0', p: [0, 0.02, 0] },
  ...Array.from({ length: 18 }, (_, i): Part => ({ g: new THREE.ConeGeometry(0.2, 0.36, 3, 1), c: ['#e8536f', '#ffd257', '#1c94a6', '#fffaf0'][i % 4], r: [Math.PI, 0, 0], s: [1, 1, 0.12], p: [-4.25 + i * 0.5, -0.17, 0] })),
])

export class TennisStage extends Stage<TennisRules> {
  private dogs: Dog[]
  private rackets: THREE.Group[] = []
  private ball = solid(favourite(BALL))
  private trail: THREE.Mesh[] = []
  private past: THREE.Vector3[] = []
  private under = decal(disc(BALL * 1.15, 20), '#2f4a24', 0.45)
  private mark = decal(new THREE.RingGeometry(0.2, 0.27, 28).rotateX(-Math.PI / 2), '#fffaf0', 0.8)
  /** Closes on the ball as the moment to swipe comes. */
  private ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), curved({ color: '#fffaf0', emissive: '#fffaf0', emissiveIntensity: 0.6, transparent: true, depthTest: false, side: THREE.DoubleSide }))
  private badger = new THREE.Group()
  private body = new THREE.Group()
  private arm = new THREE.Group()
  private feet: THREE.Mesh[]
  private side = 1
  private umpire: THREE.Mesh
  private camX = 0
  private yaw = 0
  private trot = 0

  constructor(o: StageOptions<TennisRules>) {
    super(o, { ...SUNNY, near: 34, far: 95 })
    const others = KIT.filter((k) => k.body !== o.worn.body)
    this.dogs = [this.dog, ...o.rules.sides.slice(1).map((_, i) => new Dog(others[i], 'game'))]
    this.dogs.forEach((d, i) => {
      const grip = new THREE.Group()
      grip.add(solid(racket(i ? '#ef7d22' : '#1c94a6')))
      grip.position.set(0, -0.12, -0.55)
      d.hold(grip); this.rackets.push(grip)
      if (i) this.scene.add(d.group)
    })

    this.ground('#79b152', -0.03)
    const flat = (w: number, d: number, x: number, z: number, y: number, color: string) => { const m = decal(new THREE.PlaneGeometry(w, d, 1, 10).rotateX(-Math.PI / 2), color); m.position.set(x, y, z); this.scene.add(m) }
    for (let i = 0; i < 10; i++) flat(HALF * 2 + 2, 1.5, 0, -6.75 + i * 1.5, 0, i % 2 ? '#8cc460' : '#82ba57')
    const line = (w: number, d: number, x: number, z: number) => flat(w, d, x, z, 0.012, '#fdfdf2')
    for (const s of [-1, 1]) { line(0.08, DEEP * 2, s * HALF, 0); line(HALF * 2 + 0.08, 0.08, 0, s * DEEP); line(HALF * 2, 0.07, 0, s * 2.9) }
    line(0.07, 5.8, 0, 0)
    this.put(tennisNet(HALF + 0.35, NET), 0, 0)

    this.put(chair, HALF + 1.05, 0, -Math.PI / 2)
    this.umpire = this.put(badgers.hedgehog, HALF + 1.05, 0, -Math.PI / 2, 0.8, true, 1.42)
    this.put(gnome, -HALF - 1.3, -3.4, 0.6); this.put(cat, HALF + 1.5, -3.6, -0.7, 0.9)
    for (const s of [-1, 1]) {
      this.put(pot, s * (HALF + 1.1), -DEEP - 1.2, s, 0.95)
      for (let i = 0; i < 4; i++) { this.put(fences[0], s * 5.2, 4 - i * 8, 0, 1, false); this.put(hedges[0], s * 6.1, 4 - i * 8); this.put(trees[(i + s + 3) % 3][0], s * (8 + (i % 2) * 1.5), 1 - i * 7, i, 1 + (i % 2) * 0.2) }
    }
    for (let i = -1; i <= 1; i++) { this.put(hedges[0], i * 8, -DEEP - 3.2, Math.PI / 2); this.put(trees[(i + 4) % 3][0], i * 5.4 + 1, -DEEP - 6.4, i, 1.35) }
    this.put(bunting, 0, -DEEP - 2.6, 0, 1, false, 2.1)
    for (const x of [-4.5, 4.5]) this.put(tube(0.05, 0.06, 2.2, 10).toNonIndexed(), x, -DEEP - 2.6, 0, 1, true, 1.1).material = curved({ color: '#6b4a3a' })
    this.put(heaps[0], -HALF - 1.7, 1.6, 1, 0.5)

    this.body.add(solid(badgers.badger), solid(band))
    this.body.position.y = 0.34
    const bat = solid(racket('#d8433b')); bat.rotation.z = 0.15; bat.scale.setScalar(0.85)
    this.arm.add(bat); this.arm.position.set(0.2, 0.5, 0.3)
    this.body.add(this.arm)
    this.feet = feet.map((g) => solid(g))
    this.badger.add(this.body, ...this.feet)
    this.ball.castShadow = false
    for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(ballShape, curved({ color: '#fbe48a', transparent: true, opacity: 0.42 * (1 - i / 9), depthWrite: false })); this.trail.push(m); this.scene.add(m) }
    this.ring.renderOrder = 5
    this.scene.add(this.badger, this.ball, this.under, this.mark, this.ring)
  }

  protected frame(tall: boolean) { this.camera.fov = tall ? 50 : 34; this.camera.updateProjectionMatrix() }

  /** Fingers are measured the same way across and up, whatever the shape of the screen. */
  pick(sx: number, sy: number) {
    const { aspect } = this.camera
    return { ...super.pick(sx, sy), sx: sx * Math.min(1, aspect), sy: sy / Math.max(1, aspect) }
  }

  protected sync(dt: number) {
    const { rules: r, camera } = this, { ball: b, swing, dog } = r
    this.dog = this.dogs[r.up]
    const coming = r.phase === 'coming', left = r.due - r.t, happy = (r.phase === 'point' && r.won) && !this.calm
    const smooth = (k: number) => 1 - Math.exp(-dt * k)

    // Winston
    const speed = Math.abs(dog.vx), run = Math.min(1, speed / 3.2)
    this.trot += speed * dt * 4.4
    const swinging = swing.t < 0.5
    const want = swinging || (coming && left < 0.3) ? 0 : -Math.max(-1.15, Math.min(1.15, dog.vx * 0.4))
    this.yaw += (want - this.yaw) * smooth(12)
    // Winds back, meets the ball square on, and follows through.
    const back = coming ? Math.max(0, 1 - Math.max(0, left - 0.1) / 0.45) : 0
    const through = swing.t < WIND ? -1.15 * (1 - swing.t / WIND) : swing.t < 0.24 ? 2.1 * Math.sin(((swing.t - WIND) / 0.17) * (Math.PI / 2)) : 2.1 * Math.max(0, 1 - (swing.t - 0.24) / 0.26)
    const turn = swinging ? through : -0.35 - back * 0.8
    const { group } = this.dog, hop = happy ? Math.abs(Math.sin(this.clock * 11)) * 0.3 : 0
    const lift = swinging && swing.hit && swing.t < 0.3 ? Math.sin((swing.t / 0.3) * Math.PI) * (0.12 + swing.power * 0.22) : 0
    group.position.set(dog.x, hop + lift, dog.z)
    group.rotation.y = this.yaw + (swinging ? through * 0.3 : -back * 0.3)
    this.pose({ len: LEN, phase: this.trot, run: run * 0.85, side: dog.vx * 0.4, pose: happy || r.phase === 'ready' ? 0.5 : 0, glance: -1 })
    const grip = this.rackets[r.up], reach = Math.max(-0.75, Math.min(0.75, (b.y - 0.95) * 0.9))
    const dip = coming && left < 0.35 ? reach : 0
    grip.rotation.order = 'YZX'
    grip.rotation.y = turn; grip.rotation.z += (dip + 0.12 - grip.rotation.z) * smooth(22)
    // Whoever is waiting watches from beside the net.
    this.dogs.forEach((d, i) => {
      if (i === r.up) return
      d.group.position.set(-HALF - 1.05, happy ? Math.abs(Math.sin(this.clock * 10)) * 0.2 : 0, 1.5); d.group.rotation.y = -0.75
      d.update({ len: LEN, at: () => ({ x: 0, y: 0 }), phase: 0, run: 0, air: false, vy: 0, low: 0, side: 0, t: this.clock + 2, pose: 0.6, glance: b.z > 0 ? -1 : 0.5, bandana: false, rolled: 1e3, rollLength: 5 })
      this.rackets[i].rotation.set(0, -0.5, 0.1)
    })

    // The badger
    const g = r.badger, glad = r.phase === 'point' && !r.won, sad = r.phase === 'point' && r.won, swung = g.swung
    this.side += ((r.phase === 'serve' || r.phase === 'ready' ? -1 : g.side) - this.side) * smooth(14)
    const sway = Math.sin(this.clock * (Math.abs(g.vx) > 0.3 ? 16 : 5)), hurry = Math.min(1, Math.abs(g.vx) / 1.5)
    this.badger.position.set(g.x, glad && !this.calm ? Math.abs(Math.sin(this.clock * 9)) * 0.35 : Math.abs(sway) * 0.09 * hurry, -DEEP + 0.55)
    this.body.rotation.z = sway * 0.08 * hurry - g.vx * 0.05
    this.body.rotation.x = sad ? 0.28 : 0
    this.body.rotation.y = swung < 0.3 ? -this.side * Math.sin((swung / 0.3) * Math.PI) * 0.7 : 0
    this.body.scale.set(1, (sad ? 0.9 : 1) + Math.sin(this.clock * 5) * 0.015, 1)
    this.feet.forEach((f, i) => { f.position.y = Math.max(0, i ? sway : -sway) * 0.14 * hurry })
    const ready = r.phase === 'going' ? Math.max(0, 1 - left / 0.4) : 0
    this.arm.position.x = this.side * 0.2
    this.arm.scale.x = this.side < 0 ? -1 : 1
    const bat = swung < 0.35 ? 1.5 - (swung / 0.35) * 2.2 : ready * 0.9 + 0.1
    this.arm.rotation.y = (this.side < 0 ? -1 : 1) * (swung < 0.35 ? -bat : bat * 0.9)
    this.umpire.rotation.y = -Math.PI / 2 + Math.max(-0.7, Math.min(0.7, b.z * 0.14))

    // The ball
    const shown = Math.abs(b.z) < 13
    this.ball.visible = this.under.visible = shown
    this.ball.position.set(b.x, b.y + BALL, b.z)
    this.ball.rotation.set(r.t * 9, r.t * 4, 0)
    this.under.position.set(b.x, 0.03, b.z)
    const flying = shown && (coming || r.phase === 'going' || r.phase === 'point')
    if (dt > 0) { this.past.unshift(this.ball.position.clone()); this.past.length = Math.min(this.past.length, 10) }
    if (!flying) this.past.length = 0
    const pace = Math.hypot(b.vx, b.vz)
    this.trail.forEach((m, i) => { const p = this.past[i + 1]; m.visible = !!p && pace > 6; if (p) { m.position.copy(p); m.scale.setScalar(BALL * (1 - i * 0.08)) } })
    this.mark.visible = coming && !r.bounced
    this.mark.position.set(r.land.x, 0.035, r.land.z)
    const near = left - WIND
    this.ring.visible = coming && near < 0.75 && near > -0.12
    this.ring.position.copy(this.ball.position)
    this.ring.quaternion.copy(camera.quaternion)
    this.ring.scale.setScalar(BALL * 1.35 + Math.max(0, near) * 1.5)
    const ink = this.ring.material as THREE.MeshLambertMaterial
    ink.opacity = Math.min(1, (0.75 - near) * 3)
    ink.color.set(Math.abs(near) < r.margin ? '#ffd23c' : '#fffaf0'); ink.emissive.copy(ink.color)

    const tall = camera.aspect < 1
    this.camX += ((coming ? dog.x + 0.5 : dog.x * 0.5) * (tall ? 0.75 : 0.35) - this.camX) * smooth(4)
    camera.position.set(this.camX, tall ? 5.6 : 5.5, tall ? 12.6 : 15)
    camera.lookAt(this.camX * 0.75, tall ? 0.1 : 0, tall ? -0.4 : 0.6)
    this.shine(this.camX * 0.5, 0)
  }
}
const ballShape = new THREE.SphereGeometry(1, 12, 8)
