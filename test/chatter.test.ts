import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BARKS, Chatter, NEARBY, SAYINGS, THOUGHTS, type Remark } from '../src/chatter.ts'
import { seeded } from './bot.ts'

function listen(seconds: number, near?: 'bath') {
  const heard: (Remark | undefined)[] = [], c = new Chatter((r) => heard.push(r), seeded(3))
  for (let t = 0; t < seconds; t += 1 / 30) c.update(1 / 30, near)
  return { heard, c }
}

test('Winston says everything once before repeating himself', () => {
  const said = listen(3600).heard.filter((r) => r?.kind === 'say').map((r) => r!.text)
  assert.ok(said.length > SAYINGS.length)
  assert.equal(new Set(said.slice(0, SAYINGS.length)).size, SAYINGS.length)
})

test('Winston barks before he speaks, and stops for breath after', () => {
  const { heard } = listen(1200, 'bath')
  heard.forEach((r, i) => {
    if (r?.kind === 'say') { assert.equal(heard[i - 1]?.kind, 'bark'); if (i + 1 < heard.length) assert.equal(heard[i + 1], undefined) }
  })
  assert.ok(heard.some((r) => r && NEARBY.bath.includes(r.text)), 'never mentioned the bath')
})

test('leaving the garden cuts him off', () => {
  const { heard, c } = listen(2.6)
  assert.ok(c.now)
  c.reset()
  assert.equal(c.now, undefined)
  assert.equal(heard.at(-1), undefined)
})

test('every line is new and fits its balloon, and every place has some', () => {
  const all = [...BARKS, ...SAYINGS, ...THOUGHTS, ...Object.values(NEARBY).flat()]
  assert.equal(new Set(all).size, all.length)
  for (const line of all) assert.ok(line.length <= 90, line)
  for (const lines of Object.values(NEARBY)) assert.ok(lines.length)
})
