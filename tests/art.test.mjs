// Painted art (assets/art): files and offline cache, mood -> expression, the duel
// portrait and table rival using the paintings, bosses, and the SVG fallback.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useGame } from './harness.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const game = useGame(test);

const RIVALS = ['VEX_CAUTIOUS', 'VEX_GAMBLER', 'VEX_CALC', 'MIRA', 'KNOX', 'ECHO'];
const BOSS_IDS = ['WARDEN', 'MIMIC', 'OVERSEER'];
const KEYS = [
  ...RIVALS.flatMap((id) => ['calm', 'smirk', 'hurt'].flatMap((x) => [`${id}-${x}`, `faces/${id}-${x}`])),
  ...BOSS_IDS.flatMap((id) => [id, `faces/${id}`]),
  'arena', 'shotgun', 'rail'
];

test('every painting exists, is a small webp and is cached for offline play', () => {
  const sw = readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  for (const k of KEYS) {
    const file = path.join(ROOT, 'assets/art', `${k}.webp`);
    assert.ok(existsSync(file), `missing ${k}.webp`);
    const buf = readFileSync(file);
    assert.equal(buf.subarray(8, 12).toString(), 'WEBP', `${k} is webp`);
    assert.ok(buf.length < 160 * 1024, `${k}.webp under 160 KB`);
    assert.ok(sw.includes(`'./assets/art/${k}.webp'`), `${k} precached in sw.js`);
  }
});

test('moods map to calm / smirk / hurt, and bosses use their own painting', async () => {
  const r = await game(() => ({
    exprs: ['idle', 'think', 'smug', 'win', 'hit', 'panic', 'dead', 'corrupt'].map(artExpr),
    rival: artKey('MIRA', 'hit', true),
    boss: [artKey('WARDEN', 'hit'), artKey('MIMIC', 'idle', true)],
    unknown: artKey('DUELIST')
  }));
  assert.deepEqual(r.exprs, ['calm', 'calm', 'smirk', 'smirk', 'hurt', 'hurt', 'hurt', 'hurt']);
  assert.equal(r.rival, 'faces/MIRA-hurt');
  assert.deepEqual(r.boss, ['WARDEN', 'faces/MIMIC']);
  assert.equal(r.unknown, null);
});

test('the duel portrait changes expression: hurt when hit, smirk when it lands a shot', async () => {
  const r = await game((T) => {
    const src = () => (document.querySelector('#crtBox .art-img') || {}).getAttribute?.('src') || '';
    T.start('KNOX'); T.setup({ chamber: ['LIVE', 'LIVE'], p1Hp: 4, p2Hp: 4 });
    const calm = src();
    T.shoot('OPP');
    const hurt = src();
    T.setup({ turn: 'P2', chamber: ['LIVE', 'LIVE'], p1Hp: 4, p2Hp: 4 });
    T.shoot('OPP', true);
    const smirk = src();
    const svgKept = !!document.querySelector('#crtBox .art-wrap > svg');
    return { calm, hurt, smirk, svgKept };
  });
  assert.match(r.calm, /faces\/KNOX-calm\.webp/);
  assert.match(r.hurt, /faces\/KNOX-hurt\.webp/);
  assert.match(r.smirk, /faces\/KNOX-smirk\.webp/);
  assert.ok(r.svgKept, 'SVG stays under the painting as a fallback');
});

test('a boss duel shows the boss painting; 1v1 keeps the drawn duelist', async () => {
  const r = await game((T) => {
    T.start('ECHO', { boss: 'MIMIC', hp: 6 });
    const boss = document.querySelector('#crtBox .art-img')?.getAttribute('src') || '';
    const id = currentArtId(T.cb.G.oppDef);
    T.cb.G.is2P = true;
    const twoP = currentArtId(T.cb.G.oppDef);
    T.cb.G.is2P = false;
    return { boss, id, twoP };
  });
  assert.match(r.boss, /faces\/MIMIC\.webp/);
  assert.equal(r.id, 'MIMIC');
  assert.equal(r.twoP, null);
});

test('paintings load and the table draws with them without errors', async () => {
  const r = await game(async (T) => {
    T.start('VEX_GAMBLER'); T.setup({ chamber: ['LIVE', 'BLANK'], rail: 2 });
    preloadArt(['VEX_GAMBLER']);
    const keys = ['arena', 'shotgun', 'rail', 'VEX_GAMBLER-calm', 'VEX_GAMBLER-smirk', 'VEX_GAMBLER-hurt'];
    for (let i = 0; i < 100 && !keys.every((k) => artImg(k)); i++) await new Promise((res) => setTimeout(res, 50));
    const loaded = keys.filter((k) => artImg(k)).length;
    for (const mood of ['idle', 'smug', 'hit', 'panic', 'dead', 'win']) { drawFace(mood, mood === 'hit'); drawArena(0.016); }
    return { loaded, total: keys.length };
  });
  assert.equal(r.loaded, r.total);
});

test('a missing painting falls back to the SVG portrait', async () => {
  const r = await game(async () => {
    const box = document.createElement('div');
    box.className = 'portrait-box';
    box.innerHTML = artFaceHTML('faces/NOPE-calm', buildPortraitSVG(OPPONENTS.MIRA, 'idle', null, 46));
    document.body.appendChild(box);
    for (let i = 0; i < 60 && !box.querySelector('.art-off'); i++) await new Promise((res) => setTimeout(res, 50));
    const wrap = box.querySelector('.art-wrap');
    return { off: wrap.classList.contains('art-off'), svgShown: getComputedStyle(wrap.querySelector('svg')).display !== 'none', img: artImg('NOPE-calm') };
  });
  assert.ok(r.off);
  assert.ok(r.svgShown);
  assert.equal(r.img, null);
});

test('paintings are preloaded only for who is up now and next, not every rival', async () => {
  const r = await game((T) => {
    const keys = () => Object.keys(artCache).filter((k) => !k.startsWith('faces/'));
    const fresh = () => { for (const k of Object.keys(artCache)) delete artCache[k]; };
    fresh(); preloadArt([SOLO_SECTORS[0].oppId]);
    const home = keys().sort();
    const ids = {
      solo1: matchArtIds(soloCfg(SOLO_SECTORS[0])),
      solo9: matchArtIds(soloCfg(SOLO_SECTORS[8])),
      iron: matchArtIds({ mode: 'IRONMAN', oppId: IRON_STAGES[0].oppId, sectorIndex: 0 }),
      boss: matchArtIds({ mode: 'CAMPAIGN', oppId: 'ECHO', boss: 'MIMIC' }),
      duo: matchArtIds({ mode: '1V1', is2P: true, oppId: 'KNOX' })
    };
    fresh(); T.start('MIRA'); // a Solo sector-1 config: MIRA now, sector 2's VEX_CAUTIOUS next
    const duel = keys().filter((k) => /-(calm|smirk|hurt)$/.test(k)).sort();
    return { home, ids, duel };
  });
  assert.deepEqual(r.home, ['VEX_CAUTIOUS-calm', 'VEX_CAUTIOUS-hurt', 'VEX_CAUTIOUS-smirk', 'arena', 'rail', 'shotgun']);
  assert.deepEqual(r.ids.solo1, ['VEX_CAUTIOUS']); // sector 2 is VEX_CAUTIOUS again
  assert.deepEqual(r.ids.solo9, ['VEX_CALC']);
  assert.equal(r.ids.iron.length, 2);
  assert.deepEqual(r.ids.boss, ['MIMIC']);
  assert.deepEqual(r.ids.duo, []);
  assert.deepEqual(r.duel, ['MIRA-calm', 'MIRA-hurt', 'MIRA-smirk', 'VEX_CAUTIOUS-calm', 'VEX_CAUTIOUS-hurt', 'VEX_CAUTIOUS-smirk']);
});
