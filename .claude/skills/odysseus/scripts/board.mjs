#!/usr/bin/env node
// Script to shot list, printable boards and an animatic. See guides/storyboard.md.
//   node scripts/board.mjs script.txt <folder> [--shape 16:9|9:16|1:1] [--pace 2.5] [--pics <folder>] [--style <slug>]
// The script: one shot per block that starts with [Beat] or [0:12], or per SEE line. Fields on any line:
//   SEE: picture   HEAR: words   TEXT: on screen   SOUND: effects   SHOT: MS, low, push in   CUT: how it leaves
// Lines with no field are words (HEAR). Pictures: <pics>/shot01.png or .jpg (default <folder>/pics).
import './oops.js'; // plain-English errors
import { boardShots } from './board-script.js';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), pos = [];
const o = {};
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1]?.startsWith('--') || argv[i + 1] === undefined ? true : argv[++i]; else pos.push(argv[i]);
const [src, dir] = pos;
if (!src || !dir) { console.error('node scripts/board.mjs script.txt <folder> [--shape 9:16] [--pace 2.5] [--pics <folder>] [--style <slug>]'); process.exit(1); }
if (!fs.existsSync(src)) { console.error('No file ' + src); process.exit(1); }
const pace = +(o.pace || 2.5), shape = o.shape || '16:9', [aw, ah] = shape.split(':').map(Number);
fs.mkdirSync(dir, { recursive: true });
const pics = path.resolve(o.pics || path.join(dir, 'pics'));

// ---- read the script into shots
const shots = boardShots(fs.readFileSync(src, 'utf8'));
if (!shots.length) { console.error('No shots found. Write SEE: and HEAR: lines, one block per shot.'); process.exit(1); }

// ---- times
const words = s => (s.match(/[A-Za-z0-9']+/g) || []).length;
shots.forEach((s, i) => {
  const need = words(s.hear) / pace, min = s.text ? 3 : s.hear ? 1.5 : 2;
  s.need = need; s.d = Math.max(min, need + (s.hear ? 0.3 : 0));
  const nt = shots[i + 1]?.t;
  if (s.t !== null && nt != null) s.d = nt - s.t;
});
let t = 0;
for (const s of shots) { if (s.t === null) s.t = t; t = s.t + s.d; }
const total = t;
const clock = x => `${Math.floor(x / 60)}:${(x % 60).toFixed(1).padStart(4, '0')}`;
const num = i => String(i + 1).padStart(2, '0');

// ---- camera words from SHOT:
const SIZE = [['extreme wide', 'EWS'], ['ews', 'EWS'], ['establishing', 'EWS'], ['wide', 'WS'], ['ws', 'WS'], ['full', 'FS'], ['fs', 'FS'], ['medium close', 'MCU'], ['mcu', 'MCU'], ['medium', 'MS'], ['ms', 'MS'], ['extreme close', 'ECU'], ['ecu', 'ECU'], ['close', 'CU'], ['cu', 'CU'], ['insert', 'INS'], ['ins', 'INS']];
const MOVE = ['push', 'pull', 'pan left', 'pan right', 'tilt up', 'tilt down', 'track', 'crane up', 'crane down', 'handheld', 'zoom in', 'zoom out', 'orbit', 'still', 'static'];
for (const s of shots) {
  const w = ' ' + s.shot.toLowerCase().replace(/[,;]/g, ' ') + ' ';
  s.size = (SIZE.find(([k]) => w.includes(' ' + k)) || [0, ''])[1];
  s.move = MOVE.find(m => w.includes(m)) || '';
}
const warn = [];
shots.forEach((s, i) => {
  if (!s.see) warn.push(`Shot ${num(i)} has no SEE. Say what we see, and make it add to the words.`);
  if (s.see && s.hear && s.see.toLowerCase().includes(s.hear.toLowerCase().slice(0, 25))) warn.push(`Shot ${num(i)}: the picture only repeats the words.`);
  if (s.need > s.d + 0.2) warn.push(`Shot ${num(i)}: ${words(s.hear)} words need ${s.need.toFixed(1)} s but the shot lasts ${s.d.toFixed(1)} s.`);
  const p = shots[i - 1];
  if (p && s.size && p.size === s.size && !s.move && !p.move) warn.push(`Shots ${num(i - 1)} and ${num(i)} are both ${s.size} and still: change the size or angle, or it looks like a jump cut.`);
});
const moves = shots.filter(s => s.move === 'push').length;
if (shots.length > 4 && moves / shots.length > 0.5) warn.push(`${moves} of ${shots.length} shots push in. Mix still shots, pulls, pans and holds.`);
const ds = shots.map(s => s.d), mean = ds.reduce((a, b) => a + b, 0) / ds.length;
if (shots.length > 6 && Math.sqrt(ds.reduce((a, b) => a + (b - mean) ** 2, 0) / ds.length) < 0.3) warn.push('Every shot is the same length. Vary the rhythm.');

// ---- pictures
const pic = i => { for (const e of ['png', 'jpg', 'jpeg', 'webp']) { const f = path.join(pics, `shot${num(i)}.${e}`); if (fs.existsSync(f)) return f; } return null; };
const rel = f => path.relative(path.resolve(dir), f).split(path.sep).join('/');
shots.forEach((s, i) => { const f = pic(i); s.pic = f ? rel(f) : ''; });

// ---- prompts for an image model
if (o.style) {
  const { S } = await (await import('./brain-store.js')).withBrain(JSON.parse(fs.readFileSync(path.join(here, '..', 'styles.json'), 'utf8')));
  const has = Array.isArray(S) ? S.some(x => x.slug === o.style) : !!S[o.style];
  if (!has) { console.error(`No style "${o.style}". Find one with node scripts/find.mjs`); process.exit(1); }
  shots.forEach((s, i) => {
    const subj = [s.shot && s.shot + ' shot', s.see || s.hear].filter(Boolean).join(': ').replace(/[.\s]+$/, '');
    const r = spawnSync(process.execPath, [path.join(here, 'find.mjs'), '--prompt', o.style, '--subject', subj, '--shape', shape, '--short', 'yes'], { encoding: 'utf8' });
    s.prompt = (r.stdout || '').trim().replace(/\b16:9\b/g, shape);
  });
}

// ---- shots.md
const cell = x => (x || '').replace(/\|/g, '/');
let md = `# Shot list\n\n${shots.length} shots, ${clock(total)} at ${pace} words a second, ${shape}.\n\n| # | Time | Length | Beat | Shot | See | Hear | Text | Sound |\n|---|---|---|---|---|---|---|---|---|\n`;
shots.forEach((s, i) => { md += `| ${num(i)} | ${clock(s.t)} | ${s.d.toFixed(1)} s | ${cell(s.beat)} | ${cell(s.shot)} | ${cell(s.see)} | ${cell(s.hear)} | ${cell(s.text)} | ${cell(s.sound)} |\n`; });
if (warn.length) md += `\n## To fix\n\n${warn.map(w => '- ' + w).join('\n')}\n`;
if (o.style) md += `\n## Prompts (${o.style})\n\nSame style lines in every board. Add each person's fixed description to every prompt they appear in.\n\n${shots.map((s, i) => `**Shot ${num(i)}** -> save as pics/shot${num(i)}.png\n\n${s.prompt}\n`).join('\n')}`;
fs.writeFileSync(path.join(dir, 'shots.md'), md);

// ---- board.canvas (--canvas): the shots left to right for Obsidian, each picture above its lines, linked in order
if (o.canvas) {
  const { canvas } = await import('./canvas.js'), W = 320, ph = Math.round(W * ah / aw), nodes = [], edges = [];
  shots.forEach((s, i) => { const n = num(i), x = i * (W + 60), pic = ['png', 'jpg'].map(e => path.join(pics, `shot${n}.${e}`)).find(f => fs.existsSync(f));
    if (pic) nodes.push({ id: 'pic' + n, file: path.relative(dir, pic), x, y: 0, w: W, h: ph });
    nodes.push({ id: 'shot' + n, text: `**Shot ${n}** ${clock(s.t)}, ${s.d.toFixed(1)} s${s.beat ? ' · ' + s.beat : ''}\n\nSEE: ${s.see || ''}\nHEAR: ${s.hear || ''}${s.text ? '\nTEXT: ' + s.text : ''}${s.sound ? '\nSOUND: ' + s.sound : ''}${s.shot ? '\nSHOT: ' + s.shot : ''}`, x, y: ph + 30, w: W, h: 220 });
    if (pic) edges.push({ from: 'pic' + n, to: 'shot' + n });
    if (i) edges.push({ from: 'shot' + num(i - 1), to: 'shot' + n, label: shots[i - 1].cut || '' }); });
  fs.writeFileSync(path.join(dir, 'board.canvas'), canvas(nodes, edges));
}

// ---- boards.html
const esc = x => String(x || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cols = aw >= ah ? 3 : 4;
const boards = `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>Storyboard</title><style>
body{font:13px/1.35 system-ui,sans-serif;margin:24px;color:#222;background:#fff}h1{font-size:18px;margin:0 0 4px}p.m{margin:0 0 16px;color:#555}
.g{display:grid;grid-template-columns:repeat(${cols},1fr);gap:18px}.b{break-inside:avoid}
.f{aspect-ratio:${aw}/${ah};border:2px solid #222;position:relative;overflow:hidden;background:#fafafa;display:flex;align-items:center;justify-content:center;text-align:center;padding:10px;box-sizing:border-box;color:#777}
.f img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.f:before,.f:after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg,transparent 33.2%,#0001 33.3%,#0001 33.5%,transparent 33.6%,transparent 66.5%,#0001 66.6%,#0001 66.8%,transparent 66.9%)}.f:after{transform:rotate(90deg) scale(${(ah / aw).toFixed(3)},${(aw / ah).toFixed(3)})}
.n{position:absolute;top:4px;left:6px;font-weight:700;color:#222;background:#fffc;padding:0 4px;z-index:1}
.h{display:flex;justify-content:space-between;font-weight:600;margin:6px 0 2px}.k{color:#666}.w{color:#a00;margin:16px 0}
@media print{body{margin:10mm}.g{gap:10px}}</style>
<h1>Storyboard</h1><p class="m">${shots.length} shots, ${clock(total)}, ${shape}. Open animatic.html to play it.</p>
${warn.length ? `<div class="w"><b>To fix</b><br>${warn.map(esc).join('<br>')}</div>` : ''}
<div class="g">${shots.map((s, i) => `<div class="b"><div class="f"><span class="n">${num(i)}</span>${s.pic ? `<img src="${esc(s.pic)}" alt="">` : esc(s.see || 'draw this shot')}</div>
<div class="h"><span>${esc(s.shot || '')}</span><span class="k">${clock(s.t)} · ${s.d.toFixed(1)} s</span></div>
${s.beat ? `<div class="k">${esc(s.beat)}</div>` : ''}${s.see && s.pic ? `<div><b>See</b> ${esc(s.see)}</div>` : ''}${s.hear ? `<div><b>Hear</b> ${esc(s.hear)}</div>` : ''}${s.text ? `<div><b>Text</b> ${esc(s.text)}</div>` : ''}${s.sound ? `<div><b>Sound</b> ${esc(s.sound)}</div>` : ''}${s.cut ? `<div><b>Cut</b> ${esc(s.cut)}</div>` : ''}</div>`).join('\n')}</div></html>`;
fs.writeFileSync(path.join(dir, 'boards.html'), boards);

// ---- animatic.html (plays in a browser; render.mjs makes it an MP4)
const data = shots.map(s => ({ t: s.t, d: s.d, see: s.see, hear: s.hear, text: s.text, shot: s.shot, move: s.move, pic: s.pic }));
const anim = `<!DOCTYPE html><meta charset="utf-8"><title>Animatic</title><style>body{margin:0;overflow:hidden;background:#111}canvas{display:block}</style><canvas></canvas>
<script>
const S=${JSON.stringify(data)},T=${total.toFixed(2)},cv=document.querySelector('canvas'),c=cv.getContext('2d');let W,H;
const fit=()=>{W=cv.width=innerWidth;H=cv.height=innerHeight};fit();addEventListener('resize',fit);
const img={};const ready=Promise.all(S.filter(s=>s.pic).map(s=>new Promise(r=>{const i=new Image();i.onload=i.onerror=()=>r();i.src=s.pic;img[s.pic]=i})));
const wrap=(t,x,y,mw,lh)=>{const w=t.split(/\\s+/);let l='',ys=[];for(const k of w){const n=l?l+' '+k:k;if(c.measureText(n).width>mw&&l){ys.push(l);l=k}else l=n}if(l)ys.push(l);ys.forEach((s,i)=>c.fillText(s,x,y+i*lh));return ys.length};
const ease=x=>x<.5?2*x*x:1-(-2*x+2)**2/2;
function draw(t){t=Math.min(t,T-1e-3);const i=Math.max(0,S.findIndex((s,k)=>t<s.t+s.d||k===S.length-1)),s=S[i],p=ease(Math.min(1,Math.max(0,(t-s.t)/s.d)));
 const m=Math.min(W,H);c.fillStyle='#ececec';c.fillRect(0,0,W,H);c.save();
 let z=1,dx=0,dy=0;const mv=s.move;if(mv==='push'||mv==='zoom in')z=1+.12*p;else if(mv==='pull'||mv==='zoom out'||mv==='crane up')z=1.12-.12*p;else if(mv==='pan left')dx=.06*(p-.5)*W;else if(mv==='pan right'||mv==='track')dx=-.06*(p-.5)*W;else if(mv==='tilt up')dy=.06*(p-.5)*H;else if(mv==='tilt down'||mv==='crane down')dy=-.06*(p-.5)*H;else if(mv==='handheld'){dx=Math.sin(t*7)*W*.004;dy=Math.cos(t*5)*H*.004}
 if(mv==='pan left'||mv==='pan right'||mv==='track'||mv==='tilt up'||mv==='tilt down'||mv==='crane down')z=1.08;
 c.translate(W/2+dx,H/2+dy);c.scale(z,z);c.translate(-W/2,-H/2);
 const I=s.pic&&img[s.pic];if(I&&I.naturalWidth){const r=Math.max(W/I.naturalWidth,H/I.naturalHeight);c.drawImage(I,(W-I.naturalWidth*r)/2,(H-I.naturalHeight*r)/2,I.naturalWidth*r,I.naturalHeight*r)}
 else{c.strokeStyle='#bbb';c.lineWidth=1;for(const f of[1/3,2/3]){c.beginPath();c.moveTo(W*f,0);c.lineTo(W*f,H);c.moveTo(0,H*f);c.lineTo(W,H*f);c.stroke()}
  c.fillStyle='#555';c.textAlign='center';c.font='600 '+Math.round(m*.05)+'px system-ui,sans-serif';wrap(s.see||'(no picture yet)',W/2,H*.4,W*.8,m*.065)}
 c.restore();c.textAlign='left';c.font='700 '+Math.round(m*.032)+'px system-ui,sans-serif';const tag=String(i+1).padStart(2,'0')+(s.shot?'  '+s.shot:'');
 c.fillStyle='#000a';c.fillRect(m*.02,m*.02,c.measureText(tag).width+m*.03,m*.05);c.fillStyle='#fff';c.fillText(tag,m*.035,m*.055);
 if(s.text){c.textAlign='center';c.font='800 '+Math.round(m*.06)+'px system-ui,sans-serif';c.lineWidth=m*.012;c.strokeStyle='#000';c.lineJoin='round';const y=H*(H>W?.22:.16);c.strokeText(s.text,W/2,y);c.fillStyle='#fff';c.fillText(s.text,W/2,y)}
 if(s.hear){c.textAlign='center';c.font='600 '+Math.round(m*.04)+'px system-ui,sans-serif';const lh=m*.05,mw=W*.86,y=H*(H>W?.72:.84);c.fillStyle='#000b';const n=Math.ceil(c.measureText(s.hear).width/mw)+.4;c.fillRect(W*.05,y-lh*.85,W*.9,lh*n);c.fillStyle='#fff';wrap(s.hear,W/2,y,mw,lh)}
 c.fillStyle='#e33';c.fillRect(0,H-4,W*t/T,4)}
let ext=false;window.film={seconds:T,ready,draw:t=>{ext=true;draw(t)}};
let t0=null;ready.then(()=>{const f=n=>{if(ext)return;if(t0===null)t0=n;draw(((n-t0)/1000)%T);requestAnimationFrame(f)};requestAnimationFrame(f)});
</script>`;
fs.writeFileSync(path.join(dir, 'animatic.html'), anim);

console.log(`${shots.length} shots, ${clock(total)} (${pace} words a second, ${shape})`);
console.log(`${path.join(dir, 'shots.md')}\n${path.join(dir, 'boards.html')}\n${path.join(dir, 'animatic.html')}`);
const got = shots.filter(s => s.pic).length;
console.log(`Pictures: ${got} of ${shots.length} found in ${pics} (shot01.png, shot02.jpg ...)`);
if (warn.length) console.log('\nTo fix:\n' + warn.map(w => '- ' + w).join('\n'));
console.log(`\nMP4: node scripts/render.mjs ${path.join(dir, 'animatic.html')} ${path.join(dir, 'animatic.mp4')} --shape ${shape}`);
