import './oops.js'; // plain-English errors
// How a language model works, as a film: LLM Atlas (one HTML file, Canvas 2D, no libraries) shows tokens flowing through
// six weight layers, multi-head attention links, quantization from FP32 to INT4 and temperature sampling. This makes a
// film page of it that steps through those stages on a timeline, using the page's own guided tour for the camera and
// the captions, so render.mjs records it like any film. Free: no AI, no credits, no network.
//   node scripts/llmatlas.mjs make --out <folder> [--stage tokens|attention|quantization|sampling|all] [--text "<prompt>"]
//        [--precision fp32|fp16|int8|int4] [--temp 0.7] [--seconds 12] [--size 1920x1080] [--fps 24] [--seed 1]
//        [--warmup 1] [--interactive yes|no]
//        writes <folder>/film.html (window.film = { seconds, ready, draw(t), params, set }) and prints the render command.
//        What the page truly supports, and what each stage does on the timeline:
//          tokens        the tour's Input step; the prompt is typed in again so its tokens fly in from the front
//          attention     the tour's Attention step: causal masking on, three heads drawn as coloured links, the heatmap
//          quantization  the tour's Quantization step; the precision steps FP32, FP16, INT8, INT4 at each quarter
//          sampling      the tour's Sampling step; the temperature sweeps from 0.15 to 1.6 and the next-token chart spreads
//          all           the four in turn, each a quarter of --seconds
//        --text is typed into the page's prompt box. Its tokenizer is approximate: lower case, words over four letters
//        split into 4- and 3-letter pieces, and only the first 21 tokens enter the field. The model is illustrative
//        (fixed weights, a six-number embedding), as the page itself says; it does not run a real network.
//        The page's web fonts (JetBrains Mono, Space Grotesk, SIL OFL 1.1) load from Google Fonts only with
//        --interactive yes; the film uses the system's monospace so nothing comes from the network.
//        --interactive yes keeps the page's own intro, buttons, sliders and drag-to-orbit on its own clock; only the
//        text, precision and temperature are set. film.params lists stage, text, precision, temp and seed (all live);
//        film.set({ name: value }) loads the page again with them and draws the same t again.
//   node scripts/llmatlas.mjs test      self-check (no network, no ffmpeg; the browser part runs if a browser starts)
// Built from: engineering87/llm-atlas (MIT), bundled at vendor/llm-atlas
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { scenePage, filmShell, Refuse, fail, parseFlags, num, oneOf, sizeOf, validParams, patch, isMain } from './livefilm.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const VENDOR = path.join(here, '..', 'vendor', 'llm-atlas');
export const STAGES = ['tokens', 'attention', 'quantization', 'sampling', 'all'];

// the settings: one function for Node and the page (no outside names)
export function apply(o, p) {
  const STAGES = ['tokens', 'attention', 'quantization', 'sampling', 'all'], PREC = ['fp32', 'fp16', 'int8', 'int4'];
  const s = Object.assign({}, o);
  for (const [k, v] of Object.entries(p || {})) {
    if (k === 'stage') { if (!STAGES.includes(v)) throw Error('stage must be one of ' + STAGES.join(', ') + ', not "' + v + '"'); s.stage = v }
    else if (k === 'text') { const t = String(v).replace(/\s+/g, ' ').trim(); if (!t || t.length > 200) throw Error('text must be 1 to 200 characters'); s.text = t }
    else if (k === 'precision') { const q = String(v).toLowerCase(); if (!PREC.includes(q)) throw Error('precision must be one of ' + PREC.join(', ') + ', not "' + v + '"'); s.precision = q }
    else if (k === 'temp') { const n = +v; if (v === '' || !(n >= 0.1 && n <= 2)) throw Error('temp must be a number from 0.1 to 2, not "' + v + '"'); s.temp = n }
    else if (k === 'seed') { const n = +v; if (!Number.isInteger(n) || n < 0 || n > 4294967295) throw Error('seed must be a whole number from 0 to 4294967295'); s.seed = n }
    else throw Error('unknown setting "' + k + '"; the settings are stage, text, precision, temp, seed');
  }
  return s;
}
export function paramsOf(o) {
  return [
    { name: 'stage', label: 'Stage the film steps through (all: the four in turn)', type: 'choice', options: ['tokens', 'attention', 'quantization', 'sampling', 'all'], value: o.stage, live: true },
    { name: 'text', label: 'Prompt typed into the page (first 21 tokens)', type: 'text', value: o.text, live: true },
    { name: 'precision', label: 'Weight precision (the quantization stage steps FP32 to INT4)', type: 'choice', options: ['fp32', 'fp16', 'int8', 'int4'], value: o.precision, live: true },
    { name: 'temp', label: 'Sampling temperature (the sampling stage sweeps 0.15 to 1.6)', type: 'number', min: 0.1, max: 2, step: 0.05, value: o.temp, live: true },
    { name: 'seed', label: 'Seed for the sampled tokens', type: 'number', min: 0, max: 4294967295, step: 1, value: o.seed, live: true },
  ];
}

// runs in the page after its own script: sets the prompt, precision and temperature, then (film) drives the tour
const DIRECTOR = `<script>(function(){ var o = window.__opt; if (!o) return;
  var $ = function (id) { return document.getElementById(id) };
  var click = function (id) { var e = $(id); if (e) e.click() };
  var range = function (id, v) { var e = $(id); e.value = v; e.dispatchEvent(new Event('input')) };
  var prec = function (k) { var b = document.querySelector('#seg button[data-k="' + k + '"]'); if (b) b.click() };
  var at = function (s, f) { setTimeout(f, Math.max(0, Math.round(s * 1000))) };
  var typeText = function () { var p = $('prompt'); p.value = o.text; p.dispatchEvent(new Event('input')) };
  var STEP = { tokens: 1, attention: 4, quantization: 5, sampling: 6 };
  var go = function (n) { click('tour-btn'); for (var i = 0; i < n; i++) click('tnext') };
  addEventListener('DOMContentLoaded', function () {
    typeText(); prec(o.precision); range('temp', Math.round(o.temp * 100));
    if (o.live) return;
    click('introExplore');
    var plan = o.stage === 'all' ? ['tokens', 'attention', 'quantization', 'sampling'] : [o.stage], len = o.seconds / plan.length;
    plan.forEach(function (st, i) {
      var t0 = (o.warmup || 0) + i * len;
      at(t0, function () { go(STEP[st]); if (st !== 'quantization') prec(o.precision); if (st !== 'sampling') range('temp', Math.round(o.temp * 100)); if (st === 'tokens') typeText() });
      if (st === 'quantization') ['fp32', 'fp16', 'int8', 'int4'].forEach(function (k, j) { at(t0 + j * len / 4, function () { prec(k) }) });
      if (st === 'sampling') for (var q = 0; q <= 24; q++) (function (q) { at(t0 + q * len / 24, function () { range('temp', Math.round((0.15 + 1.45 * q / 24) * 100)) }) })(q);
    });
  });
})();</script>`;

export function build({ stage = 'all', text = 'the cat sat on the warm mat and', precision = 'int4', temp = 0.7, seconds = 12, w = 1920, h = 1080, fps = 24, seed = 1, warmup = 1, live = false } = {}) {
  const opts = apply({ seconds, warmup, live }, { stage, text, precision, temp, seed });
  let html = fs.readFileSync(path.join(VENDOR, 'index.html'), 'utf8');
  if (!live) html = patch(html, [[/@import url\('https:\/\/fonts\.googleapis\.com[^']*'\);/, '/* web fonts left out of the film: system monospace, nothing from the network */']], 'vendor/llm-atlas/index.html');
  const { html: srcdoc, warn } = scenePage(html, { opts, fps, base: pathToFileURL(VENDOR + path.sep).href, live, head: DIRECTOR });
  return { html: filmShell(srcdoc, { w, h, fps, seconds, warmup, opts, apply, paramsOf, live, title: 'llm atlas ' + opts.stage }), opts, warn };
}

const FLAGS = ['out', 'stage', 'text', 'precision', 'temp', 'seconds', 'size', 'fps', 'seed', 'warmup', 'interactive'];
const posix = p => p.replace(/\\/g, '/');
export function make(list) {
  const a = parseFlags(list, FLAGS);
  if (a._.length) fail(`make takes no names, only flags (not "${a._.join(' ')}")`);
  if (!a.out) fail('make needs --out <folder>');
  oneOf(a.stage, '--stage', STAGES);
  const live = oneOf(a.interactive, '--interactive', ['yes', 'no'], 'no') === 'yes';
  const [w, h] = sizeOf(a.size);
  const o = { stage: a.stage, text: a.text, precision: a.precision, temp: num(a.temp, '--temp', 0.1, 2), seconds: num(a.seconds, '--seconds', 1, 600, 12), fps: num(a.fps, '--fps', 1, 120, 24, true), seed: num(a.seed, '--seed', 0, 4294967295, 1, true), warmup: num(a.warmup, '--warmup', 0, 60, 1), w, h, live };
  for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k];
  let r; try { r = build(o) } catch (e) { if (e instanceof Refuse) throw e; fail(e.message) }
  fs.mkdirSync(a.out, { recursive: true }); const file = path.join(a.out, 'film.html'); fs.writeFileSync(file, r.html);
  const s = r.opts;
  return [`wrote ${file} (stage ${s.stage}, ${w}x${h}, ${s.seconds} s at ${o.fps || 24} fps, ${s.precision}, temp ${s.temp}, seed ${s.seed}${live ? ', interactive: own clock and controls' : ''})`,
    `text: "${s.text}"`,
    `render: node "${posix(path.relative(process.cwd(), here) || '.')}/render.mjs" "${posix(file)}" "${posix(path.join(a.out, 'llmatlas.mp4'))}" --fps ${o.fps || 24} --shape ${w}x${h}`].join('\n');
}

async function selfTest() {
  let pass = 0, bad = 0; const ok = (name, c) => { if (c) pass++; else bad++; console.log((c ? 'ok   ' : 'FAIL ') + name) };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'llmatlas-'));
  const me = fileURLToPath(import.meta.url);
  const cli = (...a) => { const q = spawnSync(process.execPath, [me, ...a], { encoding: 'utf8' }); return { code: q.status, out: (q.stdout + q.stderr).trim() } };
  try {
    ok('vendor/llm-atlas: index.html, its LICENSE and SOURCE.md are bundled', ['index.html', 'LICENSE', 'SOURCE.md'].every(f => fs.existsSync(path.join(VENDOR, f))) && /Commit: [0-9a-f]{40}/.test(fs.readFileSync(path.join(VENDOR, 'SOURCE.md'), 'utf8')));
    // the contract and the params
    const r = cli('make', '--out', path.join(dir, 'a'), '--stage', 'quantization', '--text', 'Why is the sky blue', '--seconds', '4', '--size', '320x180', '--seed', '3');
    const h = r.code === 0 ? fs.readFileSync(path.join(dir, 'a', 'film.html'), 'utf8') : '';
    ok('make: writes film.html with window.film = { seconds, ready, draw, params, set }', r.code === 0 && /window\.film = \{ seconds: 4, fps: FPS/.test(h) && /window\.film\.ready = boot\(\)/.test(h) && /const draw = t =>/.test(h) && /params: paramsOf\(window\.__sceneOpt\), set, draw/.test(h));
    ok('make: the flags reach the page (stage, text, seed) and nothing loads from the network', /\\"stage\\":\\"quantization\\"/.test(h) && /Why is the sky blue/.test(h) && /\\"seed\\":3/.test(h) && !/fonts\.googleapis/.test(h) && /render: node .*render\.mjs .* --fps 24 --shape 320x180/.test(r.out));
    const o = apply({ seconds: 4, warmup: 1 }, { stage: 'all', text: 'hi there', precision: 'int8', temp: 0.7, seed: 1 }), ps = paramsOf(o);
    ok('params: 3 to 6 valid settings, all live', validParams(ps) && ps.every(p => p.live) && ps.map(p => p.name).join() === 'stage,text,precision,temp,seed');
    const changed = { stage: 'sampling', text: 'a new prompt', precision: 'fp32', temp: 1.4, seed: 9 };
    ok('params: every live setting changes the options, and an unknown one is refused', ps.every(p => JSON.stringify(apply(o, { [p.name]: changed[p.name] })) !== JSON.stringify(o)) && (() => { try { apply(o, { colour: 1 }); return false } catch { return true } })());
    for (const s of STAGES) { const q = cli('make', '--out', path.join(dir, s), '--stage', s, '--seconds', '2'); ok(`make --stage ${s}: resolves`, q.code === 0 && q.out.includes(`stage ${s},`)) }
    const live = cli('make', '--out', path.join(dir, 'live'), '--interactive', 'yes');
    ok('make --interactive yes: live, own clock, web fonts kept', live.code === 0 && /LIVE = true/.test(fs.readFileSync(path.join(dir, 'live', 'film.html'), 'utf8')) && /fonts\.googleapis/.test(fs.readFileSync(path.join(dir, 'live', 'film.html'), 'utf8')));
    // refusals in one line
    const one = (re, ...a) => { const q = cli(...a); return q.code !== 0 && re.test(q.out) && !q.out.includes('\n') };
    ok('a bad --stage is refused in one line', one(/--stage must be tokens, attention, quantization, sampling or all, not "layers"/, 'make', '--out', dir, '--stage', 'layers'));
    ok('an unknown flag is refused in one line', one(/unknown flag --colour/, 'make', '--out', dir, '--colour', 'red'));
    ok('an empty --text is refused in one line', one(/text must be 1 to 200 characters/, 'make', '--out', dir, '--text', ' '));
    ok('a bad --precision is refused in one line', one(/precision must be one of/, 'make', '--out', dir, '--precision', 'int2'));
    ok('a bad --size is refused in one line', one(/--size must look like 1920x1080/, 'make', '--out', dir, '--size', 'big'));
    ok('a missing --out is refused in one line', one(/make needs --out/, 'make', '--stage', 'all'));
    // the browser: the same t twice, with a jump in between, gives the same picture
    const { findBrowser, open, fileUrl } = await import('./browser.mjs');
    if (!findBrowser()) console.log('skip  browser check (no browser found)');
    else {
      let b; try { b = await open(fileUrl(path.join(dir, 'a', 'film.html')), 320, 180) } catch (e) { console.log('skip  browser check (' + e.message.split('\n')[0].slice(0, 120) + ')') }
      if (b) try {
        const shot = async t => { await b.run(`Promise.resolve(film.draw(${t})).then(paint)`); return b.shot() };
        const a1 = await shot(1.5), a2 = await shot(3.5), a3 = await shot(1.5);
        ok('browser: draw(1.5), draw(3.5), draw(1.5) again: the same picture after the jump back, and it moves', a1.equals(a3) && !a1.equals(a2) && !b.errors.length);
        const q = await b.run('[film.page.document.getElementById("v-prec").textContent, film.page.document.getElementById("prompt").value]');
        ok('browser: at t = 1.5 of 4 s the quantization stage is on FP16 (FP32 at 0, FP16 at 1, INT8 at 2), and the prompt is typed in', q[0] === 'FP16' && q[1] === 'Why is the sky blue');
        await b.run('film.set({ precision: "fp32", stage: "attention" }).then(paint)'); const s2 = await b.shot();
        ok('browser: film.set redraws with the new settings', !s2.equals(a1) && !b.errors.length && (await b.run('film.params.find(p => p.name === "stage").value')) === 'attention');
      } finally { await b.close() }
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
  if (bad) throw new Refuse(`self-test: ${bad} failed, ${pass} passed`);
  return `llmatlas self-test: all ${pass} passed`;
}

async function main(argv) {
  const [cmd, ...rest] = argv;
  if (cmd === 'make') return make(rest);
  if (cmd === 'test') { if (rest.length) fail('test takes nothing more'); return selfTest() }
  fail(`${cmd ? 'unknown command ' + cmd : 'no command'}: use make --out <folder> [--stage ...] or test`);
}
if (isMain(process.argv[1], import.meta.url)) {
  try { console.log(await main(process.argv.slice(2))) }
  catch (e) { if (e instanceof Refuse || /^(stage|text|precision|temp|seed|unknown setting)/.test(e.message)) { console.error('llmatlas: ' + e.message); process.exit(1) } throw e }
}
