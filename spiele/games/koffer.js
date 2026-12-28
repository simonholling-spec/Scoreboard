import { shuffle, rankBy } from "../core.js";
import { hotseat } from "../tisch.js";
// Einer kennt den Inhalt und dreht den Koffer jemandem an. Nimmt der ihn, gehört ihm der Inhalt, sonst behält ihn der Anbieter.
const BAG = [20, 40, 60, 80, -20, -40, -60, -80], txt = v => (v > 0 ? "+" : "−") + Math.abs(v);
export async function script(T) {
  const ps = T.ps, n = ps.length, R = n === 2 ? 6 : n === 3 ? 6 : n === 4 ? 8 : n, m = new Map(ps.map(p => [p, 100])); let bag = [];
  const show = on => T.score(p => ({ v: m.get(p), on: p === on }));
  for (let r = 0; r < R; r++) {
    if (!bag.length) bag = shuffle(BAG); const last = r === R - 1, v = bag.pop() * (last ? 2 : 1), d = ps[r % n], o = ps.filter(p => p !== d); show(d);
    if (last) await T.say({ big: "koffer", title: "Letzter Koffer: doppelt!", sfx: "good" }, 1600);
    T.scene({ big: "koffer", title: `${d.name} schaut in den Koffer`, text: `Koffer ${r + 1} von ${R}` });
    const say = await T.ask(d, { secret: true, big: v > 0 ? "geld" : "boeller", title: `${txt(v)} Münzen`, text: "Das ist drin. Was erzählst du den anderen? Lügen ist erlaubt.", opts: [{ t: "„Da ist Geld drin“", v: "Geld" }, { t: "„Da ist ein Böller drin“", v: "ein Böller", cls: "red" }] });
    const b = o.length === 1 ? o[0] : await T.ask(d, { title: "Wem bietest du ihn an?", opts: o.map(p => ({ t: p.name, who: p.id, s: `hat ${m.get(p)} Münzen`, v: p, cls: "pap" })) }); show(b);
    T.scene({ big: "koffer", title: `${d.name} sagt: Da ist ${say} drin`, text: `${b.name} muss sich entscheiden.` });
    const take = await T.ask(b, { keep: true, title: "Nimmst du den Koffer?", text: `Lehnst du ab, behält ihn ${d.name}.`, opts: [{ t: "Nehmen", v: true }, { t: "Ablehnen", v: false, cls: "red" }] }), w = take ? b : d;
    T.scene({ big: "koffer", title: take ? `${b.name} nimmt den Koffer` : `${b.name} lehnt ab`, text: `${w.name} öffnet …`, sfx: "tap" }); await T.wait(1900);
    m.set(w, Math.max(0, m.get(w) + v)); show(w); const lie = (say === "Geld") !== v > 0;
    await T.say({ big: v > 0 ? "geld" : "boeller", title: `${txt(v)} für ${w.name}`, text: lie ? `${d.name} hat gelogen!` : `${d.name} hat die Wahrheit gesagt.`, sfx: v > 0 ? "fanfare" : "boom" }, 3000);
  }
  return { ranking: rankBy(ps, p => m.get(p)), detail: Object.fromEntries(ps.map(p => [p.id, m.get(p) + " Münzen"])) };
}
export const play = hotseat(script, {});
