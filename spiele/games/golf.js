import { sfx, shuffle, rankBy, clamp } from "../core.js";
import { stepDiscs, moving } from "../discs.js";
import { paint, motiv } from "../bild.js";
// Minigolf: alle auf derselben Bahn, Bälle dürfen sich wegschubsen. Feld 400 x 620.
const M = { l: 20, r: 380, t: 10, b: 610 };
export const COURSES = [
  { n: "Der Schlitz", tip: "Mutige spielen durch den Spalt", tee: [100, 560], cup: [100, 86], w: [[20, 330, 80, 330], [120, 330, 270, 330]] },
  { n: "Die Mühle", tip: "Auf die Flügel warten", tee: [200, 560], cup: [200, 84], w: [[20, 310, 146, 310], [254, 310, 380, 310]], mill: [200, 310, 46, 1.9] },
  { n: "Der Priel", tip: "Mitte ist eng, außen ist nass", tee: [90, 560], cup: [300, 90], water: [[20, 280, 150, 76], [226, 280, 154, 76]] },
  { n: "Robbenbank", tip: "Robben haben Vorfahrt", tee: [200, 565], cup: [200, 76], seals: [[70, 330, 240, 1.5], [70, 330, 370, -1.15]] },
  { n: "Zickzack", tip: "Über die Bande sparst du Schläge", tee: [70, 565], cup: [330, 74], w: [[20, 420, 270, 420], [130, 250, 380, 250]] },
  { n: "Sandkasten", tip: "Im Sand braucht der Ball Dampf", tee: [200, 565], cup: [200, 130], sand: [[200, 130, 96]], bump: [[96, 330, 20], [304, 330, 20]] },
  { n: "Bojenfeld", tip: "Die Bojen schlagen zurück", tee: [70, 560], cup: [325, 90], bump: [[200, 430, 21], [110, 330, 21], [290, 330, 21], [200, 230, 21], [300, 190, 17]] },
  { n: "Der Turm", tip: "Das Loch liegt genau dahinter", tee: [200, 565], cup: [200, 176], bump: [[200, 330, 58]], w: [[20, 130, 110, 60], [290, 60, 380, 130]] },
];
export const SPEED = 1000, FR = 330;
export function step(balls, c, t, dt, ev = {}) { // eine Zeitscheibe Physik, auch für Tests
  const segs = [[M.l - 8, M.t, M.l - 8, M.b], [M.r + 8, M.t, M.r + 8, M.b], [M.l, M.t - 8, M.r, M.t - 8], [M.l, M.b + 8, M.r, M.b + 8]].map(([x1, y1, x2, y2]) => ({ x1, y1, x2, y2, r: 8 })); for (const [x1, y1, x2, y2] of c.w || []) segs.push({ x1, y1, x2, y2, r: 7 });
  if (c.mill) { const [cx, cy, l, om] = c.mill, a = t * om; for (const q of [a, a + Math.PI / 2]) segs.push({ x1: cx - Math.cos(q) * l, y1: cy - Math.sin(q) * l, x2: cx + Math.cos(q) * l, y2: cy + Math.sin(q) * l, r: 5, cx, cy, om, b: .4 }); }
  const pins = [...(c.bump || []).map(([x, y, r]) => ({ x, y, r })), ...seals(c, t)]; for (const b of balls) b.fr = (c.sand || []).some(([x, y, r]) => Math.hypot(b.x - x, b.y - y) < r) ? FR * 3.4 : FR;
  stepDiscs(balls, dt, { friction: FR, bounce: .8, pins, segs, onHit: ev.hit });
  for (const b of [...balls]) { const d = Math.hypot(b.x - c.cup[0], b.y - c.cup[1]), sp = Math.hypot(b.vx, b.vy); if (d < 13 && sp < 480) ev.in?.(b); else if ((c.water || []).some(([x, y, w, h]) => b.x > x && b.x < x + w && b.y > y && b.y < y + h)) ev.wet?.(b); }
}
export const seals = (c, t) => (c.seals || []).map(([a, b, y, s]) => ({ x: (a + b) / 2 + Math.sin(t * s) * (b - a) / 2, y, r: 23, seal: 1 }));
export async function play(ctx) {
  const ps = ctx.players, n = ps.length, HOLES = n > 4 ? 2 : 3, MAX = 6, sum = new Map(ps.map(p => [p, 0])), cv = ctx.canvas(), { g, W, H } = cv, k = Math.min(1, H / 624), ox = (W - 400 * k) / 2, oy = (H - 620 * k) / 2;
  let c = null, balls = [], cur = null, aim = null, id = null, time = 0, st = new Map(), pops = [], sinks = [];
  const pop = (t, x, y) => pops.push({ t, x: clamp(x, 90, 310), y, a: 1.5 }), show = () => ctx.scores(ps.map(p => ({ p, v: st.has(p) ? `${sum.get(p)}+${st.get(p)}` : sum.get(p), on: cur?.p === p, out: false }))), L = (x, y) => [(x - ox) / k, (y - oy) / k];
  cv.on("pointerdown", (x, y, e) => { if (!cur || cur.go || id !== null) return; id = e.pointerId; aim = { a: L(x, y), b: L(x, y) }; }); cv.on("pointermove", (x, y, e) => { if (e.pointerId === id) aim.b = L(x, y); });
  const pull = () => { const dx = aim.a[0] - aim.b[0], dy = aim.a[1] - aim.b[1], l = Math.hypot(dx, dy); return { l, f: Math.min(1, l / 170), nx: dx / (l || 1), ny: dy / (l || 1) }; };
  cv.on("pointerup", (x, y, e) => { if (e.pointerId !== id) return; id = null; aim.b = L(x, y); const q = pull(); aim = null; if (q.l < 14 || !cur || cur.go) return; cur.vx = q.nx * q.f * SPEED; cur.vy = q.ny * q.f * SPEED; cur.go = true; cur.ox = cur.x; cur.oy = cur.y; st.set(cur.p, st.get(cur.p) + 1); sfx.hit(.5 + q.f / 2); show(); }); cv.on("pointercancel", () => { id = aim = null; });
  const T = (t, x, y, s, col = "#fff") => { g.font = `${s}px Sansita`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = col; g.fillText(t, x, y); };
  ctx.loop((dt, now) => {
    time += dt; if (c) for (let i = 0; i < 2; i++) step(balls, c, time, dt / 2, { hit: v => v > 50 && sfx.hit(v / 800), in: b => { balls = balls.filter(q => q !== b); sinks.push({ ...b, a: 1 }); b.in = true; b.vx = b.vy = 0; sfx.good(); }, wet: b => { b.vx = b.vy = 0; b.x = b.ox; b.y = b.oy; st.set(b.p, st.get(b.p) + 1); pop("Platsch! +1", b.x, b.y - 30); sfx.bad(); show(); } });
    g.fillStyle = "#0c2358"; g.fillRect(0, 0, W, H); if (!c) return; g.save(); g.translate(ox, oy); g.scale(k, k);
    g.fillStyle = "#fbfdfc"; g.beginPath(); g.roundRect(6, -4, 388, 628, 10); g.fill(); g.fillStyle = "#14347c"; g.beginPath(); g.roundRect(10, 0, 380, 620, 8); g.fill(); g.fillStyle = "#3f9a63"; g.fillRect(M.l, M.t, 360, 600); g.fillStyle = "rgba(255,255,255,.05)"; for (let i = 0; i < 10; i += 2) g.fillRect(M.l, M.t + i * 60, 360, 60);
    for (const [x, y, r] of c.sand || []) { g.fillStyle = "#e6d19c"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = "rgba(150,110,40,.35)"; for (let i = 0; i < 40; i++) { const a = i * 2.4, q = r * Math.sqrt(i / 40) * .95; g.fillRect(x + Math.cos(a) * q, y + Math.sin(a) * q, 2, 2); } }
    for (const [x, y, w, hh] of c.water || []) { g.fillStyle = "#2a62bd"; g.fillRect(x, y, w, hh); g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 2; for (let j = 0; j < 3; j++) { g.beginPath(); for (let i = 0; i <= w; i += 6) { const yy = y + 16 + j * 22 + Math.sin((i + time * 30) / 9 + j) * 3; i ? g.lineTo(x + i, yy) : g.moveTo(x, yy); } g.stroke(); } }
    g.fillStyle = "rgba(255,255,255,.7)"; g.beginPath(); g.arc(...c.tee, 4, 0, 7); g.fill(); g.fillStyle = "#06122e"; g.beginPath(); g.arc(...c.cup, 13, 0, 7); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 2; g.stroke();
    for (const [x1, y1, x2, y2] of c.w || []) for (const [q, col] of [[16, "rgba(0,0,0,.25)"], [14, "#14347c"], [4, "#fbfdfc"]]) { const o = q === 16 ? 4 : 0; g.strokeStyle = col; g.lineWidth = q; g.lineCap = "round"; g.beginPath(); g.moveTo(x1, y1 + o); g.lineTo(x2, y2 + o); g.stroke(); }
    for (const [x, y, r] of c.bump || []) { g.fillStyle = "rgba(0,0,0,.25)"; g.beginPath(); g.arc(x + 2, y + 5, r, 0, 7); g.fill(); g.fillStyle = "#fbfdfc"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.lineWidth = r * .3; g.strokeStyle = "#ff6a13"; g.beginPath(); g.arc(x, y, r * .82, 0, 7); g.stroke(); if (r > 40) paint(g, "leuchtturm", x, y, r * 1.15); }
    for (const q of seals(c, time)) { g.fillStyle = "rgba(0,0,0,.25)"; g.beginPath(); g.ellipse(q.x, q.y + 6, q.r, q.r * .8, 0, 0, 7); g.fill(); g.fillStyle = "#d2e1f3"; g.beginPath(); g.arc(q.x, q.y, q.r, 0, 7); g.fill(); paint(g, "robbe", q.x, q.y, 42); }
    for (const b of balls) { g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.arc(b.x + 2, b.y + 4, b.r, 0, 7); g.fill(); g.fillStyle = b.p.color; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.arc(b.x - 2.5, b.y - 3, 2.6, 0, 7); g.fill(); g.strokeStyle = "#0b1f4d"; g.lineWidth = 1.4; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.stroke(); }
    sinks = sinks.filter(s => (s.a -= dt * 3) > 0); for (const s of sinks) { g.fillStyle = s.p.color; g.beginPath(); g.arc(c.cup[0], c.cup[1], b0 * s.a, 0, 7); g.fill(); }
    if (c.mill) { const [x, y, l, om] = c.mill, a = time * om; paint(g, "windmuehle", x + 92, y - 44, 84); g.lineCap = "round"; for (const q of [a, a + Math.PI / 2]) for (const [w, col] of [[12, "#14347c"], [6, "#fbfdfc"]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x - Math.cos(q) * l, y - Math.sin(q) * l); g.lineTo(x + Math.cos(q) * l, y + Math.sin(q) * l); g.stroke(); } g.fillStyle = "#ff6a13"; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); }
    g.strokeStyle = "#0b1f4d"; g.lineWidth = 3; g.beginPath(); g.moveTo(c.cup[0], c.cup[1]); g.lineTo(c.cup[0], c.cup[1] - 50); g.stroke(); g.fillStyle = "#ff6a13"; g.beginPath(); g.moveTo(c.cup[0], c.cup[1] - 52); g.lineTo(c.cup[0] + 27, c.cup[1] - 42); g.lineTo(c.cup[0], c.cup[1] - 32); g.fill();
    if (cur && !cur.go) { g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.arc(cur.x, cur.y, 14 + 3 * Math.sin(now / 180), 0, 7); g.stroke(); if (aim) { const q = pull(); if (q.l > 14) { const e = 26 + q.f * 120; g.strokeStyle = q.f > .8 ? "#ff4a1c" : "#fff"; g.lineWidth = 5; g.setLineDash([2, 11]); g.lineCap = "round"; g.beginPath(); g.moveTo(cur.x + q.nx * 16, cur.y + q.ny * 16); g.lineTo(cur.x + q.nx * e, cur.y + q.ny * e); g.stroke(); g.setLineDash([]); T(Math.round(q.f * 100) + " %", clamp(cur.x + q.nx * (e + 26), 40, 360), clamp(cur.y + q.ny * (e + 26), 30, 600), 20); } } else { g.lineWidth = 5; g.strokeStyle = "#0b1f4d"; g.font = "25px Sansita"; g.textAlign = "center"; g.textBaseline = "middle"; const y = cur.y > 480 ? 500 : cur.y + 50; g.strokeText(`${cur.p.name}: zurückziehen, loslassen`, 200, y); T(`${cur.p.name}: zurückziehen, loslassen`, 200, y, 25); } }
    pops = pops.filter(p => (p.a -= dt) > 0); for (const p of pops) { g.globalAlpha = Math.min(1, p.a); g.lineWidth = 7; g.strokeStyle = "#0b1f4d"; g.font = "36px Sansita"; g.textAlign = "center"; g.strokeText(p.t, p.x, p.y - (1.5 - p.a) * 24); g.fillStyle = "#ffb13b"; g.fillText(p.t, p.x, p.y - (1.5 - p.a) * 24); g.globalAlpha = 1; } g.restore();
  }); const b0 = 9;
  for (const [h, co] of shuffle(COURSES).slice(0, HOLES).entries()) {
    c = co; balls = []; cur = null; st = new Map(ps.map(p => [p, 0])); const all = ps.map(p => ({ p, x: c.tee[0], y: c.tee[1], vx: 0, vy: 0, r: b0, wait: true, m: motiv(p.emoji) })); show(); await ctx.toast(`Bahn ${h + 1}: ${c.n}`, "", 1500);
    const order = h % 2 ? [...all].reverse() : all; for (let r = 0; r < 12 && order.some(b => !b.in && !b.over); r++) for (const b of order) {
      if (b.in || b.over) continue; if (b.wait) { b.wait = false; for (const o of [0, 26, -26, 52, -52, 78, -78]) { b.x = clamp(c.tee[0] + o, 32, 368); if (!balls.some(q => Math.hypot(q.x - b.x, q.y - b.y) < 20)) break; } balls.push(b); }
      balls.forEach(q => { q.ox = q.x; q.oy = q.y; }); cur = b; b.go = false; show(); while (!b.go) await ctx.wait(40); let q = 0; do await ctx.wait(70); while (moving(balls) && q++ < 100); balls.forEach(q => q.vx = q.vy = 0); cur = null;
      if (b.in) { const s = st.get(b.p); if (s === 1) { st.set(b.p, 0); sfx.fanfare(); pop("Ass! Zählt 0", ...c.cup); } else pop(`Drin mit ${s}`, ...c.cup); } for (const o of all) if (!o.in && !o.over && st.get(o.p) >= MAX) { o.over = true; st.set(o.p, MAX + 1); balls = balls.filter(q => q !== o); pop(`${o.p.name}: Schluss bei ${MAX}`, 200, 300); } show(); await ctx.wait(b.in ? 700 : 150);
    }
    for (const p of ps) sum.set(p, sum.get(p) + st.get(p)); st = new Map(); show(); await ctx.wait(800);
  }
  return { ranking: rankBy(ps, p => -sum.get(p)), detail: Object.fromEntries(ps.map(p => [p.id, `${sum.get(p)} Schläge`])) };
}
