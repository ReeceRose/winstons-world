import * as THREE from 'three'
import { sfx } from './audio'
import { Dog } from './dog3d'
import { persist, save } from './save'
import { LANE, PROPS, RAMP, ROOF, Street, VAN } from './street'
import { curved, solid } from './toon'

const GRAVITY = 25
const JUMP = 9
const DUCK_TIME = 0.75
const BASE_LEN = 1.5
const PER_SAUSAGE = 0.34
const MAX_SAUSAGES = 10
/** A crash costs this many sausages. With none left, the run ends. */
const CRASH_COST = 3
const STAGE_LEN = 650

type Kind = 'van' | 'jump' | 'duck'
interface Block { kind: Kind; lane: number; z: number; len: number; ramp: boolean; v: number; mesh: THREE.Object3D; hit?: { x: number; y: number; vy: number } }
interface Stream { z: number; w: number; mesh: THREE.Object3D }
interface Pickup { kind: 'bone' | 'sausage' | 'gold'; x: number; y: number; z: number; mesh: THREE.Object3D }

export interface Result { score: number; metres: number; longest: number; bones: number; newBest: boolean }
export interface Hooks { over: (r: Result) => void; say: (text: string, big?: boolean) => void }

let renderer: THREE.WebGLRenderer | undefined

/** 0 is full quality. Slower phones step down, and stay down for later runs. */
let quality = 0
const PIXEL_RATIO = [2, 1.5, 1]

export class Run {
  d = 0
  x = 0
  h = 0
  vy = 0
  lane = 0
  sausages = 1
  len = BASE_LEN + PER_SAUSAGE
  speed = 14
  duck = 0
  zoom = 0
  safe = 0
  score = 0
  bones = 0
  longest = 1
  over = false
  blocks: Block[] = []
  streams: Stream[] = []
  pickups: Pickup[] = []

  private from = 0
  private grounded = true
  private low = 0
  private side = 0
  private t = 0
  private phase = 0
  private shake = 0
  private endTimer = 0
  private frameAvg = 1 / 60
  private frames = 0
  private jumpBuffer = 0
  private coyote = 0
  private spawnZ = 45
  private hints: { z: number; text: string }[] = []
  private trail: { d: number; x: number; h: number }[] = [{ d: -20, x: 0, h: 0 }]
  private bits: { m: THREE.Mesh; v: THREE.Vector3; life: number }[] = []

  private scene = new THREE.Scene()
  private world = new THREE.Group()
  private camera = new THREE.PerspectiveCamera(60, 1, 0.1, 160)
  private street: Street
  private dog = new Dog(save.worn)

  constructor(private canvas: HTMLCanvasElement, private hooks: Hooks, touch: boolean, private calm: boolean) {
    renderer ??= new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    renderer.shadowMap.enabled = true
    this.scene.add(this.world, this.dog.group)
    this.street = new Street(this.scene, this.world)
    this.resize()
    if (save.best === 0) this.lesson(touch)
  }

  resize() {
    const w = innerWidth, h = innerHeight
    renderer!.setPixelRatio(Math.min(devicePixelRatio || 1, PIXEL_RATIO[quality]))
    renderer!.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.fov = w < h ? 72 : 56
    this.camera.updateProjectionMatrix()
  }

  /** The first run teaches each move once, with room to react. */
  private lesson(touch: boolean) {
    const say = (z: number, swipe: string, key: string) => this.hints.push({ z, text: touch ? swipe : key })
    say(4, 'Swipe left or right to change lane', '← → to change lane')
    this.van(0, 42, false)
    say(48, 'Swipe up to jump', '↑ or space to jump')
    for (const l of [-1, 0, 1]) this.add('jump', l, 82)
    say(88, 'Swipe down to duck', '↓ to duck')
    for (const l of [-1, 0, 1]) this.add('duck', l, 120)
    say(126, 'Sausages make you longer', 'Sausages make you longer')
    for (const l of [-1, 0, 1]) this.drop('sausage', l, 142)
    say(152, 'Longer than the stream? Walk across!', 'Longer than the stream? Walk across!')
    this.stream(180, 1.5)
    this.spawnZ = 215
  }

  // Input
  move(dir: -1 | 1) {
    if (this.over) return
    const to = Math.max(-1, Math.min(1, this.lane + dir))
    if (to === this.lane) return
    this.from = this.lane
    this.lane = to
  }
  jump() { if (!this.over) this.jumpBuffer = 0.15 }
  dive() {
    if (this.over) return
    this.duck = DUCK_TIME
    if (!this.grounded) this.vy = Math.min(this.vy, -15)
  }

  // Course building
  private place(mesh: THREE.Object3D, x: number, y: number, z: number) {
    mesh.position.set(x, y, -z)
    this.world.add(mesh)
    return mesh
  }
  private add(kind: 'jump' | 'duck', lane: number, z: number) {
    const geo = kind === 'duck' ? PROPS.washing : Math.random() < 0.5 ? PROPS.pots : PROPS.gnome
    this.blocks.push({ kind, lane, z, len: 0.6, ramp: false, v: 0, mesh: this.place(solid(geo), lane * LANE, 0, z) })
  }
  private van(lane: number, z: number, ramp: boolean, v = 0) {
    const g = new THREE.Group()
    g.add(solid(PROPS.vans[Math.floor(Math.random() * 3)]))
    if (ramp) g.add(solid(PROPS.ramp))
    this.blocks.push({ kind: 'van', lane, z, len: VAN, ramp, v, mesh: this.place(g, lane * LANE, 0, z) })
  }
  private stream(z: number, w: number) {
    const m = solid(PROPS.stream, water)
    m.scale.z = w
    m.castShadow = false
    this.streams.push({ z, w, mesh: this.place(m, 0, 0.03, z + w / 2) })
  }
  private drop(kind: Pickup['kind'], lane: number, z: number, y = 0.6) {
    const m = solid(PROPS[kind])
    if (kind !== 'bone') m.scale.setScalar(1.15)
    this.pickups.push({ kind, x: lane * LANE, y, z, mesh: this.place(m, lane * LANE, y, z) })
  }
  private row(lane: number, z: number, n: number, y = 0.6) { for (let i = 0; i < n; i++) this.drop('bone', lane, z + i * 1.5, y) }

  private spawn() {
    const hard = Math.min(1, this.d / 1800)
    const z = this.spawnZ
    const lanes = [-1, 0, 1].sort(() => Math.random() - 0.5)
    const small = (): 'jump' | 'duck' => (Math.random() < 0.55 ? 'jump' : 'duck')
    const roll = Math.random()
    let used = 1
    if (roll < 0.24) {
      // Vans in one or two lanes, something small in the open one.
      const two = Math.random() < 0.35 + 0.4 * hard
      this.van(lanes[0], z, false)
      if (two) this.van(lanes[1], z, false)
      if (Math.random() < 0.3 + hard * 0.4) this.add(small(), lanes[2], z + 4)
      else this.row(lanes[2], z, 5)
      used = VAN
    } else if (roll < 0.44) {
      // Up the ramp and along the roofs.
      const n = 2 + Math.floor(Math.random() * 2)
      for (let i = 0; i < n; i++) this.van(lanes[0], z + RAMP + i * (VAN + 0.05), i === 0)
      this.row(lanes[0], z + RAMP + 1, n * 5 - 2, ROOF + 0.6)
      if (Math.random() < 0.6) this.drop('sausage', lanes[0], z + RAMP + n * VAN - 1.6, ROOF + 0.6)
      this.add(small(), lanes[1], z + RAMP + 6)
      if (hard > 0.3) this.van(lanes[2], z + RAMP, false)
      used = RAMP + n * VAN
    } else if (roll < 0.6) {
      this.add('jump', lanes[0], z)
      for (let i = -2; i <= 2; i++) this.drop('bone', lanes[0], z + 0.3 + i * 1.5, 2 - i * i * 0.3)
      this.add('duck', lanes[1], z)
      if (Math.random() < 0.3 + hard * 0.5) this.add(small(), lanes[2], z)
    } else if (roll < 0.74) {
      const w = 1.4 + Math.random() * (1.6 + 1.8 * hard)
      this.stream(z, w)
      this.row(lanes[0], z + w + 2, 3)
      used = w
    } else if (roll < 0.74 + 0.14 * hard) {
      // Someone is driving the wrong way.
      this.van(lanes[0], z + 12, false, -7)
      this.row(lanes[1], z, 6)
      used = 22
    } else {
      this.row(lanes[0], z, 6)
      this.add(small(), lanes[1], z + 4)
      used = 9
    }
    const rest = this.speed * (1.15 - 0.3 * hard) + 3
    const s = Math.random()
    if (s < 0.05 && this.d > 250) this.drop('gold', lanes[2], z + used + rest * 0.5, 0.8)
    else if (s < 0.5) this.drop('sausage', lanes[Math.floor(Math.random() * 3)], z + used + rest * 0.5)
    this.spawnZ = z + used + rest
  }

  /** Where the body is, a distance behind the chest. The rear follows the path the front took. */
  private at = (behind: number) => {
    const goal = this.d - behind
    for (let i = this.trail.length - 1; i > 0; i--) {
      const a = this.trail[i - 1], b = this.trail[i]
      if (a.d <= goal) {
        const k = b.d === a.d ? 1 : Math.min(1, (goal - a.d) / (b.d - a.d))
        return { x: a.x + (b.x - a.x) * k, y: a.h + (b.h - a.h) * k }
      }
    }
    return { x: this.trail[0].x, y: this.trail[0].h }
  }

  /** Height of the surface under a point: road, ramp or van roof. */
  private floor(x: number, z: number) {
    let top = 0
    for (const b of this.blocks) {
      if (b.kind !== 'van' || b.hit || Math.abs(x - b.lane * LANE) > 1.1) continue
      if (z >= b.z && z <= b.z + b.len) top = Math.max(top, ROOF)
      else if (b.ramp && z > b.z - RAMP && z < b.z) top = Math.max(top, (ROOF * (z - b.z + RAMP)) / RAMP)
    }
    return top
  }

  update(dt: number) {
    this.t += dt
    this.shake = Math.max(0, this.shake - dt * 3)
    for (const b of this.bits) { b.m.position.addScaledVector(b.v, dt); b.v.y -= 16 * dt; b.life -= dt; b.m.scale.setScalar(Math.max(0.01, b.life)); if (b.life <= 0) this.world.remove(b.m) }
    this.bits = this.bits.filter((b) => b.life > 0)
    for (const b of this.blocks) if (b.hit) {
      b.hit.vy -= 26 * dt; b.hit.y += b.hit.vy * dt
      b.mesh.position.x += b.hit.x * dt; b.mesh.position.y = b.hit.y; b.mesh.position.z -= 14 * dt
      b.mesh.rotation.x -= 7 * dt; b.mesh.rotation.z += 4 * dt
    }
    if (this.over) {
      if (this.endTimer > 0 && (this.endTimer -= dt) <= 0) this.finish()
      return
    }

    const base = 14 + 12 * Math.min(1, this.d / 2600)
    this.zoom = Math.max(0, this.zoom - dt)
    this.safe = Math.max(0, this.safe - dt)
    this.duck = Math.max(0, this.duck - dt)
    this.speed += ((this.zoom > 0 ? base * 1.45 : base) - this.speed) * Math.min(1, dt * 4)
    this.d += this.speed * dt
    this.phase += dt * (9 + this.speed * 0.55)
    this.score += this.speed * dt * (1 + this.sausages * 0.1) * 1.5
    this.len += (BASE_LEN + this.sausages * PER_SAUSAGE - this.len) * Math.min(1, dt * 7)
    this.longest = Math.max(this.longest, this.sausages)
    while (this.hints.length && this.hints[0].z < this.d) this.hooks.say(this.hints.shift()!.text, true)

    // A longer dog takes longer to steer.
    const before = this.x
    const rate = LANE / (0.15 + this.sausages * 0.011)
    this.x += Math.max(-rate * dt, Math.min(rate * dt, this.lane * LANE - this.x))
    this.side += ((this.x - before) / Math.max(dt, 0.001) - this.side) * Math.min(1, dt * 14)

    const floor = this.floor(this.x, this.d)
    this.jumpBuffer -= dt
    this.coyote = this.grounded ? 0.09 : this.coyote - dt
    if (this.jumpBuffer > 0 && this.coyote > 0) {
      this.vy = JUMP; this.grounded = false; this.duck = 0
      this.jumpBuffer = this.coyote = 0
      sfx.jump()
    }
    if (this.grounded) {
      if (floor >= this.h - 0.12 && floor - this.h < 0.7) this.h = floor
      else if (floor < this.h) { this.grounded = false; this.vy = 0 }
    } else {
      this.vy -= GRAVITY * dt
      this.h += this.vy * dt
      if (this.vy <= 0 && this.h <= floor && floor - this.h < 0.8) { this.h = floor; this.vy = 0; this.grounded = true }
    }
    this.low += ((this.duck > 0 && this.grounded ? 1 : 0) - this.low) * Math.min(1, dt * 20)
    this.trail.push({ d: this.d, x: this.x, h: this.h })
    while (this.trail.length > 2 && this.trail[1].d < this.d - this.len - 1.5) this.trail.shift()

    while (this.spawnZ < this.d + 115) this.spawn()
    for (const b of this.blocks) if (b.v && !b.hit && b.z - this.d < 50) { b.z += b.v * dt; b.mesh.position.z = -b.z }
    this.collide()
    this.clean()
  }

  private collide() {
    const front = this.d + 0.5, rear = this.d - this.len
    if (this.h < 0.05 && this.grounded && this.zoom <= 0) {
      // He only gets wet when both ends are over the water.
      const s = this.streams.find((s) => rear + 0.1 > s.z && this.d < s.z + s.w)
      if (s) {
        sfx.splash()
        this.burst(this.x, 0.3, this.d - this.len / 2, '#a9e2f3', 16)
        if (this.safe <= 0) this.mishap(CRASH_COST)
        if (!this.over) { this.vy = 8; this.grounded = false }
      }
    }

    const top = this.h + (this.low > 0.4 ? 0.85 : 1.3)
    for (const b of this.blocks) {
      if (b.hit) continue
      const bx = b.lane * LANE
      const wide = b.kind === 'van' ? 1.12 : 1.15
      const nose = Math.abs(this.x - bx) < wide && front > b.z && this.d - 0.3 < b.z + b.len
      if (!nose) continue
      if (b.kind === 'van' && this.h > ROOF - 0.5) continue
      if (b.kind === 'van' && b.ramp && this.h > ROOF - 1 && this.d < b.z + 1) continue
      if (b.kind === 'jump' && this.h > 0.55) continue
      if (b.kind === 'duck' && (top < 0.95 || this.h > 2.1)) continue

      if (this.zoom > 0) {
        this.fling(b); this.score += 25; sfx.bump(); continue
      }
      // Sliding into the side of a van just bounces him back.
      const alongside = b.kind === 'van' && this.d > b.z + 1 && this.x !== this.lane * LANE
      if (alongside) {
        const back = this.from
        this.from = this.lane; this.lane = back
        if (this.safe <= 0) { this.safe = 0.7; this.shake = 0.6; sfx.bump(); if (this.sausages > 0) this.mishap(1) }
        continue
      }
      if (this.safe > 0) continue
      this.fling(b)
      this.burst(this.x, 0.8, front, '#fff4dc', 12)
      sfx.bump()
      this.mishap(CRASH_COST)
      if (this.over) return
    }

    this.pickups = this.pickups.filter((p) => {
      const got = Math.abs(p.z - this.d - 0.2) < 0.85 && Math.abs(p.x - this.x) < 1.05 && Math.abs(p.y - this.h - 0.6) < 0.95
      if (!got) return true
      this.world.remove(p.mesh)
      if (p.kind === 'bone') { this.bones++; this.score += 2; sfx.treat() }
      else if (p.kind === 'gold') { this.zoom = 5; sfx.zoom(); sfx.bark(); this.hooks.say('ZOOMIES!') }
      else {
        sfx.munch(); this.score += 10
        if (this.sausages < MAX_SAUSAGES) { this.sausages++; this.hooks.say('Longer!') }
        else { this.score += 40; this.hooks.say('Max dog! +50') }
      }
      return false
    })
  }

  private fling(b: Block) { b.hit = { x: (Math.random() < 0.5 ? -1 : 1) * 7, y: 0, vy: 11 } }

  private mishap(cost: number) {
    this.shake = Math.max(this.shake, 0.8)
    if (!this.calm) navigator.vibrate?.(cost === 1 ? 25 : 70)
    if (this.sausages === 0) {
      this.over = true
      this.endTimer = this.calm ? 0.5 : 1.7
      sfx.over()
      return
    }
    const lost = Math.min(cost, this.sausages)
    this.sausages -= lost
    this.safe = Math.max(this.safe, cost === 1 ? 0.7 : 1.5)
    this.hooks.say(`−${lost} sausage${lost > 1 ? 's' : ''}`)
    sfx.bark()
  }

  private clean() {
    const gone = this.d - 14
    const keep = <T extends { z: number; mesh: THREE.Object3D }>(list: T[], len: (t: T) => number) =>
      list.filter((o) => o.z + len(o) > gone || (this.world.remove(o.mesh), false))
    this.blocks = keep(this.blocks, (b) => b.len)
    this.streams = keep(this.streams, (s) => s.w)
    this.pickups = keep(this.pickups, () => 0)
  }

  private burst(x: number, y: number, z: number, color: string, n: number) {
    const mat = curved({ color })
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(speck, mat)
      this.place(m, x, y, z)
      this.bits.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 9, 3 + Math.random() * 6, -this.speed * 0.6 * Math.random()), life: 0.6 + Math.random() * 0.4 })
    }
  }

  private finish() {
    const score = Math.floor(this.score), longest = this.lengthCm(this.longest)
    const newBest = score > save.best
    save.best = Math.max(save.best, score)
    save.longest = Math.max(save.longest, longest)
    save.treats += this.bones
    persist()
    this.hooks.over({ score, metres: Math.floor(this.d), longest, bones: this.bones, newBest })
  }

  lengthCm(n = this.sausages) { return 55 + n * 12 }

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

  draw(dt: number) {
    this.adapt(dt)
    this.world.position.z = this.d
    this.street.update(this.d, this.over ? dt * 0.3 : dt, this.d / STAGE_LEN)
    for (const p of this.pickups) { p.mesh.rotation.y = this.t * 2.6 + p.z; p.mesh.position.y = p.y + Math.sin(this.t * 4 + p.z) * 0.06 }
    const run = this.over ? 0 : this.zoom > 0 ? 1.1 : 0.85
    this.dog.update({ len: this.len, at: this.at, phase: this.phase, run, air: !this.grounded, vy: this.vy, low: this.over ? 0.8 : this.low, side: this.side, t: this.t })
    this.dog.group.visible = this.safe <= 0 || this.calm || Math.sin(this.t * 34) > -0.4

    // Start on his face, swing behind him to run, and swing back at the end.
    const tall = this.camera.aspect < 1
    const behind = new THREE.Vector3(this.x * 0.72, 3.5 + this.h * 0.75 + (tall ? 1.1 : 0) + this.len * 0.3, this.len * 1.05 + (tall ? 5 : 4.3))
    const aim = new THREE.Vector3(this.x * 0.8, 0.7 + this.h * 0.7, -5)
    const face = new THREE.Vector3(this.x + 1.9, this.h + 1.5, tall ? -4.4 : -3.3)
    const mug = new THREE.Vector3(this.x, this.h + (tall ? 0.4 : 0.7), 0.4)
    let k = Math.min(1, this.t / 1.5)
    if (this.over) k = Math.max(0, this.endTimer / 1.7)
    if (this.calm) k = 1
    k = k * k * (3 - 2 * k)
    // Swing round his side rather than through him.
    this.camera.position.lerpVectors(face, behind, k).add(new THREE.Vector3(Math.sin(k * Math.PI) * 2.6, Math.sin(k * Math.PI) * 0.6, 0))
    if (this.shake > 0 && !this.calm) this.camera.position.x += Math.sin(this.t * 70) * 0.13 * this.shake
    this.camera.lookAt(mug.lerp(aim, k))
    this.canvas.style.background = `linear-gradient(${this.street.sky[0]}, ${this.street.sky[1]} 48%)`
    renderer!.render(this.scene, this.camera)
  }

  dispose() { this.street.dispose() }
}

const water = curved({ color: '#4fa9cf' })
const speck = new THREE.SphereGeometry(0.13, 6, 5)
