import '@fontsource/bagel-fat-one/latin.css'
import '@fontsource-variable/figtree/wght.css'
import './style.css'
import { music, sfx, unlockAudio } from './audio'
import { Chatter, type Remark } from './chatter'
import type { GameId } from './games/list'
import type { Arcade } from './games/play'
import { Hub, PLACES, type Place } from './hub'
import { CUP } from './games/ball'
import { catchUp, note, prepare, syncTreats, take } from './leaderboard/client'
import { played, syncPlays } from './leaderboard/plays'
import { leaveRun, openBoards, showRank } from './leaderboard/screens'
import type { LongDogRun, Result } from './long-dog-run'
import { longDogRun } from './long-dog-run/ranked'
import { download, loader, LoadError, measurable, slow, trouble } from './loader'
import { keepOffline, saved } from './offline'
import { openPicker } from './picker'
import { reward } from './reward'
import { count, ITEMS, persist, save, type Item } from './save'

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
  if (loading) return loading
  $('arriving').replaceChildren(loader('Winston is on his way…', measurable))
  loading = fetchRun()
  loading.then(keepOffline, (e) => {
    console.error(e)
    loading = undefined
    $('arriving').replaceChildren(sorry(e, () => void loadRun().catch(() => {})))
  })
  return loading
}

async function fetchRun() {
  // Text painted on 3D signs can't trigger a font load by itself. Without the font, plain letters will do.
  const font = document.fonts.load('20px "Bagel Fat One"').catch(() => {})
  await download()
  await Promise.race([font, new Promise((done) => setTimeout(done, 3000))])
  const [{ LongDogRun }] = await Promise.all([import('./long-dog-run'), import('./games/play')]).catch((e) => { throw new LoadError(String(e), true) })
  run = new LongDogRun({ canvas: $<HTMLCanvasElement>('gl'), touch, calm, onOver: showResult, onLeave: leaveRun, say })
  document.body.classList.add('ready')
  return run
}

/** Only a failed download is worth blaming on the connection. */
function sorry(e: unknown, again: () => void) {
  if (!(e instanceof LoadError)) return trouble('Winston can’t be drawn here. Try another browser.', again)
  return trouble('That didn’t load. Check your connection.', e.reload ? () => location.reload() : again)
}

/** Counts attempts to go somewhere, so one that was cancelled does nothing when it finishes loading. */
let trip = 0
/** Opens a game or the garden, behind the loading screen if anything is still on its way. `again` starts over after a failure. */
async function go<T>(title: string, again: () => void, ticket: () => Promise<T>, begin: (game: LongDogRun, ticket: T) => void) {
  const mine = ++trip, d = $<HTMLDialogElement>('loading')
  $('loading-title').textContent = title
  $('loading-wait').replaceChildren(loader('Loading…', measurable && !run))
  const late = setTimeout(() => { if (mine === trip && !d.open) d.showModal() }, 250)
  try {
    const game = await loadRun(), t = await ticket()
    if (mine !== trip) return
    closeAll()
    show('toast', false)
    begin(game, t)
  } catch (e) {
    if (mine !== trip) return
    console.error(e)
    if (scene() !== 'start') goHome()
    $('loading-wait').replaceChildren(sorry(e, again))
    if (!d.open) d.showModal()
  } finally {
    clearTimeout(late)
  }
}
const cancelTrip = () => { trip++; $<HTMLDialogElement>('loading').close() }

let paused = false
const held = new Set<string>()

const hub = new Hub(showPrompt)
const chatter = new Chatter(showBalloon)

/** Winston's comic book balloon. */
function showBalloon(r?: Remark) {
  const el = $('balloon')
  el.hidden = true
  if (!r) return
  el.dataset.kind = r.kind
  el.firstElementChild!.textContent = r.text
  void el.offsetWidth // restart the pop animation
  el.hidden = false
  if (r.kind === 'bark') sfx.bark()
}

/** On the start screen and in the garden. Quiet while a dialog is open. */
function chat(dt: number, near?: Place) {
  if (!document.querySelector('dialog[open]')) chatter.update(dt, near?.id)
  placeBalloon()
}

/** Keeps the balloon by his head and on the screen, with its tail pointing at him. */
function placeBalloon() {
  const el = $('balloon')
  if (el.hidden || !run) return
  const { x, y } = (scene() === 'hub' ? run.garden : run).head(), w = el.offsetWidth, h = el.offsetHeight
  const left = Math.max(12, Math.min(innerWidth - w - 12, x - w / 2)), top = Math.max(12, y - h - 26)
  el.style.transform = `translate(${left}px, ${top}px)`
  el.style.setProperty('--tail', `${Math.max(34, Math.min(w - 34, x - left))}px`)
}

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
  else if (p.id === 'bowl' || p.id === 'tennis') $<HTMLDialogElement>(`g-${p.id}`).showModal()
  else if (p.id !== 'shelf') void startGame(p.id)
}

/** The garden games. */
let arcade: Arcade | undefined
async function startGame(id: GameId, level?: number) {
  await go(PLACES.find((p) => p.id === id)!.name, () => void startGame(id, level), async () => {
    // Already here: it arrives with the 3D engine.
    const { Arcade } = await import('./games/play')
    return { Arcade, ticket: await Arcade.ticket(id, level, 1000) }
  }, (_, { Arcade, ticket }) => {
    arcade ??= new Arcade({ canvas: $<HTMLCanvasElement>('gl'), calm, say, home: goHome, garden: () => void goGarden() })
    document.body.dataset.scene = 'game'
    arcade.start(id, level, ticket)
    sfx.bark()
    ;(document.activeElement as HTMLElement | null)?.blur()
  })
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

/** Every game on one screen, for anyone in a hurry. */
function openGames() {
  show('g-offline', saved)
  openPicker(enter, calm || slow(), loadRun())
}

function refresh() {
  $('treats').textContent = save.treats.toLocaleString()
  $('menu-treats').textContent = `${save.treats.toLocaleString()} treats`
  $('mute').setAttribute('aria-pressed', String(save.muted))
  $('mute').textContent = save.muted ? 'Sound off' : 'Sound on'
}

/** The first run includes a short lesson, which changes the course. */
const setup = () => (save.best === 0 ? 1 : 0)

/** `wait` gives the leaderboard a moment, in ms, to send a seed. Run again never waits. */
async function startRun(wait = 1000) {
  await go('Long Dog Run', () => void startRun(), () => take(longDogRun.id, setup(), wait), (game, ticket) => {
    game.resize()
    game.start(ticket)
    played(longDogRun.id)
    // Ready for the next run, which won't have the lesson.
    prepare(longDogRun.id, 0)
    document.body.dataset.scene = 'run'
    sfx.bark()
    ;(document.activeElement as HTMLElement | null)?.blur()
  })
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
  letGo()
}

function goHome() {
  trip++
  closeAll()
  arcade?.stop()
  show('toast', false)
  run?.goHome()
  run?.resize()
  chatter.reset()
  document.body.dataset.scene = 'start'
  refresh()
}

async function goGarden() {
  await go('The garden', () => void goGarden(), async () => {}, ({ garden }) => {
    arcade?.stop()
    garden.shelve(save.finds)
    garden.open()
    chatter.reset()
    document.body.dataset.scene = 'hub'
    refresh()
    if (!hub.near) {
      showPrompt({ id: 'shelf', x: 0, name: 'The garden', blurb: touch ? 'Hold a side of the screen to walk that way.' : 'Walk with the arrow keys, or hold the mouse.' })
    }
  })
}

let last: Result | undefined
function showResult(r: Result) {
  last = r
  show('toast', false)
  $('over-title').textContent = r.newBest ? 'New best!' : 'Who put that there?'
  $('over-score').textContent = r.score.toLocaleString()
  $('over-detail').textContent = `${r.metres} m run. ${r.longest} cm at his longest.`
  $('over-best').textContent = `Best score: ${save.best.toLocaleString()}`
  $('share').textContent = 'Share score'
  reward($('over-treats'), r.bones, calm)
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
  $('wardrobe-treats').textContent = `${save.treats.toLocaleString()} treats`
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
    state.textContent = on ? 'Wearing' : owned ? 'Put on' : `${item.price.toLocaleString()} treats`
    b.append(name, state)
    b.onclick = () => choose(item)
    return b
  }))
}

function choose(item: Item) {
  if (!save.owned.includes(item.id)) {
    save.owned.push(item.id)
    count()
    save.worn[item.slot] = item.id
    sfx.zoom()
  } else {
    save.worn[item.slot] = save.worn[item.slot] === item.id ? undefined : item.id
    sfx.treat()
  }
  persist()
  void syncTreats()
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
$('loading-cancel').onclick = cancelTrip
$('loading').addEventListener('cancel', cancelTrip)
/** Games that can be played alone or by taking turns. */
for (const id of ['bowl', 'tennis'] as const) {
  for (const b of document.querySelectorAll<HTMLElement>(`#g-${id} [data-players]`)) b.onclick = () => void startGame(id, Number(b.dataset.players))
  $(`g-${id}-close`).onclick = () => $<HTMLDialogElement>(`g-${id}`).close()
}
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
/** In the garden, a tap walks to a spot and holding keeps him walking. */
let finger: { id: number; x: number; y: number; at: number } | undefined
const holding = () => !!finger && performance.now() - finger.at > 250
function letGo() {
  finger = undefined
  hub.stop()
}
gl.addEventListener('pointermove', (e) => { if (finger?.id === e.pointerId) { finger.x = e.clientX; finger.y = e.clientY } })
for (const ev of ['pointerup', 'pointercancel'] as const) gl.addEventListener(ev, (e) => {
  if (finger?.id !== e.pointerId) return
  if (holding()) letGo()
  else finger = undefined
})
let swipe: { id: number; x: number; y: number } | undefined
gl.addEventListener('pointerdown', (e) => {
  gl.setPointerCapture(e.pointerId)
  if (scene() === 'hub') {
    if (!run) return
    finger = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now() }
    hub.walkTo(run.garden.pick(e.clientX, e.clientY))
    return
  }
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
/** A phone may close a hidden page without warning, so its run is noted first and sent on the next visit. */
function noteRun() {
  const entry = scene() === 'run' ? run?.entry() : scene() === 'game' ? arcade?.entry() : undefined
  if (entry) note(entry)
}
document.addEventListener('visibilitychange', () => { if (document.hidden) noteRun() })
addEventListener('pagehide', noteRun)

let prev = performance.now()
function frame(now: number) {
  const dt = Math.min(0.033, Math.max(0, (now - prev) / 1000))
  prev = now
  if (scene() === 'game') arcade?.frame(dt)
  else if (scene() === 'hub' && run) {
    const down = (...k: string[]) => (k.some((c) => held.has(c)) ? 1 : 0)
    if (finger && holding()) hub.follow(run.garden.pick(finger.x, finger.y))
    hub.update(dt, down('ArrowRight', 'KeyD') - down('ArrowLeft', 'KeyA'))
    run.garden.draw(hub, save.best, dt)
    chat(dt, hub.near)
  } else if (run) {
    if (!paused) run.update(dt)
    run.draw(paused ? 0 : dt)
    if (scene() === 'start') chat(dt)
    if (scene() === 'run') {
      const { sim } = run
      $('hud-score').textContent = Math.floor(sim.score).toLocaleString()
      $('hud-len').textContent = `${sim.lengthCm()} cm`
      $('hud-len').classList.toggle('risky', sim.risky)
      $('hud-mult').textContent = `×${+sim.multiplier.toFixed(1)} points`
      $('hud-bones').textContent = String(sim.bones)
    }
  }
  requestAnimationFrame(frame)
}

refresh()
requestAnimationFrame(frame)
void loadRun().catch(() => {})
prepare(longDogRun.id, setup())
void catchUp()
void syncPlays()
void syncTreats()
// From the end of a game, when there are enough treats for something.
addEventListener('wardrobe', () => { goHome(); openWardrobe() })
// Treats or outfits arrived from another device, or someone else is playing.
addEventListener('treats', () => {
  refresh()
  if (!$('wardrobe').hidden) renderWardrobe()
  if (scene() === 'start') run?.dress()
})
document.addEventListener('visibilitychange', () => { if (!document.hidden) void syncTreats() })
addEventListener('online', () => { void catchUp(); void syncPlays(); void syncTreats(); if (!run) loadRun().catch(() => {}) })

// The menu shows before this script arrives, so it may have been tapped already.
const page = window as { early?: string | null }
const early = page.early
page.early = null
if (early) { $(early).classList.remove('waiting'); $(early).click() }

if (import.meta.env.DEV) Object.assign(window, { dev: { save, hub, chatter, showBalloon, startRun, startGame, get run() { return run } } })
