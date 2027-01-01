// Cache only the offline toolkit and immutable public assets. Never store pages, sessions or API responses.
const bucket = 'eugene-offline-6.2.0_Beta_Ultra'
const files = [
  '/offline.html',
  '/symbol.svg','/favicon.svg','/eugene-96.png',
  '/qr.js',
  '/icon192.png',
  '/icon512.png',
]
self.addEventListener('install', (event) =>
  event.waitUntil(caches.open(bucket).then((cache) => cache.addAll(files))),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith('eugene-offline-') && key !== bucket)
          await caches.delete(key)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (event) => {
  const req = event.request,
    u = new URL(req.url)
  if (
    req.method !== 'GET' ||
    u.origin !== location.origin ||
    u.pathname.startsWith('/api/')
  )
    return
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(() => caches.match('/offline.html')))
  } else if (files.includes(u.pathname) && !u.search) {
    event.respondWith(caches.match(req).then((r) => r || fetch(req)))
  }
})
