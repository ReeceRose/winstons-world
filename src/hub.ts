import type { GameId } from './games/list'
import type { Outfit } from './save'

export type PlaceId = 'wardrobe' | 'run' | 'shelf' | GameId
/** x is in metres along the garden path. */
export interface Place { id: PlaceId; x: number; name: string; blurb: string; action?: string }

/** The lawn turns to sand here. */
export const SAND = 43
export const PLACES: Place[] = [
  { id: 'climb', x: -29.9, name: 'Summit Sausage', blurb: 'Stretch up. Wait for the bum. Mind the goat.', action: 'Play' },
  { id: 'walk', x: -25.2, name: 'Walkies!', blurb: 'You hold the lead. He makes the plans.', action: 'Play' },
  { id: 'drop', x: -20.5, name: 'Drop It!', blurb: 'He wants to play. He won’t let go. Poke his bum.', action: 'Play' },
  { id: 'tennis', x: -15.8, name: 'Garden Tennis', blurb: 'Swipe in time. Outlast the badger.', action: 'Play' },
  { id: 'bowl', x: -11.1, name: 'Sausage Bowling', blurb: 'He is the ball. Up to four can play.', action: 'Play' },
  { id: 'park', x: -6.4, name: 'Long Dog Park', blurb: 'Ten long dogs. Outgrow them all.', action: 'Play' },
  { id: 'shelf', x: -1.6, name: 'Treasure shelf', blurb: 'Everything he has dug up at the beach.' },
  { id: 'wardrobe', x: 3.3, name: 'Winston’s kennel', blurb: 'Swap treats for outfits.', action: 'Open wardrobe' },
  { id: 'run', x: 8, name: 'Long Dog Run', blurb: 'Eat sausages. Get longer. Don’t trip.', action: 'Play' },
  { id: 'snake', x: 12.7, name: 'Sausage Snake', blurb: 'Eat, grow, and don’t bump into yourself.', action: 'Play' },
  { id: 'badger', x: 17.4, name: 'Badger Patrol', blurb: 'Boop them before they pinch the sausages.', action: 'Play' },
  { id: 'ball', x: 22.1, name: 'Big Ball', blurb: 'Nose the big teal ball into the goal.', action: 'Play' },
  { id: 'fetch', x: 26.8, name: 'Fetch!', blurb: 'Flick to throw, then steer him under it.', action: 'Play' },
  { id: 'leaf', x: 31.5, name: 'Leaf Pile Leap', blurb: 'Wind up, leap, flip, fwump.', action: 'Play' },
  { id: 'pool', x: 36.2, name: 'Paddling Pool Splash', blurb: 'Tap in time to the tune.', action: 'Play' },
  { id: 'bath', x: 40.9, name: 'Bath Escape', blurb: 'Someone said the B word. Sneak out.', action: 'Play' },
  { id: 'beach', x: 46.4, name: 'Beach Day', blurb: 'Dig up treasure before the tide comes in.', action: 'Play' },
  { id: 'surf', x: 51.2, name: 'Surf Sausage', blurb: 'Longer dogs balance better.', action: 'Play' },
]
/** A press this close is on Winston himself, so he stays where he is. */
const ON_HIM = 0.6
const START = -31.1, END = 53, WALK = 4

/** Everything the garden needs from a renderer. */
export interface GardenView {
  /** best is the high score to show on the gate, or 0. */
  draw(hub: Hub, best: number, dt: number): void
  /** Turns a tap into metres along the path. */
  pick(clientX: number, clientY: number): number
  /** The top of Winston's head, in screen pixels. */
  head(): { x: number; y: number }
  dress(worn: Outfit): void
  /** Treasures to put on the shelf. */
  shelve(finds: string[]): void
  open(): void
  resize(): void
}

/** Walking about the garden: where Winston is, and what he is next to. */
export class Hub {
  /** Starts between two places, so the garden opens with nothing to press by accident. */
  x = 5.65
  v = 0
  dir: 1 | -1 = 1
  phase = 0
  t = 0
  near?: Place
  private target?: number

  constructor(private onNear: (p?: Place) => void) {}

  update(dt: number, axis: number) {
    this.t += dt
    if (axis) this.target = undefined
    let want = axis
    if (this.target !== undefined) {
      const gap = this.target - this.x
      if (Math.abs(gap) < 0.12) this.target = undefined
      else want = Math.sign(gap)
    }
    this.v += (want * WALK - this.v) * Math.min(1, dt * 9)
    this.x = Math.max(START, Math.min(END, this.x + this.v * dt))
    if (want) this.dir = want > 0 ? 1 : -1
    this.phase += Math.abs(this.v) * dt * 4.2
    const near = PLACES.find((p) => Math.abs(p.x - this.x) < 1.7)
    if (near !== this.near) { this.near = near; this.onNear(near) }
  }

  /** Walk to a point, or to the middle of whatever is there. Going in is always a separate press. */
  walkTo(x: number) {
    this.target = Math.abs(x - this.x) < ON_HIM ? undefined : Math.max(START, Math.min(END, PLACES.find((p) => Math.abs(p.x - x) < 1.3)?.x ?? x))
  }

  /** Keep walking towards a held finger. He stands still if it is on him. */
  follow(x: number) {
    this.target = Math.abs(x - this.x) < ON_HIM ? undefined : Math.max(START, Math.min(END, x))
  }

  stop() { this.target = undefined }
}
