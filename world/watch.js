// The pocket watch is built once, on first discovery. Its mechanism is independent
// of the island clocks. Both the main camera and its reflection see the same objects.
function makeWatch(T,scene,camera,renderer,env){
  const root=new T.Group(),dial=new T.Group(),horizon=new T.Group();
  root.add(dial,horizon);scene.add(root);
  const tau=2*Math.PI, V=(...p)=>new T.Vector3(...p);
  const silver=0xb7edff,brass=0xffcd7c,blue=0x56bffe;
  const glows=[];
  function face(parent,geometry,mat){
    const m=new T.Mesh(geometry,mat);parent.add(m);return m;
  }
  function ink(color,opacity=1,map=null){
    const m=new T.MeshBasicMaterial({color,transparent:true,opacity,side:T.DoubleSide,
      map,blending:T.AdditiveBlending,depthWrite:false});
    glows.push([m,opacity]);return m;
  }
  // An engraved enamel dial, with separate moving minute scales and concentric escapement.
  function etch(radius,style){
    const c=document.createElement('canvas');c.width=c.height=style===0?2048:1024;
    const a=c.getContext('2d'),scale=c.width/2048;
    a.scale(scale,scale);a.translate(1024,1024);
    function circle(rad,w,col,lo=0,hi=tau){
      a.beginPath();a.arc(0,0,rad,lo,hi);a.lineWidth=w;a.strokeStyle=col;a.stroke();
    }
    function diamond(x,y,r,col){
      a.beginPath();a.moveTo(x,y-r);a.lineTo(x+r*.47,y);a.lineTo(x,y+r);
      a.lineTo(x-r*.47,y);a.closePath();a.fillStyle=col;a.fill();
    }
    const ice='#c2f7ff',gold='#ffcd80',mist='#4385cc';
    if(style===0){
      for(const [rad,w,col] of [[991,3,ice],[975,7,mist],[954,2,ice],[868,2,gold],[849,4,ice],[699,4,gold],[685,2,ice],[609,3,mist]])circle(rad,w,col);
      const numerals='XII I II III IV V VI VII VIII IX X XI'.split(' ');
      for(let i=0;i<240;i++){
        if(i%20===0){
          a.font='104px Georgia,serif';a.textAlign='center';a.textBaseline='middle';
          a.fillStyle=ice;a.shadowColor='#50bfff';a.shadowBlur=18*scale;
          a.fillText(numerals[i/20],0,-768);a.shadowBlur=0;
          diamond(0,-907,42,gold);diamond(0,-907,24,mist);
          diamond(0,-656,29,gold);
          circle(1018,2,gold,-Math.PI/2+.04,-Math.PI/2+.48);
        }else{
          a.fillStyle=i%4?mist:ice;a.fillRect(-2,-942,i%4?3:6,i%4?22:50);
          if(i%4===2)diamond(0,-665,6,ice);
        }
        a.rotate(tau/240);
      }
      for(let i=0;i<12;i++){
        a.strokeStyle='#70bcef';a.lineWidth=2.5;a.beginPath();
        a.moveTo(0,-612);a.bezierCurveTo(201,-716,241,-514,122,-528);
        a.bezierCurveTo(82,-540,105,-590,131,-568);a.stroke();
        a.beginPath();a.moveTo(0,-612);a.bezierCurveTo(-201,-716,-241,-514,-122,-528);
        a.bezierCurveTo(-82,-540,-105,-590,-131,-568);a.stroke();
        diamond(0,-609,20,ice);
        a.rotate(tau/12);
      }
    }else{
      circle(975,4,ice);circle(961,3,mist);circle(890,4,gold);
      for(let i=0;i<120;i++){
        a.fillStyle=i%5===0?gold:ice;
        a.fillRect(-2,-953,i%5?3:7,i%5?18:48);
        if(i%10===0){
          diamond(0,-891,44,ice);
          circle(996,7,gold,.04,.425);circle(844,2,ice,.12,.45);
          diamond(0,-998,15,gold);
        }
        a.rotate(tau/120);
      }
    }
    const map=new T.CanvasTexture(c);map.anisotropy=4;
    return new T.Mesh(new T.PlaneGeometry(radius*2,radius*2),ink(0xffffff,1,map));
  }
  const hours=etch(7.24,0),seconds=etch(7.92,1);
  dial.add(hours,seconds);seconds.position.z=.06;
  dial.position.set(0,3.24,-7.7);
  const base=etch(10.13,1);base.rotation.x=-Math.PI/2;horizon.add(base);
  horizon.position.set(0,.22,.71);
  const gilt=ink(brass,.94),frost=ink(silver,.95),faint=ink(blue,.47);
  function rim(parent,r,w,mat){
    return face(parent,new T.TorusGeometry(r,w,6,168),mat);
  }
  rim(dial,7.02,.019,gilt);
  rim(dial,5.01,.015,frost);
  const bail=rim(dial,.64,.049,gilt);bail.position.y=7.54;
  const nut=face(dial,new T.CylinderGeometry(.25,.36,.42,12),gilt);nut.position.y=7.16;
  const pointers=[4.03,5.82].map((length,i)=>{
    const arm=new T.Group();dial.add(arm);
    const mat=i?frost:gilt;
    const shaft=face(arm,new T.BoxGeometry(i?.034:.064,length,.05),mat);
    shaft.position.y=length*.5;
    const tip=face(arm,new T.OctahedronGeometry(1),mat);
    tip.scale.set(i?.108:.185,.51,.08);tip.position.y=length-.39;
    return arm;
  });
  // Suspended chains of cut glass follow three arcs through the depth of the scene.
  const dust=[],weights=[],hues=[];
  let seed=12016;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let j=0;j<3;j++){
    for(let i=0;i<930;i++){
      const f=i/930;
      const a=f*4.2+j*2.0944+.07*random(),r=9.62-.5*j+Math.cos(2*a)*.48;
      const scatter=.36*Math.pow(random(),4)+.016;
      dust.push(Math.sin(a)*r+scatter*random(),.02+f*6.72+.53*Math.sin(3*a)+scatter*(random()-.5),Math.cos(a)*r-.73);
      weights.push(.033+.17*Math.pow(random(),9));
      hues.push(...(i%9?[.18,.62,1.]:[1.,.67,.25]));
    }
  }
  const dustGeo=new T.BufferGeometry();
  for(const [key,arr,k] of [['position',dust,3],['weight',weights,1],['tint',hues,3]])
    dustGeo.setAttribute(key,new T.Float32BufferAttribute(arr,k));
  const thread=new T.Points(dustGeo,new T.ShaderMaterial({uniforms:env,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute float weight;
      attribute vec3 tint;
      varying vec3 col;
      uniform float focal,still;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(weight*focal/max(.1,-p.z),1.,29.);
        col=tint*still*(.4+weight*4.);
      }`,
    fragmentShader:`
      varying vec3 col;
      void main(){
        vec2 uv=abs(gl_PointCoord-.5);
        float d=length(uv);
        float spark=exp(-d*9.)+exp(-min(uv.x,uv.y)*29.)*max(0.,.5-d);
        gl_FragColor=vec4(col*spark,1.);
      }`}));
  root.add(thread);
  const jewels=new T.OctahedronGeometry(1),scales=[];
  for(let j=0;j<2;j++){
    const axis=new T.Group();horizon.add(axis);scales.push(axis);
    const rad=10.43+j*.5;
    axis.rotation.x=-Math.PI/2;
    axis.rotation.y=j?.266:-.266;
    rim(axis,rad,.012,j?frost:faint);
    for(let i=0;i<12;i++){
      const phi=tau*(i+.5*j)/12;
      const mount=new T.Group();axis.add(mount);
      mount.position.set(Math.sin(phi)*rad,Math.cos(phi)*rad,0);
      const prism=face(mount,jewels,j?frost:gilt);
      prism.scale.set(.085,.085,.29);
      const halo=rim(mount,.19,.012,j?gilt:frost);
      halo.rotation.x=Math.PI/2;halo.rotation.y=-phi;
    }
  }
  // Frozen drops catch highlights at their actual depths; the facets turn with the viewpoint.
  const gems=new T.InstancedMesh(jewels,ink(0x85eaff,.67),96);
  const pose=new T.Object3D();
  for(let i=0;i<gems.count;i++){
    const a=i*2.39996,r=6+4*Math.sin(i*17.23),h=.043+.021*Math.cos(i*5.71);
    pose.position.set(r*Math.cos(a),1.2+(i*.618%1)*7.51,r*Math.sin(a));
    pose.scale.set(h,2.47*h,h);pose.rotation.z=.11*Math.cos(i*323);
    pose.updateMatrix();gems.setMatrixAt(i,pose.matrix);
  }
  root.add(gems);
  // A pulse of chromatic refraction sweeps out from the tower.
  const target=new T.WebGLRenderTarget(1,1,{depthBuffer:true});
  const post=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const uniforms={image:{value:target.texture},amount:env.still,origin:{value:new T.Vector2()},
    size:env.resolution,wave:{value:0},strength:{value:0}};
  face(post,new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
    varying vec2 coord;
    uniform sampler2D image;
    uniform float amount,wave,strength;
    uniform vec2 origin,size;
    void main(){
      vec2 uv=coord;
      vec2 ratio=vec2(size.x/size.y,1.);
      vec2 p=(uv-origin)*ratio;
      float d=length(p),r=d-wave;
      vec2 dir=p/max(d,.0001)/ratio;
      float ring=exp(-abs(r)*25.)*strength;
      vec2 q=uv+dir*(.013*ring*sin(r*83.));
      vec2 split=dir*(.006*ring+.00057*amount);
      vec3 rgb=texture2D(image,q).rgb;
      rgb.r=texture2D(image,q+split).r;
      rgb.b=texture2D(image,q-split).b;
      float y=dot(rgb,vec3(.23,.68,.09));
      float warm=smoothstep(.05,.46,rgb.r-rgb.b);
      vec3 silver=vec3(.018,.042,.127)+vec3(.52,.9,1.28)*pow(y,1.23);
      silver+=vec3(.23,.21,.065)*smoothstep(.41,.94,y);
      silver=mix(silver,rgb*vec3(1.08,1.02,.95),warm*.84);
      vec3 col=mix(rgb,silver,amount*.77);
      vec3 bloom=vec3(0.);
      for(int i=0;i<8;i++){
        float a=float(i)*.785398;
        vec2 delta=vec2(cos(a),sin(a))/size;
        bloom+=max(vec3(0.),texture2D(image,uv+delta*3.).rgb-.65);
        bloom+=max(vec3(0.),texture2D(image,uv+delta*8.).rgb-.74);
      }
      col+=bloom*.074*amount+vec3(.45,.87,1.)*ring*(.66+.34*cos(r*151.));
      float edge=smoothstep(.27,.92,length((uv-.5)*vec2(1.12,1.25)));
      gl_FragColor=vec4(col*(1.-.68*edge*amount),1.);
    }`}));
  const tower=V();
  function update(s){
    const {strength,amount,wave,side,tilt}=s;
    root.visible=amount>.001;
    dial.rotation.y=side===1?0:Math.PI;
    pointers[0].rotation.z=-tau*env.hour.value/12;
    pointers[1].rotation.z=-tau*env.hour.value;
    dial.position.z=side===1?-7.7:1.6;
    for(const [m,k] of glows)m.opacity=k*amount;
    const open=1-Math.pow(1-amount,3);
    const scale=.175+.825*open;
    dial.scale.setScalar(scale);
    seconds.rotation.z=(1-open)*1.55;
    hours.rotation.z=-(1-open)*.72;
    thread.rotation.y=2.47*(1-open);
    thread.scale.setScalar(.18+.82*open);
    horizon.scale.setScalar(.15+.85*open);
    horizon.rotation.y=tilt+(1-open)*1.84;
    scales[0].rotation.z=open*.08;scales[1].rotation.z=-open*.12;
    env.still.value=amount;
    uniforms.strength.value=strength;
    uniforms.wave.value=wave;
  }
  function render(){
    const size=env.resolution.value;
    target.setSize(size.x,size.y);
    tower.set(0,4.67,-3.6).project(camera);
    uniforms.origin.value.set(.5+tower.x*.5,.5+tower.y*.5);
    renderer.setRenderTarget(target);renderer.render(scene,camera);
    renderer.setRenderTarget(null);renderer.render(post,ortho);
  }
  function hide(){root.visible=false;env.still.value=0;target.setSize(1,1)}
  return {update,render,hide};
}
