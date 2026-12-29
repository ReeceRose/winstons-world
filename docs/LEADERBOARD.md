# Leaderboard

One shared leaderboard for every ranked game. Each game has a board for today and one for all time, showing the top 50 plus the player's own row.

## Players

There is no login. After their first run, players type a dog's name and, if they like, an email.

- With an email, the player's ID is a hash of it, made in the browser. The same email finds the same row on any device or in a private window. The email itself is never sent or saved.
- Without one, the ID is random and lives in that browser's storage.
- Adding an email later moves the scores to it. If the email already has a row, the two are joined and the better score on each board is kept.
- Changing from one email to another moves nothing, because it may be someone else in the family.
- Signing in, or opening a board, raises the bests shown on this device to match the player's scores. It never lowers them.
- The server hashes the ID again before storing it, and never sends it back.
- Nobody checks that an email belongs to the person typing it. Someone who knows a player's email could add scores to their row or rename it, but never lower a score.

## How a score is checked

The browser never sends a score that counts. It sends what the player did, and the server plays it again.

1. `POST /api/stash` issues seeds. Each works once and lasts seven days. Every device holds three for each game, topped up as they are used, so starting never waits and games played offline can still be ranked. On each visit the server also says which of the held seeds are no longer good, and they are replaced. (`POST /api/runs` issues one at a time, for older copies of the page.)
2. The game runs in fixed steps of 1/120 s (`src/leaderboard/replay.ts`) and records each input with its step number. Drawing blends between steps, so it is smooth on any screen.
3. `POST /api/scores` sends the inputs. The server replays them with the same rules, then uses up the seed and saves the score in one statement.

Runs wait in the browser until they can be sent, even if the page is closed. Only the best unsent run of each game is kept. They go when the page opens, when the connection returns, when a name is added, when a board is opened, and after any run that is left early.

## Runs that don't reach game over

Home, Garden and Start over count the run with the score it had. The page sends `left`, the step the player got to, and the server stops its replay there.

- When the page is hidden or closed, the run so far is noted in the browser. If the page never comes back, it is sent on the next visit.
- Without a name, the score waits and the start screen asks for one.
- Leaving during the first-run lesson counts for nothing, so the lesson is taught again.
- Big Ball's practice levels and taking turns at bowling or tennis are never ranked.
- Treats are only paid for runs played to the end.

If there is no seed, the game plays as normal and says the run isn't ranked. This stops made-up scores. It doesn't stop a program that plays the game well.

`GET /api/boards?game=` reads the boards, and `PUT /api/name` changes a name or adds an email.

## Limits

- 320 KB a request, and per-minute limits for each address and player. Addresses are stored only as a hash that changes every day, and cleared after about two days.
- Long Dog Run is ranked on its first 20 minutes, and garden games on their first 5 to 15.
- A run can't contain more play than the time since its seed was issued.
- Names are 2 to 16 characters and checked for rude words on the server.
- "Today" is the UTC day a score arrives.

## Most played

The game picker puts the most played games first, and the top one gets the big card. Every start counts, with or without a name, including levels and turns that aren't ranked. `POST /api/plays` adds to one number for each game and stores nothing about who played. Plays with no signal are sent later. The browser keeps the last totals it heard, and with none the picker uses its usual order.

## Treats and outfits

Treats and bought outfits follow the player to any device with the same email. What he is wearing is kept on each device.

- Each device reports every treat it has ever earned to `POST /api/treats`, never a balance. Treats left are everything earned on all devices, less the price of the outfits owned. Sending twice adds nothing, and devices can earn with no signal and catch up later.
- They are sent when the page opens or is returned to, when the connection returns, after a game, and after buying something.
- Two devices with no signal can spend the same treats. The player keeps both outfits and the count stops at 0.
- Changing from one email to another leaves the treats and outfits with the first. This needs a connection, so that nothing is lost.
- The server doesn't check that treats were earned. They only buy outfits.
- Changing a price in `src/items.ts` changes how many treats that outfit's owners have left.

## Adding a game

1. Describe it as a `RankedGame`, like `src/long-dog-run/ranked.ts`.
2. Add it to `LISTINGS` in `src/leaderboard/games.ts`. The database needs no change.
3. Call `prepare` and `take` to get a seed, play through a `Recording`, and call `showRank` when it ends.

Its rules must give the same result in every browser and in Node:

- Move on only in fixed steps, and take all randomness from the seed.
- Never sort with a random comparison. Browsers sort differently.
- Never use `Math.sin`, `cos`, `atan2`, `hypot`, `pow`, `exp` or `**` where it could affect a score. `src/leaderboard/exact.ts` has safe versions.
- Inputs must be whole numbers, so round touch positions before the rules see them.

**When a change could alter a score, raise the game's `version`.** Runs started before the deploy are then turned away politely instead of being replayed wrongly. `test/replay.test.ts` fails if this is forgotten.

## Database

Neon Postgres, project `winstons-world`, with one `main` branch. The tables are in `server/schema.sql`. The site needs two secrets on Vercel: `DATABASE_URL` and `LEADERBOARD_SECRET`.

`npm run dev`, `npm test` and `npm run test:browser` never touch it. They use a local Postgres (`server/local.ts`). The tests start with an empty one in memory. `npm run dev` keeps its own in `node_modules/.cache/leaderboard`; stop the server and delete that folder to start again.

To take a name off the board, delete its row from `players`. Its scores go with it. Treats are in `treats`, under the same `id_hash`.
