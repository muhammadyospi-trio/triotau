/* =====================================================================
   FILE: sw.js  —  "PEKERJA LATAR BELAKANG" (Service Worker)
   - Ada internet  : selalu ambil versi terbaru dari server (maks. 3 detik),
                     lalu simpan salinannya.
   - Tanpa internet: pakai salinan tersimpan, jadi aplikasi tetap terbuka.
   Data (POST ke Apps Script) tidak pernah disimpan di sini.
   Setiap kali kamu mengubah file aplikasi, naikkan angka VERSI.
   ===================================================================== */
const VERSI = 'dp-v4';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'config.js', 'manifest.webmanifest',
  'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  // cache: 'reload' = abaikan salinan lama di browser, ambil langsung dari server
  e.waitUntil(caches.open(VERSI)
    .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSI).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return; // permintaan data (POST) selalu ke server
  const url = new URL(req.url);
  const font = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);

  // Huruf (font): jarang berubah -> pakai simpanan dulu
  if (font) {
    e.respondWith(caches.open(VERSI).then((cache) => cache.match(req).then((hit) => hit ||
      fetch(req).then((res) => { cache.put(req, res.clone()); return res; }))));
    return;
  }
  if (url.origin !== location.origin) return;

  // File aplikasi: utamakan versi terbaru dari server, simpanan hanya cadangan
  e.respondWith((async () => {
    const cache = await caches.open(VERSI);
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 3000);
      const res = await fetch(req, { cache: 'no-cache', signal: ctl.signal });
      clearTimeout(t);
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: true });
      return hit || (await cache.match('./')) || Response.error();
    }
  })());
});
