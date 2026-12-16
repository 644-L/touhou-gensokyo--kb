/* Colours in these shaders are display RGB. No textures or external assets. */
function lakeMaterials(T, env) {
  const globals = `
    uniform float magic,bloom,chime;
    uniform float hour, time, day, dusk, storm, snow, mist, red, mirror, aspect;
    uniform vec3 lightDir;
    float hash(vec2 p) {
      vec3 q=fract(p.xyx*.1031);
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float noise(vec2 p){
      vec2 i=floor(p), f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                 mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    float clouds(vec2 p) {
      mat2 m=mat2(1.6,1.2,-1.2,1.6);
      return .52*noise(p)+.26*noise(m*p)+.14*noise(m*m*p)+.08*noise(m*m*m*p);
    }
    float on(float k) {
      float t=mod(hour+10.,24.)+14.;
      float off= k<17.4 ? 29.87 : 25.+fract(k*15.1)*4.74;
      return smoothstep(k,k+.23,t)*(1.-smoothstep(off,off+.5,t));
    }
    vec3 air(vec3 c, vec3 p) {
      float depth=distance(cameraPosition,p);
      float fog=clamp((depth-15.)*.003+max(0.,depth-30.)*.008,0.,.21);
      vec3 haze=mix(vec3(.32,.39,.73),vec3(.81,.89,1.),day);
      haze=mix(haze,vec3(1.,.48,.58),dusk*.77);
      float roll=clouds(p.xz*.51+vec2(.086*time,.02*time));
      float low=1.-smoothstep(-.4,1.86,p.y);
      float steam=smoothstep(.37,.85,roll)*low;
      float reach=length(p.xz-vec2(0.,-3.))+.55*p.y-3.*roll;
      float scarlet=red*(1.-smoothstep(-3.+red*17.,1.+red*17.,reach));
      c=mix(c,haze,clamp(fog+.17*storm+steam*(.25+mist*.68),0.,.86));
      return mix(c,vec3(.93,.035,.17)*(.61+.75*roll),scarlet*(.12+.61*steam+.12*low));
    }
  `;
  const shader=(vertexShader,fragmentShader,options={})=>new T.ShaderMaterial({
    uniforms:env,vertexShader:globals+vertexShader,fragmentShader:globals+fragmentShader,...options
  });
  const sky=shader(`
    varying vec2 st;
    void main(){st=uv;gl_Position=vec4(position.xy,1.,1.);}
  `,`
    varying vec2 st;
    uniform vec2 moon;
    float stars(vec2 q, float s, float density) {
      vec2 uv=q*s, cell=floor(uv);
      float h=hash(cell);
      if(h<density)return 0.;
      vec2 d=fract(uv)-.17-.66*vec2(hash(cell+4.),hash(cell-3.));
      float mag=hash(cell+7.);
      float a=.65+.35*sin(time*(.67+mag)+h*410.);
      float r=length(d);
      float crosslight=max(0.,1.-abs(d.x*d.y)*740.)*max(0.,1.-r*4.3);
      return a*(exp(-r*(28.+mag*58.))*2.7+crosslight*step(.88,mag));
    }
    void main(){
      vec2 uv=vec2(st.x, mix(st.y,1.-st.y,mirror));
      vec2 p=uv*vec2(aspect,1.);
      float t=abs(uv.y-.43);
      vec3 zenith=mix(vec3(.004,.013,.079),vec3(.079,.413,.72),day);
      vec3 horizon=mix(vec3(.065,.216,.505),vec3(.81,.968,1.),day);
      horizon=mix(horizon,vec3(1.,.532,.385),dusk);
      zenith=mix(zenith,vec3(.245,.144,.388),dusk*.86);
      vec3 c=mix(horizon,zenith,smoothstep(0.,.63,t+.08));
      float billow=clouds(p*vec2(3.2,5.6)+vec2(.008*time,2.));
      float bank=clouds(p*vec2(4.,11.)+billow*1.82+vec2(time*.011,0.));
      float rim=clouds(p*vec2(10.,38.)+bank*1.5);
      float belt=1.-smoothstep(.0,.39,abs(uv.y-.38-.23*(billow-.5)));
      vec3 vapour=mix(vec3(.225,.37,.84),vec3(.965,.99,1.),day);
      vapour=mix(vapour,vec3(1.,.73,.61),dusk);
      c=mix(c,vapour,smoothstep(.31,.86,bank*.81+rim*.19)*(.17+.72*belt));
      float ribbon=abs(uv.y-.19-uv.x*.62+.27*(billow-.5));
      c+=vec3( .199,.099,.45)*exp(-ribbon*6.)*bank*(1.-day);
      float veil=abs(uv.y-.54-.22*sin(uv.x*5.+billow*.83)-.22*bank);
      c+=vec3(.016,.31,.34)*exp(-veil*14.)*bank*(1.-max(day,dusk));
      vec2 dp=(uv-moon)*vec2(aspect,1.);
      float d=length(dp),radius=.052*min(1.,aspect*1.33);
      float u=d/radius;
      vec3 lamp=mix(vec3(.68,.87,1.),vec3(1.,.861,.548),max(day,dusk));
      c+=lamp*(.21*exp(-u*.54)+.48*exp(-abs(u-1.)*3.));
      float pits=smoothstep(.47,.68,clouds(dp*57.));
      c=mix(c,lamp*(1.27-.31*pits*(1.-day)),1.-smoothstep(.98,1.02,u));
      c+=lamp*.08*exp(-abs(u-1.54)*108.);
      float dust=stars(p,26.,.81)+stars(p+8.,75.,.89)*.75;
      c+=vec3(.94,.92,1.)*dust*(1.-day)*(1.-belt*.56);
      c=mix(c,c*.48+vec3(.076,.092,.158),storm*.85);
      c=mix(c,c*vec3(1.,.16,.21)+vec3(.24,.015,.046)*bank,red);
      float bite=length(dp/radius+vec2(.36*(1.-red),.04));
      c=mix(c,vec3(.19,.013,.07),red*red*(1.-smoothstep(.82,.865,bite)));
      c+=vec3(.94,.171,.039)*red*exp(-abs(u-.93)*19.);
      if(magic>.001){
        float glide=time*1.16;
        vec2 lane=vec2((p.x-.61*p.y)*3.,p.y+glide);
        float u=hash(floor(lane)+17.);
        float dx=fract(lane.x)-.15-.7*u;
        float tail=fract(lane.y)-.27;
        float meteor=exp(-abs(dx)*181.-abs(tail)*21.)+exp(-length(vec2(dx,tail))*77.);
        c+=vec3(.72,.9,1.)*meteor*step(.41,u)*magic;
        float phase=p.x*5.+time*.65;
        float line=.73+.09*sin(phase)+.055*cos(2.*phase+time*.23);
        float curtain=exp(-abs(p.y-line)*9.)*(.47+.53*pow(.5+.5*sin(p.x*121.+5.*sin(phase*4.)+time*1.8),2.));
        c+=mix(vec3(.11,.84,.73),vec3(.72,.28,.93),.5+.5*cos(phase*2.))*curtain*magic;
      }
      c*=1.-.41*smoothstep(.24,.75,length(uv-.5));
      gl_FragColor=vec4(c+(hash(gl_FragCoord.xy)-.5)/255.,1.);
    }
  `,{depthWrite:false,depthTest:false});
  const surface=`
    attribute vec3 tint;
    attribute float lamp;
    varying vec3 p,n,base;
    varying float k;
    void main(){
      p=(modelMatrix*vec4(position,1.)).xyz;
      n=mat3(modelMatrix)*normal; k=lamp; base=tint;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }
  `;
  const terrain=`
    varying vec3 p,n,base;
    varying float k;
    uniform sampler2D shade;
    uniform mat4 shadeVP;
    float exposed(vec3 N){
      vec4 l=shadeVP*vec4(p+.032*N,1.);
      vec3 s=l.xyz*.5+.5;
      float v=0.;
      for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
        v+=step(s.z-.00072,texture2D(shade,s.xy+vec2(float(i),float(j))*.0008).x);
      }
      return v/9.;
    }
    void main(){
      if(mirror>.5 && p.y<0.)discard;
      #ifdef MANOR
      vec3 N=normalize(cross(dFdx(p),dFdy(p)));
      #else
      vec3 N=normalize(n);
      if(!gl_FrontFacing)N=-N;
      #endif
      float top=max(0.,N.y);
      float sun=max(0.,dot(N,lightDir))*exposed(N);
      float edge=pow(max(0.,1.-abs(dot(normalize(cameraPosition-p),N))),3.);
      vec3 ambient=mix(vec3(.36,.39,.64),vec3(.70,.78,.88),day);
      vec3 beam=mix(vec3(.41,.49,.78),vec3(.61,.53,.38),day);
      beam=mix(beam,vec3(1.,.49,.23),dusk);
      vec3 albedo=mix(base,vec3(.965,.983,1.),snow*smoothstep(.22,.74,N.y+noise(p.xz*9.)*.22));
      float ao=smoothstep(-.48,.52,p.y);
      vec3 col=albedo*(ambient*(.76+.19*top+.1*N.x)+beam*sun*(1.-.63*storm));
      col+=vec3(.11,.205,.41)*edge*(.26+sun);
      col*=.62+.38*ao;
      if(k>14.)col=mix(vec3(.069,.113,.23)+.28*sun,base*1.24,on(k));
      #ifdef MANOR
      if(k < -8.5){
        vec2 brick=vec2((abs(N.x)>.6?p.z:p.x)*4.,p.y*10.);
        brick.x+=.5*mod(floor(brick.y),2.);
        vec2 line=abs(fract(brick)-.5);
        col*=.85+.22*hash(floor(brick));
        col+=.043*smoothstep(.423,.498,max(line.x,line.y));
      }
      if(k < -7.5 && k > -8.5)col*=1.24;
      if(k < -2.5 && k > -3.5)col=base*(.8+.46*sun+.23*dusk);
      if(k < -4.5 && k > -5.5)col=base*vec3(1.22,1.29,1.61)*(.98+.31*chime);
      if(k < -5.5 && k > -6.5)col=base*(1.46-.23*day+1.4*bloom);
      if(k>0.)col+=vec3(.69,.28,.08)*bloom;
      float halo=exp(-length((p-vec3(0.,2.96,-2.22))*vec3(.76,.68,1.9)));
      col+=vec3(.45,.095,.045)*halo*(1.-day+bloom);
      col+=vec3(.29,.115,.036)*(1.-day)*exp(-abs(p.y-1.47)*2.)*smoothstep(-3.4,-2.9,p.z);
      #else
      if(k>4.5&&k<5.5)col*=.83+.42*noise(p.xz*211.+p.y*2.);
      if(k>1.5&&k<4.5){
        vec2 pla=p.xz*vec2(.83,.42)+vec2(.29,-.35)*p.y;
        float strata=noise(pla*6.4)+.5*noise(pla*22.)+.24*noise(pla*76.);
        float grit=noise(pla*116.+vec2(4.,-8.)*p.y);
        float split=abs(fract(p.y*2.18+strata*.51+p.x*.25)-.5);
        float slope=top+strata*.59;
        float moss=smoothstep(.89,1.37,slope+.21*grit)*smoothstep(-.41,.36,p.y);
        vec3 patina=mix(vec3(.134,.245,.107),vec3(.54,.64,.215),clamp(.83*strata+.13*grit,0.,1.));
        col=mix(col,patina*(ambient*.69+beam*sun),moss*(1.-snow));
        if(k>3.5){
          float cap=smoothstep(2.85,3.43,p.y+strata*.39+top*.7);
          col=mix(col,vec3(.77,.9,1.)*(ambient+beam*sun),cap);
        }
        col*=.58+.34*strata+.19*grit;
        col*=.81+.19*smoothstep(0.,.068,split);
        col+=vec3(.052,.109,.13)*exp(-abs(p.y)*9.);
      }
      if(k<0.)col=base*(k< -1.5?.88:1.28);
      if(k< -3.5)col=base*(1.36-.46*day);
      #endif
      gl_FragColor=vec4(air(col,p),1.);
    }
  `;
  const land=shader(surface,terrain,{side:T.DoubleSide});
  const moving=surface.replace('attribute vec3 tint;', 'attribute vec3 tint; attribute float afloat; uniform float heave;')
    .replace('n=mat3(modelMatrix)', 'p.y+=afloat*(heave+.009*sin(time*1.65)*(p.z-1.65)); n=mat3(modelMatrix)');
  const manor=shader(moving,'#define MANOR\n'+terrain,{side:T.DoubleSide});
  const foliage=shader(`
    attribute vec3 tint;
    varying vec2 tile;
    varying vec3 p,n,base;
    void main(){
      p=position;tile=uv;base=tint;n=normal;
      float wind=.036*sin(2.1*time-p.x*1.26+.37*p.z)+.019*cos(4.17*time+p.z*2.7);
      p.x+=wind*uv.y*(1.+.76*storm);
      p.y+=.012*sin(3.9*time+p.z+p.x)*uv.y;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }
  `,`
    uniform sampler2D twigs;
    varying vec2 tile;
    varying vec3 p,n,base;
    void main(){
      vec4 leaf=texture2D(twigs,tile);
      if(leaf.a<.31||mirror>.5&&p.y<0.)discard;
      vec3 N=normalize(n);
      float sun=clamp(dot(lightDir,N)*.54+.49,0.,1.);
      float warm=step(.5,tile.x)*step(base.g,base.r);
      vec3 ambient=mix(vec3(.32,.47,.69)+warm*vec3(.235,.025,.025),vec3(.87,.94,.87),day);
      vec3 beam=mix(vec3(.43,.45,.71),vec3(.6,.54,.33),day);
      float ao=smoothstep(-.51,1.9,p.y)*.38+.66;
      vec3 foliage=base*(.24+.81*leaf.r);
      foliage=mix(foliage,vec3(.85,.91,1.),snow*smoothstep(.13,.68,N.y+leaf.r*.34));
      vec3 col=foliage*(ambient+beam*sun*(.66-.32*storm))*ao;
      col*=.79+.17*smoothstep(.15,.9,tile.y);
      col=mix(col,col*.55+.043,smoothstep(.855,1.65,max(col.r,col.g)));
      col+=vec3(.115,.045,.026)*warm*sqrt(max(0.,tile.y))*(1.-day);
      col+=vec3(.79,.28,.051)*(.61*dusk+.14)*pow(sun,4.)*tile.y;
      gl_FragColor=vec4(air(col,p),1.);
    }
  `,{side:T.DoubleSide});
  const lake=shader(surface,`
    varying vec3 p;
    uniform sampler2D reflection;
    uniform vec2 resolution;
    uniform vec4 taps[14];
    uniform float rippleTime;
    void main(){
      vec2 q=p.xz*vec2(2.,6.4);
      float w=noise(q+vec2(time*.41,time*.83))-.5;
      float h=noise(2.26*q-vec2(time*1.13,.71*time))-.5;
      float a=w+.55*h;
      for(int i=0;i<14;i++){
        float age=rippleTime-taps[i].z;
        if(age>3.5||taps[i].w==0.)continue;
        float r=length(p.xz-taps[i].xy)-age*1.69;
        a+=sin(r*24.)*exp(-abs(r)*3.-age*.98)*taps[i].w;
      }
      if(storm>.5 && snow<.5){
        vec2 cell=p.xz*1.65;
        float age=fract(time*1.82+hash(floor(cell)));
        float radius=length(fract(cell)-.5);
        a+=.42*exp(-abs(radius-.49*age)*52.)*(1.-age);
      }
      a*=1.+storm*.78;
      vec2 uv=gl_FragCoord.xy/resolution;
      uv.y=1.-uv.y;
      uv+=vec2(.004*h/aspect,.022*a)*min(2.,29./distance(cameraPosition,p));
      vec3 reflected=texture2D(reflection,uv).rgb;
      float f=pow(1.-abs(normalize(cameraPosition-p).y),2.);
      float shore=length((p.xz-vec2(0.,1.))*vec2(.14,.158));
      float light=.5+.5*cos(p.z*1.5+w*1.4);
      vec3 c=mix(vec3(.008,.19,.315),vec3(.042,.49,.676),day);
      c+=vec3(.012,.38,.339)*smoothstep(.58,1.14,shore)+.047*light;
      c=mix(c,reflected,clamp(.39+.39*f+.26*reflected.r,.41,.94));
      c+=smoothstep(.38,.63,a)*vec3(.34,.55,.62)*(.42+.49*light);
      gl_FragColor=vec4(air(c,p),1.);
    }
  `,{side:T.DoubleSide});
  const spark=shader(`
    attribute vec3 tint;
    attribute vec2 kind;
    uniform float focal,heave;
    varying vec3 color;
    void main(){
      vec3 p=position;
      if(kind.y==16.5&&p.z>1.)p.y+=heave;
      float k=kind.y, a=k==0.?bloom*2.:on(k);
      if(k<0.){
        float u=position.x*215.;
        p+=vec3(.38*sin(u+time),.26*cos(.79*time+u),.34*cos(time+2.*u));
        a=(1.-day)*(.46+.44*sin(u+time*1.8));
      }
      vec4 mv=viewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(kind.x*focal/-mv.z,1.,246.);
      color=a*tint;
    }
  `,`
    varying vec3 color;
    void main(){
      float d=2.*length(gl_PointCoord-.5);
      float a=max(0.,1.-d);
      gl_FragColor=vec4(color*(.48*a*a+1.22*pow(a,15.)),1.);
    }
  `,{transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  return {land,manor,foliage,lake,sky,spark};
}
