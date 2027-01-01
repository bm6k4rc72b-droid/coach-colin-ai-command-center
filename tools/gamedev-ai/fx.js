/* Effects from GameDev-AI, https://github.com/csdjk/gamedev-ai (7fed1ab): astral-seal, rift-strike, meteor-fall, vfx-dark-lightning, mirror-fracture
MIT License

Copyright (c) 2026 csdjk

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE. */
import*as r from"three";var J=()=>{},ee=J,te=J,ae=J,oe=J;var se="",le="",ie="";var ze=()=>{};var re=ze;var ne={brightness:1};var ke=`
uniform float t,p;
uniform vec3 tint;
varying vec2 st;
varying vec3 point3, faceN, seed;
varying float id;
const float tau=6.2831853;
float sq(float x){return x*x;}
float sat(float x){return clamp(x,0.,1.);}
float bell(float x,float w){return exp(-sq(x/w));}
// Four narrow rays and a soft core, in billboard coordinates.
float glint(vec2 v){
  vec2 d=abs(v);
  float rays=sat(1.-d.x-d.y-32.*d.x*d.y);
  return sq(rays)+.36*bell(length(v),.21);
}
float pulse(float a,float b,float c,float d){return smoothstep(a,b,p)*(1.-smoothstep(c,d,p));}
vec2 polar(float a){return vec2(cos(a),sin(a));}
mat2 spin(float a){vec2 v=polar(a);return mat2(v.x,v.y,-v.y,v.x);}
float hash(vec2 q){
  vec3 r=fract(q.xyx*vec3(.1031,.1030,.0973));
  r+=dot(r,r.yzx+33.33);return fract((r.x+r.y)*r.z);
}
float grain2(vec2 q){
  vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 q){
  mat2 m=mat2(1.66,1.24,-1.24,1.66);
  return .55*grain2(q)+.29*grain2(m*q+3.)+.16*grain2(m*m*q);
}
`,qe=`
  uniform bool isQuinn;
  varying float vQuinnSlot;
  varying vec3 viewPoint;
  #define USE_NORMALMAP_TANGENTSPACE
  #include <normalmap_pars_fragment>
  #undef USE_NORMALMAP_TANGENTSPACE
  ${le}
  ${se}
`,Me=`
  vec3 surfaceNormal = normalize(faceN);
  if (isQuinn && quinnTextured) {
    vec3 albedo, normalTS;
    float gloss, ao;
    quinnInputs(st, vQuinnSlot, albedo, normalTS, gloss, ao);
    surfaceNormal = normalize(getTangentFrame(viewPoint, surfaceNormal, st) * normalTS);
    col = quinnBase(surfaceNormal, vec3(0.,0.,1.), albedo, gloss) * ao * ${ne.brightness.toFixed(1)};
  } else if(isQuinn) col=quinnBase(surfaceNormal,vec3(0.,0.,1.));
`;function Y(T,e){let o=new r.Group,p={t:{value:0},p:{value:0},tint:{value:new r.Color}},d=e.fields.map(s=>(p[s]={value:0},"uniform float "+s+";")).join(`
`),l=T.previewModel,v=new r.Box3,B=new r.Box3,k=new r.Vector3(...e.frame),L=new r.Vector3,h={kind:"grounded",motion:B,framing:v,supportY:e.floor??0},R=[],w={value:!1},V,A=-1;function q(){if(L.set(0,h.supportY+k.y*.5,0),l){A=l.version,w.value=l.model==="quinn",ee(p,w.value?l.quinnMaps:void 0),V=w.value?ae(l.geometry):void 0;for(let{hull:s,sync:m}of R)s.visible=w.value,m();l.bounds.getCenter(L),h.supportY=l.bounds.min.y,l.bounds.getSize(k),k.x=Math.max(e.frame[0],2.1,k.x+.4),k.z=Math.max(1.1,k.z+.24),k.y+=.35,p.baseY.value=h.supportY,p.bodyH.value=l.bounds.max.y-h.supportY}v.setFromCenterAndSize(L,k),B.copy(v).expandByScalar(e.extent)}l&&(p.baseY={value:0},p.bodyH={value:0}),q();let f=ke+d+(l?`
uniform float baseY,bodyH;`:""),O=[];function n(s,m,z,b="glow",C=1,g="",S=""){if(C>1){let x=new r.InstancedBufferGeometry;x.index=s.index;for(let[a,G]of Object.entries(s.attributes))x.setAttribute(a,G);x.instanceCount=C,s=x}let N=b==="solid"&&l&&s===l.geometry;N&&(p.isQuinn=w);let H=x=>(x?`
          uniform float outlineWidth;
          uniform vec2 viewportSize;
          attribute vec3 outlineNormal;
          ${ie}
        `:"")+f+`
#define IS_VERTEX
`+(N&&!x?`#define QUINN_SURFACE
attribute float quinnSlot; varying float vQuinnSlot;
`:"")+(l?`
attribute vec3 anchor;`:"")+g+`
     #if defined(DEFORMED_VIEW) || defined(QUINN_SURFACE)
       varying vec3 viewPoint;
     #endif
     void main(){
       id=float(gl_InstanceID);
       seed=vec3(hash(vec2(id,41.)),hash(vec2(id,28.)),hash(vec2(id,91.)));
       st=uv;vec3 pos=position;
       vec3 surfaceAxis=${x?"outlineNormal":"normal"};
       ${m}
       point3=pos;
       faceN=normalMatrix*surfaceAxis;
       #ifdef QUINN_SURFACE
         vQuinnSlot=quinnSlot;
       #endif
       #if defined(DEFORMED_VIEW) || defined(QUINN_SURFACE)
         viewPoint=(modelViewMatrix*vec4(pos,1.)).xyz;
       #endif
       gl_Position=${x?"quinnOutline(pos,surfaceAxis,outlineWidth,viewportSize.y)":"projectionMatrix*modelViewMatrix*vec4(pos,1.)"};
     }`,F=new r.ShaderMaterial({uniforms:p,side:r.DoubleSide,transparent:b!=="solid",depthWrite:b==="solid",blending:b==="glow"?r.AdditiveBlending:r.NormalBlending,vertexShader:H(!1),fragmentShader:f+(N?qe:"")+g+`
     void main(){
       vec3 col=vec3(1.);
       ${N?Me:""}
       float opacity=1.;
       ${S}
       ${z}
       gl_FragColor=vec4(max(col,vec3(0.)),sat(opacity));
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`});b==="glow"&&e.glowPreservesAlpha&&(F.blending=r.CustomBlending,F.blendSrc=r.SrcAlphaFactor,F.blendDst=r.OneFactor,F.blendSrcAlpha=r.ZeroFactor,F.blendDstAlpha=r.OneFactor),F.userData.previewDeformation=!0,F.forceSinglePass=!0;let P=new r.Mesh(s,F);if(P.frustumCulled=!1,P.renderOrder=b==="solid"?0:b==="glass"?2:3,o.add(P),O.push(P),N){let x=oe(S?{fragment:f+g+`
void maskFragment(){
`+S+`
}`}:void 0);Object.assign(p,x.uniforms),x.uniforms=p,x.vertexShader=H(!0),x.userData.previewDeformation=!0;let a=new r.Mesh(s,x);a.userData.quinnOutline=!0,a.frustumCulled=!1,a.visible=w.value,a.renderOrder=1,P.add(a),O.push(a);let G=te(x,()=>!!l.quinnMaps),_=()=>{re(F,w.value&&!!l.quinnMaps),G()};_(),R.push({hull:a,sync:_})}return P}function c(s,m,z,b,C="glow",g=1,S=""){return n(new r.PlaneGeometry(1,1,m,g),z,b,C,s,S)}function y(s,m,z=1,b="glow",C=""){return c(z,1,"vec2 q=uv*2.-1.;pos=vec3(q.x,0.,q.y);"+s,"vec2 q=st*2.-1.;float r=length(q);if(r>1.)discard;float angle=atan(q.y,q.x);"+m,b,1,C)}function M(s,m,z=1,b=""){return c(z,1,"vec2 q=uv*2.-1.;vec2 radius=vec2(1.);pos=vec3(0.);"+s+"pos+=vec3(q*radius,0.)*mat3(modelViewMatrix)/dot(modelViewMatrix[0].xyz,modelViewMatrix[0].xyz);","vec2 q=st*2.-1.;float r=length(q);if(r>1.)discard;"+m+"opacity*=1.-smoothstep(.5,1.,r);","glow",1,b)}let u=[];function i(s){let m=new r.InstancedBufferAttribute(new Float32Array(s.geometry.instanceCount*3),3);m.setUsage(r.DynamicDrawUsage),s.geometry.setAttribute("anchor",m),u.push(m)}function t(s){T.scene.add(o);let m=1,z=0,b=-1;function C(g){return l&&g>0&&g<z&&l.update(0,"surface"),z=g,l?.update(g,"surface")}return{layout:h,previewModel:l,homeOffset:new r.Vector3(...e.view),timeline:{duration:e.duration,modelTime:s,advance:(g,S)=>(g+S*m)%e.duration},set(g){m=Number(g.playRate);for(let S of e.fields)p[S].value=Number(g[S]);p.tint.value.set(g.tint)},update(g){let S=g%e.duration;p.t.value=g,p.p.value=S;let N=l&&A!==l.version;N&&q();let H=s?.(g)??g,F=Math.min(H,e.releasePose??1/0),P=F<H,x=(!P||N||b!==F)&&C(F);if(l&&(N||x||b<0)){let a=l.geometry.getAttribute("position");for(let G of u){for(let _=0;_<G.count;_++){let U=Math.floor((_*.61803398875+.317)%1*a.count);G.setXYZ(_,a.getX(U),a.getY(U),a.getZ(U))}G.needsUpdate=!0}}b=F,P&&C(H),V?.()},dispose(){o.removeFromParent();for(let g of O)g.material.dispose(),g.geometry!==l?.geometry&&g.geometry.dispose();l?.dispose()}}}return{layer:n,strip:c,flare:M,disk:y,attach:i,finish:t,header:f}}var E=`
 const float hit=2.13;
 const vec3 azure=vec3(.057,.23,1.79);
 const vec3 pearl=vec3(1.65,1.43,1.13);
 vec3 gold(){return tint*1.41+vec3(.095,.021,.003);}
 float crown(){
    return .29*pulse(.54,1.16,1.41,1.918)+pulse(hit+.12,hit+.42,hit+.47,3.46);
 }
 float rise(){return smoothstep(.23,1.04,p);}
 float charge(){return smoothstep(1.34,1.96,p);}
 float plunge(){return sq(sat((p-1.977)/(hit-1.977)));}
 float age(){return max(0.,p-hit);}
 float flash(){return step(hit,p)*exp(-age()*7.7);}
 float crest(){return 2.48*(1.-sq(1.-sat(age()*1.52)));}
 float axisY(){return .17+(1.07+separation+.24*charge()+.052*sin(4.9*p))*rise()*(1.-plunge());}
 float turn(){return spinRate*(p+.98*smoothstep(1.48,2.,p)+.54*smoothstep(hit,2.7,p));}
 float openRing(float layer){
    return pulse(.052+.125*layer,.744+.106*layer,3.12-.093*layer,3.965-.05*layer);
 }
 float ringY(float layer){
    float h=openRing(layer);
    float recoil=max(0.,sin(18.*age()))*exp(-4.2*age());
    return .018+layer*h*(separation*(1.-.87*plunge()+.6*smoothstep(hit,2.65,p))+.104*recoil);
 }
 float scaleRing(float layer){
    return (1.81-layer*.295)*(.55+.45*openRing(layer))*(1.-.063*charge()+.081*smoothstep(hit,2.31,p)+.056*flash());
 }
 float angleRing(float layer){
    return (mod(layer,2.)*2.-1.)*turn()*(.29+.29*layer);
 }
 float fold(float a,float stepAngle){return mod(a+.5*stepAngle,stepAngle)-.5*stepAngle;}
 float lineDist(vec2 a,vec2 b,vec2 v){
    vec2 d=b-a;return length(v-a-sat(dot(v-a,d)/dot(d,d))*d);
 }
`,je=E+`
 #ifndef IS_VERTEX
 // A small alphabet built from open arcs, forks and crossed stems.
 float glyph(vec2 v,float index,float aa){
   float n=mod(mod(index,36.),8.);
   if(n>3.5)v.y=-v.y;
   float d=abs(length(v-vec2(0.,.12))-.159);
   if(mod(n,4.)<.5){
     d=min(d,lineDist(vec2(-.2,-.11),vec2(.2,-.11),v));
   }else if(mod(n,4.)<1.5){
     d=abs(abs(v.x)+.75*abs(v.y)-.207);
   }else if(mod(n,4.)<2.5){
     d=min(lineDist(vec2(.21,.28),vec2(0.,.033),vec2(abs(v.x),v.y)),
       lineDist(vec2(.16,-.27),vec2(0.,-.085),vec2(abs(v.x),v.y)));
   }else{
     d=max(abs(length(v-vec2(0.,.16))-.21),v.y-.135);
     d=min(d,lineDist(vec2(-.142,-.17),vec2(.142,-.17),v));
   }
   d=min(d,lineDist(vec2(0.,-.337),vec2(0.,.313),v));
   return bell(d,.021+aa)*min(1.,.061/aa);
 }
 #endif
`;function ce(T){let e=Y(T,{duration:4,frame:[4.22,1.23,3.78],view:[.06,.754,1],extent:2.63,fields:["points","separation","spinRate","column"]});e.disk("pos*=scaleRing(0.);pos.y=.009;",`
    float a=angle-.19*turn()-2.*r;
    float cloud=fbm(polar(a)*(3.+r*2.)+.28*p);
    float n=grain2(q*5.+p*.38);
    vec3 ink=mix(vec3(.005,.004,.037),vec3(.018,.038,.158),cloud*n);
    col=ink+azure*(.024*bell(r-.8,.18)+.068*bell(r,.43));
    opacity=(1.-smoothstep(.82,.988,r))*.81*openRing(0.);
   `,1,"glass",E),e.disk("pos*=2.34;pos.y=.012;",`
     float d=2.34*r-.966*scaleRing(0.);
     float sweep=bell(fold(angle+turn(),tau/3.),.31);
     col=mix(azure,gold(),.6+.4*sweep);
     opacity=openRing(0.)*(1.-smoothstep(.85,.998,r))*bell(d,.238)*(.086+.15*sweep+.34*flash());
   `,1,"glow",E),e.disk("pos*=scaleRing(id);pos.y=ringY(id);",`
    // Round the interpolated instance index before taking its parity.
    float a=angle+angleRing(floor(id+.5));
    float aa=clamp(fwidth(r)*.64,.001,.018);
    float w=tau/points;
    float s=fold(a,w);
    vec2 v=vec2(cos(s),abs(sin(s)))*r;
    float line=0.,trim=0.,halo=0.;
    float boundary=0.;
    vec3 hue=gold();
    if(id<.5){
      // Gilt calendar, paired perimeter rails and graduated teeth.
      float b=fold(a,tau/12.);
      float slot=a/tau*36.+.5;
      vec2 letter=vec2(fract(slot)-.5,(r-.844)*7.2);
      line=glyph(letter,floor(slot),aa*5.8);
      float ticks=abs(fold(a,tau/144.))*r;
      float major=step(abs(b),.012);
      trim=bell(ticks,.0027+aa)*smoothstep(.927-.027*major,.937-.027*major,r)*(1.-smoothstep(.956,.968,r));
      float rails=min(abs(r-.963),abs(r-.747));
      boundary=rails;
      line+=bell(rails,.003+aa)+.57*bell(abs(r-.977),.0016+aa)+.52*bell(r-.904,.0018+aa);
      halo=.24*bell(rails,.018)+.081*bell(r-.843,.067);
      trim+=bell(abs(r-.974)+abs(b)*.78-.029,.0028+aa);
    }else if(id<1.5){
      // Reflect a half-spoke to form an exact N-point rosette.
      vec2 apex=vec2(.941,0.);
      float star=lineDist(apex,.48*polar(w*.5),v);
      float web=lineDist(apex,.941*polar(w*2.),v);
      float rift=abs(length(v-vec2(.744,0.))-.061);
      line=bell(star,.005+aa)+.52*bell(web,.0025+aa);
      line+=.54*bell(r-.704,.002+aa)+bell(rift,.003+aa);
      trim=bell(abs(r-.929)+v.y*1.3-.059,.005+aa);
      trim+=bell(v.y,.003+aa)*smoothstep(.47,.58,r)*(1.-smoothstep(.92,.989,r));
      boundary=star;
      hue=mix(azure,pearl,.038);
      halo=.29*bell(star,.029)+.11*bell(r-.703,.017);
    }else{
      float arc=abs(length(v-.354*polar(w*.5))-.251);
      float dial=abs(r-.47);
      line=.8*bell(dial-.024,.0022+aa)+.56*bell(r-.291,.002+aa);
      line+=bell(arc,.003+aa)*smoothstep(.21,.32,r);
      trim=.67*bell(abs(r-.632)+v.y*1.22-.135,.003+aa);
      trim+=bell(v.y,.004+aa)*bell(r-.68,.065);
      boundary=arc;
      halo=.23*bell(arc,.024)+.16*bell(dial,.047);
    }
    float ignition=smoothstep(.0,.17,openRing(id)-.76*abs(fold(a+.37*id,tau))/3.142);
    float sweep=bell(fold(a-2.96*p+id,tau/3.),.29);
    float wave=bell(crest()-r*scaleRing(id),.205)*step(hit,p);
    col=mix(hue,pearl,sat(.39*sweep+.81*wave+.54*trim));
    col+=.19*line;
    float hot=bell(boundary,.011+aa)*wave;
    opacity=ignition*(line*.635+trim*.71+halo*.64+hot)*(.83+.35*sweep+.083*charge()+.94*wave-.31*bell(p-1.987,.11));
   `,3,"glow",je),e.flare(`
    float a=tau*id/points-angleRing(1.);
    pos.xz=polar(a)*scaleRing(1.)*.94;
    pos.y=ringY(1.)+.008;
    float k=bell(crest()-length(pos.xz),.21);
    radius=vec2(.113,.153)*step(id+.5,points)*openRing(1.)*(.83+.3*sin(p*4.+id)+1.14*k);
   `,"col=gold()+.66;opacity=glint(q)+.21*bell(r,.41);",10,E),e.strip(10,8,`
    float w=tau/points;
    float a=id*w-angleRing(1.)+(uv.x-.5)*w*.92;
    float height=crown()*(.94+.24*seed.y);
    pos.xz=polar(a)*(scaleRing(0.)*(.95+.11*uv.y*uv.y));
    pos.y=.022+height*uv.y;
    pos*=step(id+.5,points);
   `,`
    float x=abs(st.x-.5),y=st.y;
    float k=grain2(vec2(st.x*31.+id,y*1.6-4.*p));
    float veil=pow(1.-y,2.)*smoothstep(.11,.81,k);
    float arch=abs(y-.63+1.27*x);
    float d=abs(.58*abs(y-.51)+x-.117);
    float mark=bell(d,.009)+.86*bell(x,.009)*bell(y-.54,.29);
    float pane=(.38*bell(arch,.013)+mark)*smoothstep(.3,.85,crown());
    col=mix(azure*.77,gold()+.3,sat(mark+.48*k));
    opacity=crown()*(veil*.63+pane*.85)*(1.-smoothstep(.32,.5,x));
   `,"glow",2,E),e.flare(`
    pos.xz=polar(id*tau/points-angleRing(1.))*scaleRing(0.)*.957;
    pos.y=.022+crown()*(.94+.24*seed.y)*.52;
    radius=step(id+.5,points)*crown()*vec2(.169,.33);
   `,"col=gold()+.37;opacity=glint(q)+.18*bell(r,.37);",10,E);let o=E+`
 float alive(){return pulse(.36,.88,1.964,2.135);}
 float folded(){return smoothstep(1.55,1.994,p);}
 float armRadius(){return (.579+column*.655)*(.51+.49*rise())*(1.-.836*folded());}
 vec3 orbit(float a,float side,float lane){
    float rad=armRadius()*(1.+lane);
    vec3 at=vec3(polar(a)*rad,0.);
    at.yz=spin(.49+side*1.83)*at.yz;
    at.xy=spin(.61-.99*side)*at.xy;
    at.xz=spin(.065+turn()*.86+.45*side)*at.xz;
    at.y+=axisY();
    return at;
 }
 float comet(float i){return i*2.39996+(2.*mod(i,2.)-1.)*(p*2.8+turn()*1.64+2.8*folded());}
 `;e.strip(2,192,"pos=orbit(uv.x*tau,id,(uv.y-.5)*.182);",`
    float a=st.x*tau;
    float u=st.y;
    float cut=abs(fold(a+.36*turn(),tau/16.));
    float jewel=bell(abs(u-.5)+cut*6.-.36,.081);
    float teeth=bell(fold(a+.36*turn(),tau/96.),.007);
    float rails=bell(abs(u-.5)-.399,.049);
    float segment=smoothstep(.04,.114,abs(fold(a-.6*turn(),tau/4.)));
    col=mix(gold(),azure+.37,id)+.42*jewel;
    opacity=alive()*(segment*(.71*rails+.44*teeth*bell(u-.35,.26)+.064)+.76*jewel);
   `,"glow",4,o),e.strip(8,52,`
     float side=mod(id,2.);
     float a=comet(id)+(1.-uv.x)*(2.03+seed.x)*(1.-side*2.);
     pos=orbit(a,side,(uv.y-.5)*.143*uv.x);
   `,`
     col=mix(gold(),azure+.51,mod(floor(id+.5),2.));
     opacity=alive()*sq(st.x)*(.31+.76*bell(st.y-.5,.16));
   `,"glow",2,o),e.flare(`
    pos=orbit(comet(id),mod(id,2.),0.);
    radius=vec2(.108+.19*sq(seed.y))*alive();
   `,"col=mix(gold(),azure,mod(floor(id+.5),2.))+.88;opacity=glint(q)+.29*bell(r,.3);",8,o);let p=o+`
 vec3 constellation(float group,float u){
    float a=group*tau*.25+.76*turn()+1.21*u;
    float r=(.89+column*.29+.078*sin(4.*a+turn()))*(1.-.86*folded());
    vec3 offset=vec3(polar(a)*r,.0);
    offset.yz=spin(-.09)*offset.yz;
    offset.xz=spin(.57*sin(p*2.51))*offset.xz;
    return offset+vec3(0.,axisY(),0.);
 }
 `;e.strip(4,6,`
    pos=constellation(id,uv.x);
    pos.xy+=polar(id*tau*.25+.76*turn()+1.21*uv.x)*.013*(uv.y-.5);
   `,"col=mix(gold(),azure+.38,step(1.5,id));opacity=.56*alive()*sin(3.14159*st.x);","glow",1,p),e.flare(`
    pos=constellation(floor(id/7.),mod(id,7.)/6.);
    radius=vec2(.036+.11*sq(seed.z))*alive();
   `,"col=mix(gold(),azure+.38,step(13.5,id))+.53;opacity=glint(q)+.2*bell(r,.34);",28,p),e.strip(32,1,`
    float a=mod(id,16.)*tau/16.;
    float b=a+tau/16.;
    float side=mod(id,2.);
    float len=mix(mix(.454,.29,mod(floor(id*.5),2.)),.129,side);
    float next=mix(mix(.454,.29,mod(floor((id+1.)*.5),2.)),.129,1.-side);
    vec2 edge=mix(len*polar(a),next*polar(b),uv.x);
    vec3 at=vec3(edge*uv.y,(1.-uv.y)*.145*(id<16.?1.:-1.));
    at.xy=spin((.26*sin(p*2.2)+.31*turn())*(1.-folded()))*at.xy;
    at.y*=1.135+.61*folded();
    at.x*=1.-.73*folded();
    at.xz=spin(.69*sin(turn()*2.45-.85))*at.xz;
    at.yz=spin(-.41)*at.yz;
    pos=at*pulse(.36,.88,2.088,hit)+vec3(0.,axisY(),0.);
   `,`
     float panel=floor(id+.5);
     float shine=pow(.5+.5*cos(.3927*panel-3.*p),3.);
     float ridge=bell(min(st.x,1.-st.x),.049);
     vec3 facet=mix(vec3(.012,.018,.17),gold()*.77,mod(panel,2.));
     col=mix(facet,pearl,.24*shine+.35*ridge+.82*bell(st.y,.18));
   `,"solid",1,o),e.flare(`
     pos.y=axisY();pos+=vec3(0.,0.,.172)*mat3(modelViewMatrix);
     radius=vec2(.89+column)*(.71+.17*rise()+.636*bell(p-1.961,.061));
   `,`
     float chargeLight=bell(p-1.97,.077);
     col=mix(azure,pearl,bell(r,.248));
     opacity=alive()*( .066*bell(r,.57)+.54*bell(r,.054)+.48*glint(q*1.24)+.67*chargeLight*glint(spin(.785)*q));
   `,1,o),e.strip(52,25,`
    float u=fract(seed.x+p*(.41+.52*seed.z)+.38*charge());
    float x=sat(u-.21*(1.-uv.x));
    float a=id*2.4+2.61*x+turn();
    float d=(.31+seed.y*1.1)*sq(1.-x)+column*.49;
    pos.xz=polar(a)*d;
    pos.y=.03+x*axisY();
    pos.xz+=polar(a+1.57)*(uv.y-.5)*.063*uv.x;
   `,`
    float u=fract(seed.x+p*(.41+.52*seed.z)+.38*charge());
    col=mix(gold(),azure+.24,step(.49,seed.x));
    opacity=alive()*st.x*sq(sin(u*3.14159))*(.58+.55*charge());
   `,"glow",1,o),e.strip(2,64,`
    float a=uv.x*tau;
    float u=uv.y;
    float power=pulse(1.955,2.104,2.23,2.65);
    float rad=column*(.28+id*.81+.76*sq(1.-u)+.34*power)*(1.-.24*u);
    rad*=1.+.17*sin(5.*a+u*5.-p*7.)+.095*sin(7.*a-u*3.+p*4.);
    pos.xz=polar(a)*rad;
    pos.y=.025+u*(1.28+separation+.42*charge()+.83*flash());
   `,`
    float u=st.y;
    float v=grain2(polar(st.x*tau)*12.+vec2(p*1.7,u*2.-p*3.));
    float body=(.008+.187*sq(v))*pulse(.39,1.,2.37,3.45)*rise()*smoothstep(.0,.07,u);
    float streak=pulse(1.986,2.123,2.152,2.469);
    float front=smoothstep(1.-plunge()-.061,1.-plunge()+.033,u);
    float cap=1.-smoothstep(.27+.22*v,.63+.37*v,u);
    col=mix(gold(),azure,id*.88)+streak*.13;
    opacity=cap*(body*(1.-u)+front*streak*(.126+.97*sq(v))*(.6-.36*id));
   `,"glow",10,E),e.disk("pos*=2.56;pos.y=.053;",`
     float d=r*2.56-crest();
     float n=fbm(polar(angle)*5.+r*2.-age()*2.);
     float wave=d+.192*(n-.5);
     float ripples=bell(wave,.029)+.5*bell(wave+.094,.016)+.29*bell(wave+.18,.13);
     float rays=grain2(polar(angle)*43.+r);
     col=mix(gold(),azure+.39,r)+.47*rays;
     opacity=step(hit,p)*(1.-smoothstep(.7,.996,r))*(1.-smoothstep(.17,.79,age()))*(ripples*(.33+.91*n)+bell(r,.396)*flash()*(.16+.75*rays));
   `,1,"glow",E);let d=E+`
   float life(){return (age()-.076*seed.z)/(.43+.55*seed.x);}
   vec3 path(float u){
      float a=id*2.39996+.31*u;
      float d=.086+(.63+1.42*seed.y)*(1.-sq(1.-min(1.,u*.81)));
      float bounce=sat((u-1.)/.31);
      float arc=u<1.?u*(1.-u):.072*bounce*(1.-bounce);
      return vec3(cos(a)*d,.035+(.17+1.58*sq(seed.z))*4.*arc,sin(a)*d);
   }
   vec3 ember(){return mix(gold(),azure+.36,step(.67,seed.y));}
 `;return e.strip(144,10,`
     float u=clamp(life(),.0,1.31);
     float x=max(0.,u-(.076+.116*seed.y)*(1.-uv.x));
     pos=path(x);
     vec3 along=path(x+.006)-pos;
     vec3 across=cross(along,normalize(cameraPosition-pos));
     pos+=across/max(.00001,length(across))*(.009+.029*seed.x)*uv.x*(uv.y-.5);
   `,`
     col=ember();
     opacity=smoothstep(.0,.09,life())*(1.-smoothstep(.32,1.05,life()))*sq(st.x)*.91;
   `,"glow",1,d),e.flare(`
     float u=clamp(life(),.0,1.31);
     pos=path(u);
     radius=vec2(.034+.068*sq(seed.z))*(.84+.64*bell(u-1.,.045));
   `,`
     col=ember()+.48;
     opacity=smoothstep(.0,.064,life())*(1.-smoothstep(.93,1.31,life()))*(glint(q)+.41*bell(r,.3));
   `,144,d),e.flare("pos.y=.184;radius=vec2(2.32,.88)*(.72+.42*flash());",`
     // Fade the lower lobe before the billboard meets the stage.
     col=pearl+gold();
     opacity=flash()*smoothstep(.01,.184,point3.y)*(glint(q)+.55*bell(r,.34));
    `,1,E),e.flare(`
    float u=fract(seed.x+p*(.22+.24*seed.y));
    float a=id*2.4+turn()*1.61;
    pos.xz=polar(a)*(.31+1.42*seed.z);
    pos.y=.032+u*(.35+1.36*seed.y);
    radius=vec2(.026+.116*pow(seed.z,5.))*sin(u*3.14159);
   `,`
    col=mix(gold(),azure+.49,step(.71,seed.x))+.36;
    opacity=pulse(.13,.55,3.15,3.98)*(glint(q)+.31*bell(r,.26));
   `,148,E),e.strip(56,5,`
    float u=sat((age()-.034*seed.y)/(.19+.23*seed.z));
    float d=(.74+seed.x*1.68)*(1.-sq(1.-u))*(.09+.91*uv.x);
    float a=id*2.4+.085*u;
    pos.xz=polar(a)*d;
    pos.y=.076+(.052+.64*sq(seed.z))*d+(.017+.061*seed.x)*(uv.y-.5)*sin(uv.x*3.14159)*(1.-u);
    st.y=u;
   `,`
    col=mix(gold(),azure,step(.59,seed.y))+.31;
    opacity=smoothstep(.0,.067,st.y)*(1.-smoothstep(.34,.97,st.y))*st.x;
   `,"glow",1,E),e.finish()}var pe={slug:"astral-seal",category:"vfx",title:{zh:"\u661F\u8F68\u9B54\u6CD5\u9635",en:"Astral Seal"},summary:{zh:"\u661F\u8292\u3001\u523B\u5EA6\u548C\u5F27\u5F62\u7B26\u6587\u5206\u5C42\u53CD\u8F6C\uFF0C\u9635\u5FC3\u5347\u8D77\u4E00\u675F\u91D1\u8272\u5149\u67F1\u3002",en:"Star polygons, ticks and arc glyphs counter-rotate on separate planes beneath a golden pillar."},aliases:{zh:["\u9B54\u6CD5","\u7B26\u6587","\u6CD5\u9635","\u5143\u7D20\u7279\u6548"],en:["spell","astral seal","Elemental VFX"]},terms:["uv-mapping","particle-system"],controls:[{key:"points",type:"range",label:{zh:"\u661F\u8292\u89D2\u6570",en:"Star points"},default:7,min:5,max:10,step:1},{key:"separation",type:"range",label:{zh:"\u9635\u5C42\u95F4\u8DDD",en:"Layer spacing"},default:.24,min:.06,max:.38,step:.01},{key:"spinRate",type:"range",label:{zh:"\u9635\u7EB9\u8F6C\u901F",en:"Glyph speed"},default:.45,min:.05,max:1.5,step:.05},{key:"column",type:"range",label:{zh:"\u5149\u67F1\u534A\u5F84",en:"Beam radius"},default:.18,min:.04,max:.36,step:.01},{key:"tint",type:"color",label:{zh:"\u4E3B\u8272",en:"Main color"},default:"#ffa835"},{key:"playRate",type:"range",label:{zh:"\u64AD\u653E\u500D\u7387",en:"Playback rate"},default:1,min:.1,max:1.5,step:.05}],elemental:{peak:1.24,model:!1}};import*as fe from"three";var I=`
 float tip(){return smoothstep(.213,.393,p);}
 float strike(){return bell(p-.404,.061);}
 float charge(){return pulse(.28,.48,1.58,2.15)*(1.+.23*strike()+.17*bell(p-.911,.07));}
 float brokenLine(float x,float scale,float key){
    float u=x*scale;
    return mix(hash(vec2(floor(u),key)),hash(vec2(floor(u)+1.,key)),fract(u))-.5;
 }
 vec2 axis(float x){
    float u=x*2.-1.;
    float span=min(2.026,1.166/max(.01,abs(sin(radians(angleDeg)))));
    return vec2(u*span,(.18+.084*u)*(1.-u*u)-.022);
 }
 vec2 lip(float x,float signY){
    float envelope=max(0.,4.*x*(1.-x));
    float local=smoothstep(.238+.168*x,.358+.168*x,p)*(1.-smoothstep(1.56+.37*envelope,1.99+.15*envelope,p));
    float tension=1.+.39*bell(p-.39-.164*x,.083)+.15*bell(p-.908,.095)+.046*sin(17.*x-p*6.);
    float breakage=.21*brokenLine(x,19.,6.+signY)+.12*brokenLine(x,46.,12.+signY)+.054*brokenLine(x,103.,9.);
    float width=opening*pow(envelope,.84)*(1.35-.65*(x-.42))*local*tension;
    return axis(x)+vec2(0.,signY*width*(1.+breakage)+.032*brokenLine(x,26.,23.)*local*envelope);
 }
 vec3 pose(vec2 xy,float z){return vec3(spin(radians(angleDeg))*xy,z);}
 vec3 edgeHue(float s){return s>0.?mix(tint*1.91,vec3(.11,.46,1.75),.53):tint*1.87+vec3(.49,.012,.21);}
`,Re=`
 varying vec2 localEye;
 float dustLayer(vec2 v,float scale,float key){
   vec2 q=v*scale;
   vec2 cell=floor(q);
   float k=hash(cell+key);
   vec2 delta=fract(q)-(.16+.68*vec2(hash(cell+3.57),hash(cell+18.29)));
   float size=mix(.042,.123,sq(k));
   return step(1.-.29*stars,k)*bell(length(delta),size)*(.66+.33*sin(43.*k+p*4.+key));
 }
`;function de(T){let e=Y(T,{duration:2.8,frame:[4.3,2.45,.6],floor:-1.25,view:[.18,.14,1],extent:1.9,fields:["angleDeg","opening","fork","stars"]}),o=e.strip(1,212,`
 float x=uv.x*tip();
 vec2 v=mix(lip(x,-1.),lip(x,1.),uv.y);
 pos=pose(v,0.);
 vec3 eye=inverse(modelViewMatrix)[3].xyz;
 localEye=spin(-radians(angleDeg))*(pos.xy-eye.xy)/max(1.2,abs(eye.z));
 `,`
 vec2 q=spin(-radians(angleDeg))*point3.xy;
 vec2 farSky=q+localEye*.63;
 vec2 gas=farSky*vec2(1.72,3.52)+vec2(-.18*p,.13*p);
 float wisps=fbm(gas+1.15*fbm(gas*1.6));
 float filaments=fbm(3.8*gas+wisps*3.);
 float mist=smoothstep(.28,.84,wisps+.39*(filaments-.5));
 float band=bell(farSky.y-.14-.16*sin(farSky.x*2.4)-.24*(filaments-.5),.195);
 col=vec3(.002,.001,.014)+mix(vec3(.018,.18,.98),tint*1.42,smoothstep(-1.,.66,q.x))*mist*(.17+.9*band);
 col+=vec3(.84,.009,.29)*sq(filaments)*band*mist;
 col+=vec3(.86,.85,1.55)*(dustLayer(farSky,17.,1.3)+.53*dustLayer(q+.32*localEye,38.,5.1));
 vec2 orb=q+.21*localEye-vec2(-.28,.157);
 float d=length(orb)-.172;
 // Stretch an outer arc of stars around the eclipse. The inner void stays
 // opaque and the bright arcs travel at a different speed from the cut.
 float orbit=atan(orb.y,orb.x+.0001);
 float spiral=sin(orb.y*18.+orbit*4.-p*4.2+.8*filaments);
 float fringe=bell(d-.034-.008*spiral,.006)*(.4+.6*sq(spiral));
 float light=.54+.44*dot(normalize(orb+.0001),vec2(-.75,.66));
 float corona=fbm(normalize(orb+.0001)*5.+p*.35);
 col+=tint*(.81+2.2*corona)*light*bell(d,.072);
 col=mix(vec3(.002,.0005,.012)+tint*.054*bell(d,.065),col,smoothstep(-.005,.005,d));
 col+=(tint*2.+vec3(1.27,.57,1.3)*light)*bell(d,.009)*(.2+1.35*light);
 vec2 flow=spin(.24)*orb;
 flow.y+=.013*sin(flow.x*12.+p*1.5)*smoothstep(.13,.34,abs(flow.x));
 float disc=length(flow*vec2(.61,3.8));
 float ray=bell(disc-.265,.046)*smoothstep(-.027,.016,-flow.y);
 col+=(tint*2.2+vec3(.32,.34,.9))*ray*(.32+.88*filaments);
 col+=vec3(.22,.53,1.14)*bell(disc-.326,.012)*smoothstep(.0,.012,d)*.57;
 col+=vec3(.84,.49,.97)*bell(d,.019)*bell(length(orb-vec2(-.124,.118)),.078);
 col+=vec3(.15,.51,1.27)*fringe*(.61+light);
 col+=vec3(.94,.297,.19)*bell(d-.012,.024)*pow(.5+.5*spiral,4.);
 vec2 warp=orb*(.038/max(.032,dot(orb,orb)));
 col+=vec3(.34,.52,1.4)*dustLayer(farSky-warp,31.,7.1)*smoothstep(.006,.107,d);
 col+=dustLayer(q+localEye*.09+vec2(.11*p,0.),11.,8.5)*vec3(.69,.43,1.41);
 col+=tint*(.26+.45*filaments)*pow(abs(2.*st.y-1.),7.);
 opacity=pulse(.235,.35,2.08,2.16);
 `,"glass",1,I+Re),p=e.strip(2,156,`
 float s=id*2.-1.;
 float x=uv.x*tip();
 vec2 v=lip(x,s);
 v.y+=s*uv.y*(.09+.51*sin(3.14159*x))*charge();
 pos=pose(v,-.019);
 `,`
 float wind=fbm(vec2(st.x*9.-p*3.,st.y*2.4+id));
 float veil=fbm(vec2(st.x*12.-p*4.,st.y*5.+wind*2.));
 col=edgeHue(id*2.-1.)*.88;
 opacity=charge()*sq(1.-st.y)*sin(3.14159*st.x)*(.13+.68*smoothstep(.46,.75,veil))*(.75+.34*strike());
 `,"glow",2,I),d=e.strip(2,212,`
 float s=id*2.-1.;
 float x=uv.x*tip();
 vec2 v=lip(x,s);
 float w=.145*pow(max(0.,sin(x*3.14159)),.46);
 v.y+=s*(uv.y-.5)*w;
 pos=pose(v,.004);
 `,`
 float energy=pulse(.22,.36,1.94,2.17);
 float k=fbm(vec2(42.*st.x-p*3.,id));
 float f=st.y-.5;
 float core=bell(f,.036+.056*k);
 float hot=bell(st.x-fract(.31+p*1.7),.125);
 col=edgeHue(2.*id-1.)*(.8+hot)+vec3(1.79,1.47,1.88)*core;
 opacity=energy*(core+bell(f,.28)*(.13+.26*k)+.28*bell(f-.17,.047)*smoothstep(.37,.64,k));
 `,"glow",1,I),l=e.strip(9,72,`
 float a=uv.x;
 float s=mod(id,2.)*2.-1.;
 float x=(seed.x*.55+a*(.18+.25*seed.z)+.033*(1.+sin(p*4.8+id*1.7)))*tip();
 float fade=sin(a*3.14159);
 float bow=sin(x*3.14159);
 vec2 v=axis(x);
 float offset=abs(lip(x,s).y-v.y);
 v.y+=s*(offset*(.93+.16*seed.z)+bow*fade*(.046+.27*seed.y)*charge()+.012*bow);
 v.y+=s*(uv.y-.5)*(.008+.019*sq(seed.y))*fade;
 pos=pose(v,.045+.15*bow*fade*seed.z);
 `,`
 float scratch=grain2(vec2(st.x*24.-p*6.,id*3.+st.y));
 col=edgeHue(mod(id,2.)*2.-1.)+vec3(.41,.38,.74)*st.x;
 opacity=charge()*sin(3.14159*st.x)*(.21+.46*scratch)*bell(st.y-.47,.31);
 `,"glow",1,I),v=e.strip(36,64,`
 float key=floor(id/3.);
 float branch=mod(id,3.);
 float s=mod(key,2.)*2.-1.;
 float clock=p*5.1+key*.311;
 float epoch=floor(clock);
 float tick=fract(clock);
 float start=.08+.84*(floor(key*.5)+hash(vec2(key,17.)))/6.;
 float strength=hash(vec2(key,epoch+63.));
 float surge=bell(p-.937,.099)+.62*bell(p-.527,.08)+.6*bell(p-1.553,.106);
 float root=branch==0.?0.:(branch==1.?.3125:.609375);
 float u=uv.x;
 float along=mix(u,root,step(.5,branch));
 float lane=key*19.+epoch;
 vec2 dir=normalize(vec2(hash(vec2(key,5.))-.34+.35*(strength-.5),s*(.59+.24*hash(vec2(key,18.)))));
 float reach=fork*(.55+.62*hash(vec2(key,35.)))*(.73+.28*strength+.27*surge);
 float jitter=riftNoise(along,lane);
 vec2 offset=dir*along+vec2(-dir.y,dir.x)*jitter;
 vec2 lateral=vec2(-dir.y,dir.x);
 if(branch>0.){
   vec2 b=spin(branch==1.?.83:-.99)*dir;
   lateral=vec2(-b.y,b.x);
   offset+=(b*u+lateral*riftNoise(u,lane+73.))*(branch==1.?.47:.31);
 }
 float channel=pow(sin(3.14159*start),.67)*pulse(.248+.151*start,.376+.17*start,1.52,2.129);
 float extension=max(.83*surge,1.-pow(1.-sat(tick*5.7),3.));
 vec2 v=lip(start,s)+offset*reach*channel;
 float width=(branch==0.?.11:.056)*(1.-.74*u)*(.74+.49*strength+.31*surge);
 v+=lateral*width*(uv.y-.5);
 pos=pose(v,.022+(.11*hash(vec2(lane,key))-.04)*(along+step(.5,branch)*u*.23)*channel);
 discharge=channel*(.28+.89*strength)*(.39+.82*bell(tick-.18,.33)+.46*bell(tick-.724,.09)+.5*surge);
 discharge*=smoothstep(-1.24,-1.02,pos.y)*(1.-smoothstep(extension,extension+.13,along+step(.5,branch)*u*.35));
 `,`
 float x=st.y-.5;
 float core=bell(x,.115);
 col=mix(tint*2.24,vec3(.23,.48,1.85),mod(floor(id/3.),2.)*.58)+vec3(1.81,1.55,2.)*core;
 opacity=discharge*(core+.35*bell(x,.36))*(1.-st.x*st.x);
 `,"glow",1,I+`
 varying float discharge;
 float riftNoise(float u,float key){
   float rough=.33*brokenLine(u,5.,key)+.128*brokenLine(u,13.,key+4.)
              +.059*brokenLine(u,28.,key+9.)+.019*brokenLine(u,58.,key+6.);
   return rough*smoothstep(0.,.13,u);
 }
 `),B=e.layer(new fe.OctahedronGeometry(1),`
 float s=mod(id,2.)*2.-1.;
 float x=.092+.786*seed.x;
 float age=sat((p-.269-x*.165)*(.446+.284*seed.y));
 float push=1.-pow(1.-age,4.);
 float pull=smoothstep(1.39,2.12,p);
 float lift=push*(1.-pull);
 vec2 v=lip(mix(x,.44,pull*.68),s)+vec2(.47*lift,s*(.13+.74*seed.y)*lift);
 v.y+=.064*sin(id+p*3.)*lift;
 float size=(.017+.068*pow(seed.z,3.))*sin(pow(age,.72)*3.14159)*(1.-pull);
 pos*=vec3(1.58,.48,.36)*size;
 pos.yz=spin(id+age*6.)*pos.yz;
 pos.xz=spin(age*(6.+seed.x*3.)+id)*pos.xz;
 pos.xy=spin(-.67+1.45*seed.y+age*2.)*pos.xy;
 pos=pose(v+pos.xy,pos.z+(.12+.61*seed.z)*lift);
 `,`
 vec3 n=normalize(cross(dFdx(point3),dFdy(point3)));
 float spec=sq(abs(dot(n,normalize(vec3(-.38,.83,.41)))));
 col=vec3(.009,.003,.031)+tint*(.019+.58*spec)+vec3(.31,.69,1.41)*pow(spec,6.);
 col+=tint*(strike()+.74*bell(p-.92,.105));
 `,"solid",56,I),k=e.flare(`
 float side=mod(id,2.)*2.-1.;
 float x=.04+.9*seed.x;
 float age=sat((p-.26-.16*x-.16*seed.z)*(.372+.32*seed.y));
 float burst=1.-pow(1.-age,3.);
 float pull=smoothstep(1.35+seed.z*.36,2.136,p);
 float k=burst*(1.-pull);
 vec2 offset=vec2((seed.y-.32)*1.4,side*(.1+.98*seed.z))*k;
 vec2 v=lip(mix(x,.44,pull*.78),side)+offset;
 v.y+=.14*k*sin(4.*p+id);
 pos=pose(v,.04+.82*seed.y*k);
 radius=vec2(.018+.097*pow(seed.y,10.))*step(seed.z,stars)*sin(sqrt(age)*3.14159);
 `,`
 col=mix(tint*2.34,vec3(.48,.86,1.87),seed.y)+.61;
 opacity=(glint(spin(.3+id*.42)*q)+.22*bell(r,.39))*pulse(.28,.42,1.88,2.18)*(.61+.39*cos(p*8.+id));
 `,216,I),L=e.strip(2,120,`
 float x=uv.x;
 float head=id==0.?tip():1.-smoothstep(1.974,2.222,p);
 float k=id==0.?head:1.-head;
 x=id==0.?x*k:1.-x*k;
 float w=sin(uv.x*3.14159)*(.12+.49*sq(uv.x));
 vec2 v=axis(x);
 v.y+=w*(uv.y-.5)+.083*sin(3.14159*x)*(1.-k);
 pos=pose(v,.132);
 `,`
 float f=abs(st.y-.5);
 float intensity=id==0.?pulse(.211,.288,.394,.541):pulse(1.996,2.114,2.217,2.43)*.73;
 col=tint*2.91+vec3(1.7,1.6,2.)*bell(f,.142);
 opacity=intensity*(bell(f,.106)+.62*bell(f,.27))*(1.-smoothstep(.29,.5,f));
 `,"glow",2,I),h=e.flare(`
 float x=id<.5?tip():1.-smoothstep(1.974,2.222,p);
 pos=pose(axis(x),.157);
 radius=vec2(id<.5?.55+.29*strike():.45);
 `,`
 float light=id<.5?pulse(.03,.188,.426,.622):pulse(2.008,2.119,2.219,2.46);
 col=tint*2.62+vec3(1.9,1.4,2.)*bell(r,.144);
 opacity=light*(.41*bell(r,.34)+glint(spin(-radians(angleDeg))*q));
 `,2,I),R=e.strip(8,96,`
 float s=mod(id,2.)*2.-1.;
 float delay=.351+.043*floor(mod(id,4.)*.5)+.495*step(4.,id);
 float age=sat((p-delay)*2.39);
 float u=uv.x;
 float x=.035+.85*u+.11*age;
 float bow=pow(max(0.,sin(3.14159*u)),.79);
 float expansion=(1.-sq(1.-age))*(.41+.29*seed.x);
 vec2 v=axis(x);
 v.y+=s*bow*(expansion+opening*.78+.058*sin(x*7.+age*3.+id));
 v.y+=s*bow*(uv.y-.5)*(.08+.12*age);
 pos=pose(v,.055+.23*age*bow);
 envelope=sin(3.14159*sqrt(age))*bow;
 `,`
 float dust=fbm(vec2(st.x*8.-p*3.,id+st.y));
 float f=st.y-.58;
 col=edgeHue(mod(id,2.)*2.-1.)+vec3(.34,.48,1.12)*bell(f,.12);
 opacity=envelope*(.18*bell(f,.27)+.67*bell(f,.047))*smoothstep(.24,.62,dust);
 `,"glow",1,I+"varying float envelope;"),w=e.strip(35,5,`
 float age=sat((p-seed.x*.107)*6.7);
 float d=(1.-age)*(.24+.63*seed.z);
 vec2 v=axis(0.)+polar(id*2.4+age*.48)*(d+.11*uv.x);
 v+=polar(id*2.4+age*.48+1.57)*(.009+.014*seed.y)*(uv.y-.5)*(1.-uv.x);
 pos=pose(v,.078);
 envelope=sin(3.14159*age);
 `,`
 col=tint*2.1+vec3(.41,.44,.81);
 opacity=envelope*(1.-st.x)*smoothstep(-1.24,-1.07,point3.y);
 `,"glow",1,I+"varying float envelope;"),V=e.strip(104,8,`
 float closing=step(68.,id);
 float start=closing>.5?2.062:.305;
 float age=sat((p-start-.133*seed.x)*(1.66+.87*seed.y));
 float s=mod(id,2.)*2.-1.;
 float x=closing>.5?1.-seed.x:seed.x;
 vec2 dir=normalize(vec2(1.-2.*closing,(seed.y-.47)*2.63));
 float travel=(1.-sq(1.-age))*(.38+.93*seed.z);
 vec2 trail=dir*(travel-.242*uv.x*sin(3.14159*age));
 vec2 v=lip(x,s)+trail;
 v+=vec2(-dir.y,dir.x)*(.007+.022*sq(seed.z))*(uv.y-.5)*(1.-uv.x);
 pos=pose(v,.126+age*seed.y*.55);
 `,`
 float t0=id>=68.?2.062:.305;
 float age=sat((p-t0-.133*seed.x)*(1.66+.87*seed.y));
 col=edgeHue(mod(id,2.)*2.-1.)+.77;
 opacity=(1.-st.x)*sin(3.14159*sqrt(age))*bell(st.y-.5,.39);
 `,"glow",1,I),A=e.finish();return{...A,update(q){A.update(q);let f=q%A.timeline.duration;o.visible=p.visible=d.visible=l.visible=f>.21&&f<2.18,v.visible=B.visible=k.visible=f>.245&&f<2.18,h.visible=L.visible=f<.71||f>1.97,R.visible=f>.35&&f<1.31,w.visible=f<.26,V.visible=f>.305&&f<1.06||f>2.062}}}var ue={slug:"rift-strike",category:"vfx",title:{zh:"\u6B21\u5143\u96F7\u65A9",en:"Lightning Rift"},summary:{zh:"\u4E00\u9053\u503E\u659C\u7684\u7D2B\u7535\u6495\u5F00\u661F\u7A7A\uFF0C\u88C2\u53E3\u4E24\u4FA7\u7684\u5206\u53C9\u7535\u5F27\u5148\u4EAE\u8D77\uFF0C\u518D\u5411\u4E2D\u5FC3\u6536\u62E2\u3002",en:"A violet cut opens onto a field of stars. Forks of lightning trace its edges as the gap closes."},aliases:{zh:["\u65A9\u51FB","\u95EA\u7535","\u88C2\u9699","\u5143\u7D20\u7279\u6548"],en:["slash","rift strike","Elemental VFX"]},terms:["particle-system"],controls:[{key:"angleDeg",type:"range",label:{zh:"\u65A9\u5207\u89D2\u5EA6",en:"Cut angle"},default:24,min:-45,max:45,step:1},{key:"opening",type:"range",label:{zh:"\u88C2\u9699\u5BBD\u5EA6",en:"Aperture"},default:.23,min:.05,max:.42,step:.01},{key:"fork",type:"range",label:{zh:"\u7535\u5F27\u632F\u5E45",en:"Arc reach"},default:1,min:.15,max:1.6,step:.05},{key:"stars",type:"range",label:{zh:"\u661F\u5C51\u5BC6\u5EA6",en:"Stardust"},default:.7,min:.05,max:1,step:.05},{key:"tint",type:"color",label:{zh:"\u4E3B\u8272",en:"Main color"},default:"#a15aff"},{key:"playRate",type:"range",label:{zh:"\u64AD\u653E\u500D\u7387",en:"Playback rate"},default:1,min:.1,max:1.5,step:.05}],elemental:{peak:.93,model:!1}};import*as j from"three";function Ve(){let T=new j.IcosahedronGeometry(1,2),e=T.getAttribute("position"),o=new Map,p=4711,d=()=>(p=Math.imul(1664525,p)+1013904223>>>0)/4294967296;for(let h=0;h<e.count;h+=3){let R=[0,1,2].map(V=>{let A=new j.Vector3().fromBufferAttribute(e,h+V),q=A.toArray().map(O=>Math.round(O*1e3)).join(","),f=o.get(q);return f||(A.add(new j.Vector3(d()-.5,d()-.5,d()-.5).multiplyScalar(.237)).normalize(),f={axis:A,corners:[]},o.set(q,f)),f}),w=new j.Vector3;for(let{axis:V}of R)w.add(V);w.setLength(.97+.08*d());for(let{corners:V}of R)V.push(w)}T.dispose();let l=[],v=[],B=[];for(let{axis:h,corners:R}of o.values()){let i=function(t,s){l.push(t.x,t.y,t.z),v.push(h.x,h.y,h.z),B.push(s,O)};var L=i;let w=new j.Vector3().crossVectors(h,R[0]).normalize(),V=new j.Vector3().crossVectors(h,w),A=t=>Math.atan2(t.dot(V),t.dot(w));R.sort((t,s)=>A(t)-A(s));let q=.996+.18*d(),f=.005+.063*d(),O=d(),n=R.flatMap((t,s)=>{let m=R[(s+1)%R.length],z=t.clone().lerp(m,.5),b=Math.sin(z.x*319+z.z*486);return z.addScaledVector(new j.Vector3().crossVectors(z,m.clone().sub(t)),b*.19*Math.sign(t.y-m.y)),[t,z]}),c=h.clone().multiplyScalar(q+.036),y=h.clone().multiplyScalar(.71),M=n.map(t=>t.clone().lerp(h,f).setLength(.952)),u=n.map(t=>t.clone().lerp(h,f+.012+.15*d()).setLength(q+(.5-d())*.095));for(let t=0;t<n.length;t++){let s=(t+1)%n.length;i(c,0),i(u[t],.22),i(u[s],.22),i(u[t],.22),i(M[t],1),i(M[s],1),i(u[t],.22),i(M[s],1),i(u[s],.22),i(y,.06),i(M[s],.66),i(M[t],.66)}}let k=new j.BufferGeometry;return k.setAttribute("position",new j.Float32BufferAttribute(l,3)),k.setAttribute("pivot",new j.Float32BufferAttribute(v,3)),k.setAttribute("uv",new j.Float32BufferAttribute(B,2)),k}var Q=`
 float pitRadius(){return 1.66*mass+.2*shock;}
 float blastRadius(){return .92*shock+mass;}
`,me=`
 #ifdef IS_VERTEX
 vec3 groundProjection(vec3 v){
   vec3 eye=inverse(modelViewMatrix)[3].xyz;
   if(v.y>=.028 || eye.y<=.03) return v;
   float surface=.005+.023*exp(4.*(v.y-.028));
   return v+(eye-v)*((surface-v.y)/(eye.y-v.y));
 }
 #endif

 // Spokes wander as they cross staggered rings of broken strata.
 vec3 fractures(vec2 q){
   float r=length(q);
   float a=atan(q.y,q.x+.00001)/tau;
   float drift=.56*grain2(q*3.7)+.21*grain2(q*10.)+.09*grain2(q*21.);
   float outer=smoothstep(.78,1.26,r);
   float spoke=15.*a+.86*drift+(.27-.19*outer)*sin(8.*r+2.1*drift);
   float sector=floor(spoke+.06);
   float block=mix(hash(vec2(mod(sector-1.,15.),18.)),hash(vec2(mod(sector,15.),18.)),
                   smoothstep(-.06,.06,spoke-sector));
   float ring=r*4.32+.44*drift+.64*block;
   return vec3(abs(fract(vec2(spoke,ring)+.5)-.5),block);
 }
 float excavation(vec2 q){
   float r=length(q);
   float relief=grain2(q*3.5)-.5;
   float rough=grain2(q*13.)-.5;
   float edge=r+(.14*relief+.051*rough)*smoothstep(.21,.9,r);
   vec3 cut=fractures(q);
   float t=p-1.002-.124*r;
   float open=smoothstep(.0,.124,t);
   float slump=smoothstep(.2,.59,t+.14*cut.z);
   float depth=pitDepth*(1.+.16*(1.-slump));
   float wall=smoothstep(.22,.984,edge);
   float basin=-depth*(1.-wall);
   float lip=bell(edge-1.01,.154)*(.024+.123*sq(cut.z)+.043*relief);
   float heave=1.+.94*bell(t-.143,.086);
   float blockMask=smoothstep(.26,.68,r)*(1.-smoothstep(1.,1.43,r));
   float ledge=.076*(cut.z-.48)+.061*rough+.05*relief;
   ledge+=.047*(.5-cut.y)*sin(43.*cut.z);
   float split=.041*bell(cut.x,.094)+.031*bell(cut.y,.105);
   return open*(basin+lip*heave+blockMask*(ledge-split));
 }
`,W=`
 float sinceHit(){return max(p-.98,0.);}
 vec3 path(float u){
   return vec3(-2.05*u,mass*1.1+u*(4.92-2.36*u)+1.4*smoothstep(.66,1.,u),0.);
 }
 vec3 center(){return path(max(0.,1.-p/.98))-vec3(0.,mass*1.28*smoothstep(.98,1.105,p),0.);}
 vec3 roll(vec3 v){
   float clock=min(p,1.);
   v.xy=spin(-clock*2.8)*v.xy;
   v.yz=spin(clock*1.56)*v.yz;
   return v;
 }`;function ve(T){let e=Y(T,{duration:3.2,frame:[3.85,2.44,2.46],view:[.31,.4,1],extent:3,fields:["mass","tail","shock","pitDepth","ejecta"]}),o=e.layer(new j.IcosahedronGeometry(1,5),`
 pos=pos*mass*.946+center()-vec3(0.,mass*smoothstep(1.05,1.23,p),0.);`,`
 if(point3.y<.005)discard;
 col=tint*3.9+vec3(1.6,.76,.085);
 `,"solid",1,W),p=e.layer(Ve(),`
 stone=position;
 vec3 axis=roll(pivot);
 vec3 hub=axis*.95;
 vec3 offset=roll(position)-hub;
 float age=max(0.,sinceHit()-.046-.036*st.y);
 vec2 dir=normalize(axis.xz+vec2(.24,.001));
 float scatter=hash(pivot.xy*43.+14.);
 float lift=(.18+1.32*sq(scatter))*ejecta;
 float gravity=13.;
 float speed=sqrt(2.*gravity*lift);
 float start=max(.065,mass*(.67+hub.y));
 float hit=(speed+sqrt(speed*speed+2.*gravity*(start-.06)))/gravity;
 float bounce=clamp(age-hit,0.,.23);
 float travel=min(age,hit)+bounce*.49;
 offset.xy=spin(travel*(st.y-.45)*18.)*offset.xy;
 offset.yz=spin(travel*(3.+6.*st.y))*offset.yz;
 pos=center()+mass*hub;
 float u=min(age/hit,1.);
 float slide=1.-sq(1.-bounce/.23);
 float travelXZ=1.-pow(1.-u,2.38)+.075*slide;
 pos.xz+=dir*blastRadius()*(.19+.63*hash(pivot.xz*39.))*travelXZ;
 float h=age<hit?start+age*(speed-.5*gravity*age):.06+7.*bounce*(.23-bounce);
 pos.y=mix(pos.y,h,smoothstep(0.,.066,age));
 // Small pieces spall early and cool faster than intact blocks.
 float intact=smoothstep(.38,.87,st.y);
 float slip=smoothstep(hit+.035,hit+.47,age)*(1.-smoothstep(.69,.99,length(pos.xz)/pitRadius()));
 pos.xz*=1.-.32*slip;
 offset.xy=spin(slip*3.8)*offset.xy;
 float bedY=age>hit-.17?pitRadius()*excavation(pos.xz/pitRadius()):0.;
 pos.y+=bedY*smoothstep(hit-.17,hit,age);
 pos+=mass*offset*mix(1.,.29+.76*intact,smoothstep(.012,.19,age));
 pos.y-=.045*(1.-intact)*smoothstep(hit,hit+.14,age);
 pos.y-=.42*smoothstep(2.41+.28*st.y,3.13,p);
 rockY=pos.y;
 if(age>0.) pos=groundProjection(pos);
 `,`
 if(point3.y<.003 || (rockY<0. && length(point3.xz)>1.05*pitRadius()))discard;
 vec3 n=normalize(cross(dFdx(point3),dFdy(point3)));
 vec2 coord=vec2(stone.x+.61*stone.z,stone.y-.54*stone.z);
 float rough=fbm(coord*14.)+.36*fbm(stone.zy*31.+stone.x*12.)+.19*grain2(stone.xz*76.+stone.y*43.);
 float vein=bell(rough-.834,.026)*smoothstep(.49,.72,grain2(coord*7.));
 float facing=dot(n,normalize(vec3(-.6,.83,.28)));
 float heat=exp(-sinceHit()*(2.64+1.72*(1.-st.y)));
 float rim=sq(1.-abs(dot(n,normalize(cameraPosition-point3))));
 float seam=smoothstep(.22,.95,st.x+(rough-.78)*.81+.096*st.y);
 float crust=smoothstep(.57,.97,rough);
 float edge=seam+vein*.77+(.11+.19*crust)*rim+.18*pow(max(0.,-n.y),3.);
 col=vec3(.077,.066,.082)*(.21+crust*.61)*(.48+.52*facing)
    +tint*heat*(.009+edge*(.46+1.23*st.y)+crust*.062)
    +vec3(1.,.48,.06)*pow(seam,4.)*heat*heat;
 float scaleEdge=bell(rough-.645,.039)*rim;
 float pulseHeat=.67+.33*sin(14.*p+coord.x*9.+rough*7.);
 col+=vec3(.29,.44,.77)*(.089*rim+.23*scaleEdge)*(1.-seam);
 col+=vec3(1.32,.29,.006)*vein*heat*pulseHeat;
 `,"solid",1,W+Q+me+`
 #ifdef IS_VERTEX
 attribute vec3 pivot;
 #endif
 varying vec3 stone;
 varying float rockY;
 `),d=W+`
 varying float limb;
 #ifdef IS_VERTEX
 float shellLight(vec3 v){
   vec3 origin=center();
   vec3 sight=normalize(cameraPosition-origin);
   float radius=length(cross(v-origin,sight))/mass;
   return mix(.08,1.,smoothstep(.82,1.19,radius));
 }
 #endif
 `,l=e.strip(16,45,`
 float x=uv.x;
 float a=id*2.4+.41*sin(6.*x-p*9.+id);
 float span=tail*x*(.71+.72*seed.y);
 vec3 prior=path(max(0.,1.-p/.98)+span*.235);
 float width=(.67+.48*seed.z+(uv.y-.5)*.84)*(1.-pow(x,1.34));
 vec3 radial=vec3(cos(a),.5*cos(a),sin(a));
 pos=prior+radial*mass*width;
 pos.x+=.13*x*sin(12.*x-12.*p+id);
 pos.y-=smoothstep(.98,1.16,p)*(mass+span);
 limb=shellLight(pos);
 `,`
 if(point3.y<.01)discard;
 float k=fbm(vec2(st.x*4.-p*6.,st.y*4.+id));
 float fire=1.-abs(2.*st.y-1.)+.97*(k-.53)-.68*st.x;
 col=tint*(1.7+.82*k)+vec3(1.,.48,.07)*smoothstep(.23,.86,fire)*(1.-st.x);
 opacity=limb*smoothstep(.02,.51,fire)*(1.-st.x)*pulse(0.,.3,.983,1.15)*sin(3.14159*st.y)*smoothstep(.0,.17,st.x);
 `,"glow",5,d),v=e.strip(9,60,`
 float u=uv.x;
 float angle=u*2.23;
 float flow=sin(p*7.+u*9.+id);
 vec2 azimuth=polar(id*2.4+u*(.32*flow+.46*seed.z));
 vec3 normalBow=vec3(azimuth.x*sin(angle),-cos(angle),azimuth.y*sin(angle));
 normalBow.xy=spin(.4)*normalBow.xy;
 float r=mass*(1.17+seed.y*.24+(.34*(uv.y-.5)+.11*flow)*sin(3.14159*u));
 pos=center()+r*normalBow+vec3(spin(.4)*vec2(0.,u*u*tail*.65),0.);
 pos.y=max(.008,pos.y);
 limb=shellLight(pos);
 `,`
 float k=fbm(vec2(st.x*7.-p*5.,id+st.y*3.));
 col=tint*2.17+vec3(1.3,.7,.15)*sq(1.-st.x);
 opacity=limb*sin(st.y*3.14159)*smoothstep(.19,.62,k)*(1.-st.x*st.x)*pulse(0.,.39,.98,1.14);
 `,"glow",3,d),B=e.disk("pos*=blastRadius()/.89;pos.y=.016;",`
 float charge=smoothstep(.22,.98,p);
 float s=.89-.23*(1.-charge);
 float line=bell(r-.89,.008)+.34*bell(r-.89,.055);
 float mark=abs(fract(angle*6./tau+.5)-.5);
 float notch=bell(r-s+.34*mark,.009)*(1.-smoothstep(.0,.19,mark));
 col=tint*2.2+vec3(.72,.26,.02)*charge*notch;
 opacity=pulse(.12,.7,.98,1.07)*(.41*line+.75*notch+.42*bell(r,.49)*charge+.16*bell(r-s,.03))*(1.-smoothstep(.9,1.,r));
 `,1,"glow",Q),k=e.layer(new j.PlaneGeometry(2,2,154,154),`
 vec2 q=position.xy*1.86;
 float radius=pitRadius();
 bed=vec3(q.x,excavation(q),q.y);
 pos=groundProjection(bed*radius);
 `,`
 vec2 q=bed.xz;
 float r=length(q);
 vec3 n=normalize(cross(dFdx(bed),dFdy(bed)));
 float aperture=length(point3.xz)/pitRadius();
 if(bed.y<-.006 && (aperture>1.062 || point3.y<0.))discard;
 if(r>1.86)discard;
 vec3 cut=fractures(q);
 float grain=fbm(q*17.+bed.y*7.);
 float rough=fbm(vec2(q.x+.6*q.y,bed.y)*26.);
 float field=fbm(q*4.3);
 float rim=r+.26*(field-.5)+.11*(grain-.5);
 float depth=sat(-bed.y/pitDepth);
 float flank=smoothstep(.22,.52,r)*(1.-smoothstep(.98,1.22,r));
 float width=mix(.029,.012,smoothstep(.66,1.76,r));
 float split=bell(cut.x,width*(.69+.72*grain));
 float stepCrack=bell(cut.y,.022)*smoothstep(.37,.65,field)*(1.-smoothstep(.88,1.29,r));
 float a=atan(q.y,q.x+.00001)/tau;
 float fork=bell(fract(28.*a+.61*field+.5*grain+.85*r)-.5,.033);
 float fracture=max(split,max(stepCrack,.52*fork*smoothstep(.36,.68,grain)));
 float reach=1.12+.64*cut.z;
 float propagation=smoothstep(1.01,1.117,p-.112*r);
 float lengthMask=1.-smoothstep(reach-.16,reach+.13,rim);
 float breaks=fracture*lengthMask*propagation*(.38+.62*smoothstep(.26,.7,rough));
 float chipped=bell(cut.x,.12)*(1.-smoothstep(1.06,1.62,rim))*propagation;
 float cool=smoothstep(1.5,3.06,p);
 float warmth=(1.-.88*cool)*(.45+.62*field);
 float lava=fbm(q*6.6+field*.6+vec2(.21*p,0.))+.36*(grain-.5);
 float floorHeat=(1.-smoothstep(.21,.54,rim))*smoothstep(.22+.35*cool,.59+.17*cool,lava);
 float heat=warmth*(floorHeat+breaks*(.45+.55*grain)*smoothstep(.13,.57,r));
 float facing=sat(dot(n,normalize(vec3(-.47,.78,.43))));
 float shadow=(1.-.91*depth)*(.29+.71*facing)*(1.-.81*fracture);
 float edgeLight=flank*bell(cut.y-.086,.034)*sat(n.y)*grain;
 float bounce=flank*sat(dot(n.xz,-normalize(q+.00001)))*(.16+.84*depth);
 vec3 basalt=mix(vec3(.015,.012,.021),vec3(.14,.115,.118),grain*rough)+vec3(.13,.085,.06)*edgeLight;
 col=basalt*shadow+tint*warmth*(bounce*.26+.051*depth+breaks*.12)
     +tint*heat*2.07+vec3(1.4,.63,.11)*pow(heat,3.);
 // A fast incandescent lip crosses the excavated ground before it cools.
 float leading=bell(r-.16-3.18*max(.0,p-1.017),.046+.048*grain);
 col+=vec3(1.29,.53,.09)*leading*(.16+.84*rough)*propagation;
 col+=vec3(.20,.135,.103)*warmth*edgeLight*(.3+lava);
 float coverage=max(chipped,1.-smoothstep(1.04,1.37,rim));
 opacity=max(coverage,sqrt(breaks))*(1.-smoothstep(1.69,1.85,r))
          *smoothstep(.997,1.071,p-.087*r)*(1.-smoothstep(2.65,3.17,p));
 if(opacity<.008)discard;
 `,"glass",1,Q+me+`
 varying vec3 bed;
 `);k.material.depthWrite=!0;let L=e.disk("pos*=blastRadius()*1.06;pos.y=.083;",`
 float age=max(p-1.014,0.);
 float wave=.942*(1.-exp(-age*12.6));
 float k=fbm(q*6.-age);
 float d=r-wave+.048*(k-.5);
 float edge=bell(d,.009+.009*k)*(.19+.81*smoothstep(.26,.64,k));
 float curl=bell(d+.06,.061)*smoothstep(.27,.79,k);
 col=tint*(1.6+curl)+vec3(1.,.81,.48)*edge;
 opacity=(edge+.76*curl+.19*bell(d,.12))*pulse(1.014,1.054,1.119,1.395)*(1.-smoothstep(.96,1.,r));
 `,1,"glow",Q),h=e.layer(new j.SphereGeometry(1,56,16,0,Math.PI*2,0,Math.PI*.5),`
 float age=sat((p-1.005)*3.75);
 float radius=blastRadius()*(.18+.88*(1.-pow(1.-age,3.)))*(.95+.08*grain2(position.xz*6.));
 pos*=vec3(radius,.085+.66*sin(3.14159*sqrt(age)),radius);
 pos.y+=.026;
 `,`
 vec3 n=normalize(cross(dFdx(point3),dFdy(point3)));
 float rim=pow(1.-sat(abs(dot(n,normalize(cameraPosition-point3)))),2.);
 float speed=fbm(vec2(st.x*28.,st.y*3.+p*5.));
 float filaments=bell(st.y-.12-.21*speed,.036);
 col=vec3(1.3,.85,.5)+tint*.88;
 opacity=(.66*rim+filaments*.54)*smoothstep(.37,.77,speed)*pulse(1.005,1.044,1.087,1.227);
 `,"glow",1,Q),R=`
 varying float life;
 varying float turn;
 `,w=`
 vec2 q=st*2.-1.;
 if(length(q)>1.||point3.y<.004)discard;
 vec2 uvp=spin(turn*(.31+.19*bell(length(q),.65)))*q;
 vec2 flow=uvp*1.84+vec2(id*4.18,-life*1.37);
 float warp=fbm(flow+.42);
 float folds=fbm(flow*1.83+.37*life+1.58*warp);
 float detail=grain2(flow*9.7+folds*3.);
 float cloud=.63*warp+.37*folds;
 float d=length(q)+.86*(.5-cloud)+.19*(.5-detail);
 float edge=(1.-smoothstep(.56,.89,d))*(1.-smoothstep(.86,1.,length(q)));
 float floorFade=smoothstep(.004,.115,point3.y);
 `,V=e.strip(48,1,`
 life=sat((p-1.042-.065*seed.z)*(.81+.51*seed.y));
 float a=id*2.4;
 float push=1.-pow(1.-life,6.);
 float r=blastRadius()*(.23+.74*push)*(.84+.19*seed.z);
 float size=(.24+.29*seed.z)*sin(sqrt(life)*3.14159);
 turn=sign(sin(a))*life*3.85;
 pos=vec3(r*cos(a),.038+life*(.34+.52*seed.z),r*sin(a));
 pos+=vec3((uv*2.-1.)*size*vec2(1.25,.84),0.)*mat3(modelViewMatrix);
 `,w+`
 float fire=(1.-smoothstep(.03,.56,life))*sat(.65-.42*q.y+1.2*(cloud-.5));
 col=vec3(.082,.065,.077)*(.31+cloud+.32*q.y)+tint*sq(fire)*1.18+vec3(1.,.57,.21)*pow(fire,6.);
 opacity=edge*.69*(1.-smoothstep(.25,.87,life))*floorFade;
 `,"glass",1,Q+R),A=e.strip(34,1,`
 // Off-axis lobes roll over the rim. Inner lobes fold back in as they rise.
 float a=2.4*id;
 float inner=smoothstep(.43,.89,seed.x);
 float start=1.015+.067*seed.z+.093*inner;
 life=sat((p-start)*(.94+.39*seed.y));
 float push=1.-pow(1.-life,5.);
 float rollAngle=life*4.62;
 float r=pitRadius()*((.18+.72*push)*(1.-.65*inner)+.13*sin(rollAngle));
 float rise=(.36+.71*seed.z+1.24*inner)*(.62+mass*.84);
 float h=.095+rise*(1.-pow(1.-life,3.26))+.19*sin(rollAngle);
 vec2 radial=polar(a+.21*life);
 pos=vec3(r*radial.x+.12*push,h,r*radial.y);
 float size=(.38+.34*seed.y+.21*inner)*(.67+mass*.79);
 size*=smoothstep(.0,.14,life)*(1.-.38*life);
 turn=(cos(a)<0.?-1.:1.)*(rollAngle+seed.y);
 pos+=vec3((2.*uv-1.)*size*vec2(1.17-.31*life,.91+.32*life),0.)*mat3(modelViewMatrix);
 `,w+`
 float fire=sat(1.02-.24*q.y-.62*d+.93*(folds-.49)+.29*(detail-.5)-.16*seed.z
               -1.04*smoothstep(.21,.86,life));
 float hot=smoothstep(.55,.96,fire);
 vec3 soot=vec3(.086,.068,.075)*(.04+cloud+.23*q.y);
 vec3 flame=tint*(.07+1.96*sq(fire))+vec3(1.5,.68,.113)*sq(hot);
 col=mix(soot,flame,smoothstep(.06,.47,fire));
 opacity=edge*floorFade*.94*(1.-smoothstep(.46,.92,life));
 `,"glass",1,Q+R),q=e.flare(`
 pos.y=.12+mass*.35;
 radius=vec2(3.2,1.4)*(.59+mass);
 `,`
 float snap=pulse(.98,.999,1.032,1.113);
 float hot=pulse(1.023,1.084,1.17,1.45);
 col=vec3(1.51,1.24,.81)*snap+tint*1.97*hot;
 opacity=(glint(q)*snap+.73*bell(r,.39)*(snap+.58*hot))*smoothstep(.01,.33,point3.y);
 `),f=e.flare("pos=center();pos.y=max(pos.y,.02);radius=vec2(mass*2.74+sinceHit()*.28);","col=tint*1.17;opacity=.43*bell(r,.43)*pulse(0.,.34,1.09,1.58)*smoothstep(.0,.24,point3.y);",1,W),O=e.strip(146,1,`
 float age=fract(p*1.8+seed.z);
 float u=max(0.,1.-p/.98);
 vec2 radial=polar(id*2.4+.36*age);
 float spread=mass*(1.08+.26*seed.x+age*(.24+seed.y));
 vec3 offset=vec3(radial.x,.46*radial.x,radial.y);
 vec3 trail=path(u+tail*age*(.11+.19*seed.x))-path(u);
 pos=center()+trail+spread*offset;
 vec2 dir=(mat3(modelViewMatrix)*(trail+offset*age*mass)).xy;
 dir*=inversesqrt(max(dot(dir,dir),.0001));
 vec2 q=(uv*2.-1.)*vec2(.017,.026+.047*seed.y);
 q=mat2(dir.y,-dir.x,dir.x,dir.y)*q;
 pos+=vec3(q,0.)*mat3(modelViewMatrix)*smoothstep(0.,.09,age)*(1.-age)*pulse(0.,.35,.99,1.32);`,"col=tint*2.5+vec3(.8,.52,.08);opacity=bell(length(st*2.-1.),.56);","glow",1,W),n=e.layer(new j.IcosahedronGeometry(1),`
 float age=sat((p-1.03-seed.z*.067)/(.31+.39*seed.y));
 float radius=blastRadius()*(.24+.84*seed.z);
 float a=id*2.4;
 float size=(.014+.048*sq(seed.x))*smoothstep(0.,.067,age)*(1.-smoothstep(.76,1.,age));
 pos*=vec3(size,size*.63,size*1.22);
 pos.xy=spin(id+age*9.)*pos.xy;
 pos.xz=spin(a)*pos.xz+polar(a)*radius*(.22+.78*(1.-sq(1.-age)));
 pos.y+=.04+age*(1.-age)*(.54+2.31*seed.y)*ejecta;
 `,`
 vec3 n=normalize(cross(dFdx(point3),dFdy(point3)));
 float hot=sat(.23-.71*dot(n.xz,normalize(point3.xz))-.5*n.y);
 col=vec3(.043,.021,.026)+tint*sq(hot)*2.2*(1.-smoothstep(1.24,1.71,p));
 `,"solid",109,Q),c=e.strip(87,10,`
 float u=sat((p-1.-seed.z*.09)*(.78+.84*seed.x));
 float age=u-(.07+.072*seed.y)*(1.-uv.x)*sin(3.14159*u);
 float a=id*2.4;
 vec2 travel=polar(a)*shock*(.47+seed.z);
 float lift=(1.7+6.*seed.y)*ejecta;
 pos=vec3(travel.x*age,.04+age*(1.-age)*lift,travel.y*age);
 vec3 velocity=vec3(travel.x,(1.-2.*age)*lift,travel.y);
 vec3 across=cross(velocity,cameraPosition-pos);
 across*=inversesqrt(max(dot(across,across),.0001));
 pos+=across*(uv.y-.5)*(.011+.012*seed.x)*uv.x;
 `,`col=tint*2.+vec3(1.4,.79,.24)*sq(st.x);
 opacity=st.x*(1.-smoothstep(.93,1.,st.x))*pulse(1.,1.1,1.48,1.96);`),y=e.flare(`
 float a=id*2.4;
 float u=sat((p-1.-.17*seed.z)*(.78+seed.y*.89));
 float r=shock*(.14+seed.z*1.2)*(1.-pow(1.-u,3.4));
 pos=vec3(r*cos(a),.08+u*(1.-u)*(.64+7.7*seed.x)*ejecta,r*sin(a));
 radius=vec2(.01+.013*seed.y)*sin(3.14159*sqrt(u));
 `,"col=tint*3.3+vec3(1.,.51,.1);opacity=bell(r,.58);",268),M=e.layer(new j.IcosahedronGeometry(1),`
 float u=fract(p*(1.4+seed.y)+seed.x);
 float a=id*2.4;
 vec3 prior=path(max(0.,1.-p/.98)+u*tail*.24);
 pos*=vec3(.049,.087,.056)*(.29+seed.z)*sin(sqrt(u)*3.14159)*pulse(.0,.27,.98,1.14);
 pos.xy=spin(u*8.+a)*pos.xy;
 pos+=prior+vec3(cos(a),.48*cos(a),sin(a))*mass*(1.+.9*u);
 `,`
 vec3 n=normalize(cross(dFdx(point3),dFdy(point3)));
 col=vec3(.041,.018,.025)*(.25+fbm(point3.xy*46.))+tint*(.042+(1.1+fbm(point3.xy*27.))*sq(max(0.,-n.y)));
 `,"solid",36,W),u=e.finish();return{...u,update(i){u.update(i);let t=i%u.timeline.duration;o.visible=t<1.23,p.visible=t<3.16,v.visible=M.visible=l.visible=t<1.16,B.visible=t<1.07,f.visible=t<1.58,O.visible=t<1.32,k.visible=t>=.997&&t<3.17,q.visible=t>=.98&&t<1.45,n.visible=t>=1.03&&t<1.8,h.visible=t>=1.005&&t<1.227,L.visible=t>=1.014&&t<1.395,A.visible=t>=1.02&&t<2.25,V.visible=c.visible=y.visible=t>=1&&t<2.5}}}var he={slug:"meteor-fall",category:"vfx",title:{zh:"\u9668\u661F\u5760\u843D",en:"Meteor Fall"},summary:{zh:"\u4E00\u9897\u5E26\u7194\u7F1D\u7684\u9668\u77F3\u62D6\u7740\u706B\u5C3E\u659C\u5760\uFF0C\u843D\u70B9\u6380\u8D77\u73AF\u5F62\u5CA9\u6D6A\u548C\u707C\u70ED\u788E\u77F3\u3002",en:"A molten meteor dives along a blazing tail. Rocks and a hot shock front rise at impact."},aliases:{zh:["\u9668\u77F3","\u5760\u843D","\u51B2\u51FB\u6CE2","\u5143\u7D20\u7279\u6548"],en:["meteor","meteor fall","Elemental VFX"]},terms:["particle-system"],controls:[{key:"mass",type:"range",label:{zh:"\u661F\u4F53\u534A\u5F84",en:"Meteor radius"},default:.46,min:.25,max:.6,step:.01},{key:"tail",type:"range",label:{zh:"\u70C8\u7130\u5C3E\u957F",en:"Tail length"},default:1.55,min:.55,max:2,step:.05},{key:"shock",type:"range",label:{zh:"\u51B2\u51FB\u534A\u5F84",en:"Shock radius"},default:1.5,min:.8,max:1.9,step:.05},{key:"pitDepth",type:"range",label:{zh:"\u5751\u6DF1\u4E0E\u534A\u5F84\u6BD4",en:"Depth / radius"},default:.46,min:.18,max:.74,step:.01},{key:"ejecta",type:"range",label:{zh:"\u788E\u77F3\u9AD8\u5EA6",en:"Debris height"},default:1,min:.35,max:1.45,step:.05},{key:"tint",type:"color",label:{zh:"\u4E3B\u8272",en:"Main color"},default:"#ff590e"},{key:"playRate",type:"range",label:{zh:"\u64AD\u653E\u500D\u7387",en:"Playback rate"},default:1,min:.1,max:1.5,step:.05}],elemental:{peak:.84,model:!1}};import*as X from"three";function ge(T){let e=Y({scene:T.scene},{duration:4.85,glowPreservesAlpha:!0,view:[.18,.036,1],frame:[16,22.18,5.2],extent:0,fields:["boltWidth","bend","forks","echoes","cloudHeight","cloudRadius","blastRadius"]}),o=`
    const vec3 plasma=vec3(4.2,2.76,2.91);
    const vec3 gold=vec3(3.87,.47,.052);
    const vec3 ash=vec3(.003,.002,.011);
    float hitTime(float j){return j<.5?1.52:j<1.5?1.942:2.826;}
    float ageOf(float j){return p-hitTime(j);}
    float age(){return ageOf(p<1.942?0.:p<2.826?1.:2.);}
    float strokeId(){return p<1.942?0.:p<2.826?1.:2.;}
    float burst(float a,float w){
     return smoothstep(-.018,.018,a)*(1.-smoothstep(.023,w,a));
    }
    float heat(){
     return burst(ageOf(0.),.44)+.71*burst(ageOf(1.),.33)+1.19*burst(ageOf(2.),.54);
    }
    float glare(){
     return burst(ageOf(0.),.118)+.66*burst(ageOf(1.),.092)+burst(ageOf(2.),.164);
    }
    float storm(){
     return pulse(0.,.71,3.06,4.73);
    }
    float charge(){return pulse(.14,1.27,1.31,1.426)+.72*pulse(2.37,2.686,2.73,2.802);}
    float powerCut(){return pulse(1.325,1.433,1.482,1.514)+pulse(2.67,2.752,2.78,2.819);}
    float pressure(){return smoothstep(.0,1.41,p)-.51*heat()-smoothstep(3.19,4.78,p);}
    vec3 eye(){
     float kick=heat()*sin(56.*age())*.116;
     return vec3(kick+.43-.32*smoothstep(1.72,2.74,p),cloudHeight+1.12*(1.-pressure()),-.62);
    }
    vec3 current(){return tint*2.56+vec3(.014,.001,.018);}
    vec3 live(){return mix(gold,current(),.61);}
    float leader(){return smoothstep(.66,1.32,p);}
    #ifdef IS_VERTEX
    // Build thin arcs across their projected direction, including side views.
    vec3 ribbon(vec3 axis,float width) {
      vec2 projected=(mat3(modelViewMatrix)*axis).xy;
      vec2 across=vec2(-projected.y,projected.x)/max(.0001,length(projected));
      return vec3(across*width*(uv.y-.5),0.)*mat3(modelViewMatrix)/length(modelViewMatrix[0].xyz);
    }
    #endif
    float chainTime(float i){
     return 1.74+.126*i+.057*sin(i*1.6);
    }
    vec3 target(float i){
     float a=2.399963*i+1.47;
     vec2 b=polar(a)*blastRadius*(.51+.36*hash(vec2(i,13.)));
     return vec3(b.x,0.,b.y);
    }
  `,p=o+`
    // Linear interpolation between random knots keeps the bends sharp.
    float kink(float u,float epoch){
     float i=floor(u);
     return mix(hash(vec2(i,epoch)),hash(vec2(i+1.,epoch)),fract(u))-.5;
    }
    // The three strokes have different silhouettes but share the impact point.
    vec3 spine(float u,float j){
     float k=clamp(u,0.,1.)*8.;
     vec3 a[9]=vec3[9](
      vec3(0.,1.,0.),vec3(-1.13,.853,.37),vec3(-2.88,.764,.97),
      vec3(-.46,.679,.39),vec3(-1.76,.429,-.58),vec3(.61,.33,.14),
      vec3(-.77,.178,.57),vec3(-.19,.156,.25),vec3(0.));
     int i=min(7,int(floor(k)));
     vec3 v=mix(a[i],a[i+1],k-float(i));
     float weight=sin(3.141592*u);
     v.x*=j<.5?1.:j<1.5?-.76:1.22;
     v.z+=j*.37*weight;
     vec3 start=eye();
     vec2 b=start.xz*v.y+v.xz*bend*sqrt(start.y/12.);
     float freq=floor(max(0.,ageOf(j))*9.)+j*8.;
     float noise=kink(u*20.,freq+21.)*1.13+kink(u*80.,freq)*.43;
     b+=polar(.46+j*.92)*noise*weight*bend;
     b+=vec2(.84,-.53)*kink(u*10.,18.+j)*weight*bend;
     float dy=.089*kink(u*80.,freq+6.)*weight;
     return vec3(b.x,start.y*v.y+dy,b.y);
    }
    float channel(float u,float j){
     float a=ageOf(j);
     float energy=.62+.29*sin(21.*u+2.*j)+.56*kink(40.*u,j+8.);
     float throb=burst(a,.16)+.69*bell(a-.181,.049);
     return boltWidth*(.39+.22*energy+.19*throb)*(.48+.58*pow(1.-u,1.43)+.24*bell(u-1.,.12)+.24*bell(u-.39,.068))*(j==1.?.72:j==2.?1.22:1.);
    }
    float afterglow(float j){
     float a=ageOf(j);
     float end=j<.5?.46:j<1.5?.37:.87;
     return smoothstep(-.042,-.006,a)*(1.-smoothstep(.146,end,a));
    }
    float stepDown(float j){
     float a=ageOf(j);
     return j<.5?mix(.57*leader(),1.,smoothstep(-.054,.0,a)):smoothstep(-.083,.0,a);
    }
  `,d=o+`
    vec3 basalt(vec3 n,float h,float phase){
     vec3 hot=mix(current(),gold,.44);
     float under=pow(sat(-n.y),3.);
     float rim=pow(sat(dot(n,normalize(vec3(.47,.65,.54)))),7.);
     float vein=fbm(point3.xz*3.6+point3.y*2.1);
     float flake=bell(vein-.54,.023)*smoothstep(.44,.79,h);
     return ash*(1.31+3.*sat(n.y))+hot*(.43*under+.15*rim+.53*flake)*phase;
    }
    float lift(){
     return smoothstep(1.519,1.81,p)*(1.-smoothstep(3.46,4.54,p));
    }
    vec3 fling(float a){
     float j=step(158.5,id);
     float start=blastRadius*(.088+.33*seed.x);
     float end=(.63+.52*seed.z)*blastRadius;
     float angle=id*2.399963+.19*a+j*2.38;
     vec2 offset=polar(angle)*mix(start,end,1.-exp(-a*2.83));
     float h=a*(4.07+seed.y*11.62+j*1.28)-11.28*a*a;
     return vec3(offset.x,h,offset.y);
    }
  `,l=e.disk(`
    pos*=cloudRadius*1.54;
    pos.y=.014;
  `,`
    float shade=1.-smoothstep(.19,1.,r);
    col=ash*vec3(.28,.31,.48);
    opacity=shade*pulse(.0,.71,3.22,4.79)*(.72+.22*powerCut()-.32*heat());
  `,1,"glass",o);l.renderOrder=1;let v=o+`
    float spread(){
      return .68+.32*smoothstep(0.,1.36,p)+.064*heat()-.17*smoothstep(3.34,4.84,p);
    }
    float cloudLight(){
      float rumble=sq(sq(.5+.5*sin(17.*p+sin(8.3*p)*2.)));
      return (.096+.48*charge()+.94*heat()+.19*rumble)*(1.-.96*powerCut());
    }
    float shelf(float r){
      return 1.42*r-.94*bell(r-.25,.18)-.56*pressure();
    }
  `;e.strip(1,96,`
    vec2 d=uv*2.-1.;
    float r=length(d);
    float b=fbm(spin(p*.23+r*2.1)*d*4.+p*.17);
    vec2 q=d*cloudRadius*spread();
    pos=eye()+vec3(q.x,shelf(r)+1.6*(b-.5),q.y);
  `,`
    vec2 q=st*2.-1.;
    float r=length(q);
    if(r>1.)discard;
    vec2 z=spin(-p*.35+2.24*r)*q;
    float n=fbm(z*5.4+p*.24);
    float k=fbm(z*13.6+n*3.71-p*.33);
    float f=fbm(z*36.+k*3.1+n*2.);
    float c=.49*n+.36*k+.15*f;
    float radial=r+.37*(c-.5);
    float pocket=bell(radial-.18,.21);
    float web=bell(k+n*.32-.722,.029)*f;
    float light=cloudLight();
    col=mix(ash,vec3(.059,.035,.117),sq(c));
    col+=current()*light*(pocket*(.14+sq(k)*1.98)+.52*web+.16*f*bell(radial-.54,.25));
    col+=live()*light*bell(radial-.161,.049)*(.21+f);
    col+=plasma*light*web*pocket;
    opacity=storm()*(1.-smoothstep(.58,.95,radial));
  `,"glass",74,v),e.strip(86,1,`
    float fringe=step(57.5,id);
    float a=id*2.399963+p*(.142+.087*seed.z+.13*fringe);
    float ring=.27+.61*sqrt(seed.x)+.16*fringe;
    vec2 dir=polar(a);
    float size=cloudRadius*(.161+.183*seed.y)*(1.-.46*fringe);
    float bank=.69*sin(a*3.+p*.68)+.59*sin(7.*a-p*.57);
    float h=1.21+bank+1.22*seed.z-1.26*ring*ring-1.28*fringe-.8*pressure();
    vec3 b=eye()+vec3(dir.x*ring*cloudRadius*spread(),h,dir.y*ring*cloudRadius*spread());
    vec2 q=(uv*2.-1.)*size*vec2(1.16,.526+.21*seed.z);
    q.y+=q.x*.16*sin(a*4.+p);
    pos=b+vec3(q,0.)*mat3(modelViewMatrix)/length(modelViewMatrix[0].xyz);
  `,`
    vec2 q=st*2.-1.;
    float r=length(q);
    if(r>1.)discard;
    vec2 drift=vec2(id*.47+p*.13,p*.22);
    float n=fbm(q*2.85+drift);
    float f=fbm(q*7.7+n*2.85+vec2(-p*.37,id));
    float mist=grain2(q*24.+f*2.+n*2.9+drift);
    float density=.52*n+.37*f+.11*mist;
    float d=r-.64-(density-.5)*.96;
    float lip=bell(d+.09,.196);
    float face=sat(.26-.92*q.y+.58*(f-.5));
    float lit=cloudLight()*(.083+1.04*sq(1.-seed.x))*(.64+.36*sin(id+5.1*p));
    float ridge=lip*sq(.28+f)+.32*bell(d+.26,.16)*mist;
    vec3 cold=vec3(.098,.097,.198);
    col=ash+vec3(.022,.014,.051)*sq(.24+n)*(.61+.56*mist);
    col+=cold*ridge*sat(.38+.87*q.y)*(.44+seed.z);
    col+=(current()+vec3(.04,.0,.12))*lit*face*(.19*face+ridge*(.64+.89*face));
    opacity=storm()*(1.-smoothstep(-.26,.112,d))*(1.-smoothstep(.75,1.,r));
  `,"glass",1,v),e.strip(27,78,`
    float u=uv.x;
    float epoch=floor(p*3.9+seed.z);
    float a=id*2.39996+.22*p+.53*u;
    vec2 dir=polar(a);
    float r=.028+u*(.27+.65*seed.x);
    float jitter=grain2(vec2(id+epoch,u*22.))-.5;
    float zig=grain2(vec2(u*49.,epoch-id))-.5;
    vec2 b=dir*r*cloudRadius*spread()+vec2(-dir.y,dir.x)*(jitter*1.68+zig*.74)*sqrt(u);
    float y=shelf(r)-.46+u*(.95*sin(a*5.+p)+.37)+(.6*jitter+.38*zig)*sqrt(u);
    pos=eye()+vec3(b.x,y,b.y);
    pos+=ribbon(vec3(dir.x,.11,dir.y),(.145+.26*seed.y)*(1.-.6*u));
  `,`
    float amp=sin(3.14159*fract(p*3.9+seed.z));
    float arc=bell(st.y-.5,.129);
    col=current()*(arc+bell(st.y-.5,.28)*.58)+plasma*arc*.88;
    opacity=pulse(.17,.72,3.05,4.27)*amp*cloudLight()*(1.-st.x)*smoothstep(.0,.16,st.x);
  `,"glow",1,v),e.flare(`
    pos=eye()-vec3(0.,.91,0.);
    radius=vec2(7.8,3.82)*spread()/length(modelViewMatrix[0].xyz);
  `,`
    col=current()*(.42*bell(r,.55)+glint(q)*.37)+plasma*.72*glint(q)*heat();
    opacity=storm()*cloudLight();
  `,1,v);let B=e.strip(2,144,`
    float u=uv.y;
    float a=uv.x*tau+.29*p+id*3.1+.25*u;
    vec2 dir=polar(a);
    float n=fbm(dir*3.7+p*.23+id);
    float r=(.47+.27*id-.054*u)*cloudRadius*spread();
    vec3 radial=mat3(modelViewMatrix)*vec3(dir.x,0.,dir.y);
    facing=abs(radial.z)/length(radial);
    float h=1.26-u*cloudHeight*(.51+.33*n);
    pos=eye()+vec3(r*dir.x,h,r*dir.y);
  `,`
    float u=st.y;
    vec2 dir=polar(st.x*tau+.026*sin(u*6.));
    float n=fbm(dir*5.3+id+vec2(p*.4,u));
    float rain=grain2(dir*76.+u*2.-p*1.16);
    float gap=smoothstep(.34,.81,n+.17*(rain-.5));
    float wisps=gap*(1.-smoothstep(.19,.76+.21*rain,u))*smoothstep(.0,.33,u);
    col=vec3(.051,.037,.104)+current()*(.056+.128*rain)*cloudLight()*(1.-u);
    opacity=.36*storm()*wisps*smoothstep(.06,.65,facing);
  `,"glass",6,v+"varying float facing;");B.renderOrder=1;let k=e.strip(12,36,`
    float u=uv.x;
     float a=id*2.39996;
     float spread=(.3+1.14*leader())*u;
     float jitter=grain2(vec2(14.*u,id+floor(p*2.42+seed.z)))-.5;
     vec2 d=polar(a+u*.31)*(spread+.58*jitter*u);
     float h=eye().y*u*(.08+.26*leader())*(.57+.43*seed.y);
     pos=vec3(d.x,h,d.y)+vec3((uv.y-.5)*.12*(1.-u),0.,0.)*mat3(modelViewMatrix)/max(.0001,length(modelViewMatrix[0].xyz));
  `,`
    float t0=fract(p*2.42+seed.z);
     col=live()+plasma*.41*bell(st.y-.5,.22);
     opacity=pulse(.58,1.15,1.32,1.45)*sin(t0*3.14159)*sin(st.y*3.14159);
  `,"glow",1,o),L=e.strip(3,160,`
    float u=uv.x;
     float j=id;
     float body=afterglow(j)*smoothstep(-.04,.024,ageOf(j));
     pos=spine(u,j);
     pos+=vec3((uv.y*2.-1.)*channel(u,j)*body*.699*smoothstep(.0,.043,u),0.,0.)*mat3(modelViewMatrix)/max(.0001,length(modelViewMatrix[0].xyz));
  `,`
    if(st.x<.023)discard;
     float w=abs(st.y*2.-1.);
     float n=fbm(vec2(st.x*16.+id,st.y*3.-p*4.));
     col=vec3(.001,.0001,.001)+current()*(.08*pow(n,4.)+.44*pow(w,9.));
     col+=plasma*bell(ageOf(id)-.012,.031)*.36;
  `,"solid",1,p),h=e.strip(3,160,`
    float u=uv.x;
     pos=spine(u,id);
     pos+=vec3((uv.y*2.-1.)*channel(u,id)*4.26,0.,0.)*mat3(modelViewMatrix)/max(.0001,length(modelViewMatrix[0].xyz));
  `,`
    float j=floor(id+.5),a=ageOf(j),u=st.x;
     float v=st.y*2.-1.;
     float advance=stepDown(j);
     float pixel=fwidth(v);
     if(u>advance)discard;
     float burst0=burst(a,.163)+.47*bell(a-.184,.048);
     float tail=afterglow(j);
     float k=grain2(vec2(u*89.,floor(p*15.)));
     float core=tail*smoothstep(-.04,.024,a)*.17;
     float x=abs(v);
     float d=x-core;
     float filament=.043*sin(u*15.+p*38.)+.028*(grain2(vec2(43.*u,j+p*4.))-.5);

     float w=max(.012+.009*burst0+.006*k,min(.051,.48*pixel));
     float razor=bell(d,w);
     float fil=bell(d-.088-.075*k,.011);
     float edge=bell(d,.046+.026*burst0);
     float halo=bell(d,.359);
     float mask=smoothstep(-.006,.029,d);
     vec3 c=current();
     col=c*(.099*halo+1.52*edge)*mask+live()*fil*tail;
     float leading=smoothstep(-.041,.041,v*cos(u*19.));
     col+=plasma*(razor*(.36+leading+.71*burst0)+.053*edge*mask)+live()*.69*bell(d-.027,.041);
     col+=live()*bell(v-filament,.008)*(.034+.21*k)*tail;
     float precursor=(j<.5?.26*leader():.38)*step(a,-.001)*(1.-powerCut());
     if(a<-.04)col*=.39;
     float tip=smoothstep(.0,.068,advance-u+.068*smoothstep(.93,1.,advance));
     opacity=tip*smoothstep(.0,.063,u)*max(tail,precursor)*(.73+.39*k)*(.66+.74*burst0);
  `,"glow",1,p),R=e.strip(72,48,`
    float i=floor(id/3.);
      float sub=mod(id,3.);
      float j=strokeId();
      float u=uv.x;
      vec2 dir=polar(arcHeading(i,j));
      pos=splitArc(i,u,j,dir);
      if(sub>.5){
       float root=floor(48.*(.21+.47*seed.z))/48.;
       pos=splitArc(i,root,j,dir);
       dir=polar(id+j*.69);
       pos.xz+=dir*u*(1.13+seed.y+.52*grain2(vec2(u*14.,seed.x)));
       pos.y=max(.02,pos.y-u*(.83+seed.x)+.49*(grain2(vec2(u*18.,id))-.5)*sqrt(u));
      }
      float w=(sub>.5?.17:.32)*(.71+.61*seed.z)*(1.-.59*u)*step(i+.5,forks);
      pos+=ribbon(vec3(dir.x,-1.,dir.y),w);
  `,`
    float u=st.x,w=st.y*2.-1.;
      float i=floor((id+.5)/3.);
      float base=.051+.61*fract(i*.5819+.024);
      float a=age();
      float on=smoothstep(-.044,.034,a-u*.062);
      float life=on*(1.-smoothstep(.155,.36+.208*seed.x,a));
      float pre=pulse(.72,1.27,1.34,1.435)*smoothstep(base,base+.041,.57*leader())*(1.-smoothstep(.28,.74,u));
      col=mix(current(),vec3(.49,.23,2.63),.68*sq(seed.y))*.84+plasma*bell(w,.29)+live()*bell(w,.51)*.36;
      opacity=(life+.163*pre)*(.31+.45*seed.x)*bell(w,.58)*(1.-smoothstep(.65,1.,u));
  `,"glow",1,p+`
     float arcHeading(float i,float j){
      return 3.14159*mod(i,2.)+1.46*hash(vec2(i,79.))-.54+.24*j;
     }
     vec3 splitArc(float i,float v,float j,vec2 dir){
      float u=floor((.051+.61*fract(i*.5819+.024))*160.)/160.;
      vec3 b=spine(u,j);
      float reach=(2.31+4.86*hash(vec2(i,13.)))*min(1.2,bend);
      float epoch=floor(max(0.,ageOf(j))*8.);
      float n=kink(v*12.,i+epoch);
      float f=kink(v*24.,i+42.);
      vec2 d=dir*reach*v;
      d+=vec2(-dir.y,dir.x)*(.67*sin(v*8.+i)*v+(1.46*n+.63*f)*sqrt(v));
      d+=dir*(.91*f+.85*n)*sin(v*3.14159);
      b.xz+=d;
      b.y-=min(b.y-.019,reach*(.63+.98*hash(vec2(i,48.))))*v;
      b.y+=.98*(n+f*.58)*sin(3.14159*v);
      b.y=max(.02,b.y);
      return b;
     }
  `),w=e.strip(9,92,`
    float u=uv.x;
     float a=2.39996*id;
     vec3 hit=target(id);
     vec3 from=eye()+vec3(hit.x*1.13,-.019,hit.z*1.13);
     float j=floor(max(0.,p-chainTime(id))*13.);
     float noise=fbm(vec2(u*16.,id+31.+j))-.5;
     float fine=grain2(vec2(u*55.,id+j))-.5;
     float bend0=(4.12*noise+.67*fine+1.23*sin(u*8.+id))*sin(3.14159*u);
     pos=mix(from,hit,u);
     pos.xz+=polar(a)*bend0+polar(a+1.57)*(.73*fine+1.23*noise)*sin(3.14159*u);
     pos.y+=fine*.22*sin(u*3.14159);
     pos+=vec3((uv.y-.5)*(.61+.46*seed.x)*step(id+.5,echoes),0.,0.)*mat3(modelViewMatrix)/max(.0001,length(modelViewMatrix[0].xyz));
  `,`
    float a=p-chainTime(id);
     float w=st.y*2.-1.;
     col=plasma*1.56*bell(w,.063)+gold*bell(w,.139)+current()*(1.46*bell(w,.22)+.18*bell(w,.66));
     opacity=smoothstep(.0,.067,st.x)*smoothstep(-.073,.0,a)*step(st.x,smoothstep(-.074,.0,a))*(1.-smoothstep(.068,.323,a));
  `,"glow",1,o),V=e.disk(`
    float a=p-chainTime(id);
      pos*=step(id+.5,echoes)*(.34+.94*smoothstep(.0,.26,a));
      pos+=target(id);pos.y=.14;
  `,`
    float a=p-chainTime(id);
      col=gold*(.53*bell(r-.72,.064)+.26*bell(r,.6))+plasma*bell(r,.23);
      opacity=smoothstep(-.23,-.09,a)*(1.-smoothstep(.026,.35,a));
  `,9,"glow",o),A=e.flare(`
    float a=p-chainTime(id);
      pos=target(id)+vec3(0.,.18,0.);
      radius=vec2(2.16,1.44)*step(id+.5,echoes)*burst(a,.32);

    radius/=max(.0001,length(modelViewMatrix[0].xyz));
  `,`
    col=current()*bell(r,.51)+plasma*glint(q)*3.;
  `,9,o);e.disk(`
    pos*=blastRadius*1.32;
     pos.y=.034;
  `,`
    float n=fbm(q*6.);
     float k=fbm(q*31.+n*1.4);
     float rough=n*.62+.38*k;
     float ramp=pulse(.0,.84,1.29,1.52);

     float d=r-.067*(rough-.57);
     float a=angle+.126*rough+.047*k;
     float f=abs(sin(a*11.+sin(a*4.)*.92+rough*1.42));
     float branches=abs(sin(a*21.+k*3.1+n*2.));
     float split=bell(f,.096)+.26*bell(f,.31)+.41*bell(branches,.17)*bell(f,.56);
     float scar=split*(.36+.81*rough)*smoothstep(.0,.14,r);
     float risk=bell(d-.71,.006)+.29*bell(d-.69,.047);
     float burn=smoothstep(1.505,1.598,p)*(1.-smoothstep(3.22,4.69,p));
     float shock=bell(r-age()*1.64,.21)*heat();
     float gather=bell(d-(.744-.654*smoothstep(.27,1.364,p)),.06);
     vec3 c=current();
     col=(c*(.087+scar)*bell(d,.46)+gather*(gold*.22+c*scar*1.46))*ramp+live()*risk*ramp*(.32+.31*sin(a*4.+p*4.));
     col+=burn*(c*(.083+1.65*scar+shock)*bell(d,.55)+gold*scar*bell(d,.37)*(.53+heat()));
     col+=plasma*bell(d,.18)*heat()*burn;
     opacity=(1.-powerCut()*.86)*(1.-smoothstep(.61,.96,r));
  `,1,"glow",o),e.flare(`
    pos.y=.31;
     radius=vec2(6.81,2.19)*(.43*charge()+.86*heat()+.46*glare()+.26*pulse(1.53,1.71,3.13,4.26));

    radius/=max(.0001,length(modelViewMatrix[0].xyz));
  `,`
    opacity=smoothstep(-.52,.19,point3.y);
     col=current()*.69*bell(r,.46)+gold*.91*bell(r,.23)+plasma*glint(q)*2.64;
  `,1,o);let q=e.strip(48,4,`
    float t0=p-1.516-.085*seed.y;
      float open=smoothstep(0.,.237,t0)*(1.-smoothstep(3.66,4.57,p));
      float jump=heat()+.44*burst(ageOf(2.)-.18,.74);
      float a=id*2.39996;
      float v=uv.y;
      float size=blastRadius*(.106+.22*sq(seed.z));
      float height=(.48+.96*seed.y+.52*jump)*size*open;
      float r=blastRadius*(.081+.24*seed.x)+(.17+.91*v)*size*open;
      vec2 side=polar(uv.x*tau+.73)*(.39+.41*seed.x)*size*(1.-.94*v)*open;
      vec2 b=spin(a)*vec2(r+side.x,side.y);
      pos=vec3(b.x,.029+v*height,b.y);
  `,`
    vec3 n=normalize(cross(dFdx(point3),dFdy(point3)));
      float k=fract(st.x*4.);
      float hot=bell(k,.051)+bell(1.-k,.051);
      col=basalt(n,st.y,lift())*.65+live()*(hot*.62+.27*pow(st.y,4.))*lift()*(.48+heat())+vec3(.052,.022,.141)*sq(n.z);
  `,"solid",1,d),f=e.layer(new X.DodecahedronGeometry(1,0),`
    float t0=p-1.54-.089*seed.z;
      float eject=smoothstep(.0,.237,t0);
      float a=tau*(id+.42*seed.y)/38.;
      float size=(.32+.77*seed.x)*(.72+.36*heat())*eject*(1.-smoothstep(3.64,4.59,p));
      vec3 b=position*vec3(1.16,.59+seed.z,.47+seed.y*.54)*size;
      b.xy=spin(.37+.52*seed.y+.31*heat())*b.xy;
      b.x+=blastRadius*(.328+.174*seed.z+.079*heat())*eject;
      b.xz=spin(a)*b.xz;
      pos=b+vec3(0.,.059,0.);
  `,`
    if(point3.y<.01)discard;
      vec3 n=normalize(cross(dFdx(point3),dFdy(point3)));
      float h=point3.y;
      col=basalt(n,h,lift())+current()*.42*bell(h,.127)*lift();
  `,"solid",38,d),O=e.layer(new X.DodecahedronGeometry(1,0),`
    float a=p-(id<158.5?1.52:2.826)-.152*seed.z;
      vec3 b=fling(max(0.,a));
      vec3 v=position*vec3(1.,.78+seed.z,.75);
      v.xy=spin(a*6.+id)*v.xy;
      v.yz=spin(id*.73+a*9.1)*v.yz;
      float size=(.034+.251*pow(seed.x,4.))*smoothstep(.0,.31,b.y);
      pos=b+v*size;
  `,`
    vec3 n=normalize(cross(dFdx(point3),dFdy(point3)));
      col=basalt(n,1.,1.)+live()*(.024+.46*pow(sat(-n.y),4.));
  `,"solid",318,d),n=e.strip(318,6,`
    float a=p-(id<158.5?1.52:2.826)-.152*seed.z;
      float u=uv.x;
      vec3 b=fling(max(.0,a-(1.-u)*.139));
      pos=b+vec3((uv.y-.5)*(.039+.228*pow(seed.x,4.))*u,0.,0.)*mat3(modelViewMatrix)/max(.0001,length(modelViewMatrix[0].xyz));
  `,`
    if(point3.y<.036)discard;
      col=current()*.92+gold*.39;
      opacity=bell(st.y-.5,.29)*st.x*.63;
  `,"glow",1,d),c=e.disk(`
    float t0=ageOf(id);
      float d=blastRadius*(id==1.?.87:1.254)*(1.-exp(-max(0.,t0)*5.64));
      pos*=d;
      pos.y=.083+id*.014;
  `,`
    float a=ageOf(id);
      float n=fbm(q*8.+.36*p);
      float d=r-.876+.081*(n-.5);
      float wake=smoothstep(.43,.85,r)*(1.-smoothstep(.84,.92,r));
      float ray=pow(.24+grain2(polar(angle)*42.+n),3.);
      col=current()*(.28*wake*ray+.86*bell(d,.044))+gold*bell(d,.023)+plasma*bell(d,.0074);
      opacity=smoothstep(.0,.048,a)*(1.-smoothstep(.224,.76,a))*(1.-smoothstep(.92,1.,r));
  `,3,"glow",o),y=e.strip(3,132,`
    float a=uv.x*tau,v=uv.y;
      float t0=max(0.,ageOf(id));
      vec2 d=polar(a);
      float n=fbm(d*8.+t0*2.);
      float r=blastRadius*(id==1.?.87:1.254)*(1.-exp(-t0*5.64))*.834;
      float h=(.62+1.6*sq(n+.16)+.93*pow(.5+.5*sin(a*9.),6.));
      vec2 b=d*(r+v*.83+n*.39);
      pos=vec3(b.x,.024+h*v,b.y);
  `,`
    vec2 d=polar(tau*st.x);
      float n=fbm(d*18.+st.y*2.-p*3.);
      float k=fbm(d*32.+n*4.+st.y*4.-p*.68);
      float t0=ageOf(id);
      col=mix(current(),gold,.55*n)*(.34+.92*k);
      col+=plasma*.57*bell(st.y,.086);
      opacity=sq(1.-st.y)*smoothstep(.14,.78,n+k*.26)*smoothstep(.02,.133,t0)*(1.-smoothstep(.26,.67,t0));
  `,"glow",5,o),M=e.strip(42,1,`
    float pull=smoothstep(.0,1.,leader()+.15*seed.y);
    float a=id*2.39996+.23*p+.51*pull;
    float r=blastRadius*(.97+.37*seed.z-.66*pull);
    vec2 d=polar(a)*r;
    float s=1.46+1.38*seed.y;
    vec2 q=uv*2.-1.;
    vec3 base=vec3(d.x,.26+.58*seed.x*pull,d.y);
    pos=base+vec3(q*vec2(1.73,.47+.26*pull)*s,0.)*mat3(modelViewMatrix)/length(modelViewMatrix[0].xyz);
  `,`
    if(point3.y<.01)discard;
    vec2 q=st*2.-1.;
    float n=fbm(q*vec2(3.,1.28)+vec2(id+p,p*.65));
    float f=grain2(q*vec2(11.,6.)+2.8*n+id);
    float d=length(q)+.73*(.5-n)+.33*(.5-f);
    col=vec3(.077,.068,.132)*(.34+.66*f)+current()*.22*charge()*sq(n);
    opacity=pulse(.17,.98,1.15,1.43)*.41*(1.-smoothstep(.04,.98,d))*smoothstep(.02,.41,point3.y);
  `,"glass",1,o),u=e.strip(90,1,`
    float j=mod(id,3.);
      float t0=ageOf(j)-.064*seed.z;
      float a=id*2.39996;
      float reach=blastRadius*(.51+.44*seed.x)*(1.-exp(-max(.0,t0)*4.7));
      vec2 b=polar(a)*reach;
      float size=(.78+1.047*seed.y)*(1.-exp(-max(.0,t0)*7.1));
      vec3 origin=vec3(b.x,.22+t0*(.72+seed.y),b.y);
      pos=origin+vec3((uv*2.-1.)*vec2(1.48,1.04)*size,0.)*mat3(modelViewMatrix)/max(.0001,length(modelViewMatrix[0].xyz));
  `,`
    if(point3.y<.021)discard;
      float a=ageOf(floor(mod(id+.01,3.)));
      vec2 q=st*2.-1.;
      float n=fbm(q*2.14+vec2(id,-a*1.42));
      float f=fbm(q*6.72+2.*n+vec2(a,id));
      float d=length(q)+.51*(.5-n)+.45*(.52-f);
      float rim=bell(d-.673,.116);
      vec3 shadow=ash+vec3(.057,.038,.069)*sq(n);
      col=shadow+current()*(.18*rim+.31*bell(q.y+.36,.29))*(.57+heat());
      opacity=(1.-smoothstep(.34,.9,d))*smoothstep(.0,.29,a)*(1.-smoothstep(.34,1.25,a))*.83;
  `,"glass",1,o),i=e.strip(567,9,`
    float j=mod(id,3.);
      float a=ageOf(j)-.109*seed.z;
      float speed=.084+.083*seed.y;
      float t0=max(0.,a-speed*(1.-uv.x));
      float angle=id*2.39996+.17*t0;
      float d=(.64+.72*seed.x)*blastRadius*(1.-exp(-t0*5.1));
      float v=(6.4+25.7*seed.y)*(.96-.54*seed.x);
      float h=max(.0,v*t0-28.9*t0*t0);
      vec2 b=polar(angle)*d;
      pos=vec3(b.x,.064+h,b.y)+vec3((uv.y-.5)*(.038+.069*seed.x)*uv.x,0.,0.)*mat3(modelViewMatrix)/max(.0001,length(modelViewMatrix[0].xyz));
  `,`
    float j=floor(mod(id+.01,3.));
      float a=ageOf(j)-.109*seed.z;
      if(point3.y<.079)discard;
      col=mix(current(),gold,.23+.71*seed.z)+plasma*pow(st.x,5.)*1.83;
      opacity=st.x*smoothstep(.0,.053,a)*(1.-smoothstep(.19,.57+.28*seed.y,a))*(.44+.53*seed.x);
  `,"glow",1,o),t=e.strip(102,14,`
    float j=mod(id,3.);
      float a=max(.0,ageOf(j)-.059*seed.z);
      float u=uv.x,v=uv.y;
      float g=smoothstep(.0,.087+.139*seed.x,a);
      float f=(1.-smoothstep(.191,.53+.16*seed.z,a));
      float angle=id*2.39996+.41*u+.17*p;
      float s=sin(3.14159*u);
      float r=blastRadius*(.06+.35*a+g*u*(.24+.57*seed.x));
      float h=(.52+pow(seed.y,1.5)*6.41)*u*g*f*(1.29-.36*u);
      vec2 b=polar(angle)*r+polar(angle+1.57)*(v-.5)*(1.-.82*u)*(.41+1.08*seed.z)*g*f;
      pos=vec3(b.x,.043+max(0.,h+.48*s*(v-.5)*f*g),b.y);
  `,`
    float j=floor(mod(id+.01,3.));
      float a=ageOf(j)-.059*seed.z;
      float u=st.x;
      float n=fbm(vec2(u*3.-a*4.72+id,st.y*3.3));
      float edge=bell(st.y-.34+.21*(n-.5),.098);
      float life=smoothstep(.0,.093,a)*(1.-smoothstep(.13,.55,a));
      col=current()*(.31+1.24*sq(n))+gold*(edge+.16)+plasma*.77*pow(edge,3.);
      opacity=life*(1.-u)*sin(st.y*3.14159)*smoothstep(.24,.71,n+edge*.54);
  `,"glow",4,o),s=e.layer(new X.OctahedronGeometry(1,0),`
    float j=step(32.5,id);
      float a=ageOf(j*2.);
      float rise=smoothstep(-1.29,-.09,a);
      float flingTime=max(0.,a-.044*seed.y);
      float f=smoothstep(.0,.39,flingTime);
      float amp=rise*(1.-smoothstep(.29,.97,flingTime));
      float angle=id*2.39996+a*.41+rise*.39;
      float r=blastRadius*((.63-.39*rise)+.43*seed.z+.53*f);
      float y=rise*(.22+seed.y*1.56+.72*rise)+flingTime*(4.15+seed.x*8.47)-flingTime*flingTime*15.64;
      vec3 b=position*vec3(.37,1.09,.54)*(.17+.37*sq(seed.y))*(.65+f)*amp;
      b.xy=spin(.32+id+flingTime*5.1)*b.xy;
      b.xz=spin(angle)*b.xz;
      vec2 d=polar(angle)*r;
      pos=vec3(d.x,y,d.y)+b;
  `,`
    if(point3.y<.023)discard;
      vec3 n=normalize(cross(dFdx(point3),dFdy(point3)));
      col=ash*.46+current()*(.028+.24*heat())*pow(sat(-n.y+.41*n.x),3.)+vec3(.08,.044,.185)*sq(n.x);
  `,"solid",66,o),m=e.strip(48,62,`
    float j=mod(id,3.);
      float t0=max(.0,ageOf(j));
      float u=uv.x;
      float a=id*2.39996+.28*u;
      float noise=grain2(vec2(u*23.,id+floor(t0*8.)))-.5;
      float e=grain2(vec2(u*7.,id))-.5;
      float reach=(.61+.53*seed.x)*blastRadius*(1.-exp(-t0*7.6));
      vec2 b=polar(a)*u*reach+polar(a+1.57)*(noise*.98+e*1.37)*sqrt(u);
      pos=vec3(b.x,.087+.27*abs(noise)+.33*e*u,b.y);
      pos.y+=.24*seed.y*abs(sin(3.14159*u))+(uv.y-.5)*.135;
  `,`
    float j=floor(mod(id+.005,3.));
      float t0=ageOf(j);
      col=live()*1.54+plasma*bell(st.y-.5,.131);
      opacity=sin(st.y*3.14159)*smoothstep(.018,.127,t0)*(1.-smoothstep(.21,.63,t0))*(1.-smoothstep(.81,1.,st.x));
  `,"glow",1,o);e.strip(248,5,`
    float u=uv.x;
      float life=fract(seed.x+p*(.82+seed.y));
      float h=max(.0,life-u*(.026+.054*seed.y));
      float a=id*2.39996+p*.27+.33*h;
      float r=cloudRadius*(.24+seed.z*.65)*(1.-.32*h);
      vec2 b=polar(a)*r;
      pos=vec3(b.x,(1.-h)*eye().y,b.y)+vec3((uv.y-.5)*(.012+.019*seed.z)*(.15+.85*(1.-u)),0.,0.)*mat3(modelViewMatrix)/max(.0001,length(modelViewMatrix[0].xyz));
  `,`
    float life=fract(seed.x+p*(.82+seed.y));
      col=mix(current(),vec3(.66,.34,1.16),seed.y);
      opacity=pulse(.0,.61,3.28,4.12)*(.043+.14*charge()+.075*heat())*(1.-powerCut())*sin(life*3.14159)*sin(st.x*3.14159);
  `,"glow",1,o),e.flare(`
    float life=fract(seed.z+p*(.27+.46*seed.y));
      float a=id*2.39996-.36*p+life*.42;
      float d=blastRadius*(.21+seed.x*.83)*(.66+.47*life);
      vec2 b=polar(a)*d;
      pos=vec3(b.x,.16+(1.55+4.93*seed.y)*life,b.y);
      radius=vec2(.027+.116*seed.y)*sin(3.14159*life)*pulse(.24,1.38,3.68,4.799);

    radius/=max(.0001,length(modelViewMatrix[0].xyz));
  `,`
    col=mix(current(),gold,seed.z)*(.43+heat())*(glint(q)+.69*bell(r,.31));
     opacity=1.-powerCut();
  `,554,o);let z=e.strip(7,88,`
    float i=id;
     float u=uv.x;
     float root=floor((.2+.22*seed.x)*160.)/160.;
     vec3 from=spine(root,2.);
     vec3 hit=target(i);
     float t0=ageOf(2.)-.021*seed.z;
     float a=i*2.39996+1.47;
     float flicker=floor(max(0.,t0)*14.);
     float n=grain2(vec2(u*15.,flicker+id))-.5;
     float jag=grain2(vec2(u*53.,id))-.5;
     float reach=sin(u*3.14159);
     float offset=(1.12+.65*sin(8.*u+i)+1.21*n+.58*jag)*reach;
     pos=mix(from,hit,u);
     pos.xz+=polar(a)*offset+polar(a+1.57)*(1.66*n+.39*jag)*reach;
     pos.y+=reach*n*.79;
     pos+=vec3((uv.y-.5)*(.76-.39*u)*step(id+.5,echoes),0.,0.)*mat3(modelViewMatrix)/max(.0001,length(modelViewMatrix[0].xyz));
  `,`
    float a=ageOf(2.)-.021*seed.z;
     float w=st.y*2.-1.;
     col=plasma*bell(w,.084)*1.78+current()*(1.62*bell(w,.24)+.21*bell(w,.68));
     opacity=step(st.x,smoothstep(.044,.176,a))*smoothstep(.04,.15,a)*(1.-smoothstep(.202,.512,a));
  `,"glow",1,p),b=e.flare(`
    float a=ageOf(2.)-.021*seed.z;
     pos=target(id)+vec3(0.,.084,0.);
     radius=vec2(2.68,1.26)*step(id+.5,echoes)*burst(a-.169,.34);

    radius/=max(.0001,length(modelViewMatrix[0].xyz));
  `,`
    col=plasma*glint(q)*2.67+current()*bell(r,.54);
  `,7,o),C=e.strip(3,128,`
    float a=uv.x*tau;
     float t0=ageOf(id);
     float n=fbm(polar(a)*6.+2.1*t0)-.5;
     float d=cloudRadius*(.08+.76*smoothstep(-.012,.49,t0))*(1.+.1*n);
     vec2 q=polar(a)*d;
     pos=eye()+vec3(q.x,-1.06+2.14*n+1.45*(uv.y-.5),q.y);
  `,`
    float a=ageOf(id);
     float n=fbm(polar(st.x*tau)*9.+a*3.);
     float w=st.y-.41+.42*(n-.5);
     col=current()*(.31+.93*bell(w,.153))+plasma*.39*bell(w,.037);
     opacity=sin(st.y*3.14159)*smoothstep(.35,.78,n)*smoothstep(.017,.099,a)*(1.-smoothstep(.14,.412,a));
  `,"glow",2,o),g=e.strip(74,16,`
    float u=uv.x;
     float t0=p-2.847-.072*seed.z;
     float a=id*2.39996+.39*u;
     float spread=smoothstep(.0,.246,t0);
     float x=blastRadius*(.08+(.58+.54*seed.x)*u*spread);
     float y=(1.-smoothstep(.21,.69,t0))*spread*(.28+2.28*seed.y)*pow(u,1.34);
     vec2 b=polar(a)*x;
     pos=vec3(b.x,.067+y+(uv.y-.5)*(.63-.54*u)*spread,b.y);
  `,`
    float n=fbm(vec2(st.x*8.-p*4.,st.y*3.+id));
     float w=st.y-.44+.2*n;
     col=mix(current(),gold,seed.z)*bell(w,.24)+plasma*bell(w,.061);
     opacity=smoothstep(.18,.79,n)*(1.-st.x)*pulse(2.85,3.05,3.19,3.49);
  `,"glow",2,o),S=e.finish(),N=S.update;S.update=x=>{let a=x%S.timeline.duration;return l.visible=a>0&&a<4.79,B.visible=a>0&&a<4.73,k.visible=a>.57&&a<1.46,L.visible=a>1.46&&a<3.72,h.visible=a>.65&&a<3.72,R.visible=a>.72&&a<3.54,w.visible=a>1.65&&a<3.18,V.visible=a>1.5&&a<3.18,A.visible=a>1.69&&a<3.18,q.visible=a>1.51&&a<4.57,f.visible=a>1.51&&a<4.59,O.visible=a>1.52&&a<4.54,n.visible=a>1.52&&a<4.71,c.visible=a>1.52&&a<3.61,y.visible=a>1.52&&a<3.51,M.visible=a>.17&&a<1.43,u.visible=a>1.52&&a<4.1,i.visible=a>1.52&&a<3.84,t.visible=a>1.52&&a<3.49,s.visible=a>.21&&a<3.85,m.visible=a>1.52&&a<3.47,z.visible=a>2.85&&a<3.4,b.visible=a>2.97&&a<3.39,C.visible=a>1.52&&a<3.33,g.visible=a>2.84&&a<3.51,N(x)};let{framing:H,motion:F}=S.layout;H.translate(new X.Vector3(0,-.75,0)),F.min.set(-35,-1.1,-35),F.max.set(35,32,35);let P={...S,studioBounds:H,set(x){S.set(x);let a=Number(x.cloudHeight),G=Number(x.cloudRadius),_=Math.max(0,a-17)+.46*Math.max(0,G-18)+.71*Math.min(0,Math.max(a-15,G-16)),U=H.max.y+_;if(P.studioBounds.max.y===U)return;let K=H.clone();K.max.y=U,P.layout={...S.layout,framing:K},P.studioBounds=K}};return P}var ye={slug:"vfx-dark-lightning",category:"vfx",title:{zh:"\u8D64\u96F7\u8FDE\u51FB",en:"Crimson Lightning Barrage"},summary:{zh:"\u9AD8\u7A7A\u7684\u9ED1\u7D2B\u96F7\u4E91\u5411\u4E24\u4FA7\u94FA\u5F00\uFF0C\u5C18\u96FE\u5377\u5411\u843D\u70B9\u3002\u4E91\u5E95\u9AA4\u6697\uFF0C\u8D64\u96F7\u5288\u4E0B\uFF0C\u5916\u56F4\u8FFD\u96F7\u8FC7\u540E\uFF0C\u6700\u540E\u4E00\u51FB\u5728\u4E2D\u5FC3\u6380\u8D77\u788E\u5CA9\u3002",en:"Violet-black clouds spread overhead as dust spirals inward. The clouds dim, a crimson bolt strikes and smaller bolts sweep the perimeter. A final blast hurls rocks from the center."},aliases:{zh:["\u6697\u96F7\u98CE\u66B4","\u6697\u96F7\u98A8\u66B4","\u7BC4\u570D","\u5143\u7D20\u7279\u6548","\u95EA\u7535","\u8D64\u96F7","\u8FFD\u96F7","\u8D64\u96F7\u9023\u64CA"],en:["dark-lightning","Dark Lightning","area","Elemental VFX"]},terms:["procedural-noise","procedural-geometry","emission","particle-system"],controls:[{key:"boltWidth",type:"range",label:{zh:"\u4E3B\u96F7\u5BBD\u5EA6",en:"Bolt width"},default:1.44,min:.52,max:1.84,step:.01},{key:"bend",type:"range",label:{zh:"\u96F7\u9053\u66F2\u6298\u5EA6",en:"Bolt zigzag"},default:1,min:.42,max:1.45,step:.01},{key:"forks",type:"range",label:{zh:"\u5206\u53C9\u6570\u91CF",en:"Branch count"},default:14,min:4,max:24,step:1},{key:"echoes",type:"range",label:{zh:"\u8FFD\u96F7\u6570\u91CF",en:"Follow-up strikes"},default:7,min:0,max:9,step:1},{key:"cloudHeight",type:"range",label:{zh:"\u4E91\u5E95\u9AD8\u5EA6",en:"Cloud height"},default:16.8,min:8.5,max:19.5,step:.01},{key:"cloudRadius",type:"range",label:{zh:"\u96F7\u4E91\u534A\u5F84",en:"Cloud radius"},default:17.6,min:5.3,max:22,step:.01},{key:"blastRadius",type:"range",label:{zh:"\u51B2\u51FB\u534A\u5F84",en:"Blast radius"},default:7.2,min:3.55,max:7.7,step:.01},{key:"tint",type:"color",label:{zh:"\u4E3B\u8272",en:"Main color"},default:"#ff0326"},{key:"playRate",type:"range",label:{zh:"\u64AD\u653E\u500D\u7387",en:"Playback rate"},default:1,min:.1,max:2,step:.05}],elemental:{peak:1.7,model:!1}};import*as D from"three";var $=.49;function Oe(){let T=314159,e=()=>(T=Math.imul(T,1664525)+1013904223>>>0,T/4294967296),o=18,p=Math.PI*2/o,d=Array.from({length:o},(n,c)=>$+(c+(c%(o/2)===0?0:.6*(e()-.5)))*p),l=(n,c)=>new D.Vector2(c*Math.cos(n),c*Math.sin(n)),v=[.14,.37,.76,1.23].map((n,c)=>d.map((y,M)=>l(y+(c===3||M%(o/2)===0?0:(e()-.5)*.079),c===3?n:n*(.73+.49*e())))),B=[],k=[],L=[],h=[],R=[],w=[],V=[],A=0;function q(n){let c=n.reduce((i,t)=>i.add(t),new D.Vector2).divideScalar(n.length),y=-.019-.019*e(),M=Math.hypot(y,Math.max(...n.map(i=>i.distanceTo(c))));if(M>.114){let i=n.reduce((t,s)=>s.distanceToSquared(c)>t.distanceToSquared(c)?s:t);R.push(i.x,i.y),w.push(c.x,c.y,M),V.push(A)}function u(i,t,s,m){B.push(i.x,i.y,t),k.push(s,m),L.push(c.x,c.y,M),h.push(A)}for(let i=0;i<n.length;i++){let t=n[i],s=n[(i+1)%n.length],m=s.clone().sub(t),z=Math.abs(m.cross(c.clone().sub(t)))/m.length();for(let b of[0,y])u(c,b,z,0),u(t,b,0,0),u(s,b,0,0);u(t,0,0,1),u(t,y,1,1),u(s,y,1,1),u(t,0,0,1),u(s,y,1,1),u(s,0,0,1)}A++}for(let n=0;n<o;n++){let c=(n+1)%o;q([new D.Vector2,v[0][n],v[0][c]]);for(let y=1;y<v.length;y++){let M=v[y-1][n],u=v[y][n],i=v[y][c],t=v[y-1][c],s=[];if(y===v.length-1){let m=d[c]+(c===0?2*Math.PI:0)-d[n];for(let z=1;z<7;z++)s.push(l(d[n]+m*z/7,1.23))}e()<.35?e()<.5?(q([M,u,...s,i]),q([M,i,t])):(q([M,u,t]),q([u,...s,i,t])):q([M,u,...s,i,t])}}let f=new D.BufferGeometry;for(let[n,c,y]of[["position",B,3],["uv",k,2],["plateBounds",L,3],["tile",h,1]])f.setAttribute(n,new D.Float32BufferAttribute(c,y));f.computeVertexNormals();let O=new D.PlaneGeometry(1,1);return O.setAttribute("corner",new D.InstancedBufferAttribute(new Float32Array(R),2)),O.setAttribute("plateBounds",new D.InstancedBufferAttribute(new Float32Array(w),3)),O.setAttribute("tile",new D.InstancedBufferAttribute(new Float32Array(V),1)),{geometry:f,highlights:O,count:V.length}}var be=`
float stars(vec2 x,float cutoff){
 vec2 cell=floor(x);
 float k=hash(cell);
 vec2 offset=.18+.64*vec2(hash(cell+1.31),hash(cell+8.4));
 return smoothstep(cutoff,1.,k)*bell(length(fract(x)-offset),.067+.083*k);
}
`,Be=be+`
// A virtual landscape sampled with the reflected ray. All plates see the
// same horizon before release, including at oblique camera angles.
vec3 moonLake(vec2 x){
 float y=x.y+.21;
 float water=1.-smoothstep(-.012,.012,y);
 float ripple=grain2(x*vec2(13.,186.)+vec2(0.,sin(p*tau/3.6)*2.));
 vec2 s=vec2(x.x+.19*water*(ripple-.5),abs(y));
 vec2 m=s-vec2(-.18,.55);
 float d=length(m);
 float haze=fbm(s*vec2(2.5,8.)+s.y*1.35);
 vec3 c=vec3(.009,.008,.073)+vec3(.094,.09,.29)*haze;
 c+=vec3(.66,.16,.28)*bell(s.y,.22)+tint*(.52*bell(d,.55)+.56*bell(s.y,.09));
 c+=stars(s*23.,.826)*(tint+1.)+stars(s*43.,.944)*.55;
 float moon=(1.-smoothstep(.277,.287,d))*smoothstep(.24,.254,length(m-vec2(.096,.076)));
 c+=vec3(2.7,2.05,1.3)*moon + tint*(.29*bell(d-.28,.024)+.42*moon);
 float mountains=.032+.38*sq(fbm(vec2(s.x*5.,1.4)))+.12*abs(s.x);
 c=mix(c,vec3(.013,.021,.096)+tint*.21*bell(s.y,.06),1.-smoothstep(mountains-.007,mountains+.002,s.y));
 c=mix(c,c*vec3(.42,.54,.81)+tint*sq(ripple)*.18+
 vec3(1.6,1.1,.72)*smoothstep(.48,.95,ripple)*bell(m.x,.13+.23*s.y)*bell(y,.54),water);
 return c;
}
`;function xe(T){let e=Y(T,{duration:3.6,frame:[4.71,3.63,.88],floor:-1.82,view:[.15,.07,1],extent:3.6,fields:["split","twist","rim","depth"]}),{geometry:o,highlights:p,count:d}=Oe(),l=`
 const float cutAngle=${$};
 #ifdef IS_VERTEX
 attribute vec3 plateBounds;
 attribute float tile;
 #endif
 `,v=`
 id=tile;
 seed=vec3(hash(vec2(tile,4.)),hash(vec2(tile,18.)),hash(vec2(tile,73.)));
 vec2 pivot=plateBounds.xy;
 float r=length(pivot);
 vec2 cut=spin(-cutAngle)*pivot;
 float bank=sign(cut.y);
 // The two banks first slide as continuous halves. The impulse then
 // reaches the small plates along the fault before the heavier perimeter.
 float shear=pulse(.238,.324,.448,.716);
 float start=.441+.065*abs(cut.y)+.049*r+.03*seed.y;
 float age=max(0.,p-start);
 float burst=sat(age/(.225+.133*seed.x+.12*r));
 float release=1.-pow(1.-burst,3.);
 float mass=smoothstep(.09,.37,plateBounds.z);
 float capture=smoothstep(1.1+.53*seed.y,2.74-.31*mass,p);
 float home=smoothstep(2.47-.37*mass+.24*seed.z,3.19-.14*mass,p);
 float u=release*(1.-home);
 float drift=(age*.64+.76*capture)*u;
 vec3 v=source-vec3(pivot,0.);
 float tumble=twist*(u*(2.84-1.19*mass)+drift*(3.34-1.6*mass));
 mat2 roll=spin(.64*bank*u+drift*(seed.z-.14));
 mat2 pitch=spin(tumble*(seed.x-.42));
 mat2 yaw=spin(tumble*(seed.y-.52));
 v.yz=pitch*v.yz;
 v.xz=yaw*v.xz;
 v.xy=roll*v.xy;
 // Reconstruct each flight about the breach, letting some pieces dive
 // back through the opening while the others sweep towards the viewer.
 float lean=(seed.y-.5)*1.17;
 vec2 dir=polar(atan(cut.y,cut.x)+lean);
 vec2 kick=dir*(.19+1.46*sq(seed.x))*(1.67-.95*r)+
    vec2((seed.z-.45)*.41,bank*(.16+.23*seed.y));
 vec2 path=cut+kick*split*u;
 path=spin((.16+.61*seed.y)*drift+(1.6-mass)*capture*u)*path;
 path*=1.-capture*u*(.93-.43*mass);
 vec2 flight=spin(cutAngle)*(path-cut);
 flight.y-=.08*sq(drift);
 float clearance=max(.04,1.61-plateBounds.z-abs(pivot.y));
 float span=2.16-plateBounds.z-abs(pivot.x);
 flight.y/=pow(1.+sq(sq(flight.y/clearance)),.25);
 flight.x/=pow(1.+sq(sq(flight.x/span)),.25);
 flight+=spin(cutAngle)*vec2(-.087,.016)*bank*shear;
 pos=v+vec3(pivot+flight,0.);
 float throwZ=mix(-.96,2.38,seed.z)*(.75+.45*mass);
 pos.z+=depth*(.125*bank*shear+u*(throwZ+.44*sin(age*4.+tile)-capture*1.32));
`;return e.layer(o,`
 vec3 source=position;
 ${v}
  original=position.xy;
 `,`
 vec3 n=normalize(cross(dFdx(point3),dFdy(point3)));
 vec3 eye=normalize(point3-cameraPosition);
 float r=length(original);
 float a=atan(original.y,original.x);
 vec2 cut=spin(-cutAngle)*original;
 float hit=.261+.095*r+.037*abs(cut.y)+.036*cut.x;
 float fracture=smoothstep(hit,hit+.021,p)*(1.-smoothstep(3.21,3.53,p));
 float wave=bell(p-hit-.03,.038)+bell(p-.461-.066*r,.065);
 float open=pulse(.436,.761,2.55,3.16);
 float border=smoothstep(1.126,1.139,r);
 // Reconstruct a tangent pointing into the plate from edge-distance
 // derivatives, to catch a second reflection on the ground bevel.
 vec2 gradient=vec2(dFdx(st.x),dFdy(st.x));
 vec3 bevel=dFdx(point3)*gradient.x+dFdy(point3)*gradient.y;
 bevel/=max(.0000001,length(bevel));
 float bevelMask=fracture*(1.-smoothstep(.002,.027,st.x));
 vec3 normal=normalize(n-bevel*bevelMask*.58);
 vec3 ray=reflect(eye,normal);
 vec2 x=point3.xy+.98*ray.xy+.36*vec2(.15,.07);
 x=mix(x,original+ray.xy*.68,open);
 float strip=dot(ray,normalize(vec3(.81,-.51,.19)));
 vec3 silver=moonLake(x)*.65;
 float fres=pow(1.-sat(abs(dot(normal,eye))),3.);
 float band=strip+dot(point3.xy,vec2(.29,-.16));
 silver+=tint*(.19*bell(band-.38,.078)+.61*bell(band+.345,.029)+.16*fres);
 silver+=vec3(.26,.07,.56)*bell(band+.24,.10);
 vec3 rose=vec3(1.,.25,.42);
 vec3 gold=vec3(1.,.58,.186);
 vec3 prism=mix(tint,rose,smoothstep(-.45,.76,ray.x));
 // Project the hot orbit and split its reflected edge into spectral bands.
 vec2 reflected=spin(-cutAngle)*(point3.xy+.74*ray.xy+.24*ray.xy*point3.z);
 float horizon=reflected.y+.14*sin(reflected.x*3.+p*1.8);
 float light=strip+.66*dot(point3,vec3(.71,-.67,.35));
 float ring=length(reflected)-.48;
 vec3 flash=vec3(.003,.004,.026)+tint*(.027+.136*sq(ray.y)+.18*fres)
   +vec3(.12,.045,.55)*bell(light-.18,.21)
   +tint*(.32*bell(light+.23,.087)+.76*bell(light+.183,.016))
   +vec3(1.78,1.65,2.1)*(bell(light-.48,.037)+.53*bell(light-.55,.01))
   +gold*(.76*bell(horizon,.047)+1.78*bell(ring,.026))
   +rose*(.86*bell(horizon+.046,.017)+.42*bell(ring+.06,.039))
   +tint*(.78*bell(horizon-.049,.025)+.71*bell(ring-.062,.026));
 // Reflected star cloud breaks up broad faces, even away from the rim.
 vec2 samplePos=original*1.74+ray.xy*.91;
 float phase=samplePos.y+.74*samplePos.x+.12*sin(samplePos.x*5.+ray.y);
 float vapor=fbm(vec2(samplePos.x*2.6,phase*9.));
 float caustic=sin(phase*6.+vapor*1.8+point3.z);
 flash+=tint*(.41*bell(caustic,.19)+.68*bell(caustic-.25,.07))*sq(vapor+.13);
 flash+=stars(samplePos*17.,.85)*(.44+prism);
 flash+=vec3(.24,.08,.45)*sq(vapor)*bell(caustic-.18,.62);
 silver=mix(silver,flash,open*.881);
 float engraving=bell(r-1.213,.009)+.67*bell(r-1.15,.005)+
 .7*bell(r-1.18,.024)*smoothstep(.88,.986,cos(96.*a))+
 bell(abs(r-1.18)+.048*abs(sin(6.*a))-.023,.005);
 silver=mix(silver,vec3(.023,.008,.045)+gold*(.024+engraving)*(.94+.56*cos(a*3.+p*tau/1.8)),border);
 float weld=bell(p-3.14-.216*r,.051);
 float blackout=pulse(.243,.31,.439,.526);
 silver*=1.-blackout*.88;
 silver+=weld*(.21*tint+vec3(.28,.12,.04));
 float width=.003+min(.013,fwidth(st.x)*.83);
 float line=1.-smoothstep(0.,width,st.x);
 col=silver*(1.-.87*fracture*line)+fracture*rim*(
  line*(prism*(.15+.64*seed.y)+wave*2.3+weld*1.4)+
  bell(st.x-.021,.005)*prism*(.2+.21*wave)+.23*bevelMask*prism);
 if(st.y>.5){
   col=mix(vec3(.012,.01,.061),prism,.025+.16*sq(n.y)+.74*bell(strip+.35,.1));
   col+=rim*prism*(.91*bell(st.x,.115)+.41*bell(st.x-.84,.099));
 }
 `,"solid",1,l+`
 varying vec2 original;
 #ifndef IS_VERTEX
 `+Be+`
 #endif
 `),e.layer(p,`
 vec3 source=vec3(corner,0.);
 ${v}
 vec3 n=vec3(0.,0.,1.);
 n.yz=pitch*n.yz;
 n.xz=yaw*n.xz;
 n.xy=roll*n.xy;
 vec3 ray=reflect(normalize(pos-cameraPosition),n);
 float catchLight=bell(dot(ray,normalize(vec3(.83,-.41,.38)))-.28,.143);
 float size=(.079+.218*seed.x)*catchLight*rim*.82*pulse(.469,.626,2.42,2.95);
 pos+=vec3((uv*2.-1.)*size,.013)*mat3(modelViewMatrix);
 `,`
 vec2 q=st*2.-1.;
 col=mix(tint,vec3(1.,.66,.35),seed.y)+.83;
 opacity=glint(spin(-cutAngle)*q)+.21*bell(length(q),.38);
 `,"glow",d,l+`
 #ifdef IS_VERTEX
 attribute vec2 corner;
 #endif
 `),e.strip(1,52,`
 vec2 q=uv*2.-1.;
 float u=pulse(.403,.729,2.41,3.17);
 pos=vec3(spin(cutAngle)*q*1.86*(.31+.69*u),-.18-depth*.89*bell(length(q),.37));
 `,`
 vec2 q=st*2.-1.;
 float r=length(q);
 if(r>.999)discard;
 float show=pulse(.397,.576,2.81,3.15);
 vec2 uv=q+.06*spin(-cutAngle)*(normalize(cameraPosition-point3).xy-vec2(.15,.07))*(1.-r*r);
 float d=length(uv);
 float phi=atan(uv.y,uv.x);
 float pull=smoothstep(.434,1.1,p)+p*.49+.84*smoothstep(1.44,2.65,p);
 float spinAngle=phi-4.3*sqrt(d)-pull;
 vec2 turbulence=polar(spinAngle)*d;
 float nebula=fbm(turbulence*5.);
 float dust=fbm(turbulence*14.+nebula);
 float stream=sq(.5+.5*sin(3.*spinAngle-3.4*d+4.28*nebula));
 float horizon=.235+.032*bell(p-.72,.29)+.012*sin(p*5.);
 float lip=d-horizon;
 vec3 purple=vec3(.27,.026,1.);
 vec3 amber=vec3(1.36,.385,.092);
 vec3 pearl=mix(tint,vec3(.79,.24,1.),smoothstep(-.4,.5,uv.x));
 vec3 haze=purple*(.47+1.25*stream)*sq(nebula+.12*dust)+.49*pearl*stream*pow(dust,3.);
 float threads=sin(13.*spinAngle-8.*d+nebula*7.);
 haze+=pearl*.23*bell(threads,.23)*stream*dust;
 haze+=stars(turbulence*37.,.95)*1.74+stars(q*23.,.915)*.83;
 float outer=1.-smoothstep(.48,.95,r+.28*(.5-nebula));
 col=vec3(.002,.001,.014)+haze*smoothstep(.0,.17,lip);
 float glare=.5+.5*cos(phi-2.1+.68*p);
 col+=(amber*glare+.36*pearl)*(.43*bell(lip,.033)+.14*bell(lip,.105));
 col+=mix(pearl,amber,glare)*2.1*bell(lip,.009)+vec3(1.8,1.6,1.4)*bell(lip,.0038);
 col+=pearl*bell(lip+.014,.003)*.51;
 // Bend the distant stream around the shadow. Its foreground arc
 // crosses the lower half, leaving a dark, readable silhouette.
 float farBank=uv.y-1.13*horizon*exp(-sq(uv.x/(1.26*horizon)));
 float nearBank=uv.y+.068*exp(-sq(uv.x/.48));
 float fog=fbm(vec2(uv.x*2.5-p*1.72,nearBank*48.));
 float lane=nearBank+.019*(fog-.5);
 float detail=.36+.64*sq(sin(lane*182.+nebula*4.));
 vec3 plasma=mix(vec3(.97,.12,.46),amber,smoothstep(-.037,.023,lane));
 plasma=mix(plasma,tint,smoothstep(.18,.68,uv.x));
 float arc=bell(lane,.009)+detail*bell(lane,.046)*fog;
 float farGlow=bell(farBank,.055)*(.46+.29*sin(212.*farBank+nebula*3.));
 vec3 farColor=plasma*(.54*farGlow+1.45*bell(farBank,.009)+.18*bell(farBank,.097));
 col+=farColor*smoothstep(-.017,.021,lip)*bell(uv.x,.51);
 col+=plasma*(1.26*arc+.24*bell(lane,.067))*bell(uv.x,.66)
     +vec3(1.56,.94,.68)*bell(nearBank,.004)*bell(uv.x,.63);
 col+=tint*.82*bell(nearBank+.039,.003)*fog;
 opacity=show*max(outer,bell(lane,.052)*(1.-smoothstep(.71,.998,r)));
 `,"glass",52,`const float cutAngle=${$};`+be),e.strip(1,1,`
 vec2 q=uv*2.-1.;
 pos=vec3(spin(cutAngle)*(q*vec2(2.93,.7)),.156);
 `,`
 vec2 q=st*2.-1.;
 float front=mix(-1.16,1.26,smoothstep(.177,.318,p));
 float x=q.x;
 float y=q.y+.021*x*x;
 float gate=smoothstep(0.,.14,front-x)*(1.-smoothstep(.452,.748,p));
 float attack=pulse(.184,.273,.313,.445);
 float tear=pulse(.411,.461,.49,.676);
 float edge=1.-smoothstep(.42,1.,abs(x));
 float streak=bell(y,.009)+.35*bell(y,.045)+.081*bell(y,.152);
 float trail=grain2(vec2(x*9.-p*47.,y*51.));
 vec3 fire=mix(vec3(1.74,.52,.12),tint+.35,smoothstep(-.06,.07,y));
 col=fire*(.79+attack+tear)+.42;
 opacity=edge*gate*(streak*(1.+.58*attack)+
   (.64*attack+.67*tear)*sq(trail)*bell(y,.21)+tear*.71*bell(y,.26)*bell(x,.25));
 `,"glow",1,`const float cutAngle=${$};`),e.flare(`
 float x=mix(-2.4,2.4,smoothstep(.177,.318,p));
 pos=vec3(polar(${$})*x,.19);
 radius=vec2(.76,.92)*pulse(.19,.22,.285,.33);
 `,`col=vec3(2.9,1.7,.76);opacity=glint(spin(-${$})*q)+.46*bell(r,.33);`),e.strip(152,6,`
 float age=p-.419-.108*seed.z;
 float u=sat(age/(.38+.69*seed.y));
 float tail=max(0.,u-(1.-uv.x)*(.03+.126*seed.z));
 float travel=(1.-pow(1.-tail,3.))*(1.09+1.47*seed.y)*(.45+.76*split);
 vec2 dir=polar(id*2.4+seed.x+.24*tail);
 float thick=(.004+.017*pow(seed.x,5.))*sin(uv.x*3.14159)*sat(age*18.)*(1.-u);
 pos=vec3(dir*(.08+travel)+vec2(-dir.y,dir.x)*thick*(uv.y*2.-1.),.08+depth*travel*(seed.z-.22));
 pos.y-=.36*tail*tail;
 `,`
 col=mix(tint,vec3(1.,.55,.23),seed.z)*(1.2+sq(st.x)*2.);
 opacity=smoothstep(.0,.85,st.x)*smoothstep(-1.76,-1.5,point3.y);
 `),e.flare(`
 float u=sat((p-.51-seed.z*.19)/(.62+seed.y*1.18));
 float dist=(1.-pow(1.-u,4.))*(.59+1.61*seed.x)*(.33+split);
 pos=vec3(polar(id*2.4+.68*u)*dist,.09+depth*(seed.z-.28)*dist);
 pos.y-=.38*u*u;
 radius=smoothstep(-1.74,-1.57,pos.y)*vec2(.026+.157*pow(seed.y,7.))*pulse(.51,.66,1.38,2.66)*sin(u*3.14159);
 `,`
 col=mix(tint,vec3(1.,.66,.32),seed.z)+.64;
 opacity=glint(spin(id+p)*q)*(.37+sq(sin(p*6.+id)));
 `,154),e.flare(`
 float u=sat((p-3.08-seed.x*.16)/.22);
 pos=vec3(polar(id*2.4)*(.13+1.07*seed.x),.054);
 radius=vec2(.058+.143*seed.y)*sq(sin(.5*tau*u));
 `,"col=vec3(1.7,1.28,.79);opacity=glint(spin(id)*q);",36),e.strip(117,18,`
 float age=sat((p-.523-.9*seed.z)/(.91+.78*seed.x));
 float tail=max(0.,age-(1.-uv.x)*(.03+.14*seed.z));
 float r=mix(1.17+.76*seed.y,.31,sq(tail));
 float theta=id*2.4+tail*(1.73+2.4*sq(tail));
 float size=(.0028+.011*sq(seed.z))*sin(uv.x*tau*.5)*sin(age*tau*.5);
 vec2 plane=polar(theta)*(r+size*(2.*uv.y-1.));
 plane.y*=.46+.53*seed.y;
 pos=vec3(spin(${$})*plane,-.08+depth*(.71*sin(theta)+.24-.89*sq(age)));
 `,`
 col=mix(vec3(1.83,.42,.16),tint+.61,seed.y);
 opacity=sq(st.x)*(.28+.67*seed.x)*smoothstep(-1.81,-1.62,point3.y);
 `),e.disk("pos=vec3(q*2.34,.061);",`
 float wave=sat((p-.436)/.53);
 float noise=fbm(q*6.);
 float ring=r-.09-.85*(1.-pow(1.-wave,2.))+.047*(noise-.5);
 col=mix(tint,vec3(.72,.21,1.),wave)+.28;
 opacity=pulse(.436,.485,.534,.83)*(bell(ring,.004)+.49*bell(ring+.027,.023))*
 smoothstep(.22,.74,noise)*smoothstep(-1.75,-1.25,point3.y);
 `),e.flare("pos.z=.23;radius=vec2(1.43,1.72);",`
 float hit=pulse(.42,.453,.47,.536)+.31*pulse(3.07,3.145,3.16,3.37);
 col=tint*2.1+vec3(.6,.33,.55);
 opacity=(.12*pulse(.174,.245,.268,.36)+hit)*(1.23*glint(spin(-${$})*q)+.29*bell(length(q*vec2(2.,1.)),.45));
 `),e.finish()}var we={slug:"mirror-fracture",category:"vfx",title:{zh:"\u955C\u754C\u7834\u788E",en:"Mirror Fracture"},summary:{zh:"\u955C\u9762\u4ECE\u4E2D\u5FC3\u5F00\u88C2\uFF0C\u68F1\u955C\u788E\u7247\u5404\u81EA\u7FFB\u8F6C\uFF0C\u9732\u51FA\u6DF1\u5904\u7684\u7D2B\u8272\u661F\u4E91\u3002",en:"A mirror cracks from its center. Prism shards tumble apart to expose a violet nebula."},aliases:{zh:["\u788E\u73BB\u7483","\u955C\u5B50","\u7A7A\u95F4\u7834\u788E","\u5143\u7D20\u7279\u6548"],en:["fracture","mirror fracture","Elemental VFX"]},terms:["fresnel-rim","keyframe-animation"],controls:[{key:"split",type:"range",label:{zh:"\u7834\u788E\u5E45\u5EA6",en:"Separation"},default:.65,min:.1,max:1,step:.01},{key:"twist",type:"range",label:{zh:"\u7FFB\u8F6C\u89D2\u5EA6",en:"Tumble"},default:1,min:.1,max:1.6,step:.05},{key:"rim",type:"range",label:{zh:"\u955C\u8FB9\u4EAE\u5EA6",en:"Edge light"},default:1,min:.1,max:2,step:.05},{key:"depth",type:"range",label:{zh:"\u7EB5\u6DF1\u504F\u79FB",en:"Depth offset"},default:.65,min:0,max:1,step:.05},{key:"tint",type:"color",label:{zh:"\u4E3B\u8272",en:"Main color"},default:"#7edeff"},{key:"playRate",type:"range",label:{zh:"\u64AD\u653E\u500D\u7387",en:"Playback rate"},default:1,min:.1,max:1.5,step:.05}],elemental:{peak:1.04,model:!1}};var Z=(T,e)=>({make:T,def:Object.fromEntries(e.controls.map(o=>[o.key,o.default]))}),dt={"astral-seal":Z(ce,pe),"rift-strike":Z(de,ue),"meteor-fall":Z(ve,he),"vfx-dark-lightning":Z(ge,ye),"mirror-fracture":Z(xe,we)};export{dt as default};
