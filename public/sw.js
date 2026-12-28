// FITRANK service worker — cache des assets statiques uniquement, pour l'utilisation
// hors ligne. Aucune donnée utilisateur ne transite par le réseau : l'app est 100%
// locale (IndexedDB), donc rien de sensible n'est mis en cache ici.
const CACHE = 'fitrank-v1'

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/manifest.webmanifest', '/icon.svg'])).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== location.origin) return

  // Navigations : réseau d'abord, cache en secours (hors ligne).
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(() => caches.match(req).then((r) => r || caches.match('/'))))
    return
  }
  // Assets _next/static et public : cache d'abord (immuables / rarement modifiés).
  if (url.pathname.startsWith('/_next/static') || url.pathname === '/icon.svg' || url.pathname === '/manifest.webmanifest') {
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req).then((res) => {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put(req, copy))
            return res
          })
      )
    )
  }
  // Tout le reste (…/_next/data, etc.) : réseau direct, pas de cache.
})
