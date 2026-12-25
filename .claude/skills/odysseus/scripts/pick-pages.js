// The other two local pages of pick.mjs: the opening questions as one form, and notes pinned on a picture, a clip or a board.
// Same rules as the picker: this computer only, no outside links or scripts, only the listed files are served.
// Ideas only, our own code: YuniqueUnic/a2ui-ask (MIT), the agent's questions as one form; backnotprop/plannotator (Apache-2.0), notes pinned
// where they belong and handed back to the agent.
import fs from 'node:fs';
import path from 'node:path';

export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CSS = `body{margin:0;font:16px/1.45 system-ui,sans-serif;background:#f4efe6;color:#1d1d1b}main{max-width:820px;margin:auto;padding:24px}h1{font-size:24px;margin:0 0 4px}p{margin:0 0 18px;color:#555}
textarea,input[type=text]{width:100%;box-sizing:border-box;font:inherit;padding:8px;border:1px solid #bbb;border-radius:6px;background:#fff}button{font:inherit;padding:10px 26px;background:#1d1d1b;color:#fff;border:0;border-radius:6px;cursor:pointer}#msg{margin-left:12px}`;
const SEND = `async function send(body){const msg=document.getElementById('msg');try{const r=await fetch('/answer',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
msg.textContent=r.ok?'Sent. You can close this page.':'Not sent: '+await r.text();if(r.ok)document.getElementById('send').disabled=true}catch(e){msg.textContent='Not sent: the page has stopped.'}}`;
const page = (title, css, body, script) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${CSS}${css}</style></head><body><main>${body}</main><script>${SEND}${script}</script></body></html>`;

// ---- the questions: [{ key, q, options, multi, unsure }], as project.mjs questions --json gives them
export function readQuestions(j) {
  const list = (Array.isArray(j) ? j : j?.questions || []).map((x, i) => ({ key: String(x.key || x.id || 'q' + (i + 1)), q: String(x.q || x.ask || '').trim(), options: Array.isArray(x.options) ? x.options.map(String).filter(o => !/^you decide$/i.test(o.trim())) : [], multi: !!x.multi, unsure: /^https:\/\//.test(x.unsure || '') ? x.unsure : '' })).filter(x => x.q);
  if (!list.length) throw Error('There are no questions in that file: it needs [{ "key": "who", "q": "Who is it for?", "options": ["..."], "multi": false }]');
  const two = list.find((x, i) => list.findIndex(y => y.key === x.key) !== i); if (two) throw Error(`Two questions have the key "${two.key}"`); return list;
}
export function formPage(list, title = 'A few questions before we start') {
  const one = (x, i) => `<fieldset data-key="${esc(x.key)}"><legend>${i + 1}. ${esc(x.q)}</legend>${x.options.map(o => `<label><input type="${x.multi ? 'checkbox' : 'radio'}" name="${esc(x.key)}" value="${esc(o)}"> ${esc(o)}</label>`).join('')}<label><input type="${x.multi ? 'checkbox' : 'radio'}" name="${esc(x.key)}" value="You decide"> You decide</label><input type="text" placeholder="Or in your own words" aria-label="Your own words for question ${i + 1}">${x.unsure ? `<small>Not sure? Read: ${esc(x.unsure)}</small>` : ''}</fieldset>`;
  return page(title, 'fieldset{border:1px solid #ddd;border-radius:8px;background:#fff;margin:0 0 16px;padding:14px 18px}legend{font-weight:600;padding:0 6px}label{display:block;padding:5px 0}small{display:block;margin-top:6px;color:#666;overflow-wrap:anywhere}', `<h1>${esc(title)}</h1><p>Pick or write; "You decide" is a fine answer. Nothing leaves this computer.</p>${list.map(one).join('')}<button id="send">Send</button><span id="msg" role="status"></span>`,
    `document.getElementById('send').onclick=()=>{const answers={},open=[];document.querySelectorAll('fieldset').forEach((f,i)=>{const picked=[...f.querySelectorAll('input:checked')].map(x=>x.value),text=f.querySelector('input[type=text]').value.trim();if(!picked.length&&!text)open.push(i+1);answers[f.dataset.key]={picked,text}});if(open.length){document.getElementById('msg').textContent='Still open: '+open.join(', ');return}send({answers})}`);
}
// what the page sent, checked against the questions; the answers come back in the questions' order
export function readForm(list, sent) {
  const a = sent?.answers || {}, out = {}; for (const x of list) { const r = a[x.key] || {}, picked = (Array.isArray(r.picked) ? r.picked : []).filter(p => x.options.includes(p) || p === 'You decide').slice(0, x.multi ? 50 : 1), text = String(r.text || '').trim().slice(0, 2000); if (!picked.length && !text) throw Error('answer every question ("You decide" is fine): ' + x.q); out[x.key] = [...picked, ...(text ? [text] : [])].join('; ') } return out;
}

// ---- pins: click where the note belongs; on a clip the pin also keeps the moment
export function pinPage(items, title = 'Click where something should change') {
  const one = (o, i) => `<section><h2>${esc(o.name)}</h2><div class="pic" data-name="${esc(o.name)}">${o.kind === 'video' ? `<video src="/f/${encodeURIComponent(o.name)}" preload="auto" muted playsinline></video>` : `<img src="/f/${encodeURIComponent(o.name)}" alt="${esc(o.name)}" draggable="false">`}</div>${o.kind === 'video' ? '<div class="bar"><button type="button" class="play">Play</button><input type="range" min="0" max="1000" value="0" aria-label="Moment in the clip"><output>0.0 s</output></div>' : ''}<ol></ol></section>`;
  return page(title, `main{max-width:1200px}.pic{position:relative;display:inline-block;cursor:crosshair;background:#222;line-height:0;max-width:100%}.pic img,.pic video{max-width:100%;max-height:82vh}h2{font-size:17px;margin:22px 0 8px}.pin{position:absolute;width:28px;height:28px;margin:-14px 0 0 -14px;border-radius:50%;background:#d6222a;color:#fff;border:2px solid #fff;font:700 14px/24px system-ui;text-align:center;box-sizing:border-box;box-shadow:0 1px 4px #0008}
.pin.off{opacity:.25}ol{list-style:none;padding:0}li{display:flex;gap:8px;align-items:center;margin:6px 0}li b{flex:none;width:92px}li button{padding:6px 12px;background:#666;white-space:nowrap}.bar{display:flex;gap:10px;align-items:center;margin-top:8px}.bar input{flex:1}.bar .play{padding:6px 16px}`,
    `<h1>${esc(title)}</h1><p>Each click makes a numbered pin with a note. On a clip, stop it on the moment first.</p>${items.map(one).join('')}<textarea id="note" placeholder="Anything about the whole thing (optional)" style="min-height:70px;margin:18px 0 10px"></textarea><button id="send">Send</button><span id="msg" role="status"></span>`,
    `let n=0;const pins=new Map();document.querySelectorAll('section').forEach(s=>{const pic=s.querySelector('.pic'),m=pic.querySelector('img,video'),ol=s.querySelector('ol'),v=m.tagName==='VIDEO'?m:null;
if(v){const r=s.querySelector('input[type=range]'),o=s.querySelector('output'),b=s.querySelector('.play');r.oninput=()=>{v.pause();v.currentTime=r.value/1000*(v.duration||0)};v.ontimeupdate=()=>{r.value=1000*v.currentTime/(v.duration||1);o.textContent=v.currentTime.toFixed(1)+' s';pins.forEach(p=>{if(p.v===v)p.dot.classList.toggle('off',Math.abs(p.t-v.currentTime)>.4)})};b.onclick=()=>v.paused?v.play():v.pause();v.onplay=()=>b.textContent='Stop';v.onpause=()=>b.textContent='Play'}
pic.onclick=e=>{const q=m.getBoundingClientRect(),x=(e.clientX-q.left)/q.width,y=(e.clientY-q.top)/q.height;if(x<0||y<0||x>1||y>1)return;if(v)v.pause();const id=++n,dot=document.createElement('span');dot.className='pin';dot.textContent=id;dot.style.left=100*x+'%';dot.style.top=100*y+'%';pic.append(dot);
const li=document.createElement('li'),h=document.createElement('b'),i=document.createElement('input'),d=document.createElement('button');h.textContent='Pin '+id+(v?' at '+v.currentTime.toFixed(1)+' s':'');i.type='text';i.placeholder='What should change here?';i.setAttribute('aria-label','Note for pin '+id);d.type='button';d.textContent='Take off';d.onclick=()=>{pins.delete(id);dot.remove();li.remove()};li.append(h,i,d);ol.append(li);i.focus();
pins.set(id,{name:pic.dataset.name,x,y,t:v?v.currentTime:null,w:m.naturalWidth||m.videoWidth,h:m.naturalHeight||m.videoHeight,i,dot,v})}});
document.getElementById('send').onclick=()=>{const list=[...pins].map(([id,p])=>({id,name:p.name,x:p.x,y:p.y,t:p.t,w:p.w,h:p.h,note:p.i.value.trim()})),empty=list.filter(p=>!p.note).map(p=>p.id),note=document.getElementById('note').value.trim();if(empty.length){document.getElementById('msg').textContent='Write a note for pin '+empty.join(', ')+', or take it off.';return}if(!list.length&&!note){document.getElementById('msg').textContent='Click the picture first, or write a note.';return}send({pins:list,note})}`);
}
export function readPins(names, sent) {
  const note = String(sent?.note || '').trim().slice(0, 8000), pins = (Array.isArray(sent?.pins) ? sent.pins : []).slice(0, 500).map((p, i) => { const x = +p.x, y = +p.y, w = Math.round(+p.w) || 0, h = Math.round(+p.h) || 0, text = String(p.note || '').trim().slice(0, 2000); if (!names.includes(p.name) || !(x >= 0 && x <= 1 && y >= 0 && y <= 1) || !text) throw Error('a pin has no note or no place'); return { n: i + 1, file: p.name, x: Math.round(x * w), y: Math.round(y * h), of: [w, h], ...(typeof p.t === 'number' && p.t >= 0 ? { at: +p.t.toFixed(2) } : {}), note: text } });
  if (!pins.length && !note) throw Error('nothing was pinned'); return { pins, note };
}
const third = v => v < 1 / 3 ? 0 : v < 2 / 3 ? 1 : 2;
export const whereOf = p => !p.of[0] ? p.file : `${p.file}, ${[['top left', 'top', 'top right'], ['left', 'middle', 'right'], ['bottom left', 'bottom', 'bottom right']][third(p.y / p.of[1])][third(p.x / p.of[0])]} (${p.x},${p.y} of ${p.of.join('x')})`;
// the pins as review notes of the project, the same list notes.mjs keeps: a stop is not approved while one is open
export function toNotes(projectDir, r) {
  const f = path.join(projectDir, 'project.json'); if (!fs.existsSync(f)) throw Error('There is no project.json in ' + projectDir);
  const p = JSON.parse(fs.readFileSync(f, 'utf8')), date = new Date().toISOString().slice(0, 10); p.notes ||= []; let n = Math.max(0, ...p.notes.map(x => x.n || 0));
  for (const q of r.pins) p.notes.push({ n: ++n, at: q.at ?? null, note: `${q.note} [${whereOf(q)}]`, by: 'maker', date, pin: { file: q.file, x: q.x, y: q.y, of: q.of } });
  if (r.note) p.notes.push({ n: ++n, at: null, note: r.note, by: 'maker', date }); fs.writeFileSync(f, JSON.stringify(p, null, 2) + '\n'); return r.pins.length + (r.note ? 1 : 0);
}
