import type { GameId } from './games/list'
import { RANKED } from './games/ranked'
import { PLACES, type Place } from './hub'
import { plays } from './leaderboard/plays'
import { longDogRun } from './long-dog-run/ranked'
import { save } from './save'

const files = import.meta.glob<string>('./previews/*', { eager: true, query: '?url', import: 'default' })
const file = (id: string, type: 'webp' | 'mp4') => files[`./previews/${id}.${type}`]
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T

type Game = Place & { id: GameId | 'run' }
/** The order for games that have been played equally often. */
const USUAL = PLACES.filter((p) => p.action && p.id !== 'wardrobe').sort((a, b) => Number(b.id === 'run') - Number(a.id === 'run')) as Game[]
const count = (g: Game) => plays(g.id === 'run' ? longDogRun.id : RANKED[g.id].id)
let games = USUAL

/** Clips already downloaded. Safari won't play a video straight from the offline copy, but it will play one from memory. */
let first: Promise<unknown> = Promise.resolve()
const clips = new Map<string, Promise<string>>()
function clip(id: string) {
  let c = clips.get(id)
  if (!c) {
    c = first.then(() => fetch(file(id, 'mp4'))).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.blob() }).then((b) => URL.createObjectURL(b))
    c.catch(() => clips.delete(id))
    clips.set(id, c)
  }
  return c
}

const tag = <K extends keyof HTMLElementTagNameMap>(name: K, className: string, ...children: (Node | string)[]) => {
  const e = document.createElement(name)
  e.className = className
  e.append(...children)
  return e
}

/** One video, moved from card to card. Each clip starts and ends on the card's still. */
const video = document.createElement('video')
video.muted = video.playsInline = true
video.disablePictureInPicture = true
video.setAttribute('aria-hidden', 'true')
let cards: HTMLElement[] = [], playing = -1, chosen = -1, missed = 0

const inView = (i: number) => {
  const r = cards[i].getBoundingClientRect(), d = $('g-games').getBoundingClientRect(), middle = (r.top + r.bottom) / 2
  return middle > d.top + 50 && middle < d.bottom
}

async function play(i: number) {
  playing = i
  video.pause()
  video.remove()
  video.className = ''
  const src = await clip(games[i].id).catch(() => undefined)
  if (playing !== i || !$<HTMLDialogElement>('g-games').open) return
  // This one isn't here and there is no signal, but others may have been saved.
  if (!src) { if (chosen < 0 && ++missed < cards.length) next(); return }
  missed = 0
  try {
    video.src = src
    cards[i].querySelector('.shot')!.append(video)
    await video.play()
    video.className = 'on'
  } catch {
    // The phone is saving power. The stills are enough.
  }
}
/** The card being pointed at plays over and over. Otherwise the ones on screen take turns. */
function next() {
  if (chosen >= 0) return void play(chosen)
  for (let n = 1; n <= cards.length; n++) { const i = (playing + n) % cards.length; if (inView(i)) return void play(i) }
}
video.onended = next

function choose(i: number) {
  if (chosen === i) return
  chosen = i
  if (i >= 0 && playing !== i) void play(i)
}

/** Shows every game. With `calm`, nothing moves. Clips wait for `engine`, so they never hold up the games. */
export function openPicker(pick: (p: Place) => void, calm: boolean, engine: Promise<unknown>) {
  first = engine
  missed = 0
  const dialog = $<HTMLDialogElement>('g-games')
  // Most played first. Only sorted as it opens, so cards never move under a finger.
  games = [...USUAL].sort((a, b) => count(b) - count(a))
  cards = games.map((p, i) => {
    const best = p.id === 'run' ? save.best : save.bests[p.id]
    const still = Object.assign(document.createElement('img'), { src: file(p.id, 'webp'), alt: '' })
    const shot = tag('span', 'shot', still)
    still.onload = still.onerror = () => shot.classList.add('in')
    const b = tag('button', 'card', shot, tag('span', 'about',
      tag('strong', '', p.name), tag('span', '', best ? (p.id === 'ball' ? `${best} stars` : `Best ${best.toLocaleString()}`) : p.blurb)))
    b.onclick = () => { dialog.close(); pick(p) }
    if (!calm) {
      b.onpointerenter = (e) => { if (e.pointerType === 'mouse') choose(i) }
      b.onpointerleave = () => choose(-1)
      b.onfocus = () => { if ('keys' in document.body.dataset) choose(i) }
      b.onblur = () => choose(-1)
    }
    return b
  })
  $('g-cards').replaceChildren(...cards)
  dialog.onclose = () => { playing = chosen = -1; video.pause(); video.remove() }
  dialog.showModal()
  dialog.scrollTop = 0
  cards[0].focus({ preventScroll: true })
  if (!calm && playing < 0) next()
}
