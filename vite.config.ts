import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import type { Connect } from 'vite'
import { defineConfig } from 'vite'

// Link previews need an absolute image URL. Vercel provides the production host at build time.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
const site = host ? `https://${host}` : ''

/** Runs the API beside the site on this machine, with an empty database each time. */
async function leaderboard(middlewares: Connect.Server) {
  const { localApi, respond } = await import('./server/local.ts')
  const { api } = await localApi()
  middlewares.use((req, res, next) => {
    if (req.url?.startsWith('/api/')) respond(api, req, res).catch(next)
    else next()
  })
}

export default defineConfig({
  plugins: [
    { name: 'site-url', transformIndexHtml: (html) => html.replaceAll('__SITE__', site) },
    {
      // Lists every file of this build in the service worker, which saves them for playing offline.
      name: 'offline',
      apply: 'build',
      generateBundle: {
        order: 'post',
        handler(_, bundle) {
          const built = Object.keys(bundle).filter((f) => /\.(js|css|woff2)$/.test(f))
          const kept = readdirSync('public').filter((f) => f !== 'og.png' && !f.startsWith('.'))
          const hash = createHash('sha256').update(built.join()).update(readFileSync('index.html'))
          for (const f of kept) hash.update(readFileSync(`public/${f}`))
          const source = readFileSync('src/sw.js', 'utf8').replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(['/', ...built, ...kept].map((f) => (f === '/' ? f : `/${f}`))))
          this.emitFile({ type: 'asset', fileName: 'sw.js', source })
        },
      },
    },
    {
      name: 'local-leaderboard',
      configureServer: (server) => leaderboard(server.middlewares),
      configurePreviewServer: (server) => leaderboard(server.middlewares),
    },
  ],
})
