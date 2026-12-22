// CircuitBreaker: version, saving, language and small helpers.
// Classic scripts: every file in js/ shares one top-level scope, in the order index.html loads them.
'use strict';
const APP_VERSION = '18.0.0';
const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Everything this game saves starts with "panel-". The saves of the old shotgun game (circuit_breaker_save_*) are left alone.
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
const lineName = (i) => (Lang.code === 'el' ? 'ΑΒΓΔ' : 'ABCD')[i];
// A rival's name the way sentences need it.
const whole = (s) => s.replace('-', '\u2060-\u2060'); // keeps VEX-9 on one line
const names = ({ name, f }) => { const n = whole(name); return Lang.code === 'en' ? { nom: n, low: n, acc: n } : f ? { nom: `Η ${n}`, low: `η ${n}`, acc: `τη ${n}` } : { nom: `Ο ${n}`, low: `ο ${n}`, acc: `τον ${n}` }; };
const quote = (s) => Lang.code === 'el' ? `«${s}»` : `“${s}”`;
const fullName = (r) => r.boss ? r.name : `${r.name}, ${T(r.tag)}`;

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => { /* the game works without it */ }));
}
