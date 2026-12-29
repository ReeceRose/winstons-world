import * as THREE from 'three'
import { LANE, STAGE_LEN } from '../layout'
import type { Outfit } from '../../save'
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

/** A soft halo, so the things worth grabbing stand out from a distance. */
function halo(color: string) {
  const c = document.createElement('canvas'), x = c.getContext('2d')!
  c.width = c.height = 64
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.45, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g
  x.fillRect(0, 0, 64, 64)
  return sprite(c, color)
}

function sprite(c: HTMLCanvasElement, color: string) {
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  const m = new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, fog: false })
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('gl_Position = projectionMatrix * mvPosition;', 'mvPosition.y -= 0.0016 * mvPosition.z * mvPosition.z;\n\tgl_Position = projectionMatrix * mvPosition;')
  }
  return m
}
const plusOne = (() => {
  const c = document.createElement('canvas'), x = c.getContext('2d')!
  c.width = 128; c.height = 76
  x.fillStyle = '#fff4dc'
  x.beginPath(); x.roundRect(4, 4, 120, 68, 30); x.fill()
  x.fillStyle = '#4b2d22'; x.font = '46px "Bagel Fat One"'; x.textAlign = 'center'
  x.fillText('+1', 62, 54)
  return sprite(c, '#ffffff')
})()
const glowWarm = halo('#ffe39a'), glowGold = halo('#ffd23c'), glowOrange = halo('#ffb067')

export const createView: CreateView = (o) => new ThreeView(o)

class ThreeView implements RunView {
  private scene = new THREE.Scene()
  private world = new THREE.Group()
  private camera = new THREE.PerspectiveCamera(60, 1, 0.1, 160)
  private street: Street
  /** A detailed Winston for close-ups, and a simple one for running. */
  private hero!: Dog
  private runner!: Dog
  private canvas: HTMLCanvasElement
  private calm: boolean
  private meshes = new Map<Block | Stream | Pickup, THREE.Object3D>()
  private bits: { m: THREE.Mesh; v: THREE.Vector3; life: number }[] = []
  /** 1 at the start screen, easing to 0 as a run begins. */
  private pose = 1
  private clock = 0
  private frameAvg = 1 / 60
  private frames = 0

  constructor({ canvas, worn, calm }: ViewOptions) {
    this.canvas = canvas
    this.calm = calm
    renderer ??= new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    renderer.shadowMap.enabled = true
    renderer.toneMapping = THREE.NeutralToneMapping
    renderer.toneMappingExposure = 1.12
    this.scene.add(this.world)
    this.dress(worn)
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

  dress(worn: Outfit) {
    if (this.hero) this.scene.remove(this.hero.group, this.runner.group)
    this.hero = new Dog(worn, 'hero')
    this.runner = new Dog(worn, 'game')
    this.scene.add(this.hero.group, this.runner.group)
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

  draw(sim: Sim, dt: number, home: boolean) {
    this.adapt(dt)
    this.clock += dt
    this.pose = home ? 1 : this.calm ? 0 : Math.max(0, this.pose - dt / 1.4)
    this.world.position.z = sim.d
    const facing = sim.over ? 1 - sim.ending : this.pose
    this.street.update(sim.d, sim.over ? dt * 0.3 : dt, sim.d / STAGE_LEN, home || this.pose > 0 ? 92 : 20, facing)
    this.sync(sim)
    this.moveBits(dt)
    const run = home || sim.over ? 0 : sim.zoom > 0 ? 1.1 : 0.85
    // Swap once the camera is on its way round and he is small on screen.
    const close = home || this.pose > 0.45 || (sim.over && sim.ending < 0.55), dog = close ? this.hero : this.runner
    this.hero.group.visible = this.runner.group.visible = false
    dog.update({ len: sim.len, at: sim.at, phase: sim.phase, run, air: !sim.grounded, vy: sim.vy, low: sim.over ? 0.8 : sim.low, side: sim.side, t: this.clock, pose: facing, bandana: sim.bandana, rolled: this.calm ? 1e3 : sim.d - sim.rolledAt, rollLength: sim.speed * 0.42 })
    dog.group.visible = sim.safe <= 0 || this.calm || Math.sin(sim.t * 34) > -0.4

    // At home the camera sits in front of him. Starting a run swings it round behind,
    // and the end of a run brings it back to his face.
    const tall = this.camera.aspect < 1
    const behind = new THREE.Vector3(sim.x * 0.72, 3 + sim.h * 0.75 + (tall ? 1.1 : 0) + sim.len * (tall ? 0.52 : 0.62), sim.len * (tall ? 1 : 1.2) + (tall ? 4.6 : 4.3))
    const aim = new THREE.Vector3(sim.x * 0.8, 0.7 + sim.h * 0.7, -5 + sim.len * 0.42)
    const front = tall ? new THREE.Vector3(2.25, 1.2, -3.3) : new THREE.Vector3(2.35, 1.2, -3)
    const look = tall ? new THREE.Vector3(0.04, 0.5, 0.35) : new THREE.Vector3(0.05, 0.62, 0.35)
    // On wide screens he stands to the right, leaving room for the menu.
    if (!tall) look.x += 1.05
    if (sim.over && !tall) front.multiplyScalar(0.9)
    front.x += sim.x; front.y += sim.h; look.x += sim.x; look.y += sim.h
    let k = 1 - this.pose
    if (sim.over) k = this.calm ? 1 : sim.ending
    k = k * k * (3 - 2 * k)
    // Swing round his side rather than through him.
    this.camera.position.lerpVectors(front, behind, k).add(new THREE.Vector3(Math.sin(k * Math.PI) * 2.4, Math.sin(k * Math.PI) * 0.7, 0))
    if (sim.shake > 0 && !this.calm) this.camera.position.x += Math.sin(sim.t * 70) * 0.13 * sim.shake
    this.camera.lookAt(look.lerp(aim, k))
    this.canvas.style.background = `linear-gradient(${this.street.sky[0]}, ${this.street.sky[1]} 46%)`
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
  if (p.kind === 'bone') return m
  m.scale.setScalar(1.15)
  const glow = new THREE.Sprite(p.kind === 'gold' ? glowGold : p.kind === 'bandana' ? glowOrange : glowWarm)
  glow.scale.setScalar(2.1)
  m.add(glow)
  if (p.kind === 'sausage') {
    const tag = new THREE.Sprite(plusOne)
    tag.scale.set(0.85, 0.5, 1)
    tag.position.y = 0.95
    m.add(tag)
  }
  return m
}
