/* Service worker: aplikasi tetap terbuka walau internet putus.
   File aplikasi diambil dari server dulu (supaya selalu versi terbaru), kalau gagal pakai simpanan. */
const CACHE = 'toko-v205';
const FILES = ['./', 'index.html', 'styles.css', 'config.js', 'manifest.json', 'bt-icon-192.png', 'bt-icon-512.png', 'bt-apple-icon.png',
  'js/core.js', 'js/srch.js', 'js/logic.js', 'js/p-dashboard.js', 'js/p-pos.js', 'js/p-pricelist.js', 'js/p-products.js', 'js/p-merge.js', 'js/p-inventory.js', 'js/p-umur.js', 'js/p-stoksup.js', 'js/p-purchases.js', 'js/p-pesan.js', 'js/p-eceran.js', 'js/p-kk.js', 'js/p-laba.js',
  'js/p-finance.js', 'js/p-cekkas.js', 'js/p-loan.js', 'js/p-customers.js', 'js/p-marketing.js', 'js/p-team.js', 'js/p-ops.js', 'js/p-reports.js', 'js/p-bulan.js', 'js/p-rekap.js', 'js/p-selisih.js', 'js/p-jam.js', 'js/p-panduan.js', 'js/p-settings.js', 'js/p-staff.js', 'js/p-receive.js', 'js/p-ocr.js', 'js/p-control.js', 'js/p-kasbon.js', 'js/p-antar.js', 'js/p-mutasi.js', 'js/p-impor.js', 'js/p-setor.js', 'js/demo.js', 'js/start.js'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // Firebase & Google tidak di-cache di sini
  e.respondWith(
    fetch(new Request(e.request.url, { cache: 'no-cache' })).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
