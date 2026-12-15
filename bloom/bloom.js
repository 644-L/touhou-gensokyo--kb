'use strict';
const $ = s => document.querySelector(s);
const canvas = $('#sky'), track = $('input');
const {sin, cos, PI} = Math, tau = 2 * PI;
const clamp = (x,min,max) => Math.max(min,Math.min(x,max));
const ease = x => (x=clamp(x,0,1), x*x*(3-2*x));
let seed = 131;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;

// A polar flower. Store each bead's final position, opening delay and drift.
const beads = [];
function add(angle,r,height,u,size,color) {
  beads.push({angle,r,height,u,size,color,jitter:random(),drift:random()-.5});
}
const scarlet=[1,.075,.097], coral=[1,.23,.15], gold=[1,.69,.31], rose=[1,.093,.25];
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
        add(angle,r,y,u,edge?3+random()*2:1.6+random()*2,edge?coral:layer?rose:scarlet);
      }
    }
    // Long filaments curve out past the petals and turn upwards.
    for(let k=0;k<3;k++){
      for(let i=1;i<=84;i++){
        const u=i/84, tip=i>=82;
        add(a+.13*k+.6*u+.24*u*u,(1.14-.11*k-.07*layer)*sin(1.68*u),
          (.51+.18*k+.23*layer)*u**3-.17*sin(PI*u),u,tip?6:2.5,tip?gold:coral);
      }
    }
  }
}
// Detached spirals of light.
for(let arm=0;arm<12;arm++){
  for(let j=0;j<60;j++){
    const u=j/60;
    add(arm*tau/12+1.6*u,.65+.82*u,.22*sin(6*u+arm)-.24*u,u,2+random()*4,j%4?scarlet:gold);
  }
}
const stars=Array.from({length:960},()=>[random(),random(),random(),random()]);
const buffer=new Float32Array(68000*6);
let cursor=0, lineCursor=0;
const lines=new Float32Array(850*6*2*6);
function streak(x,y,c,strength){
  lines[lineCursor++]=x;
  lines[lineCursor++]=y;
  lines[lineCursor++]=1;
  for(let k=0;k<3;k++)lines[lineCursor++]=c[k]*strength;
}
function point(x,y,size,c,intensity){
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

let glass=false, clockwork;
let rift=false, collapse=false, horizon, lensX=0, lensY=.05;
function moveLens(dx,dy){
  lensX=clamp(lensX+dx,-.84,.84);
  lensY=clamp(lensY+dy,-.8,.8);
  dirty=true;
}
function frame(){
  cursor=lineCursor=0;
  if(glass)clockwork.frame();
  else particles();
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
  if(collapse)horizon(w,h,unit,dot);
  else if(rift)riftFrame(w,h,unit,dot);
  else flower(w,h,unit,dot,cy,sy);
  draw();
}
function flower(w,h,unit,dot,cy,sy){
  const scatter=ease((t-17)/6.8);
  const fade=1-ease((t-20)/3.7);
  for(const b of beads){
    const grow=ease((t-.2-b.u*2-b.jitter*.45)/4.5);
    if(!grow || !fade) continue;
    const drift=scatter*(1.5+b.jitter*2);
    const angle=b.angle+yaw+(1-grow)*2.4+drift*b.drift+.09*sin(t*.9+b.u*5);
    const r=b.r*grow*(1+.048*sin(t*1.4-b.u*4))+drift;
    const y=grow*b.height+(1-grow)*b.u*grow+drift*b.drift*2;
    const x=r*cos(angle), z=r*sin(angle);
    const depth=z*cy+y*sy;
    const distance=4.5/zoom-depth;
    if(distance<.1) continue;
    const scale=4.5/distance;
    const bright=(.7+.35*sin(b.jitter*27+t*2)+.22*b.u)*grow*fade;
    point(2*x*unit*scale/w,.05+2*(y*cy-z*sy)*unit*scale/h,
      b.size*dot*Math.min(scale,5),b.color,bright);
  }
  point(0,.05,21*dot,gold,1.35);
}
let last=0;
function loop(now){
  const dt=Math.min(.06,(now-last)/1000);
  last=now;
  if(playing){
    t=(t+dt*speed)%24;
    if(touring) yaw+=dt*speed*.143;
    dirty=true;
  }
  if(target!==zoom){
    zoom+= (target-zoom)*(reduced?1:1-Math.exp(-dt*6));
    if(Math.abs(target-zoom)<.001) zoom=target;
    dirty=true;
  }
  if(dirty){frame();dirty=false}
  requestAnimationFrame(loop);
}

function play(on){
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
function magnify(factor){target=clamp(target*factor,glass?1:.48,glass?3:10)}
function hide(){
  document.body.classList.toggle('clean');
  canvas.focus();
}
function scene(){
  // Old shared links used only the fragment. A scene query also survives
  // clients that strip fragments and gives each act its own cache key.
  const act=location.hash.slice(1) || new URLSearchParams(location.search).get('scene');
  glass=act==='glass';
  $('#glass').hidden=!glass;
  document.body.classList.toggle('glass',glass);
  if(glass && !clockwork)clockwork=makeGlass();
  rift=act==='rift';
  collapse=act==='collapse';
  if(collapse && !horizon)horizon=makeHorizon();
  $('#acts').value=glass?'glass':collapse?'collapse':rift?'rift':'flower';
  document.body.classList.toggle('collapse',collapse);
  $('p').textContent=glass?'轻点任意位置击碎星钟　·　拖动偏转碎片　·　H 隐藏界面':collapse?'拖动黑洞弯折星河　·　滚轮或双指缩放　·　轻点空白隐藏界面':'拖动旋转　·　滚轮或双指缩放　·　轻点空白隐藏界面';
  lensX=0; lensY=.05;
  document.body.classList.toggle('rift',rift);
  const title=$('#acts').selectedOptions[0].textContent.split(' · ')[1];
  document.title=title+' · 弹幕万华镜 | 幻想乡万象录';
  $('h1').textContent=title;
  $('aside').textContent=glass?'第 四 幕':collapse?'第 三 幕':rift?'第 二 幕':'第 一 幕';
  $('small').textContent=glass?'轻触破时':collapse?'拖动黑洞':rift?'星河逆旅':'曼珠沙华';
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
  $('#dive').lastChild.textContent=glass?'击碎':collapse?'引爆':rift?'推近':'花心';
  $('#replay').textContent=glass?'重演':collapse?'重启':rift?'重渡':'重绽';
  canvas.ariaLabel=title+(glass?'，点击击碎，方向键偏转碎片':collapse?'，拖动或用方向键移动黑洞':'，方向键旋转')+'，加减键缩放，空格暂停或播放';
  track.ariaLabel=glass?'破碎进度':collapse?'坍缩进度':rift?'穿越进度':'花期进度';
  const steps=glass?['星钟','碎裂','错时','复原']:collapse?['引力','吸积','爆发','重生']:rift?['入隙','星流','彼岸','归环']:['初生','绽放','盛极','归尘'];
  document.querySelectorAll('.track span').forEach((s,i)=>s.textContent=steps[i]);
  t=glass?2:collapse?3:rift?5:8;
  yaw=0; pitch=.91; zoom=target=1; dirty=true;
  play(!reduced);
  tour(!reduced);
}
$('#acts').onchange=e=>{
  const url='?scene='+e.target.value;
  if(location.protocol==='file:'){ location.href=url; return }
  history.pushState(null,'',url);
  scene();
  canvas.focus();
};
$('#prev').onclick=$('#next').onclick=e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||location.protocol==='file:')return;
  e.preventDefault();
  history.pushState(null,'',e.currentTarget.href);
  scene();
};
addEventListener('popstate',scene);
scene();
$('#hide').onclick=hide;
$('#play').onclick=()=>play(!playing);
$('#tour').onclick=()=>{tour(!touring);if(touring)play(true)};
$('#reset').onclick=()=>{if(glass){clockwork.fracture(.5,.475);t=0}lensX=0;lensY=.05;yaw=0;pitch=.91;target=1;dirty=true};
function shatter(x,y){
  clockwork.fracture(x,y);
  t=3;
  play(true);
}
$('#dive').onclick=()=>{if(glass){shatter(.5,.475);return}if(collapse){t=13.5;play(true);return}target=target>2?1:(rift?2.6:7)};
$('#replay').onclick=()=>{t=0;play(true)};
$('#speed').onclick=e=>{
  speed=({1:.5,.5:.25,.25:2,2:1})[speed];
  e.currentTarget.textContent=speed+'×';
};
track.oninput=()=>{play(false);t=Number(track.value);dirty=true};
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
const fingers=new Map();
let travel=0;
function gap(){
  const [a,b]=fingers.values();
  return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
}
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId,e);
  travel=fingers.size>1?10:0;
};
canvas.onpointermove=e=>{
  const prev=fingers.get(e.pointerId);
  if(!prev)return;
  const before=fingers.size===2?gap():0;
  fingers.set(e.pointerId,e);
  if(before){magnify(gap()/before);return}
  const dx=e.x-prev.x,dy=e.y-prev.y;
  travel+=Math.hypot(dx,dy);
  if(collapse && travel>5){moveLens(dx*2/innerWidth,-dy*2/innerHeight);return}
  if(travel>5)rotate(-dx*.008,dy*.008);
};
canvas.onpointerup=e=>{
  fingers.delete(e.pointerId);
  if(travel>5)return;
  if(glass && !document.body.classList.contains('clean'))shatter(e.x/innerWidth,e.y/innerHeight);
  else hide();
};
canvas.onlostpointercapture=e=>fingers.delete(e.pointerId);
document.onkeydown=e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.key==='Escape')document.body.classList.remove('clean');
  if(e.key.toLowerCase()==='h')hide();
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
