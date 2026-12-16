function makeLake(canvas,T){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  if(!renderer.capabilities.isWebGL2 && !renderer.extensions.has('WEBGL_depth_texture')){
    renderer.dispose();
    throw new Error('Depth textures unavailable');
  }
  const V=(...args)=>new T.Vector3(...args);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.15,132), reflected=camera.clone();
  const state={hour:19.6,weather:'clear',time:0,low:false,angle:.31,pitch:.427,distance:40,target:V(0,.61,0)};
  const uniform=value=>({value});
  const env={lightDir:uniform(V()),moon:uniform(new T.Vector2()),resolution:uniform(new T.Vector2()),
    taps:uniform(Array.from({length:14},()=>new T.Vector4(0,0,0,0))),shadeVP:uniform(new T.Matrix4()),
    shade:uniform(null),reflection:uniform(null)};
  for(const key of ['time','rippleTime','day','dusk','hour','mirror','aspect','storm','mist','red','snow','focal'])env[key]=uniform(0);
  env.still=uniform(0);
  env.heave=uniform(0);env.magic=uniform(0);env.chime=uniform(0);env.bloom=uniform(0);
  const model=buildIsland(T),material=lakeMaterials(T,env);
  const mesh=(geometry,mat)=>{
    const obj=new T.Mesh(geometry,mat);
    scene.add(obj);return obj;
  };
  const sky=mesh(new T.PlaneGeometry(2,2),material.sky);
  sky.frustumCulled=false;sky.renderOrder=-10;
  const solid=mesh(model.land,material.land);
  const manor=mesh(model.manor,material.manor);
  env.twigs=uniform(model.twigs);
  const branches=mesh(model.branches,material.foliage);
  const silhouettes=new T.MeshBasicMaterial({map:model.twigs,alphaTest:.35,side:T.DoubleSide});
  const casting=new T.Group();casting.add(solid,manor,branches);scene.add(casting);
  const lake=mesh(model.water,material.lake);
  const hands=[];
  for(const [y,z,s] of model.hands){
    for(const minute of [true,false]){
      const len=minute?.428:.298;
      const hand=mesh(new T.BoxGeometry(minute?.03:.045,len,.028).translate(0,len*.45,0),new T.MeshBasicMaterial({color:0x250f21}));
      hand.position.set(0,y,z);
      const inlay=new T.Mesh(new T.BoxGeometry(.015,len*.88,.01),new T.MeshBasicMaterial({color:0xffcd70}));
      inlay.position.set(0,len*.47,.018*s);hand.add(inlay);
      const gem=new T.Mesh(new T.OctahedronGeometry(minute?.019:.032),new T.MeshBasicMaterial({color:0xffd782}));
      gem.position.set(0,len*.73,.022*s);gem.rotation.z=.785;hand.add(gem);
      hands.push({hand,s,minute});
    }
  }
  // One orthographic depth pass when the sun changes. Shadow and mirror are local textures.
  const sun=new T.OrthographicCamera(-12.6,12.6,12.6,-12.6,1,57);
  const depth=new T.WebGLRenderTarget(1536,1536);
  depth.depthTexture=new T.DepthTexture(1536,1536);
  env.shade.value=depth.depthTexture;
  const shadowMat=new T.MeshBasicMaterial({side:T.DoubleSide});
  const reflection=new T.WebGLRenderTarget(2,2);
  env.reflection.value=reflection.texture;
  let lastSun=-1;
  function cast(hour){
    const t=hour*Math.PI/12;
    env.lightDir.value.set(-.67+.26*Math.sin(t),.42+.66*Math.max(0,-Math.cos(t)),.48+.46*Math.sin(t)).normalize();
    sun.position.copy(env.lightDir.value).multiplyScalar(28);sun.lookAt(0,0,0);
    sun.updateMatrixWorld();
    env.shadeVP.value.multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse);
    const mat=solid.material;
    solid.material=manor.material=shadowMat;branches.material=silhouettes;
    renderer.setRenderTarget(depth);
    renderer.render(casting,sun);
    solid.material=mat;manor.material=material.manor;branches.material=material.foliage;lastSun=hour;
  }
  // Brass wire orrery under the floating island.
  const orbit=new T.Group();scene.add(orbit);
  const gold=new T.LineBasicMaterial({color:0xfed49a,transparent:true,opacity:.52,depthWrite:false});
  for(const [r,y] of [[10.92,-1.17],[11.05,-1.17],[8.63,-2.31]]){
    const ring=[];
    for(let i=0;i<240;i++){
      const a=i*Math.PI/120;
      ring.push(V(Math.cos(a)*r,y,Math.sin(a)*r*.88+1));
    }
    orbit.add(new T.LineLoop(new T.BufferGeometry().setFromPoints(ring),gold));
  }
  const ticks=[];
  for(let i=0;i<120;i++){
    const a=i*Math.PI/60;
    for(const r of [11.07,11.07+(i%5?.094:.307)])ticks.push(V(Math.cos(a)*r,-1.17,Math.sin(a)*r*.88+1));
    if(i%10===0){
      const x=Math.cos(a)*11.52,z=Math.sin(a)*10.14+1;
      ticks.push(V(x,-1.17,z),V(x,-1.85,z));
      const star=new T.Mesh(new T.OctahedronGeometry(.096),new T.MeshBasicMaterial({color:0xffda8d}));
      star.scale.y=2.35;star.position.set(x,-1.85,z);orbit.add(star);
      model.points.push([x,-1.85,z,.96,16,1,.68,.25]);
    }
  }
  orbit.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(ticks),gold));
  let seed=8758;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<152;i++){
    const a=i*2.4,r=3.3+random()*6;
    model.points.push([r*Math.sin(a),.58+random()*1.67,1+r*Math.cos(a)*.88,.24+random()*.49,-1,1,.95,.38]);
  }
  const g=new T.BufferGeometry();
  for(const [key,start,len] of [['position',0,3],['kind',3,2],['tint',5,3]]){
    g.setAttribute(key,new T.Float32BufferAttribute(model.points.flatMap(p=>p.slice(start,start+len)),len));
  }
  const lights=new T.Points(g,material.spark);
  scene.add(lights);
  // Ground mist drifts above water level. Interleaving depth-tested billboards
  // lets the banks and foreground trees hide the far side of the fog.
  const fogGeo=new T.BufferGeometry(),fogPos=[];
  for(let i=0;i<96;i++){
    const a=i*2.4,r=8.3*Math.sqrt(random());
    fogPos.push(r*Math.sin(a),random(),r*Math.cos(a)+.4);
  }
  fogGeo.setAttribute('position',new T.Float32BufferAttribute(fogPos,3));
  const fogMat=new T.ShaderMaterial({uniforms:env,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float time,red,mist,day,focal;
      varying vec4 tint;
      void main(){
        vec3 p=position;
        float k=position.y;
        float d=length(p.xz-vec2(0.,-3.));
        float v=red*(1.-smoothstep(red*15.,red*15.+3.,d));
        p.y=.22+k*(.51+mist*.83+v*2.67);
        p.x+=1.35*sin(k*49.+time*.17);
        vec4 mv=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((2.3+k*3.6)*focal/-mv.z,2.,490.);
        tint=vec4(mix(vec3(.64,.78,1.)+.14*day,vec3(1.,.045,.09),v),
          .07+.19*mist+.39*v);
      }`,
    fragmentShader:`
      varying vec4 tint;
      void main(){
        vec2 q=gl_PointCoord-.5;
        q.y*=2.85;
        gl_FragColor=vec4(tint.rgb,tint.a*pow(max(0.,1.-length(q)*2.),2.));
      }`});
  const fog=new T.Points(fogGeo,fogMat);scene.add(fog);fog.renderOrder=2;
  const rainGeo=new T.BufferGeometry(),rainPos=[];
  for(let i=0;i<3200;i++){
    const a=random()*6.283,r=10.25*Math.sqrt(random());
    rainPos.push(Math.sin(a)*r,random()*11,Math.cos(a)*r);
  }
  rainGeo.setAttribute('position',new T.Float32BufferAttribute(rainPos,3));
  const rain=new T.Points(rainGeo,new T.ShaderMaterial({uniforms:env,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float time,snow,focal,storm,still;
      varying float facet;
      varying float a;
      void main(){
        vec3 p=position;
        p.y=mod(p.y-time*mix(7.2,1.23,snow),11.);
        p.x+=.51*sin(p.y*.56+position.z);
        vec4 mv=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        facet=fract(sin(dot(position.xz,vec2(28.2,113.4)))*2314.);
        float diameter=mix(.42-.31*snow,.071+.148*pow(facet,13.),still);
        gl_PointSize=clamp(diameter*focal/-mv.z,2.,48.);
        a=storm*(1.-smoothstep(8.,11.,p.y))*(.43+snow*.48);
      }`,
    fragmentShader:`
      uniform float snow,still;
      varying float facet;
      varying float a;
      void main(){
        vec2 q=gl_PointCoord-.5;
        q.x=(q.x+.16*q.y*(1.-snow))*mix(8.,1.,snow);
        float streak=1.-smoothstep(.12,.5,length(q));
        vec2 z=(gl_PointCoord-.5)*vec2(3.35,2.);
        z.x*=1.-z.y*.47;
        float rim=1.-smoothstep(.07,.28,abs(length(z)-.72));
        float glint=1.-smoothstep(.04,.36,length(z-vec2(-.32,-.38)));
        float dotlight=1.-smoothstep(.22,.94,length(z));
        vec3 glass=vec3(.12,.49,.8)+vec3(.71,.52,.26)*(glint+rim*.79+dotlight*.48);
        gl_FragColor=vec4(mix(vec3(.86,.94,1.),glass,still),a*mix(streak,(rim*.49+glint+dotlight)*(.35+.85*facet),still));
      }`}));
  rain.frustumCulled=false;scene.add(rain);
  // A swallowtail flag and a flock of bats share the wind over the roofs.
  const flagShape=new T.PlaneGeometry(1,.326,18,2);
  const flag=mesh(flagShape,new T.MeshBasicMaterial({color:0xdf234c,side:T.DoubleSide}));
  flag.position.set(.5,8.08,-3.664);
  const pole=mesh(new T.CylinderGeometry(.013,.021,.92,8),new T.MeshBasicMaterial({color:0xe8ab63}));
  pole.position.set(0,7.88,-3.664);
  const vertices=flagShape.attributes.position, rest=vertices.array.slice();
  const wing=new T.Shape();
  wing.moveTo(0,0);wing.lineTo(.16,.115);wing.lineTo(.382,.015);
  wing.quadraticCurveTo(.234,.045,.215,-.061);
  wing.quadraticCurveTo(.15,.016,.108,-.092);wing.lineTo(0,-.058);
  const membrane=new T.ShapeGeometry(wing);
  const dark=new T.MeshBasicMaterial({color:0x281533,side:T.DoubleSide});
  const bats=new T.InstancedMesh(membrane,dark,24);
  bats.frustumCulled=false;
  const transform=new T.Object3D();
  scene.add(bats);
  function breeze(time,day,red){
    for(let i=0;i<vertices.count;i++){
      const x=rest[i*3]+.5,wave=x*8.-time*4.;
      vertices.setXYZ(i,x-.5-(i>=19&&i<38?.23*x*x*x:0),
        rest[i*3+1]+x*(.051*Math.sin(wave)-.052),x*.136*Math.sin(wave+.78));
    }
    vertices.needsUpdate=true;
    bats.visible=day<.46||red>.37;
    if(!bats.visible)return;
    for(let i=0;i<12;i++){
      const t=time*(.39+i*.006)+i*.249,r=5.28+1.12*Math.sin(i*32.41);
      const rise=1.38*Math.sin(t*1.66+2.)+.41*Math.cos(i*61.7);
      transform.position.set(Math.sin(t)*r,6.31+rise,Math.cos(t)*r-2.52);
      const scale=(.47+.23*Math.cos(i*14.21))*(1.-smooth(.27,.46,day)*(1.-red));
      transform.scale.setScalar(scale);
      for(let side=0;side<2;side++){
        transform.rotation.set(0,t+Math.PI*(.5+side),.69*Math.sin(time*14.+i),'YXZ');
        transform.updateMatrix();
        bats.setMatrixAt(i*2+side,transform.matrix);
      }
    }
    bats.instanceMatrix.needsUpdate=true;
  }
  const ice=iceOnLake(T,scene,camera,env);
  const play=clockwork(T,scene,camera,model,solid,lake,env,state,material);
  function resize(){
    const w=innerWidth,h=innerHeight;
    const ratio=Math.min(state.low?1:1.8,devicePixelRatio,Math.sqrt((state.low?830000:3400000)/(w*h)));
    renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);
    renderer.getDrawingBufferSize(env.resolution.value);
    camera.aspect=env.aspect.value=w/h;
    camera.fov=2*Math.atan((h<550&&w>h?.342:.296)/Math.min(1,camera.aspect/(camera.aspect<.75?1.09:camera.aspect<=1.2?1.55:1.34)))*180/Math.PI;
    camera.updateProjectionMatrix();
    const k=state.low?.35:.74;
    reflection.setSize(Math.ceil(env.resolution.value.x*k),Math.ceil(env.resolution.value.y*k));
    env.moon.value.set(camera.aspect<.85?.8:.765,camera.aspect<.85?.756:.797);
  }
  resize();
  const smooth=T.MathUtils.smoothstep;
  let watch;
  function draw(stop,canSeek,iceVisit){
    const {hour,time,angle,pitch,distance,target,weather}=state;
    env.moon.value.y=(camera.aspect<.85?.734:.732)+.097*Math.abs(Math.cos(hour*Math.PI/12));
    env.time.value=time;env.rippleTime.value=state.rippleTime;env.hour.value=hour;
    env.day.value=smooth(hour,4.75,8.4)*(1-smooth(hour,16.45,19.76));
    env.dusk.value=Math.exp(-Math.pow((hour-18.12)/1.08,2))+.78*Math.exp(-Math.pow((hour-6.15)/1.06,2));
    env.storm.value=Number(weather==='rain'||weather==='snow');
    env.mist.value=Number(weather==='mist');
    env.snow.value=Number(weather==='snow');
    env.red.value=state.red||0;
    if(stop){
      watch??=makeWatch(T,scene,camera,renderer,env);
      watch.update(stop);
    }else if(watch?.active){watch.hide();watch.active=false}
    if(stop)watch.active=true;
    play.tick();
    breeze(time,env.day.value,env.red.value);
    rain.visible=env.storm.value>0;
    hands.forEach(({hand,s,minute})=>hand.rotation.z=-s*hour*2*Math.PI/(minute?1:12));
    camera.position.set(Math.sin(angle)*Math.cos(pitch),Math.sin(pitch),Math.cos(angle)*Math.cos(pitch));
    camera.position.multiplyScalar(distance).add(target);camera.lookAt(target);
    camera.updateMatrixWorld();
    ice.update(canSeek,iceVisit);
    if(Math.abs(hour-lastSun)>.045)cast(hour);
    reflected.copy(camera);reflected.position.y*=-1;
    reflected.lookAt(target.x,-target.y,target.z);
    const focal=env.resolution.value.y*.5*camera.projectionMatrix.elements[5];
    env.focal.value=focal*reflection.height/env.resolution.value.y;
    env.mirror.value=1;lake.visible=orbit.visible=fog.visible=false;
    renderer.setRenderTarget(reflection);renderer.render(scene,reflected);
    env.mirror.value=0;lake.visible=orbit.visible=fog.visible=true;
    env.focal.value=focal;
    if(stop&&(stop.amount>0||stop.strength>0))watch.render();
    else{renderer.setRenderTarget(null);renderer.render(scene,camera);}
  }
  return {state,draw,resize,play,ice};
}
