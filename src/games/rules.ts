/** A point on the ground, in metres. The camera looks towards -z. */
export interface Spot { x: number; z: number }
/** Where a finger is: on the ground, and on the screen from -1 to 1 (up is positive). */
export interface Touch extends Spot { sx: number; sy: number }
export type Sound = 'jump' | 'treat' | 'munch' | 'bark' | 'bump' | 'splash' | 'zoom' | 'over' | 'dig' | 'boing' | 'squeak' | 'pock'
export type GameEvent =
  | { type: 'sound'; name: Sound }
  | { type: 'say'; text: string; hint?: boolean }
  | { type: 'burst'; x: number; y: number; z: number; color: string; n: number }
  | { type: 'note'; semitone: number; lead: boolean }
  | { type: 'found'; id: string }
  | { type: 'buzz' }
  | { type: 'finished' }

export interface RuleOptions {
  emit?: (e: GameEvent) => void
  random?: () => number
  /** Which level to play, for games that have them. */
  level?: number
}
export interface Ending { title: string; big: string; detail: string; next?: string }
/** A number and its label. There are always three, to match the bar at the top of the screen. */
export type Hud = [string, string][]
/** One frame on a bowling score card. */
export interface SheetBox { top: string; low: string; now: boolean }

/** What every garden game has in common. No drawing, sound, storage or browser code. */
export abstract class Rules {
  t = 0
  score = 0
  treats = 0
  over = false
  /** Seconds since the game ended. */
  ended = 0
  finished = false
  /** Arrow keys, each from -1 to 1. */
  axis: Spot = { x: 0, z: 0 }
  finger?: Touch
  /** A score card to show under the bar. Replaced, never changed, when there is something new on it. */
  sheet?: SheetBox[]
  level: number
  protected random: () => number
  private emit: (e: GameEvent) => void

  constructor(o: RuleOptions = {}) {
    this.emit = o.emit ?? (() => {})
    this.random = o.random ?? Math.random
    this.level = o.level ?? 0
  }

  protected abstract step(dt: number): void
  abstract hud(): Hud
  abstract ending(): Ending
  protected onPress(_p: Touch) {}
  protected onRelease(_p: Touch) {}
  /** Space or Enter went down or came up. */
  act(_down: boolean) {}

  press(p: Touch) { this.finger = p; if (!this.over) this.onPress(p) }
  drag(p: Touch) { if (this.finger) this.finger = p }
  release(p?: Touch) {
    const last = p ?? this.finger
    if (this.finger && last && !this.over) this.onRelease(last)
    this.finger = undefined
  }

  update(dt: number) {
    if (this.finished) return
    this.t += dt
    if (this.over && (this.ended += dt) > 1.3) { this.finished = true; this.emit({ type: 'finished' }); return }
    this.step(dt)
  }

  protected end(sound: Sound = 'over') { if (!this.over) { this.over = true; this.sound(sound) } }
  protected sound(name: Sound) { this.emit({ type: 'sound', name }) }
  protected say(text: string, hint = false) { this.emit({ type: 'say', text, hint }) }
  protected burst(x: number, y: number, z: number, color: string, n = 8) { this.emit({ type: 'burst', x, y, z, color, n }) }
  protected note(semitone: number, lead = false) { this.emit({ type: 'note', semitone, lead }) }
  protected found(id: string) { this.emit({ type: 'found', id }) }
  protected buzz() { this.emit({ type: 'buzz' }) }
  protected pick<T>(list: readonly T[]) { return list[Math.min(list.length - 1, Math.floor(this.random() * list.length))] }
}

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
export const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
