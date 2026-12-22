// CircuitBreaker: all sound, made in the browser. The hum is the rail: it climbs with the load and goes
// silent just before the current runs. Only the electric crackle is a recording (assets/sfx/CREDITS.md).
'use strict';
const Sound = {
  on: true, ac: null, out: null, hum: null, zapBuf: null, rail: 1, humming: false,
  start() {
    if (this.ac) { if (this.on && !document.hidden) this.ac.resume(); return; }
    try {
      const ac = this.ac = new (window.AudioContext || window.webkitAudioContext)();
      this.out = ac.createDynamicsCompressor(); this.master = ac.createGain(); this.master.gain.value = this.on ? 1 : 0; this.out.connect(this.master).connect(ac.destination);
      const f = this.humF = ac.createBiquadFilter(), g = this.humG = ac.createGain(); f.type = 'lowpass'; f.frequency.value = 260; g.gain.value = 0;
      this.hum = [['sawtooth', 50, 0.5], ['sawtooth', 50.4, 0.5], ['sine', 100, 0.8]].map(([t, hz, v]) => { const o = ac.createOscillator(), a = ac.createGain(); o.type = t; o.frequency.value = hz; a.gain.value = v; o.connect(a).connect(f); o.start(); return [o, hz]; });
      f.connect(g).connect(this.out);
      fetch('./assets/sfx/zap.mp3').then((r) => r.arrayBuffer()).then((b) => ac.decodeAudioData(b)).then((b) => { this.zapBuf = b; }).catch(() => { /* the made crackle is enough */ });
    } catch { this.ac = null; }
  },
  set(on) { this.on = on; if (this.ac) { this.master.gain.setTargetAtTime(on ? 1 : 0, this.ac.currentTime, 0.02); if (on) this.ac.resume(); } },
  setHum(rail, on = true) {
    this.rail = rail; if (!this.ac) return;
    const t = this.ac.currentTime, k = 1 + (rail - 1) * 0.19;
    for (const [o, hz] of this.hum) o.frequency.setTargetAtTime(hz * k, t, 0.15);
    this.humF.frequency.setTargetAtTime(180 + rail * 90, t, 0.2);
    this.humG.gain.setTargetAtTime(on ? 0.018 + rail * 0.012 : 0, t, on ? 0.25 : 0.015);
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
  hit(dmg, onMe) {
    const v = Math.min(1, 0.45 + dmg * 0.18);
    this.noise(0.35 + dmg * 0.12, 'lowpass', 5200, 1, v); this.tone(onMe ? 90 : 140, 32, 0.4 + dmg * 0.1, v, 'sawtooth');
    if (this.ac && this.zapBuf) { const s = this.ac.createBufferSource(), g = this.ac.createGain(); s.buffer = this.zapBuf; g.gain.value = v; s.connect(g).connect(this.out); s.start(); }
  },
  blocked() { this.tone(900, 220, 0.25, 0.25, 'square'); this.noise(0.12, 'highpass', 2000, 1, 0.4); },
  end(won) { (won ? [196, 247, 294, 392] : [196, 185, 147, 98]).forEach((hz, i) => this.tone(hz, hz, won ? 0.7 : 0.9, 0.2, 'triangle', i * (won ? 0.11 : 0.2))); }
};
document.addEventListener('visibilitychange', () => { if (Sound.ac) { if (document.hidden) Sound.ac.suspend(); else if (Sound.on) Sound.ac.resume(); } });
