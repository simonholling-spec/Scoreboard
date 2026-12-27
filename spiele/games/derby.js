// Kirmes-Rennen wie am Fahrgeschäft: Kugel hochrollen, Loch treffen, Pferd rückt 1 bis 3 Felder vor.
import { h, sfx, rnd, clamp, organ, bell, speak, unlockAudio } from "../core.js";
import { BaseHost, groups } from "../net.js";
import { drawHorse, COATS, tex, tile, bulb, brass, canvas, artReady } from "../art.js";
export const title = "Kirmes-Rennen", rules = ["Wisch die Kugel die Bahn hoch. Sie rollt von allein zurück.", "Vorn gibt's 1, in der Mitte 2, ganz hinten 3 Felder.", "Bei jedem Treffer zieht dein Pferd oben weiter. Alle rollen gleichzeitig.", "Wer zuerst im Ziel ist, gewinnt. Kein Abwarten, einfach rollen!"];
export const GOAL = 35;

// ---------- Kugelbahn (Maße in Bahn-Einheiten: 352 breit, 300 hoch, unten ist der Abwurf) ----------
export const HOLES = [[44, 196, 21, 1], [110, 196, 21, 1], [176, 196, 21, 1], [242, 196, 21, 1], [308, 196, 21, 1], [70, 122, 17.5, 2], [141, 122, 17.5, 2], [211, 122, 17.5, 2], [282, 122, 17.5, 2], [98, 50, 18.5, 3], [176, 45, 17, 3], [254, 50, 18.5, 3]].map(([x, y, r, v]) => ({ x, y, r, v }));
export const LANE = { w: 352, h: 300, r: 11, start: 282 };
export function roll(b, dt) { // liefert: null, Lochobjekt oder "out" (zurück im Abwurf)
  for (let i = 0; i < 4; i++) {
    const d = dt / 4; b.vy += 560 * d; const f = Math.exp(-.22 * d); b.vx *= f; b.vy *= f; b.x += b.vx * d; b.y += b.vy * d;
    if (b.x < LANE.r) { b.x = LANE.r; b.vx = Math.abs(b.vx) * .6; } if (b.x > LANE.w - LANE.r) { b.x = LANE.w - LANE.r; b.vx = -Math.abs(b.vx) * .6; } if (b.y < LANE.r) { b.y = LANE.r; b.vy = Math.abs(b.vy) * .85; }
    for (const o of HOLES) { const m = Math.hypot(b.x - o.x, b.y - o.y), sp = Math.hypot(b.vx, b.vy); if (m < o.r - 3) { if (sp < 310) return o; b.vx += (o.x - b.x) * 15 * d; b.vy += (o.y - b.y) * 15 * d; } }
    if (b.vy > 0 && b.y > LANE.start + 8) return "out";
  }
  return null;
}
export const launch = (vx, vy) => { const sp = Math.hypot(vx, vy), v = clamp(255 + sp * .225, 330, 760), a = Math.atan2(vx, -vy); return { vx: Math.sin(a) * v, vy: -Math.cos(a) * v }; };

export class Host extends BaseHost {
  begin() {
    const s = this.s, ids = Object.keys(this.players()); s.r++; s.ph = "race"; s.ids = ids; s.rk = null; s.goal = GOAL; this.pos = Object.fromEntries(ids.map(i => [i, 0])); this.at = {}; this.go = 4; this.over = 0; this.feed = ["Kugeln bereit!"]; this.fid = 1; this.hot = {}; this.lead = null; this.lastSay = 0; this.lp = 0;
    this.bots = Object.fromEntries(ids.filter(i => this.players()[i].bot).map(i => [i, { t: rnd(2, 3), f: rnd(.85, 1.2) }])); this.clearActs(); this.pub(); this.push(); speak("Einsteigen, die Damen und Herren! Kugeln bereit!");
  }
  accepts(a) { return a.r === this.s.r && this.s.ph === "race" && this.go <= 0 && !this.over; }
  say(t, loud) { this.feed = [t]; this.fid++; const n = performance.now(); if (loud || n - this.lastSay > 5000) { this.lastSay = n; speak(t); } }
  pub() { this.r.live({ k: (this.k = (this.k || 0) + 1), r: this.s.r, go: Math.max(0, +this.go.toFixed(2)), pos: this.pos, f: [this.fid, this.feed[0]] }); }
  act(a) { if (a.k !== "b" || !(a.p in this.pos)) return; const n = performance.now(); if (n - (this.at[a.p] || 0) < 600) return; this.at[a.p] = n; this.move(a.p, clamp(Math.floor(+a.v || 0), 0, 3)); }
  move(id, v) {
    if (!v || this.over) return; const P = this.players(), nm = i => P[i]?.name || "?", nr = i => this.s.ids.indexOf(i) + 1; this.pos[id] = Math.min(GOAL, this.pos[id] + v); this.hot[id] = v === 3 ? (this.hot[id] || 0) + 1 : 0;
    const top = Object.keys(this.pos).sort((a, b) => this.pos[b] - this.pos[a]), alone = top.length < 2 || this.pos[top[0]] > this.pos[top[1]];
    if (this.pos[id] >= GOAL) { this.over = performance.now(); this.say(`Ziel! Nummer ${nr(id)}, ${nm(id)}, gewinnt!`, true); }
    else if (this.pos[id] >= GOAL - 4 && this.pos[id] - v < GOAL - 4) this.say(`${nm(id)} kurz vorm Ziel!`, true);
    else if (this.hot[id] === 2) { this.say(`${nm(id)} ist nicht zu bremsen!`); this.hot[id] = 0; }
    else if (alone && top[0] === id && this.lead !== id) { if (this.lead) this.say(`Die Nummer ${nr(id)}, ${nm(id)}, zieht vorbei!`); this.lead = id; }
    else if (v === 3) this.say(`Drei für die Nummer ${nr(id)}!`);
    this.pub();
  }
  tick(dt, n) {
    const s = this.s; if (s.ph !== "race") return;
    if (this.go > 0) { this.go -= dt; if (this.go <= 0) { this.say("Und ab geht die wilde Fahrt!", true); this.pub(); } }
    else if (!this.over) for (const [id, b] of Object.entries(this.bots)) if ((b.t -= dt) <= 0) { b.t = rnd(2.1, 3.4) / b.f; const q = Math.random(); this.move(id, q < .3 ? 0 : q < .66 ? 1 : q < .89 ? 2 : 3); }
    if (n - this.lp > (this.go > 0 ? 250 : 900)) { this.lp = n; this.pub(); }
    if (this.over && n - this.over > 3200) { const g = groups(this.pos); s.pos = this.pos; s.rk = g.map(x => x.join(",")); s.ph = "res"; this.push(); this.finish(g, this.players()); }
  }
}

const RED = "#8f1d1d", GOLD = "#e9b949", DARK = "#2a0f0c";
// Elfenbeinkugel mit Glanz und umlaufendem Ring, damit man sie rollen sieht
function ivory(g, x, y, r, rot, a) {
  g.save(); g.globalAlpha = a; for (const [o, q] of [[.16, 1.25], [.22, 1]]) { g.fillStyle = `rgba(25,8,0,${o})`; g.beginPath(); g.ellipse(x + 4, y + 6, r * q, r * q * .85, 0, 0, 7); g.fill(); }
  let q = g.createRadialGradient(x - r * .35, y - r * .4, r * .08, x, y, r * 1.02); [[0, "#fffdf6"], [.45, "#f1e6cd"], [.8, "#c3ad84"], [1, "#7b6442"]].forEach(z => q.addColorStop(...z)); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.clip(); const c = Math.cos(rot), s = Math.sin(rot); if (s > -.2) { g.strokeStyle = "rgba(160,30,24,.75)"; g.lineWidth = r * .17; g.beginPath(); g.ellipse(x, y - c * r * .55, r * .9, Math.max(.6, Math.abs(s) * r * .42), 0, 0, 7); g.stroke(); }
  g.fillStyle = "rgba(255,255,255,.9)"; g.beginPath(); g.ellipse(x - r * .36, y - r * .42, r * .2, r * .13, -.7, 0, 7); g.fill(); g.restore();
}
// Die Bude wird einmal in Ruhe gemalt, danach bewegen sich nur Pferde, Lampen und Kugel
function booth({ W, HH, LT, LH, TB, BT, BB, X, Y, x0, x1, fw, ids, goal, k, me, Pn }) {
  const c = canvas(W * k, HH * k), g = c.getContext("2d"), n = ids.length, lin = (a, b, e, f, st) => { const q = g.createLinearGradient(a, b, e, f); st.forEach(z => q.addColorStop(...z)); return q; }, soft = (col, b, x, y, fn) => { g.save(); g.shadowColor = col; g.shadowBlur = b * k; g.shadowOffsetX = x * k; g.shadowOffsetY = y * k; fn(); g.restore(); }; g.scale(k, k); g.textAlign = "center"; g.textBaseline = "middle";
  // Samtvorhang
  for (let i = 0; i < 20; i++) { g.fillStyle = lin(i * 20, 0, i * 20 + 20, 0, [[0, "#3d0707"], [.35, "#a11d1c"], [.55, "#c23028"], [.8, "#7a1212"], [1, "#3d0707"]]); g.fillRect(i * 20, 0, 20.5, HH); } g.fillStyle = lin(0, 0, 0, HH, [[0, "rgba(0,0,0,.1)"], [1, "rgba(20,0,0,.5)"]]); g.fillRect(0, 0, W, HH);
  const frame = (x, y, w, h, t, r = 6) => soft("rgba(0,0,0,.65)", 7, 0, 3, () => { g.lineWidth = t; g.strokeStyle = brass(g, x, y, x + w * .25, y + h); g.beginPath(); g.roundRect(x, y, w, h, r); g.stroke(); }), hair = (x, y, w, h, r = 4) => { g.lineWidth = .8; g.strokeStyle = "rgba(255,240,190,.75)"; g.beginPath(); g.roundRect(x, y, w, h, r); g.stroke(); };
  // Schild: gealterter Lack auf Holz
  g.save(); g.beginPath(); g.roundRect(8, 24, W - 16, 58, 6); g.clip(); if (tex.lane.naturalWidth) { g.save(); g.translate(8, 82); g.rotate(-Math.PI / 2); g.drawImage(tex.lane, 0, 0, 58, W - 16); g.restore(); } g.fillStyle = "rgba(14,34,62,.86)"; g.fillRect(0, 20, W, 66); const v = g.createRadialGradient(200, 50, 20, 200, 50, 210); v.addColorStop(0, "rgba(120,160,210,.3)"); v.addColorStop(1, "rgba(0,0,10,.5)"); g.fillStyle = v; g.fillRect(0, 20, W, 66); g.restore(); frame(8, 24, W - 16, 58, 5); hair(5.6, 21.6, W - 11.2, 62.8);
  g.strokeStyle = "rgba(226,180,84,.6)"; g.lineWidth = 1; g.beginPath(); g.roundRect(30, 38, W - 60, 30, 14); g.stroke(); g.font = "26px Rye"; soft("rgba(0,0,0,.8)", 4, 1, 3, () => { g.fillStyle = "#4b0d0d"; g.fillText("PFERDERENNEN", 201.5, 55); }); g.fillStyle = "#7c1a16"; g.fillText("PFERDERENNEN", 200.8, 54.2); g.fillStyle = lin(0, 42, 0, 66, [[0, "#fff3c4"], [.45, "#f0c257"], [.52, "#a8701d"], [1, "#f6d784"]]); g.fillText("PFERDERENNEN", 200, 53);
  // Rennbahn: Stufen aus Kunstrasen mit Schlitz, Feldmarken und Zielpfosten
  soft("rgba(0,0,0,.7)", 9, 0, 4, () => { g.fillStyle = "#123018"; g.fillRect(8, LT, W - 16, LH * n); });
  ids.forEach((id, i) => {
    const y = LT + LH * i, gy = y + LH * .84; tile(g, tex.turf, 8, y, W - 16, LH, i * 47, 150, 75); g.fillStyle = lin(0, y, 0, y + LH, [[0, "rgba(0,12,4,.62)"], [.3, "rgba(0,10,4,.18)"], [.75, "rgba(255,255,200,.1)"], [1, "rgba(255,255,210,.2)"]]); g.fillRect(8, y, W - 16, LH); if (id === me) { g.fillStyle = lin(8, 0, W, 0, [[0, "rgba(255,214,90,.42)"], [1, "rgba(255,214,90,.12)"]]); g.fillRect(8, y, W - 16, LH); }
    g.fillStyle = lin(0, gy - 1, 0, gy + 5, [[0, "#050302"], [.6, "#1d130a"], [1, "#b98f3e"]]); g.beginPath(); g.roundRect(x0 - 10, gy - 1, x1 - x0 + 18, 5, 2.5); g.fill();
    for (let q = 0; q <= goal; q++) { g.fillStyle = q % 5 ? "rgba(255,248,220,.45)" : "rgba(255,248,220,.95)"; g.fillRect(x0 + q * fw - .5, gy - (q % 5 ? 4 : 7), q % 5 ? .8 : 1.4, q % 5 ? 3 : 6); }
    for (let a = 0; a < 6; a++) for (let q = 0; q < 2; q++) { g.fillStyle = (a + q) % 2 ? "#17110e" : "#f3ead4"; g.fillRect(x1 + q * 5, y + a * LH / 6, 5, LH / 6 + .3); } g.fillStyle = lin(x1, 0, x1 + 10, 0, [[0, "rgba(0,0,0,.35)"], [.4, "rgba(255,255,255,.15)"], [1, "rgba(0,0,0,.45)"]]); g.fillRect(x1, y, 10, LH); g.fillStyle = "rgba(0,0,0,.55)"; g.fillRect(8, y + LH - 1.2, W - 16, 1.2); g.fillStyle = "rgba(255,255,220,.28)"; g.fillRect(8, y + LH - 2.2, W - 16, 1);
    const P = Pn(id), r = Math.min(10.5, LH * .3), cy = y + LH * .4; soft("rgba(0,0,0,.6)", 3, 0, 1.5, () => { g.fillStyle = brass(g, 10, cy - r, 34, cy + r); g.beginPath(); g.arc(22, cy, r + 2, 0, 7); g.fill(); }); g.fillStyle = P?.color || "#fff"; g.beginPath(); g.arc(22, cy, r, 0, 7); g.fill(); const q = g.createRadialGradient(19, cy - r * .5, 1, 22, cy, r); q.addColorStop(0, "rgba(255,255,255,.65)"); q.addColorStop(.5, "rgba(255,255,255,.05)"); q.addColorStop(1, "rgba(0,0,0,.3)"); g.fillStyle = q; g.beginPath(); g.arc(22, cy, r, 0, 7); g.fill(); g.fillStyle = "#20100a"; g.font = `${r * 1.3}px Rye`; g.fillText(i + 1, 22, cy + .5);
    g.font = `800 ${Math.min(11, LH * .3)}px Figtree`; g.textAlign = "right"; g.fillStyle = "rgba(0,0,0,.7)"; g.fillText(P?.name || "", x1 - 4.2, y + LH * .24 + 1); g.fillStyle = "#fff3d2"; g.fillText(P?.name || "", x1 - 5, y + LH * .24); g.textAlign = "center";
  });
  frame(8, LT, W - 16, LH * n, 5, 3); hair(5.6, LT - 2.4, W - 11.2, LH * n + 4.8);
  // Anzeigetafel
  soft("rgba(0,0,0,.6)", 6, 0, 3, () => { g.fillStyle = "#0e0705"; g.beginPath(); g.roundRect(9, TB, W - 18, 27, 5); g.fill(); }); g.fillStyle = lin(0, TB, 0, TB + 27, [[0, "rgba(255,190,110,.17)"], [.45, "rgba(255,190,110,.03)"], [1, "rgba(0,0,0,0)"]]); g.beginPath(); g.roundRect(9, TB, W - 18, 27, 5); g.fill(); g.lineWidth = 2; g.strokeStyle = brass(g, 9, TB, 60, TB + 27); g.stroke();
  // Kugelbahn aus lackiertem Holz mit Seitenbanden
  const bh = BB - BT + 6; g.save(); g.beginPath(); g.roundRect(24, BT - 4, W - 48, bh, 10); g.clip(); if (tex.lane.naturalWidth) g.drawImage(tex.lane, 24, BT - 4, W - 48, bh); else { g.fillStyle = "#b5763c"; g.fillRect(24, BT - 4, W - 48, bh); }
  g.fillStyle = lin(24, 0, 40, 0, [[0, "rgba(20,5,0,.75)"], [1, "rgba(20,5,0,0)"]]); g.fillRect(24, BT - 4, 16, bh); g.fillStyle = lin(W - 24, 0, W - 36, 0, [[0, "rgba(20,5,0,.55)"], [1, "rgba(20,5,0,0)"]]); g.fillRect(W - 40, BT - 4, 16, bh); g.fillStyle = lin(0, BT, 0, BT + 24, [[0, "rgba(20,5,0,.8)"], [1, "rgba(20,5,0,0)"]]); g.fillRect(24, BT - 4, W - 48, 28);
  const sy = Y(LANE.start - 18); g.fillStyle = "rgba(35,12,2,.6)"; g.fillRect(24, sy, W - 48, 1.6); g.fillStyle = "rgba(255,225,170,.4)"; g.fillRect(24, sy + 1.6, W - 48, .9); g.restore(); frame(24, BT - 4, W - 48, bh, 6, 10); hair(21, BT - 7, W - 42, bh + 6, 12);
  // Löcher: Emaille-Ring, Messingkante, Tiefe
  for (const o of HOLES) {
    const x = X(o.x), y = Y(o.y), R = o.r, [a, b, e] = [, ["#ffe08a", "#e8a417", "#8a5606"], ["#9fd0ff", "#2474c4", "#0c3563"], ["#ff9a88", "#cf2a20", "#6a0c08"]][o.v];
    soft("rgba(20,5,0,.6)", 5, 1, 2.5, () => { g.fillStyle = lin(x - R, y - R, x + R, y + R, [[0, a], [.4, b], [1, e]]); g.beginPath(); g.arc(x, y, R + 6, 0, 7); g.fill(); }); g.lineWidth = 1; g.strokeStyle = "rgba(255,255,255,.45)"; g.beginPath(); g.arc(x, y, R + 5.2, 3.3, 5.4); g.stroke(); g.lineWidth = 2; g.strokeStyle = brass(g, x - R, y - R, x + R, y + R); g.beginPath(); g.arc(x, y, R + 1, 0, 7); g.stroke();
    const q = g.createRadialGradient(x, y + R * .45, R * .1, x, y, R); [[0, "#2c160c"], [.55, "#120704"], [1, "#000"]].forEach(z => q.addColorStop(...z)); g.fillStyle = q; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.lineWidth = 2; g.strokeStyle = "rgba(196,128,70,.55)"; g.beginPath(); g.arc(x, y, R - 1.4, .45, 2.7); g.stroke();
    g.font = `${R * 1.15}px Rye`; g.fillStyle = "rgba(0,0,0,.8)"; g.fillText(o.v, x + .8, y + 2); g.fillStyle = b; g.fillText(o.v, x, y + 1); g.globalAlpha = .5; g.fillStyle = a; g.fillText(o.v, x - .4, y + .5); g.globalAlpha = 1;
  }
  // Markise mit Falten und Schatten
  g.fillStyle = lin(0, 20, 0, 44, [[0, "rgba(0,0,0,.55)"], [1, "rgba(0,0,0,0)"]]); g.fillRect(0, 18, W, 26);
  for (let i = 0; i < 20; i++) { const x = i * 20, w = i % 2; soft("rgba(0,0,0,.5)", 3, 0, 2, () => { g.fillStyle = lin(x, 0, x + 20, 0, w ? [[0, "#cbbb96"], [.45, "#fff7e2"], [1, "#c0ae88"]] : [[0, "#8a1410"], [.45, "#e0342a"], [1, "#7c100d"]]); g.beginPath(); g.moveTo(x, -4); g.lineTo(x + 20.3, -4); g.lineTo(x + 20.3, 12); g.arc(x + 10, 12, 10, 0, Math.PI); g.fill(); }); g.strokeStyle = "rgba(226,178,80,.9)"; g.lineWidth = 1.2; g.beginPath(); g.arc(x + 10, 11.4, 9.2, .1, 3.04); g.stroke(); } g.fillStyle = lin(0, 0, 0, 12, [[0, "rgba(0,0,0,.4)"], [1, "rgba(0,0,0,0)"]]); g.fillRect(0, 0, W, 12);
  return c;
}
export function view({ room, scr, bar, S, Pn, isHost, H, me, dead }) {
  let shown = "", raf;
  function render(s) { const v = s.ph + s.r; if (shown === v) return; shown = v; if (s.ph === "race") race(s); if (s.ph === "res") result(s); }
  function race(s) {
    unlockAudio(); if (isHost) organ(true); const ids = Object.values(s.ids), n = ids.length, st = h("div", { class: "stage" }), c = h("canvas"); st.append(c); scr.replaceChildren(bar("Kirmes-Rennen", h("b", null, ids.includes(me()) ? `Nr. ${ids.indexOf(me()) + 1}` : "Zuschauer")), st);
    const bx = st.getBoundingClientRect(), d = Math.min(3, devicePixelRatio || 1), W = 400, HH = 400 * bx.height / bx.width; c.width = bx.width * d; c.height = bx.height * d; const g = c.getContext("2d"); g.scale(c.width / W, c.height / HH);
    const LT = 84, LH = Math.min(50, (HH * .43 - 40) / n), TB = LT + LH * n + 8, BT = TB + 38, BB = HH - 14, SY = (BB - BT) / LANE.h, SX = (W - 48) / LANE.w; // Bahn wird nur in der Höhe angepasst
    const X = x => 24 + x * SX, Y = y => BT + y * SY, dx = Object.fromEntries(ids.map(i => [i, 0])), rock = {}; let ball = { x: LANE.w / 2, y: LANE.start, vx: 0, vy: 0 }, on = false, wait = 0, pops = [], swal = null, k = -1, fid = 0, txt = "", drag = null, ended = false, trail = [], lastGo = 9;
    const pos = e => { const b = c.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * HH]; }, live = () => { const l = room.tree?.live; return l && l.r === s.r ? l : null; };
    c.addEventListener("pointerdown", e => { e.preventDefault(); const [x, y] = pos(e); if (!on && wait <= 0 && y > TB) { try { c.setPointerCapture(e.pointerId); } catch {} drag = { id: e.pointerId, p: [[x, y, e.timeStamp]] }; } });
    c.addEventListener("pointermove", e => { if (drag?.id === e.pointerId) drag.p.push([...pos(e), e.timeStamp]); });
    c.addEventListener("pointerup", e => { if (drag?.id !== e.pointerId) return; const p = [...drag.p, [...pos(e), e.timeStamp]]; drag = null; const l = p.at(-1), f = p.find(q => l[2] - q[2] <= 110) || p[0], t = Math.max(16, l[2] - f[2]) / 1000, vx = (l[0] - f[0]) / t, vy = (l[1] - f[1]) / t, L = live(); if (on || !L || L.go > 0 || ended || vy > -90 || p[0][1] - l[1] < 14) return; Object.assign(ball, launch(vx, vy)); on = true; trail = []; sfx.tap(); });
    c.addEventListener("pointercancel", () => drag = null);
    const horseY = i => LT + LH * (i + .5), HS = Math.min(.56, LH / 100 * 1.18 + .06), x0 = 74, x1 = W - 40, fw = (x1 - x0) / s.goal, spark = []; let last = performance.now(), bg = null; artReady.then(() => bg = paint());
    const paint = () => booth({ W, HH, LT, LH, TB, BT, BB, X, Y, x0, x1, fw, ids, goal: s.goal, k: c.width / W, me: me(), Pn });
    const lamp = (x, y, i, t, r) => bulb(g, x, y, (Math.floor(t / 170) + i) % 3 === 0 || (ended && Math.floor(t / 120) % 2), r);
    const frame = t => {
      if (dead() || shown !== "race" + s.r) return; raf = requestAnimationFrame(frame); const dt = Math.min(.04, Math.max(0, (t - last) / 1000)), l = live(); last = t;
      if (l && l.k > k) { k = l.k; if (Math.ceil(l.go) < lastGo && l.go > 0) { lastGo = Math.ceil(l.go); sfx.tick(); } if (l.go <= 0 && lastGo !== -1) { lastGo = -1; bell(3); } if (l.f && l.f[0] !== fid) { fid = l.f[0]; txt = l.f[1]; } if (!ended && ids.some(i => l.pos?.[i] >= s.goal)) { ended = true; bell(7); organ(false); (l.pos[me()] >= s.goal ? sfx.fanfare : sfx.bad)(); } }
      if (on) { const r = roll(ball, dt); trail.push([ball.x, ball.y]); if (trail.length > 9) trail.shift(); if (r) { on = false; if (r === "out") { wait = .12; } else { wait = .55; swal = { ...r, a: 1 }; pops.push({ t: "+" + r.v, x: X(r.x), y: Y(r.y), a: 1.2, v: r.v }); sfx.hit(1); r.v === 3 ? sfx.fanfare() : r.v === 2 ? sfx.good() : sfx.coin(); if (!ended) room.act({ p: me(), r: s.r, k: "b", v: r.v }); } ball = { x: LANE.w / 2, y: LANE.start, vx: 0, vy: 0 }; } } else wait -= dt;
      if (bg) g.drawImage(bg, 0, 0, W, HH); else { g.fillStyle = RED; g.fillRect(0, 0, W, HH); }
      g.textAlign = "center"; g.textBaseline = "middle"; for (let i = 0; i < 20; i++) { lamp(17 + i * 19.26, 31, i, t); lamp(17 + i * 19.26, 75, 20 - i, t); }
      // Pferde laufen in Schlitzen und werden ruckweise gezogen
      ids.forEach((id, i) => {
        const y = horseY(i), P = Pn(id), to = l?.pos?.[id] || 0, mv = dx[id] < to; if (mv) { const o = Math.floor(dx[id]); dx[id] = Math.min(to, dx[id] + dt * 4.2); rock[id] = (rock[id] ?? i * .3) + dt * 2.3; if (Math.floor(dx[id]) !== o && id === me()) sfx.hoof(); if (Math.random() < dt * 26) spark.push({ x: x0 + dx[id] * fw - 16, y: y + LH * .36, a: 1, v: rnd(-14, -4) }); } else rock[id] ??= i * .3;
        const hx = x0 + dx[id] * fw, gy = y + LH * .34; g.fillStyle = brass(g, hx - 2, 0, hx + 2, 0); g.fillRect(hx - 1.6, gy - LH * .3, 3.2, LH * .3 + 3);
        g.save(); g.translate(hx, gy); g.rotate(mv ? Math.sin(rock[id] * 6.283) * .05 : Math.sin(t / 700 + i * 2) * .012); drawHorse(g, 0, 0, HS, COATS[i % 6], P?.color || "#ffffff", rock[id], { nr: i + 1 }); g.restore();
      });
      for (let i = spark.length - 1; i >= 0; i--) { const p = spark[i]; if ((p.a -= dt * 1.8) <= 0) { spark.splice(i, 1); continue; } p.x += p.v * dt; p.y -= 9 * dt; g.fillStyle = `rgba(205,190,150,${p.a * .4})`; g.beginPath(); g.arc(p.x, p.y, 2 + (1 - p.a) * 5, 0, 7); g.fill(); }
      g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ffc94a"; g.shadowColor = "rgba(255,150,30,.8)"; g.shadowBlur = 7 * d; let fs = 16; g.font = fs + "px Rye"; while (g.measureText(txt).width > W - 40 && fs > 9) g.font = --fs + "px Rye"; g.fillText(txt, 200, TB + 14); g.shadowBlur = 0;
      // Kugelbahn
      const bn = Math.floor((BB - BT) / 21); for (let i = 0; i <= bn; i++) { lamp(12, BT + i * 21, i, t, 4.2); lamp(W - 12, BT + i * 21, i, t, 4.2); }
      if (swal) { const x = X(swal.x), y = Y(swal.y), q = g.createRadialGradient(x, y, swal.r * .3, x, y, swal.r * 3), cc = ["", "255,197,49", "90,175,255", "255,84,66"][swal.v]; q.addColorStop(0, `rgba(${cc},${swal.a * .9})`); q.addColorStop(1, `rgba(${cc},0)`); g.fillStyle = q; g.fillRect(x - 70, y - 70, 140, 140); if (swal.a > .55) { const z = (swal.a - .55) / .45; ivory(g, x, y + (1 - z) * 5, LANE.r * (.55 + .4 * z), 0, z); } }
      if (swal && (swal.a -= dt * 1.8) <= 0) swal = null;
      trail.forEach((p, i) => { if (!on) return; g.fillStyle = `rgba(255,244,214,${i / 60})`; g.beginPath(); g.arc(X(p[0]), Y(p[1]), LANE.r * i / 9, 0, 7); g.fill(); });
      if (on || wait <= 0) ivory(g, X(ball.x), Y(ball.y), LANE.r, on ? (LANE.start - ball.y) / LANE.r : 0, 1);
      if (!on && wait <= -2 && l?.go <= 0 && !ended) { g.fillStyle = DARK; g.font = "15px Rye"; g.fillText("Kugel hochwischen!", 200, Y(LANE.start - 27)); }
      pops = pops.filter(p => (p.a -= dt) > 0); for (const p of pops) { g.globalAlpha = Math.min(1, p.a * 1.5); g.font = "38px Rye"; g.lineWidth = 7; g.strokeStyle = DARK; const y = p.y - (1.2 - p.a) * 46; g.strokeText(p.t, p.x, y); g.fillStyle = "#ffe27a"; g.fillText(p.t, p.x, y); g.globalAlpha = 1; }
      if (l?.go > 0) { g.font = "110px Rye"; g.lineWidth = 16; g.strokeStyle = DARK; const q = String(Math.min(3, Math.ceil(l.go))), y = (BT + BB) / 2; g.strokeText(q, 200, y); g.fillStyle = "#ffd75e"; g.fillText(q, 200, y); }
      g.textBaseline = "alphabetic";
    }; raf = requestAnimationFrame(frame); document.fonts?.load("20px Rye").then(() => artReady).then(() => bg = paint());
  }
  function result(s) {
    organ(false); const g = Object.values(s.rk).map(x => x.split(",")), rows = []; let p = 1; for (const x of g) { for (const id of x) { const P = Pn(id) || { name: "?", emoji: "?", color: "#888" }; rows.push(h("div", { class: "res" + (p === 1 ? " w" : "") }, h("span", { class: "pos" }, p), h("span", { class: "av", style: { background: P.color } }, P.emoji), h("b", { class: "grow" }, P.name), h("span", null, `Feld ${s.pos?.[id] || 0}`))); } p += x.length; }
    const w = Pn(g[0][0]); scr.replaceChildren(bar("Zieleinlauf"), h("div", { class: "scroll" }, h("h1", { class: "ctr", style: { fontSize: "36px", padding: "10px 0" } }, g[0].includes(me()) ? "Gewonnen!" : `${w?.name} gewinnt!`), h("div", { class: "list" }, rows), isHost ? [h("button", { class: "btn", onclick: () => H.begin() }, "Noch eine Fahrt!"), h("button", { class: "btn sec", onclick: () => H.again() }, "Zurück in die Lobby")] : h("p", { class: "ctr" }, "Der Gastgeber startet die nächste Fahrt.")));
  }
  return { render, stop: () => cancelAnimationFrame(raf) };
}
