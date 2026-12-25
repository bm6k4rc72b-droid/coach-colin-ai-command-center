import './oops.js'; // plain-English errors
// A beating heart under a sci-fi field-survey scanner, as a film: the photoreal heart turns and contracts on its beat,
// a reticle and a dotted trace lock onto six regions one by one, a live ECG runs in the survey panel and a macro
// camera shows the scanned spot. The sound (an ambient drone, the lub-dub of each beat, scan ticks, whooshes, lock
// chimes) is the page's own Web Audio synthesis, rendered offline to a WAV that lines up with the film to the frame.
// Free: no AI, no credits, no network.
//   node scripts/heart.mjs make --out <folder> [--bpm 68] [--scan survey|hold|off] [--region 1-6] [--hud yes|no]
//        [--sound yes|no] [--model <file.glb>] [--seconds 12] [--size 1920x1080] [--fps 24] [--seed 1] [--warmup 1]
//        [--interactive yes|no]
//        writes <folder>/film.html (window.film = { seconds, ready, draw(t), params, set }) and, with --sound yes (the
//        default, needs Chrome or Edge), <folder>/heart.wav: 44.1 kHz stereo, the same length as the film.
//        --scan survey: the six regions in turn (3.4 s each), then SURVEY COMPLETE, and round again (the original);
//               hold: the scanner locks onto --region and stays; off: the heart alone, no scanning.
//        --hud no hides the panels, the trace and the title, leaving the heart on its studio background.
//        --model: your own .glb instead of the bundled heart (centred and scaled to the same size; the six region
//        anchors are found on its surface the same way). The bundled heart is "Realistic Human Heart" by neshallads
//        (sketchfab.com/neshallads), CC BY 4.0: credit it in any film that shows it (see vendor/cardia-survey/SOURCE.md).
//        The page's font (IBM Plex Mono, SIL OFL 1.1) loads from Google Fonts only with --interactive yes; films use
//        the system's monospace.
//        --interactive yes keeps the page's own clock, buttons (REC, REPLAY, AUDIO) and live sound on a click.
//        film.params lists bpm, scan, region and hud (live), sound (set when made) and seed; film.set({ name: value })
//        loads the page again with them and draws the same t again (heart.wav follows the settings given to make).
//   node scripts/heart.mjs test      self-check (no network, no ffmpeg; the browser part runs if a browser starts)
// The heart, the scan and the sound need three.js r170 and its addons, read from vendor/anidoodle/engine/vendor/three
// and vendor/three-addons on disk; if the skill folder moves, make the page again. Opened by hand, film.html needs a
// browser allowed to read local files (render.mjs starts Chrome that way).
// Built from: carolinacherry/cardia-survey (MIT code; the heart model is CC BY 4.0), bundled at vendor/cardia-survey
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { threePath, findThree, THREE_MISSING } from './three-path.mjs';
import { scenePage, filmShell, Refuse, fail, parseFlags, num, oneOf, sizeOf, validParams, patch, wavBuffer, isMain } from './livefilm.js';

const here = path.dirname(fileURLToPath(import.meta.url)), skill = path.join(here, '..');
export const VENDOR = path.join(skill, 'vendor', 'cardia-survey');
export const MODEL = path.join(VENDOR, 'assets', 'heart.glb');
const THREE_FILE = threePath(), ADDONS = path.join(skill, 'vendor', 'three-addons');
export const CREDIT = '"Realistic Human Heart" by neshallads (sketchfab.com/neshallads), CC BY 4.0';
const SR = 44100;

// the settings: one function for Node and the page (no outside names)
export function apply(o, p) {
  const s = Object.assign({}, o), yes = v => v === true || /^(yes|true|1|on)$/i.test(String(v)), no = v => v === false || /^(no|false|0|off)$/i.test(String(v));
  for (const [k, v] of Object.entries(p || {})) {
    if (k === 'bpm') { const n = +v; if (v === '' || !(n >= 40 && n <= 180)) throw Error('bpm must be a number from 40 to 180, not "' + v + '"'); s.bpm = n }
    else if (k === 'scan') { if (!['survey', 'hold', 'off'].includes(v)) throw Error('scan must be survey, hold or off, not "' + v + '"'); s.scan = v }
    else if (k === 'region') { const n = +v; if (!Number.isInteger(n) || n < 1 || n > 6) throw Error('region must be a whole number from 1 to 6, not "' + v + '"'); s.region = n }
    else if (k === 'hud') { if (!yes(v) && !no(v)) throw Error('hud must be yes or no, not "' + v + '"'); s.hud = yes(v) }
    else if (k === 'seed') { const n = +v; if (!Number.isInteger(n) || n < 0 || n > 4294967295) throw Error('seed must be a whole number from 0 to 4294967295'); s.seed = n }
    else if (k === 'sound') throw Error('sound is set when the film is made: node scripts/heart.mjs make --sound yes|no');
    else throw Error('unknown setting "' + k + '"; the settings are bpm, scan, region, hud, seed (sound is set when made)');
  }
  return s;
}
export function paramsOf(o) {
  return [
    { name: 'bpm', label: 'Heart rate, beats per minute (the beat, the ECG and the lub-dub)', type: 'number', min: 40, max: 180, step: 1, value: o.bpm, live: true },
    { name: 'scan', label: 'Scan: survey (six regions in turn), hold (one region), off (the heart alone)', type: 'choice', options: ['survey', 'hold', 'off'], value: o.scan, live: true },
    { name: 'region', label: 'Region held by scan hold (1 aorta, 2 right atrium, 3 left ventricle, 4 coronary, 5 left auricle, 6 apex)', type: 'number', min: 1, max: 6, step: 1, value: o.region, live: true },
    { name: 'hud', label: 'Panels, trace and title on screen', type: 'bool', value: o.hud, live: true },
    { name: 'sound', label: 'Sound as heart.wav (set when made)', type: 'bool', value: o.sound, live: false },
    { name: 'seed', label: 'Seed (the scrambled letters and the noise in the sound)', type: 'number', min: 0, max: 4294967295, step: 1, value: o.seed, live: true },
  ];
}

// runs in the page before its own scripts: the model reader, the ready signal, and (films) the sound logger and the
// offline sound renderer
const HEAD = `<script>(function(){ var o = window.__opt;
  window.__sceneReady = new Promise(function (ok, no) { window.__markReady = ok; window.__sceneFail = no });
  window.__loadModel = function (loader, cb) {
    var x = new XMLHttpRequest(); x.open('GET', o.model); x.responseType = 'arraybuffer';
    x.onload = function () { if (!x.response || !x.response.byteLength) return window.__sceneFail(Error('could not read the model ' + o.model));
      loader.parse(x.response, o.model.replace(/[^\\/]*$/, ''), cb, function (e) { window.__sceneFail(Error('the model is not a glb three.js can read: ' + (e && e.message || e))) }) };
    x.onerror = function () { window.__sceneFail(Error('could not read the model ' + o.model + ' (a browser opening it by hand must be allowed to read local files)')) };
    x.send();
  };
  if (o.live) return;
  // films: the page's sound calls are written down with their virtual time instead of played
  window.__audioLog = [];
  window.__wrapAudio = function (A) {
    window.__audioOrig = A;
    var w = { get enabled() { return false }, toggle: function () { return false }, captureStream: function () { return A.captureStream() } };
    ['scrambleTick', 'scanTick', 'whoosh', 'lock', 'heartbeat', 'archive', 'complete'].forEach(function (n) { w[n] = function () { window.__audioLog.push([performance.now(), n, [].slice.call(arguments)]) } });
    return w;
  };
  // ... and played back later into an OfflineAudioContext, each at its time from the film's start (fromMs)
  window.__renderSound = function (fromMs, secs, sr) {
    var A = window.__audioOrig, Off = window.OfflineAudioContext, keep = Off.prototype.resume, ctx = null;
    Off.prototype.resume = function () { return Promise.resolve() };
    window.__offlineCtx = function () { return ctx = new Off(2, Math.ceil(sr * secs), sr) };
    try { A.toggle() } finally { window.__offlineCtx = null; Off.prototype.resume = keep }
    var n = 0;
    window.__audioLog.forEach(function (e) { var at = (e[0] - fromMs) / 1000; if (at < 0 || at >= secs) return; window.__AT = at; A[e[1]].apply(A, e[2]); n++ });
    window.__AT = 0;
    return ctx.startRendering().then(function (buf) {
      var L = buf.getChannelData(0), R = buf.getChannelData(1), u = new Uint8Array(L.length * 8), f = new Float32Array(u.buffer);
      for (var i = 0; i < L.length; i++) { f[2 * i] = L[i]; f[2 * i + 1] = R[i] }
      var s = ''; for (var j = 0; j < u.length; j += 0x8000) s += String.fromCharCode.apply(null, u.subarray(j, j + 0x8000));
      return { events: n, data: btoa(s) };
    });
  };
})();</script>`;

// the page, patched: each patch must match exactly as many times as given, else the upstream page has changed
function pagePatches(o) {
  const three = pathToFileURL(THREE_FILE).href, addons = pathToFileURL(ADDONS + path.sep).href;
  return [
    ['"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js"', `"three":"${three}"`],
    ['"three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"', `"three/addons/":"${addons}"`],
    ["import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';", "import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';\nconst __SCAN = (window.__opt && window.__opt.scan) || 'survey', __REGION = (window.__opt && window.__opt.region) || 1;"],
    ["loader.load('assets/heart.glb', (gltf)=>{", 'window.__loadModel(loader, (gltf)=>{'],
    ['heartLoaded = true;', 'heartLoaded = true; window.__markReady && window.__markReady();'],
    ['const BEAT_PERIOD = 0.88;', 'const BEAT_PERIOD = 60 / ((window.__opt && window.__opt.bpm) || 68.18);'],
    ['if(specIdx<0){ if(t-introStart>1.2) nextSpecimen(); }', "if(specIdx<0){ if(t-introStart>1.2 && __SCAN!=='off') nextSpecimen(); }"],
    ['else if(t-phaseStart>SCAN_DUR){ nextSpecimen(); }', "else if(t-phaseStart>SCAN_DUR && __SCAN!=='hold'){ nextSpecimen(); }"],
    ['specIdx++;', "specIdx = __SCAN==='hold' ? __REGION-1 : specIdx+1;"],
    ['const Audio = (()=>{', 'const Audio = (window.__wrapAudio||(a=>a))((()=>{'],
    ['})();\n\nconst audioBtn', '})());\n\nconst audioBtn'],
    ['ctx = new (window.AudioContext||window.webkitAudioContext)();', 'ctx = window.__offlineCtx ? window.__offlineCtx() : new (window.AudioContext||window.webkitAudioContext)();'],
    ['const t0 = ctx.currentTime + when;', 'const t0 = ctx.currentTime + when + (window.__AT||0);', 3],
    ...(o.live ? [] : [[/<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">\s*<link href="https:\/\/fonts\.googleapis\.com[^"]*" rel="stylesheet">/, '<!-- web font left out of the film: system monospace, nothing from the network -->']]),
  ];
}
const HIDE_FILM = '#rec-btn,#replay-btn,#audio-btn,#audio-hint', HIDE_HUD = '#survey,#macro,#overlay-svg,#brand,#complete';

export function build({ bpm = 68, scan = 'survey', region = 1, hud = true, sound = true, model = MODEL, seconds = 12, w = 1920, h = 1080, fps = 24, seed = 1, warmup = 1, live = false } = {}) {
  const opts = apply({ seconds, warmup, live, sound: !!sound, model: pathToFileURL(path.resolve(model)).href }, { bpm, scan, region, hud, seed });
  const html = patch(fs.readFileSync(path.join(VENDOR, 'index.html'), 'utf8'), pagePatches(opts), 'vendor/cardia-survey/index.html');
  // --hud no also hides through a rule the page reads, so film.set({ hud }) works on the fresh page
  const head = HEAD + `<script>if(window.__opt&&!window.__opt.hud)document.documentElement.classList.add('nohud')</script><style>.nohud :is(${HIDE_HUD}){display:none!important}</style>`;
  const { html: srcdoc, warn } = scenePage(html, { opts, fps, base: pathToFileURL(VENDOR + path.sep).href, live, head, hide: live ? '' : HIDE_FILM });
  return { html: filmShell(srcdoc, { w, h, fps, seconds, warmup, opts, apply, paramsOf, live, title: 'heart survey' }), opts, warn };
}

// the sound: a small copy of the film is stepped to its end with the page's sound calls written down, then they are
// played into an OfflineAudioContext and come back as samples
export async function renderSound(cfg, file) {
  const { findBrowser, open, fileUrl, temp } = await import('./browser.mjs');
  if (!findBrowser()) return 'no browser found, so no heart.wav: set CHROME to Chrome or Edge, or make it again with --sound no';
  const dir = temp();
  try {
    const page = path.join(dir, 'sound.html'); fs.writeFileSync(page, build({ ...cfg, w: 320, h: 180, live: false }).html);
    const b = await open(fileUrl(page), 320, 180);
    try {
      await b.run(`film.draw(${cfg.seconds})`);
      const fromMs = (await b.run('film.page.__scene.t0')) + Math.round(cfg.warmup * cfg.fps) * 1000 / cfg.fps;
      const r = await b.run(`film.page.__renderSound(${fromMs}, ${cfg.seconds}, ${SR})`);
      if (b.errors.length) throw Error('the page failed while making the sound: ' + b.errors[0]);
      const raw = Buffer.from(r.data, 'base64'), f = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4), n = f.length / 2;
      const L = new Float32Array(n), R = new Float32Array(n); let peak = 0;
      for (let i = 0; i < n; i++) { L[i] = f[2 * i]; R[i] = f[2 * i + 1]; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])) }
      const k = peak > 0.891 ? 0.891 / peak : 1; if (k < 1) for (let i = 0; i < n; i++) { L[i] *= k; R[i] *= k }
      fs.writeFileSync(file, wavBuffer(L, R, SR));
      return `wrote ${file}: ${(n / SR).toFixed(2)} s, ${r.events} sound events from the page, peak ${(20 * Math.log10(Math.max(1e-9, peak * k))).toFixed(1)} dBFS`;
    } finally { await b.close() }
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
}

const FLAGS = ['out', 'bpm', 'scan', 'region', 'hud', 'sound', 'model', 'seconds', 'size', 'fps', 'seed', 'warmup', 'interactive'];
const posix = p => p.replace(/\\/g, '/');
const yesNo = (v, name, d) => { if (v === undefined) return d; if (!/^(yes|no)$/.test(v)) fail(`${name} must be yes or no, not "${v}"`); return v === 'yes' };
export function config(list) {
  const a = parseFlags(list, FLAGS);
  if (a._.length) fail(`make takes no names, only flags (not "${a._.join(' ')}")`);
  if (!a.out) fail('make needs --out <folder>');
  const [w, h] = sizeOf(a.size);
  let model = MODEL;
  if (a.model !== undefined) {
    model = path.resolve(a.model);
    if (!fs.existsSync(model) || !fs.statSync(model).isFile()) fail(`--model: file not found: ${model}`);
    const head = Buffer.alloc(4), fd = fs.openSync(model, 'r'); fs.readSync(fd, head, 0, 4, 0); fs.closeSync(fd);
    if (head.toString('latin1') !== 'glTF') fail(`--model must be a binary glTF (.glb) file; ${path.basename(model)} is not one`);
  } else if (!fs.existsSync(MODEL)) fail(`the bundled heart model is not in this copy of Odysseus (vendor/cardia-survey/assets/heart.glb; installed plugins leave it out): give your own with --model <file.glb>, or get the full repo: git clone https://github.com/shihaanhussain/odysseus`);
  const cfg = {
    out: a.out, bpm: num(a.bpm, '--bpm', 40, 180, 68), scan: oneOf(a.scan, '--scan', ['survey', 'hold', 'off'], 'survey'), region: num(a.region, '--region', 1, 6, 1, true),
    hud: yesNo(a.hud, '--hud', true), sound: yesNo(a.sound, '--sound', true), model, w, h, seconds: num(a.seconds, '--seconds', 1, 600, 12), fps: num(a.fps, '--fps', 1, 120, 24, true),
    seed: num(a.seed, '--seed', 0, 4294967295, 1, true), warmup: num(a.warmup, '--warmup', 0, 60, 1), live: oneOf(a.interactive, '--interactive', ['yes', 'no'], 'no') === 'yes',
  };
  if (!findThree()) fail(THREE_MISSING);
  for (const f of [path.join(ADDONS, 'loaders', 'GLTFLoader.js')]) if (!fs.existsSync(f)) fail(`three.js is missing at ${f}; the vendor folders must be complete`);
  return cfg;
}
export async function make(list) {
  const cfg = config(list);
  const r = build(cfg);
  fs.mkdirSync(cfg.out, { recursive: true }); const file = path.join(cfg.out, 'film.html'); fs.writeFileSync(file, r.html);
  const lines = [`wrote ${file} (${cfg.w}x${cfg.h}, ${cfg.seconds} s at ${cfg.fps} fps, ${cfg.bpm} bpm, scan ${cfg.scan}${cfg.scan === 'hold' ? ' region ' + cfg.region : ''}, hud ${cfg.hud ? 'yes' : 'no'}, seed ${cfg.seed}${cfg.live ? ', interactive: own clock, buttons and live sound' : ''})`];
  lines.push(cfg.model === MODEL ? `credit in the film: ${CREDIT}` : `model: ${cfg.model} (give it its own credit)`);
  if (cfg.sound && !cfg.live) lines.push(await renderSound(cfg, path.join(cfg.out, 'heart.wav')));
  const mp4 = posix(path.join(cfg.out, 'heart.mp4'));
  lines.push(`render: node "${posix(path.relative(process.cwd(), here) || '.')}/render.mjs" "${posix(file)}" "${mp4}" --fps ${cfg.fps} --shape ${cfg.w}x${cfg.h}`);
  if (cfg.sound && !cfg.live && fs.existsSync(path.join(cfg.out, 'heart.wav'))) lines.push(`then the sound: ffmpeg -i "${mp4}" -i "${posix(path.join(cfg.out, 'heart.wav'))}" -c:v copy -c:a aac -shortest "${posix(path.join(cfg.out, 'heart-sound.mp4'))}"`);
  return lines.join('\n');
}

async function selfTest() {
  let pass = 0, bad = 0; const ok = (name, c) => { if (c) pass++; else bad++; console.log((c ? 'ok   ' : 'FAIL ') + name) };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'heart-'));
  const me = fileURLToPath(import.meta.url);
  const cli = (...a) => { const q = spawnSync(process.execPath, [me, ...a], { encoding: 'utf8', timeout: 600000 }); return { code: q.status, out: (q.stdout + q.stderr).trim() } };
  try {
    const src = fs.readFileSync(path.join(VENDOR, 'SOURCE.md'), 'utf8');
    ok('vendor/cardia-survey: page, LICENSE, the CC BY heart and its credit are bundled', ['index.html', 'LICENSE', 'assets/heart.glb'].every(f => fs.existsSync(path.join(VENDOR, f))) && /Commit: [0-9a-f]{40}/.test(src) && /CC BY 4\.0/.test(src) && src.includes('sketchfab.com/neshallads'));
    // every patch still matches the bundled page exactly
    let built; try { built = build({ sound: false }); ok('the page patches all match the bundled page', true) } catch (e) { ok('the page patches all match the bundled page (' + e.message + ')', false) }
    const r = cli('make', '--out', path.join(dir, 'a'), '--bpm', '90', '--scan', 'hold', '--region', '3', '--hud', 'no', '--sound', 'no', '--seconds', '4', '--size', '320x180', '--seed', '5');
    const h = r.code === 0 ? fs.readFileSync(path.join(dir, 'a', 'film.html'), 'utf8') : '';
    ok('make: writes film.html with window.film = { seconds, ready, draw, params, set }', r.code === 0 && /window\.film = \{ seconds: 4, fps: FPS/.test(h) && /window\.film\.ready = boot\(\)/.test(h) && /params: paramsOf\(window\.__sceneOpt\), set, draw/.test(h));
    ok('make: the flags reach the page, three.js comes from disk, nothing from the network', /\\"bpm\\":90/.test(h) && /\\"scan\\":\\"hold\\"/.test(h) && /\\"region\\":3/.test(h) && /\\"hud\\":false/.test(h) && /\\"seed\\":5/.test(h) && !/cdn\.jsdelivr|fonts\.googleapis/.test(h) && /three\.module\.js/.test(h) && r.out.includes(CREDIT));
    const o = apply({ sound: true }, { bpm: 68, scan: 'survey', region: 1, hud: true, seed: 1 }), ps = paramsOf(o);
    ok('params: 3 to 6 valid settings; sound is set when made', validParams(ps) && ps.map(p => p.name).join() === 'bpm,scan,region,hud,sound,seed' && ps.find(p => p.name === 'sound').live === false);
    const changed = { bpm: 120, scan: 'off', region: 4, hud: false, seed: 7 };
    ok('params: every live setting changes the options; sound and unknown ones are refused', ps.filter(p => p.live).every(p => JSON.stringify(apply(o, { [p.name]: changed[p.name] })) !== JSON.stringify(o)) && [{ sound: false }, { colour: 1 }].every(x => { try { apply(o, x); return false } catch { return true } }));
    for (const s of ['survey', 'hold', 'off']) { const q = cli('make', '--out', path.join(dir, s), '--scan', s, '--sound', 'no', '--seconds', '2'); ok(`make --scan ${s}: resolves`, q.code === 0 && q.out.includes(`scan ${s}`)) }
    const glb = path.join(dir, 'own.glb'); fs.copyFileSync(MODEL, glb);
    const m = cli('make', '--out', path.join(dir, 'own'), '--model', glb, '--sound', 'no');
    ok('make --model: an own glb is used and named', m.code === 0 && m.out.includes('give it its own credit') && fs.readFileSync(path.join(dir, 'own', 'film.html'), 'utf8').includes(pathToFileURL(glb).href.replace(/"/g, '')));
    const live = cli('make', '--out', path.join(dir, 'live'), '--interactive', 'yes');
    ok('make --interactive yes: live, own buttons kept, no WAV', live.code === 0 && /LIVE = true/.test(fs.readFileSync(path.join(dir, 'live', 'film.html'), 'utf8')) && !fs.existsSync(path.join(dir, 'live', 'heart.wav')));
    const one = (re, ...a) => { const q = cli(...a); return q.code !== 0 && re.test(q.out) && !q.out.includes('\n') };
    ok('a bad --scan is refused in one line', one(/--scan must be survey, hold or off, not "spin"/, 'make', '--out', dir, '--scan', 'spin'));
    ok('a --bpm out of range is refused in one line', one(/--bpm must be a number from 40 to 180/, 'make', '--out', dir, '--bpm', '400'));
    ok('a --region of 7 is refused in one line', one(/--region must be a whole number from 1 to 6/, 'make', '--out', dir, '--region', '7'));
    ok('a --model that is not a glb is refused in one line', one(/--model must be a binary glTF/, 'make', '--out', dir, '--model', me));
    ok('a missing --model is refused in one line', one(/--model: file not found/, 'make', '--out', dir, '--model', path.join(dir, 'none.glb')));
    ok('an unknown flag is refused in one line', one(/unknown flag --colour/, 'make', '--out', dir, '--colour', 'red'));
    ok('a bad --sound is refused in one line', one(/--sound must be yes or no/, 'make', '--out', dir, '--sound', 'loud'));
    const { findBrowser, open, fileUrl } = await import('./browser.mjs');
    if (!findBrowser()) console.log('skip  browser check (no browser found)');
    else {
      const s = cli('make', '--out', path.join(dir, 'b'), '--seconds', '3', '--size', '320x180', '--bpm', '80');
      ok('browser: make --sound yes writes heart.wav as long as the film, with sound in it', s.code === 0 && /wrote .*heart\.wav: 3\.00 s, \d+ sound events/.test(s.out) && (() => { const w = fs.readFileSync(path.join(dir, 'b', 'heart.wav')); let p = 0; for (let i = 44; i < w.length; i += 2) p = Math.max(p, Math.abs(w.readInt16LE(i))); return w.length === 44 + 3 * SR * 4 && p > 1000 })());
      let b; try { b = await open(fileUrl(path.join(dir, 'b', 'film.html')), 320, 180) } catch (e) { ok('browser: the page opens (' + e.message.split('\n')[0].slice(0, 160) + ')', false) }
      if (b) try {
        const shot = async t => { await b.run(`Promise.resolve(film.draw(${t})).then(paint)`); return b.shot() };
        const a1 = await shot(1.4), a2 = await shot(2.6), a3 = await shot(1.4);
        ok('browser: draw(1.4), draw(2.6), draw(1.4) again: the same picture after the jump back, and it moves', a1.equals(a3) && !a1.equals(a2) && !b.errors.length);
        await b.run('film.set({ scan: "off", hud: false }).then(paint)'); const s2 = await b.shot();
        ok('browser: film.set redraws with the new settings', !s2.equals(a1) && !b.errors.length);
      } finally { await b.close() }
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
  if (bad) throw new Refuse(`self-test: ${bad} failed, ${pass} passed`);
  return `heart self-test: all ${pass} passed`;
}

async function main(argv) {
  const [cmd, ...rest] = argv;
  if (cmd === 'make') return make(rest);
  if (cmd === 'test') { if (rest.length) fail('test takes nothing more'); return selfTest() }
  fail(`${cmd ? 'unknown command ' + cmd : 'no command'}: use make --out <folder> [--bpm ...] or test`);
}
if (isMain(process.argv[1], import.meta.url)) {
  try { console.log(await main(process.argv.slice(2))) }
  catch (e) { if (e instanceof Refuse) { console.error('heart: ' + e.message); process.exit(1) } console.error('heart: ' + (e && e.message || e)); process.exit(1) }
}
