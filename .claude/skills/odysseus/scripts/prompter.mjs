#!/usr/bin/env node
// A teleprompter page that records a take for each script line, so talking to camera is read, not remembered, and every take
// is already named after its line for the edit.
//   node scripts/prompter.mjs <script.txt> [--out <folder>] [--speed 2.5] [--mirror]
//        writes <out>/prompter.html (one page, works offline from the file, loads nothing from the web) and <out>/takes.json
//        (the spoken lines, numbered, for the edit tools to match takes to lines). --out defaults to the script's folder,
//        --speed is words per second (default 2.5), --mirror starts the page mirrored for a glass prompter.
//        The script: blank lines separate beats; a line starting "SAY:" is spoken (the text after it). When the script has
//        SAY: lines, every other line is a stage line, shown small and dim; without any, every line is spoken except
//        lines in [brackets] or (brackets).
//        On the page: space play/pause, up/down speed, left/right line, M mirror, R start/stop a take of the current line
//        (camera and microphone); takes are listed under their line, download as line-03-take-2.webm and can be marked keep.
//   node scripts/prompter.mjs test        self-check
// Built from: sirioberati/YouTube-AI-Video-Editing-System (MIT), the idea of a script-line teleprompter that records takes
// per line for the edit; our own code.
import './oops.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

class Use extends Error { constructor(m, code = 1) { super(m); this.exit = code } }
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// beats of { kind: 'say' | 'stage', text, n } ; n numbers the spoken lines from 1
export function parseScript(text) {
  const raw = String(text).replace(/^﻿/, '').split(/\r?\n/), hasSay = raw.some(l => /^\s*SAY:/i.test(l));
  const beats = [[]]; let n = 0;
  for (const l of raw) {
    const t = l.trim();
    if (!t) { if (beats[beats.length - 1].length) beats.push([]); continue }
    const say = /^SAY:\s*(.*)$/i.exec(t);
    if (say && say[1]) beats[beats.length - 1].push({ kind: 'say', text: say[1], n: ++n });
    else if (!say && (hasSay || /^[[(].*[\])]$/.test(t))) beats[beats.length - 1].push({ kind: 'stage', text: t });
    else if (!say) beats[beats.length - 1].push({ kind: 'say', text: t, n: ++n });
  }
  return beats.filter(b => b.length);
}
export const spoken = beats => beats.flat().filter(x => x.kind === 'say');
export const takeName = (n, k, ext = 'webm') => `line-${String(n).padStart(2, '0')}-take-${k}.${ext}`;

const CSS = `*{box-sizing:border-box}html,body{margin:0;background:#000;color:#eee;font-family:system-ui,-apple-system,Segoe UI,sans-serif}
#bar{position:fixed;top:0;left:0;right:0;z-index:3;display:flex;gap:14px;align-items:center;padding:6px 12px;background:#111d;font-size:14px;color:#aaa}
#bar b{color:#fff}#rec{color:#f44;font-weight:700;visibility:hidden}#rec.on{visibility:visible}
#cam{position:fixed;right:10px;bottom:10px;width:180px;border:1px solid #333;z-index:3;display:none}#cam.on{display:block}
#scroll{position:fixed;inset:34px 0 0 0;overflow-y:auto;scroll-behavior:smooth}#text{padding:30vh 8vw 70vh}
body.mirror #text{transform:scaleX(-1)}
.beat{margin:0 0 9vh}.line{font-size:clamp(34px,6vw,72px);line-height:1.25;margin:0 0 .5em;color:#777;transition:color .2s}
.line.now{color:#fff}.line .n{font-size:.35em;color:#555;vertical-align:middle;margin-right:.6em}
.stage{font-size:20px;color:#555;font-style:italic;margin:0 0 1em}
.takes{font-size:15px;color:#aaa;margin:-.3em 0 1.4em}.takes a{color:#8cf;margin-right:6px}.takes label{margin-right:16px}
#help{position:fixed;left:10px;bottom:8px;font-size:12px;color:#555;z-index:3}`;

const JS = `(function(){
var lines=[].slice.call(document.querySelectorAll('.line')),cur=0,playing=false,timer=null,data=JSON.parse(document.getElementById('cfg').textContent);
var speed=data.speed,body=document.body,box=document.getElementById('scroll'),takes={},stream=null,rec=null,chunks=[];
if(data.mirror)body.classList.add('mirror');
function words(el){return (el.getAttribute('data-text')||'').split(/\\s+/).filter(Boolean).length}
function show(){lines.forEach(function(l,i){l.classList.toggle('now',i===cur)});var el=lines[cur];if(el)box.scrollTop=el.offsetTop-box.clientHeight*0.3+20;
document.getElementById('speed').textContent=speed.toFixed(2);document.getElementById('state').textContent=playing?'playing':'paused';document.getElementById('lineno').textContent=(cur+1)+' / '+lines.length}
function tick(){clearTimeout(timer);if(!playing)return;var el=lines[cur];timer=setTimeout(function(){if(cur<lines.length-1){cur++;show();tick()}else{playing=false;show()}},Math.max(800,words(el)/speed*1000+350))}
function go(d){cur=Math.max(0,Math.min(lines.length-1,cur+d));show();tick()}
function pick(){var t=['video/webm;codecs=vp9,opus','video/webm','video/mp4'];for(var i=0;i<t.length;i++)if(window.MediaRecorder&&MediaRecorder.isTypeSupported(t[i]))return t[i];return ''}
function note(m){document.getElementById('msg').textContent=m}
function list(n){var el=document.querySelector('.takes[data-n="'+n+'"]'),a=takes[n]||[];el.innerHTML='';a.forEach(function(t){var d=document.createElement('a');d.href=t.url;d.download=t.name;d.textContent=t.name;var lb=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.checked=t.keep;c.onchange=function(){t.keep=c.checked};lb.appendChild(c);lb.appendChild(document.createTextNode(' keep'));el.appendChild(d);el.appendChild(lb)})}
function startRec(){var n=+lines[cur].getAttribute('data-n'),type=pick();rec=new MediaRecorder(stream,type?{mimeType:type}:undefined);chunks=[];
rec.ondataavailable=function(e){if(e.data&&e.data.size)chunks.push(e.data)};
rec.onstop=function(){var ext=/mp4/.test(rec.mimeType||type)?'mp4':'webm',b=new Blob(chunks,{type:rec.mimeType||type||'video/webm'}),a=takes[n]=takes[n]||[];a.push({name:data.names(n,a.length+1,ext),url:URL.createObjectURL(b),keep:false});list(n);rec=null;document.getElementById('rec').classList.remove('on')};
rec.start(250);document.getElementById('rec').classList.add('on');document.getElementById('rec').textContent='REC line '+n;playing=true;show();tick()}
function toggleRec(){if(rec){rec.stop();playing=false;clearTimeout(timer);show();return}
if(stream){startRec();return}
if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||!window.MediaRecorder){note('This browser cannot record here: open the page in Chrome, Edge or Firefox');return}
navigator.mediaDevices.getUserMedia({video:true,audio:true}).then(function(s){stream=s;var v=document.getElementById('cam');v.srcObject=s;v.classList.add('on');startRec()}).catch(function(e){note('No camera or microphone: '+(e&&e.name||e)+'. Allow them for this page and press R again')})}
function saveList(){var out={script:data.script,lines:data.lines.map(function(l){return {n:l.n,text:l.text,takes:(takes[l.n]||[]).map(function(t){return {file:t.name,keep:t.keep}})}})};
var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(out,null,2)],{type:'application/json'}));a.download='takes.json';a.click()}
data.names=function(n,k,ext){return 'line-'+(n<10?'0':'')+n+'-take-'+k+'.'+ext};
document.addEventListener('keydown',function(e){var k=e.key;
if(k===' '){playing=!playing;show();tick()}else if(k==='ArrowUp'){speed=Math.min(8,speed+0.25);show()}else if(k==='ArrowDown'){speed=Math.max(0.5,speed-0.25);show()}
else if(k==='ArrowRight'){go(1)}else if(k==='ArrowLeft'){go(-1)}else if(k==='m'||k==='M'){body.classList.toggle('mirror')}else if(k==='r'||k==='R'){toggleRec()}else if(k==='s'||k==='S'){saveList()}else return;e.preventDefault()});
lines.forEach(function(l,i){l.addEventListener('click',function(){cur=i;show();tick()})});
show()})();`;

export function buildPage(beats, { speed = 2.5, mirror = false, title = 'script' } = {}) {
  const lines = spoken(beats).map(x => ({ n: x.n, text: x.text }));
  const body = beats.map(b => `<div class="beat">${b.map(x => x.kind === 'stage' ? `<p class="stage">${esc(x.text)}</p>`
    : `<p class="line" data-n="${x.n}" data-text="${esc(x.text)}"><span class="n">${x.n}</span>${esc(x.text)}</p><div class="takes" data-n="${x.n}"></div>`).join('')}</div>`).join('\n');
  const cfg = JSON.stringify({ speed, mirror, script: title, lines }).replace(/</g, '\\u003c');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Prompter: ${esc(title)}</title><style>${CSS}</style></head><body>
<div id="bar"><b>Prompter</b><span>line <b id="lineno"></b></span><span><b id="speed"></b> words/s</span><span id="state"></span><span id="rec">REC</span><span id="msg"></span></div>
<div id="scroll"><div id="text">
${body}
</div></div><video id="cam" autoplay muted playsinline></video>
<div id="help">space play/pause, up/down speed, left/right line, M mirror, R record a take of this line, S save the takes list</div>
<script type="application/json" id="cfg">${cfg}</script>
<script>${JS}</script></body></html>
`;
}

export function make(scriptFile, { out, speed = 2.5, mirror = false } = {}) {
  if (!fs.existsSync(scriptFile) || !fs.statSync(scriptFile).isFile()) throw new Use(`The script file was not found: ${scriptFile}`);
  const beats = parseScript(fs.readFileSync(scriptFile, 'utf8')), lines = spoken(beats);
  if (!lines.length) throw new Use('The script has no lines to say: write each spoken line on its own line (or start it with SAY:)');
  const dir = path.resolve(out || path.dirname(path.resolve(scriptFile))); fs.mkdirSync(dir, { recursive: true });
  const title = path.basename(scriptFile), page = path.join(dir, 'prompter.html'), tj = path.join(dir, 'takes.json');
  fs.writeFileSync(page, buildPage(beats, { speed, mirror, title }));
  fs.writeFileSync(tj, JSON.stringify({ script: title, lines: lines.map(x => ({ n: x.n, text: x.text, takes: [] })) }, null, 2) + '\n');
  return { page, takes: tj, lines: lines.length, beats: beats.length };
}

function selfTest() {
  const ok = (t, c) => { if (!c) throw new Use('prompter self-check failed: ' + t) };
  const b = parseScript('OPEN on the porch\nSAY: First line here.\nSAY: Second <line> & more.\n\n(pause)\nSAY: Third.\n');
  ok('beats', b.length === 2 && spoken(b).length === 3 && spoken(b)[2].n === 3 && b[0][0].kind === 'stage');
  const plain = parseScript('Hello there.\n[look left]\nAnd again.');
  ok('plain script', spoken(plain).length === 2 && plain[0][1].kind === 'stage');
  ok('names', takeName(3, 2) === 'line-03-take-2.webm');
  const page = buildPage(b, { speed: 2.5 });
  ok('escaped', page.includes('Second &lt;line&gt; &amp; more.') && !page.includes('<line>'));
  ok('offline', !/https?:\/\//i.test(page));
  const js = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  ok('script found', js.length === 1); new Function(js[0][1]);
  JSON.parse(/<script type="application\/json" id="cfg">([\s\S]*?)<\/script>/.exec(page)[1]);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'prompter ')), f = path.join(tmp, 's.txt');
  fs.writeFileSync(f, 'SAY: One.\n\nSAY: Two.\n'); const r = make(f, { out: path.join(tmp, 'o') });
  ok('files', fs.existsSync(r.page) && JSON.parse(fs.readFileSync(r.takes, 'utf8')).lines[1].text === 'Two.');
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('prompter self-check passed');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try {
    const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined };
    const pos = a.filter((x, i) => !x.startsWith('--') && !['--out', '--speed'].includes(a[i - 1]));
    if (pos[0] === 'test') selfTest();
    else {
      if (!pos[0]) throw new Use('node scripts/prompter.mjs <script.txt> [--out <folder>] [--speed 2.5] [--mirror]');
      const speed = opt('--speed') === undefined ? 2.5 : Number(opt('--speed'));
      if (!(speed >= 0.5 && speed <= 8)) throw new Use('--speed is words per second, between 0.5 and 8 (2.5 is a calm talking pace)');
      const r = make(pos[0], { out: opt('--out'), speed, mirror: a.includes('--mirror') });
      console.log(`Prompter page: ${r.page}\n${r.lines} lines in ${r.beats} beats; takes list: ${r.takes}\nOpen the page in Chrome or Edge beside the lens. Keys: space play/pause, up/down speed, R record a take of the current line.`);
    }
  } catch (e) {
    if (!(e instanceof Use)) throw e;
    console.error(e.message); process.exit(e.exit);
  }
}
