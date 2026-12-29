import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { BadgerRules } from '../src/games/badger.ts'
import { BallRules, LEVELS, BALL } from '../src/games/ball.ts'
import { ANGLE, BathRules, H, middle, ROOMS, SIGHT, W } from '../src/games/bath.ts'
import { BeachRules } from '../src/games/beach.ts'
import { BowlRules, FRAMES, marks, totals } from '../src/games/bowl.ts'
import { ClimbRules, type Ledge, type Slip } from '../src/games/climb.ts'
import { DropRules, SPOTS, type Place } from '../src/games/drop.ts'
import { FetchRules } from '../src/games/fetch.ts'
import { LeafRules } from '../src/games/leaf.ts'
import { RULES, type GameId } from '../src/games/list.ts'
import { ParkRules } from '../src/games/park.ts'
import { PoolRules } from '../src/games/pool.ts'
import type { GameEvent, Rules, Touch } from '../src/games/rules.ts'
import { SnakeRules } from '../src/games/snake.ts'
import { SEA, SurfRules } from '../src/games/surf.ts'
import { SHORT, WalkRules } from '../src/games/walk.ts'
import { DEEP, HALF as COURT, TennisRules, WIND } from '../src/games/tennis.ts'
import { seeded } from './bot.ts'
import { heel } from './heel.ts'
import { scramble } from './scramble.ts'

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

test('Fetch: any throw can be caught before it bounces', () => {
  for (const power of [0.15, 0.5, 1]) {
    let full = 0
    for (let seed = 1; seed <= 20; seed++) {
      const g = new FetchRules({ random: seeded(seed) })
      g.throw(power, 0)
      g.hazards = []
      while (g.phase === 'chase') { g.finger = at(0, 0, (g.land?.x ?? g.ball.x) / 4.4 / 1.15); g.update(DT) }
      if (g.phase === 'caught' && g.bounces === 0) full++
    }
    assert.ok(full >= 18, `power ${power}: ${full} of 20`)
  }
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

/** Plays Drop It! with a reaction time, poking each spot in turn or always the same one. */
function tease(seed: number, react: number, order: Place[], wary = true) {
  let n = 0
  return play(new DropRules({ random: seeded(seed) }), 600, (g) => {
    if (g.phase === 'stare' && g.at > react) g.poke(order[n++ % order.length])
    else if ((g.phase === 'look' || g.phase === 'offer') && g.at > react && (g.open || !wary)) g.grab()
  })
}
const ROUND: Place[] = ['bum', 'tummy', 'ear']

test('Drop It!: quicker hands get more balls, and doing nothing ends at dinner', () => {
  const balls = (react: number) => [1, 2, 3, 4, 5, 6, 7, 8].map((s) => { const g = tease(s, react, ROUND); assert.ok(g.finished, `seed ${s} never ended`); return g.balls }).reduce((a, b) => a + b) / 8
  const [quick, usual, slow] = [0.25, 0.4, 0.55].map(balls)
  assert.ok(quick > usual && usual > slow && slow >= 5, `${quick}, ${usual}, ${slow}`)
  const idle = play(new DropRules({ random: seeded(1) }), 60, () => {})
  assert.deepEqual([idle.finished, idle.score], [true, 0])
})

test('Drop It!: grabbing while he watches, or always poking his bum, does not work', () => {
  for (let seed = 1; seed <= 8; seed++) {
    assert.equal(play(new DropRules({ random: seeded(seed) }), 60, (g) => { if (g.phase === 'stare') g.grab() }).balls, 0)
  }
  const score = (order: Place[], wary = true) => { let n = 0; for (let seed = 1; seed <= 20; seed++) n += tease(seed, 0.35, order, wary).score; return n / 20 }
  const mixed = score(ROUND), one = score(['bum']), blind = score(ROUND, false)
  assert.ok(mixed > one * 1.2 && mixed > blind * 1.2, `${mixed}, one trick ${one}, never watching for a bluff ${blind}`)
})

test('Drop It!: he ignores some pokes, and sometimes lets you have it', () => {
  let ignored = 0, gifts = 0, pokes = 0
  for (let seed = 1; seed <= 20; seed++) {
    let was = ''
    play(new DropRules({ random: seeded(seed) }), 600, (g) => {
      if (g.phase !== was) { if (g.phase === 'sink') { pokes++; if (g.ignored) ignored++ } if (g.phase === 'offer') gifts++; was = g.phase }
      if (g.phase === 'stare' && g.at > 0.35) g.poke(ROUND[Math.floor(g.t * 7) % 3])
      else if (g.open && g.at > 0.35) { const had = g.balls; g.grab(); assert.equal(g.balls, had + 1) }
    })
  }
  assert.ok(ignored / pokes > 0.12 && ignored / pokes < 0.4, `${ignored} of ${pokes} ignored`)
  assert.ok(gifts > 20, `${gifts} gifts`)
})

test('Drop It!: a tap finds the nearest part of him, and the ball', () => {
  const ready = () => play(new DropRules({ random: seeded(1) }), 1, () => {})
  for (const where of Object.keys(SPOTS) as Place[]) {
    const g = ready(), p = g.along(SPOTS[where])
    g.press(at(p.x + 0.2, p.z - 0.2))
    assert.deepEqual([g.phase, g.lure], ['sink', where])
  }
  const g = ready()
  g.press(at(g.ball.x, g.ball.z + 0.3))
  assert.equal(g.phase, 'dodge')
  const miss = ready()
  miss.press(at(9, 9))
  assert.equal(miss.phase, 'stare')
})

/** Walks Winston with hands that are this many seconds late. */
function stroll(seed: number, late: number) {
  const seen: boolean[] = []
  return play(new WalkRules({ random: seeded(seed) }), 600, (g) => { seen.push(heel(g)); if (seen.length > late * 30) g.act(seen.shift()!) })
}
const SEEDS = Array.from({ length: 16 }, (_, i) => i + 1)
const mean = (f: (seed: number) => number) => SEEDS.reduce((n, s) => n + f(s), 0) / SEEDS.length

test('Walkies!: quicker hands walk further, and never or always reeling in does badly', () => {
  const [quick, slow] = [0.15, 0.5].map((late) => mean((s) => { const g = stroll(s, late); assert.ok(g.finished, `seed ${s} never ended`); return g.score }))
  const loose = mean((s) => play(new WalkRules({ random: seeded(s) }), 600, () => {}).score)
  const tight = mean((s) => play(new WalkRules({ random: seeded(s) }), 600, (g) => g.act(true)).score)
  assert.ok(quick > slow * 1.4 && slow > loose * 1.4 && loose > tight, [quick, slow, loose, tight].join(', '))
})

test('Walkies!: he goes for good and bad alike, and reeling in keeps him out of trouble', () => {
  for (const [kind, fuss] of [['smell', undefined], ['muck', 'muck'], ['goose', 'goose']] as const) for (const hold of [false, true]) {
    const g = new WalkRules({ random: seeded(1) }), only = { kind, x: 2, z: 5, done: false, t: 0 }
    g.finds = [only]; g.trees = []
    if (hold) g.act(true)
    let had: string | undefined
    for (let i = 0; i < 2 / DT; i++) { g.update(DT); had ??= g.fuss }
    assert.equal(only.done, !hold, `${kind}, holding: ${hold}`)
    assert.equal(had, hold ? undefined : fuss)
    if (hold) assert.ok(Math.hypot(g.dog.x, g.dog.z - g.you.z) <= SHORT + 0.01)
  }
})

const tapLedge = (g: ClimbRules, l?: { x: number; y: number }) => { if (l) { const p = at(l.x, g.on.y - l.y); g.press(p); g.release(p) } }
const climb = (seed: number, think: (g: ClimbRules) => void) => play(new ClimbRules({ random: seeded(seed) }), 600, think)

test('Summit Sausage: quicker hands climb higher, and mashing, greed and playing it safe do badly', () => {
  const above = (g: ClimbRules) => g.ledges.filter((l) => l.y > g.bum.y + 0.2)
  const [quick, slow] = [0.15, 0.6].map((late) => mean((s) => { const g = climb(s, (g) => { if (g.phase === 'rest' && g.at > late) tapLedge(g, scramble(g)) }); assert.ok(g.finished, `seed ${s} never ended`); return g.score }))
  const safe = mean((s) => climb(s, (g) => { if (g.phase === 'rest' && g.at > 0.3) tapLedge(g, above(g).filter((l) => l.kind === 'rock').sort((a, b) => a.y - b.y)[0]) }).score)
  const mash = mean((s) => climb(s, (g) => { if (Math.round(g.t * 30) % 6 === 0) tapLedge(g, scramble(g)) }).score)
  const greedy = mean((s) => climb(s, (g) => { if (g.phase === 'rest' && g.at > 0.3) tapLedge(g, above(g).filter((l) => l.y < g.bum.y + g.reach * 1.35).sort((a, b) => b.y - a.y)[0]) }).score)
  assert.ok(quick > slow * 1.5 && quick > safe * 2 && safe > mash * 4 && safe > greedy * 4, [quick, slow, safe, mash, greedy].join(', '))
  assert.equal(climb(1, () => {}).score, 0)
})

test('Summit Sausage: there is always a safe way up, even for the shortest dog', () => {
  for (const seed of SEEDS) {
    const g = new ClimbRules({ random: seeded(seed) }), all = new Set<Ledge>()
    g.sausages = 0
    // Lift him up the mountain to see what is laid out.
    for (let y = 0; y < 300; y += 5) { g.paws.y = g.bum.y = y; g.cloud = y - 8; g.update(DT); for (const l of g.ledges) all.add(l) }
    const been = new Set([g.on]), next = [g.on]
    let top = 0
    for (let l; (l = next.pop()); ) {
      top = Math.max(top, l.y)
      for (const n of all) if (!been.has(n) && n.kind === 'rock' && Math.hypot(Math.max(0, Math.abs(n.x - l.x) - n.half + 0.2), n.y - l.y) < g.reach) { been.add(n); next.push(n) }
    }
    assert.ok(top > 290, `seed ${seed} stops at ${top} m`)
  }
})

test('Summit Sausage: each way to slip, and what it costs', () => {
  const ledge = (y: number, o: Partial<Ledge> = {}): Ledge => ({ x: 0, y, half: 0.6, kind: 'rock', sausage: false, held: 0, gone: false, ...o })
  /** Climbs one ledge, then tries another. */
  const attempt = (second: Ledge, then: (g: ClimbRules) => void = () => {}) => {
    const g = new ClimbRules({ random: seeded(1) }), slips: Slip[] = []
    g.ledges = [g.on, ledge(1.5), second]
    let was: Slip | undefined
    const wait = (secs: number) => { for (let i = 0; i < secs / DT; i++) { g.update(DT); if (g.slip && !was) slips.push(g.slip); was = g.slip } }
    tapLedge(g, g.ledges[1]); wait(1)
    assert.equal(g.on.y, 1.5)
    tapLedge(g, second); wait(0.25); then(g); wait(3)
    return { g, slips }
  }
  const fine = attempt(ledge(3.2, { sausage: true }))
  assert.deepEqual([fine.slips, fine.g.on.y, fine.g.sausages], [[], 3.2, 2])
  assert.deepEqual([attempt(ledge(4.9))].map((r) => [r.slips, r.g.on.y]), [[['far'], 0]])
  assert.deepEqual([attempt(ledge(3.2, { kind: 'goat' }))].map((r) => [r.slips, r.g.on.y]), [[['goat'], 0]])
  assert.deepEqual([attempt(ledge(3.2, { kind: 'loose' }))].map((r) => [r.slips, r.g.on.y]), [[['loose'], 1.5]])
  // Letting go before his bum is up only costs him the stretch.
  const early = attempt(ledge(3.2), (g) => tapLedge(g, ledge(4.5)))
  assert.deepEqual([early.slips, early.g.on.y], [['early'], 1.5])
  const bonk = attempt(ledge(3.2), (g) => { g.boulders.push({ x: 0, y: 5, wait: 0, hit: false }) })
  assert.deepEqual([bonk.slips, bonk.g.sausages], [['boulder'], 0])
})

test('Summit Sausage: dragging and the arrow keys reach ledges too', () => {
  for (const keys of [false, true]) {
    const g = new ClimbRules({ random: seeded(1) })
    g.ledges = [g.on, { x: 0, y: 1.6, half: 0.6, kind: 'rock', sausage: false, held: 0, gone: false }]
    if (keys) g.axis = { x: 0, z: -1 }; else { g.press(at(0, -0.6)); g.drag(at(0.1, -1.6)) }
    for (let i = 0; i < 0.22 / DT; i++) g.update(DT)
    assert.equal(g.phase, 'reach')
    if (keys) g.axis = { x: 0, z: 0 }; else g.release()
    for (let i = 0; i < 1 / DT; i++) g.update(DT)
    assert.deepEqual([g.phase, g.on.y, g.slips], ['rest', 1.6, 0], keys ? 'keys' : 'drag')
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

test('Sausage Bowling: scores add up by the rules of tenpin', () => {
  const score = (f: number[][]) => totals(f).at(-1)
  const nine = (f: number[]) => Array.from({ length: 9 }, () => f)
  assert.equal(score([...nine([10]), [10, 10, 10]]), 300)
  assert.equal(score([...nine([9, 0]), [9, 0]]), 90)
  assert.equal(score([...nine([5, 5]), [5, 5, 5]]), 150)
  // A well-known example.
  assert.deepEqual(totals([[1, 4], [4, 5], [6, 4], [5, 5], [10], [0, 1], [7, 3], [6, 4], [10], [2, 8, 6]]), [5, 14, 29, 49, 60, 61, 77, 97, 117, 133])
  assert.deepEqual([[10], [6, 4], [0, 10], [3, 0], [10, 10, 10], [10, 3, 7], [0, 10, 10]].map(marks), ['X', '6 /', '– /', '3 –', 'X X X', 'X 3 /', '– / X'])
})

/** Bowls once at these pins, turning side on at `side` metres, and returns how many fell. */
function bowlAt(seed: number, x: number, curl = 0, side = 99, keep?: number[]) {
  const g = new BowlRules({ random: seeded(seed) })
  if (keep) g.pins.forEach((p, i) => { if (!keep.includes(i)) p.down = p.gone = true })
  g.x = x; g.bowl(0.7, 0, curl)
  while (g.phase !== 'result') { if (g.phase === 'slide' && g.z > side) g.act(true); g.update(DT) }
  return g.last
}
const rate = (f: (seed: number) => boolean) => Array.from({ length: 50 }, (_, i) => f(i + 1)).filter(Boolean).length / 50

test('Sausage Bowling: strikes take skill, and turning side on is for splits', () => {
  assert.ok(rate((s) => bowlAt(s, 0) === 10) < 0.1, 'dead centre should leave a split')
  assert.ok(rate((s) => bowlAt(s, 0.25, 0.7) === 10) > 0.4, 'a curve into the pocket should often strike')
  for (const side of [11, 12, 12.5, 13]) assert.ok(rate((s) => bowlAt(s, 0.2, 0, side) === 10) < 0.45, `side on at ${side} strikes too often`)
  // Pins 4 and 6, one each side.
  assert.ok(rate((s) => bowlAt(s, 0, 0, 99, [3, 5]) === 2) < 0.1)
  assert.ok(rate((s) => bowlAt(s, 0, 0, 12.5, [3, 5]) === 2) > 0.8)
  assert.ok(rate((s) => bowlAt(s, 0, 0, 3) === 0) > 0.9, 'turning too soon should stop him short')
  assert.equal(bowlAt(1, 1.25, 1), 0, 'a big curve from the edge ends in the gutter')
})

test('Sausage Bowling: only a flick bowls', () => {
  const g = new BowlRules({ random: seeded(1) }), wait = (n: number) => { for (let i = 0; i < n; i++) g.update(DT) }
  g.press(at(0, 0, 0, -0.5)); wait(20); g.drag(at(0, 0, 0.3, -0.5)); wait(20); g.release(at(0, 0, 0.3, -0.5))
  assert.equal(g.phase, 'aim')
  assert.ok(g.x > 0.4, 'dragging moves him')
  const x = g.x
  g.press(at(0, 0, 0, -0.5)); wait(6); g.drag(at(0, 0, 0, -0.2)); wait(6); g.release(at(0, 0, 0, 0.1))
  assert.deepEqual([g.phase, g.x], ['slide', x])
})

test('Sausage Bowling: everyone takes turns, and gets ten frames', () => {
  for (const level of [0, 2, 3, 4]) {
    const order: number[] = [], g = play(new BowlRules({ random: seeded(4), level }), 1200, (g) => {
      if (g.phase !== 'aim') return
      if (order.at(-1) !== g.up || g.frames.length === 1) order.push(g.up)
      g.bowl(0.5, 0, g.up * 0.3)
    })
    const n = Math.max(1, level)
    assert.ok(g.finished)
    assert.deepEqual(g.frames.map((f) => f.length), Array(n).fill(FRAMES))
    if (n > 1) assert.deepEqual(order, Array.from({ length: n * FRAMES }, (_, i) => i % n))
    assert.equal(g.score, Math.max(...g.frames.map((_, i) => g.total(i))))
    if (n > 1) assert.match(g.ending().title, /wins!|draw/)
  }
})

/** Plays tennis with aim from -1 to 1, a power, and hands that are out by up to `shaky` seconds. */
function rally(seed: number, shaky: number, plan: (g: TennisRules) => [number, number], secs = 600) {
  const g = new TennisRules({ random: seeded(seed) }), hands = seeded(seed + 50)
  let due = 0, when = 0, power = 0
  for (let i = 0; i < secs / DT && !g.finished; i++) {
    if (g.phase === 'coming' && g.due !== due) { const [aim, p] = plan(g); due = g.due; power = p; when = due - WIND + aim * g.margin + (hands() + hands() - 1) * shaky }
    if (g.phase === 'coming' && when && g.t >= when) { g.start(power); when = 0 }
    g.update(DT)
  }
  return g
}
const median = (f: (seed: number) => number) => Array.from({ length: 21 }, (_, i) => f(i + 1)).sort((a, b) => a - b)[10]

test('Garden Tennis: better timing lasts longer, and nobody is out at once', () => {
  const hits = (shaky: number) => median((s) => rally(s, shaky, () => [0, 0.4]).sides[0].hits)
  const [child, casual, good] = [hits(0.28), hits(0.17), hits(0.1)]
  assert.ok(child >= 12 && child * 1.4 < casual && casual * 1.4 < good, `${child}, ${casual}, ${good}`)
  assert.ok(median((s) => rally(s, 0.17, () => [0, 0.4]).t) > 45)
})

test('Garden Tennis: hitting hard away from the badger beats him far more often than hitting at him', () => {
  const wins = (plan: (g: TennisRules) => [number, number]) => median((s) => { const { wins, hits } = rally(s, 0.03, plan, 60).sides[0]; return (wins * 100) / hits })
  const smash = wins((g) => [g.badger.x > 0 ? -0.65 : 0.65, 1]), soft = wins(() => [0, 0.2])
  assert.ok(smash > 30 && smash > soft * 2, `${smash}%, ${soft}%`)
})

test('Garden Tennis: early goes left, late goes right, and only a hard shot goes out', () => {
  const shot = (aim: number, power: number) => {
    const g = new TennisRules({ random: seeded(3) })
    while (g.phase !== 'coming') g.update(DT)
    while (g.t < g.due - WIND + aim * g.margin) g.update(DT)
    g.start(power)
    while (!g.swing.hit) g.update(DT)
    return g.land
  }
  for (const power of [0, 0.5, 1]) assert.ok(shot(-0.6, power).x < -1 && shot(0.6, power).x > 1)
  for (const aim of [-1.2, 1.2]) {
    assert.ok(Math.abs(shot(aim, 0.4).x) <= COURT && Math.abs(shot(aim, 1).x) > COURT)
    assert.ok(Math.abs(shot(aim, 1).z) < DEEP)
  }
})

test('Garden Tennis: waving at the ball does not work', () => {
  for (const gap of [0.1, 0.3, 0.6]) {
    const score = median((s) => {
      const g = new TennisRules({ random: seeded(s) })
      for (let next = 0; !g.finished; g.update(DT)) if (g.t > next) { g.start(0.5); next = g.t + gap }
      return g.score
    })
    assert.ok(score < 5, `every ${gap} s scored ${score}`)
  }
})

test('Garden Tennis: a swipe swings once, and a faster one swings harder', () => {
  const swipe = (steps: number) => {
    const g = new TennisRules({ random: seeded(1) })
    let swings = 0, was = g.swing
    g.press(at(0, 0))
    for (let i = 1; i <= 40; i++) { g.update(DT); if (i % 2 === 0) g.drag(at(0, 0, Math.min(1, i / steps) * 0.4)); if (g.swing !== was) { swings++; was = g.swing } }
    g.release(at(0, 0, 0.4))
    return { swings, power: g.swing.power }
  }
  const slow = swipe(40), fast = swipe(8)
  assert.deepEqual([slow.swings, fast.swings], [1, 1])
  assert.ok(fast.power > 0.9 && slow.power < 0.3, `${fast.power}, ${slow.power}`)
  const g = new TennisRules({ random: seeded(1) }), was = g.swing
  g.press(at(0, 0)); g.update(DT); g.drag(at(0, 0, 0.02)); g.update(DT); g.release(at(0, 0, 0.02))
  assert.equal(g.swing, was, 'a tap is not a swing')
})

test('Garden Tennis: the first miss is free, then two players take turns until both are out', () => {
  const alone = new TennisRules({ random: seeded(2) })
  while (alone.phase !== 'point') alone.update(DT)
  assert.equal(alone.sides[0].balls, 3)
  const g = new TennisRules({ random: seeded(2), level: 2 }), order: number[] = []
  play(g, 300, () => {
    if (g.phase === 'ready') { order.push(g.up); g.press(at(0, 0)); g.release() }
    // Winston hits one ball, and Tony two.
    else if (g.phase === 'coming' && g.side.hits <= g.up && g.t >= g.due - WIND - 0.02) g.start(0.3)
  })
  assert.ok(g.finished)
  assert.deepEqual(order, [0, 1, 0, 1, 0, 1])
  assert.deepEqual(g.sides.map((s) => s.balls), [0, 0])
  assert.match(g.ending().title, /wins!|draw/)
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
