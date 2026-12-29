import * as THREE from 'three'
import { bake, solid, tube, type Part } from '../../long-dog-run/three/toon'
import { fences, heaps, hedges, trees } from '../../long-dog-run/three/town'
import { HALF, type FetchRules } from '../fetch'
import { AUTUMN, decal, disc, Stage, type StageOptions } from './stage'
import { FOUND, gull, pup } from './things'

const pups = [pup('#f0ddbb', '#c98b52'), pup('#4a4650', '#f1ece2'), pup('#c98b52', '#8a5636')]
export const launcher = bake([{ g: tube(0.05, 0.06, 1.5, 10), c: '#ef7d22', r: [0.5, 0, 0], p: [0, -0.75, 0.42] }, { g: new THREE.TorusGeometry(0.24, 0.05, 8, 20, 4), c: '#ef7d22', r: [0, 1.57, 0.6], p: [0, 0.05, 0] } as Part])
/** Centred, so that it rolls on the spot. */
const tennis = FOUND.tennis.clone().translate(0, -0.24, 0)
const SIZE = 1.25
const SPAN = 96

export class FetchStage extends Stage<FetchRules> {
  private ball = solid(tennis)
  private stick = solid(launcher)
  private target = decal(new THREE.RingGeometry(0.62, 0.8, 40).rotateX(-Math.PI / 2), '#fff4dc', 0.9)
  private shade = decal(disc(0.22), '#3f5a2e', 0.5)
  private bird = new THREE.Group()
  private wings: THREE.Mesh[]
  private props: { o: THREE.Object3D; z: number }[] = []
  private lawn: THREE.Mesh
  private camZ = 0
  private high = 0

  constructor(o: StageOptions<FetchRules>) {
    super(o, { ...AUTUMN, near: 30, far: 95 })
    this.lawn = this.ground('#86ba58')
    const prop = (g: THREE.BufferGeometry, x: number, z: number, turn = 0, size = 1, shadow = true) => this.props.push({ o: this.put(g, x, 0, turn, size, shadow), z })
    for (let i = 0; i < SPAN / 8; i++) {
      const stripe = decal(new THREE.PlaneGeometry(HALF * 2 + 1.4, 4, 1, 4).rotateX(-Math.PI / 2), '#93c564')
      this.scene.add(stripe); this.props.push({ o: stripe, z: i * 8 })
      for (const s of [-1, 1]) {
        prop(fences[0], s * 5.4, i * 8, 0, 1, false)
        if ((i + s) % 2) prop(hedges[0], s * 6.4, i * 8)
        prop(trees[(i + s + 3) % 3][0], s * (8 + (i % 3)), i * 8 + s * 2, i, 1 + (i % 2) * 0.2)
        if ((i + s) % 3 === 0) prop(heaps[0], s * 4.7, i * 8 + 3, i, 0.8)
      }
    }
    this.ball.scale.setScalar(SIZE)
    this.wings = gull.wings.map((w) => solid(w))
    this.bird.add(solid(gull.body), ...this.wings)
    this.scene.add(this.ball, this.stick, this.target, this.shade, this.bird)
  }

  protected frame(tall: boolean) { this.camera.fov = tall ? 58 : 46; this.camera.updateProjectionMatrix() }

  protected sync(dt: number) {
    const { rules: r, dog, camera } = this, b = r.ball
    dog.group.position.set(r.x, 0, -r.z)
    dog.group.rotation.y = r.phase === 'caught' ? 0 : -r.side * 0.035
    const pace = Math.min(1, r.v / 9)
    this.pose({ len: 1.6, phase: r.gait, run: pace * 0.95, side: r.side * 0.5, pose: r.phase === 'aim' ? 0.5 : 0, glance: -1 })
    this.ball.position.set(b.x, Math.max(b.y, 0.24 * SIZE), -b.z)
    if (r.phase === 'chase') this.ball.rotation.x -= dt * b.vz * 0.8
    this.stick.visible = r.phase === 'aim'
    this.stick.position.set(b.x, b.y, -b.z)
    this.shade.position.set(b.x, 0.02, -b.z)
    this.target.visible = !!r.land && r.phase === 'chase'
    if (r.land) { this.target.position.set(r.land.x, 0.04, -r.land.z); this.target.scale.setScalar(1 + Math.sin(this.clock * 8) * 0.08) }
    this.bird.visible = !!r.gull
    if (r.gull) { this.bird.position.set(r.gull.x, r.gull.y, -r.gull.z); this.bird.rotation.y = r.gull.has ? Math.PI : Math.atan2(b.x - r.gull.x, r.gull.z - b.z); this.wings.forEach((w, i) => { w.rotation.z = Math.sin(this.clock * 13) * 0.5 * (i ? 1 : -1) }) }
    this.each(r, r.hazards, (h) => {
      if (h.kind === 'dog') return solid(pups[Math.floor(h.look * 3) % 3])
      const g = new THREE.Group(), edge = decal(disc(0.95), '#7a6a4c'), wet = decal(disc(0.8), '#6fc0dc')
      wet.position.y = 0.01; g.add(edge, wet)
      return g
    }, (m, h) => { m.position.set(h.x, 0.02 + (h.kind === 'dog' ? Math.abs(Math.sin(this.clock * 5 + h.look * 9)) * 0.08 : 0), -h.z) })

    this.camZ += (r.z - this.camZ) * (1 - Math.exp(-dt * 7))
    const tall = camera.aspect < 1
    // Lean back to keep a high ball in view.
    const up = r.phase === 'chase' ? Math.max(0, b.y - 1.5) : 0
    this.high += (up - this.high) * (1 - Math.exp(-dt * 5))
    const h = this.high
    camera.position.set(r.x * 0.5, (tall ? 5.2 : 4) + h * 0.2, -this.camZ + (tall ? 8 : 7.6) + h * 0.6)
    camera.lookAt(r.x * 0.5, 0.9 + h * 0.4, -this.camZ - 6)
    this.lawn.position.z = -this.camZ - 40
    for (const p of this.props) { while (p.z < this.camZ - 14) p.z += SPAN; p.o.position.z = -p.z }
    this.shine(0, -this.camZ - 5)
  }
}
