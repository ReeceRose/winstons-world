import * as THREE from 'three'
import { PROPS } from '../../long-dog-run/three/props'
import { bake, ball, curved, paint, solid, tube, type Part } from '../../long-dog-run/three/toon'
import { fences, hedges, trees } from '../../long-dog-run/three/town'
import { RADIUS, type Bite, type ParkRules, type Runner } from '../park'
import { decal, disc, Stage, type StageOptions } from './stage'
import { FOUND } from './things'

/** Coat, ears and collar, one for each rival. */
const COATS = [['#d99a4e', '#a9662f', '#e8536f'], ['#f1e6d2', '#c98b52', '#4fb7c6'], ['#4a4650', '#2f2c35', '#ffd257'], ['#b8683a', '#7d4124', '#7fc46a'], ['#e8c98f', '#d8ab63', '#8a6bb5'], ['#8f8a94', '#5d5964', '#ef7d22'], ['#c97b4a', '#f1e6d2', '#3a6ea5'], ['#6b4a3a', '#d9a878', '#ffffff'], ['#f3efe8', '#4a4650', '#d23b34']]
const heads = COATS.map(([coat, ears, collar]) => bake([
  { g: ball(0.27, 18), c: coat, s: [0.95, 0.9, 1.05], p: [0, 0.82, -0.2] }, { g: new THREE.CapsuleGeometry(0.115, 0.3, 6, 14), c: coat, r: [1.45, 0, 0], p: [0, 0.75, -0.56] },
  { g: ball(0.06, 12), c: '#2b1712', p: [0, 0.78, -0.82] }, { g: tube(0.16, 0.2, 0.36, 14), c: coat, r: [-0.5, 0, 0], p: [0, 0.62, -0.05] },
  { g: new THREE.TorusGeometry(0.2, 0.04, 8, 22), c: collar, r: [1.1, 0, 0], p: [0, 0.62, -0.04] },
  ...[-1, 1].flatMap((x): Part[] => [{ g: ball(0.15, 14), c: ears, s: [0.42, 1.55, 1], r: [0, 0, x * 0.55], p: [x * 0.32, 0.68, -0.14] }, { g: ball(0.045, 10), c: '#2b1712', p: [x * 0.12, 0.91, -0.41] }, { g: ball(0.014, 6), c: '#ffffff', p: [x * 0.115, 0.93, -0.45] }]),
]))
const legs = COATS.map(([coat]) => bake([{ g: tube(0.09, 0.075, 0.42, 10), c: coat, p: [0, -0.19, 0] }, { g: ball(0.1, 10), c: '#fff4e2', s: [1, 0.6, 1.4], p: [0, -0.37, -0.04] }]))
const tails = COATS.map(([coat, tip]) => bake([{ g: new THREE.CapsuleGeometry(0.05, 0.4, 4, 8), c: coat, r: [0.7, 0, 0], p: [0, 0.18, 0.14] }, { g: ball(0.07, 8), c: tip, p: [0, 0.36, 0.28] }]))
const RINGS = 44, SIDES = 10

/** A name painted once, floating over its owner. */
function label(text: string) {
  const c = document.createElement('canvas'), x = c.getContext('2d')!, font = '44px "Bagel Fat One"'
  x.font = font
  c.width = Math.ceil(x.measureText(text).width) + 24; c.height = 60
  x.font = font; x.textAlign = 'center'; x.lineWidth = 9; x.lineJoin = 'round'
  x.strokeStyle = '#4b2d22'; x.strokeText(text, c.width / 2, 45)
  x.fillStyle = '#fff4dc'; x.fillText(text, c.width / 2, 45)
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, fog: false, toneMapped: false }))
  s.scale.set((c.width / c.height) * 0.62, 0.62, 1); s.renderOrder = 6
  return s
}

/** A long dog drawn cheaply, so ten fit on a phone. */
class Rival {
  group = new THREE.Group()
  private body = new THREE.BufferGeometry()
  private head: THREE.Mesh
  private tail: THREE.Mesh
  private legs: THREE.Mesh[]
  private name: THREE.Sprite

  constructor(r: Runner) {
    const i = (r.coat - 1) % COATS.length, n = (RINGS + 1) * (SIDES + 1), col = new Float32Array(n * 3), idx: number[] = [], top = new THREE.Color(COATS[i][0]), low = top.clone().lerp(new THREE.Color('#fff4e2'), 0.35)
    for (let a = 0; a <= RINGS; a++) for (let b = 0; b <= SIDES; b++) {
      const k = a * (SIDES + 1) + b
      ;(Math.cos((b / SIDES) * Math.PI * 2) > -0.4 ? top : low).toArray(col, k * 3)
      if (a < RINGS && b < SIDES) { const d = k + SIDES + 1; idx.push(k, d, k + 1, d, d + 1, k + 1) }
    }
    this.body.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    this.body.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    this.body.setAttribute('color', new THREE.BufferAttribute(col, 3))
    this.body.setIndex(idx)
    const m = solid(this.body, paint)
    m.frustumCulled = false
    this.head = solid(heads[i]); this.tail = solid(tails[i])
    this.legs = [0, 1, 2, 3].map(() => solid(legs[i]))
    this.name = label(r.name)
    this.group.add(m, this.head, this.tail, ...this.legs, this.name)
  }

  update(r: Runner, t: number) {
    const { dog, size } = r, pos = this.body.attributes.position, nor = this.body.attributes.normal, full = dog.len + 0.3
    for (let a = 0; a <= RINGS; a++) {
      const u = a / RINGS, b = (u - Math.sin(u * Math.PI * 2) * 0.09) * full - 0.15, p = dog.body(b), q = dog.body(b + 0.12)
      const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1, rx = dz / d, rz = -dx / d
      const e = Math.min(1, Math.min(b + 0.15, full - 0.15 - b) / (0.28 * size)), cap = Math.sqrt(Math.max(0, 1 - (1 - e) ** 2)), w = 0.24 * size * cap
      const y = 0.46 * size + Math.sin(dog.phase - b * 1.6) * 0.035
      for (let s = 0; s <= SIDES; s++) {
        const an = (s / SIDES) * Math.PI * 2, sx = Math.sin(an), sy = Math.cos(an), k = a * (SIDES + 1) + s
        pos.setXYZ(k, p.x + rx * sx * w, y + sy * w, p.z + rz * sx * w)
        nor.setXYZ(k, rx * sx, sy, rz * sx)
      }
    }
    pos.needsUpdate = nor.needsUpdate = true
    const face = (m: THREE.Object3D, b: number, y: number, side = 0) => {
      const p = dog.body(b), q = dog.body(b + 0.15), yaw = Math.atan2(q.x - p.x, q.z - p.z)
      m.position.set(p.x + Math.cos(yaw) * side, y, p.z - Math.sin(yaw) * side)
      m.rotation.order = 'YXZ'; m.rotation.y = yaw; m.scale.setScalar(size)
    }
    face(this.head, 0, 0); this.head.rotation.y = dog.heading
    face(this.tail, dog.len, 0.5 * size); this.tail.rotation.z = Math.sin(t * 13 + r.coat) * 0.4
    this.legs.forEach((l, i) => { const side = i % 2 ? 1 : -1; face(l, i < 2 ? 0.15 : dog.len - 0.1, 0.41 * size, side * 0.15 * size); l.rotation.x = Math.sin(dog.phase + (side > 0 ? 0.6 : 0) + (i < 2 ? 0 : 2.6)) * 0.8 })
    this.name.position.set(dog.x, 1.9 * size, dog.z)
  }
}

const crumb = new THREE.IcosahedronGeometry(0.19, 1)
const CRUMBS = ['#fff4dc', '#ffd257', '#f2a5b5', '#a6e3ee', '#ffb566'].map((c) => new THREE.Color(c))
const MOST = 500

export class ParkStage extends Stage<ParkRules> {
  private rivals = new Map<Runner, Rival>()
  private treats = new THREE.InstancedMesh(crumb, curved({ color: '#ffffff' }), MOST)
  private links = new THREE.InstancedMesh(PROPS.sausage, paint, MOST)
  private crown = solid(FOUND.crown)
  private place = new THREE.Matrix4()
  private look = new THREE.Vector3()
  private zoom = 1

  constructor(o: StageOptions<ParkRules>) {
    super(o)
    this.ground('#7fb455')
    const lawn = decal(disc(RADIUS, 72), '#8cc25c'); lawn.position.y = -0.01; this.scene.add(lawn)
    // Paths give a sense of speed where there is nothing else to pass.
    for (const r of [8, 16, 24]) { const ring = decal(new THREE.RingGeometry(r, r + 1.1, 80).rotateX(-Math.PI / 2), '#9dce6c'); ring.position.y = 0.005; this.scene.add(ring) }
    for (let i = 0; i < 40; i++) { const a = i * 2.4, r = Math.sqrt(i / 40) * (RADIUS - 2), d = decal(disc(0.5 + (i % 3) * 0.3, 14), '#80b553'); d.position.set(Math.cos(a) * r, 0.01, Math.sin(a) * r); this.scene.add(d) }
    const n = Math.round((2 * Math.PI * (RADIUS + 0.5)) / 8)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, at = (g: THREE.BufferGeometry, r: number, turn: number, size = 1) => this.put(g, Math.cos(a) * r, Math.sin(a) * r, turn, size)
      at(fences[0], RADIUS + 0.6, -a, 1.02); at(hedges[0], RADIUS + 2, -a, 1.08); at(trees[i % 3][0], RADIUS + 4.6 + (i % 2) * 1.6, i, 1.2)
    }
    for (const m of [this.treats, this.links]) { m.frustumCulled = false; m.castShadow = true; m.count = 0; this.scene.add(m) }
    this.treats.setColorAt(0, CRUMBS[0])
    this.scene.add(this.crown)
    this.follow(1)
  }

  protected frame(tall: boolean) { this.camera.fov = tall ? 50 : 40; this.camera.updateProjectionMatrix() }

  private follow(k: number) {
    const { me } = this.rules, { camera } = this
    // Looks a little ahead, and backs off as he grows.
    const x = me.dog.x - Math.sin(me.dog.heading) * 1.5, z = me.dog.z - Math.cos(me.dog.heading) * 1.5
    this.look.lerp(new THREE.Vector3(x, 0, z), k)
    this.zoom += (1 + Math.min(1, (me.dog.len - 1.7) / 20) * 0.75 - this.zoom) * k
    camera.position.set(this.look.x, 14.5 * this.zoom, this.look.z + 8 * this.zoom)
    camera.lookAt(this.look)
    camera.updateMatrixWorld()
    this.shine(this.look.x, this.look.z)
  }

  private scatter(m: THREE.InstancedMesh, list: Bite[], y: number, size: number) {
    m.count = Math.min(MOST, list.length)
    for (let i = 0; i < m.count; i++) {
      const f = list[i], bob = Math.sin(this.clock * 4 + f.look * 9) * 0.05
      this.place.makeRotationY(this.clock * 1.5 + f.look * 6).scale(new THREE.Vector3(size, size, size)).setPosition(f.x, y + bob, f.z)
      m.setMatrixAt(i, this.place)
    }
    m.instanceMatrix.needsUpdate = true
  }

  protected sync(dt: number) {
    const r = this.rules, { me } = r
    this.dog.group.visible = !me.out
    this.walk(me.dog, { run: me.dash ? 1.1 : 0.8 }, me.size)
    for (const v of r.rivals) {
      let d = this.rivals.get(v)
      if (!d) { d = new Rival(v); this.rivals.set(v, d); this.scene.add(d.group) }
      d.group.visible = !v.out
      if (!v.out && Math.hypot(v.dog.x - me.dog.x, v.dog.z - me.dog.z) < 26 + v.dog.len) d.update(v, this.clock)
    }
    const bones = r.food.filter((f) => f.kind === 'bone')
    this.scatter(this.treats, bones, 0.2, 1)
    bones.slice(0, MOST).forEach((f, i) => this.treats.setColorAt(i, CRUMBS[Math.floor(f.look * CRUMBS.length)]))
    if (this.treats.instanceColor) this.treats.instanceColor.needsUpdate = true
    this.scatter(this.links, r.food.filter((f) => f.kind === 'sausage'), 0.3, 0.75)
    // The longest dog in the park wears the crown.
    const first = r.all.filter((d) => !d.out).sort((a, b) => b.full - a.full)[0]
    this.crown.visible = !!first
    if (first) { this.crown.position.set(first.dog.x - Math.sin(first.dog.heading) * 0.15, 1.3 * first.size, first.dog.z - Math.cos(first.dog.heading) * 0.15); this.crown.scale.setScalar(first.size); this.crown.rotation.y = first.dog.heading }
    this.follow(1 - Math.exp(-dt * 6))
  }
}
