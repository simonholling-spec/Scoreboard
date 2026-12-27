// Pferderennen: jeder am eigenen Handy. Der Gastgeber rechnet das Rennen, alle anderen sehen live zu und greifen ein.
import { h, sfx, rnd, ri, pick, clamp, shuffle, uid, COLORS, EMOJIS, unlockAudio, keepAwake } from "../core.js";
import { FIREBASE_URL } from "../config.js";
export const online = () => !!FIREBASE_URL;
const NAMES = ["Schnapsnase", "Lahme Liesel", "Salami", "Pferdinand", "Hopfen Hugo", "Sattelschlepper", "Galoppka", "Letzte Runde", "Wiehernator", "Promilla", "Bierhengst", "Hufeisen Heidi", "Kater Karlo", "Traberpils", "Zechpreller", "Glühwürmchen"];
const HC = ["#ffc531", "#ff6b4a", "#5fdca4", "#59b8ff", "#ff8fc0"], LEN = 1000, RACES = 3, START = 100, BET_T = 35;
const ITEMS = { moehre: ["🥕", "Möhre", "Turbo fürs Pferd"], banane: ["🍌", "Banane", "Pferd rutscht aus"], schnaps: ["🥃", "Schnaps", "Super-Turbo oder rückwärts"], lasso: ["🪢", "Lasso", "zieht ans Pferd davor ran"] };

// ---------- Verbindung ----------
const setP = (tree, path, val) => { const k = path.split("/").filter(Boolean); if (!k.length) return val; tree = tree && typeof tree === "object" ? tree : {}; let t = tree; for (const q of k.slice(0, -1)) t = (t[q] && typeof t[q] === "object") ? t[q] : (t[q] = {}); val === null ? delete t[k.at(-1)] : t[k.at(-1)] = val; return tree; };
class Room {
  constructor(code, host, local) { Object.assign(this, { code, host, local, tree: null, subs: [], q: Promise.resolve(), ok: true }); this.base = `${FIREBASE_URL.replace(/\/+$/, "")}/rennen/${code}`; }
  emit(path) { this.subs.forEach(f => f(path)); }
  open() {
    if (this.local) return Promise.resolve();
    return new Promise((res, rej) => {
      const es = this.es = new EventSource(this.base + ".json"); let first = true; const to = setTimeout(() => rej(new Error("Keine Verbindung zur Datenbank.")), 9000);
      const on = (e, patch) => { const { path, data } = JSON.parse(e.data);
        const put = (p, v) => { if (this.host && !first && /^\/(s|live)(\/|$)/.test(p)) return; // eigene Daten kennt der Gastgeber besser
          if (this.host && p === "/" ) { this.tree = { ...(v || {}), ...(this.tree?.s ? { s: this.tree.s, live: this.tree.live } : {}) }; return; } this.tree = setP(this.tree, p, v); };
        if (patch) for (const [k, v] of Object.entries(data)) put(path.replace(/\/$/, "") + "/" + k, v); else put(path, data);
        if (first) { first = false; clearTimeout(to); res(); } this.ok = true; this.emit(path); };
      es.addEventListener("put", e => on(e)); es.addEventListener("patch", e => on(e, true)); es.addEventListener("cancel", () => { clearTimeout(to); rej(new Error("Die Datenbank lehnt den Zugriff ab. Bitte Regeln prüfen.")); }); es.onerror = () => { this.ok = false; this.emit("/net"); };
    });
  }
  req(method, path, val, tries = 3) { return fetch(`${this.base}${path}.json`, { method, body: JSON.stringify(val) }).then(r => { if (!r.ok) throw 0; }).catch(async () => { if (tries > 1 && !this.closed) { await new Promise(r => setTimeout(r, 600)); return this.req(method, path, val, tries - 1); } this.ok = false; }); }
  put(path, val) { this.tree = setP(this.tree, path, val === null ? null : structuredClone(val)); this.emit(path); return this.local ? Promise.resolve() : (this.q = this.q.then(() => this.req("PUT", path, val))); }
  live(val) { this.tree = setP(this.tree, "/live", val); this.emit("/live"); if (this.local || this.busy) return; this.busy = true; fetch(this.base + "/live.json", { method: "PUT", body: JSON.stringify(val) }).catch(() => {}).finally(() => this.busy = false); }
  act(val) { const k = uid(); this.put("/acts/" + k, val); }
  close() { this.closed = true; this.es?.close(); this.subs = []; }
}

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
export function horse(g, x, y, s, col, ph, st = "") {
  g.save(); g.translate(x, y); g.scale(s, s); if (st === "b") g.scale(-1, 1); if (st === "s") { g.translate(0, 9); g.rotate(1.1); } else g.translate(0, -Math.abs(Math.sin(ph)) * 4), g.rotate(Math.sin(ph) * .06);
  const dark = "#1c1511"; g.lineCap = "round"; g.lineJoin = "round";
  const leg = (lx, o, c) => { const a = Math.sin(ph + o) * .85, b = a + Math.max(0, Math.cos(ph + o)) * -.9 + .15, kx = lx + Math.sin(a) * 10, ky = 6 + Math.cos(a) * 10; g.strokeStyle = c; g.lineWidth = 4.2; g.beginPath(); g.moveTo(lx, 5); g.lineTo(kx, ky); g.lineTo(kx + Math.sin(b) * 9, ky + Math.cos(b) * 9); g.stroke(); };
  leg(-13, .7, "#4a2e1c"); leg(13, 3.6, "#4a2e1c");
  g.strokeStyle = dark; g.lineWidth = 5; g.beginPath(); g.moveTo(-19, -5); g.quadraticCurveTo(-30, -9 + Math.sin(ph) * 5, -35, 2 + Math.sin(ph) * 6); g.stroke();
  g.fillStyle = "#7d4e2d"; g.beginPath(); g.ellipse(0, 0, 21, 10.5, 0, 0, 7); g.fill();
  g.beginPath(); g.moveTo(9, -5); g.lineTo(22, -25); g.lineTo(31, -20); g.lineTo(20, 5); g.fill(); g.beginPath(); g.ellipse(31, -20, 10, 5.3, .5, 0, 7); g.fill(); g.beginPath(); g.moveTo(22, -24); g.lineTo(23, -32); g.lineTo(28, -25); g.fill();
  g.strokeStyle = dark; g.lineWidth = 4.5; g.beginPath(); g.moveTo(9, -10); g.lineTo(21, -27); g.stroke(); g.fillStyle = dark; g.beginPath(); g.arc(31, -22, 1.6, 0, 7); g.fill();
  leg(-10, 0, "#7d4e2d"); leg(15, 2.9, "#7d4e2d");
  g.fillStyle = col; g.fillRect(-9, -9, 15, 12); g.beginPath(); g.ellipse(-1, -17, 5.5, 9, .5, 0, 7); g.fill(); g.strokeStyle = col; g.lineWidth = 4; g.beginPath(); g.moveTo(1, -19); g.lineTo(12, -14); g.stroke();
  g.fillStyle = "#ffd9b0"; g.beginPath(); g.arc(5, -27, 5, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(5, -29, 5.8, Math.PI, 0); g.fill(); g.fillRect(5, -30, 9, 2.5);
  g.restore();
}
export const icon = (q) => { const c = h("canvas", { width: 140, height: 106 }), g = c.getContext("2d"); g.scale(2, 2); horse(g, 34, 31, .78, q.c, .8); return c; };

// ---------- Gastgeber ----------
class Host {
  constructor(room, finish) { this.r = room; this.finish = finish; this.seen = new Set(); this.bots = {}; this.s = { ph: "lobby", r: 0, coins: {} }; this.iv = setInterval(() => this.tick(), 50); room.subs.push(p => p.startsWith("/acts") || p === "/" ? this.acts() : 0); this.last = performance.now(); }
  players() { return this.r.tree?.players || {}; }
  push() { this.s.n = (this.s.n || 0) + 1; this.r.put("/s", this.s); }
  addBot() { const id = "bot" + uid(), used = Object.values(this.players()).map(p => p.name), n = pick(["Bot Bernd", "Bot Biggi", "Bot Bodo", "Bot Babsi", "Bot Benno"].filter(x => !used.includes(x))); if (n) this.r.put("/players/" + id, { name: n, emoji: "🤖", color: pick(COLORS), bot: true }); }
  bet() {
    const s = this.s, hs = newHorses(), o = odds(hs), fin = s.r === RACES - 1; s.r++; s.ph = "bet"; this.prior = o.p; this.end = performance.now() + BET_T * 1000; s.dur = BET_T;
    s.hs = hs.map((q, i) => ({ n: q.n, c: q.c, q: fin ? Math.round(o.q[i] * 15) / 10 : o.q[i] })); this.hf = hs; s.it = {}; s.co = {}; s.rs = null; this.seenBets = s.r;
    for (const id of Object.keys(this.players())) { if (s.coins[id] == null) s.coins[id] = START; if (s.coins[id] < 10) s.coins[id] = 20; s.it[id] = shuffle(Object.keys(ITEMS)).slice(0, 2); }
    this.r.put("/acts", null); this.seen.clear(); this.r.put("/bets/" + s.r, null); this.push();
    for (const [id, p] of Object.entries(this.players())) if (p.bot) setTimeout(() => this.s.ph === "bet" && this.r.put(`/bets/${s.r}/${id}`, { h: ri(0, 4), a: Math.min(s.coins[id], pick([10, 20, 30, 50])) }), rnd(1500, 6000));
  }
  late() { // Nachzügler dürfen noch mitwetten
    const s = this.s, n = Object.keys(this.players()).filter(i => s.coins[i] == null); if (!n.length) return;
    for (const id of n) { s.coins[id] = START; s.it[id] = shuffle(Object.keys(ITEMS)).slice(0, 2); }
    this.end = Math.max(this.end, performance.now() + 15000); s.dur = Math.ceil((this.end - performance.now()) / 1000); this.push();
  }
  bets() { return this.r.tree?.bets?.[this.s.r] || {}; }
  start() {
    const s = this.s; s.bet = {}; for (const [id, b] of Object.entries(this.bets())) { const a = Math.floor(clamp(+b.a || 0, 0, s.coins[id] || 0)); if (a >= 1 && s.hs[b.h]) { s.bet[id] = { h: b.h, a }; s.coins[id] -= a; } }
    this.sim = newSim(this.hf); this.go = 3.2; this.feed = []; this.fid = 0; this.cards = [300, 550, 780]; this.lp = 0; this.over = 0; s.ph = "race"; this.nextBot = rnd(4, 8); this.push(); this.pub();
  }
  say(t) { this.feed.push([++this.fid, t]); this.feed = this.feed.slice(-4); }
  pub() { const q = this.sim; this.r.live({ k: (this.k = (this.k || 0) + 1), r: this.s.r, go: Math.max(0, +this.go.toFixed(2)), x: q.h.map(a => +a.x.toFixed(1)), v: q.h.map(a => +a.v.toFixed(1)), st: q.h.map(a => q.t < a.slip ? "s" : q.t < a.rev ? "b" : q.t < a.tu ? "t" : "-").join(""), p: chance(q, this.prior).map(a => +a.toFixed(3)), f: this.feed }); }
  acts() { for (const [k, a] of Object.entries(this.r.tree?.acts || {})) if (!this.seen.has(k)) { this.seen.add(k); if (a && a.r === this.s.r && this.s.ph === "race" && this.go <= 0) this.act(a); } }
  worth(id) { const s = this.s, b = s.bet[id]; return b ? Math.floor(b.a * s.hs[b.h].q * chance(this.sim, this.prior)[b.h] * .9) : 0; }
  act(a) {
    const s = this.s, q = this.sim, P = this.players()[a.p], o = q.h[a.h]; if (!P || this.over) return;
    if (a.k === "c") { const b = s.bet[a.p], x = b ? q.h[b.h] : null; if (x && !s.co[a.p]) x.b += a.q === 2 ? 5 : a.q === 1 ? 3 : -3; return; }
    if (a.k === "o") { const w = this.worth(a.p); if (!w || s.co[a.p]) return; s.co[a.p] = w; s.coins[a.p] += w; this.say(`${P.name} steigt aus: ${w} 🪙`); return this.push(); }
    if (a.k === "i" && o && s.it[a.p]?.includes(a.i)) {
      s.it[a.p] = s.it[a.p].filter(i => i !== a.i); const n = s.hs[a.h].n; let t = `${P.name}: ${ITEMS[a.i][0]} auf ${n}`;
      if (a.i === "moehre") o.tu = q.t + 2.6;
      if (a.i === "banane") { if (q.t < o.imm) t += " – ausgewichen!"; else { o.slip = q.t + 1.7; o.imm = q.t + 4.5; } }
      if (a.i === "schnaps") { if (Math.random() < .55) { o.tu = q.t + 3.8; t += " – vollgas!"; } else { o.rev = q.t + 2; t += " – falsche Richtung!"; } }
      if (a.i === "lasso") { const f = q.h.filter(z => z.x > o.x).sort((x, y) => x.x - y.x)[0]; if (f) o.pull += Math.min(f.x - o.x, 110); else t += " – war schon vorn"; }
      this.say(t); this.push();
    }
  }
  tick() {
    const n = performance.now(), dt = Math.min(.3, (n - this.last) / 1000); this.last = n; const s = this.s;
    if (s.ph === "bet") { this.late(); const ids = Object.keys(this.players()).filter(i => s.coins[i] != null), b = this.bets(); if (n > this.end || (ids.every(i => b[i]))) this.start(); return; }
    if (s.ph !== "race") return;
    if (this.go > 0) { this.go -= dt; if (this.go <= 0) this.say("Und los!"); }
    else {
      const q = this.sim; for (let r = dt; r > 0; r -= .05) tickSim(q, Math.min(.05, r));
      if (this.cards.length && !this.over && Math.min(...q.h.map(a => a.x)) > this.cards[0]) { this.cards.shift(); const i = ri(0, 4); q.h[i].pull -= 65; this.say(`🃏 Streckenkarte: ${s.hs[i].n} fällt zurück`); }
      for (const [id, p] of Object.entries(this.players())) if (p.bot && s.bet[id] && Math.random() < dt * .7) q.h[s.bet[id].h].b += pick([3, 3, 5, -3]);
      if (q.t > this.nextBot) { this.nextBot = q.t + rnd(4, 9); const c = Object.entries(this.players()).filter(([i, p]) => p.bot && s.it[i]?.length), z = c.length && pick(c); if (z) { const i = pick(s.it[z[0]]), my = s.bet[z[0]]?.h ?? 0, lead = q.h.map((a, k) => k).filter(k => k !== my).sort((a, b) => q.h[b].x - q.h[a].x)[0]; this.act({ p: z[0], k: "i", i, h: i === "banane" ? lead : my }); } }
      if (q.fin.length && !this.over) { this.over = n; this.rank = [...q.h.keys()].sort((a, b) => q.h[b].x - q.h[a].x); this.say(`🏁 ${s.hs[this.rank[0]].n} gewinnt!`); }
    }
    if (n - this.lp > 180) { this.lp = n; this.pub(); }
    if (this.over && n - this.over > 2600) this.result();
  }
  result() {
    const s = this.s, [a, b] = this.rank; s.rs = { a, b, d: {} };
    for (const id of Object.keys(s.coins)) { const t = s.bet[id]; if (!t) { s.rs.d[id] = 0; continue; } if (s.co[id]) { s.rs.d[id] = s.co[id] - t.a; continue; } const w = t.h === a ? Math.floor(t.a * s.hs[a].q) : t.h === b ? t.a : 0; s.coins[id] += w; s.rs.d[id] = w - t.a; }
    s.ph = "res"; this.push(); if (s.r >= RACES) this.finish(s.coins, this.players());
  }
  again() { this.s = { ph: "lobby", r: 0, coins: {}, n: this.s.n }; this.r.put("/bets", null); this.push(); }
  stop() { clearInterval(this.iv); }
}

// ---------- Oberfläche (für alle gleich) ----------
export function mount(root, { code, host, local, me, roster = [], onResult, onExit }) {
  const isHost = !!host, room = new Room(code, isHost, local); let H = null, dead = false, view = "", myPid = null, prof = me, raf, betLocal = null, lastR = 0;
  const scr = h("div", { class: "screen" }), quit = () => { if (!confirm(isHost ? "Rennen für alle beenden?" : "Rennen verlassen?")) return; stop(); onExit(); };
  const stop = () => { if (dead) return; dead = true; cancelAnimationFrame(raf); H?.stop(); if (isHost && !local) room.put("", { s: { ph: "closed" } }).finally(() => room.close()); else room.close(); keepAwake(false); document.removeEventListener("visibilitychange", vis); };
  const vis = () => { if (!document.hidden) keepAwake(true); }; document.addEventListener("visibilitychange", vis);
  root.replaceChildren(scr); keepAwake(true);
  const S = () => room.tree?.s, ps = () => Object.entries(room.tree?.players || {}), Pn = id => room.tree?.players?.[id];
  const bar = (t, r) => h("div", { class: "bar" }, h("button", { class: "ib", "aria-label": "Verlassen", onclick: quit }, "✕"), h("h2", null, t), r);
  const msg = (t, sub) => scr.replaceChildren(bar("Pferderennen"), h("div", { class: "mid" }, h("h2", { style: { fontSize: "30px" } }, t), sub && h("p", { class: "mut" }, sub)));
  msg("Verbinde …");
  const key = "kr-pid-" + code; try { myPid = sessionStorage.getItem(key); } catch {}
  room.open().then(async () => {
    if (dead) return;
    if (isHost) { room.tree = { players: {} }; H = new Host(room, onResult); myPid = me.id; await room.put("", { players: { [me.id]: { name: me.name, emoji: me.emoji, color: me.color, acc: me.id } }, roster: roster.length ? roster : null, s: H.s, t: Date.now() }); if (local) { H.addBot(); H.addBot(); H.addBot(); } }
    room.subs.push(p => { if (!dead && !p.startsWith("/live")) render(); }); render();
  }).catch(e => !dead && msg("Klappt nicht", e.message));

  function join() {
    let nm = "", em = pick(EMOJIS), col = pick(COLORS), acc = null; try { const o = JSON.parse(localStorage.getItem("kr-me")); if (o) ({ name: nm, emoji: em, color: col } = o); } catch {}
    const go = p => { unlockAudio(); myPid = uid(); try { sessionStorage.setItem(key, myPid); localStorage.setItem("kr-me", JSON.stringify({ name: p.name, emoji: p.emoji, color: p.color })); } catch {} room.put("/players/" + myPid, p); };
    const taken = ps().map(([, p]) => p.acc), inp = h("input", { class: "field", maxlength: 12, placeholder: "Dein Name", value: nm }), ro = Object.values(room.tree.roster || {}).filter(p => !taken.includes(p.id));
    scr.replaceChildren(bar("Mitreiten"), h("div", { class: "scroll" }, ro.length && h("h3", { style: { fontSize: "22px" } }, "Wer bist du?"), ro.length && h("div", { class: "list" }, ro.map(p => h("button", { class: "pl", onclick: () => go({ name: p.name, emoji: p.emoji, color: p.color, acc: p.id }) }, h("span", { class: "av", style: { background: p.color } }, p.emoji), h("span", { class: "nm" }, p.name)))),
      h("h3", { style: { fontSize: "22px" } }, ro.length ? "Oder neu dabei" : "Wie heißt du?"), inp, h("div", { class: "row wrap" }, EMOJIS.slice(0, 12).map(e => h("button", { class: "em" + (e === em ? " on" : ""), onclick: ev => { em = e; ev.currentTarget.parentNode.querySelectorAll(".on").forEach(x => x.classList.remove("on")); ev.currentTarget.classList.add("on"); } }, e))),
      h("button", { class: "btn", onclick: () => { const n = inp.value.trim(); if (!n) return inp.focus(); go({ name: n, emoji: em, color: col }); } }, "Mitspielen")));
  }
  function render() {
    const s = S(); if (dead) return;
    if (!s) { if (view !== "none") { view = "none"; msg("Raum nicht gefunden", "Stimmt der Code? Der Gastgeber muss das Rennen geöffnet haben."); } return; }
    if (s.ph === "closed") { view = "closed"; return msg("Das Rennen ist vorbei", "Der Gastgeber hat den Raum geschlossen."); }
    if (!Pn(myPid)) { if (view !== "join") { view = "join"; join(); } return; }
    const v = s.ph + s.r + (s.coins?.[myPid] == null ? "x" : ""); if (s.ph === "lobby") { view = v; return lobby(); }
    if (s.ph === "bet") { if (view !== v) { view = v; betLocal = room.tree?.bets?.[s.r]?.[myPid] || null; betting(); } return updBet(); }
    if (s.ph === "race") { if (view !== v) { view = v; race(); } return updRace(); }
    if (s.ph === "res" && view !== v) { view = v; result(); }
  }
  function lobby() {
    const n = ps(), url = location.href.split(/[?#]/)[0] + "?r=" + code;
    const qrBox = h("div", { class: "qr" }); if (!local) import("../vendor/qrcode.js").then(({ default: q }) => { const c = q(0, "M"); c.addData(url); c.make(); qrBox.innerHTML = c.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); });
    scr.replaceChildren(bar("Pferderennen"), h("div", { class: "scroll", style: { alignItems: "center" } },
      !local && [h("div", { class: "code" }, code), qrBox, isHost && h("button", { class: "btn pap", onclick: async e => { const b = e.currentTarget; try { if (navigator.share) await navigator.share({ title: "Pferderennen", text: "Steig ein, das Rennen startet gleich:", url }); else { await navigator.clipboard.writeText(url); b.textContent = "Link kopiert"; } } catch (x) { if (x.name !== "AbortError") prompt("Link kopieren:", url); } } }, "Link teilen")],
      local && h("p", { class: "ctr" }, "Probelauf gegen Bots auf diesem Handy."),
      h("div", { class: "how", style: { width: "100%" } }, ["Wette geheim auf ein Pferd. Platz 1 zahlt die Quote, Platz 2 gibt den Einsatz zurück.", "Feuere im grünen Bereich an, sonst stolpert dein Pferd.", "Zwei Karten pro Rennen: hilf deinem Pferd oder sabotier andere.", "Steig vorher aus und nimm mit, was die Wette gerade wert ist."].map((t, i) => h("div", null, h("b", null, i + 1), h("span", null, t)))),
      h("div", { class: "list", style: { width: "100%" } }, n.map(([id, p]) => h("div", { class: "pl" }, h("span", { class: "av", style: { background: p.color } }, p.emoji), h("span", { class: "nm grow" }, p.name), isHost && id !== myPid && h("button", { class: "ib", "aria-label": p.name + " entfernen", onclick: () => room.put("/players/" + id, null) }, "✕")))),
      isHost ? h("div", { class: "row", style: { width: "100%" } }, n.length < 8 && h("button", { class: "btn sec", onclick: () => H.addBot() }, "+ Bot"), h("button", { class: "btn", disabled: n.length < 2, onclick: () => { unlockAudio(); H.bet(); } }, n.length < 2 ? "Warte auf Mitspieler" : "Rennen starten")) : h("p", { class: "mut" }, "Gleich geht's los. Der Gastgeber startet.")));
  }
  let bl, bs, bb, t0;
  function betting() {
    const s = S(), my = s.coins[myPid] ?? 0; let sel = null, amt = Math.min(20, my); t0 = performance.now(); unlockAudio(); sfx.fanfare();
    if (s.coins[myPid] == null) return msg("Du bist gleich dabei", "Einen Moment noch.");
    const out = h("div", { class: "disp", style: { fontSize: "38px", textAlign: "center" } }), btn = h("button", { class: "btn", disabled: true, onclick: () => { betLocal = { h: sel, a: amt }; room.put(`/bets/${s.r}/${myPid}`, betLocal); sfx.coin(); betting2(); } }, "Pferd wählen"), rows = s.hs.map((q, i) => h("button", { class: "hr", onclick: () => { sel = i; rows.forEach((r, k) => r.classList.toggle("on", k === i)); sfx.tap(); upd(); } }, icon(q), h("span", { class: "nm grow", style: { fontWeight: 800, color: q.c } }, q.n), h("span", { class: "q" }, "×" + String(q.q).replace(".", ","))));
    const upd = () => { out.textContent = amt + " 🪙"; if (sel !== null) { btn.disabled = false; btn.textContent = `Setzen: ${amt} bringt ${Math.floor(amt * s.hs[sel].q)}`; } }, set = v => () => { amt = clamp(v(), 1, my); sfx.tap(); upd(); };
    bl = h("span", { class: "disp", style: { fontSize: "26px", color: "#ffc531" } }); bs = h("p", { class: "mut ctr sm" });
    bb = h("div", { class: "scroll", style: { gap: "10px" } }, h("div", { class: "row" }, h("span", { class: "grow" }, s.r === RACES ? "Finale: Quoten mal 1,5" : "Geheim: zeig dein Handy keinem"), h("b", null, my + " 🪙")), rows, out, h("div", { class: "row" }, [["−10", () => amt - 10], ["+10", () => amt + 10], ["Hälfte", () => Math.floor(my / 2)], ["All in", () => my]].map(([t, v]) => h("button", { class: "btn " + (t === "All in" ? "red" : "sec"), style: { padding: "12px 4px", fontSize: "17px" }, onclick: set(v) }, t))), btn, bs);
    scr.replaceChildren(bar(`Rennen ${s.r} von ${RACES}`, bl), bb); upd(); if (betLocal) betting2();
    const iv = setInterval(() => { if (dead || S()?.ph !== "bet") return clearInterval(iv); bl.textContent = Math.max(0, Math.ceil(s.dur - (performance.now() - t0) / 1000)) + "s"; }, 250);
  }
  function betting2() { const s = S(), q = s.hs[betLocal.h]; bb.replaceChildren(h("div", { class: "mid" }, h("h2", { style: { fontSize: "34px" } }, "Wette steht"), h("div", { class: "hr" }, icon(q), h("span", { class: "grow", style: { fontWeight: 800, color: q.c } }, q.n), h("span", { class: "q" }, betLocal.a + " 🪙")), bs)); updBet(); }
  function updBet() { const s = S(), b = room.tree?.bets?.[s.r] || {}, w = ps().filter(([i]) => s.coins[i] != null && !b[i]).map(([, p]) => p.name); if (bs) bs.textContent = w.length ? "Es fehlen noch: " + w.join(", ") : "Alle haben gesetzt"; }

  let R = null;
  function race() {
    const s = S(), my = s.bet?.[myPid], tr = h("div", { class: "track" }), feed = h("div", { class: "disp", style: { position: "absolute", left: "8px", right: "8px", top: "6px", textAlign: "center", fontSize: "19px", pointerEvents: "none", textShadow: "0 2px 0 #1c1511", color: "#fff4dc" } });
    const zone = h("i"), mark = h("em"), lab = h("span"), cheer = h("button", { class: "cheer", "aria-label": "Anfeuern" }, zone, mark, lab), items = h("div", { class: "row", style: { minHeight: "66px" } }), out = h("button", { class: "btn red", style: { padding: "11px" } }, "Aussteigen");
    scr.replaceChildren(bar(my ? s.hs[my.h].n : "Ohne Wette", h("b", null, my ? `${my.a} 🪙 ×${String(s.hs[my.h].q).replace(".", ",")}` : "")), tr, h("div", { class: "ctl" }, my ? cheer : null, items, my ? out : null)); tr.append(feed);
    const c = h("canvas"); tr.prepend(c); const b = tr.getBoundingClientRect(), d = Math.min(3, devicePixelRatio || 1), W = 400, HH = 400 * b.height / b.width; c.width = b.width * d; c.height = b.height * d; const g = c.getContext("2d"); g.scale(c.width / W, c.height / HH);
    R = { x: [0, 0, 0, 0, 0], ph: [0, 1, 2, 3, 4], cam: 0, at: 0, k: -1, sel: null, items, out, my, used: new Set(), zw: .26, zp: .4, cd: 0, combo: 0, hoof: 0, fid: 0, puff: [] }; const Q = R;
    const newZone = () => { Q.zp = rnd(.05, .95 - Q.zw); zone.style.left = Q.zp * 100 + "%"; zone.style.width = Q.zw * 100 + "%"; }; newZone();
    const mpos = t => { const u = (t / Math.max(620, 1050 - Q.combo * 45)) % 2; return u < 1 ? u : 2 - u; }; let mt = 0;
    cheer.addEventListener("pointerdown", e => { e.preventDefault(); const n = performance.now(), l = room.tree?.live; if (n < Q.cd || !l || l.r !== s.r || l.go > 0 || S().co?.[myPid]) return; Q.cd = n + 330; const m = mpos(mt), mid = Math.abs(m - Q.zp - Q.zw / 2), q = mid < Q.zw * .16 ? 2 : mid <= Q.zw / 2 ? 1 : -1;
      room.act({ p: myPid, r: s.r, k: "c", q }); Q.combo = q > 0 ? Math.min(9, Q.combo + 1) : 0; Q.zw = clamp(.27 - Q.combo * .012, .15, .27); cheer.className = "cheer " + (q > 0 ? "hit" : "miss"); lab.textContent = q === 2 ? "PERFEKT!" : q === 1 ? "Weiter!" : "Gestolpert!"; Q.lt = n + 420; q > 0 ? sfx.tick(600 + Q.combo * 70) : sfx.bad(); newZone(); });
    out.onclick = () => { room.act({ p: myPid, r: s.r, k: "o" }); out.disabled = true; sfx.coin(); };
    const laneH = (HH - 74) / 5, laneY = i => 58 + laneH * (i + .62);
    c.addEventListener("pointerdown", e => { if (!Q.sel) return; const y = (e.clientY - c.getBoundingClientRect().top) / b.height * HH, i = clamp(Math.floor((y - 58) / laneH), 0, 4); room.act({ p: myPid, r: s.r, k: "i", i: Q.sel, h: i }); Q.used.add(Q.sel); Q.sel = null; sfx.good(); updRace(); });
    let last = performance.now(); cancelAnimationFrame(raf);
    const frame = n => {
      if (dead || R !== Q || S()?.ph !== "race") return; raf = requestAnimationFrame(frame); const dt = Math.min(.05, Math.max(0, (n - last) / 1000)), l0 = room.tree?.live, l = l0 && l0.r === s.r ? l0 : null; last = n;
      if (l && l.k > Q.k) { Q.k = l.k; Q.at = n; for (const [id, t] of l.f || []) if (id > Q.fid) { Q.fid = id; feed.textContent = t; Q.ft = n + 2600; if (/🍌|🥃|🃏/u.test(t)) sfx.crack(); else if (/🏁/u.test(t)) sfx.fanfare(); else sfx.good(); } if (my && !S().co?.[myPid]) out.textContent = `Aussteigen: ${Math.floor(my.a * s.hs[my.h].q * l.p[my.h] * .9)} 🪙`; out.disabled = l.go > 0 || !!S().co?.[myPid] || Math.max(...l.x) >= LEN; }
      if (n > Q.ft) feed.textContent = ""; const stale = l && n - Q.at > 5000; if (stale) { feed.textContent = "Warte auf den Gastgeber …"; Q.ft = n + 300; }
      const st = l?.st || "-----", age = Math.min(.5, (n - Q.at) / 1000);
      if (l) l.x.forEach((x, i) => { const t = x + (l.go > 0 ? 0 : l.v[i] * age); Q.x[i] += (t - Q.x[i]) * Math.min(1, dt * 9); Q.ph[i] += dt * (l.go > 0 ? 0 : 5 + Math.abs(l.v[i]) * .28); if (st[i] === "t" && Math.random() < dt * 22) Q.puff.push({ i, x: Q.x[i] - 14, a: 1 }); });
      const lead = Math.max(...Q.x), Z = 1.9, sx = x => 296 + (x - Math.max(lead, 118)) * Z; const cam = Math.max(lead, 118);
      g.fillStyle = "#59b8dd"; g.fillRect(0, 0, W, 58); g.fillStyle = "#3c8f63"; for (let i = 0; i < 9; i++) { const x = ((i * 70 - cam * .35) % 630 + 630) % 630 - 70; g.beginPath(); g.arc(x, 62, 34, Math.PI, 0); g.fill(); }
      for (let i = 0; i < 46; i++) { g.fillStyle = COLORS[(i * 5) % 8]; const x = ((i * 13 - cam * .8) % 598 + 598) % 598 - 20; g.beginPath(); g.arc(x, 50 + (i % 3) * 3 - Math.abs(Math.sin(n / 160 + i)) * 4, 5, 0, 7); g.fill(); } g.fillStyle = "#fff4dc"; g.fillRect(0, 56, W, 4);
      for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? "#b9793f" : "#c4854a"; g.fillRect(0, 60 + laneH * i, W, laneH + 1); if (my?.h === i) { g.fillStyle = "rgba(255,244,220,.22)"; g.fillRect(0, 60 + laneH * i, W, laneH); } if (Q.sel) { g.strokeStyle = "#ffc531"; g.globalAlpha = .5 + .5 * Math.sin(n / 110); g.lineWidth = 5; g.strokeRect(3, 62 + laneH * i, W - 6, laneH - 4); g.globalAlpha = 1; } }
      g.fillStyle = "rgba(255,244,220,.35)"; for (let m = 0; m <= LEN; m += 50) { const x = sx(m); if (x > -5 && x < W) g.fillRect(x, 60, m % 250 ? 1.5 : 5, HH - 74); }
      const fx = sx(LEN); if (fx < W + 30) for (let r = 0; r < (HH - 74) / 9; r++) for (let k = 0; k < 2; k++) { g.fillStyle = (r + k) % 2 ? "#1c1511" : "#fff"; g.fillRect(fx + k * 9 + 26, 60 + r * 9, 9, 9); }
      Q.puff = Q.puff.filter(p => (p.a -= dt * 2) > 0); for (const p of Q.puff) { g.globalAlpha = p.a; g.fillStyle = "#ffc531"; g.beginPath(); g.arc(sx(p.x), laneY(p.i) + 8, 9 * p.a, 0, 7); g.fill(); } g.globalAlpha = 1;
      for (let i = 0; i < 5; i++) { const x = sx(Q.x[i]), y = laneY(i), k = Math.min(1.05, laneH / 48); if (x < -25) { g.fillStyle = s.hs[i].c; g.beginPath(); g.moveTo(8, y); g.lineTo(22, y - 9); g.lineTo(22, y + 9); g.fill(); } else horse(g, x, y - 4, k, s.hs[i].c, Q.ph[i], st[i]); g.font = "700 12px Figtree"; g.textAlign = "left"; g.fillStyle = "rgba(28,21,17,.8)"; g.fillText(s.hs[i].n + (my?.h === i ? " (deins)" : ""), x > 200 ? 8 : 230, y - laneH * .62 + 15); if (st[i] === "s") { g.font = "20px sans-serif"; g.fillText("💫", x + 12, y - 16); } }
      g.fillStyle = "#1c1511"; g.fillRect(0, HH - 14, W, 14); for (let i = 0; i < 5; i++) { g.fillStyle = s.hs[i].c; g.beginPath(); g.arc(8 + Math.min(1, Q.x[i] / LEN) * 384, HH - 7, my?.h === i ? 6.5 : 4.5, 0, 7); g.fill(); }
      if (l?.go > 0) { g.font = "96px Lilita"; g.textAlign = "center"; g.lineWidth = 14; g.strokeStyle = "#1c1511"; const t = String(Math.max(1, Math.ceil(l.go - .2))); g.strokeText(t, 200, HH / 2 + 40); g.fillStyle = "#ffc531"; g.fillText(t, 200, HH / 2 + 40); }
      else if ((Q.hoof -= dt) < 0) { Q.hoof = .13; sfx.hoof(); }
      if (l && l.go <= 0) mt += dt * 1000; mark.style.left = mpos(mt) * 100 + "%"; if (n > (Q.lt || 0)) { lab.textContent = S().co?.[myPid] ? "Du bist ausgestiegen" : "Im Grünen tippen!"; cheer.className = "cheer"; }
    }; raf = requestAnimationFrame(frame); updRace();
  }
  function updRace() {
    if (!R) return; const s = S(), it = s.it?.[myPid] ? Object.values(s.it[myPid]) : [], co = s.co?.[myPid]; if (co) { R.out.textContent = `Gesichert: ${co} 🪙`; R.out.disabled = true; }
    const av = it.filter(i => !R.used.has(i)); R.items.replaceChildren(...(R.sel ? [h("button", { class: "it on", onclick: () => { R.sel = null; updRace(); } }, h("b", null, ITEMS[R.sel][0]), "Pferd antippen!")] : av.length ? av.map(i => h("button", { class: "it", onclick: () => { R.sel = i; sfx.tap(); updRace(); } }, h("b", null, ITEMS[i][0] + " " + ITEMS[i][1]), ITEMS[i][2])) : [h("p", { class: "mut ctr grow sm" }, "Karten ausgespielt")]));
  }
  function result() {
    const s = S(), end = s.r >= RACES, l = Object.entries(s.coins).filter(([i]) => Pn(i)).sort((a, b) => b[1] - a[1]), d = s.rs.d[myPid]; R = null; d > 0 ? sfx.fanfare() : sfx.bad();
    scr.replaceChildren(bar(end ? "Endstand" : `Nach Rennen ${s.r}`), h("div", { class: "scroll" }, h("div", { class: "hr on" }, icon(s.hs[s.rs.a]), h("span", { class: "grow" }, h("b", { style: { color: s.hs[s.rs.a].c, fontSize: "19px" } }, s.hs[s.rs.a].n), h("br"), "gewinnt vor " + s.hs[s.rs.b].n), h("span", { class: "q" }, "×" + String(s.hs[s.rs.a].q).replace(".", ","))),
      d != null && h("h2", { class: "ctr", style: { fontSize: "44px", color: d > 0 ? "#5fdca4" : d < 0 ? "#ff6b4a" : "" } }, d > 0 ? `+${d} 🪙` : d < 0 ? `−${-d} 🪙` : "±0"),
      h("div", { class: "list" }, l.map(([id, c], i) => { const p = Pn(id), b = s.bet?.[id], x = s.rs.d[id]; return h("div", { class: "res" + (end && c === l[0][1] ? " w" : "") }, h("span", { class: "pos" }, i + 1), h("span", { class: "av", style: { background: p.color } }, p.emoji), h("span", { class: "grow" }, h("b", null, p.name), h("br"), h("span", { class: "sm" }, b ? `${b.a} auf ${s.hs[b.h].n}${s.co?.[id] ? ", ausgestiegen" : ""}` : "keine Wette")), h("span", { class: "ctr" }, h("b", { class: "disp", style: { fontSize: "22px" } }, c), h("br"), h("span", { class: x >= 0 ? "plus" : "minus" }, (x > 0 ? "+" : x < 0 ? "−" : "±") + Math.abs(x)))); })),
      isHost ? h("button", { class: "btn", onclick: () => end ? H.again() : H.bet() }, end ? "Revanche" : s.r === RACES - 1 ? "Zum Finale" : "Nächstes Rennen") : h("p", { class: "mut ctr" }, "Der Gastgeber startet die nächste Runde.")));
  }
  return { stop };
}
