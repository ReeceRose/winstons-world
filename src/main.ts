import '@fontsource/bagel-fat-one/latin.css'
import '@fontsource-variable/figtree/wght.css'
import './style.css'
import { sfx, unlockAudio } from './audio'
import { Hub, type Place } from './hub'
import type { LongDogRun, Result } from './long-dog-run'
import { ITEMS, persist, save, type Item } from './save'
import { drawWinston } from './winston'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const canvas = $<HTMLCanvasElement>('game')
const ctx = canvas.getContext('2d')!
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const touch = matchMedia('(pointer: coarse)').matches

let W = 960, H = 540, gy = 400, scale = 1
function resize() {
  const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2)
  // Phones held upright see less of the garden, so Winston stays a good size.
  W = Math.max(500, (560 * w) / h)
  scale = w / W
  H = h / scale
  gy = H * (H > W ? 0.66 : 0.74)
  canvas.width = w * dpr
  canvas.height = h * dpr
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0)
}
let run: LongDogRun | undefined
addEventListener('resize', () => { resize(); run?.resize() })
resize()

// The 3D engine is most of the download, so the garden loads without it.
const loadRun = () => import('./long-dog-run')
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
  else if (p.id === 'wardrobe') openWardrobe()
}

function refresh() {
  $('treats').textContent = String(save.treats)
  $('mute').setAttribute('aria-pressed', String(save.muted))
  $('mute').textContent = save.muted ? 'Sound off' : 'Sound on'
}

let starting = false
async function startRun() {
  if (starting) return
  starting = true
  $('prompt-go').textContent = $('start-play').textContent = 'Loading…'
  try {
    const { LongDogRun } = await loadRun()
    for (const d of document.querySelectorAll('dialog')) d.close()
    held.clear()
    paused = false
    run?.dispose()
    show('toast', false)
    run = new LongDogRun({ canvas: $<HTMLCanvasElement>('gl'), touch, calm, onOver: showResult, say })
    document.body.dataset.scene = 'run'
    sfx.bark()
    ;(document.activeElement as HTMLElement | null)?.blur()
  } catch (e) {
    console.error(e)
    goHome()
    $('prompt-blurb').textContent = 'The game didn’t load. Check your connection, or try a browser with WebGL.'
  } finally {
    starting = false
    $('prompt-go').textContent = hub.near?.action ?? ''
    $('start-play').textContent = 'Play Long Dog Run'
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

function goHome() {
  for (const d of document.querySelectorAll('dialog')) d.close()
  run?.dispose()
  run = undefined
  paused = false
  held.clear()
  document.body.dataset.scene = 'hub'
  refresh()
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
  $<HTMLDialogElement>('over').showModal()
}

function setPaused(on: boolean) {
  if (!run || run.sim.over || paused === on) return
  paused = on
  held.clear()
  const d = $<HTMLDialogElement>('pause')
  if (on) d.showModal()
  else d.close()
}

function openWardrobe() {
  renderWardrobe()
  $<HTMLDialogElement>('wardrobe').showModal()
}

function renderWardrobe() {
  $('wardrobe-treats').textContent = `${save.treats} treats to spend`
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
$('start-play').onclick = () => void startRun()
$('start-garden').onclick = goHome
$('home-logo').onclick = () => { document.body.dataset.scene = 'start' }
$('again').onclick = () => void startRun()
$('share').onclick = share
$('resume').onclick = () => setPaused(false)
$('pause-btn').onclick = () => setPaused(true)
$('wardrobe-close').onclick = () => $<HTMLDialogElement>('wardrobe').close()
for (const b of document.querySelectorAll<HTMLElement>('.home')) b.onclick = goHome
$('mute').onclick = () => { save.muted = !save.muted; persist(); refresh(); sfx.bark() }
$('pause').addEventListener('cancel', (e) => { e.preventDefault(); setPaused(false) })
$('over').addEventListener('cancel', (e) => { e.preventDefault(); goHome() })

const JUMP_KEYS = ['Space', 'ArrowUp', 'KeyW']
const LOW_KEYS = ['ArrowDown', 'KeyS']
// iOS only accepts the end of a touch as permission to play sound.
for (const ev of ['pointerdown', 'pointerup', 'touchend']) addEventListener(ev, unlockAudio)
addEventListener('keydown', (e) => {
  unlockAudio()
  if (document.querySelector('dialog[open]')) return
  if (e.target instanceof HTMLButtonElement && (e.code === 'Space' || e.code === 'Enter')) return
  if ([...JUMP_KEYS, ...LOW_KEYS].includes(e.code)) e.preventDefault()
  if (e.repeat) return
  held.add(e.code)
  if (run) {
    if (JUMP_KEYS.includes(e.code)) run.sim.jump()
    if (LOW_KEYS.includes(e.code)) run.sim.dive()
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') run.sim.move(-1)
    if (e.code === 'ArrowRight' || e.code === 'KeyD') run.sim.move(1)
    if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); setPaused(true) }
  } else if (document.body.dataset.scene === 'start') {
    if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); void startRun() }
  } else if ([...JUMP_KEYS, 'Enter'].includes(e.code) && hub.near?.action) {
    e.preventDefault()
    enter(hub.near)
  }
})
addEventListener('keyup', (e) => held.delete(e.code))
canvas.addEventListener('pointerdown', (e) => { if (document.body.dataset.scene === 'hub') hub.tap(e.clientX / scale) })

// Swipes fire as soon as the finger has moved far enough, not when it lifts.
const gl = $('gl')
let swipe: { id: number; x: number; y: number } | undefined
gl.addEventListener('pointerdown', (e) => {
  gl.setPointerCapture(e.pointerId)
  swipe = { id: e.pointerId, x: e.clientX, y: e.clientY }
})
gl.addEventListener('pointermove', (e) => {
  if (!swipe || !run || paused || e.pointerId !== swipe.id) return
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return
  if (Math.abs(dx) > Math.abs(dy)) run.sim.move(dx > 0 ? 1 : -1)
  else if (dy < 0) run.sim.jump()
  else run.sim.dive()
  // Measure the next move from here, so moves chain without lifting the finger.
  swipe = { id: e.pointerId, x: e.clientX, y: e.clientY }
})
for (const ev of ['pointerup', 'pointercancel'] as const) gl.addEventListener(ev, () => { swipe = undefined })
addEventListener('contextmenu', (e) => { if (touch) e.preventDefault() })
addEventListener('blur', () => { held.clear(); setPaused(true) })
document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true) })

function drawMirror(t: number) {
  const m = $<HTMLCanvasElement>('mirror'), c = m.getContext('2d')!
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, m.width, m.height)
  drawWinston(c, { x: 390, ground: 306, len: 118, phase: 0, run: 0, t, worn: save.worn, scale: 2.25, happy: true })
}

let prev = performance.now()
function frame(now: number) {
  const dt = Math.min(0.033, Math.max(0, (now - prev) / 1000))
  prev = now
  if (run) {
    if (!paused) run.update(dt)
    run.draw(paused ? 0 : dt)
    $('hud-score').textContent = Math.floor(run.sim.score).toLocaleString()
    $('hud-len').textContent = `${run.sim.lengthCm()} cm`
    $('hud-bones').textContent = String(run.sim.bones)
  } else {
    const down = (...k: string[]) => (k.some((c) => held.has(c)) ? 1 : 0)
    const open = !!document.querySelector('dialog[open]') || document.body.dataset.scene === 'start'
    hub.update(dt, open ? 0 : down('ArrowRight', 'KeyD') - down('ArrowLeft', 'KeyA'))
    hub.draw(ctx, W, H, gy, document.body.dataset.scene === 'start')
    if ($<HTMLDialogElement>('wardrobe').open) drawMirror(now / 1000)
  }
  requestAnimationFrame(frame)
}

refresh()
// Canvas text can't trigger a font load by itself.
void document.fonts.load('20px "Bagel Fat One"').finally(() => requestAnimationFrame(frame))
setTimeout(() => void loadRun().catch(() => {}), 1200)

if (import.meta.env.DEV) Object.assign(window, { dev: { save, hub, startRun, get run() { return run } } })
