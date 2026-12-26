// Funciona sin conexión y escribe los avisos del bufón en el propio teléfono: el servidor sólo toca la puerta.
const V = 'arcas-44', SHELL = ['./', 'img/castillo-0.json', 'css/app.css', 'manifest.webmanifest', 'icons/icon-192.png', ...['ui', 'engine', 'sim', 'jester', 'studies', 'demo', 'store', 'notify', 'world', 'art'].map(f => `js/${f}.js`),
  ...['grenze-gotisch-latin-500-normal', 'grenze-gotisch-latin-700-normal', 'alegreya-latin-400-normal', 'alegreya-latin-500-normal', 'alegreya-latin-700-normal'].map(f => `fonts/${f}.woff2`),
  ...['madera', 'borde', 'moneda', 'sillar', 'portada', 'suelo-base1', 'suelo-base2', 'molino', 'establo', 'mercado', 'botica', 'monasterio', 'prestamista', 'salon0', 'salon1', 'salon2', 'salon3', 'cofre0', 'cofre1', 'cofre2', 'cofre3', 'cofre4', 'otro0', 'i-mapa', 'i-libro', 'i-martillo', 'i-gorro', 'i-mas', 'i-monedas', 'i-piedra', 'i-antorcha'].map(f => `img/${f}.webp`),
  ...['burla', 'risa', 'carcajada', 'alarma', 'sorpresa', 'aplauso', 'serio', 'aburrido', 'enojo', 'llanto'].map(f => `img/bufon-${f}.webp`),
  ...['rey', 'reina'].flatMap(q => ['sereno', 'contento', 'risa', 'orgullo', 'preocupado', 'triste', 'llanto', 'enojo', 'asombro', 'cansado'].map(f => `img/${q}-${f}.webp`))];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('arcas-') && k !== V).map(k => caches.delete(k)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  const page = e.request.mode === 'navigate', key = page && /(\/|index\.html)$/.test(u.pathname) ? './' : e.request, fixed = /\.(webp|png|woff2|json)$/.test(u.pathname);
  e.respondWith((async () => {
    const c = await caches.open(V), hit = await c.match(key); if (fixed && hit) return hit;
    try { const r = await fetch(e.request, fixed ? {} : { cache: 'no-cache', signal: AbortSignal.timeout(4000) }); if (r.ok) e.waitUntil(c.put(key, r.clone())); return r.ok || !hit ? r : hit; } catch (x) { if (hit) return hit; throw x; }
  })());
});
const brief = () => new Promise(ok => { const q = indexedDB.open('arcas', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onerror = () => ok(null); q.onsuccess = () => { const db = q.result, g = db.transaction('kv').objectStore('kv').get('brief'); g.onsuccess = () => { ok(g.result); db.close(); }; g.onerror = () => { ok(null); db.close(); }; }; });
self.addEventListener('push', e => e.waitUntil((async () => {
  const b = await brief(), d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, done = b?.date === day, L = b ? done ? b.done : b.pending : ['El libro de hoy está en blanco, Majestad. ¿Compró algo?'];
  await self.registration.showNotification(done ? 'El bufón tomó nota' : 'El bufón pregunta', { body: L[(d.getDate() + d.getMonth()) % L.length], icon: 'icons/icon-192.png', tag: 'bufon', lang: 'es', data: done ? './' : './?anotar' });
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); const url = new URL(e.notification.data || './', self.registration.scope).href; e.waitUntil(clients.matchAll({ type: 'window' }).then(w => w[0] ? w[0].navigate(url).then(c => c?.focus()) : clients.openWindow(url))); });
