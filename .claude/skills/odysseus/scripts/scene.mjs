import './oops.js'; // plain-English errors
import { put, say } from './handkeep.mjs';
// Film any single-page real-time scene (a three.js or canvas page that animates itself with requestAnimationFrame):
// wrap writes <folder>/film.html, a film page (window.film = { seconds, ready, draw(t) }) that render.mjs records like
// any other. The scene page runs inside it on a virtual clock, so every frame is exact and repeatable:
//   - performance.now, Date.now and new Date(), requestAnimationFrame, setTimeout and setInterval all follow the virtual
//     clock; rAF callbacks queue up and run only when draw(t) asks; timers fire at their exact virtual times;
//   - Math.random (and crypto.getRandomValues) are seeded, so the same --seed gives the same frames;
//   - THREE.Clock reads performance.now, so it follows the virtual clock too.
// draw(t) steps the clock one frame (1/fps) at a time from the start (after --warmup seconds) and runs the queued rAF
// callbacks, so the page draws the frame for t. Seeking back replays from the start: the scene page lives in an iframe,
// and going back throws the iframe away and loads a fresh copy (fresh seeded state), then steps forward again. Exact,
// and simple; the cost is that a jump back re-simulates up to that point.
// A page that loads three.js from a CDN gets the bundled copy instead (vendor/anidoodle/engine/vendor/three, turned into
// a plain script), and dat.gui gets a small stand-in, so the film works offline. Other network scripts are listed.
// Limits: sound (Web Audio, <audio>), <video> elements, workers, CSS animations and transitions, and anything that
// waits on the network or on image decoding run on their own real clocks and are not virtualised; a page that loads
// three.js as an ES module (an import map) does not get the offline copy, and --camera needs a three.js camera it can
// find (a global `camera`, or the perspective camera the page renders with), otherwise it is refused.
// Commands:
//   node scripts/scene.mjs scenes
//        lists the bundled scenes.
//   node scripts/scene.mjs wrap <page.html | koi> --out <folder> [--seconds 10] [--size 1920x1080] [--fps 24]
//        [--seed 1] [--warmup 2] [--hide "<css selector>,..."] [--camera "x,y,z>lx,ly,lz"] [--interactive yes|no]
//        writes <folder>/film.html and prints the render.mjs command (use the same --fps there).
//        --hide hides UI panels (a bundled scene already hides its own); --camera holds the three.js camera at x,y,z
//        looking at lx,ly,lz. --interactive yes leaves the page's own UI, input and real clock alone (it is the
//        interaction) and only adds the film contract: draw(t) then records whatever the live page shows, not an exact frame.
//        The page also carries film.params (seed and camera, both live) and film.set({ seed, camera }), which starts
//        the scene again with them and draws the current t again, for the shared player page.
//   node scripts/scene.mjs test [--no-browser]
//        self-test with a tiny moving-square page: same seed same frames, t twice the same, a jump back the same, the
//        clock moves exactly 1/fps per frame, timers fire on time. The clock is always tested in Node; the browser part
//        runs when a browser starts, else it is skipped.
// Built from: souranyp-stack/koi-pond-garden (MIT), bundled at vendor/koi-pond, as the first scene
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { findThree, THREE_MISSING } from './three-path.mjs';

class Refuse extends Error { }
const fail = m => { throw new Refuse(m) };
const here = path.dirname(fileURLToPath(import.meta.url));
const skill = path.join(here, '..');

export const SCENES = {
  koi: {
    file: path.join(skill, 'vendor', 'koi-pond', 'koi-pond.html'),
    about: 'a Japanese koi pond garden: koi, water, bridge, pavilion, a cinematic camera tour (three.js)',
    from: 'souranyp-stack/koi-pond-garden (MIT)',
    hide: '#loader,#hud,#help,#help-open,#toast,#cleanhint,#caption,#toolbar,.dg',
    // run in the page once it has started: on the virtual clock every frame "takes" 1/fps (41 ms at 24 fps), which the
    // pond reads as a slow computer and answers by dropping resolution and quality after 8 s, so that guard is turned off
    setup: 'P.autoQuality = false',
  },
};

// ---------- the clock: injected first into the scene page, and run in Node by the self-test ----------
// W is the scene's window. Nothing here may use outside names: the function is sent to the page as text.
export function shim(W, o) {
  // o.live (--interactive yes): the page keeps its real clock; only the seed and the camera hold apply
  const N = { setTimeout: W.setTimeout.bind(W), MessageChannel: W.MessageChannel, raf: W.requestAnimationFrame && W.requestAnimationFrame.bind(W) };
  const realNow = () => Date.now();
  const step = 1000 / o.fps, epoch = Date.UTC(2026, 0, 1, 12);
  let now = 0, t0 = 0, loading = true, pumping = false, busy = realNow();
  // seeded random (mulberry32)
  let s = (o.seed >>> 0) || 1;
  const rand = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 };
  W.Math.random = rand;
  if (W.crypto && W.crypto.getRandomValues) W.crypto.getRandomValues = a => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (let i = 0; i < b.length; i++) b[i] = Math.floor(rand() * 256); return a };
  // time
  const RD = W.Date;
  if (!o.live) Object.defineProperty(W.performance, 'now', { value: () => now, configurable: true, writable: true });
  if (!o.live) W.Date = new Proxy(RD, { construct: (t, a, nt) => Reflect.construct(t, a.length ? a : [epoch + now], nt), apply: () => new RD(epoch + now).toString(), get: (t, k) => k === 'now' ? () => epoch + now : Reflect.get(t, k) });
  // the page's uncaught errors still reach the browser, as they would without the clock
  const report = e => N.setTimeout(() => { throw e }, 0);
  const flush = () => new Promise(r => { const c = new N.MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r() }; c.port2.postMessage(0) });
  // timers
  let tid = 0; const timers = new Map();
  const add = (fn, ms, args, every) => { ms = Math.max(0, +ms || 0); const id = ++tid; timers.set(id, { id, due: now + ms, ms, fn: typeof fn === 'function' ? fn : () => (0, W.eval)(String(fn)), args, every }); busy = realNow(); kick(); return id };
  if (!o.live) {
    W.setTimeout = (fn, ms, ...a) => add(fn, ms, a, false);
    W.setInterval = (fn, ms, ...a) => add(fn, ms, a, true);
    W.clearTimeout = W.clearInterval = id => { timers.delete(id) };
  }
  const next = limit => { let b = null; for (const t of timers.values()) if (t.due <= limit && (!b || t.due < b.due || (t.due === b.due && t.id < b.id))) b = t; return b };
  const fire = t => { if (t.every) t.due += Math.max(t.ms, 1); else timers.delete(t.id); try { t.fn(...t.args) } catch (e) { report(e) } };
  const runTimers = async limit => { for (let i = 0; i < 1000; i++) { const t = next(limit); if (!t) return; if (t.due > now) now = t.due; fire(t); await flush() } };
  // requestAnimationFrame: callbacks wait for the next step
  let rid = 0, rq = new Map();
  if (!o.live) {
    W.requestAnimationFrame = W.webkitRequestAnimationFrame = fn => { const id = ++rid; rq.set(id, fn); return id };
    W.cancelAnimationFrame = W.webkitCancelAnimationFrame = id => { rq.delete(id) };
  }
  // while the page loads, timers due now fire at once (virtual time stands still) so async start-up code runs
  const kick = () => { if (!loading || pumping) return; pumping = true; N.setTimeout(async () => { await runTimers(now); pumping = false; busy = realNow() }, 0) };
  // the camera hold (--camera): the page's own camera, held at a point and aim every time its matrix is updated
  let cam = null, lastCam = null;
  const lockCamera = () => {
    if (!o.camera || cam) return;
    let c = null; try { c = (0, W.eval)('typeof camera!=="undefined"&&camera&&camera.isCamera?camera:null') } catch { }
    c = c || lastCam; if (!c) return;
    cam = c; const [p, l] = o.camera, up = Object.getPrototypeOf(c).updateMatrixWorld;
    c.updateMatrixWorld = function (f) { this.position.set(p[0], p[1], p[2]); this.lookAt(l[0], l[1], l[2]); return up.call(this, f) };
  };
  const watchRenders = () => { const R = W.THREE && W.THREE.WebGLRenderer; if (!o.camera || !R || R.prototype.render.__scene) return; const r = R.prototype.render; R.prototype.render = function (sc, c) { if (c && c.isPerspectiveCamera) lastCam = c; return r.apply(this, arguments) }; R.prototype.render.__scene = 1 };
  let frame = 0;
  const api = {
    get now() { return now }, get frame() { return frame }, get t0() { return t0 }, get pending() { return { timers: timers.size, frames: rq.size } },
    // resolves once start-up is over: the page asks for an animation frame and no timer is due, or all is quiet for 1.5 s
    settle: (limitMs = 120000) => new Promise((res, rej) => {
      if (o.live) { // the live page: look for the camera now and then, and start at once
        const look = () => { watchRenders(); lockCamera(); if (o.camera && !cam) N.setTimeout(look, 200) }; look(); return res(0);
      }
      const t = realNow(), poll = () => {
        const due = next(now);
        if (!pumping && !due && (rq.size || realNow() - busy > 1500)) { loading = false; t0 = now; watchRenders(); lockCamera(); return res(now) }
        if (realNow() - t > limitMs) return rej(Error('the scene page did not finish starting in ' + limitMs / 1000 + ' s'));
        if (due && !pumping) kick();
        N.setTimeout(poll, 50);
      }; poll();
    }),
    // step until frame k: each step moves the clock by exactly 1/fps, fires the timers due on the way (each at its own
    // time), then runs the queued rAF callbacks with the new time
    goto: async k => {
      if (o.live) { frame = k; await new Promise(r => N.raf(() => N.raf(r))); return realNow() } // records what the live page shows now
      while (frame < k) {
        const to = t0 + (frame + 1) * step;
        await runTimers(to); now = to; frame++;
        const cbs = [...rq.values()]; rq = new Map();
        for (const f of cbs) { try { f(now) } catch (e) { report(e) } }
        await flush();
        if (o.camera && !cam) { watchRenders(); lockCamera() }
      }
      if (o.camera && !cam && frame > 0) throw Error('--camera: this page has no three.js camera to hold (no global `camera`, and no perspective camera passed to renderer.render), so --camera is not supported for it');
      return now;
    },
  };
  W.__scene = api;
  return api;
}

// ---------- the offline libraries ----------
function threeScript() {
  const f = findThree();
  if (!f) fail(THREE_MISSING);
  let src = fs.readFileSync(f, 'utf8');
  const m = src.match(/\nexport\s*\{([^}]*)\};?\s*$/);
  if (!m || /^\s*import\s/m.test(src)) fail('the bundled three.js is not one self-contained module, so it cannot be turned into a plain script');
  const names = m[1].split(',').map(x => x.trim()).filter(Boolean).map(x => { const [a, b] = x.split(/\s+as\s+/); return b ? `${b}: ${a}` : a });
  // a function around it keeps names like Audio and Clock off the page's global scope
  return `(function(){'use strict';\n${src.slice(0, m.index)}\nself.THREE = { ${names.join(', ')} };\n})();`.replace(/<\/script/gi, '<\\/script');
}
const DAT_STUB = `(function(){var el=function(){var d=document.createElement('div');d.className='dg';return d};
function make(){var e=el(),p=new Proxy(function(){},{get:function(t,k){if(k==='domElement')return e;if(k===Symbol.toPrimitive)return function(){return ''};if(k==='then')return undefined;if(k==='__controllers'||k==='__folders')return [];return p},apply:function(){return p},construct:function(){return make()}});return p}
window.dat=make();})();`;

// ---------- wrap ----------
const esc = s => s.replace(/<\//g, '<\\/').replace(/<!--/g, '<\\!--');
export function buildPage(html, { seed, fps, hide, camera, base, live = false }) {
  const warn = [];
  let three = false;
  html = html.replace(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>\s*<\/script>/gi, (tag, src) => {
    if (/(^|\/)three(\.min)?\.js(\?|$)/i.test(src)) { three = true; return '<script>' + threeScript() + '</script>' }
    if (/(^|\/)dat\.gui(\.min)?\.js(\?|$)/i.test(src)) return '<script>' + DAT_STUB + '</script>';
    if (/^(https?:)?\/\//i.test(src)) warn.push('still loads from the network: ' + src);
    return tag;
  });
  if (/<script[^>]*type\s*=\s*["']importmap["']/i.test(html) || /from\s+["']three["']/.test(html)) warn.push('loads three.js as an ES module; it is not swapped for the offline copy, and --camera may not find the camera');
  const head = (base ? `<base href="${base}">` : '') + (hide ? `<style>${hide}{display:none!important}</style>` : '')
    // film.set() changes the seed and the camera through the film page's __sceneOpt, read when the scene starts
    + `<script>(${shim.toString()})(window, Object.assign(${JSON.stringify({ seed, fps, camera, live })}, (function () { try { return window.parent !== window && window.parent.__sceneOpt } catch (e) { } })() || {}));</script>`;
  const at = html.match(/<head\b[^>]*>/i) || html.match(/<html\b[^>]*>/i) || html.match(/<!doctype[^>]*>/i);
  html = at ? html.slice(0, at.index + at[0].length) + head + html.slice(at.index + at[0].length) : head + html;
  return { html, warn, three };
}
export const camText = c => c ? c[0].join(',') + '>' + c[1].join(',') : '';
export function filmParams({ seed, camera }) {
  return [
    { name: 'seed', label: 'Random seed (the same seed gives the same film)', type: 'number', min: 0, max: 4294967295, step: 1, value: seed, live: true },
    { name: 'camera', label: 'Camera hold, x,y,z>lx,ly,lz (empty: the page\'s own camera)', type: 'text', value: camText(camera), live: true },
  ];
}
export function filmPage(srcdoc, { w, h, fps, seconds, warmup, seed, camera, live = false, setup = '' }) {
  const size = live ? 'width:100vw;height:100vh' : `width:${w}px;height:${h}px`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>scene film</title>
<style>html,body{margin:0;background:#000;overflow:hidden}iframe{position:fixed;left:0;top:0;${size};border:0;display:block}</style></head><body>
<script>
// made by scene.mjs wrap: the scene runs in the iframe on a virtual clock; draw(t) steps it to frame (warmup + t) * fps.
// LIVE (--interactive yes): the page keeps its own clock, UI and input; draw(t) records what it shows at that moment.
const SRC = ${esc(JSON.stringify(srcdoc))};
const FPS = ${fps}, WARM = Math.round(${warmup} * FPS), LIVE = ${live}, SETUP = ${esc(JSON.stringify(live ? '' : setup))};
window.__sceneOpt = ${JSON.stringify({ seed, camera: camera || null })};
const PARAMS = ${JSON.stringify(filmParams({ seed, camera }))};
let fr = null, chain = Promise.resolve(), lastT = 0;
const scene = () => fr.contentWindow.__scene;
// a fresh copy of the page: fresh seeded random, clock at 0 (this is how a jump back starts over)
const boot = () => new Promise((res, rej) => {
  if (fr) fr.remove();
  fr = document.createElement('iframe'); fr.setAttribute('scrolling', 'no');
  fr.onload = () => { if (!fr.contentWindow.__scene) return rej(Error('the scene page did not run the clock')); scene().settle().then(() => { if (SETUP) fr.contentWindow.eval(SETUP) }).then(res, rej) };
  fr.srcdoc = SRC; document.body.appendChild(fr);
});
const draw = t => (chain = chain.then(async () => {
  lastT = t; const k = WARM + Math.round(t * FPS);
  if (k < scene().frame && !LIVE) await boot();
  await scene().goto(k);
}));
// set({ seed, camera }): both are live; the scene starts again with them and the current t is drawn again
const set = (p = {}) => {
  const o = Object.assign({}, window.__sceneOpt);
  for (const [k, v] of Object.entries(p)) {
    if (k === 'seed') { const n = +v; if (!Number.isInteger(n) || n < 0 || n > 4294967295) throw Error('seed must be a whole number from 0 to 4294967295'); o.seed = n }
    else if (k === 'camera') {
      if (v === '' || v == null) o.camera = null;
      else { const c = String(v).split('>').map(q => q.split(',').map(Number)); if (c.length !== 2 || c.some(q => q.length !== 3 || q.some(n => !isFinite(n)))) throw Error('camera must look like x,y,z>lx,ly,lz'); o.camera = c }
    } else throw Error('unknown setting ' + k + ' (it takes seed and camera)');
  }
  window.__sceneOpt = o;
  for (const q of PARAMS) q.value = q.name === 'seed' ? o.seed : o.camera ? o.camera[0].join(',') + '>' + o.camera[1].join(',') : '';
  return (chain = chain.then(boot)).then(() => draw(lastT));
};
window.film = { seconds: ${seconds}, fps: FPS, live: LIVE, params: PARAMS, set, draw, get page() { return fr && fr.contentWindow } };
window.film.ready = boot().then(() => draw(0));
</script></body></html>`;
}

const FLAGS = { wrap: ['out', 'seconds', 'size', 'fps', 'seed', 'warmup', 'hide', 'camera', 'interactive'], test: ['no-browser'], scenes: [] };
function parse(cmd, list) {
  const a = { _: [] };
  for (let i = 0; i < list.length; i++) {
    const x = list[i];
    if (!x.startsWith('--')) { a._.push(x); continue }
    const k = x.slice(2);
    if (!FLAGS[cmd].includes(k)) fail(`unknown flag ${x} for ${cmd} (it takes ${FLAGS[cmd].map(f => '--' + f).join(' ') || 'no flags'})`);
    if (k === 'no-browser') { a[k] = true; continue }
    if (i + 1 >= list.length || list[i + 1].startsWith('--')) fail(`${x} needs a value`);
    a[k] = list[++i];
  }
  return a;
}
const num = (v, name, lo, hi, d) => { if (v === undefined) return d; const n = +v; if (!Number.isFinite(n) || n < lo || n > hi) fail(`${name} must be a number from ${lo} to ${hi}, not "${v}"`); return n };

export function wrap(a) {
  const src = a._[0];
  if (!src) fail('wrap needs a page: node scripts/scene.mjs wrap <page.html | koi> --out <folder>');
  if (!a.out) fail('wrap needs --out <folder>');
  if (a._.length > 1) fail(`wrap takes one page, not "${a._.join(' ')}"`);
  const sc = SCENES[src];
  const file = sc ? sc.file : path.resolve(src);
  if (!fs.existsSync(file)) fail(sc ? `the bundled scene ${src} is not in this copy of Odysseus (${path.relative(skill, file).replace(/\\/g, '/')}; installed plugins leave it out): get the full repo: git clone https://github.com/shihaanhussain/odysseus, or wrap your own page.html` : `page not found: ${file}`);
  if (!sc && !/\.html?$/i.test(file)) fail(`the page must be an .html file, not ${path.basename(file)}`);
  const seconds = num(a.seconds, '--seconds', 0.1, 3600, 10), fps = num(a.fps, '--fps', 1, 120, 24), warmup = num(a.warmup, '--warmup', 0, 600, 2);
  const seed = num(a.seed, '--seed', 0, 4294967295, 1);
  const size = a.size || '1920x1080', sm = size.match(/^(\d{2,5})x(\d{2,5})$/);
  if (!sm) fail(`--size must look like 1920x1080, not "${size}"`);
  const [w, h] = [+sm[1], +sm[2]];
  let camera;
  if (a.camera !== undefined) {
    const cm = a.camera.split('>').map(p => p.split(',').map(Number));
    if (cm.length !== 2 || cm.some(p => p.length !== 3 || p.some(n => !Number.isFinite(n)))) fail(`--camera must look like "x,y,z>lx,ly,lz", not "${a.camera}"`);
    camera = cm;
  }
  if (a.interactive !== undefined && !/^(yes|no)$/.test(a.interactive)) fail(`--interactive must be yes or no, not "${a.interactive}"`);
  const live = a.interactive === 'yes';
  // interactive: the page keeps its own UI (only an explicit --hide applies)
  const hide = [!live && sc && sc.hide, a.hide].filter(Boolean).join(',');
  const base = sc ? null : pathToFileURL(path.dirname(file) + path.sep).href;
  const { html, warn } = buildPage(fs.readFileSync(file, 'utf8'), { seed, fps, hide, camera, base, live });
  fs.mkdirSync(a.out, { recursive: true });
  const out = path.join(a.out, 'film.html');
  const kept = put(out, filmPage(html, { w, h, fps, seconds, warmup, seed, camera, live, setup: sc && sc.setup })); // hand edits of an earlier version stay
  if (kept.how === 'clash' || kept.how === 'aside') fail(say(out, kept)); if (kept.how === 'merged' || kept.old) console.log(say(out, kept));
  for (const x of warn) console.log('note: ' + x);
  console.log(`wrote ${out} (${w}x${h}, ${seconds} s at ${fps} fps, seed ${seed}, ${live ? 'interactive: real clock, own UI' : warmup + ' s warm-up'})`);
  console.log(`render: node scripts/render.mjs "${out}" "${path.join(a.out, 'scene.mp4')}" --fps ${fps} --shape ${w}x${h}`);
  return out;
}

// ---------- test ----------
const TEST_PAGE = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;background:#123">
<canvas id="c" width="320" height="180"></canvas><script>
const g = document.getElementById('c').getContext('2d'); window.log = []; window.tlog = []; const jit = Math.random() * 200;
class Cam { constructor() { this.isCamera = true; this.position = { x: 0, set(x) { this.x = x } } } lookAt() { } updateMatrixWorld() { } }
var camera = new Cam(); // stands in for a three.js camera, for the --camera hold
setTimeout(() => tlog.push(['t250', performance.now()]), 250);
let n = 0; const iv = setInterval(() => { tlog.push(['i100', performance.now()]); if (++n === 3) clearInterval(iv) }, 100);
function f(ts) { log.push(ts); camera.updateMatrixWorld(); const x = (performance.now() / 8 + jit + camera.position.x * 40) % 300;
  g.fillStyle = '#123'; g.fillRect(0, 0, 320, 180); g.fillStyle = '#fc0'; g.fillRect(x, 40 + Math.random() * 100, 20, 20); requestAnimationFrame(f) }
requestAnimationFrame(f);
</script></body></html>`;

async function nodeClock(seed, frames) { // the test page's logic, against the clock in Node with fake globals
  const W = { Math: Object.create(Math), performance: { now: () => 0 }, Date, setTimeout, MessageChannel, eval: () => null };
  const S = shim(W, { seed, fps: 24 });
  const log = [], tlog = [], rnd = [];
  W.setTimeout(() => tlog.push(['t250', W.performance.now()]), 250);
  let n = 0; const iv = W.setInterval(() => { tlog.push(['i100', W.performance.now()]); if (++n === 3) W.clearInterval(iv) }, 100);
  const f = ts => { log.push(ts); rnd.push(W.Math.random()); W.requestAnimationFrame(f) }; W.requestAnimationFrame(f);
  await S.settle(5000); await S.goto(frames);
  return { log, tlog, rnd, date: W.Date.now(), dateObj: new W.Date().getTime() };
}

async function test(a) {
  let bad = 0, n = 0;
  const T = (name, ok) => { n++; if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + name) };
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  // the clock, in Node
  const A = await nodeClock(1, 30), B = await nodeClock(1, 30), C = await nodeClock(2, 30), R = await nodeClock(1, 12);
  T('clock: the same seed gives the same random numbers', same(A.rnd, B.rnd) && A.rnd.length === 30);
  T('clock: another seed gives other numbers', !same(A.rnd, C.rnd));
  T('clock: a replay from the start gives the same frame (seek back)', same(R.rnd, A.rnd.slice(0, 12)) && same(R.log, A.log.slice(0, 12)));
  T('clock: each frame moves the clock exactly 1/fps', A.log.every((t, i) => Math.abs(t - (i + 1) * 1000 / 24) < 1e-9));
  T('clock: timers fire at their virtual times (250; 100, 200, 300)', same(A.tlog, [['i100', 100], ['i100', 200], ['t250', 250], ['i100', 300]]));
  T('clock: Date.now and new Date() follow the clock', A.date - Date.UTC(2026, 0, 1, 12) === 1250 && A.dateObj === A.date);
  // the page wrapper, in Node
  const { html } = buildPage(TEST_PAGE, { seed: 1, fps: 24, hide: '#x', camera: null });
  T('wrap: the clock is injected before the page\'s own scripts', html.indexOf('__scene') < html.indexOf('window.log') && html.indexOf('__scene') > html.indexOf('<head>'));
  const cdn = buildPage('<html><head><script src="https://cdn.example/three.min.js"></script><script src="https://cdn.example/dat.gui.min.js"></script><script src="https://cdn.example/other.js"></script></head></html>', { seed: 1, fps: 24 });
  T('wrap: a CDN three.js and dat.gui become offline copies, other network scripts are listed', cdn.three && /self\.THREE = \{/.test(cdn.html) && !/three\.min\.js/.test(cdn.html) && cdn.warn.length === 1 && /other\.js/.test(cdn.warn[0]));
  // params: valid entries, and each live one changes the state (Node: the clock's camera hold moves the camera)
  const fp = filmPage('<p>', { w: 320, h: 180, fps: 24, seconds: 3, warmup: 0, seed: 5, camera: [[1, 2, 3], [0, 0, 0]] });
  const listed = JSON.parse(fp.match(/const PARAMS = (\[.*\]);/)[1]);
  const valid = p => typeof p.name === 'string' && typeof p.label === 'string' && ['number', 'choice', 'color', 'bool', 'text'].includes(p.type) && typeof p.live === 'boolean' && p.value !== undefined && (p.type !== 'number' || (p.min <= p.value && p.value <= p.max));
  T('params: seed and camera are listed, valid and live', same(listed.map(p => p.name), ['seed', 'camera']) && listed.every(valid) && listed.every(p => p.live) && listed[0].value === 5 && listed[1].value === '1,2,3>0,0,0' && /window\.film = \{[^}]*params: PARAMS, set,/.test(fp));
  {
    class Cam { constructor() { this.isCamera = true; this.position = { x: 0, set(x) { this.x = x } } } lookAt() { } updateMatrixWorld() { } }
    const cam = new Cam(), W = { Math: Object.create(Math), performance: {}, Date, setTimeout, MessageChannel, eval: () => cam };
    const S = shim(W, { seed: 1, fps: 24, camera: [[4, 0, 0], [0, 0, 0]] });
    W.requestAnimationFrame(function f() { cam.updateMatrixWorld(); W.requestAnimationFrame(f) });
    await S.settle(5000); await S.goto(2);
    T('params: the camera hold moves the page camera (Node)', cam.position.x === 4);
  }
  if (a['no-browser']) { console.log('skip  browser part (--no-browser)'); return done() }
  // the browser, for real
  const { open, temp } = await import('./browser.mjs');
  const dir = temp(), page = path.join(dir, 'square.html'); fs.writeFileSync(page, TEST_PAGE);
  const film = seed => { const d = path.join(dir, 's' + seed); wrap({ _: [page], out: d, seed: String(seed), fps: '24', warmup: '0.5', seconds: '3', size: '320x180' }); return path.join(d, 'film.html') };
  let b;
  const quiet = console.log; console.log = () => { };
  let f1, f2; try { f1 = film(1); f2 = film(2) } finally { console.log = quiet }
  try { b = await open(pathToFileURL(f1).href, 320, 180) } catch (e) { console.log('skip  browser part: ' + e.message.split('\n')[0]); fs.rmSync(dir, { recursive: true, force: true }); return done() }
  const shot = async t => { await b.run(`Promise.resolve(film.draw(${t})).then(paint)`); return (await b.shot()).toString('base64') };
  try {
    const s1 = await shot(1), s1b = await shot(1), s2 = await shot(2), back = await shot(1);
    T('browser: t then t again gives the same frame', s1 === s1b);
    T('browser: the square moves (t = 1 and t = 2 differ)', s1 !== s2);
    T('browser: a jump back gives the same frame', back === s1);
    const s25 = await shot(2.5);
    const log = await b.run('film.page.log'), tl = await b.run('film.page.tlog'), st = 1000 / 24;
    T('browser: the clock moves exactly 1/fps per frame', log.length > 10 && log.every((t, i) => i === 0 || Math.abs(t - log[i - 1] - st) < 1e-9));
    T('browser: timers fire at their virtual times', same(tl, [['i100', 100], ['i100', 200], ['t250', 250], ['i100', 300]]));
    T('browser: the page threw no errors', b.errors.length === 0);
    const ps = await b.run('film.params.map(p => p.name + ":" + p.live).join()');
    await b.run('film.set({ seed: 2 }).then(paint)'); const sSeed = (await b.shot()).toString('base64');
    await b.run('film.set({ seed: 1 }).then(paint)'); const sBack = (await b.shot()).toString('base64');
    await b.run('film.set({ camera: "5,0,0>0,0,0" }).then(paint)'); const sCam = (await b.shot()).toString('base64');
    T('browser: film.set on each live param (seed, camera) changes the frame, and seed 1 again gives it back', ps === 'seed:true,camera:true' && sSeed !== s25 && sBack === s25 && sCam !== s25);
    await b.run('film.set({ camera: "" })');
    await b.close();
    b = await open(pathToFileURL(f1).href, 320, 180);
    T('browser: the same seed gives the same frames in a new browser', (await shot(1)) === s1 && (await shot(2)) === s2);
    await b.close();
    b = await open(pathToFileURL(f2).href, 320, 180);
    T('browser: another seed gives another frame', (await shot(1)) !== s1);
  } finally { await b.close(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
  return done();
  function done() { console.log(bad ? `${bad} of ${n} failed` : `all ${n} passed`); process.exitCode = bad ? 1 : 0 }
}

// ---------- the command line ----------
async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  if (!cmd || !FLAGS[cmd]) fail(`${cmd ? 'unknown command ' + cmd : 'no command'}: use scenes, wrap <page.html | koi> --out <folder>, or test`);
  const a = parse(cmd, rest);
  if (cmd === 'scenes') { if (a._.length) fail('scenes takes nothing more'); for (const [k, v] of Object.entries(SCENES)) console.log(`${k}  ${v.about}  (from ${v.from})`); return }
  if (cmd === 'wrap') return void wrap(a);
  if (a._.length) fail('test takes no names');
  return test(a);
}
if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url)))
  main().catch(e => { console.error('scene: ' + (e instanceof Refuse ? e.message : e.message || String(e))); process.exit(1) });
