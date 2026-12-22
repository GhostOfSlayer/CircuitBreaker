// CircuitBreaker: how a rival thinks about the panel. No page code, so node can test it.
// Mask bit 1 = that line points at the OTHER side, always seen from whoever is acting.
// The value table (table.js) is solved for the plain rules. Special tables, lines and bosses are looked at
// one step ahead with their real rules (the `x` argument) and judged by that table after it.
'use strict';
const Brain = (() => {
  const N = 4, HP = 7, MAX = 5, LOAD = 3;
  const HOLD = 3, SENT = 1; // how much the rail gains when the turn ends with a switch, or with a send
  const START = { rail: 2, lines: 1 }; // the first player opens with one line on the rival; the solver puts this at even odds
  const W = (MAX + 1) * (HP + 1) * (HP + 1);
  const idx = (m, h, r, a, b) => (((m * 5 + (h + 1)) * (MAX + 1) + r) * (HP + 1) + a) * (HP + 1) + b;
  let V = new Uint16Array(16 * 5 * W); // win chance of the side to act, 0..65535
  const load = (b64) => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); V = new Uint16Array(u.buffer); };
  const pick = (a) => a[Math.random() * a.length | 0];
  const sample = (p) => { let x = Math.random(); for (let i = 0; i < p.length; i++) if ((x -= p[i]) <= 0) return i; return p.length - 1; };
  const cap = (n) => Math.min(HP, n);
  const next = (m, h, r, a, b, gain = SENT, floor = 1) => a <= 0 ? 0 : b <= 0 ? 1 : 1 - V[idx(15 ^ m, h, Math.min(MAX, Math.max(floor, r + gain)), cap(b), cap(a))] / 65535;
  const has = (set, i) => Boolean(set >> i & 1);

  // x = what is different at this table:
  //  out    lines nobody can use or turn (a bit set);  floor = the rail never drops below this
  //  hold   what the rail gains after a switch;        extra = added to every hit
  //  plus   added per line, only when the current reaches the other side
  const PLAIN = { out: 0, floor: 1, hold: HOLD, extra: 0, plus: [0, 0, 0, 0] };

  // Where the current lands. secret = the sender turned the line first (costs 1 load); flip = the defender's switch or -1.
  function resolve(m, line, secret, flip, L, x = PLAIN) {
    if (secret) m ^= 1 << line;
    if (flip >= 0) m ^= 1 << flip;
    const hitsOther = has(m, line);
    return { mask: m, hitsOther, dmg: Math.max(0, L - (secret ? 1 : 0) + x.extra + (hitsOther ? x.plus[line] : 0)) };
  }
  // Solves one hidden send against one hidden answer.
  function send(m, h, r, a, b, L, x = PLAIN) {
    const rows = [], cols = [-1];
    for (let i = 0; i < N; i++) if (!has(x.out, i)) { cols.push(i); if (i !== h) { rows.push([i, 0]); if (L > 1) rows.push([i, 1]); } }
    const M = rows.map(([i, s]) => cols.map((c) => { const z = resolve(m, i, s, c, L, x); return next(z.mask, i, r - L, z.hitsOther ? a : a - z.dmg, z.hitsOther ? b - z.dmg : b, SENT, x.floor); }));
    const n = rows.length, k = cols.length, ra = Array(n).fill(0), rb = Array(k).fill(0), p = Array(n).fill(0), q = Array(k).fill(0);
    const norm = (v) => { const s = v.reduce((u, w) => u + w, 0); return v.map((w) => s > 0 ? w / s : 1 / v.length); };
    for (let t = 1; t <= 300; t++) {
      const P = norm(ra), Q = norm(rb);
      const u = M.map((w) => w.reduce((s, v, j) => s + v * Q[j], 0)), v = cols.map((_, j) => P.reduce((s, y, i) => s + y * M[i][j], 0));
      const e = u.reduce((s, y, i) => s + y * P[i], 0);
      for (let i = 0; i < n; i++) { ra[i] = Math.max(0, ra[i] + u[i] - e); p[i] += t * P[i]; }
      for (let j = 0; j < k; j++) { rb[j] = Math.max(0, rb[j] + e - v[j]); q[j] += t * Q[j]; }
    }
    const P = norm(p), Q = norm(q);
    return { L, rows, cols, M, p: P, q: Q, val: P.reduce((s, y, i) => s + y * Q.reduce((z, w, j) => z + w * M[i][j], 0), 0) };
  }
  const usable = (h, x = PLAIN) => [0, 1, 2, 3].filter((i) => i !== h && !has(x.out, i));
  // rival: one entry of rivals.js. By habit it waits until enough lines point at you; with its skill it plays the solved move.
  // vow = it warned you last turn: a full, open send, on a line that really points at you.
  function act(m, h, r, a, b, rival, vow, x = PLAIN) {
    const holds = r < MAX ? [0, 1, 2, 3].filter((i) => !has(m, i) && !has(x.out, i)) : [];
    if (r < MAX && !holds.length) holds.push(-1);
    const free = usable(h, x), live = free.filter((i) => has(m, i)), own = free.filter((i) => !has(m, i));
    if (vow && canStrike(m, h, r, x)) return { type: 'send', L: LOAD, line: pick(live), secret: false };
    if (rival.warn && r < LOAD && holds.length) return { type: 'hold', flip: pick(holds) }; // it saves up for the heavy one
    if (Math.random() >= rival.skill) {
      if (holds.length && holds[0] >= 0 && live.length < Math.min(rival.need, free.length)) return { type: 'hold', flip: pick(holds) };
      const L = Math.min(rival.load, r);
      if (L > 1 && own.length && Math.random() < rival.secret) return { type: 'send', L, line: pick(own), secret: true };
      return { type: 'send', L, line: pick(live.length ? live : free), secret: false };
    }
    const opts = holds.map((i) => ({ type: 'hold', flip: i, val: next(i < 0 ? m : m | 1 << i, -1, r, a, b, x.hold, x.floor) }));
    for (let L = 1; L <= Math.min(LOAD, r); L++) opts.push({ type: 'send', ...send(m, h, r, a, b, L, x) });
    const top = Math.max(...opts.map((o) => o.val)), o = pick(opts.filter((y) => y.val > top - 0.01));
    if (o.type === 'hold') return o;
    const [line, s] = o.rows[sample(o.p)];
    return { type: 'send', L: o.L, line, secret: Boolean(s) };
  }
  const canStrike = (m, h, r, x = PLAIN) => r >= LOAD && usable(h, x).some((i) => has(m, i));
  // With best play on both sides, the chance that a send of L comes back to the sender.
  function found(m, h, r, a, b, L, x = PLAIN) {
    const s = send(m, h, r, a, b, L, x);
    return s.rows.reduce((t, [i, f], y) => t + s.p[y] * s.cols.reduce((z, c, j) => z + (resolve(m, i, f, c, L, x).hitsOther ? 0 : s.q[j]), 0), 0);
  }
  // The chance that this exact send comes back, against the solved defence. Rivals with `odds` defend exactly like that.
  function risk(m, h, r, a, b, L, line, secret, x = PLAIN) {
    const s = send(m, h, r, a, b, L, x);
    return s.cols.reduce((z, c, j) => z + (resolve(m, line, secret, c, L, x).hitsOther ? 0 : s.q[j]), 0);
  }
  // The rival answers a send. m is the sender's view. trust = how honest the sender's calls have been so far.
  // habits = how often the sender has used each line this duel; only rivals with `habit` look at it.
  function defend(m, h, r, a, b, L, claim, trust, rival, habits, x = PLAIN) {
    trust = Math.min(1, Math.max(0, 2 * trust - 0.5)); // a small lean in your calls becomes a clear opinion
    const s = send(m, h, r, a, b, L, x), c = usable(h, x).filter((i) => has(m, i));
    if (rival.habit && Math.random() < 0.5) { const t = favourite(habits, h); if (t >= 0 && c.includes(t)) return t; }
    if (Math.random() >= rival.skill) {
      if (claim >= 0 && Math.random() < trust) return c.includes(claim) ? claim : -1;
      const own = usable(h, x).filter((i) => !has(m, i)); // with a load of 2 or 3 it sometimes suspects a secret turn
      if (L > 1 && own.length && Math.random() < (c.length ? 0.25 : 0.7)) return pick(own);
      const rest = c.filter((i) => i !== claim); // it did not believe the call, so it looks elsewhere
      return rest.length ? pick(rest) : c.length ? c[0] : -1;
    }
    if (claim < 0 || rival.odds || Math.random() < 0.35) return s.cols[sample(s.q)];
    const lines = usable(h, x).length;
    const post = s.rows.map(([i], j) => (s.p[j] + 0.03) * (i === claim ? trust : (1 - trust) / Math.max(1, lines - 1)));
    let best = -1, bv = Infinity;
    s.cols.forEach((col, j) => { const v = post.reduce((z, p, i) => z + p * s.M[i][j], 0); if (v < bv) { bv = v; best = col; } });
    return best;
  }
  // The line the sender leans on, or -1 while it is not clear yet.
  function favourite(habits, h) {
    const top = Math.max(...habits.map((n, i) => i === h ? 0 : n));
    const at = habits.map((n, i) => i).filter((i) => i !== h && habits[i] === top);
    return top >= 2 && at.length === 1 ? at[0] : -1;
  }
  // The line a rival names while sending, or -1 for silence. A mirror is as honest as the player has been.
  function call(line, h, rival, trust, x = PLAIN) {
    if (Math.random() >= rival.talk) return -1;
    const lies = usable(h, x).filter((i) => i !== line);
    return !lies.length || Math.random() < (rival.truth === 'mirror' ? trust : rival.truth) ? line : pick(lies);
  }
  const value = (m, h, r, a, b) => V[idx(m, h, r, cap(a), cap(b))] / 65535;
  return { N, HP, MAX, LOAD, HOLD, SENT, START, PLAIN, load, usable, canStrike, found, risk, resolve, act, defend, call, favourite, send, value };
})();
if (typeof module !== 'undefined') module.exports = Brain;
