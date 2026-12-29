/**
 * Browsers and Node round Math.sin and its relatives differently, which slowly
 * pulls a replay away from the real run. These use only arithmetic and square
 * roots, which are the same everywhere. Use them in the rules of ranked games.
 */
const HALF_PI = Math.PI / 2

/** Accurate to about 1e-9 for angles a game would use. */
export function sin(a: number) {
  const turns = Math.round(a / Math.PI), x = a - turns * Math.PI, q = x * x
  const s = x * (1 + q * (-1 / 6 + q * (1 / 120 + q * (-1 / 5040 + q * (1 / 362880 + q * (-1 / 39916800 + q * (1 / 6227020800 - q / 1307674368000)))))))
  return turns % 2 ? -s : s
}
export const cos = (a: number) => sin(a + HALF_PI)
export const hypot = (x: number, y: number) => Math.sqrt(x * x + y * y)

function atan(v: number) {
  // Halving the angle twice brings it close enough to 0 for a short series.
  let x = v
  for (let i = 0; i < 2; i++) x /= 1 + Math.sqrt(1 + x * x)
  const q = x * x
  let sum = 0
  for (let n = 21; n > 0; n -= 2) sum = 1 / n - q * sum
  return 4 * x * sum
}
export function atan2(y: number, x: number) {
  if (x === 0 && y === 0) return 0
  if (Math.abs(y) > Math.abs(x)) return (y > 0 ? HALF_PI : -HALF_PI) - atan(x / y)
  return atan(y / x) + (x < 0 ? (y < 0 ? -Math.PI : Math.PI) : 0)
}

/** Accurate to about 1e-12 for the small powers used to slow things down. */
export function exp(a: number) {
  // Close to 0 the series is short. Squaring undoes the halving.
  const x = a / 64
  let sum = 1
  for (let n = 10; n > 0; n--) sum = 1 + (x / n) * sum
  for (let i = 0; i < 6; i++) sum *= sum
  return sum
}
