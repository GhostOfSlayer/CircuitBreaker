// CircuitBreaker: Match state, dealing, the HOT RAIL, turns and rival barks.
// Classic script: shares top-level names with the other js/ files (see js/README.md).
'use strict';

/* STATE & CENTRALIZED GUARDS */
let phase = 'HOME', G = null, tasks = [], runEpoch = 0;
let p2Stage = 'MIRAGE', p2Clock = 0, freeStage = 'MIRAGE', freeOpp = 'VEX_CAUTIOUS';
let runRootConfig = null, lastConfig = null, series = { p1: 0, p2: 0 }, swapped1v1 = false;
let turnTimer = 0, turnMax = 0, hold = null, inspectTimer = null;
let toastLeft = 0, scanHoloLeft = 0, bannerLeft = 0, flashHitLeft = 0, copyBtnTimer = null, hitStop = 0;
const modalOpeners = new WeakMap(); // overlay -> what had focus when it opened
let stuckTimer = 0, loopErrCount = 0, cleanFrames = 0;

function getFocusable(root) {
  return Array.from(root.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'))
    .filter((el) => el.offsetParent !== null);
}
// The sheet on top. All sheets share one z-index, so the last open one in the page covers the rest.
const topOverlay = () => Array.from(document.querySelectorAll('.overlay.open')).pop() || null;
function clearFlashFx() {
  flashHitLeft = 0;
  const fx = $('flashFx');
  if (fx) fx.classList.remove('telegraph', 'hit', 'hurt');
}
function openModal(id) {
  cancelHold(); clearInspectTimer(); clearFlashFx();
  const el = $(id);
  if (!el.classList.contains('open')) modalOpeners.set(el, document.activeElement);
  el.classList.add('open');
  const f = getFocusable(el);
  if (f.length) setTimeout(() => { try { f[0].focus(); } catch {} }, 0);
}
function closeModal(id) {
  const el = $(id);
  if (!el || !el.classList.contains('open')) return;
  el.classList.remove('open');
  const opener = modalOpeners.get(el);
  modalOpeners.delete(el);
  const nextOpen = topOverlay();
  const canReturn = opener && opener !== document.body && opener.isConnected && !opener.disabled &&
    opener.offsetParent !== null && (!nextOpen || nextOpen.contains(opener));
  if (canReturn) {
    try { opener.focus(); } catch {}
  } else if (nextOpen) {
    const f = getFocusable(nextOpen);
    if (f.length) setTimeout(() => { try { f[0].focus(); } catch {} }, 0);
  }
}
const matchLog = [];

const schedule = (sec, fn) => tasks.push({ left: sec, ep: runEpoch, fn });
const pace = (s) => s / (prefs.fast ? 1.5 : 1);
const isOverlayBlocking = () => !!document.querySelector('.overlay.open');

function clearInspectTimer() {
  if (inspectTimer) { clearTimeout(inspectTimer); inspectTimer = null; }
}
function clearBanner() {
  bannerLeft = 0;
  $('centerBanner').classList.add('hidden');
}
function clearScanHolo() {
  scanHoloLeft = 0;
  $('scanHolo').classList.remove('open');
}
function resetToast() {
  toastLeft = 0;
  const el = $('toastBar');
  if (el) { el.textContent = DEFAULT_TOAST; el.className = 'toast'; }
}
function updateTimerUI() {
  const show = !!(G && turnMax > 0 && phase === 'TURN');
  $('timerBar').classList.toggle('hidden', !show);
  $('timerChip').classList.toggle('hidden', !show);
  if (!show) return;
  const pct = Math.max(0, Math.min(1, turnTimer / turnMax));
  const fill = $('timerFill');
  fill.style.transform = `scaleX(${pct})`;
  fill.classList.toggle('urgent', pct <= 0.25);
  const chip = $('timerChip');
  chip.textContent = `${turnTimer.toFixed(1)}s`;
  chip.classList.toggle('urgent', pct <= 0.25);
}
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function pushLog(text, kind = '') {
  matchLog.unshift({ text: String(text), kind });
  if (matchLog.length > 24) matchLog.pop();
  const logHtml = matchLog.map(l => `<div class="log-line${l.kind ? ' ' + l.kind : ''}">${escapeHtml(l.text)}</div>`).join('');
  $('railLog').innerHTML = logHtml || '<div class="log-line">Terminal standing by.</div>';
  if ($('logModal').classList.contains('open')) $('logModalBody').innerHTML = logHtml;
}
function resetMatchState() {
  runEpoch++; tasks.length = 0; cancelHold(null, true); clearInspectTimer();
  document.querySelectorAll('.overlay.open').forEach(o => o.classList.remove('open'));
  $('cardOverlay').classList.remove('open');
  clearScanHolo(); clearBanner(); resetToast(); clearFlashFx();
  const lh = $('lowHpFx'); if (lh) lh.classList.remove('on', 'still');
  Audio.applyVol(false);
  casings.length = 0; ejectArcs.length = 0; particles.length = 0; hitStop = 0; turnTimer = 0; turnMax = 0;
  gun.angle = AIM_REST; gun.targetAngle = AIM_REST; gun.recoil = 0; gun.flash = 0;
  G = null;
  updateTimerUI(); Tutorial.sync();
}

function dailyInfo() {
  const now = new Date();
  const ymd = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-${String(now.getUTCDate()).padStart(2, '0')}`;
  const mmdd = ymd.slice(5, 7) + ymd.slice(8, 10);
  const seed = hashSeed(ymd);
  const rng = makeRng(seed);
  const pool = ['ROBOT', 'FREQ', 'CLUB', 'MIRAGE'];
  const oppPool = ['VEX_CAUTIOUS', 'VEX_GAMBLER', 'VEX_CALC', 'MIRA', 'KNOX', 'ECHO'];
  const stage = pool[Math.floor(rng() * pool.length)];
  const oppId = oppPool[Math.floor(rng() * oppPool.length)];
  return { code: `CASE #${mmdd} · UTC // ${STAGES[stage].label}`, stage, oppId, seed };
}

function syncIntelOnReveal(shell, wasInverted = false) {
  if (!G || !G.aiIntel) return;
  const rem = G.chamber.length;
  const base = (wasInverted && G.aiPreFlip) ? G.aiPreFlip : G.aiIntel;
  const effectiveShell = wasInverted ? (shell === 'LIVE' ? 'BLANK' : 'LIVE') : shell;
  let minL = base.minLive;
  let maxL = base.maxLive;
  if (effectiveShell === 'LIVE') {
    minL = Math.max(0, minL - 1);
    maxL = Math.max(minL, maxL - 1);
  } else {
    maxL = Math.min(rem, maxL);
    minL = Math.min(maxL, minL);
  }
  G.aiIntel = {
    minLive: Math.max(0, Math.min(rem, minL)),
    maxLive: Math.max(Math.max(0, Math.min(rem, minL)), Math.min(rem, maxL))
  };
  G.aiPreFlip = null;
}

function getAiOdds() {
  const rem = G ? G.chamber.length : 0;
  if (!G || rem === 0) return { rem: 0, estL: 0, estB: 0, sureLive: false, sureBlank: false };
  const { minLive, maxLive } = G.aiIntel;
  const estL = (minLive + maxLive) / 2;
  return {
    rem,
    estL,
    estB: rem - estL,
    sureLive: minLive === rem,
    sureBlank: maxLive === 0
  };
}

function toast(msg, kind = '') {
  const el = $('toastBar'); el.textContent = msg; el.className = 'toast' + (kind ? ' ' + kind : '');
  toastLeft = 2.4;
}
function showBanner(msg, ms = 950) {
  const b = $('centerBanner'); b.textContent = msg; b.classList.remove('hidden');
  bannerLeft = ms / 1000;
}
function refreshHome() {
  $('stCr').textContent = stats.bank; $('stWin').textContent = stats.wins;
  $('stIron').textContent = stats.iron; $('stBluff').textContent = stats.bluffs;
  $('loreCnt').textContent = `${stats.lore.length}/8`; $('dailyLabel').textContent = dailyInfo().code;
  refreshCampaignCard();
}
function showScreen(id) {
  $('homeScreen').classList.toggle('active', id === 'homeScreen');
  $('mapScreen').classList.toggle('active', id === 'mapScreen');
  $('gameScreen').classList.toggle('active', id === 'gameScreen');
  resizeAll();
}
function goHome() {
  if (Tutorial.active()) Tutorial.markDone(); // leaving it counts as skipping it
  resetMatchState(); swapped1v1 = false; phase = 'HOME';
  $('railMode').textContent = 'MODE: MENU · Select a contract to begin.';
  showScreen('homeScreen'); refreshHome(); Audio.play('HOME');
}

function startMatch(cfg, keepSeries = false, carry = null) {
  requestPersistOnce();
  resetMatchState();
  if (!carry) {
    runRootConfig = Object.assign({}, cfg);
    matchLog.length = 0;
    if (cfg.is2P && !keepSeries) { series = { p1: 0, p2: 0 }; swapped1v1 = false; }
  }
  lastConfig = Object.assign({}, cfg);
  preloadArt(matchArtIds(cfg)); // this rival's three moods now, the next sector's in the background
  const boss = (!cfg.is2P && cfg.boss && BOSSES[cfg.boss]) || null;
  const baseOpp = OPPONENTS[boss ? boss.oppId : cfg.oppId] || OPPONENTS.VEX_CAUTIOUS;
  // A boss keeps its rival's AI, voice and portrait (same id) under its own name.
  const opp = boss ? Object.assign({}, baseOpp, { name: boss.name, tag: `BOSS · ${boss.rule}` }) : baseOpp;
  const maxHp = cfg.hp || (cfg.is2P ? 4 : opp.hp);
  // Campaign runs keep their own max HP; every other mode shares one value.
  const p1Max = cfg.p1MaxHp || maxHp;
  const p1Hp = carry ? Math.min(p1Max, carry.p1Hp) : p1Max;
  const carriedItems = carry ? carry.p1Items.slice(0, 6).map(x => ({ type: x.type, locked: false }))
    : (cfg.startItems || []).slice(0, 6).map(type => ({ type, locked: false }));
  const forced = cfg.twist === 'FORCED_OVERCLOCK';
  let convertedSaws = 0;
  if (forced) {
    carriedItems.forEach(x => { if (x.type === 'SURGE') { x.type = 'SCANNER'; convertedSaws++; } });
  }
  const mem = stats.mem[opp.id];
  // mem is the rival's last result against the player: 'win' = the player won.
  const bark = boss ? boss.intro : cfg.is2P ? 'Local 1v1 party duel.' : (charIntro(opp.id, mem) || 'Bench armed. Steady iron.');

  G = {
    mode: cfg.mode, is2P: !!cfg.is2P, stage: cfg.stage, oppDef: opp,
    twist: cfg.twist || null, forcedOverclock: forced,
    itemPool: Array.isArray(cfg.itemPool) && cfg.itemPool.length ? cfg.itemPool.slice() : null,
    sectorIndex: cfg.sectorIndex || 0, sectorTag: cfg.sectorTag || null,
    houseClock: cfg.houseClock || 0, caseCode: cfg.caseCode || null,
    // Strictly isolated PRNG streams for Daily Contract determinism
    chamberRng: cfg.seed ? makeRng((cfg.seed + (cfg.sectorIndex || 0) * 997) >>> 0) : Math.random,
    itemRng: cfg.seed ? makeRng(((cfg.seed ^ 0x9e3779b9) + (cfg.sectorIndex || 0) * 1013) >>> 0) : Math.random,
    aiRng: cfg.seed ? makeRng(((cfg.seed ^ 0x85ebca6b) + (cfg.sectorIndex || 0) * 1021) >>> 0) : Math.random,
    lockRng: cfg.seed ? makeRng(((cfg.seed ^ 0x7f4a7c15) + (cfg.sectorIndex || 0) * 1031) >>> 0) : Math.random,
    fxRng: Math.random,
    matchHabits: { selfBlank: 0, oppShot: 0 },
    turnGraceUsed: 0,
    pendingCurtainAfterDeal: false,
    campaignNode: cfg.campaignNode || null,
    script: cfg.script || null, tutorialNext: cfg.tutorialNext || null, railExplained: false,
    boss: boss ? boss.id : null, bossArmor: 0, lastP1Shot: null, rivalRead: null, readThisLoad: false,
    mods: !cfg.is2P && Array.isArray(cfg.mods) ? cfg.mods.filter((m) => MODS[m]) : [], huntUsed: false,
    p1: { hp: p1Hp, maxHp: p1Max, items: carriedItems, fuse: false, jammed: false, lastJammed: false },
    p2: { hp: maxHp, maxHp, items: [], fuse: false, jammed: false, lastJammed: false },
    rail: 0,
    chamber: [], aiIntel: { minLive: 0, maxLive: 0 }, aiPreFlip: null, overclock: false, invertedTop: false,
    decoyForP1: false, decoyForP2: false, p1Baited: false, p2Baited: false,
    scannedThisTurn: false, lastStandUsed: false,
    turn: 'P1', rounds: carry ? carry.rounds : 0, turns: 0,
    hits: carry ? carry.hits : 0, ejected: carry ? carry.ejected : 0,
    bluffs: carry ? carry.bluffs : 0, runCr: carry ? carry.runCr : 0,
    turningPoint: carry ? carry.turningPoint : TP_DEFAULT,
    tpPriority: carry ? carry.tpPriority : 0,
    lastAction: 'ROUND START • CHAMBERS LOADED', bark
  };

  pushLog(`${cfg.caseCode || cfg.sectorTag || cfg.mode} · ${STAGES[cfg.stage].label} vs ${cfg.is2P ? 'P2' : opp.name}`, 'good');
  if (convertedSaws > 0) {
    pushLog(`Forced 2x SURGE active: ${convertedSaws} SURGE → SCAN`, 'good');
    toast(t('Forced 2x SURGE: {0} SURGE converted to SCAN.', convertedSaws), 'good');
  }
  if (Array.isArray(cfg.newItems) && cfg.newItems.length) {
    const names = cfg.newItems.map(k => ITEM_LBL[k]).join(', ');
    pushLog(`NEW ITEMS: ${names}`, 'good');
    cfg.newItems.forEach(k => pushLog(ITEM_DESC[k]));
    // Shown on the player's first turn (dealRound() clears toasts before the manifest).
    G.introMsg = `NEW: ${names} · hold an item to inspect`;
  }
  if (G.mods.length) pushLog(`MODS: ${G.mods.map((m) => MODS[m].name).join(', ')}`, 'good');
  if (boss) {
    pushLog(`BOSS: ${boss.name} — ${boss.desc}`, 'bad');
    G.introMsg = `BOSS RULE · ${boss.short}`;
  }
  // A campaign duel cannot be restarted (that would undo a loss); exit keeps the run.
  $('btnRestart').classList.toggle('hidden', cfg.mode === 'CAMPAIGN');
  Tutorial.sync(); // before the canvas is measured: the hint box takes room from the arena
  showScreen('gameScreen'); Audio.play(G.stage); drawFace('idle'); dealRound();
}

// Campaign mods belong to the player (P1) only.
const hasMod = (id) => Boolean(G && !G.is2P && G.mods && G.mods.includes(id));
const surgeCost = (side) => (side === 'P1' && hasMod('CAPACITOR') ? 1 : SURGE_COST);
function modFired(id, text) {
  pushLog(`MOD ${MODS[id].name}: ${text}`, 'good');
}

// Boss rules that trigger on every reload (dealRound).
function applyBossReload() {
  if (!G || !G.boss) return;
  if (G.boss === 'WARDEN') {
    if (!G.bossArmor) pushLog('WARDEN: plate restored.', 'bad');
    G.bossArmor = 1;
  } else if (G.boss === 'OVERSEER') {
    if (G.rail !== BOSS_HOT_HOUSE_RAIL) pushLog(`HOT HOUSE: rail set to ${BOSS_HOT_HOUSE_RAIL}/${RAIL_MAX}.`, 'bad');
    G.rail = BOSS_HOT_HOUSE_RAIL;
  }
}

// The turning point is stored as plain data, not finished text, so it reads right in either
// language and in a Campaign receipt that is shown after several duels:
//   'tp1|<round>|<turn>|<rival or boss name>|<English sentence>'
// (turningPointText() in actions.js turns it into words). Older saves hold a finished English line.
const TP_DEFAULT = 'Steady exchange — no climax logged.';
function logTurningPoint(priority, sentence) {
  if (!G || priority < G.tpPriority) return;
  G.tpPriority = priority;
  const who = G.boss && BOSSES[G.boss] ? BOSSES[G.boss].name : (G.oppDef ? G.oppDef.name : '');
  G.turningPoint = `tp1|${G.rounds}|${G.turns}|${who}|${sentence}`;
}
// Who a sentence is about: "You" for the player in a solo or Campaign duel, otherwise the seat or rival name.
const tpActor = (key) => (G && !G.is2P && key === 'P1') ? 'You' : sideName(key);

const railHotFor = (side) => G && G.rail >= RAIL_MAX - 1 && !side.fuse;
function sideName(key) {
  if (!G) return key;
  if (G.is2P) return key === G.turn ? get1v1Seats().meTag : 'RIVAL';
  return key === 'P1' ? 'YOU' : G.oppDef.name;
}

// Adds `delta` to the shared rail. If a charge fills it, the side that caused
// it (`by`, 'P1' or 'P2') is jolted for JOLT_DMG (a FUSE absorbs it) and the
// rail resets. Returns 'jolt', 'fused' or null.
function chargeRail(delta, reason = '', by = null) {
  if (!G) return null;
  const prev = G.rail;
  G.rail = Math.max(0, Math.min(RAIL_MAX, G.rail + delta));
  if (G.rail === RAIL_MAX - 1 && prev < RAIL_MAX - 1) {
    pushLog(`ARC RAIL HOT (${G.rail}/${RAIL_MAX}) — the next BLANK jolts its shooter.`, 'bad');
  }
  if (G.rail < RAIL_MAX) return null;
  G.rail = 0;
  if (!by) return null;
  const victim = by === 'P1' ? G.p1 : G.p2;
  const name = sideName(by);
  if (victim.fuse) {
    victim.fuse = false;
    Audio.sfx('corrupt');
    showBanner('FUSE BLOWN — JOLT ABSORBED', 1050);
    pushLog(`${name}: rail full${reason ? ' (' + reason + ')' : ''} — FUSE absorbed the jolt.`, 'good');
    logTurningPoint(3, by === 'P1' && !G.is2P ? 'Your FUSE ate a full rail.' : `${name}'s FUSE ate a full rail.`);
    if (by === 'P1' && hasMod('HEAVY_FUSE') && G.p2.hp > 0) {
      G.p2.hp = Math.max(0, G.p2.hp - 1);
      modFired('HEAVY_FUSE', 'the blown fuse arced into the rival (-1).');
    }
    return 'fused';
  }
  const extra = by === 'P2' && hasMod('FEEDBACK') ? 1 : 0;
  victim.hp = Math.max(0, victim.hp - JOLT_DMG - extra);
  if (extra) modFired('FEEDBACK', 'jolt amplified (+1).');
  Audio.sfx('overload'); vibrate([80, 35, 110]);
  hitStop = Math.max(hitStop, 0.15);
  showBanner(`⚡ JOLT! ${name} -${JOLT_DMG}`, 1050);
  $('flashFx').classList.add(victim === G.p1 && !G.is2P ? 'hurt' : 'hit');
  flashHitLeft = 0.14;
  if (!G.is2P && victim === G.p2) drawFace(G.p2.hp <= 1 ? 'panic' : 'hit', true);
  else if (!G.is2P && victim === G.p1 && G.p2.hp > 1) drawFace('smug');
  pushLog(`⚡ ${name} filled the rail${reason ? ' (' + reason + ')' : ''} — JOLT -${JOLT_DMG}`, 'bad');
  logTurningPoint(victim.hp <= 0 ? 6 : 5, `${tpActor(by)} filled the ARC RAIL and took the jolt.`);
  return 'jolt';
}

function rollItem(side) {
  const rng = (G && G.itemRng) || Math.random;
  let pool = ITEMS.slice();
  const cap = G && G.is2P ? side.maxHp : Math.max(1, side.maxHp - 1);
  if (side.hp >= cap) pool = pool.filter(x => x !== 'PATCH');
  if (G && G.forcedOverclock) pool = pool.filter(x => x !== 'SURGE');
  if (G && G.itemPool) { const allowed = pool.filter(x => G.itemPool.includes(x)); if (allowed.length) pool = allowed; }
  let totalW = 0;
  for (const k of pool) totalW += (ITEM_WEIGHTS[k] || 1);
  let r = rng() * totalW;
  for (const k of pool) {
    r -= (ITEM_WEIGHTS[k] || 1);
    if (r <= 0) return k;
  }
  return pool[pool.length - 1];
}

function dealRound() {
  if (!G) return;
  clearInspectTimer();
  clearScanHolo();
  clearBanner();
  resetToast();
  phase = 'DEALING'; sweepCasings(); G.rounds++; G.turns = 0; G.lastStandUsed = false;
  G.invertedTop = false; G.aiPreFlip = null;
  G.p1Baited = false; G.p2Baited = false;
  G.rivalRead = null; G.readThisLoad = false;
  gun.targetAngle = AIM_REST;

  const cRng = G.chamberRng;
  // The tutorial fixes the shells and trays of its first load.
  const scripted = Boolean(G.script && G.rounds === 1);
  let arr;
  if (scripted) arr = G.script.chamber.slice();
  else {
    const count = 3 + Math.floor(cRng() * 4);
    arr = ['LIVE', 'BLANK'];
    while (arr.length < count) arr.push(cRng() < 0.5 ? 'LIVE' : 'BLANK');
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(cRng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  }
  G.chamber = arr; G.overclock = false; G.huntUsed = false;
  applyBossReload();

  for (let i = 0; i < 2 && !scripted; i++) {
    if (G.p1.items.length < 6) G.p1.items.push({ type: rollItem(G.p1), locked: false });
    if (G.p2.items.length < 6) G.p2.items.push({ type: rollItem(G.p2), locked: false });
  }

  const blind = G.twist === 'BLIND_MANIFEST';
  const hide = new Set();
  if (blind) {
    for (let k = 0; k < arr.length; k++) hide.add(k);
  } else if (G.stage === 'MIRAGE') {
    hide.add(Math.floor(cRng() * arr.length));
  }

  // Track only publicly visible manifest info (deal rule always guarantees >=1 LIVE and >=1 BLANK)
  let visibleLive = 0;
  for (let k = 0; k < arr.length; k++) {
    if (!hide.has(k) && arr[k] === 'LIVE') visibleLive++;
  }
  const minFromRule = arr.length >= 2 ? 1 : 0;
  const maxFromRule = arr.length >= 2 ? arr.length - 1 : arr.length;
  G.aiIntel = {
    minLive: Math.max(minFromRule, visibleLive),
    maxLive: Math.min(maxFromRule, visibleLive + hide.size)
  };

  render();

  $('cardTitle').textContent = blind
    ? `BLIND MANIFEST — ${arr.length} SHELLS LOADED`
    : (G.is2P ? 'SHARED MANIFEST · SHUFFLED' : `ROUND ${G.rounds} MANIFEST · SHUFFLED`);
  $('btnSkipCards').textContent = G.is2P ? 'BOTH READY — TAP TO LOAD' : 'TAP TO LOAD';
  const row = $('cardRow'); row.innerHTML = '';
  const back = cardBackSVG(G.stage);

  // The cards tell how many of each shell went in, never the firing order: they are laid out
  // in an order of their own (sorted in the tutorial). fxRng, so seeded chambers stay the same.
  const layout = arr.map((_, idx) => idx);
  if (scripted) layout.sort((a, b) => (arr[a] < arr[b] ? 1 : arr[a] > arr[b] ? -1 : 0));
  else for (let i = layout.length - 1; i > 0; i--) { const j = Math.floor(G.fxRng() * (i + 1)); [layout[i], layout[j]] = [layout[j], layout[i]]; }
  const cards = layout.map((idx) => {
    const s = arr[idx];
    const d = document.createElement('div'), isH = hide.has(idx);
    d.className = 'shell-card ' + (isH ? 'mirage' : (s === 'LIVE' ? 'live' : 'blank'));
    d.innerHTML = `<div class="front" style="display:flex;flex-direction:column;align-items:center;gap:2px;">${isH ? '<span style="font-size:calc(18px * var(--ts, 1))">?</span><span>BLIND</span>' : shellSVG(s, 18) + `<span>${s}</span>`}</div><div class="back">${back}</div>`;
    row.appendChild(d); return d;
  });
  $('cardOverlay').classList.add('open'); Audio.sfx('card');
  pushLog(`R${G.rounds}: ${arr.length} shells loaded${blind ? ' (BLIND)' : ''}.`);
  if (!scripted) schedule(pace(2.4), () => finishDeal(cards)); // scripted: the player loads it, in their own time
}

function finishDeal(cards) {
  if (phase !== 'DEALING') return;
  phase = 'DEAL_CLOSING';
  runEpoch++; tasks.length = 0;
  const list = cards || Array.from($('cardRow').children);
  list.forEach(c => c.classList.add('facedown')); Audio.sfx('flip');
  schedule(pace(0.28), () => { list.forEach(c => c.classList.add('absorb')); Audio.sfx('reload'); });
  schedule(pace(0.54), () => {
    $('cardOverlay').classList.remove('open');
    if (G && G.is2P && G.pendingCurtainAfterDeal) {
      G.pendingCurtainAfterDeal = false;
      show1v1Curtain();
      return;
    }
    beginTurn(false);
  });
}

function rerollChamber(count) {
  const cRng = (G && G.chamberRng) || Math.random;
  if (count <= 1) return [cRng() < 0.5 ? 'LIVE' : 'BLANK'];
  const arr = ['LIVE', 'BLANK'];
  while (arr.length < count) arr.push(cRng() < 0.5 ? 'LIVE' : 'BLANK');
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(cRng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function updateBark(ev) {
  if (!G || G.is2P) return;
  const c = charOf();
  const fallback = {
    hit_opp: G.p2.hp <= 1 ? ['One click left.', "Circuit's frying."] : ['Live wire. Noted.', 'Still on the bench.'],
    hit_p1: ['Bold mistake.', "Should've checked.", 'House keeps score.'],
    blank_self_p1: ['Cold nerves.', 'One more heartbeat.'],
    blank_opp_p1: ['Wasted lead.', 'Clicking on air.'],
    baited: ['Dirty static!', 'Signal scrambled.'],
    deal_low: ['Down to the wire.', 'Running on fumes.']
  };
  const pool = (c && c.lines[ev]) || fallback[ev];
  if (pool) G.bark = pool[Math.floor(G.fxRng() * pool.length)];
}

// The rival's line right before it pulls the trigger. Flavor only, always true.
function showRivalAim(target) {
  if (!G || G.is2P) return null;
  const line = rivalAimLine(target, G.fxRng);
  if (!line) return null;
  G.bark = line;
  render();
  return line;
}

// The tell: as the player's turn starts, the rival may call the next shell (or, for
// mirrors, say how it reads the player). At most once per load, while 2+ shells are
// left. It stays up (bark + chip) until that shell leaves the top, so the player has
// their whole turn to use it. See CHARACTERS for each rival's honesty and readChance.
function maybeRivalRead() {
  if (!G || G.is2P || G.turn !== 'P1' || G.readThisLoad || G.chamber.length < 2) return null;
  if (G.rounds <= 1 && G.turns <= 1) return null; // let the rival's opening line stand
  const c = charOf();
  if (!c || !(c.readChance > 0)) return null;
  const scripted = G.script && G.rounds === 1 && G.chamber.length === G.script.readAt;
  if (!scripted && G.fxRng() >= c.readChance) return null;
  const t = rivalRead(G.chamber[0], aiReadsYouAsSelfShooter(), G.fxRng);
  if (!t || !t.line) return null;
  G.readThisLoad = true;
  G.rivalRead = t;
  G.bark = t.line;
  pushLog(`${G.oppDef.name}: “${t.line}”`);
  return t;
}

// The top shell left the gun (fired or ejected): drop the read and, for shell calls,
// log whether it was true, so the player learns who lies.
function settleRivalRead(shell) {
  if (!G) return;
  const r = G.rivalRead;
  G.rivalRead = null;
  if (!r || r.mirror) return;
  const ok = r.said === shell;
  pushLog(`${G.oppDef.name} called ${r.said}: ${ok ? 'TRUE' : 'A LIE'}.`, ok ? '' : 'bad');
}

function applyRobotLock(activeSide, inactiveSide, reroll = true) {
  inactiveSide.items.forEach(x => x.locked = false);
  if (!reroll) return;
  activeSide.items.forEach(x => x.locked = false);
  if (G.stage === 'ROBOT' && activeSide.items.length > 0) {
    activeSide.items[Math.floor(G.lockRng() * activeSide.items.length)].locked = true;
  }
}

function beginTurn(keptTurn = false) {
  if (!G) return;
  clearInspectTimer();
  G.turns++; G.scannedThisTurn = false; G.turnGraceUsed = 0;
  const me = G.turn === 'P1' ? G.p1 : G.p2;
  let effectiveKept = keptTurn;
  if (me.jammed) {
    me.jammed = false; me.lastJammed = true;
    const whoName = G.is2P ? get1v1Seats().meTag : (G.turn === 'P1' ? 'P1' : G.oppDef.name);
    toast(t('{0} JAMMED — SKIPPED', whoName), 'good');
    pushLog(`${whoName} skipped turn (JAM).`, 'good');
    G.turn = G.turn === 'P1' ? 'P2' : 'P1';
    effectiveKept = false;
  } else {
    me.lastJammed = false;
  }
  const act = G.turn === 'P1' ? G.p1 : G.p2;
  const inact = G.turn === 'P1' ? G.p2 : G.p1;
  applyRobotLock(act, inact, !effectiveKept);
  gun.targetAngle = AIM_REST;
  turnMax = G.stage === 'CLUB' ? CLUB_CLOCK : (G.is2P ? G.houseClock : 0);
  turnTimer = turnMax;

  if (G.turn === 'P2' && !G.is2P) {
    phase = 'RESOLVING'; drawFace('think'); Audio.blip(G.oppDef.blip, G.oppDef.wave); render();
    schedule(pace(0.75), aiTurn);
  } else {
    phase = 'TURN';
    if (G.turn === 'P1') maybeRivalRead();
    drawFace(G.p2.hp <= 1 ? 'panic' : 'idle'); render();
    if (G.introMsg && G.turn === 'P1') { toast(G.introMsg, 'good'); G.introMsg = null; }
  }
}
