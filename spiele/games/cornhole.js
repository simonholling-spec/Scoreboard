import { sfx, rnd, clamp, rankBy } from "../core.js";
import { stepDiscs, moving, flick } from "../discs.js";
export async function play(ctx) {
  const ps = ctx.players, cv = ctx.canvas(), { g, W, H } = cv, THROWS = ps.length <= 3 ? 4 : 3;
  const B = { x: 118, y: H * .13, w: 164, h: Math.min(290, H * .44) }, hole = { x: 200, y: B.y + 62, r: 25 }, S = { x: 200, y: H - 70 };
  const extra = Object.fromEntries(ps.map(p => [p.id, 0]));
  let bags = [], fly = null, ready = null, wind = 0, pop = [], turnP = ps[0], resolve;
  const on = b => b.x > B.x && b.x < B.x + B.w && b.y > B.y && b.y < B.y + B.h;
  const pts = p => extra[p.id] + bags.filter(b => b.p === p && on(b)).reduce((a, b) => a + (b.gold ? 2 : 1), 0);
  const show = () => ctx.scores(ps.map(p => ({ p, v: pts(p), on: p === turnP })));
  const say = (t, x, y, c = "#fff4dc") => pop.push({ t, x, y, c, a: 1.3 });
  flick(cv, () => !!ready, (vx, vy) => {
    if (!ready || vy > -80) return;
    const sp = Math.hypot(vx, vy), dist = (S.y - hole.y) * clamp(.42 + sp / 1700 * .5, .42, 1.45), a = Math.atan2(vx, -vy) * .85;
    fly = { ...ready, t: 0, T: .75, x0: S.x, y0: S.y, tx: S.x + Math.sin(a) * dist, ty: S.y - Math.cos(a) * dist, w: wind * 9, rot: rnd(-4, 4) };
    ready = null; sfx.tap();
  });
  const bag = (x, y, r, b, rot = 0, sh = 0) => {
    g.save(); g.fillStyle = "rgba(0,0,0,.28)"; g.beginPath(); g.ellipse(x + 3 + sh * .3, y + 5 + sh, r, r * .9, 0, 0, 7); g.fill(); g.translate(x, y); g.rotate(rot);
    g.fillStyle = b.gold ? "#ffe27a" : b.p.color; g.strokeStyle = b.gold ? "#b27f00" : "rgba(0,0,0,.35)"; g.lineWidth = 2.5; g.beginPath(); g.roundRect(-r, -r, r * 2, r * 2, r * .4); g.fill(); g.stroke();
    g.rotate(-rot); g.font = `${r * 1.1}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(b.p.emoji, 0, 1); g.restore();
  };
  function settle() { const r = resolve; resolve = null; r?.(); }
  ctx.loop((dt, t) => {
    if (fly) {
      fly.t += dt / fly.T;
      if (fly.t >= 1) {
        const b = { p: fly.p, gold: fly.gold, r: 16, x: fly.tx + fly.w, y: fly.ty, vx: (fly.tx - fly.x0) * .28 + fly.w * .4, vy: (fly.ty - fly.y0) * .28, rot: fly.rot, live: true };
        fly = null; bags.push(b); sfx.hit(.8);
        if (!on(b)) { b.vx *= .3; b.vy *= .3; }
      }
    }
    if (bags.length) {
      stepDiscs(bags, dt, { friction: 260, bounce: .5, onHit: v => v > 30 && sfx.hit(v / 500) });
      for (const b of [...bags]) {
        if (Math.hypot(b.x - hole.x, b.y - hole.y) < hole.r - 3 && Math.hypot(b.vx, b.vy) < 330) {
          bags.splice(bags.indexOf(b), 1); extra[b.p.id] += b.gold ? 6 : 3; say(b.gold ? "GOLD! +6" : "DRIN! +3", hole.x, hole.y, "#ffc531"); sfx.good(); show();
        } else if (!on(b)) {
          if (b.gold) { extra[b.p.id] -= 3; say("−3", b.x, b.y, "#ff6b4a"); } else if (b.live) say("daneben", clamp(b.x, 60, W - 60), clamp(b.y, 40, H - 40));
          bags.splice(bags.indexOf(b), 1); sfx.bad(); show();
        }
      }
    }
    if (resolve && !fly && !ready && !moving(bags)) { bags.forEach(b => { b.vx = b.vy = 0; b.live = false; }); settle(); }
    g.fillStyle = "#e9c477"; g.fillRect(0, 0, W, H); g.fillStyle = "#4fb5c9"; g.fillRect(0, 0, W, H * .075); g.fillStyle = "#fff4dc"; g.fillRect(0, H * .075, W, 5);
    g.fillStyle = "rgba(160,110,40,.16)"; for (let i = 0; i < 40; i++) g.fillRect((i * 97) % W, H * .1 + (i * 61) % (H * .88), 14, 3);
    g.fillStyle = "rgba(0,0,0,.25)"; g.beginPath(); g.roundRect(B.x + 6, B.y + 10, B.w, B.h, 12); g.fill();
    g.fillStyle = "#c4613a"; g.beginPath(); g.roundRect(B.x, B.y, B.w, B.h, 12); g.fill(); g.strokeStyle = "#fff4dc"; g.lineWidth = 5; g.stroke();
    g.fillStyle = "rgba(255,244,220,.2)"; g.beginPath(); g.moveTo(200, hole.y); g.lineTo(B.x + 14, B.y + B.h - 6); g.lineTo(B.x + B.w - 14, B.y + B.h - 6); g.fill();
    g.fillStyle = "#1c1511"; g.beginPath(); g.arc(hole.x, hole.y, hole.r, 0, 7); g.fill(); g.strokeStyle = "#fff4dc"; g.lineWidth = 3; g.stroke();
    for (const b of bags) bag(b.x, b.y, b.r, b, b.rot);
    if (fly) { const k = Math.min(1, fly.t), z = Math.sin(k * Math.PI); bag(fly.x0 + (fly.tx - fly.x0) * k + fly.w * k * k, fly.y0 + (fly.ty - fly.y0) * k - z * 40, 22 - k * 6 + z * 14, fly, fly.rot * k, z * 60); }
    if (ready) {
      const q = Math.sin(t / 220) * 5; bag(S.x, S.y + q, 23, ready);
      g.font = "22px Lilita"; g.textAlign = "center"; g.fillStyle = "#1c1511"; g.fillText(`${ready.p.name}: wisch nach oben`, 200, S.y - 44);
      g.fillStyle = "rgba(28,21,17,.85)"; g.beginPath(); g.roundRect(14, H - 98, 84, 60, 14); g.fill(); g.fillStyle = "#fff4dc"; g.font = "700 12px Figtree"; g.fillText("WIND", 56, H - 80);
      g.font = "21px Lilita"; g.fillText(wind ? (wind > 0 ? "" : "◀ ") + Math.abs(wind) + (wind > 0 ? " ▶" : "") : "still", 56, H - 54);
    }
    pop = pop.filter(p => (p.a -= dt) > 0); for (const p of pop) { g.globalAlpha = Math.min(1, p.a); g.font = "34px Lilita"; g.textAlign = "center"; g.lineWidth = 7; g.strokeStyle = "#1c1511"; g.strokeText(p.t, p.x, p.y - (1.3 - p.a) * 40); g.fillStyle = p.c; g.fillText(p.t, p.x, p.y - (1.3 - p.a) * 40); g.globalAlpha = 1; }
  });
  for (let r = 0; r < THROWS; r++) for (const p of ps) {
    turnP = p; show(); let gold = false;
    if (r === THROWS - 1) gold = await ctx.choice(`${p.name}: letzter Wurf`, "Goldsack werfen?", [{ t: "Goldsack", s: "Loch 6, Brett 2. Daneben oder weggeschubst: −3", v: true }, { t: "Normaler Sack", v: false, cls: "pap" }]);
    wind = Math.round(rnd(-5, 5)); ready = { p, gold };
    await new Promise(k => resolve = k); await ctx.wait(450);
  }
  await ctx.wait(500);
  return { ranking: rankBy(ps, pts), detail: Object.fromEntries(ps.map(p => [p.id, pts(p) + " Punkte"])) };
}
