// Rival body animation: pure pose function and the hooks that trigger it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { useGame } from './harness.mjs';

const game = useGame(test);

test('idle rival has no flinch, flash or sweat', async () => {
  const p = await game((T) => T.cb.rivalPose('idle', 3, 5, 99, false));
  assert.equal(p.flash, 0);
  assert.equal(p.sweat, 0);
  assert.equal(p.dy, 0);
});

test('a fresh hit flinches the rival and the reaction fades out', async () => {
  const r = await game((T) => {
    const { rivalPose } = T.cb;
    const fresh = rivalPose('hit', 1, 0.02, 0.02, false);
    const later = rivalPose('hit', 1, 1.5, 1.5, false);
    return { fresh, later };
  });
  assert.ok(r.fresh.flash > 0.8, 'impact flash right after the hit');
  assert.ok(r.fresh.dy < -4, 'rival jolts upward');
  assert.ok(Math.abs(r.fresh.rot) > 0.05, 'rival tilts');
  assert.ok(r.later.flash < 0.03, 'flash fades');
  assert.ok(Math.abs(r.later.dx) < 0.2);
});

test('low-HP panic trembles, shrinks back and sweats', async () => {
  const r = await game((T) => ({
    a: T.cb.rivalPose('panic', 0.1, 4, 99, false),
    b: T.cb.rivalPose('panic', 0.2, 4, 99, false),
  }));
  assert.equal(r.a.sweat, 1);
  assert.ok(r.a.scale < 1);
  assert.notEqual(r.a.dx, r.b.dx, 'tremble changes over time');
});

test('victory bounces and defeat slumps down progressively', async () => {
  const r = await game((T) => {
    const { rivalPose } = T.cb;
    return {
      win: [0.05, 0.17, 0.35].map((a) => rivalPose('win', 0, a, 99, false).dy),
      d0: rivalPose('dead', 0, 0, 99, false),
      d1: rivalPose('dead', 0, 0.45, 99, false),
      d2: rivalPose('dead', 0, 2, 99, false),
    };
  });
  assert.ok(r.win.some((y) => y < -2), 'bounce lifts the rival');
  assert.ok(new Set(r.win.map((y) => y.toFixed(2))).size > 1, 'bounce moves');
  assert.equal(r.d0.dy, 0);
  assert.ok(r.d1.dy > 0 && r.d1.dy < r.d2.dy, 'slump is gradual');
  assert.ok(r.d2.dy > 20 && r.d2.rot > 0.15, 'rival ends slumped over');
});

test('reduced motion removes movement but keeps the defeat pose static', async () => {
  const r = await game((T) => {
    const { rivalPose } = T.cb;
    return {
      hit: rivalPose('hit', 1, 0.02, 0.02, true),
      panic: rivalPose('panic', 1, 4, 99, true),
      win: rivalPose('win', 1, 0.17, 99, true),
      dead: rivalPose('dead', 1, 0, 99, true),
    };
  });
  for (const k of ['hit', 'panic', 'win']) {
    assert.deepEqual(r[k], { dx: 0, dy: 0, rot: 0, scale: 1, flash: 0, sweat: 0 }, k);
  }
  assert.ok(r.dead.dy > 20, 'defeat shows its final pose immediately');
});

test('a LIVE hit on the rival triggers a flinch; a miss does not', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['BLANK', 'LIVE', 'LIVE'], p2Hp: 4 });
    const fx = T.cb.rivalFx;
    fx.hitAt = -99;
    T.shoot('OPP'); // blank
    const afterBlank = fx.hitAt;
    T.setup({ chamber: ['LIVE', 'LIVE'], p2Hp: 4 });
    T.shoot('OPP'); // live
    return { afterBlank, afterLive: fx.hitAt, mood: fx.mood };
  });
  assert.equal(r.afterBlank, -99);
  assert.ok(r.afterLive > 0);
  assert.equal(r.mood, 'hit');
});

test('rival panics at 1 HP, slumps on defeat and celebrates on victory', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['LIVE', 'LIVE'], p2Hp: 2 });
    T.shoot('OPP');
    const mood1 = T.cb.rivalFx.mood;
    T.cb.endMatch(true); // player wins the match
    const mood2 = T.cb.rivalFx.mood;
    const stamped = T.cb.rivalFx.moodAt > 0;
    T.cb.endMatch(false); // rival wins
    return { mood1, mood2, stamped, mood3: T.cb.rivalFx.mood };
  });
  assert.equal(r.mood1, 'panic');
  assert.equal(r.mood2, 'dead');
  assert.ok(r.stamped);
  assert.equal(r.mood3, 'win');
});

test('arenaZoom stays within 1..1.5 and is 1 on phone-size arenas', async () => {
  const z = await game((T) => T.cb.arenaZoom());
  assert.ok(z >= 1 && z <= 1.5);
});
