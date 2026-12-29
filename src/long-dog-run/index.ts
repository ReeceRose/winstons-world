import { music, sfx } from '../audio'
import { persist, save } from '../save'
import { Sim, type SimEvent } from './sim'
// The two lines to change to use a different renderer.
import { ThreeGarden } from './three/garden'
import { createView } from './three/view'
import type { GardenView } from '../hub'
import type { RunView } from './view'

export interface Result { score: number; metres: number; longest: number; bones: number; newBest: boolean }
export interface Options {
  canvas: HTMLCanvasElement
  touch: boolean
  calm: boolean
  onOver: (r: Result) => void
  say: (text: string, hint?: boolean) => void
}

const LESSONS = {
  lane: ['Swipe left or right to change lane', '← → to change lane'],
  jump: ['Swipe up to jump', '↑ or space to jump'],
  duck: ['Swipe down to duck', '↓ to duck'],
  sausage: ['Sausages make you longer', 'Sausages make you longer'],
  stream: ['Longer than the stream? Walk across!', 'Longer than the stream? Walk across!'],
}

/**
 * Joins the rules to the renderer, sound, saved progress and on-screen text.
 * One of these lives for the whole visit: it starts at home, then each run gets fresh rules.
 */
export class LongDogRun {
  sim = new Sim()
  home = true
  private view: RunView
  private yard?: GardenView

  constructor(private o: Options) {
    this.view = createView({ canvas: o.canvas, worn: save.worn, calm: o.calm })
  }

  /** Built the first time he goes there. */
  get garden() { return (this.yard ??= new ThreeGarden(this.o.canvas, save.worn)) }

  start() {
    music.start()
    this.home = false
    this.sim = new Sim({ emit: (e) => this.on(e), lesson: save.best === 0, endDelay: this.o.calm ? 0.5 : 1.7 })
  }
  goHome() {
    music.stop()
    this.home = true
    this.sim = new Sim()
  }
  dress() { this.view.dress(save.worn); this.yard?.dress(save.worn) }

  update(dt: number) { if (!this.home) this.sim.update(dt) }
  draw(dt: number) { this.view.draw(this.sim, dt, this.home) }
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
      case 'lesson': say(LESSONS[e.about][touch ? 0 : 1], true); break
      case 'finished': this.finish(); break
    }
  }

  private finish() {
    const s = this.sim, score = Math.floor(s.score), longest = s.lengthCm(s.longest)
    const newBest = score > save.best
    save.best = Math.max(save.best, score)
    save.longest = Math.max(save.longest, longest)
    save.treats += s.bones
    persist()
    this.o.onOver({ score, metres: Math.floor(s.d), longest, bones: s.bones, newBest })
  }
}
