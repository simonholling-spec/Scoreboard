// Plätze rund ums Handy, das in der Mitte liegt. Jeder tippt auf seinen Kreis. Reicht für 2 bis 6 Leute.
import { h } from "./core.js";
import { av } from "./bild.js";
export const POS = { 2: [[50, 87], [50, 13]], 3: [[24, 87], [76, 87], [50, 13]], 4: [[22, 87], [78, 87], [78, 13], [22, 13]], 5: [[17, 88], [50, 88], [83, 88], [76, 12], [24, 12]], 6: [[17, 88], [50, 88], [83, 88], [83, 12], [50, 12], [17, 12]] };
export function plaetze(ctx, tap) {
  const area = h("div", { style: { position: "absolute", inset: 0, touchAction: "none", overflow: "hidden" } }), n = ctx.players.length, kl = n > 4; ctx.root.append(area);
  const z = ctx.players.map((p, i) => { const [x, y] = POS[n][i], up = y < 50, e = h("button", { class: "platz" + (kl ? " klein" : ""), "aria-label": p.name, style: { "--c": p.color, left: x + "%", top: y + "%", transform: up ? "rotate(180deg)" : "" } }), q = { p, e, i, x: x / 100, y: y / 100, up };
    q.set = (cls, big, small) => { e.className = "platz" + (kl ? " klein" : "") + (cls ? " " + cls : ""); e.replaceChildren(...[big == null ? av(p, kl ? 44 : 54) : h("b", null, big), h("span", null, small ?? p.name)]); }; q.set();
    e.addEventListener("pointerdown", ev => { ev.preventDefault(); if (!ctx.paused) tap(q); }); area.append(e); return q; });
  ctx.listen(area, "touchstart", e => e.preventDefault(), { passive: false }); ctx.listen(area, "contextmenu", e => e.preventDefault());
  return { area, z };
}
