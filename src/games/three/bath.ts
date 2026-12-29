import * as THREE from 'three'
import { bake, ball, box, curved, solid, tube, type Part } from '../../long-dog-run/three/toon'
import { ANGLE, H, middle, SIGHT, TILE, W, type BathRules, type Human } from '../bath'
import { decal, snack, spinAt, Stage, type StageOptions } from './stage'
import { human, tub } from './things'

const people = [human('#e8a33c', '#5a3626'), human('#5a9c78', '#d9b26a'), human('#8a6bb5', '#2f2622')]
const wall = bake([{ g: box(TILE, 1, TILE), c: '#e8d2b0', p: [0, 0.5, 0] }, { g: box(TILE + 0.02, 0.09, TILE + 0.02), c: '#fff4e2', p: [0, 1.02, 0] }])
const top = curved({ vertexColors: true, transparent: true, opacity: 0.62 })
const cone = (() => {
  const g = new THREE.CircleGeometry(SIGHT, 24, Math.PI / 2 - ANGLE, ANGLE * 2).rotateX(-Math.PI / 2)
  return g
})()

export class BathStage extends Stage<BathRules> {
  private room = new THREE.Group()
  private built = 0
  private light = new THREE.MeshBasicMaterial({ color: '#ffd34d', transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false })
  private tub = solid(tub)

  constructor(o: StageOptions<BathRules>) {
    super(o, { sky: '#7a5a48', low: '#7a5a48', fog: '#7a5a48', sun: '#fff0d2', shade: '#fff6ea', bounce: '#b09078' })
    this.ground('#6d4f40', -0.12)
    this.scene.add(this.room, this.tub)
  }

  protected frame(tall: boolean) { const x = (W / 2) * TILE + 0.25, z = (H / 2) * TILE + 0.2; this.cover(-x, x, -z - 0.2, z, tall ? 3 : 2.2) }

  /** Joins neighbouring T or S tiles into one piece of furniture. */
  private pieces(grid: string[], ch: string) {
    const done = new Set<string>(), out: { x: number; z: number; w: number; d: number }[] = []
    grid.forEach((row, r) => [...row].forEach((v, c) => {
      if (v !== ch || done.has(`${c},${r}`)) return
      let w = 1, d = 1
      while (row[c + w] === ch && !done.has(`${c + w},${r}`)) w++
      while (grid[r + d] && [...Array(w).keys()].every((i) => grid[r + d][c + i] === ch)) d++
      for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) done.add(`${c + i},${r + j}`)
      const a = middle(c, r)
      out.push({ x: a.x + ((w - 1) * TILE) / 2, z: a.z + ((d - 1) * TILE) / 2, w: w * TILE, d: d * TILE })
    }))
    return out
  }

  private furnish() {
    const { rules: r, room } = this
    room.clear()
    const add = (parts: Part[] | THREE.BufferGeometry, x = 0, z = 0, mat?: THREE.Material) => { const m = solid(parts instanceof THREE.BufferGeometry ? parts : bake(parts), mat); m.position.set(x, 0, z); room.add(m); return m }
    const w = W * TILE, d = H * TILE, boards: Part[] = []
    for (let i = 0; i < 16; i++) boards.push({ g: box(w / 16 - 0.03, 0.05, d), c: i % 2 ? '#d3a271' : '#cb9865', p: [-w / 2 + (i + 0.5) * (w / 16), -0.025, 0] })
    add(boards).castShadow = false
    const edge: Part[] = [{ g: box(0.24, 0.7, d + 0.4), c: '#e8d2b0', p: [-w / 2 - 0.12, 0.3, 0] }, { g: box(0.24, 0.7, d + 0.4), c: '#e8d2b0', p: [w / 2 + 0.12, 0.3, 0] }, { g: box(w, 0.25, 0.2), c: '#e8d2b0', p: [0, 0.08, d / 2 + 0.1] }]
    const gap = r.door.x, L = gap - TILE / 2 + w / 2, R = w / 2 - gap - TILE / 2
    if (L > 0.05) edge.push({ g: box(L, 1, 0.2), c: '#e8d2b0', p: [-w / 2 + L / 2, 0.45, -d / 2 - 0.1] })
    if (R > 0.05) edge.push({ g: box(R, 1, 0.2), c: '#e8d2b0', p: [w / 2 - R / 2, 0.45, -d / 2 - 0.1] })
    add(edge)
    r.grid.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') { const p = middle(i, j); add(wall, p.x, p.z) } }))
    // The way out glows green, with a doormat.
    add([{ g: box(TILE, 0.04, 0.8), c: '#7fc46a', k: 1.15, p: [0, 0.02, 0] }, { g: box(TILE * 0.8, 0.02, 0.5), c: '#a6dd8c', k: 1.2, p: [0, 0.045, 0] }, ...[-1, 1].map((x): Part => ({ g: box(0.12, 1.25, 0.24), c: '#14724d', p: [(x * TILE) / 2, 0.6, -TILE / 2 - 0.1] }))], r.door.x, r.door.z)
    for (const p of this.pieces(r.grid, 'T')) {
      const rug = decal(new THREE.PlaneGeometry(p.w - 0.1, p.d - 0.1).rotateX(-Math.PI / 2), '#6d8f9c'); rug.position.set(p.x, 0.012, p.z); room.add(rug)
      add([-1, 1].flatMap((x) => [-1, 1].map((z): Part => ({ g: tube(0.07, 0.06, 0.95, 10), c: '#8a5636', p: [x * (p.w / 2 - 0.16), 0.47, z * (p.d / 2 - 0.16)] }))), p.x, p.z)
      add([{ g: box(p.w - 0.08, 0.08, p.d - 0.08), c: '#a86b42', p: [0, 0.98, 0] }], p.x, p.z, top)
      add([{ g: tube(0.13, 0.09, 0.2, 14), c: '#ffffff', p: [0.2, 1.12, 0] }, { g: ball(0.13, 12), c: '#f2a5b5', p: [0.2, 1.3, 0] }], p.x, p.z)
    }
    for (const p of this.pieces(r.grid, 'S')) add([{ g: box(p.w - 0.1, 0.45, p.d - 0.1), c: '#c4573a', p: [0, 0.22, 0] }, { g: box(p.w - 0.1, 0.5, 0.25), c: '#ae4a30', p: [0, 0.55, -p.d / 2 + 0.17] }, ...[-1, 1].map((x): Part => ({ g: box(0.2, 0.35, p.d - 0.1), c: '#ae4a30', p: [x * (p.w / 2 - 0.15), 0.5, 0] })), { g: box(0.4, 0.3, 0.14), c: '#ffd257', r: [-0.3, 0.2, 0], p: [-p.w * 0.2, 0.62, 0] }], p.x, p.z)
  }

  protected sync() {
    const r = this.rules
    if (this.built !== r.build) { this.built = r.build; this.furnish() }
    const bath = r.caught > 0 || (r.over && r.lives === 0)
    this.walk(r.dog, bath ? { low: 0, run: 0 } : { low: r.hidden ? 0.35 : 0 })
    this.tub.visible = bath
    if (bath) {
      const { group } = this.dog
      this.tub.position.set(0, 0.05, 0); this.tub.scale.setScalar(1.7)
      group.position.set(0.55, 0.75, 1.05); group.rotation.y = Math.PI - 0.35
      this.pose({ len: 1.5, pose: 0.4, glance: 0 })
    }
    this.light.color.set(r.seen ? '#ff5a3c' : '#ffd34d')
    this.each(r, r.humans, (h: Human) => {
      const look = people[h.look % 3], g = new THREE.Group(), legs = [-1, 1].map((x) => { const l = solid(look.leg); l.position.set(x * 0.13, 0.8, 0); return l })
      const beam = new THREE.Mesh(cone, this.light)
      beam.position.y = 0.05
      g.add(solid(look.body), ...legs, beam)
      return g
    }, (g, h) => {
      g.position.set(h.x, 0, h.z); g.rotation.y = h.heading
      const swing = Math.sin(h.walked * 4.5) * (h.pause > 0 ? 0 : 0.5)
      g.children[1].rotation.x = swing; g.children[2].rotation.x = -swing
      g.children[0].position.y = Math.abs(swing) * 0.05
    })
    this.each(this.room, r.goodies, () => snack('bone'), (m, s) => spinAt(m, s, this.clock, 0.4))
  }
}
