import * as THREE from 'three'
import { bake, ball, curved, solid, type Part } from '../../long-dog-run/three/toon'
import { BeachRules, CELL, COLS, ROWS, type Cell } from '../beach'
import { decal, disc, Stage, SUNNY, type StageOptions } from './stage'
import { bucket, crab, FOUND, palm, parasol } from './things'

const rim = bake(Array.from({ length: 12 }, (_, i): Part => ({ g: ball(0.17, 8), c: i % 2 ? '#f3dca4' : '#e6c98a', s: [1, 0.6, 1], p: [Math.sin(i * 0.524) * 0.5, 0.03, Math.cos(i * 0.524) * 0.5] })))
const wet = decal(disc(0.46), '#a97f4f').material as THREE.Material

export class BeachStage extends Stage<BeachRules> {
  private holes = new Map<Cell, THREE.Group>()
  private sea: THREE.Mesh
  private foam: THREE.Mesh
  private damp: THREE.Mesh

  constructor(o: StageOptions<BeachRules>) {
    super(o, { ...SUNNY, bounce: '#c9ab74' })
    this.ground('#efd59a')
    // Lines in the sand mark out the patch.
    const X = (COLS / 2) * CELL, Z = (ROWS / 2) * CELL
    const grid = curved({ color: '#e4c684' })
    for (let c = 0; c <= COLS; c++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.05, Z * 2).rotateX(-Math.PI / 2), grid); m.position.set(-X + c * CELL, 0, 0); this.scene.add(m) }
    for (let r = 0; r <= ROWS; r++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(X * 2, 0.05).rotateX(-Math.PI / 2), grid); m.position.set(0, 0, -Z + r * CELL); this.scene.add(m) }
    for (const c of o.rules.cells) {
      const g = new THREE.Group(), pit = new THREE.Mesh(disc(0.46), wet)
      pit.position.y = 0.012
      g.add(pit, solid(rim)); g.position.set(c.x, 0, c.z); g.visible = false
      this.holes.set(c, g); this.scene.add(g)
    }
    const flat = (color: string, y: number, opacity: number, depth: number) => {
      // The water's edge is wavy, and sits at z = 0 so the whole sheet can slide.
      const g = new THREE.PlaneGeometry(90, depth, 90, 20).rotateX(-Math.PI / 2).translate(0, 0, -depth / 2), p = g.attributes.position
      for (let i = 0; i < p.count; i++) if (p.getZ(i) > -0.01) p.setZ(i, Math.sin(p.getX(i) * 0.9) * 0.16 + Math.sin(p.getX(i) * 2.3) * 0.08)
      const m = new THREE.Mesh(g, curved({ color, transparent: true, opacity, depthWrite: false }))
      // Drawn in this order: damp sand, foam, sea.
      m.position.set(0, y, BeachRules.top); m.renderOrder = y * 100; this.scene.add(m)
      return m
    }
    this.damp = flat('#c9a368', 0.02, 0.55, 40)
    this.foam = flat('#ffffff', 0.05, 0.95, 40)
    this.sea = flat('#45b3c9', 0.07, 0.92, 90)
    for (const [x, z, k] of [[-X - 1.7, 2, 1], [X + 1.9, -1, 1.15], [-X - 3, -3, 1.2], [X + 2.6, 5, 0.95]]) this.put(palm, x, z, x, k)
    this.put(parasol, X + 1.4, 2.6); this.put(bucket, -X - 0.9, 4.6)
  }

  protected frame(tall: boolean) { this.cover((-COLS / 2) * CELL - 0.35, (COLS / 2) * CELL + 0.35, BeachRules.top - 1.2, -BeachRules.top + 0.9, tall ? 1.7 : 1.4) }

  protected sync() {
    const r = this.rules
    this.walk(r.dog, r.digging ? { run: 0.75, phase: this.clock * 24, low: 0.25 } : {})
    for (const [c, g] of this.holes) { g.visible = c.dug > 0.02; g.scale.set(0.35 + c.dug * 0.65, 0.3 + c.dug * 0.7, 0.35 + c.dug * 0.65) }
    this.sea.position.z = r.water - 0.25
    this.foam.position.z = r.water
    this.damp.position.z = Math.max(this.damp.position.z - 0.006, r.water + 0.15)
    this.each(r, r.shown, (s) => { const m = solid(s.what === 'crab' ? crab : FOUND[s.what.id]); m.scale.setScalar(1.6); return m }, (m, s) => {
      const up = Math.min(1, s.t * 4)
      m.position.set(s.x + (s.what === 'crab' ? Math.sin(s.t * 18) * 0.15 : 0), s.what === 'crab' ? 0 : up * 1.1, s.z)
      m.rotation.y = s.what === 'crab' ? 0 : s.t * 3
      m.scale.setScalar(1.6 * Math.min(up, (1.5 - s.t) * 5))
    })
  }
}
