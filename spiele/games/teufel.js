import { h, sfx, shuffle, rankBy } from "../core.js";
import { plaetze } from "../platz.js";
import { bild } from "../bild.js";
// Nimmt genau einer das Angebot, kassiert er. Greifen mehrere zu, zahlen alle, die gegriffen haben.
const DEALS = [
  { t: "Dem Führenden 40 klauen", b: 40, f: (w, ps, m) => { const z = ps.filter(p => p !== w).sort((a, b) => m.get(b) - m.get(a))[0], x = Math.min(40, m.get(z)); m.set(z, m.get(z) - x); m.set(w, m.get(w) + x); return `klaut ${z.name} ${x}`; }, p: 25 },
  { t: "50 für dich, alle anderen verlieren 15", b: 50, f: (w, ps, m) => { for (const p of ps) m.set(p, p === w ? m.get(p) + 50 : Math.max(0, m.get(p) - 15)); return "kassiert 50, alle anderen zahlen 15"; }, p: 30 },
  { t: "Dein Geld wird verdoppelt (höchstens +80)", b: 60, f: (w, ps, m) => { const x = Math.min(80, m.get(w)); m.set(w, m.get(w) + x); return `verdoppelt: +${x}`; }, p: 35 },
];
const cash = v => ({ v, p: Math.round(v * .5 / 5) * 5 }), runde = () => { const sp = shuffle(DEALS); return [cash(40), sp[0], cash(80), sp[1], cash(150)]; };
export async function script(T) {
  const ps = T.ps, m = new Map(ps.map(p => [p, 50])), deals = runde(); let jack = 0;
  const show = () => T.score(p => ({ v: m.get(p) }));
  for (const [r, d] of deals.entries()) {
    show(); const val = d.v ? d.v + jack : 0, title = d.v ? `${val} Münzen` : d.t + (jack ? ` und ${jack} aus dem Topf` : ""), rule = `Greift nur einer zu, gehört es ihm. Greifen mehrere zu, zahlt jeder von ihnen ${d.p}.`;
    T.scene({ cls: "devil", big: "teufel", title, text: rule }); if (T.local) await T.ask(ps[0], { keep: true, text: "Erst verhandeln, dann reihum heimlich entscheiden.", opts: [{ t: "Entscheiden", v: 1 }] });
    const c = await T.all(ps, () => ({ secret: true, quick: true, keep: !T.local, title: T.local ? title : "", text: T.local ? `Bei mehreren: −${d.p}` : r === deals.length - 1 ? "Letztes Angebot! Erst verhandeln, dann heimlich tippen." : `Angebot ${r + 1} von ${deals.length}. Erst verhandeln, dann heimlich tippen.`, auto: false, bot: () => Math.random() < .4, opts: [{ t: "Nehmen", v: true, cls: "pap" }, { t: "Lassen", v: false, cls: "pap" }] })), take = ps.filter(p => c[p.id]);
    await T.say({ cls: "devil", big: "teufel", title: "Und zugegriffen haben …", sfx: "tap" }, 2000);
    let txt, s = "bad"; if (take.length === 1) { const w = take[0]; if (d.v) { m.set(w, m.get(w) + val); txt = `Nur ${w.name}! +${val}`; } else { txt = `Nur ${w.name}: ${d.f(w, ps, m)}`; if (jack) { m.set(w, m.get(w) + jack); txt += `, plus ${jack} aus dem Topf`; } } jack = 0; s = "fanfare"; }
    else if (!take.length) { const x = Math.round((d.v || d.b) / 2); jack += x; txt = `Keiner! ${x} wandern in den Topf fürs nächste Angebot.`; }
    else { for (const p of take) m.set(p, Math.max(0, m.get(p) - d.p)); txt = `Gierig! Jeder zahlt ${d.p}.`; s = "boom"; }
    show(); await T.say({ cls: "devil", av: take.length ? take.map(p => p.id) : null, title: txt, sfx: s }, 3800);
  }
  return { ranking: rankBy(ps, p => m.get(p)), detail: Object.fromEntries(ps.map(p => [p.id, m.get(p) + " Münzen"])) };
}
// Ein Handy: Alle verhandeln, dann läuft ein Countdown und jeder haut auf seinen Kreis oder eben nicht.
export async function play(ctx) {
  const ps = ctx.players, m = new Map(ps.map(p => [p, 50])), deals = runde(), show = () => ctx.scores(ps.map(p => ({ p, v: m.get(p) }))); let jack = 0, open = false; const hit = new Set();
  const { area, z } = plaetze(ctx, q => { if (open && !hit.has(q)) { hit.add(q); q.set("on"); sfx.tap(); } }), box = h("div", { class: "pot", style: { width: "min(84%,310px)", display: "flex", flexDirection: "column", alignItems: "center", gap: "9px" } }); area.style.background = "radial-gradient(circle at 50% 50%,#8e1a12,#2a0708)"; area.append(box); const P = (t, s = 18) => h("p", { style: { fontWeight: 700, fontSize: s + "px", textWrap: "balance" } }, t), H2 = (t, s = 34) => h("h2", { style: { fontSize: s + "px", textWrap: "balance" } }, t);
  for (const [r, d] of deals.entries()) {
    const val = d.v ? d.v + jack : 0; hit.clear(); show(); z.forEach(q => q.set()); await new Promise(res => { box.style.pointerEvents = "auto"; box.replaceChildren(bild("teufel", 74), P(`Angebot ${r + 1} von ${deals.length}`), H2(d.v ? `${val} Münzen` : d.t + (jack ? ` und ${jack} aus dem Topf` : ""), d.v ? 44 : 27), P(`Greift genau einer zu, gehört es ihm. Greifen mehrere zu, zahlt jeder davon ${d.p}.`), h("button", { class: "btn", style: { padding: "13px 22px" }, onclick: () => { sfx.tap(); res(); } }, "Fertig verhandelt")); }); box.style.pointerEvents = "none";
    for (const c of ["3", "2", "1"]) { box.replaceChildren(h("div", { class: "disp", style: { fontSize: "150px" } }, c)); sfx.tick(600); await ctx.wait(620); } open = true; box.replaceChildren(H2("JETZT!", 78), P("Draufhauen oder Finger weg", 20)); sfx.boom(); await ctx.wait(1300); open = false; await ctx.wait(350);
    const t = z.filter(q => hit.has(q)), ta = t.map(q => q.p); let a, b, s = "bad"; if (ta.length === 1) { const w = ta[0]; if (d.v) { m.set(w, m.get(w) + val); a = `Nur ${w.name}! +${val}`; } else { a = `Nur ${w.name}!`; b = d.f(w, ps, m); if (jack) { m.set(w, m.get(w) + jack); b += `, dazu ${jack} aus dem Topf`; } } jack = 0; s = "fanfare"; }
    else if (!ta.length) { const x = Math.round((d.v || d.b) / 2); jack += x; a = "Keiner!"; b = `${x} Münzen wandern in den Topf und kommen auf das nächste Angebot drauf.`; } else { for (const p of ta) m.set(p, Math.max(0, m.get(p) - d.p)); a = "Gierig!"; b = `${ta.map(p => p.name).join(", ")}: je −${d.p}`; s = "boom"; for (const q of t) q.set("rip", "−" + d.p); }
    sfx[s](); show(); box.replaceChildren(H2(a, 40), b ? P(b, 19) : ""); await ctx.wait(3600);
  }
  return { ranking: rankBy(ps, p => m.get(p)), detail: Object.fromEntries(ps.map(p => [p.id, m.get(p) + " Münzen"])) };
}
