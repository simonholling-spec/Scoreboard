// Ausführliche Erklärung als Blatt über dem Bildschirm. Auch mitten im Spiel zu öffnen.
import { h, sfx } from "./core.js";
import { bild } from "./bild.js";
import { HAND, anzahl } from "./spiele.js";
// Welches Motiv aus bild.js zu welchem Spiel gehört
export const PIC = { korken: "korken", sjoel: "sjoel", golf: "golf", tablett: "tablett", feuer: "leuchtturm", stopp: "uhr", carbid: "kanne", finger: "welle", auktion: "auktion", bombe: "boeller", strand: "truhe", faehre: "faehre", teufel: "teufel", schulden: "hai", koffer: "koffer", meier: "becher", klappe: "megafon", flasche: "flasche", spion: "spion", zeig: "zeig", eis: "watt", derby: "pferd", rennen: "geld", absturz: "flugzeug", uno: "karten", bj: "pik" };
export const kachel = (g, tag = "button", p = {}) => h(tag, { class: "kachel", ...p }, bild(PIC[g.id]), h("b", null, g.n), h("small", null, g.t));
export function blatt(g, root, zu) {
  const m = g.mehr, close = () => { o.remove(); zu?.(); }, S = (t, ...k) => h("section", null, h("h3", null, t), k);
  const o = h("div", { class: "blatt", role: "dialog", "aria-label": `Anleitung ${g.n}` }, h("div", { class: "bar" }, h("h2", null, g.n), h("button", { class: "ib", "aria-label": "Schließen", onclick: close }, bild("kreuz"))), h("div", { class: "scroll" },
    S("Worum geht's?", h("p", null, m.ziel)), S("So läuft's", h("ul", null, m.ablauf.map(t => h("li", null, t)))), S("Was zählt", h("div", { class: "tab" }, m.punkte.map(([a, b]) => [h("b", null, a), h("span", null, b)]))), m.beispiel && S("Beispiel", h("p", null, m.beispiel)), S("Tipp", h("p", null, m.tipp)), h("p", { class: "mut" }, `${anzahl(g)}, ${g.t} ${HAND[g.hand]}.`), h("button", { class: "btn", onclick: close }, zu ? "Weiterspielen" : "Alles klar")));
  sfx.tap(); root.append(o); return o;
}
export const kurz = g => h("div", { class: "how" }, g.kurz.map((t, i) => h("div", null, h("b", null, i + 1), h("span", null, t))));
