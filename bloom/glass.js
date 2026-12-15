// Act 4: Fractured Chrono-Astrolabe. Instant shatter, counter-rotating gears,
// prismatic shard edges, secondary shockwaves, and hold-to-TimeStop domain.
function makeGlass(){
  const screen=$('#glass'), ctx=screen.getContext('2d');
  const layer=()=>document.createElement('canvas').getContext('2d');
  const face=layer(), clocks=Array.from({length:4},layer);
  let w,h,r,cx,cy, shards=[], hitX=.5, hitY=.475;
  let flash=0, shake=0, preFreeze=0, preFreezeTotal=.48, frozenTime=1.4, lastFrameMs=performance.now();
  const motes=[];
  const rings=[];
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
    for(let i=0;i<stars.length;i++){
      const [x,y,z,f]=stars[i];
      star(c,x*w,y*h,1+z**8*r*.02,f>.82?brass+'cc':frost+'94');
    }
    c.save();c.translate(cx,cy);c.scale(r/300,r/300);
    // Concentric astrolabe rings & spellcard geometry
    for(const d of [48,58,118,166,184,206,252,262,288,298,318,332])
      ring(c,0,0,d,d===288||d===206||d===318?brass:frost+'78',d===288?2.4:d===318?1.4:1);
    // Double hexagram spellcard frame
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
    c.shadowColor=brass;c.shadowBlur=8;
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
  }

  function dial(c,time){
    c.fillStyle='#040614';c.fillRect(0,0,w,h);
    c.drawImage(face.canvas,cx*(1-zoom),cy*(1-zoom),w*zoom,h*zoom);
    c.save(); c.translate(cx,cy);
    const scale=r*zoom/300;
    c.scale(scale,scale);
    c.globalCompositeOperation='lighter';

    // Counter-rotating astronomical clockwork gears
    c.save(); c.rotate(time*.38);
    gear(c,152,24,10,brass+'62',1.4);
    c.restore();
    c.save(); c.rotate(-time*.62);
    gear(c,98,16,8,frost+'66',1.2);
    c.restore();
    c.save(); c.rotate(time*.95);
    ring(c,0,0,274,prism+'44',1.2);
    for(let k=0;k<12;k++){
      const a=k*tau/12;
      star(c,cos(a)*274,sin(a)*274,k%3===0?7:3.5,k%2?frost:brass);
    }
    c.restore();

    // 7 spiral starlight arms
    for(let j=0;j<7;j++){
      const a=j*tau/7+time*tau/10;
      for(let i=0;i<96;i++){
        const u=i/96, d=66+u*295, p=a+u*2.5+.18*sin(time*tau/5+u*9);
        c.globalAlpha=.2+.78*u;
        star(c,d*cos(p),d*sin(p),i%8===0?5.5:2.2,j%2?brass:frost);
      }
    }
    c.globalAlpha=1;
    // Luminous hands with sweep trails
    c.shadowBlur=14;c.shadowColor=frost;
    const hands=[
      [time*tau/18, 146, brass, 6.5],
      [time*tau/4.5, 206, frost, 5.2],
      [-time*tau/6, 266, accent, 2.6]
    ];
    for(const [angle,length,color,b] of hands){
      // Swept luminous arc trail behind hand
      c.save();
      c.beginPath();
      const dir=color===accent?1:-1;
      c.arc(0,0,length*.86,angle-PI/2,angle-PI/2+dir*.42,dir<0);
      c.strokeStyle=color+'55'; c.lineWidth=4; c.stroke();
      c.restore();

      c.save();c.rotate(angle);
      c.beginPath();c.moveTo(0,-length);c.lineTo(b,-length*.66);
      c.lineTo(0,48);c.lineTo(-b,-length*.66);c.closePath();
      c.fillStyle=color;c.fill();star(c,0,-length,10,color);c.restore();
    }
    ring(c,0,0,20,brass,3.2);star(c,0,0,28,frost);
    c.restore();
  }

  function spawnMotes(ox,oy,count,burstSpd=1){
    for(let i=0;i<count;i++){
      const a=Math.random()*tau, spd=(140+Math.random()*460)*burstSpd;
      motes.push({
        x:ox, y:oy, vx:cos(a)*spd, vy:sin(a)*spd,
        age:0, maxAge:0.75+Math.random()*1.1,
        size:1.8+Math.random()*4.2,
        color:i%3===0?brass:i%2?frost:prism
      });
    }
  }

  function fracture(x,y,instant=true){
    hitX=x;hitY=y;shards=[];
    let seed=Math.floor((x*9973+y*7919)*1000)%2147483647 || 8329;
    const rand=()=> (seed=seed*16807%2147483647)/2147483647;
    const n=24, origin=[x*w,y*h];
    let inner=Array(n).fill(origin);
    function add(A,B,C){
      const X=(A[0]+B[0]+C[0])/3,Y=(A[1]+B[1]+C[1])/3;
      const dist=Math.hypot(X-origin[0],Y-origin[1]);
      if(X<-r||Y<-r||X>w+r||Y>h+r)return;
      const a=Math.atan2(Y-origin[1],X-origin[0]);
      shards.push({
        X,Y,pts:[A,B,C],a,dist,
        delay:Math.min(0.09,dist/r*.045),
        clock:Math.floor(rand()*4),
        spin:(rand()-.5)*1.75,
        flip:(rand()-.5)*1.35,
        depth:rand()-.45,
        kickX:0, kickY:0, kickSpin:0
      });
    }
    for(const radius of [.12,.28,.5,.78,1.15,1.68,2.45,3.5,5.1,7.5,11.5]){
      const outer=inner.map((_,i)=>{
        const a=(i+.54*rand())*tau/n, d=r*radius*(.88+rand()*.24);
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
      // 0.48s dramatic Time-Stop fracture web, then explosive full-screen shatter!
      preFreeze=preFreezeTotal;
      frozenTime=t;
      flash=.55; shake=.28;
      rings.push({x:origin[0],y:origin[1],age:0,maxAge:.48,maxR:r*1.1});
      spawnMotes(origin[0],origin[1],20,.55);
    }
  }

  function erupt(){
    const ox=hitX*w, oy=hitY*h;
    flash=1.15; shake=1.45;
    rings.push({x:ox,y:oy,age:0,maxAge:.95,maxR:r*2.6});
    spawnMotes(ox,oy,84,1.65);
    for(const s of shards){
      const dx=s.X-ox, dy=s.Y-oy;
      const d=Math.hypot(dx,dy)+8;
      const push=r*(.18+.42*Math.random());
      s.kickX=(dx/d)*push;
      s.kickY=(dy/d)*push;
      s.kickSpin=(Math.random()-.5)*2.2;
    }
    t=1.42;
    if(typeof BloomAudio!=='undefined') BloomAudio.pulse('shatter',hitX,hitY);
  }

  // Secondary shockwave on already-shattered shards (or grand TimeStop release)
  function shockwave(ux,uy,power=1){
    const ox=ux*w, oy=uy*h;
    flash=Math.max(flash,0.85*power);
    shake=Math.max(shake,0.85*power);
    rings.push({x:ox,y:oy,age:0,maxAge:1.1,maxR:r*(1.8+power*.9)});
    spawnMotes(ox,oy,Math.round(40*power),1.25*power);
    for(const s of shards){
      const dx=s.X-ox, dy=s.Y-oy;
      const d=Math.hypot(dx,dy)+12;
      const falloff=Math.max(0,1-d/(r*(1.7+power*1.2)));
      if(falloff>0){
        const push=falloff*falloff*r*.55*power;
        s.kickX+=(dx/d)*push;
        s.kickY+=(dy/d)*push;
        s.kickSpin+=(Math.random()-.5)*4.2*falloff*power;
      }
    }
  }

  function frame(){
    const nowMs=performance.now();
    const realDt=Math.min(.05,(nowMs-lastFrameMs)/1000);
    lastFrameMs=nowMs;
    const ratio=Math.min(1.5,devicePixelRatio,1750/innerWidth,1500/innerHeight);
    const W=Math.round(innerWidth*ratio),H=Math.round(innerHeight*ratio);
    if(w!==W||h!==H){
      w=W;h=H;cx=w/2;cy=h*.475;r=Math.min(w*.353,h*.306);
      for(const c of [ctx,face,...clocks]){c.canvas.width=w;c.canvas.height=h}
      engrave();fracture(hitX,hitY,false);
    }

    // 0.48s dramatic Time-Stop crack spread before explosive shatter
    const holding=typeof holdState!=='undefined' && holdState.active;
    const holdPower=holding?holdState.charge:0;
    if(preFreeze>0){
      preFreeze-=realDt;
      const p=clamp(1-preFreeze/preFreezeTotal,0,1);
      dial(clocks[0],frozenTime);
      ctx.save();
      if(p>.65){
        const vib=(p-.65)/.35*5;
        ctx.translate((Math.random()-.5)*vib,(Math.random()-.5)*vib);
      }
      ctx.drawImage(clocks[0].canvas,0,0);
      // Silver-blue TimeStop vignette wash
      const vg=ctx.createRadialGradient(hitX*w,hitY*h,r*.08,hitX*w,hitY*h,Math.max(w,h)*.85);
      vg.addColorStop(0,'#c6fbff33');
      vg.addColorStop(.42,'#0c274d44');
      vg.addColorStop(1,'#02041088');
      ctx.fillStyle=vg;ctx.fillRect(0,0,w,h);
      // Lightning-fast glowing crack web spreading from click origin
      ctx.save();
      ctx.globalCompositeOperation='lighter';
      const reach=p*p*r*3.8+r*.25;
      for(const s of shards){
        if(s.dist>reach)continue;
        const local=clamp((reach-s.dist)/(r*.45),0,1);
        const [a,b,c]=s.pts;
        ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.closePath();
        ctx.strokeStyle=local>.75?'#ffffff':s.spin>0?frost:brass;
        ctx.lineWidth=.8+local*2.2;
        ctx.globalAlpha=local*(.55+.45*p);
        ctx.stroke();
      }
      // Blinding impact star at origin
      ctx.globalAlpha=.85;
      star(ctx,hitX*w,hitY*h,14+p*38,'#ffffff');
      star(ctx,hitX*w,hitY*h,24+p*55,frost);
      ctx.restore();
      drawOverlay(realDt,false,0);
      ctx.restore();
      if(preFreeze<=0){
        preFreeze=0;
        erupt();
      }
      return;
    }

    // Snappy explosive curve: 0..1.4s intact -> 1.4s instant burst (0.36s snap!) -> 15.2..21s rewind -> intact
    const burstU=clamp((t-1.4)/.42,0,1);
    const burstIn=1-(1-burstU)*(1-burstU)*(1-burstU);
    const rewindOut=1-ease((t-15.2)/5.8);
    const spread=burstIn*rewindOut;
    const nowTime=holding?t:t-(t-1.4)*spread;

    dial(clocks[0],nowTime);
    if(t<1.25||t>=21.2){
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
    for(let i=1;i<4;i++)dial(clocks[i],nowTime+[0,1.25,-1.35,2.8][i]*(t-1.4)*spread);

    ctx.save();
    if(shake>.01){
      ctx.translate((Math.random()-.5)*shake*16,(Math.random()-.5)*shake*16);
      shake*=.87;
    }

    // Deep fractured void + rotating chrono-vortex behind the clock
    ctx.fillStyle='#020312';ctx.fillRect(0,0,w,h);
    for(const [x,y,z] of stars)star(ctx,x*w,y*h,1+z*z*3.2,frost+'aa');
    ctx.save();
    ctx.translate(hitX*w,hitY*h);
    ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha=Math.min(1,spread*1.15);
    const halo=ctx.createRadialGradient(0,0,0,0,0,r*1.35);
    halo.addColorStop(0,'#d4fcff');halo.addColorStop(.08,frost);
    halo.addColorStop(.28,prism+'88');halo.addColorStop(.62,'#19144a66');halo.addColorStop(1,'#04061400');
    ctx.fillStyle=halo;ctx.fillRect(-r*1.4,-r*1.4,r*2.8,r*2.8);
    // Spinning temporal rings in the rift
    for(let k=0;k<3;k++){
      const rr=r*(.28+k*.26)*(1+.04*sin(t*3+k));
      ring(ctx,0,0,rr,k%2?prism+'66':frost+'55',1.5);
    }
    for(const [u,v,z,f] of stars){
      const a=t*1.15+u*7.5+Math.floor(v*6)*tau/6+z*.5;
      const d=u*r*1.15;
      star(ctx,d*cos(a),d*sin(a)*.72,1.2+f**5*r*.026,z>.6?brass:z>.3?prism:frost);
    }
    ctx.restore();

    for(const s of shards){
      const age=t-1.38-s.delay;
      s.crack=ease(age*14)*(1-ease((t-19.8)/1.4));
      const fu=clamp(age/.38,0,1);
      const snapOut=1-(1-fu)*(1-fu)*(1-fu);
      s.fly=snapOut*(1-ease((t-15.2)/5.6));
      s.z=s.fly*s.depth;
      if(!holding){
        s.kickX*=Math.exp(-realDt*2.6);
        s.kickY*=Math.exp(-realDt*2.6);
        s.kickSpin*=Math.exp(-realDt*2.6);
      }
    }
    shards.sort((a,b)=>a.z-b.z);

    for(const s of shards){
      const {X,Y,a,pts,fly,z,spin,flip,crack}=s;
      const theta=spin*fly*(2.0+.55*sin(t*1.1))+fly*yaw*.22+s.kickSpin;
      const tilt=fly*(flip*4.2+pitch-.91);
      const scale=1/(1-z*.75);
      const drift=fly*r*(.28+.82*Math.abs(spin));
      let dx=cx+(X-cx)*scale+cos(a)*drift+z*r*.42*sin(yaw)+s.kickX;
      let dy=cy+(Y-cy)*scale+sin(a)*drift+z*r*.3*cos(yaw)+fly*r*.07*sin(t*1.6+spin*20)+s.kickY;
      let hoverGlow=0;
      if(typeof pointer!=='undefined' && pointer.active){
        const mx=(pointer.nx+1)*.5*w, my=(1-pointer.ny)*.5*h;
        const dist=Math.hypot(dx-mx,dy-my);
        if(dist<r*.62){
          const pull=1-dist/(r*.62);
          hoverGlow=pull*pull;
          if(holding){
            // Pull shards slightly toward finger during TimeStop charge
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
      ctx.beginPath();for(const [x,y] of pts)ctx.lineTo(x,y);
      ctx.closePath();
      ctx.save();ctx.clip();
      ctx.drawImage(clocks[s.clock].canvas,fly*flip*r*.42,fly*spin*r*.34);
      ctx.restore();
      if(crack || hoverGlow>.04){
        const [p0,p1]=pts;
        const shine=ctx.createLinearGradient(p0[0],p0[1],p1[0],p1[1]);
        shine.addColorStop(0,'#b8fdffbe');
        shine.addColorStop(.18,'#48c5ff44');
        shine.addColorStop(.49+.23*sin(tilt+t),'#1f1f6122');
        shine.addColorStop(.82,prism+'78');
        shine.addColorStop(1,'#fff2c6cc');
        ctx.globalAlpha=Math.min(1,fly*(.58+.42*Math.abs(sin(tilt)))+hoverGlow*.65);
        ctx.fillStyle=shine;ctx.fill();
        // Prismatic chromatic edge highlight
        ctx.strokeStyle=hoverGlow>.22?'#ffffff':spin>.2?brass:spin<-.2?prism:frost;
        ctx.lineWidth=.8+Math.abs(spin)*2.4+hoverGlow*2.2;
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

    // Expanding shockwave rings
    for(let i=rings.length-1;i>=0;i--){
      const rg=rings[i];
      rg.age+=dt;
      if(rg.age>=rg.maxAge){rings.splice(i,1);continue}
      const u=rg.age/rg.maxAge;
      const rad=rg.maxR*(1-(1-u)*(1-u));
      const a=(1-u)*(1-u);
      ctx.globalAlpha=a*.9;
      ring(ctx,rg.x,rg.y,rad,frost,4*a+1);
      ring(ctx,rg.x,rg.y,rad*.72,prism,2.2*a+.6);
      ring(ctx,rg.x,rg.y,rad*.44,brass,1.4*a);
    }

    // Time motes / shattered crystal dust
    const mx=(typeof pointer!=='undefined')?(pointer.nx+1)*.5*w:cx;
    const my=(typeof pointer!=='undefined')?(1-pointer.ny)*.5*h:cy;
    for(let i=motes.length-1;i>=0;i--){
      const m=motes[i];
      if(!holding){
        m.age+=dt;
        m.x+=m.vx*dt; m.y+=m.vy*dt;
        m.vx*=Math.exp(-dt*2.1); m.vy*=Math.exp(-dt*2.1);
      }else{
        // Pull motes rapidly toward charging cursor
        const dx=mx-m.x, dy=my-m.y;
        m.x+=dx*dt*4.5; m.y+=dy*dt*4.5;
      }
      if(m.age>=m.maxAge){motes.splice(i,1);continue}
      const a=1-m.age/m.maxAge;
      ctx.globalAlpha=a;
      star(ctx,m.x,m.y,m.size*(.5+a*.8),m.color);
    }

    // Impact flash
    if(flash>.01){
      flash*=Math.exp(-dt*7.5);
      const fg=ctx.createRadialGradient(hitX*w,hitY*h,0,hitX*w,hitY*h,r*1.5);
      fg.addColorStop(0,'#ffffff'+Math.round(flash*160).toString(16).padStart(2,'0'));
      fg.addColorStop(.35,frost+Math.round(flash*90).toString(16).padStart(2,'0'));
      fg.addColorStop(1,'#00000000');
      ctx.globalAlpha=1;
      ctx.fillStyle=fg;ctx.fillRect(0,0,w,h);
    }

    // Hold-to-TimeStop domain aura (silver-blue expanding chrono-barrier)
    if(holding && holdPower>.02){
      const domainR=r*(.35+holdPower*2.6);
      const dg=ctx.createRadialGradient(mx,my,0,mx,my,domainR);
      dg.addColorStop(0,'#ffffff66');
      dg.addColorStop(.18,frost+'44');
      dg.addColorStop(.72,'#28408833');
      dg.addColorStop(1,'#00000000');
      ctx.globalAlpha=.95;
      ctx.fillStyle=dg;ctx.fillRect(0,0,w,h);
      ring(ctx,mx,my,domainR*.88,frost,2.5);
      ring(ctx,mx,my,domainR*.64,brass,1.4);
      // Spinning chrono reticle around finger
      ctx.save(); ctx.translate(mx,my); ctx.rotate(performance.now()*.004);
      for(let k=0;k<12;k++){
        const a=k*tau/12;
        ray(ctx,cos(a)*domainR*.2,sin(a)*domainR*.2,cos(a)*domainR*.34,sin(a)*domainR*.34,brass,1.5);
      }
      ctx.restore();
    }else if(typeof pointer!=='undefined' && pointer.active){
      const lg=ctx.createRadialGradient(mx,my,0,mx,my,r*.38);
      lg.addColorStop(0,'#ffffff55');lg.addColorStop(.32,frost+'2a');lg.addColorStop(1,'#00000000');
      ctx.globalAlpha=1;
      ctx.fillStyle=lg;ctx.fillRect(mx-r*.38,my-r*.38,r*.76,r*.76);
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
  function isFrozen(){return preFreeze>0}
  return {frame,fracture,shockwave,setTheme,isFrozen};
}
