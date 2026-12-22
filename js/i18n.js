// CircuitBreaker: language (Greek / English). English is the source text; Greek comes from EL_TEXT (js/lang-el.js).
//  - t('English text {0}', value) is for text built in code (toasts, share text, messages).
//  - Text that sits in index.html, or that code writes into the page, is swapped automatically by
//    exact match while Greek is on, and restored when English is chosen again.
// The first visit follows the browser language (Greek if it asks for Greek, otherwise English).
// The choice made in Settings is saved in prefs.lang and wins from then on.
// Classic script: shares top-level names with the other js/ files (see js/README.md).
'use strict';

const LANG_CODES = ['en', 'el'];
const LANG_ATTRS = ['aria-label', 'placeholder', 'title'];

const Lang = {
  code: 'en',
  guard: false,
  obs: null,
  texts: new WeakMap(),   // text node -> { en, shown }
  attrs: new WeakMap(),   // element -> { attr: { en, shown } }

  // Pure: which language a browser list asks for.
  detect(list) {
    const l = Array.isArray(list) ? list : [];
    for (const x of l) {
      const c = String(x || '').toLowerCase();
      if (c === 'el' || c.startsWith('el-')) return 'el';
      if (c === 'en' || c.startsWith('en-')) return 'en';
    }
    return 'en';
  },
  initial() {
    if (typeof prefs !== 'undefined' && LANG_CODES.includes(prefs.lang)) return prefs.lang;
    try { return this.detect(navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language]); }
    catch { return 'en'; }
  },
  // `en` -> text in the current language (or the same text when there is no translation).
  pick(en) {
    if (this.code !== 'el') return en;
    const hit = EL_TEXT[en];
    if (hit !== undefined) return hit;
    // A pattern's replacement is a string ($1...) or a function (match, ...groups) that may call Lang.pick
    // for the pieces; a function that returns nothing means "not mine, try the next one".
    for (const [re, to] of EL_PATTERNS) {
      const m = re.exec(en);
      if (!m) continue;
      const out = typeof to === 'function' ? to(...m) : en.replace(re, to);
      if (typeof out === 'string' && out !== en) return out;
    }
    // Pieces joined with " · " are translated one by one ("SEC 2/9 · +1 HP", "BLANK — TURN PASSED · FREQ scrambled!").
    for (const sep of [' · ', ' — ']) {
      if (!en.includes(sep)) continue;
      const parts = en.split(sep);
      const out = parts.map((p) => this.pick(p));
      if (out.some((p, i) => p !== parts[i])) return out.join(sep);
    }
    return en;
  },
  line(en) {
    // Keeps leading and trailing spaces around a translated text node.
    const core = en.trim();
    if (!core) return en;
    const hit = this.pick(core);
    return hit === core ? en : en.replace(core, () => hit);
  },

  // Walks a node (or the whole page) and brings its text into the current language.
  apply(root = document.body) {
    if (!root) return;
    this.guard = true;
    try {
      if (root.nodeType === 3) this.text(root);
      else {
        const html = root.nodeType === 1 && root.matches('[data-i18n-html]') ? [root] : [];
        if (root.querySelectorAll) html.push(...root.querySelectorAll('[data-i18n-html]'));
        for (const el of html) this.html(el);
        const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = w.nextNode())) { if (!n.parentElement || !n.parentElement.closest('[data-i18n-html]')) this.text(n); }
        const els = root.nodeType === 1 ? [root, ...root.querySelectorAll('*')] : [...root.querySelectorAll('*')];
        for (const el of els) this.attr(el);
      }
    } finally { this.guard = false; }
  },
  text(node) {
    const rec = this.texts.get(node);
    const cur = node.nodeValue;
    const en = rec && cur === rec.shown ? rec.en : cur; // changed by the game since last time: new English
    const out = this.code === 'el' ? this.line(en) : en;
    if (out !== cur) node.nodeValue = out;
    if (out !== en || rec) this.texts.set(node, { en, shown: out });
  },
  attr(el) {
    for (const a of LANG_ATTRS) {
      if (!el.hasAttribute(a)) continue;
      const map = this.attrs.get(el) || {};
      const cur = el.getAttribute(a);
      const rec = map[a];
      const en = rec && cur === rec.shown ? rec.en : cur;
      const out = this.code === 'el' ? this.line(en) : en;
      if (out !== cur) el.setAttribute(a, out);
      if (out !== en || rec) { map[a] = { en, shown: out }; this.attrs.set(el, map); }
    }
  },
  html(el) {
    if (el.dataset.i18nEn === undefined) el.dataset.i18nEn = el.innerHTML;
    const key = el.dataset.i18nHtml;
    el.innerHTML = this.code === 'el' && EL_HTML[key] ? EL_HTML[key] : el.dataset.i18nEn;
  },

  // Greek is on: watch the page so text the game writes later is swapped too. English: nothing to watch.
  watch() {
    if (this.obs) { this.obs.disconnect(); this.obs = null; }
    if (this.code !== 'el' || typeof MutationObserver === 'undefined') return;
    this.obs = new MutationObserver((list) => {
      if (this.guard) return;
      this.obs.disconnect();
      try {
        for (const m of list) {
          if (m.type === 'characterData') this.apply(m.target);
          else if (m.type === 'attributes') { this.guard = true; try { this.attr(m.target); } finally { this.guard = false; } }
          else m.addedNodes.forEach((n) => { if (n.nodeType === 1 || n.nodeType === 3) this.apply(n); });
        }
      } finally { this.obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: LANG_ATTRS }); }
    });
    this.obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: LANG_ATTRS });
  },
  // Switches language. `save` is false for the automatic first choice.
  set(code, save = true) {
    if (!LANG_CODES.includes(code)) return;
    this.code = code;
    document.documentElement.lang = code;
    if (save) { prefs.lang = code; savePrefs(); }
    this.apply(document.body);
    this.watch();
    this.mark();
    if (typeof syncPrefs === 'function') syncPrefs();
  },
  mark() {
    for (const [id, c] of [['btnLangEl', 'el'], ['btnLangEn', 'en']]) {
      const b = $(id);
      if (!b) continue;
      b.classList.toggle('on', this.code === c);
      b.setAttribute('aria-pressed', String(this.code === c));
    }
  },
  init() {
    this.code = this.initial();
    document.documentElement.lang = this.code;
    if (this.code === 'el') { this.apply(document.body); this.watch(); }
    this.mark();
  },
  bind() {
    $('btnLangEl').addEventListener('click', () => this.set('el'));
    $('btnLangEn').addEventListener('click', () => this.set('en'));
  }
};

// Text built in code: t('Case closed. Rank {0}.', rank)
function t(en, ...vars) {
  const s = Lang.pick(en);
  return vars.length ? s.replace(/\{(\d+)\}/g, (m, i) => (vars[i] === undefined ? m : vars[i])) : s;
}
