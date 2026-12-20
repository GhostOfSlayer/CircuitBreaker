// CircuitBreaker: Procedural Web Audio sound effects and music.
// Classic script: shares top-level names with the other js/ files (see js/README.md).
'use strict';

/* PROCEDURAL WEB AUDIO (unified single AudioContext, full mute compliance) */
const Audio = {
  ctx: null, masterG: null, musicG: null, musicF: null, sfxG: null, ambG: null,
  timer: null, track: 'HOME', step: 0, nextNoteTime: 0,
  chargeOsc: null, chargeGain: null, lastTickTs: 0, noiseBuf: null,
  getNoiseBuf() {
    if (!this.ctx) return null;
    if (!this.noiseBuf) {
      const len = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, len, len);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
    return this.noiseBuf;
  },
  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        this.ctx = new AC();
        this.masterG = this.ctx.createGain();
        this.musicG = this.ctx.createGain();
        this.musicF = this.ctx.createBiquadFilter(); this.musicF.type = 'lowpass'; this.musicF.frequency.value = 1800;
        this.sfxG = this.ctx.createGain();
        this.ambG = this.ctx.createGain();
        this.musicG.connect(this.musicF); this.musicF.connect(this.masterG);
        this.sfxG.connect(this.masterG);
        this.ambG.connect(this.masterG);
        this.masterG.connect(this.ctx.destination);
        const drone = this.ctx.createOscillator(), lp = this.ctx.createBiquadFilter();
        drone.type = 'sawtooth'; drone.frequency.value = 48;
        lp.type = 'lowpass'; lp.frequency.value = 100;
        drone.connect(lp); lp.connect(this.ambG); drone.start();
        this.getNoiseBuf();
        this.applyVol(); this.play(this.track);
      } else if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    } catch {}
  },
  applyVol(duck = false) {
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const m = prefs.mute ? 0 : 1;
      this.masterG.gain.setTargetAtTime(prefs.master * m, t, 0.03);
      this.musicG.gain.setTargetAtTime(prefs.music * 0.22 * (duck ? 0.30 : 1), t, 0.04);
      this.musicF.frequency.setTargetAtTime(duck ? 320 : 1800, t, 0.04);
      this.sfxG.gain.setTargetAtTime(prefs.sfx * 0.44, t, 0.03);
      this.ambG.gain.setTargetAtTime(prefs.amb * 0.08, t, 0.06);
    } catch {}
  },
  stop() {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    this.stopCharge();
  },
  play(stage) {
    this.stop(); this.track = stage;
    const meta = stage === 'HOME' ? { bpm: 72, bass: 65 } : (STAGES[stage] || STAGES.STD);
    $('homeTrackLbl').textContent = `♪ ${stage === 'HOME' ? 'HOME' : meta.label} · ${meta.bpm} BPM`;
    if (!this.ctx) return;
    const stepSec = 60 / meta.bpm / 2;
    this.step = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.05;
    this.timer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const paused = document.hidden || $('pauseModal').classList.contains('open');
      if (prefs.mute || paused) {
        this.nextNoteTime = this.ctx.currentTime + 0.05;
        return;
      }
      while (this.nextNoteTime < this.ctx.currentTime + 0.12) {
        const i = this.step++ % 8;
        const t = this.nextNoteTime;
        const note = i % 2 === 0 ? meta.bass : meta.bass * (i === 5 ? 1.2 : 1.5);
        this.tone(note, 0.16, 'triangle', 0.32, this.musicG, t);
        if (i === 0 || i === 4) {
          this.tone(92, 0.09, 'sine', 0.42, this.musicG, t, 36);
        }
        if (i % 2 === 1 && stage !== 'HOME') {
          this.noiseAt(0.025, 0.08, 6800, 3.0, this.musicG, t);
        }
        if (G && (G.p1.hp <= 1 || G.p2.hp <= 1) && i % 4 === 0) {
          this.tone(54, 0.11, 'sine', 0.65, this.musicG, t, 38);
          this.tone(48, 0.13, 'sine', 0.45, this.musicG, t + 0.16, 32);
        }
        this.nextNoteTime += stepSec;
      }
    }, 25);
  },
  tone(freq, dur, type, gain, dest, t, slide) {
    if (!this.ctx || !dest) return;
    try {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(28, slide), t + dur);
      g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur);
    } catch {}
  },
  noiseAt(dur, gain, freq, q, dest, t) {
    if (!this.ctx || !dest) return;
    try {
      const buf = this.getNoiseBuf(); if (!buf) return;
      const src = this.ctx.createBufferSource(); src.buffer = buf;
      if (dur + 0.02 > buf.duration) src.loop = true;
      const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(Math.max(0.001, gain), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f); f.connect(g); g.connect(dest);
      src.start(t); src.stop(t + dur + 0.02);
    } catch {}
  },
  noise(dur, gain, freq, q = 1.1) {
    if (!this.ctx) return;
    this.noiseAt(dur, gain, freq, q, this.sfxG, this.ctx.currentTime);
  },
  startCharge() {
    this.unlock(); if (!this.ctx || prefs.mute) return; this.stopCharge();
    try {
      const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(620, t + 0.4);
      g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.16, t + 0.36);
      o.connect(g); g.connect(this.sfxG); o.start(t);
      this.chargeOsc = o; this.chargeGain = g;
    } catch {}
  },
  stopCharge() {
    if (this.chargeOsc) {
      const o = this.chargeOsc, g = this.chargeGain;
      this.chargeOsc = null; this.chargeGain = null;
      try {
        const t = this.ctx.currentTime;
        if (g) {
          g.gain.cancelScheduledValues(t);
          g.gain.setValueAtTime(Math.max(0.001, g.gain.value), t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.025);
        }
        o.stop(t + 0.03);
      } catch {}
    }
  },
  blip(pair, wave = 'square') {
    this.unlock(); if (!this.ctx || prefs.mute) return;
    const t = this.ctx.currentTime;
    this.tone(pair[0], 0.055, wave, 0.14, this.sfxG, t);
    this.tone(pair[1], 0.055, 'triangle', 0.12, this.sfxG, t + 0.065);
  },
  tick(pct) {
    if (!this.ctx || prefs.mute || this.ctx.state !== 'running') return;
    const now = performance.now();
    const gap = pct <= 0.15 ? 250 : 420;
    if (now - this.lastTickTs < gap) return;
    this.lastTickTs = now;
    this.tone(pct <= 0.15 ? 1180 : 940, 0.05, 'square', 0.16, this.sfxG, this.ctx.currentTime);
  },
  sfx(k) {
    this.unlock(); if (!this.ctx || prefs.mute) return;
    const t = this.ctx.currentTime;
    if (k === 'live') { this.noise(0.30, 0.92, 880, 0.8); this.tone(104, 0.26, 'sawtooth', 0.54, this.sfxG, t, 32); }
    else if (k === 'live2x') {
      this.noise(0.42, 1.0, 620, 0.6);
      this.tone(92, 0.34, 'sawtooth', 0.68, this.sfxG, t, 26);
      this.tone(52, 0.38, 'square', 0.42, this.sfxG, t + 0.02, 24);
      this.noise(0.09, 0.32, 1400, 1.4);
    }
    else if (k === 'blank') {
      this.noise(0.022, 0.42, 3400, 2.8);
      this.tone(420, 0.055, 'triangle', 0.24, this.sfxG, t, 180);
    }
    else if (k === 'telegraph') {
      this.noise(0.04, 0.24, 2400, 2.2);
      this.tone(240, 0.14, 'triangle', 0.14, this.sfxG, t, 460);
    }
    else if (k === 'card') this.noise(0.04, 0.24, 2400);
    else if (k === 'flip') this.noise(0.06, 0.28, 1800);
    else if (k === 'sweep') this.noise(0.18, 0.25, 1000);
    else if (k === 'rack') { this.noise(0.08, 0.36, 1200); this.tone(240, 0.07, 'square', 0.2, this.sfxG, t); }
    else if (k === 'shutter') { this.noise(0.035, 0.34, 3200); this.tone(180, 0.045, 'square', 0.24, this.sfxG, t, 90); }
    else if (k === 'clinkLive') this.tone(1720, 0.06, 'sine', 0.2, this.sfxG, t, 1280);
    else if (k === 'clinkBlank') this.tone(760, 0.05, 'triangle', 0.16, this.sfxG, t, 520);
    else if (k === 'corrupt') { this.tone(220, 0.08, 'sawtooth', 0.3, this.sfxG, t, 110); this.tone(680, 0.08, 'square', 0.26, this.sfxG, t + 0.07, 190); }
    else if (k === 'item_scan') { this.tone(880, 0.08, 'sine', 0.22, this.sfxG, t, 1320); this.tone(1320, 0.10, 'sine', 0.16, this.sfxG, t + 0.06, 1760); }
    else if (k === 'item_flip') { this.tone(360, 0.11, 'triangle', 0.24, this.sfxG, t, 740); this.tone(740, 0.08, 'triangle', 0.18, this.sfxG, t + 0.07, 290); }
    else if (k === 'item_cuff') { this.noise(0.04, 0.36, 2600, 2.5); this.tone(1200, 0.04, 'square', 0.18, this.sfxG, t + 0.05, 860); }
    else if (k === 'item_saw') { this.tone(160, 0.18, 'sawtooth', 0.30, this.sfxG, t, 310); this.noise(0.16, 0.28, 1700, 1.5); }
    else if (k === 'item_smoke') { this.noise(0.28, 0.22, 650, 0.9); this.tone(300, 0.14, 'sine', 0.14, this.sfxG, t, 520); }
    else if (k === 'item_steal') { this.tone(660, 0.06, 'square', 0.2, this.sfxG, t, 980); this.tone(980, 0.07, 'square', 0.2, this.sfxG, t + 0.05, 420); }
    else if (k === 'item_decoy') { this.tone(240, 0.09, 'sawtooth', 0.22, this.sfxG, t, 120); this.noise(0.07, 0.26, 3000, 2.0); }
    else if (k === 'chargeClick') { this.noise(0.018, 0.28, 3200, 3.0); this.tone(520, 0.03, 'square', 0.14, this.sfxG, t, 280); }
    else if (k === 'overload') { this.tone(180, 0.24, 'sawtooth', 0.42, this.sfxG, t, 760); this.tone(920, 0.18, 'square', 0.24, this.sfxG, t + 0.08, 120); this.noise(0.22, 0.45, 2200, 1.4); }
    else if (k === 'thunder') this.noise(0.85, 0.42, 190, 0.5);
    else if (k === 'win') { this.tone(262, 0.2, 'triangle', 0.3, this.sfxG, t); this.tone(392, 0.32, 'triangle', 0.3, this.sfxG, t + 0.15); }
    else if (k === 'lose') { this.tone(220, 0.22, 'sawtooth', 0.26, this.sfxG, t); this.tone(147, 0.34, 'sawtooth', 0.26, this.sfxG, t + 0.16); }
    else this.tone(560, 0.04, 'triangle', 0.2, this.sfxG, t);
  }
};
