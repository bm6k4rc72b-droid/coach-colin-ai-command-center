// ===== Solmar, rebuilt: the city's plan (6t) turned into meshes the first time you arrive. The cars, palms, lamps,
// shopfront awnings, balconies, beach furniture and guns are modelled in Blender (tools/mifblender/models/solkit.py)
// and drawn as instances; the streets, facades and sea are shaders. Every window is a room you can see into. =====
const SOLKIT_SRC = /*__SOLKIT_GLB__*/ '';
const SCITY = { geo: null, loading: null, group: null, built: false, props: null, mats: {}, uni: { uNight: { value: 0 }, uTime: { value: 0 }, uWet: { value: 0 } }, bucketT: 0, sig: null, cyc: 0 };

function solKitLoad() {
  if (SCITY.loading) return SCITY.loading;
  return (SCITY.loading = (async () => {
    if (!SOLKIT_SRC) return null;
    try {
      if (!GLTF_LIBS) GLTF_LIBS = Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')]);
      const [{ GLTFLoader }, { MeshoptDecoder }] = await GLTF_LIBS, bin = await glbBytes(SOLKIT_SRC), loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
      const gltf = await loader.parseAsync(bin.buffer, ''), geo = {}; gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return; const [piece, slot] = o.name.split('-'); if (!slot) return;
        const src = o.geometry, g = new THREE.BufferGeometry();
        for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) { const a = src.attributes[k]; if (!a) continue; const f = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) { f[i * n] = a.getX(i); f[i * n + 1] = a.getY(i); if (n > 2) f[i * n + 2] = a.getZ(i); } g.setAttribute(k, new THREE.BufferAttribute(f, n)); }
        if (src.index) g.setIndex(Array.from(src.index.array)); g.applyMatrix4(o.matrixWorld); g.computeBoundingSphere(); (geo[piece] ||= {})[slot] = g;
      });
      SCITY.geo = geo; return geo;
    } catch (e) { console.warn('Solmar kit', e && e.message); return null; }
  })());
}

// ---------------------------------------------------------------- materials
const SOL_NOISE = `
float sh1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float svn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(sh1(i),sh1(i+vec2(1,0)),f.x),mix(sh1(i+vec2(0,1)),sh1(i+vec2(1,1)),f.x),f.y); }
float sfb(vec2 p){ return svn(p)*.55+svn(p*2.13+7.1)*.28+svn(p*4.7+3.3)*.17; }`;
// shaders write albedo, roughness, metalness, normal and glow into these, and the standard material lights them
function solShade(mat, vPars, vMain, fPars, fMain, key) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, SCITY.uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vPars).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vMain);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uNight,uTime,uWet;\nvec3 bAlb,bEmi,bN; float bR,bM,bA;\n${SOL_NOISE}\n${fPars}`)
      .replace('#include <color_fragment>', `bAlb=vec3(.5);bEmi=vec3(0.);bN=vec3(0.,1.,0.);bR=.8;bM=0.;bA=1.;\n${fMain}\n diffuseColor=vec4(bAlb,bA);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=bR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=bM;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize((viewMatrix*vec4(bN,0.)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=bEmi;');
  };
  mat.customProgramCacheKey = () => 'sol-' + key; return mat;
}
// kit pieces carry their colour and baked shade per vertex, roughness and metalness in the uv
function solKitMat(o = {}, key = 'k', sway = false) {
  const m = new (o.clear ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ vertexColors: true, roughness: 1, metalness: 1, side: o.side || THREE.FrontSide, transparent: !!o.transparent, opacity: o.opacity ?? 1, envMapIntensity: o.env ?? 1, ...(o.clear ? { clearcoat: 1, clearcoatRoughness: 0.04 } : {}) }); if (o.depthWrite === false) m.depthWrite = false;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, SCITY.uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRM; uniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vRM=uv;' + (sway ? '\n#ifdef USE_INSTANCING\n float sw=max(0.,length(position.xz-vec2(0.))-.2)*.05, ph=uTime*1.3+instanceMatrix[3].x*.7+instanceMatrix[3].z*.4; transformed.y+=sin(ph*1.7+position.x*1.3+position.z)*sw; transformed.x+=sin(ph)*sw*1.2; transformed.z+=cos(ph*.8)*sw;\n#endif' : ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRM; uniform float uNight;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vRM.x,.04,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=clamp(vRM.y,0.,1.);');
    if (!o.clear && !o.glow) { s.vertexShader = s.vertexShader.replace('varying vec2 vRM;', 'varying vec2 vRM; varying float vWy;').replace(' vRM=uv;', ' vRM=uv; vWy=position.y;'); s.fragmentShader = s.fragmentShader.replace('varying vec2 vRM;', 'varying vec2 vRM; varying float vWy;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.66,.36)*uNight*(.10+.34*exp(-vWy*.16));'); }
    if (o.glow) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=vColor.rgb*(${o.glow});`);
    if (sway) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.9,.5)*.10*(1.-uNight);\n#include <emissivemap_fragment>');
  };
  m.customProgramCacheKey = () => 'solkit-' + key; return m;
}
function solMats() {
  const M = SCITY.mats; if (M.solid) return M;
  M.solid = solKitMat({}, 'solid'); M.paint = solKitMat({}, 'solid'); M.leaf = solKitMat({ side: THREE.DoubleSide }, 'leaf', true); M.neon = solKitMat({ glow: '(.35+3.2*uNight)' }, 'neon'); M.head = solKitMat({ glow: '(.5+3.*uNight)' }, 'head'); M.tail = solKitMat({ glow: '(.25+1.2*uNight)' }, 'tail');
  M.glass = solKitMat({ transparent: true, opacity: 0.55, depthWrite: false, env: 1.6 }, 'solid'); return M;
}

const SOL_FACADE_V = `attribute vec4 aDim; attribute vec4 aMis; attribute vec3 aCol; varying vec3 vBp,vBn,vRay,vBc; flat varying vec4 vDim,vMis;`;
const SOL_FACADE_F = `varying vec3 vBp,vBn,vRay,vBc; flat varying vec4 vDim,vMis;
vec3 pal(float h){ return .5+.45*cos(6.283*(h+vec3(0.,.33,.67))); }
// look through a window into a box room: where the ray lands decides wall, floor, ceiling, furniture
vec3 room(vec2 p, vec2 sz, float dep, vec3 d, float h, float shop){
  vec2 dd=vec2(abs(d.x)<.001?.001:d.x, abs(d.y)<.001?.001:d.y);
  vec2 t2=(step(0.,dd)*sz-p)/dd; float tz=dep/d.z, t=min(min(t2.x,t2.y),tz); vec3 q=vec3(p,0.)+d*t;
  vec3 wall=mix(vec3(.86,.8,.7),pal(h*7.3),.35), c; 
  if(tz<=t2.x&&tz<=t2.y){ c=wall; vec2 f=fract(q.xy*vec2(.62,.8)+h*3.); if(shop<.5){ float a=step(.25,f.x)*step(f.x,.75)*step(.35,f.y)*step(f.y,.8)*step(1.1,q.y); c=mix(c,pal(h*3.+floor(q.x*.62)*.37)*.6,a); } }
  else if(t2.y<t2.x){ c=d.y>0.?vec3(.95)+step(.7,fract(q.z*.4))*step(abs(q.x-sz.x*.5),sz.x*.16)*2.2:mix(vec3(.34,.2,.1),vec3(.5,.48,.45),step(.5,fract(h*5.))); }
  else c=wall*.82;
  float tm=dep*(shop>.5?.45:.62)/d.z; vec3 m=vec3(p,0.)+d*tm;
  if(tm<t){ float k=floor(m.x*(shop>.5?1.1:.8)+h*9.), hh=sh1(vec2(k,h*31.)); float top=shop>.5?(hh>.35?1.75:.0):(hh>.4?.35+hh*.8:.0); if(m.y<top){ c=pal(hh*3.1+h)*.42; if(shop>.5){ vec2 g=floor(m.xy*vec2(5.,3.2)); c=pal(sh1(g+h*17.))*.75; c*=.55+.45*step(.16,fract(m.y*3.2)); } } }
  return c*mix(1.,.5,clamp(q.z/dep,0.,1.));
}
void facade(){
  vec3 N=vBn, dim=vDim.xyz, P=vBp; float st=vDim.w, seed=vMis.x, gh=vMis.y; vec3 col=vBc; bN=N; bA=1.;
  if(abs(N.y)>.5){ float n=sfb(P.xz*1.7+seed); bAlb=mix(vec3(.33,.32,.31),vec3(.5,.49,.47),n)*(st>4.5?col*1.2:vec3(1.)); bAlb*=.8+.2*step(.03,fract(P.x*.17)); bR=.92; return; }
  vec3 T=vec3(N.z,0.,-N.x); float W=abs(N.x)>.5?dim.z:dim.x, u=dot(P,T)+W*.5, v=P.y; vec3 r=normalize(vRay), d=vec3(dot(r,T),r.y,max(-dot(r,N),.03));
  float fid=dot(N,vec3(1.,0.,2.))+seed, px=max(fwidth(u),fwidth(v)), grime=sfb(vec2(u*.35+fid*9.,v*.12)), fine=svn(vec2(u,v)*7.);
  if(st>4.5){ float k=st>5.5?9.:22., w=u*k*(st>5.5?1.:.5), s=sin(w), f=clamp(1.-px*k*.6,0.,1.); bN=normalize(N+T*cos(w)*.45*f); bAlb=col*(.72+.28*grime)*(1.+s*.08*f); bR=.45+.25*grime; bM=.25; bAlb=mix(bAlb,vec3(.16,.07,.03),smoothstep(.62,.85,grime+.25*exp(-v*1.5))*.7); bAlb*=.65+.35*smoothstep(0.,1.2,v); return; }
  // plaster, with rain streaks and a darker foot
  vec3 wall=col*(.86+.16*grime)*(.96+.06*fine); if(st>2.5){ vec2 b=vec2(u*3.6,v*11.); b.x+=.5*step(1.,mod(b.y,2.)); vec2 g=fract(b); float mo=max(step(g.x,.05),step(g.y,.12)); wall=mix(wall*(.82+.3*sh1(floor(b))),vec3(.55,.52,.48),mo*(1.-smoothstep(.02,.12,px))*.7); }
  wall*=.72+.28*smoothstep(0.,1.4,v); float warm=exp(-v*.22)*uNight;
  bAlb=wall; bR=st>1.5?.78:.7; bM=0.; bEmi=wall*vec3(1.,.62,.34)*.22*warm;
  if(st<.5){ float band=mod(v-4.15,3.3); bAlb=mix(bAlb,mix(vec3(.97,.95,.9),col.zxy,.25)*(.9+.1*grime),step(4.15,v)*(step(band,.26)+step(.36,band)*step(band,.46))); }
  if(v>dim.y-.75){ bAlb=mix(wall,vec3(.95,.92,.86),.55); return; }
  bool shop=gh>.5&&v<gh; float cw,fh,x0,x1,y0,y1,dep=4.6,rec=.24,id,n,ci,cu,fv,fl=0.;
  if(shop){ n=max(1.,floor(W/5.2)); cw=W/n; ci=floor(u/cw); cu=u-ci*cw; fv=v; fh=gh; x0=.3; x1=cw-.3; y0=.42; y1=3.0; dep=7.; rec=.4;
    if(v>3.15&&v<3.85){ float hh=sh1(vec2(ci,fid)); vec3 sc=pal(hh*5.); bAlb=mix(sc*.35,vec3(.06),step(.5,fract(hh*9.))); float gl=step(.12,fract(u*2.4))*step(.3,sh1(vec2(floor(u*2.4),fid)))*step(3.32,v)*step(v,3.68)*step(1.1,cu)*step(cu,cw-1.1); bEmi+=mix(vec3(1.),sc*1.6,.6)*gl*(.35+2.4*uNight); bR=.4; return; } }
  else { float b0=gh>4.3?gh:gh>.5?4.15:0.; fh=st>.5&&st<1.5?3.7:3.3; cw=st<.5?3.1:st<1.5?3.:st<2.5?4.3:3.5; n=max(1.,floor(W/cw)); cw=W/n; ci=floor(u/cw); cu=u-ci*cw; fl=floor((v-b0)/fh); fv=v-b0-fl*fh; if(v<b0) return;
    if(st<.5){ x0=.5; x1=cw-.5; y0=.95; y1=2.55; } else if(st<1.5){ x0=.05; x1=cw-.05; y0=.72; y1=fh-.05; rec=.06; } else if(st<2.5){ x0=.3; x1=cw-.3; y0=.2; y1=2.7; } else { x0=.95; x1=cw-.95; y0=.85; y1=2.6; } }
  id=sh1(vec2(ci*1.7+fid*13.,fl*3.1+seed)); float h2=sh1(vec2(id*91.,fl+ci));
  // recess: slide the ray back to the glass and see whether the reveal gets in the way
  vec2 g0=vec2(cu,fv), g=g0+d.xy/d.z*rec; float inOut=step(x0,g0.x)*step(g0.x,x1)*step(y0,g0.y)*step(g0.y,y1), inG=step(x0,g.x)*step(g.x,x1)*step(y0,g.y)*step(g.y,y1);
  float far=smoothstep(.12,.7,px/cw*2.);
  if(inOut<.5&&far<.99){ if(st>.5&&st<1.5&&!shop){ bAlb=mix(vec3(.2,.21,.22),col*.5,step(.06,g0.x)*step(g0.x,cw-.06)); bM=.7; bR=.3; } 
    float sill=step(x0-.12,g0.x)*step(g0.x,x1+.12)*step(y0-.14,g0.y)*step(g0.y,y0); bAlb=mix(bAlb,vec3(.9,.87,.8),sill*step(.1,rec)*(shop?.2:1.)); bAlb*=1.-.35*smoothstep(.35,0.,abs(g0.y-y0+.32))*step(g0.y,y0-.14)*step(.1,rec)*step(x0,g0.x)*step(g0.x,x1); if(far<.01) return; }
  vec3 ga,ge; float gm,gr=.05; 
  if(inG<.5&&inOut>.5){ ga=bAlb*.55; ge=bEmi; gm=0.; gr=.8; }
  else { float fr=.055, pane=(x1-x0)/(shop?2.:st>1.5&&st<2.5?3.:2.), mx=mod(g.x-x0,pane), fm=max(max(step(mx,fr),step(pane-fr,mx)),max(step(g.y-y0,fr),step(y1-g.y,fr))); if(st<.5&&!shop) fm=max(fm,step(abs(g.y-mix(y0,y1,.66)),.03));
    vec3 rc=room(g,vec2(cw,fh),dep,d,id,shop?1.:0.); float on=shop?1.:step(1.-(.08+.5*uNight),h2); vec3 lt=mix(vec3(1.,.72,.42),vec3(.75,.88,1.),step(.72,fract(id*7.))); if(!shop&&fract(id*13.)>.9) lt=vec3(.35,.55,1.2);
    float cur=shop?0.:step(.45,fract(id*17.))*max(step(g.x,x0+(x1-x0)*.24*fract(id*23.)*2.),step(x1-(x1-x0)*.24*fract(id*29.)*2.,g.x)); rc=mix(rc,vec3(.82,.76,.68)*(.75+.25*sin(g.x*38.)),cur);
    ge=rc*lt*on*(shop?.16+.5*uNight:.06+.62*uNight); ga=st>.5&&st<1.5&&!shop?mix(col,vec3(.6,.72,.8),.3)*.62:mix(vec3(.2,.25,.27),rc*.2,.5); gm=st>.5&&st<1.5&&!shop?.92:.55; if(st>.5&&st<1.5&&!shop) ge*=.55;
    bN=normalize(N+T*(id-.5)*.035+vec3(0.,(h2-.5)*.03,0.)); if(fm>.5){ ga=st<.5?vec3(.85,.84,.8):vec3(.07); ge*=0.; gm=.2; gr=.4; bN=N; } ga*=.55+.45*smoothstep(0.,.35,min(min(g0.x-x0,x1-g0.x),y1-g0.y)); }
  vec3 av=mix(wall,ga,st>.5&&st<1.5?.85:.42); float litav=shop?.8:.3*uNight;
  bAlb=mix(ga,av,far); bEmi=mix(ge,vec3(1.,.75,.5)*.35*litav,far); bM=mix(gm,st>.5&&st<1.5?.8:.2,far); bR=mix(gr,st>.5&&st<1.5?.14:.5,far); if(far>.5) bN=N;
}`;
function solBuildings(list) {
  const g = new THREE.InstancedBufferGeometry(), box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0); g.index = box.index; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, box.attributes[k]);
  const n = list.length, dim = new Float32Array(n * 4), mis = new Float32Array(n * 4), col = new Float32Array(n * 3), c = new THREE.Color(), m = new THREE.Matrix4();
  const mat = solShade(new THREE.MeshStandardMaterial({ envMapIntensity: 1.25 }), SOL_FACADE_V, 'vBp=position*aDim.xyz; vBn=normal; vDim=aDim; vMis=aMis; vBc=aCol; vRay=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz-cameraPosition;', SOL_FACADE_F, 'facade();', 'facade');
  const I = new THREE.InstancedMesh(g, mat, n);
  list.forEach((b, i) => { dim.set([b.w, b.h, b.d, b.st], i * 4); mis.set([b.seed, b.gh, b.y, 0], i * 4); c.set(b.col); col.set([c.r, c.g, c.b], i * 3); I.setMatrixAt(i, m.makeScale(b.w, b.h, b.d).setPosition(b.x - SOL.C.x, b.y, b.z)); });
  g.setAttribute('aDim', new THREE.InstancedBufferAttribute(dim, 4)); g.setAttribute('aMis', new THREE.InstancedBufferAttribute(mis, 4)); g.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3));
  I.castShadow = I.receiveShadow = true; I.frustumCulled = false; return I;
}

// streets, pavements, park, promenade and beach, all from where the pixel is in the city
const SOL_GROUND_F = `varying vec3 vG,vGn;
float ln(float x,float w,float a){ return 1.-smoothstep(w,w+a,abs(x)); }
void ground(){
  vec2 p=vG.xz; float aa=max(fwidth(p.x),fwidth(p.y))+.004, nd=1.-smoothstep(.03,.25,aa); vec2 rs=mod(p+30.,60.)-30., ar=abs(rs), bc=mod(p,60.)-30.; float n1=sfb(p*.35), n2=svn(p*9.), n3=sfb(p*.06+4.); vec2 gr=vec2(0.);
  bool grid=p.x>-247.&&p.x<187.&&abs(p.y)<247.; float pool=0.;
  if(p.x>-260.&&p.x<192.&&abs(p.y)<250.){ vec2 q=vec2(ar.x-6.2, abs(bc.y)); float a=min(min(q.y,abs(q.y-21.)),40.); pool=exp(-(q.x*q.x*.055+a*a*.045)); }
  if(vG.y<.1&&grid){
    // asphalt: aggregate, patches, tyre tracks, tar-filled cracks and old oil
    float a=.055+.03*n1+.022*n2*nd; vec3 c=vec3(a,a*1.0,a*1.04); bool ns=ar.x<7., ew=ar.y<7., jn=ns&&ew; float s=ns?rs.x:rs.y, al=ns?rs.y:rs.x, w=abs(s), l=abs(al);
    float patchy=step(.74,svn(floor(p*vec2(.09,.14))+3.)); c*=1.-.28*patchy; c*=1.-.22*exp(-pow((abs(w-3.4)-.8)*2.4,2.)); c=mix(c,vec3(.02),.55*smoothstep(.62,.8,sfb(p*.7+11.))*exp(-pow((w-3.4)*1.3,2.)));
    float ck=abs(svn(p*.55+vec2(svn(p*1.7)*1.2))-.5); c=mix(c,vec3(.018),(1.-smoothstep(.0,.007+aa*.1,ck))*.7*nd*smoothstep(.55,.7,sfb(p*.11+21.)));
    bR=.82-.2*n1; float wear=.62+.38*svn(p*3.1); vec3 wh=vec3(.72,.71,.68), yl=vec3(.78,.5,.07); float m=0.;
    if(!jn){ float dy=ln(w-.17,.055,aa); if(l>12.) c=mix(c,yl,dy*wear); m=ln(w-5.12,.05,aa)*step(12.,l)*step(.5,fract(al/6.)); m=max(m,ln(w-5.12,.05,aa)*step(12.,l)*0.); if(l>7.7&&l<10.7) m=max(m,smoothstep(.25,.25-aa,abs(fract(s*.92)-.5))*smoothstep(7.,6.7,w));
      float ap=s*al*(ns?-1.:1.); if(ap>0.) m=max(m,ln(l-11.5,.2,aa)*step(.4,w)*step(w,6.8)); 
      if(ap>0.&&l>14.&&l<18.5&&w>2.6&&w<4.2){ vec2 q=vec2(w-3.4,l-16.2); float ar2=max(ln(q.x,.08,aa)*step(abs(q.y),1.6), step(-1.9,q.y)*step(q.y,-.9)*step(abs(q.x),(q.y+1.9)*.42)); m=max(m,ar2*.9); } }
    c=mix(c,wh,m*wear); if(l>10.&&!jn){ vec2 mh=vec2(s-1.7,mod(al+4.,20.)-10.); float r=length(mh); c=mix(c,vec3(.05,.048,.045)*(1.+.5*step(.5,fract(r*7.))),step(r,.36)); if(r<.36){ bM=.6; bR=.45; } }
    float gut=smoothstep(6.2,7.,jn?0.:w); c*=1.-.35*gut; float wet=smoothstep(.56,.72,n3+.2*n1+.12*gut)*(.35+.65*uWet); bR=mix(bR,.1,wet); c*=1.-.35*wet; bAlb=c; gr=vec2(svn(p*9.+vec2(.3,0.))-n2,svn(p*9.+vec2(0.,.3))-n2)*.35*nd*(1.-wet);
  } else if(p.x<207.&&p.x>187.&&abs(p.y)<250.&&vG.y>.1){ // the promenade: a wave of coral and cream tiles
    float wv=sin(p.y*.42+sin(p.x*.8)*.9)+sin((p.x-197.)*1.05); vec3 c=mix(vec3(.74,.66,.56),vec3(.72,.36,.32),smoothstep(-.06,.06,wv-.2)); c=mix(c,vec3(.24,.42,.44),smoothstep(-.06,.06,-wv-1.1)); vec2 g=fract(p*2.5); float jt=max(step(g.x,.05),step(g.y,.05))*nd; c*=.86+.2*sh1(floor(p*2.5)); c=mix(c,c*.55,jt); float ed=min(p.x-187.,207.-p.x); if(ed<.4) c=vec3(.62,.6,.56); bAlb=c*(.85+.2*n1); bR=.5+.2*n1; pool=max(pool,exp(-(pow(p.x-190.6,2.)*.06+pow(mod(p.y+245.,18.)-9.,2.)*.05)));
  } else if(grid&&vG.y>.1){ vec2 b=abs(bc); float e=23.-max(b.x,b.y); bool pk=abs(p.x+30.)<23.&&abs(p.y-30.)<23.;
    if(pk&&e>3.4){ float r=length(bc), path=smoothstep(.12,-.12,abs(r-8.)-1.6), cr=smoothstep(.1,-.1,min(abs(bc.x),abs(bc.y))-1.2)*step(8.,r); vec3 gs=mix(vec3(.05,.13,.02),vec3(.13,.24,.045),sfb(p*1.3))*(.7+.6*n2); float mow=step(.5,fract(p.x*.22)); gs*=.92+.14*mow; vec3 pt=vec3(.55,.46,.36)*(.8+.3*n2); bAlb=mix(gs,pt,max(path,cr)); bR=.95; gr=vec2(n2-.5)*.4*nd; }
    else { vec2 g=fract(p/1.5); float jt=max(ln(g.x-.5,.5,0.)*0.,max(step(g.x,.022),step(g.y,.022))); vec3 c=vec3(.42,.4,.375)*(.8+.22*n1+.1*sh1(floor(p/1.5)))*(.93+.1*n2); c=mix(c,c*.45,jt*nd); c=mix(c,c*.6,smoothstep(.72,.8,sfb(p*1.1+2.))*.7); if(e<.32) c=vec3(.52,.5,.47)*(.85+.2*n1); c=mix(c,vec3(.6,.14,.08),step(e,.32)*step(abs(abs(bc.y)-17.),2.5)*step(b.y,b.x)); bAlb=c; bR=.78-.12*n1; if(e>3.&&!pk) bAlb*=.9; }
  } else if(p.x>187.){ // sand, raked and footprinted, going dark and glossy where the sea has been
    float rp=sin((p.x*2.2+sfb(p*.8)*5.))*.5+.5, sho=254.+sin(uTime*.6+p.y*.03)*2.5+sin(p.y*.07)*2.; vec3 c=mix(vec3(.74,.62,.44),vec3(.86,.76,.58),n1)*(.88+.18*n2); c*=.93+.07*rp; float foot=smoothstep(.62,.72,svn(p*2.6))*step(p.x,248.); c*=1.-.16*foot; float wt=smoothstep(sho-9.,sho-1.,p.x); c=mix(c,vec3(.36,.29,.2),wt); bR=mix(.95,.16,wt*wt); bAlb=c; gr=(vec2(cos(p.x*2.2+sfb(p*.8)*5.)*.16,0.)+vec2(svn(p*5.+vec2(.2,0.))-svn(p*5.),svn(p*5.+vec2(0.,.2))-svn(p*5.))*.9)*nd*(1.-wt);
  } else { vec2 g=fract(p/6.); float jt=max(step(g.x,.012),step(g.y,.012)); vec3 c=vec3(.3,.295,.28)*(.75+.35*n1)*(.94+.1*n2); c=mix(c,c*.4,jt); c=mix(c,vec3(.06),.6*smoothstep(.64,.8,sfb(p*.22+5.))); if(p.y<-250.){ c=mix(vec3(.12,.19,.05),vec3(.3,.3,.14),n1)*(.7+.5*n2); } if(p.y>294.&&p.y<318.) c=vec3(.085)*(.8+.4*n1); bAlb=c; bR=.86; }
  bN=abs(vGn.y)>.5?normalize(vec3(-gr.x,1.,-gr.y)):vGn; if(abs(vGn.y)<.5){ bAlb=vec3(.4,.385,.36)*(.7+.3*n1); bR=.8; }
  bEmi=bAlb*vec3(1.,.66,.36)*pool*uNight*1.5;
}`;
function solGround(G) {
  const mat = solShade(new THREE.MeshStandardMaterial({ envMapIntensity: 0.9 }), 'varying vec3 vG,vGn;', 'vG=position; vGn=normal;', SOL_GROUND_F, 'ground();', 'ground'), parts = [];
  const plane = new THREE.PlaneGeometry(1500, 1500).rotateX(-Math.PI / 2).translate(-450, 0, 0); parts.push(plane);
  for (let i = 0; i < SOL_AX.length - 1; i++) for (let j = 0; j < SOL_AZ.length - 1; j++) parts.push(new THREE.BoxGeometry(46, 0.2, 46).translate(SOL_AX[i] + 30, 0.1, SOL_AZ[j] + 30));
  parts.push(new THREE.BoxGeometry(20, 0.2, 500).translate(197, 0.1, 0));
  const m = new THREE.Mesh(mergeGeos(parts), mat); m.receiveShadow = true; G.add(m); return m;
}
function mergeGeos(list) { let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index.count; } const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni); let a = 0, b = 0; for (const g of list) { P.set(g.attributes.position.array, a * 3); N.set(g.attributes.normal.array, a * 3); if (g.attributes.uv) U.set(g.attributes.uv.array, a * 2); for (let i = 0; i < g.index.count; i++) I[b + i] = g.index.array[i] + a; a += g.attributes.position.count; b += g.index.count; } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); o.setAttribute('uv', new THREE.BufferAttribute(U, 2)); o.setIndex(new THREE.BufferAttribute(I, 1)); return o; }
function solSea(G) {
  const mat = solShade(new THREE.MeshStandardMaterial({ transparent: true, envMapIntensity: 1.3 }), 'varying vec3 vG;', 'vG=position;', `varying vec3 vG;
float swl(vec2 p){ float t=uTime; return svn(p*.16+vec2(-t*.22,t*.05))*.9+svn(p*.42+vec2(-t*.35,-t*.12))*.42+svn(p*1.25+vec2(t*.3,-t*.42))*.16+svn(p*3.1+vec2(-t*.7,t*.5))*.05; }
void sea(){ vec2 p=vG.xz; float aa=fwidth(p.x)+fwidth(p.y), nd=1.-smoothstep(.4,5.,aa), sho=254.+sin(uTime*.6+p.y*.03)*2.5+sin(p.y*.07)*2., o=p.x-sho, h=swl(p); vec2 g=vec2(swl(p+vec2(.25,0.))-h,swl(p+vec2(0.,.25))-h)*4.; bN=normalize(vec3(-g.x*.55*(nd*.8+.2),1.,-g.y*.55*(nd*.8+.2)));
 float dp=clamp(o/70.,0.,1.); bAlb=mix(vec3(.12,.42,.4),mix(vec3(.02,.2,.24),vec3(.006,.045,.075),clamp((o-60.)/160.,0.,1.)),smoothstep(0.,.8,dp)); float bars=smoothstep(.55,.75,sfb(p*vec2(.03,.014)+2.)); bAlb=mix(bAlb,vec3(.09,.36,.34),bars*(1.-dp)*.6);
 float edge=smoothstep(3.2,.2,o)*step(0.,o), br=0.; for(int i=0;i<3;i++){ float x=9.+float(i)*11.-mod(uTime*1.6+float(i)*4.,11.), k=exp(-pow((o-x)*1.1,2.)); br+=k*smoothstep(.42,.7,sfb(p*vec2(.5,.09)+float(i)*3.+uTime*.05))*smoothstep(34.,8.,o); }
 float fo=clamp(edge*(.55+.6*svn(p*3.))+br*.9*(.6+.5*svn(p*2.5)),0.,1.); bAlb=mix(bAlb,vec3(.9,.95,.95),fo); bR=mix(.07,.6,fo); bEmi=mix(vec3(.0,.05,.05),vec3(.0,.012,.016),dp)*(1.-uNight); bA=smoothstep(-.2,2.,o)*mix(.6,.97,smoothstep(0.,26.,o)); }`, 'sea();', 'sea');
  const g = new THREE.PlaneGeometry(1250, 1700, 1, 1).rotateX(-Math.PI / 2).translate(871, 0.12, 0), m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = 1; G.add(m); SCITY.sea = m;
}

// ---------------------------------------------------------------- signs, adverts, neon and plain blocks
function solInst(geo, mat, list, put) { const I = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); list.forEach((o, i) => put(I, o, i)); I.frustumCulled = false; I.count = list.length; return I; }
function solSigns(G, plan) {
  const cv = rcCanvas(2048, 2048, (g) => { g.clearRect(0, 0, 2048, 2048); plan.signs.forEach((s, i) => { const x = (i % 4) * 512, y = Math.floor(i / 4) * 128; g.save(); g.beginPath(); g.rect(x, y, 512, 128); g.clip(); g.font = `italic 800 ${s.text.length > 10 ? 62 : 84}px "Trebuchet MS", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 9; g.strokeStyle = s.col; g.shadowColor = s.col; g.shadowBlur = 22; g.strokeText(s.text, x + 256, y + 66, 480); g.shadowBlur = 0; g.fillStyle = '#fff6fb'; g.fillText(s.text, x + 256, y + 66, 480); g.restore(); }); });
  const parts = plan.signs.map((s, i) => { const g = new THREE.PlaneGeometry(s.w, s.h), u = g.attributes.uv, cx = i % 4, cy = Math.floor(i / 4); for (let k = 0; k < 4; k++) u.setXY(k, (cx + u.getX(k)) / 4, 1 - (cy + 1 - u.getY(k)) / 16); return g.rotateY(s.ry).translate(s.x - SOL.C.x, s.y, s.z); });
  const m = new THREE.Mesh(mergeGeos(parts), new THREE.MeshBasicMaterial({ map: cv, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); m.renderOrder = 2; G.add(m); SCITY.signMat = m.material;
  // billboards: adverts for things only Solmar sells
  const ADS = [['COLA MAR', 'salt. sugar. sunset.', '#e8384a', '#ffd9a0'], ['VENTO', 'the 2.4 hybrid coupe', '#101820', '#58e0ff'], ['RADIO SOLAR 99.1', 'all night, all neon', '#6a1fb0', '#ffb4f0'], ['PALM & PINE', 'homes above the tide', '#0e7a72', '#fff3c4'], ['BLOOM CASINO', 'opening soon-ish', '#c01f7a', '#ffe14a'], ['GATORADE? NO. GATOR-AID.', 'reptile removal 24/7', '#2f6a1f', '#f4ffd0']];
  ADS[5][0] = 'GATOR-GONE';
  const av = rcCanvas(1536, 1024, (g) => ADS.forEach(([a, b, bg, fg], i) => { const x = (i % 2) * 768, y = Math.floor(i / 2) * 341, L = g.createLinearGradient(x, y, x + 768, y + 341); L.addColorStop(0, bg); L.addColorStop(1, '#0c0a18'); g.fillStyle = L; g.fillRect(x, y, 768, 341); g.fillStyle = fg; g.globalAlpha = 0.18; for (let k = 0; k < 9; k++) { g.beginPath(); g.arc(x + 640, y + 250, 40 + k * 42, 0, 7); g.lineWidth = 10; g.strokeStyle = fg; g.save(); g.beginPath(); g.rect(x, y, 768, 341); g.clip(); g.beginPath(); g.arc(x + 640, y + 250, 40 + k * 42, 0, 7); g.stroke(); g.restore(); } g.globalAlpha = 1; g.font = '900 84px "Trebuchet MS", sans-serif'; g.fillText(a, x + 44, y + 170, 680); g.font = 'italic 600 42px Georgia, serif'; g.fillText(b, x + 48, y + 240, 660); }));
  const bl = plan.props.filter((p) => p.k === 'billboard').map((p) => { const g = new THREE.PlaneGeometry(9.9, 3.9), u = g.attributes.uv, cx = p.ad % 2, cy = Math.floor(p.ad / 2); for (let k = 0; k < 4; k++) u.setXY(k, (cx + u.getX(k)) / 2, 1 - (cy + 1 - u.getY(k)) / 3); return g.translate(0, 6.4, 0.2).rotateY(p.ry).translate(p.x - SOL.C.x, p.y, p.z); });
  if (bl.length) { const b = new THREE.Mesh(mergeGeos(bl), new THREE.MeshStandardMaterial({ map: av, roughness: 0.6, emissive: 0xffffff, emissiveMap: av, emissiveIntensity: 0.2 })); G.add(b); SCITY.adMat = b.material; }
}

// ---------------------------------------------------------------- instanced street furniture, near and far
function solProps(G, plan) {
  const geo = SCITY.geo, M = solMats(), by = {}, m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  for (const p of plan.props) { if (!geo[p.k]) continue; const L = (by[p.k] ||= { k: p.k, x: [], z: [], mat: [], col: [], far: 0 }); m.compose(v.set(p.x - SOL.C.x, p.y, p.z), q.setFromAxisAngle(up, p.ry), s.set(p.s * (p.sx || 1), p.s * (p.sy || 1), p.s)); L.x.push(p.x); L.z.push(p.z); L.mat.push(...m.elements); c.set(p.c ?? 0xffffff); L.col.push(c.r, c.g, c.b); if (p.far) L.far = 1; }
  const mk = (k, src, n) => Object.entries(geo[k]).map(([slot, g]) => { const I = new THREE.InstancedMesh(g, M[slot] || M.solid, n); I.frustumCulled = false; I.count = 0; I.castShadow = slot !== 'glass' && slot !== 'neon'; I.receiveShadow = true; I.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (slot === 'paint') { I.setColorAt(0, c.set(0xffffff)); I.userData.paint = true; } G.add(I); return I; });
  SCITY.props = Object.values(by).map((L) => { const n = L.x.length, lo = L.k.startsWith('palm_') ? L.k.replace('palm_', 'palmlo_') : null; return { ...L, mat: new Float32Array(L.mat), col: new Float32Array(L.col), n, hi: mk(L.k, L, n), lo: lo && geo[lo] ? mk(lo, L, n) : null, R: lo ? (LITE || IS_TOUCH ? 26 : 62) : L.far ? 900 : { shrub: 90, planter: 90 }[L.k] || 120 }; });
}
function solBucket() {
  const p = player.pos; if (!SCITY.props) return;
  const put = (list, L, i, n) => { for (const I of list) { I.instanceMatrix.array.set(L.mat.subarray(i * 16, i * 16 + 16), n * 16); if (I.userData.paint) I.instanceColor.array.set(L.col.subarray(i * 3, i * 3 + 3), n * 3); } };
  for (const L of SCITY.props) { let a = 0, b = 0; const R2 = L.R * L.R; if (L.R > 800 && L.done) continue; for (let i = 0; i < L.n; i++) { const dx = L.x[i] - p.x, dz = L.z[i] - p.z, d = dx * dx + dz * dz; if (d < R2) put(L.hi, L, i, a++); else if (L.lo) put(L.lo, L, i, b++); } for (const I of L.hi) { I.count = a; I.visible = a > 0; I.instanceMatrix.needsUpdate = true; if (I.userData.paint) I.instanceColor.needsUpdate = true; } if (L.lo) for (const I of L.lo) { I.count = b; I.visible = b > 0; I.instanceMatrix.needsUpdate = true; } L.done = true; }
}

// ---------------------------------------------------------------- traffic lights
const SOL_CYC = 22; // seconds: green, amber, all red, then the other way
const solSignal = (ax, i, j) => { const t = (SCITY.cyc + (i * 3 + j * 5) % 4 * 2.5) % SOL_CYC, h = SOL_CYC / 2, u = ax === 0 ? t : (t + h) % SOL_CYC; return u < h - 3 ? 2 : u < h - 1 ? 1 : 0; }; // 0 red 1 amber 2 green
function solLights(G, plan) {
  const g = SCITY.geo.siglens && SCITY.geo.siglens.neon; if (!g || !plan.signals) return; const L = []; for (const s of plan.signals) for (const x of [3.3, 6]) for (let k = 0; k < 3; k++) L.push([s, x, k]);
  const m = new THREE.Matrix4(), I = solInst(g, new THREE.MeshBasicMaterial({ toneMapped: false }), L, (I, [s, x, k], i) => { const c = Math.cos(s.ry), n = Math.sin(s.ry), z = 0.2; I.setMatrixAt(i, m.makeRotationY(s.ry).setPosition(s.x - SOL.C.x + x * c + z * n, 0.2 + 6.2 + (1 - k) * 0.36, s.z - x * n + z * c)); I.setColorAt(i, new THREE.Color(0.02, 0.02, 0.02)); }); G.add(I); SCITY.sig = { I, L };
}
const SIG_ON = [[3.2, 0.12, 0.08], [3, 1.6, 0.1], [0.15, 2.6, 0.9]], _sigc = new THREE.Color();
function solLightsUpdate() { const S = SCITY.sig; if (!S) return; S.L.forEach(([s, , k], i) => { const on = solSignal(s.ax, s.i, s.j) === k, c = SIG_ON[k]; _sigc.setRGB(on ? c[0] : c[0] * 0.03, on ? c[1] : c[1] * 0.03, on ? c[2] : c[2] * 0.03); S.I.setColorAt(i, _sigc); }); S.I.instanceColor.needsUpdate = true; }

function solFountain(G, plan) {
  if (!plan.park) return; const [x, z] = plan.park, st = new THREE.MeshStandardMaterial({ color: 0xe4dac8, roughness: 0.6 }), g = new THREE.Group(); g.position.set(x - SOL.C.x, 0.2, z);
  const L = (pts) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), 48), st); m.castShadow = m.receiveShadow = true; g.add(m); }; L([[5, 0], [5, 0.75], [4.9, 0.85], [4.5, 0.85], [4.42, 0.75], [4.4, 0.2], [0, 0.2]]); L([[0.9, 0.2], [0.4, 0.5], [0.32, 1.6], [0.5, 1.8], [2.0, 2.1], [2.1, 2.2], [1.95, 2.22], [0.4, 2.0], [0.24, 2.3], [0.2, 2.9], [0.9, 3.1], [0.95, 3.18], [0, 3.05]]);
  const wm = new THREE.MeshStandardMaterial({ color: 0x3a9aa0, roughness: 0.06, metalness: 0.2, transparent: true, opacity: 0.85 }); for (const [r, y] of [[4.42, 0.62], [1.95, 2.16], [0.9, 3.13]]) { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2), wm); m.position.y = y; g.add(m); }
  const P = new Float32Array(420 * 3), pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(P, 3)); const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xdff6ff, size: 0.07, transparent: true, opacity: 0.75, depthWrite: false })); pts.frustumCulled = false; g.add(pts); SCITY.jets = { P, pg, s: Array.from({ length: 420 }, (_, i) => [rand() * 1.3, (i % 28) / 28 * TAU, i % 28 < 28 ? rr(0.94, 1.06) : 1]) }; G.add(g);
}

function solCityBuild() {
  if (SCITY.built || !SOL.plan) return; SCITY.built = true; const G = (SCITY.group = new THREE.Group()), plan = SOL.plan; G.position.set(SOL.C.x, 0, SOL.C.z); scene.add(G); const bx = new THREE.BoxGeometry(1, 1, 1), m = new THREE.Matrix4(), c = new THREE.Color();
  solGround(G); solSea(G); G.add((SCITY.bld = solBuildings(plan.b))); solSigns(G, plan); solFountain(G, plan);
  const nm = (SCITY.neonMat = new THREE.MeshBasicMaterial({ toneMapped: false })); G.add(solInst(bx, nm, plan.neon, (I, [x, y, z, sx, sy, sz, k], i) => { I.setMatrixAt(i, m.makeScale(sx, sy, sz).setPosition(x - SOL.C.x, y, z)); I.setColorAt(i, c.setRGB(...k)); }));
  const sl = solInst(bx, new THREE.MeshStandardMaterial({ roughness: 0.8 }), plan.solid, (I, [x, y, z, sx, sy, sz, k], i) => { I.setMatrixAt(i, m.makeScale(sx, sy, sz).setPosition(x - SOL.C.x, y, z)); I.setColorAt(i, c.set(k)); }); sl.castShadow = sl.receiveShadow = true; G.add(sl);
  solKitLoad().then((geo) => { if (!geo) return; solProps(G, plan); solLights(G, plan); solBucket(); solLightsUpdate(); SCITY.ready = true; });
}
let _solWarm = 0;
const _updateSolmarCity = updateSolmar;
updateSolmar = function (dt) {
  _updateSolmarCity(dt); if (!SOL.built) return;
  if (UI_STATE.started && !SCITY.loading && (_solWarm += dt) > 12) solKitLoad();
  if (SOL.here && !SCITY.built) solCityBuild(); if (SCITY.group) SCITY.group.visible = SOL.here; if (!SOL.here || !SCITY.built) return;
  const U = SCITY.uni, night = clamp(1 - ENV.daylight * 1.25, 0, 1); U.uTime.value = (U.uTime.value + dt) % 5000; U.uNight.value = Math.max(night, 0.0); SCITY.cyc = (SCITY.cyc + dt) % (SOL_CYC * 1000);
  if (SCITY.neonMat) SCITY.neonMat.color.setScalar(0.42 + 0.75 * night); if (SCITY.signMat) SCITY.signMat.color.setScalar(0.75 + 0.9 * night); if (SCITY.adMat) SCITY.adMat.emissiveIntensity = 0.08 + 0.75 * night;
  if ((SCITY.bucketT -= dt) < 0) { SCITY.bucketT = 0.4; solBucket(); solLightsUpdate(); }
  const J = SCITY.jets; if (J && Math.hypot(player.pos.x - SOL.plan.park[0], player.pos.z - SOL.plan.park[1]) < 90) { J.s.forEach((s, i) => { s[0] = (s[0] + dt) % 1.3; const t = s[0], r = 0.2 + 2.9 * t * s[2]; J.P[i * 3] = Math.cos(s[1]) * r; J.P[i * 3 + 1] = Math.max(0.6, 3.2 + 3.2 * t - 4.9 * t * t); J.P[i * 3 + 2] = Math.sin(s[1]) * r; }); J.pg.attributes.position.needsUpdate = true; }
};
// Solmar's own sky: clear sub-tropical air, long amber evenings, no northern lights and no rain carried over
const _solSet = new THREE.Color(0xf0a184), _solDay = new THREE.Color(0xa9cfe2), _solNt = new THREE.Color(0x1b1a34), _solF = new THREE.Color();
const _solB = new THREE.Box3();
function solFarAway(o) { _solB.setFromObject(o); return !_solB.isEmpty() && _solB.min.x > SOL.C.x + 420; }
const _updateEnvSol = updateEnv;
updateEnv = function (dt, time) {
  const here = SOL.built && inSolmar(player.pos.x, player.pos.z); if (here && ENV.weather !== 'rain') { ENV.rain = 0; ENV.storm = 0; ENV.fog = 0; ENV.flash = 0; }
  if (here) ENV.hour -= dt / 120; // the evening lasts: Solmar's clock runs at half speed
  _updateEnvSol(dt, time); if (here !== SCITY.skyHere) { SCITY.skyHere = here; sky.position.set(here ? SOL.C.x : 0, 0, 0); // the sky box is centred on the world: bring it along, and keep the other realms out of sight
    if (!SCITY.others) SCITY.others = scene.children.filter((o) => !o.isLight && o !== sky && o !== SCITY.group && o.matrixAutoUpdate !== undefined && (o.isMesh || o.isGroup) && solFarAway(o)); for (const o of SCITY.others) { if (here) { o.userData.solVis = o.visible; o.visible = false; } else if (o.userData.solVis !== undefined) o.visible = o.userData.solVis; } }
  if (!here) return;
  const y = ENV.sunDir.y, low = smooth(0.5, 0.08, y) * smooth(-0.16, 0.02, y), D = ENV.daylight; ENV.aurora = 0; aurora.visible = false; stars.material.opacity *= 0.35; snow.visible = false;
  _solF.copy(_solNt).lerp(_solDay, D).lerp(_solSet, low * 0.75); scene.fog.color.copy(_solF); scene.fog.density = 0.00125; renderer.setClearColor(_solF);
  const u = sky.material.uniforms; u.turbidity.value = 2.4 + low * 4; u.rayleigh.value = 1.1 + low * 2.2; u.mieCoefficient.value = 0.004 + low * 0.004;
  hemi.intensity *= 1.25; hemi.intensity += 0.12 * (1 - D); hemi.color.lerp(_solSet, low * 0.35); sun.intensity *= 1.12; renderer.toneMappingExposure *= 1.04;
};
setTimeout(() => { const g = window.__game; if (g && g._solmar) { const o = g._solmar; g._solmar = () => Object.assign(o(), { SCITY, solCityBuild, solSignal }); } }, 0);
