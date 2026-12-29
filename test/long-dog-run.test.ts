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
    const sim = new Sim({ emit: (e) => events.push(e) })
    sim.sausages = sausages
    sim.len = 1.5 + sausages * 0.55
    sim.streams.push({ z: 15, w: 3 })
    // A soaked short Winston stops, so go by time rather than distance.
    for (let i = 0; i < 60 * 3; i++) sim.update(DT)
    assert.equal(sim.over, soaked)
    assert.equal(events.some((e) => e.type === 'splash'), soaked)
  }
})

test('the bandana saves him from one crash, and only one', () => {
  const events: string[] = []
  const sim = new Sim({ emit: (e) => events.push(e.type) })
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
