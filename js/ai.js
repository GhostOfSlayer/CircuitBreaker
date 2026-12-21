// CircuitBreaker: Rival AI: aiTurn() targeting and item use for every personality.
// Classic script: shares top-level names with the other js/ files (see js/README.md).
'use strict';

// How the rival reads the player: true when you lean on shooting yourself with blanks.
// ECHO / MIMIC play off this, and say it out loud as their tell (rivalRead).
function aiReadsYouAsSelfShooter() {
  if (!G || !G.matchHabits) return false;
  const globalBias = stats.habits.selfBlank - stats.habits.oppShot;
  const matchBias = G.matchHabits.selfBlank - G.matchHabits.oppShot;
  return (matchBias * 0.7 + globalBias * 0.3) > 0.6;
}

function aiTurn() {
  if (!G || G.is2P || G.turn !== 'P2') return;
  const findIdx = (t) => G.p2.items.findIndex((x) => !x.locked && x.type === t);
  const cap = Math.max(1, G.p2.maxHp - 1);
  const id = G.oppDef.id;
  const name = G.oppDef.name;
  const steps = [];
  let known = null;

  const playerPrefersSelf = aiReadsYouAsSelfShooter();

  // 1. Heal (CAUTIOUS & KNOX heal eagerly; GAMBLER only at <=2 HP)
  const pIdx = findIdx('PATCH');
  if (pIdx !== -1 && G.p2.hp < cap && (id !== 'VEX_GAMBLER' || G.p2.hp <= 2)) {
    steps.push(() => {
      const i = findIdx('PATCH'); if (i === -1 || G.p2.hp >= cap) return;
      G.p2.items.splice(i, 1); G.p2.hp++;
      Audio.sfx('item_smoke');
      toast(t('{0} used CELL (+1)', name)); pushLog(`${name}: CELL (+1 HP)`);
    });
  }

  // 2. FUSE: arm a shield against the rail once it is warming up (KNOX and CAUTIOUS arm early)
  if (findIdx('FUSE') !== -1 && !G.p2.fuse && (G.rail >= 2 || id === 'KNOX' || id === 'VEX_CAUTIOUS')) {
    steps.push(() => {
      const i = findIdx('FUSE'); if (i === -1 || G.p2.fuse) return;
      G.p2.items.splice(i, 1); G.p2.fuse = true;
      Audio.sfx('item_cuff');
      toast(t('{0} armed a FUSE.', name)); pushLog(`${name}: FUSE armed`);
    });
  }

  // 3. Decoy (only when P1 owns a SCANNER, except MIRA who loves bluffing)
  const p1HasScan = G.p1.items.some((x) => x.type === 'SCANNER');
  const playerScansOften = (stats.habits.scanUsed || 0) >= 2;
  const decoyChance = id === 'MIRA' ? 0.85 : (id === 'ECHO' && (playerPrefersSelf || playerScansOften) ? 0.92 : (playerScansOften ? 0.78 : 0.65));
  if (findIdx('DECOY') !== -1 && !G.decoyForP2 && (p1HasScan || id === 'MIRA') && G.aiRng() < decoyChance) {
    steps.push(() => {
      const i = findIdx('DECOY'); if (i === -1 || G.decoyForP2) return;
      G.p2.items.splice(i, 1); G.decoyForP2 = true;
      Audio.sfx('item_decoy');
      toast(t('{0} armed a DECOY (lamp flickers).', name), 'good'); pushLog(`${name}: DECOY armed`, 'good');
    });
  }

  // Remaining steps evaluate dynamically against fair public belief interval (never reads hidden G.chamber counts)
  function runDecisionTail() {
    if (!G || G.is2P || G.turn !== 'P2' || !G.chamber.length) {
      if (G && !G.chamber.length) passTurnAndReload('P2', false);
      return;
    }
    const tail = [];
    // GROUND a hot rail before risking a blank (GAMBLER only bothers when hurt)
    const gIdx = findIdx('GROUND');
    if (gIdx !== -1 && railHotFor(G.p2) && (id !== 'VEX_GAMBLER' || G.p2.hp <= 2)) {
      tail.push(() => {
        const i = findIdx('GROUND'); if (i === -1 || !railHotFor(G.p2)) return;
        G.p2.items.splice(i, 1); G.rail = 0;
        Audio.sfx('sweep'); toast(t('{0} used GROUND (rail drained).', name), 'good'); pushLog(`${name}: GROUND (RAIL → 0)`);
      });
    }

    const doScanAndFire = () => {
      if (!G || G.is2P || G.turn !== 'P2' || !G.chamber.length) return;
      const odds = getAiOdds();
      const sIdx = findIdx('SCANNER');
      const deterministic = odds.sureLive || odds.sureBlank;
      if (sIdx !== -1 && !deterministic) {
        G.p2.items.splice(sIdx, 1);
        const real = G.chamber[0];
        if (G.decoyForP1) {
          G.decoyForP1 = false; known = real === 'LIVE' ? 'BLANK' : 'LIVE';
          G.bluffs++; stats.bluffs++; unlockLore(6); saveStats();
          logTurningPoint(4, `R${G.rounds} T${G.turns}: Baited ${name}'s scanner with DECOY.`);
          hitStop = 0.26; drawFace('corrupt'); Audio.sfx('corrupt'); updateBark('baited');
          showBanner('READ: CORRUPT', 1050); pushLog(`${name} scanned a DECOY!`, 'good');
        } else {
          known = real;
          Audio.sfx('item_scan'); toast(t('{0} checked with SCAN.', name)); pushLog(`${name}: used SCAN`);
        }
        render();
        schedule(pace(0.52), doPostScan);
        return;
      }
      if (odds.sureBlank) known = 'BLANK';
      else if (odds.sureLive) known = 'LIVE';
      doPostScan();
    };

    const doPostScan = () => {
      if (!G || G.is2P || G.turn !== 'P2' || !G.chamber.length) return;
      const odds = getAiOdds();
      const eIdx = findIdx('EJECT');
      const wantEject = eIdx !== -1 && odds.rem > 1 && (
        (id === 'VEX_CAUTIOUS' && known === null && odds.estL > odds.estB && G.p2.hp <= 2) ||
        (id === 'ECHO' && !playerPrefersSelf && known === null && Math.abs(odds.estL - odds.estB) < 0.6)
      );
      if (wantEject) {
        G.p2.items.splice(eIdx, 1);
        const wasInv = G.invertedTop;
        const ejected = G.chamber.shift();
        settleRivalRead(ejected);
        syncIntelOnReveal(ejected, wasInv);
        G.invertedTop = false;
        G.p1Baited = false; G.p2Baited = false;
        addCasing(ejected === 'LIVE', wasInv);
        toast(t('{0} used EJECT → {1}', name, ejected), 'good'); pushLog(`${name}: EJECT → ${ejected}`);
        known = null;
        if (!G.chamber.length) { render(); schedule(pace(0.5), () => passTurnAndReload('P2', false)); return; }
        const nextOdds = getAiOdds();
        if (nextOdds.sureBlank) known = 'BLANK';
        else if (nextOdds.sureLive) known = 'LIVE';
        render();
        schedule(pace(0.48), doSpliceAndShoot);
        return;
      }
      doSpliceAndShoot();
    };

    const doSpliceAndShoot = () => {
      if (!G || G.is2P || G.turn !== 'P2' || !G.chamber.length) return;
      const spIdx = findIdx('SPLICE');
      // A known BLANK on a hot rail jolts whoever fires it: splice it away.
      const wantSplice = spIdx !== -1 && G.chamber.length >= 2 && known === 'BLANK' &&
        (railHotFor(G.p2) || (id === 'MIRA' && G.p1.hp <= 2));
      if (wantSplice) {
        G.p2.items.splice(spIdx, 1);
        [G.chamber[0], G.chamber[1]] = [G.chamber[1], G.chamber[0]];
        G.rivalRead = null;
        G.p1Baited = false; G.p2Baited = false;
        const odds = getAiOdds();
        known = odds.sureBlank ? 'BLANK' : (odds.sureLive ? 'LIVE' : null);
        Audio.sfx('item_flip');
        toast(t('{0} used SPLICE!', name), 'good'); pushLog(`${name}: SPLICE (top two shells swapped)`, 'good');
        render();
        schedule(pace(0.46), () => doOffenseAndFire());
        return;
      }
      doOffenseAndFire();
    };

    const doOffenseAndFire = () => {
      if (!G || G.is2P || G.turn !== 'P2' || !G.chamber.length) return;
      const odds = getAiOdds();
      const pBlank = odds.rem > 0 ? odds.estB / odds.rem : 0;
      const pLive = odds.rem > 0 ? odds.estL / odds.rem : 0;
      const hot = railHotFor(G.p2);
      let target = 'OPP';
      if (known === 'BLANK' || odds.sureBlank) {
        target = 'SELF';
      } else if (known === 'LIVE' || odds.sureLive) {
        target = 'OPP';
      } else if (hot) {
        // Any blank jolts us now, so only a LIVE shell can pay off: point it at P1.
        target = 'OPP';
      } else if (G.p2.hp <= 1) {
        const safeBlankMin = id === 'VEX_GAMBLER' ? 0.66 : 0.72;
        target = pBlank >= safeBlankMin ? 'SELF' : 'OPP';
      } else if (G.p1.hp <= 1 && pLive >= 0.34) {
        target = 'OPP';
      } else if (id === 'VEX_GAMBLER') {
        target = (odds.estB >= odds.estL && G.aiRng() < 0.6) ? 'SELF' : 'OPP';
      } else if (id === 'KNOX') {
        target = odds.estB >= odds.estL + 2 ? 'SELF' : 'OPP';
      } else if (id === 'ECHO') {
        target = playerPrefersSelf ? (odds.estB > odds.estL + 1 ? 'SELF' : 'OPP') : (odds.estB > odds.estL ? 'SELF' : 'OPP');
      } else {
        target = odds.estB > odds.estL ? 'SELF' : 'OPP';
      }

      const offSteps = [];
      const worthSurge = G.p1.hp > 1 && (
        known === 'LIVE' ||
        odds.estL > odds.estB ||
        (id === 'VEX_GAMBLER' && odds.estL >= odds.estB) ||
        (id === 'KNOX' && odds.estL >= odds.estB)
      );
      // SURGE also cools a hot rail, so it is worth spending then too.
      const planSurge = target === 'OPP' && findIdx('SURGE') !== -1 && !G.overclock && !G.forcedOverclock &&
        G.rail >= SURGE_COST && (worthSurge || hot);
      if (planSurge) {
        offSteps.push(() => {
          const i = findIdx('SURGE'); if (i === -1 || G.overclock || G.forcedOverclock || G.rail < SURGE_COST) return;
          G.p2.items.splice(i, 1); G.rail -= SURGE_COST; G.overclock = true;
          Audio.sfx('item_saw'); toast(t('{0} used SURGE (2x)!', name), 'err'); pushLog(`${name}: SURGE armed (-${SURGE_COST} RAIL, 2x)`, 'bad');
        });
      }
      // SHUNT right before a sure LIVE at P1: the turn passes and P1 inherits a hot rail.
      const sureHit = target === 'OPP' && (known === 'LIVE' || odds.sureLive);
      if (findIdx('SHUNT') !== -1 && (sureHit || (G.p2.fuse && target === 'OPP'))) {
        offSteps.push(() => {
          const i = findIdx('SHUNT'); if (i === -1 || G.rail >= RAIL_MAX - 1) return;
          G.p2.items.splice(i, 1); G.rail = Math.min(RAIL_MAX - 1, G.rail + SHUNT_GAIN);
          Audio.sfx('item_steal'); toast(t('{0} used SHUNT — rail {1}/{2}!', name, G.rail, RAIL_MAX), 'err'); pushLog(`${name}: SHUNT (RAIL ${G.rail}/${RAIL_MAX})`, 'bad');
        });
      }

      const runOff = (idx) => {
        if (!G || G.is2P || G.turn !== 'P2' || !G.chamber.length) return;
        if (idx >= offSteps.length) {
          showRivalAim(target);
          schedule(pace(0.32), () => fire(target, true));
          return;
        }
        offSteps[idx](); render(); schedule(pace(0.46), () => runOff(idx + 1));
      };
      runOff(0);
    };

    const runTail = (idx) => {
      if (!G || G.is2P || G.turn !== 'P2' || !G.chamber.length) return;
      if (idx >= tail.length) { doScanAndFire(); return; }
      tail[idx](); render(); schedule(pace(0.46), () => runTail(idx + 1));
    };
    runTail(0);
  }

  const runIntro = (idx) => {
    if (!G || G.is2P || G.turn !== 'P2') return;
    if (idx >= steps.length) { runDecisionTail(); return; }
    steps[idx](); render(); schedule(pace(0.46), () => runIntro(idx + 1));
  };
  runIntro(0);
}
