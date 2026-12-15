// Four clocks share one engraved dial. Each triangle samples its own time.
function makeGlass(){
  const screen=$('#glass'), ctx=screen.getContext('2d');
  const layer=()=>document.createElement('canvas').getContext('2d');
  const face=layer(), clocks=Array.from({length:4},layer);
  let w,h,r,cx,cy, shards=[], hitX=.5, hitY=.475;
  const brass='#ffd891', frost='#9ff8ff';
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
      const a=j*PI/4, d=j%2?size*.21:size;
      c.lineTo(x+cos(a)*d,y+sin(a)*d);
    }
    c.fill();
  }
  function engrave(){
    const c=face;
    const glow=c.createRadialGradient(cx,cy,0,cx,cy,r*1.65);
    ['#226985','#112b4e','#111634','#050818'].forEach((v,i)=>glow.addColorStop(i/3,v));
    c.fillStyle=glow;c.fillRect(0,0,w,h);
    for(let i=0;i<stars.length;i++){
      const [x,y,z,f]=stars[i];
      star(c,x*w,y*h,1+z**8*r*.018,f>.85?'#ffdd9bca':'#a5edff94');
    }
    c.save();c.translate(cx,cy);c.scale(r/300,r/300);
    for(const d of [53,60,130,182,191,207,257,264,288,296,313])
      ring(c,0,0,d,d===288||d===207?brass:'#9be8ff80',d===288?2:1);
    c.font='24px Georgia, serif';c.textAlign='center';c.textBaseline='middle';
    c.shadowColor='#ffc864';c.shadowBlur=6;
    for(let i=0;i<240;i++){
      ray(c,0,-285,0,i%20===0?-262:i%4===0?-269:-280,i%4===0?brass:'#80f4ff88');
      if(i%20===0){
        const n=i/20;
        c.fillStyle='#ffedc7';
        c.fillText(['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'][n],0,-233);
        star(c,0,-300,10,brass);
        ring(c,0,-300,11,brass);
        star(c,0,-199,5,frost);
        ring(c,0,-98,83,'#9ddfff6b');
        ray(c,0,-181,157,91,'#ffd39170');
      }
      c.rotate(tau/240);
    }
    c.restore();
  }
  function dial(c,time){
    c.fillStyle='#050818';c.fillRect(0,0,w,h);
    c.drawImage(face.canvas,cx*(1-zoom),cy*(1-zoom),w*zoom,h*zoom);
    c.save(); c.translate(cx,cy);
    const scale=r*zoom/300;
    c.scale(scale,scale);
    c.globalCompositeOperation='lighter';
    for(let j=0;j<7;j++){
      const a=j*tau/7+time*tau/12;
      for(let i=0;i<108;i++){
        const u=i/108, d=72+u*292, p=a+u*2.4+.15*sin(time*tau/6+u*9);
        c.globalAlpha=.18+.79*u;
        star(c,d*cos(p),d*sin(p),i%9===0?5:2,j%2?brass:frost);
      }
    }
    c.globalAlpha=1;
    c.shadowBlur=10;c.shadowColor=frost;
    for(const [angle,length,color] of [[time*tau/24,139,brass],[time*tau/6,196,frost],[-time*tau/8,255,'#fd9283']]){
      c.save();c.rotate(angle);
      const b=length>200?2:6;
      c.beginPath();c.moveTo(0,-length);c.lineTo(b,-length*.68);
      c.lineTo(0,45);c.lineTo(-b,-length*.68);c.closePath();
      c.fillStyle=color;c.fill();star(c,0,-length,9,color);c.restore();
    }
    ring(c,0,0,18,brass,3);star(c,0,0,25,frost);
    c.restore();
  }

  // Shared vertices on consecutive radial bands keep every seam closed at rest.
  function fracture(x,y){
    hitX=x;hitY=y;shards=[];
    let seed=8329;
    const rand=()=> (seed=seed*16807%2147483647)/2147483647;
    const n=21, origin=[x*w,y*h];
    let inner=Array(n).fill(origin);
    function add(A,B,C){
      const X=(A[0]+B[0]+C[0])/3,Y=(A[1]+B[1]+C[1])/3;
      const dist=Math.hypot(X-origin[0],Y-origin[1]);
      if(X< -r||Y< -r||X>w+r||Y>h+r)return;
      const a=Math.atan2(Y-origin[1],X-origin[0]);
      shards.push({X,Y,pts:[A,B,C],a,delay:Math.min(2,dist/r*.75),
        clock:Math.floor(rand()*4), spin:rand()-.5, flip:rand()-.5, depth:rand()-.5});
    }
    for(const radius of [.1,.27,.52,.83,1.23,1.8,2.6,3.7,5.3,7.8,12]){
      const outer=inner.map((_,i)=>{
        const a=(i+.48*rand())*tau/n, d=r*radius*(.92+rand()*.16);
        return [origin[0]+cos(a)*d,origin[1]+sin(a)*d];
      });
      for(let i=0;i<n;i++){
        const j=(i+1)%n;
        add(inner[i],outer[i],outer[j]);
        if(inner[i]!==inner[j])add(inner[i],outer[j],inner[j]);
      }
      inner=outer;
    }
  }
  function frame(){
    const ratio=Math.min(1.5,devicePixelRatio,1750/innerWidth,1500/innerHeight);
    const W=Math.round(innerWidth*ratio),H=Math.round(innerHeight*ratio);
    if(w!==W||h!==H){
      w=W;h=H;cx=w/2;cy=h*.475;r=Math.min(w*.353,h*.306);
      for(const c of [ctx,face,...clocks]){c.canvas.width=w;c.canvas.height=h}
      engrave();fracture(hitX,hitY);
    }
    const spread=ease((t-4)/5)*(1-ease((t-16)/6));
    const now=t-(t-4)*spread;
    dial(clocks[0],now);
    if(t<3||t>=22){ctx.drawImage(clocks[0].canvas,0,0);return}
    for(let i=1;i<4;i++)dial(clocks[i],now+[0,1,-1,2.4][i]*(t-4)*spread);
    ctx.fillStyle='#030419';ctx.fillRect(0,0,w,h);
    for(const [x,y,z] of stars)star(ctx,x*w,y*h,1+z*z*3,'#87e7ff99');
    // A spiral of star dust behind the fractured surface.
    ctx.save();
    ctx.translate(hitX*w,hitY*h);
    ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha=spread;
    const halo=ctx.createRadialGradient(0,0,0,0,0,r);
    halo.addColorStop(0,'#87faff');halo.addColorStop(.07,'#2371ae');
    halo.addColorStop(.33,'#231e65');halo.addColorStop(1,'#080b2100');
    ctx.fillStyle=halo;ctx.fillRect(-r,-r,r*2,r*2);
    for(const [u,v,z,f] of stars){
      const a=t*.5+u*6+Math.floor(v*5)*tau/5+z*.45;
      const d=u*r*.86;
      star(ctx,d*cos(a),d*sin(a)*.68,1+f**5*r*.022,z>.6?brass:frost);
    }
    ctx.restore();
    for(const s of shards){
      const age=t-3-s.delay;
      s.crack=ease(age*3)*(1-ease((t-20)/2));
      s.fly=ease((age-1)/4)*(1-ease((t-16)/5));
      s.z=s.fly*s.depth;
    }
    shards.sort((a,b)=>a.z-b.z);
    for(const s of shards){
      const {X,Y,a,pts,fly,z,spin,flip,crack}=s;
      const theta=spin*fly*(1.45+.4*sin(t*.7))+fly*yaw*.18;
      const tilt=fly*(flip*3.7+pitch-.91);
      const scale=1/(1-z*.7);
      const drift=fly*r*(.17+.64*Math.abs(spin));
      const dx=cx+(X-cx)*scale+cos(a)*drift+z*r*.35*sin(yaw);
      const dy=cy+(Y-cy)*scale+sin(a)*drift+z*r*.25*cos(yaw)+fly*r*.06*sin(t+spin*20);
      ctx.save();
      ctx.translate(dx,dy);ctx.rotate(theta);ctx.scale(scale*cos(tilt),scale);ctx.translate(-X,-Y);
      ctx.beginPath();for(const [x,y] of pts)ctx.lineTo(x,y);
      ctx.closePath();
      ctx.save();ctx.clip();
      ctx.drawImage(clocks[s.clock].canvas,fly*flip*r*.36,fly*spin*r*.3);
      ctx.restore();
      if(crack){
        const [a,b]=pts;
        const shine=ctx.createLinearGradient(a[0],a[1],b[0],b[1]);
        shine.addColorStop(0,'#adfcffad');
        shine.addColorStop(.16,'#48c5ff30');
        shine.addColorStop(.49+.23*sin(tilt+t*.7),'#1f1f6120');
        shine.addColorStop(.87,'#c091fc50');
        shine.addColorStop(1,'#fff1c4ad');
        ctx.globalAlpha=fly*(.52+.48*Math.abs(sin(tilt)));
        ctx.fillStyle=shine;ctx.fill();
        ctx.strokeStyle=spin>.23?brass:frost;
        ctx.lineWidth=.6+Math.abs(spin)*2;ctx.globalAlpha=crack*(.44+.54*Math.abs(flip));
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  return {frame,fracture};
}
