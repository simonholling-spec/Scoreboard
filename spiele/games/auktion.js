import { h, sfx, rnd, pick, shuffle, rankBy } from "../core.js";
import { plaetze } from "../platz.js";
import { bild } from "../bild.js";
// Holländische Auktion: Der Preis fällt, wer zuerst tippt, bekommt die Kiste.
export const WARE = [{ m: "hering", n: "Hering", v: 10 }, { m: "krabbe", n: "Krabbe", v: 25 }, { m: "muschel", n: "Muschel", v: 5 }, { m: "truhe", n: "Schatz", v: 60 }, { m: "holzschuh", n: "Holzschuh", v: -15 }], POOL = [0, 0, 0, 0, 1, 1, 1, 2, 2, 3, 4, 4].map(i => WARE[i]);
export const kiste = last => { const n = last ? 4 : 3, k = shuffle(POOL).slice(0, n), closed = last ? 2 : pick([1, 1, 2]); return { k, closed, w: k.reduce((a, x) => a + x.v, 0) }; };
export async function play(ctx) {
  const ps = ctx.players, N = 8, cash = new Map(ps.map(p => [p, 100])); let price = 0, live = false, buyer = null;
  const show = () => ctx.scores(ps.map(p => ({ p, v: cash.get(p) }))), box = h("div", { class: "pot", style: { width: "min(92%,340px)", display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" } }), { area, z } = plaetze(ctx, q => { if (!live || buyer) return; if (cash.get(q.p) < price) { sfx.tick(200); return; } buyer = q; live = false; sfx.coin(); q.set("on", String(price), "gekauft"); }); area.append(box);
  const cell = (x, zu) => h("div", { style: { width: "72px", height: "78px", borderRadius: "7px", background: zu ? "#14347c" : "#fbfdfc", color: zu ? "#fff" : "#0b1f4d", display: "grid", placeItems: "center", alignContent: "center", boxShadow: "inset 0 0 0 2px #86a9da", font: "400 17px/1 Sansita" } }, zu ? h("span", { style: { fontSize: "38px" } }, "?") : [bild(x.m, 44), h("span", null, (x.v > 0 ? "+" : "−") + Math.abs(x.v))]);
  const dial = h("div", { class: "disp", style: { fontSize: "78px" } }), info = h("p", { style: { fontWeight: 800, fontSize: "18px", minHeight: "26px" } }), row = h("div", { class: "row", style: { gap: "6px", justifyContent: "center" } });
  show(); box.append(h("div", { class: "row", style: { gap: "5px", flexWrap: "wrap", justifyContent: "center" } }, WARE.map(x => cell(x))), h("h2", { style: { fontSize: "29px" } }, "Was die Ware wert ist"), h("p", { style: { fontWeight: 700 } }, "Der Preis fällt. Wer zuerst auf seinen Kreis tippt, kauft die Kiste.")); await ctx.wait(5200);
  for (let r = 1; r <= N; r++) {
    const last = r === N, K = kiste(last), top = Math.ceil((Math.max(...K.k.slice(0, K.k.length - K.closed).map(x => x.v), 0) + 60 + rnd(0, 40)) / 5) * 5; buyer = null; z.forEach(q => q.set()); box.replaceChildren(info, row, dial); info.textContent = last ? "Letzte Kiste: Gewinn und Verlust doppelt!" : `Kiste ${r} von ${N}`; row.replaceChildren(...K.k.map((x, i) => cell(x, i >= K.k.length - K.closed))); price = top; dial.textContent = top; dial.style.color = "#fff"; await ctx.wait(1900);
    live = true; let t = 0; const D = 6.5; while (live && price > 0) { await ctx.wait(60); if (!live) break; t += .06; const np = Math.max(0, Math.round(top * (1 - t / D))); if (np !== price) { price = np; dial.textContent = price; if (price % 5 === 0) sfx.tick(400 + price * 7); for (const q of z) if (!buyer) q.e.classList.toggle("aus", cash.get(q.p) < price); } } live = false;
    if (!buyer) { info.textContent = "Keiner wollte sie."; row.replaceChildren(...K.k.map(x => cell(x))); sfx.bad(); await ctx.wait(1900); continue; }
    const pay = price; dial.style.color = buyer.p.color; info.textContent = `${buyer.p.name} zahlt ${pay}. Drin ist …`; await ctx.wait(1000); for (let i = K.k.length - K.closed; i < K.k.length; i++) { row.children[i].replaceWith(cell(K.k[i])); sfx.tap(); await ctx.wait(700); }
    const g = (K.w - pay) * (last ? 2 : 1); cash.set(buyer.p, Math.max(0, cash.get(buyer.p) + g)); dial.textContent = (g >= 0 ? "+" : "−") + Math.abs(g); dial.style.color = g >= 0 ? "#7be8b4" : "#ff9c88"; info.textContent = `Wert ${K.w}, bezahlt ${pay}`; buyer.set("on", dial.textContent, buyer.p.name); g >= 0 ? sfx.fanfare() : sfx.bad(); show(); await ctx.wait(2300);
  }
  return { ranking: rankBy(ps, p => cash.get(p)), detail: Object.fromEntries(ps.map(p => [p.id, cash.get(p) + " Münzen"])) };
}
