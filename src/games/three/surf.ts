import * as THREE from 'three'
import { bake, ball, box, cone, curved, solid, tube, type Part } from '../../long-dog-run/three/toon'
import type { SurfRules } from '../surf'
import { snack, spinAt, Stage, type StageOptions } from './stage'
import { palm } from './things'

const rocks = [0, 1].map((k) => bake([{ g: new THREE.DodecahedronGeometry(0.8, 1), c: '#7d7a86', s: [1, 1.1 + k * 0.4, 0.9], p: [0, 0.3, 0] }, { g: new THREE.DodecahedronGeometry(0.5, 1), c: '#93909b', p: [0.55 - k, 0.15, 0.3] }, { g: new THREE.TorusGeometry(1, 0.1, 6, 24), c: '#ffffff', r: [1.57, 0, 0], p: [0, 0.02, 0] }]))
const buoy = bake([{ g: ball(0.45, 18), c: '#e2453a', p: [0, 0.25, 0] }, { g: new THREE.TorusGeometry(0.44, 0.07, 8, 24), c: '#ffffff', r: [1.57, 0, 0], p: [0, 0.27, 0] }, { g: cone(0.22, 0.9, 12), c: '#e2453a', p: [0, 0.95, 0] }, { g: ball(0.1), c: '#ffe08a', k: 1.8, p: [0, 1.45, 0] }])
const jelly = bake([{ g: new THREE.SphereGeometry(0.5, 22, 12, 0, 6.29, 0, 1.6), c: '#e58ad0', p: [0, 0.2, 0] }, ...Array.from({ length: 8 }, (_, i): Part => ({ g: ball(0.11, 8), c: '#f6b5e4', p: [Math.sin(i * 0.785) * 0.42, 0.2, Math.cos(i * 0.785) * 0.42] })), ...[-1, 1].map((x): Part => ({ g: ball(0.055, 8), c: '#4b2d42', p: [x * 0.15, 0.4, 0.42] }))])
const ramp = bake([{ g: new THREE.CylinderGeometry(1.25, 1.25, 2.6, 24, 1, false, 0, 3.15), c: '#7fd3e2', r: [0, 0, 1.57], s: [1, 1, 1], p: [0, -0.5, 0] }, ...Array.from({ length: 9 }, (_, i): Part => ({ g: ball(0.24, 10), c: '#ffffff', p: [-1.2 + i * 0.3, 0.72, -0.1] }))])
const island = bake([{ g: ball(6, 24), c: '#efd59a', s: [1.5, 0.12, 0.8] }, { g: ball(3, 20), c: '#6fae62', s: [1.5, 0.55, 0.8], p: [0, 0.3, -0.6] }])
export const board = bake([{ g: ball(1, 30), c: '#ffd257', s: [0.42, 0.07, 1] }, { g: box(0.1, 0.02, 1.7), c: '#e8536f', p: [0, 0.065, 0] }, { g: tube(0.02, 0.1, 0.24, 8), c: '#e8536f', p: [0, -0.12, 0.8] }])
const streak = curved({ color: '#e6fafd', transparent: true, opacity: 0.8 })
const SPAN = 80

export class SurfStage extends Stage<SurfRules> {
  private rig = new THREE.Group()
  private board = solid(board)
  private sea: THREE.Mesh
  private rest: Float32Array
  private foam: { m: THREE.Mesh; z: number; x: number }[] = []
  private land: { o: THREE.Object3D; z: number }[] = []
  private wake: THREE.Mesh[] = []

  constructor(o: StageOptions<SurfRules>) {
    super(o, { sky: '#4fb3e0', low: '#fff0c9', fog: '#cdeef0', sun: '#fff0c4', shade: '#f0fbff', bounce: '#4aa0b4', near: 30, far: 105 })
    this.sea = new THREE.Mesh(new THREE.PlaneGeometry(150, 130, 60, 80).rotateX(-Math.PI / 2), curved({ color: '#2fa9c6', flatShading: true }))
    this.sea.receiveShadow = true
    this.rest = new Float32Array(this.sea.geometry.attributes.position.array)
    this.scene.add(this.sea, this.rig)
    this.rig.add(this.board, this.dog.group)
    for (let i = 0; i < 46; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9 + (i % 4) * 0.5, 0.1).rotateX(-Math.PI / 2), streak); this.scene.add(m); this.foam.push({ m, x: Math.sin(i * 7.3) * 13, z: (i / 46) * SPAN }) }
    for (let i = 0; i < 4; i++) { const g = new THREE.Group(), s = i % 2 ? 1 : -1; g.add(solid(island)); for (const [x, z] of [[-3, 0], [1, 1], [4, -0.5]]) { const p = solid(palm); p.position.set(x, 0.6, z); p.rotation.y = x; g.add(p) } g.position.x = s * (17 + (i % 3) * 3); this.scene.add(g); this.land.push({ o: g, z: i * 26 }) }
    for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), streak); this.scene.add(m); this.wake.push(m) }
  }

  protected frame(tall: boolean) { this.camera.fov = tall ? 60 : 48; this.camera.updateProjectionMatrix() }
  private swell(x: number, z: number) { return Math.sin(z * 0.42 + this.clock * 1.3) * 0.13 + Math.sin(x * 0.55 - z * 0.23 + this.clock) * 0.1 }

  protected sync() {
    const { rules: r, camera } = this, z = -r.z, p = this.sea.geometry.attributes.position
    // Move the sheet in whole squares, so its corners do not swim.
    this.sea.position.z = Math.round(z / 1.625) * 1.625 - 45
    for (let i = 0; i < p.count; i++) p.setY(i, this.swell(this.rest[i * 3], this.rest[i * 3 + 2] + this.sea.position.z))
    p.needsUpdate = true
    const y = this.swell(r.x, z), wob = r.over ? 0 : r.wobble
    this.rig.position.set(r.x, y + 0.12 + r.h, z)
    this.rig.rotation.set(r.h > 0 ? r.vh * 0.05 : Math.sin(this.clock * 2) * 0.03, -r.lean * 0.3 - r.spin, -r.lean * 0.34 + Math.sin(this.clock * 11) * wob * wob * 0.4 + (r.over ? Math.min(2.6, r.ended * 5) : 0), 'YXZ')
    this.board.scale.set(1.1, 1, r.len / 2 + 0.75)
    this.board.position.z = r.len / 2 - 0.2
    this.dog.group.position.y = 0.05
    this.pose({ len: r.len, run: 0.16 + wob * 0.3, phase: this.clock * 9 * wob, side: r.lean * 4, low: 0.12, vy: r.vh * 0.6 })
    this.rig.visible = r.safe <= 0 || this.calm || Math.sin(this.clock * 34) > -0.4
    this.each(r, r.things, (f) => (f.kind === 'sausage' || f.kind === 'bone' ? snack(f.kind) : solid(f.kind === 'rock' ? rocks[f.look < 0.5 ? 0 : 1] : f.kind === 'buoy' ? buoy : f.kind === 'jelly' ? jelly : ramp)), (m, f) => {
      const h = this.swell(f.x, -f.z)
      if (f.kind === 'sausage' || f.kind === 'bone') return spinAt(m, { x: f.x, z: -f.z }, this.clock, 0.75 + h)
      m.position.set(f.x, h + (f.kind === 'jelly' ? Math.sin(this.clock * 3 + f.look * 9) * 0.12 : 0), -f.z)
      if (f.kind === 'buoy') m.rotation.z = Math.sin(this.clock * 2 + f.look * 9) * 0.2
    })
    for (const f of this.foam) { while (f.z < r.z - 12) f.z += SPAN; f.m.position.set(f.x, this.swell(f.x, -f.z) + 0.06, -f.z) }
    for (const l of this.land) { while (l.z < r.z - 25) l.z += 104; l.o.position.z = -l.z }
    this.wake.forEach((m, i) => { const k = (this.clock * 1.6 + i / 12) % 1, s = i % 2 ? 1 : -1; m.visible = r.h <= 0 && !r.over; m.position.set(r.x + s * (0.25 + k * 1.1) - r.lean * k, y + 0.1, z + r.len * 0.6 + k * 3.4); m.scale.setScalar(1.3 * (1 - k)) })
    const tall = camera.aspect < 1
    camera.position.set(r.x * 0.62, (tall ? 4.6 : 3.7) + r.len * 0.35, z + (tall ? 5.6 : 5.4) + r.len)
    camera.lookAt(r.x * 0.75, 0.6 + r.h * 0.4, z - 5)
    this.shine(r.x, z - 4)
  }
}
