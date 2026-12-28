import { h, sfx, pick, rankBy } from "../core.js";
import { hotseat } from "../tisch.js";
const Z = [{ n: "Sicher", e: "stern", p: .8, x: 1.5, c: "#5fdca4" }, { n: "Riskant", e: "wuerfel", p: .5, x: 2.6, c: "#ffc531" }, { n: "Irre", e: "boeller", p: .2, x: 8, c: "#ff5d3b" }], fx = x => "×" + String(x).replace(".", ","), D = 2600;
export const widgets = { bet: (q, done) => { // Einsatz wählen, dann Art der Zockerei
  let part = .5; const amt = h("div", { class: "disp", style: { fontSize: "44px", color: "#ffc531" } }), seg = h("div", { class: "seg", style: { justifyContent: "center" } }), upd = () => { amt.textContent = q.offen ? { .25: "Ein Viertel", .5: "Die Hälfte", 1: "Alles!" }[part] : `Einsatz ${Math.max(1, Math.floor(q.cash * part))}`; seg.replaceChildren(...[[.25, "Viertel"], [.5, "Hälfte"], [1, "Alles"]].map(([v, n]) => h("button", { class: v === part ? "on" : "", onclick: () => { part = v; sfx.tap(); upd(); } }, n))); }; upd();
  return h("div", { class: "col" }, q.offen ? h("p", null, "Dein Kontostand bleibt geheim. Setz einen Teil davon.") : h("p", null, `Du hast ${q.cash}, geliehen: ${q.loan}`), amt, seg, Z.map((z, i) => h("button", { class: "btn", style: { background: z.c, boxShadow: "inset 0 0 0 3px " + z.c + ",inset 0 0 0 5px rgba(255,255,255,.9)" }, onclick: () => done({ i, part }) }, `${z.n}: ${fx(z.x)}`, h("small", null, `klappt in ${z.p * 10} von 10 Fällen`))), h("button", { class: "btn sec", onclick: () => done({ i: -1, part }) }, "Aussetzen"));
} };
export const boards = { meter: b => { // Zeiger pendelt und bleibt im Glücks- oder Pechbereich stehen
  const nd = h("div", { class: "needle" }), z = Z[b.i], el = h("div", { class: "meter", style: { background: `linear-gradient(90deg,${z.c} ${z.p * 100}%,#081638 0)` } }, nd), t0 = performance.now(); let lq = -1;
  const go = () => { const k = Math.min(1, (performance.now() - t0) / D), e = 1 - (1 - k) ** 3, y = (e * (6 + b.stop)) % 2, x = k === 1 ? b.stop : y < 1 ? y : 2 - y; nd.style.left = x * 100 + "%"; const q = Math.floor(e * 26); if (q !== lq) { lq = q; sfx.tick(500 + q * 20); } if (k < 1 && (el.isConnected || k < .05)) requestAnimationFrame(go); }; b.still ? nd.style.left = b.stop * 100 + "%" : go(); return el;
} };
export async function script(T) {
  const ps = T.ps, R = 3, m = new Map(), loan = new Map(), hist = new Map(ps.map(p => [p, ""])), show = on => T.score(p => ({ v: hist.get(p) || "?", on: p === on })); show();
  T.scene({ big: "hai", title: "Der Kredithai", text: "Jeder leiht sich heimlich Geld. Am Ende zahlst du das Doppelte zurück. Wer am meisten geliehen hat, zahlt das Dreifache." }); await T.wait(T.local ? 4500 : 3500);
  const L = await T.all(ps, () => ({ secret: true, quick: true, title: "Wie viel leihst du?", text: "Du startest mit 50 eigenen Münzen.", auto: 100, opts: [[0, "Nichts", "mutig oder feige?"], [50, "50", "zurück: 100, als König 150"], [100, "100", "zurück: 200, als König 300"], [200, "200", "zurück: 400, als König 600"], [400, "400", "zurück: 800, als König 1200"]].map(([v, t, s]) => ({ v, t, s, cls: v === 400 ? "red" : v ? "" : "sec" })) })); for (const p of ps) { loan.set(p, L[p.id]); m.set(p, 50 + L[p.id]); }
  for (let r = 1; r <= R; r++) {
    show(); await T.say({ big: "zocken", title: r === R ? "Letzte Runde!" : `Runde ${r} von ${R}`, text: T.local ? "Reihum zocken, alle schauen zu." : "Alle setzen gleichzeitig und heimlich." }, 1500); const on = ps.filter(p => m.get(p) >= 1);
    const frage = p => ({ secret: true, quick: true, w: "bet", cash: m.get(p), loan: loan.get(p), auto: { i: 0, part: .25 }, bot: () => ({ i: pick([0, 0, 1, 1, 2]), part: pick([.25, .5, 1]) }) }), B = T.local ? {} : await T.all(on, frage);
    for (const p of on) {
      if (T.local) { show(p); T.scene(null); } const b = (T.local ? await T.ask(p, { ...frage(p), secret: false, offen: true }) : B[p.id]) || {}, z = Z[b.i]; show(p); if (!z) { hist.set(p, hist.get(p) + "0"); show(p); await T.say({ big: "schlaf", title: `${p.name} setzt aus` }, 1100); continue; }
      const cash = m.get(p), a = Math.max(1, Math.floor(cash * ([.25, .5, 1].includes(b.part) ? b.part : .5))), win = Math.random() < z.p, stop = win ? Math.random() * z.p : z.p + Math.random() * (1 - z.p), t = `${p.name} spielt ${z.n.toLowerCase()}`;
      T.scene({ big: z.e, title: t, board: { t: "meter", i: b.i, stop } }); await T.wait(D + 150); m.set(p, cash - a + (win ? Math.floor(a * z.x) : 0)); hist.set(p, hist.get(p) + (win ? "+" : "−")); show(p); await T.say({ big: win ? "geld" : "kreuz", title: `${p.name}: ${win ? fx(z.x) + "!" : "Weg!"}`, board: { t: "meter", i: b.i, stop, still: true }, sfx: win ? (z.x > 5 ? "fanfare" : "good") : "bad" }, 1500);
    }
  }
  const mx = Math.max(...loan.values()), king = p => loan.get(p) === mx && mx > 0, end = new Map(ps.map(p => [p, m.get(p) - loan.get(p) * (king(p) ? 3 : 2)])), rows = []; T.scene({ big: "hai", title: "Der Hai kassiert" });
  for (const p of [...ps].sort((a, b) => loan.get(a) - loan.get(b))) { await T.wait(1300); rows.push({ id: p.id, v: String(end.get(p)).replace("-", "−"), t: `${king(p) ? "Schuldenkönig! " : ""}${m.get(p)} verdient, ${loan.get(p)} geliehen, ${loan.get(p) * (king(p) ? 3 : 2)} zurück` }); T.scene({ title: "Der Hai kassiert", rows, sfx: king(p) ? "boom" : "coin" }); } await T.wait(4500);
  return { ranking: rankBy(ps, p => end.get(p)), detail: Object.fromEntries(ps.map(p => [p.id, `${end.get(p)} nach Schulden`.replace("-", "−")])) };
}
export const play = hotseat(script, { widgets, boards });
