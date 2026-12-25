#!/usr/bin/env node
import './oops.js'; // plain-English errors
// A true-3D Airbus A380 (795 parts, opening doors, gear, every light) filmed on a virtual clock: make writes
// <folder>/film.html, a film page (window.film = { seconds, ready, draw(t), params, set }) that render.mjs records.
// The page is the A380's own single-file page, built once with its own a380/build.mjs (plain node, nothing installed)
// and bundled as it came out: a380.html (dark: night, the lights carry it) and a380-light.html (daylight). It has no
// three.js: its own kit draws the turntable figure (SVG + canvas + WebGL lights).
// How a shot works: the figure flies Airbus's departure (gate, push and start, taxi, line-up, take-off, climb, 10,000 ft)
// on its own timeline, its "tour". A shot starts the tour at a point on that path (the page's own phase seek, then back
// to the tour) and directs the camera over it: the turntable's bearing and zoom follow an eased move. Shots at the gate
// (gate, cabin, orbit, custom) hold the aircraft at the stand and move only the camera.
// Deterministic: the page runs on scene.mjs's virtual clock (performance.now, Date, rAF and timers follow draw(t);
// Math.random is seeded). The same flags and t give the same frame. Seeking back throws the iframe away and replays
// from the start (no checkpoints): a jump back costs the warm-up (about 8 s of page time) plus the way to t.
// The camera is a turntable at the page's fixed 30 degree elevation, so a custom "x,y,z>lx,ly,lz" sets the bearing
// (from the x,z direction of the eye seen from the look point) and the zoom (1x at 120 m or more, up to 6x closer in);
// the heights y and ly are not used.
// Commands:
//   node scripts/airliner.mjs make --out <folder> [--shot gate|taxi|takeoff|climb|cabin|orbit|"x,y,z>lx,ly,lz"]
//        [--seconds 10] [--size 1920x1080] [--doors open|closed] [--gear up|down] [--lights on|off]
//        [--time day|dusk|night] [--fit cover|contain] [--interactive yes]
//        writes <folder>/film.html and prints the render.mjs command. Left out, doors, gear and lights are as the
//        departure has them at that point. --time day is the light page, night the dark page, dusk the dark page with a
//        warm grade. --fit cover (the default) fills any frame, 16:9 or 9:16, with no bars: the stage covers the frame in
//        the plate's own flat colour and the page's zoom sets how much of the frame's width the aircraft spans (the
//        take-off pushes in from about half to about 70% by lift-off), the aircraft kept inside the frame; contain shows
//        the whole plate, letterboxed. --interactive yes keeps the page's own legend, keys, real clock and tour, and
//        adds the contract.
//   node scripts/airliner.mjs test [--no-browser]
// Built from: entity/pla.ne (MIT), bundled at vendor/a380
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildPage } from './scene.mjs';

class Refuse extends Error { }
const fail = m => { throw new Refuse(m) };
const here = path.dirname(fileURLToPath(import.meta.url));
const VENDOR = path.join(here, '..', 'vendor', 'a380');
const FPS = 24;
export const SHOTS = {
  gate: 'at the stand, doors open for boarding: a slow push-in along the left side',
  taxi: 'on the code F taxiway, slats and flaps set, taxi lights on: the camera drifts with it',
  takeoff: 'the end of the take-off roll, rotation and lift-off: the camera pans with the climb-out',
  climb: 'the first seconds of the climb: the gear retracts in its true sequence (--gear down puts it back down)',
  cabin: 'the Main deck cutaway: seats, galleys and bins, the camera swaying slowly over it',
  orbit: 'one full turn of the turntable round the aircraft at the stand',
};
// where each shot starts on the departure (the page's tour clock, seconds) and how the camera moves over it.
// rel: bearings are added to the tour's own bearing at T0; b: degrees on the turntable; z: zoom with --fit contain;
// a: with --fit cover (the default), how much of the frame's width the aircraft spans at the start and at the end
const PLAN = {
  gate: { mode: 'hold', b0: 100, b1: 70, z0: 1, z1: 1.3, a0: 0.52, a1: 0.66 },
  taxi: { mode: 'tour', key: '3', phase: 'TAXI', T0: 39, rel: true, b0: -10, b1: 15, z0: 1, z1: 1.1, a0: 0.56, a1: 0.62 },
  takeoff: { mode: 'tour', key: '5', phase: 'TAKEOFF', T0: 71.5, rel: true, b0: 0, b1: 25, z0: 1.15, z1: 1, a0: 0.48, a1: 0.7 }, // a push-in over the roll
  climb: { mode: 'tour', key: '6', phase: 'CLIMB', T0: 79, rel: true, b0: 0, b1: -30, z0: 1, z1: 1, a0: 0.62, a1: 0.62 },
  cabin: { mode: 'hold', inspect: 'main', sway: 8 },
  orbit: { mode: 'hold', b0: 100, b1: 460, linear: true, z0: 1, z1: 1, a0: 0.6, a1: 0.6 },
};
// the page's runtime, patched in eight places so a film can steer the tour's camera; each must be found exactly once
export const PATCHES = [
  ['window.__a380 = A3;', 'window.__a380 = A3; A3.F = F;'],
  ['const want = F.turnOfBearing(F.tourBearing(pv.tourT));', 'const want = window.__filmTurn != null ? window.__filmTurn : F.turnOfBearing(F.tourBearing(pv.tourT));'],
  ['if (pv.catchUp)', 'if (pv.catchUp && window.__filmTurn == null)'],
  ['let zoom = 1;', 'let zoom = window.__filmZoom || 1;'],
  // the view's zoom eases on a spring: a film's zoom is taken as asked, so a push-in lands where it is meant to
  ['settle(env.zoom, zoom, dt, 0.6, calm);', 'if (window.__filmZoom) { env.zoom.x = zoom; env.zoom.v = 0 } else settle(env.zoom, zoom, dt, 0.6, calm);'],
  // a film's zoom may go below 1 (the stage covers a tall or wide frame, the aircraft a part of it): taken as asked,
  // and the view stays centred on the figure instead of being kept inside the plate's edges
  ['const z = Math.max(1, compact ? env.zoom.x / STAGE_OVERSCALE : env.zoom.x);', 'const z = window.__filmZoom ? env.zoom.x : Math.max(1, compact ? env.zoom.x / STAGE_OVERSCALE : env.zoom.x);'],
  ['const X = clamp(env.cx.x, hw, VB.w - hw);', 'const X = window.__filmZoom && z < 1 ? env.cx.x : clamp(env.cx.x, hw, VB.w - hw);'],
  ['const Y = clamp(env.cy.x, hh, VB.h - hh + COMPOSE_MAX);', 'const Y = window.__filmZoom && z < 1 ? env.cy.x : clamp(env.cy.x, hh, VB.h - hh + COMPOSE_MAX);'],
];
// --fit cover: the plate's frame, padding and corner marks go, the frame takes the plate's own flat colour (the director
// copies it) and the director sizes and places the stage in pixels, so its canvases draw sharp at that size
const COVER_CSS = '.fit-cover .iso-plate{padding:0!important;box-shadow:none!important;position:static!important}.fit-cover .a3-stage{width:100%!important;margin:0!important}'
  + '.fit-cover .iso-page{position:fixed!important;margin:0!important;padding:0!important}';
const FILM_CSS = '.a3-figcaption,.a3-legend,.iso-plate-corners{display:none!important}html,body{background:#000!important;overflow:hidden!important}'
  + '.iso-page{width:min(100vw,100vh * 1.5)!important;margin:0 auto!important;padding:0!important}.iso-page>.iso-figure{display:block!important;margin:0!important}';
const DUSK_CSS = 'html{filter:sepia(.28) saturate(1.3) brightness(1.15) hue-rotate(-12deg)}';

// the rules for one set of settings, shared by make and by film.set() in the page (sent as text: no outside names)
export function resolve(o) {
  const SHOT = { gate: 1, taxi: 1, takeoff: 1, climb: 1, cabin: 1, orbit: 1 };
  const no = m => { throw Error(m) };
  const oneOf = (k, list) => { if (o[k] !== undefined && o[k] !== 'auto' && list.indexOf(o[k]) < 0) no(`--${k} must be ${list.join(' or ')}, not "${o[k]}"`) };
  oneOf('doors', ['open', 'closed']); oneOf('gear', ['up', 'down']); oneOf('lights', ['on', 'off']); oneOf('time', ['day', 'dusk', 'night']); oneOf('fit', ['cover', 'contain']);
  const shot = o.shot === undefined ? 'takeoff' : String(o.shot);
  let custom = null;
  if (!SHOT[shot]) {
    const c = shot.split('>').map(p => p.split(',').map(Number));
    if (c.length !== 2 || c.some(p => p.length !== 3 || p.some(n => !isFinite(n)))) no(`--shot must be gate, taxi, takeoff, climb, cabin, orbit or "x,y,z>lx,ly,lz", not "${shot}"`);
    const dx = c[0][0] - c[1][0], dz = c[0][2] - c[1][2], d = Math.hypot(dx, dz, c[0][1] - c[1][1]);
    if (d < 1) no('--shot: the camera and the point it looks at must be at least 1 m apart');
    custom = { bearing: Math.round(Math.atan2(dx, dz) * 1800 / Math.PI) / 10, zoom: Math.round(Math.min(6, Math.max(1, 120 / d)) * 100) / 100 };
  }
  const moving = shot === 'taxi' || shot === 'takeoff' || shot === 'climb';
  if (o.doors === 'open' && moving) no('--doors open: the doors open only at the stand (shots gate, cabin, orbit or a custom camera)');
  if (o.gear === 'up' && shot !== 'climb') no('--gear up: the gear goes up only in the air (shot climb)');
  return { shot, custom, moving, doors: o.doors || 'auto', gear: o.gear || 'auto', lights: o.lights || 'auto', time: o.time || 'night', fit: o.fit || 'cover' };
}

// the director: runs inside the A380 page before its own scripts (sent as text: no outside names). It moves the page
// to the shot's start (W.__film.started), then steers the camera, doors, gear and lights every frame of the shot.
export function director(W, cfg) {
  const D = W.__film = { started: false, startFrame: 0, error: null };
  const P = cfg.plan, S = cfg.set;
  if (!cfg.live) { const st = W.setTimeout; W.setTimeout = function (fn, ms) { if (+ms === 30000) return 0; return st.apply(W, arguments) } } // the 30 s idle return to the tour
  const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  const key = k => { const s = W.document.querySelector('.a3-stage'); if (s) s.dispatchEvent(new W.KeyboardEvent('keydown', { key: k, bubbles: true })) };
  const frame = () => (W.__scene ? W.__scene.frame : 0);
  const SW = ['nav', 'beacon', 'strobe', 'logo', 'landing', 'taxi', 'takeoff', 'runwayTurnoff'];
  const pressed = {}, last = {};
  let step = 0, mark = 0, b0 = 0, presses = 0;
  const lights = A => { // one switch a frame, at most 4 presses each (a rule can hold a light dark: it is not fought)
    if (S.lights === 'auto') return;
    for (const sw of SW) {
      const v = A.state.switches && A.state.switches[sw], on = !!v && v !== 'off';
      if (on === (S.lights === 'on') || (pressed[sw] || 0) >= 4 || frame() - (last[sw] || -99) < 6) continue;
      pressed[sw] = (pressed[sw] || 0) + 1; last[sw] = frame(); A.actions.light(sw); return;
    }
  };
  const doorsAre = (A, open) => { const d = Object.values(A.state.doors || {}); return d.length && d.every(x => open ? x > 0.999 : x < 0.001) };
  const camera = (A, s) => {
    if (cfg.live) return;
    const x = ease(s / cfg.seconds);
    if (P.inspect) { A.pv.turn = A.F.turnOfBearing(b0 + P.sway * Math.sin(2 * Math.PI * s / Math.max(cfg.seconds, 4))); return }
    const b = b0 + (P.b1 - P.b0) * (P.linear ? s / cfg.seconds : x), z = P.z0 + (P.z1 - P.z0) * x;
    const turn = A.F.turnOfBearing(b);
    W.__filmTurn = turn; W.__filmZoom = z;
    if (A.pv.mode === 'hold') A.pv.turn = turn;
  };
  const start = A => {
    if (S.gear === 'down' && P.phase === 'CLIMB') key('g'); // the lever down: the gear comes back down in the shot
    D.started = true; D.startFrame = frame(); camera(A, 0);
  };
  let framed = false;
  const place = () => { // --fit cover: the stage at its size and place, the frame in the plate's own colour
    const page = W.document.querySelector('.iso-page'), plate = W.document.querySelector('.iso-plate');
    if (!P.frame || !page || !plate) return framed = !P.frame;
    W.document.documentElement.classList.add('fit-cover');
    for (const k of ['left', 'top', 'width']) page.style.setProperty(k, P.frame[k] + 'px', 'important');
    const bg = W.getComputedStyle(plate).backgroundColor;
    for (const e of [W.document.documentElement, W.document.body]) e.style.setProperty('background', bg, 'important');
    framed = true;
  };
  const tick = () => {
    W.requestAnimationFrame(tick);
    if (!framed && !cfg.live) place();
    const A = W.__a380;
    if (!A || !A.state || !A.F) return;
    if (D.started) { lights(A); return camera(A, (frame() - D.startFrame) / cfg.fps) }
    if (cfg.live) { D.started = true; D.startFrame = frame(); return }
    if (frame() > cfg.fps * 90) { D.error = 'the A380 page did not reach the shot\'s start in 90 s of page time'; D.started = true; return }
    lights(A);
    if (step === 0) { if (frame() >= cfg.fps * 8) step = 1; return } // the WebGL lights compile over the first seconds
    if (P.mode === 'hold') {
      if (step === 1) { key('ArrowLeft'); step = 2; mark = frame(); b0 = P.b0 || 0; return } // any input holds the tour
      if (step === 2) { // the doors, pressed until they are as asked (they take a few seconds to swing)
        if (S.doors !== 'auto' && !doorsAre(A, S.doors === 'open')) {
          if (frame() - mark >= cfg.fps * 4) { if (presses >= 3) { D.error = 'the doors did not reach "' + S.doors + '"'; step = 3; return } key('d'); presses++; mark = frame() }
          return;
        }
        step = 3; mark = frame();
        if (P.inspect) { A.inspect.step(0, P.inspect); b0 = (A.inspect.views.find(v => v.id === P.inspect) || { bearing: 0 }).bearing }
        return;
      }
      if (step === 3) { camera(A, 0); if (frame() - mark >= cfg.fps * (P.inspect ? 4 : 1)) start(A); return } // the Inspect zoom eases in
    } else {
      if (step === 1) { key(P.key); step = 2; return } // the page's own seek: any later phase in about 3 s
      if (step === 2) { if (!A.pv.seek && A.state.phase === P.phase) { key('Escape'); step = 3 } return } // back to the tour from there
      if (step === 3) {
        if (A.pv.tourT >= P.T0) { b0 = A.F.tourBearing(P.T0) + P.b0; start(A) }
      }
    }
  };
  W.requestAnimationFrame(tick);
  return D;
}

// ---------- the film page ----------
const esc = s => s.replace(/<\//g, '<\\/').replace(/<!--/g, '<\\!--');
export function params(o, r) {
  return [
    { name: 'shot', label: 'Shot: a directed move on the departure, or "x,y,z>lx,ly,lz"', type: 'choice', options: Object.keys(SHOTS), value: r.shot, live: true },
    { name: 'doors', label: 'Doors (auto: as the departure has them)', type: 'choice', options: ['auto', 'open', 'closed'], value: r.doors, live: true },
    { name: 'gear', label: 'Gear (auto: as the departure has it)', type: 'choice', options: ['auto', 'up', 'down'], value: r.gear, live: true },
    { name: 'lights', label: 'Exterior lights (auto: as the departure has them)', type: 'choice', options: ['auto', 'on', 'off'], value: r.lights, live: true },
    { name: 'fit', label: 'Framing: cover fills the frame (no bars), contain shows the whole plate', type: 'choice', options: ['cover', 'contain'], value: r.fit, live: true },
    { name: 'time', label:'Time of day (day is the light page; a new make changes it)', type: 'choice', options: ['day', 'dusk', 'night'], value: r.time, live: false },
  ];
}
// the shot's plan for a w x h frame (sent as text: it reads PLAN from the film page). --fit cover sizes the stage
// (aspect SA) so the aircraft spans a0 of the frame's width at the start (FX: the most of the stage's width the aircraft
// takes at zoom 1, at any bearing) and sets the zoom to reach a1 at the end; the stage is made smaller if the aircraft
// (FX wide, FY high at zoom 1, pushed in) would come within 5% of the frame's edge
export function planFor(r, w, h, live) {
  const SA = 1.411, FX = 0.7, FY = 0.6, ROOM = 0.9; // FX, FY measured on the take-off and gate shots
  const p = r.custom ? { mode: 'hold', b0: r.custom.bearing, b1: r.custom.bearing, z0: r.custom.zoom, z1: r.custom.zoom, a0: 0.6, a1: 0.6, zk: r.custom.zoom } : Object.assign({}, PLAN[r.shot]);
  if (r.shot === 'climb' && r.gear === 'down') p.T0 = 89; // the gear is up by then; the lever brings it down in the shot
  if (live || r.fit !== 'cover' || !w || !h) return p;
  // the stage always covers the frame (the page draws nothing outside its stage); the aircraft's size is the page's zoom
  const sw = Math.round(Math.max(w, h * SA));
  if (!p.inspect) {
    const z = a => a * w / (FX * sw), zk = p.zk || 1; // a custom camera's own zoom goes on top: it may come in close on purpose
    const most = Math.max(z(p.a0), z(p.a1)), fit = Math.min(1, ROOM * w / (FX * most * sw), ROOM * h * SA / (FY * most * sw));
    p.z0 = zk * z(p.a0) * fit; p.z1 = zk * z(p.a1) * fit;
  }
  p.frame = { width: sw, left: Math.round((w - sw) / 2), top: Math.round((h - sw / SA) / 2) };
  return p;
}
export function filmPage(srcdoc, { w, h, seconds, live, r }) {
  const size = live ? 'width:100vw;height:100vh' : `width:${w}px;height:${h}px`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>A380 film</title>
<style>html,body{margin:0;background:#000;overflow:hidden}iframe{position:fixed;left:0;top:0;${size};border:0;display:block}</style></head><body>
<script>
// made by airliner.mjs: the A380 page runs in the iframe on a virtual clock; the director in it walks the departure to the
// shot's start, and draw(t) steps the clock to that start + t. A jump back starts the iframe over (exact, replayed).
const SRC = ${esc(JSON.stringify(srcdoc))};
const FPS = ${FPS}, LIVE = ${live}, SECONDS = ${seconds};
const resolve = ${resolve.toString()};
const PLAN = ${JSON.stringify(PLAN)}, FW = ${w}, FH = ${h};
const planFor = ${planFor.toString()};
let opt = ${JSON.stringify(r)};
const PARAMS = ${JSON.stringify(params({}, r))};
window.__filmOpt = { fps: FPS, seconds: SECONDS, live: LIVE, set: opt, plan: planFor(opt, FW, FH, LIVE) };
let fr = null, chain = Promise.resolve(), lastT = 0, START = 0;
const scene = () => fr.contentWindow.__scene;
const boot = () => new Promise((res, rej) => {
  if (fr) fr.remove();
  fr = document.createElement('iframe'); fr.setAttribute('scrolling', 'no');
  fr.onload = async () => {
    try {
      const W = fr.contentWindow; if (!W.__scene || !W.__film) throw Error('the A380 page did not run the clock and the director');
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
// set({ shot, doors, gear, lights }): all live; the departure starts again with them and the current t is drawn again
const set = (p = {}) => {
  const o = Object.assign({}, opt);
  for (const [k, v] of Object.entries(p)) {
    if (k === 'time') { if (v !== opt.time) throw Error('time is not live: the day and night pages are different builds, so make the film again with --time ' + v); continue }
    if (!['shot', 'doors', 'gear', 'lights', 'fit'].includes(k)) throw Error('unknown setting ' + k + ' (it takes shot, doors, gear, lights, fit)');
    o[k] = v;
  }
  const r = resolve(o); opt = r;
  window.__filmOpt = Object.assign({}, window.__filmOpt, { set: r, plan: planFor(r, FW, FH, LIVE) });
  for (const q of PARAMS) q.value = r[q.name];
  return (chain = chain.then(boot)).then(() => draw(lastT));
};
window.film = { seconds: SECONDS, fps: FPS, live: LIVE, params: PARAMS, set, draw, get page() { return fr && fr.contentWindow } };
window.film.ready = boot().then(() => draw(0));
</script></body></html>`;
}

export function page(time) {
  const file = path.join(VENDOR, time === 'day' ? 'a380-light.html' : 'a380.html');
  if (!fs.existsSync(file)) fail(`the A380 page is not in this copy of Odysseus (${path.basename(file)}; installed plugins leave it out): get the full repo: git clone https://github.com/shihaanhussain/odysseus`);
  let src = fs.readFileSync(file, 'utf8');
  for (const [a, b] of PATCHES) {
    const n = src.split(a).length - 1;
    if (n !== 1) fail(`the bundled A380 page has changed: "${a}" is there ${n} times, not once (airliner.mjs knows the page at entity/pla.ne 2d85c04)`);
    src = src.replace(a, () => b);
  }
  return src;
}

export function make(a) {
  if (!a.out) fail('make needs --out <folder>');
  if (a._.length) fail(`make takes no names, not "${a._.join(' ')}"`);
  const live = a.interactive === undefined ? false : a.interactive === 'yes' ? true : a.interactive === 'no' ? false : fail(`--interactive must be yes or no, not "${a.interactive}"`);
  let r; try { r = resolve({ shot: a.shot, doors: a.doors, gear: a.gear, lights: a.lights, time: a.time, fit: a.fit }) } catch (e) { fail(e.message) }
  const seconds = a.seconds === undefined ? 10 : +a.seconds;
  if (!Number.isFinite(seconds) || seconds < 0.5 || seconds > 600) fail(`--seconds must be a number from 0.5 to 600, not "${a.seconds}"`);
  const size = a.size || '1920x1080', sm = size.match(/^(\d{2,5})x(\d{2,5})$/);
  if (!sm) fail(`--size must look like 1920x1080, not "${size}"`);
  const [w, h] = [+sm[1], +sm[2]];
  let src = page(r.time);
  const css = (live ? '' : FILM_CSS + COVER_CSS) + (r.time === 'dusk' ? DUSK_CSS : '');
  // the director goes after the clock (buildPage puts that first in <head>) and before the page's own module script
  const dir = `<style>${css}</style><script>(${director.toString()})(window, window.parent.__filmOpt);</script>`;
  src = src.replace(/<\/head>/i, () => dir + '</head>');
  const { html } = buildPage(src, { seed: 1, fps: FPS, hide: '', camera: null, live });
  fs.mkdirSync(a.out, { recursive: true });
  const out = path.join(a.out, 'film.html');
  fs.writeFileSync(out, filmPage(html, { w, h, seconds, live, r }));
  const what = (r.custom ? `custom camera: bearing ${r.custom.bearing}, zoom ${r.custom.zoom}` : r.shot) + (r.fit === 'contain' ? ', contain' : '');
  console.log(`wrote ${out} (${w}x${h}, ${seconds} s at ${FPS} fps, shot ${what}, ${r.time}${live ? ', interactive: real clock, own legend' : ''})`);
  console.log(`render: node scripts/render.mjs "${out}" "${path.join(a.out, 'a380.mp4')}" --fps ${FPS} --shape ${w}x${h}`);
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
    for (const t of ['night', 'day']) { let ok = true; try { page(t) } catch { ok = false } T(`the bundled ${t} page has every patch point exactly once`, ok) }
    const f = quiet(() => make({ _: [], out: path.join(dir, 'a'), seconds: '3', size: '640x360', shot: 'gate' }));
    const h = fs.readFileSync(f, 'utf8');
    T('the film page has the contract (seconds, ready, draw, params, set)', /window\.film = \{ seconds: SECONDS/.test(h) && /window\.film\.ready = boot\(\)/.test(h) && /params: PARAMS, set, draw/.test(h));
    const p = JSON.parse(h.match(/const PARAMS = (\[.*\]);/)[1]);
    T('params: shot, doors, gear, lights, fit, time, each with a type, a label and a value from its options', p.map(x => x.name).join() === 'shot,doors,gear,lights,fit,time' && p.every(x => x.label && ['number', 'choice', 'color', 'bool', 'text'].includes(x.type) && x.options.includes(x.value) && typeof x.live === 'boolean'));
    T('the clock, the director and the film CSS are in the page, the light page for day', /__scene/.test(h) && /__filmTurn/.test(h) && /a3-legend/.test(h) && page('day') !== page('night'));
    let all = true;
    for (const s of [...Object.keys(SHOTS), '60,20,-40>0,5,0']) { try { const r = resolve({ shot: s }); const pl = planFor(r); if (!(pl.mode && (pl.inspect || Number.isFinite(pl.b0)))) all = false } catch { all = false } }
    T('every shot resolves to a plan (six named shots and a custom camera)', all);
    const c = resolve({ shot: '0,10,-120>0,0,0' }).custom;
    T('a custom camera 120 m behind gives bearing 180, zoom 1', c.bearing === 180 && c.zoom === 1);
    const { spawnSync } = await import('node:child_process');
    const me = fileURLToPath(import.meta.url);
    const refused = (args, want) => { const q = spawnSync(process.execPath, [me, ...args], { encoding: 'utf8' }); const t = (q.stdout + q.stderr).trim(); return q.status !== 0 && !t.includes('\n') && want.test(t) };
    T('a bad --shot is refused in one line', refused(['make', '--out', dir, '--shot', 'loop'], /^airliner: --shot must be gate/));
    T('doors open on the take-off is refused in one line', refused(['make', '--out', dir, '--shot', 'takeoff', '--doors', 'open'], /^airliner: --doors open: the doors open only at the stand/));
    T('gear up at the gate is refused in one line', refused(['make', '--out', dir, '--shot', 'gate', '--gear', 'up'], /^airliner: --gear up: the gear goes up only in the air/));
    T('a bad --time is refused in one line', refused(['make', '--out', dir, '--time', 'noon'], /^airliner: --time must be day or dusk or night, not "noon"$/));
    T('an unknown flag is refused in one line', refused(['make', '--out', dir, '--zoom', '2'], /^airliner: unknown flag --zoom/));
    if (a['no-browser']) { console.log('skip  browser part (--no-browser)'); return }
    const { open } = await import('./browser.mjs');
    let b;
    try { b = await open(pathToFileURL(f).href, 640, 360) } catch (e) { console.log('skip  browser part: ' + e.message.split('\n')[0]); return }
    try {
      const shot = async t => { await b.run(`Promise.resolve(film.draw(${t})).then(paint)`); return (await b.shot()).toString('base64') };
      // the aircraft's state must match exactly; the GPU's own rounding can move a few pixels by a level between two
      // runs, so the frame must match to within 1% of pixels changing by more than 8 levels
      const differ = (x, y) => b.run(`(async () => { const L = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + s });
        const [p, q] = await Promise.all([L(${JSON.stringify(x)}), L(${JSON.stringify(y)})]); const c = document.createElement('canvas'); c.width = p.width; c.height = p.height;
        const g = c.getContext('2d'); g.drawImage(p, 0, 0); const A = g.getImageData(0, 0, c.width, c.height).data; g.drawImage(q, 0, 0); const B = g.getImageData(0, 0, c.width, c.height).data;
        let n = 0; for (let k = 0; k < A.length; k += 4) if (Math.max(Math.abs(A[k] - B[k]), Math.abs(A[k + 1] - B[k + 1]), Math.abs(A[k + 2] - B[k + 2])) > 8) n++; return n / (A.length / 4) })()`);
      const state = () => b.run('(A => JSON.stringify([A.state.phase, A.state.phaseTime, A.state.clock, A.state.doors, A.pv.turn, A.pv.mode]))(film.page.__a380)');
      const s3 = await shot(3), st3 = await state(), s1 = await shot(1), again = await shot(3), st3b = await state();
      const d = await differ(s3, again);
      T(`browser: t = 3 drawn twice with a jump back between gives the same state and frame (${(d * 100).toFixed(3)}% of pixels off)`, st3 === st3b && d < 0.01);
      T('browser: the camera moves (t = 1 and t = 3 differ)', (await differ(s1, s3)) > 0.001);
      T('browser: the page threw no errors', b.errors.length === 0);
      // --fit cover: the figure (aircraft and turntable: grey pixels) stays inside the frame and grows over the take-off
      const figure = x => b.run(`(async () => { const i = new Image(); await new Promise(r => { i.onload = r; i.src = 'data:image/png;base64,' + ${JSON.stringify(x)} });
        const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data, W = c.width, H = c.height, col = new Uint32Array(W), row = new Uint32Array(H);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = (y * W + x) * 4, l = (d[k] + d[k + 1] + d[k + 2]) / 3, s = Math.max(d[k], d[k + 1], d[k + 2]) - Math.min(d[k], d[k + 1], d[k + 2]); if (l > 50 && l < 170 && s < 30) { col[x]++; row[y]++ } }
        const lo = a => a.findIndex(v => v >= 3), hi = a => a.length - 1 - [...a].reverse().findIndex(v => v >= 3);
        const e = [d[0], d[1], d[2]], bars = [0, (H - 1) * W, W - 1, H * W - 1].some(p => Math.abs(d[p * 4] - e[0]) + Math.abs(d[p * 4 + 1] - e[1]) + Math.abs(d[p * 4 + 2] - e[2]) > 12) || e[0] + e[1] + e[2] < 15;
        return { l: lo(col) / W, r: hi(col) / W, t: lo(row) / H, b: hi(row) / H, w: (hi(col) - lo(col)) / W, bars } })()`);
      await b.close(); b = null;
      for (const [sw, sh] of [[640, 360], [360, 640]]) {
        const o = path.join(dir, `cover${sw}`);
        quiet(() => make({ _: [], out: o, seconds: '10', size: `${sw}x${sh}`, shot: 'takeoff' }));
        b = await open(pathToFileURL(path.join(o, 'film.html')).href, sw, sh);
        const m = []; for (const t of [0, 5, 9.9]) { await b.run(`Promise.resolve(film.draw(${t})).then(paint)`); m.push(await figure((await b.shot()).toString('base64'))) }
        const inside = m.every(q => q.l > 0.01 && q.t > 0.01 && q.r < 0.99 && q.b < 0.99);
        T(`browser: cover ${sw}x${sh}: no bars, the figure stays inside the frame and grows over the take-off (${m.map(q => Math.round(q.w * 100) + '%').join(' > ')} of the width)`, inside && m.every(q => !q.bars) && m[2].w > m[0].w * 1.25);
        await b.close(); b = null;
      }
      b = await open(pathToFileURL(f).href, 640, 360); await b.run('Promise.resolve(film.draw(1)).then(paint)');
      await b.run('film.set({ lights: "off" })');
      const sw = await b.run('JSON.stringify(film.page.__a380.state.switches)');
      T('browser: set({ lights: "off" }) turns the exterior lights off', /"nav":0/.test(sw) && /"beacon":0/.test(sw));
    } finally { if (b) await b.close() }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    console.log(bad ? `${bad} of ${n} failed` : `all ${n} passed`); process.exitCode = bad ? 1 : 0;
  }
}

// ---------- the command line ----------
const FLAGS = { make: ['out', 'shot', 'seconds', 'size', 'doors', 'gear', 'lights', 'time', 'fit', 'interactive'], test: ['no-browser'] };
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
  main().catch(e => { console.error('airliner: ' + (e instanceof Refuse ? e.message : e.message || String(e))); process.exit(1) });
