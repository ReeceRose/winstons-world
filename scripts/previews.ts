/**
 * Films every game for the game picker: `npm run previews`, or `npm run previews ball surf` for some of them.
 * Run it again after changing how a game looks. Needs ffmpeg.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const GAMES = ['run', 'bowl', 'tennis', 'drop', 'walk', 'climb', 'park', 'snake', 'badger', 'ball', 'fetch', 'leaf', 'pool', 'bath', 'beach', 'surf'] as const
const OUT = 'src/previews', FPS = 30, SECONDS = 3.4
const asked = process.argv.slice(2), list = GAMES.filter((g) => !asked.length || asked.includes(g))

const server = await createServer({ server: { port: 0, hmr: false }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({ channel: 'chromium' })
mkdirSync(OUT, { recursive: true })

async function shoot(id: (typeof GAMES)[number]) {
  const wide = id === 'run' || id === 'bowl', [w, h] = wide ? [960, 420] : [800, 450]
  let frames: string[] | undefined
  for (let seed = 1; !frames && seed <= 12; seed++) {
    const page = await browser.newPage({ viewport: { width: 960, height: wide ? 420 : 540 }, deviceScaleFactor: 2 })
    // Time only moves when film() says so, and luck is the same every time.
    await page.addInitScript(`{
      let queue = [], s = ${seed} * 7919
      window.requestAnimationFrame = (f) => queue.push(f)
      window.pump = (now) => { const due = queue; queue = []; for (const f of due) f(now) }
      Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32 }
    }`)
    await page.route('**/api/**', (r) => r.abort())
    await page.goto(server.resolvedUrls!.local[0])
    await page.waitForSelector('body.ready')
    frames = await page.evaluate(async ([id, w, h, s, fps, path]) => (await import(path)).film(id, w, h, s, fps), [id, w, h, SECONDS, FPS, '/scripts/bots.ts'] as const)
      .catch((e: Error) => { console.log(`  ${id}, try ${seed}: ${e.message.split('\n')[0]}`); return undefined }) as string[] | undefined
    await page.close()
  }
  if (!frames) throw new Error(`Couldn’t film ${id}`)
  const dir = mkdtempSync(join(tmpdir(), 'preview-'))
  frames.forEach((f, i) => writeFileSync(join(dir, `${String(i).padStart(4, '0')}.jpg`), Buffer.from(f.split(',')[1], 'base64')))
  const ff = (...args: string[]) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args])
  ff('-framerate', String(FPS), '-i', join(dir, '%04d.jpg'), '-an', '-c:v', 'libx264', '-preset', 'veryslow', '-crf', wide ? '32' : '29', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${OUT}/${id}.mp4`)
  ff('-i', join(dir, '0000.jpg'), '-c:v', 'libwebp', '-quality', '80', `${OUT}/${id}.webp`)
  if (process.env.SHOTS) ff('-i', join(dir, '%04d.jpg'), '-vf', `select='not(mod(n,17))',scale=480:-1,tile=6x1`, '-frames:v', '1', `${process.env.SHOTS}/${id}.png`)
  rmSync(dir, { recursive: true })
  console.log(`✔ ${id}: ${frames.length} frames, ${Math.round(statSync(`${OUT}/${id}.mp4`).size / 1024)} KB`)
}
// Three at a time.
const queue = [...list]
await Promise.all([1, 2, 3].map(async () => { for (let id; (id = queue.shift()); ) await shoot(id) }))
process.exit(0)
