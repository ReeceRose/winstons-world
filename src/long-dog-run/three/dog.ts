import * as THREE from 'three'
import type { Outfit } from '../../save'
import { bake, ball, box, cone, curved, solid, tube, type Part } from './toon'

const FUR = '#5a3527', FUR_LIGHT = '#855539', TAN = '#c47b3f', PALE = '#cda981', WHITE = '#efe0cb'
const RINGS = 48, SIDES = 14, R = 0.31

export interface DogPose {
  len: number
  /** Where the body is, a given distance behind his chest. */
  at: (behind: number) => { x: number; y: number }
  phase: number
  run: number
  air: boolean
  vy: number
  low: number
  /** Sideways speed, for ear swing and lean. */
  side: number
  t: number
}

/** Winston in 3D, facing -z with his chest at z = 0. */
export class Dog {
  group = new THREE.Group()
  private body: THREE.Mesh
  private legs: THREE.Group[] = []
  private head = new THREE.Group()
  private ears: THREE.Group[] = []
  private hawk = new THREE.Group()
  private tail = new THREE.Group()
  private cape?: THREE.Mesh

  constructor(worn: Outfit) {
    this.body = this.makeBody(worn.body)
    this.group.add(this.body)
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? 1 : -1
      const leg = new THREE.Group()
      leg.add(solid(bake([
        { g: ball(0.15), c: FUR, s: [0.85, 1.3, 1.1], p: [0, -0.06, 0] },
        { g: tube(0.09, 0.075, 0.26, 10), c: TAN, p: [side * 0.02, -0.26, 0] },
        { g: ball(0.12), c: PALE, s: [1, 0.6, 1.4], p: [side * 0.02, -0.4, -0.05] },
        { g: cone(0.1, 0.24, 8), c: PALE, r: [-1.1, 0, 0], p: [side * 0.03, -0.31, 0.1] },
      ])))
      this.legs.push(leg)
      this.group.add(leg)
    }
    this.makeHead(worn.head)
    this.tail.add(solid(bake([
      { g: ball(0.1), c: FUR, p: [0, 0.02, 0.02] },
      { g: ball(0.1), c: FUR, s: [0.9, 0.9, 1.7], p: [0, 0.1, 0.16], r: [-0.5, 0, 0] },
      { g: ball(0.12), c: FUR_LIGHT, s: [0.75, 1.2, 1.7], p: [0, 0.2, 0.34], r: [-0.6, 0, 0] },
      { g: cone(0.13, 0.42, 9), c: '#96623f', s: [0.7, 1, 1], p: [0, 0.4, 0.55], r: [0.75, 0, 0] },
      { g: cone(0.09, 0.3, 8), c: PALE, s: [0.7, 1, 1], p: [0, 0.18, 0.52], r: [1.5, 0, 0] },
    ])))
    this.group.add(this.tail)
    if (worn.body === 'cape') {
      this.cape = solid(new THREE.PlaneGeometry(1, 1, 4, 12), curved({ color: '#c93434', side: THREE.DoubleSide }))
      this.cape.frustumCulled = false
      this.group.add(this.cape)
    }
  }

  private makeBody(outfit?: string) {
    const g = new THREE.BufferGeometry()
    const count = (RINGS + 1) * (SIDES + 1)
    const col = new Float32Array(count * 3), idx: number[] = []
    const c = new THREE.Color()
    for (let i = 0; i <= RINGS; i++) for (let j = 0; j <= SIDES; j++) {
      const s = i / RINGS, k = i * (SIDES + 1) + j
      const up = Math.cos((j / SIDES) * Math.PI * 2)
      c.set(up < -0.55 ? FUR_LIGHT : up > 0.8 ? '#69402f' : FUR)
      if (s > 0.1 && s < 0.8) {
        if (outfit === 'jumper') {
          const band = i % 9
          c.set(s < 0.17 || s > 0.75 ? '#0d5a3b' : band === 2 || band === 5 ? '#f6efe2' : band === 3 || band === 4 ? (j % 2 ? '#cf3b2e' : '#f6efe2') : '#14724d')
        } else if (outfit === 'raincoat') c.set(s < 0.14 || s > 0.76 ? '#d99c12' : '#f2bd2c')
      }
      c.toArray(col, k * 3)
      if (i < RINGS && j < SIDES) { const a = k, b = k + SIDES + 1; idx.push(a, b, a + 1, b, b + 1, a + 1) }
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.setIndex(idx)
    const m = solid(g, curved({ vertexColors: true }))
    m.frustumCulled = false
    return m
  }

  private makeHead(hat?: string) {
    const parts: Part[] = [
      { g: ball(0.33, 20), c: FUR },
      { g: ball(0.17), c: '#5a3627', s: [0.95, 0.75, 2.1], p: [0, -0.04, -0.36] },
      { g: ball(0.17), c: TAN, s: [1.12, 0.72, 2], p: [0, -0.11, -0.34] },
      { g: ball(0.1), c: WHITE, s: [1, 0.6, 1.5], p: [0, -0.2, -0.46] },
      { g: ball(0.085), c: '#74413d', s: [1.2, 0.9, 0.9], p: [0, 0.01, -0.7] },
    ]
    for (const x of [-1, 1]) parts.push(
      { g: ball(0.085), c: '#1d0f0b', p: [x * 0.17, 0.08, -0.26] },
      { g: ball(0.062), c: '#b87527', p: [x * 0.178, 0.082, -0.292] },
      { g: ball(0.044), c: '#1d0f0b', p: [x * 0.18, 0.082, -0.322] },
      { g: ball(0.019, 8), c: '#ffffff', p: [x * 0.17, 0.115, -0.355] },
      { g: ball(0.06), c: '#d0843f', s: [1.2, 0.8, 0.6], p: [x * 0.13, 0.215, -0.235] },
      { g: ball(0.1), c: TAN, s: [0.6, 1, 1], p: [x * 0.245, -0.1, -0.16] },
    )
    parts.push({ g: new THREE.TorusGeometry(0.27, 0.05, 8, 20), c: '#1c94a6', r: [1.15, 0, 0], p: [0, -0.31, 0.14] })
    if (hat === 'party') parts.push({ g: cone(0.2, 0.52), c: '#e8536f', p: [0.24, 0.42, -0.02], r: [0, 0, -0.55] }, { g: ball(0.08), c: '#ffe08a', p: [0.39, 0.66, -0.02] })
    if (hat === 'crown') {
      parts.push({ g: tube(0.25, 0.22, 0.15, 16), c: '#f3c035', p: [0, 0.35, 0.02] })
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; parts.push({ g: cone(0.075, 0.2, 6), c: i % 2 ? '#ffd95e' : '#f3c035', p: [Math.sin(a) * 0.2, 0.5, 0.02 + Math.cos(a) * 0.2] }) }
    }
    if (hat === 'shades') {
      parts.push({ g: box(0.06, 0.03, 0.03), c: '#15151c', p: [0, 0.09, -0.36] })
      for (const x of [-1, 1]) parts.push({ g: box(0.21, 0.16, 0.04), c: '#15151c', p: [x * 0.16, 0.07, -0.37] }, { g: box(0.03, 0.04, 0.4), c: '#15151c', p: [x * 0.3, 0.09, -0.18] })
    }
    this.head.add(solid(bake(parts)))

    // The mohawk: a small wispy tuft that flops to one side. See docs/WINSTON.md.
    const wisp = (h: number, flop: number) => {
      const g = new THREE.ConeGeometry(0.036, h, 6, 5).translate(0, h / 2, 0)
      const v = g.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < v.count; i++) { const k = (v.getY(i) / h) ** 2; v.setX(i, v.getX(i) + flop * k); v.setZ(i, v.getZ(i) + 0.07 * k) }
      g.computeVertexNormals()
      return g
    }
    const locks: Part[] = [
      // height, flop, x, z, sideways lean
      [0.2, -0.05, -0.05, -0.12, 0.3], [0.26, 0.05, 0, -0.13, 0.05], [0.21, 0.1, 0.05, -0.11, -0.25],
      [0.29, -0.03, -0.035, -0.05, 0.18], [0.33, 0.1, 0.015, -0.05, -0.05], [0.25, 0.13, 0.055, -0.04, -0.35],
      [0.24, -0.07, -0.04, 0.02, 0.28], [0.28, 0.09, 0.02, 0.02, -0.12], [0.18, 0.08, 0.04, 0.08, -0.25],
    ].map(([h, flop, x, z, lean], i) => ({ g: wisp(h, flop), c: ['#8a5638', '#b37a48', '#cd9a63'][i % 3], p: [x, -0.02, z], r: [0.12 + z, 0, lean] }))
    this.hawk.add(solid(bake(locks)))
    this.hawk.position.y = 0.3
    this.head.add(this.hawk)

    const shape = new THREE.Shape()
    shape.moveTo(-0.09, 0.04)
    shape.bezierCurveTo(-0.2, -0.12, -0.14, -0.25, -0.22, -0.38)
    shape.bezierCurveTo(-0.27, -0.5, -0.18, -0.58, -0.21, -0.7)
    shape.quadraticCurveTo(-0.13, -0.67, -0.09, -0.77)
    shape.quadraticCurveTo(-0.02, -0.68, 0.04, -0.78)
    shape.quadraticCurveTo(0.09, -0.68, 0.18, -0.7)
    shape.bezierCurveTo(0.13, -0.56, 0.24, -0.48, 0.18, -0.35)
    shape.bezierCurveTo(0.12, -0.22, 0.19, -0.12, 0.09, 0.04)
    const flat = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 8 })
    const ear = bake([{ g: flat, c: '#5f3a29', r: [0, Math.PI / 2, 0], p: [-0.025, 0, 0] }])
    const pos = ear.attributes.position, col = ear.attributes.color
    const a = new THREE.Color('#583424'), b = new THREE.Color('#a06b45'), mix = new THREE.Color()
    for (let i = 0; i < pos.count; i++) mix.lerpColors(a, b, Math.min(1, Math.max(0, -pos.getY(i) / 0.75))).toArray(col.array as Float32Array, i * 3)
    for (const x of [-1, 1]) {
      const pivot = new THREE.Group()
      pivot.position.set(x * 0.27, 0.15, 0.03)
      pivot.add(solid(ear))
      this.ears.push(pivot)
      this.head.add(pivot)
    }
    this.group.add(this.head)
  }

  update(p: DogPose) {
    const { len, at, phase, run, t, low } = p
    const mid = 0.56 - low * 0.24
    const spine = (b: number) => {
      const q = at(b)
      return { x: q.x, y: q.y + mid + Math.sin(phase - b * 1.6) * 0.05 * run + Math.sin(t * 2.4) * 0.008, z: b }
    }
    const pos = this.body.geometry.attributes.position as THREE.BufferAttribute
    const nor = this.body.geometry.attributes.normal as THREE.BufferAttribute
    const start = -0.2, full = len + 0.42
    const fwd = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0)
    for (let i = 0; i <= RINGS; i++) {
      const s = i / RINGS, b = start + s * full
      const q = spine(b), n = spine(b + 0.12)
      fwd.set(n.x - q.x, n.y - q.y, 0.12).normalize()
      right.crossVectors(Y, fwd).normalize()
      up.crossVectors(fwd, right)
      const e = Math.min(1, Math.min(s, 1 - s) * full / R)
      const r = R * Math.sqrt(Math.max(0, 1 - (1 - e) ** 2)) * (1 + 0.08 * Math.exp(-((s / 0.2) ** 2)))
      for (let j = 0; j <= SIDES; j++) {
        const a = (j / SIDES) * Math.PI * 2, sx = Math.sin(a), sy = Math.cos(a), k = i * (SIDES + 1) + j
        const nx = right.x * sx + up.x * sy, ny = right.y * sx + up.y * sy, nz = right.z * sx + up.z * sy
        pos.setXYZ(k, q.x + nx * r, q.y + ny * r, q.z + nz * r)
        nor.setXYZ(k, nx, ny, nz)
      }
    }
    pos.needsUpdate = nor.needsUpdate = true

    this.legs.forEach((leg, i) => {
      const side = i % 2 ? 1 : -1, front = i < 2
      const q = spine(front ? 0.12 : len - 0.08)
      leg.position.set(q.x + side * (0.21 + low * 0.14), q.y - 0.1 + low * 0.1, q.z)
      leg.scale.y = 1 - low * 0.45
      const swing = Math.sin(phase + (side > 0 ? 0.5 : 0) + (front ? 0 : 2.6)) * 0.95 * run
      leg.rotation.x = p.air ? (front ? 1.15 : -1.15) : swing
      leg.rotation.z = side * low * 0.6
    })

    const h = spine(-0.05)
    const lead = at(0).x - at(0.6).x
    this.head.position.set(h.x, h.y + 0.47 - low * 0.27, h.z - 0.26 - low * 0.12)
    this.head.rotation.set(Math.max(-0.35, Math.min(0.35, p.vy * 0.035)) + Math.sin(phase * 2) * 0.03 * run, -lead * 0.4, -p.side * 0.025)
    this.ears.forEach((ear, i) => {
      const side = i ? 1 : -1
      const out = 0.14 + run * (0.45 + Math.sin(phase * 2 + 0.5) * 0.28) + Math.max(0, -p.vy) * 0.13
      ear.rotation.z = side * Math.min(1.9, out) - p.side * 0.05
      ear.rotation.x = -run * 0.3
      // Turn the broad side of the ear towards the camera as it flies out.
      ear.children[0].rotation.y = -side * Math.min(1, run) * 1.05
    })
    this.hawk.rotation.set(run * 0.16 + Math.sin(phase * 2) * 0.1 * run + p.vy * 0.02, 0, p.side * 0.03 + Math.sin(t * 3) * 0.03)
    const r = spine(len + 0.16)
    this.tail.position.set(r.x, r.y + 0.12, r.z)
    this.tail.rotation.y = Math.sin(t * 13) * 0.5

    if (this.cape) {
      const cp = this.cape.geometry.attributes.position as THREE.BufferAttribute
      for (let i = 0; i <= 12; i++) for (let j = 0; j <= 4; j++) {
        const k = i / 12, w = j / 4 - 0.5, q = spine(k * len * 0.8)
        cp.setXYZ(i * 5 + j, q.x + w * (0.5 + k * 0.55), q.y + 0.36 - w * w * 0.5 + k * (0.16 + Math.sin(t * 13 - k * 6 + w * 2) * 0.12) * (0.3 + run), q.z)
      }
      cp.needsUpdate = true
      this.cape.geometry.computeVertexNormals()
    }
  }
}
