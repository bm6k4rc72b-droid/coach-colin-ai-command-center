import './oops.js'; // plain-English errors
// Cutaway films: detailed isometric technical illustrations of real machines and systems that come together, open
// their casing and show every part, with labels on leader lines timed to cues and flow arrows for air, fuel, current
// or blood. Drawn in code (no AI, no credits, no network): every part is a solid mesh built from a JSON spec, shaded
// by facing, painted far to near with ink outlines where the surface turns and hatching on cut faces.
//   node scripts/cutaway.mjs make <spec.json> --out <folder> [--size 1920x1080] [--fps 24] [--seconds N] [--seed 1]
//        [--theme manual|slate|mono]
//        writes <folder>/film.html (window.film = { seconds, ready, draw(t), params, set }), <folder>/spec.json and
//        <folder>/poster.svg (the frame with the most labels showing), runs the check and prints the render command.
//   node scripts/cutaway.mjs check <spec.json | folder> [--size 1920x1080] [--seconds N] [--step 0.25]
//        walks the film in steps and lists what is wrong: parts off the frame, labels overlapping each other or the
//        drawing or leaving the frame, leader lines crossing, a label pointing at a spot something else hides.
//        Exit 1 when anything is wrong.
//   node scripts/cutaway.mjs example <jet-engine|phone|heart-pump|all|list> [--out <folder>]
//        writes a ready spec (real sizes and part counts) to <folder>/<name>.json.
//   node scripts/cutaway.mjs test      self-test (the browser part runs if a browser starts)
// The spec: guides/cutaway.md. Built with ideas from wheresryan22/anatomy (MIT; see the engine's header).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Refuse, fail, parseFlags, num, oneOf, sizeOf, validParams } from './livefilm.js';
import { cutawayEngine, specProblems, THEMES } from './cutaway-engine.js';
import { EXAMPLES } from './cutaway-examples.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_FILE = path.join(here, 'cutaway-engine.js');
const posix = p => p.replace(/\\/g, '/');
// --size as livefilm reads it, and no wider or taller than 8K (7680): a bigger canvas only runs the browser out of memory
const sizeCap = s => { const m = /^(\d+)x(\d+)$/.exec(String(s)); if (m && (+m[1] > 7680 || +m[2] > 7680)) fail(`--size must be from 16x16 to 7680x7680, not "${s}"`); const [w, h] = sizeOf(s); if (w > 7680 || h > 7680) fail(`--size must be from 16x16 to 7680x7680, not "${s}"`); return [w, h] };

function readSpec(file) {
  let f = path.resolve(file);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'spec.json');
  if (!fs.existsSync(f)) fail(`no spec at ${f}`);
  let spec; try { spec = JSON.parse(fs.readFileSync(f, 'utf8')) } catch (e) { fail(`${path.basename(f)} is not valid JSON (${e.message.split('\n')[0]})`) }
  const bad = specProblems(spec); if (bad.length) fail(`${path.basename(f)}: ${bad[0]}${bad.length > 1 ? ` (and ${bad.length - 1} more)` : ''}`);
  return { spec, file: f };
}

// ---------- check: walk the film and list what a viewer would see wrong ----------
export function checkSpec(spec, { width = 1920, height = 1080, seconds, step = 0.25, theme } = {}) {
  const E = cutawayEngine(spec, { width, height, seconds, theme }), found = new Map(), m = 2;
  const note = (key, text, t) => { const x = found.get(key); if (x) x.n++; else found.set(key, { text, t, n: 1 }) };
  const times = new Set(); for (let t = 0; t <= E.seconds + 1e-9; t += step) times.add(+t.toFixed(3));
  for (const L of E.labels) times.add(+(L.at + 0.8).toFixed(3));
  let best = { t: 0, n: -1 }, low = null;
  // the machine too small: a stretch of 1.5 s or more, outside assembly and fades, where it fills under 60% of the
  // drawing area's tighter side
  const lowEnd = t => { if (low && t - low.t0 >= 1.5) note('small:' + low.t0, `the machine fills only ${Math.round(low.min * 100)}% of the drawing area until ${t.toFixed(2)} s (aim for 60% or more: tighter explode distances, or hide what is not on show)`, low.t0); low = null };
  for (const t of [...times].sort((a, b) => a - b)) {
    if (t > E.seconds) continue;
    const fr = E.inspect(t), off = new Set();
    if (!fr.settling && fr.fill > 0 && fr.fill < 0.6) { if (!low) low = { t0: t, min: fr.fill }; else low.min = Math.min(low.min, fr.fill) } else if (!fr.settling) lowEnd(t);
    for (const b of fr.boxes) if (b.b[0] < -m || b.b[1] < -m || b.b[2] > width + m || b.b[3] > height + m) off.add(b.id);
    for (const id of off) note('off:' + id, `part "${id}" goes off the frame`, t);
    // a coarse map of where the drawing is, to find labels written over it
    const cell = 8, cw = Math.ceil(width / cell), ch = Math.ceil(height / cell), grid = new Uint8Array(cw * ch);
    for (const b of fr.boxes) for (let y = Math.max(0, Math.floor(b.b[1] / cell)); y <= Math.min(ch - 1, Math.floor(b.b[3] / cell)); y++) for (let x = Math.max(0, Math.floor(b.b[0] / cell)); x <= Math.min(cw - 1, Math.floor(b.b[2] / cell)); x++) grid[y * cw + x] = 1;
    const L = fr.labels; if (L.length > best.n) best = { t, n: L.length };
    for (const a of L) {
      const [x0, y0, x1, y1] = a.box;
      if (x0 < 0 || y0 < 0 || x1 > width || y1 > height) note('lab-off:' + a.id, `label "${a.text}" leaves the frame`, t);
      let hit = 0, all = 0; for (let y = Math.floor(y0 / cell); y <= Math.floor(y1 / cell); y++) for (let x = Math.floor(x0 / cell); x <= Math.floor(x1 / cell); x++) { all++; if (x >= 0 && y >= 0 && x < cw && y < ch && grid[y * cw + x]) hit++ }
      if (hit / all > 0.12) note('lab-over:' + a.id, `label "${a.text}" is written over the drawing`, t);
      if (a.hiddenBy) note('hid:' + a.id, a.hiddenBy === 'paper' ? `label "${a.text}" points at empty paper, not at its part (give the part an "anchor")` : `label "${a.text}" points at "${a.hiddenBy}", not at its own part (give the part an "anchor")`, t);
      const ax = a.leader[0][0]; if (!fr.portrait && (a.side === 'left' && ax < a.leader[1][0]) || (a.side === 'right' && ax > a.leader[1][0])) note('back:' + a.id, `label "${a.text}": its part sits inside the label column, so the leader runs backwards`, t);
    }
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const A = L[i].box, B = L[j].box; if (A[0] < B[2] && B[0] < A[2] && A[1] < B[3] && B[1] < A[3]) note('ovl:' + L[i].id + ':' + L[j].id, `labels "${L[i].text}" and "${L[j].text}" overlap`, t);
      if (crosses(L[i].leader, L[j].leader)) note('x:' + L[i].id + ':' + L[j].id, `the leaders of "${L[i].text}" and "${L[j].text}" cross`, t);
    }
  }
  lowEnd(E.seconds + 1e-9);
  return { problems: [...found.values()].sort((a, b) => a.t - b.t), seconds: E.seconds, parts: E.parts.length, labels: E.labels.length, flows: E.flows.length, facets: E.facets(), busiest: best.t, engine: E };
}
function crosses(P, Q) {
  const seg = (a, b, c, d) => { const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0 };
  for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j + 1 < Q.length; j++) if (seg(P[i], P[i + 1], Q[j], Q[j + 1])) return true;
  return false;
}
const report = r => r.problems.length
  ? `check: ${r.problems.length} problem${r.problems.length === 1 ? '' : 's'}\n` + r.problems.map(p => `  at ${p.t.toFixed(2)} s: ${p.text}${p.n > 1 ? ` (${p.n} times)` : ''}`).join('\n')
  : `check: clean (${r.seconds} s, ${r.parts} parts, ${r.facets} facets, ${r.labels} labels, ${r.flows} flows)`;

// ---------- the film page ----------
export function pageHtml(spec, { width, height, fps, seconds, seed, theme }) {
  const src = fs.readFileSync(ENGINE_FILE, 'utf8').replace(/^export /gm, '');
  const TH = THEMES[theme] || THEMES.manual, json = s => JSON.stringify(s).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${(spec.title || 'Cutaway').replace(/[<&]/g, '')}</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:${TH.paper}}#stage{position:relative;width:100vw;height:100vh}#stage svg,#stage canvas{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:contain}#grain{pointer-events:none}</style>
</head><body><div id="stage"><canvas id="art" width="${width}" height="${height}"></canvas><svg id="grain" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet"></svg></div>
<script>
${src}
const SPEC = ${json(spec)};
const OPT = ${json({ width, height, seconds, seed, theme, labels: true, flows: true, explode: 1 })};
const FPS = ${fps};
let E = null, lastT = 0;
function boot() {
  E = cutawayEngine(SPEC, OPT);
  document.getElementById('grain').innerHTML = E.grainSvg();
  document.body.style.background = (THEMES[OPT.theme] || THEMES.manual).paper;
}
// the film paints on a canvas (an SVG of 20 000 paths renders 40 times slower); poster.svg keeps the vector copy
function draw(t) { lastT = +t || 0; const cv = document.getElementById('art'), ctx = cv.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); E.paint(ctx, Math.max(0, Math.min(lastT, E.seconds))); }
function paramsOf(o) { return [
  { name: 'theme', label: 'Paper', type: 'choice', options: ['manual', 'slate', 'mono'], value: o.theme, live: true },
  { name: 'labels', label: 'Labels', type: 'bool', value: o.labels, live: true },
  { name: 'flows', label: 'Flow arrows', type: 'bool', value: o.flows, live: true },
  { name: 'explode', label: 'Explode distance', type: 'number', min: 0.5, max: 2, step: 0.1, value: o.explode, live: true },
  { name: 'seed', label: 'Seed', type: 'number', min: 1, max: 99999, step: 1, value: o.seed, live: true },
] }
function set(o) {
  for (const [k, v] of Object.entries(o || {})) {
    const p = paramsOf(OPT).find(x => x.name === k); if (!p) throw Error('film.set: no setting "' + k + '"');
    if (p.type === 'choice' && !p.options.includes(v)) throw Error('film.set: ' + k + ' must be ' + p.options.join(', '));
    if (p.type === 'bool' && typeof v !== 'boolean') throw Error('film.set: ' + k + ' must be true or false');
    if (p.type === 'number' && !(typeof v === 'number' && v >= p.min && v <= p.max)) throw Error('film.set: ' + k + ' must be a number from ' + p.min + ' to ' + p.max);
    OPT[k] = v;
  }
  boot(); window.film.params = paramsOf(OPT); window.film.seconds = E.seconds; draw(lastT); return Promise.resolve();
}
boot();
window.film = { seconds: E.seconds, fps: FPS, ready: Promise.resolve(), draw, params: paramsOf(OPT), set };
draw(0);
</script></body></html>
`;
}

function make(rest) {
  const a = parseFlags(rest, ['out', 'size', 'fps', 'seconds', 'seed', 'theme']);
  if (a._.length !== 1) fail('make takes one spec: make <spec.json> --out <folder>');
  if (!a.out) fail('make needs --out <folder>');
  const { spec } = readSpec(a._[0]);
  const [width, height] = sizeCap(a.size), fps = num(a.fps, '--fps', 1, 120, 24, true), seed = num(a.seed, '--seed', 1, 99999, 1, true);
  const seconds = num(a.seconds, '--seconds', 1, 600, undefined), theme = oneOf(a.theme, '--theme', Object.keys(THEMES), spec.theme || 'manual');
  if (!THEMES[theme]) fail(`the spec's theme must be ${Object.keys(THEMES).join(', ')}`);
  const out = path.resolve(a.out); fs.mkdirSync(out, { recursive: true });
  const r = checkSpec(spec, { width, height, seconds, theme });
  const html = pageHtml(spec, { width, height, fps, seconds: r.seconds, seed, theme });
  fs.writeFileSync(path.join(out, 'film.html'), html);
  fs.writeFileSync(path.join(out, 'spec.json'), JSON.stringify(spec, null, 2) + '\n');
  const poster = cutawayEngine(spec, { width, height, seconds: r.seconds, seed, theme }).svg(r.busiest, { standalone: true });
  fs.writeFileSync(path.join(out, 'poster.svg'), poster);
  const film = path.join(out, 'film.html'), mp4 = path.join(out, 'cutaway.mp4');
  return [
    `wrote ${film} (${width}x${height}, ${r.seconds} s at ${fps} fps, ${r.parts} parts, ${r.labels} labels, ${r.flows} flows, theme ${theme}, seed ${seed})`,
    `wrote ${path.join(out, 'poster.svg')} (the frame at ${r.busiest.toFixed(2)} s)`,
    report(r),
    `render: node "${posix(path.join(here, 'render.mjs'))}" "${posix(film)}" "${posix(mp4)}" --fps ${fps} --shape ${width}x${height}`,
  ].join('\n');
}

function check(rest) {
  const a = parseFlags(rest, ['size', 'seconds', 'step', 'theme']);
  if (a._.length !== 1) fail('check takes one spec or folder: check <spec.json>');
  const { spec } = readSpec(a._[0]), [width, height] = sizeCap(a.size);
  const r = checkSpec(spec, { width, height, seconds: num(a.seconds, '--seconds', 1, 600, undefined), step: num(a.step, '--step', 0.05, 2, 0.25), theme: oneOf(a.theme, '--theme', Object.keys(THEMES), 'manual') });
  if (r.problems.length) throw new Refuse(report(r).replace(/^check: /, ''));
  return report(r);
}

function example(rest) {
  const a = parseFlags(rest, ['out']);
  if (a._.length !== 1) fail(`example takes one name: ${Object.keys(EXAMPLES).join(', ')}, all or list`);
  const name = a._[0];
  if (name === 'list') return Object.entries(EXAMPLES).map(([k, s]) => `${k.padEnd(11)} ${s.title}: ${s.parts.length} parts, ${(s.flows || []).length} flows, ${s.seconds} s`).join('\n');
  const names = name === 'all' ? Object.keys(EXAMPLES) : [name];
  for (const n of names) if (!EXAMPLES[n]) fail(`no example "${n}": use ${Object.keys(EXAMPLES).join(', ')}, all or list`);
  const out = path.resolve(a.out || '.'); fs.mkdirSync(out, { recursive: true });
  return names.map(n => { const f = path.join(out, n + '.json'); fs.writeFileSync(f, JSON.stringify(EXAMPLES[n], null, 2) + '\n'); return `wrote ${f}\nnext: node "${posix(path.join(here, 'cutaway.mjs'))}" make "${posix(f)}" --out "${posix(path.join(out, n))}"` }).join('\n');
}

// ---------- self-test ----------
async function selfTest() {
  let pass = 0, bad = 0, skipped = '';
  const ok = (name, cond) => { if (cond) pass++; else { bad++; console.log('FAIL ' + name) } };
  const tmp = fs.mkdtempSync(path.join(fs.existsSync(process.env.TEMP || '') ? process.env.TEMP : path.dirname(here), "cutaway test 'q' "));
  const cli = (...x) => { const q = spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...x], { encoding: 'utf8', timeout: 300000 }); return { code: q.status, out: (q.stdout + q.stderr).trim() } };
  try {
    for (const f of ['cutaway.mjs', 'cutaway-engine.js', 'cutaway-examples.js']) ok(f + ' is under 200 KB', fs.statSync(path.join(here, f)).size < 200 * 1024);
    for (const [n, s] of Object.entries(EXAMPLES)) {
      ok(`example ${n}: the spec reads clean`, specProblems(s).length === 0);
      const r = checkSpec(s, { width: 1280, height: 720, step: 0.5 });
      ok(`example ${n}: check is clean at 1280x720 (${r.problems.map(p => p.text).slice(0, 2).join('; ')})`, r.problems.length === 0);
      ok(`example ${n}: has parts, labels and flows`, r.parts >= 10 && r.labels >= 8 && r.flows >= 2);
      const v = checkSpec(s, { width: 720, height: 1280, step: 1 });
      ok(`example ${n}: check is clean at 9:16 (${v.problems.map(p => p.text).slice(0, 2).join('; ')})`, v.problems.length === 0);
    }
    { // framing and label dots
      const E = cutawayEngine(EXAMPLES['heart-pump'], { width: 1280, height: 720 }), r = E.inspect(14.5);
      ok('framing: the pump fills at least 80% of the drawing area', r.fill >= 0.8);
      ok('labels: every dot lands on its own part', r.labels.length >= 6 && r.labels.every(a => !a.hiddenBy));
      const P = cutawayEngine(EXAMPLES.phone, { width: 720, height: 1280 }).inspect(16);
      ok('9:16: the labels sit in a band under the drawing', P.portrait && P.labels.length >= 6 && P.labels.every(a => a.box[1] > P.area.y1));
      // the assembled phone: the cover glass is painted over everything inside it (the old order let the display's faces
      // poke through as stripes, 15% of the glass); only the frame's rim may lie over its edge
      const cg = t => cutawayEngine(EXAMPLES.phone, { width: 1920, height: 1080, stack: t }).covers(4, 'cover-glass'), now = cg(true), was = cg(false);
      const inner = r => Object.entries(r.over).filter(([k]) => k !== 'frame').reduce((s, [, n]) => s + n, 0) / Math.max(1, r.samples);
      ok(`paint order: nothing inside the assembled phone shows through its cover glass (${(inner(now) * 100).toFixed(2)} % of it, was ${(inner(was) * 100).toFixed(1)} %)`, now.samples > 5000 && inner(now) < 0.002 && inner(was) > 0.05);
      ok('spec: "seconds" must be a number from 1 to 600 (-5, 0, "ten" and 1e7 are refused)', [-5, 0, 'ten', 1e7].every(v => specProblems({ parts: [{ id: 'a', shape: 'box', size: [1, 1, 1] }], seconds: v }).some(x => /"seconds" must be a number from 1 to 600/.test(x))) && !specProblems({ parts: [{ id: 'a', shape: 'box', size: [1, 1, 1] }], seconds: 12 }).length);
      ok('spec: a step "at" or "dur" past 600 s is refused', specProblems({ parts: [{ id: 'a', shape: 'box', size: [1, 1, 1] }], sequence: [{ at: 1e7, do: 'explode' }, { at: 1, do: 'explode', dur: 1e9 }] }).length === 2);
      const tiny = checkSpec({ parts: [{ id: 'a', shape: 'box', size: [10, 10, 10] }], flows: [{ id: 'f', kind: 'air', points: [[0, 0, 0], [400, 0, 0]] }], sequence: [{ at: 0, do: 'flow', flow: 'f' }], seconds: 4 }, { width: 640, height: 360, step: 0.5 });
      ok('check: a machine too small for the frame is reported', tiny.problems.some(p => /fills only \d+% of the drawing area/.test(p.text)));
    }
    const s = EXAMPLES['heart-pump'], E = cutawayEngine(s, { width: 640, height: 360 }), E2 = cutawayEngine(s, { width: 640, height: 360 });
    ok('engine: the same t gives the same picture, after a jump too', E.svg(9.5) === E2.svg(9.5) && E.svg(3) === E2.svg(3) && E.svg(9.5) === E2.svg(9.5));
    ok('engine: the picture moves', E.svg(3) !== E.svg(9.5));
    ok('engine: the seed changes the grain', cutawayEngine(s, { seed: 2 }).grainSvg() !== cutawayEngine(s, { seed: 3 }).grainSvg());
    ok('engine: a cut part shows hatched faces once open', /opacity="0.420"/.test(E.svg(8)) && !/opacity="0.420"/.test(E.svg(1)));
    ok('engine: labels and flows can be turned off', !/font-weight="700" fill="[^"]+" text-anchor/.test(cutawayEngine(s, { labels: false }).svg(12)) && /text-anchor/.test(E.svg(12)));
    ok('spec: a bad shape is refused plainly', /"shape" must be one of/.test(specProblems({ parts: [{ id: 'a', shape: 'blob' }] })[0]));
    ok('spec: a step naming no part is refused', specProblems({ parts: [{ id: 'a', shape: 'box', size: [1, 1, 1] }], sequence: [{ at: 0, do: 'label', part: 'b' }] }).some(x => /names no part \("b"\)/.test(x)));
    ok('spec: only turned parts can be cut', specProblems({ parts: [{ id: 'a', shape: 'box', size: [1, 1, 1], cut: true }] }).some(x => /only turned parts/.test(x)));
    // the CLI, in a folder whose name has spaces and an apostrophe
    const ex = cli('example', 'all', '--out', tmp);
    ok('example all: writes the three specs', ex.code === 0 && ['jet-engine', 'phone', 'heart-pump'].every(n => fs.existsSync(path.join(tmp, n + '.json'))));
    ok('example list: names them', /^jet-engine .*\nphone .*\nheart-pump /m.test(cli('example', 'list').out));
    const mk = cli('make', path.join(tmp, 'heart-pump.json'), '--out', path.join(tmp, 'pump film'), '--size', '960x540', '--seconds', '12', '--seed', '7');
    ok('make: writes the page, the spec and a poster, checks, and prints the render command', mk.code === 0 && /^wrote .*film\.html \(960x540, 12 s at 24 fps, 12 parts, 8 labels, 2 flows, theme manual, seed 7\)\nwrote .*poster\.svg[^\n]*\ncheck: /m.test(mk.out) && /\nrender: node ".*render\.mjs" ".*pump film\/film\.html" ".*cutaway\.mp4" --fps 24 --shape 960x540$/.test(mk.out));
    const page = fs.existsSync(path.join(tmp, 'pump film', 'film.html')) ? fs.readFileSync(path.join(tmp, 'pump film', 'film.html'), 'utf8') : '';
    ok('make: the page carries the film contract and needs no network', /window\.film = \{ seconds: E\.seconds, fps: FPS, ready: Promise\.resolve\(\), draw, params: paramsOf\(OPT\), set \}/.test(page) && !/https?:\/\/(?!www\.w3\.org)/.test(page) && !/^export /m.test(page));
    ok('make: the poster is a standalone SVG', /^<svg xmlns/.test(fs.readFileSync(path.join(tmp, 'pump film', 'poster.svg'), 'utf8')));
    ok('check: an example is clean from the CLI', /^check: clean/.test(cli('check', path.join(tmp, 'pump film'), '--size', '1280x720', '--step', '0.5').out));
    const crowd = JSON.parse(JSON.stringify(EXAMPLES['heart-pump'])); crowd.sequence.push({ at: 8, do: 'camera', zoom: 3.5, dur: 1 }); fs.writeFileSync(path.join(tmp, 'crowd.json'), JSON.stringify(crowd));
    const cc = cli('check', path.join(tmp, 'crowd.json'), '--step', '0.5');
    ok('check: a zoom that pushes parts off the frame fails with the part and the time', cc.code === 1 && /goes off the frame/.test(cc.out) && /at \d+\.\d\d s:/.test(cc.out));
    const one = (re, ...x) => { const q = cli(...x); ok('refuses in one line: ' + x.join(' ').slice(0, 60), q.code === 1 && re.test(q.out) && !q.out.includes('\n') && !/\n\s+at /.test(q.out)) };
    one(/^cutaway: unknown flag --colour/, 'make', path.join(tmp, 'phone.json'), '--out', tmp, '--colour', 'red');
    one(/^cutaway: --size must look like/, 'make', path.join(tmp, 'phone.json'), '--out', tmp, '--size', 'big');
    one(/^cutaway: --size must be from 16x16 to 7680x7680, not "99999x99999"$/, 'make', path.join(tmp, 'phone.json'), '--out', tmp, '--size', '99999x99999');
    fs.writeFileSync(path.join(tmp, 'neg.json'), JSON.stringify({ parts: [{ id: 'a', shape: 'box', size: [100, 100, 100] }], seconds: -5 }));
    one(/^cutaway: neg\.json: "seconds" must be a number from 1 to 600, not -5$/, 'check', path.join(tmp, 'neg.json'));
    one(/^cutaway: make needs --out/, 'make', path.join(tmp, 'phone.json'));
    one(/^cutaway: no spec at /, 'check', path.join(tmp, 'nothing.json'));
    fs.writeFileSync(path.join(tmp, 'broken.json'), '{ parts: ');
    one(/^cutaway: broken\.json is not valid JSON/, 'check', path.join(tmp, 'broken.json'));
    fs.writeFileSync(path.join(tmp, 'blob.json'), JSON.stringify({ parts: [{ id: 'a', shape: 'blob' }] }));
    one(/^cutaway: blob\.json: part 1 "a": "shape" must be one of/, 'check', path.join(tmp, 'blob.json'));
    one(/^cutaway: no example "car"/, 'example', 'car');
    one(/^cutaway: unknown command film/, 'film');
    // the browser part
    const { findBrowser, open, fileUrl } = await import('./browser.mjs');
    if (!findBrowser()) skipped = 'browser check (no browser found)';
    else {
      let b; try { b = await open(fileUrl(path.join(tmp, 'pump film', 'film.html')), 480, 270) } catch (e) { ok('browser: the page opens (' + e.message.split('\n')[0].slice(0, 120) + ')', false) }
      if (b) try {
        const shot = async t => { await b.run(`Promise.resolve(film.draw(${t})).then(paint)`); return b.shot() };
        const a1 = await shot(7.5), a2 = await shot(10), a3 = await shot(7.5);
        ok('browser: draw(7.5), draw(10), draw(7.5): the same picture after the jump back, and it moves', a1.equals(a3) && !a1.equals(a2) && !b.errors.length);
        ok('browser: film.params lists 5 valid settings', validParams(await b.run('film.params')));
        await b.run(`film.set({ theme: 'slate' }).then(paint)`); const s2 = await b.shot();
        ok('browser: film.set redraws with the new settings', !s2.equals(a1) && !b.errors.length && (await b.run('film.params.find(p => p.name === "theme").value')) === 'slate');
      } finally { await b.close() }
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
  if (bad) throw new Refuse(`self-test: ${bad} failed, ${pass} passed`);
  return `cutaway self-test: ${pass} passed${skipped ? '; skipped: ' + skipped : ''}`;
}

async function main(argv) {
  const [cmd, ...rest] = argv;
  if (cmd === 'make') return make(rest);
  if (cmd === 'check') return check(rest);
  if (cmd === 'example') return example(rest);
  if (cmd === 'test') { if (rest.length) fail('test takes nothing more'); return selfTest() }
  fail(`${cmd ? 'unknown command ' + cmd : 'no command'}: use make <spec.json> --out <folder>, check <spec.json>, example <name> or test`);
}
if (((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try { console.log(await main(process.argv.slice(2))) }
  catch (e) { console.error('cutaway: ' + (e && e.message || e)); process.exit(1) }
}
