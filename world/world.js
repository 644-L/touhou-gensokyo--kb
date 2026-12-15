'use strict';
const $=id=>document.getElementById(id);
function unavailable(){
  $('loading').hidden=$('hud').hidden=true;
  $('fallback').hidden=false;
  const img=$('fallback').querySelector('img');
  img.src=img.dataset.src;
}
function ambience(){
  let ctx, wind, filter, master, enabled=false;
  function tone(freq,vol,length){
    if(!enabled)return;
    const t=ctx.currentTime;
    for(const [mult,amp] of [[1,1],[2.006,.32],[3.09,.09]]){
      const osc=ctx.createOscillator(),gain=ctx.createGain();
      osc.frequency.value=freq*mult;
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(vol*amp,t+.026);
      gain.gain.exponentialRampToValueAtTime(.00001,t+length/mult);
      osc.connect(gain).connect(master);osc.start();osc.stop(t+length+.02);
    }
  }
  function weather(name){
    if(!ctx)return;
    const wet=name==='rain',t=ctx.currentTime;
    filter.frequency.setTargetAtTime(wet?2900:name==='red'?170:484,t,.43);
    wind.gain.setTargetAtTime(wet?.088:.063,t,.36);
  }
  function toggle(name){
    if(!ctx){
      ctx=new AudioContext();master=ctx.createGain();master.connect(ctx.destination);
      const audio=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate);
      const data=audio.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      const source=ctx.createBufferSource();source.loop=true;source.buffer=audio;
      wind=ctx.createGain();filter=ctx.createBiquadFilter();filter.type='lowpass';
      wind.gain.value=.052;filter.frequency.value=480;
      source.connect(filter).connect(wind).connect(master);source.start();
    }
    enabled=!enabled;
    if(enabled){ctx.resume();weather(name);tone(293.66,.065,4.5);}
    else ctx.suspend();
    return enabled;
  }
  document.addEventListener('visibilitychange',()=>{
    if(enabled)document.hidden?ctx.suspend():ctx.resume();
  });
  return {toggle,tone,weather};
}

function visit(app){
  const s=app.state,canvas=$('lake'),sound=ambience(),reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const pressed=(id,value)=>$(id).setAttribute('aria-pressed',String(value));
  const clamp=THREE.MathUtils.clamp;
  const preset={
    home:[.31,.427,40,0,.61,0],
    castle:[-.41,.254,18.6,0,3.86,-2.46],
    pier:[.29,.235,14.5,0,2.17,-.5]
  };
  const pointers=new Map();
  let cycle=false,tour=false,flight=null,down=null,pinch=0,redTarget=0;
  let rippleEnd=0;
  let dirty=true,last=0,raf=0,hintTimer;
  function repaint(){
    dirty=true;
    if(!raf&&!document.hidden)raf=requestAnimationFrame(frame);
  }
  function tell(text){
    clearTimeout(hintTimer);
    $('hint').textContent=text;
    $('hint').style.animation='none';$('hint').style.opacity='1';
    hintTimer=setTimeout(()=>$('hint').style.opacity='0',2100);
  }
  function showHour(){
    const m=Math.floor(s.hour*60+1e-6)%1440;
    const str=[Math.floor(m/60),m%60].map(x=>String(x).padStart(2,'0')).join(':');
    $('now').textContent=str;$('hour').value=m;$('hour').setAttribute('aria-valuetext',str);
    document.querySelectorAll('[data-hour]').forEach(btn=>btn.setAttribute('aria-pressed',String(Math.abs(+btn.dataset.hour-s.hour)<.51)));
  }
  function run(value){
    cycle=value;pressed('cycle',cycle);
    $('cycle').querySelector('use').setAttribute('href',cycle?'#pause':'#play');
    $('cycle').setAttribute('aria-label',cycle?'暂停昼夜':'自动流转昼夜');
    repaint();
  }
  function setHour(hour){run(false);s.hour=hour;showHour();repaint();}
  function resetView(){
    tour=false;flight=null;
    for(const id of ['tour','castle','pier'])pressed(id,false);
  }
  function go(id){
    resetView();
    const [a,p,d,x,y,z]=preset[id];
    const delta=Math.atan2(Math.sin(a-s.angle),Math.cos(a-s.angle));
    flight={t:0,a:s.angle,p:s.pitch,d:s.distance,origin:s.target.clone(),delta,pitch:p,dist:d,to:new THREE.Vector3(x,y,z)};
    if(id!=='home')pressed(id,true);
    repaint();
  }
  function zoom(factor){
    resetView();
    s.distance=clamp(s.distance*factor,12,63);
    repaint();
  }
  function rotate(dx,dy){
    resetView();
    s.angle-=dx;s.pitch=clamp(s.pitch+dy,.105,1.46);
    repaint();
  }
  function toggleUI(){
    $('hud').hidden=!$('hud').hidden;
    $('choices').hidden=true;$('sky').setAttribute('aria-expanded','false');
    canvas.focus({preventScroll:true});
    if(!$('hud').hidden)tell('轻点空白处可隐藏界面');
  }
  function weather(name){
    let label;
    for(const btn of document.querySelectorAll('[data-sky]')){
      const on=btn.dataset.sky===name;
      btn.setAttribute('aria-pressed',String(on));
      if(on)label=btn.textContent;
    }
    if(!label)return;
    s.weather=name;redTarget=Number(name==='red');
    $('sky').querySelector('span').textContent=label;
    menu(false);sound.weather(name);repaint();
  }
  function menu(value){$('choices').hidden=!value;$('sky').setAttribute('aria-expanded',value);}
  $('sky').onclick=()=>menu($('choices').hidden);
  document.querySelectorAll('[data-sky]').forEach(btn=>btn.onclick=()=>{weather(btn.dataset.sky);$('sky').focus();});
  document.querySelectorAll('[data-hour]').forEach(btn=>btn.onclick=()=>setHour(+btn.dataset.hour));
  $('hour').oninput=()=>setHour(+$('hour').value/60);
  $('cycle').onclick=()=>run(!cycle);
  $('tour').onclick=()=>{const next=!tour;resetView();tour=next;pressed('tour',tour);repaint();};
  for(const id in preset)$(id).onclick=()=>go(id);
  $('hideUI').onclick=toggleUI;
  $('screen').hidden=!document.fullscreenEnabled;
  $('screen').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
    catch{tell('当前窗口无法全屏');}
  };
  $('low').onclick=()=>{
    s.low=!s.low;pressed('low',s.low);app.resize();repaint();
    tell(s.low?'省电画质 · 降低分辨率与帧率':'精细画质');
  };
  $('sound').hidden=!window.AudioContext;
  $('sound').onclick=()=>{const on=sound.toggle(s.weather);pressed('sound',on);tell(on?'风声已开启 · 整点鸣钟':'已静音');};
  function span(){
    const [a,b]=pointers.values();
    return Math.hypot(b.x-a.x,b.y-a.y);
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0)return;
    if(!$('choices').hidden){menu(false);return;}
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(!$('hud').hidden)$('hint').style.opacity='0';
    down=pointers.size===1?{x:e.clientX,y:e.clientY}:null;
    if(pointers.size===2)pinch=span();
  };
  canvas.onpointermove=e=>{
    const prev=pointers.get(e.pointerId);
    if(!prev)return;
    const x=e.clientX,y=e.clientY;
    pointers.set(e.pointerId,{x,y});
    if(pointers.size===2){
      const d=span();
      if(d>3&&pinch>3)zoom(pinch/d);
      pinch=d;
    }else if(pointers.size===1){
      if(down&&Math.hypot(x-down.x,y-down.y)<5)return;
      down=null;
      const scale=3.75/Math.min(innerWidth,innerHeight);
      rotate((x-prev.x)*scale,(y-prev.y)*scale*.72);
    }
  };
  canvas.onlostpointercapture=canvas.onpointercancel=e=>{
    pointers.delete(e.pointerId);down=null;
  };
  canvas.onpointerup=e=>{
    if(!pointers.delete(e.pointerId))return;
    if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<5){
      if($('hud').hidden)toggleUI();
      else if(app.ripple(e.clientX,e.clientY)){
        rippleEnd=s.rippleTime+(reduced.matches?.65:3);
        sound.tone(523.25,.028,1.13);repaint();
      }else toggleUI();
    }
    down=null;
  };
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    zoom(Math.exp(clamp(e.deltaY*(e.deltaMode?15:1)*.0012,-.4,.4)));
  },{passive:false});
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='Escape'){
      if($('hud').hidden)toggleUI();else menu(false);return;
    }
    if(e.key.toLowerCase()==='h'){toggleUI();return;}
    if(e.target.closest('input,button,a'))return;
    const keys={ArrowLeft:()=>rotate(.09,0),ArrowRight:()=>rotate(-.09,0),
      ArrowUp:()=>rotate(0,.06),ArrowDown:()=>rotate(0,-.06),
      '+':()=>zoom(.89),'=':()=>zoom(.89),'-':()=>zoom(1.12),' ':()=>run(!cycle),Home:()=>go('home')};
    if(Object.hasOwn(keys,e.key)){e.preventDefault();keys[e.key]();}
  });
  window.addEventListener('resize',()=>{app.resize();repaint();});
  reduced.addEventListener('change',()=>{last=0;repaint();});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){cancelAnimationFrame(raf);raf=0;}
    else{last=0;repaint();}
  });
  function frame(now){
    raf=0;
    if(document.hidden)return;
    if(!dirty&&last&&now-last<(s.low?40:16)-.6){raf=requestAnimationFrame(frame);return;}
    const dt=last?Math.min(.16,(now-last)/1000):0;
    last=now;dirty=false;
    if(!reduced.matches)s.time+=dt;
    s.rippleTime+=dt;
    if(reduced.matches&&rippleEnd&&s.rippleTime>=rippleEnd){s.rippleTime+=6;rippleEnd=0;}
    if(cycle){
      const prev=Math.floor(s.hour);
      s.hour=(s.hour+dt*.2)%24;showHour();
      if(prev!==Math.floor(s.hour))sound.tone(196,.082,4.6);
    }
    if(tour)s.angle+=dt*.092;
    if(flight){
      const f=flight;
      f.t=reduced.matches?1:Math.min(1,f.t+dt/1.45);
      const a=f.t*f.t*(3-2*f.t);
      s.angle=f.a+f.delta*a;
      s.pitch=f.p+(f.pitch-f.p)*a;
      s.distance=f.d+(f.dist-f.d)*a;
      s.target.lerpVectors(f.origin,f.to,a);
      if(f.t===1)flight=null;
    }
    s.red=reduced.matches?redTarget:clamp(s.red+(redTarget?dt/5:-dt/1.55),0,1);
    app.draw();
    if(!reduced.matches||cycle||tour||flight||s.rippleTime<rippleEnd)raf=requestAnimationFrame(frame);
    else last=0;
  }
  s.red=0;s.rippleTime=0;
  $('loading').hidden=true;$('hud').hidden=false;
  const query=new URLSearchParams(location.search);
  if(query.has('hour')&&+query.get('hour')>=0&&+query.get('hour')<24)s.hour=+query.get('hour');
  if(query.has('sky'))weather(query.get('sky'));
  showHour();repaint();
}
$('lake').addEventListener('webglcontextlost',e=>{e.preventDefault();unavailable();});
$('lake').addEventListener('webglcontextrestored',()=>location.reload());
try{visit(makeLake($('lake'),THREE));}catch(error){console.error(error);unavailable();}
