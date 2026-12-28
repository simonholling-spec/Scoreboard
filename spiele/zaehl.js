// Am echten Tisch: Gespielt wird mit richtigen Karten, die App zählt nur und verschiebt die Chips.
// Der laufende Tisch liegt in db.echt und übersteht das Schließen der App.
import { h, db, save, people, byId, umbuchen, zuruecknehmen, stakePicker, sfx, unlockAudio, fmt } from "./core.js";
import { av, bild, chips } from "./bild.js";
import { onCrew } from "./crew.js";
import { kachel, kurz } from "./blatt.js";
export const KURS = 10; // Chips pro Euro
export const ECHT = [
  { id: "uno", n: "Uno", t: "Chips pro Karte", s: "echt", min: 2, kurz: ["Spielt eine Runde mit euren echten Karten.", "Tippt an, wer gewonnen hat und wie viele Karten die anderen noch halten.", "Jeder zahlt seine Karten an den Gewinner. Doppelte und vierfache Runden stellt ihr am Tisch ein."] },
  { id: "bj", n: "Black Jack", t: "Einer ist die Bank", s: "echt", min: 2, kurz: ["Legt einmal fest, wer die Bank ist und wer wie viel setzt. Das bleibt so, bis ihr es ändert.", "Spielt mit euren echten Karten.", "Tippt nach der Runde an, wie viel jeder gewinnt oder verliert: +1, +1,5, −2 und so weiter."] }];
const euro = c => (c / KURS).toLocaleString("de-DE", { style: "currency", currency: "EUR" }), sg = n => (n > 0 ? "+" : n < 0 ? "−" : "±") + fmt(Math.abs(n)), hat = id => byId(id)?.chips || 0;
const HALTBAR = 12 * 3600000;
export const offen = () => { const t = db.echt; return t && Date.now() - t.t < HALTBAR && ECHT.some(g => g.id === t.g) && t.ids.length > 1 && t.ids.every(byId) ? t : null; };

// ---------- Rechnen ----------
// Niemand rutscht ins Minus: Wer zu wenig hat, zahlt, was da ist. knapp nennt die Fehlbeträge.
export function rechneUno(t, stand = hat) {
  const d = {}, knapp = []; let sum = 0;
  for (const id of t.ids) if (id !== t.sieger) { const soll = (t.karten[id] || 0) * t.preis * t.f, ist = Math.min(soll, stand(id)); if (ist < soll) knapp.push({ id, soll, ist }); if (ist) d[id] = -ist; sum += ist; }
  if (sum) d[t.sieger] = sum; return { d, knapp };
}
// erg ist der Faktor auf den Einsatz: −1 verloren, 0 gleich, 1,5 Black Jack, ±2 verdoppelt, bis ±4 geteilt und verdoppelt
export const gewinn = (t, id) => { const x = (t.bets[id] || 0) * (t.erg[id] || 0); return x > 0 ? Math.floor(x) : x; };
export function rechneBj(t, stand = hat) {
  const d = {}, knapp = []; let kasse = stand(t.bank), ein = 0, aus = 0; const los = t.ids.filter(id => id !== t.bank && t.bets[id]);
  for (const id of los) { const x = gewinn(t, id); if (x < 0) { const ist = Math.min(-x, stand(id)); if (ist < -x) knapp.push({ id, soll: -x, ist }); if (ist) d[id] = -ist; ein += ist; } else aus += x; }
  kasse += ein; const q = aus > kasse ? kasse / aus : 1; let raus = 0; // reicht die Bank nicht, bekommen alle Gewinner anteilig
  for (const id of los) { const x = gewinn(t, id); if (x > 0) { const y = Math.floor(x * q); if (y) d[id] = y; raus += y; } }
  if (q < 1) knapp.push({ id: t.bank, soll: aus, ist: raus }); if (ein - raus) d[t.bank] = ein - raus; return { d, knapp };
}

// ---------- Oberfläche ----------
let W, root = null, neu = null; // W: was main.js mitgibt (show, bar, home, bank, freigabe)
export const init = w => { W = w; };
onCrew(() => { if (root?.isConnected && !document.querySelector(".ov,.blatt")) neu?.(); });
export function saal() {
  const t = offen(), g = t && ECHT.find(x => x.id === t.g);
  return h("section", { class: "saal s-echt" }, h("h2", null, "Am echten Tisch"), t && h("button", { class: "banner", style: { width: "100%", marginBottom: "8px" }, onclick: () => tisch() }, h("span", { class: "grow" }, h("b", null, g.n), t.ids.map(i => byId(i).name).join(", ")), h("b", null, "Weiter")),
    h("div", { class: "wand" }, ECHT.map(g => kachel(g, "button", { onclick: () => { unlockAudio(); sfx.tap(); if (t?.g === g.id) return tisch(); if (t && !confirm(`Euer Tisch „${ECHT.find(x => x.id === t.g).n}“ läuft noch. Beenden und neu anfangen? Gebuchte Runden bleiben.`)) return; if (t) { db.echt = null; save(); } start(g); } }))));
}
const wahl = (label, opts, cur, set) => h("div", { class: "wahl", role: "group", "aria-label": label }, opts.map(([v, t]) => h("button", { class: v === cur ? "on" : "", "aria-pressed": String(v === cur), onclick: () => { sfx.tap(); set(v); } }, t)));
const zahl = { preis: 5 };
function start(g) {
  const an = new Set(db.sel.filter(i => hat(i) > 0 && !byId(i).gone)); let bank = null; const box = h("div", { class: "list" }), opt = h("div", { class: "col", style: { alignItems: "stretch" } }), go = h("button", { class: "btn", style: { width: "100%" }, onclick: () => {
    const ids = people().filter(p => an.has(p.id)).map(p => p.id);
    W.freigabe(ids.map(byId), { titel: "Mit PIN dazusetzen", text: () => "spielt mit", knopf: "Dazusetzen", back: () => start(g), done: () => {
      db.echt = { g: g.id, t: Date.now(), ids, log: [], ...(g.id === "uno" ? { preis: zahl.preis, f: 1, sieger: null, karten: {} } : { bank, bets: {}, erg: {} }) }; save(); sfx.good(); tisch(); } });
  } });
  const upd = () => {
    if (!an.has(bank)) bank = [...an][0] || null;
    box.replaceChildren(...people().map(p => { const on = an.has(p.id); return h("div", { class: "pl" + (on ? "" : " off") }, h("button", { class: "pick", "aria-pressed": String(on), disabled: !p.chips, onclick: () => { on ? an.delete(p.id) : an.add(p.id); sfx.tap(); upd(); } }, av(p), h("span", { class: "grow" }, h("div", { class: "nm" }, p.name), h("div", { class: "sm mut" }, !p.chips ? "keine Chips, erst aufladen" : on ? `${fmt(p.chips)} Chips` : "spielt nicht mit"))),
      on && g.id === "bj" && h("button", { class: "bk" + (bank === p.id ? " on" : ""), "aria-pressed": String(bank === p.id), onclick: () => { bank = p.id; sfx.tap(); upd(); } }, "Bank")); }));
    const st = n => { zahl.preis = Math.max(1, Math.min(100, zahl.preis + n)); sfx.tap(); upd(); };
    opt.replaceChildren(...(g.id === "uno" ? [h("h3", null, "Preis pro Karte"), h("div", { class: "preis" }, h("button", { "aria-label": "weniger", onclick: () => st(-1) }, "−"), h("div", { class: "ctr grow" }, h("b", null, `${fmt(zahl.preis)} Chips`), h("small", null, euro(zahl.preis))), h("button", { "aria-label": "mehr", onclick: () => st(1) }, "+"))] : []));
    go.disabled = an.size < g.min; go.textContent = go.disabled ? "Mindestens 2 Spieler wählen" : "An den Tisch";
  }; upd();
  W.show(W.bar("", W.home), h("div", { class: "scroll" }, h("div", { class: "titel saal s-echt" }, bild(g.id === "uno" ? "karten" : "pik"), h("h1", null, g.n), h("p", null, "Mit echten Karten,"), h("p", null, "die App zählt nur.")), kurz(g), h("h3", { style: { fontSize: "24px" } }, g.id === "bj" ? "Wer spielt, wer ist die Bank?" : "Wer spielt mit?"), box, people().some(p => !p.chips) && h("button", { class: "link", onclick: () => W.bank(() => start(g)) }, "Keine Chips? Ab zur Bank"), opt), h("div", { class: "fuss" }, go));
}

export function tisch() {
  const t = offen(); if (!t) return W.home(); const g = ECHT.find(x => x.id === t.g), uno = t.g === "uno"; if (!uno && (t.ph || t.dop)) { t.erg = {}; delete t.ph; delete t.dop; delete t.bj; save(); } // Tisch aus der ersten Fassung
  const fuss = h("div", { class: "fuss" }); root = h("div", { class: "scroll" });
  const setz = f => () => { f(); save(); sfx.tap(); upd(); }, m = id => db.matches.find(x => x.id === id), stand = id => t.log.reduce((s, i) => s + (m(i)?.d?.[id] || 0), 0);
  const buche = r => {
    if (r.knapp.length && !confirm(`${r.knapp.map(k => `${byId(k.id).name} kann ${k.id === t.bank ? "als Bank " : ""}nur ${fmt(k.ist)} statt ${fmt(k.soll)} Chips zahlen.`).join("\n")}\n\nTrotzdem buchen? Sonst erst bei der Bank Chips aufladen.`)) return;
    if (Object.keys(r.d).length) t.log.push(umbuchen(t.g, uno ? [[t.sieger], t.ids.filter(i => i !== t.sieger)] : [["-"]], r.d).id); // Black Jack zählt nicht für die Siege, nur für die Chips
    if (uno) { t.sieger = null; t.karten = {}; t.f = 1; } else { t.erg = {}; mehr = null; } t.t = Date.now(); save(); sfx.coin(); root.scrollTop = 0; upd();
  };
  const letzte = () => { const x = m(t.log.at(-1)); return x && h("div", { class: "pl letzte" }, h("span", { class: "grow sm" }, h("b", null, "Letzte Runde"), h("div", null, Object.entries(x.d || {}).sort((a, b) => b[1] - a[1]).map(([i, d]) => `${byId(i)?.name} ${sg(d)}`).join(", "))), h("button", { class: "link", onclick: () => { if (!confirm("Die letzte Runde zurücknehmen? Das steht danach auch so in der Bank.")) return; if (!zuruecknehmen(x.id)) return alert("Geht nicht: So viele Chips hat der Gewinner nicht mehr."); t.log.pop(); save(); upd(); } }, "Zurücknehmen")); };
  const abend = () => !!t.log.length && [h("h3", null, "Stand an diesem Tisch"), h("div", { class: "list" }, [...t.ids].sort((a, b) => stand(b) - stand(a)).map(i => h("div", { class: "pl" }, av(byId(i), 38), h("b", { class: "grow" }, byId(i).name), h("span", { class: "sm mut" }, `${fmt(hat(i))} Chips`), h("b", { class: "disp " + (stand(i) < 0 ? "minus" : "plus"), style: { fontSize: "24px", minWidth: "58px", textAlign: "right" } }, sg(stand(i))))))];
  const ende = () => [h("div", { class: "row wrap", style: { justifyContent: "center", gap: "4px 18px" } }, h("button", { class: "link", onclick: () => W.bank(tisch) }, "Chips aufladen"), h("button", { class: "link", onclick: () => { if (confirm("Tisch beenden? Alle gebuchten Runden bleiben.")) { db.echt = null; save(); W.home(); } } }, "Tisch beenden"))];
  const leute = (ids, on, tap) => h("div", { class: "frei" }, ids.map(i => h("button", { class: i === on ? "on" : "", "aria-pressed": String(i === on), "aria-label": byId(i).name, onclick: tap(i) }, av(byId(i), 48), h("span", null, byId(i).name))));
  const minus = (r, id) => { const k = r.knapp.find(x => x.id === id); return k ? h("div", { class: "sm minus" }, `hat nur ${fmt(k.ist)} von ${fmt(k.soll)}`) : null; };
  const seiteUno = () => {
    const rest = t.ids.filter(i => i !== t.sieger), da = t.sieger && rest.every(i => t.karten[i] > 0), r = rechneUno(t), pot = r.d[t.sieger] || 0;
    root.replaceChildren(...[h("div", { class: "row" }, h("h3", { class: "grow" }, "Diese Runde zählt"), h("span", { class: "sm mut" }, `${fmt(t.preis * t.f)} Chips pro Karte`)), wahl("Diese Runde zählt", [[1, "Einfach"], [2, "Doppelt"], [4, "Vierfach"]], t.f, v => setz(() => { t.f = v; })()),
      h("h3", null, "Wer hat gewonnen?"), leute(t.ids, t.sieger, i => setz(() => { t.sieger = i; delete t.karten[i]; })),
      t.sieger && [h("h3", null, "Wie viele Karten noch?"), h("div", { class: "list" }, rest.map(i => { const n = t.karten[i] || 0, B = (x, l) => h("button", { "aria-label": `${byId(i).name} ${l}`, onclick: setz(() => { t.karten[i] = Math.max(0, Math.min(108, n + x)); }) }, l);
        return h("div", { class: "pl zeile" }, av(byId(i), 40), h("span", { class: "grow" }, h("div", { class: "nm" }, byId(i).name), minus(r, i) || h("div", { class: "sm mut" }, n ? `zahlt ${fmt(n * t.preis * t.f)}` : "noch offen")), B(-1, "−1"), h("b", { class: "n" }, n || "–"), B(1, "+1"), B(5, "+5")); }))],
      letzte(), abend(), ende()].flat(3).filter(Boolean));
    fuss.replaceChildren(h("button", { class: "btn", style: { width: "100%" }, disabled: !da, onclick: () => buche(rechneUno(t)) }, !t.sieger ? "Gewinner antippen" : !da ? "Karten eintragen" : [`${byId(t.sieger).name} kassiert ${fmt(pot)}`, h("small", null, `${euro(pot)}, jetzt buchen`)]));
  };
  let mehr = null; // wessen seltene Faktoren gerade offen sind
  const F = f => (f > 0 ? "+" : f < 0 ? "−" : "") + String(Math.abs(f)).replace(".", ","), WAS = { "-4": "geteilt, beide verdoppelt, verloren", "-3": "geteilt, verloren", "-2": "doppelt verloren", "-1": "verloren", 0: "gleich", 1: "gewonnen", 1.5: "Black Jack", 2: "doppelt gewonnen", 2.5: "geteilt mit Black Jack", 3: "geteilt, gewonnen", 4: "geteilt, beide verdoppelt, gewonnen" };
  const seiteBj = () => {
    const sp = t.ids.filter(i => i !== t.bank), bank = byId(t.bank); for (const i of sp) t.bets[i] = Math.min(t.bets[i] ?? 10, hat(i));
    const mit = sp.filter(i => t.bets[i]), r = rechneBj(t), offene = mit.filter(i => t.erg[i] == null), da = mit.length && !offene.length, alle = f => setz(() => { for (const i of offene) t.erg[i] = f; }), bd = r.d[t.bank] || 0;
    const faktoren = (i, fs) => h("div", { class: "wahl", role: "group", "aria-label": `Ergebnis ${byId(i).name}` }, fs.map(f => f === "mehr" ? h("button", { "aria-label": `Mehr für ${byId(i).name}`, "aria-expanded": String(mehr === i), onclick: () => { mehr = mehr === i ? null : i; sfx.tap(); upd(); } }, "…") : h("button", { class: (f === t.erg[i] ? "on " : "") + (f < 0 ? "mi" : f > 0 ? "pl2" : ""), "aria-pressed": String(f === t.erg[i]), "aria-label": `${F(f)}, ${WAS[f]}`, onclick: setz(() => { t.erg[i] = f; }) }, F(f))));
    root.replaceChildren(...[h("div", { class: "pl bankzeile" }, av(bank, 44), h("span", { class: "grow" }, h("div", { class: "nm" }, `${bank.name} ist die Bank`), minus(r, t.bank) || h("div", { class: "sm" }, `${fmt(bank.chips)} Chips`))),
      h("div", { class: "row" }, h("h3", { class: "grow" }, "Was gewinnt jeder?"), h("span", { class: "sm mut" }, "mal Einsatz")),
      h("div", { class: "list" }, sp.map(i => { const b = t.bets[i], e = t.erg[i], x = gewinn(t, i), selten = [-4, -3, 2.5, 3, 4]; return h("div", { class: "pl hand" + (b ? "" : " off") }, h("div", { class: "row" }, av(byId(i), 40), h("span", { class: "grow" }, h("div", { class: "nm" }, byId(i).name), b ? minus(r, i) || h("div", { class: "sm mut" }, e == null ? `${fmt(hat(i))} Chips` : WAS[e]) : h("div", { class: "sm mut" }, hat(i) ? "setzt aus" : "keine Chips mehr")), b > 0 && e != null && h("b", { class: "disp " + (x < 0 ? "minus" : "plus"), style: { fontSize: "26px" } }, sg(x)),
        h("button", { class: "stake", "aria-label": `Einsatz ${byId(i).name}`, disabled: !hat(i), onclick: () => stakePicker(document.getElementById("app"), { title: `Einsatz ${byId(i).name}`, max: hat(i), now: b, note: "Bleibt für alle Runden stehen, bis du ihn änderst. 0 heißt aussetzen.", done: v => { t.bets[i] = v; if (!v) delete t.erg[i]; save(); upd(); } }) }, chips(b))),
        b > 0 && faktoren(i, [-2, -1, 0, 1, 1.5, 2, "mehr"]), b > 0 && (mehr === i || selten.includes(e)) && faktoren(i, selten)); })),
      offene.length > 1 && h("div", { class: "row" }, h("button", { class: "btn sec klein", onclick: alle(-1) }, "Rest verliert"), h("button", { class: "btn sec klein", onclick: alle(1) }, "Rest gewinnt")),
      h("p", { class: "mut sm" }, "+1,5 ist Black Jack, ±2 verdoppelt. Beim Teilen zählt ihr beide Hände zusammen: eine gewonnen, eine verloren ist 0. Größere Werte unter „…“."),
      letzte(), h("h3", null, "Bank wechseln"), leute(t.ids, t.bank, i => setz(() => { if (i !== t.bank) { t.bank = i; t.erg = {}; } })), abend(), ende()].flat(3).filter(Boolean));
    fuss.replaceChildren(h("button", { class: "btn", style: { width: "100%" }, disabled: !da, onclick: () => buche(rechneBj(t)) }, da ? [bd > 0 ? `Bank kassiert ${fmt(bd)}` : bd < 0 ? `Bank zahlt ${fmt(-bd)}` : "Bank bleibt bei null", h("small", null, `${euro(Math.abs(bd))}, jetzt buchen`)] : !mit.length ? "Keiner hat gesetzt" : `Noch offen: ${offene.length > 2 ? offene.length + " Spieler" : offene.map(i => byId(i).name).join(", ")}`));
  };
  const upd = () => { if (!offen()) return W.home(); uno ? seiteUno() : seiteBj(); }; neu = upd;
  W.show(W.bar(g.n, W.home), root, fuss); upd();
}
