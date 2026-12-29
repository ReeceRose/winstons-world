// Saves every file of one version of the site. The build fills in VERSION and FILES.
const VERSION = '__VERSION__', FILES = __FILES__
const NAME = `winston-${VERSION}`

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((n) => n.startsWith('winston-') && n !== NAME).map((n) => caches.delete(n)))).then(() => self.clients.claim()))
})

/** The newest page if the network answers quickly, or the saved one. */
async function page(request) {
  const kept = await caches.match('/', { cacheName: NAME, ignoreVary: true })
  const late = new Promise((done) => setTimeout(done, 2500))
  const fresh = fetch(request).then((r) => (r.ok || !kept ? r : kept), () => kept ?? Response.error())
  return (await Promise.race([fresh, late])) ?? kept ?? fresh
}
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  // Scores always go to the server.
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return
  if (e.request.mode === 'navigate') return url.pathname === '/' ? e.respondWith(page(e.request)) : undefined
  // Built files never change under the same name, so the saved copy is always right.
  e.respondWith(caches.match(e.request, { cacheName: NAME, ignoreSearch: true, ignoreVary: true }).then((kept) => kept ?? fetch(e.request)))
})
