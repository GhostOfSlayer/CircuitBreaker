// Feedback sheet: a comment plus a coarse report, to a Google Form when one is set, otherwise share/copy.
import test from 'node:test';
import assert from 'node:assert/strict';
import { useGame } from './harness.mjs';

const game = useGame(test);

test('formReady(): only a Google Form formResponse address with two different entry ids', async () => {
  const r = await game(() => {
    const ok = { action: 'https://docs.google.com/forms/d/e/1FAIpQLSabc-_123/formResponse', comment: 'entry.111', details: 'entry.222' };
    return {
      shipped: Feedback.formReady(FEEDBACK_FORM),
      empty: Feedback.formReady({ action: '', comment: '', details: '' }),
      ok: Feedback.formReady(ok),
      http: Feedback.formReady({ ...ok, action: 'http://docs.google.com/forms/d/e/x/formResponse' }),
      other: Feedback.formReady({ ...ok, action: 'https://evil.example/forms/d/e/x/formResponse' }),
      viewform: Feedback.formReady({ ...ok, action: 'https://docs.google.com/forms/d/e/x/viewform' }),
      badEntry: Feedback.formReady({ ...ok, comment: 'comment' }),
      same: Feedback.formReady({ ...ok, details: 'entry.111' })
    };
  });
  assert.deepEqual(r, { shipped: true, empty: false, ok: true, http: false, other: false, viewform: false, badEntry: false, same: false });
});

test('device(): OS, browser and touch only, never the raw user agent', async () => {
  const r = await game(() => [
    Feedback.device('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36', true),
    Feedback.device('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605 Version/17.5 Mobile Safari/604', true),
    Feedback.device('Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0', false)
  ]);
  assert.deepEqual(r, ['Android · Chrome · touch', 'iOS · Safari · touch', 'Windows · Firefox · mouse']);
});

test('errors are logged (last 10, short, saved) and show up in the report', async () => {
  const r = await game(() => {
    Feedback.errors = [];
    for (let i = 0; i < 12; i++) Feedback.record(`boom ${i} ` + 'x'.repeat(500));
    const saved = JSON.parse(localStorage.getItem(FEEDBACK_ERRORS_KEY));
    return { n: Feedback.errors.length, saved: saved.length, longest: Math.max(...saved.map((s) => s.length)), report: Feedback.details({ ua: 'Android', w: 390, h: 800 }) };
  });
  assert.equal(r.n, 10);
  assert.equal(r.saved, 10);
  assert.ok(r.longest < 240);
  assert.match(r.report, /boom 11/);
  assert.doesNotMatch(r.report, /boom 1 /);
  assert.match(r.report, /^Version: \d+\.\d+\.\d+\nDevice: Android · other · mouse\nWindow: 390x800/);
});

test('the report carries the last 10 moves of the match, oldest first', async () => {
  const r = await game(() => {
    matchLog.length = 0;
    const none = Feedback.details();
    for (let i = 1; i <= 12; i++) pushLog(`move ${i}`);
    $('btnHomeFeedback').click();
    return { none, preview: $('fbReport').value };
  });
  assert.match(r.none, /Last moves: none$/);
  assert.match(r.preview, /Last moves: \nmove 3\nmove 4\n[\s\S]*move 12$/);
  assert.doesNotMatch(r.preview, /move 2\n/);
});

test('the sheet previews exactly what will be sent and carries the privacy line', async () => {
  const r = await game(() => {
    Object.assign(FEEDBACK_FORM, { action: '', comment: '', details: '' });
    $('btnHomeFeedback').click();
    $('fbComment').value = 'Great game, the rail is confusing.';
    $('fbComment').dispatchEvent(new Event('input'));
    return { open: $('fbModal').classList.contains('open'), preview: $('fbReport').value, privacy: $('fbPrivacy').textContent, copyHidden: $('fbCopy').hidden };
  });
  assert.equal(r.open, true);
  assert.match(r.preview, /Comment: Great game, the rail is confusing\./);
  assert.match(r.privacy, /No name, no email, nothing from your save/);
  assert.equal(r.copyHidden, true); // no form set: one main button
});

test('with a form set the comment is POSTed in no-cors mode; a failure falls back to copy', async () => {
  const r = await game(async () => {
    const real = { fetch: window.fetch, form: { ...FEEDBACK_FORM } };
    const calls = [];
    Object.assign(FEEDBACK_FORM, { action: 'https://docs.google.com/forms/d/e/abc123/formResponse', comment: 'entry.111', details: 'entry.222' });
    window.fetch = async (url, init) => { calls.push({ url, mode: init.mode, creds: init.credentials, body: init.body.toString() }); return {}; };
    $('btnHomeFeedback').click();
    $('fbComment').value = 'It crashed on floor 3';
    Feedback.lastSent = 0;
    await Feedback.send();
    const ok = { status: $('fbStatus').textContent, cleared: $('fbComment').value === '', sendLabel: $('fbSend').textContent };
    $('fbComment').value = 'second';
    Feedback.lastSent = 0;
    window.fetch = async () => { throw new TypeError('network'); };
    let copied = '';
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { copied = t; } }, configurable: true });
    await Feedback.send();
    window.fetch = real.fetch; Object.assign(FEEDBACK_FORM, real.form);
    return { calls, ok, failStatus: $('fbStatus').textContent, copied };
  });
  assert.equal(r.calls.length, 1);
  assert.equal(r.calls[0].url, 'https://docs.google.com/forms/d/e/abc123/formResponse');
  assert.equal(r.calls[0].mode, 'no-cors');
  assert.equal(r.calls[0].creds, 'omit');
  const body = new URLSearchParams(r.calls[0].body);
  assert.equal(body.get('entry.111'), 'It crashed on floor 3');
  assert.match(body.get('entry.222'), /^Version: /);
  assert.deepEqual([...body.keys()], ['entry.111', 'entry.222']);
  assert.deepEqual(r.ok, { status: 'Sent. Thank you!', cleared: true, sendLabel: 'SEND' });
  assert.match(r.failStatus, /Report copied/);
  assert.match(r.copied, /Comment: second/);
});

test('without a form the main button copies the report; an empty comment is refused', async () => {
  const r = await game(async () => {
    let copied = '';
    Object.assign(FEEDBACK_FORM, { action: '', comment: '', details: '' });
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { copied = t; } }, configurable: true });
    $('btnHomeFeedback').click();
    await Feedback.send();
    const empty = $('fbStatus').textContent;
    $('fbComment').value = 'hello there';
    await Feedback.send();
    return { empty, label: $('fbSend').textContent, status: $('fbStatus').textContent, copied };
  });
  assert.match(r.empty, /Write a short comment/);
  assert.equal(r.label, 'COPY');
  assert.equal(r.status, 'Copied. Paste it into a message.');
  assert.match(r.copied, /Comment: hello there/);
});

test('Settings has a feedback row that opens the sheet', async () => {
  const r = await game(() => {
    openModal('setModal');
    $('btnSetFeedback').click();
    return { set: $('setModal').classList.contains('open'), fb: $('fbModal').classList.contains('open') };
  });
  assert.deepEqual(r, { set: false, fb: true });
});
