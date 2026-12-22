// CircuitBreaker: DOM rendering, input, settings, Supply Depot and button wiring.
// Classic script: shares top-level names with the other js/ files (see js/README.md).
'use strict';

function render() {
  if (!G) return;
  const seats = G.is2P ? get1v1Seats() : null;
  const isP2Act = !!(seats && seats.isP2Act);
  const me = isP2Act ? G.p2 : G.p1, them = isP2Act ? G.p1 : G.p2;
  const crown = series.p1 === series.p2 ? '' : (series.p1 > series.p2 ? ' 👑P1' : ' 👑P2');
  const liveCnt = G.chamber.filter(x => x === 'LIVE').length;
  const blankCnt = G.chamber.length - liveCnt;

  const seatMe = seats ? seats.meName : 'PLAYER';
  const seatThem = seats ? seats.themName : G.oppDef.name;
  const hide1v1Hand = G.is2P && G.pendingCurtainAfterDeal && (phase === 'DEALING' || phase === 'DEAL_CLOSING' || phase === 'CURTAIN');

  $('oppName').textContent = hide1v1Hand ? 'NEXT SEAT' : (G.is2P ? seatThem : `${G.oppDef.name} · ${G.oppDef.tag}`);
  $('oppBark').textContent = hide1v1Hand ? 'Items hidden until turn reveal.' : (G.is2P ? `${them.items.length} item(s) hidden on bench.` : G.bark);
  $('tallyTop').textContent = `R${G.rounds} · T${Math.max(1, G.turns)}${G.sectorTag ? ' · ' + G.sectorTag : ''}`;
  if ((G.stage === 'MIRAGE' || G.twist === 'BLIND_MANIFEST' || G.invertedTop) && G.chamber.length > 0) {
    $('tallyShells').innerHTML = `<span class="t-unk">SHELLS: ${G.chamber.length} (?)</span>`;
  } else {
    $('tallyShells').innerHTML = `<span class="t-live">L:${liveCnt}</span><span class="t-blank">B:${blankCnt}</span>`;
  }

  // Diegetic tell badges paired with canvas visuals
  const tells = [];
  // The rival's call on the next shell (or, for mirrors, its read of you). Stays up
  // until that shell leaves the top. The chip shows the words; the RIVALS dossier says who lies.
  if (!G.is2P && G.rivalRead && G.rivalRead.line) {
    const r = G.rivalRead;
    tells.push(`<span class="tell-chip read${r.mirror ? ' mirror' : ''}" title="${r.mirror ? 'How the rival reads you' : 'The rival\'s call on the next shell'}">${escapeHtml(G.oppDef.name)}: “${escapeHtml(r.line)}”</span>`);
  }
  if (G.twist) tells.push(`<span class="tell-chip">${G.twist === 'BLIND_MANIFEST' ? 'TWIST: BLIND MANIFEST' : 'TWIST: FORCED 2x SURGE'}</span>`);
  if (G.boss === 'WARDEN') tells.push(`<span class="tell-chip${G.bossArmor ? ' hot' : ''}">PLATE ${G.bossArmor ? 'UP · next LIVE on it = 0' : 'DOWN'}</span>`);
  else if (G.boss === 'MIMIC') tells.push(`<span class="tell-chip">MIRROR · copies your items (${G.p2.items.length}/6)</span>`);
  else if (G.boss === 'OVERSEER') tells.push(`<span class="tell-chip">HOT HOUSE · reload → RAIL ${BOSS_HOT_HOUSE_RAIL}</span>`);
  const railHotNow = G.rail >= RAIL_MAX - 1;
  tells.push(`<span class="tell-chip rail${railHotNow ? ' hot' : ''}">RAIL ${G.rail}/${RAIL_MAX}${railHotNow ? ' ⚡ NEXT BLANK JOLTS' : ''}</span>`);
  if (G.p1.fuse) tells.push(`<span class="tell-chip">FUSE: ${G.is2P ? 'P1' : 'YOU'}</span>`);
  if (G.p2.fuse) tells.push(`<span class="tell-chip">FUSE: ${G.is2P ? 'P2' : G.oppDef.name}</span>`);
  const myDecoy = G.turn === 'P1' ? G.decoyForP1 : G.decoyForP2;
  if (G.is2P) {
    if (phase === 'TURN' && myDecoy) tells.push('<span class="tell-chip">YOUR DECOY SET</span>');
  } else {
    if (G.decoyForP2) tells.push('<span class="tell-chip">DECOY ARMED</span>');
    if (G.decoyForP1) tells.push('<span class="tell-chip">YOUR DECOY SET</span>');
  }
  if (G.invertedTop) tells.push(`<span class="tell-chip flip">TOP INVERTED</span>`);
  if (G.overclock || G.forcedOverclock) tells.push(`<span class="tell-chip saw">2x SURGE ARMED</span>`);
  $('tellRow').innerHTML = tells.join('');

  $('oppPips').innerHTML = Array.from({ length: them.maxHp }, (_, i) => `<span class="bat ${i < them.hp ? 'opp-on' : ''}">${i < them.hp ? '⚡' : ''}</span>`).join('');
  $('p1Label').textContent = hide1v1Hand ? 'HANDOFF' : seatMe;
  $('p1Pips').innerHTML = Array.from({ length: me.maxHp }, (_, i) => `<span class="bat ${i < me.hp ? (me.hp <= 1 ? 'p1-low' : 'p1-on') : ''}">${i < me.hp ? '⚡' : ''}</span>`).join('');
  $('crBadge').textContent = G.is2P ? `P1 ${series.p1}–${series.p2} P2${crown}` : `${stats.bank + G.runCr} CR`;
  $('chamberInd').textContent = G.chamber.length === 1 ? '[LAST]' : `[${G.chamber.length}?]`;

  const myTurn = phase === 'TURN';
  $('consolePanel').classList.toggle('is-locked', !myTurn);
  $('btnOpp').disabled = !myTurn;
  $('btnSelf').disabled = !myTurn;
  $('consolePanel').style.setProperty('--seat-col', (!hide1v1Hand && seats) ? seats.meAccent : 'var(--border-hi)');
  if (hide1v1Hand) {
    $('turnBadge').textContent = 'PASSING TURN';
    $('turnBadge').className = 'turn-banner';
  } else {
    $('turnBadge').textContent = G.is2P ? `⚠ ${seatMe} TURN ⚠` : (G.turn === 'P1' ? '⚠ YOUR TURN ⚠' : `${G.oppDef.name} TURN`);
    $('turnBadge').className = 'turn-banner' + ((G.turn === 'P2' && !G.is2P) ? ' opp' : (seats && !seats.meIsP1 ? ' p2seat' : ''));
  }
  updateTimerUI();

  $('railMode').textContent = `${G.caseCode || G.sectorTag || G.mode} · ${STAGES[G.stage].label} · R${G.rounds} (${G.chamber.length} left)`;

  const pulseFirst = G.rounds === 1 && G.turns === 1 && myTurn && !G.is2P && stats.wins === 0 && !Tutorial.active();
  $('btnOpp').classList.toggle('first-pulse', pulseFirst);

  const row = $('itemRow');
  const hadFocusIdx = row.contains(document.activeElement)
    ? Array.from(row.children).indexOf(document.activeElement)
    : -1;
  row.innerHTML = '';
  for (let i = 0; i < 6; i++) {
    const it = me.items[i], b = document.createElement('button'); b.type = 'button';
    if (hide1v1Hand) {
      b.className = 'it-slot empty'; b.textContent = '•'; b.disabled = true; b.setAttribute('aria-disabled', 'true');
      b.setAttribute('aria-label', 'Hidden until turn reveal');
    } else if (!it) { b.className = 'it-slot empty'; b.textContent = '—'; b.disabled = true; b.setAttribute('aria-disabled', 'true'); }
    else {
      // A campaign MOD that upgrades this item marks it with a star.
      const mod = !isP2Act && G.mods ? G.mods.map((m) => MODS[m]).find((m) => m.pairs === it.type) : null;
      b.className = `it-slot cat-${ITEM_CAT[it.type]}${it.locked ? ' locked' : ''}${mod ? ' modded' : ''}`;
      b.setAttribute('aria-label', `${ITEM_LBL[it.type]}: ${ITEM_DESC[it.type]}${mod ? ` MOD ${mod.name}: ${mod.desc}` : ''}`);
      b.innerHTML = `<span class="it-key">${i + 1}</span>${it.locked ? '<span class="it-lock">🔒</span>' : ''}${mod ? '<span class="it-mod" aria-hidden="true">★</span>' : ''}${itemSVG(it.type)}<span class="it-nm">${ITEM_LBL[it.type]}</span><span class="it-sub">${ITEM_SUB[it.type]}</span>`;
      let activePid = null;
      let held = false;
      b.addEventListener('contextmenu', (e) => { e.preventDefault(); toast(t(ITEM_DESC[it.type]) + (mod ? ` ★ ${mod.name}: ${mod.desc}` : ''), 'good'); });
      b.addEventListener('pointerdown', (e) => {
        if (e.button === 2) return;
        activePid = e.pointerId; held = false; clearInspectTimer();
        inspectTimer = setTimeout(() => { held = true; vibrate(12); toast(t(ITEM_DESC[it.type]) + (mod ? ` ★ ${mod.name}: ${mod.desc}` : ''), 'good'); }, 450);
      });
      b.addEventListener('pointerup', (e) => { if (e.pointerId === activePid) clearInspectTimer(); });
      b.addEventListener('pointercancel', (e) => { if (e.pointerId === activePid) { activePid = null; clearInspectTimer(); } });
      b.addEventListener('pointerleave', (e) => { if (e.pointerId === activePid) { activePid = null; clearInspectTimer(); } });
      b.addEventListener('click', () => {
        clearInspectTimer();
        if (held) { held = false; activePid = null; return; }
        activePid = null;
        useItem(i);
      });
    }
    row.appendChild(b);
  }
  if (hadFocusIdx !== -1 && row.children[hadFocusIdx] && !row.children[hadFocusIdx].disabled) {
    row.children[hadFocusIdx].focus();
  }

  const hot = G.overclock || G.forcedOverclock;
  const joltNext = G.rail >= RAIL_MAX - 1 && !me.fuse;
  const curDmg = Math.min(MAX_SHOT_DMG, hot ? 2 : 1);
  const lowHpEl = $('lowHpFx');
  const showLowHp = Boolean(phase !== 'HOME' && phase !== 'GAMEOVER' && me.hp === 1 && !(G.is2P && (phase === 'CURTAIN' || hide1v1Hand)));
  if (lowHpEl) { lowHpEl.classList.toggle('on', showLowHp); lowHpEl.classList.toggle('still', showLowHp && prefs.reducedMotion); }
  $('txtOpp').textContent = hide1v1Hand ? 'SHOOT RIVAL' : t(`SHOOT ${seatThem}`);
  $('subOpp').textContent = joltNext ? `BLANK = JOLT YOU ⚡` : (curDmg > 1 ? `LIVE = ${curDmg} DMG!` : 'LIVE = 1 DMG');
  $('subSelf').textContent = joltNext ? 'BLANK = JOLT + KEEP ⚡' : (curDmg > 1 ? `LIVE = ${curDmg} DMG!` : 'BLANK = KEEP TURN');
  Tutorial.sync();
}

function cancelHold(pointerId = null, firing = false) {
  if (!hold) return;
  if (pointerId !== null && hold.pid !== pointerId) return;
  hold.fill.style.transform = 'scaleX(0)';
  const heldT = hold.t;
  hold.btn.classList.remove('charging');
  Audio.stopCharge();
  hold = null;
  if (!firing && heldT > 0.03 && heldT < 0.4 && phase === 'TURN') {
    toast('Hold 0.4s to fire (or switch HOLD → TAP).', 'err');
  }
  if (!firing && phase === 'TURN') gun.targetAngle = AIM_REST;
}
function bindTrig(btnId, fillId, target) {
  const btn = $(btnId), fill = $(fillId);
  btn.addEventListener('pointerdown', (e) => {
    if (e.button === 2) return;
    e.preventDefault(); Audio.unlock();
    if (phase !== 'TURN' || !G || isOverlayBlocking() || !Tutorial.allows(target)) return;
    if (prefs.trigger === 'tap') { fire(target, false); return; }
    if (hold) return;
    clearInspectTimer();
    Audio.sfx('chargeClick');
    Audio.startCharge();
    btn.classList.add('charging');
    gun.targetAngle = aimForShot(G.turn, target === 'SELF');
    hold = { btn, fill, target, t: 0, pid: e.pointerId };
  });
  btn.addEventListener('keydown', (e) => {
    if (e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault(); Audio.unlock();
    if (phase === 'TURN' && G && !isOverlayBlocking()) fire(target, false);
  });
}
window.addEventListener('pointermove', (e) => {
  if (!hold || e.pointerId !== hold.pid) return;
  const r = hold.btn.getBoundingClientRect();
  if (e.clientX < r.left - 24 || e.clientX > r.right + 24 || e.clientY < r.top - 24 || e.clientY > r.bottom + 24) {
    cancelHold(e.pointerId);
  }
}, { passive: true });
window.addEventListener('pointerup', (e) => cancelHold(e.pointerId));
window.addEventListener('pointercancel', (e) => cancelHold(e.pointerId));
window.addEventListener('blur', () => { cancelHold(); clearInspectTimer(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    cancelHold(); clearInspectTimer();
    if (Audio.ctx && Audio.ctx.state === 'running') Audio.ctx.suspend().catch(() => {});
  } else if (Audio.ctx && Audio.ctx.state === 'suspended' && !prefs.mute) {
    Audio.ctx.resume().then(() => {
      if (Audio.ctx) Audio.nextNoteTime = Audio.ctx.currentTime + 0.05;
    }).catch(() => {});
  }
});
window.addEventListener('pageshow', () => {
  if (Audio.ctx && Audio.ctx.state === 'suspended') Audio.ctx.resume().catch(() => {});
});

window.addEventListener('keydown', (e) => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  const openOverlay = topOverlay();
  if (e.key === 'Tab' && openOverlay) {
    const f = getFocusable(openOverlay);
    if (f.length) {
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || !openOverlay.contains(document.activeElement))) {
        e.preventDefault(); last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !openOverlay.contains(document.activeElement))) {
        e.preventDefault(); first.focus();
      }
    }
    return;
  }
  if (k === 'escape') {
    if (openOverlay && openOverlay.id === 'choiceModal') {
      if (Tutorial.active()) Tutorial.leave();
      else if (choiceDismiss) choiceDismiss();
      return;
    }
    if (openOverlay && openOverlay.id !== 'curtainOverlay' && openOverlay.id !== 'receiptModal') { closeModal(openOverlay.id); return; }
  }
  if (e.target && e.target.matches && e.target.matches('textarea, input[type="text"]')) return; // typing, not a shortcut
  if (k === 'm') { toggleMute(); return; }
  if (k === '?' || (e.shiftKey && k === '/')) { if ($('helpModal').classList.contains('open')) closeModal('helpModal'); else if (!openOverlay) openModal('helpModal'); return; }
  if (k === 'p' && phase !== 'HOME' && phase !== 'MAP') {
    const pm = $('pauseModal');
    if (pm.classList.contains('open')) { closeModal('pauseModal'); return; }
    if (!openOverlay) { openModal('pauseModal'); return; }
  }
  if ((k === ' ' || k === 'enter') && !openOverlay && $('cardOverlay').classList.contains('open')) { e.preventDefault(); finishDeal(); return; }
  if ((k === ' ' || k === 'enter') && $('curtainOverlay').classList.contains('open')) { e.preventDefault(); $('btnCurtainReveal').click(); return; }
  if (phase !== 'TURN' || !G || isOverlayBlocking()) return;
  if (k >= '1' && k <= '6') useItem(parseInt(k, 10) - 1);
  else if (k === 's') fire('SELF', false);
  else if (k === 'f') fire('OPP', false);
});

function syncPrefs() {
  $('btnMute').classList.toggle('muted', prefs.mute);
  $('btnSound').textContent = prefs.mute ? 'OFF' : 'ON';
  $('btnSound').classList.toggle('on', !prefs.mute);
  $('btnSound').setAttribute('aria-pressed', String(!prefs.mute));
  $('btnSpeed').textContent = prefs.fast ? '1.5x' : '1x';
  $('btnHaptics').textContent = prefs.haptics ? 'ON' : 'OFF';
  $('btnMotion').textContent = prefs.reducedMotion ? 'ON' : 'OFF';
  const size = TEXT_SIZES[prefs.textSize] || TEXT_SIZES.n;
  $('btnTextSize').textContent = size.label;
  document.documentElement.style.setProperty('--ts', size.scale);
  document.documentElement.style.setProperty('--ts-duel', Math.min(size.scale, TEXT_SIZES.l.scale));
  document.documentElement.classList.toggle('big-text', size.scale > 1);
  document.documentElement.classList.toggle('reduced-motion', Boolean(prefs.reducedMotion)); // lets the stylesheet stop its pulses too
  $('btnHand').textContent = prefs.hand === 'R' ? 'Right-Handed' : 'Left-Handed';
  $('triggerRow').classList.toggle('left', prefs.hand === 'L');
  $('btnModeToggle').textContent = prefs.trigger === 'hold' ? 'HOLD' : 'TAP';
  $('btnMute').setAttribute('aria-pressed', String(prefs.mute));
  $('btnSpeed').setAttribute('aria-pressed', String(prefs.fast));
  $('btnHaptics').setAttribute('aria-pressed', String(prefs.haptics));
  $('btnMotion').setAttribute('aria-pressed', String(prefs.reducedMotion));
  $('btnHand').setAttribute('aria-pressed', String(prefs.hand === 'L'));
  $('btnModeToggle').setAttribute('aria-pressed', String(prefs.trigger === 'tap'));
  // Replaying the tutorial would throw away a running duel, so it starts from the menu only.
  $('btnTutReplay').disabled = phase !== 'HOME';
  $('btnTutReplay').textContent = phase === 'HOME' ? 'REPLAY' : 'FROM MENU';
  if (Tutorial.active()) Tutorial.sync();
  $('rngMaster').value = prefs.master; $('rngMusic').value = prefs.music;
  $('rngSfx').value = prefs.sfx; $('rngAmb').value = prefs.amb;
}

$('helpBody').innerHTML = ITEMS.map(k => `<div style="display:flex;align-items:center;gap:6px;"><span style="width:20px;display:inline-flex;flex-shrink:0;">${itemSVG(k)}</span><span><b style="color:var(--amber)">${ITEM_DESC[k]}</b></span></div>`).join('');
$('btnLore').addEventListener('click', () => {
  $('loreBody').innerHTML = LORE.map(l => {
    const ok = stats.lore.includes(l.id);
    return `<div style="padding:7px;border:1px solid ${ok ? 'var(--amber)' : 'var(--border)'};border-radius:6px;background:rgba(12,9,20,0.85);"><b style="color:${ok ? 'var(--amber)' : 'var(--muted)'}">${l.title}</b> · <span style="font-size:calc(11px * var(--ts, 1))">${ok ? 'DECRYPTED' : l.req}</span><div style="margin-top:2px;">${ok ? l.text : '[ENCRYPTED]'}</div></div>`;
  }).join('');
  openModal('loreModal');
});

function renderDepot() {
  $('depotBank').textContent = stats.bank;
  $('depotBody').innerHTML = PERKS.map(p => {
    const owned = hasPerk(p.id);
    const afford = stats.bank >= p.cost;
    const btn = owned
      ? '<span class="mode-pill cyan-pill">OWNED</span>'
      : `<button class="btn-main${afford ? ' amber' : ''}" type="button" data-perk="${p.id}" ${afford ? '' : 'disabled'} style="min-width:92px;">${p.cost} CR</button>`;
    return `<div style="padding:7px;border:1px solid ${owned ? 'var(--amber)' : 'var(--border)'};border-radius:6px;background:rgba(12,9,20,0.85);display:flex;align-items:center;gap:8px;justify-content:space-between;"><div><b style="color:${owned ? 'var(--amber)' : 'var(--text, #eee)'}">${p.name}</b><div style="margin-top:2px;">${p.desc}</div></div>${btn}</div>`;
  }).join('');
  $('depotBody').querySelectorAll('button[data-perk]').forEach(b => b.addEventListener('click', () => {
    if (buyPerk(b.dataset.perk)) { Audio.sfx('item_steal'); refreshHome(); renderDepot(); }
  }));
}
$('btnDepot').addEventListener('click', () => { renderDepot(); openModal('depotModal'); });
$('btnDepotClose').addEventListener('click', () => closeModal('depotModal'));

function launchSoloNow() {
  const startItems = [];
  if (hasPerk('KIT_SCAN')) startItems.push('SCANNER');
  if (hasPerk('KIT_CELL')) startItems.push('PATCH');
  startMatch(Object.assign(soloCfg(SOLO_SECTORS[0]), { startItems }));
}
$('btnSolo').addEventListener('click', () => {
  Audio.unlock();
  if (!Tutorial.firstRun('SOLO')) launchSoloNow();
});
$('btnIron').addEventListener('click', () => { Audio.unlock(); closeModal('modesModal'); const i0 = IRON_STAGES[0]; startMatch({ mode: 'IRONMAN', stage: i0.stage, oppId: i0.oppId, hp: i0.hp, sectorIndex: 0, sectorTag: i0.label, twist: i0.twist }); });
$('btnDaily').addEventListener('click', () => { Audio.unlock(); const d = dailyInfo(); startMatch({ mode: 'DAILY', stage: d.stage, caseCode: d.code, seed: d.seed, oppId: d.oppId, hp: 4 }); });
$('btnP2Toggle').addEventListener('click', () => openModal('p2Modal'));
$('btnP2Close').addEventListener('click', () => closeModal('p2Modal'));
$('btnMoreModes').addEventListener('click', () => openModal('modesModal'));
$('btnModesClose').addEventListener('click', () => closeModal('modesModal'));
$('p2StageChips').querySelectorAll('.chip').forEach(c => c.addEventListener('click', () => { p2Stage = c.dataset.s; $('p2StageChips').querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === c)); }));
$('p2ClockChips').querySelectorAll('.chip').forEach(c => c.addEventListener('click', () => { p2Clock = parseInt(c.dataset.c, 10) || 0; $('p2ClockChips').querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === c)); }));
$('btnStart1v1').addEventListener('click', () => { Audio.unlock(); closeModal('p2Modal'); startMatch({ mode: '1V1', is2P: true, stage: p2Stage, houseClock: p2Clock, hp: 4 }); });
$('freeStageChips').querySelectorAll('.chip').forEach(c => c.addEventListener('click', () => { freeStage = c.dataset.s; $('freeStageChips').querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === c)); }));
$('freeOppGrid').querySelectorAll('.opp-pick').forEach(c => c.addEventListener('click', () => { freeOpp = c.dataset.o; $('freeOppGrid').querySelectorAll('.opp-pick').forEach(x => x.classList.toggle('on', x === c)); }));
$('btnStartFree').addEventListener('click', () => { Audio.unlock(); closeModal('modesModal'); startMatch({ mode: 'FREE', stage: freeStage, oppId: freeOpp }); });

$('btnHome').addEventListener('click', () => {
  if (phase === 'HOME' || phase === 'GAMEOVER') { goHome(); return; }
  openModal('pauseModal');
  toast('Tap EXIT TO MENU to leave match.', 'good');
});
function toggleMute() { prefs.mute = !prefs.mute; savePrefs(); Audio.unlock(); Audio.applyVol(); syncPrefs(); }
$('btnMute').addEventListener('click', toggleMute);
$('btnSound').addEventListener('click', toggleMute);
$('btnHelp').addEventListener('click', () => openModal('helpModal'));
$('btnHomeHelp').addEventListener('click', () => openModal('helpModal'));
$('btnHelpClose').addEventListener('click', () => closeModal('helpModal'));
$('btnHelpOk').addEventListener('click', () => closeModal('helpModal'));
$('btnLoreClose').addEventListener('click', () => closeModal('loreModal'));
$('btnHomeSet').addEventListener('click', () => { syncPrefs(); openModal('setModal'); });
$('btnPauseSet').addEventListener('click', () => { syncPrefs(); openModal('setModal'); });
$('btnPauseLog').addEventListener('click', () => { $('logModalBody').innerHTML = $('railLog').innerHTML; openModal('logModal'); });
$('btnLogClose').addEventListener('click', () => closeModal('logModal'));
$('btnSetClose').addEventListener('click', () => closeModal('setModal'));
$('btnPause').addEventListener('click', () => openModal('pauseModal'));
$('btnPauseClose').addEventListener('click', () => closeModal('pauseModal'));
$('btnResume').addEventListener('click', () => closeModal('pauseModal'));
$('btnRestart').addEventListener('click', () => { const cfg = runRootConfig || lastConfig; if (cfg) startMatch(cfg, cfg.is2P); });
$('btnExitMenu').addEventListener('click', goHome);
$('btnSkipCards').addEventListener('click', () => finishDeal());
$('btnCurtainReveal').addEventListener('click', () => { Audio.sfx('shutter'); resetToast(); closeModal('curtainOverlay'); if (phase === 'CURTAIN') beginTurn(); });
$('btnRecAgain').addEventListener('click', () => {
  if (G && G.mode === 'CAMPAIGN') { Campaign.start(); return; }
  const cfg = runRootConfig || lastConfig; if (cfg) startMatch(cfg, cfg.is2P);
});
$('btnSwapSides').addEventListener('click', () => {
  const cfg = runRootConfig || lastConfig;
  if (!cfg || !cfg.is2P) return;
  swapped1v1 = !swapped1v1;
  startMatch(cfg, true);
});
$('btnRecHome').addEventListener('click', goHome);
// ---- Share: Web Share API first, clipboard second. Only the game link, the public
// daily case code, the result and the rank go out; nothing about the player.
const FALLBACK_GAME_URL = 'https://ghostofslayer.github.io/CircuitBreaker/';
function shareUrl() {
  try {
    const u = new URL(location.href);
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.origin + u.pathname.replace(/index\.html$/, '');
  } catch (e) { /* fall through */ }
  return FALLBACK_GAME_URL;
}
function dailyShareText() {
  return `CIRCUIT BREAKER · ${dailyInfo().code}\n${t('Same case for everyone today. Can you beat it?')}\n${shareUrl()}`;
}
function resultShareText() {
  const won = Boolean($('recStamp').dataset.won);
  const head = (G && G.caseCode) || `CIRCUIT BREAKER · ${G ? G.mode : ''}`;
  const rank = $('recRank').textContent;
  const line = won ? t('Case closed. Rank {0}.', rank) : t('Signal lost. Your turn to try.');
  return `${head}\n${line}\n${shareUrl()}`;
}
let shareBtnTimers = {};
async function shareText(text, btn, idleLabel) {
  Analytics.send('share');
  const flash = (label) => {
    btn.textContent = label;
    clearTimeout(shareBtnTimers[btn.id]);
    shareBtnTimers[btn.id] = setTimeout(() => { btn.textContent = idleLabel; }, 1600);
  };
  if (navigator.share) {
    try { await navigator.share({ title: 'CIRCUIT BREAKER', text }); return 'shared'; }
    catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; /* else try the clipboard */ }
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try { await navigator.clipboard.writeText(text); flash('COPIED ✓'); return 'copied'; } catch (e) { /* fall through */ }
  }
  toast('Sharing is blocked by this browser.', 'err');
  return 'failed';
}
$('btnShareDaily').addEventListener('click', () => shareText(dailyShareText(), $('shareDailyPill'), 'SHARE ▸'));
$('btnShareRec').addEventListener('click', () => shareText(resultShareText(), $('btnShareRec'), 'SHARE RESULT'));

$('btnCopyRec').addEventListener('click', () => {
  const txt = `${(G && G.caseCode) || `CIRCUIT BREAKER v${APP_VERSION}`} · ${$('recStamp').textContent} · ${t('RANK')} ${$('recRank').textContent} · ${G ? turningPointText(G.turningPoint, G.mode === 'CAMPAIGN') : ''}`;
  const done = () => {
    $('btnCopyRec').textContent = 'COPIED ✓';
    if (copyBtnTimer) clearTimeout(copyBtnTimer);
    copyBtnTimer = setTimeout(() => { $('btnCopyRec').textContent = 'COPY CASE FILE'; copyBtnTimer = null; }, 1400);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(done).catch(() => toast('Clipboard blocked by browser.', 'err'));
  } else {
    try { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); done(); }
    catch { toast('Clipboard blocked by browser.', 'err'); }
  }
});

$('rngMaster').addEventListener('input', (e) => { prefs.master = parseFloat(e.target.value); savePrefs(); Audio.applyVol(); });
$('rngMusic').addEventListener('input', (e) => { prefs.music = parseFloat(e.target.value); savePrefs(); Audio.applyVol(); });
$('rngSfx').addEventListener('input', (e) => { prefs.sfx = parseFloat(e.target.value); savePrefs(); Audio.applyVol(); });
$('rngAmb').addEventListener('input', (e) => { prefs.amb = parseFloat(e.target.value); savePrefs(); Audio.applyVol(); });
$('btnSpeed').addEventListener('click', () => { prefs.fast = !prefs.fast; savePrefs(); syncPrefs(); });
$('btnHaptics').addEventListener('click', () => { prefs.haptics = !prefs.haptics; savePrefs(); syncPrefs(); });
$('btnTextSize').addEventListener('click', () => {
  const keys = Object.keys(TEXT_SIZES);
  prefs.textSize = keys[(keys.indexOf(prefs.textSize) + 1) % keys.length]; // an unknown value starts over
  savePrefs(); syncPrefs(); resizeAll();
});
$('btnMotion').addEventListener('click', () => { prefs.reducedMotion = !prefs.reducedMotion; savePrefs(); syncPrefs(); });
$('btnHand').addEventListener('click', () => { prefs.hand = prefs.hand === 'R' ? 'L' : 'R'; savePrefs(); syncPrefs(); });
$('btnModeToggle').addEventListener('click', () => { prefs.trigger = prefs.trigger === 'hold' ? 'tap' : 'hold'; savePrefs(); syncPrefs(); });
$('btnUpdateSW').addEventListener('click', async () => {
  const b = $('btnUpdateSW');
  if (updateBtnTimer) { clearTimeout(updateBtnTimer); updateBtnTimer = null; }
  if (swReg && swReg.waiting) {
    userApprovedUpdate = true;
    b.textContent = 'RELOADING...';
    swReg.waiting.postMessage({ type: 'SKIP_WAITING' });
    return;
  }
  b.textContent = 'CHECKING...';
  try {
    if (!swReg) {
      b.textContent = 'OFFLINE / N/A';
    } else {
      await swReg.update();
      if (swReg.waiting) { b.textContent = 'APPLY UPDATE'; return; }
      if (swReg.installing) { b.textContent = 'DOWNLOADING...'; return; }
      b.textContent = 'UP TO DATE ✓';
    }
  } catch { b.textContent = 'OFFLINE / N/A'; }
  updateBtnTimer = setTimeout(() => {
    b.textContent = (swReg && swReg.waiting) ? 'APPLY UPDATE' : 'CHECK UPDATE';
    updateBtnTimer = null;
  }, 1600);
});

bindTrig('btnSelf', 'fillSelf', 'SELF');
bindTrig('btnOpp', 'fillOpp', 'OPP');

function recoverTurnState(msg) {
  runEpoch++; tasks.length = 0; cancelHold(null, true); clearInspectTimer();
  clearBanner(); clearScanHolo(); clearFlashFx(); hitStop = 0; stuckTimer = 0;
  Audio.applyVol(false);
  if (!G) { goHome(); return; }
  if (phase === 'DEAL_CLOSING') {
    $('cardOverlay').classList.remove('open');
    if (G.is2P && G.pendingCurtainAfterDeal) { G.pendingCurtainAfterDeal = false; show1v1Curtain(); return; }
    beginTurn(false);
  } else if (G.p2.hp <= 0) { endMatch(true); return; }
  else if (G.p1.hp <= 0) { endMatch(false); return; }
  else if (!G.chamber.length) { dealRound(); }
  else { beginTurn(false); }
  if (msg) toast(msg, 'good');
}

// RIVALS dossier: bio, play style, tell and the player's record for each character.
function renderRivals() {
  $('rivalsBody').innerHTML = CHARACTER_ORDER.map((id) => {
    const c = CHARACTERS[id];
    const boss = BOSSES[id];
    const opp = OPPONENTS[boss ? boss.oppId : id];
    const name = boss ? boss.name : `${opp.name} · ${opp.tag}`;
    const rec = stats.record[id] || { w: 0, l: 0 };
    const met = rec.w + rec.l > 0;
    return `<div class="rival-card${boss ? ' boss' : ''}" data-rival="${id}">
      <div class="rival-ava" style="border-color:${opp.accent}">${portraitHTML(id, 'idle', 40)}</div>
      <div class="rival-info">
        <div class="rival-top"><b>${escapeHtml(name)}</b><span class="rival-rec">${met ? `W ${rec.w} · L ${rec.l}` : 'NOT MET'}</span></div>
        <div class="rival-role">${escapeHtml(c.role)}${boss ? ' · CAMPAIGN BOSS' : ''}</div>
        <div class="rival-bio">${escapeHtml(c.bio)}</div>
        <div class="rival-row"><span>PLAYS</span>${escapeHtml(c.style)}</div>
        <div class="rival-row tell"><span>TELL</span>${escapeHtml(c.tell)}</div>
      </div>
    </div>`;
  }).join('');
}
$('btnRivals').addEventListener('click', () => { renderRivals(); openModal('rivalsModal'); });
$('btnRivalsClose').addEventListener('click', () => closeModal('rivalsModal'));
