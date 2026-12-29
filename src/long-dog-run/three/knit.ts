import * as THREE from 'three'

/** A repeating fabric. `size` is how much of his length one repeat covers, in metres. */
export interface Fabric { map: THREE.Texture; size: number; around: number; cuff: string }

const PAW = ['............', '....#..#....', '.#..#..#..#.', '.#........#.', '....####....', '...######...', '...######...', '....####....', '............']

/** Fair Isle in his real jumper's colours, with paw prints. Row 0 is nearest his head. */
function jumperStitch(x: number, row: number) {
  const green = '#14724d', white = '#f6efe2', red = '#c93a2e'
  if (row === 6 || row === 18) return x % 2 ? white : green
  if (row === 7 || row === 17) return white
  if (row >= 8 && row <= 16) return PAW[row - 8][x % 12] === '#' ? white : red
  if (row >= 22 && row <= 24) return [[0], [1, 3], [2]][row - 22].includes(x % 4) ? white : green
  return green
}
const beeStitch = (_: number, row: number) => (row < 14 ? '#f7c22e' : '#33241f')

const melonStitch = (x: number, row: number) => {
  const edge = Math.min(row, 27 - row)
  if (edge < 3) return (x >> 1) % 3 ? '#2f8f4a' : '#1f6b38'
  if (edge < 5) return '#eaf3cf'
  return (row === 9 && x % 6 === 1) || (row === 14 && x % 6 === 4) || (row === 19 && x % 6 === 1) ? '#33241f' : '#e8505b'
}
const RAINBOW = ['#e0453a', '#f08a35', '#f7c92e', '#4fae52', '#2f9fb5', '#4a62c4', '#9150b8']
const rainbowStitch = (_: number, row: number) => RAINBOW[row >> 2]
const goldStitch = (x: number, row: number) => {
  const d = Math.abs((x % 8) - 4) + Math.abs((row % 7) - 3)
  return d === 0 ? '#fffbe0' : d === 3 ? '#ffe680' : '#eeb21f'
}

/** Draws every stitch as a little V, so it looks knitted up close. */
function knit(stitch: (x: number, row: number) => string) {
  const cols = 24, rows = 28, px = 22, c = document.createElement('canvas'), g = c.getContext('2d')!
  c.width = cols * px; c.height = rows * px
  for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
    const x = i * px, y = (rows - 1 - r) * px
    g.fillStyle = stitch(i, r)
    g.fillRect(x, y, px, px)
    g.lineWidth = 2.5
    g.strokeStyle = 'rgba(0,0,0,.16)'
    g.beginPath(); g.moveTo(x, y + 4); g.lineTo(x + px / 2, y + px - 3); g.lineTo(x + px, y + 4); g.stroke()
    g.strokeStyle = 'rgba(255,255,255,.12)'
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + px / 2, y + px - 8); g.lineTo(x + px, y); g.stroke()
  }
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 8
  return map
}

const made: Record<string, Fabric> = {}
export function fabric(outfit?: string): Fabric | undefined {
  if (outfit === 'jumper') return (made.jumper ??= { map: knit(jumperStitch), size: 0.48, around: 4, cuff: '#0d5a3b' })
  if (outfit === 'melon') return (made.melon ??= { map: knit(melonStitch), size: 0.6, around: 4, cuff: '#1f6b38' })
  if (outfit === 'rainbow') return (made.rainbow ??= { map: knit(rainbowStitch), size: 0.7, around: 4, cuff: '#9150b8' })
  if (outfit === 'gold') return (made.gold ??= { map: knit(goldStitch), size: 0.48, around: 4, cuff: '#fff0a8' })
  if (outfit === 'bee') return (made.bee ??= { map: knit(beeStitch), size: 0.48, around: 4, cuff: '#33241f' })
}
