import { hypot } from '../leaderboard/exact.ts'
import type { Spot, Touch } from './rules.ts'

/** A thumbstick that appears wherever the thumb lands, and trails after it so turning back is quick. */
export class Stick {
  private sx = 0
  private sy = 0
  press(p: Touch) { this.sx = p.sx; this.sy = p.sy }
  /** Which way it is pushed, or undefined if it has hardly moved. */
  read(p: Touch): Spot | undefined {
    const dx = p.sx - this.sx, dy = p.sy - this.sy, d = hypot(dx, dy)
    if (d <= 0.06) return
    if (d > 0.2) { this.sx += (dx / d) * (d - 0.2); this.sy += (dy / d) * (d - 0.2) }
    return { x: dx / d, z: -dy / d }
  }
}
