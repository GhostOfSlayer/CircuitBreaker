// CircuitBreaker: Game loop and start-up. Loaded last.
// Classic script: shares top-level names with the other js/ files (see js/README.md).
'use strict';

let last = performance.now();
function loop(now) {
  try {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now;
    if (phase === 'HOME' || phase === 'MAP') {
      stuckTimer = 0;
      if (!isOverlayBlocking()) {
        if (toastLeft > 0) { toastLeft -= dt; if (toastLeft <= 0) resetToast(); }
        if (phase === 'HOME') drawHome(dt);
      }
    } else if (!isOverlayBlocking()) {
      if (toastLeft > 0) { toastLeft -= dt; if (toastLeft <= 0) resetToast(); }
      if (bannerLeft > 0) { bannerLeft -= dt; if (bannerLeft <= 0) clearBanner(); }
      if (scanHoloLeft > 0) { scanHoloLeft -= dt; if (scanHoloLeft <= 0) clearScanHolo(); }
      if (flashHitLeft > 0) { flashHitLeft -= dt; if (flashHitLeft <= 0) clearFlashFx(); }
      if (hitStop > 0) hitStop = Math.max(0, hitStop - dt);
      else {
        const ready = [];
        const pending = [];
        for (const t of tasks) {
          if (t.ep !== runEpoch) continue;
          t.left -= dt;
          if (t.left <= 0) ready.push(t);
          else pending.push(t);
        }
        tasks = pending;
        for (const t of ready) {
          if (t.ep === runEpoch) t.fn();
        }
        if ((phase === 'RESOLVING' || phase === 'DEAL_CLOSING') && tasks.length === 0 && !document.hidden) {
          stuckTimer += dt;
          if (stuckTimer >= 2.5) {
            recoverTurnState('Signal recovered — turn restored.');
          }
        } else {
          stuckTimer = 0;
        }
        if (G && turnMax > 0 && phase === 'TURN') {
          turnTimer = Math.max(0, turnTimer - dt);
          updateTimerUI();
          const pct = turnTimer / turnMax;
          if (pct > 0 && pct <= 0.30) Audio.tick(pct);
          if (turnTimer <= 0) { toast('TIME UP — AUTO SHOOT SELF', 'err'); fire('SELF', false); }
        }
        if (hold) {
          hold.t += dt;
          const p = Math.min(1, hold.t / 0.4);
          hold.fill.style.transform = `scaleX(${p})`;
          if (hold.t >= 0.4) { const tgt = hold.target; cancelHold(null, true); fire(tgt, false); }
        }
      }
      drawArena(dt);
    } else {
      stuckTimer = 0;
    }
    cleanFrames++;
    if (cleanFrames >= 60) { loopErrCount = 0; cleanFrames = 0; }
  } catch (err) {
    cleanFrames = 0; loopErrCount++;
    console.error('[CIRCUIT BREAKER loop error]', err);
    if (loopErrCount <= 3 && phase !== 'HOME' && phase !== 'MAP' && G && !isOverlayBlocking()) {
      try { recoverTurnState('Recovered from loop error.'); } catch {}
    }
  } finally {
    requestAnimationFrame(loop);
  }
}

document.querySelectorAll('.opp-ava').forEach(el => {
  const o = OPPONENTS[el.dataset.ava];
  if (o) {
    el.innerHTML = portraitHTML(o.id, 'idle', 32);
    el.style.borderColor = o.accent || 'var(--border-hi)';
  }
});
Feedback.bind();
Backup.bind();
Install.bind();
Lang.bind(); Lang.init();
refreshHome(); syncPrefs(); resizeAll(); requestAnimationFrame(loop);
setTimeout(() => preloadArt([SOLO_SECTORS[0].oppId]), 400); // after first paint: the table and the first Solo rival only

try {
  const modeParam = new URLSearchParams(location.search).get('mode');
  if (modeParam) {
    history.replaceState(null, '', location.pathname);
    const mp = modeParam.toLowerCase();
    if (mp === 'solo') $('btnSolo').click();
    else if (mp === 'campaign') $('btnCampaign').click();
    else if (mp === 'daily') $('btnDaily').click();
    else if (mp === 'ironman') $('btnIron').click();
    else if (mp === '1v1') $('btnStart1v1').click();
  }
} catch {}
