import { hypot } from '../src/leaderboard/exact.ts'
import { Recording, seeded } from '../src/leaderboard/replay.ts'
import type { GameId } from '../src/games/list.ts'
import { GardenRun, inputs, RANKED, startLevel } from '../src/games/ranked.ts'
import { heel } from './heel.ts'
import { scramble } from './scramble.ts'
import type { Rules, Touch } from '../src/games/rules.ts'

/** Pokes at a garden game with fingers and keys, sometimes sensibly, and records it. Runs in Node and in browsers. */
export function monkeyRun(id: GameId, seed: number, seconds: number) {
  const run = new GardenRun(id, seed, startLevel(id)), rec = new Recording(RANKED[id], run), paw = seeded(seed + 1000), r: Rules = run.rules
  let finger = false
  const touch = (x: number, z: number, sx: number, sy: number): Touch => ({ x, z, sx, sy })
  for (let i = 0; i < seconds * 120 && !run.over; i++) {
    if (i % 6 === 0) {
      const p = paw(), any = touch(paw() * 8 - 4, paw() * 12 - 6, paw() * 2 - 1, paw() * 2 - 1)
      let aim: Touch | undefined
      const g = r as any
      if (id === 'snake' || id === 'park') {
        const list = id === 'snake' ? g.snacks : g.food, d = g.dog
        let near = 1e9, tx = 0, tz = 0
        for (const f of list) { const x = f.x - d.x, z = f.z - d.z, n = hypot(x, z); if (n < near) { near = n; tx = x / (n || 1); tz = z / (n || 1) } }
        aim = touch(0, 0, tx * 0.3, -tz * 0.3)
        if (!finger) { rec.input(...inputs.touch(id, 'press', touch(0, 0, 0, 0))); finger = true }
        if (p < 0.01) rec.input(...inputs.act(paw() < 0.5))
      } else if (id === 'beach') { const c = g.cells.find((c: any) => c.hides && c.z > g.water + 1); if (c && p < 0.9) aim = touch(c.x + paw() * 0.4, c.z, 0, 0) }
      else if (id === 'ball') aim = touch(g.ball.x, g.ball.z + (g.dog.z > g.ball.z + 1 ? 0 : 2), 0, 0)
      else if (id === 'fetch' && g.phase === 'chase') aim = touch(0, 0, (g.land?.x ?? g.ball.x) / 5, 0)
      else if (id === 'badger') { const h = g.pops.find((p: any) => !p.out && p.kind !== 'hedgehog'); if (h && p < 0.3) { const at = [-2.4, 0, 2.4]; rec.input(...inputs.touch(id, 'press', touch(at[h.hole % 3], -3.6 + Math.floor(h.hole / 3) * 2.4, 0, 0))) } }
      else if (id === 'pool' && g.toys.some((t: any) => !t.hit && Math.abs(t.at - g.t) < 0.06)) { rec.input(...inputs.act(true)); rec.input(...inputs.act(false)) }
      if (id === 'fetch' && g.phase === 'aim') { rec.input(...inputs.touch(id, 'press', touch(0, 0, 0, -0.5))); for (let k = 0; k < 12; k++) rec.step(); rec.input(...inputs.touch(id, 'release', touch(0, 0, paw() * 0.2 - 0.1, 0.1 + paw() * 0.4))); finger = false; continue }
      if (id === 'bowl') {
        if (g.phase === 'slide' && p < 0.02) { rec.input(...inputs.act(true)); rec.input(...inputs.act(false)) }
        if (g.phase !== 'aim') { rec.step(); continue }
        const sx = paw() * 0.6 - 0.3, off = paw() * 0.3 - 0.15
        rec.input(...inputs.touch(id, 'press', touch(0, 0, 0, -0.6)))
        for (const [x, y] of [[sx, -0.6], [sx + paw() * 0.1, -0.4], [sx + off, -0.1]]) { rec.input(...inputs.touch(id, 'drag', touch(0, 0, x, y))); for (let k = 0; k < 7; k++) rec.step() }
        rec.input(...inputs.touch(id, 'release', touch(0, 0, sx + off, paw() * 0.4)))
        continue
      }
      if (id === 'tennis') {
        if (g.phase === 'coming' && g.due - g.t < 0.1 && g.swing.t > 0.3) {
          for (let k = Math.floor(paw() * 10); k > 0; k--) rec.step()
          const fast = 0.05 + paw() * 0.3
          rec.input(...inputs.touch(id, 'press', touch(0, 0, -0.2, 0)))
          for (let n = 1; n < 4; n++) { for (let k = 0; k < 3; k++) rec.step(); rec.input(...inputs.touch(id, 'drag', touch(0, 0, -0.2 + n * fast, 0.03 * n))) }
          rec.input(...inputs.touch(id, 'release', touch(0, 0, -0.2 + 3 * fast, 0.1)))
        }
        rec.step(); continue
      }
      if (id === 'drop') {
        const at = (g.phase === 'look' || g.phase === 'offer') && p < 0.3 ? g.ball : g.phase === 'stare' && p < 0.1 ? g.along([-0.3, 0.95, 2.05][Math.floor(paw() * 3)]) : undefined
        if (at) rec.input(...inputs.touch(id, 'press', touch(at.x, at.z, 0, 0)))
        rec.step(); continue
      }
      if (id === 'walk') { const hold: boolean = p < 0.05 ? !finger : heel(g); if (hold !== finger) rec.input(...inputs.act((finger = hold))); rec.step(); continue }
      if (id === 'climb') {
        const l = p < 0.8 && g.phase === 'rest' ? scramble(g) : undefined, at = l ? touch(l.x + p - 0.4, g.on.y - l.y, 0, 0) : p > 0.98 ? any : undefined
        if (p > 0.97 && p < 0.98) { rec.input(...inputs.axis(Math.floor(paw() * 3) - 1, -1)); for (let k = 0; k < 30; k++) rec.step(); rec.input(...inputs.axis(0, 0)) }
        if (at) { rec.input(...inputs.touch(id, 'press', at)); if (p < 0.2) for (let k = 0; k < 20; k++) rec.step(); rec.input(...inputs.touch(id, 'release', at)) }
        rec.step(); continue
      }
      if (id === 'leaf') { if (p < 0.12) { finger = !finger; rec.input(...inputs.act(finger)) } }
      else if (id !== 'badger' && id !== 'pool') {
        if (!finger) { rec.input(...inputs.touch(id, 'press', aim ?? any)); finger = true }
        else if (aim) rec.input(...inputs.touch(id, 'drag', aim))
        else if (p < 0.2) rec.input(...inputs.touch(id, 'drag', any))
        else if (p < 0.24) { rec.input(...inputs.touch(id, 'release', any)); finger = false; rec.input(...inputs.axis(Math.floor(paw() * 3) - 1, Math.floor(paw() * 3) - 1)) }
      }
    }
    rec.step()
  }
  // Games that are still going are ended by doing nothing until they are cut off, so stop them at the same step.
  return { inputs: rec.inputs, steps: rec.steps, over: run.over, ...run.result(), raw: raw(r) }
}

/** Every number in the rules, to the last decimal place. */
export function raw(r: Rules) {
  const out: number[] = [], seen = new Set<object>()
  const look = (v: unknown, deep: number) => {
    if (typeof v === 'number') out.push(v)
    else if (v && typeof v === 'object' && deep < 5 && !seen.has(v)) { seen.add(v); for (const x of Object.values(v)) look(x, deep + 1) }
  }
  look(r, 0)
  return out
}

/** Plays a recording again for exactly this many steps. */
export function again(id: GameId, seed: number, recorded: number[][], steps: number, over: boolean) {
  const run = RANKED[id].start(seed, 0)
  let next = 0, due = recorded[0]?.[0]
  for (let i = 0; i <= steps && !run.over; i++) {
    while (next < recorded.length && due === i) { if (!run.input(recorded[next].slice(1))) throw new Error('refused'); due += recorded[++next]?.[0] ?? 0 }
    if (i < steps || over) run.step()
  }
  return { ...run.result(), raw: raw(run.rules) }
}
