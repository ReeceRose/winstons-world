import type { GameId } from '../games/list'
import { RANKED } from '../games/ranked'
import { longDogRun } from '../long-dog-run/ranked'
import { persist, save } from '../save'
import { listing, LISTINGS } from './games'

/** A seed from the server. It is good for one run. */
export interface Ticket { game: string; run: string; seed: number; setup: number }
/** A finished run, ready to send. */
export interface Entry extends Ticket { inputs: number[][]; score: number }
export interface Row { rank: number; name: string; score: number; detail: number; you: boolean }
export interface Boards { today: Row[]; all: Row[] }
export interface Placing { today: number | null; all: number | null }

/** Why the server said no, or 'offline' if it couldn't be reached. */
export class Refused extends Error {
  constructor(readonly code: string) { super(code) }
}

async function ask<T>(method: string, path: string, data?: object, player?: string): Promise<T> {
  let res: Response, answer
  try {
    res = await fetch(`/api/${path}`, {
      method, signal: AbortSignal.timeout(10_000),
      headers: { ...(data && { 'content-type': 'application/json' }), ...(player && { 'x-player': player }) },
      body: data && JSON.stringify(data),
    })
    answer = await res.json()
  } catch {
    throw new Refused('offline')
  }
  if (!res.ok) throw new Refused(res.status >= 500 ? 'offline' : answer.error)
  return answer
}

// Kept between visits, so games played with no signal can still be ranked.

const KEY = 'winstons-world-board'
interface Seed extends Ticket { version: number; at: number }
/** Seeds last seven days on the server. This leaves time to play and send the run. */
const FRESH = 5 * 24 * 60 * 60 * 1000
/** Seeds to hold for each game. */
const HOLD = 3

let seeds: Seed[] = []
/** Runs not yet saved, best first. They wait here for a name or a connection. */
const unsent = new Map<string, Entry[]>()
try {
  const had = JSON.parse(localStorage.getItem(KEY) ?? '{}')
  seeds = (had.seeds ?? []).filter((s: Seed) => listing(s.game)?.game.version === s.version)
  for (const e of had.unsent ?? []) unsent.set(e.game, [e])
} catch { /* Nothing kept, or storage is blocked. */ }

function store() {
  // Only the best run of each game: recordings can be large, and only the best counts.
  try { localStorage.setItem(KEY, JSON.stringify({ seeds, unsent: [...unsent.values()].flatMap((e) => e.slice(0, 1)) })) } catch { /* Still works until the page closes. */ }
}

// Seeds. They are fetched before they are needed, so starting a run never waits for the server.

/** The site has been updated since this page loaded, so its runs can't be ranked. */
export let outdated = false
/** Unusual ways of starting that a game has asked for, such as the first-run lesson. */
const special = new Map<string, number>()
let coming: Promise<void> | undefined

const held = (game: string, setup: number) => seeds.filter((s) => s.game === game && s.setup === setup && Date.now() - s.at < FRESH)

/** Tops up the seeds for every game with one request. */
function stock(): Promise<void> {
  if (coming) return coming
  const wanted = LISTINGS.flatMap(({ game: { id, version } }) => {
    const setup = special.get(id), want = (setup: number, n: number) => Array.from({ length: Math.max(0, n - held(id, setup).length) }, () => ({ game: id, version, setup }))
    return [...want(0, HOLD), ...(setup ? want(setup, 1) : [])]
  })
  if (!wanted.length || outdated) return Promise.resolve()
  return (coming = ask<{ tickets: Ticket[]; updated: string[] }>('POST', 'stash', { wanted }).then(({ tickets, updated }) => {
    if (updated.length) outdated = true
    const at = Date.now()
    seeds = [...seeds.filter((s) => at - s.at < FRESH), ...tickets.map((t) => ({ ...t, at, version: listing(t.game)!.game.version }))]
    store()
  }, () => {}).finally(() => { coming = undefined }))
}

export function prepare(game: string, setup: number) {
  if (setup) special.set(game, setup)
  else special.delete(game)
  void stock()
}

/** The seed for a run starting now, if there is one. `wait` is the longest to hold on for it, in ms. */
export async function take(game: string, setup: number, wait = 0): Promise<Ticket | undefined> {
  if (setup) special.set(game, setup)
  if (!held(game, setup).length && wait) await Promise.race([stock(), new Promise((done) => setTimeout(done, wait))])
  const seed = held(game, setup)[0]
  if (!seed) return
  seeds = seeds.filter((s) => s !== seed)
  store()
  return { game, run: seed.run, seed: seed.seed, setup }
}

// Scores

export const waiting = (game: string) => unsent.get(game)?.length ?? 0

export function keep(entry: Entry) {
  const all = [...(unsent.get(entry.game) ?? []), entry].sort((a, b) => b.score - a.score)
  unsent.set(entry.game, all.slice(0, 2))
  store()
}

function drop(game: string, gone: (e: Entry) => boolean) {
  const left = (unsent.get(game) ?? []).filter((e) => !gone(e))
  if (left.length) unsent.set(game, left)
  else unsent.delete(game)
  store()
}

/** Sends the best unsent run. Only a player's best counts, so once it is saved the rest can go. */
export async function send(game: string): Promise<Placing> {
  let refusal = new Refused('bad-run')
  for (const entry of unsent.get(game) ?? []) {
    try {
      const { run, inputs } = entry
      const placing = await ask<Placing>('POST', 'scores', { run, inputs, player: save.player, name: save.name })
      drop(game, (e) => e.score <= entry.score)
      return placing
    } catch (e) {
      refusal = e as Refused
      if (['offline', 'slow-down', 'name'].includes(refusal.code)) throw refusal
      // The server has forgotten this seed, so it won't know the others kept here either.
      if (refusal.code === 'no-run') { seeds = []; void stock() }
      drop(game, (e) => e === entry)
    }
  }
  throw refusal
}

/** Sends runs that were played with no signal. Quiet if it can't. True if any were saved. */
export async function catchUp() {
  let saved = false
  void stock()
  if (!save.name || !save.player) return saved
  for (const game of [...unsent.keys()]) {
    try { await send(game); saved = true } catch (e) { if (['offline', 'slow-down', 'name'].includes((e as Refused).code)) return saved }
  }
  return saved
}

interface Best { game: string; score: number; detail: number }
/** Brings this device's bests up to the player's scores from other devices. Never lowers one. */
function learn(bests: Best[]) {
  for (const { game, score, detail } of bests) {
    if (game === longDogRun.id) {
      save.best = Math.max(save.best, score)
      save.longest = Math.max(save.longest, detail)
      continue
    }
    const id = (Object.keys(RANKED) as GameId[]).find((id) => RANKED[id].id === game)
    // Big Ball is ranked on its cup. Its own best counts stars.
    const key = id === 'ball' ? 'cup' : id
    if (key) save.bests[key] = Math.max(save.bests[key] ?? 0, score)
  }
  persist()
}

export async function readBoards(game: string) {
  const { player } = save
  const boards = await ask<Boards>('GET', `boards?game=${encodeURIComponent(game)}`, undefined, player)
  if (player === save.player) learn(boards.all.filter((r) => r.you).map((r) => ({ ...r, game })))
  return boards
}

// The player

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')

/** The same email gives the same ID on any device. It is hashed here, so the email is never sent or saved. */
async function idFor(email: string) {
  const text = new TextEncoder().encode(`winstons-world:${email.trim().toLowerCase()}`)
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', text)))
}

/** Remembers who is playing on this device. Without an email, the ID they already have is kept. */
export async function become(name: string, email: string) {
  save.player = email ? await idFor(email) : save.player || hex(crypto.getRandomValues(new Uint8Array(32)))
  if (email) save.signedIn = true
  save.name = name.trim()
  persist()
}

/**
 * Changes the name on the board. Adding an email moves this device's scores to
 * it and fetches the ones it has. Going from one email to another moves nothing:
 * that may be someone else in the family.
 */
export async function rename(name: string, email: string) {
  const player = email ? await idFor(email) : save.player
  let bests: Best[] = []
  if (player) {
    const previous = save.player && save.player !== player && !save.signedIn ? save.player : undefined
    bests = (await ask<{ bests?: Best[] }>('PUT', 'name', { player, name, previous })).bests ?? []
  }
  await become(name, email)
  learn(bests)
}
