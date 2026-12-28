// Spielerkarte wie aus dem Sammelalbum. Wer die meisten Chips hat, ist Gold, der Letzte Bronze, alle dazwischen Silber.
import { h, people, fmt } from "./core.js";
import { av, bild } from "./bild.js";
export function rang(p) { const c = people().map(q => q.chips), hi = Math.max(...c), lo = Math.min(...c); return hi === lo ? "silber" : p.chips === hi ? "gold" : p.chips === lo ? "bronze" : "silber"; }
export function karte(p, werte) { // ohne werte klein für die Startseite, mit werte groß für Profil und Sieger
  return h("span", { class: `karte ${rang(p)}${werte ? " gross" : ""}`, style: { "--c": p.color } }, h("b", { class: "wert" }, fmt(p.chips), werte && h("small", null, "Chips")), av(p), h("b", { class: "nm" + (p.name.length > 8 ? " lang" : "") }, p.name), werte && h("span", { class: "werte" }, werte.map(([k, v]) => h("span", null, h("b", null, v), " ", k))));
}
