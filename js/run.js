// CircuitBreaker: the Climb (nine tables, three bosses) and the Daily (four tables, the same for everyone that day).
// A run is plain JSON made from a seed, so it can be saved and two players with the same seed get the same tables.
'use strict';
const Run = (() => {
  const node = typeof module !== 'undefined', D = node ? require('./duel.js') : Duel, R = node ? require('./rivals.js') : { RIVALS, BOSSES };
  const BAG = 4, HEAL = 3, MAXHP = 7;
  // Rival lives at each table, and who can sit there. null = the boss of that floor.
  const CLIMB = [
    { hp: 3, pool: ['VEX_CAUTIOUS', 'VEX_GAMBLER'] }, { hp: 4, pool: ['VEX_CAUTIOUS', 'VEX_GAMBLER', 'KNOX'] }, { hp: 4, boss: 'WARDEN' },
    { hp: 4, pool: ['VEX_GAMBLER', 'KNOX', 'MIRA'] }, { hp: 5, pool: ['KNOX', 'MIRA', 'ECHO'] }, { hp: 5, boss: 'MIMIC' },
    { hp: 5, pool: ['MIRA', 'ECHO', 'KNOX'] }, { hp: 5, pool: ['ECHO', 'VEX_CALC', 'MIRA'] }, { hp: 6, boss: 'OVERSEER' }
  ];
  const DAILY = [{ hp: 4, pool: ['VEX_CAUTIOUS', 'VEX_GAMBLER'] }, { hp: 4, pool: ['KNOX', 'MIRA'] }, { hp: 5, pool: ['ECHO', 'VEX_CALC'] }, { hp: 5, pool: null }];

  // Small seeded generator (mulberry32). `salt` gives every question its own stream, so the order of taps never matters.
  function rng(seed, salt) {
    let a = (seed ^ Math.imul(salt + 1, 0x9E3779B1)) >>> 0;
    return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const draw = (r, a) => a.splice(r() * a.length | 0, 1)[0];
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

  const plan = (run) => run.day ? DAILY : CLIMB;
  // volt = extra difficulty, 0 to 3, each on top of the last: 1 sharper rivals, 2 one more life for them, 3 less repair for you.
  function create({ seed = Math.random() * 2 ** 32 >>> 0, day = '', volt = 0 } = {}) {
    if (day) seed = hash('panel ' + day);
    const run = { v: 1, seed, day, volt, at: 0, hp: MAXHP, max: MAXHP, bag: ['SCAN', 'FUSE', 'GROUND'], lines: [null, null, null, null], score: 0, beat: [], step: 'path', table: null, duel: null, over: '' };
    run.paths = paths(run); if (day) run.table = run.paths[0];
    return run;
  }
  // One or two tables to choose from. In the Daily there is no choice, so everyone meets the same rivals.
  function paths(run) {
    const p = plan(run)[run.at], r = rng(run.seed, run.at * 3);
    if (p.boss || !p.pool) return [{ id: p.boss || draw(r, R.BOSSES.map((b) => b.id)), hp: p.hp + (run.volt > 1 ? 1 : 0), twist: '' }];
    const last = run.beat.at(-1), pool = p.pool.filter((id) => id !== last), twists = D.TWISTS.slice(), out = [];
    for (let k = 0; k < (run.day ? 1 : 2); k++) out.push({ id: draw(r, pool), hp: p.hp + (run.volt > 1 ? 1 : 0), twist: '' });
    if (run.at > 0) { if (out.length > 1) out[r() * 2 | 0].twist = draw(r, twists); else out[0].twist = draw(r, twists); }
    if (run.at > 5) out.forEach((o) => { if (!o.twist) o.twist = draw(r, twists); });
    return out;
  }
  const rival = (run) => { const b = [...R.RIVALS, ...R.BOSSES].find((x) => x.id === run.table.id); return { ...b, skill: Math.min(1, b.skill + (run.volt ? 0.2 : 0)) }; };
  function sit(run, i) {
    run.table = run.paths[i]; run.step = 'duel';
    const t = run.table;
    run.duel = D.create({ hp: [run.hp, t.hp], max: [run.max, t.hp], rule: rival(run).rule, twist: t.twist, bag: [run.bag, []], lines: run.lines, trust: run.trust });
    return run.duel;
  }
  // Call when run.duel is over. Moves on to the rewards, or ends the run.
  function settle(run) {
    const d = run.duel, won = d.winner === 0; run.bag = d.bag[0].slice(); run.trust = d.trust; run.duel = null;
    if (!won) { run.over = 'lost'; run.step = 'over'; return run; }
    run.hp = d.hp[0]; run.beat.push(run.table.id);
    run.score += 100 * (run.at + 1) + 10 * run.hp;
    if (run.at === plan(run).length - 1) { run.over = 'won'; run.step = 'over'; run.score += 500 + 250 * run.volt; return run; }
    run.hp = Math.min(run.max, run.hp + HEAL - (run.volt > 2 ? 1 : 0)); run.step = 'reward'; run.offer = offer(run);
    return run;
  }
  function offer(run) {
    const r = rng(run.seed, run.at * 3 + 1), out = [], lines = D.LINES.filter((l) => !run.lines.includes(l)), items = D.ITEMS.slice();
    const boss = !plan(run)[run.at].pool;
    if (lines.length && run.lines.includes(null)) out.push({ kind: 'line', id: draw(r, lines) });
    if (boss && lines.length && run.lines.includes(null)) out.push({ kind: 'line', id: draw(r, lines) });
    out.push({ kind: 'items', ids: [draw(r, items), draw(r, items)] });
    if (!boss || out.length < 3) out.push(r() < 0.5 && (run.day || run.hp < run.max) ? { kind: 'heal' } : { kind: 'max' }); // no repair for someone who is whole
    if (out.length < 3) out.push({ kind: 'items', ids: [draw(r, items), draw(r, items)] });
    return out;
  }
  // slot = where a special line goes (0..3); i = -1 takes nothing
  function take(run, i, slot = -1) {
    const o = run.offer[i] || {};
    if (o.kind === 'line') { const at = run.lines[slot] === null ? slot : run.lines.indexOf(null); run.lines[at] = o.id; }
    if (o.kind === 'items') run.bag = run.bag.concat(o.ids).slice(0, BAG);
    if (o.kind === 'heal') run.hp = Math.min(run.max, run.hp + 4);
    if (o.kind === 'max') { run.max++; run.hp = Math.min(run.max, run.hp + 2); }
    run.at++; run.step = 'path'; run.offer = null; run.paths = paths(run); run.table = null;
    return run;
  }
  return { create, plan, paths, rival, sit, settle, offer, take, dayKey, hash, rng, BAG, MAXHP };
})();
if (typeof module !== 'undefined') module.exports = Run;
