// Offline: κρατά τα αρχεία της εφαρμογής. Αλλαγή σε αρχείο → ανέβασε το VERSION.
const VERSION = 'ee-v3';
const FILES = [
  './', 'index.html', 'style.css', 'app.js', 'calc.js', 'manifest.webmanifest',
  ...[400, 600, 700, 800].flatMap((w) => [`fonts/manrope-greek-${w}.woff2`, `fonts/manrope-latin-${w}.woff2`]),
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Πρώτα το δίκτυο (για να παίρνει τις νέες εκδόσεις), αλλιώς η αποθήκη (offline).
// cache:'no-cache' = ρωτά πάντα τον server· αλλιώς το GitHub Pages (max-age=600) δίνει την παλιά έκδοση για 10′.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request.url, { cache: 'no-cache' })
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html'))),
  );
});
