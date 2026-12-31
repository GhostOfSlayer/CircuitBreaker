// CircuitBreaker: the Night (seven tables, a pot that grows, leave or go on), the Daily (three tables, the same for everyone)
// and ARC's night (seven tables with one set of lives, in a city that pays for every life you take back).
// Plain JSON made from a seed, so a night can be saved and continued.
'use strict';
const Run = (() => {
  const node = typeof module !== 'undefined', D = node ? require('./duel.js') : Duel, R = node ? require('./rivals.js') : { RIVALS, BOSSES, GUEST };
  const NIGHT = [{ hp: 4, pool: ['DIM'] }, { hp: 7, pool: ['FLICK', 'AMPER'] }, { hp: 6, pool: ['CAGE'] }, { hp: 10, pool: ['AMPER', 'VERA', 'FLICK'] }, { hp: 9, pool: ['TWIN'] }, { hp: 11, pool: ['GLINT', 'NIXIE', 'VERA'] }, { hp: 12, pool: ['ARC'] }];
  const DAILY = [{ hp: 6, pool: ['DIM', 'FLICK', 'AMPER'] }, { hp: 6, pool: ['VERA', 'GLINT', 'NIXIE'] }, { hp: 7, pool: ['CAGE', 'TWIN'] }];
  // You are ARC. The lives last the whole night. After each table: take current from the city (a district goes dark), a firmer hold on your light, or an aid.
  const SIEGE = [{ hp: 5, pool: ['DIM'] }, { hp: 8, pool: ['FLICK', 'AMPER'] }, { hp: 9, pool: ['FLICK', 'AMPER', 'VERA'] }, { hp: 11, pool: ['GLINT', 'VERA'] }, { hp: 11, pool: ['NIXIE', 'GLINT'] }, { hp: 12, pool: ['FLICK', 'AMPER', 'VERA', 'GLINT', 'NIXIE'] }, { hp: 12, pool: ['NYX'] }];
  const ARC = { HP: 12, HOLD: 2, DRAIN: 4, CITY: 7, LOW: 4, GIVE: 3 }; // after table LOW the power fails: ARC gives lives of its own, or a district goes dark
  const PERKS = ['BODY', 'LENS', 'FUSED', 'POCKET', 'OVERLOAD', 'SPARE'], HP = 6;
  const SHOP = { WHISPER: 3000, HONOR: 6000, BAIT: 10000, DARE: 16000 }; // rewards you buy once with what you walked away with; after that a night offers them
  const POT = [0, 1600, 2900, 4300, 5900, 7700, 9600, 12800]; // what you may leave with after so many wins. Each step adds less compared to what you risk: a player who wins 6 tables in 10 does best to leave after the second, one who reads the signs should stay
  const EVENTS = ['OUTAGE', 'DOUBLE', 'MERCY'], CUT = 4, BET = { hp: 2, pot: 1500 }; // something rare happens at one table of most nights
  function rng(seed, salt) { let a = (seed ^ Math.imul(salt + 1, 0x9E3779B1)) >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const draw = (r, a) => a.splice(r() * a.length | 0, 1)[0];
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const plan = (run) => run.day ? DAILY : run.arc ? SIEGE : NIGHT;
  const pot = (at) => POT[at];
  // Who gives itself away how, this time: a sign for each lamp and what it means. GLINT, NIXIE and ARC keep their sign and TWIN its rule; only the meaning changes.
  function deal(seed) {
    const r = rng(seed, 500), cues = ['flicker', 'smile', 'glow', 'slow', 'flicker'], out = {}, mean = (n) => ['lie', 'truth', 'live'][r() * n | 0];
    const grin = cues.splice(1, 1)[0]; out.VERA = draw(r, cues); cues.push(grin); // her calm face already smiles
    for (const id of ['DIM', 'FLICK', 'AMPER', 'CAGE']) out[id] = draw(r, cues);
    for (const id in out) out[id] = [out[id], mean(3)]; out.ARC = ['flicker', mean(3)]; out.GLINT = ['copy', mean(2)]; out.NIXIE = ['number', mean(2)]; out.NYX = [['flicker', 'smile', 'glow', 'slow'][r() * 4 | 0], mean(3)]; return out;
  }
  const dress = (w, signs) => signs && signs[w.id] ? { ...w, sign: signs[w.id][0], mean: signs[w.id][1] } : w;
  function create({ seed = Math.random() * 2 ** 32 >>> 0, day = '', hard = 0, first = false, own = [], arc = false } = {}) {
    if (day) seed = hash('lamps ' + day);
    const run = { v: 3, seed, day, hard, at: 0, perks: [], beat: [], bag: [], left: 0, step: 'path', id: '', duel: null, offer: null, over: '', own: day ? [] : own.slice(), signs: first ? null : deal(seed) }; // the first night keeps the signs of rivals.js, which the first table teaches
    if (!first && !day && !arc) { const r = rng(seed, 700), id = EVENTS[r() * 3 | 0], at = id === 'MERCY' ? [1, 3, 5][r() * 3 | 0] : 1 + (r() * 5 | 0); if (r() < 0.85) run.ev = { at, id }; }
    if (arc) Object.assign(run, { arc: true, own: [], hp: ARC.HP, city: ARC.CITY, hold: ARC.HOLD, seen: null });
    run.id = next(run); return run;
  }
  function next(run) { const r = rng(run.seed, run.at * 2), pool = plan(run)[run.at].pool.filter((id) => !run.beat.includes(id)); return pool[r() * pool.length | 0]; }
  // The hard night: signs are easier to miss and easier to fake, and every rival has one more life.
  const rival = (run) => { const b = dress([...R.RIVALS, ...R.BOSSES, R.GUEST].find((x) => x.id === run.id), run.signs); return run.hard ? { ...b, blind: true, hit: b.sign === 'pair' ? 1 : b.hit - 0.1, slip: b.sign === 'pair' ? 0 : b.slip + 0.1, wit: b.wit + 0.3 } : b; };
  const event = (run) => run.ev && run.ev.at === run.at ? run.ev.id : '';
  function sit(run, bet = false) {
    const w = rival(run), r = rng(run.seed, run.at * 2 + 90), has = (p) => run.perks.includes(p), mine = HP + run.perks.filter((p) => p === 'BODY').length, ev = event(run), theirs = plan(run)[run.at].hp + run.hard + (bet && ev === 'DOUBLE' ? BET.hp : 0); run.bet = bet && ev === 'DOUBLE';
    if (run.arc) { run.duel = D.create({ hp: [run.hp, theirs], floor: 3, light: { hold: run.hold, seen: w.id === 'NYX' ? run.seen : null }, bag: [run.bag, w.boss ? [D.AIDS[r() * 6 | 0]] : []], seed: r() * 2 ** 32 >>> 0 }); run.duel.max[0] = ARC.HP; run.step = 'duel'; return run.duel; }
    const bag = [...(has('LENS') ? ['TESTER'] : []), ...(has('FUSED') ? ['FUSE'] : []), ...(has('POCKET') ? [D.AIDS[r() * 6 | 0]] : []), ...run.bag]; // a full bag drops what was carried over, never what was promised
    run.duel = D.create({ hp: [mine, theirs], floor: w.floor, rule: w.rule, perks: run.perks, bag: [bag, w.boss ? [D.AIDS[r() * 6 | 0]] : []], seed: r() * 2 ** 32 >>> 0 }); run.step = 'duel'; if (ev === 'OUTAGE') run.duel.cut = CUT; if (ev === 'MERCY') run.duel.mercy = true; if (run.did) run.duel.did = run.did.map((x) => [x[0], x[1], 1]); // the lamps have told each other
    if (has('WHISPER')) { const not = ['lie', 'truth', 'live'].filter((m) => m !== w.mean); run.duel.hint = w.sign === 'pair' ? run.duel.liar ? 'left' : 'right' : w.sign === 'copy' || w.sign === 'number' ? w.mean : not[r() * 2 | 0]; } // the true meaning when there are two, a wrong one when there are three
    return run.duel;
  }
  function settle(run) {
    const d = run.duel; run.duel = null; if (d.did) run.did = d.did;
    if (d.winner !== 0) { run.over = 'lost'; run.step = 'over'; return run; }
    if (run.bet) run.extra = (run.extra || 0) + BET.pot; run.bet = false; if (d.spared) run.spared = [...(run.spared || []), run.id]; run.beat.push(run.id); run.bag = d.bag[0].slice(); run.left += d.hp[0]; run.at++; if (run.arc) { run.hp = d.hp[0]; run.seen = d.light.seen; }
    if (run.at === plan(run).length) { run.over = 'won'; run.step = 'over'; return run; }
    if (run.arc) { run.offer = run.at === ARC.LOW && run.city ? [...(run.hp > ARC.GIVE ? ['GIVE'] : []), 'DARK'] : [...(run.city ? ['DRAIN'] : []), ...(run.hold < 4 ? ['HOLD'] : []), D.AIDS[rng(run.seed, run.at * 2 + 1)() * 6 | 0]]; run.step = 'reward'; return run; }
    const r = rng(run.seed, run.at * 2 + 1), can = PERKS.filter((p) => p === 'BODY' ? run.perks.filter((x) => x === p).length < 2 : !run.perks.includes(p));
    const mine = (run.own || []).filter((p) => !run.perks.includes(p));
    // what you bought comes on top of the usual two
    run.offer = [...(mine.length ? [draw(r, mine)] : []), ...(can.length > 1 ? [draw(r, can), draw(r, can)] : can)]; if (d.spared) run.offer = [run.offer.at(-1)]; run.step = 'reward'; return run;
  }
  function take(run, i) {
    const p = run.offer[i];
    if (!run.arc) run.perks.push(p); else if (p === 'DRAIN') { run.city--; run.hp = Math.min(ARC.HP, run.hp + ARC.DRAIN); } else if (p === 'HOLD') run.hold++; else if (p === 'GIVE') run.hp -= ARC.GIVE; else if (p === 'DARK') run.city--; else run.bag = [p, ...run.bag].slice(0, D.BAG);
    run.offer = null; run.step = 'path'; run.id = next(run); return run;
  }
  function leave(run) { run.over = 'left'; run.step = 'over'; run.offer = null; return run; }
  const worth = (run, at = run.at) => (pot(at) + (run.extra || 0)) * (run.hard ? 2 : 1); // what you may leave with after so many wins
  const score = (run) => run.arc ? run.at * 300 + (run.over === 'won' ? run.city * 700 : 0) : run.day ? run.at * 100 + run.left * 10 : run.over === 'lost' ? 0 : worth(run);
  const luck = (seed) => rng(seed, 0);
  return { create, event, worth, EVENTS, luck, plan, pot, deal, dress, rival, sit, settle, take, leave, score, dayKey, PERKS, SHOP, HP, ARC };
})();
if (typeof module !== 'undefined') module.exports = Run;
