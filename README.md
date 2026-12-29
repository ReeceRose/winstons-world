# Winston's World

Games starring Winston, a chocolate and tan long-haired dachshund with a mohawk.

He also answers to Winstony, Tony, Tones and Ton.

- [Who Winston is and how to draw him](docs/WINSTON.md)
- [How Long Dog Run plays](docs/LONG-DOG-RUN.md)
- [How the code fits together](docs/ARCHITECTURE.md)

## Development

```sh
npm install
npm run dev      # play locally
npm run build    # type-check and build to dist/
```

## Mobile first

Phones are the main target, and desktop gets the same game with keyboard controls.

- Design for a phone held upright first, then check landscape and desktop.
- Everything must work by touch: swipes in Long Dog Run, taps in the garden.
- Long Dog Run lowers its resolution by itself if a phone can't keep up.
- The site can be added to a phone's home screen, where it opens full screen.

## Code

- `src/main.ts`: start screen, garden, dialogs, keyboard and swipe input
- `src/hub.ts`: the garden. Add a new game to `PLACES` and handle it in `enter()` in `main.ts`
- `src/run.ts`: Long Dog Run rules, course and camera. Tuning numbers are at the top
- `src/dog3d.ts`, `src/winston.ts`: Winston in 3D and 2D
- `src/save.ts`: treats, outfits and best score, stored in the player's browser
- `public/logo.svg`: the logo
