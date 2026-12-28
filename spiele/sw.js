// Offline-Betrieb: beim ersten Öffnen wird alles gespeichert. Bei Änderungen VERSION hochzählen.
const VERSION = "kr-13";
const SPIELE = ["korken", "sjoel", "golf", "feuer", "stopp", "tablett", "carbid", "finger", "auktion", "bombe", "strand", "faehre", "teufel", "schulden", "koffer", "meier", "klappe", "flasche", "spion", "zeig", "eis", "derby", "rennen", "absturz"];
const FILES = ["./","index.html","style.css","config.js","core.js","bild.js","karte.js","spiele.js","blatt.js","zaehl.js","platz.js","net.js","crew.js","tisch.js","main.js","discs.js","art.js",...["horse","horse-mask","lane","turf","dirt","stand"].map(n => `art/${n}.webp`),"manifest.webmanifest","icon-180.png","icon-192.png","icon-512.png",
  "vendor/qrcode.js","vendor/barlow-condensed-latin-800-italic.woff2","vendor/rye.woff2","vendor/barlow-latin-500-normal.woff2","vendor/barlow-latin-700-normal.woff2",
  ...SPIELE.flatMap(g => [`games/${g}.js`])];
self.addEventListener("install", e => e.waitUntil(
  caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, {cache:"reload"})))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("kr-") && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, {ignoreSearch:true})).then(r => r || fetch(e.request)));
});
