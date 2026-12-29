import * as THREE from 'three'
import type { Outfit } from '../../save'
import { fabric, type Fabric } from './knit'
import { ease, lock, loft, sculpt, type Clay, type V3 } from './sculpt'
import { bake, ball, bend, box, cone, curved, solid, tube, type Part } from './toon'

const FUR = '#3f2b2a', FUR_TOP = '#48322f', FUR_LIGHT = '#694a42', EAR_TIP = '#86604f', TAN = '#ae7450', PALE = '#cda88c', WHITE = '#f1e4d6'
const RINGS = 64, SIDES = 28, BUN = 48, MUSTARD = 170

/** The start screen gets sculpted hair and richer shading. Runs use the same dog, kept simple. */
export type Detail = 'hero' | 'game'

export interface DogPose {
  len: number
  /** Where the body is, a given distance behind his chest. */
  at: (behind: number) => { x: number; y: number; /** Only needed when he bends round corners. */ z?: number }
  phase: number
  run: number
  air: boolean
  vy: number
  low: number
  /** Sideways speed, for ear swing and lean. */
  side: number
  t: number
  /** 0 looks ahead, 1 looks round at the camera. */
  pose: number
  /** Which way he looks round when posing: 1 is his right, -1 his left. */
  glance?: number
  bandana: boolean
  /** How far he has run since he last ducked, and how far a roll takes. */
  rolled: number
  rollLength: number
  /** 1 spreads his front legs out past his head, to hang on with. */
  cling?: number
}

/** Winston in 3D, facing -z with his chest at z = 0. How he should look: docs/WINSTON.md. */
export class Dog {
  /** The top of his head in screen pixels, as last drawn. */
  crown(camera: THREE.Camera) {
    const p = this.head.localToWorld(new THREE.Vector3(0, 0.26, -0.1)).project(camera)
    return { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight }
  }

  group = new THREE.Group()
  private body: THREE.BufferGeometry
  private legs: THREE.Group[] = []
  private head = new THREE.Group()
  private ears: THREE.Group[] = []
  private lids: THREE.Mesh[] = []
  private tail = new THREE.Group()
  private bandana: THREE.Mesh
  private cape?: THREE.Mesh
  /** A knitted tube over his body, with a cuff at each end. */
  private knit?: Fabric & { tube: THREE.BufferGeometry; cuffs: THREE.BufferGeometry[] }
  /** Two halves of a hot dog bun, and the mustard down his back. */
  private bun?: THREE.BufferGeometry[]
  private skirt?: THREE.Mesh
  private coat: THREE.Material
  private hero: boolean
  private bare: boolean

  constructor(worn: Outfit, detail: Detail) {
    this.hero = detail === 'hero'
    this.bare = !worn.body || worn.body === 'cape'
    this.coat = this.hero ? heroCoat : gameCoat
    this.body = bodyGeometry(worn.body)
    this.group.add(this.mesh(this.body))
    if (this.hero) this.group.add((this.skirt = this.mesh(sculpt(this.skirtLocks()))))

    for (let i = 0; i < 4; i++) {
      const front = i < 2, leg = new THREE.Group()
      const parts: Clay[] = [
        { g: loft([[0, 0.14, 0, 0.1, 0.08], [0, 0.04, 0.01, front ? 0.13 : 0.17, 0.11], [0, -0.12, 0.015, 0.105, 0.09], [0, -0.26, 0.015, 0.1, 0.09], [0, -0.35, 0.01, 0.112, 0.1], [0, -0.39, 0, 0.06, 0.06]], 'y', 26, 20), c: shade((p) => mix(FUR, TAN, ease(-0.08, -0.17, p.y))) },
        { g: ball(0.105, 22), c: PALE, s: [1.02, 0.6, 1.4], p: [0, -0.375, -0.055] },
      ]
      // Toes.
      for (const x of [-0.055, 0, 0.055]) parts.push({ g: ball(0.042, 14), c: PALE, s: [1, 0.85, 1.1], p: [x, -0.388, -0.175 + Math.abs(x) * 0.35] })
      if (this.hero) for (let k = 0; k < 15; k++) {
        const a = -1.5 + (k % 5) * 0.75, y = -0.06 - Math.floor(k / 5) * 0.085, x = Math.sin(a), z = Math.cos(a)
        parts.push(lock({ from: [x * 0.085, y, 0.015 + z * 0.075], dir: [x * 0.4, -1, z * 0.55], out: [x, 0, z], len: 0.19, w: 0.034, root: k < 5 ? FUR_LIGHT : TAN, tip: PALE, seed: k }))
      }
      leg.add(this.mesh(sculpt(parts)))
      this.legs.push(leg)
      this.group.add(leg)
    }
    this.makeHead(worn.head)
    this.group.add(this.head)
    this.makeTail()

    // His orange bandana, worn while it can save him from a crash.
    const cloth = new THREE.BufferGeometry()
    cloth.setAttribute('position', new THREE.Float32BufferAttribute([-0.3, 0.12, 0.05, 0.3, 0.12, 0.05, 0, 0.05, 0.62], 3))
    cloth.setIndex([0, 2, 1]); cloth.computeVertexNormals()
    this.bandana = new THREE.Mesh(bake([
      { g: new THREE.TorusGeometry(0.3, 0.055, 8, 24), c: '#ef7d22', r: [0.3, 0, 0] },
      { g: cloth, c: '#ef7d22', p: [0, 0.2, 0.02] }, { g: cloth, c: '#fff4dc', p: [0, 0.212, 0.06], s: [0.55, 1, 0.55] },
    ]), curved({ vertexColors: true, side: THREE.DoubleSide }))
    this.group.add(this.bandana)

    const weave = fabric(worn.body)
    if (weave) {
      const tube = tubeGeometry(RINGS, SIDES, () => new THREE.Color('#fff'))
      tube.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(tube.attributes.position.count * 2), 2))
      const cuffs = [0, 1].map(() => tubeGeometry(CUFF.length - 1, SIDES, () => new THREE.Color(weave.cuff)))
      const m = this.mesh(tube)
      m.material = this.hero ? new THREE.MeshPhysicalMaterial({ map: weave.map, roughness: 0.9 }) : curved({ map: weave.map })
      if (this.hero) m.material.onBeforeCompile = bend
      this.group.add(m, ...cuffs.map((g) => this.mesh(g)))
      this.knit = { ...weave, tube, cuffs }
    }
    if (worn.body === 'hotdog') {
      const crust = (_: number, a: number) => mix('#c97b34', '#eaa957', ease(-0.5, 0.9, Math.cos(a)))
      this.bun = [
        tubeGeometry(BUN, 18, (i, a) => (Math.sin(a) > 0.35 ? mix('#f9e2b0', '#eaa957', ease(0.6, 1, Math.cos(a))) : crust(i, a))),
        tubeGeometry(BUN, 18, (i, a) => (Math.sin(a) < -0.35 ? mix('#f9e2b0', '#eaa957', ease(0.6, 1, Math.cos(a))) : crust(i, a))),
        tubeGeometry(MUSTARD, 7, () => new THREE.Color('#ffc928')),
      ]
      for (const g of this.bun) this.group.add(this.mesh(g))
    }
    if (worn.body === 'cape') {
      this.cape = solid(new THREE.PlaneGeometry(1, 1, 6, 14), curved({ color: '#c93434', side: THREE.DoubleSide }))
      this.cape.frustumCulled = false
      this.group.add(this.cape)
    }
  }

  /** Puts something in his mouth, or takes it out. It goes where his head goes. */
  hold(o: THREE.Object3D) { this.head.add(o) }

  private mesh(g: THREE.BufferGeometry) {
    const m = solid(g, this.coat)
    m.frustumCulled = false
    return m
  }

  /** Feathering along his belly, for the length he stands at on the start screen. */
  private skirtLocks() {
    const locks: Clay[] = [], len = 2.05
    for (const x of [-1, 1]) for (let i = 0; i < 20; i++) {
      const z = 0.16 + (i / 19) * (len - 0.2)
      if (!this.bare && z < len * 0.86) continue
      locks.push(lock({ from: [x * 0.19, 0.42, z], dir: [x * 0.12, -1, 0.38], out: [x, -0.2, 0], len: 0.15 + ((i * 7) % 5) * 0.022, w: 0.05 + (i % 3) * 0.008, wave: 0.1, root: FUR, tip: FUR_LIGHT, seed: i * 1.7 }))
    }
    // The deep ruff on his chest.
    for (let row = 0; row < 4; row++) for (let i = -3; i <= 3; i++) {
      const a = i * 0.36 + (row % 2) * 0.18, x = Math.sin(a), z = -Math.cos(a)
      const bib = Math.abs(a) < 0.19 && row > 0 && row < 3
      locks.push(lock({ from: [x * 0.24, 0.74 - row * 0.09, 0.05 + z * 0.24], dir: [x * 0.12, -1, z * 0.08], out: [x, 0, z], len: 0.22 + ((i * i + row) % 3) * 0.035, w: bib ? 0.036 : 0.045, wave: 0.09, root: bib ? '#a88c7c' : FUR, tip: bib ? WHITE : FUR_LIGHT, seed: row * 3 + i }))
    }
    return locks
  }

  private makeTail() {
    const curve = (t: number): V3 => [0, -0.02 + t * 0.62, -0.04 + Math.sin(t * 2.7) * 0.2]
    const parts: Clay[] = [{
      g: loft([0, 0.12, 0.35, 0.6, 0.82, 1].map((t, i) => { const [x, y, z] = curve(t), w = [0.05, 0.075, 0.1, 0.115, 0.075, 0][i]; return [x, y, z, w, w * 0.8] }), 'y', 30, 18),
      c: shade((p) => mix(FUR, EAR_TIP, ease(0.1, 0.62, p.y))),
    }]
    if (this.hero) for (let i = 0; i < 40; i++) {
      const t = 0.12 + (i / 40) * 0.82, a = i * 2.4, [x, y, z] = curve(t), sx = Math.sin(a), sz = Math.cos(a)
      parts.push(lock({ from: [x + sx * 0.05, y, z + sz * 0.045], dir: [sx * 0.55, 0.75 - t * 0.5, 0.5 + sz * 0.4], out: [sx, 0.2, sz], len: 0.17 + Math.sin(t * 3) * 0.1, w: 0.036, root: mix(FUR, EAR_TIP, t).getStyle(), tip: mix(FUR_LIGHT, PALE, t).getStyle(), seed: i }))
    }
    this.tail.add(this.mesh(sculpt(parts)))
    this.group.add(this.tail)
  }

  private makeHead(hat?: string) {
    // A narrow skull and a long, slim snout: z, centre height, half-width, half-height.
    const line = [[0.3, 0, 0, 0], [0.27, 0.01, 0.11, 0.11], [0.12, 0.035, 0.225, 0.205], [-0.05, 0.04, 0.232, 0.208], [-0.18, 0.012, 0.19, 0.176], [-0.29, -0.034, 0.138, 0.134], [-0.43, -0.066, 0.112, 0.107], [-0.57, -0.08, 0.1, 0.092], [-0.66, -0.082, 0.08, 0.072], [-0.7, -0.08, 0, 0]]
    const height = (p: THREE.Vector3) => {
      let k = 0
      while (k < line.length - 2 && line[k + 1][0] > p.z) k++
      const [z0, y0, , h0] = line[k], [z1, y1, , h1] = line[k + 1], u = Math.min(1, Math.max(0, (p.z - z0) / (z1 - z0)))
      return (p.y - (y0 + (y1 - y0) * u)) / Math.max(0.03, h0 + (h1 - h0) * u)
    }
    const face = shade((p) => {
      const x = Math.abs(p.x), up = height(p), c = mix(FUR, FUR_TOP, ease(0.2, 0.9, up))
      // Tan runs along the sides of the snout and up onto the cheeks. The top stays chocolate.
      const snout = ease(-0.17, -0.24, p.z) * ease(0.3, 0.14, up), cheek = ease(0.05, -0.02, p.z) * ease(-0.18, -0.32, up)
      c.lerp(tan, Math.max(snout, cheek))
      c.lerp(white, ease(-0.36, -0.46, p.z) * ease(-0.62, -0.74, up))
      // Eyebrow dots.
      return c.lerp(tan, 1 - ease(0.017, 0.04, Math.hypot(x - 0.082, (p.y - 0.158) * 1.15, (p.z + 0.19) * 0.45)))
    })
    const parts: Clay[] = [
      { g: loft(line.map(([z, y, w, h]) => [0, y, z, w, h]), 'z', 120, 72), c: face },
      { g: loft([[0, 0.06, 0.14, 0.12, 0.12], [0, -0.06, 0.12, 0.175, 0.17], [0, -0.22, 0.16, 0.19, 0.185], [0, -0.4, 0.24, 0.215, 0.215], [0, -0.52, 0.3, 0.12, 0.12]], 'y', 40, 40), c: shade((p) => mix(FUR, WHITE, ease(0.045, 0.03, Math.hypot(p.x, (p.y + 0.36) * 0.5)) * (p.z < 0.12 ? 1 : 0))) },
    ]
    // The mohawk: a few soft wisps on the crown that flop to one side. Keep it small.
    const wisps: [number, number, number, number][] = this.hero
      ? [[-0.02, -0.03, 0.065, 0.1], [0.012, -0.02, 0.085, 0.5], [-0.006, 0.0, 0.1, 0.35], [0.02, 0.02, 0.085, 0.8], [-0.016, 0.03, 0.08, 0.2], [0.004, 0.05, 0.09, 0.6], [0.018, 0.06, 0.07, 0.9]]
      : [[-0.012, -0.02, 0.08, 0.1], [0.008, 0.02, 0.11, 0.45], [0.004, 0.06, 0.09, 0.75]]
    wisps.forEach(([x, z, len, flop], i) => parts.push(lock({ from: [x, 0.228, z], dir: [flop, 1, 0.7], out: [0, 0.2, 1], len, w: this.hero ? 0.011 : 0.018, root: FUR_LIGHT, tip: '#b48c70', wave: 0.12, seed: i })))
    this.head.add(this.mesh(sculpt(parts)))

    const extra: Part[] = []
    const gloss: Part[] = [{ g: ball(0.046, 26), c: '#6d4844', s: [1.25, 0.86, 0.8], p: [0, -0.046, -0.685] }]
    for (const x of [-1, 1]) {
      // Big amber eyes that face forwards.
      const eye: V3 = [x * 0.104, 0.07, -0.236]
      const off = (d: number, dx = 0, dy = 0): V3 => [eye[0] + x * 0.3 * d + dx, eye[1] + dy, eye[2] - d]
      gloss.push({ g: ball(0.06, 28), c: '#1c100d', p: eye }, { g: ball(0.0525, 28), c: '#96622f', p: off(0.0135) }, { g: ball(0.0385, 26), c: '#120806', p: off(0.0325) }, { g: ball(0.0105, 14), c: '#ffffff', p: off(0.0655, 0.011, 0.018) }, { g: ball(0.005, 10), c: '#ffffff', p: off(0.069, -0.011, -0.012) })
      const lid = solid(sculpt([{ g: new THREE.SphereGeometry(0.0745, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), c: FUR }]), this.coat)
      lid.position.set(...eye)
      this.lids.push(lid)
      this.head.add(lid)
      const mouth = new THREE.CatmullRomCurve3(([[0, -0.13, -0.672], [x * 0.055, -0.134, -0.645], [x * 0.093, -0.124, -0.56], [x * 0.109, -0.104, -0.43], [x * 0.128, -0.07, -0.325]] as V3[]).map((q) => new THREE.Vector3(...q)))
      extra.push({ g: new THREE.TubeGeometry(mouth, 28, 0.0055, 8), c: '#40241d' })
    }
    // Teal collar, snug on his neck, with a tag.
    extra.push({ g: new THREE.TorusGeometry(0.202, 0.027, 14, 48), c: '#1f93a6', r: [Math.PI / 2 - 0.22, 0, 0], p: [0, -0.22, 0.155] }, { g: tube(0.042, 0.042, 0.016, 26), c: '#f3c035', r: [Math.PI / 2 - 0.1, 0, 0], p: [0, -0.3, -0.06] })
    if (hat === 'santa') {
      extra.push({ g: new THREE.TorusGeometry(0.17, 0.055, 10, 26), c: '#ffffff', r: [Math.PI / 2 - 0.12, 0, 0], p: [0, 0.225, 0.05] }, { g: cone(0.17, 0.34, 22), c: '#d02f33', r: [0.18, 0, -0.12], p: [0.02, 0.38, 0.07] },
        { g: cone(0.085, 0.26, 16), c: '#d02f33', r: [0.5, 0, -1.5], p: [0.13, 0.49, 0.12] }, { g: ball(0.07, 14), c: '#ffffff', p: [0.27, 0.48, 0.16] })
    }
    if (hat === 'party') extra.push({ g: cone(0.15, 0.4, 20), c: '#e8536f', p: [0.13, 0.36, 0.05], r: [0, 0, -0.4] }, { g: ball(0.06), c: '#ffe08a', p: [0.215, 0.555, 0.05] })
    if (hat === 'flowers') {
      extra.push({ g: new THREE.TorusGeometry(0.175, 0.025, 8, 30), c: '#4f8f4a', r: [Math.PI / 2 - 0.1, 0, 0], p: [0, 0.215, 0.05] })
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2, x = Math.sin(a) * 0.18, z = 0.05 + Math.cos(a) * 0.18, y = 0.235 + Math.cos(a) * -0.018
        extra.push({ g: ball(0.028, 10), c: '#ffd23c', p: [x * 1.12, y + 0.025, 0.05 + (z - 0.05) * 1.12] })
        for (let k = 0; k < 5; k++) { const b = k * 1.257; extra.push({ g: ball(0.032, 8), c: ['#f58fb0', '#fff4f0', '#b58be0', '#ff8f5a'][i % 4], p: [x + Math.cos(b) * 0.042 * Math.cos(a), y + Math.sin(b) * 0.042, z - Math.cos(b) * 0.042 * Math.sin(a)] }) }
      }
    }
    if (hat === 'wizard') {
      extra.push({ g: tube(0.3, 0.31, 0.03, 30), c: '#4b3a9c', p: [0, 0.23, 0.05] }, { g: cone(0.19, 0.42, 24), c: '#5a47b8', p: [0, 0.44, 0.06], r: [0.08, 0, 0] }, { g: cone(0.085, 0.24, 16), c: '#5a47b8', p: [0.05, 0.66, 0.12], r: [0.5, 0, -0.6] },
        { g: tube(0.187, 0.193, 0.05, 24), c: '#f3c035', p: [0, 0.27, 0.05] })
      for (const [a, y] of [[0.5, 0.36], [2.2, 0.42], [3.5, 0.35], [4.3, 0.46], [5.4, 0.38]]) { const r = 0.19 * (1 - (y - 0.23) / 0.42) + 0.005; extra.push({ g: ball(0.022, 10), c: '#ffe07a', p: [Math.sin(a) * r, y, 0.057 + Math.cos(a) * r] }) }
    }
    if (hat === 'unicorn') {
      // Leans forwards, with a twist of pink.
      const lean = -0.45, up = (d: number): V3 => [0, 0.2 + d * Math.cos(lean), -0.06 + d * Math.sin(lean)]
      extra.push({ g: cone(0.062, 0.42, 20), c: '#fff0c4', p: up(0.21), r: [lean, 0, 0] })
      for (let i = 0; i < 6; i++) { const d = 0.04 + i * 0.058; extra.push({ g: new THREE.TorusGeometry(0.058 * (1 - d / 0.42), 0.007, 8, 20), c: '#f28fb8', p: up(d), r: [Math.PI / 2 + lean + 0.22, 0, 0] }) }
    }
    if (hat === 'halo') extra.push({ g: new THREE.TorusGeometry(0.19, 0.028, 12, 36), c: '#ffe27a', r: [Math.PI / 2 - 0.15, 0, 0], p: [0, 0.41, 0.05] })
    if (hat === 'crown') {
      extra.push({ g: tube(0.2, 0.18, 0.1, 20), c: '#f3c035', p: [0, 0.25, 0.05] })
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; extra.push({ g: cone(0.055, 0.15, 8), c: i % 2 ? '#ffd95e' : '#f3c035', p: [Math.sin(a) * 0.17, 0.36, 0.05 + Math.cos(a) * 0.17] }) }
    }
    if (hat === 'shades') {
      extra.push({ g: box(0.08, 0.025, 0.03), c: '#15151c', p: [0, 0.09, -0.335] })
      for (const x of [-1, 1]) extra.push({ g: box(0.19, 0.13, 0.03), c: '#15151c', p: [x * 0.115, 0.075, -0.325], r: [0, -x * 0.35, 0] }, { g: box(0.02, 0.03, 0.34), c: '#15151c', p: [x * 0.225, 0.09, -0.16], r: [0, x * 0.12, 0] })
    }
    this.head.add(solid(bake(extra)))
    this.head.add(solid(bake(gloss), glossy))

    // Huge, wide, wavy ears that frame his face.
    const W: [number, number][] = [[0.04, 0.03], [0, 0.1], [-0.12, 0.15], [-0.28, 0.18], [-0.44, 0.185], [-0.57, 0.155], [-0.66, 0.08], [-0.69, 0]]
    const shape = loft(W.map(([y, w], i) => [Math.sin(i * 0.5) * 0.04, y, 0, w, i ? Math.min(0.036, w * 0.4) : 0.02]), 'y', 60, 40)
    const sp = shape.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < sp.count; i++) {
      const y = sp.getY(i), z = sp.getZ(i), k = ease(-0.1, -0.5, y)
      // Broad waves, and a scalloped lower edge.
      sp.setX(i, sp.getX(i) + Math.sin(z * 36) * 0.012 * k)
      sp.setY(i, y - Math.abs(Math.cos(z * 18)) * 0.055 * ease(-0.42, -0.66, y))
      sp.setZ(i, z + Math.sin(y * 17) * 0.013 * k)
    }
    shape.computeVertexNormals()
    const earParts: Clay[] = [{ g: shape, c: shade((p) => mix(FUR, EAR_TIP, ease(-0.1, -0.68, p.y) * 0.8 + (Math.cos(p.z * 36) * 0.1 - 0.05) * ease(-0.1, -0.4, p.y))) }]
    if (this.hero) for (let row = 0; row < 7; row++) for (let i = -3; i <= 3; i++) for (const face of [1, -1]) {
      const y = -0.03 - row * 0.077, half = 0.07 + 0.11 * ease(0, -0.25, y), z = ((i + (row % 2) * 0.5) / 3.4) * half, k = row / 6
      earParts.push(lock({ from: [0.02 + face * 0.022, y, z], dir: [face * 0.04, -1, z * 1.1], out: [face, 0, z * 1.5], len: 0.2 + k * 0.05 + ((i * i + row) % 3) * 0.018, w: 0.036, root: mix(FUR, EAR_TIP, k * 0.55).getStyle(), tip: mix(FUR_LIGHT, EAR_TIP, k).getStyle(), wave: 0.1, seed: i * 1.3 + row }))
    }
    const ear = sculpt(earParts)
    for (const x of [-1, 1]) {
      const pivot = new THREE.Group(), turn = new THREE.Group(), m = this.mesh(x < 0 ? mirror(ear) : ear)
      pivot.position.set(x * 0.195, 0.135, 0.04)
      turn.add(m)
      pivot.add(turn)
      this.ears.push(pivot)
      this.head.add(pivot)
    }
    this.head.scale.set(1.24, 1.24, 1.14)
  }

  update(p: DogPose) {
    const { len, at, phase, run, t, low, pose } = p
    const mid = 0.55 - low * 0.23
    const spine = (b: number) => {
      const q = at(b)
      return { x: q.x, y: q.y + mid + Math.sin(phase - b * 1.6) * 0.045 * run + Math.sin(t * 2.4 - b) * 0.008, z: q.z ?? b }
    }
    // Ducking is a barrel roll that ripples from his chest to his tail.
    const roll = (b: number) => { const k = Math.min(1, Math.max(0, (p.rolled - b * 0.75) / p.rollLength)); return k * k * (3 - 2 * k) * Math.PI * 2 }
    const pos = this.body.attributes.position as THREE.BufferAttribute, nor = this.body.attributes.normal as THREE.BufferAttribute
    const start = -0.24, full = len + 0.5
    const fwd = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), centre = new THREE.Vector3(), across = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0)
    /** Which way his body points there. Always straight on in Long Dog Run. */
    const bendAt = (b: number) => { const q = at(b), n = at(b + 0.15); return q.z === undefined ? 0 : Math.atan2(n.x - q.x, n.z! - q.z) }
    /** Shape and direction of the body a distance behind his chest. */
    const frame = (b: number) => {
      const q = spine(b), n = spine(b + 0.12)
      fwd.set(n.x - q.x, n.y - q.y, n.z - q.z).normalize()
      right.crossVectors(Y, fwd).normalize()
      up.crossVectors(fwd, right)
      const turn = roll(Math.max(0, b))
      if (turn > 0 && turn < 6.28) { right.applyAxisAngle(fwd, turn); up.applyAxisAngle(fwd, turn) }
      // Deep chest, narrow waist, rounded rump.
      const e = Math.min(1, Math.min(b - start, start + full - b) / 0.32), cap = Math.sqrt(Math.max(0, 1 - (1 - e) ** 2))
      const chest = Math.exp(-(((b - 0.12) / 0.34) ** 2)), rump = Math.exp(-(((b - len) / 0.26) ** 2))
      return { q, cap, w: cap * (0.245 + chest * 0.045 + rump * 0.035), h: cap * (0.255 + chest * 0.06 + rump * 0.03), drop: -chest * 0.035 }
    }
    for (let i = 0; i <= RINGS; i++) {
      const b = start + ringAt(i) * full
      const { q, cap, w, h, drop } = frame(b)
      const slope = cap < 0.98 ? (b < len / 2 ? -1 : 1) * Math.sqrt(1 - cap * cap) : 0
      for (let j = 0; j <= SIDES; j++) {
        const a = (j / SIDES) * Math.PI * 2, sx = Math.sin(a), k = i * (SIDES + 1) + j
        // A soft scalloped hem of longer hair under his belly.
        const hem = Math.max(0, -Math.cos(a) - 0.55) * cap * (this.bare ? 0.12 + Math.abs(Math.sin(b * 8.5)) * 0.1 : 0.03) / Math.max(0.05, h)
        const sy = Math.cos(a) * (1 + hem)
        const nx = right.x * sx + up.x * sy, ny = right.y * sx + up.y * sy, nz = right.z * sx + up.z * sy
        pos.setXYZ(k, q.x + right.x * sx * w + up.x * sy * h, q.y + drop + right.y * sx * w + up.y * sy * h, q.z + right.z * sx * w + up.z * sy * h)
        nor.setXYZ(k, nx * cap + fwd.x * slope, ny * cap + fwd.y * slope, nz * cap + fwd.z * slope)
      }
    }
    pos.needsUpdate = nor.needsUpdate = true

    if (this.knit) {
      const { tube, cuffs, size, around } = this.knit, uv = tube.attributes.uv, from = 0.16, to = len - 0.1
      const wrap = (g: THREE.BufferGeometry, i: number, b: number, loose: number) => {
        const { q, w, h, drop } = frame(b)
        ring(g, i, SIDES, centre.set(q.x, q.y + drop, q.z), right, up, w + loose, h + loose, fwd, 0)
      }
      for (let i = 0; i <= RINGS; i++) {
        const b = from + (i / RINGS) * (to - from)
        wrap(tube, i, b, 0.02)
        // Measured in metres from his chest, so stitches keep their size and a longer dog gets more of them.
        for (let j = 0; j <= SIDES; j++) uv.setXY(i * (SIDES + 1) + j, (j / SIDES) * around + 0.25, b / size)
      }
      uv.needsUpdate = true
      cuffs.forEach((g, end) => CUFF.forEach(([along, loose], i) => wrap(g, i, (end ? to : from) - 0.05 + along, loose)))
    }
    if (this.bun) {
      const [left, other, mustard] = this.bun
      const from = 0.02, long = len + 0.1
      for (let i = 0; i <= BUN; i++) {
        const b = from + ringAt(i, BUN) * long, { q } = frame(b)
        const e = Math.min(1, Math.min(b - from, from + long - b) / 0.34), cap = Math.sqrt(Math.max(0, 1 - (1 - e) ** 2)), slope = (b < len / 2 ? -1 : 1) * Math.sqrt(1 - cap * cap)
        for (const [g, side] of [[left, -1], [other, 1]] as const) {
          centre.set(q.x, q.y, q.z).addScaledVector(right, side * 0.29).addScaledVector(up, -0.07)
          ring(g, i, 18, centre, right, up, 0.155 * cap, 0.275 * cap, fwd, slope)
        }
      }
      const wave = 11
      for (let i = 0; i <= MUSTARD; i++) {
        const u = i / MUSTARD, b = 0.12 + u * (len - 0.2), { q, h, drop } = frame(b), x = Math.sin(b * wave) * 0.1, lean = Math.cos(b * wave) * wave * 0.1
        centre.set(q.x, q.y + drop, q.z).addScaledVector(right, x).addScaledVector(up, h * Math.sqrt(1 - (x / 0.26) ** 2) + 0.018)
        const fat = 0.036 * Math.sqrt(Math.min(1, Math.min(u, 1 - u) * 60))
        ring(mustard, i, 7, centre, across.copy(right).addScaledVector(fwd, -lean).normalize(), up, fat, fat, fwd, 0)
      }
    }

    this.legs.forEach((leg, i) => {
      const side = i % 2 ? 1 : -1, front = i < 2
      const q = spine(front ? 0.1 : len - 0.06)
      const turn = roll(front ? 0.1 : len - 0.06), c = Math.cos(turn), s = Math.sin(turn)
      const ox = side * (0.17 + low * 0.14), oy = -0.13 + low * 0.1
      const bent = bendAt(front ? 0.1 : len - 0.06), out = ox * c - oy * s
      leg.position.set(q.x + out * Math.cos(bent), q.y + ox * s + oy * c, q.z - out * Math.sin(bent))
      leg.rotation.order = 'YXZ'
      leg.rotation.y = bent
      leg.scale.y = 1 - low * 0.45
      const swing = Math.sin(phase + (side > 0 ? 0.5 : 0) + (front ? 0 : 2.6)) * 0.95 * run
      leg.rotation.x = p.air ? (front ? 1.15 : -1.15) : swing
      leg.rotation.z = turn + side * low * 0.6
      if (front && p.cling) { leg.position.x += side * 0.12 * p.cling; leg.position.y += 0.22 * p.cling; leg.position.z -= 0.14 * p.cling; leg.rotation.x = 1.5 * p.cling; leg.rotation.y = -side * 0.5 * p.cling; leg.scale.y = 1 + 0.35 * p.cling }
    })

    const h = spine(-0.05), lead = at(0).x - at(0.6).x
    this.head.position.set(h.x, h.y + 0.56 - low * 0.34, h.z - 0.22 - low * 0.12)
    // On the start screen he looks round, and tilts his head now and then.
    const tilt = Math.max(0, Math.sin(t * 0.7) - 0.72) * 3.2 * pose
    this.head.rotation.set(Math.max(-0.35, Math.min(0.35, p.vy * 0.035)) + Math.sin(phase * 2) * 0.03 * run + 0.04 * pose, -lead * 0.4 - pose * (p.glance ?? 1) * (0.42 + Math.sin(t * 0.45) * 0.14), -p.side * 0.025 + tilt * 0.32)
    this.ears.forEach((ear, i) => {
      const side = i ? 1 : -1
      const out = 0.16 + run * (0.62 + Math.sin(phase * 2 + 0.5) * 0.3) + Math.max(0, -p.vy) * 0.13
      ear.rotation.z = side * Math.min(1.9, out) - p.side * 0.05 - tilt * 0.3 + Math.sin(t * 1.5) * 0.02
      ear.rotation.x = -run * 0.3
      // Turn the broad side of the ear towards the camera as it flies out.
      ear.children[0].rotation.y = side * (0.62 - Math.min(1, run) * 1.67)
    })
    const blink = t % 3.9 < 0.13 || (t % 7.8 > 0.3 && t % 7.8 < 0.42)
    for (const lid of this.lids) lid.rotation.x = blink ? -1.55 : 0.6
    const r = spine(len + 0.14)
    this.tail.position.set(r.x, r.y + 0.12, r.z)
    this.tail.rotation.order = 'YXZ'
    this.tail.rotation.set(run * 0.55, bendAt(len), (roll(len) % (Math.PI * 2)) + Math.sin(t * (pose > 0.5 ? 9 : 13)) * 0.38)

    if (this.skirt) { const b = at(0); this.skirt.position.set(b.x, b.y, 0) }
    this.bandana.visible = p.bandana
    const n = spine(0.02)
    this.bandana.position.set(n.x, n.y + 0.07, n.z)
    this.bandana.rotation.z = Math.sin(phase) * 0.05 * run

    if (this.cape) {
      const cp = this.cape.geometry.attributes.position as THREE.BufferAttribute
      for (let i = 0; i <= 14; i++) for (let j = 0; j <= 6; j++) {
        const k = i / 14, w = j / 6 - 0.5, q = spine(0.05 + k * len * 0.8), wide = w * (0.52 + k * 0.5), bent = bendAt(0.05 + k * len * 0.8)
        cp.setXYZ(i * 7 + j, q.x + wide * Math.cos(bent), q.y + 0.4 - w * w * 0.9 + k * (0.05 + (0.14 + Math.sin(t * 13 - k * 6 + w * 2) * 0.12) * run), q.z - wide * Math.sin(bent))
      }
      cp.needsUpdate = true
      this.cape.geometry.computeVertexNormals()
    }
  }
}

const tan = new THREE.Color(TAN), white = new THREE.Color(WHITE)
const mix = (a: string, b: string, k: number) => new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, k)))
const shade = (f: (p: THREE.Vector3) => THREE.Color) => f

/** Flips a geometry left to right, keeping its faces the right way out. */
function mirror(g: THREE.BufferGeometry) {
  const m = g.clone().applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1))
  for (const a of Object.values(m.attributes) as THREE.BufferAttribute[]) for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) {
    const t = a.getComponent(i, k)
    a.setComponent(i, k, a.getComponent(i + 1, k))
    a.setComponent(i + 1, k, t)
  }
  return m
}

const gameCoat = curved({ vertexColors: true })
const heroCoat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.58, sheen: 0.45, sheenRoughness: 0.5, sheenColor: new THREE.Color('#8f7068') })
heroCoat.onBeforeCompile = bend
const glossy = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 110, specular: '#6f625c' })
glossy.onBeforeCompile = bend

/** Rings bunch up at both ends, where the body curves most. */
const ringAt = (i: number, of = RINGS) => { const u = i / of; return u - Math.sin(u * Math.PI * 2) * 0.085 }

/** A tube with no shape yet: its points are placed every frame, along his spine. */
function tubeGeometry(rings: number, sides: number, colour: (ring: number, angle: number) => THREE.Color) {
  const g = new THREE.BufferGeometry(), count = (rings + 1) * (sides + 1), col = new Float32Array(count * 3), idx: number[] = []
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= sides; j++) {
    const k = i * (sides + 1) + j
    colour(i, (j / sides) * Math.PI * 2).toArray(col, k * 3)
    if (i < rings && j < sides) { const b = k + sides + 1; idx.push(k, b, k + 1, b, b + 1, k + 1) }
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.setIndex(idx)
  return g
}

function ring(g: THREE.BufferGeometry, i: number, sides: number, c: THREE.Vector3, right: THREE.Vector3, up: THREE.Vector3, w: number, h: number, fwd: THREE.Vector3, slope: number) {
  const pos = g.attributes.position, nor = g.attributes.normal, flat = Math.sqrt(1 - slope * slope)
  for (let j = 0; j <= sides; j++) {
    const a = (j / sides) * Math.PI * 2, x = Math.sin(a), y = Math.cos(a), k = i * (sides + 1) + j
    pos.setXYZ(k, c.x + right.x * x * w + up.x * y * h, c.y + right.y * x * w + up.y * y * h, c.z + right.z * x * w + up.z * y * h)
    nor.setXYZ(k, (right.x * x + up.x * y) * flat + fwd.x * slope, (right.y * x + up.y * y) * flat + fwd.y * slope, (right.z * x + up.z * y) * flat + fwd.z * slope)
  }
  pos.needsUpdate = nor.needsUpdate = true
}

/** Along and outwards, in metres. */
const CUFF = [[0, -0.01], [0.012, 0.034], [0.088, 0.034], [0.1, 0.01]]
function bodyGeometry(outfit = '') {
  return tubeGeometry(RINGS, SIDES, (i, a) => {
    const up = Math.cos(a)
    // Darkest along his back, warmer down his sides.
    const c = mix(FUR_TOP, FUR, ease(0.72, 0.97, up)).lerp(new THREE.Color(FUR_LIGHT), ease(0.55, -0.85, up) * 0.85)
    if (outfit !== 'raincoat' || i < 11 || i > 52) return c
    return c.set(i < 14 || i > 49 ? '#d99c12' : '#f2bd2c')
  })
}
