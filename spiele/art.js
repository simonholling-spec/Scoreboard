// Grafiken für beide Rennen: Pferde mit Fell- und Trikotfarbe, Holz, Rasen, Sand, Tribüne, Glühbirnen.
const load = n => { const i = new Image(); i.src = new URL(`art/${n}.webp`, import.meta.url).href; return i; };
export const tex = Object.fromEntries(["horse", "horse-mask", "lane", "turf", "dirt", "stand"].map(n => [n, load(n)]));
export const artReady = Promise.all(Object.values(tex).map(i => i.decode().catch(() => {})));
const ok = i => i.complete && i.naturalWidth > 0, CW = 384, CH = 264, N = 12;
const ANCHOR = [[163, 105], [160, 100], [161, 94], [161, 88], [162, 84], [163, 83], [164, 83], [165, 87], [166, 94], [166, 101], [165, 106], [164, 108]]; // Nummerndecke je Bild
export const COATS = ["#96542e", "#cd783c", "#4e362a", "#e1ded8", "#7a3a20", "#a98a68"];
const sheets = new Map();
function sheet(coat, silk) { // Fell und Trikot einmal einfärben, danach nur noch kopieren
  const key = coat + silk; if (sheets.has(key)) return sheets.get(key); if (!ok(tex.horse) || !ok(tex["horse-mask"])) return null;
  const c = document.createElement("canvas"); c.width = CW * 4; c.height = CH * 3; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(tex["horse-mask"], 0, 0); const m = g.getImageData(0, 0, c.width, c.height).data; g.clearRect(0, 0, c.width, c.height); g.drawImage(tex.horse, 0, 0);
  const im = g.getImageData(0, 0, c.width, c.height), p = im.data, hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), a = hex(coat), b = hex(silk);
  for (let i = 0; i < p.length; i += 4) if (p[i + 3]) { const k = m[i + 1] / 255, j = m[i] / 255; for (let q = 0; q < 3; q++) p[i + q] *= (1 - k + k * a[q]) * (1 - j + j * b[q]); }
  const o = document.createElement("canvas"); o.width = c.width; o.height = c.height; o.getContext("2d").putImageData(im, 0, 0); if (sheets.size > 12) sheets.delete(sheets.keys().next().value); sheets.set(key, o); return o;
}
// x = Körpermitte, y = Boden, s = Größe (1 = 100 Einheiten hoch mit Jockey), ph = Galopp in Schritten (1 = ein voller Sprung)
export function drawHorse(g, x, y, s, coat, silk, ph, { flip, fall, nr, shadow = 1 } = {}) {
  const sh = sheet(coat, silk); if (!sh) return; const f = ((Math.floor(ph * N) % N) + N) % N, k = s * 100 / 182, [ax, ay] = ANCHOR[f];
  if (shadow) { g.fillStyle = `rgba(20,10,4,${.13 * shadow})`; for (const q of [1, .82, .6]) { g.beginPath(); g.ellipse(x, y, 66 * s * q, 8.5 * s * q, 0, 0, 7); g.fill(); } }
  g.save(); g.translate(x, y); if (flip) g.scale(-1, 1); if (fall) { g.translate(-10 * s, 6 * s); g.rotate(.34); } g.scale(k, k); g.imageSmoothingQuality = "high"; g.drawImage(sh, (f % 4) * CW, Math.floor(f / 4) * CH, CW, CH, -166, -207, CW, CH);
  if (nr) { g.translate(ax - 166 - 11, ay - 207 + 2); if (flip) g.scale(-1, 1); g.font = "800 17px Alegreya, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#1a1210"; g.fillText(nr, 0, 0); } g.restore();
}
export function tile(g, img, x, y, w, h, off = 0, tw = 256, th = 128) { if (!ok(img)) return; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); for (let yy = y; yy < y + h; yy += th) for (let xx = x - ((off % tw) + tw) % tw; xx < x + w; xx += tw) g.drawImage(img, xx, yy, tw + .5, th + .5); g.restore(); }
// Glühbirnen als fertige Bildchen, spart Rechenzeit gegenüber echten Schatten
const mk = on => { const c = document.createElement("canvas"); c.width = c.height = 96; const g = c.getContext("2d"), r = (x, y, a, b, s) => { const q = g.createRadialGradient(x, y, a, x, y, b); s.forEach(([o, c]) => q.addColorStop(o, c)); return q; };
  if (on) { g.fillStyle = r(48, 48, 6, 48, [[0, "rgba(255,206,92,.85)"], [.35, "rgba(255,170,50,.32)"], [1, "rgba(255,150,30,0)"]]); g.fillRect(0, 0, 96, 96); }
  g.fillStyle = "#3a2410"; g.beginPath(); g.arc(48, 48, 15.5, 0, 7); g.fill(); g.fillStyle = r(45, 44, 1, 14, on ? [[0, "#fffef2"], [.5, "#fff0b0"], [1, "#ffbd3d"]] : [[0, "#e9b566"], [.55, "#a86f2a"], [1, "#5e3a14"]]); g.beginPath(); g.arc(48, 48, 13, 0, 7); g.fill(); g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.ellipse(43, 42, 3.4, 2.2, -.7, 0, 7); g.fill(); return c; };
const B = [mk(false), mk(true)];
export const bulb = (g, x, y, on, r = 3.6) => { const q = r * 96 / 26; g.drawImage(B[on ? 1 : 0], x - q / 2, y - q / 2, q, q); };
export const brass = (g, x0, y0, x1, y1) => { const q = g.createLinearGradient(x0, y0, x1, y1); [[0, "#fff0b8"], [.18, "#d9a441"], [.42, "#7d5417"], [.6, "#f3cf74"], [.8, "#b07c26"], [1, "#5d3c0e"]].forEach(a => q.addColorStop(...a)); return q; };
export const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
