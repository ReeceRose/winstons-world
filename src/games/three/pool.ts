import * as THREE from 'three'
import { bake, ball, curved, solid, tube, type Part } from '../../long-dog-run/three/toon'
import { fences, hedges, trees } from '../../long-dog-run/three/town'
import { AIR, type PoolRules, type Toy } from '../pool'
import { Stage, type StageOptions } from './stage'
import { FOUND } from './things'

const R = 2.1
export const pool = bake([
  { g: new THREE.CylinderGeometry(R, R, 0.62, 48, 1, true), c: '#1c9aad', p: [0, 0.31, 0] },
  ...[0.1, 0.36, 0.62].map((y, i): Part => ({ g: new THREE.TorusGeometry(R, 0.13, 12, 56), c: i % 2 ? '#e9fbfb' : '#27afc2', r: [1.57, 0, 0], p: [0, y, 0] })),
  ...Array.from({ length: 12 }, (_, i): Part => ({ g: ball(0.11, 10), c: ['#ffd257', '#e8536f', '#ffffff'][i % 3], s: [1, 1, 0.4], r: [0, i * 0.524, 0], p: [Math.sin(i * 0.524) * (R + 0.1), 0.36, Math.cos(i * 0.524) * (R + 0.1)] })),
])
const TOYS = [FOUND.duck, FOUND.tennis, FOUND.star, bake([{ g: ball(0.28, 18), c: '#e8536f', p: [0, 0.28, 0] }, { g: tube(0.285, 0.285, 0.14, 20), c: '#fff4dc', p: [0, 0.28, 0] }])]
const FRONT = { x: 0, z: 1.05 }

export class PoolStage extends Stage<PoolRules> {
  private water: THREE.Mesh
  private goal: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  private rings = new Map<Toy, THREE.Mesh>()
  private flash = 0

  constructor(o: StageOptions<PoolRules>) {
    super(o, undefined, 'hero')
    this.ground('#86ba58')
    this.put(pool, 0, 0)
    this.water = new THREE.Mesh(new THREE.CircleGeometry(R, 48).rotateX(-Math.PI / 2), curved({ color: '#7fd6ea' }))
    this.water.position.y = 0.4; this.water.receiveShadow = true
    this.goal = this.hoop('#ffffff', 0.05)
    this.scene.add(this.water, this.goal)
    for (let i = -3; i < 4; i++) { this.put(fences[0], i * 8, -4.6, Math.PI / 2, 1, false); this.put(hedges[0], i * 8, -5.6, Math.PI / 2); this.put(trees[(i + 4) % 3][0], i * 4.4, -8.5, i, 1.15) }
  }

  private hoop(color: string, thick: number) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.5, thick, 10, 44).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, depthTest: false, fog: false }))
    m.renderOrder = 4
    m.position.set(FRONT.x, 0.45, FRONT.z)
    return m
  }

  protected frame(tall: boolean) {
    const { camera } = this
    camera.position.set(0, tall ? 4.6 : 3.3, tall ? 9.6 : 7.4)
    camera.fov = tall ? 36 : 38
    if (tall) camera.position.multiplyScalar(Math.max(1, 0.62 / camera.aspect))
    camera.updateProjectionMatrix()
    camera.lookAt(0, tall ? 0.95 : 1.15, 0)
  }

  protected sync(dt: number) {
    const { rules: r, dog } = this, hop = Math.sin(Math.max(0, r.splash) * Math.PI) * 0.3, bob = Math.abs(Math.sin(r.beat * Math.PI / 2)) * 0.05
    // Turned a little to the side, so all of him shows.
    dog.group.rotation.y = Math.PI - 0.75
    dog.group.position.set(-0.55, 0.12 + hop + bob, 0.45)
    this.pose({ len: 1.5, run: r.splash * 0.7, phase: this.clock * 20, vy: hop * 6, pose: 0.7, glance: -0.7 })
    this.flash = Math.max(0, this.flash - dt * 4)
    this.water.scale.setScalar(1 + r.splash * 0.01)
    for (const n of r.toys) if (n.hit && n.hit !== 'miss' && this.clock - n.hitAt < 0.05) this.flash = 1
    this.goal.scale.setScalar(1 + this.flash * 0.2)
    this.goal.material.color.set(this.flash > 0.2 ? '#ffd34d' : '#ffffff')

    const near = r.toys.filter((n) => r.t > n.at - AIR && r.t < (n.hit === 'miss' || !n.hit ? n.at + 0.7 : n.hitAt + 0.7))
    this.each(r, near, (n) => { const m = solid(TOYS[n.look]); m.scale.setScalar(1.25); return m }, (m, n) => {
      const k = (r.t - (n.at - AIR)) / AIR, from = n.side < 0 ? -4.2 : 4.2
      if (n.hit && n.hit !== 'miss') { const s = r.t - n.hitAt; m.position.set(FRONT.x + n.side * s * 4.5, 0.5 + s * 5.5 - s * s * 9, FRONT.z - s * 1.8); m.rotation.z = s * 9; m.scale.setScalar(1.25 * Math.max(0, 1 - s / 0.7)); return }
      if (k < 1) { m.position.set(from * (1 - k), 0.45 + 4 * 2.5 * k * (1 - k) + (1 - k) * 1.2, FRONT.z); m.rotation.z = k * 6 * Math.sign(-from) } else { m.position.set(FRONT.x, 0.45 - (r.t - n.at) * 1.4, FRONT.z); m.rotation.z = 0 }
    })
    for (const n of near) {
      let h = this.rings.get(n)
      if (!h && !n.hit) { h = this.hoop('#e8536f', 0.028); this.rings.set(n, h); this.scene.add(h) }
      if (!h) continue
      const left = (n.at - r.t) / AIR
      h.scale.setScalar(1 + Math.max(0, left) * 1.9)
      ;(h.material as THREE.Material).opacity = Math.min(1, (1 - left) * 1.6)
    }
    for (const [n, h] of this.rings) if (n.hit || !near.includes(n)) { this.scene.remove(h); h.geometry.dispose(); this.rings.delete(n) }
  }
}
