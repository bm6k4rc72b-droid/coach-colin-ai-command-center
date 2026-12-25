import './oops.js'; // plain-English errors
// An optional high-quality render pass for three.js films: every frame is path traced (light that bounces, soft
// shadows, glass, mirror and rough reflections) with three-gpu-pathtracer on the film's own scene and camera, then
// recorded by render.mjs like any frame. Slow on purpose: seconds to minutes a frame instead of milliseconds.
//   node scripts/pathtrace.mjs wrap <film.html> [--samples 64] [--bounces 5] [--tiles 2] [--out <film-pathtrace.html>]
//        writes a copy of the film page (beside it, so its own paths still work) whose film.draw(t) draws the frame
//        as usual and then path traces it with --samples samples a pixel (1 to 4096) and --bounces light bounces
//        (1 to 20); --tiles n splits each sample into n x n tiles so a big frame never stalls the graphics card.
//        Prints the render.mjs command. The noise is fixed per frame (stable noise), so draw(t) gives the same
//        picture every time and the film does not crawl.
//   node scripts/pathtrace.mjs compare <film.html> [--at 2] [--samples 64] [--bounces 5] [--out <folder>]
//        draws one time both ways and writes <out>/raster.png, <out>/pathtrace.png and <out>/compare.jpg (side by
//        side), with the time each took.
//   node scripts/pathtrace.mjs test      self-test (the browser part path traces a small scene if a browser starts)
// For film tools (opt in with a --pathtrace <samples> flag on make):
//   import { addPathtrace } from './pathtrace.mjs';  html = addPathtrace(html, { samples, bounces })
// What it traces: meshes with MeshStandardMaterial / MeshPhysicalMaterial (colour, roughness, metalness, maps,
// transmission and ior for glass, emissive), lights (directional, point, spot, rect area), the scene's background
// and an equirectangular or cube environment. A ShaderMaterial (custom water, a GPU-displaced terrain) is traced
// as plain white geometry, and points, lines, sprites and DOM overlays are not traced: such films are not for this
// pass. A second view drawn into a corner of the same canvas is covered by the traced main view.
// Needs WebGL2 with float render targets: render with FILM_GPU=1 (in software GL a 64-sample 720p frame takes minutes).
// Built from: gkjohnson/three-gpu-pathtracer 0.0.23 (MIT, the WebGL path tracer, which works with three r170;
// later versions need r180 and then WebGPU) and gkjohnson/three-mesh-bvh 0.8.3 (MIT), only the files the WebGL
// path tracer imports, in vendor/pathtrace (see its NOTICES.md).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { hookScript, rewriteHtml, FIND } from './threehook.mjs';
import { threePath } from './three-path.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), skill = path.join(here, '..');
export const VENDOR = path.join(skill, 'vendor', 'pathtrace');
const fail = m => { const e = Error(m); e.plain = true; throw e; };
const url = p => pathToFileURL(p).href;
// the import map entries the path tracer needs, added to the film page and to every scene iframe it makes
export function pathtraceImports() {
  return {
    'three-gpu-pathtracer': url(path.join(VENDOR, 'three-gpu-pathtracer', 'index.js')),
    'three-mesh-bvh': url(path.join(VENDOR, 'three-mesh-bvh', 'index.js')),
    'three/examples/jsm/postprocessing/Pass.js': url(path.join(skill, 'vendor', 'three-addons', 'postprocessing', 'Pass.js')),
  };
}

// runs in the frame that holds the scene (W): one path traced frame, drawn over the canvas, then the page's own
// renders are held off until the next film.draw. Timers: the scene clock of livefilm.js and scene.mjs holds
// setTimeout still, and three's compileAsync polls with it, so the parent's real one is lent while this runs.
const PT = `(function(W){
  var reg = W.__ody3, pt = null, T = null;
  W.__odyPT = { tracer: function(){ return pt; }, frame: function(o){
    var t0 = Date.now(), real = W.parent !== W ? W.parent : null, keep = W.setTimeout;
    var sleep = function(ms){ return new Promise(function(r){ (real || W).setTimeout(r, ms); }); };
    return W.eval('Promise.all([import("three"), import("three-gpu-pathtracer")])').then(function(mods){
      T = mods[0]; var m = reg.main(); if (!m) throw Error('the path tracer found no three.js scene on the page');
      var r = m.renderer; if (real) W.setTimeout = function(f, ms){ return real.setTimeout(f, ms); };
      if (!pt || pt._renderer !== r) { pt = new mods[1].WebGLPathTracer(r); pt.renderDelay = 0; pt.fadeDuration = 0; pt.minSamples = 0; pt.dynamicLowRes = false; pt.rasterizeScene = false; pt.stableNoise = true;
        // the stratified sampler (0.0.23's default) leaves a fixed blue-noise maze that never converges here; Sobol converges
        pt._pathTracer.material.setDefine('RANDOM_TYPE', 1); }
      pt.tiles.set(o.tiles, o.tiles); pt.bounces = o.bounces; pt.filterGlossyFactor = 0.5; pt.transmissiveBounces = Math.max(4, o.bounces);
      reg.hold = false;
      // a PMREM environment (RoomEnvironment, an HDR through PMREMGenerator) lives only on the GPU: the path tracer
      // reads pixels, so it gets a cube map baked from it once (the scene keeps its own)
      var env = m.scene.environment, swap = null;
      if (env && !env.isCubeTexture && !(env.image && env.image.data)) {
        if (!reg.ptEnv || reg.ptEnv.src !== env) { var crt = new T.WebGLCubeRenderTarget(512, { type: T.HalfFloatType }), cc = new T.CubeCamera(0.1, 10, crt), tmp = new T.Scene(); tmp.background = env; reg.full(r, T.Vector4, function(){ cc.update(r, tmp); }); reg.ptEnv = { src: env, tex: crt.texture }; }
        swap = env; m.scene.environment = reg.ptEnv.tex;
      }
      var built = Date.now(); try { pt.setScene(m.scene, m.camera); } finally { if (swap) m.scene.environment = swap; } built = Date.now() - built;
      // samples run in steps; while the trace shader compiles (async, on the first frame) nothing is drawn, so wait
      var t1 = Date.now(), compileMs = 0, need = o.samples, steps = 0, limit = Date.now() + 1800000;
      var step = function(){
        if (pt.samples >= need) return Promise.resolve();
        if (Date.now() > limit) return Promise.reject(Error('the path tracer did not finish a frame in 30 minutes'));
        if (pt.isCompiling) { var c = Date.now(); return sleep(20).then(function(){ compileMs += Date.now() - c; return step(); }); }
        reg.full(r, T.Vector4, function(){ pt.renderSample(); }); steps++;
        return (steps % 8 ? Promise.resolve() : sleep(0)).then(step);
      };
      return step().then(function(){
        r.getContext().finish(); reg.hold = true;
        return { samples: pt.samples, steps: steps, buildMs: built, compileMs: compileMs, traceMs: Date.now() - t1 - compileMs, totalMs: Date.now() - t0 };
      });
    }).finally(function(){ W.setTimeout = keep; });
  } };
  return true;
})`;

// the film page side: film.draw(t) = the page's own draw, then one path traced frame
const WRAP = (o) => `<script>(function(){
  var O = ${JSON.stringify(o)};
  var release = function(){ (function w(x){ try { if (x.__ody3) x.__ody3.hold = false; for (var i = 0; i < x.frames.length; i++) w(x.frames[i]); } catch (e) {} })(window); };
  var trace = function(){ var W = ${FIND}; if (!W) return Promise.reject(Error('the path tracer found no three.js renderer on the page'));
    if (!W.__odyPT) (${PT})(W); return W.__odyPT.frame(O).then(function(s){ window.film.pathtrace.last = s; return s; }); };
  (function wrap(){
    var f = window.film; if (!f || !f.draw) return setTimeout(wrap, 10);
    if (f.pathtrace) return; var d0 = f.draw, s0 = f.set;
    f.pathtrace = Object.assign({ last: null }, O);
    f.draw = function(t){ release(); return Promise.resolve(d0.call(f, t)).then(trace); };
    if (typeof s0 === 'function') f.set = function(p){ release(); return Promise.resolve(s0.call(f, p)).then(trace); };
  })();
})();</script>`;

export function checkOpts({ samples = 64, bounces = 5, tiles = 2 } = {}) {
  samples = +samples; bounces = +bounces; tiles = +tiles;
  if (!Number.isInteger(samples) || samples < 1 || samples > 4096) fail('--samples must be a whole number from 1 to 4096');
  if (!Number.isInteger(bounces) || bounces < 1 || bounces > 20) fail('--bounces must be a whole number from 1 to 20');
  if (!Number.isInteger(tiles) || tiles < 1 || tiles > 8) fail('--tiles must be a whole number from 1 to 8');
  return { samples, bounces, tiles };
}
// for film tools: the film page with the path traced pass added (the page must set window.film)
export function addPathtrace(html, opts = {}) {
  const o = checkOpts(opts);
  if (!fs.existsSync(path.join(VENDOR, 'three-gpu-pathtracer', 'index.js'))) fail(`the path tracer is not in this copy of Odysseus (${VENDOR}); get the full repo`);
  const imports = pathtraceImports();
  // three itself, for a page that loads it by a relative path and has no import map
  if (!/<script\b[^>]*importmap/i.test(html)) imports.three = url(threePath());
  html = rewriteHtml(html, imports);
  return /<\/body>/i.test(html) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, WRAP(o) + '</body>') : html + WRAP(o);
}

function parse(rest, allowed) {
  const a = { _: [] };
  for (let i = 0; i < rest.length; i++) { const k = rest[i]; if (!k.startsWith('--')) { a._.push(k); continue; } const n = k.slice(2); if (!allowed.includes(n)) fail(`unknown flag ${k}; this command takes --${allowed.join(', --')}`); const v = rest[++i]; if (v === undefined || v.startsWith('--')) fail(`${k} needs a value`); a[n] = v; }
  return a;
}
// the film's own picture size (its biggest canvas or frame), frame rate and length, read from the page in a browser
async function filmInfo(file) {
  const { open, findBrowser } = await import('./browser.mjs');
  if (!findBrowser()) return null;
  let b; try { b = await open(url(file), 1920, 1080); } catch (e) { fail(`${path.basename(file)} is not a film page the path tracer can wrap (${e.message.split('\n')[0]}); it needs window.film = { seconds, draw(t) }`); }
  try {
    return await b.run(`(()=>{let best=[0,0];for(const e of document.querySelectorAll('canvas,iframe')){const r=e.getBoundingClientRect();if(r.width*r.height>best[0]*best[1])best=[Math.round(r.width),Math.round(r.height)]}return {size:best,fps:+window.film.fps||0,seconds:+window.film.seconds||0}})()`);
  } finally { await b.close(); }
}
// how to set FILM_GPU for one command in the shell this runs in: PowerShell on Windows (cmd.exe has its own form), sh elsewhere
export function gpuCommand(cmd, platform = process.platform) {
  return platform === 'win32' ? [`PowerShell: $env:FILM_GPU = '1'; ${cmd}`, `cmd.exe:    set FILM_GPU=1 && ${cmd}`] : [`FILM_GPU=1 ${cmd}`];
}
async function wrap(rest) {
  const a = parse(rest, ['samples', 'bounces', 'tiles', 'out']), film = a._[0];
  if (!film) fail('usage: node scripts/pathtrace.mjs wrap <film.html> [--samples 64] [--bounces 5] [--out <file>]');
  if (!fs.existsSync(film)) fail('film page not found: ' + path.resolve(film));
  const o = checkOpts(a), out = path.resolve(a.out || film.replace(/(\.html?)?$/i, '-pathtrace.html')), html = fs.readFileSync(film, 'utf8');
  // only a film page: the wrapper hangs the tracer on window.film.draw, so a page without it would render untraced frames
  if (!/window\.film\b|\bfilm\s*=/.test(html)) fail(`${path.basename(film)} is not a film page (it never sets window.film = { seconds, draw(t) }); wrap a page a film tool made`);
  const info = await filmInfo(path.resolve(film));
  if (path.dirname(out) !== path.dirname(path.resolve(film))) console.log('note: the copy is not beside the film; a film that loads files by relative paths will not find them');
  fs.writeFileSync(out, addPathtrace(html, o));
  const fwd = p => p.replace(/\\/g, '/');
  const [w, h] = info && info.size[0] >= 64 && info.size[1] >= 64 ? info.size : [1920, 1080], fps = info && info.fps > 0 ? info.fps : 24;
  console.log(`wrote ${out} (${o.samples} samples, ${o.bounces} bounces, ${o.tiles}x${o.tiles} tiles a sample)`);
  if (info) console.log(`the film: ${w}x${h}, ${fps} fps, ${info.seconds} s, so ${Math.ceil(info.seconds * fps)} frames of ${o.samples} samples each`);
  else console.log('note: no browser here to read the film\'s size and frame rate; the command below assumes 1920x1080 at 24 fps');
  const cmd = `node "${fwd(path.join(here, 'render.mjs'))}" "${fwd(out)}" "${fwd(out.replace(/\.html?$/i, '.mp4'))}" --fps ${fps} --shape ${w}x${h}`;
  console.log('render (on the graphics card):'); for (const l of gpuCommand(cmd)) console.log('  ' + l);
  console.log('try one frame first: node scripts/pathtrace.mjs compare <film.html> --at 2 --samples ' + o.samples);
  return out;
}

async function compare(rest) {
  const a = parse(rest, ['at', 'samples', 'bounces', 'tiles', 'out']), film = a._[0];
  if (!film) fail('usage: node scripts/pathtrace.mjs compare <film.html> [--at 2] [--samples 64] [--out <folder>]');
  if (!fs.existsSync(film)) fail('film page not found: ' + path.resolve(film));
  const o = checkOpts(a), at = a.at === undefined ? 2 : +a.at; if (!(at >= 0)) fail('--at must be a time in seconds');
  const out = path.resolve(a.out || path.join(path.dirname(path.resolve(film)), 'pathtrace-compare')); fs.mkdirSync(out, { recursive: true });
  const ptFile = path.join(path.dirname(path.resolve(film)), `.${path.basename(film).replace(/\.html?$/i, '')}-pathtrace-${process.pid}.html`);
  fs.writeFileSync(ptFile, addPathtrace(fs.readFileSync(film, 'utf8'), o));
  const { open, sizes } = await import('./browser.mjs');
  const sizeOf = async f => { const b = await open(url(f), 1920, 1080); try { return await b.run(`(()=>{let best=[0,0];for(const e of document.querySelectorAll('canvas,iframe')){const r=e.getBoundingClientRect();if(r.width*r.height>best[0]*best[1])best=[Math.round(r.width),Math.round(r.height)]}return best})()`); } finally { await b.close(); } };
  let [w, h] = await sizeOf(path.resolve(film)); if (!(w >= 64 && h >= 64)) [w, h] = sizes['16:9'];
  const one = async (f, name) => {
    const b = await open(url(f), w, h);
    try {
      // the frame before first (films play forward), so the shader compiles there and the time of the frame we keep is a steady one
      let firstMs = null; if (name === 'pathtrace') { const t = Date.now(); await b.run(`Promise.resolve(film.draw(${Math.max(0, at - 1 / 24)}))`); firstMs = Date.now() - t; }
      const t0 = Date.now(); await b.run(`Promise.resolve(film.draw(${at})).then(paint)`); const ms = Date.now() - t0;
      const info = await b.run('window.film.pathtrace ? window.film.pathtrace.last : null');
      const p = path.join(out, name + '.png'); const buf = await b.shot();
      spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', '-', '-frames:v', '1', p], { input: buf });
      if (b.errors.length) fail('the page threw: ' + b.errors[0]);
      return { ms, firstMs, info, file: p };
    } finally { await b.close(); }
  };
  try {
    const r = await one(path.resolve(film), 'raster'), p = await one(ptFile, 'pathtrace');
    const cmp = path.join(out, 'compare.jpg');
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', r.file, '-i', p.file, '-filter_complex', 'hstack=inputs=2', '-frames:v', '1', '-q:v', '2', cmp]);
    console.log(`at ${at} s, ${w}x${h}: raster frame ${r.ms} ms; path traced frame ${p.ms} ms (${p.info.samples} samples, ${o.bounces} bounces: scene build ${p.info.buildMs} ms, tracing ${p.info.traceMs} ms); the first frame of a film also compiles the tracer: ${p.firstMs} ms`);
    console.log(`wrote ${r.file}\nwrote ${p.file}\nwrote ${cmp} (left: as the film draws it, right: path traced)`);
    return { raster: r, pathtrace: p, compare: cmp, w, h };
  } finally { fs.rmSync(ptFile, { force: true }); }
}

async function selfTest() {
  let n = 0; const ok = (c, m) => { if (!c) throw Error('pathtrace self-test failed: ' + m); n++; };
  // the vendored files: present, small enough to install, imports all resolve inside the folder or to the map
  const files = []; const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? walk(p) : files.push(p); } }; walk(VENDOR);
  ok(files.length > 100 && files.every(f => fs.statSync(f).size < 200000), 'vendored files are there and each under 200 KB');
  // NOTICES.md states the count and size of the rest of the folder; they must be what is there
  { const code = files.filter(f => path.basename(f) !== 'NOTICES.md'), bytes = code.reduce((s, f) => s + fs.statSync(f).size, 0), m = /(\d+) files besides this notice[^)]*\), ([\d ]+) bytes \((\d+) KB/.exec(fs.readFileSync(path.join(VENDOR, 'NOTICES.md'), 'utf8'));
    ok(m && +m[1] === code.length && +m[3] === Math.round(bytes / 1000), `NOTICES.md states ${m ? m[1] + ' files, ' + m[3] + ' KB' : 'no count'}; the folder holds ${code.length} files, ${Math.round(bytes / 1000)} KB`); }
  const map = pathtraceImports(), bare = new Set();
  for (const f of files.filter(f => f.endsWith('.js'))) for (const m of fs.readFileSync(f, 'utf8').matchAll(/(?:import|export)\s*(?:[^'"]*?\sfrom\s*)?['"]([^'"]+)['"]/g)) {
    const s = m[1]; if (s.startsWith('.')) { const p = path.resolve(path.dirname(f), s); ok(fs.existsSync(p), `${path.relative(VENDOR, f)} imports ${s}, which is missing`); n--; } else bare.add(s);
  }
  ok([...bare].every(s => s === 'three' || map[s]), 'every outside import is three or in the import map: ' + [...bare].join(', '));
  for (const k of Object.keys(map)) ok(fs.existsSync(fileURLToPath(map[k])), 'import map target exists: ' + k);
  ok(fs.existsSync(path.join(VENDOR, 'NOTICES.md')) && fs.existsSync(path.join(VENDOR, 'three-gpu-pathtracer', 'LICENSE')) && fs.existsSync(path.join(VENDOR, 'three-mesh-bvh', 'LICENSE')), 'licences and notices are kept');
  // the page rewrite
  const page = '<!doctype html><html><head><script type="importmap">{"imports":{"three":"t.js"}}</script></head><body><script>window.film={seconds:1,draw(){}}</script></body></html>';
  const h = addPathtrace(page, { samples: 8 });
  ok(h.includes('"three":"t.js"') && h.includes('"three-gpu-pathtracer"') && h.includes('three/examples/jsm/postprocessing/Pass.js'), 'the import map gets the path tracer and keeps the page\'s three');
  ok(/<\/script><\/body><\/html>$/.test(h) && h.indexOf('__odyPT') > h.indexOf('window.film={'), 'the wrapper comes after the page\'s own scripts');
  ok(addPathtrace('<html><head></head><body></body></html>').includes('"three":"file:'), 'a page without an import map gets three from the skill');
  for (const bad of [{ samples: 0 }, { samples: 1.5 }, { bounces: 99 }, { tiles: 0 }]) { let e = null; try { checkOpts(bad); } catch (x) { e = x; } ok(e && e.plain, 'refuses ' + JSON.stringify(bad)); }
  // the render line sets FILM_GPU the way the shell it runs in can: PowerShell and cmd.exe on Windows, sh elsewhere
  const gw = gpuCommand('node r.mjs', 'win32'), gl = gpuCommand('node r.mjs', 'linux');
  ok(gw.length === 2 && gw[0].includes("$env:FILM_GPU = '1'; node r.mjs") && gw[1].includes('set FILM_GPU=1 && node r.mjs') && gl[0] === 'FILM_GPU=1 node r.mjs', 'the render line suits the shell: ' + gw.concat(gl).join(' | '));
  // a page that is not a film is refused in one line, before any file is written
  { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pathtrace-plain-')), f = path.join(dir, 'page.html'); fs.writeFileSync(f, '<!doctype html><html><body><canvas></canvas></body></html>');
    const q = spawnSync(process.execPath, [fileURLToPath(import.meta.url), 'wrap', f], { encoding: 'utf8' }), t = (q.stdout + q.stderr).trim();
    ok(q.status !== 0 && /is not a film page/.test(t) && !t.includes('\n') && !fs.existsSync(path.join(dir, 'page-pathtrace.html')), 'a page without window.film is refused: ' + t);
    fs.rmSync(dir, { recursive: true, force: true }); }
  // the browser part: a glass ball and a lit box over a floor, traced with 4 samples
  const { findBrowser } = await import('./browser.mjs'); let skipped = null;
  if (!findBrowser()) skipped = 'no Chrome or Edge';
  else if (spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status !== 0) skipped = 'no ffmpeg';
  if (!skipped) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pathtrace 'test' ")), f = path.join(dir, 'film.html');
    fs.writeFileSync(f, `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#000}canvas{display:block}</style>
<script type="importmap">{"imports":{"three":${JSON.stringify(url(threePath()))}}}</script></head><body><script type="module">
import * as THREE from 'three';
const r = new THREE.WebGLRenderer(); r.setSize(320, 180); document.body.appendChild(r.domElement);
const s = new THREE.Scene(); s.background = new THREE.Color('#8fb0d8'); const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 50);
const floor = new THREE.Mesh(new THREE.BoxGeometry(10, 0.1, 10), new THREE.MeshStandardMaterial({ color: '#d8d0c0', roughness: 0.9 })); floor.position.y = -0.05; s.add(floor);
const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#c04030' })); box.position.set(-0.9, 0.5, 0); s.add(box);
const ball = new THREE.Mesh(new THREE.SphereGeometry(0.6, 32, 16), new THREE.MeshPhysicalMaterial({ transmission: 1, roughness: 0, ior: 1.5, thickness: 1 })); ball.position.set(0.7, 0.6, 0.3); s.add(ball);
const sun = new THREE.DirectionalLight('#fff1dc', 3); sun.position.set(3, 5, 2); s.add(sun);
function draw(t) { cam.position.set(Math.sin(t) * 4, 2, 4); cam.lookAt(0, 0.4, 0); r.render(s, cam); }
window.film = { seconds: 2, fps: 24, ready: Promise.resolve(), draw };
</script></body></html>`);
    const log = console.log; const lines = []; console.log = (...x) => lines.push(x.join(' '));
    let res, wrapped; try { res = await compare([f, '--at', '0.5', '--samples', '4', '--out', path.join(dir, 'cmp')]); lines.length = 0; wrapped = await wrap([f, '--samples', '4']); } finally { console.log = log; }
    // wrap reads the film's own size and frame rate (320x180 at 24 fps here), not a fixed 1920x1080
    ok(fs.existsSync(wrapped) && lines.some(l => /--fps 24 --shape 320x180/.test(l)) && lines.some(l => /320x180, 24 fps, 2 s/.test(l)), 'wrap reads the film\'s size and frame rate: ' + lines.join(' | '));
    ok(res.pathtrace.info && res.pathtrace.info.samples >= 4, 'the path tracer ran its samples: ' + JSON.stringify(res.pathtrace.info));
    const grey = p => { const r = spawnSync('ffmpeg', ['-v', 'error', '-i', p, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1 << 26 }); return r.stdout; };
    const A = grey(res.raster.file), B = grey(res.pathtrace.file); let d = 0; for (let i = 0; i < A.length; i++) d += Math.abs(A[i] - B[i]); d /= A.length;
    let mean = 0; for (const v of B) mean += v; mean /= B.length;
    ok(d > 2 && mean > 30, `the traced frame differs from the raster one and is not black (mean difference ${d.toFixed(1)}, brightness ${mean.toFixed(0)})`);
    fs.rmSync(dir, { recursive: true, force: true });
  }
  console.log(`pathtrace self-test: ${n} passed${skipped ? '; skipped: the browser part (' + skipped + ')' : ''}`);
}

if (((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b); } catch { return path.resolve(a) === b; } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const [cmd, ...rest] = process.argv.slice(2);
  (async () => {
    if (cmd === 'wrap') await wrap(rest);
    else if (cmd === 'compare') await compare(rest);
    else if (cmd === 'test') await selfTest();
    else fail('commands: wrap <film.html> [--samples 64] [--bounces 5] [--tiles 2] [--out <file>] | compare <film.html> [--at 2] [--samples 64] [--out <folder>] | test');
  })().catch(e => { console.error(e.plain ? e.message : (e && e.message) || String(e)); process.exit(1); });
}
