import type { Outfit } from '../save'
import type { Sim, SimEvent } from './sim'

/**
 * Everything the game needs from a renderer. Nothing outside `three/` knows
 * which 3D library is in use, so a replacement only has to provide this.
 */
export interface RunView {
  /** Called once per frame, after the rules have moved on by dt seconds (0 when paused). */
  draw(sim: Sim, dt: number): void
  /** For one-off effects such as splashes. */
  react(event: SimEvent, sim: Sim): void
  resize(): void
  dispose(): void
}

export interface ViewOptions { canvas: HTMLCanvasElement; worn: Outfit; calm: boolean }
export type CreateView = (options: ViewOptions) => RunView
