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
    const time=t*tau/24;
    const fall=ease((t-10)/4), burst=ease((t-14)/6), settle=ease((t-19)/5);
    const energy=fall-settle;
    const cx=lensX*w*.5, cy=lensY*h*.5;
    const base=unit*.39*zoom*(rhythm?1+.14*rhythm.pulse+.1*rhythm.energy:1);
    const radius=base*(1+.16*sin(time)-.71*fall+.71*settle);
    const lens=radius*(1.84+.28*sin(time*2));
    const tilt=.24+.18*sin(yaw), ct=cos(tilt),st=sin(tilt);
    const flatten=.16+.07*sin(yaw*1.4);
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
      emit(x*outer,y*outer,size,color,alpha);
      if((outer-1)*r>radius)emit(x*(1-outer),y*(1-outer),size,color,alpha*.64);
    }
    for(const [x,y,z,f] of stars)
      lensStar((x-.5)*w-cx,(y-.5)*h-cy,1+z*z*5,f>.5?white:ivory,.2+.55*f);
    for(const b of dust){
      const x=b.x*w*.72, y=b.y*unit*2-.32*x+unit*.15*sin(4*b.x+time);
      lensStar(x-cx,y-cy,1.4+3*b.scale,b.light>.74?cyan:indigo,.055+.41*b.light**4);
    }

    // Broad, softly glowing rear arc and a thinner secondary image below.
    for(let i=0;i<gas.length;i++){
      const g=gas[i], u=g.radius;
      const r=radius*(1.22+u*3.12);
      const phase=g.orbit+time*Math.round(9-7*u)+energy*5;
      const x=r*cos(phase), z=sin(phase);
      const ripple=.024*sin(phase*5+u*34-time*4)+g.scatter*(.042+.14*u);
      const brightness=(1-u*.88)*(.47+.33*sin(g.phase+time*5))*(1-.42*cos(phase));
      const tint=g.spark?white:u<.09?ivory:u<.45?amber:copper;
      const size=g.spark?5.6:2.2+1.6*(1-u);
      const glow=brightness*(1-.88*energy);
      if(z>0){
        const top=(1.19+.99*u)*z+flatten*z*u*2+ripple;
        disk(x,radius*top,size,tint,glow);
        disk(x,-radius*(.98*z+.44*u*z+ripple),size*.73,amber,glow*.52);
      }else{
        disk(x,radius*(z*flatten*r/radius+ripple),size,tint,glow);
      }
      if(i%8===0 && z<0)disk(x,radius*(z*flatten*r/radius+ripple),12,amber,.075*glow);
      if(energy>0){
        const a=g.orbit+u*3+time;
        const shock=base*(.21+(2.15+3.5*u)*burst);
        const shell=shock*(1+.042*sin(12*a+time*3)+.08*g.scatter);
        const fade=energy*(1-.67*burst)*(.42+g.scatter*.62);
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
    if(energy>0){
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
      const light=.26+.16*cos(a-2.6);
      disk(r*cos(a),r*sin(a),2.6,energy>.6?cyan:ivory,light);
      if(i%4===0)disk(r*cos(a),r*sin(a),14,amber,light*.24);
    }
  };
}
