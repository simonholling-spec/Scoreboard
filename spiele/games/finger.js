import { h, sfx, ri, rankBy } from "../core.js";
const POS = { 2: [[50, 86], [50, 14]], 3: [[24, 86], [76, 86], [50, 14]], 4: [[22, 87], [78, 87], [78, 13], [22, 13]], 5: [[22, 87], [78, 87], [82, 15], [50, 27], [18, 15]] };
export async function play(ctx) {
  const ps = ctx.players, ROUNDS = 4, pts = Object.fromEntries(ps.map(p => [p.id, 0])), pos = POS[ps.length];
  const z = ps.map((p, i) => { const e = h("div", { class: "fz", style: { "--c": p.color, left: pos[i][0] + "%", top: pos[i][1] + "%", transform: pos[i][1] < 50 ? "rotate(180deg)" : "" } }); return { p, e, id: null, st: "" }; });
  const big = h("div", { class: "disp" }), sub = h("div", { style: { fontWeight: 700 } }), die = h("div", { class: "die", style: { background: "#fff4dc", marginBottom: "6px" } }), pot = h("div", { class: "pot" }, die, big, sub);
  const area = h("div", { style: { position: "absolute", inset: 0, touchAction: "none" } }, ...z.map(q => q.e), pot); ctx.root.append(area);
  let live = false, val = 0, mult = 1, round = 0;
  const show = () => ctx.scores(ps.map(p => ({ p, v: pts[p.id] })));
  const draw = q => { q.e.className = "fz " + (q.st || (q.id !== null ? "on" : "")); q.e.replaceChildren(h("span", null, h("span", { style: { fontSize: "30px", display: "block" } }, q.p.emoji), q.txt || q.p.name)); };
  const holding = () => z.filter(q => q.id !== null && !q.st);
  ctx.listen(area, "pointerdown", e => {
    e.preventDefault(); if (live) return; const b = area.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    const q = z.filter(q => q.id === null).map((q) => { const i = z.indexOf(q); return [Math.hypot(x - pos[i][0] / 100 * b.width, y - pos[i][1] / 100 * b.height), q]; }).sort((a, c) => a[0] - c[0])[0];
    if (q && q[0] < 105) { q[1].id = e.pointerId; draw(q[1]); sfx.tap(); }
  });
  const up = e => {
    const q = z.find(q => q.id === e.pointerId); if (!q) return; q.id = null;
    if (live && !q.st) { const last = holding().length === 0 && ps.length > 1, w = (val + (last ? 5 : 0)) * mult; q.st = "safe"; q.txt = `+${w}`; pts[q.p.id] += w; sfx.coin(); show(); }
    draw(q);
  };
  ctx.listen(window, "pointerup", up); ctx.listen(window, "pointercancel", up);
  ctx.listen(area, "touchstart", e => e.preventDefault(), { passive: false }); ctx.listen(area, "contextmenu", e => e.preventDefault());
  show();
  for (round = 1; round <= ROUNDS; round++) {
    mult = round === ROUNDS ? 2 : 1; val = 0; live = false; z.forEach(q => { q.st = ""; q.txt = ""; draw(q); });
    die.style.visibility = "hidden"; big.style.fontSize = "34px"; big.textContent = round === ROUNDS ? "Finale: doppelt!" : `Runde ${round}`; sub.textContent = "Alle Finger drauf";
    for (;;) { while (holding().length < ps.length) await ctx.wait(60); let ok = true; for (const c of [3, 2, 1]) { sub.textContent = `Los in ${c}`; sfx.tick(); await ctx.wait(550); if (holding().length < ps.length) { ok = false; sub.textContent = "Alle Finger drauf"; break; } } if (ok) break; }
    live = true; big.style.fontSize = ""; die.style.visibility = ""; big.textContent = 0; let n = 0;
    while (holding().length) {
      sub.textContent = n && (n + 1) % 4 === 0 ? "Gleich wird verdoppelt!" : n ? "Loslassen sichert" : "Erster Wurf ist sicher"; const wait = Math.max(850, 1500 - n * 80);
      for (let i = 0; i < 6; i++) { await ctx.wait(wait / 6); die.textContent = ri(2, 6); sfx.tick(500 + n * 60); }
      if (!holding().length) break; n++; const w = n === 1 ? ri(2, 6) : ri(1, 6);
      if (w === 1) {
        die.textContent = "💀"; big.textContent = "0"; sub.textContent = "Erwischt! −10"; sfx.boom();
        for (const q of holding()) { q.st = "rip"; const m = 10 * mult; q.txt = `−${m}`; pts[q.p.id] -= m; draw(q); } sub.textContent = `Erwischt! −${10 * mult}`; show(); break;
      }
      die.textContent = w; val += w; if (n % 4 === 0) { val *= 2; sfx.good(); } big.textContent = val * mult; await ctx.wait(500);
    }
    live = false; await ctx.wait(2000);
  }
  return { ranking: rankBy(ps, p => pts[p.id]), detail: Object.fromEntries(ps.map(p => [p.id, pts[p.id] + " Punkte"])) };
}
