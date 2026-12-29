import * as THREE from 'three'
import { bake, ball, box, cone, curved, solid, tube, type Part } from '../../long-dog-run/three/toon'
import { heaps, trees } from '../../long-dog-run/three/town'
import { COUNTRY, LONG, STRETCH, type Find, type WalkRules } from '../walk'
import { AUTUMN, decal, disc, snack, Stage, type StageOptions } from './stage'
import { human } from './things'

/** Dressed for a hike, with a rucksack and a bobble hat. */
const you = human('#e88a2e', '#5a3626', false)
const kit = bake([
  { g: box(0.44, 0.56, 0.24), c: '#1c94a6', p: [0, 1.2, 0.3] }, { g: box(0.3, 0.2, 0.1), c: '#167c8c', p: [0, 1.08, 0.45] }, { g: tube(0.1, 0.1, 0.5, 14), c: '#f3c622', r: [0, 0, Math.PI / 2], p: [0, 1.54, 0.3] },
  { g: new THREE.SphereGeometry(0.265, 22, 12, 0, Math.PI * 2, 0, 1.45), c: '#c9372c', p: [0, 1.85, 0.03] }, { g: new THREE.TorusGeometry(0.255, 0.05, 8, 24), c: '#fff4e2', r: [Math.PI / 2, 0, 0], p: [0, 1.87, 0.03] }, { g: ball(0.085, 12), c: '#fff4e2', p: [0, 2.14, 0.03] },
])
export const goose = bake([
  { g: ball(0.36, 22), c: '#ffffff', s: [0.85, 0.85, 1.3], p: [0, 0.5, 0] }, { g: cone(0.16, 0.4, 10), c: '#ffffff', r: [-1.9, 0, 0], p: [0, 0.62, -0.5] }, { g: tube(0.075, 0.11, 0.62, 12), c: '#ffffff', r: [0.2, 0, 0], p: [0, 0.98, 0.36] },
  { g: ball(0.14, 16), c: '#ffffff', s: [0.9, 0.95, 1.15], p: [0, 1.32, 0.45] }, { g: cone(0.075, 0.24, 10), c: '#f08327', r: [1.6, 0, 0], p: [0, 1.29, 0.67] },
  ...[-1, 1].flatMap((x): Part[] => [
    { g: ball(0.28, 14), c: '#e4eaec', s: [0.3, 0.6, 1.1], p: [x * 0.3, 0.55, -0.06] }, { g: tube(0.03, 0.03, 0.26, 6), c: '#f08327', p: [x * 0.12, 0.13, 0.02] }, { g: ball(0.09, 8), c: '#f08327', s: [0.9, 0.3, 1.4], p: [x * 0.12, 0.03, 0.08] },
    // Cross eyebrows, so nobody can say they weren't warned.
    { g: ball(0.026, 8), c: '#2b1712', p: [x * 0.105, 1.36, 0.54] }, { g: box(0.09, 0.022, 0.03), c: '#2b1712', r: [0, x * 0.4, x * 0.5], p: [x * 0.085, 1.42, 0.57] },
  ]),
])
const muck = bake([{ g: ball(0.5, 20), c: '#5f4028', s: [1.15, 0.16, 0.95], p: [0, 0.03, 0] }, { g: ball(0.27, 16), c: '#6e4a2e', s: [1, 0.6, 1], p: [0.05, 0.15, 0] }, { g: ball(0.16, 14), c: '#7d5636', s: [1, 0.7, 1], p: [0.02, 0.31, 0] }])
/** A clump of flowers that every dog in the county has visited. */
export const clump = bake([
  { g: ball(0.34, 14), c: '#4f9a50', s: [1, 0.45, 1], p: [0, 0.1, 0] },
  ...Array.from({ length: 7 }, (_, i): Part[] => { const a = i * 2.4, r = i ? 0.22 : 0, x = Math.sin(a) * r, z = Math.cos(a) * r, h = 0.42 + (i % 3) * 0.1; return [{ g: tube(0.018, 0.02, h, 5), c: '#4f8f4a', p: [x, h / 2, z] }, { g: ball(0.1, 10), c: i % 2 ? '#f58fb0' : '#e8609a', s: [1, 0.7, 1], p: [x, h, z] }, { g: ball(0.045, 8), c: '#ffe07a', p: [x, h + 0.06, z] }] }).flat(),
])
/** Thin, so nobody can hide behind one. */
const sapling = (leaf: string[]) => bake([{ g: tube(0.09, 0.14, 2.3, 10), c: '#e9e0d2', p: [0, 1.15, 0] }, ...[0.45, 0.95, 1.5].map((y): Part => ({ g: box(0.1, 0.035, 0.06), c: '#54443c', p: [0.03, y, 0.095] })), ...[0, 1, 2, 3].map((i): Part => ({ g: ball(0.34, 14), c: leaf[i % 2], p: [Math.sin(i * 2.1) * 0.24, 2.35 + i * 0.16, Math.cos(i * 2.1) * 0.24] }))])
const saplings = [sapling(['#e8963c', '#f0bd48']), sapling(['#7fb455', '#94c564']), sapling(['#f4f8ff', '#dfeaf5'])]
const puff = new THREE.SphereGeometry(0.1, 10, 8)
const nice = curved({ color: '#ff9cc4', transparent: true, opacity: 0.85 }), nasty = curved({ color: '#8fae2e', transparent: true, opacity: 0.85 })
const LAWN = ['#b9a556', '#86ba58', '#eef4fb'].map((c) => new THREE.Color(c)), PATH = ['#a5794f', '#c9a878', '#c3d0de'].map((c) => new THREE.Color(c))
const SPAN = 66, HAND = new THREE.Vector3(0.28, 1.13, -0.48), LINKS = 9

export class WalkStage extends Stage<WalkRules> {
  private lawn: THREE.Mesh
  private path: THREE.Mesh
  private you = new THREE.Group()
  private legs: THREE.Mesh[]
  private rope: THREE.Mesh[]
  /** Scenery that isn't in the game. Moved ahead once it is behind, and changed for the country it lands in. */
  private wild: { m: THREE.Mesh; z: number; kinds: THREE.BufferGeometry[] }[] = []
  private low = 0

  constructor(o: StageOptions<WalkRules>) {
    super(o, { ...AUTUMN, near: 28, far: 62 })
    this.lawn = this.ground('#ffffff')
    this.path = decal(new THREE.PlaneGeometry(1.9, 110, 1, 60).rotateX(-Math.PI / 2), '#ffffff')
    this.scene.add(this.path)
    this.legs = [-1, 1].map((x) => { const l = solid(you.leg); l.position.set(x * 0.13, 0.8, 0); return l })
    this.you.add(solid(you.body), solid(kit), ...this.legs)
    this.scene.add(this.you)
    const link = new THREE.CylinderGeometry(0.035, 0.035, 1, 7).rotateX(Math.PI / 2), red = curved({ color: '#d8433b' })
    this.rope = Array.from({ length: LINKS }, () => { const m = solid(link, red); m.castShadow = false; this.scene.add(m); return m })
    for (let i = 0; i < 22; i++) for (const s of [-1, 1]) {
      const heap = i % 4 === 1, m = this.put(heap ? heaps[0] : trees[0][0], s * (heap ? 5 : 6.4 + ((i * 7) % 5) * 0.9), 0, i, heap ? 0.7 : 0.95 + (i % 3) * 0.15)
      this.wild.push({ m, z: i * 3 + (s > 0 ? 1.4 : 0) - 8, kinds: heap ? [heaps[0], clump, heaps[2] ?? heaps[0]] : [trees[i % 2][0], trees[i % 3][0], trees[2][2]] })
    }
  }

  protected frame(tall: boolean) { this.camera.fov = tall ? 60 : 42; this.camera.updateProjectionMatrix() }

  private land(z: number) { return Math.floor(Math.max(0, z) / STRETCH) % COUNTRY.length }

  protected sync(dt: number) {
    const { rules: r, dog, camera } = this, d = r.dog, z = r.you.z, { fuss } = r
    // The colours change over the last few steps of each stretch.
    const here = this.land(z), next = this.land(z + 14), k = here === next ? 0 : 1 - (STRETCH - (z % STRETCH)) / 14
    ;(this.lawn.material as THREE.MeshLambertMaterial).color.lerpColors(LAWN[here], LAWN[next], k)
    ;(this.path.material as THREE.MeshLambertMaterial).color.lerpColors(PATH[here], PATH[next], k)

    this.you.position.set(0, Math.abs(Math.sin(r.you.step * 2)) * 0.04, -z)
    const going = !fuss && !r.over, swing = going ? Math.sin(r.you.step * 2) * 0.55 : 0
    this.legs[0].rotation.x = swing; this.legs[1].rotation.x = -swing

    this.low += ((r.over ? 1 : r.nosing > 0 ? 0.35 : 0) - this.low) * (1 - Math.exp(-dt * 9))
    dog.group.position.set(d.x, 0, -d.z)
    dog.group.rotation.y = -d.heading
    const roll = fuss === 'muck' ? (r.fussed / 1.1) * 7 : 1e3
    this.pose({
      len: 1.5, phase: d.gait * 5.5, run: Math.min(1, d.v / 6) * 0.9, low: fuss === 'muck' ? 0.6 : this.low, rolled: roll, vy: r.nosing > 0 ? -7 : 0,
      // He sulks at the end, and looks back at you when a goose has told him off.
      pose: r.over || fuss === 'goose' ? 1 : 0, glance: 4,
      side: fuss === 'goose' ? Math.sin(this.clock * 40) * 2 : 0,
    })

    // The lead hangs loose, and pulls tight as it runs out.
    const from = HAND.clone().add(this.you.position), sin = Math.sin(d.heading), cos = Math.cos(d.heading), to = new THREE.Vector3(d.x + sin * 0.05, 0.86 - this.low * 0.4, -d.z - cos * 0.05)
    const sag = Math.max(0.03, 1 - Math.hypot(d.x, d.z - z) / (r.reeling ? r.lead + 0.2 : LONG)) * 1.1, at = (u: number) => { const p = from.clone().lerp(to, u); p.y = Math.max(0.06, p.y - Math.sin(u * Math.PI) * sag); return p }
    this.rope.forEach((m, i) => { const a = at(i / LINKS), b = at((i + 1) / LINKS); m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.z = a.distanceTo(b) * 1.06; m.lookAt(b) })

    this.each(r, r.finds, (f) => this.show(f), (o, f) => {
      const gone = f.done && f.kind !== 'goose' && f.kind !== 'muck' ? Math.max(0, 1 - f.t * 3) : 1
      o.position.set(f.x, 0, -f.z)
      const [thing, ...puffs] = o.children
      if (f.kind === 'sausage') { thing.position.y = 0.45 + Math.sin(this.clock * 4) * 0.06; thing.rotation.y = this.clock * 2.4; thing.visible = gone > 0; thing.scale.setScalar(Math.max(0.01, gone)) }
      if (f.kind === 'goose') { const mad = f.done ? Math.max(0, 1 - f.t) : 0; thing.rotation.y = Math.atan2(d.x - f.x, f.z - d.z) * 0.8; thing.position.y = mad * Math.abs(Math.sin(f.t * 18)) * 0.35; thing.rotation.z = Math.sin(this.clock * (mad ? 30 : 2.4)) * (mad ? 0.25 : 0.05) }
      if (f.kind !== 'goose') puffs.forEach((m, i) => { const u = (this.clock * 0.55 + i / 3) % 1; m.position.set(Math.sin(u * 7 + i * 2) * 0.22, 0.5 + u * 1.15, 0); m.scale.setScalar(Math.max(0.01, Math.sin(u * Math.PI) * 1.25 * gone)) })
    })
    this.each(r.trees, r.trees, (t) => solid(saplings[this.land(t.z)]), (o, t) => { o.position.set(t.x, 0, -t.z); o.rotation.z = Math.sin(this.clock * 30) * Math.min(0.06, t.rub * 0.4) })

    const tall = camera.aspect < 1
    camera.position.set(0, tall ? 9.6 : 6, -z + (tall ? 7.2 : 6.6))
    camera.lookAt(0, 0, -z - (tall ? 2.4 : 3.2))
    this.lawn.position.z = -z - 40; this.path.position.set(0, 0.005, -z - 40)
    for (const w of this.wild) { while (w.z < z - 9) w.z += SPAN; w.m.position.z = -w.z; const g = w.kinds[this.land(w.z)]; if (w.m.geometry !== g) w.m.geometry = g }
    this.shine(0, -z - 4)
  }

  /** The thing itself, then puffs of scent: pink for good, green for trouble. */
  private show(f: Find) {
    const g = new THREE.Group()
    g.add(f.kind === 'sausage' ? snack('sausage') : solid(f.kind === 'goose' ? goose : f.kind === 'muck' ? muck : clump))
    if (f.kind === 'smell' || f.kind === 'muck') for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(puff, f.kind === 'smell' ? nice : nasty); g.add(m) }
    if (f.kind === 'goose') { const ring = decal(disc(0.75), '#c9372c', 0.28); ring.position.y = 0.02; g.add(ring) }
    return g
  }
}
