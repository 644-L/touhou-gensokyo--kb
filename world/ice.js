'use strict';
// The drifting floe and the ice flower live in lake coordinates, including the mirror pass.
function iceOnLake(T,scene,camera,env){
  const root=new T.Group(),floe=new T.Group(),garden=new T.Group(),trail=new T.Group();
  scene.add(root);root.add(floe,garden,trail);
  const tau=Math.PI*2,clamp=x=>Math.max(0,Math.min(1,x));
  const v=(...p)=>new T.Vector3(...p);
  let seed=912;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  function mesh(group,geometry,material){
    const o=new T.Mesh(geometry,material);group.add(o);return o;
  }
  const frost=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:env,
    vertexShader:`
      varying vec3 p,n;
      varying float height;
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;
        n=normalize(mat3(modelMatrix)*normal);
        height=position.y;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 p,n;
      varying float height;
      uniform float time;
      void main(){
        vec3 N=normalize(n);
        vec3 V=normalize(cameraPosition-p);
        float glint=pow(abs(dot(reflect(-V,N),normalize(vec3(-.4,.77,.51)))),22.);
        float rim=pow(1.-abs(dot(V,N)),2.7);
        float band=fract(p.y*1.85+p.x*.71+p.z*.53+N.x*.36);
        float beam=pow(.5+.5*sin(time*1.8+N.x*4.+p.y*2.7-p.z),8.);
        vec3 c=mix(vec3(.025,.22,.72),vec3(.08,.85,.97),.56+.41*N.x);
        c+=vec3(.53,.23,.32)*smoothstep(.63,.99,band)*.22;
        c+=vec3(.59,.44,.78)*beam*(.36+.59*rim);
        c=mix(c,vec3(.42,.24,.95),.21*smoothstep(.1,.8,N.z));
        c=mix(c,vec3(.84,1.,1.),smoothstep(.71,1.,height));
        c+=vec3(.46,.8,.86)*(rim+.82*glint);
        gl_FragColor=vec4(c,1.);
      }`
  });
  function crystal(sides,flat){
    const verts=[],rows=[];
    for(const [y,r] of (flat?[[-.6,.81],[.34,1],[.97,.81]]:[[0,.51],[.17,1],[.68,.87],[1,.01]])){
      rows.push(Array.from({length:sides},(_,i)=>{
        const a=tau*i/sides;
        const k=flat?.84+.27*rand():1;
        return [r*k*Math.cos(a),y,r*k*Math.sin(a)];
      }));
    }
    rows.forEach((row,k)=>{
      const top=rows[k+1];
      for(let i=0;i<sides;i++){
        const j=(i+1)%sides;
        if(top)verts.push(...row[i],...top[i],...row[j],...row[j],...top[i],...top[j]);
        else verts.push(...row[i],0,1,...row[j]);
      }
    });
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.computeVertexNormals();
    return g;
  }
  const prism=crystal(6,false),plate=crystal(9,true);
  const base=mesh(floe,plate,frost);base.scale.set(.62,.19,.51);
  for(let i=0;i<7;i++){
    const a=i*2.4,r=i?.23:0,h=i?.29+.28*rand():.88;
    const c=mesh(floe,prism,frost);c.position.set(Math.sin(a)*r,.14,Math.cos(a)*r);
    c.rotation.set(0,a,i?.38+rand()*.56:.09,'YXZ');c.scale.set(.129,h,.129);
  }
  const rimMat=new T.MeshBasicMaterial({color:0xdeffff,transparent:true,side:T.DoubleSide,depthWrite:false});
  const rings=[.83,1.02].map(r=>{
    const line=mesh(floe,new T.RingGeometry(r-.019,r,88),rimMat);
    line.rotation.x=-Math.PI/2;line.position.y=.023;return line;
  });
  // Travelling glints and fallen copper leaves flow the opposite way around the eddy.
  const chips=new T.OctahedronGeometry(1),petals=[];
  for(let i=0;i<15;i++){
    const leaf=mesh(trail,chips,new T.MeshBasicMaterial({color:i%2?0xffb349:0xf37248}));
    leaf.scale.set(.054,.018,.117);petals.push(leaf);
  }
  const splinters=[];
  for(let i=0;i<78;i++){
    const c=mesh(garden,prism,frost),a=tau*(i%6)/6+rand()*.27;
    const radius=i<12?.42+.24*rand():1.42+rand()*.57;
    c.position.set(Math.sin(a)*radius,.012,Math.cos(a)*radius);
    c.rotation.set(.24+rand()*.59,a,rand()*.34-.17,'YXZ');
    const h=i<12?1.05+rand()*1.23:.18+rand()*.63;
    splinters.push({c,h,delay:.09+radius*.184+rand()*.18});
  }
  // Draw six dendrites into one local texture. Reveal along their radius in world space.
  const sheet=document.createElement('canvas');sheet.width=sheet.height=1024;
  const ctx=sheet.getContext('2d');ctx.translate(512,512);
  function stroke(x,y,X,Y,size,color){
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);
    ctx.lineWidth=size;ctx.strokeStyle=color;ctx.stroke();
  }
  function fern(x,y,angle,len,depth){
    const dx=Math.cos(angle)*len,dy=Math.sin(angle)*len,X=x+dx,Y=y+dy;
    stroke(x,y,X,Y,depth*4+3,'#00b4f4');
    stroke(x,y,X,Y,depth*2+.85,'#efffff');
    if(depth===0)return;
    for(const t of [.28,.49,.72,.86])for(const side of [-1,1]){
      fern(x+dx*t,y+dy*t,angle+side*Math.PI/3,len*(1-t)*.54,depth-1);
    }
  }
  for(let j=0;j<6;j++){
    ctx.rotate(tau/6);fern(0,0,0,482,2);
    stroke(166,0,280,161,3,'#e6fcff');stroke(280,161,83,144,3,'#e6fcff');
    stroke(353,0,401,65,6,'#87f6ff');stroke(353,0,401,-65,6,'#87f6ff');
  }
  const growth={value:0};
  const flake=mesh(garden,new T.PlaneGeometry(4.98,4.98),new T.ShaderMaterial({
    uniforms:{pattern:{value:new T.CanvasTexture(sheet)},growth},transparent:true,side:T.DoubleSide,depthWrite:false,
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 st;
      uniform float growth;
      uniform sampler2D pattern;
      void main(){
        float d=length(st-.5)*2.;
        float k=smoothstep(0.,.08,growth*1.13-d);
        vec4 frost=texture2D(pattern,st);
        float rim=exp(-abs(d-.968)*140.)+.51*exp(-abs(d-.93)*90.);
        vec3 c=mix(vec3(.025,.43,.8),frost.rgb,frost.a);
        c+=rim*.74+exp(-abs(d-growth)*36.)*.44;
        gl_FragColor=vec4(c,k*min(1.,frost.a+rim+.44*(1.-smoothstep(.7,1.,d))));
      }`
  }));
  flake.rotation.x=-Math.PI/2;flake.position.y=.042;
  const dots=new T.BufferGeometry(),coords=[];
  for(let i=0;i<520;i++)coords.push(rand(),rand(),rand());
  dots.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  const dust=new T.Points(dots,new T.ShaderMaterial({
    uniforms:{time:env.time,focal:env.focal,growth},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float time,focal,growth;
      varying float strength;
      void main(){
        float t=fract(position.x+time*.24);
        float a=position.z*6.283+time*.54+t;
        float r=(.34+position.y*2.)*(.5+.5*growth);
        vec3 p=vec3(r*sin(a),t*t*(2.2+growth),r*cos(a));
        vec4 view=modelViewMatrix*vec4(p,1.);
        strength=(1.-t)*smoothstep(0.,.1,t)*growth;
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp((.03+.13*pow(position.y,7.))*focal/max(.01,-view.z),1.,36.);
      }`,
    fragmentShader:`
      varying float strength;
      void main(){
        vec2 q=abs(gl_PointCoord-.5);
        float a=exp(-length(q)*8.)+exp(-min(q.x,q.y)*32.)*(1.-smoothstep(0.,.5,length(q)));
        gl_FragColor=vec4(vec3(.67,.96,1.)*strength*a,1.);
      }`
  }));
  dust.frustumCulled=false;garden.add(dust);
  const screen=v();
  let radius=0;
  function locate(time){
    const a=time*.32;
    return [2.06+.95*Math.sin(a),3.39+.49*Math.cos(a)];
  }
  function update(available,active){
    root.visible=available||!!active;
    if(!root.visible)return;
    const t=env.time.value;
    const [x,z]=active?active.center:locate(t);
    floe.position.set(x,.027+.012*Math.sin(t*2.2),z);
    floe.rotation.y=t*.22;
    rimMat.opacity=.74+.2*Math.sin(t*3);
    rings.forEach((o,i)=>o.scale.setScalar(.93+.064*Math.sin(t*2.8+i)));
    for(let i=0;i<petals.length;i++){
      const a=i*2.4-t*.47;
      petals[i].position.set(2.06+1.48*Math.sin(a),.029,3.39+.97*Math.cos(a));
      petals[i].rotation.y=a;
    }
    garden.visible=!!active;
    if(active){
      garden.position.set(x,0,z);
      const g=growth.value=active.growth;
      for(const {c,h,delay} of splinters){
        const p=clamp((g-delay)*3.23);
        c.scale.set(.12*h*p+.0001,h*(1-(1-p)**3)+.0001,.128*h*p+.0001);
      }
    }
    screen.set(x,.39,z).project(camera);
    radius=Math.max(19,innerHeight*.39*camera.projectionMatrix.elements[5]/camera.position.distanceTo(floe.position));
  }
  function hit(x,y,play){
    if(!root.visible||Math.abs(screen.z)>1)return false;
    const px=(screen.x+1)*.5*innerWidth,py=(1-screen.y)*.5*innerHeight;
    const markerY=py-radius*.61-24;
    return (Math.hypot(x-px,y-py)<radius||Math.hypot(x-px,y-markerY)<20)&&play.visibleAt(floe.position);
  }
  function marker(el,available,play){
    if(!available||Math.abs(screen.z)>1||Math.abs(screen.x)>1||Math.abs(screen.y)>1||!play.visibleAt(floe.position)){
      el.hidden=true;return;
    }
    el.hidden=false;
    el.style.left=((screen.x+1)*.5*innerWidth)+'px';
    el.style.top=((1-screen.y)*.5*innerHeight-radius*.61)+'px';
  }
  return {update,hit,marker,center:()=>[floe.position.x,floe.position.z]};
}
