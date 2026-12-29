import type { ClimbRules, Ledge } from '../src/games/climb.ts'

/** The ledge a sensible person would go for next, or nothing if it is better to wait. `guess` is how long they think he is, where 1 is right. */
export function scramble(g: ClimbRules, guess = 1): Ledge | undefined {
  const { bum } = g, reach = g.reach * guess
  let best: Ledge | undefined, most = -Infinity
  for (const l of g.ledges) {
    if (l === g.on || l.gone || l.kind === 'goat') continue
    const x = Math.max(l.x - l.half + 0.2, Math.min(l.x + l.half - 0.2, bum.x)), far = Math.hypot(x - bum.x, l.y - bum.y)
    if (far > reach * 0.97) continue
    let worth = l.y - bum.y + (l.sausage ? 1 : 0) - (l.kind === 'loose' ? 0.4 : 0)
    // Don't stay under a boulder.
    if (g.boulders.some((b) => !b.hit && b.y > bum.y && Math.abs(b.x - x) < 0.9)) worth -= 2
    // Somewhere to go from there.
    if (!g.ledges.some((n) => n.y > l.y + 0.3 && n.kind !== 'goat' && !n.gone && Math.hypot(Math.max(0, Math.abs(n.x - l.x) - n.half), n.y - l.y) < reach * 0.95)) worth -= 3
    if (worth > most) { most = worth; best = l }
  }
  return best
}
