// Language: Greek or English, picked from the browser the first time, switchable in Settings, saved.
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, openGame, installHelpers } from './harness.mjs';

async function withGame(fn, { langs = null, save = null } = {}) {
  const { browser, context } = await launch();
  try {
    if (langs) await context.addInitScript((l) => { Object.defineProperty(navigator, 'languages', { get: () => l }); Object.defineProperty(navigator, 'language', { get: () => l[0] }); }, langs);
    if (save) await context.addInitScript((b) => { localStorage.setItem('circuit_breaker_save_v14_3', JSON.stringify({ version: 14.3, data: b })); }, save);
    const page = await openGame(context);
    await installHelpers(page);
    const out = await fn(page);
    assert.deepEqual(page.errors, []);
    return out;
  } finally { await browser.close(); }
}
const visibleText = (page) => page.evaluate(() => document.body.innerText);

test('detect(): Greek only when the browser asks for it first, otherwise English', () => withGame(async (page) => {
  const r = await page.evaluate(() => [
    Lang.detect(['el-GR', 'en']), Lang.detect(['el']), Lang.detect(['en-US', 'el']), Lang.detect(['de', 'el']),
    Lang.detect(['fr']), Lang.detect([]), Lang.detect(undefined), Lang.detect(['EL-gr'])
  ]);
  assert.deepEqual(r, ['el', 'el', 'en', 'el', 'en', 'en', 'en', 'el']);
}));

test('an English browser gets English; a Greek browser gets Greek on the first visit, without saving a choice', async () => {
  const en = await withGame((p) => p.evaluate(() => ({ lang: document.documentElement.lang, code: Lang.code, play: document.getElementById('btnPlay') ? document.getElementById('btnPlay').textContent : null })));
  assert.equal(en.lang, 'en');
  const el = await withGame((p) => p.evaluate(() => ({ lang: document.documentElement.lang, code: Lang.code, saved: window.__CB__.prefs.lang, set: document.getElementById('setTitle').textContent })), { langs: ['el-GR', 'el'] });
  assert.deepEqual(el, { lang: 'el', code: 'el', saved: undefined, set: 'ΡΥΘΜΙΣΕΙΣ' });
});

test('the EL/EN switch changes the whole page, saves the choice, and English comes back exactly', () => withGame(async (page) => {
  const allText = () => page.evaluate(() => [document.body.textContent, ...[...document.querySelectorAll('[aria-label],[placeholder],[title]')].map((e) => ['aria-label', 'placeholder', 'title'].map((a) => e.getAttribute(a)).join('~'))].join('\n'));
  const before = await allText();
  await page.evaluate(() => document.getElementById('btnHomeSet').click());
  await page.click('#btnLangEl');
  const r = await page.evaluate(() => ({ lang: document.documentElement.lang, saved: window.__CB__.prefs.lang, stored: JSON.parse(localStorage.getItem('circuit_breaker_save_v14_3')).data.cb13_prefs.lang,
    title: document.getElementById('setTitle').textContent, del: document.getElementById('btnResetData').textContent, mute: document.getElementById('btnMute').getAttribute('aria-label'),
    tut: document.getElementById('btnTutReplay').textContent, rail: document.getElementById('helpRail').textContent.slice(0, 20), on: document.getElementById('btnLangEl').classList.contains('on') }));
  assert.deepEqual(r, { lang: 'el', saved: 'el', stored: 'el', title: 'ΡΥΘΜΙΣΕΙΣ', del: 'ΔΙΑΓΡΑΦΗ…', mute: 'Σίγαση', tut: 'ΞΑΝΑΠΑΙΞΕ', rail: 'HOT RAIL: η ARC RAIL', on: true });
  assert.match(await visibleText(page), /ΠΑΙΞΕ/);
  await page.click('#btnLangEn');
  assert.equal(await allText(), before, 'switching back restores every English text');
  assert.equal(await page.evaluate(() => window.__CB__.prefs.lang), 'en');
}));

test('a saved choice beats the browser language', async () => {
  const r = await withGame((p) => p.evaluate(() => Lang.code), { langs: ['el'], save: { cb13_prefs: { ver: 14.3, lang: 'en' }, cb13_stats: { ver: 14.3, tutorialDone: true } } });
  assert.equal(r, 'en');
  const g = await withGame((p) => p.evaluate(() => Lang.code), { langs: ['en-US'], save: { cb13_prefs: { ver: 14.3, lang: 'el' }, cb13_stats: { ver: 14.3, tutorialDone: true } } });
  assert.equal(g, 'el');
});

test('text the game writes later is translated too: toasts, tutorial hints, results, share text', () => withGame(async (page) => {
  await page.evaluate(() => { Lang.set('el'); toast('Rail is already empty.', 'err'); });
  await page.evaluate(() => new Promise((r) => setTimeout(r, 30))); // the page swaps text a moment after it is written
  const r = await page.evaluate(() => {
    const cb = window.__CB__;
    const toastEl = [...document.querySelectorAll('[id*="toast" i], .toast')].map((e) => e.textContent).join('|');
    cb.Tutorial.start('SOLO');
    cb.flush(() => cb.phase === 'TURN' || cb.phase === 'DEALING');
    return { toastEl, daily: dailyShareText(), item: t(ITEM_DESC.GROUND), fmt: t('SURGE needs {0} RAIL charge.', 2), unknown: t('No such text {0}', 7), nobody: t('Case closed. Rank {0}.', 'S') };
  });
  await page.evaluate(() => new Promise((r) => setTimeout(r, 30)));
  r.hint = await page.evaluate(() => document.getElementById('tutHintTitle').textContent + ' / ' + document.getElementById('tutHintText').textContent);
  assert.match(r.toastEl, /Η ράγα είναι ήδη άδεια/);
  assert.match(r.hint, /ΤΑ ΦΥΣΙΓΓΙΑ/);
  assert.match(r.daily, /Ίδια υπόθεση για όλους σήμερα/);
  assert.match(r.daily, /https?:\/\//);
  assert.match(r.item, /^GROUND — Αδειάζει/);
  assert.equal(r.fmt, 'Το SURGE θέλει 2 φορτίο RAIL.');
  assert.equal(r.unknown, 'No such text 7', 'a text with no translation stays English');
  assert.equal(r.nobody, 'Υπόθεση κλειστή. Βαθμός S.');
}));

test('the result share text follows the result, not the words on the stamp, in both languages', () => withGame(async (page) => {
  const r = await page.evaluate(() => {
    const out = {};
    for (const lang of ['en', 'el']) {
      Lang.set(lang, false);
      const st = document.getElementById('recStamp');
      st.textContent = 'CASE CLOSED // VICTORY'; st.dataset.won = '1'; document.getElementById('recRank').textContent = 'A';
      const won = resultShareText().split('\n')[1];
      st.textContent = 'TERMINATED // SIGNAL LOST'; st.dataset.won = '';
      out[lang] = [won, resultShareText().split('\n')[1]];
    }
    return out;
  });
  assert.deepEqual(r, { en: ['Case closed. Rank A.', 'Signal lost. Your turn to try.'], el: ['Υπόθεση κλειστή. Βαθμός A.', 'Χάθηκε το σήμα. Σειρά σου να δοκιμάσεις.'] });
}));

test('Greek mode: a Solo duel runs with no page errors and the buttons are Greek', () => withGame(async (page) => {
  const r = await page.evaluate(() => {
    Lang.set('el', false);
    const G = window.T.start('VEX_CAUTIOUS');
    return { opp: document.getElementById('txtOpp').textContent, self: document.getElementById('btnSelf').textContent.trim(), hasGreek: /[Α-Ω]/.test(document.body.innerText), phase: window.__CB__.phase };
  });
  assert.match(r.opp, /^ΡΙΞΕ ΣΤΟΝ /);
  assert.match(r.self, /ΡΙΞΕ ΣΤΟΝ ΕΑΥΤΟ/);
  assert.ok(r.hasGreek);
}, { langs: ['el'] }));

test('the dictionary is sound: nothing empty, placeholders match, no key is its own translation', () => withGame(async (page) => {
  const bad = await page.evaluate(() => {
    const out = [];
    for (const [k, v] of Object.entries(EL_TEXT)) {
      if (typeof v !== 'string' || !v.trim()) out.push('empty: ' + k);
      const ph = (s) => (s.match(/\{\d+\}/g) || []).sort().join();
      if (ph(k) !== ph(v)) out.push('placeholders: ' + k);
    }
    for (const [k, v] of Object.entries(EL_HTML)) { if (!document.querySelector(`[data-i18n-html="${k}"]`) || !v) out.push('html: ' + k); }
    return out;
  });
  assert.deepEqual(bad, []);
}));

test('import and export carry the language choice, and a bad language is refused', () => withGame(async (page) => {
  const r = await page.evaluate(() => {
    prefs.lang = 'el';
    const p = Backup.parse(Backup.text());
    const good = p.ok && p.data.cb13_prefs.lang;
    const c = JSON.parse(Backup.text()); c.data.cb13_prefs.lang = 'xx';
    return { good, bad: Backup.parse(JSON.stringify(c)).error };
  });
  assert.deepEqual(r, { good: 'el', bad: 'bad-prefs' });
}));
