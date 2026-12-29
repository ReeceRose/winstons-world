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
      name: 'local-leaderboard',
      configureServer: (server) => leaderboard(server.middlewares),
      configurePreviewServer: (server) => leaderboard(server.middlewares),
    },
  ],
})
