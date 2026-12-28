// Kleine Physik für rutschende Scheiben (Kronkorken, Säckchen).
export function stepDiscs(ds, dt, {friction = 500, bounce = .92, pins = [], segs = [], onHit} = {}) {
  const n = 4, h = dt / n;
  for (let s = 0; s < n; s++) {
    for (const d of ds) {
      const sp = Math.hypot(d.vx, d.vy);
      if (!sp) continue;
      d.x += d.vx * h; d.y += d.vy * h;
      const k = Math.max(0, sp - (d.fr ?? friction) * h) / sp;
      d.vx *= k; d.vy *= k;
    }
    for (let i = 0; i < ds.length; i++) {
      const a = ds[i];
      for (const p of pins) {
        const dx = a.x - p.x, dy = a.y - p.y, m = Math.hypot(dx, dy) || .01, o = a.r + p.r - m;
        if (o <= 0) continue;
        const nx = dx / m, ny = dy / m, v = a.vx * nx + a.vy * ny;
        a.x += nx * o; a.y += ny * o;
        if (v < 0) { a.vx -= (1 + bounce) * v * nx; a.vy -= (1 + bounce) * v * ny; onHit?.(-v); }
      }
      for (const w of segs) { // Bande oder Balken: x1,y1 bis x2,y2 mit Dicke r, optional sich drehend (om um cx,cy)
        const ex = w.x2 - w.x1, ey = w.y2 - w.y1, q = Math.max(0, Math.min(1, ((a.x - w.x1) * ex + (a.y - w.y1) * ey) / (ex * ex + ey * ey || 1))), px = w.x1 + ex * q, py = w.y1 + ey * q, dx = a.x - px, dy = a.y - py, m = Math.hypot(dx, dy) || .01, o = a.r + w.r - m;
        if (o <= 0) continue;
        const nx = dx / m, ny = dy / m, sx = w.om ? -w.om * (py - w.cy) : 0, sy = w.om ? w.om * (px - w.cx) : 0, v = (a.vx - sx) * nx + (a.vy - sy) * ny, e = w.b ?? .72;
        a.x += nx * o; a.y += ny * o;
        if (v < 0) { a.vx -= (1 + e) * v * nx; a.vy -= (1 + e) * v * ny; onHit?.(-v); }
      }
      for (let j = i + 1; j < ds.length; j++) {
        const b = ds[j], dx = b.x - a.x, dy = b.y - a.y, m = Math.hypot(dx, dy) || .01, o = a.r + b.r - m;
        if (o <= 0) continue;
        const nx = dx / m, ny = dy / m, v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        a.x -= nx * o / 2; a.y -= ny * o / 2; b.x += nx * o / 2; b.y += ny * o / 2;
        if (v > 0) { const q = (1 + bounce) / 2 * v; a.vx -= q * nx; a.vy -= q * ny; b.vx += q * nx; b.vy += q * ny; onHit?.(v); }
      }
    }
  }
}
export const moving = ds => ds.some(d => Math.hypot(d.vx, d.vy) > 3);
// Wischgeste: liefert die Geschwindigkeit der letzten ~110 ms in logischen Pixeln pro Sekunde.
export function flick(cv, start, done) {
  let id = null, pts = [];
  cv.on("pointerdown", (x, y, e) => { if (id === null && start(x, y)) { id = e.pointerId; pts = [[x, y, e.timeStamp]]; } });
  cv.on("pointermove", (x, y, e) => { if (e.pointerId === id) pts.push([x, y, e.timeStamp]); });
  const up = (x, y, e) => {
    if (e.pointerId !== id) return;
    id = null; pts.push([x, y, e.timeStamp]);
    const l = pts[pts.length - 1], f = pts.find(p => l[2] - p[2] <= 110) || pts[0], t = Math.max(16, l[2] - f[2]) / 1000;
    const vx = (l[0] - f[0]) / t, vy = (l[1] - f[1]) / t;
    if (Math.hypot(l[0] - pts[0][0], l[1] - pts[0][1]) > 18 && Math.hypot(vx, vy) > 90) done(vx, vy);
  };
  cv.on("pointerup", up); cv.on("pointercancel", (x, y, e) => { if (e.pointerId === id) id = null; });
}
