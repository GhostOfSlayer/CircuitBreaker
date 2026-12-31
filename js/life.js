// CircuitBreaker: what makes a lamp look alive while it waits: it looks around, blinks and gets restless as the danger rises.
// None of it is ever a sign. It follows only the danger, which everyone sees, and Math.random; it never knows what the lever
// or the lamp hides, and it stops as soon as the lamp shows a sign, so nothing can be read from it or confused with one.
'use strict';
const Life = (() => {
  // Where the eyes are in each portrait (left, top, width, height in thousandths), as tools/render/eyes.py cut them.
  const EYES = { DIM: [332.9, 257.7, 332.9, 143], FLICK: [296.1, 274.2, 407.9, 137.1], AMPER: [278.9, 254.1, 442.1, 151.3], CAGE: [306.6, 267.1, 388.2, 145.4], VERA: [292.1, 326.2, 415.8, 125.3], TWIN: [143.4, 332.2, 717.1, 125.3], GLINT: [319.7, 293.1, 357.9, 127.7], NIXIE: [335.5, 230.5, 340.8, 147.8], ARC: [302.6, 284.9, 393.4, 131.2], NYX: [343.4, 322.7, 313.2, 99.3] };
  // How restless each one is, and how far its eyes close when it blinks. VERA and NYX keep them almost shut anyway.
  const TEMPER = { DIM: [1.7, 0.08], FLICK: [1.3, 0.12], AMPER: [0.6, 0.15], CAGE: [0.7, 0.15], VERA: [0.6, 0.5], TWIN: [1.2, 0.1], GLINT: [1.1, 0.3], NIXIE: [1, 0.1], ARC: [0.7, 0.2], NYX: [0.5, 0.5] };
  const box = () => $('life'); let id = '', ready = '', rail = 1, on = false, timer = 0, blinkAt = 0;
  const src = (x, p) => `./assets/lamps/${x}-${p}.webp?v=${APP_VERSION}`;
  // The portrait without its eyes is put together here once per lamp, so no second portrait has to be downloaded.
  async function load(x) {
    id = x; ready = ''; box().hidden = true; const e = EYES[x]; if (!e) return; const a = new Image(), b = new Image(); a.src = src(x, 'calm'); b.src = src(x, 'eyes');
    try { await Promise.all([a.decode(), b.decode()]); } catch { return; /* no eyes, no life: the portrait is enough */ } if (id !== x) return;
    const c = document.createElement('canvas'), w = c.width = a.naturalWidth, h = c.height = a.naturalHeight, g = c.getContext('2d'), n = b.naturalHeight / 2, l = Math.round(e[0] * w / 1000), t = Math.round(e[1] * h / 1000);
    g.drawImage(a, 0, 0); g.clearRect(l, t, b.naturalWidth, n); g.drawImage(b, 0, 0, b.naturalWidth, n, l, t, b.naturalWidth, n);
    // Shown as a picture, not as the canvas itself: WebKit (Safari's engine) may leave such a canvas blank, and only the eyes were left.
    const u = await new Promise((r) => c.toBlob((f) => r(f && URL.createObjectURL(f)))), face = new Image(); if (!u) return; face.alt = ''; face.src = u;
    try { await face.decode(); } catch { return; } finally { URL.revokeObjectURL(u); } if (id !== x) return;
    const parts = x === 'TWIN' ? 2 : 1; box().replaceChildren(face, ...Array.from({ length: parts }, (_, i) => { const k = document.createElement('i'); k.style.cssText = `left:${(l + i * b.naturalWidth / parts) / w * 100}%;top:${t / h * 100}%;width:${b.naturalWidth / parts / w * 100}%;height:${n / h * 100}%;background:url("${b.src}") ${i * 100}% 100%/${parts * 100}% 200%`; return k; }));
    ready = x; draw();
  }
  const eyes = () => [...box().querySelectorAll('i')], look = (k, x, y) => { k.style.translate = `${x}% ${y}%`; };
  function draw() { const show = on && ready === id; if (box().hidden === show) box().hidden = !show; clearTimeout(timer); if (show) { box().dataset.rail = rail; tick(); } }
  function blink(k) { const shut = TEMPER[id][1]; k.style.scale = `1 ${shut}`; setTimeout(() => { k.style.scale = ''; }, 110); }
  function tick() {
    const calm = 1 / (TEMPER[id][0] * (0.7 + rail * 0.3)), now = performance.now(), all = eyes(), r = Math.random(), pair = all.length > 1;
    if (now > blinkAt) { blinkAt = now + (2200 + Math.random() * 3600) * calm; blink(all[Math.random() * all.length | 0]); if (pair && r < 0.5) all.forEach(blink); if (rail > 3 && r > 0.6) setTimeout(() => all.forEach(blink), 240); }
    else if (pair && r < 0.3) all.forEach((k, i) => look(k, i ? -3.5 : 3.5, 0)); // they look at each other
    else { const [x, y] = r < 0.45 ? [0, 0] : r < 0.7 ? [0, 7] : [r < 0.85 ? -2.4 : 2.4, Math.random() * 6 - 3]; for (const k of all) look(k, x, y); } // at you, at the lever, aside
    timer = setTimeout(tick, (700 + Math.random() * 1500) * calm);
  }
  return {
    load(x) { if (x !== id || !ready) load(x); },
    // alive = it is calm and shows no sign; asked again at every change of the picture
    set(alive, danger) { alive = alive && !Prefs.calm(); if (alive === on && danger === rail) return; on = alive; rail = danger; draw(); },
    get on() { return on && ready === id; }, stop() { on = false; draw(); }
  };
})();
