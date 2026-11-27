/* 백팩 포지 택틱스 — 사운드 */
(function (global) {
  'use strict';
  const PF = global.PF;
  let ctx = null, enabled = true;

  function ac() {
    if (!ctx) {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, gainV, slideTo) {
    const c = ac(); if (!c || !enabled) return;
    const t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gainV || 0.08, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, gainV, filt) {
    const c = ac(); if (!c || !enabled) return;
    const n = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, n, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.2);
    const src = c.createBufferSource(); src.buffer = buf;
    const g = c.createGain(); g.gain.value = gainV || 0.12;
    const bq = c.createBiquadFilter(); bq.type = 'bandpass'; bq.frequency.value = filt || 900; bq.Q.value = 0.9;
    src.connect(bq); bq.connect(g); g.connect(c.destination);
    src.start();
  }
  const SFX = {
    ui: () => tone(520, 0.06, 'triangle', 0.05, 480),
    coin: () => { tone(880, 0.07, 'triangle', 0.07); setTimeout(() => tone(1320, 0.09, 'triangle', 0.05), 55); },
    buy: () => { tone(620, 0.08, 'square', 0.05); setTimeout(() => tone(930, 0.12, 'triangle', 0.06), 70); },
    hit: () => { noise(0.13, 0.10, 700); tone(140, 0.09, 'sawtooth', 0.05, 90); },
    crit: () => { noise(0.2, 0.16, 1200); tone(320, 0.16, 'sawtooth', 0.09, 120); },
    heal: () => { tone(520, 0.18, 'sine', 0.06, 780); },
    status: () => tone(220, 0.12, 'triangle', 0.04, 160),
    forge: () => { noise(0.3, 0.14, 500); tone(180, 0.3, 'sawtooth', 0.07, 520); setTimeout(() => tone(720, 0.25, 'sine', 0.06, 1180), 120); },
    win: () => { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.06), i * 90)); },
    lose: () => { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'sine', 0.06), i * 140)); },
    error: () => tone(160, 0.12, 'square', 0.05, 120)
  };

  PF.audio = {
    play(name) { try { (SFX[name] || SFX.ui)(); } catch (e) {} },
    unlock() { ac(); },
    setEnabled(v) { enabled = !!v; },
    isEnabled() { return enabled; }
  };
})(window);
