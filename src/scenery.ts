type Ctx = CanvasRenderingContext2D
type RGB = [number, number, number]

const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB
const KEYS = ['skyTop', 'skyLow', 'orb', 'hill', 'hill2', 'leafA', 'leafB', 'leafC', 'trunk', 'fence', 'grass', 'grassTop', 'soil'] as const
type Key = (typeof KEYS)[number]
const make = (...v: string[]) => Object.fromEntries(KEYS.map((k, i) => [k, hex(v[i])])) as Record<Key, RGB>

const STAGES = [
  // Autumn afternoon, dusk, snowy Christmas night.
  make('#8ecbd2', '#f8e6bd', '#fff6d8', '#9dbb8a', '#7aa370', '#e0913c', '#c95f37', '#e9b84c', '#6b4a3a', '#f4ead6', '#5f9a4c', '#83b95a', '#7a5039'),
  make('#4b4a86', '#f7a072', '#ffd9a0', '#9b6b7d', '#6f5570', '#d0683f', '#a4443f', '#e39a45', '#4e3440', '#d9b5a4', '#4d7a4c', '#7b9b50', '#5c3b38'),
  make('#101a3d', '#38507f', '#f6f3dd', '#5d759c', '#43597f', '#cfdcec', '#a9bdd6', '#e8eff7', '#2e2b40', '#7d8db0', '#c3d3e6', '#f1f6fb', '#3d3447'),
]

export interface Look { css: Record<Key, string>; winter: number }

/** stage runs 0..3 and wraps, so night turns back into autumn. */
export function lookAt(stage: number): Look {
  const i = Math.floor(stage) % 3
  const k = Math.min(1, Math.max(0, ((stage % 1) - 0.75) * 4))
  const a = STAGES[i], b = STAGES[(i + 1) % 3]
  const css = {} as Record<Key, string>
  for (const key of KEYS) css[key] = `rgb(${a[key].map((v, n) => Math.round(v + (b[key][n] - v) * k)).join(',')})`
  return { css, winter: i === 2 ? 1 - k : i === 1 ? k : 0 }
}

export const rnd = (n: number) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return s - Math.floor(s)
}

export function drawBackdrop(c: Ctx, W: number, H: number, gy: number, cam: number, look: Look, t: number) {
  const p = look.css
  const sky = c.createLinearGradient(0, Math.min(0, gy - 700), 0, gy)
  sky.addColorStop(0, p.skyTop)
  sky.addColorStop(1, p.skyLow)
  c.fillStyle = sky
  c.fillRect(0, 0, W, gy + 2)

  if (look.winter > 0) {
    c.fillStyle = `rgba(255,255,255,${look.winter * 0.8})`
    for (let i = 0; i < 60; i++) c.fillRect(rnd(i) * W, rnd(i + 90) * gy * 0.7, 2.2, 2.2)
  }
  c.fillStyle = p.orb
  c.beginPath(); c.arc(W * 0.78, gy - 330, 44, 0, 7); c.fill()

  if (look.winter < 1) {
    c.fillStyle = `rgba(255,255,255,${0.55 * (1 - look.winter)})`
    for (let i = 0; i < 5; i++) {
      const span = W + 300
      const x = ((((rnd(i + 5) * span - cam * 0.06 - t * 5) % span) + span) % span) - 150
      const y = gy - 300 - rnd(i + 20) * 170
      c.beginPath()
      c.ellipse(x, y, 60, 15, 0, 0, 7); c.ellipse(x - 14, y - 12, 26, 18, 0, 0, 7); c.ellipse(x + 18, y - 8, 22, 14, 0, 0, 7)
      c.fill()
    }
  }

  const hills = (par: number, base: number, amp: number, color: string) => {
    c.fillStyle = color
    c.beginPath(); c.moveTo(0, gy + 2)
    for (let x = 0; x <= W + 20; x += 20) {
      const w = x + cam * par
      c.lineTo(x, gy - base - Math.sin(w * 0.0042) * amp - Math.sin(w * 0.0097 + 2) * amp * 0.4)
    }
    c.lineTo(W + 20, gy + 2)
    c.fill()
  }
  hills(0.1, 150, 38, p.hill)
  hills(0.2, 95, 26, p.hill2)

  const leaves = [p.leafA, p.leafB, p.leafC]
  const off = cam * 0.42
  for (let i = Math.floor((off - 120) / 165); i <= (off + W + 120) / 165; i++) {
    const x = i * 165 + rnd(i) * 80 - off
    const h = 115 + rnd(i + 0.5) * 90
    c.fillStyle = p.trunk
    c.fillRect(x - 7, gy - h, 14, h)
    c.fillStyle = leaves[((i % 3) + 3) % 3]
    for (const [dx, dy, r] of [[0, -22, 46], [-34, 6, 32], [34, 4, 34]]) { c.beginPath(); c.arc(x + dx, gy - h + dy, r, 0, 7); c.fill() }
  }

  const fo = cam * 0.72
  c.fillStyle = p.fence
  c.fillRect(0, gy - 46, W, 7)
  c.fillRect(0, gy - 21, W, 7)
  for (let i = Math.floor(fo / 30) - 1; i * 30 - fo < W + 30; i++) {
    const x = i * 30 - fo
    c.beginPath()
    c.moveTo(x, gy); c.lineTo(x, gy - 54); c.lineTo(x + 8.5, gy - 63); c.lineTo(x + 17, gy - 54); c.lineTo(x + 17, gy)
    c.fill()
  }
  if (look.winter > 0) {
    c.globalAlpha = look.winter
    const cols = ['#ff5d52', '#ffd257', '#5fd08a', '#5fb4ff']
    for (let i = Math.floor(fo / 30) - 1; i * 30 - fo < W + 30; i++) {
      const y = gy - 58 + Math.abs((((i % 6) + 6) % 6) - 3) * -4 + 12
      c.fillStyle = cols[((i % 4) + 4) % 4]
      c.globalAlpha = look.winter * (0.65 + 0.35 * Math.sin(t * 3 + i * 1.7))
      c.beginPath(); c.arc(i * 30 - fo + 23, y, 4.4, 0, 7); c.fill()
    }
    c.globalAlpha = 1
  }

  // Ground, with things buried in it for tall phone screens.
  c.fillStyle = p.soil
  c.fillRect(0, gy, W, H - gy)
  for (let i = Math.floor((cam - 60) / 130); i * 130 - cam < W + 60; i++) {
    for (let row = 0; row * 95 + 80 < H - gy; row++) {
      const k = i * 7 + row * 131
      const x = i * 130 + rnd(k) * 90 - cam
      const y = gy + 80 + row * 95 + rnd(k + 3) * 40
      if (rnd(k + 9) > 0.72) drawBone(c, x, y, 0.8, rnd(k + 1) * 3, 'rgba(255,240,215,.4)')
      else { c.fillStyle = 'rgba(0,0,0,.13)'; c.beginPath(); c.ellipse(x, y, 10 + rnd(k + 2) * 12, 7, rnd(k), 0, 7); c.fill() }
    }
  }
  c.fillStyle = p.grass
  c.fillRect(0, gy, W, 32)
  c.beginPath()
  for (let i = Math.floor(cam / 24) - 1; i * 24 - cam < W + 24; i++) {
    const x = i * 24 - cam
    c.moveTo(x, gy + 30); c.quadraticCurveTo(x + 12, gy + 46, x + 24, gy + 30)
  }
  c.fill()
  c.fillStyle = p.grassTop
  c.fillRect(0, gy, W, 9)
}

/** Drifting leaves by day, snow by night. */
export function drawWeather(c: Ctx, W: number, gy: number, cam: number, look: Look, t: number) {
  const cols = ['#e0913c', '#c95f37', '#e9b84c']
  const n = Math.round(W / (look.winter > 0.5 ? 18 : 80))
  for (let i = 0; i < n; i++) {
    const v = 28 + rnd(i) * 40
    const y = (rnd(i + 40) * gy + t * v) % gy
    const raw = rnd(i + 80) * W - cam * (0.7 + rnd(i) * 0.4) + Math.sin(t + i) * 24
    const x = ((raw % W) + W) % W
    if (look.winter > 0.5) {
      c.fillStyle = 'rgba(255,255,255,.85)'
      c.beginPath(); c.arc(x, y, 1.5 + rnd(i + 2) * 2, 0, 7); c.fill()
    } else {
      c.fillStyle = cols[i % 3]
      c.beginPath(); c.ellipse(x, y, 6, 3, t * 1.4 + i, 0, 7); c.fill()
    }
  }
}

function drawBone(c: Ctx, x: number, y: number, s = 1, rot = -0.5, color = '#fff4dc') {
  c.save()
  c.translate(x, y); c.rotate(rot); c.scale(s, s)
  c.fillStyle = color
  c.beginPath()
  c.rect(-8, -3, 16, 6)
  for (const [a, b] of [[-9, -3.5], [-9, 3.5], [9, -3.5], [9, 3.5]]) { c.moveTo(a + 4.5, b); c.arc(a, b, 4.5, 0, 7) }
  c.fill()
  c.restore()
}
