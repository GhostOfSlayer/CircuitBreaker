// HOW TO PLAY: reachable from home, basic rules above the item list, in both languages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { useGame } from './harness.mjs';

const game = useGame(test);

test('the home button opens the sheet with the basic rules, in English and Greek', async () => {
  const r = await game(() => {
    Lang.set('en', false);
    $('btnHomeHelp').click();
    const open = $('helpModal').classList.contains('open');
    const en = $('helpRules').textContent;
    Lang.set('el', false);
    const el = $('helpRules').textContent;
    Lang.set('en', false);
    return { open, en, el };
  });
  assert.equal(r.open, true);
  assert.match(r.en, /GOAL:[\s\S]*keep the turn/);
  assert.match(r.el, /ΣΤΟΧΟΣ:[\s\S]*κρατάς τη σειρά/);
});
