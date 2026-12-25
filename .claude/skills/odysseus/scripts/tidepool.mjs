#!/usr/bin/env node
import './oops.js'; // plain-English errors
// Tidepool: a pool of little creatures, each with a tiny evolving brain (13 senses, 2-10 hidden neurons, 4 muscles);
// nothing tells them to eat, flee or hunt, mutation and survival find it. make writes <folder>/film.html, a film page
// (window.film = { seconds, ready, draw(t), params, set }) that render.mjs records, with the pool's own HUD,
// chronicle (it narrates who takes the pool and who overthrows whom) and strata ribbon of lineages over time.
// Deterministic: the page already runs its world on a seeded generator (mulberry32) in whole ticks. The film page adds
// scene.mjs's clock code in its live form (Math.random seeded), pauses the page's own loop (it still paints, it no longer
// steps), and keeps the clock itself as a tick count: draw(t) runs the world to tick round(t * speed) and paints it. The world is a fixed size
// (--size), so the same seed gives the same history at any window size. Seeking forward steps on from where it is;
// seeking back replays from tick 0 (a fresh reset with the seed; no checkpoints: the whole history of 20 s at 120
// ticks a second, 2,400 ticks, replays in well under a second).
// Commands:
//   node scripts/tidepool.mjs make --out <folder> [--seconds 20] [--years-per-second 120] [--size 1920x1080] [--seed 1]
//        [--inspect yes] [--interactive yes]
//        --years-per-second is the pool's speed: the pool counts time in ticks (a creature lives at most 3,200), so
//        N is ticks per second of film (the page's own 1x is 60). --inspect yes opens the brain inspector on the
//        eldest creature of the oldest living lineage, live. --interactive yes keeps the page's own buttons, keys and
//        loop (draw(t) then pauses it and steps the world to t).
//   node scripts/tidepool.mjs test [--no-browser]
// Built from: V1999B/tidepool (MIT), bundled at vendor/tidepool
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildPage } from './scene.mjs';

class Refuse extends Error { }
const fail = m => { throw new Refuse(m) };
const here = path.dirname(fileURLToPath(import.meta.url));
const FILE = path.join(here, '..', 'vendor', 'tidepool', 'tidepool.html');
const FPS = 24;

// the rules for the settings, shared by make and by film.set() in the page (sent as text: no outside names)
export function check(o) {
  const no = m => { throw Error(m) };
  const seed = o.seed === undefined ? 1 : +o.seed, speed = o.speed === undefined ? 120 : +o.speed;
  if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) no(`--seed must be a whole number from 0 to 4294967295, not "${o.seed}"`);
  if (!Number.isFinite(speed) || speed < 1 || speed > 2000) no(`--years-per-second must be a number from 1 to 2000, not "${o.speed}"`);
  const inspect = o.inspect === undefined ? false : o.inspect === true || o.inspect === 'yes' ? true : o.inspect === false || o.inspect === 'no' ? false : no(`--inspect must be yes or no, not "${o.inspect}"`);
  return { seed, speed, inspect };
}

// the film driver: appended after the page's own script, so it reaches the page's world (tick, step, reset, draw...)
const DRIVER = `
(function () {
  const W0 = window.__tpOpt, FPS = W0.fps, LIVE = W0.live;
  const check = ${check.toString()};
  let opt = W0.opt;
  const PARAMS = W0.params;
  // the eldest creature of the oldest living lineage: a function of the world alone, so a jump gives the same pick
  const pick = () => { let b = null; for (const c of creatures) if (!b || c.lineage < b.lineage || (c.lineage === b.lineage && (c.age > b.age || (c.age === b.age && c.id < b.id)))) b = c; return b };
  // reset() leaves the sunlit patch where it was, and its first food falls there: start it where a fresh page has it
  const fresh = () => { sun = { x: 0.5, y: 0.5, r: 0.28 }; reset(opt.seed) };
  // the page's own loop keeps painting the world but no longer steps it: only draw(t) moves the pool on
  if (!LIVE) { paused = true; fresh() }
  const paint = () => {
    selected = opt.inspect ? pick() : null;
    document.getElementById('inspect').classList.toggle('show', !!selected);
    document.body.classList.toggle('poster', !LIVE && opt.inspect);
    draw(); updateStats();
  };
  let lastT = 0;
  const drawAt = t => {
    lastT = t;
    if (LIVE && !paused) document.getElementById('b-pause').click(); // the film takes over from the page's own loop
    const want = Math.round(t * opt.speed);
    if (want < tick || (LIVE && tick === 0)) fresh(); // back: replay from tick 0 with the seed
    while (tick < want) step();
    paint();
    return Promise.resolve();
  };
  const set = (p = {}) => {
    const o = { seed: opt.seed, speed: opt.speed, inspect: opt.inspect };
    for (const [k, v] of Object.entries(p)) { if (!(k in o)) throw Error('unknown setting ' + k + ' (it takes seed, speed, inspect)'); o[k] = v }
    const r = check(o), again = r.seed !== opt.seed;
    opt = r; for (const q of PARAMS) q.value = opt[q.name];
    if (again) fresh();
    return drawAt(lastT);
  };
  const film = { seconds: W0.seconds, fps: FPS, live: LIVE, params: PARAMS, set, draw: drawAt, get world() { return { tick, creatures: creatures.length, lineages: new Set(creatures.map(c => c.lineage)).size, seed: SEED } } };
  film.ready = Promise.resolve().then(() => drawAt(0));
  window.film = film;
})();`;

export function params(r) {
  return [
    { name: 'seed', label: 'Seed (the same seed gives the same history)', type: 'number', min: 0, max: 4294967295, step: 1, value: r.seed, live: true },
    { name: 'speed', label: 'Ticks of pool time per second of film', type: 'number', min: 1, max: 2000, step: 1, value: r.speed, live: true },
    { name: 'inspect', label: 'Open the brain of the oldest lineage\'s eldest', type: 'bool', value: r.inspect, live: true },
  ];
}

export function make(a) {
  if (!a.out) fail('make needs --out <folder>');
  if (a._.length) fail(`make takes no names, not "${a._.join(' ')}"`);
  const live = a.interactive === undefined ? false : a.interactive === 'yes' ? true : a.interactive === 'no' ? false : fail(`--interactive must be yes or no, not "${a.interactive}"`);
  let r; try { r = check({ seed: a.seed, speed: a['years-per-second'], inspect: a.inspect }) } catch (e) { fail(e.message) }
  const seconds = a.seconds === undefined ? 20 : +a.seconds;
  if (!Number.isFinite(seconds) || seconds < 0.5 || seconds > 3600) fail(`--seconds must be a number from 0.5 to 3600, not "${a.seconds}"`);
  const size = a.size || '1920x1080', sm = size.match(/^(\d{2,5})x(\d{2,5})$/);
  if (!sm) fail(`--size must look like 1920x1080, not "${size}"`);
  const [w, h] = [+sm[1], +sm[2]];
  if (!fs.existsSync(FILE)) fail(`the bundled tidepool page is missing (${FILE})`);
  let src = fs.readFileSync(FILE, 'utf8');
  if (!/function step\(\)/.test(src) || !/function reset\(seed\)/.test(src) || !/<\/body>/i.test(src)) fail('the bundled tidepool page has changed: step(), reset(seed) or </body> is missing (tidepool.mjs knows V1999B/tidepool 2905311)');
  // the world's size is the film's, whatever the window: the same seed gives the same history
  const opt = { fps: FPS, live, seconds, opt: r, params: params(r) };
  const head = `<script>window.__tpOpt = ${JSON.stringify(opt)};`
    + (live ? '' : `Object.defineProperty(window, 'innerWidth', { get: () => ${w} }); Object.defineProperty(window, 'innerHeight', { get: () => ${h} }); Object.defineProperty(window, 'devicePixelRatio', { get: () => 1 });`)
    + '</script>' + (live ? '' : '<style>#controls,#hint{display:none!important}</style>');
  src = src.replace(/<\/head>/i, () => head + '</head>').replace(/<\/body>(?![\s\S]*<\/body>)/i, () => `<script>${DRIVER}</script></body>`);
  // scene.mjs's clock in its live form: Math.random seeded; time stays real, so the page (and render.mjs) can still
  // wait for a frame. The film's clock is the tick count, set by draw(t) alone
  const { html } = buildPage(src, { seed: r.seed, fps: FPS, hide: '', camera: null, live: true });
  fs.mkdirSync(a.out, { recursive: true });
  const out = path.join(a.out, 'film.html');
  fs.writeFileSync(out, html);
  console.log(`wrote ${out} (${w}x${h}, ${seconds} s at ${FPS} fps, seed ${r.seed}, ${r.speed} ticks a second${r.inspect ? ', brain inspector open' : ''}${live ? ', interactive: own buttons and loop' : ''})`);
  console.log(`render: node scripts/render.mjs "${out}" "${path.join(a.out, 'tidepool.mp4')}" --fps ${FPS} --shape ${w}x${h}`);
  return out;
}

// ---------- the world in Node: the page's own script with a stand-in DOM, for the determinism test ----------
export function world(w = 1280, h = 800) {
  const src = fs.readFileSync(FILE, 'utf8');
  const code = [...src.matchAll(/<script>([\s\S]*?)<\/script>/gi)].map(m => m[1]).join('\n');
  const noop = () => { };
  const ctx2d = new Proxy({}, { get: (t, k) => k in t ? t[k] : k === 'createRadialGradient' ? () => ({ addColorStop: noop }) : noop, set: (t, k, v) => (t[k] = v, true) });
  const el = () => ({ classList: { add: noop, remove: noop, toggle: noop, contains: () => false }, style: {}, getContext: () => ctx2d, addEventListener: noop, click: noop, set onclick(f) { }, textContent: '', innerHTML: '', clientWidth: w, clientHeight: 46, width: 0, height: 0 });
  const els = new Map();
  const doc = { getElementById: id => els.get(id) || (els.set(id, el()), els.get(id)), body: el(), set title(t) { } };
  const sb = { document: doc, window: null, innerWidth: w, innerHeight: h, devicePixelRatio: 1, location: { search: '' }, URLSearchParams, requestAnimationFrame: noop, addEventListener: noop, Math, Date, Float32Array, Map, Set, console };
  sb.window = sb; sb.window.addEventListener = noop;
  const c = vm.createContext(sb);
  vm.runInContext(code, c);
  return { reset: s => vm.runInContext(`sun = { x: 0.5, y: 0.5, r: 0.28 }; reset(${s >>> 0})`, c), steps: n => vm.runInContext(`for (let i = 0; i < ${n | 0}; i++) step()`, c), get: e => vm.runInContext(e, c) };
}

// ---------- test ----------
async function test(a) {
  let bad = 0, n = 0;
  const T = (name, ok) => { n++; if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + name) };
  const { temp } = await import('./browser.mjs');
  const dir = temp();
  const quiet = f => { const l = console.log; console.log = () => { }; try { return f() } finally { console.log = l } };
  try {
    const f = quiet(() => make({ _: [], out: path.join(dir, 'a'), seconds: '3', size: '640x360', seed: '7', inspect: 'yes' }));
    const h = fs.readFileSync(f, 'utf8');
    T('the film page has the contract (seconds, ready, draw, params, set)', /window\.film = film/.test(h) && /film\.ready = /.test(h) && /params: PARAMS, set, draw: drawAt/.test(h) && /seconds: W0\.seconds/.test(h));
    const p = JSON.parse(h.match(/window\.__tpOpt = (\{.*?\});/)[1]).params;
    T('params: seed, speed, inspect, valid and live', p.map(x => x.name + ':' + x.type).join() === 'seed:number,speed:number,inspect:bool' && p.every(x => x.label && x.live === true) && p[0].value === 7 && p[2].value === true);
    T('the clock goes in before the page, the driver after it, the buttons are hidden', h.indexOf('__scene') < h.indexOf("'use strict'") && h.lastIndexOf('drawAt') > h.indexOf('function step()') && /#controls,#hint\{display:none!important\}/.test(h));
    // determinism, in Node with the page's own script
    const count = (seed, ticks) => { const W = world(); W.reset(seed); W.steps(ticks); return W.get('JSON.stringify([tick, creatures.length, new Set(creatures.map(c => c.lineage)).size, born, died])') };
    const a1 = count(1, 1500), a2 = count(1, 1500), b1 = count(2, 1500);
    T(`the same seed gives the same lineage count at tick 1,500 (${a1})`, a1 === a2);
    T(`another seed gives another history (${b1})`, a1 !== b1);
    const W = world(); W.reset(1); W.steps(700); W.reset(1); W.steps(1500);
    T('a replay from tick 0 gives the same world (seek back)', W.get('JSON.stringify([tick, creatures.length, new Set(creatures.map(c => c.lineage)).size, born, died])') === a1);
    const { spawnSync } = await import('node:child_process');
    const me = fileURLToPath(import.meta.url);
    const refused = (args, want) => { const q = spawnSync(process.execPath, [me, ...args], { encoding: 'utf8' }); const t = (q.stdout + q.stderr).trim(); return q.status !== 0 && !t.includes('\n') && want.test(t) };
    T('a bad --seed is refused in one line', refused(['make', '--out', dir, '--seed', '-3'], /^tidepool: --seed must be a whole number/));
    T('a bad --inspect is refused in one line', refused(['make', '--out', dir, '--inspect', 'maybe'], /^tidepool: --inspect must be yes or no, not "maybe"$/));
    T('an unknown flag is refused in one line', refused(['make', '--out', dir, '--trails', 'yes'], /^tidepool: unknown flag --trails/));
    if (a['no-browser']) { console.log('skip  browser part (--no-browser)'); return }
    const { open } = await import('./browser.mjs');
    let b;
    try { b = await open(pathToFileURL(f).href, 640, 360) } catch (e) { console.log('skip  browser part: ' + e.message.split('\n')[0]); return }
    try {
      const shot = async t => { await b.run(`Promise.resolve(film.draw(${t})).then(paint)`); return (await b.shot()).toString('base64') };
      const s3 = await shot(3), w3 = await b.run('JSON.stringify(film.world)'), s1 = await shot(1), again = await shot(3);
      T('browser: t = 3 drawn twice with a jump back between gives the same frame', s3 === again && w3 === await b.run('JSON.stringify(film.world)'));
      T('browser: the pool moves (t = 1 and t = 3 differ)', s1 !== s3);
      T('browser: the inspector is open on a creature', await b.run('document.getElementById("inspect").classList.contains("show")'));
      T('browser: the page threw no errors', b.errors.length === 0);
      await b.run('film.set({ seed: 8 })');
      T('browser: set({ seed: 8 }) gives another pool', (await shot(3)) !== s3);
    } finally { await b.close() }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    console.log(bad ? `${bad} of ${n} failed` : `all ${n} passed`); process.exitCode = bad ? 1 : 0;
  }
}

// ---------- the command line ----------
const FLAGS = { make: ['out', 'seconds', 'years-per-second', 'size', 'seed', 'inspect', 'interactive'], test: ['no-browser'] };
function parse(cmd, list) {
  const a = { _: [] };
  for (let i = 0; i < list.length; i++) {
    const x = list[i];
    if (!x.startsWith('--')) { a._.push(x); continue }
    const k = x.slice(2);
    if (!FLAGS[cmd].includes(k)) fail(`unknown flag ${x} for ${cmd} (it takes ${FLAGS[cmd].map(f => '--' + f).join(' ')})`);
    if (k === 'no-browser') { a[k] = true; continue }
    if (i + 1 >= list.length || (list[i + 1].startsWith('--'))) fail(`${x} needs a value`);
    a[k] = list[++i];
  }
  return a;
}
async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  if (!cmd || !FLAGS[cmd]) fail(`${cmd ? 'unknown command ' + cmd : 'no command'}: use make --out <folder> or test`);
  const a = parse(cmd, rest);
  if (cmd === 'make') return void make(a);
  if (a._.length) fail('test takes no names');
  return test(a);
}
if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url)))
  main().catch(e => { console.error('tidepool: ' + (e instanceof Refuse ? e.message : e.message || String(e))); process.exit(1) });
