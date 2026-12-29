import type { Matrix4, PerspectiveCamera, Vector3 } from 'three'
import type { BadgerRules } from '../src/games/badger.ts'
import type { BallRules } from '../src/games/ball.ts'
import type { BathRules } from '../src/games/bath.ts'
import type { BeachRules } from '../src/games/beach.ts'
import type { BowlRules } from '../src/games/bowl.ts'
import type { DropRules } from '../src/games/drop.ts'
import type { ClimbRules } from '../src/games/climb.ts'
import { HALF, type FetchRules } from '../src/games/fetch.ts'
import { HOLES } from '../src/games/badger.ts'
import { LeafRules } from '../src/games/leaf.ts'
import type { GameId } from '../src/games/list.ts'
import type { ParkRules, Runner } from '../src/games/park.ts'
import type { PoolRules } from '../src/games/pool.ts'
import type { Rules, Touch } from '../src/games/rules.ts'
import { PIT, type SnakeRules } from '../src/games/snake.ts'
import type { SurfRules } from '../src/games/surf.ts'
import { WIND, type TennisRules } from '../src/games/tennis.ts'
import type { WalkRules } from '../src/games/walk.ts'
import { heel } from '../test/heel.ts'
import { scramble } from '../test/scramble.ts'
import type { Move } from '../src/long-dog-run/ranked.ts'
import type { Sim } from '../src/long-dog-run/sim.ts'
import { think } from '../test/bot.ts'

/** Plays each game well enough to film. Runs in the browser, driven by previews.ts. */
interface Bot<R> {
  /** Called 60 times a second. */
  play: (r: R) => void
  /** The moment worth filming. The clip ends `after` seconds later. */
  until: (r: R) => boolean
  after: number
  level?: number
  /** How far to zoom in on Winston, and where he sits: 0 is the middle, 1 is the bottom edge. */
  zoom: number
  low?: number
  /** How far through the clip its still is, from 0 to 1. */
  still: number
}
const ground = (x: number, z: number): Touch => ({ x, z, sx: 0, sy: 0 })
const screen = (sx: number): Touch => ({ x: 0, z: 0, sx, sy: 0 })
const hold = (r: Rules, p: Touch) => { if (r.finger) r.drag(p); else r.press(p) }

let last = 0
const BOTS: { [K in GameId]: () => Bot<never> } = {
  park: (): Bot<ParkRules> => ({
    // Winston thinks the way his rivals do.
    play: (r) => { if (Math.round(r.t * 60) % 10 === 0) (r as unknown as { think(me: Runner): void }).think(r.me) },
    until: (r) => r.dog.len > 6.5, after: 1.5, zoom: 1.7, still: 0.6,
  }),
  snake: (): Bot<SnakeRules> => ({
    play: (r) => {
      const { dog } = r, s = r.snacks[0]
      if (!s) return
      let best = Infinity
      for (let i = -5; i <= 5; i++) {
        const h = dog.heading + i * 0.3, x = -Math.sin(h), z = -Math.cos(h), d = Math.hypot(s.x - dog.x, s.z - dog.z) || 1
        let cost = 1 - (x * (s.x - dog.x) + z * (s.z - dog.z)) / d
        for (const ahead of [0.9, 1.6, 2.4]) {
          const px = dog.x + x * ahead, pz = dog.z + z * ahead
          if (Math.abs(px) > PIT.x - 0.3 || Math.abs(pz) > PIT.z - 0.3) cost += 6 / ahead
          for (let b = 1.6; b < dog.len; b += 0.3) { const q = dog.body(b); if (Math.hypot(q.x - px, q.z - pz) < 0.75) { cost += 6 / ahead; break } }
          if (r.buckets.some((q) => Math.hypot(q.x - px, q.z - pz) < 0.9)) cost += 6 / ahead
        }
        if (cost < best) { best = cost; r.axis = { x, z } }
      }
    },
    until: (r) => r.eaten >= 11, after: 1, zoom: 1.8, still: 0.4,
  }),
  badger: (): Bot<BadgerRules> => ({
    play: (r) => {
      const p = r.pops.find((q) => !q.out && q.kind !== 'hedgehog' && q.t > 0.5)
      if (!p || r.t - last < 0.5) return
      last = r.t
      r.press(ground(HOLES[p.hole].x, HOLES[p.hole].z + 0.35)); r.release()
    },
    until: (r) => r.t > 24, after: 0, zoom: 1.4, still: 0.4,
  }),
  ball: (): Bot<BallRules> => ({
    level: 3,
    play: (r) => {
      const { ball: b, dog } = r, goal = -7.4, d = Math.hypot(b.x, goal - b.z) || 1, ux = -b.x / d, uz = (goal - b.z) / d
      // Get behind the ball, then run through it at the goal.
      const side = (dog.x - b.x) * uz - (dog.z - b.z) * ux, behind = (dog.x - b.x) * ux + (dog.z - b.z) * uz
      const ready = behind < -0.5 && Math.abs(side) < 0.4
      const round = behind > -0.4 ? 1.5 * (Math.sign(side) || 1) : 0
      hold(r, ready ? ground(b.x + ux * 1.5, b.z + uz * 1.5) : ground(b.x - ux * 1.7 + uz * round, b.z - uz * 1.7 - ux * round))
    },
    until: (r) => r.over, after: 0.7, zoom: 2, still: 0.8,
  }),
  bowl: (): Bot<BowlRules> => ({
    play: (r) => { if (r.phase === 'aim' && r.t > 0.6) { r.x = 0.3; r.bowl(0.7, 0, 0.6) } },
    until: (r) => r.phase === 'result' && r.strikes > 0, after: 0.7, zoom: 1, still: 0.52,
  }),
  tennis: (): Bot<TennisRules> => ({
    // Side to side, then a smash away from the badger.
    play: (r) => {
      const smash = r.rally > 3, aim = smash ? (r.badger.x > 0 ? -0.7 : 0.7) : r.rally % 2 ? 0.5 : -0.5
      if (r.phase === 'coming' && r.swing.t > 0.5 && r.t >= r.due - WIND + aim * r.margin) r.start(smash ? 1 : 0.5)
    },
    until: (r) => r.phase === 'point' && r.won && r.rally > 4, after: 0.7, zoom: 1.15, low: -0.3, still: 0.3,
  }),
  drop: (): Bot<DropRules> => ({
    // A cheeky grab that fails, then a poke that works.
    play: (r) => {
      if (r.phase === 'stare' && r.at > 0.45) { if (r.balls === 2 && r.streak) r.grab(); else r.poke(r.balls % 2 ? 'tummy' : 'bum') }
      if (r.open && r.at > 0.4) r.grab()
    },
    until: (r) => r.balls === 3 && r.phase === 'away', after: 0.4, zoom: 1.25, still: 0.6,
  }),
  walk: (): Bot<WalkRules> => ({
    play: (r) => r.act(heel(r)),
    until: (r) => r.you.z > 40 && r.nosing > 0.5 && Math.abs(r.dog.x) > 1.5, after: 0.5, zoom: 1.2, still: 0.9,
  }),
  climb: (): Bot<ClimbRules> => ({
    play: (r) => { const l = r.phase === 'rest' && r.at > 0.12 ? scramble(r) : undefined; if (l) { r.press(ground(l.x, r.on.y - l.y)); r.release() } },
    until: (r) => r.high > 26 && r.sausages > 3 && r.phase === 'haul' && r.paws.y - r.bum.y > 2.4, after: 0.9, zoom: 1.5, still: 0.72,
  }),
  fetch: (): Bot<FetchRules> => ({
    play: (r) => {
      if (r.phase === 'aim') { if (r.t - last > 1.6) r.throw(0.85, 0.35) } else if (r.phase !== 'chase') last = r.t
      else {
        let x = r.land?.x ?? r.ball.x
        const h = r.hazards.find((q) => !q.hit && q.z > r.z && q.z < r.z + 5 && Math.abs(q.x - x) < 1.3)
        if (h) x = h.x + (x > h.x ? 1.4 : -1.4)
        hold(r, screen(x / HALF / 1.15))
      }
    },
    until: (r) => r.phase === 'caught' && r.throwNo > 1, after: 0.6, zoom: 1.1, still: 0.66,
  }),
  leaf: (): Bot<LeafRules> => {
    let up = 0
    return {
      play: (r) => {
        if (r.phase === 'ready') { up = 0; r.act(true) } else if (r.phase === 'wind') { if (LeafRules.reach(r.power) >= r.pile.x - r.x) r.act(false) } else if (r.phase === 'fly') { up += 1 / 60; r.act(up > 0.12 && up < 0.12 + (Math.PI * 2) / 9.5) } else r.act(false)
      },
      until: (r) => r.phase === 'landed' && r.leaps >= 3 && r.pile.x > 0 && up > 0.9, after: 0.9, zoom: 1, still: 0.55,
    }
  },
  pool: (): Bot<PoolRules> => ({
    play: (r) => { if (r.toys.some((q) => !q.hit && Math.abs(q.at - r.t) < 0.02)) r.tap() },
    until: (r) => r.t > 27, after: 0, zoom: 1.15, still: 0.5,
  }),
  bath: (): Bot<BathRules> => ({
    play: (r) => {
      const h = r.humans[0], table = r.dog.z > 1.5 && r.dog.z < 3.4
      // Wait under the table until nobody is looking.
      const wait = table && !(h.x > 0.8 && h.to === 'b') && !(h.x < -0.8 && h.to === 'a')
      if (wait) { r.release(); r.axis = { x: 0, z: 0 } } else hold(r, ground(0, r.dog.z - 3))
    },
    until: (r) => r.dog.z < -4.6, after: 0, zoom: 1.9, still: 0.6,
  }),
  beach: (): Bot<BeachRules> => ({
    play: (r) => {
      const n = r.nose, c = r.cells.filter((q) => q.hides && q.hides !== 'crab' && q.z > r.water + 1).sort((a, b) => Math.hypot(a.x - n.x, a.z - n.z) - Math.hypot(b.x - n.x, b.z - n.z))[0]
      if (c) hold(r, ground(c.x + Math.sin(r.t * 22) * 0.3, c.z))
    },
    until: (r) => r.finds.length >= 3, after: 1, zoom: 1.6, still: 0.62,
  }),
  surf: (): Bot<SurfRules> => {
    let air = 0
    return {
      play: (r) => {
        if (r.h > 0) { air += 1 / 60; r.release(); r.axis = { x: air < (Math.PI * 2) / 7.5 ? 1 : 0, z: 0 }; return }
        air = 0; r.axis = { x: 0, z: 0 }
        const f = r.things.find((q) => ['bone', 'sausage', 'ramp'].includes(q.kind) && !q.used && q.z > r.z + 0.5)
        hold(r, screen((f?.x ?? 0) / 4.62))
      },
      until: (r) => r.sausages > 0 && r.h > 0 && r.vh < -5.6, after: 0.9, zoom: 1.15, still: 0.56,
    }
  },
}

type View = { camera: PerspectiveCamera; dog: { group: { position: Vector3 } } }
type Dev = { save: { best: number }; startRun(): Promise<void>; startGame(id: GameId, level?: number): Promise<void>; run: { sim: Sim; press(m: Move): void } }
declare global { interface Window { pump: (now: number) => void; dev: Dev; game: { rules?: Rules; stage: View } } }

/** Plays one game and returns its best few seconds as pictures. */
export async function film(id: GameId | 'run', width: number, height: number, seconds: number, fps: number) {
  const bot = id === 'run' ? undefined : (BOTS[id]() as Bot<Rules>), gl = document.querySelector<HTMLCanvasElement>('#gl')!
  let now = performance.now(), stop = Infinity, cx = 0, cy = 0, tick = 0
  const frames: HTMLCanvasElement[] = [], keep = Math.round(seconds * fps)
  last = 0
  if (bot) await window.dev.startGame(id as GameId, bot.level)
  else { window.dev.save.best = 1; await window.dev.startRun() }
  const { run } = window.dev

  for (; tick < 60 * 180 && tick < stop; tick++) {
    if (bot) {
      const r = window.game.rules!
      if (r.over && stop === Infinity && !bot.until(r)) throw new Error('lost')
      if (!r.over) bot.play(r)
      if (stop === Infinity && bot.until(r)) stop = tick + bot.after * 60 + 1
    } else {
      const { sim } = run
      if (sim.over) throw new Error('lost')
      think(Object.assign(Object.create(sim) as Sim, {
        move: (d: -1 | 1) => run.press(d < 0 ? 'left' : 'right'), jump: () => run.press('jump'), dive: () => run.press('dive'),
      }))
      if (stop === Infinity && sim.d > 190 && sim.h > 0.5) stop = tick + 90
    }
    window.pump((now += 1000 / 60))
    if (tick % (60 / fps)) continue

    // Zoom in on him, moving smoothly and never past the edge of the picture.
    const zoom = bot?.zoom ?? 1
    if (bot) {
      const { camera, dog } = window.game.stage, p = dog.group.position.clone().applyMatrix4(camera.matrixWorldInverse as Matrix4)
      p.y -= 0.0016 * p.z * p.z
      p.applyMatrix4(camera.projectionMatrix)
      const far = 1 - 1 / zoom, to = (v: number) => Math.max(-far, Math.min(far, v)), k = frames.length ? 0.08 : 1
      cx += (to(p.x) - cx) * k; cy += (to(-p.y - (bot.low ?? 0) / zoom) - cy) * k
    }
    const c = frames.length >= keep ? frames.shift()! : Object.assign(document.createElement('canvas'), { width, height }), g = c.getContext('2d')!
    const w = gl.width / zoom, h = gl.height / zoom, x = ((cx + 1) * gl.width - w) / 2, y = ((cy + 1) * gl.height - h) / 2
    // The sky is a CSS background, so paint it in.
    const [top, low] = getComputedStyle(gl).backgroundImage.match(/rgb\([^)]+\)/g) ?? ['#8ecbd2', '#f8e6bd'], s = height / h
    const sky = g.createLinearGradient(0, -y * s, 0, (gl.height * 0.55 - y) * s)
    sky.addColorStop(0, top); sky.addColorStop(1, low)
    g.fillStyle = sky; g.fillRect(0, 0, width, height)
    g.imageSmoothingQuality = 'high'
    g.drawImage(gl, x, y, w, h, 0, 0, width, height)
    frames.push(c)
  }
  if (stop === Infinity) throw new Error('never got there')
  // Start at the still and go round, so a clip begins and ends on the picture it replaces.
  frames.push(...frames.splice(0, Math.floor(frames.length * (bot?.still ?? 0.4))))
  return frames.map((c) => c.toDataURL('image/jpeg', 0.95))
}
