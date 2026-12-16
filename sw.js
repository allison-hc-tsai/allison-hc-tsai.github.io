// 離線快取：第一次打開時把網頁和地圖存進手機，之後沒網路也能開
const CACHE = 'allison-money-v1';
const FILES = [
  './',
  './index.html',
  './manifest.json',
  'https://code.highcharts.com/maps/highmaps.js',
  'https://code.highcharts.com/mapdata/custom/world.topo.json',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(FILES.map((f) => c.add(f).catch(() => null)))));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;                       // 同步上傳不經過快取
  const url = new URL(req.url);
  if (url.hostname.includes('google')) return;             // Google 試算表同步一律走網路

  if (url.hostname === 'code.highcharts.com') {            // 地圖：先用手機裡的
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res;
    })));
    return;
  }
  // 網頁本身：有網路就拿最新版，沒網路就用手機裡的
  e.respondWith(fetch(req).then((res) => {
    const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res;
  }).catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html'))));
});
