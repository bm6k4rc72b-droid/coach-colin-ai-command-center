// Read-only projection of the real road. A role, a file and a maker decision
// are separate evidence. None can advance another.
import { boardShots } from './board-script.js';
import fs from 'node:fs';
import { lensPlan } from './studio-lens.js';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const departments = JSON.parse(fs.readFileSync(new URL('departments.json',import.meta.url)));
const drawnGroups=new Set(['Looks: Flat 2D motion','Looks: Hand-drawn','Looks: Characters','Western hand-drawn animation']);
const drawnStyles=new Set(JSON.parse(fs.readFileSync(new URL('../styles.json',import.meta.url)))
 .filter(s=>drawnGroups.has(s.group)||s.slug==='warli').map(s=>s.slug));
function drawnLook(look){
 const style=look.toLowerCase().replace(/\s+/g,'-');
 if(drawnStyles.has(style))return true;
 if(/\b(?:live-action|photographic|filmed|3d|cgi|stop-motion)\b/.test(style))return false;
 return /^(?:2d|(?:hand-)?drawn|painted|illustrated|cel-animation|(?:paper-)?cut-?outs?|stick-figure|warli)\b/.test(style) ||
   /\b(?:2d-animation|hand-drawn|cel-animation|painting|illustration)\b/.test(style);
}
const checker = fileURLToPath(new URL('script.mjs',import.meta.url));
const lines = s=>s.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
const clean = s=>typeof s==='string'?s.replace(/<!--[\s\S]*?-->/g,'').trim():'';
const field = (s,key)=>lines(s.replaceAll('**','')).find(x=>x.toLowerCase().startsWith(key.toLowerCase()+':'))?.slice(key.length+1).trim()||'';
const sources = {
 purpose:['brief.md'],idea:['brief.md','ideas.txt'],research:['facts.md'],plan:['budget.txt','brief.md'],
 script:['script.txt','script-notes.md'],board:['board/shots.md'],camera:['script.txt','board/shots.md'],
 look:['brief.md','look.md'],light:['lights.md'],make:['shoot.md','prompts.md'],edit:['edit/notes.md','edit/edit.json'],
 sound:['sound/notes.md','sound/spots.md'],finish:['finish.md','out/qc.txt'],screen:['screening.md'],archive:['archive.json']
};
function library(text,proof,k){
 const result=[];
 if(proof.endsWith('.json')){
  // Accept only explicitly named choices. An arbitrary title is not a pick.
  const todo=[];
  try{todo.push(JSON.parse(text))}catch{return result}
  while(todo.length){
   const record=todo.pop();
   if(!record||typeof record!=='object')continue;
   for(const [key,value] of Object.entries(record)){
    if(value&&typeof value==='object')todo.push(value);
    if(!/^(technique|style|edit[ _-]?pattern|shot[ _-]?recipe)$/i.test(key))continue;
    const pick=clean(value)||clean(value?.pick);
    const by=clean(value?.by)||clean(record.by);
    if(pick)result.push({pick,...(by?{by}:{}),reason:clean(value?.reason)||clean(record.reason),proof});
   }
  }
  return result;
 }
 for(const line of lines(text.replaceAll('**',''))){
  const match=/^(?:[#*-]+\s*)?(technique|style|look|edit pattern|shot recipe|shape|hook|also):\s*(.+)$/i.exec(line);
  if(!match || (proof==='brief.md' && k!=='look') || (proof==='script.txt' && k==='camera' && !/shot recipe/i.test(match[1])))continue;
  const [pick,...rest]=match[2].split(/\s+(?:—|–|-|because|why:)\s+/i);
  if(pick && !/^[_ .-]+$/.test(pick))result.push({pick,reason:rest.join(' '),proof});
 }
 return result;
}
function checks(resolve,hasScript){
 const results={Hook:'not run',Loops:'not run',Structure:'not run','Cold read':'not run'};
 if(!hasScript)return results;
 const verdict=b=>b===true?'passed':b===false?'failed':'not run';
 try{
  const file=resolve('script.txt');
  const r=spawnSync(process.execPath,[checker,'--check',file,'--story','--studio-json'],{encoding:'utf8',timeout:6000,windowsHide:true});
  if(r.status===0){
   const x=JSON.parse(r.stdout);
   results.Hook=verdict(x.hook);
   results.Structure=verdict(x.structure);
   if(x.loops)results.Loops=verdict(x.loops.passed)+' · '+x.loops.opened+' opened, '+x.loops.closed+' closed';
  }
  const answers=resolve('coldread/answers.md');
  const cold=fileURLToPath(new URL('coldread.mjs',import.meta.url));
  const c=spawnSync(process.execPath,[cold,'check',file,'--answers',answers],{encoding:'utf8',timeout:6000,windowsHide:true});
  if(/^Cold read:/m.test(c.stdout)&&[0,2].includes(c.status))results['Cold read']=verdict(c.status===0);
 }catch{ /* No result is not a pass. */ }
 return results;
}
// Only an explicit maker record gets the owner's handwriting.
export function credit(record) {
 const owner=record?.who==='maker'||(!record?.who&&record?.by==='maker');
 const name=owner?'Owner':(record?.who==='agent'?record.author:record?.by)?.trim?.()||'not recorded';
 return {name,style:owner?'hand':'attribution'};
}
export function filmTree(stages,project,files,read,resolve,drafts=[]){
 const script=clean(read('script.txt')),brief=clean(read('brief.md'));
 // Imported notes describe work only. They cannot create a road or a gate.
 let notes;
 try{notes=JSON.parse(read('film-notes.json'))}catch{}
 // A live road owns its stages and plans. Only the picture link travels with it.
 const imported=stages.length?null:notes;
 const byNumber=new Map();
 function shotFor(n){
  if(!byNumber.has(n))byNumber.set(n,{n});
  return byNumber.get(n);
 }
 if(Array.isArray(imported?.shots))for(const x of imported.shots){
  if(!Number.isInteger(x?.n))continue;
  const entry=shotFor(x.n);
  for(const key of ['time','see','hear','camera'])entry[key] ||= clean(x[key]);
 }
 for(const row of lines(clean(read('board/shots.md')))){
  const [,n,time,,beat,camera,see,hear]=row.split('|').map(s=>s.trim());
  if(!/^\d+$/.test(n)||see===undefined)continue;
  // A populated storyboard field supersedes the imported note for this shot.
  const entry=shotFor(+n);
  for(const [key,value] of Object.entries({time,beat,camera,see,hear}))if(value)entry[key]=value;
 }
 const scriptShots=boardShots(script);
 scriptShots.forEach(({see,shot,hear,beat},i)=>{
  const entry=shotFor(i+1);
  // A live SHOT line replaces the whole camera direction, including removed settings.
  entry.camera=stages.length && shot ? shot : entry.camera || shot;
  entry.see ||= see;entry.hear ||= hear;entry.beat ||= beat;
 });
 const order=read('order.json'),placements=new Map(),rank=new Map();
 if(Array.isArray(order?.shots))for(const x of order.shots){
  if(!Number.isInteger(x?.n))continue;
  rank.set(x.n,rank.size);
  if(clean(x.file))placements.set(x.file,x.n);
  const shot=shotFor(x.n);
  if(!stages.length || !scriptShots[x.n-1]?.shot){
   const camera=[...new Set((Array.isArray(x.pins)?x.pins:[]).map(p=>clean(p?.Camera)).filter(Boolean))];
   shot.camera=[shot.camera,...camera,clean(x.move)].filter(Boolean).join(' · ');
  }
  shot.see ||= clean(x.id);
 }
 const footage=files.filter(f=>['video','image'].includes(f.kind)&&!f.name.startsWith('refs/'));
 const exports=footage.filter(f=>f.kind==='video'&&/^out\/[^/]+$/i.test(f.name)&&!/(?:^|[ /_-])(?:short|cover|thumb|cut|preview|trailer)(?:[ ._-]|$)/i.test(f.name));
 const modified=f=>{try{return fs.statSync(resolve(f.name)).mtimeMs}catch{return 0}};
 const final=exports.sort((a,b)=>modified(b)-modified(a))[0]?.name;
 for(const f of footage){
  // A waiting picture can have a shot number without being a rendered try.
  if(f.name===notes?.waiting && !placements.has(f.name))continue;
  const n=placements.get(f.name)??/(?:^|\/)shot[-_ ]?(\d+)(?:\D|$)/i.exec(f.name)?.[1];
  if(!n||f.name.startsWith('out/'))continue;
  const shot=shotFor(+n);
  (shot.tries??=[]).push(f.name);
 }
 const shots=[...byNumber.values()];
 if(rank.size)shots.sort((a,b)=>(rank.get(a.n)??Infinity)-(rank.get(b.n)??Infinity));
 const nodes={};
 const sections=imported?['idea','script','board','camera','plan','look','sound'].filter(k=>
  clean(imported[k])||(['board','camera'].includes(k)&&shots.length)||(k==='sound'&&files.some(f=>f.kind==='audio'))):[];
 for(const k of [...stages.map(s=>s.k),...sections,'director']){
  const sheet=clean(read('departments/'+k+'.md'));
  const work=new Map(sheet.split(/^## /m).slice(1).map(block=>{
   const [role,...body]=lines(block);
   return [role,body.filter(x=>/^Done:\s*\S/i.test(x)).map(x=>x.slice(5).trim()).join('\n')];
  }));
  const crew=(departments[k]||[]).map(({role,duty})=>({role,duty,done:work.get(role)}));
  const docs=(sources[k]||[k+'.md']).map(proof=>[proof,clean(read(proof))]).filter(([,s])=>s);
  const picks=[...docs,['departments/'+k+'.md',sheet]].flatMap(([proof,s])=>library(s,proof,k));
  const full=docs.map(([,s])=>s).join('\n\n');
  const note=crew.map(r=>r.done).filter(Boolean).join('\n');
  const summary={
   idea:field(brief,'The idea in one sentence')||clean(read('ideas.txt')),purpose:field(brief,'Who'),plan:field(brief,'Budget'),
   look:field(brief,'Look'),script:lines(script).filter(x=>/^HEAR:/i.test(x)).map(x=>x.slice(5).replace(/\[[^\]]+\]/g,'').trim()).join('\n'),
   board:shots.map(s=>s.see).filter(Boolean).join('\n'),camera:shots.map(s=>s.camera).filter(Boolean).join('\n'),
   director:note||field(brief,'Direction'),measure:project.results?.at?.(-1)?.note
  }[k];
  const text=clean(imported?.[k])||summary||note||(k==='idea'||k==='director'?'':lines(full).filter(x=>!/^#/.test(x)).join('\n'));
  const back=project.watchdog?.[k]?.verdict==='sent back';
  const auto=!!project.auto?.[k];
  const versions=drafts.filter(d=>({screenplay:"board",direction:"director"}[d.key]||d.key)===k).map(d=>({name:d.name,text:clean(read(d.name))}));
  const agent=({idea:'ideas',script:'writer',board:'board artist',director:'Odysseus, director',camera:'cinematographer',plan:'planner',look:'art director',sound:'sound designer'})[k]||crew[0]?.role;
  nodes[k]={agent,handedIn:!!project.handedIn?.[k],redoBy:clean(project.redo?.[k])?{who:'maker'}:{who:'agent',author:'Watchdog'},versions,crew,picks,text,full:clean(imported?.[k])||full||text,auto,words:auto?'':clean(project.makerWords?.[k]),redo:clean(project.redo?.[k])||(back?clean(project.watchdog[k].notes):'')};
  if(k==='script')nodes[k].checks=checks(resolve,lines(script).some(x=>!x.startsWith('#')));
 }
 const listed=name=>footage.find(f=>f.name===name)?.name;
 const opening=shots.find(s=>s.n===notes?.openingShot);
 if(opening)opening.preview=listed(notes.waiting);
 for(const shot of shots)Object.assign(shot,lensPlan(shot));
 const drawn=drawnLook(clean(project.picks?.look)||clean(project.picks?.style)||clean(project.look)||field(brief,'Look')||clean(imported?.look));
 return {drawn,nodes,shots,final,choiceWho:clean(imported?.choiceWho),sections,title:clean(imported?.title),waiting:listed(notes?.waiting),
  choice:listed(imported?.choice),choiceLabel:clean(imported?.choiceLabel),choiceWords:clean(imported?.choiceWords)};
}

// Use measured border boxes. Curves turn only in the empty bands between ranks.
// The middle item can stay on the trunk even with unequal branches.
export function layoutTree(rows) {
 let bottom=0,radius=0,previous=[],trunk;
 const latest=rows.map(r=>r.items.some(b=>b.yes)).lastIndexOf(true);
 const edges=[],boxes=[];
 for(const [index,{items,center,gap=42,rise=90,collect=false}] of rows.entries()){
  const chosen=items[center]?.yes?items[center]:items.find(b=>b.yes)||items[center??Math.floor(items.length/2)];
  const width=items.reduce((w,b)=>w+b.w+gap,-gap);
  let left=center==null?-width/2:-items.slice(0,center).reduce((w,b)=>w+b.w+gap,0)-items[center].w/2;
  const top=bottom+(previous.length?rise:0),joint=previous.length?bottom+rise*.44:0;
  const row=items.map(item=>{
   const x=left+item.w/2,y=top+(item.drop||0);
   left+=item.w+gap;
   radius=Math.max(radius,Math.abs(x)+item.w/2);
   const box={...item,x,y};boxes.push(box);
   if(previous.length)edges.push({x:0,y:joint,u:x,v:top-10,end:y-10,heavy:item.yes||index<=latest&&item===chosen,tip:true});
   return box;
  });
  if(!previous.length&&center!=null){
   const root=row[center];
   for(const p of row)if(p!==root&&p.y>42){
    edges.push({x:Math.sign(p.x)*(root.w/2+8),y:30,u:p.x,v:p.y-10,heavy:p.yes,tip:true});
   }
  }
  for(const p of previous)if(collect||p.x===0||previous.length===1||index<=latest&&p===trunk){
   edges.push({x:p.x,start:p.y+p.h,y:bottom+6,u:0,v:joint,heavy:index<=latest&&p===trunk});
  }
  bottom=Math.max(...row.map(p=>p.y+p.h));
  trunk=row[items.indexOf(chosen)];
  previous=row;
 }
 return {boxes,edges,radius,height:bottom};
}
