import { music, pluck, sfx } from '../audio'
import { reward } from '../reward'
import { earn, persist, save } from '../save'
import { PAY } from './pay'
import type { Entry, Ticket } from '../leaderboard/client'
import { prepare, syncTreats, take } from '../leaderboard/client'
import { played } from '../leaderboard/plays'
import { Recording, STEP } from '../leaderboard/replay'
import { leaveRun, showRank } from '../leaderboard/screens'
import { CUP } from './ball'
import type { GameId } from './list'
import { GardenRun, inputs, RANKED, startLevel, type Input } from './ranked'
import type { GameEvent, Rules, SheetBox, Touch } from './rules'
import { createStage } from './three'
import type { Stage } from './three/stage'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
/** A drag is noted at most this often, in steps. More makes recordings long without feeling any smoother. */
const DRAG_EVERY = 6
/** Tennis is all about when the finger moves, so it is noted sooner. */
const QUICK = 2
const KEYS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] }

export interface ArcadeOptions { canvas: HTMLCanvasElement; calm: boolean; say: (text: string, hint?: boolean) => void; home: () => void; garden: () => void }

/** Runs any garden game: joins its rules to its scene, input, sound, score bar and dialogs. */
export class Arcade {
  id: GameId = 'ball'
  rules?: Rules
  private stage?: Stage<Rules>
  private spare = 0
  private paused = false
  private held = new Set<string>()
  private pointer?: number
  private level = 0
  private ticket?: Ticket
  private recording?: Recording<GardenRun>
  /** The latest drag, not yet passed on. */
  private moved?: Input
  private lastTouch = ''
  private sinceDrag = 0
  private axis = '0,0'
  private sheet?: SheetBox[]

  constructor(private o: ArcadeOptions) {
    const { canvas } = o
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.playing || this.pointer !== undefined) return
      this.pointer = e.pointerId
      const p = this.touch(e)
      this.moved = undefined
      this.lastTouch = String(inputs.touch(this.id, 'drag', p).slice(1))
      this.play(inputs.touch(this.id, 'press', p))
    })
    canvas.addEventListener('pointermove', (e) => { if (e.pointerId === this.pointer) if (this.stage) this.moved = inputs.touch(this.id, 'drag', this.touch(e)) })
    canvas.addEventListener('pointerup', (e) => { if (e.pointerId === this.pointer) { this.pointer = undefined; this.moved = undefined; if (this.stage) this.play(inputs.touch(this.id, 'release', this.touch(e))) } })
    canvas.addEventListener('pointercancel', (e) => { if (e.pointerId === this.pointer) this.letGo() })
    addEventListener('keydown', (e) => this.key(e, true))
    addEventListener('keyup', (e) => this.key(e, false))
    addEventListener('resize', () => this.stage?.resize())
    addEventListener('blur', () => this.pause(true))
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(true) })
    $('g-pause-btn').onclick = () => this.pause(true)
    $('g-resume').onclick = () => this.pause(false)
    $('g-restart').onclick = $('g-again').onclick = () => void this.again(this.level)
    $('g-next').onclick = () => void this.again(this.level + 1)
    const boost = $('g-boost')
    boost.onpointerdown = (e) => { boost.setPointerCapture(e.pointerId); if (this.playing) this.play(inputs.act(true)) }
    boost.onpointerup = boost.onpointercancel = () => { if (this.playing) this.play(inputs.act(false)) }
    $('g-paused').addEventListener('cancel', (e) => { e.preventDefault(); this.pause(false) })
    $('g-over').addEventListener('cancel', (e) => { e.preventDefault(); o.garden() })
    for (const b of document.querySelectorAll<HTMLElement>('.g-garden')) b.onclick = o.garden
    for (const b of document.querySelectorAll<HTMLElement>('.g-home')) b.onclick = o.home
  }

  private get playing() { return !!this.rules && !this.paused && !this.rules.finished }

  /** Only these runs go on the leaderboard: for Big Ball, the cup, and for games with turns, a game alone. */
  static ranked(id: GameId, level = startLevel(id)) { return level === startLevel(id) }

  static ticket(id: GameId, level?: number, wait = 0) {
    return Arcade.ranked(id, level) ? take(RANKED[id].id, 0, wait) : Promise.resolve(undefined)
  }

  private async again(level: number) {
    // Never waits: a seed is fetched as each game ends.
    this.start(this.id, level, await Arcade.ticket(this.id, level))
  }
  private play(i: Input) { this.recording?.input(...i) }

  /** With a ticket the run can be ranked. Without one it plays just the same. */
  start(id: GameId, level = startLevel(id), ticket?: Ticket) {
    this.stop()
    this.id = id
    const waiting: GameEvent[] = []
    let ready = false
    const run = new GardenRun(id, ticket?.seed ?? Math.floor(Math.random() * 2 ** 31), level, (e) => { if (ready) this.on(e); else waiting.push(e) })
    const rules: Rules = run.rules
    this.rules = rules
    this.recording = new Recording(RANKED[id], run)
    this.ticket = ticket
    this.level = level
    document.body.dataset.game = id
    played(RANKED[id].id)
    if (Arcade.ranked(id, level)) prepare(RANKED[id].id, 0)
    this.stage = createStage(id, { canvas: this.o.canvas, worn: save.worn, calm: this.o.calm, rules })
    this.stage.resize()
    ready = true
    waiting.forEach((e) => this.on(e))
    // Paddling Pool Splash makes its own music.
    if (id !== 'pool') music.start()
    if (import.meta.env.DEV) Object.assign(window, { game: this })
  }

  stop() {
    this.leave()
    music.stop()
    $<HTMLDialogElement>('g-paused').close(); $<HTMLDialogElement>('g-over').close()
    this.stage?.dispose()
    this.rules = this.stage = this.recording = this.ticket = this.moved = undefined
    this.lastTouch = ''
    this.axis = '0,0'
    this.spare = 0
    this.paused = false
    this.pointer = undefined
    this.held.clear()
  }

  frame(dt: number) {
    const { rules, stage } = this
    if (!rules || !stage) return
    if (!this.paused) for (this.spare += dt; this.spare >= STEP; this.spare -= STEP) {
      if (++this.sinceDrag >= (this.id === 'tennis' ? QUICK : DRAG_EVERY) && this.moved) {
        const at = String(this.moved.slice(1))
        if (at !== this.lastTouch) { this.play(this.moved); this.lastTouch = at; this.sinceDrag = 0 }
        this.moved = undefined
      }
      this.recording!.step()
    }
    stage.draw(this.paused ? 0 : dt)
    if (rules.sheet !== this.sheet) this.showSheet(rules.sheet)
    rules.hud().forEach(([value, label], i) => {
      const box = $('g-hud').children[i], [b, s] = [box.children[0], box.children[1]]
      if (b.textContent !== value) b.textContent = value
      if (s.textContent !== label) s.textContent = label
    })
  }

  /** The score card, for games that have one. */
  private showSheet(sheet?: SheetBox[]) {
    this.sheet = sheet
    $('g-sheet').hidden = !sheet
    $('g-sheet').replaceChildren(...(sheet ?? []).map(({ top, low, now }) => {
      const li = document.createElement('li')
      li.className = now ? 'now' : ''
      li.append(Object.assign(document.createElement('span'), { textContent: top }), Object.assign(document.createElement('b'), { textContent: low }))
      return li
    }))
  }

  private touch(e: PointerEvent): Touch {
    const p = this.stage!.pick((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2)
    return p
  }

  private letGo() { this.pointer = undefined; this.moved = undefined; this.play(inputs.letGo()) }

  private key(e: KeyboardEvent, down: boolean) {
    if (!this.rules || (down && document.querySelector('dialog[open]'))) return
    if (down && e.target instanceof HTMLButtonElement && (e.code === 'Space' || e.code === 'Enter')) return
    if (KEYS[e.code]) {
      if (down) { e.preventDefault(); this.held.add(e.code) } else this.held.delete(e.code)
      const sum = (i: 0 | 1) => Math.sign([...this.held].reduce((n, k) => n + KEYS[k][i], 0))
      this.point(sum(0), sum(1))
    } else if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) { if (down) e.preventDefault(); if (this.playing) this.play(inputs.act(down)) }
    else if (down && (e.code === 'Escape' || e.code === 'KeyP')) { e.preventDefault(); this.pause(true) }
  }

  private point(x: number, z: number) {
    if (this.axis === `${x},${z}`) return
    this.axis = `${x},${z}`
    this.play(inputs.axis(x, z))
  }

  private pause(on: boolean) {
    if (!this.rules || this.rules.over || this.paused === on) return
    this.paused = on
    this.held.clear()
    this.point(0, 0)
    if (on) { this.letGo(); this.play(inputs.act(false)); music.stop(); $<HTMLDialogElement>('g-paused').showModal() }
    else { if (this.id !== 'pool') music.start(); $<HTMLDialogElement>('g-paused').close() }
  }

  private on(e: GameEvent) {
    switch (e.type) {
      case 'sound': sfx[e.name](); break
      case 'say': this.o.say(e.text, e.hint); break
      case 'burst': this.stage?.burst(e.x, e.y, e.z, e.color, e.n); break
      case 'note': pluck(e.semitone, e.lead); break
      case 'buzz': if (!this.o.calm) navigator.vibrate?.(35); break
      case 'found': if (!save.finds.includes(e.id)) { save.finds.push(e.id); persist() } break
      case 'finished': this.finish(); break
    }
  }

  /** The game so far, for the leaderboard. Nothing if it isn't a ranked one, or started without a seed. */
  entry(): Entry | undefined {
    const { ticket, recording, rules } = this, score = Math.floor(rules?.score ?? 0)
    if (!ticket || !recording || !Arcade.ranked(this.id, this.level) || !(score || rules!.over)) return
    return { ...ticket, inputs: recording.inputs, score, left: recording.left }
  }

  /** Counts a game that is stopped before its game over screen. */
  private leave() {
    const { rules } = this
    if (!rules || rules.finished) return
    const entry = this.entry()
    // A practice level or a game taking turns means nothing until it is over.
    if (rules.over || Arcade.ranked(this.id, this.level)) this.bank()
    leaveRun(entry)
  }

  /** Adds this game to the player's bests and treats. */
  private bank() {
    const r = this.rules!, score = Math.floor(r.score), before = save.bests[this.id] ?? 0
    // Treats are for games played to the end.
    if (r.over) earn(r.treats * PAY[this.id])
    // Taking turns, the best score may be someone else's.
    const shared = this.id !== 'ball' && !Arcade.ranked(this.id, this.level)
    const cup = this.id === 'ball' && this.level === CUP, ranked = Arcade.ranked(this.id, this.level)
    if (this.id === 'ball' && !cup) {
      save.stars[this.level] = Math.max(save.stars[this.level] ?? 0, score)
      save.bests.ball = save.stars.reduce((n, s) => n + (s ?? 0), 0)
    } else if (!shared) save.bests[cup ? 'cup' : this.id] = Math.max(cup ? save.bests.cup ?? 0 : before, score)
    persist()
    void syncTreats()
    return { score, before, shared, cup, ranked }
  }

  private finish() {
    const r = this.rules!, end = r.ending(), entry = this.entry(), { score, before, shared, cup, ranked } = this.bank()
    music.stop()
    const best = save.bests[cup ? 'cup' : this.id], fresh = this.id !== 'ball' && !shared && score > before && before > 0
    $('g-title').textContent = fresh ? 'New best!' : end.title
    $('g-big').textContent = end.big
    $('g-detail').textContent = end.detail
    $('g-best').textContent = [this.id === 'ball' && !cup ? `${best} stars so far.` : best && !shared ? `Best: ${best.toLocaleString()}.` : ''].join('')
    reward($('g-treats'), r.treats * PAY[this.id], this.o.calm)
    $('g-rank').hidden = !ranked
    if (ranked) {
      const game = RANKED[this.id].id
      prepare(game, 0)
      showRank($('g-rank'), game, entry)
    }
    const next = $('g-next'), again = $('g-again')
    next.hidden = !end.next
    next.textContent = end.next ?? ''
    again.classList.toggle('primary', !end.next)
    $<HTMLDialogElement>('g-over').showModal()
    ;(end.next ? next : again).focus()
  }
}

