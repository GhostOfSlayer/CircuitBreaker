// CircuitBreaker: SVG art: items, shells, card backs, rival portraits and faces.
// Classic script: shares top-level names with the other js/ files (see js/README.md).
'use strict';

function itemSVG(id) {
  const a = 'viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  if (id === 'SCANNER') return `<svg ${a} stroke="#54c6ff"><circle cx="10.5" cy="10.5" r="5.5" fill="rgba(84,198,255,0.18)"/><path d="M15 15l5 5"/></svg>`;
  if (id === 'EJECT') return `<svg ${a} stroke="#cf4fb5"><rect x="7" y="4" width="10" height="16" rx="2" fill="rgba(207,79,181,0.18)"/><path d="M7 9h10M10 4h4"/></svg>`;
  if (id === 'SPLICE') return `<svg ${a} stroke="#b5e8ff"><path d="M4 7h10l-3-3M20 17H10l3 3"/><path d="M14 7l6 0M4 17h6" stroke="#f5c35e"/></svg>`;
  if (id === 'SURGE') return `<svg ${a} stroke="#f5c35e"><path d="M13 2 5 14h6l-1 8 8-12h-6l1-8z" fill="rgba(245,195,94,0.22)"/></svg>`;
  if (id === 'GROUND') return `<svg ${a} stroke="#42e695"><path d="M12 3v9"/><path d="M5 12h14M8 16h8M10.5 20h3"/></svg>`;
  if (id === 'SHUNT') return `<svg ${a} stroke="#ff5470"><path d="M3 12h11"/><path d="M10 7l5 5-5 5"/><path d="M18 5v14" stroke="#f5c35e"/></svg>`;
  if (id === 'FUSE') return `<svg ${a} stroke="#a8b8ff"><rect x="4" y="8" width="16" height="8" rx="3" fill="rgba(168,184,255,0.18)"/><path d="M4 12H2M22 12h-2M8 12c1.5-2 2.5 2 4 0s2.5 2 4 0"/></svg>`;
  if (id === 'PATCH') return `<svg ${a} stroke="#42e695"><rect x="3" y="11" width="15" height="4" rx="1" fill="rgba(66,230,149,0.22)"/><path d="M18 11v4" stroke="#ff5470"/><path d="M19 8c1-2 0-3-1-4"/></svg>`;
  return `<svg ${a} stroke="#d4b3ff"><path d="M12 3c-4 0-7 3-7 7v8l2.5-2 2.5 2 2-2 2 2 2.5-2 2.5 2v-8c0-4-3-7-7-7z"/><circle cx="9.5" cy="10" r="1" fill="#d4b3ff"/><circle cx="14.5" cy="10" r="1" fill="#d4b3ff"/></svg>`;
}
function shellSVG(type, sz) {
  if (type === 'LIVE') return `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 20h8M9 20v-7c0-3 1.5-6 3-8 1.5 2 3 5 3 8v7" fill="rgba(255,84,112,0.48)"/><circle cx="12" cy="12" r="2.2" fill="#fff" stroke="none"/></svg>`;
  return `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z"/><path d="M12 8v6M9.5 11h5" stroke-opacity="0.75"/></svg>`;
}
function cardBackSVG(stage) {
  if (stage === 'ROBOT') return `<svg width="100%" height="100%" viewBox="0 0 48 68"><rect width="48" height="68" fill="#181224"/><path d="M0 17H48M0 34H48M0 51H48M12 0V68M24 0V68M36 0V68" stroke="rgba(84,198,255,0.22)"/><rect x="15" y="25" width="18" height="18" fill="none" stroke="#54c6ff"/></svg>`;
  if (stage === 'FREQ') return `<svg width="100%" height="100%" viewBox="0 0 48 68"><rect width="48" height="68" fill="#1e1326"/><path d="M0 34 Q8 14 16 34 T32 34 T48 34" fill="none" stroke="#f5c35e" stroke-width="1.5"/></svg>`;
  if (stage === 'CLUB') return `<svg width="100%" height="100%" viewBox="0 0 48 68"><rect width="48" height="68" fill="#231222"/><polygon points="24,8 40,34 24,60 8,34" fill="rgba(255,84,112,0.16)" stroke="#f5c35e"/></svg>`;
  if (stage === 'MIRAGE') return `<svg width="100%" height="100%" viewBox="0 0 48 68"><rect width="48" height="68" fill="#191224"/><path d="M-4 22L52 6M-4 40L52 24M-4 58L52 42" stroke="rgba(84,198,255,0.34)" stroke-width="2"/></svg>`;
  return `<svg width="100%" height="100%" viewBox="0 0 48 68"><rect width="48" height="68" fill="#1b1322"/><path d="M-8 16L16 -8M-8 36L36 -8M-8 56L56 -8M8 72L56 24" stroke="rgba(245,195,94,0.24)" stroke-width="3"/></svg>`;
}

let dealerMood = 'idle';
function get1v1Seats() {
  const isP2Act = !!(G && G.is2P && G.turn === 'P2');
  const meIsP1 = swapped1v1 ? isP2Act : !isP2Act;
  return {
    isP2Act,
    meIsP1,
    meName: meIsP1 ? 'PLAYER 1' : 'PLAYER 2',
    themName: meIsP1 ? 'PLAYER 2' : 'PLAYER 1',
    meTag: meIsP1 ? 'P1' : 'P2',
    themTag: meIsP1 ? 'P2' : 'P1',
    meAccent: meIsP1 ? '#cf4fb5' : '#54c6ff',
    themAccent: meIsP1 ? '#54c6ff' : '#cf4fb5',
    meGlow: meIsP1 ? 'rgba(207,79,181,0.30)' : 'rgba(84,198,255,0.30)',
    themGlow: meIsP1 ? 'rgba(84,198,255,0.30)' : 'rgba(207,79,181,0.30)'
  };
}

function buildPortraitSVG(opp, mood = 'idle', seats = null, size = 46) {
  const accent = seats ? seats.themAccent : (opp.accent || '#54c6ff');
  const eye = (mood === 'corrupt' || mood === 'win') ? '#f5c35e'
    : (mood === 'panic' || mood === 'hit') ? '#ff5470' : accent;

  let head = `<path d="M12 18c0-6 26-6 26 0l-1 14c0 8-24 8-24 0z" fill="#c7d0e6" stroke="#181224" stroke-width="1.5"/>`;
  let brow = `<path d="M8 14c2-8 32-10 34 0l2 9c-4-4-7-7-10-4-4-3-8-3-12 0-4-3-8 0-12 4z" fill="#181224"/>`;
  let eyes = `<ellipse cx="18" cy="20" rx="4" ry="${mood === 'smug' || mood === 'win' ? 2 : 3.2}" fill="${eye}"/><ellipse cx="32" cy="20" rx="4" ry="${mood === 'smug' || mood === 'win' ? 2 : 3.2}" fill="${eye}"/>`;
  let smile = mood === 'hit' || mood === 'panic'
    ? '<rect x="16" y="30" width="18" height="5" rx="1" fill="#ff5470"/>'
    : mood === 'dead'
      ? '<path d="M16 33h18" stroke="#7d6e91" stroke-width="2.5"/>'
      : mood === 'win'
        ? '<path d="M15 29q10 10 20 0" stroke="#f5c35e" stroke-width="2.5" fill="none"/>'
        : '<path d="M15 30q10 7 20 0" stroke="#e9eefc" stroke-width="2.2" fill="none"/>';

  if (!seats) {
    if (opp.id === 'KNOX') {
      head = `<rect x="11" y="13" width="28" height="24" rx="4" fill="#4b3f4e" stroke="#181224" stroke-width="2"/><rect x="13" y="18" width="24" height="7" rx="1" fill="#14101c"/>`;
      eyes = `<rect x="15" y="20" width="20" height="3" fill="${eye}"/>`;
      brow = `<path d="M9 12h32v5H9z" fill="#2c2030" stroke="${accent}" stroke-width="1"/>`;
      if (mood !== 'dead') smile = `<path d="M18 31h14M18 34h14" stroke="${mood === 'hit' || mood === 'panic' ? '#ff5470' : '#96a2be'}" stroke-width="1.6"/>`;
    } else if (opp.id === 'MIRA') {
      head = `<path d="M12 17c0-6 26-6 26 0l-2 15c-2 8-20 8-22 0z" fill="#dfd5eb" stroke="#181224" stroke-width="1.5"/>`;
      eyes = `<polygon points="14,19 22,18 21,22 15,21" fill="${eye}"/><polygon points="36,19 28,18 29,22 35,21" fill="${eye}"/>`;
      brow = `<path d="M9 16L13 7l6 6h12l6-6 4 9z" fill="#221230"/>`;
    } else if (opp.id === 'ECHO') {
      head = `<path d="M13 15h24v19l-12 5-12-5z" fill="#18272a" stroke="${accent}" stroke-width="1.5"/>`;
      eyes = `<path d="M14 21h9M27 19h9M17 24h5M28 23h5" stroke="${eye}" stroke-width="2.2"/>`;
      brow = `<path d="M11 11h28v4H11z" fill="#0d171a"/>`;
    } else if (opp.id === 'VEX_CALC') {
      eyes = `<circle cx="18" cy="20" r="3.5" fill="none" stroke="${eye}" stroke-width="1.5"/><path d="M18 15v10M13 20h10" stroke="${eye}" stroke-width="1"/><rect x="28" y="18" width="8" height="4" fill="${eye}"/>`;
      brow = `<path d="M9 15l3-6h26l3 6v6l-4-4-12 2-12-2-4 4z" fill="#181224"/><rect x="37" y="13" width="3" height="12" fill="${accent}"/>`;
    } else if (opp.id === 'VEX_GAMBLER') {
      eyes = `<circle cx="18" cy="20" r="4.5" fill="${eye}"/><rect x="28" y="19" width="8" height="2.4" fill="${eye}"/>`;
      brow = `<path d="M7 15l5-7 7 3 8-4 8 3 6 7-7-3-7 3-7-4-8 4z" fill="#181224"/>`;
      if (mood === 'idle' || mood === 'smug') smile = `<path d="M15 32q12 4 19-4" stroke="#e9eefc" stroke-width="2.2" fill="none"/>`;
    }
  }
  if (mood === 'dead') {
    eyes = `<path d="M13 17l6 6m0-6l-6 6M31 17l6 6m0-6l-6 6" stroke="#7d6e91" stroke-width="2.5"/>`;
  }
  const showSockets = seats || (opp.id !== 'KNOX' && opp.id !== 'ECHO');
  return `<svg width="${size}" height="${size}" viewBox="0 0 50 50">
    ${brow}${head}
    ${showSockets ? '<ellipse cx="18" cy="20" rx="5.5" ry="4.5" fill="#141020"/><ellipse cx="32" cy="20" rx="5.5" ry="4.5" fill="#141020"/>' : ''}
    ${eyes}${smile}
    <path d="M7 42l8-6 10 8 10-8 8 6v8H7z" fill="#231833" stroke="${accent}" stroke-width="1.3"/>
  </svg>`;
}

function drawFace(mood, struck = false) {
  if (mood !== dealerMood || struck) rivalFx.moodAt = performance.now() / 1000;
  if (struck) { rivalFx.hitAt = performance.now() / 1000; rivalFx.hitDir = -rivalFx.hitDir; }
  rivalFx.mood = mood;
  dealerMood = mood;
  const opp = G && G.oppDef ? G.oppDef : OPPONENTS.VEX_CAUTIOUS;
  const seats = G && G.is2P ? get1v1Seats() : null;
  const accent = seats ? seats.themAccent : (opp.accent || '#54c6ff');
  const box = $('crtBox');
  box.innerHTML = artFaceHTML(seats ? null : artKey(currentArtId(opp), mood, true), buildPortraitSVG(opp, mood, seats, 46));
  box.classList.toggle('corrupt', mood === 'corrupt');
  box.classList.toggle('desperate', mood === 'panic' && !prefs.reducedMotion);
  if (mood === 'hit' && !prefs.reducedMotion) {
    box.classList.remove('hit-recoil');
    void box.offsetWidth;
    box.classList.add('hit-recoil');
  }
  const card = $('dealerCard');
  if (card) {
    card.style.setProperty('--opp-accent', accent);
    card.style.boxShadow = seats ? `0 0 14px ${seats.themGlow}` : '0 0 14px rgba(207,79,181,0.28)';
  }
}

/* PAINTED ART (assets/art/*.webp). Every image loads once, in the background. Until it has
   loaded, or if it is missing, callers keep the SVG / canvas drawings above as a fallback. */
const ART_V = APP_VERSION;
const ART_RIVAL_IDS = ['VEX_CAUTIOUS', 'VEX_GAMBLER', 'VEX_CALC', 'MIRA', 'KNOX', 'ECHO'];
const ART_EXPRESSIONS = ['calm', 'smirk', 'hurt'];
const artCache = {};
function artSrc(key) { return `./assets/art/${key}.webp?v=${ART_V}`; }
// The loaded <img> for key ('KNOX-calm', 'faces/MIRA-hurt', 'WARDEN', 'arena', ...) or null.
function artImg(key) {
  if (!key || typeof Image === 'undefined') return null;
  let e = artCache[key];
  if (!e) {
    const img = new Image();
    e = artCache[key] = { img, ok: false, failed: false };
    img.decoding = 'async';
    img.onload = () => { e.ok = img.naturalWidth > 0; };
    img.onerror = () => { e.failed = true; };
    img.src = artSrc(key);
  }
  return e.ok ? e.img : null;
}
// Duel mood -> painted expression: calm normally, smirk on the rival's good moments, hurt when hit.
function artExpr(mood) {
  if (mood === 'hit' || mood === 'panic' || mood === 'dead' || mood === 'corrupt') return 'hurt';
  if (mood === 'smug' || mood === 'win') return 'smirk';
  return 'calm';
}
// Art key for a rival or boss id (bosses have one painting for every mood). face: the head crop.
function artKey(id, mood = 'idle', face = false) {
  const pre = face ? 'faces/' : '';
  if (BOSSES[id]) return pre + id;
  if (!ART_RIVAL_IDS.includes(id)) return null;
  return `${pre}${id}-${artExpr(mood)}`;
}
// Who sits across the table right now (a boss in a boss duel), or null in 1v1 (no painted rival).
function currentArtId(opp) {
  if (G && G.is2P) return null;
  if (G && G.boss && BOSSES[G.boss]) return G.boss;
  return opp ? opp.id : null;
}
// A painted face over its SVG fallback. The SVG shows until the image loads and stays if it fails.
function artFaceHTML(key, svg, extraClass = '') {
  if (!key) return svg;
  const ready = artImg(key) ? ' art-on' : ''; // already loaded: no SVG flash on a mood change
  return `<span class="art-wrap${ready}${extraClass ? ' ' + extraClass : ''}">${svg}<img class="art-img" src="${artSrc(key)}" alt="" draggable="false"></span>`;
}
function portraitHTML(id, mood = 'idle', size = 46) {
  const boss = BOSSES[id];
  const opp = OPPONENTS[boss ? boss.oppId : id];
  return artFaceHTML(artKey(id, mood, true), buildPortraitSVG(opp, mood, null, size));
}
if (typeof document !== 'undefined') {
  // load/error do not bubble, but a capturing listener on document still sees them.
  document.addEventListener('load', (e) => {
    const t = e.target;
    if (t && t.classList && t.classList.contains('art-img') && t.parentNode) t.parentNode.classList.add('art-on');
  }, true);
  document.addEventListener('error', (e) => {
    const t = e.target;
    if (t && t.classList && t.classList.contains('art-img') && t.parentNode) t.parentNode.classList.add('art-off');
  }, true);
}
// Warm the cache for the duel scene and the given rivals/bosses, so their paintings are
// ready when they sit down. Callers pass only who is up now or next, never every rival:
// each rival is three ~80 KB paintings, too much to fetch up front on a phone.
function preloadArt(ids = []) {
  ['arena', 'shotgun', 'rail'].forEach(artImg);
  ids.forEach((id) => {
    if (!id) return;
    if (BOSSES[id]) artImg(id);
    else if (ART_RIVAL_IDS.includes(id)) ART_EXPRESSIONS.forEach((x) => artImg(`${id}-${x}`));
  });
}
// Who sits down in this match, and in the next one of the same run when that is fixed
// (Solo sectors, Ironman stages). Campaign maps preload their own next choices.
function matchArtIds(cfg) {
  if (!cfg || cfg.is2P) return [];
  const ids = [cfg.boss && BOSSES[cfg.boss] ? cfg.boss : cfg.oppId];
  const i = cfg.sectorIndex || 0;
  if (cfg.mode === 'SOLO' && SOLO_SECTORS[i + 1]) ids.push(SOLO_SECTORS[i + 1].oppId);
  if (cfg.mode === 'IRONMAN' && IRON_STAGES[i + 1]) ids.push(IRON_STAGES[i + 1].oppId);
  return [...new Set(ids)];
}
