/* 3D Interactive Celestial Armillary & Living Nebula Engine — Touhou Gensokyo Constellation.
 * Zero external dependencies — Retina 2D Canvas with:
 *   - Spacious three-realm 3D layout & zoom/spotlight LOD (clean overview, rich close-up)
 *   - Mouse comet trail, rotating celestial lens halo, magnetic starlight tethers & particle wake
 *   - Spellcard-style geometric burst & spark particles on click
 *   - Occasional shooting stars, multi-layered volumetric nebulae & cascading arc energy pulses
 *   - Smooth 3D spherical orbit camera (static by default; optional slow cruise)
 */
(() => {
  const DATA = window.STAR_DATA;
  const GraphLib = window.ConstellationGraph;
  if (!DATA || !GraphLib) return;

  const graph = GraphLib.createGraph(DATA);
  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d');
  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Crisp inline SVG icons (zero emoji in structural UI)
  const SVG = {
    close: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>',
    pin: '<svg class="ico ico-xs" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/></svg>',
    swords: '<svg class="ico ico-xs" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M9.5 17.5L21 6V3h-3L6.5 14.5"/></svg>',
    path: '<svg class="ico ico-xs" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="18" r="2.5"/><circle cx="19" cy="6" r="2.5"/><path d="M7 16.5C11 13 13 11 17 7.5"/></svg>',
    link: '<svg class="ico ico-xs" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
    spark: '<svg class="ico ico-xs" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.1 6.1L20 11l-5.9 1.9L12 19l-2.1-6.1L4 11l5.9-1.9z"/></svg>',
    arrowUpRight: '<svg class="ico ico-xs" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>',
  };

  // Vertical 3D realm altitude (Y-axis: +Y Heaven/Moon, 0 Gensokyo Surface, -Y Netherworld/Underworld)
  const SECTOR_ALTITUDE = {
    M_HEAVEN: 235,
    F16: 195,
    M_MAKAI: 145,
    F02: 64,
    F11: 56,
    F12: 28,
    F13: 22,
    F01: 12,
    F10: 0,
    M_FOREST: 4,
    F17: -4,
    F18: 4,
    F03: 8,
    F04: -8,
    F15: 0,
    F20: -108,
    F05: -118,
    F19: -178,
    F14: -186,
    F06: -232,
    F07: -236,
    F08: -228,
    F09: -240,
    M_OUTER: 0,
  };

  // Core UI & 3D Camera State (Static by default — zero unintended spin!)
  let theme = 'astrolabe';  // astrolabe | nebula | parchment
  let layout = 'astrolabe'; // astrolabe | nebula
  let W = window.innerWidth;
  let H = window.innerHeight;
  let DPR = Math.min(window.devicePixelRatio || 1, 2);

  const FOV = 960;
  let autoSpin = false;
  let ringSpinAngle = 0.35;
  let activePreset = 'orbit';

  // Opening cinematic reveal progress (0 -> 1 over ~0.9s)
  let revealProgress = prefersReducedMotion ? 1 : 0;

  // Camera starts slightly further out and glides smoothly to default orbit on load
  const cam = { yaw: -0.36, pitch: 0.56, dist: prefersReducedMotion ? 1480 : 1820, tx: 0, ty: 12, tz: 0 };
  const targetCam = { yaw: -0.36, pitch: 0.46, dist: 1480, tx: 0, ty: 12, tz: 0 };
  let vYaw = 0;
  let vPitch = 0;

  let onlyCanon = false;
  let hideEncounters = false;
  let showMatchup = true;
  let filterSector = 'ALL';
  let selectedNode = null;
  let selectedEdge = null;
  let hoveredNode = null;
  let hoveredEdge = null;
  let activeIncident = null;
  let pathNodes = null;
  let pathEdges = null;
  let pathOrderList = null; // ordered array of node ids for cascading pulse
  let tick = 0;

  // Mouse Interactive FX State (Comet Trail, Celestial Lens, Spark Bursts)
  const mouse = { x: -999, y: -999, vx: 0, vy: 0, active: false, speed: 0 };
  const cursorTrail = []; // [{x, y, age}]
  const cursorSparks = []; // [{x, y, vx, vy, age, maxAge, size, color}]
  const bursts = []; // 3D geometric spellcard ring bursts [{x,y,z,age,color}]
  const shootingStars = []; // [{x,y,vx,vy,len,age,maxAge}]

  function hash(i, salt = 1) {
    const s = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  // 1. Deep 3D Skybox Stars (480 stars on celestial sphere)
  const skyStars = Array.from({ length: 480 }, (_, i) => {
    const u = hash(i, 1) * 2 - 1;
    const phi = hash(i, 2) * Math.PI * 2;
    const s = Math.sqrt(Math.max(0, 1 - u * u));
    const R = 2600;
    return {
      x: s * Math.cos(phi) * R,
      y: u * R,
      z: s * Math.sin(phi) * R,
      size: 0.55 + hash(i, 3) * 1.75,
      alpha: 0.16 + hash(i, 4) * 0.62,
      phase: hash(i, 5) * Math.PI * 2,
      warm: hash(i, 6) > 0.52,
    };
  });

  // 2. Multi-tone Tilted Milky Way Dust Band
  const galaxyBand = Array.from({ length: 120 }, (_, i) => {
    const ang = (i / 120) * Math.PI * 2 + hash(i, 9) * 0.22;
    const spread = (hash(i, 10) - 0.5) * 320;
    const R = 1850 + (hash(i, 11) - 0.5) * 280;
    const tilt = 0.52;
    const bx = Math.cos(ang) * R;
    const by = spread;
    const bz = Math.sin(ang) * R;
    const palette = ['#4c7db5', '#8b6bc4', '#c97ba8', '#529fa3'];
    return {
      x: bx,
      y: by * Math.cos(tilt) - bz * Math.sin(tilt),
      z: by * Math.sin(tilt) + bz * Math.cos(tilt),
      r: 44 + hash(i, 12) * 95,
      hue: palette[i % palette.length],
    };
  });

  // 3. Floating 3D Ambient Sakura Petals & Celestial Motes (react gently to mouse wake!)
  const ambientPetals = Array.from({ length: 48 }, (_, i) => ({
    x: (hash(i, 21) - 0.5) * 1550,
    y: (hash(i, 22) - 0.5) * 820,
    z: (hash(i, 23) - 0.5) * 1550,
    vx: 0,
    vy: -0.24 - hash(i, 24) * 0.34,
    vz: 0,
    drift: hash(i, 25) * Math.PI * 2,
    rot: hash(i, 26) * Math.PI * 2,
    vRot: (hash(i, 27) - 0.5) * 0.032,
    size: 2.3 + hash(i, 28) * 3.5,
    isSakura: i % 2 === 0,
  }));

  // 4. Offscreen Washi Paper Texture for Parchment Theme
  const paperCanvas = document.createElement('canvas');
  paperCanvas.width = 256;
  paperCanvas.height = 256;
  const pctx = paperCanvas.getContext('2d');
  pctx.fillStyle = '#f3ebda';
  pctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    pctx.fillStyle = i % 3 === 0 ? 'rgba(130,104,68,0.036)' : 'rgba(255,252,244,0.06)';
    pctx.fillRect(x, y, 2, 1);
  }
  const paperPattern = ctx.createPattern(paperCanvas, 'repeat');

  // Build 3D Node & Edge Structures
  const sectorMap = new Map(DATA.sectors.map((s) => [s.id, s]));
  const nodeMap = new Map();
  const nodes = DATA.nodes.map((n, i) => {
    const obj = {
      ...n,
      idx: i,
      x: 0, y: 0, z: 0,
      ax: 0, ay: 0, az: 0,
      nx: 0, ny: 0, nz: 0,
      vx: 0, vy: 0, vz: 0,
      sx: 0, sy: 0, sz: 0, sScale: 1, visible: true,
      labelAlpha: 0,
      lxOff: 0, lyOff: 0,
      isSectorLeader: false,
      r: n.degree >= 8 ? 9.4 : n.degree >= 5 ? 6.8 : n.degree >= 2 ? 4.8 : 3.2,
      starRank: n.degree >= 8 ? 1 : n.degree >= 5 ? 2 : n.degree >= 2 ? 3 : 4,
    };
    nodeMap.set(n.id, obj);
    return obj;
  });

  const edges = DATA.edges
    .map((e, i) => ({
      ...e,
      idx: i,
      src: nodeMap.get(e.source),
      tgt: nodeMap.get(e.target),
      sameSector: false,
      pulseOffset: hash(i, 41),
      pulseSpeed: 0.0028 + hash(i, 42) * 0.0024,
    }))
    .filter((e) => e.src && e.tgt);
  edges.forEach((e) => {
    e.sameSector = e.src.sector === e.tgt.sector;
  });

  const adj = new Map(nodes.map((n) => [n.id, []]));
  edges.forEach((e) => {
    adj.get(e.source).push({ to: e.target, edge: e });
    adj.get(e.target).push({ to: e.source, edge: e });
  });

  // Spacious 4-Ring 3D Coordinates (wider spacing eliminates middle clutter!)
  const RING_RADII = [180, 360, 535, 690];
  const bySector = new Map();
  nodes.forEach((n) => {
    if (!bySector.has(n.sector)) bySector.set(n.sector, []);
    bySector.get(n.sector).push(n);
  });

  const sectorAnchors = new Map();
  DATA.sectors.forEach((sec) => {
    const list = (bySector.get(sec.id) || []).sort(
      (a, b) => b.degree - a.degree || a.id.localeCompare(b.id, 'zh-CN')
    );
    if (list.length && sec.id !== 'M_OUTER') {
      list[0].isSectorLeader = true;
    }

    const baseR = RING_RADII[sec.ring];
    const baseAngle = (sec.angle * Math.PI) / 180;
    const baseY = SECTOR_ALTITUDE[sec.id] ?? 0;

    sectorAnchors.set(sec.id, {
      x: Math.cos(baseAngle) * baseR,
      y: baseY,
      z: Math.sin(baseAngle) * baseR,
      angle: baseAngle,
      r: baseR,
      count: list.length,
    });

    const isOuterScatter = sec.id === 'M_OUTER';
    const spreadSpan = sec.ring === 0 ? 0.78 : sec.ring === 1 ? 0.30 : sec.ring === 2 ? 0.32 : 0.38;

    list.forEach((n, idx) => {
      if (isOuterScatter) {
        const frac = (idx + 0.5) / list.length;
        const ang = frac * Math.PI * 2 + 0.2;
        const r = RING_RADII[3] + ((idx % 3) - 1) * 28;
        n.ax = Math.cos(ang) * r;
        n.az = Math.sin(ang) * r;
        n.ay = Math.sin(ang * 3) * 95 + ((idx % 5) - 2) * 16;
      } else if (idx === 0) {
        n.ax = Math.cos(baseAngle) * baseR;
        n.az = Math.sin(baseAngle) * baseR;
        n.ay = baseY;
      } else {
        const tier = Math.floor((idx - 1) / 5);
        const posInTier = (idx - 1) % 5;
        const side = posInTier % 2 === 0 ? 1 : -1;
        const step = Math.ceil((posInTier + 1) / 2);
        const angleOff = side * step * (spreadSpan / (3.0 + tier * 0.42));
        const rOff = (tier % 2 === 0 ? 1 : -1) * (28 + tier * 17) + ((idx % 3) - 1) * 16;
        const r = Math.max(60, baseR + rOff);
        const ang = baseAngle + angleOff;
        n.ax = Math.cos(ang) * r;
        n.az = Math.sin(ang) * r;
        n.ay = baseY + ((idx % 5) - 2) * 13 + Math.sin(idx * 1.7) * 10;
      }
      // Spread nebula galaxies out cleanly with breathing room between factions
      n.nx = n.ax * 1.06;
      n.ny = n.ay * 1.18;
      n.nz = n.az * 1.06;
      n.x = n.ax;
      n.y = n.ay;
      n.z = n.az;
    });
  });

  // Gentle 3D relaxation for Astrolabe
  for (let iter = 0; iter < 42; iter++) {
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        const dx = b.ax - a.ax;
        const dy = b.ay - a.ay;
        const dz = b.az - a.az;
        const dist = Math.hypot(dx, dy, dz) || 0.01;
        const minD = (a.r + b.r) * 2.7 + 18;
        if (dist < minD) {
          const push = (minD - dist) * 0.22;
          const ux = dx / dist;
          const uy = dy / dist;
          const uz = dz / dist;
          a.ax -= ux * push; a.ay -= uy * push * 0.45; a.az -= uz * push;
          b.ax += ux * push; b.ay += uy * push * 0.45; b.az += uz * push;
        }
      }
    }
  }

  // Spacious 3D Spring-Force Physics for Nebula Galaxies (tight inside sector, wide space between sectors!)
  function stepNebula3D(alpha = 0.35, dragged = null) {
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        const dx = b.nx - a.nx;
        const dy = b.ny - a.ny;
        const dz = b.nz - a.nz;
        const d2 = dx * dx + dy * dy + dz * dz + 36;
        if (d2 > 290 * 290) continue;
        const d = Math.sqrt(d2);
        const rep = a.sector === b.sector ? 2200 : 3800;
        const f = (rep / d2) * alpha;
        const fx = (dx / d) * f;
        const fy = (dy / d) * f;
        const fz = (dz / d) * f;
        if (a !== dragged) { a.vx -= fx; a.vy -= fy; a.vz -= fz; }
        if (b !== dragged) { b.vx += fx; b.vy += fy; b.vz += fz; }
      }
    }
    for (const e of edges) {
      const a = e.src;
      const b = e.tgt;
      const dx = b.nx - a.nx;
      const dy = b.ny - a.ny;
      const dz = b.nz - a.nz;
      const d = Math.hypot(dx, dy, dz) || 1;
      // Keep intra-faction constellations crisp; let cross-faction edges stretch gently without collapsing sectors together
      const desired = e.sameSector ? 62 : 240;
      const k = (e.sameSector ? 0.022 : 0.0018) * alpha;
      const f = (d - desired) * k;
      const fx = (dx / d) * f;
      const fy = (dy / d) * f;
      const fz = (dz / d) * f;
      if (a !== dragged) { a.vx += fx; a.vy += fy; a.vz += fz; }
      if (b !== dragged) { b.vx -= fx; b.vy -= fy; b.vz -= fz; }
    }
    for (const n of nodes) {
      if (n === dragged) continue;
      const anc = sectorAnchors.get(n.sector);
      if (anc && n.sector !== 'M_OUTER') {
        n.vx += (anc.x * 1.06 - n.nx) * 0.024 * alpha;
        n.vy += (anc.y * 1.18 - n.ny) * 0.024 * alpha;
        n.vz += (anc.z * 1.06 - n.nz) * 0.024 * alpha;
      } else if (n.sector === 'M_OUTER') {
        n.vx += (n.ax * 1.06 - n.nx) * 0.015 * alpha;
        n.vy += (n.ay * 1.12 - n.ny) * 0.015 * alpha;
        n.vz += (n.az * 1.06 - n.nz) * 0.015 * alpha;
      }
      n.vx *= 0.80; n.vy *= 0.80; n.vz *= 0.80;
      n.nx += n.vx; n.ny += n.vy; n.nz += n.vz;
    }
  }
  for (let i = 0; i < 110; i++) stepNebula3D(0.66);
  nodes.forEach((n) => {
    n.vx = 0; n.vy = 0; n.vz = 0;
    n.x = n.ax; n.y = n.ay; n.z = n.az;
  });

  // 3D Camera Basis & Projection Math
  let camBasis = null;
  function updateCameraBasis() {
    const cy = Math.cos(cam.yaw);
    const sy = Math.sin(cam.yaw);
    const cp = Math.cos(cam.pitch);
    const sp = Math.sin(cam.pitch);

    const ex = cam.tx + cam.dist * cp * sy;
    const ey = cam.ty + cam.dist * sp;
    const ez = cam.tz + cam.dist * cp * cy;

    let fx = cam.tx - ex;
    let fy = cam.ty - ey;
    let fz = cam.tz - ez;
    const fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl; fy /= fl; fz /= fl;

    let rx = -fz;
    let ry = 0;
    let rz = fx;
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl; rz /= rl;

    const ux = ry * fz - rz * fy;
    const uy = rz * fx - rx * fz;
    const uz = rx * fy - ry * fx;

    camBasis = { ex, ey, ez, fx, fy, fz, rx, ry, rz, ux, uy, uz };
  }

  function project(wx, wy, wz) {
    const b = camBasis;
    const dx = wx - b.ex;
    const dy = wy - b.ey;
    const dz = wz - b.ez;
    const cz = dx * b.fx + dy * b.fy + dz * b.fz;
    if (cz < 40) return null;
    const cx = dx * b.rx + dy * b.ry + dz * b.rz;
    const cy = dx * b.ux + dy * b.uy + dz * b.uz;
    const s = FOV / cz;
    return { x: W / 2 + cx * s, y: H / 2 - cy * s, z: cz, scale: s };
  }

  function projectSky(wx, wy, wz) {
    const b = camBasis;
    const cz = wx * b.fx + wy * b.fy + wz * b.fz;
    if (cz < 40) return null;
    const cx = wx * b.rx + wy * b.ry + wz * b.rz;
    const cy = wx * b.ux + wy * b.uy + wz * b.uz;
    const s = FOV / cz;
    return { x: W / 2 + cx * s, y: H / 2 - cy * s, z: cz, scale: s };
  }

  // Spawn sparks & spellcard bursts
  function spawnClickBurst(n) {
    bursts.push({ x: n.x, y: n.y, z: n.z, age: 0, color: n.color });
    if (prefersReducedMotion || !n.visible) return;
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 1.6 + Math.random() * 3.2;
      cursorSparks.push({
        x: n.sx,
        y: n.sy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        age: 0,
        maxAge: 28 + Math.random() * 18,
        size: 1.4 + Math.random() * 1.9,
        color: theme === 'parchment' ? '#a83828' : i % 2 === 0 ? '#fff0bd' : n.color,
      });
    }
  }

  function maybeSpawnShootingStar() {
    if (prefersReducedMotion || theme === 'parchment') return;
    if (shootingStars.length < 2 && Math.random() < 0.008) {
      const startX = W * (0.15 + Math.random() * 0.75);
      const startY = H * (0.05 + Math.random() * 0.35);
      const ang = Math.PI * (0.68 + Math.random() * 0.16);
      const spd = 11 + Math.random() * 7;
      shootingStars.push({
        x: startX,
        y: startY,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        len: 75 + Math.random() * 70,
        age: 0,
        maxAge: 34 + Math.random() * 20,
      });
    }
  }

  // Populate Controls
  const sectorSelect = document.getElementById('sectorSelect');
  DATA.sectors.forEach((s) => {
    const opt = document.createElement('option');
    opt.value = s.id;
    opt.textContent = `${s.name} (${(bySector.get(s.id) || []).length})`;
    sectorSelect.appendChild(opt);
  });

  const charDatalist = document.getElementById('charDatalist');
  nodes.forEach((n) => {
    const opt = document.createElement('option');
    opt.value = n.id;
    charDatalist.appendChild(opt);
  });

  const tlStrip = document.getElementById('tlStrip');
  DATA.incidents.forEach((inc) => {
    const btn = document.createElement('button');
    btn.className = 'tl-chip';
    btn.dataset.inc = inc.id;
    btn.textContent = `${inc.id.replace('INC-', '#')} ${inc.title.replace(/（.*?）/g, '')}`;
    btn.onclick = () => selectIncident(inc);
    tlStrip.appendChild(btn);
  });

  function updateHeaderStats() {
    const m = DATA.meta;
    const layoutTag = layout === 'nebula' ? '3D 星云' : '立体星盘';
    const titles = {
      astrolabe: ['幻想乡 · 浑天星官图', `${m.characters} 星 · ${m.canonRelations} 原作弧 · ${layoutTag}`],
      nebula: ['幻想乡 · 流光星云图', `${m.characters} 星 · ${m.incidents} 场官方异变 · ${layoutTag}`],
      parchment: ['幻想乡 · 求闻星官图', `宣纸博物版 · A原作 / B汇编 · ${layoutTag}`],
    };
    document.getElementById('brandTitle').textContent = titles[theme][0];
    document.getElementById('brandSub').textContent = titles[theme][1];
    document.getElementById('sealChar').textContent = theme === 'parchment' ? '录' : theme === 'nebula' ? '穹' : '星';
    document.getElementById('layoutLabel').textContent = layout === 'nebula' ? '切星盘' : '切星云';
    document.getElementById('hintMsg').textContent =
      layout === 'nebula'
        ? '移鼠标提灯探星 · 左键转镜头 · 拖星拽动星团 · 滚轮推拉'
        : '移鼠标提灯探星 · 左键转镜头 · 拖星弹性拨动 · 滚轮推拉';
  }
  updateHeaderStats();

  function isMobile() {
    return W <= 760;
  }

  function applyPreset(presetName, keepYaw = false) {
    activePreset = presetName;
    document.querySelectorAll('.cam-preset').forEach((b) =>
      b.classList.toggle('active', b.dataset.preset === presetName)
    );
    const mobileScale = isMobile() ? 1.48 : 1;
    const drawerShift = !isMobile() && document.getElementById('drawer').classList.contains('open');
    targetCam.tx = 0;
    targetCam.ty = presetName === 'side' ? -12 : 12;
    targetCam.tz = 0;
    if (presetName === 'orbit') {
      targetCam.pitch = 0.46;
      targetCam.dist = (drawerShift ? 1620 : 1480) * mobileScale;
      if (!keepYaw) targetCam.yaw = -0.36;
    } else if (presetName === 'top') {
      targetCam.pitch = 1.38;
      targetCam.dist = (drawerShift ? 1740 : 1620) * mobileScale;
    } else if (presetName === 'side') {
      targetCam.pitch = 0.10;
      targetCam.dist = (drawerShift ? 1640 : 1500) * mobileScale;
    }
  }

  function fitAll() {
    applyPreset(activePreset, true);
  }

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  resize();
  applyPreset('orbit', false);
  if (prefersReducedMotion) Object.assign(cam, targetCam);
  window.addEventListener('resize', () => {
    resize();
  });

  function isEdgeVisible(e) {
    return graph.isEdgeAllowed(e, { onlyCanon, showMatchup, hideEncounters });
  }

  function getFocusState() {
    const focusNodes = new Set();
    const focusEdges = new Set();
    let hasFocus = false;

    if (pathNodes && pathNodes.size) {
      hasFocus = true;
      pathNodes.forEach((id) => focusNodes.add(id));
      pathEdges.forEach((i) => focusEdges.add(i));
      return { hasFocus, focusNodes, focusEdges };
    }
    if (activeIncident) {
      hasFocus = true;
      activeIncident.chars.forEach((id) => focusNodes.add(id));
      edges.forEach((e) => {
        if (isEdgeVisible(e) && focusNodes.has(e.source) && focusNodes.has(e.target)) focusEdges.add(e.idx);
      });
      return { hasFocus, focusNodes, focusEdges };
    }
    if (selectedEdge) {
      hasFocus = true;
      focusNodes.add(selectedEdge.source);
      focusNodes.add(selectedEdge.target);
      focusEdges.add(selectedEdge.idx);
      return { hasFocus, focusNodes, focusEdges };
    }
    const active = selectedNode || hoveredNode;
    if (active) {
      hasFocus = true;
      focusNodes.add(active.id);
      for (const { to, edge } of adj.get(active.id)) {
        if (isEdgeVisible(edge)) {
          focusNodes.add(to);
          focusEdges.add(edge.idx);
        }
      }
      return { hasFocus, focusNodes, focusEdges };
    }
    if (hoveredEdge) {
      hasFocus = true;
      focusNodes.add(hoveredEdge.source);
      focusNodes.add(hoveredEdge.target);
      focusEdges.add(hoveredEdge.idx);
      return { hasFocus, focusNodes, focusEdges };
    }
    if (filterSector !== 'ALL') {
      hasFocus = true;
      nodes.forEach((n) => {
        if (n.sector === filterSector) focusNodes.add(n.id);
      });
      edges.forEach((e) => {
        if (isEdgeVisible(e) && (focusNodes.has(e.source) || focusNodes.has(e.target))) focusEdges.add(e.idx);
      });
      return { hasFocus, focusNodes, focusEdges };
    }
    return { hasFocus, focusNodes, focusEdges };
  }

  // Draw a 3D ring with depth-attenuated segments
  function draw3DRing(radius, yOffset, tiltX, tiltZ, rotY, colorFront, colorBack, width, dashed = false, ticks = 0) {
    const segs = 84;
    const pts = [];
    const ctxX = Math.cos(tiltX), stxX = Math.sin(tiltX);
    const ctzZ = Math.cos(tiltZ), stzZ = Math.sin(tiltZ);

    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2 + rotY;
      const px = Math.cos(a) * radius;
      const py = 0;
      const pz = Math.sin(a) * radius;
      const y1 = py * ctxX - pz * stxX;
      const z1 = py * stxX + pz * ctxX;
      const x2 = px * ctzZ - y1 * stzZ;
      const y2 = px * stzZ + y1 * ctzZ + yOffset;
      pts.push(project(x2, y2, z1));
    }

    ctx.save();
    ctx.lineWidth = width;
    if (dashed) ctx.setLineDash([5, 6]);
    for (let i = 0; i < segs; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if (!a || !b) continue;
      ctx.strokeStyle = (a.z + b.z) * 0.5 < cam.dist ? colorFront : colorBack;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    if (ticks > 0) {
      for (let t = 0; t < ticks; t++) {
        const a = (t / ticks) * Math.PI * 2 + rotY;
        const len = t % 6 === 0 ? 20 : 9;
        const p0 = project(Math.cos(a) * radius, yOffset, Math.sin(a) * radius);
        const p1 = project(Math.cos(a) * (radius + len), yOffset, Math.sin(a) * (radius + len));
        if (!p0 || !p1) continue;
        ctx.strokeStyle = t % 6 === 0 ? colorFront : colorBack;
        ctx.lineWidth = t % 6 === 0 ? 1.15 : 0.7;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawSkyAndBackdrop() {
    const isLight = theme === 'parchment';
    if (isLight) {
      ctx.fillStyle = paperPattern || '#f3ebda';
      ctx.fillRect(0, 0, W, H);
      const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.max(W, H) * 0.75);
      vg.addColorStop(0, 'rgba(255, 250, 238, 0.25)');
      vg.addColorStop(1, 'rgba(130, 102, 62, 0.18)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = 'rgba(166, 58, 43, 0.34)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(10, 10, W - 20, H - 20);
      ctx.strokeStyle = 'rgba(42, 62, 60, 0.16)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(14, 14, W - 28, H - 28);
    } else if (theme === 'nebula') {
      const g = ctx.createRadialGradient(W * 0.48, H * 0.46, 30, W / 2, H / 2, Math.max(W, H) * 0.85);
      g.addColorStop(0, '#13173a');
      g.addColorStop(0.5, '#070918');
      g.addColorStop(1, '#02030a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    } else {
      const g = ctx.createRadialGradient(W * 0.5, H * 0.48, 30, W / 2, H / 2, Math.max(W, H) * 0.80);
      g.addColorStop(0, '#0e292f');
      g.addColorStop(0.52, '#061317');
      g.addColorStop(1, '#02070a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }

    // 3D Skybox Milky Way & Starfield
    if (!isLight) {
      for (const gb of galaxyBand) {
        const p = projectSky(gb.x, gb.y, gb.z);
        if (!p || p.x < -140 || p.x > W + 140 || p.y < -140 || p.y > H + 140) continue;
        const rad = gb.r * (theme === 'nebula' ? 1.38 : 0.92);
        const ng = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, rad);
        const tint = theme === 'nebula' ? gb.hue : '#5d9398';
        ng.addColorStop(0, tint + (theme === 'nebula' ? '1a' : '12'));
        ng.addColorStop(1, tint + '00');
        ctx.fillStyle = ng;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const s of skyStars) {
        const p = projectSky(s.x, s.y, s.z);
        if (!p || p.x < -10 || p.x > W + 10 || p.y < -10 || p.y > H + 10) continue;
        const tw = prefersReducedMotion ? 0.78 : 0.52 + 0.48 * Math.sin(tick * 0.026 + s.phase);
        const a = s.alpha * tw;
        ctx.fillStyle = s.warm
          ? `rgba(248, 226, 184, ${a.toFixed(3)})`
          : `rgba(192, 218, 255, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, s.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // Occasional graceful shooting stars across deep sky
      maybeSpawnShootingStar();
      for (let i = shootingStars.length - 1; i >= 0; i--) {
        const st = shootingStars[i];
        st.x += st.vx;
        st.y += st.vy;
        st.age++;
        if (st.age > st.maxAge) { shootingStars.splice(i, 1); continue; }
        const life = Math.sin((st.age / st.maxAge) * Math.PI);
        const mag = Math.hypot(st.vx, st.vy) || 1;
        const tx = st.x - (st.vx / mag) * st.len;
        const ty = st.y - (st.vy / mag) * st.len;
        const grad = ctx.createLinearGradient(st.x, st.y, tx, ty);
        grad.addColorStop(0, `rgba(255, 248, 224, ${(life * 0.92).toFixed(3)})`);
        grad.addColorStop(0.35, `rgba(195, 224, 255, ${(life * 0.45).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(195, 224, 255, 0)');
        ctx.save();
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.fillStyle = `rgba(255, 252, 238, ${life.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(st.x, st.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 3D Armillary Rings OR Multi-Layered Volumetric Nebulae
    if (layout === 'astrolabe') {
      const fCol = isLight
        ? 'rgba(166, 58, 43, 0.36)'
        : theme === 'nebula'
          ? 'rgba(182, 202, 255, 0.28)'
          : 'rgba(236, 204, 134, 0.30)';
      const bCol = isLight
        ? 'rgba(35, 71, 94, 0.14)'
        : theme === 'nebula'
          ? 'rgba(130, 152, 222, 0.10)'
          : 'rgba(232, 198, 126, 0.09)';

      RING_RADII.forEach((rr, idx) => {
        draw3DRing(rr, 0, 0, 0, 0, idx === 3 ? fCol : bCol, bCol, idx === 3 ? 1.25 : 0.85, false, idx === 3 ? 72 : 0);
      });

      ctx.save();
      ctx.strokeStyle = isLight ? 'rgba(35, 71, 94, 0.085)' : 'rgba(232, 198, 126, 0.06)';
      ctx.lineWidth = 0.8;
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        const p0 = project(Math.cos(a) * 52, 0, Math.sin(a) * 52);
        const p1 = project(Math.cos(a) * 705, 0, Math.sin(a) * 705);
        if (!p0 || !p1) continue;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      ctx.restore();

      // 2 Tilted 3D Armillary Brass Rings (static by default; rotate gently during cruise)
      draw3DRing(745, 0, 0.42, 0.18, ringSpinAngle, fCol, bCol, 1.15, false, 0);
      draw3DRing(785, 0, -1.06, 0.34, -ringSpinAngle * 0.72, bCol, bCol, 0.85, true, 0);

      // Heaven & Abyss altitude rings
      draw3DRing(320, 210, 0, 0, 0, bCol, bCol, 0.75, true, 0);
      draw3DRing(370, -220, 0, 0, 0, bCol, bCol, 0.75, true, 0);

      if (Math.abs(cam.pitch) < 0.95) {
        ctx.save();
        ctx.font = '600 11.5px "STSong", "Songti SC", serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = isLight ? 'rgba(128, 52, 38, 0.56)' : 'rgba(236, 208, 146, 0.46)';
        const pTop = project(0, 260, 0);
        const pBot = project(0, -295, 0);
        if (pTop) ctx.fillText('天穹 · 月都与云海', pTop.x, pTop.y);
        if (pBot) ctx.fillText('深渊 · 幽冥、地底与畜生界', pBot.x, pBot.y);
        ctx.restore();
      }
    } else {
      // Multi-layered volumetric nebula clouds behind each sector galaxy
      DATA.sectors.forEach((sec, sIdx) => {
        if (sec.id === 'M_OUTER') return;
        const list = bySector.get(sec.id);
        if (!list || list.length < 2) return;
        let cx = 0, cy = 0, cz = 0;
        list.forEach((n) => { cx += n.x; cy += n.y; cz += n.z; });
        cx /= list.length; cy /= list.length; cz /= list.length;
        const p = project(cx, cy, cz);
        if (!p) return;

        const baseRad = Math.max(54, Math.sqrt(list.length) * 66 * p.scale);
        const breathe = prefersReducedMotion ? 1 : 0.95 + 0.05 * Math.sin(tick * 0.02 + sIdx);
        // 2 offset glowing nebula wisps for rich cosmic cloud look
        for (let layer = 0; layer < 2; layer++) {
          const ox = (layer === 0 ? -0.18 : 0.2) * baseRad;
          const oy = (layer === 0 ? -0.1 : 0.14) * baseRad;
          const rad = baseRad * (layer === 0 ? 1.15 : 0.78) * breathe;
          const ng = ctx.createRadialGradient(p.x + ox, p.y + oy, 3, p.x + ox, p.y + oy, rad);
          ng.addColorStop(0, sec.color + (isLight ? '1b' : layer === 0 ? '26' : '34'));
          ng.addColorStop(0.5, sec.color + (isLight ? '08' : '0e'));
          ng.addColorStop(1, sec.color + '00');
          ctx.fillStyle = ng;
          ctx.beginPath();
          ctx.arc(p.x + ox, p.y + oy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    }
  }

  function drawAmbientPetals() {
    if (prefersReducedMotion) return;
    const isLight = theme === 'parchment';
    for (const pt of ambientPetals) {
      pt.y += pt.vy + pt.vy * 0;
      pt.x += Math.sin(tick * 0.012 + pt.drift) * 0.3 + pt.vx;
      pt.z += Math.cos(tick * 0.01 + pt.drift) * 0.25 + pt.vz;
      pt.vx *= 0.92;
      pt.vz *= 0.92;
      pt.rot += pt.vRot;
      if (pt.y < -420) pt.y = 420;

      const p = project(pt.x, pt.y, pt.z);
      if (!p || p.x < -20 || p.x > W + 20 || p.y < -20 || p.y > H + 20) continue;

      // Mouse fluid wake: cursor gently swirls nearby floating petals/motes!
      if (mouse.active && mouse.speed > 1.5 && camBasis) {
        const md = Math.hypot(p.x - mouse.x, p.y - mouse.y);
        if (md < 120) {
          const push = (1 - md / 120) * 0.26;
          pt.vx += (mouse.vx * camBasis.rx - mouse.vy * camBasis.ux) * push;
          pt.vz += (mouse.vx * camBasis.rz - mouse.vy * camBasis.uz) * push;
          pt.vRot += 0.008;
        }
      }
      pt.vRot *= 0.97;

      const depthAlpha = Math.max(0.08, Math.min(0.68, (2200 - p.z) / 1500));
      const sz = pt.size * p.scale * 1.2;
      if (sz < 0.6) continue;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(pt.rot);
      if (theme === 'astrolabe' && pt.isSakura) {
        ctx.fillStyle = `rgba(248, 194, 212, ${(depthAlpha * 0.62).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, sz * 1.35, sz * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (isLight) {
        ctx.fillStyle = `rgba(176, 126, 48, ${(depthAlpha * 0.36).toFixed(3)})`;
        ctx.fillRect(-sz * 0.5, -sz * 0.5, sz, sz);
      } else {
        ctx.fillStyle =
          theme === 'nebula'
            ? `rgba(202, 222, 255, ${(depthAlpha * 0.58).toFixed(3)})`
            : `rgba(244, 216, 148, ${(depthAlpha * 0.48).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, sz * 0.58, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawSectorCalligraphy(hasFocus) {
    const isLight = theme === 'parchment';
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Only show sector watermarks cleanly separated from star labels
    DATA.sectors.forEach((sec) => {
      if (sec.id === 'M_OUTER') return;
      const list = bySector.get(sec.id);
      if (!list || !list.length) return;
      // In busy overview, skip tiny 1-2 star sub-sectors unless focused or zoomed in
      if (!hasFocus && list.length < 3 && cam.dist > 1100) return;

      let cx = 0, cy = 0, cz = 0;
      list.forEach((n) => { cx += n.x; cy += n.y; cz += n.z; });
      cx /= list.length; cy /= list.length; cz /= list.length;

      const p = project(cx, cy + 44, cz);
      if (!p || p.x < 36 || p.x > W - 36 || p.y < 68 || p.y > H - 36) return;
      const depthFade = Math.max(0.22, Math.min(1, (2200 - p.z) / 1150));
      const baseAlpha = hasFocus ? (filterSector === sec.id ? 0.92 : 0.12) : isLight ? 0.52 : 0.36;
      const fs = Math.max(10, Math.min(13.5, 14.5 * p.scale));
      ctx.font = `600 ${fs.toFixed(1)}px "STSong", "Songti SC", serif`;
      ctx.fillStyle = isLight
        ? `rgba(128, 52, 38, ${(baseAlpha * depthFade).toFixed(3)})`
        : `rgba(236, 208, 146, ${(baseAlpha * depthFade).toFixed(3)})`;
      ctx.fillText(sec.name, p.x, p.y);
    });
    ctx.restore();
  }

  function drawStar(n, isHot, isDimmed, lensBoost) {
    if (!n.visible) return;
    const isLight = theme === 'parchment';
    const depthFactor = Math.max(0.45, Math.min(1.65, n.sScale * 1.45));
    const r = Math.max(2.0, n.r * depthFactor * (isHot ? 1.32 : 1 + lensBoost * 0.24));
    const depthAlpha = Math.max(0.36, Math.min(1, (2350 - n.sz) / 1150)) * revealProgress;

    ctx.save();
    ctx.globalAlpha = isDimmed ? 0.24 : Math.min(1, depthAlpha + lensBoost * 0.35);

    if (isLight) {
      if (isHot || lensBoost > 0.45) {
        ctx.beginPath();
        ctx.arc(n.sx, n.sy, r + 6.5, 0, Math.PI * 2);
        ctx.strokeStyle = '#a83828';
        ctx.lineWidth = isHot ? 1.4 : 0.9;
        ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (n.starRank <= 2) {
        ctx.beginPath();
        ctx.arc(n.sx, n.sy, r + 2.8, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(31, 45, 44, 0.34)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        if (n.starRank === 1 || isHot) {
          const sp = r * 2.2;
          ctx.strokeStyle = 'rgba(168, 56, 40, 0.54)';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(n.sx - sp, n.sy); ctx.lineTo(n.sx + sp, n.sy);
          ctx.moveTo(n.sx, n.sy - sp); ctx.lineTo(n.sx, n.sy + sp);
          ctx.stroke();
        }
      }
      ctx.beginPath();
      ctx.arc(n.sx, n.sy, r, 0, Math.PI * 2);
      if (n.starRank === 1) {
        ctx.fillStyle = '#a83828';
        ctx.fill();
        ctx.strokeStyle = '#f9f3e6';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else if (n.starRank === 2) {
        ctx.fillStyle = '#204a63';
        ctx.fill();
      } else if (n.starRank === 3) {
        ctx.fillStyle = '#f9f3e6';
        ctx.fill();
        ctx.strokeStyle = '#243a3e';
        ctx.lineWidth = 1.3;
        ctx.stroke();
      } else {
        ctx.fillStyle = '#5c6b69';
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    // Dark Celestial Stars — Supergiant aura for Rank-1 / Hot stars
    const breathe = prefersReducedMotion ? 1 : 0.91 + 0.09 * Math.sin(tick * 0.045 + n.idx * 0.7);
    const glowR = r * (isHot ? 5.2 : n.starRank === 1 ? 4.0 : 2.6 + lensBoost * 1.4) * breathe;
    const gg = ctx.createRadialGradient(n.sx, n.sy, 0.5, n.sx, n.sy, glowR);
    gg.addColorStop(0, isHot ? '#fffbf0f5' : n.color + 'd8');
    gg.addColorStop(0.32, n.color + (isHot ? '78' : '3d'));
    gg.addColorStop(1, n.color + '00');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.arc(n.sx, n.sy, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Supergiant delicate orbiting halo ring + satellite spark on major icon stars
    if (!isDimmed && (n.starRank === 1 || isHot)) {
      const orbitR = r + (isHot ? 9.5 : 5.8);
      ctx.save();
      ctx.translate(n.sx, n.sy);
      ctx.rotate(prefersReducedMotion ? 0.5 : tick * (isHot ? 0.018 : 0.007) + n.idx);
      ctx.beginPath();
      ctx.arc(0, 0, orbitR, 0, Math.PI * 2);
      ctx.strokeStyle = isHot ? 'rgba(255, 236, 176, 0.75)' : 'rgba(236, 208, 146, 0.28)';
      ctx.lineWidth = isHot ? 1.2 : 0.8;
      ctx.setLineDash(isHot ? [6, 4] : [3, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
      // Tiny orbiting satellite mote
      ctx.fillStyle = '#fff3cf';
      ctx.beginPath();
      ctx.arc(orbitR, 0, isHot ? 1.8 : 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Incident spotlight pulse halo
    if (activeIncident && activeIncident.chars.includes(n.id) && !prefersReducedMotion) {
      const wave = (Math.sin(tick * 0.06 + n.idx) + 1) * 0.5;
      ctx.beginPath();
      ctx.arc(n.sx, n.sy, r + 6 + wave * 9, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(248, 218, 152, ${(0.65 - wave * 0.45).toFixed(3)})`;
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }

    // 4-point diffraction spikes (plus faint diagonal spikes on hot supergiants)
    if (n.starRank <= 2 || isHot || lensBoost > 0.5) {
      const spike = r * (isHot ? 3.5 : n.starRank === 1 ? 2.8 : 1.9) * breathe;
      ctx.strokeStyle = isHot ? 'rgba(255, 248, 222, 0.94)' : 'rgba(236, 208, 146, 0.58)';
      ctx.lineWidth = isHot ? 1.2 : 0.85;
      ctx.beginPath();
      ctx.moveTo(n.sx - spike, n.sy); ctx.lineTo(n.sx + spike, n.sy);
      ctx.moveTo(n.sx, n.sy - spike); ctx.lineTo(n.sx, n.sy + spike);
      if (isHot || n.starRank === 1) {
        const dSp = spike * 0.52;
        ctx.moveTo(n.sx - dSp, n.sy - dSp); ctx.lineTo(n.sx + dSp, n.sy + dSp);
        ctx.moveTo(n.sx - dSp, n.sy + dSp); ctx.lineTo(n.sx + dSp, n.sy - dSp);
      }
      ctx.stroke();
    }

    // Core star orb
    ctx.beginPath();
    ctx.arc(n.sx, n.sy, r, 0, Math.PI * 2);
    ctx.fillStyle = isHot ? '#ffffff' : n.starRank === 1 ? '#fff6dc' : n.color;
    ctx.fill();
    ctx.strokeStyle = isHot ? '#ffe5a0' : 'rgba(255, 250, 238, 0.68)';
    ctx.lineWidth = n.starRank === 1 ? 1.4 : 0.9;
    ctx.stroke();
    ctx.restore();
  }

  // Draw Mouse Celestial Lens Halo, Magnetic Tethers, Comet Trail & Sparks
  function drawMouseEffects() {
    if (prefersReducedMotion || isMobile()) return;
    const isLight = theme === 'parchment';
    const accentRgb = isLight ? '168, 56, 40' : theme === 'nebula' ? '156, 196, 255' : '242, 212, 146';

    // 1. Comet Ribbon Trail
    for (let i = cursorTrail.length - 1; i >= 0; i--) {
      cursorTrail[i].age++;
      if (cursorTrail[i].age > 20) cursorTrail.splice(i, 1);
    }
    if (cursorTrail.length > 2) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 1; i < cursorTrail.length; i++) {
        const a = cursorTrail[i - 1];
        const b = cursorTrail[i];
        const frac = 1 - b.age / 20;
        ctx.strokeStyle = `rgba(${accentRgb}, ${(frac * (isLight ? 0.34 : 0.72)).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.8, frac * 4.2);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Cursor Sparks (trail motes & click firework sparks)
    for (let i = cursorSparks.length - 1; i >= 0; i--) {
      const sp = cursorSparks[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.vx *= 0.94;
      sp.vy *= 0.94;
      sp.age++;
      if (sp.age >= sp.maxAge) { cursorSparks.splice(i, 1); continue; }
      const life = 1 - sp.age / sp.maxAge;
      ctx.save();
      ctx.globalAlpha = life * (isLight ? 0.65 : 0.9);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size * life, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Celestial Lantern Lens Halo + Magnetic Starlight Tethers around active cursor
    if (mouse.active && !orbitDragging && !panDragging) {
      const lensR = hoveredNode ? 34 : 115;
      ctx.save();
      // Subtle ambient lantern glow
      if (!isLight) {
        const lg = ctx.createRadialGradient(mouse.x, mouse.y, 2, mouse.x, mouse.y, lensR);
        lg.addColorStop(0, `rgba(${accentRgb}, 0.09)`);
        lg.addColorStop(0.55, `rgba(${accentRgb}, 0.03)`);
        lg.addColorStop(1, `rgba(${accentRgb}, 0)`);
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, lensR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Delicate rotating compass ring right around cursor
      ctx.translate(mouse.x, mouse.y);
      ctx.rotate(tick * 0.014);
      ctx.beginPath();
      ctx.arc(0, 0, hoveredNode ? 22 : 16, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${accentRgb}, ${hoveredNode ? 0.62 : 0.28})`;
      ctx.lineWidth = hoveredNode ? 1.2 : 0.9;
      ctx.setLineDash([4, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Magnetic starlight filaments linking cursor to nearest 4 stars inside lens radius
      if (!hoveredNode) {
        const near = [];
        for (const n of nodes) {
          if (!n.visible) continue;
          const d = Math.hypot(n.sx - mouse.x, n.sy - mouse.y);
          if (d < 135 && d > 10) near.push({ n, d });
        }
        near.sort((a, b) => a.d - b.d);
        ctx.save();
        for (const item of near.slice(0, 4)) {
          const strength = 1 - item.d / 135;
          ctx.strokeStyle = `rgba(${accentRgb}, ${(strength * (isLight ? 0.24 : 0.34)).toFixed(3)})`;
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(mouse.x, mouse.y);
          ctx.lineTo(item.n.sx, item.n.sy);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  // Draw 3D Geometric Spellcard Bursts on click
  function drawSpellcardBursts() {
    const isLight = theme === 'parchment';
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.age++;
      if (b.age > 44) { bursts.splice(i, 1); continue; }
      const p = project(b.x, b.y, b.z);
      if (!p) continue;
      const frac = b.age / 44;
      const ease = 1 - Math.pow(1 - frac, 3);
      const rad = (12 + ease * 58) * p.scale;
      const alpha = (1 - frac) * 0.85;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(ease * 0.9);
      ctx.strokeStyle = isLight ? `rgba(168, 56, 40, ${alpha.toFixed(3)})` : `rgba(255, 228, 156, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.4 * (1 - frac * 0.5);

      // Outer circle
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.stroke();

      // Inner Touhou-style 8-point geometric star / double-square magic seal
      const sq = rad * 0.72;
      ctx.strokeStyle = isLight ? `rgba(168, 56, 40, ${(alpha * 0.6).toFixed(3)})` : b.color + Math.floor(alpha * 180).toString(16).padStart(2, '0');
      ctx.lineWidth = 0.9;
      ctx.strokeRect(-sq * 0.5, -sq * 0.5, sq, sq);
      ctx.rotate(Math.PI / 4);
      ctx.strokeRect(-sq * 0.5, -sq * 0.5, sq, sq);
      ctx.restore();
    }
  }

  function quadPoint(t, x0, y0, cx, cy, x1, y1) {
    const mt = 1 - t;
    return {
      x: mt * mt * x0 + 2 * mt * t * cx + t * t * x1,
      y: mt * mt * y0 + 2 * mt * t * cy + t * t * y1,
    };
  }

  function edgeControl3D(e) {
    const mx = (e.src.x + e.tgt.x) * 0.5;
    const my = (e.src.y + e.tgt.y) * 0.5;
    const mz = (e.src.z + e.tgt.z) * 0.5;
    const dist3 = Math.hypot(e.tgt.x - e.src.x, e.tgt.y - e.src.y, e.tgt.z - e.src.z);
    const arch = Math.min(125, dist3 * 0.16);
    const pull = layout === 'astrolabe' ? 0.14 : 0.05;
    return project(mx * (1 - pull), my + arch, mz * (1 - pull));
  }

  function pointToQuadDist(px, py, x0, y0, cx, cy, x1, y1) {
    let minD = Infinity;
    for (let t = 0.1; t <= 0.9; t += 0.1) {
      const pt = quadPoint(t, x0, y0, cx, cy, x1, y1);
      const d = Math.hypot(px - pt.x, py - pt.y);
      if (d < minD) minD = d;
    }
    return minD;
  }

  // Interaction state
  let draggedNode = null;
  let orbitDragging = false;
  let panDragging = false;

  function render() {
    tick++;
    if (revealProgress < 1) {
      revealProgress = Math.min(1, revealProgress + 0.024);
    }

    // Gentle auto-orbit cruise ONLY when explicitly enabled
    if (autoSpin && !orbitDragging && !panDragging && !draggedNode) {
      targetCam.yaw += 0.00075;
      ringSpinAngle += 0.0012;
    }

    if (!orbitDragging && (Math.abs(vYaw) > 0.00005 || Math.abs(vPitch) > 0.00005)) {
      targetCam.yaw += vYaw;
      targetCam.pitch = Math.max(-1.42, Math.min(1.42, targetCam.pitch + vPitch));
      vYaw *= 0.92;
      vPitch *= 0.92;
    }

    const lerp = prefersReducedMotion ? 0.6 : 0.12;
    cam.yaw += (targetCam.yaw - cam.yaw) * lerp;
    cam.pitch += (targetCam.pitch - cam.pitch) * lerp;
    cam.dist += (targetCam.dist - cam.dist) * lerp;
    cam.tx += (targetCam.tx - cam.tx) * lerp;
    cam.ty += (targetCam.ty - cam.ty) * lerp;
    cam.tz += (targetCam.tz - cam.tz) * lerp;

    mouse.speed *= 0.85;
    updateCameraBasis();

    // Update 3D node positions
    if (layout === 'nebula') {
      if (draggedNode) stepNebula3D(0.55, draggedNode);
      for (const n of nodes) {
        if (n === draggedNode) continue;
        n.x += (n.nx - n.x) * 0.18;
        n.y += (n.ny - n.y) * 0.18;
        n.z += (n.nz - n.z) * 0.18;
      }
    } else {
      if (draggedNode) {
        for (const { to } of adj.get(draggedNode.id)) {
          const nb = nodeMap.get(to);
          if (!nb) continue;
          const pullX = (draggedNode.x - draggedNode.ax) * 0.22;
          const pullY = (draggedNode.y - draggedNode.ay) * 0.22;
          const pullZ = (draggedNode.z - draggedNode.az) * 0.22;
          nb.x += (nb.ax + pullX - nb.x) * 0.18;
          nb.y += (nb.ay + pullY - nb.y) * 0.18;
          nb.z += (nb.az + pullZ - nb.z) * 0.18;
        }
      }
      for (const n of nodes) {
        if (n === draggedNode) continue;
        const spring = 0.13;
        n.vx = (n.vx + (n.ax - n.x) * spring) * 0.72;
        n.vy = (n.vy + (n.ay - n.y) * spring) * 0.72;
        n.vz = (n.vz + (n.az - n.z) * spring) * 0.72;
        n.x += n.vx;
        n.y += n.vy;
        n.z += n.vz;
      }
    }

    for (const n of nodes) {
      const p = project(n.x, n.y, n.z);
      if (p) {
        n.sx = p.x; n.sy = p.y; n.sz = p.z; n.sScale = p.scale; n.visible = true;
      } else {
        n.visible = false;
      }
    }

    // 1. Skybox, Milky Way, Shooting Stars & 3D Armillary / Nebula clouds
    drawSkyAndBackdrop();

    // 2. Floating 3D sakura petals & celestial motes (with mouse wake)
    drawAmbientPetals();

    const { hasFocus, focusNodes, focusEdges } = getFocusState();
    const isLight = theme === 'parchment';

    // 3. Sector Calligraphy in 3D
    drawSectorCalligraphy(hasFocus);

    // 4. 3D Curved Celestial Arcs (clean subtle gossamer at rest, blazing cascades on focus!)
    for (const e of edges) {
      if (!isEdgeVisible(e) || !e.src.visible || !e.tgt.visible) continue;
      const cp = edgeControl3D(e);
      if (!cp) continue;

      const hot = focusEdges.has(e.idx) || hoveredEdge === e || selectedEdge === e;
      const dim = hasFocus && !hot;
      const isPath = !!(pathEdges && pathEdges.has(e.idx));
      const depthFade = Math.max(0.24, Math.min(1, (2400 - (e.src.sz + e.tgt.sz) * 0.5) / 1250)) * revealProgress;

      // Keep cross-sector arcs gossamer-light in overview so they never look messy
      const restFactor = e.sameSector ? 1.0 : 0.48;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(e.src.sx, e.src.sy);
      ctx.quadraticCurveTo(cp.x, cp.y, e.tgt.sx, e.tgt.sy);

      if (e.kind === 'matchup') {
        ctx.strokeStyle = isLight ? '#b83227' : '#ef606a';
        ctx.globalAlpha = (hot ? 0.95 : dim ? 0.04 : 0.36) * depthFade;
        ctx.lineWidth = hot ? 2.5 : 1.2;
      } else if (e.level === 'A') {
        ctx.strokeStyle = isLight ? '#1c4760' : theme === 'nebula' ? '#efd292' : '#e8c782';
        ctx.globalAlpha = (hot ? 0.94 : dim ? 0.035 : (isLight ? 0.32 : 0.24) * restFactor) * depthFade;
        ctx.lineWidth = hot ? 2.2 : isLight ? 1.0 : 0.95;
      } else {
        ctx.strokeStyle = isLight ? '#5f706e' : '#8ea8b8';
        ctx.globalAlpha = (hot ? 0.82 : dim ? 0.03 : (isLight ? 0.2 : 0.15) * restFactor) * depthFade;
        ctx.lineWidth = hot ? 1.5 : 0.75;
        ctx.setLineDash([4, 4]);
      }

      if (isPath) {
        ctx.strokeStyle = isLight ? '#b83227' : '#ffe8a3';
        ctx.globalAlpha = 0.98;
        ctx.lineWidth = 3.2;
        ctx.setLineDash([]);
      }
      ctx.stroke();

      // Blazing light pulses racing along focused / matchup / selected canon arcs
      const shouldPulse =
        !prefersReducedMotion &&
        (hot || isPath || (!hasFocus && (e.kind === 'matchup' || (e.level === 'A' && e.sameSector && e.idx % 2 === 0))));
      if (shouldPulse) {
        const speed = hot || isPath ? e.pulseSpeed * 2.5 : e.pulseSpeed;
        const t = (tick * speed + e.pulseOffset) % 1;
        const pulseColor =
          e.kind === 'matchup'
            ? isLight ? '#c23428' : '#ff8c94'
            : isLight ? '#a83828' : '#fff4c8';
        ctx.setLineDash([]);
        const trailCount = hot || isPath ? 5 : 3;
        for (let k = 0; k < trailCount; k++) {
          const tk = Math.max(0, t - k * 0.019);
          const pt = quadPoint(tk, e.src.sx, e.src.sy, cp.x, cp.y, e.tgt.sx, e.tgt.sy);
          ctx.fillStyle = pulseColor;
          ctx.globalAlpha = (hot || isPath ? 0.95 : 0.56) * (1 - k / trailCount) * depthFade;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, (hot || isPath ? 2.9 : 1.7) * (1 - k * 0.16), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 5. 3D Spellcard Geometric Bursts
    drawSpellcardBursts();

    // 6. Stars sorted back-to-front by camera depth
    const sortedStars = [...nodes].filter((n) => n.visible).sort((a, b) => b.sz - a.sz);
    for (const n of sortedStars) {
      if (n.sx < -50 || n.sx > W + 50 || n.sy < -50 || n.sy > H + 50) continue;
      const isHot =
        selectedNode === n ||
        hoveredNode === n ||
        draggedNode === n ||
        (pathNodes && pathNodes.has(n.id)) ||
        (activeIncident && activeIncident.chars.includes(n.id));
      const isDim = hasFocus && !focusNodes.has(n.id);
      const md = mouse.active ? Math.hypot(n.sx - mouse.x, n.sy - mouse.y) : 999;
      const lensBoost = !hasFocus && md < 140 ? 1 - md / 140 : 0;
      drawStar(n, isHot, isDim, lensBoost);
    }

    // 7. Mouse Celestial Lens, Magnetic Tethers, Comet Ribbon & Sparks
    drawMouseEffects();

    // 8. Clean LOD + Lantern-Revealed Frameless Calligraphy Star Labels
    //    Overview stays uncluttered (only icon/leader stars); mouse lantern or zoom-in wakes nearby stars!
    const occupied = [];
    function fits(x, y, w, h) {
      for (const b of occupied) {
        if (x < b.x + b.w + 10 && x + w + 10 > b.x && y < b.y + b.h + 6 && y + h + 6 > b.y) return false;
      }
      return true;
    }

    const labelOrder = [...nodes].sort((a, b) => {
      const pa =
        (selectedNode === a ? 10000 : 0) +
        (hoveredNode === a ? 8000 : 0) +
        (draggedNode === a ? 7000 : 0) +
        (focusNodes.has(a.id) ? 3000 : 0) +
        (a.isSectorLeader ? 600 : 0) +
        a.degree * 25 -
        a.idx * 0.001;
      const pb =
        (selectedNode === b ? 10000 : 0) +
        (hoveredNode === b ? 8000 : 0) +
        (draggedNode === b ? 7000 : 0) +
        (focusNodes.has(b.id) ? 3000 : 0) +
        (b.isSectorLeader ? 600 : 0) +
        b.degree * 25 -
        b.idx * 0.001;
      return pb - pa;
    });

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    const topSafe = isMobile() ? 196 : 64;

    const hotBoxes = [];
    const drawList = [];

    for (const n of labelOrder) {
      const isHot =
        selectedNode === n ||
        hoveredNode === n ||
        draggedNode === n ||
        (pathNodes && pathNodes.has(n.id)) ||
        (activeIncident && activeIncident.chars.includes(n.id));
      const inFocus = focusNodes.has(n.id);
      const md = mouse.active && !orbitDragging && !panDragging ? Math.hypot(n.sx - mouse.x, n.sy - mouse.y) : 999;
      const inLantern = !hasFocus && md < 125;

      let wantShow = false;
      const fontSize = isHot ? 15 : inFocus || n.starRank === 1 ? 13 : 11.5;
      const weight = isHot ? '700 ' : inFocus || n.starRank === 1 ? '600 ' : '500 ';
      ctx.font = `${weight}${fontSize}px "STSong", "Songti SC", "Noto Serif SC", Georgia, serif`;
      const tw = ctx.measureText(n.short).width + 6;
      const th = fontSize + 4;
      const sr = n.r * Math.max(0.55, Math.min(1.5, n.sScale * 1.38));
      const baseLx = n.sx - tw / 2;
      const baseLy = n.sy + sr + 6;

      if (n.visible && n.sx > 28 && n.sx < W - 28 && n.sy > topSafe && n.sy < H - 28) {
        // Strict spacious LOD: overview shows only Rank-1 icons & sector leaders; zoom or mouse lantern reveals more!
        const tierAllowed =
          isHot ||
          inFocus ||
          inLantern ||
          (!hasFocus &&
            (n.starRank === 1 ||
              (n.isSectorLeader && cam.dist < 1680) ||
              (n.starRank === 2 && cam.dist < 1050) ||
              (n.starRank === 3 && cam.dist < 760) ||
              cam.dist < 560));

        if (tierAllowed) {
          if (isHot || inFocus) {
            wantShow = true;
            hotBoxes.push({ n, x: baseLx, y: baseLy, baseX: baseLx, baseY: baseLy, w: tw, h: th, fixed: selectedNode === n });
          } else if (fits(baseLx, baseLy, tw, th)) {
            wantShow = true;
            occupied.push({ x: baseLx, y: baseLy, w: tw, h: th });
          }
        }
      }

      const targetA = wantShow ? 1 : 0;
      const fadeSpeed = prefersReducedMotion ? 1 : wantShow ? 0.24 : 0.14;
      n.labelAlpha += (targetA - n.labelAlpha) * fadeSpeed;
      if (n.labelAlpha >= 0.03 && n.visible) {
        drawList.push({ n, isHot, inFocus, inLantern, fontSize, weight, tw, th, baseLx, baseLy, sr });
      }
    }

    // Smooth iterative repulsion among focused/hot labels so dense clusters never overlap
    if (hotBoxes.length > 1) {
      for (let it = 0; it < 10; it++) {
        for (let i = 0; i < hotBoxes.length; i++) {
          for (let j = i + 1; j < hotBoxes.length; j++) {
            const a = hotBoxes[i];
            const b = hotBoxes[j];
            const ox = Math.min(a.x + a.w + 6, b.x + b.w + 6) - Math.max(a.x, b.x);
            const oy = Math.min(a.y + a.h + 5, b.y + b.h + 5) - Math.max(a.y, b.y);
            if (ox > 0 && oy > 0) {
              if (oy <= ox * 0.85) {
                const dir = a.y <= b.y ? -1 : 1;
                const push = oy * 0.54;
                if (!a.fixed) a.y += dir * push;
                if (!b.fixed) b.y -= dir * push;
              } else {
                const dir = a.x <= b.x ? -1 : 1;
                const push = ox * 0.54;
                if (!a.fixed) a.x += dir * push;
                if (!b.fixed) b.x -= dir * push;
              }
            }
          }
        }
      }
    }
    const targetOffsetMap = new Map(hotBoxes.map((b) => [b.n.id, { dx: b.x - b.baseX, dy: b.y - b.baseY }]));

    for (const item of drawList) {
      const { n, isHot, inFocus, inLantern, fontSize, weight, tw, baseLx, baseLy, sr } = item;
      const toff = targetOffsetMap.get(n.id) || { dx: 0, dy: 0 };
      const offLerp = prefersReducedMotion ? 1 : 0.22;
      n.lxOff += (toff.dx - n.lxOff) * offLerp;
      n.lyOff += (toff.dy - n.lyOff) * offLerp;

      const lx = baseLx + n.lxOff;
      const ly = baseLy + n.lyOff;
      const cxText = lx + tw / 2;

      ctx.font = `${weight}${fontSize}px "STSong", "Songti SC", "Noto Serif SC", Georgia, serif`;
      const depthAlpha = Math.max(0.5, Math.min(1, (2350 - n.sz) / 1100));
      const finalAlpha = n.labelAlpha * (isHot || inFocus || inLantern ? 1 : depthAlpha) * revealProgress;
      ctx.globalAlpha = finalAlpha;

      if (Math.hypot(n.lxOff, n.lyOff) > 14) {
        ctx.save();
        ctx.strokeStyle = isLight ? 'rgba(168, 56, 40, 0.35)' : 'rgba(236, 208, 146, 0.32)';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(n.sx, n.sy + sr * 0.6);
        ctx.lineTo(cxText, ly + fontSize * 0.45);
        ctx.stroke();
        ctx.restore();
      }

      ctx.lineWidth = isHot ? 4.4 : 3.4;
      ctx.strokeStyle = isLight
        ? 'rgba(243, 235, 218, 0.94)'
        : theme === 'nebula'
          ? 'rgba(5, 7, 20, 0.92)'
          : 'rgba(5, 16, 20, 0.92)';
      ctx.strokeText(n.short, cxText, ly);

      if (!isLight && (isHot || n.starRank === 1 || inLantern)) {
        ctx.shadowColor = isHot ? 'rgba(255, 224, 146, 0.72)' : 'rgba(232, 198, 126, 0.35)';
        ctx.shadowBlur = isHot ? 11 : 6;
      } else {
        ctx.shadowBlur = 0;
      }

      ctx.fillStyle = isLight
        ? isHot
          ? '#a83828'
          : inFocus || n.starRank === 1
            ? '#1d2e30'
            : '#3b4e4c'
        : isHot
          ? '#fff4cf'
          : inFocus || n.starRank === 1 || inLantern
            ? '#f2dfaf'
            : '#d6e3e5';
      ctx.fillText(n.short, cxText, ly);
      ctx.shadowBlur = 0;

      if (isHot) {
        const lineW = Math.max(24, tw * 0.8);
        const lg = ctx.createLinearGradient(cxText - lineW / 2, 0, cxText + lineW / 2, 0);
        const accent = isLight ? '168, 56, 40' : '244, 216, 146';
        lg.addColorStop(0, `rgba(${accent}, 0)`);
        lg.addColorStop(0.5, `rgba(${accent}, 0.88)`);
        lg.addColorStop(1, `rgba(${accent}, 0)`);
        ctx.strokeStyle = lg;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(cxText - lineW / 2, ly + fontSize + 3.5);
        ctx.lineTo(cxText + lineW / 2, ly + fontSize + 3.5);
        ctx.stroke();
      }
    }
    ctx.restore();

    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);

  // Hit Testing
  function findNodeAt(sx, sy) {
    let best = null;
    let bestScore = Infinity;
    for (const n of nodes) {
      if (!n.visible) continue;
      const d = Math.hypot(sx - n.sx, sy - n.sy);
      const hitR = Math.max(isMobile() ? 18 : 13, n.r * n.sScale * 1.48 + 6);
      if (d <= hitR) {
        const score = d + n.sz * 0.002;
        if (score < bestScore) { best = n; bestScore = score; }
      }
    }
    return best;
  }

  function findEdgeAt(sx, sy) {
    let best = null;
    let bestD = isMobile() ? 15 : 10;
    for (const e of edges) {
      if (!isEdgeVisible(e) || !e.src.visible || !e.tgt.visible) continue;
      const cp = edgeControl3D(e);
      if (!cp) continue;
      const d = pointToQuadDist(sx, sy, e.src.sx, e.src.sy, cp.x, cp.y, e.tgt.sx, e.tgt.sy);
      if (d < bestD) { best = e; bestD = d; }
    }
    return best;
  }

  // Pointer, Mouse FX & Multi-Touch Controls
  const activePointers = new Map();
  let pointerDown = false;
  let moved = false;
  let lastX = 0;
  let lastY = 0;
  let lastPinchDist = 0;
  const tip = document.getElementById('tip');

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerleave', () => { mouse.active = false; });

  canvas.addEventListener('pointerdown', (ev) => {
    canvas.setPointerCapture && canvas.setPointerCapture(ev.pointerId);
    activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (activePointers.size === 2) {
      const pts = [...activePointers.values()];
      lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      draggedNode = null;
      orbitDragging = false;
      panDragging = false;
      moved = true;
      return;
    }

    pointerDown = true;
    moved = false;
    lastX = ev.clientX;
    lastY = ev.clientY;
    vYaw = 0;
    vPitch = 0;

    const isPanGesture = ev.button === 2 || ev.button === 1 || ev.shiftKey;
    const hit = isPanGesture ? null : findNodeAt(ev.clientX, ev.clientY);

    if (hit) {
      draggedNode = hit;
      canvas.classList.add('star-grab');
    } else if (isPanGesture) {
      panDragging = true;
      canvas.classList.add('dragging');
    } else {
      orbitDragging = true;
      canvas.classList.add('dragging');
    }
  });

  window.addEventListener('pointermove', (ev) => {
    if (ev.pointerType !== 'touch') {
      const mdx = ev.clientX - mouse.x;
      const mdy = ev.clientY - mouse.y;
      mouse.vx = mouse.active ? mdx : 0;
      mouse.vy = mouse.active ? mdy : 0;
      mouse.speed = Math.hypot(mouse.vx, mouse.vy);
      mouse.x = ev.clientX;
      mouse.y = ev.clientY;
      mouse.active = ev.target === canvas;

      if (mouse.active && !prefersReducedMotion && mouse.speed > 1.2) {
        cursorTrail.push({ x: ev.clientX, y: ev.clientY, age: 0 });
        if (cursorTrail.length > 26) cursorTrail.shift();
        // Shed sparkling stardust motes while sweeping cursor
        if (mouse.speed > 4 && Math.random() < 0.55) {
          cursorSparks.push({
            x: ev.clientX + (Math.random() - 0.5) * 8,
            y: ev.clientY + (Math.random() - 0.5) * 8,
            vx: -mouse.vx * 0.08 + (Math.random() - 0.5) * 1.1,
            vy: -mouse.vy * 0.08 + (Math.random() - 0.5) * 1.1,
            age: 0,
            maxAge: 22 + Math.random() * 14,
            size: 1.1 + Math.random() * 1.4,
            color: theme === 'parchment' ? '#b37a2e' : theme === 'nebula' ? '#b5d4ff' : '#ffe6a6',
          });
        }
      }
    }

    if (activePointers.has(ev.pointerId)) {
      activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    }
    if (activePointers.size === 2) {
      const pts = [...activePointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (lastPinchDist > 0 && dist > 0) {
        targetCam.dist = Math.max(380, Math.min(2650, targetCam.dist * (lastPinchDist / dist)));
      }
      lastPinchDist = dist;
      tip.hidden = true;
      return;
    }

    if (pointerDown) {
      const dx = ev.clientX - lastX;
      const dy = ev.clientY - lastY;
      if (Math.hypot(dx, dy) > 3) moved = true;
      lastX = ev.clientX;
      lastY = ev.clientY;

      if (draggedNode && camBasis) {
        const worldPerPx = draggedNode.sz / FOV;
        const mx = (dx * camBasis.rx - dy * camBasis.ux) * worldPerPx;
        const my = (dx * camBasis.ry - dy * camBasis.uy) * worldPerPx;
        const mz = (dx * camBasis.rz - dy * camBasis.uz) * worldPerPx;
        draggedNode.x += mx;
        draggedNode.y += my;
        draggedNode.z += mz;
        if (layout === 'nebula') {
          draggedNode.nx = draggedNode.x;
          draggedNode.ny = draggedNode.y;
          draggedNode.nz = draggedNode.z;
          draggedNode.vx = 0; draggedNode.vy = 0; draggedNode.vz = 0;
        }
      } else if (panDragging && camBasis) {
        const panScale = cam.dist / FOV;
        const mx = (-dx * camBasis.rx + dy * camBasis.ux) * panScale;
        const my = (-dx * camBasis.ry + dy * camBasis.uy) * panScale;
        const mz = (-dx * camBasis.rz + dy * camBasis.uz) * panScale;
        targetCam.tx += mx; targetCam.ty += my; targetCam.tz += mz;
      } else if (orbitDragging) {
        const dYaw = -dx * 0.0062;
        const dPitch = dy * 0.0056;
        targetCam.yaw += dYaw;
        targetCam.pitch = Math.max(-1.42, Math.min(1.42, targetCam.pitch + dPitch));
        vYaw = dYaw * 0.72;
        vPitch = dPitch * 0.72;
      }
      tip.hidden = true;
      return;
    }

    if (ev.pointerType === 'touch') return;
    const n = ev.target === canvas ? findNodeAt(ev.clientX, ev.clientY) : null;
    hoveredNode = n;
    hoveredEdge = n || ev.target !== canvas ? null : findEdgeAt(ev.clientX, ev.clientY);
    canvas.classList.toggle('pointer', !!(hoveredNode || hoveredEdge));

    if (hoveredNode) {
      tip.hidden = false;
      tip.style.left = `${Math.min(W - 280, ev.clientX + 18)}px`;
      tip.style.top = `${Math.min(H - 96, ev.clientY + 16)}px`;
      tip.innerHTML = `<strong>${esc(hoveredNode.id)}</strong><span>${esc(hoveredNode.sectorName)} · ${esc(hoveredNode.race)} · ${hoveredNode.degree} 条星轨</span><div style="margin-top:3px">${esc(hoveredNode.ability)}</div>`;
    } else if (hoveredEdge) {
      tip.hidden = false;
      tip.style.left = `${Math.min(W - 280, ev.clientX + 18)}px`;
      tip.style.top = `${Math.min(H - 96, ev.clientY + 16)}px`;
      const label =
        hoveredEdge.kind === 'matchup'
          ? '对抗机制考据星轨'
          : hoveredEdge.level === 'A'
            ? 'A原作线索'
            : 'B Wiki汇编参考';
      tip.innerHTML = `<strong>${esc(hoveredEdge.source)} × ${esc(hoveredEdge.target)}</strong><span>${label} · 点击查看记录与依据</span>`;
    } else {
      tip.hidden = true;
    }
  });

  function onPointerUp(ev) {
    activePointers.delete(ev.pointerId);
    if (activePointers.size < 2) lastPinchDist = 0;
    if (!pointerDown) return;
    const wasClick = !moved && ev.target === canvas && ev.button !== 2;
    pointerDown = false;
    draggedNode = null;
    orbitDragging = false;
    panDragging = false;
    canvas.classList.remove('dragging', 'star-grab');

    if (wasClick) {
      const n = findNodeAt(ev.clientX, ev.clientY);
      if (n) {
        spawnClickBurst(n);
        openNodeDrawer(n);
        return;
      }
      const e = findEdgeAt(ev.clientX, ev.clientY);
      if (e) {
        openEdgeDrawer(e);
        return;
      }
      closeDrawer();
    }
  }
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  canvas.addEventListener('dblclick', (ev) => {
    if (!findNodeAt(ev.clientX, ev.clientY)) {
      applyPreset('orbit', false);
    }
  });

  canvas.addEventListener(
    'wheel',
    (ev) => {
      ev.preventDefault();
      const factor = ev.deltaY < 0 ? 0.88 : 1.13;
      targetCam.dist = Math.max(380, Math.min(2650, targetCam.dist * factor));
    },
    { passive: false }
  );

  function flyToNode(n) {
    const radial = Math.hypot(n.x, n.z);
    if (radial > 30) {
      const desiredYaw = Math.atan2(n.x, n.z);
      let diff = desiredYaw - targetCam.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      targetCam.yaw += diff * 0.65;
    }
    targetCam.pitch = Math.max(0.18, Math.min(0.75, 0.36 + (n.y / 500) * 0.25));
    targetCam.dist = isMobile() ? 920 : 800;

    const sideShift = isMobile() ? 0 : 125;
    const rx = -Math.cos(targetCam.yaw);
    const rz = Math.sin(targetCam.yaw);
    targetCam.tx = n.x - rx * sideShift;
    targetCam.ty = n.y + (isMobile() ? -55 : 0);
    targetCam.tz = n.z - rz * sideShift;
    vYaw = 0;
    vPitch = 0;
  }

  // Drawer Rendering
  const drawer = document.getElementById('drawer');
  const drTop = document.getElementById('drTop');
  const drBody = document.getElementById('drBody');

  function esc(s) {
    return String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  function buildShareUrl(extraParams) {
    const url = new URL(window.location.href);
    url.search = '';
    if (theme !== 'astrolabe') url.searchParams.set('theme', theme);
    if (layout !== theme && !(theme === 'parchment' && layout === 'astrolabe')) {
      url.searchParams.set('layout', layout);
    }
    if (onlyCanon) url.searchParams.set('canon', '1');
    if (!showMatchup) url.searchParams.set('matchups', '0');
    if (hideEncounters) url.searchParams.set('encounters', '0');
    Object.entries(extraParams || {}).forEach(([k, v]) => {
      if (v) url.searchParams.set(k, v);
    });
    return url.toString();
  }

  async function copyShareLink(btn, params) {
    const link = buildShareUrl(params);
    try {
      await navigator.clipboard.writeText(link);
      btn.innerHTML = `${SVG.link}<span>已复制直达链接</span>`;
      setTimeout(() => {
        btn.innerHTML = `${SVG.link}<span>复制直达链接</span>`;
      }, 1600);
    } catch {
      window.prompt('复制当前直达链接：', link);
    }
  }

  function openNodeDrawer(n, fly = true) {
    selectedNode = n;
    selectedEdge = null;
    hoveredEdge = null;
    tip.hidden = true;
    if (fly) flyToNode(n);

    const sec = sectorMap.get(n.sector);
    const charIncs = DATA.incidents.filter((inc) => inc.chars.includes(n.id));
    const matchups = edges.filter((e) => showMatchup && e.kind === 'matchup' && (e.source === n.id || e.target === n.id));
    const neighborEdges = adj
      .get(n.id)
      .filter((x) => x.edge.kind === 'relation' && isEdgeVisible(x.edge))
      .sort((a, b) => (a.edge.level === 'A' ? 0 : 1) - (b.edge.level === 'A' ? 0 : 1));

    drTop.innerHTML = `
      <button class="dr-close" id="drCloseBtn" aria-label="关闭">${SVG.close}</button>
      <button class="dr-sector" id="drSectorBtn" title="筛选该势力星域"><span class="dr-dot" style="background:${n.color}"></span>${esc(n.sectorName)} · ${esc(sec ? sec.realm : '')}</button>
      <div class="dr-name">${esc(n.id)}</div>
      <div class="dr-jp">${esc(n.jp || n.en)}</div>
      <div class="dr-meta">
        <span class="tag">${esc(n.race)}</span>
        ${n.debut ? `<span class="tag">初登场：${esc(n.debut)}</span>` : ''}
        <span class="tag canon">原作线索 ${n.canonRelCount}</span>
        ${n.power ? `<span class="tag" title="同人数值建模参考，非官方战力排名">${esc(n.power.tier)}（同人建模）</span>` : ''}
      </div>
      <div class="dr-actions">
        <button class="tag click" id="drPathFrom">${SVG.path}<span>从此星寻路</span></button>
        <button class="tag click" id="drCopyLink">${SVG.link}<span>复制直达链接</span></button>
      </div>
    `;

    document.getElementById('drCloseBtn').onclick = closeDrawer;
    document.getElementById('drSectorBtn').onclick = () => {
      closeDrawer();
      setSectorFilter(n.sector);
    };
    document.getElementById('drPathFrom').onclick = () => {
      const bar = document.getElementById('pathBar');
      bar.hidden = false;
      document.getElementById('pathBtn').classList.add('active');
      document.getElementById('pathBtn').setAttribute('aria-pressed', 'true');
      document.getElementById('pathA').value = n.id;
      document.getElementById('pathB').focus();
    };
    document.getElementById('drCopyLink').onclick = (e) => copyShareLink(e.currentTarget, { char: n.id });

    let html = '';
    html += `<div><div class="sec-title">核心能力 <small>原著档案</small></div><div class="prose">${esc(n.abilityFull)}</div></div>`;

    if (n.voice) {
      html += `<div>
        <div class="sec-title">原著语态与仪态 <small>200/200 已考证</small></div>
        <div class="voice-box">
          <div class="voice-row"><b>自称：</b>${esc(n.voice.pronoun)} · <b>器物：</b>${esc(n.voice.items)}</div>
          <div class="voice-row"><b>语气：</b>${esc(n.voice.tone)}</div>
          <div style="margin-top:5px">${esc(n.voice.style)}</div>
        </div>
      </div>`;
    }

    html += `<div class="dr-meta"><a class="tag click loc-link" href="../people/index.html#${encodeURIComponent(n.id)}"><span>翻阅人物图鉴</span>${SVG.arrowUpRight}</a></div>`;
    if (n.locs.length) {
      html += `<div><div class="sec-title">常驻地点 <small>直达行旅手册</small></div><div class="dr-meta">${n.locs
        .map(
          (l) =>
            `<a class="tag click loc-link" href="../locations/network/index.html?to=${encodeURIComponent(l.id)}" title="在离线行旅手册中查看 ${esc(l.name)}">${SVG.pin}<span>${esc(l.name)}</span>${SVG.arrowUpRight}</a>`
        )
        .join('')}</div></div>`;
    }

    if (n.spells.length) {
      html += `<div><div class="sec-title">代表符卡 <small>精选 ${n.spells.length} 张</small></div><div class="dr-meta">${n.spells
        .map((s) => `<span class="tag">${esc(s)}</span>`)
        .join('')}</div></div>`;
    }

    if (charIncs.length) {
      html += `<div><div class="sec-title">参演官方异变 <small>点击点亮星象</small></div><div class="dr-meta">${charIncs
        .map(
          (inc) =>
            `<button class="tag click" data-jump-inc="${esc(inc.id)}">${SVG.spark}<span>${esc(inc.title.replace(/（.*?）/g, ''))}</span></button>`
        )
        .join('')}</div></div>`;
    }

    if (matchups.length) {
      html += `<div><div class="sec-title">对抗机制考据 <small>同人建模 · 非战力排名</small></div>${matchups
        .map((m) => {
          const other = m.source === n.id ? m.target : m.source;
          return `<div class="rel-card">
            <div class="rel-head">
              <button class="rel-link" data-jump-node="${esc(other)}">${SVG.swords}<span>对 ${esc(other)}</span></button>
              <span class="tag matchup">${esc(m.matchupType)}</span>
            </div>
            <div class="prose" style="font-size:12px">${esc(m.rationale)}</div>
          </div>`;
        })
        .join('')}</div>`;
    }

    if (neighborEdges.length) {
      const renderRelCard = ({ to, edge }) => {
        const snip = edge.snippets[0];
        return `<div class="rel-card">
          <div class="rel-head">
            <button class="rel-link" data-jump-node="${esc(to)}">${esc(to)}</button>
            <span class="rel-badge ${edge.level === 'A' ? 'a' : ''}">${edge.encounter ? 'A 路线交锋' : edge.level === 'A' ? 'A原作线索' : 'B Wiki汇编'}</span>
          </div>
          <div class="prose" style="font-size:12px">${esc(snip ? snip.text : '')}</div>
          ${snip && snip.cites.length ? `<div class="rel-cite">出典：${esc(snip.cites.join(' / '))}</div>` : ''}
        </div>`;
      };
      const firstBatch = neighborEdges.slice(0, 8).map(renderRelCard).join('');
      const restBatch = neighborEdges.slice(8).map(renderRelCard).join('');
      html += `<div>
        <div class="sec-title">星轨直连人物 <small>${neighborEdges.length} 人</small></div>
        ${firstBatch}
        ${
          restBatch
            ? `<div id="moreRels" hidden>${restBatch}</div><button class="pill expand-btn" id="expandRelsBtn">展开其余 ${neighborEdges.length - 8} 条直连星轨</button>`
            : ''
        }
      </div>`;
    }

    html += `<div class="dr-disclaimer">数据自动编译自仓库真源：A 为原作线索，B 为资料汇编；战力与对抗说明仅为同人系统建模参考，不代表官方战力排名。</div>`;

    drBody.innerHTML = html;
    drBody.scrollTop = 0;

    const expBtn = document.getElementById('expandRelsBtn');
    if (expBtn) {
      expBtn.onclick = () => {
        document.getElementById('moreRels').hidden = false;
        expBtn.remove();
      };
    }
    drBody.querySelectorAll('[data-jump-node]').forEach((el) => {
      el.onclick = () => {
        const t = nodeMap.get(el.dataset.jumpNode);
        if (t) {
          spawnClickBurst(t);
          openNodeDrawer(t);
        }
      };
    });
    drBody.querySelectorAll('[data-jump-inc]').forEach((el) => {
      el.onclick = () => {
        const inc = graph.getIncident(el.dataset.jumpInc);
        if (inc) selectIncident(inc);
      };
    });
    drawer.classList.add('open');
    document.body.classList.add('drawer-open');
  }

  function openEdgeDrawer(e) {
    selectedEdge = e;
    selectedNode = null;
    const isMatch = e.kind === 'matchup';
    drTop.innerHTML = `
      <button class="dr-close" id="drCloseBtn" aria-label="关闭">${SVG.close}</button>
      <div class="dr-sector" style="cursor:default">${isMatch ? SVG.swords : SVG.spark}<span>${isMatch ? '机制对抗考据（同人建模 · 非战力排行）' : e.encounter ? '路线交锋 · 不推定私交' : e.level === 'A' ? 'A原作线索' : 'B Wiki汇编参考'}</span></div>
      <div class="edge-card-title">${esc(e.source)} × ${esc(e.target)}</div>
      <div class="dr-meta" style="margin-top:10px">
        <button class="tag click" data-jump-node="${esc(e.source)}">查看 ${esc(e.source)} ›</button>
        <button class="tag click" data-jump-node="${esc(e.target)}">查看 ${esc(e.target)} ›</button>
      </div>
    `;
    document.getElementById('drCloseBtn').onclick = closeDrawer;

    if (isMatch) {
      drBody.innerHTML = `
        <div><div class="sec-title">相性定位</div><div class="prose">${esc(e.matchupType)} · 倾向：${esc(e.advantage)}</div></div>
        <div><div class="sec-title">考据说明</div><div class="prose">${esc(e.rationale)}</div></div>
        <div><div class="sec-title">参考出处</div><div class="prose" style="font-size:12px">${e.sources.map((s) => `• ${esc(s)}`).join('<br>')}</div></div>
        <div class="dr-disclaimer">本项来自 power-system 对抗机制建模，仅供同人创作与规则推演参考，不代表绝对强弱。</div>
      `;
    } else {
      drBody.innerHTML =
        e.snippets.filter(s => !onlyCanon || s.level === "A")
          .map(
            (s) => `
          <div class="rel-card">
            <div class="rel-head">
              <strong style="color:var(--gold)">${esc(s.from)} → ${esc(s.to)}</strong>
              <span class="rel-badge ${s.level === 'A' ? 'a' : ''}">${s.encounter ? 'A 路线交锋' : s.level === 'A' ? 'A原作' : 'B汇编'}</span>
            </div>
            <div class="prose" style="font-size:12.5px">${esc(s.text)}</div>
            ${s.cites.length ? `<div class="rel-cite">出典：${esc(s.cites.join(' / '))}</div>` : ''}
          </div>
        `
          )
          .join('') +
        `<div class="dr-disclaimer">连线也包括单向提及和特定路线交锋。出处供回查，不代表整段推论均获证实。</div>`;
    }

    drBody.scrollTop = 0;
    drTop.querySelectorAll('[data-jump-node]').forEach((el) => {
      el.onclick = () => {
        const t = nodeMap.get(el.dataset.jumpNode);
        if (t) openNodeDrawer(t);
      };
    });
    drawer.classList.add('open');
    document.body.classList.add('drawer-open');
  }

  let trailTrigger = null;
  function closeDrawer() {
    if (trailTrigger?.isConnected) trailTrigger.focus({ preventScroll: true });
    trailTrigger = null;
    selectedNode = null;
    selectedEdge = null;
    drawer.classList.remove('open');
    document.body.classList.remove('drawer-open');
  }

  // Sector Filter
  function setSectorFilter(sectorId) {
    filterSector = sectorId;
    sectorSelect.value = sectorId;
    activeIncident = null;
    clearPath();
    const banner = document.getElementById('sectorBanner');
    if (sectorId === 'ALL') {
      banner.hidden = true;
      fitAll();
      return;
    }
    const sec = sectorMap.get(sectorId);
    const list = bySector.get(sectorId) || [];
    document.getElementById('sbTitle').textContent = `${sec ? sec.name : sectorId}（${list.length} 星 · ${sec ? sec.realm : ''}）`;
    document.getElementById('sbDesc').textContent = sec && sec.note ? sec.note : '该星域收录的幻想乡人物。';
    banner.hidden = false;

    const anc = sectorAnchors.get(sectorId);
    if (anc && sectorId !== 'M_OUTER') {
      targetCam.tx = anc.x * 0.52;
      targetCam.ty = anc.y * 0.7;
      targetCam.tz = anc.z * 0.52;
      targetCam.dist = isMobile() ? 1280 : 1020;
    } else {
      fitAll();
    }
  }

  // Incident Timeline (Clean — only opens when toggled or an incident is selected!)
  function setTimelineOpen(open) {
    document.getElementById('timelineDock').hidden = !open;
    const btn = document.getElementById('timelineBtn');
    btn.classList.toggle('active', open);
    btn.setAttribute('aria-pressed', String(open));
    document.body.classList.toggle('tl-open', open);
  }

  function selectIncident(inc) {
    activeIncident = inc;
    selectedNode = null;
    selectedEdge = null;
    clearPath();
    document.getElementById('sectorBanner').hidden = true;
    filterSector = 'ALL';
    sectorSelect.value = 'ALL';
    drawer.classList.remove('open');
    document.body.classList.remove('drawer-open');
    setTimelineOpen(true);

    document.getElementById('tlTitle').textContent = `${inc.id} · ${inc.title}（${inc.work}）`;
    document.getElementById('tlDesc').textContent = `${inc.era ? `${inc.era}｜` : ''}${inc.phenomenon}`;

    const charsBox = document.getElementById('tlChars');
    charsBox.innerHTML = inc.chars
      .map((cname) => `<button class="tag click" data-inc-char="${esc(cname)}">${esc(cname)}</button>`)
      .join('');
    charsBox.hidden = !inc.chars.length;
    charsBox.querySelectorAll('[data-inc-char]').forEach((b) => {
      b.onclick = () => {
        const target = nodeMap.get(b.dataset.incChar);
        if (target) {
          spawnClickBurst(target);
          openNodeDrawer(target);
        }
      };
    });

    // Trigger spellcard burst on the incident's key stars
    inc.chars.slice(0, 6).forEach((cname) => {
      const nd = nodeMap.get(cname);
      if (nd) bursts.push({ x: nd.x, y: nd.y, z: nd.z, age: 0, color: nd.color });
    });

    document.querySelectorAll('.tl-chip').forEach((b) => b.classList.toggle('active', b.dataset.inc === inc.id));
    fitAll();
  }

  document.getElementById('tlClear').onclick = () => {
    activeIncident = null;
    document.querySelectorAll('.tl-chip').forEach((b) => b.classList.remove('active'));
    document.getElementById('tlTitle').textContent = `官方异变编年星象（${DATA.incidents.length} 场）`;
    document.getElementById('tlDesc').textContent = '点选任意一场官方异变，压暗无关星辰，点亮参演与核心人物星群。';
    document.getElementById('tlChars').hidden = true;
    setTimelineOpen(false);
  };

  // Account for wrapped controls and non-default text sizes.
  const hud = document.querySelector('.top-hud');
  if (window.ResizeObserver) new ResizeObserver(() => {
    const top = hud.getBoundingClientRect().bottom + 8;
    document.getElementById('pathBar').style.setProperty('--trail-top', top + 'px');
  }).observe(hud);

  let lastEndpoints = null;
  function clearPath() {
    lastEndpoints = null;
    pathNodes = null;
    pathEdges = null;
    pathOrderList = null;
    document.getElementById('pathResult').replaceChildren();
  }

  // Use the exact edge chosen by BFS, including when the route runs in reverse.
  function renderPath(out, res) {
    const hint = document.createElement('span');
    hint.className = 'trail-hint';
    hint.textContent = res.edgeIndices.length + ' 跳 · 点连线看依据';
    out.append(hint);
    const chain = document.createElement('span');
    chain.className = 'trail';
    chain.append(res.nodes[0]);
    res.edgeIndices.forEach((idx, i) => {
      const edge = DATA.edges[idx];
      const kind = edge.kind === 'matchup' ? '同人对抗' : edge.encounter ? 'A 交锋' : edge.level === 'A' ? 'A 原作' : 'B 汇编';
      const step = document.createElement('span');
      const link = document.createElement('button');
      link.className = 'trail-link';
      link.textContent = kind;
      link.setAttribute('aria-label', res.nodes[i] + '与' + res.nodes[i + 1] + ' · ' + kind + '依据');
      link.onclick = () => {
        trailTrigger = link;
        openEdgeDrawer(edges.find(e => e.idx === idx));
        document.getElementById('drCloseBtn').focus({ preventScroll: true });
      };
      step.append(link, res.nodes[i + 1]);
      chain.append(step);
    });
    out.append(chain);
  }

  function runPathFinder(nameA, nameB) {
    clearPath();
    const out = document.getElementById('pathResult');
    const res = graph.shortestPath(nameA, nameB, { onlyCanon, showMatchup, hideEncounters });
    if (res.reason !== 'not_found') lastEndpoints = [nameA, nameB];
    if (!res.ok) {
      out.textContent =
        res.reason === 'not_found' ? '未识别该角色名或别名，请从下拉建议选取' : '当前筛选条件下暂无连通星轨';
      return;
    }
    if (res.nodes.length === 1) {
      out.textContent = `同一颗星：${res.nodes[0]}`;
      return;
    }
    document.getElementById('pathA').value = res.nodes[0];
    document.getElementById('pathB').value = res.nodes[res.nodes.length - 1];
    pathNodes = new Set(res.nodes);
    pathEdges = new Set(res.edgeIndices);
    pathOrderList = res.nodes;
    activeIncident = null;
    document.getElementById('sectorBanner').hidden = true;
    renderPath(out, res);

    // Cascading spellcard bursts along the discovered star path!
    res.nodes.forEach((id, idx) => {
      const nd = nodeMap.get(id);
      if (nd) {
        setTimeout(() => {
          if (pathOrderList !== res.nodes) return;
          bursts.push({ x: nd.x, y: nd.y, z: nd.z, age: 0, color: nd.color });
        }, idx * 140);
      }
    });
    fitAll();
  }

  // Theme, Layout & Camera Controls Wiring
  function setTheme(newTheme, syncLayout = true) {
    if (!['astrolabe', 'nebula', 'parchment'].includes(newTheme)) return;
    theme = newTheme;
    document.body.dataset.theme = newTheme;
    document.querySelectorAll('[data-theme-btn]').forEach((b) => {
      const isAct = b.dataset.themeBtn === newTheme;
      b.classList.toggle('active', isAct);
      b.setAttribute('aria-selected', String(isAct));
    });
    if (syncLayout) {
      layout = newTheme === 'nebula' ? 'nebula' : 'astrolabe';
      document.body.dataset.layout = layout;
    }
    updateHeaderStats();
  }

  function setLayout(newLayout) {
    if (!['astrolabe', 'nebula'].includes(newLayout)) return;
    layout = newLayout;
    document.body.dataset.layout = newLayout;
    updateHeaderStats();
  }

  function setAutoSpin(val) {
    autoSpin = !!val;
    const btn = document.getElementById('autoSpinBtn');
    btn.classList.toggle('active', autoSpin);
    btn.setAttribute('aria-pressed', String(autoSpin));
    document.getElementById('spinLabel').textContent = autoSpin ? '巡航中' : '巡航';
  }
  setAutoSpin(false);

  document.querySelectorAll('[data-theme-btn]').forEach((b) => {
    b.onclick = () => setTheme(b.dataset.themeBtn, true);
  });
  document.getElementById('layoutToggle').onclick = () => {
    setLayout(layout === 'astrolabe' ? 'nebula' : 'astrolabe');
  };
  document.querySelectorAll('.cam-preset').forEach((b) => {
    b.onclick = () => applyPreset(b.dataset.preset, false);
  });
  document.getElementById('autoSpinBtn').onclick = () => setAutoSpin(!autoSpin);

  sectorSelect.onchange = () => setSectorFilter(sectorSelect.value);
  document.getElementById('sbClear').onclick = () => setSectorFilter('ALL');

  document.getElementById('canonBtn').onclick = (e) => {
    onlyCanon = !onlyCanon;
    if (drawer.classList.contains("open")) closeDrawer();
    e.currentTarget.classList.toggle('active', onlyCanon);
    e.currentTarget.setAttribute('aria-pressed', String(onlyCanon));
    if (lastEndpoints) runPathFinder(...lastEndpoints);
  };
  document.getElementById('encounterBtn').onclick = (e) => {
    hideEncounters = !hideEncounters;
    e.currentTarget.classList.toggle('active', !hideEncounters);
    e.currentTarget.setAttribute('aria-pressed', String(!hideEncounters));
    closeDrawer();
    if (lastEndpoints) runPathFinder(...lastEndpoints);
  };
  document.getElementById('matchupBtn').onclick = (e) => {
    showMatchup = !showMatchup;
    if (drawer.classList.contains('open')) closeDrawer();
    e.currentTarget.classList.toggle('active', showMatchup);
    e.currentTarget.setAttribute('aria-pressed', String(showMatchup));
    if (lastEndpoints) runPathFinder(...lastEndpoints);
  };
  document.getElementById('timelineBtn').onclick = () => {
    setTimelineOpen(document.getElementById('timelineDock').hidden);
  };
  document.getElementById('pathBtn').onclick = (e) => {
    const bar = document.getElementById('pathBar');
    bar.hidden = !bar.hidden;
    e.currentTarget.classList.toggle('active', !bar.hidden);
    e.currentTarget.setAttribute('aria-pressed', String(!bar.hidden));
    if (!bar.hidden) document.getElementById('pathA').focus();
  };
  document.getElementById('pathGo').onclick = () =>
    runPathFinder(document.getElementById('pathA').value, document.getElementById('pathB').value);
  document.getElementById('pathClear').onclick = () => {
    clearPath();
  };
  ['pathA', 'pathB'].forEach((id) => {
    document.getElementById(id).addEventListener('keydown', (e) => {
      if (e.key === 'Enter') runPathFinder(document.getElementById('pathA').value, document.getElementById('pathB').value);
    });
  });

  document.getElementById('zoomIn').onclick = () => {
    targetCam.dist = Math.max(380, targetCam.dist * 0.8);
  };
  document.getElementById('zoomOut').onclick = () => {
    targetCam.dist = Math.min(2650, targetCam.dist * 1.25);
  };
  document.getElementById('resetView').onclick = () => {
    closeDrawer();
    activeIncident = null;
    clearPath();
    document.getElementById('sectorBanner').hidden = true;
    filterSector = 'ALL';
    sectorSelect.value = 'ALL';
    applyPreset('orbit', false);
  };

  // Search
  const searchInput = document.getElementById('searchInput');
  const searchHits = document.getElementById('searchHits');

  function renderSearchHits(q) {
    if (!q.trim()) {
      searchHits.hidden = true;
      return;
    }
    const hits = graph.searchCharacters(q, 15);
    if (!hits.length) {
      searchHits.innerHTML = '<div class="hit-row"><span>未找到匹配角色，可试别名或势力</span></div>';
    } else {
      searchHits.innerHTML = hits
        .map(
          (n) =>
            `<button class="hit-row" role="option" data-id="${esc(n.id)}"><span>${esc(n.id)}</span><small>${esc(n.sectorName)} · ${esc(n.race)}</small></button>`
        )
        .join('');
      searchHits.querySelectorAll('[data-id]').forEach((b) => {
        b.onclick = () => {
          const target = nodeMap.get(b.dataset.id);
          if (target) {
            spawnClickBurst(target);
            openNodeDrawer(target);
          }
          searchHits.hidden = true;
          searchInput.value = '';
        };
      });
    }
    searchHits.hidden = false;
  }

  searchInput.addEventListener('input', () => renderSearchHits(searchInput.value));
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !searchHits.hidden) {
      const first = searchHits.querySelector('[data-id]');
      if (first) first.click();
    }
  });
  document.addEventListener('click', (ev) => {
    if (!ev.target.closest('.search-wrap')) searchHits.hidden = true;
  });

  // Keyboard Navigation
  document.addEventListener('keydown', (ev) => {
    const tag = (ev.target && ev.target.tagName) || '';
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (ev.key === 'Escape') {
      searchHits.hidden = true;
      if (drawer.classList.contains('open')) closeDrawer();
      else if (!document.getElementById('pathBar').hidden) {
        document.getElementById('pathBar').hidden = true;
        document.getElementById('pathBtn').classList.remove('active');
        document.getElementById('pathBtn').setAttribute('aria-pressed', 'false');
      }
      return;
    }
    if (typing || (tag === 'BUTTON' && ev.key === ' ')) return;
    if (ev.key === '/') {
      ev.preventDefault();
      searchInput.focus();
    } else if (ev.key === 'ArrowLeft') {
      ev.preventDefault();
      targetCam.yaw += 0.16;
    } else if (ev.key === 'ArrowRight') {
      ev.preventDefault();
      targetCam.yaw -= 0.16;
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      targetCam.pitch = Math.min(1.42, targetCam.pitch + 0.12);
    } else if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      targetCam.pitch = Math.max(-1.42, targetCam.pitch - 0.12);
    } else if (ev.key === ' ') {
      ev.preventDefault();
      setAutoSpin(!autoSpin);
    } else if (ev.key === '+' || ev.key === '=') {
      targetCam.dist = Math.max(380, targetCam.dist * 0.85);
    } else if (ev.key === '-') {
      targetCam.dist = Math.min(2650, targetCam.dist * 1.18);
    } else if (ev.key === '0') {
      document.getElementById('resetView').click();
    } else if (ev.key === '1') {
      setTheme('astrolabe', true);
    } else if (ev.key === '2') {
      setTheme('nebula', true);
    } else if (ev.key === '3') {
      setTheme('parchment', true);
    }
  });

  // URL Query State
  const params = new URLSearchParams(window.location.search);
  const qTheme = params.get('theme');
  const qLayout = params.get('layout');
  if (qTheme && ['astrolabe', 'nebula', 'parchment'].includes(qTheme)) {
    setTheme(qTheme, !qLayout);
  }
  if (qLayout && ['astrolabe', 'nebula'].includes(qLayout)) {
    setLayout(qLayout);
  }
  if (params.get('canon') === '1') {
    onlyCanon = true;
    document.getElementById('canonBtn').classList.add('active');
    document.getElementById('canonBtn').setAttribute('aria-pressed', 'true');
  }
  if (params.get('matchups') === '0') document.getElementById('matchupBtn').click();
  if (params.get('encounters') === '0') document.getElementById('encounterBtn').click();
  const qSector = params.get('sector');
  if (qSector && sectorMap.has(qSector)) {
    setSectorFilter(qSector);
  }
  const qIncident = params.get('incident');
  if (qIncident) {
    const inc = graph.getIncident(qIncident);
    if (inc) selectIncident(inc);
  }
  const qFrom = params.get('from');
  const qTo = params.get('to');
  if (qFrom && qTo) {
    document.getElementById('pathBar').hidden = false;
    document.getElementById('pathBtn').classList.add('active');
    document.getElementById('pathBtn').setAttribute('aria-pressed', 'true');
    document.getElementById('pathA').value = qFrom;
    document.getElementById('pathB').value = qTo;
    runPathFinder(qFrom, qTo);
  }
  const qChar = params.get('char');
  if (qChar) {
    const resolved = graph.resolveName(qChar);
    if (resolved && nodeMap.has(resolved)) {
      openNodeDrawer(nodeMap.get(resolved), true);
    }
  }

  // Inspection / test hook
  window.__CONSTELLATION = {
    setTheme,
    setLayout,
    setPreset: applyPreset,
    setAutoSpin,
    getCamera: () => ({ ...cam }),
    openChar: (name) => {
      const id = graph.resolveName(name);
      if (id && nodeMap.has(id)) {
        spawnClickBurst(nodeMap.get(id));
        openNodeDrawer(nodeMap.get(id), true);
      }
    },
    openIncident: (id) => {
      const inc = graph.getIncident(id);
      if (inc) selectIncident(inc);
    },
    runPath: (a, b) => {
      document.getElementById('pathBar').hidden = false;
      document.getElementById('pathBtn').classList.add('active');
      document.getElementById('pathA').value = a;
      document.getElementById('pathB').value = b;
      runPathFinder(a, b);
    },
    setSector: setSectorFilter,
    fitAll,
    closeDrawer,
  };
})();
