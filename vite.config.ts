import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import type { Connect } from 'vite'
import { defineConfig } from 'vite'

// Link previews need an absolute image URL. Vercel provides the production host at build time.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
const site = host ? `https://${host}` : ''

/** Runs the API beside the site on this machine. The database is empty each time unless given a folder. */
async function leaderboard(middlewares: Connect.Server, dir?: string) {
  const { localApi, respond } = await import('./server/local.ts')
  const { api } = await localApi(dir)
  middlewares.use((req, res, next) => {
    if (req.url?.startsWith('/api/')) respond(api, req, res).catch(next)
    else next()
  })
}

export default defineConfig({
  // Three.js has its own file, so changing a game doesn't mean downloading it again.
  build: { chunkSizeWarningLimit: 700, rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }] } } } },
  plugins: [
    { name: 'site-url', transformIndexHtml: (html) => html.replaceAll('__SITE__', site) },
    {
      // Puts the styles in the page, so one small download is enough to show the start screen. Lists the 3D
      // engine's files there too, and every file of this build in the service worker for playing offline.
      name: 'offline',
      apply: 'build',
      generateBundle: {
        order: 'post',
        handler(_, bundle) {
          const page = bundle['index.html']
          if (page?.type !== 'asset') throw new Error('No index.html in the build')
          let html = String(page.source)
          const swap = (from: string | RegExp, to: string) => {
            const next = html.replace(from, () => to)
            if (next === html) throw new Error(`Not found in index.html: ${from}`)
            html = next
          }
          for (const [f, css] of Object.entries(bundle)) if (css.type === 'asset' && f.endsWith('.css')) {
            swap(new RegExp(`<link rel="stylesheet"[^>]*${f}">`), `<style>${css.source}</style>`)
            delete bundle[f]
          }
          const engine = Object.values(bundle).flatMap((c) => (c.type === 'chunk' && !c.isEntry ? [[`/${c.fileName}`, Buffer.byteLength(c.code)]] : []))
          swap('id="files">[]<', `id="files">${JSON.stringify(engine)}<`)
          page.source = html

          const built = Object.keys(bundle).filter((f) => /\.(js|woff2|webp|mp4)$/.test(f))
          const kept = readdirSync('public').filter((f) => f !== 'og.png' && !f.startsWith('.'))
          const hash = createHash('sha256').update(built.join()).update(html).update(readFileSync('src/sw.js'))
          for (const f of kept) hash.update(readFileSync(`public/${f}`))
          const list = (files: string[]) => JSON.stringify(files.map((f) => `/${f}`)), clip = (f: string) => f.endsWith('.mp4')
          const source = readFileSync('src/sw.js', 'utf8').replace('__VERSION__', hash.digest('hex').slice(0, 12))
            .replace('__FILES__', list(['', ...built.filter((f) => !clip(f)), ...kept])).replace('__CLIPS__', list(built.filter(clip)))
          this.emitFile({ type: 'asset', fileName: 'sw.js', source })
        },
      },
    },
    {
      name: 'local-leaderboard',
      // `npm run dev` keeps its scores. The browser tests and scripts, which turn hot reloading off, start empty.
      configureServer: (server) => leaderboard(server.middlewares, server.config.server.hmr === false ? undefined : `${server.config.root}/node_modules/.cache/leaderboard`),
      configurePreviewServer: (server) => leaderboard(server.middlewares),
    },
  ],
})
