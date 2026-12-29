import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { Sim, type SimEvent } from '../src/long-dog-run/sim.ts'
import { botRun, seeded, think } from './bot.ts'

const DT = 1 / 60
function play(seed: number, bot: boolean, metres: number, lesson = false) {
  const events: SimEvent[] = []
  const sim = new Sim({ random: seeded(seed), emit: (e) => events.push(e), lesson })
  for (let i = 0; i < 60 * 400 && sim.d < metres && !events.some((e) => e.type === 'finished'); i++) {
    if (bot && i % 4 === 0) think(sim)
    sim.update(DT)
  }
  return { sim, events }
}

test('a decent player can always get far', () => {
  for (let seed = 1; seed <= 40; seed++) assert.ok(play(seed, true, 3000).sim.d >= 3000, `seed ${seed} was not survivable`)
})

test('a decent player gets as far at the speed the game really runs', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const { sim } = botRun(seed, 3000)
    assert.ok(sim.d >= 3000, `seed ${seed} was not survivable`)
  }
})

test('the first-run lesson can be cleared and covers every move', () => {
  const { sim, events } = play(1, true, 215, true)
  assert.equal(sim.over, false)
  assert.deepEqual(events.flatMap((e) => (e.type === 'lesson' ? [e.about] : [])), ['lane', 'jump', 'duck', 'sausage', 'stream'])
})

test('doing nothing ends the run, and it finishes once', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const { sim, events } = play(seed, false, 5000)
    assert.ok(sim.over, `seed ${seed} never ended`)
    for (const type of ['over', 'finished']) assert.equal(events.filter((e) => e.type === type).length, 1)
  }
})

test('a long Winston walks across a stream that soaks a short one', () => {
  for (const [sausages, soaked] of [[0, true], [10, false]] as const) {
    const events: SimEvent[] = []
    const sim = new Sim({ random: seeded(1), emit: (e) => events.push(e) })
    sim.sausages = sausages
    sim.len = 1.5 + sausages * 0.55
    sim.streams.push({ z: 15, w: 3 })
    // A soaked short Winston stops, so go by time rather than distance.
    for (let i = 0; i < 60 * 3; i++) sim.update(DT)
    assert.equal(sim.over, soaked)
    assert.equal(events.some((e) => e.type === 'splash'), soaked)
  }
})

test('a crash he cannot pay for ends the run, and costs more on later streets', () => {
  for (const [metres, cost] of [[0, 2], [660, 3], [1310, 4], [5000, 5]]) for (const spare of [-1, 0]) {
    const sim = new Sim({ random: seeded(1) })
    sim.d = metres
    // Build the course first, then clear it, so the pot is the only thing he meets.
    sim.update(DT)
    sim.blocks = []; sim.streams = []; sim.pickups = []
    sim.sausages = cost + spare
    assert.equal(sim.crashCost, cost)
    assert.equal(sim.risky, spare < 0)
    sim.blocks.push({ kind: 'jump', lane: 0, z: sim.d + 5, len: 0.6, ramp: false, v: 0, look: 0 })
    for (let i = 0; i < 40; i++) sim.update(DT)
    assert.equal(sim.over, spare < 0, `${sim.sausages} sausages at ${metres} m`)
    if (!sim.over) assert.equal(sim.sausages, 0)
  }
})

test('every street is announced once and is worth more', () => {
  const { sim, events } = play(3, true, 3000)
  const streets = events.flatMap((e) => (e.type === 'street' ? [e] : []))
  assert.deepEqual(streets.map((e) => e.street), [2, 3, 4, 5])
  assert.deepEqual(streets.map((e) => e.points), [100, 200, 300, 400])
  assert.ok(sim.multiplier >= 3)
})

test('it keeps getting faster', () => {
  const speed = (d: number) => {
    const sim = new Sim({ random: seeded(1) })
    sim.d = d
    // Nothing can stop him, and no golden sausage can speed him up.
    for (let i = 0; i < 90; i++) { sim.safe = 9; sim.pickups = []; sim.update(DT) }
    return sim.speed
  }
  const speeds = [0, 1000, 2600, 5000, 10000, 20000].map(speed)
  for (let i = 1; i < speeds.length; i++) assert.ok(speeds[i] > speeds[i - 1] + 0.5, speeds.join(', '))
})

test('things that roll stay on the street', () => {
  const sim = new Sim({ random: seeded(2) })
  let seen = 0
  for (let i = 0; i < 60 * 300; i++) {
    sim.safe = 9; sim.update(DT)
    for (const b of sim.blocks) if (b.roll) { seen++; assert.ok(Math.abs(b.lane) <= 1) }
  }
  assert.ok(seen > 0)
})

test('the bandana saves him from one crash, and only one', () => {
  const events: string[] = []
  const sim = new Sim({ random: seeded(1), emit: (e) => events.push(e.type) })
  sim.bandana = true
  sim.sausages = 0
  const pot = (z: number) => sim.blocks.push({ kind: 'jump', lane: 0, z, len: 0.6, ramp: false, v: 0, look: 0 })
  pot(10)
  while (sim.d < 14) sim.update(DT)
  assert.deepEqual([sim.over, sim.bandana, events.includes('saved')], [false, false, true])
  sim.safe = 0
  pot(sim.d + 6)
  for (let i = 0; i < 60; i++) sim.update(DT)
  assert.equal(sim.over, true)
})

test('the same seed gives the same run', () => {
  assert.equal(play(7, true, 1000).sim.score, play(7, true, 1000).sim.score)
})

test('only the three/ folder uses Three.js, and the rules use no browser code', () => {
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts'))
  const uses = files.filter((f) => /from 'three[/']/.test(readFileSync(join('src', f), 'utf8')))
  assert.ok(uses.length > 0)
  for (const f of uses) assert.match(f, /(long-dog-run|games)\/three\//)
  assert.doesNotMatch(readFileSync('src/long-dog-run/sim.ts', 'utf8'), /\b(document|window|navigator|localStorage)\b/)
})
