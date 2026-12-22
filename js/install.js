// CircuitBreaker: adding the game to the home screen. Android and desktop Chrome/Edge hand us `beforeinstallprompt`;
// everywhere else (iPhone, iPad, Firefox) the page explains the steps.
'use strict';
const Install = {
  prompt: null, done: false,
  installed() { return this.done || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; },
  // Which text explains it. iPadOS says "Macintosh" but has a touch screen.
  steps(ua = '', touch = 0) { return /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && touch > 1) ? 'inIos' : /Android/i.test(ua) ? 'inAndroid' : 'inOther'; },
  // True when the browser showed its own dialog.
  async ask() {
    const p = this.prompt; if (!p) return false; this.prompt = null; // each event works once
    try { await p.prompt(); const c = await p.userChoice; if (c && c.outcome === 'accepted') this.done = true; return true; } catch { return false; }
  }
};
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); Install.prompt = e; });
addEventListener('appinstalled', () => { Install.done = true; Install.prompt = null; });
