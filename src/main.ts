import '@fontsource/bagel-fat-one/latin.css'
import '@fontsource-variable/figtree/wght.css'
import './style.css'
import { music, sfx, unlockAudio } from './audio'
import type { GameId } from './games/list'
import type { Arcade } from './games/play'
import { Hub, PLACES, type Place } from './hub'
import { CUP } from './games/ball'
import { catchUp, prepare, take } from './leaderboard/client'
import { openBoards, showRank } from './leaderboard/screens'
import type { LongDogRun, Result } from './long-dog-run'
import { longDogRun } from './long-dog-run/ranked'
import { keepOffline, saved } from './offline'
import { ITEMS, persist, save, type Item } from './save'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const touch = matchMedia('(pointer: coarse)').matches

/** Loaded once the 3D engine arrives, then kept for the whole visit. */
let run: LongDogRun | undefined
const scene = () => document.body.dataset.scene
addEventListener('resize', () => run?.resize())

// The 3D engine is most of the download, so the logo and buttons show first.
let loading: Promise<LongDogRun> | undefined
function loadRun() {
  loading ??= import('./long-dog-run').then(({ LongDogRun }) => {
    run = new LongDogRun({ canvas: $<HTMLCanvasElement>('gl'), touch, calm, onOver: showResult, say })
    document.body.classList.add('ready')
    return run
  })
  loading.catch(() => { loading = undefined })
  return loading
}

let paused = false
const held = new Set<string>()

const hub = new Hub(showPrompt, enter)

function show(id: string, on: boolean) { $(id).hidden = !on }

function showPrompt(p?: Place) {
  show('prompt', !!p)
  if (!p) return
  $('prompt-name').textContent = p.name
  $('prompt-blurb').textContent = p.blurb
  const go = $('prompt-go')
  go.hidden = !p.action
  go.textContent = p.action ?? ''
}

function enter(p: Place) {
  if (p.id === 'run') void startRun()
  else if (p.id === 'wardrobe') { goHome(); openWardrobe() }
  else if (p.id === 'ball') openBall()
  else if (p.id !== 'shelf') void startGame(p.id)
}

/** The garden games. Downloaded the first time one is played. */
let arcade: Arcade | undefined
async function startGame(id: GameId, level?: number) {
  try {
    const [{ Arcade }] = await Promise.all([import('./games/play'), loadRun()])
    const ticket = await Arcade.ticket(id, level, 1000)
    closeAll()
    show('toast', false)
    arcade ??= new Arcade({ canvas: $<HTMLCanvasElement>('gl'), calm, say, home: goHome, garden: () => void goGarden() })
    document.body.dataset.scene = 'game'
    arcade.start(id, level, ticket)
    sfx.bark()
    ;(document.activeElement as HTMLElement | null)?.blur()
  } catch (e) {
    console.error(e)
    goHome()
    say('The game didn’t load. Check your connection, or try another browser.', true)
  }
}

/** Big Ball has levels to practise, and a cup run that counts. */
function openBall() {
  let level = 0
  while (save.stars[level]) level++
  level %= 12
  $('g-level').replaceChildren(Object.assign(document.createElement('strong'), { textContent: `Level ${level + 1}` }), Object.assign(document.createElement('span'), { textContent: `One goal, up to three stars. ${save.bests.ball ?? 0} of 36 so far.` }))
  $('g-level').onclick = () => void startGame('ball', level)
  $('g-cup').onclick = () => void startGame('ball', CUP)
  $<HTMLDialogElement>('g-ball').showModal()
}

/** Every game in one list, for anyone in a hurry. */
function openGames() {
  $('g-list').replaceChildren(...PLACES.filter((p) => p.action && p.id !== 'wardrobe').map((p) => {
    const b = document.createElement('button'), name = document.createElement('strong'), blurb = document.createElement('span'), best = p.id === 'run' ? save.best : save.bests[p.id]
    name.textContent = p.name
    blurb.textContent = best ? (p.id === 'ball' ? `${best} stars` : `Best ${best.toLocaleString()}`) : p.blurb
    b.append(name, blurb)
    b.onclick = () => { $<HTMLDialogElement>('g-games').close(); enter(p) }
    return b
  }))
  show('g-offline', saved)
  $<HTMLDialogElement>('g-games').showModal()
}

function refresh() {
  $('treats').textContent = String(save.treats)
  $('menu-treats').textContent = `${save.treats} treats`
  $('mute').setAttribute('aria-pressed', String(save.muted))
  $('mute').textContent = save.muted ? 'Sound off' : 'Sound on'
}

/** The first run includes a short lesson, which changes the course. */
const setup = () => (save.best === 0 ? 1 : 0)

/** `wait` gives the leaderboard a moment, in ms, to send a seed. Run again never waits. */
async function startRun(wait = 1000) {
  $('start-play').textContent = 'Loading…'
  try {
    const [game, ticket] = await Promise.all([loadRun(), take(longDogRun.id, setup(), wait)])
    closeAll()
    show('toast', false)
    game.resize()
    game.start(ticket)
    // Ready for the next run, which won't have the lesson.
    prepare(longDogRun.id, 0)
    document.body.dataset.scene = 'run'
    sfx.bark()
    ;(document.activeElement as HTMLElement | null)?.blur()
  } catch (e) {
    console.error(e)
    goHome()
    say('The game didn’t load. Check your connection, or try another browser.', true)
  } finally {
    $('start-play').textContent = 'Play'
  }
}

let toastTimer = 0
function say(text: string, hint = false) {
  const el = $('toast')
  el.textContent = text
  el.classList.toggle('hint', hint)
  el.hidden = true
  void el.offsetWidth // restart the pop animation
  el.hidden = false
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => (el.hidden = true), hint ? 2600 : 900)
}

function closeAll() {
  for (const d of document.querySelectorAll('dialog')) d.close()
  closeWardrobe()
  paused = false
  held.clear()
}

function goHome() {
  closeAll()
  arcade?.stop()
  show('toast', false)
  run?.goHome()
  run?.resize()
  document.body.dataset.scene = 'start'
  refresh()
}

async function goGarden() {
  try {
    const { garden } = await loadRun()
    closeAll()
    arcade?.stop()
    show('toast', false)
    garden.shelve(save.finds)
    garden.open()
    document.body.dataset.scene = 'hub'
    refresh()
  } catch (e) {
    console.error(e)
    say('The garden didn’t load. Check your connection, or try another browser.', true)
  }
}

let last: Result | undefined
function showResult(r: Result) {
  last = r
  show('toast', false)
  $('over-title').textContent = r.newBest ? 'New best!' : 'Who put that there?'
  $('over-score').textContent = r.score.toLocaleString()
  $('over-detail').textContent = `${r.metres} m run. ${r.longest} cm at his longest. ${r.bones} treats collected.`
  $('over-best').textContent = `Best score: ${save.best.toLocaleString()}`
  $('share').textContent = 'Share score'
  prepare(longDogRun.id, setup())
  showRank($('over-rank'), longDogRun.id, r.entry)
  $<HTMLDialogElement>('over').showModal()
}

function setPaused(on: boolean) {
  if (!run || scene() !== 'run' || run.sim.over || paused === on) return
  paused = on
  held.clear()
  if (on) music.stop()
  else music.start()
  const d = $<HTMLDialogElement>('pause')
  if (on) d.showModal()
  else d.close()
}

function openWardrobe() {
  renderWardrobe()
  show('menu', false)
  show('wardrobe', true)
}
function closeWardrobe() {
  show('wardrobe', false)
  show('menu', true)
}

function renderWardrobe() {
  $('wardrobe-treats').textContent = `${save.treats} treats`
  const list = $('items')
  list.replaceChildren(...ITEMS.map((item) => {
    const owned = save.owned.includes(item.id), on = save.worn[item.slot] === item.id
    const b = document.createElement('button')
    b.className = 'item'
    b.setAttribute('aria-pressed', String(on))
    b.disabled = !owned && save.treats < item.price
    const name = document.createElement('strong')
    name.textContent = item.name
    const state = document.createElement('span')
    state.textContent = on ? 'Wearing' : owned ? 'Put on' : `${item.price} treats`
    b.append(name, state)
    b.onclick = () => choose(item)
    return b
  }))
}

function choose(item: Item) {
  if (!save.owned.includes(item.id)) {
    save.treats -= item.price
    save.owned.push(item.id)
    save.worn[item.slot] = item.id
    sfx.zoom()
  } else {
    save.worn[item.slot] = save.worn[item.slot] === item.id ? undefined : item.id
    sfx.treat()
  }
  persist()
  refresh()
  run?.dress()
  const i = ITEMS.indexOf(item)
  renderWardrobe()
  ;($('items').children[i] as HTMLElement).focus()
}

async function share() {
  if (!last) return
  const text = `Winston got ${last.longest} cm long and scored ${last.score} in Long Dog Run. Beat that.`
  const url = location.origin
  try {
    if (navigator.share && touch) await navigator.share({ text, url })
    else {
      await navigator.clipboard.writeText(`${text} ${url}`)
      $('share').textContent = 'Copied to clipboard'
    }
  } catch (e) {
    if ((e as Error).name !== 'AbortError') $('share').textContent = 'Couldn’t share'
  }
}

$('prompt-go').onclick = () => hub.near && enter(hub.near)
$('start-play').onclick = openGames
$('g-ball-close').onclick = () => $<HTMLDialogElement>('g-ball').close()
$('g-close').onclick = () => $<HTMLDialogElement>('g-games').close()
$('start-garden').onclick = () => void goGarden()
$('start-wardrobe').onclick = openWardrobe
$('home-logo').onclick = goHome
$('again').onclick = () => void startRun(0)
$('start-boards').onclick = () => void openBoards()
$('share').onclick = share
$('resume').onclick = () => setPaused(false)
$('pause-btn').onclick = () => setPaused(true)
$('wardrobe-close').onclick = closeWardrobe
for (const b of document.querySelectorAll<HTMLElement>('.home')) b.onclick = goHome
$('mute').onclick = () => { save.muted = !save.muted; persist(); refresh(); sfx.bark() }
$('pause').addEventListener('cancel', (e) => { e.preventDefault(); setPaused(false) })
$('over').addEventListener('cancel', (e) => { e.preventDefault(); goHome() })

const JUMP_KEYS = ['Space', 'ArrowUp', 'KeyW']
const LOW_KEYS = ['ArrowDown', 'KeyS']
// iOS only accepts the end of a touch as permission to play sound.
for (const ev of ['pointerdown', 'pointerup', 'touchend']) addEventListener(ev, unlockAudio)
addEventListener('pointerdown', () => { delete document.body.dataset.keys })
addEventListener('keydown', (e) => {
  document.body.dataset.keys = ''
  unlockAudio()
  if (document.querySelector('dialog[open]') || scene() === 'game') return
  if (e.target instanceof HTMLButtonElement && (e.code === 'Space' || e.code === 'Enter')) return
  if ([...JUMP_KEYS, ...LOW_KEYS].includes(e.code)) e.preventDefault()
  if (e.repeat) return
  held.add(e.code)
  if (run && scene() === 'run') {
    if (JUMP_KEYS.includes(e.code)) run.press('jump')
    if (LOW_KEYS.includes(e.code)) run.press('dive')
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') run.press('left')
    if (e.code === 'ArrowRight' || e.code === 'KeyD') run.press('right')
    if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); setPaused(true) }
  } else if (scene() === 'start') {
    if (e.code === 'Escape') closeWardrobe()
    if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); openGames() }
  } else if ([...JUMP_KEYS, 'Enter'].includes(e.code) && hub.near?.action) {
    e.preventDefault()
    enter(hub.near)
  }
})
addEventListener('keyup', (e) => held.delete(e.code))

// Swipes fire as soon as the finger has moved far enough, not when it lifts.
const gl = $('gl')
let swipe: { id: number; x: number; y: number } | undefined
gl.addEventListener('pointerdown', (e) => {
  if (scene() === 'hub') { if (run) hub.walkTo(run.garden.pick(e.clientX, e.clientY)); return }
  gl.setPointerCapture(e.pointerId)
  swipe = { id: e.pointerId, x: e.clientX, y: e.clientY }
})
gl.addEventListener('pointermove', (e) => {
  if (!swipe || !run || scene() !== 'run' || paused || e.pointerId !== swipe.id) return
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return
  if (Math.abs(dx) > Math.abs(dy)) run.press(dx > 0 ? 'right' : 'left')
  else if (dy < 0) run.press('jump')
  else run.press('dive')
  // One move per touch, however long the swipe: lift the finger to move again.
  swipe = undefined
})
for (const ev of ['pointerup', 'pointercancel'] as const) gl.addEventListener(ev, (e) => { if (e.pointerId === swipe?.id) swipe = undefined })
addEventListener('contextmenu', (e) => { if (touch) e.preventDefault() })
addEventListener('blur', () => { held.clear(); setPaused(true) })
document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true) })

let prev = performance.now()
function frame(now: number) {
  const dt = Math.min(0.033, Math.max(0, (now - prev) / 1000))
  prev = now
  if (scene() === 'game') arcade?.frame(dt)
  else if (scene() === 'hub' && run) {
    const down = (...k: string[]) => (k.some((c) => held.has(c)) ? 1 : 0)
    hub.update(dt, down('ArrowRight', 'KeyD') - down('ArrowLeft', 'KeyA'))
    run.garden.draw(hub, save.best, dt)
  } else if (run) {
    if (!paused) run.update(dt)
    run.draw(paused ? 0 : dt)
    if (scene() === 'run') {
      const { sim } = run
      $('hud-score').textContent = Math.floor(sim.score).toLocaleString()
      $('hud-len').textContent = `${sim.lengthCm()} cm`
      $('hud-mult').textContent = `×${+sim.multiplier.toFixed(1)} points`
      $('hud-bones').textContent = String(sim.bones)
    }
  }
  requestAnimationFrame(frame)
}

refresh()
requestAnimationFrame(frame)
prepare(longDogRun.id, setup())
keepOffline()
void catchUp()
addEventListener('online', () => void catchUp())
// Text painted on 3D signs can't trigger a font load by itself.
void document.fonts.load('20px "Bagel Fat One"').finally(() => loadRun().catch(() => {}))

if (import.meta.env.DEV) Object.assign(window, { dev: { save, hub, startRun, startGame, get run() { return run } } })
