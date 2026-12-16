'use strict';
const $ = s => document.querySelector(s);
const canvas = $('#sky'), track = $('.track input');
const {sin, cos, PI} = Math, tau = 2 * PI;
const clamp = (x,min,max) => Math.max(min,Math.min(x,max));
const ease = x => (x=clamp(x,0,1), x*x*(3-2*x));
let seed = 131;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;

// A polar flower. Store each bead's final position, opening delay and drift.
const PALETTES = [
  { name: '曼珠沙华', scarlet:[1,.075,.097], coral:[1,.23,.15], gold:[1,.69,.31], rose:[1,.093,.25], fx:[1,.78,.45] },
  { name: '幽冥夜樱', scarlet:[1,.36,.68], coral:[.86,.48,1], gold:[1,.86,.94], rose:[.66,.26,.95], fx:[.95,.72,1] },
  { name: '寒月冰晶', scarlet:[.16,.72,1], coral:[.44,.94,1], gold:[.84,.96,1], rose:[.38,.36,1], fx:[.65,.98,1] },
  { name: '金乌流火', scarlet:[1,.48,.08], coral:[1,.74,.18], gold:[1,.95,.62], rose:[1,.22,.08], fx:[1,.88,.45] }
];
let paletteIdx = 0;
let scarlet=PALETTES[0].scarlet, coral=PALETTES[0].coral, gold=PALETTES[0].gold, rose=PALETTES[0].rose;
const beads = [];
function add(angle,r,height,u,size,role) {
  const c = role===1?coral:role===2?gold:role===3?rose:scarlet;
  beads.push({angle,r,height,u,size,role,color:c,jitter:random(),drift:random()-.5});
}
function applyPalette(idx){
  paletteIdx = ((idx % PALETTES.length) + PALETTES.length) % PALETTES.length;
  const p = PALETTES[paletteIdx];
  scarlet=p.scarlet; coral=p.coral; gold=p.gold; rose=p.rose;
  for(const b of beads) b.color = b.role===1?coral:b.role===2?gold:b.role===3?rose:scarlet;
  document.body.dataset.palette = String(paletteIdx);
  if(clockwork && clockwork.setTheme) clockwork.setTheme(paletteIdx);
  const btn = $('#palette');
  if(btn){
    btn.title = '切换配色：' + p.name + ' (C)';
    btn.lastChild.textContent = p.name.slice(0,2);
  }
  dirty = true;
}
for(let layer=0;layer<2;layer++){
  for(let petal=0;petal<6;petal++){
    const a=tau*(petal+layer*.5)/6;
    // Seven rippling veins on each recurved petal.
    for(let vein=-3;vein<=3;vein++){
      for(let i=0;i<100;i++){
        const u=(i+random()*.6)/100, v=vein/3;
        const r=(layer?.8:1)*(.94*sin(u*2.04)+.095*sin(u*4.8));
        const y=.34*sin(u*4.75)+layer*.33*u+.065*v*v*sin(PI*u)+.025*sin(36*u)*v;
        const angle=a+.68*u+.22*v*sin(PI*u)+.04*sin(16*u);
        const edge=Math.abs(vein)===3;
        add(angle,r,y,u,edge?3+random()*2:1.6+random()*2,edge?1:layer?3:0);
      }
    }
    // Long filaments curve out past the petals and turn upwards.
    for(let k=0;k<3;k++){
      for(let i=1;i<=84;i++){
        const u=i/84, tip=i>=82;
        add(a+.13*k+.6*u+.24*u*u,(1.14-.11*k-.07*layer)*sin(1.68*u),
          (.51+.18*k+.23*layer)*u**3-.17*sin(PI*u),u,tip?6:2.5,tip?2:1);
      }
    }
  }
}
// Detached spirals of light.
for(let arm=0;arm<12;arm++){
  for(let j=0;j<60;j++){
    const u=j/60;
    add(arm*tau/12+1.6*u,.65+.82*u,.22*sin(6*u+arm)-.24*u,u,2+random()*4,j%4?0:2);
  }
}
const stars=Array.from({length:960},()=>[random(),random(),random(),random()]);
const buffer=new Float32Array(76000*6);
let cursor=0, lineCursor=0;
const lines=new Float32Array(1600*6*2*6);
function streak(x,y,c,strength){
  if(lineCursor+6>lines.length)return;
  lines[lineCursor++]=x;
  lines[lineCursor++]=y;
  lines[lineCursor++]=1;
  for(let k=0;k<3;k++)lines[lineCursor++]=c[k]*strength;
}
function point(x,y,size,c,intensity){
  if(cursor+6>buffer.length)return;
  buffer[cursor++]=x;
  buffer[cursor++]=y;
  buffer[cursor++]=size;
  for(let i=0;i<3;i++) buffer[cursor++]=c[i]*intensity;
}

// Shared projected points let the canvas fallback keep the same camera.
function renderer(){
  const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false});
  if(!gl){
    const ctx=canvas.getContext('2d');
    const colors=new Map();
    function ink(i){
      const rgb=[3,4,5].map(k=>Math.min(255,Math.round(buffer[i+k]*24)*10));
      const key=rgb[0]*65536+rgb[1]*256+rgb[2];
      if(!colors.has(key)) colors.set(key,'rgb('+rgb.join(',')+')');
      return colors.get(key);
    }
    return ()=>{
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.globalCompositeOperation='lighter';
      for(let i=0;i<lineCursor;i+=12){
        ctx.strokeStyle='rgb('+[3,4,5].map(k=>Math.round(lines[i+k]*204)).join(',')+')';
        ctx.beginPath();
        ctx.moveTo((1+lines[i])*canvas.width/2,(1-lines[i+1])*canvas.height/2);
        ctx.lineTo((1+lines[i+6])*canvas.width/2,(1-lines[i+7])*canvas.height/2);
        ctx.stroke();
      }
      for(let i=0;i<cursor;i+=collapse?18:6){
        const size=buffer[i+2]*(collapse?.46:.33);
        ctx.fillStyle=ink(i);
        ctx.beginPath();
        ctx.arc((1+buffer[i])*canvas.width/2,(1-buffer[i+1])*canvas.height/2,size,0,tau);
        ctx.fill();
      }
    };
  }
  const program=gl.createProgram();
  function shader(type,src){
    const s=gl.createShader(type);
    gl.shaderSource(s,src);
    gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);
  }
  shader(gl.VERTEX_SHADER,`
    attribute vec3 pos, tint;
    varying lowp vec3 color;
    void main(){
      gl_Position=vec4(pos.xy,0.,1.);
      gl_PointSize=pos.z*3.;
      color=tint;
    }`);
  shader(gl.FRAGMENT_SHADER,`
    precision mediump float;
    uniform bool trails;
    varying lowp vec3 color;
    void main(){
      if(trails){gl_FragColor=vec4(color,0.);return;}
      float d=length(gl_PointCoord-.5)*2.;
      float light=exp(-d*d*48.)+.13*exp(-d*d*4.);
      gl_FragColor=vec4(color*light,0.);
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  ['pos','tint'].forEach((name,i)=>{
    const loc=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc,3,gl.FLOAT,false,24,12*i);
  });
  const trails=gl.getUniformLocation(program,'trails');
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE,gl.ONE);
  return ()=>{
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bufferData(gl.ARRAY_BUFFER,buffer.subarray(0,cursor),gl.DYNAMIC_DRAW);
    gl.uniform1i(trails,0);
    gl.drawArrays(gl.POINTS,0,cursor/6);
    if(lineCursor){
      gl.uniform1i(trails,1);
      gl.bufferData(gl.ARRAY_BUFFER,lines.subarray(0,lineCursor),gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.LINES,0,lineCursor/6);
    }
  };
}
let draw=renderer();
let t=8, speed=1, yaw=0, pitch=.91, zoom=1, target=1;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let playing=!reduced, touring=!reduced, dirty=true;
function resize(){
  const ratio=Math.min(devicePixelRatio,1.8);
  canvas.width=Math.round(innerWidth*ratio);
  canvas.height=Math.round(innerHeight*ratio);
  dirty=true;
}
resize();
addEventListener('resize',resize);
canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
canvas.addEventListener('webglcontextrestored',()=>{draw=renderer();dirty=true});

let mirror=false, maze, mirrorPalette=2;
let butterfly=false, butterflies, previousPalette=0, butterflyPalette=1;
let glass=false, clockwork;
let rift=false, collapse=false, horizon, lensX=0, lensY=.05;
const pointer = { nx: 0, ny: 0, active: false, lastMove: 0 };
const holdState = { down: false, active: false, startMs: 0, charge: 0, x: 0.5, y: 0.5 };
const trail = [], ripples = [], sparks = [], meteors = [];
let lastTapTime = 0, screenShake = 0;

function triggerShake(power = 0.8) {
  if (reduced) return;
  screenShake = Math.max(screenShake, power);
}

function spawnBurst(nx, ny, mode) {
  const fx = PALETTES[paletteIdx].fx;
  if (mode === 'flower') {
    ripples.push({ x: nx, y: ny, age: 0, maxAge: 1.5, petals: 6, color: fx });
    for (let i = 0; i < 28; i++) {
      const a = tau * i / 28 + Math.random() * 0.25;
      const spd = 0.22 + Math.random() * 0.45;
      sparks.push({ x: nx, y: ny, vx: cos(a) * spd, vy: sin(a) * spd, age: 0, maxAge: 1.1 + Math.random() * 0.6, color: i % 3 ? coral : gold, size: 2.8 + Math.random() * 2.4 });
    }
  } else if (mode === 'rift') {
    ripples.push({ x: nx, y: ny, age: 0, maxAge: 1.6, petals: 0, color: [.55, .92, 1] });
    for (let i = 0; i < 24; i++) {
      const a = tau * i / 24;
      const spd = 0.32 + Math.random() * 0.35;
      sparks.push({ x: nx, y: ny, vx: cos(a) * spd, vy: sin(a) * spd, age: 0, maxAge: 0.95 + Math.random() * 0.4, color: i % 2 ? [.55, .95, 1] : [.65, .45, 1], size: 2.5 + Math.random() * 2.2 });
    }
  } else if (mode === 'collapse') {
    ripples.push({ x: nx, y: ny, age: 0, maxAge: 1.1, petals: 0, color: [.85, .95, 1] });
    for (let i = 0; i < 32; i++) {
      const ox = nx + (Math.random() - 0.5) * 0.14;
      const oy = ny + (Math.random() - 0.5) * 0.14;
      const dx = lensX - ox, dy = lensY - oy;
      const d = Math.hypot(dx, dy) + 0.01;
      // Give tangential orbital kick so meteors spiral gracefully into the horizon
      const tang = 0.38 + Math.random() * 0.36;
      meteors.push({
        x: ox, y: oy, px: ox, py: oy,
        vx: (-dy / d) * tang + (Math.random() - 0.5) * 0.12,
        vy: (dx / d) * tang + (Math.random() - 0.5) * 0.12,
        age: 0, maxAge: 3.4 + Math.random() * 1.4,
        color: i % 3 === 0 ? [1, .86, .58] : i % 2 ? [.45, .86, 1] : [1, .52, .22],
        size: 2.2 + Math.random() * 2.4
      });
    }
  }
  dirty = true;
}

function stepFx(dt) {
  if (pointer.active && performance.now() - pointer.lastMove > 2200) pointer.active = false;
  for (let i = trail.length - 1; i >= 0; i--) {
    trail[i].age += dt;
    if (trail[i].age >= trail[i].maxAge) trail.splice(i, 1);
  }
  for (let i = ripples.length - 1; i >= 0; i--) {
    ripples[i].age += dt;
    if (ripples[i].age >= ripples[i].maxAge) ripples.splice(i, 1);
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.age += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vx *= Math.exp(-dt * 1.9);
    s.vy *= Math.exp(-dt * 1.9);
    if (s.age >= s.maxAge) sparks.splice(i, 1);
  }
  for (let i = meteors.length - 1; i >= 0; i--) {
    const m = meteors[i];
    m.age += dt;
    m.px = m.x; m.py = m.y;
    const dx = lensX - m.x, dy = lensY - m.y;
    const dist = Math.hypot(dx, dy) + 0.02;
    const g = 0.62 / (dist * dist + 0.045);
    m.vx += (dx / dist) * g * dt;
    m.vy += (dy / dist) * g * dt;
    m.vx *= Math.exp(-dt * 0.22);
    m.vy *= Math.exp(-dt * 0.22);
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    if (dist < 0.08 || m.age >= m.maxAge) {
      if (dist < 0.08) {
        for (let k = 0; k < 2; k++) {
          const a = Math.random() * tau;
          sparks.push({ x: lensX + cos(a) * 0.08, y: lensY + sin(a) * 0.08, vx: cos(a) * 0.4, vy: sin(a) * 0.4, age: 0, maxAge: 0.45, color: [.78, .94, 1], size: 2.5 });
        }
      }
      meteors.splice(i, 1);
    }
  }
  return trail.length || ripples.length || sparks.length || meteors.length;
}

function drawFx(w, h, dot) {
  const aspect = w / h;
  const fx = PALETTES[paletteIdx].fx;
  for (const p of trail) {
    const life = 1 - p.age / p.maxAge;
    point(p.x, p.y, (1.8 + 3.2 * life) * dot, fx, life * 0.55);
  }
  for (const r of ripples) {
    const u = r.age / r.maxAge;
    const rad = (0.04 + u * 0.48) * (r.petals ? 1 : 1.15);
    const alpha = (1 - u) * (1 - u) * 0.9;
    const segs = 48;
    for (let i = 0; i < segs; i++) {
      const a = tau * i / segs + u * 1.4;
      const mod = r.petals ? 1 + 0.18 * sin(r.petals * a) : 1;
      const px = r.x + cos(a) * rad * mod / aspect;
      const py = r.y + sin(a) * rad * mod;
      point(px, py, (2.2 + 2.4 * (1 - u)) * dot, r.color, alpha);
    }
  }
  for (const s of sparks) {
    const life = 1 - s.age / s.maxAge;
    point(s.x, s.y, s.size * life * dot, s.color, life * 0.95);
  }
  for (const m of meteors) {
    const life = Math.min(1, m.age * 4) * (1 - m.age / m.maxAge);
    streak(m.px, m.py, m.color, life * 0.35);
    streak(m.x, m.y, m.color, life * 0.9);
    point(m.x, m.y, m.size * dot, m.color, life);
  }
  if (pointer.active && !collapse) {
    const segs = 18;
    const rad = 0.055;
    for (let i = 0; i < segs; i++) {
      const a = tau * i / segs + t * 1.2;
      point(pointer.nx + cos(a) * rad / aspect, pointer.ny + sin(a) * rad, 1.5 * dot, fx, 0.24);
    }
  }
}
function moveLens(dx,dy){
  lensX=clamp(lensX+dx,-.84,.84);
  lensY=clamp(lensY+dy,-.8,.8);
  dirty=true;
}
const fingers = new Map();
let currentAct = 'flower', entrance = null;
const music = makeMusic();
const passage = makePassage();
let rhythm = null;
function frame(){
  rhythm = music.active ? music.tick() : null;
  cursor=lineCursor=0;
  if(mirror)maze.frame();
  else if(glass)clockwork.frame();
  else particles();
  if(rhythm)entrance=null;
  if(entrance){
    entrance.u=.5+(performance.now()-entrance.start)/1290;
    if(entrance.u>=1)entrance=null;
  }
  passage(rhythm?.bridge || entrance);
  if(rhythm){music.capture();return}
  track.value=t;
  track.style.setProperty('--t',t/24*100+'%');
  $('output').value='00:'+String(Math.floor(t)).padStart(2,'0');
}
function particles(){
  const w=canvas.width,h=canvas.height, unit=Math.min(w*.32,h*.302);
  const dot=clamp(unit/227,.68,2.5);
  const cy=cos(pitch),sy=sin(pitch);
  if(!collapse)for(const [x,y,z,f] of stars){
    point(x*2-1,y*2-1,(1+4*z*z)*dot,gold,.14+.38*f+.12*sin(t*tau/6+f*37));
  }
  if(butterfly)butterflies(w,h,unit,dot);
  else if(collapse)horizon(w,h,unit,dot);
  else if(rift)riftFrame(w,h,unit,dot);
  else flower(w,h,rhythm?unit*.78:unit,dot,cy,sy);
  drawFx(w,h,dot);
  draw();
}
function flower(w,h,unit,dot,cy,sy){
  const scatter=ease((t-17)/6.8);
  const fade=1-ease((t-20)/3.7);
  const aspect=w/h;
  const pulse=rhythm && !reduced ? rhythm.pulse : 0;
  const opening=rhythm ? .76 + .43*rhythm.energy + .13*pulse : 1;
  const bloom=rhythm ? (1-ease((rhythm.bloom-1.1)/1.8)) : 0;
  const spread=opening + (reduced ? 0 : bloom*.09);
  for(const b of beads){
    const grow=ease((t-.2-b.u*2-b.jitter*.45)/4.5);
    if(!grow || !fade) continue;
    const drift=scatter*(1.5+b.jitter*2);
    const angle=b.angle+yaw+(1-grow)*2.4+drift*b.drift+.09*sin(t*.9+b.u*5);
    const r=b.r*spread*grow*(1+.048*sin(t*1.4-b.u*4))+drift;
    const y=grow*b.height+(1-spread)*b.u*.66+(1-grow)*b.u*grow+drift*b.drift*2;
    const x=r*cos(angle), z=r*sin(angle);
    const depth=z*cy+y*sy;
    const distance=4.5/zoom-depth;
    if(distance<.1) continue;
    const scale=4.5/distance;
    let sx=2*x*unit*scale/w, sy2=.05+2*(y*cy-z*sy)*unit*scale/h;
    let bright=(.7+.35*sin(b.jitter*27+t*2)+.22*b.u)*grow*fade;
    if(rhythm) bright*=.78 + rhythm.energy*.56 + pulse*.65 + bloom*.33;
    let col=b.color;
    if(holdState.active){
      const dx=(pointer.nx-sx)*aspect, dy=pointer.ny-sy2;
      const d=Math.hypot(dx,dy)+.02;
      if(d<.75){
        const k=1-d/.75, pull=k*k*holdState.charge;
        // Swirl petals inward toward charging cursor
        sx+=(dx*.42-dy*.28)*pull/aspect;
        sy2+=(dy*.42+dx*.28)*pull;
        bright+=pull*1.1;
        if(k>.48)col=gold;
      }
    }else if(pointer.active){
      const dx=(sx-pointer.nx)*aspect, dy=sy2-pointer.ny;
      const d=Math.hypot(dx,dy);
      if(d<.34){
        const push=(1-d/.34);
        const f=push*push;
        sx+=(dx/(d+.02))*f*.11/aspect;
        sy2+=(dy/(d+.02))*f*.11;
        bright+=f*.72;
        if(push>.52)col=gold;
      }
    }
    point(sx,sy2,b.size*dot*Math.min(scale,5),col,bright);
  }
  // Dual counter-rotating spellcard halo around flower core
  const haloScale=ease((t-.4)/2.2)*fade;
  if(haloScale>.02){
    for(let i=0;i<36;i++){
      const a=tau*i/36+t*.55;
      const rr=.22*haloScale*(1+.08*sin(6*a-t*2));
      point(cos(a)*rr/aspect,.05+sin(a)*rr,1.8*dot,i%3?gold:coral,.42*haloScale);
    }
  }
  point(0,.05,(22+pulse*18)*dot,gold,1.4);
  if(rhythm) flowerChorus(unit,w,h,dot,bloom);
}

// Outward waves and two staggered rings of smaller blossoms. Sampling their
// geometry from audio time avoids stale particles on pause or rewind.
function flowerChorus(unit,w,h,dot,bloom){
  const rx=2*unit/w, ry=2*unit/h;
  if(!reduced && rhythm.age<.72){
    const life=rhythm.age/.72;
    const radius=.15+1.66*(1-(1-life)**2);
    for(let i=0;i<288;i++){
      const a=i*tau/288, r=radius*(1+.035*sin(12*a+t));
      point(rx*r*cos(a),.05+ry*r*sin(a),dot*(i%4?2:4),i%4?rose:gold,
        (1-life)*(.48+rhythm.strength));
    }
  }
  if(!bloom)return;
  // A repeatable petal shower, independent of the pointer's live sparks.
  if(!reduced && rhythm.bloom<1.65){
    const q=rhythm.bloom/1.65;
    for(let j=0;j<260;j++){
      const [u,v,d,f]=stars[j];
      const a=tau*u+q*(d-.5)*2;
      const radius=(.55+1.75*v)*(1-(1-q)**3);
      const x=cos(a)*radius, y=sin(a)*radius-.55*q*q;
      point(rx*x,.05+ry*y,dot*(3+5*d),f>.67?gold:rose,(1-q)*.94);
      for(let k=1;k<=4;k++)point(rx*(x-.011*k*cos(a)),.05+ry*(y-.011*k*sin(a)),
        dot*3,coral,(1-q)*(5-k)*.115);
    }
  }
  for(let ring=0;ring<2;ring++){
    const count=ring?12:6;
    const elapsed=reduced?1:rhythm.bloom;
    const open=ease((elapsed+.21-ring*.16)/.58);
    if(!open)continue;
    for(let j=0;j<count;j++){
      const a=(j+.5)*tau/count+(ring?-1:1)*elapsed*.12;
      const radius=(ring?1.64:1.18)*(.69+.31*open)+elapsed*.04;
      const cx=radius*cos(a), cy=radius*sin(a);
      // Gilded filaments unfurl between each pair of petals.
      for(let filament=0;filament<6;filament++){
        const axis=a+(filament+.5)*tau/6+elapsed*.48;
        for(let m=1;m<=13;m++){
          const length=(ring?.25:.35)*open*m/13;
          point(rx*(cx+length*cos(axis+length)),.05+ry*(cy+length*sin(axis+length)),
            dot*(m===13?4.5:1.55),gold,bloom*(m===13?1.2:.64));
        }
      }
      for(let petal=0;petal<6;petal++){
        const direction=a+petal*tau/6+elapsed*.48;
        for(let k=0;k<32;k++){
          const u=k/32, r=(ring?.22:.32)*open*sin(PI*u);
          const theta=direction+.44*cos(PI*u)+r*1.9;
          point(rx*(cx+r*cos(theta)),.05+ry*(cy+r*sin(theta)),dot*(k===16?4:2.3),
            k===16?gold:ring?rose:coral,bloom*(.85+.51*sin(PI*u)));
        }
      }
      point(rx*cx,.05+ry*cy,dot*9,gold,bloom);
    }
  }
}
let last=0;
function loop(now){
  if(mirror && playing)maze.advance((now-last)/1000);
  const dt=Math.min(.06,(now-last)/1000);
  last=now;
  if(holdState.down && !holdState.active && now-holdState.startMs>260){
    holdState.active=true;
    if(butterfly && !music.active){t=8;play(true)}
    if(glass && typeof BloomAudio!=='undefined') BloomAudio.pulse('timestop');
    dirty=true;
  }
  if(holdState.active){
    holdState.charge=clamp((now-holdState.startMs-260)/1050,0,1);
    dirty=true;
  }
  const glassFrozen=glass && clockwork && clockwork.isFrozen && clockwork.isFrozen();
  if(playing && (music.active || (!(glass && holdState.active) && !glassFrozen))){
    const prevT=t;
    const boost=(rift && holdState.active)?(1+holdState.charge*1.8):1;
    if(!music.active)t=(t+dt*speed*boost)%24;
    if(butterfly && holdState.active && t>11)t=11;
    if(touring) yaw+=dt*(music.active?1:speed)*.143;
    if(collapse && prevT<14 && t>=14){
      triggerShake(.85);
      if(typeof BloomAudio!=='undefined') BloomAudio.pulse('boom');
    }
    if(!music.active && glass && prevT<clockwork.SHATTER_T && t>=clockwork.SHATTER_T){
      t=clockwork.SHATTER_T-.01;
      shatter(.5,.475);
    }
    if(typeof BloomAudio!=='undefined') BloomAudio.tick(t,playing,speed);
    dirty=true;
  }
  if(screenShake>.01){
    const s=screenShake*10;
    canvas.style.transform=`translate(${((Math.random()-.5)*s).toFixed(1)}px,${((Math.random()-.5)*s).toFixed(1)}px)`;
    screenShake*=Math.exp(-dt*9);
    if(screenShake<=.01){screenShake=0;canvas.style.transform=''}
  }
  if(stepFx(dt)) dirty=true;
  if(glass && (pointer.active || holdState.active || glassFrozen)) dirty=true;
  if(target!==zoom){
    zoom+= (target-zoom)*(reduced?1:1-Math.exp(-dt*6));
    if(Math.abs(target-zoom)<.001) zoom=target;
    dirty=true;
  }
  if(dirty || entrance){frame();dirty=false}
  requestAnimationFrame(loop);
}

function play(on){
  if(music.active){music.run(on);dirty=true}
  playing=on;
  $('#play').textContent=on?'Ⅱ':'▶';
  $('#play').ariaLabel=on?'暂停':'播放';
}
function tour(on){
  touring=on;
  $('#tour').setAttribute('aria-pressed',String(on));
}
function rotate(dx,dy){
  if(collapse){moveLens(-dx*.28,dy*.28);return}
  tour(false);
  yaw+=dx;
  pitch=clamp(pitch+dy,-PI/2,PI/2);
  dirty=true;
}
function magnify(factor){target=clamp(target*factor,glass||mirror?1:.48,glass||mirror?3:10)}
function hide(){
  document.body.classList.toggle('clean');
  canvas.focus();
}
function scene(event){
  const from=currentAct;
  music.leave();
  // Old shared links used only the fragment. A scene query also survives
  // clients that strip fragments and gives each act its own cache key.
  const act=location.hash.slice(1) || new URLSearchParams(location.search).get('scene');
  setStage(act);
  if(!event && typeof BloomAudio!=='undefined'){
    BloomAudio.setVolume(Number($('#effects').defaultValue)/100);
    setSound(true);
  }
  if(event && !reduced && from!==currentAct)
    entrance={from,to:currentAct,start:performance.now()};
  if(new URLSearchParams(location.search).get('music')==='1')music.open();
}
function setStage(act){
  if(maze)maze.finish();
  fingers.clear();
  pointer.active=holdState.down=holdState.active=false;
  holdState.charge=0;
  if(clockwork)clockwork.resetMotion();
  // Keep the two newer acts' palette choices separate from the shared one.
  if(mirror)mirrorPalette=paletteIdx;
  else if(butterfly)butterflyPalette=paletteIdx;
  else previousPalette=paletteIdx;
  mirror=act==='mirror';
  butterfly=act==='butterfly';
  applyPalette(mirror?mirrorPalette:butterfly?butterflyPalette:previousPalette);
  if(mirror && !maze)maze=makeMirrors();
  $('#studio').hidden=$('#mirrors').hidden=$('#undo').hidden=$('#pin').hidden=$('#save').hidden=!mirror;
  document.body.classList.toggle('mirror',mirror);
  $('#reset').lastChild.textContent=mirror?'清空':'复位';
  if(butterfly && !butterflies)butterflies=makeButterfly();
  document.body.classList.toggle('butterfly',butterfly);
  glass=act==='glass';
  $('#glass').hidden=!glass;
  document.body.classList.toggle('glass',glass);
  if(glass && !clockwork)clockwork=makeGlass();
  rift=act==='rift';
  collapse=act==='collapse';
  if(collapse && !horizon)horizon=makeHorizon();
  $('#acts').value=mirror?'mirror':butterfly?'butterfly':glass?'glass':collapse?'collapse':rift?'rift':'flower';
  currentAct=$('#acts').value;
  document.body.classList.toggle('collapse',collapse);
  $('p').textContent=mirror?'按住画光　·　松手续画，换镜变阵　·　滚轮或双指缩放':butterfly?'靠近蝶翼惊飞群蝶　·　长按聚蝶，松手成樱　·　M 音效':glass?'轻点秒碎 / 连点二次震飞　·　长按发动停时领域　·　滑过折射灵光　·　M 音效':collapse?'拖动黑洞弯折星河　·　轻点投放流星　·　双击或长按引爆冲击波　·　M 音效':rift?'滑过拨动星流　·　轻点发射光环　·　长按超跃加速　·　M 音效':'滑过拂动花瓣　·　轻点绽放涟漪　·　长按聚灵松手炸开花雨　·　M 音效';
  lensX=0; lensY=.05;
  ripples.length=sparks.length=meteors.length=trail.length=0;
  if(typeof BloomAudio!=='undefined') BloomAudio.setAct($('#acts').value);
  if(glass && clockwork && clockwork.setTheme) clockwork.setTheme(paletteIdx);
  document.body.classList.toggle('rift',rift);
  const title=$('#acts').selectedOptions[0].textContent.split(' · ')[1];
  document.title=title+' · 弹幕万华镜 | 幻想乡万象录';
  $('h1').textContent=title;
  $('aside').textContent=mirror?'第 六 幕':butterfly?'第 五 幕':glass?'第 四 幕':collapse?'第 三 幕':rift?'第 二 幕':'第 一 幕';
  $('small').textContent=mirror?'指尖绘光':butterfly?'长按聚蝶':glass?'轻触破时':collapse?'拖动黑洞':rift?'星河逆旅':'曼珠沙华';
  // Keep both side links in the same order as the scene picker.
  const picker=$('#acts');
  for(const offset of [-1,1]){
    const link=offset<0?$('#prev'):$('#next');
    const option=picker.options[picker.selectedIndex+offset];
    link.hidden=!option;
    if(!option)continue;
    link.href='?scene='+option.value;
    const label=option.textContent.replace(' · ','　');
    link.textContent=offset<0?'‹ '+label:label+' ›';
  }
  $('#dive').lastChild.textContent=butterfly?'惊蝶':glass?'击碎':collapse?'引爆':rift?'推近':'花心';
  if(mirror)maze.label();
  else $('#dive').removeAttribute('title');
  $('#replay').textContent=mirror?'重演':butterfly?'重现':glass?'重演':collapse?'重启':rift?'重渡':'重绽';
  canvas.ariaLabel=title+(mirror?'，拖动画光，左右键旋转镜面':butterfly?'，点击惊蝶，长按聚蝶，松手成樱':glass?'，点击击碎，方向键偏转碎片':collapse?'，拖动或用方向键移动黑洞':'，方向键旋转')+'，加减键缩放，空格暂停或播放';
  track.ariaLabel=mirror?'镜阵进度':butterfly?'蝶舞进度':glass?'破碎进度':collapse?'坍缩进度':rift?'穿越进度':'花期进度';
  const steps=mirror?['开镜','折光','叠影','归环']:butterfly?['振翅','群舞','樱开','归蝶']:glass?['星钟','碎裂','错时','复原']:collapse?['引力','吸积','爆发','重生']:rift?['入隙','星流','彼岸','归环']:['初生','绽放','盛极','归尘'];
  document.querySelectorAll('.track div span').forEach((s,i)=>s.textContent=steps[i]);
  t=mirror?0:butterfly?1:glass?0:collapse?3:rift?5:8;
  yaw=0; pitch=.91; zoom=target=1; dirty=true;
  if(music.active){
    track.ariaLabel='音乐进度';
    $('#replay').textContent='重奏';
  }else{
    play(!reduced);
    tour(!reduced);
  }
}
$('#acts').onchange=e=>{
  if(music.active){
    const act=e.target.value;
    e.target.value=currentAct;
    music.insert(act);
    canvas.focus();
    return;
  }
  const url='?scene='+e.target.value;
  if(location.protocol==='file:'){ location.href=url; return }
  history.pushState(null,'',url);
  scene(e);
  canvas.focus();
};
$('#prev').onclick=$('#next').onclick=e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  if(music.active){
    e.preventDefault();
    music.insert(new URL(e.currentTarget.href).searchParams.get('scene'));
    canvas.focus();
    return;
  }
  if(location.protocol==='file:')return;
  e.preventDefault();
  history.pushState(null,'',e.currentTarget.href);
  scene(e);
};
addEventListener('popstate',scene);
scene();
$('#hide').onclick=hide;
$('#play').onclick=()=>play(!playing);
$('#tour').onclick=()=>{tour(!touring);if(touring)play(true)};
$('#save').onclick=()=>maze.save();
$('#pin').onclick=()=>maze.togglePin();
$('#undo').onclick=()=>maze.undo();
$('#reset').onclick=()=>{if(mirror)maze.clear();if(glass){clockwork.fracture(.5,.475,!music.active);t=0}lensX=0;lensY=.05;yaw=0;pitch=.91;target=1;dirty=true};
function shatter(x,y){
  if(music.active){clockwork.fracture(x,y,false);music.accent();return}
  clockwork.fracture(x,y,true);
  play(true);
  dirty=true;
  if(typeof BloomAudio!=='undefined') BloomAudio.pulse('crack',x,y);
}
function scatterButterflies(){
  if(music.active){music.accent();return}
  t=4;
  play(true);
  if(typeof BloomAudio!=='undefined')BloomAudio.pulse('butterfly');
}
$('#dive').onclick=()=>{if(mirror){maze.fold();return}if(butterfly){scatterButterflies();return}if(glass){shatter(.5,.475);return}if(collapse){if(music.active){music.accent();return}t=13.5;play(true);triggerShake(.9);if(typeof BloomAudio!=='undefined')BloomAudio.pulse('boom');return}target=target>2?1:(rift?2.6:7)};
$('#palette').onclick=()=>{
  applyPalette(paletteIdx+1);
  if(typeof BloomAudio!=='undefined') BloomAudio.chime(587.33 + paletteIdx * 110, 1.0, 0.1, 'sine');
};
function setSound(enabled){
  const on=BloomAudio.setEnabled(enabled);
  const btn=$('#sound');
  btn.setAttribute('aria-pressed',String(on));
  btn.title=on?'关闭音效 (M)':'开启音效 (M)';
  btn.ariaLabel=on?'关闭音效':'开启音效';
  btn.classList.toggle('on',on);
  if(enabled && !on){
    btn.hidden=true;
    $('#effects').disabled=true;
  }
}
function toggleSound(){
  if(typeof BloomAudio!=='undefined')setSound(!BloomAudio.enabled);
}
$('#sound').onclick=toggleSound;
applyPalette(paletteIdx);
$('#replay').onclick=()=>{if(music.active)music.seek(0,true);else{t=0;play(true)}};
$('#speed').onclick=e=>{
  speed=({1:1.5,1.5:2,2:.5,.5:.25,.25:1})[speed];
  e.currentTarget.textContent=speed+'×';
};
track.oninput=()=>{
  if(music.active){music.seek(Number(track.value),false);return}
  play(false);t=Number(track.value);dirty=true;
};
$('#screen').hidden=!document.fullscreenEnabled;
$('#screen').onclick=async()=>{
  try{
    if(document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }catch{ $('#screen').hidden=true }
};
document.onfullscreenchange=()=>{
  const label=document.fullscreenElement?'退出全屏':'全屏';
  $('#screen').title=label;
  $('#screen').ariaLabel=label;
};
canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.0015))};

let travel=0;
function gap(){
  const [a,b]=fingers.values();
  return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
}
canvas.onpointerdown=e=>{
  if(music.recording)return;
  if(entrance){entrance=null;dirty=true}
  if(mirror && e.button!==0)return;
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId,e);
  travel=fingers.size>1?10:0;
  pointer.nx=e.x/innerWidth*2-1;
  pointer.ny=1-e.y/innerHeight*2;
  pointer.active=true;
  pointer.lastMove=performance.now();
  if(mirror){
    if(fingers.size===1)maze.pen(e.x,e.y,true);
    else maze.finish(fingers.size>1);
    return;
  }
  if(fingers.size===1 && !document.body.classList.contains('clean')){
    holdState.down=true; holdState.active=false;
    holdState.startMs=performance.now(); holdState.charge=0;
    holdState.x=e.x/innerWidth; holdState.y=e.y/innerHeight;
  }else{
    holdState.down=false; holdState.active=false;
  }
};
canvas.onpointermove=e=>{
  if(music.recording)return;
  const nx=e.x/innerWidth*2-1, ny=1-e.y/innerHeight*2;
  const spd=Math.hypot(e.movementX||0,e.movementY||0);
  pointer.nx=nx; pointer.ny=ny; pointer.active=true; pointer.lastMove=performance.now();
  if(!fingers.has(e.pointerId)){
    if(mirror)return;
    if(!music.active && butterfly && playing && !reduced && t<4 && spd>0 && Math.hypot(nx*innerWidth, (ny-.05)*innerHeight)<Math.min(innerWidth,innerHeight)*.6)scatterButterflies();
    if(!collapse && !glass && trail.length<28 && spd>2) trail.push({x:nx,y:ny,age:0,maxAge:.55});
    if(typeof BloomAudio!=='undefined' && spd>12) BloomAudio.stroke(e.x/innerWidth,e.y/innerHeight,spd);
    dirty=true;
    return;
  }
  const prev=fingers.get(e.pointerId);
  const before=fingers.size===2?gap():0;
  fingers.set(e.pointerId,e);
  if(before){holdState.down=false;holdState.active=false;magnify(gap()/before);return}
  const dx=e.x-prev.x,dy=e.y-prev.y;
  travel+=Math.hypot(dx,dy);
  if(mirror){maze.pen(e.x,e.y,false);return}
  if(travel>8 && !holdState.active){holdState.down=false}
  if(collapse && travel>5){moveLens(dx*2/innerWidth,-dy*2/innerHeight);return}
  if(butterfly && t>=4 && t<=12){dirty=true;return}
  if(travel>5 && !holdState.active)rotate(-dx*.008,dy*.008);
};
canvas.onpointerleave=()=>{pointer.active=false;holdState.down=false;holdState.active=false;dirty=true};
canvas.onpointerup=e=>{
  if(!fingers.has(e.pointerId))return;
  fingers.delete(e.pointerId);
  const wasHolding=holdState.active, charge=holdState.charge;
  holdState.down=false; holdState.active=false; holdState.charge=0;
  const u=e.x/innerWidth, v=e.y/innerHeight;
  const nx=u*2-1, ny=1-v*2;
  if(mirror){
    const restore=travel<=5 && document.body.classList.contains('clean');
    maze.finish(restore,!restore);
    if(restore)hide();
    return;
  }
  if(wasHolding && music.active && (glass || collapse || butterfly)){
    if(glass)clockwork.fracture(u,v,false);
    music.accent();
    return;
  }
  if(wasHolding){
    if(butterfly){
      t=12;play(true);
      if(typeof BloomAudio!=='undefined')BloomAudio.pulse('butterfly',u,v);
    }else if(glass){
      clockwork.eruptNow(u,v,1.25+charge*1.1);
      play(true);
      if(typeof BloomAudio!=='undefined') BloomAudio.pulse('release',u,v);
    }else if(collapse){
      t=13.5; play(true); triggerShake(1);
      if(typeof BloomAudio!=='undefined') BloomAudio.pulse('boom');
    }else if(rift){
      spawnBurst(nx,ny,'rift');
      ripples.push({x:nx,y:ny,age:0,maxAge:1.9,petals:0,color:[.85,1,1]});
      if(typeof BloomAudio!=='undefined') BloomAudio.pulse('release',u,v);
    }else{
      spawnBurst(nx,ny,'flower');
      spawnBurst(nx,ny,'flower');
      triggerShake(.45+charge*.35);
      if(typeof BloomAudio!=='undefined') BloomAudio.pulse('release',u,v);
    }
    dirty=true;
    return;
  }
  if(travel>5)return;
  if(document.body.classList.contains('clean')){hide();return}
  if(butterfly){
    if(t<4 || t>12)scatterButterflies();
    spawnBurst(nx,ny,'flower');
    return;
  }
  if(glass){
    if(clockwork.isFrozen && clockwork.isFrozen())return;
    if(t>=clockwork.SHATTER_T && t<18){
      clockwork.shockwave(u,v,1.0);
      if(typeof BloomAudio!=='undefined') BloomAudio.pulse('shatter',u,v);
      dirty=true;
    }else{
      shatter(u,v);
    }
    return;
  }
  if(collapse){
    const now=performance.now();
    if(now-lastTapTime<340){
      if(music.active){music.accent();lastTapTime=0;return}
      t=13.5; play(true); triggerShake(.9);
      if(typeof BloomAudio!=='undefined') BloomAudio.pulse('boom');
      lastTapTime=0;
      return;
    }
    lastTapTime=now;
    spawnBurst(nx,ny,'collapse');
    if(typeof BloomAudio!=='undefined') BloomAudio.pulse('collapse',u,v);
    return;
  }
  if(rift){
    spawnBurst(nx,ny,'rift');
    if(typeof BloomAudio!=='undefined') BloomAudio.pulse('rift',u,v);
    return;
  }
  spawnBurst(nx,ny,'flower');
  if(typeof BloomAudio!=='undefined') BloomAudio.pulse('flower',u,v);
};
canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  if(mirror)maze.finish(true);
  fingers.delete(e.pointerId);
  holdState.down=false; holdState.active=false; holdState.charge=0;
  dirty=true;
};
addEventListener('blur',()=>{if(mirror)maze.finish();holdState.down=false;holdState.active=false;holdState.charge=0;fingers.clear()});
document.onkeydown=e=>{
  if($('#recital').open || $('#arranger').open)return;
  if(mirror && (e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='z'){
    e.preventDefault();maze.undo();return;
  }
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.key==='Escape')document.body.classList.remove('clean');
  if(e.key.toLowerCase()==='h' && !music.recording)hide();
  if(e.key.toLowerCase()==='m')toggleSound();
  if(e.key.toLowerCase()==='c')$('#palette').click();
  if(e.target.matches('button,input,a,select'))return;
  switch(e.key){
    case ' ':e.preventDefault();play(!playing);break;
    case 'ArrowLeft':rotate(.1,0);break;
    case 'ArrowRight':rotate(-.1,0);break;
    case 'ArrowUp':rotate(0,.1);break;
    case 'ArrowDown':rotate(0,-.1);break;
    case '+':case '=':magnify(1.2);break;
    case '-':magnify(1/1.2);break;
  }
};
requestAnimationFrame(loop);
