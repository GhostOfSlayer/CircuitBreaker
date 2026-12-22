// CircuitBreaker: Player and rival actions: items, firing, passing the turn, ending a match.
// Classic script: shares top-level names with the other js/ files (see js/README.md).
'use strict';

// Habits are what ECHO and the MIMIC read about the player; the tutorial's forced moves are not habits.
const countsHabits = () => Boolean(G && !G.is2P && G.mode !== 'TUTORIAL');

function useItem(idx) {
  if (phase !== 'TURN' || !G || !G.chamber.length || hold !== null || isOverlayBlocking()) return;
  clearInspectTimer();
  const me = G.turn === 'P1' ? G.p1 : G.p2, them = G.turn === 'P1' ? G.p2 : G.p1, it = me.items[idx];
  if (!it || !Tutorial.allows(it.type)) return;
  if (it.locked) { toast('Locked by ROBOT rule.', 'err'); return; }
  const cap = G.is2P || (G.turn === 'P1' && hasMod('OVERCHARGE')) ? me.maxHp : Math.max(1, me.maxHp - 1);
  if (it.type === 'PATCH' && me.hp >= cap) { toast(G.is2P ? 'Charges full.' : 'CELL caps at max-1 HP.', 'err'); return; }
  if (it.type === 'SPLICE' && G.chamber.length < 2) { toast('SPLICE needs 2 shells left.', 'err'); return; }
  if (it.type === 'SURGE' && (G.overclock || G.forcedOverclock)) { toast('SURGE 2x is already active.', 'err'); return; }
  if (it.type === 'SURGE' && G.rail < surgeCost(G.turn)) { toast(t('SURGE needs {0} RAIL charge.', surgeCost(G.turn)), 'err'); return; }
  if (it.type === 'GROUND' && G.rail === 0) { toast('Rail is already empty.', 'err'); return; }
  if (it.type === 'SHUNT' && G.rail >= RAIL_MAX - 1) { toast('Rail is already hot.', 'err'); return; }
  if (it.type === 'FUSE' && me.fuse) { toast('FUSE is already armed.', 'err'); return; }
  if (it.type === 'DECOY' && (G.turn === 'P1' ? G.decoyForP1 : G.decoyForP2)) { toast('DECOY is already armed.', 'err'); return; }

  me.items.splice(idx, 1); vibrate(18);
  clearScanHolo();
  // MIMIC boss: copies every item the player uses while its tray has room.
  if (G.boss === 'MIMIC' && G.turn === 'P1' && G.p2.items.length < 6) {
    G.p2.items.push({ type: it.type, locked: false });
    pushLog(`MIMIC copied your ${ITEM_LBL[it.type]}.`, 'bad');
  }
  const who = G.is2P ? get1v1Seats().meTag : (G.turn === 'P1' ? 'YOU' : G.oppDef.name);
  if (it.type === 'SCANNER' || it.type === 'SPLICE') unlockLore(3);

  if (it.type === 'SCANNER') {
    G.scannedThisTurn = true;
    if (G.turn === 'P1' && countsHabits()) { stats.habits.scanUsed = (stats.habits.scanUsed || 0) + 1; saveStats(); }
    const real = G.chamber[0];
    const decoyHit = G.turn === 'P1' ? G.decoyForP2 : G.decoyForP1;
    const shown = decoyHit ? (real === 'LIVE' ? 'BLANK' : 'LIVE') : real;
    if (decoyHit) { if (G.turn === 'P1') { G.decoyForP2 = false; G.p1Baited = true; } else { G.decoyForP1 = false; G.p2Baited = true; } }
    Audio.sfx('item_scan');
    $('holoCard').className = 'holo-card ' + (shown === 'LIVE' ? 'live' : 'blank');
    $('holoCard').innerHTML = shellSVG(shown, 28) + `<span>${shown}</span>`;
    $('holoTxt').textContent = `NEXT: ${shown}`;
    $('scanHolo').classList.add('open');
    scanHoloLeft = 1.6;
    G.lastAction = `${who} USED SCAN`; toast(t('SCAN: Next shell is {0}', shown), 'good');
    if (G.turn === 'P1' && hasMod('HUNTER') && !decoyHit && real === 'LIVE' && !G.huntUsed && !G.overclock && !G.forcedOverclock) {
      G.huntUsed = true; G.overclock = true;
      toast('HUNTER: LIVE marked — it deals 2 DMG.', 'good');
      modFired('HUNTER', 'LIVE marked for 2x.');
    }
    pushLog(`${who}: SCAN`);
  } else if (it.type === 'EJECT') {
    const wasInv = G.invertedTop;
    const s = G.chamber.shift(); if (s === 'LIVE') G.ejected++;
    settleRivalRead(s);
    syncIntelOnReveal(s, wasInv);
    G.invertedTop = false;
    G.p1Baited = false; G.p2Baited = false;
    addCasing(s === 'LIVE', wasInv); G.lastAction = `${who} USED EJECT → ${s}`; toast(t('EJECT: {0}', s), 'good');
    pushLog(`${who}: EJECT → ${s}`, s === 'LIVE' ? 'bad' : '');
    if (s === 'LIVE' && G.turn === 'P1' && hasMod('RECYCLER') && G.p1.items.length < 6) {
      const got = rollItem(G.p1);
      G.p1.items.push({ type: got, locked: false });
      modFired('RECYCLER', `salvaged a ${ITEM_LBL[got]}.`);
    }
    if (!G.chamber.length) {
      phase = 'RESOLVING';
      render();
      schedule(pace(0.45), () => passTurnAndReload(G.turn, false));
      return;
    }
  } else if (it.type === 'SPLICE') {
    if (G.turn === 'P1' && countsHabits()) { stats.habits.flipUsed = (stats.habits.flipUsed || 0) + 1; saveStats(); }
    [G.chamber[0], G.chamber[1]] = [G.chamber[1], G.chamber[0]];
    if (G.rivalRead && !G.rivalRead.mirror) { G.rivalRead = null; pushLog('SPLICE: the rival\'s call no longer points at the top shell.'); }
    G.p1Baited = false; G.p2Baited = false;
    G.lastAction = `${who} USED SPLICE`; Audio.sfx('item_flip'); toast('SPLICE: Next two shells swapped.', 'good');
    pushLog(`${who}: SPLICE`);
    if (G.turn === 'P1' && hasMod('SPLICE_EYE')) {
      const top = G.chamber[0];
      G.scannedThisTurn = true;
      $('holoCard').className = 'holo-card ' + (top === 'LIVE' ? 'live' : 'blank');
      $('holoCard').innerHTML = shellSVG(top, 28) + `<span>${top}</span>`;
      $('holoTxt').textContent = `NEXT: ${top}`;
      $('scanHolo').classList.add('open');
      scanHoloLeft = 1.6;
      toast(t('SPLICE EYE: next shell is {0}', top), 'good');
      modFired('SPLICE_EYE', `top shell is ${top}.`);
    }
  } else if (it.type === 'SURGE') {
    const cost = surgeCost(G.turn);
    G.rail -= cost; G.overclock = true;
    G.lastAction = `${who} USED SURGE (2x)`; Audio.sfx('item_saw'); toast(t('SURGE: -{0} RAIL, next LIVE = 2 DMG.', cost), 'good');
    pushLog(`${who}: SURGE (-${cost} RAIL, 2x)`, 'bad');
  } else if (it.type === 'GROUND') {
    const drained = G.rail;
    G.rail = 0;
    G.lastAction = `${who} USED GROUND`; Audio.sfx('sweep'); toast('GROUND: Rail drained to 0.', 'good');
    pushLog(`${who}: GROUND (RAIL → 0)`);
    if (G.turn === 'P1' && hasMod('GROUND_ROD') && drained >= 2 && me.hp < me.maxHp) {
      me.hp += 1;
      modFired('GROUND_ROD', `drained ${drained} charge into +1 HP.`);
    }
  } else if (it.type === 'SHUNT') {
    G.rail = Math.min(RAIL_MAX - 1, G.rail + SHUNT_GAIN);
    G.lastAction = `${who} USED SHUNT`; Audio.sfx('item_steal'); toast(t('SHUNT: Rail pushed to {0}/{1}.', G.rail, RAIL_MAX), 'good');
    pushLog(`${who}: SHUNT (RAIL ${G.rail}/${RAIL_MAX})`, 'bad');
  } else if (it.type === 'FUSE') {
    me.fuse = true;
    G.lastAction = `${who} ARMED FUSE`; Audio.sfx('item_cuff'); toast('FUSE armed: your next jolt is absorbed.', 'good');
    pushLog(`${who}: FUSE armed`, 'good');
  } else if (it.type === 'PATCH') {
    me.hp = Math.min(cap, me.hp + 1); G.lastAction = `${who} USED CELL (+1)`; Audio.sfx('item_smoke'); toast('CELL: +1 charge restored.', 'good');
    pushLog(`${who}: CELL (+1 HP)`, 'good');
  } else if (it.type === 'DECOY') {
    if (G.turn === 'P1' && countsHabits()) { stats.habits.decoyUsed = (stats.habits.decoyUsed || 0) + 1; saveStats(); }
    if (G.turn === 'P1') G.decoyForP1 = true; else G.decoyForP2 = true;
    if (G.is2P) {
      toast('YOUR DECOY armed (hidden from opponent).', 'good');
    } else {
      Audio.sfx('item_decoy');
      G.lastAction = `${who} ARMED DECOY`;
      toast('DECOY armed (traps enemy SCAN).', 'good');
      pushLog(`${who}: DECOY armed`, 'good');
    }
  }
  // Cap turn-clock item grace to +2.0s total per turn (prevents stalling past the CLUB clock)
  if (turnMax > 0 && G.turnGraceUsed < 2) { G.turnGraceUsed++; turnTimer = Math.min(turnMax, turnTimer + 1.0); }
  render();
}

function show1v1Curtain() {
  if (!G || !G.is2P) return;
  phase = 'CURTAIN'; clearInspectTimer(); clearScanHolo(); clearBanner(); resetToast(); updateTimerUI();
  const displaySeat = get1v1Seats().meName;
  $('curtainTitle').textContent = `PASS TO ${displaySeat}`;
  $('curtainLastAct').textContent = G.lastAction;
  $('btnCurtainReveal').textContent = `${displaySeat} — TAP TO REVEAL`;
  Audio.sfx('shutter');
  openModal('curtainOverlay');
}
function passTurnAndReload(shooter, keptSelfBlank = false) {
  if (!G) return;
  G.pendingCurtainAfterDeal = false;
  if (!keptSelfBlank) {
    const next = shooter === 'P1' ? 'P2' : 'P1';
    const nextSide = next === 'P1' ? G.p1 : G.p2;
    if (G.is2P && nextSide.jammed) {
      nextSide.jammed = false; nextSide.lastJammed = true;
      const skippedSeat = next === 'P1' ? (swapped1v1 ? 'P2' : 'P1') : (swapped1v1 ? 'P1' : 'P2');
      toast(t('{0} JAMMED — KEEP TURN', skippedSeat), 'good'); pushLog(`${skippedSeat} jammed — turn held.`, 'good');
    } else {
      G.turn = next;
      if (G.is2P) G.pendingCurtainAfterDeal = true;
    }
  }
  dealRound();
}

function fire(target, fromAI = false) {
  if (!G || !G.chamber.length) return;
  if (!fromAI && (phase !== 'TURN' || isOverlayBlocking() || !Tutorial.allows(target))) return;
  phase = 'RESOLVING'; cancelHold(null, true); clearInspectTimer(); clearScanHolo(); updateTimerUI();

  const shooter = G.turn;
  const who = G.is2P ? get1v1Seats().meTag : (shooter === 'P1' ? 'YOU' : G.oppDef.name);
  const isSelf = target === 'SELF';
  gun.targetAngle = aimForShot(shooter, isSelf);
  Audio.applyVol(true);
  Audio.sfx('telegraph');

  // Pre-shot rim telegraph for tactile tension
  $('flashFx').classList.add('telegraph');
  const prePause = (G.chamber.length === 1 || G.p1.hp <= 1 || G.p2.hp <= 1) ? 0.62 : 0.28;
  schedule(pace(prePause), () => {
    $('flashFx').classList.remove('telegraph');
    Audio.applyVol(false);
    const shell = G.chamber.shift();
    settleRivalRead(shell);
    const wasInverted = G.invertedTop;
    syncIntelOnReveal(shell, wasInverted);
    G.invertedTop = false;
    const mult = (G.overclock || G.forcedOverclock) ? 2 : 1;
    let dmg = shell === 'LIVE' ? Math.min(MAX_SHOT_DMG, mult) : 0;
    // SURGE stays armed until a LIVE shell is fired, whoever fires it.
    if (shell === 'LIVE') G.overclock = false;
    gun.recoil = 1;
    spawnSmoke(shell === 'LIVE');

    if (shooter === 'P1' && !G.is2P) G.lastP1Shot = isSelf ? 'SELF' : 'OPP';
    if (shooter === 'P1' && countsHabits()) {
      if (isSelf && shell === 'BLANK') { stats.habits.selfBlank++; G.matchHabits.selfBlank++; saveStats(); }
      else if (!isSelf) { stats.habits.oppShot++; G.matchHabits.oppShot++; saveStats(); }
    }

    const wasBaited = (shooter === 'P1' && G.p1Baited) || (shooter === 'P2' && G.p2Baited);
    if (shooter === 'P1') G.p1Baited = false; else G.p2Baited = false;

    let toastMsg = '';
    let toastKind = 'good';

    if (shell === 'LIVE') {
      gun.flash = 1; gun.flashCol = dmg === 2 ? '#ff5470' : '#f5c35e';
      hitStop = dmg >= 2 ? 0.11 : 0.06;
      Audio.sfx(dmg >= 2 ? 'live2x' : 'live'); vibrate([55, 35, 85]);
      if ((G.p1.hp <= 1 || G.p2.hp <= 1) && G.fxRng() < 0.45) Audio.sfx('thunder');
      const victim = isSelf ? (shooter === 'P1' ? G.p1 : G.p2) : (shooter === 'P1' ? G.p2 : G.p1);
      $('flashFx').classList.add(victim === G.p1 && !G.is2P ? 'hurt' : 'hit');
      flashHitLeft = 0.14;
      if (!prefs.reducedMotion) { $('appRoot').classList.remove('shake'); void $('appRoot').offsetWidth; $('appRoot').classList.add('shake'); }
      // WARDEN boss: its plate eats the first LIVE that hits it each round.
      const plated = victim === G.p2 && G.boss === 'WARDEN' && G.bossArmor > 0;
      if (plated) { G.bossArmor = 0; dmg = 0; Audio.sfx('rack'); showBanner('PLATE BLOCKED IT', 950); pushLog('WARDEN: plate absorbed the hit (0 DMG).', 'bad'); }
      victim.hp = Math.max(0, victim.hp - dmg);
      if (!isSelf && shooter === 'P1' && !plated) G.hits++;
      if (victim.hp === 1) logTurningPoint(2, `${tpActor(shooter)} pushed the duel to the 1-HP brink.`);
      updateBark(victim === G.p1 ? 'hit_p1' : 'hit_opp');
      // The rival smirks when its shot lands on you; it flinches when it is the one hit.
      if (!G.is2P && victim === G.p1) drawFace(G.p2.hp <= 1 ? 'panic' : 'smug');
      else drawFace(G.p2.hp <= 1 ? 'panic' : 'hit', G.is2P || victim === G.p2);
      G.lastAction = `${who} SHOT ${isSelf ? 'SELF' : 'OPP'} • LIVE (-${dmg})`;
      toastMsg = plated ? 'LIVE — PLATE BLOCKED IT (0 DMG)' : `LIVE! -${dmg} charge`;
      toastKind = 'err';
      pushLog(G.lastAction, 'bad');
    } else {
      gun.flash = 0.4; gun.flashCol = '#54c6ff'; Audio.sfx('blank'); vibrate(30);
      const jolt = chargeRail(1, 'BLANK', shooter);
      if (jolt === 'jolt') {
        toastMsg = `⚡ BLANK FILLED THE RAIL — ${who} JOLTED -${JOLT_DMG}`;
        toastKind = 'err';
      } else if (jolt === 'fused') {
        toastMsg = 'BLANK FILLED THE RAIL — FUSE BLOWN';
      } else if (isSelf && shooter === 'P1' && !G.is2P && G.mode !== 'TUTORIAL') {
        if (G.p1.hp === 1 && !G.scannedThisTurn && !G.lastStandUsed) {
          G.lastStandUsed = true;
          let bonusTxt = '+30 CR';
          G.runCr += 30;
          if (G.p1.items.length < 6) {
            G.p1.items.push({ type: 'DECOY', locked: false });
            bonusTxt += ' & DECOY';
          } else {
            G.runCr += 15;
            bonusTxt = '+45 CR, tray full';
          }
          logTurningPoint(5, `You fired a blind self-blank at 1 HP: ${bonusTxt}.`);
          toastMsg = `⚡ OVERDRIVE BET! ${bonusTxt}`;
        } else if (!G.scannedThisTurn) {
          G.runCr += 10;
          toastMsg = 'UNSCANNED BLANK — KEEP TURN (+10 CR)';
        } else {
          toastMsg = 'BLANK — KEEP TURN (no free CR)';
        }
      } else {
        toastMsg = isSelf ? 'BLANK — KEEP TURN' : 'BLANK — TURN PASSED';
      }
      if (jolt) toastMsg += isSelf ? ' · KEEP TURN' : ' · TURN PASSED';
      updateBark(shooter === 'P1' ? (isSelf ? 'blank_self_p1' : 'blank_opp_p1') : 'deal_low');
      G.lastAction = `${who} SHOT ${isSelf ? 'SELF' : 'OPP'} • BLANK` + (isSelf ? ' (KEPT)' : '');
      pushLog(G.lastAction, isSelf ? 'good' : '');
    }

    if (wasBaited && shooter === 'P2' && hasMod('TRAP_SPRING') && G.p2.hp > 0) {
      G.p2.hp = Math.max(0, G.p2.hp - 1);
      modFired('TRAP_SPRING', 'the bait bit back (-1).');
    }
    if (wasBaited) {
      if (G.is2P) G.bluffs++;
      Audio.sfx('corrupt'); showBanner('BAITED BY DECOY!', 1100);
      G.lastAction += ' [BAITED!]';
      pushLog(`${who} got BAITED by DECOY!`, 'bad');
    }

    addCasing(shell === 'LIVE', wasInverted);
    if (G.stage === 'FREQ') {
      [G.p1, G.p2].forEach(s => s.items.forEach(x => { if (!x.locked) x.type = rollItem(s); }));
      toastMsg += ' · FREQ scrambled!';
      pushLog('FREQ: Trays scrambled.');
    }
    toast(toastMsg, toastKind);
    render();

    schedule(pace(G.is2P ? 0.72 : 0.52), () => {
      if (G.p2.hp <= 0) {
        if (G.mode === 'SOLO' && G.sectorIndex < SOLO_SECTORS.length - 1) {
          if (G.sectorIndex === 2) unlockLore(4);
          if (G.sectorIndex === 5) unlockLore(5);
          const next = SOLO_SECTORS[G.sectorIndex + 1];
          G.runCr += 35; showBanner(`${next.label} · +1 HP`, 1100);
          pushLog(`SECTOR ${G.sectorIndex + 1} CLEARED · +35 CR`, 'good');
          const carry = { p1Hp: Math.min(next.hp, G.p1.hp + 1), p1Items: G.p1.items, rounds: G.rounds, hits: G.hits, ejected: G.ejected, bluffs: G.bluffs, runCr: G.runCr, turningPoint: G.turningPoint, tpPriority: G.tpPriority };
          schedule(pace(0.9), () => startMatch(soloCfg(next), false, carry));
          return;
        }
        if (G.mode === 'IRONMAN' && G.sectorIndex < IRON_STAGES.length - 1) {
          const cur = IRON_STAGES[G.sectorIndex];
          const next = IRON_STAGES[G.sectorIndex + 1];
          const mercy = cur.mercyNext || 0;
          const nextHp = Math.min(next.hp, G.p1.hp + mercy);
          G.runCr += 40; showBanner(mercy ? `${next.label} · MERCY +${mercy}` : `${next.label} AHEAD`, 1200);
          const carry = { p1Hp: nextHp, p1Items: G.p1.items, rounds: G.rounds, hits: G.hits, ejected: G.ejected, bluffs: G.bluffs, runCr: G.runCr, turningPoint: G.turningPoint, tpPriority: G.tpPriority };
          schedule(pace(0.95), () => startMatch({ mode: 'IRONMAN', stage: next.stage, oppId: next.oppId, hp: next.hp, sectorIndex: next.idx, sectorTag: next.label, twist: next.twist }, false, carry));
          return;
        }
        endMatch(true); return;
      }
      if (G.p1.hp <= 0) { endMatch(false); return; }
      if (!G.chamber.length) { passTurnAndReload(shooter, shell === 'BLANK' && isSelf); return; }

      if (!(shell === 'BLANK' && isSelf)) {
        const next = shooter === 'P1' ? 'P2' : 'P1';
        const nextSide = next === 'P1' ? G.p1 : G.p2;
        if (G.is2P && nextSide.jammed) {
          nextSide.jammed = false; nextSide.lastJammed = true;
          const skippedSeat = next === 'P1' ? (swapped1v1 ? 'P2' : 'P1') : (swapped1v1 ? 'P1' : 'P2');
          toast(t('{0} JAMMED — KEEP TURN', skippedSeat), 'good'); pushLog(`${skippedSeat} jammed — turn held.`, 'good');
        } else {
          G.turn = next;
          if (G.is2P) { show1v1Curtain(); return; }
        }
      }
      beginTurn(shell === 'BLANK' && isSelf);
    });
  });
}

// The receipt line for G.turningPoint (see logTurningPoint in match.js), in the current language.
// `withRival` adds who the duel was against, because a Campaign receipt can show a moment from an earlier duel.
function turningPointText(tp, withRival = false) {
  const s = String(tp == null ? TP_DEFAULT : tp);
  const m = /^tp1\|(\d+)\|(\d+)\|([^|]*)\|(.+)$/.exec(s);
  if (m) {
    const where = withRival && m[3] ? t('Round {0}, turn {1} vs {2}', m[1], m[2], m[3]) : t('Round {0}, turn {1}', m[1], m[2]);
    return `${where}: ${t(m[4])}`;
  }
  // Saved before this format: 'R2 T1: P1 filled the ARC RAIL...'
  const old = /^R(\d+) T(\d+): (.+)$/.exec(s);
  if (old) return `${t('Round {0}, turn {1}', old[1], old[2])}: ${t(old[3].replace(/^P1\b/, 'You'))}`;
  return t(s);
}

// Win/loss record against the rival (or boss) for the RIVALS dossier.
function recordResult(p1Win) {
  if (!G || G.is2P) return;
  const id = G.boss || G.oppDef.id;
  const r = stats.record[id] || (stats.record[id] = { w: 0, l: 0 });
  if (p1Win) r.w++; else r.l++;
}
// What the rival says when the duel ends.
function rivalLastWord(p1Win) {
  const c = charOf();
  const line = c ? pickLine(p1Win ? c.lines.lose : c.lines.win, G.fxRng) : null;
  return line ? `${G.oppDef.name}: “${line}”` : '';
}

function endMatch(p1Win) {
  if (!G.is2P && G.mode !== 'TUTORIAL') Analytics.once('first-duel', p1Win ? 'first-duel-win' : 'first-duel-lose');
  // Campaign: beating a duel or elite returns to the map; only the boss ends the run.
  if (G.mode === 'CAMPAIGN' && p1Win && !Campaign.isBossFight()) { Campaign.duelWon(); return; }
  if (Tutorial.active()) { Tutorial.finished(p1Win); return; }
  phase = 'GAMEOVER'; clearInspectTimer(); clearScanHolo(); updateTimerUI();
  const lh = $('lowHpFx'); if (lh) lh.classList.remove('on', 'still');
  drawFace(p1Win ? 'dead' : 'win'); Audio.sfx(p1Win ? 'win' : 'lose');
  $('recTurnPoint').textContent = `TURNING POINT: ${turningPointText(G.turningPoint, G.mode === 'CAMPAIGN')}`;
  const lastWord = G.is2P ? '' : rivalLastWord(p1Win);
  $('recQuote').textContent = lastWord;
  $('recQuote').classList.toggle('hidden', !lastWord);
  if (G.is2P) {
    const winnerSeat = p1Win ? (swapped1v1 ? 'P2' : 'P1') : (swapped1v1 ? 'P1' : 'P2');
    if (winnerSeat === 'P1') series.p1++; else series.p2++;
    $('recStamp').textContent = winnerSeat === 'P1' ? 'PLAYER 1 WINS' : 'PLAYER 2 WINS';
    $('recStamp').className = 'stamp' + (winnerSeat === 'P1' ? '' : ' lost'); $('recStamp').dataset.won = winnerSeat === 'P1' ? '1' : '';
    $('recRank').textContent = '1v1';
    $('recMeta').textContent = `STAGE: ${STAGES[G.stage].label} · TOTAL P1 ${series.p1} – ${series.p2} P2${swapped1v1 ? ' (SWAPPED)' : ''}`;
    $('recRows').innerHTML = `<div class="rec-row"><span>Total Score</span><b>P1 ${series.p1} – ${series.p2} P2</b></div><div class="rec-row"><span>Rounds Played</span><b>${G.rounds}</b></div><div class="rec-row"><span>Decoy Baits</span><b>${G.bluffs}</b></div>`;
    $('btnShareRec').classList.add('hidden'); $('btnCopyRec').classList.add('hidden'); $('btnSwapSides').classList.remove('hidden'); $('btnRecAgain').textContent = 'REMATCH 1v1';
  } else {
    stats.mem[G.oppDef.id] = p1Win ? 'win' : 'loss';
    recordResult(p1Win);
    const dailyAlreadyClaimed = G.mode === 'DAILY' && G.caseCode && stats.lastDailyPaid === G.caseCode;
    const campaign = G.mode === 'CAMPAIGN';
    const bonus = p1Win && !dailyAlreadyClaimed ? (G.mode === 'IRONMAN' ? 160 : (campaign ? CAMPAIGN_WIN_BONUS : (G.mode === 'SOLO' ? 130 : 65))) : 0;
    const soloPerks = G.mode === 'SOLO' || campaign;
    const floorReached = campaign ? G.sectorIndex + 1 : 0;
    if (campaign) delete stats.run;
    const winCr = Math.floor((G.runCr + bonus) * (soloPerks && hasPerk('HAZARD') ? 1.25 : 1));
    const lossCr = soloPerks && hasPerk('INSURANCE') ? G.runCr : Math.floor(G.runCr * 0.5);
    const earned = dailyAlreadyClaimed ? 0 : (p1Win ? winCr : lossCr);
    if (p1Win) {
      stats.wins++; stats.bank += earned; unlockLore(2);
      if (G.mode === 'DAILY' && G.caseCode && !dailyAlreadyClaimed) stats.lastDailyPaid = G.caseCode;
      if (G.mode === 'IRONMAN') { stats.iron++; unlockLore(7); }
      if (G.mode === 'SOLO' || campaign) { unlockLore(4); unlockLore(5); }
    } else {
      stats.bank += earned;
    }
    if (G.mode === 'DAILY') unlockLore(8);
    saveStats();
    const score = p1Win ? (G.p1.hp * 2 + G.bluffs * 2) : 0;
    const rank = !p1Win ? 'C' : (score >= 8 ? 'S' : (score >= 6 ? 'A' : 'B'));
    $('recStamp').textContent = p1Win ? 'CASE CLOSED // VICTORY' : 'TERMINATED // SIGNAL LOST';
    $('recStamp').className = 'stamp' + (p1Win ? '' : ' lost'); $('recStamp').dataset.won = p1Win ? '1' : '';
    $('recRank').textContent = rank;
    $('recMeta').textContent = `${G.caseCode || G.mode} · STAGE: ${STAGES[G.stage].label} · ${G.oppDef.name}`;
    const crLbl = dailyAlreadyClaimed ? '0 CR (DAILY CLAIMED)' : `${earned} CR`;
    $('recRows').innerHTML = `<div class="rec-row"><span>Rounds Survived</span><b>${G.rounds}</b></div><div class="rec-row"><span>Live Hits Landed</span><b>${G.hits}</b></div><div class="rec-row"><span>Live Shells Ejected</span><b>${G.ejected}</b></div><div class="rec-row"><span>Bluffs Caught</span><b>${G.bluffs}</b></div><div class="rec-row"><span>Credits Earned</span><b>${crLbl}</b></div>` +
      (campaign ? `<div class="rec-row"><span>Floor Reached</span><b>${floorReached}/${CAMPAIGN_FLOORS}</b></div>` : '');
    $('btnShareRec').classList.toggle('hidden', !(p1Win || G.mode === 'DAILY')); $('btnCopyRec').classList.remove('hidden'); $('btnSwapSides').classList.add('hidden'); $('btnRecAgain').textContent = campaign ? 'NEW CAMPAIGN' : 'PLAY AGAIN';
  }
  openModal('receiptModal');
}
