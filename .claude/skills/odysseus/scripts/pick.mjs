#!/usr/bin/env node
// The maker picks between drawn options, and the answer comes back to the agent. board.mjs makes boards to look at; this is
// the way back: a small page on this computer only, one card per option, a pick button (or ticks), a comment box per option,
// one overall note and a Send button. The answer lands in answer.json, where the agent reads it.
//   node scripts/pick.mjs <folder or files...> [--question "Which hook frame?"] [--many] [--port 0] [--timeout 900]
//                         [--out answer.json] [--open yes]
//        options: pictures (png, jpg, webp), short videos (mp4, webm) and text files (txt, md, shown as cards). A folder gives
//        every such file in it (not its subfolders). Serves on 127.0.0.1 only (--port 0 = any free port) and prints the
//        address; --open yes also opens it in the default browser. --many lets the maker tick several. On Send it writes
//        answer.json ({ question, picked, comments, note, at }) into the options' folder (or --out), prints the pick in one
//        line and exits 0. No answer within --timeout seconds: one line, exit 2.
//        Only the listed files are served: "..", absolute paths and anything not in the list are refused. The page has no
//        outside links or scripts and works offline. Answers posted from another website are refused.
//   node scripts/pick.mjs ask [questions.json] [--out answers.json] [--open yes]    the opening questions as one form instead of a list in the chat
//        (with no file: the ones project.mjs questions gives); writes answers.json and prints one line per answer
//   node scripts/pick.mjs pins <pictures, clips or board.html...> [--project <folder>] [--out pins.json] [--open yes]   the maker clicks where
//        something should change and writes it there; on a clip the pin keeps the moment. Each pin has its pixel and lands in the project's review
//        notes (notes.mjs), so the stop is not approved while one is open. A board page is photographed first (needs Chrome or Edge)
//   node scripts/pick.mjs test                                                       self-check (no network)
// Built from: ideas only, code is our own. Innei/artideck (licence not stated) for the idea of handing an agent's drawn
// options to a person in the browser and sending their choice straight back.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { formPage, pinPage, readForm, readPins, readQuestions, toNotes, whereOf } from './pick-pages.js';

const KINDS = { png: 'image', jpg: 'image', jpeg: 'image', webp: 'image', mp4: 'video', webm: 'video', txt: 'text', md: 'text' };
const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', mp4: 'video/mp4', webm: 'video/webm', txt: 'text/plain; charset=utf-8', md: 'text/plain; charset=utf-8' };
const ext = f => path.extname(f).slice(1).toLowerCase();
export const kindOf = f => KINDS[ext(f)] || null;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// The one safe way from a request path to an option: /f/<name>, where the decoded name is exactly one of the listed names
export function safeName(url, names) {
  const raw = String(url || '').split('?')[0];
  if (!raw.startsWith('/f/')) return null;
  let n; try { n = decodeURIComponent(raw.slice(3)) } catch { return null }
  if (!n || /\.\.|[\\/]|^[a-z]:/i.test(n) || n.includes('\0')) return null;
  return names.includes(n) ? n : null;
}

// The page: options in a grid, a pick per option, comments, a note and Send; no outside links, works offline
export function buildPage({ question = 'Which one?', options = [], many = false }) {
  const card = (o, i) => {
    const src = '/f/' + encodeURIComponent(o.name);
    const show = o.kind === 'image' ? `<img src="${esc(src)}" alt="${esc(o.name)}">` : o.kind === 'video' ? `<video src="${esc(src)}" controls muted loop playsinline></video>` : `<pre>${esc(String(o.text || '').slice(0, 2000))}</pre>`;
    return `<figure class="opt"><div class="show">${show}</div><figcaption><label><input type="${many ? 'checkbox' : 'radio'}" name="pick" value="${esc(o.name)}" id="o${i}"> ${many ? 'Tick' : 'Pick'} <b>${esc(o.name)}</b></label><textarea data-name="${esc(o.name)}" placeholder="A note on this one (optional)"></textarea></figcaption></figure>`;
  };
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(question)}</title><style>
body{margin:0;font:16px/1.4 system-ui,sans-serif;background:#f4efe6;color:#1d1d1b}main{max-width:1200px;margin:auto;padding:24px}
h1{font-size:24px;margin:0 0 4px}p{margin:0 0 18px;color:#555}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:18px}
.opt{margin:0;background:#fff;border:1px solid #ddd;border-radius:8px;overflow:hidden}.show{background:#222;display:flex;align-items:center;justify-content:center;min-height:180px}
.show img,.show video{max-width:100%;max-height:420px;display:block}pre{white-space:pre-wrap;margin:0;padding:14px;background:#fff;color:#1d1d1b;width:100%;box-sizing:border-box;font:15px/1.5 Georgia,serif}
figcaption{padding:10px}textarea{width:100%;box-sizing:border-box;margin-top:8px;min-height:48px;font:inherit}
#note{min-height:70px;margin:18px 0 10px}button{font:inherit;padding:10px 26px;background:#1d1d1b;color:#fff;border:0;border-radius:6px;cursor:pointer}#msg{margin-left:12px}
</style></head><body><main><h1>${esc(question)}</h1><p>${many ? 'Tick every one you want' : 'Pick one'}, add notes if you like, then Send.</p>
<div class="grid">${options.map(card).join('')}</div><textarea id="note" placeholder="Anything else (optional)"></textarea><button id="send">Send</button><span id="msg"></span></main>
<script>
document.getElementById('send').onclick=async()=>{const picked=[...document.querySelectorAll('input[name=pick]:checked')].map(x=>x.value),msg=document.getElementById('msg');
if(!picked.length){msg.textContent='Pick one first.';return}const comments={};document.querySelectorAll('textarea[data-name]').forEach(t=>{if(t.value.trim())comments[t.dataset.name]=t.value.trim()});
try{const r=await fetch('/answer',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({picked,comments,note:document.getElementById('note').value.trim()})});
msg.textContent=r.ok?'Sent. You can close this page.':'Not sent: '+await r.text();if(r.ok)document.getElementById('send').disabled=true}catch(e){msg.textContent='Not sent: the picker has stopped.'}};
</script></body></html>`;
}

// Options from folders and files: [{ name, file, kind, text }]
export function collect(args) {
  const files = [];
  for (const a of args) {
    const p = path.resolve(a);
    if (!fs.existsSync(p)) throw plain(`not found: ${a}`);
    if (fs.statSync(p).isDirectory()) { for (const f of fs.readdirSync(p).sort()) { const q = path.join(p, f); if (kindOf(f) && fs.statSync(q).isFile()) files.push(q) } }
    else if (kindOf(p)) files.push(p); else throw plain(`${path.basename(p)} is not a picture, video or text file (png, jpg, webp, mp4, webm, txt, md)`, 2);
  }
  const seen = new Set();
  return files.map(f => {
    let name = path.basename(f), i = 2; while (seen.has(name)) name = `${path.parse(f).name} (${i++})${path.extname(f)}`; seen.add(name);
    return { name, file: f, kind: kindOf(f), text: kindOf(f) === 'text' ? fs.readFileSync(f, 'utf8') : undefined };
  });
}

// a board page as one long picture, so a pin has a place on it
async function photograph(file) {
  const { openPage } = await import('./browser.mjs'), p = await openPage(pathToFileURL(path.resolve(file)).href, 1280, 900);
  try { const h = Math.min(12000, Math.max(200, await p.run('Math.ceil(document.documentElement.scrollHeight)'))); await p.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: h, deviceScaleFactor: 1, mobile: false }); const png = await p.shot({ x: 0, y: 0, width: 1280, height: h }), out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ody-pins-')), path.basename(file) + '.png'); fs.writeFileSync(out, png); return out } finally { await p.close() }
}
const plain = (m, code = 1) => Object.assign(Error(m), { plain: true, code });
const fail = (m, code = 1) => { console.error(m); process.exit(code) };
function flags(a) {
  const o = { _: [] };
  for (let i = 0; i < a.length; i++) { const k = a[i]; if (k === '--many') o.many = true; else if (k.startsWith('--')) o[k.slice(2)] = a[++i]; else o._.push(k) }
  return o;
}
const opener = url => process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];

export function localRequest(req, port, token) {
  const host = '127.0.0.1:' + port, h = req.headers;
  if (h.host !== host || (h.origin && h.origin !== 'http://' + host)) return false;
  return req.method !== 'POST' || !token || (h.origin === 'http://' + host && h['x-studio'] === token);
}
export function openLocal(url) {
  const [cmd, args] = process.platform === 'win32' ? ['rundll32.exe', ['url.dll,FileProtocolHandler', url]] : opener(url);
  spawn(cmd, args, { detached: true, stdio: 'ignore' }).on('error', () => console.error('Open ' + url + ' in your browser.')).unref();
}
export function sendLocal(res, code, body, type = 'text/plain; charset=utf-8') {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  res.end(body);
}
// page and read: another page than the picker's, and what turns the sent JSON into { answer, line } (it throws in plain words when it cannot)
function serve({ options = [], question, many, port, timeout, out, open, page: other, read, waiting }) {
  const names = options.map(o => o.name), byName = Object.fromEntries(options.map(o => [o.name, o]));
  const page = other || buildPage({ question, options, many });
  let done = false;
  const srv = http.createServer((req, res) => {
    const send = (...args) => sendLocal(res, ...args);
    if (!localRequest(req, srv.address().port)) return send(403, 'refused: from another site');
    const url = req.url || '/';
    if (/\.\.|\\|%2e%2e|%5c/i.test(url)) return send(403, 'refused');
    if (req.method === 'GET' && (url === '/' || url === '/index.html')) return send(200, page, 'text/html; charset=utf-8');
    if (req.method === 'GET' && url.startsWith('/f/')) {
      const n = safeName(url, names); if (!n) return send(404, 'not an option');
      const head = { 'content-type': TYPES[ext(byName[n].file)], 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'accept-ranges': 'bytes' }, size = fs.statSync(byName[n].file).size, r = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
      if (r && +r[1] < size) { const from = +r[1], to = Math.min(size - 1, r[2] ? +r[2] : size - 1); res.writeHead(206, { ...head, 'content-range': `bytes ${from}-${to}/${size}`, 'content-length': to - from + 1 }); return fs.createReadStream(byName[n].file, { start: from, end: to }).pipe(res) } // a clip is scrubbed by asking for parts of it
      res.writeHead(200, { ...head, 'content-length': size }); return fs.createReadStream(byName[n].file).pipe(res);
    }
    if (req.method === 'POST' && url === '/answer') {
      if (!/application\/json/.test(req.headers['content-type'] || '')) return send(415, 'send JSON');
      let body = '';
      req.on('data', c => { body += c; if (body.length > 1e6) req.destroy() });
      req.on('end', () => {
        let a; try { a = JSON.parse(body) } catch { return send(400, 'not JSON') }
        if (read) {
          let r; try { r = read(a) } catch (e) { return send(400, String(e.message)) }
          fs.writeFileSync(out, JSON.stringify({ ...r.answer, at: new Date().toISOString() }, null, 2)); done = true; send(200, 'ok'); console.log(r.line + '\n-> ' + out); srv.close(); setTimeout(() => process.exit(0), 100); return;
        }
        const picked = Array.isArray(a.picked) ? a.picked.filter(x => names.includes(x)) : [];
        if (!picked.length || picked.length !== a.picked.length) return send(400, 'pick one of the options');
        if (!many && picked.length > 1) return send(400, 'pick only one');
        const comments = {}; for (const [k, v] of Object.entries(a.comments || {})) if (names.includes(k) && String(v).trim()) comments[k] = String(v).trim().slice(0, 4000);
        const answer = { question, picked, comments, note: String(a.note || '').trim().slice(0, 8000), at: new Date().toISOString() };
        fs.writeFileSync(out, JSON.stringify(answer, null, 2));
        done = true; send(200, 'ok');
        const c = picked.map(p => comments[p] ? `${p} ("${comments[p]}")` : p).join(', ');
        console.log(`picked: ${c}${answer.note ? ` | note: ${answer.note}` : ''} -> ${out}`);
        srv.close(); setTimeout(() => process.exit(0), 100);
      });
      return;
    }
    send(404, 'not found');
  });
  srv.on('error', e => fail(e.code === 'EADDRINUSE' ? `port ${port} is in use: use --port 0 for any free port` : `the picker could not start: ${e.message}`, 2));
  srv.listen(port, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${srv.address().port}/`;
    console.log(`open ${url} to ${waiting || `pick from ${options.length} options`} (waiting up to ${timeout} s)`);
    if (open) openLocal(url);
  });
  setTimeout(() => { if (!done) { console.error(`no answer within ${timeout} s: nothing was written`); process.exit(2) } }, timeout * 1000);
}

function selfTest() {
  const names = ['a.png', 'b frame.jpg'], r = [];
  const t = (n, f) => { let ok = false; try { ok = !!f() } catch {} r.push([n, ok]) };
  t('a listed name is served', () => safeName('/f/a.png', names) === 'a.png' && safeName('/f/b%20frame.jpg', names) === 'b frame.jpg');
  t('".." is refused', () => safeName('/f/../a.png', names) === null && safeName('/f/..%2Fa.png', names) === null);
  t('absolute paths are refused', () => safeName('/f/%2Fetc%2Fpasswd', names) === null && safeName('/f/C%3A%5Cx.png', names) === null);
  t('an unlisted file is refused', () => safeName('/f/c.png', names) === null && safeName('/x/a.png', names) === null);
  t('bad escapes are refused', () => safeName('/f/%E0%A4%A', names) === null);
  const p = buildPage({ question: 'Pick <one>', options: [{ name: 'a.png', kind: 'image' }, { name: 'n.txt', kind: 'text', text: '<script>x</script>' }, { name: 'v.mp4', kind: 'video' }] });
  t('the page escapes text and the question', () => !/<script>x/.test(p) && /&lt;script&gt;x/.test(p) && /Pick &lt;one&gt;/.test(p));
  t('the page has no outside links or scripts', () => !/https?:\/\//i.test(p) && !/<script[^>]+src=/i.test(p) && !/<link/i.test(p));
  t('one pick by default, ticks with --many', () => /type="radio"/.test(p) && /type="checkbox"/.test(buildPage({ options: [{ name: 'a.png', kind: 'image' }], many: true })));
  t('kinds', () => kindOf('x.WEBP') === 'image' && kindOf('x.webm') === 'video' && kindOf('x.md') === 'text' && kindOf('x.exe') === null);
  const Q = readQuestions({ questions: [{ key: 'who', q: 'Who <is> it for?', options: ['Kids', 'Buyers'] }, { key: 'have', q: 'What do you have?', options: ['Footage', 'A voice'], multi: true }] });
  t('form: one form, text escaped, "You decide" on every question, no outside links or scripts', () => { const f = formPage(Q); return (f.match(/<fieldset/g) || []).length === 2 && /Who &lt;is&gt; it for/.test(f) && (f.match(/value="You decide"/g) || []).length === 2 && !/<script[^>]+src=|<link/i.test(f) });
  t('form: answers come back in order, own words kept', () => JSON.stringify(readForm(Q, { answers: { have: { picked: ['Footage', 'A voice', 'Nonsense'], text: 'and a map' }, who: { picked: ['Kids', 'Buyers'], text: '' } } })) === '{"who":"Kids","have":"Footage; A voice; and a map"}');
  t('form: an open question is refused', () => { try { readForm(Q, { answers: { who: { picked: ['Kids'] } } }); return false } catch (e) { return /answer every question/.test(e.message) } });
  t('form: a file with no questions is refused', () => { try { readQuestions({}); return false } catch (e) { return /no questions/.test(e.message) } });
  const pp = pinPage([{ name: 'a "b".png', kind: 'image' }, { name: 'v.mp4', kind: 'video' }]);
  t('pins: the page escapes names, has a scrubber for a clip, no outside links or scripts', () => /data-name="a &quot;b&quot;\.png"/.test(pp) && /type="range"/.test(pp) && !/https?:|<script[^>]+src=|<link/i.test(pp));
  const rp = readPins(['a.png', 'v.mp4'], { pins: [{ name: 'a.png', x: .9, y: .1, w: 1000, h: 500, note: 'the title is cut' }, { name: 'v.mp4', x: .5, y: .5, t: 12.345, w: 1080, h: 1920, note: 'too fast' }], note: 'warmer' });
  t('pins: each has its pixel, its moment and a place in words', () => rp.pins[0].x === 900 && rp.pins[0].y === 50 && rp.pins[1].at === 12.35 && /top right \(900,50 of 1000x500\)/.test(whereOf(rp.pins[0])) && !('at' in rp.pins[0]));
  t('pins: one with no note, on an unknown file or off the picture is refused', () => [{ name: 'a.png', x: .1, y: .1, w: 9, h: 9, note: '' }, { name: 'zz', x: .1, y: .1, w: 9, h: 9, note: 'x' }, { name: 'a.png', x: 2, y: .1, w: 9, h: 9, note: 'x' }].every(p => { try { readPins(['a.png'], { pins: [p] }); return false } catch { return true } }));
  t('pins: they become open review notes, numbered after the ones there', () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pins-')); try { fs.writeFileSync(path.join(d, 'project.json'), JSON.stringify({ notes: [{ n: 4, note: 'old', at: 3 }] })); toNotes(d, rp); const n = JSON.parse(fs.readFileSync(path.join(d, 'project.json'), 'utf8')).notes; return n.length === 4 && n[1].n === 5 && n[2].at === 12.35 && /the title is cut \[a\.png, top right/.test(n[1].note) && n[3].note === 'warmer' && n.every(x => !x.done) } finally { fs.rmSync(d, { recursive: true, force: true }) } });
  return r;
}

const USE = 'use: node scripts/pick.mjs <folder or files...> [--question "..."] [--many] [--port 0] [--timeout 900] [--out answer.json] [--open yes] | ask [questions.json] | pins <files...> [--project <folder>] | test';

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const o = flags(process.argv.slice(2));
  try {
    if (o._[0] === 'test' && o._.length === 1) {
      const r = selfTest(); for (const [t, ok] of r) console.log((ok ? 'ok   ' : 'FAIL ') + t);
      const n = r.filter(x => !x[1]).length; console.log(n ? `${n} failed` : 'all passed'); process.exit(n ? 1 : 0);
    }
    if (!o._.length) fail(USE);
    const web = { port: Number(o.port ?? 0), timeout: Number(o.timeout ?? 1800), open: /^(yes|true|1)$/i.test(o.open || '') };
    if (o._[0] === 'ask' && o._.length <= 2 && !(o._.length === 1 && fs.existsSync('ask'))) {
      let j; if (o._[1]) { if (!fs.existsSync(o._[1])) throw plain('not found: ' + o._[1]); try { j = JSON.parse(fs.readFileSync(o._[1], 'utf8')) } catch { throw plain(`${o._[1]} is not JSON`) } }
      else j = JSON.parse(spawnSync(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'project.mjs'), 'questions', '--json'], { encoding: 'utf8' }).stdout);
      let list; try { list = readQuestions(j) } catch (e) { throw plain(e.message) }
      serve({ ...web, page: formPage(list, o.question), waiting: `answer ${list.length} questions`, out: path.resolve(o.out || 'answers.json'), read: a => { const x = readForm(list, a); return { answer: { answers: x }, line: Object.entries(x).map(([k, v]) => `${k}: ${v}`).join('\n') } } });
    } else if (o._[0] === 'pins' && o._.length > 1) {
      const files = []; for (const f of o._.slice(1)) { if (/\.html?$/i.test(f)) { if (!fs.existsSync(f)) throw plain('not found: ' + f); files.push(await photograph(f)) } else files.push(f) }
      const options = collect(files).filter(x => x.kind !== 'text'); if (!options.length) fail('no picture, clip or board page to pin notes on', 2);
      if (o.project && !fs.existsSync(path.join(o.project, 'project.json'))) fail('there is no project.json in ' + o.project);
      serve({ ...web, options, page: pinPage(options, o.question), waiting: `pin notes on ${options.length} picture${options.length > 1 ? 's' : ''}`, out: path.resolve(o.out || path.join(o.project || '.', 'pins.json')), read: a => { const r = readPins(options.map(x => x.name), a), n = o.project ? toNotes(path.resolve(o.project), r) : 0; return { answer: r, line: [...r.pins.map(p => `${p.n}. ${p.at !== undefined ? p.at + ' s, ' : ''}${whereOf(p)}: ${p.note}`), ...(r.note ? ['Overall: ' + r.note] : []), ...(n ? [`${n} notes added to the project (node scripts/notes.mjs ${o.project})`] : [])].join('\n') } } });
    } else {
    const options = collect(o._);
    if (!options.length) fail('no pictures, videos or text files to pick from (png, jpg, webp, mp4, webm, txt, md)', 2);
    const port = Number(o.port ?? 0), timeout = Number(o.timeout ?? 900);
    if (!Number.isInteger(port) || port < 0 || port > 65535) fail('--port must be a whole number from 0 to 65535');
    if (!(timeout > 0)) fail('--timeout must be a number of seconds above 0');
    const first = path.resolve(o._[0]), dir = fs.statSync(first).isDirectory() ? first : path.dirname(first);
    const out = path.resolve(o.out || path.join(dir, 'answer.json'));
    serve({ options, question: o.question || 'Which one?', many: !!o.many, port, timeout, out, open: /^(yes|true|1)$/i.test(o.open || '') });
    }
  } catch (e) {
    if (e && e.plain) fail(e.message, e.code || 1);
    throw e;
  }
}
