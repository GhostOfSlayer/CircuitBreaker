// CircuitBreaker: one duel, as plain data plus the moves that change it. No page code: the page, the
// tests and the balance simulation all play through these functions. The state is JSON, so it can be saved.
// Side 0 is the player (or player 1), side 1 the rival (or player 2). d.mask bit 1 = the line points at side 1.
'use strict';
const Duel = (() => {
  const B = typeof module !== 'undefined' ? require('./brain.js') : Brain;
  const pick = (a) => a[Math.random() * a.length | 0];
  const has = (set, i) => Boolean(set >> i & 1);
  const ALL = [0, 1, 2, 3];
  const ITEMS = ['SCAN', 'FUSE', 'GROUND', 'BRIDGE', 'CUT', 'CHARGE', 'SURGE', 'CELL', 'DECOY'];
  // Special lines a run can install. They only ever work for the player.
  const LINES = ['PROOF', 'HEAVY', 'SHIELD', 'SPRING', 'SIPHON', 'RELAY'];
  // What a rival makes of your calls: [true, false]. It starts out a little trusting; older calls fade, so a reputation can turn.
  const TRUST = [1.5, 1], FADE = 0.8;
  const TWISTS = ['HOT', 'DEAD', 'SLOW', 'OVER'];

  function create(o = {}) {
    const lesson = o.lesson || 0, rule = o.rule || '', twist = o.twist || '';
    const hp = o.hp || [B.HP, B.HP];
    return {
      lesson, rule, twist, pvp: Boolean(o.pvp),
      mask: lesson === 1 ? 3 : 1 << (Math.random() * 4 | 0), hot: -1, lock: -1, cut: -1, dead: twist === 'DEAD' ? Math.random() * 4 | 0 : -1,
      rail: lesson === 1 ? 1 : twist === 'HOT' || rule === 'HOTRAIL' ? B.MAX : B.START.rail,
      hp: hp.slice(), max: (o.max || hp).slice(), turn: 0, phase: 'choose', sent: null, ruled: -1, sends: 0,
      bag: (o.bag || [[], []]).map((b) => b.slice()), lines: (o.lines || [null, null, null, null]).slice(),
      fuse: [false, false], surge: [0, 0], decoy: false, copied: [], vow: false,
      trust: (o.trust || TRUST).slice(), habits: [0, 0, 0, 0], stats: { hits: 0, dealt: 0, taken: 0, caught: 0, fooled: 0, turns: 0 }
    };
  }
  const view = (d, s) => s ? 15 ^ d.mask : d.mask; // the panel as side s sees it: 1 = points at the other side
  const outSet = (d) => (d.dead >= 0 ? 1 << d.dead : 0) | (d.lock >= 0 ? 1 << d.lock : 0) | (d.cut >= 0 ? 1 << d.cut : 0);
  const floor = (d) => d.rule === 'HOTRAIL' ? 3 : 1;
  const gain = (d) => d.lesson === 1 ? 0 : d.twist === 'SLOW' ? 1 : B.HOLD;
  // What the Brain has to know about this table when side s sends.
  function table(d, s) {
    return { out: outSet(d), floor: floor(d), hold: gain(d), extra: (d.twist === 'OVER' ? 1 : 0) + d.surge[s],
      plus: ALL.map((i) => s === 0 ? (d.lines[i] === 'HEAVY' ? 1 : 0) : (d.lines[i] === 'SHIELD' ? -1 : 0)) };
  }
  const blocked = (d, i) => i === d.hot || has(outSet(d), i);
  const canTurn = (d, s, i) => !has(outSet(d), i) && !has(view(d, s), i);
  const turnable = (d, s) => d.rail >= B.MAX ? [] : ALL.filter((i) => canTurn(d, s, i));
  const sendable = (d, s) => d.lesson === 1 ? ALL.filter((i) => has(view(d, s), i)) : ALL.filter((i) => !blocked(d, i));
  const canAnswer = (d, i) => !has(outSet(d), i) && (d.lesson !== 1 || has(view(d, d.sent.by), i));

  function endTurn(d, hot, add) {
    d.stats.turns++;
    const was = d.turn;
    d.turn = 1 - was; d.phase = 'choose'; d.sent = null; d.ruled = -1; d.hot = hot;
    d.rail = Math.min(B.MAX, Math.max(floor(d), d.rail + add));
    if (d.lesson === 1) { d.mask = 3; d.rail = 1; d.hot = -1; }
    if (d.cut >= 0 && d.cutFor === was) d.cut = -1; // a cut line comes back after the turn it was made for
    d.lock = -1;
    if (d.rule === 'LOCK' && was === 1 && d.hp[0] > 0 && d.hp[1] > 0) { // WARDEN: takes away one line that points at it
      const free = ALL.filter((i) => i !== d.hot && !has(outSet(d), i)), at = free.filter((i) => has(d.mask, i));
      if (at.length && free.length > 1) d.lock = pick(at);
    }
  }
  function turn(d, i) {
    const s = d.turn, turned = [];
    if (i >= 0) {
      d.mask ^= 1 << i; turned.push(i);
      if (s === 0 && d.lines[i] === 'RELAY') { const more = ALL.filter((j) => canTurn(d, s, j)); if (more.length) { const j = more[0]; d.mask ^= 1 << j; turned.push(j); } }
    }
    endTurn(d, -1, gain(d));
    return turned;
  }
  function send(d, { line, L, secret = false, claim = -1, strike = false }) {
    d.sent = { by: d.turn, line, L, secret, claim, strike }; d.phase = 'defend'; d.sends++;
  }
  // The defender turns one switch (or -1), the current runs, the turn ends. Returns everything the page needs to show it.
  function answer(d, flip) {
    const { by, line, L, secret, claim, strike } = d.sent, other = 1 - by, x = table(d, by);
    const z = B.resolve(view(d, by), line, secret, flip, L, x), who = z.hitsOther ? other : by;
    const res = { before: d.hp.slice(), by, line, L, secret, claim, strike, flip, who, dmg: z.dmg, dealt: z.dmg, fused: false, healed: 0,
      found: !z.hitsOther && flip === line, afterFlip: flip >= 0 ? d.mask ^ 1 << flip : d.mask, end: by ? 15 ^ z.mask : z.mask };
    if (d.fuse[who] && z.dmg) { res.dealt = 0; res.fused = true; d.fuse[who] = false; }
    d.mask = res.end; d.hp[who] = Math.max(0, d.hp[who] - res.dealt); d.rail -= L; d.surge[by] = 0;
    if (by === 0) {
      d.habits[line]++; if (claim >= 0) { d.trust = d.trust.map((n, k) => n * FADE + (k === (claim === line ? 0 : 1) ? 1 : 0)); if (claim !== line && flip === claim) d.stats.fooled++; }
      d.decoy = false;
      if (who === 1) { d.stats.hits++; d.stats.dealt += res.dealt; if (d.lines[line] === 'SIPHON' && res.dealt && d.hp[0] < d.max[0]) { d.hp[0]++; res.healed = 1; } }
      else d.stats.taken += res.dealt;
      if (flip >= 0 && d.lines[flip] === 'SPRING' && !has(d.mask, flip)) { d.mask |= 1 << flip; res.sprung = flip; }
    } else if (who === 0) d.stats.taken += res.dealt; else d.stats.caught++;
    if (d.hp[0] <= 0 || d.hp[1] <= 0) { d.phase = 'over'; d.sent = null; d.winner = d.hp[0] > 0 ? 0 : 1; res.over = true; return res; }
    endTurn(d, by === 0 && d.lines[line] === 'PROOF' ? -1 : line, B.SENT);
    return res;
  }

  const canUse = (d, s, id) => {
    if (d.phase === 'defend') return s !== d.sent.by && (id === 'SCAN' ? d.ruled < 0 : id === 'FUSE' && !d.fuse[s]);
    if (d.phase !== 'choose' || s !== d.turn) return false;
    if (id === 'BRIDGE') return ALL.some((i) => canTurn(d, s, i));
    if (id === 'CUT') return d.cut < 0;
    return { FUSE: !d.fuse[s], GROUND: d.rail > floor(d), CHARGE: d.rail < B.MAX, SURGE: !d.surge[s], CELL: d.hp[s] < d.max[s], DECOY: !d.pvp && !d.decoy }[id] || false;
  };
  function apply(d, s, id) {
    const res = { id, line: -1 };
    if (id === 'SCAN') {
      const o = ALL.filter((i) => i !== d.sent.line && !blocked(d, i)), at = o.filter((i) => has(view(d, d.sent.by), i)), p = at.length ? at : o;
      if (p.length) res.line = d.ruled = pick(p);
    }
    if (id === 'FUSE') d.fuse[s] = true;
    if (id === 'GROUND') d.rail = floor(d);
    if (id === 'CHARGE') d.rail = Math.min(B.MAX, d.rail + 2);
    if (id === 'SURGE') d.surge[s] = 1;
    if (id === 'CELL') d.hp[s] = Math.min(d.max[s], d.hp[s] + 2);
    if (id === 'DECOY') d.decoy = true;
    if (id === 'BRIDGE') { const o = ALL.filter((i) => canTurn(d, s, i)); if (o.length) { res.line = pick(o.filter((i) => i !== d.hot).length ? o.filter((i) => i !== d.hot) : o); d.mask ^= 1 << res.line; } }
    if (id === 'CUT') { // takes out a line that points at whoever used it, for the other side's next turn
      const free = ALL.filter((i) => i !== d.dead), at = free.filter((i) => !has(view(d, s), i));
      res.line = d.cut = pick(at.length ? at : free); d.cutFor = 1 - s;
    }
    return res;
  }
  function use(d, s, id) {
    const at = d.bag[s].indexOf(id);
    if (at < 0 || !canUse(d, s, id)) return null;
    d.bag[s].splice(at, 1);
    if (s === 0 && d.rule === 'COPY' && !['SCAN', 'DECOY'].includes(id)) d.copied.push(id);
    return apply(d, s, id);
  }

  // What the waiting send costs its sender if it was sent openly and the guess is right.
  const answerDamage = (d) => Math.max(0, d.sent.L + table(d, d.sent.by).extra);
  const honesty = (d) => d.trust[0] / (d.trust[0] + d.trust[1]);
  // -1 = known as a liar, 1 = known as honest, 0 = not clear.
  const repute = (d) => honesty(d) < 0.4 ? -1 : honesty(d) > 0.65 ? 1 : 0;
  const strike = (d) => d.vow && B.canStrike(view(d, 1), d.hot, d.rail, table(d, 1));
  // The rival's whole turn up to the point where the player has to do something.
  function rivalActs(d, who) {
    const used = [];
    for (const id of d.copied.splice(0)) if (canUse(d, 1, id)) used.push(apply(d, 1, id));
    const x = table(d, 1), s = strike(d); d.vow = false;
    if (d.lesson === 1) { send(d, { line: Math.random() < 0.5 ? 2 : 3, L: 1 }); return { type: 'send', used, claim: -1 }; }
    const a = B.act(view(d, 1), d.hot, d.rail, d.hp[1], d.hp[0], who, s, x);
    if (a.type === 'hold') { const turned = turn(d, a.flip); if (who.warn) d.vow = true; return { type: 'hold', used, turned }; }
    const claim = B.call(a.line, d.hot, who, honesty(d), x);
    send(d, { ...a, claim, strike: s });
    return { type: 'send', used, claim, strike: s };
  }
  function rivalAnswers(d, who) {
    const { line, L, claim } = d.sent;
    if (d.lesson === 1) return d.sends === 1 ? 1 - line : Math.random() < 0.5 ? 0 : 1; // the first guess is always wrong, so the player sees a hit
    if (d.decoy && claim >= 0) return !has(outSet(d), claim) && has(d.mask, claim) ? claim : -1;
    return B.defend(d.mask, d.hot, d.rail, d.hp[0], d.hp[1], L, claim, honesty(d), who, d.habits, table(d, 0));
  }
  return { ITEMS, LINES, TWISTS, create, view, table, blocked, canTurn, turnable, sendable, canAnswer, turn, send, answer, canUse, use, answerDamage, repute, strike, rivalActs, rivalAnswers, gain, floor };
})();
if (typeof module !== 'undefined') module.exports = Duel;
