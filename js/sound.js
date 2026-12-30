// CircuitBreaker: every sound is made here, in the browser; there are no recordings. The hum is the rail: it climbs
// with the danger and goes silent just before the lever tells the truth.
'use strict';
const Sound = {
  on: true, ac: null, out: null, hum: null, rail: 1, humming: false,
  start() {
    if (this.ac) { if (this.on && !document.hidden) this.ac.resume(); return; }
    try {
      const ac = this.ac = new (window.AudioContext || window.webkitAudioContext)();
      this.out = ac.createDynamicsCompressor(); this.master = ac.createGain(); this.master.gain.value = this.on ? Prefs.vol : 0; this.out.connect(this.master).connect(ac.destination);
      const f = this.humF = ac.createBiquadFilter(), g = this.humG = ac.createGain(); f.type = 'lowpass'; f.frequency.value = 260; g.gain.value = 0;
      this.hum = [['sawtooth', 50, 0.5], ['sawtooth', 50.4, 0.5], ['sine', 100, 0.8]].map(([t, hz, v]) => { const o = ac.createOscillator(), a = ac.createGain(); o.type = t; o.frequency.value = hz; a.gain.value = v; o.connect(a).connect(f); o.start(); return [o, hz]; });
      f.connect(g).connect(this.out); Music.start(ac, this.out);
    } catch { this.ac = null; }
  },
  set(on) { this.on = on; if (this.ac) { this.level(); if (on) this.ac.resume(); } },
  level() { if (this.ac) this.master.gain.setTargetAtTime(this.on ? Prefs.vol : 0, this.ac.currentTime, 0.02); },
  preview(rest) { this.setHum(3); clearTimeout(this.shown); this.shown = setTimeout(rest, 900); }, // lets you hear the hum while you set it; rest() puts it back
  setHum(rail, on = true) {
    this.rail = rail; Music.mood(rail); if (!this.ac) return;
    const t = this.ac.currentTime, k = 1 + (rail - 1) * 0.19;
    for (const [o, hz] of this.hum) o.frequency.setTargetAtTime(hz * k, t, 0.15);
    this.humF.frequency.setTargetAtTime(180 + rail * 90, t, 0.2);
    this.humG.gain.setTargetAtTime(on ? (0.018 + rail * 0.012) * Prefs.hum : 0, t, on ? 0.25 : 0.015);
  },
  noise(len, type, hz, q, vol, when = 0) {
    const ac = this.ac; if (!ac) return;
    const b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = type; f.frequency.value = hz; f.Q.value = q; g.gain.value = vol;
    s.connect(f).connect(g).connect(this.out); s.start(ac.currentTime + when);
  },
  tone(hz, to, len, vol, type = 'sine', when = 0) {
    const ac = this.ac; if (!ac) return;
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + when; o.type = type; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(this.out); o.start(t); o.stop(t + len + 0.02);
  },
  clunk() { this.tone(150, 55, 0.14, 0.5, 'triangle'); this.noise(0.05, 'bandpass', 2400, 3, 0.7); this.noise(0.12, 'bandpass', 700, 2, 0.5, 0.03); },
  tick() { this.noise(0.025, 'highpass', 3000, 1, 0.18); },
  use() { this.tone(330, 660, 0.16, 0.16, 'triangle'); this.tone(495, 990, 0.2, 0.1, 'triangle', 0.07); },
  // Lightning: a body blow, a long tail of noise, and crackle in short random bursts.
  hit(dmg, onMe) {
    const v = Math.min(1, 0.5 + dmg * 0.12), len = 0.5 + dmg * 0.14;
    this.noise(0.09, 'highpass', 1800, 0.7, v); this.noise(len, 'lowpass', 4200, 0.8, v); this.tone(onMe ? 84 : 130, 28, len, v, 'sawtooth'); this.tone(47, 40, len + 0.3, v * 0.8, 'square');
    for (let t = 0; t < len; t += 0.02 + Math.random() * 0.06) this.noise(0.02 + Math.random() * 0.03, 'bandpass', 2500 + Math.random() * 5000, 4, v * (0.9 - t / len * 0.6), t);
    if (onMe) this.tone(2900, 2850, 1.6, 0.045, 'sine', 0.3); // ears ringing
  },
  heart(n = 1) { for (let i = 0; i < n; i++) { this.tone(62, 38, 0.13, 0.7, 'sine', i * 0.62); this.tone(54, 34, 0.12, 0.5, 'sine', i * 0.62 + 0.17); } },
  // The wait before the lever: a filament that sings higher and higher. At danger 5 it takes its time.
  charge(len) { this.tone(90, 340, len, 0.09, 'sine'); this.tone(1400, 3100, len, 0.02, 'sine', 0.1); this.tone(45, 52, len, 0.3, 'triangle'); },
  clang(hz = 180, vol = 0.4, when = 0) { [[1, 1], [2.76, 0.6], [5.4, 0.35], [8.9, 0.2]].forEach(([k, v]) => this.tone(hz * k, hz * k * 0.995, 1.5 / Math.sqrt(k), vol * v, 'sine', when)); this.noise(0.06, 'bandpass', 2600, 2, vol, when); },
  // How each boss comes in and how it goes out.
  boss(id, out = false) {
    if (id === 'CAGE') { if (out) { [0, 0.28, 0.5].forEach((t, i) => this.clang(150 - i * 26, 0.3, t)); this.tone(120, 30, 1.6, 0.3, 'sawtooth', 0.5); } else { this.tone(300, 60, 0.4, 0.12, 'sawtooth'); [0.42, 0.62, 0.74].forEach((t, i) => this.clang(96 + i * 14, 0.6 - i * 0.18, t)); this.tone(40, 30, 0.6, 0.8, 'sine', 0.42); } }
    else if (id === 'TWIN') { const two = out ? [[196, 98, 0.1], [207, 104, 0.95]] : [[98, 196, 0], [104, 207, 0.18]]; for (const [a, b, t] of two) { this.tone(a, b, 0.8, 0.2, 'triangle', t); this.tone(a * 1.5, b * 1.5, 0.8, 0.08, 'sine', t); if (out) this.noise(0.05, 'bandpass', 4000, 4, 0.4, t); } if (!out) this.clang(330, 0.3, 0.9); }
    else if (id === 'ARC') { if (out) { this.tone(220, 24, 2.4, 0.5, 'sawtooth'); this.tone(110, 20, 2.6, 0.5, 'square'); [1568, 2093, 2637, 3136].forEach((hz, i) => this.tone(hz, hz, 1.4, 0.03, 'sine', 1.6 + i * 0.25)); } else { this.tone(30, 220, 1.6, 0.35, 'sawtooth'); for (const t of [0.3, 0.8, 1.25]) { this.noise(0.25, 'bandpass', 3200, 2, 0.5, t); this.tone(70, 40, 0.3, 0.6, 'sine', t); } this.clang(74, 0.6, 1.6); } }
    else (out ? [2093, 1568, 1319, 1047, 784] : [784, 1047, 1319, 1568]).forEach((hz, i) => this.tone(hz, hz, 1.8, 0.05, 'sine', i * 0.3)); // NYX: only a few quiet stars
  },
  crank() { for (let i = 0; i < 7; i++) this.noise(0.03, 'bandpass', 900 + i * 90, 6, 0.55, i * 0.11); this.tone(70, 120, 0.8, 0.12, 'sawtooth'); },
  flicker() { for (const t of [0, 0.07, 0.19, 0.24, 0.4]) { this.noise(0.035, 'bandpass', 5200, 5, 0.32, t); this.tone(100, 96, 0.05, 0.16, 'square', t); } },
  again(pitch = 1) { for (const t of [0, 0.3]) { this.tone(196 * pitch, 233 * pitch, 0.12, 0.2, 'triangle', t); this.tone(233 * pitch, 196 * pitch, 0.14, 0.2, 'triangle', t + 0.12); } }, // the same two notes, twice: it has caught your habit
  glow() { this.tone(180, 420, 0.6, 0.12, 'sine'); this.tone(90, 210, 0.6, 0.14, 'triangle'); },
  speak(pitch = 1) { for (let i = 0; i < 4; i++) this.tone(210 * pitch * (0.9 + Math.random() * 0.3), 170 * pitch, 0.06, 0.09, 'square', i * 0.085); },
  dead(rail) { this.clunk(); this.tone(110 * rail, 165 * rail, 0.35, 0.16, 'triangle', 0.18); },
  blocked() { this.tone(900, 220, 0.25, 0.25, 'square'); this.noise(0.12, 'highpass', 2000, 1, 0.4); },
  end(won) { (won ? [196, 247, 294, 392] : [196, 185, 147, 98]).forEach((hz, i) => this.tone(hz, hz, won ? 0.7 : 0.9, 0.2, 'triangle', i * (won ? 0.11 : 0.2))); }
};
document.addEventListener('visibilitychange', () => { if (Sound.ac) { if (document.hidden) Sound.ac.suspend(); else if (Sound.on) Sound.ac.resume(); } });

// The music: a slow, low band made of mains hum and struck metal, in G minor because the mains hum near G. It grows with the
// danger, falls silent before the lever, and has its own volume. It is written a little ahead of time, one half beat at a time.
const Music = {
  ac: null, bus: null, next: 0, step: 0, rail: 1, quiet: false, BASS: [49, 0, 58.27, 0, 73.42, 0, 77.78, 73.42, 49, 0, 46.25, 0, 38.89, 0, 36.71, 43.65],
  start(ac, out) { this.ac = ac; this.bus = ac.createGain(); this.bus.gain.value = 0; this.bus.connect(out); this.level(); this.next = ac.currentTime + 0.3; this.step = 0; this.tick(); },
  level() { if (this.ac) this.bus.gain.setTargetAtTime(this.quiet ? 0 : Prefs.mus * 0.8, this.ac.currentTime, this.quiet ? 0.03 : 0.6); },
  mood(rail) { this.rail = rail; }, hush(on) { this.quiet = on; this.level(); },
  tick() {
    const now = this.ac.currentTime; if (Prefs.mus > 0 && Sound.on && this.ac.state === 'running') { if (this.next < now) this.next = now + 0.05; while (this.next < now + 0.9) { this.play(this.next, this.step++); this.next += 60 / (54 + this.rail * 5) / 2; } }
    setTimeout(() => this.tick(), 300);
  },
  // One struck, plucked or blown sound: partials are [times the note, loudness].
  note(t, hz, len, vol, partials, type = 'sine', attack = 0.01) { const g = this.ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len); g.connect(this.bus); for (const [k, v] of partials) { const o = this.ac.createOscillator(), a = this.ac.createGain(); o.type = type; o.frequency.value = hz * k; a.gain.value = v; o.connect(a).connect(g); o.start(t); o.stop(t + len + 0.05); } },
  hiss(t, len, hz, vol) { const ac = this.ac, b = this.air || (this.air = (() => { const x = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = x.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return x; })()), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = 1.4; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f).connect(g).connect(this.bus); s.start(t, Math.random() * 0.5, len + 0.02); },
  play(t, n) {
    const r = this.rail, i = n % 16, bar = n >> 4, b = this.BASS[(i + (bar % 4 === 3 ? 8 : 0)) % 16];
    if (b) this.note(t, b, 1.1, 0.3, [[1, 1], [2, 0.45], [3, 0.12]], 'triangle'); // a plucked cable
    if (i % 4 === 2) this.hiss(t, 0.16, 5200, 0.035 + r * 0.006); // steam, where a brush would be
    if (i === 0 && bar % 2 === 0) for (const k of [2, 2.378, 3]) this.note(t, 49 * k, 6, 0.028, [[1, 1], [1.004, 0.8], [2, 0.3]], 'sawtooth', 2.2); // the transformer breathes a minor chord
    if ((n * 7 + bar * 5) % 23 === 0) this.note(t, [392, 466.2, 311.1, 587.3][bar % 4], 2.6, 0.035, [[1, 1], [2.76, 0.5], [5.4, 0.25]]); // a far pipe
    if (r > 1 && i % 8 === 4) this.note(t, 98, 0.7, 0.05 + r * 0.012, [[1, 1], [2.76, 0.7], [5.4, 0.5], [8.9, 0.3]]); // struck metal
    if (r > 2) this.note(t, 49, 0.2, 0.1 + r * 0.02, [[1, 1], [2, 0.6]], 'square'); // a pulse
    if (r > 3 && i % 2) { this.hiss(t, 0.05, 7600, 0.05); this.note(t, 98, 0.18, 0.035, [[1, 1], [1.06, 1]], 'sawtooth'); }
    if (r > 4 && i % 4 === 0) this.note(t, 783.9, 0.9, 0.03, [[1, 1], [1.06, 0.9]], 'sine', 0.2); // two filaments that do not agree
  }
};
