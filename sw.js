// Saves everything the app needs on the phone, so it opens without internet.
// Change CACHE when any file other than index.html changes.
const CACHE = 'oven-2';
const LIB = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
const FONT = 'https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600&family=Jost:wght@500;600&display=swap';
const SHELL = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  // Ask the site itself, not the browser's short-term copy, so an update is never half old.
  await c.addAll([...SHELL.map(u => new Request(u, { cache: 'reload' })), LIB]);
  // The lettering is nice to have: the app still works if this part fails.
  try {
    const css = await fetch(FONT, { mode: 'cors' });
    const files = [...(await css.clone().text()).matchAll(/url\((https:[^)]+)\)/g)].map(m => m[1]);
    await c.put(FONT, css);
    await c.addAll([...new Set(files)]);
  } catch {}
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('oven-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (e.request.mode === 'navigate') return e.respondWith(page(e.request));
  e.respondWith(caches.match(e.request, { ignoreVary: true }).then(hit => hit || fetch(e.request)));
});

// The newest page if the internet answers within 3 seconds, otherwise the saved one.
async function page(req) {
  const c = await caches.open(CACHE), saved = await c.match('./');
  const fresh = fetch(req.url, { cache: 'no-cache' }).then(async r => { if (r.ok) await c.put('./', r.clone()); return r.ok || !saved ? r : saved; });
  if (!saved) return fresh;
  return Promise.race([fresh, new Promise(r => setTimeout(r, 3000, saved))]).catch(() => saved);
}
