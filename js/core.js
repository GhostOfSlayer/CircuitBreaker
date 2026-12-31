// CircuitBreaker: version, saving, language and small helpers.
// Classic scripts: every file in js/ shares one top-level scope, in the order index.html loads them.
'use strict';
const APP_VERSION = '20.0.3';
const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Everything this game saves starts with "panel-".
const store = {
  get(k, or = null) { try { const v = localStorage.getItem('panel-' + k); return v === null ? or : JSON.parse(v); } catch { return or; } },
  set(k, v) { try { if (v === null) localStorage.removeItem('panel-' + k); else localStorage.setItem('panel-' + k, JSON.stringify(v)); } catch { /* private mode */ } }
};
const Lang = {
  code: 'el',
  init() {
    const saved = store.get('lang'), asked = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || '']).find((l) => /^(el|en)\b/i.test(l)) || '';
    this.set(saved === 'el' || saved === 'en' ? saved : /^el/i.test(asked) ? 'el' : 'en', false);
  },
  set(code, keep = true) { this.code = code; document.documentElement.lang = code; if (keep) store.set('lang', code); }
};
// T(TEXT.play) or T(TEXT.at, 2, 9): picks the current language from a [Greek, English] pair or a function that returns one.
const T = (e, ...a) => (typeof e === 'function' ? e(...a) : e)[Lang.code === 'el' ? 0 : 1];
// What Settings can change, apart from language and sound. calm = null follows the phone.
const Prefs = {
  vol: 1, hum: 1, mus: 0.7, vib: true, still: null, text: 'n', SIZES: { n: 1, l: 1.15, xl: 1.3 },
  init() {
    const p = store.get('prefs', {}) || {}, unit = (x) => typeof x === 'number' && x >= 0 && x <= 1;
    this.vol = unit(p.vol) ? p.vol : 1; this.hum = unit(p.hum) ? p.hum : 1; this.mus = unit(p.mus) ? p.mus : 0.7; this.vib = p.vib !== false; this.still = typeof p.calm === 'boolean' ? p.calm : null; this.text = this.SIZES[p.text] ? p.text : 'n'; this.show();
  },
  calm() { return this.still === null ? matchMedia('(prefers-reduced-motion: reduce)').matches : this.still; },
  set(k, v) { this[k === 'calm' ? 'still' : k] = v; store.set('prefs', { vol: this.vol, hum: this.hum, mus: this.mus, vib: this.vib, calm: this.still, text: this.text }); this.show(); },
  // The table has little room, so its letters stop growing at Large.
  show() { const r = document.documentElement, k = this.SIZES[this.text]; r.classList.toggle('calm', this.calm()); r.style.setProperty('--ts', k); r.style.setProperty('--ts-table', Math.min(k, this.SIZES.l)); },
  buzz(ms) { if (this.vib) try { navigator.vibrate?.(ms); } catch { /* not allowed */ } }
};
// A lamp's name the way Greek sentences need it.
const names = ({ name: n, f }) => Lang.code === 'en' ? { nom: n, low: n, acc: n, dat: n } : f ? { nom: `Η ${n}`, low: `η ${n}`, acc: `τη ${n}`, dat: `στη ${n}` } : { nom: `Ο ${n}`, low: `ο ${n}`, acc: `τον ${n}`, dat: `στον ${n}` };
const quote = (s) => Lang.code === 'el' ? `«${s}»` : `“${s}”`;

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => { /* the game works without it */ }));
}
