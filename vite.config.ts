import { defineConfig } from 'vite'

// Link previews need an absolute image URL. Vercel provides the production host at build time.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
const site = host ? `https://${host}` : ''

export default defineConfig({
  plugins: [{ name: 'site-url', transformIndexHtml: (html) => html.replaceAll('__SITE__', site) }],
})
