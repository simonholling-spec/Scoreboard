import { h, sfx, ri, rankBy } from "../core.js";
export async function play(ctx) {
  const ps = ctx.players, N = 8, BOARDS = 3, m = new Map(ps.map(p => [p, 60])), run = new Map(), peek = new Map(ps.map(p => [p, true])); let first = 0;
  const show = on => ctx.scores(ps.map(p => ({ p, v: m.get(p) + (run.get(p) ? ` +${run.get(p)}` : ""), on: p === on }))), pay = (p, x) => m.set(p, Math.max(0, m.get(p) + x));
  for (let b = 1; b <= BOARDS; b++) {
    const bomb = ri(0, N - 1), used = new Set(); ps.forEach(p => run.set(p, 0)); let i = first, over = false;
    const head = h("h2", { style: { fontSize: "27px" } }), risk = h("div", { class: "disp", style: { fontSize: "21px", color: "#ffc531" } }), grid = h("div", { class: "sws" }), ctl = h("div", { style: { width: "100%", maxWidth: "350px", display: "flex", flexDirection: "column", gap: "10px", minHeight: "172px", justifyContent: "center" } }), v = h("div", { class: "mid", style: { gap: "12px" } }, head, risk, grid, ctl); ctx.root.append(v); let tapS = null;
    const draw = (boom) => { grid.replaceChildren(...Array.from({ length: N }, (_, k) => h("button", { class: "swt" + (used.has(k) ? " dn" : "") + (boom && k === bomb ? " boom" : "") + (tapS && !used.has(k) ? " go" : ""), onclick: () => { if (tapS && !used.has(k)) { const f = tapS; tapS = null; draw(); f(k); } } }, h("i"), used.has(k) ? (boom && k === bomb ? "💥" : "✓") : k + 1))); const l = N - used.size; risk.textContent = boom ? "" : l === 1 ? "Der letzte Schalter knallt. Sicher." : `Risiko: 1 zu ${l}`; };
    const tap = () => new Promise(r => { tapS = r; draw(); }), ask = opts => new Promise(r => ctl.replaceChildren(...opts.filter(Boolean).map(o => h("button", { class: "btn " + (o.cls || ""), style: { padding: "12px" }, onclick: () => { sfx.tap(); ctl.replaceChildren(); r(o.v); } }, o.t, o.s && h("small", null, o.s)))));
    if (b === BOARDS) { draw(); await ctx.toast("Letzte Tafel: alles doppelt!", "gold", 1500); } const X = b === BOARDS ? 2 : 1;
    while (!over) {
      const p = ps[i % ps.length]; let who = p, forced = false; show(p); head.textContent = `${p.name} ist dran`; draw(); const mine = run.get(p) ? run.get(p) * 2 : 10 * X;
      for (;;) {
        const c = await ask([{ t: "Ich drücke selbst", s: `überlebst du, hast du ${mine} auf der Kante`, v: "self" }, { t: "Jemanden zwingen", s: `knallt's, bekommst du ${30 * X}. Sonst zahlst du ${15 * X}`, v: "force", cls: "red" }, peek.get(p) && N - used.size > 1 && { t: "Durchmessen", s: "einmal pro Spiel: einen Schalter heimlich prüfen", v: "peek", cls: "sec" }]);
        if (c === "peek") { peek.set(p, false); head.textContent = `${p.name}: heimlich, welchen Schalter?`; const k = await tap(); await ctx.choice(k === bomb ? "💥" : "✅", `Schalter ${k + 1} ${k === bomb ? "knallt!" : "ist sicher."} Behalt's für dich.`, [{ t: "Verdecken", v: 1 }]); head.textContent = `${p.name} hat gemessen`; continue; }
        if (c === "force") { const o = ps.filter(q => q !== p); who = o.length === 1 ? o[0] : await ask(o.map(q => ({ t: `${q.emoji} ${q.name}`, v: q, cls: "pap" }))); forced = true; } break;
      }
      show(who); head.textContent = `${who.name}, drück einen Schalter!`; const k = await tap(); head.textContent = "…"; for (let q = 0; q < 6; q++) { sfx.tick(300 + q * 120); await ctx.wait(150); }
      used.add(k);
      if (k === bomb) { over = true; const lost = run.get(who); run.set(who, 0); pay(who, -30 * X); if (forced) pay(p, 30 * X); sfx.boom(); draw(true); v.classList.add("shock"); show(who); await ctx.toast(`${who.name} kriegt eine gewischt! −${30 * X}${lost ? `, ${lost} futsch` : ""}`, "bad", 2200); first = ps.indexOf(who); }
      else { sfx.good(); if (forced) { const z = Math.min(m.get(p), 15 * X); pay(p, -z); pay(who, z); } else run.set(p, mine); draw(); show(who); await ctx.toast(forced ? `Nichts! ${p.name} zahlt ${who.name} ${15 * X}` : `Glück gehabt! ${mine} auf der Kante`, "", 1100); i++; }
    }
    ps.forEach(p => { pay(p, run.get(p)); run.set(p, 0); }); show(); await ctx.wait(500); v.remove();
  }
  return { ranking: rankBy(ps, p => m.get(p)), detail: Object.fromEntries(ps.map(p => [p.id, m.get(p) + " Münzen"])) };
}
