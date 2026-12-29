# Winston's World

Browser games starring Winston, a long-haired dachshund. TypeScript, Three.js and Vite, with a leaderboard on Vercel Functions and Postgres.

## Commands

```sh
npm install
npm run dev          # play locally, with a local leaderboard
npm test             # play the rules with a bot, no browser needed
npm run test:browser # play the leaderboard flow in Chromium and WebKit
npm run test:offline # check offline play on the built site
npm run test:slow    # check loading on a poor signal on the built site
npm run build        # type-check and build to dist/
npm run previews     # film the game picker's clips
```

## Read first

- [Architecture](docs/ARCHITECTURE.md): how the code fits together, and the steps for adding a game
- [Long Dog Run](docs/LONG-DOG-RUN.md) and [garden games](docs/GARDEN-GAMES.md): controls and rules
- [Leaderboard](docs/LEADERBOARD.md): players, and how scores are checked
- [Winston](docs/WINSTON.md): read before drawing or changing him

Update the matching doc when behaviour changes.

## Mobile first

Phones are the main target, and desktop gets the same game with keyboard controls.

- Design for a phone held upright first, then check landscape and desktop.
- Everything must work by touch: swipes in Long Dog Run, taps in the garden.
- Long Dog Run lowers its resolution by itself if a phone can't keep up.
- The site can be added to a phone's home screen, where it opens full screen.

## Rules for the code

- Keep game rules free of drawing, sound, storage and browser code. The server replays them to check scores.
- Renderers read the rules' fields and never change them.
- Use `loader()` and `trouble()` for anything new that waits, so loading looks the same everywhere.

## Repository

- Work on `main`. Don't create branches unless asked.
- Commit or push only when asked.
- Winston's photos are personal. Never add them here.
- Keep `README.md` for players, with nothing technical in it.
