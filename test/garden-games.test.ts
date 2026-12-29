import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { BadgerRules } from '../src/games/badger.ts'
import { BallRules, LEVELS, BALL } from '../src/games/ball.ts'
import { ANGLE, BathRules, H, middle, ROOMS, SIGHT, W } from '../src/games/bath.ts'
import { BeachRules } from '../src/games/beach.ts'
import { FetchRules } from '../src/games/fetch.ts'
import { LeafRules } from '../src/games/leaf.ts'
import { RULES, type GameId } from '../src/games/list.ts'
import { ParkRules } from '../src/games/park.ts'
import { PoolRules } from '../src/games/pool.ts'
import type { GameEvent, Rules, Touch } from '../src/games/rules.ts'
import { SnakeRules } from '../src/games/snake.ts'
import { SEA, SurfRules } from '../src/games/surf.ts'
import { seeded } from './bot.ts'

const DT = 1 / 120
const at = (x: number, z: number, sx = 0, sy = 0): Touch => ({ x, z, sx, sy })
/** Plays until the game ends or time runs out, thinking 30 times a second. */
function play<R extends Rules>(g: R, secs: number, think: (g: R) => void) {
  for (let i = 0; i < secs / DT && !g.finished; i++) { if (i % 4 === 0 && !g.over) think(g); g.update(DT) }
  return g
}

test('every Big Ball level can be won', () => {
  LEVELS.forEach((l, level) => {
    const g = play(new BallRules({ level, random: seeded(1) }), 90, (g) => {
      const { ball: b, dog: d } = g
      // Aim at the goal, or round whatever is in the way.
      let tx = 0, tz = -7.4
      const len = Math.hypot(tx - b.x, tz - b.z)
      for (const o of g.things) {
        const ux = (tx - b.x) / len, uz = (tz - b.z) / len, along = (o.x - b.x) * ux + (o.z - b.z) * uz, off = (o.x - b.x) * -uz + (o.z - b.z) * ux
        if (along > 0 && along < 4 && Math.abs(off) < o.r + BALL + 0.15) { const s = off > 0 ? -1 : 1, r = o.r + BALL + 0.5; tx = o.x + -uz * s * r; tz = o.z + ux * s * r; break }
      }
      const gx = b.x - tx, gz = b.z - tz, n = Math.hypot(gx, gz) || 1, bx = b.x + (gx / n) * 1.5, bz = b.z + (gz / n) * 1.5
      const behind = ((d.x - b.x) * gx + (d.z - b.z) * gz) / n > 0.75 && Math.abs((d.x - b.x) * gz - (d.z - b.z) * gx) / n < 0.45
      if (behind) g.axis = { x: (b.x - d.x) / 1.5, z: (b.z - d.z) / 1.5 }
      else {
        // Go round the ball, not through it.
        const near = Math.hypot(d.x - b.x, d.z - b.z) < 1.5, ahead = ((d.x - b.x) * gx + (d.z - b.z) * gz) / n < 0.3
        let wx = bx - d.x, wz = bz - d.z
        if (near && ahead) { const s = Math.sign((d.x - b.x) * gz - (d.z - b.z) * gx) || 1; wx += (gz / n) * s * 3; wz -= (gx / n) * s * 3 }
        const m = Math.hypot(wx, wz) || 1
        g.axis = { x: wx / m, z: wz / m }
      }
    })
    assert.ok(g.stars > 0, `level ${level + 1} was never won`)
    assert.ok(l.par > 3)
  })
})

test('every room in Bath Escape has a way out that is never seen', () => {
  ROOMS.forEach((grid, room) => {
    assert.equal(grid.length, H)
    for (const row of grid) assert.equal(row.length, W, `room ${room + 1}: ${row}`)
    const g = new BathRules({ random: seeded(1) })
    while (g.room < room) { g.dog.x = g.door.x; g.dog.z = g.door.z; g.update(DT) }
    const cell = (c: number, r: number) => grid[r]?.[c] ?? '#'
    let from = new Set<string>()
    grid.forEach((row, r) => { const c = row.indexOf('W'); if (c >= 0) from.add(`${c},${r},${c},${r}`) })
    // Every place he could be, with his tail one tile behind, as the humans walk about.
    const TICK = 0.4
    let out = false
    for (let t = 0; t < 90 && !out && from.size; t += TICK) {
      for (let i = 0; i < TICK / DT; i++) g.walk(DT)
      const next = new Set<string>()
      for (const s of from) {
        const [c, r] = s.split(',').map(Number)
        for (const [dc, dr] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const a = c + dc, b = r + dr, ch = cell(a, b)
          if (ch === '#' || ch === 'S') continue
          const spots = [middle(a, b), dc || dr ? middle(c, r) : middle(Number(s.split(',')[2]), Number(s.split(',')[3]))]
          if (g.humans.some((h) => spots.some((p) => g.sees(h, p)))) continue
          if (ch === 'D') out = true
          next.add(dc || dr ? `${a},${b},${c},${r}` : s)
        }
      }
      from = next
    }
    assert.ok(out, `room ${room + 1} has no safe way out`)
  })
  assert.ok(SIGHT > 2 && ANGLE < 1)
})

test('being seen means a bath, and three baths end the game', () => {
  const g = play(new BathRules({ random: seeded(1) }), 60, (g) => { if (g.caught <= 0) { const h = g.humans[0]; g.finger = at(h.x, h.z) } })
  assert.equal(g.finished, true)
  assert.equal(g.lives, 0)
})

test('Fetch: steering under the ball catches it, standing still does not', () => {
  let caught = 0, idle = 0
  for (let seed = 1; seed <= 12; seed++) {
    const bot = (steer: boolean) => play(new FetchRules({ random: seeded(seed) }), 120, (g) => {
      if (g.phase === 'aim') { g.throw(0.3 + (seed % 3) * 0.3, steer ? 0 : 0.9); return }
      const x = g.land?.x ?? g.ball.x
      g.finger = steer ? at(0, 0, x / 4.4 / 1.15) : at(0, 0, -0.8)
    })
    const a = bot(true), b = bot(false)
    assert.ok(a.finished && b.finished, `seed ${seed} never finished`)
    caught += a.caught; idle += b.caught
  }
  assert.ok(caught >= 60, `the bot only caught ${caught} of 72`)
  assert.ok(idle < caught / 2, `${idle} caught by accident`)
})

test('Leaf Pile Leap: every pile can be reached', () => {
  for (let seed = 1; seed <= 10; seed++) {
    let leaps = 0
    play(new LeafRules({ random: seeded(seed) }), 150, (g) => {
      if (g.phase !== 'ready' || leaps >= 30) return
      leaps++
      const need = g.pile.x - g.x
      let p = 0
      while (p < 1 && LeafRules.reach(p) < need) p += 0.005
      const lives = g.lives
      g.leap(p)
      while ((g.phase as string) === 'fly') g.update(DT)
      assert.equal(g.lives, lives, `seed ${seed}, leap ${leaps} fell short`)
    })
  }
  const g = play(new LeafRules({ random: seeded(1) }), 60, (g) => { if (g.phase === 'ready') g.leap(0) })
  assert.ok(g.finished)
})

test('Paddling Pool Splash: perfect timing is a perfect score, silence is none', () => {
  const g = play(new PoolRules({ random: seeded(1) }), 120, () => {})
  assert.deepEqual([g.finished, g.score], [true, 0])
  const p = new PoolRules({ random: seeded(1) })
  while (!p.finished) { p.update(DT); if (p.toys.some((n) => !n.hit && Math.abs(n.at - p.t) <= DT)) p.tap() }
  assert.equal(p.perfect, p.toys.length)
})

test('Badger Patrol: quick paws last, no paws lose', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const g = play(new BadgerRules({ random: seeded(seed) }), 90, (g) => {
      // Three boops a second at most.
      if (Math.floor(g.t * 3) === Math.floor((g.t - DT * 4) * 3)) return
      const p = g.pops.filter((p) => !p.out && p.kind !== 'hedgehog' && p.t > 0.25).sort((a, b) => a.stay - a.t - (b.stay - b.t))[0]
      if (p) g.boop(p.hole)
    })
    assert.ok(g.t > 60, `seed ${seed} lost after ${g.t.toFixed(0)} seconds`)
    assert.ok(play(new BadgerRules({ random: seeded(seed) }), 90, () => {}).finished)
  }
})

test('Sausage Snake: a careful player grows, and walls end it', () => {
  let eaten = 0
  for (let seed = 1; seed <= 10; seed++) {
    const g = play(new SnakeRules({ random: seeded(seed) }), 60, (g) => {
      const s = g.snacks[0], d = g.dog, dx = s.x - d.x, dz = s.z - d.z, n = Math.hypot(dx, dz)
      g.axis = { x: dx / n, z: dz / n }
    })
    eaten += g.eaten
  }
  assert.ok(eaten >= 60, `only ${eaten} eaten in ten games`)
  assert.ok(play(new SnakeRules({ random: seeded(1) }), 30, () => {}).finished)
})

test('Surf Sausage: there is always a way through', () => {
  let far = 0
  for (let seed = 1; seed <= 20; seed++) {
    const g = play(new SurfRules({ random: seeded(seed) }), 60, (g) => {
      const bad = (x: number) => g.things.reduce((n, f) => n + (!f.used && ['rock', 'buoy', 'jelly'].includes(f.kind) && f.z > g.z - 1 && f.z < g.z + 16 && Math.abs(f.x - x) < f.r + 0.75 ? 20 / (1 + f.z - g.z + 1) : 0), 0)
      let best = g.x, cost = Infinity
      for (let x = -SEA + 0.2; x <= SEA; x += 0.2) { const c = bad(x) * 3 + Math.abs(x - g.x) * 0.4; if (c < cost) { cost = c; best = x } }
      g.finger = at(0, 0, g.h > 0 ? g.x / SEA / 1.1 : best / SEA / 1.1)
    })
    if (g.z > 350) far++
  }
  assert.ok(far >= 14, `the bot only got far in ${far} of 20`)
})

test('Beach Day: digging finds treasure, and the tide always wins', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const g = play(new BeachRules({ random: seeded(seed) }), 400, (g) => {
      const c = g.cells.filter((c) => c.hides && c.hides !== 'crab' && c.z > g.water).sort((a, b) => a.z - b.z)[0]
      if (c) g.finger = at(c.x, c.z); else g.finger = undefined
    })
    assert.ok(g.finished, `seed ${seed} never ended`)
    assert.ok(g.finds.length >= 4, `seed ${seed} found ${g.finds.length}`)
    assert.ok(play(new BeachRules({ random: seeded(seed) }), 200, () => {}).finished)
  }
})

test('Long Dog Park: rivals grow, crash and come back, and a careful Winston lasts', () => {
  let longest = 0, pops = 0, far = 0
  for (let seed = 1; seed <= 8; seed++) {
    let out = 0
    const g = play(new ParkRules({ random: seeded(seed) }), 60, (g) => {
      if (g.t % 0.17 < DT * 4) (g as unknown as { think(r: unknown): void }).think(g.me)
      const n = g.rivals.filter((r) => r.out).length
      if (n > out) pops += n - out
      out = n
    })
    longest = Math.max(longest, ...g.rivals.map((r) => r.dog.len))
    if (g.t > 25) far++
    assert.ok(g.food.length < 480, `${g.food.length} treats is more than can be drawn`)
  }
  assert.ok(longest > 6 && pops > 8 && far >= 4, `longest ${longest}, ${pops} pops, ${far} of 8 lasted`)
  assert.ok(play(new ParkRules({ random: seeded(1) }), 60, () => {}).finished, 'the fence never stopped him')
})

test('every game ends once, repeats from its seed, and uses no browser code', () => {
  for (const id of Object.keys(RULES) as GameId[]) {
    const run = () => {
      const events: GameEvent[] = [], g: Rules = new RULES[id]({ random: seeded(5), emit: (e) => events.push(e) })
      const poke = seeded(9)
      play(g, 200, (g) => { if (poke() < 0.08) { g.release(); g.press(at(poke() * 8 - 4, poke() * 12 - 6, poke() * 2 - 1, poke() * 2 - 1)) } })
      assert.equal(g.hud().length, 3)
      assert.ok(Number.isFinite(g.score))
      return { score: g.score, ends: events.filter((e) => e.type === 'finished').length, done: g.finished }
    }
    const a = run()
    assert.deepEqual(a, run(), `${id} is not repeatable`)
    assert.equal(a.ends, a.done ? 1 : 0)
  }
  for (const f of readdirSync('src/games').filter((f) => f.endsWith('.ts') && f !== 'play.ts')) assert.doesNotMatch(readFileSync(`src/games/${f}`, 'utf8'), /\b(document|window|navigator|localStorage|Math\.random\()\b/, f)
})
