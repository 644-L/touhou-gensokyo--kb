'use strict';

(() => {
  if (typeof records === 'undefined' || !Array.isArray(records)) return;

  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
  const norm = (s) => String(s ?? '').normalize('NFKC').toLowerCase().replace(/[\s·・]/g, '');

  const STORAGE_KEY = 'gensokyo_cards_saved_v1';
  const PREFS_KEY = 'gensokyo_cards_prefs_v1';
  const REDUCED_MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const prefs = {
    openAnim: 'flip3d', // flyin | flip3d | quick
    dur: 1400,          // 450..1800 ms
    hoverStyle: 'lively', // calm | lively
    sndStyle: 'paper', // paper | marimba | bubble | off
    vol: 80,           // 0..100
    bgmMode: 'loop',   // loop | seq | shuffle
    bgmVol: 42,        // 0..100
  };
  try {
    const savedPrefs = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
    if (savedPrefs && typeof savedPrefs === 'object') Object.assign(prefs, savedPrefs);
  } catch { /* ignore */ }
  function savePrefs() {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* ignore */ }
  }

  // 星域主题色与专属粒子形态
  const SECTOR_THEME = {
    '博丽与结界': { color: '#e25858', name: '绯红朱砂', particle: 'talisman' },
    '红魔馆': { color: '#d93848', name: '猩红玫瑰', particle: 'petal' },
    '白玉楼': { color: '#f4a8c4', name: '西行夜樱', particle: 'sakura' },
    '林野与湖畔': { color: '#78d6ff', name: '湖畔冰晶', particle: 'snow' },
    '迷途竹林': { color: '#7ad3a4', name: '月下竹翠', particle: 'bamboo' },
    '月与绀珠传': { color: '#c8d6ff', name: '银月霜华', particle: 'star' },
    '命莲寺': { color: '#f0a958', name: '莲华鎏金', particle: 'spark' },
    '神灵庙': { color: '#64dfc7', name: '灵庙青碧', particle: 'orb' },
    '地灵殿': { color: '#ff6f48', name: '地心炽焰', particle: 'ember' },
    '旧地狱': { color: '#f26046', name: '灼热朱火', particle: 'ember' },
    '魔界': { color: '#b87dff', name: '异界紫晶', particle: 'diamond' },
    '守矢神社': { color: '#70cf97', name: '御柱山翠', particle: 'leaf' },
    '山巅与天狗': { color: '#e88b48', name: '山巅秋枫', particle: 'leaf' },
    '山林与秋色': { color: '#eb8342', name: '红叶琥珀', particle: 'leaf' },
    '山涧与河童': { color: '#5ec9d6', name: '清溪水碧', particle: 'orb' },
    '天界与云海': { color: '#83ccff', name: '天桃云青', particle: 'petal' },
    '人间之里': { color: '#e5bd73', name: '里巷灯暖', particle: 'spark' },
    '三途河与裁判': { color: '#e66c88', name: '彼岸绯云', particle: 'petal' },
    '劲牙组与兽王园': { color: '#e6a64c', name: '荒野琥珀', particle: 'ember' },
    '鬼杰组与兽王园': { color: '#d45d79', name: '深渊暗绯', particle: 'ember' },
    '刚欲同盟与兽王园': { color: '#73b3e6', name: '黑水银蓝', particle: 'diamond' },
    '灵长园': { color: '#d99e62', name: '陶土赤金', particle: 'spark' },
    '佐渡狸': { color: '#cfa35e', name: '古铜烟金', particle: 'leaf' },
  };
  const DEFAULT_THEME = { color: '#e4bf76', name: '古卷金箔', particle: 'spark' };

  function themeFor(rec) {
    if (!rec) return DEFAULT_THEME;
    return SECTOR_THEME[rec.sector] || DEFAULT_THEME;
  }

  const SOURCE_BASE = 'https://github.com/644-L/touhou-gensokyo--kb/blob/main/characters/';

  // 预处理全部记录（完整保留全部 215 份人物、组合与合集、考据补录）
  const allItems = records.map((x) => {
    const races = (x.race || '').split(/\s{2,}|[、，/]/).filter(Boolean);
    const search = norm([
      x.name,
      ...(x.aliases || []),
      x.race,
      x.job,
      x.ability,
      x.sector,
      x.debut,
      x.kind,
      x.subtype,
      ...(x.works || []),
      ...Object.values(x.spells || {}).flat().map((s) => (s.符卡名 || '') + '|' + (s.符卡翻译名 || '')),
      ...(x.members || []).map((m) => (typeof m === 'string' ? m : (m.名称 || ''))),
    ].join('|'));
    return { ...x, races, search, theme: themeFor(x) };
  });
  const byName = new Map(allItems.map((x) => [x.name, x]));
  const picItems = allItems.filter((x) => x.pic);

  // 本地收藏集合
  const savedSet = new Set();
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (Array.isArray(raw)) raw.forEach((n) => savedSet.add(n));
  } catch { /* ignore */ }

  function persistSaved() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...savedSet]));
    } catch { /* ignore */ }
    $('savedCount').textContent = String(savedSet.size);
  }
  $('savedCount').textContent = String(savedSet.size);

  // 状态
  const state = {
    layout: 'fan', // fan | helix | ring | grid
    savedOnly: false,
    filtered: picItems.slice(),
    pos: 0,
    vel: 0,
    snapTarget: 0,
    lastFrameTime: 0,
    lastTickRounded: 0,
    lastFocusIdx: -1,
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    dragStartPos: 0,
    dragMoved: false,
    dragSamples: [],
    activeModalIdx: -1,
    flipped: false,
    flipping: false,
    flipTimer: null,
    fortuneRec: null,
    hudHidden: false,
    dragPointerId: null,
    dragCaptured: false,
  };

  // DOM 缓存
  const stage3d = $('stage3d');
  const carousel = $('carousel');
  const gridStage = $('gridStage');
  const emptyState = $('emptyState');
  const inspectModal = $('inspectModal');
  const heroCardScene = $('heroCardScene');
  const heroCard = $('heroCard');
  const fortuneModal = $('fortuneModal');
  const artZoomDialog = $('artZoomDialog');

  // 填充筛选下拉框
  function fillSelect(id, values) {
    const sel = $(id);
    const unique = [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'zh-CN'));
    for (const v of unique) sel.add(new Option(v, v));
  }
  fillSelect('sectorFilter', allItems.map((x) => x.sector));
  fillSelect('workFilter', allItems.flatMap((x) => x.works || []));
  fillSelect('raceFilter', allItems.flatMap((x) => x.races));

  // ===== 专属氛围粒子系统 =====
  const pCanvas = $('particles');
  const pCtx = pCanvas.getContext('2d');
  let pWidth = 0;
  let pHeight = 0;
  let pointerX = -9999;
  let pointerY = -9999;
  let currentTheme = DEFAULT_THEME;
  const particles = [];

  function resizeParticles() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    pWidth = window.innerWidth;
    pHeight = window.innerHeight;
    pCanvas.width = Math.floor(pWidth * dpr);
    pCanvas.height = Math.floor(pHeight * dpr);
    pCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeParticles();
  window.addEventListener('resize', resizeParticles);
  window.addEventListener('pointermove', (e) => {
    pointerX = e.clientX;
    pointerY = e.clientY;
  }, { passive: true });

  function spawnParticle(randomY = false) {
    const kind = currentTheme.particle;
    const upward = kind === 'ember' || kind === 'orb';
    return {
      x: Math.random() * pWidth,
      y: randomY ? Math.random() * pHeight : (upward ? pHeight + 16 : -16),
      vx: (Math.random() - 0.5) * 0.48,
      vy: upward ? -(0.35 + Math.random() * 0.7) : (0.28 + Math.random() * 0.62),
      size: 2.2 + Math.random() * 4.2,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.024,
      alpha: 0.25 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      kind,
      color: currentTheme.color,
    };
  }

  const PARTICLE_COUNT = REDUCED_MOTION ? 16 : 46;
  for (let i = 0; i < PARTICLE_COUNT; i++) particles.push(spawnParticle(true));

  function setParticleTheme(theme) {
    if (!theme || theme === currentTheme) return;
    currentTheme = theme;
    document.documentElement.style.setProperty('--theme-accent', theme.color);
    document.documentElement.style.setProperty('--theme-glow', theme.color + '55');
    // 渐进让现有粒子过渡到新主题
    particles.forEach((p, idx) => {
      if (idx % 2 === 0) {
        p.color = theme.color;
        p.kind = theme.particle;
      }
    });
  }

  function drawParticle(p) {
    pCtx.save();
    pCtx.translate(p.x, p.y);
    pCtx.rotate(p.rot);
    pCtx.globalAlpha = p.alpha;
    pCtx.fillStyle = p.color;
    pCtx.strokeStyle = p.color;

    const s = p.size;
    switch (p.kind) {
      case 'sakura':
      case 'petal':
        pCtx.beginPath();
        pCtx.moveTo(0, -s);
        pCtx.bezierCurveTo(s * 0.9, -s * 0.6, s * 0.9, s * 0.7, 0, s);
        pCtx.bezierCurveTo(-s * 0.9, s * 0.7, -s * 0.9, -s * 0.6, 0, -s);
        pCtx.fill();
        break;
      case 'snow':
        pCtx.lineWidth = 1;
        for (let k = 0; k < 3; k++) {
          pCtx.beginPath();
          pCtx.moveTo(-s, 0);
          pCtx.lineTo(s, 0);
          pCtx.stroke();
          pCtx.rotate(Math.PI / 3);
        }
        break;
      case 'talisman':
        pCtx.fillRect(-s * 0.55, -s * 1.05, s * 1.1, s * 2.1);
        pCtx.fillStyle = '#fff5df';
        pCtx.fillRect(-s * 0.14, -s * 0.7, s * 0.28, s * 1.4);
        break;
      case 'bamboo':
      case 'leaf':
        pCtx.beginPath();
        pCtx.ellipse(0, 0, s * 1.35, s * 0.42, 0, 0, Math.PI * 2);
        pCtx.fill();
        break;
      case 'diamond':
        pCtx.beginPath();
        pCtx.moveTo(0, -s * 1.2);
        pCtx.lineTo(s * 0.75, 0);
        pCtx.lineTo(0, s * 1.2);
        pCtx.lineTo(-s * 0.75, 0);
        pCtx.closePath();
        pCtx.fill();
        break;
      case 'star':
        pCtx.beginPath();
        for (let k = 0; k < 8; k++) {
          const r = k % 2 === 0 ? s * 1.2 : s * 0.36;
          const a = (k * Math.PI) / 4;
          if (k === 0) pCtx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else pCtx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        pCtx.closePath();
        pCtx.fill();
        break;
      default:
        pCtx.beginPath();
        pCtx.arc(0, 0, s * 0.65, 0, Math.PI * 2);
        pCtx.fill();
    }
    pCtx.restore();
  }

  function stepParticles(now) {
    pCtx.clearRect(0, 0, pWidth, pHeight);
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (!REDUCED_MOTION) {
        p.x += p.vx + Math.sin(now * 0.0009 + p.phase) * 0.25;
        p.y += p.vy;
        p.rot += p.vrot;
        const dx = p.x - pointerX;
        const dy = p.y - pointerY;
        const distSq = dx * dx + dy * dy;
        if (distSq < 15000 && distSq > 4) {
          const force = (1 - Math.sqrt(distSq) / 125) * 0.65;
          p.x += (dx / Math.sqrt(distSq)) * force;
          p.y += (dy / Math.sqrt(distSq)) * force;
        }
        if (p.y > pHeight + 24 || p.y < -24 || p.x < -30 || p.x > pWidth + 30) {
          particles[i] = spawnParticle(false);
        }
      }
      drawParticle(particles[i]);
    }
  }

  // ===== 3D 卡片 DOM 池与阵列渲染 =====
  const cardElMap = new Map();

  function createCardElement(rec, idx) {
    const el = document.createElement('article');
    el.className = 'scroll-card';
    el.dataset.idx = String(idx);
    el.style.setProperty('--card-accent', rec.theme.color);
    const saved = savedSet.has(rec.name);
    const monoTag = rec.kind === '人物' ? (rec.old ? '旧作人物' : '人物档案') : (rec.subtype || rec.kind);
    const artHtml = rec.pic
      ? `<img class="scroll-card-art" src="../people/thumb/${esc(rec.pic)}.webp" alt="${esc(rec.name)}" loading="lazy" decoding="async">`
      : `<div class="scroll-card-monogram"><span class="mono-glyph">${esc(rec.name[0] || '卷')}</span><span class="mono-kind">${esc(monoTag)}</span><span class="mono-note">和纸文字卷</span></div>`;

    el.innerHTML =
      `<div class="scroll-card-inner">` +
        artHtml +
        `<div class="scroll-card-grain"></div>` +
        `<div class="scroll-card-holo"></div>` +
        `<div class="scroll-card-glare"></div>` +
        `<div class="scroll-card-shade"></div>` +
        `<div class="scroll-card-frame"></div>` +
        `<div class="scroll-card-top">` +
          `<span class="scroll-card-sector">${esc(rec.sector || rec.kind)}</span>` +
          `<span class="scroll-card-seal" ${saved ? '' : 'hidden'}>藏</span>` +
        `</div>` +
        `<div class="scroll-card-foot">` +
          `<strong>${esc(rec.name)}</strong>` +
          `<small>${esc(rec.race || rec.debut || rec.kind)}</small>` +
        `</div>` +
      `</div>` +
      `<div class="scroll-card-rear" aria-hidden="true"></div>`;

    el.addEventListener('pointermove', (e) => {
      if (state.dragging || REDUCED_MOTION) return;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const ry = (px - 0.5) * 18;
      const rx = (0.5 - py) * 18;
      el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
      el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      el.style.setProperty('--rx', rx.toFixed(2) + 'deg');
      el.style.setProperty('--ry', ry.toFixed(2) + 'deg');
    });

    el.addEventListener('pointerleave', () => {
      el.style.setProperty('--rx', '0deg');
      el.style.setProperty('--ry', '0deg');
      el.style.setProperty('--mx', '50%');
      el.style.setProperty('--my', '50%');
    });

    el.addEventListener('pointerenter', (e) => {
      if (state.layout !== 'grid' || !window.CardsAudio) return;
      const rect = el.getBoundingClientRect();
      const rel = rect.width ? Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) : 0.5;
      window.CardsAudio.hover(1 + (rel - 0.5) * 0.12);
    });

    el.addEventListener('click', (e) => {
      if (state.dragMoved) return;
      e.stopPropagation();
      if (state.layout === 'grid') {
        openInspect(idx, el);
        return;
      }
      const focusIdx = getFocusIndex();
      if (idx === focusIdx) {
        openInspect(idx, el);
      } else {
        moveToIndex(idx);
      }
    });

    return el;
  }

  function getFocusIndex() {
    const len = state.filtered.length;
    if (!len) return -1;
    const base = state.snapTarget !== null ? state.snapTarget : state.pos;
    const raw = Math.round(base);
    return ((raw % len) + len) % len;
  }

  function wrapOffset(idx, pos, len) {
    if (len <= 1) return 0;
    let d = idx - (pos % len);
    while (d > len / 2) d -= len;
    while (d < -len / 2) d += len;
    return d;
  }

  function moveToIndex(idx) {
    const len = state.filtered.length;
    if (!len) return;
    const base = Math.round(state.snapTarget !== null ? state.snapTarget : state.pos);
    const currentWrapped = ((base % len) + len) % len;
    let delta = idx - currentWrapped;
    if (delta > len / 2) delta -= len;
    if (delta < -len / 2) delta += len;
    state.vel = 0;
    state.snapTarget = base + delta;
    if (window.CardsAudio) window.CardsAudio.tick(0.2);
  }

  function stepFocus(delta) {
    if (!state.filtered.length) return;
    const base = Math.round(state.snapTarget !== null ? state.snapTarget : state.pos);
    state.vel = 0;
    state.snapTarget = base + delta;
    if (window.CardsAudio) window.CardsAudio.tick(0.25);
  }

  function syncFocusUI() {
    const len = state.filtered.length;
    if (!len) {
      $('focusName').textContent = '—';
      $('focusMeta').textContent = '没有匹配的绘卷，请调整筛选条件';
      return;
    }
    const idx = getFocusIndex();
    const rec = state.filtered[idx];
    if (!rec) return;
    $('focusName').textContent = rec.name;
    const metaBits = [rec.sector || rec.kind, rec.race, rec.debut].filter(Boolean);
    $('focusMeta').textContent = `${idx + 1} / ${len}　·　${metaBits.join(' · ')}`;
    setParticleTheme(rec.theme);
  }

  // 窗口化同步 3D DOM 节点 + 真实物理惯性滑行（60fps/144Hz 自适应）
  function render3DFrame(now) {
    const list = state.filtered;
    const len = list.length;
    if (!len || state.layout === 'grid') return;

    const dtMs = state.lastFrameTime ? Math.min(48, Math.max(4, now - state.lastFrameTime)) : 16.67;
    state.lastFrameTime = now;
    const dtScale = dtMs / 16.67;

    if (!state.dragging) {
      if (REDUCED_MOTION) {
        if (state.snapTarget !== null) state.pos = state.snapTarget;
        state.vel = 0;
      } else if (state.snapTarget === null) {
        // 自由惯性滑行阶段
        state.pos += state.vel * dtScale;
        state.vel *= Math.pow(0.935, dtScale);
        if (Math.abs(state.vel) < 0.042) {
          state.snapTarget = Math.round(state.pos + state.vel * 5);
          state.vel = 0;
        }
      } else {
        // 柔和磁吸归位阶段
        const diff = state.snapTarget - state.pos;
        const step = diff * (1 - Math.pow(0.82, dtScale));
        state.pos += step;
        if (Math.abs(diff) < 0.0012) state.pos = state.snapTarget;
      }
    }

    // 经过每张牌的中心点时发出清脆拨牌声（速度越快越轻快）
    const curRounded = Math.round(state.pos);
    if (curRounded !== state.lastTickRounded) {
      state.lastTickRounded = curRounded;
      if (window.CardsAudio) window.CardsAudio.tick(state.vel);
    }

    const focusIdx = ((curRounded % len) + len) % len;
    if (focusIdx !== state.lastFocusIdx) {
      state.lastFocusIdx = focusIdx;
      syncFocusUI();
    }

    const vw = window.innerWidth;
    const mobile = vw < 640;
    const cardW = mobile ? 174 : 210;
    const windowHalf = state.layout === 'fan' ? 7 : (state.layout === 'helix' ? 10 : (mobile ? 5 : 7));
    const keep = new Set();
    // 高速滑行时的轻微气流倾角，增加“刷刷刷”动感
    const speedLean = REDUCED_MOTION ? 0 : Math.max(-12, Math.min(12, state.vel * 14));

    for (let i = 0; i < len; i++) {
      const offset = wrapOffset(i, state.pos, len);
      if (Math.abs(offset) > windowHalf) continue;
      keep.add(i);

      let el = cardElMap.get(i);
      if (!el) {
        el = createCardElement(list[i], i);
        cardElMap.set(i, el);
        carousel.appendChild(el);
      }

      const absOff = Math.abs(offset);
      const isFocus = i === focusIdx && absOff < 0.55;
      el.classList.toggle('is-focus', isFocus);

      let transform = '';
      let opacity = 1;
      let zIndex = Math.round(200 - absOff * 12);
      let isRear = false;

      if (state.layout === 'fan') {
        const spreadX = mobile ? 106 : 152;
        const x = offset * spreadX;
        const y = absOff * absOff * (mobile ? 9 : 10.5) - (isFocus ? 24 : 0);
        const z = -absOff * 82 + (isFocus ? 56 : 0);
        const rotZ = offset * 5.8 - speedLean * 0.3;
        const rotY = -offset * 9.5 + speedLean;
        const scale = isFocus ? 1.09 : Math.max(0.76, 1 - absOff * 0.042);
        transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${rotY.toFixed(1)}deg) rotateZ(${rotZ.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
        opacity = Math.max(0, 1 - Math.max(0, absOff - 4.5) * 0.34);
      } else if (state.layout === 'helix') {
        const stepDeg = mobile ? 34 : 28;
        const radStep = (stepDeg * Math.PI) / 180;
        // 保证水平弦长严格大于卡宽 + 留白，彻底避免穿模重叠
        const radius = Math.round((cardW + (mobile ? 34 : 52)) / (2 * Math.sin(radStep / 2)));
        const angleDeg = offset * stepDeg;
        const rad = (angleDeg * Math.PI) / 180;
        const x = Math.sin(rad) * radius;
        const z = Math.cos(rad) * radius - radius + (isFocus ? 48 : 0);
        const y = offset * (mobile ? 44 : 56) - (isFocus ? 8 : 0);
        const scale = isFocus ? 1.07 : 0.92;
        transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${(angleDeg + speedLean * 0.45).toFixed(1)}deg) scale(${scale.toFixed(3)})`;
        opacity = Math.max(0.18, 1 - absOff * 0.078);
        zIndex = Math.round(1000 + z);
        isRear = Math.cos(rad) < -0.05;
      } else if (state.layout === 'ring') {
        const slots = mobile ? 11 : 15;
        const stepDeg = 360 / slots;
        const radStep = (stepDeg * Math.PI) / 180;
        // 按正多边形弦长精确反推星环半径：每张卡之间留足呼吸间距，零重叠零穿模
        const radius = Math.round((cardW + (mobile ? 38 : 64)) / (2 * Math.sin(radStep / 2)));
        const angleDeg = offset * stepDeg;
        const rad = (angleDeg * Math.PI) / 180;
        const x = Math.sin(rad) * radius;
        const z = Math.cos(rad) * radius - radius + (isFocus ? 52 : 0);
        const y = -(isFocus ? 16 : 0);
        const scale = isFocus ? 1.08 : 0.94;
        transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${(angleDeg + speedLean * 0.5).toFixed(1)}deg) scale(${scale.toFixed(3)})`;
        opacity = Math.max(0.16, 0.28 + ((Math.cos(rad) + 1) / 2) * 0.72);
        zIndex = Math.round(1200 + z);
        isRear = Math.cos(rad) < -0.05;
      }

      el.classList.toggle('is-rear', isRear);
      el.style.transform = transform;
      el.style.opacity = opacity.toFixed(3);
      el.style.zIndex = String(zIndex);
    }

    for (const [idx, el] of cardElMap.entries()) {
      if (!keep.has(idx)) {
        el.remove();
        cardElMap.delete(idx);
      }
    }
  }

  function rebuildGrid() {
    gridStage.innerHTML = '';
    const frag = document.createDocumentFragment();
    state.filtered.forEach((rec, idx) => {
      frag.appendChild(createCardElement(rec, idx));
    });
    gridStage.appendChild(frag);
  }

  function rebuildView() {
    for (const el of cardElMap.values()) el.remove();
    cardElMap.clear();
    state.lastFocusIdx = -1;

    const empty = state.filtered.length === 0;
    emptyState.hidden = !empty;
    const isGrid = state.layout === 'grid';

    document.body.classList.toggle('mode-grid', isGrid);
    stage3d.hidden = empty || isGrid;
    gridStage.hidden = empty || !isGrid;
    $('dockNav').hidden = isGrid;
    $('inspectFocusBtn').hidden = isGrid || empty;

    if (!empty) {
      state.pos = Math.min(state.pos, state.filtered.length - 1);
      state.vel = 0;
      state.snapTarget = Math.round(state.pos);
      state.lastTickRounded = Math.round(state.pos);
      if (isGrid) {
        rebuildGrid();
      } else {
        render3DFrame(performance.now());
      }
    }
    syncFocusUI();
  }

  function applyFilters() {
    const q = norm($('searchInput').value);
    const kind = $('kindFilter').value;
    const sector = $('sectorFilter').value;
    const work = $('workFilter').value;
    const race = $('raceFilter').value;
    const era = $('eraFilter').value;
    const picOnly = $('picOnlyToggle').checked;

    const matchBase = (x) => {
      if (state.savedOnly && !savedSet.has(x.name)) return false;
      if (kind && x.kind !== kind) return false;
      if (sector && x.sector !== sector) return false;
      if (work && !(x.works || []).includes(work)) return false;
      if (race && !x.races.includes(race)) return false;
      if (era && (x.kind !== '人物' || x.old !== (era === '旧作人物'))) return false;
      if (q && !x.search.includes(q)) return false;
      return true;
    };

    const allMatches = allItems.filter(matchBase);
    state.filtered = picOnly ? allMatches.filter((x) => x.pic) : allMatches;

    if (q) {
      const rank = (x) => norm(x.name) === q ? 0 : (x.aliases || []).some((a) => norm(a) === q) ? 1 : norm(x.name).includes(q) ? 2 : 3;
      state.filtered.sort((a, b) => rank(a) - rank(b));
    }

    const picCount = state.filtered.filter((x) => x.pic).length;
    $('matchCount').textContent = picOnly
      ? `${state.filtered.length} 卷`
      : `${state.filtered.length} 条 · ${picCount} 张立绘`;

    const includeTextBtn = $('emptyIncludeText');
    if (state.filtered.length === 0 && picOnly && allMatches.length > 0) {
      $('emptyMsg').textContent = `当前仅看绘卷立绘，但在全部 215 份档案中找到了 ${allMatches.length} 条文字卷匹配。`;
      includeTextBtn.textContent = `含无图文字卷查看（${allMatches.length} 条）`;
      includeTextBtn.hidden = false;
    } else {
      $('emptyMsg').textContent = '这方绘卷架暂时空无一物。';
      includeTextBtn.hidden = true;
    }

    state.pos = 0;
    state.vel = 0;
    state.snapTarget = 0;
    state.lastTickRounded = 0;
    rebuildView();
  }

  function setLayout(nextLayout) {
    if (!['fan', 'helix', 'ring', 'grid'].includes(nextLayout)) return;
    state.layout = nextLayout;
    for (const btn of $('layoutSwitch').querySelectorAll('button')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.layout === nextLayout));
    }
    if (window.CardsAudio) window.CardsAudio.tick();
    rebuildView();
  }

  // ===== 3D 舞台交互（真惯性甩牌、按住即停、滚轮动量叠加） =====
  stage3d.addEventListener('pointerdown', (e) => {
    if (state.layout === 'grid' || !state.filtered.length) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    // 按住时立刻稳稳刹住当前惯性滑行
    state.vel = 0;
    state.snapTarget = null;
    state.dragging = true;
    state.dragMoved = false;
    state.dragCaptured = false;
    state.dragPointerId = e.pointerId;
    state.dragStartX = e.clientX;
    state.dragStartY = e.clientY;
    state.dragStartPos = state.pos;
    state.dragSamples = [{ t: performance.now(), pos: state.pos }];
  });

  stage3d.addEventListener('pointermove', (e) => {
    if (!state.dragging) return;
    const dx = e.clientX - state.dragStartX;
    const dy = e.clientY - state.dragStartY;
    if (!state.dragMoved && (Math.abs(dx) > 7 || Math.abs(dy) > 7)) {
      state.dragMoved = true;
      if (!state.dragCaptured && state.dragPointerId != null) {
        try {
          stage3d.setPointerCapture(state.dragPointerId);
          state.dragCaptured = true;
        } catch { /* ignore */ }
      }
    }
    if (!state.dragMoved) return;
    const delta = state.layout === 'helix' ? (-dy / 85 - dx / 135) : (-dx / 118);
    state.pos = state.dragStartPos + delta;
    const now = performance.now();
    state.dragSamples.push({ t: now, pos: state.pos });
    while (state.dragSamples.length > 2 && now - state.dragSamples[0].t > 95) {
      state.dragSamples.shift();
    }
  });

  function endDrag() {
    if (!state.dragging) return;
    const wasMoved = state.dragMoved;
    if (state.dragCaptured && state.dragPointerId != null) {
      try { stage3d.releasePointerCapture(state.dragPointerId); } catch { /* ignore */ }
    }
    state.dragging = false;
    state.dragCaptured = false;
    state.dragPointerId = null;

    if (wasMoved) {
      // 按最近 ~90ms 的拖拽轨迹计算真实松手速度，触发“刷刷刷”惯性甩牌
      const now = performance.now();
      const samples = state.dragSamples;
      let flickVel = 0;
      if (samples.length >= 2 && now - samples[samples.length - 1].t < 110) {
        const oldest = samples[0];
        const latest = samples[samples.length - 1];
        const dt = Math.max(8, latest.t - oldest.t);
        const rawPerFrame = ((latest.pos - oldest.pos) / dt) * 16.67;
        flickVel = Math.max(-2.1, Math.min(2.1, rawPerFrame * 1.45));
      }
      if (Math.abs(flickVel) > 0.05) {
        state.vel = flickVel;
        state.snapTarget = null;
      } else {
        state.vel = 0;
        state.snapTarget = Math.round(state.pos);
      }
      setTimeout(() => { state.dragMoved = false; }, 50);
    } else {
      state.dragMoved = false;
      state.snapTarget = Math.round(state.pos);
    }
    state.dragSamples = [];
  }
  stage3d.addEventListener('pointerup', endDrag);
  stage3d.addEventListener('pointercancel', endDrag);

  stage3d.addEventListener('wheel', (e) => {
    if (state.layout === 'grid' || !state.filtered.length) return;
    e.preventDefault();
    const raw = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (!raw) return;
    // 叠加滚轮动量：轻滚稳步翻页，猛滚刷刷刷飞旋
    const impulse = Math.sign(raw) * Math.min(0.42, Math.max(0.14, Math.abs(raw) / 280));
    state.snapTarget = null;
    state.vel = Math.max(-2.0, Math.min(2.0, state.vel * 0.72 + impulse));
  }, { passive: false });

  // ===== 抽出特写 & 翻背面 =====
  const joinEsc = (items) => items.filter(Boolean).map(esc).join(' · ');
  const refBtn = (name) => byName.has(name)
    ? `<button type="button" class="back-ref-link" data-char-jump="${esc(name)}">${esc(name)}</button>`
    : esc(name);
  const backEntry = (body, info = '') => `<div class="back-entry"><div class="back-entry-main">${body}</div>${info ? `<small>${info}</small>` : ''}</div>`;
  const backFold = (label, rows, open = false) => rows.length
    ? `<details class="back-fold"${open ? ' open' : ''}><summary><span>${label}</span><span class="back-fold-count">${rows.length}</span></summary><div class="back-fold-body">${rows.join('')}</div></details>`
    : '';
  function buildSpeechBlock(s) {
    if (!s) return '';
    if (s.出处) {
      return `<div class="back-block"><h4>言行 · 场景例证</h4><p>此处自称「${esc(s.自称)}」　<a target="_blank" rel="noopener noreferrer" href="${esc(s.链接)}">${esc(s.出处)} ↗</a></p></div>`;
    }
    if (!s.查阅作品 || !s.查阅作品.length) return '';
    const cue = s.检索词 ? `待核检索词「${esc(s.检索词)}」 · 尚未定位到具体台词` : '尚未收录可定位的自称例句';
    return `<div class="back-block"><h4>言行 · 查阅书目</h4><p>${s.查阅作品.map((t) => `《${esc(t)}》`).join(' ')}<br><small>${cue}</small></p></div>`;
  }

  function renderInspectCard(rec) {
    setParticleTheme(rec.theme);
    $('inspectBadge').textContent = rec.sector || rec.kind;
    $('inspectTitle').textContent = rec.name;
    $('heroSectorTag').textContent = `${rec.sector || rec.kind} · ${rec.theme.name}`;
    $('heroName').textContent = rec.name;
    $('heroRace').textContent = rec.race || rec.subtype || rec.kind;
    $('heroAbilityBrief').textContent = rec.ability || rec.voice || rec.debut || '点击翻看背面查阅完整档案与出处';

    const artImg = $('heroArt');
    const mono = $('heroMonogram');
    if (rec.pic) {
      artImg.hidden = false;
      mono.hidden = true;
      artImg.src = `../people/art/${rec.pic}.webp`;
      artImg.alt = `${rec.name} · 立绘`;
      $('zoomArtBtn').hidden = false;
    } else {
      artImg.hidden = true;
      mono.hidden = false;
      const monoTag = rec.kind === '人物' ? (rec.old ? '旧作人物' : '人物档案') : (rec.subtype || rec.kind);
      mono.innerHTML = `<span class="mono-glyph">${esc(rec.name[0] || '卷')}</span><span class="mono-kind">${esc(monoTag)}</span><span class="mono-note">和纸文字卷 · 点击翻看完整档案</span>`;
      $('zoomArtBtn').hidden = true;
    }

    syncCollectButtons(rec.name);

    // 背面和纸完整档案（100% 承接原图鉴全部考据内容）
    const infoLine = rec.kind === '人物'
      ? joinEsc([rec.old ? '旧作' : '', rec.race, rec.job, rec.sector ? `星域 · ${rec.sector}` : ''])
      : joinEsc([rec.kind, rec.subtype]);
    $('backSub').textContent = infoLine || rec.kind;
    $('backName').textContent = rec.name;
    $('backSeal').textContent = savedSet.has(rec.name) ? '已印藏' : '幻想乡志';

    const blocks = [];
    if (rec.aliases && rec.aliases.length) {
      blocks.push(`<div class="back-block"><h4>别名与称号</h4><p class="back-aliases">${joinEsc(rec.aliases)}</p></div>`);
    }
    if (rec.debut) {
      blocks.push(`<div class="back-block"><h4>初登场</h4><p>${esc(rec.debut)}</p></div>`);
    }
    if (rec.ability) {
      blocks.push(`<div class="back-block"><h4>能力</h4><p>${esc(rec.ability)}</p></div>`);
    }
    if (rec.kind === '考据补录') {
      if (rec.voice) blocks.push(`<div class="back-block"><h4>考据摘要</h4><p>${esc(rec.voice)}</p></div>`);
    } else {
      const sb = buildSpeechBlock(rec.speech);
      if (sb) blocks.push(sb);
    }
    if (rec.members && rec.members.length) {
      const hasObj = rec.members.some((m) => typeof m !== 'string');
      if (hasObj) {
        const rows = rec.members.map((m) => typeof m === 'string'
          ? backEntry(refBtn(m))
          : backEntry(`${refBtn(m.名称)}　${esc(m.简介)}`, joinEsc([m.日英文名, m.登场作品])));
        blocks.push(backFold('成员', rows, true));
      } else {
        blocks.push(`<div class="back-block"><h4>成员</h4><div class="back-member-list">${rec.members.map((m) => refBtn(m)).join('')}</div></div>`);
      }
    }
    if (rec.sections && rec.sections.length) {
      blocks.push(`<div class="back-block"><h4>原页目录</h4><p>${joinEsc(rec.sections)}</p></div>`);
    }

    const relRows = (rec.relations || []).map((r) => {
      const src = joinEsc([].concat(r.依据 || []));
      return `<div class="back-rel-item"><b>${refBtn(r.对象)}</b><span class="back-rel-badge">${esc(r.来源级别 || '')}</span><p>${esc(r.陈述)}</p>${src ? `<small>${src}</small>` : ''}</div>`;
    });
    blocks.push(backFold('人物关系与依据', relRows, true));

    const roleRows = (rec.roles || []).map((r) =>
      backEntry(joinEsc([r.作品, r.位置]), joinEsc([r.类型, r.称号, r.主题曲 === '-' ? '' : r.主题曲]))
    );
    blocks.push(backFold('登场记录', roleRows, false));

    const spellRows = Object.entries(rec.spells || {}).flatMap(([work, rows]) =>
      rows.map((row) => backEntry(
        esc(row.符卡翻译名 || row.符卡名),
        joinEsc([work, row.符卡翻译名 ? row.符卡名 : '', row.难度, row.备注])
      ))
    );
    blocks.push(backFold('符卡全录', spellRows, false));

    if (rec.review) {
      blocks.push(`<div class="back-block"><h4>档案复核</h4><p>${esc(rec.review)}</p></div>`);
    }
    if (rec.notes && rec.notes.length) {
      blocks.push(`<div class="back-block"><h4>原档提示（采集时）</h4><p>${joinEsc(rec.notes)}</p></div>`);
    }
    if (rec.source) {
      blocks.push(`<div class="back-block"><h4>原作线索</h4><p>${esc(rec.source)}</p></div>`);
    }

    $('backScroll').innerHTML = blocks.filter(Boolean).join('') || '<p>暂无更多档案记录。</p>';
    $('backScroll').scrollTop = 0;

    // 底部互联传送门（含专属互动展品、星图、全部关联地点、THBWiki 与资料原文）
    const links = [];
    if (rec.name === '帕秋莉·诺蕾姬') {
      links.push('<a class="special-link" href="../workshop/index.html?photo=1">试试她的本领 · 残页之谜 ↗</a>');
    }
    if (rec.name === '琪露诺') {
      links.push('<a class="special-link" href="../world/index.html?visit=ice">掌中世界 · 正午浮冰 ↗</a>');
    }
    if (rec.name === '十六夜咲夜') {
      links.push('<a class="special-link" href="../world/index.html?visit=watch">掌中世界 · 雨夜钟楼 ↗</a>');
    }
    if (rec.kind === '人物') {
      links.push(`<a href="../constellation/index.html?char=${encodeURIComponent(rec.name)}" target="_blank" rel="noopener">众生星官图 ↗</a>`);
    }
    for (const loc of rec.locs || []) {
      links.push(`<a href="../locations/network/index.html?to=${encodeURIComponent(loc.id)}" target="_blank" rel="noopener">前往${esc(loc.name)} ↗</a>`);
    }
    if (rec.url) {
      links.push(`<a href="${esc(rec.url)}" target="_blank" rel="noopener">THBWiki 原页 ↗</a>`);
    }
    if (rec.file) {
      links.push(`<a href="${SOURCE_BASE}${encodeURI(rec.file)}" target="_blank" rel="noopener">资料原文 ↗</a>`);
    }
    $('backLinks').innerHTML = links.join('');
  }

  function syncCollectButtons(name) {
    const saved = savedSet.has(name);
    $('heroSealMark').hidden = !saved;
    $('collectBtn').setAttribute('aria-pressed', String(saved));
    $('collectBtnText').textContent = saved ? '已印藏（点击取消）' : '盖印收藏';
    $('backSeal').textContent = saved ? '已印藏' : '幻想乡志';

    if (state.fortuneRec && state.fortuneRec.name === name) {
      $('fortuneCollectBtn').setAttribute('aria-pressed', String(saved));
      $('fortuneCollectText').textContent = saved ? '已印藏' : '盖印收藏';
    }

    // 同步当前舞台上对应卡牌的朱印
    for (const el of document.querySelectorAll('.scroll-card')) {
      const idx = Number(el.dataset.idx);
      const item = state.filtered[idx];
      if (item && item.name === name) {
        const seal = el.querySelector('.scroll-card-seal');
        if (seal) seal.hidden = !saved;
      }
    }
  }

  function toggleCollect(name) {
    if (!name) return;
    if (savedSet.has(name)) {
      savedSet.delete(name);
      if (window.CardsAudio) window.CardsAudio.tick();
    } else {
      savedSet.add(name);
      if (window.CardsAudio) window.CardsAudio.seal();
    }
    persistSaved();
    syncCollectButtons(name);
    if (state.savedOnly) applyFilters();
  }

  function setFlipped(next, animate = true) {
    state.flipped = Boolean(next);
    heroCard.classList.remove('is-tilting');
    heroCardScene.style.setProperty('--rx', '0deg');
    heroCardScene.style.setProperty('--ry', '0deg');
    if (state.flipTimer) {
      clearTimeout(state.flipTimer);
      state.flipTimer = null;
    }
    if (animate && !REDUCED_MOTION) {
      state.flipping = true;
      heroCard.classList.add('is-flipping');
      state.flipTimer = setTimeout(() => {
        state.flipping = false;
        heroCard.classList.remove('is-flipping');
        state.flipTimer = null;
      }, prefs.dur + 40);
    } else {
      state.flipping = false;
      heroCard.classList.remove('is-flipping');
    }
    heroCard.classList.toggle('is-flipped', state.flipped);
    $('flipBtn').textContent = state.flipped ? '翻回正面 (Space)' : '翻看背面 (Space)';
  }

  function playOpenAnimation(sourceEl) {
    if (REDUCED_MOTION || !heroCardScene.animate) return;
    const dur = Math.max(350, Math.min(1800, prefs.dur));
    if (prefs.openAnim === 'quick') {
      heroCardScene.animate(
        [{ transform: 'scale(0.9)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }],
        { duration: Math.min(360, dur * 0.45), easing: 'ease-out', fill: 'both' }
      );
      return;
    }
    if (prefs.openAnim === 'flip3d') {
      heroCardScene.animate(
        [
          { transform: 'rotateY(-86deg) scale(0.26)', opacity: 0.15 },
          { transform: 'rotateY(-36deg) scale(0.68)', opacity: 0.8, offset: 0.45 },
          { transform: 'rotateY(-7deg) scale(1.045)', opacity: 1, offset: 0.8 },
          { transform: 'rotateY(0deg) scale(1)', opacity: 1 },
        ],
        { duration: dur, easing: 'cubic-bezier(0.19, 0.88, 0.28, 1)', fill: 'both' }
      );
      return;
    }
    // 默认：flyin（从所点卡牌的真实屏幕位置立体飞入舞台正中）
    const targetRect = heroCardScene.getBoundingClientRect();
    let dx = 0, dy = 40, sc = 0.55;
    if (sourceEl && targetRect.width) {
      const sr = sourceEl.getBoundingClientRect();
      if (sr.width) {
        dx = (sr.left + sr.width / 2) - (targetRect.left + targetRect.width / 2);
        dy = (sr.top + sr.height / 2) - (targetRect.top + targetRect.height / 2);
        sc = Math.min(1, Math.max(0.32, sr.width / targetRect.width));
      }
    }
    heroCardScene.animate(
      [
        { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, -260px) rotateX(38deg) scale(${sc.toFixed(3)})`, opacity: 0.2 },
        { transform: `translate3d(${(dx * 0.14).toFixed(1)}px, ${(dy * 0.14).toFixed(1)}px, -30px) rotateX(8deg) scale(1.03)`, opacity: 1, offset: 0.72 },
        { transform: 'translate3d(0, 0, 0) rotateX(0deg) scale(1)', opacity: 1 },
      ],
      { duration: dur, easing: 'cubic-bezier(0.18, 0.9, 0.26, 1)', fill: 'both' }
    );
  }

  function updateCharUrl(name) {
    try {
      const base = window.location.href.split('#')[0];
      if (name) {
        const hash = '#' + encodeURIComponent(name);
        if (window.location.hash !== hash) history.replaceState(null, '', base + hash);
        document.title = `${name} · 人物图鉴 · 百鬼绘卷`;
      } else {
        if (window.location.hash) history.replaceState(null, '', base);
        document.title = '人物图鉴 · 百鬼绘卷 | 幻想乡万象录';
      }
    } catch { /* ignore */ }
  }

  function openInspect(idx, sourceEl = null, startFlipped = false) {
    const rec = state.filtered[idx];
    if (!rec) return;
    state.activeModalIdx = idx;
    setFlipped(startFlipped, false);
    renderInspectCard(rec);
    updateCharUrl(rec.name);
    document.body.classList.add('inspect-open');
    inspectModal.hidden = false;
    playOpenAnimation(sourceEl || document.querySelector(`.scroll-card[data-idx="${idx}"]`));
    if (window.CardsAudio) window.CardsAudio.draw();
    $('flipBtn').focus({ preventScroll: true });
  }

  function closeInspect() {
    if (inspectModal.hidden) return;
    inspectModal.hidden = true;
    document.body.classList.remove('inspect-open');
    setFlipped(false, false);
    updateCharUrl('');
    if (window.CardsAudio) window.CardsAudio.tick();
  }

  function stepModal(delta) {
    const len = state.filtered.length;
    if (len < 2 || state.activeModalIdx < 0) return;
    const nextIdx = (state.activeModalIdx + delta + len) % len;
    state.activeModalIdx = nextIdx;
    setFlipped(false, false);
    const nextRec = state.filtered[nextIdx];
    renderInspectCard(nextRec);
    updateCharUrl(nextRec.name);
    if (state.layout !== 'grid') moveToIndex(nextIdx);
    if (window.CardsAudio) window.CardsAudio.draw();
  }

  function jumpToChar(charName, startFlipped = false) {
    if (!charName || !byName.has(charName)) return false;
    let idx = state.filtered.findIndex((x) => x.name === charName);
    if (idx < 0) {
      $('searchInput').value = '';
      $('kindFilter').value = '';
      $('sectorFilter').value = '';
      $('workFilter').value = '';
      $('raceFilter').value = '';
      $('eraFilter').value = '';
      state.savedOnly = false;
      $('savedBtn').setAttribute('aria-pressed', 'false');
      if (!byName.get(charName).pic) $('picOnlyToggle').checked = false;
      applyFilters();
      idx = state.filtered.findIndex((x) => x.name === charName);
    }
    if (idx < 0) return false;
    state.pos = idx;
    state.vel = 0;
    state.snapTarget = idx;
    state.lastTickRounded = idx;
    if (state.layout !== 'grid') render3DFrame(performance.now());
    openInspect(idx, null, startFlipped);
    return true;
  }

  // 特写卡 3D 倾角与镭射光
  heroCardScene.addEventListener('pointermove', (e) => {
    if (state.flipped || state.flipping || REDUCED_MOTION) return;
    const rect = heroCardScene.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    const ry = (px - 0.5) * 24;
    const rx = (0.5 - py) * 22;
    heroCard.classList.add('is-tilting');
    heroCardScene.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
    heroCardScene.style.setProperty('--my', (py * 100).toFixed(1) + '%');
    heroCardScene.style.setProperty('--rx', rx.toFixed(2) + 'deg');
    heroCardScene.style.setProperty('--ry', ry.toFixed(2) + 'deg');
  });

  heroCardScene.addEventListener('pointerleave', () => {
    heroCard.classList.remove('is-tilting');
    heroCardScene.style.setProperty('--rx', '0deg');
    heroCardScene.style.setProperty('--ry', '0deg');
    heroCardScene.style.setProperty('--mx', '50%');
    heroCardScene.style.setProperty('--my', '50%');
  });

  heroCard.addEventListener('click', (e) => {
    const jumpBtn = e.target.closest('button[data-char-jump]');
    if (jumpBtn) {
      e.stopPropagation();
      jumpToChar(jumpBtn.dataset.charJump, true);
      return;
    }
    if (e.target.closest('a, button, summary, details') || (state.flipped && e.target.closest('.back-scroll'))) return;
    setFlipped(!state.flipped);
    if (window.CardsAudio) window.CardsAudio.flip();
  });

  // ===== 今日缘分 =====
  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function renderFortune(rec, isReroll = false) {
    state.fortuneRec = rec;
    setParticleTheme(rec.theme);
    $('fortuneDate').textContent = isReroll ? `${todayKey()} · 另卜一签` : `${todayKey()} · 今日旅伴`;
    $('fortuneColorDot').style.background = rec.theme.color;
    $('fortuneColorDot').style.color = rec.theme.color;
    $('fortuneColorName').textContent = `今日代表色：${rec.theme.name}（${rec.theme.color}）`;
    $('fortuneImg').src = `../people/art/${rec.pic}.webp`;
    $('fortuneImg').alt = rec.name;
    $('fortuneSector').textContent = [rec.sector, rec.race, rec.debut].filter(Boolean).join(' · ');
    $('fortuneCharName').textContent = rec.name;
    $('fortuneAbility').textContent = rec.ability || '翻开绘卷背面查看更多原作记录。';

    const locs = (rec.locs || []).slice(0, 3).map((l) => l.name).join('、') || '幻想乡各处';
    const rels = (rec.relations || []).slice(0, 3).map((r) => r.对象).join('、') || '待在星图中探索';
    $('fortuneExtra').innerHTML =
      `<div><span>相关地点：</span>${esc(locs)}</div>` +
      `<div><span>关联人物：</span>${esc(rels)}</div>`;

    const saved = savedSet.has(rec.name);
    $('fortuneCollectBtn').setAttribute('aria-pressed', String(saved));
    $('fortuneCollectText').textContent = saved ? '已印藏' : '盖印收藏';

    // 触发动画重播
    const wrap = $('fortuneCardWrap');
    wrap.style.animation = 'none';
    void wrap.offsetWidth;
    wrap.style.animation = '';
  }

  function openFortune(reroll = false) {
    if (!picItems.length) return;
    const idx = reroll
      ? Math.floor(Math.random() * picItems.length)
      : (hashString('gensokyo-daily-' + todayKey()) % picItems.length);
    renderFortune(picItems[idx], reroll);
    fortuneModal.hidden = false;
    if (window.CardsAudio) window.CardsAudio.fortune();
  }

  function closeFortune() {
    fortuneModal.hidden = true;
  }

  // ===== 事件绑定 =====
  $('layoutSwitch').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-layout]');
    if (btn) setLayout(btn.dataset.layout);
  });

  $('searchInput').addEventListener('input', applyFilters);
  $('kindFilter').addEventListener('change', () => {
    const k = $('kindFilter').value;
    if ((k === '组合与合集' || k === '考据补录') && $('picOnlyToggle').checked) {
      $('picOnlyToggle').checked = false;
    }
    applyFilters();
  });
  ['sectorFilter', 'workFilter', 'raceFilter', 'eraFilter', 'picOnlyToggle'].forEach((id) => {
    $(id).addEventListener('change', applyFilters);
  });

  function resetAllFilters() {
    $('searchInput').value = '';
    $('kindFilter').value = '';
    $('sectorFilter').value = '';
    $('workFilter').value = '';
    $('raceFilter').value = '';
    $('eraFilter').value = '';
    $('picOnlyToggle').checked = true;
    state.savedOnly = false;
    $('savedBtn').setAttribute('aria-pressed', 'false');
    applyFilters();
  }
  $('resetFilter').addEventListener('click', resetAllFilters);
  $('emptyReset').addEventListener('click', resetAllFilters);
  $('emptyIncludeText').addEventListener('click', () => {
    $('picOnlyToggle').checked = false;
    applyFilters();
  });

  $('savedBtn').addEventListener('click', () => {
    state.savedOnly = !state.savedOnly;
    $('savedBtn').setAttribute('aria-pressed', String(state.savedOnly));
    applyFilters();
  });

  // ===== 手感与音效设置浮窗 =====
  function syncPrefsUI() {
    document.documentElement.style.setProperty('--flip-dur', `${prefs.dur}ms`);
    document.body.classList.toggle('hover-calm', prefs.hoverStyle === 'calm');
    document.body.classList.toggle('hover-lively', prefs.hoverStyle === 'lively');
    if (window.CardsAudio) {
      window.CardsAudio.setStyle(prefs.sndStyle);
      window.CardsAudio.setVolume(prefs.vol);
    }
    $('soundBtn').setAttribute('aria-pressed', String(prefs.sndStyle !== 'off' && prefs.vol > 0));
    $('durRange').value = String(prefs.dur);
    $('durVal').textContent = `${prefs.dur}ms`;
    $('volRange').value = String(prefs.vol);
    $('volVal').textContent = `${prefs.vol}%`;
    for (const b of $('openAnimOpts').querySelectorAll('button')) {
      b.setAttribute('aria-pressed', String(b.dataset.open === prefs.openAnim));
    }
    for (const b of $('hoverAnimOpts').querySelectorAll('button')) {
      b.setAttribute('aria-pressed', String(b.dataset.hover === prefs.hoverStyle));
    }
    for (const b of $('sndStyleOpts').querySelectorAll('button')) {
      b.setAttribute('aria-pressed', String(b.dataset.snd === prefs.sndStyle));
    }
  }

  $('prefsBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    const open = $('prefsMenu').hidden;
    $('prefsMenu').hidden = !open;
    $('prefsBtn').setAttribute('aria-expanded', String(open));
  });
  $('prefsMenu').addEventListener('click', (e) => e.stopPropagation());
  document.addEventListener('click', () => {
    if (!$('prefsMenu').hidden) {
      $('prefsMenu').hidden = true;
      $('prefsBtn').setAttribute('aria-expanded', 'false');
    }
  });

  $('openAnimOpts').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-open]');
    if (!b) return;
    prefs.openAnim = b.dataset.open;
    savePrefs();
    syncPrefsUI();
  });
  $('hoverAnimOpts').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-hover]');
    if (!b) return;
    prefs.hoverStyle = b.dataset.hover;
    savePrefs();
    syncPrefsUI();
  });
  $('sndStyleOpts').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-snd]');
    if (!b) return;
    prefs.sndStyle = b.dataset.snd;
    if (prefs.sndStyle !== 'off' && prefs.vol === 0) prefs.vol = 80;
    savePrefs();
    syncPrefsUI();
    if (prefs.sndStyle !== 'off' && window.CardsAudio) window.CardsAudio.hover(1);
  });
  $('durRange').addEventListener('input', (e) => {
    prefs.dur = Number(e.target.value) || 1400;
    savePrefs();
    syncPrefsUI();
  });
  $('volRange').addEventListener('input', (e) => {
    prefs.vol = Number(e.target.value) || 0;
    savePrefs();
    syncPrefsUI();
  });

  let prevSndStyle = 'paper';
  $('soundBtn').addEventListener('click', () => {
    if (prefs.sndStyle === 'off' || prefs.vol <= 0) {
      prefs.sndStyle = prevSndStyle === 'off' ? 'paper' : prevSndStyle;
      if (prefs.vol <= 0) prefs.vol = 80;
    } else {
      prevSndStyle = prefs.sndStyle;
      prefs.sndStyle = 'off';
    }
    savePrefs();
    syncPrefsUI();
    if (prefs.sndStyle !== 'off' && window.CardsAudio) window.CardsAudio.hover(1);
  });
  syncPrefsUI();

  // ===== 背景音乐绑定 =====
  if (window.CardsBgm) {
    window.CardsBgm.setMode(prefs.bgmMode);
    window.CardsBgm.setVolume(prefs.bgmVol);

    function renderBgmUI(st) {
      $('bgmVolRange').value = String(st.volume);
      $('bgmVolVal').textContent = `${st.volume}%`;
      for (const b of $('bgmModeOpts').querySelectorAll('button')) {
        b.setAttribute('aria-pressed', String(b.dataset.bmode === st.mode));
      }
      const toggleBtn = $('bgmToggleBtn');
      toggleBtn.textContent = st.playing ? '⏸ 暂停' : (st.paused ? '▶ 继续' : '▶ 播放');
      toggleBtn.classList.toggle('is-playing', st.playing);
      $('prefsBtn').classList.toggle('bgm-live', st.playing);

      const listEl = $('bgmTrackList');
      listEl.innerHTML = '';
      st.tracks.forEach((t, idx) => {
        const row = document.createElement('div');
        row.className = 'bgm-item' + (t.active && (st.playing || st.paused) ? ' is-active' : '');
        const ic = t.active && st.playing ? '▶' : (t.active && st.paused ? '⏸' : '♪');
        row.innerHTML =
          `<span class="bgm-item-ic">${ic}</span>` +
          `<span class="bgm-item-name">${esc(t.name)}</span>` +
          (t.kind === 'local' ? `<span class="bgm-item-tag">本机</span><button type="button" class="bgm-item-rm" title="移除曲目" aria-label="移除曲目">×</button>` : '');
        row.addEventListener('click', (e) => {
          e.stopPropagation();
          if (e.target.closest('.bgm-item-rm')) {
            window.CardsBgm.removeLocalTrack(idx);
            return;
          }
          window.CardsBgm.play(idx);
        });
        listEl.appendChild(row);
      });
    }

    window.CardsBgm.subscribe(renderBgmUI);
    renderBgmUI(window.CardsBgm.getState());

    $('bgmToggleBtn').addEventListener('click', () => window.CardsBgm.toggle());
    $('bgmModeOpts').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-bmode]');
      if (!b) return;
      prefs.bgmMode = b.dataset.bmode;
      savePrefs();
      window.CardsBgm.setMode(prefs.bgmMode);
    });
    $('bgmVolRange').addEventListener('input', (e) => {
      prefs.bgmVol = Number(e.target.value) || 0;
      savePrefs();
      window.CardsBgm.setVolume(prefs.bgmVol);
    });
    $('bgmFileInput').addEventListener('change', (e) => {
      const files = e.target.files;
      if (files && files.length) window.CardsBgm.addLocalFiles(files);
      e.target.value = '';
    });
  }

  function setHudHidden(hidden) {
    state.hudHidden = Boolean(hidden);
    document.body.classList.toggle('hud-hidden', state.hudHidden);
    $('hideBtn').setAttribute('aria-pressed', String(state.hudHidden));
    $('restoreHudBtn').hidden = !state.hudHidden;
  }
  $('hideBtn').addEventListener('click', () => setHudHidden(!state.hudHidden));
  $('restoreHudBtn').addEventListener('click', () => setHudHidden(false));

  $('prevCardBtn').addEventListener('click', () => stepFocus(-1));
  $('nextCardBtn').addEventListener('click', () => stepFocus(1));
  $('inspectFocusBtn').addEventListener('click', () => {
    const idx = getFocusIndex();
    if (idx >= 0) openInspect(idx);
  });
  $('shuffleBtn').addEventListener('click', () => {
    if (!state.filtered.length) return;
    const idx = Math.floor(Math.random() * state.filtered.length);
    if (state.layout === 'grid') {
      openInspect(idx);
    } else {
      moveToIndex(idx);
    }
  });

  $('inspectBackdrop').addEventListener('click', closeInspect);
  $('closeInspectBtn').addEventListener('click', closeInspect);
  $('modalPrevBtn').addEventListener('click', () => stepModal(-1));
  $('modalNextBtn').addEventListener('click', () => stepModal(1));
  $('flipBtn').addEventListener('click', () => {
    setFlipped(!state.flipped);
    if (window.CardsAudio) window.CardsAudio.flip();
  });
  $('collectBtn').addEventListener('click', () => {
    const rec = state.filtered[state.activeModalIdx];
    if (rec) toggleCollect(rec.name);
  });
  $('zoomArtBtn').addEventListener('click', () => {
    const rec = state.filtered[state.activeModalIdx];
    if (!rec || !rec.pic) return;
    $('zoomImg').src = `../people/art/${rec.pic}.webp`;
    $('zoomImg').alt = rec.name;
    $('zoomCaption').textContent = `${rec.name} · 浮生同人立绘（AI 辅助生成）`;
    artZoomDialog.showModal();
  });
  $('closeZoomBtn').addEventListener('click', () => artZoomDialog.close());
  artZoomDialog.addEventListener('click', (e) => {
    if (e.target === artZoomDialog) artZoomDialog.close();
  });

  $('fortuneBtn').addEventListener('click', () => openFortune(false));
  $('fortuneBackdrop').addEventListener('click', closeFortune);
  $('closeFortuneBtn').addEventListener('click', closeFortune);
  $('fortuneRerollBtn').addEventListener('click', () => openFortune(true));
  $('fortuneCollectBtn').addEventListener('click', () => {
    if (state.fortuneRec) toggleCollect(state.fortuneRec.name);
  });
  $('fortuneOpenCardBtn').addEventListener('click', () => {
    if (!state.fortuneRec) return;
    const targetName = state.fortuneRec.name;
    closeFortune();
    let idx = state.filtered.findIndex((x) => x.name === targetName);
    if (idx < 0) {
      resetAllFilters();
      idx = state.filtered.findIndex((x) => x.name === targetName);
    }
    if (idx >= 0) {
      if (state.layout !== 'grid') moveToIndex(idx);
      openInspect(idx);
    }
  });

  // 键盘快捷键
  window.addEventListener('keydown', (e) => {
    if (e.target.matches('input, select, textarea')) return;
    if (e.key === 'Escape') {
      if (artZoomDialog.open) artZoomDialog.close();
      else if (!fortuneModal.hidden) closeFortune();
      else if (!inspectModal.hidden) closeInspect();
      else if (state.hudHidden) setHudHidden(false);
      return;
    }
    if (!inspectModal.hidden) {
      if (e.key === ' ') {
        e.preventDefault();
        setFlipped(!state.flipped);
        if (window.CardsAudio) window.CardsAudio.flip();
      } else if (e.key === 'ArrowLeft') stepModal(-1);
      else if (e.key === 'ArrowRight') stepModal(1);
      return;
    }
    if (!fortuneModal.hidden) return;

    if (e.key === '/') {
      e.preventDefault();
      $('searchInput').focus();
    } else if (e.key === 'ArrowLeft') stepFocus(-1);
    else if (e.key === 'ArrowRight') stepFocus(1);
    else if (e.key === 'Enter') {
      const idx = getFocusIndex();
      if (idx >= 0) openInspect(idx);
    } else if (e.key === '1') setLayout('fan');
    else if (e.key === '2') setLayout('helix');
    else if (e.key === '3') setLayout('ring');
    else if (e.key === '4') setLayout('grid');
    else if (e.key.toLowerCase() === 'd') openFortune(false);
    else if (e.key.toLowerCase() === 'h') setHudHidden(!state.hudHidden);
    else if (e.key.toLowerCase() === 'm') $('soundBtn').click();
  });

  // 主循环
  function tick(now) {
    stepParticles(now);
    render3DFrame(now);
    requestAnimationFrame(tick);
  }

  // 初始化与 URL 参数处理
  const params = new URLSearchParams(window.location.search);
  const initLayout = params.get('layout');
  if (initLayout && ['fan', 'helix', 'ring', 'grid'].includes(initLayout)) {
    state.layout = initLayout;
    for (const btn of $('layoutSwitch').querySelectorAll('button')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.layout === initLayout));
    }
  }
  applyFilters();

  function syncFromHash() {
    let hashName = '';
    try { hashName = decodeURIComponent(window.location.hash.slice(1)); } catch { hashName = ''; }
    if (hashName && byName.has(hashName)) {
      jumpToChar(hashName, false);
    } else if (!hashName && !inspectModal.hidden) {
      closeInspect();
    }
  }
  window.addEventListener('hashchange', syncFromHash);

  const initChar = params.get('char');
  let initHash = '';
  try { initHash = decodeURIComponent(window.location.hash.slice(1)); } catch { initHash = ''; }
  const targetChar = initChar || initHash;
  if (targetChar && byName.has(targetChar)) {
    jumpToChar(targetChar, false);
  } else if (params.get('fortune') === '1') {
    openFortune(false);
  }

  requestAnimationFrame(tick);
})();
