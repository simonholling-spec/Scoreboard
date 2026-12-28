import { h, sfx, shuffle, rankBy } from "../core.js";
import { bild } from "../bild.js";
// Strandräuber: gemeinsam denselben Strand umgraben. Zahlen verraten, wie viele Quallen direkt daneben liegen.
export const S = 6, QUALLEN = 7, TRUHEN = 4, nb = i => { const x = i % S, y = Math.floor(i / S), o = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if ((a || b) && x + a >= 0 && x + a < S && y + b >= 0 && y + b < S) o.push((y + b) * S + x + a); return o; };
export const strand = () => { const o = shuffle(Array.from({ length: S * S }, (_, i) => i)), f = Array(S * S).fill(""); o.slice(0, QUALLEN).forEach(i => f[i] = "q"); o.slice(QUALLEN, QUALLEN + TRUHEN).forEach(i => f[i] = "t"); return f; };
export async function play(ctx) {
  const ps = ctx.players, pts = new Map(ps.map(p => [p, 0])), f = strand(), open = new Set(), zahl = i => nb(i).filter(j => f[j] === "q").length, left = () => f.filter((x, i) => x !== "q" && !open.has(i)).length; let cur = null, hand = 0, res = null, first = true, hot = null;
  const show = () => ctx.scores(ps.map(p => ({ p, v: pts.get(p), on: p === cur }))), grid = h("div", { class: "hell", style: { display: "grid", gridTemplateColumns: `repeat(${S},1fr)`, gap: "3px", width: "100%", maxWidth: "400px", background: "#c9ad72", padding: "3px", borderRadius: "7px" } }), info = h("h2", { style: { fontSize: "27px" } }), sub = h("p", { style: { fontSize: "18px", minHeight: "26px" } }), go = h("button", { class: "btn", style: { width: "100%" }, onclick: () => res?.(-1) });
  ctx.root.append(h("div", { class: "mid", style: { gap: "12px" } }, info, sub, grid, go)); const FARB = ["#7c6535", "#16213f", "#1f7a4c", "#c94a00", "#b3201a", "#7a1470"];
  const draw = () => { grid.replaceChildren(...f.map((x, i) => { const o = open.has(i); return h("button", { "aria-label": "Feld " + (i + 1), style: { aspectRatio: 1, borderRadius: "4px", display: "grid", placeItems: "center", background: !o ? "#e9d5a4" : x === "q" ? "#ff8a70" : "#cdb888", boxShadow: o ? (i === hot ? "inset 0 0 0 3px #ff6a13" : "inset 0 3px 6px rgba(90,60,10,.35)") : "inset 0 -4px 0 #c5ab72,inset 0 2px 0 #f7ebc9", font: "400 25px/1 Trikot", color: FARB[Math.min(5, zahl(i))], position: "relative" }, onclick: () => !o && res?.(i) }, o ? x === "q" ? bild("qualle", 40) : x === "t" ? [bild("truhe", 36), h("span", { style: { position: "absolute", right: "3px", bottom: "1px", fontSize: "18px" } }, zahl(i))] : zahl(i) || "" : ""); })); go.disabled = !hand; go.textContent = hand ? `${hand} Punkte sichern` : "Erst graben"; };
  let i = 0; while (left()) {
    cur = ps[i++ % ps.length]; hand = 0; let n = 0; show(); info.textContent = `${cur.name} gräbt`; sub.textContent = "Tipp auf ein Feld."; draw();
    for (;;) {
      const k = await new Promise(r => res = r); res = null; if (k < 0) { pts.set(cur, pts.get(cur) + hand); sfx.coin(); sub.textContent = `${hand} Punkte in Sicherheit.`; show(); hand = 0; draw(); await ctx.wait(700); break; }
      if (first && f[k] === "q") { const j = f.findIndex(x => !x); f[k] = ""; f[j] = "q"; } first = false; open.add(k); hot = k; if (f[k] === "q") { sfx.boom(); info.textContent = "Qualle!"; sub.textContent = hand ? `Autsch. ${hand} ${hand === 1 ? "Punkt" : "Punkte"} futsch.` : "Autsch. Nichts geholt."; hand = 0; draw(); await ctx.wait(1900); break; }
      n++; const w = n + (f[k] === "t" ? 5 : 0); hand += w; f[k] === "t" ? sfx.good() : sfx.crack(); sub.textContent = `+${w}${f[k] === "t" ? " Schatz!" : ""} Das nächste Feld bringt ${n + 1}.`; draw(); if (!left()) { pts.set(cur, pts.get(cur) + hand); show(); sub.textContent = "Der Strand ist leer!"; await ctx.wait(1200); break; }
    }
  }
  hot = null; f.forEach((_, k) => open.add(k)); draw(); info.textContent = "Alles umgegraben"; await ctx.wait(1600); return { ranking: rankBy(ps, p => pts.get(p)), detail: Object.fromEntries(ps.map(p => [p.id, pts.get(p) + " Punkte"])) };
}
