import { LANE } from '../src/long-dog-run/layout.ts'
import { Recording } from '../src/leaderboard/replay.ts'
import { DogRun, longDogRun, MOVES, type Move } from '../src/long-dog-run/ranked.ts'
import type { Sim } from '../src/long-dog-run/sim.ts'

export { seeded } from '../src/leaderboard/replay.ts'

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
    if (b.hit || Math.abs(b.lane - r.lane) > (b.roll ? 0.9 : 0)) continue
    const t = (b.z - r.d - 0.5) / v
    if (b.kind === 'jump' && t > 0 && t < 0.2) r.jump()
    if (b.kind === 'duck' && t > -0.05 && t < 0.18) r.dive()
  }
  for (const s of r.streams) {
    const t = (s.z - r.d) / v
    if (s.w > r.len - 0.4 && t > 0 && t < 0.12) r.jump()
  }
}

/** Plays in the game's real steps, recording every input. The bot stops trying after `metres`. */
export function botRun(seed: number, metres: number, lesson = false, toTheEnd = false) {
  const rec = new Recording(longDogRun, new DogRun(seed, { lesson })), { sim } = rec.play
  const press = (move: Move) => rec.input(MOVES.indexOf(move))
  const hands = Object.assign(Object.create(sim) as Sim, {
    move: (dir: -1 | 1) => press(dir < 0 ? 'left' : 'right'), jump: () => press('jump'), dive: () => press('dive'),
  })
  while (!sim.over && (toTheEnd || sim.d < metres)) {
    if (rec.steps % 8 === 0 && sim.d < metres) think(hands)
    rec.step()
  }
  return { sim, inputs: rec.inputs, steps: rec.steps }
}
