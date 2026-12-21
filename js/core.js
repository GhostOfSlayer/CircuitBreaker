// CircuitBreaker: Save storage, app updates, shared helpers ($, readStore/writeStore, roundRectPath).
// Classic script: shares top-level names with the other js/ files (see js/README.md).
'use strict';

// Release version. Set by tools/sync-version.mjs together with every ?v= in index.html and sw.js.
const APP_VERSION = '17.11.0';
const STORAGE_KEY = 'circuit_breaker_save_v14_3';
const LEGACY_KEYS = ['circuit_breaker_save_v14_2', 'circuit_breaker_save_v14_1', 'circuit_breaker_save_v14_0', 'circuit_breaker_save_v13_2'];
const SCHEMA_VER = 14.3;
let persistedStorage = false;
let userApprovedUpdate = false;
let updateBtnTimer = null;
const DEFAULT_TOAST = 'Tap item to use · Hold (or right-click) to inspect.';
const AIM_UP = -Math.PI / 2;
const AIM_DOWN = Math.PI / 2;
const AIM_REST = -0.18;
const $ = (id) => document.getElementById(id);

window.CBStorage = {
  read(fallback = null) {
    try {
      for (const key of [STORAGE_KEY, ...LEGACY_KEYS]) {
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        if (parsed && [14.3, 14.2, 14.1, 14.0, 13.3, 13.2].includes(parsed.version)) {
          return parsed.data ?? fallback;
        }
      }
      return fallback;
    } catch { return fallback; }
  },
  write(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: SCHEMA_VER, data }));
      return true;
    } catch { return false; }
  }
};

(function migrateStorageOnce() {
  try {
    const cur = window.CBStorage.read({}) || {};
    let dirty = !localStorage.getItem(STORAGE_KEY);
    for (const k of ['cb13_prefs', 'cb13_stats']) {
      if (!cur[k]) {
        const raw = localStorage.getItem(k);
        if (raw) { cur[k] = JSON.parse(raw); dirty = true; }
      }
    }
    if (!dirty || window.CBStorage.write(cur)) {
      ['cb13_prefs', 'cb13_stats', ...LEGACY_KEYS].forEach(k => localStorage.removeItem(k));
    }
  } catch {}
})();

function requestPersistOnce() {
  if (persistedStorage) return;
  persistedStorage = true;
  try { navigator.storage?.persist?.().catch(() => {}); } catch {}
}

function readStore(key, fallback) {
  try {
    const bundle = window.CBStorage.read(null);
    if (bundle && bundle[key] && typeof bundle[key] === 'object') {
      return Object.assign({}, fallback, bundle[key]);
    }
  } catch {}
  return Object.assign({}, fallback);
}
function writeStore(key, value) {
  const cur = window.CBStorage.read({}) || {};
  cur[key] = value;
  window.CBStorage.write(cur);
}

// Only synthesize a blob manifest when opened from file:// (never hijack HTTPS GitHub Pages manifest.json)
if (location.protocol === 'file:') {
  try {
    const link = $('cbManifestLink');
    const iconSvg = encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 192 192'><rect width='192' height='192' rx='36' fill='#0c0914'/><circle cx='96' cy='96' r='50' fill='none' stroke='#54c6ff' stroke-width='10'/><path d='M96 42v108M42 96h108' stroke='#f5c35e' stroke-width='8'/></svg>");
    const blob = new Blob([JSON.stringify({
      name: 'CIRCUIT BREAKER', short_name: 'CircuitBreaker', start_url: './',
      display: 'standalone', background_color: '#0c0914', theme_color: '#0c0914',
      icons: [{ src: `data:image/svg+xml,${iconSvg}`, sizes: 'any', type: 'image/svg+xml' }]
    })], { type: 'application/manifest+json' });
    if (link) link.href = URL.createObjectURL(blob);
  } catch {}
}

let swReg = null;
function markUpdateReady() {
  const b = $('btnUpdateSW');
  if (b) { b.textContent = 'APPLY UPDATE'; b.classList.add('amber', 'on'); }
  if (phase === 'HOME') toast('Update ready — tap Settings → APPLY UPDATE.', 'good');
}
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      swReg = reg;
      if (reg.waiting && hadController) markUpdateReady();
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        if (!worker) return;
        worker.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) markUpdateReady();
        });
      });
    }).catch(() => {});
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || !userApprovedUpdate || window.__cbReloading) return;
    window.__cbReloading = true;
    location.reload();
  });
}
