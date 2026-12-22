// CircuitBreaker: lightning and sparks, drawn on one canvas over the page. It only runs while something is lit.
'use strict';
const Fx = {
  bolts: [], sparks: [], last: 0,
  calm() { return matchMedia('(prefers-reduced-motion: reduce)').matches; },
  run() {
    if (this.live) return; this.live = true; this.last = performance.now();
    const c = document.getElementById('fx'), g = c.getContext('2d'), k = Math.min(2, devicePixelRatio || 1); c.width = innerWidth * k; c.height = innerHeight * k; c.hidden = false;
    const frame = (now) => {
      const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
      g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight); g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round';
      for (const b of this.bolts) { b.t -= dt; const a = Math.max(0, b.t / b.len); for (const [w, col] of [[14 * b.w, 'rgba(255,150,70,.16)'], [5 * b.w, 'rgba(255,214,140,.55)'], [2 * b.w, '#fffbe6']]) this.path(g, b.pts, w * (0.5 + a / 2), col, a, 7 * b.w); }
      for (const s of this.sparks) { s.t -= dt; s.vy += 900 * dt; g.globalAlpha = Math.max(0, s.t / s.len); g.strokeStyle = '#ffe2a0'; g.lineWidth = 2; g.beginPath(); g.moveTo(s.x, s.y); s.x += s.vx * dt; s.y += s.vy * dt; g.lineTo(s.x - s.vx * 0.02, s.y - s.vy * 0.02); g.stroke(); }
      g.globalAlpha = 1; this.bolts = this.bolts.filter((b) => b.t > 0); this.sparks = this.sparks.filter((s) => s.t > 0);
      if (this.bolts.length || this.sparks.length) requestAnimationFrame(frame); else { this.live = false; g.clearRect(0, 0, innerWidth, innerHeight); c.hidden = true; }
    };
    requestAnimationFrame(frame);
  },
  path(g, pts, w, col, a, jag) {
    g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(...pts[0]);
    for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], n = Math.max(2, Math.hypot(x1 - x0, y1 - y0) / 16 | 0); for (let j = 1; j <= n; j++) { const e = j === n ? 0 : 1; g.lineTo(x0 + (x1 - x0) * j / n + (Math.random() - 0.5) * jag * 2 * e, y0 + (y1 - y0) * j / n + (Math.random() - 0.5) * jag * e); } }
    g.stroke();
  },
  // pts = corner points in page pixels; w = 1 to 4, how strong
  bolt(pts, w = 1, len = 0.55) { if (this.calm()) return; this.bolts.push({ pts, w: 0.7 + w * 0.3, t: len, len }); this.run(); },
  burst(x, y, n = 14) { if (this.calm()) return; for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = 80 + Math.random() * 320, len = 0.3 + Math.random() * 0.5; this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, t: len, len }); } this.run(); }
};
