// Classic script so an extracted copy also works over file://.
(function () {
'use strict';
if (!window.THREE) return;
// ── core ──
const $=s=>document.getElementById(s),T=THREE,{PI:pi,sin,cos,abs,sqrt,max,min,atan2,random:rnd,hypot}=Math,tau=pi*2,clamp=(x,l,h)=>max(l,min(x,h)),V=(...v)=>new T.Vector3(...v),C=h=>new T.Color(h);
const canvas=$('scene'),book=$('book'),world=new T.Scene(),cam=new T.PerspectiveCamera(40,1,.06,180);
let renderer;
try {
  if (!canvas.getContext('webgl2', {alpha:false, antialias:false, powerPreference:'high-performance'})) return;
  renderer = new T.WebGLRenderer({canvas, antialias:false, powerPreference:'high-performance', alpha:false});
} catch (error) {
  console.warn('WebGL 2 unavailable', error);
  return;
}
const draw=(geo,mat,parent=world,x=0,y=0,z=0)=>{let m=new T.Mesh(geo,mat);parent.add(m);m.position.set(x,y,z);return m},
group=(parent=world,x=0,y=0,z=0)=>{let g=new T.Group();parent.add(g);g.position.set(x,y,z);return g},
basic=(color,props)=>new T.MeshBasicMaterial({color,...props}),met=(color,emissive=0,shininess=50)=>new T.MeshPhongMaterial({color,emissive,specular:0x806d59,shininess,side:T.DoubleSide}),
brass=met(0xbd783c,0x431e07),edge=basic(0xffcc76),enamel=met(0x1f3059,0x08152c),glass=met(0x186b94,0x031c35),aqua=basic(0x69ebff),violet=basic(0x9980ff);
const time={value:0},GOLD=0xffbc55,ICE=0x38cdff;
world.add(new T.HemisphereLight(0xfff0d7,0x5981f2,.74));
function light(col,x,y,z,i){let a=new T.DirectionalLight(col,i);a.position.set(x,y,z);world.add(a)}
light(0xffcf8a,5,6,3,1.4);light(0x79bfff,-2,2,-4,1.4);
const hdr=renderer.extensions.has('EXT_color_buffer_float');const target=(depth=false)=>new T.WebGLRenderTarget(1,1,{depthBuffer:depth,stencilBuffer:false,type:hdr?T.HalfFloatType:T.UnsignedByteType});
const beauty=target(true),buff=[target(),target(),target(),target()],ortho=new T.OrthographicCamera(-1,1,1,-1,0,1),fx=new T.Scene(),quad=draw(new T.PlaneGeometry(2,2),basic(0),fx);
function shader(frag,uniforms={},vert='varying vec2 tex;void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}',props={}){return new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,uniforms:{tm:time,...uniforms},...props})}
const blur=shader(`varying vec2 tex;uniform vec2 dir;uniform sampler2D src;
void main(){vec3 c=vec3(0.);for(int i=-5;i<=5;i++){float f=float(i);c+=texture2D(src,tex+dir*f).rgb*exp(-f*f*.125);}gl_FragColor=vec4(c*.202,1.);}`,{dir:{value:new T.Vector2()},src:{value:null}});
const finish=shader(`varying vec2 tex;uniform sampler2D src,mid,farther;
void main(){vec3 a=texture2D(src,tex).rgb,b=texture2D(mid,tex).rgb,c=texture2D(farther,tex).rgb;
vec3 col=a*.96+b*min(b,vec3(.67))*.23+c*min(c,vec3(.62))*.36+.24*b+.11*c;
float brightest=max(col.r,max(col.g,col.b));col/=max(1.,brightest*.79);col+=max(0.,brightest-1.)/(5.+brightest)*.22;
col*=1.02-.65*dot(tex-.5,tex-.5);
col=pow(max(col,vec3(0.)),vec3(.705));gl_FragColor=vec4(col,1.);}`,{src:{value:beauty.texture},mid:{value:buff[1].texture},farther:{value:buff[3].texture}});
function postprocess(){quad.material=blur;
 for(let i=0;i<4;i++){
 let input=i===0?beauty:buff[i-1],out=buff[i],r=(i<2?1.05:1.55);
 blur.uniforms.src.value=input.texture;blur.uniforms.dir.value.set(i%2?0:r/out.width,i%2?r/out.height:0);
 renderer.setRenderTarget(out);renderer.render(fx,ortho)
 }
 renderer.setRenderTarget(null);quad.material=finish;renderer.render(fx,ortho)
}
const pvert='varying vec3 pos; varying vec2 tex; void main(){pos=position;tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const noise=`float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float n(vec3 p){vec3 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(hash(a),hash(a+vec3(1,0,0)),f.x),mix(hash(a+vec3(0,1,0)),hash(a+vec3(1,1,0)),f.x),f.y),mix(mix(hash(a+vec3(0,0,1)),hash(a+vec3(1,0,1)),f.x),mix(hash(a+vec3(0,1,1)),hash(a+1.),f.x),f.y),f.z);}
float fb(vec3 x){return .54*n(x)+.26*n(x*2.07)+.13*n(x*4.2)+.07*n(x*8.5);}`;
draw(new T.SphereGeometry(66,48,32),shader(`varying vec3 pos;uniform float tm;${noise}
void main(){vec3 p=normalize(pos);float a=fb(p*3.+vec3(0.,0.,tm*.008));float b=fb(p*8.+a*3.);
float e=exp(-abs(p.y+.24+a*.49+sin(p.x*4.)*.19)*4.);
vec3 col=vec3(.0003,.001,.004)+.32*e*(.08+b*b)*mix(vec3(.014,.074,.17),vec3(.11,.017,.2),a)*a;
gl_FragColor=vec4(col,1.);}`,{},pvert,{side:T.BackSide,depthWrite:false}));
function points(count,soft=0){
 let geo=new T.BufferGeometry(),arr=new Float32Array(count*3),rgb=new Float32Array(count*3),size=new Float32Array(count);
 for(let [k,a,n] of [['position',arr,3],['paint',rgb,3],['radius',size,1]])geo.setAttribute(k,new T.BufferAttribute(a,n));
 let mat=shader(`varying vec3 shade;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float v=pow(1.-d,${soft?'2.5':'3.'});gl_FragColor=vec4(shade*(${soft?'v':'v+exp(-d*d*52.)*1.65'}),1.);}`,
 {sz:{value:100}},`uniform float sz;attribute vec3 paint;attribute float radius;varying vec3 shade;void main(){shade=paint;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(sz*radius/max(.1,-p.z),1.,230.);gl_Position=projectionMatrix*p;}`,{transparent:true,blending:T.AdditiveBlending,depthWrite:false});
 let obj=new T.Points(geo,mat);obj.frustumCulled=false;world.add(obj);let j=0;
 return {obj,mat,add(x,y,z,r,col,f=1){if(j>=count)return;let m=j*3;arr[m]=x;arr[m+1]=y;arr[m+2]=z;rgb[m]=col.r*f;rgb[m+1]=col.g*f;rgb[m+2]=col.b*f;size[j++]=r},push(){geo.setDrawRange(0,j);for(let k in geo.attributes)geo.attributes[k].needsUpdate=true;j=0}}
}
let stars=points(6500),distant=[0xc6b5ff,0x68bbff,0xffc58c,0x9cf7ff,0xffffff].map(C);
for(let i=0;i<6200;i++){
 let a=rnd()*tau,b=Math.acos(2*rnd()-1),r=15+rnd()*38;
 stars.add(r*cos(a)*sin(b),r*cos(b),r*sin(a)*sin(b),r*(.0012+.008*rnd()**5),distant[i%5],.38+rnd()**3*.7)
}stars.push();
function ring(parent,r,y,w,mat){
 let m=draw(new T.TorusGeometry(r,w,7,144),mat,parent,0,y,0);m.rotation.x=pi/2;return m
}
function wheelTexture(){
 let paper=document.createElement('canvas');paper.width=paper.height=2048;let g=paper.getContext('2d');g.translate(1024,1024);
 g.lineWidth=2;g.strokeStyle='#ffd692';g.fillStyle='#ffe5af';
 function arc(r,w=2){g.lineWidth=w;g.beginPath();g.arc(0,0,r,0,tau);g.stroke()}
 for(let v of [990,982,969,904,888,838,829,762,749,630,615,509,503,357,290])arc(v,v===888||v===762?6:2);
 function lines(pts,w=2){g.lineWidth=w;g.beginPath();for(let i=0;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1]);g.stroke()}
 for(let j=0;j<360;j++){g.rotate(tau/360);lines([0,968,0,j%5?951:924],j%5?2:4);if(j%15===0)lines([-18,906,0,927,18,906,0,885,-18,906],3)}
 for(let j=0;j<72;j++){g.rotate(tau/72);lines([-13,856,0,879,13,859,-11,868,6,848],2.6);if(j%3)lines([0,787,0,806,-9,816,8,816,0,806],2);else lines([0,752,-17,793,0,829,17,793,0,752],2)}
 for(let j=0;j<12;j++){g.rotate(pi/6);lines([-375,649,0,357,375,649],2);lines([-158,597,0,748,158,597],2);g.save();g.translate(0,673);arc(42,3);arc(51);g.font='44px SimSun,serif';g.textAlign='center';g.fillText('日月火水木金土星風雲花雨'[j],0,15);g.restore()}
 for(let k of [2,3]){let pts=[];for(let j=0;j<8;j++)pts.push(504*cos(tau*k*j/7),504*sin(tau*k*j/7));lines(pts,2)}
 let tex=new T.CanvasTexture(paper);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex
}
const runes=wheelTexture();
function seal(parent,r,y,opacity){
 let m=draw(new T.PlaneGeometry(2*r,2*r),basic(0xffffff,{map:runes,transparent:true,side:T.DoubleSide,opacity,depthWrite:false,blending:T.AdditiveBlending}),parent,0,y,0);m.rotation.x=-pi/2;return m
}
const pearlGeo=new T.SphereGeometry(1,14,10);

// ── physics ──
// World units, seconds. The camera never enters the integrator.
const names=['水','火','木','金','土','日','月'],tones=['#49dfff','#ff5a32','#5fffb1','#fff1bb','#f39b52','#ff71be','#ac8bff'];
const reactions=['交融','互斥','相吸','缠绕','碰撞','穿透'];
const explain=['接触时交换颜色与速度，交界涌起混色的旋流。','两股粒子靠近就推开彼此，中间会留出空隙。','互相牵引，聚成一团后仍保留各自颜色。','沿着交界打旋，相互牵引成螺旋。','相向接近时交换法向动量，碰后弹开。','忽略彼此，各走原来的轨迹。'];
const defaultRules=[
 0,0,2,4,1,4,3,
 0,0,3,0,0,2,1,
 2,3,0,1,2,0,3,
 4,0,1,0,2,3,0,
 1,0,2,2,0,3,4,
 4,2,0,3,3,0,1,
 3,1,3,0,4,1,0];
for(let i=0;i<49;i++)if(defaultRules[i]===1)defaultRules[i]=4;
let rules=defaultRules.slice(),A=0,B=1,mode=0,pen=0,preset=0,feed=true,paused=false,orbit=false,hidden=false,album=false,force=1,rate=1,depth=0,brush=1,now=0,total=0,hits=0,burst=0;
const N=16000,D=1/60,vec=()=>new Float32Array(N);
const X=vec(),Y=vec(),Z=vec(),U=vec(),VY=vec(),W=vec(),life=vec(),age=vec(),energy=vec(),seed=vec(),mixed=vec(),red=vec(),green=vec(),blueD=vec(),type=new Uint8Array(N);
const state=[X,Y,Z,U,VY,W,life,age,energy,seed,mixed,red,green,blueD,type];
const heads=new Int32Array(32*32*32),links=new Int32Array(N),counts=new Int32Array(64),touches=new Int32Array(49);
const baseRGB=[[.014,.38,1],[1,.073,.014],[.013,.84,.33],[.81,.8,.54],[1,.36,.048],[1,.032,.38],[.36,.063,1]];
const lift=[-.33,.83,.24,-.12,-.86,.58,.05],wander=[.57,1.21,.91,.15,.3,1.1,.43],mass=[1,.83,.95,1.32,1.54,.74,.88];
const trails=5,historyPos=new Float32Array(N*trails*3);
let multi=false,inkSet=[0];
let phaseIdx=0,retire=0,playingGesture=null,pulse=null,salt=117;
function rand(){salt=(Math.imul(salt,1664525)+1013904223)>>>0;return salt/4294967296}
function norm(){return rand()+rand()+rand()-1.5}
function place(t,x,y,z,vx,vy,vz,lifetime){
 let i=total<N?total++:retire++%N;
 X[i]=x;Y[i]=y;Z[i]=z;U[i]=vx;VY[i]=vy;W[i]=vz;life[i]=lifetime;age[i]=t>=7?1:0;energy[i]=mixed[i]=0;type[i]=t;lineage[i]=0;seed[i]=rand();
 red[i]=baseRGB[t][0];green[i]=baseRGB[t][1];blueD[i]=baseRGB[t][2];
 for(let j=i*15;j<i*15+15;j+=3){historyPos[j]=x;historyPos[j+1]=y;historyPos[j+2]=z}
}
function remove(i){
 let last=--total;if(last===i)return;
 for(let k=0;k<state.length;k++)state[k][i]=state[k][last];
 historyPos.copyWithin(i*15,last*15,last*15+15)
}
function stream(side,t,num,strong=false){
 const a=now*2.38+side*.52;
 for(let n=0;n<num;n++){
 let f=rand(),lane=(rand()*5)|0,dir=a+lane*tau/5+norm()*.16;
 let radius=.23+.58*(.5+.5*cos(a*1.75+lane))+.2*norm(),y=radius*cos(dir),z=radius*sin(dir),x=4.85+norm()*.16;
 let speed=(strong?6.8:4.16)+.73*norm()+.54*cos(a+lane);
 let vy=-y*.8-z*1.37+.34*norm(),vz=-z*.8+y*1.37+.34*norm();
 place(t,side*x,side*y+sin(now*1.6)*.13,side*z,-side*speed,side*vy,side*vz,2.45+1.35*f)
 }
}
function vortex(num){
 for(let i=0;i<num;i++){
 let k=(rand()*7)|0,a=k*tau/7-now*.24+.095*norm(),r=4.48+norm()*.49;
 let s=sin(a),c=cos(a),v=1.65+.56*rand(),y=1.05*sin(2*a+now*1.2)+norm()*.25;
 place(k,r*c,y,r*s,-c*v-s*2.9,-y*.72+norm()*.57,c*2.9-s*v,3.6+rand()*1.7)
 }
}
function spiral(t,side,num){
 for(let i=0;i<num;i++){
 let a=-now*1.02+side*pi/2+norm()*.13,r=1.75+norm()*.32;
 place(t,r*cos(a),-3.31+norm()*.23,r*sin(a),-4.1*sin(a)+.5*norm(),2.65+.33*norm(),4.1*cos(a)+.5*norm(),2.79+rand()*.58)
 }
}
function sources(){
 if(!feed)return;
 if(preset===0){stream(-1,A,31);stream(1,B,31)}
 else if(preset===1)vortex(45);
 else if(preset===2){spiral(A,-1,26);spiral(B,1,26)}
}
function spawn(x,y,z,n,t=pen,vx=0,vy=0,vz=0,scale=1){
 for(let j=0;j<n;j++){
 let u=rand()*2-1,a=rand()*tau,b=sqrt(1-u*u),d=Math.cbrt(rand()),r=d*.66*scale,vel=(.35+rand()*1.84)*scale;
 let tx=b*cos(a),tz=b*sin(a);
 place(t,x+r*tx,y+r*u,z+r*tz,vx+tx*vel,vy+u*vel,vz+tz*vel,8+6*rand())
 }
}
// Shift the collision grid every tick, so a cell boundary cannot permanently split a plume.
// A small bounded sample prevents quadratic spikes when the user compresses the whole cloud.
const order=new Uint16Array(N);
function neighbours(){
 let wide=(phaseIdx%3)===0,size=wide?1.44:.68,inv=1/size,hx=rand()+16,hy=rand()+16,hz=rand()+16;
 heads.fill(-1);
 for(let i=0;i<total;i++){let j=rand()*(i+1)|0;order[i]=order[j];order[j]=i}
 for(let h=0;h<total;h++){
 let i=order[h];
 let key=clamp((X[i]*inv+hx)|0,0,31)+(clamp((Y[i]*inv+hy)|0,0,31)<<5)+(clamp((Z[i]*inv+hz)|0,0,31)<<10);
 let j=heads[key];links[i]=j;heads[key]=i;
 for(let sample=0;j>=0&&sample<6;sample++,j=links[j]){
 let dx=X[j]-X[i],dy=Y[j]-Y[i],dz=Z[j]-Z[i],sq=dx*dx+dy*dy+dz*dz;
 if(sq>size*size||sq<1e-9)continue;
 let a=type[i],b=type[j],d=sqrt(sq),w=1-d*inv;
 dx/=d;dy/=d;dz/=d;
 if(chemistry(i,j,a,b,sq,wide))break;
 let k=a<7&&b<7?rules[a*7+b]:-1,p=0,align=0,curl=0;
 if(a===b){
 if(wide)continue;
 p=(.009-.066*w*w)*w;align=.007*w;
 }else{
 if(k===-1){
 if(wide)continue;
 p=-.023*w*w;align=.002*w
 }else if(k===5){if(d<.43||wide&&d<1.12)touches[min(a,b)*7+max(a,b)]++;continue}else{
 if(d<.43||wide&&d<1.12){touches[min(a,b)*7+max(a,b)]++;hits++}
 const rel=(U[i]-U[j])*dx+(VY[i]-VY[j])*dy+(W[i]-W[j])*dz;
 if(k===1){p=-(wide?1.27:.32)*w*w}
 else if(k===2){p=wide?.097*w:(.025-.37*w*w)*w;align=.018*w}
 else if(k===3){p=wide?.062*w:(.015-.30*w*w)*w;curl=.217*w;align=.013*w}
 else if(k===4){if(wide||d>.37)continue;p=-max(0,rel)*.93-.23*w;energy[i]=energy[j]=max(energy[i],min(1,abs(rel)*.26))}
 else{
 if(wide)continue;
 p=(-.02-.135*w*w)*w;align=.023*w;curl=.052*w;
 let m=.171*w;
 let r=(red[j]-red[i])*m,g=(green[j]-green[i])*m,u=(blueD[j]-blueD[i])*m;
 red[i]+=r;red[j]-=r;green[i]+=g;green[j]-=g;blueD[i]+=u;blueD[j]-=u;
 let flash=min(1,abs(rel)*w*.18);energy[i]=max(energy[i],flash);energy[j]=max(energy[j],flash);
 mixed[i]=min(1,mixed[i]+m);mixed[j]=min(1,mixed[j]+m)
 }
 p*=force;curl*=force
 }
 }
 let fx=dx*p+align*(U[j]-U[i])+curl*(.78*dy-.66*dz);
 let fy=dy*p+align*(VY[j]-VY[i])+curl*(.74*dz-.78*dx);
 let fz=dz*p+align*(W[j]-W[i])+curl*(.66*dx-.74*dy);
 U[i]+=fx/mass[a];U[j]-=fx/mass[b];VY[i]+=fy/mass[a];VY[j]-=fy/mass[b];W[i]+=fz/mass[a];W[j]-=fz/mass[b]
 }
 }
}
function manipulate(g,strong){
 let {x,y,z,kind}=g,radius=brush*(strong?3.1:2.05),amp=strong?1:.155;
 if(kind===0){
  let n=inkSet.length;
  for(let i=0;i<n;i++){
   let a=i*tau/n+now*3.1,r=n>1?brush*.39:0;
   spawn(x+r*cos(a),y+r*sin(a),z+r*.6*sin(a*2),Math.round(brush*(strong?750:61)/n),inkSet[i],(g.vx||0)-r*sin(a)*2,(g.vy||0)+r*cos(a)*2,g.vz||0,brush*(n>1?.72:1))
  }
  return
 }
 for(let i=total-1;i>=0;i--){
 let a=x-X[i],b=y-Y[i],c=z-Z[i],d=sqrt(.006+a*a+b*b+c*c);
 if(d>radius)continue;
 if(kind===4){if(d<radius*.56)remove(i);continue}
 let u=(1-d/radius)*amp*force,mag=kind===1?5.74:kind===2?-6.9:.72;
 let spin=kind===3?7.2:0,dx=g.axis.x,dy=g.axis.y,dz=g.axis.z;
 let m=kind===1?.19:0;
 U[i]+=u*((mag*a+spin*(dy*c-dz*b))/d+m*((g.vx||0)-U[i]));
 VY[i]+=u*((mag*b+spin*(dz*a-dx*c))/d+m*((g.vy||0)-VY[i]));
 W[i]+=u*((mag*c+spin*(dx*b-dy*a))/d+m*((g.vz||0)-W[i]));
 energy[i]=max(energy[i],.43*u)
 }
}
// Long range fields are derived from each live cloud's mass distribution.
const cx=new Float32Array(7),cy=cx.slice(),cz=cx.slice(),weight=cx.slice();
function centroids(){
 cx.fill(0);cy.fill(0);cz.fill(0);weight.fill(0);
 for(let i=0;i<total;i++){let k=type[i];if(k>=7)continue;cx[k]+=X[i];cy[k]+=Y[i];cz[k]+=Z[i];weight[k]++}
 for(let k=0;k<7;k++)if(weight[k]){let v=1/weight[k];cx[k]*=v;cy[k]*=v;cz[k]*=v;weight[k]=min(1,weight[k]/530)}
}
function advance(){
 now+=D;phaseIdx++;sources();if(playingGesture)manipulate(playingGesture,false);
 if(phaseIdx%12===1){hits=0;touches.fill(0)}
 centroids();neighbours();
 if(novaWave&&!novaWave.hit&&now-novaWave.at>.24){
  novaWave.hit=true;
  const {x,y,z}=novaWave;
  for(let i=0;i<total;i++){
   let a=X[i]-x,b=Y[i]-y,c=Z[i]-z,dist=a*a+b*b+c*c;
   if(dist>10)continue;
   let m=4.7*(1-dist*.1)/sqrt(dist+.17);
   U[i]+=a*m;VY[i]+=b*m;W[i]+=c*m;energy[i]=max(energy[i],.58)
  }
 }
 const drag=preset===3?.987:.993;
 let running=feed&&preset!==3;
 for(let i=total-1;i>=0;i--){
 if((life[i]-=D)<=0){remove(i);continue}
 if(type[i]>=7)productMotion(i,type[i],X[i],Y[i],Z[i]);
 let x=X[i],y=Y[i],z=Z[i],a=type[i],vx=U[i],vy=VY[i],vz=W[i],s=seed[i],r2=x*x+y*y+z*z;
 age[i]+=D;
 let tx=sin(y*1.45+now*.69)+cos(z*1.17-now*.8),ty=sin(z*1.37+now*.6)+cos(x*1.13+now*.84),tz=sin(x*1.57-now*.87)+cos(y*1.62-now*.54);
 let agitation=wander[a]*(.61+s*.63),gx=0,gy=lift[a],gz=0;
 if(a>=7){gx=-x*.47;gy-=y*.39;gz=-z*.47;agitation*=.58}
 else if(preset===0&&running){
 let center=1/(1+x*x*.4);
 // Shear perpendicular to the incoming flow keeps both jets rolling after contact.
 gy+=center*(-z*1.84+1.23*sin(now*2+x));gz+=center*(y*1.84+.79*cos(now*1.57+y));
 gx-=x*.19;
 if(age[i]<.98){agitation*=.41;gy*=.68;gz*=.72}
 if(age[i]>1&&mixed[i]>.13){gx*=.44;gy+=.64+1.42*y;gz+=.6*tx+1.42*z}
 }else if(preset===1&&running){
 gx=-x*1.94-z*.21-vx*.35;gz=-z*1.94+x*.21-vz*.35;gy+=-y*2.84+sin(x+z+now)*1.48;agitation*=.63
 }else if(preset===2&&running){let rr=hypot(x,z)+.001,radial=(x*vx+z*vz)/rr,ideal=.19+1.42*min(1,abs(y-.15)*.51);
 let accel=(ideal-rr)*20.-radial*5.3-(vx*z-vz*x)**2/(rr**3);
 gx=accel*x/rr+(-2.47*z-vx+radial*x/rr)*7;
 gz=accel*z/rr+(2.47*x-vz+radial*z/rr)*7;
 gy=(2.23-vy)*3.9;agitation*=.57}
 else{gx=-x*.42-z*.31;gy-=y*.46;gz=-z*.42+x*.31}
 if(a<7)for(let b=0;b<7;b++){
 if(b===a||!weight[b])continue;
 let law=rules[7*a+b];if(law===0||law>3)continue;
 let dx=cx[b]-x,dy=cy[b]-y,dz=cz[b]-z,d2=dx*dx+dy*dy+dz*dz;
 if(d2>30)continue;
 let d=sqrt(d2+.12),g=weight[b]*force*(1-d/5.5)/d;
 if(law===1){let u=-g*30*max(0,1-d/5.3);gx+=u*dx;gy+=u*dy;gz+=u*dz}
 if(law===2){let u=g*6.5;gx+=u*dx-1.45*g*vx;gy+=u*dy-1.45*g*vy;gz+=u*dz-1.45*g*vz}
 if(law===3){
 gx+=g*(4*dx-14*dy+5*dz);gy+=g*(4*dy+14*dx);gz+=g*(4*dz-5*dx)
 }
 }
 if(r2>21){let pull=min(7,(r2-21)*.16);gx-=x*pull;gy-=y*pull;gz-=z*pull}
 vx=(vx+D*(gx+agitation*tx))*drag;vy=(vy+D*(gy+agitation*ty))*drag;vz=(vz+D*(gz+agitation*tz))*drag;
 let v2=vx*vx+vy*vy+vz*vz;if(v2>100){let f=10/sqrt(v2);vx*=f;vy*=f;vz*=f}
 U[i]=vx;VY[i]=vy;W[i]=vz;X[i]=x+vx*D;Y[i]=y+vy*D;Z[i]=z+vz*D;energy[i]*=.943;
 if((phaseIdx%2)===0){let j=i*15+(phaseIdx/2%trails)*3;historyPos[j]=X[i];historyPos[j+1]=Y[i];historyPos[j+2]=Z[i]}
 }
 if(burst>0)burst-=D;
 for(let j=glints3.length-1;j>=0;j--)if(now-glints3[j].birth>.62)glints3.splice(j,1)
}
function loadScene(n){
 cleanLab();preset=n;total=retire=phaseIdx=hits=0;touches.fill(0);feed=n!==3;now=0;salt=7191;
 for(let i=0;i<[144,193,164,0][n];i++)advance()
}
function clash(){
 if(preset===3)feed=false;
 stream(-1,A,780,true);stream(1,B,780,true)
}
function detonate(){
 for(let i=0;i<total;i++){
 let r=.46+hypot(X[i],Y[i],Z[i]),q=10*force/(r*(1+r*.22));
 U[i]+=X[i]*q;VY[i]+=Y[i]*q;W[i]+=Z[i]*q;energy[i]=1
 }
 burst=.78
}

// ── alchemy ──
// Each recipe maps an unordered pair to a real, fully simulated species.
// [name, spectrum, shape, lift, turbulence, inertia, curl, recoil, observation]
const forms=[
 ['雾灵','#77efff',1,2.85,1.35,.63, .68,1.02,'水汽舒展成一缕缕青雾，轻轻上浮。'],
 ['青露','#50ffbc',2,-1.25,.54,.82,-.32,.86,'凝成绿亮的露点，结伴下坠。'],
 ['银汐','#b7dbff',3,-.43,.44,1.4,1.52,1.84,'银白光带向侧面卷出潮纹。'],
 ['流沙','#e3a05a',4,-2.64,.83,1.59,-.48,1.36,'细密砂粒贴着交界向下滑。'],
 ['虹光','#ff99de',5,1.37,.28,.65,1.38,2.1,'彩光分成几束弧线，向外散开。'],
 ['寒露','#97a4ff',6,-.93,.28,1.18,.17,.64,'紫蓝的冷光缓缓沉降。'],
 ['飞烬','#ff7e44',3,3.75,1.84,.48,-.41,2.15,'短促的橙色火星冲起，随后变暗。'],
 ['熔金','#ffca55',2,-1.72,.29,1.75,.58,1.12,'炽金光点沿重力方向拖出长尾。'],
 ['熔岩','#ff451a',4,-2.26,.48,1.62,.18,.64,'赤色粒子沉降，在低处缓缓散开。'],
 ['耀焰','#ff4981',7,2.23,1.07,.61,1.2,3.38,'亮红色的光芒从接触处向外喷射。'],
 ['幽焰','#935aff',1,1.38,1.52,.83,-2.48,1.2,'冷紫火雾逆向盘旋。'],
 ['金蕊','#c9fe67',5,1.24,.36,1.08,-.69,2.26,'淡金的细芒向周围分瓣舒展。'],
 ['翠脉','#3dff74',3,.72,.26,1.22,1.68,1.14,'翡翠色的丝线分出两道支流。'],
 ['春芽','#dfff41',4,3.36,.49,.93,.57,1.8,'黄绿光点拔地而起。'],
 ['夜樱','#fe6cde',5,-.32,.83,.54,-1.67,1.37,'粉紫的花影打旋飘落。'],
 ['晶砂','#ffd99c',6,-1.82,.14,1.85,.23,1.55,'米金色的晶粒从碰撞面弹开。'],
 ['日冕','#ffed83',7,.26,1.37,.73,2.66,3.9,'暖白闪光呈环状向外扩张。'],
 ['月华','#cecaff',2,.49,.21,.79,-1.32,1.3,'银紫光点织成空心的光斑。'],
 ['赤尘','#ff8c50',1,-.83,1.64,1.3,.71,1.78,'橙红尘埃翻腾着沉向下方。'],
 ['月壤','#b576f6',4,-1.58,.29,1.67,-.63,1.24,'紫色尘粒沿缓慢的弧线聚拢。'],
 ['蚀光','#ca63ff',2,.02,.06,1.18,3.84,2.92,'紫金微环扭转出两股相反的涡流。'],
 ['霜晶','#81dbff',6,-2.51,.13,1.21,-.12,2.08,'冷雾骤凝，六角冰芒沿六个方向散开。'],
 ['虹霓','#ff85c2',5,1.27,.33,.82,2.15,2.45,'虹彩薄纱盘绕升起，颜色随相位游移。'],
 ['花雨','#ff9adc',5,-1.51,1.1,.74,-1.04,1.83,'亮粉花星成簇飘落。'],
 ['雷光','#adaaff',3,.59,2.02,.45,-.45,4.65,'电光急转，划出细碎的折线。'],
 ['星砂','#ffe775',4,-.82,.43,1.24,1.33,2.19,'碎金闪动，凝聚后缓缓散落。'],
 ['苍焰','#26f9cd',1,3.57,1.26,.64,-2.13,1.49,'青绿火舌拔高，折成上升的涡流。'],
 ['暗潮','#9278ff',2,.06,.24,.95,-3.14,2.22,'冷紫的粒子绕着接触区急旋。'],
 ['极光','#55ffdc',3,1.13,.5,.82,2.03,3.04,'青紫光带扫过星空，沿纵向起伏。'],
 ['焚星','#ff7849',7,.65,1.68,.72,.26,5.51,'星火向四方溅射，在远处逐渐暗下。'],
 ['镜海','#c7acff',2,-.16,.35,.88,-2.65,2.48,'银色光圈沿相反方向展开。'],
 ['万象','#fff4c8',7,.09,.63,.56,1.43,6.35,'四阶终点。七色星芒从接触点向四方绽开。']
];
const species=[...names,...forms.map(f=>f[0])],colors=[...tones,...forms.map(f=>f[1])],K=species.length;
const tier=t=>t<7?0:t<28?1:t<35?2:t<38?3:4;
const keys=['七曜','一阶','二阶','三阶','四阶'];
const recipes=[],byPair=new Uint8Array(K*K),paths=Array.from({length:K},()=>[]),origins=Array.from({length:K},()=>[]);
for(let [label,col,shape,l,w,m] of forms){
 let c=C(col);baseRGB.push([c.r,c.g,c.b]);lift.push(l);wander.push(w);mass.push(m)
}
function combine(a,b,out){
 if(byPair[K*a+b]||tier(out)!==max(tier(a),tier(b))+1)throw Error('Invalid recipe');
 const recipe={a,b,out,id:recipes.length+1};
 recipes.push(recipe);byPair[K*a+b]=byPair[K*b+a]=recipe.id;
 paths[a].push({other:b,recipe});paths[b].push({other:a,recipe});origins[out].push(recipe)
}
let seq=7;
for(let a=0;a<7;a++)for(let b=a+1;b<7;b++)combine(a,b,seq++);
// Secondary routes. Every first and second order product accepts two different elements.
const routes=[
 [6,28,5,29],[5,30,6,28],[5,31,6,34],[3,32,1,33],[6,34,2,30],[5,29,3,31],
 [6,33,4,32],[0,31,6,34],[0,32,2,33],[0,29,3,31],[0,28,2,33],
 [0,30,5,32],[0,30,1,33],[6,30,3,32],[5,29,0,28],
 [6,34,1,32],[0,29,6,31],[0,28,5,29],[0,33,3,32],[0,34,5,28],[0,34,3,31],
 [5,35,3,37],[6,37,3,35],[1,36,6,35],[2,36,0,35],[1,36,0,37],[6,35,3,36],[5,35,4,37]
];
routes.forEach(([a,b,c,d],i)=>{combine(i+7,a,b);combine(i+7,c,d)});
for(let r of [[7,12,28],[8,16,29],[18,21,30],[9,13,31],[10,22,32],[15,19,33],[24,27,34],
 [28,33,35],[30,31,36],[29,34,37],[35,3,38],[36,6,38],[37,5,38],[35,36,38],[36,37,38],[35,37,38]])combine(...r);
const lineage=new Uint32Array(N),formed=new Uint32Array(K),current=new Uint32Array(K),lastPath=new Uint32Array(K),recent=new Float64Array(K);
state.push(lineage);
let novaWave=null,chain=true,solo=false,focused=-1,recipeAim=-1,seen=new Set(),latestId=0,reacted=0,glints3=[],savedDiscovery=0;
const seenKey='qiyao:discovered:1';
try{for(let id of JSON.parse(localStorage.getItem(seenKey)||'[]'))if(Number.isInteger(id)&&id>6&&id<K)seen.add(id)}catch{}
savedDiscovery=seen.size;
function remember(){
 if(savedDiscovery===seen.size)return;
 try{localStorage.setItem(seenKey,JSON.stringify([...seen]))}catch{}
 savedDiscovery=seen.size
}
function cleanLab(){
 novaWave=null;high=0;stableUntil=0;formed.fill(0);lastPath.fill(0);recent.fill(-100);current.fill(0);glints3.length=0;reacted=0;latestId=0;focused=recipeAim=-1
}
function ledger(){
 return {novaWave:novaWave?{...novaWave}:null,formed:formed.slice(),recent:recent.slice(),lastPath:lastPath.slice(),glints3:glints3.map(q=>({...q})),latestId,reacted,chain,focused,recipeAim}
}
function backTo(v){
 formed.set(v.formed);recent.set(v.recent);lastPath.set(v.lastPath);
 ({novaWave,glints3,latestId,reacted,chain,focused,recipeAim}=v)
}
function ancestry(code){
 let row=[];
 while(code){let r=recipes[(code%128)-1];if(!r)break;row.unshift(r);code=Math.floor(code/128)}
 return row
}
function result(i,j,id){
 let rx=recipes[id-1],out=rx.out,stage=tier(out),form=forms[out-7];
 let code=(max(lineage[i],lineage[j])*128+id)>>>0;
 let x=(X[i]+X[j])*.5,y=(Y[i]+Y[j])*.5,z=(Z[i]+Z[j])*.5;
 let a=rand()*tau,kick=form[7]*(.61+rand()*.61),h=rand()*2-1;
 if(form[2]===6||form[2]===5){a=Math.round(a*3/pi)*pi/3;h*=.38}
 if(form[2]===2||form[2]===7)h*=.36;
 let d=sqrt(1-h*h),dx=kick*d*cos(a),dy=kick*h,dz=kick*d*sin(a);
 if(form[2]===6){let z0=dz;dz=dy;dy=z0}
 if(out===38){let u=tau*Math.floor(rand()*7)/7;dx=kick*cos(u);dy=kick*sin(u);dz=kick*.4*h}
 if(out===7){dy=1.16+.69*rand();dx*=.66}
 let vx=.37*(U[i]+U[j]),vy=.37*(VY[i]+VY[j]),vz=.37*(W[i]+W[j]);
 let color=baseRGB[out],wind=out===7?1.02:0;
 // Replace the two reactants in place, leaving the broad-phase links valid. Age gates prevent a second reaction this step.
 for(let n=0;n<2;n++){
 let q=n?i:j,b=n?1:-1;
 type[q]=out;lineage[q]=code;age[q]=mixed[q]=0;energy[q]=.75;seed[q]=rand();
 life[q]=(stage===4?2.35:stage===1?3.82:4.65)+rand()*1.67;
 red[q]=color[0];green[q]=color[1];blueD[q]=color[2];
 U[q]=vx+b*dx;VY[q]=vy+wind+b*dy;W[q]=vz+b*dz
 }
 let first=!formed[out];formed[out]+=2;reacted++;recent[out]=now;lastPath[out]=code;
 if(first||tier(latestId)<=stage||now-recent[latestId]>.95)latestId=out;
 if(!seen.has(out))seen.add(out);
 if(out===38&&(!novaWave||now-novaWave.at>3.8)){
  novaWave={x,y,z,at:now,a,hit:false};
 }
 if((first||rand()<[0,.012,.045,.11,.21][stage])&&glints3.length<52)
 glints3.push({x,y,z,out,birth:now,a,stage})
}
function chemistry(i,j,a,b,sq,wide){
 if(a===b||wide||!chain||sq>.092)return false;
 let id=byPair[a*K+b];if(!id)return false;
 if(age[i]<(a<7?.038:.34)||age[j]<(b<7?.038:.34))return false;
 let step=tier(recipes[id-1].out);
 // Products need time to separate before the next encounter.
 if(step>1){
 let wait=step===2?.49:step===3?.73:.92;
 if((a>=7&&age[i]<wait)||(b>=7&&age[j]<wait))return false;
 if(sq>(step===2?.069:step===3?.052:.039))return false
 }
 let chance=step===1?.016:step===2?.047:step===3?.038:.031;
 if(a<7&&b<7){
 let law=rules[a*7+b];if(law===5||law===1)return false;
 if(law===4)chance=.054
 }
 if(rand()>chance)return false;
 result(i,j,id);return true
}
function countProducts(){
 current.fill(0);for(let i=0;i<total;i++)current[type[i]]++
}
function productMotion(i,t,x,y,z){
 let age0=age[i],s=seed[i],a=age0*(2.76+s)+s*tau;
 let form=forms[t-7],twist=form[6],pulse=sin(age0*7+s*9);
 let dx=U[i],dy=VY[i],dz=W[i],sx=-dz*twist,sz=dx*twist,sy=0;
 if(form[2]===1){sx+=1.22*sin(a+y);sz+=1.3*cos(a+x);sy=.6*pulse}
 if(form[2]===2){sy=.8*cos(a*3);sx-=.21*x;sz-=.21*z}
 if(form[2]===3){sy=sin(a*2.8)*2.54;sx+=cos(a*3)*2.5}
 if(form[2]===4){sy-=.47*dy;sx-=.25*dx;sz-=.25*dz}
 if(form[2]===5){sy=2.7*sin(a*2.4);sx+=1.8*cos(a*2.4)}
 if(form[2]===6){sy-=.32*dy;sx-=.14*dx;sz-=.14*dz}
 if(t===31){sx+=8*Math.sign(sin(a*5));sy+=11*Math.sign(cos(5*a))}
 if(t===35){sy+=2.55*cos(3*x+age0*4);sz-=1.55*z}
 if(t===38){sx+=x;sy+=y;sz+=z}
 U[i]+=sx*D;VY[i]+=sy*D;W[i]+=sz*D
}

// ── draw ──
const sun=C(0xff7925),gold=C(0xffce61),blue=C(0x3fbaff),mist=C(0x33ebff),peach=C(0xff8fcb),pale=C(0xc8f9ff);
const trailCount=4,xyz=new Float32Array(3*N),cols=new Float32Array(3*N),widths=vec(),tail=new Float32Array(6*N*trailCount),tailLight=tail.slice();
const marks=vec();
const particleGeo=new T.BufferGeometry(),tailGeo=new T.BufferGeometry();
function attrib(g,name,arr,k){g.setAttribute(name,new T.BufferAttribute(arr,k).setUsage(T.DynamicDrawUsage))}
attrib(particleGeo,'mark',marks,1);attrib(particleGeo,'position',xyz,3);attrib(particleGeo,'tint',cols,3);attrib(particleGeo,'diam',widths,1);
attrib(tailGeo,'position',tail,3);attrib(tailGeo,'color',tailLight,3);
const streamMat=shader(`varying vec3 col; varying float form;
void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;
float a=1.-sqrt(r);
vec3 core=col*(exp(-r*22.)*1.56+.32*a*a);
if(form>.5){
 float d=sqrt(r);float theta=atan(p.y,p.x);
 float soft=exp(-r*5.);
 float uv=abs(p.x)+abs(p.y);
 float star=abs(cos(3.*theta));
 float lines=pow(star,14.)*max(0.,1.-d);
 float s=exp(-r*27.);
 if(form<1.5)core=col*(.18*soft+.55*s);
 else if(form<2.5)core=col*(exp(-abs(d-.54)*26.)*1.45+.34*soft);
 else if(form<3.5)core=col*(1.95*exp(-abs(p.y)*15.-abs(p.x)*2.5)+soft*.13);
 else if(form<4.5)core=col*(max(0.,1.-uv)*1.32+exp(-abs(uv-.63)*25.)*.68);
 else if(form<5.5)core=col*(1.5*s+pow(abs(cos(theta*2.5)),7.)*(1.-d)*1.05);
 else if(form<6.5)core=col*(s+lines*1.73+.16*soft);
 else core=col*(s*2.+exp(-abs(p.y*p.x)*45.)*(1.-d));
 }
 gl_FragColor=vec4(core,1.);}`,{unit:{value:1}},
`uniform float unit;attribute vec3 tint;attribute float diam,mark;varying vec3 col;varying float form;
void main(){form=mark;vec4 v=modelViewMatrix*vec4(position,1.);float s=diam*unit/max(1.,-v.z);gl_PointSize=clamp(s,1.65,62.); col=tint*(.7+smoothstep(1.,6.,s)*.3);gl_Position=projectionMatrix*v;}`,
{depthWrite:false,blending:T.AdditiveBlending,transparent:true});
const plume=new T.Points(particleGeo,streamMat),filaments=new T.LineSegments(tailGeo,new T.LineBasicMaterial({vertexColors:true,blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
for(let p of [plume,filaments]){p.frustumCulled=false;world.add(p)}
const dust=points(2600,true),flash=points(850);
const sparks=points(2800),bloom=points(4350);
const sevenTints=tones.map(C);
function coronas(){
 const f=novaWave,u=f?now-f.at:-1;
 if(u>=0&&u<2.6){
  const k=max(0,u-.2),R=.15+3.12*(1-Math.exp(-2.3*k)),light=min(1,.23+u*3.3)*(1-k/2.45)**1.5;
  for(let a=0;a<7;a++){
   let t=a*tau/7+f.a+k*.62,ca=cos(t),sa=sin(t),color=sevenTints[a];
   for(let n=0;n<536;n++){
    let j=n/536,phi=tau*j,m=sin(j*pi)**.81,r=R*m*(1+.09*sin(7*phi+k*3)),w=sin(phi)*m*R*.31;
    let x=ca*r-sa*w,y=sa*r+ca*w,z=R*m*(.39*sin(2*phi+t)-.28*cos(t*3));
    let scatter=k*k*.067;
    bloom.add(f.x+x+scatter*sin(n*83),f.y+y+scatter*sin(n*32),f.z+z+scatter*cos(n*18),.037+.068*(n%9===0),color,light*(.28+.53*m))
   }
  }
  for(let j=0;j<520;j++){
   let a=tau*j/520,r=R*1.28;
   bloom.add(f.x+r*cos(a),f.y+r*.55*sin(a),f.z+r*.84*sin(a),.055,gold,light*.52)
  }
 }
 bloom.push()
}
let longTrails=true,low=false;
function updateInk(){
 counts.fill(0);let q=0,cur=(phaseIdx>>1)%5;
 let strength=(innerWidth<610?1.04:1)*(preset===0?.93:preset===3?1.02:.89);
 for(let i=0;i<total;i++){
 let n=i*3,x=X[i],y=Y[i],z=Z[i],f=seed[i],e=energy[i],m=mixed[i],t=type[i];
 counts[t]++;xyz[n]=x;xyz[n+1]=y;xyz[n+2]=z;
 let fade=min(1,life[i]*1.73,.39+age[i]*4.6),s=f*f*f*f;
 let boost=(.31+.64*s+.13*sin(f*79+now*3.4)+.26*e)*fade*strength*(1-.37*m);
 let hot=max(0,(f-.82)*2.78)*(.65+.34*sin(now*6+f*488));
 let varnish=sin(20*f+now+z)*.16;
 if(solo&&t<7)boost*=.026;
 let r=(red[i]*(1.05+varnish)+hot*.74+e*.22)*boost,
 g=(green[i]*(.94-varnish)+hot*.81+e*.28)*boost,
 b=(blueD[i]*(1.-varnish)+hot*.95+e*.2)*boost;
 if(t===1||t===4){g+=f*f*.21*boost;b*=.65}
 if(t===0)b+=.13*boost;
 marks[i]=0; widths[i]=(.039+.074*s+.05*e)*(.82+.26*fade);
 if(t>=7){
 let shape=forms[t-7][2],power=tier(t),star=f>.89;
 let warm=.34+.37*e+.38*s;
 if(t===38){let color=baseRGB[Math.floor(7*f)];r=color[0]*boost*1.64;g=color[1]*boost*1.64;b=color[2]*boost*1.64;warm+=.28}
 else if(t===11||t===29||t===35){
 let h=6.28*f+age[i]*2.1;
 r*=.71+.62*cos(h);g+=boost*(.44+.42*cos(h+2.094));b*=.89+.65*cos(h-2.094)
 }
 if(t===7||t===17||t===33){
 warm*=.51;
 if(i%4===0)dust.add(x,y,z,.32+f*.57,{r,g,b},.22)
 }
 if(star){marks[i]=shape;widths[i]=(.16+.11*seed[i]+.093*power)*(.68+e*.55);warm*=.82}
 else widths[i]*=1.1+power*.082;
 r*=warm;g*=warm;b*=warm
 }
 cols[n]=r;cols[n+1]=g;cols[n+2]=b;
 if(i%8===0)dust.add(x,y,z,.57+s*.21,{r,g,b},.28);
 if(!longTrails||f<.39)continue;
 let a=i*15,j=cur,p=x,o=y,h=z;
 for(let k=0;k<trailCount;k++){
 let l=a+3*j,tx=historyPos[l],ty=historyPos[l+1],tz=historyPos[l+2];
 let w=(1-k/trailCount)*.29,t2=(1-(k+1)/trailCount)*.29;
 tail[q]=p;tail[q+1]=o;tail[q+2]=h;tail[q+3]=tx;tail[q+4]=ty;tail[q+5]=tz;
 tailLight[q]=r*w;tailLight[q+1]=g*w;tailLight[q+2]=b*w;tailLight[q+3]=r*t2;tailLight[q+4]=g*t2;tailLight[q+5]=b*t2;
 p=tx;o=ty;h=tz;q+=6;j=(j+4)%trails
 }
 }
 for(let q of glints3){
 let l=clamp((now-q.birth)/.62,0,1),h=q.stage,rad=(1-(1-l)**3)*(.33+.32*h),col=C(colors[q.out]);
 let num=h===1?14:h===2?32:h===3?60:98;
 for(let j=0;j<num;j++){
 let a=tau*j/num+q.a,t=rad*(.81+.19*cos((h+3)*a));
 sparks.add(q.x+cos(a)*t,q.y+sin(a)*t*cos(q.a),q.z+sin(a)*t*sin(q.a),.034+.008*h,h===4?C(tones[Math.floor(j*7/num)]):col,(1-l)*(.34+.22*h))
 }
}
 sparks.push();coronas();
 if(burst>0){
 let r=(1-burst/.78)*8;
 for(let i=0;i<710;i++){let u=i*tau/710;flash.add(cos(u)*r,sin(5*u)*.036,sin(u)*r,.072,gold,burst*.54)}
 }
 if(playingGesture){
 let p=playingGesture,r=brush*(p.kind===0?.34:1.03);
 for(let k=0;k<92;k++){
 let a=tau*k/92,d=V(cos(a)*r,sin(a)*r,0).applyQuaternion(cam.quaternion);
 flash.add(p.x+d.x,p.y+d.y,p.z+d.z,.048,p.kind===0?C(tones[pen]):gold,.78)
 }}
 flash.push();dust.push();
 for(let geo of [particleGeo,tailGeo]){let n=geo===tailGeo?q/3:total;geo.setDrawRange(0,n);
 for(let a of Object.values(geo.attributes)){if(!n)continue;a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true}}
}
let az=.14,el=.14,zoom=1,goal=[.14,.14,1],last=0,debt=0,sampleClock=-500;
let exposure=1;
function size(){
 let px=low?.75:min(1.8,devicePixelRatio,sqrt(2500000/(innerWidth*innerHeight))),w=Math.round(innerWidth*px),h=Math.round(innerHeight*px);
 renderer.setSize(w,h,false);
 beauty.setSize(w,h);buff.forEach((b,i)=>b.setSize(Math.ceil(w/(i<2?3:8)),Math.ceil(h/(i<2?3:8))));
 cam.aspect=w/h;cam.updateProjectionMatrix();
 streamMat.uniforms.unit.value=h*1.36;
 for(let p of [stars,dust,flash,sparks,bloom])p.mat.uniforms.sz.value=h*1.36
}
function look(){
 let d=max(preset===0?16.25:16.54,15.9/cam.aspect)/zoom;
 cam.position.set(d*sin(az)*cos(el),d*sin(el),d*cos(az)*cos(el));cam.lookAt(0,0,0);cam.updateMatrixWorld()
}
function render(){
 updateInk();stars.obj.rotation.y=now*.008;time.value=now;
 renderer.setRenderTarget(beauty);renderer.render(world,cam);postprocess()
}
function frame(ms){
 let dt=clamp((ms-last)/1000,0,.075);last=ms;
 if(!document.hidden&&!$('atlas').open&&!book.open&&!$('rules').open&&!$('options').open&&!$('chooser').open){
 if(album){paperFrame(dt)}
 else{
 if(orbit&&!paused&&!active)goal[0]+=dt*.16;
 let alpha=1-Math.exp(-dt*13);az+=(goal[0]-az)*alpha;el+=(goal[1]-el)*alpha;zoom+=(goal[2]-zoom)*alpha;look();
 if(!paused){debt=min(.094,debt+dt*rate);while(debt>=D){advance();debt-=D}}
 render();
 if(ms>sampleClock+235){statusLine();sampleClock=ms}
 }
 }
 requestAnimationFrame(frame)
}

// ── photo ──
// A separate, reversible experiment. All visual state here is sampled from a frame number.
const archiveScene=new T.Scene(),memoCam=new T.PerspectiveCamera(39,1,.1,105),atelier=group(archiveScene),card=group(atelier),paperStars=stars.obj.clone();
archiveScene.add(paperStars);archiveScene.background=C(0x050d20);archiveScene.add(new T.HemisphereLight(0xfff1d6,0x225578,2));
const paperPlane=new T.PlaneGeometry(5.75,3.96),fxpage=group(card);
let hasWater=false,hasFire=false,reverse=false,cleaned=false,step=48,playing=true,pageTime=0,flip=0,angle=.1,tilt=.68;
function paperSide(back,reveal){
 const el=document.createElement('canvas');el.width=1152;el.height=792;let c=el.getContext('2d'),g=c.createRadialGradient(540,368,35,540,368,757);
 g.addColorStop(0,back?'#ffe4a8':'#214769');g.addColorStop(1,back?'#855634':'#051127');c.fillStyle=g;c.fillRect(0,0,1152,792);
 for(let i=0;i<48000;i++){c.fillStyle=i%2?'#65483219':'#fff2d416';c.fillRect(rnd()*1152,rnd()*792,rnd()*3+1,rnd()*3)}
 c.strokeStyle=back?'#6d3026':'#c79254';for(let z of [15,20,35])c.strokeRect(z,z,1152-2*z,792-2*z);
 c.fillStyle=c.strokeStyle;c.textAlign='center';c.font='36px SimSun';c.fillText(back?'大 图 书 馆　·　受 潮 的 底 片':'雨　 夜　　✧　　未　 题',576,97);
 if(back){c.font='142px KaiTi';c.fillText(reveal?'4':'四',687,446);c.fillStyle=reveal?'#662a24':'#57271410';c.fillText('5 -',498,446);
 if(!reveal)for(let i=0;i<115;i++){c.fillStyle='#62493910';c.beginPath();c.arc(475+rnd()*105,335+rnd()*130,24+rnd()*70,0,tau);c.fill()}
 c.fillStyle='#5f3622';c.font='40px KaiTi';c.fillText(reveal?'第五卷，第四张。':'第四面，还是第四张？',576,648)
 }else{
 c.strokeStyle='#ffd19348';c.lineWidth=2;c.beginPath();
 for(let i=0;i<14;i++){let a=tau*i/14,r=i%2?151:267;c.lineTo(576+cos(a)*r,396+sin(a)*r)}c.closePath();c.stroke();
 for(let i=0;i<5;i++){c.beginPath();c.arc(576,396,90+i*45,0,tau);c.stroke()}
 for(let i=0;i<1100;i++){c.fillStyle='#f4e8ce55';c.fillRect(50+rnd()*1052,120+rnd()*550,rnd()*2+1,rnd()*2+1)}
 c.font='27px SimSun';c.fillText('七 曜 实 验　／　同 人 演 绎',576,732)
 }
 const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex
}
const face=draw(paperPlane,basic(0xffffff,{map:paperSide(false)}),card);face.rotation.x=-pi/2;
const verso=draw(paperPlane,basic(0xffffff,{map:paperSide(true,false)}),card);verso.rotation.x=pi/2;verso.rotation.z=pi;
const wetBack=verso.material.map,dryBack=paperSide(true,true);
const outRing=ring(atelier,3.55,0,.022,basic(0x15476e)),inRing=ring(atelier,3.14,0,.021,basic(0x573924));seal(atelier,3.8,-.12,.52);
const ink=new T.InstancedMesh(pearlGeo,basic(0x040c26),28),sparkPts=points(6000),cloudPts=points(300,true);
archiveScene.add(sparkPts.obj,cloudPts.obj);fxpage.add(ink);ink.frustumCulled=false;
const glints=new T.InstancedMesh(pearlGeo,basic(0xc4faff),64);glints.frustumCulled=false;fxpage.add(glints);
const guideLink='<a href="https://thbwiki.cc/东方文花帖/Level_5#Level_5-4" target="_blank" rel="noreferrer">出处 ↗</a>';
function solved(){return $('source').value==='5'&&hasWater&&hasFire}
function annotate(){
 pressed('blue',hasWater);pressed('red',hasFire);$('motion').textContent=playing?'暂停':'播放';
 $('turn').textContent=reverse?'翻回正面':'翻到背面';$('wipe').hidden=!reverse||cleaned;$('snap').hidden=reverse;
 $('finding').innerHTML=solved()?'<b>水＆火符「燃素之雨」</b><br>《东方文花帖》5-4 · '+guideLink:
 hasWater&&hasFire?'本页没有这对属性的记录。<br><a href="https://thbwiki.cc/东方红魔乡/Stage_4" target="_blank" rel="noreferrer">核对四面符卡 ↗</a>': '试着单独点亮两环，再让它们同时亮起。';
 $('phase').textContent=reverse?(cleaned?'照片背面写着 5-4。带着原配方换本书查一查。':'背面的「四」前面有一片水渍。'):
 hasWater&&hasFire?'雨滴触纸才会燃亮 · 拖动时间条或逐帧观察':hasWater?'水雾浮起，墨点沉静。':hasFire?'墨点开始游动，雨还没来。':'一张失去题名的照片 · 从下方选择水或火';
 outRing.material.color.set(hasWater?0x57faff:0x15476e);inRing.material.color.set(hasFire?0xff902e:0x573924)
}
function seek(f){playing=false;step=(f+180)%180;annotate()}
$('moment').oninput=e=>seek(Number(e.target.value));$('prev').onclick=()=>seek(Math.floor(step)-1);$('next').onclick=()=>seek(Math.floor(step)+1);
$('motion').onclick=()=>{playing=!playing;annotate()};
$('turn').onclick=()=>{reverse=!reverse;annotate()};$('wipe').onclick=()=>{cleaned=true;verso.material.map=dryBack;annotate()};
$('blue').onclick=()=>{hasWater=!hasWater;note(554);annotate()};$('red').onclick=()=>{hasFire=!hasFire;note(329);annotate()};
$('source').onchange=annotate;
function openPage(on){
 if(on)$('mistcase').append($('sound'));
 else $('top').insertBefore($('sound'),$('opts'));
 cancelAction(false);album=on;document.body.classList.toggle('reading',on);contacts.clear();annotate()
}
$('story').onclick=()=>openPage(true);$('return').onclick=()=>openPage(false);
$('snap').onclick=()=>{
 playing=false;flip=0;annotate();paperFrame(0);let shot=canvas.toDataURL('image/png');$('image').src=shot;$('save').href=shot;
 $('caption').innerHTML=(hasWater?'水 ':'')+(hasFire?'火 ':'')+'· 第 '+(1+Math.floor(step))+' 帧<br>'+(solved()?'原作记录　水＆火符「燃素之雨」 · '+guideLink:'实验影像 · 未匹配当前书页的水火记录');$('still').showModal()
};
function paperFrame(dt){
 if(playing&&!reverse&&!$('still').open)step=(step+dt*30)%180;
 let f=Math.floor(step),t=f/30;
 $('moment').value=f;$('stamp').textContent=(f+1)+' / 180';
 flip+=((reverse?pi:0)-flip)*(1-Math.exp(-dt*10));card.rotation.z=flip;
 let a=canvas.width/canvas.height;memoCam.aspect=a;memoCam.updateProjectionMatrix();
 let d=max(13.95,11.95/a),e=reverse?1.42:tilt;
 let off=reverse||a>1?.03:.54;memoCam.position.set(d*cos(e)*sin(angle),d*sin(e)+off,d*cos(e)*cos(angle));memoCam.lookAt(0,off,0);
 sparkPts.mat.uniforms.sz.value=cloudPts.mat.uniforms.sz.value=canvas.height*1.39;
 let front=!reverse&&flip<.25;fxpage.visible=front;
 cloudPts.obj.visible=sparkPts.obj.visible=front;
 let m=new T.Matrix4(),g=0;
 for(let i=0;i<28;i++){
 let u=i*2.39996,r=.43+1.85*(i%8)/8,mv=hasFire&&!hasWater?t*1.72:0;
 let x=r*cos(u+mv)+.22*sin(3*mv+u),z=.68*r*sin(u+mv);
 ink.setMatrixAt(i,m.makeScale(.068,.011,.058).setPosition(x,.02,z))
 }
 ink.instanceMatrix.needsUpdate=true;
 for(let j=0;j<50&&hasWater;j++){
 let u=(f+j*43)%90/90,x=2.15*sin(j*3.42),z=1.29*cos(j*8.63);
 cloudPts.add(x,.47+.11*sin(j*21.+t),z,1.33,mist,.108);
 if(u<.7){
 let y=.08+2.75*(1-(u/.7)**2);
 glints.setMatrixAt(g++,m.makeScale(.033,.065,.033).setPosition(x,y,z));
 for(let k=0;k<17;k++)sparkPts.add(x,y+k*.018,z,.067,blue,1-k/17)
 }else{
 let life=(u-.7)/.3;
 for(let k=0;k<42;k++){let a=k*tau/42;
 sparkPts.add(x+life*.39*sin(a),.045,z+life*.39*cos(a),.043,hasFire?gold:mist,1-life)}
 if(hasFire){
 let h=sin(pi*life)**.55;
 cloudPts.add(x,.13,z,1.4,sun,h*.9);
 for(let k=0;k<92;k++){
 let s=k/92,r=.15*(1-s)*cos(k*4.27);
 sparkPts.add(x+r*sin(k*17)+.075*sin(s*4+t*6)*s,.035+h*s*.7,z+r*cos(k*17),.154-.094*s,k%4?sun:gold,(1-s*.86)*h)
 }
 }
 }
 }
 glints.count=g;glints.instanceMatrix.needsUpdate=true;
 for(let j=0;j<720;j++){
 let water=j%2;if(water?!hasWater:!hasFire)continue;
 let u=j*tau/360+t*(water?.45:-.72),r=(water?3.55:3.14)+.042*sin(u*15);
 sparkPts.add(cos(u)*r,.03+.065*sin(21*u),sin(u)*r,.082,water?mist:gold,.64)
 }
 sparkPts.push();cloudPts.push();renderer.setRenderTarget(beauty);renderer.render(archiveScene,memoCam);postprocess()
}

// ── panel ──
const productOf=(a,b)=>recipes[byPair[K*a+b]-1]?.out;
const formula=r=>species[r.a]+' ＋ '+species[r.b]+' → '+species[r.out];
let displayId=7,chosen=7,stableUntil=0,high=0,previousNotice=-1;
function resolveFocus(){
 let best=-1,score=0;
 for(let t=7;t<K;t++){
 if(!current[t])continue;
 let value=1+tier(t)*100+min(60,Math.sqrt(current[t]))+max(0,2-now-recent[t])*5;
 if(value>score){best=t;score=value}
 }
 if(focused>=7&&current[focused]&&tier(focused)>=tier(best))return focused;
 if(best<7)return productOf(A,B);
 if(current[displayId]>0&&tier(displayId)>=tier(best)&&performance.now()<stableUntil)return displayId;
 if(best!==displayId)stableUntil=performance.now()+2200;
 return best
}
function reactionPanel(){
 countProducts();remember();
 let out=resolveFocus(),r=recipes[lastPath[out]%128-1]||origins[out][0];
 let isLive=current[out]>0;
 let label=chain?(isLive?keys[tier(out)]:[1,5].includes(rules[A*7+B])?'反应受阻':'待接触'):'连锁已关';
 let root=$('trace');
 root.style.setProperty('--t',colors[out]);
 root.innerHTML='<i>'+label+'</i>'+species[r.a]+' ＋ '+species[r.b]+'　→ <b>'+species[out]+'</b><span>'+current[out]+' 颗</span>';
 displayId=out;
 if(isLive&&tier(out)>high){high=tier(out);if(high>1&&previousNotice!==out)note([0,330,523,659,988][high]);previousNotice=out}
 let routes=paths[out].filter(p=>p.other<7);
 ['addA','addB'].forEach((id,i)=>{
 let b=$(id),next=routes[i];b.hidden=!next||!chain||!isLive;
 if(b.hidden)return;
 b.style.setProperty('--ink',colors[next.other]);b.textContent='续入 '+species[next.other];
 b.title=formula(next.recipe);b.dataset.target=out;b.dataset.material=next.other
 });
 $('solo').textContent=solo?'还原':'显影';pressed('solo',solo);
 $('catalog').textContent='反应谱 '+seen.size+'/'+(K-7);
 $('toggleChain').textContent=chain?'连锁 开':'连锁 关';pressed('toggleChain',chain);
}
function continueChain(t,base){
 // Emit only raw material close to moving samples. The neighbour pass decides whether they touch.
 let samples=[];
 for(let i=0;i<total;i++)if(type[i]===t)samples.push(i);
 if(!samples.length){msg(species[t]+'已经散去，打开反应谱可以取样');return}
 let sample=Math.min(210,samples.length),anchor=[];
 saveUndo();focused=t;
 for(let j=0;j<sample;j++){
 let i=samples[Math.floor(rand()*samples.length)];
 anchor.push([X[i],Y[i],Z[i],U[i],VY[i],W[i]])
 }
 let per=min(55,max(6,Math.ceil(980/sample)));
 for(let [x,y,z,vx,vy,vz] of anchor)spawn(x,y,z,per,base,vx,vy,vz,.43);
 note(310+base*41);msg('已向'+species[t]+'注入'+species[base]+(paused?' · 继续播放或单步观察':' · 等待粒子相遇'));
}
function showEntry(t){
 chosen=t;let lev=tier(t),unlocked=seen.has(t);
 $('totalFound').textContent='已发现 '+seen.size+' / '+(K-7);
 $('species').replaceChildren();
 for(let j=1;j<=4;j++)pressed('tab'+j,j===lev);
 for(let i=7;i<K;i++)if(tier(i)===lev){
 let b=document.createElement('button');b.id='entry'+i;b.textContent=(seen.has(i)?'✦ ':'')+species[i];
 b.style.setProperty('--t',colors[i]);b.dataset.new=!seen.has(i);b.onclick=()=>showEntry(i);
 $('species').append(b);pressed(b.id,i===t)
 }
 $('facts').style.setProperty('--t',colors[t]);$('itemTitle').textContent=species[t];$('tierInfo').textContent=keys[lev]+' · '+(unlocked?'在场 '+current[t]+' 颗':'尚未合成');
 $('trait').textContent=forms[t-7][8];
 $('from').textContent='生成　'+origins[t].map(r=>species[r.a]+' ＋ '+species[r.b]).join('　/　');
 let log=ancestry(lastPath[t]);
 $('lineage').textContent=log.length?'最近一条路径　'+log.map(formula).join('　›　'):'';
 $('links').replaceChildren();
 if(paths[t].length){
 for(let p of paths[t]){
 let b=document.createElement('button');b.textContent='＋ '+species[p.other]+' → '+species[p.recipe.out];b.onclick=()=>showEntry(p.recipe.out);$('links').append(b)
 }
 }else $('links').textContent='终阶 · 万象散作七色星芒。';
 $('startPair').hidden=lev!==1;$('release').disabled=!unlocked;
}
function viewEntry(t){countProducts();showEntry(t);$('atlas').showModal()}
function initPanel(){
 for(let j=1;j<=4;j++){
 let b=document.createElement('button');b.id='tab'+j;b.textContent=keys[j];b.onclick=()=>showEntry([0,7,28,35,38][j]);$('tabs').append(b)
 }
 $('catalog').onclick=$('trace').onclick=()=>viewEntry(displayId);
 $('toggleChain').onclick=()=>action(()=>{chain=!chain;msg(chain?'接触时生成新粒子':'停止生成 · 已有产物会自然消散')});
 $('switchRule').onclick=()=>{$('atlas').close();$('custom').click()};
 $('solo').onclick=()=>{solo=!solo;reactionPanel();msg(solo?'显影 · 暂时调暗七曜原料，反应照常进行':'已恢复原料亮度')};
 $('returnSky').onclick=()=>$('atlas').close();
 for(let id of ['addA','addB'])$(id).onclick=e=>{let v=e.currentTarget.dataset;continueChain(+v.target,+v.material)};
 $('release').onclick=()=>{
 if(!seen.has(chosen))return;
 $('atlas').close();action(()=>{chain=true;let t=chosen;focused=t;
 let p=pointAt(innerWidth*.5,innerHeight*.5);spawn(p.x,p.y,p.z,680,t,0,0,0,.8);
 msg('已取样 '+species[t]+' · 点击「续入」试下一步')})
 };
 $('startPair').onclick=()=>{
 let r=origins[chosen][0];$('atlas').close();
 action(()=>{chain=true;solo=false;A=r.a;B=r.b;
 if([1,5].includes(rules[A*7+B])){setLaw(A,B,0);msg('本次已将这对元素切为交融，撤销可恢复')}else msg(species[A]+'与'+species[B]+'正在相遇');
 loadScene(0);home()})
 }
}

// ── controls ──
const icons={
 pause:'M8 4V20M16 4V20',play:'M6 3L20 12L6 21Z',feed:'M3 6H12Q17 6 15 3M3 12H19M3 18H13Q18 18 16 21',single:'M5 5L15 12L5 19ZM19 5V19',
 home:'M5 9V4M5 9H10M5 9A8 8 0 1 1 5 16',
 orbit:'M2 12a10 5 -31 1 0 20 0a10 5 -31 1 0 -20 0M9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
 sound:'M3 9H7L13 4V20L7 15H3ZM17 8Q21 12 17 16M20 5Q26 12 20 19',
 opts:'M3 7H8M12 7H21M3 17H14M18 17H21M8 7a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M14 17a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
 screen:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15',
 hide:'M2 12Q12 -2 22 12Q12 26 2 12ZM4 21L20 3',
 help:'M5 4Q8 3 12 6Q16 3 21 4V19Q16 18 12 21Q7 18 3 19V4H5M12 6V21',
 brush:'M10 13L19 3Q22 2 21 5L13 16ZM10 13Q5 12 5 17L2 21Q14 22 13 16M5 4V9M2 6.5H8',
 pull:'M3 3L9 9M9 4V9H4M21 3L15 9M15 4V9H20M3 21L9 15M9 20V15H4M21 21L15 15M15 20V15H20',
 push:'M9 9L3 3H8M3 3V8M15 9L21 3V8M21 3H16M9 15L3 21H8M3 21V16M15 15L21 21V16M21 21H16',
 swirl:'M12 12c1 -4 7 -1 4 3C11 22 1 12 9 5C19 -2 29 15 14 21Q3 24 2 11',
 erase:'M3 14L14 3Q15 2 16 3L22 9L10 21H8L3 16Q2 15 3 14ZM8 9L16 17M10 21H22',
 nova:'M12 1L14 9L21 4L16 11L23 13L15 15L18 22L12 17L6 22L9 15L1 12L9 10L4 4L10 8Z',
 clear:'M4 7H20M9 7V4H15V7M6 7L8 21H16L18 7M10 10V17'
};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[k]+'"/></svg>';
const pressed=(id,on)=>$(id).setAttribute('aria-pressed',on?'true':'false');
let audio=true,ac=null,master=null,tipUntil=0,active=null,contacts=new Map(),pinch=0,stack=[],slot=0;
function wakeAudio(){
 if(!audio||document.hidden)return;
 if(!ac){
  try{
   const Audio=window.AudioContext||window.webkitAudioContext;
   ac=new Audio();
   master=ac.createGain();master.connect(ac.destination);
  }catch{
   audio=false;
   $('sound').hidden=true;
   return;
  }
 }
 if(ac.state!=='running')ac.resume().catch(()=>{});
}
function note(freq){
 if(!audio||!master||document.hidden)return;
 const a=ac.createGain(),o=ac.createOscillator(),t=ac.currentTime;
 o.frequency.value=freq;a.gain.value=.044;a.gain.exponentialRampToValueAtTime(.0001,t+1.28);
 o.connect(a).connect(master);o.start();o.stop(t+1.3)
}
function msg(s){tipUntil=performance.now()+2600;$('info').textContent=s}
function hint(){tipUntil=0;$('info').textContent=paused?'已暂停 · 可转动视角或点单步推进':(mode===0?(multi?'混合笔 '+inkSet.map(i=>names[i]).join(''):'轻点注入'+names[pen])+' · 长按绘流 · 拖动旋转':'轻点'+toolData[mode][1]+' · 长按施力 · 拖动旋转')}
function statusLine(){
 reactionPanel();
 $('population').textContent=total.toLocaleString('zh-CN');
 let maxN=0,text='等待相遇';
 for(let i=0;i<49;i++)if(touches[i]>maxN){maxN=touches[i];text=names[i/7|0]+' × '+names[i%7]+'　'+reactions[rules[i]]}
 $('encounter').textContent=text;
 if(tipUntil&&tipUntil<performance.now())hint()
}
function saveUndo(){
 if(stack.length>=9)stack.shift();
 stack.push({ledger:ledger(),preset,A,B,rules:rules.slice(),feed,now,salt,retire,total,phaseIdx,data:state.map(a=>a.slice(0,total)),trail:historyPos.slice(0,total*15)});
 $('undo').disabled=false
}
function undo(){
 let v=stack.pop();if(!v)return;
 ({preset,A,B,rules,feed,now,salt,retire,total,phaseIdx}=v);
 backTo(v.ledger);state.forEach((a,i)=>a.set(v.data[i]));historyPos.set(v.trail);touches.fill(0);burst=0;
 $('undo').disabled=!stack.length;refresh();msg('已撤销')
}
function action(f){saveUndo();f();refresh()}
function button(parent,id,name,fn,key=id){
 let b=document.createElement('button');b.id=id;b.title=name;b.setAttribute('aria-label',name);b.onclick=fn;b.innerHTML=icon(key)+(parent==='views'?name:'');$(parent).appendChild(b);return b
}
const titles=['双流交锋','七曜星涡','双螺旋','自由绘流'];
function home(){goal=preset===1?[.2,.84,1.015]:preset===2?[.23,.16,.95]:[.14,.14,1];orbit=false;pressed('orbit',false)}
function switchTo(i){action(()=>{loadScene(i);home()});hint()}
function pause(){paused=!paused;refresh();hint()}
function refresh(){
 reactionPanel();
 $('preset').selectedIndex=preset;
 for(let [id,i] of [['left',A],['right',B]]){$(id).style.setProperty('--tone',tones[i]);$(id).textContent=names[i]}
 $('law').selectedIndex=rules[A*7+B];
 $('pause').innerHTML=icon(paused?'play':'pause');$('pause').title=paused?'继续':'暂停';$('pause').setAttribute('aria-label',$('pause').title);
 soundButton.title=audio?'关闭音效':'开启音效';
 pressed('pause',paused);pressed('feed',feed);pressed('orbit',orbit);pressed('sound',audio);pressed('trails',longTrails);pressed('eco',low);
 $('feed').title=feed?'停止持续发射':'开始持续发射';$('feed').setAttribute('aria-label',$('feed').title);
 $('single').disabled=!paused;$('feed').disabled=preset===3;
 for(let node of $('grid').querySelectorAll('select'))node.selectedIndex=rules[+node.dataset.ix];
 pressed('multi',multi);$('multi').textContent=multi?'✓':'＋';for(let k=0;k<7;k++)pressed('pen'+k,inkSet.includes(k)&&mode===0);
 toolData.forEach(([key],k)=>pressed(key,mode===k))
}
$('multi').onclick=()=>{multi=!multi;inkSet=[pen];pickTool(0);msg(multi?'混合笔已开 · 再点其他元素加入这一笔':'已恢复单色画笔')};
function pickElement(k){
 if(multi){
 if(!inkSet.includes(k))inkSet.push(k);else if(inkSet.length>1)inkSet=inkSet.filter(i=>i!==k)
 }else inkSet=[k];
 pen=inkSet[inkSet.length-1];pickTool(0);note([392,440,523,587,659,784,880][k])}
function pickTool(k){mode=k;refresh();hint()}
const toolData=[['brush','注入'],['pull','牵引'],['push','推开'],['swirl','旋涡'],['erase','消散']];
toolData.forEach(([key,name],i)=>button('views',key,name,()=>pickTool(i)));
button('views','nova','震荡',()=>action(()=>{detonate();note(110)}));
button('top','pause','暂停',pause);
button('top','single','单步推进',()=>{if(paused)advance()});
button('top','feed','持续发射',()=>{feed=!feed;refresh();msg(feed?'已恢复发射':'已停流 · 现有粒子继续运动')});
button('top','orbit','自动巡游',()=>{orbit=!orbit;refresh()});
button('top','home','镜头复位',home);
const soundButton=button('top','sound','音效',()=>{
 audio=!audio;
 if(audio)wakeAudio();
 if(master)master.gain.value=audio?1:0;
 if(audio)note(523);
 refresh()
});
// Start on the first gesture, including a tap directly on a ring in the photo.
for(const event of ['pointerdown','pointerup','keydown','click']){
 document.addEventListener(event,e=>{
  if(!soundButton.contains(e.target))wakeAudio()
 },true)
}
document.addEventListener('visibilitychange',()=>{
 if(!ac)return;
 if(document.hidden)ac.suspend().catch(()=>{});
 else wakeAudio()
});
button('top','opts','调节和配方',()=>$('options').showModal());
button('top','screen','全屏',async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen()}catch{msg('当前窗口不支持全屏')}});
function toggleHide(){hidden=!hidden;document.body.classList.toggle('hidden',hidden)}
button('top','hide','纯画面 (H)',toggleHide);$('restore').onclick=toggleHide;
button('top','help','玩法',()=>book.showModal());
$('clear').innerHTML=icon('clear');$('clear').onclick=()=>action(()=>{feed=false;cleanLab();total=0;touches.fill(0);msg('已清空 · 点画面重新注入，或撤销')});
$('undo').onclick=undo;
$('preset').onchange=e=>{switchTo(e.target.selectedIndex);e.target.blur()};
$('before').onclick=()=>switchTo((preset+3)%4);$('after').onclick=()=>switchTo((preset+1)%4);
$('exchange').onclick=()=>action(()=>{[A,B]=[B,A];clash()});
$('strike').onclick=()=>action(()=>{clash();note(293);msg(names[A]+' × '+names[B]+'　'+reactions[rules[A*7+B]])});
function choose(i){slot=i;$('chooser').querySelector('h2').textContent=i?'右侧元素':'左侧元素';$('chooser').showModal()}
$('left').onclick=()=>choose(0);$('right').onclick=()=>choose(1);
for(let k=0;k<7;k++){
 let b=document.createElement('button');b.id='pen'+k;b.style.setProperty('--tone',tones[k]);b.innerHTML=names[k]+'<i>'+ (k+1)+'</i>';b.setAttribute('aria-label',names[k]+'元素');b.onclick=()=>pickElement(k);$('elements').append(b);
 let a=document.createElement('button');a.textContent=names[k];a.style.color=tones[k];a.onclick=()=>{
 action(()=>{if(k===(slot?A:B))[A,B]=[B,A];else if(slot)B=k;else A=k;clash()});
 $('chooser').close();note(440+k*55)
 };$('choices').append(a)
}
function setLaw(a,b,k){rules[a*7+b]=rules[b*7+a]=k}
function fillLaw(d){reactions.forEach(r=>d.add(new Option(r)))}
fillLaw($('law'));$('law').onchange=e=>{let k=e.target.selectedIndex;action(()=>setLaw(A,B,k));msg(chain&&(k===5||k===1)?'这一对不再生成新产物，已有粒子仍会继续反应。':explain[k]);e.target.blur()};
for(let a=0;a<7;a++)for(let b=a+1;b<7;b++){
 let l=document.createElement('label'),s=document.createElement('select');s.dataset.ix=a*7+b;fillLaw(s);
 l.innerHTML='<span><i style="color:'+tones[a]+'">'+names[a]+'</i> <i style="color:'+tones[b]+'">'+names[b]+'</i></span>';l.append(s);$('grid').append(l);
 s.onchange=()=>{let k=s.selectedIndex;action(()=>setLaw(a,b,k));$('meaning').textContent=reactions[k]+'　'+explain[k]}
}
$('custom').onclick=()=>{$('meaning').textContent=explain[rules[A*7+B]];$('rules').showModal()};
$('resetRules').onclick=()=>action(()=>{rules=defaultRules.slice();$('meaning').textContent='已还原七曜相互作用。'});
$('randomRules').onclick=()=>action(()=>{for(let a=0;a<7;a++)for(let b=a+1;b<7;b++)setLaw(a,b,Math.floor(rnd()*6));$('meaning').textContent='已随机分配，关闭后观察变化。'});
for(let d of [$('atlas'),book,$('options'),$('rules'),$('chooser')]){
 let b=document.createElement('button');b.className='x';b.textContent='×';b.ariaLabel='关闭';b.onclick=()=>d.close();d.prepend(b);
 d.onclick=e=>{if(e.target===d&&e.clientX<d.getBoundingClientRect().left)d.close()}
}
const sliders=['speed','strength','width','zplane'];
function slidersChanged(){
 [rate,force,brush,depth]=sliders.map(k=>+$(k).value);
 sliders.forEach(k=>$(k).nextElementSibling.value=(+$(k).value).toFixed(1)+(k==='zplane'?'':'×'))
}
sliders.forEach(k=>$(k).oninput=slidersChanged);slidersChanged();
$('trails').onclick=()=>{longTrails=!longTrails;refresh()};
$('eco').onclick=()=>{low=!low;size();refresh()};
$('saveMix').onclick=()=>{try{localStorage.setItem('qiyao-1',JSON.stringify({rules,preset,A,B,rate,force,brush,depth,feed,multi,inkSet,chain}));$('options').close();msg('配方已保存在此浏览器')}catch{msg('当前浏览器不支持本地存储');$('options').close()}};
$('readMix').onclick=()=>{try{
 let v=JSON.parse(localStorage.getItem('qiyao-1'));if(!v||!Array.isArray(v.rules)||v.rules?.length!==49||!v.rules.every(x=>Number.isInteger(x)&&x>=0&&x<6)||!names[v.A]||!names[v.B]||!titles[v.preset])throw Error();
 saveUndo();chain=v.chain!==false;rules=v.rules.slice();A=v.A;B=v.B;
 if(v.inkSet?.length&&v.inkSet.length<=7&&v.inkSet.every(i=>Number.isInteger(i)&&names[i])){inkSet=v.inkSet;multi=!!v.multi;pen=inkSet[inkSet.length-1]}
 [v.rate,v.force,v.brush,v.depth].forEach((x,i)=>$(sliders[i]).value=x);slidersChanged();loadScene(v.preset);feed=!!v.feed;home();pickTool(0);msg('已按配方重开实验')
 }catch{msg('尚未找到可用配方')} $('options').close()};
$('camera').onclick=()=>{render();let a=document.createElement('a');a.download='七曜流转.png';a.href=canvas.toDataURL('image/png');a.click()};

function span(){let [a,b]=contacts.values();return max(1,hypot(a.x-b.x,a.y-b.y))}
function cancelAction(rollback){if(active){clearTimeout(active.timer);if(rollback&&active.marked)undo()}active=playingGesture=null;canvas.style.cursor='grab'}
function pointAt(x,y){
 let axis=cam.getWorldDirection(V()),r=new T.Raycaster();r.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},cam);
 let p=r.ray.intersectPlane(new T.Plane(axis,-depth),V());p.clampLength(0,6.95);return {x:p.x,y:p.y,z:p.z,kind:mode,axis}
}
function activate(a,hold){
 if(active!==a||a.type!=='pending')return;clearTimeout(a.timer);
 saveUndo();orbit=false;pressed('orbit',false);a.marked=true;a.type='draw';let p=pointAt(a.u,a.v);
 if(hold&&!paused){playingGesture=p;manipulate(p,false)}else manipulate(p,true);
 canvas.style.cursor='crosshair';note(280+pen*64)
}
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onpointerdown=e=>{
 let x=e.clientX,y=e.clientY;contacts.set(e.pointerId,{x,y});canvas.setPointerCapture(e.pointerId);
 if(contacts.size>1){cancelAction(true);pinch=span();orbit=false;pressed('orbit',false);return}
 let a=active={id:e.pointerId,x,y,u:x,v:y,type:album?'page':hidden||e.button!==0?'spin':'pending'};
 if(a.type==='pending'){
 if(e.shiftKey)activate(a,true);else a.timer=setTimeout(()=>activate(a,true),295)
 }
};
canvas.onpointermove=e=>{
 let x=e.clientX,y=e.clientY;if(contacts.has(e.pointerId))contacts.set(e.pointerId,{x,y});
 if(contacts.size>1){if(!album){let d=span();goal[2]=clamp(goal[2]*d/pinch,.56,3.8);pinch=d}return}
 let a=active;if(!a||a.id!==e.pointerId)return;
 if(a.type==='pending'){
 if(hypot(x-a.u,y-a.v)<(e.pointerType==='touch'?8:5))return;
 clearTimeout(a.timer);a.type='spin'
 }
 let dx=x-a.x,dy=y-a.y;
 if(a.type==='spin'){orbit=false;pressed('orbit',false);goal[0]-=dx*.007;goal[1]=clamp(goal[1]+dy*.006,-1.53,1.53)}
 else if(a.type==='page'&&!reverse){angle=clamp(angle-dx*.006,-.65,.65);tilt=clamp(tilt+dy*.006,.35,1.47)}
 else if(a.type==='draw'){
 let p=pointAt(x,y),prev=pointAt(a.x,a.y);for(let k of ['x','y','z'])p['v'+k]=clamp((p[k]-prev[k])*12,-5,5);
 if(paused||hypot(dx,dy)>14)manipulate(p,false);playingGesture=p;
 }
 a.x=x;a.y=y
};
canvas.onpointerup=e=>{
 contacts.delete(e.pointerId);let a=active;if(!a||a.id!==e.pointerId)return;
 if(a.type==='pending'&&hypot(a.u-e.clientX,a.v-e.clientY)<10)activate(a,false);
 if(hidden&&!album&&hypot(a.u-e.clientX,a.v-e.clientY)<5)toggleHide();
 cancelAction(false)
};
canvas.onpointercancel=canvas.onlostpointercapture=e=>{contacts.delete(e.pointerId);if(active?.id===e.pointerId)cancelAction(e.type==='pointercancel')};
window.addEventListener('blur',()=>{contacts.clear();cancelAction(false)});
canvas.onwheel=e=>{if(album)return;e.preventDefault();goal[2]=clamp(goal[2]*Math.exp(-clamp(e.deltaY,-170,170)*.0012),.56,3.8)},{passive:false};
window.addEventListener('keydown',e=>{
 if(e.repeat||active||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]'))return;
 if(album){if(e.key==='Escape')openPage(false);return}
 if(e.code==='Space'){e.preventDefault();pause()}
 if(e.key>='1'&&e.key<='7')pickElement(Number(e.key)-1);
 if(e.code==='KeyH'||(hidden&&e.key==='Escape'))toggleHide();
 if(e.code==='KeyZ')undo();if(e.code==='KeyR')home();if(e.code==='KeyF')$('nova').click()
});
initPanel();window.addEventListener('resize',size);size();look();loadScene(0);refresh();hint();
if(matchMedia('(prefers-reduced-motion:reduce)').matches) {
  pause();
  playing=false;
}
if(new URLSearchParams(location.search).get('photo')==='1')openPage(true);
$('fallback').hidden=true;
requestAnimationFrame(frame);
})();
