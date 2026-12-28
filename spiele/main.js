import { h, db, save, replaceDb, valid, people, byId, addPlayer, record, h2h, stats, sfx, unlockAudio, keepAwake, makeCtx, pick, fmt, COLORS, MOTIVE, hooks, book, bankOf, pinHash, stakePicker } from "./core.js";
import { online, mount } from "./net.js";
import { connect, onCrew, inCrew, createCrew, enterCrew, leaveCrew, getJson, newCode, openTable, closeTable, isOn, tables, ping } from "./crew.js";
import { av, bild, chips, motiv } from "./bild.js";
import { karte } from "./karte.js";
import { SPIELE as G, SAELE, HAND, anzahl } from "./spiele.js";
import { blatt, kachel, kurz, PIC } from "./blatt.js";
import * as echt from "./zaehl.js";
const app = document.getElementById("app"), ALT = { kurz: "Kurzschluss", reihen: "Zwei Reihen", turm: "Kneipenturm", cornhole: "Cornhole" };
const WERTUNG = [...G, echt.ECHT[0]]; // Black Jack bewegt nur Chips
const game = id => G.find(g => g.id === id) || echt.ECHT.find(g => g.id === id) || (ALT[id] ? { n: ALT[id] } : null), meta = game, chipsOf = id => byId(id)?.chips, mine = () => byId(db.me);
let atHome = false;
const show = (...k) => { atHome = false; app.replaceChildren(h("div", { class: "screen" }, ...k)); };
const ib = (n, label, onclick, s) => h("button", { class: "ib", "aria-label": label, onclick }, bild(n, s));
const bar = (t, back, r) => h("div", { class: "bar" }, ib("zurueck", "Zurück", back), h("h2", null, t), r);
const sel = () => db.sel.map(byId).filter(p => p && !p.gone);

const may = p => !inCrew() || isAdmin() || p?.id === db.me; // fremde Konten sind tabu, außer für den Banker
// Die Truppe: ein Tipp legt alle an, die noch fehlen. Ändern geht danach wie bei jedem Spieler.
const TRUPPE = [["Benny", "moewe"], ["Sauii", "robbe"], ["Tewes Tewes", "anker"], ["Juli", "krabbe"], ["Gotti", "pommes"], ["Simon", "leuchtturm"]];
const fehlt = () => TRUPPE.filter(([n]) => !people().some(p => p.name.toLowerCase() === n.toLowerCase()));
function truppe() {
  for (const [name, m] of fehlt()) { const ps = people(), n = addPlayer({ name, emoji: ps.some(p => p.emoji === m) ? pick(MOTIVE.filter(x => !ps.some(p => p.emoji === x))) : m, color: COLORS.find(c => !ps.some(p => p.color === c)) || pick(COLORS) }); if (db.sel.length < 6) db.sel.push(n.id); }
  save(); navigator.storage?.persist?.(); sfx.good(); home();
}
function home() {
  if (inCrew() && !mine()) return whoAmI(home, null);
  const ps = people(), n = sel().length, open = inCrew() ? tables() : [], top = app.querySelector(".scroll")?.scrollTop, was = atHome, go = g => { unlockAudio(); sfx.tap(); seite(g); };
  show(h("div", { class: "scroll" },
    h("div", { class: "kopf" }, h("h1", null, "Kurze", h("br"), h("span", null, "Runde")), h("div", { class: "ort" }, bild("leuchtturm"), "Ameland 26/27"), h("div", { class: "nav" }, ib("bank", "Bank", () => bank()), inCrew() && ib("leute", "Eure Runde", crewPage), ib("pokal", "Statistik", () => board()), ib("rad", "Einstellungen", settings))),
    !!ps.length && h("div", { class: "crew" }, ps.map(p => h("button", { "aria-label": `${p.name}, ${fmt(p.chips)} Chips`, onclick: () => may(p) ? profile(p) : board() }, (k => { dot(k.querySelector(".av"), p); return k; })(karte(p)))), may() && ps.length < 6 && h("button", { "aria-label": "Neuer Spieler", onclick: () => edit() }, h("span", { class: "neu" }, bild("plus")))),
    open.map(t => h("button", { class: "banner", onclick: () => { unlockAudio(); joinRace(t.code); } }, byId(t.by) && av(byId(t.by), 46), h("span", { class: "grow" }, h("b", null, game(t.g)?.n), `${byId(t.by)?.name || "Jemand"} hat einen Tisch offen`), h("b", null, "Rein da"))),
    !ps.length && [h("button", { class: "btn", onclick: truppe }, "Kader anlegen", h("small", null, "alle sechs auf einmal, nur beim Admin")), online() && h("button", { class: "btn sec", onclick: crewPage }, "Mit Code beitreten", h("small", null, "wenn der Admin schon alles angelegt hat"))],
    ps.length > 1 && h("button", { class: "btn", onclick: () => go(pick(G.filter(g => !g.online && (n < 2 || g.nums.includes(n))))) }, "Überrasch uns", h("small", null, "ein zufälliges Spiel")),
    SAELE.map(([k, t]) => h("section", { class: "saal s-" + k }, h("h2", null, t), h("div", { class: "wand" }, G.filter(g => g.s === k).map(g => kachel(g, "button", { onclick: () => go(g) }))))), ps.length > 1 && echt.saal(),
    !inCrew() && online() && h("button", { class: "banner new", onclick: crewPage }, bild("leute", 40), h("span", { class: "grow" }, h("b", null, "Eigene Handys verbinden"), "Dann sieht jeder Chips, Bank und Statistik bei sich"))));
  atHome = true; if (was && top) app.querySelector(".scroll").scrollTop = top;
}
const dot = (e, p) => { if (inCrew() && isOn(p.id)) e.classList.add("on"); return e; };
let known = new Set(); onCrew(() => { const t = tables(), n = t.some(x => !known.has(x.code)); known = new Set(t.map(x => x.code)); if (n && atHome) { sfx.good(); try { navigator.vibrate?.(60); } catch {} } if (atHome) home(); else if (crewOpen?.isConnected) crewPage(); else if (bankOpen?.isConnected) { const y = bankOpen.scrollTop; bank(bankOpen.back); bankOpen.scrollTop = y; } });

function edit(p, back = home, done) {
  let em = p ? motiv(p.emoji) : pick(MOTIVE.filter(m => !people().some(q => q.emoji === m))), col = p?.color || COLORS.find(c => !people().some(q => q.color === c)) || pick(COLORS);
  const prev = h("div", { class: "ctr" }), inp = h("input", { class: "field", maxlength: 12, placeholder: "Name", value: p?.name || "", autocomplete: "off" }), err = h("p", { class: "minus" });
  const es = h("div", { class: "row wrap", style: { gap: "4px", justifyContent: "center" } }), cs = h("div", { class: "row wrap", style: { justifyContent: "center" } });
  const upd = () => { prev.replaceChildren(av({ emoji: em, color: col }, 104)); es.replaceChildren(...MOTIVE.map(e => h("button", { class: "em" + (e === em ? " on" : ""), "aria-label": e, onclick: () => { em = e; upd(); } }, bild(e)))); cs.replaceChildren(...COLORS.map(c => h("button", { class: "sw" + (c === col ? " on" : ""), "aria-label": "Farbe " + c, style: { background: c }, onclick: () => { col = c; upd(); } }))); }; upd();
  show(bar(p ? "Spieler bearbeiten" : "Neuer Spieler", back), h("div", { class: "scroll" }, prev, inp, err, es, cs, h("button", { class: "btn", onclick: () => {
    const name = inp.value.trim(); if (!name) { err.textContent = "Bitte einen Namen eingeben."; return inp.focus(); }
    if (people().some(q => q !== p && q.name.toLowerCase() === name.toLowerCase())) return err.textContent = "Den Namen gibt es schon.";
    if (p) { Object.assign(p, { name, emoji: em, color: col }); save(); hooks.player(p); } else { const n = addPlayer({ name, emoji: em, color: col }); done?.(n); if (db.sel.length < 6) db.sel.push(n.id); save(); navigator.storage?.persist?.(); } back();
  } }, "Speichern"), p && (!inCrew() || isAdmin()) && h("button", { class: "btn sec", onclick: () => { if (p.chips) return alert(`${p.name} hat noch ${p.chips} Chips. Erst bei der Bank auszahlen.`); if (confirm(`${p.name} ausblenden? Die Statistik der anderen bleibt erhalten.`)) { p.gone = true; hooks.player(p); db.sel = db.sel.filter(i => i !== p.id); save(); home(); } } }, "Spieler entfernen")));
}

// ---------- Spiel vorbereiten ----------
const stakes = {}, amount = (p, ps) => ps.length === 2 ? Math.min(stakes.duel ?? 10, ps[0].chips, ps[1].chips) : Math.min(stakes[p.id] ?? 10, p.chips);
const vsCard = (a, b, g) => { const s = h2h(a.id, b.id), t = g && h2h(a.id, b.id, g.id); return h("div", null, h("div", { class: "vs" }, av(a, 50), h("span", { class: "disp" }, `${s.w} : ${s.l}`), av(b, 50)), g && h("p", { class: "ctr mut sm" }, `Nur ${g.n}: ${t.w} : ${t.l}`)); };
function seite(g) { // Spielseite: Regeln, Spieler, Einsätze
  const rows = h("div", { class: "list" }), vs = h("div"), go = h("button", { class: "btn", style: { width: "100%" }, onclick: () => g.online ? host(g, false) : freigabe(g, sel()) }), scr = h("div", { class: "scroll" });
  const upd = () => {
    const cur = sel(), ok = g.nums.includes(cur.length), two = cur.length === 2;
    rows.replaceChildren(...[people().map(p => { const on = cur.includes(p), max = two ? Math.min(...cur.map(q => q.chips)) : p.chips; return h("div", { class: "pl" + (on ? "" : " off") },
      h("button", { class: "pick", "aria-pressed": String(on), onclick: () => { db.sel = on ? db.sel.filter(i => i !== p.id) : [...db.sel, p.id]; save(); sfx.tap(); upd(); } }, av(p), h("span", { class: "grow" }, h("div", { class: "nm" }, p.name), h("div", { class: "sm mut" }, on ? `${fmt(p.chips)} Chips` : "spielt nicht mit"))),
      on && h("button", { class: "stake", "aria-label": `Einsatz ${p.name}`, onclick: () => stakePicker(app, { title: two ? "Einsatz für beide" : `Einsatz ${p.name}`, max, now: amount(p, cur), note: two ? `Eins gegen eins: gleicher Einsatz, höchstens ${fmt(max)}` : null, done: v => { stakes[two ? "duel" : p.id] = v; upd(); } }) }, chips(amount(p, cur)))); }),
      may() && h("button", { class: "pl off", onclick: () => edit(null, () => seite(g)) }, bild("plus", 30), "Spieler anlegen")].flat().filter(Boolean));
    vs.replaceChildren(...(two ? [vsCard(cur[0], cur[1], g)] : [])); go.disabled = !ok;
    go.textContent = ok ? "Los geht's" : g.id === "korken" ? "2, 4 oder 6 Spieler wählen" : cur.length < g.nums[0] ? `Mindestens ${g.nums[0]} Spieler wählen` : `Höchstens ${g.nums.at(-1)} Spieler`;
  };
  scr.append(...[h("div", { class: "titel saal s-" + g.s }, bild(PIC[g.id]), h("h1", null, g.n), h("p", null, HAND[g.hand]), h("p", null, `${anzahl(g)}, ${g.t}`)), kurz(g), h("button", { class: "link", style: { alignSelf: "flex-start" }, onclick: () => blatt(g, app.firstChild) }, "Ausführlich erklären"),
    !g.online && h("h3", { style: { fontSize: "24px" } }, "Wer spielt um wie viel?"), !g.online && vs, !g.online && rows, !g.online && h("p", { class: "mut sm" }, "Tipp auf den Einsatz, um ihn zu ändern. Der Sieger kassiert von jedem höchstens so viel, wie er selbst gesetzt hat."),
    !g.online && people().some(p => !p.chips) && h("button", { class: "link", onclick: () => bank(() => seite(g)) }, "Keine Chips? Ab zur Bank"),
    g.net && h("div", { class: "row wrap", style: { justifyContent: "center", gap: "4px 14px" } }, !g.online && online() && h("button", { class: "link", onclick: () => host(g, false) }, "Mit eigenen Handys"), h("button", { class: "link", onclick: () => host(g, true) }, "Üben gegen Bots"))].filter(Boolean));
  if (g.online) { go.replaceChildren("Tisch aufmachen", h("small", null, "alle anderen steigen an ihrem Handy ein")); go.disabled = !online(); } else upd();
  show(bar("", home), scr, h("div", { class: "fuss" }, go));
}
// Ein Handy für alle: Jeder gibt seinen Einsatz mit seiner PIN frei, sonst könnte einer auf fremde Namen spielen.
let frei = null; // gilt für Revanchen mit denselben Einsätzen, aber höchstens FRIST
const FRIST = 20 * 60000;
function freigabe(g, ps) {
  const bets = Object.fromEntries(ps.map(p => [p.id, amount(p, ps)]));
  pinRunde(ps, { titel: "Einsätze bestätigen", text: id => ["setzt ", h("b", null, `${fmt(bets[id])} Chips`)], frei: id => !bets[id], back: () => seite(g), done: () => { frei = { ids: ps.map(p => p.id).sort().join(), bets, t: Date.now() }; start(g, ps.map(p => byId(p.id))); } });
}
function pinRunde(ps, o) { // Handy geht rum, jeder tippt seine PIN
  const ok = new Set(ps.filter(p => o.frei?.(p.id)).map(p => p.id)); let cur = null, pin = "", neu = null, err = "";
  const kopf = h("div", { class: "frei" }), wer = h("div", { class: "ctr" }), feld = h("div", { class: "punkte" }), weiter = h("button", { class: "btn", style: { width: "100%" }, onclick: () => fertig() }), los = o.done;
  const next = () => { cur = ps.find(p => !ok.has(p.id))?.id; pin = ""; neu = null; err = ""; if (!cur) return los(); upd(); };
  const pass = () => { ok.add(cur); sfx.coin(); next(); };
  const fertig = () => {
    const p = byId(cur); if (pin.length < 4) return; const x = pinHash(pin);
    if (p.pin) { if (x === p.pin) return pass(); err = "Falsche PIN."; sfx.bad(); }
    else if (neu == null) { neu = x; err = ""; }
    else if (neu === x) { p.pin = x; save(); hooks.player(p); return pass(); } else { neu = null; err = "Die PINs waren nicht gleich. Nochmal von vorn."; sfx.bad(); }
    pin = ""; upd();
  };
  const upd = () => {
    const p = byId(cur); kopf.replaceChildren(...ps.map(q => h("button", { class: (q.id === cur ? "on" : "") + (ok.has(q.id) ? " ok" : ""), disabled: ok.has(q.id), "aria-label": `${q.name}${ok.has(q.id) ? ", bestätigt" : ""}`, onclick: () => { cur = q.id; pin = ""; neu = null; err = ""; upd(); } }, av(q, 46), h("span", null, ok.has(q.id) ? "✓" : q.name))));
    wer.replaceChildren(h("h2", { style: { fontSize: "38px" } }, p.name), h("p", { style: { fontSize: "19px" } }, o.text(cur)), h("p", { class: err ? "minus" : "mut" }, err || (p.pin ? "Mit deiner PIN bestätigen" : neu == null ? "Noch keine PIN. Denk dir eine aus, 4 bis 6 Ziffern" : "Neue PIN wiederholen")));
    feld.replaceChildren(...Array.from({ length: Math.max(4, pin.length) }, (_, i) => h("i", { class: i < pin.length ? "an" : "" }))); weiter.disabled = pin.length < 4; weiter.textContent = p.pin || neu != null ? o.knopf || "Bestätigen" : "PIN festlegen";
  };
  const taste = t => h("button", { "aria-label": t === "⌫" ? "Löschen" : t, onclick: () => { unlockAudio(); pin = t === "⌫" ? pin.slice(0, -1) : (pin + t).slice(0, 6); err = ""; sfx.tick(700); const p = byId(cur); if (p.pin && pinHash(pin) === p.pin) return pass(); upd(); } }, t); // richtige PIN braucht kein Bestätigen
  if (ps.every(p => ok.has(p.id))) return los();
  show(bar(o.titel, o.back), h("div", { class: "scroll", style: { alignItems: "center", gap: "12px" } }, kopf, wer, feld, h("div", { class: "tk zahlen" }, ["1", "2", "3", "4", "5", "6", "7", "8", "9"].map(taste), h("span"), taste("0"), taste("⌫")), weiter)); next();
}
const revanche = (g, ps) => frei && Date.now() - frei.t < FRIST && frei.ids === ps.map(p => p.id).sort().join() && ps.every(p => amount(p, ps) <= frei.bets[p.id]) ? start(g, ps) : freigabe(g, ps);
async function start(g, ps) {
  unlockAudio(); keepAwake(true); const bets = Object.fromEntries(ps.map(p => [p.id, amount(p, ps)]));
  const sb = h("div", { class: "sc" }), stage = h("div", { class: "stage" }); let ctx;
  show(h("div", { class: "bar" }, ib("kreuz", "Abbrechen", () => { if (confirm("Runde abbrechen? Sie wird nicht gewertet.")) { ctx.kill(); keepAwake(false); home(); } }), h("h2", { style: { fontSize: "21px" } }, g.n), h("span", { class: "pill" }, chips(Object.values(bets).reduce((a, b) => a + b, 0))), ib("frage", "Anleitung", () => { if (ctx.paused) return; ctx.paused = true; blatt(g, app.firstChild, () => { ctx.paused = false; }); })), sb, stage); app.firstChild.classList.add("nacht");
  ctx = makeCtx(ps, stage, stage, sb);
  try {
    const { play } = await import(`./games/${g.id}.js`), r = await play(ctx); if (ctx.dead) return; ctx.kill(); keepAwake(false);
    result(g, ps, r, record(g.id, r.ranking, bets));
  } catch (e) { console.error(e); if (ctx.dead) return; ctx.kill(); show(bar("Hoppla", home), h("div", { class: "mid" }, h("p", null, "Da ist etwas schiefgelaufen. Die Runde wird nicht gewertet."), h("button", { class: "btn", onclick: () => seite(g) }, "Nochmal"))); }
}
const werte = p => { const s = stats(p.id), n = Object.values(s.games).reduce((a, x) => a + x.n, 0), w = Object.values(s.games).reduce((a, x) => a + x.w, 0); return [["Spiele", n], ["Siege", w], ["Quote", n ? Math.round(w / n * 100) + "%" : "–"], ["Serie", s.streak]]; }; // Werte auf der großen Karte
function result(g, ps, r, { delta }) {
  sfx.fanfare(); const draw = r.ranking.length === 1; let pos = 1; const rows = [];
  for (const grp of r.ranking) { for (const id of grp) { const p = byId(id), d = delta[id] || 0; rows.push(h("div", { class: "res" + (pos === 1 && !draw ? " w" : "") }, h("span", { class: "pos" }, pos), av(p), h("span", { class: "grow" }, h("b", null, p.name), r.detail?.[id] && h("div", { class: "sm" }, r.detail[id].replace(/^-/, "−").replace(/^(−?1) Punkte$/, "$1 Punkt")), h("div", { class: "sm" }, `Stand: ${fmt(p.chips)} Chips`)), d ? h("b", { class: d > 0 ? "plus" : "minus" }, chips(`${d > 0 ? "+" : "−"}${fmt(Math.abs(d))}`)) : null)); } pos += grp.length; }
  const w = r.ranking[0].map(i => byId(i).name).join(" & "), next = [...r.ranking].reverse().flat().map(byId); // Verlierer fängt an
  show(h("div", { class: "scroll" }, h("h1", { class: "ctr", style: { fontSize: "44px", padding: "18px 0 4px" } }, draw ? "Unentschieden" : `${w} ${r.ranking[0].length > 1 ? "gewinnen" : "gewinnt"}!`), !draw && r.ranking[0].length === 1 && karte(byId(r.ranking[0][0]), werte(byId(r.ranking[0][0]))), h("div", { class: "list" }, rows), ps.length === 2 && vsCard(ps[0], ps[1], g), db.trink && g.trink && h("p", { class: "ctr" }, h("b", null, "Hausregel: "), g.trink),
    h("button", { class: "btn", onclick: () => revanche(g, next) }, "Revanche", h("small", null, "gleiche Einsätze, der Letzte fängt an")), h("div", { class: "row" }, h("button", { class: "btn sec", onclick: () => seite(g) }, "Einsatz ändern"), h("button", { class: "btn sec", onclick: home }, "Anderes Spiel"))));
}

// ---------- Spiele am eigenen Handy ----------
async function host(g, local) {
  unlockAudio(); let me = mine() || (local ? people()[0] : null); if (local) me ||= { id: "ich", name: "Du", emoji: "moewe", color: COLORS[0] };
  if (!local && !inCrew()) return found(() => host(g, local), () => seite(g));
  if (!me) return whoAmI(() => host(g, local)); const code = newCode(4); if (!local) openTable(code, g.id);
  atHome = false; mount(app, { gid: g.id, code, host: true, local, me, crew: db.crew, meta, chips: chipsOf, onExit: () => { closeTable(); home(); }, onResult: (ranks, players) => {
    if (local) return null; const ok = id => players[id] && !players[id].bot && byId(players[id].acc), rk = ranks.map(x => x.filter(ok)).filter(x => x.length); if (rk.flat().length < 2) return null; const bets = {};
    for (const id of rk.flat()) { const c = Math.max(0, chipsOf(players[id].acc)), k = players[id].dabei ? Math.floor(+players[id].stake) : 0; bets[players[id].acc] = Math.min(k >= 0 ? k : 10, c); }
    if (rk.flat().length === 2) { const lo = Math.min(...Object.values(bets)); for (const i in bets) bets[i] = lo; }
    const accs = rk.map(x => x.map(i => players[i].acc)), { delta } = record(g.id, accs, bets), back = {}; for (const id of rk.flat()) back[id] = delta[players[id].acc] || 0; return { d: back };
  } });
}
async function joinRace(c) {
  const out = () => { history.replaceState(null, "", location.pathname); home(); }; let crew = null; show(bar("Kurze Runde", out), h("div", { class: "mid" }, h("h2", null, "Verbinde …")));
  try { crew = await getJson(c + "/c"); } catch {} if (crew && (db.crew !== crew || !mine())) return joinCrew(crew, () => joinRace(c), out);
  atHome = false; mount(app, { code: c, me: crew ? mine() : null, meta, chips: chipsOf, onExit: out });
}
async function found(next, back) { // Runde gründen: erst Admin mit PIN, dann hochladen
  if (!people().length) return edit(null, () => people().length ? found(next, back) : back()); if (!db.admin) return bankSetup(back, () => found(next, back));
  show(bar("Runde", back), h("div", { class: "mid" }, h("h2", null, "Verbinde …"))); try { await createCrew(); } catch { alert("Keine Verbindung. Eigene Handys brauchen Internet."); return back(); }
  if (isAdmin()) db.me = db.admin.id; save(); ping(true); next();
}
const signIn = (p, next) => { db.me = p.id; db.key = db.admin?.id === p.id ? db.admin.pin : null; save(); ping(true); sfx.good(); next(); };
function whoAmI(next, back = home) { // Anmeldung: Name antippen, PIN eingeben. Beim ersten Mal legt man sie selbst fest.
  const ps = people(), out = back || (() => { if (confirm("Dieses Handy von der Runde trennen?")) { leaveCrew(); db.players = []; db.matches = []; db.bank = []; db.admin = null; db.sel = []; save(); home(); } });
  show(bar("Anmelden", out), h("div", { class: "scroll" }, h("p", { class: "mut" }, "Wer bist du? Das machst du nur einmal auf diesem Handy."), h("div", { class: "list" }, ps.map(p => h("button", { class: "pl", onclick: () => login(p, next, back) }, dot(av(p), p), h("span", { class: "nm grow" }, p.name), !p.pin && h("span", { class: "sm mut" }, "neu")))), h("p", { class: "mut sm ctr" }, db.admin ? `Dein Name fehlt? ${byId(db.admin.id)?.name || "Der Admin"} kann dich anlegen.` : "")));
}
function login(p, next, back) {
  const fresh = !p.pin, i = pinField(), j = pinField(), err = h("p", { class: "minus ctr" }); j.placeholder = "PIN wiederholen"; j.style.letterSpacing = "2px";
  show(bar(p.name, () => whoAmI(next, back)), h("div", { class: "scroll" }, h("div", { class: "row", style: { justifyContent: "center" } }, av(p, 84)), h("p", { class: "ctr" }, fresh ? "Leg deine PIN fest (4 bis 6 Ziffern). Damit kommt nur du in dein Konto." : "Gib deine PIN ein."), i, fresh && j, err, h("button", { class: "btn", onclick: () => {
    if (fresh) { if (!/^\d{4,6}$/.test(i.value)) return err.textContent = "Bitte 4 bis 6 Ziffern."; if (i.value !== j.value) return err.textContent = "Die PINs sind nicht gleich."; const q = byId(p.id); if (q.pin) { alert("Dieses Konto wurde gerade auf einem anderen Handy angemeldet."); return whoAmI(next, back); } q.pin = pinHash(i.value); save(); hooks.player(q); return signIn(q, next); }
    if (pinHash(i.value) !== byId(p.id)?.pin) { i.value = ""; return err.textContent = "Falsche PIN."; } signIn(p, next); } }, "Anmelden"), !fresh && h("p", { class: "mut sm ctr" }, "PIN vergessen? Der Admin kann sie zurücksetzen.")));
}
async function joinCrew(code, next = home, back = home) {
  let t; try { t = await getJson(code); } catch { alert("Keine Verbindung zur Datenbank."); return back(); } if (t?.k !== "crew") { alert("Diese Runde gibt es nicht. Stimmt der Code?"); return back(); }
  if (db.crew !== code) { if (people().length && !confirm(inCrew() ? "Du bist schon in einer Runde. Wechseln?" : "Der Runde beitreten? Spieler und Statistik, die nur auf diesem Handy liegen, werden durch die der Runde ersetzt.")) return back(); enterCrew(code, t); } whoAmI(next, back);
}
let crewOpen = null;
function crewPage() {
  if (!inCrew()) {
    const inp = h("input", { class: "field", maxlength: 6, placeholder: "Code der Runde", autocapitalize: "characters", autocomplete: "off", style: { textTransform: "uppercase", letterSpacing: "4px" } });
    return show(bar("Eigene Handys", home), h("div", { class: "scroll" }, h("div", { class: "how" }, ["Der Admin legt alle Spieler an, gründet die Runde und schickt den Link rum.", "Jeder tippt auf seinem Handy seinen Namen an und legt eine PIN fest. Chips kauft ihr beim Admin, jeder sieht jede Buchung.", "Macht jemand einen Tisch auf, sehen ihn alle anderen auf ihrer Startseite. Chips und Statistik laufen über alle Spiele weiter."].map((t, i) => h("div", null, h("b", null, i + 1), h("span", null, t)))),
      h("button", { class: "btn", onclick: () => found(crewPage, crewPage) }, "Runde gründen", people().length > 1 && h("small", null, `mit ${people().map(p => p.name).slice(0, 4).join(", ")}`)), h("p", { class: "ctr mut" }, "oder einer Runde beitreten"), h("div", { class: "row" }, inp, h("button", { class: "btn pap", style: { flex: "none" }, onclick: () => inp.value.trim().length === 6 ? joinCrew(inp.value.trim().toUpperCase(), home, crewPage) : inp.focus() }, "Rein"))));
  }
  const link = location.href.split(/[?#]/)[0] + "?c=" + db.crew, me = mine(), qr = h("div", { class: "qr", style: { alignSelf: "center" } }), root = crewOpen = h("div", { class: "scroll" }, h("div", { class: "code ctr", style: { fontSize: "44px" } }, db.crew), qr, h("button", { class: "btn", onclick: async e => { const b = e.currentTarget; try { if (navigator.share) await navigator.share({ title: "Kurze Runde", text: `Komm in unsere Runde. Code: ${db.crew}`, url: link }); else { await navigator.clipboard.writeText(link); b.textContent = "Link kopiert"; } } catch (x) { if (x.name !== "AbortError") prompt("Link kopieren:", link); } } }, "Freunde einladen"),
    h("div", { class: "how" }, h("p", null, "iPhone-Tipp: App erst auf den Home-Bildschirm legen, dort öffnen und den Code eintippen. Safari und die App merken sich getrennt, wer du bist.")),
    h("button", { class: "banner new", onclick: () => { if (confirm("Abmelden? Danach brauchst du wieder Name und PIN.")) { db.me = db.key = null; save(); home(); } } }, me ? av(me, 46) : bild("frage", 46), h("span", { class: "grow" }, h("b", null, me ? me.name : "Wer bist du?"), "ist hier angemeldet"), "Abmelden"),
    h("div", { class: "list" }, people().sort((a, b) => b.chips - a.chips).map(p => h("div", { class: "pl" }, dot(av(p), p), h("span", { class: "nm grow" }, p.name), h("b", null, `${fmt(p.chips)} Chips`)))),
    h("button", { class: "btn sec", onclick: () => { if (confirm("Dieses Handy von der Runde trennen? Die Runde bleibt für alle anderen bestehen.")) { leaveCrew(); home(); } } }, "Runde verlassen"));
  show(bar("Eure Runde", home), root); import("./vendor/qrcode.js").then(({ default: q }) => { const c = q(0, "M"); c.addData(link); c.make(); qr.innerHTML = c.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); });
}

// ---------- Bank: nur der Banker bucht, alle sehen alles ----------
const isAdmin = () => !!db.admin && db.key === db.admin.pin, when = t => new Date(t).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }), sg = n => (n > 0 ? "+" : n < 0 ? "−" : "±") + fmt(Math.abs(n));
let bankOpen = null, bankTab = "bank";
function bank(back = home) {
  const ps = people().sort((a, b) => b.chips - a.chips), ad = db.admin && byId(db.admin.id), can = isAdmin(), T = db.bank.reduce((s, e) => s + e.a, 0), rev = new Set(db.bank.map(e => e.x));
  const rows = bankTab === "bank" ? [...db.bank].reverse().map(e => h("div", { class: "pl" }, av(byId(e.p), 38), h("span", { class: "grow" }, h("b", null, `${byId(e.p)?.name || "?"} ${e.x ? "Storno" : e.a > 0 ? "kauft" : "zahlt aus"}`), h("div", { class: "sm mut" }, `${when(e.t)}, gebucht von ${byId(e.by)?.name || "?"}`)), h("b", { class: e.a > 0 ? "plus" : "minus" }, sg(e.a)), can && !e.x && !rev.has(e.id) && ib("zurueck", "Stornieren", () => { if (confirm(`Buchung ${sg(e.a)} für ${byId(e.p)?.name} stornieren?`)) { if (!book(e.p, -e.a, db.admin.id, e.id)) alert("Geht nicht: So viele Chips hat der Spieler nicht mehr."); bank(back); } }, 22)))
    : db.matches.filter(m => Object.values(m.d || m.alt || {}).some(Boolean)).slice(-80).reverse().map(m => h("div", { class: "pl" }, h("span", { class: "grow" }, h("b", null, game(m.g)?.n || "Spiel"), h("div", { class: "sm mut" }, when(m.t), m.alt && ", zurückgenommen")), h("span", { class: "sm", style: { textAlign: "right", ...(m.alt ? { opacity: .5, textDecoration: "line-through" } : {}) } }, Object.entries(m.d || m.alt).filter(([, d]) => d).sort((a, b) => b[1] - a[1]).map(([i, d]) => h("div", { class: d > 0 ? "plus" : "minus" }, `${byId(i)?.name || "?"} ${sg(d)}`)))));
  bankOpen = h("div", { class: "scroll" }, h("div", { class: "kv", style: { gridTemplateColumns: "1fr 1fr" } }, h("div", null, h("b", null, fmt(T)), "Chips im Umlauf"), h("div", null, h("b", null, ad?.name || "–"), "Admin")),
    !ps.length ? h("p", { class: "mut" }, "Leg zuerst Spieler an.") : !ad ? h("button", { class: "btn", onclick: () => bankSetup(back) }, "Admin festlegen", h("small", null, "nur er kann Chips verkaufen und auszahlen")) : !can ? !inCrew() && h("button", { class: "btn sec", onclick: () => pinAsk(() => bank(back), () => bank(back)) }, `Ich bin ${ad.name}`, h("small", null, "mit PIN zum Buchen anmelden")) : h("button", { class: "btn", onclick: () => booking(null, back) }, "Alle gleich aufladen"),
    h("div", { class: "list" }, ps.map(p => { const b = bankOf(p.id); return h("button", { class: "pl", onclick: () => can ? booking(p, back) : may(p) && profile(p) }, av(p), h("span", { class: "grow" }, h("div", { class: "nm" }, p.name), h("div", { class: "sm mut" }, `${fmt(b.buy)} gekauft, ${fmt(b.sell)} ausgezahlt, ${sg(b.game)} erspielt`)), h("b", { class: "disp", style: { fontSize: "23px" } }, fmt(p.chips))); })), can && h("p", { class: "mut sm ctr" }, "Tipp auf einen Spieler, um Chips zu verkaufen oder auszuzahlen."),
    h("div", { class: "seg" }, [["bank", "Käufe und Auszahlungen"], ["play", "Spiele"]].map(([k, t]) => h("button", { class: k === bankTab ? "on" : "", onclick: () => { bankTab = k; bank(back); } }, t))), rows.length ? h("div", { class: "list" }, rows) : h("p", { class: "mut" }, "Noch nichts passiert."), can && h("button", { class: "btn sec", onclick: () => bankSetup(back) }, "Admin oder PIN ändern"));
  bankOpen.back = back; show(bar("Bank", back), bankOpen);
}
const pinField = () => h("input", { class: "field", type: "password", inputmode: "numeric", maxlength: 6, placeholder: "PIN", autocomplete: "off", style: { textAlign: "center", letterSpacing: "8px" } });
function pinAsk(ok, back) { const i = pinField(), err = h("p", { class: "minus ctr" }); show(bar("Admin-PIN", back), h("div", { class: "scroll" }, i, err, h("button", { class: "btn", onclick: () => { if (pinHash(i.value) !== db.admin.pin) { err.textContent = "Falsche PIN."; i.value = ""; return; } db.key = db.admin.pin; save(); ok(); } }, "Anmelden"))); }
function bankSetup(back, after) {
  if (db.admin && !isAdmin()) return bank(back); let who = mine() || (db.admin && byId(db.admin.id)) || people()[0]; const c = h("div", { class: "row wrap" }), i = pinField(), err = h("p", { class: "minus ctr" }), upd = () => c.replaceChildren(...people().map(p => h("button", { class: "ctr", style: { opacity: p.id === who.id ? 1 : .4, width: "68px" }, onclick: () => { who = p; upd(); } }, av(p, 56), h("b", { class: "sm" }, p.name)))); upd();
  show(bar("Admin festlegen", () => bank(back)), h("div", { class: "scroll" }, h("p", null, "Wer ist Admin? Er legt Spieler an, verkauft Chips und zahlt sie aus. Die PIN ist zugleich sein Login."), c, i, err, h("button", { class: "btn", onclick: () => { if (!/^\d{4,6}$/.test(i.value)) return err.textContent = "Bitte 4 bis 6 Ziffern."; db.admin = { id: who.id, pin: pinHash(i.value) }; db.key = db.admin.pin; who.pin = db.admin.pin; if (!inCrew()) db.me = who.id; save(); hooks.admin?.(); hooks.player?.(who); sfx.good(); after ? after() : bank(back); } }, "Speichern")));
}
function booking(p, back) {
  const all = people(), inp = h("input", { class: "field", type: "text", inputmode: "numeric", maxlength: 6, value: "100", style: { textAlign: "center", fontSize: "34px", height: "70px" } }), err = h("p", { class: "minus ctr" }), val = () => Math.floor(+inp.value.replace(/\D/g, "")) || 0;
  const go = s => { const v = val(); if (!v) return err.textContent = "Bitte einen Betrag eingeben."; if (s < 0 && v > p.chips) return err.textContent = `${p.name} hat nur ${fmt(p.chips)} Chips.`; if (!confirm(p ? `${p.name}: ${fmt(v)} Chips ${s > 0 ? "verkaufen" : "auszahlen"}?` : `Jedem der ${all.length} Spieler ${fmt(v)} Chips verkaufen?`)) return; for (const q of p ? [p] : all) book(q.id, s * v, db.admin.id); sfx.coin(); bank(back); };
  show(bar(p ? p.name : "Alle aufladen", () => bank(back)), h("div", { class: "scroll" }, p && h("div", { class: "row" }, av(p, 60), h("div", { class: "disp", style: { fontSize: "30px" } }, `${fmt(p.chips)} Chips`)), inp, h("div", { class: "row" }, [50, 100, 200, 500].map(v => h("button", { class: "btn sec", style: { padding: "13px 4px" }, onclick: () => inp.value = v }, v))), p && h("button", { class: "btn sec", onclick: () => inp.value = p.chips }, "Ganzer Kontostand"), err, h("button", { class: "btn", onclick: () => go(1) }, "Chips verkaufen", h("small", null, p ? `${p.name} kauft` : "jeder bekommt denselben Betrag")), p && h("button", { class: "btn red", onclick: () => go(-1) }, "Auszahlen", h("small", null, `${p.name} gibt Chips zurück`)), p?.pin && p.id !== db.admin.id && h("button", { class: "btn sec", onclick: () => { if (confirm(`PIN von ${p.name} zurücksetzen? Beim nächsten Anmelden legt ${p.name} eine neue fest.`)) { delete p.pin; save(); hooks.player(p); bank(back); } } }, "PIN zurücksetzen")));
}

echt.init({ show, bar, home, bank, freigabe: pinRunde });

// ---------- Statistik ----------
function board(gid = "") {
  const ps = people().map(p => { const s = stats(p.id), x = gid ? s.games[gid] || { n: 0, w: 0 } : s; return { p, s, n: x.n, w: x.w, r: x.n ? Math.round(x.w / x.n * 100) : 0 }; }).sort((a, b) => b.w - a.w || b.r - a.r || b.p.chips - a.p.chips);
  show(bar("Bestenliste", home), h("div", { class: "scroll" }, h("div", { class: "seg", style: { flexWrap: "nowrap", overflowX: "auto", flex: "none", margin: "0 -16px", padding: "0 16px" } }, [{ id: "", n: "Alle Spiele" }, ...WERTUNG].map(g => h("button", { class: g.id === gid ? "on" : "", style: { whiteSpace: "nowrap" }, onclick: () => board(g.id) }, g.n))),
    ps.length ? h("div", { class: "list" }, ps.map((x, i) => h("button", { class: "res" + (i === 0 && x.w ? " w" : ""), style: { textAlign: "left" }, onclick: () => may(x.p) && profile(x.p) }, h("span", { class: "pos" }, i + 1), av(x.p), h("span", { class: "grow" }, h("b", null, x.p.name), h("div", { class: "sm" }, `${x.n} Spiele, ${x.r} % gewonnen${!gid && x.s.streak > 1 ? `, ${x.s.streak} in Folge` : ""}`)), h("span", { class: "ctr" }, h("b", { class: "disp", style: { fontSize: "24px" } }, x.w), h("div", { class: "sm" }, x.w === 1 ? "Sieg" : "Siege"))))) : h("p", { class: "mut ctr" }, "Leg zuerst Spieler an.")));
}
function profile(p, vs) {
  if (!may(p)) return board();
  const s = stats(p.id), fav = Object.entries(s.games).sort((a, b) => b[1].n - a[1].n)[0], best = Object.entries(s.games).filter(x => x[1].n > 2).sort((a, b) => b[1].w / b[1].n - a[1].w / a[1].n)[0], others = people().filter(q => q !== p);
  show(bar(p.name, home, ib("stift", "Bearbeiten", () => edit(p, () => profile(p)))), h("div", { class: "scroll" },
    h("div", { class: "row", style: { flexDirection: "column" } }, karte(p, werte(p)), h("div", null, h("div", { class: "mut sm" }, (b => `${fmt(b.buy)} gekauft, ${fmt(b.sell)} ausgezahlt, ${b.game >= 0 ? "+" : "−"}${fmt(Math.abs(b.game))} erspielt`)(bankOf(p.id))))),
    h("div", { class: "kv" }, [[s.best, "längste Serie"], [fav ? game(fav[0])?.n || "–" : "–", "Lieblingsspiel"], [s.fear?.p.name || "–", "Angstgegner"], [s.prey?.p.name || "–", "Lieblingsopfer"], [best ? game(best[0])?.n || "–" : "–", "stärkstes Spiel"]].map(([v, l]) => h("div", null, h("b", { style: { fontSize: String(v).length > 7 ? "21px" : "" } }, v), l))),
    h("h3", { style: { fontSize: "22px" } }, "Eins gegen eins"), others.length ? h("div", { class: "list" }, others.map(q => { const x = h2h(p.id, q.id), n = x.w + x.l + x.d || 1, open = vs === q; return h("div", { class: "pl", style: { display: "block" } }, h("button", { class: "pick", style: { width: "100%" }, onclick: () => profile(p, open ? null : q) }, av(q), h("span", { class: "grow" }, h("span", { class: "row" }, h("span", { class: "nm grow" }, q.name), h("b", { class: "disp", style: { fontSize: "22px" } }, `${x.w} : ${x.l}`)), h("span", { class: "hb", style: { marginTop: "5px" } }, h("i", { style: { width: x.w / n * 100 + "%", background: p.color } }), h("i", { style: { width: x.d / n * 100 + "%", background: "#b9c9e2" } }), h("i", { style: { width: x.l / n * 100 + "%", background: q.color, marginLeft: "auto" } })))),
      open && h("div", { style: { padding: "8px 4px 2px 54px" } }, WERTUNG.map(g => [g, h2h(p.id, q.id, g.id)]).filter(([, y]) => y.w + y.l + y.d).map(([g, y]) => h("div", { class: "row sm" }, h("span", { class: "grow" }, g.n), h("b", null, `${y.w} : ${y.l}${y.d ? ` (${y.d}x gleich)` : ""}`))), !(x.w + x.l + x.d) && h("span", { class: "sm mut" }, "Noch kein Duell"))); })) : h("p", { class: "mut" }, "Noch keine Gegner."), h("p", { class: "mut sm" }, "Bei mehr als zwei Spielern zählt jeder gegen jeden nach Platzierung.")));
}
function settings() {
  const file = h("input", { type: "file", accept: ".json,application/json", style: { display: "none" }, onchange: async () => { try { const d = JSON.parse(await file.files[0].text()); if (!valid(d)) throw 0; if (confirm(`Backup mit ${d.players.length} Spielern und ${d.matches.length} Spielen laden? Der jetzige Stand wird ersetzt.`)) { leaveCrew(); replaceDb({ ...d, crew: null, out: [], key: null, me: null }); home(); } } catch { alert("Das ist kein gültiges Backup."); } } });
  show(bar("Einstellungen", home), h("div", { class: "scroll" }, [["sound", "Ton"], ["trink", "Trinkregeln beim Ergebnis zeigen"]].map(([k, t]) => h("button", { class: "schalter" + (db[k] ? " an" : ""), role: "switch", "aria-checked": String(!!db[k]), onclick: () => { db[k] = !db[k]; save(); unlockAudio(); settings(); } }, h("span", { class: "grow" }, t), h("i"))),
    h("div", { class: "how" }, h("p", null, inCrew() ? "Chips und Statistik sind für alle Handys in eurer Runde gespeichert." : "Konten und Statistik liegen nur auf diesem Handy. Verbindet eure Handys oder mach ab und zu ein Backup.")),
    h("button", { class: "btn", onclick: async () => { const f = new File([JSON.stringify(db)], `kurze-runde-${new Date().toISOString().slice(0, 10)}.json`, { type: "application/json" }); try { if (navigator.canShare?.({ files: [f] })) return await navigator.share({ files: [f] }); } catch (e) { if (e.name === "AbortError") return; } const a = h("a", { href: URL.createObjectURL(f), download: f.name }); a.click(); } }, "Backup sichern"), file, h("button", { class: "btn sec", onclick: () => file.click() }, "Backup laden"),
    h("button", { class: "btn sec", onclick: () => { if (db.matches.length && (!db.admin || isAdmin() || (alert("Das darf nur der Admin."), false)) && confirm(`Siege und Statistik ${inCrew() ? "für ALLE in der Runde " : ""}löschen? Chips und Bank bleiben unverändert.`)) { db.matches = []; db.players.forEach(p => { p.base = p.chips - db.bank.reduce((s, e) => s + (e.p === p.id ? e.a : 0), 0); }); save(); if (inCrew()) hooks.reset(); home(); } } }, "Statistik zurücksetzen"),
    may() && !!fehlt().length && h("button", { class: "btn sec", onclick: () => { if (confirm(`${fehlt().map(x => x[0]).join(", ")} anlegen?`)) truppe(); } }, "Fehlende aus dem Kader anlegen"),
    h("div", { style: { display: "grid", gap: "8px" } }, h("h3", { style: { fontSize: "24px" } }, "Als App aufs Handy"), h("p", null, "iPhone: in Safari auf Teilen, dann „Zum Home-Bildschirm“. Android: im Chrome-Menü „App installieren“. Einmal mit Internet öffnen, danach geht das Spielen an einem Handy auch offline."), h("p", null, "Wichtig: erst installieren, dann Spieler anlegen. Die App hat auf dem iPhone einen eigenen Speicher."))));
}

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
const Q = new URLSearchParams(location.search), rc = Q.get("r"), cc = Q.get("c"); connect();
if (online() && /^[A-Za-z]{4}$/.test(rc || "")) joinRace(rc.toUpperCase()); else if (online() && /^[A-Za-z]{6}$/.test(cc || "") && (db.crew !== cc.toUpperCase() || !mine())) { history.replaceState(null, "", location.pathname); joinCrew(cc.toUpperCase()); } else home();
