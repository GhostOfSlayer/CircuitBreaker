// CircuitBreaker: save backup. Export the save as a small JSON file or text, import it back,
// and keep the previous save as a backup whenever it is replaced or deleted.
// Classic script: shares top-level names with the other js/ files (see js/README.md).
'use strict';

const BACKUP_KEY = 'cb_save_backup';          // the save as it was before the last import or delete
const BACKUP_FORMAT = 'circuitbreaker-save';
const BACKUP_MAX_BYTES = 250000;              // far above a real save (a few KB); stops pasted junk
const BACKUP_PREF_KEYS = {
  master: 'unit', music: 'unit', sfx: 'unit', amb: 'unit',
  mute: 'bool', fast: 'bool', haptics: 'bool', reducedMotion: 'bool',
  hand: ['R', 'L'], trigger: ['hold', 'tap'], textSize: ['n', 'l', 'xl']
};

const Backup = {
  // The save, ready to write to a file. Only the two stores the game uses.
  build() {
    return { format: BACKUP_FORMAT, schema: SCHEMA_VER, app: APP_VERSION, exported: new Date().toISOString(), data: { cb13_prefs: prefs, cb13_stats: stats } };
  },
  text() { return JSON.stringify(this.build()); },
  filename(d = new Date()) { return `circuitbreaker-save-${d.toISOString().slice(0, 10)}.json`; },

  // Reads text and returns { ok: true, data: { cb13_prefs, cb13_stats } } or { ok: false, error }.
  // Never touches the live save: the caller decides what to do with the clean copy.
  parse(text) {
    const bad = (error) => ({ ok: false, error });
    if (typeof text !== 'string' || !text.trim()) return bad('empty');
    if (text.length > BACKUP_MAX_BYTES) return bad('too-big');
    let raw;
    // A reviver that drops prototype-polluting keys at every depth.
    try { raw = JSON.parse(text, (k, v) => (k === '__proto__' || k === 'constructor' || k === 'prototype') ? undefined : v); }
    catch { return bad('not-json'); }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return bad('not-a-save');
    if (raw.format !== BACKUP_FORMAT) return bad('not-a-save');
    if (typeof raw.schema !== 'number' || !Number.isFinite(raw.schema)) return bad('not-a-save');
    if (raw.schema > SCHEMA_VER + 1e-9) return bad('too-new');
    const d = raw.data;
    if (!d || typeof d !== 'object' || Array.isArray(d)) return bad('not-a-save');
    const st = this.cleanStats(d.cb13_stats);
    if (!st) return bad('bad-stats');
    const pr = this.cleanPrefs(d.cb13_prefs);
    if (!pr) return bad('bad-prefs');
    return { ok: true, data: { cb13_prefs: pr, cb13_stats: st } };
  },

  isObj(x) { return Boolean(x) && typeof x === 'object' && !Array.isArray(x); },
  num(x, min = 0, max = 1e9) { return typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max; },
  cleanPrefs(p) {
    if (p === undefined) return makeDefaultPrefs();
    if (!this.isObj(p)) return null;
    const out = makeDefaultPrefs();
    for (const [k, rule] of Object.entries(BACKUP_PREF_KEYS)) {
      if (!(k in p)) continue;
      const v = p[k];
      if (rule === 'unit') { if (!this.num(v, 0, 1)) return null; out[k] = v; }
      else if (rule === 'bool') { if (typeof v !== 'boolean') return null; out[k] = v; }
      else { if (!rule.includes(v)) return null; out[k] = v; }
    }
    if (typeof LANG_CODES !== 'undefined' && p.lang !== undefined) { if (!LANG_CODES.includes(p.lang)) return null; out.lang = p.lang; }
    return out;
  },
  cleanStats(s) {
    if (!this.isObj(s)) return null;
    const out = {};
    for (const k of ['bank', 'wins', 'iron', 'bluffs']) {
      if (s[k] === undefined) continue;
      if (!this.num(s[k])) return null;
      out[k] = s[k];
    }
    if (s.lore !== undefined) {
      if (!Array.isArray(s.lore) || s.lore.length > 100 || !s.lore.every((n) => Number.isInteger(n) && n >= 1 && n <= 99)) return null;
      out.lore = [...new Set(s.lore)];
    }
    if (s.perks !== undefined) {
      if (!Array.isArray(s.perks) || s.perks.length > 50 || !s.perks.every((p) => typeof p === 'string' && p.length <= 40)) return null;
      out.perks = s.perks;
    }
    if (s.tutorialDone !== undefined) { if (typeof s.tutorialDone !== 'boolean') return null; out.tutorialDone = s.tutorialDone; }
    if (s.lastDailyPaid !== undefined) { if (typeof s.lastDailyPaid !== 'string' || s.lastDailyPaid.length > 32) return null; out.lastDailyPaid = s.lastDailyPaid; }
    if (s.habits !== undefined) {
      if (!this.isObj(s.habits) || !Object.values(s.habits).every((n) => this.num(n))) return null;
      out.habits = s.habits;
    }
    if (s.record !== undefined) {
      if (!this.isObj(s.record) || !Object.values(s.record).every((r) => this.isObj(r) && this.num(r.w) && this.num(r.l))) return null;
      out.record = s.record;
    }
    if (s.mem !== undefined) { if (!this.isObj(s.mem)) return null; out.mem = s.mem; }
    if (s.run !== undefined) {
      if (typeof validCampaignRun === 'function' && !validCampaignRun(s.run)) return null;
      out.run = s.run;
    }
    out.ver = SCHEMA_VER;
    return out;
  },

  // Copies the live save (as stored) to the backup slot. Returns true when it was kept.
  keepCurrent() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      localStorage.setItem(BACKUP_KEY, raw);
      return true;
    } catch { return false; }
  },
  hasBackup() { try { return Boolean(localStorage.getItem(BACKUP_KEY)); } catch { return false; } },

  // Replaces the save with a clean copy. The old save is kept first; if that fails, nothing changes.
  apply(data) {
    const had = Boolean(localStorage.getItem(STORAGE_KEY));
    if (had && !this.keepCurrent()) return false;
    const ok = window.CBStorage.write({ cb13_prefs: data.cb13_prefs, cb13_stats: data.cb13_stats });
    if (!ok && had) { try { localStorage.setItem(STORAGE_KEY, localStorage.getItem(BACKUP_KEY)); } catch {} }
    return ok;
  },
  // Puts the kept backup back (the current save becomes the new backup, so it can be undone).
  restore() {
    let rawBackup;
    try { rawBackup = localStorage.getItem(BACKUP_KEY); } catch { return false; }
    if (!rawBackup) return false;
    let parsed;
    try { parsed = JSON.parse(rawBackup); } catch { return false; }
    if (!parsed || !parsed.data) return false;
    const current = localStorage.getItem(STORAGE_KEY);
    try {
      if (current) localStorage.setItem(BACKUP_KEY, current); else localStorage.removeItem(BACKUP_KEY);
      localStorage.setItem(STORAGE_KEY, rawBackup);
    } catch { return false; }
    return true;
  },
  // Delete progress: keep a backup, then reset to a fresh save.
  wipe() {
    this.keepCurrent();
    try { [STORAGE_KEY, ...LEGACY_KEYS, 'cb13_prefs', 'cb13_stats'].forEach((k) => localStorage.removeItem(k)); } catch {}
    stats = makeDefaultStats(); // progress only: sound, language and the other settings stay
    savePrefs(); saveStats();
  },

  say(msg, bad = false) { const s = $('bkStatus'); s.textContent = msg; s.classList.toggle('err', bad); },
  errorText(code) {
    return {
      empty: 'Nothing to import: choose a file or paste the text first.',
      'too-big': 'That is too big to be a CircuitBreaker save.',
      'not-json': 'That is not a readable save (not valid JSON).',
      'not-a-save': 'That is not a CircuitBreaker save file.',
      'too-new': 'That save is from a newer version of the game. Update the game first.',
      'bad-stats': 'The save is damaged (progress data looks wrong). Nothing was changed.',
      'bad-prefs': 'The save is damaged (settings look wrong). Nothing was changed.'
    }[code] || 'Could not read that save.';
  },
  refresh() {
    $('bkRestore').disabled = !this.hasBackup();
    $('bkText').value = '';
  },
  open() { this.say(''); this.refresh(); openModal('bkModal'); },
  download() {
    const text = this.text();
    try {
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url; a.download = this.filename(); a.rel = 'noopener';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      this.say('Save file downloaded.');
    } catch { this.say('Could not download. Use COPY TEXT instead.', true); }
  },
  async copy() {
    const ok = await Feedback.copy(this.text());
    if (ok) this.say('Save copied. Paste it somewhere safe.');
    else { $('bkText').value = this.text(); $('bkText').select(); this.say('Could not copy. Press and hold the text below to copy it.', true); }
  },
  // Validates first; only a clean save replaces the old one, which is kept as a backup.
  importText(text) {
    const r = this.parse(text);
    if (!r.ok) { this.say(this.errorText(r.error), true); return false; }
    if (!this.apply(r.data)) { this.say('Could not write the save. Nothing was changed.', true); return false; }
    this.say('Save imported. Your previous save is kept as a backup. Reloading…');
    this.reload();
    return true;
  },
  reload() { setTimeout(() => { try { location.reload(); } catch {} }, 700); },
  bind() {
    $('btnSetBackup').addEventListener('click', () => { closeModal('setModal'); this.open(); });
    $('btnBkClose').addEventListener('click', () => closeModal('bkModal'));
    $('bkDownload').addEventListener('click', () => this.download());
    $('bkCopy').addEventListener('click', () => this.copy());
    $('bkImportText').addEventListener('click', () => this.importText($('bkText').value));
    $('bkFile').addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      if (f.size > BACKUP_MAX_BYTES) { this.say(this.errorText('too-big'), true); return; }
      let text = '';
      try { text = await f.text(); } catch { this.say('Could not read that file.', true); return; }
      this.importText(text);
    });
    $('bkRestore').addEventListener('click', () => {
      if (!this.restore()) { this.say('No backup to restore.', true); return; }
      this.say('Previous save restored. Reloading…');
      this.reload();
    });
    // Delete progress: a real confirmation sheet, not a double tap.
    $('btnResetData').addEventListener('click', () => { closeModal('setModal'); openModal('delModal'); });
    $('btnDelCancel').addEventListener('click', () => closeModal('delModal'));
    $('btnDelConfirm').addEventListener('click', () => {
      this.wipe();
      Audio.applyVol(); syncPrefs();
      closeModal('delModal'); goHome();
      toast('Progress deleted. A backup of the old save was kept (Settings → Backup).', 'good');
    });
  }
};
