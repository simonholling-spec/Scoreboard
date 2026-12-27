import { h, sfx, shuffle } from "../core.js";
export async function play(ctx) {
  const ps = ctx.players, N = ps.length === 2 ? [5, 6] : [6, 7], [CW, RH] = N, id = (x, y) => y * CW + x;
  const at = { 2: [[2, 0], [2, 5]], 3: [[0, 0], [5, 0], [2, 6]], 4: [[0, 0], [5, 0], [5, 6], [0, 6]] }[ps.length], pos = new Map(ps.map((p, i) => [p, at[i]])), jump = new Map(ps.map(p => [p, true])), out = [];
  const tile = Array(CW * RH).fill("ok"); shuffle(tile.map((_, i) => i).filter(i => !at.some(a => id(...a) === i))).slice(0, ps.length === 2 ? 5 : 8).forEach(i => tile[i] = "thin");
  const head = h("h2", { style: { fontSize: "27px", minHeight: "60px", display: "grid", placeItems: "center" } }), grid = h("div", { class: "ice", style: { gridTemplateColumns: `repeat(${CW},1fr)` } }); ctx.root.append(h("div", { class: "mid", style: { gap: "8px", padding: "4px 14px 14px" } }, head, grid));
  const alive = () => ps.filter(p => !out.includes(p)), who = i => alive().find(p => id(...pos.get(p)) === i);
  let cur = ps[0], mode = "", res = null;
  const free = (x, y) => x >= 0 && y >= 0 && x < CW && y < RH && tile[id(x, y)] !== "gone" && !who(id(x, y));
  const moves = p => { const [x, y] = pos.get(p), a = [], j = []; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (dx || dy) { if (free(x + dx, y + dy)) a.push(id(x + dx, y + dy)); else if (jump.get(p) && free(x + 2 * dx, y + 2 * dy)) j.push(id(x + 2 * dx, y + 2 * dy)); } return { a, j }; };
  function draw() {
    const m = mode === "move" ? moves(cur) : { a: [], j: [] };
    grid.replaceChildren(...tile.map((t, i) => { const p = who(i), hit = mode === "hit" && t !== "gone" && !p;
      return h("button", { class: `${t === "ok" ? "" : t} ${m.a.includes(i) ? "go" : ""} ${m.j.includes(i) ? "jump" : ""} ${hit ? "hit" : ""}`, onclick: () => { if (res && (m.a.includes(i) || m.j.includes(i) || hit)) { const r = res; res = null; r([i, m.j.includes(i)]); } } }, p && h("span", { class: "av", style: { background: p.color, boxShadow: p === cur ? "0 0 0 4px #1c1511" : "" } }, p.emoji)); }));
    ctx.scores(ps.map(p => ({ p, v: out.includes(p) ? "💀" : jump.get(p) ? "🦘" : "·", on: p === cur, out: out.includes(p) })));
  }
  const tap = () => new Promise(r => { res = r; draw(); });
  while (alive().length > 1) {
    const al = alive(), nx = al[(al.indexOf(cur) + 1) % al.length], m = moves(cur); let dead = false;
    if (!m.a.length && !m.j.length) { mode = ""; draw(); dead = true; sfx.bad(); await ctx.toast(`${cur.name} sitzt fest!`, "bad", 1500); }
    else {
      mode = "move"; head.textContent = `${cur.name}: ziehen${m.j.length ? " oder springen" : ""}`; const [i, j] = await tap(); mode = ""; pos.set(cur, [i % CW, Math.floor(i / CW)]); if (j) jump.set(cur, false); sfx.tap(); draw();
      if (tile[i] === "thin") { head.textContent = "Dünnes Eis …"; await ctx.wait(900); if (Math.random() < 1 / 3) { tile[i] = "gone"; dead = true; sfx.crack(); } else { tile[i] = "ok"; if (!j && !jump.get(cur)) jump.set(cur, true); sfx.good(); } draw(); await ctx.toast(dead ? `${cur.name} bricht ein!` : "Hält! Sprung aufgeladen", dead ? "bad" : "gold", 1100); }
      if (!dead) { mode = "hit"; head.textContent = `${cur.name}: ein Feld zerhacken`; const [k] = await tap(); tile[k] = "gone"; sfx.crack(); mode = ""; draw(); await ctx.wait(250); }
    }
    if (dead) out.unshift(cur); cur = nx;
  }
  draw(); const w = alive()[0]; await ctx.wait(500); return { ranking: [[w.id], ...out.map(p => [p.id])], detail: { [w.id]: "steht noch auf der Scholle" } };
}
