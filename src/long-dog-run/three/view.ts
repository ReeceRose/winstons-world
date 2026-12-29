import * as THREE from 'three'
import { LANE, STAGE_LEN } from '../layout'
import type { Block, Pickup, Sim, SimEvent, Stream } from '../sim'
import type { CreateView, RunView, ViewOptions } from '../view'
import { Dog } from './dog'
import { PROPS, Street } from './street'
import { curved, solid } from './toon'

let renderer: THREE.WebGLRenderer | undefined

/** 0 is full quality. Slower phones step down, and stay down for later runs. */
let quality = 0
const PIXEL_RATIO = [2, 1.5, 1]

const water = curved({ color: '#4fa9cf' })
const speck = new THREE.SphereGeometry(0.13, 6, 5)

export const createView: CreateView = (o) => new ThreeView(o)

class ThreeView implements RunView {
  private scene = new THREE.Scene()
  private world = new THREE.Group()
  private camera = new THREE.PerspectiveCamera(60, 1, 0.1, 160)
  private street: Street
  private dog: Dog
  private canvas: HTMLCanvasElement
  private calm: boolean
  private meshes = new Map<Block | Stream | Pickup, THREE.Object3D>()
  private bits: { m: THREE.Mesh; v: THREE.Vector3; life: number }[] = []
  private frameAvg = 1 / 60
  private frames = 0

  constructor({ canvas, worn, calm }: ViewOptions) {
    this.canvas = canvas
    this.calm = calm
    renderer ??= new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    renderer.shadowMap.enabled = true
    this.dog = new Dog(worn)
    this.scene.add(this.world, this.dog.group)
    this.street = new Street(this.scene, this.world)
    this.resize()
  }

  resize() {
    const w = innerWidth, h = innerHeight
    renderer!.setPixelRatio(Math.min(devicePixelRatio || 1, PIXEL_RATIO[quality]))
    renderer!.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.fov = w < h ? 72 : 56
    this.camera.updateProjectionMatrix()
  }

  react(e: SimEvent, sim: Sim) {
    if (e.type === 'splash') this.burst(sim, 0.3, sim.d - sim.len / 2, '#a9e2f3', 16)
    if (e.type === 'crash') this.burst(sim, 0.8, sim.d + 0.5, '#fff4dc', 12)
  }

  private burst(sim: Sim, y: number, z: number, color: string, n: number) {
    const mat = curved({ color })
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(speck, mat)
      m.position.set(sim.x, y, -z)
      this.world.add(m)
      this.bits.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 9, 3 + Math.random() * 6, -sim.speed * 0.6 * Math.random()), life: 0.6 + Math.random() * 0.4 })
    }
  }

  private moveBits(dt: number) {
    for (const b of this.bits) {
      b.m.position.addScaledVector(b.v, dt)
      b.v.y -= 16 * dt
      b.life -= dt
      b.m.scale.setScalar(Math.max(0.01, b.life))
      if (b.life <= 0) this.world.remove(b.m)
    }
    this.bits = this.bits.filter((b) => b.life > 0)
  }

  /** Keeps one mesh per thing in the rules: adds new ones, moves them, removes the gone. */
  private sync(sim: Sim) {
    const mesh = <T extends Block | Stream | Pickup>(o: T, make: (o: T) => THREE.Object3D) => {
      let m = this.meshes.get(o)
      if (!m) { m = make(o); this.meshes.set(o, m); this.world.add(m) }
      return m
    }
    for (const b of sim.blocks) {
      const m = mesh(b, makeBlock)
      m.position.set(b.lane * LANE + (b.hit?.x ?? 0), b.hit?.y ?? 0, -b.z - (b.hit?.z ?? 0))
      if (b.hit) m.rotation.set(-7 * b.hit.spin, 0, 4 * b.hit.spin)
    }
    for (const s of sim.streams) mesh(s, makeStream).position.set(0, 0.03, -s.z - s.w / 2)
    for (const p of sim.pickups) {
      const m = mesh(p, makePickup)
      m.position.set(p.x, p.y + Math.sin(sim.t * 4 + p.z) * 0.06, -p.z)
      m.rotation.y = sim.t * 2.6 + p.z
    }
    const live = new Set<Block | Stream | Pickup>([...sim.blocks, ...sim.streams, ...sim.pickups])
    for (const [o, m] of this.meshes) if (!live.has(o)) { this.world.remove(m); this.meshes.delete(o) }
  }

  /** Drops resolution if the phone can't hold about 48 frames a second. */
  private adapt(dt: number) {
    if (dt <= 0) return
    this.frameAvg += (dt - this.frameAvg) * 0.03
    if (++this.frames < 150 || quality >= PIXEL_RATIO.length - 1 || this.frameAvg < 1 / 48) return
    quality++
    this.frames = 0
    this.frameAvg = 1 / 60
    this.resize()
  }

  draw(sim: Sim, dt: number) {
    this.adapt(dt)
    this.world.position.z = sim.d
    this.street.update(sim.d, sim.over ? dt * 0.3 : dt, sim.d / STAGE_LEN)
    this.sync(sim)
    this.moveBits(dt)
    const run = sim.over ? 0 : sim.zoom > 0 ? 1.1 : 0.85
    this.dog.update({ len: sim.len, at: sim.at, phase: sim.phase, run, air: !sim.grounded, vy: sim.vy, low: sim.over ? 0.8 : sim.low, side: sim.side, t: sim.t })
    this.dog.group.visible = sim.safe <= 0 || this.calm || Math.sin(sim.t * 34) > -0.4

    // Start on his face, swing behind him to run, and swing back at the end.
    const tall = this.camera.aspect < 1
    const behind = new THREE.Vector3(sim.x * 0.72, 3.5 + sim.h * 0.75 + (tall ? 1.1 : 0) + sim.len * 0.3, sim.len * 1.05 + (tall ? 5 : 4.3))
    const aim = new THREE.Vector3(sim.x * 0.8, 0.7 + sim.h * 0.7, -5)
    const face = new THREE.Vector3(sim.x + 1.9, sim.h + 1.5, tall ? -4.4 : -3.3)
    const mug = new THREE.Vector3(sim.x, sim.h + (tall ? 0.4 : 0.7), 0.4)
    let k = Math.min(1, sim.t / 1.5)
    if (sim.over) k = Math.max(0, sim.ending)
    if (this.calm) k = 1
    k = k * k * (3 - 2 * k)
    // Swing round his side rather than through him.
    this.camera.position.lerpVectors(face, behind, k).add(new THREE.Vector3(Math.sin(k * Math.PI) * 2.6, Math.sin(k * Math.PI) * 0.6, 0))
    if (sim.shake > 0 && !this.calm) this.camera.position.x += Math.sin(sim.t * 70) * 0.13 * sim.shake
    this.camera.lookAt(mug.lerp(aim, k))
    this.canvas.style.background = `linear-gradient(${this.street.sky[0]}, ${this.street.sky[1]} 48%)`
    renderer!.render(this.scene, this.camera)
  }

  dispose() { this.street.dispose() }
}

function makeBlock(b: Block) {
  if (b.kind === 'duck') return solid(PROPS.washing)
  if (b.kind === 'jump') return solid(b.look < 0.5 ? PROPS.pots : PROPS.gnome)
  const g = new THREE.Group()
  g.add(solid(PROPS.vans[Math.floor(b.look * PROPS.vans.length)]))
  if (b.ramp) g.add(solid(PROPS.ramp))
  return g
}

function makeStream(s: Stream) {
  const m = solid(PROPS.stream, water)
  m.scale.z = s.w
  m.castShadow = false
  return m
}

function makePickup(p: Pickup) {
  const m = solid(PROPS[p.kind])
  if (p.kind !== 'bone') m.scale.setScalar(1.15)
  return m
}
