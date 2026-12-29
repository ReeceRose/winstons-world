import { music, sfx } from '../audio'
import { earn, persist, save } from '../save'
import { Recording, STEP } from '../leaderboard/replay'
import { DogRun, longDogRun, MOVES, type Move } from './ranked'
import { Sim, type SimEvent } from './sim'
// The two lines to change to use a different renderer.
import { ThreeGarden } from './three/garden'
import { createView } from './three/view'
import type { GardenView } from '../hub'
import type { Entry, Ticket } from '../leaderboard/client'
import { syncTreats } from '../leaderboard/client'
import type { RunView } from './view'

export interface Result { score: number; metres: number; longest: number; bones: number; newBest: boolean
  /** For the leaderboard. Missing if the run started without a seed from the server. */
  entry?: Entry
}
export interface Options {
  canvas: HTMLCanvasElement
  touch: boolean
  calm: boolean
  onOver: (r: Result) => void
  /** The player left before the end. The entry is missing if there is nothing to rank. */
  onLeave: (entry?: Entry) => void
  say: (text: string, hint?: boolean) => void
}

const LESSONS = {
  lane: ['Swipe left or right to change lane', '← → to change lane'],
  jump: ['Swipe up to jump', '↑ or space to jump'],
  duck: ['Swipe down to duck', '↓ to duck'],
  sausage: ['Sausages make you longer', 'Sausages make you longer'],
  stream: ['Longer than the stream? Walk across!', 'Longer than the stream? Walk across!'],
}

/** What each street brings, from the second on. After these he just gets faster. */
const STREETS = ['Wrong-way vans!', 'Double hurdles!', 'Van zigzag!', 'Runaway balls!', 'Rush hour!']

const MOVING = ['d', 'x', 'h', 'len', 'phase', 'low', 'side', 't', 'shake', 'ending'] as const
type Moving = Record<(typeof MOVING)[number], number>
const moving = (s: Sim) => Object.fromEntries(MOVING.map((k) => [k, s[k]])) as Moving

/**
 * What to draw when a frame lands between two steps. Everything that isn't
 * blended is read straight from the rules, which are never changed.
 */
function between(a: Moving, sim: Sim, k: number): Sim {
  const s: Sim = Object.create(sim)
  for (const f of MOVING) s[f] = a[f] + (sim[f] - a[f]) * k
  s.at = (behind) => sim.at(behind + sim.d - s.d)
  return s
}

/**
 * Joins the rules to the renderer, sound, saved progress and on-screen text.
 * One of these lives for the whole visit: it starts at home, then each run gets fresh rules.
 */
export class LongDogRun {
  sim = new Sim()
  home = true
  private view: RunView
  private recording?: Recording<DogRun>
  private ticket?: Ticket
  /** From the start of a run until its score has been counted. */
  private playing = false
  /** Time not yet played by the rules, always less than one step. */
  private spare = 0
  private before?: Moving
  private yard?: GardenView

  constructor(private o: Options) {
    this.view = createView({ canvas: o.canvas, worn: save.worn, calm: o.calm })
  }

  /** Built the first time he goes there. */
  get garden() { return (this.yard ??= new ThreeGarden(this.o.canvas, save.worn)) }

  /** With a ticket the run can be ranked. Without one it plays just the same. */
  start(ticket?: Ticket) {
    this.leave()
    music.start()
    this.home = false
    this.ticket = ticket
    this.recording = new Recording(longDogRun, new DogRun(ticket?.seed ?? Math.floor(Math.random() * 2 ** 31), {
      emit: (e) => this.on(e), lesson: ticket ? ticket.setup === 1 : save.best === 0, endDelay: this.o.calm ? 0.5 : 1.7,
    }))
    this.sim = this.recording.play.sim
    this.playing = true
    this.spare = 0
    this.before = undefined
  }
  goHome() {
    this.leave()
    music.stop()
    this.home = true
    this.recording = this.before = undefined
    this.sim = new Sim()
  }
  dress() { this.view.dress(save.worn); this.yard?.dress(save.worn) }

  press(move: Move) { this.recording?.input(MOVES.indexOf(move)) }

  update(dt: number) {
    if (!this.recording) return
    for (this.spare += dt; this.spare >= STEP; this.spare -= STEP) {
      this.before = moving(this.sim)
      this.recording.step()
    }
  }
  draw(dt: number) { this.view.draw(this.before ? between(this.before, this.sim, this.spare / STEP) : this.sim, dt, this.home) }
  head() { return this.view.head() }
  resize() { this.view.resize(); this.yard?.resize() }
  dispose() { this.view.dispose() }

  private on(e: SimEvent) {
    const { say, touch, calm } = this.o
    this.view.react(e, this.sim)
    switch (e.type) {
      case 'jump': sfx.jump(); break
      case 'bone': sfx.treat(); break
      case 'sausage': sfx.munch(); say(e.max ? 'Max dog! +50' : 'Longer!'); break
      case 'zoomies': sfx.zoom(); sfx.bark(); say('ZOOMIES!'); break
      case 'bandana': sfx.zoom(); say('Bandana on! One free bonk'); break
      case 'saved': sfx.bark(); say('Saved by the bandana!'); break
      case 'crash': case 'bonk': sfx.bump(); break
      case 'splash': sfx.splash(); break
      case 'lost':
        sfx.bark(); say(`−${e.sausages} sausage${e.sausages > 1 ? 's' : ''}`)
        if (!calm) navigator.vibrate?.(e.sausages === 1 ? 25 : 70)
        break
      case 'over': music.stop(); sfx.over(); if (!calm) navigator.vibrate?.(70); break
      case 'street': sfx.zoom(); say(`Street ${e.street}! ${STREETS[e.street - 2] ?? 'Faster!'}`); break
      case 'lesson': say(LESSONS[e.about][touch ? 0 : 1], true); break
      case 'finished': this.finish(); break
    }
  }

  /** The run so far, for the leaderboard. Nothing if it started without a seed, or he is still learning. */
  entry(): Entry | undefined {
    const { ticket, recording, sim } = this, score = Math.floor(sim.score)
    if (!ticket || !recording || !this.playing || !score || (sim.learning && !sim.over)) return
    return { ...ticket, inputs: recording.inputs, score, left: recording.left }
  }

  private bank() {
    const s = this.sim, score = Math.floor(s.score), longest = s.lengthCm(s.longest)
    save.best = Math.max(save.best, score)
    save.longest = Math.max(save.longest, longest)
    // Treats are for runs played to the end.
    if (s.over) earn(s.bones)
    persist()
    void syncTreats()
    return { score, longest }
  }

  /** Counts a run that is stopped before its game over screen. */
  private leave() {
    if (!this.recording || !this.playing) return
    const entry = this.entry()
    // Leaving during the lesson counts for nothing, so the next run teaches it again.
    if (!this.sim.learning || this.sim.over) this.bank()
    this.playing = false
    this.o.onLeave(entry)
  }

  private finish() {
    const s = this.sim, before = save.best, entry = this.entry(), { score, longest } = this.bank()
    this.playing = false
    this.o.onOver({ score, metres: Math.floor(s.d), longest, bones: s.bones, newBest: score > before, entry })
  }
}
