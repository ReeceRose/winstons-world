import { LANE } from '../src/long-dog-run/layout.ts'
import type { Sim } from '../src/long-dog-run/sim.ts'

/** A decent player: looks ahead, picks an open lane, and jumps or ducks in time. */
export function think(r: Sim) {
  const v = r.speed
  const wall = (lane: number) => {
    let near = Infinity
    for (const b of r.blocks) {
      if (b.kind !== 'van' || b.lane !== lane || b.hit || b.z + b.len < r.d - 0.5 || r.h > 1.4 || b.ramp) continue
      if (r.blocks.some((a) => a.ramp && a.lane === lane && a.z < b.z && b.z - a.z < 24)) continue
      near = Math.min(near, b.z - r.d)
    }
    return near
  }
  if (Math.abs(r.x - r.lane * LANE) < 0.1 && r.h < 0.1 && wall(r.lane) < v * 1.3) {
    const best = [-1, 0, 1].sort((a, b) => wall(b) - wall(a))[0]
    const dir = Math.sign(best - r.lane) as -1 | 0 | 1
    if (dir && wall(r.lane + dir) > v * 0.35) r.move(dir)
  }
  for (const b of r.blocks) {
    if (b.hit || b.lane !== r.lane) continue
    const t = (b.z - r.d - 0.5) / v
    if (b.kind === 'jump' && t > 0 && t < 0.2) r.jump()
    if (b.kind === 'duck' && t > -0.05 && t < 0.18) r.dive()
  }
  for (const s of r.streams) {
    const t = (s.z - r.d) / v
    if (s.w > r.len - 0.4 && t > 0 && t < 0.12) r.jump()
  }
}

export function seeded(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
