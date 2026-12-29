import * as THREE from 'three'
import { LANE, RAMP, ROOF, VAN } from '../layout'
import { bake, ball, box, cone, tube, type Part } from './toon'
import { gift, snowman } from './town'

function vanGeo(color: string, theme: number) {
  const L = VAN
  return bake([
    { g: box(1.95, 1.4, L), c: color, p: [0, 1.0, -L / 2] },
    { g: box(2.0, 0.08, L), c: '#fff4dc', p: [0, ROOF - 0.04, -L / 2] },
    { g: box(1.7, 0.5, 0.06), c: '#29414f', p: [0, 1.28, 0.02] },
    { g: box(1.98, 0.16, 0.12), c: '#3b3b4a', p: [0, 0.4, 0.03] },
    { g: ball(0.14), c: '#ffeaa0', k: theme ? 2 : 1.1, p: [-0.7, 0.72, 0] }, { g: ball(0.14), c: '#ffeaa0', k: theme ? 2 : 1.1, p: [0.7, 0.72, 0] },
    { g: box(1.99, 0.18, L * 0.96), c: '#fff4dc', p: [0, 0.85, -L / 2] },
    ...(theme === 2 ? [
      { g: box(2.12, 0.16, L + 0.1), c: '#ffffff', p: [0, ROOF - 0.02, -L / 2] }, ...Array.from({ length: 5 }, (_, i): Part => ({ g: ball(0.2, 10), c: '#ffffff', s: [1.2, 0.75, 0.7], p: [-0.84 + i * 0.42, ROOF - 0.06 - (i % 2) * 0.05, 0.02] })),
      { g: new THREE.TorusGeometry(0.21, 0.075, 8, 18), c: '#2f7a55', p: [0, 0.75, 0.08] }, { g: ball(0.08, 8), c: '#ffe08a', s: [1.6, 0.8, 0.8], p: [0, 0.56, 0.14] },
    ] satisfies Part[] : []),
    ...[-1, 1].flatMap((x) => [1.2, L - 1.2].map((z): Part => ({ g: tube(0.36, 0.36, 0.28), c: '#2a2630', r: [0, 0, Math.PI / 2], p: [x * 0.86, 0.36, -z] }))),
  ])
}

const pole = (x: number, c: string): Part => ({ g: tube(0.07, 0.07, 2.3, 8), c, p: [x, 1.15, -0.2] })
/** Something to run under. It hangs just above a flattened dachshund. */
const ghosts = bake([
  pole(-1.05, '#4d3a4e'), pole(1.05, '#4d3a4e'), { g: box(2.2, 0.05, 0.05), c: '#4d3a4e', p: [0, 2.2, -0.2] },
  ...[-0.68, 0, 0.68].flatMap((x, i): Part[] => {
    const y = i === 1 ? 1.62 : 1.68
    return [
      { g: ball(0.29, 14), c: '#fbf6ff', p: [x, y + 0.22, -0.2] }, { g: tube(0.29, 0.34, 0.62, 14), c: '#fbf6ff', p: [x, y - 0.1, -0.2] },
      ...[0, 1, 2, 3, 4].map((j): Part => ({ g: ball(0.11, 8), c: '#efe6fa', s: [1, 1.2, 1], p: [x + Math.cos(j * 0.8) * 0.26, y - 0.42, -0.2 + Math.sin(j * 0.8) * 0.26] })),
      ...[-0.1, 0.1].map((dx): Part => ({ g: ball(0.05, 8), c: '#32243c', s: [1, 1.5, 0.6], p: [x + dx, y + 0.22, 0.07] })), { g: ball(0.055, 8), c: '#32243c', s: [1, 1.2, 0.6], p: [x, y + 0.02, 0.09] },
    ]
  }),
  ...[-1.05, 1.05].map((x): Part => ({ g: ball(0.15, 10), c: '#ff9a3c', k: 1.8, p: [x, 2.38, -0.2] })),
])
const candyGate = bake([
  ...[-1.05, 1.05].flatMap((x) => Array.from({ length: 10 }, (_, i): Part => ({ g: tube(0.085, 0.085, 0.24, 10), c: i % 2 ? '#d8342f' : '#ffffff', p: [x, 0.12 + i * 0.235, -0.2] }))),
  { g: box(2.3, 0.14, 0.3), c: '#ffffff', p: [0, 2.42, -0.2] }, { g: ball(0.2, 10), c: '#ffffff', s: [6, 0.7, 1], p: [0, 2.48, -0.2] },
  { g: box(1.86, 0.9, 0.06), c: '#c92f35', p: [0, 1.52, -0.22] }, { g: box(1.86, 0.1, 0.08), c: '#ffe08a', p: [0, 1.1, -0.21] },
  ...Array.from({ length: 12 }, (_, i): Part => ({ g: new THREE.IcosahedronGeometry(0.17, 1), c: i % 2 ? '#2f7a55' : '#276a49', p: [-0.95 + i * 0.173, 2.2 - Math.sin((i / 11) * Math.PI) * 0.22, -0.12] })),
  ...Array.from({ length: 7 }, (_, i): Part => ({ g: ball(0.075, 8), c: ['#ffc845', '#ff5d52', '#5fb0ff', '#ffffff'][i % 4], k: 1.9, p: [-0.84 + i * 0.28, 2.1 - Math.sin(((i + 0.5) / 7) * Math.PI) * 0.22, 0.06] })),
  { g: new THREE.OctahedronGeometry(0.2), c: '#ffd257', k: 1.5, p: [0, 1.62, -0.12] },
])
const lantern = (x: number, r: number): Part[] => [
  ...[-1, 0, 1].map((i): Part => ({ g: ball(r, 14), c: i ? '#e27a26' : '#f08c33', s: [0.75, 0.85, 1], p: [x + i * r * 0.32, r * 0.8, -0.35] })), { g: tube(0.03, 0.05, 0.14, 6), c: '#5b6b35', p: [x, r * 1.72, -0.35] },
  ...[-1, 1].map((k): Part => ({ g: cone(r * 0.2, r * 0.32, 3), c: '#ffd34d', k: 2, p: [x + k * r * 0.34, r * 1.02, -0.35 + r * 0.93] })), { g: box(r * 0.8, r * 0.17, 0.05), c: '#ffd34d', k: 2, p: [x, r * 0.55, -0.35 + r * 0.96] },
]
const hay = bake([
  { g: box(1.7, 0.62, 0.62), c: '#e2b04e', p: [0, 0.31, -0.35] }, ...[-0.45, 0.45].map((x): Part => ({ g: box(0.07, 0.64, 0.64), c: '#9c5b34', p: [x, 0.31, -0.35] })),
  ...lantern(0, 0.22).map((p): Part => ({ ...p, p: [p.p![0], p.p![1] + 0.6, p.p![2]] })),
])

/** How big the rolling things are, from their middle. */
export const ROLLER = 0.46
const rollers = [
  // A beach ball, a pumpkin and a snowball, each marked so the rolling shows.
  bake([{ g: ball(ROLLER, 18), c: '#fff4dc' }, ...[0, 1, 2].map((i): Part => ({ g: new THREE.TorusGeometry(ROLLER - 0.05, 0.085, 8, 24), c: ['#cf3b2e', '#1c94a6', '#f2b63a'][i], r: [0, (i * Math.PI) / 3, 0] }))]),
  bake([
    ...[0, 1, 2, 3, 4, 5].map((i): Part => ({ g: ball(ROLLER * 0.62, 12), c: i % 2 ? '#e27a26' : '#f08c33', s: [1, 1.4, 1], p: [Math.cos((i * Math.PI) / 3) * 0.17, 0, Math.sin((i * Math.PI) / 3) * 0.17] })),
    { g: tube(0.05, 0.07, 0.2, 6), c: '#5b6b35', p: [0, ROLLER - 0.02, 0] },
  ]),
  bake([{ g: ball(ROLLER, 16), c: '#ffffff' }, ...[0, 1, 2, 3, 4].map((i): Part => ({ g: ball(0.13, 8), c: '#c3d3ee', p: [Math.cos(i * 1.257) * 0.36, Math.sin(i * 1.257) * 0.36, 0.14] }))]),
]

/** Geometry for everything he can hit or eat. The front face sits at z = 0. */
export const PROPS = {
  /** One list per theme. */
  vans: [['#a63d2a', '#1c94a6', '#e2a53a'], ['#7a3f78', '#c4572e', '#2c6f86'], ['#c92f35', '#2f7a55', '#f1dcc0']].map((l, theme) => l.map((c) => vanGeo(c, theme))),
  ramp: (() => {
    const parts: Part[] = [{ g: box(1.8, 0.12, Math.hypot(RAMP, ROOF)), c: '#c08a55', r: [Math.atan2(ROOF, RAMP), 0, 0], p: [0, ROOF / 2 - 0.05, RAMP / 2] }]
    for (let i = 1; i < 7; i++) parts.push({ g: box(1.7, 0.06, 0.1), c: '#8a5a3b', r: [Math.atan2(ROOF, RAMP), 0, 0], p: [0, (ROOF * i) / 7 + 0.03, RAMP - (RAMP * i) / 7] })
    return bake(parts)
  })(),
  jump: [
  [bake([-0.62, 0, 0.62].flatMap((x, i): Part[] => [
    { g: tube(0.29, 0.2, 0.42), c: '#b9552f', p: [x, 0.21, -0.3] }, { g: tube(0.32, 0.32, 0.1), c: '#d0683f', p: [x, 0.42, -0.3] },
    { g: ball(0.23), c: ['#f2a5b5', '#ffe08a', '#ee7f97'][i], p: [x, 0.6, -0.3] },
  ])),
  bake([-0.5, 0.5].flatMap((x, i): Part[] => [
    { g: tube(0.23, 0.32, 0.4), c: i ? '#3a6ea5' : '#14724d', p: [x, 0.2, -0.3] }, { g: ball(0.21), c: '#f0bd95', p: [x, 0.48, -0.3] },
    { g: cone(0.18, 0.32), c: '#fff', r: [Math.PI, 0, 0], p: [x, 0.32, -0.14] }, { g: cone(0.23, 0.42), c: '#cf3b2e', p: [x, 0.75, -0.3] },
  ]))],
  [bake([...lantern(-0.6, 0.36), ...lantern(0.05, 0.3), ...lantern(0.65, 0.38)]), hay],
  [bake([...gift(-0.55, -0.35, 0.62, '#cf3b2e', '#ffe08a'), ...gift(0.1, -0.35, 0.48, '#2f8f7c', '#ffffff'), ...gift(0.65, -0.35, 0.56, '#f2b63a', '#c92f35')]), bake([...snowman(-0.5, -0.35, 0.86), ...snowman(0.5, -0.35, 0.86)])],
  ],
  duck: [bake([
    { g: tube(0.07, 0.07, 2.3, 8), c: '#6b4a3a', p: [-1.05, 1.15, -0.2] }, { g: tube(0.07, 0.07, 2.3, 8), c: '#6b4a3a', p: [1.05, 1.15, -0.2] },
    { g: box(2.2, 0.05, 0.05), c: '#fff4dc', p: [0, 2.2, -0.2] },
    { g: box(0.62, 1.25, 0.07), c: '#cf3b2e', p: [-0.63, 1.56, -0.2] }, { g: box(0.62, 1.3, 0.07), c: '#fffaf0', p: [0.02, 1.53, -0.2] }, { g: box(0.6, 1.22, 0.07), c: '#1c94a6', p: [0.66, 1.57, -0.2] },
    { g: box(0.62, 0.14, 0.08), c: '#fff4dc', p: [-0.63, 1.4, -0.2] }, { g: box(0.6, 0.14, 0.08), c: '#fff4dc', p: [0.66, 1.4, -0.2] },
  ]), ghosts, candyGate],
  roller: rollers,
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
