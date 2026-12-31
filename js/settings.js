// CircuitBreaker: the Settings dialog, the backup of your progress and the check for a new version.
'use strict';
const Backup = {
  FORMAT: 'circuitbreaker-save', KEPT: 'cb_kept19', MAX: 100000,
  SETTINGS: ['lang', 'sound', 'prefs', 'mylamp', 'news19', 'news20'], PROGRESS: ['top', 'night', 'dailyrun', 'dday', 'notes', 'learned', 'bank', 'streak', 'siege', 'siegetop'],
  OLD: /^(circuit_breaker_save|cb13_|cb_save_backup$)/, // what the first games left behind
  data() { const out = {}; for (const k of [...this.SETTINGS, ...this.PROGRESS]) { const v = store.get(k); if (v !== null) out[k] = v; } return out; },
  text() { return JSON.stringify({ format: this.FORMAT, v: 19, app: APP_VERSION, exported: new Date().toISOString(), data: this.data() }); },

  // A file may come from anyone: every value must have the shape the game saves, and no string can hold markup.
  plain(x, depth = 0) {
    if (x === null || typeof x === 'boolean') return true; if (typeof x === 'number') return Number.isFinite(x); if (typeof x === 'string') return /^[\p{L}\p{N}_ .:-]{0,40}$/u.test(x);
    return depth < 6 && typeof x === 'object' && Object.entries(x).every(([k, v]) => /^\w{1,20}$/.test(k) && k !== '__proto__' && this.plain(v, depth + 1));
  },
  valid(k, v) {
    const obj = (x) => Boolean(x) && typeof x === 'object' && !Array.isArray(x), num = (x) => typeof x === 'number' && x >= 0, int = (x, max) => Number.isInteger(x) && x >= 0 && x <= max;
    const list = (x, ok, max = 20) => Array.isArray(x) && x.length <= max && x.every(ok), two = (x, ok) => list(x, ok, 2) && x.length === 2, lamp = (x) => Boolean(rivalById(x)), perk = (x) => Run.PERKS.includes(x) || Object.keys(Run.SHOP).includes(x), bought = (x) => list(x, (p) => typeof p === 'string' && Object.keys(Run.SHOP).includes(p), 4), aids = (x) => list(x, (a) => Duel.AIDS.includes(a), Duel.BAG);
    const did = (x) => x === undefined || list(x, (y) => list(y, (n) => int(n, 2), 3) && y.length > 1, 6);
    const duel = (d) => obj(d) && d.v === 2 && two(d.hp, Number.isFinite) && two(d.max, (n) => int(n, 99)) && int(d.rail, Duel.MAX) && ['hide', 'pull', 'over'].includes(d.phase) && int(d.turn, 1) && two(d.bag, aids) && two(d.fuse, (f) => typeof f === 'boolean') && ['seen', 'lies'].every((f) => two(d[f], num)) && (d.hint === undefined || ['lie', 'truth', 'live', 'left', 'right'].includes(d.hint)) && (d.page === undefined || obj(d.page) && ['n', 'lies', 'live', 'on', 'onLies', 'onLive'].every((f) => num(d.page[f])) && list(d.page.a, num, 4) && list(d.page.L, num, 99) && list(d.page.T, num, 99) && (d.page.ran === undefined || list(d.page.ran, num, 9))) && (d.put === undefined || two(d.put, num)) && (d.word === undefined || two(d.word, num)) && did(d.did) && (d.cut === undefined || int(d.cut, 9)) && ['mercy', 'spared'].every((f) => d[f] === undefined || typeof d[f] === 'boolean') && (d.phase !== 'pull' || obj(d.lever)) && (d.light === undefined || obj(d.light) && int(d.light.hold, 4) && int(d.light.max, 4) && two(d.light.seen, (x) => two(x, num)));
    const run = (r) => obj(r) && r.v === 3 && num(r.seed) && typeof r.day === 'string' && int(r.at, r.day ? 3 : 7) && list(r.perks, perk) && list(r.beat, lamp) && aids(r.bag) && num(r.left) && ['path', 'reward', 'duel', 'over'].includes(r.step) && lamp(r.id) && did(r.did) && (r.ev === undefined || obj(r.ev) && int(r.ev.at, 6) && Run.EVENTS.includes(r.ev.id)) && (r.bet === undefined || typeof r.bet === 'boolean') && (r.extra === undefined || int(r.extra, 9000)) && (r.spared === undefined || list(r.spared, lamp, 7)) && (r.own === undefined || bought(r.own)) && (!r.signs || obj(r.signs) && Object.entries(r.signs).every(([id, s]) => lamp(id) && two(s, (x) => typeof x === 'string') && ['flicker', 'smile', 'glow', 'slow', 'copy', 'number'].includes(s[0]) && ['lie', 'truth', 'live'].includes(s[1]))) && (r.step === 'duel' ? duel(r.duel) : r.duel === null) && (r.step === 'reward' ? list(r.offer, (p) => p === null || perk(p) || r.arc && ['DRAIN', 'HOLD', 'GIVE', 'DARK', ...Duel.AIDS].includes(p), 3) && r.beat.length > 0 : true);
    const page = ([id, p]) => lamp(id) && obj(p) && ['w', 'l'].every((f) => num(p[f])) && (p.t === undefined || num(p.t));
    const rules = {
      lang: (x) => x === 'el' || x === 'en', sound: (x) => typeof x === 'boolean', news19: (x) => typeof x === 'boolean', news20: (x) => typeof x === 'boolean', learned: (x) => typeof x === 'boolean', mylamp: lamp, prefs: obj,
      top: (x) => obj(x) && num(x.pot) && typeof x.won === 'boolean', dday: (x) => obj(x) && typeof x.day === 'string' && (x.score === null || num(x.score)),
      streak: (x) => obj(x) && typeof x.day === 'string' && num(x.n),
      bank: (x) => obj(x) && num(x.coins) && bought(x.own),
      notes: (x) => obj(x) && Object.entries(x).every(page), night: run, dailyrun: run,
      siege: (x) => run(x) && x.arc === true && int(x.hp, Run.ARC.HP) && int(x.city, Run.ARC.CITY) && int(x.hold, 4) && (x.seen === null || two(x.seen, (y) => two(y, num))) && (x.step !== 'duel' || obj(x.duel.light)), siegetop: (x) => obj(x) && int(x.at, 7) && int(x.city, 7)
    };
    return this.plain(v) && Boolean(rules[k](v));
  },
  // { data } or { error: a key of TEXT }. Nothing is written here.
  parse(text) {
    const bad = (error) => ({ error });
    if (!text || !text.trim()) return bad('bkEmpty'); if (text.length > this.MAX) return bad('bkNot');
    let raw; try { raw = JSON.parse(text); } catch { return bad('bkNot'); }
    if (!raw || raw.format !== this.FORMAT || !raw.data || typeof raw.data !== 'object') return bad('bkNot');
    if (raw.data.cb13_stats) return bad('bkOld'); if (raw.v !== 19) return bad('bkNot');
    const data = {};
    for (const k of [...this.SETTINGS, ...this.PROGRESS]) { if (!(k in raw.data)) continue; if (!this.valid(k, raw.data[k])) return bad('bkBroken'); data[k] = raw.data[k]; }
    return Object.keys(data).length ? { data } : bad('bkNot');
  },
  // Keeps what is there now, so that an import or a delete can be undone.
  keep() { try { localStorage.setItem(this.KEPT, JSON.stringify(this.data())); return true; } catch { return false; } },
  kept() { try { return JSON.parse(localStorage.getItem(this.KEPT)); } catch { return null; } },
  write(data, keys = [...this.SETTINGS, ...this.PROGRESS]) { for (const k of keys) store.set(k, k in data ? data[k] : null); },
  apply(data) { if (!this.keep()) return false; this.write(data); return true; },
  restore() { const old = this.kept(); return Boolean(old) && this.apply(old); },
  // Settings stay; progress goes, the first games' too. Other pages on the same address are not touched.
  wipe() { if (!this.keep()) return false; this.write({}, this.PROGRESS); try { for (const k of Object.keys(localStorage)) if (this.OLD.test(k) || /^panel-(done|book|best|run)$/.test(k)) localStorage.removeItem(k); } catch { /* private mode */ } return true; }
};

const Settings = (() => {
  const back = (to) => `<button class="plain" data-do="back">${T(to)}</button>`;
  const seg = (label, key, now, choices) => `<div class="set"><span>${T(label)}</span><span class="seg" role="group" aria-label="${T(label)}">${choices.map(([v, t]) => `<button data-do="pick" data-v="${key}:${v}" aria-pressed="${String(now) === String(v)}">${T(t)}</button>`).join('')}</span></div>`;
  const slider = (label, key) => `<label class="set"><span>${T(label)}</span><input type="range" min="0" max="1" step="0.1" data-pref="${key}" value="${Prefs[key]}"></label>`;
  const reload = () => setTimeout(() => location.reload(), 250);

  // `from` = the pause menu, when opened at the table.
  function open(focus, from = null) {
    const onOff = [[true, TEXT.yes], [false, TEXT.no]];
    App.box(`<h2>${T(TEXT.set)}</h2>${from ? '' : seg(TEXT.sLang, 'lang', Lang.code, [['el', ['Ελληνικά', 'Ελληνικά']], ['en', ['English', 'English']]])}${seg(TEXT.sSound, 'sound', Sound.on, onOff)}${slider(TEXT.sVol, 'vol')}${slider(TEXT.sMus, 'mus')}${slider(TEXT.sHum, 'hum')}${'vibrate' in navigator ? seg(TEXT.sVib, 'vib', Prefs.vib, onOff) : ''}${seg(TEXT.sCalm, 'calm', Prefs.calm(), onOff)}${seg(TEXT.sText, 'text', Prefs.text, [['n', TEXT.tN], ['l', TEXT.tL], ['xl', TEXT.tXL]])}
      ${from ? '' : `<nav><button data-do="backup">${T(TEXT.bk)}</button><button data-do="wipe">${T(TEXT.del)}</button><button data-do="update">${T(TEXT.up)}</button></nav><p id="upState" role="status"></p><h3>${T(TEXT.priv)}</h3><p class="tiny">${T(TEXT.privP)}</p>`}<button class="main" data-do="back">${T(from ? TEXT.back : TEXT.close)}</button>`, null, {
      pick: (v) => {
        const [k, x] = v.split(':'), was = $('box').scrollTop;
        if (k === 'lang') Lang.set(x); else if (k === 'sound') { Sound.set(x === 'true'); store.set('sound', Sound.on); } else Prefs.set(k, k === 'text' ? x : x === 'true');
        if (k === 'vib' && x === 'true') Prefs.buzz(60);
        open(`[data-v="${v}"]`, from); $('box').scrollTop = was;
      }, backup, wipe, update, back: from || (() => App.goHome())
    }, true);
    for (const r of $('box').querySelectorAll('[data-pref]')) { r.oninput = () => { Prefs.set(r.dataset.pref, +r.value); Sound.level(); Music.level(); }; r.onchange = () => { const rest = () => { const at = App.screen === 'table'; Sound.setHum(at ? Table.duel.rail : 1, at); }; Sound.start(); rest(); if (r.dataset.pref === 'vol') Sound.use(); else if (r.dataset.pref !== 'mus') Sound.preview(rest); }; }
    const f = $('box').querySelector(focus || 'h2'); if (f && f.tagName === 'BUTTON') f.focus(); else { $('box').querySelector('button').focus(); $('box').scrollTop = 0; }
  }

  function backup() {
    const say = (t) => { $('bkState').textContent = T(t); };
    const load = (text) => { const r = Backup.parse(text); if (r.error) return say(TEXT[r.error]); if (!Backup.apply(r.data)) return say(TEXT.bkFail); say(TEXT.bkDone); reload(); };
    App.box(`<h2>${T(TEXT.bk)}</h2><p>${T(TEXT.bkP)}</p><nav><button data-do="file">${T(TEXT.bkSave)}</button><button data-do="copy">${T(TEXT.bkCopy)}</button></nav><label for="bkText">${T(TEXT.bkIn)}</label><textarea id="bkText" rows="3"></textarea><nav><button data-do="paste">${T(TEXT.bkLoad)}</button><button data-do="choose">${T(TEXT.bkFile)}</button>${Backup.kept() ? `<button data-do="undo">${T(TEXT.bkUndo)}</button>` : ''}</nav><input type="file" id="bkPick" accept=".json,application/json,text/plain" hidden><p id="bkState" role="status"></p>${back(TEXT.back)}`, null, {
      file: () => { const url = URL.createObjectURL(new Blob([Backup.text()], { type: 'application/json' })), a = document.createElement('a'); a.href = url; a.download = `circuitbreaker-${Run.dayKey()}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); say(TEXT.bkSaved); },
      copy: async () => { try { await navigator.clipboard.writeText(Backup.text()); say(TEXT.copied); } catch { $('bkText').value = Backup.text(); $('bkText').select(); say(TEXT.bkHold); } },
      paste: () => load($('bkText').value), choose: () => $('bkPick').click(), undo: () => { if (!Backup.restore()) return say(TEXT.bkFail); say(TEXT.bkDone); reload(); }, back: () => open()
    }, true);
    $('bkPick').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > Backup.MAX) return say(TEXT.bkNot); try { load(await f.text()); } catch { say(TEXT.bkNot); } };
  }

  function wipe() {
    App.box(`<h2>${T(TEXT.delT)}</h2><p>${T(TEXT.delP)}</p><button class="main" data-do="yes">${T(TEXT.del)}</button>${back(TEXT.delNo)}<p id="delState" role="status"></p>`, null, { yes: (_, el) => { el.disabled = true; if (!Backup.wipe()) { $('delState').textContent = T(TEXT.bkFail); return; } $('delState').textContent = T(TEXT.delDone); reload(); }, back: () => open() }, true);
    $('box').querySelector('[data-do=back]').focus();
  }

  // The offline copy updates itself; this tells a page that has been open for days, and reloads it.
  async function update(_, el) {
    const say = (t) => { const s = $('upState'); if (s) s.textContent = t; };
    if (el.dataset.ready) { say(T(TEXT.upWait)); try { const reg = await navigator.serviceWorker.getRegistration(); if (reg) await reg.update(); } catch { /* the reload asks the network first anyway */ } return location.reload(); }
    say(T(TEXT.upWait));
    try {
      const v = /const VERSION = '([\d.]+)'/.exec(await (await fetch('./sw.js', { cache: 'no-store' })).text())[1];
      if (v === APP_VERSION) return say(T(TEXT.upNone, v));
      el.dataset.ready = '1'; el.textContent = T(TEXT.upGo); say(T(TEXT.upNew, v));
    } catch { say(T(TEXT.upOff)); }
  }
  return { open };
})();
