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
import { quiet } from './quiet.ts'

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
  await quiet(context)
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

/** Every way of stopping a run without losing it: each must reach the board. */
async function leaving(engine: string, browser: Browser) {
  const { context, page } = await visit(browser, 1280, 720)
  const saved = () => page.waitForResponse((r) => r.url().endsWith('/api/scores'))
  const check = async (how: string, response: ReturnType<typeof saved>, game: string) => {
    const r = await response
    assert.equal(r.status(), 200, `${how}: ${await r.text()}`)
    const { score } = await r.json() as { score: number }
    assert.ok(score > 0, how)
    await page.waitForFunction((g) => !JSON.parse(localStorage.getItem('winstons-world-board')!).unsent.some((e: any) => e.game === g), game)
    return score
  }
  const dog = async () => {
    await page.waitForFunction(() => document.body.dataset.scene === 'run' && Number(document.querySelector('#hud-score')!.textContent) > 20)
  }
  const surf = async () => {
    await page.click('#start-play'); await page.click('#g-cards button:has(strong:text-is("Surf Sausage"))')
    await surfing()
  }
  const surfing = () => page.waitForFunction(() => document.body.dataset.scene === 'game' && !document.querySelector('dialog[open]') && Number(document.querySelector('#g-hud b')!.textContent) > 10)

  // Without a name, the score waits for one.
  await surf()
  await page.keyboard.press('Escape'); await page.click('#g-paused .g-home')
  assert.equal(await page.textContent('#start-who'), 'Add your name to save your score')
  await page.click('#start-who')
  await page.fill('#player [name=dog]', 'Leaver')
  let sent = saved()
  await page.click('#player .primary')
  await check('named later', sent, 'surf-sausage')

  await surf()
  await page.keyboard.press('Escape'); sent = saved(); await page.click('#g-paused .g-garden')
  await check('Garden', sent, 'surf-sausage')
  await page.click('#home-logo')

  await surf()
  await page.keyboard.press('Escape'); sent = saved(); await page.click('#g-restart')
  await check('Start over', sent, 'surf-sausage')
  await surfing()
  sent = saved(); await page.reload()
  await check('page closed', sent, 'surf-sausage')
  await page.waitForSelector('body.ready')

  // Past the lesson, so that leaving counts.
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('winstons-world')!); s.best = 1; localStorage.setItem('winstons-world', JSON.stringify(s)) })
  await page.reload(); await page.waitForSelector('body.ready')
  await pickRun(page); await dog()
  await page.keyboard.press('Escape'); sent = saved(); await page.click('#pause .home')
  const score = await check('Home from Long Dog Run', sent, 'long-dog-run')
  // The board shows it straight away.
  await page.click('#start-boards')
  await page.selectOption('#board-games select', 'long-dog-run')
  await page.waitForSelector('#board .you')
  assert.equal(Number((await page.locator('#board .you td').last().textContent())!.replace(/\D/g, '')), score)
  await context.close()
  console.log(`✔ ${engine}: Home, Garden, Start over and closing the page all save the score`)
}

/** Seeds from a database that has since been wiped are swapped before they can spoil a run. */
async function forgotten(engine: string, browser: Browser) {
  const { context, page } = await visit(browser, 1280, 720)
  const swap = () => page.evaluate(() => {
    const b = JSON.parse(localStorage.getItem('winstons-world-board')!)
    for (const s of b.seeds) s.run = crypto.randomUUID()
    localStorage.setItem('winstons-world-board', JSON.stringify(b))
    return b.seeds.map((s: any) => s.run) as string[]
  })
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('winstons-world-board') ?? '{}').seeds?.length)
  const old = await swap()
  await page.reload(); await page.waitForSelector('body.ready')
  await page.waitForFunction((old) => { const { seeds } = JSON.parse(localStorage.getItem('winstons-world-board')!); return seeds.length >= old.length && !seeds.some((s: any) => old.includes(s.run)) }, old)
  await pickRun(page); await crash(page)
  await page.fill('#over [name=dog]', 'Fresh')
  await page.click('#over .who .primary')
  await page.waitForSelector('#over .rank')
  await context.close()
  console.log(`✔ ${engine}: seeds the server has forgotten are replaced`)
}

/** Walking about the garden by touch only opens a game when its button is pressed. */
async function garden(engine: string, browser: Browser) {
  const { context, page } = await visit(browser, 393, 852)
  const at = () => page.evaluate(() => { const { hub } = (window as any).dev; return { x: hub.x as number, near: hub.near?.id as string | undefined, scene: document.body.dataset.scene } })
  const settled = () => page.waitForFunction(() => Math.abs((window as any).dev.hub.v) < 0.01)
  await page.tap('#start-garden')
  await page.waitForFunction(() => document.body.dataset.scene === 'hub')
  await page.waitForTimeout(500)
  assert.equal((await at()).near, undefined)
  assert.equal(await page.isVisible('#prompt-go'), false)
  await shot(page, `${engine}-garden-1-open`)

  // Tap the Long Dog Run gate.
  await page.touchscreen.tap(375, 480)
  await page.waitForFunction(() => (window as any).dev.hub.near?.id === 'run')
  await settled(); await page.waitForTimeout(400)
  assert.deepEqual(await at().then(({ near, scene }) => ({ near, scene })), { near: 'run', scene: 'hub' })
  assert.equal(await page.isVisible('dialog[open]'), false)
  await shot(page, `${engine}-garden-2-gate`)

  // Hold to walk past several games, then let go.
  const { x } = await at()
  await page.mouse.move(370, 480); await page.mouse.down()
  await page.waitForFunction((x) => (window as any).dev.hub.x > x + 9, x)
  await page.mouse.up(); await settled()
  const stopped = await at()
  assert.equal(stopped.scene, 'hub')
  await page.waitForTimeout(400)
  assert.ok(Math.abs((await at()).x - stopped.x) < 0.1, 'he kept walking')
  // Holding him still must not make him jitter, or walk to the game beside him.
  await page.evaluate(() => { (window as any).dev.hub.x = 18.3 }); await page.waitForTimeout(1200)
  await page.mouse.move(196, 480); await page.mouse.down(); await page.waitForTimeout(900)
  assert.ok(Math.abs((await at()).x - 18.3) < 0.1, 'he wandered off')
  await page.mouse.up()

  await page.evaluate(() => (window as any).dev.hub.walkTo(12.7))
  await page.waitForFunction(() => (window as any).dev.hub.near?.id === 'snake')
  await page.tap('#prompt-go')
  await page.waitForFunction(() => document.body.dataset.scene === 'game')
  await context.close()
  console.log(`✔ ${engine}: the garden can be explored by touch`)
}

/** Treats and outfits follow the player, and stay behind when someone else signs in. */
async function pockets(engine: string, browser: Browser) {
  const email = `${engine}-treats@example.com`
  const has = (page: Page, text: string) => page.waitForFunction((t) => document.querySelector('#menu-treats')!.textContent === t, text)
  const join = async (page: Page, name: string, email: string) => {
    await page.click('#start-who')
    await page.fill('#player [name=dog]', name); await page.fill('#player [name=email]', email)
    await page.click('#player .primary')
    await page.waitForFunction((n) => document.querySelector('#start-who')!.textContent === `Playing as ${n}`, name)
  }
  const a = await visit(browser, 393, 852), b = await visit(browser, 393, 852)
  // A save from before treats were shared: 300 left after buying the party hat.
  await a.page.evaluate(() => localStorage.setItem('winstons-world', JSON.stringify({ treats: 300, owned: ['jumper', 'party'], worn: { head: 'party' } })))
  await a.page.reload(); await a.page.waitForSelector('body.ready')
  await has(a.page, '300 treats')
  const synced = a.page.waitForResponse((r) => r.url().endsWith('/api/treats') && r.ok())
  await join(a.page, 'Anna', email); await synced
  await join(b.page, 'Anna', email); await has(b.page, '300 treats')

  // Spend on one, and the other finds out.
  const bought = b.page.waitForResponse((r) => r.url().endsWith('/api/treats') && r.ok())
  await b.page.click('#start-wardrobe'); await b.page.click('.item:has-text("Santa hat")'); await bought
  await a.page.reload(); await a.page.waitForSelector('body.ready'); await has(a.page, '50 treats')
  await a.page.reload(); await a.page.waitForSelector('body.ready'); await has(a.page, '50 treats')
  await a.page.click('#start-wardrobe')
  assert.match(await a.page.textContent('.item:has-text("Santa hat")') ?? '', /Put on/)
  await a.page.click('#wardrobe-close')

  // Someone else in the family, then back again.
  await join(a.page, 'Ben', `other-${email}`); await has(a.page, '0 treats')
  assert.deepEqual(await a.page.evaluate(() => { const s = JSON.parse(localStorage.getItem('winstons-world')!); return [s.owned, s.worn] }), [['jumper'], {}])
  await join(a.page, 'Anna', email); await has(a.page, '50 treats')
  await a.context.close(); await b.context.close()
  console.log(`✔ ${engine}: treats and outfits follow the player`)
}

// Everything at once. Chromium needs its newer headless mode to draw with the GPU.
const started = Date.now()
const [blink, safari] = await Promise.all([chromium.launch({ channel: 'chromium' }), webkit.launch()])
await Promise.all([
  ...SIZES.flatMap(([w, h]) => [flow('chromium', blink, w, h), flow('webkit', safari, w, h)]),
  match('chromium', blink), match('webkit', safari),
  matchGarden('chromium', blink), matchGarden('webkit', safari),
  leaving('chromium', blink), leaving('webkit', safari),
  garden('chromium', blink), garden('webkit', safari),
  pockets('chromium', blink), pockets('webkit', safari),
  forgotten('chromium', blink), forgotten('webkit', safari),
  trouble('chromium', blink, 'down', (r) => r.abort()),
  trouble('chromium', blink, 'broken', (r) => r.fulfill({ status: 500, body: '<html>' })),
  trouble('webkit', safari, 'too slow to answer', () => {}),
])
assert.deepEqual(problems, [])
console.log(`Finished in ${Math.round((Date.now() - started) / 1000)} s`)
process.exit(0)
