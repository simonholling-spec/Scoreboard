import { h, sfx, shuffle, rankBy } from "../core.js";
const f = t => t.toFixed(2).replace(".", ",");
const MODES = [
  { n: "Blindflug", d: "Stopp bei 10,00. Nach 3 Sekunden ist die Uhr weg.", z: 10, v: t => t, s: t => t < 3 },
  { n: "Krumme Zahl", d: "Stopp bei 7,77. Nach 2 Sekunden ist die Uhr weg.", z: 7.77, v: t => t, s: t => t < 2 },
  { n: "Rückwärts", d: "Die Uhr läuft von 10 runter. Stopp bei 0,00.", z: 0, v: t => 10 - t, s: t => t < 5 },
  { n: "Turbo", d: "Die Uhr rennt schneller als echt. Stopp bei 10,00.", z: 10, v: t => t * 1.6, s: t => t < 3 },
  { n: "Lügenuhr", d: "Stopp nach echten 8,00 Sekunden. Die Uhr lügt.", z: 8, v: t => t, s: () => true, lie: t => Math.max(0, t + Math.sin(t * 1.9) * 1.4 + Math.sin(t * 5) * .4) },
];
const score = d => d < .02 ? 15 : d < .06 ? 10 : d < .15 ? 7 : d < .3 ? 5 : d < .6 ? 3 : d < 1 ? 1 : 0;
export async function play(ctx) {
  const ps = ctx.players, pts = Object.fromEntries(ps.map(p => [p.id, 0])), ms = [MODES[0], ...shuffle(MODES.slice(1))].slice(0, ps.length <= 3 ? 3 : 2);
  for (const [i, m] of ms.entries()) {
    const show = c => ctx.scores(ps.map(p => ({ p, v: pts[p.id], on: p === c }))); show();
    await ctx.choice(`Runde ${i + 1}: ${m.n}`, m.d, [{ t: "Alles klar", v: 1 }]);
    const res = [];
    for (const p of ps) {
      show(p);
      const all = await ctx.choice(`${p.emoji} ${p.name}`, m.d, [{ t: "Normal starten", v: false }, { t: "All in", s: "Punkte doppelt. Über 0,30 daneben: −7", v: true, cls: "red" }]);
      const num = h("div", { class: "disp", style: { fontSize: "96px", fontVariantNumeric: "tabular-nums" } }), sub = h("p", { class: "mut" }, "Irgendwo tippen zum Stoppen");
      const v = h("div", { class: "mid", style: { background: all ? "#a52b11" : "none" } }, h("div", { class: "disp", style: { fontSize: "30px", color: "#ffc531" } }, "Ziel: " + f(m.z)), num, sub); ctx.root.append(v);
      for (const c of ["3", "2", "1"]) { num.textContent = c; sfx.tick(); await ctx.wait(480); }
      const t0 = performance.now(), el = () => (performance.now() - t0) / 1000;
      const end = ctx.loop(() => { const t = el(); num.textContent = m.s(t) ? f((m.lie || m.v)(t)) : "? ? ?"; });
      const t = await new Promise(r => { v.addEventListener("pointerdown", () => r(el()), { once: true }); setTimeout(() => r(el()), 25000); });
      end(); const got = m.v(t), d = Math.abs(got - m.z), base = score(d), gain = all ? (d <= .3 ? base * 2 : -7) : base; pts[p.id] += gain; res.push([p, d]);
      num.textContent = f(got); gain > 0 ? (gain >= 14 ? sfx.fanfare() : sfx.good()) : sfx.bad();
      sub.replaceChildren(h("span", { class: "disp", style: { fontSize: "34px", color: "#fff4dc" } }, `${f(d)} daneben, ${gain > 0 ? "+" : ""}${gain}`)); show(p);
      await ctx.wait(700); await new Promise(r => v.append(h("button", { class: "btn", onclick: r }, "Weiter"))); v.remove();
    }
    const b = res.sort((a, c) => a[1] - c[1])[0]; pts[b[0].id] += 3; show(); await ctx.toast(`${b[0].name} war am nächsten: +3`, "gold", 1600);
  }
  return { ranking: rankBy(ps, p => pts[p.id]), detail: Object.fromEntries(ps.map(p => [p.id, pts[p.id] + " Punkte"])) };
}
