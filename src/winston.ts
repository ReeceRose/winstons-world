import type { Save } from './save'

type Ctx = CanvasRenderingContext2D

const FUR = '#4b2d22'
const FUR_FAR = '#38201a'
const FUR_LIGHT = '#74482f'
const TAN = '#c47b3f'
const FEATHER = '#c9a27c'
const FEATHER_FAR = '#a5805f'

/** Body length in px with no sausages eaten, chest to rump. */
export const BASE_LEN = 92

export interface Pose {
  x: number
  /** Screen y of the ground he runs on. */
  ground: number
  len: number
  /** Height off the ground at s (0 = chest, 1 = rump). */
  lift?: (s: number) => number
  phase: number
  /** 0 standing, 1 flat out. */
  run: number
  air?: boolean
  vy?: number
  /** 0 upright, 1 flat to the floor. */
  low?: number
  t: number
  worn?: Save['worn']
  dir?: 1 | -1
  scale?: number
  happy?: boolean
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k

export function drawWinston(c: Ctx, p: Pose) {
  const low = p.low ?? 0
  const lift = p.lift ?? (() => 0)
  const { len, phase, run, t } = p
  const bodyH = mix(37, 25, low)
  const breathe = Math.sin(t * 2.4) * 0.6 * (1 - run)
  const spine = (s: number) => ({
    x: -s * len,
    y: -bodyH - lift(s) - breathe + Math.sin(phase + s * (2 + len / 70)) * 2.6 * run,
  })
  const radius = (s: number) => 16 + 3 * Math.exp(-((s / 0.16) ** 2)) + 2 * Math.exp(-(((s - 0.95) / 0.12) ** 2))

  c.save()
  c.translate(p.x, p.ground)
  c.scale((p.dir ?? 1) * (p.scale ?? 1), p.scale ?? 1)
  c.lineCap = 'round'
  c.lineJoin = 'round'

  const leg = (s: number, dx: number, off: number, far: boolean) => {
    const h = spine(s)
    const up = lift(s)
    const hx = h.x + dx
    const swing = phase + off
    let fx = hx + Math.sin(swing) * 15 * run
    let fy = -up - Math.max(0, Math.cos(swing)) * 9 * run
    if (p.air && up > 4) {
      fx = hx + (s < 0.5 ? 17 : -17)
      fy = -up - (s < 0.5 ? 10 : 4)
    }
    const hy = h.y + 6
    c.strokeStyle = far ? FUR_FAR : FUR
    c.lineWidth = 14
    c.beginPath(); c.moveTo(hx, hy); c.lineTo(mix(hx, fx, 0.45), mix(hy, fy - 6, 0.45)); c.stroke()
    c.strokeStyle = far ? '#8f592f' : TAN
    c.lineWidth = 10
    c.beginPath(); c.moveTo(mix(hx, fx, 0.5), mix(hy, fy - 6, 0.5)); c.lineTo(fx, fy - 6); c.stroke()
    // Fluffy slipper paws.
    c.fillStyle = far ? FEATHER_FAR : FEATHER
    c.beginPath()
    c.moveTo(fx - 6, fy - 14)
    c.quadraticCurveTo(fx - 13, fy - 7, fx - 14, fy)
    c.quadraticCurveTo(fx - 9, fy - 3, fx - 7, fy)
    c.lineTo(fx + 7, fy)
    c.quadraticCurveTo(fx + 13, fy - 3, fx + 8, fy - 9)
    c.quadraticCurveTo(fx + 5, fy - 14, fx - 6, fy - 14)
    c.fill()
  }

  // Tail plume.
  const rump = spine(1)
  c.save()
  c.translate(rump.x - 10, rump.y - 7)
  c.rotate(Math.sin(t * (p.happy || run < 0.2 ? 11 : 6)) * 0.2 + (p.air ? 0.25 : 0) + run * 0.2)
  c.fillStyle = FUR_LIGHT
  c.beginPath()
  c.moveTo(8, -6)
  c.quadraticCurveTo(-18, -20, -46, -34)
  c.quadraticCurveTo(-45, -20, -40, -16)
  c.quadraticCurveTo(-38, -7, -30, -5)
  c.quadraticCurveTo(-26, 3, -18, 3)
  c.quadraticCurveTo(-6, 10, 8, 8)
  c.fill()
  c.strokeStyle = FUR
  c.lineWidth = 7
  c.beginPath(); c.moveTo(4, 0); c.quadraticCurveTo(-18, -9, -38, -26); c.stroke()
  c.restore()

  leg(0, -2, Math.PI, true)
  leg(1, 20, 0.6, true)

  // Body tube, following the spine.
  const N = Math.max(12, Math.round(len / 9))
  const tube = (s0: number, s1: number, grow: number) => {
    c.beginPath()
    for (let i = 0; i <= N; i++) {
      const s = mix(s0, s1, i / N), q = spine(s)
      c.lineTo(q.x, q.y - radius(s) - grow)
    }
    const e = spine(s1), re = radius(s1) + grow
    c.bezierCurveTo(e.x - re * 0.9, e.y - re, e.x - re * 0.9, e.y + re, e.x, e.y + re)
    for (let i = N; i >= 0; i--) {
      const s = mix(s0, s1, i / N), q = spine(s)
      c.lineTo(q.x, q.y + radius(s) + grow)
    }
    const b = spine(s0), rb = radius(s0) + grow
    c.bezierCurveTo(b.x + rb, b.y + rb, b.x + rb, b.y - rb, b.x, b.y - rb)
    c.closePath()
  }

  // Belly feathering behind the tube.
  c.fillStyle = FUR_LIGHT
  c.beginPath()
  c.moveTo(8, spine(0).y)
  const locks = Math.round(len / 11)
  for (let i = 0; i <= locks; i++) {
    const q = spine(i / locks)
    const tip = q.y + radius(i / locks) + 7 + (i % 2) * 3 - low * 5
    c.quadraticCurveTo(q.x + 7, tip - 1, q.x - 3 - run * 4, tip)
    c.lineTo(q.x - 5, q.y + 13)
  }
  c.lineTo(rump.x, rump.y)
  c.fill()

  c.fillStyle = FUR
  tube(0, 1, 0)
  c.fill()
  c.save()
  c.clip()
  c.strokeStyle = 'rgba(160,102,66,.38)'
  c.lineWidth = 6
  c.beginPath()
  for (let i = 0; i <= N; i++) { const q = spine(i / N); c.lineTo(q.x, q.y - 11) }
  c.stroke()
  c.restore()

  const body = p.worn?.body
  if (body === 'jumper' || body === 'raincoat') {
    c.save()
    tube(0.02, 0.8, 2.5)
    c.fillStyle = body === 'jumper' ? '#14724d' : '#f2bd2c'
    c.fill()
    c.clip()
    const band = (s: number, color: string, w: number) => {
      const q = spine(s)
      c.strokeStyle = color
      c.lineWidth = w
      c.beginPath(); c.moveTo(q.x, q.y - 24); c.lineTo(q.x, q.y + 24); c.stroke()
    }
    if (body === 'jumper') {
      const bands = Math.max(3, Math.round(len / 34))
      for (let i = 0; i < bands; i++) {
        const s = 0.2 + (0.58 * i) / bands
        band(s, '#f6efe2', 13)
        const q = spine(s)
        c.fillStyle = '#cf3b2e'
        for (let y = -18; y <= 18; y += 9) {
          c.beginPath(); c.moveTo(q.x, q.y + y - 4); c.lineTo(q.x + 4, q.y + y); c.lineTo(q.x, q.y + y + 4); c.lineTo(q.x - 4, q.y + y); c.fill()
        }
      }
      band(0.78, '#0d5a3b', 6)
    } else {
      band(0.77, '#d99c12', 5)
      c.fillStyle = '#fff3c4'
      for (let s = 0.18; s < 0.75; s += 26 / len) { const q = spine(s); c.beginPath(); c.arc(q.x, q.y + 2, 2.6, 0, 7); c.fill() }
    }
    c.restore()
  }

  leg(0, -12, 0, false)
  leg(1, 8, Math.PI + 0.6, false)
  // Haunch over the near back leg.
  c.fillStyle = FUR
  c.beginPath(); c.ellipse(rump.x + 7, rump.y + 5, 15, 14, 0, 0, 7); c.fill()

  if (body === 'cape') {
    const a = spine(0.02), wave = (k: number) => Math.sin(t * 9 - k * 3) * 6 * (0.4 + run)
    const cl = len * 0.72 + 14
    c.fillStyle = '#c93434'
    c.beginPath()
    c.moveTo(a.x + 4, a.y - 20)
    for (let k = 0; k <= 1; k += 0.125) c.lineTo(a.x - k * cl, spine(k * 0.72).y - 21 - k * 14 * run + wave(k) * k)
    for (let k = 1; k >= 0; k -= 0.125) c.lineTo(a.x - k * cl, spine(k * 0.72).y + 4 - k * 8 * run + wave(k + 0.3) * k)
    c.fill()
  }

  drawHead(c, p, spine(0), low)
  c.restore()
}

function drawHead(c: Ctx, p: Pose, chest: { x: number; y: number }, low: number) {
  const { t, run } = p
  const hx = chest.x + mix(21, 27, low)
  const hy = chest.y + mix(-29, -9, low) + Math.sin(p.phase * 2) * 1.2 * run
  const vy = p.vy ?? 0

  // Neck and chest ruff, with his little white bib.
  c.strokeStyle = FUR
  c.lineWidth = 27
  c.beginPath(); c.moveTo(chest.x, chest.y - 2); c.lineTo(hx - 5, hy + 4); c.stroke()
  c.fillStyle = FUR_LIGHT
  c.beginPath()
  c.moveTo(chest.x + 14, chest.y - 14)
  c.quadraticCurveTo(chest.x + 25, chest.y + 4, chest.x + 15, chest.y + 23 - low * 6)
  c.quadraticCurveTo(chest.x + 9, chest.y + 13, chest.x + 3, chest.y + 18)
  c.quadraticCurveTo(chest.x + 6, chest.y, chest.x + 14, chest.y - 14)
  c.fill()
  c.fillStyle = '#efe0cb'
  c.beginPath(); c.ellipse(chest.x + 16.5, chest.y - 1, 3, 7, -0.15, 0, 7); c.fill()
  c.strokeStyle = '#1c94a6'
  c.lineWidth = 5.5
  c.beginPath(); c.moveTo(chest.x - 5, chest.y - 18 + low * 6); c.quadraticCurveTo(chest.x + 7, chest.y - 9, chest.x + 20, chest.y - 11); c.stroke()

  c.save()
  c.translate(hx, hy)
  c.rotate(Math.max(-0.28, Math.min(0.3, -vy / 2600)) - low * 0.04)

  // The mohawk.
  const blow = run * 9 + Math.sin(t * 5) * 1.6
  for (const [layer, color] of [[0, '#8f5632'], [1, '#c47b3f'], [2, '#eab163']] as const) {
    c.fillStyle = color
    for (let i = 0; i < 6; i++) {
      const x = -14 + i * 4
      const h = [19, 28, 34, 32, 25, 15][i] * (1 - layer * 0.19)
      const w = 5 - layer * 1.35
      const tip = x - blow - 7 + i * 2.6
      c.beginPath()
      c.moveTo(x - w, -11)
      c.quadraticCurveTo(x - w - 1, -14 - h * 0.5, tip, -14 - h)
      c.quadraticCurveTo(x + w * 0.6, -15 - h * 0.35, x + w, -11)
      c.fill()
    }
  }

  // Skull and muzzle.
  c.fillStyle = FUR
  c.beginPath(); c.arc(-1, -2, 17.5, 0, 7); c.fill()
  if (p.happy || run > 0.85) {
    c.fillStyle = '#e67f86'
    c.beginPath(); c.ellipse(22, 14 + Math.sin(p.phase * 2), 4.2, 8, 0.35, 0, 7); c.fill()
  }
  c.beginPath()
  c.moveTo(6, -13)
  c.quadraticCurveTo(17, -8, 34, -5)
  c.quadraticCurveTo(41, -1, 37, 6)
  c.quadraticCurveTo(28, 13, 8, 15)
  c.quadraticCurveTo(-6, 14, -6, 4)
  c.closePath()
  c.fillStyle = FUR
  c.fill()
  c.save()
  c.clip()
  c.fillStyle = TAN
  c.beginPath()
  c.moveTo(40, 0)
  c.quadraticCurveTo(24, -4, 13, 2)
  c.quadraticCurveTo(5, 5, -4, 3)
  c.lineTo(-8, 20); c.lineTo(40, 20)
  c.fill()
  c.fillStyle = '#efe0cb'
  c.beginPath(); c.ellipse(28, 12, 10, 3.6, -0.3, 0, 7); c.fill()
  c.restore()
  c.strokeStyle = '#4a2519'
  c.lineWidth = 1.6
  c.beginPath(); c.moveTo(35, 6); c.quadraticCurveTo(24, 11, 13, 7); c.stroke()
  c.fillStyle = '#74413d'
  c.beginPath(); c.ellipse(37, -2, 5.8, 4.8, 0.15, 0, 7); c.fill()
  c.fillStyle = 'rgba(255,225,215,.55)'
  c.beginPath(); c.ellipse(37, -4, 2.2, 1.1, 0, 0, 7); c.fill()

  // Eyebrow dot and eye.
  c.fillStyle = '#d0843f'
  c.beginPath(); c.ellipse(9.5, -13, 3.6, 2.7, 0.3, 0, 7); c.fill()
  const blink = t % 3.7 < 0.12
  if (blink) {
    c.strokeStyle = '#1d0f0b'; c.lineWidth = 2
    c.beginPath(); c.moveTo(5, -4); c.quadraticCurveTo(9, -2, 13, -4); c.stroke()
  } else {
    c.fillStyle = '#1d0f0b'
    c.beginPath(); c.arc(9, -4.5, 5.4, 0, 7); c.fill()
    c.fillStyle = '#b87527'
    c.beginPath(); c.arc(9.6, -4.5, 4, 0, 7); c.fill()
    c.fillStyle = '#1d0f0b'
    c.beginPath(); c.arc(10.1, -4.6, 2.5, 0, 7); c.fill()
    c.fillStyle = '#fff'
    c.beginPath(); c.arc(11.3, -6.4, 1.4, 0, 7); c.fill()
  }

  const hat = p.worn?.head
  if (hat === 'shades') {
    c.fillStyle = '#15151c'
    c.beginPath(); c.roundRect(2, -11, 16, 11, [3, 3, 6, 6]); c.fill()
    c.strokeStyle = '#15151c'; c.lineWidth = 2.6
    c.beginPath(); c.moveTo(3, -9); c.lineTo(-12, -7); c.stroke()
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.6
    c.beginPath(); c.moveTo(6, -4); c.lineTo(10, -8); c.stroke()
  }

  // The magnificent ear.
  const flap = Math.max(-0.35, Math.min(1.25, run * 0.42 - vy / 1100 * 0.7 + Math.sin(p.phase * 2) * 0.13 * run + Math.sin(t * 1.7) * 0.03))
  c.save()
  c.translate(-7, -9)
  c.rotate(flap)
  const g = c.createLinearGradient(0, 0, 0, 50)
  g.addColorStop(0, '#5b3626')
  g.addColorStop(1, '#93603c')
  c.fillStyle = g
  c.beginPath()
  c.moveTo(-5, -4)
  c.bezierCurveTo(-13, 6, -10, 14, -15, 22)
  c.bezierCurveTo(-19, 30, -13, 36, -16, 45)
  c.quadraticCurveTo(-10, 43, -8, 50)
  c.quadraticCurveTo(-3, 44, 1, 51)
  c.quadraticCurveTo(4, 44, 10, 46)
  c.bezierCurveTo(7, 36, 13, 30, 9, 21)
  c.bezierCurveTo(6, 12, 12, 4, 5, -4)
  c.quadraticCurveTo(0, -8, -5, -4)
  c.fill()
  c.strokeStyle = 'rgba(50,26,17,.5)'
  c.lineWidth = 1.7
  for (const x of [-6, 0, 5]) {
    c.beginPath(); c.moveTo(x * 0.5, 6)
    c.bezierCurveTo(x - 4, 18, x + 5, 28, x - 1, 41)
    c.stroke()
  }
  c.restore()

  if (hat === 'party') {
    c.save(); c.translate(6, -16); c.rotate(0.42); c.scale(0.8, 0.8)
    c.fillStyle = '#e8536f'
    c.beginPath(); c.moveTo(-11, 2); c.lineTo(0, -30); c.lineTo(11, 2); c.quadraticCurveTo(0, 6, -11, 2); c.fill()
    c.fillStyle = '#ffe08a'
    for (const [x, y] of [[-4, -3], [4, -7], [-1, -15]]) { c.beginPath(); c.arc(x, y, 2.2, 0, 7); c.fill() }
    c.beginPath(); c.arc(0, -31, 4.5, 0, 7); c.fill()
    c.restore()
  } else if (hat === 'crown') {
    c.save(); c.translate(-3, -15); c.rotate(-0.14)
    c.fillStyle = '#f3c035'
    c.beginPath(); c.moveTo(-13, 2); c.lineTo(-15, -15); c.lineTo(-6, -7); c.lineTo(0, -19); c.lineTo(6, -7); c.lineTo(15, -15); c.lineTo(13, 2); c.closePath(); c.fill()
    c.fillStyle = '#c93434'
    c.beginPath(); c.arc(0, -4, 2.8, 0, 7); c.fill()
    c.restore()
  }
  c.restore()
}
