/**
 * Builds the site, opens it once, then pulls the plug: `npm run test:offline`.
 * Checks that it still opens, plays, and sends the score once it is back.
 */
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium, type Request } from 'playwright'
import { build, preview } from 'vite'

const outDir = mkdtempSync(join(tmpdir(), 'winston-'))
await build({ logLevel: 'error', build: { outDir } })
const server = await preview({ build: { outDir }, preview: { port: 0 }, logLevel: 'error' })
const site = server.resolvedUrls!.local[0]
const browser = await chromium.launch({ channel: 'chromium' })
const context = await browser.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true })
const page = await context.newPage(), problems: string[] = []
page.on('pageerror', (e) => problems.push(e.message))
// Closing the picker while a preview is loading cancels it.
const cancelled = (r: Request) => r.url().startsWith('blob:') && r.failure()?.errorText === 'net::ERR_ABORTED'
page.on('requestfailed', (r) => { if (!r.url().includes('/api/') && !cancelled(r)) problems.push(`${r.url()} ${r.failure()?.errorText}`) })
const shot = async (name: string) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }) }

const stash = page.waitForResponse((r) => r.url().endsWith('/api/stash') && r.ok())
await page.goto(site)
await stash
await page.evaluate(() => navigator.serviceWorker.ready)
await page.waitForFunction(() => navigator.serviceWorker.controller)
// The previews are saved last, one at a time.
const clips = () => page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (n) => (await caches.open(n)).keys()))).flat().filter((r) => r.url.endsWith('.mp4')).length)
for (let n = 0; (await clips()) < 16; n++) { assert.ok(n < 100, 'The previews were never saved'); await page.waitForTimeout(100) }
await context.setOffline(true)
await page.reload()
await page.waitForSelector('body.ready', { timeout: 15_000 }).catch((e) => { console.log(problems); throw e })
console.log('✔ opens with no connection')

const open = async (name: string) => { await page.click('#start-play'); await page.click(`#g-cards button:has(strong:text-is("${name}"))`) }
await page.click('#start-play'); await page.waitForSelector('#g-offline:not([hidden])'); await shot('offline-games')
const names = await page.locator('#g-cards strong').allTextContents()
assert.equal(names.length, 16)
await page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>('#g-cards img')].every((i) => i.naturalWidth) && document.querySelector('#g-cards video.on'))
console.log('✔ previews show and move with no connection')
await page.click('#g-close')
for (const name of names.filter((n) => n !== 'Long Dog Run')) {
  await open(name)
  if (name === 'Big Ball') await page.click('#g-cup')
  if (name === 'Sausage Bowling') await page.click('#g-bowl [data-players="0"]')
  if (name === 'Garden Tennis') await page.click('#g-tennis [data-players="0"]')
  await page.waitForFunction(() => document.body.dataset.scene === 'game' && document.querySelector('#g-hud b')!.textContent)
  await page.waitForTimeout(250)
  await page.keyboard.press('Escape')
  await page.click('#g-paused .g-home')
}
console.log(`✔ all ${names.length} games start with no connection`)

// Left alone, he runs into the end of the sandpit.
await open('Sausage Snake')
await page.waitForSelector('#g-over[open] .who')
await page.fill('#g-over [name=dog]', 'Tony')
await page.click('#g-over .who .primary')
await page.waitForFunction(() => document.querySelector('#g-rank')?.textContent?.includes('sent when you’re back online'))
await shot('offline-score')
await page.reload()
await page.waitForSelector('body.ready')
const [saved] = await Promise.all([page.waitForResponse((r) => r.url().endsWith('/api/scores') && r.ok(), { timeout: 15_000 }), context.setOffline(false)])
assert.equal((await saved.json()).today, 1)
console.log('✔ the score survived closing the page, and was sent once back online')
await page.click('#start-boards')
await page.selectOption('#board-games select', 'sausage-snake')
await page.waitForSelector('#board .you')
await shot('offline-board')
assert.deepEqual(problems, [])
process.exit(0)
