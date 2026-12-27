import { h, sfx, shuffle, rankBy } from "../core.js";
// Nimmt genau einer das Angebot, kassiert er. Greifen mehrere zu, zahlen alle, die gegriffen haben.
const DEALS = [
  { t: "Dem Führenden 40 klauen", b: 40, f: (w, ps, m) => { const z = ps.filter(p => p !== w).sort((a, b) => m.get(b) - m.get(a))[0], x = Math.min(40, m.get(z)); m.set(z, m.get(z) - x); m.set(w, m.get(w) + x); return `klaut ${z.name} ${x}`; }, p: 25 },
  { t: "50 für dich, alle anderen verlieren 15", b: 50, f: (w, ps, m) => { for (const p of ps) m.set(p, p === w ? m.get(p) + 50 : Math.max(0, m.get(p) - 15)); return "kassiert 50, alle anderen zahlen 15"; }, p: 30 },
  { t: "Dein Geld wird verdoppelt (höchstens +80)", b: 60, f: (w, ps, m) => { const x = Math.min(80, m.get(w)); m.set(w, m.get(w) + x); return `verdoppelt: +${x}`; }, p: 35 },
];
export async function play(ctx) {
  const ps = ctx.players, m = new Map(ps.map(p => [p, 50])), cash = v => ({ v, p: Math.round(v * .5 / 5) * 5 }), sp = shuffle(DEALS), deals = [cash(40), sp[0], cash(80), sp[1], cash(150)]; let jack = 0;
  const show = on => ctx.scores(ps.map(p => ({ p, v: m.get(p), on: p === on })));
  for (const [r, d] of deals.entries()) {
    show(); const val = d.v ? d.v + jack : 0, title = d.v ? `${val} Münzen` : d.t + (jack ? ` und ${jack} aus dem Topf` : "");
    await new Promise(res => { let left = 30; const c = h("div", { class: "disp", style: { fontSize: "30px" } }, left), o = ctx.overlay("devil", h("div", { class: "big" }, "😈"), h("p", null, r === deals.length - 1 ? "Mein letztes Angebot" : `Angebot ${r + 1} von ${deals.length}`), h("h2", null, title), h("p", null, `Greift nur einer zu, gehört es ihm. Greifen mehrere zu, zahlt jeder von ihnen ${d.p}.`), h("p", { style: { opacity: .8 } }, "Jetzt verhandeln, drohen, lügen:"), c, h("button", { class: "btn", onclick: () => fin() }, "Entscheiden")); const stop = ctx.every(1000, () => { c.textContent = --left; if (left < 6) sfx.tick(); if (left <= 0) fin(); }); const fin = () => { stop(); o.remove(); res(); }; });
    const take = []; for (const p of ps) { await ctx.handoff(p, "Heimlich entscheiden.", "Ich bin's"); if (await ctx.choice(title, `Bei mehreren: −${d.p}`, [{ t: "Nehmen", v: true, cls: "pap" }, { t: "Lassen", v: false, cls: "pap" }], "devil")) take.push(p); }
    const o = ctx.overlay("devil", h("div", { class: "big" }, "😈"), h("h2", null, "Und zugegriffen haben …")); for (let i = 0; i < 7; i++) { sfx.tick(260 + i * 60); await ctx.wait(230); }
    let txt; if (take.length === 1) { const w = take[0]; if (d.v) { m.set(w, m.get(w) + val); txt = `Nur ${w.name}! +${val}`; } else { txt = `Nur ${w.name}: ${d.f(w, ps, m)}`; if (jack) { m.set(w, m.get(w) + jack); txt += `, plus ${jack} aus dem Topf`; } } jack = 0; sfx.fanfare(); }
    else if (!take.length) { const x = Math.round((d.v || d.b) / 2); jack += x; txt = `Keiner! ${x} wandern in den Topf fürs nächste Angebot.`; sfx.bad(); }
    else { for (const p of take) m.set(p, Math.max(0, m.get(p) - d.p)); txt = `Gierig! Jeder zahlt ${d.p}.`; sfx.boom(); }
    show(); o.replaceChildren(h("div", { class: "row wrap", style: { justifyContent: "center" } }, take.map(p => h("span", { class: "ctr" }, h("span", { class: "av", style: { background: p.color, width: "70px", height: "70px", fontSize: "38px" } }, p.emoji), h("b", null, p.name)))), h("h2", { style: { fontSize: "31px" } }, txt)); await new Promise(q => o.append(h("button", { class: "btn", onclick: q }, "Weiter"))); o.remove();
  }
  return { ranking: rankBy(ps, p => m.get(p)), detail: Object.fromEntries(ps.map(p => [p.id, m.get(p) + " Münzen"])) };
}
