// Usage counts: anonymous, once-only "first" events, never offline, never breaks play.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { launch, openGame, useGame } from './harness.mjs';

const game = useGame(test);
test('allowed(): only real https hosts, online, without Do Not Track', async () => {
  const r = await game(() => {
  const live = { protocol: 'https:', hostname: 'ghostofslayer.github.io', online: true, dnt: null };
  return {
    ok: Analytics.allowed(live),
    file: Analytics.allowed({ ...live, protocol: 'file:' }),
    localhost: Analytics.allowed({ ...live, hostname: 'localhost' }),
    offline: Analytics.allowed({ ...live, online: false }),
    dnt: Analytics.allowed({ ...live, dnt: '1' }),
    off: Analytics.allowed({ ...live, code: '' })
  };
  });
  assert.deepEqual(r, { ok: true, file: false, localhost: false, offline: false, dnt: false, off: false });
});

test('url(): the event name and a title, nothing else', async () => {
  const r = await game(() => [Analytics.url('play'), Analytics.url('open', { page: true })]);
  for (const u of r) {
    const url = new URL(u);
    assert.match(url.hostname, /^[\w-]+\.goatcounter\.com$/);
    assert.deepEqual([...url.searchParams.keys()].sort(), u.includes('e=true') ? ['e', 'p', 't'] : ['p', 't']);
  }
});

test('in the test host nothing is sent; with the host allowed, events go out and "first" ones once', async () => {
  const r = await game(({ cb }) => {
    const sent = [];
    const realAllowed = Analytics.allowed;
    const quiet = Analytics.send('play'); // *.test host: skipped
    Analytics.allowed = () => true;
    const OrigImage = window.Image;
    window.Image = function () { const i = new OrigImage(); Object.defineProperty(i, 'src', { set(v) { sent.push(v); }, get() { return ''; } }); return i; };
    try {
      Analytics.once('tutorial-done'); Analytics.once('tutorial-done');
      Analytics.once('first-duel', 'first-duel-win'); Analytics.once('first-duel', 'first-duel-lose');
      Analytics.send('share');
    } finally { window.Image = OrigImage; Analytics.allowed = realAllowed; }
    return { quiet, names: sent.map((u) => new URL(u).searchParams.get('t')) };
  });
  assert.equal(r.quiet, false);
  assert.deepEqual(r.names, ['tutorial-done', 'first-duel-win', 'share']);
});

test('a broken environment never throws into the game', async () => {
  const r = await game(() => {
    const realSet = Storage.prototype.setItem;
    Storage.prototype.setItem = () => { throw new Error('full'); };
    try { return [Analytics.once('x'), Analytics.send('y')]; } finally { Storage.prototype.setItem = realSet; }
  });
  assert.deepEqual(r, [false, false]);
});

test('wiring: PLAY, share, tutorial, first duel and campaign floors count; 1v1 does not', async () => {
  const r = await game(({ cb }) => {
    const names = [];
    const real = Analytics.send;
    Analytics.send = (n) => { names.push(n); return true; };
    localStorage.removeItem('cb_analytics_once');
    try {
      cb.stats.tutorialDone = true;
      document.getElementById('btnCampaign').click();
      document.getElementById('btnShareDaily').click();
      const node = cb.Campaign.available()[0];
      cb.Campaign.enter(node.id);
      cb.startMatch({ mode: 'SOLO', stage: 'STD', oppId: 'VEX_CAUTIOUS' });
      cb.flush(() => cb.phase === 'TURN' || cb.phase === 'RESOLVING');
      cb.endMatch(false); cb.endMatch(true);
      cb.startMatch({ mode: '1V1', stage: 'STD', oppId: 'VEX_CAUTIOUS', is2P: true });
      cb.endMatch(true);
    } finally { Analytics.send = real; }
    return names;
  });
  assert.ok(r.includes('play') && r.includes('share'), r.join());
  assert.ok(r.some((n) => /^campaign-floor-\d+$/.test(n)), r.join());
  assert.equal(r.filter((n) => n.startsWith('first-duel')).length, 1, r.join());
});

test('Settings explains it, and sw.js leaves the analytics host alone', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /id="privacyNote"[^>]*>[^<]*No cookies, no personal data/);
  const sw = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
  assert.match(sw, /url\.origin !== self\.location\.origin\) return;/);
});
