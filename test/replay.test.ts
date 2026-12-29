import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { test } from 'node:test'
import * as exact from '../src/leaderboard/exact.ts'
import { LISTINGS } from '../src/leaderboard/games.ts'
import { Recording, replay } from '../src/leaderboard/replay.ts'
import { longDogRun } from '../src/long-dog-run/ranked.ts'
import type { GameId } from '../src/games/list.ts'
import { RANKED } from '../src/games/ranked.ts'
import { botRun } from './bot.ts'
import { again, monkeyRun } from './monkey.ts'

test('replaying a recorded run gives exactly the same result', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const lesson = seed % 2 === 0, { sim, inputs } = botRun(seed, 150 * seed, lesson, true)
    assert.deepEqual(replay(longDogRun, seed, lesson ? 1 : 0, inputs), {
      score: Math.floor(sim.score), detail: sim.lengthCm(sim.longest), seconds: replay(longDogRun, seed, lesson ? 1 : 0, inputs)!.seconds,
    })
  }
})

test('the lesson, the seed and the inputs all matter', () => {
  const { inputs } = botRun(3, 800, false, true), real = replay(longDogRun, 3, 0, inputs)
  assert.ok(real)
  assert.notDeepEqual(replay(longDogRun, 4, 0, inputs), real)
  assert.notDeepEqual(replay(longDogRun, 3, 1, inputs), real)
  assert.notDeepEqual(replay(longDogRun, 3, 0, inputs.slice(0, 5)), real)
})

test('every garden game replays exactly, within the size limit', () => {
  for (const id of Object.keys(RANKED) as GameId[]) {
    let points = 0
    for (let seed = 1; seed <= 5; seed++) {
      const r = monkeyRun(id, seed, 90), b = again(id, seed, r.inputs, r.steps, r.over)
      assert.deepEqual([b.score, b.detail, b.raw], [r.score, r.detail, r.raw], `${id} seed ${seed}`)
      if (r.over) { const o = replay(RANKED[id], seed, 0, r.inputs); assert.deepEqual([o?.score, o?.detail], [r.score, r.detail], `${id} on the server`) }
      assert.ok(Number.isSafeInteger(r.score) && Number.isSafeInteger(r.detail), `${id}: ${r.score}, ${r.detail}`)
      points += r.score
    }
    assert.ok(points > 0, `${id} never scored`)
  }
})

test('garden games refuse inputs nobody could make', () => {
  for (const id of Object.keys(RANKED) as GameId[]) for (const bad of [[0, 1e6, 0], [0, 1], [4, 2, 0], [4, 1], [5, 2], [5], [3, 1], [9], [1, 0, 0, 0]]) assert.equal(RANKED[id].start(1, 0).input(bad), false, `${id} ${bad}`)
})

// If this fails, the rules have changed: raise the game's version, then run the
// tests once with SAVE_RUNS=1 to save the new result.
test('the rules have not changed without a new version', () => {
  const file = new URL('./saved-runs.json', import.meta.url)
  const now = [1, 2, 3].map((seed) => replay(longDogRun, seed, seed % 2, botRun(seed, 1500, seed % 2 === 1, true).inputs))
  const entry: Record<string, unknown> = { [longDogRun.id]: { version: longDogRun.version, results: now } }
  for (const id of Object.keys(RANKED) as GameId[]) {
    entry[RANKED[id].id] = { version: RANKED[id].version, results: [1, 2, 3].map((seed) => { const { score, detail, steps } = monkeyRun(id, seed, 60); return { score, detail, steps } }) }
  }
  if (process.env.SAVE_RUNS) writeFileSync(file, JSON.stringify(entry, null, 2) + '\n')
  assert.deepEqual(entry, JSON.parse(readFileSync(file, 'utf8')))
})

test('a run is ranked on its first part if it goes on too long', () => {
  const short = { ...longDogRun, maxSeconds: 10 }, { inputs } = botRun(1, 1000, false, true)
  const early: number[][] = []
  let at = 0
  for (const i of inputs) if ((at += i[0]) < 1200) early.push(i)
  assert.equal(replay(short, 1, 0, early)?.seconds, 10)
  assert.equal(replay(short, 1, 0, inputs), undefined)
})

test('a run left early is ranked on what he had done by then', () => {
  for (const id of Object.keys(RANKED) as GameId[]) for (const seconds of [3, 20, 45]) {
    const r = monkeyRun(id, 7, seconds)
    if (r.over) continue
    const o = replay(RANKED[id], 7, 0, r.inputs, r.steps)
    assert.deepEqual([o?.score, o?.detail, o?.seconds], [r.score, r.detail, r.steps / 120], `${id} after ${seconds} s`)
  }
  // Pausing and leaving adds inputs on the very step he left at.
  const rec = new Recording(longDogRun, longDogRun.start(5, 0))
  for (let i = 0; i < 100; i++) rec.step()
  rec.input(2)
  assert.deepEqual(replay(longDogRun, 5, 0, rec.inputs, rec.left), { ...rec.play.result(), seconds: 100 / 120 })
  assert.equal(replay(longDogRun, 5, 0, rec.inputs, 99), undefined)
})

test('the exact maths is close to the real thing', () => {
  for (let a = -20; a < 20; a += 0.137) {
    assert.ok(Math.abs(exact.sin(a) - Math.sin(a)) < 1e-9 && Math.abs(exact.cos(a) - Math.cos(a)) < 1e-9, `angle ${a}`)
    for (const y of [-3, -0.01, 0, 0.5, 40]) assert.ok(Math.abs(exact.atan2(y, a) - Math.atan2(y, a)) < 1e-9, `atan2(${y}, ${a})`)
  }
  assert.equal(exact.hypot(3, 4), 5)
})

test('every ranked game has its own id', () => {
  assert.equal(new Set(LISTINGS.map((l) => l.game.id)).size, LISTINGS.length)
})
