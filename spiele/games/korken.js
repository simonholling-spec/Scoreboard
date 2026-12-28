import { h, sfx, rnd, pick } from "../core.js";
import { stepDiscs, moving, flick } from "../discs.js";
import { paint, motiv } from "../bild.js";
// Zwei Seiten, Handy liegt in der Mitte. Seite 0 spielt unten, Seite 1 oben.
export async function play(ctx) {
  const ps = ctx.players, team = ps.length > 2;
  const sides = team ? [ps.filter((_, i) => i % 2 === 0), ps.filter((_, i) => i % 2)] : [[ps[0]], [ps[1]]];
  const cv = ctx.canvas(), { g, W, H } = cv, R = 17, Z = Math.min(48, H * .078), SY = Z * 3 + 30, SHOTS = ps.length === 6 ? 6 : ps.length === 4 ? 6 : 5;
  const bx = rnd(90, W - 90), bonus = [{ x: bx, y: Z * .55 }, { x: W - bx, y: H - Z * .55 }];
  const mid = pick([[[110, 40]], [[200, 0]], [[90, 0], [310, 0]], [[70, 60], [200, 0]], [[140, 35]]]);
  const pins = []; for (const [x, dy] of mid) { pins.push({ x, y: H / 2 - dy, r: 15 }); if (dy || x !== 200 && mid.length === 1) pins.push({ x: W - x, y: H / 2 + dy, r: 15 }); }
  let caps = [], turn = 0, cur = null, lost = [0, 0], done = null, dust = [];
  const zone = (d, side) => { // Punkte, die Seite `side` für diesen Korken bekommt
    const y = side === 0 ? d.y : H - d.y, b = bonus[side];
    if (y >= Z * 3) return 0;
    const v = Math.hypot(d.x - b.x, d.y - b.y) < 20 ? 5 : y < Z ? 3 : y < Z * 2 ? 2 : 1;
    return v * (d.gold ? 2 : 1);
  };
  const pts = s => caps.filter(c => c !== cur).reduce((a, c) => a + zone(c, s), 0) - lost[s];
  const label = s => sides[s].length > 2 ? "Team " + sides[s][0].name : sides[s].map(p => p.name).join(" & ");
  const show = () => ctx.scores(sides.map((t, i) => ({ p: { name: label(i), color: t[0].color }, v: pts(i), on: turn % 2 === i })));
  flick(cv, (x, y) => cur && !done && (turn % 2 ? y < H / 2 : y > H / 2), (vx, vy) => {
    if (!cur) return;
    const s = turn % 2; if (s ? vy < 0 : vy > 0) return;
    const sp = Math.hypot(vx, vy), k = Math.min(sp * .5, 1250) / sp;
    cur.vx = vx * k; cur.vy = vy * k; cur = null; sfx.hit(1);
    done = () => {};
  });
  const text = (t, x, y, size, col, rot) => { g.save(); g.translate(x, y); if (rot) g.rotate(Math.PI); g.font = `${size}px Sansita`; g.fillStyle = col; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, 0, 0); g.restore(); };
  function cap(c) {
    g.save(); g.translate(c.x, c.y); g.fillStyle = "rgba(0,0,0,.25)"; g.beginPath(); g.arc(2, 4, c.r, 0, 7); g.fill();
    g.fillStyle = c.gold ? "#ffd84a" : "#f3efe6"; g.beginPath();
    for (let i = 0; i <= 42; i++) { const a = i / 42 * Math.PI * 2, r = c.r + (i % 2 ? 1.5 : -1.5); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill();
    g.fillStyle = c.p.color; g.beginPath(); g.arc(0, 0, c.r - 4, 0, 7); g.fill();
    if (c.s) g.rotate(Math.PI); g.fillStyle = "#fbfdfc"; g.beginPath(); g.arc(0, 0, c.r - 6.5, 0, 7); g.fill(); paint(g, motiv(c.p.emoji), 0, 0, 18); g.restore();
  }
  ctx.loop((dt, t) => {
    stepDiscs(caps, dt, { friction: 480, pins, onHit: v => v > 40 && sfx.hit(v / 600) });
    for (const c of [...caps]) if (c.x < -R / 2 || c.x > W + R / 2 || c.y < -2 || c.y > H + 2) {
      caps.splice(caps.indexOf(c), 1); if (c.gold) { lost[c.s] += 3; dust.push({ t: "−3", x: c.x < 30 ? 40 : c.x > W - 30 ? W - 40 : c.x, y: c.y < 60 ? 60 : c.y > H - 60 ? H - 60 : c.y, a: 1 }); } sfx.bad(); show();
    }
    g.fillStyle = "#7a4a26"; g.fillRect(0, 0, W, H);
    g.fillStyle = "rgba(0,0,0,.07)"; for (let i = 0; i < 6; i++) g.fillRect(i * 70, 0, 34, H);
    for (const s of [0, 1]) for (let i = 0; i < 3; i++) {
      const y = s ? H - Z * (i + 1) : Z * i; g.fillStyle = ["#ffc531", "#ff9a3b", "#ff6b4a"][i]; g.globalAlpha = .92; g.fillRect(0, y, W, Z - 3); g.globalAlpha = 1;
      text(3 - i, 22, y + Z / 2, 26, "rgba(28,21,17,.75)", s); text(3 - i, W - 22, y + Z / 2, 26, "rgba(28,21,17,.75)", s);
    }
    for (const s of [0, 1]) { const b = bonus[s]; g.fillStyle = "#c2183c"; g.beginPath(); g.arc(b.x, b.y, 21, 0, 7); g.fill(); text("Deine", b.x, b.y - (s ? -6 : 6), 11, "#fff", s); text("Mutter", b.x, b.y + (s ? -5 : 5), 11, "#fff", s); }
    for (const p of pins) { g.fillStyle = "rgba(0,0,0,.3)"; g.beginPath(); g.arc(p.x + 2, p.y + 4, p.r, 0, 7); g.fill(); g.fillStyle = "#2f6b3c"; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); g.fillStyle = "#8fd19a"; g.beginPath(); g.arc(p.x, p.y, 7, 0, 7); g.fill(); }
    caps.forEach(cap);
    if (cur) {
      const s = turn % 2, q = .5 + .5 * Math.sin(t / 180); g.strokeStyle = cur.p.color; g.lineWidth = 4; g.globalAlpha = .4 + q * .6; g.beginPath(); g.arc(cur.x, cur.y, R + 7 + q * 4, 0, 7); g.stroke(); g.globalAlpha = 1;
      text(`${cur.p.name}, schnips!`, W / 2, s ? SY + 48 : H - SY - 48, 22, "#fff4dc", s);
    }
    dust = dust.filter(d => (d.a -= dt * .7) > 0); for (const d of dust) { g.globalAlpha = d.a; text(d.t, d.x, d.y, 40, "#fff"); g.globalAlpha = 1; }
  });
  await ctx.choice("Handy in die Mitte", `Unten: ${sides[0].map(p => p.name).join(", ")}. Oben: ${sides[1].map(p => p.name).join(", ")}. Schnips zur Seite des Gegners. Alles, was dort liegt, zählt für dich.`, [{ t: "Los", v: 1 }]);
  for (turn = 0; turn < SHOTS * 2; turn++) {
    const s = turn % 2, n = Math.floor(turn / 2), p = sides[s][n % sides[s].length];
    let gold = false;
    if (n === SHOTS - 1) gold = await ctx.choice(`${p.name}: letzter Korken`, "Risiko?", [{ t: "Goldkorken", s: "zählt doppelt, vom Tisch: 3 Punkte weg", v: true }, { t: "Normal", v: false, cls: "pap" }], s ? "flip" : "");
    let x = W / 2; const y = s ? SY : H - SY; // Startplatz, notfalls daneben
    for (const o of [0, 40, -40, 80, -80, 120, -120]) if (!caps.some(c => Math.hypot(c.x - W / 2 - o, c.y - y) < R * 2 + 2)) { x = W / 2 + o; break; }
    cur = { x, y, vx: 0, vy: 0, r: R, p, s, gold }; caps.push(cur); done = null; show();
    while (cur) await ctx.wait(50);
    let guard = 0; do await ctx.wait(80); while (moving(caps) && guard++ < 80);
    caps.forEach(c => c.vx = c.vy = 0); show();
  }
  await ctx.wait(500);
  const a = pts(0), b = pts(1), ids = i => sides[i].map(p => p.id), det = {};
  sides.forEach((t, i) => t.forEach(p => det[p.id] = `${i ? b : a} Punkte`));
  return { ranking: a === b ? [ps.map(p => p.id)] : a > b ? [ids(0), ids(1)] : [ids(1), ids(0)], detail: det };
}
