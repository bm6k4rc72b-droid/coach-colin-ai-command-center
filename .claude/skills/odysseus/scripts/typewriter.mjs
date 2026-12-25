import './oops.js'; // plain-English errors
// A 3D typewriter types your title on camera: a manual machine on a desk, real paper, ribbon ink, the carriage
// escaping one step per key and thrown back at each line end, with its own key, return and bell sounds.
// Fits title cards, chapter openers, letters, quotes, "dear diary" beats, anything that should feel typed.
//   node scripts/typewriter.mjs make "<text>" --out <folder> [--seconds auto] [--size 1920x1080] [--cpm 300] [--human yes]
//        [--camera title|paper|machine|close|wide] [--paper cream|white|old] [--ink black|red|blue] [--seed 1] [--sound yes] [--interactive no]
//       --camera title (the default) is close and a little low, framed on the finished text (about 65% of a 16:9 frame,
//       80% of a 9:16 one) with the print point and the typebar's edge in view; it glides with the carriage and ends
//       holding the whole block. paper is a looser view of the sheet (the text about 40%), close sits on the print point,
//       machine and wide show the typewriter.
//       writes <folder>/film.html (a film page: window.film = { seconds, ready, draw(t), params, set }), <folder>/keys.json
//       (every keystroke's time and character, for captions and cues) and <folder>/keys.wav (the key, carriage return, shift
//       and bell sounds at the exact keystroke times, ready for mix.mjs --sfx), then prints the render and mix commands.
//       Write \n in the text for a new line; long lines wrap at 60 characters. --cpm is characters a minute.
//       --human yes (the default) adds small seeded variation: a pause after punctuation, a longer one before and after
//       each carriage return, and the odd slightly late key. --human no types like a metronome.
//       --sound no skips keys.wav (it needs a browser). --interactive yes makes the page the live app as well: open it
//       and type on it yourself; the film contract is still there, so render.mjs can record it all the same.
//   node scripts/typewriter.mjs test [--browser no]
//       self-test (--browser no skips the parts that need one): timing matches --cpm, pauses fall after punctuation, the same seed gives the same schedule, keys.json
//       matches it, the params, the refusals and, when a browser is found, keys.wav has a hit at every keystroke (20 ms)
//       and t = 1.0 seen twice around a jump gives the same frame.
// How seeking works: the keystroke list is the film. draw(t) puts the strikes made by t on the paper (it repaints the
// sheet from the list when t goes back), and sets every pose straight from the list: carriage column, platen roll,
// typebar, key, ribbon, shift and lever. Nothing is replayed live, so any t gives the same frame in any order.
// How the sound works: the app's own js/audio.js renders the events offline (an OfflineAudioContext in the headless
// browser, no speakers), each event with its own seed and Math.random seeded for the render, so the file repeats exactly.
// Each key is placed so its typebar strike lands on the keystroke time in keys.json.
// Built from: winchxyz/platen (MIT), bundled at vendor/platen
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), APP = path.join(here, '..', 'vendor', 'platen');
const die = m => { console.error(m); process.exit(1); };
const CHOICES = { camera: ['title', 'paper', 'machine', 'close', 'wide'], paper: ['cream', 'white', 'old'], ink: ['black', 'red', 'blue'], human: ['yes', 'no'], sound: ['yes', 'no'], interactive: ['yes', 'no'] };
const LIMITS = { cpm: [30, 1500], seed: [1, 1e9] };

// ---------------------------------------------------------------- the keystroke schedule (also copied into the page)
function twRand(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function twPlan(text, o) {
  const WIDTH = 60, TOP = 6, MARGIN_R = 75, BELL = 8, LEAD = 0.6, HOLD = 2;
  const R = twRand((o.seed >>> 0) * 2654435761 + 17), base = 60 / o.cpm, human = !!o.human, r3 = v => Math.round(v * 1000) / 1000;
  const lines = [];
  for (const raw of String(text).replace(/\r/g, '').split('\n')) {
    let rest = raw.replace(/\t/g, '    ');
    while (rest.length > WIDTH) { let cut = rest.lastIndexOf(' ', WIDTH); if (cut <= 0) cut = WIDTH; lines.push(rest.slice(0, cut)); rest = rest.slice(cut).replace(/^ /, ''); }
    lines.push(rest);
  }
  const longest = Math.max(1, ...lines.map(l => l.length));
  const marginL = Math.max(5, Math.round(42.5 - longest / 2)), bellCol = MARGIN_R - BELL;
  const keys = []; let t = LEAD;
  lines.forEach((ln, li) => {
    let col = marginL; const row = TOP + li;
    for (const c of ln) {
      if (human && R() < 0.08) t += base * 0.3;                     // the odd slightly late key
      const bell = col < bellCol && col + 1 >= bellCol;
      const p = (human ? 0.92 + R() * 0.16 : 1) * (/[.,]/.test(c) ? 1.06 : 1);
      keys.push({ t: r3(t), c, kind: c === ' ' ? 'space' : 'key', col, row, p: Math.round(p * 1000) / 1000, ...(bell ? { bell: true } : {}) });
      col += 1;
      let g = base;
      if (human) { g *= 1 + (R() - 0.5) * 0.3; if (/[.,;:!?]/.test(c)) g += 0.25 + R() * 0.15; }
      t += g;
    }
    if (li < lines.length - 1) {
      if (human) t += 0.35 + R() * 0.3;                             // a breath before the return
      const dur = 0.12 + 0.004 * (col - marginL);                   // audio.js RET_DUR: the throw and its sound agree
      keys.push({ t: r3(t), c: '\n', kind: 'return', col, row, dur: r3(dur) });
      t += dur + 0.3 + (human ? 0.15 + R() * 0.3 : 0);
    }
  });
  const last = keys.length ? keys[keys.length - 1].t : 0;
  return { keys, lines, marginL, marginR: MARGIN_R, row0: TOP, need: r3(last + 0.5), seconds: Math.ceil((last + HOLD) * 10) / 10 };
}
export const plan = (text, o) => twPlan(text, { cpm: 300, human: true, seed: 1, ...o });
export const fromCli = s => String(s).replace(/\\n/g, '\n');

// the settings a viewer can change on the page (all live: the page re-plans the keystrokes itself)
export function paramsFor(v) {
  return [
    { name: 'text', label: 'Text (\\n for a new line)', type: 'text', value: v.text, live: true },
    { name: 'cpm', label: 'Speed, characters a minute', type: 'number', min: 60, max: 900, step: 10, value: v.cpm, live: true },
    { name: 'paper', label: 'Paper', type: 'choice', options: CHOICES.paper, value: v.paper, live: true },
    { name: 'ink', label: 'Ink', type: 'choice', options: CHOICES.ink, value: v.ink, live: true },
    { name: 'camera', label: 'Camera', type: 'choice', options: CHOICES.camera, value: v.camera, live: true },
    { name: 'seed', label: 'Seed (human timing)', type: 'number', min: 1, max: 9999, step: 1, value: v.seed, live: true },
  ];
}

// ---------------------------------------------------------------- the film page
const DRIVER = String.raw`
import * as THREE from 'three';
import { PRINT, ROW_H, CELL_W } from './js/machine.js';
import { carriageEase } from './js/audio.js';
import { keyFor } from './js/page.js';
import { hash32, easeOutCubic, clamp } from './js/util.js';
const S = window.__TW;
${twRand.toString()}
${twPlan.toString()}
const PAPER = { cream: 'ivory', white: 'bond', old: 'aged' };
const INK = { black: { ribbon: 'black', red: false, k: 'k' }, red: { ribbon: 'blackred', red: true, k: 'r' }, blue: { ribbon: 'navy', red: false, k: 'n' } };
// block: framed on the finished text block (frac = its share of the frame width, wide and narrow frames), eased with the carriage
// the rest: dist, elev, tUp, zoom, az (drift), tx, look for scene.js's own rig
const CAM = {
  title: { block: true, frac: 0.65, fracNarrow: 0.8, elev: 0.3, az: 0.06, lift: -0.15 },
  paper: { block: true, frac: 0.4, fracNarrow: 0.55, elev: 0.5, az: 0, lift: 0 },
  close: { dist: 70, elev: 0.5, tUp: -2.6 - 2.6 * 5.2, zoom: 3.6, az: 0, follow: 1, look: 0 },
  machine: { dist: 72, elev: 0.47, tUp: -3, zoom: 1.0, az: -0.18, tx: 0, look: 0 },
  wide: { dist: 96, elev: 0.6, tUp: -2.5, zoom: 0.85, az: -0.42, tx: -6, look: 0 },
};
const K = ROW_H / 1.9;            // platen turn per line (PLATEN_R = 1.9 in machine.js)
const P = { ...S.values };
let app, m, L, strikes = [], colMoves = [], rowMoves = [], returns = [], shifts = [], drawn = -1, filmMode = false, lastT = 0, base = null;
let ok; const ready = new Promise(r => ok = r);
const sleep = ms => new Promise(r => setTimeout(r, ms));

function build() {
  L = twPlan(P.text, { cpm: +P.cpm, human: P.human, seed: +P.seed });
  const ink = INK[P.ink] || INK.black;
  const hits = L.keys.filter(k => k.kind === 'key');
  strikes = hits.map((k, i) => ({ c: k.c, x: k.col, y: k.row, k: ink.k, p: k.p, s: hash32('tw', P.seed, i), f: 'pica', w: 0.1 }));
  colMoves = []; rowMoves = []; returns = []; shifts = [];
  let g = null;
  for (const k of L.keys) {
    if (k.kind === 'return') { colMoves.push({ t0: k.t, to: L.marginL, dur: k.dur, ease: carriageEase }); rowMoves.push({ t0: k.t, to: k.row + 1, dur: 0.12, ease: easeOutCubic }); returns.push(k); g = null; continue; }
    colMoves.push({ t0: k.t, to: k.col + 1, dur: 0.07, ease: easeOutCubic });
    if (k.kind === 'space') continue;
    if (keyFor(k.c).shift) { if (g && k.t - g.b < 0.8) g.b = k.t + 0.07; else shifts.push(g = { a: k.t - 0.12, b: k.t + 0.07 }); } else g = null;
  }
  film.seconds = S.fixed && S.fixed >= L.need ? S.fixed : L.seconds;
  drawn = -1;
}
function along(moves, v0, t) {
  let cur = null;
  for (const mv of moves) { if (mv.t0 > t) break; const from = cur ? at(cur, mv.t0) : v0; cur = { ...mv, from }; }
  return cur ? at(cur, t) : v0;
}
function at(mv, t) { return mv.from + (mv.to - mv.from) * mv.ease(clamp((t - mv.t0) / mv.dur, 0, 1)); }

function applyLook() {
  const s = app.s, ink = INK[P.ink] || INK.black;
  s.paper = PAPER[P.paper] || 'ivory'; s.ribbon = ink.ribbon; s.red = ink.red;
  app.apply('paper'); app.apply('ribbon');
  drawn = -1;
}
// the world x (cm) of a page column, with the carriage at column col: the print point is x = 0 (scene.js aims at PRINT)
const colX = (c, col) => (c - col) * CELL_W;
// carriage column and paper row averaged over the last 0.8 s: the camera glides with the carriage instead of stepping with it,
// and settles on the whole block once the typing stops (seekable: a pure function of t)
function eased(t, lag = 2.5) {
  let c = 0, r = 0; const N = 17, W = 0.5;
  for (let i = 0; i < N; i++) { const s = Math.max(0, t - W * i / (N - 1)); c += along(colMoves, L.marginL, s); r += along(rowMoves, L.row0, s); }
  const now = along(colMoves, L.marginL, t);
  // never trail the carriage by more than the frame's spare room, so a carriage return cannot throw the text out of frame
  return { col: now + clamp(c / N - now, -lag, lag), row: r / N };
}
function block() {
  const longest = Math.max(1, ...L.lines.map(l => l.length));
  return { left: L.marginL - 0.5, right: L.marginL + Math.max(longest, 8) - 0.5, mid: (L.lines.length - 1) / 2 };
}
function blockCam(st, c, t) {
  const cam = st.camera, aspect = cam.aspect || 16 / 9, B = block();
  const frac = aspect < 1 ? c.fracNarrow : c.frac;
  const e = eased(t, 0.8 * (1 - frac) / 2 * (B.right - B.left) / frac);   // 80% of the spare columns on one side
  const tanH = Math.tan(cam.fov * Math.PI / 360) * aspect;
  const dist = ((B.right - B.left) * CELL_W) / (frac * 2 * tanH);
  // the block's middle line sits d cm up the tilted sheet from the print point (scene.js: 0.89 up, 0.45 back per cm)
  // up and down it centres on the lines typed so far (the whole block once the last line is reached)
  const typed = clamp(e.row - L.row0, 0, L.lines.length - 1) / 2;
  const d = (e.row - (L.row0 + typed)) * ROW_H + c.lift;
  const x = colX((B.left + B.right) / 2, e.col), y = PRINT.y + d * 0.89, z = PRINT.z - d * 0.45;
  cam.position.set(x + dist * Math.cos(c.elev) * Math.sin(c.az), y + dist * Math.sin(c.elev), z + dist * Math.cos(c.elev) * Math.cos(c.az));
  cam.lookAt(x, y, z);
  return false;
}
// the share of the frame width the finished block covers now (for the self-test and anyone checking framing)
function measure() {
  const B = block(), cam = app.stage.camera, rowsUp = (m.paperY - (L.row0 + B.mid)) * ROW_H;
  const p = cx => new THREE.Vector3(colX(cx, m.col), PRINT.y + rowsUp * 0.89, PRINT.z - rowsUp * 0.45).project(cam).x;
  const l = p(B.left), r = p(B.right);
  return { frac: Math.abs(r - l) / 2, inside: Math.min(l, r) >= -1 && Math.max(l, r) <= 1, aspect: cam.aspect };
}
let rigFrame = null;
function camera() {
  const c = CAM[P.camera] || CAM.title, st = app.stage, aspect = st.camera.aspect || 16 / 9;
  if (!rigFrame) { rigFrame = st.frame.bind(st); st.frame = (print, now) => { const q = CAM[P.camera]; return q && q.block && filmMode ? blockCam(st, q, now) : rigFrame(print, now); }; }
  if (c.block) { st.camParams = { dist: 70, elev: 0.45, tUp: -1.6 - 2.6 * 5.2, down: 0, tx: 0 }; st.zoom = 3.6; st.drift.set(0, 0); st.driftTarget.set(0, 0); st.look = st.lookTarget = 0; st.dirty = true; return; }   // live typing: a close rig view
  const k = aspect < 16 / 9 ? Math.pow((16 / 9) / aspect, 0.8) : 1;   // narrow frames step back to keep the line in view
  const tx = c.follow ? -Math.min(30, Math.max(...L.lines.map(l => l.length))) / 2 * 0.254 : c.tx;   // the typed line grows into the middle (0.254 cm a column)
  st.camParams = { dist: c.dist * k, elev: c.elev, tUp: c.tUp, down: 0, tx };
  st.zoom = c.zoom; st.drift.set(c.az / 0.05, 0); st.driftTarget.copy(st.drift); st.look = st.lookTarget = c.look; st.dirty = true;
}

function enterFilm() {
  if (filmMode) return;
  filmMode = true;
  document.body.classList.add('tw-film');
  app.manual = true; app.job = null;
  app.store.save = () => {}; app.store.saveNow = async () => true;
  Object.assign(app.s, { typeface: 'pica', mood: 'lamp', wear: 0.1, spacing: 1, lineEnds: 'manual', closeup: false, mode: 'write', marginL: L.marginL, marginR: L.marginR });
  app.apply('mood'); app.apply('mode'); app.apply('margins');
  app.page.strikes = []; app.page.ghosts = [];
  applyLook();
  m.paperState = 'in'; m.paperOffset = 0; m.paper.visible = true;
  m.setColumn(L.marginL, 0); m.setRow(L.row0, 0);
  m.now = 1e6; m.update(1e6); m.tweens = [];                       // let colour tweens from the boot finish
  base = { rot: m.platen.rotation.x, row: m.paperY, spools: m.spools.map(s => s.top.rotation.y) };
}

function pose(t) {
  m.tweens = []; m._colTween = m._rowTween = null;
  // everything at rest first, then the parts in motion at t
  const far = 1e6; m.now = far;
  for (const b of m.bars) b.t0 = far - 10;
  for (const [, k] of m.keys) { k.t0 = far - 10; k.held = false; }
  m.ribbonT0 = far - 10; m.update(far);
  m.now = t;
  m.col = along(colMoves, L.marginL, t); m._applyCarriage();
  const py = along(rowMoves, L.row0, t);
  m.paperY = py; m.platen.rotation.x = base.rot - (py - base.row) * K; m._layoutPaper();
  let n = 0;
  for (const k of L.keys) {
    if (k.kind === 'key') {
      if (k.t <= t) n++;
      const ps = k.t - 0.045;                                        // the typebar leaves 45 ms before it lands
      if (ps <= t && t - ps < 0.3) {
        const kk = m.keys.get(keyFor(k.c).id), bar = (kk && kk.bar) || m.bars[(m.bars.length / 2) | 0];
        bar.t0 = ps; bar.reach = 1; if (kk) kk.t0 = ps;
      }
      if (k.t - 0.03 <= t) m.ribbonT0 = k.t - 0.03;
    } else if (k.kind === 'space') {
      const ps = k.t - 0.03, kk = m.keys.get('space');
      if (kk && ps <= t && t - ps < 0.3) kk.t0 = ps;
    }
  }
  m.spools.forEach((s, i) => { s.top.rotation.y = base.spools[i] + 0.035 * s.side * n; });
  m.lever.rotation.y = 0;
  for (const r of returns) if (t >= r.t && t < r.t + 0.16) m.lever.rotation.y = -Math.sin((t - r.t) / 0.16 * Math.PI) * 0.22;
  let lift = 0; const sk = m.keys.get('shiftL');
  for (const g of shifts) {
    if (t < g.a) break;
    if (t <= g.b) { lift = Math.min(1, (t - g.a) / 0.07); if (sk) { sk.held = true; sk.t0 = g.a; } }
    else { lift = Math.max(0, 1 - (t - g.b) / 0.07); if (sk) { sk.held = false; sk.t0 = g.b - 0.03; } }
  }
  m.shiftLift = lift; m.carriageLift.position.y = lift * 0.32;
  // the sheet: the strikes made by t (repainted from the list when t goes back)
  if (n !== drawn) {
    if (drawn < 0 || n < drawn) { app.page.strikes = strikes.slice(0, n); app.surface.render(app.page.strikes, []); }
    else for (let i = drawn; i < n; i++) { app.page.strikes.push(strikes[i]); app.surface.add(strikes[i]); }
    drawn = n;
  }
}

async function draw(t) {
  await ready;
  enterFilm();
  lastT = t = Math.max(0, +t || 0);
  camera();
  pose(t);
  app.forceRender = true;
  app.frame(t);
  return t;
}

async function set(v) {
  await ready;
  let re = false, look = false;
  for (const [k, x] of Object.entries(v || {})) {
    const p = film.params.find(q => q.name === k);
    if (!p) throw Error('There is no setting called ' + k + '. The settings are: ' + film.params.map(q => q.name).join(', '));
    if (p.type === 'number') { const n = Number(x); if (!isFinite(n)) throw Error(k + ' must be a number'); P[k] = clamp(n, p.min, p.max); }
    else if (p.type === 'choice') { if (!p.options.includes(x)) throw Error(k + ' must be one of ' + p.options.join(', ')); P[k] = x; }
    else P[k] = String(x).replace(/\\n/g, '\n');
    p.value = P[k];
    if (['text', 'cpm', 'seed'].includes(k)) re = true;
    if (['paper', 'ink'].includes(k)) look = true;
  }
  if (re || look) build();
  if (look) applyLook();
  if (filmMode) { if (re) { app.s.marginL = L.marginL; app.apply('margins'); } return draw(lastT); }
  camera();
  return lastT;
}

// the key, return, shift and bell sounds as a WAV (base64), rendered offline by the app's own audio.js
async function soundtrack() {
  await ready;
  for (let i = 0; i < 400 && !app.audio; i++) await sleep(50);
  const a = app.audio;
  if (!a) throw Error('the typewriter sound engine did not start in this browser');
  await a.ready;
  const ev = [], seedOf = (...x) => hash32('snd', P.seed, ...x);
  a.startRecording(() => 0);
  try {
    L.keys.forEach((k, i) => {
      if (k.kind === 'return') { ev.push({ t: k.t, name: 'carriageReturn', args: [{ cols: k.col - L.marginL, lines: 1, seed: seedOf(i) }] }); return; }
      let o, res, name;
      if (k.kind === 'key') { const id = keyFor(k.c).id; name = 'key'; o = { char: k.c, intensity: k.p, pan: id ? m.keyPan(id) * 0.6 : 0, seed: seedOf(i) }; res = a.key(o); }
      else { name = 'space'; o = { intensity: 0.85 * k.p, seed: seedOf(i) }; res = a.space(o); }
      const when = k.t - res.strike;                               // the strike sound lands on the keystroke time
      ev.push({ t: when, name, args: [o] });
      if (k.bell) ev.push({ t: when, name: 'bell', args: [{ seed: seedOf(i, 'bell') }] });
    });
    shifts.forEach((g, i) => { ev.push({ t: g.a, name: 'shift', args: [true, { seed: seedOf('sd', i) }] }); ev.push({ t: g.b, name: 'shift', args: [false, { seed: seedOf('su', i) }] }); });
  } finally { a.stopRecording(); }
  const keep = Math.random; Math.random = twRand(hash32('rand', P.seed));
  try {
    const buf = await a.renderOffline(ev.sort((x, y) => x.t - y.t), film.seconds, { master: 0.9, machine: 1, ambience: null, profile: 'portable', bell: true, sampleRate: 48000 });
    const u = new Uint8Array(a.constructor.encodeWav(buf)); let s = '';
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return { wav: btoa(s), events: ev.length, seconds: buf.duration, rate: buf.sampleRate };
  } finally { Math.random = keep; }
}

const film = window.film = { seconds: 0, smooth: true, ready, draw, set, soundtrack, params: S.params, keys: () => L.keys, framing: () => measure() };
build();
(async () => {
  for (let i = 0; i < 1200 && !(window.PL && Object.prototype.hasOwnProperty.call(window.PL, '_loop')); i++) await sleep(25);
  app = window.PL;
  if (!app || !app.machine) throw Error('the typewriter app did not start');
  m = app.machine;
  document.getElementById('welcome').hidden = true;
  if (S.interactive) { app.s.welcomed = true; applyLook(); camera(); }
  else { app.manual = true; document.body.classList.add('tw-film'); }
  ok(true);
  if (!S.interactive) draw(0);
})();
`;

const HIDE = `body.tw-film .brand, body.tw-film .tools, body.tw-film .status, body.tw-film .drawbar, body.tw-film .progress, body.tw-film .toast,
body.tw-film .kbd-btn, body.tw-film .drawer, body.tw-film .hint { display: none !important; }
.welcome, .loader { display: none !important; }`;

export function page(values, opts) {
  if (!['three.module.min.js', 'three.core.min.js'].every(f => fs.existsSync(path.join(APP, 'js', 'vendor', f)))) die('The typewriter\'s three.js (vendor/platen/js/vendor/three.module.min.js and three.core.min.js) is not in this copy of Odysseus (installed plugins leave it out): get the full repo: git clone https://github.com/shihaanhussain/odysseus');
  const html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
  const head = /<link rel="preconnect"[\s\S]*?<script type="importmap">[\s\S]*?<\/script>/.exec(html);
  const body = /<body[^>]*>([\s\S]*?)<script type="module" src="js\/app\.js"><\/script>/.exec(html);
  if (!head || !body) throw Error('vendor/platen/index.html has changed shape; typewriter.mjs needs updating to match it');
  const S = { values, params: paramsFor(values), fixed: opts.fixed || 0, interactive: !!opts.interactive };
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<!-- Made by Odysseus scripts/typewriter.mjs. The machine is winchxyz/platen (MIT), loaded from vendor/platen. -->
<title>Typewriter: ${values.text.split('\n')[0].replace(/[<&]/g, '')}</title>
<base href="${pathToFileURL(APP).href}/">
${head[0]}
<style>${HIDE}</style>
<script>window.__TW = ${JSON.stringify(S).replace(/</g, '\\u003c')};</script>
</head>
<body class="mode-write mood-lamp loading">
${body[1]}<script type="module" src="js/app.js"></script>
<script type="module">${DRIVER}</script>
</body>
</html>
`;
}

// ---------------------------------------------------------------- flags
function parse(list, allowed) {
  const o = { _: [] };
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (!a.startsWith('--')) { o._.push(a); continue; }
    const k = a.slice(2);
    if (!allowed.includes(k)) die(`Unknown flag --${k}. This command takes: ${allowed.map(x => '--' + x).join(', ')}.`);
    if (list[i + 1] === undefined || list[i + 1].startsWith('--')) die(`--${k} needs a value.`);
    o[k] = list[++i];
  }
  return o;
}
function settings(list) {
  const o = parse(list, ['out', 'seconds', 'size', 'cpm', 'human', 'camera', 'paper', 'ink', 'seed', 'sound', 'interactive']);
  const text = o._[0] === undefined ? null : fromCli(o._[0]);
  if (!text || !text.trim()) die('Give the text to type: node scripts/typewriter.mjs make "THE ODYSSEY\\nBook One" --out title');
  if (o._.length > 1) die(`Put the text in one pair of quotes: "${o._.join(' ')}".`);
  if (!o.out) die('Say where to write the film page: --out <folder>');
  for (const k of Object.keys(CHOICES)) if (o[k] !== undefined && !CHOICES[k].includes(o[k])) die(`--${k} must be ${CHOICES[k].join(', ')}, not "${o[k]}".`);
  const num = (k, def, int) => {
    if (o[k] === undefined) return def;
    const n = Number(o[k]), [lo, hi] = LIMITS[k];
    if (!isFinite(n) || o[k] === '' || (int && !Number.isInteger(n))) die(`--${k} must be a${int ? ' whole' : ''} number, not "${o[k]}".`);
    if (n < lo || n > hi) die(`--${k} ${n} is out of range: use ${lo} to ${hi}.`);
    return n;
  };
  const size = o.size || '1920x1080', sm = /^(\d+)x(\d+)$/.exec(size);
  if (!sm || +sm[1] < 64 || +sm[2] < 64 || +sm[1] > 7680 || +sm[2] > 7680) die(`--size must be width x height in pixels, like 1920x1080 or 1080x1920, not "${size}".`);
  const bad = [...text].find(c => c !== '\n' && (c < ' ' || c === '\u007f'));
  if (bad) die(`The text has a control character (code ${bad.charCodeAt(0)}) a typewriter cannot type; take it out.`);
  const v = { text, cpm: num('cpm', 300), human: (o.human || 'yes') === 'yes', seed: num('seed', 1, true), camera: o.camera || 'title', paper: o.paper || 'cream', ink: o.ink || 'black' };
  const P = plan(text, v);
  if (P.lines.length > 40) die(`The text makes ${P.lines.length} lines; a sheet holds 40 here. Split it into several films.`);
  let fixed = 0;
  if (o.seconds !== undefined && o.seconds !== 'auto') {
    fixed = Number(o.seconds);
    if (!isFinite(fixed) || fixed <= 0) die(`--seconds must be auto or a number of seconds, not "${o.seconds}".`);
    if (fixed < P.need) die(`--seconds ${fixed} is too short: the text takes ${P.need} s at --cpm ${v.cpm}. Use --seconds auto, a longer time, or a higher --cpm.`);
  }
  return { o, v, P, fixed, size, interactive: o.interactive === 'yes', sound: (o.sound || 'yes') === 'yes' };
}

// ---------------------------------------------------------------- WAV reading (for the test)
export function readWav(buf) {
  let off = 12, data = null, ch = 2, sr = 48000;
  while (off + 8 <= buf.length) { const id = buf.toString('ascii', off, off + 4), n = buf.readUInt32LE(off + 4); if (id === 'fmt ') { ch = buf.readUInt16LE(off + 10); sr = buf.readUInt32LE(off + 12); } if (id === 'data') { data = buf.subarray(off + 8, off + 8 + n); break; } off += 8 + n + (n & 1); }
  if (!data) throw Error('keys.wav has no sound data');
  const n = Math.floor(data.length / (2 * ch)), M = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let c = 0; c < ch; c++) s += Math.abs(data.readInt16LE((i * ch + c) * 2) / 32767); M[i] = s / ch; }
  return { M, sr };
}

// how late the key strikes sound against keys.json: the median of each key's loudest moment within 50 ms of its time
export function keyOffsets(buf, keys) {
  const { M, sr } = readWav(buf);
  return keys.filter(k => k.kind === 'key').map(k => {
    const a = Math.max(0, Math.round((k.t - 0.05) * sr)), b = Math.min(M.length, Math.round((k.t + 0.05) * sr)); let best = a;
    for (let i = a; i < b; i++) if (M[i] > M[best]) best = i;
    return best / sr - k.t;
  });
}
function latency(buf, keys) { const o = keyOffsets(buf, keys).sort((x, y) => x - y); return o.length ? o[o.length >> 1] : 0; }

async function make(list) {
  const { o, v, P, fixed, size, interactive, sound } = settings(list);
  const out = path.resolve(o.out);
  fs.mkdirSync(out, { recursive: true });
  const film = path.join(out, 'film.html');
  fs.writeFileSync(film, page(v, { fixed, interactive }));
  const seconds = fixed || P.seconds;
  const keys = { text: v.text, cpm: v.cpm, human: v.human, seed: v.seed, seconds, size, note: 't is when the typebar strikes the paper (seconds); kind is key, space or return',
    keys: P.keys.map(k => ({ t: k.t, c: k.c, kind: k.kind, col: k.col, row: k.row, ...(k.bell ? { bell: true } : {}) })) };
  fs.writeFileSync(path.join(out, 'keys.json'), JSON.stringify(keys, null, 1));
  const strikes = P.keys.filter(k => k.kind === 'key').length;
  console.log(`wrote ${film}: ${P.lines.length} line${P.lines.length > 1 ? 's' : ''}, ${strikes} strikes, ${seconds} s at ${v.cpm} characters a minute${v.human ? ' (human timing, seed ' + v.seed + ')' : ''}`);
  console.log(`wrote ${path.join(out, 'keys.json')}: ${P.keys.length} keystrokes with their times`);
  const wav = path.join(out, 'keys.wav');
  if (sound) {
    const { findBrowser, open, fileUrl } = await import('./browser.mjs');
    if (!findBrowser()) console.log('keys.wav not written: no browser found to render the sound (set CHROME, or run: npx playwright install chromium)');
    else {
      const b = await open(fileUrl(film), 320, 180);
      try {
        const r = await b.run('film.soundtrack()'), buf = Buffer.from(r.wav, 'base64'), late = latency(buf, P.keys);
        // the app's output chain (its limiter) delays everything by the same few ms: measure it on the file and take it out
        if (late > 0 && late < 0.04) { const n = Math.round(late * r.rate) * 4, d = buf.subarray(44); buf.set(Buffer.concat([d.subarray(n), Buffer.alloc(n)]), 44); }
        fs.writeFileSync(wav, buf);
        console.log(`wrote ${wav}: ${r.seconds.toFixed(2)} s, ${r.events} sound events, ${r.rate} Hz${late > 0 && late < 0.04 ? `, moved ${(late * 1000).toFixed(1)} ms earlier so each strike lands on its keystroke` : ''}`);
      } finally { await b.close(); }
    }
  }
  const q = f => `"${f}"`, mp4 = path.join(out, 'typewriter.mp4');
  console.log(`Render: node scripts/render.mjs ${q(film)} ${q(mp4)} --fps 30 --shape ${size}`);
  if (fs.existsSync(wav)) console.log(`Mix: node scripts/mix.mjs --voice voice.wav --sfx ${q(wav)} mix.wav   (no voice? put it under the picture: ffmpeg -i ${q(mp4)} -i ${q(wav)} -c:v copy -c:a aac -shortest typewriter-sound.mp4)`);
  if (interactive) console.log(`Interactive: open ${q(film)} in Chrome or Edge and type; the film contract is still there for render.mjs.`);
}

// ---------------------------------------------------------------- self-test
async function test(list) {
  const o = parse(list, ['browser']);
  if (o.browser !== undefined && !['yes', 'no'].includes(o.browser)) die(`--browser must be yes or no, not "${o.browser}".`);
  const noBrowser = o.browser === 'no', fails = [], ok = (name, cond) => { if (!cond) fails.push(name); console.log((cond ? 'ok   ' : 'FAIL ') + name); };
  const gaps = (keys, after = () => true) => keys.slice(1).map((k, i) => ({ g: k.t - keys[i].t, prev: keys[i], k })).filter(x => x.prev.kind !== 'return' && x.k.kind !== 'return' && after(x));
  for (const cpm of [300, 120, 600]) {
    const G = gaps(plan('Hello there, reader.\nSecond line here', { cpm, human: false }).keys), want = 60 / cpm;
    ok(`--human no types every key ${want.toFixed(3)} s apart at --cpm ${cpm}`, G.length > 20 && G.every(x => Math.abs(x.g - want) < 0.0015));
  }
  const H = plan('Well, then. It works; yes! And now: the end\nOne more line', { cpm: 300, seed: 7 });
  const plain = gaps(H.keys, x => !/[.,;:!?]/.test(x.prev.c)), punct = gaps(H.keys, x => /[.,;:!?]/.test(x.prev.c));
  const mean = plain.reduce((s, x) => s + x.g, 0) / plain.length;
  ok(`--human yes keeps the --cpm pace between plain keys (mean ${mean.toFixed(3)} s, want 0.200 within 8%)`, Math.abs(mean - 0.2) / 0.2 < 0.08);
  ok(`the pauses come after punctuation (${punct.length} after punctuation, shortest ${Math.min(...punct.map(x => x.g)).toFixed(2)} s; longest plain gap ${Math.max(...plain.map(x => x.g)).toFixed(2)} s)`, punct.length === 5 && Math.min(...punct.map(x => x.g)) > Math.max(...plain.map(x => x.g)));
  const ri = H.keys.findIndex(k => k.kind === 'return'), around = [H.keys[ri].t - H.keys[ri - 1].t, H.keys[ri + 1].t - H.keys[ri].t];
  ok(`the line end waits longer, before and after the carriage return (${around.map(x => x.toFixed(2)).join(' s, ')} s)`, around[0] > 0.45 && around[1] > 0.6);
  ok('the same seed gives the same schedule, another seed a different one', JSON.stringify(plan('Same text, same seed.', { seed: 3 })) === JSON.stringify(plan('Same text, same seed.', { seed: 3 })) && JSON.stringify(plan('Same text, same seed.', { seed: 3 })) !== JSON.stringify(plan('Same text, same seed.', { seed: 4 })));
  const W = plan('x'.repeat(10) + ' ' + 'word '.repeat(20), { human: false });
  ok(`long lines wrap at 60 characters and the bell rings once per long line (${W.lines.map(l => l.length).join(', ')})`, W.lines.length === 2 && W.lines.every(l => l.length <= 60) && W.keys.filter(k => k.bell).length === 1);
  const pr = paramsFor({ text: 'Hi', cpm: 300, paper: 'cream', ink: 'black', camera: 'paper', seed: 1 }), TYPES = ['number', 'choice', 'color', 'bool', 'text'];
  ok(`params lists ${pr.length} valid settings (${pr.map(p => p.name).join(', ')})`, pr.length >= 3 && pr.length <= 6 && pr.every(p => p.name && p.label && TYPES.includes(p.type) && typeof p.live === 'boolean' && (p.type !== 'choice' || p.options.includes(p.value)) && (p.type !== 'number' || (p.value >= p.min && p.value <= p.max && p.step > 0))));
  ok('each live setting that changes the typing changes the schedule (text, cpm, seed)', JSON.stringify(plan('Hi there', {})) !== JSON.stringify(plan('Ho there', {})) && JSON.stringify(plan('Hi there', {})) !== JSON.stringify(plan('Hi there', { cpm: 600 })) && JSON.stringify(plan('Hi there', {})) !== JSON.stringify(plan('Hi there', { seed: 2 })));

  const me = fileURLToPath(import.meta.url), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'typewriter test ')), T = f => path.join(tmp, f);
  const self = (...a) => { const q = spawnSync(process.execPath, [me, ...a], { encoding: 'utf8', timeout: 300000 }); return { status: q.status, out: (q.stdout + q.stderr).trim() }; };
  for (const [what, args, want] of [
    ['an unknown flag', ['make', 'Hi', '--out', T('a'), '--font', 'elite'], /Unknown flag --font/],
    ['a speed that is not a number', ['make', 'Hi', '--out', T('a'), '--cpm', 'fast'], /--cpm must be a number/],
    ['a speed out of range', ['make', 'Hi', '--out', T('a'), '--cpm', '5'], /--cpm 5 is out of range/],
    ['an unknown camera', ['make', 'Hi', '--out', T('a'), '--camera', 'drone'], /--camera must be title, paper, machine, close, wide/],
    ['an unknown ink', ['make', 'Hi', '--out', T('a'), '--ink', 'gold'], /--ink must be black, red, blue/],
    ['a bad size', ['make', 'Hi', '--out', T('a'), '--size', 'big'], /--size must be width x height/],
    ['a film too short for its text', ['make', 'A longer sentence to type', '--out', T('a'), '--seconds', '1'], /--seconds 1 is too short/],
    ['no text', ['make', '--out', T('a')], /Give the text to type/],
    ['no --out', ['make', 'Hi'], /--out/],
  ]) { const r = self(...args); ok(`refuses ${what} in one line`, r.status === 1 && want.test(r.out) && r.out.split('\n').length === 1); }

  const text = 'Dear reader,\nIt types.';
  let r = self('make', text.replace('\n', '\\n'), '--out', T('nos'), '--sound', 'no', '--seed', '5');
  const J = fs.existsSync(T('nos/keys.json')) ? JSON.parse(fs.readFileSync(T('nos/keys.json'), 'utf8')) : { keys: [] }, S = plan(text, { seed: 5 });
  ok('make writes film.html and keys.json', r.status === 0 && fs.existsSync(T('nos/film.html')) && J.keys.length > 0);
  ok(`keys.json and the schedule agree (${J.keys.length} keystrokes, ${J.seconds} s)`, J.keys.length === S.keys.length && J.keys.every((k, i) => k.t === S.keys[i].t && k.c === S.keys[i].c) && J.seconds === S.seconds);
  ok('make prints the render command and the mix line', /Render: node scripts\/render\.mjs .*film\.html.* --fps 30 --shape 1920x1080/.test(r.out));

  const { findBrowser, open, fileUrl } = await import('./browser.mjs');
  if (noBrowser) console.log('skip sound and frames: --browser no');
  else if (!findBrowser()) console.log('skip sound and frames: no browser found (set CHROME, or run: npx playwright install chromium)');
  else {
    r = self('make', text.replace('\n', '\\n'), '--out', T('snd'), '--seed', '5', '--camera', 'paper');
    ok('make renders keys.wav', r.status === 0 && fs.existsSync(T('snd/keys.wav')));
    ok('make prints the line to add keys.wav to the mix', /Mix: node scripts\/mix\.mjs --voice voice\.wav --sfx .*keys\.wav/.test(r.out));
    if (fs.existsSync(T('snd/keys.wav'))) {
      const { M, sr } = readWav(fs.readFileSync(T('snd/keys.wav')));
      let peak = 0; for (const x of M) peak = Math.max(peak, x);
      ok(`keys.wav is not silent (peak ${(20 * Math.log10(peak + 1e-9)).toFixed(1)} dBFS) and is ${S.seconds} s long (${(M.length / sr).toFixed(2)})`, peak > 0.05 && Math.abs(M.length / sr - S.seconds) < 0.01);
      const offs = keyOffsets(fs.readFileSync(T('snd/keys.wav')), S.keys);
      const worst = Math.max(...offs.map(Math.abs));
      ok(`every key's loudest moment lands on its keystroke time (${offs.length} keys, worst ${(worst * 1000).toFixed(1)} ms)`, worst <= 0.02);
      const firstHit = S.keys[0].t, q = M.slice(0, Math.round((firstHit - 0.2) * sr)).reduce((p, x) => Math.max(p, x), 0);   // the shift goes down 0.12 s before a capital
      ok(`quiet before the first key and its shift (${(20 * Math.log10(q + 1e-9)).toFixed(0)} dB)`, q < 0.01);
    }
    const b = await open(fileUrl(T('snd/film.html')), 320, 180);
    try {
      const shot = async t => { await b.run(`film.draw(${t}).then(paint)`); return b.shot(); };
      const A = await shot(1.0); await shot(3.0); const B = await shot(1.0), Z = await shot(0);
      ok('t = 1.0 twice with a jump to 3.0 between gives the same frame', A.equals(B));
      ok('t = 0 and t = 1.0 differ (the first keys have struck by 1.0)', !A.equals(Z));
      const params = await b.run('film.params');
      ok('the page lists the same params', JSON.stringify(params.map(p => p.name)) === JSON.stringify(pr.map(p => p.name)));
      const alt = { text: 'Other words', cpm: 600, paper: 'old', ink: 'red', camera: 'machine', seed: 9 };
      for (const p of params.filter(p => p.live)) {
        const before = await shot(2.0);
        await b.run(`film.set(${JSON.stringify({ [p.name]: alt[p.name] })}).then(paint)`); const after = await b.shot();
        ok(`set({ ${p.name}: ${JSON.stringify(alt[p.name])} }) changes the frame`, !before.equals(after));
        await b.run(`film.set(${JSON.stringify({ [p.name]: p.value })}).then(paint)`);
      }
      ok('the page threw no errors', !b.errors.length);
    } finally { await b.close(); }
    // a title card has to read on a phone: at the last frame the typed block fills most of the width
    r = self('make', 'THE ODYSSEY\\nBook One', '--out', T('title'), '--sound', 'no');
    for (const [w, h, cam, min] of [[320, 180, 'title', 0.55], [180, 320, 'title', 0.7], [320, 180, 'paper', 0.35]]) {
      const f = await open(fileUrl(T('title/film.html')), w, h);
      try {
        const fr = await f.run(`film.set({ camera: '${cam}' }).then(() => film.draw(film.seconds)).then(() => film.framing())`);
        ok(`--camera ${cam} at ${w}x${h}: the finished block is ${(fr.frac * 100).toFixed(0)}% of the frame width (at least ${Math.round(min * 100)}%) and all in frame`, fr.frac >= min && fr.inside);
      } finally { await f.close(); }
    }
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  if (fails.length) { console.log(`typewriter self-test: ${fails.length} failed`); process.exit(1); }
  console.log('typewriter self-test: ok');
}

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === 'make') await make(rest);
else if (cmd === 'test') await test(rest);
else die('node scripts/typewriter.mjs make "<text>" --out <folder> [--seconds auto] [--size 1920x1080] [--cpm 300] [--human yes] [--camera title|paper|machine|close|wide] [--paper cream|white|old] [--ink black|red|blue] [--seed 1] [--sound yes] [--interactive no] | test');
