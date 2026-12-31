// Keeps a copy of the app so it opens with no signal. The version changes whenever a file does.
const NAME = 'heirloom-', VERSION = NAME + '9d0545ae';
const FILES = ['./', './demo.js', './icons/apple-touch-icon.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/icon.svg', './img/alasdair.webp', './img/angus.webp', './img/antonio.webp', './img/bea.webp', './img/brigid.webp', './img/callum.webp', './img/catriona.webp', './img/con.webp', './img/crew.webp', './img/dance.webp', './img/duncan.webp', './img/halvor.webp', './img/hector.webp', './img/horta.webp', './img/inga.webp', './img/iris.webp', './img/isobel.webp', './img/jessie.webp', './img/joaquim.webp', './img/keepers.webp', './img/kitchen.webp', './img/launch.webp', './img/ledger.webp', './img/light.webp', './img/liv.webp', './img/lofoten.webp', './img/log.webp', './img/manuel.webp', './img/maren.webp', './img/mick.webp', './img/model.webp', './img/morag.webp', './img/neil.webp', './img/nora.webp', './img/olav.webp', './img/ole.webp', './img/plan.webp', './img/rosa.webp', './img/rowan.webp', './img/signe.webp', './img/tessa.webp', './img/ticket.webp', './img/tobermory.webp', './img/together.webp', './img/wilf.webp', './img/yard.webp', './index.html', './manifest.webmanifest'];
addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => skipWaiting())));
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith(NAME) && n !== VERSION).map((n) => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.mode === 'navigate') return e.respondWith(fetch(e.request).catch(() => caches.match(e.request).then((hit) => hit || caches.match('./'))));
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request)));
});
