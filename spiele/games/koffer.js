import { h, sfx, pick, shuffle, rankBy } from "../core.js";
// Koffer mit unbekanntem Inhalt: heimliche Hinweise, Live-Auktion, danach öffnen oder weiterverkaufen.
const C = [
  { t: "Fette Beute", e: "💰", v: 90, w: 2 }, { t: "Bargeld", e: "💵", v: 60, w: 3 }, { t: "Kleingeld", e: "🪙", v: 25, w: 2 }, { t: "Alte Socken", e: "🧦", v: 0, w: 2 },
  { t: "Bombe", e: "💣", v: -50, w: 3 }, { t: "Einbrecher", e: "🥷", v: 0, w: 2, steal: 50 },
];
const HINT = [["Es ist keine Bombe.", c => c.v >= 0], ["Es ist eine Bombe.", c => c.v < 0], ["Der Inhalt ist mindestens 60 wert.", c => c.v >= 60], ["Es ist weniger als 60 drin.", c => c.v < 60], ["Es ist Geld drin.", c => c.v > 0], ["Es ist kein Geld drin.", c => c.v <= 0], ["Ein Einbrecher steckt drin.", c => !!c.steal], ["Ein Einbrecher ist es nicht.", c => !c.steal], ["Nur alte Socken.", c => c.e === "🧦"], ["Alte Socken sind es nicht.", c => c.e !== "🧦"]];
export async function play(ctx) {
  const ps = ctx.players, n = ps.length, R = n <= 3 ? 4 : 3, m = new Map(ps.map(p => [p, 100])), hold = n <= 5; let bag = [];
  const show = on => ctx.scores(ps.map(p => ({ p, v: m.get(p), on: p === on }))), pay = (p, x) => m.set(p, Math.max(0, m.get(p) + x));
  for (let r = 1; r <= R; r++) {
    if (!bag.length) bag = shuffle(C.flatMap(c => Array(c.w).fill(c))); const c = bag.pop(); show();
    const t = shuffle(HINT.filter(x => x[1](c))), f = shuffle(HINT.filter(x => !x[1](c))), liar = n > 2 || Math.random() < .4 ? pick(ps) : null, hint = new Map(ps.map((p, i) => [p, p === liar ? f[0][0] : t[i % t.length][0]]));
    await ctx.choice(`Koffer ${r} von ${R}`, r === R ? "Letzter Koffer: Inhalt zählt doppelt! Jeder bekommt heimlich einen Tipp." : `Jeder bekommt heimlich einen Tipp.${n > 2 ? " Einer davon ist gelogen, aber keiner weiß welcher." : " Er könnte gelogen sein."}`, [{ t: "Tipps verteilen", v: 1 }]);
    for (const p of ps) { await ctx.handoff(p, "Nur du darfst schauen.", "Tipp ansehen"); await ctx.choice("🤫", hint.get(p), [{ t: "Gemerkt, verdecken", v: 1 }]); }
    // Auktion: Finger drauf (bis 5) bzw. zum Aussteigen tippen (6)
    const act = new Set(ps.filter(p => m.get(p) >= 5)), price = h("div", { class: "disp", style: { fontSize: "66px", color: "#ffc531" } }, "5"), info = h("p", null), btn = new Map(), down = new Map(); let live = false, last = null;
    const v = h("div", { class: "mid", style: { gap: "10px", padding: "8px 12px", touchAction: "none" } }, h("div", { style: { fontSize: "58px", lineHeight: 1 } }, "💼"), price, info, h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", width: "100%", flex: 1, maxHeight: "360px" } }, ps.map(p => { const b = h("div", { style: { background: p.color, color: "#1c1511", borderRadius: "22px", display: "grid", placeItems: "center", font: "400 23px/1.1 Lilita", opacity: act.has(p) ? .55 : .15, touchAction: "none" } }, h("span", null, h("span", { style: { fontSize: "32px", display: "block" } }, p.emoji), p.name)); btn.set(p, b); return b; })));
    ctx.root.append(v);
    const drop = p => { if (!live || !act.has(p)) return; act.delete(p); btn.get(p).style.opacity = .15; last = p; sfx.tap(); };
    for (const p of ps) { const b = btn.get(p); ctx.listen(b, "touchstart", e => e.preventDefault(), { passive: false }); ctx.listen(b, "pointerdown", e => { e.preventDefault(); if (!act.has(p)) return; if (!hold) { if (live) drop(p); return; } if (!live) { try { b.releasePointerCapture(e.pointerId); } catch {} down.set(e.pointerId, p); b.style.opacity = 1; sfx.tap(); } }); }
    const up = e => { const p = down.get(e.pointerId); if (!p) return; down.delete(e.pointerId); if (live) drop(p); else btn.get(p).style.opacity = .55; }; ctx.listen(window, "pointerup", up); ctx.listen(window, "pointercancel", up);
    if (hold) for (;;) { info.textContent = "Finger auf dein Feld. Wer loslässt, ist raus."; while (new Set(down.values()).size < act.size) await ctx.wait(60); let ok = true; for (const k of [3, 2, 1]) { info.textContent = `Los in ${k}`; sfx.tick(); await ctx.wait(550); if (new Set(down.values()).size < act.size) { ok = false; break; } } if (ok) break; }
    else { for (const p of act) btn.get(p).style.opacity = 1; for (const k of [5, 4, 3, 2, 1]) { info.textContent = `Tipp auf dein Feld, um auszusteigen. Los in ${k}`; sfx.tick(); await ctx.wait(700); } }
    live = true; info.textContent = hold ? "Loslassen heißt aussteigen" : "Tippen heißt aussteigen"; let x = 5;
    while (act.size > 1) { await ctx.wait(Math.max(260, 720 - x * 6)); if (act.size < 2) break; x += 5; for (const p of [...act]) if (m.get(p) < x) drop(p); price.textContent = x; sfx.tick(400 + x * 9); }
    const w = [...act][0] || last || pick(ps); if (!act.size) x = Math.min(x, m.get(w)); live = false; await ctx.wait(500); v.remove(); pay(w, -x); sfx.coin(); show(w); await ctx.toast(`${w.name} kauft für ${x}`, "gold", 1500);
    let owner = w; const others = ps.filter(p => p !== w && m.get(p) >= 5);
    if (others.length && await ctx.choice(`${w.name}, was machst du?`, "Lügen ist erlaubt.", [{ t: "Koffer öffnen", v: false }, { t: "Weiterverkaufen", s: "ein Angebot, ein Versuch", v: true, cls: "red" }])) {
      const b = others.length === 1 ? others[0] : await ctx.choice("Wem drehst du ihn an?", "", others.map(p => ({ t: `${p.emoji} ${p.name}`, s: `hat ${m.get(p)}`, v: p, cls: "pap" })));
      const ask = await new Promise(res => { let a = Math.min(m.get(b), x + 10); const d = h("div", { class: "disp", style: { fontSize: "80px", color: "#ffc531" } }, a), set = k => () => { a = Math.max(5, Math.min(m.get(b), a + k)); d.textContent = a; sfx.tap(); }; const o = ctx.overlay("", h("h2", null, "Dein Preis?"), d, h("div", { class: "row", style: { width: "100%", maxWidth: "320px" } }, h("button", { class: "btn sec", onclick: set(-5) }, "−5"), h("button", { class: "btn sec", onclick: set(5) }, "+5")), h("button", { class: "btn", onclick: () => { o.remove(); res(a); } }, "Anbieten")); });
      if (await ctx.choice(`${b.name}: für ${ask} kaufen?`, `${w.name} hat ${x} bezahlt. Verhandelt erst, dann tippen.`, [{ t: "Kaufen", v: true }, { t: "Niemals", v: false, cls: "sec" }])) { pay(b, -ask); pay(w, ask); owner = b; sfx.coin(); show(b); } else await ctx.toast(`${w.name} muss selbst öffnen!`, "bad", 1300);
    }
    show(owner); const o = ctx.overlay("", h("div", { class: "big" }, "💼"), h("h2", null, `${owner.name} öffnet …`)); for (let i = 0; i < 9; i++) { sfx.tick(300 + i * 70); await ctx.wait(210); }
    const k = r === R ? 2 : 1; let txt; if (c.steal) { const z = ps.filter(p => p !== owner).sort((a, b) => m.get(b) - m.get(a))[0], s = Math.min(m.get(z), c.steal * k); pay(z, -s); pay(owner, s); txt = `Klaut ${z.name} ${s}!`; } else { pay(owner, c.v * k); txt = c.v > 0 ? `+${c.v * k} für ${owner.name}` : c.v < 0 ? `${c.v * k} für ${owner.name}` : "Nichts wert!"; }
    c.v < 0 ? sfx.boom() : c.v || c.steal ? sfx.fanfare() : sfx.bad(); show(owner);
    o.replaceChildren(h("div", { class: "big" }, c.e), h("h2", null, c.t), h("p", { style: { fontSize: "24px" } }, txt), h("p", { class: "mut" }, liar ? `Der falsche Tipp lag bei ${liar.name}.` : "Alle Tipps waren wahr.")); await new Promise(r => o.append(h("button", { class: "btn", onclick: r }, "Weiter"))); o.remove();
  }
  return { ranking: rankBy(ps, p => m.get(p)), detail: Object.fromEntries(ps.map(p => [p.id, m.get(p) + " Münzen"])) };
}
