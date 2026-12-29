import * as THREE from 'three'
import { ball, bake, bend } from './toon'

/** The three stretches of a run, in order: golden autumn, spooky dusk, Christmas. */
export const AUTUMN = 0, DUSK = 1, SNOW = 2

const LOOKS = [
  { top: '#6fbfd8', mid: '#bfe3dc', low: '#ffe3b0', fog: '#fbe0b4', far: '#dcae72', orb: '#fff6d8', sun: '#ffe2a6', shade: '#fff0dc', bounce: '#a98a80', sunny: 2.9, soft: 1.45, glow: 0 },
  { top: '#35316f', mid: '#a4578a', low: '#ffa066', fog: '#ee8f6c', far: '#94507a', orb: '#ffe1ab', sun: '#ffb078', shade: '#d3a9e6', bounce: '#80608a', sunny: 2.5, soft: 1.5, glow: 0.85 },
  { top: '#2b3b82', mid: '#8c86c8', low: '#ffc3a4', fog: '#e6b4bf', far: '#8486bd', orb: '#fff3dc', sun: '#ffd2ae', shade: '#b4c0ff', bounce: '#8f8cc8', sunny: 1.9, soft: 1.75, glow: 1 },
].map((l) => ({ ...l, colors: Object.fromEntries((['top', 'mid', 'low', 'fog', 'far', 'orb', 'sun', 'shade', 'bounce'] as const).map((k) => [k, new THREE.Color(l[k])])) as Record<'top' | 'mid' | 'low' | 'fog' | 'far' | 'orb' | 'sun' | 'shade' | 'bounce', THREE.Color> }))

/** A soft round glow, for lamps, treats and the sun. */
export const softDot = (() => {
  const c = document.createElement('canvas'), x = c.getContext('2d')!
  c.width = c.height = 128
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [at, a] of [[0, 1], [0.2, 0.62], [0.45, 0.26], [0.72, 0.07], [1, 0]]) g.addColorStop(at, `rgba(255,255,255,${a})`)
  x.fillStyle = g
  x.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
})()

export function glowSprite(color: string) {
  const m = new THREE.SpriteMaterial({ map: softDot, color, transparent: true, depthWrite: false, fog: false })
  return bentSprite(m)
}
export function bentSprite(m: THREE.SpriteMaterial) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('gl_Position = projectionMatrix * mvPosition;', 'mvPosition.y -= 0.0016 * mvPosition.z * mvPosition.z;\n\tgl_Position = projectionMatrix * mvPosition;')
  }
  return m
}

/** Lamp light. Fades up as evening comes. */
export const lampGlow = glowSprite('#ffcf7a')
export const lampPool = new THREE.MeshBasicMaterial({ map: softDot, color: '#ffbf66', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
lampPool.onBeforeCompile = bend

/** A ring of far-off woods. Drawn first, so everything else sits in front of it. */
function woods() {
  const pos: number[] = [], col: number[] = []
  const tri = (R: number, a: number, w: number, y: number, h: number, k: number) => {
    for (const [da, yy] of [[-w, y], [w, y], [0, y + h]]) { pos.push(Math.sin(a + da) * R, yy, Math.cos(a + da) * R); col.push(k, k, k) }
  }
  for (const [R, n, tall, k] of [[86, 210, 9, 1.12], [78, 190, 6.5, 0.94]]) {
    for (let i = 0; i < 90; i++) for (const s of [0, 1]) tri(R, ((i + s * 0.5) / 90) * Math.PI * 2, 0.075, s ? tall * 0.45 : -6, s ? -tall * 0.45 - 6 : tall * 1.3, k)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, h = tall * (0.75 + 0.3 * Math.sin(i * 2.7) + 0.22 * Math.sin(i * 0.61))
      for (let j = 0; j < 3; j++) tri(R, a, 0.026 - j * 0.006, h * (0.25 + j * 0.24), h * 0.42, k)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  return g
}

const flake = (() => {
  const c = document.createElement('canvas'), x = c.getContext('2d')!
  c.width = c.height = 32
  x.fillStyle = '#fff'
  x.beginPath(); x.ellipse(16, 16, 14, 9, 0.6, 0, 7); x.fill()
  return new THREE.CanvasTexture(c)
})()

/** Light, sky, far woods and weather. */
export class Sky {
  css = ''
  sun = new THREE.DirectionalLight('#fff', 2.4)
  private fill = new THREE.HemisphereLight('#fff', '#fff', 1.7)
  private fog = new THREE.Fog('#fff', 24, 88)
  private far: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  private orbs = new THREE.Group()
  private disc = new THREE.SpriteMaterial({ map: roundDot(), fog: false, depthWrite: false })
  private halo = new THREE.SpriteMaterial({ map: softDot, fog: false, depthWrite: false, opacity: 0.6 })
  private clouds = new THREE.Group()
  private cloud = new THREE.MeshBasicMaterial({ fog: false, transparent: true })
  private drift: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>

  constructor(scene: THREE.Scene, reach = 11) {
    scene.fog = this.fog
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    Object.assign(this.sun.shadow.camera, { left: -reach, right: reach, top: 20, bottom: -14, near: 1, far: 45 })
    this.sun.shadow.bias = -0.002
    this.sun.shadow.normalBias = 0.03
    this.sun.shadow.radius = 5

    this.far = new THREE.Mesh(woods(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthTest: false, depthWrite: false, side: THREE.DoubleSide }))
    this.far.material.onBeforeCompile = bend
    this.far.renderOrder = -2
    this.far.frustumCulled = false
    for (const z of [-1, 1]) for (const [m, size] of [[this.halo, 62], [this.disc, 9]] as const) {
      const s = new THREE.Sprite(m)
      s.position.set(z * 19, 3, z * 128)
      s.scale.setScalar(size)
      this.orbs.add(s)
    }
    const puff = bake([{ g: ball(3, 10), c: '#fff' }, { g: ball(2.2, 10), c: '#fff', p: [3, -0.4, 0] }, { g: ball(2, 10), c: '#fff', p: [-3, -0.5, 0] }])
    for (const z of [-1, 1]) for (const [x, y] of [[-42, 23], [-13, 31], [27, 27], [52, 33]]) {
      const c = new THREE.Mesh(puff, this.cloud)
      c.position.set(x, y, z * 100); c.scale.y = 0.5
      this.clouds.add(c)
    }
    const n = 190, pts = new Float32Array(n * 3), g = new THREE.BufferGeometry()
    for (let i = 0; i < n; i++) pts.set([Math.random() * 30 - 15, Math.random() * 11, Math.random() * 50 - 44], i * 3)
    g.setAttribute('position', new THREE.BufferAttribute(pts, 3))
    this.drift = new THREE.Points(g, new THREE.PointsMaterial({ map: flake, transparent: true, depthWrite: false }))
    this.drift.frustumCulled = false
    scene.add(this.fill, this.sun, this.sun.target, this.far, this.orbs, this.clouds, this.drift)
  }

  /** horizon is how far down the screen the sky ends, in percent. stage runs 0..3 and wraps. The light changes over the last quarter of each stretch. */
  update(stage: number, dt: number, camera: THREE.Camera, wind: number, horizon: number) {
    const i = Math.floor(stage) % 3, k = Math.min(1, Math.max(0, ((stage % 1) - 0.72) / 0.28))
    const a = LOOKS[i], b = LOOKS[(i + 1) % 3], num = (n: 'sunny' | 'soft' | 'glow') => a[n] + (b[n] - a[n]) * k
    const set = (to: THREE.Color, key: keyof typeof a.colors) => to.lerpColors(a.colors[key], b.colors[key], k)
    set(this.fog.color, 'fog'); set(this.sun.color, 'sun'); set(this.fill.color, 'shade'); set(this.fill.groundColor, 'bounce')
    set(this.far.material.color, 'far'); set(this.disc.color, 'orb'); set(this.halo.color, 'orb'); set(this.cloud.color, 'orb')
    this.sun.intensity = num('sunny')
    this.fill.intensity = num('soft')
    const glow = num('glow')
    lampGlow.opacity = glow * 0.95
    lampPool.opacity = glow * 0.42
    this.cloud.opacity = 0.75 - glow * 0.5
    const c = new THREE.Color(), css = (key: 'top' | 'mid' | 'low') => set(c, key).getStyle()
    this.css = `linear-gradient(${css('top')}, ${css('mid')} ${(horizon * 0.55).toFixed(1)}%, ${css('low')} ${horizon.toFixed(1)}%)`

    this.far.position.set(camera.position.x, 0, camera.position.z)
    this.orbs.position.copy(camera.position)
    this.clouds.position.set(camera.position.x, 0, camera.position.z)

    const snow = i === SNOW ? k < 0.5 : i === DUSK && k > 0.5, m = this.drift.material
    m.color.set(snow ? '#ffffff' : i === AUTUMN && k < 0.5 ? '#e08a3c' : '#c85a34')
    m.size = snow ? 0.12 : 0.2
    this.drift.geometry.setDrawRange(0, snow ? 190 : 36)
    this.drift.position.set(camera.position.x * 0.9, 0, 0)
    const p = this.drift.geometry.attributes.position
    for (let j = 0; j < p.count; j++) {
      let y = p.getY(j) - dt * (0.9 + (j % 5) * 0.25), z = p.getZ(j) + dt * wind
      if (y < 0) y += 11
      if (z > 6) z -= 50
      p.setXYZ(j, p.getX(j) + Math.sin(y * 2 + j) * dt * 0.6, y, z)
    }
    p.needsUpdate = true
  }

  dispose() { this.drift.geometry.dispose(); this.sun.shadow.map?.dispose() }
}

function roundDot() {
  const c = document.createElement('canvas'), x = c.getContext('2d')!
  c.width = c.height = 128
  x.fillStyle = '#fff'
  x.beginPath(); x.arc(64, 64, 61, 0, 7); x.fill()
  return new THREE.CanvasTexture(c)
}
