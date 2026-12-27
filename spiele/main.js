import { h, db, save, replaceDb, valid, people, byId, addPlayer, record, h2h, stats, sfx, unlockAudio, keepAwake, makeCtx, pick, fmt, COLORS, EMOJIS, hooks, book, bankOf, pinHash, stakePicker } from "./core.js";
import { online, mount } from "./net.js";
import { connect, onCrew, inCrew, createCrew, enterCrew, leaveCrew, getJson, newCode, openTable, closeTable, isOn, tables, ping } from "./crew.js";
import { icon } from "./games/rennen.js";
const app = document.getElementById("app"), K = "#1c1511";
const G = [
  { id: "korken", n: "Leberschuss 2.0", c: "#ff6b4a", k: "Geschick", nums: [2, 4], t: "2 Min.", how: ["Handy in die Mitte. Schnips deine Korken zur Seite des Gegners.", "Je näher an der Kante, desto mehr Punkte. „Deine Mutter“ bringt 5.", "Schubs fremde Korken weg. Was über die Kante fällt, zählt nicht."], risk: "Letzter Korken in Gold: zählt doppelt. Fällt er vom Tisch, kostet er 3.",
    svg: `<circle cx="50" cy="50" r="34" fill="#fff4dc" stroke="${K}" stroke-width="5" stroke-dasharray="9 5"/><circle cx="50" cy="50" r="25" fill="#c2183c"/><path d="M34 50h26m-10-11 12 11-12 11" stroke="#fff4dc" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` },
  { id: "bombe", net: true, n: "Heiße Bombe", c: "#ff8fc0", k: "Tempo", nums: [2, 3, 4, 5, 6], t: "2-3 Min.", how: ["Aufgabe lösen, dann sofort weiter damit.", "An einem Handy gibst du es rum. Mit eigenen Handys suchst du dir das nächste Opfer aus.", "Bei wem es knallt, der verliert ein Leben."], risk: "Zocken: löse noch eine Aufgabe und kassier ein Schutzschild. Geht nur einmal pro Spiel.",
    svg: `<circle cx="46" cy="58" r="30" fill="${K}"/><path d="M64 34c6-14 14-14 20-8" stroke="${K}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="m86 8 3 10 9 3-9 4-3 10-4-10-9-4 9-3z" fill="#ffc531" stroke="${K}" stroke-width="2"/><path d="M30 50c3-8 8-11 14-12" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round"/>` },
  { id: "stopp", net: true, n: "Stopp bei 10,00", c: "#59b8ff", k: "Tempo", nums: [2, 3, 4, 5, 6], t: "2 Min.", how: ["Stopp die Uhr so genau wie möglich.", "Jede Runde ist anders: blind, rückwärts, Turbo oder Lügenuhr.", "Der Genaueste bekommt 3 Punkte extra."], risk: "All in: Punkte doppelt, aber über 0,30 daneben kostet 7.",
    svg: `<rect x="42" y="6" width="16" height="14" fill="${K}"/><circle cx="50" cy="55" r="34" fill="#fff4dc" stroke="${K}" stroke-width="7"/><path d="M50 55 66 37" stroke="#ff5d3b" stroke-width="8" stroke-linecap="round"/><circle cx="50" cy="55" r="6" fill="${K}"/>` },
  { id: "finger", net: true, n: "Finger weg!", c: "#5fdca4", k: "Casino", nums: [2, 3, 4, 5], t: "2 Min.", how: ["Jeder Wurf füllt den Pott, jeder vierte verdoppelt ihn.", "Sichern heißt: Pott nehmen und raus aus der Runde. Der Letzte bekommt 5 extra.", "An einem Handy: Finger auf den Kreis, loslassen sichert. Mit eigenen Handys: tippen."], risk: "Beim Totenkopf verlieren alle 10, die noch drin sind. Im Finale zählt alles doppelt.",
    svg: `<circle cx="50" cy="50" r="38" fill="none" stroke="${K}" stroke-width="5" stroke-dasharray="10 8"/><path d="M42 78V34c0-10 14-10 14 0v18l16 5c7 2 8 7 7 13l-3 14c-1 5-4 8-9 8H54c-5 0-8-3-10-7L30 66c-4-8 5-12 9-7z" fill="#fff4dc" stroke="${K}" stroke-width="5" stroke-linejoin="round"/>` },
  { id: "tablett", n: "Volles Tablett", c: "#b99bff", k: "Geschick", nums: [2, 3, 4, 5, 6], t: "2 Min.", how: ["Handy flach halten wie ein Tablett. Nichts darf runterfallen.", "Bei „Rüber zu …“ vorsichtig weitergeben. Bis zur Null haftest du.", "Mit der Zeit wird's glatter und voller."], risk: "Münzen liegen am Rand. Drei davon sind ein Extra-Leben.",
    svg: `<ellipse cx="50" cy="74" rx="42" ry="13" fill="#3a2a20" stroke="${K}" stroke-width="5"/><g stroke="${K}" stroke-width="5" stroke-linejoin="round"><path d="M22 32h22l-3 38H25z" fill="#ffb52b"/><path d="M54 24h24l-3 46H57z" fill="#ffb52b"/><path d="M20 32c0-10 26-10 26 0zM52 24c0-11 28-11 28 0z" fill="#fff4dc"/></g>` },
  { id: "reihen", net: true, n: "Zwei Reihen", c: "#d6e34f", k: "Strategie", nums: [2, 3, 4, 5, 6], t: "5 Min.", how: ["Such dir Würfel aus. Die Summe darf jeder in eine Reihe dieser Farbe eintragen.", "Zahlen müssen von links nach rechts steigen. Nie zweimal dieselbe Zahl übereinander.", "Volle Reihe: letzte Zahl zählt. Sonst 1 Punkt pro Feld. Goldspalte voll: +6. Schluss bei der ersten vollen Reihe oder drei Fehlwürfen."], risk: "Neu würfeln darfst du einmal. Kannst du dann nichts eintragen, kostet es 5.",
    svg: `<g stroke="${K}" stroke-width="5"><rect x="10" y="24" width="24" height="24" rx="6" fill="#ff9a3b"/><rect x="38" y="24" width="24" height="24" rx="6" fill="#ff9a3b"/><rect x="66" y="24" width="24" height="24" rx="6" fill="#fff4dc"/><rect x="10" y="54" width="24" height="24" rx="6" fill="#b99bff"/><rect x="38" y="54" width="24" height="24" rx="6" fill="#fff4dc"/><rect x="66" y="54" width="24" height="24" rx="6" fill="#b99bff"/></g>` },
  { id: "eis", net: true, n: "Eisscholle", c: "#a5e3f7", k: "Strategie", nums: [2, 3, 4], t: "2-3 Min.", how: ["Zieh ein Feld weit, dann zerhack ein beliebiges Feld.", "Wer nicht mehr ziehen kann, ist raus.", "Einmal darfst du über ein Loch oder einen Gegner springen."], risk: "Dünnes Eis bricht in 1 von 3 Fällen. Hält es, ist dein Sprung wieder da.",
    svg: `<path d="m12 42 26-22 34 4 18 28-20 28-40 4-22-20z" fill="#fff" stroke="${K}" stroke-width="5" stroke-linejoin="round"/><path d="m40 22 6 20-12 14 10 26M46 42l22 6 20 4" stroke="#1b7a9c" stroke-width="5" fill="none"/>` },
  { id: "koffer", net: true, n: "Kofferpoker", c: "#e0a458", k: "Casino", nums: [2, 3, 4, 5, 6], t: "3 Min.", how: ["Einer schaut heimlich in den Koffer: Geld oder Bombe.", "Er sagt, was drin ist, und bietet ihn dir an. Lügen ist erlaubt.", "Nimmst du ihn, gehört dir der Inhalt. Lehnst du ab, behält er ihn."], risk: "Der letzte Koffer zählt doppelt.",
    svg: `<g stroke="${K}" stroke-width="5" stroke-linejoin="round"><path d="M36 30v-9c0-4 2-6 6-6h16c4 0 6 2 6 6v9" fill="none"/><rect x="10" y="30" width="80" height="54" rx="9" fill="#8a5a34"/><path d="M10 54h80" /><rect x="42" y="46" width="16" height="16" rx="3" fill="#ffc531"/></g>` },
  { id: "kurz", net: true, n: "Kurzschluss", c: "#f2e24b", k: "Casino", nums: [2, 3, 4, 5, 6], t: "3 Min.", how: ["8 Schalter, einer knallt. Drück selbst oder zwing jemanden.", "Selbst überlebt: Dein Gewinn auf der Kante verdoppelt sich. Er ist sicher, wenn es einen anderen erwischt.", "Gezwungen und es knallt: Du kassierst 30. Passiert nichts, zahlst du 15."], risk: "Einmal pro Spiel darfst du einen Schalter heimlich durchmessen. Erzähl den anderen, was du willst.",
    svg: `<path d="M58 6 22 56h22l-8 38 42-54H54z" fill="#fff" stroke="${K}" stroke-width="6" stroke-linejoin="round"/>` },
  { id: "teufel", net: true, n: "Teufelsdeal", c: "#ff7a5c", k: "Casino", nums: [3, 4, 5, 6], t: "4 Min.", how: ["Der Teufel macht allen dasselbe Angebot. Erst verhandelt ihr am Tisch.", "Dann entscheidet jeder heimlich: nehmen oder lassen.", "Nimmt genau einer, bekommt er alles. Nehmen mehrere, zahlen sie."], risk: "Greift keiner zu, wandert die Hälfte in den Topf und macht das nächste Angebot fetter.",
    svg: `<g stroke="${K}" stroke-width="5" stroke-linejoin="round"><path d="M22 40C10 30 10 14 16 6c4 12 12 16 22 20M78 40c12-10 12-26 6-34-4 12-12 16-22 20" fill="#fff4dc"/><circle cx="50" cy="56" r="34" fill="#c2183c"/></g><path d="m32 46 13 6M68 46l-13 6" stroke="${K}" stroke-width="6" stroke-linecap="round"/><path d="M34 66c8 12 24 12 32 0z" fill="#fff"/>` },
  { id: "schulden", net: true, n: "Schuldenkönig", c: "#8fc7ff", k: "Casino", nums: [2, 3, 4, 5, 6], t: "3-4 Min.", how: ["Leih dir heimlich Geld vom Kredithai: 0 bis 400.", "Drei Runden zocken: sicher, riskant oder irre. Dein Kontostand bleibt geheim.", "Am Ende zahlst du das Doppelte zurück. Wer dann am meisten hat, gewinnt."], risk: "Wer am meisten geliehen hat, ist der Schuldenkönig und zahlt das Dreifache.",
    svg: `<path d="m14 74-4-46 22 18L50 16l18 30 22-18-4 46z" fill="#ffc531" stroke="${K}" stroke-width="5" stroke-linejoin="round"/><path d="M14 86h72" stroke="${K}" stroke-width="7" stroke-linecap="round"/><path d="M36 62h28" stroke="#c2183c" stroke-width="8" stroke-linecap="round"/>` },
  { id: "derby", n: "Kirmes-Rennen", c: "#c62828", k: "Geschick", nums: [], net: true, t: "1 Min.", online: true, sub: "Kugel rollen, Pferd zieht. Jeder am eigenen Handy", intro: "Wie auf dem Jahrmarkt: Kugel in die Löcher rollen, dein Pferd rückt 1 bis 3 Felder vor. Alle gleichzeitig." },
  { id: "rennen", n: "Pferdewetten", c: "#ff8a3d", k: "Casino", nums: [], net: true, t: "5 Min.", online: true, intro: "Drei Rennen. Wetten, anfeuern, sabotieren. Wer am Ende die meisten Münzen hat, gewinnt." },
  { id: "absturz", n: "Absturz", c: "#6fc3ff", k: "Casino", nums: [], net: true, t: "4 Min.", online: true, intro: "Alle im selben Flieger. Rechtzeitig abspringen, dann die anderen sabotieren. Vier Flüge.",
    svg: `<g stroke="${K}" stroke-width="5" stroke-linejoin="round" transform="rotate(24 50 50)"><path d="m12 28 16 18-18 4z" fill="#ff5d3b"/><ellipse cx="50" cy="50" rx="38" ry="14" fill="#fff4dc"/><path d="M44 54 32 82h16l18-28z" fill="#ff5d3b"/><path d="M90 32v36"/></g><circle cx="24" cy="20" r="9" fill="${K}" opacity=".35"/><circle cx="11" cy="10" r="6" fill="${K}" opacity=".25"/>` },
];
for (const g of G) g.lim = g.nums.length ? { min: g.nums[0], max: g.id === "finger" ? 8 : g.nums.at(-1) } : { min: 2, max: 8 };
const meta = id => game(id), chipsOf = id => byId(id)?.chips, mine = () => byId(db.me);
const game = id => G.find(g => g.id === id), svg = g => !g.svg ? icon({ c: g.id === "derby" ? "#ffc531" : "#59b8ff" }, g.id === "derby" ? 3 : 0) : h("span", { svg: `<svg viewBox="0 0 100 100" aria-hidden="true">${g.svg}</svg>`, style: { display: "contents" } });
const av = (p, s) => h("span", { class: "av", style: { background: p.color, ...(s ? { width: s + "px", height: s + "px" } : {}) } }, p.emoji);
let atHome = false;
const show = (...k) => { atHome = false; app.replaceChildren(h("div", { class: "screen" }, ...k)); };
const bar = (t, back, r) => h("div", { class: "bar" }, h("button", { class: "ib", "aria-label": "Zurück", onclick: back }, "‹"), h("h2", null, t), r);
const sel = () => db.sel.map(byId).filter(p => p && !p.gone);
let filter = "Alle";

const may = p => !inCrew() || isAdmin() || p?.id === db.me; // fremde Konten sind tabu, außer für den Banker
function home() {
  if (inCrew() && !mine()) return whoAmI(home, null);
  const ps = people(), cur = sel();
  const tile = (g, wide) => h("button", { class: `tile ${wide ? "wide" : ""} `, style: { background: g.c, color: g.id === "derby" ? "#fff4dc" : "" }, onclick: () => { unlockAudio(); sfx.tap(); intro(g); } }, svg(g), h("span", null, h("h3", null, g.n), h("p", null, wide ? g.sub : g.online ? "2-8, eigene Handys" : g.net ? `${g.nums[0]}-${g.nums.at(-1)} Spieler, ${g.t}` : `${g.id === "korken" ? "2 oder 4" : "2-6"} Spieler, ${g.t}`)));
  const gs = G.filter(g => (filter === "Alle" ? g.id !== "derby" : g.k === filter)), open = inCrew() ? tables() : [], top = app.querySelector(".scroll")?.scrollTop, was = atHome;
  show(h("div", { class: "scroll" },
    h("div", { class: "hero" }, h("h1", null, "Kurze", h("br"), h("span", null, "Runde")), h("div", { class: "row" }, h("button", { class: "ib", "aria-label": "Bank", onclick: () => bank() }, "🏦"), inCrew() && h("button", { class: "ib", "aria-label": "Eure Runde", onclick: crewPage }, "👥"), h("button", { class: "ib", "aria-label": "Statistik", onclick: () => board() }, "🏆"), h("button", { class: "ib", "aria-label": "Einstellungen", onclick: settings }, "⚙️"))),
    h("div", { class: "crew" }, ps.map(p => h("button", { onclick: () => may(p) ? profile(p) : board() }, dot(av(p, 52), p), h("span", null, p.name), h("b", { class: "chp" }, `${fmt(p.chips)} 🪙`))), may() && h("button", { onclick: () => edit() }, h("span", { class: "av", style: { width: "52px", height: "52px", background: "#1b443b" } }, "+"), h("span", null, "Neu"))),
    open.map(t => h("button", { class: "banner", onclick: () => { unlockAudio(); joinRace(t.code); } }, dotless(byId(t.by)), h("span", { class: "grow" }, h("b", null, game(t.g)?.n), `${byId(t.by)?.name || "Jemand"} hat einen Tisch offen`), h("b", null, "Rein da"))),
    !inCrew() && online() && h("button", { class: "banner new", onclick: crewPage }, h("span", { style: { fontSize: "34px" } }, "👥"), h("span", { class: "grow" }, h("b", null, "Eigene Handys verbinden"), "Dann sieht jeder Chips, Bank und Statistik bei sich")),
    !ps.length && h("button", { class: "btn", onclick: () => edit() }, "Ersten Spieler anlegen"),
    filter === "Alle" && tile(game("derby"), true),
    h("div", { class: "seg" }, ["Alle", "Geschick", "Tempo", "Casino", "Strategie"].map(k => h("button", { class: k === filter ? "on" : "", onclick: () => { filter = k; home(); } }, k))),
    h("div", { class: "grid" }, gs.map(g => tile(g))),
    ps.length > 1 && h("button", { class: "btn pap", onclick: () => { unlockAudio(); intro(pick(G.filter(g => !g.online && (cur.length < 2 || g.nums.includes(cur.length))))); } }, "Überrasch uns")));
  atHome = true; if (was && top) app.querySelector(".scroll").scrollTop = top;
}
const dotless = p => p ? av(p, 46) : h("span"), dot = (e, p) => { if (inCrew() && isOn(p.id)) e.classList.add("on"); return e; };
let known = new Set(); onCrew(() => { const t = tables(), n = t.some(x => !known.has(x.code)); known = new Set(t.map(x => x.code)); if (n && atHome) { sfx.good(); try { navigator.vibrate?.(60); } catch {} } if (atHome) home(); else if (crewOpen?.isConnected) crewPage(); else if (bankOpen?.isConnected) { const y = bankOpen.scrollTop; bank(bankOpen.back); bankOpen.scrollTop = y; } });

function edit(p, back = home, done) {
  let em = p?.emoji || pick(EMOJIS), col = p?.color || COLORS.find(c => !people().some(q => q.color === c)) || pick(COLORS);
  const prev = h("div", { class: "ctr" }), inp = h("input", { class: "field", maxlength: 12, placeholder: "Name", value: p?.name || "", autocomplete: "off" }), err = h("p", { class: "minus" });
  const es = h("div", { class: "row wrap", style: { gap: "6px" } }), cs = h("div", { class: "row wrap" });
  const upd = () => { prev.replaceChildren(h("span", { class: "av", style: { background: col, width: "96px", height: "96px", fontSize: "52px", margin: "0 auto" } }, em)); es.replaceChildren(...EMOJIS.map(e => h("button", { class: "em" + (e === em ? " on" : ""), onclick: () => { em = e; upd(); } }, e))); cs.replaceChildren(...COLORS.map(c => h("button", { class: "sw" + (c === col ? " on" : ""), "aria-label": "Farbe " + c, style: { background: c }, onclick: () => { col = c; upd(); } }))); }; upd();
  show(bar(p ? "Spieler bearbeiten" : "Neuer Spieler", back), h("div", { class: "scroll" }, prev, inp, err, es, cs, h("button", { class: "btn", onclick: () => {
    const name = inp.value.trim(); if (!name) { err.textContent = "Bitte einen Namen eingeben."; return inp.focus(); }
    if (people().some(q => q !== p && q.name.toLowerCase() === name.toLowerCase())) return err.textContent = "Den Namen gibt es schon.";
    if (p) { Object.assign(p, { name, emoji: em, color: col }); save(); hooks.player(p); } else { const n = addPlayer({ name, emoji: em, color: col }); done?.(n); if (db.sel.length < 6) db.sel.push(n.id); save(); navigator.storage?.persist?.(); } back();
  } }, "Speichern"), p && (!inCrew() || isAdmin()) && h("button", { class: "btn sec", onclick: () => { if (p.chips) return alert(`${p.name} hat noch ${p.chips} Chips. Erst bei der Bank auszahlen.`); if (confirm(`${p.name} ausblenden? Die Statistik der anderen bleibt erhalten.`)) { p.gone = true; hooks.player(p); db.sel = db.sel.filter(i => i !== p.id); save(); home(); } } }, "Spieler entfernen")));
}

// ---------- Spiel vorbereiten ----------
const stakes = {}, amount = (p, ps) => ps.length === 2 ? Math.min(stakes.duel ?? 10, ps[0].chips, ps[1].chips) : Math.min(stakes[p.id] ?? 10, p.chips);
const vsCard = (a, b, g) => { const s = h2h(a.id, b.id), t = g && h2h(a.id, b.id, g.id); return h("div", null, h("div", { class: "vs" }, av(a, 50), h("span", { class: "disp" }, `${s.w} : ${s.l}`), av(b, 50)), g && h("p", { class: "ctr mut sm", style: { marginTop: "6px" } }, `${a.name} gegen ${b.name}. Nur ${g.n}: ${t.w} : ${t.l}`)); };
function setup(g) {
  const rows = h("div", { class: "list" }), vs = h("div"), go = h("button", { class: "btn", onclick: () => start(g, sel()) });
  const upd = () => {
    const cur = sel(), ok = g.nums.includes(cur.length);
    rows.replaceChildren(...[people().map(p => { const on = cur.includes(p), two = cur.length === 2, max = two ? Math.min(...cur.map(q => q.chips)) : p.chips; return h("div", { class: "pl" + (on ? "" : " off") },
      h("button", { class: "pick", "aria-pressed": String(on), onclick: () => { db.sel = on ? db.sel.filter(i => i !== p.id) : [...db.sel, p.id]; save(); sfx.tap(); upd(); } }, av(p), h("span", { class: "grow" }, h("div", { class: "nm" }, p.name), h("div", { class: "sm mut" }, `${fmt(p.chips)} Chips`))),
      on && h("button", { class: "stake", "aria-label": `Einsatz ${p.name}`, onclick: () => stakePicker(app, { title: two ? "Einsatz für beide" : `Einsatz ${p.name}`, max, now: amount(p, cur), note: two ? `Eins gegen eins: gleicher Einsatz, höchstens ${fmt(max)}` : null, done: v => { stakes[two ? "duel" : p.id] = v; upd(); } }) }, `${amount(p, cur)} 🪙`)); }),
      may() && h("button", { class: "pl off", onclick: () => edit(null, () => setup(g)) }, h("span", { class: "av", style: { background: "#1b443b" } }, "+"), "Spieler anlegen")].flat().filter(Boolean));
    vs.replaceChildren(...(cur.length === 2 ? [vsCard(cur[0], cur[1], g)] : [])); go.disabled = !ok;
    go.textContent = ok ? "Los geht's" : g.id === "korken" ? "Genau 2 oder 4 Spieler wählen" : cur.length < g.nums[0] ? `Mindestens ${g.nums[0]} Spieler wählen` : `Höchstens ${g.nums.at(-1)} Spieler`;
  }; upd();
  show(bar(g.n, () => g.net ? intro(g) : home()), h("div", { class: "scroll" }, h("div", { class: "how" }, g.how.map((t, i) => h("div", null, h("b", null, i + 1), h("span", null, t))), h("div", { class: "risk" }, h("b", null, "!"), h("span", null, g.risk))), vs, rows, h("p", { class: "mut sm ctr" }, "Tipp auf den Einsatz, um ihn zu ändern. Zu zweit setzen beide gleich viel. Der Sieger kassiert von jedem höchstens so viel, wie er selbst gesetzt hat."), people().some(p => !p.chips) && h("button", { class: "btn sec", onclick: () => bank(() => setup(g)) }, "Chips gibt's bei der Bank")), h("div", { style: { padding: "8px 16px 16px" } }, go));
  go.style.width = "100%";
}
async function start(g, ps) {
  unlockAudio(); keepAwake(true); const bets = Object.fromEntries(ps.map(p => [p.id, amount(p, ps)]));
  const sb = h("div", { class: "sc" }), stage = h("div", { class: "stage" }); let ctx;
  show(h("div", { class: "bar", style: { padding: "6px 10px" } }, h("button", { class: "ib", "aria-label": "Abbrechen", onclick: () => { if (confirm("Runde abbrechen? Sie wird nicht gewertet.")) { ctx.kill(); keepAwake(false); home(); } } }, "✕"), h("h2", { style: { fontSize: "19px" } }, g.n), h("span", { class: "pill" }, `Einsätze ${fmt(Object.values(bets).reduce((a, b) => a + b, 0))} 🪙`)), sb, stage);
  ctx = makeCtx(ps, stage, stage, sb);
  try {
    const { play } = await import(`./games/${g.id}.js`), r = await play(ctx); if (ctx.dead) return; ctx.kill(); keepAwake(false);
    result(g, ps, r, record(g.id, r.ranking, bets));
  } catch (e) { console.error(e); if (ctx.dead) return; ctx.kill(); show(bar("Hoppla", home), h("div", { class: "mid" }, h("p", null, "Da ist etwas schiefgelaufen. Die Runde wird nicht gewertet."), h("button", { class: "btn", onclick: () => setup(g) }, "Nochmal"))); }
}
function result(g, ps, r, { delta }) {
  sfx.fanfare(); const draw = r.ranking.length === 1; let pos = 1; const rows = [];
  for (const grp of r.ranking) { for (const id of grp) { const p = byId(id), d = delta[id] || 0; rows.push(h("div", { class: "res" + (pos === 1 && !draw ? " w" : "") }, h("span", { class: "pos" }, pos), av(p), h("span", { class: "grow" }, h("b", null, p.name), r.detail?.[id] && h("div", { class: "sm" }, r.detail[id]), h("div", { class: "sm" }, `Stand: ${fmt(p.chips)} Chips`)), d ? h("b", { class: d > 0 ? "plus" : "minus" }, `${d > 0 ? "+" : "−"}${Math.abs(d)} 🪙`) : null)); } pos += grp.length; }
  const w = r.ranking[0].map(i => byId(i).name).join(" & "), next = [...r.ranking].reverse().flat().map(byId); // Verlierer fängt an
  show(h("div", { class: "scroll" }, h("h1", { class: "ctr", style: { fontSize: "44px", padding: "18px 0 4px" } }, draw ? "Unentschieden" : `${w} ${r.ranking[0].length > 1 ? "gewinnen" : "gewinnt"}!`), h("div", { class: "list" }, rows), ps.length === 2 && vsCard(ps[0], ps[1], g),
    h("button", { class: "btn", onclick: () => start(g, next) }, "Revanche", h("small", null, "gleiche Einsätze, der Letzte fängt an")), h("div", { class: "row" }, h("button", { class: "btn sec", onclick: () => setup(g) }, "Einsatz ändern"), h("button", { class: "btn sec", onclick: home }, "Anderes Spiel"))));
}

// ---------- Spiele am eigenen Handy ----------
function intro(g) {
  if (!g.net) return setup(g); const me = mine() || people()[0], how = g.how ? [...g.how.map((t, i) => [i + 1, t]), ["!", g.risk]] : null;
  show(bar(g.n, home), h("div", { class: "scroll" }, g.online && h("div", { class: "tile wide", style: { background: g.c, color: g.id === "derby" ? "#fff4dc" : "" } }, svg(g), h("p", { style: { fontSize: "16px" } }, g.intro)),
    how && h("div", { class: "how" }, how.map(([n, t]) => h("div", { class: n === "!" ? "risk" : "" }, h("b", null, n), h("span", null, t)))),
    !g.online && h("button", { class: "btn", onclick: () => setup(g) }, "An einem Handy spielen", h("small", null, "ihr gebt es rum")),
    online() && h("button", { class: "btn " + (g.online ? "" : "pap"), onclick: () => host(g, false) }, g.online ? "Tisch aufmachen" : "Mit eigenen Handys", h("small", null, g.online ? "jeder spielt am eigenen Handy" : "falls ihr nicht zusammensitzt")),
    h("button", { class: "btn sec", onclick: () => host(g, true) }, "Üben gegen Bots", h("small", null, me ? "zählt nicht, geht auch offline" : "zählt nicht"))));
}
async function host(g, local) {
  unlockAudio(); let me = mine() || (local ? people()[0] : null); if (local) me ||= { id: "ich", name: "Du", emoji: "😎", color: COLORS[0] };
  if (!local && !inCrew()) return found(() => host(g, local), () => intro(g));
  if (!me) return whoAmI(() => host(g, local)); const code = newCode(4); if (!local) openTable(code, g.id);
  atHome = false; mount(app, { gid: g.id, code, host: true, local, me, crew: db.crew, meta, chips: chipsOf, onExit: () => { closeTable(); home(); }, onResult: (ranks, players) => {
    if (local) return null; const ok = id => players[id] && !players[id].bot && byId(players[id].acc), rk = ranks.map(x => x.filter(ok)).filter(x => x.length); if (rk.flat().length < 2) return null; const bets = {};
    for (const id of rk.flat()) { const c = Math.max(0, chipsOf(players[id].acc)), k = Math.floor(+players[id].stake); bets[players[id].acc] = Math.min(k >= 0 ? k : 10, c); }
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
    h("button", { class: "banner new", onclick: () => { if (confirm("Abmelden? Danach brauchst du wieder Name und PIN.")) { db.me = db.key = null; save(); home(); } } }, me ? av(me, 46) : "❓", h("span", { class: "grow" }, h("b", null, me ? me.name : "Wer bist du?"), "ist hier angemeldet"), "Abmelden"),
    h("div", { class: "list" }, people().sort((a, b) => b.chips - a.chips).map(p => h("div", { class: "pl" }, dot(av(p), p), h("span", { class: "nm grow" }, p.name), h("b", null, `${fmt(p.chips)} Chips`)))),
    h("button", { class: "btn sec", onclick: () => { if (confirm("Dieses Handy von der Runde trennen? Die Runde bleibt für alle anderen bestehen.")) { leaveCrew(); home(); } } }, "Runde verlassen"));
  show(bar("Eure Runde", home), root); import("./vendor/qrcode.js").then(({ default: q }) => { const c = q(0, "M"); c.addData(link); c.make(); qr.innerHTML = c.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); });
}

// ---------- Bank: nur der Banker bucht, alle sehen alles ----------
const isAdmin = () => !!db.admin && db.key === db.admin.pin, when = t => new Date(t).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }), sg = n => (n > 0 ? "+" : n < 0 ? "−" : "±") + fmt(Math.abs(n));
let bankOpen = null, bankTab = "bank";
function bank(back = home) {
  const ps = people().sort((a, b) => b.chips - a.chips), ad = db.admin && byId(db.admin.id), can = isAdmin(), T = db.bank.reduce((s, e) => s + e.a, 0), rev = new Set(db.bank.map(e => e.x));
  const rows = bankTab === "bank" ? [...db.bank].reverse().map(e => h("div", { class: "pl" }, av(byId(e.p) || { color: "#888", emoji: "?" }, 38), h("span", { class: "grow" }, h("b", null, `${byId(e.p)?.name || "?"} ${e.x ? "Storno" : e.a > 0 ? "kauft" : "zahlt aus"}`), h("div", { class: "sm mut" }, `${when(e.t)}, gebucht von ${byId(e.by)?.name || "?"}`)), h("b", { class: e.a > 0 ? "plus" : "minus" }, sg(e.a)), can && !e.x && !rev.has(e.id) && h("button", { class: "ib", "aria-label": "Stornieren", onclick: () => { if (confirm(`Buchung ${sg(e.a)} für ${byId(e.p)?.name} stornieren?`)) { if (!book(e.p, -e.a, db.admin.id, e.id)) alert("Geht nicht: So viele Chips hat der Spieler nicht mehr."); bank(back); } } }, "↩")))
    : db.matches.filter(m => Object.values(m.d || {}).some(Boolean)).slice(-80).reverse().map(m => h("div", { class: "pl" }, h("span", { class: "grow" }, h("b", null, game(m.g)?.n || "Spiel"), h("div", { class: "sm mut" }, when(m.t))), h("span", { class: "sm", style: { textAlign: "right" } }, Object.entries(m.d).filter(([, d]) => d).sort((a, b) => b[1] - a[1]).map(([i, d]) => h("div", { class: d > 0 ? "plus" : "minus" }, `${byId(i)?.name || "?"} ${sg(d)}`)))));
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

// ---------- Statistik ----------
function board(gid = "") {
  const ps = people().map(p => { const s = stats(p.id), x = gid ? s.games[gid] || { n: 0, w: 0 } : s; return { p, s, n: x.n, w: x.w, r: x.n ? Math.round(x.w / x.n * 100) : 0 }; }).sort((a, b) => b.w - a.w || b.r - a.r || b.p.chips - a.p.chips);
  show(bar("Bestenliste", home), h("div", { class: "scroll" }, h("div", { class: "seg", style: { flexWrap: "nowrap", overflowX: "auto", flex: "none", margin: "0 -16px", padding: "0 16px" } }, [{ id: "", n: "Alle Spiele" }, ...G].map(g => h("button", { class: g.id === gid ? "on" : "", style: { whiteSpace: "nowrap" }, onclick: () => board(g.id) }, g.n))),
    ps.length ? h("div", { class: "list" }, ps.map((x, i) => h("button", { class: "res" + (i === 0 && x.w ? " w" : ""), style: { textAlign: "left" }, onclick: () => may(x.p) && profile(x.p) }, h("span", { class: "pos" }, i + 1), av(x.p), h("span", { class: "grow" }, h("b", null, x.p.name), h("div", { class: "sm" }, `${x.n} Spiele, ${x.r} % gewonnen${!gid && x.s.streak > 1 ? `, ${x.s.streak} in Folge` : ""}`)), h("span", { class: "ctr" }, h("b", { class: "disp", style: { fontSize: "24px" } }, x.w), h("div", { class: "sm" }, x.w === 1 ? "Sieg" : "Siege"))))) : h("p", { class: "mut ctr" }, "Leg zuerst Spieler an.")));
}
function profile(p, vs) {
  if (!may(p)) return board();
  const s = stats(p.id), fav = Object.entries(s.games).sort((a, b) => b[1].n - a[1].n)[0], best = Object.entries(s.games).filter(x => x[1].n > 2).sort((a, b) => b[1].w / b[1].n - a[1].w / a[1].n)[0], others = people().filter(q => q !== p);
  show(bar(p.name, home, h("button", { class: "ib", "aria-label": "Bearbeiten", onclick: () => edit(p, () => profile(p)) }, "✏️")), h("div", { class: "scroll" },
    h("div", { class: "row" }, av(p, 76), h("div", null, h("div", { class: "disp", style: { fontSize: "36px", color: "#ffc531" } }, fmt(p.chips) + " Chips"), h("div", { class: "mut sm" }, (b => `${fmt(b.buy)} gekauft, ${fmt(b.sell)} ausgezahlt, ${b.game >= 0 ? "+" : "−"}${fmt(Math.abs(b.game))} erspielt`)(bankOf(p.id))))),
    h("div", { class: "kv" }, [[s.w, "Siege"], [s.rate + " %", "Quote"], [s.n, "Spiele"], [s.streak, "Serie jetzt"], [s.best, "längste Serie"], [fav ? game(fav[0])?.n || "–" : "–", "Lieblingsspiel"], [s.fear?.p.name || "–", "Angstgegner"], [s.prey?.p.name || "–", "Lieblingsopfer"], [best ? game(best[0])?.n || "–" : "–", "stärkstes Spiel"]].map(([v, l]) => h("div", null, h("b", { style: { fontSize: String(v).length > 7 ? "17px" : "" } }, v), l))),
    h("h3", { style: { fontSize: "22px" } }, "Eins gegen eins"), others.length ? h("div", { class: "list" }, others.map(q => { const x = h2h(p.id, q.id), n = x.w + x.l + x.d || 1, open = vs === q; return h("div", { class: "pl", style: { display: "block" } }, h("button", { class: "pick", style: { width: "100%" }, onclick: () => profile(p, open ? null : q) }, av(q), h("span", { class: "grow" }, h("span", { class: "row" }, h("span", { class: "nm grow" }, q.name), h("b", { class: "disp", style: { fontSize: "22px" } }, `${x.w} : ${x.l}`)), h("span", { class: "hb", style: { marginTop: "5px" } }, h("i", { style: { width: x.w / n * 100 + "%", background: p.color } }), h("i", { style: { width: x.d / n * 100 + "%", background: "#a9c6ba" } }), h("i", { style: { width: x.l / n * 100 + "%", background: q.color, marginLeft: "auto" } })))),
      open && h("div", { style: { padding: "8px 4px 2px 54px" } }, G.map(g => [g, h2h(p.id, q.id, g.id)]).filter(([, y]) => y.w + y.l + y.d).map(([g, y]) => h("div", { class: "row sm" }, h("span", { class: "grow" }, g.n), h("b", null, `${y.w} : ${y.l}${y.d ? ` (${y.d}x gleich)` : ""}`))), !(x.w + x.l + x.d) && h("span", { class: "sm mut" }, "Noch kein Duell"))); })) : h("p", { class: "mut" }, "Noch keine Gegner."), h("p", { class: "mut sm" }, "Bei mehr als zwei Spielern zählt jeder gegen jeden nach Platzierung.")));
}
function settings() {
  const file = h("input", { type: "file", accept: ".json,application/json", style: { display: "none" }, onchange: async () => { try { const d = JSON.parse(await file.files[0].text()); if (!valid(d)) throw 0; if (confirm(`Backup mit ${d.players.length} Spielern und ${d.matches.length} Spielen laden? Der jetzige Stand wird ersetzt.`)) { leaveCrew(); replaceDb({ ...d, crew: null, out: [], key: null, me: null }); home(); } } catch { alert("Das ist kein gültiges Backup."); } } });
  show(bar("Einstellungen", home), h("div", { class: "scroll" }, h("button", { class: "btn sec", onclick: () => { db.sound = !db.sound; save(); unlockAudio(); settings(); } }, `Ton: ${db.sound ? "an" : "aus"}`),
    h("div", { class: "how" }, h("p", null, inCrew() ? "Chips und Statistik sind für alle Handys in eurer Runde gespeichert." : "Konten und Statistik liegen nur auf diesem Handy. Verbindet eure Handys oder mach ab und zu ein Backup.")),
    h("button", { class: "btn", onclick: async () => { const f = new File([JSON.stringify(db)], `kurze-runde-${new Date().toISOString().slice(0, 10)}.json`, { type: "application/json" }); try { if (navigator.canShare?.({ files: [f] })) return await navigator.share({ files: [f] }); } catch (e) { if (e.name === "AbortError") return; } const a = h("a", { href: URL.createObjectURL(f), download: f.name }); a.click(); } }, "Backup sichern"), file, h("button", { class: "btn sec", onclick: () => file.click() }, "Backup laden"),
    h("button", { class: "btn sec", onclick: () => { if (db.matches.length && (!db.admin || isAdmin() || (alert("Das darf nur der Admin."), false)) && confirm(`Siege und Statistik ${inCrew() ? "für ALLE in der Runde " : ""}löschen? Chips und Bank bleiben unverändert.`)) { db.matches = []; db.players.forEach(p => { p.base = p.chips - db.bank.reduce((s, e) => s + (e.p === p.id ? e.a : 0), 0); }); save(); if (inCrew()) hooks.reset(); home(); } } }, "Statistik zurücksetzen"),
    h("div", { class: "how" }, h("b", null, "Als App aufs Handy"), h("p", null, "iPhone: in Safari auf Teilen, dann „Zum Home-Bildschirm“. Android: im Chrome-Menü „App installieren“. Einmal mit Internet öffnen, danach geht das Spielen an einem Handy auch offline."), h("p", null, "Wichtig: erst installieren, dann Spieler anlegen. Die App hat auf dem iPhone einen eigenen Speicher."))));
}

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
const Q = new URLSearchParams(location.search), rc = Q.get("r"), cc = Q.get("c"); connect();
if (online() && /^[A-Za-z]{4}$/.test(rc || "")) joinRace(rc.toUpperCase()); else if (online() && /^[A-Za-z]{6}$/.test(cc || "") && (db.crew !== cc.toUpperCase() || !mine())) { history.replaceState(null, "", location.pathname); joinCrew(cc.toUpperCase()); } else home();
