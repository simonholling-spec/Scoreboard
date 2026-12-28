// Pferdewetten: heimlich wetten, anfeuern, sabotieren. Jeder am eigenen Handy.
import { h, sfx, rnd, ri, pick, clamp, shuffle, unlockAudio } from "../core.js";
import { BaseHost, groups } from "../net.js";
import { av, bild, chips, paint } from "../bild.js";
import { drawHorse, COATS, tex, tile, artReady } from "../art.js";
export const title = "Pferdewetten", rules = ["Wette geheim auf ein Pferd. Platz 1 zahlt die Quote, Platz 2 gibt den Einsatz zurück.", "Feuere im grünen Bereich an, sonst stolpert dein Pferd.", "Zwei Karten pro Rennen: hilf deinem Pferd oder sabotier andere.", "Zahl deine Wette vorher aus und nimm mit, was sie gerade wert ist."];
const NAMES = ["Schnapsnase", "Lahme Liesel", "Salami", "Pferdinand", "Hopfen Hugo", "Sattelschlepper", "Galoppka", "Letzte Runde", "Wiehernator", "Promilla", "Bierhengst", "Hufeisen Heidi", "Kater Karlo", "Traberpils", "Zechpreller", "Glühwürmchen"];
const HC = ["#ffc531", "#ff6b4a", "#5fdca4", "#59b8ff", "#ff8fc0"], LEN = 1000, RACES = 3, START = 100, GEDULD = 25; // Sekunden, bis der Gastgeber ohne Fehlende weitermachen darf
const ITEMS = { moehre: ["moehre", "Möhre", "Turbo fürs Pferd"], banane: ["banane", "Banane", "Pferd rutscht aus"], schnaps: ["schnaps", "Schnaps", "Super-Turbo oder rückwärts"], lasso: ["lasso", "Lasso", "zieht ans Pferd davor ran"] };

// ---------- Rennen rechnen ----------
export const newHorses = () => shuffle(NAMES).slice(0, 5).map((n, i) => ({ n, c: HC[i], f: rnd(.982, 1.022) }));
export const newSim = hs => ({ t: 0, m: [], h: hs.map(q => ({ f: q.f, x: 0, v: 0, tgt: 1, nt: 0, w: 1, b: 0, tu: 0, slip: 0, rev: 0, imm: 0, pull: 0 })), fin: [] });
export function tickSim(s, dt) {
  s.t += dt;
  for (const [i, q] of s.h.entries()) {
    if (s.t > q.nt) { q.tgt = rnd(.6, 1.4); q.nt = s.t + rnd(2, 4); }
    q.w += (q.tgt - q.w) * Math.min(1, dt * 1.4); q.b *= Math.exp(-dt * 1.1); q.b = clamp(q.b, -7, 13);
    let v = 27 * q.f * q.w + q.b; if (s.t < q.tu) v *= 1.75; if (s.t < q.rev) v = -14; if (s.t < q.slip) v *= .06;
    if (q.pull) { const a = Math.sign(q.pull) * Math.min(Math.abs(q.pull), 90 * dt); q.x += a; q.pull -= a; }
    q.v += (v - q.v) * Math.min(1, dt * 7); q.x = Math.max(0, q.x + q.v * dt);
    if (q.x >= LEN && !s.fin.includes(i)) s.fin.push(i);
  }
}
export function odds(hs, N = 500) { // Quote aus Testläufen ohne Eingriffe
  const w = hs.map(() => 0); for (let k = 0; k < N; k++) { const s = newSim(hs); while (!s.fin.length) tickSim(s, .1); w[s.fin.sort((a, b) => s.h[b].x - s.h[a].x)[0]]++; }
  return { p: w.map(x => Math.max(.03, x / N)), q: w.map(x => clamp(Math.round(9.5 * N / Math.max(x, 1)) / 10, 1.5, 12)) };
}
const chance = (s, prior) => { const mx = Math.max(...s.h.map(q => q.x)), pr = clamp(mx / LEN, 0, 1), T = 22 + (1 - pr) * 130, e = s.h.map((q, i) => prior[i] ** (1 - pr) * Math.exp((q.x + q.v * 1.2 - mx) / T)), sum = e.reduce((a, b) => a + b); return e.map(x => x / sum); };

// ---------- Zeichnen ----------
const coat = i => COATS[i % 6];
export const icon = (q, i = 0) => { const c = h("canvas", { width: 210, height: 159 }), g = c.getContext("2d"); artReady.then(() => { g.scale(3, 3); drawHorse(g, 34, 48, .46, coat(i), q.c, .5, { nr: i + 1 }); }); return c; };

// ---------- Gastgeber ----------
export class Host extends BaseHost {
  begin() { this.bet(); }
  aktiv() { const s = this.s; return Object.entries(this.players()).filter(([i, p]) => s.coins[i] != null && !s.raus?.[i] && !p.off).map(([i]) => i); }
  schluss() { const s = this.s; s.end = true; this.push(); this.finish(groups(s.coins), this.players()); }
  bet() {
    const s = this.s, hs = newHorses(), o = odds(hs), fin = s.r === RACES - 1; s.r++; s.ph = "bet"; this.prior = o.p; s.raus ||= {}; s.ok = {};
    s.hs = hs.map((q, i) => ({ n: q.n, c: q.c, q: fin ? Math.round(o.q[i] * 15) / 10 : o.q[i] })); this.hf = hs; s.it = {}; s.co = {}; s.rs = null;
    for (const id of Object.keys(this.players())) { if (s.raus[id]) { s.it[id] = []; continue; } if (s.coins[id] == null) s.coins[id] = START; if (s.coins[id] < 10) s.coins[id] = 20; s.it[id] = shuffle(Object.keys(ITEMS)).slice(0, 2); }
    this.clearActs(); this.r.put("/bets/" + s.r, null); this.push();
    for (const [id, p] of Object.entries(this.players())) if (p.bot) setTimeout(() => this.s.ph === "bet" && this.r.put(`/bets/${s.r}/${id}`, { h: ri(0, 4), a: Math.min(s.coins[id], pick([10, 20, 30, 50])) }), rnd(1500, 6000));
  }
  late() { // Nachzügler dürfen noch mitwetten
    const s = this.s, n = Object.keys(this.players()).filter(i => s.coins[i] == null); if (!n.length) return;
    for (const id of n) { s.coins[id] = START; s.it[id] = shuffle(Object.keys(ITEMS)).slice(0, 2); }
    this.push();
  }
  bets() { return this.r.tree?.bets?.[this.s.r] || {}; }
  start() {
    const s = this.s; s.bet = {}; for (const [id, b] of Object.entries(this.bets())) { const a = Math.floor(clamp(+b.a || 0, 0, s.coins[id] || 0)); if (a >= 1 && s.hs[b.h] && !s.raus[id]) { s.bet[id] = { h: b.h, a }; s.coins[id] -= a; } }
    this.sim = newSim(this.hf); this.go = 3.2; this.feed = []; this.fid = 0; this.cards = [300, 550, 780]; this.lp = 0; this.over = 0; s.ph = "race"; this.nextBot = rnd(4, 8); this.push(); this.pub();
  }
  say(t) { this.feed.push([++this.fid, t]); this.feed = this.feed.slice(-4); }
  pub() { const q = this.sim; this.r.live({ k: (this.k = (this.k || 0) + 1), r: this.s.r, go: Math.max(0, +this.go.toFixed(2)), x: q.h.map(a => +a.x.toFixed(1)), v: q.h.map(a => +a.v.toFixed(1)), st: q.h.map(a => q.t < a.slip ? "s" : q.t < a.rev ? "b" : q.t < a.tu ? "t" : "-").join(""), p: chance(q, this.prior).map(a => +a.toFixed(3)), f: this.feed }); }
  accepts(a) { const s = this.s; return a.r === s.r && (/^(ok|raus)$/.test(a.k) ? s.ph === "res" && !s.end : s.ph === "race" && this.go <= 0); }
  worth(id) { const s = this.s, b = s.bet[id]; return b ? Math.floor(b.a * s.hs[b.h].q * chance(this.sim, this.prior)[b.h] * .9) : 0; }
  act(a) {
    const s = this.s, q = this.sim, P = this.players()[a.p], o = q?.h[a.h]; if (!P) return; if (a.k === "ok" || a.k === "raus") { s[a.k][a.p] = 1; return this.push(); } if (this.over) return;
    if (a.k === "c") { const b = s.bet[a.p], x = b ? q.h[b.h] : null; if (x && !s.co[a.p]) x.b += a.q === 2 ? 5 : a.q === 1 ? 3 : -3; return; }
    if (a.k === "o") { const w = this.worth(a.p); if (!w || s.co[a.p]) return; s.co[a.p] = w; s.coins[a.p] += w; this.say(`${P.name} zahlt aus: ${w} Münzen`); return this.push(); }
    if (a.k === "i" && o && s.it[a.p]?.includes(a.i)) {
      s.it[a.p] = s.it[a.p].filter(i => i !== a.i); const n = s.hs[a.h].n; let t = `${P.name}: ${ITEMS[a.i][1]} auf ${n}`;
      if (a.i === "moehre") o.tu = q.t + 2.6;
      if (a.i === "banane") { if (q.t < o.imm) t += " – ausgewichen!"; else { o.slip = q.t + 1.7; o.imm = q.t + 4.5; } }
      if (a.i === "schnaps") { if (Math.random() < .55) { o.tu = q.t + 3.8; t += " – vollgas!"; } else { o.rev = q.t + 2; t += " – falsche Richtung!"; } }
      if (a.i === "lasso") { const f = q.h.filter(z => z.x > o.x).sort((x, y) => x.x - y.x)[0]; if (f) o.pull += Math.min(f.x - o.x, 110); else t += " – war schon vorn"; }
      this.say(t); this.push();
    }
  }
  tick(dt, n) {
    const s = this.s;
    if (s.ph === "bet") { this.late(); const ids = this.aktiv(), b = this.bets(); if (ids.every(i => b[i])) this.start(); return; }
    if (s.ph === "res" && !s.end) { const P = this.players(), ids = this.aktiv().filter(i => !P[i].bot); if (!ids.length) this.schluss(); else if (ids.every(i => s.ok[i])) this.bet(); return; } // jeder entscheidet selbst, ob er weitermacht
    if (s.ph !== "race") return;
    if (this.go > 0) { this.go -= dt; if (this.go <= 0) this.say("Und los!"); }
    else {
      const q = this.sim; for (let r = dt; r > 0; r -= .05) tickSim(q, Math.min(.05, r));
      if (this.cards.length && !this.over && Math.min(...q.h.map(a => a.x)) > this.cards[0]) { this.cards.shift(); const i = ri(0, 4); q.h[i].pull -= 65; this.say(`Streckenkarte: ${s.hs[i].n} fällt zurück`); }
      for (const [id, p] of Object.entries(this.players())) if (p.bot && s.bet[id] && Math.random() < dt * .7) q.h[s.bet[id].h].b += pick([3, 3, 5, -3]);
      if (q.t > this.nextBot) { this.nextBot = q.t + rnd(4, 9); const c = Object.entries(this.players()).filter(([i, p]) => p.bot && s.it[i]?.length), z = c.length && pick(c); if (z) { const i = pick(s.it[z[0]]), my = s.bet[z[0]]?.h ?? 0, lead = q.h.map((a, k) => k).filter(k => k !== my).sort((a, b) => q.h[b].x - q.h[a].x)[0]; this.act({ p: z[0], k: "i", i, h: i === "banane" ? lead : my }); } }
      if (q.fin.length && !this.over) { this.over = n; this.rank = [...q.h.keys()].sort((a, b) => q.h[b].x - q.h[a].x); this.say(`${s.hs[this.rank[0]].n} gewinnt!`); }
    }
    if (n - this.lp > 180) { this.lp = n; this.pub(); }
    if (this.over && n - this.over > 2600) this.result();
  }
  result() {
    const s = this.s, [a, b] = this.rank; s.rs = { a, b, d: {} };
    for (const id of Object.keys(s.coins)) { const t = s.bet[id]; if (!t) { s.rs.d[id] = 0; continue; } if (s.co[id]) { s.rs.d[id] = s.co[id] - t.a; continue; } const w = t.h === a ? Math.floor(t.a * s.hs[a].q) : t.h === b ? t.a : 0; s.coins[id] += w; s.rs.d[id] = w - t.a; }
    s.ph = "res"; s.r >= RACES ? this.schluss() : this.push();
  }
}

// ---------- Oberfläche ----------
export function view({ room, scr, bar, msg, quit, raus, S, ps, Pn, isHost, H, me, dead: gone }) {
  let shown = "", raf, betLocal = null;
  function render(s) {
    const v = s.ph + s.r + (s.coins?.[me()] == null ? "x" : "");
    if (s.ph === "bet") { if (shown !== v) { shown = v; betLocal = room.tree?.bets?.[s.r]?.[me()] || null; betting(); } return updBet(); }
    if (s.ph === "race") { if (shown !== v) { shown = v; race(); } return updRace(); }
    if (s.ph === "res") { if (shown !== v + !!s.end) { shown = v + !!s.end; result(); } updRes(); }
  }
  let bs, bb, bf, t0, rf;
  const wartet = f => { const k = shown, iv = setInterval(() => { if (gone() || shown !== k || !S()?.coins || S().ph === "lobby") return clearInterval(iv); f(); }, 1000); };
  function betting() {
    const s = S(), my = s.coins[me()] ?? 0; let sel = null, amt = Math.min(20, my); t0 = performance.now(); unlockAudio(); sfx.fanfare();
    bs = bf = null; if (s.coins[me()] == null) return msg("Du bist gleich dabei", "Einen Moment noch."); if (s.raus?.[me()] && !isHost) return msg("Du bist raus", `Deine ${my} Münzen zählen am Ende mit. Die anderen setzen gerade.`);
    const out = h("div", { class: "disp", style: { fontSize: "38px", textAlign: "center" } }), btn = h("button", { class: "btn", disabled: true, onclick: () => { betLocal = { h: sel, a: amt }; room.put(`/bets/${s.r}/${me()}`, betLocal); sfx.coin(); betting2(); } }, "Pferd wählen"), rows = s.hs.map((q, i) => h("button", { class: "hr", onclick: () => { sel = i; rows.forEach((r, k) => r.classList.toggle("on", k === i)); sfx.tap(); upd(); } }, icon(q, i), h("span", { class: "nm grow", style: { fontWeight: 800, color: q.c } }, q.n), h("span", { class: "q" }, "×" + String(q.q).replace(".", ","))));
    const upd = () => { out.replaceChildren(chips(amt)); if (sel !== null) { btn.disabled = false; btn.textContent = `Setzen: ${amt} bringt ${Math.floor(amt * s.hs[sel].q)}`; } }, set = v => () => { amt = clamp(v(), 1, my); sfx.tap(); upd(); };
    bf = h("div", { style: { width: "100%" } }); bs = h("p", { class: "mut ctr sm" });
    bb = h("div", { class: "scroll", style: { gap: "10px" } }, h("div", { class: "row" }, h("span", { class: "grow" }, s.r === RACES ? "Finale: Quoten mal 1,5" : "Geheim: zeig dein Handy keinem"), h("b", null, chips(my))), rows, h("h3", { class: "ctr", style: { fontSize: "22px" } }, "Dein Einsatz in diesem Rennen"), out, h("div", { class: "row" }, [["−10", () => amt - 10], ["+10", () => amt + 10], ["Hälfte", () => Math.floor(my / 2)], ["All in", () => my]].map(([t, v]) => h("button", { class: "btn " + (t === "All in" ? "red" : "sec"), style: { padding: "12px 4px", fontSize: "17px" }, onclick: set(v) }, t))), btn, h("button", { class: "btn sec", onclick: () => { betLocal = { h: -1, a: 0 }; room.put(`/bets/${s.r}/${me()}`, betLocal); sfx.tap(); betting2(); } }, "Dieses Rennen aussetzen"), bs, bf);
    scr.replaceChildren(bar(`Rennen ${s.r} von ${RACES}`), bb); upd(); if (betLocal || s.raus?.[me()]) betting2(); wartet(updBet);
  }
  function betting2() { const s = S(), q = s.hs[betLocal?.h]; bb.replaceChildren(h("div", { class: "mid" }, h("h2", { style: { fontSize: "34px" } }, q ? "Wette steht" : s.raus?.[me()] ? "Du bist raus" : "Du setzt aus"), q ? h("div", { class: "hr" }, icon(q, betLocal.h), h("span", { class: "grow", style: { fontWeight: 800, color: q.c } }, q.n), h("span", { class: "q" }, chips(betLocal.a))) : h("p", null, `Deine ${s.coins[me()]} Münzen bleiben, wie sie sind.`), bs, bf)); updBet(); }
  function updBet() { const s = S(), b = room.tree?.bets?.[s.r] || {}, w = fehlt(i => b[i]); if (!bs) return; bs.textContent = w.length ? "Es fehlen noch: " + w.join(", ") : "Alle haben sich entschieden"; ohne(bf, w, "Ohne Fehlende starten", () => H.start()); }
  const fehlt = hat => ps().filter(([i, p]) => S().coins[i] != null && !p.off && !S().raus?.[i] && !hat(i)).map(([, p]) => p.name);
  const ohne = (box, w, t, f) => { const an = isHost && w.length && performance.now() - t0 > GEDULD * 1000; if (!an) box.replaceChildren(); else if (!box.firstChild) box.append(h("button", { class: "btn sec", style: { width: "100%" }, onclick: f }, t, h("small", null, "wer nicht reagiert, setzt aus"))); };
  function updRes() { // Unter dem Zwischenstand: Weiter oder Aussteigen, jeder für sich
    const s = S(), id = me(), w = fehlt(i => s.ok?.[i] || Pn(i)?.bot), k = [s.end, s.raus?.[id], s.ok?.[id]].join(); if (!rf) return;
    if (rf.k !== k) { rf.k = k; const B = (c, t, sub, f) => h("button", { class: "btn " + c, onclick: f }, t, sub && h("small", null, sub)), act = a => () => { sfx.tap(); room.act({ p: id, r: s.r, k: a }); };
      rf.w = h("p", { class: "mut ctr sm" }); rf.b = h("div");
      rf.replaceChildren(...(s.end ? [h("div", { class: "row" }, B("sec", "Aussteigen", isHost ? "schließt den Tisch" : null, isHost ? quit : raus), isHost && B("", "Neustart", "jeder setzt neu", () => H.again())), !isHost && h("p", { class: "mut ctr sm" }, "Oder warten: Startet der Gastgeber neu, entscheidest du wieder über deinen Einsatz.")]
        : s.raus?.[id] ? [h("p", { class: "ctr" }, `Du bist raus. Deine ${s.coins[id]} Münzen zählen am Ende mit.`), rf.w, rf.b] : s.ok?.[id] ? [h("p", { class: "ctr plus" }, "Du bist weiter dabei."), rf.w, rf.b]
        : [h("div", { class: "row" }, B("sec", "Aussteigen", "Münzen behalten", act("raus")), B("", s.r === RACES - 1 ? "Zum Finale" : "Weiter", `Rennen ${s.r + 1} von ${RACES}`, act("ok"))), rf.w, rf.b]).filter(Boolean)); }
    if (!s.end) { rf.w.textContent = w.length ? "Es überlegen noch: " + w.join(", ") : ""; ohne(rf.b, w, "Ohne Fehlende weiter", () => H.bet()); }
  }

  let R = null;
  function race() {
    const s = S(), my = s.bet?.[me()], tr = h("div", { class: "track" }), feed = h("div", { class: "disp", style: { position: "absolute", left: "8px", right: "8px", top: "6px", textAlign: "center", fontSize: "19px", pointerEvents: "none", textShadow: "0 2px 0 #1c1511", color: "#fff4dc" } });
    const zone = h("i"), mark = h("em"), lab = h("span"), cheer = h("button", { class: "cheer", "aria-label": "Anfeuern" }, zone, mark, lab), items = h("div", { class: "row", style: { minHeight: "66px" } }), out = h("button", { class: "btn red", style: { padding: "11px" } }, "Wette auszahlen");
    scr.replaceChildren(bar(my ? s.hs[my.h].n : "Ohne Wette", h("b", null, my ? `${my.a} ×${String(s.hs[my.h].q).replace(".", ",")}` : "")), tr, h("div", { class: "ctl" }, my ? cheer : null, items, my ? out : null)); tr.append(feed);
    const c = h("canvas"); tr.prepend(c); const b = tr.getBoundingClientRect(), d = Math.min(3, devicePixelRatio || 1), W = 400, HH = 400 * b.height / b.width; c.width = b.width * d; c.height = b.height * d; const g = c.getContext("2d"); g.scale(c.width / W, c.height / HH);
    R = { x: [0, 0, 0, 0, 0], ph: [0, 1, 2, 3, 4], cam: 0, at: 0, k: -1, sel: null, items, out, my, used: new Set(), zw: .26, zp: .4, cd: 0, combo: 0, hoof: 0, fid: 0, puff: [] }; const Q = R;
    const newZone = () => { Q.zp = rnd(.05, .95 - Q.zw); zone.style.left = Q.zp * 100 + "%"; zone.style.width = Q.zw * 100 + "%"; }; newZone();
    const mpos = t => { const u = (t / Math.max(620, 1050 - Q.combo * 45)) % 2; return u < 1 ? u : 2 - u; }; let mt = 0;
    cheer.addEventListener("pointerdown", e => { e.preventDefault(); const n = performance.now(), l = room.tree?.live; if (n < Q.cd || !l || l.r !== s.r || l.go > 0 || S().co?.[me()]) return; Q.cd = n + 330; const m = mpos(mt), mid = Math.abs(m - Q.zp - Q.zw / 2), q = mid < Q.zw * .16 ? 2 : mid <= Q.zw / 2 ? 1 : -1;
      room.act({ p: me(), r: s.r, k: "c", q }); Q.combo = q > 0 ? Math.min(9, Q.combo + 1) : 0; Q.zw = clamp(.27 - Q.combo * .012, .15, .27); cheer.className = "cheer " + (q > 0 ? "hit" : "miss"); lab.textContent = q === 2 ? "PERFEKT!" : q === 1 ? "Weiter!" : "Gestolpert!"; Q.lt = n + 420; q > 0 ? sfx.tick(600 + Q.combo * 70) : sfx.bad(); newZone(); });
    out.onclick = () => { room.act({ p: me(), r: s.r, k: "o" }); out.disabled = true; sfx.coin(); };
    const TOP = Math.min(104, HH * .27), laneH = (HH - TOP - 14) / 5, laneY = i => TOP + laneH * (i + .86), HS = Math.min(.72, laneH / 100 * 1.32);
    c.addEventListener("pointerdown", e => { if (!Q.sel) return; const y = (e.clientY - c.getBoundingClientRect().top) / b.height * HH, i = clamp(Math.floor((y - TOP) / laneH), 0, 4); room.act({ p: me(), r: s.r, k: "i", i: Q.sel, h: i }); Q.used.add(Q.sel); Q.sel = null; sfx.good(); updRace(); });
    let last = performance.now(); cancelAnimationFrame(raf);
    const frame = n => {
      if (gone() || R !== Q || S()?.ph !== "race") return; raf = requestAnimationFrame(frame); const dt = Math.min(.05, Math.max(0, (n - last) / 1000)), l0 = room.tree?.live, l = l0 && l0.r === s.r ? l0 : null; last = n;
      if (l && l.k > Q.k) { Q.k = l.k; Q.at = n; for (const [id, t] of l.f || []) if (id > Q.fid) { Q.fid = id; feed.textContent = t; Q.ft = n + 2600; if (/Banane|Schnaps|Streckenkarte/.test(t)) sfx.crack(); else if (/gewinnt!/.test(t)) sfx.fanfare(); else sfx.good(); } if (my && !S().co?.[me()]) out.textContent = `Wette auszahlen: ${Math.floor(my.a * s.hs[my.h].q * l.p[my.h] * .9)}`; out.disabled = l.go > 0 || !!S().co?.[me()] || Math.max(...l.x) >= LEN; }
      if (n > Q.ft) feed.textContent = ""; const stale = l && n - Q.at > 5000; if (stale) { feed.textContent = "Warte auf den Gastgeber …"; Q.ft = n + 300; }
      const st = l?.st || "-----", age = Math.min(.5, (n - Q.at) / 1000);
      if (l) l.x.forEach((x, i) => { const t = x + (l.go > 0 ? 0 : l.v[i] * age); Q.x[i] += (t - Q.x[i]) * Math.min(1, dt * 9); Q.ph[i] += dt * (l.go > 0 || st[i] === "s" ? 0 : .7 + Math.abs(l.v[i]) * .165); if (l.go <= 0 && Math.random() < dt * (st[i] === "t" ? 40 : 15)) Q.puff.push({ i, x: Q.x[i] - 17 + rnd(-3, 3), a: 1, z: rnd(.7, 1.3), t: st[i] === "t" }); });
      const lead = Math.max(...Q.x), Z = 1.9, sx = x => 296 + (x - Math.max(lead, 118)) * Z; const cam = Math.max(lead, 118);
      // Tribüne läuft langsamer mit als die Bahn, das gibt Tiefe
      const sw = TOP * 2048 / 240; g.fillStyle = "#7fb0d8"; g.fillRect(0, 0, W, TOP); if (tex.stand.naturalWidth) for (let x = -((cam * .55) % sw); x < W; x += sw) g.drawImage(tex.stand, x, 0, sw + .5, TOP);
      tile(g, tex.turf, 0, TOP - 9, W, 11, cam * Z, 120, 60); tile(g, tex.dirt, 0, TOP, W, HH - TOP, cam * Z, 300, 150);
      if (!Q.sh) { Q.sh = g.createLinearGradient(0, TOP, 0, HH); Q.sh.addColorStop(0, "rgba(40,18,6,.42)"); Q.sh.addColorStop(.35, "rgba(40,18,6,.05)"); Q.sh.addColorStop(1, "rgba(255,226,170,.16)"); } g.fillStyle = Q.sh; g.fillRect(0, TOP, W, HH - TOP);
      const rail = (y, hh, sp, w) => { g.fillStyle = "rgba(30,12,4,.28)"; g.fillRect(0, y + 2, W, w * 1.3); for (let x = -((cam * Z) % sp); x < W; x += sp) { g.fillStyle = "#c9c4b8"; g.fillRect(x, y - hh, w * .9, hh + 1); g.fillStyle = "#fff"; g.fillRect(x, y - hh, w * .4, hh + 1); } g.fillStyle = "#b9b3a6"; g.fillRect(0, y - hh, W, w); g.fillStyle = "#fffdf6"; g.fillRect(0, y - hh, W, w * .6); }; rail(TOP + 1, 11, 46, 3);
      for (let i = 0; i < 5; i++) { const y = TOP + laneH * i; if (i) { g.fillStyle = "rgba(255,246,226,.3)"; for (let x = -((cam * Z) % 34); x < W; x += 34) g.fillRect(x, y, 17, 1.3); } if (my?.h === i) { const q = g.createLinearGradient(0, y, 0, y + laneH); q.addColorStop(0, "rgba(255,226,140,0)"); q.addColorStop(.7, "rgba(255,226,140,.34)"); q.addColorStop(1, "rgba(255,226,140,.1)"); g.fillStyle = q; g.fillRect(0, y, W, laneH); } if (Q.sel) { g.strokeStyle = "#ffc531"; g.globalAlpha = .5 + .5 * Math.sin(n / 110); g.lineWidth = 4; g.strokeRect(3, y + 2, W - 6, laneH - 4); g.globalAlpha = 1; } }
      for (let m = 250; m < LEN; m += 250) { const x = sx(m); if (x > -30 && x < W + 30) { g.fillStyle = "rgba(255,250,235,.4)"; g.fillRect(x, TOP, 3, HH - TOP); g.fillStyle = "#e8e2d4"; g.fillRect(x, TOP - 30, 3, 30); g.fillStyle = "#b3261e"; g.beginPath(); g.roundRect(x - 13, TOP - 42, 29, 15, 3); g.fill(); g.fillStyle = "#fff"; g.font = "800 10px Barlow"; g.textAlign = "center"; g.fillText(LEN - m + " m", x + 1.5, TOP - 31); } }
      const fx = sx(LEN) + 26; if (fx < W + 60) { const rows = 40, q = (HH - TOP - 14) / rows; for (let r = 0; r < rows; r++) for (let k = 0; k < 3; k++) { g.fillStyle = (r + k) % 2 ? "rgba(24,16,12,.9)" : "rgba(255,252,244,.95)"; g.fillRect(fx + k * 6, TOP + r * q, 6, q + .3); } g.fillStyle = "#d8d2c4"; g.fillRect(fx + 6, TOP - 56, 5, 58); g.fillStyle = "#fff"; g.fillRect(fx + 6, TOP - 56, 2, 58); g.fillStyle = "#b3261e"; g.beginPath(); g.roundRect(fx - 20, TOP - 74, 58, 22, 4); g.fill(); g.strokeStyle = "#f3cf74"; g.lineWidth = 1.5; g.stroke(); g.fillStyle = "#fff"; g.font = "16px Trikot"; g.textAlign = "center"; g.fillText("ZIEL", fx + 9, TOP - 57); }
      Q.puff = Q.puff.filter(p => (p.a -= dt * 1.7) > 0);
      for (let i = 0; i < 5; i++) {
        const x = sx(Q.x[i]), y = laneY(i), col = s.hs[i].c; for (const p of Q.puff) if (p.i === i) { const q = 1 - p.a; g.fillStyle = p.t ? `rgba(255,205,90,${p.a * .5})` : `rgba(214,184,146,${p.a * .42})`; g.beginPath(); g.ellipse(sx(p.x) - q * 16, y - q * 9, (4 + q * 12) * p.z, (3 + q * 8) * p.z, 0, 0, 7); g.fill(); }
        const nm = s.hs[i].n + (my?.h === i ? " (deins)" : ""); g.font = "800 11.5px Barlow"; const nw = g.measureText(nm).width + 26, nx = x > 215 ? 6 : W - nw - 6, ny = y - laneH * .72; g.fillStyle = "rgba(28,16,10,.62)"; g.beginPath(); g.roundRect(nx, ny, nw, 17, 8.5); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(nx + 10, ny + 8.5, 5, 0, 7); g.fill(); g.textAlign = "left"; g.fillStyle = "#fff6e0"; g.fillText(nm, nx + 19, ny + 12.7);
        if (x < -30) { g.fillStyle = col; g.beginPath(); g.moveTo(8, y - 12); g.lineTo(22, y - 21); g.lineTo(22, y - 3); g.fill(); } else drawHorse(g, x, y, HS, coat(i), col, Q.ph[i] / 3, { flip: st[i] === "b", fall: st[i] === "s", nr: i + 1, shadow: 1.5 });
        if (st[i] === "s") { paint(g, "stern", x + 18, y - laneH * .7, 24); }
      }
      g.fillStyle = "#1c1511"; g.fillRect(0, HH - 14, W, 14); for (let i = 0; i < 5; i++) { g.fillStyle = s.hs[i].c; g.beginPath(); g.arc(8 + Math.min(1, Q.x[i] / LEN) * 384, HH - 7, my?.h === i ? 6.5 : 4.5, 0, 7); g.fill(); }
      if (l?.go > 0) { g.font = "96px Trikot"; g.textAlign = "center"; g.lineWidth = 14; g.strokeStyle = "#1c1511"; const t = String(Math.max(1, Math.ceil(l.go - .2))); g.strokeText(t, 200, HH / 2 + 40); g.fillStyle = "#ffc531"; g.fillText(t, 200, HH / 2 + 40); }
      else if ((Q.hoof -= dt) < 0) { Q.hoof = .13; sfx.hoof(); }
      if (l && l.go <= 0) mt += dt * 1000; mark.style.left = mpos(mt) * 100 + "%"; if (n > (Q.lt || 0)) { lab.textContent = S().co?.[me()] ? "Wette ausgezahlt" : "Im Grünen tippen!"; cheer.className = "cheer"; }
    }; raf = requestAnimationFrame(frame); updRace();
  }
  function updRace() {
    if (!R) return; const s = S(), it = s.it?.[me()] ? Object.values(s.it[me()]) : [], co = s.co?.[me()]; if (co) { R.out.textContent = `Gesichert: ${co}`; R.out.disabled = true; }
    const av = it.filter(i => !R.used.has(i)); R.items.replaceChildren(...(R.sel ? [h("button", { class: "it on", onclick: () => { R.sel = null; updRace(); } }, h("b", null, bild(ITEMS[R.sel][0], 30)), "Pferd antippen!")] : av.length ? av.map(i => h("button", { class: "it", onclick: () => { R.sel = i; sfx.tap(); updRace(); } }, h("b", null, bild(ITEMS[i][0], 28), " " + ITEMS[i][1]), ITEMS[i][2])) : [h("p", { class: "mut ctr grow sm" }, s.raus?.[me()] ? "Du bist raus und schaust zu" : "Karten ausgespielt")]));
  }
  function result() {
    const s = S(), end = !!s.end, l = Object.entries(s.coins).filter(([i]) => Pn(i)).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)), d = s.rs.d[me()]; R = null; (d > 0 ? sfx.fanfare : d < 0 ? sfx.bad : sfx.tap)(); t0 = performance.now(); rf = h("div", { class: "fuss", style: { display: "grid", gap: "8px" } });
    scr.replaceChildren(bar(end ? "Endstand" : `Nach Rennen ${s.r}`), h("div", { class: "scroll" }, h("div", { class: "hr on" }, icon(s.hs[s.rs.a], s.rs.a), h("span", { class: "grow" }, h("b", { style: { color: s.hs[s.rs.a].c, fontSize: "19px" } }, s.hs[s.rs.a].n), h("br"), "gewinnt vor " + s.hs[s.rs.b].n), h("span", { class: "q" }, "×" + String(s.hs[s.rs.a].q).replace(".", ","))),
      d != null && h("h2", { class: "ctr", style: { fontSize: "44px", color: d > 0 ? "#5fdca4" : d < 0 ? "#ff6b4a" : "" } }, d > 0 ? `+${d}` : d < 0 ? `−${-d}` : "±0"),
      h("div", { class: "list" }, l.map(([id, c], i) => { const p = Pn(id), b = s.bet?.[id], x = s.rs.d[id]; return h("div", { class: "res" + (end && c === l[0][1] ? " w" : "") }, h("span", { class: "pos" }, i + 1), av(p), h("span", { class: "grow" }, h("b", null, p.name), h("br"), h("span", { class: "sm" }, b ? `${b.a} auf ${s.hs[b.h].n}${s.co?.[id] ? ", ausgezahlt" : ""}` : s.raus?.[id] ? "ausgestiegen" : "ausgesetzt")), h("span", { class: "ctr" }, h("b", { class: "disp", style: { fontSize: "22px" } }, c), h("br"), h("span", { class: x >= 0 ? "plus" : "minus" }, (x > 0 ? "+" : x < 0 ? "−" : "±") + Math.abs(x)))); }))), rf); wartet(updRes);
  }
  return { render, stop: () => cancelAnimationFrame(raf) };
}
