import * as THREE from 'three'
import type { Outfit } from '../../save'
import { furry, furTime, groom, loft, type FurPart } from './fur'
import { bake, ball, box, cone, curved, solid, tube, type Part } from './toon'

const FUR = '#4b3027', FUR_TOP = '#573a2f', FUR_LIGHT = '#7d5744', EAR_TIP = '#94684b', TAN = '#c9813f', PALE = '#d3a677', WHITE = '#f0e2cd'
const RINGS = 52, SIDES = 20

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
  /** 0 looks ahead, 1 looks round at the camera. */
  pose: number
  bandana: boolean
}

/** Winston in 3D, facing -z with his chest at z = 0. How he should look: docs/WINSTON.md. */
export class Dog {
  group = new THREE.Group()
  private body: THREE.BufferGeometry
  private legs: THREE.Group[] = []
  private head = new THREE.Group()
  private ears: THREE.Group[] = []
  private lids: THREE.Mesh[] = []
  private tail = new THREE.Group()
  private bandana: THREE.Mesh
  private cape?: THREE.Mesh

  constructor(worn: Outfit) {
    this.body = bodyGeometry(worn.body)
    this.group.add(furry(this.body, [0, -0.5, 0.9]))
    for (let i = 0; i < 4; i++) {
      const front = i < 2, leg = new THREE.Group()
      leg.add(furry(groom([
        { g: loft([[0, 0.12, 0, 0.13, 0.1], [0, 0, 0.01, front ? 0.12 : 0.16, 0.1], [0, -0.16, 0.02, 0.09, 0.08], [0, -0.32, 0, 0.075, 0.07], [0, -0.38, 0, 0.05, 0.05]], 'y', 12, 12), c: (p) => (p.y > -0.1 ? FUR : p.y > -0.2 ? '#93592f' : TAN), hair: (p) => (p.y > -0.1 ? 0.035 : 0.05) },
        { g: ball(0.105), c: PALE, hair: 0.06, s: [1, 0.62, 1.45], p: [0, -0.375, -0.05] },
      ], [46, 10, 40]), [0, -0.6, 0.5], 10))
      this.legs.push(leg)
      this.group.add(leg)
    }
    this.makeHead(worn.head)
    this.group.add(this.head)

    this.tail.add(furry(groom([
      { g: loft([[0, -0.02, -0.06, 0.02, 0.02], [0, 0.05, 0.02, 0.075, 0.075], [0, 0.22, 0.14, 0.07, 0.06], [0, 0.42, 0.18, 0.06, 0.05], [0, 0.6, 0.1, 0.04, 0.035], [0, 0.68, 0.0, 0.004, 0.004]], 'y', 18, 10), c: (p) => (p.y > 0.42 ? EAR_TIP : p.y > 0.2 ? FUR_LIGHT : FUR), hair: (p) => 0.035 + 0.075 * Math.min(1, Math.max(0, p.y / 0.4)) },
    ], [44, 7, 30]), [0, -0.3, 0.7]))
    this.group.add(this.tail)

    // His orange bandana, worn while it can save him from a crash.
    const cloth = new THREE.BufferGeometry()
    cloth.setAttribute('position', new THREE.Float32BufferAttribute([-0.3, 0.12, 0.05, 0.3, 0.12, 0.05, 0, 0.05, 0.62], 3))
    cloth.setIndex([0, 2, 1]); cloth.computeVertexNormals()
    this.bandana = new THREE.Mesh(bake([
      { g: new THREE.TorusGeometry(0.3, 0.055, 8, 24), c: '#ef7d22', r: [0.3, 0, 0] },
      { g: cloth, c: '#ef7d22', p: [0, 0.2, 0.02] }, { g: cloth, c: '#fff4dc', p: [0, 0.212, 0.06], s: [0.55, 1, 0.55] },
    ]), curved({ vertexColors: true, side: THREE.DoubleSide }))
    this.group.add(this.bandana)

    if (worn.body === 'cape') {
      this.cape = solid(new THREE.PlaneGeometry(1, 1, 6, 14), curved({ color: '#c93434', side: THREE.DoubleSide }))
      this.cape.frustumCulled = false
      this.group.add(this.cape)
    }
  }

  private makeHead(hat?: string) {
    const skull = loft([[0, 0.02, 0.33, 0.01, 0.01], [0, 0.03, 0.29, 0.16, 0.16], [0, 0.03, 0.14, 0.275, 0.265], [0, 0.03, -0.04, 0.29, 0.28], [0, -0.02, -0.2, 0.215, 0.215], [0, -0.075, -0.34, 0.145, 0.145], [0, -0.1, -0.52, 0.125, 0.115], [0, -0.1, -0.64, 0.1, 0.09], [0, -0.09, -0.69, 0.05, 0.045], [0, -0.09, -0.705, 0, 0]], 'z', 44, 30)
    const paintFace = (p: THREE.Vector3) => {
      const x = Math.abs(p.x)
      // Tan eyebrows, tan cheeks and muzzle, a dark stripe down the nose and a white chin.
      if (Math.hypot(x - 0.1, (p.y - 0.235) * 1.3) < 0.038 && p.z < -0.05) return '#d98f48'
      if (p.z < -0.3 && p.y < -0.175) return '#e4cba9'
      if (p.z < -0.2 && (x > 0.072 || p.y < -0.1) && p.y < 0.03 - (p.z + 0.2) * 0.02) return TAN
      if (p.z < -0.02 && p.y < -0.06) return TAN
      return p.y > 0.2 ? FUR_TOP : FUR
    }
    const hair = (p: THREE.Vector3) => {
      // The mohawk: only a small patch of longer hair on the crown.
      const crown = Math.max(0, 1 - Math.hypot(p.x / 0.075, (p.z - 0.0) / 0.15))
      if (p.y > 0.2 && crown > 0) return 0.02 + 0.11 * crown
      return p.z < -0.2 ? 0.006 : 0.018 + Math.max(0, -p.y) * 0.1
    }
    const colour = (p: THREE.Vector3) => (p.y > 0.24 && Math.abs(p.x) < 0.06 && Math.abs(p.z) < 0.12 ? '#7d5032' : paintFace(p))
    this.head.add(furry(groom([{ g: skull, c: colour, hair }], [70, 62, 17]), [0.12, 0.05, 0.75]))

    // A few stray wisps, so the tuft has an uneven edge.
    const wisp = (h: number, flop: number) => {
      const g = new THREE.ConeGeometry(0.011, h, 5, 5).translate(0, h / 2, 0), v = g.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < v.count; i++) { const k = (v.getY(i) / h) ** 2; v.setX(i, v.getX(i) + flop * k); v.setZ(i, v.getZ(i) + 0.08 * k) }
      g.computeVertexNormals()
      return g
    }
    const parts: Part[] = [[0.17, 0.05, -0.02, -0.05], [0.2, -0.04, 0, 0], [0.18, 0.08, 0.025, 0.02], [0.14, 0.03, -0.01, 0.08]].map(([h, flop, x, z], i) => ({ g: wisp(h, flop), c: i % 2 ? '#b07c50' : '#8d5b3a', p: [x, 0.28, z] }))
    const gloss: Part[] = [{ g: ball(0.054, 18), c: '#7d4a42', s: [1.2, 0.88, 0.85], p: [0, -0.045, -0.69] }]
    for (const x of [-1, 1]) {
      const eye: [number, number, number] = [x * 0.142, 0.08, -0.186]
      const off = (d: number, dx = 0, dy = 0): [number, number, number] => [eye[0] + x * (0.35 * d + dx), eye[1] + dy, eye[2] - d]
      gloss.push({ g: ball(0.071, 20), c: '#24120c', p: eye }, { g: ball(0.057, 20), c: '#c98a3a', p: off(0.021) }, { g: ball(0.041, 18), c: '#160a07', p: off(0.043) }, { g: ball(0.016, 10), c: '#ffffff', p: off(0.076, -0.006, 0.024) })
      const lid = solid(bake([{ g: new THREE.SphereGeometry(0.082, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), c: '#4a2a1b' }]))
      lid.position.set(...eye)
      this.lids.push(lid)
      this.head.add(lid)
      const smile = new THREE.CatmullRomCurve3([[0.0, -0.135, -0.688], [x * 0.06, -0.15, -0.64], [x * 0.118, -0.148, -0.52], [x * 0.146, -0.118, -0.4]].map((q) => new THREE.Vector3(...q)))
      parts.push({ g: new THREE.TubeGeometry(smile, 14, 0.006, 6), c: '#3a1d14' })
    }
    // Teal collar with a tag.
    parts.push({ g: new THREE.TorusGeometry(0.235, 0.034, 10, 30), c: '#1c94a6', r: [1.0, 0, 0], p: [0, -0.24, 0.17], s: [1, 1, 1] }, { g: tube(0.055, 0.055, 0.02, 16), c: '#f3c035', r: [1.25, 0, 0], p: [0, -0.41, -0.05] })
    if (hat === 'party') parts.push({ g: cone(0.15, 0.4, 20), c: '#e8536f', p: [0.2, 0.36, 0.06], r: [0, 0, -0.5] }, { g: ball(0.06), c: '#ffe08a', p: [0.3, 0.55, 0.06] })
    if (hat === 'crown') {
      parts.push({ g: tube(0.2, 0.18, 0.1, 20), c: '#f3c035', p: [0, 0.3, 0.05] })
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; parts.push({ g: cone(0.055, 0.15, 8), c: i % 2 ? '#ffd95e' : '#f3c035', p: [Math.sin(a) * 0.17, 0.41, 0.05 + Math.cos(a) * 0.17] }) }
    }
    if (hat === 'shades') {
      parts.push({ g: box(0.08, 0.025, 0.03), c: '#15151c', p: [0, 0.1, -0.3] })
      for (const x of [-1, 1]) parts.push({ g: box(0.19, 0.13, 0.03), c: '#15151c', p: [x * 0.13, 0.085, -0.285], r: [0, -x * 0.35, 0] }, { g: box(0.02, 0.03, 0.34), c: '#15151c', p: [x * 0.255, 0.1, -0.09], r: [0, x * 0.12, 0] })
    }
    this.head.add(solid(bake(parts)))
    this.head.add(solid(bake(gloss), glossy))

    const ear = groom([{
      g: loft([[0, 0.05, 0, 0.03, 0.02], [0.01, 0, 0, 0.11, 0.032], [0.03, -0.16, 0.01, 0.15, 0.032], [0.03, -0.36, 0.01, 0.17, 0.03], [0.015, -0.54, 0, 0.16, 0.026], [0, -0.66, 0, 0.09, 0.018], [0, -0.7, 0, 0.004, 0.004]], 'y', 26, 18),
      c: (p) => '#' + new THREE.Color(FUR).lerp(new THREE.Color(EAR_TIP), Math.min(1, Math.max(0, (-p.y - 0.12) / 0.55))).getHexString(),
      hair: (p) => 0.03 + 0.045 * Math.min(1, Math.max(0, (-p.y - 0.1) / 0.4)),
    } satisfies FurPart], [46, 5, 58])
    for (const x of [-1, 1]) {
      const pivot = new THREE.Group(), turn = furry(ear, [0, -0.55, 0.1], 14)
      pivot.position.set(x * 0.255, 0.13, 0.06)
      turn.scale.x = x
      pivot.add(turn)
      this.ears.push(pivot)
      this.head.add(pivot)
    }
    this.head.scale.setScalar(1.18)
  }

  update(p: DogPose) {
    const { len, at, phase, run, t, low, pose } = p
    furTime.value = t
    const mid = 0.55 - low * 0.23
    const spine = (b: number) => {
      const q = at(b)
      return { x: q.x, y: q.y + mid + Math.sin(phase - b * 1.6) * 0.045 * run + Math.sin(t * 2.4 - b) * 0.008, z: b }
    }
    const pos = this.body.attributes.position as THREE.BufferAttribute, nor = this.body.attributes.normal as THREE.BufferAttribute
    const start = -0.24, full = len + 0.5
    const fwd = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0)
    for (let i = 0; i <= RINGS; i++) {
      const b = start + ringAt(i) * full
      const q = spine(b), n = spine(b + 0.12)
      fwd.set(n.x - q.x, n.y - q.y, 0.12).normalize()
      right.crossVectors(Y, fwd).normalize()
      up.crossVectors(fwd, right)
      // Deep chest, narrow waist, rounded rump.
      const e = Math.min(1, Math.min(b - start, start + full - b) / 0.32), cap = Math.sqrt(Math.max(0, 1 - (1 - e) ** 2))
      const chest = Math.exp(-(((b - 0.12) / 0.34) ** 2)), rump = Math.exp(-(((b - len) / 0.26) ** 2))
      const w = cap * (0.245 + chest * 0.045 + rump * 0.035), h = cap * (0.255 + chest * 0.06 + rump * 0.03), drop = -chest * 0.035
      const slope = cap < 0.98 ? (b < len / 2 ? -1 : 1) * Math.sqrt(1 - cap * cap) : 0
      for (let j = 0; j <= SIDES; j++) {
        const a = (j / SIDES) * Math.PI * 2, sx = Math.sin(a), sy = Math.cos(a), k = i * (SIDES + 1) + j
        const nx = right.x * sx + up.x * sy, ny = right.y * sx + up.y * sy, nz = right.z * sx + up.z * sy
        pos.setXYZ(k, q.x + right.x * sx * w + up.x * sy * h, q.y + drop + right.y * sx * w + up.y * sy * h, q.z + right.z * sx * w + up.z * sy * h)
        nor.setXYZ(k, nx * cap + fwd.x * slope, ny * cap + fwd.y * slope, nz * cap + fwd.z * slope)
      }
    }
    pos.needsUpdate = nor.needsUpdate = true

    this.legs.forEach((leg, i) => {
      const side = i % 2 ? 1 : -1, front = i < 2
      const q = spine(front ? 0.1 : len - 0.06)
      leg.position.set(q.x + side * (0.17 + low * 0.14), q.y - 0.13 + low * 0.1, q.z)
      leg.scale.y = 1 - low * 0.45
      const swing = Math.sin(phase + (side > 0 ? 0.5 : 0) + (front ? 0 : 2.6)) * 0.95 * run
      leg.rotation.x = p.air ? (front ? 1.15 : -1.15) : swing
      leg.rotation.z = side * low * 0.6
    })

    const h = spine(-0.05), lead = at(0).x - at(0.6).x
    this.head.position.set(h.x, h.y + 0.5 - low * 0.3, h.z - 0.2 - low * 0.12)
    // On the start screen he looks round, and tilts his head now and then.
    const tilt = Math.max(0, Math.sin(t * 0.7) - 0.72) * 3.2 * pose
    this.head.rotation.set(Math.max(-0.35, Math.min(0.35, p.vy * 0.035)) + Math.sin(phase * 2) * 0.03 * run + 0.04 * pose, -lead * 0.4 - pose * (0.42 + Math.sin(t * 0.45) * 0.14), -p.side * 0.025 + tilt * 0.32)
    this.ears.forEach((ear, i) => {
      const side = i ? 1 : -1
      const out = 0.1 + run * (0.62 + Math.sin(phase * 2 + 0.5) * 0.3) + Math.max(0, -p.vy) * 0.13
      ear.rotation.z = side * Math.min(1.9, out) - p.side * 0.05 - tilt * 0.3 + Math.sin(t * 1.5) * 0.02
      ear.rotation.x = -run * 0.3
      // Turn the broad side of the ear towards the camera as it flies out.
      ear.children[0].rotation.y = -side * Math.min(1, run) * 1.05
    })
    const blink = t % 3.9 < 0.13 || (t % 7.8 > 0.3 && t % 7.8 < 0.42)
    for (const lid of this.lids) lid.rotation.x = blink ? -1.6 : 0.1
    const r = spine(len + 0.14)
    this.tail.position.set(r.x, r.y + 0.12, r.z)
    this.tail.rotation.set(run * 0.55, 0, Math.sin(t * (pose > 0.5 ? 9 : 13)) * 0.38)

    this.bandana.visible = p.bandana
    const n = spine(0.02)
    this.bandana.position.set(n.x, n.y + 0.07, n.z)
    this.bandana.rotation.z = Math.sin(phase) * 0.05 * run

    if (this.cape) {
      const cp = this.cape.geometry.attributes.position as THREE.BufferAttribute
      for (let i = 0; i <= 14; i++) for (let j = 0; j <= 6; j++) {
        const k = i / 14, w = j / 6 - 0.5, q = spine(0.05 + k * len * 0.8)
        cp.setXYZ(i * 7 + j, q.x + w * (0.52 + k * 0.5), q.y + 0.4 - w * w * 0.9 + k * (0.05 + (0.14 + Math.sin(t * 13 - k * 6 + w * 2) * 0.12) * run), q.z)
      }
      cp.needsUpdate = true
      this.cape.geometry.computeVertexNormals()
    }
  }
}

const glossy = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: '#8a7a70' })

/** Rings bunch up at both ends, where the body curves most. */
const ringAt = (i: number) => { const u = i / RINGS; return u - Math.sin(u * Math.PI * 2) * 0.085 }

function bodyGeometry(outfit?: string) {
  const g = new THREE.BufferGeometry(), count = (RINGS + 1) * (SIDES + 1)
  const col = new Float32Array(count * 3), fur = new Float32Array(count * 3), hair = new Float32Array(count), idx: number[] = []
  const c = new THREE.Color()
  for (let i = 0; i <= RINGS; i++) for (let j = 0; j <= SIDES; j++) {
    const s = ringAt(i), k = i * (SIDES + 1) + j, a = (j / SIDES) * Math.PI * 2, up = Math.cos(a)
    const bib = s < 0.1 && up < 0.3 && up > -0.75
    c.set(up > 0.55 ? FUR_TOP : up < -0.45 ? FUR_LIGHT : FUR)
    if (bib) c.set(Math.abs(Math.sin(a)) < 0.4 ? WHITE : FUR_LIGHT)
    // Short along his back, long and feathery underneath.
    hair[k] = 0.028 + Math.max(0, 0.1 - up) * 0.06
    if ((outfit === 'jumper' || outfit === 'raincoat') && i >= 9 && i <= 42) {
      hair[k] = outfit === 'jumper' ? 0.012 : 0
      const cuff = i < 12 || i > 40, band = i % 9
      if (outfit === 'raincoat') c.set(cuff ? '#d99c12' : '#f2bd2c')
      else c.set(cuff ? '#0d5a3b' : band === 2 || band === 5 ? '#f6efe2' : band === 3 || band === 4 ? (j % 2 ? '#cf3b2e' : '#f6efe2') : '#14724d')
    }
    c.toArray(col, k * 3)
    fur.set([Math.sin(a) * 19, up * 19, s * 15], k * 3)
    if (i < RINGS && j < SIDES) { const b = k + SIDES + 1; idx.push(k, b, k + 1, b, b + 1, k + 1) }
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.setAttribute('fur', new THREE.BufferAttribute(fur, 3))
  g.setAttribute('hair', new THREE.BufferAttribute(hair, 1))
  g.setIndex(idx)
  return g
}
