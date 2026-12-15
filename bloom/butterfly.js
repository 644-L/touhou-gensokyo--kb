// The same motes form a swallowtail, a flock and a flowering cherry tree.
// Keep geometry independent of the other acts' random effects.
function makeButterfly(){
  let seed=711;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const wings=[], branches=[], blooms=[];
  const add=(x,y,kind,size,light)=>wings.push({x,y,kind,size,light});
  // Curved veins from the thorax to the scalloped outer margin.
  for(const side of [-1,1]){
    for(const upper of [true,false]){
      for(let i=0;i<4100;i++){
        const v=rand(), edge=i<590, vein=i>=590&&i<1600;
        const u=vein?Math.round(v*9)/9:v;
        const q=edge?1:Math.sqrt(rand());
        const lobes=.041*(1-cos(18*PI*u));
        const x=upper? .46+1.93*u-1.36*u*u-lobes : .98-.68*u*u-lobes;
        const y=upper? .74+.91*u-1.59*u*u-lobes : .04-1.03*u+.26*u*u+lobes;
        const bend=.14*sin(PI*q);
        const X=.015+q*x+bend*(u-.6);
        const Y=.04+q*y+bend*(upper?1:-1);
        const pearl=Math.abs(q-.87)<.026&&cos(u*18*PI)<-.45;
        const stripe=Math.abs(q-.72-.053*sin(u*PI*5))<.024;
        const kind=pearl?3:edge?1:vein?2:stripe?0:q>.78?4:5;
        add(side*X,Y,kind,pearl?6:edge||vein?2.9:2+rand()*2,
            pearl?1.1:edge?.66:vein?.52:stripe?.63:.12+.26*rand());
      }
    }
    for(let i=0;i<510;i++){
      const u=rand();
      if(i<340)add(side*(.54+.21*u+.04*sin(6*u)+.045*rand()*(1-u)),-.45-.65*u,1,3,.57);
      else add(side*(.016+.25*u*u),.16+.4*u-.07*u**5,3,u>.96?5:2.4,.67);
    }
    for(let i=0;i<190;i++){
      const u=rand();
      add(side*rand()*.035*(1-u*u),.18-.57*u,3,3,.63);
    }
  }
  // Tapered branching with flower clusters at the tips.
  function branch(x,y,z,a,len,level){
    const bend=(rand()-.5)*.42, dz=(rand()-.5)*len*.9;
    for(let j=0;j<12;j++){
      const angle=a+bend*sin(tau*j/12);
      const dx=cos(angle)*len/12, dy=sin(angle)*len/12;
      const width=.0012*level**1.85;
      for(let i=0;i<level*2;i++){
        const u=rand(), off=(rand()-.5)*width;
        branches.push([x+dx*u-off*sin(angle),y+dy*u+off*cos(angle),z+dz*u/12]);
      }
      x+=dx;y+=dy;z+=dz/12;
    }
    if(level<=2)blooms.push([x,y,z]);
    if(level===1)return;
    const fork=level===7?.84:.28+rand()*.49;
    for(const side of [-1,1]){
      const next=a*.76+PI*.12+side*fork;
      branch(x,y,z,next,len*(.64+rand()*.21),level-1);
    }
  }
  branch(0,-.78,0,1.49,.49,7);
  const crownSize=blooms.length;
  for(let i=0;i<9;i++)branch(0,-.77,0,(i%2?PI:0)+(i%2?1:-1)*rand()*.22,.18+rand()*.26,2);
  const tree=wings.map((_,i)=>{
    const wood=i<6200;
    const [x,y,z]=wood?branches[Math.floor(rand()*branches.length)]:blooms[Math.floor(rand()*crownSize)];
    const a=rand()*tau, d=wood?0:Math.sqrt(rand())*.235;
    return [x+d*cos(a),Math.max(-.96,y+d*sin(a)*.66),z+d*(rand()-.5),wood];
  });
  // Interleave both wings so each miniature has two fore- and hindwings.
  const flock=Array.from({length:270},()=>({
    phase:rand()*tau,r:.15+rand()*1.55,z:rand()-.5,beat:rand()*3+6,scale:.02+rand()**3*.092
  }));
  const ice=[.13,.64,1], violet=[.55,.16,1], pink=[1,.29,.62], moon=[.85,1,1];
  const bark=[1,.53,.36], pearl=[1,.74,.92];
  let last=0;
  return function butterflyFrame(w,h,unit,dot){
    const now=performance.now();
    const dt=Math.min(.1,(now-last)/1000);
    last=now;
    const phase=t*tau/24;
    const split=ease((t-4)/2.5)*(1-ease((t-12)/3.8));
    const blossom=ease((t-12)/3.8)*(1-ease((t-20)/4));
    const big=1-split-blossom;
    const flap=.36+.45*sin(phase*14)+(rhythm?.pulse || 0)*.35;
    const ca=cos(flap),sa=sin(flap);
    const turn=touring?.31*sin(yaw):yaw, tilt=pitch-.91;
    const cy=cos(turn),sy=sin(turn),ct=cos(tilt),st=sin(tilt);
    const palette=paletteIdx===1?[pink,moon,ice,pearl,violet,rose]:[rose,gold,coral,moon,scarlet,rose];
    const scale=unit*zoom;
    const follow=pointer.active||holdState.active;
    const pull=holdState.active?holdState.charge:(rhythm?.gather || 0)*.84;
    const aimX=follow?pointer.nx*w/(2*scale):0;
    const aimY=follow?(pointer.ny-.05)*h/(2*scale):0;
    // The timeline waits before blossom while a held swarm keeps flying.
    const flight=holdState.active?8+Math.max(0,now-holdState.startMs-260)/1000:t;
    for(const f of flock){
      const response=1-Math.exp(-dt*(5+f.phase*2));
      f.aimX=(f.aimX||0)*(1-response)+aimX*response;
      f.aimY=(f.aimY||0)*(1-response)+aimY*response;
      const a=f.phase+flight*(.42+.31*f.z);
      const rad=f.r*(1-.86*pull)*(rhythm?1+.22*rhythm.pulse:1);
      f.x=cos(a)*rad+f.aimX*(.65+.35*pull);
      f.y=sin(a)*rad*.56+.16*sin(flight*2+f.phase)+f.aimY*(.65+.35*pull);
      f.depth=f.z+.32*cos(a*2);
      f.wing=.6+.39*sin(flight*f.beat+f.phase);
      f.bank=.85*sin(a*2)+.24*cos(flight*3+f.phase);
      f.c=cos(f.bank); f.s=sin(f.bank);
    }
    const tint=[0,0,0];
    for(let i=0;i<wings.length;i++){
      const b=wings[i], f=flock[Math.floor(i/2)%flock.length];
      const [tx,ty,tz,wood]=tree[i];
      // Each pair of points charts matching left and right wing margins.
      const angle=Math.floor(i/(flock.length*2))*tau/33;
      const width=.45+.41*sin(2*angle)+.11*sin(angle);
      const X=(i%2?1:-1)*width*f.scale*f.wing, Y=.74*sin(angle)*f.scale;
      const x=big*b.x*ca+split*(f.x+X*f.c-Y*f.s)+blossom*tx;
      const y=big*(b.y+.048*sin(phase*14))+split*(f.y+X*f.s+Y*f.c)+blossom*(ty+.014*sin(t*2+tx*5));
      const z=big*Math.abs(b.x)*sa+split*f.depth+blossom*tz;
      const depth=z*cy-x*sy;
      const lens=4.8/(4.8-depth*ct-y*st);
      const sx=(x*cy+z*sy)*2*scale*lens/w;
      const vy=.05+(y*ct-depth*st)*2*scale*lens/h;
      const color=palette[b.kind];
      const bud=wood?bark:paletteIdx===1?(i%5?pink:pearl):palette[i%4];
      for(let j=0;j<3;j++)tint[j]=color[j]+blossom*(bud[j]-color[j]);
      const size=big*b.size+split*(1.35+f.scale*28)+blossom*(wood?3.7:2.4+2.5*(i%7)/7);
      point(sx,vy,size*dot*lens,tint,(big*b.light+split*.67+blossom*(wood?.48:.35))*(.89+.19*sin(i+t*3)));
    }
    // Drifting petals, placed in front of and behind the crown.
    for(const [u,v,d,k] of stars){
      const x=(u-.5)*3.8+.19*sin(t*.83+v*21);
      const y=1.42-((v+t*(.036+.054*k))%1)*2.84;
      const a=2*t+v*23;
      const px=x*unit*2/w, py=y*unit*2/h;
      point(px,py,(2+5*d)*dot,palette[3],(.07+.6*blossom)*k);
      if(blossom>.01 && d>.42){
        for(let j=1;j<5;j++)point(px+cos(a)*j*dot*2/w,py+sin(a)*j*dot*2/h,
          (5-j)*dot,paletteIdx===1?pink:coral,blossom*k*.65);
      }
    }
  };
}
