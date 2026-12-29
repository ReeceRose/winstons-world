import * as THREE from 'three'
import { solid, bake, box, tube, type Part } from '../../long-dog-run/three/toon'
import { fences, trees, hedges } from '../../long-dog-run/three/town'
import { BALL, GOAL, PITCH, type BallRules, type ObstacleKind } from '../ball'
import { AUTUMN, decal, disc, snack, spinAt, Stage, type StageOptions } from './stage'
import { bush, cat, football, gnome, pot } from './things'

const SHAPE: Record<ObstacleKind, THREE.BufferGeometry> = { pot, gnome, cat, bush }
export const net = (() => {
  const parts: Part[] = [], w = GOAL, d = 1.5, h = 1.45
  for (const x of [-w, w]) parts.push({ g: tube(0.09, 0.09, h, 12), c: '#ffffff', p: [x, h / 2, 0] }, { g: tube(0.05, 0.05, d, 8), c: '#ffffff', r: [1.57, 0, 0], p: [x, 0.05, -d / 2] })
  parts.push({ g: tube(0.09, 0.09, w * 2 + 0.18, 12), c: '#ffffff', r: [0, 0, 1.57], p: [0, h, 0] })
  for (let i = 0; i <= 10; i++) parts.push({ g: box(0.025, h, 0.025), c: '#eef4f4', p: [-w + (i / 10) * w * 2, h / 2, -d] })
  for (let i = 0; i <= 5; i++) { parts.push({ g: box(w * 2, 0.025, 0.025), c: '#eef4f4', p: [0, (i / 5) * h, -d] }); for (const x of [-w, w]) parts.push({ g: box(0.025, 0.025, d), c: '#eef4f4', p: [x, (i / 5) * h, -d / 2] }) }
  return bake(parts)
})()

export class BallStage extends Stage<BallRules> {
  private ball = solid(football(BALL))
  private roll = new THREE.Quaternion()

  constructor(o: StageOptions<BallRules>) {
    super(o, AUTUMN)
    this.ground('#86ba58')
    for (let i = 0; i < 7; i++) if (i % 2 === 0) { const s = decal(new THREE.PlaneGeometry(PITCH.x * 2 + 0.7, 2.05).rotateX(-Math.PI / 2), '#93c564'); s.position.set(0, 0, -6.15 + i * 2.05); this.scene.add(s) }
    const line = (w: number, d: number, x: number, z: number) => { const m = decal(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), '#f3f7e2'); m.position.set(x, 0.01, z); this.scene.add(m) }
    const X = PITCH.x + 0.35, Z = PITCH.z + 0.35
    line(X * 2, 0.1, 0, Z); line(X * 2, 0.1, 0, -Z); line(0.1, Z * 2, X, 0); line(0.1, Z * 2, -X, 0); line(X * 2, 0.08, 0, 0)
    const ring = decal(new THREE.RingGeometry(1.22, 1.3, 48).rotateX(-Math.PI / 2), '#f3f7e2'); ring.position.y = 0.01; this.scene.add(ring)
    this.put(net, 0, -Z)
    for (const side of [-1, 1]) for (let i = -2; i < 3; i++) { this.put(fences[0], side * (X + 0.7), i * 8, 0, 1, false); this.put(trees[(i + 5) % 3][0], side * (X + 3.4 + (i % 2)), i * 6 - 2, i) }
    for (let i = -2; i < 3; i++) { this.put(hedges[0], i * 8, -Z - 2.9, Math.PI / 2); this.put(trees[(i + 4) % 3][0], i * 5, -Z - 6, i, 1.1) }
    this.scene.add(this.ball)
  }

  protected frame(tall: boolean) { this.cover(-PITCH.x - 0.6, PITCH.x + 0.6, -PITCH.z - 1.5, PITCH.z + 0.6, tall ? 1.9 : 1.5) }

  protected sync(dt: number) {
    const { ball: b, things, sausages, dog } = this.rules
    this.walk(dog)
    const v = Math.hypot(b.vx, b.vz)
    if (v > 0.01) this.ball.quaternion.premultiply(this.roll.setFromAxisAngle(new THREE.Vector3(b.vz / v, 0, -b.vx / v), (v * dt) / BALL))
    this.ball.position.set(b.x, BALL, b.z)
    this.each(this.rules, things, (o) => solid(SHAPE[o.kind]), (m, o) => { m.position.set(o.x, 0, o.z); const k = Math.sin(o.jolt * 22) * o.jolt; m.rotation.z = k * 0.35; m.scale.y = 1 + k * 0.2 + (o.kind === 'cat' ? Math.sin(this.clock * 2) * 0.03 : 0) })
    this.each(this.roll, this.rules.mud, (m) => decal(disc(m.r), '#8a6344'), (d, m) => d.position.set(m.x, 0.015, m.z))
    this.each(this.ball, sausages, () => snack('sausage'), (m, s) => spinAt(m, s, this.clock))
  }
}
