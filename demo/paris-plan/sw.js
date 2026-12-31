// This app moved to ../pocket-trip/. This clears the old offline copy and then removes itself.
addEventListener('install', () => skipWaiting());
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('paris-plan-')).map((n) => caches.delete(n)))).then(() => registration.unregister())));
