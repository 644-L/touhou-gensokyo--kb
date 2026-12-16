/* Hand-built diorama. The static solids are baked into one vertex buffer.
   'lamp' stores local sunset times, with a negative value for always-lit gold. */
function buildIsland(T) {
  let seed = 3885;
  const rand = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const pick = arr => arr[Math.floor(rand()*arr.length)];
  const TAU = Math.PI*2, {sin,cos} = Math;
  const colors = {}, shapes = new Map(), v = new T.Vector3(), n = new T.Vector3();
  const matrix = new T.Matrix4(), normal = new T.Matrix3(), rotation = new T.Quaternion();
  const point = new T.Vector3(), size = new T.Vector3(), euler = new T.Euler();
  const points = [], hands = [];
  let pos=[], normals=[], tint=[], lamp=[];
  function rgb(hex) {
    return colors[hex] ||= [hex >> 16, hex >> 8 & 255, hex & 255].map(c=>c/255);
  }
  function put(x,y,z,nx,ny,nz,c,k=0,f=1) {
    pos.push(x,y,z); normals.push(nx,ny,nz);
    const col = rgb(c);
    tint.push(col[0]*f,col[1]*f,col[2]*f); lamp.push(k);
  }
  function solid(key,make,x,y,z,w,h,d,c,ry=0,k=0,rz=0,rx=0) {
    if (!shapes.has(key)) {
      const geo=make();
      shapes.set(key,geo.index?geo.toNonIndexed():geo);
    }
    const {position:p,normal:a}=shapes.get(key).attributes;
    matrix.compose(point.set(x,y,z),rotation.setFromEuler(euler.set(rx,ry,rz,'YXZ')),size.set(w,h,d));
    normal.getNormalMatrix(matrix);
    for(let i=0;i<p.count;i++) {
      v.fromBufferAttribute(p,i).applyMatrix4(matrix);
      n.fromBufferAttribute(a,i).applyNormalMatrix(normal);
      put(v.x,v.y,v.z,n.x,n.y,n.z,c,k);
    }
  }
  const gem=(x,y,z,w,h,d,c,ry=0,k=0,rz=0)=>solid('ico',()=>new T.IcosahedronGeometry(1),x,y,z,w,h,d,c,ry,k,rz);
  function face(a,b,c,color,f=1) {
    n.set(...b).sub(point.set(...a)).cross(v.set(...c).sub(point)).normalize();
    for(const p of [a,b,c]) put(...p,n.x,n.y,n.z,color,0,f);
  }
  function glow(x,y,z,r,k=17,c=0xff9a3e) {points.push([x,y,z,r,k,...rgb(c)]);}
  function buffer() {
    const g=new T.BufferGeometry();
    for(const [key,values,count] of [['position',pos,3],['normal',normals,3],['tint',tint,3],['lamp',lamp,1]]) {
      g.setAttribute(key,new T.Float32BufferAttribute(values,count));
    }
    pos=[]; normals=[]; tint=[]; lamp=[];
    return g;
  }

  // Connected bedrock, eroded in concentric layers. Angles wrap at the seam.
  const slices=260;
  const edge=a=>9.96+.27*sin(5*a)+.19*cos(9*a)+.15*sin(16*a)+.063*cos(41*a);
  const shore=a=>7.2+.41*sin(5*a)+.28*sin(8*a)-4.37*Math.pow(Math.max(0,-cos(a)),3);
  const radial=(a,r,y)=>[sin(a)*r,y,cos(a)*r*.88+1];
  const terrace=(a,r)=>.28+Math.max(0,Math.min(1,(-cos(a)*r-2.1)/2))*(.31+.05*sin(5*a));
  const V=(...args)=>new T.Vector3(...args),between=(a,b)=>a+(b-a)*rand();
  function tri(a,b,c,col,f,k){
    n.set(...b).sub(point.set(...a)).cross(v.set(...c).sub(point)).normalize();
    for(const p of [a,b,c])put(...p,n.x,n.y,n.z,col,k,f);
  }
  function join(A,B,c,k,f=1){
    for(let i=0;i<A.length;i++){
      const j=(i+1)%A.length;
      tri(A[i],B[i],A[j],c,f,k);tri(A[j],B[i],B[j],c,f,k);
    }
  }
  const angles=Array.from({length:slices},(_,i)=>i*TAU/slices);
  const ring=(offset,y)=>angles.map(a=>radial(a,shore(a)+offset,y));
  let prev=ring(-.25,-.34);
  for(let j=0;j<=7;j++){
    const u=j/7;
    const row=angles.map(a=>{
      const r=shore(a)+(edge(a)-shore(a))*u;
      const h=terrace(a,r)+.042*sin(a*17+u*8)+.06*cos(27*a-4*u)+.07*rand();
      return radial(a,r,j===0?.07:h+sin(u*3.14)*.079);
    });
    join(prev,row,j<2?0x9e9a70:0x678442,3);prev=row;
  }
  for(let j=0;j<=16;j++){
    const u=j/16;
    const row=angles.map(a=>{
      const ridge=.17*cos(38*a+.7*u)+.22*sin(15*a+u)+.084*sin(91*a)+.092*rand();
      const step=Math.sin(53*u+a*4)*.08;
      const r=(edge(a)-.07+ridge+step-.59*u-2.39*u*u)*Math.sqrt(1-u*u);
      return radial(a,r,.14-4.37*u+.083*sin(a*10+u*4)+(.68*cos(a*18)+.24*sin(a*47))*u+.08*rand());
    });
    join(prev,row,0x686171,2,1-.37*u);prev=row;
  }
  // Smooth weathered stones with a fractured shoulder, moss cap and shadowed foot.
  function crag(x,y,z,w,h,depth,rock,sides=10,levels=6,mountain=false){
    const a=rand()*TAU,phase=rand()*TAU,lean=between(-.3,.3),rows=[];
    const expo=mountain?.94:.77,power=q=>Math.sign(q)*Math.abs(q)**expo;
    for(let i=0;i<=levels;i++){
      const t=i/levels,band=(t-.5)*Math.PI;
      const radius=mountain?Math.pow(1-t,.74)*1.23:Math.pow(Math.max(0,cos(band)),.67);
      const H=mountain?t:sin(band);
      const row=[];
      for(let j=0;j<sides;j++){
        const theta=j*TAU/sides;
        const grain=sin(theta*4.+phase+.9*t)+.61*cos(theta*8.+t*2.)+.42*sin(t*16.+theta*3)+.65*(rand()-.5);
        const radius2=radius*(1+(mountain?.19:.078)*grain);
        const u=power(cos(theta))*w*radius2+lean*w*H,d=power(sin(theta))*depth*radius2;
        row.push([x+u*cos(a)-d*sin(a),y+h*(H+radius*(mountain?.062:.052)*grain),z+d*cos(a)+u*sin(a)]);
      }
      rows.push(row);
    }
    for(let i=1;i<rows.length;i++)join(rows[i-1],rows[i],rock,mountain?4:2,.67+.35*i/levels);
  }
  const rocks=[0x716875,0x8c7877,0x67687a,0x6c625f,0x757880];
  for(const sign of [-1,1]){
    for(let i=0;i<16;i++){
      const v=i/15,x=sign*(6.03+2.7*v),z=-5.33+v*4.12;
      const h=(1-v*.7)*(2.95+.44*sin(v*19.7)+between(-.5,.46));
      crag(x,.2,z,1.09,h,1.04,0x747888,19,10,true);
    }
    for(let i=0;i<45;i++)crag(sign*between(.91,5.6),.006,between(-1.37,-1.05),.135,between(.044,.19),.16,pick(rocks),7,4);
  }
  for(let i=0;i<145;i++){
    const a=i/145*TAU,[x,,z]=radial(a,edge(a)-.17,0);
    const width=between(.27,.68);
    crag(x,-.51,z,width,between(.72,1.13),width*.9,pick(rocks),9,6);
    if(i%4===0)gem(x*.91,-1.41-rand()*.82,z*.91,.064,between(.18,.57),.072,0x77efff,a,-2);
  }
  for(let i=0;i<342;i++){
    const a=i/342*TAU,[x,,z]=radial(a,shore(a)+between(-.13,.35),0);
    if(z<-.98&&Math.abs(x)<5.5)continue;
    const w=between(.12,.53);
    crag(x,.089,z,w,w*between(.48,.94),w*.81,pick(rocks),9,5);
    if(i%2===0)crag(x+.26,.048,z+.073,.131,.11,.095,pick(rocks),7,4);
  }
  // A narrow shadowed seam and clusters of mineral points under the perimeter.
  for(let i=0;i<83;i++){
    const a=i*2.4,[x,,z]=radial(a,edge(a)-.61,0);
    const w=between(.11,.35);
    crag(x,-1.14,z,w,between(.41,1.41),w*.89,0x5b5466,7,4);
  }

  const manor=decodeManor(T);
  for(const [x,y,z] of scarletData[1])glow(x*.236,z*.236,-3.05-y*.236,1.08,16.5);
  for(const [z,side] of [[-3.05+.236*1.86,1],[-3.05-.236*7.06,-1]]){
    hands.push([.236*19.78,z,side]);
    glow(0,.236*19.78,z+.07*side,1.03,16.05,0xffad4c);
  }
  glow(0,.236*12.97,-2.11,1.66,16.38,0xff505a);
  for(const sign of [-1,1]){
    for(let i=0;i<7;i++){
      const x=sign*(1.54+i*.431);
      glow(x,1.54,-2.92,.9,17.25+rand()*1.82,0xff9c59);
      glow(x,2.62,-2.92,.86,17.38+rand()*1.82,0xffad69);
    }
  }
  // Locally drawn sprays. The atlas contains a single twig, never a whole tree.
  const atlas=document.createElement('canvas');atlas.width=1024;atlas.height=512;
  const ctx=atlas.getContext('2d');
  function stroke(x,y,X,Y,w,c){
    ctx.lineWidth=w;ctx.strokeStyle=c;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke();
  }
  function leaf(x,y,theta,size,shade){
    ctx.save();ctx.translate(x,y);ctx.rotate(theta);ctx.scale(size,size);
    ctx.fillStyle='rgb('+shade+','+shade+','+shade+')';
    ctx.beginPath();ctx.moveTo(0,0);
    for(let i=-3;i<=3;i++){
      const t=i*.63;
      ctx.lineTo(.42*sin(t-.31),-.43-.44*cos(t-.31));
      ctx.lineTo(.83*sin(t),-.51-.91*cos(t));
    }
    ctx.closePath();ctx.fill();ctx.restore();
  }
  for(let i=0;i<27;i++){
    const side=i%2?1:-1,t=i/26,dy=478-399*t;
    const tx=256+side*(.026+.94*Math.pow(1-t,.72))*between(132,212),ty=dy-between(29,55);
    stroke(256,dy,tx,ty,6,'#878787');
    for(let j=0;j<62;j++){
      const f=j/62,x=256+(tx-256)*f,y=dy+(ty-dy)*f;
      stroke(x,y,x+side*rand()*(31-16*t),y+(j%2===0?1:-1)*between(6,36-18*t),between(1.7,4.5),pick(['#aaaaaa','#dedede','#ffffff','#676767']));
    }
  }
  stroke(256,500,256,19,6,'#aaaaaa');
  for(let i=0;i<16;i++){
    const x=768+between(-138,138),y=between(103,383);
    stroke(768,482,x,y,2,'#585858');
    for(let j=0;j<28;j++){
      const a=rand()*TAU,b=rand()*66;
      leaf(x+b*sin(a),y+b*cos(a),a,between(10,27),Math.floor(between(132,255)));
    }
  }
  const twigs=new T.CanvasTexture(atlas);twigs.anisotropy=4;
  const branchPos=[],branchCol=[],texcoords=[],branchNormals=[],branchIdx=[];
  function spray(P,Q,width,roll,c,f,kind){
    const axis=Q.clone().sub(P).normalize();
    const u=V(-axis.z,0,axis.x).normalize().applyAxisAngle(axis,roll).multiplyScalar(width);
    const start=branchPos.length/3,col=rgb(c);
    const N=V().crossVectors(u,axis).normalize();if(N.y<0)N.negate();
    for(let j=0;j<4;j++){
      const tip=j>1,side=j%2;
      const pt=(tip?Q:P).clone().addScaledVector(u,side?1:-1);
      branchPos.push(...pt.toArray());branchNormals.push(N.x,N.y,N.z);
      const lum=f*(tip?1.2:.69);
      branchCol.push(col[0]*lum,col[1]*lum,col[2]*lum);
      texcoords.push(kind*.5+.006+.488*side,tip?.995:.005);
    }
    branchIdx.push(start,start+2,start+1,start+1,start+2,start+3);
  }
  const bark=0x5f4038;
  function wood(P,Q,width,r2){
    const dir=Q.clone().sub(P).normalize(),u=V(0,0,1).cross(dir).normalize(),v=V().crossVectors(dir,u);
    const section=(C,R)=>Array.from({length:6},(_,j)=>C.clone().addScaledVector(u,R*cos(j*TAU/6)).addScaledVector(v,R*sin(j*TAU/6)).toArray());
    join(section(P,width),section(Q,r2),bark,5);
  }
  function cedar(x,y,z,h){
    const P=V(x,y,z),top=V(x+h*between(-.041,.041),y+h,z);
    wood(P,top,h*.019,.004);
    const col=pick([0x328567,0x33866e,0x56a463,0x3a9284,0x68a178]);
    const phase=rand()*TAU;
    for(let i=0;i<10;i++){
      const t=i/10,a=phase+2.4*i;
      const L=P.clone().lerp(top,.18+.8*t),length=between(.175,.275)*h*(1-.81*t);
      for(let j=0;j<8;j++){
        const b=a+j*TAU/8+rand()*.32,r=length*between(.8,1.29);
        const base=L.clone().add(V(0,h*.036*sin(b*11),0));
        const tip=L.clone().add(V(r*cos(b),h*(-.111+.153*t+rand()*.098),r*sin(b)));
        spray(base,tip,r*.37,between(-.81,.81),col,.66+.37*t+rand()*.19,0);
        if(j%2===0)spray(base,tip,r*.35,1.23+.32*sin(b*3),col,.79+.3*t,0);
      }
    }
    for(let k=0;k<6;k++)spray(P.clone().lerp(top,.858),top.clone().add(V(h*.025*cos(k),h*(.027+.016*cos(7*k)),h*.025*sin(k))),h*.038,k*.51,col,1.23,0);
  }
  function maple(x,y,z,h,palette){
    const P=V(x,y,z),J=P.clone().add(V(h*between(-.075,.075),h*.37,h*between(-.06,.06)));
    const heel=V(x,y-.34,z);
    wood(heel,J,h*.036,h*.021);
    for(let k=0;k<6;k++){
      const a=k*1.047;
      wood(P.clone().lerp(J,.24),heel.clone().add(V(.32*cos(a),.21,.32*sin(a))),h*.025,.016);
    }
    const lean=rand()*TAU;
    for(let i=0;i<10;i++){
      const a=lean+i*2.4,r=between(.24,.39)*h*(1-i*.064);
      const elbow=J.clone().add(V(.52*r*cos(a),h*(.097+.026*i),.52*r*sin(a)));
      const end=J.clone().add(V(r*cos(a),h*(.21+.044*i),r*sin(a)));
      wood(J,elbow,h*.022,h*.015);wood(elbow,end,h*.015,h*.005);
      for(let j=0;j<4;j++){
        const u=a+j*1.78;
        const tip=end.clone().add(V(.11*h*cos(u),h*between(-.08,.077),.11*h*sin(u)));
        wood(end,tip,h*.006,h*.002);
        const c=pick(palette);
        for(let k=0;k<7;k++){
          const yaw=u+2.4*k,extent=h*between(.113,.212);
          spray(tip.clone().add(V(0,-h*.047,0)),tip.clone().add(V(extent*cos(yaw),h*between(-.055,.163),extent*sin(yaw))),h*.104,rand()*Math.PI,c,between(.83,1.12)+.025*i,1);
        }
      }
    }
  }
  const scarlet=[0xe24c20,0xc43024,0xf27a2f,0xb51922,0xf2ae4c],pink=[0xe76b86,0xffc3c9,0xf782a0,0xfdbb92];
  const trees=[];
  for(const sign of [-1,1]){
    maple(sign*5.85,.33,-.92,2.83,scarlet);
    maple(sign*6.78,.28,1.39,2.14,scarlet);
    maple(sign*7.46,.22,3.68,1.68,pink);
    maple(sign*4.04,.52,-6.83,1.87,scarlet);
    maple(sign*1.6,.44,-7.14,1.47,pink);
  }
  for(let i=0;i<491;i++){
    const a=rand()*TAU,r=shore(a)+.31+rand()*(edge(a)-shore(a)-.44);
    const [x,,z]=radial(a,r,0);
    if(Math.abs(x)<5.72&&z<-1.03&&z>-6.6||Math.abs(x)<1.3&&z<1)continue;
    if(trees.some(q=>(q[0]-x)**2+(q[1]-z)**2<.33))continue;
    trees.push([x,z]);
    const h=between(1.18,3.22)*(z>5?.47:z<-6.48?.61:1);
    const y=terrace(a,r)-.074;
    if(rand()<.102)maple(x,y,z,h*.77,rand()<.55?pink:scarlet);
    else cedar(x,y,z,h);
  }
  // Reed clusters, flowering grasses and hanging vines root the cliff to its rim.
  for(let i=0;i<910;i++){
    const a=rand()*TAU,d=rand(),outside=i%3===0;
    const r=outside?edge(a)-.23:shore(a)+d*1.39-.47;
    const [x,,z]=radial(a,r,0);
    if(z<-.92&&Math.abs(x)<5.6)continue;
    const y=outside?terrace(a,r):d<.43?.012:.33;
    const grass=pick([0xc4be58,0x739a3b,0x8fb450,0x4f9260]);
    for(let j=0;j<13;j++){
      const b=rand()*TAU,h=between(.13,.5),dx=x+rand()*.17,dz=z+rand()*.19;
      tri([dx-.018,y-.07,dz],[dx+.024,y-.07,dz+.019],[dx+.39*h*cos(b),y+h,dz+.39*h*sin(b)],grass,between(.81,1.27),6);
    }
    if(outside&&rand()<.56){
      const len=between(.45,1.88),[u,,w]=radial(a,edge(a)+.17,0);
      for(let j=0;j<24;j++){
        const p=j/24,b=V(u+.052*sin(j*.59),y-p*len,w+.031*cos(j*.54));
        spray(b,b.clone().add(V(.094*sin(j*2.4),-.14,.097*cos(j*2.4))),.105,j,0x9dab47,1-p*.53,1);
      }
    }
  }
  for(let i=0;i<235;i++){
    const a=rand()*TAU,[x,,z]=radial(a,shore(a)-rand()*.98,0);
    if(z<-.78&&Math.abs(x)<5.7||Math.abs(x)<1.22)continue;
    const r=between(.083,.201),y=.016+rand()*.026;
    for(let j=1;j<15;j++){
      const u=a+j*TAU/15,v=u+TAU/15;
      tri([x,y,z],[x+r*cos(u),y+.012,z+r*sin(u)],[x+r*cos(v),y+.01,z+r*sin(v)],0x4b9b71,1,7);
    }
    if(rand()>.31)continue;
    for(let j=0;j<15;j++){
      const u=2.4*j,dx=r*cos(u),dz=r*sin(u),h=.052+.005*j;
      const L=[x+.43*dx-.19*dz,y+h*.39,z+.43*dz+.19*dx],R=[x+.43*dx+.19*dz,y+h*.39,z+.43*dz-.19*dx];
      tri([x,y,z],L,R,0xed6383,.93,7);tri(L,[x+dx*.7,y+h,z+dz*.7],R,0xffcccb,1.12,7);
    }
    if(i%3===0)glow(x,y+.1,z,.48,16.8,0xff8192);
  }
  // Continuous folded ridgeline behind the turrets. Talus blends into the forest.
  for(const sign of [-1,1]){
    let older;
    for(let j=-19;j<=19;j++){
      const u=j/19;
      const row=[];
      for(let i=0;i<=67;i++){
        const t=i/67,spine=3.24-.88*t+.59*cos(13*t)+.38*cos(25*t)+.11*sin(101*t);
        const h=Math.pow(1-Math.abs(u),1.27)*spine*(.61+.39*sin(Math.PI*t));
        const grain=.081*sin(92*t+6*u)+.085*cos(161*t-11*u)+between(-.054,.054);
        row.push([sign*(5.92+2.67*t+1.13*u+.16*sin(7*t)),.27+h+grain,-5.92+5.12*t-.69*u]);
      }
      if(older)for(let j=1;j<row.length;j++){
        tri(row[j],row[j-1],older[j],0x707480,1,4);
        tri(older[j],row[j-1],older[j-1],0x747682,.97,4);
      }
      older=row;
    }
  }
  // Trailing wisteria and flowers break up the cliff silhouette.
  for(let i=0;i<43;i++){
    const a=i*2.39996;
    const [x,,z]=radial(a,edge(a)+.24,.08);
    const length=between(.42,1.55),tint=pick([0x9c7ad8,0xdb94c7,0x9778ce,0xff9e9c]);
    for(let j=0;j<11;j++){
      const phase=rand()*TAU,w=between(.07,.18),len=between(.22,1)*length;
      const X=x+.24*cos(phase),Z=z+.24*sin(phase);
      for(let k=0;k<7;k++){
        const f=k/7,p=V(X+.04*sin(k+phase),.24-len*f,Z+.046*cos(k+phase));
        const end=p.clone().add(V(.037*sin(j*3),-len*.25,.029*cos(k*2)));
        spray(p,end,w*(1-f*.71),j*1.27,f<.32?0x80a64d:tint,1-f*.12,1);
      }
    }
    if(i%4===0)glow(x,-length*.56,z,.69,17.5,0xc8a6ff);
  }
  const branches=new T.BufferGeometry();
  for(const [key,data,count] of [['position',branchPos,3],['tint',branchCol,3],['normal',branchNormals,3],['uv',texcoords,2]])branches.setAttribute(key,new T.Float32BufferAttribute(data,count));
  branches.setIndex(branchIdx);
  // Separate the land from the water so the lake can reflect the actual geometry.
  const land=buffer();
  const waterRing=angles.map(a=>radial(a,shore(a)+.11,0));
  waterRing.forEach((p,i)=>face([0,0,1],p,waterRing[(i+1)%slices],0xffffff));
  const water=buffer();
  for(const g of shapes.values())g.dispose();
  return {land,water,manor,branches,twigs,points,hands};
}

// Signed varints keep the indexed mesh local and file:// compatible.
function decodeManor(T){
  const [colors,,nv,ni,vertices,faces]=scarletData;
  function stream(data){
    const chars=atob(data);let offset=0;
    return ()=>{
      let v=0,shift=0,byte;
      do{
        byte=chars.charCodeAt(offset++);
        v|=(byte&127)<<shift;shift+=7;
      }while(byte&128);
      return (v>>>1)^-(v&1);
    };
  }
  const palette=colors.map(([c,id])=>[...c.match(/../g).map(n=>parseInt(n,16)/255),id]);
  const coords=new Float32Array(nv*3), tint=new Float32Array(nv*3),lamp=new Float32Array(nv);
  const index=new Uint32Array(ni),step=stream(vertices),face=stream(faces);
  let x=0,y=0,z=0,m=0,j=0;
  for(let v=0;v<nv;v++){
    x+=step();y+=step();z+=step();m+=step();
    coords[v*3]=x*.000236;coords[v*3+1]=z*.000236;coords[v*3+2]=-3.05-y*.000236;
    const c=palette[m];
    for(let k=0;k<3;k++)tint[v*3+k]=c[k];
    lamp[v]=c[3];
  }
  for(let i=0;i<ni;i++)index[i]=(j+=face());
  const g=new T.BufferGeometry();
  const afloat=new Float32Array(nv);
  // Only the skiff is west of the timber pier inside these bounds.
  for(let i=0;i<nv;i++)if(coords[3*i]<-.428&&coords[3*i+2]>1.)
    afloat[i]=Math.min(1,(-coords[3*i]-.428)*6);
  g.setAttribute('afloat',new T.BufferAttribute(afloat,1));
  g.setIndex(new T.BufferAttribute(index,1));
  for(const [name,array,count] of [['position',coords,3],['tint',tint,3],['lamp',lamp,1]])
    g.setAttribute(name,new T.BufferAttribute(array,count));
  g.computeVertexNormals();
  return g;
}
