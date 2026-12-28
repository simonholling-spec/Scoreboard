import { h, sfx, rnd, clamp } from "../core.js";
import { bild, paint } from "../bild.js";
export async function play(ctx) {
  const ps = ctx.players, life = ps.length >= 5 ? 1 : 2, st = new Map(ps.map(p => [p, { l: life, c: 0 }])), out = [];
  let tilt = { x: 0, y: 0 }, sensor = false;
  // iPhone fragt beim ersten Mal nach dem Bewegungssensor – das geht nur direkt aus einem Tipp heraus.
  await new Promise(r => {
    const o = ctx.overlay("", ctx.big("tablett"), h("h2", null, "Handy flach halten"), h("p", null, "Wie ein Tablett, Display nach oben. Falls gefragt wird: Bewegungssensor erlauben."),
      h("button", { class: "btn", onclick: async () => { try { if (window.DeviceOrientationEvent?.requestPermission) await DeviceOrientationEvent.requestPermission(); } catch {} o.remove(); r(); } }, "Tablett nehmen"));
  });
  ctx.listen(window, "deviceorientation", e => { if (e.beta == null) return; sensor = true; const b = clamp(e.beta, -90, 90) * Math.PI / 180, c = clamp(e.gamma, -90, 90) * Math.PI / 180; tilt = { x: Math.sin(c) * Math.cos(b), y: Math.sin(b) }; });
  const cv = ctx.canvas(), { g, W, H } = cv, C = { x: 200, y: H / 2, r: Math.min(185, H * .4) };
  // Ohne Sensor (z. B. am Rechner): Finger ziehen kippt das Tablett.
  let drag = null; cv.on("pointerdown", (x, y) => drag = [x, y]); cv.on("pointermove", (x, y) => { if (!sensor && drag) tilt = { x: clamp((x - drag[0]) / 300, -.6, .6), y: clamp((y - drag[1]) / 300, -.6, .6) }; }); cv.on("pointerup", () => { drag = null; if (!sensor) tilt = { x: 0, y: 0 }; });
  const alive = () => ps.filter(p => st.get(p).l > 0), show = c => ctx.scores(ps.map(p => { const s = st.get(p); return { p, v: s.l ? ["●".repeat(s.l), ...Array.from({ length: s.c }, () => bild("muenze", 15))] : "tot", on: p === c, out: !s.l }; }));
  let gl = [], coin = null, cur = ps[0], phase = "", left = 0, spilled = false, run = false, grip = 0;
  const put = () => { const a = rnd(0, 6.3), r = rnd(0, 40); gl.push({ x: C.x + Math.cos(a) * r, y: C.y + Math.sin(a) * r, vx: 0, vy: 0, r: 25 }); };
  const newCoin = () => { const a = rnd(0, 6.3), r = C.r * rnd(.55, .8); coin = { x: C.x + Math.cos(a) * r, y: C.y + Math.sin(a) * r }; };
  ctx.loop((dt, t) => {
    if (run && !spilled) {
      for (const b of gl) {
        const dead = Math.hypot(tilt.x, tilt.y) < .025 ? 0 : 1; b.vx += tilt.x * dead * grip * dt; b.vy += tilt.y * dead * grip * dt; const f = Math.exp(-dt * .9); b.vx *= f; b.vy *= f; b.x += b.vx * dt; b.y += b.vy * dt;
        if (Math.hypot(b.x - C.x, b.y - C.y) > C.r - 6) { spilled = true; b.fall = 1; sfx.crack(); }
        if (coin && Math.hypot(b.x - coin.x, b.y - coin.y) < 36) { coin = null; const s = st.get(cur); if (++s.c >= 3) { s.c = 0; s.l++; sfx.fanfare(); ctx.toast("Extra-Leben!", "gold", 900); } else sfx.coin(); show(cur); }
      }
      for (let i = 0; i < gl.length; i++) for (let j = i + 1; j < gl.length; j++) { const a = gl[i], b = gl[j], dx = b.x - a.x, dy = b.y - a.y, m = Math.hypot(dx, dy) || .1, o = a.r + b.r - m; if (o > 0) { const nx = dx / m, ny = dy / m, v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; a.x -= nx * o / 2; a.y -= ny * o / 2; b.x += nx * o / 2; b.y += ny * o / 2; if (v > 0) { a.vx -= v * nx * .9; a.vy -= v * ny * .9; b.vx += v * nx * .9; b.vy += v * ny * .9; sfx.hit(v / 300); } } }
    }
    g.fillStyle = cur.color; g.fillRect(0, 0, W, H); g.fillStyle = "rgba(0,0,0,.3)"; g.beginPath(); g.arc(C.x + 5, C.y + 10, C.r, 0, 7); g.fill();
    g.fillStyle = "#fbfdfc"; g.beginPath(); g.arc(C.x, C.y, C.r, 0, 7); g.fill(); g.strokeStyle = "#14347c"; g.lineWidth = 9; g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(C.x, C.y, C.r - 13, 0, 7); g.stroke(); g.globalAlpha = .16; paint(g, "windmuehle", C.x, C.y, C.r * 1.1); g.globalAlpha = 1; g.strokeStyle = "rgba(20,52,124,.12)"; g.lineWidth = 2; for (const q of [.3, .6]) { g.beginPath(); g.arc(C.x, C.y, C.r * q, 0, 7); g.stroke(); }
    if (coin) { paint(g, "muenze", coin.x, coin.y + Math.sin(t / 200) * 3, 38); }
    for (const b of gl) { g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.arc(b.x + 4, b.y + 6, b.r, 0, 7); g.fill(); g.fillStyle = "#ffb52b"; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); g.fillStyle = "#fffaf0"; g.beginPath(); g.arc(b.x - tilt.x * 14, b.y - tilt.y * 14, b.r - 5, 0, 7); g.fill(); g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 3; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.stroke(); }
    g.textBaseline = "alphabetic"; g.textAlign = "center"; g.fillStyle = "#0b1f4d"; g.font = `${phase.length > 26 ? 21 : 30}px Sansita`; g.fillText(phase, 200, Math.max(40, C.y - C.r - 26)); if (run) { g.font = "46px Sansita"; g.fillText(Math.ceil(left), 200, Math.min(H - 14, C.y + C.r + 52)); }
  });
  while (alive().length > 1) {
    show(cur); gl = []; put(); coin = null; spilled = false; run = false; grip = 520; phase = "";
    await ctx.handoff(cur, "Handy flach nehmen. Münzen einsammeln bringt Extra-Leben, liegt aber am Rand.", "Ich halte"); 
    phase = "Ganz ruhig …"; await ctx.wait(900); run = true; let turns = 0;
    while (!spilled) {
      phase = cur.name; if (!coin) newCoin(); show(cur); left = Math.max(3, 5 - turns * .15);
      const tickDown = async () => { while (left > 0 && !spilled) { await ctx.wait(100); left -= .1; } };
      await tickDown(); if (spilled) break;
      const al = alive(), nx = al[(al.indexOf(cur) + 1) % al.length]; phase = `Rüber zu ${nx.name}! ${cur.name} haftet noch`; sfx.good(); left = 3; await tickDown(); if (spilled) break;
      cur = nx; sfx.tap(); turns++; grip += 45; if (turns % 3 === 0 && gl.length < 4) put();
    }
    const s = st.get(cur); s.l--; const loser = cur; sfx.bad(); show(cur); if (!s.l) out.unshift([cur.id]);
    await ctx.toast(s.l ? `${loser.name} verschüttet!` : `${loser.name} ist raus!`, "bad", 1600);
    if (!s.l) { const i = ps.indexOf(cur); cur = [...ps.slice(i + 1), ...ps.slice(0, i)].find(p => st.get(p).l > 0); }
  }
  const w = alive()[0]; return { ranking: [[w.id], ...out], detail: { [w.id]: "trocken geblieben" } };
}
