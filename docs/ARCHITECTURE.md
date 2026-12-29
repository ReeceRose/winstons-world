# Architecture

A TypeScript site built by Vite, plus a few small Vercel Functions for the leaderboard. Progress is stored in the player's browser, treats and outfits are shared between their devices, and the games work without the server.

| Path | Job |
| --- | --- |
| `src/main.ts` | Screens, dialogs, keyboard and swipe input |
| `src/hub.ts` | The garden's rules: where Winston is and what he is next to |
| `src/chatter.ts` | What Winston says on the start screen and in the garden, and when |
| `src/picker.ts`, `src/previews/` | The game picker, and the clips it plays |
| `src/loader.ts` | The loading picture, and downloading the 3D engine |
| `src/items.ts` | The outfits and their prices |
| `src/games/pay.ts` | What each garden game's treats are worth |
| `src/reward.ts` | The treats earned, on the game over screens |
| `src/save.ts`, `src/audio.ts` | Saved progress, and synthesised sounds and music |
| `src/long-dog-run/sim.ts` | The rules. No drawing, sound, storage or browser code |
| `src/long-dog-run/view.ts` | What the game needs from a renderer |
| `src/long-dog-run/three/` | The Three.js renderer |
| `src/long-dog-run/index.ts` | Joins rules, renderer, sound and saving |
| `src/games/*.ts` | The rules of each garden game, on the shared base in `rules.ts` |
| `src/games/three/` | Their scenes, on the shared `stage.ts`. Three.js is allowed here too |
| `src/games/play.ts` | Joins a garden game's rules, scene, input, sound and dialogs |
| `src/leaderboard/` | Recording and replaying runs, the list of ranked games, and the leaderboard screens |
| `api/`, `server/` | The [leaderboard](LEADERBOARD.md)'s server and tables |
| `scripts/` | Films the clips for the game picker |
| `test/` | Tests that play the game without a browser |

## How a frame works

`main.ts` passes input to the game, then calls `update(dt)` and `draw(dt)`. Long Dog Run's rules always move in steps of 1/120 s, so a run can be replayed, and drawing blends between the last two. The rules report what happened ("crash", "splash") through one `emit` callback. The renderer reads the rules' fields and never changes them.

## The start screen

The start screen is the game itself. One `LongDogRun` lives for the whole visit: at home Winston poses, Play gives it fresh rules, and the camera swings round behind him. Outfits are changed on the same dog.

## Loading on a poor signal

- The build puts the styles inside `index.html`, so the logo, menu and loader show after one small download. A tap on the menu before the main script arrives is remembered.
- `loader.ts` downloads the 3D engine with progress, and tries again when it stalls or drops. Every game shares that one download.
- `go()` in `main.ts` opens every game and the garden. It shows the loading screen if there is anything to wait for, with Cancel, and Try again after a failure.
- Use `loader()` and `trouble()` for anything new that waits, so loading looks the same everywhere.
- `vercel.json` lets browsers keep built files for good. Their names change when they do.

`npm run test:slow` checks all of this on the built site.

## Two Winstons

`three/dog.ts` builds the same dog at two levels of detail. The start screen, garden and crash close-up use `hero`, with hundreds of sculpted locks of hair and richer shading. Runs use `game`, with clean, simple shapes that read well at speed. The view swaps them while the camera is moving and he is small on screen.

We tried a strand-by-strand fur effect. It looked scruffy and hid his likeness, so it was removed.

## Themes

`three/sky.ts` sets the light for each stretch and blends between them. `three/town.ts` and `three/props.ts` hold three versions of everything, in the order autumn, dusk, snow. Each thing picks its version from where it stands on the street, so new scenery appears in the distance and moves towards you.

## Why Three.js

It is the most widely used 3D library on the web and is released often, so help, examples and fixes are easy to find. Checked in December 2026:

- **Babylon.js** and **PlayCanvas** are fuller game engines, with physics and editors this game does not need.
- **React Three Fiber** is Three.js inside React. It adds a layer without helping a small arcade game.
- **Three.js's WebGPU renderer** is worth another look later. The curved road in `three/toon.ts` would need rewriting for it.

## Swapping the 3D library

1. Make a folder beside `three/` that exports a `createView` matching `CreateView` in `view.ts`, and a garden matching `GardenView` in `src/hub.ts`.
2. Change those two imports in `long-dog-run/index.ts`.

The rules, input, sound, saving and tests stay as they are. The 3D models are built in code with Three.js, so they would need rebuilding. That is the bulk of the work.

## Adding a game

1. Write its rules in `src/games/`, extending `Rules`, and add them to `list.ts`.
2. Write its scene in `src/games/three/`, extending `Stage`, and add it to `index.ts` there.
3. Add an entry to `PLACES` in `src/hub.ts`, and something to look at in `three/garden.ts`.
4. Test the rules in `test/garden-games.test.ts`. A bot that plays many seeded runs is a good way to prove a course is fair.
5. Teach a bot to play it in `scripts/bots.ts`, add it to the list in `scripts/previews.ts`, then run `npm run previews` with its ID to film its card. Film again after changing how a game looks.
