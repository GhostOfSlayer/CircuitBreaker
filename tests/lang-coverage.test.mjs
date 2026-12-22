// Greek coverage: nothing a player reads may stay in English while Greek is on (names of items,
// rivals, MODs and rules such as SCAN, SURGE, VEX-9 stay on purpose). These tests fail when a new
// English text is added without its Greek, and check that the Greek still fits on a 375px phone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, openGame, installHelpers } from './harness.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function withGame(fn, { lang = 'el', viewport = null } = {}) {
  const { browser, context } = await launch();
  try {
    await context.addInitScript((l) => { Object.defineProperty(navigator, 'languages', { get: () => [l] }); Object.defineProperty(navigator, 'language', { get: () => l }); }, lang);
    const page = await openGame(context);
    if (viewport) await page.setViewportSize(viewport);
    await installHelpers(page);
    const out = await fn(page);
    assert.deepEqual(page.errors, []);
    return out;
  } finally { await browser.close(); }
}

// Browser side: English words that only appear in a sentence, never in a name or a rule keyword.
const LEAK_WORDS = ['the', 'you', 'your', 'and', 'with', 'is', 'are', 'it', 'its', 'to', 'of', 'for', 'a', 'an', 'in', 'on', 'at', 'by', 'or', 'will', 'no', 'not',
  'take', 'takes', 'next', 'after', 'when', 'until', 'each', 'every', 'win', 'lose', 'gain', 'pay', 'use', 'used', 'one', 'two', 'has', 'have', 'from', 'into', 'than', 'this', 'that', 'back', 'full', 'now', 'only', 'more', 'less'];
const leaksIn = (page) => page.evaluate((words) => {
  const re = new RegExp(`(^|[^A-Za-zΑ-Ωα-ω])(${words.join('|')})(?![A-Za-zΑ-Ωα-ω])`);
  const texts = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) { const p = n.parentElement; if (p && !/^(SCRIPT|STYLE|TEXTAREA)$/.test(p.tagName) && !p.closest('#fbReport,#bkText,#bkPaste')) texts.push(n.nodeValue); }
  for (const el of document.querySelectorAll('[aria-label],[title],[placeholder]')) for (const a of ['aria-label', 'title', 'placeholder']) if (el.hasAttribute(a)) texts.push(el.getAttribute(a));
  // lower-case English words, or an English word inside a sentence in capitals: both are leaks
  return [...new Set(texts.map((s) => s.trim()).filter((s) => s && /[A-Za-z]{2,}/.test(s) && re.test(s.replace(/https?:\/\/\S+/g, '')) && !/^[A-Z0-9 ·\-\/+():.,'’"“”⚡→—–%#&!?*]+$/.test(s) ))];
}, LEAK_WORDS);
const settle = (page) => page.evaluate(() => new Promise((r) => setTimeout(r, 40)));
const closeAll = (page) => page.evaluate(() => document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open')));

test('every English text in the game data has a Greek text (rivals, lore, bosses, MODs, perks, events, rewards)', () => withGame(async (page) => {
  const missing = await page.evaluate(() => {
    Lang.set('el', false);
    const src = [];
    const outcomes = [];
    const add = (s) => { if (typeof s === 'string' && /[A-Za-z]{3,}/.test(s)) src.push(s); };
    for (const c of Object.values(CHARACTERS)) {
      ['role', 'bio', 'style', 'tell'].forEach((k) => add(c[k]));
      for (const list of Object.values(c.lines)) list.forEach(add);
    }
    for (const l of LORE) { add(l.title); add(l.req); add(l.text); }
    for (const b of Object.values(BOSSES)) { add(b.rule); add(b.short); add(b.desc); add(b.intro); }
    for (const m of Object.values(MODS)) add(m.desc);
    for (const p of PERKS) { add(p.name); add(p.desc); }
    for (const d of Object.values(ITEM_DESC)) add(d);
    for (const d of Object.values(ITEM_SUB)) add(d);
    for (const n of Object.values(NODE_TYPES)) add(n.desc);
    for (const k of ['SHOP', 'REST', 'EVENT', 'DUEL']) add(k);
    // Campaign events: every title, text, option and every possible outcome (both coin flips)
    for (const ev of CAMPAIGN_EVENTS) {
      add(ev.title); add(ev.text);
      for (const o of ev.options) {
        add(o.label); add(o.sub);
        for (const roll of [0.1, 0.9]) {
          const run = { hp: 3, maxHp: 5, cr: 100, items: [], mods: [], map: [] };
          const full = { ...run, items: ['SCANNER', 'SCANNER', 'SCANNER', 'SCANNER', 'SCANNER', 'SCANNER'] };
          for (const r of [run, full]) { try { outcomes.push(o.apply(r, () => roll)); } catch { /* an outcome that needs more state */ } }
        }
      }
    }
    // The fallback barks, the turning points and the receipt labels
    ['One click left.', 'Cold nerves.', 'Dirty static!', 'Down to the wire.', 'Steady exchange — no climax logged.',
      'You filled the ARC RAIL and took the jolt.', 'Your FUSE ate a full rail.', 'You pushed the duel to the 1-HP brink.',
      'Rounds Survived', 'Live Hits Landed', 'Live Shells Ejected', 'Bluffs Caught', 'Credits Earned', 'Floor Reached', 'Total Score', 'Rounds Played', 'Decoy Baits',
      'NEW CAMPAIGN', 'CASE CLOSED // VICTORY', 'TERMINATED // SIGNAL LOST'].forEach(add);
    // A name or a rule keyword alone is fine to keep (SCAN, VEX-9, ...): only fail when the text is a real sentence
    const out = [];
    for (const s of new Set(src)) {
      if (Lang.pick(s) !== s) continue;
      if (/^[A-Z0-9 ·\-+/():.,'’%#]+$/.test(s) && !/\b(THE|YOU|YOUR|WIN|TAKE|PAY|LOSE|GAIN|SOLD|NOTHING)\b/.test(s)) continue; // names, labels
      out.push(s);
    }
    // Outcomes with a value are written with t() as they happen (already Greek); the others are looked up like any text
    for (const s of new Set(outcomes)) if (!/[Α-Ωα-ω]/.test(s) && Lang.pick(s) === s) out.push(s);
    return out;
  });
  assert.deepEqual(missing, []);
}));

test('every text written in the code for toasts, log lines, banners and t() has a Greek text', async () => {
  const files = ['actions', 'ui', 'match', 'ai', 'tutorial', 'campaign', 'backup', 'feedback', 'main'];
  const re = /(?:\b(?:toast|pushLog|showBanner|t|tt)\(\s*|toastMsg\s*\+?=\s*|G\.introMsg\s*=\s*)(['`])((?:\\.|(?!\1)[^\\\n])*)\1/g;
  const found = new Set();
  for (const f of files) {
    const src = await readFile(path.join(ROOT, 'js', `${f}.js`), 'utf8');
    let m;
    while ((m = re.exec(src))) {
      const s = m[2].replace(/\\'/g, "'");
      if (!s.includes('${') && /[A-Za-z]{3,}/.test(s) && !/^[A-Z0-9 ·\-+/():.,'%#→]+$/.test(s.replace(/\{\d+\}/g, '0'))) found.add(s);
    }
  }
  const missing = await withGame((page) => page.evaluate((list) => { Lang.set('el', false); return list.filter((s) => Lang.pick(s) === s && !(s in EL_TEXT)); }, [...found]));
  assert.deepEqual(missing, []);
});

test('the Greek dictionaries are sound: every placeholder matches and no entry is empty', () => withGame(async (page) => {
  const bad = await page.evaluate(() => {
    const out = [];
    for (const [k, v] of Object.entries(EL_TEXT)) {
      if (typeof v !== 'string' || !v.trim()) { out.push('empty: ' + k); continue; }
      const ph = (s) => (s.match(/\{\d+\}/g) || []).sort().join();
      if (ph(k) !== ph(v)) out.push('placeholders: ' + k);
    }
    for (const [re, to] of EL_PATTERNS) if (!(re instanceof RegExp) || !(typeof to === 'string' || typeof to === 'function')) out.push('pattern: ' + re);
    return out;
  });
  assert.deepEqual(bad, []);
}));

test('Greek mode: the home screen, menus and sheets hold no English sentence', () => withGame(async (page) => {
  const found = {};
  found.home = await leaksIn(page);
  for (const id of ['btnRivals', 'btnLore', 'btnHomeSet', 'btnHomeFeedback', 'btnDepot']) {
    await page.evaluate((i) => document.getElementById(i).click(), id);
    await settle(page);
    found[id] = await leaksIn(page);
    await closeAll(page);
  }
  assert.deepEqual(Object.fromEntries(Object.entries(found).filter(([, v]) => v.length)), {});
}));

test('Greek mode: a whole Campaign (events, shop, rest, rewards, MODs, bosses, duels, receipt) holds no English sentence', async () => {
  const found = await withGame(async (page) => {
    const found = [];
    const sweep = async (tag) => { await settle(page); for (const s of await leaksIn(page)) found.push(`${tag}: ${s}`); };
    const ev = (fn, arg) => page.evaluate(fn, arg);
    await ev(() => { Lang.set('el', false); window.__CB__.Campaign.start(4242); });
    await sweep('map');
    const events = await ev(() => window.__CB__.campaignConsts.CAMPAIGN_EVENTS.map((e) => e.options.length));
    for (let i = 0; i < events.length; i++) {
      for (let o = 0; o <= events[i]; o++) {
        await ev(([i, o]) => {
          const cb = window.__CB__; const e = cb.campaignConsts.CAMPAIGN_EVENTS[i]; const run = cb.stats.run;
          run.cr = 500; run.hp = 3; run.items = []; run.events = [{ node: 'ev', id: e.id }];
          cb.Campaign.openEvent({ id: 'ev' });
          if (o < e.options.length) { const b = document.querySelectorAll('#choiceOpts .choice-opt')[o]; if (b && !b.disabled) b.click(); }
        }, [i, o]);
        await sweep(`event ${i}.${o}`);
        await closeAll(page);
      }
    }
    await ev(() => { const r = window.__CB__.stats.run; r.cr = 500; r.hp = 2; r.items = ['SCANNER']; r.mods = ['HUNTER']; window.__CB__.Campaign.openShop({ id: 'sx', floor: 4 }); }); await sweep('shop');
    await ev(() => document.querySelectorAll('#choiceOpts .choice-opt:not([disabled])').forEach((b) => { if (/REPAIR|ΕΠΙΣΚΕΥΗ/.test(b.textContent)) b.click(); })); await sweep('shop bought');
    await ev(() => window.__CB__.Campaign.openRest({ id: 'rx' })); await sweep('rest');
    await ev(() => document.querySelectorAll('#choiceOpts .choice-opt')[0].click()); await sweep('rest done');
    await ev(() => { window.__CB__.stats.run.items = []; window.__CB__.Campaign.offerReward({ id: 'rw', floor: 3, type: 'DUEL' }, 30, ''); }); await sweep('reward');
    await ev(() => { window.__CB__.stats.run.items = Array(6).fill('SCANNER'); window.__CB__.Campaign.offerReward({ id: 'rw', floor: 3, type: 'ELITE' }, 60, ''); }); await sweep('elite reward');
    await ev(() => window.__CB__.Campaign.offerMod({ id: 'rw', floor: 5 })); await sweep('mod bay');
    for (const b of ['WARDEN', 'MIMIC', 'OVERSEER']) { await ev((b) => window.__CB__.Campaign.openBossIntro({ boss: b, oppId: window.__CB__.BOSSES[b].oppId }), b); await sweep(`boss ${b}`); }
    await ev(() => { const cb = window.__CB__; cb.stats.run.mods = cb.MOD_IDS.slice(); cb.Campaign.renderMap(); document.querySelectorAll('.map-mod').forEach((b) => b.click()); }); await sweep('mod info');
    await closeAll(page);
    for (const opp of ['VEX_CAUTIOUS', 'VEX_GAMBLER', 'VEX_CALC', 'MIRA', 'KNOX', 'ECHO']) {
      await ev((opp) => {
        const cb = window.__CB__;
        cb.Campaign.start(777); cb.stats.run.mods = cb.MOD_IDS.slice();
        cb.startMatch({ mode: 'CAMPAIGN', stage: 'MIRAGE', oppId: opp, hp: 4, p1MaxHp: 5, mods: cb.MOD_IDS.slice(), newItems: ['SCANNER', 'SHUNT'], sectorTag: 'FLOOR 2/8', campaignNode: cb.stats.run.map[0][0].id },
          false, { p1Hp: 5, p1Items: [], runCr: 0, rounds: 0, hits: 0, ejected: 0, bluffs: 0, turningPoint: 'Steady exchange — no climax logged.', tpPriority: 0 });
        cb.flush(() => cb.phase === 'TURN' || cb.phase === 'RESOLVING');
      }, opp);
      await sweep(`duel ${opp}`);
      for (let k = 0; k < 10; k++) {
        const state = await ev(() => {
          const cb = window.__CB__; const G = cb.G;
          if (!G || cb.phase === 'GAMEOVER') return 'over';
          G.p1.hp = Math.max(G.p1.hp, 2);
          if (cb.phase === 'TURN') {
            const types = ['SCANNER', 'SPLICE', 'SURGE', 'GROUND', 'SHUNT', 'FUSE', 'PATCH', 'DECOY', 'EJECT'];
            G.p1.items.push({ type: types[Math.floor(Math.random() * types.length)], locked: false });
            try { cb.useItem('P1', Math.floor(Math.random() * G.p1.items.length)); } catch { /* item refused */ }
            cb.flush(null, 200);
            if (cb.phase === 'TURN') cb.fire(Math.random() < 0.5 ? 'OPP' : 'SELF');
          }
          cb.flush(() => cb.phase === 'TURN' || cb.phase === 'GAMEOVER', 800);
          return 'ok';
        });
        await sweep(`duel ${opp} ${k}`);
        if (state === 'over') break;
      }
      await ev(() => { const cb = window.__CB__; if (cb.G) { cb.G.p2.hp = 0; cb.G.p1.hp = Math.max(1, cb.G.p1.hp); cb.endMatch(true); } });
      await sweep(`result ${opp}`);
      await closeAll(page);
    }
    return found;
  });
  assert.deepEqual(found, []);
});

test('the receipt turning point names who did it, in both languages', async () => {
  for (const lang of ['en', 'el']) {
    const r = await withGame(async (page) => page.evaluate(() => {
      Lang.set(document.documentElement.lang, false);
      const cb = window.__CB__;
      const out = {};
      // Solo duel against MIRA: the rival fills the rail
      T.start('MIRA');
      let G = cb.G; G.rounds = 2; G.turns = 3;
      cb.chargeRail(4, 'BLANK', 'P2');
      out.rival = turningPointText(G.turningPoint, false);
      // The player fills the rail: "You", never "P1"
      G.tpPriority = 0; G.rounds = 4; G.turns = 1; G.p1.hp = 4;
      cb.chargeRail(4, 'BLANK', 'P1');
      out.you = turningPointText(G.turningPoint, false);
      // A Campaign receipt shows who the duel was against, here the boss
      T.start('ECHO', { boss: 'MIMIC', hp: 6 });
      G = cb.G; G.rounds = 1; G.turns = 2; G.tpPriority = 0;
      cb.chargeRail(4, 'BLANK', 'P1');
      out.boss = turningPointText(G.turningPoint, true);
      out.stored = G.turningPoint;
      out.legacy = turningPointText('R2 T1: P1 filled the ARC RAIL and took the jolt.');
      out.none = turningPointText('Steady exchange — no climax logged.');
      return out;
    }), { lang });
    if (lang === 'en') {
      assert.equal(r.rival, 'Round 2, turn 3: MIRA-0 filled the ARC RAIL and took the jolt.');
      assert.equal(r.you, 'Round 4, turn 1: You filled the ARC RAIL and took the jolt.');
      assert.equal(r.boss, 'Round 1, turn 2 vs MIMIC: You filled the ARC RAIL and took the jolt.');
      assert.equal(r.legacy, 'Round 2, turn 1: You filled the ARC RAIL and took the jolt.');
      assert.equal(r.none, 'Steady exchange — no climax logged.');
    } else {
      assert.equal(r.rival, 'Γύρος 2, σειρά 3: Η MIRA-0 γέμισε την ARC RAIL και έφαγε το jolt.');
      assert.equal(r.you, 'Γύρος 4, σειρά 1: Γέμισες την ARC RAIL και έφαγες το jolt.');
      assert.equal(r.boss, 'Γύρος 1, σειρά 2 εναντίον MIMIC: Γέμισες την ARC RAIL και έφαγες το jolt.');
      assert.equal(r.none, 'Σταθερή ανταλλαγή — δεν καταγράφηκε κάποια κορύφωση.');
    }
    assert.match(r.stored, /^tp1\|1\|2\|MIMIC\|/, 'saved as data, not as finished text');
    assert.doesNotMatch(`${r.rival} ${r.you} ${r.boss}`, /\bP1\b|\bP2\b/);
  }
});

test('the receipt in a Campaign never shows another rival\'s name as the one who acted (boss fight after a VEX-9 duel)', () => withGame(async (page) => {
  const r = await page.evaluate(() => {
    const cb = window.__CB__;
    // The moment came from an earlier duel against VEX-9; the boss is MIMIC
    const tp = 'tp1|2|1|VEX-9|VEX-9 filled the ARC RAIL and took the jolt.';
    return turningPointText(tp, true);
  });
  assert.equal(r, 'Γύρος 2, σειρά 1 εναντίον VEX-9: Ο VEX-9 γέμισε την ARC RAIL και έφαγε το jolt.');
}));

test('home buttons RIVALS, LORE, SETTINGS and FEEDBACK are at least 44px tall on a 375px phone, in both languages, and their text fits', async () => {
  for (const lang of ['el', 'en']) {
    const r = await withGame((page) => page.evaluate(() => {
      const ids = ['btnRivals', 'btnLore', 'btnHomeSet', 'btnHomeFeedback'];
      return {
        sizes: ids.map((id) => { const b = document.getElementById(id); const q = b.getBoundingClientRect(); return [id, Math.round(q.width), Math.round(q.height), b.scrollWidth <= b.clientWidth + 1 && b.scrollHeight <= b.clientHeight + 1]; }),
        overflowX: document.documentElement.scrollWidth > window.innerWidth
      };
    }), { lang, viewport: { width: 375, height: 772 } });
    for (const [id, w, h, fits] of r.sizes) { assert.ok(h >= 44 && w >= 44, `${lang} ${id} is ${w}x${h}`); assert.ok(fits, `${lang} ${id} text is cut off`); }
    assert.equal(r.overflowX, false, `${lang}: no sideways scroll`);
  }
});

test('Greek on a 375px phone: item labels, trigger buttons and the hint line are not cut off', () => withGame(async (page) => {
  const r = await page.evaluate(() => {
    Lang.set('el', false);
    const G = window.T.start('VEX_CAUTIOUS');
    G.p1.items = ['SCANNER', 'EJECT', 'SPLICE', 'SURGE', 'GROUND', 'SHUNT'].map((type) => ({ type, locked: false }));
    window.__CB__.render();
    const cut = [];
    for (const el of document.querySelectorAll('.it-sub, .it-nm, .trig-t, .trig-s, #btnPause, #toastBar')) {
      if (el.offsetParent === null) continue;
      if (el.scrollWidth > el.clientWidth + 1) cut.push(`${el.className || el.id}: ${el.textContent}`);
    }
    return cut;
  });
  assert.deepEqual(r, []);
}, { viewport: { width: 375, height: 772 } }));

test('the feedback privacy note names every field that is sent, in English and Greek', async () => {
  const fields = await withGame((page) => page.evaluate(() => {
    const lines = Feedback.details({ ua: 'Android', w: 390, h: 800 }).split('\n').map((l) => l.split(':')[0]);
    return lines;
  }));
  // Version, Device, Window | Language | installed app/browser, Screen | Mode, Errors
  assert.deepEqual(fields.slice(0, 3), ['Version', 'Device', 'Window']);
  const en = await withGame((page) => page.evaluate(() => document.getElementById('fbPrivacy').textContent), { lang: 'en' });
  for (const w of ['app version', 'device type', 'window size', 'browser language', 'installed app', 'current screen', 'game mode', 'error messages', 'No name, no email, nothing from your save']) assert.ok(en.includes(w), `EN note lacks "${w}"`);
  const el = await withGame((page) => page.evaluate(() => document.getElementById('fbPrivacy').textContent));
  for (const w of ['έκδοση', 'τύπο συσκευής', 'μέγεθος παραθύρου', 'γλώσσα του browser', 'εγκατεστημένη εφαρμογή', 'τρέχουσα οθόνη', 'mode του παιχνιδιού', 'μηνύματα σφάλματος', 'τίποτα από το save σου']) assert.ok(el.includes(w), `EL note lacks "${w}"`);
});
