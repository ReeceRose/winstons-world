import * as THREE from 'three'
import { PLACES, type GardenView, type Hub, type PlaceId } from '../../hub'
import type { Outfit } from '../../save'
import { Dog } from './dog'
import { adapt, fit, shared } from './renderer'
import { Sky } from './sky'
import { lawns } from './street'
import { bake, ball, bend, box, cone, curved, solid, tube, type Part } from './toon'
import { fences, heaps, hedges, houses, lamps, pathMap, trees } from './town'

const LEN = 2.05

/** The garden, seen from the side, with the same Winston as the start screen. */
export class ThreeGarden implements GardenView {
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(34, 1, 0.1, 160)
  private sky: Sky
  private dog!: Dog
  private turn = 0
  private camX?: number
  private badger: THREE.Mesh
  private zs: THREE.Sprite[] = []
  private best?: { mesh: THREE.Mesh; score: number }
  private css = ''
  private ray = new THREE.Raycaster()

  constructor(private canvas: HTMLCanvasElement, worn: Outfit) {
    shared(canvas)
    this.sky = new Sky(this.scene, 14)
    this.sky.sun.position.set(-7, 11, 10)
    this.dress(worn)

    const add = (g: THREE.BufferGeometry, x: number, z: number, turn = 0, size = 1, shadow = true) => {
      const m = solid(g)
      m.position.set(x, 0, z); m.rotation.y = turn; m.scale.setScalar(size); m.castShadow = shadow
      this.scene.add(m)
      return m
    }
    const lawn = solid(new THREE.PlaneGeometry(160, 120, 1, 40).rotateX(-Math.PI / 2), lawns[0])
    lawn.castShadow = false
    lawn.position.set(10, -0.03, -30)
    this.scene.add(lawn)
    const stones = curved({ map: pathMap }), slab = new THREE.PlaneGeometry(2.9, 3.4).rotateX(-Math.PI / 2).rotateY(Math.PI / 2)
    for (let i = -6; i < 13; i++) {
      const m = solid(slab, stones)
      m.castShadow = false
      m.position.set(i * 3.4, 0, 0)
      this.scene.add(m)
    }
    for (let i = -3; i < 6; i++) {
      add(fences[0], i * 8 + 4, -4.6, Math.PI / 2, 1, false)
      add(hedges[0], i * 8 + 4, -5.6, Math.PI / 2)
      add(trees[(i + 3) % 3][0], i * 8 + 1, -8.2, i, 1.05)
      add(trees[(i + 4) % 3][0], i * 8 + 5.4, -10.5, i * 2, 1.25)
      add(houses[(i + 4) % 4][0], i * 11 + 5, -19, -Math.PI / 2, 1.1)
    }
    for (const x of [-1.2, 5.9, 10.5, 15.1, 21]) add(lamps[0], x, -3.6)
    for (const [x, z, k] of [[5.6, 2.6, 0.8], [10.4, -2.9, 1], [15.2, 2.9, 0.9], [-0.4, 2.4, 0.7], [20.2, -2.8, 1]]) add(heaps[0], x, z, x, k)

    for (let i = 0; i < 34; i++) add(flowers[i % 3], -3 + i * 0.78 + Math.sin(i * 5) * 0.3, 2 + ((i * 7) % 5) * 0.62, i, 0.9 + (i % 4) * 0.12, false)

    const spot = (id: PlaceId) => PLACES.find((p) => p.id === id)!.x
    add(kennel, spot('wardrobe'), -2.1); this.sign('WINSTON', spot('wardrobe'), 1.95, -1.0, 1.7)
    add(gate, spot('run'), -2.1); this.sign('LONG DOG RUN', spot('run'), 2.35, -1.95, 2.5)
    add(sandpit, spot('snake'), -2.3); this.sign('SAUSAGE SNAKE', spot('snake'), 1.75, -2.2, 2.2, '#e8dcc4', '#7d6656')
    add(sett, spot('badger'), -2.4); this.sign('BADGER PATROL', spot('badger'), 1.95, -2.2, 2.2, '#e8dcc4', '#7d6656')
    this.badger = add(badger, spot('badger'), -1.35)
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: words('z', '', '#fff4dc'), transparent: true, depthWrite: false }))
      this.zs.push(s)
      this.scene.add(s)
    }
    this.resize()
  }

  private sign(text: string, x: number, y: number, z: number, w: number, bg = '#fff4dc', fg = '#4b2d22') {
    const map = words(text, bg, fg), m = new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false })
    m.onBeforeCompile = bend
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, (w * map.image.height) / map.image.width), m)
    mesh.position.set(x, y, z)
    this.scene.add(mesh)
    return mesh
  }

  dress(worn: Outfit) {
    if (this.dog) this.scene.remove(this.dog.group)
    this.dog = new Dog(worn, 'hero')
    this.scene.add(this.dog.group)
  }

  resize() {
    fit()
    const { camera } = this
    camera.aspect = innerWidth / innerHeight
    // Phones held upright see less of the garden, so Winston stays a good size.
    const wide = camera.aspect < 1 ? 5.4 : 11
    const half = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect
    camera.position.z = wide / 2 / half
    camera.updateProjectionMatrix()
  }

  /** Where along the garden a tap landed. */
  pick(clientX: number, clientY: number) {
    this.ray.setFromCamera(new THREE.Vector2((clientX / innerWidth) * 2 - 1, 1 - (clientY / innerHeight) * 2), this.camera)
    const { origin, direction } = this.ray.ray
    return origin.x + direction.x * ((-1 - origin.z) / direction.z)
  }

  draw(hub: Hub, best: number, dt: number) {
    adapt(dt)
    const { t } = hub, run = Math.min(1, Math.abs(hub.v) / 3.3) * 0.75
    this.turn += (hub.dir - this.turn) * Math.min(1, dt * 11)
    const yaw = -this.turn * (Math.PI / 2)
    // Turn about his middle, not his chest.
    const { group } = this.dog
    group.rotation.y = yaw
    group.position.set(hub.x - Math.sin(yaw) * (LEN / 2), 0, -Math.cos(yaw) * (LEN / 2) * 0.6)
    this.dog.update({ len: LEN, at: still, phase: hub.phase, run, air: false, vy: 0, low: 0, side: 0, t, pose: 1 - run, glance: this.turn * 2.3, bandana: false, rolled: 1e3, rollLength: 5 })

    const breath = Math.sin(t * 1.6) * 0.03
    this.badger.scale.set(1, 1 + breath, 1)
    this.zs.forEach((z, i) => {
      const k = (t * 0.35 + i / 3) % 1
      z.position.set(this.badger.position.x + 0.45 + k * 0.4, 0.75 + k * 0.8, -1.2)
      z.scale.setScalar(0.25 + k * 0.25)
      z.material.opacity = 1 - k
    })
    if (best && this.best?.score !== best) {
      if (this.best) this.scene.remove(this.best.mesh)
      this.best = { score: best, mesh: this.sign(`Best ${best.toLocaleString()}`, PLACES.find((p) => p.id === 'run')!.x, 1.9, -1.93, 1.5, '#1c94a6', '#ffffff') }
    }

    this.camX = this.camX === undefined ? hub.x : this.camX + (hub.x - this.camX) * (1 - Math.exp(-dt * 5))
    const { camera } = this
    camera.position.x = this.camX
    const tall = camera.aspect < 1
    camera.position.y = tall ? 6.2 : 3.3
    camera.lookAt(this.camX, tall ? 0.95 : 1.75, 0)
    this.sky.sun.position.x = this.camX - 7
    this.sky.sun.target.position.set(this.camX, 0, 0)
    this.sky.update(0, dt, camera, 0.4, 40)
    if (this.css !== this.sky.css || !this.canvas.style.background) this.canvas.style.background = this.css = this.sky.css
    shared(this.canvas).render(this.scene, camera)
  }

  /** Called when the garden opens, as the run may have changed the sky meanwhile. */
  open() { this.css = ''; this.resize() }
}

const still = () => ({ x: 0, y: 0 })

function words(text: string, bg: string, fg: string) {
  const c = document.createElement('canvas'), x = c.getContext('2d')!, font = '64px "Bagel Fat One"'
  x.font = font
  c.width = Math.ceil(x.measureText(text).width) + (bg ? 72 : 24); c.height = 108
  if (bg) { x.fillStyle = bg; x.beginPath(); x.roundRect(0, 0, c.width, 108, 30); x.fill() }
  x.font = font; x.fillStyle = fg; x.textAlign = 'center'
  x.fillText(text, c.width / 2, 77)
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return map
}

const flowers = ['#fff4e2', '#f2a5b5', '#ffd257'].map((petal) => bake([0, 1, 2].flatMap((i): Part[] => {
  const x = Math.sin(i * 2.1) * 0.16, z = Math.cos(i * 2.1) * 0.16, h = 0.2 + i * 0.05
  return [
    { g: cone(0.035, h, 5), c: '#5f9a4c', p: [x, h / 2, z] }, { g: ball(0.035, 8), c: '#e8963c', p: [x, h + 0.02, z] },
    ...[0, 1, 2, 3, 4].map((j): Part => ({ g: ball(0.04, 8), c: petal, s: [1, 0.5, 1], p: [x + Math.sin(j * 1.257) * 0.055, h, z + Math.cos(j * 1.257) * 0.055] })),
  ]
})))
const kennel = (() => {
  const parts: Part[] = [
    { g: box(1.9, 1.3, 1.7), c: '#c4573a', p: [0, 0.65, 0] }, { g: box(2, 0.12, 1.8), c: '#8d7a6c', p: [0, 0.06, 0] },
    { g: box(0.86, 0.62, 0.06), c: '#2b1712', p: [0, 0.35, 0.85] }, { g: tube(0.43, 0.43, 0.06, 26), c: '#2b1712', r: [Math.PI / 2, 0, 0], p: [0, 0.66, 0.85] },
    { g: new THREE.TorusGeometry(0.47, 0.055, 8, 24, Math.PI), c: '#fff4e2', p: [0, 0.66, 0.88] }, ...[-0.47, 0.47].map((x): Part => ({ g: box(0.11, 0.62, 0.11), c: '#fff4e2', p: [x, 0.33, 0.88] })),
  ]
  for (let i = 1; i < 6; i++) parts.push({ g: box(1.92, 0.025, 1.72), c: '#a9462d', p: [0, i * 0.22, 0] })
  const front = new THREE.Shape([new THREE.Vector2(-0.95, 0), new THREE.Vector2(0.95, 0), new THREE.Vector2(0, 0.78)])
  parts.push({ g: new THREE.ExtrudeGeometry(front, { depth: 1.68, bevelEnabled: false }), c: '#d06a4b', p: [0, 1.3, -0.84] })
  for (const x of [-1, 1]) for (let i = 0; i < 4; i++) { const k = (i + 0.5) / 4; parts.push({ g: box(0.38, 0.1, 2.05), c: i % 2 ? '#5b382b' : '#4b2d22', p: [x * 1.16 * k, 1.3 + 0.95 * (1 - k) - 0.02, 0.05], r: [0, 0, -x * 0.62] }) }
  // His bowl, with a sausage in it.
  parts.push({ g: tube(0.24, 0.3, 0.16, 22), c: '#1c94a6', p: [1.45, 0.08, 0.9] }, { g: tube(0.2, 0.2, 0.02, 20), c: '#7a4a35', p: [1.45, 0.165, 0.9] }, { g: new THREE.CapsuleGeometry(0.06, 0.2, 4, 10), c: '#b84a33', r: [0, 0, 1.4], p: [1.45, 0.2, 0.9] })
  return bake(parts)
})()
const gate = bake([
  ...[-1.55, 1.55].flatMap((x): Part[] => [{ g: tube(0.13, 0.16, 2.7, 12), c: '#6b4a3a', p: [x, 1.35, 0] }, { g: ball(0.2, 12), c: '#f3c035', p: [x, 2.78, 0] }]),
  // The arch is one long sausage.
  { g: new THREE.TorusGeometry(2.05, 0.21, 14, 40, 1.72), c: '#b84a33', r: [0, 0, 0.71], p: [0, 1.3, 0] }, { g: new THREE.TorusGeometry(2.17, 0.06, 8, 40, 1.4), c: '#d9705a', r: [0, 0, 0.87], p: [0, 1.32, 0.14] },
  ...[-1, 1].map((x): Part => ({ g: ball(0.21, 14), c: '#b84a33', p: [x * 1.555, 2.636, 0] })),
])
const sandpit = (() => {
  const parts: Part[] = [{ g: ball(1.2, 22), c: '#ecd08b', s: [1, 0.3, 0.8], p: [0, 0.12, 0] }, { g: ball(0.55, 18), c: '#f3dc9f', s: [1, 0.7, 0.9], p: [-0.35, 0.3, 0] }]
  for (const [x, z, w, d] of [[0, 1, 2.9, 0.18], [0, -1, 2.9, 0.18], [-1.4, 0, 0.18, 2], [1.4, 0, 0.18, 2]]) parts.push({ g: box(w, 0.3, d), c: '#9b6a44', p: [x, 0.15, z] })
  parts.push({ g: tube(0.24, 0.17, 0.4, 18), c: '#d8433b', p: [0.72, 0.56, 0.3] }, { g: tube(0.255, 0.255, 0.05, 18), c: '#f6efe2', p: [0.72, 0.74, 0.3] }, { g: tube(0.045, 0.045, 1.7, 8), c: '#6b4a3a', p: [0, 0.95, -0.1] })
  return bake(parts)
})()
const sett = bake([
  { g: ball(1.5, 26), c: '#7a5039', s: [1, 0.85, 0.75] }, { g: ball(0.6, 18), c: '#8a5d43', s: [1, 0.5, 0.7], p: [-1.25, 0, 0.35] }, { g: ball(0.5, 18), c: '#6d4632', s: [1, 0.6, 0.7], p: [1.3, 0, 0.3] },
  { g: ball(0.6, 22), c: '#1f1210', s: [1, 0.85, 0.35], p: [0, 0.42, 1.02] }, ...Array.from({ length: 9 }, (_, i): Part => ({ g: cone(0.07, 0.3, 5), c: '#6f9a4a', r: [0, 0, (i - 4) * 0.12], p: [-0.8 + i * 0.2, 1.3 - ((i - 4) * 0.1) ** 2, 0] })),
])
/** Asleep on duty. */
const badger = bake([
  { g: ball(0.36, 22), c: '#ece7df', s: [1, 0.78, 1], p: [0, 0.26, 0] },
  ...[-1, 1].flatMap((x): Part[] => [
    { g: ball(0.3, 18), c: '#2b272f', s: [0.36, 0.72, 1.04], r: [0, x * 0.2, x * -0.2], p: [x * 0.17, 0.31, 0.06] }, { g: ball(0.09, 12), c: '#2b272f', p: [x * 0.27, 0.52, -0.08] },
    { g: box(0.1, 0.022, 0.02), c: '#ece7df', r: [0, x * 0.35, x * -0.15], p: [x * 0.17, 0.32, 0.375] },
  ]),
  { g: ball(0.2, 16), c: '#f6f2ea', s: [0.9, 0.72, 1.1], p: [0, 0.17, 0.25] }, { g: ball(0.065, 12), c: '#1c181f', s: [1.2, 0.8, 0.8], p: [0, 0.22, 0.46] },
])
