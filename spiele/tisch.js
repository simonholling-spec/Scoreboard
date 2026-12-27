// Tischspiele: Ein Spiel ist ein Ablauf (script), der Szenen zeigt und Spieler etwas fragt.
// Derselbe Ablauf läuft mit eigenen Handys (Gastgeber rechnet) oder reihum an einem Handy.
import { h, sfx, rnd, pick } from "./core.js";
import { BaseHost } from "./net.js";
const A = x => Object.values(x || {}), av = (p, s) => h("span", { class: "av", style: { background: p?.color || "#888", ...(s ? { width: s + "px", height: s + "px", fontSize: s * .54 + "px" } : {}) } }, p?.emoji || "?");
export const die = (k, v) => h("div", { class: "die " + k, style: k ? {} : { background: "#fff4dc" } }, v);
export const scoreEls = list => A(list).map(s => h("div", { class: (s.on ? "on " : "") + (s.out ? "out" : ""), style: { "--c": s.color } }, h("span", null, s.name), h("b", null, s.v)));

// ---------- Anzeige, für beide Spielarten gleich ----------
class UI {
  constructor(root, mod, P, me) { Object.assign(this, { root, mod, P, me, sn: null, q: null }); this.a = h("div", { class: "ta" }); this.b = h("div", { class: "tb" }); root.append(this.a, this.b); }
  scene(sn) { this.sn = sn; if (sn?.sfx) sfx[sn.sfx]?.(); this.root.className = this.root.className.replace(/ ?sc-\w+/g, "") + (sn?.cls ? " sc-" + sn.cls : ""); clearInterval(this.iv); if (sn?.tick) { let i = 0; this.iv = setInterval(() => { if (!document.hidden && (++i % 9 > 4 || i % 2)) sfx.tick(i % 11 < 3 ? 1300 : 850); }, 240); } this.drawA(); }
  drawA() {
    const s = this.sn || {}, q = this.q, B = s.board && this.mod.boards?.[s.board.t], hide = q && !B && !q.keep;
    this.a.style.display = hide ? "none" : ""; if (hide) return; this.a.classList.toggle("cp", !!(q || B));
    this.a.replaceChildren(...[s.dice && h("div", { class: "row" }, A(s.dice).map(d => die(d.k, d.v)), s.sum && h("h2", null, "= " + s.sum)), s.big && h("div", { class: "big" + (s.tick ? " wob" : "") }, s.big), s.av && h("div", { class: "row wrap", style: { justifyContent: "center" } }, A(s.av).map(i => h("span", { class: "ctr" }, av(this.P(i), 60), h("b", { class: "sm" }, this.P(i)?.name)))), s.title && h("h2", null, s.title), s.text && h("p", null, s.text), s.rows && h("div", { class: "list", style: { width: "100%" } }, A(s.rows).map(r => h("div", { class: "res" + (r.w ? " w" : ""), style: { textAlign: "left" } }, av(this.P(r.id)), h("span", { class: "grow" }, h("b", null, this.P(r.id)?.name), r.t && h("div", { class: "sm" }, r.t)), h("b", { class: "disp", style: { fontSize: "23px" } }, r.v)))),
      B && B(s.board, { P: this.P, me: this.me(), cells: q?.cells ? new Set(A(q.cells)) : null, tap: v => this.q?.cells && this.done(v) })].filter(Boolean));
  }
  done(v) { const q = this.q, cb = this.cb; if (!q) return; this.q = this.cb = null; sfx.tap(); this.b.replaceChildren(); this.drawA(); cb(v); }
  ask(q, cb, who) {
    this.q = q; this.cb = cb; this.drawA(); if (!q) return this.b.replaceChildren();
    const W = q.w && this.mod.widgets?.[q.w]; this.b.replaceChildren(...[who && h("div", { class: "row who" }, av(who, 34), h("b", null, who.name)), q.big && h("div", { class: "big" }, q.big), q.title && h("h2", null, q.title), q.text && h("p", null, q.text), W ? W(q, v => this.done(v)) : null, ...A(q.opts).map((o, i) => h("button", { class: "btn " + (o.cls || ""), style: o.c ? { background: o.c, boxShadow: "0 5px 0 rgba(0,0,0,.4)" } : {}, onclick: () => this.done(i) }, o.t, o.s && h("small", null, o.s)))].filter(Boolean));
  }
  wait(t) { this.b.replaceChildren(h("p", { class: "mut" }, t)); }
  stop() { clearInterval(this.iv); }
}
const val = (q, v) => q.opts ? q.opts[v]?.v : v, guess = q => q.opts ? pick(q.opts).v : q.cells?.length ? pick(q.cells) : null;

// ---------- eigene Handys ----------
export const tableHost = script => class extends BaseHost {
  constructor(r, f) { super(r, f); this.open = new Map(); this.qn = 0; this.away = new Set(); }
  dirty() { if (this.pend) return; this.pend = true; queueMicrotask(() => { this.pend = false; if (!this.dead) this.push(); }); }
  accepts(a) { return this.open.get(a.q)?.p === a.p; }
  act(a) { this.away.delete(a.p); this.open.get(a.q)?.fin(a.v, true); }
  tick() {}
  stop() { super.stop(); this.dead = true; this.tok = null; this.open.forEach(o => clearTimeout(o.to)); }
  again() { this.tok = null; super.again(); }
  begin() {
    const s = this.s, tok = this.tok = {}, me = this; this.open.forEach(o => clearTimeout(o.to)); this.open.clear(); this.clearActs(); const P = this.players(), ps = Object.entries(P).map(([id, p]) => ({ ...p, id }));
    if (s.r % 2) ps.reverse(); Object.assign(s, { r: s.r + 1, ph: "play", ids: ps.map(p => p.id), q: {}, sn: null, sc: null, rk: null, det: null }); let sn = 0;
    const alive = f => (...a) => { if (me.tok === tok) f(...a); }, T = {
      local: false, ps,
      wait: ms => new Promise(r => setTimeout(alive(r), ms)),
      score: f => { s.sc = ps.map(p => ({ name: p.name, color: p.color, ...f(p) })); me.dirty(); },
      scene: x => { s.sn = { ...x, n: `${s.r}.${++sn}` }; me.dirty(); },
      say: (x, ms = 1800) => { T.scene(x); return T.wait(ms); },
      ask: (p, q) => new Promise(res => {
        const id = ++me.qn, { bot, auto, secs, ...pub } = q, o = { p: p.id }; if (pub.opts) pub.opts = pub.opts.map(({ v, ...x }) => x);
        o.fin = (v, raw) => { if (!me.open.has(id)) return; if (raw && q.opts && !q.opts[v]) return; if (raw && q.cells && !q.w && !q.cells.includes(v)) return; me.open.delete(id); clearTimeout(o.to); if (s.q[p.id]?.id === id) delete s.q[p.id]; me.dirty(); if (me.tok === tok) res(raw ? val(q, v) : v); };
        o.to = setTimeout(() => { if (!p.bot) me.away.add(p.id); o.fin(p.bot && bot ? bot() : auto !== undefined ? auto : guess(q)); }, p.bot ? (q.slow ? rnd(3000, 16000) : q.quick ? rnd(1500, 7000) : rnd(900, 2600)) : (me.away.has(p.id) ? 7 : secs || 60) * 1000);
        me.open.set(id, o); s.q[p.id] = { id, ...pub }; me.dirty();
      }),
      all: async (who, f, each) => { const out = {}; await Promise.all(who.map(async p => { const v = out[p.id] = await T.ask(p, f(p)); each?.(p, v); })); return out; },
      cancel: () => { [...me.open.values()].forEach(o => o.fin(undefined)); },
    };
    this.dirty(); script(T).then(alive(r => { Object.assign(s, { ph: "res", q: null, sn: null, rk: r.ranking.map(x => x.join(",")), det: r.detail || null }); me.tok = null; me.push(); me.finish(r.ranking, me.players()); })).catch(e => { console.error(e); if (me.tok === tok) me.again(); });
  }
};
export const tableView = (mod, title) => ({ room, scr, bar, S, Pn, isHost, H, me }) => {
  let ui = null, shown = "", sc, sn, qid;
  function render(s) {
    if (s.ph === "res") { if (shown !== "res" + s.r) { shown = "res" + s.r; ui?.stop(); ui = null; result(s); } return; }
    if (shown !== "play" + s.r) { shown = "play" + s.r; ui?.stop(); sn = qid = undefined; const st = h("div", { class: "stage tisch" }); sc = h("div", { class: "sc" }); scr.replaceChildren(bar(title), sc, st); ui = new UI(st, mod, Pn, me); }
    sc.replaceChildren(...scoreEls(s.sc)); const q = s.q?.[me()], nq = q?.id;
    if (s.sn?.n !== sn) { sn = s.sn?.n; ui.scene(s.sn); }
    if (nq !== qid) { qid = nq; ui.ask(q || null, v => room.act({ p: me(), q: q.id, v })); if (q) { sfx.tick(1200); try { navigator.vibrate?.(30); } catch {} } }
    if (!ui.q) { const w = Object.keys(s.q || {}).filter(i => i !== me()).map(i => Pn(i)?.name).filter(Boolean); ui.wait(!A(s.ids).includes(me()) ? "Du schaust zu und bist in der nächsten Partie dabei." : w.length ? `Warten auf ${w.slice(0, 3).join(", ")}${w.length > 3 ? " …" : ""}` : ""); }
  }
  function result(s) {
    const g = A(s.rk).map(x => x.split(",")), rows = []; let p = 1; for (const x of g) { for (const id of x) rows.push(h("div", { class: "res" + (p === 1 ? " w" : "") }, h("span", { class: "pos" }, p), av(Pn(id)), h("span", { class: "grow" }, h("b", null, Pn(id)?.name), s.det?.[id] && h("div", { class: "sm" }, s.det[id])))); p += x.length; }
    const won = g[0].includes(me()) && g.length > 1; won ? sfx.fanfare() : sfx.bad(); scr.replaceChildren(bar(title), h("div", { class: "scroll" }, h("h1", { class: "ctr", style: { fontSize: "38px", padding: "10px 0" } }, g.length === 1 ? "Unentschieden" : won ? "Gewonnen!" : `${g[0].map(i => Pn(i)?.name).join(" & ")} ${g[0].length > 1 ? "gewinnen" : "gewinnt"}!`), h("div", { class: "list" }, rows), isHost ? [h("button", { class: "btn", onclick: () => H.begin() }, "Revanche", h("small", null, "gleiche Einsätze")), h("button", { class: "btn sec", onclick: () => H.again() }, "Zurück an den Tisch", h("small", null, "Einsatz ändern, Leute dazuholen"))] : h("p", { class: "ctr mut" }, "Der Gastgeber startet die nächste Partie.")));
  }
  return { render, stop: () => ui?.stop() };
};

// ---------- reihum an einem Handy ----------
export const hotseat = (script, mod) => async ctx => {
  const st = h("div", { class: "stage tisch" }), ps = ctx.players; ctx.root.append(st); let cur = null; const P = i => ps.find(p => p.id === i), ui = new UI(st, mod, P, () => cur?.id); ctx.cleanup(() => ui.stop());
  const T = {
    local: true, ps, wait: ctx.wait, score: f => ctx.scores(ps.map(p => ({ p, ...f(p) }))), scene: x => ui.scene(x), say: (x, ms = 1800) => { ui.scene(x); return ctx.wait(ms); }, cancel() {},
    ask: async (p, q) => { cur = p; if (q.secret) { ui.a.style.display = "none"; await ctx.handoff(p, "Nur du darfst schauen."); } return new Promise(r => ui.ask(q, v => r(val(q, v)), p)); },
    all: async (who, f, each) => { const out = {}; for (const p of who) { out[p.id] = await T.ask(p, f(p)); each?.(p, out[p.id]); } return out; },
  };
  const r = await script(T); st.remove(); return r;
};
