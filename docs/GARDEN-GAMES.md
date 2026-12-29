# Garden games

Eleven short games, played from the garden or from Play on the start screen. All work with one thumb. On a keyboard, use the arrow keys or WASD, and Space.

| Game | Controls | Rules |
| --- | --- | --- |
| **Sausage Snake** | Drag to steer | Sausages make him longer. Walls, buckets and his own body end it. Golden sausages vanish after 6 seconds |
| **Long Dog Park** | Drag to steer, hold Zoom (or Space) to dash | Grow longer than nine rival dogs. A nose that meets another dog's side turns into sausages. Dashing uses up length. The rivals are played by the computer, so it works offline |
| **Badger Patrol** | Tap a badger | A badger left alone takes a sausage. Helmets need two taps. Booping a hedgehog costs a sausage. The game ends when all 5 are gone |
| **Big Ball** | Hold where he should run | Nose the ball into the goal. 12 levels, up to 3 stars each for speed, or all 12 in a row as a cup run. Sausages make him hit harder and turn slower |
| **Sausage Bowling** | Drag to line up, flick to bowl, tap to turn sideways | Tenpin rules, ten frames. Winston is the ball. See below |
| **Fetch!** | Flick up to throw, drag to steer | 6 throws. Points are metres run: ×3 before it bounces, ×2 after one bounce. Leave it lying and a gull takes it |
| **Leaf Pile Leap** | Hold, let go to leap, hold in the air to flip | Land in the pile. The middle and clean flips score more. Three misses end it |
| **Paddling Pool Splash** | Tap as the ring closes | Taps play the tune. Runs of 10 raise the multiplier, up to ×4 |
| **Bath Escape** | Hold where he should run | Reach the back door unseen. Hiding under a table only works if all of him fits. Three baths end it |
| **Beach Day** | Hold and scrub to dig | The sniff meter gets warmer near treasure. Finding all of it pushes the tide back. Crabs nip |
| **Surf Sausage** | Slide to lean | Leaning hard wobbles the board. Longer is steadier but slower to turn. Ramps let him spin |

Beach finds appear on the treasure shelf at the left end of the garden. There are 10 to collect.

Every game earns treats for the wardrobe and has a [leaderboard](LEADERBOARD.md). For Big Ball, only cup runs are ranked, and for Sausage Bowling, only games alone. Each game's entry is in `src/games/ranked.ts`.

## Sausage Bowling

- **Flick.** He follows the shape the finger drew, so a curve changes the angle he meets the pins at, not where. A curve into the gap beside the front pin is the best way to a strike.
- **Turn sideways.** Tap while he slides. He covers most of the lane, which clears splits, but he drags and stops short if it is too early.
- **Keyboard.** Arrows line him up. Hold Space to choose the power, with left or right held to curve. Space again turns him sideways.
- **Taking turns.** Two to four players share one device. Each is a Winston in a different outfit, named after one of his nicknames. These games earn treats but don't count towards bests or the leaderboard.

The numbers that decide how pins fall are at the top of `src/games/bowl.ts`. Tests check that strikes stay hard and splits stay possible.

## Playing offline

The first visit saves the whole site on the device (`src/sw.js`, filled in by `vite.config.ts`). It starts once the 3D engine has loaded, and saves the moving previews last. After that it opens and plays with no connection. `npm run test:offline` checks this on the built site. The dev server doesn't save anything.
