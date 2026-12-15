// A continuous 24-second flight. Sample paths by time so scrubbing works backwards.
function riftFrame(w,h,unit,dot){
  const open=ease(t/5), cross=ease((t-5)/9), emerge=ease((t-12)/5);
  const close=ease((t-19)/5);
  const warp=open*(1-emerge), ice=emerge*(1-close);
  const camera=4.5-12*cross;
  const tilt=(pitch-.91)*.13/zoom;
  const rush=rhythm && !reduced ? rhythm.flare : 0;
  const beat=rhythm ? rhythm.pulse : 0;
  const roll=yaw+t*tau/24+(rhythm?rhythm.travel*.16:0);
  const sx=unit*9*zoom/w, sy=unit*9*zoom/h;
  const blue=[.06,.63,1], violet=[.42,.14,1], pearl=[.65,1,1];
  const mix=[0,0,0];
  const cs=cos(tilt), sn=sin(tilt);
  const bend=z=>.47*sin(.81*z)*sin(PI*clamp(-z/12,0,1));
  const offset=bend(camera-1)*warp;

  // The red flower uncoils into a fluted tunnel. Its far end closes as a blue lily.
  for(let i=0;i<beads.length;i++){
    const b=beads[i], u=b.u, j=b.jitter;
    const a=b.angle + roll + .17*sin(2*tau*t/24+u*4);
    const x=b.r*cos(a), y=b.r*sin(a);
    const fY=b.height*cos(.91)-y*sin(.91), fZ=y*cos(.91)+b.height*sin(.91);
    const along=clamp(u*.82+.18*j,0,1);
    const zTunnel=1.2-14*along;
    const theta=a+along*9+.35*sin(7*along+t);
    const radius=1.04+.22*cos(6*b.angle+along*7)+.09*sin(14*along-t*2)+.15*b.height;
    const z=fZ*(1-warp)+warp*zTunnel-12*emerge;
    const px=x*(1-warp)+warp*(radius*cos(theta)+bend(zTunnel))-offset;
    const py=fY*(1-warp)+warp*radius*sin(theta);
    const depth=camera-z;
    const distance=depth*cs-py*sn;
    if(distance<.2)continue;
    let dx=px*sx/distance, dy=(py*cs+depth*sn)*sy/distance;
    if(Math.abs(dx)>1.1||Math.abs(dy)>1.1)continue;
    let boost=0;
    if(typeof pointer!=='undefined' && pointer.active){
      const rx=dx-pointer.nx, ry=dy+.05-pointer.ny;
      const dist=Math.hypot(rx,ry);
      if(dist<.32){
        const k=(1-dist/.32);
        const f=k*k;
        dx+=(-ry/(dist+.03))*f*.09+rx*f*.08;
        dy+=(rx/(dist+.03))*f*.09+ry*f*.08;
        boost=f*.65;
      }
    }
    const tone=i%17===0?pearl:i%3?blue:violet;
    const chill=ice+warp*(.16+.84*along);
    for(let k=0;k<3;k++)mix[k]=b.color[k]*(1-chill)+tone[k]*chill;
    const glow=(.64+beat*.38+rush*.22+.32*sin(j*31+t*tau/3))*(1-.25*warp)+boost;
    point(dx,dy+.05,b.size*dot*clamp(4.5/distance,.62,3)*(1+.76*warp),mix,glow);
  }

  // Curved streamers run along the throat, then fan out beyond the exit.
  // Three nested rings of photons mark the vanishing point.
  if(warp>0){
    for(let n=0;n<4200;n++){
      const band=n%3, p=n/4200, a=p*tau+roll;
      const wave=sin(a*7-t*2+band*2);
      const size=.38+.12*band+.035*wave+.08*sin(n*153.7)**5;
      const z=-13.5+band*.5+.36*cos(a*5-t);
      const y=size*sin(a), d=(camera-z)*cs-y*sn;
      const x=size*cos(a)-offset;
      point(x*sx/d,.05+(y*cs+(camera-z)*sn)*sy/d,
        dot*(2+2*sin(n*42)**2),band===0?pearl:band===1?blue:violet,
        (.19+.12*wave)*warp*warp);
    }
  }
  const energy=warp+.75*ice;
  if(energy<.002)return;
  const boost=(typeof holdState!=='undefined' && holdState.active)?(1+holdState.charge*1.4):1;
  const flight=rhythm ? rhythm.travel*3.2 + (reduced?0:18*ease(rhythm.bloom/2)) : 15*cross+t*.34*boost;
  const segments=6;
  for(let i=0;i<850;i++){
    const [a,v,j,f]=stars[i];
    const trail=(.09+.44*f*f)*(1+cross)*boost*(1+beat*1.8+rush*2.8);
    const color=j<.11?gold:j<.36?pearl:j<.72?violet:blue;
    const head=(v*18+flight)%18-14;
    const alpha=energy*ease((head+14)/2)*(.28+.72*j);
    let prevX,prevY;
    for(let k=0;k<=segments;k++){
      const q=k/segments, z=head-trail*q;
      const theta=tau*a+roll+z*.72+.17*sin(t+z);
      const r=(.34+.93*j)*(1+ice*1.1);
      const x=r*cos(theta)+bend(z)-offset, y=r*sin(theta);
      const depth=camera-z, d=depth*cs-y*sn;
      if(d<.25)continue;
      const dx=x*sx/d, dy=(y*cs+depth*sn)*sy/d+.05;
      if(k===0)point(dx,dy,(2+4*f)*dot*clamp(4/d,.6,4),color,alpha);
      if(prevX!==undefined){
        streak(prevX,prevY,color,alpha*(1-q+1/segments));
        streak(dx,dy,color,alpha*(1-q));
      }
      prevX=dx;prevY=dy;
    }
  }
}
