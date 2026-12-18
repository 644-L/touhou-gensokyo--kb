'use strict';

// 百鬼绘卷 · 背景音乐引擎
// 内置 3 首原创程序化立体声循环乐曲（OfflineAudioContext 预渲染 + 温暖混响），
// 并支持导入本机音频文件（仅在本机浏览器播放，不上传）。
window.CardsBgm = (() => {
  const BUILTIN = [
    { id: 'rain-lofi', name: '暖灯微雨 · Lo-Fi', dur: 25.26, kind: 'synth', render: renderRainLofi },
    { id: 'moon-piano', name: '月下夜琴 · 钢琴', dur: 28.24, kind: 'synth', render: renderMoonPiano },
    { id: 'star-drift', name: '浮星漫游 · 星辉', dur: 28.0, kind: 'synth', render: renderStarDrift },
  ];

  const tracks = BUILTIN.map((t) => ({ ...t }));
  const bufferCache = new Map();

  let ctx = null;
  let gainNode = null;
  let synthSrc = null;
  let synthStartTime = 0;
  let synthOffset = 0;
  let htmlAudio = null;

  let curIdx = 0;
  let mode = 'loop'; // loop | seq | shuffle
  let volume = 42;   // 0..100
  let playing = false;
  let paused = false;
  let listeners = new Set();

  function notify() {
    const snap = getState();
    for (const fn of listeners) {
      try { fn(snap); } catch { /* ignore */ }
    }
  }

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      gainNode = ctx.createGain();
      gainNode.gain.value = volume / 100;
      gainNode.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function midiToHz(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  // 生成温暖木质厅堂立体声混响脉冲响应
  function makeReverbIR(offCtx, seconds = 2.4, decay = 2.6) {
    const sr = offCtx.sampleRate;
    const len = Math.floor(sr * seconds);
    const ir = offCtx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        const n = (Math.random() * 2 - 1) * env;
        lp = lp * 0.72 + n * 0.28;
        data[i] = lp;
      }
    }
    return ir;
  }

  function setupOfflineChain(durSec, wetMix = 0.28) {
    const sr = 44100;
    const off = new OfflineAudioContext(2, Math.floor(sr * durSec), sr);
    const dry = off.createGain();
    dry.gain.value = 1 - wetMix * 0.45;
    const wet = off.createGain();
    wet.gain.value = wetMix;
    const conv = off.createConvolver();
    conv.buffer = makeReverbIR(off, 2.2, 2.5);
    const comp = off.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 18;
    comp.ratio.value = 3.2;
    const master = off.createGain();
    master.gain.value = 0.92;
    // 首尾 80ms 极柔和交叉淡化，确保无缝循环零咔哒声
    master.gain.setValueAtTime(0.0001, 0);
    master.gain.linearRampToValueAtTime(0.92, 0.08);
    master.gain.setValueAtTime(0.92, durSec - 0.12);
    master.gain.linearRampToValueAtTime(0.0001, durSec);

    dry.connect(comp);
    wet.connect(conv).connect(comp);
    comp.connect(master).connect(off.destination);

    const bus = off.createGain();
    bus.connect(dry);
    bus.connect(wet);
    return { off, bus, dry };
  }

  function scheduleWarmKey(off, dest, t, midi, dur, vel = 0.18, panVal = 0, bright = 1800) {
    if (t < 0 || t >= off.length / off.sampleRate - 0.04) return;
    const hz = midiToHz(midi);
    const pan = off.createStereoPanner();
    pan.pan.value = panVal;
    const filt = off.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(Math.min(7200, hz * 3.8 + bright), t);
    filt.frequency.exponentialRampToValueAtTime(Math.max(420, hz * 1.45), t + Math.min(dur, 1.8));

    const env = off.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(vel, t + 0.016);
    env.gain.exponentialRampToValueAtTime(vel * 0.45, t + Math.min(dur * 0.42, 0.55));
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    const o1 = off.createOscillator();
    o1.type = 'triangle';
    o1.frequency.setValueAtTime(hz, t);
    const o2 = off.createOscillator();
    o2.type = 'sine';
    o2.frequency.setValueAtTime(hz * 2, t);
    const g2 = off.createGain();
    g2.gain.value = 0.24;

    o1.connect(filt);
    o2.connect(g2).connect(filt);
    filt.connect(env).connect(pan).connect(dest);
    o1.start(t);
    o2.start(t);
    o1.stop(t + dur + 0.03);
    o2.stop(t + dur + 0.03);
  }

  function schedulePluck(off, dest, t, midi, dur, vel = 0.16, panVal = 0) {
    const hz = midiToHz(midi);
    const pan = off.createStereoPanner();
    pan.pan.value = panVal;
    const filt = off.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(Math.min(5400, hz * 5.2), t);
    filt.frequency.exponentialRampToValueAtTime(Math.max(520, hz * 1.3), t + dur * 0.7);
    const env = off.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(vel, t + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    const o1 = off.createOscillator();
    o1.type = 'triangle';
    o1.frequency.value = hz;
    const o2 = off.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = hz * 3;
    const g2 = off.createGain();
    g2.gain.value = 0.14;

    o1.connect(filt);
    o2.connect(g2).connect(filt);
    filt.connect(env).connect(pan).connect(dest);
    o1.start(t);
    o2.start(t);
    o1.stop(t + dur + 0.03);
    o2.stop(t + dur + 0.03);
  }

  function schedulePad(off, dest, t, midis, dur, vel = 0.07) {
    const filt = off.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 1150;
    const env = off.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(vel, t + Math.min(1.2, dur * 0.32));
    env.gain.setValueAtTime(vel, t + Math.max(0.1, dur - 1.2));
    env.gain.linearRampToValueAtTime(0.0001, t + dur);
    filt.connect(env).connect(dest);

    midis.forEach((m, idx) => {
      const hz = midiToHz(m);
      const pan = off.createStereoPanner();
      pan.pan.value = (idx / Math.max(1, midis.length - 1) - 0.5) * 0.65;
      const oA = off.createOscillator();
      const oB = off.createOscillator();
      oA.type = 'sine';
      oB.type = 'triangle';
      oA.frequency.value = hz * 0.9985;
      oB.frequency.value = hz * 1.0015;
      const gB = off.createGain();
      gB.gain.value = 0.25;
      oA.connect(pan);
      oB.connect(gB).connect(pan);
      pan.connect(filt);
      oA.start(t);
      oB.start(t);
      oA.stop(t + dur + 0.04);
      oB.stop(t + dur + 0.04);
    });
  }

  // 曲目 1：《暖灯微雨 · Lo-Fi》（76 BPM，8 小节，松弛暖电钢 + 柔拍 + 微雨）
  async function renderRainLofi() {
    const bpm = 76;
    const beat = 60 / bpm;
    const dur = beat * 32; // 8 小节 ≈ 25.26s
    const { off, bus, dry } = setupOfflineChain(dur, 0.26);

    // 极轻窗外细雨底噪
    const rainLen = Math.floor(off.sampleRate * dur);
    const rainBuf = off.createBuffer(2, rainLen, off.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = rainBuf.getChannelData(ch);
      let b0 = 0, b1 = 0;
      for (let i = 0; i < rainLen; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.96 * b0 + w * 0.04;
        b1 = 0.85 * b1 + w * 0.15;
        d[i] = (b0 * 0.6 + b1 * 0.25) * 0.085;
      }
    }
    const rainSrc = off.createBufferSource();
    rainSrc.buffer = rainBuf;
    const rainFilt = off.createBiquadFilter();
    rainFilt.type = 'bandpass';
    rainFilt.frequency.value = 1350;
    rainFilt.Q.value = 0.7;
    rainSrc.connect(rainFilt).connect(dry);
    rainSrc.start(0);

    // 8 小节和声：Gmaj7 - F#m7 - Em9 - A13 - Dmaj9 - Bm7 - Em9 - A9sus4
    const chords = [
      { bass: 43, notes: [59, 62, 66, 69] },
      { bass: 42, notes: [57, 61, 64, 69] },
      { bass: 40, notes: [59, 62, 66, 71] },
      { bass: 45, notes: [57, 61, 64, 67] },
      { bass: 38, notes: [57, 61, 64, 66] },
      { bass: 47, notes: [57, 62, 66, 69] },
      { bass: 40, notes: [59, 62, 66, 71] },
      { bass: 45, notes: [55, 62, 64, 69] },
    ];

    chords.forEach((ch, bar) => {
      const t0 = bar * 4 * beat;
      // 暖贝斯
      scheduleWarmKey(off, dry, t0, ch.bass, beat * 3.6, 0.24, 0, 320);
      // 暖电钢和弦（微微琶音错落，带 Lo-Fi 律动）
      ch.notes.forEach((n, idx) => {
        scheduleWarmKey(off, bus, t0 + idx * 0.045, n, beat * 3.2, 0.125, (idx - 1.5) * 0.22, 1100);
      });
      // 第 3 拍柔和回弹
      ch.notes.slice(1).forEach((n, idx) => {
        scheduleWarmKey(off, bus, t0 + beat * 2.5 + idx * 0.03, n, beat * 1.4, 0.085, (idx - 1) * 0.2, 950);
      });

      // 柔和 Lo-Fi 轻拍（闷底鼓 + 轻扫沙锤）
      [0, 1.5, 2.5].forEach((bOff, k) => {
        const kt = t0 + bOff * beat;
        const ko = off.createOscillator();
        ko.type = 'sine';
        ko.frequency.setValueAtTime(108, kt);
        ko.frequency.exponentialRampToValueAtTime(42, kt + 0.14);
        const kg = off.createGain();
        kg.gain.setValueAtTime(0.0001, kt);
        kg.gain.linearRampToValueAtTime(k === 0 ? 0.22 : 0.14, kt + 0.008);
        kg.gain.exponentialRampToValueAtTime(0.0001, kt + 0.19);
        ko.connect(kg).connect(dry);
        ko.start(kt);
        ko.stop(kt + 0.21);
      });
      for (let h = 0; h < 8; h++) {
        const ht = t0 + (h * 0.5 + (h % 2 ? 0.04 : 0)) * beat;
        const hLen = Math.floor(off.sampleRate * 0.045);
        const hBuf = off.createBuffer(1, hLen, off.sampleRate);
        const hd = hBuf.getChannelData(0);
        for (let i = 0; i < hLen; i++) hd[i] = (Math.random() * 2 - 1) * Math.exp(-i / (hLen * 0.28));
        const hs = off.createBufferSource();
        hs.buffer = hBuf;
        const hf = off.createBiquadFilter();
        hf.type = 'highpass';
        hf.frequency.value = h % 4 === 2 ? 2200 : 4800;
        const hg = off.createGain();
        hg.gain.value = h % 4 === 2 ? 0.095 : 0.038;
        hs.connect(hf).connect(hg).connect(dry);
        hs.start(ht);
      }
    });

    // 轻盈和风主旋律（D 大调五声）
    const melody = [
      [1.0, 78, 1.2], [2.5, 76, 0.8], [3.5, 74, 1.0],
      [5.0, 73, 1.5], [7.0, 69, 1.2],
      [8.5, 71, 1.0], [9.5, 74, 1.2], [11.0, 76, 1.6],
      [13.0, 73, 1.8], [15.0, 74, 1.0],
      [16.5, 78, 1.2], [18.0, 81, 1.5], [20.0, 78, 1.2],
      [21.5, 76, 1.2], [23.0, 74, 1.4],
      [25.0, 71, 1.2], [26.5, 74, 1.0], [28.0, 76, 1.5],
      [30.0, 74, 1.8],
    ];
    melody.forEach(([b, m, len]) => {
      schedulePluck(off, bus, b * beat, m, len * beat * 1.15, 0.14, 0.18);
    });

    return off.startRendering();
  }

  // 曲目 2：《月下夜琴 · 钢琴》（68 BPM，8 小节，和风抒情柔音钢琴）
  async function renderMoonPiano() {
    const bpm = 68;
    const beat = 60 / bpm;
    const dur = beat * 32; // ≈ 28.24s
    const { off, bus } = setupOfflineChain(dur, 0.38);

    // 左手温柔流动分解和弦（F#m - Dmaj7 - A - E - Bm7 - F#m7 - Dmaj7 - C#sus4）
    const arps = [
      [42, 49, 54, 57, 61, 57, 54, 49],
      [38, 45, 50, 54, 57, 54, 50, 45],
      [45, 52, 57, 61, 64, 61, 57, 52],
      [40, 47, 52, 56, 59, 56, 52, 47],
      [47, 54, 59, 62, 66, 62, 59, 54],
      [42, 49, 54, 57, 61, 57, 54, 49],
      [38, 45, 50, 54, 57, 61, 57, 54],
      [49, 56, 61, 62, 66, 61, 56, 49],
    ];

    arps.forEach((barNotes, bar) => {
      const t0 = bar * 4 * beat;
      barNotes.forEach((m, idx) => {
        const vel = idx === 0 ? 0.19 : 0.125;
        scheduleWarmKey(off, bus, t0 + idx * (beat * 0.5), m, beat * 2.1, vel, -0.22 + idx * 0.04, 1500);
      });
    });

    // 右手清澈抒情夜曲旋律
    const mel = [
      [0.0, 69, 1.5], [1.5, 73, 1.0], [2.5, 76, 1.5],
      [4.0, 74, 2.0], [6.0, 73, 1.0], [7.0, 69, 1.2],
      [8.0, 71, 1.5], [9.5, 73, 1.0], [10.5, 76, 1.5],
      [12.0, 75, 2.2], [14.5, 71, 1.5],
      [16.0, 74, 1.5], [17.5, 78, 1.0], [18.5, 81, 1.5],
      [20.0, 76, 2.0], [22.0, 73, 1.0], [23.0, 74, 1.2],
      [24.0, 73, 1.5], [25.5, 71, 1.0], [26.5, 69, 1.5],
      [28.0, 73, 3.2],
    ];
    mel.forEach(([b, m, len]) => {
      scheduleWarmKey(off, bus, b * beat, m, len * beat * 1.25, 0.21, 0.2, 2300);
    });

    return off.startRendering();
  }

  // 曲目 3：《浮星漫游 · 星辉》（60 BPM，空灵立体声弦乐垫音 + 垂落星屑竖琴）
  async function renderStarDrift() {
    const dur = 28.0;
    const { off, bus } = setupOfflineChain(dur, 0.48);

    const pads = [
      { t: 0, dur: 7.4, notes: [40, 47, 52, 59, 64] },
      { t: 7, dur: 7.4, notes: [48, 55, 59, 64, 67] },
      { t: 14, dur: 7.4, notes: [45, 52, 57, 64, 69] },
      { t: 21, dur: 7.0, notes: [47, 54, 59, 66, 71] },
    ];
    pads.forEach((p) => schedulePad(off, bus, p.t, p.notes, p.dur, 0.085));

    // 星屑竖琴与风铃泛音
    const scale = [64, 67, 69, 71, 74, 76, 79, 83, 86];
    for (let i = 0; i < 42; i++) {
      const t = 0.5 + i * 0.64 + ((i * 17) % 5) * 0.03;
      if (t >= dur - 1.2) break;
      const note = scale[(i * 3 + Math.floor(i / 4)) % scale.length];
      const pan = Math.sin(i * 0.85) * 0.65;
      schedulePluck(off, bus, t, note, 2.2, 0.115, pan);
      if (i % 7 === 0) {
        schedulePluck(off, bus, t + 0.18, note + 12, 2.8, 0.065, -pan * 0.7);
      }
    }

    return off.startRendering();
  }

  function stopCurrentNodes() {
    if (synthSrc) {
      try {
        synthSrc.onended = null;
        synthSrc.stop();
        synthSrc.disconnect();
      } catch { /* ignore */ }
      synthSrc = null;
    }
    if (htmlAudio) {
      htmlAudio.pause();
    }
  }

  function nextIndex() {
    if (mode === 'loop' || tracks.length <= 1) return curIdx;
    if (mode === 'seq') return (curIdx + 1) % tracks.length;
    let n = curIdx;
    while (n === curIdx) n = Math.floor(Math.random() * tracks.length);
    return n;
  }

  async function startTrack(idx, offsetSec = 0) {
    if (!tracks.length) return;
    curIdx = ((idx % tracks.length) + tracks.length) % tracks.length;
    const track = tracks[curIdx];
    stopCurrentNodes();

    if (track.kind === 'local') {
      if (!htmlAudio) {
        htmlAudio = new Audio();
        htmlAudio.preload = 'auto';
        htmlAudio.addEventListener('ended', () => {
          if (!playing) return;
          startTrack(nextIndex(), 0);
        });
      }
      htmlAudio.volume = volume / 100;
      if (htmlAudio.src !== track.url) htmlAudio.src = track.url;
      htmlAudio.currentTime = offsetSec;
      try {
        await htmlAudio.play();
        playing = true;
        paused = false;
      } catch {
        playing = false;
        paused = true;
      }
      notify();
      return;
    }

    // 合成曲目
    const c = ensureCtx();
    if (!c) return;
    let buf = bufferCache.get(track.id);
    if (!buf) {
      buf = await track.render();
      bufferCache.set(track.id, buf);
    }
    // 渲染期间若用户已切歌或停止则跳过
    if (tracks[curIdx]?.id !== track.id) return;

    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = mode === 'loop';
    src.connect(gainNode);
    const startAt = offsetSec % buf.duration;
    synthSrc = src;
    synthStartTime = c.currentTime - startAt;
    synthOffset = startAt;
    src.onended = () => {
      if (synthSrc !== src || !playing || paused) return;
      if (mode !== 'loop') startTrack(nextIndex(), 0);
    };
    src.start(0, startAt);
    playing = true;
    paused = false;
    notify();
  }

  function getState() {
    return {
      tracks: tracks.map((t, i) => ({ id: t.id, name: t.name, kind: t.kind, active: i === curIdx })),
      curIdx,
      mode,
      volume,
      playing,
      paused,
    };
  }

  return {
    getState,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    setMode(nextMode) {
      if (!['loop', 'seq', 'shuffle'].includes(nextMode)) return;
      mode = nextMode;
      if (synthSrc) synthSrc.loop = (mode === 'loop');
      notify();
    },
    setVolume(v) {
      volume = Math.max(0, Math.min(100, Number(v) || 0));
      if (gainNode) gainNode.gain.value = volume / 100;
      if (htmlAudio) htmlAudio.volume = volume / 100;
      notify();
    },
    async play(idx = curIdx) {
      if (idx === curIdx && playing) {
        this.pause();
        return;
      }
      if (idx === curIdx && paused) {
        await this.resume();
        return;
      }
      synthOffset = 0;
      await startTrack(idx, 0);
    },
    pause() {
      if (!playing) return;
      const track = tracks[curIdx];
      if (track && track.kind === 'synth' && ctx) {
        const buf = bufferCache.get(track.id);
        if (buf) synthOffset = (ctx.currentTime - synthStartTime) % buf.duration;
      }
      stopCurrentNodes();
      playing = false;
      paused = true;
      notify();
    },
    async resume() {
      if (!paused) {
        await startTrack(curIdx, 0);
        return;
      }
      const track = tracks[curIdx];
      if (track && track.kind === 'local' && htmlAudio) {
        await startTrack(curIdx, htmlAudio.currentTime || 0);
      } else {
        await startTrack(curIdx, synthOffset || 0);
      }
    },
    async toggle() {
      if (playing) this.pause();
      else if (paused) await this.resume();
      else await startTrack(curIdx, 0);
    },
    addLocalFiles(fileList) {
      const files = Array.from(fileList || []).filter((f) => f && (f.type.startsWith('audio/') || /\.(mp3|wav|ogg|flac|m4a|aac|webm)$/i.test(f.name)));
      if (!files.length) return 0;
      const firstNewIdx = tracks.length;
      files.forEach((f) => {
        const cleanName = f.name.replace(/\.[^.]+$/, '');
        tracks.push({
          id: 'local-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
          name: cleanName,
          kind: 'local',
          url: URL.createObjectURL(f),
        });
      });
      notify();
      startTrack(firstNewIdx, 0);
      return files.length;
    },
    removeLocalTrack(idx) {
      const t = tracks[idx];
      if (!t || t.kind !== 'local') return;
      const wasCur = idx === curIdx;
      try { URL.revokeObjectURL(t.url); } catch { /* ignore */ }
      tracks.splice(idx, 1);
      if (wasCur) {
        stopCurrentNodes();
        playing = false;
        paused = false;
        curIdx = Math.max(0, Math.min(curIdx, tracks.length - 1));
      } else if (idx < curIdx) {
        curIdx -= 1;
      }
      notify();
    },
  };
})();
