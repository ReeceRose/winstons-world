import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { test } from 'node:test'
import * as exact from '../src/leaderboard/exact.ts'
import { LISTINGS } from '../src/leaderboard/games.ts'
import { replay } from '../src/leaderboard/replay.ts'
import { longDogRun } from '../src/long-dog-run/ranked.ts'
import { botRun } from './bot.ts'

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

// If this fails, the rules have changed: raise the game's version, then run the
// tests once with SAVE_RUNS=1 to save the new result.
test('the rules have not changed without a new version', () => {
  const file = new URL('./saved-runs.json', import.meta.url)
  const now = [1, 2, 3].map((seed) => replay(longDogRun, seed, seed % 2, botRun(seed, 1500, seed % 2 === 1, true).inputs))
  const entry = { [longDogRun.id]: { version: longDogRun.version, results: now } }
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
