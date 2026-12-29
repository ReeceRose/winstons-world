import * as THREE from 'three'
import { bake, ball, bend, box, cone, curved, solid, tube, type Part } from '../../long-dog-run/three/toon'
import { COUNTRY, STRETCH, type Boulder, type ClimbRules, type Hold, type Ledge } from '../climb'
import type { Touch } from '../rules'
import { snack, Stage, SUNNY, type StageOptions } from './stage'

const lump = (r: number) => new THREE.DodecahedronGeometry(r, 1)
/** He was here first. Faces the camera. */
export const goat = bake([
  { g: ball(0.34, 20), c: '#f6f1e6', s: [0.95, 0.95, 1.25], p: [0, 0.62, -0.1] }, { g: ball(0.2, 18), c: '#f6f1e6', s: [0.85, 1.05, 1.05], p: [0, 1.06, 0.26] }, { g: ball(0.12, 14), c: '#e8cdb4', s: [1, 0.8, 1], p: [0, 0.98, 0.43] },
  { g: cone(0.07, 0.28, 8), c: '#e4dccb', r: [Math.PI, 0, 0], p: [0, 0.8, 0.4] }, { g: ball(0.035, 8), c: '#5a3f38', s: [1.4, 0.8, 0.8], p: [0, 1.02, 0.545] },
  ...[-1, 1].flatMap((x): Part[] => [
    { g: new THREE.TorusGeometry(0.2, 0.045, 8, 14, 2.2), c: '#8b7767', r: [0, -1.57 + x * 0.25, 0], p: [x * 0.1, 1.24, 0.06] }, { g: ball(0.09, 10), c: '#e4dccb', s: [1.6, 0.6, 0.6], r: [0, 0, x * -0.3], p: [x * 0.23, 1.08, 0.2] },
    { g: ball(0.036, 10), c: '#2b1712', p: [x * 0.09, 1.12, 0.425] }, { g: box(0.11, 0.026, 0.03), c: '#5a3f38', r: [0, 0, x * 0.5], p: [x * 0.09, 1.185, 0.43] },
    ...[-0.32, 0.12].flatMap((z): Part[] => [{ g: tube(0.06, 0.05, 0.42, 8), c: '#f6f1e6', p: [x * 0.17, 0.24, z] }, { g: tube(0.055, 0.065, 0.1, 8), c: '#4b3a34', p: [x * 0.17, 0.05, z] }]),
  ]),
])

/** Pine woods, bare rock, snow, night. */
const LOOK = [
  { rock: '#8f7a68', far: '#8fae8a', top: '#78b552', stone: '#a08a76', sky: '#5fb9dc', low: '#e6f3da', sun: '#fff0c4', glow: 2.5 },
  { rock: '#b98a68', far: '#c9b199', top: '#d9b184', stone: '#c79c78', sky: '#58a9d8', low: '#ffe6bd', sun: '#ffe2a6', glow: 2.6 },
  { rock: '#8d9db3', far: '#c3d2e2', top: '#ffffff', stone: '#a3b2c6', sky: '#7dbbe0', low: '#f1f7fc', sun: '#fff6e6', glow: 2.5 },
  { rock: '#6a6596', far: '#59588c', top: '#b9b4ec', stone: '#807bb0', sky: '#1d2150', low: '#70609f', sun: '#cfd4ff', glow: 1.9 },
].map((l) => ({ ...l, rock: new THREE.Color(l.rock), far: new THREE.Color(l.far), sky: new THREE.Color(l.sky), low: new THREE.Color(l.low), sun: new THREE.Color(l.sun) }))
const land = (y: number) => Math.floor(Math.max(0, y) / STRETCH) % COUNTRY.length

/** Half as wide as it says, with its top at 0. */
const slab = LOOK.map(({ stone, top }) => bake([
  ...[-0.68, -0.05, 0.62].map((x, i): Part => ({ g: lump(0.42), c: stone, s: [1, 0.62 + (i % 2) * 0.12, 1.05], r: [0, i, 0], p: [x, -0.32, 0.12] })),
  { g: new THREE.CapsuleGeometry(0.17, 1.66, 5, 14), c: top, r: [0, 0, Math.PI / 2], s: [0.72, 1, 1.9], p: [0, -0.1, 0.26] },
  ...[-0.7, -0.2, 0.42].map((x, i): Part => ({ g: ball(0.14, 10), c: top, s: [1.2, 1.1 + (i % 2) * 0.5, 0.7], p: [x, -0.22, 0.5] })),
]))
/** Separate stones with gaps between them, and no top. */
const crumbly = bake([-0.72, -0.26, 0.22, 0.7].map((x, i): Part => ({ g: lump(0.24), c: i % 2 ? '#e0a45e' : '#c98645', s: [1, 0.72, 1.3], r: [i, i * 0.3, i], p: [x, -0.17 - (i % 2) * 0.05, 0.26] })))
const boulder = bake([{ g: lump(0.55), c: '#75696c' }, { g: lump(0.3), c: '#8b7e80', p: [0.3, 0.2, 0.2] }, { g: lump(0.26), c: '#665a5e', p: [-0.3, -0.2, 0.2] }])
const flag = bake([{ g: tube(0.045, 0.055, 1.9, 8), c: '#6b4a3a', p: [0, 0.95, 0] }, { g: box(0.85, 0.5, 0.04), c: '#ef7d22', p: [0.44, 1.6, 0] }, { g: ball(0.09, 12), c: '#ffd23c', p: [0, 1.94, 0] }, ...[0, 1, 2, 3].map((i): Part => ({ g: lump(0.27 - i * 0.04), c: '#a39a96', p: [(i % 2) * 0.12 - 0.06, 0.05 + i * 0.16, 0] }))])
/** The mountain in the garden, about Winston's size. */
export const peak = bake([
  { g: cone(1.35, 2.1, 7), c: '#93806f', p: [0.15, 1.02, -0.35] }, { g: cone(0.62, 0.95, 7), c: '#ffffff', p: [0.15, 1.62, -0.35] }, { g: cone(0.8, 1.1, 6), c: '#a08a76', p: [1.0, 0.5, -0.2] },
  ...[[-0.62, 0.7], [0.55, 0.42]].flatMap(([x, y]): Part[] => [{ g: lump(0.42), c: '#a08a76', s: [1.1, 0.5, 0.8], p: [x, y - 0.12, 0.42] }, { g: ball(0.42, 14), c: '#78b552', s: [1.1, 0.2, 0.8], p: [x, y + 0.03, 0.42] }]),
  { g: tube(0.03, 0.03, 0.7, 6), c: '#6b4a3a', p: [0.15, 2.3, -0.35] }, { g: box(0.4, 0.24, 0.03), c: '#ef7d22', p: [0.36, 2.5, -0.35] },
])
/** A pine on a rock of its own, green or snowy. */
const pine = (snow: boolean) => bake([
  { g: lump(0.75), c: snow ? '#a3b2c6' : '#8f7a68', s: [1.35, 0.8, 1], p: [0, -0.4, 0] }, { g: ball(0.7, 14), c: snow ? '#ffffff' : '#78b552', s: [1.25, 0.25, 0.95], p: [0, 0.08, 0] }, { g: tube(0.12, 0.16, 0.7, 8), c: '#6b4a3a', p: [0, 0.4, 0] },
  ...[0, 1, 2, 3].flatMap((i): Part[] => [{ g: cone(0.82 - i * 0.17, 0.95, 9), c: i % 2 ? '#3f8055' : '#37744d', p: [0, 1.05 + i * 0.52, 0] }, ...(snow ? [{ g: cone(0.56 - i * 0.12, 0.62, 9), c: '#ffffff', p: [0, 1.25 + i * 0.52, 0] } as Part] : [])]),
])
const pines = [pine(false), pine(true)]
const flat = (o: THREE.MeshBasicMaterialParameters) => { const m = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, ...o }); m.onBeforeCompile = bend; return m }
const print = (() => {
  const g = new THREE.Group(), m = flat({ color: '#fff4dc', opacity: 0.95 })
  for (const [x, y, r] of [[0, -0.04, 0.1], [-0.13, 0.09, 0.05], [-0.045, 0.15, 0.055], [0.045, 0.15, 0.055], [0.13, 0.09, 0.05]]) { const d = new THREE.Mesh(new THREE.CircleGeometry(r, 16), m); d.position.set(x, y, 0); d.renderOrder = 6; g.add(d) }
  return g
})()

const CHUNK = 8, CHUNKS = 5, EDGE = 3.05
/** A lumpy piece of cliff that joins on to itself. Its edges curve away. */
function cliff(wide: number, bumps: number) {
  const nx = 16, ny = 14, g = new THREE.PlaneGeometry(2, CHUNK, nx, ny), p = g.attributes.position, w = (Math.PI * 2) / CHUNK
  for (let i = 0; i <= ny; i++) for (let j = 0; j <= nx; j++) {
    const k = i * (nx + 1) + j, u = (j / nx) * 2 - 1, y = p.getY(k), row = i % ny, h = Math.sin(row * 12.9 + j * 78.2) * 0.5 + Math.sin(row * 4.1 - j * 9.7) * 0.5
    const side = wide + Math.sin(y * w + (u > 0 ? 1 : 4)) * 0.22 + Math.sin(y * w * 3 + u) * 0.16
    p.setX(k, u * side + (Math.abs(u) < 0.95 ? h * 0.08 : 0))
    p.setZ(k, -0.2 + (h * 0.5 + Math.sin(y * w * 2 + u * 3) * 0.4) * bumps - Math.max(0, Math.abs(u) - 0.72) ** 2 * 26)
  }
  g.computeVertexNormals()
  return g
}

export class ClimbStage extends Stage<ClimbRules> {
  private near: THREE.Mesh[] = []
  private far: THREE.Mesh[] = []
  private pines: { m: THREE.Mesh; y: number }[] = []
  private flags: THREE.Mesh[] = []
  private puffs: { m: THREE.Mesh; x: number; y: number; z: number; r: number }[] = []
  private mist: THREE.Mesh
  private stars: THREE.Points
  private y = 0
  private sag = 0
  private css2 = ''
  private high = 10

  constructor(o: StageOptions<ClimbRules>) {
    super(o, { ...SUNNY, near: 26, far: 70 })
    const front = cliff(EDGE, 0.42), back = cliff(8, 1.6)
    for (let i = 0; i < CHUNKS; i++) {
      const add = (g: THREE.BufferGeometry, z: number) => { const m = solid(g, curved({ color: '#fff', flatShading: true, side: THREE.DoubleSide })); m.position.z = z; this.scene.add(m); return m }
      this.near.push(add(front, 0))
      const m = add(back, -8); m.castShadow = false; this.far.push(m)
    }
    for (let i = 0; i < 10; i++) this.pines.push({ m: this.put(pines[0], (i % 2 ? 1 : -1) * (3.7 + (i % 3) * 0.45), -2.6, i, 0.85 + (i % 3) * 0.12), y: i * 3.4 })
    for (let i = 0; i < 2; i++) this.flags.push(this.put(flag, 2.35, 0.55))
    const white = curved({ color: '#ffffff', emissive: '#5d6b78' })
    for (let row = 0; row < 3; row++) for (let i = 0; i < 17; i++) {
      const r = 0.75 + ((i * 7 + row * 3) % 5) * 0.13, m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), white)
      this.puffs.push({ m, x: (i - 8) * 1.15 + row * 0.5, y: -0.55 - row * 0.85, z: 1.35 + (i % 3) * 0.3 + row * 0.5, r })
      this.scene.add(m)
    }
    this.mist = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), white)
    this.scene.add(this.mist)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 160 }, (_, i) => [Math.sin(i * 12.99) * 26, ((i * 7.31) % 44) - 18, -20]).flat(), 3))
    this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: '#fff6d8', size: 0.22, transparent: true, fog: false }))
    this.scene.add(this.stars)
  }

  protected frame(tall: boolean) {
    const { camera } = this
    camera.fov = 38
    camera.updateProjectionMatrix()
    // As much of the cliff as fits across a phone, or about 11 m of it up and down.
    const half = Math.tan((camera.fov * Math.PI) / 360)
    camera.position.z = Math.max(tall ? 0 : 5.4 / half, (EDGE + 0.12) / (half * camera.aspect))
    this.high = camera.position.z * half
    this.css2 = ''
    this.look()
  }

  private look() {
    const { camera } = this, z = camera.position.z, y = this.y + this.high * 0.24
    camera.position.set(0, y + z * 0.16, z)
    camera.lookAt(0, y, 0)
    camera.updateMatrixWorld()
  }

  /** Where on the cliff a touch lands. Down is positive, measured from his ledge. */
  override pick(sx: number, sy: number): Touch {
    const { camera } = this, e = camera.matrixWorld.elements, k = Math.tan((camera.fov * Math.PI) / 360), tx = sx * k * camera.aspect, ty = sy * k
    let d = camera.position.z, x = 0, y = 0
    for (let i = 0; i < 6; i++) {
      const cy = ty * d + 0.0016 * d * d
      x = camera.position.x + tx * d; y = camera.position.y + e[5] * cy - e[9] * d
      d += (camera.position.z + e[6] * cy - e[10] * d - 0.4) / e[10]
    }
    return { x, z: this.rules.on.y - y, sx, sy }
  }

  protected sync(dt: number) {
    const { rules: r } = this, { paws, bum } = r
    // The light changes over the last few metres of each stretch.
    const a = LOOK[land(this.y)], b = LOOK[land(this.y + 6)], k = a === b ? 0 : 1 - (STRETCH - (this.y % STRETCH)) / 6, mix = (u: THREE.Color, v: THREE.Color) => u.clone().lerp(v, k)
    const css = `linear-gradient(#${mix(a.sky, b.sky).getHexString()}, #${mix(a.low, b.low).getHexString()} 75%)`
    if (css !== this.css2) this.canvasSky((this.css2 = css))
    this.sun.color.copy(mix(a.sun, b.sun)); this.sun.intensity = a.glow + (b.glow - a.glow) * k
    ;(this.scene.fog as THREE.Fog).color.copy(mix(a.low, b.low))
    const night = (a === LOOK[3] ? 1 - k : 0) + (b === LOOK[3] ? k : 0)
    ;(this.stars.material as THREE.PointsMaterial).opacity = a === b ? +(a === LOOK[3]) : night
    this.stars.position.y = this.y

    this.y += ((bum.y + paws.y) / 2 - this.y) * (1 - Math.exp(-dt * 5))
    this.look()

    const first = Math.floor((this.y - 14) / CHUNK)
    for (const [list, tone] of [[this.near, 'rock'], [this.far, 'far']] as const) list.forEach((_, i) => {
      const n = first + i, m = list[((n % CHUNKS) + CHUNKS) % CHUNKS]
      m.position.y = n * CHUNK + CHUNK / 2
      ;(m.material as THREE.MeshLambertMaterial).color.copy(LOOK[land(m.position.y)][tone])
    })
    for (const p of this.pines) { while (p.y < this.y - 14) p.y += 34; while (p.y > this.y + 20) p.y -= 34; p.m.position.y = p.y; p.m.visible = land(p.y) % 2 === 0; p.m.geometry = pines[land(p.y) ? 1 : 0] }
    const top = Math.max(1, Math.round(this.y / STRETCH))
    this.flags.forEach((m, i) => { m.position.y = (top + i) * STRETCH - 0.4; m.rotation.y = Math.sin(this.clock * 3 + i) * 0.18 })

    this.climb(dt)
    this.each(r, r.ledges, (l) => this.shelf(l), (o, l) => {
      const shake = l.kind === 'loose' && l.held && !l.gone ? Math.min(1, l.held / 1.75) * 0.06 : 0, [, thing, mark] = o.children
      o.position.set(l.x + Math.sin(this.clock * 70) * shake, l.y, 0)
      o.visible = !l.gone
      if (l.kind === 'goat') {
        const cross = r.slip === 'goat' && Math.hypot(paws.x - l.x, paws.y - l.y) < 3 ? Math.max(0, 1 - r.at * 2.5) : 0
        thing.position.set(0, cross * 0.35, 0.22 + cross * 0.5); thing.rotation.set(cross * 0.7, Math.sin(this.clock * 1.7 + l.y) * 0.25, 0)
      } else { thing.visible = l.sausage; thing.rotation.y = this.clock * 2.4 }
      // Pawprints show what is near enough, until he gets the hang of it.
      mark.visible = r.high < 6 && r.phase === 'rest' && l.y > r.on.y + 0.3 && l.kind !== 'goat' && r.can(l)
      mark.scale.setScalar(1.15 + Math.sin(this.clock * 6) * 0.12)
    })
    this.each(r.hud, r.boulders, () => {
      const g = new THREE.Group(), lane = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 26, 1, 12), flat({ color: '#d8332a', depthWrite: false }))
      lane.renderOrder = 4
      g.add(solid(boulder), lane)
      return g
    }, (o, b: Boulder) => {
      const [rock, lane] = o.children as THREE.Mesh[]
      o.position.x = b.x
      rock.visible = b.wait <= 0
      rock.position.set(0, b.y, 0.75 + (b.hit ? 1.2 : 0)); rock.rotation.set(this.clock * 7, 0, this.clock * 4)
      lane.position.set(0, this.y + 4, 0.3)
      ;(lane.material as THREE.MeshBasicMaterial).opacity = b.hit || b.y < bum.y ? 0 : 0.17 + Math.sin(this.clock * 18) * 0.09
    })

    const sink = r.over ? r.ended * 1.6 : 0
    for (const p of this.puffs) p.m.position.set(p.x + Math.sin(this.clock * 0.5 + p.x) * 0.3, r.cloud + sink + p.y + Math.sin(this.clock * 1.3 + p.x * 2) * 0.12, p.z)
    this.mist.position.set(0, r.cloud + sink - 17, 2.6)
    this.sun.position.set(-6, this.y + 11, 15); this.sun.target.position.set(0, this.y, 0)
  }

  /** Bends him between his paws and his bum. What he doesn't need for the stretch goes into a wiggle. */
  private climb(dt: number) {
    const { rules: r, dog } = this, { paws, bum, phase } = r, apart = Math.hypot(paws.x - bum.x, paws.y - bum.y)
    // Standing on a ledge his chest is well above his feet. Stretched out, he hangs from his paws.
    const stand = Math.max(0, 1 - apart / 1.3), shake = r.strain && phase === 'reach' ? Math.sin(this.clock * 60) * 0.035 : 0
    const chest: Hold = { x: paws.x + shake, y: paws.y - 0.42 + stand * 1.5 }, rump: Hold = { x: bum.x, y: bum.y + 0.24 }
    const dx = rump.x - chest.x, dy = rump.y - chest.y, d = Math.hypot(dx, dy) || 1, len = Math.max(1.05 + r.sausages * 0.17, d), wave = Math.sqrt(Math.max(0, len * len - d * d)) / 4
    const slack = phase === 'slip' ? 1 : 0
    this.sag += (slack - this.sag) * (1 - Math.exp(-dt * 12))
    dog.group.position.set(chest.x, chest.y, 0.12)
    dog.group.rotation.set(Math.PI / 2, 0, 0)
    const at = (b: number) => {
      const u = b / len, off = Math.sin(Math.min(1, Math.max(0, u)) * Math.PI * 2) * wave, px = -dy / d, py = dx / d
      return { x: dx * u + px * off, y: 0, z: -(dy * u + py * off) }
    }
    const busy = phase === 'haul' ? 0.55 : phase === 'slip' ? 1 : 0
    this.pose({ len, at, phase: this.clock * (phase === 'slip' ? 34 : 24), run: busy, cling: r.over ? 0 : 1 - this.sag * 0.6, vy: phase === 'reach' ? 8 : phase === 'slip' ? -10 : 2, side: Math.sin(this.clock * 40) * this.sag * 2, pose: r.over ? 1 : 0 })
  }

  private shelf(l: Ledge) {
    const g = new THREE.Group(), base = solid(l.kind === 'loose' ? crumbly : slab[land(l.y)]), mark = print.clone()
    base.scale.x = l.half
    const thing = l.kind === 'goat' ? solid(goat) : snack('sausage')
    if (l.kind === 'goat') thing.scale.setScalar(0.85); else thing.position.set(0, 0.42, 0.4)
    mark.position.set(0, 0.42, 0.9)
    g.add(base, thing, mark)
    return g
  }
}
