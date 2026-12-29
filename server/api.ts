import { createHash, createHmac, randomInt } from 'node:crypto'
import { ITEMS } from '../src/items.ts'
import { listing } from '../src/leaderboard/games.ts'
import { replay } from '../src/leaderboard/replay.ts'
import { cleanName } from './names.ts'

export type Query = (sql: string, params: unknown[]) => Promise<Record<string, any>[]>
export interface Options { query: Query; /** Mixed into hashed IP addresses. */ secret: string }

/** Ten minutes of steady dragging comes to about 180 KB. */
const MAX_BYTES = 320 * 1024
/** Long enough for a week away with no signal. */
const SEED_LIFE = '7 days'
/** The most seeds one request can ask for. */
const STASH = 60
/** Old days stay in the database but are never shown. */
const TODAY = `to_char(now() at time zone 'utc', 'YYYY-MM-DD')`
/** Requests a minute from one address. Generous, because a household or school can share one. */
const LIMITS = { runs: 40, scores: 30, boards: 60, name: 10, plays: 60, treats: 60 }
const PLAYER_SCORES = 15
/** The most plays of one game that one request can add. */
const MOST_PLAYS = 50
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const PLAYER = /^[0-9a-f]{64}$/
const DEVICE = /^[0-9a-f]{32}$/
/** Far more treats than anyone could earn. */
const MOST_TREATS = 1_000_000

/** An answer other than success. The page picks its message from `code`. */
class Refusal extends Error {
  readonly status: number
  readonly code: string
  constructor(status: number, code: string) { super(code); this.status = status; this.code = code }
}

const sha = (s: string) => createHash('sha256').update(s).digest('hex')
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } })

/** Reads the body, giving up as soon as it is too big whatever its headers claim. */
async function body(request: Request): Promise<Record<string, unknown>> {
  if (Number(request.headers.get('content-length')) > MAX_BYTES) throw new Refusal(413, 'too-big')
  const parts: Uint8Array[] = []
  let size = 0
  if (request.body) for await (const part of request.body as unknown as AsyncIterable<Uint8Array>) {
    size += part.byteLength
    if (size > MAX_BYTES) throw new Refusal(413, 'too-big')
    parts.push(part)
  }
  try {
    const value = JSON.parse(Buffer.concat(parts).toString('utf8'))
    if (value && typeof value === 'object' && !Array.isArray(value)) return value
  } catch { /* Refused below. */ }
  throw new Refusal(400, 'bad-request')
}

function player(raw: unknown) {
  if (typeof raw !== 'string' || !PLAYER.test(raw)) throw new Refusal(400, 'bad-request')
  return sha(raw)
}
function rankedGame(id: unknown) {
  const found = listing(id)
  if (!found) throw new Refusal(400, 'bad-request')
  return found.game
}
const isInput = (v: unknown) => Array.isArray(v) && v.length > 0 && v.every((n) => Number.isSafeInteger(n)) && v[0] >= 0
function goodName(raw: unknown) {
  const name = cleanName(raw)
  if (!name) throw new Refusal(400, 'name')
  return name
}

export function createApi({ query, secret }: Options) {
  if (!secret) throw new Error('The leaderboard needs a secret')

  async function limit(key: string, most: number) {
    const [{ hits }] = await query(
      `insert into rate_limits values ($1, date_trunc('minute', now()), 1)
       on conflict (key, window_start) do update set hits = rate_limits.hits + 1 returning hits`, [key])
    if (hits > most) throw new Refusal(429, 'slow-down')
  }
  function limitAddress(request: Request, route: keyof typeof LIMITS) {
    const ip = request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown'
    const day = new Date().toISOString().slice(0, 10)
    return limit(`${route}:${createHmac('sha256', secret).update(`${day} ${ip}`).digest('hex')}`, LIMITS[route])
  }

  /** The top 50, plus this player's own row wherever it is. */
  const board = (game: string, period: 'today' | 'all', idHash: string | null) => query(
    `with ranked as (
       select row_number() over (order by b.score desc, b.achieved_at, b.player_id)::int as rank,
         p.name, b.score, b.detail, coalesce(p.id_hash = decode($2, 'hex'), false) as you
       from bests b join players p on p.id = b.player_id
       where b.game = $1 and b.period = ${period === 'all' ? `'all'` : TODAY}
     ) select * from ranked where rank <= 50 or you order by rank`, [game, idHash])
  async function boards(game: string, idHash: string | null) {
    const [today, all] = await Promise.all([board(game, 'today', idHash), board(game, 'all', idHash)])
    return { today, all }
  }
  async function placed(game: string, idHash: string, score: number, detail: number) {
    const { today, all } = await boards(game, idHash)
    const rank = (rows: Record<string, any>[]) => rows.find((r) => r.you)?.rank ?? null
    return json({ score, detail, today: rank(today), all: rank(all) })
  }

  async function startRun(request: Request) {
    await limitAddress(request, 'runs')
    const sent = await body(request), game = rankedGame(sent.game), { version, setup } = sent
    if (version !== game.version) throw new Refusal(409, 'updated')
    if (typeof setup !== 'number' || !Number.isInteger(setup) || !game.validSetup(setup)) throw new Refusal(400, 'bad-request')
    const seed = randomInt(2 ** 31 - 1)
    const [{ id }] = await query(
      `insert into runs (game, seed, rules_version, setup, expires_at) values ($1, $2, $3, $4, now() + $5::interval) returning id`,
      [game.id, seed, version, setup, SEED_LIFE])
    if (randomInt(50) === 0) {
      await query(`delete from runs where issued_at < now() - interval '9 days'`, [])
      await query(`delete from rate_limits where window_start < now() - interval '2 days'`, [])
    }
    return json({ game: game.id, run: id, seed, setup })
  }

  /** Several seeds at once, for a device to keep in case it goes offline. */
  async function stash(request: Request) {
    await limitAddress(request, 'runs')
    const { wanted, held = [] } = await body(request)
    if (!Array.isArray(wanted) || !Array.isArray(held) || !(wanted.length + held.length)) throw new Refusal(400, 'bad-request')
    if (wanted.length > STASH || held.length > STASH || !held.every((id) => typeof id === 'string' && UUID.test(id))) throw new Refusal(400, 'bad-request')
    const rows = [], updated = new Set<string>()
    for (const w of wanted) {
      const game = rankedGame(w?.game), { version, setup } = w
      if (typeof setup !== 'number' || !Number.isInteger(setup) || !game.validSetup(setup)) throw new Refusal(400, 'bad-request')
      if (version !== game.version) updated.add(game.id)
      else rows.push({ game: game.id, seed: randomInt(2 ** 31 - 1), version, setup })
    }
    const made = rows.length ? await query(
      `insert into runs (game, seed, rules_version, setup, expires_at)
       select game, seed, version, setup, now() + $2::interval from jsonb_to_recordset($1::jsonb) as w (game text, seed int, version int, setup int)
       returning id as run, game, seed, setup`, [JSON.stringify(rows), SEED_LIFE]) : []
    // Seeds the device already has that are no longer any good, so it finds out before playing one.
    const gone = held.length ? await query(
      `select h.id from jsonb_array_elements_text($1::jsonb) as h (id)
       where not exists (select 1 from runs where runs.id = h.id::uuid and used_at is null and expires_at > now())`, [JSON.stringify(held)]) : []
    return json({ tickets: made, updated: [...updated], gone: gone.map((g) => g.id) })
  }

  async function saveScore(request: Request) {
    await limitAddress(request, 'scores')
    const sent = await body(request)
    const idHash = player(sent.player), name = goodName(sent.name)
    const { run, inputs, left } = sent
    if (typeof run !== 'string' || !UUID.test(run)) throw new Refusal(400, 'bad-request')
    if (!Array.isArray(inputs) || !inputs.every(isInput)) throw new Refusal(400, 'bad-request')
    if (left !== undefined && (!Number.isSafeInteger(left) || (left as number) < 0)) throw new Refusal(400, 'bad-request')
    await limit(`player:${idHash}`, PLAYER_SCORES)

    const inputsHash = sha(JSON.stringify(left === undefined ? inputs : [left, inputs]))
    const find = async () => (await query(
      `select game, seed, rules_version, setup, used_at is not null as used, expires_at <= now() as expired,
         extract(epoch from now() - issued_at)::float8 as age, encode(id_hash, 'hex') as id_hash,
         encode(inputs_hash, 'hex') as inputs_hash, score, detail
       from runs where id = $1`, [run]))[0]
    // A phone that lost its signal may send the same run twice. It gets the same answer.
    const again = (r: Record<string, any>) => {
      if (r.id_hash !== idHash || r.inputs_hash !== inputsHash) throw new Refusal(409, 'used')
      return placed(r.game, idHash, r.score, r.detail)
    }
    const found = await find()
    if (!found) throw new Refusal(404, 'no-run')
    if (found.used) return again(found)
    if (found.expired) throw new Refusal(410, 'expired')
    const game = listing(found.game)?.game
    if (!game || found.rules_version !== game.version) throw new Refusal(409, 'updated')

    const result = replay(game, found.seed, found.setup, inputs, left as number | undefined)
    if (!result) throw new Refusal(422, 'bad-run')
    // More play than there has been time for. Two seconds allows for clocks and rounding.
    if (result.seconds > found.age + 2) throw new Refusal(422, 'bad-run')

    // One statement, so the seed is used up and the score saved together or not at all.
    const saved = await query(
      `with claimed as (
         update runs set used_at = now(), id_hash = decode($2, 'hex'), inputs_hash = decode($3, 'hex'), score = $4, detail = $5
         where id = $1 and used_at is null and expires_at > now() returning game
       ), who as (
         insert into players (id_hash, name) select decode($2, 'hex'), $6 from claimed
         on conflict (id_hash) do update set name = excluded.name returning id
       ), kept as (
         insert into bests (game, period, player_id, score, detail)
         select game, period, id, $4, $5 from claimed, who, (values ('all'), (${TODAY})) as periods (period)
         on conflict (game, period, player_id) do update
           set score = excluded.score, detail = excluded.detail, achieved_at = excluded.achieved_at
           where excluded.score > bests.score
       ) select id from who`,
      [run, idHash, inputsHash, result.score, result.detail, name])
    if (!saved.length) {
      const now = await find()
      if (now?.used) return again(now)
      throw new Refusal(410, 'expired')
    }
    return placed(game.id, idHash, result.score, result.detail)
  }

  async function readBoards(request: Request) {
    await limitAddress(request, 'boards')
    const id = request.headers.get('x-player')
    return json(await boards(rankedGame(new URL(request.url).searchParams.get('game')).id, id ? player(id) : null))
  }

  async function rename(request: Request) {
    await limitAddress(request, 'name')
    const sent = await body(request)
    const idHash = player(sent.player), name = goodName(sent.name)
    // Adding an email changes the player's ID, so bring their row along.
    if (sent.previous !== undefined) {
      await query(
        `update players set id_hash = decode($1, 'hex') where id_hash = decode($2, 'hex')
         and not exists (select 1 from players where id_hash = decode($1, 'hex'))`, [idHash, player(sent.previous)])
      // That email already has a row, so join the two and keep the better score on each board.
      await query(
        `with old as (select id from players where id_hash = decode($2, 'hex') and $1::text <> $2::text),
         kept as (select id from players where id_hash = decode($1, 'hex')),
         moved as (
           insert into bests (game, period, player_id, score, detail, achieved_at)
           select b.game, b.period, kept.id, b.score, b.detail, b.achieved_at from bests b join old on b.player_id = old.id cross join kept
           on conflict (game, period, player_id) do update
             set score = excluded.score, detail = excluded.detail, achieved_at = excluded.achieved_at
             where excluded.score > bests.score
         ) delete from players using old, kept where players.id = old.id`, [idHash, player(sent.previous)])
    }
    await query(`update players set name = $2 where id_hash = decode($1, 'hex')`, [idHash, name])
    // So a new device can show the scores this player already has.
    const bests = await query(
      `select b.game, b.score, b.detail from bests b join players p on p.id = b.player_id
       where p.id_hash = decode($1, 'hex') and b.period = 'all' order by b.game`, [idHash])
    return json({ name, bests })
  }

  /** Adds plays that nobody has to put a name to, and answers with everyone's. */
  async function countPlays(request: Request) {
    await limitAddress(request, 'plays')
    const { plays } = await body(request)
    if (!plays || typeof plays !== 'object' || Array.isArray(plays)) throw new Refusal(400, 'bad-request')
    const rows = Object.entries(plays).map(([id, n]) => {
      if (!Number.isInteger(n) || n < 1 || n > MOST_PLAYS) throw new Refusal(400, 'bad-request')
      return { game: rankedGame(id).id, n }
    })
    if (rows.length) await query(
      `insert into plays (game, count) select game, n from jsonb_to_recordset($1::jsonb) as p (game text, n int) order by game
       on conflict (game) do update set count = plays.count + excluded.count`, [JSON.stringify(rows)])
    const all = await query('select game, count::float8 as count from plays', [])
    return json({ plays: Object.fromEntries(all.map((r) => [r.game, r.count])) })
  }

  /**
   * Each device reports all it has ever earned, so sending the same thing twice adds nothing. Answers with what
   * the player's other devices earned, and every outfit they own. The page works out what is left.
   */
  async function shareTreats(request: Request) {
    await limitAddress(request, 'treats')
    const sent = await body(request), idHash = player(sent.player), { device, earned, owned } = sent
    if (typeof device !== 'string' || !DEVICE.test(device) || !Array.isArray(owned)) throw new Refusal(400, 'bad-request')
    if (!Number.isInteger(earned) || (earned as number) < 0 || (earned as number) > MOST_TREATS) throw new Refusal(400, 'bad-request')
    const known = ITEMS.map((i) => i.id).filter((id) => owned.includes(id))
    await query(
      `insert into treats (id_hash, device, earned, owned) values (decode($1, 'hex'), $2, $3, $4::jsonb)
       on conflict (id_hash, device) do update set earned = greatest(treats.earned, excluded.earned),
         owned = (select coalesce(jsonb_agg(distinct id), '[]') from jsonb_array_elements(treats.owned || excluded.owned) as o (id))`,
      [idHash, device, earned, JSON.stringify(known)])
    const all = await query(`select device, earned, owned from treats where id_hash = decode($1, 'hex')`, [idHash])
    return json({
      elsewhere: all.reduce((n, r) => (r.device === device ? n : n + r.earned), 0),
      owned: [...new Set(all.flatMap((r) => r.owned as string[]))].sort(),
    })
  }

  const routes: Record<string, (request: Request) => Promise<Response>> = {
    'POST /api/runs': startRun,
    'POST /api/stash': stash,
    'POST /api/scores': saveScore,
    'GET /api/boards': readBoards,
    'PUT /api/name': rename,
    'POST /api/plays': countPlays,
    'POST /api/treats': shareTreats,
  }
  return async (request: Request): Promise<Response> => {
    try {
      const route = routes[`${request.method} ${new URL(request.url).pathname}`]
      if (!route) throw new Refusal(404, 'not-found')
      return await route(request)
    } catch (e) {
      if (e instanceof Refusal) return json({ error: e.code }, e.status)
      console.error('Leaderboard error:', e)
      return json({ error: 'server' }, 500)
    }
  }
}
