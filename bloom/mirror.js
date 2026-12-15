// A mirrored crystal rosette. Coordinates of the pen live in the turning
// mirror plane, so the point under a finger stays under it as the plane turns.
function makeMirrors(){
  const surface=$('#mirrors'), ctx=surface.getContext('2d');
  const layer=()=>document.createElement('canvas').getContext('2d');
  const ink=layer(), crystal=layer(), echo=layer();
  echo.canvas.width=echo.canvas.height=192;
  const schemes=[
    ['#ff3468','#ff954c','#ffdb97','#af204a'],
    ['#ff72cb','#aa73ff','#ffe5dd','#5e3cbd'],
    ['#27fbe3','#4986ff','#ffe5a9','#594ada'],
    ['#ffbd36','#ff6629','#fff3c5','#e53048']
  ];
  const orders=[4,6,8,12];
  let order=8, w=0,h=0,cx,cy,unit, angle=0, size=1;
  let strokes=[], active=null, rebuild=true, lastPalette=-1;
  const polar=(d,a)=>[d*cos(a),d*sin(a)];
  function line(c,points,color,width=1,fill=null){
    c.beginPath();
    for(const [x,y] of points)c.lineTo(x,y);
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function circle(c,x,y,r,color,width=1){
    c.beginPath();c.arc(x,y,r,0,tau);c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function flare(c,x,y,r,tint){
    c.fillStyle=tint;c.beginPath();
    for(let i=0;i<8;i++){
      const d=i%2?r*.18:r;
      c.lineTo(x+cos(i*PI/4)*d,y+sin(i*PI/4)*d);
    }
    c.fill();
  }

  // Paint a single beveled half-petal, then reflect it across each axis.
  function facet(p,colors){
    const [a,b,g,v]=colors;
    const c=crystal, k=crystal.canvas.width/440;
    c.setTransform(k,0,0,k,0,0);
    c.clearRect(0,0,440,330);
    const half=PI/order, pulse=(1+sin(2*p))/2;
    const tip=[364+28*cos(p),0], base=[70,0];
    const shoulder=polar(211+39*pulse,half*.78);
    const spine=polar(261+28*sin(p),half*.19);
    const elbow=polar(133+22*cos(3*p),half*.53);
    const outer=polar(301+30*sin(2*p),half);
    const inner=polar(187+16*sin(p),half);
    function cut(A,B,C,color,edge){
      const grad=c.createLinearGradient(...A,...C);
      grad.addColorStop(0,color+'09');
      grad.addColorStop(.63,color+'3a');
      grad.addColorStop(.96,edge+'97');
      grad.addColorStop(1,edge+'f0');
      line(c,[A,B,C],edge+'99',.85,grad);
    }
    cut(base,elbow,spine,v,a);
    cut(tip,spine,shoulder,a,b);
    cut(shoulder,elbow,spine,v,b);
    cut(inner,outer,shoulder,b,a);
    cut(spine,tip,[235,0],b,g);
    cut(elbow,base,[235,0],a,v);
    // Separate color edges slightly, like light leaving a glass prism.
    for(const [shift,color] of [[-2.3,b],[2.3,a],[0,g]]){
      c.save();c.translate(0,shift);
      line(c,[base,shoulder,tip],color+'aa',.95);
      c.restore();
    }
    c.globalCompositeOperation='lighter';
    for(let i=0;i<90;i++){
      const u=i/90;
      const d=90+u*304, arc=half*(.46+.37*sin(u*5.4+p));
      const [x,y]=polar(d,arc);
      flare(c,x,y,i%10===0?4:1.1,i%10===0?g:a);
    }
    const jewel=polar(257+27*cos(p*3),half*.53);
    circle(c,...jewel,11,g+'96');
    circle(c,...jewel,7,a);
    flare(c,...jewel,9,g);
    flare(c,...tip,11,g);
    c.globalCompositeOperation='source-over';
  }

  function rosette(c,d,rot,opacity){
    c.save();c.rotate(rot);c.scale(d,d);c.globalAlpha=opacity;
    for(let i=0;i<order;i++){
      c.drawImage(crystal.canvas,0,0,440,330);
      c.scale(1,-1);
      c.drawImage(crystal.canvas,0,0,440,330);
      c.scale(1,-1);c.rotate(tau/order);
    }
    c.restore();
  }
  function engraving(c,p,colors){
    const [a,b,g]=colors;
    c.save();c.rotate(-p*.5);
    for(const r of [316,323,340,407,414])circle(c,0,0,r,r===323?g+'ae':a+'60',1);
    for(let i=0;i<order*24;i++){
      const major=i%24===0;
      line(c,[[326,0],[major?355:i%4?331:338,0]],major?g:g+'94',major?2:1);
      if(major){
        line(c,[[340,0],[399,-19],[427,0],[399,19],[340,0]],g+'aa');
        circle(c,406,0,10,g);flare(c,406,0,9,a);
        const next=polar(407,tau*2/order);
        line(c,[[407,0],next],b+'80',1.4);
      }
      c.rotate(tau/(order*24));
    }
    c.restore();
  }

  // Keep ink age independent of the looping playhead and playback speed.
  const fullLight=1, lifetime=4;
  let clock=0, pinned=false, strength=0, paintedAt=0;
  const opacity=age=>1-ease((age-fullLight)/(lifetime-fullLight));
  function advance(seconds){
    if(pinned || !strokes.length)return;
    clock+=seconds;
    // Trim the oldest samples, even while a long stroke is still in progress.
    while(strokes.length){
      const first=strokes[0];
      let i=0;
      while(i<first.length && clock-first[i][2]>=lifetime)i++;
      if(i){first.splice(0,i);rebuild=true}
      if(first.length || first===active)break;
      strokes.shift();
    }
    if(!strokes.length){strength=0;return}
    const first=strokes[0][0];
    const last=strokes[strokes.length-1].at(-1);
    strength=last ? opacity(clock-last[2]) : 0;
    // Keep the raster cached until there is a visible fade gradient.
    if(first && last && clock-first[2]>fullLight && last[2]-first[2]>.035 &&
       clock-paintedAt>=1/24)rebuild=true;
  }
  function togglePin(){
    pinned=!pinned;
    const button=$('#pin');
    button.setAttribute('aria-pressed',String(pinned));
    button.lastChild.textContent=pinned?'常驻':'渐隐';
    button.title=pinned?'切换为自动渐隐':'切换为常驻，保留光迹';
    for(const stroke of strokes)for(const sample of stroke)sample[2]=clock;
    rebuild=dirty=true;
  }
  function stamp(path,colors){
    const [a,b,g]=colors;
    const c=ink;
    c.lineJoin=c.lineCap='round';
    for(const [width,color,offset] of [[15,b+'29',0],[6,a+'a8',-1.8],[5,b+'cc',1.8],[2.4,g,0]]){
      c.lineWidth=width;c.strokeStyle=color;
      c.save();c.translate(0,offset);c.stroke(path);c.restore();
    }
  }
  function paint(){
    const colors=schemes[paletteIdx];
    ink.resetTransform();ink.clearRect(0,0,ink.canvas.width,ink.canvas.height);
    ink.translate(ink.canvas.width/2,ink.canvas.height/2);
    const scale=unit/400;
    ink.scale(scale,scale);
    // Batch neighboring segments at similar brightness before mirroring.
    const bands=new Map();
    const latest=strokes[strokes.length-1]?.at(-1);
    strength=latest ? opacity(clock-latest[2]) : 0;
    for(const stroke of strokes){
      let lastBand=-1;
      for(let i=stroke.length===1?0:1;i<stroke.length;i++){
        const [x,y,born]=stroke[i];
        const band=Math.round(24*opacity(clock-born)/strength);
        if(!band)continue;
        if(!bands.has(band))bands.set(band,new Path2D());
        const path=bands.get(band);
        if(band!==lastBand){
          const [u,v]=stroke[Math.max(0,i-1)];
          path.moveTo(u,v);
        }
        path.lineTo(i?x:x+.01,y);
        lastBand=band;
      }
    }
    for(const [band,path] of bands){
      const pattern=new Path2D();
      for(let i=0;i<order;i++){
        const A=cos(i*tau/order), B=sin(i*tau/order);
        pattern.addPath(path,new DOMMatrix([A,B,-B,A,0,0]));
        pattern.addPath(path,new DOMMatrix([A,B,B,-A,0,0]));
      }
      ink.globalAlpha=band/24;
      stamp(pattern,colors);
    }
    ink.globalAlpha=1;
    paintedAt=clock;
    rebuild=false;
    $('#undo').disabled=!latest;
  }
  function pen(x,y,start){
    if(!w)frame();
    const dx=(x*w/innerWidth-cx)/size, dy=(y*h/innerHeight-cy)/size;
    const u=dx*cos(angle)+dy*sin(angle), v=dy*cos(angle)-dx*sin(angle);
    if(start){
      finish();
      active=[];strokes.push(active);
    }
    if(!active)return;
    const prev=active[active.length-1];
    if(prev && Math.hypot(u-prev[0],v-prev[1])<3)return;
    if(active.length>=800)active=strokes[strokes.length-1]=active.filter((_,i)=>i%2===0);
    active.push([u,v,clock]);
    rebuild=dirty=true;
    if(typeof BloomAudio!=='undefined'){
      if(start)BloomAudio.pulse('rift',x/innerWidth,y/innerHeight);
      else BloomAudio.stroke(x/innerWidth,y/innerHeight,16);
    }
  }
  function finish(pinch=false){
    if(active && (!active.length || (pinch && active.length<=2))){strokes.pop();rebuild=dirty=true}
    if(strokes.length>32){strokes.shift();rebuild=dirty=true}
    active=null;
  }
  function save(){
    frame();
    surface.toBlob(blob=>{
      if(!blob)return;
      const a=document.createElement('a');
      a.href=URL.createObjectURL(blob);
      a.download='万镜迷宫-'+order+'折-'+Date.now()+'.png';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    });
  }
  function undo(){finish();strokes.pop();rebuild=dirty=true}
  function clear(){finish();strokes=[];rebuild=dirty=true}
  function label(){
    $('#dive').lastChild.textContent=order+' 折';
    $('#dive').title='切换镜面折数';
  }
  function fold(){
    order=orders[(orders.indexOf(order)+1)%orders.length];
    label();rebuild=dirty=true;
    if(typeof BloomAudio!=='undefined')BloomAudio.chime(440+order*44,1.2,.08,'sine');
  }
  function frame(){
    const ratio=Math.min(1.8,devicePixelRatio,2000/innerWidth,1700/innerHeight);
    const W=Math.round(innerWidth*ratio),H=Math.round(innerHeight*ratio);
    if(w!==W||h!==H){
      surface.width=w=W;surface.height=h=H;
      cx=w/2;cy=h*.475;unit=Math.min(w*.352,h*.27);
      crystal.canvas.width=880;crystal.canvas.height=660;
      ink.canvas.width=ink.canvas.height=Math.ceil(Math.hypot(w,h)*1.08);
      rebuild=true;
    }
    if(lastPalette!==paletteIdx){lastPalette=paletteIdx;rebuild=true}
    const p=t*tau/24, colors=schemes[paletteIdx];
    const [a,b,g]=colors;
    angle=yaw*.58;size=unit*zoom/400;
    if(rebuild)paint();
    facet(p,colors);
    const c=ctx;
    c.resetTransform();c.globalCompositeOperation='source-over';
    const bg=c.createRadialGradient(cx,cy,0,cx,cy,unit*1.75);
    bg.addColorStop(0,'#140f30');bg.addColorStop(.5,colors[3]+'34');bg.addColorStop(1,colors[3]+'00');
    c.fillStyle='#050619';c.fillRect(0,0,w,h);
    c.fillStyle=bg;c.fillRect(0,0,w,h);
    for(const [x,y,z,f] of stars){
      flare(c,x*w,y*h,(1+z**8*4)*ratio,f>.8?g+'a0':a+'69');
    }
    c.translate(cx,cy);c.scale(size,size);c.rotate(angle);
    c.globalCompositeOperation='lighter';
    const dim=1-.54*strength;
    // Repeated rotated copies recede toward the center, with a seamless zoom loop.
    const travel=(p/PI)%1;
    for(let i=0;i<6;i++){
      const d=2.35**(travel-i);
      const fade=(1-ease((d-.78)/1.57))*ease(d*30);
      rosette(c,d,.34*(travel-i)+.21*sin(p*2),dim*fade*.74);
      if(d>.12 && d<2.25){
        c.save();c.rotate(.34*(travel-i)-p);
        c.globalAlpha=dim*fade;
        circle(c,0,0,355*d,a+'84',1.4);
        for(let j=0;j<order;j++){
          c.rotate(tau/order);
          flare(c,355*d,0,8*d,g);
        }
        c.restore();
      }
    }
    const depth=ease((t-7)/6)*(1-ease((t-15)/7));
    rosette(c,1+.87*depth,0,dim*(.77-.54*depth));
    engraving(c,p,colors);
    if(strokes.length){
      const half=ink.canvas.width*200/unit;
      for(let i=0;i<4;i++){
        c.save();c.scale(.42**i,.42**i);c.rotate(i*(.28+.3*sin(p)));
        c.globalAlpha=strength*(i===0?1:.52);
        c.drawImage(ink.canvas,-half,-half,2*half,2*half);
        c.restore();
      }
    }
    flare(c,0,0,11+4*sin(p*4),g);
    // A second ring of small, reversed mirrors reflects the finished center,
    // including the drawing, without feeding pixels back across frames.
    const aperture=400*size;
    const orbit=460+40*cos(2*p);
    const radius=36+19*sin(p)**2;
    echo.clearRect(0,0,192,192);
    echo.drawImage(surface,cx-aperture,cy-aperture,2*aperture,2*aperture,0,0,192,192);
    c.rotate(PI/order-p*.5);
    for(let i=0;i<order;i++){
      c.rotate(tau/order);
      c.save();
      c.translate(orbit,0);
      c.rotate(-angle+p*2);
      c.scale(-1,1);
      circle(c,0,0,radius+4,g+'aa');
      circle(c,0,0,radius+9,a+'66');
      flare(c,0,-radius-4,6,g);
      c.beginPath();c.arc(0,0,radius,0,tau);c.clip();
      c.globalAlpha=.78;
      c.drawImage(echo.canvas,-radius,-radius,radius*2,radius*2);
      c.restore();
    }
  }
  return {advance,togglePin,frame,pen,finish,undo,clear,fold,label,save};
}
