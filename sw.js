/* =====================================================================
   FILE: sw.js  —  "PEKERJA LATAR BELAKANG" (Service Worker)
   Menyimpan tampilan aplikasi di HP supaya terbuka instan,
   bahkan saat sinyal lemah. Data tetap diambil langsung dari server.
   Setiap kali kamu mengubah file aplikasi, naikkan angka VERSI.
   ===================================================================== */
const VERSI = 'dp-v1';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'config.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSI).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSI).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return; // permintaan data (POST) selalu ke server
  const url = new URL(req.url);
  const lokal = url.origin === location.origin;
  const font = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!lokal && !font) return;

  // Tampilkan versi tersimpan dulu (instan), sambil memperbarui di belakang layar
  e.respondWith(caches.open(VERSI).then((cache) => cache.match(req).then((hit) => {
    const jaringan = fetch(req).then((res) => {
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
      return res;
    }).catch(() => hit);
    return hit || jaringan;
  })));
});
