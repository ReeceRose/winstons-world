import * as THREE from 'three'
import { bake, ball, box, cone, tube, type Part } from '../../long-dog-run/three/toon'

const ring = (r: number, t: number, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 8, 24, arc)
const star = (() => {
  const s = new THREE.Shape()
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.16 : 0.36; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r) }
  return new THREE.ExtrudeGeometry(s.closePath(), { depth: 0.08, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 })
})()

/** Winston's favourite ball: half yellow, half green, in colours picked from a photo. The green is #2a673d there, but the game's light darkens it, so it starts out brighter. Centred, and tilted so both halves show as it rolls. */
export const favourite = (r: number) => bake(['#f3c622', '#4a9a62'].map((c, i): Part => ({ g: new THREE.SphereGeometry(r, 32, 12, 0, Math.PI * 2, (i * Math.PI) / 2, Math.PI / 2), c, r: [0.35, 0, 1] })))

/** What Winston can dig up. Each is about half a metre across and stands on the ground. */
export const FOUND: Record<string, THREE.BufferGeometry> = {
  tennis: favourite(0.24).translate(0, 0.24, 0),
  shell: bake([...[-2, -1, 0, 1, 2].map((i): Part => ({ g: cone(0.1, 0.46, 8), c: i % 2 ? '#f5b7c0' : '#ee8fa0', r: [0, 0, Math.PI - i * 0.36], p: [Math.sin(i * 0.36) * 0.2, 0.08 + Math.cos(i * 0.36) * 0.2, 0], s: [1, 1, 0.6] })), { g: ball(0.09), c: '#ee8fa0', p: [0, 0.06, 0] }]),
  spiral: bake([0, 1, 2, 3, 4].map((i): Part => ({ g: ball(0.19 - i * 0.032, 14), c: i % 2 ? '#fff0da' : '#e0a071', p: [-0.16 + i * 0.12, 0.17 + i * 0.05, 0], s: [0.75, 1, 1] }))),
  star: bake([{ g: star, c: '#f08a4b', p: [0, 0.33, -0.04] }, ...[0, 1, 2, 3, 4].map((i): Part => ({ g: ball(0.025, 6), c: '#ffd9a8', p: [Math.cos(i * 1.257 + 1.571) * 0.17, 0.33 + Math.sin(i * 1.257 + 1.571) * 0.17, 0.09] }))]),
  bone: bake([{ g: tube(0.065, 0.065, 0.42, 10), c: '#fff4dc', r: [0, 0, 1.2], p: [0, 0.22, 0] }, ...[[-0.24, 0.07], [-0.17, 0.21], [0.17, 0.23], [0.24, 0.37]].map(([x, y]): Part => ({ g: ball(0.095, 10), c: '#fff4dc', p: [x, y, 0] }))]),
  boot: bake([{ g: tube(0.13, 0.12, 0.36, 14), c: '#4d6b57', p: [-0.08, 0.3, 0] }, { g: ball(0.14, 14), c: '#4d6b57', s: [1.6, 0.8, 0.95], p: [0.06, 0.11, 0] }, { g: ring(0.13, 0.025), c: '#e8c35c', r: [Math.PI / 2, 0, 0], p: [-0.08, 0.48, 0] }, { g: box(0.46, 0.04, 0.24), c: '#2f3a36', p: [0.04, 0.02, 0] }]),
  duck: bake([{ g: ball(0.22, 18), c: '#ffd130', s: [1.25, 0.85, 1], p: [0, 0.19, 0] }, { g: ball(0.15, 16), c: '#ffd130', p: [0.17, 0.42, 0] }, { g: cone(0.07, 0.14, 10), c: '#f08327', r: [0, 0, -1.57], p: [0.35, 0.41, 0], s: [1, 0.6, 1.3] }, { g: cone(0.1, 0.18, 10), c: '#ffd130', r: [0, 0, 0.9], p: [-0.27, 0.27, 0] }, ...[-1, 1].map((z): Part => ({ g: ball(0.024, 8), c: '#2b1712', p: [0.26, 0.46, z * 0.09] }))]),
  bottle: bake([{ g: tube(0.13, 0.14, 0.34, 16), c: '#7cc6b0', p: [0, 0.19, 0] }, { g: tube(0.055, 0.12, 0.12, 14), c: '#7cc6b0', p: [0, 0.41, 0] }, { g: tube(0.05, 0.055, 0.1, 12), c: '#7cc6b0', p: [0, 0.5, 0] }, { g: tube(0.052, 0.045, 0.08, 10), c: '#b98352', p: [0, 0.57, 0] }, { g: box(0.17, 0.2, 0.02), c: '#fff4dc', p: [0, 0.2, 0.135] }]),
  coin: bake([{ g: tube(0.27, 0.27, 0.06, 28), c: '#f3c035', r: [Math.PI / 2, 0, 0], p: [0, 0.28, 0] }, { g: ring(0.23, 0.025), c: '#ffe07a', p: [0, 0.28, 0.035] }, { g: ball(0.09), c: '#ffe07a', s: [1, 1, 0.3], p: [0, 0.3, 0.035] }, { g: box(0.09, 0.07, 0.04), c: '#ffe07a', p: [0, 0.21, 0.035] }]),
  crown: bake([{ g: tube(0.25, 0.22, 0.16, 24), c: '#f3c035', p: [0, 0.1, 0] }, ...[0, 1, 2, 3, 4, 5].flatMap((i): Part[] => { const a = i * 1.047; return [{ g: cone(0.07, 0.22, 8), c: '#f3c035', p: [Math.sin(a) * 0.21, 0.26, Math.cos(a) * 0.21] }, { g: ball(0.035, 8), c: i % 2 ? '#e8536f' : '#4fb7c6', p: [Math.sin(a) * 0.21, 0.38, Math.cos(a) * 0.21] }] })]),
}

export const crab = bake([
  { g: ball(0.26, 18), c: '#e2553c', s: [1.25, 0.65, 0.9], p: [0, 0.22, 0] },
  ...[-1, 1].flatMap((x): Part[] => [
    { g: ball(0.12, 12), c: '#ea6a4c', s: [1, 0.8, 0.7], p: [x * 0.4, 0.42, 0.12] }, { g: tube(0.035, 0.035, 0.24, 6), c: '#e2553c', r: [0, 0, x * -0.6], p: [x * 0.33, 0.3, 0.08] },
    { g: tube(0.018, 0.018, 0.14, 6), c: '#e2553c', p: [x * 0.09, 0.42, 0.14] }, { g: ball(0.05, 10), c: '#ffffff', p: [x * 0.09, 0.5, 0.15] }, { g: ball(0.026, 8), c: '#2b1712', p: [x * 0.085, 0.5, 0.195] },
    // Cross eyebrows.
    { g: box(0.1, 0.022, 0.03), c: '#8e2f20', r: [0, 0, x * 0.5], p: [x * 0.09, 0.565, 0.17] },
    ...[0, 1, 2].map((i): Part => ({ g: tube(0.022, 0.014, 0.26, 6), c: '#c9452f', r: [0, 0, x * 1.0], p: [x * 0.36, 0.1, -0.12 + i * 0.1] })),
  ]),
])

/** Winston's big teal football. */
export const football = (r: number) => bake([
  { g: ball(r, 40), c: '#1c9aad' },
  ...Array.from({ length: 12 }, (_, i): Part => {
    const y = i === 0 ? 1 : i === 11 ? -1 : i < 6 ? 0.447 : -0.447, a = (i < 6 ? i : i + 0.5) * 1.257, k = Math.sqrt(1 - y * y), n = new THREE.Vector3(Math.cos(a) * k, y, Math.sin(a) * k)
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n))
    return { g: new THREE.SphereGeometry(r * 1.012, 5, 3, 0, Math.PI * 2, 0, 0.36), c: '#e9fbfb', r: [e.x, e.y, e.z] }
  }),
])

export const pot = bake([
  { g: tube(0.4, 0.28, 0.5, 18), c: '#c8683f', p: [0, 0.25, 0] }, { g: tube(0.44, 0.44, 0.12, 18), c: '#d87b50', p: [0, 0.5, 0] }, { g: tube(0.38, 0.38, 0.02, 16), c: '#4a2f22', p: [0, 0.565, 0] },
  ...Array.from({ length: 7 }, (_, i): Part => ({ g: ball(0.17, 10), c: i % 2 ? '#5f9a4c' : '#74ad58', p: [Math.sin(i * 0.9) * 0.2, 0.7 + (i % 3) * 0.1, Math.cos(i * 0.9) * 0.2] })),
  ...Array.from({ length: 6 }, (_, i): Part => ({ g: ball(0.09, 10), c: ['#ffd257', '#f2a5b5', '#ffffff'][i % 3], p: [Math.sin(i * 1.05 + 0.4) * 0.27, 0.86 + (i % 2) * 0.12, Math.cos(i * 1.05 + 0.4) * 0.27] })),
])
export const gnome = bake([
  { g: tube(0.2, 0.32, 0.5, 18), c: '#3a6ea5', p: [0, 0.27, 0] }, { g: ring(0.27, 0.035), c: '#4b2d22', r: [Math.PI / 2, 0, 0], p: [0, 0.3, 0] }, { g: ball(0.21, 18), c: '#f0bd95', p: [0, 0.64, 0] },
  { g: ball(0.2, 16), c: '#ffffff', s: [1, 1.15, 0.7], p: [0, 0.5, 0.12] }, { g: ball(0.055, 10), c: '#e59a78', p: [0, 0.65, 0.22] }, { g: cone(0.24, 0.6, 20), c: '#cf3b2e', p: [0, 1.0, -0.02], r: [-0.08, 0, 0] },
  ...[-1, 1].flatMap((x): Part[] => [{ g: ball(0.1, 10), c: '#4b2d22', s: [1, 0.7, 1.5], p: [x * 0.13, 0.06, 0.2] }, { g: ball(0.026, 8), c: '#2b1712', p: [x * 0.08, 0.71, 0.19] }]),
])
/** Curled up asleep. */
export const cat = bake([
  { g: ball(0.5, 24), c: '#e39a4d', s: [1, 0.55, 0.85], p: [0, 0.24, 0] }, ...[-0.2, 0, 0.2].map((x): Part => ({ g: ring(0.27, 0.035, Math.PI), c: '#c47a32', p: [x, 0.25, 0], r: [0, 1.57, 0], s: [1.45, 1, 1] })),
  { g: ball(0.24, 18), c: '#eba75c', p: [-0.38, 0.28, 0.22], s: [1, 0.85, 0.95] }, ...[-1, 1].map((x): Part => ({ g: cone(0.085, 0.17, 8), c: '#c47a32', p: [-0.38 + x * 0.14, 0.52, 0.2], r: [0, 0, x * -0.25] })),
  ...[-1, 1].map((x): Part => ({ g: box(0.09, 0.016, 0.02), c: '#4b2d22', p: [-0.38 + x * 0.09, 0.31, 0.435] })), { g: ball(0.03, 8), c: '#e8536f', p: [-0.38, 0.25, 0.445] },
  { g: ring(0.42, 0.075, 2.4), c: '#c47a32', r: [Math.PI / 2, 0, 0.3], p: [0.02, 0.13, 0.12] },
])
export const bush = bake(Array.from({ length: 9 }, (_, i): Part => ({ g: ball(0.42, 14), c: i % 2 ? '#5f9a4c' : '#6ba656', p: [Math.sin(i * 0.8) * (i ? 0.4 : 0), i ? 0.35 : 0.65, Math.cos(i * 0.8) * (i ? 0.4 : 0)] })))
export const bucket = bake([{ g: tube(0.34, 0.25, 0.55, 20), c: '#d8433b', p: [0, 0.28, 0] }, { g: tube(0.36, 0.36, 0.07, 20), c: '#f6efe2', p: [0, 0.53, 0] }, { g: tube(0.3, 0.3, 0.03, 18), c: '#ecd08b', p: [0, 0.57, 0] }, { g: ring(0.33, 0.022, Math.PI), c: '#ffffff', p: [0, 0.55, 0], r: [-0.7, 0, 0] }])

/** Any old dog that is not Winston. Faces the camera. */
export const pup = (coat: string, patch: string) => bake([
  { g: new THREE.CapsuleGeometry(0.25, 0.55, 6, 16), c: coat, r: [0, 0, 1.57], p: [0, 0.68, 0] }, { g: ball(0.23, 16), c: patch, s: [1, 0.7, 1.15], p: [0.12, 0.76, 0] },
  ...[-0.3, 0.3].flatMap((x) => [-0.13, 0.13].map((z): Part => ({ g: tube(0.075, 0.07, 0.5, 10), c: coat, p: [x, 0.25, z] }))),
  { g: ball(0.25, 18), c: coat, p: [-0.5, 1.02, 0.08] }, { g: ball(0.14, 14), c: '#fff4e2', s: [1, 0.8, 1.2], p: [-0.5, 0.94, 0.3] }, { g: ball(0.05, 10), c: '#2b1712', p: [-0.5, 0.99, 0.46] },
  ...[-1, 1].flatMap((x): Part[] => [{ g: ball(0.12, 12), c: patch, s: [0.6, 1.4, 0.8], p: [-0.5 + x * 0.25, 1.02, 0.03] }, { g: ball(0.035, 8), c: '#2b1712', p: [-0.5 + x * 0.1, 1.09, 0.3] }]),
  { g: new THREE.CapsuleGeometry(0.05, 0.35, 4, 8), c: coat, r: [0, 0, -0.7], p: [0.58, 0.96, 0] },
])
const wing = (side: number) => bake([{ g: ball(0.3, 14), c: '#dfe6ea', s: [1.5, 0.14, 0.6], p: [side * 0.42, 0, 0] }, { g: ball(0.14, 10), c: '#39424a', s: [1.3, 0.16, 0.7], p: [side * 0.85, 0, 0.03] }])
export const gull = { body: bake([{ g: ball(0.26, 18), c: '#ffffff', s: [0.85, 0.8, 1.6] }, { g: ball(0.17, 16), c: '#ffffff', p: [0, 0.17, 0.38] }, { g: cone(0.055, 0.2, 8), c: '#f2a22c', r: [1.6, 0, 0], p: [0, 0.14, 0.6] }, { g: box(0.24, 0.03, 0.26), c: '#dfe6ea', p: [0, 0, -0.48] }, ...[-1, 1].map((x): Part => ({ g: ball(0.028, 8), c: '#20262b', p: [x * 0.12, 0.22, 0.47] }))]), wings: [wing(-1), wing(1)] }

export const palm = bake([
  ...Array.from({ length: 7 }, (_, i): Part => ({ g: tube(0.13 - i * 0.008, 0.16 - i * 0.008, 0.55, 9), c: i % 2 ? '#a77a50' : '#b98b5d', p: [Math.sin(i * 0.22) * 0.5 * (i / 4), 0.25 + i * 0.5, 0], r: [0, 0, -0.03 * i] })),
  ...Array.from({ length: 8 }, (_, i): Part[] => { const a = i * 0.785; return [0, 1, 2].map((j): Part => ({ g: ball(0.42, 8), c: j % 2 ? '#4f9a58' : '#5fae62', s: [1, 0.13, 0.42], r: [0, -a, 0], p: [0.72 + Math.cos(a) * (0.35 + j * 0.5), 3.7 - j * j * 0.17, Math.sin(a) * (0.35 + j * 0.5)] })) }).flat(),
  ...[0, 1, 2].map((i): Part => ({ g: ball(0.12, 10), c: '#6b4a3a', p: [0.72 + Math.cos(i * 2.1) * 0.16, 3.5, Math.sin(i * 2.1) * 0.16] })),
])
export const parasol = bake([{ g: tube(0.05, 0.05, 2.4, 8), c: '#fff4e2', p: [0, 1.2, 0] }, ...Array.from({ length: 10 }, (_, i): Part => ({ g: new THREE.ConeGeometry(1.5, 0.55, 3, 1, false, i * 0.628, 0.63), c: i % 2 ? '#ffffff' : '#e8536f', p: [0, 2.45, 0] })), { g: ball(0.08), c: '#e8536f', p: [0, 2.75, 0] }])

/** Pops up out of a hole, facing the camera. */
const animal = (extra: Part[] = [], gold = false): THREE.BufferGeometry => {
  const pale = gold ? '#ffe58f' : '#f4f0e8', dark = gold ? '#d99a1c' : '#2b272f', body = gold ? '#f0b71f' : '#6f6a72'
  return bake([
    { g: ball(0.46, 22), c: body, s: [1, 1.35, 0.85], p: [0, 0.3, 0] }, { g: ball(0.33, 18), c: pale, s: [0.8, 1.2, 0.5], p: [0, 0.3, 0.24] }, { g: ball(0.4, 24), c: pale, s: [1, 0.9, 0.95], p: [0, 0.98, 0.06] },
    ...[-1, 1].flatMap((x): Part[] => [
      { g: ball(0.33, 18), c: dark, s: [0.36, 0.86, 1.02], r: [0, x * 0.2, x * -0.2], p: [x * 0.19, 1.03, 0.12] }, { g: ball(0.11, 12), c: dark, p: [x * 0.31, 1.29, -0.02] },
      { g: ball(0.062, 12), c: '#ffffff', p: [x * 0.19, 1.05, 0.425] }, { g: ball(0.036, 10), c: '#17131a', p: [x * 0.18, 1.045, 0.475] }, { g: ball(0.12, 12), c: dark, s: [1, 0.7, 1.2], p: [x * 0.36, 0.5, 0.3] },
    ]),
    { g: ball(0.2, 16), c: pale, s: [0.9, 0.7, 1.1], p: [0, 0.87, 0.34] }, { g: ball(0.075, 12), c: '#1c181f', s: [1.2, 0.8, 0.8], p: [0, 0.93, 0.55] }, ...extra,
  ])
}
export const badgers = {
  badger: animal(), gold: animal([], true),
  helmet: animal([{ g: new THREE.SphereGeometry(0.45, 24, 12, 0, Math.PI * 2, 0, 1.5), c: '#c3ced6', p: [0, 1.08, 0.02] }, { g: ring(0.45, 0.04), c: '#93a1ab', r: [1.57, 0, 0], p: [0, 1.1, 0.02] }, { g: ball(0.07), c: '#93a1ab', p: [0, 1.54, 0.02] }]),
  hedgehog: bake([
    { g: ball(0.44, 22), c: '#8a5f45', s: [1, 1.1, 0.8], p: [0, 0.5, -0.06] },
    ...Array.from({ length: 34 }, (_, i): Part => { const u = 1 - (i / 34) * 1.5, a = i * 2.4, k = Math.sqrt(1 - u * u), n = new THREE.Vector3(Math.cos(a) * k, u, Math.sin(a) * k - 0.35).normalize(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n)); return { g: cone(0.07, 0.34, 5), c: i % 2 ? '#5c3b2c' : '#a97c5c', r: [e.x, e.y, e.z], p: [n.x * 0.5, 0.52 + n.y * 0.52, n.z * 0.42 - 0.05] } }),
    { g: ball(0.31, 20), c: '#f2d5b1', s: [1, 0.95, 0.8], p: [0, 0.52, 0.26] }, { g: cone(0.11, 0.24, 12), c: '#f2d5b1', r: [1.6, 0, 0], p: [0, 0.48, 0.56] }, { g: ball(0.055, 10), c: '#2b1712', p: [0, 0.48, 0.68] },
    ...[-1, 1].flatMap((x): Part[] => [{ g: ball(0.042, 10), c: '#2b1712', p: [x * 0.12, 0.62, 0.49] }, { g: ball(0.05, 8), c: '#f5aaa0', p: [x * 0.2, 0.5, 0.45] }]),
  ]),
}
export const mound = bake([{ g: new THREE.TorusGeometry(0.66, 0.24, 10, 26), c: '#8a5d43', r: [1.57, 0, 0], s: [1, 1, 0.8] }, ...Array.from({ length: 9 }, (_, i): Part => ({ g: ball(0.13, 8), c: i % 2 ? '#7a5039' : '#9b6d50', p: [Math.sin(i * 0.7) * 0.8, 0.07, Math.cos(i * 0.7) * 0.8] }))])

/** On the hunt for a dirty dog, unless there is no towel. Faces -z. */
export const human = (shirt: string, hair: string, towel = true) => ({
  body: bake([
    { g: tube(0.23, 0.29, 0.72, 18), c: shirt, p: [0, 1.12, 0] }, { g: ball(0.24, 18), c: shirt, p: [0, 1.46, 0], s: [1.1, 0.6, 0.9] }, { g: ball(0.23, 20), c: '#f0bd95', p: [0, 1.78, 0] }, { g: ball(0.25, 20), c: hair, p: [0, 1.85, 0.05], s: [1, 0.85, 1] }, { g: ball(0.045, 8), c: '#e59a78', p: [0, 1.75, -0.23] },
    ...[-1, 1].flatMap((x): Part[] => [{ g: ball(0.028, 8), c: '#2b1712', p: [x * 0.09, 1.8, -0.2] }, { g: new THREE.CapsuleGeometry(0.07, 0.42, 4, 10), c: shirt, r: [1.1, 0, x * 0.15], p: [x * 0.31, 1.25, -0.2] }, { g: ball(0.08, 10), c: '#f0bd95', p: [x * 0.28, 1.13, -0.45] }]),
    // The towel is ready.
    ...(towel ? [{ g: box(0.66, 0.4, 0.07), c: '#8fd0dc', p: [0, 0.98, -0.5] }, { g: box(0.67, 0.06, 0.08), c: '#ffffff', p: [0, 0.87, -0.5] }] as Part[] : []),
  ]),
  leg: bake([{ g: tube(0.11, 0.1, 0.72, 12), c: '#4a5a78', p: [0, -0.36, 0] }, { g: ball(0.13, 12), c: '#e8536f', s: [0.95, 0.6, 1.5], p: [0, -0.74, -0.07] }]),
})
export const tub = bake([
  { g: new THREE.TorusGeometry(0.8, 0.13, 10, 32), c: '#ffffff', r: [1.57, 0, 0], s: [1, 1.6, 1], p: [0, 0.72, 0] }, { g: tube(0.8, 0.6, 0.65, 28), c: '#eef6f8', s: [1, 1, 1.6], p: [0, 0.38, 0] }, { g: tube(0.74, 0.74, 0.03, 28), c: '#a9e2f3', s: [1, 1, 1.6], p: [0, 0.7, 0] },
  ...Array.from({ length: 16 }, (_, i): Part => ({ g: ball(0.14 + (i % 3) * 0.05, 12), c: '#ffffff', k: 1.05, p: [Math.sin(i * 0.39) * 0.55, 0.78, Math.cos(i * 0.39) * 0.95] })),
])
