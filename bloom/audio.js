'use strict';
// Procedural Web Audio soundscape & interaction synth for Bloom (zero external assets).
const BloomAudio = (() => {
  const SCALE = [293.66, 329.63, 349.23, 440.0, 466.16, 587.33, 659.25, 698.46, 880.0, 1174.66];
  const CRYSTAL = [523.25, 587.33, 659.25, 783.99, 987.77, 1046.5, 1174.66, 1318.51];
  let ctx = null, master = null, dry = null, wet = null, rev = null;
  let noiseBuf = null;
  let ambGain = null, ambNodes = [];
  let volume = 1, enabled = false, currentAct = 'flower', lastStroke = 0, lastTickSec = -1;

  function ensure() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.0001;
      master.connect(ctx.destination);

      dry = ctx.createGain();
      dry.gain.value = 0.72;
      dry.connect(master);

      // Synthesized stereo lush hall impulse response (~2.4s tail)
      const len = Math.floor(ctx.sampleRate * 2.4);
      const ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          const decay = Math.pow(1 - i / len, 2.7);
          d[i] = (Math.random() * 2 - 1) * decay * 0.48;
        }
      }
      rev = ctx.createConvolver();
      rev.buffer = ir;
      wet = ctx.createGain();
      wet.gain.value = 0.42;
      rev.connect(wet);
      wet.connect(master);

      // Reusable 2s pink-ish noise buffer
      const nLen = ctx.sampleRate * 2;
      noiseBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
      const nd = noiseBuf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < nLen; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        nd[i] = (b0 + b1 + b2 + w * 0.12) * 0.6;
      }
      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  function stopAmbient() {
    if (!ctx) return;
    const now = ctx.currentTime;
    if (ambGain) {
      try {
        ambGain.gain.cancelScheduledValues(now);
        ambGain.gain.setTargetAtTime(0.0001, now, 0.16);
      } catch {}
    }
    const old = ambNodes;
    ambNodes = [];
    setTimeout(() => {
      for (const n of old) {
        try { if (n.stop) n.stop(); } catch {}
        try { n.disconnect(); } catch {}
      }
    }, 650);
  }

  function startAmbient(act) {
    if (!ctx || !enabled) return;
    stopAmbient();
    const now = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.setTargetAtTime(0.24, now + 0.05, 0.55);
    g.connect(dry);
    g.connect(rev);
    ambGain = g;
    const nodes = [g];

    if (act === 'flower' || act === 'butterfly') {
      // Warm silk drone (D2 + A2 + soft high harmonic)
      for (const [freq, type, vol] of [[73.42, 'sine', 0.24], [110.0, 'triangle', 0.11], [220.0, 'sine', 0.05]]) {
        const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), og = ctx.createGain();
        o.type = type; o.frequency.value = freq;
        f.type = 'lowpass'; f.frequency.value = 340;
        og.gain.value = vol;
        o.connect(f); f.connect(og); og.connect(g);
        o.start(now);
        nodes.push(o, f, og);
      }
    } else if (act === 'rift' || act === 'mirror') {
      // Ethereal star-stream wind + shimmering fifth
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf; src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 2.4;
      const ng = ctx.createGain(); ng.gain.value = 0.22;
      src.connect(bp); bp.connect(ng); ng.connect(g);
      src.start(now);
      nodes.push(src, bp, ng);
      ambNodes._filter = bp;
      for (const [freq, vol] of [[146.83, 0.14], [220.0, 0.09]]) {
        const o = ctx.createOscillator(), og = ctx.createGain();
        o.type = 'sine'; o.frequency.value = freq; og.gain.value = vol;
        o.connect(og); og.connect(g); o.start(now);
        nodes.push(o, og);
      }
    } else if (act === 'collapse') {
      // Deep gravitational hum with slow beating
      for (const [freq, vol] of [[55.0, 0.3], [56.2, 0.22], [110.0, 0.08]]) {
        const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), og = ctx.createGain();
        o.type = 'sine'; o.frequency.value = freq;
        f.type = 'lowpass'; f.frequency.value = 180;
        og.gain.value = vol;
        o.connect(f); f.connect(og); og.connect(g);
        o.start(now);
        nodes.push(o, f, og);
      }
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf; src.loop = true;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160;
      const ng = ctx.createGain(); ng.gain.value = 0.18;
      src.connect(lp); lp.connect(ng); ng.connect(g);
      src.start(now);
      nodes.push(src, lp, ng);
    } else if (act === 'glass') {
      // Cool crystal pad (F#3 + C#4 + A4)
      for (const [freq, vol] of [[185.0, 0.11], [277.18, 0.08], [440.0, 0.04]]) {
        const o = ctx.createOscillator(), og = ctx.createGain();
        o.type = 'sine'; o.frequency.value = freq; og.gain.value = vol;
        o.connect(og); og.connect(g); o.start(now);
        nodes.push(o, og);
      }
    }
    ambNodes = nodes;
  }

  function chime(freq, dur = 1.4, vol = 0.18, type = 'triangle', detune = 0) {
    if (!ctx || !enabled || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator(), o2 = ctx.createOscillator();
    const g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = type; o.frequency.setValueAtTime(freq, now); o.detune.value = detune;
    o2.type = 'sine'; o2.frequency.setValueAtTime(freq * 2, now);
    f.type = 'lowpass'; f.frequency.setValueAtTime(Math.min(6200, freq * 5.2), now);
    f.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.3), now + dur);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    const g2 = ctx.createGain(); g2.gain.value = 0.25;
    o.connect(f); o2.connect(g2); g2.connect(f);
    f.connect(g); g.connect(dry); g.connect(rev);
    o.start(now); o2.start(now);
    o.stop(now + dur + 0.06); o2.stop(now + dur + 0.06);
  }

  function setEnabled(on) {
    enabled = Boolean(on);
    if (enabled) {
      if (!ensure()) { enabled = false; return false; }
      unlock();
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(0.75 * volume, now, 0.12);
      startAmbient(currentAct);
      chime(587.33, 1.3, 0.14, 'sine');
      setTimeout(() => chime(880.0, 1.5, 0.1, 'sine'), 85);
    } else if (ctx) {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(0, now, 0.03);
      stopAmbient();
    }
    return enabled;
  }

  function unlock() {
    if (enabled && ctx && !document.hidden && ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  function setAct(act) {
    currentAct = act;
    lastTickSec = -1;
    if (enabled && ctx) startAmbient(act);
  }

  function stroke(nx, ny, speed) {
    if (!enabled || !ctx || ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - lastStroke < 95 || speed < 10) return;
    lastStroke = nowMs;
    if (currentAct === 'flower' || currentAct === 'butterfly') {
      const idx = Math.floor(Math.max(0, Math.min(0.999, 1 - ny)) * SCALE.length);
      chime(SCALE[idx], 1.1, Math.min(0.11, 0.035 + speed * 0.0012), 'triangle', (nx - 0.5) * 14);
    } else if (currentAct === 'rift' || currentAct === 'mirror') {
      const idx = Math.floor(Math.max(0, Math.min(0.999, nx)) * CRYSTAL.length);
      chime(CRYSTAL[idx], 0.85, Math.min(0.085, 0.025 + speed * 0.001), 'sine');
    } else if (currentAct === 'glass') {
      const idx = Math.floor(Math.max(0, Math.min(0.999, nx)) * CRYSTAL.length);
      chime(CRYSTAL[idx] * 1.5, 0.5, 0.045, 'sine');
    }
  }

  function pulse(act, nx = 0.5, ny = 0.5) {
    if (!enabled || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (act === 'butterfly') {
      chime(659.25, 1.6, .09, 'sine');
      chime(987.77, 2.1, .075, 'sine');
    } else if (act === 'flower') {
      const base = Math.floor(Math.max(0, Math.min(0.99, 1 - ny)) * (SCALE.length - 3));
      chime(SCALE[base], 1.8, 0.16, 'triangle');
      setTimeout(() => chime(SCALE[base + 2], 1.6, 0.12, 'sine'), 55);
      setTimeout(() => chime(SCALE[base + 3], 1.9, 0.09, 'sine'), 120);
    } else if (act === 'rift' || act === 'mirror') {
      const f = CRYSTAL[Math.floor(Math.random() * 4)];
      chime(f, 1.5, 0.13, 'sine');
      chime(f * 1.5, 1.7, 0.09, 'triangle', 6);
    } else if (act === 'collapse') {
      // Gravity plunge / meteor capture
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(220 + (1 - ny) * 140, now);
      o.frequency.exponentialRampToValueAtTime(52, now + 0.75);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
      o.connect(g); g.connect(dry); g.connect(rev);
      o.start(now); o.stop(now + 0.9);
      chime(659.25 + nx * 220, 0.9, 0.07, 'sine');
    } else if (act === 'boom') {
      // Shockwave detonation
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(140, now);
      o.frequency.exponentialRampToValueAtTime(34, now + 1.2);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.36, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);
      o.connect(g); g.connect(dry); g.connect(rev);
      o.start(now); o.stop(now + 1.5);
      const src = ctx.createBufferSource(); src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1800, now); bp.frequency.exponentialRampToValueAtTime(220, now + 0.9);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.24, now); ng.gain.exponentialRampToValueAtTime(0.0001, now + 1.0);
      src.connect(bp); bp.connect(ng); ng.connect(rev);
      src.start(now); src.stop(now + 1.05);
      chime(1046.5, 1.8, 0.11, 'sine');
      setTimeout(() => chime(1318.5, 1.6, 0.08, 'sine'), 70);
    } else if (act === 'crack') {
      // Sharp crystalline fracture snap + brief vacuum hush for 0.5s freeze
      const src = ctx.createBufferSource(); src.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3800;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.32, now); ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      src.connect(hp); hp.connect(ng); ng.connect(dry); ng.connect(rev);
      src.start(now); src.stop(now + 0.16);
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(220, now); o.frequency.exponentialRampToValueAtTime(58, now + 0.42);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);
      o.connect(g); g.connect(dry);
      o.start(now); o.stop(now + 0.48);
      chime(1567.98, 0.48, 0.12, 'sine');
      setTimeout(() => chime(2093.0, 0.35, 0.08, 'sine'), 70);
    } else if (act === 'shatter') {
      // Crisp crystalline glass shatter cluster + sub impact
      const sub = ctx.createOscillator(), sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(150, now); sub.frequency.exponentialRampToValueAtTime(36, now + 0.55);
      sg.gain.setValueAtTime(0.0001, now);
      sg.gain.linearRampToValueAtTime(0.3, now + 0.012);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
      sub.connect(sg); sg.connect(dry);
      sub.start(now); sub.stop(now + 0.65);
      const src = ctx.createBufferSource(); src.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2400;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.32, now); ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      src.connect(hp); hp.connect(ng); ng.connect(dry); ng.connect(rev);
      src.start(now); src.stop(now + 0.32);
      for (let i = 0; i < 8; i++) {
        const delay = i * 18 + Math.random() * 14;
        const freq = CRYSTAL[(i + Math.floor(nx * 5)) % CRYSTAL.length] * (i % 2 ? 2 : 1.5);
        setTimeout(() => chime(freq, 0.7 + Math.random() * 0.65, 0.105, 'sine', (Math.random() - 0.5) * 40), delay);
      }
    } else if (act === 'timestop') {
      // Iconic time-stop pitch drop + metallic ring
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sawtooth';
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1600, now); lp.frequency.exponentialRampToValueAtTime(120, now + 0.55);
      o.frequency.setValueAtTime(320, now); o.frequency.exponentialRampToValueAtTime(42, now + 0.55);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
      o.connect(lp); lp.connect(g); g.connect(dry); g.connect(rev);
      o.start(now); o.stop(now + 0.78);
      chime(1318.5, 0.9, 0.09, 'sine');
    } else if (act === 'release') {
      // Grand release burst: sub impact + shimmering cascade
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(180, now); o.frequency.exponentialRampToValueAtTime(38, now + 0.9);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.32, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);
      o.connect(g); g.connect(dry); g.connect(rev);
      o.start(now); o.stop(now + 1.1);
      for (let i = 0; i < 5; i++) {
        setTimeout(() => chime(CRYSTAL[(i * 2) % CRYSTAL.length] * 1.5, 1.1, 0.085, 'sine'), i * 35);
      }
    }
  }

  function tick(t, playing, speed) {
    if (!enabled || !ctx || ctx.state !== 'running') return;
    if (currentAct === 'glass' && playing && (t < 3.4 || t > 18.5)) {
      const sec = Math.floor(t * 2);
      if (sec !== lastTickSec) {
        lastTickSec = sec;
        const now = ctx.currentTime;
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(sec % 2 ? 1420 : 1080, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.045, now + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
        o.connect(g); g.connect(dry);
        o.start(now); o.stop(now + 0.06);
      }
    }
  }

  // Retry inside a gesture if the browser suspended the initial audio context.
  for (const event of ['pointerdown', 'pointerup', 'keydown', 'click']) {
    document.addEventListener(event, e => {
      if (e.target.closest?.('#sound') || e.key?.toLowerCase() === 'm') return;
      unlock();
    }, true);
  }
  document.addEventListener('visibilitychange', () => {
    if (!ctx || !enabled) return;
    if (document.hidden) ctx.suspend().catch(() => {});
    else unlock();
  });

  return {
    get enabled() { return enabled; },
    get volume() { return volume; },
    setVolume(value) {
      volume = value;
      if (ctx && enabled) master.gain.setTargetAtTime(.75 * volume, ctx.currentTime, .04);
    },
    setEnabled,
    unlock,
    setAct,
    stroke,
    pulse,
    tick,
    chime
  };
})();
