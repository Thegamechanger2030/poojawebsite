// Minimal PWA service worker enabling Home Screen install for Admin & Devotees.
// Always uses network-first so live Supabase & booking status never serve stale caches.
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(Promise.resolve());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', () => {
  // Pass through directly to network; no offline API caching so booking/payment state is always fresh.
});
