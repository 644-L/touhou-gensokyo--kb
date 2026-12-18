'use strict';

// 程序化合成交互音效：支持「和纸古筝 / 清脆木琴 / 灵动气泡 / 静音」与音量调节，无外部音频依赖
window.CardsAudio = (() => {
  let ctx = null;
  let master = null;
  let style = 'paper'; // paper | marimba | bubble | off
  let volume = 80; // 0..100
  let lastTickAt = 0;
  let lastHoverAt = 0;

  function ensure() {
    if (style === 'off' || volume <= 0) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.004;
      comp.release.value = 0.14;
      master = ctx.createGain();
      master.gain.value = volume / 100;
      master.connect(comp).connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (master) master.gain.value = volume / 100;
    return ctx;
  }

  function noiseBurst(c, duration, freq, q, gainPeak, delay = 0) {
    const t0 = c.currentTime + delay;
    const len = Math.max(1, Math.floor(c.sampleRate * duration));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin(Math.min(1, i / (len * 0.15)) * (Math.PI / 2)) * Math.exp(-i / (len * 0.42));
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, t0);
    filter.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter).connect(g).connect(master);
    src.start(t0);
  }

  function tone(c, freq, duration, type, gainPeak, delay = 0, slideTo = null) {
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + duration);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gainPeak, t0 + Math.min(0.014, duration * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(g).connect(master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.03);
  }

  function playMarimba(c, pitch = 1, gainScale = 1) {
    const base = (560 + Math.random() * 80) * pitch;
    [1, 2, 3.2].forEach((mult, i) => {
      tone(c, base * mult, 0.19 / (i * 0.7 + 1), 'sine', (0.38 / (i + 1)) * gainScale, 0);
    });
  }

  function playBubble(c, pitch = 1, gainScale = 1) {
    tone(c, 420 * pitch, 0.095, 'sine', 0.44 * gainScale, 0, 1480 * pitch);
    tone(c, 840 * pitch, 0.055, 'sine', 0.2 * gainScale, 0, 2060 * pitch);
  }

  return {
    isEnabled: () => style !== 'off' && volume > 0,
    getStyle: () => style,
    getVolume: () => volume,
    setStyle(next) {
      if (['paper', 'marimba', 'bubble', 'off'].includes(next)) style = next;
    },
    setVolume(v) {
      volume = Math.max(0, Math.min(100, Number(v) || 0));
      if (master) master.gain.value = volume / 100;
    },
    setEnabled(val) {
      if (val) {
        if (style === 'off') style = 'paper';
        if (volume <= 0) volume = 80;
      } else {
        style = 'off';
      }
    },
    // 阵列扫卡轻音（随鼠标横向位置微调音高）
    hover(pitch = 1) {
      const c = ensure();
      if (!c) return;
      const now = performance.now();
      if (now - lastHoverAt < 55) return;
      lastHoverAt = now;
      if (style === 'marimba') {
        playMarimba(c, pitch, 0.78);
      } else if (style === 'bubble') {
        playBubble(c, pitch, 0.72);
      } else {
        noiseBurst(c, 0.042, 2200 * pitch, 2.0, 0.14);
        tone(c, 660 * pitch, 0.11, 'sine', 0.14, 0);
      }
    },
    // 拨牌/惯性滑行音（速度越快越清脆利落）
    tick(speed = 0) {
      const c = ensure();
      if (!c) return;
      const now = performance.now();
      if (now - lastTickAt < 30) return;
      lastTickAt = now;
      const intensity = Math.min(1, Math.abs(speed) / 0.85);
      const pitch = 0.96 + intensity * 0.24;
      if (style === 'marimba') {
        playMarimba(c, pitch, 0.85);
      } else if (style === 'bubble') {
        playBubble(c, pitch, 0.82);
      } else {
        const freq = 1750 + intensity * 1250;
        const dur = 0.062 - intensity * 0.022;
        const gain = 0.24 + intensity * 0.1;
        noiseBurst(c, dur, freq, 1.7 + intensity * 0.6, gain);
        tone(c, 680 + intensity * 320, 0.045, 'triangle', 0.085 + intensity * 0.04, 0, 480 + intensity * 180);
      }
    },
    draw() {
      const c = ensure();
      if (!c) return;
      if (style === 'marimba') {
        playMarimba(c, 1.0, 0.48);
        setTimeout(() => { if (ctx) playMarimba(ctx, 1.25, 0.38); }, 65);
        return;
      }
      if (style === 'bubble') {
        playBubble(c, 1.05, 0.48);
        return;
      }
      noiseBurst(c, 0.16, 1350, 1.5, 0.13);
      tone(c, 587.33, 0.42, 'sine', 0.095, 0.015);
      tone(c, 880.0, 0.52, 'sine', 0.075, 0.07);
      tone(c, 1174.66, 0.58, 'sine', 0.048, 0.13);
    },
    flip() {
      const c = ensure();
      if (!c) return;
      noiseBurst(c, 0.24, 980, 1.1, 0.32, 0);
      noiseBurst(c, 0.18, 1650, 1.5, 0.16, 0.11);
      tone(c, 392.0, 0.34, 'sine', 0.13, 0.03, 523.25);
    },
    seal() {
      const c = ensure();
      if (!c) return;
      tone(c, 185, 0.16, 'triangle', 0.32, 0, 130);
      tone(c, 523.25, 0.52, 'sine', 0.22, 0.035);
      tone(c, 783.99, 0.72, 'sine', 0.17, 0.085);
      tone(c, 1046.5, 0.8, 'triangle', 0.11, 0.14);
    },
    fortune() {
      const c = ensure();
      if (!c) return;
      const notes = [523.25, 587.33, 783.99, 1046.5, 1174.66];
      notes.forEach((f, idx) => tone(c, f, 0.75, idx % 2 === 0 ? 'triangle' : 'sine', 0.2, idx * 0.085));
    },
  };
})();
