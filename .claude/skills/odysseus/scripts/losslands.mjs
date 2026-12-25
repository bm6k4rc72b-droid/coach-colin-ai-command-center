#!/usr/bin/env node
// Loss landscapes from the optimization literature, and how gradient descent and its cousins move across them: a shaded 3D
// sheet or a contour map with each optimizer's path drawn as it descends, a labelled ball each. Zero dependencies.
//   node scripts/losslands.mjs list
//        the surfaces in data/loss-surfaces.json: name, title, formula, window, minima and the paper it comes from
//   node scripts/losslands.mjs make <surface> --out <folder> [--optimizers sgd,momentum,adam,rmsprop] [--lr 0.01 | sgd=0.001,adam=0.05]
//        [--steps 300] [--seconds 10] [--size 1920x1080] [--view 3d|contour] [--start x,y]
//        runs the optimizers here, now, from the same formula (central-difference gradients), and writes <folder>/film.html:
//        the surface, the paths growing step by step, a ball and a label per optimizer, the formula and the citation.
//        Film contract: window.film = { seconds, ready, draw(t) }; window.film.params (view, labels, and one switch per
//        optimizer) and window.film.set({...}) redraw live. draw(t) is the same for the same t, also after a jump back.
//   node scripts/losslands.mjs test   self-test (known minima, one step of each update rule, same path twice, the page, refusals)
// import { surfaces, surface, descend, step, gradient } from './losslands.mjs'
// Update rules (one step, gradient g, learning rate η; all start from zero state):
//   sgd       θ ← θ − η g                                                   (Robbins and Monro 1951; full batch, no noise here)
//   momentum  v ← β v + g, θ ← θ − η v, β = 0.9                             (Polyak 1964, the heavy ball; PyTorch's form)
//   adam      m ← β1 m + (1−β1) g, s ← β2 s + (1−β2) g², θ ← θ − η m̂ / (√ŝ + ε), β1 0.9, β2 0.999, ε 1e-8 (Kingma and Ba 2015)
//   rmsprop   s ← ρ s + (1−ρ) g², θ ← θ − η g / (√s + ε), ρ 0.9, ε 1e-8      (Tieleman and Hinton 2012, lecture 6.5)
// Built from: hematteo/atlas-of-loss-surfaces (MIT), the surfaces' formulas, windows and starting points from js/atlas.js and
//   their papers from REFERENCES.md (commit 13bbbe9c8f88fdab2272a23d9ab3dcba18b3439c); the app itself is not copied.
import './oops.js'; // plain-English errors
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), DATA = path.join(HERE, '..', 'data', 'loss-surfaces.json');
export const OPTIMIZERS = ['sgd', 'momentum', 'adam', 'rmsprop'];
export const NAMES = { sgd: 'SGD', momentum: 'Momentum', adam: 'Adam', rmsprop: 'RMSprop' };
export const COLOURS = { sgd: '#ff5a36', momentum: '#ffc22e', adam: '#a77bff', rmsprop: '#3fe0c5' };
export const HP = { beta: 0.9, beta1: 0.9, beta2: 0.999, rho: 0.9, eps: 1e-8 };
const refuse = m => { const e = Error(m); e.refuse = true; throw e };

// only arithmetic on x and y and Math's functions: the formula text is code, so nothing else may run
const SAFE = /^(?:[\sxy0-9.+\-*/(),eE]|\*\*|Math\.(?:PI|E|exp|sqrt|cos|sin|tan|log|abs|atan|atan2|tanh|cosh|sinh|pow|min|max|hypot))+$/;
export function compile(expr) {
  if (typeof expr !== 'string' || !SAFE.test(expr)) refuse(`the formula "${expr}" may only use x, y, numbers, + - * / ** ( ) and Math functions`);
  const f = new Function('x', 'y', '"use strict"; return (' + expr + ');');
  if (!Number.isFinite(f(0.3, 0.2))) refuse(`the formula "${expr}" does not give a number at (0.3, 0.2)`);
  return f;
}
export function surfaces() { const d = JSON.parse(fs.readFileSync(DATA, 'utf8')); return d.surfaces.map(s => ({ ...s, f: compile(s.formula) })) }
export function surface(name) {
  const all = surfaces(), s = all.find(q => q.name === String(name).toLowerCase());
  if (!s) refuse(`there is no surface called "${name}": try ${all.map(q => q.name).join(', ')} (node scripts/losslands.mjs list)`);
  return s;
}
// central differences, the step scaled to the point
export function gradient(f, x, y) { const hx = 1e-6 * Math.max(1, Math.abs(x)), hy = 1e-6 * Math.max(1, Math.abs(y)); return [(f(x + hx, y) - f(x - hx, y)) / (2 * hx), (f(x, y + hy) - f(x, y - hy)) / (2 * hy)] }

// one step of one optimizer: p = [x, y], st its state (starts {}), g the gradient; returns the new point, st is updated
export function step(name, p, st, g, lr, hp = HP) {
  if (name === 'sgd') return [p[0] - lr * g[0], p[1] - lr * g[1]];
  if (name === 'momentum') { const v = st.v || [0, 0]; st.v = [hp.beta * v[0] + g[0], hp.beta * v[1] + g[1]]; return [p[0] - lr * st.v[0], p[1] - lr * st.v[1]] }
  if (name === 'adam') {
    const m = st.m || [0, 0], s = st.s || [0, 0], t = (st.t || 0) + 1; st.t = t;
    st.m = [hp.beta1 * m[0] + (1 - hp.beta1) * g[0], hp.beta1 * m[1] + (1 - hp.beta1) * g[1]];
    st.s = [hp.beta2 * s[0] + (1 - hp.beta2) * g[0] ** 2, hp.beta2 * s[1] + (1 - hp.beta2) * g[1] ** 2];
    const c1 = 1 - hp.beta1 ** t, c2 = 1 - hp.beta2 ** t;
    return [0, 1].map(i => p[i] - lr * (st.m[i] / c1) / (Math.sqrt(st.s[i] / c2) + hp.eps));
  }
  if (name === 'rmsprop') { const s = st.s || [0, 0]; st.s = [hp.rho * s[0] + (1 - hp.rho) * g[0] ** 2, hp.rho * s[1] + (1 - hp.rho) * g[1] ** 2]; return [0, 1].map(i => p[i] - lr * g[i] / (Math.sqrt(st.s[i]) + hp.eps)) }
  refuse(`there is no optimizer called "${name}": use ${OPTIMIZERS.join(', ')}`);
}
// every optimizer from the same start: paths of [x, y, f], cut short (diverged) if a step runs away
export function descend(s, { optimizers = OPTIMIZERS, lr = {}, steps = 300, start } = {}) {
  const p0 = start || s.starts[0], out = {};
  for (const o of optimizers) {
    const eta = lr[o] ?? s.lr[o], st = {}; let p = [p0[0], p0[1]]; const path = [[p[0], p[1], s.f(p[0], p[1])]]; let diverged = false;
    for (let k = 0; k < steps; k++) {
      const q = step(o, p, st, gradient(s.f, p[0], p[1]), eta), fq = s.f(q[0], q[1]);
      if (!Number.isFinite(fq) || Math.abs(q[0]) > 1e3 || Math.abs(q[1]) > 1e3) { diverged = true; break }
      p = q; path.push([q[0], q[1], fq]);
    }
    out[o] = { lr: eta, path, diverged };
  }
  return out;
}

// ---------- the film page: a plain 2D canvas, the sheet drawn back to front ----------
function pageHtml(CFG) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${CFG.title}: optimizers descending</title>
<style>html,body{margin:0;background:#0d1117;overflow:hidden}canvas{display:block}</style></head><body>
<canvas id="c" width="${CFG.w}" height="${CFG.h}"></canvas>
<script>
// Built by scripts/losslands.mjs from data/loss-surfaces.json (after hematteo/atlas-of-loss-surfaces, MIT). Paths computed at make time.
const CFG = ${JSON.stringify(CFG)};
const f = new Function('x', 'y', '"use strict"; return (' + CFG.formula + ');');
const cv = document.getElementById('c'), cx = cv.getContext('2d'), W = cv.width, H = cv.height, U = Math.min(W, H) / 1080;
const [X0, X1, Y0, Y1] = CFG.domain, CXm = (X0 + X1) / 2, CYm = (Y0 + Y1) / 2, SPAN = Math.max(X1 - X0, Y1 - Y0) / 2;
const state = { view: CFG.view, labels: true, show: Object.fromEntries(CFG.opts.map(o => [o.name, true])) };
// the height, squashed to 0..1 on a log scale with its knee at H, so the valley floor and the high walls both show
let GMAX = 0; for (let j = 0; j <= 60; j++) for (let i = 0; i <= 60; i++) GMAX = Math.max(GMAX, f(X0 + (X1 - X0) * i / 60, Y0 + (Y1 - Y0) * j / 60) - CFG.fmin);
const LOGMAX = Math.log1p(Math.max(GMAX, 1e-9) / CFG.H);
const hn = (x, y) => { const g = Math.max(0, f(x, y) - CFG.fmin); return Math.min(1, Math.log1p(g / CFG.H) / LOGMAX) };
const RAMP = [[0, [24, 52, 72]], [0.12, [38, 96, 104]], [0.3, [96, 150, 120]], [0.5, [196, 192, 140]], [0.72, [226, 214, 186]], [1, [246, 242, 234]]];
const ramp = h => { for (let i = 1; i < RAMP.length; i++) if (h <= RAMP[i][0]) { const [a, ca] = RAMP[i - 1], [b, cb] = RAMP[i], u = (h - a) / (b - a); return ca.map((v, k) => v + (cb[k] - v) * u) } return RAMP[RAMP.length - 1][1] };
// the grid, once
const ZK = 0.42, NX = W > H ? 110 : 80, NY = Math.max(24, Math.round(NX * (Y1 - Y0) / (X1 - X0)));
const GX = [], GY = [], GZ = [];
for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const x = X0 + (X1 - X0) * i / NX, y = Y0 + (Y1 - Y0) * j / NY; GX.push((x - CXm) / SPAN); GY.push((y - CYm) / SPAN); GZ.push(ZK * hn(x, y)) }
const LIGHT = (() => { const v = [-0.5, 0.6, 0.75], l = Math.hypot(...v); return v.map(a => a / l) })();
const SHADE = [];
for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
  const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1;
  const ux = GX[b] - GX[a], uz = (GZ[b] + GZ[d] - GZ[a] - GZ[c]) / 2, vy = GY[c] - GY[a], vz = (GZ[c] + GZ[d] - GZ[a] - GZ[b]) / 2;
  let n = [-uz * vy, -ux * vz, ux * vy]; const l = Math.hypot(...n); n = n.map(q => q / l);
  const lam = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]), col = ramp((GZ[a] + GZ[b] + GZ[c] + GZ[d]) / (4 * ZK));
  const k = 0.45 + 0.62 * lam; SHADE.push('rgb(' + col.map(v => Math.round(Math.min(255, v * k))).join(',') + ')');
}
// the camera: a slow drift of the yaw over the clip, a fixed pitch, mild perspective
let cam = { yaw: 0, pitch: 0 }, FIT = { S: 1, ox: 0, oy: 0 };
function proj(X, Y, Z) {
  const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), xr = X * cy - Y * sy, yr = X * sy + Y * cy, ce = Math.cos(cam.pitch), se = Math.sin(cam.pitch);
  const up = Z * ce + yr * se, depth = yr * ce - Z * se, k = 4 / (4 + depth);
  return [FIT.ox + FIT.S * xr * k, FIT.oy - FIT.S * up * k, depth];
}
// fit the sheet in the frame once, over the whole drift of the camera, below the title and above the citation
(() => { let a = [Infinity, Infinity, -Infinity, -Infinity];
  for (const u of [0, 0.25, 0.5, 0.75, 1]) { cam = { yaw: (CFG.yaw + 14 * (u - 0.5)) * Math.PI / 180, pitch: CFG.pitch * Math.PI / 180 };
    for (let i = 0; i < GX.length; i += 3) { const p = proj(GX[i], GY[i], GZ[i]); a = [Math.min(a[0], p[0]), Math.min(a[1], p[1]), Math.max(a[2], p[0]), Math.max(a[3], p[1])] } }
  const top = H * (W > H ? 0.17 : 0.14), bot = H - 90 * U, S = Math.min((W * 0.92) / (a[2] - a[0]), (bot - top) / (a[3] - a[1]));
  FIT = { S, ox: W / 2 - S * (a[0] + a[2]) / 2, oy: (top + bot) / 2 - S * (a[1] + a[3]) / 2 } })();
const toW = (x, y) => [(x - CXm) / SPAN, (y - CYm) / SPAN, ZK * hn(x, y) + 0.012];
function sheet3d() {
  const P = GX.map((_, i) => proj(GX[i], GY[i], GZ[i])), quads = [];
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i; quads.push([a, (P[a][2] + P[a + 1][2] + P[a + NX + 1][2] + P[a + NX + 2][2]) / 4, j * NX + i]) }
  quads.sort((p, q) => q[1] - p[1] || p[0] - q[0]);
  cx.lineWidth = 0.8;
  for (const [a, , s] of quads) {
    const p = [P[a], P[a + 1], P[a + NX + 2], P[a + NX + 1]]; cx.fillStyle = cx.strokeStyle = SHADE[s];
    cx.beginPath(); cx.moveTo(p[0][0], p[0][1]); for (let k = 1; k < 4; k++) cx.lineTo(p[k][0], p[k][1]); cx.closePath(); cx.fill(); cx.stroke();
  }
  return (x, y) => { const w = toW(x, y), q = proj(w[0], w[1], w[2]); return [q[0], q[1]] };
}
// the contour map: shaded pixels once, contour lines by marching squares once
let MAP = null;
function buildMap(bw, bh) {
  const off = document.createElement('canvas'); off.width = bw; off.height = bh; const o = off.getContext('2d'), img = o.createImageData(bw, bh);
  const hh = (i, j) => hn(X0 + (X1 - X0) * i / (bw - 1), Y1 - (Y1 - Y0) * j / (bh - 1));
  for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
    const h = hh(i, j), dx = hh(Math.min(bw - 1, i + 1), j) - hh(Math.max(0, i - 1), j), dy = hh(i, Math.min(bh - 1, j + 1)) - hh(i, Math.max(0, j - 1));
    const k = Math.max(0.55, Math.min(1.25, 1 - 18 * (dx * 0.6 - dy * 0.8))), c = ramp(h), q = 4 * (j * bw + i);
    img.data[q] = Math.min(255, c[0] * k); img.data[q + 1] = Math.min(255, c[1] * k); img.data[q + 2] = Math.min(255, c[2] * k); img.data[q + 3] = 255;
  }
  o.putImageData(img, 0, 0);
  const segs = [], N = 180, M = Math.max(20, Math.round(N * (Y1 - Y0) / (X1 - X0))), V = [];
  for (let j = 0; j <= M; j++) { V.push([]); for (let i = 0; i <= N; i++) V[j].push(hn(X0 + (X1 - X0) * i / N, Y0 + (Y1 - Y0) * j / M)) }
  for (let L = 1; L < 16; L++) { const lv = L / 16;
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
      const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], v = c.map(([a, b]) => V[b][a]), pts = [];
      for (let e = 0; e < 4; e++) { const a = v[e], b = v[(e + 1) % 4]; if ((a < lv) !== (b < lv)) { const u = (lv - a) / (b - a), p = c[e], q = c[(e + 1) % 4]; pts.push([X0 + (X1 - X0) * (p[0] + (q[0] - p[0]) * u) / N, Y0 + (Y1 - Y0) * (p[1] + (q[1] - p[1]) * u) / M]) } }
      if (pts.length >= 2) segs.push(pts[0], pts[1]); if (pts.length === 4) segs.push(pts[2], pts[3]);
    } }
  return { off, segs };
}
function sheetMap() {
  const ar = (X1 - X0) / (Y1 - Y0), mw = W * 0.86, mh = H * 0.70; let w = mw, h = w / ar; if (h > mh) { h = mh; w = h * ar }
  const ox = (W - w) / 2, oy = H * 0.15 + (mh - h) / 2;
  if (!MAP) MAP = buildMap(Math.round(Math.min(640, w)), Math.round(Math.min(640, w) / ar));
  cx.imageSmoothingEnabled = true; cx.drawImage(MAP.off, ox, oy, w, h);
  const at = (x, y) => [ox + (x - X0) / (X1 - X0) * w, oy + (Y1 - y) / (Y1 - Y0) * h];
  cx.strokeStyle = 'rgba(20,28,36,0.38)'; cx.lineWidth = 1 * U; cx.beginPath();
  for (let k = 0; k < MAP.segs.length; k += 2) { const a = at(...MAP.segs[k]), b = at(...MAP.segs[k + 1]); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]) } cx.stroke();
  cx.strokeStyle = 'rgba(230,235,240,0.35)'; cx.strokeRect(ox, oy, w, h);
  return at;
}
const inside = (x, y) => x >= X0 && x <= X1 && y >= Y0 && y <= Y1;
const ease = u => u * u * (1.5 - 0.5 * u);           // slower at first, so the first big steps can be seen
const stepAt = t => CFG.steps * ease(Math.min(1, Math.max(0, (t - 0.6) / Math.max(0.1, CFG.seconds - 1.6))));
function pointAt(path, k) { const n = path.length - 1, kk = Math.min(k, n), i = Math.floor(kk), u = kk - i, a = path[i], b = path[Math.min(n, i + 1)]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u] }
function draw(t) {
  cam = { yaw: (CFG.yaw + 14 * (t / CFG.seconds - 0.5)) * Math.PI / 180, pitch: CFG.pitch * Math.PI / 180 };
  const bg = cx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0f141b'); bg.addColorStop(1, '#1a212b'); cx.fillStyle = bg; cx.fillRect(0, 0, W, H);
  const at = state.view === '3d' ? sheet3d() : sheetMap(), k = stepAt(t), balls = {};
  // the minima and saddles, marked
  for (const [x, y] of CFG.minima) if (inside(x, y)) { const [px, py] = at(x, y); cx.strokeStyle = 'rgba(255,255,255,0.85)'; cx.lineWidth = 2 * U; cx.beginPath(); cx.moveTo(px - 6 * U, py - 6 * U); cx.lineTo(px + 6 * U, py + 6 * U); cx.moveTo(px + 6 * U, py - 6 * U); cx.lineTo(px - 6 * U, py + 6 * U); cx.stroke() }
  for (const [x, y] of CFG.saddles) if (inside(x, y)) { // a ring, dark under white so it reads on light and dark ground, and its name
    const [px, py] = at(x, y);
    for (const [lw, col] of [[5 * U, 'rgba(10,14,20,0.75)'], [2.5 * U, 'rgba(255,255,255,0.95)']]) { cx.strokeStyle = col; cx.lineWidth = lw; cx.beginPath(); cx.arc(px, py, 11 * U, 0, 6.283); cx.stroke() }
    if (state.labels) { cx.font = '600 ' + (18 * U) + 'px Segoe UI, Arial, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'top'; cx.lineWidth = 4 * U; cx.strokeStyle = 'rgba(10,14,20,0.8)'; cx.strokeText('saddle', px, py + 15 * U); cx.fillStyle = '#ffffff'; cx.fillText('saddle', px, py + 15 * U); cx.textAlign = 'left' }
  }
  const shown = CFG.opts.filter(o => state.show[o.name]);
  for (const o of shown) { // the trail so far
    const n = Math.floor(Math.min(k, o.path.length - 1)); cx.lineJoin = 'round'; cx.lineCap = 'round';
    for (const [lw, col] of [[6 * U, 'rgba(10,14,20,0.55)'], [3 * U, o.colour]]) {
      cx.strokeStyle = col; cx.lineWidth = lw; cx.beginPath(); let on = false;
      for (let i = 0; i <= n + 1; i++) { const p = i <= n ? o.path[i] : pointAt(o.path, k); if (!inside(p[0], p[1])) { on = false; continue } const q = at(p[0], p[1]); on ? cx.lineTo(q[0], q[1]) : cx.moveTo(q[0], q[1]); on = true }
      cx.stroke();
    }
  }
  cx.textBaseline = 'middle';
  const placed = []; // balls on screen; balls that meet share one stack of labels, so no label hides another
  for (const o of shown) { const p = pointAt(o.path, k); balls[o.name] = p; if (inside(p[0], p[1])) { const [px, py] = at(p[0], p[1]); placed.push({ o, px, py }) } }
  placed.forEach((b, i) => {
    const near = placed.filter((c, j) => Math.hypot(c.px - b.px, c.py - b.py) < 40 * U);
    if (near.length > 1) { const a = near[0], slot = near.indexOf(b); b.lx = a.px; b.ly = a.py - 15 * U * (near.length - 1) + slot * 30 * U; b.lead = slot > 0 || near.length > 1 }
    else { b.lx = b.px; b.ly = b.py + (CFG.opts.indexOf(b.o) % 2 ? 1 : -1) * 22 * U }
    b.anchor = near.length > 1 ? near[0] : b;
  });
  for (const { o, px, py } of placed) { // the balls
    const r = 11 * U, g = cx.createRadialGradient(px - r * 0.35, py - r * 0.35, r * 0.1, px, py, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, o.colour); g.addColorStop(1, 'rgba(0,0,0,0.6)');
    cx.fillStyle = g; cx.beginPath(); cx.arc(px, py, r, 0, 6.283); cx.fill(); cx.strokeStyle = 'rgba(10,14,20,0.8)'; cx.lineWidth = 1.5 * U; cx.stroke();
  }
  if (state.labels) for (const b of placed) { // the labels, to the right; a stacked one gets a thin leader line to its ball
    const txt = b.o.label, x0 = Math.max(b.lx, b.anchor.px) + 24 * U; cx.font = '600 ' + (22 * U) + 'px Segoe UI, Arial, sans-serif'; const tw = cx.measureText(txt).width;
    if (b.anchor !== b) { cx.strokeStyle = b.o.colour; cx.lineWidth = 1.5 * U; cx.beginPath(); cx.moveTo(b.px + 9 * U, b.py); cx.lineTo(x0, b.ly); cx.stroke() }
    cx.fillStyle = 'rgba(10,14,20,0.72)'; cx.fillRect(x0, b.ly - 14 * U, tw + 14 * U, 28 * U); cx.fillStyle = b.o.colour; cx.fillText(txt, x0 + 7 * U, b.ly);
  }
  window.film.labelBoxes = state.labels ? placed.map(b => [Math.max(b.lx, b.anchor.px) + 24 * U, b.ly - 14 * U, 28 * U]) : [];
  // words: title, formula, legend, step, citation
  if (state.labels) {
    cx.textBaseline = 'alphabetic'; cx.textAlign = 'left'; cx.fillStyle = '#f2f4f7'; cx.font = '600 ' + (44 * U) + 'px Segoe UI, Arial, sans-serif'; cx.fillText(CFG.title, 48 * U, 76 * U);
    cx.font = (26 * U) + 'px Segoe UI, Arial, sans-serif'; cx.fillStyle = 'rgba(230,236,242,0.8)'; cx.fillText(CFG.pretty, 48 * U, 116 * U);
    cx.textAlign = 'right'; cx.font = (24 * U) + 'px Segoe UI, Arial, sans-serif';
    shown.forEach((o, i) => { const p = balls[o.name], y = 62 * U + i * 34 * U; cx.fillStyle = o.colour; cx.fillText(o.label + '  η ' + o.lr + '   f ' + (p ? p[2].toPrecision(3) : '') + (o.diverged && k >= o.path.length - 1 ? '  (diverged)' : ''), W - 48 * U, y) });
    cx.fillStyle = 'rgba(230,236,242,0.7)'; cx.fillText('step ' + Math.min(CFG.steps, Math.round(k)) + ' of ' + CFG.steps, W - 48 * U, 62 * U + shown.length * 34 * U + 8 * U);
    cx.textAlign = 'left'; cx.font = (17 * U) + 'px Segoe UI, Arial, sans-serif'; cx.fillStyle = 'rgba(220,226,234,0.62)';
    const lines = [''], maxw = W - 96 * U; // the citation, wrapped to the frame
    for (const word of CFG.citation.split(' ')) { const tryL = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + word : word; if (cx.measureText(tryL).width > maxw && lines[lines.length - 1]) lines.push(word); else lines[lines.length - 1] = tryL }
    lines.forEach((l, i) => cx.fillText(l, 48 * U, H - 30 * U - (lines.length - 1 - i) * 22 * U));
  }
  window.film.t = t; window.film.balls = balls;
}
const params = () => [
  { name: 'view', label: 'View', type: 'choice', options: ['3d', 'contour'], value: state.view, live: true },
  { name: 'labels', label: 'Labels and words', type: 'bool', value: state.labels, live: true },
  ...CFG.opts.slice(0, 4).map(o => ({ name: o.name, label: 'Show ' + o.label, type: 'bool', value: state.show[o.name], live: true }))];
window.film = { seconds: CFG.seconds, ready: Promise.resolve(), t: 0, draw(t) { draw(t); return Promise.resolve() }, params: params(),
  set(o) {
    for (const [k, v] of Object.entries(o || {})) {
      const on = v === true || v === 'true' || v === 1;
      if (k === 'view') { if (!['3d', 'contour'].includes(v)) throw Error('view is 3d or contour'); state.view = v }
      else if (k === 'labels') state.labels = on;
      else if (k in state.show) state.show[k] = on;
      else throw Error('no setting called ' + k);
    }
    this.params = params(); return this.draw(this.t);
  } };
draw(0);
</script></body></html>`;
}

export function make(name, o = {}) {
  const s = surface(name), optimizers = o.optimizers || OPTIMIZERS, steps = o.steps ?? 300, seconds = o.seconds ?? 10;
  const runs = descend(s, { optimizers, lr: o.lr || {}, steps, start: o.start });
  const r6 = v => +v.toPrecision(7);
  const CFG = { title: s.title, pretty: s.pretty, formula: s.formula, domain: s.domain, H: s.H, fmin: s.fmin, minima: s.minima, saddles: s.saddles || [],
    citation: 'After ' + s.citation + ' Surface from the Atlas of Loss Surfaces (Matteo He), plate ' + s.plate + '.',
    steps, seconds, view: o.view || '3d', w: o.w || 1920, h: o.h || 1080, yaw: s.view.yaw, pitch: s.view.pitch,
    opts: optimizers.map(n => ({ name: n, label: NAMES[n], colour: COLOURS[n], lr: runs[n].lr, diverged: runs[n].diverged, path: runs[n].path.map(p => p.map(r6)) })) };
  fs.mkdirSync(o.out, { recursive: true }); const file = path.join(o.out, 'film.html'); fs.writeFileSync(file, pageHtml(CFG));
  return { file, s, runs };
}

// ---------- self-test ----------
async function test() {
  let pass = 0, fail = 0; const ok = (name, c, extra = '') => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + name + (extra ? '  (' + extra + ')' : '')) };
  const all = surfaces();
  // 1. known minima: Newton's method from each listed minimum stays put, the Hessian is positive there, f is the listed value
  const hess = (f, x, y) => { const h = 1e-4, fxx = (f(x + h, y) - 2 * f(x, y) + f(x - h, y)) / h / h, fyy = (f(x, y + h) - 2 * f(x, y) + f(x, y - h)) / h / h, fxy = (f(x + h, y + h) - f(x + h, y - h) - f(x - h, y + h) + f(x - h, y - h)) / (4 * h * h); return [fxx, fxy, fyy] };
  for (const s of all) {
    let worst = 0, posdef = true, val = 0;
    for (const [mx, my, mf] of s.minima) {
      let x = mx, y = my;
      if (s.minimaKind === 'points') for (let i = 0; i < 20; i++) { const g = gradient(s.f, x, y), [a, b, c] = hess(s.f, x, y), det = a * c - b * b; if (!det) break; x -= (c * g[0] - b * g[1]) / det; y -= (a * g[1] - b * g[0]) / det }
      const [a, b, c] = hess(s.f, x, y); if (s.minimaKind === 'points' && !(a > 0 && a * c - b * b > 0)) posdef = false;
      worst = Math.max(worst, Math.hypot(x - mx, y - my), Math.hypot(...gradient(s.f, mx, my)) * (s.minimaKind === 'points' ? 0 : 1)); val = Math.max(val, Math.abs(s.f(x, y) - mf));
    }
    let lo = Infinity; for (let i = 0; i <= 200; i++) for (let j = 0; j <= 200; j++) lo = Math.min(lo, s.f(s.domain[0] + (s.domain[1] - s.domain[0]) * i / 200, s.domain[2] + (s.domain[3] - s.domain[2]) * j / 200));
    ok(`${s.name}: ${s.minima.length} listed minim${s.minima.length > 1 ? 'a are' : 'um is'} real (${s.minimaKind}), f there as listed, nothing in the window below fmin`, worst < 2e-3 && val < 1e-5 && posdef && lo >= s.fmin - 1e-6, `moved ${worst.toExponential(1)}, |Δf| ${val.toExponential(1)}`);
    for (const sd of s.saddles || []) { const g = gradient(s.f, sd[0], sd[1]), [a, b, c] = hess(s.f, sd[0], sd[1]); if (!(Math.hypot(...g) < 1e-6 && a * c - b * b < 0 && Math.abs(s.f(sd[0], sd[1]) - sd[2]) < 1e-4)) { fail++; console.log(`FAIL ${s.name}: saddle at (${sd[0]}, ${sd[1]}) is not a saddle`) } }
  }
  const ros = all.find(s => s.name === 'rosenbrock'), him = all.find(s => s.name === 'himmelblau');
  ok("Rosenbrock's minimum is at (1, 1) and Himmelblau has four, all at f = 0", ros.minima.length === 1 && ros.minima[0][0] === 1 && ros.minima[0][1] === 1 && him.minima.length === 4 && him.minima.every(m => Math.abs(him.f(m[0], m[1])) < 1e-9));
  const ga = gradient(ros.f, -1.2, 1), gt = [-2 * (1 + 1.2) - 400 * -1.2 * (1 - 1.44), 200 * (1 - 1.44)];
  ok('the numeric gradient matches the analytic one on Rosenbrock at (-1.2, 1) to 1e-6', Math.abs(ga[0] - gt[0]) < 1e-6 * Math.abs(gt[0]) && Math.abs(ga[1] - gt[1]) < 1e-6 * Math.abs(gt[1]), `${ga.map(v => v.toFixed(4))} vs ${gt.map(v => v.toFixed(4))}`);
  // 2. one step of each update rule against its textbook formula, written out again here by hand
  const p = [0.5, -0.3], g = [2, -0.5], g2 = [1.5, 0.25], eta = 0.1, close = (a, b) => Math.abs(a[0] - b[0]) < 1e-12 && Math.abs(a[1] - b[1]) < 1e-12;
  ok('sgd: θ - ηg', close(step('sgd', p, {}, g, eta), [0.5 - 0.1 * 2, -0.3 + 0.1 * 0.5]));
  { const st = {}, a = step('momentum', p, st, g, eta), b = step('momentum', a, st, g2, eta);
    ok('momentum: first step is θ - ηg, second is θ₁ - ηg₂ + β(θ₁ - θ₀) (Polyak)', close(a, [0.3, -0.25]) && close(b, [a[0] - eta * g2[0] + 0.9 * (a[0] - p[0]), a[1] - eta * g2[1] + 0.9 * (a[1] - p[1])])) }
  { const st = {}, a = step('adam', p, st, g, eta), b = step('adam', a, st, g2, eta), e = 1e-8;
    const m2 = [0.9 * 0.1 * 2 + 0.1 * 1.5, 0.9 * 0.1 * -0.5 + 0.1 * 0.25], v2 = [0.999 * 0.001 * 4 + 0.001 * 2.25, 0.999 * 0.001 * 0.25 + 0.001 * 0.0625], c1 = 1 - 0.81, c2 = 1 - 0.999 ** 2;
    ok('adam: first step is θ - η·g/(|g|+ε) (bias-corrected), second matches Kingma and Ba Algorithm 1', close(a, [0.5 - 0.1 * 2 / (2 + e), -0.3 + 0.1 * 0.5 / (0.5 + e)]) && close(b, [0, 1].map(i => a[i] - eta * (m2[i] / c1) / (Math.sqrt(v2[i] / c2) + e)))) }
  { const st = {}, a = step('rmsprop', p, st, g, eta);
    ok('rmsprop: first step is θ - η·g/(√(0.1 g²)+ε)', close(a, [0.5 - 0.1 * 2 / (Math.sqrt(0.1 * 4) + 1e-8), -0.3 + 0.1 * 0.5 / (Math.sqrt(0.1 * 0.25) + 1e-8)])) }
  // 3. the same inputs give the same path; the defaults reach somewhere sensible
  const A = JSON.stringify(descend(ros, { steps: 300 })), B = JSON.stringify(descend(ros, { steps: 300 }));
  ok('the same surface, start, rates and steps give the same paths, number for number', A === B);
  const r = descend(ros, { steps: 3000 }), end = o => r[o].path[r[o].path.length - 1];
  ok('on Rosenbrock from (-1.2, 1) all four descend; momentum and Adam reach (1, 1) within 0.05 in 3000 steps', OPTIMIZERS.every(o => !r[o].diverged && end(o)[2] < r[o].path[0][2]) && ['momentum', 'adam'].every(o => Math.hypot(end(o)[0] - 1, end(o)[1] - 1) < 0.05), OPTIMIZERS.map(o => o + ' ' + end(o).slice(0, 2).map(v => v.toFixed(3))).join(', '));
  const sad = descend(all.find(s => s.name === 'saddle'), { optimizers: ['sgd'], steps: 300 }).sgd.path, near = sad.findIndex(q => Math.hypot(q[0], q[1]) < 0.05), last = sad[sad.length - 1];
  ok('on the strict saddle, gradient descent comes within 0.05 of the saddle, then leaves for a minimum at (0, ±1)', near > 0 && Math.abs(Math.abs(last[1]) - 1) < 0.05, `near the saddle at step ${near}, ends at (${last[0].toFixed(3)}, ${last[1].toFixed(3)})`);
  // 4. the page
  const os = await import('node:os'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'losslands '));
  try {
    const { file } = make('rosenbrock', { out: dir, steps: 120, seconds: 6, w: 960, h: 540 }), h = fs.readFileSync(file, 'utf8');
    ok('the page keeps the film contract (seconds, ready, draw(t)), params and set(), the citation, and no network', /window\.film = \{ seconds: CFG\.seconds, ready:/.test(h) && /draw\(t\)/.test(h) && /set\(o\)/.test(h) && /Rosenbrock, H\. H\. \(1960\)/.test(h) && !/https?:\/\//.test(h));
    const stub = () => new Proxy(function () { }, { get: (t, k) => k === 'createImageData' ? (w, hh) => ({ data: new Uint8ClampedArray(w * hh * 4) }) : k === 'measureText' ? () => ({ width: 50 }) : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() { } }) : (k in t ? t[k] : stub()), set: () => true, apply: () => stub() });
    const el = () => ({ width: 960, height: 540, getContext: () => stub() }), win = {};
    new Function('window', 'document', /<script>([\s\S]*)<\/script>/.exec(h)[1])(win, { getElementById: el, createElement: el });
    const F = win.film, ps = F.params, TYPES = ['number', 'choice', 'color', 'bool', 'text'];
    ok('the page: 3 to 6 params, each with name, label, type, value and live (view, labels, one per optimizer)', ps.length >= 3 && ps.length <= 6 && ps.every(q => q.name && q.label && TYPES.includes(q.type) && q.value !== undefined && typeof q.live === 'boolean') && ps[0].name === 'view');
    await F.draw(3); const b3 = JSON.stringify(F.balls); await F.draw(5.5); const b5 = JSON.stringify(F.balls); await F.draw(3);
    ok('the page: draw(t) puts every ball in the same place after a jump back, and the balls move over the clip', JSON.stringify(F.balls) === b3 && b3 !== b5);
    await F.draw(6); const endP = r => r.path[r.path.length - 1].slice(0, 2), made = descend(ros, { steps: 120 });
    ok('the page: at the end each ball sits where the command line run ended', OPTIMIZERS.every(o => Math.hypot(F.balls[o][0] - endP(made[o])[0], F.balls[o][1] - endP(made[o])[1]) < 1e-5));
    await F.set({ view: 'contour', adam: false }); ok('the page: set({ view: contour, adam: false }) redraws without Adam', !('adam' in F.balls) && 'sgd' in F.balls);
    const sd = path.join(dir, 'sad'), hs = fs.readFileSync(make('saddle', { out: sd, w: 960, h: 540 }).file, 'utf8'), w2 = {};
    new Function('window', 'document', /<script>([\s\S]*)<\/script>/.exec(hs)[1])(w2, { getElementById: el, createElement: el });
    await w2.film.draw(10); const bx = w2.film.labelBoxes, overlap = bx.some((a, i) => bx.some((b, j) => j > i && Math.abs(a[0] - b[0]) < 60 && Math.abs(a[1] - b[1]) < a[2]));
    const together = Object.values(w2.film.balls).every(p => Math.hypot(p[0], p[1] - 1) < 0.02);
    ok('the page: on the saddle all four balls end on one minimum and their labels stack without overlapping', together && bx.length === 4 && !overlap, bx.map(b => b.map(v => Math.round(v)).join(',')).join(' | '));
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
  // 5. refusals, one line each
  const { spawnSync } = await import('node:child_process'), me = fileURLToPath(import.meta.url);
  const no = (name, want, ...a) => { const q = spawnSync(process.execPath, [me, ...a], { encoding: 'utf8' }), t = (q.stdout + q.stderr).trim(); ok(name, q.status !== 0 && want.test(t) && t.split('\n').length === 1, t) };
  no('refuses an unknown surface in one line', /no surface called "everest"/, 'make', 'everest', '--out', dir);
  no('refuses an unknown optimizer in one line', /no optimizer called "lbfgs"/, 'make', 'rosenbrock', '--out', dir, '--optimizers', 'sgd,lbfgs');
  no('refuses a learning rate that is not a positive number in one line', /--lr/, 'make', 'rosenbrock', '--out', dir, '--lr', '-1');
  no('refuses a start outside the window in one line', /--start/, 'make', 'rosenbrock', '--out', dir, '--start', '9,9');
  no('refuses a missing --out in one line', /--out/, 'make', 'rosenbrock');
  no('refuses a bad view in one line', /--view/, 'make', 'rosenbrock', '--out', dir, '--view', 'side');
  no('refuses an unknown command in one line', /use: node scripts\/losslands\.mjs/, 'dance');
  ok('a formula that is not plain arithmetic is refused', (() => { try { compile('process.exit(1)'); return false } catch (e) { return /may only use/.test(e.message) } })());
  console.log(`losslands self-test: ${pass} passed, ${fail} failed`);
  if (fail) process.exit(1);
}

// ---------- command line ----------
const USE = 'use: node scripts/losslands.mjs list | make <surface> --out <folder> [--optimizers sgd,momentum,adam,rmsprop] [--lr ...] [--steps 300] [--seconds 10] [--size 1920x1080] [--view 3d|contour] [--start x,y] | test';
const argv = list => { const a = { _: [] }; for (let i = 0; i < list.length; i++) list[i].startsWith('--') ? a[list[i].slice(2)] = list[i + 1] !== undefined && !list[i + 1].startsWith('--') ? list[++i] : 'yes' : a._.push(list[i]); return a };
async function main() {
  const a = argv(process.argv.slice(2)), cmd = a._[0];
  if (cmd === 'list') {
    for (const s of surfaces()) console.log(`${s.name.padEnd(11)} ${s.title} (atlas plate ${s.plate})\n            ${s.pretty}   window x ${s.domain[0]}..${s.domain[1]}, y ${s.domain[2]}..${s.domain[3]}\n            minima: ${s.minima.map(m => `(${m[0]}, ${m[1]}) f ${m[2]}`).join(', ')}${/curve/.test(s.minimaKind) ? ' (on the ' + s.minimaKind + ')' : ''}\n            ${s.citation}`);
    return;
  }
  if (cmd === 'make') {
    if (!a._[1]) refuse('make needs a surface name: ' + surfaces().map(s => s.name).join(', '));
    const s = surface(a._[1]);
    if (!a.out || a.out === 'yes') refuse('make needs --out <folder> for film.html');
    const optimizers = (a.optimizers || OPTIMIZERS.join(',')).split(',').map(q => q.trim().toLowerCase()).filter(Boolean);
    for (const o of optimizers) if (!OPTIMIZERS.includes(o)) refuse(`there is no optimizer called "${o}": use ${OPTIMIZERS.join(', ')}`);
    if (new Set(optimizers).size !== optimizers.length || !optimizers.length) refuse('--optimizers lists each optimizer once, like sgd,adam');
    const lr = {};
    if (a.lr !== undefined) for (const part of String(a.lr).split(',')) {
      const [k, v] = part.includes('=') ? part.split('=') : [null, part], n = Number(v);
      if (!(n > 0) || n > 10) refuse(`--lr ${a.lr}: a learning rate is a number above 0 and at most 10, one for all (0.01) or per optimizer (sgd=0.001,adam=0.05)`);
      if (k && !OPTIMIZERS.includes(k)) refuse(`--lr ${a.lr}: there is no optimizer called "${k}"`);
      if (k) lr[k] = n; else for (const o of OPTIMIZERS) lr[o] = n;
    }
    const int = (k, def, lo, hi) => { if (a[k] === undefined) return def; const n = Number(a[k]); if (!Number.isFinite(n) || n < lo || n > hi) refuse(`--${k} ${a[k]} is not a number from ${lo} to ${hi}`); return n };
    const steps = Math.round(int('steps', 300, 1, 20000)), seconds = int('seconds', 10, 1, 600);
    const sz = /^(\d+)x(\d+)$/.exec(a.size || '1920x1080'); if (!sz || +sz[1] < 64 || +sz[2] < 64 || +sz[1] > 4096 || +sz[2] > 4096) refuse(`--size ${a.size} should be like 1920x1080 (64 to 4096 each)`);
    const view = a.view || '3d'; if (!['3d', 'contour'].includes(view)) refuse(`--view ${view}: use 3d or contour`);
    let start;
    if (a.start !== undefined) { const v = String(a.start).split(',').map(Number); if (v.length !== 2 || !v.every(Number.isFinite) || v[0] < s.domain[0] || v[0] > s.domain[1] || v[1] < s.domain[2] || v[1] > s.domain[3]) refuse(`--start ${a.start}: give x,y inside the window x ${s.domain[0]}..${s.domain[1]}, y ${s.domain[2]}..${s.domain[3]}`); start = v }
    const { file, runs } = make(s.name, { out: a.out, optimizers, lr, steps, seconds, view, start, w: +sz[1], h: +sz[2] });
    console.log(`wrote ${file}\n${s.title}: ${steps} steps from (${(start || s.starts[0]).join(', ')}) over ${seconds} s`);
    for (const [o, r] of Object.entries(runs)) { const e = r.path[r.path.length - 1]; console.log(`  ${NAMES[o].padEnd(9)} η ${r.lr}: ends at (${e[0].toFixed(4)}, ${e[1].toFixed(4)}), f ${e[2].toPrecision(4)}${r.diverged ? `, diverged after ${r.path.length - 1} steps` : ''}`) }
    console.log(`citation: ${s.citation}\nlive settings: view, labels, ${optimizers.slice(0, 4).join(', ')} (window.film.set)\nrender: node scripts/render.mjs "${file}" losslands.mp4 --shape ${sz[1]}x${sz[2]}`);
    return;
  }
  if (cmd === 'test') return test();
  refuse(USE);
}
if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) main().catch(e => { if (e && e.refuse) { console.error(e.message); process.exit(1) } throw e });
