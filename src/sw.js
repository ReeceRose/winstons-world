// Saves every file of one version of the site. The build fills in VERSION, FILES and CLIPS.
const VERSION = '__VERSION__', FILES = __FILES__
/** The moving previews. Nice to have, so they come last and may be missing. */
const CLIPS = __CLIPS__
const NAME = `winston-${VERSION}`

/** Built files never change under the same name, so any copy will do, even an older version's. */
const built = (f) => f.startsWith('/assets/')
async function keep(cache, f) {
  if (await cache.match(f, { ignoreVary: true })) return
  const had = built(f) && (await caches.match(f, { ignoreVary: true }))
  if (had) await cache.put(f, had)
  else await cache.add(new Request(f, { cache: built(f) ? 'default' : 'reload' }))
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(NAME).then((c) => Promise.all(FILES.map((f) => keep(c, f)))))
})
async function tidy() {
  const mine = await caches.open(NAME)
  for (const f of CLIPS) {
    const had = await caches.match(f, { ignoreVary: true })
    if (had) await mine.put(f, had)
  }
  const old = (await caches.keys()).filter((n) => n.startsWith('winston-') && n !== NAME)
  await Promise.all(old.map((n) => caches.delete(n)))
  await self.clients.claim()
}
self.addEventListener('activate', (e) => e.waitUntil(tidy()))

/** One at a time, leaving room for anything the player is waiting for. The next visit carries on from here. */
async function saveClips() {
  const c = await caches.open(NAME)
  for (const f of CLIPS) await keep(c, f)
}
self.addEventListener('message', (e) => { if (e.data === 'clips') e.waitUntil(saveClips().catch(() => {})) })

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
  // The saved copy of a built file is always right.
  e.respondWith(caches.match(e.request, { cacheName: NAME, ignoreSearch: true, ignoreVary: true }).then((kept) => kept ?? fetch(e.request)))
})
