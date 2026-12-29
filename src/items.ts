export type Slot = 'body' | 'head'
export interface Item { id: string; name: string; slot: Slot; price: number }

/**
 * Prices run from one game's treats to many evenings'. A good player makes about 250 a minute.
 * Changing one changes what its owners have left.
 */
export const ITEMS: Item[] = [
  { id: 'jumper', name: 'Christmas jumper', slot: 'body', price: 0 },
  { id: 'raincoat', name: 'Yellow raincoat', slot: 'body', price: 400 },
  { id: 'bee', name: 'Bumblebee', slot: 'body', price: 800 },
  { id: 'melon', name: 'Watermelon', slot: 'body', price: 1200 },
  { id: 'hotdog', name: 'Hot dog', slot: 'body', price: 2000 },
  { id: 'rainbow', name: 'Rainbow jumper', slot: 'body', price: 3500 },
  { id: 'cape', name: 'Hero cape', slot: 'body', price: 5000 },
  { id: 'gold', name: 'Golden jumper', slot: 'body', price: 15000 },
  { id: 'party', name: 'Party hat', slot: 'head', price: 150 },
  { id: 'santa', name: 'Santa hat', slot: 'head', price: 250 },
  { id: 'flowers', name: 'Flower crown', slot: 'head', price: 600 },
  { id: 'shades', name: 'Sunglasses', slot: 'head', price: 1000 },
  { id: 'wizard', name: 'Wizard hat', slot: 'head', price: 1500 },
  { id: 'unicorn', name: 'Unicorn horn', slot: 'head', price: 3000 },
  { id: 'crown', name: 'Crown', slot: 'head', price: 7500 },
  { id: 'halo', name: 'Good boy halo', slot: 'head', price: 10000 },
]

/** What a set of outfits cost. Treats left are worked out from this. */
export const cost = (owned: string[]) => ITEMS.reduce((n, i) => n + (owned.includes(i.id) ? i.price : 0), 0)
