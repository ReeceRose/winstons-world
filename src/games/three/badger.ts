import * as THREE from 'three'
import { bake, solid, type Part } from '../../long-dog-run/three/toon'
import { fences, hedges, trees } from '../../long-dog-run/three/town'
import { HOLES, type BadgerRules } from '../badger'
import { decal, disc, Stage, type StageOptions } from './stage'
import { badgers, mound } from './things'

const link = bake([{ g: new THREE.CapsuleGeometry(0.16, 0.5, 6, 14), c: '#b84a33', r: [1.57, 0, 0], p: [0, 0.16, 0] }, { g: new THREE.CapsuleGeometry(0.05, 0.36, 4, 8), c: '#d9705a', r: [1.57, 0, 0], p: [-0.04, 0.29, 0] } as Part])

export class BadgerStage extends Stage<BadgerRules> {
  private stash: THREE.Mesh[] = []
  private cursor = decal(new THREE.RingGeometry(0.98, 1.1, 40).rotateX(-Math.PI / 2), '#fff4dc')

  constructor(o: StageOptions<BadgerRules>) {
    super(o)
    this.ground('#7fb455')
    for (const h of HOLES) {
      this.put(mound, h.x, h.z)
      const dark = decal(disc(0.6), '#21120e'); dark.position.set(h.x, 0.02, h.z); this.scene.add(dark)
    }
    for (let i = 0; i < 5; i++) this.stash.push(this.put(link, -2.9 + (i % 3) * 0.42 + (i > 2 ? 0.21 : 0), 5.9, 0, 1, true, i > 2 ? 0.28 : 0))
    for (const side of [-1, 1]) for (let i = -2; i < 3; i++) { this.put(fences[0], side * 4.9, i * 8, 0, 1, false); this.put(trees[(i + 5) % 3][0], side * 7.4, i * 5, i) }
    for (let i = -2; i < 3; i++) { this.put(hedges[0], i * 8, -6.4, Math.PI / 2); this.put(trees[(i + 4) % 3][0], i * 4.6, -9, i, 1.2) }
    this.scene.add(this.cursor)
  }
  protected frame(tall: boolean) { this.cover(-3.9, 3.9, -5.2, 7.2, tall ? 1.35 : 1.1) }
  protected sync() {
    const { rules: r, dog } = this, d = r.dog, hop = d.k < 1 ? Math.sin(d.k * Math.PI) : 0
    dog.group.position.set(d.x, hop * 0.7, d.z)
    dog.group.rotation.y = d.heading
    this.pose({ len: 1.15, phase: this.clock * 16, run: hop, air: hop > 0.2, pose: 0 })
    this.stash.forEach((m, i) => { m.visible = i < r.sausages })
    const c = HOLES[r.cursor]
    this.cursor.visible = r.keys; this.cursor.position.set(c.x, 0.06, c.z)
    this.each(r, r.pops, (p) => solid(badgers[p.kind]), (m, p) => {
      const h = HOLES[p.hole], up = p.out ? 1 - p.outT / 0.35 : Math.min(1, p.t / 0.18)
      m.position.set(h.x + (p.out === 'booped' ? Math.sin(p.outT * 50) * 0.06 : 0), -1.55 + up * 1.6, h.z)
      const squash = p.out === 'booped' ? 0.75 : 1 + Math.sin(this.clock * 7 + p.hole) * 0.025
      m.scale.set(2 - squash, squash, 2 - squash)
      m.rotation.z = Math.sin(this.clock * 3 + p.hole) * 0.06
      // Below ground it would show through the lawn's edge.
      m.visible = up > 0.03
    })
  }
}
