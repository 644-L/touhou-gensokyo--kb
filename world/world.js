'use strict';
const $=id=>document.getElementById(id);
function unavailable(){
  $('loading').hidden=$('hud').hidden=true;
  $('fallback').hidden=false;
  const img=$('fallback').querySelector('img');
  img.src=img.dataset.src;
}
function ambience(){
  const button=$('sound');
  let ctx,wind,filter,master,enabled=true,started=false,lastTick=-1;
  const voices=new Set();
  const playing=()=>enabled&&ctx?.state==='running'&&!document.hidden;
  function status(){
    const on=playing();
    // A suspended context can be waiting for a gesture while sound is enabled.
    button.setAttribute('aria-pressed',String(enabled));
    button.title=enabled?'关闭声音':'开启声音';
    if(on&&!started){
      started=true;
      master.gain.setTargetAtTime(1,ctx.currentTime,.16);
      tone(293.66,.052,3.6);
    }
  }
  function wake(){
    if(!ctx||!enabled||document.hidden)return;
    if(ctx.state==='running')status();
    else ctx.resume().then(status,status);
  }
  function start(name){
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio){button.hidden=true;return;}
    try{
      ctx=new Audio();
      master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
      const audio=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate);
      const data=audio.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      const source=ctx.createBufferSource();source.loop=true;source.buffer=audio;
      wind=ctx.createGain();filter=ctx.createBiquadFilter();filter.type='lowpass';
      wind.gain.value=.052;filter.frequency.value=480;
      source.connect(filter).connect(wind).connect(master);source.start();
    }catch{
      button.hidden=true;enabled=false;
      ctx?.close().catch(()=>{});ctx=null;return;
    }
    ctx.onstatechange=status;
    weather(name);status();wake();
    // A blocked resume may stay pending. Retry inside a real gesture, never
    // after manual mute. Touch activation may arrive only on release.
    function unlock(e){
      if(!enabled||ctx.state==='running'||button.contains(e.target))return;
      if(e.type==='pointerdown'&&e.pointerType!=='mouse')return;
      wake();
    }
    for(const type of ['pointerdown','pointerup','keydown','click'])
      document.addEventListener(type,unlock,true);
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)ctx.suspend().catch(()=>{});
      else wake();
    });
  }
  function toggle(){
    if(!ctx)return false;
    enabled=!enabled;
    if(enabled){
      started=false;wake();
    }else{
      const t=ctx.currentTime;
      master.gain.setTargetAtTime(0,t,.006);
      for(const voice of voices)voice.stop(t+.03);
    }
    status();
    return enabled;
  }
  function strike(freq,vol,length,t,attack,fall=1){
    const osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.frequency.setValueAtTime(freq,t);
    if(fall!==1)osc.frequency.exponentialRampToValueAtTime(freq*fall,t+length);
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(vol,t+attack);
    gain.gain.exponentialRampToValueAtTime(.00001,t+length);
    osc.connect(gain).connect(master);
    voices.add(osc);osc.onended=()=>voices.delete(osc);
    osc.start(t);osc.stop(t+length+.01);
  }
  function tone(freq,vol,length,delay=0){
    if(!playing())return;
    const t=ctx.currentTime+delay;
    for(const [mult,amp] of [[1,1],[2.006,.32],[3.09,.09]]){
      strike(freq*mult,vol*amp,length/mult,t,.026);
    }
  }
  // One impulse per moved notch, even if a fast swipe crosses several.
  function tick(hourHand,backwards){
    if(!playing())return;
    const t=ctx.currentTime;
    if(t-lastTick<.055)return;
    lastTick=t;
    const f=(hourHand?545:1020)*(backwards?.82:1);
    strike(f,.065,.055,t,.0016,.59);
    strike(f*2.72,.031,.033,t,.0009,.83);
    strike(f*1.52,.023,.049,t+.013,.0014,.74);
  }
  let held=false;
  function hush(freeze){
    held=freeze;
    if(!ctx)return;
    wind.gain.setTargetAtTime(freeze?.00001:.088,ctx.currentTime,freeze?.125:.24);
    if(freeze){
      for(const osc of voices)osc.stop(ctx.currentTime+.12);
    }else{
      tone(293.66,.068,2.8);tone(440,.032,2.25,.087);tone(880,.012,1.43,.168);
    }
  }
  function watch(i){
    if(!playing())return;
    const t=ctx.currentTime,f=i%2?1890:1550;
    strike(f,.078,.127,t,.0016,.88);strike(f*2.13,.028,.046,t+.009,.001,.75);
    if(i===2){
      strike(118,.115,1.33,t,.019,.41);strike(1046,.039,1.72,t,.005,.56);
    }
  }
  function weather(name){
    if(!ctx)return;
    const wet=name==='rain',t=ctx.currentTime;
    filter.frequency.setTargetAtTime(wet?2900:name==='red'?170:484,t,.43);
    wind.gain.setTargetAtTime(held?.00001:wet?.088:.063,t,.36);
  }
  return {start,toggle,tone,tick,weather,hush,watch};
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
  let rippleEnd=0,focus=0,drag=null,priorView=null,lastWater=-100,lastNote=-1,lastBell=-100;
  const play=app.play;
  const notes=[261.63,293.66,329.63,392,440,523.25,587.33,659.25,784,880,1046.5];
  // Hold simulation time independently of camera motion and the presentation clock.
  let sceneStop=null;
  const isNight=()=>s.hour>=19||s.hour<5;
  const isRainNight=()=>s.weather==='rain'&&isNight();
  // An encounter holds the chosen hour and camera controls; lake simulation continues.
  let iceVisit=null,iceTab=false;
  const noon=()=>s.hour>=12&&s.hour<13;
  const canSeek=()=>noon()&&!sceneStop&&!focus&&!flight&&!iceVisit;
  const icePrompt=$('icePrompt'),iceCard=$('iceCard');
  let entryLoaded=false;
  function loadRecord(){
    if(entryLoaded)return;
    entryLoaded=true;
    // Read the existing gallery lazily. The text-only encounter works even without it.
    const script=document.createElement('script');
    script.onload=()=>{
      if(typeof records==='undefined')return;
      const entry=records.find(x=>x.name==='琪露诺');
      if(!entry)return;
      if(entry.race)$('iceRace').textContent=entry.race;
      if(entry.ability)$('icePower').textContent=entry.ability.split('（')[0].trim().replace('程度的能力','');
      if(/^p\d{3}$/.test(entry.pic)){
        const art=$('iceArt');
        art.onload=()=>{art.hidden=false};
        art.onerror=()=>{art.hidden=true};
        art.src='../people/art/'+entry.pic+'.webp';
      }
    };
    script.src='../people/data.js';
    document.head.append(script);
  }
  function seekIce(){
    if(!canSeek()||$('hud').hidden)return;
    guide(false);menu(false);
    const from=[s.angle,s.pitch,s.distance,...s.target.toArray()];
    iceVisit={from,center:app.ice.center(),elapsed:0,growth:0,entry:0,
      tour,cycle,phase:'arriving',note:0};
    run(false);tour=false;pressed('tour',false);
    document.body.dataset.ice='opening';
    $('icePanel').hidden=false;icePrompt.hidden=true;
    $('iceTime').textContent=$('now').textContent;
    loadRecord();
    $('iceBack').focus({preventScroll:true});
    repaint();
  }
  function leaveIce(){
    if(!iceVisit||iceVisit.phase==='leaving')return;
    iceVisit.phase='leaving';iceVisit.elapsed=0;iceVisit.start=iceVisit.entry;
    iceVisit.initial=iceVisit.growth;iceCard.hidden=true;
    canvas.focus({preventScroll:true});sound.tone(493.88,.032,1.1);
    repaint();
  }
  $('iceBack').onclick=leaveIce;
  $('iceBack').onpointerup=e=>{
    if(e.pointerType==='touch'&&e.currentTarget.contains(document.elementFromPoint(e.clientX,e.clientY)))leaveIce();
  };
  function iceFrame(dt){
    const ice=iceVisit;
    if(!ice)return;
    ice.elapsed+=dt;
    const leaving=ice.phase==='leaving';
    const t=reduced.matches?2:ice.elapsed;
    const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
    if(!leaving){
      ice.entry=smooth(t/1.17);
      ice.growth=smooth((t-.14)/1.33);
      const bells=[659.26,987.77,1318.51,1479.98,1975.53,2637.02];
      while(ice.note<bells.length&&t>=ice.note*.177){
        if(!reduced.matches||ice.note===0)sound.tone(bells[ice.note],.053-ice.note*.005,1.62);
        ice.note++;
      }
      if(t>=1.39&&ice.phase==='arriving'){
        ice.phase='reading';document.body.dataset.ice='reading';
        iceCard.hidden=false;iceCard.scrollTop=0;
      }
    }else{
      ice.entry=ice.start*(1-smooth(t/.79));
      ice.growth=ice.initial*(1-smooth(t/.56));
    }
    const [x,z]=ice.center,portrait=innerWidth<innerHeight;
    const offset=clamp((innerWidth/innerHeight-1.3)*.55,0,1);
    const to=portrait?[.03,1,10.4,x,.11,z+2.3]:[.06,.82,13.7,x+2.04+.55*offset,.21,z];
    to[0]=ice.from[0]+Math.atan2(Math.sin(to[0]-ice.from[0]),Math.cos(to[0]-ice.from[0]));
    const pose=ice.from.map((v,i)=>v+(to[i]-v)*ice.entry);
    [s.angle,s.pitch,s.distance]=pose;s.target.fromArray(pose,3);
    if(leaving&&t>=.79){
      iceVisit=null;delete document.body.dataset.ice;
      $('hideUI').setAttribute('aria-label','隐藏界面');
      $('icePanel').hidden=true;
      tour=ice.tour;pressed('tour',tour);run(ice.cycle);
      play.drop(x,z,2.1);rippleEnd=s.rippleTime+(reduced.matches?.65:3.6);
    }
  }
  function iceGuide(){
    const ready=noon();
    $('iceNoon').classList.toggle('done',ready);
    $('iceNoon').setAttribute('aria-current',ready?'false':'step');
    $('iceFind').setAttribute('aria-current',ready?'step':'false');
    $('followClue').textContent=ready?'带我去找浮冰':'带我到正午的湖边';
  }
  function chooseTrail(ice){
    iceTab=ice;
    $('iceSteps').hidden=!ice;$('rainSteps').hidden=ice;
    $('iceTab').setAttribute('aria-pressed',String(ice));
    $('rainTab').setAttribute('aria-pressed',String(!ice));
    $('clueTitle').textContent=ice?'逆流的浮冰':'雨夜的钟楼';
    guideStatus=-1;updateClues();
  }
  $('rainTab').onclick=()=>chooseTrail(false);
  $('iceTab').onclick=()=>chooseTrail(true);
  function noonView(){
    if(!noon())setHour(12);else run(false);
    go('home');
    tell('找找水面上逆着落叶漂的那块冰',6000);
  }
  const trail=$('trail'),clues=$('clues'),steps=$('rainSteps').querySelectorAll('li');
  let guideStatus=-1;
  function updateClues(){
    const wet=s.weather==='rain',night=isNight(),near=!!focus&&!flight;
    const status=Number(wet)+2*Number(night)+4*Number(near)+8*Number(noon());
    if(status===guideStatus)return;
    guideStatus=status;
    trail.classList.toggle('near',wet&&night||noon());
    if(iceTab){iceGuide();return;}
    const done=[wet,night,near,false];
    const current=done.indexOf(false);
    steps.forEach((li,i)=>{
      li.classList.toggle('done',done[i]);
      if(i===current)li.setAttribute('aria-current','step');
      else li.removeAttribute('aria-current');
    });
    $('followClue').textContent=current===3?'收起提示，去拨针':current===2?'带我走近表盘':'带我到雨夜钟楼';
  }
  function guide(open){
    clues.hidden=!open;
    trail.setAttribute('aria-expanded',String(open));
    if(open){
      menu(false);updateClues();
      $('dismissClues').focus({preventScroll:true});
    }
  }
  function dismissClues(){
    guide(false);trail.focus({preventScroll:true});
  }
  trail.onclick=()=>guide(clues.hidden);
  $('dismissClues').onclick=dismissClues;
  $('followClue').onclick=()=>{
    guide(false);
    if(iceTab){noonView();canvas.focus({preventScroll:true});return;}
    if(!isNight())setHour(22);else run(false);
    if(s.weather!=='rain')weather('rain');
    if(!focus)go('dial',Math.cos(s.angle)>=0?1:-1);
    canvas.focus({preventScroll:true});
    tell('沿表盘外圈拖动，看到时间变化后松手',6000);
  };
  function markStop(phase){
    document.body.dataset.watch=phase;
    const frozen=phase==='held';
    $('witness').hidden=!frozen;
    $('release').textContent=frozen?'让时间流动':phase==='return'?'雨声渐近':'跳过演出';
    $('windUp').disabled=phase==='return';
  }
  function discover(){
    if(sceneStop||!focus||!isRainNight())return;
    const side=focus;
    const dest=side===1?[.135,.246,34,0,2.34,-.42]:[Math.PI+.135,.25,35,0,2.34,-.89];
    const start=[s.angle,s.pitch,s.distance,...s.target.toArray()];
    dest[0]=start[0]+Math.atan2(Math.sin(dest[0]-start[0]),Math.cos(dest[0]-start[0]));
    sceneStop={phase:'opening',elapsed:0,start,dest,side,amount:0,strength:0,wave:0,tilt:0,beats:0,
      restore:priorView.slice(),hidden:$('hud').hidden};
    guide(false);resetView();menu(false);run(false);
    $('hud').hidden=false;
    $('interlude').hidden=false;
    $('reading').textContent=$('now').textContent;
    markStop('opening');
    canvas.focus({preventScroll:true});
    sound.hush(true);
    repaint();
  }
  function release(){
    const e=sceneStop;
    if(!e||e.phase==='return')return;
    e.phase='return';e.elapsed=0;e.from=e.amount;
    e.start=[s.angle,s.pitch,s.distance,...s.target.toArray()];
    e.dest=e.restore;
    e.dest[0]=s.angle+Math.atan2(Math.sin(e.dest[0]-s.angle),Math.cos(e.dest[0]-s.angle));
    pointers.clear();down=null;drag=null;
    $('hud').hidden=false;
    markStop('return');sound.hush(false);
    canvas.focus({preventScroll:true});repaint();
  }
  // A system-generated click can be suppressed right after a touch drag.
  // release() is idempotent so the native keyboard/click path can stay active.
  $('windUp').onpointerup=e=>{
    if(e.pointerType==='touch'&&e.currentTarget.contains(document.elementFromPoint(e.clientX,e.clientY)))release();
  };
  $('windUp').onclick=release;
  function stopFrame(dt){
    const e=sceneStop;
    if(!e)return 1;
    if(e.phase==='held')return 0;
    e.elapsed+=dt;
    const opening=e.phase==='opening',duration=opening?2.46:1.12;
    const v=reduced.matches?duration:Math.min(e.elapsed,duration);
    const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
    const u=opening?ease((v-.14)/1.47):ease(v/duration);
    const values=e.start.map((a,i)=>a+(e.dest[i]-a)*u);
    [s.angle,s.pitch,s.distance]=values;s.target.fromArray(values,3);
    if(opening){
      while(e.beats<3&&v>=[0,.42,.84][e.beats]){
        if(!reduced.matches)sound.watch(e.beats);
        e.beats++;
      }
      e.amount=ease((v-.8)/.82);
      e.wave=clamp((v-.79)/.88,0,1)*Math.max(1.21,innerWidth/innerHeight*.91);
      e.strength=ease((v-.79)/.09)*(1-ease((v-1.42)/.27));
      if(v>=duration){
        e.phase='held';e.strength=0;markStop('held');
        $('windUp').disabled=false;
      }
      return 1-ease((v-.29)/.55);
    }
    e.amount=e.from*(1-ease(v/.8));
    e.wave=v*1.79;
    e.strength=e.from*(1-ease(v/.68));
    if(v>=duration){
      $('hud').hidden=e.hidden;
      $('interlude').hidden=true;$('windUp').disabled=false;
      delete document.body.dataset.watch;
      sceneStop=null;play.drop(-.4,2.68,2.68);
      rippleEnd=s.rippleTime+(reduced.matches?.65:3.6);
      tell('怀表又走了一秒。');
      return 1;
    }
    return ease(v/.7);
  }
  function splash(x,y,strong=false){
    if(sceneStop||iceVisit)return false;
    if(!strong&&s.rippleTime-lastWater<.046)return;
    const hit=play.waterAt(x,y);
    if(!hit)return false;
    lastWater=s.rippleTime;
    play.drop(hit.x,hit.z,strong?2.8:1.69);
    rippleEnd=s.rippleTime+(reduced.matches?.65:3.6);
    const note=clamp(Math.floor(x/innerWidth*notes.length),0,notes.length-1);
    if(strong||lastNote!==note)sound.tone(notes[note],.045,1.42);
    lastNote=note;repaint();return true;
  }
  function magic(kind){
    play.burst(kind);
    const lunar=kind==='moon';
    tell(lunar?'星河落湖':'十六瓣光 · 落入湖心');
    for(const [i,n] of (lunar?[0,3,5,7,8,10]:[2,4,6,8,10]).entries())sound.tone(notes[n],.055,2.5,i*.135);
    rippleEnd=s.rippleTime+(reduced.matches?.65:lunar?14:5);
    repaint();
  }
  function changed(old){
    if((old>22&&s.hour<2)||(old<2&&s.hour>22)||(s.hour===0&&old!==0))magic('moon');
    if(Math.floor(old)!==Math.floor(s.hour)&&s.rippleTime-lastBell>.38){
      lastBell=s.rippleTime;
      sound.tone(196,.077,3.27);play.burst('dial');
      play.drop(0,2.71,2.46);rippleEnd=Math.max(rippleEnd,s.rippleTime+(reduced.matches?.65:3.6));
    }
  }
  let dirty=true,last=0,raf=0,hintTimer;
  function repaint(){
    dirty=true;
    if(!raf&&!document.hidden)raf=requestAnimationFrame(frame);
  }
  function tell(text,duration=2100){
    clearTimeout(hintTimer);
    $('hint').textContent=text;
    $('hint').style.animation='none';$('hint').style.opacity='1';
    hintTimer=setTimeout(()=>$('hint').style.opacity='0',duration);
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
  function setHour(hour){const old=s.hour;run(false);s.hour=hour;changed(old);showHour();repaint();}
  function resetView(){
    tour=false;flight=null;focus=0;drag=null;
    for(const id of ['tour','castle','pier'])pressed(id,false);
  }
  function go(id,side=1){
    resetView();
    const dial=id==='dial';
    if(!dial)tell({castle:'点表盘拨针 · 点彩窗放光',pier:'划过湖面弹奏',home:'拖动旋转 · 点月亮唤来星河',back:'已回到原来的视角'}[id]);
    if(dial){
      priorView=[s.angle,s.pitch,s.distance,s.target.x,s.target.y,s.target.z];
      focus=side;
      tell('拖内圈拨小时 · 外圈拨分钟 · 点空白返回');
    }
    const dist=Math.max(1.54,3.23*Math.min(1,innerWidth/innerHeight*.89));
    const [a,p,d,x,y,z]=dial?[side===1?0:Math.PI,.035,dist,0,4.668,side===1?-2.611:-4.716]:id==='back'?priorView:preset[id];
    const delta=Math.atan2(Math.sin(a-s.angle),Math.cos(a-s.angle));
    flight={t:0,a:s.angle,p:s.pitch,d:s.distance,origin:s.target.clone(),delta,pitch:p,dist:d,to:new THREE.Vector3(x,y,z)};
    if(id!=='home'&&id!=='back')pressed(dial?'castle':id,true);
    repaint();
  }
  function zoom(factor){
    if(focus){go('back');return;}
    resetView();
    s.distance=clamp(s.distance*factor,12,63);
    repaint();
  }
  function rotate(dx,dy){
    if(focus){go('back');return;}
    resetView();
    s.angle-=dx;s.pitch=clamp(s.pitch+dy,.105,1.46);
    repaint();
  }
  function toggleUI(){
    guide(false);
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
    if(isRainNight())tell('雨声里，似乎还藏着另一种声音……');
  }
  function menu(value){if(value)guide(false);$('choices').hidden=!value;$('sky').setAttribute('aria-expanded',value);}
  $('sky').onclick=()=>menu($('choices').hidden);
  document.querySelectorAll('[data-sky]').forEach(btn=>btn.onclick=()=>{weather(btn.dataset.sky);$('sky').focus();});
  document.querySelectorAll('[data-hour]').forEach(btn=>btn.onclick=()=>setHour(+btn.dataset.hour));
  $('hour').oninput=()=>{
    const m=Number($('hour').value);
    if(m!==Math.floor(s.hour*60+1e-6))sound.tick(false,m<s.hour*60);
    setHour(m/60);
  };
  $('cycle').onclick=()=>run(!cycle);
  $('tour').onclick=()=>{const next=!tour;if(focus){go('home');}else resetView();tour=next;pressed('tour',tour);repaint();};
  for(const id in preset)$(id).onclick=()=>go(id);
  function toggleCard(){
    if(iceVisit?.phase==='reading'){
      iceCard.hidden=!iceCard.hidden;
      $('hideUI').setAttribute('aria-label',iceCard.hidden?'显示人物卡':'隐藏人物卡');
    }
  }
  $('hideUI').onclick=()=>iceVisit?toggleCard():toggleUI();
  $('screen').hidden=!document.fullscreenEnabled;
  $('screen').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
    catch{tell('当前窗口无法全屏');}
  };
  $('low').onclick=()=>{
    s.low=!s.low;pressed('low',s.low);app.resize();repaint();
    tell(s.low?'省电画质 · 降低分辨率与帧率':'精细画质');
  };
  $('sound').onclick=()=>tell(sound.toggle()?'划水弹音 · 拨针轻响':'已静音');
  function span(){
    const [a,b]=pointers.values();
    return Math.hypot(b.x-a.x,b.y-a.y);
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0||iceVisit||sceneStop&&sceneStop.phase!=='held')return;
    if(!clues.hidden){guide(false);canvas.focus({preventScroll:true});return;}
    if(!$('choices').hidden){menu(false);return;}
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(!$('hud').hidden)$('hint').style.opacity='0';
    down=pointers.size===1?{x:e.clientX,y:e.clientY}:null;
    if(pointers.size===2){drag=null;pinch=span();return;}
    if(!down)return;
    if(canSeek()&&app.ice.hit(e.clientX,e.clientY,play)){down.ice=true;return;}
    if(focus&&!flight){
      const dial=play.dial(e.clientX,e.clientY,focus);
      if(dial&&dial.radius<.61){
        run(false);drag={...dial,rate:dial.radius<.325?12:1,minutes:s.hour*60};
        tell(drag.rate===12?'时针 · 一圈十二小时':'分针 · 一圈一小时');
        down=null;return;
      }
    }
    if(!sceneStop&&!focus&&e.pointerType!=='mouse'&&play.waterAt(e.clientX,e.clientY))drag={water:true};
  };
  canvas.onpointermove=e=>{
    if(iceVisit)return;
    const prev=pointers.get(e.pointerId);
    if(!prev){
      const overIce=canSeek()&&app.ice.hit(e.clientX,e.clientY,play);
      canvas.style.cursor=overIce?'pointer':'';
      if(overIce)return;
      if(e.pointerType==='mouse'&&!pointers.size&&!flight&&!focus&&!tour&&!reduced.matches)
        splash(e.clientX,e.clientY);
      return;
    }
    const x=e.clientX,y=e.clientY;
    pointers.set(e.pointerId,{x,y});
    if(pointers.size===2){
      const d=span();
      if(d>3&&pinch>3)zoom(pinch/d);
      pinch=d;
    }else if(pointers.size===1){
      if(drag&&!drag.water){
        const h=play.dial(x,y,focus);
        if(!h||h.radius<.052){drag.angle=null;return;}
        if(drag.angle!==null){
          const diff=h.angle-drag.angle;
          const before=Math.round(drag.minutes);
          drag.minutes+=Math.atan2(Math.sin(diff),Math.cos(diff))*drag.rate*30/Math.PI;
          const after=Math.round(drag.minutes);
          if(after!==before){
            drag.moved=true;
            sound.tick(drag.rate===12,after<before);
            setHour(((after%1440+1440)%1440)/60);
          }
        }
        drag.angle=h.angle;return;
      }
      if(down&&Math.hypot(x-down.x,y-down.y)<5)return;
      if(drag?.water){down=null;splash(x,y);return;}
      if(focus){down=null;return;}
      down=null;
      const scale=3.75/Math.min(innerWidth,innerHeight);
      rotate((x-prev.x)*scale,(y-prev.y)*scale*.72);
    }
  };
  canvas.onlostpointercapture=canvas.onpointercancel=e=>{
    pointers.delete(e.pointerId);down=null;drag=null;
  };
  canvas.onpointerup=e=>{
    if(!pointers.delete(e.pointerId))return;
    const trigger=drag?.moved&&isRainNight()&&focus;
    drag=null;
    if(trigger){down=null;discover();return;}
    if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<5){
      if($('hud').hidden)toggleUI();
      else if(sceneStop){
        const note=notes[clamp(Math.floor(e.clientX/innerWidth*notes.length),0,notes.length-1)];
        sound.tone(note*2,.039,1.69);sound.tone(note*3,.014,.91,.043);
        if(!reduced.matches){
          const gleam=document.createElement('i');
          gleam.className='dew';gleam.style.left=e.clientX+'px';gleam.style.top=e.clientY+'px';
          document.body.append(gleam);setTimeout(()=>gleam.remove(),860);
        }
      }else if(down.ice&&canSeek())seekIce();
      else if(focus)go('back');
      else{
        const h=play.pick(e.clientX,e.clientY);
        if(h?.kind==='dial')go('dial',h.side);
        else if(h)magic(h.kind);
        else if(!splash(e.clientX,e.clientY,true))toggleUI();
      }
    }
    down=null;
  };
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    if(iceVisit||sceneStop&&sceneStop.phase!=='held')return;
    zoom(Math.exp(clamp(e.deltaY*(e.deltaMode?15:1)*.0012,-.4,.4)));
  },{passive:false});
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(iceVisit){
      if(e.key.toLowerCase()==='h'){toggleCard();return;}
      if(e.key==='Escape'){e.preventDefault();leaveIce()}
      return;
    }
    if(!clues.hidden&&e.key==='Escape'){e.preventDefault();dismissClues();return;}
    if(sceneStop){
      if(e.key.toLowerCase()==='h'){toggleUI();return;}
      if(e.key==='Escape'||(e.code==='Space'&&!e.target.closest('button,a'))){
        e.preventDefault();release();return;
      }
      if(sceneStop.phase!=='held'||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-'].includes(e.key))return;
    }
    if(e.key==='Escape'){
      if($('hud').hidden)toggleUI();else if(focus)go('back');else menu(false);return;
    }
    if(e.key.toLowerCase()==='i'&&canSeek()){seekIce();return;}
    if(e.key.toLowerCase()==='c'){go(focus?'back':'dial',Math.cos(s.angle)>=0?1:-1);return;}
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
    const elapsed=dt*stopFrame(dt);
    if(!reduced.matches)s.time+=elapsed;
    s.rippleTime+=elapsed;
    if(!sceneStop&&reduced.matches&&rippleEnd&&s.rippleTime>=rippleEnd){s.rippleTime+=17;rippleEnd=0;}
    if(cycle){
      const prev=s.hour;
      s.hour=(s.hour+dt*.2)%24;showHour();
      changed(prev);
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
    s.red=reduced.matches?redTarget:clamp(s.red+(redTarget?elapsed/5:-elapsed/1.55),0,1);
    iceFrame(dt);updateClues();
    app.draw(sceneStop,canSeek(),iceVisit);
    app.ice.marker(icePrompt,canSeek()&&!$('hud').hidden,play);
    if(sceneStop?sceneStop.phase!=='held':!reduced.matches||cycle||tour||flight||s.rippleTime<rippleEnd||iceVisit&&iceVisit.phase!=='reading')raf=requestAnimationFrame(frame);
    else last=0;
  }
  s.red=0;s.rippleTime=0;
  $('loading').hidden=true;$('hud').hidden=false;
  const query=new URLSearchParams(location.search);
  if(query.has('hour')&&+query.get('hour')>=0&&+query.get('hour')<24)s.hour=+query.get('hour');
  if(query.has('sky'))weather(query.get('sky'));
  if(query.get('visit')==='watch'){
    s.hour=22;weather('rain');go('dial');
  }
  if(query.get('visit')==='ice'){
    s.hour=12;chooseTrail(true);
    tell('轻点逆流的浮冰 · 拖动可旋转湖岛',6000);
  }
  sound.start(s.weather);
  showHour();repaint();
}
$('lake').addEventListener('webglcontextlost',e=>{e.preventDefault();unavailable();});
$('lake').addEventListener('webglcontextrestored',()=>location.reload());
try{visit(makeLake($('lake'),THREE));}catch(error){console.error(error);unavailable();}
