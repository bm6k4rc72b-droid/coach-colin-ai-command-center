import './oops.js'; // plain-English errors
// Cosmic size comparisons as films: real objects (asteroids, moons, planets, stars, black holes, nebulae, galaxies, the
// observable universe) drawn at their true relative sizes. Free: no AI, no credits, no network, no images.
//   node scripts/scale.mjs make --out <folder> [--from bennu --to "observable universe"] [--pick "earth,jupiter,sun"]
//                               [--line "earth,neptune,sun"] [--seconds 20] [--size 1080x1920] [--palette night|ink|paper|"#bg,#text"]
//                               [--labels yes|no] [--units metric|imperial|both] [--hold 0.6]
//        writes <folder>/film.html (window.film = { seconds, ready, draw(t), params, set(p) }) and prints the render.mjs command.
//        The journey (default): the camera zooms out on a log scale, so each object fills the frame in turn, holds --hold
//        seconds, then shrinks as the next, bigger one arrives around it. --from/--to take the objects between the two
//        (both ends, Earth, the Sun and the Milky Way when in range, then well-known ones spread evenly on the log scale,
//        as many as fit the length); --pick names the stops yourself.
//        --line: the objects in a row at true scale, sitting on one ground line; the camera pans and zooms along the row,
//        holds on each, then pulls back to show the whole row at once.
//        Each object is a shaded disc in its colour hint (stars glow, black holes are a black disc in a bright ring,
//        orbits a thin ring) or a soft glow (nebulae, clusters, galaxies, the cosmic web). A plain label under it gives
//        the name and size ("Jupiter, 139,820 km across"), fitted to the frame. draw(t) depends only on t and the params.
//        The page carries the whole object table, so its params change live in the page (film.set): from, to, pick (or
//        the row's objects), units, labels and hold. The size, length and palette are set when made.
//   node scripts/scale.mjs list [--category star] [--units imperial]   the objects with their sizes, smallest first
//   node scripts/scale.mjs compare earth jupiter       the true ratio in plain words, ready to quote in a script
//   node scripts/scale.mjs test                        self-check (no network, no ffmpeg, no browser)
// Sizes are diameters in metres (black holes: the event horizon; orbits: the orbit), in data/space-objects.json, with a
// colour hint and a source link per object; ten well-known sizes are marked "checked" against NASA or IAU values.
// Built from: LegendaCR/size-of-space (MIT), its object table (data/space-objects.json) and log-scale journey
// (commit ef17ed1c7808de7f36117def4405ca3c566d3a25). Its images and textures are not used; the drawing is our own code.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

class Refuse extends Error { constructor(m, exit = 1) { super(m); this.exit = exit } }
const fail = m => { throw new Refuse(m) };
const here = path.dirname(fileURLToPath(import.meta.url));
export const DATA_FILE = path.join(here, '..', 'data', 'space-objects.json');

// ---------- the core: names, sizes in words, the stops and the log-scale camera ----------
// Self-contained (no outside names), so the film page runs this very code: it is copied in by toString.
export function core(all) {
  const fail = m => { const e = Error(m); e.refuse = true; throw e };
  all = all.slice().sort((a, b) => a.size_m - b.size_m);
  const norm = s => String(s).toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9]/g, '');
  const lev = (a, b) => { const d = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const q = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q } } return d[b.length] };
  function nearest(q) {
    const n = norm(q); let best = null, bd = Infinity;
    for (const o of all) for (const k of [norm(o.id), norm(o.name)]) { const d = k.includes(n) && n.length > 2 ? 0.5 : lev(n, k); if (d < bd) { bd = d; best = o } }
    return best;
  }
  function find(q) {
    const n = norm(q); if (!n) fail('give an object name, for example: earth');
    const o = all.find(o => norm(o.id) === n || norm(o.name) === n);
    if (!o) fail(`unknown object "${q}"; did you mean ${nearest(q).name}? (node scripts/scale.mjs list shows them all)`);
    return o;
  }
  const list = s => [...new Map(String(s).split(',').map(x => x.trim()).filter(Boolean).map(x => { const o = find(x); return [o.id, o] })).values()];

  // words and numbers: as many digits as the whole part needs, at least 3 significant ones (size-of-space's format.ts)
  const LY = 9.4607e15, AU = 1.496e11, MILE = 1609.344, FT = 0.3048;
  const num = v => new Intl.NumberFormat('en-US', { maximumSignificantDigits: Math.min(21, Math.max(3, Math.ceil(Math.log10(Math.abs(v) + 1)))) }).format(v);
  const words = v => v >= 1e12 ? `${num(v / 1e12)} trillion` : v >= 1e9 ? `${num(v / 1e9)} billion` : `${num(v / 1e6)} million`;
  function common(m, units) { // the units both systems share: AU (with a plain conversion, as size-of-space does), light-years
    if (m < 0.05 * LY) return `${num(m / AU)} AU (${units === 'imperial' ? `${words(m / MILE)} miles` : units === 'both' ? `${words(m / 1e3)} km, ${words(m / MILE)} miles` : `${words(m / 1e3)} km`})`;
    if (m < 1e6 * LY) return `${num(m / LY)} light-year${num(m / LY) === '1' ? '' : 's'}`;
    if (m < 1e9 * LY) return `${num(m / 1e6 / LY)} million light-years`;
    return `${num(m / 1e9 / LY)} billion light-years`;
  }
  const metric = m => m < 1000 ? `${num(m)} m` : m < 1e9 ? `${num(m / 1e3)} km` : `${num(m / 1e9)} million km`;
  const imperial = m => m < MILE ? `${num(m / FT)} ft` : m < 1e6 * MILE ? `${num(m / MILE)} miles` : `${num(m / MILE / 1e6)} million miles`;
  function fmtSize(m, units = 'metric') {
    if (!(m > 0)) fail('a size must be a positive number of metres');
    if (m >= 1e12) return common(m, units);
    return units === 'imperial' ? imperial(m) : units === 'both' ? `${metric(m)} (${imperial(m)})` : metric(m);
  }
  const label = (o, units) => `${o.name}, ${fmtSize(o.size_m, units)} across`;
  function parseSize(s) { // a label's number back to metres: "139,820 km" -> 1.3982e8
    const m = /([\d,.]+) (m|km|million km|ft|miles|million miles|AU|light-years?|million light-years|billion light-years)\b/.exec(s); if (!m) return NaN;
    return +m[1].replace(/,/g, '') * { m: 1, km: 1e3, 'million km': 1e9, ft: FT, miles: MILE, 'million miles': MILE * 1e6, AU, 'light-year': LY, 'light-years': LY, 'million light-years': 1e6 * LY, 'billion light-years': 1e9 * LY }[m[2]];
  }
  const bigWords = x => x >= 1e15 ? `${(x / 10 ** Math.floor(Math.log10(x))).toPrecision(2)} x 10^${Math.floor(Math.log10(x))}` : x >= 1e6 ? words(+x.toPrecision(3)) : null;
  const times = x => bigWords(x) || (x < 100 ? x.toPrecision(3) : num(Math.round(x)));
  const bare = o => o.name.replace(/^The /, '');
  // "the Milky Way", "the Orbit of Earth": names of places and structures take "the" in a sentence
  const theName = o => /^The /.test(o.name) ? o.name : /(Galaxy|Nebula|Cloud|Group|Cluster|Supercluster|Wall|Void|Wave|Belt|Way|Universe|Heliosphere)$|^Orbit of/.test(o.name) ? 'The ' + o.name : o.name;
  const inSentence = (o, first) => first ? theName(o) : theName(o).replace(/^The /, 'the ');
  const plural = o => /^[A-Z][a-z]+$/.test(bare(o)) && !/s$/.test(bare(o)) ? `${bare(o)}s` : `copies of ${inSentence(o, false)}`;
  const solid = o => ['disc', 'star', 'hole'].includes(o.draw);
  function compare(a, b) {
    const [small, big] = a.size_m <= b.size_m ? [a, b] : [b, a], r = big.size_m / small.size_m;
    if (r < 1.05) return `${inSentence(a, true)} and ${inSentence(b, false)} are about the same width (${fmtSize(a.size_m)} and ${fmtSize(b.size_m)} across).`;
    const head = `${inSentence(big, true)} is ${times(r)} times as wide as ${inSentence(small, false)}`;
    if (solid(big) && solid(small)) { const v = r ** 3; return `${head}; about ${times(v < 100 ? Math.round(v * 10) / 10 : Math.round(v))} ${plural(small)} would fit inside it.` }
    return `${head}; about ${bigWords(r) || num(Math.round(r))} ${plural(small)} side by side would span it.`;
  }

  // the timeline: keys are the camera's resting places. L = ln(the width, in metres, that fills F of the frame's short
  // side); cx = the camera's x in metres (the row). Travel between two keys eases L with smootherstep (no jolt at either end).
  const MIN_TRAVEL = 1.2;
  const maxStops = (seconds, hold) => Math.max(2, Math.floor((seconds - 0.3 - Math.max(0, 1.2 - hold) + MIN_TRAVEL) / (hold + MIN_TRAVEL)));
  function timeline(keys, { seconds, hold }) {
    const n = keys.length; if (n < 2) fail('a film needs at least two objects');
    const holds = keys.map((_, i) => i === 0 ? hold + 0.3 : i === n - 1 ? Math.max(hold, 1.2) : hold);
    const travel = seconds - holds.reduce((a, b) => a + b, 0);
    if (travel < MIN_TRAVEL * (n - 1)) fail(`${n} stops do not fit ${seconds} s with hold ${hold}; at most ${maxStops(seconds, hold)} fit: pick fewer, or a longer --seconds`);
    // every travel gets the minimum, and the time left over is shared out by how far it zooms (a longer zoom, more time)
    const w = keys.slice(1).map((k, i) => Math.sqrt(Math.abs(k.L - keys[i].L)) + 0.4), sw = w.reduce((a, b) => a + b, 0), spare = travel - MIN_TRAVEL * (n - 1);
    let t = 0; const out = [];
    keys.forEach((k, i) => { const t0 = t; t += holds[i]; out.push({ ...k, t0, t1: t }); if (i < n - 1) t += MIN_TRAVEL + spare * w[i] / sw });
    out[n - 1].t1 = seconds;
    return out;
  }
  // the share of a travel done at u (0 to 1), for a zoom of A (in ln units). A long zoom flies through the empty middle in
  // the first 48 % of the time, then lands over the last LAND ln units in the other 52 %, slowing to rest: that is where
  // the next object comes into the frame, so it arrives slowly enough to read. Both pieces are cubic Hermite curves that
  // meet with the same speed, and the camera is at rest at both ends. A short zoom is a plain smoothstep.
  const LAND = 2.2;
  function glide(A, u) {
    const h = (p0, v0, p1, v1, T, x) => (2 * x ** 3 - 3 * x ** 2 + 1) * p0 + (x ** 3 - 2 * x ** 2 + x) * T * v0 + (-2 * x ** 3 + 3 * x ** 2) * p1 + (x ** 3 - x ** 2) * T * v1;
    if (A < 1.7 * LAND) return u * u * (3 - 2 * u);
    const T1 = 0.48, T2 = 0.52, V = 2 * LAND / T2;
    return (u <= T1 ? h(0, 0, A - LAND, V, T1, u / T1) : h(A - LAND, V, A, 0, T2, (u - T1) / T2)) / A;
  }
  function camera(keys, t) {
    const n = keys.length; t = Math.min(Math.max(+t || 0, 0), keys[n - 1].t1);
    for (let i = 0; i < n; i++) {
      const k = keys[i];
      if (t >= k.t0 && t <= k.t1) return { L: k.L, cx: k.cx, k: i, u: 0, hold: true };
      if (i + 1 < n && t > k.t1 && t < keys[i + 1].t0) {
        const b = keys[i + 1], u = (t - k.t1) / (b.t0 - k.t1), e = glide(Math.abs(b.L - k.L), u), L = k.L + (b.L - k.L) * e;
        // pan in step with the zoom (so the pan's speed on screen stays even); plain easing when the size hardly changes
        const pan = Math.abs(b.L - k.L) > 0.05 ? (Math.exp(L - k.L) - 1) / (Math.exp(b.L - k.L) - 1) : e;
        return { L, cx: k.cx + (b.cx - k.cx) * pan, k: i, u, hold: false };
      }
    }
    return { L: keys[n - 1].L, cx: keys[n - 1].cx, k: n - 1, u: 0, hold: true };
  }

  // choosing the stops
  const FAMOUS = ['bennu', 'halley', 'phobos', 'ceres', 'pluto', 'moon', 'mars', 'earth', 'neptune', 'jupiter', 'sun', 'sirius', 'pollux', 'sgra', 'arcturus', 'rigel', 'earthorbit', 'betelgeuse', 'uyscuti', 'solarsystem', 'oort', 'ring', 'orion', 'omegacen', 'lmc', 'milkyway', 'andromeda', 'ic1101', 'localgroup', 'laniakea', 'universe'];
  const ANCHORS = ['earth', 'sun', 'milkyway'];
  const PACE = 2.5; // seconds per stop when the stops are chosen for you
  function chooseStops({ from, to, pick, seconds, hold }) {
    let cap = maxStops(seconds, hold);
    if (pick) {
      const got = list(pick).sort((a, b) => a.size_m - b.size_m);
      if (got.length < 2) fail('pick needs at least two different objects, like "earth,jupiter,sun"');
      if (got.length > cap) fail(`pick has ${got.length} objects; at most ${cap} fit ${seconds} s with hold ${hold}: pick fewer, or a longer --seconds`);
      return got;
    }
    cap = Math.min(cap, Math.max(2, Math.round(seconds / PACE)));
    let a = find(from || 'bennu'), b = find(to || 'observable universe'); if (a.size_m > b.size_m) [a, b] = [b, a];
    if (a.id === b.id) fail('from and to are the same object; give two different ones');
    const range = all.filter(o => o.size_m >= a.size_m && o.size_m <= b.size_m);
    let pool = range.filter(o => o === a || o === b || FAMOUS.includes(o.id));
    if (pool.length < Math.min(4, range.length)) pool = range;
    if (pool.length <= cap) return pool;
    // both ends and the anchors a viewer measures by, then as many more as fit: each time the one nearest the middle of
    // the widest gap left on the log scale
    const ln = o => Math.log(o.size_m), out = [a, b, ...pool.filter(o => ANCHORS.includes(o.id) && o !== a && o !== b)].slice(0, cap).sort((x, y) => x.size_m - y.size_m);
    while (out.length < cap) {
      let gi = -1, gw = 0; for (let i = 0; i + 1 < out.length; i++) { const w = ln(out[i + 1]) - ln(out[i]); if (w > gw && pool.some(o => o.size_m > out[i].size_m && o.size_m < out[i + 1].size_m)) { gw = w; gi = i } }
      if (gi < 0) break;
      const mid = (ln(out[gi]) + ln(out[gi + 1])) / 2, c = pool.filter(o => o.size_m > out[gi].size_m && o.size_m < out[gi + 1].size_m).sort((x, y) => Math.abs(ln(x) - mid) - Math.abs(ln(y) - mid))[0];
      out.splice(gi + 1, 0, c);
    }
    return out;
  }

  // the whole plan of a film from its settings: the stops, where each body sits, and the camera's keys
  function plan(o) {
    const seconds = +o.seconds, hold = +o.hold, units = o.units || 'metric', labels = o.labels !== false, W = +o.W, H = +o.H;
    if (!(seconds > 0)) fail('--seconds must be a number above 0');
    if (!(hold >= 0)) fail('--hold must be 0 or more seconds');
    if (!['metric', 'imperial', 'both'].includes(units)) fail('--units must be metric, imperial or both');
    const minDim = Math.min(W, H), F = H > W ? 0.62 : 0.5, line = !!o.line;
    let objs;
    if (line) { objs = list(o.line); if (objs.length < 2) fail('--line needs at least two different objects, like --line "earth,neptune,sun"') }
    else objs = chooseStops({ from: o.from, to: o.to, pick: o.pick, seconds, hold });
    // positions: a world line, each object just beside the one before (a gap of an eighth of the bigger one), on a shared
    // centre line (the journey) or a shared ground line (the row)
    let x = 0; const xs = objs.map((b, i) => { if (i) x += objs[i - 1].size_m / 2 + 0.25 * Math.max(objs[i - 1].size_m, b.size_m) / 2 + b.size_m / 2; return x });
    // the row rests on each object alone; the journey rests on each object beside the one before it (the pair fills 90 %
    // of the width, and never more than F of the short side), with the comparison as a second line under the label
    const keys = objs.map((b, i) => {
      if (line || !i) return { L: Math.log(b.size_m), cx: xs[i], label: labels ? label(b, units) : '', sub: '' };
      const p = objs[i - 1], left = xs[i - 1] - p.size_m / 2, right = xs[i] + b.size_m / 2;
      return { L: Math.log(Math.max(b.size_m, (right - left) * F * minDim / (0.9 * W))), cx: (left + right) / 2, label: labels ? label(b, units) : '', sub: labels ? `${times(b.size_m / p.size_m)} times as wide as ${inSentence(p, false)}` : '' };
    });
    if (line) { // the pull-back: the whole row fills 90 % of the width
      const left = xs[0] - objs[0].size_m / 2, right = xs.at(-1) + objs.at(-1).size_m / 2, rowW = right - left;
      const names = objs.map((b, i) => inSentence(b, i === 0)), joined = names.slice(0, -1).join(', ') + ' and ' + names.at(-1);
      keys.push({ L: Math.log(Math.max(rowW * F * minDim / (0.9 * W), objs.reduce((a, b) => Math.max(a, b.size_m), 0) * 1.15)), cx: (left + right) / 2, label: labels ? `${joined}, to scale` : '', sub: '' });
      if (keys.length > maxStops(seconds, hold)) fail(`--line has ${objs.length} objects and a pull-back; at most ${maxStops(seconds, hold) - 1} objects fit ${seconds} s with hold ${hold}: fewer, or a longer --seconds`);
    }
    return { plan: timeline(keys, { seconds, hold }), bodies: objs.map((b, i) => ({ id: b.id, d: b.size_m, x: xs[i], draw: b.draw, c: b.colour, cs: b.colours })), objs, W, H, F, minDim, line, seconds, hold, units, labels };
  }
  return { all, find, nearest, num, fmtSize, label, parseSize, compare, maxStops, timeline, camera, glide, chooseStops, plan, inSentence, FAMOUS, ANCHORS };
}

// ---------- the data ----------
let C;
export function loadObjects(file = DATA_FILE) {
  if (!fs.existsSync(file)) fail(`the object table is missing: ${file}`);
  return JSON.parse(fs.readFileSync(file, 'utf8')).objects.slice().sort((a, b) => a.size_m - b.size_m);
}
export const api = () => C || (C = core(loadObjects()));

// ---------- the film page ----------
export const PALETTES = { night: ['#05060a', '#ece6da'], ink: ['#11151a', '#f2ede2'], paper: ['#ece5d6', '#1c1915'] };
export function parsePalette(p) {
  if (!p) return PALETTES.night;
  if (PALETTES[p]) return PALETTES[p];
  const l = String(p).split(',').map(s => s.trim());
  if (l.length !== 2 || !l.every(s => /^#[0-9a-f]{6}$/i.test(s))) fail(`--palette: a name (${Object.keys(PALETTES).join(', ')}) or "#background,#text" like "#05060a,#ece6da"`);
  return l;
}
// the make flags as plan settings
export function settings(f) {
  const m = /^(\d+)x(\d+)$/.exec(f.size || '1080x1920'); if (!m) fail('--size must look like 1080x1920');
  if (f.line && (f.pick || f.from || f.to)) fail('--line names its own objects; leave out --pick, --from and --to');
  return { from: f.from || 'bennu', to: f.to || 'observable universe', pick: f.pick || '', line: f.line || '', seconds: +(f.seconds || 20), hold: +(f.hold ?? 0.6), units: f.units || 'metric', labels: !/^(no|false|0)$/i.test(f.labels || 'yes'), W: +m[1], H: +m[2] };
}
export function build(f) { const o = settings(f); return { ...api().plan(o), opts: o, pal: parsePalette(f.palette) } }

// in the page: the drawing. Pure: every frame is painted from t and the current plan alone.
function painter(cv, pal, getS, camera) {
  // a star's halo and a black hole's glow reach out by most of the body's radius, but never more than a fifth of the
  // short side: a huge star just off screen would otherwise tint the whole frame
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, half = Math.hypot(W, H) / 2, GLOW = Math.min(W, H) * 0.2;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (h, k, to) => { const a = rgb(h), b = to ? rgb(to) : (k > 0 ? [255, 255, 255] : [0, 0, 0]), q = Math.abs(k); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * q)).join(',')})` };
  const rgba = (h, a) => `rgba(${rgb(h).join(',')},${a})`;
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 };
  const stars = Array.from({ length: Math.round(W * H / 5200) }, () => [rnd() * W, rnd() * H, 0.8 + rnd() * 1.4, 0.2 + rnd() * 0.5]);
  const clamp = v => Math.min(1, Math.max(0, v)), sm = v => { v = clamp(v); return v * v * (3 - 2 * v) };
  function body(b, X, Y, r, alpha) {
    g.globalAlpha = alpha;
    if (b.draw === 'glow') {
      const gr = g.createRadialGradient(X, Y, 0, X, Y, r), c0 = b.cs[1] || b.c, c1 = b.cs[0], c2 = b.cs[2] || b.cs[0];
      gr.addColorStop(0, rgba(c0, 0.95)); gr.addColorStop(0.12, rgba(c0, 0.7)); gr.addColorStop(0.45, rgba(c1, 0.38)); gr.addColorStop(0.8, rgba(c2, 0.12)); gr.addColorStop(1, rgba(c2, 0));
      g.fillStyle = gr; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill();
    } else if (b.draw === 'ring') {
      g.strokeStyle = b.c; g.lineWidth = Math.max(1.5, r * 0.006); g.beginPath(); g.arc(X, Y, r, 0, 7); g.stroke();
      g.fillStyle = b.cs[0]; g.beginPath(); g.arc(X, Y, Math.max(2.5, r * 0.012), 0, 7); g.fill();
    } else if (b.draw === 'hole') {
      const o = r + Math.min(r * 0.9, GLOW), gr = g.createRadialGradient(X, Y, r * 0.95, X, Y, o);
      gr.addColorStop(0, rgba(b.cs[1], 0.95)); gr.addColorStop(Math.min(0.5, r * 0.11 / (o - r * 0.95)), rgba(b.cs[0], 0.7)); gr.addColorStop(1, rgba(b.cs[2], 0));
      g.fillStyle = gr; g.beginPath(); g.arc(X, Y, o, 0, 7); g.fill();
      g.fillStyle = '#000'; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill();
    } else if (b.draw === 'star') {
      const o = r + Math.min(r * 0.8, GLOW), halo = g.createRadialGradient(X, Y, r * 0.9, X, Y, o);
      halo.addColorStop(0, rgba(b.cs[0], 0.45)); halo.addColorStop(1, rgba(b.cs[0], 0));
      g.fillStyle = halo; g.beginPath(); g.arc(X, Y, o, 0, 7); g.fill();
      const gr = g.createRadialGradient(X, Y, 0, X, Y, r);
      gr.addColorStop(0, mix(b.c, 0.55)); gr.addColorStop(0.7, b.c); gr.addColorStop(1, mix(b.c, -0.12, b.cs[2] || b.cs[0]));
      g.fillStyle = gr; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill();
    } else { // a solid body lit from the top left
      const gr = g.createRadialGradient(X - r * 0.38, Y - r * 0.42, r * 0.05, X - r * 0.1, Y - r * 0.12, r * 1.25);
      gr.addColorStop(0, mix(b.c, 0.32)); gr.addColorStop(0.45, b.c); gr.addColorStop(0.78, mix(b.c, -0.5)); gr.addColorStop(1, mix(b.c, -0.88));
      g.fillStyle = gr; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  }
  function text(S, key, a) {
    const s = key.label; if (!s || a <= 0) return;
    const fs0 = Math.round(S.minDim * 0.052), maxW = W * 0.88, base = H / 2 + S.F * S.minDim / 2, font = px => `600 ${px}px "Segoe UI", system-ui, Helvetica, Arial, sans-serif`;
    g.globalAlpha = a; g.fillStyle = pal[1]; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = font(fs0); let px = Math.min(fs0, fs0 * maxW / g.measureText(s).width), lines = [s];
    // too long for one line at full size: break at the last comma (the name, then the size)
    if (px < fs0 * 0.97 && s.includes(', ')) { const i = s.lastIndexOf(', '); lines = [s.slice(0, i + 1), s.slice(i + 2)]; px = Math.min(fs0, ...lines.map(l => fs0 * maxW / g.measureText(l).width)) }
    px = Math.floor(px);
    // the comparison with the object before ("566 times as wide as Phobos"): a smaller second line, fitted the same way
    const sub = key.sub, sp0 = Math.round(fs0 * 0.66); g.font = font(sp0); const sp = sub ? Math.floor(Math.min(sp0, sp0 * maxW / g.measureText(sub).width)) : 0;
    const y0 = Math.min(base + fs0 * 1.7, H - fs0 * 0.6 - (lines.length - 1) * px * 1.2 - (sub ? sp * 1.5 : 0));
    g.font = font(px); lines.forEach((l, i) => g.fillText(l, W / 2, y0 + i * px * 1.2));
    if (sub) { g.globalAlpha = a * 0.78; g.font = font(sp); g.fillText(sub, W / 2, y0 + (lines.length - 1) * px * 1.2 + sp * 1.5) }
    g.globalAlpha = 1;
  }
  return t => {
    const S = getS(), K = S.plan, cam = camera(K, t), ppm = S.F * S.minDim / Math.exp(cam.L), base = H / 2 + S.F * S.minDim / 2;
    g.fillStyle = pal[0]; g.fillRect(0, 0, W, H);
    for (const [x, y, r, a] of stars) { g.fillStyle = rgba(pal[1], a * 0.5); g.fillRect(x, y, r, r) }
    for (const b of S.bodies.slice().sort((p, q) => q.d - p.d)) { // biggest at the back
      const r = b.d / 2 * ppm; if (r < 0.35 || r > 4e5) continue;
      const X = W / 2 + (b.x - cam.cx) * ppm, Y = S.line ? base - r : H / 2, reach = b.draw === 'hole' ? 1.9 : b.draw === 'star' ? 1.8 : 1;
      if (X + r * reach < 0 || X - r * reach > W || Y + r * reach < 0 || Y - r * reach > H) continue;
      // every body is drawn whole and solid at true scale (it slides in from the side); only specks under a pixel fade out
      const a = sm((r - 0.35) / 1.5);
      if (a > 0.003) body(b, X, Y, r, a);
    }
    if (S.labels) {
      if (cam.hold) text(S, K[cam.k], 1);
      else { text(S, K[cam.k], 1 - sm(cam.u / 0.35)); text(S, K[cam.k + 1], sm((cam.u - 0.65) / 0.35)) }
    }
  };
}

// the viewer's settings (the shared contract read by the player page): live ones change in the page, film.set(...)
export function paramsFor(B) {
  const o = B.opts, names = api().all.map(x => x.name), U = { name: 'units', label: 'Units', type: 'choice', options: ['metric', 'imperial', 'both'], value: o.units, live: true },
    Lb = { name: 'labels', label: 'Labels', type: 'bool', value: o.labels, live: true }, Hd = { name: 'hold', label: 'Hold on each (s)', type: 'number', min: 0, max: 3, step: 0.1, value: o.hold, live: true };
  if (B.line) return [{ name: 'line', label: 'Objects in the row (names, commas)', type: 'text', value: B.objs.map(x => x.name).join(', '), live: true }, U, Lb, Hd];
  return [{ name: 'from', label: 'From', type: 'choice', options: names, value: api().find(o.from).name, live: true }, { name: 'to', label: 'To', type: 'choice', options: names, value: api().find(o.to).name, live: true },
    { name: 'pick', label: 'Or pick the stops (names, commas)', type: 'text', value: o.pick ? B.objs.map(x => x.name).join(', ') : '', live: true }, U, Lb, Hd];
}

export function page(B) {
  const data = api().all.map(o => ({ id: o.id, name: o.name, size_m: o.size_m, category: o.category, draw: o.draw, colour: o.colour, colours: o.colours }));
  return `<!doctype html><html><head><meta charset="utf-8"><title>scale ${B.line ? 'row' : 'journey'}: ${B.objs.map(o => o.name).join(', ')}</title>
<style>html,body{margin:0;background:${B.pal[0]};overflow:hidden}canvas{display:block}</style></head><body>
<canvas id="c" width="${B.W}" height="${B.H}" style="width:${B.W}px;height:${B.H}px"></canvas>
<!-- scale.mjs: true relative sizes from data/space-objects.json (LegendaCR/size-of-space, MIT). draw(t) depends only on t and the params. -->
<script>
(() => {
const DATA = ${JSON.stringify(data)};
const C = (${core.toString()})(DATA);
let opts = ${JSON.stringify(B.opts)}, S = C.plan(opts), last = 0;
const draw = (${painter.toString()})(document.getElementById('c'), ${JSON.stringify(B.pal)}, () => S, C.camera);
const params = ${JSON.stringify(paramsFor(B))};
window.film = { seconds: S.seconds, ready: document.fonts ? document.fonts.ready : Promise.resolve(), params,
  draw(t) { last = t; draw(t) },
  // live settings: a change that would not fit (too many stops for the length, an unknown name) is refused and nothing changes
  set(p) {
    const next = { ...opts };
    for (const [k, v] of Object.entries(p || {})) { if (!params.some(q => q.name === k && q.live)) { console.warn('scale: ' + k + ' is set when made'); return false } next[k] = k === 'hold' ? +v : k === 'labels' ? !!v : String(v) }
    if (('from' in (p || {}) || 'to' in (p || {})) && !('pick' in p)) next.pick = '';
    let plan; try { plan = C.plan(next) } catch (e) { console.warn('scale: ' + e.message); return false }
    opts = next; S = plan; for (const q of params) if (q.name in p) q.value = p[q.name];
    draw(last); return true;
  },
  state() { return { opts, stops: S.objs.map(o => o.name), labels: S.plan.map(k => k.label) } } };
window.film.draw(0);
})();
</script></body></html>`;
}

// ---------- commands ----------
function parse(argv) {
  const flags = {}, pos = [];
  for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) { const v = argv[i + 1]; if (v === undefined || v.startsWith('--')) fail(`${a} needs a value`); flags[a.slice(2)] = v; i++ } else pos.push(a) }
  return { flags, pos };
}
const posix = p => p.replace(/\\/g, '/');
function make(f) {
  if (!f.out) fail('--out <folder> is needed');
  const B = build(f); fs.mkdirSync(f.out, { recursive: true }); const file = path.join(f.out, 'film.html'); fs.writeFileSync(file, page(B));
  const scripts = posix(path.relative(process.cwd(), here) || '.');
  return [`wrote ${file} (${B.line ? 'a row' : 'a journey'}, ${B.W}x${B.H}, ${B.seconds} s, ${B.objs.length} objects; live params: ${paramsFor(B).map(p => p.name).join(', ')})`,
    ...B.plan.map(k => `  ${k.t0.toFixed(1).padStart(5)} s  ${k.label || '(no label)'}`),
    `make the MP4: node ${scripts}/render.mjs "${posix(file)}" "${posix(path.join(f.out, 'scale.mp4'))}" --shape ${B.W}x${B.H} --fps 30`].join('\n');
}
function listCmd(f) {
  const { all, fmtSize } = api(), cats = [...new Set(all.map(o => o.category))];
  if (f.category && !cats.includes(f.category)) fail(`unknown category "${f.category}"; the categories are ${cats.join(', ')}`);
  const l = all.filter(o => !f.category || o.category === f.category);
  return [`${l.length} objects, smallest first (sizes are diameters):`, ...l.map(o => `  ${o.id.padEnd(14)} ${o.name.padEnd(36)} ${fmtSize(o.size_m, f.units).padEnd(28)} ${o.category}${o.checked ? '  (checked)' : ''}`)].join('\n');
}

// runs a film page in Node with a recording stand-in for the canvas: what was drawn, in order (no browser needed)
export function runPage(html) {
  const ops = [], noop = () => { }, ctx = new Proxy({ measureText: s => ({ width: s.length * 0.5 * (+/(\d+)px/.exec(ctx.font || '10px')[1]) }), createRadialGradient: () => ({ addColorStop: noop }), font: '10px' }, {
    get: (o, k) => k in o ? o[k] : (...a) => { ops.push(k + ':' + a.map(v => typeof v === 'number' ? Math.round(v * 10) / 10 : v).join(',')) }, set: (o, k, v) => { o[k] = v; if (k === 'globalAlpha') ops.push('alpha:' + v); return true } });
  const canvas = { width: +/width="(\d+)"/.exec(html)[1], height: +/height="(\d+)"/.exec(html)[1], getContext: () => ctx };
  const sb = { console: { warn: noop, log: noop }, document: { getElementById: () => canvas, fonts: { ready: Promise.resolve() } }, Intl, Math, JSON, Object, Array, Map, Set, Number, String, Error, Promise, Proxy };
  sb.window = sb; vm.createContext(sb); vm.runInContext(/<script>([\s\S]*)<\/script>/.exec(html)[1], sb, { timeout: 10000 });
  return { film: sb.window.film, frame: t => { ops.length = 0; sb.window.film.draw(t); return ops.join('|') } };
}

function selfTest() {
  let pass = 0, failed = 0; const ok = (name, c) => { let v = false; try { v = typeof c === 'function' ? !!c() : !!c } catch { } if (v) pass++; else failed++; console.log((v ? 'ok   ' : 'FAIL ') + name) };
  const A = api(), { all, find, compare, camera, label, parseSize, chooseStops, maxStops, FAMOUS, ANCHORS } = A;
  ok(`data: ${all.length} objects load, each with a name, a category, a colour hint and a source`, all.length > 50 && all.every(o => o.name && o.category && /^#[0-9a-f]{6}$/i.test(o.colour) && /^https:\/\//.test(o.source)));
  ok('data: every size is a positive number of metres, recorded as a diameter', all.every(o => Number.isFinite(o.size_m) && o.size_m > 0 && o.size_is === 'diameter'));
  ok('data: the sizes run from metres (Bennu, 490 m) to the observable universe (8.8e26 m)', all[0].size_m >= 100 && all[0].size_m < 1000 && all.at(-1).size_m > 8e26 && all.at(-1).size_m < 9e26);
  const near = (a, b, tol) => Math.abs(a / b - 1) < tol, D = id => find(id).size_m;
  for (const [id, want] of [['earth', 12742e3], ['moon', 3474.8e3], ['sun', 1.3914e9], ['jupiter', 139822e3], ['ceres', 939.4e3], ['bennu', 490], ['sgra', 2.54e10]])
    ok(`data: ${id} is ${want.toExponential(4)} m across, within 1 % (NASA / IAU)`, near(D(id), want, 0.01));
  ok('data: ten well-known sizes carry a spot-check note', all.filter(o => o.checked).length === 10);
  // compare
  ok('compare: Jupiter is 11.0 times as wide as Earth, about 1,321 Earths inside', compare(find('earth'), find('jupiter')) === 'Jupiter is 11.0 times as wide as Earth; about 1,321 Earths would fit inside it.');
  ok('compare: the Sun is 109 times as wide as Earth, about 1.3 million Earths inside', /^The Sun is 109 times as wide as Earth; about 1\.3 million Earths would fit inside it\.$/.test(compare(find('sun'), find('earth'))));
  ok('compare: Earth is 3.67 times as wide as the Moon, about 49 Moons inside', /^Earth is 3\.67 times as wide as the Moon; about 49\.\d Moons would fit inside it\.$/.test(compare(find('moon'), find('earth'))));
  ok('compare: a galaxy is spanned side by side, not filled', /^The Andromeda Galaxy is 2\.20 times as wide as the Milky Way; about 2 copies of the Milky Way side by side would span it\.$/.test(compare(find('milky way'), find('andromeda'))));
  ok('compare: order does not matter', compare(find('earth'), find('jupiter')) === compare(find('jupiter'), find('earth')));
  // the log zoom: during each hold the current object is F of the short side; travels are smooth and continuous
  for (const [nm, f] of [['journey', { seconds: '20', hold: '0.6' }], ['picked journey', { pick: 'earth,jupiter,sun,betelgeuse', seconds: '12', hold: '0.8', size: '1920x1080' }], ['row', { line: 'earth,neptune,jupiter,sun', seconds: '14', hold: '0.6' }]]) {
    const B = build(f), K = B.plan, want = B.F * B.minDim;
    ok(`${nm}: ${K.length} stops fill ${B.seconds} s, in order, each hold at least --hold long`, Math.abs(K.at(-1).t1 - B.seconds) < 1e-6 && K.every((k, i) => k.t1 - k.t0 >= +f.hold - 1e-3 && (!i || k.t0 > K[i - 1].t1)));
    ok(`${nm}: during every hold the object keeps its size (within 0.5 %), is wholly in the frame and fills 40 % to 100 % of ${Math.round(want)} px`, B.bodies.every((b, i) => { const k = K[i], at = t => { const c = camera(K, t), ppm = want / Math.exp(c.L); return { px: b.d * ppm, X: B.W / 2 + (b.x - c.cx) * ppm } }, s0 = at(k.t0);
      for (let t = k.t0; t <= k.t1; t += 1 / 60) { const s = at(t); if (Math.abs(s.px / s0.px - 1) > 0.005 || s.X - s.px / 2 < 0 || s.X + s.px / 2 > B.W || s.px > want * 1.0001 || s.px < want * 0.4) return false } return true }));
    if (!B.line) ok(`${nm}: at each hold the object before sits just to its left, on screen (${B.bodies.slice(1).filter((b, i) => b.d / B.bodies[i].d < 2000).length} of ${B.bodies.length - 1} pairs are at least a pixel wide at true scale)`, B.bodies.slice(1).every((b, i) => { const p = B.bodies[i], k = K[i + 1], ppm = want / Math.exp(k.L), Xp = B.W / 2 + (p.x - k.cx) * ppm, Xb = B.W / 2 + (b.x - k.cx) * ppm;
      return Xp + p.d / 2 * ppm < Xb - b.d / 2 * ppm && Xp - p.d / 2 * ppm >= 0 && (Xb - b.d / 2 * ppm) - (Xp + p.d / 2 * ppm) <= 0.13 * b.d * ppm }));
    // smooth: the zoom's speed changes gradually (no step in speed from one 1/120 s to the next, which a jump or a
    // corner in the easing would make), and the zoom only ever goes one way between two stops
    let dv = 0, top = 0, oneWay = true, p0 = camera(K, 0), p1 = camera(K, 1 / 120);
    for (let t = 2 / 120; t <= B.seconds; t += 1 / 120) { const c = camera(K, t); top = Math.max(top, Math.abs(c.L - p1.L)); dv = Math.max(dv, Math.abs((c.L - p1.L) - (p1.L - p0.L))); if (c.k === p1.k && !c.hold && Math.sign(c.L - p1.L) * Math.sign(K[c.k + 1].L - K[c.k].L) < 0) oneWay = false; p0 = p1; p1 = c }
    ok(`${nm}: the zoom never jumps and only goes one way (its speed changes by at most ${(dv / top * 100).toFixed(1)} % of its top speed per 1/120 s; limit 8 %)`, dv <= 0.08 * top && oneWay);
    // no wash and no hard edges, every frame at 30 fps: no body, halo included, ever covers the whole frame (each slides
    // in from the side), and in the page itself every body bigger than a speck is drawn solid (alpha 1)
    // and the only rectangles drawn are the background and the star dots
    ok(`${nm}: every frame at 30 fps: no body covers the whole frame, bodies are solid, no rectangle but the background and stars`, () => {
      const P = runPage(page(B)), base = B.H / 2 + B.F * B.minDim / 2;
      for (let t = 0; t <= B.seconds; t += 1 / 30) {
        const c = camera(K, t), ppm = want / Math.exp(c.L);
        for (const b of B.bodies) { const r0 = b.d / 2 * ppm, r = r0 + (b.draw === 'star' || b.draw === 'hole' ? Math.min(r0 * 0.9, B.minDim * 0.2) : 0), X = B.W / 2 + (b.x - c.cx) * ppm, Y = B.line ? base - r0 : B.H / 2; if ([[0, 0], [B.W, 0], [0, B.H], [B.W, B.H]].every(([x, y]) => Math.hypot(x - X, y - Y) < r)) return false }
        let alpha = 1; for (const op of P.frame(t).split('|')) {
          const k = op.slice(0, op.indexOf(':')), v = op.slice(op.indexOf(':') + 1).split(',').map(Number);
          if (k === 'alpha') alpha = v[0];
          else if (k === 'fillRect' && !(v[2] <= 3 && v[3] <= 3) && !(v[0] === 0 && v[1] === 0 && v[2] === B.W && v[3] === B.H)) return false;
          else if (k === 'arc' && v[2] > 4 && alpha < 0.999) return false; // a speck fades below 1.85 px; its halo reaches 1.9 times that
        }
      } return true });
    ok(`${nm}: the camera rests exactly at both ends of each travel (no pop into a hold)`, K.slice(1).every((k, i) => { const a = camera(K, K[i].t1 + 1e-7), b = camera(K, k.t0 - 1e-7); return Math.abs(a.L - K[i].L) < 1e-6 && Math.abs(b.L - k.L) < 1e-6 && Math.abs(b.cx - k.cx) <= 1e-6 * Math.max(1, Math.abs(k.cx)) }));
  }
  ok('journey: Bennu to the observable universe in 20 s: 8 stops (one per 2.5 s), both ends, Earth, the Sun and the Milky Way, well-known stops in size order', () => { const s = chooseStops({ from: 'bennu', to: 'observable universe', seconds: 20, hold: 0.6 }); return s[0].id === 'bennu' && s.at(-1).id === 'universe' && s.length === 8 && s.every(o => FAMOUS.includes(o.id)) && ANCHORS.every(id => s.some(o => o.id === id)) && s.every((o, i) => !i || o.size_m > s[i - 1].size_m) });
  // labels: the number shown is the number in the data
  ok('labels: "Jupiter, 139,820 km across"', label(find('jupiter')) === 'Jupiter, 139,820 km across');
  ok('labels: imperial and both units', label(find('earth'), 'imperial') === 'Earth, 7,918 miles across' && label(find('earth'), 'both') === 'Earth, 12,742 km (7,918 miles) across' && label(find('bennu'), 'imperial') === 'Bennu, 1,608 ft across');
  ok('labels: big things in light-years', label(find('milky way')) === 'Milky Way, 100,000 light-years across' && label(find('universe')) === 'Observable Universe, 93 billion light-years across');
  for (const units of ['metric', 'imperial', 'both']) ok(`labels (${units}): every object's label reads back to its size within rounding`, all.every(o => near(parseSize(label(o, units)), o.size_m, 0.006)));
  // the page itself, run in Node with a recording canvas
  const jB = build({ seconds: '20' }), rB = build({ line: 'earth,neptune,sun', seconds: '12', units: 'both' }), jh = page(jB), rh = page(rB);
  ok('page: keeps the film contract and needs no network', [jh, rh].every(h => /window\.film = \{ seconds: S\.seconds, ready/.test(h) && /draw\(t\)/.test(h) && !/(src|href)=["']?https?:/.test(h)));
  const J = runPage(jh), R = runPage(rh);
  const said = f => f.split('|').filter(s => s.startsWith('fillText:')).map(s => s.slice(9).replace(/,[\d.]+,[\d.]+$/, '')).join(' '); // a long label may wrap after its comma
  ok('page: the labels drawn are the labels of the data', said(R.frame(0)) === 'Earth, 12,742 km (7,918 miles) across' && said(J.frame(0)) === 'Bennu, 490 m across' && /^Observable Universe, 93 billion light-years across \S+ times as wide as the \w/.test(said(J.frame(20))));
  ok('page: the same t draws the same frame, another t another', J.frame(7.3) === J.frame(7.3) && J.frame(7.3) !== J.frame(7.9));
  ok('page: no shared global names (render.mjs adds window.paint and calls it after draw)', /^\(\(\) => \{\n[\s\S]*\n\}\)\(\);$/.test(/<script>([\s\S]*)<\/script>/.exec(jh)[1].trim()));
  // the shared params contract: valid entries, and set() on each live param changes the frame
  const valid = p => p.name && p.label && ['number', 'choice', 'color', 'bool', 'text'].includes(p.type) && typeof p.live === 'boolean' && (p.type !== 'choice' || p.options.includes(p.value)) && (p.type !== 'number' || (p.min <= p.value && p.value <= p.max && p.step > 0));
  ok(`params: the journey lists ${J.film.params.length} and the row ${R.film.params.length} valid settings (3 to 6 each)`, [J, R].every(P => P.film.params.length >= 3 && P.film.params.length <= 6 && P.film.params.every(valid)));
  const tries = { from: 'Earth', to: 'The Sun', pick: 'Moon, Earth, Jupiter', units: 'imperial', labels: false, hold: 1.5, line: 'Mars, Saturn' };
  for (const [P, nm] of [[J, 'journey'], [R, 'row']]) for (const p of P.film.params.filter(q => q.live)) {
    const frames = () => [0.2, 4, 10].map(P.frame).join('#');
    ok(`params: ${nm} set({ ${p.name}: ${JSON.stringify(tries[p.name])} }) changes the frames`, () => { const before = frames(); const r = P.film.set({ [p.name]: tries[p.name] }); return r === true && frames() !== before });
  }
  ok('params: a set() that does not fit is refused and changes nothing', () => { const before = J.frame(2); return J.film.set({ pick: 'jupitor, earth' }) === false && J.frame(2) === before });
  // refusals
  for (const [q, sug] of [['jupitor', 'Jupiter'], ['betelguese', 'Betelgeuse'], ['andromeda galaxi', 'Andromeda Galaxy']]) ok(`unknown "${q}" is refused in one line and suggests ${sug}`, () => { try { find(q) } catch (e) { return e.refuse && !e.message.includes('\n') && e.message.includes(`did you mean ${sug}?`) } return false });
  ok('names: "sgr a*", "The Sun", "milky way" and "observable universe" are found', find('sgr a*').id === 'sgra' && find('The Sun').id === 'sun' && find('milky way').id === 'milkyway' && find('observable universe').id === 'universe');
  ok('too many stops for the length is refused in one line', () => { try { build({ pick: all.slice(0, 30).map(o => o.id).join(','), seconds: '5' }) } catch (e) { return e.refuse && /at most \d+ fit/.test(e.message) && !e.message.includes('\n') } return false });
  if (failed) throw new Refuse(`scale self-test: ${failed} failed, ${pass} passed`);
  return `scale self-test: ${pass} passed`;
}

async function main(argv) {
  const cmd = argv[0], { flags: f, pos } = parse(argv.slice(1));
  if (cmd === 'make') return make(f);
  if (cmd === 'list') return listCmd(f);
  if (cmd === 'compare') { if (pos.length !== 2) fail('compare needs two objects: node scripts/scale.mjs compare earth jupiter'); return api().compare(api().find(pos[0]), api().find(pos[1])) }
  if (cmd === 'test') return selfTest();
  fail('node scripts/scale.mjs make --out <folder> [--from x --to y | --pick "a,b,c" | --line "a,b,c"] | list [--category star] | compare <a> <b> | test');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try { console.log(await main(process.argv.slice(2))) }
  catch (e) { if (e instanceof Refuse || e.refuse) { console.error(String(e.message).replace(/\.$/, '')); process.exit(e.exit || 1) } throw e }
}
