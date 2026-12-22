// The panel duel: rules and the rival's thinking. No page code in here, so node can test it.
// Mask bit 1 = that line points at the OTHER side, always seen from whoever is acting.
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
  const next = (m, h, r, a, b, gain = SENT) => a <= 0 ? 0 : b <= 0 ? 1 : 1 - V[idx(15 ^ m, h, Math.min(MAX, r + gain), b, a)] / 65535;

  // Where the current lands. secret = the sender turned the line first (costs 1 load); flip = the defender's switch or -1.
  function resolve(m, line, secret, flip, L) {
    if (secret) m ^= 1 << line;
    if (flip >= 0) m ^= 1 << flip;
    return { mask: m, hitsOther: Boolean(m >> line & 1), dmg: L - (secret ? 1 : 0) };
  }
  // Solves one hidden send against one hidden answer.
  function send(m, h, r, a, b, L) {
    const rows = [], cols = [-1, 0, 1, 2, 3];
    for (let i = 0; i < N; i++) if (i !== h) { rows.push([i, 0]); if (L > 1) rows.push([i, 1]); }
    const M = rows.map(([i, s]) => cols.map((c) => { const x = resolve(m, i, s, c, L); return next(x.mask, i, r - L, x.hitsOther ? a : a - x.dmg, x.hitsOther ? b - x.dmg : b); }));
    const n = rows.length, k = 5, ra = Array(n).fill(0), rb = Array(k).fill(0), p = Array(n).fill(0), q = Array(k).fill(0);
    const norm = (x) => { const s = x.reduce((u, v) => u + v, 0); return x.map((v) => s > 0 ? v / s : 1 / x.length); };
    for (let t = 1; t <= 300; t++) {
      const P = norm(ra), Q = norm(rb);
      const u = M.map((w) => w.reduce((s, v, j) => s + v * Q[j], 0)), v = cols.map((_, j) => P.reduce((s, x, i) => s + x * M[i][j], 0));
      const e = u.reduce((s, x, i) => s + x * P[i], 0);
      for (let i = 0; i < n; i++) { ra[i] = Math.max(0, ra[i] + u[i] - e); p[i] += t * P[i]; }
      for (let j = 0; j < k; j++) { rb[j] = Math.max(0, rb[j] + e - v[j]); q[j] += t * Q[j]; }
    }
    const P = norm(p), Q = norm(q);
    return { L, rows, cols, M, p: P, q: Q, val: P.reduce((s, x, i) => s + x * Q.reduce((z, y, j) => z + y * M[i][j], 0), 0) };
  }
  // rival: one entry of rivals.js. By habit it waits until enough lines point at you; with its skill it plays the solved move.
  // vow = it warned you last turn: a full, open send, on a line that really points at you.
  function act(m, h, r, a, b, rival, vow) {
    const holds = r < MAX ? [0, 1, 2, 3].filter((i) => !(m >> i & 1)) : [];
    if (r < MAX && !holds.length) holds.push(-1);
    const usable = [0, 1, 2, 3].filter((i) => i !== h), live = usable.filter((i) => m >> i & 1), own = usable.filter((i) => !(m >> i & 1));
    if (vow && canStrike(m, h, r)) return { type: 'send', L: LOAD, line: pick(live), secret: false };
    if (rival.warn && r < LOAD && holds.length) return { type: 'hold', flip: pick(holds) }; // it saves up for the heavy one
    if (Math.random() >= rival.skill) {
      if (holds.length && holds[0] >= 0 && live.length < rival.need) return { type: 'hold', flip: pick(holds) };
      const L = Math.min(rival.load, r);
      if (L > 1 && own.length && Math.random() < rival.secret) return { type: 'send', L, line: pick(own), secret: true };
      return { type: 'send', L, line: pick(live.length ? live : usable), secret: false };
    }
    const opts = holds.map((i) => ({ type: 'hold', flip: i, val: next(i < 0 ? m : m | 1 << i, -1, r, a, b, HOLD) }));
    for (let L = 1; L <= Math.min(LOAD, r); L++) opts.push({ type: 'send', ...send(m, h, r, a, b, L) });
    const top = Math.max(...opts.map((o) => o.val)), o = pick(opts.filter((x) => x.val > top - 0.01));
    if (o.type === 'hold') return o;
    const [line, s] = o.rows[sample(o.p)];
    return { type: 'send', L: o.L, line, secret: Boolean(s) };
  }
  const canStrike = (m, h, r) => r >= LOAD && [0, 1, 2, 3].some((i) => i !== h && m >> i & 1);
  // With best play on both sides, the chance that a send of L comes back to the sender.
  function found(m, h, r, a, b, L) {
    const s = send(m, h, r, a, b, L);
    return s.rows.reduce((t, [i, f], x) => t + s.p[x] * s.cols.reduce((z, c, j) => z + (resolve(m, i, f, c, L).hitsOther ? 0 : s.q[j]), 0), 0);
  }
  // The chance that this exact send comes back, against the solved defence. Rivals with `odds` defend exactly like that.
  function risk(m, h, r, a, b, L, line, secret) {
    const s = send(m, h, r, a, b, L);
    return s.cols.reduce((z, c, j) => z + (resolve(m, line, secret, c, L).hitsOther ? 0 : s.q[j]), 0);
  }
  // The rival answers a send. m is the sender's view. trust = how honest the sender's calls have been so far.
  // habits = how often the sender has used each line this duel; only rivals with `habit` look at it.
  function defend(m, h, r, a, b, L, claim, trust, rival, habits) {
    const s = send(m, h, r, a, b, L), c = [0, 1, 2, 3].filter((i) => i !== h && m >> i & 1);
    if (rival.habit && Math.random() < 0.5) { const t = favourite(habits, h); if (t >= 0 && m >> t & 1) return t; }
    if (Math.random() >= rival.skill) {
      if (claim >= 0 && Math.random() < trust) return m >> claim & 1 ? claim : -1;
      return c.length ? pick(c) : -1;
    }
    if (claim < 0 || rival.odds || Math.random() < 0.5) return s.cols[sample(s.q)];
    const lines = h < 0 ? 4 : 3;
    const post = s.rows.map(([i], j) => (s.p[j] + 0.03) * (i === claim ? trust : (1 - trust) / (lines - 1)));
    let best = -1, bv = Infinity;
    s.cols.forEach((c, j) => { const v = post.reduce((z, p, i) => z + p * s.M[i][j], 0); if (v < bv) { bv = v; best = c; } });
    return best;
  }
  // The line the sender leans on, or -1 while it is not clear yet.
  function favourite(habits, h) {
    const top = Math.max(...habits.map((n, i) => i === h ? 0 : n));
    const at = habits.map((n, i) => i).filter((i) => i !== h && habits[i] === top);
    return top >= 2 && at.length === 1 ? at[0] : -1;
  }
  // The line a rival names while sending, or -1 for silence. A mirror is as honest as the player has been.
  function call(line, h, rival, trust) {
    if (Math.random() >= rival.talk) return -1;
    return Math.random() < (rival.truth === 'mirror' ? trust : rival.truth) ? line : pick([0, 1, 2, 3].filter((i) => i !== line && i !== h));
  }
  const value = (m, h, r, a, b) => V[idx(m, h, r, a, b)] / 65535;
  return { N, HP, MAX, LOAD, HOLD, SENT, START, load, canStrike, found, risk, resolve, act, defend, call, favourite, send, value };
})();
if (typeof module !== 'undefined') module.exports = Brain;
