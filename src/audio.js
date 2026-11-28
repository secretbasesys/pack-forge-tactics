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
    zap: () => { noise(0.09, 0.12, 2600); tone(1400, 0.1, 'square', 0.05, 420); },
    potion: () => { tone(300, 0.16, 'sine', 0.05, 640); setTimeout(() => tone(720, 0.14, 'triangle', 0.04, 980), 90); },
    arcane: () => { noise(0.12, 0.07, 1800); tone(660, 0.22, 'sawtooth', 0.045, 1500); setTimeout(() => tone(990, 0.18, 'sine', 0.04, 1800), 60); },
    whoosh: () => noise(0.09, 0.05, 1400),
    boss: () => { tone(62, 0.9, 'sawtooth', 0.07, 44); noise(0.5, 0.07, 220); },
    roar: () => { tone(46, 0.8, 'sawtooth', 0.09, 32); noise(0.42, 0.09, 180); setTimeout(() => tone(70, 0.55, 'sawtooth', 0.06, 46), 130); },
    relic: () => { [660, 880, 1100].forEach((f, i) => setTimeout(() => tone(f, 0.24, 'triangle', 0.05, f * 1.2), i * 80)); },
    win: () => { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.06), i * 90)); },
    lose: () => { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'sine', 0.06), i * 140)); },
    error: () => tone(160, 0.12, 'square', 0.05, 120)
  };

  /* ── 배경 앰비언트 ─────────────────────────────── */
  const amb = { kind: null, timer: null, step: 0 };
  function stopAmbient() {
    if (amb.timer) clearInterval(amb.timer);
    amb.timer = null; amb.kind = null;
  }
  function startAmbient(kind) {
    if (!enabled || !kind) { stopAmbient(); return; }
    if (amb.kind === kind && amb.timer) return;
    stopAmbient();
    amb.kind = kind; amb.step = 0;
    const battle = kind === 'battle';
    const tick = () => {
      if (!enabled || amb.kind !== kind) return;
      amb.step++;
      if (battle) {
        tone(55, 1.9, 'sine', 0.020);
        tone(82.4, 1.5, 'triangle', 0.010);
        if (amb.step % 3 === 0) noise(0.18, 0.012, 320);
        if (Math.random() < 0.4) tone(1180 + Math.random() * 500, 0.05, 'triangle', 0.006);
      } else {
        tone(49, 2.6, 'sine', 0.016);
        tone(73.4, 2.2, 'sine', 0.008);
        if (amb.step % 2 === 0) { noise(0.06, 0.016, 2100); tone(1650, 0.07, 'triangle', 0.008, 1380); }
        if (Math.random() < 0.3) noise(0.22, 0.010, 500);
      }
    };
    amb.timer = setInterval(tick, battle ? 2600 : 3400);
    tick();
  }

  PF.audio = {
    play(name) { try { (SFX[name] || SFX.ui)(); } catch (e) {} },
    unlock() { ac(); },
    setEnabled(v) {
      enabled = !!v;
      if (!enabled) stopAmbient();
      else if (amb.kind == null) { /* 다음 화면 전환에서 재생 */ }
    },
    isEnabled() { return enabled; },
    ambient(kind) { try { startAmbient(kind); } catch (e) {} },
    stopAmbient
  };
})(window);
