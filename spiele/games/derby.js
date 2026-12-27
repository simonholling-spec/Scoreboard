// Kirmes-Rennen wie am Fahrgeschäft: Kugel hochrollen, Loch treffen, Pferd rückt 1 bis 3 Felder vor.
import { h, sfx, rnd, clamp, organ, bell, speak, unlockAudio } from "../core.js";
import { BaseHost, groups } from "../net.js";
import { horse } from "./rennen.js";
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

const RED = "#8f1d1d", GOLD = "#e9b949", CREAM = "#fbe9c0", DARK = "#2a0f0c";
export function view({ room, scr, bar, S, Pn, isHost, H, me, dead }) {
  let shown = "", raf;
  function render(s) { const v = s.ph + s.r; if (shown === v) return; shown = v; if (s.ph === "race") race(s); if (s.ph === "res") result(s); }
  function race(s) {
    unlockAudio(); if (isHost) organ(true); const ids = Object.values(s.ids), n = ids.length, st = h("div", { class: "stage" }), c = h("canvas"); st.append(c); scr.replaceChildren(bar("Kirmes-Rennen", h("b", null, ids.includes(me()) ? `Nr. ${ids.indexOf(me()) + 1}` : "Zuschauer")), st);
    const bx = st.getBoundingClientRect(), d = Math.min(3, devicePixelRatio || 1), W = 400, HH = 400 * bx.height / bx.width; c.width = bx.width * d; c.height = bx.height * d; const g = c.getContext("2d"); g.scale(c.width / W, c.height / HH);
    const LT = 74, LH = Math.min(40, (HH * .4 - 30) / n), TB = LT + LH * n + 8, BT = TB + 38, BB = HH - 14, SY = (BB - BT) / LANE.h, SX = (W - 48) / LANE.w; // Bahn wird nur in der Höhe angepasst
    const X = x => 24 + x * SX, Y = y => BT + y * SY, dx = Object.fromEntries(ids.map(i => [i, 0])), rock = {}; let ball = { x: LANE.w / 2, y: LANE.start, vx: 0, vy: 0 }, on = false, wait = 0, pops = [], swal = null, k = -1, fid = 0, txt = "", drag = null, ended = false, trail = [], lastGo = 9;
    const pos = e => { const b = c.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * HH]; }, live = () => { const l = room.tree?.live; return l && l.r === s.r ? l : null; };
    c.addEventListener("pointerdown", e => { e.preventDefault(); const [x, y] = pos(e); if (!on && wait <= 0 && y > TB) { try { c.setPointerCapture(e.pointerId); } catch {} drag = { id: e.pointerId, p: [[x, y, e.timeStamp]] }; } });
    c.addEventListener("pointermove", e => { if (drag?.id === e.pointerId) drag.p.push([...pos(e), e.timeStamp]); });
    c.addEventListener("pointerup", e => { if (drag?.id !== e.pointerId) return; const p = [...drag.p, [...pos(e), e.timeStamp]]; drag = null; const l = p.at(-1), f = p.find(q => l[2] - q[2] <= 110) || p[0], t = Math.max(16, l[2] - f[2]) / 1000, vx = (l[0] - f[0]) / t, vy = (l[1] - f[1]) / t, L = live(); if (on || !L || L.go > 0 || ended || vy > -90 || p[0][1] - l[1] < 14) return; Object.assign(ball, launch(vx, vy)); on = true; trail = []; sfx.tap(); });
    c.addEventListener("pointercancel", () => drag = null);
    const horseY = i => LT + LH * (i + .5); let last = performance.now();
    const bulb = (x, y, i, t, r = 3.4) => { const o = (Math.floor(t / 170) + i) % 3 === 0; g.fillStyle = o ? "#fff6cf" : "#c98a2b"; if (o) { g.shadowColor = "#ffd75e"; g.shadowBlur = 12 * d; } g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.shadowBlur = 0; };
    const frame = t => {
      if (dead() || shown !== "race" + s.r) return; raf = requestAnimationFrame(frame); const dt = Math.min(.04, Math.max(0, (t - last) / 1000)), l = live(); last = t;
      if (l && l.k > k) { k = l.k; if (Math.ceil(l.go) < lastGo && l.go > 0) { lastGo = Math.ceil(l.go); sfx.tick(); } if (l.go <= 0 && lastGo !== -1) { lastGo = -1; bell(3); } if (l.f && l.f[0] !== fid) { fid = l.f[0]; txt = l.f[1]; } if (!ended && ids.some(i => l.pos?.[i] >= s.goal)) { ended = true; bell(7); organ(false); (l.pos[me()] >= s.goal ? sfx.fanfare : sfx.bad)(); } }
      if (on) { const r = roll(ball, dt); trail.push([ball.x, ball.y]); if (trail.length > 9) trail.shift(); if (r) { on = false; if (r === "out") { wait = .12; } else { wait = .55; swal = { ...r, a: 1 }; pops.push({ t: "+" + r.v, x: X(r.x), y: Y(r.y), a: 1.2, v: r.v }); sfx.hit(1); r.v === 3 ? sfx.fanfare() : r.v === 2 ? sfx.good() : sfx.coin(); if (!ended) room.act({ p: me(), r: s.r, k: "b", v: r.v }); } ball = { x: LANE.w / 2, y: LANE.start, vx: 0, vy: 0 }; } } else wait -= dt;
      // Bude
      g.fillStyle = RED; g.fillRect(0, 0, W, HH); g.fillStyle = "#6f1414"; for (let i = 0; i < 10; i += 2) g.fillRect(i * 40, 0, 40, HH);
      g.fillStyle = "#1d3557"; g.fillRect(8, 22, W - 16, 48); g.strokeStyle = GOLD; g.lineWidth = 4; g.strokeRect(8, 22, W - 16, 48); g.font = "25px Rye"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#5a1010"; g.fillText("PFERDERENNEN", 202, 50); g.fillStyle = GOLD; g.fillText("PFERDERENNEN", 200, 48);
      for (let i = 0; i < 20; i++) { g.fillStyle = i % 2 ? CREAM : "#c62828"; g.beginPath(); g.moveTo(i * 20, 0); g.lineTo(i * 20 + 20, 0); g.lineTo(i * 20 + 20, 13); g.arc(i * 20 + 10, 13, 10, 0, Math.PI); g.fill(); }
      for (let i = 0; i < 20; i++) { bulb(18 + i * 19.2, 27, i, t); bulb(18 + i * 19.2, 66, 20 - i, t); }
      // Rennbahn: Schienen mit Feldern, Pferde ruckeln mechanisch
      const x0 = 46, x1 = W - 34, fw = (x1 - x0) / s.goal;
      ids.forEach((id, i) => {
        const y = horseY(i), P = Pn(id), to = l?.pos?.[id] || 0; if (dx[id] < to) { const o = Math.floor(dx[id]); dx[id] = Math.min(to, dx[id] + dt * 4.2); rock[id] = (rock[id] || 0) + dt * 17; if (Math.floor(dx[id]) !== o && id === me()) sfx.hoof(); } else rock[id] = (rock[id] || 0) * Math.exp(-dt * 5);
        g.fillStyle = i % 2 ? "#2f7d4a" : "#28703f"; g.fillRect(8, y - LH / 2, W - 16, LH); if (id === me()) { g.fillStyle = "rgba(255,226,130,.22)"; g.fillRect(8, y - LH / 2, W - 16, LH); }
        g.fillStyle = DARK; g.fillRect(x0 - 6, y + LH * .3, x1 - x0 + 12, 3); g.fillStyle = "rgba(251,233,192,.55)"; for (let q = 0; q <= s.goal; q++) g.fillRect(x0 + q * fw - .5, y + LH * .3 - 3, q % 5 ? 1 : 2, q % 5 ? 4 : 8);
        for (let r = 0; r < 4; r++) for (let q = 0; q < 2; q++) { g.fillStyle = (r + q) % 2 ? "#111" : "#fff"; g.fillRect(x1 + q * 5, y - LH / 2 + r * LH / 4, 5, LH / 4); }
        const hx = x0 + dx[id] * fw; g.strokeStyle = GOLD; g.lineWidth = 2.5; g.beginPath(); g.moveTo(hx, y); g.lineTo(hx, y + LH * .3); g.stroke(); horse(g, hx, y - LH * .06, LH / 58, P?.color || "#fff", rock[id] || 0);
        g.fillStyle = P?.color || "#fff"; g.beginPath(); g.arc(20, y, Math.min(11, LH * .4), 0, 7); g.fill(); g.fillStyle = DARK; g.font = `${Math.min(15, LH * .55)}px Rye`; g.fillText(i + 1, 20, y + 1);
        g.font = `700 ${Math.min(11, LH * .4)}px Figtree`; g.textAlign = dx[id] > s.goal / 2 ? "left" : "right"; g.fillStyle = "rgba(255,246,220,.85)"; g.fillText(P?.name || "", dx[id] > s.goal / 2 ? 38 : x1 - 5, y - LH * .22); g.textAlign = "center";
      });
      g.strokeStyle = GOLD; g.lineWidth = 4; g.strokeRect(8, LT, W - 16, LH * n);
      g.fillStyle = DARK; g.beginPath(); g.roundRect(8, TB, W - 16, 27, 6); g.fill(); g.fillStyle = "#ffd75e"; let fs = 16; g.font = fs + "px Rye"; while (g.measureText(txt).width > W - 40 && fs > 9) g.font = --fs + "px Rye"; g.fillText(txt, 200, TB + 14);
      // Kugelbahn
      const gr = g.createLinearGradient(0, BT, 0, BB); gr.addColorStop(0, "#a8662f"); gr.addColorStop(1, "#dc9f58"); g.fillStyle = gr; g.beginPath(); g.roundRect(24, BT - 4, W - 48, BB - BT + 6, 10); g.fill(); g.strokeStyle = "rgba(90,45,15,.25)"; g.lineWidth = 1.5; for (let i = 1; i < 9; i++) { g.beginPath(); g.moveTo(24 + i * 39, BT); g.lineTo(24 + i * 39, BB); g.stroke(); }
      g.strokeStyle = GOLD; g.lineWidth = 5; g.beginPath(); g.roundRect(24, BT - 4, W - 48, BB - BT + 6, 10); g.stroke(); const bn = Math.floor((BB - BT) / 21); for (let i = 0; i <= bn; i++) { bulb(12, BT + i * 21, i, t, 4); bulb(W - 12, BT + i * 21, i, t, 4); }
      for (const o of HOLES) { const x = X(o.x), y = Y(o.y), q = swal && swal.x === o.x && swal.y === o.y ? swal.a : 0, col = ["", "#ffc531", "#4aa3ff", "#ff4a3d"][o.v]; if (q) { g.shadowColor = col; g.shadowBlur = 30 * d * q; } g.fillStyle = col; g.beginPath(); g.arc(x, y, o.r + 5 + q * 4, 0, 7); g.fill(); g.shadowBlur = 0; g.fillStyle = "#1b0b07"; g.beginPath(); g.arc(x, y, o.r, 0, 7); g.fill(); g.fillStyle = "rgba(255,255,255,.12)"; g.beginPath(); g.arc(x, y + 3, o.r - 3, 0, Math.PI); g.fill(); g.fillStyle = col; g.font = `${o.r * 1.15}px Rye`; g.fillText(o.v, x, y + 1); }
      if (swal && (swal.a -= dt * 1.8) <= 0) swal = null;
      g.fillStyle = "rgba(60,25,8,.35)"; g.fillRect(27, Y(LANE.start - 16), W - 54, 2);
      trail.forEach((p, i) => { if (!on) return; g.fillStyle = `rgba(255,255,255,${i / 40})`; g.beginPath(); g.arc(X(p[0]), Y(p[1]), LANE.r * i / 9, 0, 7); g.fill(); });
      if (on || wait <= 0) { const x = X(ball.x), y = Y(ball.y); g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.arc(x + 3, y + 4, LANE.r, 0, 7); g.fill(); const bg = g.createRadialGradient(x - 4, y - 4, 1, x, y, LANE.r); bg.addColorStop(0, "#fff"); bg.addColorStop(1, "#c9c0b0"); g.fillStyle = bg; g.beginPath(); g.arc(x, y, LANE.r, 0, 7); g.fill(); }
      if (!on && wait <= -2 && l?.go <= 0 && !ended) { g.fillStyle = DARK; g.font = "15px Rye"; g.fillText("Kugel hochwischen!", 200, Y(LANE.start - 27)); }
      pops = pops.filter(p => (p.a -= dt) > 0); for (const p of pops) { g.globalAlpha = Math.min(1, p.a * 1.5); g.font = "38px Rye"; g.lineWidth = 7; g.strokeStyle = DARK; const y = p.y - (1.2 - p.a) * 46; g.strokeText(p.t, p.x, y); g.fillStyle = "#ffe27a"; g.fillText(p.t, p.x, y); g.globalAlpha = 1; }
      if (l?.go > 0) { g.font = "110px Rye"; g.lineWidth = 16; g.strokeStyle = DARK; const q = String(Math.min(3, Math.ceil(l.go))), y = (BT + BB) / 2; g.strokeText(q, 200, y); g.fillStyle = "#ffd75e"; g.fillText(q, 200, y); }
      g.textBaseline = "alphabetic";
    }; raf = requestAnimationFrame(frame); document.fonts?.load("20px Rye");
  }
  function result(s) {
    organ(false); const g = Object.values(s.rk).map(x => x.split(",")), rows = []; let p = 1; for (const x of g) { for (const id of x) { const P = Pn(id) || { name: "?", emoji: "?", color: "#888" }; rows.push(h("div", { class: "res" + (p === 1 ? " w" : "") }, h("span", { class: "pos" }, p), h("span", { class: "av", style: { background: P.color } }, P.emoji), h("b", { class: "grow" }, P.name), h("span", null, `Feld ${s.pos?.[id] || 0}`))); } p += x.length; }
    const w = Pn(g[0][0]); scr.replaceChildren(bar("Zieleinlauf"), h("div", { class: "scroll" }, h("h1", { class: "ctr", style: { fontSize: "36px", padding: "10px 0" } }, g[0].includes(me()) ? "Gewonnen!" : `${w?.name} gewinnt!`), h("div", { class: "list" }, rows), isHost ? [h("button", { class: "btn", onclick: () => H.begin() }, "Noch eine Fahrt!"), h("button", { class: "btn sec", onclick: () => H.again() }, "Zurück in die Lobby")] : h("p", { class: "ctr" }, "Der Gastgeber startet die nächste Fahrt.")));
  }
  return { render, stop: () => cancelAnimationFrame(raf) };
}
