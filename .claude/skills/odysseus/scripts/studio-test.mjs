import { filmTree, layoutTree, credit } from './studio-tree.mjs';
import { boardShots } from './board-script.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { localRequest, safeName } from './pick.mjs';
import { scan, inside, answer, timeline, syncTiming, serve } from './studio.mjs';
import { findBrowser, openPage } from './browser.mjs';
import { setTimeout as delay } from 'node:timers/promises';
import { empty, inbox, preference, read, revise, take } from './studio-store.mjs';

async function renderedLens(dir, drawn, rejection) {
  fs.mkdirSync(path.join(dir,'studio'),{recursive:true});
  fs.writeFileSync(path.join(dir,'shot-01-opening-preview.png'),Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64'));
  fs.writeFileSync(inbox(dir),JSON.stringify({...empty(),cards:{'shot-01-opening-preview.png':rejection}}));
  fs.writeFileSync(path.join(dir,'film-notes.json'),JSON.stringify({
    waiting:'shot-01-opening-preview.png',openingShot:1,look:'stick-figure',shots:[{n:1,camera:'42 mm f/2',hear:'Train'}]
  }));
  fs.mkdirSync(path.join(dir,'board'));
  fs.writeFileSync(path.join(dir,'board/shots.md'),'| 1 | 0:00 | | Arrival | 55 mm f/3.5 | Station | |');
  if(!drawn){
    fs.writeFileSync(path.join(dir,'script.txt'),'[1] SHOT: 50 mm f/2 HEAR: A train arrives.');
    fs.writeFileSync(path.join(dir,'project.json'),JSON.stringify({title:'Station',picks:{look:'live-action'},
      handedIn:{light:'today'},watchdog:{light:{verdict:'approved',decided:Date.now()}},
      makerStop:{stage:'light',id:'light1',question:'Ready?'}}));
  }
  const server=serve(dir,false);
  let page;
  try {
    await new Promise(resolve=>server.once('listening',resolve));
    page=await openPage('http://127.0.0.1:'+server.address().port+'/',1440,900,{requireChrome:process.platform==='win32'});
    const {run}=page;
    for(let i=0;i<100 && !await run('typeof data!=="undefined" && !!data && !data.busy');i++)await delay(100);
    if(!drawn)assert(await run("data.progress.stages.some(s=>s.k==='light'&&s.stop)"));
    await run("$('waiting').click()");
    const openPicker=async()=>{
      const deadline=Date.now()+15000;
      let previous;
      do {
        const point=await run(`(()=>{
          const button=document.querySelector('.print:has(.response) .lensLine');
          if(!button)return null;
          const box=button.getBoundingClientRect();
          const x=Math.round(box.x+box.width/2),y=Math.round(box.y+box.height/2);
          return document.elementFromPoint(x,y)===button ? {x,y} : null;
        })()`);
        if(point && point.x===previous?.x && point.y===previous.y){
          for(const type of ['mousePressed','mouseReleased'])
            await page.send('Input.dispatchMouseEvent',{type,...point,button:'left',clickCount:1});
          let open=false;
          for(let i=0;i<20 && !(open=await run("!!document.querySelector('#modal .lensDial')"));i++)await delay(50);
          if(open)return;
          // a slow machine can still be scrolling: aim again only when the button moved away from the click, never when a fair click did nothing
          assert(await run(`(()=>{const b=document.querySelector('.print:has(.response) .lensLine')?.getBoundingClientRect();
            return !b || Math.round(b.x+b.width/2)!==${point.x} || Math.round(b.y+b.height/2)!==${point.y}})()`),'pointer opens the waiting picture picker');
          previous=undefined; continue;
        }
        previous=point;
        await delay(50);
      }while(Date.now()<deadline);
      assert.fail('waiting shortcut did not bring the picture lens button into reach within 15 seconds');
    };
    assert(await run(`[...document.querySelectorAll('.print .attribution')].some(e=>
      e.getClientRects().length && e.innerText.includes('Zeus · The code-drawn people looked bad.') &&
      getComputedStyle(e).color==='rgb(52, 69, 104)' && !e.closest('.hand'))`),'visible agent credit in navy');
    assert(!await run(`[...document.querySelectorAll('.hand')].some(e=>e.innerText.includes('code-drawn people'))`));
    await openPicker();
    assert.deepEqual(await run(`[...document.querySelectorAll('#modal .lensDial')].filter(e=>e.offsetWidth&&e.offsetHeight&&getComputedStyle(e).visibility==='visible').map(e=>e.ariaLabel)`),
      drawn?['Lens look','Focal length']:['Camera','Lens look','Focal length','Aperture']);
    const key=(label,key)=>run(`document.querySelector('[aria-label="${label}"]').dispatchEvent(new KeyboardEvent('keydown',{key:'${key}'}))`);
    if(drawn){
      assert.deepEqual(await run('data.tree.shots.map(s=>[s.n,s.plan.mm,s.plan.f,s.hear])'),[[1,55,3.5,'Train']]);
      await key('Lens look','ArrowUp');
    }else{
      assert.match(await run("document.querySelector('.lensDial[aria-label=\"Focal length\"]').ariaValueText"),/50 mm/);
      assert.match(await run("document.querySelector('[aria-label=\"Aperture\"]').ariaValueText"),/f\/2$/);
      const focal=()=>run("document.querySelector('[aria-label=\"Focal length\"]').ariaValueText");
      const {x,y}=await run(`(()=>{
        const d=document.querySelector('[aria-label="Focal length"]');
        const r=d.getBoundingClientRect();
        d.dispatchEvent(new WheelEvent('wheel',{deltaY:100}));
        return {x:r.x+r.width/2,y:r.y+r.height/2}
      })()`);
      assert.match(await focal(),/70 mm/,'wheel advances one setting');
      const mouse=(type,y)=>page.send('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons:type==='mouseReleased'?0:1});
      await mouse('mousePressed',y);
      await mouse('mouseMoved',y+40);
      await mouse('mouseReleased',y+40);
      assert.match(await focal(),/50 mm/,'drag down returns one setting');
      await page.send('Emulation.setTouchEmulationEnabled',{enabled:true});
      const touch=(type,y)=>page.send('Input.dispatchTouchEvent',{type,touchPoints:y==null?[]:[{x,y}]});
      await touch('touchStart',y);
      await touch('touchMove',y-40);
      await touch('touchEnd');
      assert.match(await focal(),/70 mm/,'swipe up advances one setting');
      await key('Focal length','ArrowDown');
      // Sample the houses to the left of the person. Stronger blur softens window edges.
      const sample=()=>run(`(()=>{
        const c=document.querySelector('.lensScene canvas'),ctx=c.getContext('2d');
        const pixels=ctx.getImageData(0,60,190,140).data;
        let edges=0;
        for(let i=4;i<pixels.length;i+=4)if(i%(190*4))edges+=(pixels[i]-pixels[i-4])**2;
        // The same rooftop crosses x=450 at both 50 and 70 mm.
        const roof=ctx.getImageData(450,60,1,140).data.findIndex((v,i)=>i%4===0 && v<95);
        const person=ctx.getImageData(200,260,240,1).data;
        const shoulders=person.filter((v,i)=>i%4===0 && v===21 && person[i+1]===59 && person[i+2]===70).length;
        return {edges,roof:Math.floor(roof/4),shoulders}
      })()`);
      await key('Aperture','End');
      const wide=await sample();
      await key('Focal length','ArrowUp');
      const close=await sample();
      assert(close.roof>=0 && close.roof<wide.roof,`longer lens raises the skyline (roof rows ${wide.roof}, ${close.roof})`);
      assert(wide.shoulders>0 && close.shoulders===wide.shoulders,'subject size stays fixed');
      await key('Aperture','Home');
      await key('Aperture','ArrowUp');
      assert((await sample()).edges<close.edges,'opening the aperture softens the houses');
      await key('Focal length','ArrowDown');
      assert.match(await run("document.querySelector('[aria-label=\"Focal length\"]').ariaValueText"),/50 mm/);
      await key('Focal length','ArrowUp');
    }
    await run("[...document.querySelectorAll('#modal button')].find(b=>b.textContent==='Send lens request').click()");
    for(let i=0;i<100 && await run('pending');i++)await delay(100);
    assert.equal(await run("$('modal').open"),false,'Save closes the lens picker');
    const request=read(inbox(dir)).messages.at(-1);
    assert.deepEqual([request.kind,request.who,request.shot],['lens','maker',1]);
    assert.deepEqual(request.lens,drawn?{mm:55,look:'natural'}:{mm:70,f:1.4});
    assert.doesNotMatch(request.text,/needs making again/i);
    const labels=await run("[...document.querySelectorAll('.lensLine')].map(b=>b.textContent).join(' ')");
    assert.match(labels,/Owner/);
    assert.doesNotMatch(labels,/needs making again/i);
    await openPicker();
    const values=await run("[...document.querySelectorAll('#modal .lensDial')].map(d=>d.ariaValueText)");
    assert.match(values.join(' '),drawn?/natural.*55 mm/:/70 mm.*f\/1\.4/);
    assert.deepEqual(page.errors,[]);
    if(!drawn){
      await run("openLens(data.tree.shots[0],{mm:42,f:3.5})");
      for(const label of ['Focal length','Aperture'])
        assert(await run(`Number(document.querySelector('.lensDial[aria-label="${label}"]').ariaValueNow)>=0`),
          'a saved setting stays selectable when the plan changes');
    }
  } finally {
    await page?.close();
    server.close();server.closeAllConnections?.();
  }
}

export async function test() {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'studio test ')));
  const root = path.join(tmp,'夜 film'), brain = path.join(tmp,'brain');
  const script = name => fileURLToPath(new URL('./'+name+'.mjs',import.meta.url));
  const old = process.env.ODYSSEUS_BRAIN;
  process.env.ODYSSEUS_BRAIN = brain;
  // the test's own project is no part of the chat that runs it: no start mark from that chat's log is written into it
  const chat = ['CLAUDE_CODE_SESSION_ID','CODEX_THREAD_ID'].map(k=>[k,process.env[k]]); for(const [k] of chat)delete process.env[k];
  const run = (name,...args) => spawnSync(process.execPath,[script(name),...args],{ encoding:'utf8' });
  const ok = s=>console.log('ok   '+s);
  try {
    if(process.platform==='win32'){
      const chrome=process.env.CHROME;
      try {
        for(const bad of [undefined,path.join(tmp,'missing.exe'),tmp]){
          if(bad===undefined)delete process.env.CHROME;
          else process.env.CHROME=bad;
          assert.throws(()=>findBrowser({requireChrome:true}),/CHROME/);
        }
      } finally {
        if(chrome===undefined)delete process.env.CHROME;
        else process.env.CHROME=chrome;
      }
      assert.equal(findBrowser({requireChrome:true}),chrome);
    }
    for(const count of [3,12,27]){
      const rows=[{center:1,items:[{w:300,h:90,drop:95},{w:780,h:240},{w:280,h:140,drop:95}]}];
      for(let i=0;i<count;i+=6){
        const items=Array.from({length:Math.min(6,count-i)},(_,j)=>({
          w:[235,550,1080,1570][(i+j)%4],h:[200,1200,435,800,290][(i+j)%5],shot:i+j+1
        }));
        rows.push({items,collect:true,rise:210});
      }
      rows.push({items:[{w:1750,h:1050}],collect:true});
      const {boxes,edges,radius,height}=layoutTree(rows);
      assert.equal(boxes.filter(b=>b.shot).length,count);
      assert.equal(boxes[1].x,0);
      assert.equal(boxes.at(-1).x,0);
      for(const [i,a] of boxes.entries()){
        assert(Math.abs(a.x)+a.w/2<=radius&&a.y>=0&&a.y+a.h<=height);
        for(const b of boxes.slice(i+1))assert(Math.abs(a.x-b.x)>=(a.w+b.w)/2||a.y+a.h<=b.y||b.y+b.h<=a.y,'overlapping tree nodes');
        for(const e of edges){
          // The cubic stays inside the rectangle spanned by its endpoints.
          assert(Math.max(e.x,e.u)<=a.x-a.w/2||Math.min(e.x,e.u)>=a.x+a.w/2||e.v<=a.y||e.y>=a.y+a.h,'curve through a node');
          for(const [x,y,v] of [[e.x,e.start,e.y],[e.u,e.v,e.end]])if(y!=null&&v!=null){
            assert(Math.abs(x-a.x)>=a.w/2||v<=a.y||y>=a.y+a.h,'stem through a node');
          }
        }
      }
    }
    ok('tree layout at 3, 12 and 27 shots, mixed heights, clear curves and stems');
    const pathRows=[false,false,true,false].map(yes=>({items:[{w:120,h:60,yes}]}));
    assert.deepEqual(layoutTree(pathRows).edges.map(e=>!!e.heavy),[true,true,true,true,false,false]);
    const rejection={state:'Rejected',reason:'The code-drawn people looked bad.',who:'agent',author:'Zeus'};
    const scriptText='[1] SHOT: 24mm SEE: Station\n[0:04] [Arrival] SEE: Train HEAR: Here\nSHOT: 85 mm';
    const projectTree=(board='',look='')=>filmTree([{k:'camera'}],{picks:{look}},[],
      name=>({'script.txt':scriptText,'board/shots.md':board})[name]||'',()=>{});
    assert.deepEqual(projectTree().shots.map(s=>[s.see,s.plan.mm]),[['Station',24],['Train',85]]);
    const reversed='| 02 | | | | | Train | |\n| 01 | | | | | Station | |';
    assert.deepEqual(projectTree(reversed).shots.map(s=>[s.n,s.plan.mm]),[[2,85],[1,24]]);
    const stale=projectTree('| 02 | | | | 35 mm f/8 | Train | |\n| 03 | | | | 35 mm | Platform | |');
    assert.deepEqual(stale.shots.find(s=>s.n===2).plan,{mm:85});
    assert.equal(stale.shots.find(s=>s.n===3).plan.mm,35);
    const pinned=filmTree([{k:'camera'}],{},[],name=>({
      'script.txt':'[1] SHOT: 50 mm, hold SEE: Station',
      'order.json':{shots:[{n:1,pins:[{Camera:'85 mm f/2.8'}],move:'push in'},{n:2,pins:[{Camera:'35 mm'}]}]}
    })[name]||'',()=>{});
    assert.deepEqual(pinned.shots[0].plan,{mm:50});
    assert.equal(pinned.shots[0].camera,'50 mm, hold');
    assert.equal(pinned.shots[1].plan.mm,35);
    for(const look of ['warli','stick-figure'])assert(projectTree('',look).drawn,look);
    assert(!projectTree('','Live action with paper cut-out props').drawn);
    assert.deepEqual(boardShots('One. Two.').map(s=>s.hear),['One.','Two.']);
    assert.equal(boardShots('[1] SHOT: 85 mm f/2 HEAR: A train arrives.')[0].shot,'85 mm f/2');
    for(const drawn of [true,false])await renderedLens(path.join(tmp,drawn?'drawn':'live'),drawn,rejection);
    ok('storyboard numbers, live waiting picture, rendered optics, controls and agent credit');
    assert.deepEqual(credit(rejection),{name:'Zeus',style:'attribution'});
    assert.equal(credit({...rejection,author:'Owner'}).style,'attribution');
    assert.equal(credit({state:'Rejected'}).name,'not recorded');
    assert.equal(credit({who:'maker'}).style,'hand');
    assert.equal(credit({by:'maker'}).name,'Owner');
    assert.equal(credit({by:'Reviewer'}).name,'Reviewer');
    const sentBack=filmTree([{k:'script'}],{watchdog:{script:{verdict:'sent back',notes:'Revise'}}},[],()=>'',()=>{});
    assert.equal(credit(sentBack.nodes.script.redoBy).style,'attribution');
    ok('agent rejection stays navy, maker and unknown credits, continuous accepted path');
    fs.mkdirSync(root);
    const notes=JSON.stringify({idea:'Test',script:'Words',shots:[{n:1,see:'Move'}],waiting:'v3.png',approved:true});
    const imported=filmTree([],{},[{name:'v3.png',kind:'image'}],name=>name==='film-notes.json'?notes:'',()=>{});
    assert.equal(imported.waiting,'v3.png');
    assert.equal(imported.nodes.script.words,'');
    assert.equal(imported.shots[0].tries,undefined);
    assert.equal(imported.final,undefined);
    const preview=filmTree([],{},[{name:'v3.png',kind:'image'}],name=>name==='film-notes.json'?JSON.stringify({...JSON.parse(notes),openingShot:1}):'',()=>{});
    assert.equal(preview.shots[0].preview,'v3.png');
    assert.equal(preview.nodes.script.agent,'writer');
    assert.equal(preview.shots[0].tries,undefined);
    const waiting='shot-01-opening-preview.png';
    const openingTree=(shots,openingShot)=>filmTree([],{},[{name:waiting,kind:'image'}],name=>
      name==='film-notes.json'?JSON.stringify({...JSON.parse(notes),openingShot,waiting}):
      name==='order.json'?{shots}:'',()=>{});
    for(const opening of [1,undefined]){
      assert.equal(openingTree([],opening).shots[0].tries,undefined);
      assert.deepEqual(openingTree([{n:1,file:waiting}],opening).shots[0].tries,[waiting]);
    }
    const ordered=filmTree([],{},[{name:'shot1.png',kind:'image'}],n=>n==='order.json'?{shots:[{n:2,file:'shot1.png'},{n:1}]}:'',()=>{});
    assert.deepEqual(ordered.shots.map(s=>s.n),[2,1]);
    assert.deepEqual(ordered.shots[0].tries,['shot1.png']);
    assert.equal(imported.nodes.script.approved,undefined);
    ok('imported shot plan leaves frames empty and creates no approval');
    fs.mkdirSync(path.join(root,'drafts'));
    fs.writeFileSync(path.join(root,'drafts','script-v2.md'),'Second draft');
    const drafts=scan(root).drafts;
    const withDraft=filmTree([{k:'script'}],{},[],name=>name===drafts[0].name?'Second draft':'',()=>{},drafts);
    assert.equal(withDraft.nodes.script.versions[0].text,'Second draft');
    ok('numbered draft linked to its department');
    assert.deepEqual(scan(root).files,[]);
    fs.writeFileSync(path.join(tmp,'outside.png'),'secret');
    assert.throws(()=>inside(root,'../outside.png'));
    assert.equal(safeName('/f/..%2foutside.png',['outside.png']),null);
    const outside=path.join(tmp,'other');fs.mkdirSync(outside);fs.writeFileSync(path.join(outside,'secret.png'),'secret');
    fs.symlinkSync(outside,path.join(root,'linked'),'junction');
    assert.throws(()=>inside(root,'linked/secret.png'));
    assert.equal(scan(root).files.length,0);
    fs.unlinkSync(path.join(root,'linked'));
    const headers={host:'127.0.0.1:4444',origin:'http://127.0.0.1:4444','x-studio':'good'};
    const allowed=h=>localRequest({method:'POST',headers:{...headers,...h}},4444,'good');
    assert(allowed({})&&!allowed({host:'evil'})&&!allowed({origin:'http://other'})&&!allowed({'x-studio':'bad'})&&!allowed({origin:undefined}));
    ok('empty project, path escape, linked folder, Host, Origin and token');
    const card='shot01 夜.png';
    for(let i=0;i<300;i++)fs.writeFileSync(path.join(root,i?'frame '+i+'.png':card),'still');
    const {files}=scan(root);
    assert.equal(files.length,300);
    assert.deepEqual(timeline(root,files,{}).lanes,{});
    fs.writeFileSync(path.join(root,'voice.wav'),'audio');
    assert.deepEqual(Object.keys(timeline(root,scan(root).files,{}).lanes),['Voice']);
    ok('300 pictures, spaces, Unicode and only existing sound lanes');
    const orderFile=path.join(root,'order.json');
    fs.writeFileSync(orderFile,JSON.stringify({audio:[{file:'tap.wav',lane:'SFX',start:6.25},{file:'tap.wav',lane:'SFX',start:10},{file:'absent.wav',lane:'Music'}]}));
    const media=[{name:'tap.wav',kind:'audio'},{name:'test.vtt',kind:'captions'},{name:'refs/music.wav',kind:'audio'},{name:card,kind:'image'}];
    const mix=timeline(root,media,{}, {shots:[{n:1,time:'0.000–2.333',see:'Open',preview:card}]});
    assert.deepEqual(mix.lanes.SFX.map(f=>f.start),[6.25,10]);
    assert.equal(mix.lanes.Music,undefined);
    assert.equal(mix.lanes.Captions[0].start,0);
    assert.equal(mix.shots[0].seconds,2.333);
    assert.equal(mix.shots[0].file.name,card);
    fs.unlinkSync(orderFile);
    ok('timed audio placements, repeated cues, missing files and imported shot times');
    const pj=path.join(root,'project.json'),stop={stage:'purpose',id:'round1',question:'Ready?'};
    fs.writeFileSync(pj,JSON.stringify({title:'Film',handedIn:{purpose:'today'},makerStop:stop,watchdog:{purpose:{verdict:'approved',decided:Date.now()}}}));
    await Promise.all(['yes','second'].map(s=>promisify(execFile)(process.execPath,[script('studio'),'say',root,'--kind','read',s])));
    const load=()=>read(inbox(root));
    assert.deepEqual(load().messages.map(m=>m.text).sort(),['second','yes']);
    assert.equal(take(root),undefined);
    assert.equal(run('studio','wait',root,'--timeout','0.01').status,2);
    ok('two simultaneous writers, agent messages never delivered as answers, timeout');
    const act=a=>revise(root,a,files);
    act({kind:'message',review:card,cards:[card],text:'Change this picture.'});
    assert.equal(load().messages.at(-1).review,card);
    assert.equal(read(pj).approved,undefined);
    act({kind:'undo'});
    act({kind:'pin',time:2,text:'Test'});
    assert.equal(load().notes[0].who,'maker');
    act({kind:'undo'});
    const saved=load();
    saved.notes.push({id:'agent-pin',time:1,who:'agent',author:'Zeus',text:'Move me'});
    fs.writeFileSync(inbox(root),JSON.stringify(saved));
    act({kind:'pin',id:'agent-pin',time:3,text:'Move me'});
    assert.deepEqual(credit(load().notes.at(-1)),{name:'Zeus',style:'attribution'});
    act({kind:'undo'});
    ok('moving an agent note preserves its author and colour');
    const id=load().messages[0].id;
    act({kind:'labels',card,text:'Opening A, with text'});
    act({kind:'positions',id,x:-30,y:240});
    act({kind:'rough',order:[files[2].name,card]});
    assert.equal(load().labels[card],'Opening A, with text');
    assert.deepEqual(load().positions[id],{x:-30,y:240});
    assert.deepEqual(load().rough,[files[2].name,card]);
    assert.equal(take(root),undefined);
    assert(!fs.existsSync(path.join(root,'order.json')));
    assert.throws(()=>act({kind:'positions',id:'bad',x:0,y:0}));
    assert.throws(()=>act({kind:'labels',card:'../outside.png',text:'No'}));
    assert.throws(()=>act({kind:'rough',order:['../outside.png']}));
    for(let i=0;i<3;i++)act({kind:'undo'});
    assert.deepEqual(load().rough,[]);
    assert.deepEqual(load().positions,{});
    assert.deepEqual(load().labels,{});
    ok('labels, message positions and rough cut persist, undo and stay out of the edit and queue');
    act({kind:'state',card,state:'Picked'});
    act({kind:'state',card,state:'Rejected',text:'Lost the train.'});
    assert.equal(load().cards[card].who,'maker');
    assert.equal(load().cards[card].reason,'Lost the train.');
    assert.equal(load().cards[card].state,'Rejected');
    assert.equal(fs.readFileSync(path.join(root,card),'utf8'),'still');
    act({kind:'undo'});assert.equal(load().cards[card].state,'Picked');
    assert.equal(take(root).kind,'state');assert.equal(take(root),undefined);
    assert.throws(()=>answer(root,{...stop,text:'',choice:'approve'}));
    assert.throws(()=>answer(root,{...stop,text:'yes'}));
    assert.throws(()=>answer(root,{...stop,id:'old',choice:'approve',text:'yes'}));
    assert(!read(pj).approved);
    ok('rejection keeps the file, undo persists, wait delivers once, no automatic approval');
    const project = read(pj), road = [{k:'script',state:'todo'},{k:'board',state:'started'}];
    const wall = () => filmTree(road,project,scan(root).files,name=>{
      try{return fs.readFileSync(inside(root,name),'utf8')}catch{return ''}
    },name=>inside(root,name));
    const missing=wall();
    assert.equal(missing.final,undefined);
    assert.equal(missing.nodes.script.checks.Hook,'not run');
    assert.equal(missing.nodes.director.state,undefined);
    assert.equal(missing.nodes.camera,undefined);
    const auto=filmTree([{k:'edit'}],{auto:{edit:true},makerWords:{edit:'old'}},[],name=>
      name==='edit/edit.json'?JSON.stringify({editPattern:'Match cut',reason:'Follow the light'}):'',()=>{});
    assert.equal(auto.nodes.edit.words,'');
    assert.equal(auto.nodes.edit.auto,true);
    assert.deepEqual(auto.nodes.edit.picks,[{pick:'Match cut',reason:'Follow the light',proof:'edit/edit.json'}]);
    assert.equal(missing.nodes.script.words,'');
    assert.deepEqual(missing.shots[0].tries,[card]);
    assert.deepEqual(missing.nodes.script.picks,[]);
    assert.deepEqual(road,[{k:'script',state:'todo'},{k:'board',state:'started'}]);
    const draft=path.join(root,'script.txt');
    fs.writeFileSync(draft,'[0:00] SEE: Snow SHOT: 35 mm, hold\nHEAR: Hello everyone. [OPEN: train]\n# Shape: Return - revisit the first frame');
    const failed=wall();
    assert.equal(failed.nodes.script.checks.Hook,'failed');
    assert.match(failed.nodes.script.checks.Loops,/^failed/);
    assert.equal(failed.nodes.script.checks.Structure,'failed');
    assert.equal(failed.nodes.script.checks['Cold read'],'not run');
    assert.deepEqual(failed.nodes.script.picks,[{pick:'Return',reason:'revisit the first frame',proof:'script.txt'}]);
    assert.equal(failed.shots[0].camera,'35 mm, hold');
    fs.writeFileSync(draft,'HEAR: Gone. [CLOSE: train] [OPEN: train]');
    assert.match(wall().nodes.script.checks.Loops,/^failed/);
    for(const markers of ['[OPEN: train] [OPEN: train] [CLOSE: train]','[OPEN: train] [CLOSE: train] [CLOSE: train]']){
      fs.writeFileSync(draft,'HEAR: Gone. '+markers);
      assert.match(wall().nodes.script.checks.Loops,/^failed/);
    }
    fs.writeFileSync(draft,'HEAR: Again. [OPEN: train] [CLOSE: train] [OPEN: train] [CLOSE: train]');
    assert.match(wall().nodes.script.checks.Loops,/^passed/);
    fs.writeFileSync(draft,'HEAR: Why now? [OPEN: why]\nHEAR: Because we can. [CLOSE: why]');
    assert.match(wall().nodes.script.checks.Loops,/^passed/);
    const reader=path.join(root,'coldread');
    fs.mkdirSync(reader);
    fs.writeFileSync(path.join(reader,'answers.md'),'LOST: 0:02');
    assert.equal(wall().nodes.script.checks['Cold read'],'failed');
    fs.writeFileSync(path.join(reader,'answers.md'),'LOST: none\nBORED: none\nPROMISE: A choice\nPAID: Yes\nRETELL: The train left.\nLEARNED: The bakery stays open.\nDOUBT: none\nASK: Why now?');
    assert.equal(wall().nodes.script.checks['Cold read'],'passed');
    fs.unlinkSync(draft);
    assert.equal(wall().nodes.script.checks.Loops,'not run');
    assert.throws(()=>act({kind:'gate',stage:'purpose',choice:'approve',text:'yes'}));
    assert(!read(pj).approved);
    ok('tree keeps the road, missing work stays absent, checks follow the real script, board cannot gate');
    act({kind:'mark',tool:'Pen',points:[[1,2],[3,4]]});
    assert.equal(load().marks.length,1);
    act({kind:'undo'}); assert.deepEqual(load().marks,[]);
    assert.throws(()=>act({kind:'mark',tool:'Arrow',points:[[0,'bad']]}));
    ok('board ink persists, validates coordinates and undoes');
    const timing={source:card,duration:1,fps:24,phases:[{name:'Move',seconds:2,span:1,ease:'smooth'}]};
    act({kind:'timing',timing});syncTiming(root);
    assert.deepEqual(read(path.join(root,'studio','timing.json')),timing);
    assert.deepEqual(take(root).timing,timing);
    act({kind:'undo'});syncTiming(root);
    assert(!fs.existsSync(path.join(root,'studio','timing.json')));
    ok('timing file and card round trip, undo leaves source alone');
    const questions=()=>JSON.parse(run('project','questions','--json').stdout).questions.filter(q=>q.q.startsWith('Want to switch on Odysseus Studio?')).length;
    assert.equal(questions(),1);preference('no');assert.equal(questions(),0);preference('yes');assert.equal(questions(),0);preference('no');
    ok('intake offers once and remembers either answer in a throwaway brain');
    const flow=run('agents','show',root,'--json');
    assert.equal(flow.status,0,flow.stderr);
    assert.equal(JSON.parse(flow.stdout).stages[0].agent,'producer');
    assert.equal(JSON.parse(flow.stdout).stages.find(s=>s.k==='light').makerReview,true);
    const text='--force "keep my words" & <stop>';
    answer(root,{...stop,choice:'redo',text});
    assert.equal(read(pj).redo.purpose,text);
    assert(!read(pj).approved?.purpose);
    const p=read(pj);p.makerStop=stop;p.handedIn={purpose:'today'};p.watchdog.purpose.decided=Date.now();fs.writeFileSync(pj,JSON.stringify(p));
    // A yes on the page is not proof (makersaid.mjs, F8). The harness types the same words in a chat and sees it approve.
    assert.throws(()=>answer(root,{...stop,choice:'approve',text:'Studio self-test, never typed in a chat.'}),/type the same words in the chat/);
    assert(!read(pj).approved?.purpose);assert.equal(read(pj).makerStop.id,stop.id);
    const agreed=read(pj);delete agreed.makerStop;agreed.approved={purpose:'today'};fs.writeFileSync(pj,JSON.stringify(agreed));
    assert.throws(()=>answer(root,{...stop,choice:'approve',text:'Yes'}),/Check the current stop/);
    ok('live road and real gate redo, a page yes without the chat words refused, replay refusal');
    const { optics, lensPlan, lensFields, latestLenses }=await import('./studio-lens.js');
    assert(optics(85,4).background>optics(24,4).background);
    assert(optics(50,1.4).blur>optics(50,8).blur);
    assert.deepEqual(lensFields(true),['look','mm']);
    assert.equal(lensFields(false).length,4);
    const shots=[{n:1,camera:'CU, 42 mm f/2.8',tries:[card]},{n:2,camera:'Wide, 24 mm'}];
    const fixture=read(pj);
    for(const stage of JSON.parse(flow.stdout).stages){
      if(stage.k==='camera')break;
      fixture.approved[stage.k]='today';
    }
    fs.writeFileSync(pj,JSON.stringify(fixture));
    const tree={shots,drawn:false},before=fs.readFileSync(pj,'utf8');
    assert.deepEqual(lensPlan(shots[0]).plan,{mm:42,f:2.8});
    assert.deepEqual(lensPlan({camera:'hold'}).plan,{});
    assert.deepEqual(lensPlan({camera:'35 or 50 mm, f/2 or 4'}).plan,{});
    assert.deepEqual(lensPlan({camera:'35/50 mm, f/2.8/4'}).plan,{});
    assert.deepEqual(lensPlan({camera:'Super 35 mm, 42 mm at f/2'}).plan,{body:'Super 35',mm:42,f:2});
    assert.deepEqual(lensPlan({camera:'35 mm film, 85 mm lens at f/2'}).plan,{mm:85,f:2});
    assert.deepEqual(lensPlan({camera:'16mm film stock'}).plan,{});
    assert.deepEqual(lensPlan({camera:'35mm lens on 16mm film'}).plan,{mm:35});
    assert.deepEqual(lensPlan({camera:'Super 35 mm'}).plan,{body:'Super 35'});
    assert.deepEqual(lensPlan({camera:'Super-35 mm, 50 mm at f/4'}).plan,{body:'Super 35',mm:50,f:4});
    assert.deepEqual(lensPlan({camera:'24 mm-70 mm zoom at f/4'}).plan,{f:4});
    assert.deepEqual(lensPlan({camera:'24–70 mm zoom set to 50 mm at ƒ/2.8'}).plan,{mm:50,f:2.8});
    assert.deepEqual(lensPlan({camera:'24–70 mm zoom set to 35 or 50 mm'}).plan,{});
    assert.deepEqual(lensPlan({camera:'Super35mm, 28 mm at f/4'}).plan,{body:'Super 35',mm:28,f:4});
    assert.deepEqual(lensPlan({camera:'35 / 85 mm at f/2.8'}).plan,{f:2.8});
    assert.deepEqual(lensPlan({camera:'35 mm or 85 at f/2.8'}).plan,{f:2.8});
    assert.deepEqual(lensPlan({camera:'24 mm–70 zoom, f/4'}).plan,{f:4});
    assert.deepEqual(lensPlan({camera:'50 mm, 2 people at the station'}).plan,{mm:50});
    assert.deepEqual(lensPlan({camera:'50 mm at f/2 / 4'}).plan,{mm:50});
    assert.deepEqual(lensPlan({camera:'-85 mm'}).plan,{});
    assert.deepEqual(lensPlan({camera:'50-mm lens at f/4'}).plan,{mm:50,f:4});
    assert.deepEqual(lensPlan({camera:'50 mm at ƒ/2.8'}).plan,{mm:50,f:2.8});
    assert.deepEqual(lensPlan({camera:'50 mm at ƒ/2.8–4'}).plan,{mm:50});
    assert.deepEqual(lensPlan({camera:'24–70-mm zoom at f/4'}).plan,{f:4});
    assert.deepEqual(lensPlan({camera:'24‑70 mm zoom at ƒ/2.8‑4'}).plan,{});
    assert.deepEqual(lensPlan({camera:'Full‑frame, 50‑mm at f/2'}).plan,{body:'Full frame',mm:50,f:2});
    assert.deepEqual(lensPlan({camera:'Super 35-mm camera, 85-mm lens'}).plan,{body:'Super 35',mm:85});
    assert.equal(lensPlan({camera:'CU',see:'A face in a crowded room'}).pick.mm,50);
    assert.equal(lensPlan(shots[1]).pick.mm,24);
    assert.equal(lensPlan({camera:'24 to 70 mm'}).plan.mm,undefined);
    assert.deepEqual(lensPlan({camera:'24—70 mm, Full frame or Super 35, soft look or crisp look'}).plan,{});
    assert.deepEqual(lensPlan({camera:'Full-frame, 35 mm, soft lens, soft look'}).plan,{body:'Full frame',mm:35,look:'soft'});
    assert.equal(lensPlan({camera:'f/2.8 to 5.6'}).plan.f,undefined);
    assert.equal(lensPlan({camera:'sig: rack-focus'}).pick.mm,135);
    assert.equal(filmTree([],{picks:{look:'hand-drawn-2d'}},[],()=>'',()=>{}).drawn,true);
    const lens={mm:85,f:2,look:'soft',body:'Full frame'};
    const save=(value,shot=1)=>revise(root,{kind:'lens',shot,lens:value},files,tree);
    for(const bad of [{mm:0},{mm:'85'},{f:-1},{look:'bad'},{body:'unknown'},{approved:true}])
      assert.throws(()=>save({...lens,...bad}));
    assert.throws(()=>save(lens,99));
    tree.drawn=true;
    assert.throws(()=>save(lens));
    tree.drawn=false;
    save({mm:42,f:2.8});
    shots[0].camera='50 mm';
    assert.throws(()=>save({mm:43}));
    save({mm:42,f:2.8,look:'soft'});
    act({kind:'undo'});
    act({kind:'undo'});
    save(lens);
    const request=latestLenses(load().messages).get(1);
    assert.deepEqual(request.lens,lens);
    assert.equal(request.who,'maker');
    assert.match(request.text,/needs making again/);
    assert.equal(latestLenses(load().messages).has(2),false);
    assert.equal(shots[1].camera,'Wide, 24 mm');
    // A separate film has reached make. Saving a lens must leave the original gates alone.
    const makeDir=path.join(tmp,'make');
    fs.mkdirSync(makeDir);
    for(const stage of JSON.parse(flow.stdout).stages){
      if(stage.k==='make')break;
      fixture.approved[stage.k]='today';
    }
    fs.writeFileSync(path.join(makeDir,'project.json'),JSON.stringify(fixture));
    fs.copyFileSync(inbox(root),inbox(makeDir));
    const still=path.join(tmp,'live','shot-01-opening-preview.png'),ref=path.join(tmp,'drawn','shot-01-opening-preview.png');
    const result=run('lookgate','test',makeDir,still,'--beside',ref);
    assert.equal(result.status,0,result.stderr);
    const seen=f=>createHash('sha1').update(fs.readFileSync(path.join(makeDir,'look',f))).digest('hex'); // the maker's yes to the look test, as lookgate.mjs records it
    fs.writeFileSync(path.join(makeDir,'look','look-test.json'),JSON.stringify({still:'test-still.png',sha:seen('test-still.png'),sheet:seen('look-test.jpg'),approved:new Date().toISOString(),makerSaid:{said:'yes'}}));
    for(const [stage,dir] of [['camera',root],['make',makeDir]]){
      const brief=run('agents','brief',stage,dir);
      assert.equal(brief.status,0,brief.stderr);
      assert.match(brief.stdout,/Shot 1.*85 mm.*f\/2.*soft/);
      assert.match(brief.stdout,/Blender camera data: lens = 85, dof.aperture_fstop = 2/);
    }
    // Owner, 21 Dec: a lens has its reason and a maker's choice never disappears silently.
    assert.match(run('agents','brief','camera',root).stdout,/SHOT line with its reason.*never change it silently/);
    const lensDir=path.join(tmp,'lens check'),lensScript=path.join(lensDir,'script.txt');
    fs.mkdirSync(path.join(lensDir,'studio'),{recursive:true});
    fs.copyFileSync(inbox(root),inbox(lensDir));
    const dropped='[1] SHOT: CU, 50 mm f/2.8, still SEE: Face\n[2] SHOT: Wide, 24 mm, still SEE: Room';
    const lensCheck=text=>{fs.writeFileSync(lensScript,text);return run('camera','--check',lensScript)};
    const planted=lensCheck(dropped);
    assert.equal(planted.status,2,planted.stdout+planted.stderr);
    assert.match(planted.stdout,/Shot 01: the maker chose "Use 85 mm at f\/2 on Full frame with a soft look\." in Studio/);
    const kept=lensCheck(dropped.replace('50 mm f/2.8','85 mm at f/2 on Full frame with a soft look'));
    assert.equal(kept.status,0,kept.stdout+kept.stderr);
    assert.doesNotMatch(kept.stdout,/maker chose/);
    save({mm:50});
    const focalOnly=run('agents','brief','camera',root);
    assert.equal(focalOnly.status,0,focalOnly.stderr);
    assert.match(focalOnly.stdout,/Blender camera data: lens = 50\./);
    assert.doesNotMatch(focalOnly.stdout,/dof\.aperture_fstop/);
    act({kind:'undo'});
    assert.deepEqual(latestLenses(load().messages).get(1).lens,lens);
    assert.equal(fs.readFileSync(pj,'utf8'),before);
    act({kind:'undo'});
    assert.equal(latestLenses(load().messages).size,0);
    // The way back: an undone choice asks nothing of the SHOT line.
    fs.copyFileSync(inbox(root),inbox(lensDir));
    const withdrawn=lensCheck(dropped);
    assert.equal(withdrawn.status,0,withdrawn.stdout+withdrawn.stderr);
    ok('lens plan, optics, drawn controls, validation, owner brief and undo without approval or spend');
    console.log('studio self-test: ok');
  } finally {
    if(old===undefined)delete process.env.ODYSSEUS_BRAIN;else process.env.ODYSSEUS_BRAIN=old;
    for(const [k,v] of chat)if(v!==undefined)process.env[k]=v;
    fs.rmSync(tmp,{recursive:true,force:true,maxRetries:4});
  }
}
