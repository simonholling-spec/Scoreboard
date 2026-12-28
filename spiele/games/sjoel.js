import { sfx, rankBy } from "../core.js";
import { stepDiscs, moving, flick } from "../discs.js";
import { paint } from "../bild.js";
// Sjoelen: Scheiben durch vier Tore schieben. Alle spielen auf demselben Brett.
const PTS = [2, 3, 4, 1];
export async function play(ctx) {
  const ps = ctx.players, n = ps.length, SHOTS = n < 4 ? 5 : n === 4 ? 4 : 3, cv = ctx.canvas(), { g, W, H } = cv, R = 15, L = 30, RR = W - 30, G = 138, TOP = 34, open = (RR - L - 3 * 34) / 4, dead = Math.min(G + 230, H - 190), line = H - 116;
  const gates = PTS.map((v, i) => ({ v, x: L + i * (open + 34) + open / 2 })), segs = [{ x1: L - 8, y1: 0, x2: L - 8, y2: H, r: 8, b: .5 }, { x1: RR + 8, y1: 0, x2: RR + 8, y2: H, r: 8, b: .5 }, { x1: 0, y1: TOP - 10, x2: W, y2: TOP - 10, r: 10, b: .25 }]; for (let i = 0; i < 3; i++) { const x = L + (i + 1) * open + i * 34 + 17; segs.push({ x1: x, y1: TOP, x2: x, y2: G - 13, r: 17, b: .5 }); }
  let ds = [], cur = null, sets = 0, pops = []; const bonus = new Map(ps.map(p => [p, 0])), gate = d => d.y < G - 6 ? gates.reduce((a, q) => Math.abs(q.x - d.x) < Math.abs(a.x - d.x) ? q : a) : null;
  const val = d => { const q = gate(d); return q ? q.v * (d.gold ? 2 : 1) : d.gold && d.done ? -3 : 0; }, pts = p => ds.filter(d => d.p === p && d !== cur).reduce((a, d) => a + val(d), 0) + bonus.get(p), count = () => gates.map(q => ds.filter(d => d !== cur && gate(d) === q).length);
  const show = on => ctx.scores(ps.map(p => ({ p, v: pts(p), on: p === on }))), pop = (t, x, y, c = "#fff") => pops.push({ t, x, y, a: 1.6, c });
  flick(cv, (x, y) => { if (!cur || cur.go || y < line - 30) return false; cur.x = Math.max(L + R, Math.min(RR - R, x)); return true; }, (vx, vy) => { if (!cur || vy > -60) return; const sp = Math.hypot(vx, vy), k = Math.min(sp * .5, 1150) / sp; cur.vx = vx * k; cur.vy = vy * k; cur.go = true; sfx.hit(.7); });
  const wood = g.createLinearGradient(0, 0, W, 0); [[0, "#c98d4e"], [.5, "#e2ad6b"], [1, "#bf8245"]].forEach(a => wood.addColorStop(...a)); const T = (t, x, y, s, c) => { g.font = `${s}px Sansita`; g.fillStyle = c; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, x, y); };
  ctx.loop((dt, t) => {
    stepDiscs(ds, dt, { friction: 430, bounce: .9, segs, onHit: v => v > 40 && sfx.hit(v / 700) });
    g.fillStyle = "#5b3417"; g.fillRect(0, 0, W, H); g.fillStyle = wood; g.fillRect(L, TOP - 4, RR - L, H); g.strokeStyle = "rgba(90,45,10,.16)"; g.lineWidth = 1.2; for (let i = 1; i < 12; i++) { g.beginPath(); g.moveTo(L + i * 28.5, TOP); g.bezierCurveTo(L + i * 28.5 + 5, H * .3, L + i * 28.5 - 6, H * .6, L + i * 28.5 + 2, H); g.stroke(); }
    g.fillStyle = "rgba(60,25,0,.3)"; g.fillRect(L, TOP - 4, RR - L, G - TOP + 4); g.fillStyle = "rgba(60,25,0,.13)"; g.fillRect(L, dead, RR - L, H - dead); g.fillStyle = "#14347c"; g.fillRect(L, dead - 1.5, RR - L, 3); T("Bis hier muss sie kommen", W / 2, dead + 16, 15, "rgba(20,52,124,.75)"); g.setLineDash([9, 7]); g.strokeStyle = "rgba(20,52,124,.7)"; g.lineWidth = 2; g.beginPath(); g.moveTo(L, line); g.lineTo(RR, line); g.stroke(); g.setLineDash([]);
    const c = count(); for (const s of segs.slice(3)) { g.fillStyle = "rgba(0,0,0,.3)"; g.beginPath(); g.roundRect(s.x1 - 14, TOP - 4, 34, G - TOP + 9, 6); g.fill(); g.fillStyle = "#14347c"; g.beginPath(); g.roundRect(s.x1 - 17, TOP - 6, 34, G - TOP + 8, 6); g.fill(); g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 1.6; g.beginPath(); g.roundRect(s.x1 - 13, TOP - 2, 26, G - TOP, 4); g.stroke(); }
    gates.forEach((q, i) => { const need = c[i] <= sets; g.fillStyle = need ? "#ff6a13" : "#fbfdfc"; g.fillRect(q.x - open / 2, 0, open, TOP - 2); T(q.v, q.x, TOP / 2, 27, "#0b1f4d"); }); g.fillStyle = "#14347c"; g.fillRect(0, TOP - 4, W, 3);
    for (const d of ds) { g.fillStyle = "rgba(40,15,0,.35)"; g.beginPath(); g.arc(d.x + 2, d.y + 4, R, 0, 7); g.fill(); g.fillStyle = d.gold ? "#ff6a13" : d.p.color; g.beginPath(); g.arc(d.x, d.y, R, 0, 7); g.fill(); g.fillStyle = "#fbfdfc"; g.beginPath(); g.arc(d.x, d.y, R - 4, 0, 7); g.fill(); paint(g, d.m, d.x, d.y, 19); if (d.gold) { g.strokeStyle = d.p.color; g.lineWidth = 2; g.beginPath(); g.arc(d.x, d.y, R - 4, 0, 7); g.stroke(); } }
    if (cur && !cur.go) { g.strokeStyle = "#ff6a13"; g.lineWidth = 4; g.beginPath(); g.arc(cur.x, cur.y, R + 7 + 3 * Math.sin(t / 180), 0, 7); g.stroke(); T(`${cur.p.name}, schieb!`, W / 2, H - 24, 24, "#14347c"); }
    pops = pops.filter(p => (p.a -= dt) > 0); for (const p of pops) { g.globalAlpha = Math.min(1, p.a); g.lineWidth = 6; g.strokeStyle = "#0b1f4d"; g.font = "36px Sansita"; g.textAlign = "center"; g.textBaseline = "middle"; g.strokeText(p.t, p.x, p.y - (1.6 - p.a) * 26); g.fillStyle = p.c; g.fillText(p.t, p.x, p.y - (1.6 - p.a) * 26); g.globalAlpha = 1; }
  });
  const { motiv } = await import("../bild.js");
  for (let r = 0; r < SHOTS; r++) for (const p of ps) {
    show(p); let gold = false; if (r === SHOTS - 1) gold = await ctx.choice(`${p.name}: letzte Scheibe`, "Oranje zählt doppelt. Landet sie in keinem Tor, kostet sie 3.", [{ t: "Oranje", v: true }, { t: "Normal", v: false, cls: "pap" }]);
    const before = pts(p); cur = { x: W / 2, y: H - 66, vx: 0, vy: 0, r: R, p, gold, m: motiv(p.emoji) }; ds.push(cur); const me = cur; while (!cur.go) await ctx.wait(40); let q = 0; do await ctx.wait(80); while (moving(ds) && q++ < 75);
    ds.forEach(d => d.vx = d.vy = 0); cur = null; me.done = true; const short = ds.filter(d => d.y > dead); if (short.length) { const lost = short.filter(d => d.gold); for (const d of lost) bonus.set(d.p, bonus.get(d.p) - 3); ds = ds.filter(d => d.y <= dead); pop(me.y > dead ? "Zu kurz!" : "Raus!", W / 2, dead + 60, "#ffd0b0"); sfx.bad(); }
    const full = Math.min(...count()); if (full > sets) { sets = full; bonus.set(p, bonus.get(p) + 10); sfx.fanfare(); pop("Satz voll! +10", W / 2, G + 90, "#ffb13b"); show(p); await ctx.wait(1100); } else { const d = pts(p) - before; if (d > 0) { sfx.good(); pop("+" + d, me.x, G + 40); } else if (!short.length) sfx.tick(300); show(p); await ctx.wait(450); }
  }
  await ctx.wait(700); return { ranking: rankBy(ps, pts), detail: Object.fromEntries(ps.map(p => [p.id, pts(p) + " Punkte"])) };
}
