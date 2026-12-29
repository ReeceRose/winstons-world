import { bake, ball, box, solid, type Part } from '../../long-dog-run/three/toon'
import { fences, trees } from '../../long-dog-run/three/town'
import { PIT, type SnakeRules } from '../snake'
import { snack, spinAt, Stage, type StageOptions } from './stage'
import { bucket } from './things'

const X = PIT.x + 0.35, Z = PIT.z + 0.35
const frame = bake([
  { g: box(X * 2, 0.04, Z * 2), c: '#ecd08b', p: [0, 0, 0] },
  ...[-1, 1].flatMap((s): Part[] => [{ g: box(X * 2 + 0.6, 0.45, 0.3), c: '#9b6a44', p: [0, 0.2, s * (Z + 0.15)] }, { g: box(0.3, 0.45, Z * 2), c: '#a87550', p: [s * (X + 0.15), 0.2, 0] }]),
  ...Array.from({ length: 26 }, (_, i): Part => ({ g: ball(0.5, 12), c: i % 2 ? '#f1d998' : '#e4c67e', s: [1 + (i % 3) * 0.4, 0.07, 0.8], p: [Math.sin(i * 2.4) * X * 0.8, 0.01, Math.cos(i * 1.7) * Z * 0.86] })),
])

export class SnakeStage extends Stage<SnakeRules> {
  constructor(o: StageOptions<SnakeRules>) {
    super(o)
    this.ground('#86ba58', -0.04)
    this.put(frame, 0, 0).castShadow = true
    for (const side of [-1, 1]) for (let i = -2; i < 3; i++) { this.put(fences[0], side * (X + 2.2), i * 8, 0, 1, false); this.put(trees[(i + 5) % 3][0], side * (X + 4.6), i * 6, i) }
  }
  protected frame(tall: boolean) { this.cover(-X - 0.35, X + 0.35, -Z - 0.3, Z + 0.4, tall ? 2.2 : 1.7) }
  protected sync() {
    const { rules: r } = this
    this.walk(r.dog)
    this.each(r, r.snacks, (s) => snack(s.gold ? 'gold' : 'sausage'), (m, s) => { spinAt(m, s, this.clock); m.visible = s.life > 1.5 || Math.sin(this.clock * 20) > -0.3 })
    this.each(r.dog, r.buckets, () => solid(bucket), (m, b) => m.position.set(b.x, 0, b.z))
  }
}
