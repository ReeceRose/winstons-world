import * as THREE from 'three'
import { curved, solid } from '../../long-dog-run/three/toon'
import { fences, heaps, hedges, trees } from '../../long-dog-run/three/town'
import { LeafRules } from '../leaf'
import { AUTUMN, Stage, type StageOptions } from './stage'

const LEN = 1.7
const dotMat = curved({ color: '#fff4dc' })

export class LeafStage extends Stage<LeafRules> {
  private pivot = new THREE.Group()
  private pile = solid(heaps[0])
  private oldPile = solid(heaps[0])
  private dots: THREE.Mesh[] = []
  private bar = new THREE.Group()
  private fill: THREE.Mesh
  private props: { o: THREE.Object3D; x: number }[] = []
  private lawn: THREE.Mesh
  private left = -2
  private right = 9
  private lastX = -99

  constructor(o: StageOptions<LeafRules>) {
    super(o, AUTUMN)
    this.lawn = this.ground('#86ba58')
    this.pivot.add(this.dog.group)
    this.scene.add(this.pivot, this.pile, this.oldPile, this.bar)
    this.oldPile.visible = false
    for (let i = 0; i < 12; i++) {
      for (const [g, z, turn, size] of [[fences[0], -3.4, Math.PI / 2, 1], [hedges[0], -4.4, Math.PI / 2, 1], [trees[i % 3][0], -7 - (i % 2) * 2, i, 1.15]] as const) this.props.push({ o: this.put(g, i * 8, z, turn, size), x: i * 8 + (z < -6 ? 3 : 0) })
    }
    for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), dotMat); this.dots.push(m); this.scene.add(m) }
    // The wind-up bar floats over his head.
    const flat = (w: number, h: number, c: string, z: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, toneMapped: false, fog: false })); m.position.z = z; m.renderOrder = 5 + z; this.bar.add(m); return m }
    flat(2.3, 0.42, '#4b2d22', 0); flat(2.16, 0.28, '#fff4dc', 0.01)
    this.fill = flat(2.16, 0.28, '#e2553c', 0.02)
  }

  protected frame() { this.camera.fov = 34; this.camera.updateProjectionMatrix() }

  protected sync(dt: number) {
    const { rules: r, camera } = this, flying = r.phase === 'fly'
    const crouch = r.phase === 'wind' ? r.power : 0
    const sunk = r.phase === 'landed' && r.puff > 0
    this.pivot.position.set(r.x, r.y + 0.55 - (sunk ? 0.1 : 0), 0)
    this.pivot.rotation.z = flying ? -r.spin + Math.atan2(r.vy, r.vx) * 0.45 : 0
    const { group } = this.dog
    group.rotation.y = -Math.PI / 2
    group.position.set(LEN / 2, -0.55, 0)
    this.pose({ len: LEN, air: flying, vy: r.vy * 0.5, low: crouch * 0.6 + (r.phase === 'landed' && !sunk ? 0.9 : 0), run: crouch * 0.3, phase: this.clock * 30 * crouch, pose: r.phase === 'ready' || sunk ? 0.8 : 0, glance: 2 })

    if (r.pile.x !== this.lastX) { if (this.lastX > -99) { this.oldPile.visible = true; this.oldPile.position.copy(this.pile.position); this.oldPile.scale.copy(this.pile.scale) } this.lastX = r.pile.x }
    const squash = r.puff > 0 ? 1 - Math.sin(Math.min(1, (1.25 - r.puff) * 4) * Math.PI) * 0.5 : 1
    // The heap is about 0.75 m wide each way at normal size.
    this.pile.position.set(r.pile.x, 0, 0); this.pile.scale.set(r.pile.half / 0.8, 2.7 * squash, 1.7)
    this.bar.visible = r.phase === 'wind'
    this.fill.scale.x = Math.max(0.001, r.power); this.fill.position.x = -1.08 * (1 - r.power)
    this.bar.position.set(r.x, 2.3, 0.6)
    const reach = LeafRules.reach(r.power), v = LeafRules.speed(r.power)
    this.dots.forEach((d, i) => {
      d.visible = r.phase === 'wind' && r.hint
      const k = (i + 1) / 14, t = (k * reach) / (v * Math.cos(0.92))
      d.position.set(r.x + k * reach, 0.5 + v * Math.sin(0.92) * t - 7 * t * t, 0)
    })

    // Keep both Winston and the pile in the picture.
    const e = 1 - Math.exp(-dt * 4)
    this.left += (Math.min(r.x, r.pile.x) - 1.9 - this.left) * e
    this.right += (Math.max(r.pile.x + r.pile.half, r.x) + 0.9 - this.right) * e
    const wide = this.right - this.left, mid = (this.left + this.right) / 2, tall = camera.aspect < 1
    const far = Math.max(tall ? 11 : 9, wide / 2 / (Math.tan((camera.fov * Math.PI) / 360) * camera.aspect))
    camera.position.set(mid, far * (tall ? 0.3 : 0.2) + 0.6, far)
    camera.lookAt(mid, tall ? 1.7 : 1.9, 0)
    this.lawn.position.x = mid
    this.shine(mid, 0)
    for (const p of this.props) { while (p.x < mid - 48) p.x += 96; p.o.position.x = p.x }
  }
}
