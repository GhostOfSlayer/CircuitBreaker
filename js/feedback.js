// CircuitBreaker: the FEEDBACK button. The player writes a comment and sends it by hand.
// Nothing leaves the phone by itself. Classic script: shares top-level names with the other
// js/ files (see README.md). Loaded right after core.js so its error log sees later scripts.
'use strict';

// ---- ONE PLACE TO CONFIGURE: where comments go (a free Google Form) --------------------
// Create a Google Form with two "Paragraph" questions, then fill these three values in.
// While `action` is empty the button still works: it shares or copies the report instead.
//   action  the form's  https://docs.google.com/forms/d/e/<FORM_ID>/formResponse  address
//   comment the entry id of the question that receives the player's comment, e.g. 'entry.123456789'
//   details the entry id of the question that receives the version/device/error text
const FEEDBACK_FORM = {
  action: 'https://docs.google.com/forms/d/e/1FAIpQLSfTS2cpM6Rq1vvbBF8RgYwDwFoyqKEwI5H1L9ZR8_wJU2lCwA/formResponse',
  comment: 'entry.1543077941', // question "Σχόλια"
  details: 'entry.2004310699' // question "Στοιχεία"
};

const FEEDBACK_ERRORS_KEY = 'cb_errors';
const FEEDBACK_MAX_ERRORS = 10;
const FEEDBACK_MAX_COMMENT = 1000;
const FEEDBACK_MAX_MOVES = 10;
const FEEDBACK_COOLDOWN_MS = 30000;

const Feedback = {
  errors: [],
  lastSent: 0,

  // Pure, so the tests can try every case.
  formReady(form = FEEDBACK_FORM) {
    return /^https:\/\/docs\.google\.com\/forms\/d\/e\/[\w-]+\/formResponse$/.test(form.action || '') &&
      /^entry\.\d+$/.test(form.comment || '') && /^entry\.\d+$/.test(form.details || '') && form.comment !== form.details;
  },
  // Only a coarse device type: OS family, browser family, phone or desktop. Never the raw user agent.
  device(ua = '', coarse = false) {
    const os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad|iPod/i.test(ua) ? 'iOS' : /Windows/i.test(ua) ? 'Windows'
      : /Mac OS X|Macintosh/i.test(ua) ? 'macOS' : /CrOS/i.test(ua) ? 'ChromeOS' : /Linux/i.test(ua) ? 'Linux' : 'other';
    const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet'
      : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'other';
    return `${os} · ${browser} · ${coarse ? 'touch' : 'mouse'}`;
  },
  clean(s, max = 200) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, max); },
  record(what) {
    this.errors.push(`${APP_VERSION} ${new Date().toTimeString().slice(0, 8)} ${this.clean(what, 200)}`);
    this.errors.splice(0, this.errors.length - FEEDBACK_MAX_ERRORS);
    try { localStorage.setItem(FEEDBACK_ERRORS_KEY, JSON.stringify(this.errors)); } catch { /* storage may be blocked */ }
  },
  // The last messages of the current duel, oldest first. They live in memory only.
  log: [],
  move(text) { this.log.push(this.clean(text, 120)); this.log.splice(0, this.log.length - FEEDBACK_MAX_MOVES); },
  // The text that goes with the comment. No name, no email, nothing from the save.
  details(env = {}) {
    const e = {
      ua: navigator.userAgent, coarse: matchMedia('(pointer: coarse)').matches,
      w: innerWidth, h: innerHeight, lang: navigator.language,
      standalone: matchMedia('(display-mode: standalone)').matches,
      screen: typeof App !== 'undefined' ? App.where() : '-', ...env
    };
    const moves = this.log;
    return [
      `Version: ${APP_VERSION}`,
      `Device: ${this.device(e.ua, e.coarse)}`,
      `Window: ${e.w}x${e.h} | Language: ${this.clean(e.lang, 12)} | ${e.standalone ? 'installed app' : 'browser'}`,
      `Screen: ${this.clean(e.screen, 60)}`,
      `Errors: ${this.errors.length ? '\n' + this.errors.join('\n') : 'none'}`,
      `Last moves: ${moves.length ? '\n' + moves.join('\n') : 'none'}`
    ].join('\n');
  },
  body(comment, details, form = FEEDBACK_FORM) {
    const b = new URLSearchParams();
    b.set(form.comment, comment);
    b.set(form.details, details);
    return b;
  },
  // A Google Form answers a cross-origin POST with a page we may not read, so "no-cors"
  // gives an opaque reply: if the request went out without a network error, count it as sent.
  async post(comment, details) {
    await fetch(FEEDBACK_FORM.action, { method: 'POST', mode: 'no-cors', credentials: 'omit', referrerPolicy: 'no-referrer', body: this.body(comment, details) });
  },
  // Returns 'sent', 'wait' (just sent one) or 'fail'.
  async send(comment) {
    if (Date.now() - this.lastSent < FEEDBACK_COOLDOWN_MS) return 'wait';
    if (!this.formReady() || navigator.onLine === false) return 'fail';
    try { await this.post(comment.replace(/\r/g, '').trim().slice(0, FEEDBACK_MAX_COMMENT), this.details()); } catch { return 'fail'; }
    this.lastSent = Date.now(); Analytics.send('feedback');
    return 'sent';
  },
  init() {
    try { const saved = JSON.parse(localStorage.getItem(FEEDBACK_ERRORS_KEY)); if (Array.isArray(saved)) this.errors = saved.slice(-FEEDBACK_MAX_ERRORS).map((x) => this.clean(x, 260)); } catch { /* none saved */ }
    // Only the file name, never the full address of the page.
    addEventListener('error', (e) => { if (e.target === window || !e.target) this.record(`${e.message} @ ${String(e.filename || '').split('/').pop().split('?')[0]}:${e.lineno}`); });
    addEventListener('unhandledrejection', (e) => this.record(`promise: ${(e.reason && e.reason.message) || e.reason}`));
  }
};
Feedback.init();
