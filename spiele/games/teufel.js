import { shuffle, rankBy } from "../core.js";
import { hotseat } from "../tisch.js";
// Nimmt genau einer das Angebot, kassiert er. Greifen mehrere zu, zahlen alle, die gegriffen haben.
const DEALS = [
  { t: "Dem Führenden 40 klauen", b: 40, f: (w, ps, m) => { const z = ps.filter(p => p !== w).sort((a, b) => m.get(b) - m.get(a))[0], x = Math.min(40, m.get(z)); m.set(z, m.get(z) - x); m.set(w, m.get(w) + x); return `klaut ${z.name} ${x}`; }, p: 25 },
  { t: "50 für dich, alle anderen verlieren 15", b: 50, f: (w, ps, m) => { for (const p of ps) m.set(p, p === w ? m.get(p) + 50 : Math.max(0, m.get(p) - 15)); return "kassiert 50, alle anderen zahlen 15"; }, p: 30 },
  { t: "Dein Geld wird verdoppelt (höchstens +80)", b: 60, f: (w, ps, m) => { const x = Math.min(80, m.get(w)); m.set(w, m.get(w) + x); return `verdoppelt: +${x}`; }, p: 35 },
];
export async function script(T) {
  const ps = T.ps, m = new Map(ps.map(p => [p, 50])), cash = v => ({ v, p: Math.round(v * .5 / 5) * 5 }), sp = shuffle(DEALS), deals = [cash(40), sp[0], cash(80), sp[1], cash(150)]; let jack = 0;
  const show = () => T.score(p => ({ v: m.get(p) }));
  for (const [r, d] of deals.entries()) {
    show(); const val = d.v ? d.v + jack : 0, title = d.v ? `${val} Münzen` : d.t + (jack ? ` und ${jack} aus dem Topf` : ""), rule = `Greift nur einer zu, gehört es ihm. Greifen mehrere zu, zahlt jeder von ihnen ${d.p}.`;
    T.scene({ cls: "devil", big: "😈", title, text: rule }); if (T.local) await T.ask(ps[0], { keep: true, text: "Erst verhandeln, dann reihum heimlich entscheiden.", opts: [{ t: "Entscheiden", v: 1 }] });
    const c = await T.all(ps, () => ({ secret: true, quick: true, keep: !T.local, title: T.local ? title : "", text: T.local ? `Bei mehreren: −${d.p}` : r === deals.length - 1 ? "Letztes Angebot! Erst verhandeln, dann heimlich tippen." : `Angebot ${r + 1} von ${deals.length}. Erst verhandeln, dann heimlich tippen.`, auto: false, bot: () => Math.random() < .4, opts: [{ t: "Nehmen", v: true, cls: "pap" }, { t: "Lassen", v: false, cls: "pap" }] })), take = ps.filter(p => c[p.id]);
    await T.say({ cls: "devil", big: "😈", title: "Und zugegriffen haben …", sfx: "tap" }, 2000);
    let txt, s = "bad"; if (take.length === 1) { const w = take[0]; if (d.v) { m.set(w, m.get(w) + val); txt = `Nur ${w.name}! +${val}`; } else { txt = `Nur ${w.name}: ${d.f(w, ps, m)}`; if (jack) { m.set(w, m.get(w) + jack); txt += `, plus ${jack} aus dem Topf`; } } jack = 0; s = "fanfare"; }
    else if (!take.length) { const x = Math.round((d.v || d.b) / 2); jack += x; txt = `Keiner! ${x} wandern in den Topf fürs nächste Angebot.`; }
    else { for (const p of take) m.set(p, Math.max(0, m.get(p) - d.p)); txt = `Gierig! Jeder zahlt ${d.p}.`; s = "boom"; }
    show(); await T.say({ cls: "devil", av: take.length ? take.map(p => p.id) : null, title: txt, sfx: s }, 3800);
  }
  return { ranking: rankBy(ps, p => m.get(p)), detail: Object.fromEntries(ps.map(p => [p.id, m.get(p) + " Münzen"])) };
}
export const play = hotseat(script, {});
