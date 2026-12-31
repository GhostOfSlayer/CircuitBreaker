// CircuitBreaker: playing without touching the screen. The keyboard and a gamepad press the same buttons a finger does, and
// each button wears the key that presses it (data-key, drawn by style.css) once there is a mouse, a keyboard or a gamepad.
// Keyboard: the number on the button, arrows and Enter, Esc for back or pause, F for full screen.
// Gamepad: X and Y for the two choices at the table, the stick or the cross and A for everything, B back, Start pause.
'use strict';
const Keys = (() => {
  const NAMED = { how: 'H', settings: 'S', lang: 'L', feedback: 'C', install: 'I', full: 'F', share: 'M', picture: 'M' }, BACK = ['back', 'cancel', 'close', 'stop'], root = document.documentElement;
  let pad = false, held = {}, last = '', due = false, polling = false;
  const safe = (b) => b.matches('.main') && b.dataset.do !== 'leave'; // Enter never walks away with the pot by itself
  const scope = () => $('box').open ? $('box') : $(App.screen), shown = (b) => !b.disabled && b.offsetParent !== null;
  const buttons = () => [...scope().querySelectorAll('button')].filter(shown), press = (b) => { if (b) b.click(); return Boolean(b); };
  // Writes on every visible button the key that presses it.
  function label() {
    due = false; if (!root.classList.contains('keys')) return; const all = [...scope().querySelectorAll('button')], used = new Set(), out = all.find((b) => BACK.includes(b.dataset.do) && b.offsetParent !== null); let n = 0;
    const acts = App.screen === 'table' && !$('box').open ? [...document.querySelectorAll('#acts>button:not(.plain)')] : [];
    for (const b of all) {
      const k = b.dataset.do, set = (v) => { if (b.dataset.key !== v) b.dataset.key = v; }; if (b.offsetParent === null) continue; let key = '';
      if (b.id === 'leave') key = ''; else if (b.id === 'talk') key = pad ? '' : 'T'; else if (!pad && !$('cheers').hidden && b.closest('#acts, #bag')) key = ''; // the list of quick words has the numbers while it is open
      else if (pad) key = acts[0] === b ? 'X' : acts[1] === b ? 'Y' : b.id === 'menu' ? '☰' : BACK.includes(k) && !b.matches('.main') ? 'B' : '';
      else if (b.id === 'menu' || BACK.includes(k) && !b.matches('.main') || k === 'home' && !out) key = 'Esc'; else if (safe(b)) key = '⏎'; else if (NAMED[k]) key = NAMED[k]; else if (n < 9) key = String(++n);
      if (key && key.length > 1 && used.has(key)) key = ''; used.add(key); set(key);
    }
  }
  const later = () => { if (!due) { due = true; requestAnimationFrame(label); } };
  const wake = (isPad) => { if (isPad === pad && root.classList.contains('keys')) return; pad = isPad; root.classList.add('keys'); root.classList.toggle('pad', pad); label(); };
  function back() {
    const all = buttons(), b = BACK.map((k) => all.find((x) => x.dataset.do === k)).find(Boolean); if (b) return press(b); if ($('box').open) return press(all.find((x) => x.dataset.do === 'home')) || $('box').dispatchEvent(new Event('cancel', { cancelable: true }));
    return App.screen === 'table' ? press($('menu')) : App.screen === 'path' && press(all.find((x) => x.dataset.do === 'home'));
  }
  // The nearest button in that direction.
  function move(dx, dy) {
    const all = buttons(), now = document.activeElement, mid = (b) => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    let to = all.find(safe) || all.find((b) => b.closest('#acts, nav, .cards')) || all[0];
    if (all.includes(now)) { const [x, y] = mid(now); let near = Infinity; to = now; for (const b of all) { if (b === now) continue; const [u, v] = mid(b), ahead = (u - x) * dx + (v - y) * dy, aside = Math.abs((u - x) * dy) + Math.abs((v - y) * dx); if (ahead > 4 && ahead + aside * 2.5 < near) { near = ahead + aside * 2.5; to = b; } } }
    if (to) { to.focus(); last = to.dataset.do || ''; to.scrollIntoView({ block: 'nearest' }); }
  }
  function enter() { const now = document.activeElement; if (now && now.tagName === 'BUTTON' && shown(now) && scope().contains(now)) return press(now); return press(buttons().find(safe)) || Table.skip(); }
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const t = e.target, typing = t.matches && t.matches('textarea, input:not([type=range])'), arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (typing) return;
    if (e.key === 'Tab') return wake(false); if (e.repeat && !arrow) { if (e.key === 'Enter' || e.key === ' ') e.preventDefault(); return; }
    if (arrow) { if (t.type === 'range' && arrow[0]) return; e.preventDefault(); wake(false); return move(...arrow); }
    if (e.key === 'Enter' || e.key === ' ') { if (t.tagName === 'SUMMARY') return; e.preventDefault(); wake(false); return enter(); }
    if (e.key === 'Escape') { wake(false); e.preventDefault(); return back(); }
    wake(false); const k = /^(Digit|Numpad)[1-9]$/.test(e.code) ? e.code.slice(-1) : /^Key[A-Z]$/.test(e.code) ? e.code.slice(-1) : ''; if (k === 'F') return full(); // e.code: the same place on a Greek keyboard
    if (k) { label(); press(buttons().find((b) => b.dataset.key === k)); }
  });
  // ---- gamepad ----
  function poll() {
    const g = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean); if (!g) { polling = false; return; }
    const on = (i) => Boolean(g.buttons[i] && g.buttons[i].pressed), ax = g.axes[0] || 0, ay = g.axes[1] || 0, now = { a: on(0), b: on(1), x: on(2), y: on(3), start: on(9), up: on(12) || ay < -0.6, down: on(13) || ay > 0.6, left: on(14) || ax < -0.6, right: on(15) || ax > 0.6 }, hit = (k) => now[k] && !held[k];
    if (Object.keys(now).some(hit) && !document.hidden) {
      wake(true); label(); const by = (k) => press(buttons().find((b) => b.dataset.key === k));
      if (hit('up')) move(0, -1); else if (hit('down')) move(0, 1); else if (hit('left')) move(-1, 0); else if (hit('right')) move(1, 0); else if (hit('a')) enter(); else if (hit('b')) back(); else if (hit('x')) by('X'); else if (hit('y')) by('Y'); else if (hit('start') && App.screen === 'table') { if ($('box').open) back(); else press($('menu')); }
    }
    held = now; requestAnimationFrame(poll);
  }
  addEventListener('gamepadconnected', () => { if (!polling) { polling = true; poll(); } });
  // ---- full screen ----
  const can = () => Boolean(document.fullscreenEnabled);
  async function full() { if (!can()) return; try { if (document.fullscreenElement) await document.exitFullscreen(); else await root.requestFullscreen({ navigationUI: 'hide' }); } catch { /* not allowed here */ } }
  function start() {
    if (matchMedia('(hover:hover) and (pointer:fine)').matches) wake(false);
    // Buttons are drawn anew all the time: put the keys back on them, and the focus where it was.
    new MutationObserver(() => { later(); if (last && document.activeElement === document.body && root.classList.contains('keys')) { const b = buttons().find((x) => x.dataset.do === last); if (b) b.focus({ preventScroll: true }); } }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'open', 'disabled'] });
    addEventListener('pointerdown', () => { last = ''; }); label();
  }
  return { start, full, can, label };
})();
