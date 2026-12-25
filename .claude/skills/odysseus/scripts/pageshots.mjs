#!/usr/bin/env node
// A product film from the real page: the whole page as one sharp picture, its cards and buttons cut out, the same page with those places
// empty (so a card can fly into its own slot), and a map of where everything sits. The camera then moves over the page in code.
//   node scripts/pageshots.mjs <url or page.html> --out <folder> [--pick ".card,#cta"] [--size 1920x1080] [--scale 2] [--wait 600]
//        page.png, empty.png (with --pick), cut/01.png ..., layout.json: { page: {w, h, scale}, items: [{ pick, file, x, y, w, h, text }] } in page pixels
//   node scripts/pageshots.mjs walk <url or page.html> --steps steps.txt --out <folder> [--size 1920x1080] [--scale 2]     a product used on camera:
//        each step is done, checked, then photographed (01-click.png ... and walk.json with the point clicked, for the camera to move to)
//        steps.txt, one a line: click #start | type #name "Mara" | press Enter | scroll 600 | wait 400 | expect "3 results" | expect .done | shot end
//        A step that changed nothing on the page, or an expect that is not true within 5 s, stops the walk with that step's number and a picture
//   node scripts/pageshots.mjs test
// Only pages the maker owns or may film, showing made-up data: a real customer's name, email or numbers never reach a picture.
// The camera over it: guides/code-film.md, "A film from a real page". Text soft in a close-up: capture again with --scale 4.
// Built from: Vincentwei1021/video-shotcraft (Apache-2.0), its capture method and page camera; written again for our own browser driver. Idea only:
// sderosiaux/chrome-agent (MIT), every action on a page is checked before the next one.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { openPage, findBrowser } from './browser.mjs';

const MAX = 16000; // the tallest picture a browser draws in one go, in real pixels
export async function pageshots(target, out, { pick = '', size = '1920x1080', scale = 2, wait = 600 } = {}) {
  const [W, H] = size.split('x').map(Number); if (!(W > 0 && H > 0)) throw Error('--size is WIDTHxHEIGHT, as in 1920x1080'); if (!(scale >= 1 && scale <= 4)) throw Error('--scale is 1 to 4');
  const url = /^(https?|file):/.test(target) ? target : pathToFileURL(path.resolve(target)).href; if (url.startsWith('file:') && !fs.existsSync(fileURLToPath(url.split(/[?#]/)[0]))) throw Error('no such page: ' + target);
  const b = await openPage(url, W, H); fs.mkdirSync(path.join(out, 'cut'), { recursive: true });
  const snap = async (clip, clear) => { if (clear) await b.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
    const d = await b.send('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale }, captureBeyondViewport: true }); if (clear) await b.send('Emulation.setDefaultBackgroundColorOverride', {}); return Buffer.from(d.data, 'base64'); };
  try {
    for (let i = 0; b.busy() && i < 100; i++) await new Promise(r => setTimeout(r, 100)); // quiet network, 10 s at most
    await new Promise(r => setTimeout(r, +wait));
    const page = await b.run('({w:document.documentElement.clientWidth,h:Math.max(document.documentElement.scrollHeight,document.body.scrollHeight)})');
    const h = Math.min(page.h, Math.floor(MAX / scale)), items = [], picks = String(pick).split(',').map(s => s.trim()).filter(Boolean);
    fs.writeFileSync(path.join(out, 'page.png'), await snap({ x: 0, y: 0, width: page.w, height: h }));
    // one piece at a time with everything round it unpainted, so a cut-out has nothing behind it (what the page itself hides stays hidden)
    if (picks.length) await b.run(`(()=>{const s=document.createElement('style');s.id='ody-cut';s.media='not all';s.textContent='html,body{background:none!important}body::before,body::after,body *:not([data-ody-cut]):not([data-ody-cut] *){visibility:hidden!important}[data-ody-cut]{visibility:visible!important}';document.head.append(s);return 1})()`);
    for (const p of picks) {
      const found = await b.run(`document.getElementById('ody-cut').media='not all',[...document.querySelectorAll(${JSON.stringify(p)})].map(e=>{const r=e.getBoundingClientRect();return{x:r.x+scrollX,y:r.y+scrollY,w:r.width,h:r.height,text:(e.innerText||'').trim().replace(/\\s+/g,' ').slice(0,80)}}).filter(r=>r.w>1&&r.h>1)`);
      if (!found.length) throw Error(`nothing on the page matches "${p}"`);
      for (const r of found) { await b.run(`document.getElementById('ody-cut').media='all',document.querySelectorAll('[data-ody-cut]').forEach(e=>e.removeAttribute('data-ody-cut')),[...document.querySelectorAll(${JSON.stringify(p)})].filter(e=>{const r=e.getBoundingClientRect();return r.width>1&&r.height>1})[${found.indexOf(r)}].setAttribute('data-ody-cut',''),1`); const file = `cut/${String(items.length + 1).padStart(2, '0')}.png`; fs.writeFileSync(path.join(out, file), await snap({ x: r.x, y: r.y, width: r.w, height: r.h }, true)); items.push({ pick: p, file, ...Object.fromEntries(['x', 'y', 'w', 'h'].map(k => [k, +r[k].toFixed(2)])), text: r.text }); }
    }
    if (picks.length) { await b.run(`document.getElementById('ody-cut').remove(),document.querySelectorAll(${JSON.stringify(picks.join(','))}).forEach(e=>e.style.setProperty('visibility','hidden','important')),1`); fs.writeFileSync(path.join(out, 'empty.png'), await snap({ x: 0, y: 0, width: page.w, height: h })); }
    const map = { url: url.startsWith('file:') ? path.basename(target) : url.split('?')[0], page: { w: page.w, h, scale, cut: h < page.h ? page.h : undefined }, items }; fs.writeFileSync(path.join(out, 'layout.json'), JSON.stringify(map, null, 1)); return map;
  } finally { await b.close(); }
}

// ---- walk: use the page step by step, each step proved before the next
export function readSteps(text) {
  return text.split(/\r?\n/).map((l, i) => [l.trim(), i + 1]).filter(([l]) => l && !l.startsWith('//')).map(([l, n]) => {
    const m = /^(click|type|press|scroll|wait|expect|shot)\s+(.+)$/i.exec(l), bad = w => { throw Error(`steps line ${n}: ${w} ("${l}")`) }; if (!m) bad('not a step; use click, type, press, scroll, wait, expect or shot'); const act = m[1].toLowerCase(), rest = m[2].trim(), q = /^(.*?)\s*"([^"]*)"$/.exec(rest);
    if (act === 'type') { if (!q || !q[1]) bad('type needs a field and the words: type #name "Mara"'); return { n, act, at: q[1], text: q[2] } }
    if (act === 'expect') return q && !q[1] ? { n, act, text: q[2] } : { n, act, at: rest }; if (act === 'scroll' || act === 'wait') { if (!Number.isFinite(+rest)) bad(act + ' needs a number'); return { n, act, by: +rest } }
    return act === 'click' ? (q && !q[1] ? { n, act, text: q[2] } : { n, act, at: rest }) : { n, act, name: rest };
  });
}
const KEYS = { Enter: 13, Tab: 9, Escape: 27, Backspace: 8, ArrowDown: 40, ArrowUp: 38, ArrowLeft: 37, ArrowRight: 39, Space: 32 };
export async function walk(target, steps, out, { size = '1920x1080', scale = 2 } = {}) {
  const [W, H] = size.split('x').map(Number); if (!(W > 0 && H > 0)) throw Error('--size is WIDTHxHEIGHT, as in 1920x1080');
  const url = /^(https?|file):/.test(target) ? target : pathToFileURL(path.resolve(target)).href; if (url.startsWith('file:') && !fs.existsSync(fileURLToPath(url.split(/[?#]/)[0]))) throw Error('no such page: ' + target);
  const b = await openPage(url, W, H), log = [], sleep = t => new Promise(r => setTimeout(r, t)); fs.mkdirSync(out, { recursive: true });
  const pic = async name => { const d = await b.send('Page.captureScreenshot', { format: 'png', clip: { x: await b.run('scrollX'), y: await b.run('scrollY'), width: W, height: H, scale }, captureBeyondViewport: true }); fs.writeFileSync(path.join(out, name), Buffer.from(d.data, 'base64')); return name };
  // what a person would see change: the words, the fields, the classes and sizes, where it is scrolled, the page itself
  const face = () => b.run(`(()=>{let h=0;const t=location.href+'|'+scrollY+'|'+[...document.querySelectorAll('body *')].slice(0,6000).map(e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return e.className+','+(e.value??'')+','+(e.checked??'')+','+Math.round(r.x)+','+Math.round(r.y)+','+Math.round(r.width)+','+Math.round(r.height)+','+c.color+c.backgroundColor+c.opacity+c.visibility}).join(';')+document.body.innerText;for(let i=0;i<t.length;i++)h=(h*31+t.charCodeAt(i))|0;return h})()`).catch(() => NaN);
  const until = async (test, ms = 5000) => { for (const t0 = Date.now(); Date.now() - t0 < ms;) { if (await test()) return true; await sleep(100) } return false };
  const spot = x => b.run(`(()=>{const seen=e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>0&&r.height>0&&c.visibility!=='hidden'&&c.display!=='none'&&+c.opacity>0};const e=${x.at === undefined ? `[...document.querySelectorAll('a,button,input,label,summary,[role=button],[role=tab],[role=link],li,td,span,div')].filter(e=>seen(e)&&(e.innerText||e.value||'').trim()===${JSON.stringify(x.text)}).pop()` : `[...document.querySelectorAll(${JSON.stringify(x.at)})].find(seen)`};if(!e)return null;e.scrollIntoView({block:'nearest',inline:'nearest'});const r=e.getBoundingClientRect(),X=r.x+r.width/2,Y=r.y+r.height/2,top=document.elementFromPoint(X,Y);return{x:X,y:Y,w:r.width,h:r.height,covered:!(top&&(e.contains(top)||top.contains(e)))?(top?.tagName||'the edge of the window'):null}})()`);
  const stop = async (x, why) => { const p = await pic(`stopped-at-line-${x.n}.png`); throw Error(`steps line ${x.n} (${[x.act, x.at || x.name || (x.text !== undefined ? `"${x.text}"` : x.by)].join(' ')}): ${why}. The page as it was: ${path.join(out, p)}`) };
  try {
    for (let i = 0; b.busy() && i < 100; i++) await sleep(100); await sleep(300); log.push({ step: 0, act: 'open', pic: await pic('00-open.png') }); let k = 0;
    for (const x of steps) {
      const name = () => `${String(++k).padStart(2, '0')}-${x.act === 'shot' ? x.name.replace(/[^\w-]+/g, '-') : x.act}.png`;
      if (x.act === 'wait') { await sleep(Math.min(x.by, 30000)); continue } if (x.act === 'shot') { log.push({ step: x.n, act: 'shot', pic: await pic(name()) }); continue }
      if (x.act === 'expect') { if (!await until(() => x.text !== undefined ? b.run(`document.body.innerText.includes(${JSON.stringify(x.text)})`) : spot(x).then(r => !!r, () => false))) await stop(x, x.text !== undefined ? 'those words never came' : 'nothing visible matches it'); continue }
      let at = null; if (x.act === 'click' || x.act === 'type') { if (!await until(async () => at = await spot(x).catch(() => null))) await stop(x, 'nothing visible matches it'); if (at.covered) await stop(x, `${at.covered} covers it, so a person could not click it`) }
      if (at) { await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y, button: 'none' }); await sleep(250) } // what the pointer alone lights up is not the answer to a click
      const before = await face();
      if (at) for (const type of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, button: 'left', clickCount: 1 });
      if (x.act === 'type') { await b.run('document.activeElement&&document.activeElement.select&&document.activeElement.select(),1'); await b.send('Input.insertText', { text: x.text }) }
      if (x.act === 'press') { const code = KEYS[x.name]; if (!code) await stop(x, 'a key this does not know: ' + Object.keys(KEYS).join(', ')); for (const type of ['keyDown', 'keyUp']) await b.send('Input.dispatchKeyEvent', { type, key: x.name === 'Space' ? ' ' : x.name, code: x.name, windowsVirtualKeyCode: code, ...(type === 'keyDown' && x.name === 'Enter' ? { text: '\r' } : {}) }) }
      if (x.act === 'scroll') await b.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: W / 2, y: H / 2, deltaX: 0, deltaY: x.by });
      if (!await until(async () => await face() !== before, 3000)) await stop(x, 'nothing on the page changed'); if (x.act === 'type' && !(await b.run(`(document.activeElement.value??document.activeElement.innerText??'').includes(${JSON.stringify(x.text)})`))) await stop(x, 'the words did not go in');
      for (let last = NaN, n = 0; n < 20; n++) { const f = await face(); if (f === last) break; last = f; await sleep(120) } // let it settle before the picture
      log.push({ step: x.n, act: x.act, ...(at ? { at: { x: Math.round(at.x), y: Math.round(at.y), w: Math.round(at.w), h: Math.round(at.h) } } : {}), pic: await pic(name()) });
    }
    if (b.errors.length) log.push({ step: 0, act: 'errors', errors: b.errors.slice(0, 5) }); fs.writeFileSync(path.join(out, 'walk.json'), JSON.stringify({ url: url.startsWith('file:') ? path.basename(target) : url.split('?')[0], size: [W, H], scale, steps: log }, null, 1)); return log;
  } finally { await b.close() }
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), o = {}, pos = []; for (let i = 0; i < a.length; i++) a[i].startsWith('--') ? o[a[i].slice(2)] = a[++i] : pos.push(a[i]);
  if (pos[0] === 'test') {
    if (!findBrowser()) { console.log('ok (no browser here: nothing captured)'); process.exit(0); }
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pageshots-')), f = path.join(d, 'p.html'), ok = (c, t) => { if (!c) { console.error('FAIL ' + t); process.exitCode = 1; } }, px = p => { const b = fs.readFileSync(path.join(d, 'o', p)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
    fs.writeFileSync(f, '<!doctype html><style>body{margin:0;height:3000px;background:#fff}.c{position:absolute;left:100px;top:2000px;width:300px;height:120px;background:#06c;border-radius:60px}main{background:#eda;height:2900px}</style><main><div class=c>Plan A</div></main>');
    const m = await pageshots(f, path.join(d, 'o'), { pick: '.c', size: '800x600', wait: 50 }), i = m.items[0];
    ok(px('page.png').join() === '1600,6000', 'the whole page, twice as sharp: ' + px('page.png')); ok(i.x === 100 && i.y === 2000 && i.w === 300 && i.text === 'Plan A', 'the map has the card where it sits'); ok(px('cut/01.png').join() === '600,240', 'the card cut out');
    const r = spawnSync('ffmpeg', ['-v', 'error', '-i', path.join(d, 'o', 'cut/01.png'), '-f', 'rawvideo', '-pix_fmt', 'rgba', '-']); if (!r.error) ok(r.stdout[3] === 0 && r.stdout[(120 * 600 + 20) * 4 + 3] === 255, 'nothing behind its round corner, and the card itself is solid');
    ok(fs.statSync(path.join(d, 'o', 'empty.png')).size < fs.statSync(path.join(d, 'o', 'page.png')).size, 'its slot is empty');
    let no = ''; try { await pageshots(f, path.join(d, 'o'), { pick: '.nope', wait: 0 }); } catch (e) { no = e.message; } ok(/nothing on the page/.test(no), 'a pick that matches nothing is refused');
    fs.writeFileSync(f, '<!doctype html><body style="margin:0;font:20px sans-serif"><button id=go onclick="setTimeout(()=>{out.textContent=name1.value+\' has 3 results\';out.className=\'done\'},300)">Search</button><input id=name1><button id=dead>Dead</button><div style="position:relative;height:60px"><button id=under>Under</button><i style="position:absolute;inset:0;background:#0003"></i></div><p id=out></p><div style="height:2000px"></div>');
    const W = async t => { try { return { log: await walk(f, readSteps(t), path.join(d, 'w'), { size: '800x600', scale: 1 }) } } catch (e) { return { e: e.message } } };
    const w = await W('type #name1 "Mara"\nclick "Search"\nexpect "Mara has 3 results"\nexpect .done\nscroll 400\nshot end'); ok(w.log && w.log.length === 5 && w.log.every(x => fs.existsSync(path.join(d, 'w', x.pic))) && w.log[2].at.x > 0 && w.log[2].at.x < 120, 'a walk: typed, clicked, checked, scrolled, a picture each: ' + JSON.stringify(w));
    const e1 = await W('click #dead'), e2 = await W('click #nope'), e3 = await W('click "Search"\nexpect "9 results"'), e4 = await W('click #under'), e5 = await W('jump up');
    ok(/line 1 .*nothing on the page changed/.test(e1.e), 'a button that does nothing stops it: ' + e1.e); ok(/nothing visible matches/.test(e2.e), 'a missing button: ' + e2.e); ok(/line 2 .*those words never came/.test(e3.e) && fs.existsSync(path.join(d, 'w', 'stopped-at-line-2.png')), 'a promise not kept: ' + e3.e); ok(/covers it/.test(e4.e), 'a button under something: ' + e4.e); ok(/not a step/.test(e5.e), 'an unknown step: ' + e5.e);
    fs.rmSync(d, { recursive: true, force: true }); if (!process.exitCode) console.log('ok'); process.exit();
  }
  if (pos[0] === 'walk') {
    if (!pos[1] || !o.steps || !o.out) { console.error('node scripts/pageshots.mjs walk <url or page.html> --steps steps.txt --out <folder>'); process.exit(1); } if (!fs.existsSync(o.steps)) { console.error('There is no steps file at ' + o.steps); process.exit(1); }
    try { const l = await walk(pos[1], readSteps(fs.readFileSync(o.steps, 'utf8')), o.out, { size: o.size, scale: +(o.scale || 2) }), n = l.filter(x => x.pic).length; console.log(`Every step did something and every expect held: ${n} pictures in ${o.out}, and walk.json with where each click was.${l.at(-1).errors ? ' The page threw errors: ' + l.at(-1).errors[0].split('\n')[0] : ''}`); process.exit(0); } catch (e) { console.error(String(e.message)); process.exit(2); }
  }
  if (!pos[0] || !o.out) { console.error('node scripts/pageshots.mjs <url or page.html> --out <folder> [--pick ".card,#cta"] [--size 1920x1080] [--scale 2] [--wait 600]'); process.exit(1); }
  const m = await pageshots(pos[0], o.out, { ...o, scale: +(o.scale || 2) });
  console.log(`Page ${m.page.w}x${m.page.h} at ${m.page.scale}x${m.page.cut ? ` (cut off: the page is ${m.page.cut} tall${m.page.scale > 1 ? '; a lower --scale shows more of it' : '; the cut-outs below that are still whole'})` : ''}, ${m.items.length} piece${m.items.length === 1 ? '' : 's'}: ${o.out}\n${m.items.map(i => `  ${i.file}  ${i.pick}  at ${Math.round(i.x)},${Math.round(i.y)}  ${Math.round(i.w)}x${Math.round(i.h)}  ${i.text}`).join('\n')}\nLook at page.png first: no real person's name, email or numbers may be in it.`);
}
