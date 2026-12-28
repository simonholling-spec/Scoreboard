// Gemeinsame Technik für Spiele am eigenen Handy: Raum, Lobby, Beitritt. Der Gastgeber rechnet, alle anderen sehen live zu.
import { h, sfx, fmt, stakePicker, pick, clamp, uid, COLORS, MOTIVE, unlockAudio, keepAwake, organ } from "./core.js";
import { av, bild, chips as geld } from "./bild.js";
import { blatt } from "./blatt.js";
import { FIREBASE_URL } from "./config.js";
export const online = () => !!FIREBASE_URL;

// ---------- Verbindung ----------
export const setP = (tree, path, val) => { const k = path.split("/").filter(Boolean); if (!k.length) return val; tree = tree && typeof tree === "object" ? tree : {}; let t = tree; for (const q of k.slice(0, -1)) t = (t[q] && typeof t[q] === "object") ? t[q] : (t[q] = {}); val === null ? delete t[k.at(-1)] : t[k.at(-1)] = val; return tree; };
export class Room {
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
  live(val) { // schneller Livestand: überspringt Zwischenstände, aber nie den letzten
    this.tree = setP(this.tree, "/live", val); this.emit("/live"); if (this.local) return; if (this.busy) { this.next = val; return; }
    this.busy = true; fetch(this.base + "/live.json", { method: "PUT", body: JSON.stringify(val) }).catch(() => {}).finally(() => { this.busy = false; if (this.next && !this.closed) { const n = this.next; this.next = null; this.live(n); } });
  }
  act(val) { const k = uid(); this.put("/acts/" + k, val); }
  close() { this.closed = true; this.es?.close(); this.subs = []; }
}


// ---------- Gastgeber-Grundlage ----------
export class BaseHost {
  constructor(room, finish) { this.r = room; this.finish = finish; this.seen = new Set(); this.s = { ph: "lobby", r: 0, coins: {} }; this.last = performance.now(); this.iv = setInterval(() => { const n = performance.now(), dt = Math.min(.3, (n - this.last) / 1000); this.last = n; this.tick(dt, n); }, 50); room.subs.push(p => p.startsWith("/acts") || p === "/" ? this.acts() : 0); }
  players() { return this.r.tree?.players || {}; }
  push() { this.s.n = (this.s.n || 0) + 1; this.s.P = this.players(); // Namen mitschicken, falls bei einem Gast eine Beitrittsmeldung verloren geht
    this.r.put("/s", this.s); }
  addBot() { const id = "bot" + uid(), used = Object.values(this.players()).map(p => p.name), n = pick(["Bot Bernd", "Bot Biggi", "Bot Bodo", "Bot Babsi", "Bot Benno"].filter(x => !used.includes(x))); if (n) this.r.put("/players/" + id, { name: n, emoji: "bot", color: COLORS.find(c => !Object.values(this.players()).some(p => p.color === c)) || pick(COLORS), bot: true }); }
  clearActs() { this.r.put("/acts", null); this.seen.clear(); }
  acts() { for (const [k, a] of Object.entries(this.r.tree?.acts || {})) if (!this.seen.has(k)) { this.seen.add(k); if (a && this.accepts(a)) this.act(a); } }
  accepts() { return true; }
  again() { for (const [id, p] of Object.entries(this.players())) if (p.off) this.r.put("/players/" + id, null); else if (p.dabei) this.r.put(`/players/${id}/dabei`, null); this.s = { ph: "lobby", r: 0, coins: {}, n: this.s.n }; this.r.put("/bets", null); this.push(); }
  stop() { clearInterval(this.iv); }
}
// Zwischen den Runden entscheidet jeder selbst: weiter oder aussteigen. Der Host braucht dafür s.ok, s.raus und s.end.
const GEDULD = 25; // Sekunden, bis der Gastgeber ohne Fehlende weitermachen darf
export function leiste({ room, S, me, isHost, H, quit, raus, gone, fehlt, stand, behalten, weiter, next, neu = "Neustart" }) {
  let f = null, t0 = 0;
  const ohne = (box, w, ab, t, los) => { if (!(isHost && w.length && performance.now() - ab > GEDULD * 1000)) box.replaceChildren(); else if (!box.firstChild) box.append(h("button", { class: "btn sec", style: { width: "100%" }, onclick: los }, t, h("small", null, "wer nicht reagiert, setzt aus"))); };
  const upd = () => {
    if (!f) return; const s = S(), id = me(), w = s.end ? [] : fehlt(), k = [s.end, s.raus?.[id], s.ok?.[id]].join();
    if (f.k !== k) {
      f.k = k; f.w = h("p", { class: "mut ctr sm" }); f.b = h("div"); const B = (c, t, sub, go) => h("button", { class: "btn " + c, onclick: go }, t, sub && h("small", null, sub)), act = a => () => { sfx.tap(); room.act({ p: id, r: s.r, k: a }); };
      f.replaceChildren(...(s.end ? [h("div", { class: "row" }, B("sec", "Aussteigen", isHost ? "schließt den Tisch" : null, isHost ? quit : raus), isHost && B("", neu, "jeder setzt neu", () => H.again())), !isHost && h("p", { class: "mut ctr sm" }, "Oder warten: Startet der Gastgeber neu, entscheidest du wieder über deinen Einsatz.")]
        : s.raus?.[id] ? [h("p", { class: "ctr" }, `Du bist raus. ${stand(s)}`), f.w, f.b] : s.ok?.[id] ? [h("p", { class: "ctr plus" }, "Du bist weiter dabei."), f.w, f.b]
        : [h("div", { class: "row" }, B("sec", "Aussteigen", behalten, act("raus")), B("", ...weiter(s), act("ok"))), f.w, f.b]).filter(Boolean));
    }
    if (!s.end) { f.w.textContent = w.length ? "Es überlegen noch: " + w.join(", ") : ""; ohne(f.b, w, t0, "Ohne Fehlende weiter", next); }
  };
  const zeigen = () => { const x = f = h("div", { class: "fuss", style: { display: "grid", gap: "8px" } }); t0 = performance.now(); const iv = setInterval(() => gone() || !x.isConnected || S()?.ph !== "res" ? clearInterval(iv) : upd(), 1000); return f; };
  return { ohne, zeigen, upd };
}
// Rangfolge aus Punkten: [[id, id], [id]]
export const groups = pts => [...new Set(Object.values(pts))].sort((a, b) => b - a).map(v => Object.keys(pts).filter(k => pts[k] === v));

// Tischspiele werden über tisch.js angezeigt, die drei Livespiele bringen ihre Anzeige selbst mit
const TABLE = ["koffer", "teufel", "schulden", "stopp", "finger", "bombe", "eis"];
const LOAD = { rennen: () => import("./games/rennen.js"), derby: () => import("./games/derby.js"), absturz: () => import("./games/absturz.js") };
export function mount(root, { gid, code, host, local, me, crew, meta, chips, onResult, onExit }) {
  const isHost = !!host, room = new Room(code, isHost, local); let H = null, M = null, V = null, dead = false, view = "", myPid = null, seenBk = null, bkT, asked = false;
  const scr = h("div", { class: "screen nacht" }), quit = () => { if (!confirm(isHost ? "Spiel für alle beenden?" : "Spiel verlassen?")) return; raus(); }, raus = () => { stop(true); onExit(); };
  const stop = weg => { if (dead) return; dead = true; if (weg === true && !isHost && !local && room.tree?.players?.[myPid]) S()?.ph === "lobby" ? room.put("/players/" + myPid, null) : room.put(`/players/${myPid}/off`, true); // wer geht, blockiert die anderen nicht, sein Einsatz gilt aber weiter
    organ(false); V?.stop?.(); H?.stop(); if (isHost && !local) room.put("", { s: { ph: "closed" } }).finally(() => room.close()); else room.close(); keepAwake(false); clearTimeout(bkT); document.removeEventListener("visibilitychange", vis); };
  const vis = () => { if (!document.hidden) keepAwake(true); }; document.addEventListener("visibilitychange", vis);
  root.replaceChildren(scr); keepAwake(true);
  const S = () => room.tree?.s, ps = () => Object.entries({ ...(S()?.ph !== "lobby" && S()?.P), ...room.tree?.players }), Pn = id => room.tree?.players?.[id] || S()?.P?.[id];
  const bar = (t, r) => h("div", { class: "bar" }, h("button", { class: "ib", "aria-label": "Verlassen", onclick: quit }, bild("kreuz")), h("h2", null, t), r, !local && me && chips?.(me.id) != null && h("span", { class: "pill" }, geld(chips(me.id))), meta?.(gid)?.mehr && h("button", { class: "ib", "aria-label": "Anleitung", onclick: () => blatt(meta(gid), scr, () => {}) }, bild("frage")));
  const msg = (t, sub) => scr.replaceChildren(bar(M?.title || "Kurze Runde"), h("div", { class: "mid" }, h("h2", { style: { fontSize: "30px" } }, t), sub && h("p", { class: "mut" }, sub)));
  msg("Verbinde …");
  const key = "kr-pid-" + code; if (me) myPid = me.id; else try { myPid = sessionStorage.getItem(key); } catch {}
  room.open().then(async () => {
    if (dead) return;
    if (!isHost) gid = room.tree?.g;
    if (LOAD[gid]) M = await LOAD[gid](); else if (TABLE.includes(gid)) { const [mod, t] = await Promise.all([import(`./games/${gid}.js`), import("./tisch.js")]), g = meta(gid); M = { title: g.n, rules: g.kurz, Host: t.tableHost(mod.script), view: t.tableView(mod, g.n) }; } if (dead) return;
    if (isHost) { room.tree = { players: {} }; H = new M.Host(room, (ranks, players) => { const b = onResult(ranks, players); if (b) room.put("/bk", { n: uid(), ...b }); }); myPid = me.id; await room.put("", { g: gid, players: { [me.id]: { name: me.name, emoji: me.emoji, color: me.color, acc: me.id, stake: 10 } }, c: crew || null, s: H.s, t: Date.now() }); if (local) { H.addBot(); H.addBot(); H.addBot(); } }
    if (M) { scr.classList.add("g-" + gid); V = M.view({ room, scr, bar, msg, quit, raus, S, ps, Pn, isHost, local, H, me: () => myPid, dead: () => dead }); }
    room.subs.push(p => { if (!dead && !p.startsWith("/live")) render(); }); render();
  }).catch(e => { console.error(e); if (!dead) msg("Klappt nicht", e.message); });

  function join() {
    let nm = "", em = pick(MOTIVE), col = pick(COLORS), acc = null; try { const o = JSON.parse(localStorage.getItem("kr-me")); if (o) ({ name: nm, emoji: em, color: col } = o); } catch {}
    const go = p => { unlockAudio(); myPid = uid(); try { sessionStorage.setItem(key, myPid); localStorage.setItem("kr-me", JSON.stringify({ name: p.name, emoji: p.emoji, color: p.color })); } catch {} room.put("/players/" + myPid, p); };
    const taken = ps().map(([, p]) => p.acc), inp = h("input", { class: "field", maxlength: 12, placeholder: "Dein Name", value: nm }), ro = Object.values(room.tree.roster || {}).filter(p => !taken.includes(p.id));
    scr.replaceChildren(bar("Mitspielen"), h("div", { class: "scroll" }, ro.length && h("h3", { style: { fontSize: "22px" } }, "Wer bist du?"), ro.length && h("div", { class: "list" }, ro.map(p => h("button", { class: "pl", onclick: () => go({ name: p.name, emoji: p.emoji, color: p.color, acc: p.id }) }, av(p), h("span", { class: "nm" }, p.name)))),
      h("h3", { style: { fontSize: "22px" } }, ro.length ? "Oder neu dabei" : "Wie heißt du?"), inp, h("div", { class: "row wrap" }, MOTIVE.slice(0, 12).map(e => h("button", { class: "em" + (e === em ? " on" : ""), "aria-label": e, onclick: ev => { em = e; ev.currentTarget.parentNode.querySelectorAll(".on").forEach(x => x.classList.remove("on")); ev.currentTarget.classList.add("on"); } }, bild(e)))),
      h("button", { class: "btn", onclick: () => { const n = inp.value.trim(); if (!n) return inp.focus(); go({ name: n, emoji: em, color: col }); } }, "Mitspielen")));
  }
  function render() {
    const s = S(); if (dead) return;
    if (!s || !M) { if (view !== "none") { view = "none"; msg(s?.ph === "closed" ? "Schon vorbei" : "Raum nicht gefunden", s?.ph === "closed" ? "Der Gastgeber hat den Raum geschlossen." : "Stimmt der Code? Der Gastgeber muss das Spiel geöffnet haben."); } return; }
    if (s.ph === "closed") { if (view !== "closed") { view = "closed"; organ(false); V.stop?.(); msg("Das Spiel ist vorbei", "Der Gastgeber hat den Raum geschlossen."); } return; }
    if (!room.tree.players?.[myPid]) {
      if (view === "join") return; view = "join"; if (!me) return join(); const go = () => { unlockAudio(); myPid = me.id; room.put("/players/" + me.id, { name: me.name, emoji: me.emoji, color: me.color, acc: me.id, stake: 10 }); };
      if (!asked && ps().length < 8) { asked = true; return go(); } return scr.replaceChildren(bar(M.title), h("div", { class: "mid" }, h("h2", null, "Du sitzt nicht mehr am Tisch"), h("button", { class: "btn", onclick: go }, "Wieder dazusetzen")));
    }
    if (room.tree.players[myPid].off) return void room.put(`/players/${myPid}/off`, null); // wieder da
    const bk = room.tree.bk; if (bk && bk.n !== seenBk) { seenBk = bk.n; const d = bk.d?.[myPid] || 0; if (view === "game" && d) bkT = setTimeout(() => { if (dead) return; const t = h("div", { class: "chipbar " + (d > 0 ? "up" : "") }, `${d > 0 ? "+" : "−"}${Math.abs(d)} Chips`, h("small", null, `Dein Stand: ${fmt(chips(myPid) ?? 0)}`)); root.append(t); d > 0 ? sfx.coin() : 0; setTimeout(() => t.remove(), 4500); }, 900); }
    if (s.ph === "lobby") { view = "lobby"; return lobby(); }
    view = "game"; V.render(s);
  }
  const da = p => p.bot || p.dabei;
  const stake = p => Math.min(p.stake ?? 10, chips?.(p.acc) ?? 0);
  function lobby() {
    const lim = { min: 2, max: 8, ...meta?.(gid)?.lim }, n = ps(), crewed = !local && !!room.tree.c, hum = n.map(([, p]) => p).filter(p => !p.bot), duel = crewed && hum.length === 2, uneven = duel && stake(hum[0]) !== stake(hum[1]), fehlen = crewed ? hum.filter(p => !da(p)).map(p => p.name) : [], ich = room.tree.players[myPid], url = location.href.split(/[?#]/)[0] + "?r=" + code;
    const qrBox = h("div", { class: "qr" }); if (!local) import("../vendor/qrcode.js").then(({ default: q }) => { const c = q(0, "M"); c.addData(url); c.make(); qrBox.innerHTML = c.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); });
    scr.replaceChildren(bar(M.title), h("div", { class: "scroll", style: { alignItems: "center" } },
      local && h("p", { class: "ctr" }, "Probelauf gegen Bots auf diesem Handy."),
      h("div", { class: "list", style: { width: "100%" } }, n.map(([id, p]) => h("div", { class: "pl" }, av(p), h("span", { class: "grow" }, h("div", { class: "nm" }, p.name), crewed && !p.bot && chips(p.acc) != null && h("div", { class: "sm mut" }, da(p) ? "ist dabei" : `überlegt noch, hat ${fmt(chips(p.acc))} Chips`)), crewed && !p.bot && (id === myPid ? h("button", { class: "stake", "aria-label": "Dein Einsatz", onclick: () => stakePicker(root, { title: "Dein Einsatz", max: duel ? Math.min(...hum.map(q => chips(q.acc) ?? 0)) : chips(p.acc), now: stake(p), note: duel ? "Eins gegen eins: Beide setzen gleich viel." : null, done: v => room.put("/players/" + myPid, { ...room.tree.players[myPid], stake: v, dabei: true }) }) }, geld(stake(p))) : h("b", { class: "sm" }, geld(stake(p)))), isHost && id !== myPid && h("button", { class: "ib", "aria-label": p.name + " entfernen", onclick: () => room.put("/players/" + id, null) }, bild("kreuz", 20))))),
      crewed && h("p", { class: "mut sm ctr" }, duel ? "Eins gegen eins: Beide müssen gleich viel setzen. Tipp auf deinen Einsatz." : "Jeder setzt, was er will. Tipp auf deinen Einsatz."),
      crewed && ich && (ich.dabei ? h("p", { class: "ctr plus" }, `Du bist mit ${fmt(stake(ich))} Chips dabei.`) : h("div", { class: "row", style: { width: "100%" } }, h("button", { class: "btn sec", onclick: quit }, "Aussteigen"), h("button", { class: "btn", onclick: () => { unlockAudio(); sfx.coin(); room.put(`/players/${myPid}`, { ...ich, stake: stake(ich), dabei: true }); } }, "Dabei", h("small", null, `mit ${fmt(stake(ich))} Chips`)))),
      isHost ? h("div", { class: "row", style: { width: "100%" } }, n.length < lim.max && h("button", { class: "btn sec", onclick: () => H.addBot() }, "+ Bot"), h("button", { class: "btn", disabled: uneven || fehlen.length || n.length < lim.min || n.length > lim.max, onclick: () => { unlockAudio(); H.begin(); } }, n.length < lim.min ? (lim.min > 2 ? `Ab ${lim.min} Spielern` : "Warte auf Mitspieler") : n.length > lim.max ? `Höchstens ${lim.max} Spieler` : uneven ? "Einsätze angleichen" : fehlen.length ? `Warte auf ${fehlen.length > 2 ? fehlen.length + " Spieler" : fehlen.join(" und ")}` : "Starten")) : h("p", { class: "mut" }, fehlen.length ? `Es fehlen noch: ${fehlen.join(", ")}` : "Alle dabei. Der Gastgeber startet."),
      h("div", { class: "how", style: { width: "100%" } }, (meta?.(gid)?.kurz || M.rules).map((t, i) => h("div", null, h("b", null, i + 1), h("span", null, t)))),
      !local && [h("div", { class: "code" }, code), qrBox, isHost && h("button", { class: "btn pap", onclick: async e => { const b = e.currentTarget; try { if (navigator.share) await navigator.share({ title: M.title, text: "Steig ein, gleich geht's los:", url }); else { await navigator.clipboard.writeText(url); b.textContent = "Link kopiert"; } } catch (x) { if (x.name !== "AbortError") prompt("Link kopieren:", url); } } }, "Link teilen")]));
  }
  return { stop };
}
