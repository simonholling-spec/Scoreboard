import { h, sfx, ri, rankBy } from "../core.js";
export async function play(ctx) {
  const ps = ctx.players, b = new Map(ps.map(p => [p, { o: Array(5).fill(0), v: Array(5).fill(0), x: 0 }]));
  const fits = (p, r, i, n) => { const a = b.get(p)[r], other = b.get(p)[r === "o" ? "v" : "o"]; return !a[i] && other[i] !== n && a.every((q, j) => !q || (j < i ? q < n : q > n)); };
  const full = a => a.every(Boolean), pts = p => { const q = b.get(p); let s = -5 * q.x; for (const r of ["o", "v"]) s += full(q[r]) ? q[r][4] : q[r].filter(Boolean).length; return s + (q.o[2] && q.v[2] ? 6 : 0); };
  const top = h("div", { class: "mid", style: { flex: "none", minHeight: "146px", gap: "10px", padding: "4px 12px" } }), list = h("div", { style: { flex: 1, overflowY: "auto", padding: "0 10px 10px", display: "flex", flexDirection: "column", gap: "7px", touchAction: "pan-y" } });
  ctx.root.append(top, list); if (ps.length > 3) list.style.setProperty("--rh", ps.length > 4 ? "28px" : "25px");
  let cur, val = 0, rows = "", pend = new Set(), wrote = false, tick;
  function boards() {
    list.replaceChildren(...ps.map(p => h("div", { class: "bd", style: { "--c": p.color, opacity: rows && !pend.has(p) ? .55 : 1 } }, h("header", null, h("span", null, `${p.emoji} ${p.name}${p === cur ? " würfelt" : ""}`), h("span", null, `${pts(p)} Pkt ${"✖".repeat(b.get(p).x)}`)),
      ["o", "v"].map(r => h("div", { class: "r" }, b.get(p)[r].map((n, i) => { const can = rows.includes(r) && pend.has(p) && fits(p, r, i, val);
        return h("button", { class: `${r} ${n ? "f" : ""} ${can ? "can" : ""} ${i === 2 ? "gs" : ""}`, onclick: () => { if (!can || !pend.has(p)) return; b.get(p)[r][i] = val; pend.delete(p); if (p === cur) wrote = true; sfx.tap(); boards(); if (!pend.size) tick(); } }, n || ""); }))))));
  }
  const ask = (...k) => new Promise(r => top.replaceChildren(...k.map(x => typeof x === "function" ? x(r) : x)));
  const B = (t, s, v, cls = "") => r => h("button", { class: "btn " + cls, onclick: () => { sfx.tap(); r(v); } }, t, s && h("small", null, s));
  let end = false;
  for (let i = 0; !end; i++) {
    cur = ps[i % ps.length]; rows = ""; pend = new Set(); boards();
    const c = await new Promise(r => top.replaceChildren(h("h2", null, `${cur.name}, welche Würfel?`), h("div", { class: "row", style: { width: "100%" } }, B("1", "Orange", "o")(r), B("1", "Lila", "v")(r), B("2", "beide", "ov")(r))));
    [...top.querySelectorAll(".btn")].forEach(q => q.disabled = true);
    let d; const roll = async () => { const ds = [...c].map(k => h("div", { class: "die " + k })), t = h("h2"); top.replaceChildren(h("div", { class: "row" }, ds), t); for (let k = 0; k < 9; k++) { ds.forEach(e => e.textContent = ri(1, 6)); sfx.tick(600); await ctx.wait(55); } d = [...c].map(() => ri(1, 6)); ds.forEach((e, k) => e.textContent = d[k]); val = d.reduce((a, q) => a + q); return ds; };
    let ds = await roll();
    const again = await new Promise(r => top.replaceChildren(h("div", { class: "row" }, ds, h("h2", { style: { fontSize: "44px" } }, "= " + val)), h("div", { class: "row", style: { width: "100%" } }, B("Nehmen", "", false)(r), B("Neu würfeln", "Risiko: passt er dir nicht, −5", true, "red")(r))));
    if (again) ds = await roll();
    rows = c; pend = new Set(ps.filter(p => [...c].some(r => [0, 1, 2, 3, 4].some(k => fits(p, r, k, val))))); wrote = false; boards();
    await new Promise(r => { tick = r; top.replaceChildren(h("div", { class: "row" }, ds, h("h2", { style: { fontSize: "44px" } }, "= " + val)), h("p", { class: "sm" }, pend.size ? `Alle dürfen eintragen, nur ${cur.name} muss.` : "Passt bei keinem."), h("button", { class: "btn sec", style: { padding: "10px 24px" }, onclick: r }, "Fertig")); if (!pend.size) ctx.wait(1100).then(r); });
    if (!wrote) { b.get(cur).x++; sfx.bad(); rows = ""; boards(); await ctx.toast(`Fehlwurf ${cur.name}: −5`, "bad", 1000); }
    end = ps.some(p => full(b.get(p).o) || full(b.get(p).v) || b.get(p).x >= 3);
  }
  rows = ""; boards(); await ctx.toast("Schluss!", "gold", 1500);
  return { ranking: rankBy(ps, pts), detail: Object.fromEntries(ps.map(p => [p.id, pts(p) + " Punkte"])) };
}
