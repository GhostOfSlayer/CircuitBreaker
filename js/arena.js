// CircuitBreaker: Canvas rendering: home screen, the table, the gun, effects and the animated rival.
// Classic script: shares top-level names with the other js/ files (see js/README.md).
'use strict';

/* CANVASES */
const homeCv = $('homeCanvas'), hCtx = homeCv.getContext('2d');
const arenaCv = $('arenaCanvas'), aCtx = arenaCv.getContext('2d');
let aW = 360, aH = 380, dpr = 1;
const homeRain = Array.from({ length: 42 }, () => ({ x: Math.random() * 1.2, y: Math.random(), l: 0.06 + Math.random() * 0.07, v: 0.5 + Math.random() * 0.4 }));
const arenaRain = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), l: 0.06 + Math.random() * 0.07, v: 0.5 + Math.random() * 0.4 }));
const casings = [];
const ejectArcs = [];
const particles = [];
const gun = { angle: AIM_REST, targetAngle: AIM_REST, recoil: 0, flash: 0, flashCol: '#f5c35e' };

// Large (desktop) arenas draw the rival and gun up to 1.5x so they don't shrink on a wide stage.
function arenaZoom() { return Math.max(1, Math.min(1.5, aW / 420, aH / 560)); }
function getGunScale() {
  return Math.max(0.68, Math.min(arenaZoom(), aW / 380, aH / 320));
}
function getGunGeom(ang = gun.angle, rec = 0) {
  const tableY = aH * 0.59;
  const baseScale = getGunScale();
  const gyBase = tableY + (aH - tableY) * 0.42;
  const downAmt = Math.max(0, Math.sin(ang));
  const gy = gyBase - downAmt * Math.min(34, (aH - tableY) * 0.24);
  const maxDownReach = Math.max(54, aH - 28 - gy);
  const scale = downAmt > 0.2 ? Math.min(baseScale, maxDownReach / 114) : baseScale;
  const recOff = rec * 15 * scale;
  return { tableY, gx: aW / 2 - Math.cos(ang) * recOff, gy: gy - Math.sin(ang) * recOff, scale };
}
function aimForShot(shooter, isSelf) {
  // Table POV: top seat = opponent/rival (AIM_UP), bottom seat = active console/player (AIM_DOWN)
  if (G && G.is2P) return isSelf ? AIM_DOWN : AIM_UP;
  if (shooter === 'P1') return isSelf ? AIM_DOWN : AIM_UP;
  return isSelf ? AIM_UP : AIM_DOWN;
}

function resizeAll() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  const hr = homeCv.getBoundingClientRect();
  if (hr.width > 10 && hr.height > 10) {
    const hw = Math.round(hr.width * dpr), hh = Math.round(hr.height * dpr);
    if (homeCv.width !== hw || homeCv.height !== hh) { homeCv.width = hw; homeCv.height = hh; }
  }
  const ar = $('arenaBox').getBoundingClientRect();
  if (ar.width > 10 && ar.height > 10) {
    aW = Math.round(ar.width); aH = Math.round(ar.height);
    const aw = Math.round(aW * dpr), ah = Math.round(aH * dpr);
    if (arenaCv.width !== aw || arenaCv.height !== ah) { arenaCv.width = aw; arenaCv.height = ah; }
  }
}
window.addEventListener('resize', resizeAll, { passive: true });
if (typeof ResizeObserver !== 'undefined') {
  const ro = new ResizeObserver(resizeAll);
  ro.observe($('arenaBox'));
}

function spawnSmoke(live) {
  if (prefs.reducedMotion) return;
  const ang = gun.targetAngle;
  const { gx, gy, scale } = getGunGeom(ang, 0);
  const cos = Math.cos(ang), sin = Math.sin(ang);
  const mx = gx + cos * 110 * scale;
  const my = Math.min(aH - 12, Math.max(12, gy + sin * 110 * scale));
  const n = live ? 16 : 6;
  for (let i = 0; i < n; i++) {
    const spd = (live ? 85 : 48) + Math.random() * (live ? 120 : 62);
    const spread = (Math.random() - 0.5) * 0.95;
    const vx = Math.cos(ang + spread) * spd;
    const vy = Math.sin(ang + spread) * spd;
    particles.push({
      x: mx, y: my, vx, vy,
      r: live ? (3 + Math.random() * 4) : (2 + Math.random() * 2.5),
      life: 0, max: live ? 0.52 : 0.35,
      col: live ? (i % 2 === 0 ? '#f5c35e' : '#ff5470') : '#b5e8ff'
    });
  }
}
function spawnEjectArc(live, invertedGlint = false) {
  if (prefs.reducedMotion) return;
  const { gx, gy } = getGunGeom(gun.angle, 0);
  ejectArcs.push({
    x: gx, y: gy, vx: -135 - Math.random() * 55, vy: -195 - Math.random() * 45,
    rot: Math.random() * Math.PI, vr: -9 - Math.random() * 6,
    live, glint: invertedGlint, life: 0, max: 0.48
  });
}
function addCasing(live, invertedGlint = false) {
  if (casings.length >= 8) casings.shift();
  casings.push({ live, glint: invertedGlint });
  spawnEjectArc(live, invertedGlint);
  Audio.sfx(live ? 'clinkLive' : 'clinkBlank');
}
function sweepCasings() { if (casings.length) { casings.length = 0; Audio.sfx('sweep'); } }

function drawHome(dt) {
  const w = homeCv.width / dpr, h = homeCv.height / dpr; if (!w || !h) return;
  hCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  hCtx.fillStyle = '#0c0914'; hCtx.fillRect(0, 0, w, h);
  const g = hCtx.createRadialGradient(w / 2, h * 0.16, 12, w / 2, h * 0.5, Math.max(w, h) * 0.85);
  g.addColorStop(0, 'rgba(207,79,181,0.34)'); g.addColorStop(0.5, 'rgba(34,23,53,0.32)'); g.addColorStop(1, 'rgba(12,9,20,0.95)');
  hCtx.fillStyle = g; hCtx.fillRect(0, 0, w, h);
  if (prefs.reducedMotion) return;
  hCtx.strokeStyle = 'rgba(84,198,255,0.18)'; hCtx.beginPath();
  for (const r of homeRain) {
    r.y += r.v * dt * 0.65; r.x -= r.v * dt * 0.12;
    if (r.y > 1.1) { r.y = -0.1; r.x = Math.random() * 1.2; }
    hCtx.moveTo(r.x * w, r.y * h); hCtx.lineTo((r.x - 0.015) * w, (r.y + r.l) * h);
  }
  hCtx.stroke();
}

/* RIVAL BODY ANIMATION: pure pose from mood + ages (seconds). Used by drawTableRival; unit-tested. */
const rivalFx = { mood: 'idle', moodAt: 0, hitAt: -99, hitDir: 1 };
function rivalPose(mood, t, moodAge, hitAge, reduced) {
  const pose = { dx: 0, dy: 0, rot: 0, scale: 1, flash: 0, sweat: 0 };
  if (mood === 'dead') {                       // defeat: slump forward and sink behind the desk
    const k = reduced ? 1 : Math.min(1, moodAge / 0.9), e = 1 - Math.pow(1 - k, 3);
    pose.dy = 30 * e; pose.rot = 0.2 * e; pose.scale = 1 - 0.04 * e;
    return pose;
  }
  if (reduced) return pose;
  const flinch = Math.exp(-Math.max(0, hitAge) * 6.5); // reaction to being hit decays in ~0.5s
  if (hitAge >= 0 && flinch > 0.03) {
    pose.dx += Math.sin(hitAge * 52) * 7 * flinch * rivalFx.hitDir;
    pose.dy -= 7 * flinch; pose.rot += 0.11 * flinch * rivalFx.hitDir; pose.flash = flinch;
  }
  if (mood === 'panic') {                      // fear at low HP: trembling, shrinking back, sweat
    pose.dx += Math.sin(t * 41) * 1.7; pose.dy += 3 + Math.sin(t * 7) * 1.2;
    pose.scale = 0.96; pose.sweat = 1;
  } else if (mood === 'win') {                 // victory: bouncing, swaying laugh
    const bounce = Math.abs(Math.sin(moodAge * 9));
    pose.dy -= bounce * 6; pose.rot += Math.sin(moodAge * 4.5) * 0.045; pose.scale = 1.03;
  } else if (mood === 'think') {               // scheming lean
    pose.rot += Math.sin(t * 3) * 0.018; pose.dx += Math.sin(t * 1.5) * 2;
  } else if (mood === 'smug' || mood === 'corrupt') {
    pose.rot += Math.sin(t * 1.4) * 0.025;
  }
  return pose;
}

function drawTableRival(ctx, dx, dy, tableY, opp, seats, seatAccent, eyeCol, mood, t) {
  ctx.save();
  const pose = rivalPose(mood, t, performance.now() / 1000 - rivalFx.moodAt, performance.now() / 1000 - rivalFx.hitAt, prefs.reducedMotion);
  // Pivot every pose around the base of the torso so the rival stays seated at the desk.
  ctx.translate(dx + pose.dx, tableY + 4 + pose.dy);
  ctx.rotate(pose.rot); const zoom = arenaZoom() * pose.scale; ctx.scale(zoom, zoom);
  ctx.translate(-dx, -(tableY + 4));
  const artId = seats ? null : currentArtId(opp);
  const painted = artId ? artImg(artKey(artId, mood)) : null;
  if (painted) { drawPaintedRival(ctx, painted, dx, dy, tableY, artId, mood, pose, t); ctx.restore(); return; }
  const id = seats ? 'DUELIST' : opp.id;
  const jitter = (!prefs.reducedMotion && (mood === 'corrupt' || mood === 'panic') && id === 'ECHO')
    ? Math.sin(t * 42) * 2.5 : 0;

  // 1. Body / shoulders / cape silhouette (neo-noir rim lighting)
  const shoulder = id === 'KNOX' ? 94 : id === 'MIRA' ? 74 : 78;
  ctx.fillStyle = id === 'KNOX' ? '#17111b' : id === 'ECHO' ? '#091215' : '#0f0a19';
  ctx.strokeStyle = seatAccent; ctx.lineWidth = id === 'KNOX' ? 2.6 : 2.1;
  ctx.shadowColor = seatAccent; ctx.shadowBlur = 12;
  ctx.beginPath();
  if (id === 'KNOX') {
    ctx.moveTo(dx - shoulder, tableY + 4);
    ctx.lineTo(dx - shoulder + 10, dy - 18);
    ctx.lineTo(dx - 38, dy - 26);
    ctx.lineTo(dx + 38, dy - 26);
    ctx.lineTo(dx + shoulder - 10, dy - 18);
    ctx.lineTo(dx + shoulder, tableY + 4);
  } else if (id === 'MIRA') {
    ctx.moveTo(dx - shoulder, tableY + 4);
    ctx.quadraticCurveTo(dx - shoulder + 2, dy - 22, dx - 34, dy - 26);
    ctx.lineTo(dx - 16, dy - 18);
    ctx.lineTo(dx + 16, dy - 18);
    ctx.lineTo(dx + 34, dy - 26);
    ctx.quadraticCurveTo(dx + shoulder - 2, dy - 22, dx + shoulder, tableY + 4);
  } else {
    ctx.moveTo(dx - shoulder, tableY + 4);
    ctx.quadraticCurveTo(dx - shoulder + 4, dy - 18, dx - 30, dy - 22);
    ctx.lineTo(dx + 30, dy - 22);
    ctx.quadraticCurveTo(dx + shoulder - 4, dy - 18, dx + shoulder, tableY + 4);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();

  ctx.shadowBlur = 0;
  // Inner lapels / collar accents
  ctx.fillStyle = id === 'KNOX' ? '#3d3042' : id === 'ECHO' ? '#182f33' : '#7985a8';
  ctx.fillRect(dx - 15, dy - 20, 30, 36);
  ctx.strokeStyle = seatAccent; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(dx - 24, dy - 20); ctx.lineTo(dx - 4, dy + 6);
  ctx.moveTo(dx + 24, dy - 20); ctx.lineTo(dx + 4, dy + 6);
  ctx.stroke();
  if (id === 'VEX_CALC') {
    ctx.fillStyle = seatAccent;
    ctx.fillRect(dx - 3, dy - 6, 6, 3);
    ctx.fillRect(dx - 3, dy + 1, 6, 3);
  }

  // 2. Head & mask silhouette
  ctx.lineWidth = 2;
  if (id === 'KNOX') {
    ctx.fillStyle = '#4b3f4e'; ctx.strokeStyle = '#120d1f';
    roundRectPath(ctx, dx - 28, dy - 70, 56, 48, 8);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2c2030'; ctx.strokeStyle = seatAccent; ctx.lineWidth = 1.5;
    roundRectPath(ctx, dx - 31, dy - 73, 62, 12, 3);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = eyeCol; ctx.fillRect(dx - 12, dy - 71, 24, 3);
    ctx.fillStyle = '#120d1c';
    ctx.fillRect(dx - 22, dy - 56, 44, 14);
  } else if (id === 'ECHO') {
    ctx.fillStyle = '#18272a'; ctx.strokeStyle = seatAccent; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(dx - 23, dy - 64); ctx.lineTo(dx + 23, dy - 64);
    ctx.lineTo(dx + 24, dy - 31); ctx.lineTo(dx, dy - 16); ctx.lineTo(dx - 24, dy - 31);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0d171a';
    ctx.fillRect(dx - 26, dy - 72, 52, 9);
    ctx.strokeStyle = seatAccent + '44'; ctx.lineWidth = 1;
    for (let s = 0; s < 3; s++) {
      const sy = dy - 58 + s * 11 + (prefs.reducedMotion ? 0 : (t * 16 + s * 3) % 8);
      ctx.beginPath(); ctx.moveTo(dx - 18, sy); ctx.lineTo(dx + 18, sy); ctx.stroke();
    }
  } else if (id === 'MIRA') {
    ctx.fillStyle = '#dfd5eb'; ctx.strokeStyle = '#120d1f';
    ctx.beginPath(); ctx.ellipse(dx, dy - 42, 23, 27, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#221230'; ctx.strokeStyle = seatAccent; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(dx - 28, dy - 46);
    ctx.lineTo(dx - 22, dy - 78);
    ctx.lineTo(dx - 9, dy - 62);
    ctx.lineTo(dx + 9, dy - 62);
    ctx.lineTo(dx + 22, dy - 78);
    ctx.lineTo(dx + 28, dy - 46);
    ctx.lineTo(dx + 18, dy - 55);
    ctx.lineTo(dx, dy - 49);
    ctx.lineTo(dx - 18, dy - 55);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    ctx.fillStyle = '#c8d1e8'; ctx.strokeStyle = '#120d1f';
    ctx.beginPath(); ctx.ellipse(dx, dy - 42, 24, 29, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#151022';
    ctx.beginPath();
    if (id === 'VEX_GAMBLER') {
      ctx.moveTo(dx - 30, dy - 46); ctx.lineTo(dx - 22, dy - 73);
      ctx.lineTo(dx - 8, dy - 64); ctx.lineTo(dx + 6, dy - 76);
      ctx.lineTo(dx + 22, dy - 69); ctx.lineTo(dx + 31, dy - 43);
      ctx.lineTo(dx + 14, dy - 53); ctx.lineTo(dx, dy - 44);
      ctx.lineTo(dx - 14, dy - 54); ctx.lineTo(dx - 28, dy - 40);
    } else if (id === 'VEX_CALC') {
      ctx.moveTo(dx - 26, dy - 42); ctx.lineTo(dx - 22, dy - 69);
      ctx.lineTo(dx + 22, dy - 69); ctx.lineTo(dx + 26, dy - 42);
      ctx.lineTo(dx + 18, dy - 52); ctx.lineTo(dx, dy - 46); ctx.lineTo(dx - 18, dy - 52);
    } else {
      ctx.arc(dx, dy - 52, 25, Math.PI, 0);
      ctx.lineTo(dx + 27, dy - 38); ctx.lineTo(dx + 18, dy - 50);
      ctx.lineTo(dx, dy - 44); ctx.lineTo(dx - 18, dy - 50); ctx.lineTo(dx - 27, dy - 38);
    }
    ctx.closePath(); ctx.fill();
    if (id === 'VEX_CALC') {
      ctx.fillStyle = seatAccent;
      ctx.fillRect(dx + 24, dy - 66, 4, 22);
    }
  }

  // 3. Eyes / visor
  if (mood === 'dead') {
    ctx.strokeStyle = '#7d6e91'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(dx - 15, dy - 49); ctx.lineTo(dx - 5, dy - 39);
    ctx.moveTo(dx - 5, dy - 49); ctx.lineTo(dx - 15, dy - 39);
    ctx.moveTo(dx + 5, dy - 49); ctx.lineTo(dx + 15, dy - 39);
    ctx.moveTo(dx + 15, dy - 49); ctx.lineTo(dx + 5, dy - 39);
    ctx.stroke();
  } else if (id === 'KNOX') {
    ctx.fillStyle = eyeCol;
    ctx.fillRect(dx - 18, dy - 51, 36, (mood === 'panic' || mood === 'hit') ? 6 : 4);
  } else if (id === 'MIRA') {
    ctx.fillStyle = '#120d1c';
    ctx.beginPath(); ctx.moveTo(dx - 18, dy - 47); ctx.lineTo(dx - 4, dy - 45); ctx.lineTo(dx - 5, dy - 38); ctx.lineTo(dx - 16, dy - 40); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(dx + 18, dy - 47); ctx.lineTo(dx + 4, dy - 45); ctx.lineTo(dx + 5, dy - 38); ctx.lineTo(dx + 16, dy - 40); ctx.closePath(); ctx.fill();
    ctx.fillStyle = eyeCol;
    ctx.beginPath(); ctx.moveTo(dx - 16, dy - 46); ctx.lineTo(dx - 6, dy - 44); ctx.lineTo(dx - 7, dy - 40); ctx.lineTo(dx - 15, dy - 41); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(dx + 16, dy - 46); ctx.lineTo(dx + 6, dy - 44); ctx.lineTo(dx + 7, dy - 40); ctx.lineTo(dx + 15, dy - 41); ctx.closePath(); ctx.fill();
  } else if (id === 'ECHO') {
    ctx.fillStyle = eyeCol;
    ctx.fillRect(dx - 18 + jitter, dy - 47, 14, 3.5);
    ctx.fillRect(dx + 4 - jitter, dy - 50, 14, 3.5);
    ctx.fillRect(dx - 14 - jitter * 0.5, dy - 41, 9, 3);
    ctx.fillRect(dx + 6 + jitter * 0.5, dy - 43, 9, 3);
  } else if (id === 'VEX_CALC') {
    ctx.fillStyle = '#120d1c';
    ctx.beginPath(); ctx.arc(dx - 10, dy - 43, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(dx + 2, dy - 48, 16, 10);
    ctx.strokeStyle = eyeCol; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(dx - 10, dy - 43, 5.5, 0, Math.PI * 2); ctx.stroke();
    const rot = prefs.reducedMotion ? 0 : t * 0.9;
    ctx.beginPath();
    ctx.moveTo(dx - 10 + Math.cos(rot) * 8, dy - 43 + Math.sin(rot) * 8);
    ctx.lineTo(dx - 10 - Math.cos(rot) * 8, dy - 43 - Math.sin(rot) * 8);
    ctx.moveTo(dx - 10 - Math.sin(rot) * 8, dy - 43 + Math.cos(rot) * 8);
    ctx.lineTo(dx - 10 + Math.sin(rot) * 8, dy - 43 - Math.cos(rot) * 8);
    ctx.stroke();
    ctx.fillStyle = eyeCol; ctx.fillRect(dx + 4, dy - 45, 12, 4);
  } else if (id === 'VEX_GAMBLER') {
    ctx.fillStyle = '#120d1c';
    ctx.beginPath(); ctx.ellipse(dx - 10, dy - 43, 8, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(dx + 10, dy - 43, 7, 4.5, 0.12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = eyeCol;
    ctx.beginPath(); ctx.arc(dx - 10, dy - 43, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(dx + 4, dy - 44.5, 12, 3);
  } else {
    ctx.fillStyle = '#120d1c';
    ctx.beginPath(); ctx.ellipse(dx - 9, dy - 43, 6.5, 5, -0.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(dx + 9, dy - 43, 6.5, 5, 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = eyeCol;
    const ry = (mood === 'smug' || mood === 'win') ? 2 : 3.2;
    ctx.beginPath(); ctx.ellipse(dx - 9, dy - 43, 4, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(dx + 9, dy - 43, 4, ry, 0, 0, Math.PI * 2); ctx.fill();
  }

  // 4. Mouth / vent grille
  ctx.strokeStyle = '#1a1428'; ctx.lineWidth = 2; ctx.beginPath();
  if (id === 'KNOX') {
    ctx.strokeStyle = (mood === 'hit' || mood === 'panic') ? '#ff5470' : mood === 'dead' ? '#7d6e91' : '#9aa6c4';
    ctx.lineWidth = 2.2;
    ctx.moveTo(dx - 12, dy - 33); ctx.lineTo(dx + 12, dy - 33);
    ctx.moveTo(dx - 10, dy - 28); ctx.lineTo(dx + 10, dy - 28);
    ctx.stroke();
  } else if (mood === 'hit' || mood === 'panic') {
    ctx.fillStyle = '#ff5470'; ctx.fillRect(dx - 11, dy - 30, 22, 7);
  } else if (mood === 'dead') {
    ctx.moveTo(dx - 10, dy - 26); ctx.lineTo(dx + 10, dy - 26); ctx.stroke();
  } else if (id === 'VEX_GAMBLER' && (mood === 'idle' || mood === 'smug')) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
    ctx.moveTo(dx - 12, dy - 25); ctx.quadraticCurveTo(dx + 3, dy - 20, dx + 13, dy - 32);
    ctx.stroke();
  } else {
    ctx.fillStyle = mood === 'win' ? '#f5c35e' : '#ffffff';
    ctx.moveTo(dx - 13, dy - 30); ctx.quadraticCurveTo(dx, dy - 18, dx + 13, dy - 30);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  if (pose.flash > 0.03) {                     // impact flash over head and shoulders
    ctx.fillStyle = `rgba(255, 84, 112, ${(0.42 * pose.flash).toFixed(3)})`;
    ctx.beginPath(); ctx.ellipse(dx, dy - 40, 40, 46, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (pose.sweat) {                            // sweat drops sliding down the face
    ctx.fillStyle = 'rgba(160, 220, 255, 0.85)';
    for (let d = 0; d < 3; d++) {
      const ph = (t * 0.9 + d * 0.37) % 1;
      const sxd = dx + (d - 1) * 20 + (d === 1 ? 6 : 0);
      ctx.beginPath(); ctx.ellipse(sxd, dy - 62 + ph * 30, 1.7, 2.6, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

// A red silhouette of a painting, made once per image (for the hit flash).
const redTints = new WeakMap();
function redTint(img) {
  let c = redTints.get(img);
  if (!c) {
    c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(255,84,112,0.75)'; x.fillRect(0, 0, c.width, c.height);
    redTints.set(img, c);
  }
  return c;
}

// The painted rival (assets/art): one bust per expression, seated behind the desk and moved by
// the same pose as the drawn one. The desk is drawn over its lower edge.
function drawPaintedRival(ctx, img, dx, dy, tableY, id, mood, pose, t) {
  const h = Math.min(250, Math.max(150, tableY / arenaZoom() + 18));
  const w = h * img.naturalWidth / img.naturalHeight;
  const x = dx - w / 2, y = dy + 74 - h;
  if (mood === 'dead') { ctx.filter = 'grayscale(0.85) brightness(0.55)'; ctx.globalAlpha = 0.8; }
  if ((id === 'ECHO' || id === 'MIMIC') && !prefs.reducedMotion && (mood === 'corrupt' || mood === 'panic' || pose.flash > 0.2)) {
    const a = ctx.globalAlpha; ctx.globalAlpha = 0.35 * a; // ECHO glitches: a ghost copy slides beside it
    ctx.drawImage(img, x + Math.sin(t * 42) * 6, y, w, h);
    ctx.globalAlpha = a;
  }
  ctx.drawImage(img, x, y, w, h);
  ctx.filter = 'none';
  ctx.globalAlpha = 1;
  if (pose.flash > 0.03) {                     // impact flash: a red copy of the bust fades out
    ctx.globalAlpha = Math.min(1, 0.6 * pose.flash);
    ctx.drawImage(redTint(img), x, y, w, h);
    ctx.globalAlpha = 1;
  }
  if (pose.sweat) {                            // sweat drops sliding down the face
    ctx.fillStyle = 'rgba(160, 220, 255, 0.85)';
    for (let d = 0; d < 3; d++) {
      const ph = (t * 0.9 + d * 0.37) % 1;
      const sxd = dx + (d - 1) * w * 0.14;
      ctx.beginPath(); ctx.ellipse(sxd, y + h * 0.12 + ph * h * 0.18, 1.8, 2.8, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// Painted backdrop (assets/art/arena.webp): cover-fit over the wall, lamp and window centred.
function drawArenaBackdrop(img, w, h) {
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const s = Math.max(w / iw, h / ih);
  const sw = w / s, sh = h / s;
  const sx = (iw - sw) / 2, sy = Math.max(0, Math.min(ih - sh, ih * 0.42 - sh / 2));
  aCtx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  const shade = aCtx.createLinearGradient(0, 0, 0, h);   // darken so the rival and HUD read clearly
  shade.addColorStop(0, 'rgba(7,5,12,0.55)'); shade.addColorStop(0.6, 'rgba(12,9,20,0.30)'); shade.addColorStop(1, 'rgba(12,9,20,0.62)');
  aCtx.fillStyle = shade; aCtx.fillRect(0, 0, w, h);
}

function drawArena(dt) {
  aCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const st = STAGES[(G && G.stage) || 'MIRAGE'] || STAGES.MIRAGE;
  const opp = G && G.oppDef ? G.oppDef : OPPONENTS.VEX_CAUTIOUS;
  const seats = G && G.is2P ? get1v1Seats() : null;
  const seatAccent = seats ? seats.themAccent : opp.accent;
  const t = performance.now() / 1000;
  const breath = prefs.reducedMotion ? 0 : Math.sin(t * 2.1) * 2.5;
  const tableY = aH * 0.59;
  const decoyArmed = G && !G.is2P && G.decoyForP2;
  const lampFlicker = (!prefs.reducedMotion && decoyArmed) ? (0.68 + Math.sin(t * 29) * 0.32) : 1;

  const backdrop = artImg('arena');
  if (backdrop) {
    drawArenaBackdrop(backdrop, aW, tableY + 30);
    if (decoyArmed) {                          // armed DECOY: the room light flickers amber
      aCtx.fillStyle = `rgba(245,195,94,${(0.10 * lampFlicker).toFixed(3)})`; aCtx.fillRect(0, 0, aW, tableY + 30);
    }
  } else {
  const wall = aCtx.createLinearGradient(0, 0, 0, tableY);
  wall.addColorStop(0, '#07050c'); wall.addColorStop(0.65, '#120b20'); wall.addColorStop(1, '#1b112d');
  aCtx.fillStyle = wall; aCtx.fillRect(0, 0, aW, tableY);
  // Subtle dark vertical blinds / interrogation room paneling
  aCtx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let px = 0; px < aW; px += 22) {
    aCtx.fillRect(px, 0, 2, tableY);
  }

  const wx = aW * 0.16, wy = aH * 0.20, ww = aW * 0.68, wh = aH * 0.31;
  const sky = aCtx.createLinearGradient(wx, wy, wx, wy + wh);
  sky.addColorStop(0, '#1d1438'); sky.addColorStop(0.55, st.win1 + '55'); sky.addColorStop(1, st.win2 + '66');
  aCtx.fillStyle = sky; aCtx.fillRect(wx, wy, ww, wh);
  aCtx.fillStyle = 'rgba(14, 10, 26, 0.82)';
  const bld = [0.06, 0.16, 0.1, 0.22, 0.14, 0.2, 0.12];
  let bx = wx + 4;
  bld.forEach((bw, idx) => {
    const bh = wh * (0.35 + ((idx * 37) % 45) / 100);
    aCtx.fillRect(bx, wy + wh - bh, ww * bw, bh);
    aCtx.fillStyle = idx % 2 === 0 ? st.win2 : st.win1;
    aCtx.fillRect(bx + 4, wy + wh - bh + 8, 5, 3);
    aCtx.fillRect(bx + 4, wy + wh - bh + 18, 5, 3);
    aCtx.fillStyle = 'rgba(14, 10, 26, 0.82)';
    bx += ww * bw + 3;
  });
  if (!prefs.reducedMotion) {
    aCtx.strokeStyle = 'rgba(181, 232, 255, 0.24)'; aCtx.lineWidth = 1; aCtx.beginPath();
    for (const r of arenaRain) {
      r.y += r.v * dt * 0.45;
      if (r.y > 1) { r.y = 0; r.x = Math.random(); }
      const rx = wx + r.x * ww, ry = wy + r.y * wh;
      aCtx.moveTo(rx, ry); aCtx.lineTo(rx - 3, Math.min(wy + wh, ry + 11));
    }
    aCtx.stroke();
  }
  aCtx.strokeStyle = '#33254d'; aCtx.lineWidth = 4; aCtx.strokeRect(wx, wy, ww, wh);

  // Volumetric overhead lamp beam
  const cone = aCtx.createLinearGradient(aW / 2, aH * 0.13, aW / 2, tableY + 55);
  const lampAlpha = decoyArmed ? (0.34 * lampFlicker) : 0.22;
  const lampRgb = decoyArmed ? '245, 195, 94' : '245, 195, 94';
  cone.addColorStop(0, `rgba(${lampRgb}, ${lampAlpha})`);
  cone.addColorStop(0.45, decoyArmed ? `rgba(245, 195, 94, ${0.14 * lampFlicker})` : 'rgba(207, 79, 181, 0.13)');
  cone.addColorStop(1, 'rgba(12, 9, 20, 0)');
  aCtx.save();
  aCtx.fillStyle = cone;
  aCtx.beginPath();
  aCtx.moveTo(aW / 2 - 36, aH * 0.13);
  aCtx.lineTo(aW / 2 + 36, aH * 0.13);
  aCtx.lineTo(aW / 2 + aW * 0.44, tableY + 58);
  aCtx.lineTo(aW / 2 - aW * 0.44, tableY + 58);
  aCtx.closePath();
  aCtx.fill();
  if (!prefs.reducedMotion) {
    aCtx.fillStyle = `rgba(255, 232, 190, ${decoyArmed ? 0.35 * lampFlicker : 0.22})`;
    for (let m = 0; m < 10; m++) {
      const mx = aW / 2 + Math.sin(t * (0.35 + m * 0.07) + m * 2.1) * (28 + m * 12);
      const my = aH * 0.16 + ((t * (10 + m * 2.2) + m * 31) % Math.max(40, tableY - aH * 0.12));
      aCtx.beginPath(); aCtx.arc(mx, my, 1.1 + (m % 2) * 0.7, 0, Math.PI * 2); aCtx.fill();
    }
  }
  aCtx.restore();
  // Pendant shade + amber bulb rim
  aCtx.fillStyle = '#181126'; aCtx.strokeStyle = decoyArmed ? '#f5c35e' : '#3a2b52'; aCtx.lineWidth = 1.2;
  aCtx.beginPath();
  aCtx.moveTo(aW / 2 - 44, aH * 0.13); aCtx.lineTo(aW / 2 + 44, aH * 0.13);
  aCtx.lineTo(aW / 2 + 16, aH * 0.08); aCtx.lineTo(aW / 2 - 16, aH * 0.08); aCtx.closePath(); aCtx.fill(); aCtx.stroke();
  aCtx.fillStyle = decoyArmed ? '#f5c35e' : '#ffe3a8';
  aCtx.shadowColor = '#f5c35e'; aCtx.shadowBlur = decoyArmed ? 18 : 10;
  aCtx.fillRect(aW / 2 - 34, aH * 0.13, 68, 3);
  aCtx.shadowBlur = 0;
  }

  const dx = aW / 2, dy = tableY - 46 + breath;
  const eyeCol = (dealerMood === 'corrupt' || dealerMood === 'win') ? '#f5c35e'
    : (dealerMood === 'panic' || dealerMood === 'hit') ? '#ff5470' : seatAccent;
  drawTableRival(aCtx, dx, dy, tableY, opp, seats, seatAccent, eyeCol, dealerMood, t);

  const deskGrad = aCtx.createLinearGradient(0, tableY, 0, aH);
  deskGrad.addColorStop(0, '#161124'); deskGrad.addColorStop(0.28, '#0e0a18'); deskGrad.addColorStop(1, '#07050c');
  aCtx.fillStyle = deskGrad;
  aCtx.beginPath();
  aCtx.moveTo(0, tableY + 26); aCtx.lineTo(aW * 0.10, tableY); aCtx.lineTo(aW * 0.90, tableY);
  aCtx.lineTo(aW, tableY + 26); aCtx.lineTo(aW, aH); aCtx.lineTo(0, aH); aCtx.closePath(); aCtx.fill();
  // Overhead pool reflection on dark metal desk
  const spec = aCtx.createRadialGradient(aW / 2, tableY + 18, 6, aW / 2, tableY + 28, aW * 0.42);
  spec.addColorStop(0, decoyArmed ? `rgba(245,195,94,${0.18 * lampFlicker})` : 'rgba(84,198,255,0.12)');
  spec.addColorStop(0.55, 'rgba(207,79,181,0.06)');
  spec.addColorStop(1, 'transparent');
  aCtx.fillStyle = spec; aCtx.fillRect(0, tableY, aW, aH - tableY);
  aCtx.strokeStyle = st.win2 + '99'; aCtx.lineWidth = 2;
  aCtx.shadowColor = st.win2; aCtx.shadowBlur = 8;
  aCtx.beginPath(); aCtx.moveTo(0, tableY + 26); aCtx.lineTo(aW * 0.10, tableY); aCtx.lineTo(aW * 0.90, tableY); aCtx.lineTo(aW, tableY + 26); aCtx.stroke();
  aCtx.shadowBlur = 0;

  aCtx.fillStyle = '#a4b0cc'; aCtx.strokeStyle = '#151022'; aCtx.lineWidth = 1.5;
  roundRectPath(aCtx, dx - 24, tableY - 6, 48, 13, 5);
  aCtx.fill(); aCtx.stroke();

  // Diegetic Shared Energy Rail (4 segments along front table bevel)
  if (G) {
    const rw = 88, rh = 8, rx0 = dx - rw / 2, ry0 = tableY + 12;
    const segW = 18, segGap = 5;
    const rHot = G.rail >= RAIL_MAX - 1;
    const cable = artImg('rail');
    if (cable) {                               // the ARC RAIL cable glows brighter as it charges
      const cw = Math.min(aW * 0.44, 168), ch = cw * cable.naturalHeight / cable.naturalWidth;
      aCtx.globalAlpha = 0.28 + 0.6 * Math.min(1, G.rail / RAIL_MAX) * (rHot && !prefs.reducedMotion ? 0.85 + Math.sin(t * 18) * 0.15 : 1);
      aCtx.drawImage(cable, dx - cw / 2, ry0 + rh / 2 - ch / 2, cw, ch);
      aCtx.globalAlpha = 1;
    }
    aCtx.fillStyle = 'rgba(12,9,20,0.86)';
    aCtx.strokeStyle = rHot ? '#f5c35e' : '#3d4c6e';
    aCtx.lineWidth = 1;
    roundRectPath(aCtx, rx0 - 3, ry0 - 3, rw + 5, rh + 6, 4);
    aCtx.fill(); aCtx.stroke();
    for (let i = 0; i < RAIL_MAX; i++) {
      const lit = i < G.rail;
      const sxSeg = rx0 + i * (segW + segGap);
      if (lit) {
        aCtx.fillStyle = rHot ? '#ff5470' : (G.rail >= 2 ? '#f5c35e' : '#54c6ff');
        if (rHot) { aCtx.shadowColor = '#f5c35e'; aCtx.shadowBlur = 10; }
      } else {
        aCtx.fillStyle = 'rgba(64,74,104,0.38)';
        aCtx.shadowBlur = 0;
      }
      aCtx.fillRect(sxSeg, ry0, segW, rh);
    }
    aCtx.shadowBlur = 0;
  }

  const sx = aW * 0.08, sy = tableY + 18;
  const invGlint = G && G.invertedTop;
  aCtx.fillStyle = '#2d1e2b';
  aCtx.strokeStyle = invGlint ? '#ffffff' : '#805a68';
  aCtx.lineWidth = invGlint ? 2 : 1.5;
  aCtx.fillRect(sx, sy, 66, 28); aCtx.strokeRect(sx, sy, 66, 28);
  if (invGlint) {
    aCtx.strokeStyle = 'rgba(255,255,255,0.9)'; aCtx.lineWidth = 1.5;
    aCtx.beginPath(); aCtx.moveTo(sx + 4, sy + 2); aCtx.lineTo(sx + 26, sy + 2); aCtx.stroke();
  }
  casings.forEach((c, idx) => {
    const cx = sx + 6 + (idx % 4) * 14, cy = sy + 6 + Math.floor(idx / 4) * 12;
    aCtx.fillStyle = c.live ? '#ff5470' : '#54c6ff';
    aCtx.fillRect(cx, cy, 10, 6);
    aCtx.fillStyle = c.glint ? '#ffffff' : '#f5c35e';
    aCtx.fillRect(cx + 8, cy, 3, 6);
  });

  const gunLerp = prefs.reducedMotion ? 1 : Math.min(1, dt * 16);
  gun.angle += (gun.targetAngle - gun.angle) * gunLerp;
  gun.recoil *= Math.pow(0.001, dt);
  gun.flash = Math.max(0, gun.flash - dt * 5);

  const { gx, gy, scale: gunScale } = getGunGeom(gun.angle, gun.recoil);
  const hot = G && (G.overclock || G.forcedOverclock);
  aCtx.save();
  aCtx.translate(gx, gy);
  aCtx.fillStyle = 'rgba(0,0,0,0.48)';
  aCtx.beginPath(); aCtx.ellipse(0, 12 * gunScale, 92 * gunScale, 16 * gunScale, -0.05, 0, Math.PI * 2); aCtx.fill();
  aCtx.rotate(gun.angle);
  aCtx.scale(gunScale, gunScale);
  const gunArt = artImg('shotgun');
  if (gunArt) {                                // painted shotgun, muzzle at +x like the drawn one
    const gw = 236, gh = gw * gunArt.naturalHeight / gunArt.naturalWidth;
    if (hot) { aCtx.shadowColor = '#ff5470'; aCtx.shadowBlur = 16; }
    aCtx.drawImage(gunArt, -118, -gh * 0.42, gw, gh);
    aCtx.shadowBlur = 0;
  } else {
  aCtx.fillStyle = '#2a2f42'; aCtx.strokeStyle = '#181020'; aCtx.lineWidth = 2;
  aCtx.beginPath(); aCtx.moveTo(-105, -10); aCtx.lineTo(-42, -8); aCtx.lineTo(-42, 12); aCtx.lineTo(-108, 18); aCtx.closePath(); aCtx.fill(); aCtx.stroke();
  aCtx.fillStyle = '#171a27'; aCtx.strokeStyle = hot ? '#ff5470' : '#54c6ff'; aCtx.shadowColor = hot ? '#ff5470' : '#54c6ff'; aCtx.shadowBlur = hot ? 18 : 8;
  if (hot) { aCtx.shadowColor = '#f5c35e'; aCtx.shadowBlur = 14; }
  aCtx.fillRect(-44, -12, 66, 24); aCtx.strokeRect(-44, -12, 66, 24);
  aCtx.shadowBlur = 0;
  aCtx.fillStyle = hot ? '#ff5470' : '#54c6ff'; aCtx.fillRect(-30, -5, 22, 6);
  aCtx.fillStyle = hot ? '#f5c35e' : '#cf4fb5'; aCtx.fillRect(0, -5, 14, 6);
  aCtx.fillStyle = '#3a4159'; aCtx.strokeStyle = '#181020';
  aCtx.fillRect(28, -9, 34, 18); aCtx.strokeRect(28, -9, 34, 18);
  aCtx.fillStyle = '#383e54'; aCtx.fillRect(22, -11, 86, 8);
  aCtx.fillStyle = '#1e2230'; aCtx.fillRect(22, -2, 74, 7);
  }
  if (gun.flash > 0.05) {
    const fl = aCtx.createRadialGradient(112, -7, 4, 118, -7, 74);
    fl.addColorStop(0, gun.flashCol); fl.addColorStop(1, 'transparent');
    aCtx.globalAlpha = gun.flash; aCtx.fillStyle = fl;
    aCtx.beginPath(); aCtx.arc(116, -7, 74, 0, Math.PI * 2); aCtx.fill();
    aCtx.globalAlpha = 1;
  }
  aCtx.restore();

  for (let i = ejectArcs.length - 1; i >= 0; i--) {
    const e = ejectArcs[i]; e.life += dt;
    if (e.life >= e.max) { ejectArcs.splice(i, 1); continue; }
    e.x += e.vx * dt; e.y += e.vy * dt; e.vy += 760 * dt; e.rot += e.vr * dt;
    aCtx.save(); aCtx.globalAlpha = Math.max(0, 1 - e.life / e.max * 0.7);
    aCtx.translate(e.x, e.y); aCtx.rotate(e.rot);
    aCtx.fillStyle = e.live ? '#ff5470' : '#54c6ff'; aCtx.fillRect(-6, -3, 10, 6);
    aCtx.fillStyle = e.glint ? '#ffffff' : '#f5c35e'; aCtx.fillRect(3, -3, 3, 6);
    aCtx.restore();
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.life += dt;
    if (p.life >= p.max) { particles.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt;
    aCtx.globalAlpha = 1 - p.life / p.max;
    aCtx.fillStyle = p.col;
    aCtx.beginPath(); aCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2); aCtx.fill();
  }
  aCtx.globalAlpha = 1;
}
