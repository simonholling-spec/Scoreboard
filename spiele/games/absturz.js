// Absturz: alle sitzen im selben Flieger. Abspringen sichert, danach darf man sabotieren und gegen die anderen wetten.
import { h, sfx, rnd, pick, clamp, unlockAudio } from "../core.js";
import { BaseHost, groups } from "../net.js";
import { av, bild, chips, paint, motiv } from "../bild.js";
export const title = "Absturz", rules = ["Jeder setzt Münzen. Im Flug steigt der Wert, bis der Flieger irgendwo zwischen ×1,5 und ×10 abstürzt.", "Rechtzeitig abspringen sichert deinen Gewinn. Wer drin sitzt, verliert alles.", "Nach dem Absprung wirst du fies: bohr den Tank an oder wette, dass jemand abstürzt.", "Jeder Springer lässt 10 % im Topf. Den bekommt, wer als Letzter abspringt."];
const FLIGHTS = 4, BET = 15, TEMPO = .07, MIN = 1.5, MAX = 10, SPANNE = "×1,5 und ×10"; export const mult = t => Math.exp(TEMPO * t);
// Absturz zwischen MIN und MAX: jeder zweite Flug kommt über ×3,9, jeder fünfte über ×6,8. Warten lohnt sich im Schnitt bis etwa ×3,7.
export const ziehe = (u = Math.random()) => MIN * (MAX / MIN) ** u, zeit = m => Math.log(m) / TEMPO;
export class Host extends BaseHost {
  begin() { this.prep(); }
  prep() { const s = this.s; s.r++; s.ph = "bet"; s.dur = BET; s.max = FLIGHTS; s.st = {}; s.out = {}; s.wet = {}; s.sab = {}; s.d = null; for (const id of Object.keys(this.players())) if (s.coins[id] == null) s.coins[id] = 100; else if (s.coins[id] < 10) s.coins[id] = 20; this.end = performance.now() + BET * 1000; this.clearActs(); this.push(); for (const [id, p] of Object.entries(this.players())) if (p.bot) setTimeout(() => this.s.ph === "bet" && this.act({ p: id, r: s.r, k: "bet", a: pick([10, 20, 30, 50]) }), rnd(800, 4000)); }
  accepts(a) { return a.r === this.s.r; }
  aboard() { const s = this.s; return Object.keys(s.st).filter(i => s.out[i] == null); }
  act(a) {
    const s = this.s, P = this.players(), nm = i => P[i]?.name; if (!P[a.p]) return;
    if (a.k === "bet" && s.ph === "bet" && s.st[a.p] == null && s.coins[a.p] != null) { const v = Math.floor(clamp(+a.a || 0, 1, s.coins[a.p])); s.st[a.p] = v; s.coins[a.p] -= v; return this.push(); }
    if (s.ph !== "fly" || this.go > 0 || this.over) return; const in_ = this.aboard();
    if (a.k === "jump" && in_.includes(a.p)) { const m = mult(this.t), lastOne = in_.length === 1 && Object.keys(s.st).length > 1; let w = Math.floor(s.st[a.p] * m); const c = lastOne ? 0 : Math.floor(w * .1); w -= c; s.pot += c; if (lastOne) { w += s.pot; s.pot = 0; } s.out[a.p] = w; s.coins[a.p] += w; this.say(lastOne ? `${nm(a.p)} springt als Letzter und holt den Topf!` : `${nm(a.p)} springt bei ×${m.toFixed(1).replace(".", ",")}`); this.push(); if (in_.length === 1) this.finishFlight(false); return; }
    if (s.st[a.p] != null && s.out[a.p] == null) return; // nur wer draußen ist, darf fies sein
    if (a.k === "sab" && !s.sab[a.p] && s.coins[a.p] >= 10) { s.sab[a.p] = true; s.coins[a.p] -= 10; this.crash = Math.max(zeit(MIN), this.t + (this.crash - this.t) * .75); this.say(`${nm(a.p)} bohrt den Tank an!`); this.dmg++; return this.push(); }
    if (a.k === "wet" && !s.wet[a.p] && in_.includes(a.h) && s.coins[a.p] >= 15) { s.coins[a.p] -= 15; s.wet[a.p] = a.h; this.say(`${nm(a.p)} wettet: ${nm(a.h)} stürzt ab!`); return this.push(); }
  }
  say(t) { this.f = [(this.f?.[0] || 0) + 1, t]; }
  start() { const s = this.s; for (const id of Object.keys(s.coins)) if (s.st[id] == null && this.players()[id]) { const v = Math.min(10, s.coins[id]); s.st[id] = v; s.coins[id] -= v; } s.ph = "fly"; s.pot = 0; this.go = 3; this.t = 0; this.dmg = 0; this.over = 0; this.lp = 0; this.say("Anschnallen!");
    this.crash = zeit(ziehe()); this.goal = Object.fromEntries(Object.entries(this.players()).filter(([, p]) => p.bot).map(([i]) => [i, 1.5 + Math.random() ** 1.4 * 6])); this.push(); this.pub(); }
  pub() { this.r.live({ k: (this.k = (this.k || 0) + 1), r: this.s.r, go: +Math.max(0, this.go).toFixed(2), t: +this.t.toFixed(2), x: this.over ? (this.boom ? 2 : 1) : 0, dmg: this.dmg, f: this.f }); }
  tick(dt, n) {
    const s = this.s; if (s.ph === "bet") { for (const id of Object.keys(this.players())) if (s.coins[id] == null) { s.coins[id] = 100; this.push(); } if (n > this.end || Object.keys(this.players()).every(i => s.st[i] != null)) this.start(); return; }
    if (s.ph !== "fly") return;
    if (this.go > 0) this.go -= dt; else if (!this.over) {
      this.t += dt; for (const [id, g] of Object.entries(this.goal)) { if (this.aboard().includes(id)) { if (mult(this.t) > g) this.act({ p: id, k: "jump" }); } else if (Math.random() < dt * .12) this.act({ p: id, k: pick(["sab", "wet"]), h: pick(this.aboard()) }); }
      if (!this.over && this.t >= this.crash) this.finishFlight(true);
    }
    if (n - this.lp > 220) { this.lp = n; this.pub(); }
    if (this.over && n - this.over > 3000) this.result();
  }
  finishFlight(boom) { this.over = performance.now(); this.boom = boom; this.say(boom ? `ABSTURZ bei ×${mult(this.t).toFixed(1).replace(".", ",")}` : "Alle draußen. Der Flieger ist leer."); this.pub(); }
  result() {
    const s = this.s, dead = this.boom ? this.aboard() : []; s.d = {}; for (const [w, v] of Object.entries(s.wet)) if (dead.includes(v)) s.coins[w] += s.wonBy = 15 + Math.max(20, Math.floor(s.st[v] * .8));
    for (const id of Object.keys(s.coins)) { const w = s.wet[id], hit = w && dead.includes(w); s.d[id] = (s.out[id] || 0) - (s.st[id] || 0) - (s.sab[id] ? 10 : 0) + (w ? (hit ? Math.max(20, Math.floor(s.st[w] * .8)) : -15) : 0); } delete s.wonBy;
    s.m = +mult(this.t).toFixed(2); s.boom = this.boom; s.ph = "res"; this.push(); if (s.r >= FLIGHTS) this.finish(groups(s.coins), this.players());
  }
}
const f1 = m => "×" + m.toFixed(2).replace(".", ",");
export function view({ room, scr, bar, S, ps, Pn, isHost, H, me, dead }) {
  let shown = "", raf, act = null; const send = a => room.act({ p: me(), r: S().r, ...a });
  function render(s) { const v = s.ph + s.r; if (shown !== v) { shown = v; act = null; s.ph === "bet" ? bet(s) : s.ph === "fly" ? fly(s) : result(s); } act?.(S()); }
  function bet(s) {
    unlockAudio(); const t0 = performance.now(), my = s.coins[me()] ?? 100; let amt = Math.min(20, my), sent = s.st?.[me()] != null; const cl = h("span", { class: "disp", style: { fontSize: "26px", color: "#d4ff2a" } }), num = h("div", { class: "disp", style: { fontSize: "74px" } }), w = h("p", { class: "mut" }), go = h("button", { class: "btn", style: { width: "100%" }, onclick: () => { sent = true; send({ k: "bet", a: amt }); sfx.coin(); act(S()); } }, "Einsteigen"), ctl = h("div", { class: "row", style: { width: "100%" } }, [["−10", () => amt - 10], ["+10", () => amt + 10], ["Hälfte", () => my / 2], ["All in", () => my]].map(([t, v]) => h("button", { class: "btn " + (t === "All in" ? "red" : "sec"), style: { padding: "13px 4px", fontSize: "17px" }, onclick: () => { amt = clamp(Math.floor(v()), 1, my); sfx.tap(); num.replaceChildren(chips(amt)); } }, t)));
    num.replaceChildren(chips(amt)); scr.replaceChildren(bar(`Flug ${s.r} von ${s.max}`, cl), h("div", { class: "mid" }, h("div", { class: "big" }, bild("flugzeug", 90)), h("p", null, `Du hast ${my} Münzen. Wie viele nimmst du mit?`), h("p", { class: "ctr" }, "Absturz irgendwo zwischen ", h("b", { style: { whiteSpace: "nowrap" } }, SPANNE)), num, ctl, go, w));
    act = q => { if (sent) { ctl.remove(); go.remove(); } const m = ps().filter(([i]) => q.st?.[i] == null).map(([, p]) => p.name); w.textContent = m.length ? "Es fehlen: " + m.join(", ") : "Alle an Bord"; };
    const iv = setInterval(() => { if (dead() || S()?.ph !== "bet") return clearInterval(iv); cl.textContent = Math.max(0, Math.ceil(s.dur - (performance.now() - t0) / 1000)) + "s"; }, 250);
  }
  function fly(s) {
    const st = h("div", { class: "track" }), c = h("canvas"), ctl = h("div", { class: "ctl", style: { minHeight: "150px", justifyContent: "center" } }), pot = h("b"); st.append(c); scr.replaceChildren(bar(`Flug ${s.r}`, pot), st, ctl);
    const b = st.getBoundingClientRect(), d = Math.min(3, devicePixelRatio || 1), W = 400, HH = 400 * b.height / b.width; c.width = b.width * d; c.height = b.height * d; const g = c.getContext("2d"); g.scale(c.width / W, c.height / HH);
    const jb = h("button", { class: "btn", style: { fontSize: "30px", padding: "30px 10px", width: "100%" }, onclick: () => { send({ k: "jump" }); jb.disabled = true; sfx.coin(); } }, "ABSPRINGEN"); let mode = "", known = new Set(), chutes = [], k = -1, at = 0, fid = 0, txt = "", boom = 0, wetMode = false, t = 0, smoke = [], last = performance.now();
    act = q => {
      pot.replaceChildren(q.pot ? chips(`Topf ${q.pot}`) : ""); for (const [i, w] of Object.entries(q.out || {})) if (!known.has(i)) { known.add(i); const P = Pn(i); chutes.push({ e: P?.emoji, c: P?.color, n: `${P?.name} +${w}`, x: 200 + rnd(-30, 30), y: HH * .42, vx: rnd(-26, 26) }); sfx.good(); }
      const inside = q.st?.[me()] != null && q.out?.[me()] == null, on = Object.keys(q.st || {}).filter(i => q.out?.[i] == null && i !== me()), m = inside ? "in" : "out" + !!q.sab?.[me()] + (q.wet?.[me()] || "") + wetMode + on.join() + q.coins[me()]; if (m === mode) return; mode = m;
      if (inside) return ctl.replaceChildren(jb); if (wetMode && on.length && !q.wet?.[me()]) return ctl.replaceChildren(h("p", { class: "ctr" }, "Wer stürzt ab?"), h("div", { class: "row wrap", style: { justifyContent: "center" } }, on.map(i => h("button", { class: "btn mitbild pap", style: { padding: "9px 14px" }, onclick: () => { wetMode = false; send({ k: "wet", h: i }); act(S()); } }, av(Pn(i), 36), Pn(i)?.name))));
      ctl.replaceChildren(h("p", { class: "ctr", style: { fontWeight: 800, color: "#5fdca4" } }, q.out?.[me()] != null ? `Gesichert: ${q.out[me()]} Münzen. Jetzt wird's fies:` : "Du schaust zu"), h("div", { class: "row" }, h("button", { class: "btn red", disabled: !!q.sab?.[me()] || q.coins[me()] < 10 || !on.length, onclick: () => { send({ k: "sab" }); sfx.crack(); } }, "Tank anbohren", h("small", null, "kostet 10")), h("button", { class: "btn sec", disabled: !!q.wet?.[me()] || q.coins[me()] < 15 || !on.length, onclick: () => { wetMode = true; act(S()); } }, q.wet?.[me()] ? `Wette auf ${Pn(q.wet[me()])?.name}` : "Auf Absturz wetten", h("small", null, q.wet?.[me()] ? "läuft" : "Einsatz 15"))));
    };
    const frame = n => {
      if (dead() || shown !== "fly" + s.r) return; raf = requestAnimationFrame(frame); const dt = Math.min(.05, Math.max(0, (n - last) / 1000)), l0 = room.tree?.live, l = l0?.r === s.r ? l0 : null; last = n;
      if (l && l.k > k) { k = l.k; at = n; if (l.f?.[0] !== fid) { fid = l.f[0]; txt = l.f[1]; if (/bohrt|wettet/.test(txt)) sfx.crack(); } if (l.x === 2 && !boom) { boom = n; sfx.boom(); jb.disabled = true; } }
      if (l) t = l.x || l.go > 0 ? l.t : Math.max(t, l.t + Math.min(.6, (n - at) / 1000)); const m = mult(t), up = Math.min(1, t / 30), hot = clamp((m - 1.5) / 7, 0, 1);
      const sky = g.createLinearGradient(0, 0, 0, HH); sky.addColorStop(0, `rgb(${40 + hot * 90},${120 - hot * 90},${190 - hot * 130})`); sky.addColorStop(1, `rgb(${140 + hot * 100},${200 - hot * 120},${230 - hot * 170})`); g.fillStyle = sky; g.fillRect(0, 0, W, HH);
      g.fillStyle = "rgba(255,255,255,.35)"; for (let i = 0; i < 7; i++) { const x = ((i * 91 - t * (60 + i * 14)) % 520 + 520) % 520 - 60, y = (i * 67 + t * 12) % HH; g.beginPath(); g.ellipse(x, y, 36, 11, 0, 0, 7); g.fill(); }
      const bd = boom ? (n - boom) / 1000 : 0, px = 190 + Math.sin(n / 700) * 16, py = HH * (.62 - up * .22) + Math.sin(n / 260) * (3 + hot * 5) + bd * bd * 300, a = boom ? Math.min(1.2, bd * 1.6) : -.2 + Math.sin(n / 400) * .04;
      if (l && (l.dmg || boom) && Math.random() < dt * 30) smoke.push({ x: px - 40, y: py, a: 1 }); smoke = smoke.filter(q => (q.a -= dt * .9) > 0); for (const q of smoke) { q.x -= dt * 90; q.y -= dt * 14; g.fillStyle = `rgba(30,25,25,${q.a * .6})`; g.beginPath(); g.arc(q.x, q.y, 22 - q.a * 12, 0, 7); g.fill(); }
      g.save(); g.translate(px, py); g.rotate(a); g.strokeStyle = "#1c1511"; g.lineWidth = 4; g.lineJoin = "round"; g.fillStyle = "#e33d2e"; g.beginPath(); g.moveTo(-62, -30); g.lineTo(-44, -6); g.lineTo(-66, -4); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#fff4dc"; g.beginPath(); g.ellipse(0, 0, 64, 21, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#e33d2e"; g.beginPath(); g.moveTo(-14, 6); g.lineTo(-34, 38); g.lineTo(-10, 38); g.lineTo(20, 6); g.closePath(); g.fill(); g.stroke(); g.save(); g.translate(66, 0); g.scale(1, boom ? .3 : Math.sin(n / 25)); g.fillStyle = "#1c1511"; g.fillRect(-3, -28, 6, 56); g.restore();
      const q = S(), on = Object.keys(q.st || {}).filter(i => q.out?.[i] == null); g.textAlign = "center"; g.textBaseline = "middle"; on.forEach((i, j) => { const x = (j - (on.length - 1) / 2) * Math.min(20, 100 / on.length); g.fillStyle = Pn(i)?.color || "#fff"; g.beginPath(); g.arc(x, -5, 10, 0, 7); g.fill(); g.fillStyle = "#fbfdfc"; g.beginPath(); g.arc(x, -5, 8, 0, 7); g.fill(); paint(g, motiv(Pn(i)?.emoji), x, -5, 13); }); g.restore();
      g.textAlign = "center"; g.textBaseline = "middle"; for (const p of chutes) { p.y += dt * 46; p.x += p.vx * dt; g.fillStyle = p.c; g.strokeStyle = "#1c1511"; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, 22, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(p.x - 20, p.y); g.lineTo(p.x, p.y + 26); g.lineTo(p.x + 20, p.y); g.stroke(); g.fillStyle = "#fbfdfc"; g.beginPath(); g.arc(p.x, p.y + 30, 13, 0, 7); g.fill(); paint(g, motiv(p.e), p.x, p.y + 30, 21); g.font = "800 14px Barlow"; g.fillStyle = "#fff"; g.fillText(p.n, p.x, p.y + 54); }
      g.textAlign = "center"; g.textBaseline = "middle"; if (boom && bd < .35) { g.fillStyle = `rgba(255,240,200,${1 - bd / .35})`; g.fillRect(0, 0, W, HH); }
      g.font = `${l?.go > 0 ? 70 : 62 + hot * 22}px Trikot`; g.lineWidth = 12; g.strokeStyle = "#1c1511"; const big = l?.go > 0 ? "Start in " + Math.ceil(l.go) : boom ? "ABSTURZ!" : f1(m); if (l?.go > 0) g.font = "46px Trikot"; g.strokeText(big, 200, 50); g.fillStyle = boom ? "#ff5d3b" : "#ffb13b"; g.fillText(big, 200, 50); g.font = "18px Trikot"; g.lineWidth = 6; g.strokeText(txt, 200, 98); g.fillStyle = "#fff4dc"; g.fillText(txt, 200, 98); g.font = "700 15px Barlow"; g.lineWidth = 4; const sp = "Absturz zwischen " + SPANNE; g.strokeText(sp, 200, HH - 18); g.fillText(sp, 200, HH - 18); g.textBaseline = "alphabetic";
      const mine = q.st?.[me()]; if (mode === "in") { jb.textContent = l?.go > 0 ? "Gleich geht's los" : `ABSPRINGEN: ${Math.floor(mine * m)}`; if (l?.go > 0) jb.disabled = true; else if (!boom && !jb.gone && jb.disabled && !jb.was) { jb.disabled = false; jb.was = true; } }
      if (l && l.go <= 0 && !l.x && Math.floor(n / Math.max(90, 420 - t * 11)) !== frame.q) { frame.q = Math.floor(n / Math.max(90, 420 - t * 11)); sfx.tick(300 + t * 26); }
    }; raf = requestAnimationFrame(frame);
  }
  function result(s) {
    const end = s.r >= s.max, L = Object.entries(s.coins).filter(([i]) => Pn(i)).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)), d = s.d?.[me()]; d > 0 ? sfx.fanfare() : sfx.bad();
    scr.replaceChildren(bar(end ? "Endstand" : `Nach Flug ${s.r}`), h("div", { class: "scroll" }, h("h2", { class: "ctr", style: { fontSize: "30px" } }, s.boom ? `Abgestürzt bei ${f1(s.m)}` : "Alle rechtzeitig raus"), d != null && h("h2", { class: "ctr", style: { fontSize: "44px", color: d > 0 ? "#5fdca4" : d < 0 ? "#ff6b4a" : "" } }, d > 0 ? `+${d}` : d < 0 ? `−${-d}` : "±0"),
      h("div", { class: "list" }, L.map(([id, c], i) => { const p = Pn(id), x = s.d?.[id] || 0, w = s.wet?.[id]; return h("div", { class: "res" + (end && c === L[0][1] ? " w" : "") }, h("span", { class: "pos" }, i + 1), av(p), h("span", { class: "grow" }, h("b", null, p.name), h("div", { class: "sm" }, [s.out?.[id] != null ? "abgesprungen" : s.st?.[id] != null && s.boom ? "abgestürzt" : "", s.sab?.[id] && "hat gebohrt", w && `gegen ${Pn(w)?.name} gewettet`].filter(Boolean).join(", "))), h("span", { class: "ctr" }, h("b", { class: "disp", style: { fontSize: "22px" } }, c), h("div", { class: x >= 0 ? "plus" : "minus" }, (x > 0 ? "+" : x < 0 ? "−" : "±") + Math.abs(x)))); })),
      isHost ? h("button", { class: "btn", onclick: () => end ? H.again() : H.prep() }, end ? "Revanche" : "Nächster Flug") : h("p", { class: "mut ctr" }, "Der Gastgeber startet den nächsten Flug.")));
  }
  return { render, stop: () => cancelAnimationFrame(raf) };
}
