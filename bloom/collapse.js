// A stylized thin lens and a tilted disk. Sample every orbit from the clock
// rather than integrating velocities so even the explosion can run backwards.
function makeHorizon(){
  const dust=Array.from({length:6500},()=>({
    x:random()*2-1, y:(random()+random()+random()-1.5)*(.08+.36*random()),
    light:random(), scale:random()
  }));
  const gas=Array.from({length:15000},(_,i)=>({
    orbit:random()*tau, radius:random()**1.8,
    scatter:random()-.5, phase:random()*tau, spark:i%23===0
  }));
  const themes=[
    {amber:[1,.29,.044],ivory:[1,.73,.33],cyan:[.12,.72,1],indigo:[.32,.32,1],copper:[1,.13,.035],white:[.78,.92,1]},
    {amber:[.96,.38,.72],ivory:[1,.8,.92],cyan:[.62,.45,1],indigo:[.38,.18,.88],copper:[.82,.16,.52],white:[.96,.88,1]},
    {amber:[.18,.78,1],ivory:[.82,.96,1],cyan:[.55,.95,1],indigo:[.22,.42,1],copper:[.1,.45,.92],white:[.9,1,1]},
    {amber:[1,.58,.12],ivory:[1,.92,.58],cyan:[1,.36,.18],indigo:[.95,.18,.12],copper:[.95,.25,.05],white:[1,.96,.82]}
  ];
  return function horizon(w,h,unit,dot){
    const {amber,ivory,cyan,indigo,copper,white}=themes[typeof paletteIdx==='number'?paletteIdx%themes.length:0];
    const time=rhythm?rhythm.time*.39:t*tau/24;
    const pulse=rhythm?.pulse || 0;
    const fall=ease((t-10)/4), burst=ease((t-14)/4.9), settle=ease((t-19)/5);
    const energy=fall-settle;
    const cx=lensX*w*.5, cy=lensY*h*.5;
    const base=unit*.48*zoom*(rhythm?1+.07*pulse+.06*rhythm.energy:1);
    const radius=base*(1+.08*sin(time)+.2*sin(energy*PI)-.72*energy);
    const pull=ease((t-6)/7)*(1-ease((t-14)/4));
    const jets=ease((t-11.6)/2.6)*(1-ease((t-16.4)/3.5));
    const spinPhase=time*2.2+fall*4.8;
    const breath=reduced?0:pulse;
    const lens=radius*(1.84+.28*sin(time*2));
    const tilt=.26+.21*sin(yaw)+.24*pull, ct=cos(tilt),st=sin(tilt);
    const flatten=.16+.07*sin(yaw*1.4)+.12*pull;
    function emit(x,y,size,color,alpha){
      point((x+cx)*2/w,(y+cy)*2/h,size*dot,color,alpha);
    }
    function disk(x,y,size,color,alpha){
      emit(x*ct-y*st,x*st+y*ct,size,color,alpha);
    }

    // Split each star into the two images of a point lens. The inner
    // image is hidden when it falls behind the event horizon.
    function lensStar(x,y,size,color,alpha){
      const r=Math.sqrt(x*x+y*y)+.001;
      const outer=.5*(1+Math.sqrt(1+4*lens*lens/(r*r)));
      const twist=pull*3.9/(1+(r/base)**2*.35), c=cos(twist), s=sin(twist);
      const X=x*c-y*s, Y=x*s+y*c;
      emit(X*outer,Y*outer,size,color,alpha);
      if((outer-1)*r>radius)emit(X*(1-outer),Y*(1-outer),size,color,alpha*.64);
    }
    for(const [x,y,z,f] of stars)
      lensStar((x-.5)*w-cx,(y-.5)*h-cy,1+z*z*5,f>.5?white:ivory,.2+.55*f);
    for(const b of dust){
      const x=b.x*w*.72, y=b.y*unit*2-.32*x+unit*.15*sin(4*b.x+time);
      lensStar(x-cx,y-cy,1.6+3.4*b.scale,b.light>.74?cyan:indigo,.11+.63*b.light**4);
    }

    // Broad, softly glowing rear arc and a thinner secondary image below.
    for(let i=0;i<gas.length;i++){
      const g=gas[i], u=g.radius;
      const r=radius*(1.22+u*3.12);
      const phase=g.orbit+time*Math.round(9-7*u)+fall*(6-4*u);
      const x=r*cos(phase), z=sin(phase);
      const ripple=.024*sin(phase*5+u*34-time*4)+g.scatter*(.042+.14*u);
      const brightness=(1-u*.88)*(.47+.33*sin(g.phase+time*5))*(1-.42*cos(phase));
      const tint=g.spark?white:u<.09?ivory:u<.45?amber:copper;
      const size=g.spark?5.6:2.2+1.6*(1-u);
      const bands=.78+.27*sin(phase*2-23*u+time*2)+.14*sin(phase*5+u*52);
      const glow=brightness*(1-.66*energy)*bands*1.32;
      if(z>0){
        const top=(1.19+.99*u)*z+flatten*z*u*2+ripple;
        disk(x,radius*top,size,tint,glow);
        disk(x,-radius*(.98*z+.44*u*z+ripple),size*.73,amber,glow*.52);
      }else{
        disk(x,radius*(z*flatten*r/radius+ripple),size,tint,glow);
      }
      if(i%5===0){
        const y=z>0?radius*((1.19+.99*u)*z+flatten*z*u*2+ripple):z*flatten*r+radius*ripple;
        disk(x,y,15+13*(1-u),amber,.069*glow);
      }
      if(energy>0){
        const a=g.orbit+u*3+time;
        const shock=base*(.21+(2.15+3.5*u)*burst);
        const shell=shock*(1+.042*sin(12*a+time*3)+.08*g.scatter);
        const fade=energy*ease((t-14)/.82)*(1-.67*burst)*(.42+g.scatter*.62);
        disk(shell*cos(a),shell*sin(a)*(.81+.37*g.scatter),size,
          g.spark?white:u<.33?cyan:indigo,fade);
      }
    }
    // Thin orbital filaments give the disk a visible direction of travel.
    function trail(x,y,color,light){
      streak((cx+x*ct-y*st)*2/w,(cy+x*st+y*ct)*2/h,color,light);
    }
    for(let lane=0;lane<18;lane++){
      const u=(lane/18)**1.54;
      const r=radius*(1.23+u*2.7);
      let px,py;
      for(let i=0;i<=180;i++){
        const a=tau*i/180;
        const z=sin(a), x=r*cos(a);
        const y=(z>0?radius*(1.2+u)*z:r*flatten*z)+radius*.018*sin(a*6+lane+time*4);
        if(i){
          const glow=(.18+.13*sin(a*4+lane-time*9))*(1-u)*(1-energy);
          const c=lane%3===0?ivory:amber;
          trail(px,py,c,glow);
          trail(x,y,c,glow);
        }
        px=x;py=y;
      }
    }
    // Tidal streams. The far field winds into the orbit, with hot cores
    // and cool tails. Every sample uses show time so a rewind retraces it.
    const intake=(.64+.95*pull)*(1-ease((t-14)/2))+settle*.64;
    if(intake>.005){
      for(let k=0;k<108;k++){
        const [v,j,f,s]=stars[k];
        const phase=(v+time*.42+pull*.67)%1;
        const head=1-phase;
        const visibility=sin(PI*phase)*intake*(.35+.65*f);
        let px,py;
        for(let n=0;n<=29;n++){
          const q=n/29, d=head+q*(.14+.32*s);
          const orbit=radius*1.09+base*(1.9+4.4*j)*d*d;
          const a=k*2.39996+spinPhase*.36+3.7/(.48+d);
          const x=orbit*cos(a);
          const y=orbit*sin(a)*(.37+.65*f)+base*(j-.5)*d;
          const light=visibility*(1-q)**1.55;
          if(n && x*x+y*y>radius*radius && px*px+py*py>radius*radius){
            const color=q>.45?indigo:j>.39?cyan:amber;
            trail(px,py,color,light*.92);trail(x,y,color,light*.72);
            if(n%3===1)disk(x,y,n===1?6:3.2,n===1?white:color,light);
            if(n%4===1)disk(x,y,11,color,light*.12);
          }
          px=x;py=y;
        }
      }
    }
    // Doppler-bright rim and diffraction around the near limb.
    const glint=(1-.8*energy)*(.76+.22*sin(spinPhase));
    const limb=-radius*1.19;
    for(let i=0;i<108;i++){
      const u=i/108, fade=(1-u)**3*glint;
      const reach=base*u;
      for(const side of [-1,1]){
        disk(limb+side*reach,0,4,ivory,fade*.73);
        disk(limb,side*reach*.25,2.3,amber,fade*.35);
      }
      if(i%9===0)disk(limb,0,24+reach*1.6,amber,fade*.15);
    }
    // Twin jets emerge perpendicular to the disk. Two wound filaments
    // surround a narrower, hotter core and open into knots along the axis.
    if(jets>.001){
      for(let i=0;i<3700;i++){
        const g=gas[i], d=(g.radius+time*1.43)%1;
        const side=i%2?1:-1;
        const y=side*(radius*.7+base*d*(4.9+.6*breath)*jets);
        const helix=d*18-spinPhase*3+side*1.8;
        const width=base*(.021+.18*d)*(.68+.32*sin(helix*.81));
        const x=width*(g.scatter*1.65+(i%3?sin(helix+Math.floor(i/2)*PI):.09)) + base*.085*sin(d*8+time*5)*d;
        const hot=jets*(1-d)**.85*(.85+.4*cos(helix+g.phase));
        disk(x,y,2.3+2.1*g.scatter,i%3?cyan:white,hot);
        if(i%6<2)disk(x,y,22+24*d,indigo,hot*.13);
      }
      for(let j=0;j<8;j++){
        const d=(j/8+time*.69)%1;
        const y=(radius*.7+base*4.9*jets*d);
        const width=base*(.06+.18*d);
        for(let n=0;n<58;n++){
          const a=tau*n/58;
          for(const side of [-1,1])disk(width*cos(a),side*(y+width*.29*sin(a)),2.5,cyan,jets*(1-d)*.58);
        }
      }
    }
    if(energy>0){
      // A spreading shell remains visible as the far spokes fly out.
      const wave=1-(1-clamp((t-14)/6,0,1))**2;
      for(let i=0;i<2800;i++){
        const a=tau*i/2800;
        const d=base*(.35+3.1*wave+.052*sin(a*18+time*9)+.012*cos(i*27));
        const light=energy*ease((t-14)/.45)*(.46+.26*sin(a*12+time*8));
        disk(d*cos(a),d*sin(a)*(.58+.42*wave),i%5?2.8:10,i%5?cyan:indigo,light);
      }
      for(const [u,v,j,f] of stars){
        const a=tau*u+time*.25;
        const reach=base*(.22+burst*(2+v*5));
        const length=reach*(.08+j*.35);
        const x=cos(a),y=sin(a)*.85;
        const c=f>.8?white:cyan;
        const glow=energy*Math.sin(PI*burst)*.83;
        trail((reach-length)*x,(reach-length)*y,c,0);
        trail(reach*x,reach*y,c,glow);
        disk(reach*x,reach*y,3+4*f,c,glow);
      }
    }
    for(let i=0;i<2400;i++){
      const a=i*tau/2400;
      const r=radius*(1+.009*sin(a*18+time*5));
      const light=.36+.23*cos(a-2.6)+.16*pull;
      disk(r*cos(a),r*sin(a),2.6,energy>.6?cyan:ivory,light);
      if(i%4===0)disk(r*cos(a),r*sin(a),16,amber,light*.24);
      if(i%2===0)disk(1.043*r*cos(a),1.043*r*sin(a),2.1,ivory,light*.58);
    }
  };
}
