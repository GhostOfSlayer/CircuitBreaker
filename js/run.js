// CircuitBreaker: the Night (seven tables, a pot that doubles, leave or go on) and the Daily (three tables, the same for everyone).
// Plain JSON made from a seed, so a night can be saved and continued.
'use strict';
const Run = (() => {
  const node = typeof module !== 'undefined', D = node ? require('./duel.js') : Duel, R = node ? require('./rivals.js') : { RIVALS, BOSSES };
  const NIGHT = [{ hp: 3, pool: ['DIM'] }, { hp: 4, pool: ['FLICK', 'AMPER'] }, { hp: 4, pool: ['CAGE'] }, { hp: 5, pool: ['AMPER', 'VERA', 'FLICK'] }, { hp: 5, pool: ['TWIN'] }, { hp: 5, pool: ['GLINT', 'NIXIE', 'VERA'] }, { hp: 7, pool: ['ARC'] }];
  const DAILY = [{ hp: 4, pool: ['DIM', 'FLICK', 'AMPER'] }, { hp: 4, pool: ['VERA', 'GLINT', 'NIXIE'] }, { hp: 5, pool: ['CAGE', 'TWIN'] }];
  const PERKS = ['BODY', 'LENS', 'FUSED', 'POCKET', 'OVERLOAD', 'SPARE'], HP = 5;
  function rng(seed, salt) { let a = (seed ^ Math.imul(salt + 1, 0x9E3779B1)) >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const draw = (r, a) => a.splice(r() * a.length | 0, 1)[0];
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const plan = (run) => run.day ? DAILY : NIGHT;
  const pot = (at) => at ? 100 * 2 ** (at - 1) : 0; // what you may leave with after `at` wins: 100, 200, 400 … 6400
  function create({ seed = Math.random() * 2 ** 32 >>> 0, day = '', hard = 0 } = {}) {
    if (day) seed = hash('lamps ' + day);
    const run = { v: 3, seed, day, hard, at: 0, perks: [], beat: [], bag: [], left: 0, step: 'path', id: '', duel: null, offer: null, over: '' };
    run.id = next(run); return run;
  }
  function next(run) { const r = rng(run.seed, run.at * 2), pool = plan(run)[run.at].pool.filter((id) => !run.beat.includes(id)); return pool[r() * pool.length | 0]; }
  // The hard night: signs are easier to miss and easier to fake, and every rival has one more life.
  const rival = (run) => { const b = [...R.RIVALS, ...R.BOSSES].find((x) => x.id === run.id); return run.hard ? { ...b, hit: b.sign === 'pair' ? 1 : b.hit - 0.1, slip: b.sign === 'pair' ? 0 : b.slip + 0.1, wit: b.wit + 0.3 } : b; };
  function sit(run) {
    const w = rival(run), r = rng(run.seed, run.at * 2 + 90), has = (p) => run.perks.includes(p), mine = HP + run.perks.filter((p) => p === 'BODY').length, theirs = plan(run)[run.at].hp + run.hard;
    const bag = [...(has('LENS') ? ['TESTER'] : []), ...(has('FUSED') ? ['FUSE'] : []), ...(has('POCKET') ? [D.AIDS[r() * 6 | 0]] : []), ...run.bag]; // a full bag drops what was carried over, never what was promised
    run.duel = D.create({ hp: [mine, theirs], floor: w.floor, rule: w.rule, perks: run.perks, bag: [bag, w.boss ? [D.AIDS[r() * 6 | 0]] : []], seed: r() * 2 ** 32 >>> 0 }); run.step = 'duel';
    return run.duel;
  }
  function settle(run) {
    const d = run.duel; run.duel = null;
    if (d.winner !== 0) { run.over = 'lost'; run.step = 'over'; return run; }
    run.beat.push(run.id); run.bag = d.bag[0].slice(); run.left += d.hp[0]; run.at++;
    if (run.at === plan(run).length) { run.over = 'won'; run.step = 'over'; return run; }
    const r = rng(run.seed, run.at * 2 + 1), can = PERKS.filter((p) => p === 'BODY' ? run.perks.filter((x) => x === p).length < 2 : !run.perks.includes(p));
    run.offer = can.length > 1 ? [draw(r, can), draw(r, can)] : can; run.step = 'reward'; return run;
  }
  function take(run, i) { run.perks.push(run.offer[i]); run.offer = null; run.step = 'path'; run.id = next(run); return run; }
  function leave(run) { run.over = 'left'; run.step = 'over'; run.offer = null; return run; }
  const score = (run) => run.day ? run.at * 100 + run.left * 10 : run.over === 'lost' ? 0 : pot(run.at) * (run.hard ? 2 : 1) * (run.over === 'won' ? 2 : 1);
  return { create, plan, pot, rival, sit, settle, take, leave, score, dayKey, PERKS, HP };
})();
if (typeof module !== 'undefined') module.exports = Run;
