# Garden games

Twelve short games, played from the garden or from Play on the start screen. All work with one thumb. On a keyboard, use the arrow keys or WASD, and Space.

In the garden, tap a spot to walk there, or hold to keep walking. Stopping by a game shows its name and a Play button. Walking never opens a game by itself.

| Game | Controls | Rules |
| --- | --- | --- |
| **Sausage Snake** | Drag to steer | Sausages make him longer. Walls, buckets and his own body end it. Golden sausages vanish after 6 seconds |
| **Long Dog Park** | Drag to steer, hold Zoom (or Space) to dash | Grow longer than nine rival dogs. A nose that meets another dog's side turns into sausages. Dashing uses up length. The rivals are played by the computer, so it works offline |
| **Badger Patrol** | Tap a badger | A badger left alone takes a sausage. Helmets need two taps. Booping a hedgehog costs a sausage. The game ends when all 5 are gone |
| **Big Ball** | Hold where he should run | Nose the ball into the goal. 12 levels, up to 3 stars each for speed, or all 12 in a row as a cup run. Sausages make him hit harder and turn slower |
| **Sausage Bowling** | Drag to line up, flick to bowl, tap to turn sideways | Tenpin rules, ten frames. Winston is the ball. See below |
| **Garden Tennis** | Swipe as the ball reaches him | He runs to the ball himself. Early goes left, late goes right, and a faster swipe hits harder. Three misses end it. See below |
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

## Playing offline

The first visit saves the whole site on the device (`src/sw.js`, filled in by `vite.config.ts`). It starts once the 3D engine has loaded, and saves the moving previews last. After that it opens and plays with no connection. `npm run test:offline` checks this on the built site. The dev server doesn't save anything.
