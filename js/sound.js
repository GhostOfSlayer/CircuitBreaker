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
      f.connect(g).connect(this.out);
    } catch { this.ac = null; }
  },
  set(on) { this.on = on; if (this.ac) { this.level(); if (on) this.ac.resume(); } },
  level() { if (this.ac) this.master.gain.setTargetAtTime(this.on ? Prefs.vol : 0, this.ac.currentTime, 0.02); },
  preview(rest) { this.setHum(3); clearTimeout(this.shown); this.shown = setTimeout(rest, 900); }, // lets you hear the hum while you set it; rest() puts it back
  setHum(rail, on = true) {
    this.rail = rail; if (!this.ac) return;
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
