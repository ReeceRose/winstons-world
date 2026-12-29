/**
 * Plays the whole leaderboard flow in real browsers: `npm run test:browser`.
 * It starts its own copy of the site with an empty database in memory.
 */
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium, webkit, type Browser, type Page } from 'playwright'
import { createServer } from 'vite'
import { again } from '../monkey.ts'
import { replay } from '../../src/leaderboard/replay.ts'
import type { GameId } from '../../src/games/list.ts'
import { RANKED } from '../../src/games/ranked.ts'
import { longDogRun } from '../../src/long-dog-run/ranked.ts'

const shots = process.env.SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const SIZES = [[320, 568], [393, 852], [667, 375], [1280, 720]] as const

const server = await createServer({ server: { port: 0, hmr: false }, logLevel: 'error' })
await server.listen()
const site = server.resolvedUrls!.local[0]

const problems: string[] = []
let visitors = 0
type Handler = Parameters<Page['route']>[1]
async function visit(browser: Browser, width: number, height: number, api?: Handler) {
  // Each visitor has their own address, so they don't share a rate limit.
  const extraHTTPHeaders = { 'x-forwarded-for': `10.0.0.${++visitors}` }
  const context = await browser.newContext({ extraHTTPHeaders, viewport: { width, height }, hasTouch: width < 1000, reducedMotion: 'reduce' })
  const page = await context.newPage()
  page.setDefaultTimeout(30_000)
  page.on('pageerror', (e) => problems.push(e.message))
  if (api) await page.route('**/api/**', api)
  await page.goto(site)
  await page.waitForSelector('body.ready')
  return { context, page }
}
const shot = async (page: Page, name: string) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png` }) }

const pickRun = async (page: Page) => { await page.click('#start-play'); await page.click('#g-cards button:has(strong:text-is("Long Dog Run"))') }
/** Presses a few keys, then lets him crash. */
async function crash(page: Page) {
  for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowUp']) {
    await page.waitForTimeout(150)
    await page.keyboard.press(key)
  }
  await page.waitForSelector('#over[open]')
}
/** Everything in an open dialog that sticks out of the screen sideways, or a main button that is off screen. */
const spill = (page: Page, button: string) => page.evaluate((button) => {
  const d = document.querySelectorAll('dialog[open]'), dialog = d[d.length - 1], b = document.querySelector(button)!.getBoundingClientRect()
  return { sideways: dialog.scrollWidth > dialog.clientWidth, button: b.bottom <= innerHeight && b.top >= 0 && b.right <= innerWidth }
}, button)

/** Play, crash, enter a name, see the rank, open the boards, then come back in a private window. */
async function flow(engine: string, browser: Browser, w: number, h: number) {
  const name = `${engine}-${w}x${h}`, email = `${name}@example.com`
  const { context, page } = await visit(browser, w, h)
  await shot(page, `${name}-1-start`)
  assert.equal(await page.textContent('#start-who'), 'Add your name')
  const fits = await page.evaluate(() => {
    const box = (q: string) => document.querySelector(q)!.getBoundingClientRect()
    return { bottom: box('#start-who').bottom <= innerHeight, logo: box('#start h1').bottom <= box('#menu').top }
  })
  assert.deepEqual(fits, { bottom: true, logo: true }, `${name}: start screen`)

  // Play, crash, enter a name, see the rank.
  await pickRun(page)
  await crash(page)
  await page.waitForSelector('#over .who')
  await shot(page, `${name}-2-name`)
  assert.deepEqual(await spill(page, '#again'), { sideways: false, button: true }, `${name}: game over`)
  await page.fill('#over [name=dog]', 'sh1t')
  await page.click('#over .who .primary')
  await page.waitForSelector('#over .hint.bad')
  assert.equal(await page.isEnabled('#again'), true)
  await page.fill('#over [name=dog]', `Ton ${engine.slice(0, 2)}${w}`)
  await page.fill('#over [name=email]', email)
  const [sent, answer] = await Promise.all([
    page.waitForRequest('**/api/scores'), page.waitForResponse((r) => r.url().endsWith('/api/scores') && r.ok()), page.click('#over .who .primary'),
  ])
  await page.waitForSelector('#over .rank')
  assert.match(await page.textContent('#over .rank') ?? '', /^You’re #\d+ today$/)
  await shot(page, `${name}-3-rank`)
  assert.ok(!JSON.stringify(sent.postDataJSON()).includes('@'), 'the email left the browser')

  // What the browser showed, what the server saved, and a replay here in Node.
  const shown = Number((await page.textContent('#over-score'))!.replace(/\D/g, '')), saved = await answer.json() as { score: number }
  assert.equal(saved.score, shown, `${name}: score`)

  // Run again, without being asked again.
  if (w === 393) {
    await page.click('#again')
    await crash(page)
    await page.waitForSelector('#over .rank')
  }

  // The boards.
  await page.click('#over .link')
  await page.waitForSelector('#board .you')
  await shot(page, `${name}-4-board`)
  assert.deepEqual(await spill(page, '#board-close'), { sideways: false, button: true }, `${name}: board`)
  await page.click('#board-all')
  assert.equal(await page.locator('#board .you').count(), 1)
  await page.click('#board-who')
  await page.waitForSelector('#player[open]')
  await shot(page, `${name}-5-player`)
  await page.fill('#player [name=dog]', 'Winstony')
  await page.click('#player .primary')
  await page.waitForFunction(() => document.querySelector('#board .you')?.textContent?.includes('Winstony'))
  const best = await page.locator('#board .you td').last().textContent()
  await context.close()

  // A new private window with the same email is the same player.
  const later = await visit(browser, w, h)
  await later.page.click('#start-who')
  await later.page.fill('#player [name=dog]', 'Tony')
  await later.page.fill('#player [name=email]', ` ${email.toUpperCase()} `)
  await later.page.click('#player .primary')
  await later.page.waitForFunction(() => document.querySelector('#start-who')?.textContent === 'Playing as Tony')
  await shot(later.page, `${name}-6-named`)
  const bestHere = () => later.page.evaluate(() => JSON.parse(localStorage.getItem('winstons-world')!).best as number)
  assert.equal(await bestHere(), Number(best!.replace(/\D/g, '')), `${name}: best came along`)
  await later.page.click('#start-boards')
  await later.page.waitForSelector('#board .you')
  assert.equal(await later.page.locator('#board .you td').last().textContent(), best, `${name}: same row`)
  await later.context.close()
  console.log(`✔ ${name}: play, name, rank, boards, rename, new private window`)
}

/** A bot's long runs, recorded in this browser and replayed in Node. */
async function match(engine: string, browser: Browser) {
  const { context, page } = await visit(browser, 393, 852)
  const runs = await page.evaluate(async () => {
    const load = (path: string) => import(/* @vite-ignore */ path)
    const { botRun } = await load('/test/bot.ts')
    return [11, 12, 13, 14, 15, 16].map((seed) => {
      const { sim, inputs } = botRun(seed, 4000, seed % 2 === 1, true)
      return { seed, inputs, raw: sim.score as number, metres: sim.d as number, detail: sim.lengthCm(sim.longest) as number }
    })
  })
  for (const r of runs) {
    const setup = r.seed % 2, again = replay(longDogRun, r.seed, setup, r.inputs)
    const run = longDogRun.start(r.seed, setup)
    let next = 0, due = r.inputs[0][0]
    for (let step = 0; !run.over; step++) {
      while (next < r.inputs.length && due === step) { run.input(r.inputs[next].slice(1)); due += r.inputs[++next]?.[0] ?? 0 }
      run.step()
    }
    // Not just the rounded score: every last decimal place.
    assert.deepEqual([run.sim.score, run.sim.d, again?.score, again?.detail], [r.raw, r.metres, Math.floor(r.raw), r.detail], `${engine} seed ${r.seed}`)
  }
  console.log(`✔ ${engine}: 6 long runs match Node exactly`)
  await context.close()
}

/** Every garden game, played in this browser and replayed in Node. */
async function matchGarden(engine: string, browser: Browser) {
  const { context, page } = await visit(browser, 393, 852), ids = Object.keys(RANKED) as GameId[]
  const runs = await page.evaluate(async (ids) => {
    const load = (path: string) => import(/* @vite-ignore */ path)
    const { monkeyRun } = await load('/test/monkey.ts')
    return ids.flatMap((id) => [21, 22, 23].map((seed) => ({ id, seed, ...monkeyRun(id, seed, 90) })))
  }, ids)
  for (const r of runs) {
    const b = again(r.id, r.seed, r.inputs, r.steps, r.over)
    assert.deepEqual([b.score, b.detail, b.raw], [r.score, r.detail, r.raw], `${engine} ${r.id} seed ${r.seed}`)
  }
  console.log(`✔ ${engine}: ${ids.length} garden games match Node exactly`)
  await context.close()
}

/** Whatever happens to the leaderboard, the game carries on. */
async function trouble(engine: string, browser: Browser, how: string, api: Handler) {
  const { context, page } = await visit(browser, 320, 568, api)
  await pickRun(page)
  await crash(page)
  assert.match(await page.textContent('#over-rank') ?? '', /Not ranked/)
  // Well under the 10 seconds a request is given, even on a busy machine.
  const from = Date.now()
  await page.click('#again')
  await page.waitForFunction(() => document.body.dataset.scene === 'run' && !document.querySelector('dialog[open]'))
  assert.ok(Date.now() - from < 5000, `${how}: Run again was held up`)
  await context.close()
  console.log(`✔ ${engine}: plays normally with the leaderboard ${how}`)
}

// Everything at once. Chromium needs its newer headless mode to draw with the GPU.
const started = Date.now()
const [blink, safari] = await Promise.all([chromium.launch({ channel: 'chromium' }), webkit.launch()])
await Promise.all([
  ...SIZES.flatMap(([w, h]) => [flow('chromium', blink, w, h), flow('webkit', safari, w, h)]),
  match('chromium', blink), match('webkit', safari),
  matchGarden('chromium', blink), matchGarden('webkit', safari),
  trouble('chromium', blink, 'down', (r) => r.abort()),
  trouble('chromium', blink, 'broken', (r) => r.fulfill({ status: 500, body: '<html>' })),
  trouble('webkit', safari, 'too slow to answer', () => {}),
])
assert.deepEqual(problems, [])
console.log(`Finished in ${Math.round((Date.now() - started) / 1000)} s`)
process.exit(0)
