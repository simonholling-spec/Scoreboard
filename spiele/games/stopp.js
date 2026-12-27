import { h, sfx, rnd, shuffle, clamp, rankBy } from "../core.js";
import { hotseat } from "../tisch.js";
const f = t => t.toFixed(2).replace(".", ",");
const MODES = [
  { n: "Blindflug", d: "Stopp bei 10,00. Nach 3 Sekunden ist die Uhr weg.", z: 10, v: t => t, s: t => t < 3 },
  { n: "Krumme Zahl", d: "Stopp bei 7,77. Nach 2 Sekunden ist die Uhr weg.", z: 7.77, v: t => t, s: t => t < 2 },
  { n: "Rückwärts", d: "Die Uhr läuft von 10 runter. Stopp bei 0,00.", z: 0, v: t => 10 - t, s: t => t < 5 },
  { n: "Turbo", d: "Die Uhr rennt schneller als echt. Stopp bei 10,00.", z: 10, v: t => t * 1.6, s: t => t < 3 },
  { n: "Lügenuhr", d: "Stopp nach echten 8,00 Sekunden. Die Uhr lügt.", z: 8, v: t => t, s: () => true, lie: t => Math.max(0, t + Math.sin(t * 1.9) * 1.4 + Math.sin(t * 5) * .4) },
], score = d => d < .02 ? 15 : d < .06 ? 10 : d < .15 ? 7 : d < .3 ? 5 : d < .6 ? 3 : d < 1 ? 1 : 0;
export const widgets = { clock: (q, done) => { // läuft komplett auf dem eigenen Handy, damit das Netz nichts verfälscht
  const m = MODES[q.m], el = h("div", { class: "col" }), go = async all => {
    const num = h("div", { class: "disp", style: { fontSize: "92px", fontVariantNumeric: "tabular-nums" } }), sub = h("p", null, "Irgendwo ins Feld tippen zum Stoppen"), pad = h("div", { class: "clock" + (all ? " all" : "") }, h("div", { class: "disp", style: { fontSize: "28px", color: "#ffc531" } }, "Ziel: " + f(m.z)), num, sub); el.replaceChildren(pad);
    for (const c of ["3", "2", "1"]) { num.textContent = c; sfx.tick(); await new Promise(r => setTimeout(r, 480)); } const t0 = performance.now(), t = () => (performance.now() - t0) / 1000; let on = true;
    const tick = () => { if (!on || !el.isConnected) return; if (t() > 25) return stop(); num.textContent = m.s(t()) ? f((m.lie || m.v)(t())) : "? ? ?"; requestAnimationFrame(tick); }, stop = () => { if (!on) return; const x = t(); on = false; num.textContent = f(m.v(x)); sfx.tap(); sub.textContent = `${f(Math.abs(m.v(x) - m.z))} daneben`; setTimeout(() => done({ x, all }), 1300); }; pad.addEventListener("pointerdown", stop); tick();
  };
  el.append(h("h2", null, m.n), h("p", null, m.d), h("button", { class: "btn", onclick: () => { sfx.tap(); go(false); } }, "Normal starten"), h("button", { class: "btn red", onclick: () => { sfx.tap(); go(true); } }, "All in", h("small", null, "Punkte doppelt. Über 0,30 daneben: −7"))); return el;
} };
export async function script(T) {
  const ps = T.ps, pts = new Map(ps.map(p => [p, 0])), ms = [0, ...shuffle([1, 2, 3, 4])].slice(0, T.local && ps.length > 3 ? 2 : 3), show = () => T.score(p => ({ v: pts.get(p) }));
  for (const [i, k] of ms.entries()) {
    const m = MODES[k]; show(); await T.say({ big: "⏱️", title: `Runde ${i + 1}: ${m.n}`, text: m.d }, 1800); const inv = d => k === 2 ? 10 - d : k === 3 ? d / 1.6 : d;
    const a = await T.all(ps, () => ({ w: "clock", m: k, auto: { x: 99 }, bot: () => ({ x: inv(m.z + rnd(-.45, .45)), all: Math.random() < .3 }) }));
    const res = ps.map(p => { const x = clamp(+a[p.id]?.x || 0, 0, 99), d = Math.abs(m.v(x) - m.z), b = score(d), all = !!a[p.id]?.all; return { p, d, g: all ? (d <= .3 ? b * 2 : -7) : b, all }; }).sort((x, y) => x.d - y.d); res[0].g += 3; for (const r of res) pts.set(r.p, pts.get(r.p) + r.g); show();
    await T.say({ title: `${res[0].p.name} war am nächsten`, rows: res.map((r, j) => ({ id: r.p.id, v: (r.g > 0 ? "+" : "") + String(r.g).replace("-", "−"), t: `${r.d > 60 ? "nicht gestoppt" : f(r.d) + " daneben"}${r.all ? ", All in" : ""}${j ? "" : ", 3 extra"}`, w: !j })), sfx: "fanfare" }, 4500);
  }
  return { ranking: rankBy(ps, p => pts.get(p)), detail: Object.fromEntries(ps.map(p => [p.id, pts.get(p) + " Punkte"])) };
}
export const play = hotseat(script, { widgets });
