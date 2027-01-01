// CircuitBreaker: the picture of a finished Daily, made on the phone from the game's own portraits. It shows the day, the points and which
// lamps went out. It never shows a sign or what it meant, and hides the lamps you did not reach: the friend you send it to plays the same three.
'use strict';
const Card = (() => {
  const W = 1080, H = 1350, load = (src) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
  // { day, score, lamps: [{ id, off } or null], streak }. Returns a canvas.
  async function draw({ day, score, lamps, streak = 0 }) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), font = getComputedStyle($('name')).fontFamily; c.width = W; c.height = H;
    const [room, ...faces] = await Promise.all([load('./assets/ui/room.webp'), ...lamps.map((l) => l && load(Table.art(l.id, l.off ? 'rest' : 'calm')))]);
    g.fillStyle = '#050c0e'; g.fillRect(0, 0, W, H); if (room) g.drawImage(room, 0, room.height * 0.1, room.width, room.width * H / W, 0, 0, W, H); g.fillStyle = '#02070a8c'; g.fillRect(0, 0, W, H);
    const text = (s, y, size, color, x = W / 2, weight = 800) => { g.font = `${weight} ${size}px ${font}`; g.fillStyle = color; g.textAlign = 'center'; g.shadowColor = '#000'; g.shadowBlur = 14; g.fillText(s, x, y, W - 80); g.shadowBlur = 0; };
    text('CIRCUIT BREAKER', 130, 104, '#f3ead6'); text(`${T(TEXT.daily)} · ${day.split('-').reverse().join('/')}`, 200, 50, '#ffbe6a', W / 2, 600);
    const w = 400, h = w * 846 / 760, y = 330; faces.forEach((f, i) => {
      const x = W / 2 + (i - 1) * 325, l = lamps[i]; if (l && !l.off) { const s = g.createRadialGradient(x, y + h * 0.45, 0, x, y + h * 0.45, 260); s.addColorStop(0, '#ffa54a80'); s.addColorStop(1, '#ff7a1a00'); g.fillStyle = s; g.fillRect(x - 260, y - 80, 520, 640); }
      if (f) g.drawImage(f, x - w / 2, y, w, h); else text('?', y + h * 0.62, 240, '#4f686d', x);
      if (l) text(l.id, y + h + 62, 58, l.off ? '#8fa5a6' : '#ffbe6a', x); text(l && l.off ? T(TEXT.cardOff) : l ? T(TEXT.cardOn) : '…', y + h + 112, 38, '#c9d6d2', x, 600);
    });
    text(T(TEXT.points, score), 1080, 128, '#ffbe6a'); if (streak > 1) text(T(TEXT.streak, streak), 1150, 46, '#f3ead6', W / 2, 600);
    text(T(TEXT.cardAsk), 1236, 52, '#f3ead6', W / 2, 600); text('ghostofslayer.github.io/CircuitBreaker', 1300, 38, '#c9d6d2', W / 2, 600); return c;
  }
  const file = async (canvas, day) => new File([await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.9))], `circuit-breaker-${day}.jpg`, { type: 'image/jpeg' });
  // Shares the picture where the phone can, and saves it where it cannot. Returns what it did.
  async function send(f, text) {
    if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], text }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return ''; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return 'saved';
  }
  return { draw, file, send };
})();
