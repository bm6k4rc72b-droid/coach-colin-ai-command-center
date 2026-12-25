#!/usr/bin/env node
// Blink reveal: a picture that starts as one soft blur, the way a light microscope sees it, and turns sharp one blink at
// a time, the way DNA-PAINT super-resolution microscopy sees past the blur. Free: our own code, no AI, no credits.
//   node scripts/blinkreveal.mjs make <picture.png | --text "WORD"> --out <folder> [--seconds 8] [--size 1080x1920]
//        [--points 4000] [--sigma 0.12] [--photons 2000] [--palette "#bg,#glow,#dot"] [--seed 1]
//        [--stages blur,blink,sharp] [--labels yes] [--font builtin]
//        writes <folder>/film.html, a page that keeps the film contract (window.film = { seconds, ready, draw(t) }), so
//        render.mjs records it like any film; prints the render command. Emitters (--points of them) are drawn at random
//        from the picture's dark pixels (or, in a picture with see-through parts, its opaque ones), more where it is
//        darker. --text draws the word with the browser's canvas font at make time (bold sans); with no browser, or with
//        --font builtin, it uses the built-in single-stroke letters of drawon.mjs, thickened.
//        Three stages (--stages picks some, in this order):
//          blur   the whole picture as one diffraction blur: every emitter's point-spread function added up
//          blink  a few emitters at a time glow as soft blobs; as each blink ends it leaves a small sharp mark at its
//                 measured centre: the true place plus a Gaussian error of sigma / sqrt(photons)
//          sharp  the blinking speeds up, the glows fade, the marks pile up until the picture reads sharp; held at the end
//        --sigma is the blur's standard deviation as a share of the picture's size on screen (the square root of its
//        area, so a wide word blurs as much as a square face; 0.12 hides detail about a tenth of the picture wide).
//        Left out, it is 0.12 but never more than 6 % of the frame's short side (65 px at 1080 wide), so a picture that
//        fills the frame keeps its blinks as separate blobs rather than clouds.
//        Interactive: the page also has window.film.params ([{ name, label, type, min, max, step, options, value, live }]:
//        sigma, photons, background, glow, dot, stages, labels) and window.film.set({ name: value }), which redraws the
//        current t. Live: photons (each mark keeps its unit error and is rescaled by sigma / sqrt(photons)), the three
//        colours and the labels. Fixed when made (set refuses them in one line): sigma and the stage mix, because the
//        blur picture and the blink schedule were worked out for them. --photons per blink sets how tight the marks are. --labels yes adds plain
//        captions: "what the lens sees", "one blink at a time", "every blink pinned to its middle".
//        Deterministic and seekable: the blink schedule and every mark are worked out here with a seeded generator and
//        stored in the page, so draw(t) gives the same frame for the same t, in any order.
//   node scripts/blinkreveal.mjs test     self-check (no network, no ffmpeg, no browser)
// Simplified on purpose: the blinking is sped up (a real DNA-PAINT film takes minutes to hours), the picture is flat (no
// depth, no astigmatic 3D lens), nothing drifts, there is no camera or background noise (so precision is the plain
// photon-limited sigma / sqrt(photons), not Mortensen's full formula with its 16/9 factor, pixel size and background
// terms), each blink is one localization rather than one per camera frame, every blink has the same photon count, and
// blinks are capped so no more than a few emitters glow at once.
// Constants taken: blink times alternate dark and bright, each drawn from an exponential distribution (picasso
// simulate.paintgen: np.random.exponential(meandark) and np.random.exponential(meanbright)); a blink's light lands as a
// 2D Gaussian with covariance psf^2 on the diagonal (simulate.distphotonsxy); precision ~ sigma / sqrt(photons), the
// photon-limited term of fitting.precision.localization_precision (Mortensen et al. 2010, Nature Methods: v = sa^2 *
// (16/9 + 8 pi sa^2 b / N) / N with sa^2 = s^2 + a^2/12; Thompson, Larson and Webb 2002 for the plain s / sqrt(N)).
// Built from: jungmannlab/picasso (MIT), DNA-PAINT simulation and localization precision (ported ideas, commit a1e639a22fc3e96c9ebdfb4c5bee4acf92e2b5bb)
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePng, encodePng } from './terrain.mjs';

class Refuse extends Error { constructor(m, exit = 1) { super(m); this.exit = exit } }
const fail = m => { throw new Refuse(m) };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const STAGES = ['blur', 'blink', 'sharp'];
export const LABELS = { blur: 'what the lens sees', blink: 'one blink at a time', sharp: 'every blink pinned to its middle' };
const SHARE = { blur: 0.22, blink: 0.33, sharp: 0.45 }; // share of the film; the last 22 % of sharp is the hold
const BLINK_SEC = 0.45;  // a blink lasts about this long on screen in the blink stage
const PER_EMITTER = 3;   // blinks per emitter over the whole film, on average
export const MAX_ON_SHARE = 0.01; // never more than 1 % of the emitters glow in one frame (for 1,000 emitters or more)
const DEFAULT_PALETTE = '#05070a,#2ee6a6,#f4fff9';

// ---------- seeded numbers ----------
export function rng(seed) {
  let a = (seed * 2654435761) >>> 0 || 1;
  const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
  r.gauss = () => { const u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) };
  r.expo = mean => -mean * Math.log(1 - r());
  return r;
}

// ---------- pictures ----------
const hex = s => { const m = /^#?([0-9a-f]{6})$/i.exec(String(s).trim()); return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : null };
function parsePalette(p) {
  const list = String(p || DEFAULT_PALETTE).split(',');
  if (list.length !== 3) fail('--palette needs three colours: "#background,#glow,#dot", like "' + DEFAULT_PALETTE + '"');
  return list.map(s => hex(s) || fail(`--palette: "${s.trim()}" is not a colour; use #rrggbb`));
}
// ink weight 0..1 per pixel: opaque pixels in a picture with see-through parts, else dark pixels (light ones on a dark picture)
export function inkMap(p) {
  const { width: w, height: h, channels: ch, depth, data } = p, s = depth === 16 ? 8 : 0, n = w * h, wt = new Float32Array(n);
  const g = (i, k) => data[i * ch + k] >> s, alpha = ch === 2 || ch === 4;
  let see = 0; if (alpha) for (let i = 0; i < n; i++) if (g(i, ch - 1) < 250) see++;
  const lum = i => ch <= 2 ? g(i, 0) : 0.299 * g(i, 0) + 0.587 * g(i, 1) + 0.114 * g(i, 2);
  let mean = 0; for (let i = 0; i < n; i++) mean += lum(i); mean /= n;
  const darkPic = !(alpha && see > n * 0.02) && mean < 100;
  for (let i = 0; i < n; i++) {
    let v = alpha && see > n * 0.02 ? g(i, ch - 1) / 255 : darkPic ? lum(i) / 255 : 1 - lum(i) / 255;
    wt[i] = v < 0.15 ? 0 : v;
  }
  return { w, h, wt };
}
// trims to the ink and fits it into the picture box of a W x H frame
function layout(ink, W, H) {
  let x0 = ink.w, y0 = ink.h, x1 = -1, y1 = -1;
  for (let y = 0; y < ink.h; y++) for (let x = 0; x < ink.w; x++) if (ink.wt[y * ink.w + x] > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  if (x1 < 0) fail('the picture has nothing to light up: give dark shapes on a light ground, or opaque shapes on a see-through one');
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, s = Math.min(W * 0.84 / bw, H * 0.56 / bh), cx = W / 2, cy = H * 0.45;
  return { x0, y0, bw, bh, s, box: { x: cx - bw * s / 2, y: cy - bh * s / 2, w: bw * s, h: bh * s } };
}

// ---------- text ----------
function strokeMask(strokes, thick, W, H) {
  const m = new Float32Array(W * H), r = thick / 2;
  for (const st of strokes) for (let k = 1; k < st.length; k++) {
    const [ax, ay] = st[k - 1], [bx, by] = st[k], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-9;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by) - r)); y <= Math.min(H - 1, Math.ceil(Math.max(ay, by) + r)); y++)
      for (let x = Math.max(0, Math.floor(Math.min(ax, bx) - r)); x <= Math.min(W - 1, Math.ceil(Math.max(ax, bx) + r)); x++) {
        const t = clamp(((x - ax) * dx + (y - ay) * dy) / L2, 0, 1); if (Math.hypot(x - ax - t * dx, y - ay - t * dy) <= r) m[y * W + x] = 1;
      }
  }
  return m;
}
async function builtinInk(text) {
  const { builtinText } = await import('./drawon.mjs');
  const lines = String(text).split(/\\n|\n/), W = 120 * Math.max(...lines.map(l => l.length), 1), H = 220 * lines.length;
  const { strokes, thick } = builtinText(text, W, H);
  if (!strokes.length) fail(`--text: none of "${text}" is in the built-in letters (A-Z, 0-9, basic punctuation)`);
  return { w: W, h: H, wt: strokeMask(strokes, thick * 1.6, W, H) };
}
async function browserInk(text) {
  const { findBrowser, open, fileUrl } = await import('./browser.mjs');
  if (!findBrowser()) return null;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'blink-text-')), f = path.join(dir, 'text.html');
  fs.writeFileSync(f, `<!doctype html><meta charset="utf-8"><canvas id="c"></canvas><script>
window.film = { seconds: 1, ready: Promise.resolve(), draw() {} };
window.word = s => { const c = document.getElementById('c'), x = c.getContext('2d'), f = '900 200px "Arial Black", "Segoe UI Black", Arial, sans-serif', ls = s.split(/\\\\n|\\n/);
  x.font = f; const w = Math.ceil(Math.max(...ls.map(l => x.measureText(l).width))) + 80; c.width = w; c.height = ls.length * 240 + 80;
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.font = f; x.fillStyle = '#000'; x.textAlign = 'center'; x.textBaseline = 'middle';
  ls.forEach((l, i) => x.fillText(l, w / 2, 160 + i * 240)); return c.toDataURL('image/png') };
</script>`);
  let b; try { b = await open(fileUrl(f), 400, 200); const url = await b.run(`word(${JSON.stringify(String(text))})`); return inkMap(decodePng(Buffer.from(url.split(',')[1], 'base64'))) }
  catch { return null } finally { if (b) await b.close().catch(() => {}); fs.rmSync(dir, { recursive: true, force: true }) }
}

// ---------- the simulation ----------
// separable Gaussian blur of a w x h grid (outside the grid counts as empty)
export function blurGrid(a, w, h, s) {
  if (!(s > 0.05)) return Float32Array.from(a);
  const r = Math.ceil(3 * s), k = new Float32Array(2 * r + 1); let sum = 0;
  for (let i = -r; i <= r; i++) sum += k[i + r] = Math.exp(-i * i / (2 * s * s)); for (let i = 0; i < k.length; i++) k[i] /= sum;
  const t = new Float32Array(w * h), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let i = -r; i <= r; i++) { const xx = x + i; if (xx >= 0 && xx < w) v += a[y * w + xx] * k[i + r] } t[y * w + x] = v }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let i = -r; i <= r; i++) { const yy = y + i; if (yy >= 0 && yy < h) v += t[yy * w + x] * k[i + r] } o[y * w + x] = v }
  return o;
}
function stageTimes(seconds, stages) {
  const tot = stages.reduce((a, s) => a + SHARE[s], 0), d = Object.fromEntries(STAGES.map(s => [s, stages.includes(s) ? seconds * SHARE[s] / tot : 0]));
  const t1 = d.blur, t2 = t1 + d.blink, t3 = t2 + d.sharp * 0.78;
  return { t1, t2, t3, end: seconds };
}
// plan: everything the page needs, worked out once. ink = { w, h, wt }
// sigma left out: 0.12 of the picture's size, but never more than BLOB_MAX of the frame's short side, so a picture that
// fills the frame does not turn every blink into a cloud
export const BLOB_MAX = 0.06;
export function plan(ink, { W = 1080, H = 1920, seconds = 8, points = 4000, sigma = null, photons = 2000, seed = 1, stages = STAGES } = {}) {
  const r = rng(seed), L = layout(ink, W, H), { x0, y0, bw, bh, s, box } = L, size = Math.sqrt(box.w * box.h);
  const sigmaPx = sigma != null ? sigma * size : Math.min(0.12 * size, BLOB_MAX * Math.min(W, H)), prec = sigmaPx / Math.sqrt(photons);
  sigma = sigmaPx / size;
  // emitters: drawn from the ink, more where it is darker, anywhere inside a pixel
  const cdf = new Float64Array(bw * bh); let acc = 0;
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) cdf[y * bw + x] = acc += ink.wt[(y + y0) * ink.w + x + x0];
  const ex = new Float32Array(points), ey = new Float32Array(points);
  for (let i = 0; i < points; i++) {
    const u = r() * acc; let lo = 0, hi = cdf.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < u) lo = m + 1; else hi = m }
    ex[i] = box.x + (lo % bw + r()) * s; ey[i] = box.y + (Math.floor(lo / bw) + r()) * s;
  }
  // blinks on an event clock: dark and bright times alternate, each exponential (picasso paintgen); one cycle = 1 unit
  // how many glow at once on average: about as many blobs (2 sigma across) as fit in the picture without crowding, 3 to 12
  const on = clamp(Math.min(points * 0.0025, box.w * box.h / (Math.PI * 4 * sigmaPx * sigmaPx)), 3, 12), cap = Math.max(2, Math.floor(points * MAX_ON_SHARE)), taub = on / points, taud = 1 - taub;
  const tm = stageTimes(seconds, stages), useBlink = stages.includes('blink') || stages.includes('sharp');
  const r0 = taub / BLINK_SEC, u2 = r0 * (tm.t2 - tm.t1), U = !useBlink ? 0 : stages.includes('sharp') ? Math.max(PER_EMITTER, u2) : u2;
  const D3 = tm.t3 - tm.t2, a3 = D3 > 0 ? Math.max(0, U - u2 - r0 * D3) / D3 ** 3 : 0;
  const uAt = t => t <= tm.t1 ? 0 : t <= tm.t2 ? r0 * (t - tm.t1) : t <= tm.t3 ? u2 + r0 * (t - tm.t2) + a3 * (t - tm.t2) ** 3 : U;
  const tAt = u => { if (u <= u2 || D3 <= 0) return tm.t1 + u / r0; let lo = tm.t2, hi = tm.t3; for (let k = 0; k < 48; k++) { const m = (lo + hi) / 2; if (uAt(m) < u) lo = m; else hi = m } return (lo + hi) / 2 };
  const ev = [];
  for (let i = 0; i < points && U > 0; i++) for (let u = 0; ;) {
    u += r.expo(taud); if (u >= U) break;
    const b = Math.max(0.25 * taub, r.expo(taub)); ev.push([u, Math.min(U, u + b), i]); u += b;
  }
  ev.sort((p, q) => p[0] - q[0] || p[2] - q[2]);
  const kept = [], ends = [];
  for (const e of ev) { for (let j = ends.length - 1; j >= 0; j--) if (ends[j] <= e[0]) ends.splice(j, 1); if (ends.length >= cap) continue; ends.push(e[1]); kept.push(e) }
  // each kept blink is localized: the true place plus a Gaussian error of sigma / sqrt(photons) in x and in y
  // (the unit errors ux, uy are kept, so the page can rescale them live when photons change)
  const locs = kept.map(([uOn, uOff, i]) => { const ux = r.gauss(), uy = r.gauss(); return { tOn: tAt(uOn), tOff: tAt(uOff), i, ux, uy, mx: ex[i] + ux * prec, my: ey[i] + uy * prec } });
  locs.sort((p, q) => p.tOff - q.tOff || p.i - q.i);
  return { W, H, seconds, points, sigma, sigmaPx, photons, prec, seed, stages, box, ex, ey, locs, cap, tm, uAt, k: a3 / r0 };
}
// the stage-1 picture: every emitter's PSF added up, on a coarse grid (cell g px)
export function blurImage(p) {
  const g = Math.max(1, Math.floor(p.sigmaPx / 5)), gw = Math.ceil(p.W / g), gh = Math.ceil(p.H / g), c = new Float32Array(gw * gh);
  for (let i = 0; i < p.points; i++) { const x = Math.floor(p.ex[i] / g), y = Math.floor(p.ey[i] / g); if (x >= 0 && y >= 0 && x < gw && y < gh) c[y * gw + x]++ }
  const b = blurGrid(c, gw, gh, p.sigmaPx / g); let mx = 0; for (const v of b) if (v > mx) mx = v;
  if (mx > 0) for (let i = 0; i < b.length; i++) b[i] /= mx;
  return { g, gw, gh, v: b };
}
const r2 = v => Math.round(v * 100) / 100, r4 = v => Math.round(v * 10000) / 10000;

// ---------- interactive settings (window.film.params and window.film.set) ----------
export const STAGE_MIXES = ['blur,blink,sharp', 'blink,sharp', 'blur,sharp', 'blur,blink', 'sharp', 'blink', 'blur'];
const toHex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
// live: changes on screen at once; not live: the blink schedule or the blur picture was worked out for it, so make again
export function paramsFor(p, { palette, labels = false } = {}) {
  const [bg, glow, dot] = parsePalette(palette).map(toHex);
  return [
    { name: 'sigma', label: 'Blur (share of the picture size)', type: 'number', min: 0.005, max: 1, step: 0.005, value: +p.sigma.toFixed(4), live: false },
    { name: 'photons', label: 'Photons per blink (sharper marks)', type: 'number', min: 10, max: 100000, step: 10, value: p.photons, live: true },
    { name: 'background', label: 'Background', type: 'color', value: bg, live: true },
    { name: 'glow', label: 'Glow', type: 'color', value: glow, live: true },
    { name: 'dot', label: 'Marks', type: 'color', value: dot, live: true },
    { name: 'stages', label: 'Stage mix', type: 'choice', options: STAGE_MIXES, value: p.stages.join(','), live: false },
    { name: 'labels', label: 'Labels', type: 'bool', value: !!labels, live: true },
  ];
}
// pure: checks a set({...}) against the params and returns the new state and what changed (the page embeds this function)
export function applySet(params, state, obj) {
  const next = Object.assign({}, state), changed = [];
  for (const k of Object.keys(obj || {})) {
    const p = params.find(q => q.name === k);
    if (!p) throw Error('unknown setting "' + k + '"; the settings are ' + params.map(q => q.name).join(', '));
    let v = obj[k];
    if (p.type === 'number') { v = +v; if (!isFinite(v)) throw Error(k + ' must be a number'); v = Math.min(p.max, Math.max(p.min, v)) }
    else if (p.type === 'color') { if (!/^#[0-9a-f]{6}$/i.test(String(v))) throw Error(k + ' must be a colour like #2ee6a6'); v = String(v).toLowerCase() }
    else if (p.type === 'bool') v = v === true || v === 1 || /^(true|yes|1)$/i.test(String(v));
    else if (p.type === 'choice' && !p.options.includes(v)) throw Error(k + ' must be one of ' + p.options.join(' | '));
    if (v === next[k]) continue;
    if (!p.live) throw Error(k + ' is fixed when the page is made: run blinkreveal.mjs make again with --' + k + ' ' + v);
    next[k] = v; changed.push(k);
  }
  return { state: next, changed };
}

export function page(p, { palette, labels = false } = {}) {
  const P = paramsFor(p, { palette, labels }), bi = blurImage(p), px = new Uint8Array(bi.gw * bi.gh * 4);
  for (let i = 0; i < bi.v.length; i++) { px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = 255; px[i * 4 + 3] = Math.round(255 * Math.pow(bi.v[i], 0.85)) } // white; tinted in the page
  const png = 'data:image/png;base64,' + encodePng(bi.gw, bi.gh, px, { channels: 4 }).toString('base64');
  const r3 = v => Math.round(v * 1000) / 1000, flat = []; for (const l of p.locs) flat.push(r4(l.tOn), r4(l.tOff), r2(p.ex[l.i]), r2(p.ey[l.i]), r3(l.ux), r3(l.uy));
  const D = { W: p.W, H: p.H, seconds: p.seconds, sig: r2(p.sigmaPx), t: [p.tm.t1, p.tm.t2, p.tm.t3].map(r4), k: +p.k.toPrecision(5),
    stages: p.stages, labels: p.stages.map(s => LABELS[s]), g: bi.g, L: flat };
  const css = h => h, bg = P.find(q => q.name === 'background').value;
  return `<!doctype html><html><head><meta charset="utf-8"><title>blink reveal</title>
<style>html,body{margin:0;background:${css(bg)};overflow:hidden}canvas{display:block}</style></head><body>
<canvas id="c" width="${p.W}" height="${p.H}" style="width:${p.W}px;height:${p.H}px"></canvas>
<!-- blinkreveal: ${p.points} emitters, ${p.locs.length} blinks, sigma ${r2(p.sigmaPx)} px, precision ${r2(p.prec)} px, seed ${p.seed}. Ideas from jungmannlab/picasso (MIT). -->
<script>
const D = ${JSON.stringify(D)};
const P = ${JSON.stringify(P)};
const applySet = ${applySet.toString()};
let S = Object.fromEntries(P.map(q => [q.name, q.value]));
const c = document.getElementById('c'), x = c.getContext('2d'), acc = document.createElement('canvas'); acc.width = D.W; acc.height = D.H;
const ax = acc.getContext('2d'), N = D.L.length / 6, h2r = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), rgba = (h, a) => 'rgba(' + h2r(h).join(',') + ',' + a + ')';
const blur = new Image(); blur.src = '${png}';
const tint = document.createElement('canvas'), tx = tint.getContext('2d');
const retint = () => { tint.width = blur.width; tint.height = blur.height; tx.globalCompositeOperation = 'source-over'; tx.clearRect(0, 0, tint.width, tint.height); tx.drawImage(blur, 0, 0); tx.globalCompositeOperation = 'source-in'; tx.fillStyle = S.glow; tx.fillRect(0, 0, tint.width, tint.height) };
const [t1, t2, t3] = D.t, has = s => D.stages.includes(s);
// a mark sits at the true place plus its unit error times sigma / sqrt(photons), so photons can change live
const prec = () => D.sig / Math.sqrt(S.photons), mx = k => D.L[k + 2] + D.L[k + 4] * prec(), my = k => D.L[k + 3] + D.L[k + 5] * prec();
let done = 0, last = -1, now = 0;
const markTo = t => { // marks are drawn once, in a fixed order, onto their own layer; going back in time redraws from zero
  if (t < last) { ax.clearRect(0, 0, D.W, D.H); done = 0 } last = t;
  ax.fillStyle = rgba(S.dot, 0.8); const r = Math.min(3, Math.max(1.3, 1.2 * prec()));
  while (done < N && D.L[done * 6 + 1] <= t) { const k = done * 6; ax.beginPath(); ax.arc(mx(k), my(k), r, 0, 7); ax.fill(); done++ }
};
const ease = v => v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v);
const blob = (px, py, a) => { // one blink seen through the lens: a Gaussian of the PSF's sigma
  const R = D.sig * 2.6, gr = x.createRadialGradient(px, py, 0, px, py, R);
  for (let k = 0; k < 6; k++) { const d = k / 6 * 2.6; gr.addColorStop(k / 6, rgba(S.glow, +(a * Math.exp(-d * d / 2)).toFixed(4))) }
  gr.addColorStop(1, rgba(S.glow, 0)); // fully clear at the rim, so no square edge shows
  x.fillStyle = gr; x.beginPath(); x.arc(px, py, R, 0, 7); x.fill();
};
window.film = { seconds: D.seconds, ready: blur.decode().then(retint), params: P,
  // set({ photons: 500, glow: '#ff6a3d' }): live settings change and the current frame is drawn again; fixed ones say to make again
  set(o) { const r = applySet(P, S, o); S = r.state; P.forEach(q => q.value = S[q.name]);
    if (r.changed.some(k => k === 'photons' || k === 'dot')) { ax.clearRect(0, 0, D.W, D.H); done = 0; last = -1 }
    if (r.changed.includes('glow')) retint();
    if (r.changed.includes('background')) document.body.style.background = S.background;
    return window.film.draw(now) },
  draw(t) { now = t;
  x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.fillStyle = S.background; x.fillRect(0, 0, D.W, D.H);
  // stage 1: the whole picture as one blur, fading as the blinking starts
  const fadeEnd = has('blink') ? Math.min(t2, t1 + 0.7) : t1 + Math.min(0.7, (t3 - t1) * 0.3);
  const ba = !has('blur') ? 0 : t <= t1 ? 1 : 1 - ease((t - t1) / Math.max(0.01, fadeEnd - t1));
  if (ba > 0) { x.globalAlpha = ba; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(tint, 0, 0, tint.width * D.g, tint.height * D.g); x.globalAlpha = 1 }
  // stage 2 and 3: the emitters on right now glow; when the clock races, the glows fade so the marks take over
  const speed = t <= t2 ? 1 : 1 + 3 * D.k * Math.min(t - t2, t3 - t2) ** 2; // how much faster the blink clock runs than in the blink stage
  const ga = Math.min(1, 1.2 / Math.sqrt(speed)) * 0.9;
  x.globalCompositeOperation = 'lighter';
  for (let k = 0; k < D.L.length; k += 6) { const on = D.L[k], off = D.L[k + 1]; if (on <= t && t < off) { const env = Math.min(1, (t - on) / 0.08, (off - t) / 0.08); blob(D.L[k + 2], D.L[k + 3], ga * Math.max(0.15, env)) } }
  x.globalCompositeOperation = 'source-over';
  markTo(t); x.drawImage(acc, 0, 0);
  // a ring shows where each fresh mark was pinned, while blinks are few
  if (t < t2 + 0.5) { x.strokeStyle = rgba(S.dot, 0.9); x.lineWidth = 1.5; for (let k = 0; k < D.L.length && D.L[k + 1] <= t; k += 6) { const age = t - D.L[k + 1]; if (age < 0.4 && D.L[k + 1] < t2) { x.globalAlpha = 1 - age / 0.4; x.beginPath(); x.arc(mx(k), my(k), 6 + age * 20, 0, 7); x.stroke() } } x.globalAlpha = 1 }
  // plain labels, one per stage
  if (S.labels) {
    const fs = Math.round(Math.min(D.W, D.H) * 0.05), bounds = D.stages.map(s => s === 'blur' ? [0, t1] : s === 'blink' ? [t1, t2] : [t2, D.seconds]);
    x.font = '600 ' + fs + 'px system-ui, "Segoe UI", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    D.labels.forEach((l, i) => { const [a, b] = bounds[i], al = Math.min(ease((t - a) / 0.3 + (a === 0 ? 1 : 0)), ease((b - t) / 0.3 + (b === D.seconds ? 1 : 0))); if (al > 0) { x.fillStyle = rgba(S.dot, +(0.92 * al).toFixed(3)); x.fillText(l, D.W / 2, D.H * 0.86) } });
  }
} };
window.film.ready.then(() => window.film.draw(0));
</script></body></html>`;
}

// ---------- commands ----------
function parse(argv) {
  const flags = {}, pos = [];
  for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) { const v = argv[i + 1]; if (v === undefined || v.startsWith('--')) fail(`${a} needs a value`); flags[a.slice(2)] = v; i++ } else pos.push(a) }
  return { flags, pos };
}
const size = s => { const m = /^(\d+)x(\d+)$/.exec(s || '1080x1920'); if (!m || +m[1] < 64 || +m[2] < 64 || +m[1] > 8192 || +m[2] > 8192) fail(`--size must look like 1080x1920 (64 to 8192 each), not "${s}"`); return [+m[1], +m[2]] };
const num = (f, k, d, lo, hi) => { const v = f[k] === undefined ? d : +f[k]; if (!Number.isFinite(v) || v < lo || v > hi) fail(`--${k} must be a number from ${lo} to ${hi}, not "${f[k]}"`); return v };
export function options(f) {
  const [W, H] = size(f.size), stages = String(f.stages || STAGES.join(',')).split(',').map(s => s.trim()).filter(Boolean);
  const badStage = stages.find(s => !STAGES.includes(s)); if (badStage || !stages.length) fail(`--stages takes some of blur,blink,sharp, not "${f.stages}"`);
  parsePalette(f.palette);
  return { W, H, stages: STAGES.filter(s => stages.includes(s)), seconds: num(f, 'seconds', 8, 1, 600), points: Math.round(num(f, 'points', 4000, 50, 50000)),
    sigma: f.sigma === undefined ? null : num(f, 'sigma', 0.12, 0.005, 1), photons: num(f, 'photons', 2000, 10, 1e7), seed: num(f, 'seed', 1, 0, 2 ** 31) };
}
const posix = p => p.replace(/\\/g, '/');
async function make(pic, f) {
  if (!f.out) fail('--out <folder> is needed');
  if (!pic && !f.text) fail('give a picture or --text "WORD": node scripts/blinkreveal.mjs make <picture.png | --text "WORD"> --out <folder>');
  const o = options(f); let ink, from;
  if (f.text) { if (!String(f.text).trim()) fail('--text is empty'); ink = f.font === 'builtin' ? null : await browserInk(f.text); from = ink ? 'the browser font' : 'the built-in letters'; ink = ink || await builtinInk(f.text) }
  else {
    if (!fs.existsSync(pic) || !fs.statSync(pic).isFile()) fail(`no picture at ${pic}`);
    let p; try { p = decodePng(fs.readFileSync(pic)) } catch (e) { fail(`${path.basename(pic)} could not be read as a PNG (${e.message}); save it as a PNG`) }
    ink = inkMap(p); from = path.basename(pic);
  }
  const p = plan(ink, o), html = page(p, { palette: f.palette, labels: /^(yes|true|1)$/i.test(f.labels || '') });
  fs.mkdirSync(f.out, { recursive: true }); const file = path.join(f.out, 'film.html'); fs.writeFileSync(file, html);
  const scripts = posix(path.relative(process.cwd(), path.dirname(fileURLToPath(import.meta.url))) || '.');
  return [`wrote ${file} (${from}, ${o.W}x${o.H}, ${o.seconds} s, ${o.points} emitters, ${p.locs.length} blinks, blur sigma ${p.sigmaPx.toFixed(1)} px, marks within ${p.prec.toFixed(2)} px, at most ${p.cap} glowing at once, stages ${o.stages.join(',')}, seed ${o.seed})`,
    `make the MP4: node ${scripts}/render.mjs "${posix(file)}" "${posix(path.join(f.out, 'blink.mp4'))}" --shape ${o.W}x${o.H} --fps 30`].join('\n');
}

// ---------- self-test ----------
const corr = (a, b) => { let ma = 0, mb = 0; for (let i = 0; i < a.length; i++) { ma += a[i]; mb += b[i] } ma /= a.length; mb /= a.length; let s = 0, sa = 0, sb = 0; for (let i = 0; i < a.length; i++) { const u = a[i] - ma, v = b[i] - mb; s += u * v; sa += u * u; sb += v * v } return s / Math.sqrt(sa * sb || 1e-12) };
// compares the input, the stage-1 blur and the pile of marks on one grid over the picture box
export function compare(ink, p) {
  // the grid is padded by 3 sigma all round, so the blur is not cut off at the picture's edge
  const c = Math.max(2, p.sigmaPx / 3), { box } = p, pad = Math.ceil(3 * p.sigmaPx / c), gw = Math.ceil(box.w / c) + 2 * pad, gh = Math.ceil(box.h / c) + 2 * pad, L = layout(ink, p.W, p.H);
  const I = new Float32Array(gw * gh), E = new Float32Array(gw * gh), R = new Float32Array(gw * gh);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let v = 0, n = 0; for (let sy = 0; sy < 3; sy++) for (let sx = 0; sx < 3; sx++) { const fx = (x - pad + (sx + 0.5) / 3) * c / L.s, fy = (y - pad + (sy + 0.5) / 3) * c / L.s, ix = Math.floor(fx) + L.x0, iy = Math.floor(fy) + L.y0; n++; if (fx >= 0 && fy >= 0 && fx < L.bw && fy < L.bh) v += ink.wt[iy * ink.w + ix] } I[y * gw + x] = v / n }
  const bin = (A, px, py) => { const x = Math.floor((px - box.x) / c) + pad, y = Math.floor((py - box.y) / c) + pad; if (x >= 0 && y >= 0 && x < gw && y < gh) A[y * gw + x]++ };
  for (let i = 0; i < p.points; i++) bin(E, p.ex[i], p.ey[i]);
  for (const l of p.locs) bin(R, l.mx, l.my);
  const sm = A => blurGrid(A, gw, gh, 0.7), Is = sm(I), Rs = sm(R), Bs = blurGrid(E, gw, gh, p.sigmaPx / c);
  const hf = A => { const lo = blurGrid(A, gw, gh, 1); return A.map((v, i) => v - lo[i]) }; // fine detail: under a third of sigma
  const share = A => { const h = hf(A); let e = 0, t = 0, m = 0; for (const v of A) m += v; m /= A.length; for (let i = 0; i < A.length; i++) { e += h[i] * h[i]; t += (A[i] - m) ** 2 } return e / (t || 1e-12) };
  return { sharp: corr(Rs, Is), blur: corr(Bs, Is), sharpHF: corr(hf(Rs), hf(Is)), blurHF: corr(hf(Bs), hf(Is)), hfSharp: share(Rs), hfBlur: share(Bs) };
}
async function selfTest() {
  let pass = 0, failed = 0; const ok = (name, c) => { if (c) pass++; else failed++; console.log((c ? 'ok   ' : 'FAIL ') + name) };
  const ink = await builtinInk('ODY'), opts = { W: 540, H: 960, seconds: 8, points: 3000, sigma: 0.12, photons: 2000, seed: 5 };
  const key = q => JSON.stringify(q.locs.map(l => [l.tOn, l.tOff, l.i, l.mx, l.my]));
  const p = plan(ink, opts), again = plan(ink, opts), other = plan(ink, { ...opts, seed: 6 });
  ok('the same seed gives the same blink schedule and marks', key(p) === key(again) && p.locs.length > 0);
  ok('another seed gives another schedule', key(p) !== key(other));
  // precision: the marks scatter around their emitter by sigma / sqrt(photons)
  let sx = 0, sy = 0, n = 0; for (const l of p.locs) { sx += (l.mx - p.ex[l.i]) ** 2; sy += (l.my - p.ey[l.i]) ** 2; n++ }
  const sd = Math.sqrt((sx + sy) / (2 * n)), want = p.sigmaPx / Math.sqrt(p.photons);
  ok(`mark error sd ${sd.toFixed(3)} px is within 10 % of sigma/sqrt(photons) = ${want.toFixed(3)} px (${n} marks)`, Math.abs(sd - want) / want < 0.1);
  const q = plan(ink, { ...opts, photons: 50 }); let s2 = 0; for (const l of q.locs) s2 += ((l.mx - q.ex[l.i]) ** 2 + (l.my - q.ey[l.i]) ** 2) / 2;
  ok('fewer photons spread the marks wider (50 photons vs 2000)', Math.sqrt(s2 / q.locs.length) > 4 * sd);
  // reconstruction vs blur
  const m = compare(ink, p);
  ok(`the pile of marks reads as the picture (correlation ${m.sharp.toFixed(2)} > 0.8)`, m.sharp > 0.8);
  ok(`the marks keep the fine detail (high-frequency correlation ${m.sharpHF.toFixed(2)} > 0.5)`, m.sharpHF > 0.5);
  // (a correlation of the blur's fine detail says little: what is left of it is faint but in step, so energy is compared)
  ok(`the stage-1 blur loses it: fine-detail energy ${(m.hfBlur * 100).toFixed(2)} % of its variance vs ${(m.hfSharp * 100).toFixed(1)} % for the marks (under a tenth)`, m.hfBlur < 0.1 * m.hfSharp);
  ok(`the blur matches the picture worse than the marks (correlation ${m.blur.toFixed(2)} vs ${m.sharp.toFixed(2)})`, m.blur < m.sharp - 0.1);
  // it must look like blinking: count the glowing emitters at every frame at 30 fps
  let most = 0; for (let f = 0; f <= opts.seconds * 30; f++) { const t = f / 30; let c = 0; for (const l of p.locs) if (l.tOn <= t && t < l.tOff) c++; if (c > most) most = c }
  ok(`at most ${most} of ${opts.points} emitters glow in any frame (cap ${(MAX_ON_SHARE * 100).toFixed(0)} %)`, most <= opts.points * MAX_ON_SHARE && most >= 1);
  let blinkMarks = 0; for (const l of p.locs) if (l.tOff < p.tm.t2) blinkMarks++;
  ok(`the blink stage leaves a few marks (${blinkMarks}), the sharp stage the rest (${p.locs.length - blinkMarks})`, blinkMarks >= 5 && blinkMarks < 0.05 * p.locs.length);
  let spread = 0; const seen = new Set(p.locs.map(l => l.i)); spread = seen.size / opts.points;
  ok(`${(spread * 100).toFixed(0)} % of emitters blinked at least once`, spread > 0.85);
  ok('nothing blinks during the blur stage and every mark lands before the hold', p.locs.every(l => l.tOn >= p.tm.t1 - 1e-9 && l.tOff <= p.tm.t3 + 1e-6));
  const h = page(p, { labels: true });
  ok('the page keeps the film contract, its labels and no network', /window\.film = \{ seconds: D\.seconds, ready/.test(h) && /draw\(t\)/.test(h) && h.includes(LABELS.sharp) && !/https?:\/\//.test(h));
  // the default sigma adapts: a picture that fills the frame keeps its blobs under 6 % of the short side
  const full = { w: 100, h: 100, wt: new Float32Array(10000).map((_, i) => (i % 100 < 6 || Math.floor(i / 100) < 6) ? 1 : 0) };
  const fp = plan(full, { ...opts, sigma: null }), tp = plan(await builtinInk('ODYSSEUS'), { ...opts, W: 1080, H: 1920, points: 500, sigma: null });
  ok(`default sigma: a full-frame picture gets ${fp.sigmaPx.toFixed(1)} px (cap ${(BLOB_MAX * 540).toFixed(1)}), a long thin word keeps 0.12 (${tp.sigma.toFixed(3)})`, fp.sigmaPx <= BLOB_MAX * 540 + 1e-9 && fp.sigma < 0.12 && Math.abs(tp.sigma - 0.12) < 1e-9);
  // interactive settings
  const P = paramsFor(p, { labels: true }), names = P.map(q => q.name).join();
  ok('params cover sigma, photons, the palette, the stage mix and labels, each with a type, value and live flag', names === 'sigma,photons,background,glow,dot,stages,labels' && P.every(q => q.label && ['number', 'choice', 'color', 'bool', 'text'].includes(q.type) && 'value' in q && typeof q.live === 'boolean') && P.filter(q => q.type === 'number').every(q => q.min < q.max && q.step > 0 && q.value >= q.min && q.value <= q.max) && P.find(q => q.name === 'stages').options.includes(P.find(q => q.name === 'stages').value));
  const st = Object.fromEntries(P.map(q => [q.name, q.value])), s1 = applySet(P, st, { photons: 500, glow: '#FF6A3D', sigma: st.sigma, labels: 'no' });
  ok('set: live settings change (photons, colour, labels), a fixed one at its own value is let through', s1.state.photons === 500 && s1.state.glow === '#ff6a3d' && s1.state.labels === false && s1.changed.join() === 'photons,glow,labels' && st.photons === 2000);
  ok('set: numbers are kept inside min and max', applySet(P, st, { photons: 1e9 }).state.photons === 100000);
  const setErr = o => { try { applySet(P, st, o); return '' } catch (e) { return e.message } };
  ok('set: a fixed setting, an unknown one and a bad colour are refused in one line', /fixed when the page is made/.test(setErr({ sigma: 0.05 })) && /unknown setting/.test(setErr({ zoom: 2 })) && /colour/.test(setErr({ dot: 'red' })) && /one of/.test(setErr({ stages: 'zoom' })) && ![setErr({ sigma: 0.05 }), setErr({ zoom: 2 })].some(m => m.includes('\n')));
  ok('the page carries params, set() and the same applySet', h.includes('params: P') && /set\(o\)/.test(h) && h.includes(applySet.toString()));
  // ...and in a real browser if one starts: set() redraws the current frame; going back restores it exactly
  const { findBrowser, open, fileUrl } = await import('./browser.mjs');
  if (!findBrowser()) console.log('skip  browser check of set() (no browser found)');
  else {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'blink-')), f = path.join(dir, 'film.html'); let b;
    try {
      fs.writeFileSync(f, page(plan(ink, { ...opts, W: 270, H: 480, points: 1500 }), { labels: true }));
      b = await open(fileUrl(f), 270, 480);
      const shot = async js => { await b.run(`Promise.resolve(${js}).then(paint)`); return b.shot() };
      const a = await shot('film.draw(7)'), m = await shot('film.set({ photons: 20 })'), back = await shot('film.set({ photons: 2000 })'), col = await shot("film.set({ dot: '#ff0000' })");
      const fixed = await b.run("(() => { try { film.set({ sigma: 0.3 }); return '' } catch (e) { return e.message } })()");
      ok('browser: set() redraws the current frame, setting photons back gives the same frame, a colour changes it', !a.equals(m) && a.equals(back) && !col.equals(a) && !b.errors.length);
      ok('browser: set() refuses a fixed setting', /fixed when the page is made/.test(fixed));
    } catch (e) { console.log(`skip  browser check of set() (${String(e.message).split('\n')[0].slice(0, 120)})`) }
    finally { if (b) await b.close(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
  }
  // refusals: one line, no stack
  const refused = (name, fn, re) => { let msg = ''; try { fn() } catch (e) { msg = e instanceof Refuse ? e.message : 'crash: ' + e.message } ok(`refuses ${name} in one line`, re.test(msg) && !msg.includes('\n')) };
  refused('an unknown stage', () => options({ stages: 'blur,zoom' }), /--stages/);
  refused('a bad size', () => options({ size: 'big' }), /--size/);
  refused('a bad palette', () => options({ palette: '#000,#fff' }), /--palette/);
  refused('zero points', () => options({ points: '0' }), /--points/);
  refused('a blank picture', () => plan({ w: 10, h: 10, wt: new Float32Array(100) }, opts), /nothing to light up/);
  if (failed) throw new Refuse(`blinkreveal self-test: ${failed} failed, ${pass} passed`);
  return `blinkreveal self-test: ${pass} passed`;
}

async function main(argv) {
  const cmd = argv[0], { flags: f, pos } = parse(argv.slice(1));
  if (cmd === 'make') return make(pos[0], f);
  if (cmd === 'test') return selfTest();
  fail('node scripts/blinkreveal.mjs make <picture.png | --text "WORD"> --out <folder> [--seconds 8] [--size 1080x1920] ... | test');
}
if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try { console.log(await main(process.argv.slice(2))) }
  catch (e) { if (e instanceof Refuse) { console.error(String(e.message).replace(/\.$/, '')); process.exit(e.exit) } throw e }
}
