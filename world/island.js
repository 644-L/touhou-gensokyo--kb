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
  const box=(x,y,z,w,h,d,c,ry,k,rz,rx)=>solid('box',()=>new T.BoxGeometry(),x,y,z,w,h,d,c,ry,k,rz,rx);
  function drum(x,y,z,r,h,top,c,sides=12,ry=0,k=0) {
    const ratio=top/r;
    solid('d'+sides+'/'+ratio,()=>new T.CylinderGeometry(ratio,1,1,sides,1,false),x,y,z,r,h,r,c,ry,k);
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

  // A ring of shore around a bay, backed by a raised cliff on the north bank.
  const slices=104;
  function edge(a) {return 10+.34*sin(5*a)+.26*cos(9*a)+.15*sin(16*a);}
  function shore(a) {return 7.2+.41*sin(5*a)+.28*sin(8*a)-4.37*Math.pow(Math.max(0,-cos(a)),3);}
  const radial=(a,r,y)=>[sin(a)*r,y,cos(a)*r*.88+1];
  const terrace=(a,r)=>.31+Math.max(0,Math.min(1,(-cos(a)*r-1.95)/2))*(1+.14*sin(5*a));
  const rings=Array.from({length:slices},(_,i)=>{
    const a=TAU*i/slices,r=shore(a),s=edge(a),h=terrace(a,s);
    return [radial(a,r-.2,-.25),radial(a,r,.12),radial(a,r+.32,terrace(a,r)+.07*rand()),
      radial(a,(r+s)/2,terrace(a,(r+s)/2)+rand()*.28),radial(a,s-.3,h+.18*rand()),
      radial(a,s,h-.07),radial(a,s-.25,-.5-rand()*.65),radial(a,s*.78,-1.35-rand()*.76),
      radial(a,s*.43,-2.6-rand()*.83),[0,-3.6,1]];
  });
  const strata=[0x6c9391,0xbbb997,0x669560,0x4b805e,0x609963,0x526377,0x374761,0x273553,0x192343];
  rings.forEach((ring,i)=>{
    const adj=rings[(i+1)%slices];
    for(let j=0;j<ring.length-1;j++){
      face(ring[j],ring[j+1],adj[j],strata[j],.82+.26*rand());
      face(adj[j],ring[j+1],adj[j+1],strata[j],.82+.26*rand());
    }
    const a=TAU*i/slices, [x,,z]=radial(a,edge(a)-.45,0);
    const h=.69+rand()*1.82;
    drum(x,-.38* h-.12,z,.15+rand()*.29,h,.45+rand()*.28,pick([0x364666,0x475a73,0x516282]),6,a);
    if(i%5===0) gem(x*.91,-1.4-rand()*.78,z*.91,.17,.39+rand()*.61,.18,0x77efff,a,-2);
    const [u,,w]=radial(a,shore(a),0);
    if(Math.abs(u)>1||w>1) gem(u,.084,w,.23+rand()*.23,.12+rand()*.28,.16+rand()*.25,0x779095,a);
  });
  // Snowy ridges framing the skyline, with irregular ridgelines and snow caps.
  function peak(x,y,z,r,h) {
    const tip=[x+.32*r,y+h,z], steps=9;
    const foot=[], snow=[];
    for(let i=0;i<steps;i++){
      const a=i*TAU/steps;
      const p=[x+sin(a)*r*(.8+.4*rand()),y,z+cos(a)*r*.82];
      foot.push(p);const f=.22+.24*rand();
      snow.push(p.map((v,j)=>tip[j]+f*(v-tip[j])));
    }
    for(let i=0;i<steps;i++){
      const j=(i+1)%steps;
      face(foot[i],foot[j],snow[i],0x597c93);
      face(snow[i],foot[j],snow[j],0x7594a9);
      face(snow[i],snow[j],tip,0xe0f7ff);
    }
  }
  peak(-6.6,.44,-3.55,2.2,3.65); peak(-5.86,.47,-4.83,1.7,4.48);
  peak(-8,.25,-2.2,1.55,2.4);peak(5.85,.5,-4.67,1.76,3.36);
  peak(7.33,.35,-3,1.68,2.56);

  const red=0xa22546, ruby=0xd54057, slate=0x363256, wall=0xffd9ba, trim=0xffefcb;
  const brass=0xe9ad61, wood=0x96543c;
  function spire(x,y,z,r,h) {
    drum(x,y+.08,z,r*1.08,.16,r,slate);
    drum(x,y+.18*h,z,r,.36*h,r*.56,red);
    drum(x,y+.36*h,z,r*.585,.052,r*.57,brass);
    drum(x,y+.675*h,z,r*.575,.65*h,.018,ruby);
    drum(x,y+h+.12,z,.021,.45,.009,brass,6);
    gem(x,y+h,z,.082,.11,.082,brass,0,-1);
  }
  function windowAt(x,y,z,w,h,a=0,lit=17+rand()*2.8) {
    const X=sin(a),Z=cos(a);
    box(x,y,z,w+.081,h+.07,.054,slate,a);
    box(x+X*.032,y,z+Z*.032,w,h,.019,0xffbb5c,a,lit);
    box(x+X*.048,y+h*.15,z+Z*.048,w,.023,.014,wood,a);
    box(x+X*.048,y,z+Z*.048,.022,h,.015,wood,a);
    box(x,y-h*.5-.04,z,w+.14,.06,.12,trim,a);
    glow(x+X*.09,y,z+Z*.09,w*5.34,lit);
  }
  function turret(x,z,r,h,s) {
    const y=1.44;
    drum(x,y+h*.5,z,r,h,r,wall,12,Math.PI/12);
    for(const t of [.08,.52,.95,1])drum(x,y+h*t,z,r*1.06,.102,r*1.06,t===.95?slate:trim);
    for(let i=0;i<12;i+=2){
      const a=i*TAU/12;
      for(const t of [.29,.745])windowAt(x+sin(a)*r*.976,y+h*t,z+cos(a)*r*.976,.19*r+.067,h*.245,a);
    }
    spire(x,y+h+.04,z,r*1.21,s);
  }
  function gable(x,y,z,w,h,d) {
    const slope=Math.atan2(h,w*.5);
    for(const dir of [-1,1]){
      box(x+dir*w/4,y+h/2,z,Math.hypot(w*.5,h)+.08,.11,d,red,0,0,-dir*slope);
      for(const sign of [-1,1])
        box(x+dir*w/4,y+h/2,z+sign*d*.5,Math.hypot(w*.5,h)+.11,.13,.081,brass,0,0,-dir*slope);
    }
    for(const sign of [-1,1]){
      const f=z+sign*(d*.5-.057);
      face([x-sign*w*.5,y,f],[x+sign*w*.5,y,f],[x,y+h,f],wall);
    }
  }
  // A tall clock, side galleries, front porch and layered pointed roofs.
  box(0,.62,-3.77,9.46,1.65,3.95,0x7a7280);
  box(0,1.43,-3.77,9.54,.14,4.12,trim);
  for(const sign of [-1,1]){
    const x=sign*2.49;
    box(x,2.64,-3.85,3.66,2.38,2.54,wall);
    for(const y of [1.65,2.72,3.81])box(x,y,-3.85,3.8,.13,2.71,trim);
    for(let i=-2;i<=2;i++){
      const p=x+.632*i;
      for(const y of [2.19,3.24]){
        windowAt(p,y,-2.57,.29,.64);
        windowAt(p,y,-5.13,.29,.64,Math.PI);
      }
      box(p+.312,2.64,-2.49,.083,2.32,.14,trim);
    }
    for(const s of [-1,1]){
      box(x,4.35,-3.85+s*.735,3.96,.14,1.86,red,0,0,0,s*.65);
      box(x,3.81,-3.85+s*1.474,4,.115,.13,slate);
      for(let i=-1;i<=1;i++){
        const u=x+i*.92;
        box(u,4.32,-3.85+s, .46,.55,.58,wall);
        gable(u,4.55,-3.85+s,.64,.41,.7);
        windowAt(u,4.338,-3.85+s*1.3,.21,.32,s===1?0:Math.PI);
      }
    }
    box(x,4.933,-3.85,4,.123,.124,brass);
    turret(4.18*sign,-2.72,.704,3.07,2.09);
    turret(sign*3.47,-5,.604,3.86,2.33);
    turret(sign*1.24,-2.37,.416,3.14,1.62);
    // Carved parapet above the waterline, gold finials and ruby pennants.
    for(let j=0;j<19;j++){
      const u=(1.04+j*.192)*sign;
      box(u,1.691,-1.77,.042,.398,.043,slate);
      if(!(j%3)){
        box(u,1.698,-1.77,.092,.51,.092,trim);
        gem(u,1.98,-1.77,.071,.115,.071,brass);
      }
    }
    box(2.77*sign,1.86,-1.77,3.48,.055,.063,brass);
    for(let j=0;j<6;j++){
      const u=(1.1+j*.64)*sign;
      box(u,.64,-1.76,.153,1.45,.17,0x958595);
      box(u,.367,-1.721,.234,.76,.199,0x665975);
    }
    for(const j of [-1,1]){
      const u=x+.632*j;
      box(u,2.417,-2.392,.447,1.24,.036,0xb2163b);
      for(const side of [-1,1])box(u+.19*side,2.417,-2.367,.027,1.22,.023,brass);
      face([u-.222,1.8,-2.392],[u,1.564,-2.392],[u+.222,1.8,-2.392],0xb2163b);
      gem(u,2.408,-2.346,.083,.185,.041,brass,0,-1);
      gem(u,2.408,-2.346,.172,.05,.042,brass,0,-1);
    }
    box(x,1.11,-1.777,3.16,.48,.11,slate);
    for(let j=-2;j<=2;j++)windowAt(x+j*.59,1.11,-1.707,.21,.27);
  }
  box(0,3.73,-3.26,1.87,4.6,1.91,wall);
  for(const y of [1.61,3.05,4.6,5.94,6.18])box(0,y,-3.26,2.13,.146,2.17,y===5.94?slate:trim);
  for(const sign of [-1,1])for(const s of [-1,1]){
    box(sign*.9,3.81,-3.26+s*.94,.159,4.52,.16,trim);
    spire(sign*.897,6.16,-3.26+s*.94,.211,.78);
    for(const y of [3.68,5.25])windowAt(sign*.942,y,-3.26+s*.32,.31,.82,sign*Math.PI/2);
  }
  spire(0,6.23,-3.26,1.13,2.28);
  for(const s of [-1,1]){
    box(s*.073,1.943,-2.036,.037,.202,.05,brass);
    box(s*.387,3.103,-1.473,.388,.05,.05,brass,0,0,-s*.52);
  }
  gem(0,3.115,-1.469,.153,.193,.074,red);
  gem(0,3.115,-1.415,.068,.094,.035,brass,0,-1);
  for(let i=-1;i<=1;i++)windowAt(i*.47,3.76,-2.3,.29,1.04,0,16.98+rand());
  box(0,2.16,-2.26,1.11,1.38,.19,slate);
  box(0,2.13,-2.145,.924,1.26,.065,wood);
  for(const s of [-1,1])windowAt(s*.2,2.28,-2.09,.22,.61,0,16.7);
  gable(0,2.93,-2.04,1.81,.54,1.08);
  for(const s of [-1,1])drum(s*.68,2.22,-1.61,.078,1.49,.078,trim);
  for(const s of [-1,1]){
    const z=-3.26+s*.99;
    const dial=(r,d,c,k=0)=>solid('clock',()=>new T.CylinderGeometry(1,1,1,48),0,5.28,z+s*d,r,.04,r,c,0,k,0,Math.PI/2);
    dial(.641,0,slate);dial(.555,.034,brass);dial(.497,.078,0xffdf91,-4);
    for(let i=0;i<12;i++){
      const a=i*TAU/12;
      box(.432*sin(a),5.28+.432*cos(a),z+s*.11,.034,i%3?.076:.136,.032,slate,0,0,-a);
    }
    for(let i=0;i<60;i++){
      const a=i*TAU/60;
      box(.468*sin(a),5.28+.468*cos(a),z+s*.11,.012,.034,.025,wood,0,0,-a);
    }
    hands.push([5.28,z+s*.148,s]);
    glow(0,5.28,z+s*.2,1.53,16);
  }
  const post=(x,y,z)=>{
    drum(x,y+.43,z,.044,.86,.032,slate,6);
    box(x,y+.87,z,.154,.25,.154,0xffed9f,0,16.82);
    drum(x,y+1.06,z,.175,.145,.02,slate,4,.78);
    drum(x,y+.718,z,.089,.051,.112,brass,6);
    for(const side of [-1,1])box(x+.076*side,y+.87,z,.019,.273,.034,slate);
    glow(x,y+.89,z,1.6,16.82);
  };
  for(let i=0;i<12;i++){
    const y=1.46-i*.097,z=-1.63+i*.15;
    box(0,y-.12,z,1.47,.232,.184,0xf2cca6);
    for(const s of [-1,1])box(s*.766,y-.026,z,.127,.39,.165,0xb9918c);
  }
  for(const s of [-1,1])for(const i of [0,5,10])post(.78*s,1.64-i*.097,-1.63+i*.15);
  for(let i=0;i<24;i++){
    const z=.118+i*.135;
    box(0,.281,z,1.19,.083,.127,pick([0xbc8158,0xcb9568,0xa77056]));
    if(!(i%5)) for(const s of [-1,1]){
      drum(.54*s,.196,z,.066,.682,.066,wood,7);
      if(i===20||!i)post(.54*s,.526,z);
    }
  }
  // Skiff tied off at the pier.
  for(let i=-5;i<=5;i++){
    const w=.73-.016*i*i;
    box(-1.22,.139+.004*i*i,2.09+i*.159,w,.163,.175,wood);
    for(const s of [-1,1])box(-1.22+s*w/2,.253+.004*i*i,2.09+i*.159,.074,.185,.18,0x654046);
  }
  box(-1.22,.31,2.08,.71,.045,.21,brass);
  post(-1.22,.26,1.48);
  function tree(x,y,z,h,pink) {
    const a=TAU*rand();
    drum(x,y+h*.29,z,h*.065,h*.65,.025,0x513845,5);
    if(pink){
      for(let j=0;j<8;j++){
        const r=j===0?0:h*(.16+rand()*.174);
        const b=a+j*2.399;
        gem(x+r*sin(b),y+h*(.95-r/h+rand()*.16),z+r*cos(b),h*.256,h*.21,h*.24,
          pick([0xf794b4,0xffbdd1,0xeb678c,0xffccbd]),b);
      }
    } else {
      const pine=pick([0x166052,0x217c67,0x338066,0x2c655c,0x24836d,0x4c9668]);
      for(let i=0;i<3;i++)drum(x,y+h*(.428+i*.191),z,h*(.244-.045*i),h*.47,.006,pine,6,a+i);
    }
  }
  for(let i=0;i<365;i++) {
    const a=rand()*TAU,r=shore(a)+.39+rand()*(edge(a)-shore(a)-.75);
    const [x,,z]=radial(a,r,0);
    if(Math.abs(x)<5.01&&z<-1.39||Math.abs(x)<1.3&&z<1)continue;
    const h=(.61+1.36*rand())*(z>5?.57:1);
    tree(x,terrace(a,r)-.045,z,h,rand()<.093);
  }
  for(const s of [-1,1]){
    tree(s*5.36,.63,-1.77,1.86,true);
    tree(s*6.71,.38,1.58,1.46,true);
  }
  for(let i=0;i<165;i++){
    const a=rand()*TAU,r=shore(a)-rand()*.73;
    const [x,,z]=radial(a,r,0);
    if(z<.21||Math.abs(x)<1.91)continue;
    drum(x,.025,z,.057+rand()*.153,.027,.11,0x619f72,8);
    if(rand()<.27)gem(x,.113,z,.081,.1,.076,0xffabbf,0,-3);
  }
  // Separate the land from the water so the lake can reflect the actual geometry.
  const land=buffer();
  const waterRing=rings.map((r,i)=>radial(i*TAU/slices,shore(i*TAU/slices)+.11,0));
  waterRing.forEach((p,i)=>face([0,0,1],p,waterRing[(i+1)%slices],0xffffff));
  const water=buffer();
  for(const g of shapes.values())g.dispose();
  return {land,water,points,hands};
}
