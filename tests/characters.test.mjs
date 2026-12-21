// Characters: every rival and boss has a story, dialogue and a readable tell,
// the tells (the rival's call on the next shell as your turn starts) follow each character's honesty, results are remembered per rival,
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

// Helper run in the page: put the player at the start of a fresh turn (not the
// opening turn of the match) with a chosen chamber and a pinned fx rng.
const atPlayerTurn = `(T, oppId, chamber, rng) => {
  T.start(oppId);
  T.setup({ turn: 'P1', chamber });
  const G = T.cb.G;
  G.rounds = 2; G.turns = 3;
  G.fxRng = rng;
  T.cb.beginTurn(false);
  return G;
}`;

test('every rival that talks has shell calls, and readChance fits its profile', async () => {
  const r = await game((T) => {
    const out = {};
    for (const id of T.cb.CHARACTER_ORDER) {
      const c = T.cb.CHARACTERS[id];
      out[id] = { chance: c.readChance, honesty: c.honesty, calls: Boolean(c.lines.readLive && c.lines.readBlank), mirror: Boolean(c.lines.mirrorSelf) };
    }
    return out;
  });
  for (const [id, c] of Object.entries(r)) {
    assert.ok(c.chance >= 0 && c.chance <= 1, `${id} readChance`);
    if (c.honesty > 0) assert.ok(c.calls && c.chance > 0, `${id} is honest > 0 so it must call shells`);
    if (c.mirror) assert.ok(c.chance > 0, `${id} mirror must speak`);
  }
  assert.equal(r.VEX_CALC.chance, 0);
  assert.equal(r.OVERSEER.chance, 0);
  assert.ok(r.KNOX.chance < r.MIRA.chance, 'KNOX talks less than MIRA');
});

test('the call comes as YOUR turn starts, about the shell you are about to fire, and stays up for the whole turn', async () => {
  const r = await game((T, src) => {
    const at = new Function('return ' + src)();
    const G = at(T, 'KNOX', ['LIVE', 'BLANK', 'BLANK'], () => 0);
    const L = T.cb.CHARACTERS.KNOX.lines;
    const chip = document.getElementById('tellRow').textContent;
    const log = document.getElementById('railLog').textContent;
    return { phase: T.cb.phase, read: G.rivalRead, bark: G.bark, chip, log, live: L.readLive };
  }, atPlayerTurn);
  assert.equal(r.phase, 'TURN', 'the player can act on it');
  assert.equal(r.read.said, 'LIVE');
  assert.equal(r.read.honest, true);
  assert.ok(r.live.includes(r.read.line));
  assert.equal(r.bark, r.read.line);
  assert.ok(r.chip.includes(r.read.line), r.chip);
  assert.ok(r.log.includes(r.read.line), r.log);
});

test('the call is settled when that shell is fired: the log says TRUE or A LIE, and the chip goes', async () => {
  const r = await game((T, src) => {
    const at = new Function('return ' + src)();
    // rng 0 -> it speaks; next draw 0.99 -> MIRA lies (honesty 0.5)
    const seq = [0, 0.99, 0];
    const G = at(T, 'MIRA', ['BLANK', 'LIVE', 'LIVE'], () => seq.length ? seq.shift() : 0.5);
    const read = { ...G.rivalRead };
    T.shoot('SELF');
    return { read, after: G.rivalRead, chip: document.getElementById('tellRow').textContent, log: document.getElementById('railLog').textContent };
  }, atPlayerTurn);
  assert.equal(r.read.honest, false);
  assert.equal(r.read.said, 'LIVE', 'a lie calls the opposite of the real BLANK');
  assert.equal(r.after, null);
  assert.ok(!r.chip.includes(r.read.line));
  assert.ok(r.log.includes('MIRA-0 called LIVE: A LIE') || /called LIVE: A LIE/.test(r.log), r.log);
});

test('EJECT settles the call, SPLICE voids it, and a new load allows a new one', async () => {
  const r = await game((T, src) => {
    const at = new Function('return ' + src)();
    let G = at(T, 'VEX_CAUTIOUS', ['LIVE', 'BLANK', 'BLANK'], () => 0);
    G.p1.items = [{ type: 'EJECT', locked: false }, { type: 'SPLICE', locked: false }];
    const first = G.rivalRead && G.rivalRead.said;
    T.cb.useItem(0);
    T.cb.flush(() => T.cb.phase === 'TURN');
    const afterEject = G.rivalRead;
    const ejectLog = document.getElementById('railLog').textContent;
    // Same load: no second call even on a new turn.
    G.turns++; T.cb.beginTurn(false);
    const sameLoad = G.rivalRead;
    // Fresh load: a call is possible again; SPLICE then voids it.
    G = at(T, 'VEX_CAUTIOUS', ['BLANK', 'LIVE', 'BLANK'], () => 0);
    G.p1.items = [{ type: 'SPLICE', locked: false }];
    const second = G.rivalRead && G.rivalRead.said;
    T.cb.useItem(0);
    return { first, afterEject, ejectLog, sameLoad, second, afterSplice: G.rivalRead };
  }, atPlayerTurn);
  assert.equal(r.first, 'LIVE');
  assert.equal(r.afterEject, null);
  assert.ok(/called LIVE: TRUE/.test(r.ejectLog), r.ejectLog);
  assert.equal(r.sameLoad, null, 'at most one call per load');
  assert.equal(r.second, 'BLANK');
  assert.equal(r.afterSplice, null);
});

test('honest rivals are always right, the GAMBLER about 8 in 10, MIRA about half', async () => {
  const r = await game((T) => {
    const rate = (id, n, extra) => {
      T.start(id, extra);
      let ok = 0;
      for (let i = 0; i < n; i++) {
        const shell = i % 2 ? 'LIVE' : 'BLANK';
        const t = T.cb.rivalRead(shell, false, Math.random);
        if (t.said === shell && t.honest) ok++;
        else if (t.said === shell || t.honest) return -1; // said and honest must agree
      }
      return ok / n;
    };
    return { knox: rate('KNOX', 400), cautious: rate('VEX_CAUTIOUS', 400), warden: rate('KNOX', 200, { boss: 'WARDEN', hp: 6 }), gambler: rate('VEX_GAMBLER', 3000), mira: rate('MIRA', 3000) };
  });
  assert.equal(r.knox, 1);
  assert.equal(r.cautious, 1);
  assert.equal(r.warden, 1);
  assert.ok(r.gambler > 0.74 && r.gambler < 0.86, `gambler ${r.gambler}`);
  assert.ok(r.mira > 0.42 && r.mira < 0.58, `mira ${r.mira}`);
});

test('VEX CALC and the OVERSEER never call a shell', async () => {
  const r = await game((T, src) => {
    const at = new Function('return ' + src)();
    const calc = at(T, 'VEX_CALC', ['LIVE', 'BLANK'], () => 0).rivalRead;
    const direct = T.cb.rivalRead('LIVE', false, () => 0);
    return { calc, direct };
  }, atPlayerTurn);
  assert.equal(r.calc, null);
  assert.equal(r.direct, null);
});

test('ECHO says how it reads you, and that read is the one its AI plays on', async () => {
  const r = await game((T, src) => {
    const at = new Function('return ' + src)();
    let G = at(T, 'ECHO', ['BLANK', 'LIVE', 'LIVE'], () => 0);
    const straight = { read: { ...G.rivalRead }, ai: T.cb.aiReadsYouAsSelfShooter() };
    T.start('ECHO');
    T.setup({ turn: 'P1', chamber: ['BLANK', 'LIVE', 'LIVE'], matchSelfBlank: 3 });
    G = T.cb.G; G.rounds = 2; G.turns = 3; G.fxRng = () => 0;
    T.cb.beginTurn(false);
    const selfish = { read: { ...G.rivalRead }, ai: T.cb.aiReadsYouAsSelfShooter() };
    return { straight, selfish, L: T.cb.CHARACTERS.ECHO.lines };
  }, atPlayerTurn);
  assert.equal(r.straight.read.mirror, true);
  assert.equal(r.straight.ai, false);
  assert.ok(r.L.mirrorOpp.includes(r.straight.read.line));
  assert.equal(r.selfish.ai, true);
  assert.equal(r.selfish.read.readsSelf, true);
  assert.ok(r.L.mirrorSelf.includes(r.selfish.read.line));
});

test('no call on the opening turn (the rival\'s intro line stands) or with one shell left', async () => {
  const r = await game((T, src) => {
    const at = new Function('return ' + src)();
    T.start('MIRA');
    const G = T.cb.G;
    G.fxRng = () => 0;
    G.rounds = 1; G.turns = 0; G.turn = 'P1'; G.readThisLoad = false; G.rivalRead = null;
    T.cb.beginTurn(false);
    const opening = G.rivalRead;
    const last = at(T, 'MIRA', ['LIVE'], () => 0).rivalRead;
    return { opening, last };
  }, atPlayerTurn);
  assert.equal(r.opening, null);
  assert.equal(r.last, null);
});

test('the rival\'s line right before it fires matches the shot (flavor, always true)', async () => {
  const r = await game((T) => {
    T.start('MIRA');
    T.setup({ turn: 'P2', chamber: ['LIVE', 'LIVE'], p2Hp: 5 });
    const shot = T.aiDecide();
    return { shot, bark: T.cb.G.bark, L: T.cb.CHARACTERS.MIRA.lines };
  });
  assert.equal(r.shot, 'OPP');
  assert.ok(r.L.aimOpp.includes(r.bark), r.bark);
});

test('rival calls never appear in a 2-player duel', async () => {
  const r = await game((T) => {
    T.cb.startMatch({ mode: '1V1', is2P: true, stage: 'STD' });
    const G = T.cb.G;
    G.turn = 'P1'; G.rounds = 2; G.turns = 3; G.fxRng = () => 0; G.chamber = ['LIVE', 'BLANK'];
    return T.cb.maybeRivalRead();
  });
  assert.equal(r, null);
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
