import { h, sfx, ri, pick, rankBy } from "../core.js";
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

// Eigene Handys: jeder sieht seine Reihen groß, die der anderen klein.
const FIT = (b, r, i, n) => { const a = b[r], o = b[r === "o" ? "v" : "o"]; return !a[i] && o[i] !== n && a.every((q, j) => !q || (j < i ? q < n : q > n)); };
export const boards = { rows: (b, { P, me, cells, tap }) => h("div", { class: "rws" }, Object.keys(b.b).sort((x, y) => (y === me) - (x === me)).map(id => { const q = b.b[id], mine = id === me; return h("div", { class: "bd", style: { "--c": P(id)?.color, "--rh": mine ? "46px" : "24px" } }, h("header", null, h("span", null, `${P(id)?.emoji} ${mine ? "Du" : P(id)?.name}${id === b.cur ? (mine ? " würfelst" : " würfelt") : ""}`), h("span", null, `${q.p} Pkt ${"✖".repeat(q.x || 0)}`)), ["o", "v"].map(r => h("div", { class: "r" }, Object.values(q[r]).map((n, i) => { const can = mine && cells?.has(r + i); return h("button", { class: `${r} ${n ? "f" : ""} ${can ? "can" : ""} ${i === 2 ? "gs" : ""}`, onclick: () => can && tap(r + i) }, n || ""); })))); })) };
export async function script(T) {
  const ps = T.ps, b = new Map(ps.map(p => [p, { o: Array(5).fill(0), v: Array(5).fill(0), x: 0 }])), full = a => a.every(Boolean), pts = p => { const q = b.get(p); let s = -5 * q.x; for (const r of ["o", "v"]) s += full(q[r]) ? q[r][4] : q[r].filter(Boolean).length; return s + (q.o[2] && q.v[2] ? 6 : 0); };
  let cur, end = false; const sc = x => { T.score(p => ({ v: pts(p), on: p === cur })); T.scene({ ...x, board: { t: "rows", cur: cur.id, b: Object.fromEntries(ps.map(p => [p.id, { ...structuredClone(b.get(p)), p: pts(p) }])) } }); }, cellsOf = (p, c, n) => [...c].flatMap(r => [0, 1, 2, 3, 4].filter(i => FIT(b.get(p), r, i, n)).map(i => r + i));
  for (let i = 0; !end; i++) {
    cur = ps[i % ps.length]; sc({ title: `${cur.name} ist dran` }); const c = await T.ask(cur, { title: "Welche Würfel?", opts: [{ t: "1 Orange", v: "o", c: "#ff9a3b" }, { t: "1 Lila", v: "v", c: "#b99bff" }, { t: "2, beide Farben", v: "ov" }] });
    let val, ds; const roll = async () => { ds = [...c].map(k => ({ k, v: ri(1, 6) })); val = ds.reduce((a, q) => a + q.v, 0); sc({ dice: ds.map(d => ({ ...d, v: "?" })), title: "Würfelt …", sfx: "tap" }); await T.wait(700); sc({ dice: ds, sum: val, sfx: "tap" }); }; await roll();
    if (await T.ask(cur, { auto: false, bot: () => !cellsOf(cur, c, val).length, opts: [{ t: `Die ${val} nehmen`, v: false }, { t: "Neu würfeln", s: "Risiko: passt er dir nicht, −5", v: true, cls: "red" }] })) await roll();
    const who = ps.filter(p => cellsOf(p, c, val).length); sc({ dice: ds, sum: val, text: who.length ? `Alle dürfen eintragen, nur ${cur.name} muss.` : "Passt bei keinem." }); let wrote = false;
    await T.all(who, p => { const cells = cellsOf(p, c, val); return { cells, w: "pass", auto: "x", bot: () => pick(cells) }; }, (p, v) => { if (typeof v !== "string" || !cellsOf(p, c, val).includes(v)) return; b.get(p)[v[0]][+v[1]] = val; if (p === cur) wrote = true; sc({ dice: ds, sum: val, text: "Eintragen oder passen." }); });
    if (!who.length) await T.wait(1200); if (!wrote) { b.get(cur).x++; sc({ title: `Fehlwurf ${cur.name}: −5`, sfx: "bad" }); await T.wait(1500); } end = ps.some(p => full(b.get(p).o) || full(b.get(p).v) || b.get(p).x >= 3);
  }
  sc({ title: "Schluss!" }); await T.wait(2500); return { ranking: rankBy(ps, pts), detail: Object.fromEntries(ps.map(p => [p.id, pts(p) + " Punkte"])) };
}
export const widgets = { pass: (q, done) => h("button", { class: "btn sec", onclick: () => done("x") }, "Passen") };
