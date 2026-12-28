import { h, shuffle } from "../core.js";
import { av } from "../bild.js";
import { hotseat } from "../tisch.js";
export const boards = { ice: (b, { P, cells, tap }) => { const pos = b.pos || {}, js = Object.values(b.js || {}); return h("div", { class: "ice", style: { gridTemplateColumns: `repeat(${b.w},1fr)` } }, Object.values(b.tile).map((t, i) => { const id = Object.keys(pos).find(k => pos[k] === i), can = cells?.has(i); return h("button", { class: `${t === "ok" ? "" : t} ${can ? (b.m === "hit" ? "hit" : js.includes(i) ? "jump" : "go") : ""}`, onclick: () => can && tap(i) }, id && (e => { if (id === b.cur) e.style.boxShadow = "0 0 0 4px #ff6a13"; return e; })(av(P(id)))); })); } };
export async function script(T) {
  const ps = T.ps, [W, H] = ps.length === 2 ? [5, 6] : [6, 7], id = (x, y) => y * W + x, at = { 2: [[2, 0], [2, 5]], 3: [[0, 0], [5, 0], [2, 6]], 4: [[0, 0], [5, 0], [5, 6], [0, 6]], 5: [[0, 0], [5, 0], [5, 6], [0, 6], [3, 3]], 6: [[0, 0], [3, 0], [5, 2], [5, 6], [2, 6], [0, 4]] }[ps.length], pos = new Map(ps.map((p, i) => [p, at[i]])), jump = new Map(ps.map(p => [p, true])), out = [];
  const tile = Array(W * H).fill("ok"); shuffle(tile.map((_, i) => i).filter(i => !at.some(a => id(...a) === i))).slice(0, ps.length === 2 ? 5 : 8).forEach(i => tile[i] = "thin");
  const alive = () => ps.filter(p => !out.includes(p)), who = i => alive().find(p => id(...pos.get(p)) === i), free = (x, y) => x >= 0 && y >= 0 && x < W && y < H && tile[id(x, y)] !== "gone" && !who(id(x, y));
  const moves = p => { const [x, y] = pos.get(p), a = [], j = []; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (dx || dy) { if (free(x + dx, y + dy)) a.push(id(x + dx, y + dy)); else if (jump.get(p) && free(x + 2 * dx, y + 2 * dy)) j.push(id(x + 2 * dx, y + 2 * dy)); } return { a, j }; };
  let cur = ps[0]; const draw = (title, x = {}) => { const { m, js, ...r } = x; T.score(p => ({ v: out.includes(p) ? "tot" : jump.get(p) ? "sprung" : "·", on: p === cur, out: out.includes(p) })); T.scene({ title, ...r, board: { t: "ice", w: W, tile: [...tile], cur: cur.id, m, js, pos: Object.fromEntries(alive().map(p => [p.id, id(...pos.get(p))])) } }); };
  let zug = 0; while (alive().length > 1) {
    if (ps.length > 3 && zug && zug % alive().length === 0) { const f = shuffle(tile.map((t, i) => i).filter(i => tile[i] !== "gone" && !who(i))).slice(0, ps.length - 2); f.forEach(i => tile[i] = "gone"); draw("Die Flut kommt!", { sfx: "bad" }); await T.wait(1100); } zug++;
    const al = alive(), nx = al[(al.indexOf(cur) + 1) % al.length], m = moves(cur); let dead = false;
    if (!m.a.length && !m.j.length) { dead = true; draw(`${cur.name} sitzt fest!`, { sfx: "bad" }); await T.wait(1700); }
    else {
      draw(`${cur.name} zieht${m.j.length ? " oder springt" : ""}`, { js: m.j }); const i = await T.ask(cur, { cells: [...m.a, ...m.j] }), j = m.j.includes(i); pos.set(cur, [i % W, Math.floor(i / W)]); if (j) jump.set(cur, false);
      if (tile[i] === "thin") { draw("Schlick! Hält das?", { sfx: "tap" }); await T.wait(1100); if (Math.random() < 1 / 3) { tile[i] = "gone"; dead = true; } else { tile[i] = "ok"; if (!j && !jump.get(cur)) jump.set(cur, true); } draw(dead ? `${cur.name} steckt im Schlick!` : "Hält! Sprung aufgeladen", { sfx: dead ? "crack" : "good" }); await T.wait(1300); }
      if (!dead) { draw(`${cur.name} flutet ein Feld`, { m: "hit" }); const k = await T.ask(cur, { cells: tile.map((t, i) => i).filter(i => tile[i] !== "gone" && !who(i)) }); tile[k] = "gone"; draw("Platsch!", { sfx: "crack" }); await T.wait(450); }
    }
    if (dead) out.unshift(cur); cur = nx;
  }
  const w = alive()[0]; draw(`${w.name} steht noch!`); await T.wait(1200); return { ranking: [[w.id], ...out.map(p => [p.id])], detail: { [w.id]: "hat noch trockene Füße" } };
}
export const play = hotseat(script, { boards });
