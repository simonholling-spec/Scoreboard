import { h, db, save, replaceDb, valid, people, byId, addPlayer, record, h2h, stats, sfx, unlockAudio, keepAwake, makeCtx, pick, fmt, COLORS, EMOJIS } from "./core.js";
import { online, mount } from "./net.js";
import { icon } from "./games/rennen.js";
const app = document.getElementById("app"), K = "#1c1511";
const G = [
  { id: "korken", n: "Leberschuss 2.0", c: "#ff6b4a", k: "Geschick", nums: [2, 4], t: "2 Min.", how: ["Handy in die Mitte. Schnips deine Korken zur Seite des Gegners.", "Je näher an der Kante, desto mehr Punkte. „Deine Mutter“ bringt 5.", "Schubs fremde Korken weg. Was über die Kante fällt, zählt nicht."], risk: "Letzter Korken in Gold: zählt doppelt. Fällt er vom Tisch, kostet er 3.",
    svg: `<circle cx="50" cy="50" r="34" fill="#fff4dc" stroke="${K}" stroke-width="5" stroke-dasharray="9 5"/><circle cx="50" cy="50" r="25" fill="#c2183c"/><path d="M34 50h26m-10-11 12 11-12 11" stroke="#fff4dc" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` },
  { id: "cornhole", n: "Cornhole", c: "#ffc531", k: "Geschick", nums: [2, 3, 4, 5, 6], t: "2-3 Min.", how: ["Wisch nach oben. Tempo bestimmt die Weite, der Wind schiebt.", "Loch 3 Punkte, Brett 1 Punkt.", "Alle werfen aufs selbe Brett: schieb Säcke rein oder runter."], risk: "Letzter Wurf als Goldsack: zählt doppelt, daneben kostet 3.",
    svg: `<path d="M30 12h40l14 76H16z" fill="#c4613a" stroke="${K}" stroke-width="5" stroke-linejoin="round"/><ellipse cx="50" cy="32" rx="11" ry="8" fill="${K}"/><rect x="42" y="55" width="26" height="24" rx="7" fill="#59b8ff" stroke="${K}" stroke-width="5" transform="rotate(14 55 67)"/>` },
  { id: "bombe", n: "Heiße Bombe", c: "#ff8fc0", k: "Tempo", nums: [2, 3, 4, 5, 6], t: "2-3 Min.", how: ["Aufgabe lösen, dann das Handy sofort weitergeben.", "Der Nächste tippt „Hab sie!“ und muss selbst ran.", "Bei wem es knallt, der verliert ein Leben."], risk: "Zocken: löse noch eine Aufgabe und kassier ein Schutzschild. Geht nur einmal pro Spiel.",
    svg: `<circle cx="46" cy="58" r="30" fill="${K}"/><path d="M64 34c6-14 14-14 20-8" stroke="${K}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="m86 8 3 10 9 3-9 4-3 10-4-10-9-4 9-3z" fill="#ffc531" stroke="${K}" stroke-width="2"/><path d="M30 50c3-8 8-11 14-12" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round"/>` },
  { id: "stopp", n: "Stopp bei 10,00", c: "#59b8ff", k: "Tempo", nums: [2, 3, 4, 5, 6], t: "2 Min.", how: ["Stopp die Uhr so genau wie möglich.", "Jede Runde ist anders: blind, rückwärts, Turbo oder Lügenuhr.", "Der Genaueste bekommt 3 Punkte extra."], risk: "All in: Punkte doppelt, aber über 0,30 daneben kostet 7.",
    svg: `<rect x="42" y="6" width="16" height="14" fill="${K}"/><circle cx="50" cy="55" r="34" fill="#fff4dc" stroke="${K}" stroke-width="7"/><path d="M50 55 66 37" stroke="#ff5d3b" stroke-width="8" stroke-linecap="round"/><circle cx="50" cy="55" r="6" fill="${K}"/>` },
  { id: "finger", n: "Finger weg!", c: "#5fdca4", k: "Casino", nums: [2, 3, 4, 5], t: "2 Min.", how: ["Jeder hält einen Finger auf seinen Kreis.", "Jeder Wurf füllt den Pott, jeder vierte verdoppelt ihn.", "Loslassen sichert. Wer als Letzter loslässt, bekommt 5 extra."], risk: "Beim Totenkopf verlieren alle 10, die noch halten. Im Finale zählt alles doppelt.",
    svg: `<circle cx="50" cy="50" r="38" fill="none" stroke="${K}" stroke-width="5" stroke-dasharray="10 8"/><path d="M42 78V34c0-10 14-10 14 0v18l16 5c7 2 8 7 7 13l-3 14c-1 5-4 8-9 8H54c-5 0-8-3-10-7L30 66c-4-8 5-12 9-7z" fill="#fff4dc" stroke="${K}" stroke-width="5" stroke-linejoin="round"/>` },
  { id: "turm", n: "Kneipenturm", c: "#ff9a3b", k: "Geschick", nums: [2, 3, 4, 5, 6], t: "2-3 Min.", how: ["Alle stapeln am selben Turm. Tippen stellt das Teil ab.", "Bei wem er umfällt, der ist raus.", "Danach geht's auf schmalerem Steg weiter."], risk: "Risiko: Flasche mit doppeltem Tempo. Klappt's, darfst du einmal aussetzen.",
    svg: `<g stroke="${K}" stroke-width="5" stroke-linejoin="round"><rect x="16" y="68" width="66" height="22" fill="#c4613a"/><rect x="28" y="42" width="50" height="26" fill="#fff4dc" transform="rotate(-3 50 55)"/><rect x="26" y="20" width="44" height="21" fill="#59b8ff" transform="rotate(7 50 30)"/></g>` },
  { id: "tablett", n: "Volles Tablett", c: "#b99bff", k: "Geschick", nums: [2, 3, 4, 5, 6], t: "2 Min.", how: ["Handy flach halten wie ein Tablett. Nichts darf runterfallen.", "Bei „Rüber zu …“ vorsichtig weitergeben. Bis zur Null haftest du.", "Mit der Zeit wird's glatter und voller."], risk: "Münzen liegen am Rand. Drei davon sind ein Extra-Leben.",
    svg: `<ellipse cx="50" cy="74" rx="42" ry="13" fill="#3a2a20" stroke="${K}" stroke-width="5"/><g stroke="${K}" stroke-width="5" stroke-linejoin="round"><path d="M22 32h22l-3 38H25z" fill="#ffb52b"/><path d="M54 24h24l-3 46H57z" fill="#ffb52b"/><path d="M20 32c0-10 26-10 26 0zM52 24c0-11 28-11 28 0z" fill="#fff4dc"/></g>` },
  { id: "reihen", n: "Zwei Reihen", c: "#d6e34f", k: "Strategie", nums: [2, 3, 4, 5, 6], t: "5 Min.", how: ["Such dir Würfel aus. Die Summe darf jeder in eine Reihe dieser Farbe eintragen.", "Zahlen müssen von links nach rechts steigen. Nie zweimal dieselbe Zahl übereinander.", "Volle Reihe: letzte Zahl zählt. Sonst 1 Punkt pro Feld. Goldspalte voll: +6. Schluss bei der ersten vollen Reihe oder drei Fehlwürfen."], risk: "Neu würfeln darfst du einmal. Kannst du dann nichts eintragen, kostet es 5.",
    svg: `<g stroke="${K}" stroke-width="5"><rect x="10" y="24" width="24" height="24" rx="6" fill="#ff9a3b"/><rect x="38" y="24" width="24" height="24" rx="6" fill="#ff9a3b"/><rect x="66" y="24" width="24" height="24" rx="6" fill="#fff4dc"/><rect x="10" y="54" width="24" height="24" rx="6" fill="#b99bff"/><rect x="38" y="54" width="24" height="24" rx="6" fill="#fff4dc"/><rect x="66" y="54" width="24" height="24" rx="6" fill="#b99bff"/></g>` },
  { id: "eis", n: "Eisscholle", c: "#a5e3f7", k: "Strategie", nums: [2, 3, 4], t: "2-3 Min.", how: ["Zieh ein Feld weit, dann zerhack ein beliebiges Feld.", "Wer nicht mehr ziehen kann, ist raus.", "Einmal darfst du über ein Loch oder einen Gegner springen."], risk: "Dünnes Eis bricht in 1 von 3 Fällen. Hält es, ist dein Sprung wieder da.",
    svg: `<path d="m12 42 26-22 34 4 18 28-20 28-40 4-22-20z" fill="#fff" stroke="${K}" stroke-width="5" stroke-linejoin="round"/><path d="m40 22 6 20-12 14 10 26M46 42l22 6 20 4" stroke="#1b7a9c" stroke-width="5" fill="none"/>` },
{ id: "koffer", n: "Kofferpoker", c: "#e0a458", k: "Casino", nums: [2, 3, 4, 5, 6], t: "4-5 Min.", how: ["Jeder bekommt heimlich einen Tipp zum Koffer. Ab 3 Spielern ist einer davon gelogen.", "Alle halten den Finger auf ihr Feld, der Preis steigt. Wer loslässt, ist raus. Der Letzte kauft. Zu sechst: tippen zum Aussteigen.", "Der Käufer öffnet selbst oder dreht den Koffer jemandem an."], risk: "Drin sein kann fette Beute, eine Bombe oder ein Einbrecher, der den Reichsten beklaut. Der letzte Koffer zählt doppelt.",
    svg: `<g stroke="${K}" stroke-width="5" stroke-linejoin="round"><path d="M36 30v-9c0-4 2-6 6-6h16c4 0 6 2 6 6v9" fill="none"/><rect x="10" y="30" width="80" height="54" rx="9" fill="#8a5a34"/><path d="M10 54h80" /><rect x="42" y="46" width="16" height="16" rx="3" fill="#ffc531"/></g>` },
  { id: "kurz", n: "Kurzschluss", c: "#f2e24b", k: "Casino", nums: [2, 3, 4, 5, 6], t: "3 Min.", how: ["8 Schalter, einer knallt. Drück selbst oder zwing jemanden.", "Selbst überlebt: Dein Gewinn auf der Kante verdoppelt sich. Er ist sicher, wenn es einen anderen erwischt.", "Gezwungen und es knallt: Du kassierst 30. Passiert nichts, zahlst du 15."], risk: "Einmal pro Spiel darfst du einen Schalter heimlich durchmessen. Erzähl den anderen, was du willst.",
    svg: `<path d="M58 6 22 56h22l-8 38 42-54H54z" fill="#fff" stroke="${K}" stroke-width="6" stroke-linejoin="round"/>` },
  { id: "teufel", n: "Teufelsdeal", c: "#ff7a5c", k: "Casino", nums: [3, 4, 5, 6], t: "4 Min.", how: ["Der Teufel macht allen dasselbe Angebot. Erst verhandelt ihr am Tisch.", "Dann entscheidet jeder heimlich: nehmen oder lassen.", "Nimmt genau einer, bekommt er alles. Nehmen mehrere, zahlen sie."], risk: "Greift keiner zu, wandert die Hälfte in den Topf und macht das nächste Angebot fetter.",
    svg: `<g stroke="${K}" stroke-width="5" stroke-linejoin="round"><path d="M22 40C10 30 10 14 16 6c4 12 12 16 22 20M78 40c12-10 12-26 6-34-4 12-12 16-22 20" fill="#fff4dc"/><circle cx="50" cy="56" r="34" fill="#c2183c"/></g><path d="m32 46 13 6M68 46l-13 6" stroke="${K}" stroke-width="6" stroke-linecap="round"/><path d="M34 66c8 12 24 12 32 0z" fill="#fff"/>` },
  { id: "schulden", n: "Schuldenkönig", c: "#8fc7ff", k: "Casino", nums: [2, 3, 4, 5, 6], t: "3-4 Min.", how: ["Leih dir heimlich Geld vom Kredithai: 0 bis 400.", "Drei Runden zocken: sicher, riskant oder irre. Dein Kontostand bleibt geheim.", "Am Ende zahlst du das Doppelte zurück. Wer dann am meisten hat, gewinnt."], risk: "Wer am meisten geliehen hat, ist der Schuldenkönig und zahlt das Dreifache.",
    svg: `<path d="m14 74-4-46 22 18L50 16l18 30 22-18-4 46z" fill="#ffc531" stroke="${K}" stroke-width="5" stroke-linejoin="round"/><path d="M14 86h72" stroke="${K}" stroke-width="7" stroke-linecap="round"/><path d="M36 62h28" stroke="#c2183c" stroke-width="8" stroke-linecap="round"/>` },
  { id: "derby", n: "Kirmes-Rennen", c: "#c62828", k: "Geschick", nums: [], t: "1 Min.", online: true, sub: "Kugel rollen, Pferd zieht. Jeder am eigenen Handy", intro: "Wie auf dem Jahrmarkt: Kugel in die Löcher rollen, dein Pferd rückt 1 bis 3 Felder vor. Alle gleichzeitig." },
  { id: "rennen", n: "Pferdewetten", c: "#ff8a3d", k: "Casino", nums: [], t: "5 Min.", online: true, intro: "Drei Rennen. Wetten, anfeuern, sabotieren. Wer am Ende die meisten Münzen hat, gewinnt." },
  { id: "absturz", n: "Absturz", c: "#6fc3ff", k: "Casino", nums: [], t: "4 Min.", online: true, intro: "Alle im selben Flieger. Rechtzeitig abspringen, dann die anderen sabotieren. Vier Flüge.",
    svg: `<g stroke="${K}" stroke-width="5" stroke-linejoin="round" transform="rotate(24 50 50)"><path d="m12 28 16 18-18 4z" fill="#ff5d3b"/><ellipse cx="50" cy="50" rx="38" ry="14" fill="#fff4dc"/><path d="M44 54 32 82h16l18-28z" fill="#ff5d3b"/><path d="M90 32v36"/></g><circle cx="24" cy="20" r="9" fill="${K}" opacity=".35"/><circle cx="11" cy="10" r="6" fill="${K}" opacity=".25"/>` },
];
const game = id => G.find(g => g.id === id), svg = g => !g.svg ? icon({ c: g.id === "derby" ? "#ffc531" : "#59b8ff" }, g.id === "derby" ? 3 : 0) : h("span", { svg: `<svg viewBox="0 0 100 100" aria-hidden="true">${g.svg}</svg>`, style: { display: "contents" } });
const av = (p, s) => h("span", { class: "av", style: { background: p.color, ...(s ? { width: s + "px", height: s + "px" } : {}) } }, p.emoji);
const show = (...k) => app.replaceChildren(h("div", { class: "screen" }, ...k));
const bar = (t, back, r) => h("div", { class: "bar" }, h("button", { class: "ib", "aria-label": "Zurück", onclick: back }, "‹"), h("h2", null, t), r);
const sel = () => db.sel.map(byId).filter(p => p && !p.gone);
let filter = "Alle";

function home() {
  const ps = people(), cur = sel();
  const tile = (g, wide) => h("button", { class: `tile ${wide ? "wide" : ""} ${!g.online && cur.length > 1 && !g.nums.includes(cur.length) ? "off" : ""}`, style: { background: g.c, color: g.id === "derby" ? "#fff4dc" : "" }, onclick: () => { unlockAudio(); sfx.tap(); g.online ? netIntro(g) : setup(g); } }, svg(g), h("span", null, h("h3", null, g.n), h("p", null, wide ? g.sub : g.online ? "2-8, eigene Handys" : `${g.nums[0]}${g.id === "korken" ? " oder 4" : "-" + g.nums.at(-1)} Spieler, ${g.t}`)));
  const gs = G.filter(g => (filter === "Alle" ? g.id !== "derby" : g.k === filter)), fit = G.filter(g => !g.online && (cur.length < 2 || g.nums.includes(cur.length)));
  show(h("div", { class: "scroll" },
    h("div", { class: "hero" }, h("h1", null, "Kurze", h("br"), h("span", null, "Runde")), h("div", { class: "row" }, h("button", { class: "ib", "aria-label": "Statistik", onclick: () => board() }, "🏆"), h("button", { class: "ib", "aria-label": "Einstellungen", onclick: settings }, "⚙️"))),
    h("div", { class: "crew" }, ps.map(p => h("button", { onclick: () => profile(p) }, av(p, 52), h("span", null, p.name))), h("button", { onclick: () => edit() }, h("span", { class: "av", style: { width: "52px", height: "52px", background: "#1b443b" } }, "+"), h("span", null, "Neu"))),
    !ps.length && h("button", { class: "btn", onclick: () => edit() }, "Ersten Spieler anlegen"),
    filter === "Alle" && tile(game("derby"), true),
    h("div", { class: "seg" }, ["Alle", "Geschick", "Tempo", "Casino", "Strategie"].map(k => h("button", { class: k === filter ? "on" : "", onclick: () => { filter = k; home(); } }, k))),
    h("div", { class: "grid" }, gs.map(g => tile(g))),
    ps.length > 1 && h("button", { class: "btn pap", onclick: () => { unlockAudio(); setup(pick(fit)); } }, "Überrasch uns")));
}

function edit(p, back = home) {
  let em = p?.emoji || pick(EMOJIS), col = p?.color || COLORS.find(c => !people().some(q => q.color === c)) || pick(COLORS);
  const prev = h("div", { class: "ctr" }), inp = h("input", { class: "field", maxlength: 12, placeholder: "Name", value: p?.name || "", autocomplete: "off" }), err = h("p", { class: "minus" });
  const es = h("div", { class: "row wrap", style: { gap: "6px" } }), cs = h("div", { class: "row wrap" });
  const upd = () => { prev.replaceChildren(h("span", { class: "av", style: { background: col, width: "96px", height: "96px", fontSize: "52px", margin: "0 auto" } }, em)); es.replaceChildren(...EMOJIS.map(e => h("button", { class: "em" + (e === em ? " on" : ""), onclick: () => { em = e; upd(); } }, e))); cs.replaceChildren(...COLORS.map(c => h("button", { class: "sw" + (c === col ? " on" : ""), "aria-label": "Farbe " + c, style: { background: c }, onclick: () => { col = c; upd(); } }))); }; upd();
  show(bar(p ? "Spieler bearbeiten" : "Neuer Spieler", back), h("div", { class: "scroll" }, prev, inp, err, es, cs, h("button", { class: "btn", onclick: () => {
    const name = inp.value.trim(); if (!name) { err.textContent = "Bitte einen Namen eingeben."; return inp.focus(); }
    if (people().some(q => q !== p && q.name.toLowerCase() === name.toLowerCase())) return err.textContent = "Den Namen gibt es schon.";
    if (p) { Object.assign(p, { name, emoji: em, color: col }); save(); } else { const n = addPlayer({ name, emoji: em, color: col }); if (db.sel.length < 6) db.sel.push(n.id); save(); navigator.storage?.persist?.(); } back();
  } }, "Speichern"), p && h("button", { class: "btn sec", onclick: () => { if (confirm(`${p.name} ausblenden? Die Statistik der anderen bleibt erhalten.`)) { p.gone = true; db.sel = db.sel.filter(i => i !== p.id); save(); home(); } } }, "Spieler entfernen")));
}

// ---------- Spiel vorbereiten ----------
const STEPS = [0, 10, 25, 50, "all"], stakes = {};
const amount = p => { const s = stakes[p.id] ?? 10; return s === "all" ? p.chips : Math.min(s, p.chips); };
const vsCard = (a, b, g) => { const s = h2h(a.id, b.id), t = g && h2h(a.id, b.id, g.id); return h("div", null, h("div", { class: "vs" }, av(a, 50), h("span", { class: "disp" }, `${s.w} : ${s.l}`), av(b, 50)), g && h("p", { class: "ctr mut sm", style: { marginTop: "6px" } }, `${a.name} gegen ${b.name}. Nur ${g.n}: ${t.w} : ${t.l}`)); };
function setup(g) {
  const rows = h("div", { class: "list" }), vs = h("div"), go = h("button", { class: "btn", onclick: () => start(g, sel()) });
  const upd = () => {
    const cur = sel(), ok = g.nums.includes(cur.length);
    rows.replaceChildren(...people().map(p => { const on = cur.includes(p), s = stakes[p.id] ?? 10; return h("div", { class: "pl" + (on ? "" : " off") },
      h("button", { class: "pick", "aria-pressed": String(on), onclick: () => { db.sel = on ? db.sel.filter(i => i !== p.id) : [...db.sel, p.id]; save(); sfx.tap(); upd(); } }, av(p), h("span", { class: "grow" }, h("div", { class: "nm" }, p.name), h("div", { class: "sm mut" }, `${fmt(p.chips)} Chips`))),
      on && h("button", { class: "stake" + (s === "all" ? " all" : ""), "aria-label": `Einsatz ${p.name}`, onclick: () => { stakes[p.id] = STEPS[(STEPS.indexOf(s) + 1) % STEPS.length]; sfx.coin(); upd(); } }, s === "all" ? "All in" : `${amount(p)} 🪙`)); }),
      h("button", { class: "pl off", onclick: () => edit(null, () => setup(g)) }, h("span", { class: "av", style: { background: "#1b443b" } }, "+"), "Spieler anlegen"));
    vs.replaceChildren(...(cur.length === 2 ? [vsCard(cur[0], cur[1], g)] : [])); go.disabled = !ok;
    go.textContent = ok ? "Los geht's" : g.id === "korken" ? "Genau 2 oder 4 Spieler wählen" : cur.length < g.nums[0] ? `Mindestens ${g.nums[0]} Spieler wählen` : `Höchstens ${g.nums.at(-1)} Spieler`;
  }; upd();
  show(bar(g.n, home), h("div", { class: "scroll" }, h("div", { class: "how" }, g.how.map((t, i) => h("div", null, h("b", null, i + 1), h("span", null, t))), h("div", { class: "risk" }, h("b", null, "!"), h("span", null, g.risk))), vs, rows, h("p", { class: "mut sm ctr" }, "Tipp auf den Einsatz, um ihn zu ändern. Der Sieger kassiert von jedem höchstens so viel, wie er selbst gesetzt hat.")), h("div", { style: { padding: "8px 16px 16px" } }, go));
  go.style.width = "100%";
}
async function start(g, ps) {
  unlockAudio(); keepAwake(true); const bets = Object.fromEntries(ps.map(p => [p.id, amount(p)]));
  const sb = h("div", { class: "sc" }), stage = h("div", { class: "stage" }); let ctx;
  show(h("div", { class: "bar", style: { padding: "6px 10px" } }, h("button", { class: "ib", "aria-label": "Abbrechen", onclick: () => { if (confirm("Runde abbrechen? Sie wird nicht gewertet.")) { ctx.kill(); keepAwake(false); home(); } } }, "✕"), h("h2", { style: { fontSize: "19px" } }, g.n)), sb, stage);
  ctx = makeCtx(ps, stage, stage, sb);
  try {
    const { play } = await import(`./games/${g.id}.js`), r = await play(ctx); if (ctx.dead) return; ctx.kill(); keepAwake(false);
    result(g, ps, r, record(g.id, r.ranking, bets));
  } catch (e) { console.error(e); if (ctx.dead) return; ctx.kill(); show(bar("Hoppla", home), h("div", { class: "mid" }, h("p", null, "Da ist etwas schiefgelaufen. Die Runde wird nicht gewertet."), h("button", { class: "btn", onclick: () => setup(g) }, "Nochmal"))); }
}
function result(g, ps, r, { delta, rescued }) {
  sfx.fanfare(); const draw = r.ranking.length === 1; let pos = 1; const rows = [];
  for (const grp of r.ranking) { for (const id of grp) { const p = byId(id), d = delta[id] || 0; rows.push(h("div", { class: "res" + (pos === 1 && !draw ? " w" : "") }, h("span", { class: "pos" }, pos), av(p), h("span", { class: "grow" }, h("b", null, p.name), r.detail?.[id] && h("div", { class: "sm" }, r.detail[id]), rescued.includes(id) && h("div", { class: "sm" }, "Pleite! Die Bank leiht 50.")), d ? h("b", { class: d > 0 ? "plus" : "minus" }, `${d > 0 ? "+" : "−"}${Math.abs(d)} 🪙`) : null)); } pos += grp.length; }
  const w = r.ranking[0].map(i => byId(i).name).join(" & "), next = [...r.ranking].reverse().flat().map(byId); // Verlierer fängt an
  show(h("div", { class: "scroll" }, h("h1", { class: "ctr", style: { fontSize: "44px", padding: "18px 0 4px" } }, draw ? "Unentschieden" : `${w} ${r.ranking[0].length > 1 ? "gewinnen" : "gewinnt"}!`), h("div", { class: "list" }, rows), ps.length === 2 && vsCard(ps[0], ps[1], g),
    h("button", { class: "btn", onclick: () => start(g, next) }, "Revanche", h("small", null, "gleiche Einsätze, der Letzte fängt an")), h("div", { class: "row" }, h("button", { class: "btn sec", onclick: () => setup(g) }, "Einsatz ändern"), h("button", { class: "btn sec", onclick: home }, "Anderes Spiel"))));
}

// ---------- Spiele am eigenen Handy ----------
const roster = () => people().map(p => ({ id: p.id, name: p.name, emoji: p.emoji, color: p.color }));
function netIntro(g) {
  const ps = people(); let me = sel()[0] || ps[0]; const code = h("input", { class: "field", maxlength: 4, placeholder: "Code", autocapitalize: "characters", autocomplete: "off", style: { textTransform: "uppercase", letterSpacing: "6px" } });
  const who = h("div", { class: "crew" }), upd = () => who.replaceChildren(...ps.map(p => h("button", { style: { opacity: p === me ? 1 : .4 }, onclick: () => { me = p; upd(); } }, av(p, 52), h("span", null, p.name)))); upd();
  const host = local => { unlockAudio(); if (!me) return edit(null, () => netIntro(g)); const c = Array.from({ length: 4 }, () => pick([..."ABCDEFGHJKLMNPRSTUVWXYZ"])).join("");
    mount(app, { gid: g.id, code: c, host: true, local, me, roster: roster(), onExit: home, onResult: (ranks, players) => {
      if (local) return; const acc = id => { const p = players[id]; if (!p || p.bot) return null; return (byId(p.acc) || people().find(q => q.name.toLowerCase() === String(p.name).toLowerCase()) || addPlayer({ name: String(p.name).slice(0, 12), emoji: EMOJIS.includes(p.emoji) ? p.emoji : "😎", color: COLORS.includes(p.color) ? p.color : COLORS[0] })).id; };
      const seen = new Set(), rk = ranks.map(x => x.map(acc).filter(i => i && !seen.has(i) && seen.add(i))).filter(x => x.length); if (seen.size > 1) record(g.id, rk);
    } }); };
  show(bar(g.n, home), h("div", { class: "scroll" }, h("div", { class: "tile wide", style: { background: g.c, color: g.id === "derby" ? "#fff4dc" : "" } }, svg(g), h("p", { style: { fontSize: "16px" } }, g.intro)),
    ps.length > 0 && h("p", { style: { fontWeight: 700 } }, "Wer bist du?"), who,
    online() ? h("button", { class: "btn", onclick: () => host(false) }, "Raum eröffnen", h("small", null, "Freunde kommen per Link oder QR-Code dazu")) : h("div", { class: "how" }, h("p", null, "Das Spiel mit Freunden braucht noch die Datenbank. Der Probelauf geht schon.")),
    h("button", { class: "btn sec", onclick: () => host(true) }, "Probelauf gegen Bots", h("small", null, "geht auch offline, zählt nicht für die Statistik")),
    online() && h("div", { class: "row" }, code, h("button", { class: "btn pap", style: { flex: "none" }, onclick: () => code.value.trim().length === 4 ? joinRace(code.value.trim().toUpperCase()) : code.focus() }, "Beitreten"))));
}
const joinRace = c => mount(app, { code: c, onExit: () => { history.replaceState(null, "", location.pathname); home(); } });

// ---------- Statistik ----------
function board(gid = "") {
  const ps = people().map(p => { const s = stats(p.id), x = gid ? s.games[gid] || { n: 0, w: 0 } : s; return { p, s, n: x.n, w: x.w, r: x.n ? Math.round(x.w / x.n * 100) : 0 }; }).sort((a, b) => b.w - a.w || b.r - a.r || b.p.chips - a.p.chips);
  show(bar("Bestenliste", home), h("div", { class: "scroll" }, h("div", { class: "seg", style: { flexWrap: "nowrap", overflowX: "auto", flex: "none", margin: "0 -16px", padding: "0 16px" } }, [{ id: "", n: "Alle Spiele" }, ...G].map(g => h("button", { class: g.id === gid ? "on" : "", style: { whiteSpace: "nowrap" }, onclick: () => board(g.id) }, g.n))),
    ps.length ? h("div", { class: "list" }, ps.map((x, i) => h("button", { class: "res" + (i === 0 && x.w ? " w" : ""), style: { textAlign: "left" }, onclick: () => profile(x.p) }, h("span", { class: "pos" }, i + 1), av(x.p), h("span", { class: "grow" }, h("b", null, x.p.name), h("div", { class: "sm" }, `${x.n} Spiele, ${x.r} % gewonnen${!gid && x.s.streak > 1 ? `, ${x.s.streak} in Folge` : ""}`)), h("span", { class: "ctr" }, h("b", { class: "disp", style: { fontSize: "24px" } }, x.w), h("div", { class: "sm" }, x.w === 1 ? "Sieg" : "Siege"))))) : h("p", { class: "mut ctr" }, "Leg zuerst Spieler an.")));
}
function profile(p, vs) {
  const s = stats(p.id), fav = Object.entries(s.games).sort((a, b) => b[1].n - a[1].n)[0], best = Object.entries(s.games).filter(x => x[1].n > 2).sort((a, b) => b[1].w / b[1].n - a[1].w / a[1].n)[0], others = people().filter(q => q !== p);
  show(bar(p.name, home, h("button", { class: "ib", "aria-label": "Bearbeiten", onclick: () => edit(p, () => profile(p)) }, "✏️")), h("div", { class: "scroll" },
    h("div", { class: "row" }, av(p, 76), h("div", null, h("div", { class: "disp", style: { fontSize: "36px", color: "#ffc531" } }, fmt(p.chips) + " Chips"), h("div", { class: "mut sm" }, p.broke ? `${p.broke}x pleite gewesen` : "noch nie pleite"))),
    h("div", { class: "kv" }, [[s.w, "Siege"], [s.rate + " %", "Quote"], [s.n, "Spiele"], [s.streak, "Serie jetzt"], [s.best, "längste Serie"], [fav ? game(fav[0])?.n || "–" : "–", "Lieblingsspiel"], [s.fear?.p.name || "–", "Angstgegner"], [s.prey?.p.name || "–", "Lieblingsopfer"], [best ? game(best[0])?.n || "–" : "–", "stärkstes Spiel"]].map(([v, l]) => h("div", null, h("b", { style: { fontSize: String(v).length > 7 ? "17px" : "" } }, v), l))),
    h("h3", { style: { fontSize: "22px" } }, "Eins gegen eins"), others.length ? h("div", { class: "list" }, others.map(q => { const x = h2h(p.id, q.id), n = x.w + x.l + x.d || 1, open = vs === q; return h("div", { class: "pl", style: { display: "block" } }, h("button", { class: "pick", style: { width: "100%" }, onclick: () => profile(p, open ? null : q) }, av(q), h("span", { class: "grow" }, h("span", { class: "row" }, h("span", { class: "nm grow" }, q.name), h("b", { class: "disp", style: { fontSize: "22px" } }, `${x.w} : ${x.l}`)), h("span", { class: "hb", style: { marginTop: "5px" } }, h("i", { style: { width: x.w / n * 100 + "%", background: p.color } }), h("i", { style: { width: x.d / n * 100 + "%", background: "#a9c6ba" } }), h("i", { style: { width: x.l / n * 100 + "%", background: q.color, marginLeft: "auto" } })))),
      open && h("div", { style: { padding: "8px 4px 2px 54px" } }, G.map(g => [g, h2h(p.id, q.id, g.id)]).filter(([, y]) => y.w + y.l + y.d).map(([g, y]) => h("div", { class: "row sm" }, h("span", { class: "grow" }, g.n), h("b", null, `${y.w} : ${y.l}${y.d ? ` (${y.d}x gleich)` : ""}`))), !(x.w + x.l + x.d) && h("span", { class: "sm mut" }, "Noch kein Duell"))); })) : h("p", { class: "mut" }, "Noch keine Gegner."), h("p", { class: "mut sm" }, "Bei mehr als zwei Spielern zählt jeder gegen jeden nach Platzierung.")));
}
function settings() {
  const file = h("input", { type: "file", accept: ".json,application/json", style: { display: "none" }, onchange: async () => { try { const d = JSON.parse(await file.files[0].text()); if (!valid(d)) throw 0; if (confirm(`Backup mit ${d.players.length} Spielern und ${d.matches.length} Spielen laden? Der jetzige Stand wird ersetzt.`)) { replaceDb(d); home(); } } catch { alert("Das ist kein gültiges Backup."); } } });
  show(bar("Einstellungen", home), h("div", { class: "scroll" }, h("button", { class: "btn sec", onclick: () => { db.sound = !db.sound; save(); unlockAudio(); settings(); } }, `Ton: ${db.sound ? "an" : "aus"}`),
    h("div", { class: "how" }, h("p", null, "Konten und Statistik liegen nur auf diesem Handy. Mach ab und zu ein Backup.")),
    h("button", { class: "btn", onclick: async () => { const f = new File([JSON.stringify(db)], `kurze-runde-${new Date().toISOString().slice(0, 10)}.json`, { type: "application/json" }); try { if (navigator.canShare?.({ files: [f] })) return await navigator.share({ files: [f] }); } catch (e) { if (e.name === "AbortError") return; } const a = h("a", { href: URL.createObjectURL(f), download: f.name }); a.click(); } }, "Backup sichern"), file, h("button", { class: "btn sec", onclick: () => file.click() }, "Backup laden"),
    h("button", { class: "btn sec", onclick: () => { if (db.matches.length && confirm("Alle Statistiken und Chips zurücksetzen? Die Spieler bleiben.")) { db.matches = []; db.players.forEach(p => { p.chips = 100; p.broke = 0; }); save(); home(); } } }, "Statistik zurücksetzen"),
    h("div", { class: "how" }, h("b", null, "Als App aufs Handy"), h("p", null, "iPhone: in Safari auf Teilen, dann „Zum Home-Bildschirm“. Android: im Chrome-Menü „App installieren“. Einmal mit Internet öffnen, danach läuft alles außer den Spielen mit mehreren Handys offline."), h("p", null, "Wichtig: erst installieren, dann Spieler anlegen. Die App hat auf dem iPhone einen eigenen Speicher."))));
}

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
const rc = new URLSearchParams(location.search).get("r");
rc && /^[A-Za-z]{4}$/.test(rc) && online() ? joinRace(rc.toUpperCase()) : home();
