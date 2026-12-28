// Gemeinsame Bausteine: DOM-Helfer, Speicher, Statistik, Sound.
import { av, bild, zeichen, TIERE } from "./bild.js";
export function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "style" && typeof v === "object") for (const [a, b] of Object.entries(v)) a.startsWith("--") ? e.style.setProperty(a, b) : e.style[a] = b;
    else if (k === "svg") e.innerHTML = v; // nur für eigene, feste Grafiken
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...kids.flat(9).filter(k => k != null && k !== false).map(k => k instanceof Node ? k : String(k)));
  return e;
}
export const rnd = (a, b) => a + Math.random() * (b - a);
export const ri = (a, b) => Math.floor(rnd(a, b + 1));
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = ri(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const fmt = n => n.toLocaleString("de-DE");
export const COLORS = ["#ffc531", "#ff6b4a", "#5fdca4", "#59b8ff", "#ff8fc0", "#b99bff", "#ff9a3b", "#d6e34f"];
export const MOTIVE = TIERE;

// ---------- Speicher ----------
const KEY = "kurze-runde";
export const START_CHIPS = 0; // Chips gibt es nur über die Bank
export const hooks = {}; // hier hängt sich die gemeinsame Runde ein (crew.js)
const blank = () => ({ v: 2, players: [], matches: [], bank: [], admin: null, sel: [], sound: true, crew: null, me: null, out: [] });
function load() { try { const d = JSON.parse(localStorage.getItem(KEY)); return valid(d) ? upgrade({ ...blank(), ...d }) : blank(); } catch { return blank(); } }
// Alter Stand mit Gratis-Chips: Siege bleiben, das Chipskonto beginnt bei null
function upgrade(d) { if (d.v < 2) { d.v = 2; d.bank = []; d.players.forEach(p => { p.chips = p.base = 0; delete p.broke; }); d.matches.forEach(m => { delete m.d; }); } return d; }
export const valid = d => !!d && Array.isArray(d.players) && Array.isArray(d.matches)
  && d.players.every(p => p && typeof p.id === "string" && typeof p.name === "string" && Number.isFinite(p.chips) && /^#[0-9a-f]{6}$/i.test(p.color))
  && d.matches.every(m => m && typeof m.g === "string" && Array.isArray(m.r) && m.r.every(Array.isArray));
export let db = load();
export function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { alert("Speichern hat nicht geklappt – ist der Handyspeicher voll?"); } }
export function replaceDb(d) { db = upgrade({ ...blank(), ...d, v: d.v || 1 }); save(); }
export const people = () => db.players.filter(p => !p.gone);
export const byId = id => db.players.find(p => p.id === id);
export function addPlayer(p) { const n = { id: uid(), chips: START_CHIPS, base: 0, ...p }; db.players.push(n); save(); hooks.player?.(n); return n; }

// ranking: Gruppen vom besten zum schlechtesten, Gleichstand in derselben Gruppe.
// Einsatz: Jeder Verlierer zahlt höchstens so viel, wie der Sieger selbst riskiert hat.
export function record(game, ranking, stakes = {}) {
  const delta = {}, win = ranking[0], lose = ranking.slice(1).flat();
  for (const l of lose) for (const w of win) {
    const a = Math.floor(Math.min(stakes[l] || 0, stakes[w] || 0) / win.length);
    if (a) { delta[l] = (delta[l] || 0) - a; delta[w] = (delta[w] || 0) + a; }
  }
  for (const [id, d] of Object.entries(delta)) { const p = byId(id); if (p) p.chips += d; }
  const m = { id: uid(), t: Date.now(), g: game, r: ranking, d: delta }; db.matches.push(m); save(); hooks.match?.(m);
  return { delta };
}
// Chips nach einem Spiel mit echten Karten verschieben (zaehl.js)
export function umbuchen(game, ranking, d) { for (const [id, x] of Object.entries(d)) byId(id).chips += x; const m = { id: uid(), t: Date.now(), g: game, r: ranking, d }; db.matches.push(m); save(); hooks.match?.(m); return m; }
// Eintrag bleibt sichtbar (alt), zählt aber nicht mehr. r darf nie leer sein, sonst verwirft ihn die Datenbank.
export function zuruecknehmen(id) { const m = db.matches.find(x => x.id === id); if (!m?.d || Object.entries(m.d).some(([i, x]) => (byId(i)?.chips || 0) - x < 0)) return false; for (const [i, x] of Object.entries(m.d)) byId(i).chips -= x; m.alt = m.d; delete m.d; m.r = [["-"]]; save(); hooks.match?.(m); return true; }
// ---------- Bank ----------
// Jede Buchung bleibt für immer stehen, Fehler werden mit einer Gegenbuchung korrigiert.
export function book(id, a, by, x) { const p = byId(id); a = Math.round(a); if (!p || !a || p.chips + a < 0) return false; const e = { id: uid(), t: Date.now(), p: id, a, by, ...(x ? { x } : {}) }; db.bank.push(e); p.chips += a; save(); hooks.bank?.(e); return true; }
export const bankOf = id => { const o = { buy: 0, sell: 0 }; for (const e of db.bank) if (e.p === id) { if (e.x ? e.a < 0 : e.a > 0) o.buy += e.a; else o.sell -= e.a; } o.game = (byId(id)?.chips || 0) - o.buy + o.sell; return o; };
export const pinHash = t => { let x = 2166136261; for (const c of "kurze-runde:" + t) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x.toString(36); };
// Freie Einsatzwahl als Fenster
export function stakePicker(root, { title, max, now, note, done }) {
  let v = clamp(now, 0, max); const d = h("div", { class: "disp", style: { fontSize: "76px", color: "var(--akz)" } }), set = f => () => { v = clamp(f(), 0, max); d.textContent = fmt(v); sfx.tap(); }, B = (t, f, c = "sec") => h("button", { class: "btn " + c, style: { padding: "14px 4px", flex: 1, fontSize: "19px" }, onclick: set(f) }, t); d.textContent = fmt(v);
  const o = h("div", { class: "ov nacht", style: { zIndex: 50 } }, h("h2", { style: { fontSize: "28px" } }, title), d, h("p", null, note || `${fmt(max)} Chips verfügbar`), h("div", { class: "col", style: { maxWidth: "340px" } }, h("div", { class: "row", style: { width: "100%" } }, B("−50", () => v - 50), B("−10", () => v - 10), B("−1", () => v - 1)), h("div", { class: "row", style: { width: "100%" } }, B("+1", () => v + 1), B("+10", () => v + 10), B("+50", () => v + 50)), h("div", { class: "row", style: { width: "100%" } }, B("0", () => 0), B("Hälfte", () => Math.floor(max / 2)), B("All in", () => max, "red")), h("button", { class: "btn", style: { width: "100%" }, onclick: () => { o.remove(); sfx.coin(); done(v); } }, "Übernehmen"))); root.append(o);
}
const place = (m, id) => m.r.findIndex(g => g.includes(id));
export function h2h(a, b, game) {
  const o = { w: 0, l: 0, d: 0 };
  for (const m of db.matches) {
    if (game && m.g !== game) continue;
    const x = place(m, a), y = place(m, b);
    if (x < 0 || y < 0) continue;
    x < y ? o.w++ : x > y ? o.l++ : o.d++;
  }
  return o;
}
export function stats(id) {
  const ms = db.matches.filter(m => place(m, id) >= 0), won = m => m.r.length > 1 && place(m, id) === 0;
  let streak = 0, best = 0, cur = 0;
  for (const m of ms) { cur = won(m) ? cur + 1 : 0; best = Math.max(best, cur); }
  streak = cur;
  const games = {};
  for (const m of ms) { const g = games[m.g] ||= { n: 0, w: 0 }; g.n++; if (won(m)) g.w++; }
  let fear = null, prey = null;
  for (const p of db.players) {
    if (p.id === id) continue;
    const s = h2h(id, p.id), x = s.w - s.l;
    if (x < 0 && (!fear || x < fear.x)) fear = { p, x, s };
    if (x > 0 && (!prey || x > prey.x)) prey = { p, x, s };
  }
  const w = ms.filter(won).length;
  return { n: ms.length, w, rate: ms.length ? Math.round(w / ms.length * 100) : 0, streak, best, games, fear, prey };
}

// ---------- Sound ----------
let ac;
export function unlockAudio() { if (!db.sound) return; try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== "running") ac.resume(); } catch {} }
function tone(f, t = .1, type = "square", vol = .07, to, delay = 0) {
  if (!db.sound || !ac || ac.state !== "running") return;
  const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + delay;
  o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + t);
  g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(.0001, s + t);
  o.connect(g).connect(ac.destination); o.start(s); o.stop(s + t + .02);
}
function noise(t, vol, freq) {
  if (!db.sound || !ac || ac.state !== "running") return;
  const b = ac.createBuffer(1, ac.sampleRate * t, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b; f.type = "lowpass"; f.frequency.value = freq; g.gain.value = vol; s.connect(f).connect(g).connect(ac.destination); s.start();
}
const vib = p => { try { navigator.vibrate?.(p); } catch {} };
export const sfx = {
  tick: (f = 900) => tone(f, .035, "square", .05),
  tap: () => tone(420, .05, "triangle", .12),
  hit: (v = 1) => { noise(.07, Math.min(.35, .1 + v * .2), 2600); },
  good: () => { tone(620, .09, "triangle", .15); tone(930, .14, "triangle", .15, 0, .08); },
  bad: () => { tone(240, .28, "sawtooth", .08, 90); vib(80); },
  coin: () => { tone(1250, .05, "square", .05); tone(1680, .16, "square", .05, 0, .05); },
  boom: () => { noise(.9, .8, 700); tone(110, .7, "sine", .4, 30); vib([200, 60, 300]); },
  crack: () => { noise(.2, .35, 4500); vib(30); },
  hoof: () => noise(.04, .07, 900),
  fanfare: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, .2, "triangle", .16, 0, i * .12)),
};
let lock;
export async function keepAwake(on) { try { if (on) lock = await navigator.wakeLock?.request("screen"); else { await lock?.release(); lock = null; } } catch {} }

// ---------- Kontext für ein laufendes Spiel ----------
export function makeCtx(players, screen, stage, scoreBar) {
  const cl = []; let dead = false;
  const ctx = {
    players, root: stage, paused: false,
    get dead() { return dead; },
    kill() { if (dead) return; dead = true; cl.forEach(f => { try { f(); } catch {} }); },
    cleanup: f => cl.push(f),
    listen(t, ev, f, o) { t.addEventListener(ev, f, o); cl.push(() => t.removeEventListener(ev, f, o)); },
    wait: ms => new Promise(r => { // zählt nur, solange nicht pausiert ist
      let left = ms, t = performance.now(), id; const go = () => { const n = performance.now(); if (!ctx.paused) left -= n - t; t = n; if (dead) return; if (left <= 1) return r(); id = setTimeout(go, ctx.paused ? 120 : Math.min(left, 250)); }; id = setTimeout(go, Math.min(left, 250)); cl.push(() => clearTimeout(id)); }),
    every(ms, f) { const id = setInterval(() => dead || ctx.paused || f(), ms); cl.push(() => clearInterval(id)); return () => clearInterval(id); },
    loop(f) {
      let last = performance.now(), on = true;
      const go = t => { if (!on || dead) return; const dt = Math.min(.05, Math.max(0, (t - last) / 1000)); last = t; if (!ctx.paused) f(dt, t); requestAnimationFrame(go); };
      requestAnimationFrame(go); return () => { on = false; };
    },
    canvas(parent = stage) {
      const c = h("canvas"); parent.append(c);
      const r = parent.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1), W = 400, H = Math.round(400 * r.height / r.width);
      c.width = r.width * dpr; c.height = r.height * dpr;
      const g = c.getContext("2d"); g.scale(c.width / W, c.height / H);
      return { c, g, W, H, on(ev, f) { ctx.listen(c, ev, e => { e.preventDefault(); if (ev === "pointerdown") try { c.setPointerCapture(e.pointerId); } catch {}
        const b = c.getBoundingClientRect(); f((e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * H, e); }); } };
    },
    scores(list) {
      scoreBar.replaceChildren(...list.map(s => h("div", { class: (s.on ? "on " : "") + (s.out ? "out" : ""), style: { "--c": s.p.color } }, h("span", null, s.p.name), h("b", null, zeichen(s.v, 20), s.i && bild(s.i, 17)))));
    },
    overlay(cls, ...kids) { const o = h("div", { class: "ov " + cls }, ...kids); stage.append(o); return o; },
    handoff(p, text, btn = "Bin bereit") {
      return new Promise(r => {
        const o = ctx.overlay("full", av(p, 132), h("h2", null, p.name), text && h("p", null, text),
          h("button", { class: "btn pap", onclick: () => { sfx.tap(); o.remove(); r(); } }, btn));
        o.style.setProperty("--c", p.color);
      });
    },
    big: (x, s = 96) => h("div", { class: "big" }, zeichen(x, s)),
    choice(title, text, opts, cls = "", pic) {
      return new Promise(r => {
        const o = ctx.overlay(cls, pic && ctx.big(pic), h("h2", null, title), text && h("p", null, text),
          ...opts.map(q => h("button", { class: "btn " + (q.cls || "") + (q.p ? " mitbild" : ""), onclick: () => { sfx.tap(); o.remove(); r(q.v); } }, q.p && av(q.p, 38), q.t, q.s && h("small", null, q.s))));
      });
    },
    async toast(text, kind = "", ms = 1100) { const t = h("div", { class: "toast " + kind }, text); stage.append(t); await ctx.wait(ms); t.remove(); },
  };
  return ctx;
}
// Punkte -> Rangfolge mit Gleichständen
export function rankBy(players, score) {
  const vals = [...new Set(players.map(p => score(p)))].sort((a, b) => b - a);
  return vals.map(v => players.filter(p => score(p) === v).map(p => p.id));
}

// ---------- Kirmes: Drehorgel und Ansager ----------
let orgel;
export function organ(on, rate = 1) {
  clearInterval(orgel); orgel = null; if (!on) return;
  const M = [76, 0, 79, 84, 83, 81, 79, 0, 76, 72, 74, 76, 77, 0, 81, 86, 84, 83, 81, 0, 77, 74, 76, 77, 79, 78, 79, 88, 0, 84, 81, 80, 81, 86, 0, 81, 79, 76, 77, 76, 74, 71, 72, 0, 79, 72, 0, 0]; // eigene Walzermelodie
  const B = [48, 48, 43, 43, 50, 50, 43, 43, 48, 48, 50, 50, 43, 43, 48, 48], hz = n => 440 * 2 ** ((n - 69) / 12); let i = 0;
  orgel = setInterval(() => {
    if (document.hidden) return; const n = M[i % M.length], b = B[Math.floor(i / 3) % B.length];
    if (n) { tone(hz(n), .24, "square", .022); tone(hz(n + 12), .2, "triangle", .03); }
    if (i % 3 === 0) tone(hz(b), .2, "triangle", .1); else { tone(hz(b + 16), .08, "square", .012); tone(hz(b + 19), .08, "square", .012); }
    i++;
  }, 185 / rate);
}
export const bell = (n = 1) => { for (let i = 0; i < n; i++) { tone(1850, .5, "sine", .2, 0, i * .16); tone(2790, .35, "sine", .09, 0, i * .16); } };
export function speak(t) {
  if (!db.sound || !("speechSynthesis" in window)) return;
  try { if (speechSynthesis.speaking) return; const u = new SpeechSynthesisUtterance(t); u.lang = "de-DE"; u.rate = 1.15; u.pitch = .9; speechSynthesis.speak(u); } catch {}
}
