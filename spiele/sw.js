// Offline-Betrieb: beim ersten Öffnen wird alles gespeichert. Bei Änderungen VERSION hochzählen.
const VERSION = "kr-5";
const FILES = ["./","index.html","style.css","config.js","core.js","net.js","main.js","discs.js","art.js",...["horse","horse-mask","lane","turf","dirt","stand"].map(n => `art/${n}.webp`),"manifest.webmanifest","icon-180.png","icon-192.png","icon-512.png",
  "vendor/matter.min.js","vendor/qrcode.js","vendor/lilita.woff2","vendor/rye.woff2","vendor/figtree.woff2",
  ...["korken","cornhole","bombe","stopp","turm","tablett","finger","reihen","eis","rennen","derby","absturz","koffer","kurz","teufel","schulden"].map(g => `games/${g}.js`)];
self.addEventListener("install", e => e.waitUntil(
  caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, {cache:"reload"})))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("kr-") && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, {ignoreSearch:true})).then(r => r || fetch(e.request)));
});
