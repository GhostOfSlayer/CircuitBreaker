// Sound effects (js/audio.js): the synthesized sounds play, mute silences them and
// is saved, the deal plays the reload sound, and recorded files in SFX_FILES
// replace a synthesized sound (falling back to it when a file is missing).
import { access, readFile } from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
import { useGame } from './harness.mjs';

const game = useGame(test);
const CORE = ['live', 'live2x', 'blank', 'reload', 'overload', 'win', 'lose'];

// Browser-side: start audio and count the sound nodes each call creates.
const SPY = () => {
  Audio.unlock();
  const ctx = Audio.ctx;
  const spy = { osc: 0, sources: [] };
  const osc = ctx.createOscillator.bind(ctx), src = ctx.createBufferSource.bind(ctx);
  ctx.createOscillator = () => { spy.osc++; return osc(); };
  ctx.createBufferSource = () => { const n = src(); spy.sources.push(n); return n; };
  window.__spy = spy;
};

test('every core sound effect is listed in SFX_FILES and has a synthesized fallback', async () => {
  const r = await game(async (T, [core, spy]) => {
    new Function(spy)();
    await Audio.filesLoading;
    Audio.buffers = {}; // as if no file had loaded
    const out = {};
    for (const k of core) {
      const before = window.__spy.osc + window.__spy.sources.length;
      Audio.sfx(k);
      out[k] = window.__spy.osc + window.__spy.sources.length - before;
    }
    return { out, keys: Object.keys(SFX_FILES) };
  }, [CORE, `(${SPY})()`]);
  assert.deepEqual(r.keys, CORE);
  for (const k of CORE) assert.ok(r.out[k] >= 2, `${k} makes sound (${r.out[k]} nodes)`);
});

test('every file in SFX_FILES exists, is small, is cached for offline play, and decodes', async () => {
  const r = await game(async () => {
    Audio.unlock();
    await Audio.loadFiles();
    return { files: SFX_FILES, loaded: Object.keys(Audio.buffers).sort() };
  });
  assert.deepEqual(r.loaded, [...CORE].sort());
  const sw = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
  for (const url of Object.values(r.files)) {
    const file = new URL('../' + url.replace('./', ''), import.meta.url);
    await access(file);
    assert.ok((await readFile(file)).length < 200 * 1024, `${url} under 200 KB`);
    assert.ok(sw.includes(`'${url}'`), `${url} missing from sw.js`);
  }
});

test('mute silences every sound and is saved to the save data; Settings > Sound and the ♪ button agree', async () => {
  const r = await game((T, spy) => {
    new Function(spy)();
    const prefsSaved = () => readStore('cb13_prefs', {}).mute;
    document.getElementById('btnSound').click();
    const muted = { pref: T.cb.prefs.mute, saved: prefsSaved(), sound: document.getElementById('btnSound').textContent, mute: document.getElementById('btnMute').getAttribute('aria-pressed') };
    const before = window.__spy.osc + window.__spy.sources.length;
    for (const k of ['live', 'blank', 'reload', 'overload', 'win', 'lose', 'card']) Audio.sfx(k);
    Audio.blip([440, 660]);
    const made = window.__spy.osc + window.__spy.sources.length - before;
    document.getElementById('btnMute').click();
    return { muted, made, after: { pref: T.cb.prefs.mute, saved: prefsSaved(), sound: document.getElementById('btnSound').textContent } };
  }, `(${SPY})()`);
  assert.deepEqual(r.muted, { pref: true, saved: true, sound: 'OFF', mute: 'true' });
  assert.equal(r.made, 0, 'no sound nodes while muted');
  assert.deepEqual(r.after, { pref: false, saved: false, sound: 'ON' });
});

test('loading the shells into the gun plays the reload sound', async () => {
  const r = await game((T) => {
    const played = [];
    const real = Audio.sfx.bind(Audio);
    Audio.sfx = (k) => { played.push(k); return real(k); };
    T.start();
    return played;
  });
  assert.ok(r.includes('reload'), `played: ${r.join(', ')}`);
});

test('a recorded file in SFX_FILES replaces the synthesized sound; a missing file falls back', async () => {
  const r = await game(async (T, spy) => {
    new Function(spy)();
    await Audio.filesLoading;
    Audio.buffers = {};
    SFX_FILES.live = './tests/fixtures/beep.wav';
    SFX_FILES.win = './assets/sfx/does-not-exist.ogg';
    await Audio.loadFiles();
    const s = window.__spy;
    let o = s.osc, n = s.sources.length;
    Audio.sfx('live');
    const live = { osc: s.osc - o, usedFile: s.sources.slice(n).some((x) => x.buffer === Audio.buffers.live) };
    o = s.osc;
    Audio.sfx('win');
    return { loaded: Boolean(Audio.buffers.live), dur: Audio.buffers.live?.duration, missing: 'win' in Audio.buffers, live, winOsc: s.osc - o };
  }, `(${SPY})()`);
  assert.ok(r.loaded, 'beep.wav decoded');
  assert.ok(Math.abs(r.dur - 0.1) < 0.01);
  assert.equal(r.live.usedFile, true, 'gunshot plays the file');
  assert.equal(r.live.osc, 0, 'and no synthesized tones');
  assert.equal(r.missing, false);
  assert.ok(r.winOsc >= 3, 'missing win file keeps the synthesized jingle');
});
