import './oops.js'; // plain-English errors
// Shared by heart.mjs, yarn.mjs, terrainviewer.mjs and llmatlas.mjs: turns a bundled interactive web page into a film page
// (window.film = { seconds, ready, draw(t), params, set }) that render.mjs records like any other.
// The page runs in an iframe on the virtual clock of scene.mjs (its shim: performance.now, Date, rAF and timers follow
// the film, Math.random is seeded), so draw(t) gives the same picture every time, also after a jump back (the iframe is
// loaded fresh and stepped forward again). This file adds what scene.mjs leaves on a real clock:
//   - CSS animations and transitions and element.animate() (all Web Animations): paused and moved by hand to the
//     virtual time, frame by frame, so a class change or a flash lands on the same frame every time;
//   - a ready signal: a page that loads a model or builds a world after its scripts run sets window.__sceneReady
//     (a promise) and the film waits for it before the first frame (the virtual clock stands still meanwhile);
//   - the settings: film.params lists them, film.set({ name: value }) checks them with the scene's own apply function
//     (the same code runs in Node and in the page), loads the page again with them and draws the same t again.
// --interactive yes (live) leaves the page's own clock, controls and input alone; the contract stays on the page.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPage } from './scene.mjs';

// runs inside the scene page, after the clock: the options from the film page (or the defaults when opened alone)
const optScript = defaults => `<script>window.__opt=(function(){try{return window.parent!==window&&window.parent.__sceneOpt}catch(e){}})()||${JSON.stringify(defaults).replace(/</g, '\\u003c')};</script>`;

// Web Animations on the virtual clock: every animation is paused when first seen and its currentTime set from
// performance.now() (virtual). Seen in the first rAF of each frame, and again after each step (__afterStep), so a
// stepped and a jumped film agree.
const ANIM = `<script>(function(){
  var seen = new Map(), step = 1000 / (window.__opt && window.__opt.fps || 24);
  function sync(late){
    var now = performance.now(), list = document.getAnimations ? document.getAnimations() : [];
    for (var i = 0; i < list.length; i++) { var a = list[i];
      if (!seen.has(a)) { seen.set(a, late ? now + step : now); try { a.pause() } catch (e) {} }
      try { a.currentTime = Math.max(0, now - seen.get(a)) } catch (e) {} }
  }
  window.__afterStep = function(){ sync(true) };
  requestAnimationFrame(function f(){ requestAnimationFrame(f); sync(false) });
})();</script>`;

// the scene page's HTML, ready to go into the film page: the clock first (scene.mjs), then the options, then the
// scene's own head scripts (head), then the page
export function scenePage(html, { opts, defaults = opts, fps, base, live = false, hide = '', head = '' }) {
  const extra = optScript({ ...defaults, fps }) + (live ? '' : ANIM) + head;
  const at = html.match(/<head\b[^>]*>/i);
  html = at ? html.slice(0, at.index + at[0].length) + extra + html.slice(at.index + at[0].length) : extra + html;
  const { html: out, warn } = buildPage(html, { seed: opts.seed >>> 0, fps, hide, camera: null, base, live });
  return { html: out, warn };
}

const esc = s => s.replace(/<\//g, '<\\/').replace(/<!--/g, '<\\!--');
// the film page. apply(opts, patch) -> new opts (throws one line); paramsOf(opts) -> the params list. Both are plain
// functions with no outside names, sent to the page as text.
export function filmShell(srcdoc, { w, h, fps, seconds, warmup, opts, apply, paramsOf, live = false, title = 'film', readyMs = 120000 }) {
  const size = live ? 'width:100vw;height:100vh' : `width:${w}px;height:${h}px`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>
<style>html,body{margin:0;background:#000;overflow:hidden}iframe{position:fixed;left:0;top:0;${size};border:0;display:block}</style></head><body>
<script>
// made by an Odysseus scene script (scripts/livefilm.js): the scene runs in the iframe on a virtual clock;
// draw(t) steps it to frame (warmup + t) * fps. LIVE: the page keeps its own clock, controls and input.
const SRC = ${esc(JSON.stringify(srcdoc))};
const FPS = ${fps}, WARM = Math.round(${warmup} * FPS), LIVE = ${live}, READY_MS = ${readyMs};
const apply = ${apply.toString()};
const paramsOf = ${paramsOf.toString()};
window.__sceneOpt = Object.assign(${JSON.stringify(opts)}, { camera: null, fps: FPS });
let fr = null, chain = Promise.resolve(), lastT = 0;
const scene = () => fr.contentWindow.__scene;
// a fresh copy of the page: fresh seeded random, clock at 0 (this is how a jump back starts over)
const boot = () => new Promise((res, rej) => {
  if (fr) fr.remove();
  fr = document.createElement('iframe'); fr.setAttribute('scrolling', 'no'); fr.setAttribute('allow', 'autoplay');
  fr.onload = () => {
    const W = fr.contentWindow; if (!W.__scene) return rej(Error('the scene page did not run the clock'));
    scene().settle().then(() => {
      if (!W.__sceneReady) return res();
      let done = false; setTimeout(() => { if (!done) rej(Error('the scene did not get ready in ' + READY_MS / 1000 + ' s')) }, READY_MS);
      W.__sceneReady.then(() => { done = true; res() }, e => { done = true; rej(e) });
    }, rej);
  };
  fr.srcdoc = SRC; document.body.appendChild(fr);
});
const draw = t => (chain = chain.then(async () => {
  lastT = t; const k = WARM + Math.round(t * FPS);
  if (k < scene().frame && !LIVE) await boot();
  await scene().goto(k);
  const W = fr.contentWindow; if (W.__afterStep) W.__afterStep();
}));
// set({ name: value }): checked by the scene's own rules, then the page starts again with them and draws the same t
const set = (p = {}) => {
  window.__sceneOpt = Object.assign(apply(Object.assign({}, window.__sceneOpt), p), { camera: null, fps: FPS });
  window.film.params = paramsOf(window.__sceneOpt);
  return (chain = chain.then(boot)).then(() => draw(lastT));
};
window.film = { seconds: ${seconds}, fps: FPS, live: LIVE, params: paramsOf(window.__sceneOpt), set, draw, get page() { return fr && fr.contentWindow } };
window.film.ready = boot().then(() => draw(0));
</script></body></html>`;
}

// ---------- shared by the four scripts: flags, checks, the params rules ----------
export class Refuse extends Error { }
export const fail = m => { throw new Refuse(m) };
// --flag value pairs; unknown flags and missing values are refused in one line
export function parseFlags(list, allowed) {
  const a = { _: [] };
  for (let i = 0; i < list.length; i++) {
    const x = list[i];
    if (!x.startsWith('--')) { a._.push(x); continue }
    const k = x.slice(2);
    if (!allowed.includes(k)) fail(`unknown flag ${x} (it takes ${allowed.map(f => '--' + f).join(' ')})`);
    if (i + 1 >= list.length || list[i + 1].startsWith('--')) fail(`${x} needs a value`);
    a[k] = list[++i];
  }
  return a;
}
export const num = (v, name, lo, hi, d, whole = false) => {
  if (v === undefined) return d; const n = +v;
  if (v === '' || !Number.isFinite(n) || n < lo || n > hi || (whole && !Number.isInteger(n))) fail(`${name} must be ${whole ? 'a whole number' : 'a number'} from ${lo} to ${hi}, not "${v}"`);
  return n;
};
export const oneOf = (v, name, list, d) => { if (v === undefined) return d; if (!list.includes(v)) fail(`${name} must be ${list.join(', ').replace(/, ([^,]*)$/, ' or $1')}, not "${v}"`); return v };
export function sizeOf(s, d = '1920x1080') { const m = /^(\d{2,5})x(\d{2,5})$/.exec(s || d); if (!m || +m[1] < 16 || +m[2] < 16) fail(`--size must look like ${d}, not "${s}"`); if (+m[1] > 8192 || +m[2] > 8192) fail(`--size is at most 8192 on each side, not "${s}"`); return [+m[1], +m[2]] }
// a param list is valid: 3 to 6 entries, each with a name, label, type, value and live flag, numbers in range, choices listed
export function validParams(ps) {
  const TYPES = ['number', 'choice', 'color', 'bool', 'text'];
  return Array.isArray(ps) && ps.length >= 3 && ps.length <= 6 && ps.every(p => p.name && p.label && TYPES.includes(p.type) && p.value !== undefined && typeof p.live === 'boolean'
    && (p.type !== 'number' || (p.min < p.max && p.step > 0 && p.value >= p.min && p.value <= p.max))
    && (p.type !== 'choice' || (Array.isArray(p.options) && p.options.includes(p.value))));
}
// a WAV from Float32 channels (16-bit, as foley.mjs writes them)
export function wavBuffer(L, R, sr = 44100) {
  const n = L.length, b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVE', 8); b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4); b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 46 + i * 4) }
  return b;
}
// text patches on an upstream file: each must match exactly the number of times given, so an upstream change is
// caught at once (a plain refusal) instead of making a page that quietly does the wrong thing
export function patch(src, list, what) {
  for (const [from, to, times = 1] of list) {
    const n = typeof from === 'string' ? src.split(from).length - 1 : (src.match(new RegExp(from.source, from.flags.includes('g') ? from.flags : from.flags + 'g')) || []).length;
    if (n !== times) fail(`${what} has changed upstream: expected ${times} match${times === 1 ? '' : 'es'} for ${String(from).slice(0, 60)}, found ${n}`);
    src = typeof from === 'string' ? src.split(from).join(to) : src.replace(new RegExp(from.source, from.flags.includes('g') ? from.flags : from.flags + 'g'), to);
  }
  return src;
}
// node script runs main() only when run directly
export const isMain = (argv1, url) => { try { return !!argv1 && (fs.realpathSync(path.resolve(argv1)) === fs.realpathSync(fileURLToPath(url))) } catch { return false } };
