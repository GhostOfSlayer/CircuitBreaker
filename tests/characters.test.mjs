// Characters: every rival and boss has a story, dialogue and a readable tell,
// the tells follow each character's honesty, results are remembered per rival,
// and the RIVALS dossier shows it all.
import test from 'node:test';
import assert from 'node:assert/strict';
import { useGame, launch, openGame } from './harness.mjs';

const game = useGame(test);

test('every rival and boss has a full character sheet', async () => {
  const r = await game((T) => {
    const ids = [...Object.keys(T.cb.consts.OPPONENTS), ...Object.keys(T.cb.BOSSES)];
    const need = ['meet', 'aimOpp', 'aimSelf', 'win', 'lose'];
    const bad = [];
    for (const id of ids) {
      const c = T.cb.CHARACTERS[id];
      if (!c) { bad.push(`${id}: missing`); continue; }
      for (const k of ['role', 'bio', 'style', 'tell']) if (typeof c[k] !== 'string' || c[k].length < 4) bad.push(`${id}: ${k}`);
      if (!(c.honesty >= 0 && c.honesty <= 1)) bad.push(`${id}: honesty`);
      for (const k of need) if (!Array.isArray(c.lines[k]) || !c.lines[k].length) bad.push(`${id}: lines.${k}`);
    }
    return { bad, order: T.cb.CHARACTER_ORDER.slice().sort(), ids: ids.sort() };
  });
  assert.deepEqual(r.bad, []);
  assert.deepEqual(r.order, r.ids);
});

test('KNOX is always honest and says when he is sure', async () => {
  const r = await game((T) => {
    T.start('KNOX');
    const L = T.cb.CHARACTERS.KNOX.lines;
    const out = [];
    for (const [target, sure] of [['OPP', true], ['SELF', false], ['OPP', false], ['SELF', true]]) {
      for (let i = 0; i < 20; i++) {
        const t = T.cb.rivalTell(target, sure, null, Math.random);
        const pool = target === 'OPP' ? L.aimOpp : L.aimSelf;
        const prefix = sure ? L.sure[0] : L.unsure[0];
        out.push(t.honest && t.line.startsWith(prefix + ' ') && pool.includes(t.line.slice(prefix.length + 1)));
      }
    }
    return out.every(Boolean);
  });
  assert.ok(r);
});

test('the tell is shown above the rival right before it shoots, and matches the shot', async () => {
  const r = await game((T) => {
    T.start('KNOX');
    T.setup({ turn: 'P2', chamber: ['LIVE', 'LIVE'], p2Hp: 5 });
    const shot = T.aiDecide();
    const G = T.cb.G;
    return { shot, tell: G.lastTell, bark: G.bark, L: T.cb.CHARACTERS.KNOX.lines };
  });
  assert.equal(r.shot, 'OPP');
  assert.equal(r.tell.target, 'OPP');
  assert.equal(r.tell.honest, true);
  assert.equal(r.bark, r.tell.line);
  assert.ok(r.L.aimOpp.some((l) => r.bark.endsWith(l)), r.bark);
  assert.ok(r.bark.startsWith(r.L.sure[0]), 'an all-live chamber is a sure read: ' + r.bark);
});

test('MIRA lies about half the time and her lies point the wrong way', async () => {
  const r = await game((T) => {
    T.start('MIRA');
    const L = T.cb.CHARACTERS.MIRA.lines;
    const lie = T.cb.rivalTell('OPP', false, null, () => 0.9);
    const truth = T.cb.rivalTell('OPP', false, null, () => 0.1);
    let honest = 0;
    for (let i = 0; i < 2000; i++) if (T.cb.rivalTell('SELF', false, null, Math.random).honest) honest++;
    return { lie, truth, lieOk: L.aimSelf.includes(lie.line), truthOk: L.aimOpp.includes(truth.line), rate: honest / 2000 };
  });
  assert.equal(r.lie.honest, false);
  assert.ok(r.lieOk);
  assert.equal(r.truth.honest, true);
  assert.ok(r.truthOk);
  assert.ok(r.rate > 0.42 && r.rate < 0.58, `rate ${r.rate}`);
});

test('the GAMBLER tells the truth about 8 times in 10', async () => {
  const rate = await game((T) => {
    T.start('VEX_GAMBLER');
    let honest = 0;
    for (let i = 0; i < 3000; i++) if (T.cb.rivalTell(i % 2 ? 'OPP' : 'SELF', false, null, Math.random).honest) honest++;
    return honest / 3000;
  });
  assert.ok(rate > 0.74 && rate < 0.86, `rate ${rate}`);
});

test('VEX CALC says nothing useful, ECHO mirrors your last shot', async () => {
  const r = await game((T) => {
    T.start('VEX_CALC');
    const calc = T.cb.rivalTell('OPP', true, null, Math.random);
    T.start('ECHO');
    T.setup({ chamber: ['BLANK', 'LIVE', 'LIVE'] });
    T.shoot('SELF');
    const G = T.cb.G;
    const echo = T.cb.rivalTell('OPP', false, G.lastP1Shot, Math.random);
    return { calc, last: G.lastP1Shot, echo, L: T.cb.CHARACTERS.ECHO.lines };
  });
  assert.equal(r.calc.line, '…');
  assert.equal(r.calc.honest, false);
  assert.equal(r.last, 'SELF');
  assert.equal(r.echo.mirror, true);
  assert.ok(r.L.mirrorSelf.includes(r.echo.line));
});

test('the opening line depends on how the last duel against that rival went', async () => {
  const r = await game((T) => {
    const C = T.cb.CHARACTERS.MIRA.lines;
    const intro = (mem) => { T.cb.stats.mem.MIRA = mem; T.start('MIRA'); return T.cb.G.bark; };
    return {
      fresh: C.meet.includes(intro(undefined)),
      won: C.rematchWon.includes(intro('win')),
      lost: C.rematchLost.includes(intro('loss'))
    };
  });
  assert.deepEqual(r, { fresh: true, won: true, lost: true });
});

test('a finished duel is recorded per rival and the rival gets the last word', async () => {
  const r = await game((T) => {
    T.cb.stats.record = {};
    T.start('KNOX');
    T.cb.G.p2.hp = 0;
    T.cb.endMatch(true);
    const quote = document.getElementById('recQuote');
    const won = { record: { ...T.cb.stats.record.KNOX }, quote: quote.textContent, hidden: quote.classList.contains('hidden') };
    T.start('KNOX');
    T.cb.G.p1.hp = 0;
    T.cb.endMatch(false);
    const saved = JSON.parse(localStorage.getItem('circuit_breaker_save_v14_3')).data.cb13_stats.record;
    return { won, lost: { ...T.cb.stats.record.KNOX }, quote: quote.textContent, saved, L: T.cb.CHARACTERS.KNOX.lines };
  });
  assert.deepEqual(r.won.record, { w: 1, l: 0 });
  assert.equal(r.won.hidden, false);
  assert.ok(r.L.lose.some((l) => r.won.quote === `KNOX: “${l}”`), r.won.quote);
  assert.deepEqual(r.lost, { w: 1, l: 1 });
  assert.ok(r.L.win.some((l) => r.quote === `KNOX: “${l}”`), r.quote);
  assert.deepEqual(r.saved.KNOX, { w: 1, l: 1 });
});

test('a campaign duel win counts in the record and the reward shows the rival\'s last word', async () => {
  const r = await game((T) => {
    T.cb.stats.record = {};
    const C = T.cb.Campaign;
    C.start(5);
    const node = C.available()[0];
    C.enter(node.id);
    const G = T.cb.G;
    const id = G.oppDef.id;
    G.p2.hp = 0;
    T.cb.endMatch(true);
    return { rec: T.cb.stats.record[id], text: document.getElementById('choiceModal').textContent, name: G.oppDef.name };
  });
  assert.deepEqual(r.rec, { w: 1, l: 0 });
  assert.ok(r.text.includes(`${r.name}: “`), r.text);
});

test('the RIVALS dossier lists every character with its record and tell', async () => {
  const r = await game((T) => {
    T.cb.stats.record = { MIRA: { w: 3, l: 1 } };
    document.getElementById('btnRivals').click();
    const open = document.getElementById('rivalsModal').classList.contains('open');
    const cards = [...document.querySelectorAll('#rivalsBody .rival-card')];
    const mira = cards.find((c) => /MIRA/.test(c.textContent));
    const knox = cards.find((c) => /KNOX/.test(c.textContent));
    const bosses = document.querySelectorAll('#rivalsBody .rival-card.boss').length;
    document.getElementById('btnRivalsClose').click();
    return { open, count: cards.length, bosses, mira: mira.textContent, knox: knox.textContent, closed: !document.getElementById('rivalsModal').classList.contains('open') };
  });
  assert.ok(r.open);
  assert.equal(r.count, 9);
  assert.equal(r.bosses, 3);
  assert.match(r.mira, /W 3 · L 1/);
  assert.match(r.mira, /liar/i);
  assert.match(r.knox, /NOT MET/);
  assert.ok(r.closed);
});

test('a save from before the dossier loads with an empty record', async () => {
  const { browser, context } = await launch();
  try {
    await context.addInitScript(() => {
      localStorage.setItem('circuit_breaker_save_v14_3', JSON.stringify({ version: 14.3, data: { cb13_stats: { ver: 14.3, bank: 50, wins: 1, lore: [1], mem: { KNOX: 'win' }, tutorialDone: true, perks: [] } } }));
    });
    const page = await openGame(context);
    const r = await page.evaluate(() => ({ record: window.__CB__.stats.record, mem: window.__CB__.stats.mem, bank: window.__CB__.stats.bank }));
    assert.deepEqual(page.errors, []);
    assert.deepEqual(r, { record: {}, mem: { KNOX: 'win' }, bank: 50 });
  } finally { await browser.close(); }
});
