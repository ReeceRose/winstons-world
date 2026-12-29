/**
 * Builds the site and opens it on a poor signal: `npm run test:slow`.
 * Checks that something useful always shows, and that every failure can be recovered from.
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium, webkit, type Browser, type Page } from 'playwright'
import { build, preview } from 'vite'
import { quiet } from './quiet.ts'

const shots = process.env.SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const outDir = mkdtempSync(join(tmpdir(), 'winston-'))
await build({ logLevel: 'error', build: { outDir } })
const server = await preview({ build: { outDir }, preview: { port: 0 }, logLevel: 'error' })
const site = server.resolvedUrls!.local[0]
const shot = async (page: Page, name: string) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png` }) }
const MAIN = '**/assets/index-*.js', ENGINE = '**/assets/three-*.js'

async function open(browser: Browser, width = 393, height = 852) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, serviceWorkers: 'block' })
  await quiet(context)
  const page = await context.newPage()
  page.setDefaultTimeout(30_000)
  page.on('pageerror', (e) => { throw e })
  return page
}
/** Holds a file back until it is called. */
async function hold(page: Page, url: string) {
  let release = () => {}
  const held = new Promise<void>((done) => (release = done))
  await page.route(url, async (r) => { await held; await r.continue() })
  return release
}
const pick = (page: Page, name: string) => page.click(`#g-cards button:has(strong:text-is("${name}"))`)

const chrome = await chromium.launch({ channel: 'chromium' })

{
  // About 400 kbit/s, with a long wait for every request.
  const page = await open(chrome), cdp = await page.context().newCDPSession(page), got: string[] = []
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 50_000, uploadThroughput: 25_000 })
  // Checking that a saved copy is still good costs a few hundred bytes. Only count real downloads.
  const urls = new Map<string, string>()
  cdp.on('Network.requestWillBeSent', (e) => void urls.set(e.requestId, new URL(e.request.url).pathname))
  cdp.on('Network.loadingFinished', (e) => { if (e.encodedDataLength > 2000) got.push(urls.get(e.requestId) ?? '') })
  const began = Date.now(), at = () => `${((Date.now() - began) / 1000).toFixed(1)} s`
  await page.goto(site, { waitUntil: 'commit' })
  await page.waitForSelector('#arriving .loader')
  console.log(`✔ 400 kbit/s: the start screen shows after ${at()}`)
  await page.waitForFunction(() => Number(getComputedStyle(document.documentElement).getPropertyValue('--done')) > 0.4)
  await page.waitForTimeout(300)
  await shot(page, 'slow-start')
  await page.click('#start-play'); await pick(page, 'Sausage Snake')
  await page.waitForSelector('#loading[open] .loader.measured')
  await page.waitForTimeout(400)
  await shot(page, 'slow-game')
  await page.waitForFunction(() => document.body.dataset.scene === 'game')
  assert.equal(await page.locator('dialog[open]').count(), 0)
  console.log(`✔ 400 kbit/s: a game picked early starts after ${at()}`)
  const js = got.filter((f) => f.endsWith('.js'))
  assert.ok(js.length >= 4)
  assert.equal(new Set(js).size, js.length, `Downloaded twice: ${js}`)
  assert.ok(!got.some((f) => f.endsWith('.mp4')), 'Previews were downloaded before the game')
  await page.context().close()
}

for (const [engine, browser] of [['chromium', chrome], ['webkit', await webkit.launch()]] as const) {
  {
    const page = await open(browser), release = await hold(page, MAIN)
    await page.goto(site, { waitUntil: 'commit' })
    await page.click('#start-play')
    // WebKit won't take a picture while a script is on its way.
    if (engine === 'chromium') await shot(page, 'before-script')
    release()
    await page.waitForSelector('#g-games[open]')
    console.log(`✔ ${engine}: a tap before the script arrives still counts`)
    await page.context().close()
  }
  {
    const page = await open(browser)
    await page.route(MAIN, (r) => r.abort())
    await page.goto(site, { waitUntil: 'commit' })
    await page.waitForSelector('#arriving .trouble')
    await page.waitForFunction(() => document.querySelector('#arriving')!.getAnimations().every((a) => a.playState === 'finished'))
    await shot(page, `${engine}-no-script`)
    await page.unroute(MAIN)
    await page.click('#arriving .trouble button')
    await page.waitForSelector('body.ready')
    console.log(`✔ ${engine}: recovers when the main script fails`)
    await page.context().close()
  }
  {
    const page = await open(browser)
    let tries = 0
    await page.route(ENGINE, (r) => (++tries < 3 ? r.abort() : r.continue()))
    await page.goto(site)
    await page.waitForSelector('body.ready')
    assert.ok(tries >= 3)
    console.log(`✔ ${engine}: tries a dropped download again by itself`)
    await page.context().close()
  }
  {
    const page = await open(browser)
    await page.route(ENGINE, (r) => r.abort())
    await page.goto(site)
    await page.click('#start-garden')
    await page.waitForSelector('#loading[open] .trouble')
    await shot(page, `${engine}-failed`)
    await page.click('#loading-cancel')
    await page.waitForSelector('#arriving .trouble')
    await page.unroute(ENGINE)
    const release = await hold(page, ENGINE)
    await page.click('#start-garden')
    await page.waitForSelector('#loading[open] .loader')
    await page.click('#loading-cancel')
    release()
    await page.waitForSelector('body.ready')
    await page.waitForTimeout(300)
    assert.equal(await page.evaluate(() => document.body.dataset.scene), 'start')
    await page.click('#start-garden')
    await page.waitForFunction(() => document.body.dataset.scene === 'hub')
    console.log(`✔ ${engine}: a failure can be tried again, and cancelling really cancels`)
    await page.context().close()
  }
  {
    const page = await open(browser), release = await hold(page, '**/api/boards*')
    await page.goto(site)
    await page.click('#start-boards')
    await page.waitForSelector('#board-list .loader')
    await page.waitForTimeout(500)
    await shot(page, `${engine}-scores`)
    release()
    await page.waitForSelector('#board-list > p')
    console.log(`✔ ${engine}: scores use the same loader`)
    await page.context().close()
  }
}

for (const [w, h] of [[320, 568], [667, 375], [1280, 720]] as const) {
  const page = await open(chrome, w, h)
  await hold(page, ENGINE)
  await page.goto(site)
  await page.waitForTimeout(600)
  const clash = await page.evaluate(() => {
    const a = document.querySelector('#arriving')!.getBoundingClientRect()
    return ['#menu', '#start h1'].filter((s) => { const b = document.querySelector(s)!.getBoundingClientRect(); return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom })
  })
  await shot(page, `start-${w}x${h}`)
  assert.deepEqual(clash, [], `The loader covers something at ${w}x${h}`)
  await page.context().close()
}
console.log('✔ the loader fits every screen')
process.exit(0)
