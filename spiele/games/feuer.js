import { sfx, rnd, pick, rankBy } from "../core.js";
import { plaetze } from "../platz.js";
// Leuchtfeuer: Der Strahl dreht sich, dann kommt Nebel. Tippen, wenn er einen treffen müsste. Je länger man wartet, desto mehr zählt es.
const TAU = Math.PI * 2, diff = (a, b) => Math.abs(((a - b) % TAU + TAU * 1.5) % TAU - Math.PI);
export const points = (deg, turn) => (deg <= 5 ? 5 : deg <= 11 ? 3 : deg <= 21 ? 2 : deg <= 38 ? 1 : 0) * turn;
export async function play(ctx) {
  const ps = ctx.players, R = 5, pts = new Map(ps.map(p => [p, 0])), cv = ctx.canvas(), { g, W, H } = cv, C = [W / 2, H / 2]; let ang = 0, om = 0, fog = 0, live = false, tapAt = new Map(), reveal = 0, start = 0, msg = "", sub = "";
  const { z } = plaetze(ctx, q => { if (!live || tapAt.has(q)) return; const total = Math.abs(ang - start), turn = Math.min(3, Math.floor(total / TAU) + 1); tapAt.set(q, { a: ang, turn }); q.set("on", "✓", ""); q.e.replaceChildren(q.e.firstChild); sfx.tap(); }); for (const q of z) q.a = Math.atan2(q.y * H - C[1], q.x * W - C[0]);
  const show = () => ctx.scores(ps.map(p => ({ p, v: pts.get(p) }))), T = (t, x, y, s, c = "#fff") => { g.font = `${s}px Sansita`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 6; g.strokeStyle = "#0c2358"; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); }; let lastPass = 0;
  const beam = (a, al, w = .13, col = "255,226,160") => { const q = g.createRadialGradient(...C, 20, ...C, H * .56); q.addColorStop(0, `rgba(${col},${al})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.beginPath(); g.moveTo(...C); g.arc(...C, H * .6, a - w, a + w); g.fill(); };
  ctx.loop((dt, t) => {
    ang += om * dt; if (om && Math.floor(Math.abs(ang - start) / TAU) !== lastPass) { lastPass = Math.floor(Math.abs(ang - start) / TAU); sfx.tick(live ? 520 : 800); }
    g.fillStyle = "#0c2358"; g.fillRect(0, 0, W, H); g.strokeStyle = "rgba(134,169,218,.28)"; g.lineWidth = 2; for (let r = 60; r < H * .6; r += 44) { g.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU, q = r + Math.sin(i * 1.7 + t / 700 + r) * 3; g.lineTo(C[0] + Math.cos(a) * q, C[1] + Math.sin(a) * q); } g.stroke(); }
    if (om || reveal) beam(ang, .95 * (1 - fog)); if (fog > 0) for (let i = 0; i < 9; i++) { const a = i * .7 + t / 5000 * (i % 2 ? 1 : -1), r = 50 + i * 26, x = C[0] + Math.cos(a) * r, y = C[1] + Math.sin(a) * r, q = g.createRadialGradient(x, y, 5, x, y, 115); q.addColorStop(0, `rgba(196,212,234,${.3 * fog})`); q.addColorStop(1, "rgba(196,212,234,0)"); g.fillStyle = q; g.fillRect(x - 115, y - 115, 230, 230); }
    if (reveal) for (const q of z) { const m = tapAt.get(q); if (!m) continue; g.strokeStyle = q.p.color; g.lineWidth = 6; g.lineCap = "round"; g.beginPath(); g.moveTo(C[0] + Math.cos(m.a) * 46, C[1] + Math.sin(m.a) * 46); g.lineTo(C[0] + Math.cos(m.a) * 170, C[1] + Math.sin(m.a) * 170); g.stroke(); g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 2; g.setLineDash([4, 6]); g.beginPath(); g.moveTo(...C); g.lineTo(q.x * W, q.y * H); g.stroke(); g.setLineDash([]); }
    for (const [r, c] of [[34, "#0b1f4d"], [30, "#d2321e"], [22, "#fbfdfc"], [13, "#ffe2a0"]]) { g.fillStyle = c; g.beginPath(); g.arc(...C, r, 0, 7); g.fill(); }
    if (msg) { T(msg, C[0], C[1] - 86, 34); if (sub) T(sub, C[0], C[1] - 54, 19, "#ffd9a8"); g.save(); g.translate(C[0], C[1] + 70); g.rotate(Math.PI); T(msg, 0, -16, 34); if (sub) T(sub, 0, 16, 19, "#ffd9a8"); g.restore(); }
  });
  show(); msg = "Leuchtfeuer"; sub = "Tipp, wenn dich der Strahl trifft"; await ctx.wait(2600);
  for (let r = 1; r <= R; r++) {
    tapAt = new Map(); reveal = 0; fog = 0; live = false; z.forEach(q => q.set()); ang = rnd(0, TAU); const v = [1.75, 2.2, 1.5, 2.6, 3][r - 1] * rnd(.92, 1.08) * pick([1, -1]); om = v; start = ang; lastPass = 0; msg = r === R ? "Letzte Runde: doppelt!" : `Runde ${r}`; sub = "Tempo merken!"; const T0 = TAU / Math.abs(v); await ctx.wait(T0 * 1.6 * 1000);
    sub = ""; msg = "Nebel zieht auf"; for (let i = 0; i < 12; i++) { fog = (i + 1) / 12; await ctx.wait(T0 * .4 / 12 * 1000); } start = ang; lastPass = 0; live = true;
    for (let k = 1; k <= 3 && tapAt.size < z.length; k++) { msg = `Umlauf ${k}: Punkte ×${k}`; while (Math.abs(ang - start) < TAU * k && tapAt.size < z.length) await ctx.wait(25); }
    await ctx.wait(250); live = false; om = 0; fog = 0; reveal = 1; msg = "";
    for (const q of z) { const m = tapAt.get(q); if (!m) { q.set("rip", "0", "verpennt"); continue; } const d = diff(m.a, q.a) * 180 / Math.PI, w = points(d, m.turn) * (r === R ? 2 : 1); pts.set(q.p, pts.get(q.p) + w); q.set(w ? "on" : "", "+" + w, `${Math.round(d)}° daneben`); } sfx.good(); show(); await ctx.wait(3600);
  }
  return { ranking: rankBy(ps, p => pts.get(p)), detail: Object.fromEntries(ps.map(p => [p.id, pts.get(p) + " Punkte"])) };
}
