import type { Outfit } from '../save'
import type { Sim, SimEvent } from './sim'

/**
 * Everything the game needs from a renderer. Nothing outside `three/` knows
 * which 3D library is in use, so a replacement only has to provide this.
 */
export interface RunView {
  /**
   * Called once per frame, after the rules have moved on by dt seconds (0 when paused).
   * With home set, Winston stands and poses for the start screen.
   */
  draw(sim: Sim, dt: number, home: boolean): void
  /** The top of Winston's head on the start screen, in screen pixels. Call after draw. */
  head(): { x: number; y: number }
  /** Change what he is wearing. */
  dress(worn: Outfit): void
  /** For one-off effects such as splashes. */
  react(event: SimEvent, sim: Sim): void
  resize(): void
  dispose(): void
}

export interface ViewOptions { canvas: HTMLCanvasElement; worn: Outfit; calm: boolean }
export type CreateView = (options: ViewOptions) => RunView
