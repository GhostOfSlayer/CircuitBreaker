// CircuitBreaker: The guided first round. A short scripted duel that teaches by playing.
// Classic script: shares top-level names with the other js/ files (see js/README.md).
'use strict';

// It is a normal match (mode 'TUTORIAL') whose first load, trays and rival call are fixed
// (TUTORIAL_SCRIPT). Nothing is paid or recorded. The current step is worked out from the
// match state every time it is needed, so a hint can never get out of step with the table.
// stats.tutorialDone (in the save since v14) says whether it still has to be shown.
//
// Shell by shell: SCAN shows the BLANK, shoot yourself with it and keep the turn; the rival
// calls the LIVE, shoot the rival with it; the rival wastes a BLANK on you; then the player
// chooses alone between a LIVE and a BLANK with one SCAN left.
const TUTORIAL_SCRIPT = {
  chamber: ['BLANK', 'LIVE', 'BLANK', 'LIVE', 'BLANK'],
  p1Items: ['SCANNER', 'SCANNER'],
  readAt: 4 // shells left when the rival always makes its call
};

const TUTORIAL_HINTS = {
  shells: { t: 'THE SHELLS', b: () => t('<b>2 LIVE, 3 BLANK</b>, in hidden order. LIVE takes 1 HP, BLANK does nothing. Load them.') },
  scan: { t: 'ITEMS', b: () => t('Items are free to use on your turn. Tap <b>SCAN</b> to peek at the next shell.') },
  self: { t: 'SHOOT SELF', b: (press) => t('It is a BLANK. {0} <b>SHOOT SELF</b>: a blank on yourself hurts nobody and you <b>keep the turn</b>.', t(press)) },
  tell: { t: 'RIVAL TELLS', b: (press) => t('The <b>purple chip</b> is VEX-9 calling the next shell: LIVE. It never lies, others do. {0} <b>SHOOT VEX-9</b>.', t(press)) },
  rival: { t: 'RIVAL TURN', b: () => t('A shot at the other side <b>passes the turn</b>. VEX-9 plays by the same rules as you.') },
  rail: { t: 'HOT RAIL', b: () => t('Every BLANK fired heats the shared <b>RAIL</b>, now 2/4. Whoever fills it to 4/4 <b>loses 1 HP</b>.'), ack: 'GOT IT' },
  choice: { t: 'YOUR CALL', b: () => t('1 LIVE and 1 BLANK left, VEX-9 has 1 HP. Use your last <b>SCAN</b>, or gamble.') },
  free: { t: 'FINISH IT', b: () => t('New shells, new items. <b>Hold an item</b> to read it. Take VEX-9 down to 0 HP.') }
};
// What each guided step lets the player do; steps not listed allow everything.
const TUTORIAL_ONLY = { scan: 'SCANNER', self: 'SELF', tell: 'OPP', rail: 'NOTHING' };

const Tutorial = {
  shown: null,
  active() { return Boolean(G && G.mode === 'TUTORIAL'); },
  step() {
    if (!this.active()) return null;
    if (G.rounds !== 1) return 'free';
    if (phase === 'DEALING' || phase === 'DEAL_CLOSING') return 'shells';
    if (G.turn === 'P2') return 'rival';
    const left = G.chamber.length;
    if (left === 5) return G.scannedThisTurn ? 'self' : 'scan';
    if (left === 4) return 'tell';
    if (left === 2) return G.railExplained ? 'choice' : 'rail';
    return 'free';
  },
  // `action` is 'SELF', 'OPP' or an item type.
  allows(action) {
    const only = TUTORIAL_ONLY[this.step()];
    return !only || only === action;
  },

  // `next` is what the player pressed: 'SOLO', 'CAMPAIGN', or null for a replay from Settings.
  start(next = null) {
    startMatch({
      mode: 'TUTORIAL', stage: 'STD', oppId: 'VEX_CAUTIOUS', hp: 2, p1MaxHp: 3, sectorTag: 'TRAINING',
      itemPool: SOLO_SECTORS[0].pool, startItems: TUTORIAL_SCRIPT.p1Items, script: TUTORIAL_SCRIPT, tutorialNext: next
    });
  },
  // Runs the tutorial if this player has not seen it. Returns true when it took over.
  firstRun(next) {
    if (stats.tutorialDone) return false;
    this.start(next);
    return true;
  },
  markDone() {
    if (!stats.tutorialDone) { stats.tutorialDone = true; saveStats(); }
  },
  // On to whatever the player wanted in the first place.
  leave() {
    const next = G && G.tutorialNext;
    this.markDone();
    if (next === 'CAMPAIGN') { resetMatchState(); Campaign.launch(); }
    else if (next === 'SOLO') launchSoloNow();
    else goHome();
  },
  // Called by endMatch() in place of the receipt.
  finished(p1Win) {
    Analytics.once('tutorial-done');
    this.markDone();
    const next = G.tutorialNext;
    phase = 'GAMEOVER'; clearInspectTimer(); clearScanHolo(); render();
    $('lowHpFx').classList.remove('on', 'still');
    drawFace(p1Win ? 'dead' : 'win'); Audio.sfx(p1Win ? 'win' : 'lose');
    const go = next === 'CAMPAIGN' ? 'START CAMPAIGN' : next === 'SOLO' ? 'START SOLO LADDER' : 'BACK TO MENU';
    showChoice({
      title: p1Win ? 'TRAINING COMPLETE' : 'VEX-9 GOT YOU',
      text: t(p1Win ? 'You know the table now. The <b>?</b> button explains every item, and <b>RIVALS</b> on the menu says who lies.' : 'No harm done, this one was practice. The <b>?</b> button explains every item, and <b>RIVALS</b> on the menu says who lies.'),
      options: [
        { label: go, kind: 'cyan', fn: () => this.leave() },
        { label: 'PLAY TRAINING AGAIN', fn: () => this.start(next) }
      ]
    });
  },

  // Called at the end of render(): the hint box, and which controls are open right now.
  sync() {
    const step = this.step();
    const box = $('tutHint');
    box.classList.toggle('hidden', !step);
    const only = phase === 'TURN' ? TUTORIAL_ONLY[step] : null;
    const mark = (el, action) => {
      const off = Boolean(only) && only !== action;
      if (off) el.disabled = true;
      el.classList.toggle('tut-off', off);
      el.classList.toggle('tut-focus', Boolean(only) && !off);
    };
    mark($('btnSelf'), 'SELF');
    mark($('btnOpp'), 'OPP');
    if (!step) { this.shown = null; return; }
    let marked = false; // two SCANs in the tray: point at one
    Array.from($('itemRow').children).forEach((el, i) => {
      const it = G.p1.items[i];
      if (!it) return;
      mark(el, it.type);
      if (marked) el.classList.remove('tut-focus');
      else marked = el.classList.contains('tut-focus');
    });
    // While a shot resolves, the last hint stays, dimmed, until the next one applies.
    const waiting = phase === 'GAMEOVER' || (phase === 'RESOLVING' && G.turn === 'P1');
    box.classList.toggle('wait', waiting);
    if (waiting) return;
    const key = step + prefs.trigger;
    if (this.shown === key) return;
    this.shown = key;
    const h = TUTORIAL_HINTS[step];
    $('tutHintTitle').textContent = h.t;
    $('tutHintText').innerHTML = h.b(prefs.trigger === 'tap' ? 'Tap' : 'Hold');
    const ok = $('btnTutOk');
    ok.classList.toggle('hidden', !h.ack);
    ok.textContent = h.ack || '';
    if (h.ack && !isOverlayBlocking()) ok.focus({ preventScroll: true });
  }
};

$('btnTutSkip').addEventListener('click', () => Tutorial.leave());
$('btnTutOk').addEventListener('click', () => {
  if (Tutorial.step() !== 'rail' || phase !== 'TURN') return;
  G.railExplained = true;
  render();
});
$('btnTutReplay').addEventListener('click', () => {
  if (phase !== 'HOME') return;
  Audio.unlock();
  closeModal('setModal');
  Tutorial.start();
});
