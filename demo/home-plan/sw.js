// Keeps a copy of the app so it opens with no signal. The version changes whenever a file does.
const NAME = 'home-plan-demo-', VERSION = NAME + '7670e700';
const FILES = ['./', './demo-data.js', './demo.js', './icon-180.png', './icon-192.png', './icon-32.png', './icon-512.png', './icon.svg', './index.html', './manifest.webmanifest', './themes.js'];
addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => skipWaiting())));
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith(NAME) && n !== VERSION).map((n) => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.mode === 'navigate') return e.respondWith(fetch(e.request).catch(() => caches.match(e.request).then((hit) => hit || caches.match('./'))));
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request)));
});
