import * as THREE from 'three'
import { lookAt } from '../../scenery'
import { LANE, RAMP, ROOF, VAN } from '../layout'
import { bake, ball, box, cone, curved, solid, tube, type Part } from './toon'

const SPAN = 208

const leafMats = [0, 1, 2].map(() => curved())
const roofMat = curved()
const grassMat = curved()
const hedgeMat = curved()

// Tree crowns: a cluster of puffs, a little lumpy so they do not look like balloons.
const crown = (seed: number) => {
  const parts: Part[] = []
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4 + seed, up = i / 7, r = 0.95 - up * 0.28
    const g = new THREE.SphereGeometry(r, 18, 13), p = g.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3()
    for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); v.multiplyScalar(1 + Math.sin(v.x * 7 + seed) * Math.sin(v.y * 8) * Math.sin(v.z * 7) * 0.07); p.setXYZ(k, v.x, v.y, v.z) }
    g.computeVertexNormals()
    parts.push({ g, c: ['#ffffff', '#f0e6dc', '#fff6e2'][i % 3], p: [Math.sin(a) * (0.95 - up * 0.7), 2.5 + up * 1.75, Math.cos(a) * (0.95 - up * 0.7)] })
  }
  return bake(parts)
}
const crowns = [crown(0), crown(1.7), crown(3.1)]
const trunk = bake([
  { g: tube(0.14, 0.27, 2.6, 10), c: '#6d4a38', p: [0, 1.2, 0] },
  { g: tube(0.06, 0.1, 1.1, 7), c: '#6d4a38', p: [0.3, 2.1, 0], r: [0, 0, -0.7] },
  { g: ball(0.34, 10), c: '#5d3e2f', s: [1.2, 0.35, 1.2] },
])

function house(wall: string, trim: string, door: string, shutter: string) {
  const W = 3.02
  const parts: Part[] = [
    { g: box(6, 4.9, 6.6), c: wall, p: [0, 2.45, 0] },
    { g: box(6.16, 0.35, 6.76), c: '#8d7a6c', p: [0, 0.18, 0] },
    { g: box(6.2, 0.14, 6.8), c: trim, p: [0, 2.62, 0] }, { g: box(6.24, 0.2, 6.84), c: trim, p: [0, 4.86, 0] },
    { g: box(0.85, 2.2, 0.85), c: '#9b5a45', p: [-0.6, 6.7, 1.7] }, { g: box(1.02, 0.18, 1.02), c: '#7e4737', p: [-0.6, 7.8, 1.7] },
    // Door, step and porch.
    { g: box(0.14, 2.05, 1.2), c: trim, p: [W, 1.2, 0] }, { g: box(0.16, 1.85, 0.95), c: door, p: [W + 0.03, 1.12, 0] },
    { g: ball(0.06, 8), c: '#f3c035', p: [W + 0.14, 1.1, 0.34] }, { g: box(0.18, 0.4, 0.6), c: '#ffe9ae', p: [W + 0.04, 1.72, 0] },
    { g: box(1.1, 0.22, 1.8), c: '#cfc0ab', p: [W + 0.5, 0.11, 0] },
    { g: box(1, 0.12, 1.9), c: trim, p: [W + 0.42, 2.38, 0], r: [0, 0, -0.16] },
    // Pumpkins on the step.
    { g: ball(0.2, 10), c: '#e5822c', s: [1, 0.8, 1], p: [W + 0.75, 0.37, 0.68] }, { g: ball(0.14, 10), c: '#ef9a3f', s: [1, 0.8, 1], p: [W + 0.86, 0.33, 0.36] },
    { g: tube(0.02, 0.03, 0.1, 6), c: '#5b6b35', p: [W + 0.75, 0.57, 0.68] },
  ]
  for (const [y, z] of [[1.55, 2.15], [1.55, -2.15], [3.75, 2.15], [3.75, 0], [3.75, -2.15]]) {
    parts.push(
      { g: box(0.12, 1.35, 1.12), c: trim, p: [W, y, z] }, { g: box(0.13, 1.15, 0.92), c: '#ffdc8f', p: [W + 0.02, y, z] },
      { g: box(0.16, 1.15, 0.06), c: trim, p: [W + 0.02, y, z] }, { g: box(0.16, 0.06, 0.92), c: trim, p: [W + 0.02, y, z] },
      { g: box(0.26, 0.1, 1.26), c: trim, p: [W + 0.08, y - 0.7, z] },
      { g: box(0.08, 1.3, 0.36), c: shutter, p: [W + 0.02, y, z - 0.76] }, { g: box(0.08, 1.3, 0.36), c: shutter, p: [W + 0.02, y, z + 0.76] },
    )
    if (y < 2) for (let i = 0; i < 5; i++) parts.push({ g: ball(0.13, 8), c: ['#d9593d', '#efb24a', '#6f9a4a'][i % 3], p: [W + 0.18, y - 0.58, z - 0.45 + i * 0.22] })
  }
  return bake(parts)
}
const houses = [
  house('#efdcb9', '#fffaf0', '#1c94a6', '#3f7f86'), house('#cf7d5b', '#fff4e2', '#4b2d22', '#6d3b2c'),
  house('#a9c1a6', '#fffaf0', '#a63d2a', '#5c7f62'), house('#e3b566', '#fffaf0', '#35608c', '#9a6a2f'),
]
const roof = (() => {
  const w = 3.65, h = 2.5, L = 7.5, slope = Math.atan2(h, w), run = Math.hypot(w, h)
  const parts: Part[] = []
  const gable = new THREE.Shape([new THREE.Vector2(-3, 0), new THREE.Vector2(3, 0), new THREE.Vector2(0, h * 0.86)])
  parts.push({ g: new THREE.ExtrudeGeometry(gable, { depth: 6.5, bevelEnabled: false }), c: '#e8dcca', p: [0, 4.9, -3.25] })
  for (const x of [-1, 1]) for (let i = 0; i < 6; i++) {
    // Overlapping rows of tiles.
    const k = (i + 0.5) / 6
    parts.push({ g: box(run / 6 + 0.12, 0.14, L), c: i % 2 ? '#ffffff' : '#ece2da', p: [x * w * k, 4.9 + h * (1 - k) + 0.02, 0], r: [0, 0, -x * (slope - 0.07)] })
  }
  parts.push({ g: box(0.3, 0.2, L + 0.1), c: '#ddd0c6', p: [0, 4.95 + h, 0] })
  return bake(parts)
})()

const fence = (() => {
  const parts: Part[] = [{ g: box(0.07, 0.11, 8), c: '#f4ead6', p: [0, 0.68, 0] }, { g: box(0.07, 0.11, 8), c: '#f4ead6', p: [0, 0.3, 0] }]
  for (let i = 0; i < 16; i++) {
    const z = -3.75 + i * 0.5
    parts.push({ g: box(0.08, 0.82, 0.27), c: '#fffaf0', p: [0, 0.42, z] }, { g: tube(0.135, 0.135, 0.08, 12), c: '#fffaf0', p: [0, 0.83, z], r: [0, 0, Math.PI / 2] })
  }
  return bake(parts)
})()
const hedge = bake(Array.from({ length: 7 }, (_, i): Part => ({ g: new THREE.IcosahedronGeometry(0.62, 2), c: i % 2 ? '#ffffff' : '#eaf2dc', s: [0.85, 0.95 + (i % 3) * 0.08, 1.1], p: [0, 0.42, -3.4 + i * 1.12] })))
const lamp = bake([
  { g: tube(0.13, 0.17, 0.35, 10), c: '#2f4048', p: [0, 0.17, 0] }, { g: tube(0.05, 0.07, 3.3, 10), c: '#2f4048', p: [0, 1.8, 0] },
  { g: tube(0.22, 0.14, 0.5, 6), c: '#ffe7a0', p: [0, 3.7, 0] }, { g: cone(0.32, 0.28, 6), c: '#2f4048', p: [0, 4.08, 0] }, { g: ball(0.06, 8), c: '#2f4048', p: [0, 4.26, 0] },
  { g: box(0.6, 0.04, 0.04), c: '#2f4048', p: [0, 3.1, 0] },
])
const leafPile = (() => {
  const cols = ['#d9742c', '#c4512c', '#e6a53c', '#b8452a', '#efbb55'], parts: Part[] = [{ g: ball(0.75, 12), c: '#c9602b', s: [1, 0.32, 1.25] }]
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4, r = Math.sqrt(i / 46) * 1.15
    parts.push({ g: new THREE.CircleGeometry(0.12, 5), c: cols[i % 5], r: [-1.2 + Math.sin(i) * 0.5, a, 0], p: [Math.sin(a) * r, Math.max(0.03, 0.27 * (1 - r * r * 0.8)), Math.cos(a) * r * 1.2] })
  }
  return bake(parts)
})()

/** A tileable stone path with leaves and the odd paw print, painted once at start-up. */
function pathTexture() {
  const c = document.createElement('canvas'), x = c.getContext('2d')!, N = 1024
  c.width = c.height = N
  x.fillStyle = '#a8977f'
  x.fillRect(0, 0, N, N)
  let seed = 7
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const rows = 12, h = N / rows
  for (let r = 0; r < rows; r++) for (let lane = 0; lane < 3; lane++) {
    // Stones stop at the lane edges, so the three lanes read without painted lines.
    const L = (lane * N) / 3 + 7, W = N / 3 - 14, cut = 0.28 + rand() * 0.44
    for (const [a, b] of r % 3 === 2 ? [[0, 1]] : [[0, cut], [cut, 1]]) {
      const t = rand(), sx = L + a * W + 3, sy = r * h + 4, sw = (b - a) * W - 6, sh = h - 8
      x.fillStyle = `hsl(${32 + t * 7} ${30 + t * 12}% ${74 + rand() * 9}%)`
      x.beginPath(); x.roundRect(sx, sy, sw, sh, 17); x.fill()
      x.fillStyle = 'rgba(255,250,235,.28)'
      x.beginPath(); x.roundRect(sx + 4, sy + 4, sw - 8, sh * 0.34, 13); x.fill()
      x.fillStyle = 'rgba(110,85,60,.12)'
      for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(sx + rand() * sw, sy + rand() * sh, 2 + rand() * 4, 0, 7); x.fill() }
    }
  }
  x.fillStyle = 'rgba(96,66,44,.22)'
  for (const [px, py, a] of [[205, 300, 0.2], [260, 420, -0.1], [760, 760, 0.15], [815, 880, -0.12]]) {
    x.save(); x.translate(px, py); x.rotate(a)
    x.beginPath(); x.ellipse(0, 0, 17, 14, 0, 0, 7); x.fill()
    for (const [dx, dy] of [[-19, -15], [-7, -25], [8, -25], [20, -14]]) { x.beginPath(); x.ellipse(dx, dy, 6, 8, dx * 0.02, 0, 7); x.fill() }
    x.restore()
  }
  for (let i = 0; i < 26; i++) {
    x.save(); x.translate(20 + rand() * (N - 40), 20 + rand() * (N - 40)); x.rotate(rand() * 6)
    x.fillStyle = ['#d9742c', '#c4512c', '#e6a53c'][i % 3]
    x.beginPath(); x.moveTo(-15, 0); x.quadraticCurveTo(0, -12, 16, 0); x.quadraticCurveTo(0, 12, -15, 0); x.fill()
    x.restore()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
const kerb = bake([-1, 1].flatMap((x) => Array.from({ length: 8 }, (_, i): Part => ({ g: box(0.32, 0.2, 0.94), c: i % 2 ? '#efe4d2' : '#e4d6c0', p: [x * (LANE * 1.5 + 0.17), 0, -3.5 + i] }))))

const dot = () => {
  const c = document.createElement('canvas'), x = c.getContext('2d')!
  c.width = c.height = 32
  x.fillStyle = '#fff'
  x.beginPath(); x.ellipse(16, 16, 14, 8, 0.6, 0, 7); x.fill()
  return new THREE.CanvasTexture(c)
}

/** Houses, trees, fences and light. Slots move forward as they pass behind the camera. */
export class Street {
  sky = ['', '']
  private slots: { o: THREE.Object3D; z: number }[] = []
  private sun = new THREE.DirectionalLight('#fff', 2.4)
  private fill = new THREE.HemisphereLight('#fff', '#a08a6a', 1.7)
  private drift: THREE.Points
  private clouds = new THREE.Group()

  constructor(private scene: THREE.Scene, private world: THREE.Group) {
    scene.add(this.fill, this.sun, this.sun.target, this.clouds)
    scene.fog = new THREE.Fog('#fff', 38, 104)
    this.sun.position.set(-9, 13, 5)
    this.sun.target.position.set(0, 0, -7)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    Object.assign(this.sun.shadow.camera, { left: -11, right: 11, top: 20, bottom: -14, near: 1, far: 45 })
    this.sun.shadow.bias = -0.002
    this.sun.shadow.normalBias = 0.03

    const put = (o: THREE.Object3D, x: number, z: number) => { o.position.x = x; world.add(o); this.slots.push({ o, z }) }
    const pathGeo = new THREE.PlaneGeometry(LANE * 3, 8, 1, 4).rotateX(-Math.PI / 2), pathMat = curved({ map: pathTexture() })
    const ground = new THREE.PlaneGeometry(90, 8, 1, 4).rotateX(-Math.PI / 2)
    for (let i = 0; i < SPAN / 8; i++) {
      const z = i * 8 - 16
      const g = solid(ground, grassMat); g.castShadow = false; g.position.y = -0.09
      put(g, 0, z)
      const s = solid(pathGeo, pathMat); s.castShadow = false; s.position.y = 0.002
      put(s, 0, z)
      const k2 = solid(kerb); k2.castShadow = false
      put(k2, 0, z)
      for (const side of [-1, 1]) {
        const f = solid(fence); f.castShadow = false
        put(f, side * 5.4, z)
        if ((i + (side > 0 ? 1 : 0)) % 2) put(solid(hedge, hedgeMat), side * 6.3, z)
        if ((i * 5 + side) % 4 === 0) { const l = solid(leafPile); l.rotation.y = i; put(l, side * 4.6, z + 1.5) }
        const tree = new THREE.Group(), k = (i * 2 + (side > 0 ? 1 : 0)) % 3
        tree.add(solid(trunk), solid(crowns[k], leafMats[k]))
        tree.scale.setScalar(0.85 + ((i * 7 + side) % 5) * 0.09)
        tree.rotation.y = i * 1.3
        put(tree, side * (7.6 + (i % 3) * 0.5), z + 3)
        if (i % 3 === 0) put(solid(lamp), side * 4.75, z + (side > 0 ? 4 : 0))
        if (i % 2 === 0) {
          const h = new THREE.Group()
          h.add(solid(houses[(i / 2 + (side > 0 ? 2 : 0)) % 4]), solid(roof, roofMat))
          h.rotation.y = side > 0 ? Math.PI : 0
          put(h, side * 14, z + 5)
        }
      }
    }

    const n = 170, pts = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) pts.set([Math.random() * 30 - 15, Math.random() * 11, -Math.random() * 45 + 5], i * 3)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pts, 3))
    this.drift = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.16, map: dot(), transparent: true, depthWrite: false }))
    this.drift.frustumCulled = false
    scene.add(this.drift)

    const puff = bake([{ g: ball(3, 10), c: '#fff' }, { g: ball(2.2, 10), c: '#fff', p: [3, -0.4, 0] }, { g: ball(2, 10), c: '#fff', p: [-3, -0.5, 0] }])
    const white = new THREE.MeshBasicMaterial({ color: '#fff', fog: false, transparent: true, opacity: 0.75 })
    for (const [x, y] of [[-42, 21], [-13, 29], [24, 24], [50, 31]]) {
      const c = new THREE.Mesh(puff, white)
      c.position.set(x, y, -95); c.scale.y = 0.6
      this.clouds.add(c)
    }
  }

  /** behind is how much street to keep at his back: lots at the start screen, little on a run. */
  update(d: number, dt: number, stage: number, behind: number, pose: number) {
    // Keep the sun on whichever side the camera is, so his face is lit at the start screen.
    this.sun.position.z = 5 - pose * 14
    for (const s of this.slots) {
      while (s.z < d - behind) s.z += SPAN
      while (s.z >= d - behind + SPAN) s.z -= SPAN
      s.o.position.z = -s.z
    }
    const { css, winter } = lookAt(stage)
    leafMats[0].color.setStyle(css.leafA); leafMats[1].color.setStyle(css.leafB); leafMats[2].color.setStyle(css.leafC)
    grassMat.color.setStyle(css.grassTop)
    hedgeMat.color.setStyle(css.grass)
    roofMat.color.set('#8a4a3a').lerp(new THREE.Color('#f1f6fb'), winter)
    ;(this.scene.fog as THREE.Fog).color.setStyle(css.skyLow)
    this.sun.color.setStyle(css.orb)
    this.sun.intensity = 2.4 - winter * 1.1
    this.fill.color.setStyle(css.skyLow).lerp(new THREE.Color('#fff'), 0.55)
    this.fill.intensity = 1.75 - winter * 0.3
    this.clouds.children.forEach((c) => (((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - winter * 0.85)))
    this.sky = [css.skyTop, css.skyLow]

    const mat = this.drift.material as THREE.PointsMaterial
    mat.color.set(winter > 0.5 ? '#ffffff' : '#d97f38')
    mat.size = winter > 0.5 ? 0.13 : 0.2
    this.drift.geometry.setDrawRange(0, winter > 0.5 ? 170 : 34)
    const p = this.drift.geometry.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      let y = p.getY(i) - dt * (0.9 + (i % 5) * 0.25), z = p.getZ(i) + dt * 9
      if (y < 0) y += 11
      if (z > 6) z -= 50
      p.setXYZ(i, p.getX(i) + Math.sin(y * 2 + i) * dt * 0.6, y, z)
    }
    p.needsUpdate = true
  }

  dispose() { this.world.clear(); this.drift.geometry.dispose(); this.sun.shadow.map?.dispose() }
}


function vanGeo(color: string) {
  const L = VAN
  return bake([
    { g: box(1.95, 1.4, L), c: color, p: [0, 1.0, -L / 2] },
    { g: box(2.0, 0.08, L), c: '#fff4dc', p: [0, ROOF - 0.04, -L / 2] },
    { g: box(1.7, 0.5, 0.06), c: '#29414f', p: [0, 1.28, 0.02] },
    { g: box(1.98, 0.16, 0.12), c: '#3b3b4a', p: [0, 0.4, 0.03] },
    { g: ball(0.14), c: '#ffeaa0', p: [-0.7, 0.72, 0] }, { g: ball(0.14), c: '#ffeaa0', p: [0.7, 0.72, 0] },
    { g: box(1.99, 0.18, L * 0.96), c: '#fff4dc', p: [0, 0.85, -L / 2] },
    ...[-1, 1].flatMap((x) => [1.2, L - 1.2].map((z): Part => ({ g: tube(0.36, 0.36, 0.28), c: '#2a2630', r: [0, 0, Math.PI / 2], p: [x * 0.86, 0.36, -z] }))),
  ])
}

/** Geometry for everything he can hit or eat. The front face sits at z = 0. */
export const PROPS = {
  vans: [vanGeo('#a63d2a'), vanGeo('#1c94a6'), vanGeo('#e2a53a')],
  ramp: (() => {
    const parts: Part[] = [{ g: box(1.8, 0.12, Math.hypot(RAMP, ROOF)), c: '#c08a55', r: [Math.atan2(ROOF, RAMP), 0, 0], p: [0, ROOF / 2 - 0.05, RAMP / 2] }]
    for (let i = 1; i < 7; i++) parts.push({ g: box(1.7, 0.06, 0.1), c: '#8a5a3b', r: [Math.atan2(ROOF, RAMP), 0, 0], p: [0, (ROOF * i) / 7 + 0.03, RAMP - (RAMP * i) / 7] })
    return bake(parts)
  })(),
  pots: bake([-0.62, 0, 0.62].flatMap((x, i): Part[] => [
    { g: tube(0.29, 0.2, 0.42), c: '#b9552f', p: [x, 0.21, -0.3] }, { g: tube(0.32, 0.32, 0.1), c: '#d0683f', p: [x, 0.42, -0.3] },
    { g: ball(0.23), c: ['#f2a5b5', '#ffe08a', '#ee7f97'][i], p: [x, 0.6, -0.3] },
  ])),
  gnome: bake([-0.5, 0.5].flatMap((x, i): Part[] => [
    { g: tube(0.23, 0.32, 0.4), c: i ? '#3a6ea5' : '#14724d', p: [x, 0.2, -0.3] }, { g: ball(0.21), c: '#f0bd95', p: [x, 0.48, -0.3] },
    { g: cone(0.18, 0.32), c: '#fff', r: [Math.PI, 0, 0], p: [x, 0.32, -0.14] }, { g: cone(0.23, 0.42), c: '#cf3b2e', p: [x, 0.75, -0.3] },
  ])),
  // Washing line: the clothes hang just above a flattened dachshund.
  washing: bake([
    { g: tube(0.07, 0.07, 2.3, 8), c: '#6b4a3a', p: [-1.05, 1.15, -0.2] }, { g: tube(0.07, 0.07, 2.3, 8), c: '#6b4a3a', p: [1.05, 1.15, -0.2] },
    { g: box(2.2, 0.05, 0.05), c: '#fff4dc', p: [0, 2.2, -0.2] },
    { g: box(0.62, 1.25, 0.07), c: '#cf3b2e', p: [-0.63, 1.56, -0.2] }, { g: box(0.62, 1.3, 0.07), c: '#fffaf0', p: [0.02, 1.53, -0.2] }, { g: box(0.6, 1.22, 0.07), c: '#1c94a6', p: [0.66, 1.57, -0.2] },
    { g: box(0.62, 0.14, 0.08), c: '#fff4dc', p: [-0.63, 1.4, -0.2] }, { g: box(0.6, 0.14, 0.08), c: '#fff4dc', p: [0.66, 1.4, -0.2] },
  ]),
  stream: new THREE.BoxGeometry(LANE * 3 + 0.7, 0.04, 1),
  bandana: bake([
    { g: new THREE.CylinderGeometry(0.42, 0.42, 0.06, 3), c: '#ef7d22', r: [Math.PI / 2, Math.PI, 0] }, { g: new THREE.CylinderGeometry(0.26, 0.26, 0.08, 3), c: '#ffb566', r: [Math.PI / 2, Math.PI, 0] },
    { g: new THREE.TorusGeometry(0.2, 0.045, 6, 18), c: '#ef7d22', p: [0, 0.3, 0], s: [1.6, 0.6, 1] },
  ]),
  bone: bake([
    { g: tube(0.065, 0.065, 0.34, 8), c: '#fff4dc', r: [0, 0, Math.PI / 2] },
    ...[-1, 1].flatMap((x) => [-1, 1].map((y): Part => ({ g: ball(0.1, 8), c: '#fff4dc', p: [x * 0.2, y * 0.075, 0] }))),
  ]),
  sausage: sausage('#b84a33', '#d9705a'),
  gold: sausage('#f0b71f', '#ffe27a'),
}
function sausage(a: string, b: string) {
  return bake([{ g: new THREE.CapsuleGeometry(0.2, 0.55, 6, 14), c: a, r: [0, 0, 1.2] }, { g: new THREE.CapsuleGeometry(0.06, 0.4, 4, 8), c: b, r: [0, 0, 1.2], p: [-0.05, 0.16, 0.06] }])
}
