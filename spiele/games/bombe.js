import { h, sfx, rnd, ri, pick, shuffle } from "../core.js";
const COL = { ROT: "#e2342d", BLAU: "#2b6fe0", GRÜN: "#1f9d55", LILA: "#8a4fd6" };
// Jede Aufgabe: Titel, Element, ruft ok() oder fail()
const tasks = [
  (ok) => { let n = ri(7, 11), s; const p = h("div", { class: "pad", onpointerdown: () => { sfx.tap(); s.textContent = --n; if (n === 0) ok(); } }, s = h("span", null, n)); return ["Tippen, tippen, tippen!", p]; },
  (ok, fail) => { const not = Math.random() < .4, d = pick([["LINKS", -1, 0], ["RECHTS", 1, 0], ["OBEN", 0, -1], ["UNTEN", 0, 1]]); let x, y;
    const p = h("div", { class: "pad", onpointerdown: e => { x = e.clientX; y = e.clientY; p.setPointerCapture(e.pointerId); }, onpointerup: e => { const a = e.clientX - x, b = e.clientY - y; if (Math.hypot(a, b) < 25) return; const hit = Math.abs(a) > Math.abs(b) ? Math.sign(a) === d[1] && d[1] : Math.sign(b) === d[2] && d[2]; (!!hit !== not) ? ok() : fail(); } }, h("span", null, "👆"));
    return [`Wisch ${not ? "NICHT " : ""}nach ${d[0]}`, p]; },
  (ok, fail) => { let n = 1; return ["Der Reihe nach: 1 bis 6", h("div", { class: "tk" }, shuffle([1, 2, 3, 4, 5, 6]).map(v => h("button", { onpointerdown: e => { if (v === n) { e.currentTarget.classList.add("dn"); sfx.tap(); if (n++ === 6) ok(); } else if (v > n) fail(); } }, v)))]; },
  (ok, fail) => { const ks = Object.keys(COL), w = pick(ks), c = pick(ks.filter(k => k !== w));
    return ["Welche FARBE hat das Wort?", [h("div", { class: "disp", style: { fontSize: "62px", color: COL[c], background: "#fff4dc", padding: "10px 26px", borderRadius: "20px" } }, w), h("div", { class: "tk", style: { gridTemplateColumns: "1fr 1fr" } }, shuffle(ks).map(k => h("button", { style: { aspectRatio: 2.2, fontSize: "24px" }, onpointerdown: () => k === c ? ok() : fail() }, k)))]]; },
  (ok, fail) => { const a = ri(3, 12), b = ri(3, 12), m = Math.random() < .5, r = m ? a + b : a * 2 + b, o = new Set([r]); while (o.size < 3) o.add(r + pick([-10, -3, -2, -1, 1, 2, 3, 10]));
    return [m ? `${a} + ${b} = ?` : `${a} + ${a} + ${b} = ?`, h("div", { class: "tk" }, shuffle([...o]).map(v => h("button", { onpointerdown: () => v === r ? ok() : fail() }, v)))]; },
  (ok, fail) => { const [a, b] = pick([["🍺", "🍻"], ["😀", "😃"], ["🙈", "🙉"], ["🌕", "🌝"], ["🐒", "🦍"], ["🍊", "🍑"], ["⏰", "⏱️"]]), i = ri(0, 11);
    return ["Finde den Ausreißer", h("div", { class: "tk", style: { gridTemplateColumns: "repeat(4,1fr)" } }, Array.from({ length: 12 }, (_, j) => h("button", { onpointerdown: () => j === i ? ok() : fail() }, j === i ? b : a)))]; },
  (ok) => { let id, f, t0; const stop = () => { clearInterval(id); f.style.height = 0; };
    const p = h("div", { class: "pad", onpointerdown: () => { t0 = performance.now(); clearInterval(id); id = setInterval(() => { const k = (performance.now() - t0) / 1600; f.style.height = Math.min(100, k * 100) + "%"; if (k >= 1) { clearInterval(id); ok(); } }, 30); }, onpointerup: stop, onpointercancel: stop, onpointerleave: stop }, f = h("i"), h("span", null, "🫵"));
    return ["Ruhig halten, bis es voll ist", p]; },
];
export async function play(ctx) {
  const ps = ctx.players, life = ps.length >= 4 ? 1 : 2, st = new Map(ps.map(p => [p, { l: life, s: false, u: false }])), out = [];
  const alive = () => ps.filter(p => st.get(p).l > 0), show = c => ctx.scores(ps.map(p => ({ p, v: st.get(p).l ? "♥".repeat(st.get(p).l) + (st.get(p).s ? "🛡️" : "") : "💀", on: p === c, out: !st.get(p).l })));
  let cur = ps[0], boom = false;
  while (alive().length > 1) {
    show(cur);
    await ctx.handoff(cur, "Neue Bombe! Aufgabe lösen, dann sofort weitergeben.", "Zünden");
    const T = rnd(13, 22) + alive().length, t0 = performance.now(); let next = 0, last = null, blown; boom = false;
    const bang = new Promise(r => blown = r);
    const bomb = h("div", { class: "fuse" }, "💣"), box = h("div", { class: "mid", style: { padding: "0", width: "100%", flex: "none", minHeight: "400px" } }), v = h("div", { class: "mid" }, bomb, box);
    ctx.root.append(v);
    const stop = ctx.loop((dt, t) => {
      const e = (performance.now() - t0) / 1000; bomb.style.transform = `scale(${1 + .13 * Math.abs(Math.sin(t / 130))}) rotate(${Math.sin(t / 60) * 5}deg)`;
      if (e > next) { sfx.tick(e % 6 < 1.5 ? 1300 : 850); next = e + (Math.sin(e * .7) > .3 ? .22 : .5); } // Tempo verrät absichtlich nichts
      if (e > T && !boom) { boom = true; blown("boom"); }
    });
    while (!boom) {
      let greedy = false;
      for (;;) { // Aufgabe(n) des aktuellen Spielers
        let ok = false;
        while (!ok && !boom) {
          let done; const res = new Promise(r => done = r); const pool = tasks.filter(t => t !== last); last = pick(pool);
          const [title, el] = last(() => done(true), () => done(false)); box.replaceChildren(h("h2", { style: { fontSize: "29px" } }, title), ...[el].flat());
          const r = await Promise.race([res, bang]); if (r === "boom") break;
          ok = r; if (ok) sfx.good(); else { sfx.bad(); box.replaceChildren(h("h2", null, "Falsch! Neue Aufgabe")); await Promise.race([ctx.wait(700), bang]); }
        }
        if (boom) break;
        if (greedy) { st.get(cur).s = st.get(cur).u = true; show(cur); sfx.coin(); }
        const nx = alive()[(alive().indexOf(cur) + 1) % alive().length];
        let done; const res = new Promise(r => done = r), can = !st.get(cur).u;
        box.replaceChildren(h("h2", { style: { fontSize: "32px" } }, `Gib an ${nx.name}!`),
          h("button", { class: "btn", style: { width: "100%", maxWidth: "340px", fontSize: "30px", padding: "36px 10px", background: nx.color, boxShadow: "0 5px 0 rgba(0,0,0,.4)" }, onpointerup: () => done("pass") }, `${nx.emoji} Hab sie!`, h("small", null, `tippt ${nx.name}`)),
          can && h("button", { class: "btn red", style: { width: "100%", maxWidth: "340px" }, onclick: () => done("more") }, "Zocken", h("small", null, "Extra-Aufgabe für dein Schutzschild (nur einmal)")));
        const r = await Promise.race([res, bang]);
        if (r === "pass") { cur = nx; show(cur); sfx.tap(); break; } if (r === "boom") break; greedy = true;
      }
    }
    stop(); v.remove(); sfx.boom(); const s = st.get(cur);
    const sh = s.s; if (sh) s.s = false; else if (--s.l === 0) out.unshift([cur.id]);
    const loser = cur, i = ps.indexOf(cur); show(cur);
    const o = ctx.overlay("full", h("div", { class: "big" }, "💥"), h("h2", null, sh ? `Schild rettet ${loser.name}!` : s.l ? `${loser.name} verliert ein Leben` : `${loser.name} ist raus!`)); o.style.setProperty("--c", sh ? "#5fdca4" : "#ff5d3b");
    await ctx.wait(1900); o.remove();
    if (!s.l) cur = [...ps.slice(i + 1), ...ps.slice(0, i)].find(p => st.get(p).l > 0);
  }
  const w = alive()[0]; return { ranking: [[w.id], ...out], detail: { [w.id]: "überlebt" } };
}

// Eigene Handys: die Bombe springt von Handy zu Handy, du suchst dir das Opfer aus.
export const widgets = { task: (q, done) => {
  const el = h("div", { class: "col", style: { minHeight: "330px" } }); let last = null, fin = false;
  const next = () => { const t = last = pick(tasks.filter(t => t !== last)); let used = false; const once = f => () => { if (used || fin) return; used = true; f(); }, [title, x] = t(once(() => { fin = true; sfx.good(); done(1); }), once(() => { sfx.bad(); el.replaceChildren(h("h2", null, "Falsch! Neue Aufgabe")); setTimeout(next, 700); })); el.replaceChildren(h("h2", { style: { fontSize: "28px" } }, title), ...[x].flat()); }; next(); return el;
} };
export async function script(T) {
  const ps = T.ps, life = ps.length >= 5 ? 1 : 2, st = new Map(ps.map(p => [p, { l: life, s: false, u: false }])), out = [], alive = () => ps.filter(p => st.get(p).l > 0), show = c => T.score(p => { const s = st.get(p); return { v: s.l ? "♥".repeat(s.l) + (s.s ? "🛡️" : "") : "💀", on: p === c, out: !s.l }; });
  let cur = pick(ps);
  while (alive().length > 1) {
    show(cur); await T.say({ big: "💣", title: "Neue Bombe!", text: `${cur.name} fängt an. Aufgabe lösen, dann weiterwerfen.` }, 2200);
    let boom = false; T.wait(rnd(11, 19) * 1000).then(() => { boom = true; T.cancel(); });
    while (!boom) {
      show(cur); T.scene({ big: "💣", title: `${cur.name} hat die Bombe`, tick: true, sfx: "tap" }); await T.ask(cur, { w: "task", secs: 90, auto: 1, bot: () => 1 }); if (boom) break;
      for (;;) {
        const s = st.get(cur), v = await T.ask(cur, { title: "Wem wirfst du sie zu?", secs: 90, opts: [...alive().filter(p => p !== cur).map(p => ({ t: `${p.emoji} ${p.name}`, v: p, c: p.color })), !s.u && { t: "Zocken", s: "Extra-Aufgabe für ein Schutzschild (nur einmal)", v: "more", cls: "red" }].filter(Boolean) }); if (boom || !v) break;
        if (v !== "more") { cur = v; break; } s.u = true; T.scene({ big: "💣", title: `${cur.name} zockt!`, tick: true }); await T.ask(cur, { w: "task", secs: 90, auto: 1, bot: () => 1 }); if (boom) break; s.s = true; show(cur);
      }
    }
    const s = st.get(cur), sh = s.s; if (sh) s.s = false; else if (--s.l === 0) out.unshift([cur.id]); show(cur);
    await T.say({ big: "💥", title: sh ? `Schild rettet ${cur.name}!` : s.l ? `${cur.name} verliert ein Leben` : `${cur.name} ist raus!`, sfx: "boom" }, 2600); if (!s.l) cur = pick(alive());
  }
  const w = alive()[0]; return { ranking: [[w.id], ...out], detail: { [w.id]: "überlebt" } };
}
