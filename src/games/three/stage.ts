import * as THREE from 'three'
import type { Outfit } from '../../save'
import { Dog, type Detail, type DogPose } from '../../long-dog-run/three/dog'
import { adapt, fit, shared } from '../../long-dog-run/three/renderer'
import { PROPS } from '../../long-dog-run/three/props'
import { glowSprite } from '../../long-dog-run/three/sky'
import { curved, solid } from '../../long-dog-run/three/toon'
import type { Rules, Spot, Touch } from '../rules'
import type { Walker } from '../walker'

export interface Weather { sky: string; low: string; fog: string; sun: string; shade: string; bounce: string; near?: number; far?: number }
export const SUNNY: Weather = { sky: '#5fb9dc', low: '#dff1e4', fog: '#d7ecd9', sun: '#fff0c4', shade: '#f4fbff', bounce: '#a59a80' }
export const AUTUMN: Weather = { sky: '#6fbfd8', low: '#ffe3b0', fog: '#fbe0b4', sun: '#ffe2a6', shade: '#fff0dc', bounce: '#a98a80' }

const speck = new THREE.SphereGeometry(0.12, 6, 5)
const inks = new Map<string, THREE.Material>()
const ink = (c: string) => { let m = inks.get(c); if (!m) inks.set(c, (m = curved({ color: c }))); return m }
const glowWarm = glowSprite('#ffe39a'), glowGold = glowSprite('#ffd23c')

export interface StageOptions<R extends Rules> { canvas: HTMLCanvasElement; worn: Outfit; calm: boolean; rules: R }

/** Light, camera, Winston and flying bits. Each game adds its own scenery and things. */
export abstract class Stage<R extends Rules> {
  protected scene = new THREE.Scene()
  protected camera = new THREE.PerspectiveCamera(38, 1, 0.1, 220)
  protected dog: Dog
  protected rules: R
  protected calm: boolean
  protected clock = 0
  protected sun = new THREE.DirectionalLight()
  private canvas: HTMLCanvasElement
  private css: string
  private bits: { m: THREE.Mesh; v: THREE.Vector3; life: number }[] = []
  private live = new Map<object, THREE.Object3D>()

  constructor(o: StageOptions<R>, w: Weather = SUNNY, detail: Detail = 'game') {
    this.canvas = o.canvas; this.rules = o.rules; this.calm = o.calm
    this.scene.fog = new THREE.Fog(w.fog, w.near ?? 45, w.far ?? 130)
    this.css = `linear-gradient(${w.sky}, ${w.low} 55%)`
    const { sun } = this
    sun.color.set(w.sun); sun.intensity = 2.7
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 14, bottom: -14, near: 1, far: 50 })
    sun.shadow.bias = -0.002; sun.shadow.normalBias = 0.03; sun.shadow.radius = 5
    this.shine(0, 0)
    this.scene.add(sun, sun.target, new THREE.HemisphereLight(w.shade, w.bounce, 1.6))
    this.dog = new Dog(o.worn, detail)
    this.scene.add(this.dog.group)
  }

  /** Moves things to match the rules, once per frame. */
  protected abstract sync(dt: number): void
  /** Points the camera. Called when the window changes shape. */
  protected abstract frame(tall: boolean): void

  resize() {
    fit()
    this.canvas.style.background = this.css
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
    this.frame(this.camera.aspect < 1)
    this.camera.updateMatrixWorld()
  }

  draw(dt: number) {
    adapt(dt)
    this.clock += dt
    this.sync(dt)
    for (const b of this.bits) {
      b.m.position.addScaledVector(b.v, dt); b.v.y -= 15 * dt; b.life -= dt
      b.m.scale.setScalar(Math.max(0.01, b.life))
      if (b.life <= 0) this.scene.remove(b.m)
    }
    this.bits = this.bits.filter((b) => b.life > 0)
    shared(this.canvas).render(this.scene, this.camera)
  }

  burst(x: number, y: number, z: number, color: string, n: number) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(speck, ink(color))
      m.position.set(x, y, z)
      this.scene.add(m)
      this.bits.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 7, 2.5 + Math.random() * 4.5, (Math.random() - 0.5) * 7), life: 0.5 + Math.random() * 0.5 })
    }
  }

  /** Where on the ground a screen point lands, allowing for the curve of the world. `up` measures that far above the ground. */
  pick(sx: number, sy: number, up = 0): Touch {
    const { camera } = this, e = camera.matrixWorld.elements
    const dir = new THREE.Vector3(sx, sy, 0.5).unproject(camera).sub(camera.position)
    const ahead = new THREE.Vector3(-e[8], -e[9], -e[10])
    dir.divideScalar(dir.dot(ahead))
    let depth = 10
    for (let i = 0; i < 8; i++) depth = dir.y > -0.02 ? 60 : Math.min(60, (camera.position.y - up + e[5] * 0.0016 * depth * depth) / -dir.y)
    const drop = 0.0016 * depth * depth
    return { x: camera.position.x + dir.x * depth + e[4] * drop, z: camera.position.z + dir.z * depth + e[6] * drop, sx, sy }
  }

  /** Changes the sky behind the scene. */
  protected canvasSky(css: string) { this.canvas.style.background = this.css = css }

  protected shine(x: number, z: number) { this.sun.position.set(x - 7, 15, z + 6); this.sun.target.position.set(x, 0, z) }

  /** Backs the camera away until a patch of ground fits on screen, below the score bar. steep is the height for each metre back. */
  protected cover(x0: number, x1: number, z0: number, z1: number, steep: number, top = 0.76, bottom = -0.95) {
    const { camera } = this, mid = new THREE.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2), back = new THREE.Vector3(0, steep, 1).normalize(), v = new THREE.Vector3()
    const spots = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]
    /** The top and bottom of the patch on screen at this distance, and its half-width. */
    const span = (d: number) => {
      camera.position.copy(mid).addScaledVector(back, d)
      camera.lookAt(mid)
      camera.updateMatrixWorld()
      let hi = -9, lo = 9, wide = 0
      for (const [x, z] of spots) {
        v.set(x, 0, z).applyMatrix4(camera.matrixWorldInverse)
        v.y -= 0.0016 * v.z * v.z
        v.applyMatrix4(camera.projectionMatrix)
        hi = Math.max(hi, v.y); lo = Math.min(lo, v.y); wide = Math.max(wide, Math.abs(v.x))
      }
      return { hi, lo, wide }
    }
    let near = 4, far = 90
    for (let i = 0; i < 24; i++) { const d = (near + far) / 2, s = span(d); if (s.hi - s.lo > top - bottom || s.wide > 0.98) near = d; else far = d }
    const s = span(far), slide = (top + bottom) / 2 - (s.hi + s.lo) / 2
    // Slide the picture down, out from under the score bar.
    camera.projectionMatrix.elements[9] -= slide
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  }

  protected put(g: THREE.BufferGeometry, x: number, z: number, turn = 0, size = 1, shadow = true, y = 0) {
    const m = solid(g)
    m.position.set(x, y, z); m.rotation.y = turn; m.scale.setScalar(size); m.castShadow = shadow
    this.scene.add(m)
    return m
  }

  protected ground(color: string, y = -0.02, size = 220, x = 0, z = 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size, 44, 44).rotateX(-Math.PI / 2), curved({ color }))
    m.receiveShadow = true
    m.position.set(x, y, z)
    this.scene.add(m)
    return m
  }

  /** Keeps one object on screen for each thing in a list, adding and removing as the list changes. */
  protected each<T extends object>(key: object, list: T[], make: (t: T) => THREE.Object3D, move: (o: THREE.Object3D, t: T) => void) {
    const kept = this.groups.get(key) ?? new Set<object>(), now = new Set<object>(list)
    for (const t of kept) if (!now.has(t)) { const o = this.live.get(t); if (o) this.scene.remove(o); this.live.delete(t) }
    for (const t of list) {
      let o = this.live.get(t)
      if (!o) { o = make(t); this.live.set(t, o); this.scene.add(o) }
      move(o, t)
    }
    this.groups.set(key, now)
  }
  private groups = new Map<object, Set<object>>()

  protected pose(p: Partial<DogPose> & { len: number }) {
    this.dog.update({ at: () => ({ x: 0, y: 0 }), phase: 0, run: 0, air: false, vy: 0, low: 0, side: 0, t: this.clock, pose: 0, bandana: false, rolled: 1e3, rollLength: 5, ...p })
  }

  /** Draws Winston where the rules have him, bent along the path he took. */
  protected walk(w: Walker, extra: Partial<DogPose> = {}, size = 1) {
    const { group } = this.dog, c = Math.cos(w.heading), s = Math.sin(w.heading)
    group.position.set(w.x, 0, w.z)
    group.rotation.y = w.heading
    group.scale.setScalar(size)
    this.pose({
      len: w.len / size, phase: w.phase, run: Math.min(1, w.v / 4) * 0.85,
      at: (b) => { const p = w.body(b * size), dx = (p.x - w.x) / size, dz = (p.z - w.z) / size; return { x: dx * c - dz * s, y: 0, z: dx * s + dz * c } },
      ...extra,
    })
  }

  dispose() {
    this.sun.shadow.map?.dispose()
    // Shapes shared with other scenes are sent to the graphics chip again when next drawn.
    this.scene.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose() })
    this.scene.clear()
  }
}

/** A sausage or treat, with a glow so it reads as something to grab. */
export function snack(kind: 'sausage' | 'gold' | 'bone') {
  const m = solid(PROPS[kind])
  if (kind === 'bone') { m.scale.setScalar(1.3); return m }
  const glow = new THREE.Sprite(kind === 'gold' ? glowGold : glowWarm)
  glow.scale.setScalar(2)
  m.add(glow)
  return m
}
export const spinAt = (o: THREE.Object3D, p: Spot, t: number, y = 0.5) => { o.position.set(p.x, y + Math.sin(t * 4 + p.x) * 0.06, p.z); o.rotation.y = t * 2.4 + p.z }

/** A flat painted shape on the ground. */
export function decal(g: THREE.BufferGeometry, color: string, opacity = 1) {
  const m = new THREE.Mesh(g, curved({ color, transparent: opacity < 1, opacity, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: opacity === 1 }))
  m.receiveShadow = true
  return m
}
export const disc = (r: number, n = 36) => new THREE.CircleGeometry(r, n).rotateX(-Math.PI / 2)
