// node tools/solve.mjs: solves the plain rules and rewrites js/table.js. Run it after changing HP, MAX, LOAD, HOLD,
// SENT or the cost of a secret turn in js/brain.js. Lives only fall, and a switch only raises the rail, so one pass
// from few lives to many and from a full rail to an empty one is enough. Each hidden send is a small game of its own.
import { writeFileSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const B = createRequire(import.meta.url)('../js/brain.js'), { HP, MAX, LOAD, HOLD, SENT } = B, ROUNDS = 300;
const V = new Float64Array(80 * (MAX + 1) * (HP + 1) ** 2), idx = (m, h, r, a, b) => (((m * 5 + h + 1) * (MAX + 1) + r) * (HP + 1) + a) * (HP + 1) + b;
const next = (m, h, r, a, b) => a <= 0 ? 0 : b <= 0 ? 1 : 1 - V[idx(15 ^ m, h, Math.max(1, Math.min(MAX, r)), b, a)];
function send(m, h, r, a, b, L) {
  const rows = [], cols = [-1, 0, 1, 2, 3]; for (let i = 0; i < 4; i++) if (i !== h) { rows.push([i, false]); if (L > 1) rows.push([i, true]); }
  const M = rows.map(([i, s]) => cols.map((c) => { const z = B.resolve(m, i, s, c, L); return next(z.mask, i, r - L + SENT, z.hitsOther ? a : a - z.dmg, z.hitsOther ? b - z.dmg : b); }));
  const n = rows.length, k = 5, ra = new Float64Array(n), rb = new Float64Array(k), p = new Float64Array(n), q = new Float64Array(k), P = new Float64Array(n), Q = new Float64Array(k), u = new Float64Array(n), v = new Float64Array(k); let S = 0;
  for (let t = 1; t <= ROUNDS; t++) {
    let s = 0; for (const x of ra) s += x; for (let i = 0; i < n; i++) P[i] = s > 0 ? ra[i] / s : 1 / n; s = 0; for (const x of rb) s += x; for (let j = 0; j < k; j++) Q[j] = s > 0 ? rb[j] / s : 1 / k;
    v.fill(0); let e = 0; for (let i = 0; i < n; i++) { let x = 0; for (let j = 0; j < k; j++) { x += M[i][j] * Q[j]; v[j] += P[i] * M[i][j]; } u[i] = x; e += x * P[i]; }
    for (let i = 0; i < n; i++) { ra[i] = Math.max(0, ra[i] + u[i] - e); p[i] += t * P[i]; } for (let j = 0; j < k; j++) { rb[j] = Math.max(0, rb[j] + e - v[j]); q[j] += t * Q[j]; } S += t;
  }
  let val = 0; for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) val += p[i] / S * q[j] / S * M[i][j]; return val;
}
for (let T = 2; T <= 2 * HP; T++) for (let r = MAX; r >= 1; r--) for (let a = Math.max(1, T - HP); a <= Math.min(HP, T - 1); a++) for (let m = 0; m < 16; m++) for (let h = -1; h < 4; h++) {
  const b = T - a; let v = 0;
  if (r < MAX) { for (let i = 0; i < 4; i++) if (!(m >> i & 1)) v = Math.max(v, next(m | 1 << i, -1, r + HOLD, a, b)); if (m === 15) v = Math.max(v, next(m, -1, r + HOLD, a, b)); }
  for (let L = 1; L <= Math.min(LOAD, r); L++) v = Math.max(v, send(m, h, r, a, b, L));
  V[idx(m, h, r, a, b)] = v;
}
const f = new URL('../js/table.js', import.meta.url), u = Uint16Array.from(V, (x) => Math.round(x * 65535));
writeFileSync(f, readFileSync(f, 'utf8').replace(/"[^"]+"/, `"${Buffer.from(u.buffer).toString('base64')}"`)); console.log('js/table.js written');
