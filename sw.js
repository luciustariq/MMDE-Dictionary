// WortTrek service worker — offline support with silent background updates.
// Bump VERSION on every release so devices fetch fresh files.
const VERSION = "0.3"
const CACHE = "worttrek-" + VERSION
const FONT_CACHE = "worttrek-fonts"

const APP_SHELL = [
  "./",
  "index.html",
  "app.js",
  "style.css",
  "manifest.json",
  "data/verben.json",
  "data/nomen.json",
  "data/adjektive.json",
  "data/andere.json",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon.png"
]

// Install: download everything fresh (bypass HTTP cache) and activate at once
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(APP_SHELL.map(url => new Request(url, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  )
})

// Activate: remove old versions, take control of open pages
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(k => k.startsWith("worttrek-") && k !== CACHE && k !== FONT_CACHE)
        .map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

// Fetch: cache-first for speed, refresh in the background (stale-while-revalidate)
self.addEventListener("fetch", event => {
  const req = event.request
  if (req.method !== "GET") return
  const url = new URL(req.url)

  // Google Fonts: runtime cache so Myanmar text still renders offline
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(staleWhileRevalidate(req, FONT_CACHE))
    return
  }

  if (url.origin !== self.location.origin) return

  // Page navigations: serve cached index.html when offline
  if (req.mode === "navigate") {
    event.respondWith(
      staleWhileRevalidate(new Request("index.html"), CACHE)
        .catch(() => caches.match("index.html"))
    )
    return
  }

  event.respondWith(staleWhileRevalidate(req, CACHE))
})

function staleWhileRevalidate(req, cacheName) {
  return caches.open(cacheName).then(cache =>
    cache.match(req, { ignoreSearch: true }).then(cached => {
      const network = fetch(req)
        .then(res => {
          if (res && (res.ok || res.type === "opaque")) cache.put(req, res.clone())
          return res
        })
        .catch(() => cached)
      return cached || network
    })
  )
}
