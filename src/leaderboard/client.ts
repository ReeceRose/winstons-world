import { persist, save } from '../save'
import { listing } from './games'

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

// Seeds. Each is fetched before it is needed, so starting a run never waits for the server.

/** Seeds last two hours on the server. This leaves plenty of time for the run itself. */
const FRESH = 60 * 60 * 1000
const seeds = new Map<string, { setup: number; at: number; ticket?: Ticket; coming: Promise<void> }>()
/** The site has been updated since this page loaded, so its runs can't be ranked. */
export let outdated = false

export function prepare(game: string, setup: number) {
  const have = seeds.get(game)
  if (have?.setup === setup && Date.now() - have.at < FRESH) return
  const seed: typeof have = { setup, at: Date.now(), coming: Promise.resolve() }
  seeds.set(game, seed)
  seed.coming = ask<Ticket>('POST', 'runs', { game, version: listing(game)!.game.version, setup }).then(
    (ticket) => { seed.ticket = ticket },
    (e: Refused) => {
      if (e.code === 'updated') outdated = true
      if (seeds.get(game) === seed) seeds.delete(game)
    },
  )
}

/** The seed for a run starting now, if it has arrived. `wait` is the longest to hold on for it, in ms. */
export async function take(game: string, setup: number, wait = 0): Promise<Ticket | undefined> {
  prepare(game, setup)
  const seed = seeds.get(game)!
  if (!seed.ticket && wait) await Promise.race([seed.coming, new Promise((done) => setTimeout(done, wait))])
  if (seed.ticket && seeds.get(game) === seed) seeds.delete(game)
  return seed.ticket
}

// Scores

/** Runs not yet saved, best first. They wait here for a name or a connection until the page closes. */
const unsent = new Map<string, Entry[]>()
export const waiting = (game: string) => unsent.get(game)?.length ?? 0

export function keep(entry: Entry) {
  const all = [...(unsent.get(entry.game) ?? []), entry].sort((a, b) => b.score - a.score)
  unsent.set(entry.game, all.slice(0, 2))
}

/** Sends the best unsent run. Only a player's best counts, so once it is saved the rest can go. */
export async function send(game: string): Promise<Placing> {
  let refusal = new Refused('bad-run')
  for (const entry of unsent.get(game) ?? []) {
    try {
      const { run, inputs } = entry
      const placing = await ask<Placing>('POST', 'scores', { run, inputs, player: save.player, name: save.name })
      unsent.set(game, (unsent.get(game) ?? []).filter((e) => e.score > entry.score))
      return placing
    } catch (e) {
      refusal = e as Refused
      if (['offline', 'slow-down', 'name'].includes(refusal.code)) throw refusal
      unsent.set(game, (unsent.get(game) ?? []).filter((e) => e !== entry))
    }
  }
  throw refusal
}

export const readBoards = (game: string) => ask<Boards>('GET', `boards?game=${encodeURIComponent(game)}`, undefined, save.player)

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
  save.name = name.trim()
  persist()
}

/** Changes the name on the board, and moves any scores over if an email was added. */
export async function rename(name: string, email: string) {
  const player = email ? await idFor(email) : save.player
  if (player) {
    const previous = save.player && save.player !== player ? save.player : undefined
    await ask('PUT', 'name', { player, name, previous })
  }
  await become(name, email)
}
