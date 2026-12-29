import type { PlaceId } from './hub'

export type Balloon = 'bark' | 'say' | 'think'
export interface Remark { kind: Balloon; text: string }

/** What Winston says on the start screen and in the garden. His Mom is Katie and his Dad is Reece. Add as many as you like, up to 90 letters each. */
export const BARKS = ['WOOF!', 'BORK!', 'ARF ARF!', 'RUFF!', 'YAP!', 'AWOOOO!', 'BOOF!', 'WUFF!', 'BORK BORK!', 'GRRR-UFF!', 'YIP YIP!', 'mlem.']

export const SAYINGS = [
  // Mom
  'Mom said I’m the handsome one. Sorry, Dad.',
  'Katie! KATIE! Oh, nothing. Just checking.',
  'I followed Mom to the bathroom. You’re welcome, Mom.',
  'Mom’s side of the bed is my side of the bed.',
  'Mom left for five minutes. I have written a memoir about it.',
  'Mom says “no begging”. I call it negotiating.',
  'I’m not spoiled. Mom just has excellent judgement.',
  'Mom’s lap is reserved. By me. Until further notice.',
  'Mom sat down. That’s my cue to need something.',
  'I heard Mom open the cheese. From three gardens away.',
  'Mom calls it a cuddle. I call it a hostage situation. I’m the one in charge.',
  'Mom told me a secret. It was “who’s a good boy?” It’s me.',
  'I gave Mom the big eyes. The chicken never stood a chance.',
  'Mom’s blanket now contains 40% Winston.',
  'Katie works hard so I can have a better bed.',
  'Mom! There’s a leaf! MOM! Another leaf!',
  // Dad
  'Dad made this whole world for me. I asked for a sandwich.',
  'Reece! Drop the laptop. Pick up the ball.',
  'Dad says he’s “working”. I have seen no squirrels caught.',
  'Dad threw the ball. Then he wanted it back. Make up your mind, Reece.',
  'I barked at Dad’s code. Now it works. I accept sausages.',
  'Dad says there’s a bug. I ate it. Problem solved.',
  'Dad sings me songs. They’re all about me. Correct.',
  'Dad pretended to throw it. I have contacted my lawyer.',
  'Dad says I’m a sausage. Dad is a tall potato.',
  'Reece dropped a crumb. Best day of my life.',
  'Dad’s chair was warm, so I took it. Those are the rules.',
  'Dad said “just one more minute”. That was in dog years.',
  'I let Dad hold the lead. It makes him feel important.',
  'Dad asked who made that smell. It was a team effort.',
  'Dad’s socks go missing. Sad. Mysterious. Delicious.',
  'Dad thinks he trained me. Adorable.',
  // Mom and Dad
  'Mom said no, so I asked Dad.',
  'Dad fed me. Don’t tell Mom. I’d like a second dinner.',
  'Mom fed me. Dad doesn’t know. Shhh.',
  'Mom and Dad hugged without me. I barked until it stopped.',
  'Mom’s the boss. Dad’s the assistant. I’m the CEO.',
  'I sleep in the middle. Sideways. They love it.',
  'Katie and Reece have one job. It’s me. I’m the job.',
  'My favourite is whoever is holding the cheese.',
  'They said “family meeting”. I brought a stick.',
  'Mom and Dad got a sofa. I let them use the edge.',
  'I adopted two humans. They’re nearly house-trained.',
  'They spelled W-A-L-K. I can spell, Katie. I can SPELL, Reece.',
  'Mom packed a bag. Dad packed a bag. WHERE IS MY BAG?',
  'Family photo! Mom, Dad, squeeze in. I need the whole width.',
  // Himself
  'I’m not short. The ground is just friendly.',
  'My back end is in a different postcode.',
  'It’s a mohawk. I woke up like this.',
  'Long dog. Short legs. Huge opinions.',
  'I barked at nothing. Nothing ran away. Nailed it.',
  'Is it dinner? How about now? Now?',
  'I’d chase that squirrel, but I have a brand to protect.',
  'The postman came back. After everything I said.',
  'Call me Tony. Tony Sausage. Security.',
  'These ears pick up gossip. And soup.',
  'Not enough treats. Someone will be hearing from Mom.',
  'Ten out of ten vets say I’m “a lot”.',
  'I know “sit”. I’m just considering my options.',
]

export const THOUGHTS = [
  'Did Mom say “treat”, or “street”?',
  'If I stare at Dad long enough, ham happens.',
  'Mom smells like toast. Investigate.',
  'Dad is in the kitchen. Act natural.',
  'Do Mom and Dad know I’m a dog?',
  'What if the ball throws Dad?',
  'I miss Mom. She’s right there. Still.',
  'My tail is following me again.',
  'Act cute. Katie’s looking.',
  'Reece has pockets. Pockets have biscuits.',
  'Sausage… wait, am I a sausage?',
  'I’ve forgotten why I came out here.',
  'One day, I will reach the sofa in one jump.',
  'Was that thunder, or Dad’s tummy?',
]

/** Things that only make sense beside something. */
export const NEARBY: Record<PlaceId, string[]> = {
  park: ['Mom says play nicely. Dad says win.', 'Ten long dogs, and I’m still the best-looking. Mom checked.', 'Everyone sniff-ready? Let’s network.'],
  bowl: ['Dad throws a ball. I AM the ball. We are not the same.', 'Mom got a strike. Dad got the gutter. I got a sausage.', 'Ten pins. One belly. No regrets.'],
  climb: ['My front half is at the top. My back half is at lunch.', 'I climbed it because it’s there. Also, sausages.', 'Mom’s waving. Dad’s got the ladder. I’ve got this.', 'That goat owes me an apology.'],
  walk: ['Mom said “quick walk”. I heard “expedition”.', 'I must smell this. And this. And this. Dad, slow down.', 'I’ve walked enough. Reece, carry me.', 'That goose knows what it did.'],
  drop: ['Take it! No. Take it! No. This is the best game.', 'Dad poked my bum. I looked. I ALWAYS look.', 'It’s not that I won’t share, Mom. It’s that I won’t.'],
  tennis: ['Mom calls it a backhand. I call it a front mouth.', 'Dad says I can’t eat the ball. We’ll see, Reece.', 'New balls, please. The old ones are inside me.'],
  shelf: ['I dug it up, so it’s treasure. Dad calls it “rubbish”.', 'That one’s for Mom. That one’s for Mom too. Dad can have the seaweed.', 'Please don’t touch. The museum bites.'],
  wardrobe: ['Mom picks my outfits. Dad picks up the bill.', 'My kennel. No Reeces allowed. Katies welcome.', 'Does this jumper make my back look long?'],
  run: ['I run like Dad when the pizza arrives.', 'Eat sausages, get longer. Finally, a diet that works.', 'Mom, watch this! Mom! You’re not watching!'],
  snake: ['I went to lick my tail and there was traffic.', 'Dad, is it cannibalism if I’m a sausage dog?', 'Sand in my paws. Straight onto Mom’s clean floor.'],
  badger: ['Shhh. He snores like Dad.', 'Those sausages are for me and Mom, stripy.', 'Badger! I’ll be telling Katie about this!'],
  ball: ['Dad says he let me win. Dad is lying.', 'It’s bigger than me. I’ve decided that’s its problem.', 'Goal! Mom saw it. Mom, you saw it, right?'],
  fetch: ['Dad throws like he’s swatting a wasp.', 'I bring it back so Reece gets some exercise.', 'Throw it! No, don’t take it! THROW it!'],
  leaf: ['Dad spent an hour raking these. Thanks, Dad. CANNONBALL!', 'Half of these leaves are coming home to Mom.', 'I’m 90% ears and 10% leaf.'],
  pool: ['I’ll stand next to Mom and shake.', 'Dad dipped a toe in and screamed. I heard it.', 'It’s not a bath if there’s a duck. Wait. Oh no.'],
  bath: ['Katie said the B word. Tell her I’ve moved.', 'I don’t smell. I have a signature scent.', 'Reece first. I insist.', 'You’ll never take me clean!'],
  beach: ['Dug a hole. Dad fell in it. Perfect day.', 'I saved Mom some sand. It’s in her shoes.', 'I had one of Dad’s chips. Then the others.'],
  surf: ['Hang four! They’re small, but they’re hanging.', 'Dad fell off. I am the board now.', 'Mom’s filming. Do the hair flip.'],
}

/** Hands out everything once, in a random order, before anything comes round again. */
class Bag {
  private left: string[] = []
  private last = ''
  private all: string[]
  private random: () => number
  constructor(all: string[], random: () => number) { this.all = all; this.random = random }
  next() {
    if (!this.left.length) this.left = [...this.all]
    let i = Math.floor(this.random() * this.left.length)
    if (this.left[i] === this.last && this.left.length > 1) i = (i + 1) % this.left.length
    return (this.last = this.left.splice(i, 1)[0])
  }
}

/** Decides when Winston pipes up, and what he says. */
export class Chatter {
  now?: Remark
  private wait = 2.5
  /** What follows the bark, if anything. */
  private then?: Remark
  private random: () => number
  private show: (r?: Remark) => void
  private barks: Bag
  private sayings: Bag
  private thoughts: Bag
  private nearby = new Map<PlaceId, Bag>()

  constructor(show: (r?: Remark) => void, random: () => number = Math.random) {
    this.show = show
    this.random = random
    this.barks = new Bag(BARKS, random)
    this.sayings = new Bag(SAYINGS, random)
    this.thoughts = new Bag(THOUGHTS, random)
    for (const id of Object.keys(NEARBY) as PlaceId[]) this.nearby.set(id, new Bag(NEARBY[id], random))
  }

  /** Starts afresh, a moment after the screen opens. */
  reset() { this.wait = 2.5; this.then = undefined; this.set() }

  update(dt: number, near?: PlaceId) {
    this.wait -= dt
    if (this.wait > 0) return
    if (this.then) { this.set(this.then); this.then = undefined }
    else if (this.now) { this.set(); this.wait = 4 + this.random() * 6 }
    else this.pipeUp(near)
  }

  private pipeUp(near?: PlaceId) {
    const roll = this.random()
    if (roll < 0.2) this.set({ kind: 'think', text: this.thoughts.next() })
    else {
      this.set({ kind: 'bark', text: this.barks.next() })
      if (roll < 0.35) return
      const here = near && this.random() < 0.45 ? this.nearby.get(near) : undefined
      this.then = { kind: 'say', text: (here ?? this.sayings).next() }
    }
  }

  private set(r?: Remark) {
    this.now = r
    // Long enough to read out loud.
    if (r) this.wait = r.kind === 'bark' ? 0.9 : 2 + r.text.length * 0.055
    this.show(r)
  }
}
