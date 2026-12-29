export type Slot = 'body' | 'head'
export interface Item { id: string; name: string; slot: Slot; price: number }

export const ITEMS: Item[] = [
  { id: 'jumper', name: 'Christmas jumper', slot: 'body', price: 0 },
  { id: 'raincoat', name: 'Yellow raincoat', slot: 'body', price: 60 },
  { id: 'bee', name: 'Bumblebee', slot: 'body', price: 90 },
  { id: 'hotdog', name: 'Hot dog', slot: 'body', price: 120 },
  { id: 'cape', name: 'Hero cape', slot: 'body', price: 150 },
  { id: 'party', name: 'Party hat', slot: 'head', price: 30 },
  { id: 'santa', name: 'Santa hat', slot: 'head', price: 60 },
  { id: 'shades', name: 'Sunglasses', slot: 'head', price: 90 },
  { id: 'crown', name: 'Crown', slot: 'head', price: 250 },
]

export type Outfit = Partial<Record<Slot, string>>

export interface Save {
  treats: number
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
const fresh: Save = { treats: 0, owned: ['jumper'], worn: {}, best: 0, longest: 0, bests: {}, finds: [], stars: [], muted: false, name: '', player: '', signedIn: false }

function load(): Save {
  try {
    return { ...structuredClone(fresh), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return structuredClone(fresh)
  }
}

export const save = load()

export function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(save))
  } catch {
    // Private browsing can refuse storage; the game still works for this visit.
  }
}
