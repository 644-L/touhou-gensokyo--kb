'use strict';
// Use the same world positions for picking, reflection and effects.
// Small runs in the authored meshes are spatially local. Cull whole runs on pointer moves.
function clockwork(T,scene,camera,model,solid,lake,env,state,material){
  const V=(...args)=>new T.Vector3(...args), clamp=x=>Math.max(0,Math.min(1,x));
  const ray=new T.Raycaster(),p=V(),q=V(),r=V(),hit=V();
  const batches=[];
  for(const geometry of [model.land,model.manor]){
    const pos=geometry.attributes.position,index=geometry.index?.array;
    for(let a=0,n=index?index.length:pos.count;a<n;a+=576){
      const end=Math.min(a+576,n),box=new T.Box3();
      for(let i=a;i<end;i++)box.expandByPoint(p.fromBufferAttribute(pos,index?index[i]:i));
      batches.push({a,end,box,index,pos});
    }
  }
  function blocked(limit){
    for(const {a,end,box,index,pos} of batches){
      if(!ray.ray.intersectsBox(box))continue;
      for(let i=a;i<end;i+=3){
        p.fromBufferAttribute(pos,index?index[i]:i);
        q.fromBufferAttribute(pos,index?index[i+1]:i+1);
        r.fromBufferAttribute(pos,index?index[i+2]:i+2);
        if(ray.ray.intersectTriangle(p,q,r,false,hit)&&hit.distanceTo(ray.ray.origin)<limit)return true;
      }
    }
    return false;
  }
  function aim(x,y){
    ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera);
  }
  function dial(x,y,side){
    aim(x,y);
    const [cy,z]=model.hands[side===1?0:1];
    const t=(z-camera.position.z)/ray.ray.direction.z;
    if(t<=0||!Number.isFinite(t)||side*(camera.position.z-z)<.05)return null;
    const v=ray.ray.at(t,V());
    return {angle:Math.atan2(v.x*side,v.y-cy),radius:Math.hypot(v.x,v.y-cy),side};
  }
  function pick(x,y){
    for(const side of [1,-1]){
      const h=dial(x,y,side);
      if(h&&h.radius<.6&&Math.abs(ray.ray.direction.z)>.28)return {kind:'dial',...h};
    }
    aim(x,y);
    if(camera.position.z>-2.13&&ray.ray.direction.z<0){
      const v=ray.ray.at((-2.13-camera.position.z)/ray.ray.direction.z,V());
      if(Math.hypot(v.x,v.y-3.061)<.78)return {kind:'rose'};
    }
    const moon=env.moon.value;
    if(env.day.value<.55&&Math.hypot((x/innerWidth-moon.x)*camera.aspect,1-y/innerHeight-moon.y)<.059*Math.min(1,camera.aspect*1.33)&&!blocked(Infinity))return {kind:'moon'};
    return null;
  }
  let tap=0;
  function drop(x,z,power){env.taps.value[tap++%14].set(x,z,state.rippleTime,power)}
  function waterAt(x,y){
    aim(x,y);
    const v=ray.intersectObject(lake,false)[0];
    return v&&!blocked(v.distance)?v.point:null;
  }
  const count=168,xyz=new Float32Array(count*3),colors=[],geo=new T.BufferGeometry();
  for(let i=0;i<count;i++)colors.push(...[[1,.28,.22],[1,.84,.36],[.33,.85,1],[1,.46,.7]][i%4]);
  geo.setAttribute('position',new T.BufferAttribute(xyz,3));
  geo.setAttribute('tint',new T.Float32BufferAttribute(colors,3));
  geo.setAttribute('kind',new T.Float32BufferAttribute(Array.from({length:count},(_,i)=>[.18+.19*(i%9)/9,0]).flat(),2));
  const cascade=new T.Points(geo,material.spark);
  cascade.frustumCulled=false;scene.add(cascade);
  const rings=[];
  for(const [y,z,s] of model.hands){
    const ring=new T.Mesh(new T.RingGeometry(.51,.52,88),new T.MeshBasicMaterial({color:0xffcc75,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    ring.position.set(0,y,z+s*.052);scene.add(ring);rings.push(ring);
  }
  let chime=-40,bloom=-40,magic=-40,prev=-40;
  const landed=new Set();
  function burst(name){
    if(name==='moon')magic=state.rippleTime;
    if(name==='rose'){bloom=state.rippleTime;landed.clear()}
    if(name==='dial')chime=state.rippleTime;
  }
  function tick(){
    const t=state.rippleTime,a=t-bloom,b=t-chime,c=t-magic;
    // A delayed heave when the front of a ripple reaches the boat.
    let heave=.009*Math.sin(state.time*1.89)+.004*Math.sin(state.time*3.17);
    for(const v of env.taps.value){
      const age=t-v.z;
      if(!v.w||age>4)continue;
      const front=Math.hypot(v.x+.858,v.y-1.655)-age*1.69;
      heave+=.014*v.w*Math.sin(front*11)*Math.exp(-Math.abs(front)*2.85-.55*age);
    }
    env.heave.value=Math.max(-.04,Math.min(.04,heave));
    env.bloom.value=clamp((3-a)*.55);
    env.chime.value=clamp(1-b);
    env.magic.value=clamp(c)*clamp((14-c)/4);
    for(const ring of rings){
      ring.visible=b<1.25;
      if(ring.visible){ring.material.opacity=clamp(1-b/1.25);ring.scale.setScalar(1+b*1.38)}
    }
    cascade.visible=a<2.85;
    if(cascade.visible){
      for(let i=0;i<count;i++){
        const theta=i*Math.PI*2/count,speed=1.47+.78*Math.cos(theta*16);
        const x=a*Math.cos(theta)*speed,y=3.06+a*(.96+speed*Math.sin(theta))-a*a*2.13,z=-2.11+a*(2.31+(i%11)*.128);
        if(y<=0&&!landed.has(i)){
          landed.add(i);
          if(i%6===0&&Math.abs(x)>.55)drop(x,z,1.21);
        }
        xyz[3*i]=x;xyz[3*i+1]=y>0?y:-80;xyz[3*i+2]=z;
      }
      geo.attributes.position.needsUpdate=true;
    }
    if(c<12&&Math.floor(c*3)!==Math.floor((prev-magic)*3)){
      drop(4.35*Math.sin(Math.floor(c*3)*2.39),2.9+Math.sin(5*c)*1.51,1.34);
    }
    prev=t;
  }
  function visibleAt(point){
    const center=point.clone();center.y+=.42;
    const delta=center.sub(camera.position),dist=delta.length();
    ray.set(camera.position,delta.normalize());
    return !blocked(dist-.05);
  }
  return {waterAt,dial,pick,drop,tick,burst,visibleAt};
}
