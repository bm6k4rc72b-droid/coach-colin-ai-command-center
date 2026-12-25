import './oops.js'; // plain-English errors
// Battle documentaries in 3D on real terrain: one timeline JSON (sides, units with dated waypoints, movement arrows, front
// lines, places, events and camera beats per phase) becomes a directed film page on the real elevation of the battle's
// box, which render.mjs records like any film. Free: elevation from the open Terrain Tiles via terrain.mjs, no key, no AI.
//   node scripts/battle.mjs make <battle.json> --out <folder> [--size 1920x1080] [--seconds auto|60] [--look 1941|ink|paper|night]
//                               [--zoom 12] [--flat yes]
//        writes <folder>/film.html (window.film = { seconds, ready, draw(t), params, set() }) and prints the render command.
//        Time maps battle dates to film seconds by phase weights (each phase's "seconds"), or "timing": "proportional".
//        --seconds auto adds up the phases (8 s each where a phase gives none). draw(t) depends on t alone: the camera is
//        directed, units glide between their waypoints, arrows grow along their paths, fronts cross-fade, events mark
//        their places, and labels are plain type set in the world (they fade before an edge, never clipped).
//        --flat yes uses flat land instead of fetching elevation (no network); ODYSSEUS_TERRAIN_TILES works as in terrain.mjs.
//        As an interactive page: film.params lists phase (jump to it), look, labels, free camera (drag to orbit, wheel to
//        zoom, off the director's track) and seconds (set when made); film.set({...}) changes them and redraws.
//   node scripts/battle.mjs example hk1941 --out battle.json
//        converts the bundled Hong Kong 1941 example (vendor/battle-hk1941/data.js) into a battle.json, credited inside.
//   node scripts/battle.mjs check <battle.json>          one plain line per fault (dates in order, units inside the box,
//                                                        arrows name real units, camera beats cover the film, events at known places)
//   node scripts/battle.mjs test                         self-check (no network, no browser, no ffmpeg)
//
// Built from: keithligh/battle-of-hong-kong-1941 (MIT), its director, entities, terrain and timeline, generalised; the example
// bundled at vendor/battle-hk1941
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath, pathToFileURL } from 'url';
import { threePath, findThree, THREE_MISSING } from './three-path.mjs';
import { realLand, metresPerPixel, worldPixel } from './terrain.mjs';

class Refuse extends Error { constructor(m, exit = 1) { super(m); this.exit = exit } }
const fail = (m, exit) => { throw new Refuse(m, exit) };
const here = path.dirname(fileURLToPath(import.meta.url));
export const THREE_FILE = threePath();
export const HK_DIR = path.join(here, '..', 'vendor', 'battle-hk1941');
const HK_SHA = '8d5089c8f863c427836be110f815f79a399592e8';
const TERRAIN_CREDIT = 'Elevation: Terrain Tiles on AWS (Mapzen, USGS, NASA SRTM and others)';
export const MOVES = ['hold', 'push', 'pull', 'orbit', 'track'];
export const LOOKS = {
  1941: { sky: '#b8ad97', sea: [104, 116, 116], deep: [78, 92, 96], land: [[0, [188, 172, 134]], [250, [160, 146, 108]], [600, [130, 116, 88]], [1000, [108, 96, 76]]], shade: 0.62, contour: 0, coast: [70, 60, 46], text: '#1f1a12', halo: 'rgba(232,222,198,0.88)', front: '#3a2e20', grain: 0.07, vignette: 0.5, filter: 'sepia(0.28) saturate(0.78) contrast(1.04)', font: 'Georgia, "Times New Roman", serif' },
  ink: { sky: '#f2eee4', sea: [224, 229, 228], deep: [206, 214, 214], land: [[0, [247, 243, 233]], [1000, [236, 230, 216]]], shade: 0.32, contour: 50, contourInk: [70, 64, 56], coast: [30, 28, 24], text: '#191816', halo: 'rgba(247,243,233,0.92)', front: '#191816', grain: 0.025, vignette: 0.18, filter: '', font: '"Segoe UI", "Helvetica Neue", Arial, sans-serif' },
  paper: { sky: '#e8e0cc', sea: [168, 196, 204], deep: [130, 166, 182], land: [[0, [176, 196, 150]], [150, [206, 204, 160]], [400, [202, 176, 130]], [800, [166, 132, 100]]], shade: 0.5, contour: 100, contourInk: [120, 96, 70], coast: [70, 92, 104], text: '#2a2218', halo: 'rgba(240,233,214,0.9)', front: '#5a2a1a', grain: 0.03, vignette: 0.25, filter: '', font: 'Georgia, "Times New Roman", serif' },
  night: { sky: '#0a111d', sea: [10, 18, 30], deep: [6, 12, 22], land: [[0, [30, 38, 46]], [900, [62, 68, 76]]], shade: 0.7, contour: 0, coast: [70, 90, 110], text: '#e8ecf2', halo: 'rgba(6,10,18,0.85)', front: '#e0d8c4', grain: 0.035, vignette: 0.45, filter: '', font: '"Segoe UI", "Helvetica Neue", Arial, sans-serif' },
};

// ---------- dates ----------
// "1941-12-08", "1941-12-08T21:38" or with seconds; read as given (UTC), so a file means the same everywhere
export function toMs(s) {
  const m = /^(-?\d{1,6})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d))?)?Z?$/.exec(String(s ?? '').trim());
  if (!m) return NaN;
  const d = new Date(0); d.setUTCFullYear(+m[1], +m[2] - 1, +m[3]); d.setUTCHours(+(m[4] || 0), +(m[5] || 0), +(m[6] || 0), 0);
  return +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31 ? d.getTime() : NaN;
}
export const fmtDate = ms => { const d = new Date(ms), p = n => String(n).padStart(2, '0'), y = d.getUTCFullYear(); return `${y < 0 ? '-' : ''}${String(Math.abs(y)).padStart(4, '0')}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}${d.getUTCHours() || d.getUTCMinutes() ? `T${p(d.getUTCHours())}:${p(d.getUTCMinutes())}` : ''}` };

// ---------- check ----------
// Every fault in one plain line. Returns { faults, N } where N is the battle with dates as numbers, ready for the core.
export function validate(b) {
  const F = [], say = m => F.push(m);
  if (!b || typeof b !== 'object' || Array.isArray(b)) return { faults: ['the file is not a battle: it must be one JSON object (see node scripts/battle.mjs example hk1941)'] };
  const pt = a => Array.isArray(a) && a.length === 2 && a.every(Number.isFinite);
  const bb = b.bbox;
  if (!(Array.isArray(bb) && bb.length === 4 && bb.every(Number.isFinite) && bb[0] < bb[2] && bb[1] < bb[3] && bb[1] > -85 && bb[3] < 85 && bb[0] >= -180 && bb[2] <= 180))
    say('bbox must be [west, south, east, north] in degrees, west < east and south < north, latitudes within 85');
  const inBox = a => !bb || !pt(a) || (a[0] >= bb[0] && a[0] <= bb[2] && a[1] >= bb[1] && a[1] <= bb[3]);
  const box = Array.isArray(bb) ? `${bb[0]},${bb[1]} to ${bb[2]},${bb[3]}` : '';
  const date = (v, where) => { const ms = toMs(v); if (!Number.isFinite(ms)) say(`${where} has no readable date ("${v ?? ''}"): write 1941-12-08 or 1941-12-08T21:38`); return ms };
  const arr = (k, need = true) => { const v = b[k]; if (v === undefined && !need) return []; if (!Array.isArray(v) || (need && !v.length)) { say(`"${k}" must be a list${need ? ' with at least one entry' : ''}`); return [] } return v };
  const sides = arr('sides'), sideIds = new Set();
  sides.forEach((s, i) => { if (!s || !s.id) return say(`side ${i + 1} has no id`); if (sideIds.has(s.id)) say(`side "${s.id}" is listed twice`); sideIds.add(s.id); if (!/^#[0-9a-f]{6}$/i.test(s.colour || '')) say(`side "${s.id}" needs a colour like #e23b3b`) });
  const places = arr('places', false), placeNames = new Set();
  places.forEach((p, i) => { if (!p || !p.name) return say(`place ${i + 1} has no name`); placeNames.add(p.name); if (!pt(p.at)) say(`place "${p.name}" needs "at": [longitude, latitude]`); else if (!inBox(p.at)) say(`place "${p.name}" at ${p.at} is outside the bbox (${box})`) });
  const units = arr('units'), unitIds = new Set(), NU = [];
  units.forEach((u, i) => {
    if (!u || !u.id) return say(`unit ${i + 1} has no id`);
    if (unitIds.has(u.id)) say(`unit "${u.id}" is listed twice`); unitIds.add(u.id);
    if (!sideIds.has(u.side)) say(`unit "${u.id}" is on side "${u.side ?? ''}", which is not in sides`);
    if (!Array.isArray(u.path) || !u.path.length) return say(`unit "${u.id}" needs a path: a list of { date, at: [longitude, latitude] }`);
    let last = -Infinity; const path = [];
    u.path.forEach((w, k) => {
      const ms = date(w && w.date, `unit "${u.id}" waypoint ${k + 1}`);
      if (Number.isFinite(ms) && ms < last) say(`unit "${u.id}" waypoint ${k + 1} (${w.date}) comes before waypoint ${k}: its dates must be in order`);
      if (Number.isFinite(ms)) last = Math.max(last, ms);
      if (!pt(w && w.at)) say(`unit "${u.id}" waypoint ${k + 1} needs "at": [longitude, latitude]`); else if (!inBox(w.at)) say(`unit "${u.id}" waypoint ${k + 1} at ${w.at} is outside the bbox (${box})`);
      path.push({ date: ms, at: w && w.at, size: Number.isFinite(w && w.size) ? w.size : Number.isFinite(u.size) ? u.size : 0, state: (w && w.state) || 'hold' });
    });
    NU.push({ id: u.id, name: u.short || u.name || u.id, side: u.side, kind: u.kind || 'infantry', path });
  });
  const NA = [];
  arr('arrows', false).forEach((a, i) => {
    if (!a) return say(`arrow ${i + 1} is empty`);
    if (!unitIds.has(a.unit)) say(`arrow ${i + 1}${a.label ? ` ("${a.label}")` : ''} names unit "${a.unit ?? ''}", which is not in units`);
    const f = date(a.from, `arrow ${i + 1} "from"`), t = date(a.to, `arrow ${i + 1} "to"`);
    if (f > t) say(`arrow ${i + 1} grows from ${a.from} to ${a.to}: its dates must be in order`);
    if (!Array.isArray(a.path) || a.path.length < 2 || !a.path.every(pt)) say(`arrow ${i + 1} needs a path of at least two [longitude, latitude] points`);
    else a.path.forEach((p, k) => { if (!inBox(p)) say(`arrow ${i + 1} point ${k + 1} at ${p} is outside the bbox (${box})`) });
    const u = units.find(x => x && x.id === a.unit);
    NA.push({ unit: a.unit, side: u ? u.side : null, from: f, to: t, path: a.path || [], label: a.label || '', kind: a.kind || 'attack' });
  });
  const NF = []; let lastF = -Infinity;
  arr('fronts', false).forEach((f, i) => {
    const ms = date(f && f.date, `front line ${i + 1}`);
    if (ms < lastF) say(`front line ${i + 1} (${f.date}) comes before front line ${i}: their dates must be in order`); if (Number.isFinite(ms)) lastF = Math.max(lastF, ms);
    if (!f || !Array.isArray(f.path) || f.path.length < 2 || !f.path.every(pt)) say(`front line ${i + 1} needs a path of at least two [longitude, latitude] points`);
    NF.push({ date: ms, path: (f && f.path) || [] });
  });
  const NE = [];
  arr('events', false).forEach((e, i) => {
    if (!e) return say(`event ${i + 1} is empty`);
    const ms = date(e.date, `event ${i + 1}`), until = e.until === undefined ? null : date(e.until, `event ${i + 1} "until"`);
    if (until !== null && until < ms) say(`event ${i + 1} ends (${e.until}) before it starts (${e.date}): its dates must be in order`);
    if (!placeNames.has(e.place)) say(`event ${i + 1}${e.text ? ` ("${String(e.text).slice(0, 40)}")` : ''} is at "${e.place ?? ''}", which is not in places`);
    if (!e.text) say(`event ${i + 1} has no text`);
    NE.push({ date: ms, until, place: e.place, text: String(e.text || '') });
  });
  const NX = [];
  arr('fights', false).forEach((x, i) => { const a = date(x && x.from, `fight ${i + 1} "from"`), z = date(x && x.to, `fight ${i + 1} "to"`); if (!pt(x && x.at)) say(`fight ${i + 1} needs "at": [longitude, latitude]`); if (a > z) say(`fight ${i + 1}: its dates must be in order`); NX.push({ from: a, to: z, at: x && x.at, kind: (x && x.kind) || 'firefight', strength: Number.isFinite(x && x.strength) ? x.strength : 1 }) });
  // phases and their camera beats: one after another with no gap, covering the whole battle
  const phases = arr('phases'), NP = [];
  phases.forEach((p, i) => {
    if (!p) return say(`phase ${i + 1} is empty`);
    const f = date(p.from, `phase ${i + 1} "from"`), t = date(p.to, `phase ${i + 1} "to"`);
    if (f > t) say(`phase ${i + 1} runs from ${p.from} to ${p.to}: its dates must be in order`);
    if (p.seconds !== undefined && !(Number.isFinite(p.seconds) && p.seconds > 0)) say(`phase ${i + 1} "seconds" must be a number above 0`);
    const c = p.camera;
    if (!c || typeof c !== 'object') say(`phase ${i + 1} has no camera beat: give it "camera": { "target", "distance", "angle": [az, el], "move" }`);
    else {
      const tg = c.target, known = x => typeof x === 'string' && (unitIds.has(x) || placeNames.has(x));
      if (!(pt(tg) || known(tg) || (Array.isArray(tg) && tg.length && tg.every(known)))) say(`phase ${i + 1} camera target ${JSON.stringify(tg)} is not a [longitude, latitude], a place name or unit ids`);
      if (!(Number.isFinite(c.distance) && c.distance > 0)) say(`phase ${i + 1} camera distance must be in metres, above 0`);
      if (!(Array.isArray(c.angle) && c.angle.length === 2 && c.angle.every(Number.isFinite) && c.angle[1] > 0 && c.angle[1] < 90)) say(`phase ${i + 1} camera angle must be [azimuth, elevation] in degrees, elevation between 0 and 90`);
      if (!MOVES.includes(c.move || 'hold')) say(`phase ${i + 1} camera move "${c.move}" is not one of ${MOVES.join(', ')}`);
      if (c.move === 'track' && !(typeof tg === 'string' && unitIds.has(tg)) && !(Array.isArray(tg) && tg.length && tg.every(x => unitIds.has(x)))) say(`phase ${i + 1} camera tracks, so its target must be a unit id (or a list of them)`);
    }
    if (i && Number.isFinite(f) && Number.isFinite(NP[i - 1]?.to) && f !== NP[i - 1].to) say(`camera beats do not cover the whole film: phase ${i} ends ${phases[i - 1].to} but phase ${i + 1} starts ${p.from} (each phase must start where the one before ends)`);
    NP.push({ title: String(p.title || ''), from: f, to: t, weight: Number.isFinite(p.seconds) && p.seconds > 0 ? p.seconds : 8, camera: c ? { target: c.target, distance: c.distance, az: c.angle ? c.angle[0] : 0, el: c.angle ? c.angle[1] : 45, move: c.move || 'hold', rate: Number.isFinite(c.rate) ? c.rate : null } : null });
  });
  const timing = b.timing || 'phases';
  if (!['phases', 'proportional'].includes(timing)) say(`"timing" must be "phases" or "proportional"`);
  const start = b.start !== undefined ? date(b.start, '"start"') : NP[0]?.from, end = b.end !== undefined ? date(b.end, '"end"') : NP[NP.length - 1]?.to;
  if (NP.length && Number.isFinite(start) && Number.isFinite(NP[0].from) && NP[0].from > start) say(`camera beats do not cover the whole film: the battle starts ${b.start} but phase 1 starts ${phases[0].from}`);
  if (NP.length && Number.isFinite(end) && Number.isFinite(NP[NP.length - 1].to) && NP[NP.length - 1].to < end) say(`camera beats do not cover the whole film: the battle ends ${b.end} but the last phase ends ${phases[phases.length - 1].to}`);
  if (Number.isFinite(start) && Number.isFinite(end) && !(end > start)) say('the battle must end after it starts');
  if (F.length) return { faults: F };
  const span = end - start;
  return { faults: [], N: { title: String(b.title || ''), subtitle: String(b.subtitle || ''), creditLine: String(b.creditLine || ''), bbox: bb, start, end, timing, fade: span * 0.012,
    sides: sides.map(s => ({ id: s.id, name: s.name || s.id, colour: s.colour })), places: places.map(p => ({ name: p.name, at: p.at, kind: p.kind || 'place' })),
    units: NU, arrows: NA, fronts: NF, events: NE, fights: NX, phases: NP, vexag: Number.isFinite(b.terrain?.exaggeration) ? b.terrain.exaggeration : 1.5 } };
}

// ---------- the core: dates, units, arrows, camera. Pure and self-contained: it runs here in the tests and in the page ----------
export function battleCore(N, seconds) {
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, f) => a + (b - a) * f;
  const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x) };
  const ease = x => { x = clamp(x, 0, 1); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2 };
  const P = N.phases, fade = N.fade, D2R = Math.PI / 180;
  let knots;
  if (N.timing === 'proportional') knots = [[N.start, 0], [N.end, seconds]];
  else { const tot = P.reduce((s, p) => s + p.weight, 0); let acc = 0; knots = [[P[0].from, 0]]; for (const p of P) { acc += p.weight / tot * seconds; knots.push([p.to, acc]) } knots[knots.length - 1][1] = seconds }
  const dateOf = t => { if (t <= knots[0][1]) return knots[0][0]; for (let i = 1; i < knots.length; i++) { const [d0, t0] = knots[i - 1], [d1, t1] = knots[i]; if (t <= t1) return t1 > t0 ? lerp(d0, d1, (t - t0) / (t1 - t0)) : d1 } return knots[knots.length - 1][0] };
  const timeOf = d => { if (d <= knots[0][0]) return knots[0][1]; for (let i = 1; i < knots.length; i++) { const [d0, t0] = knots[i - 1], [d1, t1] = knots[i]; if (d <= d1) return d1 > d0 ? lerp(t0, t1, (d - d0) / (d1 - d0)) : t0 } return knots[knots.length - 1][1] };
  const PT = P.map((p, i) => N.timing === 'proportional' ? [timeOf(p.from), timeOf(p.to)] : [knots[i][1], knots[i + 1][1]]);
  const phaseAt = t => { let k = -1; for (let i = 0; i < P.length; i++) if (PT[i][1] > PT[i][0] && t >= PT[i][0]) k = i; if (k < 0) k = PT.findIndex(w => w[1] > w[0]); return Math.max(0, k) };
  const g = N.geo || { zoom: 12, x0: 0, y0: 0, size: 1, mpp: 1 };
  const proj = a => { const n = 256 * 2 ** g.zoom, s = Math.sin(a[1] * D2R); return [((a[0] + 180) / 360 * n - g.x0 - g.size / 2) * g.mpp, ((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n - g.y0 - g.size / 2) * g.mpp] };
  const unitById = {}; for (const u of N.units) unitById[u.id] = u;
  const placeByName = {}; for (const p of N.places) placeByName[p.name] = p;
  const GONE = { dead: 1, gone: 1, destroyed: 1, surrendered: 1 };
  // a unit's place, size and state at a date: it glides between waypoints (eased, so it sets off and halts), appears at its first
  // waypoint and, if its last waypoint says dead or gone, fades out after it
  const unitAt = (u, d) => {
    const p = u.path, A = p[0], Z = p[p.length - 1];
    let alpha = clamp((d - (A.date - fade)) / fade, 0, 1); if (GONE[Z.state] && d > Z.date) alpha *= 1 - clamp((d - Z.date) / fade, 0, 1);
    if (alpha <= 0) return null;
    let at = A.at, size = A.size, state = A.state;
    if (d >= Z.date) { at = Z.at; size = Z.size; state = Z.state }
    else if (d > A.date) for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; if (d >= a.date && d < b.date) { const f = b.date > a.date ? smooth((d - a.date) / (b.date - a.date)) : 1, l = b.date > a.date ? (d - a.date) / (b.date - a.date) : 1; at = [lerp(a.at[0], b.at[0], f), lerp(a.at[1], b.at[1], f)]; size = lerp(a.size, b.size, l); state = a.state; break } }
    return { at, xz: proj(at), size, state, alpha };
  };
  const anyAt = (u, d) => { const s = unitAt(u, d); if (s) return s.xz; const p = u.path; return proj(d < p[0].date ? p[0].at : p[p.length - 1].at) };
  // an arrow grows from 0 at "from" to 1 at "to", never shrinking, then holds and fades
  const arrowAt = (a, d) => {
    const grow = d < a.from ? 0 : a.to > a.from ? smooth((d - a.from) / (a.to - a.from)) : 1, hold = Math.max(1.5 * (a.to - a.from), 4 * fade);
    const alpha = d < a.from ? 0 : 1 - clamp((d - (a.to + hold)) / fade, 0, 1);
    return { grow, alpha };
  };
  const curves = new Map();
  const arrowCurve = a => { // the path in metres, 48 points; two points get a gentle bow to the left
    if (curves.has(a)) return curves.get(a);
    let pts = a.path.map(proj);
    if (pts.length === 2) { const [p, q] = pts, dx = q[0] - p[0], dz = q[1] - p[1]; pts = [p, [(p[0] + q[0]) / 2 - dz * 0.14, (p[1] + q[1]) / 2 + dx * 0.14], q] }
    const out = [], n = 48;
    for (let i = 0; i <= n; i++) { const f = i / n * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(f)), u = f - k, a0 = pts[Math.max(0, k - 1)], a1 = pts[k], a2 = pts[k + 1], a3 = pts[Math.min(pts.length - 1, k + 2)];
      out.push([0, 1].map(j => 0.5 * (2 * a1[j] + (-a0[j] + a2[j]) * u + (2 * a0[j] - 5 * a1[j] + 4 * a2[j] - a3[j]) * u * u + (-a0[j] + 3 * a1[j] - 3 * a2[j] + a3[j]) * u * u * u))) }
    curves.set(a, out); return out;
  };
  const frontsAt = d => { let k = -1; N.fronts.forEach((f, i) => { if (f.date <= d) k = i }); if (k < 0) return []; const m = clamp((d - N.fronts[k].date) / fade, 0, 1), out = [{ i: k, alpha: k ? m : 1 }]; if (k && m < 1) out.push({ i: k - 1, alpha: 1 - m }); return out };
  const D0 = knots[0][0], D1 = knots[knots.length - 1][0];
  const eventsAt = t => N.events.map((e, i) => { if (e.date > D1 || (e.date < D0 && (e.until === null || e.until <= D0))) return { i, alpha: 0 }; /* outside the film */ const a = timeOf(e.date), b = Math.max(a + 3, e.until !== null ? timeOf(e.until) : a + 4); return { i, alpha: clamp((t - a) / 0.5, 0, 1) * clamp((b - t) / 0.5, 0, 1) } }).filter(e => e.alpha > 0);
  const fightsAt = d => N.fights.map((x, i) => ({ i, alpha: clamp((d - x.from) / (fade * 0.5), 0, 1) * clamp((x.to - d) / (fade * 0.5), 0, 1) })).filter(x => x.alpha > 0);
  // camera: each phase's beat gives target, distance, azimuth and elevation at any t; the first seconds of a phase ease from
  // the previous beat (still moving) into this one, so position and aim never jump at an edge
  const targetXZ = (tg, d) => { if (typeof tg === 'string') return unitById[tg] ? anyAt(unitById[tg], d) : proj(placeByName[tg].at); if (typeof tg[0] === 'number') return proj(tg); let x = 0, z = 0; for (const id of tg) { const p = anyAt(unitById[id], d); x += p[0]; z += p[1] } return [x / tg.length, z / tg.length] };
  const beat = (i, t) => {
    const p = P[i], c = p.camera, [t0, t1] = PT[i], u = t1 > t0 ? (t - t0) / (t1 - t0) : 1;
    const [tx, tz] = targetXZ(c.target, c.move === 'track' ? dateOf(t) : (p.from + p.to) / 2);
    let dist = c.distance, az = c.az;
    if (c.move === 'push') dist *= 1 + 0.35 * (1 - ease(u));
    if (c.move === 'pull') dist *= 1 + 0.35 * ease(u);
    if (c.move === 'orbit') az += (c.rate ?? 1.5) * (t - t0);
    if (c.move === 'track') az += (c.rate ?? 0.6) * (t - t0);
    // close shots look down at least 38 degrees, so the near ground (smooth at the data's resolution) stays out of the frame;
    // the lift fades in with closeness, so it is as smooth as the distance itself
    const span = N.geo ? N.geo.size * N.geo.mpp : 50000, near = 1 - smooth01((dist / span - 0.10) / 0.12);
    return { tx, tz, dist, az, el: c.el + Math.max(0, 38 - c.el) * near };
  };
  function smooth01(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x) }
  // the move into phase i: from the phase before (j). A long move across the map takes longer and rises on the way, like a
  // camera that pulls up, travels and settles, so the land never streaks past
  const prevOf = i => { let j = i - 1; while (j >= 0 && !(PT[j][1] > PT[j][0])) j--; return j };
  const moves = P.map((p, i) => {
    const j = prevOf(i), len = PT[i][1] - PT[i][0]; if (j < 0) return { j, B: 0, lift: 0 };
    const a = beat(j, PT[i][0]), b = beat(i, PT[i][0]), travel = Math.hypot(a.tx - b.tx, a.tz - b.tz) / Math.sqrt(a.dist * b.dist), turn = Math.abs(((b.az - a.az) % 360 + 540) % 360 - 180);
    return { j, B: Math.min(0.6 * len, 2.4 * Math.max(1, Math.sqrt(1 + travel), Math.sqrt(turn / 40))), lift: 0.55 * Math.min(2.5, travel) };
  });
  const blendOf = i => moves[i].B;
  const params = t => {
    const i = phaseAt(t), b = beat(i, t), t0 = PT[i][0], { j, B, lift } = moves[i];
    if (j < 0 || t - t0 >= B) return b;
    const a = beat(j, t), e = smooth((t - t0) / B), daz = ((b.az - a.az) % 360 + 540) % 360 - 180;
    return { tx: lerp(a.tx, b.tx, e), tz: lerp(a.tz, b.tz, e), dist: Math.exp(lerp(Math.log(a.dist), Math.log(b.dist), e)) * (1 + lift * Math.sin(Math.PI * e)), az: a.az + daz * e, el: lerp(a.el, b.el, e) };
  };
  // view: the interactive free camera adds turns and zoom on top of the director's beat (all zero in a rendered film)
  const camera = (t, ground, view) => {
    const q = params(t), v = view && view.free ? view : null;
    const dist = q.dist * (v ? Math.exp(-(v.zoom || 0)) : 1), az = (q.az + (v ? v.az || 0 : 0)) * D2R, el = clamp(q.el + (v ? v.el || 0 : 0), 5, 89) * D2R;
    const ty = Math.max(0, ground(q.tx, q.tz));
    const pos = [q.tx + Math.sin(az) * Math.cos(el) * dist, ty + Math.sin(el) * dist, q.tz + Math.cos(az) * Math.cos(el) * dist];
    pos[1] = Math.max(pos[1], Math.max(0, ground(pos[0], pos[2])) + dist * 0.05);
    return { pos, target: [q.tx, ty, q.tz], dist };
  };
  const focusAt = t => { const tg = P[phaseAt(t)].camera.target; return new Set((Array.isArray(tg) ? tg : [tg]).filter(x => typeof x === 'string' && unitById[x])) };
  return { seconds, knots, PT, dateOf, timeOf, phaseAt, proj, unitAt, arrowAt, arrowCurve, frontsAt, eventsAt, fightsAt, camera, params, focusAt, blendOf };
}

// ---------- the interactive settings: pure, so the tests can run them without a browser ----------
export function filmParams(N, look, seconds) {
  return [
    { name: 'phase', label: 'Jump to phase', type: 'choice', options: N.phases.map((p, i) => `${i + 1}. ${p.title || 'phase ' + (i + 1)}`), value: `1. ${N.phases[0].title || 'phase 1'}`, live: true },
    { name: 'look', label: 'Look', type: 'choice', options: Object.keys(LOOKS), value: look, live: true },
    { name: 'labels', label: 'Labels', type: 'bool', value: true, live: true },
    { name: 'free', label: 'Free camera (drag to orbit, wheel to zoom)', type: 'bool', value: false, live: true },
    { name: 'seconds', label: 'Length in seconds (set when made)', type: 'number', min: 5, max: 3600, step: 1, value: seconds, live: false },
  ];
}
// applies a set() call to the page state; returns the new state and what changed. phase moves t to that phase's start.
export function applySet(state, values, core, params) {
  const s = { ...state, view: { ...state.view } }, changed = [];
  for (const [k, v] of Object.entries(values || {})) {
    const p = params.find(x => x.name === k);
    if (!p || !p.live) continue;
    if (k === 'phase') { const i = typeof v === 'number' ? v - 1 : p.options.indexOf(v); if (i >= 0 && i < core.PT.length) { s.t = core.PT[i][0] + 1e-6; s.phase = p.options[i]; changed.push(k) } }
    else if (k === 'look') { if (p.options.includes(v) && v !== s.look) { s.look = v; changed.push(k) } }
    else if (k === 'labels') { if (!!v !== s.labels) { s.labels = !!v; changed.push(k) } }
    else if (k === 'free') { if (!!v !== s.view.free) { s.view.free = !!v; if (!v) { s.view.az = 0; s.view.el = 0; s.view.zoom = 0 } changed.push(k) } }
  }
  return { state: s, changed };
}

// ---------- the page runtime (runs in the browser; written as a function so it is checked like the rest) ----------
function pageMain(THREE, C, core, applySet, LOOKS) {
  const W = C.w, H = C.h, N = C.N, land = C.land, S = land.S, G = land.G, cell = S / G;
  const state = { t: 0, look: C.look, labels: true, phase: null, view: { free: false, az: 0, el: 0, zoom: 0 } };
  const canvas = document.getElementById('c'), ov = document.getElementById('o'), g2 = ov.getContext('2d');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, W / H, 30, 900000);
  scene.fog = new THREE.Fog(0xffffff, 1, 2);
  const raw = atob(land.b64), bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  const dv = new DataView(bytes.buffer), hm = new Float32Array(G * G); for (let i = 0; i < G * G; i++) hm[i] = dv.getInt16(i * 2, true);
  const hAt = (x, z) => { const fx = Math.min(G - 1, Math.max(0, (x + S / 2) / cell - 0.5)), fz = Math.min(G - 1, Math.max(0, (z + S / 2) / cell - 0.5)), x0 = Math.floor(fx), z0 = Math.floor(fz), x1 = Math.min(G - 1, x0 + 1), z1 = Math.min(G - 1, z0 + 1), u = fx - x0, v = fz - z0;
    return (hm[z0 * G + x0] * (1 - u) + hm[z0 * G + x1] * u) * (1 - v) + (hm[z1 * G + x0] * (1 - u) + hm[z1 * G + x1] * u) * v };
  const ground = (x, z) => Math.max(0, hAt(x, z)) * N.vexag;
  // the ground: shaded and tinted per look on a canvas, draped over the heights
  const M = Math.min(G, 640), geo = new THREE.PlaneGeometry(S, S, M - 1, M - 1); geo.rotateX(-Math.PI / 2);
  { const pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) pos.setY(i, ground(pos.getX(i), pos.getZ(i))); geo.computeVertexNormals() }
  const T = Math.min(4096, G * 2), /* fine enough that close shots of the action stay sharp */ tex = document.createElement('canvas'); tex.width = tex.height = T;
  const groundTex = new THREE.CanvasTexture(tex); groundTex.colorSpace = THREE.SRGBColorSpace; groundTex.anisotropy = 8;
  const terrain = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: groundTex })); scene.add(terrain);
  const base = new THREE.Mesh(new THREE.PlaneGeometry(S * 8, S * 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff })); base.position.y = -4; scene.add(base);
  const paintGround = L => {
    const c = tex.getContext('2d'), img = c.createImageData(T, T), d = img.data, hh = new Float32Array(T * T), px = S / T;
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) hh[y * T + x] = hAt(-S / 2 + (x + 0.5) * px, -S / 2 + (y + 0.5) * px);
    // land or sea from softened heights (box blur twice, about one elevation cell wide), so coasts are smooth, not stair-stepped
    const bl = new Float32Array(hh), tmp = new Float32Array(T * T), r = Math.max(1, Math.round(T / G));
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < T; y++) { let s = 0; for (let x = -r; x <= r; x++) s += bl[y * T + Math.min(T - 1, Math.max(0, x))]; for (let x = 0; x < T; x++) { tmp[y * T + x] = s / (2 * r + 1); s += bl[y * T + Math.min(T - 1, x + r + 1)] - bl[y * T + Math.max(0, x - r)] } }
      for (let x = 0; x < T; x++) { let s = 0; for (let y = -r; y <= r; y++) s += tmp[Math.min(T - 1, Math.max(0, y)) * T + x]; for (let y = 0; y < T; y++) { bl[y * T + x] = s / (2 * r + 1); s += tmp[Math.min(T - 1, y + r + 1) * T + x] - tmp[Math.max(0, y - r) * T + x] } }
    }
    const lx = -0.6, ly = 0.62, lz = -0.5, ln = Math.hypot(lx, ly, lz), stops = L.land;
    const tint = h => { if (h <= stops[0][0]) return stops[0][1]; for (let i = 1; i < stops.length; i++) if (h <= stops[i][0]) { const f = (h - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]); return [0, 1, 2].map(k => stops[i - 1][1][k] + (stops[i][1][k] - stops[i - 1][1][k]) * f) } return stops[stops.length - 1][1] };
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const i = y * T + x, h = hh[i], o = i * 4, xl = hh[y * T + Math.max(0, x - 1)], xr = hh[y * T + Math.min(T - 1, x + 1)], yu = hh[Math.max(0, y - 1) * T + x], yd = hh[Math.min(T - 1, y + 1) * T + x];
      const m = bl[i], landness = Math.min(1, Math.max(0, (m - 0.6) / 1.6)), f = Math.min(1, Math.max(0, -m / 30));
      const sea = [0, 1, 2].map(k => L.sea[k] + (L.deep[k] - L.sea[k]) * f);
      const nx = (xl - xr) * 2 / (2 * px), nz = (yu - yd) * 2 / (2 * px), nl = Math.hypot(nx, 1, nz), s = Math.max(0, (nx * lx + ly - nz * lz) / (nl * ln));
      const k = 1 - L.shade + L.shade * 1.3 * s; let ground = tint(Math.max(0, h)).map(v => Math.min(255, v * k));
      if (L.contour && m > 0.5) { // an isoline, anti-aliased: its distance in pixels from the nearest contour height
        const step = L.contour, v = m / step, gx = (bl[y * T + Math.min(T - 1, x + 1)] - bl[y * T + Math.max(0, x - 1)]) / 2 / step, gy = (bl[Math.min(T - 1, y + 1) * T + x] - bl[Math.max(0, y - 1) * T + x]) / 2 / step;
        const near = Math.round(v), dpx = Math.abs(v - near) / (Math.hypot(gx, gy) || 1e-6), wide = near % 5 === 0 ? 1.1 : 0.7, a = Math.max(0, Math.min(1, wide + 0.5 - dpx)) * (near % 5 === 0 ? 0.8 : 0.5);
        if (a > 0 && near > 0) ground = ground.map((c, j) => c + (L.contourInk[j] - c) * a) }
      let col = sea.map((v, j) => v + (ground[j] - v) * landness);
      const edge = 1 - Math.abs(landness - 0.5) * 2; if (edge > 0) col = col.map((v, j) => v + (L.coast[j] - v) * Math.min(1, edge * 1.4));
      d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
    }
    c.putImageData(img, 0, 0); groundTex.needsUpdate = true;
  };
  // grain: one seeded noise tile, shifted per frame by a hash of the frame number (no clock, no random)
  const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) };
  const grain = document.createElement('canvas'); grain.width = grain.height = 256;
  { const c = grain.getContext('2d'), im = c.createImageData(256, 256); for (let i = 0; i < 256 * 256; i++) { const v = hash(i * 0.37 + 1) * 255; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255 } c.putImageData(im, 0, 0) }
  let L = null;
  const sideCol = {}; for (const s of N.sides) sideCol[s.id] = s.colour;
  const applyLook = name => {
    L = LOOKS[name]; paintGround(L); renderer.setClearColor(L.sky, 1); scene.fog.color.set(L.sky); base.material.color.setRGB(...L.sea.map(v => (v / 255) ** 2.2));
    canvas.style.filter = L.filter || ''; document.body.style.background = L.sky;
  };
  // units: a disc in the side's colour, sized by strength, with a dark rim; commands a small diamond
  const maxSize = Math.max(1, ...N.units.flatMap(u => u.path.map(w => w.size)));
  const disc = new THREE.CylinderGeometry(1, 1, 0.45, 40), rim = new THREE.CylinderGeometry(1.18, 1.18, 0.3, 40), dia = new THREE.OctahedronGeometry(1);
  const unitObj = N.units.map(u => {
    const grp = new THREE.Group(), col = new THREE.Color(sideCol[u.side]);
    const cmd = !u.path.some(w => w.size > 0);
    const body = new THREE.Mesh(cmd ? dia : disc, new THREE.MeshBasicMaterial({ color: col, transparent: true }));
    const ring = new THREE.Mesh(rim, new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(0.35), transparent: true }));
    if (!cmd) grp.add(ring); grp.add(body); scene.add(grp); return { u, grp, body, ring, cmd };
  });
  // ribbons draped on the land: arrows, fronts
  const ribbonMat = () => new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  const ribbon = (mesh, pts, widthAt, lift) => {
    const pos = [], idx = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, w = widthAt(i / Math.max(1, pts.length - 1)) / 2, nx = -dz / l * w, nz = dx / l * w, y = ground(pts[i][0], pts[i][1]) + lift;
      pos.push(pts[i][0] + nx, y, pts[i][1] + nz, pts[i][0] - nx, y, pts[i][1] - nz);
      if (i) { const k = (i - 1) * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) }
    }
    const g = mesh.geometry; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeBoundingSphere();
  };
  const arrowObj = N.arrows.map(a => { const under = new THREE.Mesh(new THREE.BufferGeometry(), ribbonMat()), body = new THREE.Mesh(new THREE.BufferGeometry(), ribbonMat()), head = new THREE.Mesh(new THREE.BufferGeometry(), ribbonMat()), headU = new THREE.Mesh(new THREE.BufferGeometry(), ribbonMat());
    under.renderOrder = 10; headU.renderOrder = 10; body.renderOrder = 11; head.renderOrder = 11; scene.add(under, headU, body, head); return { a, under, body, head, headU } });
  const frontObj = N.fronts.map(() => { const m = new THREE.Mesh(new THREE.BufferGeometry(), ribbonMat()); m.renderOrder = 9; scene.add(m); return m });
  const ringObj = N.events.map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 64).rotateX(-Math.PI / 2), ribbonMat()); m.renderOrder = 12; scene.add(m); return m });
  const flashGeo = new THREE.SphereGeometry(1, 12, 8);
  const fightObj = N.fights.map(() => { const g = new THREE.Group(); for (let k = 0; k < 4; k++) g.add(new THREE.Mesh(flashGeo, new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))); scene.add(g); return g });
  const place = {}; for (const p of N.places) place[p.name] = p;
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const fmt = ms => { const d = new Date(ms); return `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}` };
  const v3 = new THREE.Vector3();
  const screen = (x, y, z) => { v3.set(x, y, z).project(camera); return v3.z > 1 || v3.z < -1 ? null : [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H] };
  // free camera: drag turns, wheel zooms, only while the "free" param is on
  let drag = null;
  canvas.addEventListener('pointerdown', e => { if (state.view.free) drag = [e.clientX, e.clientY] });
  addEventListener('pointerup', () => { drag = null });
  addEventListener('pointermove', e => { if (!drag || !state.view.free) return; state.view.az -= (e.clientX - drag[0]) * 0.25; state.view.el += (e.clientY - drag[1]) * 0.15; drag = [e.clientX, e.clientY]; draw(state.t) });
  canvas.addEventListener('wheel', e => { if (!state.view.free) return; e.preventDefault(); state.view.zoom = Math.max(-1.5, Math.min(2.5, state.view.zoom - e.deltaY * 0.001)); draw(state.t) }, { passive: false });
  ov.style.pointerEvents = 'none';

  function draw(t) {
    state.t = t;
    const d = core.dateOf(t), cam = core.camera(t, ground, state.view), dist = cam.dist, focus = core.focusAt(t), U = H / 1080;
    camera.position.set(...cam.pos); camera.lookAt(...cam.target); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
    const range = Math.hypot(cam.pos[0] - cam.target[0], cam.pos[1] - cam.target[1], cam.pos[2] - cam.target[2]);
    scene.fog.near = range * 2.8; scene.fog.far = range * 9; // the point of action is never fogged; only the far land softens
    const labels = [];
    const lab = (x, y, z, text, o) => labels.push({ x, y, z, text, ...o });
    // units
    for (const o of unitObj) {
      const s = core.unitAt(o.u, d); o.grp.visible = !!s; if (!s) continue;
      const r = dist * 0.0068 * (o.cmd ? 0.55 : 0.7 + 0.8 * Math.sqrt(s.size / maxSize)), on = focus.has(o.u.id), gy = ground(s.xz[0], s.xz[1]);
      o.grp.position.set(s.xz[0], gy + r * (o.cmd ? 1.2 : 0.3), s.xz[1]); o.grp.scale.setScalar(r);
      const a = s.alpha * (on || !focus.size ? 1 : 0.72) * (s.state === 'retreat' ? 0.85 : 1);
      o.body.material.opacity = a; o.ring.material.opacity = a;
      if (state.labels) lab(s.xz[0], gy + r * 1.6, s.xz[1], o.u.name + (on && s.size ? ` · ${Math.round(s.size).toLocaleString('en-GB')}` : ''), { kind: on ? 'focus' : 'unit', colour: sideCol[o.u.side], alpha: s.alpha * (on ? 1 : 0.8), pri: on ? 1 : 3, ud: on ? 0 : Math.hypot(s.xz[0] - cam.target[0], s.xz[1] - cam.target[2]) });
    }
    // at most about six unit names: the nearest to what the camera looks at win, the rest fade (by distance, so nothing pops)
    { const us = labels.filter(l => l.ud !== undefined), ds = us.map(l => l.ud).sort((a, b) => a - b);
      if (ds.length > 6) { const cut = (ds[5] + ds[6]) / 2, soft = Math.max(cut * 0.25, 1); for (const l of us) l.alpha *= Math.max(0, Math.min(1, (cut + soft / 2 - l.ud) / soft)) } }
    // arrows: an outline in the land colour under a ribbon in the side's colour, growing to its head
    for (const o of arrowObj) {
      const st = core.arrowAt(o.a, d), vis = st.alpha > 0.002 && st.grow > 0.002;
      for (const m of [o.under, o.body, o.head, o.headU]) m.visible = vis; if (!vis) continue;
      const full = core.arrowCurve(o.a), lens = [0]; for (let i = 1; i < full.length; i++) lens.push(lens[i - 1] + Math.hypot(full[i][0] - full[i - 1][0], full[i][1] - full[i - 1][1]));
      const L0 = lens[lens.length - 1], want = L0 * st.grow, w = dist * (o.a.kind === 'landing' ? 0.0062 : 0.0052), hl = Math.min(w * 3.2, L0 * 0.35), bodyEnd = Math.max(0, want - hl * 0.6), pts = [];
      const at = s => { let i = 1; while (i < lens.length - 1 && lens[i] < s) i++; const f = (s - lens[i - 1]) / ((lens[i] - lens[i - 1]) || 1); return [full[i - 1][0] + (full[i][0] - full[i - 1][0]) * f, full[i - 1][1] + (full[i][1] - full[i - 1][1]) * f] };
      for (let i = 0; i < full.length && lens[i] < bodyEnd; i++) pts.push(full[i]); pts.push(at(bodyEnd)); if (pts.length < 2) pts.unshift(full[0]);
      const tip = at(want), back = at(Math.max(0, want - hl)), lift = dist * 0.003, col = new THREE.Color(o.a.kind === 'retreat' ? sideCol[o.a.side] : sideCol[o.a.side]);
      ribbon(o.under, pts, f => w * (0.62 + 0.38 * f) + dist * 0.0028, lift); ribbon(o.body, pts, f => w * (0.62 + 0.38 * f), lift);
      const dx = tip[0] - back[0], dz = tip[1] - back[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, y = ground(tip[0], tip[1]) + lift;
      const tri = (m, k, grow) => { const hw = w * 1.45 * k, ex = dx / l * grow, ez = dz / l * grow; m.geometry.setAttribute('position', new THREE.Float32BufferAttribute([tip[0] + ex, y, tip[1] + ez, back[0] + nx * hw - ex * 0.4, y, back[1] + nz * hw - ez * 0.4, back[0] - nx * hw - ex * 0.4, y, back[1] - nz * hw - ez * 0.4], 3)); m.geometry.setIndex(null); m.geometry.computeBoundingSphere() };
      tri(o.headU, 1.35, dist * 0.0028); tri(o.head, 1, 0);
      o.body.material.color.copy(col); o.head.material.color.copy(col); o.under.material.color.set(L.halo.startsWith('rgba') ? L.sky : L.halo); o.headU.material.color.copy(o.under.material.color);
      const op = st.alpha * (o.a.kind === 'march' || o.a.kind === 'retreat' ? 0.78 : 0.95); o.body.material.opacity = op; o.head.material.opacity = op; o.under.material.opacity = op * 0.85; o.headU.material.opacity = op * 0.85;
      if (state.labels && o.a.label && st.grow > 0.35) { const m = at(want * 0.5); lab(m[0], ground(m[0], m[1]) + lift, m[1], o.a.label, { kind: 'arrow', colour: sideCol[o.a.side], alpha: st.alpha * Math.min(1, (st.grow - 0.35) / 0.3), pri: 2, italic: true }) }
    }
    // fronts: a dashed line on the land, the newest cross-fading over the one before
    frontObj.forEach(m => { m.visible = false });
    for (const f of core.frontsAt(d)) {
      const m = frontObj[f.i], pts = N.fronts[f.i].path.map(core.proj), dense = [], dash = dist * 0.022;
      for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (dash / 3))); for (let k = 0; k < n; k++) dense.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]) } dense.push(pts[pts.length - 1]);
      const lens = [0]; for (let i = 1; i < dense.length; i++) lens.push(lens[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
      const pos = [], idx = [], w = dist * 0.0026, lift = dist * 0.002;
      for (let i = 0; i < dense.length - 1; i++) { if (Math.floor(lens[i] / dash) % 2) continue; const a = dense[i], b = dense[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2, ya = ground(a[0], a[1]) + lift, yb = ground(b[0], b[1]) + lift, k = pos.length / 3;
        pos.push(a[0] + nx, ya, a[1] + nz, a[0] - nx, ya, a[1] - nz, b[0] + nx, yb, b[1] + nz, b[0] - nx, yb, b[1] - nz); idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) }
      m.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.geometry.setIndex(idx); m.geometry.computeBoundingSphere();
      m.material.color.set(L.front); m.material.opacity = f.alpha * 0.9; m.visible = pos.length > 0;
    }
    // events: a ring on the ground at the place and its words beside it
    ringObj.forEach(m => { m.visible = false });
    for (const e of core.eventsAt(t)) {
      const ev = N.events[e.i], p = place[ev.place], xz = core.proj(p.at), m = ringObj[e.i], gy = ground(xz[0], xz[1]);
      m.visible = true; m.position.set(xz[0], gy + dist * 0.002, xz[1]); m.scale.setScalar(dist * 0.03 * (1 + 0.08 * Math.sin(t * 2.4))); m.material.color.set(L.front); m.material.opacity = e.alpha * 0.75;
      if (state.labels) lab(xz[0], gy, xz[1], ev.text, { kind: 'event', alpha: e.alpha, pri: 0, sub: ev.place });
    }
    // fights: flashes that flicker by a hash of the frame number, so a frame always looks the same
    fightObj.forEach(g => { g.visible = false });
    const frame = Math.floor(t * 12);
    for (const x of core.fightsAt(d)) {
      const f = N.fights[x.i], g = fightObj[x.i], xz = core.proj(f.at); g.visible = true;
      g.children.forEach((m, k) => { const h1 = hash(frame * 13 + k * 7 + x.i * 101), h2 = hash(frame * 31 + k * 17 + x.i), h3 = hash(frame * 7 + k * 3 + x.i * 11), sx = xz[0] + (h1 - 0.5) * dist * 0.03, sz = xz[1] + (h2 - 0.5) * dist * 0.03;
        m.position.set(sx, ground(sx, sz) + dist * 0.004, sz); m.scale.setScalar(dist * 0.0022 * (0.5 + h3)); m.material.opacity = x.alpha * f.strength * (h3 > 0.35 ? 0.9 : 0.15) });
    }
    renderer.render(scene, camera);
    // the type: plain words set where things are, in priority order, never over one another, fading out before an edge
    g2.clearRect(0, 0, W, H);
    const margin = 0.035 * Math.min(W, H), placed = [], font = L.font;
    if (state.labels) {
      const tx = cam.target[0], tz = cam.target[2], named = new Set(labels.filter(l => l.kind === 'event' && l.alpha > 0.05).map(l => l.sub)); // an event already names its place
      N.places.filter(p => !named.has(p.name) && !named.has(p.id)).map(p => ({ p, xz: core.proj(p.at) })).map(o => ({ ...o, dd: Math.hypot(o.xz[0] - tx, o.xz[1] - tz) })).sort((a, b) => a.dd - b.dd).slice(0, 7)
        .forEach(o => lab(o.xz[0], ground(o.xz[0], o.xz[1]), o.xz[1], o.p.name, { kind: o.p.kind === 'region' || o.p.kind === 'island' || o.p.kind === 'harbour' || o.p.kind === 'peninsula' ? 'region' : 'place', alpha: 0.9, pri: 4, dot: !/region|island|harbour|peninsula/.test(o.p.kind) }));
    }
    labels.sort((a, b) => a.pri - b.pri);
    // sizes as a share of the frame's short side: nothing under 2.6%, event titles 4%, so they read on a phone
    const SZ = { event: 0.04, focus: 0.031, unit: 0.026, arrow: 0.027, place: 0.026, region: 0.03 }, short = Math.min(W, H);
    for (const l of labels) {
      const s = screen(l.x, l.y, l.z); if (!s || l.alpha <= 0.01) continue;
      const fs = SZ[l.kind] * short, sub = l.sub && l.sub !== l.text ? l.sub : null;
      g2.font = `${l.kind === 'event' ? '600 ' : l.kind === 'region' ? '' : '500 '}${l.italic ? 'italic ' : ''}${fs}px ${font}`;
      let text = l.text; if (l.kind === 'region') text = text.toUpperCase();
      const tw = g2.measureText(text).width + (l.kind === 'region' ? text.length * fs * 0.12 : 0), sw = sub ? (g2.font = `${fs * 0.62}px ${font}`, g2.measureText(sub).width) : 0;
      const bw = Math.max(tw, sw), bh = fs * (sub ? 1.9 : 1.15);
      const tries = l.kind === 'event' ? [[14 * U, -bh - 10 * U], [-bw - 14 * U, -bh - 10 * U], [14 * U, 12 * U]] : l.kind === 'region' ? [[-bw / 2, -bh / 2]] : [[10 * U, -bh / 2], [-bw - 10 * U, -bh / 2], [-bw / 2, -bh - 8 * U], [-bw / 2, 8 * U]];
      let box = null;
      for (const [ox, oy] of tries) { const b = [s[0] + ox - 3, s[1] + oy - 3, bw + 6, bh + 6]; if (!placed.some(p => b[0] < p[0] + p[2] && p[0] < b[0] + b[2] && b[1] < p[1] + p[3] && p[1] < b[1] + b[3])) { box = b; break } }
      if (!box) continue;
      const over = Math.max(margin - box[0], box[0] + box[2] - (W - margin), margin - box[1], box[1] + box[3] - (H - margin), 0), a = l.alpha * Math.max(0, 1 - over / margin);
      if (a <= 0.01) continue; placed.push(box);
      g2.globalAlpha = a; g2.lineJoin = 'round'; g2.textBaseline = 'top';
      if (l.dot) { g2.fillStyle = L.text; g2.beginPath(); g2.arc(s[0], s[1], 3 * U, 0, 7); g2.fill() }
      g2.font = `${l.kind === 'event' ? '600 ' : l.kind === 'region' ? '' : '500 '}${l.italic ? 'italic ' : ''}${fs}px ${font}`; if (l.kind === 'region') g2.letterSpacing = `${fs * 0.12}px`;
      g2.strokeStyle = L.halo; g2.lineWidth = fs * 0.22; g2.strokeText(text, box[0] + 3, box[1] + 3);
      g2.fillStyle = l.colour && (l.kind === 'focus' || l.kind === 'arrow') ? l.colour : L.text; g2.fillText(text, box[0] + 3, box[1] + 3); g2.letterSpacing = '0px';
      if (l.colour && (l.kind === 'focus' || l.kind === 'arrow')) { g2.globalAlpha = a * 0.55; g2.fillStyle = L.text; g2.fillText(text, box[0] + 3, box[1] + 3); g2.globalAlpha = a }
      if (sub) { g2.font = `${fs * 0.62}px ${font}`; g2.strokeText(sub, box[0] + 3, box[1] + 3 + fs * 1.18); g2.fillStyle = L.text; g2.fillText(sub, box[0] + 3, box[1] + 3 + fs * 1.18) }
    }
    g2.globalAlpha = 1;
    // the date, the opening title and the credits: plain type in the corners, no boxes
    const pad = 0.05 * Math.min(W, H) + margin * 0.2;
    g2.textBaseline = 'alphabetic'; g2.lineWidth = 5 * U; g2.strokeStyle = L.halo; g2.fillStyle = L.text;
    const ds = 0.04 * Math.min(W, H); g2.font = `600 ${ds}px ${font}`; g2.strokeText(fmt(d), pad, pad + ds); g2.fillText(fmt(d), pad, pad + ds);
    const ta = Math.max(0, Math.min(1, (4.2 - t) / 0.8));
    if (ta > 0 && N.title) { g2.globalAlpha = ta; g2.font = `600 ${64 * U}px ${font}`; g2.strokeText(N.title, pad, H - pad - 64 * U); g2.fillText(N.title, pad, H - pad - 64 * U);
      if (N.subtitle) { g2.font = `${30 * U}px ${font}`; g2.strokeText(N.subtitle, pad, H - pad - 14 * U); g2.fillText(N.subtitle, pad, H - pad - 14 * U) } g2.globalAlpha = 1 }
    g2.font = `${13 * U}px ${font}`; g2.textAlign = 'right'; g2.globalAlpha = 0.8; g2.lineWidth = 3 * U;
    C.credits.forEach((c, i) => { const y = H - margin * 0.6 - (C.credits.length - 1 - i) * 17 * U; g2.strokeText(c, W - margin * 0.6, y); g2.fillText(c, W - margin * 0.6, y) });
    g2.textAlign = 'left'; g2.globalAlpha = 1;
    if (L.vignette) { const gr = g2.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.hypot(W, H) * 0.56); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(20,14,6,${L.vignette})`); g2.fillStyle = gr; g2.fillRect(0, 0, W, H) }
    if (L.grain) { g2.globalAlpha = L.grain; g2.globalCompositeOperation = 'overlay'; const ox = -Math.floor(hash(frame + 0.5) * 256), oy = -Math.floor(hash(frame + 7.5) * 256); for (let y = oy; y < H; y += 256) for (let x = ox; x < W; x += 256) g2.drawImage(grain, x, y); g2.globalCompositeOperation = 'source-over'; g2.globalAlpha = 1 }
  }
  applyLook(state.look);
  return {
    draw, state,
    set(values) { const r = applySet(state, values, core, C.params); Object.assign(state, r.state); if (r.changed.includes('look')) applyLook(state.look); draw(state.t); return r.changed },
  };
}

// ---------- terrain for the battle box ----------
// the square of the battle's box, in Web Mercator pixels at a zoom (the same square terrain.mjs real fetches)
export function landSquare(bbox, zoomWant) {
  const lat = (bbox[1] + bbox[3]) / 2, lon = (bbox[0] + bbox[2]) / 2, kmW = (bbox[2] - bbox[0]) * 111.32 * Math.cos(lat * Math.PI / 180), kmH = (bbox[3] - bbox[1]) * 110.57;
  const km = Math.max(kmW, kmH) * 1.12;
  let zoom = zoomWant;
  if (!zoom) for (zoom = 14; zoom > 3; zoom--) { const s = km * 1000 / metresPerPixel(lat, zoom), tiles = (Math.ceil(s / 256) + 1) ** 2; if (s <= 2600 && tiles <= (zoom >= 13 ? 64 : 100)) break } // zoom 13 and up only for small boxes
  const mpp = metresPerPixel(lat, zoom), size = Math.max(2, Math.round(km * 1000 / mpp)), c = worldPixel(lat, lon, zoom);
  return { lat, lon, km, zoom, mpp, size, x0: Math.round(c.x - size / 2), y0: Math.round(c.y - size / 2) };
}
// Elevation tiles carry speckle (roofs, radar noise) that reads as blobs once exaggerated. A Gaussian of about 1.5 cells at
// zoom 12 (more cells at higher zooms, so the same metres) softens it; steep slopes keep the original, so ridgelines stay crisp.
export function smoothDem(h, size, zoom, mpp) {
  const sigma = Math.max(1, Math.min(6, 1.5 * 2 ** (zoom - 12))), r = Math.ceil(sigma * 2.5), k = [];
  for (let i = -r; i <= r; i++) k.push(Math.exp(-i * i / (2 * sigma * sigma))); const ks = k.reduce((a, b) => a + b, 0); for (let i = 0; i < k.length; i++) k[i] /= ks;
  const tmp = new Float64Array(size * size), sm = new Float64Array(size * size), c = v => v < 0 ? 0 : v >= size ? size - 1 : v;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { let s = 0; for (let i = -r; i <= r; i++) s += h[y * size + c(x + i)] * k[i + r]; tmp[y * size + x] = s }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { let s = 0; for (let i = -r; i <= r; i++) s += tmp[c(y + i) * size + x] * k[i + r]; sm[y * size + x] = s }
  const out = new Float64Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, gx = (sm[y * size + c(x + 1)] - sm[y * size + c(x - 1)]) / (2 * mpp), gy = (sm[c(y + 1) * size + x] - sm[c(y - 1) * size + x]) / (2 * mpp), slope = Math.hypot(gx, gy);
    const keep = Math.min(1, Math.max(0, (slope - 0.3) / 0.4)), f = keep * keep * (3 - 2 * keep); // 0 below a 17 degree slope, 1 above 35
    out[i] = (h[i] > 0) === (sm[i] > 0) ? sm[i] + (h[i] - sm[i]) * f : h[i]; // the coastline itself is left where the tiles put it
  }
  return out;
}
// heights for the page: averaged down to at most `most` samples a side, as whole metres
export function shrink(heights, size, most) {
  const G = Math.min(size, most), out = new Int16Array(G * G), f = size / G;
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    const x0 = Math.floor(i * f), x1 = Math.max(x0 + 1, Math.floor((i + 1) * f)), y0 = Math.floor(j * f), y1 = Math.max(y0 + 1, Math.floor((j + 1) * f)); let s = 0, n = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { s += heights[y * size + x]; n++ }
    out[j * G + i] = Math.max(-32768, Math.min(32767, Math.round(s / n)));
  }
  return { G, data: out };
}
async function landFor(N, { flat, zoom }) {
  const sq = landSquare(N.bbox, zoom);
  let heights, size = sq.size, source;
  if (flat) { size = 64; heights = new Float64Array(size * size).fill(10); source = 'flat land (--flat yes), no elevation fetched' }
  else {
    const got = await realLand(sq.lat, sq.lon, sq.km, sq.zoom); heights = smoothDem(got.heights, got.size, sq.zoom, sq.mpp); source = `Terrain Tiles, zoom ${sq.zoom}, ${got.tiles} tiles, smoothed (ridges kept)`;
    if (got.size !== sq.size) fail('the terrain square came back the wrong size; this is a bug in battle.mjs');
  }
  const { G, data } = shrink(heights, size, 1536);
  return { geo: { zoom: sq.zoom, x0: sq.x0, y0: sq.y0, size: sq.size, mpp: sq.mpp }, land: { G, S: sq.size * sq.mpp, b64: Buffer.from(data.buffer).toString('base64') }, source };
}

// ---------- the page ----------
export function page(N, land, { seconds, w, h, look, three = THREE_FILE }) {
  const NN = { ...N, geo: land.geo }, params = filmParams(N, look, seconds);
  const credits = [TERRAIN_CREDIT, N.creditLine].filter(Boolean);
  const C = { w, h, look, seconds, N: NN, land: land.land, credits, params };
  const L = LOOKS[look];
  return `<!doctype html><html><head><meta charset="utf-8"><title>${(N.title || 'battle').replace(/[<&]/g, '')}</title>
<style>html,body{margin:0;background:${L.sky};overflow:hidden}#c,#o{position:absolute;left:0;top:0;display:block}</style></head><body>
<canvas id="c" width="${w}" height="${h}" style="width:${w}px;height:${h}px"></canvas><canvas id="o" width="${w}" height="${h}" style="width:${w}px;height:${h}px"></canvas>
<!-- made by Odysseus battle.mjs (${look}, ${seconds} s). Built from keithligh/battle-of-hong-kong-1941 (MIT), its director, entities, terrain and timeline, generalised. -->
<script type="module">
import * as THREE from '${pathToFileURL(three).href}';
const C = ${JSON.stringify(C)};
const LOOKS = ${JSON.stringify(LOOKS)};
const battleCore = ${battleCore.toString()};
const applySet = ${applySet.toString()};
const pageMain = ${pageMain.toString()};
const core = battleCore(C.N, C.seconds), main = pageMain(THREE, C, core, applySet, LOOKS);
window.film = { seconds: ${seconds}, ready: Promise.resolve(), draw(t) { main.draw(t) }, params: C.params, set(values) { return main.set(values) } };
window.film.draw(0);
</script></body></html>`;
}

// ---------- the Hong Kong example, converted from the bundled data.js ----------
export function exampleHK() {
  const file = path.join(HK_DIR, 'data.js');
  if (!fs.existsSync(file)) fail(`the Hong Kong example is missing at ${file}; the vendor/battle-hk1941 folder must be complete`);
  const box = { window: {} }; vm.runInNewContext(fs.readFileSync(file, 'utf8'), box, { timeout: 2000 }); const D = box.window.BATTLE_DATA;
  const p2 = n => String(n).padStart(2, '0');
  const day = d => { const whole = Math.floor(d), min = Math.round((d - whole) * 1440), dd = whole + Math.floor(min / 1440), m = min % 1440; return `1941-12-${p2(dd)}${m ? `T${p2(Math.floor(m / 60))}:${p2(m % 60)}` : ''}` };
  const places = [...D.geography.regions, ...D.geography.points].map(p => ({ name: p.name_en, at: [p.lng, p.lat], kind: p.type, ...(p.h ? { height: p.h } : {}) }));
  const nearest = (lng, lat) => places.reduce((b, p) => { const dd = Math.hypot((p.at[0] - lng) * Math.cos(22.36 * Math.PI / 180), p.at[1] - lat); return dd < b.dd ? { p, dd } : b }, { dd: Infinity }).p.name;
  // data.js arrows have no unit: these are the units that made each one, in data.js order (checked against its labels)
  const ARROW_UNITS = ['jp_38div', 'jp_228', 'jp_228', 'uk_punjab', 'uk_rajput', 'jp_230', 'jp_229', 'jp_228', 'jp_230', 'jp_229', 'uk_royalscots', 'jp_230', 'uk_royalrifles', 'jp_229'];
  const ARROW_EN = ["38th Division crosses the Shenzhen River", "Doi's night attack on Shing Mun", 'Golden Hill taken, on to Kowloon', 'Withdrawal to the Island', "Rearguard leaves Devil's Peak", '230th lands at North Point', '229th lands at Lei Yue Mun', '228th crosses the harbour', '230th drives for the Gap', '229th takes Mount Parker', 'Counter-attack on the Gap', 'South to Repulse Bay', 'Royal Rifles counter-attack', 'Assault on Stanley'];
  if (D.arrows.length !== ARROW_UNITS.length) fail('the bundled data.js has a different number of arrows than battle.mjs expects; update ARROW_UNITS in battle.mjs');
  // shots on the same day are spread across that day's first hours, so each has its own moment
  const shots = D.storyboard, days = shots.map((s, i) => { const same = shots.filter(x => x.day === s.day), k = shots.slice(0, i).filter(x => x.day === s.day).length; return same.length > 1 ? s.day + k * 0.6 / same.length : s.day });
  const M_PER_UNIT = 6378137 * (114.32 - 113.88) * Math.PI / 180 / 2000 * Math.cos(22.365 * Math.PI / 180); // config.js: 2000 world units across the box
  const phases = shots.map((s, i) => {
    const focus = s.focus || [], dist = s.cam.dist;
    const move = i === shots.length - 1 ? 'pull' : dist < 600 ? 'push' : focus.length === 1 ? 'track' : 'orbit';
    return { title: s.title_en, from: day(days[i]), to: day(i + 1 < shots.length ? days[i + 1] : 25.5), seconds: Math.round((s.hold + 2.4) * 10) / 10,
      camera: { target: focus.length ? (focus.length === 1 ? focus[0] : focus) : [s.cam.lng, s.cam.lat], distance: Math.round(dist * 0.45 * M_PER_UNIT), angle: [s.cam.az, s.cam.el], move, rate: s.cam.orbit },
      narration: s.narration_en };
  });
  return {
    title: 'The Battle of Hong Kong', subtitle: '8 to 25 December 1941',
    credit: 'Converted by Odysseus battle.mjs from keithligh/battle-of-hong-kong-1941 by Keith Li (code MIT; narration and scenario data CC BY 4.0, credit Keith Li), commit ' + HK_SHA + '. Arrow labels translated and arrow units assigned by battle.mjs. Sources named upstream: Wikipedia "Battle of Hong Kong"; Tony Banham, Not the Slightest Chance; CWGC; Juno Beach Centre; Valour Canada; ww2db; Hong Kong Observatory. Troop positions are narrative-schematic; the land is present-day.',
    creditLine: 'Battle data: Keith Li, battle-of-hong-kong-1941 (CC BY 4.0)',
    bbox: [113.88, 22.16, 114.32, 22.57], start: day(8), end: day(25.5), timing: 'phases', terrain: { exaggeration: 1.5 }, // upstream uses 2; 1.5 reads less lumpy on the open tiles
    sides: [{ id: 'jp', name: 'Japan', colour: '#e23b3b' }, { id: 'uk', name: 'British Commonwealth', colour: '#3b7be2' }],
    places,
    units: D.units.map(u => ({ id: u.id, name: u.name_en, side: u.faction, kind: u.kind, size: u.track[0].s, commander: u.commander && u.commander.en, path: u.track.map(k => ({ date: day(k.d), at: [k.lng, k.lat], size: k.s, state: k.st })) })),
    arrows: D.arrows.map((a, i) => ({ unit: ARROW_UNITS[i], from: day(a.d - 0.6), to: day(a.d), path: [a.from, a.to], label: ARROW_EN[i], label_zh: a.label, kind: a.kind })),
    fronts: D.fronts.map(f => ({ date: day(f.d), path: f.path })),
    events: shots.map((s, i) => ({ date: phases[i].from, until: phases[i].to, place: nearest(s.cam.lng, s.cam.lat), text: s.title_en })),
    fights: D.hotspots.map(h => ({ from: day(h.a), to: day(h.b), at: [h.lng, h.lat], kind: h.kind, strength: h.i })),
    phases,
  };
}

// ---------- commands ----------
function parse(argv) {
  const flags = {}, pos = [];
  for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) { const v = argv[i + 1]; if (v === undefined || v.startsWith('--')) fail(`${a} needs a value`); flags[a.slice(2)] = v; i++ } else pos.push(a) }
  return { flags, pos };
}
const posix = p => p.replace(/\\/g, '/');
function readBattle(file) {
  if (!file) fail('name the battle file: node scripts/battle.mjs check <battle.json>');
  if (!fs.existsSync(file)) fail(`File not found: ${path.resolve(file)}`);
  let b; try { b = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, '')) } catch (e) { fail(`${file} is not valid JSON (${e.message})`) }
  return b;
}
export function check(file) {
  const r = validate(readBattle(file));
  if (r.faults.length) throw new Refuse(r.faults.join('\n'));
  const N = r.N;
  return `ok: ${file}: ${N.sides.length} sides, ${N.units.length} units, ${N.arrows.length} arrows, ${N.fronts.length} front lines, ${N.places.length} places, ${N.events.length} events, ${N.phases.length} phases, ${fmtDate(N.start)} to ${fmtDate(N.end)}`;
}
const autoSeconds = N => Math.round(N.phases.reduce((s, p) => s + p.weight, 0) * 10) / 10;
export async function make(file, f) {
  if (!f.out) fail('--out <folder> is needed');
  const look = f.look || '1941'; if (!LOOKS[look]) fail(`--look must be one of ${Object.keys(LOOKS).join(', ')} (not "${look}")`);
  const m = /^(\d+)x(\d+)$/.exec(f.size || '1920x1080'); if (!m || +m[1] < 64 || +m[2] < 64) fail('--size must look like 1920x1080');
  const [w, h] = [+m[1], +m[2]];
  const flat = f.flat === undefined ? false : /^(yes|true|1)$/i.test(f.flat) ? true : /^(no|false|0)$/i.test(f.flat) ? false : fail('--flat must be yes or no');
  const zoom = f.zoom === undefined ? 0 : +f.zoom; if (f.zoom !== undefined && !(Number.isInteger(zoom) && zoom >= 4 && zoom <= 15)) fail('--zoom must be a whole number from 4 to 15');
  const r = validate(readBattle(file)); if (r.faults.length) throw new Refuse(r.faults.join('\n'));
  const N = r.N, sec = f.seconds === undefined || f.seconds === 'auto' ? autoSeconds(N) : +f.seconds;
  if (!(sec >= 5 && sec <= 3600)) fail('--seconds must be auto or a number from 5 to 3600');
  if (!findThree()) fail(THREE_MISSING);
  const land = await landFor(N, { flat, zoom });
  const html = page(N, land, { seconds: sec, w, h, look });
  fs.mkdirSync(f.out, { recursive: true }); const out = path.join(f.out, 'film.html'); fs.writeFileSync(out, html);
  const scripts = posix(path.relative(process.cwd(), here) || '.'), each = sec / N.phases.length;
  return [...(each < 6 ? [`note: ${N.phases.length} phases in ${sec} s is ${each.toFixed(1)} s a phase, so the camera hurries between them; 6 s or more reads calmly (--seconds auto gives ${autoSeconds(N)} s), or cut the file to fewer phases`] : []),
    `wrote ${out} (${N.title || 'battle'}, ${w}x${h}, ${sec} s, look ${look}, ${N.phases.length} phases, ${N.units.length} units, land: ${land.source})`,
    `make the MP4: node ${scripts}/render.mjs "${posix(out)}" "${posix(path.join(f.out, 'battle.mp4'))}" --shape ${w}x${h} --fps 30`,
    'FILM_GPU=1 renders much faster on a GPU. As a page, window.film.params lists phase, look, labels and free camera; window.film.set({...}) changes them.',
    `credit on the frame: ${[TERRAIN_CREDIT, N.creditLine].filter(Boolean).join('; ')}`].join('\n');
}
export function example(name, f) {
  if (name !== 'hk1941') fail(`unknown example "${name ?? ''}"; the example is hk1941`);
  if (!f.out) fail('--out <file> is needed, for example --out battle.json');
  const b = exampleHK(), r = validate(b); if (r.faults.length) fail('the converted example does not pass its own check:\n' + r.faults.join('\n'));
  fs.mkdirSync(path.dirname(path.resolve(f.out)), { recursive: true }); fs.writeFileSync(f.out, JSON.stringify(b, null, 1) + '\n');
  return `wrote ${f.out}: ${b.units.length} units, ${b.arrows.length} arrows, ${b.fronts.length} front lines, ${b.places.length} places, ${b.events.length} events, ${b.phases.length} phases (from keithligh/battle-of-hong-kong-1941 at ${HK_SHA.slice(0, 7)}; data CC BY 4.0, credit Keith Li)\nnext: node ${posix(path.relative(process.cwd(), here) || '.')}/battle.mjs make "${posix(f.out)}" --out <folder>`;
}

// ---------- self-check ----------
export async function selfTest() {
  let pass = 0, failed = 0; const ok = (name, c) => { let v = false; try { v = typeof c === 'function' ? !!c() : !!c } catch { v = false } if (v) pass++; else failed++; console.log((v ? 'ok   ' : 'FAIL ') + name) };
  const hk = exampleHK(), r = validate(hk);
  ok('the Hong Kong example converts and passes check', r.faults.length === 0 && hk.units.length === 20 && hk.arrows.length === 14 && hk.phases.length === D_LEN(hk));
  ok('the example credits its source and licence inside the file', /keithligh\/battle-of-hong-kong-1941/.test(hk.credit) && /CC BY 4\.0/.test(hk.credit) && /Keith Li/.test(hk.creditLine));
  // a tiny battle: two phases, weights 1 and 3, one unit, one arrow, one place
  const tiny = { title: 't', bbox: [10, 50, 10.2, 50.1], sides: [{ id: 'a', colour: '#aa0000' }], places: [{ name: 'Hill', at: [10.1, 50.05] }],
    units: [{ id: 'u', name: 'U', side: 'a', size: 100, path: [{ date: '1900-01-01', at: [10.05, 50.02] }, { date: '1900-01-03', at: [10.15, 50.08] }] }],
    arrows: [{ unit: 'u', from: '1900-01-01T06:00', to: '1900-01-02', path: [[10.05, 50.02], [10.15, 50.08]] }],
    events: [{ date: '1900-01-02', place: 'Hill', text: 'Taken' }],
    phases: [{ from: '1900-01-01', to: '1900-01-02', seconds: 1, camera: { target: 'Hill', distance: 4000, angle: [0, 45], move: 'orbit' } }, { from: '1900-01-02', to: '1900-01-03', seconds: 3, camera: { target: 'u', distance: 3000, angle: [200, 40], move: 'track' } }] };
  const T = validate(tiny); ok('a small hand-written battle passes check', T.faults.length === 0);
  { // smoothing: speckle on gentle land goes, a cliff stays sharp, and the default lift is 1.5
    const n = 40, h = new Float64Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = (x < 20 ? 50 + ((x * 7 + y * 13) % 5) * 4 : 400);
    const s = smoothDem(h, n, 12, 30), rough = a => { let r = 0; for (let y = 2; y < n - 2; y++) for (let x = 2; x < 15; x++) r += Math.abs(a[y * n + x] - a[y * n + x + 1]); return r };
    ok('terrain smoothing removes speckle but keeps a cliff and defaults the lift to 1.5', rough(s) < rough(h) * 0.35 && Math.abs(s[10 * n + 19] - h[10 * n + 19]) < 2 && Math.abs(s[10 * n + 20] - 400) < 2 && T.N.vexag === 1.5);
  }
  const D0 = toMs('1900-01-01'), D1 = toMs('1900-01-02'), D2 = toMs('1900-01-03'), k = battleCore(T.N, 40);
  ok('dates map to seconds by phase weights (1 : 3 of 40 s puts the edge at 10 s)', Math.abs(k.timeOf(D0)) < 1e-9 && Math.abs(k.timeOf(D1) - 10) < 1e-9 && Math.abs(k.timeOf(D2) - 40) < 1e-9 && Math.abs(k.dateOf(25) - (D1 + (D2 - D1) / 2)) < 1);
  ok('seconds map back to the same dates, and time only moves forward', [0, 3.3, 10, 17.7, 39.9].every(t => Math.abs(k.timeOf(k.dateOf(t)) - t) < 1e-6) && Array.from({ length: 400 }, (_, i) => k.dateOf(i / 10)).every((d, i, a) => !i || d >= a[i - 1]));
  const kp = battleCore({ ...T.N, timing: 'proportional' }, 40);
  ok('proportional timing: the middle date lands at the middle second', Math.abs(kp.timeOf(D1) - 20) < 1e-9 && Math.abs(kp.dateOf(30) - (D0 + 0.75 * (D2 - D0))) < 1);
  const u = T.N.units[0], mid = k.unitAt(u, D1), at0 = k.unitAt(u, D0), q1 = k.unitAt(u, D0 + (D1 - D0) / 2);
  ok('a unit sits on its waypoints and halfway between them at the middle date', Math.abs(mid.at[0] - 10.1) < 1e-9 && Math.abs(mid.at[1] - 50.05) < 1e-9 && at0.at[0] === 10.05 && q1.at[0] > 10.05 && q1.at[0] < 10.1);
  ok('a unit is not there before its first waypoint', k.unitAt(u, D0 - 10 * T.N.fade) === null);
  const gone = { ...u, path: [u.path[0], { ...u.path[1], state: 'dead' }] };
  ok('a unit whose last waypoint is dead fades out after it', k.unitAt(gone, D2 + T.N.fade * 2) === null && k.unitAt(u, D2 + T.N.fade * 2) !== null);
  const a = T.N.arrows[0], gs = Array.from({ length: 300 }, (_, i) => k.arrowAt(a, D0 + (D2 - D0) * i / 299).grow);
  ok('arrows grow monotonically, from nothing before "from" to whole at "to"', gs.every((g, i) => !i || g >= gs[i - 1]) && k.arrowAt(a, a.from - 1).grow === 0 && k.arrowAt(a, a.to).grow === 1 && gs.some(g => g > 0 && g < 1));
  const hkN = validate(hk).N, hkCore = battleCore(hkN, 100);
  ok('hk arrows grow monotonically too', hkN.arrows.every(x => { let last = -1; for (let i = 0; i <= 50; i++) { const g = hkCore.arrowAt(x, x.from - 3e7 + (x.to - x.from + 6e7) * i / 50).grow; if (g < last) return false; last = g } return last === 1 }));
  // camera beats: no jump at an edge, and no frame that leaps
  const H = validate(hk).N; H.geo = landSquare(H.bbox); const kh = battleCore(H, 120), flat = () => 0, P = t => kh.camera(t, flat).pos;
  const edgeJump = Math.max(...kh.PT.slice(1).map(([t0]) => { const a2 = P(t0 - 1e-4), b2 = P(t0 + 1e-4); return Math.hypot(a2[0] - b2[0], a2[1] - b2[1], a2[2] - b2[2]) / kh.camera(t0, flat).dist }));
  ok(`camera beats are continuous at every phase edge (largest jump ${(edgeJump * 100).toFixed(4)}% of the distance)`, edgeJump < 1e-3);
  let worst = 0; for (let t = 0; t < 120; t += 1 / 30) { const a2 = P(t), b2 = P(t + 1 / 30), d = kh.camera(t, flat).dist; worst = Math.max(worst, Math.hypot(a2[0] - b2[0], a2[1] - b2[1], a2[2] - b2[2]) / d) }
  ok(`no frame of the camera leaps at 7 s a phase (largest move ${(worst * 100).toFixed(2)}% of the distance in 1/30 s)`, worst < 0.04);
  const tg = Math.max(...kh.PT.slice(1).map(([t0]) => { const a2 = kh.camera(t0 - 1e-4, flat).target, b2 = kh.camera(t0 + 1e-4, flat).target; return Math.hypot(a2[0] - b2[0], a2[2] - b2[2]) }));
  ok('the camera aim is continuous at every phase edge', tg < 1);
  // bad files are refused, with the reason
  const bad = (fx, re) => { const b = JSON.parse(JSON.stringify(tiny)); fx(b); const f = validate(b).faults; return f.length > 0 && f.some(x => re.test(x)) };
  ok('refused: waypoint dates out of order', bad(b => { b.units[0].path[1].date = '1899-12-01' }, /in order/));
  ok('refused: a unit outside the bbox', bad(b => { b.units[0].path[0].at = [0, 0] }, /outside the bbox/));
  ok('refused: an arrow whose unit does not exist', bad(b => { b.arrows[0].unit = 'ghost' }, /"ghost".*not in units/));
  ok('refused: camera beats that leave a gap', bad(b => { b.phases[1].from = '1900-01-02T12:00' }, /do not cover/));
  ok('refused: camera beats that stop before the end', bad(b => { b.end = '1900-01-05' }, /do not cover/));
  ok('refused: an event at an unknown place', bad(b => { b.events[0].place = 'Nowhere' }, /"Nowhere".*not in places/));
  ok('refused: an unreadable date, a missing camera, an unknown move', bad(b => { b.units[0].path[0].date = 'soon' }, /readable date/) && bad(b => { delete b.phases[0].camera }, /no camera/) && bad(b => { b.phases[0].camera.move = 'spin' }, /not one of/));
  ok('refused: not a battle at all', validate([]).faults.length === 1);
  // the page: written from flat land without the network, deterministic, with the film and params contract
  const land = await landFor(T.N, { flat: true }), html = page(T.N, land, { seconds: 12, w: 320, h: 180, look: 'ink' });
  ok('the page keeps window.film = { seconds, ready, draw(t), params, set }, with no network, clock or random', /window\.film = \{ seconds: 12, ready: Promise\.resolve\(\), draw\(t\)/.test(html) && /params: C\.params/.test(html) && !/https?:\/\//.test(html) && !/Math\.random|Date\.now|performance\.now/.test(html));
  ok('the same battle makes the same page', html === page(T.N, land, { seconds: 12, w: 320, h: 180, look: 'ink' }));
  // interactive params: valid entries, and set() on each live one changes the state
  const ps = filmParams(T.N, 'ink', 12), names = ps.map(p => p.name);
  ok('film.params lists phase, look, labels, free camera and seconds, each well formed', ['phase', 'look', 'labels', 'free', 'seconds'].every(n => names.includes(n)) && ps.length <= 6 && ps.every(p => p.name && p.label && ['number', 'choice', 'color', 'bool', 'text'].includes(p.type) && typeof p.live === 'boolean' && (p.type !== 'choice' || (p.options.length && p.options.includes(p.value))) && (p.type !== 'number' || (p.min <= p.value && p.value <= p.max))) && /set when made/.test(ps.find(p => !p.live).label));
  const s0 = { t: 0, look: 'ink', labels: true, view: { free: false, az: 0, el: 0, zoom: 0 } };
  const live = ps.filter(p => p.live), flips = { phase: ps[0].options[1], look: 'night', labels: false, free: true };
  ok('set() on each live param changes the state (phase jumps t to its start)', live.every(p => applySet(s0, { [p.name]: flips[p.name] }, k, ps).changed.includes(p.name)) && Math.abs(applySet(s0, { phase: ps[0].options[1] }, k, ps).state.t - 10) < 1e-3 && applySet(s0, { seconds: 99 }, k, ps).changed.length === 0);
  const fv = applySet(s0, { free: true }, k, ps).state.view; fv.az = 40; fv.zoom = 0.5;
  ok('the free camera moves the view off the director\'s track, and turning it off returns to it', (() => { const a2 = k.camera(5, flat).pos, b2 = k.camera(5, flat, fv).pos, c2 = k.camera(5, flat, applySet({ ...s0, view: fv }, { free: false }, k, ps).state.view).pos; return Math.hypot(a2[0] - b2[0], a2[2] - b2[2]) > 100 && a2.every((v, i) => Math.abs(v - c2[i]) < 1e-9) })());
  console.log(`battle self-test: ${pass} passed` + (failed ? `, ${failed} failed` : ''));
  return failed;
}
const D_LEN = b => b.phases.length;

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const [cmd, ...rest] = process.argv.slice(2);
  try {
    const { flags, pos } = parse(rest);
    if (cmd === 'make') console.log(await make(pos[0], flags));
    else if (cmd === 'example') console.log(example(pos[0], flags));
    else if (cmd === 'check') console.log(check(pos[0]));
    else if (cmd === 'test') process.exit((await selfTest()) ? 1 : 0);
    else fail('use: node scripts/battle.mjs make <battle.json> --out <folder> [--size 1920x1080] [--seconds auto|60] [--look 1941|ink|paper|night] | example hk1941 --out battle.json | check <battle.json> | test');
  } catch (e) {
    if (e instanceof Refuse) { console.error(e.message); process.exit(e.exit) }
    if (e && e.net) { console.error(`${e.message}. Check the internet connection and try again, use --flat yes, or point ODYSSEUS_TERRAIN_TILES at a folder of tiles`); process.exit(2) }
    if (e && e.plain) { console.error(e.message); process.exit(e.code || 1) }
    throw e;
  }
}
