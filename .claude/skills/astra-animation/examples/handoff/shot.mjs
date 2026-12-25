// Mote, a silent four-second study. All distances use one Y-up world.
// Asset construction ends at animate(). The only clock is the sample frame.
import * as T from 'three'
import { RoundedBoxGeometry } from './RoundedBoxGeometry.js'
import { beatFrame, samplePath, flight } from './motion.mjs'

const params = new URLSearchParams(location.search)
document.body.classList.toggle('clean',params.has('clean'))
const canvas = document.querySelector('#shot')
const renderer = new T.WebGLRenderer({ canvas, antialias:true, preserveDrawingBuffer:true })
const width = T.MathUtils.clamp(Math.round((+params.get('w') || 1280)/16)*16,320,3840)
renderer.setSize(width,width*9/16,false)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.toneMappingExposure = .89
const scene = new T.Scene()
const camera = new T.PerspectiveCamera(33.8,16/9,.08,60)
const {sin,cos,PI} = Math
const clamp = x => Math.max(0,Math.min(1,x))
const ease = (x,a,b) => { const u=clamp((x-a)/(b-a)); return u*u*(3-2*u) }
const pulse = (x,a,b,c) => ease(x,a,b)*(1-ease(x,b,c))
const vec = p => new T.Vector3(...p)

function add(parent,item,p) {
  parent.add(item)
  item.position.set(...p)
  return item
}
const group = (parent,p=[0,0,0]) => add(parent,new T.Group(),p)
const mat = (color,roughness=.38,metalness=0) => new T.MeshStandardMaterial({color,roughness,metalness})
const enamel = color => new T.MeshPhysicalMaterial({color,roughness:.33,clearcoat:.36,clearcoatRoughness:.2})
function mesh(root,g,m,p,cast=true) {
  const o = add(root,new T.Mesh(g,m),p)
  o.castShadow = cast
  o.receiveShadow = true
  return o
}
const box = (r,p,d,bevel,m) => mesh(r,new RoundedBoxGeometry(...d,6,bevel),m,p)
const orb = (r,p,s,m) => {
  const o = mesh(r,new T.SphereGeometry(1,40,24),m,p)
  o.scale.set(...s)
  return o
}
function drum(r,p,radius,h,b,m){
  const points=[]
  // Revolve a quarter-round profile to keep reflections moving across the edges.
  for(let i=0;i<=1;i++) for(let j=0;j<=8;j++){
    const a=(i-1)*PI/2+j*PI/16
    points.push(new T.Vector2(radius-b+b*cos(a),(2*i-1)*(h/2-b)+b*sin(a)))
  }
  points.unshift(new T.Vector2(0,-h/2))
  points.push(new T.Vector2(0,h/2))
  return mesh(r,new T.LatheGeometry(points,112),m,p)
}
const ring = (r,p,rad,size,m) => {
  const o=mesh(r,new T.TorusGeometry(rad,size,12,128),m,p)
  o.rotation.x=PI/2
  return o
}
function cord(r,points,size,m,closed=false){
  const curve=new T.CatmullRomCurve3(points.map(vec),closed)
  return mesh(r,new T.TubeGeometry(curve,Math.max(30,points.length*5),size,12,closed),m,[0,0,0])
}
function texture(w,h,paint){
  const c=document.createElement('canvas')
  c.width=w; c.height=h
  paint(c.getContext('2d'),w,h)
  const t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace
  t.anisotropy=8
  return t
}
const smudge=texture(256,256,ctx=>{
  const g=ctx.createRadialGradient(128,128,0,128,128,128)
  g.addColorStop(0,'#260a3d');g.addColorStop(.43,'#321949a0');g.addColorStop(1,'#41265800')
  ctx.fillStyle=g;ctx.fillRect(0,0,256,256)
})
function contact(root,p,x,z,opacity){
  const o=mesh(root,new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
    map:smudge,opacity,transparent:true,depthWrite:false,toneMapped:false
  }),p,false)
  o.rotation.x=-PI/2
  o.scale.set(x,z,1)
  o.receiveShadow=false
  return o
}
const pearl=mat('#fff7e7',.39), ink=mat('#281733',.22), chrome=mat('#f7eeff',.26,.89)
const melon=enamel('#ff6b40'), butter=enamel('#ffba19'), pool=enamel('#16c2ad')
const violet=enamel('#7456dc'), navy=mat('#4b376a',.39), lemon=mat('#ffcf47',.28,.22)
const snow=mat('#fffaff',.38)

// Rectangular studio strips exist only in the reflection environment.
const rig = new T.Scene()
rig.background=new T.Color('#706585')
for(const [x,y,z,w,h,power] of [[-4,5,3,1.6,6,5],[4,2,3,.85,5,3],[2,3,-4,5,2,6],[-1,5,-1,3,1,4]]){
  const strip=mesh(rig,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(power,power,power)}),[x,y,z])
  strip.lookAt(0,0,0)
}
const pmrem = new T.PMREMGenerator(renderer)
scene.environmentIntensity=.79
scene.environment=pmrem.fromScene(rig,.025).texture
pmrem.dispose()
add(scene,new T.HemisphereLight(0xfff5fc,0xffced3,.54),[0,1,0])
const sun=add(scene,new T.DirectionalLight(0xfff1d8,2.12),[-4,7,4])
Object.assign(sun.shadow.camera,{left:-6,right:6,top:5,bottom:-5,near:.4,far:22})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.mapSize.set(2048,2048)
sun.shadow.bias=-.0003
sun.shadow.normalBias=.012
sun.castShadow=true
add(scene,new T.DirectionalLight(0xffd9be,1.74),[3,4,-4])
add(scene,new T.DirectionalLight(0xbebcff,.52),[3,1,3])

// The desk is continuous into the backdrop. Baked bands of light stay in world space.
const deskMat=mat('#ffffff',.78)
deskMat.map=texture(1536,1536,(ctx,w,h)=>{
  ctx.save()
  const g=ctx.createLinearGradient(0,h*.58,0,h*1.04)
  for(const [s,col] of [[0,'#663e90'],[.33,'#8569ca'],[.46,'#ac81d7'],[.55,'#d6a6e3'],[.64,'#febf96'],[1,'#fce8d3']])g.addColorStop(s,col)
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
  ctx.translate(w/2,h*.83);ctx.rotate(.45)
  for(let i=-3;i<4;i++){
    const x=i*106
    const glow=ctx.createLinearGradient(x-40,0,x+40,0)
    for(const [s,a] of [[0,0],[.2,.19],[.73,.23],[1,0]])glow.addColorStop(s,'rgba(255,240,180,'+a+')')
    ctx.fillStyle=glow;ctx.fillRect(x-40,-h,80,h*2)
  }
  ctx.restore()
  const fade=ctx.createLinearGradient(0,0,0,h*.8)
  fade.addColorStop(0,'#aa97d7');fade.addColorStop(.64,'#aa97d7');fade.addColorStop(.92,'#aa97d749');fade.addColorStop(1,'#aa97d700')
  ctx.fillStyle=fade;ctx.fillRect(0,0,w,h)
  let seed=2133
  const random=()=>((seed=Math.imul(16807,seed)>>>0)/4294967296)
  for(let i=0;i<45000;i++){
    ctx.fillStyle=i%2?'rgba(50,20,100,.06)':'rgba(255,255,255,.12)'
    ctx.fillRect(random()*w,(.7+random()*.25)*h,.6,.45)
  }
})
const desk=mesh(scene,new T.PlaneGeometry(54,69),deskMat,[0,0,-23],false)
desk.rotation.x=-PI/2
scene.background=new T.Color('#aa97d7')
scene.fog=new T.Fog(0xaa97d7,7.9,31)
const portX=2.1, READY=.54
function label(parent,p,words){
  const plate=group(parent,p)
  plate.rotation.x=-.35
  box(plate,[0,0,0],[1.12,.356,.125],.058,pearl)
  const letters=texture(768,192,(ctx,w,h)=>{
    ctx.fillStyle='#291b43';ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font='bold 149px Arial, sans-serif'
    ctx.fillText(words,w/2,h/2+4,w-16)
  })
  mesh(plate,new T.PlaneGeometry(.96,.24),new T.MeshBasicMaterial({
    map:letters,transparent:true,toneMapped:false
  }),[0,0,.064],false)
}
function socket(x,name,color){
  const base=group(scene,[x,0,0])
  contact(base,[.05,.005,-.04],3.2,3,.39)
  contact(base,[0,.006,0],2.71,2.66,.66)
  contact(base,[0,.009,1.09],1.47,.36,.25)
  drum(base,[0,.09,0],1.05,.16,.048,navy)
  drum(base,[0,.23,0],1.115,.335,.075,color)
  ring(base,[0,.15,0],1.107,.014,chrome)
  drum(base,[0,.387,0],1.083,.158,.052,pearl)
  ring(base,[0,.46,0],.91,.03,chrome)
  drum(base,[0,.45,0],.886,.08,.03,navy)
  drum(base,[0,.48,0],.81,.12,.047,color)
  ring(base,[0,.538,0],.68,.009,pearl)
  const halo=new T.MeshStandardMaterial({color:'#73598c',emissive:'#fff3ae',roughness:.26})
  ring(base,[0,.488,0],.85,.019,halo)
  for(let i=0;i<48;i++){
    const a=i*PI/24
    const tick=box(base,[sin(a)*.992,.468,cos(a)*.992],[.015,.01,i%4?.035:.068],.005,i%4?chrome:navy)
    tick.rotation.y=a
  }
  label(base,[0,.263,1.105],name)
  return halo
}
const from=socket(-portX,'Outbox',violet), to=socket(portX,'Inbox',pool)
const wire=[[ -1.07,.064,0],[-.61,.065,.2],[.02,.064,.02],[.55,.066,-.26],[1.08,.064,0]]
cord(scene,wire,.063,pearl)
for(const sign of [-1,1]){
  box(scene,[sign*1.01,.129,0],[.32,.25,.3],.07,chrome)
}
const wirePath=new T.CatmullRomCurve3(wire.map(vec))
const dots=Array.from({length:9}, (_,i)=>{
  const p=wirePath.getPointAt((i+1)/10)
  const paint=mat('#60428f')
  paint.emissive=new T.Color('#ff9c14')
  orb(scene,[p.x,.14,p.z],[.03,.032,.03],paint)
  return paint
})

// Softly staged stationery at the outer edges gives a near and far parallax cue.
function post(x,z,rotation,color) {
  const r=group(scene,[x,.004,z]); r.rotation.y=rotation
  contact(r,[.024,.002,-.05],3.7,2.65,.26)
  box(r,[0,.05,0],[2.65,.09,1.65],.043,pearl)
  box(r,[0,.1,0],[2.37,.025,1.38],.012,color)
  for(let i=0;i<9;i++) box(r,[-1.13+i*.28,.095,.745],[.122,.018,.025],.01,i%2?melon:violet)
  drum(r,[-.68,.128,-.26],.243,.035,.013,lemon)
  for(const s of [-1,1])
    orb(r,[s*.45,.136,.29],[.67,.022,.29],s===1?navy:violet)
  for(let i=0;i<4;i++) box(r,[.61,.129,-.49+.105*i],[.75-i*.085,.022,.034],.011,pearl)
}
post(-4.24,-2.65,.34,pool)
post(4.34,-2.15,-.41,melon)
function pencil(x,z,a,col){
  const r=group(scene,[x,.138,z]);r.rotation.y=a
  const pen=group(r);pen.rotation.z=PI/2
  drum(pen,[0,0,0],.113,2.48,.043,col)
  drum(pen,[0,-1.09,0],.122,.055,.01,chrome)
  drum(pen,[0,1.12,0],.115,.09,.018,pearl)
  drum(pen,[0,1.29,0],.083,.18,.015,chrome)
  mesh(pen,new T.ConeGeometry(.116,.32,40),ink,[0,-1.36,0]).rotation.x=PI
  contact(r,[0,-.13,0],3.42,.48,.24)
}
pencil(-4.2,1.1,-.67,melon)
pencil(4.26,1.05,.52,violet)
// A faint printed trail reads between the docks only when the camera pulls back.
const trailInk=mat('#c4acd6',.78)
for(let i=0;i<13;i++){
  const t=i/12
  const dash=box(scene,[(t-.5)*2.74,.005,-1.13-.38*sin(t*PI)],[.109,.009,.034],.004,trailInk)
  dash.rotation.y=.4*cos(t*PI)
  dash.castShadow=false
}
// One carrier stays in world space throughout. Its origin is the sole plane.
// The body banks independently of planted feet. Faces and wings share its pose.
const feet=group(scene), body=group(feet,[0,.655,0])
const soleShadows=[]
for(const s of [-1,1]) {
  orb(feet,[s*.329,.108,.038],[.196,.108,.237],melon)
  soleShadows.push(contact(feet,[s*.329,.005,.038],.67,.68,.74))
}
box(body,[0,0,0],[1.314,1.024,.746],.26,butter)
const eyes=[], wings=[]
for(const side of [-1,1]){
  const eye=group(body,[side*.241,.027,.377])
  orb(eye,[0,0,0],[.063,.092,.043],ink)
  orb(eye,[-.015,.034,.042],[.017,.022,.01],snow)
  orb(eye,[.017,-.038,.04],[.008,.008,.005],pearl)
  eyes.push(eye)
  orb(body,[side*.37,-.082,.363],[.092,.047,.02],mat('#ff7b49',.5))
  const wing=group(body,[side*.59,.02,-.045])
  for(let j=0;j<3;j++){
    const feather=orb(wing,[side*(.217-j*.035),.121-j*.136,0],[.28-j*.028,.093,.117],pearl)
    feather.rotation.z=side*(.43-j*.24)
  }
  wings.push(wing)
}
cord(body,[[-.072,-.049,.387],[0,-.102,.387],[.072,-.049,.387]],.017,ink)
for(const x of [-.072,.072]) orb(body,[x,-.049,.387],[.017,.017,.017],ink)
// Two seam lines describe an envelope without interrupting the expression.
const piping=mat('#ff8f18',.47)
cord(body,[[-.406,.27,.373],[-.3,.242,.373],[0,.16,.373],[.3,.242,.373],[.406,.27,.373]],.014,piping)
for(const s of [-1,1]) cord(body,[[s*.411,-.30,.37],[s*.35,-.26,.373],[s*.261,-.202,.374]],.011,piping)
const stalk=group(body,[0,.454,0])
cord(stalk,[[0,.004,0],[.022,.146,0],[0,.345,0]],.026,navy)
function star(parent,p,r,m) {
  const path = new T.Shape()
  for(let i=0;i<10;i++){
    const a=i*PI/5, b=r*(i%2?.55:1)
    path[i?'lineTo':'moveTo'](b*sin(a),b*cos(a))
  }
  path.closePath()
  const g=new T.ExtrudeGeometry(path,{depth:r*.32,bevelSize:r*.112,bevelThickness:r*.14,bevelSegments:4})
  g.center()
  return mesh(parent,g,m,p)
}
const antenna=star(stalk,[0,.38,0],.158,melon)
const padAO=contact(scene,[0,READY+.003,0],1.7,1,.4)
const deskAO=contact(scene,[0,.009,0],1.7,1,.32)
const sparkles = [0,1,2,3,4,5].map((_,i)=>star(scene,[0,0,0],.09+i%2*.025,[pearl,lemon,melon][i%3]))
const approval=group(scene,[portX+1.14,1.77,-.22])
drum(approval,[0,0,0],.31,.118,.038,pearl).rotation.x=PI/2
drum(approval,[0,0,.052],.268,.064,.023,pool).rotation.x=PI/2
cord(approval,[[-.144,0,.093],[-.047,-.095,.093],[.151,.12,.093]],.032,pearl)

// Direct both rails with the same clock. Open up at the apex, slow toward the
// receiver, and keep drifting even after the object has stopped.
const eyeRail=[
  {t:0,p:[-3.44,2.93,5.48]}, {t:75,p:[-2.45,3.25,5.85]},
  {t:120,p:[0,4.44,7.95]}, {t:165,p:[2.42,3.13,5.91]},
  {t:249,p:[3.2,2.91,5.49]}
]
const focusRail=[
  {t:0,p:[-2.17,1.045,0]}, {t:75,p:[-1.89,1.045,0]},
  {t:120,p:[0,1.88,0]}, {t:165,p:[1.98,1.045,0]}, {t:249,p:[2.19,1.045,0]}
]
const beat = b => beatFrame(b,120,60)
const hit=beat(5), launch=beat(3), duration=(hit-launch)/.8
const start=[-portX,READY,0], end=[portX,READY,0]
const position = f => flight((f-launch)/duration,start,end,{height:1.58,side:-.068,bounce:.067})
function animate(f){
  const phase=(f-launch)/(hit-launch)
  const air=pulse(f,launch,120,hit)
  const crouch=pulse(f,70,85,95)
  const thump=pulse(f,146,151,158)
  const land=ease(f,hit,hit+4)
  const p=position(f)
  // The forward motion pulls the character toward camera, then clears the lip.
  p[2]=.55*air
  feet.position.set(...p)
  const s=1-.16*crouch-.14*thump+.048*pulse(f,91,98,110)+.012*sin(f*.13)
  feet.scale.set(1/Math.sqrt(s),s,1/Math.sqrt(s))
  feet.rotation.y=-.17+.5*ease(f,34,79)-.47*ease(f,98,135)+.28*ease(f,161,192)
  body.rotation.z=.03*sin(f*.089)-.12*crouch+.25*pulse(f,92,108,133)-.17*pulse(f,119,140,153)+.055*pulse(f,152,162,178)
  body.rotation.x=-.125+.16*crouch-.093*air+.12*thump
  const glance=.021*pulse(f,28,48,98)-.013*pulse(f,132,143,163)
  const blink=pulse(f,14,18,23)+pulse(f,79,83,88)+pulse(f,146,150,155)+pulse(f,207,211,215)
  const wave=pulse(f,169,179,210)
  for(let i=0;i<2;i++){
    const sign=2*i-1
    eyes[i].position.x=sign*.241+glance
    eyes[i].scale.y=1-.89*blink
    wings[i].rotation.z=sign*(-.44+.081*sin(f*.102+i*.4)-.39*crouch+
      pulse(f,85,117,157)*(.69+.36*sin((f-92)*.315))+(i?wave*(1.25+.3*sin(f*.47)):0))
  }
  const trail=clamp((f-152)/27)
  stalk.rotation.z=.14*sin((f-6)*.095)-.54*pulse(f,89,109,143)+.34*pulse(f,134,150,164)+
    .31*sin(trail*PI*2)*(1-trail)**2
  antenna.rotation.y=.34*sin(f*.112)
  const altitude=p[1]-READY
  for(const shadow of soleShadows) shadow.material.opacity=.74*(1-ease(altitude,0,.063))
  padAO.position.x=p[0]
  padAO.material.opacity=.61*(1-ease(altitude,0,.28))
  deskAO.position.x=p[0]
  deskAO.material.opacity=.34*air
  deskAO.scale.set(2.1+air,1.1+air*.63,1)
  from.emissiveIntensity=1.5*(1-ease(f,88,101))+.3
  to.emissiveIntensity=.2+1.44*land+2.1*pulse(f,150,156,175)
  dots.forEach((m,i)=>m.emissiveIntensity=.05+2.8*pulse(f,94+i*4,108+i*4,126+i*4))
  sparkles.forEach((o,i)=>{
    const q=clamp((f-149-i*2)/31), a=(i-2.5)*.515
    const d=.76+.94*(1-(1-q)**2)
    o.position.set(portX+d*sin(a),1.26+d*cos(a)-.6*q*q,-.42+.37*sin(i))
    o.rotation.z=q*2+i
    o.scale.setScalar(Math.max(.001,Math.sin(q*PI)))
    o.visible=q>0&&q<1
  })
  approval.visible=f>170
  approval.scale.setScalar(Math.max(.001,ease(f,170,184)+.084*pulse(f,178,185,193)))
  approval.rotation.z=-.31*(1-ease(f,170,190))+.033*sin(f*.12)
  camera.position.set(...samplePath(eyeRail,f))
  const aim=samplePath(focusRail,f)
  camera.lookAt(...aim)
  camera.rotateZ(.047*air*sin(phase*PI*2))
  renderer.render(scene,camera)
  return {frame:f,position:p,eye:camera.position.toArray(),target:aim,
    up:new T.Vector3(0,1,0).applyQuaternion(camera.quaternion).toArray(),fov:camera.fov}
}

const slider=document.querySelector('#seek'), play=document.querySelector('#play')
let frame=0,playing=false,origin=0
function draw(f){
  frame=Math.min(239,Math.max(0,f))
  slider.value=Math.round(frame)
  document.querySelector('#current').textContent=String(Math.round(frame)).padStart(3,'0')+' / 239'
  return animate(frame)
}
function pause(){ playing=false;play.textContent='Play' }
function tick(now){
  if(!playing)return
  const f=(now-origin)*.06
  draw(f)
  if(f>=239)pause()
  else requestAnimationFrame(tick)
}
function toggle(){
  if(playing)return pause()
  origin=performance.now()-(frame>=239?0:frame/.06)
  playing=true
  play.textContent='Pause'
  requestAnimationFrame(tick)
}
window.renderFrame = f => {
  if(!Number.isFinite(f)) throw new Error('Pass a numeric frame')
  pause()
  return draw(f)
}
slider.oninput=()=>window.renderFrame(+slider.value)
play.onclick=toggle
document.querySelectorAll('.jump').forEach(b=>b.onclick=()=>window.renderFrame(+b.dataset.frame))
window.addEventListener('keydown',e=>{
  if(e.code==='Space'){e.preventDefault();toggle()}
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault()
    window.renderFrame(Math.round(frame)+(e.key==='ArrowRight'?1:-1))
  }
})
draw(Number(params.get('frame'))||0)
if(params.has('play')) toggle()
