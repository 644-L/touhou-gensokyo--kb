'use strict';

// One transparent layer for both the live stage and the recording. Geometry
// is a pure function of cut progress, so seeking across a cut needs no snapshot.
function makePassage(){
  const surface=$('#passage'), c=surface.getContext('2d');
  const ice='#86eeff', violet='#9486ff', pink='#ff86ce', gold='#ffcb81';
  function stroke(tint,width,alpha){
    c.lineWidth=width;c.strokeStyle=tint;c.globalAlpha=alpha;c.stroke();
  }
  function ring(r,color,width,alpha){
    c.beginPath();c.arc(0,0,r,0,tau);stroke(color,width,alpha);
  }
  function light(x,y,r,color,alpha){
    c.globalAlpha=alpha;
    const fill=c.createRadialGradient(x,y,0,x,y,r);
    fill.addColorStop(0,color);fill.addColorStop(.32,color+'55');fill.addColorStop(1,color+'00');
    c.fillStyle=fill;c.fillRect(x-r,y-r,2*r,2*r);
  }
  function spark(x,y,r,tint,alpha){
    c.fillStyle=tint;c.globalAlpha=alpha;
    c.beginPath();
    for(let j=0;j<8;j++){
      const d=j%2?r*.18:r;
      c.lineTo(x+cos(j*PI/4)*d,y+sin(j*PI/4)*d);
    }
    c.fill();
  }

  // The flower's veins unwind into twelve twisting streams of stars.
  function streams(u,inward){
    const turn=u*tau*.32, n=inward?8:12;
    const core=inward?30+119*ease(u):14+54*sin(PI*u);
    for(let k=0;k<n;k++){
      const tint=inward?(k%2?ice:gold):(k%2?'#ff485c':violet);
      for(let lane=-2;lane<=2;lane++){
        c.beginPath();
        for(let i=0;i<=72;i++){
          const v=i/72, r=core+v*v*590;
          const a=k*tau/n+turn+v*(inward?4.4:2.7)+lane*.042*sin(v*PI)+.14*sin(v*12+u*7);
          const x=r*cos(a), y=r*sin(a)*(inward?.68+.32*v:1);
          c.lineTo(x,y);
          if(lane===0 && i%4===0){
            c.fillStyle=gold;c.globalAlpha=.9-v*.64;
            c.fillRect(x-1,y-1,2,2);
          }
        }
        stroke(tint,lane===0?2:.85,lane===0?.66:.26);
        if(!lane)stroke(tint,9,.055);
      }
    }
    // Beaded filaments run down the same curves as the luminous ribbons.
    for(let i=0;i<1800;i++){
      const [a,d,f,j]=stars[i%stars.length];
      const v=(d+(inward?1-u:u)*.84)%1, r=core+v*v*590;
      const angle=(i%n)*tau/n+turn+v*(inward?4.4:2.7)+(a-.5)*.24*sin(v*PI)+.14*sin(v*12+u*7);
      const x=r*cos(angle), y=r*sin(angle)*(inward?.68+.32*v:1);
      const tint=i%5?inward?ice:pink:gold;
      c.globalAlpha=.36+.58*f;c.fillStyle=tint;
      const size=.8+2.6*j*j;
      if(i%29===0)spark(x,y,5+6*j,tint,.82);
      else c.fillRect(x,y,size,size);
    }
    for(let i=0;i<420;i++){
      const [a,d,f,j]=stars[i];
      const v=(d+(inward?1-u:u)*.9)%1, r=core+v*v*680;
      const angle=tau*a+turn+v*2;
      const x=r*cos(angle), y=r*sin(angle);
      c.beginPath();c.moveTo(x,y);
      c.lineTo(x*(1+.23*j),y*(1+.23*j));
      stroke(f>.4?ice:gold,.6+j,sin(PI*v)*.76);
    }
    if(inward){
      c.save();c.rotate(-.26);c.scale(1,.21);
      light(0,0,core*3.5,'#ff5931',.8);
      ring(core*2.3,gold,2,.82);c.restore();
      c.globalCompositeOperation='source-over';c.fillStyle='#02030b';c.globalAlpha=1;
      c.beginPath();c.arc(0,0,core,0,tau);c.fill();
      c.globalCompositeOperation='lighter';
      ring(core,gold,2.5,1);ring(core+4,'#ff854a',9,.28);
      spark(-core*.97,core*.24,20,gold,1);
    }else{
      light(0,0,145,violet,.76);
      for(let j=0;j<7;j++)ring(core*(.45+j*.12),j%2?ice:violet,1.2,.85-j*.09);
      spark(0,0,21,ice,1);
    }
  }

  // The outgoing shock front contracts into a clock, tick by tick.
  function dial(u){
    const p=ease(u), d=486-212*p;
    c.rotate((1-p)*1.6);
    for(let layer=0;layer<3;layer++){
      c.beginPath();
      for(let j=0;j<=480;j++){
        const a=j*tau/480;
        const r=d-17*layer+(1-p)*(18+layer*4)*sin(18*a-9*u+layer);
        c.lineTo(r*cos(a),r*sin(a));
      }
      stroke(layer===1?gold:ice,1.7,.79);
      stroke(ice,11,.08);
    }
    for(let k=0;k<120;k++){
      const a=tau*k/120, major=k%10===0;
      const tail=d-42-(major?56:12)*p-110*(1-p)*stars[k][1];
      c.beginPath();c.moveTo(d*cos(a),d*sin(a));c.lineTo(tail*cos(a),tail*sin(a));
      stroke(major?gold:ice,major?2.7:1,.48+.46*p);
      if(major)spark(d*cos(a),d*sin(a),8+6*p,gold,.95);
    }
    for(let i=0;i<3;i++){
      const a=(i*2.14+5*u)*(i===1?-1:1);
      c.beginPath();c.moveTo(0,0);c.lineTo((95+i*49)*cos(a),(95+i*49)*sin(a));
      stroke(i===0?gold:ice,4,.88);
    }
    light(0,0,d*1.3,'#1262c4',.33);
    for(let k=0;k<6;k++){
      const angle=k*tau/6-p;
      c.save();c.translate(.55*d*cos(angle),.55*d*sin(angle));c.rotate(3*p);
      const hue=k%2?ice:gold;
      light(0,0,d*.32,hue,.19);
      ring(d*.28,hue,1,.7);ring(d*.22,hue,1,.72);
      ring(d*.055,hue,1.4,.82);
      c.beginPath();
      for(let n=0;n<96;n++){
        const a=tau*n/96, r=d*(n%4<2?.253:.292);
        c.lineTo(r*cos(a),r*sin(a));
      }
      c.closePath();stroke(hue,1.6,.72);
      for(let n=0;n<6;n++){
        const a=tau*n/6;
        c.beginPath();c.moveTo(0,0);c.lineTo(.22*d*cos(a),.22*d*sin(a));
        stroke(hue,1,.56);
      }
      for(let j=0;j<12;j++){
        c.rotate(tau/12);
        spark(.28*d,0,4,gold,.9);
      }
      c.restore();
    }
    ring(34+120*(1-p),gold,1.5,.8);
    light(0,0,190,ice,.48);spark(0,0,45,ice,1);
  }

  // Each triangular shard unfolds a second wing, then the swarm takes flight.
  function wings(u){
    light(0,0,340,'#b246ec',.44);
    for(let i=0;i<150;i++){
      const [a,d,f,j]=stars[i], open=ease((u-.1-.23*j)/.54);
      const angle=tau*a+(u-.5)*(1+f*2);
      const r=22+Math.sqrt(d)*(260+Math.abs(u-.48)*770);
      const x=cos(angle)*r, y=sin(angle)*r*.78-72*(u-.5);
      const scale=(.6+f*1.82)*(1-.26*open);
      c.save();c.translate(x,y);c.rotate(a*5*(1-open)+sin(angle)*.78);c.scale(scale,scale);
      c.globalAlpha=.42+.47*j;
      for(const side of [-1,1]){
        if(side<0 && open<.03)continue;
        c.save();c.scale(side*(side<0?open:1)*(.72+.28*cos(j*21+u*19)),1);
        c.beginPath();c.moveTo(0,4);
        c.lineTo(22+12*(1-open),-24);
        c.quadraticCurveTo(22+7*open,-5,11,0);
        c.quadraticCurveTo(22*open,14,6,15+14*(1-open));c.closePath();
        c.fillStyle=open>.5?pink+'91':ice+'69';c.fill();
        stroke(open>.5?'#ffc0eb':ice,1,.84);
        c.restore();
      }
      spark(0,1,8,open>.5?pink:ice,.8);
      c.restore();
    }
  }

  // Sakura spirals settle on eight mirror axes.
  function lattice(u){
    const p=ease(u);
    c.rotate(.85*(1-p));
    for(let i=0;i<640;i++){
      const [a,d,f,j]=stars[i], axis=i%8*tau/8;
      const theta=axis+(a-.5)*(1-p)*9+d*(1-p)*3;
      const r=(48+d*450)*(1-.32*p);
      const x=cos(theta)*r, y=sin(theta)*r;
      c.save();c.translate(x,y);c.rotate(theta+j*8*(1-p));c.scale(2+f*5,1.1+f*2);
      c.fillStyle=i%3?pink:ice;c.globalAlpha=.32+.55*f;
      c.beginPath();c.arc(0,0,1,0,tau);c.fill();c.restore();
    }
    for(let i=0;i<8;i++){
      c.rotate(tau/8);
      for(let j=1;j<=4;j++){
        const r=j*(58+32*p);
        c.beginPath();c.moveTo(8,0);c.lineTo(.64*r,-.22*r);c.lineTo(r,0);c.lineTo(.64*r,.22*r);c.closePath();
        c.globalAlpha=p*.07;c.fillStyle=violet;c.fill();
        stroke(j%2?pink:ice,1.7,p*.93);
        spark(r,0,12,ice,p);
      }
    }
    light(0,0,140,pink,.64);
  }
  return function draw(cut){
    if(!cut){surface.hidden=true;return}
    surface.hidden=false;
    const ratio=Math.min(devicePixelRatio,1600/innerWidth,1200/innerHeight);
    const w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio);
    if(surface.width!==w || surface.height!==h){surface.width=w;surface.height=h}
    c.resetTransform();c.clearRect(0,0,w,h);
    const {from,to,u}=cut, blend=sin(PI*u)**2;
    c.save();
    c.globalAlpha=blend;c.fillStyle='#050619';c.fillRect(0,0,w,h);
    c.translate(w/2,h*.475);
    const scale=Math.min(w*.32,h*.302)/300;
    c.scale(scale,scale);
    c.globalCompositeOperation='lighter';
    for(let k=0;k<600;k++){
      const [x,y,z,f]=stars[k], a=tau*x+.32*u;
      const r=48+y*720+u*80;
      c.fillStyle=z>.5?ice:gold;
      c.globalAlpha=.18+.63*f;
      const side=1+f*f*2.5;
      c.fillRect(r*cos(a),r*sin(a),side,side);
    }
    switch(from+'-'+to){
      case 'rift-collapse': streams(u,true); break;
      case 'collapse-glass': dial(u); break;
      case 'glass-butterfly': wings(u); break;
      case 'butterfly-mirror': lattice(u); break;
      default: streams(u,false);
    }
    c.restore();
    // Fade only the transparent layer, never the underlying interactive canvas.
    c.globalCompositeOperation='destination-in';
    c.globalAlpha=Math.min(1,blend*1.65);c.fillStyle='#fff';c.fillRect(0,0,w,h);
    c.globalAlpha=1;c.globalCompositeOperation='source-over';
  };
}
