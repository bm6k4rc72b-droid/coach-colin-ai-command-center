#!/usr/bin/env node
// Can a viewer read every word? Steps through a film made as a page (film.html) and measures each piece of text where it really sits:
// is it on screen long enough to read, and is it ever cut off by the frame or by its own box?
//   node scripts/textfit.mjs film.html [--size 1080x1920] [--ignore ".caption,#counter"] [--allow 3.2-4.1,9-10]
//        too short   fully visible, longest stretch, for less than max(1.2 s, 0.6 + letters/14 + Chinese, Japanese and Korean characters/5)
//        cut off     over 3 px outside the frame during its longest rest, or over 2 px of it hidden by its own box
//        low contrast  never reaches 3 to 1 against the flat colour behind it (4.5 to 1 for words under 24 px, or bold under 18.66 px, as drawn in this
//                      frame: WCAG's floors). Words over a picture, a drawing or a
//                      gradient, and words with an outline or shadow, are counted as not measured: look at those yourself
//        --size takes several shapes in one run: --size 9:16,16:9 or 1080x1920,1920x1080
//        exit 2 on any; --ignore for captions and counters (captions have their own check), --allow for a meant moment
//   node scripts/textfit.mjs test
// Reads text that is on the page (HTML and SVG). Text painted into a canvas cannot be read here: use ocr.mjs on the finished film.
// Built from: the motionforge skill (MIT), its readcheck and textcheck tools; written again for our page contract, window.film.draw(t).
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { open, findBrowser, fileUrl, sizes } from './browser.mjs';

const CJK = /[぀-ヿ㐀-鿿가-힯]/g;
export const needs = t => { const c = (t.match(CJK) || []).length, l = t.replace(CJK, '').replace(/\s+/g, '').length; return Math.max(1.2, 0.6 + l / 14 + c / 5); };
// every text on the page now: what it says, how visible, whether it is inside the frame and its own box
// cr: contrast of the words against what lies behind their middle, or null (not measured) whenever that is not plainly one flat colour: a picture, drawing or
// gradient behind, something painted over them, a card drawn by ::before/::after, a filter or blend, gradient-filled words, an outline or a shadow
const LOOK = ignore => `(()=>{const W=innerWidth,H=innerHeight,out=[],skip=${JSON.stringify(ignore)};const ids=window.__tf||(window.__tf=new Map());
const rgb=c=>{const m=/^rgba?\\(([\\d.]+), ([\\d.]+), ([\\d.]+)(?:, ([\\d.]+))?\\)$/.exec(c);return m?[+m[1],+m[2],+m[3],m[4]===undefined?1:+m[4]]:null};
const lum=c=>{const v=c.map(x=>{x/=255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4)});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
const all=document.createElement('style');all.textContent='*{pointer-events:auto!important}';
const odd=s=>s.filter!=='none'||s.mixBlendMode!=='normal'||(s.backdropFilter||'none')!=='none'||s.backgroundClip==='text';
const fake=p=>['::before','::after'].some(k=>{const s=getComputedStyle(p,k);return s.content!=='none'&&s.content!=='normal'&&(s.backgroundImage!=='none'||(rgb(s.backgroundColor)||[0,0,0,1])[3]>0)});
const fade=(p,e)=>{let o=1;for(;p&&p!==document.documentElement&&!(e&&p.contains(e));p=p.parentElement)o*=+getComputedStyle(p).opacity;return o};
const paint=(p,e)=>{const s=getComputedStyle(p);if(/^(CANVAS|IMG|VIDEO|PICTURE|OBJECT|EMBED|IFRAME)$/i.test(p.tagName)||s.backgroundImage!=='none'||odd(s)||fake(p))return null;
if(p instanceof SVGElement){if(!p.contains(e))return null;if(p.tagName.toLowerCase()!=='svg')return[0,0,0,0,0]}const c=rgb(s.backgroundColor);return c?[c[0],c[1],c[2],c[3]*fade(p),c[3]*fade(p,e)]:null};
// the page's own colour (CSS: the root's background, or the body's when the root has none, is painted over the whole page whatever size that element is)
const page=()=>{const R=document.documentElement,B=document.body,r=getComputedStyle(R),none=s=>s.backgroundImage==='none'&&!(rgb(s.backgroundColor)||[0,0,0,1])[3],src=!none(r)||!B?R:B,s=getComputedStyle(src);
if(s.backgroundImage!=='none'||odd(r)||fake(R)||(B&&(odd(getComputedStyle(B))||fake(B))))return{src,col:null};const c=rgb(s.backgroundColor);return{src,col:c?c.slice(0,3).map(v=>v*c[3]+255*(1-c[3])):null}};
const behind=(e,b)=>{const x=b.left+b.width/2,y=b.top+b.height/2;if(x<0||y<0||x>=W||y>=H)return null;const all=document.elementsFromPoint(x,y),own=p=>p===e||e.contains(p),at=all.findIndex(own);if(at<0)return null;
for(const p of all.slice(0,at)){const c=paint(p,e);if(!c||c[3]>0)return null}
// the element's own background counts; a child counts only when it is painted behind the words (it comes after them in the list)
const pg=page(),mine=paint(e,e),lay=[];let past=false,open=1;
for(const p of all.slice(at)){if(p===e)past=true;else if(e.contains(p)&&!past)continue;if(p===document.documentElement||p===pg.src)continue;
const c=paint(p,e);if(!c||(p!==e&&e.contains(p)&&c[3]>0&&(!mine||mine[3]>0)))return null;lay.push(c);open*=1-c[3];if(open<.01)break}
// k 3: as seen on screen; k 4: as it lies under the words inside their own faded group (a chip and its words fade together)
const mix=k=>{let col=[0,0,0],left=1;for(const c of lay){const a=c[k]*left;col=col.map((v,i)=>v+c[i]*a);left*=1-c[k];if(left<.01)return col}return pg.col?col.map((v,i)=>v+pg.col[i]*left):null};
const seen=mix(3),under=mix(4);return seen&&under?{seen,under}:null};
const ratio=(e,b,o)=>{const s=getComputedStyle(e),svg=e instanceof SVGElement,f=rgb(svg?s.fill:s.webkitTextFillColor||s.color);if(!f||f[3]<.5||odd(s)||fake(e)||s.textShadow!=='none'||parseFloat(s.webkitTextStrokeWidth)>0||(svg&&s.stroke!=='none'))return null;
const g=behind(e,b);if(!g)return null;const bg=g.seen,a=f[3]*o,fg=bg.map((v,i)=>Math.min(255,Math.max(0,v+(f[i]-g.under[i])*a))),l1=lum(fg),l2=lum(bg);return Math.round((Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05)*100)/100};
document.head.appendChild(all);
for(const e of document.querySelectorAll('body *')){if(/^(SCRIPT|STYLE|NOSCRIPT|TITLE|CANVAS)$/i.test(e.tagName)||(skip&&e.closest(skip)))continue;
const own=[...e.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim());if(!own.length)continue;const text=own.map(n=>n.textContent.trim()).join(' ').replace(/\\s+/g,' ');
const r=document.createRange();r.selectNodeContents(e);const b=r.getBoundingClientRect();if(b.width<1||b.height<1)continue;
let o=1,hid=0;for(let p=e;p&&p!==document.documentElement;p=p.parentElement){const s=getComputedStyle(p);if(s.display==='none'||s.visibility==='hidden'){o=0;break}o*=+s.opacity;
if(/hidden|clip/.test(s.overflowX+s.overflowY)){const q=p.getBoundingClientRect();hid=Math.max(hid,q.left-b.left,b.right-q.right,q.top-b.top,b.bottom-q.bottom)}}
if(o<.5)continue;if(!ids.has(e))ids.set(e,ids.size);const lh=(r.getClientRects()[0]||b).height/1.15;out.push({id:ids.get(e),text,cr:ratio(e,b,o),big:lh>=24||(lh>=18.66&&+getComputedStyle(e).fontWeight>=700),out:Math.max(-b.left,b.right-W,-b.top,b.bottom-H),hid,x:Math.round(b.x),y:Math.round(b.y)})}all.remove();return JSON.stringify(out)})()`;

// samples: [{ t, texts: [{ id, text, out, hid, x, y }] }] every step seconds, to a list of faults
export function judge(samples, step, allow = []) {
  const by = new Map(); samples.forEach((s, i) => s.texts.forEach(x => { const k = x.id + '|' + x.text; (by.get(k) || by.set(k, []).get(k)).push({ i, t: s.t, ...x }); }));
  const runs = l => l.reduce((r, x) => { const last = r.at(-1); last && x.i === last.at(-1).i + 1 ? last.push(x) : r.push([x]); return r; }, []), long = r => r.reduce((a, b) => b.length > a.length ? b : a, []);
  const bad = []; let unmeasured = 0;
  for (const l of by.values()) {
    const text = l[0].text, seen = long(runs(l)), whole = long(runs(l.filter(x => x.out <= 3 && x.hid <= 2))), had = whole.length * step, at = (whole[0] || seen[0]).t;
    if (!/[\p{L}\p{N}]/u.test(text) || allow.some(([a, b]) => at >= a && at <= b)) continue;
    // where it rests: the spot it stays at longest. A text that never rests (a marquee) is judged on reading time alone
    const rest = long(seen.reduce((r, x) => { const p = r.at(-1)?.at(-1); p && Math.hypot(p.x - x.x, p.y - x.y) <= 1 ? r.at(-1).push(x) : r.push([x]); return r; }, [])), m = rest[rest.length >> 1];
    const cut = rest.length * step >= 0.3 && (m.out > 3 || m.hid > 2);
    if (cut) bad.push({ kind: 'cut off', at: m.t, text, why: m.out > 3 ? `${Math.round(m.out)} px outside the frame` : `${Math.round(m.hid)} px hidden by its own box` });
    // contrast at its best moment (a fade passes through pale on its way in); a text never measured is counted, not guessed
    // WCAG's floors: 3 to 1 for large words (24 px up, or bold from 18.66 px), 4.5 to 1 below that, at the size they are drawn in this frame
    const cr = seen.filter(x => x.cr != null).map(x => ({ cr: x.cr, need: x.big ? 3 : 4.5 })), best = cr.reduce((a, x) => !a || x.cr - x.need > a.cr - a.need ? x : a, null); if (!best) unmeasured++;
    else if (best.cr < best.need) bad.push({ kind: 'low contrast', at: seen[0].t, text, why: `${(Math.floor(best.cr * 10) / 10).toFixed(1)} to 1 against what is behind it, needs ${best.need} to 1${best.need > 3 ? ' at this size' : ''}` });
    if (!cut && had < needs(text) - step) bad.push({ kind: 'too short', at, text, why: `readable for ${had.toFixed(1)} s, needs ${needs(text).toFixed(1)} s` });
  }
  return { texts: by.size, unmeasured, bad: bad.sort((a, b) => a.at - b.at) };
}
// step through an open film page and read its texts; render.mjs calls this on the page it is about to render
export async function read(b, { ignore = '', step = 0.1 } = {}) {
  const secs = await b.run('window.film.seconds'), samples = []; if (!(secs > 0)) throw Error('the page has no window.film.seconds');
  for (let t = 0; t < secs - 1e-6; t += step) { await b.run(`Promise.resolve(window.film.draw(${t.toFixed(3)})).then(()=>1)`); samples.push({ t: +t.toFixed(2), texts: JSON.parse(await b.run(LOOK(ignore))) }); }
  return samples;
}
export const shape = s => { const [w, h] = sizes[s] || String(s).split('x').map(Number); if (!(Number.isInteger(w) && Number.isInteger(h) && w >= 16 && h >= 16 && w <= 16384 && h <= 16384)) throw Error(`"${s}" is not a frame size: give a shape (${Object.keys(sizes).join(', ')}) or width x height, e.g. 1080x1920`); return [w, h]; };
export async function textfit(file, { size = '1080x1920', ignore = '', allow = [], step = 0.1 } = {}) {
  const [w, h] = shape(size), b = await open(fileUrl(file), w, h);
  try { return judge(await read(b, { ignore, step }), step, allow); } finally { await b.close(); }
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), o = {}, pos = []; for (let i = 0; i < a.length; i++) a[i].startsWith('--') ? o[a[i].slice(2)] = a[++i] : pos.push(a[i]);
  if (pos[0] === 'test') {
    const ok = (c, t) => { if (!c) { console.error('FAIL ' + t); process.exitCode = 1; } };
    ok(needs('Hi') === 1.2 && Math.abs(needs('a'.repeat(28)) - 2.6) < 1e-9 && Math.abs(needs('漢'.repeat(10)) - 2.6) < 1e-9, 'reading time');
    if (findBrowser()) {
      const d = fs.mkdtempSync(path.join(os.tmpdir(), 'textfit-')), f = path.join(d, 'film.html');
      fs.writeFileSync(f, `<!doctype html><style>body{margin:0}div{position:absolute;white-space:nowrap;font:30px sans-serif}</style><div id=a style="left:20px;top:20px">A title held for long</div><div id=b style="left:20px;top:90px;font-size:12px">This long sentence flashes past far too quickly to read</div><div id=c style="left:330px;top:200px">Runs off the side</div><div style="left:20px;top:300px;width:60px;overflow:hidden">Hidden by its box</div><script>window.film={seconds:4,ready:Promise.resolve(),draw(t){b.style.opacity=t>1&&t<1.8?1:0}}</script>`);
      const r = await textfit(f, { size: '400x700' }), has = (k, t) => r.bad.some(x => x.kind === k && x.text.startsWith(t));
      ok(r.texts === 4, 'four texts read, got ' + r.texts); ok(!r.bad.some(x => x.text.startsWith('A title')), 'a held title passes'); ok(has('too short', 'This long'), 'a flash of text is refused'); ok(has('cut off', 'Runs off'), 'text off the frame is refused'); ok(has('cut off', 'Hidden by'), 'text cut by its box is refused');
      // contrast: grey on white is refused, a dark card laid behind white words passes, words over a drawing or with an outline are counted as not measured
      const g = path.join(d, 'grey.html');
      fs.writeFileSync(g, `<!doctype html><style>body{margin:0;background:#fff}div{position:absolute;white-space:nowrap;font:30px sans-serif}</style><div style="left:20px;top:20px;color:#111">Dark words on white</div><div style="left:20px;top:90px;color:#ccc">Pale words on white</div><div style="left:10px;top:150px;width:380px;height:60px;background:#102030;pointer-events:none"></div><div style="left:20px;top:160px;color:#fff">White words on a card</div><canvas width=380 height=60 style="position:absolute;left:10px;top:230px"></canvas><div style="left:20px;top:240px;color:#fff">Words over a drawing</div><div style="left:20px;top:320px;color:#fff;text-shadow:0 0 4px #000">Outlined words</div><div id=wide style="left:20px;top:400px;color:#111">Fits the wide frame only, not the tall</div><div style="left:20px;top:440px;color:#808080">Big grey words</div><div style="left:20px;top:475px;color:#808080;font-size:14px">Small grey words</div><style>#pc::before{content:"";position:absolute;inset:0;background:#000;z-index:-1}#gr{color:transparent;background:linear-gradient(#000,#333);-webkit-background-clip:text;background-clip:text}</style><div id=pc style="left:420px;top:20px;color:#fff;z-index:1">Card by a pseudo</div><div id=gr style="left:420px;top:90px">Gradient words</div><div style="left:420px;top:160px;color:#fff">Under a curtain</div><div style="left:410px;top:150px;width:280px;height:60px;background:rgba(0,0,0,.4)"></div><svg style="position:absolute;left:420px;top:240px;background:#000" width=260 height=60><text x=10 y=40 fill="#fff" font-size=30>Words in a dark svg</text></svg><div style="left:420px;top:320px;color:#fff;filter:invert(1)">Inverted words</div><script>window.film={seconds:3,ready:Promise.resolve(),draw(){}}</script>`);
      const c = await textfit(g, { size: '700x500' }), low = c.bad.filter(x => x.kind === 'low contrast');
      ok(low.length === 2 && low[0].text.startsWith('Pale words') && /1\.6 to 1.*needs 3 to 1/.test(low[0].why), 'pale words on white are refused, with the ratio: ' + JSON.stringify(c.bad));
      ok(low[1]?.text === 'Small grey words' && /3\.9 to 1.*needs 4\.5 to 1/.test(low[1].why), 'grey at 3.9 to 1 passes at 30 px and is refused at 14 px: ' + JSON.stringify(low));
      ok(c.unmeasured === 6, 'words over a drawing, outlined, on a pseudo-element card, gradient-filled, under a curtain or filtered are counted as not measured (6), got ' + c.unmeasured);
      ok(!c.bad.some(x => /pseudo|Gradient|curtain|dark svg|Inverted/.test(x.text)), 'none of them is refused on a guess, and white words in a dark svg pass: ' + JSON.stringify(c.bad));
      ok(c.bad.length === 2, 'the wide frame holds every line: ' + JSON.stringify(c.bad));
      // every shape in one run: the tall frame cuts the long line the wide one holds
      const q = spawnSync(process.execPath, [fileURLToPath(import.meta.url), g, '--size', '700x500,400x700'], { encoding: 'utf8' }), t = q.stdout + q.stderr;
      ok(q.status === 2 && /700x500: 13 texts read, 2 to fix/.test(t) && /400x700: 13 texts read, [3-9] to fix/.test(t) && /REFUSED 400x700 .*cut off: "Fits the wide/.test(t), 'two shapes in one run, each named: ' + t);
      // the page's own colour: a body with only absolutely placed children is 0 px tall and is never hit, yet the browser paints its colour over the whole page
      const night = async (css, inner) => { const n = path.join(d, 'night.html'); fs.writeFileSync(n, `<!doctype html><style>${css}div{position:absolute;white-space:nowrap;font:40px sans-serif}</style>${inner || '<div style="left:20px;top:20px;color:#fff">White on the page</div><div style="left:20px;top:120px;color:#333">Dark grey on the page</div>'}<script>window.film={seconds:4,ready:Promise.resolve(),draw(){}}</script>`); const r = await textfit(n, { size: '640x360' }); return { ...r, bad: r.bad.filter(x => x.kind === 'low contrast') }; };
      const lows = r => r.bad.map(x => x.text + ' ' + x.why).join(' | ');
      for (const [name, css, inner] of [['a 0 px tall black body', 'body{margin:0;background:#000}'], ['a colour on html', 'html{background:#000}body{margin:0}'], ['a full-height black body', 'html,body{height:100%}body{margin:0;background:#000}'],
        ['a clear full-frame stage on a dark body', 'body{margin:0;background:#101820}', '<div style="inset:0"><div style="left:20px;top:20px;color:#fff">White on the page</div><div style="left:20px;top:120px;color:#333">Dark grey on the page</div></div>']]) {
        const r = await night(css, inner); ok(r.bad.length === 1 && /^Dark grey on the page 1\.[0-9] to 1/.test(lows(r)) && !r.unmeasured, `on ${name}, white words pass and dark grey ones are refused: ` + JSON.stringify(r.bad) + ' not measured ' + r.unmeasured);
      }
      { const r = await night('html,body{height:100%}body{margin:0;background:rgba(0,0,0,.5)}'); ok(!r.bad.length && !r.unmeasured, 'a half see-through body colour is laid over white once, not twice: ' + JSON.stringify(r.bad)); }
      { const r = await night('body{margin:0;background:#000 linear-gradient(#000,#fff)}'); ok(!r.bad.length && r.unmeasured === 2, 'a gradient on the page is not measured, never guessed: ' + JSON.stringify(r.bad) + ' not measured ' + r.unmeasured); }
      { const r = await night('html{background:#fff}body{margin:0;background:#000}'); ok(/^White on the page 1\.0 to 1/.test(lows(r)) && r.bad.length === 1, 'a 0 px body under a white html paints nothing: white words are refused there: ' + JSON.stringify(r.bad)); }
      // words on their own background: a label, chip, button or lower third that carries its colour itself, on a light page and on a dark one
      { const r = await night('html,body{height:100%}body{margin:0;background:#fff}', '<div style="left:20px;top:5px;background:#111;color:#fff">Dark chip</div><button style="position:absolute;left:20px;top:60px;font-size:30px;background:#2563eb;color:#fff">Blue button</button><p style="position:absolute;left:20px;top:95px;font-size:30px"><span style="background:#111;color:#fff">Inline chip</span></p><div style="left:20px;top:180px;background:#111;color:#fff;opacity:.6">Faded chip</div><div style="left:20px;top:240px;color:#fff">Card inside<i style="position:absolute;inset:0;background:#111;z-index:-1"></i></div><div style="left:20px;top:300px;color:#111">Marked <mark style="background:#111;color:#fff">word in it</mark> end</div><div style="left:330px;top:5px;background:#111;color:#fff;background-image:linear-gradient(#111,#222)">Gradient chip</div><div style="left:330px;top:80px;height:0;background:#111;color:#fff">Flat box</div>');
        ok(r.texts === 9 && r.unmeasured === 2 && !r.bad.length, 'white words on their own dark chip, button, inline chip, faded chip or inner card pass on a white page, a gradient chip and a chip whose box is 0 px tall are not measured: ' + JSON.stringify(r)); }
      { const r = await night('html,body{height:100%}body{margin:0;background:#000}', '<div style="left:20px;top:20px;background:#ff0;color:#fff">White on yellow</div><div style="left:20px;top:120px;background:#ff0;color:#111">Black on yellow</div>');
        ok(r.bad.length === 1 && /^White on yellow 1\.0 to 1/.test(lows(r)) && !r.unmeasured, 'white words on their own yellow chip over a black page are refused, black ones pass: ' + JSON.stringify(r)); }
      fs.rmSync(d, { recursive: true, force: true });
    }
    if (!process.exitCode) console.log('ok'); process.exit();
  }
  if (!pos[0]) { console.error('node scripts/textfit.mjs film.html [--size 1080x1920] [--ignore ".caption"] [--allow 3.2-4.1]'); process.exit(1); }
  const shapes = String(o.size || '1080x1920').split(',').filter(Boolean), many = shapes.length > 1; shapes.forEach(shape); let bad = 0; // a mistyped shape stops the run before any browser opens
  for (const size of shapes) {
    const r = await textfit(pos[0], { size, ignore: o.ignore, allow: String(o.allow || '').split(',').filter(Boolean).map(x => x.split('-').map(Number)) }), name = many ? size + ' ' : ''; bad += r.bad.length;
    for (const x of r.bad) console.log(`REFUSED ${name}${x.at.toFixed(1)} s, ${x.kind}: "${x.text.slice(0, 60)}" (${x.why})`);
    console.log((many ? size + ': ' : '') + (r.texts ? `${r.texts} texts read, ${r.bad.length} to fix.${r.unmeasured ? ` Contrast not measured on ${r.unmeasured} (a picture, drawing or gradient behind them, or an outline or shadow on them): look at those yourself.` : ''}` : 'No text on this page to read: if its words are painted into a canvas, run ocr.mjs on the finished film.'));
  }
  process.exit(bad ? 2 : 0);
}
