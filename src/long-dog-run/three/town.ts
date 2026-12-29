import * as THREE from 'three'
import { LANE } from '../layout'
import { bake, ball, box, cone, tube, type Part } from './toon'

// Everything that lines the street. Lists of three hold one version per theme: autumn, dusk, snow.

const LIGHTS = ['#ff5d52', '#ffc845', '#56d68c', '#5fb0ff']

const trunk: Part[] = [
  { g: tube(0.14, 0.27, 2.6, 10), c: '#6d4a38', p: [0, 1.2, 0] },
  { g: tube(0.06, 0.1, 1.1, 7), c: '#6d4a38', p: [0.3, 2.1, 0], r: [0, 0, -0.7] },
  { g: ball(0.34, 10), c: '#5d3e2f', s: [1.2, 0.35, 1.2] },
]
// Tree crowns: a cluster of puffs, a little lumpy so they do not look like balloons.
const crown = (seed: number, tone: string) => {
  const parts: Part[] = [...trunk]
  const tint = ['#ffffff', '#f0e6dc', '#fff6e2'].map((c) => '#' + new THREE.Color(c).multiply(new THREE.Color(tone)).getHexString())
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4 + seed, up = i / 7, r = 0.95 - up * 0.28
    const g = new THREE.SphereGeometry(r, 18, 13), p = g.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3()
    for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); v.multiplyScalar(1 + Math.sin(v.x * 7 + seed) * Math.sin(v.y * 8) * Math.sin(v.z * 7) * 0.07); p.setXYZ(k, v.x, v.y, v.z) }
    g.computeVertexNormals()
    parts.push({ g, c: tint[i % 3], p: [Math.sin(a) * (0.95 - up * 0.7), 2.5 + up * 1.75, Math.cos(a) * (0.95 - up * 0.7)] })
  }
  return bake(parts)
}

/** A snowy pine, some with lights on. */
const pine = (seed: number) => {
  const parts: Part[] = [{ g: tube(0.17, 0.24, 1, 8), c: '#5b4040', p: [0, 0.4, 0] }, { g: ball(1, 12), c: '#f4f7ff', s: [1.1, 0.16, 1.1] }]
  for (let i = 0; i < 5; i++) {
    const r = 1.62 - i * 0.29, y = 1.2 + i * 0.82, h = 1.35 - i * 0.05
    parts.push({ g: skirt(r, h, seed + i), c: i % 2 ? '#2f6f62' : '#286358', p: [0, y, 0] }, { g: skirt(r * 0.9, h * 0.8, seed + i), c: '#f6f9ff', p: [0, y + h * 0.17, 0] })
    if (seed % 2 === 0) for (let j = 0; j < 7 - i; j++) {
      const a = j * (6.28 / (7 - i)) + i
      parts.push({ g: ball(0.085, 6), c: LIGHTS[(i + j) % 4], k: 2, p: [Math.sin(a) * r * 0.93, y - h * 0.42, Math.cos(a) * r * 0.93] })
    }
  }
  if (seed % 2 === 0) parts.push({ g: new THREE.OctahedronGeometry(0.22), c: '#ffd257', k: 1.7, p: [0, 5.45, 0] })
  return bake(parts)
}
/** A cone with a drooping, wavy hem. */
function skirt(r: number, h: number, seed: number) {
  const g = new THREE.ConeGeometry(r, h, 22, 3), p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z) / r, a = Math.atan2(x, z)
    p.setY(i, p.getY(i) - Math.cos(a * 7 + seed) * 0.1 * d * d)
  }
  g.computeVertexNormals()
  return g
}

export const trees = [0, 1, 2].map((v) => [
  crown(v * 1.6, ['#e8963c', '#d8602f', '#f0bd48'][v]), crown(v * 1.6, ['#c9512f', '#8d3a4c', '#e08a35'][v]), pine(v),
])

const pumpkin = (x: number, y: number, z: number, r: number, face = 0): Part[] => [
  ...[-1, 0, 1].map((i): Part => ({ g: ball(r, 12), c: i ? '#e27a26' : '#f08c33', s: [0.72, 0.82, 1], p: [x + (face ? 0 : i * r * 0.3), y, z + (face ? i * r * 0.3 : 0)] })),
  { g: tube(r * 0.1, r * 0.16, r * 0.45, 6), c: '#5b6b35', p: [x, y + r * 0.95, z] },
]

/** What sits on the doorstep. */
function step(theme: number, W: number): Part[] {
  if (theme === 2) return [
    { g: new THREE.TorusGeometry(0.3, 0.1, 8, 20), c: '#2f7a55', r: [0, Math.PI / 2, 0], p: [W + 0.16, 1.42, 0] }, { g: ball(0.1, 8), c: '#d23b34', s: [0.7, 0.8, 1.6], p: [W + 0.24, 1.15, 0] },
    { g: cone(0.36, 0.95, 12), c: '#2f6f62', p: [W + 0.72, 0.75, 0.72] }, { g: cone(0.24, 0.5, 12), c: '#f6f9ff', p: [W + 0.72, 1.06, 0.72] },
    { g: box(0.36, 0.3, 0.36), c: '#cf3b2e', p: [W + 0.8, 0.37, -0.66] }, { g: box(0.38, 0.32, 0.08), c: '#ffe08a', p: [W + 0.8, 0.37, -0.66] },
    { g: box(1.2, 0.1, 2), c: '#ffffff', p: [W + 0.45, 2.48, 0], r: [0, 0, -0.16] },
  ]
  const p = [...pumpkin(W + 0.75, 0.4, 0.68, 0.21, 1), ...pumpkin(W + 0.86, 0.34, 0.3, 0.14, 1)]
  if (theme === 1) for (const z of [0.59, 0.77]) p.push({ g: ball(0.045, 6), c: '#ffd34d', k: 2, p: [W + 0.95, 0.44, z] })
  return p
}

const roof = (theme: number): Part[] => {
  const tiles = [['#8a4a3a', '#7d4133'], ['#6d3d4a', '#613542'], ['#ffffff', '#eaf0ff']][theme]
  const w = 3.65, h = 2.5, L = 7.5, slope = Math.atan2(h, w), run = Math.hypot(w, h)
  const parts: Part[] = []
  const gable = new THREE.Shape([new THREE.Vector2(-3, 0), new THREE.Vector2(3, 0), new THREE.Vector2(0, h * 0.86)])
  parts.push({ g: new THREE.ExtrudeGeometry(gable, { depth: 6.5, bevelEnabled: false }), c: '#e8dcca', p: [0, 4.9, -3.25] })
  for (const x of [-1, 1]) for (let i = 0; i < 6; i++) {
    // Overlapping rows of tiles.
    const k = (i + 0.5) / 6
    parts.push({ g: box(run / 6 + 0.12, 0.14, L), c: tiles[i % 2], p: [x * w * k, 4.9 + h * (1 - k) + 0.02, 0], r: [0, 0, -x * (slope - 0.07)] })
  }
  parts.push({ g: box(0.3, 0.2, L + 0.1), c: tiles[1], p: [0, 4.95 + h, 0] })
  if (theme === 2) for (const x of [-1, 1]) {
    // Thick snow along the eaves, with coloured lights underneath.
    parts.push({ g: ball(0.26, 10), c: '#ffffff', s: [1, 0.8, 14.4], p: [x * 3.55, 5.02, 0] })
    for (let i = 0; i < 15; i++) parts.push({ g: ball(0.085, 6), c: LIGHTS[i % 4], k: 2, p: [x * 3.62, 4.7 - (i % 2) * 0.09, -3.5 + i * 0.5] })
  }
  return parts
}

function house(theme: number, wall: string, trim: string, door: string, shutter: string) {
  const lit = [1, 1.7, 1.9][theme]
  const W = 3.02
  const parts: Part[] = [
    { g: box(6, 4.9, 6.6), c: wall, p: [0, 2.45, 0] },
    { g: box(6.16, 0.35, 6.76), c: '#8d7a6c', p: [0, 0.18, 0] },
    { g: box(6.2, 0.14, 6.8), c: trim, p: [0, 2.62, 0] }, { g: box(6.24, 0.2, 6.84), c: trim, p: [0, 4.86, 0] },
    { g: box(0.85, 2.2, 0.85), c: '#9b5a45', p: [-0.6, 6.7, 1.7] }, { g: box(1.02, 0.18, 1.02), c: '#7e4737', p: [-0.6, 7.8, 1.7] },
    // Door, step and porch.
    { g: box(0.14, 2.05, 1.2), c: trim, p: [W, 1.2, 0] }, { g: box(0.16, 1.85, 0.95), c: door, p: [W + 0.03, 1.12, 0] },
    { g: ball(0.06, 8), c: '#f3c035', p: [W + 0.14, 1.1, 0.34] }, { g: box(0.18, 0.4, 0.6), c: '#ffe9ae', k: lit, p: [W + 0.04, 1.72, 0] },
    { g: box(1.1, 0.22, 1.8), c: '#cfc0ab', p: [W + 0.5, 0.11, 0] },
    { g: box(1, 0.12, 1.9), c: trim, p: [W + 0.42, 2.38, 0], r: [0, 0, -0.16] },
    ...step(theme, W),
    ...roof(theme),
  ]
  for (const [y, z] of [[1.55, 2.15], [1.55, -2.15], [3.75, 2.15], [3.75, 0], [3.75, -2.15]]) {
    parts.push(
      { g: box(0.12, 1.35, 1.12), c: trim, p: [W, y, z] }, { g: box(0.13, 1.15, 0.92), c: '#ffd88a', k: lit, p: [W + 0.02, y, z] },
      { g: box(0.16, 1.15, 0.06), c: trim, p: [W + 0.02, y, z] }, { g: box(0.16, 0.06, 0.92), c: trim, p: [W + 0.02, y, z] },
      { g: box(0.26, 0.1, 1.26), c: trim, p: [W + 0.08, y - 0.7, z] },
      { g: box(0.08, 1.3, 0.36), c: shutter, p: [W + 0.02, y, z - 0.76] }, { g: box(0.08, 1.3, 0.36), c: shutter, p: [W + 0.02, y, z + 0.76] },
    )
    // The end walls get a pair each, since runners see those first.
    if (z) for (const end of [-1, 1]) {
      const x = z > 0 ? 1.6 : -1.3, face = end * 3.31
      parts.push({ g: box(1.12, 1.35, 0.12), c: trim, p: [x, y, face] }, { g: box(0.92, 1.15, 0.14), c: '#ffd88a', k: lit, p: [x, y, face + end * 0.02] }, { g: box(0.06, 1.15, 0.16), c: trim, p: [x, y, face + end * 0.02] }, { g: box(0.92, 0.06, 0.16), c: trim, p: [x, y, face + end * 0.02] }, { g: box(1.26, 0.1, 0.24), c: theme === 2 ? '#ffffff' : trim, p: [x, y - 0.7, face + end * 0.06] })
    }
    if (y < 2) for (let i = 0; i < 5; i++) parts.push({ g: ball(0.13, 8), c: [['#d9593d', '#efb24a', '#6f9a4a'], ['#e5822c', '#6b4a78', '#c9592c'], ['#ffffff', '#cf3b2e', '#f4f6ff']][theme][i % 3], p: [W + 0.18, y - 0.58, z - 0.45 + i * 0.22] })
  }
  return bake(parts)
}

export const houses = ([
  ['#f0dcb8', '#fffaf0', '#1c94a6', '#3f7f86'], ['#cf7d5b', '#fff4e2', '#4b2d22', '#6d3b2c'],
  ['#a9c1a6', '#fffaf0', '#a63d2a', '#5c7f62'], ['#e3b566', '#fffaf0', '#35608c', '#9a6a2f'],
] as const).map((h) => [0, 1, 2].map((theme) => house(theme, h[0], h[1], h[2], h[3])))

export const fences = [0, 1, 2].map((theme) => {
  const white = theme === 1 ? '#efe0d8' : '#fffaf0'
  const parts: Part[] = [{ g: box(0.07, 0.11, 8), c: '#f4ead6', p: [0, 0.68, 0] }, { g: box(0.07, 0.11, 8), c: '#f4ead6', p: [0, 0.3, 0] }]
  for (let i = 0; i < 16; i++) {
    const z = -3.75 + i * 0.5
    parts.push({ g: box(0.08, 0.82, 0.27), c: white, p: [0, 0.42, z] }, { g: tube(0.135, 0.135, 0.08, 12), c: white, p: [0, 0.83, z], r: [0, 0, Math.PI / 2] })
    if (theme === 2) parts.push({ g: ball(0.15, 8), c: '#ffffff', s: [0.75, 0.6, 1], p: [0, 0.97, z] })
    if (theme) parts.push({ g: ball(0.07, 6), c: theme === 2 ? LIGHTS[i % 4] : '#ffbe55', k: 2, p: [0, 0.8 - Math.abs((i % 8) - 4) * -0.035, z + 0.25] })
  }
  return bake(parts)
})
const bush = (a: string, b: string, snow: boolean) => bake(Array.from({ length: 7 }, (_, i): Part[] => {
  const s: [number, number, number] = [0.85, 0.95 + (i % 3) * 0.08, 1.1], z = -3.4 + i * 1.12
  const parts: Part[] = [{ g: new THREE.IcosahedronGeometry(0.62, 2), c: i % 2 ? a : b, s, p: [0, 0.42, z] }]
  if (snow) parts.push({ g: new THREE.IcosahedronGeometry(0.6, 2), c: '#f8faff', s: [0.86, 0.72, 1.12], p: [0, 0.62, z] })
  return parts
}).flat())
export const hedges = [bush('#5f9a4c', '#6ba656', false), bush('#4a7450', '#53805a', false), bush('#3c7465', '#457f6e', true)]
const lampFor = (theme: number) => bake([
  { g: tube(0.13, 0.17, 0.35, 10), c: '#2f4048', p: [0, 0.17, 0] }, { g: tube(0.05, 0.07, 3.3, 10), c: '#2f4048', p: [0, 1.8, 0] },
  { g: tube(0.22, 0.14, 0.5, 6), c: '#ffe29a', k: [1.05, 2, 2.1][theme], p: [0, 3.7, 0] }, { g: cone(0.32, 0.28, 6), c: '#2f4048', p: [0, 4.08, 0] }, { g: ball(0.06, 8), c: '#2f4048', p: [0, 4.26, 0] },
  ...(theme === 2 ? [
    { g: ball(0.31, 10), c: '#ffffff', s: [1, 0.45, 1], p: [0, 4.16, 0] }, { g: new THREE.TorusGeometry(0.24, 0.08, 8, 18), c: '#2f7a55', p: [0, 2.7, 0.08] }, { g: ball(0.1, 8), c: '#d23b34', s: [1.5, 0.8, 0.8], p: [0, 2.48, 0.14] },
  ] satisfies Part[] : []),
  { g: box(0.6, 0.04, 0.04), c: '#2f4048', p: [0, 3.1, 0] },
])
export const lamps = [0, 1, 2].map(lampFor)
const leafPile = (() => {
  const cols = ['#d9742c', '#c4512c', '#e6a53c', '#b8452a', '#efbb55'], parts: Part[] = [{ g: ball(0.75, 12), c: '#c9602b', s: [1, 0.32, 1.25] }]
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4, r = Math.sqrt(i / 46) * 1.15
    parts.push({ g: new THREE.CircleGeometry(0.12, 5), c: cols[i % 5], r: [-1.2 + Math.sin(i) * 0.5, a, 0], p: [Math.sin(a) * r, Math.max(0.03, 0.27 * (1 - r * r * 0.8)), Math.cos(a) * r * 1.2] })
  }
  return bake(parts)
})()

/** Heaps on the verge: leaves, then lanterns, then a snowman with presents. */
export const heaps = [
  leafPile,
  bake([
    ...pumpkin(0, 0.42, 0, 0.5), ...pumpkin(0.75, 0.28, 0.35, 0.33), ...pumpkin(-0.62, 0.24, 0.4, 0.27),
    ...[-0.16, 0.16].map((x): Part => ({ g: cone(0.1, 0.17, 3), c: '#ffd34d', k: 2, p: [x, 0.52, 0.49] })), { g: box(0.34, 0.08, 0.06), c: '#ffd34d', k: 2, p: [0, 0.3, 0.49] },
  ]),
  bake([
    ...snowman(0, 0, 1.25), ...gift(0.95, 0.3, 0.55, '#cf3b2e', '#ffe08a'), ...gift(-0.9, 0.2, 0.42, '#2f8f7c', '#ffffff'),
    { g: ball(1, 14), c: '#ffffff', s: [1.5, 0.14, 1.2] },
  ]),
]

export function gift(x: number, z: number, s: number, paper: string, bow: string): Part[] {
  return [
    { g: box(s, s, s), c: paper, p: [x, s / 2, z] }, { g: box(s * 1.03, s * 1.02, s * 0.18), c: bow, p: [x, s / 2, z] }, { g: box(s * 0.18, s * 1.02, s * 1.03), c: bow, p: [x, s / 2, z] },
    ...[-1, 1].map((k): Part => ({ g: ball(s * 0.17, 8), c: bow, s: [1.3, 0.7, 0.8], r: [0, 0, k * 0.5], p: [x + k * s * 0.18, s * 1.08, z] })),
  ]
}

/** Faces +z, towards whoever is running at him. */
export function snowman(x: number, z: number, k: number): Part[] {
  const at = (dx: number, y: number, dz: number): [number, number, number] => [x + dx * k, y * k, z + dz * k]
  return [
    { g: ball(0.34 * k, 16), c: '#ffffff', s: [1, 0.9, 1], p: at(0, 0.28, 0) }, { g: ball(0.23 * k, 16), c: '#ffffff', p: at(0, 0.7, 0) },
    { g: new THREE.TorusGeometry(0.17 * k, 0.055 * k, 8, 18), c: '#d23b34', r: [Math.PI / 2, 0, 0], p: at(0, 0.54, 0) }, { g: box(0.09 * k, 0.24 * k, 0.05 * k), c: '#d23b34', r: [0.25, 0, 0.12], p: at(0.1, 0.42, 0.27) },
    { g: tube(0.25 * k, 0.25 * k, 0.03 * k), c: '#2b2a3d', p: at(0, 0.87, 0) }, { g: tube(0.17 * k, 0.16 * k, 0.24 * k), c: '#2b2a3d', p: at(0, 0.98, 0) }, { g: tube(0.172 * k, 0.168 * k, 0.05 * k), c: '#d23b34', p: at(0, 0.9, 0) },
    { g: cone(0.04 * k, 0.22 * k, 8), c: '#ef8432', r: [Math.PI / 2, 0, 0], p: at(0, 0.69, 0.3) },
    ...[-0.08, 0.08].map((dx): Part => ({ g: ball(0.032 * k, 8), c: '#2b2a3d', p: at(dx, 0.76, 0.2) })), ...[0.2, 0.36].map((y): Part => ({ g: ball(0.034 * k, 8), c: '#2b2a3d', p: at(0, y, 0.33) })),
    ...[-1, 1].map((d): Part => ({ g: tube(0.018 * k, 0.022 * k, 0.4 * k, 6), c: '#6d4a38', r: [0, 0, d * -0.95], p: at(d * 0.42, 0.55, 0) })),
  ]
}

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
  for (const [px, py, a] of [[205, 300, 0.2], [260, 420, -0.1], [760, 760, 0.15], [815, 880, -0.12]]) paw(x, px, py, a)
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

/** The same road under packed snow, with sledge tracks. */
function snowTexture() {
  const c = document.createElement('canvas'), x = c.getContext('2d')!, N = 1024
  c.width = c.height = N
  x.fillStyle = '#dfe4f8'
  x.fillRect(0, 0, N, N)
  for (let lane = 0; lane < 3; lane++) {
    const mid = ((lane + 0.5) * N) / 3, g = x.createLinearGradient(mid - N / 6, 0, mid + N / 6, 0)
    for (const [at, col] of [[0, '#b3bbe0'], [0.08, '#d9dff6'], [0.5, '#eef1fe'], [0.92, '#d9dff6'], [1, '#b3bbe0']] as const) g.addColorStop(at, col)
    x.fillStyle = g
    x.fillRect((lane * N) / 3, 0, N / 3 + 1, N)
    for (const s of [-1, 1]) { x.fillStyle = 'rgba(160,170,215,.28)'; x.fillRect(mid + s * 78 - 9, 0, 18, N); x.fillStyle = 'rgba(255,255,255,.6)'; x.fillRect(mid + s * 78 + 9, 0, 5, N) }
  }
  x.fillStyle = 'rgba(140,150,200,.34)'
  for (const [px, py, a] of [[505, 200, 0.12], [550, 330, -0.1], [500, 460, 0.1], [170, 720, 0.1], [210, 850, -0.1]]) paw(x, px, py, a)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
function paw(x: CanvasRenderingContext2D, px: number, py: number, a: number) {
  x.save(); x.translate(px, py); x.rotate(a)
  x.beginPath(); x.ellipse(0, 0, 17, 14, 0, 0, 7); x.fill()
  for (const [dx, dy] of [[-19, -15], [-7, -25], [8, -25], [20, -14]]) { x.beginPath(); x.ellipse(dx, dy, 6, 8, dx * 0.02, 0, 7); x.fill() }
  x.restore()
}
export const pathMap = pathTexture()
export const snowMap = snowTexture()

const kerb = bake([-1, 1].flatMap((x) => Array.from({ length: 8 }, (_, i): Part => ({ g: box(0.32, 0.2, 0.94), c: i % 2 ? '#efe4d2' : '#e4d6c0', p: [x * (LANE * 1.5 + 0.17), 0, -3.5 + i] }))))
/** Ploughed snow along both edges. */
const bank = bake([-1, 1].flatMap((x) => Array.from({ length: 9 }, (_, i): Part => ({ g: ball(0.5, 10), c: '#ffffff', s: [0.75 + (i % 3) * 0.12, 0.36 + ((i * 5) % 4) * 0.06, 1.15], p: [x * (LANE * 1.5 + 0.34), -0.02, -4 + i] }))))
export const kerbs = [kerb, kerb, bank]
