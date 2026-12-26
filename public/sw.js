// Minimal offline shell for Evoforge PDF Studio. Stale-while-revalidate for
// same-origin GETs; everything else (POST, cross-origin, Range requests)
// passes through untouched. Cache name is bumped on every release so a stale
// bundle can't outlive its source.
const CACHE = 'evoforge-shell-v0.4.0'
const SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/robots.txt',
  '/llms.txt',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  // Range requests (pdf.js can issue them for its own worker's partial loads)
  // must not touch the cache — a 206 would be re-served as a 200 from cache
  // and corrupt rendering.
  if (req.headers.get('range')) return

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req)
      const networked = fetch(req)
        .then((res) => {
          if (res.ok && res.status === 200) cache.put(req, res.clone()).catch(() => {})
          return res
        })
        .catch(() => cached)
      return cached || networked
    }),
  )
})
