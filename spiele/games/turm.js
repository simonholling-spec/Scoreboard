import { h, sfx, pick, rnd } from "../core.js";
const M = window.Matter;
const KIND = {
  kiste: { w: 86, h: 42, c: "#d98b3a" }, fass: { w: 58, h: 62, c: "#9fb2b8" }, tisch: { w: 118, h: 18, c: "#8a5a34" },
  hocker: { w: 62, h: 44, c: "#c4613a", trap: true }, deckel: { w: 66, h: 14, c: "#fff4dc" }, flasche: { w: 24, h: 74, c: "#2f8a4e" },
};
export async function play(ctx) {
  const ps = ctx.players, cv = ctx.canvas(), { g, W, H } = cv, BY = H - 80, out = [], joker = new Map(ps.map(p => [p, 0]));
  let bodies = [], held = null, base, cam = 0, want = 0, eng, acc = 0, n = 0, fell = false, fast = false, cur = ps[0], msg = "";
  const alive = () => ps.filter(p => !out.includes(p)), show = () => ctx.scores(ps.map(p => ({ p, v: out.includes(p) ? "💀" : joker.get(p) ? "🃏".repeat(joker.get(p)) : "·", on: p === cur, out: out.includes(p) })));
  function world(w) {
    eng = M.Engine.create({ enableSleeping: false, positionIterations: 10, velocityIterations: 8 }); eng.gravity.y = 1;
    base = M.Bodies.rectangle(200, BY + 12, w, 24, { isStatic: true, friction: .9 }); base.w = w; M.Composite.add(eng.world, base); bodies = []; cam = want = 0; n = 0; fell = false;
  }
  const top = () => bodies.reduce((m, b) => Math.min(m, b.bounds.min.y), BY);
  function piece(name) {
    const k = KIND[name], o = { friction: .85, frictionStatic: 1.2, restitution: .02, density: .002, chamfer: { radius: 3 } };
    const b = k.trap ? M.Bodies.trapezoid(0, 0, k.w, k.h, .3, { ...o, chamfer: undefined }) : M.Bodies.rectangle(0, 0, k.w, k.h, o); b.kind = name; b.k = k; b.p = cur; return b;
  }
  function draw(b, x, y, a) {
    const k = b.k; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = k.c; g.strokeStyle = "#1c1511"; g.lineWidth = 3;
    if (k.trap) { const v = b.vertices, c = Math.cos(-b.angle), s = Math.sin(-b.angle); g.beginPath(); for (const q of v) { const dx = q.x - b.position.x, dy = q.y - b.position.y; g.lineTo(dx * c - dy * s, dx * s + dy * c); } g.closePath(); g.fill(); g.stroke(); }
    else { g.beginPath(); g.roundRect(-k.w / 2, -k.h / 2, k.w, k.h, 5); g.fill(); g.stroke(); }
    g.lineWidth = 2; g.beginPath();
    if (b.kind === "kiste") { for (const i of [-1, 0, 1]) { g.fillStyle = "#1c1511"; g.fillRect(i * 24 - 8, -k.h / 2 + 7, 16, 9); } g.fillStyle = b.p.color; g.fillRect(-k.w / 2 + 5, 2, k.w - 10, 12); }
    if (b.kind === "fass") { for (const i of [-.25, .25]) { g.moveTo(-k.w / 2, k.h * i); g.lineTo(k.w / 2, k.h * i); } g.stroke(); g.fillStyle = b.p.color; g.beginPath(); g.arc(0, 0, 10, 0, 7); g.fill(); }
    if (b.kind === "flasche") { g.fillStyle = b.p.color; g.fillRect(-k.w / 2 + 2, -4, k.w - 4, 24); }
    if (b.kind === "deckel" || b.kind === "tisch") { g.fillStyle = b.p.color; g.fillRect(-k.w / 2 + 6, -3, k.w - 12, 6); }
    g.restore();
  }
  const cx = t => 200 + Math.sin(t / (fast ? 330 : Math.max(480, 820 - n * 28))) * 135;
  let now = 0, wantDrop = null;
  cv.on("pointerdown", () => { if (held && wantDrop) { const b = held; held = null; M.Body.setPosition(b, { x: cx(now), y: top() - 150 }); M.Body.setVelocity(b, { x: 0, y: 0 }); M.Composite.add(eng.world, b); bodies.push(b); sfx.tap(); const f = wantDrop; wantDrop = null; f(); } });
  world(200);
  ctx.loop((dt, t) => {
    now = t; acc += dt; while (acc >= 1 / 60) { M.Engine.update(eng, 1000 / 60); acc -= 1 / 60; }
    if (!fell && bodies.some(b => b.position.y > BY + 30)) { fell = true; sfx.boom(); }
    want = Math.max(0, H * .42 - top()); cam += (want - cam) * Math.min(1, dt * 4);
    const night = Math.min(1, cam / 900); g.fillStyle = `rgb(${66 - night * 40},${148 - night * 110},${190 - night * 110})`; g.fillRect(0, 0, W, H);
    g.save(); g.translate(0, cam);
    g.fillStyle = "#ffc531"; g.beginPath(); g.arc(320, 90 - cam * .6, 34, 0, 7); g.fill();
    g.fillStyle = "#0e5a78"; g.fillRect(0, BY + 40, W, H); g.fillStyle = "#1b7a9c"; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(i * 80 + Math.sin(t / 700 + i) * 8, BY + 42, 46, 9, 0, 0, 7); g.fill(); }
    g.fillStyle = "#5b3a20"; g.fillRect(200 - base.w / 2 + 14, BY + 20, 12, 80); g.fillRect(200 + base.w / 2 - 26, BY + 20, 12, 80); g.fillStyle = "#a9713f"; g.strokeStyle = "#1c1511"; g.lineWidth = 3; g.beginPath(); g.roundRect(200 - base.w / 2, BY, base.w, 24, 4); g.fill(); g.stroke();
    for (const b of bodies) draw(b, b.position.x, b.position.y, b.angle);
    if (held) { const x = cx(t), y = top() - 150; g.strokeStyle = "#1c1511"; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y - held.k.h / 2); g.lineTo(x, -cam - 10); g.stroke(); g.strokeStyle = "rgba(255,244,220,.4)"; g.setLineDash([6, 8]); g.beginPath(); g.moveTo(x, y + held.k.h / 2); g.lineTo(x, top()); g.stroke(); g.setLineDash([]); draw(held, x, y, 0); }
    g.restore();
    g.font = "23px Lilita"; g.textAlign = "center"; g.fillStyle = "#fff4dc"; if (msg) g.fillText(msg, 200, 34);
  });
  while (alive().length > 1) {
    show(); msg = `${cur.name}: tippen zum Abstellen`;
    let name = pick(["kiste", "kiste", "fass", "tisch", "hocker", "deckel"]), risk = false, skip = false; fast = false;
    held = piece(name);
    const bar = h("div", { class: "row", style: { position: "absolute", left: "12px", right: "12px", bottom: "10px", zIndex: 5 } });
    const drop = new Promise(r => {
      wantDrop = () => r("drop");
      const rb = h("button", { class: "btn red", style: { padding: "9px" }, onclick: () => { risk = fast = true; held = piece("flasche"); rb.remove(); msg = "Risiko! Flasche, doppeltes Tempo"; sfx.coin(); } }, "Risiko", h("small", null, "Flasche für 1 Joker")); bar.append(rb);
      if (joker.get(cur)) bar.append(h("button", { class: "btn", style: { padding: "9px" }, onclick: () => { skip = true; r("skip"); } }, "Joker", h("small", null, "Aussetzen")));
    });
    ctx.root.append(bar); await drop; bar.remove(); msg = "";
    if (skip) { held = null; wantDrop = null; joker.set(cur, joker.get(cur) - 1); await ctx.toast(`${cur.name} setzt aus`, "gold", 800); }
    else {
      n++; let calm = 0; for (let i = 0; i < 60 && !fell && calm < 5; i++) { await ctx.wait(90); calm = bodies.every(b => b.speed < .12 && Math.abs(b.angularVelocity) < .004) && i > 7 ? calm + 1 : 0; }
      if (!fell && risk) { joker.set(cur, joker.get(cur) + 1); sfx.good(); show(); await ctx.toast("Joker verdient!", "gold", 900); }
    }
    const al = alive(), nx = al[(al.indexOf(cur) + 1) % al.length];
    if (fell) {
      await ctx.wait(700); out.unshift(cur); show(); await ctx.toast(`${cur.name} reißt ihn um!`, "bad", 1500);
      if (alive().length > 1) world(Math.max(110, 200 - out.length * 25));
    }
    cur = nx;
  }
  const w = alive()[0]; return { ranking: [[w.id], ...out.map(p => [p.id])], detail: { [w.id]: "steht noch" } };
}
