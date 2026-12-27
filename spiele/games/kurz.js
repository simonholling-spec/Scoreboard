import { h, ri, pick, rankBy } from "../core.js";
import { hotseat } from "../tisch.js";
const N = 8;
export const boards = { sw: (b, { cells, tap }) => { const used = Object.values(b.used || {}); return h("div", { class: "sws" }, Array.from({ length: N }, (_, k) => h("button", { class: "swt" + (used.includes(k) ? " dn" : "") + (k === b.boom ? " boom" : "") + (cells?.has(k) ? " go" : ""), onclick: () => cells?.has(k) && tap(k) }, h("i"), k === b.boom ? "💥" : used.includes(k) ? "✓" : k + 1))); } };
export async function script(T) {
  const ps = T.ps, BOARDS = 3, m = new Map(ps.map(p => [p, 60])), run = new Map(), peek = new Map(ps.map(p => [p, true])); let first = 0;
  const show = on => T.score(p => ({ v: m.get(p) + (run.get(p) ? ` +${run.get(p)}` : ""), on: p === on })), pay = (p, x) => m.set(p, Math.max(0, m.get(p) + x));
  for (let b = 1; b <= BOARDS; b++) {
    const bomb = ri(0, N - 1), used = [], X = b === BOARDS ? 2 : 1; ps.forEach(p => run.set(p, 0)); let i = first, over = false;
    const free = () => Array.from({ length: N }, (_, k) => k).filter(k => !used.includes(k)), sc = (title, text, x) => T.scene({ title, text, board: { t: "sw", used: [...used] }, ...x }), odds = () => free().length === 1 ? "Der letzte Schalter knallt. Sicher." : `Risiko: 1 zu ${free().length}`;
    if (X === 2) { show(); await T.say({ big: "⚡", title: "Letzte Tafel: alles doppelt!", sfx: "good" }, 1500); }
    while (!over) {
      const p = ps[i % ps.length]; let who = p, forced = false; show(p); const mine = run.get(p) ? run.get(p) * 2 : 10 * X; sc(`${p.name} ist dran`, odds());
      for (;;) {
        const c = await T.ask(p, { auto: "self", opts: [{ t: "Ich drücke selbst", s: `überlebst du, hast du ${mine} auf der Kante`, v: "self" }, { t: "Jemanden zwingen", s: `knallt's, bekommst du ${30 * X}. Sonst zahlst du ${15 * X}`, v: "force", cls: "red" }, peek.get(p) && free().length > 1 && { t: "Durchmessen", s: "einmal pro Spiel: einen Schalter heimlich prüfen", v: "peek", cls: "sec" }].filter(Boolean) });
        if (c === "peek") { peek.set(p, false); sc(`${p.name} misst heimlich`, "Welcher Schalter?"); const k = await T.ask(p, { cells: free() }); await T.ask(p, { secret: T.local, big: k === bomb ? "💥" : "✅", title: `Schalter ${k + 1} ${k === bomb ? "knallt!" : "ist sicher"}`, text: "Erzähl den anderen, was du willst.", opts: [{ t: "Verdecken", v: 1 }] }); sc(`${p.name} hat gemessen`, odds()); continue; }
        if (c === "force") { const o = ps.filter(q => q !== p); who = o.length === 1 ? o[0] : await T.ask(p, { title: "Wen zwingst du?", opts: o.map(q => ({ t: `${q.emoji} ${q.name}`, v: q, cls: "pap" })) }); forced = true; } break;
      }
      show(who); sc(`${who.name}, drück einen Schalter!`, forced ? `${p.name} zwingt dich.` : odds()); const k = await T.ask(who, { cells: free() }); sc("Bzzz …", ""); await T.wait(1000); used.push(k);
      if (k === bomb) { over = true; const lost = run.get(who); run.set(who, 0); pay(who, -30 * X); if (forced) pay(p, 30 * X); show(who); await T.say({ title: `${who.name} kriegt eine gewischt! −${30 * X}`, text: lost ? `${lost} von der Kante futsch.` : "", board: { t: "sw", used, boom: k }, cls: "shock", sfx: "boom" }, 2800); first = ps.indexOf(who); }
      else { if (forced) { const z = Math.min(m.get(p), 15 * X); pay(p, -z); pay(who, z); } else run.set(p, mine); show(who); sc(forced ? `Nichts! ${p.name} zahlt ${who.name} ${15 * X}` : `Glück gehabt! ${mine} auf der Kante`, "", { sfx: "good" }); await T.wait(1500); i++; }
    }
    ps.forEach(p => { pay(p, run.get(p)); run.set(p, 0); }); show(); await T.wait(300);
  }
  return { ranking: rankBy(ps, p => m.get(p)), detail: Object.fromEntries(ps.map(p => [p.id, m.get(p) + " Münzen"])) };
}
export const play = hotseat(script, { boards });
