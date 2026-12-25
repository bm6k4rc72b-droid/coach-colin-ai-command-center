// How to edit each kind of video: the recipe, a timed cut list and a mockup of the timeline, drawn in code.
//   node scripts/edit.mjs --list
//   node scripts/edit.mjs cartoon-story --seconds 180
//   node scripts/edit.mjs podcast-clip --mock edit.html            (open it, or render it: node scripts/render.mjs edit.html edit.mp4)
//   node scripts/edit.mjs explainer-short --png edit.jpg           (one still of the mockup)
//   node scripts/edit.mjs --for shorts --goal explain               (which kinds of edit fit)
import './oops.js'; // plain-English errors
import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
export const EDITS = JSON.parse(fs.readFileSync(path.join(here, 'edits.json'), 'utf8')).types;

const words = s => String(s).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean);
export function findEdit(q) {
  if (!q) return null; const k = String(q).toLowerCase(); const hit = EDITS.find(t => t.id === k); if (hit) return hit;
  const w = words(q); let best = null, bs = 0;
  for (const t of EDITS) { const hay = words(t.id + ' ' + t.name + ' ' + t.group).join(' '); const s = w.filter(x => hay.includes(x)).length; if (s > bs) { bs = s; best = t } }
  return best;
}
// which kinds of edit fit a platform and a goal
export function suggest({ forWhere = '', goal = '', idea = '' } = {}) {
  const vert = /short|tiktok|reel|instagram|facebook|9:16/i.test(forWhere), G = { explain: ['Explain'], story: ['Story'], teach: ['Teach'], sell: ['Sell'], entertain: ['Play', 'Story'], review: ['Teach'], news: ['Explain'], vlog: ['Life'], music: ['Music'], talk: ['Talk'] }[goal] || [];
  return EDITS.map(t => { let s = 50; if (G.includes(t.group)) s += 25; const v = t.shape.startsWith('9:16') || /9:16/.test(t.shape); if (vert === v) s += 15; else if (vert && !v) s -= 20;
    const KW = [[/podcast|interview|conversation/, ['podcast-long', 'podcast-clip']], [/cartoon|animated|animation/, ['cartoon-story', 'cartoon-short']], [/tutorial|how to|step by step/, ['tutorial']], [/recipe|cook|bake|food/, ['recipe']], [/vlog|day in|my day/, ['vlog']], [/travel|trip|city/, ['travel']], [/review|unbox|tested/, ['review']], [/gaming|game|minecraft|fortnite/, ['gaming']], [/music video|song|album/, ['music-video']], [/trailer|teaser/, ['trailer']], [/wedding|event/, ['wedding']], [/true crime|murder|missing|case|killer/, ['true-crime']], [/documentary|essay/, ['documentary']], [/top d+|ranking|ranked|countdown/, ['list']], [/ads?|product|brand/, ['ad']], [/kids|children|preschool/, ['kids-cartoon']], [/sketch|skit/, ['sketch']], [/edit of|fan edit|edits?$/, ['fan-edit']], [/highlights?|hype|match/, ['sports']], [/react|reaction/, ['reaction']]];
    for (const [re, ids] of KW) if (re.test(idea.toLowerCase()) && ids.includes(t.id)) s += 30;
    const iw = words(idea); s += 4 * iw.filter(x => x.length > 3 && words(t.name + ' ' + t.feel).includes(x)).length; return { t, s } }).sort((a, b) => b.s - a.s);
}

// a seeded random number, so the same type gives the same plan
const rnd = seed => { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909), (h >>> 0) / 4294967296)) };
const fmt = s => { s = Math.max(0, Math.round(s * 10) / 10); const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1) };

// sections and every lane's events for a length in seconds
export function timeline(t, seconds = t.seconds) {
  const R = rnd(t.id + seconds), secs = []; let at = 0;
  for (const [name, share, avg, note] of t.sections) { const len = share * seconds; secs.push({ name, start: at, end: at + len, avg: Math.min(avg, len), note }); at += len }
  const shots = []; const lab = t.lanes[0][2]; let li = 0;
  for (const s of secs) { let x = s.start; while (x < s.end - 0.05) { let d = s.avg * (0.6 + R() * 0.8); if (s.end - x < d * 1.4) d = s.end - x; let nl = li; if (x === s.start && s === secs[0]) nl = 0; else while (lab.length > 1 && nl === li) nl = Math.floor(R() * lab.length); li = nl; shots.push({ start: x, end: x + d, label: lab[li], sec: secs.indexOf(s) }); x += d } }
  const lanes = [{ name: t.lanes[0][0], kind: 'shots', ev: shots }];
  for (const [name, kind, opt] of t.lanes.slice(1)) {
    const ev = [];
    if (kind === 'broll') for (const s of shots) { if (R() < opt) ev.push({ start: s.start + (s.end - s.start) * 0.1, end: s.end, label: 'B-roll' }) }
    if (kind === 'callouts') for (const s of shots) { if (R() < opt) ev.push({ start: s.start + 0.3, end: Math.min(s.end, s.start + 2.5), label: /Numbers|Overlay|Inset/.test(name) ? name : 'Text' }) }
    if (kind === 'zoom') for (const s of shots) { if (R() < opt) ev.push({ start: s.start + (s.end - s.start) * 0.4, end: s.end, label: 'Zoom 120%', zoom: 1 }) }
    if (kind === 'captions') { const step = opt === 'words' ? 1.1 : 2.4; for (let x = 0; x < seconds - 0.3; x += step) ev.push({ start: x, end: Math.min(seconds, x + step - 0.08), label: opt === 'words' ? 'Caption' : 'Line' }) }
    if (kind === 'titles') { const L = { chapters: 'Chapter', names: 'Name', times: 'Time', places: 'Place', steps: 'Step', numbers: 'No.', cards: 'Card' }[opt] || 'Title'; secs.forEach((s, i) => ev.push({ start: s.start + 0.2, end: s.start + Math.min(4, (s.end - s.start) * 0.5), label: L + ' ' + (i + 1) }));
      if (/steps|numbers/.test(opt)) { const n = 8, m = secs[secs.length > 3 ? 2 : 1] || secs[0]; for (let k = 1; k < n; k++) { const x = m.start + (m.end - m.start) * k / n; ev.push({ start: x, end: x + Math.min(3, (m.end - m.start) / n * 0.6), label: L }) } } }
    if (kind === 'talk') { let x = 0, who = 0; while (x < seconds) { const d = 2 + R() * 7; ev.push({ start: x, end: Math.min(seconds, x + d), label: opt > 1 ? 'Voice ' + 'AB'[who] : 'Voice', who }); x += d + (opt > 1 ? 0.15 : 1 + R() * 3); if (opt > 1) who = 1 - who } }
    if (kind === 'vo') { let x = 0.2; while (x < seconds) { const d = 2.5 + R() * 4; ev.push({ start: x, end: Math.min(seconds, x + d), label: opt === 'talk' ? 'Voice' : 'Narration' }); x += d + 0.35 } }
    if (kind === 'sfx') for (const s of shots) { if (R() < opt) ev.push({ start: s.start, end: s.start + 0.3, label: 'SFX', tick: 1 }) }
    if (kind === 'amb') secs.forEach(s => ev.push({ start: s.start, end: s.end, label: 'Room / place' }));
    if (kind === 'beats') { const b = 0.5 * opt; for (let x = 0; x < seconds; x += b) ev.push({ start: x, end: x + 0.06, label: '', tick: 1 }) }
    if (kind === 'music') {
      const S = secs, last = S.length - 1;
      if (opt === 'ends') { ev.push({ start: S[0].start, end: S[0].end, label: 'Theme' }); ev.push({ start: S[last].start, end: S[last].end, label: 'Theme' }) }
      else if (opt === 'bed' || opt === 'track' || opt === 'song') ev.push({ start: 0, end: seconds, label: opt === 'bed' ? 'Bed, ducked 18 dB' : opt === 'song' ? 'Song' : 'Track' });
      else if (opt === 'sting') { ev.push({ start: 0, end: S[last - 1 < 0 ? 0 : last - 1].start, label: 'Cue' }); ev.push({ start: S[last].start, end: S[last].start + 1.2, label: 'Sting' }) }
      else if (opt === 'build') ev.push({ start: 0, end: S[last].start, label: 'Build', ramp: 1 });
      else S.forEach((s, i) => { const quiet = /worst|reveal|silence|title/i.test(s.name); if (!quiet) ev.push({ start: s.start + (i ? 0.5 : 0), end: s.end - 0.3, label: opt === 'acts' || opt === 'chapters' ? 'Cue ' + (i + 1) : 'Score' }); else ev.push({ start: s.start, end: s.end, label: 'Silence', silent: 1 }) });
    }
    lanes.push({ name, kind, ev });
  }
  return { seconds, secs, shots, lanes };
}

export function plan(t, seconds = t.seconds) {
  const T = timeline(t, seconds), out = [];
  out.push('# Edit: ' + t.name, '', t.feel, '', `Shape ${t.shape}. Usual length ${t.length}. This plan: ${fmt(seconds)} with ${T.shots.length} shots, about ${(seconds / T.shots.length).toFixed(1)} seconds each.`, '', 'Pace: ' + t.pace + '.', '');
  out.push('## Sections', '', '| Time | Section | Seconds per shot | What happens |', '|---|---|---|---|');
  for (const s of T.secs) out.push(`| ${fmt(s.start)} to ${fmt(s.end)} | ${s.name} | ${s.avg} | ${s.note} |`);
  out.push('', '## How it is cut', '', ...[['Cuts', t.cuts], ['Transitions', t.transitions], ['Zoom and camera in the edit', t.zoom], ['B-roll and cover', t.broll], ['Words on screen', t.words], ['Graphics', t.graphics], ['Sound', t.sound], ['Music', t.music], ['Colour', t.colour], ['Keeping attention', t.attention]].map(([a, b]) => `- **${a}:** ${b}`));
  out.push('', '## Never', '', ...t.never.map(x => '- ' + x));
  out.push('', '## Edit styles to use', '', t.styles.map(s => '`' + s + '`').join(', '));
  const show = T.shots.length > 40 ? T.shots.filter(s => s.start >= (T.secs[T.secs.length > 2 ? 2 : 1] || T.secs[0]).start).slice(0, 30) : T.shots;
  out.push('', '## Cut list' + (show.length < T.shots.length ? ' (30 shots from the middle; the rest follow the same rules)' : ''), '', '| # | In | Out | Shot | Over it |', '|---|---|---|---|---|');
  for (const s of show) { const over = T.lanes.slice(1).flatMap(l => l.ev.filter(e => e.start < s.end && e.end > s.start && !e.tick && l.kind !== 'amb' && l.kind !== 'vo' && l.kind !== 'talk' && l.kind !== 'music' && l.kind !== 'captions').map(e => e.label)); out.push(`| ${T.shots.indexOf(s) + 1} | ${fmt(s.start)} | ${fmt(s.end)} | ${s.label} | ${[...new Set(over)].join(', ') || '-'} |`) }
  out.push('', '## Check before export', '', ...t.check.map(x => '- ' + x), '- Watch it once with the sound off and once with your eyes closed.');
  return out.join('\n');
}

// the mockup: a page that draws the frame, the recipe and the timeline at time t (window.film, so render.mjs can film it)
export function mock(t, seconds = t.seconds) {
  const T = timeline(t, seconds), long = seconds > 60, main = T.secs.reduce((a, b) => (b.end - b.start > a.end - a.start ? b : a)), from = long ? main.start : 0, dur = Math.min(seconds, 30);
  const data = { t: { id: t.id, name: t.name, shape: t.shape, pace: t.pace, cuts: t.cuts, never: t.never.slice(0, 3), frame: t.frame }, T, from, dur };
  return `<!DOCTYPE html><meta charset="utf-8"><title>Edit mockup: ${t.name}</title><style>html,body{margin:0;background:#141416}canvas{display:block}</style><canvas width="1920" height="1080"></canvas><script>
const D=${JSON.stringify(data)};
${DRAW}
</script>`;
}
const DRAW = String.raw`
const c=document.querySelector('canvas'),g=c.getContext('2d'),W=1920,H=1080,F='600 22px system-ui,Segoe UI,Arial',col={shots:'#3d6fd8',broll:'#2f9e8f',callouts:'#c98a2b',titles:'#b0559e',captions:'#d6c13a',zoom:'#e0533d',talk:'#5aa86a',vo:'#5aa86a',sfx:'#e7e7e7',amb:'#4b5a6a',beats:'#e7e7e7',music:'#7a5cc4'};
const fmt=s=>{s=Math.max(0,s);const m=Math.floor(s/60),r=Math.floor(s%60);return m+':'+(r<10?'0':'')+r};
function rr(x,y,w,h,r){g.beginPath();g.roundRect(x,y,w,h,r);}
function wrap(t,x,y,w,lh){const ws=t.split(' ');let l='';for(const q of ws){if(g.measureText(l+q).width>w&&l){g.fillText(l,x,y);y+=lh;l=''}l+=q+' '}g.fillText(l,x,y);return y+lh}
function at(lane,t){return lane.ev.find(e=>t>=e.start&&t<e.end)}
function subject(kind,label,x,y,w,h,z){const K={map:'Map',screen:'Screen',diagram:'Diagram',product:'Product',player:'Game'};if(K[kind]&&/^(Wide|Close|Medium|Insert)$/.test(label))label=K[kind];g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
 const big=/Close|Single|Face|Guest|Host|Reaction|Talk|Couple/.test(label)?1.5:/Wide|Place|Crowd|Arrival/.test(label)?0.55:1;const s=Math.min(w,h)*0.34*big*(z||1),cx=x+w/2,cy=y+h*0.58;
 g.fillStyle='#2a2d33';g.fillRect(x,y,w,h);g.fillStyle='#343841';g.fillRect(x,y+h*0.72,w,h*0.28);
 const person=(px,py,ss,hue)=>{g.fillStyle=hue;rr(px-ss*0.75,py+ss*0.35,ss*1.5,ss*1.6,ss*0.5);g.fill();g.fillStyle='#d9b99b';g.beginPath();g.arc(px,py,ss*0.42,0,7);g.fill();g.fillStyle='#3b2a20';g.beginPath();g.arc(px,py-ss*0.12,ss*0.43,Math.PI,0);g.fill()};
 if(/B-roll|Detail|Insert|Archive|Document|Texture|Proof|Photo|Map|Diagram|Chart|Screen|Zoom|Product|Dish|Top-down|Hands|Pan|Card|Game|Source|Replay|Title|Clip|Test|Use|Result|Action|Slow-mo|Move|People|Story|Perform|Celebrate|Guests|Interview|Instert/.test(label)&&kind!=='cartoon'){
  if(/Map/.test(label)){g.strokeStyle='#8fa3b8';g.lineWidth=4;g.beginPath();g.moveTo(x+w*.2,y+h*.7);g.bezierCurveTo(x+w*.35,y+h*.2,x+w*.6,y+h*.8,x+w*.8,y+h*.3);g.stroke();g.fillStyle='#e0533d';g.beginPath();g.arc(x+w*.8,y+h*.3,10,0,7);g.fill()}
  else if(/Screen|Zoom/.test(label)){g.fillStyle='#dfe3ea';rr(x+w*.1,y+h*.12,w*.8,h*.72,10);g.fill();g.fillStyle='#b9c0cc';for(let i=0;i<6;i++)g.fillRect(x+w*.15,y+h*(.22+i*.09),w*(.3+((i*37)%40)/100),h*.035);g.strokeStyle='#e0533d';g.lineWidth=5;rr(x+w*.5,y+h*.4,w*.3,h*.2,6);g.stroke()}
  else if(/Chart|Diagram|Proof|Test/.test(label)){g.fillStyle='#3d6fd8';for(let i=0;i<5;i++){const bh=h*(.15+((i*29)%50)/100);g.fillRect(x+w*(.2+i*.13),y+h*.8-bh,w*.08,bh)}g.fillStyle='#d6c13a';g.fillRect(x+w*(.2+4*.13),y+h*.25,w*.08,h*.55)}
  else if(/Document|Photo|Archive|Card|Title/.test(label)){g.save();g.translate(cx,y+h*.5);g.rotate(-.05);g.fillStyle='#e9e2d0';g.fillRect(-w*.22,-h*.32,w*.44,h*.64);g.fillStyle='#9a927f';for(let i=0;i<7;i++)g.fillRect(-w*.17,-h*.24+i*h*.075,w*(.25+((i*13)%10)/100),h*.025);g.restore()}
  else if(/Product|Dish|Top-down|Pan|Use|Result/.test(label)){g.fillStyle='#c9ccd2';rr(cx-s*.5,cy-s*.9,s,s*1.5,s*.2);g.fill();g.fillStyle='#e0533d';g.fillRect(cx-s*.5,cy-s*.2,s,s*.3)}
  else if(/Game|Replay/.test(label)){g.fillStyle='#24452f';g.fillRect(x,y,w,h);g.fillStyle='#6fbf73';g.beginPath();g.moveTo(x,y+h*.75);for(let i=0;i<=10;i++)g.lineTo(x+w*i/10,y+h*(.6+((i*7)%5)/30));g.lineTo(x+w,y+h);g.lineTo(x,y+h);g.fill();g.fillStyle='#fff';g.fillRect(x+20,y+20,w*.25,14);g.fillStyle='#e0533d';g.fillRect(x+20,y+20,w*.15,14)}
  else {g.fillStyle='#4d5a6b';for(let i=0;i<4;i++)g.fillRect(x+w*(.08+i*.23),y+h*(.3+((i*17)%20)/100),w*.18,h*.45);person(cx,cy-s*.2,s*.5,'#5c6b7d')}
 } else if(kind==='cartoon'&&/Insert/.test(label)){g.fillStyle='#e9d9b0';g.fillRect(x,y,w,h);g.fillStyle='#fff';g.strokeStyle='#333';g.lineWidth=8;g.beginPath();g.arc(cx,y+h/2,h*.3,0,7);g.fill();g.stroke();g.beginPath();g.moveTo(cx,y+h/2);g.lineTo(cx,y+h*.28);g.moveTo(cx,y+h/2);g.lineTo(cx+h*.15,y+h/2);g.stroke()} else if(kind==='cartoon'){g.fillStyle='#87b7e8';g.fillRect(x,y,w,h*.72);g.fillStyle='#7fbf6a';g.fillRect(x,y+h*.72,w,h*.28);g.fillStyle='#f2a33a';rr(cx-s*.6,cy-s*1.1,s*1.2,s*1.8,s*.6);g.fill();g.fillStyle='#fff';g.beginPath();g.arc(cx-s*.22,cy-s*.6,s*.16,0,7);g.arc(cx+s*.22,cy-s*.6,s*.16,0,7);g.fill();g.fillStyle='#222';g.beginPath();g.arc(cx-s*.18,cy-s*.58,s*.07,0,7);g.arc(cx+s*.26,cy-s*.58,s*.07,0,7);g.fill()}
 else if(kind==='number'){g.fillStyle='#e7e7e7';g.font='800 '+Math.round(h*.6)+'px system-ui';g.textAlign='center';g.fillText('#3',cx,y+h*.72);g.textAlign='left'}
 else if(kind==='two'||/Two-shot/.test(label)){person(x+w*.33,cy-s*.3,s*.6,'#46607d');person(x+w*.67,cy-s*.3,s*.6,'#7d4646')}
 else if(kind==='wide'){g.fillStyle='#55606d';g.fillRect(x,y+h*.55,w,h*.45);person(cx,cy,s*.25,'#2b3440')}
 else person(cx,cy-s*.3,s*.8,/Guest|B/.test(label)?'#7d4646':'#46607d');
 if(kind==='inset'){g.fillStyle='#111';g.fillRect(x+w*.72,y+h*.66,w*.25,h*.3);person(x+w*.845,y+h*.8,h*.07,'#46607d')}
 g.restore()}
window.film={seconds:D.dur,ready:document.fonts.ready,draw(tt){const t=D.from+tt,T=D.T,fr=D.t.frame,v=/^9:16/.test(D.t.shape);
 g.fillStyle='#141416';g.fillRect(0,0,W,H);
 // frame
 const ty0=H-40-T.lanes.length*44-70,av=ty0-44-40-70,fh=Math.min(v?av:585,av),fw=v?fh*9/16:fh*16/9,fx=40,fy=40;const SH=T.lanes[0].ev,shot=at(T.lanes[0],t)||SH[0],sn=SH.indexOf(shot)+1;const zl=T.lanes.find(l=>l.kind==='zoom');const z=zl&&at(zl,t)?1.2:1;
 const br=T.lanes.find(l=>l.kind==='broll');const lab=br&&at(br,t)?'B-roll':shot.label;
 subject(fr.subject,lab,fx,fy,fw,fh,z);
 if(fr.scope){g.fillStyle='#000';g.fillRect(fx,fy,fw,fh*.12);g.fillRect(fx,fy+fh*.88,fw,fh*.12)}
 g.font='700 '+(v?26:30)+'px system-ui';g.textAlign='center';
 const cap=T.lanes.find(l=>l.kind==='captions');const ce=cap&&at(cap,t);
 const capY={high:fy+fh*.3,mid:fy+fh*.5,low:fy+fh*.8}[fr.caption];
 if(ce&&capY){const txt=cap.ev[0].label==='Caption'?['THE','REAL','REASON','IS','SIMPLE'][Math.floor(t/1.1)%5]:'One short line of words';g.lineWidth=8;g.strokeStyle='#000';g.strokeText(txt,fx+fw/2,capY);g.fillStyle=Math.floor(t/1.1)%5===2?'#f2c230':'#fff';g.fillText(txt,fx+fw/2,capY)}
 const co=T.lanes.find(l=>l.kind==='callouts');const ke=co&&at(co,t);if(ke){g.fillStyle='rgba(20,20,22,.85)';rr(fx+fw-330,fy+30,300,64,10);g.fill();g.fillStyle='#f2c230';g.font='700 26px system-ui';g.fillText(ke.label==='Text'?'KEY NUMBER: 40%':ke.label,fx+fw-180,fy+72)}
 const ti=T.lanes.find(l=>l.kind==='titles');const te=ti&&at(ti,t);if(te){g.fillStyle='rgba(0,0,0,.6)';rr(fx+fw/2-220,fy+fh*.42,440,80,8);g.fill();g.fillStyle='#fff';g.font='700 34px system-ui';g.fillText(te.label,fx+fw/2,fy+fh*.42+53)}
 if(fr.lower3&&shot.start<t&&t<shot.start+3&&(sn%5===2)){g.textAlign='left';g.fillStyle='#f2f2f2';g.fillRect(fx+40,fy+fh*.76,320,44);g.fillStyle='#222';g.font='700 24px system-ui';g.fillText('Invented Name',fx+56,fy+fh*.76+30);g.fillStyle='#d6c13a';g.fillRect(fx+40,fy+fh*.76+44,320,28);g.fillStyle='#222';g.font='600 18px system-ui';g.fillText('Role or place',fx+56,fy+fh*.76+64)}
 if(fr.title){g.textAlign='center';g.fillStyle='#fff';g.fillRect(fx+20,fy+20,fw-40,56);g.fillStyle='#111';g.font='800 '+Math.round(Math.min(26,fw/17))+'px system-ui';g.fillText('THE TOPIC IN FIVE WORDS',fx+fw/2,fy+57)}
 if(v){g.setLineDash([10,8]);g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=2;g.strokeRect(fx+30,fy+fh*.1,fw-110,fh*.72);g.setLineDash([])}
 g.textAlign='left';g.strokeStyle='#555';g.lineWidth=2;g.strokeRect(fx,fy,fw,fh);
 g.fillStyle='#fff';g.font='700 22px system-ui';g.fillText('SHOT '+sn+'  '+lab.toUpperCase()+(z>1?'  +ZOOM':''),fx,fy+fh+34);
 // recipe card
 const rx=fx+fw+50,rw=W-rx-40;let y=70;g.fillStyle='#9aa3ad';g.font='600 20px system-ui';g.fillText('EDIT MOCKUP',rx,y);y+=44;g.fillStyle='#fff';g.font='800 40px system-ui';y=wrap(D.t.name,rx,y,rw,48)+6;
 const sec=T.secs.find(s=>t>=s.start&&t<s.end)||T.secs[0];g.fillStyle='#f2c230';g.font='700 26px system-ui';y=wrap('Now: '+sec.name,rx,y,rw,34);g.fillStyle='#d0d4da';g.font='400 22px system-ui';y=wrap(sec.note,rx,y,rw,30)+10;
 g.fillStyle='#9aa3ad';g.font='600 20px system-ui';g.fillText('PACE',rx,y);y+=28;g.fillStyle='#e7e7e7';g.font='400 22px system-ui';y=wrap(D.t.pace,rx,y,rw,30)+8;
 g.fillStyle='#9aa3ad';g.font='600 20px system-ui';g.fillText('CUTS',rx,y);y+=28;g.fillStyle='#e7e7e7';g.font='400 21px system-ui';y=wrap(D.t.cuts.split('. ').slice(0,2).join('. '),rx,y,rw,28)+8;
 if(y<fy+fh-60){g.fillStyle='#9aa3ad';g.font='600 20px system-ui';g.fillText('NEVER',rx,y);y+=28;g.fillStyle='#e58a7e';g.font='400 21px system-ui';for(const n of D.t.never){if(y>fy+fh)break;y=wrap('x '+n,rx,y,rw,28)}}
 // timeline window
 const tx=170,tw=W-tx-40,ty=ty0,win=Math.min(20,T.seconds),w0=Math.max(0,Math.min(T.seconds-win,t-win*0.35)),X=s=>tx+(s-w0)/win*tw;
 g.fillStyle='#1c1d21';g.fillRect(20,ty-50,W-40,T.lanes.length*44+60);
 g.fillStyle='#9aa3ad';g.font='600 16px system-ui';for(let s=Math.ceil(w0);s<=w0+win;s++){g.fillRect(X(s),ty-14,1,s%5?6:12);if(s%5===0)g.fillText(fmt(s),X(s)+4,ty-18)}
 T.lanes.forEach((L,i)=>{const ly=ty+i*44;g.fillStyle='#9aa3ad';g.font='600 18px system-ui';g.fillText(L.name,36,ly+26);g.fillStyle='#232429';g.fillRect(tx,ly,tw,38);
  for(const e of L.ev){if(e.end<w0||e.start>w0+win)continue;const a=Math.max(tx,X(e.start)),b=Math.min(tx+tw,X(e.end));if(e.tick){g.fillStyle=col[L.kind];g.fillRect(a,ly+6,3,26);continue}
   g.fillStyle=e.silent?'#2b2b30':L.kind==='talk'&&e.who?'#3f7a4c':col[L.kind];g.globalAlpha=e.silent?1:.9;rr(a+1,ly+3,Math.max(2,b-a-2),32,5);g.fill();g.globalAlpha=1;
   if(e.ramp){g.fillStyle='rgba(255,255,255,.18)';g.beginPath();g.moveTo(a,ly+35);g.lineTo(b,ly+3);g.lineTo(b,ly+35);g.fill()}
   if(b-a>40){g.save();g.beginPath();g.rect(a,ly,b-a-6,38);g.clip();g.fillStyle=e.silent?'#888':'#fff';g.font='600 16px system-ui';g.fillText(e.label,a+8,ly+24);g.restore()}}});
 for(const s of T.secs){if(s.start>w0&&s.start<w0+win){g.setLineDash([6,6]);g.strokeStyle='#f2c230';g.beginPath();g.moveTo(X(s.start),ty-8);g.lineTo(X(s.start),ty+T.lanes.length*44);g.stroke();g.setLineDash([])}}
 g.fillStyle='#f2f2f2';g.fillRect(X(t)-1,ty-30,3,T.lanes.length*44+30);
 // whole length strip
 const sy=ty-44;g.fillStyle='#9aa3ad';g.font='600 16px system-ui';g.fillText('Whole video',36,sy+12);T.secs.forEach((s,i)=>{const a=tx+s.start/T.seconds*tw,b=tx+s.end/T.seconds*tw;g.fillStyle=['#2d3340','#353c4b'][i%2];g.fillRect(a,sy,b-a,14)});
 g.strokeStyle='#f2c230';g.lineWidth=2;g.strokeRect(tx+w0/T.seconds*tw,sy-2,Math.max(3,win/T.seconds*tw),18);g.fillStyle='#fff';g.fillRect(tx+t/T.seconds*tw-1,sy-4,3,22);
 g.fillStyle='#9aa3ad';g.font='600 16px system-ui';g.textAlign='right';g.fillText(fmt(t)+' / '+fmt(T.seconds),W-40,sy+12);g.textAlign='left';
}};
window.film.draw(0);`;

async function still(t, file, at) {
  const { open, temp } = await import('./browser.mjs'); const dir = temp(), page = path.join(dir, 'edit.html'); fs.writeFileSync(page, mock(t));
  const b = await open(pathToFileURL(page).href, 1920, 1080); try { await b.run(`film.draw(${at}),1`); await b.run('paint()'); fs.writeFileSync(file, await b.shot()) } finally { await b.close(); fs.rmSync(dir, { recursive: true, force: true }) }
}

const isMain = process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url));
if (isMain) {
  const a = { _: [] }; const L = process.argv.slice(2); for (let i = 0; i < L.length; i++) L[i].startsWith('--') ? (a[L[i].slice(2)] = L[i + 1] && !L[i + 1].startsWith('--') ? L[++i] : true) : a._.push(L[i]);
  if (a.list) { let g = ''; for (const t of [...EDITS].sort((x, y) => x.group.localeCompare(y.group))) { if (t.group !== g) console.log('\n' + (g = t.group)); console.log(`  ${t.id.padEnd(16)} ${t.name} (${t.shape}, ${t.length})`) } process.exit(0) }
  if (a.for || a.goal) { for (const { t, s } of suggest({ forWhere: a.for || '', goal: a.goal || '', idea: a.idea || '' }).slice(0, 6)) console.log(`${String(s).padStart(3)}  ${t.id.padEnd(16)} ${t.name}`); process.exit(0) }
  const t = findEdit(a._.join(' ') || a.type); if (!t) { console.error('Name a kind of video. node scripts/edit.mjs --list'); process.exit(1) }
  const sec = a.seconds ? +a.seconds : t.seconds;
  if (a.mock) { fs.writeFileSync(a.mock, mock(t, sec)); console.log('Wrote ' + a.mock + '. Render it: node scripts/render.mjs ' + a.mock + ' edit.mp4 --fps 30'); }
  else if (a.png) { const T = timeline(t, sec), long = sec > 60, main = T.secs.reduce((p, q) => (q.end - q.start > p.end - p.start ? q : p)); await still(t, a.png, a.at ? +a.at : long ? 8 : Math.min(sec * 0.4, 12)); console.log('Wrote ' + a.png) }
  else console.log(plan(t, sec));
}
