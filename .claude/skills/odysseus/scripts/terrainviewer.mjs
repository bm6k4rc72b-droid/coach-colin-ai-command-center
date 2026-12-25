import './oops.js'; // plain-English errors
// Procedural terrain as a live film: a GPU terrain (noise with ridges and domain warp, biomes, snow line, sea level,
// its own sun and shading) in three world modes, with a camera path, so render.mjs records it like any film.
//   tile      one finite board (8 x 8 chunks of 128 units) with island edges, seen from above
//   infinite  endless streamed ground with clipmaps around the camera, for a fly-over that never runs out
//   planet    a whole cube-sphere planet with height and climate bakes, seen from space
// What it adds to Odysseus: a live viewer with planet and infinite modes, and settings that change the land itself
// (seed, height, ridges, sun) while you watch. scripts/terrain.mjs stays the tool for real places (real elevation
// data) and for terrain that goes into Blender; this one is for invented land shown in the browser.
//   node scripts/terrainviewer.mjs make --out <folder> [--mode tile|infinite|planet] [--seed 1337] [--height 560]
//        [--ridge 0.65] [--sun 42] [--path orbit|flyover|still] [--seconds 12] [--size 1920x1080] [--fps 24]
//        [--warmup 1] [--interactive yes|no]
//        writes <folder>/film.html (window.film = { seconds, ready, draw(t), params, set }) and prints the render command.
//        --height: relief in world units (40 to 2000; the tile is 1024 across, the planet's radius 16000);
//        --ridge: ridged-mountain strength 0 to 2; --sun: the sun's height in degrees (5 to 90);
//        --path orbit: a slow circle round the land; flyover: a straight pass over it (forward over the endless
//        ground in infinite); still: one held view.
//        film.params lists mode, seed, height, ridge, sun and path (all live); film.set({ name: value }) loads the
//        page again with them and draws the same t again.
//        --interactive yes: drag to orbit, wheel to zoom, and sliders for seed, height, ridge and sun that reshape the
//        land at once (the library's configure()); the page keeps its real clock.
//   node scripts/terrainviewer.mjs test      self-check (no network, no ffmpeg; the browser part runs if a browser starts)
// Needs WebGL2 (Chrome or Edge) on the graphics card: render with FILM_GPU=1, since in software GL (render.mjs's
// default) the terrain shaders take minutes to compile and the page freezes meanwhile. three.js r170 and its addons are read from vendor/anidoodle/engine/vendor/three and
// vendor/three-addons on disk (the library was written for three 0.185; it runs on r170 here). If the skill folder
// moves, make the page again.
// Built from: ZyFou/ProceduralTerrains (MIT), the runtime library only, bundled at vendor/procedural-terrains
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { threePath, findThree, THREE_MISSING } from './three-path.mjs';
import { scenePage, filmShell, Refuse, fail, parseFlags, num, oneOf, sizeOf, validParams, isMain } from './livefilm.js';

const here = path.dirname(fileURLToPath(import.meta.url)), skill = path.join(here, '..');
export const VENDOR = path.join(skill, 'vendor', 'procedural-terrains');
const PKG = path.join(VENDOR, 'packages', 'procedural-terrains');
const THREE_FILE = threePath(), ADDONS = path.join(skill, 'vendor', 'three-addons');
export const MODES = ['tile', 'infinite', 'planet'], PATHS = ['orbit', 'flyover', 'still'];

// the settings: one function for Node and the page (no outside names)
export function apply(o, p) {
  const s = Object.assign({}, o);
  const n = (k, v, lo, hi, whole) => { const x = +v; if (v === '' || !Number.isFinite(x) || x < lo || x > hi || (whole && !Number.isInteger(x))) throw Error(k + ' must be ' + (whole ? 'a whole number' : 'a number') + ' from ' + lo + ' to ' + hi + ', not "' + v + '"'); return x };
  for (const [k, v] of Object.entries(p || {})) {
    if (k === 'mode') { if (!['tile', 'infinite', 'planet'].includes(v)) throw Error('mode must be tile, infinite or planet, not "' + v + '"'); s.mode = v }
    else if (k === 'path') { if (!['orbit', 'flyover', 'still'].includes(v)) throw Error('path must be orbit, flyover or still, not "' + v + '"'); s.path = v }
    else if (k === 'seed') s.seed = n(k, v, 0, 4294967295, true);
    else if (k === 'height') s.height = n(k, v, 40, 2000);
    else if (k === 'ridge') s.ridge = n(k, v, 0, 2);
    else if (k === 'sun') s.sun = n(k, v, 5, 90);
    else throw Error('unknown setting "' + k + '"; the settings are mode, seed, height, ridge, sun, path');
  }
  return s;
}
export function paramsOf(o) {
  return [
    { name: 'mode', label: 'World: tile (one board), infinite (endless ground), planet (a whole sphere)', type: 'choice', options: ['tile', 'infinite', 'planet'], value: o.mode, live: true },
    { name: 'seed', label: 'Seed of the land', type: 'number', min: 0, max: 4294967295, step: 1, value: o.seed, live: true },
    { name: 'height', label: 'Relief height, world units', type: 'number', min: 40, max: 2000, step: 10, value: o.height, live: true },
    { name: 'ridge', label: 'Ridged mountains', type: 'number', min: 0, max: 2, step: 0.05, value: o.ridge, live: true },
    { name: 'sun', label: 'Sun height, degrees', type: 'number', min: 5, max: 90, step: 1, value: o.sun, live: true },
    { name: 'path', label: 'Camera path: orbit, flyover or still', type: 'choice', options: ['orbit', 'flyover', 'still'], value: o.path, live: true },
  ];
}

// the page: the host the library asks for (renderer, scene, camera, loop) plus the camera paths and the live sliders
const PAGE = (urls) => `<!doctype html><html><head><meta charset="utf-8"><title>terrain</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#16232b}canvas{display:block;width:100%;height:100%}
#ui{position:fixed;left:12px;top:12px;padding:10px 12px;background:rgba(10,16,20,.72);color:#e8eef0;font:12px/1.5 system-ui,sans-serif;border-radius:8px}
#ui label{display:grid;grid-template-columns:52px 150px 44px;gap:6px;align-items:center}#ui output{text-align:right}</style>
<script type="importmap">${JSON.stringify({ imports: { three: urls.three, 'three/addons/': urls.addons, fflate: urls.fflate } })}</script></head><body><canvas></canvas>
<script type="module">
import * as THREE from 'three';
const o = window.__opt, MODE = o.mode, live = !!o.live;
const LIB = ${JSON.stringify(urls.lib)};
const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('canvas'), antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
const scene = new THREE.Scene();
scene.background = new THREE.Color(MODE === 'planet' ? '#05080d' : '#9db7c9');
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 1, MODE === 'planet' ? 1e6 : 20000);
const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix() };
resize(); addEventListener('resize', resize);
const config = () => ({ heightScale: o.height, source: { seed: o.seed, ridge: o.ridge }, lighting: { sunElevation: o.sun } });
let lib;
try { lib = await import(MODE === 'planet' ? LIB.planet : MODE === 'infinite' ? LIB.infinite : LIB.tile) }
catch (e) { window.__sceneFail && window.__sceneFail(e); throw e }
const create = () => MODE === 'planet' ? lib.createPlanetTerrain({ renderer, configuration: { ...config(), layout: { bakeResolution: 128 } } })
  : MODE === 'infinite' ? lib.createInfiniteTerrain({ renderer, configuration: { ...config(), layout: { viewRadius: 12, cacheResolution: 512 } } }) : lib.createTerrain({ renderer, configuration: config() });
let terrain = null;
// camera paths: functions of film time t (s), the same on every run
const R = MODE === 'planet' ? 16000 : 0, H = o.height;
const look = new THREE.Vector3();
function place(t) {
  if (MODE === 'planet') {
    const a = o.path === 'still' ? 0.7 : 0.7 + t * (o.path === 'orbit' ? 0.05 : 0.09), d = o.path === 'flyover' ? R * 1.55 : R * 2.6;
    camera.position.set(Math.cos(a) * d, R * (o.path === 'flyover' ? 0.35 : 0.8), Math.sin(a) * d); look.set(0, 0, 0);
  } else if (MODE === 'infinite') {
    const z = o.path === 'still' ? 0 : t * (o.path === 'flyover' ? 140 : 0), a = o.path === 'orbit' ? t * 0.06 : 0;
    if (o.path === 'orbit') { camera.position.set(Math.cos(a) * 1300, H * 1.6 + 300, Math.sin(a) * 1300); look.set(0, H * 0.2, 0) }
    else { camera.position.set(0, H * 1.5 + 350, -z); look.set(0, 0, -z - 900) }
  } else {
    if (o.path === 'flyover') { const z = 900 - t * 70; camera.position.set(-200, H * 1.1 + 260, z); look.set(60, H * 0.1, z - 900) }
    else { const a = 0.85 + (o.path === 'orbit' ? t * 0.07 : 0); camera.position.set(Math.cos(a) * 1050, H + 420, Math.sin(a) * 1050); look.set(0, H * 0.12, 0) }
  }
  camera.lookAt(look);
}
let controls = null;
if (live) {
  place(0);
  const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
  controls = new OrbitControls(camera, renderer.domElement); controls.target.copy(look); controls.update();
  const ui = document.createElement('div'); ui.id = 'ui';
  const row = (k, lo, hi, st) => { const l = document.createElement('label'); l.innerHTML = '<span>' + k + '</span><input type="range" min="' + lo + '" max="' + hi + '" step="' + st + '" value="' + o[k] + '"><output>' + o[k] + '</output>'; ui.appendChild(l); const i = l.querySelector('input'), out = l.querySelector('output');
    let busy = Promise.resolve(); i.addEventListener('input', () => { o[k] = +i.value; out.textContent = i.value; busy = busy.then(() => terrain && terrain.configure(config())).catch(e => out.textContent = '!') }) };
  row('seed', 0, 9999, 1); row('height', 40, 2000, 10); row('ridge', 0, 2, 0.05); row('sun', 5, 90, 1);
  document.body.appendChild(ui);
} else place(0);
// making and preparing the land waits on timers that poll the GPU's shader compile, which takes real seconds. The
// film clock stands still until the page says it is ready, so these few timers run on the film page's real clock
// (the parent window) while the land is made; virtual time does not move meanwhile, so every run starts the same.
const vTimeout = window.setTimeout, P = window.parent !== window ? window.parent : null;
if (!live && P) window.setTimeout = (f, ms, ...a) => P.setTimeout(() => f(...a), ms);
try { terrain = window.__terrain = await create(); scene.add(terrain.object); await terrain.prepare(camera) }
catch (e) { window.__sceneFail && window.__sceneFail(e); throw e }
finally { window.setTimeout = vTimeout }
let last = performance.now();
renderer.setAnimationLoop(() => {
  const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
  // film time: the virtual clock counts from the page's start, the film's t = 0 is after the warm-up
  if (controls) controls.update(); else place(now / 1000 - (o.warmup || 0));
  terrain.update(dt, { camera });
  renderer.render(scene, camera);
});
window.__terrainPrepared = () => true;
window.__markReady && window.__markReady();
</script></body></html>`;

const HEAD = `<script>window.__sceneReady = new Promise(function (ok, no) { window.__markReady = ok; window.__sceneFail = no });</script>`;

export function build({ out, mode = 'tile', seed = 1337, height = 560, ridge = 0.65, sun = 42, path: camPath = 'orbit', seconds = 12, w = 1920, h = 1080, fps = 24, warmup = 1, live = false }) {
  const opts = apply({ seconds, warmup, live }, { mode, seed, height, ridge, sun, path: camPath });
  const dir = path.join(path.resolve(out), 'terrain'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'fflate.js'), '// made by scripts/terrainviewer.mjs: fflate is not bundled; only painted-surface documents (not used here) need it\nconst no = () => { throw Error("fflate is not bundled with Odysseus\'s terrain viewer") };\nexport const zlibSync = no, unzlibSync = no;\n');
  const u = f => pathToFileURL(f).href;
  const urls = { three: u(THREE_FILE), addons: u(ADDONS + path.sep), fflate: u(path.join(dir, 'fflate.js')), lib: { tile: u(path.join(PKG, 'index.js')), infinite: u(path.join(PKG, 'infinite.js')), planet: u(path.join(PKG, 'planet.js')) } };
  const { html: srcdoc, warn } = scenePage(PAGE(urls), { opts, fps, base: u(VENDOR + path.sep), live, head: HEAD });
  return { html: filmShell(srcdoc, { w, h, fps, seconds, warmup, opts, apply, paramsOf, live, title: 'terrain ' + opts.mode, readyMs: 240000 }), opts, warn };
}

const FLAGS = ['out', 'mode', 'seed', 'height', 'ridge', 'sun', 'path', 'seconds', 'size', 'fps', 'warmup', 'interactive'];
const posix = p => p.replace(/\\/g, '/');
export function make(list) {
  const a = parseFlags(list, FLAGS);
  if (a._.length) fail(`make takes no names, only flags (not "${a._.join(' ')}")`);
  if (!a.out) fail('make needs --out <folder>');
  const [w, h] = sizeOf(a.size);
  const cfg = {
    out: a.out, mode: oneOf(a.mode, '--mode', MODES, 'tile'), seed: num(a.seed, '--seed', 0, 4294967295, 1337, true), height: num(a.height, '--height', 40, 2000, 560),
    ridge: num(a.ridge, '--ridge', 0, 2, 0.65), sun: num(a.sun, '--sun', 5, 90, 42), path: oneOf(a.path, '--path', PATHS, 'orbit'), seconds: num(a.seconds, '--seconds', 1, 600, 12),
    w, h, fps: num(a.fps, '--fps', 1, 120, 24, true), warmup: num(a.warmup, '--warmup', 0, 60, 1), live: oneOf(a.interactive, '--interactive', ['yes', 'no'], 'no') === 'yes',
  };
  if (!findThree()) fail(THREE_MISSING);
  for (const f of [path.join(PKG, 'index.js'), path.join(VENDOR, 'src', 'runtime', 'FiniteTerrain.js')]) if (!fs.existsSync(f)) fail(`missing ${f}; the vendor folders must be complete`);
  const r = build(cfg);
  fs.mkdirSync(cfg.out, { recursive: true }); const file = path.join(cfg.out, 'film.html'); fs.writeFileSync(file, r.html);
  return [`wrote ${file} (${cfg.mode}, ${w}x${h}, ${cfg.seconds} s at ${cfg.fps} fps, seed ${cfg.seed}, height ${cfg.height}, ridge ${cfg.ridge}, sun ${cfg.sun}, path ${cfg.path}${cfg.live ? ', interactive: drag, zoom and sliders' : ''})`,
    `render: node "${posix(path.relative(process.cwd(), here) || '.')}/render.mjs" "${posix(file)}" "${posix(path.join(cfg.out, 'terrain.mp4'))}" --fps ${cfg.fps} --shape ${w}x${h}`,
    'render with the environment variable FILM_GPU=1 (the graphics card): in software GL the terrain shaders take minutes to compile'].join('\n');
}

async function selfTest() {
  let pass = 0, bad = 0; const ok = (name, c) => { if (c) pass++; else bad++; console.log((c ? 'ok   ' : 'FAIL ') + name) };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'terrainviewer-'));
  const me = fileURLToPath(import.meta.url);
  const cli = (...a) => { const q = spawnSync(process.execPath, [me, ...a], { encoding: 'utf8' }); return { code: q.status, out: (q.stdout + q.stderr).trim() } };
  try {
    ok('vendor/procedural-terrains: the runtime library, LICENSE and SOURCE.md are bundled', ['LICENSE', 'SOURCE.md', 'packages/procedural-terrains/index.js', 'packages/procedural-terrains/planet.js', 'packages/procedural-terrains/infinite.js', 'src/runtime/FiniteTerrain.js'].every(f => fs.existsSync(path.join(VENDOR, f))) && /Commit: [0-9a-f]{40}/.test(fs.readFileSync(path.join(VENDOR, 'SOURCE.md'), 'utf8')));
    const r = cli('make', '--out', path.join(dir, 'a'), '--mode', 'tile', '--seed', '42', '--height', '400', '--ridge', '1.1', '--sun', '30', '--path', 'orbit', '--seconds', '4', '--size', '320x180');
    const h = r.code === 0 ? fs.readFileSync(path.join(dir, 'a', 'film.html'), 'utf8') : '';
    ok('make: writes film.html with window.film = { seconds, ready, draw, params, set }', r.code === 0 && /window\.film = \{ seconds: 4, fps: FPS/.test(h) && /window\.film\.ready = boot\(\)/.test(h) && /params: paramsOf\(window\.__sceneOpt\), set, draw/.test(h));
    ok('make: the flags reach the page; the library and three.js come from disk', /\\"seed\\":42/.test(h) && /\\"height\\":400/.test(h) && /\\"ridge\\":1\.1/.test(h) && /\\"sun\\":30/.test(h) && /procedural-terrains\/packages\/procedural-terrains\/index\.js/.test(h) && !/(src|href)=\\"https?:|cdn\.|unpkg|esm\.sh/.test(h));
    const o = apply({}, { mode: 'tile', seed: 1337, height: 560, ridge: 0.65, sun: 42, path: 'orbit' }), ps = paramsOf(o);
    ok('params: 3 to 6 valid settings, all live', validParams(ps) && ps.every(p => p.live) && ps.map(p => p.name).join() === 'mode,seed,height,ridge,sun,path');
    const changed = { mode: 'planet', seed: 7, height: 900, ridge: 1.5, sun: 70, path: 'still' };
    ok('params: every setting changes the options, and an unknown one is refused', ps.every(p => JSON.stringify(apply(o, { [p.name]: changed[p.name] })) !== JSON.stringify(o)) && (() => { try { apply(o, { water: 1 }); return false } catch { return true } })());
    for (const m of MODES) for (const p of PATHS) { const q = cli('make', '--out', path.join(dir, m + p), '--mode', m, '--path', p, '--seconds', '2'); ok(`make --mode ${m} --path ${p}: resolves`, q.code === 0 && q.out.includes(`(${m},`) && q.out.includes(`path ${p}`)) }
    const live = cli('make', '--out', path.join(dir, 'live'), '--interactive', 'yes');
    ok('make --interactive yes: live, own clock, sliders', live.code === 0 && /LIVE = true/.test(fs.readFileSync(path.join(dir, 'live', 'film.html'), 'utf8')));
    const one = (re, ...a) => { const q = cli(...a); return q.code !== 0 && re.test(q.out) && !q.out.includes('\n') };
    ok('a bad --mode is refused in one line', one(/--mode must be tile, infinite or planet, not "mini"/, 'make', '--out', dir, '--mode', 'mini'));
    ok('a bad --path is refused in one line', one(/--path must be orbit, flyover or still/, 'make', '--out', dir, '--path', 'spin'));
    ok('a --height out of range is refused in one line', one(/--height must be a number from 40 to 2000/, 'make', '--out', dir, '--height', '5'));
    ok('a --seed that is not whole is refused in one line', one(/--seed must be a whole number/, 'make', '--out', dir, '--seed', '1.5'));
    ok('an unknown flag is refused in one line', one(/unknown flag --water/, 'make', '--out', dir, '--water', 'yes'));
    ok('a missing --out is refused in one line', one(/make needs --out/, 'make', '--mode', 'tile'));
    const { findBrowser, open, fileUrl } = await import('./browser.mjs');
    if (!findBrowser()) console.log('skip  browser check (no browser found)');
    else if (process.env.FILM_GPU !== '1') console.log('skip  browser check (set FILM_GPU=1: the terrain shaders take minutes to compile in software GL)');
    else for (const m of MODES) {
      const page = path.join(dir, 'b' + m); const q = cli('make', '--out', page, '--mode', m, '--seconds', '3', '--size', '320x180', '--warmup', '0.5');
      let b; try { b = await open(fileUrl(path.join(page, 'film.html')), 320, 180) } catch (e) { ok(`browser ${m}: the page opens (` + e.message.split('\n')[0].slice(0, 200) + ')', q.code === 99); continue }
      try {
        const shot = async t => { await b.run(`Promise.resolve(film.draw(${t})).then(paint)`); return b.shot() };
        const a1 = await shot(1), a2 = await shot(2.5), a3 = await shot(1);
        ok(`browser ${m}: draw(1), draw(2.5), draw(1) again: the same picture after the jump back, and it moves`, a1.equals(a3) && !a1.equals(a2) && !b.errors.length);
        if (m === 'tile') { await b.run('film.set({ seed: 9, ridge: 1.6 }).then(paint)'); const s2 = await b.shot(); ok('browser: film.set redraws with the new settings', !s2.equals(a1) && !b.errors.length) }
      } finally { await b.close() }
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
  if (bad) throw new Refuse(`self-test: ${bad} failed, ${pass} passed`);
  return `terrainviewer self-test: all ${pass} passed`;
}

async function main(argv) {
  const [cmd, ...rest] = argv;
  if (cmd === 'make') return make(rest);
  if (cmd === 'test') { if (rest.length) fail('test takes nothing more'); return selfTest() }
  fail(`${cmd ? 'unknown command ' + cmd : 'no command'}: use make --out <folder> [--mode ...] or test`);
}
if (isMain(process.argv[1], import.meta.url)) {
  try { console.log(await main(process.argv.slice(2))) }
  catch (e) { console.error('terrainviewer: ' + (e && e.message || e)); process.exit(1) }
}
