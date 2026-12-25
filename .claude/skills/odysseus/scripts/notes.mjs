#!/usr/bin/env node
// Review notes at exact times: what the maker, a client or a teammate says about a cut ("0:42 the map moves too fast"),
// kept as a to-do list in the project. A stop is not approved while a note is still open.
//   node scripts/notes.mjs <project> add "0:42 the map moves too fast" [--by client]
//   node scripts/notes.mjs <project>                 the open notes, in time order (the editor's to-do list)
//   node scripts/notes.mjs <project> done 3 [--how "slowed the push to 2 s"]
//   node scripts/notes.mjs <project> --all           every note, done ones too
//   node scripts/notes.mjs <project> page script.txt [--out script-notes.html]
//        the script, brief or any text as a page: click a line, say what to change (or cut it, or keep it), then "Copy my notes".
//        Works offline from a file, sends nothing. Send the page to a client: their notes come back as one block of text
//   node scripts/notes.mjs <project> import notes.txt [--by client]     that block becomes open notes, each tied to its line by its own words,
//        so a line that moved is still found. The words of a line that is gone are shown, never guessed at
//        Ideas from human-review, open-plan-annotator and md-redline (MIT), written fresh.
//   node scripts/notes.mjs <project> page edit/cut.mp4 [--by client] [--port 0] [--timeout 1800] [--open yes]
//        a review page on this computer only: stop the film, mark the picture (pin, box, arrow or pencil), say what is wrong.
//        Each note is saved with its time, where the mark is, and notes/note-N.jpg (that frame with the mark drawn on it),
//        so the agent looks at the same spot. Done notes show on the page with what was changed.
//   node scripts/notes.mjs test
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';

// "0:42", "1:02:05" or "42s" at the start of a note, in seconds; null when the note has no time
export const timeOf = s => { const m = s.match(/^\s*(?:(\d+):)?(\d+):(\d{2})(?:\.\d+)?\b|^\s*(\d+(?:\.\d+)?)\s*s\b/); return !m ? null : m[4] ? +m[4] : (+(m[1] || 0)) * 3600 + +m[2] * 60 + +m[3]; };
export const open = p => (p.notes || []).filter(n => !n.done);

export const textPage = (name, text) => `<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Notes on ${esc(name)}</title><style>
:root{color-scheme:light dark}body{font:17px/1.55 system-ui,sans-serif;max-width:760px;margin:0 auto;padding:28px 16px 120px}h1{font-size:22px}.l{display:grid;grid-template-columns:38px 1fr;gap:8px;width:100%;text-align:left;font:inherit;color:inherit;background:none;border:0;border-radius:6px;padding:5px 6px;cursor:pointer}.l:hover,.l:focus-visible{background:#8882}.l i{font-style:normal;opacity:.55;font-size:13px;padding-top:3px}.l.has{background:#d9a54133}
.n{margin:4px 0 12px 46px;display:grid;gap:8px}.n[hidden]{display:none}textarea{font:inherit;width:100%;box-sizing:border-box;padding:8px;min-height:64px}label{margin-right:14px}footer{position:fixed;inset:auto 0 0 0;padding:12px 16px;background:Canvas;border-top:1px solid #8886;display:flex;gap:14px;align-items:center;justify-content:center}footer button{font:inherit;font-weight:600;min-height:44px;padding:0 18px}</style>
<h1>${esc(name)}</h1><p>Click a line to say what should change. When you are done, press "Copy my notes" and paste them into your reply.</p>
${text.split(/\r?\n/).map((l, i) => l.trim() ? `<button class="l" data-n="${i + 1}" aria-expanded="false"><i>${i + 1}</i><span>${esc(l)}</span></button><div class="n" hidden><div><label><input type="radio" name="k${i + 1}" value="change" checked> change</label><label><input type="radio" name="k${i + 1}" value="cut"> cut this line</label><label><input type="radio" name="k${i + 1}" value="keep"> I love it, keep</label></div><textarea aria-label="Your note on line ${i + 1}" placeholder="What should change?"></textarea></div>` : '').join('\n')}
<footer><span id="c">No notes yet</span><button id="b">Copy my notes</button></footer><script>
const L=[...document.querySelectorAll('.l')],val=b=>{const d=b.nextElementSibling;return{k:d.querySelector('input:checked').value,t:d.querySelector('textarea').value.replace(/\\s+/g,' ').trim()}},on=()=>L.filter(b=>{const v=val(b);return v.t||v.k!=='change'}),say=()=>{const n=on().length;L.forEach(b=>b.classList.toggle('has',on().includes(b)));c.textContent=n?n+(n>1?' notes':' note'):'No notes yet'};
L.forEach(b=>b.onclick=()=>{const d=b.nextElementSibling;d.hidden=!d.hidden;b.setAttribute('aria-expanded',!d.hidden);if(!d.hidden)d.querySelector('textarea').focus()});document.oninput=say;
b.onclick=async()=>{const t='NOTES ON '+${JSON.stringify(name).replace(/</g, '\\u003c')}+'\\n'+on().map(b=>{const v=val(b);return '[line '+b.dataset.n+'] '+v.k+' | "'+b.querySelector('span').textContent.trim()+'" | '+v.t}).join('\\n')+'\\n';try{await navigator.clipboard.writeText(t);c.textContent='Copied. Paste it into your reply.'}catch{const a=document.createElement('textarea');a.value=t;a.rows=8;document.body.append(a);a.select();c.textContent='Copy the text at the bottom of the page.'}};
</script>
`;
export function readNotes(block, text = '') {
  const flat = s => s.replace(/\s+/g, ' ').trim().toLowerCase(), L = text.split(/\r?\n/).map(flat), file = (/^NOTES ON (.+)$/m.exec(block) || [])[1]?.trim() || '';
  return { file, notes: [...block.matchAll(/^\[line (\d+)\] (change|cut|keep) \| "(.*)" \| ?(.*)$/gm)].map(([, n, k, q, t]) => { let line = +n; if (text && L[line - 1] !== flat(q)) { const hits = L.map((l, i) => l === flat(q) ? i + 1 : 0).filter(Boolean); line = hits.sort((a, b) => Math.abs(a - n) - Math.abs(b - n))[0] || null } return { line, k, quote: q, note: t.trim() || (k === 'cut' ? 'cut this line' : k === 'keep' ? 'keep this line as it is' : 'change this line') } }) };
}
// ---- notes made on the picture (ideas: motlab, framejam, CutLog, decks; own code). A mark is a time, a tool and points as
// fractions of the frame (0 to 1), so it means the same place at any size.
const KIND = ['pin', 'box', 'arrow', 'pencil'], pc = v => Math.round(v * 100) + ' %';
export function cleanMark(b) {
  const t = +b?.t, text = String(b?.text ?? '').trim().slice(0, 2000);
  if (!Number.isFinite(t) || t < 0 || !KIND.includes(b.kind) || !text || !Array.isArray(b.pts)) return null;
  let pts = b.pts.map(p => Array.isArray(p) ? [+p[0], +p[1]] : [NaN, NaN]);
  if (!pts.length || pts.some(([x, y]) => !(x >= 0 && x <= 1 && y >= 0 && y <= 1))) return null;
  if (b.kind === 'pin') pts = pts.slice(0, 1); else if (pts.length < 2) return null;
  if (b.kind === 'box' || b.kind === 'arrow') pts = [pts[0], pts[pts.length - 1]];
  if (pts.length > 120) { const all = pts; pts = Array.from({ length: 120 }, (_, i) => all[Math.min(all.length - 1, Math.round(i * all.length / 119))]); }
  return { t: Math.round(t * 1000) / 1000, kind: b.kind, pts: pts.map(([x, y]) => [Math.round(x * 1e4) / 1e4, Math.round(y * 1e4) / 1e4]), text };
}
export const where = m => { const P = ([x, y]) => pc(x) + ', ' + pc(y), a = m.pts[0], z = m.pts[m.pts.length - 1]; return m.kind === 'pin' ? 'pin at ' + P(a) : m.kind === 'box' ? 'box from ' + P(a) + ' to ' + P(z) : m.kind === 'arrow' ? 'arrow from ' + P(a) + ' pointing at ' + P(z) : 'line drawn from ' + P(a) + ' to ' + P(z); };
// the mark as ffmpeg drawbox filters on a W x H frame: a pin is a ring with a dot, a box its outline, an arrow or a pencil line a row of dots
export function markFilter(m, W, H) {
  const px = ([x, y]) => [Math.round(x * W), Math.round(y * H)], th = Math.max(3, Math.round(Math.min(W, H) / 120));
  const box = (x, y, w, h, t = 'fill', c = 'red') => 'drawbox=x=' + Math.max(0, x) + ':y=' + Math.max(0, y) + ':w=' + Math.max(1, w) + ':h=' + Math.max(1, h) + ':color=' + c + '@0.95:t=' + t;
  if (m.kind === 'pin') { const [x, y] = px(m.pts[0]), r = th * 5; return [box(x - r, y - r, 2 * r, 2 * r, th), box(x - th, y - th, 2 * th, 2 * th, 'fill', 'yellow')].join(','); }
  if (m.kind === 'box') { const a = px(m.pts[0]), b = px(m.pts[1]); return box(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), th); }
  const out = []; for (let i = 1; i < m.pts.length; i++) { const [x0, y0] = px(m.pts[i - 1]), [x1, y1] = px(m.pts[i]), n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (th * 1.5))); for (let k = 0; k <= n; k++) out.push([Math.round(x0 + (x1 - x0) * k / n), Math.round(y0 + (y1 - y0) * k / n)]); }
  const step = Math.max(1, Math.ceil(out.length / 150)), d = out.filter((_, i) => i % step === 0 || i === out.length - 1).map(([x, y]) => box(x - (th >> 1), y - (th >> 1), th, th));
  if (m.kind === 'arrow') { const [x, y] = px(m.pts[m.pts.length - 1]); d.push(box(x - 2 * th, y - 2 * th, 4 * th, 4 * th, 'fill', 'yellow')); }
  return d.join(',');
}
// "bytes=a-b" of a file of that size: { a, b }, null when it starts past the end, undefined when the whole file is asked for
export function range(h, size) { if (!h) return undefined; const m = String(h).match(/^bytes=(\d*)-(\d*)$/); if (!m || (!m[1] && !m[2])) return undefined; const a = m[1] ? +m[1] : Math.max(0, size - +m[2]), b = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1; return a >= size || a > b ? null : { a, b }; }
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clock = s => s === null || s === undefined ? '--:--' : Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
// the review page: the film, a drawing layer over it, four tools, a note box. No outside links; works offline.
export function notesPage({ title = 'Review', notes = [] }) {
  const li = n => '<li' + (n.done ? ' class="done"' : '') + '><b>' + esc(n.n) + '.</b> ' + esc(clock(n.at)) + ' ' + esc(n.note) + ' <i>(' + esc(n.by || 'maker') + ')</i>' + (n.mark ? ' <span>[' + esc(where(n.mark)) + ']</span>' : '') + (n.done ? ' <em>Done ' + esc(n.done) + (n.how ? ': ' + esc(n.how) : '') + '</em>' : '') + '</li>';
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(title) + '</title><style>' +
'body{margin:0;font:16px/1.4 system-ui,sans-serif;background:#f4efe6;color:#1d1d1b}main{max-width:1100px;margin:auto;padding:20px}h1{font-size:22px;margin:0 0 4px}p{margin:0 0 12px;color:#555}' +
'#stage{position:relative;display:inline-block;background:#111;line-height:0;max-width:100%}#v{max-width:100%;max-height:70vh;display:block}#ov{position:absolute;left:0;top:0;width:100%;height:100%;cursor:crosshair;touch-action:none}' +
'.row{display:flex;gap:8px;align-items:center;margin:10px 0;flex-wrap:wrap}#seek{flex:1;min-width:200px}button,label.t{font:inherit;padding:8px 14px;background:#fff;border:1px solid #999;border-radius:6px;cursor:pointer}' +
'label.t:has(input:checked){background:#1d1d1b;color:#fff}label.t input{display:none}#add,#fin{background:#1d1d1b;color:#fff;border:0}textarea{width:100%;box-sizing:border-box;min-height:60px;font:inherit}' +
'ol{list-style:none;padding:0}li{background:#fff;border:1px solid #ddd;border-radius:6px;padding:8px 10px;margin:6px 0}li.done{opacity:.6}li span{color:#a22}li em{color:#262;font-style:normal}' +
'</style></head><body><main><h1>' + esc(title) + '</h1><p>Stop the film where something is wrong, pick a tool, mark the picture, say what is wrong, then Add note. Finish when you are done.</p>' +
'<div id="stage"><video id="v" src="/film" muted playsinline preload="auto"></video><canvas id="ov"></canvas></div>' +
'<div class="row"><button id="play">Play</button><button id="back">&minus; frame</button><button id="fwd">+ frame</button><input id="seek" type="range" min="0" max="1000" value="0"><b id="tm">0:00.00</b></div>' +
'<div class="row">' + KIND.map((k, i) => '<label class="t"><input type="radio" name="tool" value="' + k + '"' + (i ? '' : ' checked') + '> ' + k[0].toUpperCase() + k.slice(1) + '</label>').join('') + '<button id="clear">Clear mark</button></div>' +
'<textarea id="txt" placeholder="What is wrong here?"></textarea><div class="row"><button id="add">Add note</button><button id="fin">Finish</button><span id="msg"></span></div><ol id="list">' + notes.map(li).join('') + '</ol></main><script>' +
'const v=document.getElementById("v"),c=document.getElementById("ov"),g=c.getContext("2d"),$=i=>document.getElementById(i);let pts=[],down=false;' +
'const tool=()=>document.querySelector("input[name=tool]:checked").value,fmt=t=>Math.floor(t/60)+":"+(t%60).toFixed(2).padStart(5,"0");' +
'function draw(){c.width=c.clientWidth;c.height=c.clientHeight;g.clearRect(0,0,c.width,c.height);if(!pts.length)return;g.strokeStyle="#f22";g.fillStyle="#fd0";g.lineWidth=3;const P=p=>[p[0]*c.width,p[1]*c.height],k=tool(),a=P(pts[0]),z=P(pts[pts.length-1]);' +
'if(k==="pin"){g.beginPath();g.arc(a[0],a[1],14,0,7);g.stroke();g.beginPath();g.arc(a[0],a[1],4,0,7);g.fill()}else if(k==="box"){g.strokeRect(Math.min(a[0],z[0]),Math.min(a[1],z[1]),Math.abs(z[0]-a[0]),Math.abs(z[1]-a[1]))}' +
'else{g.beginPath();(k==="arrow"?[pts[0],pts[pts.length-1]]:pts).forEach((p,i)=>{const q=P(p);i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])});g.stroke();if(k==="arrow"){g.beginPath();g.arc(z[0],z[1],7,0,7);g.fill()}}}' +
'const at=e=>{const r=c.getBoundingClientRect();return[Math.min(1,Math.max(0,(e.clientX-r.left)/r.width)),Math.min(1,Math.max(0,(e.clientY-r.top)/r.height))]};' +
'c.onpointerdown=e=>{v.pause();down=true;pts=[at(e)];c.setPointerCapture(e.pointerId);draw()};c.onpointermove=e=>{if(!down||tool()==="pin")return;const p=at(e);if(tool()==="pencil")pts.push(p);else pts[1]=p;draw()};c.onpointerup=()=>{down=false};' +
'$("play").onclick=()=>v.paused?v.play():v.pause();$("back").onclick=()=>{v.pause();v.currentTime=Math.max(0,v.currentTime-1/30)};$("fwd").onclick=()=>{v.pause();v.currentTime+=1/30};' +
'$("seek").oninput=e=>{v.pause();v.currentTime=(v.duration||0)*e.target.value/1000};v.ontimeupdate=()=>{$("tm").textContent=fmt(v.currentTime);if(v.duration)$("seek").value=1000*v.currentTime/v.duration};' +
'$("clear").onclick=()=>{pts=[];draw()};document.querySelectorAll("input[name=tool]").forEach(r=>r.onchange=()=>{pts=[];draw()});window.onresize=draw;' +
'async function post(u,b){const r=await fetch(u,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)});return{ok:r.ok,text:await r.text()}}' +
'$("add").onclick=async()=>{const m=$("msg"),text=$("txt").value.trim();if(!pts.length){m.textContent="Mark the picture first.";return}if(!text){m.textContent="Say what is wrong.";return}' +
'$("add").disabled=true;m.textContent="Saving...";const t=v.currentTime,kind=tool(),mine=pts;pts=[];$("txt").value="";try{const r=await post("/note",{t,kind,pts:mine,text});$("add").disabled=false;if(!r.ok){m.textContent="Not saved: "+r.text;pts=mine;$("txt").value=text;draw();return}const j=JSON.parse(r.text),li=document.createElement("li");li.textContent=j.n+". "+fmt(t)+" "+text+" ["+j.where+"]";$("list").appendChild(li);draw();m.textContent="Note "+j.n+" saved."}catch(e){$("add").disabled=false;m.textContent="Not saved: the review page has stopped."}};' +
'$("fin").onclick=async()=>{try{await post("/finish",{});$("msg").textContent="Sent. You can close this page.";$("add").disabled=$("fin").disabled=true}catch(e){$("msg").textContent="The review page has already stopped."}};' +
'</script></body></html>';
}
const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
if (pos[0] === 'test') {
  const ok = (c, t) => { if (!c) { console.error('FAIL ' + t); process.exit(1); } };
  ok(timeOf('0:42 too fast') === 42 && timeOf('1:02:05 x') === 3725 && timeOf('42s x') === 42 && timeOf('the music is loud') === null, 'reads times');
  ok(open({ notes: [{ done: '2026-12-07' }, {}] }).length === 1, 'counts open notes');
  const doc = 'HOOK\nA tank burst.\nIt killed 21 people.\n<b>The end</b>\n', tp = textPage('script.txt', doc);
  ok(/data-n="3"/.test(tp) && !/<b>The end/.test(tp) && /Copy my notes/.test(tp), 'the page numbers each line and shows text as text');
  const block = 'NOTES ON script.txt\n[line 2] change | "A tank burst." | say when it happened\n[line 3] cut | "It killed 21 people." | \n[line 9] change | "A line long gone." | faster\nnot a note\n', got = readNotes(block, 'Boston, 1919.\n' + doc);
  ok(got.file === 'script.txt' && got.notes.length === 3 && got.notes[0].line === 3 && got.notes[1].line === 4 && got.notes[1].note === 'cut this line' && got.notes[2].line === null, 'notes find their line by its words after it moved, and say when it is gone: ' + JSON.stringify(got));
  // marks on the frame: where the maker clicked or drew, as fractions of the picture
  const good = cleanMark({ t: 4.25, kind: 'box', pts: [[0.2, 0.3], [0.6, 0.7]], text: ' the logo is cut off ' });
  ok(good && good.t === 4.25 && good.kind === 'box' && good.text === 'the logo is cut off' && good.pts.length === 2, 'good case: a box with a note is taken as it is');
  ok(cleanMark({ t: 1, kind: 'pin', pts: [[1.4, 0.5]], text: 'x' }) === null && cleanMark({ t: 1, kind: 'pin', pts: [[0.5, -0.1]], text: 'x' }) === null, 'planted fault: a mark outside the picture is refused');
  ok(cleanMark({ t: 1, kind: 'lasso', pts: [[0.5, 0.5]], text: 'x' }) === null && cleanMark({ t: -3, kind: 'pin', pts: [[0.5, 0.5]], text: 'x' }) === null && cleanMark({ t: 1, kind: 'pin', pts: [[0.5, 0.5]], text: '  ' }) === null && cleanMark({ t: 1, kind: 'box', pts: [[0.5, 0.5]], text: 'x' }) === null, 'planted fault: an unknown tool, a time before zero, an empty note and a box with one corner are refused');
  ok(cleanMark({ t: 1, kind: 'pencil', pts: Array.from({ length: 900 }, (_, i) => [i / 900, 0.5]), text: 'x' }).pts.length <= 120, 'a long pencil line is thinned, not refused');
  const fb = markFilter({ kind: 'box', pts: [[0.25, 0.25], [0.75, 0.5]] }, 1000, 400), fp = markFilter({ kind: 'pin', pts: [[0.5, 0.5]] }, 1000, 400), fa = markFilter({ kind: 'arrow', pts: [[0.1, 0.1], [0.5, 0.1]] }, 1000, 400);
  ok(/drawbox=x=250:y=100:w=500:h=100:/.test(fb), 'a box lands on its corners in pixels');
  ok(/drawbox=x=4\d\d:y=1\d\d:/.test(fp) && fp.split('drawbox').length >= 3, 'a pin is drawn where it was clicked');
  ok(fa.split('drawbox').length > 20 && fa.split('drawbox').length < 200 && /x=4[89]\d|x=50\d/.test(fa), 'an arrow is a row of dots that ends at its tip');
  ok(where({ kind: 'box', pts: [[0.2, 0.3], [0.6, 0.7]] }) === 'box from 20 %, 30 % to 60 %, 70 %' && where({ kind: 'pin', pts: [[0.5, 0.25]] }) === 'pin at 50 %, 25 %', 'the place is said in words for the agent');
  const pg = notesPage({ title: 'cut <1>', seconds: 8, notes: [{ n: 1, at: 2, note: '<b>x</b>', by: 'maker' }] });
  ok(!/https?:\/\//i.test(pg) && !/<script[^>]+src=/i.test(pg) && !/<link/i.test(pg) && /cut &lt;1&gt;/.test(pg) && !/<b>x<\/b>/.test(pg), 'the page has no outside links and escapes what it shows');
  const rg = range('bytes=100-199', 1000), r2 = range('bytes=900-', 1000);
  ok(rg.a === 100 && rg.b === 199 && r2.a === 900 && r2.b === 999 && range('bytes=5000-', 1000) === null && range(undefined, 1000) === undefined, 'the film is served in the pieces the player asks for');
  console.log('notes self-test: ok'); process.exit(0);
}
const d = pos[0], f = d && path.join(d, 'project.json');
if (!f || !fs.existsSync(f)) { console.error('node scripts/notes.mjs <project folder> [add "0:42 note" | done N | --all]'); process.exit(1); }
const p = JSON.parse(fs.readFileSync(f, 'utf8')), save = () => fs.writeFileSync(f, JSON.stringify(p, null, 2) + '\n'), today = new Date().toISOString().slice(0, 10);
const FILM = /\.(mp4|webm|mov|m4v)$/i; // page: a film is reviewed on the picture, any text line by line
if (pos[1] === 'page' && (FILM.test(pos[2] || '') || !/\.(txt|md|csv|json|srt|vtt|fountain)$/i.test(pos[2] || ''))) {
  const film = pos[2] && path.resolve(pos[2]); if (!film || !fs.existsSync(film) || !/\.(mp4|webm|mov|m4v)$/i.test(film)) { console.error('Say which film to review: notes.mjs ' + d + ' page edit/cut.mp4 [--by client] [--port 0] [--timeout 1800] [--open yes], or which text: page script.txt'); process.exit(1); }
  const port = Number(o.port ?? 0), timeout = Number(o.timeout ?? 1800), by = o.by && o.by !== true ? String(o.by) : 'maker', size = fs.statSync(film).size;
  if (!Number.isInteger(port) || port < 0 || port > 65535 || !(timeout > 0)) { console.error('--port is a whole number from 0 to 65535 (0 = any free one) and --timeout a number of seconds above 0.'); process.exit(1); }
  const dim = (spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', film], { encoding: 'utf8' }).stdout || '').trim().split(',').map(Number);
  let added = 0, finished = false;
  const srv = http.createServer((req, res) => {
    const send = (code, body, type = 'text/plain; charset=utf-8') => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); res.end(body); };
    const url = (req.url || '/').split('?')[0], me = srv.address().port;
    if (req.method === 'GET' && (url === '/' || url === '/index.html')) return send(200, notesPage({ title: 'Review: ' + path.basename(film), notes: JSON.parse(fs.readFileSync(f, 'utf8')).notes || [] }), 'text/html; charset=utf-8');
    if (req.method === 'GET' && url === '/film') { // only this one file, in the pieces the player asks for
      const r = range(req.headers.range, size), type = /\.webm$/i.test(film) ? 'video/webm' : 'video/mp4';
      if (r === null) { res.writeHead(416, { 'content-range': 'bytes */' + size }); return res.end(); }
      res.writeHead(r ? 206 : 200, { 'content-type': type, 'accept-ranges': 'bytes', 'content-length': r ? r.b - r.a + 1 : size, ...(r ? { 'content-range': 'bytes ' + r.a + '-' + r.b + '/' + size } : {}), 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
      return fs.createReadStream(film, r ? { start: r.a, end: r.b } : {}).pipe(res);
    }
    if (req.method === 'POST' && (url === '/note' || url === '/finish')) {
      const origin = req.headers.origin; if (origin && origin !== 'http://127.0.0.1:' + me && origin !== 'http://localhost:' + me) return send(403, 'refused: from another site');
      if (!/application\/json/.test(req.headers['content-type'] || '')) return send(415, 'send JSON');
      let body = ''; req.on('data', c => { body += c; if (body.length > 2e5) req.destroy(); });
      req.on('end', () => {
        if (url === '/finish') { finished = true; send(200, 'ok'); console.log(added + ' note' + (added === 1 ? '' : 's') + ' added on the picture. Read them: node scripts/notes.mjs ' + d); srv.close(); return setTimeout(() => process.exit(0), 100); }
        let m; try { m = cleanMark(JSON.parse(body)); } catch { m = null; }
        if (!m) return send(400, 'the mark was not understood: a time, a tool, a place inside the picture and a note are needed');
        const P = JSON.parse(fs.readFileSync(f, 'utf8')), n = (P.notes || []).length + 1, pic = path.join('notes', 'note-' + n + '.jpg'); // read again: the agent may have closed a note meanwhile
        fs.mkdirSync(path.join(d, 'notes'), { recursive: true });
        const made = dim[0] > 0 && spawnSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(m.t), '-i', film, '-frames:v', '1', '-vf', markFilter(m, dim[0], dim[1]), '-q:v', '3', path.join(d, pic)], { encoding: 'utf8' }).status === 0;
        P.notes = [...(P.notes || []), { n, at: m.t, note: m.text, by, date: today, mark: { kind: m.kind, pts: m.pts }, film: path.basename(film), ...(made ? { picture: pic.replace(/\\/g, '/') } : {}) }];
        fs.writeFileSync(f, JSON.stringify(P, null, 2) + '\n'); added++;
        console.log('Note ' + n + ' at ' + clock(m.t) + ' (' + where(m) + '): ' + m.text + (made ? ' -> ' + path.join(d, pic) : ' (the marked picture could not be made: is ffmpeg installed?)'));
        send(200, JSON.stringify({ n, where: where(m) }), 'application/json');
      });
      return;
    }
    send(404, 'not found');
  });
  srv.on('error', e => { console.error(e.code === 'EADDRINUSE' ? 'Port ' + port + ' is in use: use --port 0 for any free port.' : 'The review page could not start: ' + e.message); process.exit(2); });
  srv.listen(port, '127.0.0.1', () => { const url = 'http://127.0.0.1:' + srv.address().port + '/'; console.log('Open ' + url + ' to mark notes on ' + path.basename(film) + ' (this computer only; waiting up to ' + timeout + ' s, or until Finish).');
    if (/^(yes|true|1)$/i.test(o.open || '')) { const [c, a] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]]; try { spawn(c, a, { detached: true, stdio: 'ignore', windowsVerbatimArguments: process.platform === 'win32' }).unref(); } catch {} } });
  setTimeout(() => { if (!finished) { console.log('The review page closed after ' + timeout + ' s with ' + added + ' note' + (added === 1 ? '' : 's') + ' added.'); process.exit(added ? 0 : 2); } }, timeout * 1000);
} else
if (pos[1] === 'add') {
  const text = pos.slice(2).join(' ').trim(); if (!text) { console.error('Say the note: add "0:42 the map moves too fast"'); process.exit(1); }
  const n = (p.notes || []).length + 1; p.notes = [...(p.notes || []), { n, at: timeOf(text), note: text, by: o.by && o.by !== true ? String(o.by) : 'maker', date: today }]; save();
  console.log(`Note ${n} added${timeOf(text) === null ? ' (no time given: ask where in the film, if it is about one moment)' : ' at ' + clock(timeOf(text))}. ${open(p).length} open.`); process.exit(0);
}
else if (pos[1] === 'page') { // a text (a film has its own page above)
  const t = pos[2] && [pos[2], path.join(d, pos[2])].find(x => fs.existsSync(x)); if (!t) { console.error('Which file? notes.mjs <project> page script.txt'); process.exit(1); }
  const out = o.out && o.out !== true ? String(o.out) : path.join(d, path.basename(t).replace(/\.\w+$/, '') + '-notes.html'); fs.writeFileSync(out, textPage(path.basename(t), fs.readFileSync(t, 'utf8'))); console.log(`Wrote ${out}. Open it, click a line, write, then "Copy my notes". Bring them in: notes.mjs ${d} import <the pasted text in a file>`); process.exit(0);
}
else if (pos[1] === 'import') {
  if (!pos[2] || !fs.existsSync(pos[2])) { console.error('Which file? notes.mjs <project> import notes.txt'); process.exit(1); } const block = fs.readFileSync(pos[2], 'utf8'), name = readNotes(block).file, src = name && path.join(d, path.basename(name)), got = readNotes(block, src && fs.existsSync(src) ? fs.readFileSync(src, 'utf8') : '');
  if (!got.notes.length) { console.error('No notes in it. A note looks like: [line 12] change | "the line" | what to change'); process.exit(1); } let n = (p.notes || []).length, add = 0; p.notes = p.notes || [];
  for (const x of got.notes) { const note = `${name}${x.line ? ':' + x.line : ' (this line is gone)'} "${x.quote.slice(0, 80)}": ${x.note}`; if (p.notes.some(q => q.note === note)) continue; p.notes.push({ n: ++n, at: null, note, by: o.by && o.by !== true ? String(o.by) : 'maker', date: today, ...(x.k === 'keep' ? { done: today, how: 'kept' } : {}) }); add++; } save();
  console.log(`${add} notes added, ${got.notes.filter(x => !x.line).length} on lines that are gone. ${open(p).length} open: node scripts/notes.mjs ${d}`); process.exit(0);
}
else if (pos[1] === 'done') {
  const x = (p.notes || []).find(n => n.n === +pos[2]); if (!x) { console.error(`No note ${pos[2]}.`); process.exit(1); }
  x.done = today; if (o.how && o.how !== true) x.how = String(o.how); save(); console.log(`Note ${x.n} done. ${open(p).length} open.`); process.exit(0);
}
else {
const L = (o.all ? p.notes || [] : open(p)).slice().sort((a, b) => (a.at ?? 1e9) - (b.at ?? 1e9));
console.log(L.length ? L.map(n => `${String(n.n).padStart(3)}. ${clock(n.at)}  ${n.note.replace(/^\s*(\d+:)?\d+:\d{2}(\.\d+)?\s*|^\s*\d+(\.\d+)?\s*s\s+/, '')}  (${n.by})${n.mark ? `  [${where(n.mark)}${n.picture ? '; look at ' + path.join(d, n.picture) : ''}]` : ''}${n.done ? `  DONE ${n.done}${n.how ? ': ' + n.how : ''}` : ''}`).join('\n') + (o.all ? '' : `\n\nFix each, then: notes.mjs ${d} done <number> --how "what changed". The next stop waits for all of them.`) : 'No open notes.');
}
