import { listing } from './games'

/** Counts how often each game is started, by anyone, so that the picker can put favourites first. No names or IDs. */
type Counts = Record<string, number>
const KEY = 'winstons-world-plays'
/** The most plays of one game that the server takes at once. */
const MOST = 50

/** Everyone's plays, as last heard, and this device's that haven't been sent. Kept, so both work with no signal. */
let all: Counts = {}, unsent: Counts = {}
try {
  const had = JSON.parse(localStorage.getItem(KEY) ?? '{}')
  all = had.all ?? {}; unsent = had.unsent ?? {}
} catch { /* Nothing kept, or storage is blocked. */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify({ all, unsent })) } catch { /* Still works until the page closes. */ } }

export const plays = (game: string) => (all[game] ?? 0) + (unsent[game] ?? 0)

export function played(game: string) {
  unsent[game] = (unsent[game] ?? 0) + 1
  store()
  void syncPlays()
}

let busy = false
/** Sends new plays and fetches the totals. Quiet if it can't. */
export async function syncPlays() {
  if (busy) return
  busy = true
  const sent = Object.fromEntries(Object.entries(unsent).filter(([g]) => listing(g)).map(([g, n]) => [g, Math.min(n, MOST)]))
  let more = false
  try {
    const res = await fetch('/api/plays', { method: 'POST', signal: AbortSignal.timeout(10_000), headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plays: sent }) })
    if (res.ok) {
      all = (await res.json()).plays
      for (const [g, n] of Object.entries(sent)) if (!(unsent[g] -= n)) delete unsent[g]
      store()
      more = Object.keys(unsent).some((g) => listing(g))
    }
  } catch { /* They go with the next one. */ }
  busy = false
  if (more) void syncPlays()
}
