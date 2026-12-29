import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { cleanName } from '../server/names.ts'
import { localApi } from '../server/local.ts'
import { longDogRun } from '../src/long-dog-run/ranked.ts'
import { LISTINGS } from '../src/leaderboard/games.ts'
import { RANKED } from '../src/games/ranked.ts'
import { botRun } from './bot.ts'
import { monkeyRun } from './monkey.ts'

let local: Awaited<ReturnType<typeof localApi>>
before(async () => { local = await localApi() })
after(() => local.close())
beforeEach(async () => { await local.query('truncate players, runs, bests, rate_limits', []) })

const START = { game: longDogRun.id, version: longDogRun.version, setup: 0 }
const BOARDS = `boards?game=${longDogRun.id}`
const ID = (n: number) => n.toString(16).padStart(64, '0')
async function call(method: string, path: string, data?: unknown, headers: Record<string, string> = {}) {
  const res = await local.api(new Request(`http://test/api/${path}`, { method, headers, body: data === undefined ? undefined : typeof data === 'string' ? data : JSON.stringify(data) }))
  return { status: res.status, body: (await res.json()) as any }
}

function sql(text: string, params: unknown[] = []) { return local.query(text, params) }

/** Gets a seed, plays it with the bot, and lets enough time pass on the server's clock. */
async function play(metres = 200, lesson = false) {
  const { body } = await call('POST', 'runs', { ...START, setup: lesson ? 1 : 0 })
  const rec = botRun(body.seed, metres, lesson, true)
  await sql(`update runs set issued_at = issued_at - interval '30 minutes' where id = $1`, [body.run])
  return { run: body.run as string, inputs: rec.inputs, score: Math.floor(rec.sim.score), longest: rec.sim.lengthCm(rec.sim.longest) }
}
const send = (r: { run: string; inputs: number[][] }, player = 1, name = 'Winston') =>
  call('POST', 'scores', { run: r.run, inputs: r.inputs, player: ID(player), name })

test('the server works out the same score as the game', async () => {
  for (const lesson of [false, true]) {
    const r = await play(600, lesson)
    const { status, body } = await send(r)
    assert.equal(status, 200)
    assert.deepEqual([body.score, body.detail], [r.score, r.longest])
  }
})

test('a score sent by the page is ignored', async () => {
  const r = await play()
  const { body } = await call('POST', 'scores', { ...r, score: 999999, longest: 999, player: ID(1), name: 'Winston' })
  assert.equal(body.score, r.score)
  assert.equal((await call('GET', BOARDS)).body.all[0].score, r.score)
})

test('inputs that no run could have are refused', async () => {
  const r = await play()
  assert.equal((await send({ ...r, inputs: [...r.inputs, [100000, 0]] })).body.error, 'bad-run')
  assert.equal((await send({ ...r, inputs: [[5, 9]] })).body.error, 'bad-run')
  for (const inputs of [[-1], [[-1, 0]], [[1.5, 0]], [['a']], [[]], 'nope', null, [[1e300, 0]]]) assert.equal((await send({ ...r, inputs } as any)).status, 400)
  // Refusals don't use up the seed.
  assert.equal((await send(r)).status, 200)
})

test('a run longer than the time since its seed was issued is refused', async () => {
  const { body } = await call('POST', 'runs', START)
  const { inputs } = botRun(body.seed, 1000, false, true)
  assert.equal((await send({ run: body.run, inputs })).body.error, 'bad-run')
})

test('a seed can be used once, but a repeated send gets the same answer', async () => {
  const r = await play()
  const first = await send(r)
  assert.deepEqual(await send(r), first)
  assert.equal((await send({ ...r, inputs: [] })).body.error, 'used')
  assert.equal((await send(r, 2)).body.error, 'used')
  assert.equal((await call('GET', BOARDS)).body.all.length, 1)
})

test('the same run sent many times at once is saved once', async () => {
  const r = await play()
  const all = await Promise.all([1, 2, 3, 4, 5].map((p) => send(r, p)))
  assert.equal(all.filter((a) => a.status === 200).length, 1)
})

test('expired, unknown and out-of-date runs are refused', async () => {
  const old = await play(), stale = await play()
  await sql(`update runs set expires_at = now() where id = $1`, [old.run])
  await sql(`update runs set rules_version = 0 where id = $1`, [stale.run])
  assert.deepEqual([(await send(old)).body.error, (await send(stale)).body.error], ['expired', 'updated'])
  assert.equal((await send({ run: crypto.randomUUID(), inputs: [] })).body.error, 'no-run')
  assert.equal((await call('POST', 'runs', { ...START, version: 0 })).body.error, 'updated')
})

test('oversized and malformed requests are refused', async () => {
  const big = JSON.stringify({ inputs: Array(200000).fill(1) })
  assert.equal((await call('POST', 'scores', big)).status, 413)
  // A stream has no length header, so the server has to count.
  const res = await local.api(new Request('http://test/api/scores', { method: 'POST', body: new Blob([big]).stream(), duplex: 'half' } as RequestInit))
  assert.equal(res.status, 413)
  for (const bad of ['', '[]', '{', 'null', '{}']) assert.equal((await call('POST', 'scores', bad)).status, 400)
})

test('rude and unusable names are refused, and dog names are not', async () => {
  for (const n of ['fuck', 'FuCk', 'f u c k', 'f.u.c.k', 'sh1t', 'fück', 'fuuuck', 'big bitch', 'fu-ck', '', 'a', 'x'.repeat(17), '<b>hi</b>', '  ', '💩💩', 'a\u202eb', 7, null]) assert.equal(cleanName(n), undefined, String(n))
  for (const n of ['Winston', 'Winstony', 'Tony', 'Tones', 'Ton', 'Mr. Biscuit', "O'Malley", 'Zoë', 'Señor Dog', 'Peanut', 'Cocoa', 'Shih Tzu', 'Bassett', 'T J', 'ポチ', 'Dog 2']) assert.equal(cleanName(n), n)
  assert.equal(cleanName('  Big   Ton '), 'Big Ton')
  const r = await play()
  assert.equal((await send(r, 1, 'f u c k')).body.error, 'name')
  assert.equal((await call('PUT', 'name', { player: ID(1), name: 'sh1t' })).body.error, 'name')
})

test('each player has one row with their best score, and a worse run never lowers it', async () => {
  const runs = [await play(200), await play(900), await play(200)]
  for (const r of runs) await send(r)
  const best = [...runs].sort((a, b) => b.score - a.score)[0]
  const { body } = await call('GET', BOARDS, undefined, { 'x-player': ID(1) })
  for (const b of [body.today, body.all]) assert.deepEqual(b, [{ rank: 1, name: 'Winston', score: best.score, detail: best.longest, you: true }])
})

test('the boards show 50 rows plus your own, and today starts at midnight UTC', async () => {
  await sql(`with p as (insert into players (id_hash, name)
    select decode(lpad(to_hex(n), 64, '0'), 'hex'), 'Dog ' || n from generate_series(1000, 1059) n returning id)
    insert into bests select $1, period, id, 1000000, 67 from p,
      lateral (values ('all'), (to_char((now() at time zone 'utc') - (id % 2) * interval '1 day', 'YYYY-MM-DD'))) as x (period)`, [longDogRun.id])
  const r = await play()
  const { body } = await send(r)
  assert.deepEqual([body.today, body.all], [31, 61])
  const seen = (await call('GET', BOARDS, undefined, { 'x-player': ID(1) })).body
  assert.equal(seen.all.length, 51)
  assert.deepEqual([seen.all[50].rank, seen.all[50].you], [61, true])
  assert.equal(seen.today.length, 31)
  assert.equal((await call('GET', BOARDS)).body.all.length, 50)
})

test('names can change, and adding an email brings the score along', async () => {
  const r = await play()
  await send(r)
  assert.equal((await call('PUT', 'name', { player: ID(2), previous: ID(1), name: 'Tony' })).status, 200)
  const { all } = (await call('GET', BOARDS, undefined, { 'x-player': ID(2) })).body
  assert.deepEqual(all.map((x: any) => [x.name, x.score, x.you]), [['Tony', r.score, true]])
})

test('signing in with an email that has scores joins the two players', async () => {
  const [low, high] = (await Promise.all([play(200), play(600)])).sort((a, b) => a.score - b.score)
  assert.ok(low.score < high.score)
  for (const [mine, theirs] of [[high, low], [low, high]]) {
    await sql('truncate players, bests')
    await sql('update runs set used_at = null')
    await send(mine, 1)
    await send(theirs, 2)
    // Only this device has played this one.
    await sql(`insert into bests (game, period, player_id, score, detail) select 'sausage-snake', 'all', id, 120, 40 from players where id_hash = sha256(convert_to($1, 'utf8'))`, [ID(1)])
    const { body } = await call('PUT', 'name', { player: ID(2), previous: ID(1), name: 'Dad' })
    assert.deepEqual(body.bests, [{ game: longDogRun.id, score: high.score, detail: high.longest }, { game: 'sausage-snake', score: 120, detail: 40 }])
    const boards = (await call('GET', BOARDS, undefined, { 'x-player': ID(2) })).body
    for (const rows of [boards.today, boards.all]) assert.deepEqual(rows.map((x: any) => [x.name, x.score, x.you]), [['Dad', high.score, true]])
    assert.equal((await sql('select 1 from players')).length, 1)
  }
})

test('naming the same player as the previous one loses nothing', async () => {
  const r = await play()
  await send(r)
  const { body } = await call('PUT', 'name', { player: ID(1), previous: ID(1), name: 'Tony' })
  assert.equal(body.bests[0].score, r.score)
})

test('player IDs and addresses are never stored or returned', async () => {
  const r = await play()
  const ip = '203.0.113.9'
  const sent = await call('POST', 'scores', { run: r.run, inputs: r.inputs, player: ID(1), name: 'Winston' }, { 'x-real-ip': ip })
  const seen = await call('GET', BOARDS, undefined, { 'x-player': ID(1) })
  const stored = await Promise.all(['players', 'runs', 'bests', 'rate_limits'].map((t) => sql(`select t::text from ${t} t`)))
  const everything = JSON.stringify([sent, seen, stored])
  assert.ok(!everything.includes(ID(1)))
  assert.ok(!everything.includes(ip))
  const [{ h }] = await sql(`select encode(id_hash, 'hex') h from players`)
  assert.ok(!JSON.stringify([sent, seen]).includes(h))
})

test('too many requests are slowed down, for one address only', async () => {
  const get = (ip: string) => call('GET', BOARDS, undefined, { 'x-real-ip': ip })
  const statuses = []
  for (let i = 0; i < 125; i++) statuses.push((await get('1.1.1.1')).status)
  assert.ok(statuses.includes(429))
  assert.equal((await get('2.2.2.2')).status, 200)
})

test('only listed games have boards, and each keeps its own scores', async () => {
  assert.equal((await call('GET', 'boards?game=nope')).status, 400)
  assert.equal((await call('POST', 'runs', { ...START, game: 'nope' })).status, 400)
  assert.equal((await call('POST', 'runs', { ...START, setup: 2 })).status, 400)
  await send(await play())
  await sql(`insert into bests select 'another-game', period, player_id, 5, 5, now() from bests`)
  assert.equal((await call('GET', BOARDS)).body.all.length, 1)
})

test('a stash holds a seed for every game asked for, and each can be ranked', async () => {
  const wanted = LISTINGS.flatMap(({ game }) => [1, 2].map(() => ({ game: game.id, version: game.version, setup: 0 })))
  const { status, body } = await call('POST', 'stash', { wanted })
  assert.equal(status, 200)
  assert.equal(body.tickets.length, wanted.length)
  assert.equal(new Set(body.tickets.map((t: any) => t.run)).size, wanted.length)
  await sql(`update runs set issued_at = issued_at - interval '6 days'`)
  for (const id of ['snake', 'park', 'bath'] as const) {
    const t = body.tickets.find((t: any) => t.game === RANKED[id].id), r = monkeyRun(id, t.seed, 120)
    const { body: sent } = await call('POST', 'scores', { run: t.run, inputs: r.inputs, player: ID(1), name: 'Winston' })
    if (r.over) assert.deepEqual([sent.score, sent.detail, sent.all], [r.score, r.detail, 1], id)
  }
})

test('a stash refuses too many, unknown games, and old rules', async () => {
  const one = { game: longDogRun.id, version: longDogRun.version, setup: 0 }
  for (const wanted of [[], 'x', Array(61).fill(one), [{ ...one, game: 'nope' }], [{ ...one, setup: 7 }], [null]]) assert.equal((await call('POST', 'stash', { wanted })).status, 400)
  assert.deepEqual((await call('POST', 'stash', { wanted: [{ ...one, version: 0 }] })).body, { tickets: [], updated: [longDogRun.id] })
})
