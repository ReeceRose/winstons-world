import { cost, type Slot } from './items'

export * from './items'

export type Outfit = Partial<Record<Slot, string>>

export interface Save {
  /** Treats left to spend. Worked out by `count`, never changed directly. */
  treats: number
  /** Every treat ever earned on this device, and on the player's other devices as last heard. */
  total: number
  elsewhere: number
  /** Tells this device's treats apart from the player's others. */
  device: string
  owned: string[]
  worn: Outfit
  best: number
  longest: number
  /** Best score in each garden game. */
  bests: Record<string, number>
  /** Treasures dug up at the beach, shown on the shelf in the garden. */
  finds: string[]
  /** Stars for each Big Ball level. */
  stars: number[]
  muted: boolean
  /** The name on the leaderboard, and a private ID. Empty until the first score is saved. */
  name: string
  player: string
  /** Whether that ID came from an email. */
  signedIn: boolean
}

const KEY = 'winstons-world'
const fresh: Save = { treats: 0, total: 0, elsewhere: 0, device: '', owned: ['jumper'], worn: {}, best: 0, longest: 0, bests: {}, finds: [], stars: [], muted: false, name: '', player: '', signedIn: false }

const newDevice = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')

function load(): Save {
  let s = structuredClone(fresh)
  try {
    const had = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    s = { ...s, ...had }
    // Saves from before treats were shared only have what was left.
    if (had.total === undefined) s.total = Math.max(0, s.treats + cost(s.owned) - s.elsewhere)
  } catch { /* Nothing kept, or storage is blocked. */ }
  s.device ||= newDevice()
  return s
}

export const save = load()

export function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(save))
  } catch {
    // Private browsing can refuse storage; the game still works for this visit.
  }
}

/** Works out the treats left. Two devices can spend the same ones with no signal, so it stops at none. */
export function count() {
  save.treats = Math.max(0, save.total + save.elsewhere - cost(save.owned))
}

export function earn(treats: number) {
  save.total += treats
  count()
}

/** Someone else is playing here now. What was earned and bought stays with the last player. */
export function emptyPockets() {
  Object.assign(save, { total: 0, elsewhere: 0, owned: [...fresh.owned], device: newDevice() })
  for (const slot of Object.keys(save.worn) as Slot[]) if (!save.owned.includes(save.worn[slot]!)) delete save.worn[slot]
  count()
}
