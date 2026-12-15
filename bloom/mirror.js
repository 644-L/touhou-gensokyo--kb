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
    p+=variant*1.31;
    const half=PI/order, pulse=(1+sin(2*p))/2;
    const tip=[364+28*cos(p),0], base=[70+variant*19,0];
    const shoulder=polar(211+39*pulse,half*(.78-.08*variant));
    const spine=polar(261+28*sin(p),half*(.19+.09*variant));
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
    impulse*=Math.exp(-seconds*3.4);
    if(!pinned)clock+=seconds;
    extend(Math.min(.08,seconds));
    if(pinned || !strokes.length)return;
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
  // Rasterize a single copy of the drawing. The fan reuses that texture
  // instead of drawing every spark and petal up to 24 times per frame.
  const source=layer(), snapshot=layer();
  let brush='ribbon', auto=false, plain=false, flourish=null, variant=0;
  let impulse=0, switched=-1, previousMove=0, serial=0;
  const motif=(n)=>sin(n*71.719+cos(n*9.54)*21);
  function drawBand(kind,paths,colors,alpha){
    const c=source,[a,b,g]=colors;
    const [body,edge,spark]=paths;
    function trace(path,width,color){
      c.strokeStyle=color;c.lineWidth=width;c.stroke(path);
    }
    function fill(path,color){c.fillStyle=color;c.fill(path)}
    c.globalAlpha=alpha;
    if(kind==='ribbon'){
      trace(body,15,b+'29');trace(body,6,a+'b8');
      c.save();c.translate(0,2);trace(body,4,b);c.restore();
      trace(body,2.2,g);
    }else if(kind==='bolt'){
      trace(body,20,b+'30');trace(body,9,a+'88');trace(edge,4,b+'c2');
      trace(body,4,a);trace(edge,1.4,g);trace(body,1.9,'#ffffff');
    }else if(kind==='petal'){
      trace(body,6,a+'44');trace(body,1.1,g);
      fill(edge,'#ff74bf');trace(edge,1.6,'#ffe9ed');
      trace(spark,2.2,'#fff6cf');
    }else if(kind==='fire'){
      trace(body,24,'#fc432940');trace(body,12,'#ff592c');
      fill(edge,'#ff852c');trace(edge,1.8,'#ffce57');
      trace(body,4,'#ffef9f');trace(spark,2.8,'#fff9bf');
    }else{
      trace(body,1,b+'9c');trace(edge,6,a+'99');
      fill(spark,g);trace(spark,1.1,'#fffdfa');
    }
  }
  // Ornament spacing is measured in the drawing plane. Repainting after
  // an undo, resize or fold must not reroll the random details.
  function ornament(kind,paths,x,y,angle,n){
    const [body,edge,spark]=paths;
    const j=motif(n), k=motif(n+61);
    const c=cos(angle),s=sin(angle);
    const p=(u,v)=>[x+c*u-s*v,y+s*u+c*v];
    if(kind==='bolt'){
      const d=13*j;
      body.lineTo(...p(0,d));
      if(k>.21){
        const side=j<0?-1:1;
        edge.moveTo(...p(0,d));edge.lineTo(...p(7,d+16*side));
        edge.lineTo(...p(4,d+12*side));edge.lineTo(...p(16+9*k,d+33*side));
      }
    }else if(kind==='fire'){
      const side=k<0?-1:1, h=side*(19+14*j);
      edge.moveTo(...p(-10,0));
      edge.quadraticCurveTo(...p(-9,h*.6),...p(-26,h));
      edge.quadraticCurveTo(...p(7,h*.65),...p(7,0));edge.closePath();
      spark.moveTo(...p(1,0));spark.lineTo(...p(-9,h*.5));
      spark.moveTo(...p(-28,h+7));spark.lineTo(...p(-30,h+10));
    }else if(kind==='petal'){
      const side=k<0?-1:1, h=side*(21+7*j);
      edge.moveTo(x,y);
      edge.bezierCurveTo(...p(-12,h*.65),...p(-4,h*1.5),...p(4,h*.87));
      edge.bezierCurveTo(...p(18,h*1.2),...p(17,h*.2),x,y);
      edge.closePath();
      spark.moveTo(x,y);spark.lineTo(...p(4,h*.56));
    }else if(kind==='stars'){
      const [u,v]=p(0,19*j), r=6+k*4;
      edge.moveTo(u,v);edge.lineTo(u+.02,v);
      spark.moveTo(u+r,v);
      for(let i=1;i<8;i++){
        const d=i%2?r*.21:r;
        spark.lineTo(u+d*cos(i*PI/4),v+d*sin(i*PI/4));
      }
      spark.closePath();
      edge.moveTo(x,y);edge.lineTo(x+.01,y);
    }
  }
  // Cache completed, full-brightness strokes on a separate layer. A moving
  // pen can then repaint just the active stroke, even on a full canvas.
  const historyInk=layer();
  let cached=[], inkScale=1;
  function resetLayer(c){
    const L=ink.canvas.width;
    c.resetTransform();c.globalAlpha=1;c.clearRect(0,0,L,L);
  }
  function renderLines(list,target){
    const L=ink.canvas.width, scale=inkScale, center=L/2;
    resetLayer(source);
    source.translate(center,center);
    source.scale(scale,scale);
    source.lineJoin=source.lineCap='round';
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    for(const stroke of list){
      const bands=new Map();
      const kind=stroke.kind;
      const step={bolt:17,petal:37,fire:16,stars:16,ribbon:Infinity}[kind];
      let lastBand=-1;
      for(let i=stroke.length===1?0:1;i<stroke.length;i++){
        const [x,y,born,d]=stroke[i];
        const band=Math.round(16*opacity(clock-born)/strength);
        if(!band)continue;
        const key=band;
        if(!bands.has(key))bands.set(key,{kind,band,paths:[new Path2D(),new Path2D(),new Path2D()]});
        const {paths}=bands.get(key);
        const [u,v,,start]=stroke[Math.max(0,i-1)];
        left=Math.min(left,u,x);right=Math.max(right,u,x);
        top=Math.min(top,v,y);bottom=Math.max(bottom,v,y);
        const body=paths[0];
        if(band!==lastBand)body.moveTo(u,v);
        if(!i){
          ornament(kind,paths,x,y,0,stroke.seed);
          body.lineTo(x+.01,y);
        }else{
          if(kind!=='ribbon'){
            const heading=Math.atan2(y-v,x-u);
            for(let j=Math.max(Math.floor(start/step)+1,Math.floor(d/step)-12);j<=Math.floor(d/step);j++){
              const f=(j*step-start)/(d-start);
              ornament(kind,paths,u+(x-u)*f,v+(y-v)*f,heading,j+stroke.seed);
            }
          }
          body.lineTo(x,y);
        }
        lastBand=band;
      }
      for(const {kind,band,paths} of bands.values())drawBand(kind,paths,schemes[paletteIdx],band/16);
    }
    if(left===Infinity)return;
    const x=(left-60)*scale, y=(top-60)*scale;
    const dx=(right-left+120)*scale, dy=(bottom-top+120)*scale;
    target.save();target.translate(center,center);
    for(let i=0;i<order*2;i++){
      target.drawImage(source.canvas,x+center,y+center,dx,dy,x,y,dx,dy);
      target.scale(1,-1);
      if(i%2)target.rotate(tau/order);
    }
    target.restore();
  }
  function paint(){
    const latest=strokes.at(-1)?.at(-1);
    strength=latest?opacity(clock-latest[2]):0;
    resetLayer(ink);
    const current=active || flourish?.stroke;
    const solid=strokes[0]?.[0] && clock-strokes[0][0][2]<=fullLight;
    const count=solid ? strokes.length-(current?1:0) : 0;
    if(cached.length>count || cached.some((item,i)=>item!==strokes[i])){
      cached=[];
      resetLayer(historyInk);
    }
    if(count>cached.length){
      renderLines(strokes.slice(cached.length,count),historyInk);
      cached=strokes.slice(0,count);
    }
    if(count)ink.drawImage(historyInk.canvas,0,0);
    if(count<strokes.length)renderLines(strokes.slice(count),ink);
    paintedAt=clock;
    rebuild=false;
    $('#undo').disabled=!latest;
  }
  function begin(){
    flourish=null;
    active=[];
    active.kind=brush;
    active.seed=++serial*23;
    strokes.push(active);
  }
  function append(stroke,x,y){
    const last=stroke.at(-1);
    const length=last?Math.hypot(x-last[0],y-last[1]):0;
    if(last && length<4)return;
    if(stroke.length>=420){
      let write=0;
      for(let i=0;i<stroke.length;i+=2)stroke[write++]=stroke[i];
      stroke.length=write;
    }
    stroke.push([x,y,clock,(last?.[3]||0)+length]);
    dirty=rebuild=true;
  }
  function grow(stroke){
    const [x,y]=stroke.at(-1);
    const a=Math.atan2(y,x);
    flourish={stroke,x,y,a,age:0,index:0,waves:1+serial%3};
    if(reduced || !playing)extend(2);
  }
  function extend(dt){
    if(!flourish)return;
    const f=flourish;
    f.age+=dt;
    const end=Math.min(90,Math.floor(f.age*60));
    while(f.index<end){
      const u=++f.index/90;
      const q=f.a+PI/order*(u+.68*sin(f.waves*PI*u));
      const d=238-128*cos(u*PI*f.waves);
      const blend=ease(u*3);
      append(f.stroke,f.x*(1-blend)+d*cos(q)*blend,f.y*(1-blend)+d*sin(q)*blend);
    }
    if(end===90)flourish=null;
  }
  function pen(x,y,start){
    if(!w)frame();
    const dx=(x*w/innerWidth-cx)/size, dy=(y*h/innerHeight-cy)/size;
    const u=dx*cos(angle)+dy*sin(angle), v=dy*cos(angle)-dx*sin(angle);
    if(start){switched=-1;finish();begin()}
    if(!active)return;
    const now=performance.now(),prev=active.at(-1);
    if(prev && playing && !reduced){
      const velocity=Math.hypot(u-prev[0],v-prev[1])/Math.max(8,now-previousMove);
      impulse=Math.max(impulse,Math.min(1,velocity*.45));
    }
    previousMove=now;
    append(active,u,v);
    if(typeof BloomAudio!=='undefined'){
      if(start)BloomAudio.pulse('rift',x/innerWidth,y/innerHeight);
      else BloomAudio.stroke(x/innerWidth,y/innerHeight,16);
    }
  }
  function finish(pinch=false,released=false){
    if(active && (!active.length || (pinch && active.at(-1)[3]<28))){
      strokes.pop();rebuild=dirty=true;
    }else if(active && released && auto)grow(active);
    if(strokes.length>32){strokes.shift();rebuild=dirty=true}
    active=null;
  }

  function save(){
    switched=-1;frame();
    surface.toBlob(blob=>{
      if(!blob)return;
      const a=document.createElement('a');
      a.href=URL.createObjectURL(blob);
      a.download='万镜迷宫-'+order+'折-'+Date.now()+'.png';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    });
  }
  function undo(){
    switched=-1;flourish=null;finish();strokes.pop();
    $('#undo').disabled=!strokes.length;
    rebuild=dirty=true;
  }
  function clear(){
    flourish=null;impulse=0;switched=-1;
    finish();strokes=[];$('#undo').disabled=true;rebuild=dirty=true;
  }
  function invalidate(){
    cached=[];resetLayer(historyInk);rebuild=true;
  }
  function label(){
    invalidate();
    $('#dive').lastChild.textContent=order+' 折';
    $('#dive').title='切换镜面折数';
  }
  function transition(){
    if(reduced || !playing || !w)return;
    snapshot.canvas.width=w;snapshot.canvas.height=h;
    snapshot.drawImage(surface,0,0);
    switched=performance.now();
  }
  $('#brush').onchange=e=>{brush=e.target.value;canvas.focus()};
  $('#autoInk').onclick=()=>{
    auto=!auto;
    $('#autoInk').setAttribute('aria-pressed',String(auto));
    if(!auto){flourish=null;return}
    if(!active && !strokes.length){
      begin();append(active,68,0);finish(false,true);
    }
  };
  $('#plain').onclick=()=>{
    plain=!plain;
    $('#plain').setAttribute('aria-pressed',String(plain));
    dirty=true;
  };
  $('#shuffle').onclick=()=>{
    transition();
    variant=(variant+1+Math.floor(Math.random()*4))%5;
    order=orders[(orders.indexOf(order)+1+Math.floor(Math.random()*(orders.length-1)))%orders.length];
    label();
    applyPalette(paletteIdx+1+Math.floor(Math.random()*3));
    rebuild=dirty=true;
    if(typeof BloomAudio!=='undefined')BloomAudio.pulse('rift');
  };
  function fold(){
    transition();
    order=orders[(orders.indexOf(order)+1)%orders.length];
    label();rebuild=dirty=true;
    if(typeof BloomAudio!=='undefined')BloomAudio.chime(440+order*44,1.2,.08,'sine');
  }
  // A temporary light pen for an empty concert stage. Never add anything
  // to the user's stroke history, and let a real brush take over at once.
  function lightPen(c,colors){
    const phase=rhythm.local, split=rhythm.flare;
    const draw=ease(phase/1.15);
    if(!draw)return;
    c.save();
    c.rotate(.37*phase);
    const path=new Path2D();
    let x,y;
    for(let i=0;i<=132;i++){
      const q=draw*i/132;
      const r=48+q*(312+48*split)+54*sin(tau*q*2-phase*2)*q;
      const a=(PI/order)*(.97*sin(3*PI*q+phase)+.24*sin(9*PI*q+phase*.77));
      x=r*cos(a);y=r*sin(a);
      path.lineTo(x,y);
    }
    for(let k=0;k<order;k++){
      c.rotate(tau/order);
      for(let side=0;side<2;side++){
        c.scale(1,-1);
        c.strokeStyle=colors[side];
        c.lineWidth=10;c.globalAlpha=.14;c.stroke(path);
        c.lineWidth=2.1;c.globalAlpha=.8;c.stroke(path);
        c.strokeStyle=colors[2];c.lineWidth=.78;c.globalAlpha=.84;c.stroke(path);
        flare(c,x,y,9+11*rhythm.pulse,colors[2]);
        if(split>.01){
          c.save();c.rotate(.24*split);c.scale(.67,.67);
          c.lineWidth=3;c.globalAlpha=split*.7;c.stroke(path);c.restore();
        }
      }
    }
    c.restore();
  }
  function frame(){
    const ratio=Math.min(1.8,devicePixelRatio,2000/innerWidth,1700/innerHeight);
    const W=Math.round(innerWidth*ratio),H=Math.round(innerHeight*ratio);
    if(w!==W||h!==H){
      surface.width=w=W;surface.height=h=H;
      cx=w/2;cy=h*.475;unit=Math.min(w*.352,h*.27);
      crystal.canvas.width=880;crystal.canvas.height=660;
      const extent=Math.ceil(Math.hypot(w,h)*1.08);
      const side=Math.min(extent,1536);
      inkScale=unit/400*side/extent;
      for(const c of [source,ink,historyInk])c.canvas.width=c.canvas.height=side;
      cached=[];
      switched=-1;
      rebuild=true;
    }
    if(lastPalette!==paletteIdx){lastPalette=paletteIdx;invalidate()}
    const p=t*tau/24, colors=schemes[paletteIdx];
    const [a,b,g]=colors;
    const live=rhythm && !reduced;
    const bass=live?rhythm.pulse:0, split=live?rhythm.flare:0;
    angle=yaw*.58+(live?rhythm.travel*.065:0);
    size=unit*zoom/400;
    if(rebuild)paint();
    if(!plain)facet(p,colors);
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
    if(!plain){
      c.save();
      const breath=1+.13*impulse+.13*bass+.08*split;
      c.scale(breath,breath);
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
      c.restore();
    }
    if(split>0 && !plain){
      for(let i=0;i<order;i++){
        c.save();
        c.rotate(i*tau/order+p*.4);
        c.translate(305+115*(1-split),0);
        rosette(c,.18+.07*bass,-p*3,split*.84);
        c.restore();
      }
    }
    if(rhythm?.recital && !plain && !strokes.length)lightPen(c,colors);
    if(strokes.length){
      const half=ink.canvas.width/(2*inkScale);
      for(let i=0;i<4;i++){
        c.save();c.scale(.42**i,.42**i);c.rotate(i*(.28+.3*sin(p)));
        if(live && !active){
          const breathe=1+.09*bass+.11*split;
          c.scale(breathe,breathe);
          if(i===0 && split>.01){
            for(const side of [-1,1]){
              c.save();c.rotate(side*split*.19);c.scale(.84,.84);
              c.globalAlpha=strength*split*.48;
              c.drawImage(ink.canvas,-half,-half,2*half,2*half);
              c.restore();
            }
          }
        }
        c.globalAlpha=strength*(i===0?1:.52);
        c.drawImage(ink.canvas,-half,-half,2*half,2*half);
        c.restore();
      }
    }
    if(!plain){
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
    if(!playing)switched=-1;
    if(switched>=0){
      const blend=ease((performance.now()-switched)/380);
      c.resetTransform();c.globalCompositeOperation='source-over';
      c.globalAlpha=1-blend;c.drawImage(snapshot.canvas,0,0);
      c.globalAlpha=1;
      if(blend>=1)switched=-1;
    }
  }
  return {advance,togglePin,frame,pen,finish,undo,clear,fold,label,save};
}
