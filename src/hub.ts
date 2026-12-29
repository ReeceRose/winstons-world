import { save } from './save'
import { drawBackdrop, drawWeather, lookAt } from './scenery'
import { BASE_LEN, drawWinston } from './winston'

export type PlaceId = 'wardrobe' | 'run' | 'snake' | 'badger'
export interface Place { id: PlaceId; x: number; name: string; blurb: string; action?: string }

export const PLACES: Place[] = [
  { id: 'wardrobe', x: 330, name: 'Winston’s kennel', blurb: 'Swap treats for outfits.', action: 'Open wardrobe' },
  { id: 'run', x: 800, name: 'Long Dog Run', blurb: 'Eat sausages. Get longer. Don’t trip.', action: 'Play' },
  { id: 'snake', x: 1270, name: 'Sausage Snake', blurb: 'Coming soon.' },
  { id: 'badger', x: 1730, name: 'Badger Patrol', blurb: 'Coming soon. Something is snoring down there.' },
]
const END = 2050

export class Hub {
  x = 670
  near?: Place
  private dir: 1 | -1 = 1
  private v = 0
  private phase = 0
  private t = 0
  private cam?: number
  private target?: { x: number; place?: Place }

  constructor(private onNear: (p?: Place) => void, private onEnter: (p: Place) => void) {}

  update(dt: number, axis: number) {
    this.t += dt
    if (axis) this.target = undefined
    let want = axis
    if (this.target) {
      const gap = this.target.x - this.x
      if (Math.abs(gap) < 12) {
        const place = this.target.place
        this.target = undefined
        if (place?.action) this.onEnter(place)
      } else want = Math.sign(gap)
    }
    this.v += (want * 330 - this.v) * Math.min(1, dt * 9)
    this.x = Math.max(130, Math.min(END - 80, this.x + this.v * dt))
    if (want) this.dir = want > 0 ? 1 : -1
    this.phase += Math.abs(this.v) * dt * 0.052
    const near = PLACES.find((p) => Math.abs(p.x - this.x) < 170)
    if (near !== this.near) { this.near = near; this.onNear(near) }
  }

  tap(sx: number) {
    const x = sx + (this.cam ?? 0)
    const place = PLACES.find((p) => Math.abs(p.x - x) < 110)
    this.target = { x: Math.max(140, Math.min(END - 90, place?.x ?? x)), place }
  }

  draw(c: CanvasRenderingContext2D, W: number, H: number, gy: number, sceneryOnly = false) {
    const goal = W >= END ? (END - W) / 2 : Math.max(0, Math.min(END - W, this.x - W / 2))
    this.cam = this.cam === undefined ? goal : this.cam + (goal - this.cam) * 0.09
    const look = lookAt(0)
    drawBackdrop(c, W, H, gy, this.cam, look, this.t)
    if (sceneryOnly) return drawWeather(c, W, gy, this.cam, look, this.t)
    c.save()
    c.translate(-this.cam, gy)
    this.kennel(c, PLACES[0].x)
    this.gate(c, PLACES[1].x)
    this.sandpit(c, PLACES[2].x)
    this.sett(c, PLACES[3].x)
    c.restore()
    const moving = Math.min(1, Math.abs(this.v) / 330)
    // The body trails behind his chest, so shift by half a body to keep him centred on x.
    drawWinston(c, {
      x: this.x - this.cam + (this.dir * BASE_LEN) / 2, ground: gy + 14, len: BASE_LEN + 12, phase: this.phase, run: moving * 0.8,
      t: this.t, worn: save.worn, dir: this.dir, scale: 1.12, happy: !!this.near?.action && moving < 0.3,
    })
    drawWeather(c, W, gy, this.cam, look, this.t)
  }

  private board(c: CanvasRenderingContext2D, x: number, y: number, text: string, bg = '#fff4dc', fg = '#4b2d22') {
    c.font = '20px "Bagel Fat One"'
    c.textAlign = 'center'
    const w = c.measureText(text).width + 32
    c.fillStyle = bg
    c.beginPath(); c.roundRect(x - w / 2, y - 24, w, 36, 9); c.fill()
    c.fillStyle = fg
    c.fillText(text, x, y + 1)
  }

  private kennel(c: CanvasRenderingContext2D, x: number) {
    c.fillStyle = '#c4573a'; c.fillRect(x - 85, -112, 170, 114)
    c.strokeStyle = 'rgba(75,20,10,.25)'; c.lineWidth = 3
    for (let y = -92; y < 0; y += 22) { c.beginPath(); c.moveTo(x - 85, y); c.lineTo(x + 85, y); c.stroke() }
    c.fillStyle = '#4b2d22'
    c.beginPath(); c.moveTo(x - 112, -104); c.lineTo(x, -190); c.lineTo(x + 112, -104); c.fill()
    c.fillStyle = '#2b1712'
    c.beginPath(); c.moveTo(x - 38, 2); c.lineTo(x - 38, -48); c.arc(x, -48, 38, Math.PI, 0); c.lineTo(x + 38, 2); c.fill()
    this.board(c, x, -108, 'WINSTON')
  }

  private gate(c: CanvasRenderingContext2D, x: number) {
    c.fillStyle = '#6b4a3a'
    c.fillRect(x - 104, -170, 18, 172); c.fillRect(x + 86, -170, 18, 172)
    c.strokeStyle = '#a63d2a'; c.lineCap = 'round'; c.lineWidth = 21
    c.beginPath(); c.moveTo(x - 108, -178); c.quadraticCurveTo(x, -232, x + 108, -178); c.stroke()
    c.strokeStyle = '#d4654a'; c.lineWidth = 6
    c.beginPath(); c.moveTo(x - 106, -183); c.quadraticCurveTo(x, -237, x + 106, -183); c.stroke()
    this.board(c, x, -156, 'LONG DOG RUN')
    if (save.best) this.board(c, x, -114, `Best ${save.best}`, '#1c94a6', '#fff')
  }

  private sandpit(c: CanvasRenderingContext2D, x: number) {
    c.fillStyle = '#ecd08b'
    c.beginPath(); c.moveTo(x - 105, 2); c.quadraticCurveTo(x - 50, -42, x, -26); c.quadraticCurveTo(x + 60, -54, x + 105, 2); c.fill()
    c.fillStyle = '#8a5a3b'; c.fillRect(x - 118, -14, 236, 17)
    c.fillStyle = '#d8433b'; c.beginPath(); c.moveTo(x + 42, -58); c.lineTo(x + 78, -58); c.lineTo(x + 72, -24); c.lineTo(x + 48, -24); c.fill()
    c.fillStyle = '#6b4a3a'; c.fillRect(x - 5, -120, 10, 92)
    this.board(c, x, -118, 'SAUSAGE SNAKE', '#e2d3b8', '#7d6656')
  }

  private sett(c: CanvasRenderingContext2D, x: number) {
    c.fillStyle = '#7a5039'
    c.beginPath(); c.moveTo(x - 130, 3); c.quadraticCurveTo(x - 80, -100, x, -98); c.quadraticCurveTo(x + 85, -100, x + 130, 3); c.fill()
    c.fillStyle = '#1f1210'; c.beginPath(); c.ellipse(x, -26, 50, 38, 0, 0, 7); c.fill()
    // A badger, asleep on duty.
    const b = Math.sin(this.t * 1.6) * 2
    c.fillStyle = '#ece7df'; c.beginPath(); c.ellipse(x, -14 + b, 27, 21, 0, 0, 7); c.fill()
    c.fillStyle = '#26222a'
    c.beginPath(); c.ellipse(x - 12, -18 + b, 6, 16, 0.25, 0, 7); c.ellipse(x + 12, -18 + b, 6, 16, -0.25, 0, 7); c.fill()
    c.beginPath(); c.arc(x, -4 + b, 5, 0, 7); c.fill()
    c.fillStyle = '#fff4dc'; c.font = '18px "Bagel Fat One"'; c.textAlign = 'left'
    for (let i = 0; i < 3; i++) {
      const k = (this.t * 0.35 + i / 3) % 1
      c.globalAlpha = 1 - k
      c.fillText('z', x + 34 + k * 28, -44 - k * 56)
    }
    c.globalAlpha = 1
    this.board(c, x, -126, 'BADGER PATROL', '#e2d3b8', '#7d6656')
  }
}
