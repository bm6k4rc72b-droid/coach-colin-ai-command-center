let chatHidden=false;
const answerDrafts=new Map();
function decision(n){
 const c=data.cards[n],by=credit(c);
 return el('div',by.style,by.name+' · '+(c?.reason||c?.state||'Open'))
}
const paper={x:0,y:0,z:1,key:'start'};
window.addEventListener('keydown',e=>$('wall')?.keys(e));
const short=(s,n=100)=>s?.length>n?s.slice(0,n-1)+'…':s||'';
const star=s=>'✦  '+s;
function filmWall(view){
 const {nodes,final}=data.tree,stages=data.progress.stages;
 // A hand-linked alternative may have no shot number in its filename.
 const shots=data.tree.shots.map(s=>({...s,tries:[...(s.tries||[])]}));
 const choices=latestLenses(data.messages);
 function lensLine(s,compact=false){
  const choice=choices.get(s.n);
  const label=choice?'Owner · '+lensSentence(choice.lens)+(s.tries.length?' Needs making again':''):short(s.camera||'Choose a lens',65);
  return button('Shot '+s.n+' · Lens'+(compact&&!choice?'':' · '+label),()=>openLens(s,choice?.lens),'lensLine')
 }
 const assigned=new Map(shots.flatMap(s=>s.tries.map(n=>[n,s])));
 for(const f of assets){
  if(assigned.has(f.name)||f.kind==='html'||f.name===final)continue;
  let p=data.cards[f.name]?.parent;
  const seen=new Set();
  while(p&&!assigned.has(p)&&!seen.has(p)){seen.add(p);p=data.cards[p]?.parent}
  if(assigned.has(p)){const shot=assigned.get(p);shot.tries.push(f.name);assigned.set(f.name,shot)}
 }
 const get=k=>stages.find(s=>s.k===k);
 const {waiting,choice,choiceLabel,sections}=data.tree;
 const available=k=>get(k)||sections.includes(k);
 const wall=el('div'),sheet=el('div','folio'),rows=[],targets=new Map();
 wall.id='wall';wall.tabIndex=0;wall.append(sheet);view.append(wall);
 const names={purpose:'Purpose',rights:'Rights',board:'Screenplay',director:'Direction',camera:'Cinematography'};
 const title=k=>names[k]||get(k)?.title||k[0].toUpperCase()+k.slice(1);
 const by=k=>get(k)?.agent||nodes[k]?.agent||'not recorded';
 const accepted=k=>get(k)?.approved&&!nodes[k].auto&&!nodes[k].redo&&!['sent back','refused'].includes(get(k).review);
 function statusText(s){
  if(!s)return '';
  if(s.stop)return 'Waiting for you';
  if(['sent back','refused'].includes(s.review)||nodes[s.k].redo)return '× Rejected';
  if(s.approved)return nodes[s.k].auto?'Automatic':'✓';
  return ({started:'Working',done:'Done',todo:'',manual:'Manual'})[s.state]||s.state;
 }
 const one=s=>s.tries?.find(n=>data.cards[n]?.state==='Picked')||s.tries?.find(n=>data.cards[n]?.state!=='Rejected');
 const showFile=n=>show(el('h2','',label(n)),picture(byName.get(n),true),decision(n),button('On the board',()=>locate(n)));
 const photo=(n,caption)=>{
  const f=byName.get(n),a=el('div','print'),b=button('',()=>showFile(n),'negative '+status(f));
  b.ariaLabel=label(n);b.append(media(f));a.append(b,el('div','legend',star((f.kind==='video'?'PLAYING · ':'')+(caption||label(n)))));
  if(status(f)!=='Open')a.append(decision(n));
  return a;
 };
 function crew(k){
  const list=el('details','credits');list.append(el('summary','','Department / '+nodes[k].crew.length+' roles'));
  for(const r of nodes[k].crew){
   const d=el('details'),name=el('summary','',r.role);
   d.append(name,el('div','',r.duty));list.append(d);
   if(r.done)name.append(el('span','',' · '+r.done));
  }
  return list;
 }
 function explain(k){
  const n=nodes[k],s=get(k),blocks=[el('h1','',title(k)),el('p','',by(k)+'  '+statusText(s))];
  if(n.words&&accepted(k)||n.redo)blocks.push(el('p',credit(n.redo?n.redoBy:{who:'maker'}).style,(n.redo?credit(n.redoBy).name:'Owner')+' · '+(n.redo||n.words)));
  if(n.full)blocks.push(el('div','transcript',n.full));
  if(s)blocks.push(el('p','','Road: '+s.state+(s.review?' / Review: '+s.review:'')));
  if(s?.note)blocks.push(el('p','attribution',(s.review==='refused'?'Watchdog':'not recorded')+' · '+s.note));
  for(const p of n.picks)blocks.push(el('p','',credit(p).name+' · '+p.pick+' · '+p.reason+' ('+p.proof+')'));
  if(n.crew.length)blocks.push(crew(k));show(...blocks);
 }
 function pictureRow(){
  const strip=el('div','scenes');
  for(const s of shots.slice(0,3)){
   const n=one(s)||s.preview,a=el('div');
   if(n)a.append(media(byName.get(n)));else a.append(el('div','noFrame','No frame yet'));a.append(el('div','',s.n+'  '+short(s.see||s.camera,34)));strip.append(a)
  }
  return strip;
 }
 function badges(n){
  const a=el('div','checks');
  for(const [name,result] of Object.entries(n.checks))a.append(el('span',result.startsWith('failed')?'reason':'',name+' · '+result));
  return a;
 }

 function block(width,cls,...children){
  const box=el('div','bough '+cls);box.style.width=width+'px';box.append(...children);sheet.append(box);return box
 }
 function rank(list,opts={}){
  const items=list.filter(Boolean);if(items.length)rows.push({items,...opts})
 }
 function fan(items,limit,opts={}){
  if(!items.length)return;
  const count=Math.ceil(items.length/limit),per=Math.ceil(items.length/count);
  for(let i=0;i<items.length;i+=per)rank(items.slice(i,i+per),{rise:210,...opts,collect:i>0||opts.collect!==false});
 }
 function textCard(t,cls='',limit=160){
  return t.length>limit?button(short(t,limit),()=>show(el('div','transcript',t)),cls):el('div',cls,t)
 }
 function heading(k,major=false){
  const a=button('',()=>major?wall.jump(k):explain(k),'heading');
  a.id='tree-'+k;a.append(el('b','',title(k)));
  const state=statusText(get(k));
  if(state)a.append(el('span',state==='✓'||get(k)?.stop||state.startsWith('×')?'urgent':'decision',state));
  return a
 }
 function details(k){
  const n=nodes[k],a=el('div','credit');
  const missing=get(k)?!n.handedIn&&!get(k).approved:!n.text&&!n.versions.length&&k!=='sound';
  a.append(el('b','',by(k)+(missing?' · not handed in':'')));
  for(const r of n.crew)if(r.done)a.append(textCard(r.role+' · '+r.done));
  for(const p of n.picks)a.append(textCard(star(credit(p).name+' · '+p.pick)+(p.reason?' · '+p.reason:''),'pick'));
  if(!n.crew.length&&!n.picks.length&&!by(k))return a;
  a.append(button('Read in full'+(n.crew.length?' · '+n.crew.length+' roles':''),()=>explain(k),'readMore'));
  return a
 }
 function evidence(k,a){
  const n=nodes[k],s=get(k);
  if(n.redo||n.words)a.append(textCard((n.redo?credit(n.redoBy).name:'Owner')+' · '+(n.redo||n.words),n.redo?credit(n.redoBy).style:'hand'));
  if(s?.review==='refused'&&s.note)a.append(textCard('Watchdog · '+s.note,'attribution'));
  const form=[...$('stops').children].find(p=>p.dataset.stage===k);
  if(form){a.append(form);if(!waiting)targets.set('waiting',form)}
 }
 function side(k){
  const n=nodes[k],a=el('div','minor');a.append(heading(k));
  if(n.text)a.append(textCard(n.text,'',95));
  a.append(details(k));evidence(k,a);targets.set(k,a);return a
 }
 function print(n){
  const f=byName.get(n),picked=status(f)==='Picked',urgent=n===waiting;
  const a=photo(n,(picked?'✓  ':status(f)==='Rejected'?'Rejected · ':'')+label(n));
  if(urgent){
   targets.set('waiting',a);a.prepend(el('b','urgent','Waiting for you'));
   const shot=shots.find(s=>s.preview===n)||shots.find(s=>s.tries.includes(n));
   if(shot)a.append(lensLine(shot,true));
   const box=el('div','response'),input=el('textarea');
   input.placeholder='Your answer about this picture';input.ariaLabel=input.placeholder;
   input.value=answerDrafts.get(n)||'';input.oninput=()=>answerDrafts.set(n,input.value);
   box.append(input,button('Send answer',async()=>{
    if(!input.value.trim())return input.focus();
    if(await send({kind:'message',cards:[n],text:input.value,review:n}))answerDrafts.delete(n)
   },'primary'));a.append(box)
  }
  if(n===choice&&data.tree.choiceWords)a.append(textCard(credit({who:data.tree.choiceWho}).name+' · '+data.tree.choiceWords,credit({who:data.tree.choiceWho}).style));
  if(n===choice)a.prepend(el('b','choice','✓ '+credit({who:data.tree.choiceWho}).name+' · '+choiceLabel));
  const parent=data.cards[n]?.parent;
  if(byName.has(parent))a.append(el('div','origin','From '+label(parent)));
  for(const m of messages().filter(m=>m.cards?.includes(n)&&['message','note','read','done','question'].includes(m.kind))){
   a.append(textCard(credit(m).name+' · '+(m.who==='agent'&&m.kind!=='note'?labels[m.kind]+'  ':'')+m.text,credit(m).style,230))
  }
  for(const pin of data.notes.filter(x=>x.card===n))a.append(textCard(credit(pin).name+' · '+pin.text,credit(pin).style));
  for(const r of data.refs.filter(r=>r.card===n&&byName.has(r.ref)))a.append(reference(r));
  return a
 }
 const reference=r=>photo(r.ref,(r.source||r.url||label(r.ref))+' · '+(r.licence||r.license||'licence unknown'));
 const spare=assets.filter(f=>!assigned.has(f.name)&&f.kind!=='html'&&f.name!==final);
 const take=re=>spare.filter(f=>re.test(f.name)&&!assigned.has(f.name)).map(f=>{assigned.set(f.name,true);return f.name});
 const cast=take(/(?:^|\/)(?:cast|characters?|cut[-_ ]?outs?)(?:[_/ .-]|$)/i);
 const department={look:take(/^(look|style)\//i),package:take(/cover|thumb/i),edit:take(/^edit\//i),make:take(/^make\//i)};
 const keys=['idea','script','board','director','camera'].filter(k=>available(k)||k==='director'&&(stages.length||nodes.director.text));
 const feeds={purpose:'idea',research:'script',plan:'board',rights:'director'};
 const used=new Set(keys);
 if(data.progress.warning||!keys.length)rank([block(600,'empty',el('p','',data.progress.warning||(data.busy?'Reading the film…':'No project road yet.')))]);
 for(const [i,k] of keys.entries()){
  const n=nodes[k],a=block(k==='idea'?780:k==='board'?940:k==='camera'?850:620,'major '+k,heading(k,true));
  targets.set(k,a);a.yes=accepted(k);
  const left=block(330,'west'),right=block(330,'east');
  for(const [sideKey,target] of Object.entries(feeds))if(get(sideKey)||sections.includes(sideKey)){
   if((keys.includes(target)?target:keys[0])===k){left.append(side(sideKey));used.add(sideKey);left.yes=accepted(sideKey)}
  }
  if(k==='idea')a.append(textCard(n.text||data.progress.title,'premise',210));
  if(k==='script'){
   a.append(textCard(n.full||'No script yet.','scriptPage',850));
   if(get(k))left.append(badges(n));
  }
  if(k==='board'&&shots.length)a.append(pictureRow());
  if(k==='director'&&n.text)a.append(textCard(n.text,'lavender',230));
  if(k==='camera'){
   const lenses=[...new Set(n.text.match(/\d+(?:\.\d+)?\s*mm\b/gi)||[])];
   const optics=el('div','optics');
   for(const [name,t] of [['Lenses',lenses.join(' · ')],['Camera',n.text],['Light',nodes.light?.text]]){
    const item=el('div');item.append(el('b','',name),textCard(t||'No notes yet','',115));optics.append(item)
   }
   if(sections.length){left.append(optics.firstChild);right.append(optics.lastChild)}
   const list=el('div','lensList');
   for(const s of shots)list.append(lensLine(s));
   a.append(optics,list)
  }
  if(!left.childNodes.length)left.append(details(k));else right.append(details(k));
  evidence(k,right);
  if(!right.textContent&&n.full&&k!=='idea'&&!sections.length)right.append(button('Read in full',()=>explain(k),'readMore'));
  const wings=[left,a,right];
  for(const [index,draft] of n.versions.entries()){
   const page=button('',()=>show(el('h2','',draft.name),el('div','transcript',draft.text)),'draftPage');
   page.append(el('b','',draft.name),el('div','',short(draft.text,140)));
   (index%2?right:left).append(page)
  }
  left.drop=right.drop=i?45:95;
  const visible=wings.filter(x=>x===a||x.textContent||x.querySelector('img,video'));
  for(const wing of wings)if(!visible.includes(wing))wing.remove();
  rank(visible,{center:visible.indexOf(a),gap:90+i*60,rise:165});
 }
 const loose=take(/./);
 const visual=n=>{
  const a=block(n===waiting?500:n===choice?380:350,'frame',print(n));a.yes=n===choice||data.cards[n]?.state==='Picked';return a
 };
 fan(loose.map(visual),7,{collect:false});
 const takes=shots.map(s=>{
  const a=block(s.tries.length?Math.min(1570,Math.max(550,s.tries.length*540)):235,'take');
  a.append(button(star('Shot '+s.n)+'   '+(s.time||''),()=>show(el('h2','',s.see||'Shot '+s.n),el('p','',s.camera),el('p','',s.hear),...s.tries.map(n=>photo(n)))));
  a.append(lensLine(s));
  if(!s.tries.length){
   if(s.preview){const pending=s.preview===waiting,b=button('',()=>pending?wall.jump('waiting'):showFile(s.preview),'preview');b.append(media(byName.get(s.preview)),pending?'Waiting for you':'Opening preview');a.append(b)}
   else a.append(el('div','noFrame'))
  }
  a.append(textCard(s.see||s.camera||'Action not recorded','action',220));
  if(s.tries.length){
   a.append(textCard(s.camera||'','',145));
   const group=el('div','options');
   for(const file of s.tries)group.append(print(file));
   a.append(group);fanOut(group);a.yes=s.tries.some(n=>data.cards[n]?.state==='Picked')
  }
  return a
 });
 fan(takes,takes.some(a=>a.yes||a.querySelector('.options'))?4:14,{gap:35,collect:!!loose.length});
 fan(data.refs.filter(r=>!r.card&&byName.has(r.ref)).map(r=>block(310,'',reference(r))),6);
 const after=new Set(['publish','promote','measure','money','archive']);
 const remaining=[...new Set([...stages.map(s=>s.k),...sections])].filter(k=>!used.has(k));
 if(cast.length){
  const look=remaining.indexOf('look'),head=block(430,'department cast',...(look<0?[el('b','','Look · Cast')]:[side('look')]));
  if(look>=0){remaining.splice(look,1);head.yes=accepted('look')}
  rank([head],{collect:true,rise:110});
  fan([...cast,...department.look].map(visual),10,{gap:40,rise:120});department.look=[]
 }
 const minors=remaining.map(k=>{
  const a=block(after.has(k)?275:340,after.has(k)?'department release':'department',side(k));a.yes=accepted(k);
  if(k==='sound')for(const f of data.files.filter(f=>f.kind==='audio'&&!f.name.startsWith('refs/'))){
   const player=el('audio');player.controls=true;player.src=f.url;a.append(el('div','',star(label(f.name))),player)
  }
  const strip=el('div','portraits');
  for(const file of department[k]||[])strip.append(print(file));
  if(k==='make'){a.style.width='720px'}
  if(k==='make')for(const s of shots.filter(one).slice(0,3))strip.append(photo(one(s)));
  if(strip.children.length)a.prepend(strip);
  return a
 });
 for(const [k,files] of Object.entries(department))if(!remaining.includes(k))fan(files.map(visual),6);
 fan(minors.filter((_,i)=>!after.has(remaining[i])),8,{gap:48});
 const end=block(final?1750:880,'end',el('b','','Final film'),el('div','',data.progress.title));targets.set('final',end);
 if(final){
  const video=media(byName.get(final),true);video.loop=video.autoplay=true;
  end.append(video,button('Play full size',()=>showFile(final)));
 }else{
  const missing=shots.filter(s=>!one(s)).length;
  end.append(el('p','',(missing?missing+' shots without frames. ':'')+(waiting?'Opening still waiting for review. ':'')+'No delivered film yet.'))
 }
 rank([end],{rise:180,collect:true});
 fan(minors.filter((_,i)=>after.has(remaining[i])),5,{gap:80,rise:135});
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');sheet.prepend(svg);
 let geometry;
 const width=()=>wall.clientWidth,height=()=>wall.clientHeight-62;
 function paint(){
  const {x,y,z}=paper;
  sheet.style.transform='translate('+(width()/2-x*z)+'px,'+(height()/2-y*z)+'px) scale('+z+')';
  sheet.style.setProperty('--stroke',Math.max(1.6,.86/z)+'px');
 }
 function jump(key){
  if(sheet.classList.contains('overview')!==(key==='all')){sheet.classList.toggle('overview',key==='all');paper.key=key;layout();return}
  const t=targets.get(key)||targets.get(keys[0])||end;
  const x=t.getBoundingClientRect(),p=sheet.getBoundingClientRect();
  const z=paper.z;
  paper.key=key;
  if(key==='all'){
   paper.z=Math.min((width()-22)/(geometry.radius*2+10),(height()-20)/geometry.height);
   paper.x=0;paper.y=geometry.height/2;
  }else{
   const opening=key==='start',cam=key==='camera';
   const fit=opening?Math.min(.87,(width()-32)/t.offsetWidth):cam?Math.min(.95,(width()-26)/(width()<650?850:Math.min(geometry.radius*2+50,shots.some(s=>s.tries.length)?4200:2300))):Math.min(1.15,(width()-32)/t.offsetWidth,(height()-40)/t.offsetHeight);
   paper.x=(x.left+x.width/2-p.left)/z;
   paper.y=(x.top-p.top)/z+(opening||cam?(height()/2-24)/fit:t.offsetHeight/2);
   paper.z=fit
  }
  paint()
 }
 wall.jump=jump;
 function layout(){
  geometry=layoutTree(rows.map(r=>({...r,...(paper.key==='all'&&width()>1000?{
   gap:r.center!=null?600+r.gap*2.4:Math.max(r.gap||42,Math.min(1350,(Math.min(10600,width()/height()*4700)-r.items.reduce((s,a)=>s+a.offsetWidth,0))/Math.max(1,r.items.length-1))),
   rise:Math.min(r.rise||90,130)
  }:{}),items:r.items.map(a=>({a,w:a.offsetWidth,h:a.offsetHeight,drop:a.drop,yes:a.yes}))})));
  for(const {a,x,y,w} of geometry.boxes){a.style.left=x-w/2+'px';a.style.top=y+'px'}
  svg.replaceChildren();
  for(const {x,y,u,v,heavy,tip,start,end} of geometry.edges){
   const path=document.createElementNS(svg.namespaceURI,'path'),mid=(y+v)/2;
   path.setAttribute('d','M'+x+' '+(start??y)+' V'+y+' C'+x+' '+mid+' '+u+' '+mid+' '+u+' '+v+' V'+(end??v)+(tip?' l-5 -9 m5 9 l5 -9':''));
   if(heavy)path.classList.add('strong');
   svg.append(path)
  }
  if(paper.key)jump(paper.key);else paint()
 }
 const observer=new ResizeObserver(()=>{if(!wall.isConnected)observer.disconnect();else layout()});
 for(const r of rows)for(const a of r.items)observer.observe(a);
 observer.observe(wall);
 const bar=el('div','dock');
 function scale(f,x=width()/2,y=height()/2){
  const z=paper.z,next=Math.max(Math.min(.04,z),Math.min(4,z*f));
  paper.x+=(x-width()/2)*(1/z-1/next);paper.y+=(y-height()/2)*(1/z-1/next);
  paper.z=next;paper.key='';
  if(next>.33&&sheet.classList.contains('overview')){
   const anchor=geometry.boxes.reduce((a,b)=>Math.abs(a.y-paper.y)<Math.abs(b.y-paper.y)?a:b);
   sheet.classList.remove('overview');layout();
   const moved=geometry.boxes.find(b=>b.a===anchor.a);
   paper.y+=moved.y-anchor.y;paper.x+=moved.x-anchor.x
  }
  paint()
 }
 function pan(x,y){paper.key='';paper.x+=x/paper.z;paper.y+=y/paper.z;paint()}
 bar.append(button('−',()=>scale(.8)),button('Whole tree',()=>jump('all')),button('+',()=>scale(1.25)),button('Idea',()=>jump('start')),button('Final film',()=>jump('final')));
 view.append(bar);
 wall.onwheel=e=>{
  if(e.target.closest('.lensList')&&!e.ctrlKey&&!e.metaKey)return;
  e.preventDefault();const b=wall.getBoundingClientRect();
  if(e.ctrlKey||e.metaKey)scale(Math.exp(-e.deltaY*.003),e.clientX-b.left,e.clientY-b.top);else pan(e.deltaX,e.deltaY)
 };
 const touches=new Map();
 let dragged=false;
 wall.onpointerdown=e=>{
  if(e.button||e.target.closest('video,audio,input,textarea,.stop,.lensList'))return;
  dragged=false;touches.set(e.pointerId,e)
 };
 wall.onpointermove=e=>{
  const old=touches.get(e.pointerId);if(!old)return;
  if(!dragged&&Math.hypot(e.clientX-old.clientX,e.clientY-old.clientY)<4)return;
  dragged=true;wall.setPointerCapture(e.pointerId);touches.set(e.pointerId,e);
  const other=[...touches.values()].find(v=>v!==e);
  if(other){
   const d=v=>Math.hypot(v.clientX-other.clientX,v.clientY-other.clientY),b=wall.getBoundingClientRect();
   if(d(old)>0)scale(d(e)/d(old),(e.clientX+other.clientX)/2-b.left,(e.clientY+other.clientY)/2-b.top)
  }else pan(old.clientX-e.clientX,old.clientY-e.clientY)
 };
 wall.onpointerleave=e=>{if(!wall.hasPointerCapture(e.pointerId))touches.delete(e.pointerId)};
 wall.onpointercancel=wall.onpointerup=e=>touches.delete(e.pointerId);
 wall.addEventListener('click',e=>{if(dragged&&e.detail){e.stopPropagation();dragged=false}},true);
 wall.onfocusin=e=>{
  if(!e.target.matches(':focus-visible')||e.target===wall)return;
  const r=e.target.getBoundingClientRect(),b=wall.getBoundingClientRect();
  if(r.left<0||r.right>width()||r.top<b.top||r.bottom>b.top+height())pan(r.left+r.width/2-width()/2,r.top+r.height/2-b.top-height()/2)
 };
 wall.keys=e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest('textarea,input,select,video,audio,dialog'))return;
  const actions={'0':()=>jump('all'),i:()=>jump('start'),f:()=>jump('final'),w:()=>$('waiting').click(),'+':()=>scale(1.25),'=':()=>scale(1.25),'-':()=>scale(.8),ArrowUp:()=>pan(0,-90),ArrowDown:()=>pan(0,90),ArrowLeft:()=>pan(-90,0),ArrowRight:()=>pan(90,0)};
  if(Object.hasOwn(actions,e.key)){e.preventDefault();actions[e.key]()}
 };
 layout();

}
// Arrows occupy their own band above a flex row, including wrapped rows.
function fanOut(group){
 const ns='http://www.w3.org/2000/svg';
 const svg=document.createElementNS(ns,'svg');svg.setAttribute('aria-hidden','true');
 const items=[...group.children];group.append(svg);
 function drawLinks(){
  svg.replaceChildren();
  const rows=new Map();
  for(const a of items){
   const y=a.offsetTop;
   if(!rows.has(y))rows.set(y,[]);
   rows.get(y).push(a.offsetLeft+a.offsetWidth/2)
  }
  for(const [y,xs] of rows){
   const x0=group.clientWidth/2;
   for(const x of xs){
    const p=document.createElementNS(ns,'path');
    p.setAttribute('d','M'+x0+' '+(y-41)+' C'+x0+' '+(y-20)+' '+x+' '+(y-28)+' '+x+' '+(y-5)+' l-3 -6 m3 6 l3 -6');svg.append(p)
   }
  }
 }
 new ResizeObserver(drawLinks).observe(group);drawLinks()
}

// Board marks use board coordinates, so a pan or zoom never detaches them.
function artTools(canvas){
 const bar=el('div','dock art'),plane=canvas.querySelector('#tree');
 const icons={
  Select:'M5 3L19 13L12 14L9 20Z',
  Hand:'M7 12V6Q9 3 10 6V10V4Q12 1 13 4V10V5Q16 3 16 6V11V8Q19 6 19 10V15Q18 22 11 20L4 13Q3 10 7 12Z',
  Pen:'M4 20L6 14L17 3L21 7L10 18Z M6 14L10 18 M15 5L19 9',
  Pin:'M12 21Q-1 5 12 4Q25 5 12 21Z M10 10A2 2 0 1 0 14 10A2 2 0 1 0 10 10',
  Shape:'M4 5H20V19H4Z',Note:'M5 4H19V14L14 20H5Z M14 20V14H19',
  Arrow:'M4 20L19 5M10 5H19V14',Picture:'M3 5H21V19H3Z M3 16L9 10L13 14L16 11L21 16M15 8H16'
 };
 let tool='Select',suppress=false;
 const ns='http://www.w3.org/2000/svg';
 const svg=()=>document.createElementNS(ns,'svg');
 const path=(root,d)=>{const p=document.createElementNS(ns,'path');p.setAttribute('d',d);root.append(p);return p};
 const ink=svg();ink.classList.add('ink');plane.append(ink);
 function selectTool(name){
  tool=name;canvas.dataset.tool=tool;
  for(const b of bar.children)b.setAttribute('aria-pressed',b.title===name);
 }
 for(const [name,d] of Object.entries(icons)){
  const b=button('',()=>{
   if(name==='Picture'){
    const list=el('div','stack');
    for(const f of assets)list.append(button(label(f.name),()=>locate(f.name)));
    show(el('h2','','Find a picture or clip'),list);return
   }
   selectTool(name)
  });
  const i=svg();i.setAttribute('viewBox','0 0 24 24');path(i,d);
  b.title=b.ariaLabel=name;b.append(i);bar.append(b);
 }
 selectTool(tool);
 const coord=e=>{const r=plane.getBoundingClientRect();return [Math.round((e.clientX-r.left)/zoom),Math.round((e.clientY-r.top)/zoom)]};
 function drawMark({tool,points}){
  const [x,y]=points[0],[u,v]=points.at(-1);
  if(tool==='Shape')return 'M'+x+' '+y+' H'+u+' V'+v+' H'+x+' Z';
  if(tool==='Arrow'){
   const a=Math.atan2(y-v,x-u),tip=t=>[u+16*Math.cos(a+t),v+16*Math.sin(a+t)];
   return 'M'+[x,y]+' L'+[u,v]+' M'+tip(.42)+' L'+[u,v]+' '+tip(-.42)
  }
  return 'M'+points.join(' L')
 }
 const note=mark=>{
  const t=el('textarea');t.value=mark.text||'';t.placeholder='Your note';
  show(el('h2','','Board note'),t,button('Save note',()=>send({...mark,kind:'mark',text:t.value}),'primary'));t.focus()
 };
 for(const mark of data.marks||[]){
  if(mark.tool!=='Note'){path(ink,drawMark(mark));continue}
  const b=button(credit(mark).name+' · '+mark.text,()=>note(mark),credit(mark).style+' floating'),[x,y]=mark.points[0];
  b.style.left=x+'px';b.style.top=y+'px';plane.append(b);
  b.onpointerdown=e=>{
   e.stopPropagation();b.setPointerCapture(e.pointerId);
   const start=coord(e);let dest;
   b.onpointermove=v=>{const [u,w]=coord(v);dest=[x+u-start[0],y+w-start[1]];b.style.left=dest[0]+'px';b.style.top=dest[1]+'px'};
   b.onpointerup=()=>{b.onpointermove=null;if(dest&&Math.hypot(dest[0]-x,dest[1]-y)>4){suppress=true;send({...mark,kind:'mark',points:[dest]})}}
  };
 }
 canvas.addEventListener('click',e=>{if(suppress&&e.detail){e.stopImmediatePropagation();suppress=false}},true);
 canvas.addEventListener('pointerdown',e=>{
  suppress=false;
  if(tool==='Select'||e.button!==0||e.target.closest('.inspector'))return;
  e.stopImmediatePropagation();suppress=true;
  if(tool==='Pin'){
   const pic=e.target.closest('.pic'),card=pic?.closest('.node')?.dataset.name;
   if(card)editPin({card,...point(pic,e)});else tell('Choose a spot on a picture.');return
  }
  const mark={tool,points:[coord(e)]};
  if(tool==='Note'){note(mark);return}
  canvas.setPointerCapture(e.pointerId);
  const line=path(ink,'');
  const move=v=>{
   if(tool==='Hand'){camera.fit=false;camera.x+=v.movementX;camera.y+=v.movementY;canvas.schedule();return}
   if(tool==='Pen'){if(mark.points.length<4096)mark.points.push(coord(v))}else mark.points[1]=coord(v);
   line.setAttribute('d',drawMark(mark))
  };
  canvas.addEventListener('pointermove',move);
  canvas.addEventListener('lostpointercapture',()=>{
   canvas.removeEventListener('pointermove',move);
   if(mark.points.length>1)send({...mark,kind:'mark'});else line.remove()
  },{once:true});
 },true);
 return bar;
}
