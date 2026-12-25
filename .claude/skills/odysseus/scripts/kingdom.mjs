#!/usr/bin/env node
import './oops.js'; // plain-English errors
// The Annals: a living medieval kingdom in one page (three.js). Terrain, rivers, towns planned street by street, roads,
// heraldry; then a history that writes itself: harvests and plagues, dynasties, civil wars, bandits, omens, a dragon,
// all inked into a chronicle. make writes <folder>/film.html, a film page (window.film = { seconds, ready, draw(t),
// params, set }) that render.mjs records.
// Deterministic: the page forges its world and runs its history from seeded streams (one each for the world, detail,
// ambience and history), and its own README says the same seed gives the same history at any speed. The film runs it
// in an iframe on scene.mjs's virtual clock (performance.now, Date, rAF and timers follow draw(t); Math.random, which
// the page uses for small ambient things, is seeded from the seed too), so the camera's director, the weather and the
// fires are the same every time as well. The page is patched in six places when the film is made: the seed and the
// speed come from the film instead of the address, the director takes the camera after 4 s instead of 22 s, the page's
// "slow machine" step-downs are off (on a virtual clock they would switch the shadows off mid-film), the camera is
// readable, and the web font is dropped (offline); the forge does not wait for real frames. The film starts once the
// opening camera flight has come to rest, so the edge of the world never shows. Seeking forward steps on;
// seeking back throws the iframe away and forges the world again from the seed, then replays the history to t.
// The history is exact; the picture can differ by a level in a few pixels between two runs (the GPU's own rounding).
// Commands:
//   node scripts/kingdom.mjs make --out <folder> [--seed 1] [--seconds 20] [--years-per-second 1] [--size 1920x1080]
//        [--view map|chronicle|both] [--interactive yes]
//        --view map: the realm full frame in the page's Watch mode (date and story cards, the director's camera);
//        chronicle: the chronicle large over the darkened realm; both (default): the realm with the court's banner and
//        the chronicle at the side. A year is 360 days; the page's own speeds are 0.1 to 120 days a second.
//        --interactive yes keeps the page's own panels, keys and real clock, and adds the contract.
//   node scripts/kingdom.mjs test [--no-browser]
// Built from: emollick/annals-kingdom (MIT), bundled at vendor/annals-kingdom
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildPage } from './scene.mjs';

class Refuse extends Error { }
const fail = m => { throw new Refuse(m) };
const here = path.dirname(fileURLToPath(import.meta.url));
const FILE = path.join(here, '..', 'vendor', 'annals-kingdom', 'index.html');
const FPS = 24;
// [what, find (string or regex), replace]; each must be found exactly once
export const PATCHES = [
  ['the seed', /(\(function boot\(\)\{\s*)const m = location\.hash\.match\(\/s=\(\[\^&\]\+\)\/\);/, "$1const m = [0, encodeURIComponent(String(window.parent.__kgOpt.set.seed))];"],
  ['the speed', 'const SPEEDS = [0, 0.1, 1, 5, 30, 120];', 'const SPEEDS = [0, 0.1, window.parent.__kgOpt.set.speed * 360, 5, 30, 120];'],
  ['the director', '(directorOn && idleFor > 22000)', '(directorOn && idleFor > (window.parent.__kgOpt.live ? 22000 : 4000))'],
  ['the step-downs', 'degradeTimer += dt;', 'if (window.parent.__kgOpt.live) degradeTimer += dt;'],
  ['the camera', 'const CAM = {', 'const CAM = window.__CAM = {'],
  ['the web font',/<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">\s*<link href="https:\/\/fonts\.googleapis\.com[^>]*>/, ''],
];
// CSS transitions and animations run on the real clock, not the virtual one: off in a film, so a frame is exact
const FILM_CSS = '*,*::before,*::after{transition:none!important;animation:none!important}#loading,#quickIcons,#drawerHandle,#drawer,#stats,#ovMenu,#errbox{display:none!important}'
  + 'body.kg-chron #app,body.kg-chron #labels{filter:brightness(.42) saturate(.8)}'
  + 'body.kg-chron #chron{left:50%!important;right:auto!important;transform:translateX(-50%);top:8vh!important;bottom:8vh!important;width:min(720px,70vw)!important;font-size:1.35em}'
  + 'body.kg-chron #hud{opacity:.9}';

// the rules for the settings, shared by make and by film.set() in the page (sent as text: no outside names)
export function check(o) {
  const no = m => { throw Error(m) };
  const seed = o.seed === undefined ? '1' : String(o.seed);
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(seed)) no(`--seed must be 1 to 40 letters, digits, - or _, not "${o.seed}"`);
  const speed = o.speed === undefined ? 1 : +o.speed;
  if (!Number.isFinite(speed) || speed < 0.01 || speed > 20) no(`--years-per-second must be a number from 0.01 to 20, not "${o.speed}"`);
  const view = o.view === undefined ? 'both' : o.view;
  if (['map', 'chronicle', 'both'].indexOf(view) < 0) no(`--view must be map, chronicle or both, not "${o.view}"`);
  return { seed, speed, view };
}
// the seed for Math.random (the page's ambient things), from the seed text
export const seedNum = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 };

// the director: runs in the page before its own scripts (sent as text: no outside names)
export function director(W, cfg) {
  const D = W.__film = { started: false, startFrame: 0, error: null };
  if (!cfg.live) W.__fastForge = true; // the forge runs at once instead of waiting on real frames
  const frame = () => (W.__scene ? W.__scene.frame : 0);
  let viewed = false, calm = 0, readyAt = 0;
  const tick = () => {
    W.requestAnimationFrame(tick);
    if (D.started) return;
    const A = W.ANNALS;
    if (cfg.live) { D.started = true; return }
    if (frame() > cfg.fps * 120) { D.error = 'the kingdom did not finish forging in 120 s of page time'; D.started = true; return }
    if (!A || !A.ready || !A.world || !A.world.sceneReady) return;
    if (!viewed) { if (cfg.set.view === 'map') A.watch(true); W.document.body.classList.toggle('kg-chron', cfg.set.view === 'chronicle'); A.speed(0); viewed = true }
    // the opening flight: history waits (speed 0) and the film starts once the camera has come to rest (its height and
    // focus at their goals for half a second; it always turns slowly, so the turn is not waited for), so the edge of
    // the world never shows and the film still starts in the realm's first days; at most 20 s after the forge
    A.hold(4000); // the page's director waits too (else it would cut through the held beats at the film's start)
    const C = W.__CAM, still =C && !C.intro && Math.abs(C.t - C.tT) < 0.002 && C.focus.distanceTo(C.focusT) < 2;
    calm = still ? calm + 1 : 0;
    if (!readyAt) readyAt = frame();
    if (calm < cfg.fps / 2 && frame() - readyAt < cfg.fps * 20) return;
    A.speed(2); A.hold(4000); // the film's speed (the speed slot the film patched); the director takes over 4 s in
    D.started = true; D.startFrame = frame();
  };
  W.requestAnimationFrame(tick);
  return D;
}

export function params(r) {
  return [
    { name: 'seed', label: 'Seed (the same seed forges the same realm and history)', type: 'text', value: r.seed, live: true },
    { name: 'speed', label: 'Years of history per second of film', type: 'number', min: 0.01, max: 20, step: 0.01, value: r.speed, live: true },
    { name: 'view', label: 'View: the realm, the chronicle, or both', type: 'choice', options: ['map', 'chronicle', 'both'], value: r.view, live: true },
  ];
}
const esc = s => s.replace(/<\//g, '<\\/').replace(/<!--/g, '<\\!--');
export function filmPage(srcdoc, { w, h, seconds, live, r }) {
  const size = live ? 'width:100vw;height:100vh' : `width:${w}px;height:${h}px`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>The Annals film</title>
<style>html,body{margin:0;background:#000;overflow:hidden}iframe{position:fixed;left:0;top:0;${size};border:0;display:block}</style></head><body>
<script>
// made by kingdom.mjs: the kingdom runs in the iframe on a virtual clock; it is forged from the seed, then draw(t) steps
// its history to the frame after the forge + t. A jump back forges it again and replays (exact).
const SRC = ${esc(JSON.stringify(srcdoc))};
const FPS = ${FPS}, LIVE = ${live}, SECONDS = ${seconds};
const check = ${check.toString()};
const seedNum = ${seedNum.toString()};
const PARAMS = ${JSON.stringify(params(r))};
window.__kgOpt = { fps: FPS, live: LIVE, set: ${JSON.stringify(r)} };
window.__sceneOpt = { seed: seedNum(window.__kgOpt.set.seed) };
let fr = null, chain = Promise.resolve(), lastT = 0, START = 0;
const scene = () => fr.contentWindow.__scene;
const boot = () => new Promise((res, rej) => {
  if (fr) fr.remove();
  fr = document.createElement('iframe'); fr.setAttribute('scrolling', 'no');
  fr.onload = async () => {
    try {
      const W = fr.contentWindow; if (!W.__scene || !W.__film) throw Error('the kingdom page did not run the clock and the director');
      await W.__scene.settle();
      while (!W.__film.started) await W.__scene.goto(W.__scene.frame + 1);
      if (W.__film.error) throw Error(W.__film.error);
      START = W.__film.startFrame; res();
    } catch (e) { rej(e) }
  };
  fr.srcdoc = SRC; document.body.appendChild(fr);
});
const draw = t => (chain = chain.then(async () => {
  lastT = t; const k = START + Math.round(t * FPS);
  if (k < scene().frame && !LIVE) await boot();
  await scene().goto(k);
}));
// set({ seed, speed, view }): all live; the realm is forged again with them and the current t is drawn again
const set = (p = {}) => {
  const o = Object.assign({}, window.__kgOpt.set);
  for (const [k, v] of Object.entries(p)) { if (!(k in o)) throw Error('unknown setting ' + k + ' (it takes seed, speed, view)'); o[k] = v }
  const r = check(o);
  window.__kgOpt = Object.assign({}, window.__kgOpt, { set: r }); window.__sceneOpt = { seed: seedNum(r.seed) };
  for (const q of PARAMS) q.value = r[q.name];
  return (chain = chain.then(boot)).then(() => draw(lastT));
};
window.film = { seconds: SECONDS, fps: FPS, live: LIVE, params: PARAMS, set, draw, get page() { return fr && fr.contentWindow } };
window.film.ready = boot().then(() => draw(0));
</script></body></html>`;
}

export function page() {
  if (!fs.existsSync(FILE)) fail(`the kingdom page is not in this copy of Odysseus (vendor/annals-kingdom/index.html; installed plugins leave it out): get the full repo: git clone https://github.com/shihaanhussain/odysseus`);
  let src = fs.readFileSync(FILE, 'utf8');
  for (const [what, a, b] of PATCHES) {
    const n = typeof a === 'string' ? src.split(a).length - 1 : (src.match(new RegExp(a.source, 'g')) || []).length;
    if (n !== 1) fail(`the bundled kingdom page has changed: ${what} is found ${n} times, not once (kingdom.mjs knows emollick/annals-kingdom a9abde2)`);
    src = typeof a === 'string' ? src.replace(a, () => b) : src.replace(a, b);
  }
  return src;
}

export function make(a) {
  if (!a.out) fail('make needs --out <folder>');
  if (a._.length) fail(`make takes no names, not "${a._.join(' ')}"`);
  const live = a.interactive === undefined ? false : a.interactive === 'yes' ? true : a.interactive === 'no' ? false : fail(`--interactive must be yes or no, not "${a.interactive}"`);
  let r; try { r = check({ seed: a.seed, speed: a['years-per-second'], view: a.view }) } catch (e) { fail(e.message) }
  const seconds = a.seconds === undefined ? 20 : +a.seconds;
  if (!Number.isFinite(seconds) || seconds < 0.5 || seconds > 3600) fail(`--seconds must be a number from 0.5 to 3600, not "${a.seconds}"`);
  const size = a.size || '1920x1080', sm = size.match(/^(\d{2,5})x(\d{2,5})$/);
  if (!sm) fail(`--size must look like 1920x1080, not "${size}"`);
  const [w, h] = [+sm[1], +sm[2]];
  let src = page();
  const dir = (live ? '' : `<style>${FILM_CSS}</style>`) + `<script>(${director.toString()})(window, Object.assign({ fps: ${FPS} }, window.parent.__kgOpt));</script>`;
  src = src.replace(/<\/head>/i, () => dir + '</head>');
  const { html, warn } = buildPage(src, { seed: seedNum(r.seed), fps: FPS, hide: '', camera: null, live });
  fs.mkdirSync(a.out, { recursive: true });
  const out = path.join(a.out, 'film.html');
  fs.writeFileSync(out, filmPage(html, { w, h, seconds, live, r }));
  for (const x of warn) console.log('note: ' + x);
  console.log(`wrote ${out} (${w}x${h}, ${seconds} s at ${FPS} fps, seed ${r.seed}, ${r.speed} years a second, view ${r.view}${live ? ', interactive: real clock, own panels' : ''})`);
  console.log(`render: node scripts/render.mjs "${out}" "${path.join(a.out, 'kingdom.mp4')}" --fps ${FPS} --shape ${w}x${h}`);
  return out;
}

// ---------- test ----------
async function test(a) {
  let bad = 0, n = 0;
  const T = (name, ok) => { n++; if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + name) };
  const { temp } = await import('./browser.mjs');
  const dir = temp();
  const quiet = f => { const l = console.log; console.log = () => { }; try { return f() } finally { console.log = l } };
  try {
    let ok = true; try { page() } catch { ok = false }
    T('the bundled page has every patch point exactly once', ok);
    const f = quiet(() => make({ _: [], out: path.join(dir, 'a'), seconds: '3', size: '640x360', seed: 'oak', view: 'map' }));
    const h = fs.readFileSync(f, 'utf8');
    T('the film page has the contract (seconds, ready, draw, params, set)', /window\.film = \{ seconds: SECONDS/.test(h) && /window\.film\.ready = boot\(\)/.test(h) && /params: PARAMS, set, draw/.test(h));
    const p = JSON.parse(h.match(/const PARAMS = (\[.*\]);/)[1]);
    T('params: seed, speed, view, valid and live', p.map(x => x.name + ':' + x.type).join() === 'seed:text,speed:number,view:choice' && p.every(x => x.label && x.live === true) && p[0].value === 'oak' && p[2].options.includes(p[2].value));
    T('the page is offline: three.js is the bundled copy, the web font is gone', /self\.THREE = \{/.test(h) && !/cdnjs\.cloudflare\.com\/ajax\/libs\/three/.test(h) && !/fonts\.googleapis/.test(h));
    T('the seed and the speed come from the film, the director and clock are in', /__kgOpt\.set\.seed/.test(h) && /__kgOpt\.set\.speed \* 360/.test(h) && /__scene/.test(h) && /__fastForge = true/.test(h));
    T('the same seed text gives the same Math.random seed, another text another', seedNum('oak') === seedNum('oak') && seedNum('oak') !== seedNum('elm'));
    const { spawnSync } = await import('node:child_process');
    const me = fileURLToPath(import.meta.url);
    const refused = (args, want) => { const q = spawnSync(process.execPath, [me, ...args], { encoding: 'utf8' }); const t = (q.stdout + q.stderr).trim(); return q.status !== 0 && !t.includes('\n') && want.test(t) };
    T('a bad --view is refused in one line', refused(['make', '--out', dir, '--view', 'globe'], /^kingdom: --view must be map, chronicle or both, not "globe"$/));
    T('a bad --seed is refused in one line', refused(['make', '--out', dir, '--seed', 'a b'], /^kingdom: --seed must be 1 to 40 letters/));
    T('a bad --years-per-second is refused in one line', refused(['make', '--out', dir, '--years-per-second', '0'], /^kingdom: --years-per-second must be a number/));
    T('an unknown flag is refused in one line', refused(['make', '--out', dir, '--dragon', 'yes'], /^kingdom: unknown flag --dragon/));
    if (a['no-browser']) { console.log('skip  browser part (--no-browser)'); return }
    const { open } = await import('./browser.mjs');
    let b;
    try { b = await open(pathToFileURL(f).href, 640, 360) } catch (e) { console.log('skip  browser part: ' + e.message.split('\n')[0]); return }
    try {
      const shot = async t => { await b.run(`Promise.resolve(film.draw(${t})).then(paint)`); return (await b.shot()).toString('base64') };
      const story = () => b.run('JSON.stringify((w => [w.realmName, w.settlements.length, Math.floor(w.clock.day), w.chron.length, Math.round(w.treasury || 0)])(film.page.ANNALS.world))');
      // the GPU's own rounding can move a few pixels by one level between two runs (PSNR ~74 dB): the history must
      // match exactly, the frame to within 1% of pixels changing by more than 8 levels
      const differ = (x, y) => b.run(`(async () => { const L = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + s });
        const [p, q] = await Promise.all([L(${JSON.stringify(x)}), L(${JSON.stringify(y)})]); const c = document.createElement('canvas'); c.width = p.width; c.height = p.height;
        const g = c.getContext('2d'); g.drawImage(p, 0, 0); const A = g.getImageData(0, 0, c.width, c.height).data; g.drawImage(q, 0, 0); const B = g.getImageData(0, 0, c.width, c.height).data;
        let n = 0; for (let k = 0; k < A.length; k += 4) if (Math.max(Math.abs(A[k] - B[k]), Math.abs(A[k + 1] - B[k + 1]), Math.abs(A[k + 2] - B[k + 2])) > 8) n++; return n / (A.length / 4) })()`);
      // the opening: no near-black region (the edge of the world) above 2% of the map's area on the first frame
      const dark = x => b.run(`(async () => { const i = new Image(); await new Promise(r => { i.onload = r; i.src = 'data:image/png;base64,' + ${JSON.stringify(x)} });
        const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] + d[k + 1] + d[k + 2] < 45) n++; return n / (d.length / 4) })()`);
      const s0 = await shot(0), d0 = await dark(s0);
      T(`browser: the first frame shows no edge of the world (${(d0 * 100).toFixed(2)}% near-black, at most 2%)`, d0 <= 0.02);
      const s3 = await shot(3), w3 = await story(), s1 = await shot(1), again = await shot(3), w3b = await story();
      T(`browser: t = 3 drawn twice with a jump back between gives the same history (${w3}) and frame`, w3 === w3b && (await differ(s3, again)) < 0.01);
      T('browser: the realm moves (t = 1 and t = 3 differ)', (await differ(s1, s3)) > 0.001);
      T('browser: the page threw no errors', b.errors.length === 0);
      await b.run('film.set({ seed: "elm" })'); await shot(3);
      T(`browser: another seed forges another realm (${await story()})`, (await story()) !== w3);
    } finally { await b.close() }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    console.log(bad ? `${bad} of ${n} failed` : `all ${n} passed`); process.exitCode = bad ? 1 : 0;
  }
}

// ---------- the command line ----------
const FLAGS = { make: ['out', 'seed', 'seconds', 'years-per-second', 'size', 'view', 'interactive'], test: ['no-browser'] };
function parse(cmd, list) {
  const a = { _: [] };
  for (let i = 0; i < list.length; i++) {
    const x = list[i];
    if (!x.startsWith('--')) { a._.push(x); continue }
    const k = x.slice(2);
    if (!FLAGS[cmd].includes(k)) fail(`unknown flag ${x} for ${cmd} (it takes ${FLAGS[cmd].map(f => '--' + f).join(' ')})`);
    if (k === 'no-browser') { a[k] = true; continue }
    if (i + 1 >= list.length || list[i + 1].startsWith('--')) fail(`${x} needs a value`);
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
  main().catch(e => { console.error('kingdom: ' + (e instanceof Refuse ? e.message : e.message || String(e))); process.exit(1) });
