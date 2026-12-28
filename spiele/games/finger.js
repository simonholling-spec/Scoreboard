import { h, sfx, ri, rankBy } from "../core.js";
import { plaetze } from "../platz.js";
import { zeichen } from "../bild.js";
// Eisbaden: Alle stehen im Wasser, der Pott wächst. Wer auf seinen Kreis tippt, rennt mit dem Pott an Land. Bei der 1 kommt der Brecher.
export async function play(ctx) {
  const ps = ctx.players, ROUNDS = 5, pts = new Map(ps.map(p => [p, 0])), show = () => ctx.scores(ps.map(p => ({ p, v: pts.get(p) }))); let live = false, ready = false, val = 0, mult = 1;
  const die = h("div", { class: "die", style: { marginBottom: "6px" } }), big = h("div", { class: "disp" }), sub = h("div", { style: { fontWeight: 800, fontSize: "18px" } }), pot = h("div", { class: "pot" }, die, big, sub);
  const { area, z } = plaetze(ctx, q => {
    if (ready && !q.in) { q.in = true; q.set("on"); sfx.tap(); return; } if (!live || !q.in || q.out) return; const last = z.filter(x => x.in && !x.out).length === 1, g = (val + (last ? 5 : 0)) * mult; q.out = true; pts.set(q.p, pts.get(q.p) + g); q.set("", "+" + g, "an Land"); sfx.coin(); show(); }); area.append(pot);
  const meer = h("div", { style: { position: "absolute", inset: 0, background: "#2a62bd", transformOrigin: "50% 100%", transition: "transform .5s,background .3s", transform: "scaleY(.05)" } }); area.prepend(meer); const inn = () => z.filter(q => q.in && !q.out); show();
  for (let r = 1; r <= ROUNDS; r++) {
    mult = r === ROUNDS ? 2 : 1; val = 0; z.forEach(q => { q.in = q.out = false; q.set(); }); meer.style.background = "#2a62bd"; meer.style.transform = "scaleY(.05)"; die.style.visibility = "hidden"; big.style.fontSize = "36px"; big.textContent = mult === 2 ? "Finale: doppelt!" : `Runde ${r}`; sub.textContent = "Alle auf ihren Kreis tippen"; ready = true; while (inn().length < z.length) await ctx.wait(50); ready = false; for (const c of [3, 2, 1]) { sub.textContent = `Rein ins Wasser in ${c}`; sfx.tick(); await ctx.wait(480); }
    live = true; big.style.fontSize = ""; die.style.visibility = ""; let n = 0; while (inn().length) {
      sub.textContent = !n ? "Der erste Wurf ist sicher" : (n + 1) % 4 === 0 ? "Gleich wird verdoppelt!" : "Tippen rettet den Pott"; const T = Math.max(950, 1600 - n * 70); for (let i = 0; i < 6; i++) { await ctx.wait(T / 6); die.replaceChildren(String(ri(2, 6))); sfx.tick(480 + n * 55); } if (!inn().length) break; n++; const x = n === 1 ? ri(2, 6) : ri(1, 6);
      if (x === 1) { live = false; die.replaceChildren(zeichen("welle", 46)); big.textContent = "Platsch!"; big.style.fontSize = "44px"; meer.style.background = "#7fb0ea"; meer.style.transform = "scaleY(1.1)"; sfx.boom(); const m = 10 * mult; for (const q of inn()) { q.out = true; pts.set(q.p, pts.get(q.p) - m); q.set("rip", "−" + m, "nass"); } sub.textContent = `Wer noch drin war: −${m}`; show(); break; }
      die.replaceChildren(String(x)); val += x; if (n % 4 === 0) { val *= 2; sfx.good(); } big.textContent = val * mult; meer.style.transform = `scaleY(${Math.min(.95, .05 + n * .09)})`; await ctx.wait(420);
    } live = false; await ctx.wait(2100);
  }
  return { ranking: rankBy(ps, p => pts.get(p)), detail: Object.fromEntries(ps.map(p => [p.id, pts.get(p) + " Punkte"])) };
}

// Eigene Handys: statt den Finger zu halten, tippt man zum Sichern.
export async function script(T) {
  const ps = T.ps, R = 5, pts = new Map(ps.map(p => [p, 0])), show = st => T.score(p => ({ v: pts.get(p), on: st?.get(p) === "in" }));
  for (let r = 1; r <= R; r++) {
    const x = r === R ? 2 : 1, st = new Map(ps.map(p => [p, "in"])), hold = () => ps.filter(p => st.get(p) === "in"); let pot = 0, n = 0, d = "wuerfel"; show(st); await T.say({ big: "welle", title: x === 2 ? "Finale: alles doppelt!" : `Runde ${r} von ${R}`, text: "Der erste Wurf ist sicher." }, 1700);
    const draw = (text, s) => T.scene({ dice: [{ k: "", v: d }], title: `Pott: ${pot * x}`, text, sfx: s });
    const roll = () => { n++; d = n === 1 ? ri(2, 6) : ri(1, 6); if (d === 1) return false; pot += d; if (n % 4 === 0) pot *= 2; return true; }; roll(); draw("Wer sichert, ist raus aus der Runde.", "tap");
    T.all(ps, p => ({ keep: true, secs: 90, auto: 0, bot: () => 1, slow: true, opts: [{ t: "SICHERN", s: "Pott nehmen und aussteigen", v: 1 }] }), (p, v) => { if (v === undefined || st.get(p) !== "in") return; const w = (pot + (hold().length === 1 && ps.length > 1 ? 5 : 0)) * x; st.set(p, "safe"); pts.set(p, pts.get(p) + w); show(st); draw(`${p.name} sichert ${w}`, "coin"); });
    while (hold().length) {
      await T.wait(Math.max(1500, 2700 - n * 130)); if (!hold().length) break;
      if (!roll()) { const l = hold(); for (const p of l) { st.set(p, "rip"); pts.set(p, pts.get(p) - 10 * x); } T.cancel(); show(st); await T.say({ big: "welle", title: `Platsch! −${10 * x}`, text: `Zu gierig: ${l.map(p => p.name).join(", ")}`, sfx: "boom" }, 2600); break; }
      draw((n + 1) % 4 === 0 ? "Der nächste Wurf verdoppelt den Pott!" : n % 4 === 0 ? "Verdoppelt!" : "Weiter zocken oder sichern?", n % 4 === 0 ? "good" : "tap");
    }
    T.cancel(); await T.wait(900);
  }
  return { ranking: rankBy(ps, p => pts.get(p)), detail: Object.fromEntries(ps.map(p => [p.id, pts.get(p) + " Punkte"])) };
}
