# Garden games

Fifteen short games, played from the garden or from Play on the start screen. All work with one thumb. On a keyboard, use the arrow keys or WASD, and Space.

In the garden, tap a spot to walk there, or hold to keep walking. Stopping by a game shows its name and a Play button. Walking never opens a game by itself.

| Game | Controls | Rules |
| --- | --- | --- |
| **Sausage Snake** | Drag to steer | Sausages make him longer. Walls, buckets and his own body end it. Golden sausages vanish after 6 seconds |
| **Long Dog Park** | Drag to steer, hold Zoom (or Space) to dash | Grow longer than nine rival dogs. A nose that meets another dog's side turns into sausages. Dashing uses up length. The rivals are played by the computer, so it works offline |
| **Badger Patrol** | Tap a badger | A badger left alone takes a sausage. Helmets need two taps. Booping a hedgehog costs a sausage. The game ends when all 5 are gone |
| **Big Ball** | Hold where he should run | Nose the ball into the goal. 12 levels, up to 3 stars each for speed, or all 12 in a row as a cup run. Sausages make him hit harder and turn slower |
| **Sausage Bowling** | Drag to line up, flick to bowl, tap to turn sideways | Tenpin rules, ten frames. Winston is the ball. See below |
| **Garden Tennis** | Swipe as the ball reaches him | He runs to the ball himself. Early goes left, late goes right, and a faster swipe hits harder. Three misses end it. See below |
| **Drop It!** | Tap Winston to poke him, tap the ball to grab it | He won't let go of the ball. Grab it while he looks round. The game ends at dinner. See below |
| **Walkies!** | Let go to let him roam, hold to reel him in | Good sniffs keep him happy. Mud, geese and tangles don't. He lies down when he has had enough. See below |
| **Summit Sausage** | Tap a ledge, or drag his paws to it and let go | His front paws go first and his bum follows. Tap again before it lands and he slips. The cloud coming up behind ends it. See below |
| **Fetch!** | Flick up to throw, drag to steer | 6 throws. Points are metres run: ×3 before it bounces, ×2 after one bounce. Leave it lying and a gull takes it |
| **Leaf Pile Leap** | Hold, let go to leap, hold in the air to flip | Land in the pile. The middle and clean flips score more. Three misses end it |
| **Paddling Pool Splash** | Tap as the ring closes | Taps play the tune. Runs of 10 raise the multiplier, up to ×4 |
| **Bath Escape** | Hold where he should run | Reach the back door unseen. Hiding under a table only works if all of him fits. Three baths end it |
| **Beach Day** | Hold and scrub to dig | The sniff meter gets warmer near treasure. Finding all of it pushes the tide back. Crabs nip |
| **Surf Sausage** | Slide to lean | Leaning hard wobbles the board. Longer is steadier but slower to turn. Ramps let him spin |

Beach finds appear on the treasure shelf at the left end of the garden. There are 10 to collect.

Every game earns treats for the wardrobe. The rules count them in ones, and `src/games/pay.ts` says what each is worth, so that a minute of any game earns about as much as a minute of Long Dog Run: roughly 250 for a good player. The game over screen counts them up and shows the next outfit to save for (`src/reward.ts`). Every game also has a [leaderboard](LEADERBOARD.md). For Big Ball, only cup runs are ranked, and for Sausage Bowling and Garden Tennis, only games alone. Each game's entry is in `src/games/ranked.ts`.

## Sausage Bowling

- **Flick.** He follows the shape the finger drew, so a curve changes the angle he meets the pins at, not where. A curve into the gap beside the front pin is the best way to a strike.
- **Turn sideways.** Tap while he slides. He covers most of the lane, which clears splits, but he drags and stops short if it is too early.
- **Keyboard.** Arrows line him up. Hold Space to choose the power, with left or right held to curve. Space again turns him sideways.
- **Taking turns.** Two to four players share one device. Each is a Winston in a different outfit, named after one of his nicknames. These games earn treats but don't count towards bests or the leaderboard.

The numbers that decide how pins fall are at the top of `src/games/bowl.ts`. Tests check that strikes stay hard and splits stay possible.

## Garden Tennis

- **Swipe.** A ring closes on the ball, and turns yellow when a swipe will hit it. The racket meets the ball 0.07 seconds after the swipe starts, and the finger's speed is measured until then. A swipe any earlier once the ball is over the net misses it, so waving doesn't work.
- **Aim.** Gentle shots always stay in. Hard ones near the edge can go out.
- **The badger.** Hit it to him and he hits it back hard. Make him run and he can only pop it up. He gets quicker as a point goes on, and a little quicker for every ball returned.
- **Points.** 1 for each return and 10 for getting one past him. The board also shows the longest run without a miss.
- **First miss.** It is free if he hasn't hit a ball yet.
- **Keyboard.** Space swings. Hold up to hit harder, or down for softer.
- **Two players.** A miss hands over to the other player. The best score wins, and it isn't ranked.

The numbers that decide how hard it is are in `src/games/tennis.ts`. Tests play it with steady and shaky hands to check that better timing lasts longer.

## Drop It!

Winston's favourite game in real life. He loves fetch, but not giving the ball back.

- **The stare.** He drops the ball by his nose and watches you. Grab it now and he snatches it first, which ends the streak.
- **Poke.** His bum, tummy or ear. He looks round for a moment, and the ball is yours. Looking away gets shorter with every ball. Sometimes he ignores a poke and keeps staring.
- **Wise to it.** Each poke in the same place works less well, and the fourth doesn't work at all. Poking somewhere else makes him forget.
- **Bluffs.** From the third ball on, he sometimes takes the ball round with him. If it isn't on the grass, wait.
- **Squirrels.** They distract him for free, and a ball won that way is worth 10 more.
- **Letting you have it.** Now and then he lies down and nudges the ball over. Take it before he changes his mind.
- **Points.** 10 a ball and 5 more for a quick grab, times the streak, up to ×5.
- **Dinner.** 20 seconds. Each ball adds some back, but less each time. The clock stops while he fetches.
- **Keyboard.** Up pokes his bum, left or right his tummy, down his ear. Space grabs.

The numbers are in `src/games/drop.ts`. Tests check that quicker hands win more, and that one trick or blind grabbing doesn't.

## Walkies!

You walk up the trail by yourself, holding the lead. Winston goes for whatever smells nearest, good or bad.

- **Roam.** With the lead loose he can reach about 4.6 m. A sniff takes 0.4 seconds, so he is easily pulled away from one.
- **Reel in.** He walks beside you and goes for nothing. He tires faster while he is held, and there are no points in it.
- **Happiness.** It falls all the time, and faster as the walk goes on. Sniffs and trail sausages bring it back. At 0 he lies down, and you carry him home.
- **Trouble.** Pink scent is good and green is muck, which he rolls in. Geese honk. Both upset him, hold everyone up and end the streak.
- **Trees.** If the lead rubs on a trunk for 0.2 seconds, he is tangled. Reeling him in first brings him back round.
- **Points.** 1 a metre, 10 a sniff and 30 a sausage. Finds are multiplied by the streak, up to ×5.
- **Countries.** Woods with more trees, a meadow with more geese, then a snowy hill. They change every 130 m and go round again.
- **Keyboard.** Hold Space.

The numbers are in `src/games/walk.ts`. Tests check that quicker hands walk further, and that never or always reeling him in does badly.

## Summit Sausage

Winston climbs a mountain by stretching. The score is how high he gets.

- **Stretch.** Tap a ledge and his front paws go for it. Or hold, drag his paws about to see how far they reach, and let go to grab.
- **Bum.** It comes up behind him. Tap again before it lands and he slips back to where it was. The last 0.13 seconds are forgiven.
- **Sausages.** Each makes him reach further, but his bum takes longer to follow. He starts with one and can have nine.
- **Too far.** Tap a ledge he can't reach and he slides down to the one before. Pawprints show what is near enough for the first few metres.
- **Loose ledges.** The orange stones crumble 1.75 seconds after he grabs them, unless his bum has moved on.
- **Goats.** They were there first, and butt him off.
- **Boulders.** From 22 m up. A red stripe shows where one will fall. It knocks him down a ledge and costs a sausage. All of him counts, so a long stretch is easier to hit.
- **The cloud.** It rises faster the higher he gets, and is never far behind. When it covers his bum, the climb is over.
- **Points.** 10 a metre, 25 a sausage and 100 at each flag.
- **Countries.** Pine woods, bare rock, snow, then the night sky above the clouds. They change at a flag every 40 m and go round again.
- **Keyboard.** Hold the arrows to push his paws about, and let go to grab.

The numbers are in `src/games/climb.ts`. Tests check that quicker hands climb higher, that mashing, greed and playing it safe do badly, and that even a dog with no sausages always has a way up.

## Playing offline

The first visit saves the whole site on the device (`src/sw.js`, filled in by `vite.config.ts`). It starts once the 3D engine has loaded, and saves the moving previews last. After that it opens and plays with no connection. `npm run test:offline` checks this on the built site. The dev server doesn't save anything.
