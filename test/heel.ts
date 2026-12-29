import type { WalkRules } from '../src/games/walk.ts'

/** Whether a sensible person would reel Winston in now: there is trouble ahead, or the lead is about to catch on a tree. */
export function heel(g: WalkRules) {
  const { you, dog } = g, near = g.target ?? g.finds.filter((f) => !f.done && f.z > you.z + 0.4 && f.z < dog.z + 4)
    .sort((a, b) => Math.hypot(a.x - dog.x, a.z - dog.z) - Math.hypot(b.x - dog.x, b.z - dog.z))[0]
  if (near && (near.kind === 'muck' || near.kind === 'goose')) return true
  return g.trees.some((t) => !t.done && t.z > you.z && t.z < dog.z + 0.3 && t.x * dog.x > 0 && Math.abs(dog.x) > Math.abs(t.x) * 0.8 && g.gap(t) < 0.45)
}
