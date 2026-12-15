// Act 4: Fractured Chrono-Astrolabe (60fps optimized).
// Pre-rendered spiral layer, zero per-frame shadowBlur, cached clocks during freeze,
// 5s intact showcase window, 1.5s Time-Stop crack spread -> explosive shatter.
function makeGlass(){
  const screen=$('#glass'), ctx=screen.getContext('2d');
  const layer=()=>document.createElement('canvas').getContext('2d');
  const face=layer(), spiral=layer(), clocks=Array.from({length:4},layer);
  let w,h,r,cx,cy, shards=[], hitX=.5, hitY=.475;
  let flash=0, shake=0, preFreeze=0, frozenTime=0, clockCached=false, lastFrameMs=performance.now();
  const SHATTER_T=8.0, preFreezeTotal=1.5;
  const motes=[], rings=[];
  const bgStars=stars.slice(0,220);
  const themes=[
    {brass:'#ffd891',frost:'#8ef6ff',prism:'#d29bff',accent:'#ff7e79',bg:['#1d5d7a','#102446','#0e122d','#040614']},
    {brass:'#ffd0e8',frost:'#d8b4ff',prism:'#ff8ec6',accent:'#ffe29c',bg:['#572156','#28123a','#140a24','#070310']},
    {brass:'#c6f6ff',frost:'#68c4ff',prism:'#96ffec',accent:'#b9a6ff',bg:['#10496e','#0b2344','#071026','#030612']},
    {brass:'#ffe29a',frost:'#ff9d5c',prism:'#ffd86b',accent:'#ff5940',bg:['#682f16','#361412','#1b0810','#090308']}
  ];
  let themeIdx=0;
  let brass=themes[0].brass, frost=themes[0].frost, prism=themes[0].prism, accent=themes[0].accent;

  function ring(c,x,y,rad,color,width=1){
    c.beginPath(); c.arc(x,y,rad,0,tau);
    c.strokeStyle=color; c.lineWidth=width; c.stroke();
  }
  function ray(c,x,y,X,Y,color,width=1){
    c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function star(c,x,y,size,color){
    c.fillStyle=color;
    c.beginPath();
    for(let j=0;j<8;j++){
      const a=j*PI/4, d=j%2?size*.22:size;
      c.lineTo(x+cos(a)*d,y+sin(a)*d);
    }
    c.fill();
  }
  function gear(c,rad,teeth,toothH,color,width=1.2){
    c.beginPath();
    const step=tau/(teeth*2);
    for(let i=0;i<teeth*2;i++){
      const a=i*step, rr=i%2?rad+toothH:rad;
      if(i===0)c.moveTo(cos(a)*rr,sin(a)*rr);
      else c.lineTo(cos(a)*rr,sin(a)*rr);
    }
    c.closePath();
    c.strokeStyle=color; c.lineWidth=width; c.stroke();
    ring(c,0,0,rad*.76,color,width*.8);
    for(let k=0;k<6;k++){
      const a=k*tau/6;
      ray(c,cos(a)*rad*.28,sin(a)*rad*.28,cos(a)*rad*.76,sin(a)*rad*.76,color,width*.8);
    }
  }

  function engrave(){
    const c=face;
    const glow=c.createRadialGradient(cx,cy,0,cx,cy,r*1.65);
    themes[themeIdx].bg.forEach((v,i)=>glow.addColorStop(i/3,v));
    c.fillStyle=glow;c.fillRect(0,0,w,h);
    for(const [x,y,z,f] of bgStars){
      star(c,x*w,y*h,1+z**6*r*.018,f>.82?brass+'cc':frost+'94');
    }
    c.save();c.translate(cx,cy);c.scale(r/300,r/300);
    for(const d of [48,58,118,166,184,206,252,262,288,298,318,332])
      ring(c,0,0,d,d===288||d===206||d===318?brass:frost+'78',d===288?2.4:d===318?1.4:1);
    for(let off=0;off<2;off++){
      c.beginPath();
      for(let k=0;k<6;k++){
        const a=k*tau/6+off*PI/6;
        const px=cos(a)*206, py=sin(a)*206;
        if(k===0)c.moveTo(px,py); else c.lineTo(px,py);
      }
      c.closePath();
      c.strokeStyle=off?frost+'55':brass+'66';
      c.lineWidth=1.2; c.stroke();
    }
    c.font='24px Georgia, serif';c.textAlign='center';c.textBaseline='middle';
    const numerals=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
    for(let i=0;i<240;i++){
      ray(c,0,-286,0,i%20===0?-258:i%4===0?-269:-280,i%4===0?brass:frost+'88',i%20===0?1.8:1);
      if(i%20===0){
        const n=i/20;
        c.fillStyle='#fff3d4';
        c.fillText(numerals[n],0,-231);
        star(c,0,-303,11,brass);
        ring(c,0,-303,12,brass,1.2);
        star(c,0,-195,5.5,frost);
        ring(c,0,-98,83,frost+'58');
        ray(c,0,-181,157,91,brass+'66');
      }
      c.rotate(tau/240);
    }
    c.restore();

    // Pre-render 7-arm starlight spiral once (eliminates 2600+ star draws per frame)
    const S=720;
    spiral.canvas.width=S; spiral.canvas.height=S;
    spiral.clearRect(0,0,S,S);
    spiral.save(); spiral.translate(S/2,S/2);
    for(let j=0;j<7;j++){
      const a=j*tau/7;
      for(let i=0;i<68;i++){
        const u=i/68, d=66+u*278, p=a+u*2.4;
        spiral.globalAlpha=.22+.75*u;
        star(spiral,d*cos(p),d*sin(p),i%8===0?5.5:2.3,j%2?brass:frost);
      }
    }
    spiral.restore();
    clockCached=false;
  }

  function dial(c,time){
    c.fillStyle='#040614';c.fillRect(0,0,w,h);
    c.drawImage(face.canvas,cx*(1-zoom),cy*(1-zoom),w*zoom,h*zoom);
    c.save(); c.translate(cx,cy);
    const scale=r*zoom/300;
    c.scale(scale,scale);
    c.globalCompositeOperation='lighter';

    // Counter-rotating astronomical clockwork gears (zero shadowBlur!)
    c.save(); c.rotate(time*.42);
    gear(c,152,24,10,brass+'62',1.4);
    c.restore();
    c.save(); c.rotate(-time*.68);
    gear(c,98,16,8,frost+'66',1.2);
    c.restore();

    // Single fast blit of pre-rendered starlight spiral
    c.save(); c.rotate(time*tau/11);
    c.drawImage(spiral.canvas,-360,-360);
    c.restore();

    // Luminous hands with soft sweep arcs
    const hands=[
      [time*tau/18, 146, brass, 6.5],
      [time*tau/4.5, 206, frost, 5.2],
      [-time*tau/6, 266, accent, 2.6]
    ];
    for(const [angle,length,color,b] of hands){
      c.beginPath();
      const dir=color===accent?1:-1;
      c.arc(0,0,length*.86,angle-PI/2,angle-PI/2+dir*.42,dir<0);
      c.strokeStyle=color+'55'; c.lineWidth=4; c.stroke();

      c.save();c.rotate(angle);
      c.beginPath();c.moveTo(0,-length);c.lineTo(b,-length*.66);
      c.lineTo(0,48);c.lineTo(-b,-length*.66);c.closePath();
      c.fillStyle=color;c.fill();star(c,0,-length,9.5,color);c.restore();
    }
    ring(c,0,0,20,brass,3.2);star(c,0,0,26,frost);
    c.restore();
  }

  function spawnMotes(ox,oy,count,burstSpd=1){
    for(let i=0;i<count;i++){
      if(motes.length>140)motes.shift();
      const a=Math.random()*tau, spd=(160+Math.random()*480)*burstSpd;
      motes.push({
        x:ox, y:oy, vx:cos(a)*spd, vy:sin(a)*spd,
        age:0, maxAge:0.65+Math.random()*0.95,
        size:2+Math.random()*3.8,
        color:i%3===0?brass:i%2?frost:prism
      });
    }
  }

  function fracture(x,y,instant=true){
    hitX=x;hitY=y;shards=[];
    let seed=Math.floor((x*9973+y*7919)*1000)%2147483647 || 8329;
    const rand=()=> (seed=seed*16807%2147483647)/2147483647;
    const n=18, origin=[x*w,y*h];
    let inner=Array(n).fill(origin);
    function add(A,B,C){
      const X=(A[0]+B[0]+C[0])/3,Y=(A[1]+B[1]+C[1])/3;
      const dist=Math.hypot(X-origin[0],Y-origin[1]);
      if(X<-r||Y<-r||X>w+r||Y>h+r)return;
      const a=Math.atan2(Y-origin[1],X-origin[0]);
      shards.push({
        X,Y,pts:[A,B,C],a,dist,
        delay:Math.min(0.08,dist/r*.04),
        clock:Math.floor(rand()*4),
        spin:(rand()-.5)*1.8,
        flip:(rand()-.5)*1.35,
        depth:rand()-.45,
        kickX:0, kickY:0, kickSpin:0
      });
    }
    for(const radius of [.15,.36,.65,1.05,1.62,2.5,4.1,7.5]){
      const outer=inner.map((_,i)=>{
        const a=(i+.52*rand())*tau/n, d=r*radius*(.88+rand()*.24);
        return [origin[0]+cos(a)*d,origin[1]+sin(a)*d];
      });
      for(let i=0;i<n;i++){
        const j=(i+1)%n;
        add(inner[i],outer[i],outer[j]);
        if(inner[i]!==inner[j])add(inner[i],outer[j],inner[j]);
      }
      inner=outer;
    }
    if(instant){
      // 1.5s dramatic Time-Stop fracture web, then explosive full-screen shatter!
      preFreeze=preFreezeTotal;
      frozenTime=t;
      if(w&&h){dial(clocks[0],frozenTime);clockCached=true}
      flash=.5; shake=.22;
      rings.push({x:origin[0],y:origin[1],age:0,maxAge:preFreezeTotal,maxR:r*1.25});
      spawnMotes(origin[0],origin[1],18,.55);
    }
  }

  function erupt(){
    const ox=hitX*w, oy=hitY*h;
    flash=1.15; shake=1.4;
    rings.push({x:ox,y:oy,age:0,maxAge:.9,maxR:r*2.5});
    spawnMotes(ox,oy,68,1.6);
    for(const s of shards){
      const dx=s.X-ox, dy=s.Y-oy;
      const d=Math.hypot(dx,dy)+8;
      const push=r*(.2+.45*Math.random());
      s.kickX=(dx/d)*push;
      s.kickY=(dy/d)*push;
      s.kickSpin=(Math.random()-.5)*2.2;
    }
    t=SHATTER_T+.02;
    clockCached=false;
    if(typeof BloomAudio!=='undefined') BloomAudio.pulse('shatter',hitX,hitY);
  }

  function shockwave(ux,uy,power=1){
    const ox=ux*w, oy=uy*h;
    flash=Math.max(flash,0.85*power);
    shake=Math.max(shake,0.85*power);
    rings.push({x:ox,y:oy,age:0,maxAge:1.0,maxR:r*(1.8+power*.85)});
    spawnMotes(ox,oy,Math.round(34*power),1.25*power);
    for(const s of shards){
      const dx=s.X-ox, dy=s.Y-oy;
      const d=Math.hypot(dx,dy)+12;
      const falloff=Math.max(0,1-d/(r*(1.7+power*1.2)));
      if(falloff>0){
        const push=falloff*falloff*r*.55*power;
        s.kickX+=(dx/d)*push;
        s.kickY+=(dy/d)*push;
        s.kickSpin+=(Math.random()-.5)*4.0*falloff*power;
      }
    }
  }

  function frame(){
    const nowMs=performance.now();
    const realDt=Math.min(.05,(nowMs-lastFrameMs)/1000);
    lastFrameMs=nowMs;
    const ratio=Math.min(1.25,devicePixelRatio,1500/innerWidth,1200/innerHeight);
    const W=Math.round(innerWidth*ratio),H=Math.round(innerHeight*ratio);
    if(w!==W||h!==H){
      w=W;h=H;cx=w/2;cy=h*.475;r=Math.min(w*.353,h*.306);
      for(const c of [ctx,face,...clocks]){c.canvas.width=w;c.canvas.height=h}
      engrave();fracture(hitX,hitY,false);
    }

    const holding=typeof holdState!=='undefined' && holdState.active;
    const holdPower=holding?holdState.charge:0;

    // Both modes share the same crack web. The recital is sampled from the
    // song playhead, including while paused, seeking or recording.
    const freeze=rhythm?.freeze;
    if(freeze!==undefined || preFreeze>0){
      if(freeze===undefined)preFreeze-=realDt;
      const p=freeze ?? clamp(1-preFreeze/preFreezeTotal,0,1);
      if(freeze!==undefined || !clockCached){
        dial(clocks[0],freeze!==undefined?rhythm.motion:frozenTime);
        clockCached=true;
      }
      ctx.save();
      if(p>.65 && !reduced){
        // A subpixel shake exposes the canvas border when seeking backwards.
        ctx.fillStyle='#040614';ctx.fillRect(0,0,w,h);
        const vib=(p-.65)/.35*2.25;
        ctx.translate(sin(127*p)*vib,cos(173*p)*vib);
      }
      ctx.drawImage(clocks[0].canvas,0,0);
      const vg=ctx.createRadialGradient(hitX*w,hitY*h,r*.08,hitX*w,hitY*h,Math.max(w,h)*.85);
      vg.addColorStop(0,'#c6fbff33');
      vg.addColorStop(.42,'#0c274d44');
      vg.addColorStop(1,'#02041088');
      ctx.fillStyle=vg;ctx.fillRect(0,0,w,h);
      // Fast batched crack web (only 2 strokes total instead of 220!)
      ctx.save();
      ctx.globalCompositeOperation='lighter';
      const reach=p*p*r*3.8+r*.25;
      ctx.beginPath();
      for(const s of shards){
        if(s.dist>reach)continue;
        const [a,b,c]=s.pts;
        ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.closePath();
      }
      ctx.strokeStyle=frost; ctx.lineWidth=1.4+p*1.6; ctx.globalAlpha=.45+.45*p;
      ctx.stroke();
      ctx.strokeStyle='#ffffff'; ctx.lineWidth=.7; ctx.globalAlpha=.35+.55*p;
      ctx.stroke();
      ctx.globalAlpha=.9;
      star(ctx,hitX*w,hitY*h,14+p*36,'#ffffff');
      star(ctx,hitX*w,hitY*h,24+p*52,frost);
      ctx.restore();
      if(freeze===undefined)drawOverlay(realDt,false,0);
      else ring(ctx,hitX*w,hitY*h,r*1.25*p*(2-p),frost+'88',2);
      ctx.restore();
      if(freeze===undefined && preFreeze<=0){
        preFreeze=0;
        erupt();
      }
      return;
    }

    // 0..8.0s intact clock (matches "碎裂" mark!) -> 8.0s burst -> 18..23s rewind -> 24s intact
    const burstU=clamp((t-SHATTER_T)/.38,0,1);
    const burstIn=1-(1-burstU)*(1-burstU)*(1-burstU);
    const rewindOut=1-ease((t-18.0)/5.0);
    const spread=burstIn*rewindOut;
    const nowTime=rhythm
      ? rhythm.stoppedAt===undefined ? rhythm.motion : rhythm.stoppedAt*rewindOut+rhythm.motion*(1-rewindOut)
      : holding?t:t-(t-SHATTER_T)*spread;

    if(t<SHATTER_T-.05||t>=23.0){
      if(!holding || !clockCached){dial(clocks[0],nowTime);clockCached=true}
      ctx.save();
      if(shake>.01){
        ctx.translate((Math.random()-.5)*shake*14,(Math.random()-.5)*shake*14);
        shake*=.86;
      }
      ctx.drawImage(clocks[0].canvas,0,0);
      drawOverlay(realDt,holding,holdPower);
      ctx.restore();
      return;
    }
    if(!holding || !clockCached){
      dial(clocks[0],nowTime);
      for(let i=1;i<4;i++)dial(clocks[i],nowTime+[0,1.25,-1.35,2.8][i]*(t-SHATTER_T)*spread);
      clockCached=true;
    }

    ctx.save();
    if(shake>.01){
      ctx.translate((Math.random()-.5)*shake*16,(Math.random()-.5)*shake*16);
      shake*=.87;
    }

    // Deep fractured void + lightweight fast vortex behind the clock
    ctx.fillStyle='#020312';ctx.fillRect(0,0,w,h);
    ctx.fillStyle=frost+'88';
    for(const [x,y,z] of bgStars){const sz=1+z*2.4;ctx.fillRect(x*w,y*h,sz,sz)}
    ctx.save();
    ctx.translate(hitX*w,hitY*h);
    ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha=Math.min(1,spread*1.15);
    const halo=ctx.createRadialGradient(0,0,0,0,0,r*1.3);
    halo.addColorStop(0,'#d4fcff');halo.addColorStop(.08,frost);
    halo.addColorStop(.28,prism+'88');halo.addColorStop(.62,'#19144a66');halo.addColorStop(1,'#04061400');
    ctx.fillStyle=halo;ctx.fillRect(-r*1.3,-r*1.3,r*2.6,r*2.6);
    for(let k=0;k<3;k++){
      const rr=r*(.28+k*.26)*(1+.04*sin(t*3+k));
      ring(ctx,0,0,rr,k%2?prism+'66':frost+'55',1.5);
    }
    for(let i=0;i<bgStars.length;i++){
      const [u,v,z,f]=bgStars[i];
      const a=t*1.15+u*7.5+Math.floor(v*6)*tau/6+z*.5;
      const d=u*r*1.15, sz=1.5+f*f*4;
      ctx.fillStyle=z>.6?brass:z>.3?prism:frost;
      ctx.fillRect(d*cos(a)-sz*.5,d*sin(a)*.72-sz*.5,sz,sz);
    }
    ctx.restore();

    for(const s of shards){
      const age=t-SHATTER_T-s.delay;
      s.crack=(rhythm?1:ease(age*14))*(1-ease((t-21.8)/1.2));
      const fu=clamp(age/.36,0,1);
      const snapOut=1-(1-fu)*(1-fu)*(1-fu);
      s.fly=snapOut*(1-ease((t-18.0)/4.8));
      s.z=s.fly*s.depth;
      if(!holding){
        s.kickX*=Math.exp(-realDt*2.6);
        s.kickY*=Math.exp(-realDt*2.6);
        s.kickSpin*=Math.exp(-realDt*2.6);
      }
    }
    shards.sort((a,b)=>a.z-b.z);

    const hasPtr=typeof pointer!=='undefined' && pointer.active;
    const mx=hasPtr?(pointer.nx+1)*.5*w:cx;
    const my=hasPtr?(1-pointer.ny)*.5*h:cy;

    for(const s of shards){
      const {X,Y,a,pts,fly,z,spin,flip,crack}=s;
      const theta=spin*fly*(2.0+.5*sin(t*1.1))+fly*yaw*.22+s.kickSpin;
      const tilt=fly*(flip*4.2+pitch-.91);
      const scale=1/(1-z*.75);
      const drift=fly*r*(.28+.82*Math.abs(spin));
      let dx=cx+(X-cx)*scale+cos(a)*drift+z*r*.42*sin(yaw)+s.kickX;
      let dy=cy+(Y-cy)*scale+sin(a)*drift+z*r*.3*cos(yaw)+fly*r*.07*sin(t*1.6+spin*20)+s.kickY;
      let hoverGlow=0;
      if(hasPtr){
        const dist=Math.hypot(dx-mx,dy-my);
        if(dist<r*.6){
          const pull=1-dist/(r*.6);
          hoverGlow=pull*pull;
          if(holding){
            dx+=(mx-dx)*hoverGlow*.14*holdPower;
            dy+=(my-dy)*hoverGlow*.14*holdPower;
          }else{
            dx+=(dx-mx)/(dist+1)*hoverGlow*r*.13;
            dy+=(dy-my)/(dist+1)*hoverGlow*r*.13;
          }
        }
      }
      ctx.save();
      ctx.translate(dx,dy);ctx.rotate(theta);ctx.scale(scale*cos(tilt),scale);ctx.translate(-X,-Y);
      ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);ctx.lineTo(pts[1][0],pts[1][1]);ctx.lineTo(pts[2][0],pts[2][1]);ctx.closePath();
      ctx.save();ctx.clip();
      ctx.drawImage(clocks[s.clock].canvas,fly*flip*r*.42,fly*spin*r*.34);
      ctx.restore();
      if(crack || hoverGlow>.04){
        const glint=fly*(.28+.4*Math.abs(sin(tilt)))+hoverGlow*.45;
        ctx.fillStyle=hoverGlow>.2?'#b8fdff':spin>0?prism:frost;
        ctx.globalAlpha=Math.min(.55,glint*.45);
        ctx.fill();
        ctx.strokeStyle=hoverGlow>.22?'#ffffff':spin>.2?brass:spin<-.2?prism:frost;
        ctx.lineWidth=.8+Math.abs(spin)*2.2+hoverGlow*2;
        ctx.globalAlpha=Math.min(1,crack*(.55+.45*Math.abs(flip))+hoverGlow*.8);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawOverlay(realDt,holding,holdPower);
    ctx.restore();
  }

  function drawOverlay(dt,holding,holdPower){
    ctx.save();
    ctx.globalCompositeOperation='lighter';

    if(rhythm && rhythm.bloom<.55 && !reduced){
      const u=rhythm.bloom/.55;
      ctx.globalAlpha=(1-u)**2;
      ring(ctx,hitX*w,hitY*h,r*(.15+2.5*u*(2-u)),frost,4);
      star(ctx,hitX*w,hitY*h,r*(1-u)*.48,'#ffffff');
      ctx.globalAlpha=1;
    }
    // A short luminous fracture follows each distinct attack, independently
    // of the full shatter on a cue. The dial's musical clock rests in silence.
    if(rhythm && rhythm.strike>.025 && !reduced){
      const angle=rhythm.onset*2.39996;
      ctx.globalAlpha=rhythm.strike;
      ctx.beginPath();
      for(let i=0;i<14;i++){
        const d=r*zoom*(.13+.074*i);
        const a=angle+.064*sin(i*17+rhythm.onset);
        const x=cx+d*cos(a),y=cy+d*sin(a);
        ctx.lineTo(x,y);
        if(i%4===2){
          ctx.lineTo(x+r*.15*cos(a+.7),y+r*.15*sin(a+.7));
          ctx.moveTo(x,y);
        }
      }
      ctx.strokeStyle=frost;ctx.lineWidth=2;ctx.stroke();
      star(ctx,cx+r*zoom*cos(angle),cy+r*zoom*sin(angle),r*.065,brass);
      ctx.globalAlpha=1;
    }
    for(let i=rings.length-1;i>=0;i--){
      const rg=rings[i];
      rg.age+=dt;
      if(rg.age>=rg.maxAge){rings.splice(i,1);continue}
      const u=rg.age/rg.maxAge;
      const rad=rg.maxR*(1-(1-u)*(1-u));
      const a=(1-u)*(1-u);
      ctx.globalAlpha=a*.9;
      ring(ctx,rg.x,rg.y,rad,frost,3.6*a+1);
      ring(ctx,rg.x,rg.y,rad*.7,prism,2*a+.5);
    }

    const mx=(typeof pointer!=='undefined')?(pointer.nx+1)*.5*w:cx;
    const my=(typeof pointer!=='undefined')?(1-pointer.ny)*.5*h:cy;
    for(let i=motes.length-1;i>=0;i--){
      const m=motes[i];
      if(!holding){
        m.age+=dt;
        m.x+=m.vx*dt; m.y+=m.vy*dt;
        m.vx*=Math.exp(-dt*2.1); m.vy*=Math.exp(-dt*2.1);
      }else{
        m.x+=(mx-m.x)*dt*4.5; m.y+=(my-m.y)*dt*4.5;
      }
      if(m.age>=m.maxAge){motes.splice(i,1);continue}
      const a=1-m.age/m.maxAge;
      ctx.globalAlpha=a;
      const sz=m.size*(.6+a*.7);
      ctx.fillStyle=m.color;
      ctx.fillRect(m.x-sz*.5,m.y-sz*.5,sz,sz);
    }

    if(flash>.01){
      flash*=Math.exp(-dt*7.5);
      ctx.globalAlpha=Math.min(.7,flash*.5);
      ctx.fillStyle=frost;
      ctx.fillRect(0,0,w,h);
    }

    if(holding && holdPower>.02){
      const domainR=r*(.35+holdPower*2.5);
      const dg=ctx.createRadialGradient(mx,my,0,mx,my,domainR);
      dg.addColorStop(0,'#ffffff66');
      dg.addColorStop(.18,frost+'44');
      dg.addColorStop(.72,'#28408833');
      dg.addColorStop(1,'#00000000');
      ctx.globalAlpha=.95;
      ctx.fillStyle=dg;ctx.fillRect(0,0,w,h);
      ring(ctx,mx,my,domainR*.88,frost,2.5);
      ring(ctx,mx,my,domainR*.64,brass,1.4);
    }else if(typeof pointer!=='undefined' && pointer.active){
      const lg=ctx.createRadialGradient(mx,my,0,mx,my,r*.35);
      lg.addColorStop(0,'#ffffff48');lg.addColorStop(.32,frost+'24');lg.addColorStop(1,'#00000000');
      ctx.globalAlpha=1;
      ctx.fillStyle=lg;ctx.fillRect(mx-r*.35,my-r*.35,r*.7,r*.7);
    }
    ctx.restore();
  }

  function setTheme(idx){
    themeIdx=idx%themes.length;
    brass=themes[themeIdx].brass;
    frost=themes[themeIdx].frost;
    prism=themes[themeIdx].prism;
    accent=themes[themeIdx].accent;
    if(w&&h)engrave();
  }
  function eruptNow(ux,uy,power=1.3){
    preFreeze=0;
    if(t<SHATTER_T || t>=20){
      fracture(ux,uy,false);
      erupt();
    }
    shockwave(ux,uy,power);
  }
  function resetMotion(){
    preFreeze=flash=shake=0;
    motes.length=rings.length=0;
    clockCached=false;
    if(w && h)fracture(.5,.475,false);
  }
  function isFrozen(){return preFreeze>0}
  return {frame,resetMotion,fracture,shockwave,eruptNow,setTheme,isFrozen,SHATTER_T,freezeSeconds:preFreezeTotal};
}
