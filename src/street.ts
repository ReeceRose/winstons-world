import * as THREE from 'three'
import { lookAt } from './scenery'
import { bake, ball, box, cone, curved, solid, tube, type Part } from './toon'

export const LANE = 2.3
const SPAN = 144

const leafMats = [0, 1, 2].map(() => curved())
const roofMat = curved()
const grassMat = curved()

const treeTop = bake([{ g: ball(1.25, 10), c: '#fff', p: [0, 3.5, 0] }, { g: ball(0.95, 10), c: '#fff', p: [0.8, 2.9, 0.3] }, { g: ball(0.95, 10), c: '#fff', p: [-0.8, 3, -0.2] }])
const trunk = bake([{ g: tube(0.16, 0.24, 2.6, 8), c: '#6b4a3a', p: [0, 1.3, 0] }])

function house(wall: string, door: string) {
  const parts: Part[] = [
    { g: box(6, 4.6, 6.4), c: wall, p: [0, 2.3, 0] },
    { g: box(0.2, 2, 1.1), c: door, p: [3.02, 1, 0] },
    { g: box(1, 0.2, 1.7), c: '#d8cbb8', p: [3.3, 0.1, 0] },
    { g: box(0.8, 2, 0.8), c: '#9b5a45', p: [-1, 6.6, 1.6] },
  ]
  for (const [y, z] of [[1.5, 2.1], [1.5, -2.1], [3.6, 2.1], [3.6, 0], [3.6, -2.1]]) parts.push(
    { g: box(0.1, 1.15, 1.2), c: '#fff8ea', p: [3.02, y, z] }, { g: box(0.12, 0.9, 0.95), c: '#ffdf94', p: [3.05, y, z] },
  )
  return bake(parts)
}
const houses = [house('#efe1c6', '#1c94a6'), house('#d98f6c', '#4b2d22'), house('#b9cdb4', '#a63d2a'), house('#e6bf7a', '#3a6ea5')]
const roof = bake([{ g: new THREE.CylinderGeometry(4.3, 4.3, 7, 3), c: '#fff', s: [0.55, 1, 1], r: [-Math.PI / 2, 0, 0], p: [0, 5.4, 0] }])

const fence = (() => {
  const parts: Part[] = [{ g: box(0.07, 0.11, 8), c: '#f4ead6', p: [0, 0.7, 0] }, { g: box(0.07, 0.11, 8), c: '#f4ead6', p: [0, 0.32, 0] }]
  for (let i = 0; i < 14; i++) parts.push({ g: box(0.09, 0.9, 0.3), c: '#fffaf0', p: [0, 0.48, -3.7 + i * 0.57] })
  return bake(parts)
})()
const lamp = bake([{ g: tube(0.06, 0.09, 3.6, 8), c: '#2e3a44', p: [0, 1.8, 0] }, { g: ball(0.24), c: '#ffe9a8', p: [0, 3.75, 0] }, { g: cone(0.3, 0.2, 8), c: '#2e3a44', p: [0, 4.03, 0] }])
const slab = (() => {
  const parts: Part[] = [{ g: box(LANE * 3 + 0.7, 0.1, 8), c: '#b7ab9c', p: [0, -0.06, 0] }]
  for (let l = -1; l <= 1; l++) for (let i = 0; i < 4; i++) parts.push({ g: box(LANE - 0.14, 0.1, 1.86), c: ['#d9ccb8', '#d2c4ae', '#e0d4c2'][(i + l + 4) % 3], p: [l * LANE, -0.04, -3 + i * 2] })
  for (const x of [-1, 1]) parts.push({ g: box(0.3, 0.2, 8), c: '#f1e8d9', p: [x * (LANE * 1.5 + 0.45), 0, 0] })
  return bake(parts)
})()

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
    scene.fog = new THREE.Fog('#fff', 45, 105)
    this.sun.position.set(-7, 15, 6)
    this.sun.target.position.set(0, 0, -7)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(1024, 1024)
    Object.assign(this.sun.shadow.camera, { left: -11, right: 11, top: 20, bottom: -14, near: 1, far: 45 })
    this.sun.shadow.bias = -0.002
    this.sun.shadow.normalBias = 0.03

    const put = (o: THREE.Object3D, x: number, z: number) => { o.position.x = x; world.add(o); this.slots.push({ o, z }) }
    const ground = new THREE.PlaneGeometry(90, 8, 1, 4).rotateX(-Math.PI / 2)
    for (let i = 0; i < SPAN / 8; i++) {
      const z = i * 8 - 16
      const g = solid(ground, grassMat); g.castShadow = false; g.position.y = -0.09
      put(g, 0, z)
      const s = solid(slab); s.castShadow = false
      put(s, 0, z)
      for (const side of [-1, 1]) {
        const f = solid(fence); f.castShadow = false
        put(f, side * 5.4, z)
        const tree = new THREE.Group(), k = (i * 2 + (side > 0 ? 1 : 0)) % 3
        tree.add(solid(trunk), solid(treeTop, leafMats[k]))
        tree.scale.setScalar(0.85 + ((i * 7 + side) % 5) * 0.09)
        tree.rotation.y = i * 1.3
        put(tree, side * (6.9 + (i % 3) * 0.5), z + 3)
        if (i % 3 === 0) put(solid(lamp), side * 4.75, z + (side > 0 ? 4 : 0))
        if (i % 2 === 0) {
          const h = new THREE.Group()
          h.add(solid(houses[(i / 2 + (side > 0 ? 2 : 0)) % 4]), solid(roof, roofMat))
          h.rotation.y = side > 0 ? Math.PI : 0
          put(h, side * 13.5, z + 5)
        }
      }
    }

    const n = 170, pts = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) pts.set([Math.random() * 30 - 15, Math.random() * 11, -Math.random() * 45 + 5], i * 3)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pts, 3))
    this.drift = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.16 }))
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

  update(d: number, dt: number, stage: number) {
    for (const s of this.slots) {
      while (s.z < d - 20) s.z += SPAN
      s.o.position.z = -s.z
    }
    const { css, winter } = lookAt(stage)
    leafMats[0].color.setStyle(css.leafA); leafMats[1].color.setStyle(css.leafB); leafMats[2].color.setStyle(css.leafC)
    grassMat.color.setStyle(css.grassTop)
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

export const ROOF = 1.75
export const RAMP = 4
export const VAN = 7.5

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
