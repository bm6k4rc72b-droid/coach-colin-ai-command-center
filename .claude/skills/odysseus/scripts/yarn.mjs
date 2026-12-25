import './oops.js'; // plain-English errors
// A knitted diorama that knits itself, as a film: Yarn World (three.js) starts as a ball of yarn on a mat; the thread
// reels in, the knit front grows out from the centre and the island lands stitch by stitch (ground, river, bridge,
// house, trees, sheep, clouds, a kite), then the wind, the sheep and the critters come alive. Knitted textures, fuzz,
// soft shadows and depth of field are the page's own. Free: no AI, no credits, no network.
//   node scripts/yarn.mjs make --out <folder> [--progress 0..1] [--palette meadow|winter|autumn|dusk] [--seed 1]
//        [--orbit yes|no] [--dof yes|no] [--seconds 12] [--size 1920x1080] [--fps 24] [--warmup 1] [--interactive yes|no]
//        writes <folder>/film.html (window.film = { seconds, ready, draw(t), params, set }) and <folder>/yarn/ (the
//        page's modules with the small changes below), and prints the render command.
//        --progress: how far the world is knitted at the first frame. 0 (the default) opens on the ball and the knit-in
//               starts half a second in and takes about 9.5 s; 0.5 opens half knitted; 1 opens on the finished world.
//               The film knits on from there over time.
//        --palette: meadow (the original), winter, autumn or dusk: the yarn colours of the ground, trees, sky details
//               and the backdrop. --seed changes the live motion (gusts, sheep, birds, petals); the island's layout is
//               the page's own and stays the same. --orbit no holds the camera still; --dof no turns the blur off.
//        No sound in the film (the page plays its sounds only after a click). The 39 sound files, all CC0, are bundled
//        for --interactive yes, where the page keeps its own clock, mute button, pokes and thread pulls.
//        film.params lists progress, palette, seed, orbit and dof (all live); film.set({ name: value }) loads the page
//        again with them and draws the same t again.
//   node scripts/yarn.mjs test      self-check (no network, no ffmpeg; the browser part runs if a browser starts)
// three.js: the page was written for three 0.186 with three-mesh-bvh; here it runs on Odysseus's three.js r170
// (vendor/anidoodle/engine/vendor/three) with the r170 addons in vendor/three-addons, THREE.Timer taken from the
// addon of that release, and three-mesh-bvh left out (plain raycasts, a little slower, the same picture). Files are
// read from disk; if the skill folder or <folder> moves, make the page again.
// Built from: krisyangdev/yarn-world (MIT; sounds CC0), bundled at vendor/yarn-world
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { threePath, findThree, THREE_MISSING } from './three-path.mjs';
import { scenePage, filmShell, Refuse, fail, parseFlags, num, oneOf, sizeOf, validParams, patch, isMain } from './livefilm.js';

const here = path.dirname(fileURLToPath(import.meta.url)), skill = path.join(here, '..');
export const VENDOR = path.join(skill, 'vendor', 'yarn-world');
const THREE_FILE = threePath(), ADDONS = path.join(skill, 'vendor', 'three-addons');
export const PALETTES = ['meadow', 'winter', 'autumn', 'dusk'];
export const KNIT_S = 9.5; // s from the pull to the finished world (weave.js: 1.0 reel + 6.8 front + landing)

// the settings: one function for Node and the page (no outside names)
export function apply(o, p) {
  const s = Object.assign({}, o), yes = v => v === true || /^(yes|true|1|on)$/i.test(String(v)), no = v => v === false || /^(no|false|0|off)$/i.test(String(v));
  for (const [k, v] of Object.entries(p || {})) {
    if (k === 'progress') { const n = +v; if (v === '' || !(n >= 0 && n <= 1)) throw Error('progress must be a number from 0 to 1, not "' + v + '"'); s.progress = n }
    else if (k === 'palette') { if (!['meadow', 'winter', 'autumn', 'dusk'].includes(v)) throw Error('palette must be meadow, winter, autumn or dusk, not "' + v + '"'); s.palette = v }
    else if (k === 'seed') { const n = +v; if (!Number.isInteger(n) || n < 0 || n > 4294967295) throw Error('seed must be a whole number from 0 to 4294967295'); s.seed = n }
    else if (k === 'orbit' || k === 'dof') { if (!yes(v) && !no(v)) throw Error(k + ' must be yes or no, not "' + v + '"'); s[k] = yes(v) }
    else throw Error('unknown setting "' + k + '"; the settings are progress, palette, seed, orbit, dof');
  }
  return s;
}
export function paramsOf(o) {
  return [
    { name: 'progress', label: 'Knit progress at the first frame (0 the ball, 1 the finished world); the film knits on from there', type: 'number', min: 0, max: 1, step: 0.01, value: o.progress, live: true },
    { name: 'palette', label: 'Yarn colours: meadow (original), winter, autumn, dusk', type: 'choice', options: ['meadow', 'winter', 'autumn', 'dusk'], value: o.palette, live: true },
    { name: 'seed', label: 'Seed of the live motion (gusts, sheep, birds, petals)', type: 'number', min: 0, max: 4294967295, step: 1, value: o.seed, live: true },
    { name: 'orbit', label: 'Camera circles slowly round the island', type: 'bool', value: o.orbit, live: true },
    { name: 'dof', label: 'Depth of field (the tilt-shift blur)', type: 'bool', value: o.dof, live: true },
  ];
}

// the palettes: only the colours that change; the rest stay the page's own
const PAL = {
  meadow: {},
  winter: { bg: '#e4ebee', sage: '#e3eaed', grass: '#d3dfe5', olive: '#b7c8d0', pine: '#5d7c84', sky: '#a9cbe0', mustard: '#e6c47c', coral: '#d9737a', coralDeep: '#c9636c', pink: '#efb9bd', cream: '#fbf7f2' },
  autumn: { bg: '#efd3b3', sage: '#d8b26a', grass: '#c88f4b', olive: '#a66a3b', pine: '#6b6a39', coral: '#d6643f', coralDeep: '#c25637', pink: '#e9a07a', mustard: '#e9a83a', sky: '#9cc0cf' },
  dusk: { bg: '#cdbad8', sage: '#93a69d', grass: '#7f9688', olive: '#617669', pine: '#4a5e56', sky: '#7d8fc6', cream: '#efe2e7', white: '#f5ecf2', mustard: '#e3b85f', lavender: '#a690d0' },
};

// runs in the page before its modules: the palette, the sound folder, and (films) what the knit does on the timeline
const head = base => `<script>(function(){ var o = window.__opt || {}, pal = ${JSON.stringify(PAL)}[o.palette || 'meadow'] || {};
  window.__yarnBase = ${JSON.stringify(base)};
  window.__yarnBg = pal.bg || null;
  window.__yarnPalette = function (P) { for (var k in pal) if (k !== 'bg' && k in P) P[k] = pal[k]; return P };
  window.__sceneReady = new Promise(function (ok) { window.__markReady = ok });
  window.__yarnFilm = function (world) {
    if (o.live) return;
    var p = o.progress || 0;
    if (p <= 0) { setTimeout(function () { world.playIntro() }, Math.round(((o.warmup || 0) + 0.5) * 1000)); return }
    // already part way: start the knit and run the world forward (no drawing) to that point
    world.playIntro();
    for (var i = 0, n = Math.round(p * ${KNIT_S} * 60); i < n; i++) world.update(i / 60, 1 / 60);
  };
})();</script>`;

const MAIN = [
  ["const useDof = params.get('dof') !== '0';", "const useDof = params.get('dof') !== '0' && !(window.__opt && window.__opt.dof === false);"],
  ["scene.background = new THREE.Color('#f1dcc4');\nscene.fog = new THREE.Fog('#f1dcc4', S(24), 62);", "scene.background = new THREE.Color(window.__yarnBg || '#f1dcc4');\nscene.fog = new THREE.Fog(window.__yarnBg || '#f1dcc4', S(24), 62);"],
  ['controls.autoRotate = !still;', 'controls.autoRotate = !still && !(window.__opt && window.__opt.orbit === false);'],
  ['const guide = setupGuide({ camera, dom: renderer.domElement });', 'const guide = window.__opt && !window.__opt.live ? { update() {} } : setupGuide({ camera, dom: renderer.domElement });\nwindow.__yarnFilm && window.__yarnFilm(world);'],
  ['document.body.appendChild(muteBtn);', 'if (!window.__opt || window.__opt.live) document.body.appendChild(muteBtn);'],
  ['if (t < 3) measureRefresh(rawDt);\n\telse adaptPixelRatio(rawDt);', 'if (!window.__opt || window.__opt.live) { if (t < 3) measureRefresh(rawDt);\n\telse adaptPixelRatio(rawDt); }'],
  // r170 clones a render target's depth texture with the same image source, so both composer buffers would share
  // one depth texture and the blur pass would read the depth it writes (a black frame); newer three gives the clone its own
  ['composer.addPass(new OutputPass());', 'composer.addPass(new OutputPass());\nif (composer.renderTarget2.depthTexture && composer.renderTarget2.depthTexture.source === composer.renderTarget1.depthTexture.source) composer.renderTarget2.depthTexture = new THREE.DepthTexture(composer.renderTarget2.width, composer.renderTarget2.height);'],
  ["if (debug) Object.assign(window,", "window.__markReady && window.__markReady();\nif (debug) Object.assign(window,"],
];
const WORLD = [
  ['const P = {', 'const P = (window.__yarnPalette || ((p) => p))({'],
  ["\tstone2: '#bab4aa',\n};", "\tstone2: '#bab4aa',\n});"],
];
const SOUND = [['${import.meta.env.BASE_URL}sfx/', "${window.__yarnBase || './'}sfx/"]];

// the page's modules, patched, into <out>/yarn/, with the three.js wrapper (r170 + Timer) and a stand-in for three-mesh-bvh
function writeModules(dir) {
  const src = path.join(VENDOR, 'src');
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(src)) {
    let t = fs.readFileSync(path.join(src, f), 'utf8');
    if (f === 'main.js') t = patch(t, MAIN, 'vendor/yarn-world/src/main.js');
    if (f === 'world.js') t = patch(t, WORLD, 'vendor/yarn-world/src/world.js');
    if (f === 'sound.js') t = patch(t, SOUND, 'vendor/yarn-world/src/sound.js');
    if (/import\.meta\.env/.test(t)) fail(`vendor/yarn-world/src/${f} uses import.meta.env, which only Vite fills in; it needs a patch`);
    fs.writeFileSync(path.join(dir, f), t);
  }
  const three = pathToFileURL(THREE_FILE).href, timer = pathToFileURL(path.join(ADDONS, 'misc', 'Timer.js')).href;
  fs.writeFileSync(path.join(dir, 'three.js'), `// made by scripts/yarn.mjs: three.js r170 plus Timer, which moved into the core after r170\nexport * from '${three}';\nexport { Timer } from '${timer}';\n`);
  fs.writeFileSync(path.join(dir, 'three-mesh-bvh.js'), `// made by scripts/yarn.mjs: three-mesh-bvh is not bundled; plain raycasts give the same hits, a little slower\nimport { Mesh } from 'three';\nexport function computeBoundsTree() {}\nexport const acceleratedRaycast = Mesh.prototype.raycast;\n`);
}

export function build({ out, progress = 0, palette = 'meadow', seed = 1, orbit = true, dof = true, seconds = 12, w = 1920, h = 1080, fps = 24, warmup = 1, live = false }) {
  const opts = apply({ seconds, warmup, live }, { progress, palette, seed, orbit, dof });
  const mods = path.join(path.resolve(out), 'yarn');
  writeModules(mods);
  const url = f => pathToFileURL(path.join(mods, f)).href;
  const map = { imports: { three: url('three.js'), 'three/addons/': pathToFileURL(ADDONS + path.sep).href, 'three-mesh-bvh': url('three-mesh-bvh.js') } };
  let html = fs.readFileSync(path.join(VENDOR, 'index.html'), 'utf8');
  html = patch(html, [['<script type="module" src="/src/main.js"></script>', `<script type="importmap">${JSON.stringify(map)}</script>\n\t<script type="module" src="${url('main.js')}"></script>`]], 'vendor/yarn-world/index.html');
  const base = pathToFileURL(path.join(VENDOR, 'public') + path.sep).href;
  const { html: srcdoc, warn } = scenePage(html, { opts, fps, base, live, head: head(base) });
  return { html: filmShell(srcdoc, { w, h, fps, seconds, warmup, opts, apply, paramsOf, live, title: 'yarn world' }), opts, warn };
}

const FLAGS = ['out', 'progress', 'palette', 'seed', 'orbit', 'dof', 'seconds', 'size', 'fps', 'warmup', 'interactive'];
const posix = p => p.replace(/\\/g, '/');
const yesNo = (v, name, d) => { if (v === undefined) return d; if (!/^(yes|no)$/.test(v)) fail(`${name} must be yes or no, not "${v}"`); return v === 'yes' };
export function make(list) {
  const a = parseFlags(list, FLAGS);
  if (a._.length) fail(`make takes no names, only flags (not "${a._.join(' ')}")`);
  if (!a.out) fail('make needs --out <folder>');
  const [w, h] = sizeOf(a.size);
  const cfg = {
    out: a.out, progress: num(a.progress, '--progress', 0, 1, 0), palette: oneOf(a.palette, '--palette', PALETTES, 'meadow'), seed: num(a.seed, '--seed', 0, 4294967295, 1, true),
    orbit: yesNo(a.orbit, '--orbit', true), dof: yesNo(a.dof, '--dof', true), seconds: num(a.seconds, '--seconds', 1, 600, 12), w, h, fps: num(a.fps, '--fps', 1, 120, 24, true),
    warmup: num(a.warmup, '--warmup', 0, 60, 1), live: oneOf(a.interactive, '--interactive', ['yes', 'no'], 'no') === 'yes',
  };
  if (!findThree()) fail(THREE_MISSING);
  for (const f of [path.join(ADDONS, 'misc', 'Timer.js'), path.join(VENDOR, 'src', 'main.js')]) if (!fs.existsSync(f)) fail(`missing ${f}; the vendor folders must be complete`);
  const r = build(cfg);
  fs.mkdirSync(cfg.out, { recursive: true }); const file = path.join(cfg.out, 'film.html'); fs.writeFileSync(file, r.html);
  return [`wrote ${file} and ${path.join(cfg.out, 'yarn')} (${w}x${h}, ${cfg.seconds} s at ${cfg.fps} fps, progress ${cfg.progress}, palette ${cfg.palette}, seed ${cfg.seed}, orbit ${cfg.orbit ? 'yes' : 'no'}, dof ${cfg.dof ? 'yes' : 'no'}${cfg.live ? ', interactive: own clock, pokes and thread pulls' : ''})`,
    cfg.progress === 0 && !cfg.live ? `the knit-in starts at 0.5 s and finishes near ${(0.5 + KNIT_S).toFixed(1)} s` : '',
    // films are silent anyway; only the live page plays the ambience, and an installed plugin leaves those files out
    cfg.live && ['amb-birds', 'amb-river', 'amb-wind'].some(n => !fs.existsSync(path.join(VENDOR, 'public', 'sfx', n + '.mp3'))) ? 'note: the ambience (vendor/yarn-world/public/sfx/amb-*.mp3) is not in this copy of Odysseus (installed plugins leave it out), so the live page plays without birds, river and wind. For them, get the full repo: git clone https://github.com/shihaanhussain/odysseus' : '',
    `render: node "${posix(path.relative(process.cwd(), here) || '.')}/render.mjs" "${posix(file)}" "${posix(path.join(cfg.out, 'yarn.mp4'))}" --fps ${cfg.fps} --shape ${w}x${h}`].filter(Boolean).join('\n');
}

async function selfTest() {
  let pass = 0, bad = 0; const ok = (name, c) => { if (c) pass++; else bad++; console.log((c ? 'ok   ' : 'FAIL ') + name) };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yarn-'));
  const me = fileURLToPath(import.meta.url);
  const cli = (...a) => { const q = spawnSync(process.execPath, [me, ...a], { encoding: 'utf8' }); return { code: q.status, out: (q.stdout + q.stderr).trim() } };
  try {
    const src = fs.readFileSync(path.join(VENDOR, 'SOURCE.md'), 'utf8');
    ok('vendor/yarn-world: sources, LICENSE, the CC0 sounds and SOURCE.md are bundled', ['index.html', 'LICENSE', 'src/main.js', 'public/sfx/SOURCES.txt'].every(f => fs.existsSync(path.join(VENDOR, f))) && fs.readdirSync(path.join(VENDOR, 'public', 'sfx')).filter(f => f.endsWith('.mp3')).length === 39 && /Commit: [0-9a-f]{40}/.test(src));
    const r = cli('make', '--out', path.join(dir, 'a'), '--progress', '0.4', '--palette', 'winter', '--seed', '6', '--orbit', 'no', '--seconds', '4', '--size', '320x180');
    const h = r.code === 0 ? fs.readFileSync(path.join(dir, 'a', 'film.html'), 'utf8') : '';
    ok('make: writes film.html with window.film = { seconds, ready, draw, params, set }', r.code === 0 && /window\.film = \{ seconds: 4, fps: FPS/.test(h) && /window\.film\.ready = boot\(\)/.test(h) && /params: paramsOf\(window\.__sceneOpt\), set, draw/.test(h));
    ok('make: the flags reach the page; three.js and the modules come from disk, nothing from the network', /\\"progress\\":0\.4/.test(h) && /\\"palette\\":\\"winter\\"/.test(h) && /\\"seed\\":6/.test(h) && /\\"orbit\\":false/.test(h) && !/(src|href)=\\"https?:|cdn\.|unpkg|esm\.sh|googleapis/.test(h) && fs.existsSync(path.join(dir, 'a', 'yarn', 'main.js')));
    const m = r.code === 0 ? fs.readFileSync(path.join(dir, 'a', 'yarn', 'main.js'), 'utf8') + fs.readFileSync(path.join(dir, 'a', 'yarn', 'sound.js'), 'utf8') : '';
    ok('make: the modules are patched (palette, timeline, no Vite env) and three.js r170 is wrapped with Timer', /__yarnFilm/.test(m) && !/import\.meta\.env/.test(m) && /export \{ Timer \}/.test(fs.readFileSync(path.join(dir, 'a', 'yarn', 'three.js'), 'utf8')));
    const o = apply({}, { progress: 0, palette: 'meadow', seed: 1, orbit: true, dof: true }), ps = paramsOf(o);
    ok('params: 3 to 6 valid settings, all live', validParams(ps) && ps.every(p => p.live) && ps.map(p => p.name).join() === 'progress,palette,seed,orbit,dof');
    const changed = { progress: 1, palette: 'dusk', seed: 4, orbit: false, dof: false };
    ok('params: every setting changes the options, and an unknown one is refused', ps.every(p => JSON.stringify(apply(o, { [p.name]: changed[p.name] })) !== JSON.stringify(o)) && (() => { try { apply(o, { speed: 2 }); return false } catch { return true } })());
    for (const p of PALETTES) { const q = cli('make', '--out', path.join(dir, p), '--palette', p, '--seconds', '2'); ok(`make --palette ${p}: resolves`, q.code === 0 && q.out.includes(`palette ${p},`)) }
    const live = cli('make', '--out', path.join(dir, 'live'), '--interactive', 'yes');
    ok('make --interactive yes: live, own clock', live.code === 0 && /LIVE = true/.test(fs.readFileSync(path.join(dir, 'live', 'film.html'), 'utf8')));
    const one = (re, ...a) => { const q = cli(...a); return q.code !== 0 && re.test(q.out) && !q.out.includes('\n') };
    ok('a bad --palette is refused in one line', one(/--palette must be meadow, winter, autumn or dusk, not "neon"/, 'make', '--out', dir, '--palette', 'neon'));
    ok('a --progress over 1 is refused in one line', one(/--progress must be a number from 0 to 1/, 'make', '--out', dir, '--progress', '2'));
    ok('a bad --orbit is refused in one line', one(/--orbit must be yes or no/, 'make', '--out', dir, '--orbit', 'fast'));
    ok('an unknown flag is refused in one line', one(/unknown flag --speed/, 'make', '--out', dir, '--speed', '2'));
    ok('a missing --out is refused in one line', one(/make needs --out/, 'make', '--palette', 'dusk'));
    const { findBrowser, open, fileUrl } = await import('./browser.mjs');
    if (!findBrowser()) console.log('skip  browser check (no browser found)');
    else {
      let b; try { b = await open(fileUrl(path.join(dir, 'a', 'film.html')), 320, 180) } catch (e) { ok('browser: the page opens (' + e.message.split('\n')[0].slice(0, 200) + ')', false) }
      if (b) try {
        const shot = async t => { await b.run(`Promise.resolve(film.draw(${t})).then(paint)`); return b.shot() };
        const a1 = await shot(1.5), a2 = await shot(3.5), a3 = await shot(1.5);
        ok('browser: draw(1.5), draw(3.5), draw(1.5) again: the same picture after the jump back, and it moves', a1.equals(a3) && !a1.equals(a2) && !b.errors.length);
        await b.run('film.set({ palette: "autumn" }).then(paint)'); const s2 = await b.shot();
        ok('browser: film.set redraws with the new settings', !s2.equals(a1) && !b.errors.length);
      } finally { await b.close() }
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
  if (bad) throw new Refuse(`self-test: ${bad} failed, ${pass} passed`);
  return `yarn self-test: all ${pass} passed`;
}

async function main(argv) {
  const [cmd, ...rest] = argv;
  if (cmd === 'make') return make(rest);
  if (cmd === 'test') { if (rest.length) fail('test takes nothing more'); return selfTest() }
  fail(`${cmd ? 'unknown command ' + cmd : 'no command'}: use make --out <folder> [--progress ...] or test`);
}
if (isMain(process.argv[1], import.meta.url)) {
  try { console.log(await main(process.argv.slice(2))) }
  catch (e) { console.error('yarn: ' + (e && e.message || e)); process.exit(1) }
}
