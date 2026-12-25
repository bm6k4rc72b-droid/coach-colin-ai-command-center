#!/usr/bin/env node
// Whiteboard draw-on: a finished picture is redrawn on screen as if by hand. Its lines are traced stroke by stroke in the
// order a person would draw them, then its colour is scribbled in group by group, with a pen (or your own hand photo)
// following the tip. The same engine writes text out stroke by stroke. Free: our own code, no AI, no credits.
//   node scripts/drawon.mjs plan <picture.png> [--out <folder>] [--detail 1] [--groups 6]
//        finds the strokes and writes <out>/strokes.json ({ w, h, mode, width, strokes: [{ id, points, len, group }],
//        groups: [{ id, colour, box, area }] }) and <out>/strokes.png (a preview: strokes coloured by order, red first,
//        violet last, over a faint copy of the picture). --detail above 1 keeps more and shorter strokes, below 1 fewer.
//        --groups is how many colour groups (fill passes) to split the picture into (2 to 16).
//   node scripts/drawon.mjs render <picture.png> [--out <folder>] [--seconds 12] [--ink 0.6] [--fps 30] [--size WxH]
//        [--pen marker|pencil|brush|ink] [--hand none|pen|<hand.png> --tip x,y] [--plan plan.json] [--mp4 yes]
//        [--detail 1] [--groups 6]
//        writes <out>/frames/f00001.png ... (seconds x fps frames). The first --ink share of the time draws the lines (long
//        strokes take longer, with a short pen lift between strokes); the rest scribbles in the colour, largest group first,
//        showing the picture's own colours inside each group only. The last second the hand leaves the frame, and the last
//        frame is the picture exactly. Paper is the picture's lightest colour; a dark picture (chalkboard,
//        blueprint) keeps its own ground and is drawn in chalk, its light lines in their own colours. Pens: marker (even width), pencil (thin,
//        grainy, lighter), brush (tapered ends, width changes with speed), ink (brush plus a soft wash bleed).
//        --hand pen (default) draws a simple pen whose tip sits on the line; --hand <hand.png> lays your own transparent
//        hand photo on top, --tip x,y being the pen tip pixel in that photo (a photo taller than 60 % of the frame is
//        scaled to half the frame height); --hand none hides it. --size WxH fits the picture onto a WxH paper first.
//        --mp4 yes joins the frames into <out>/drawon.mp4 with ffmpeg (on PATH or ODYSSEUS_FFMPEG); without ffmpeg it
//        prints the command to join them later. A JPG input needs ffmpeg to read; otherwise give a PNG.
//        --plan plan.json times the reveal to a voice: [{ "box": [x,y,w,h], "from": 1.2, "to": 4.0 }, ...] or
//        { "srt": "subs.srt", "boxes": [[x,y,w,h], ...] } (one box per subtitle cue, in order; the srt path is read
//        next to the plan file). Strokes and colour inside each box are drawn within that cue's time; everything outside
//        every box is drawn first. Boxes are in output pixels (after --size). A cue past --seconds makes the video longer.
//   node scripts/drawon.mjs write "<text>" [--out <folder>] [--size 1920x1080] [--font <ttf>] [--seconds 4] [--ink 0.9]
//        [--fps 30] [--pen ...] [--hand ...] [--mp4 yes]
//        handwriting: with --font and ffmpeg, the text is set in that font with ffmpeg drawtext, then thinned to strokes and
//        written letter by letter, left to right; without them a built-in single-stroke letter set is used (A-Z, 0-9 and
//        basic punctuation; lower case is drawn as small capitals, with real shapes for i, j, l and t). "\n" breaks a line.
//        Also writes <out>/text.png and <out>/strokes.json.
//   node scripts/drawon.mjs test                                         self-check (no network, no ffmpeg)
//
// How the strokes are found: greyscale; then a dark-line map (a pixel darker than its neighbourhood, for line art on light
// paper) or an edge map (Sobel strength, for photos and painted pictures); thinned to one-pixel skeletons (Zhang-Suen);
// traced into polylines; simplified (Ramer-Douglas-Peucker); specks dropped. Order: long shapes first, then detail, each
// next stroke starting at the nearest free end to where the pen stopped (a stroke may be drawn backwards); when nothing is
// near, the pen goes to the next stroke in top-left to bottom-right reading order. Colour groups: k-means on the colours.
//
// Built from: ideas only, in our own words; the code is our own. letuandat131/whiteboard-animation-vi (CC0-1.0): skeleton
// strokes revealed in order; NadirWeb-App/Inkplainer-OS (no licence stated: ideas only): lines first, then colour;
// geeklee/srt-whiteboard-animation (MIT): subtitle-timed regions; geeklee/whiteboard-stream-animation (MIT): progress by
// stroke length; molly554/whiteboard-ai-tutor (MIT): a hand following the drawing; trustfuture/simon-skills (MIT): a pencil
// following the tip; YangAgent/whiteboard-animation-skill (no licence: ideas only): fill passes after the outline;
// yogendra-yatnalkar/storyboard-ai (GPL-3.0: ideas only): scene boxes timed to narration; ocho-git/HandDrawnFont (no
// licence stated: ideas only): single-stroke letters; rafaelcespedes/if-this-finds-you (MIT): handwriting reveals;
// Qizhan7/pencil-case (ideas only): pencil grain and pen kinds; axtonliu/moyun (MIT): ink wash order and bleed.
import './oops.js';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { decodePng, encodePng } from './terrain.mjs';
import { ffmpegHas } from './drawtext.mjs'; // optional ffmpeg filters, asked before use (Homebrew's ffmpeg has none)

class Refuse extends Error { constructor(m, code = 1) { super(m); this.exit = code } }
const fail = (m, code = 1) => { throw new Refuse(m, code) };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lumOf = (r, g, b) => (r * 77 + g * 150 + b * 29) >> 8;
const hash = i => { let x = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296 };
const CHALK = [236, 236, 228], SQ = Math.SQRT1_2, A = 0.4; // A: how much a stroke slows at its ends (0 = even speed)
const PENS = { marker: [32, 32, 38], pencil: [92, 92, 98], brush: [22, 22, 26], ink: [12, 12, 16] };

// ---------- pictures ----------
export function ffmpegPath() {
  const e = process.env.ODYSSEUS_FFMPEG; if (e && fs.existsSync(e)) return e;
  try { return spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0 ? 'ffmpeg' : null } catch { return null }
}
function toRgb(p) {
  const { width: w, height: h, channels: ch, depth, data } = p, out = new Uint8Array(w * h * 3), s = depth === 16 ? 8 : 0;
  for (let i = 0; i < w * h; i++) {
    const g = k => data[i * ch + k] >> s;
    let r, gg, b, a = 255;
    if (ch <= 2) { r = gg = b = g(0); if (ch === 2) a = g(1) } else { r = g(0); gg = g(1); b = g(2); if (ch === 4) a = g(3) }
    const f = a / 255; out[i * 3] = Math.round(r * f + 255 * (1 - f)); out[i * 3 + 1] = Math.round(gg * f + 255 * (1 - f)); out[i * 3 + 2] = Math.round(b * f + 255 * (1 - f));
  }
  return { w, h, rgb: out };
}
function readImage(file, what = 'picture') {
  if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) fail(`no ${what} at ${file || '(none given)'}`);
  let buf = fs.readFileSync(file);
  if (!(buf.length > 8 && buf[0] === 137 && buf[1] === 80 && buf[2] === 78 && buf[3] === 71)) {
    const ff = ffmpegPath(); if (!ff) fail(`${path.basename(file)} is not a PNG: save it as a PNG (or install ffmpeg to read JPG)`, 2);
    const tmp = path.join(os.tmpdir(), `drawon-${process.pid}-${Date.now()}.png`);
    const q = spawnSync(ff, ['-y', '-v', 'error', '-i', file, '-frames:v', '1', tmp]);
    if (q.status !== 0 || !fs.existsSync(tmp)) fail(`ffmpeg could not read ${path.basename(file)}: save it as a PNG`, 2);
    buf = fs.readFileSync(tmp); fs.rmSync(tmp, { force: true });
  }
  try { return decodePng(buf) } catch (e) { fail(`${path.basename(file)} could not be read (${e.message})`, 2) }
}
export const readPicture = file => toRgb(readImage(file));

// fits a picture onto a W x H sheet of white paper (bilinear, centred)
function fitTo(img, W, H) {
  if (img.w === W && img.h === H) return img;
  const s = Math.min(W / img.w, H / img.h), nw = img.w * s, nh = img.h * s, ox = (W - nw) / 2, oy = (H - nh) / 2, out = new Uint8Array(W * H * 3).fill(255);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const fx = (x + 0.5 - ox) / s - 0.5, fy = (y + 0.5 - oy) / s - 0.5;
    if (fx < -0.5 || fy < -0.5 || fx > img.w - 0.5 || fy > img.h - 0.5) continue;
    const x0 = clamp(Math.floor(fx), 0, img.w - 1), y0 = clamp(Math.floor(fy), 0, img.h - 1), x1 = Math.min(x0 + 1, img.w - 1), y1 = Math.min(y0 + 1, img.h - 1), ax = clamp(fx - x0, 0, 1), ay = clamp(fy - y0, 0, 1);
    for (let c = 0; c < 3; c++) {
      const p = (yy, xx) => img.rgb[(yy * img.w + xx) * 3 + c];
      out[(y * W + x) * 3 + c] = Math.round((p(y0, x0) * (1 - ax) + p(y0, x1) * ax) * (1 - ay) + (p(y1, x0) * (1 - ax) + p(y1, x1) * ax) * ay);
    }
  }
  return { w: W, h: H, rgb: out };
}

// ---------- colour groups ----------
// k-means on a sample of the colours; every pixel gets the label of its nearest centre. Groups come back largest first.
export function quantise({ w, h, rgb }, k = 6) {
  const n = w * h, step = Math.max(1, Math.floor(n / 40000)), idx = [];
  for (let i = 0; i < n; i += step) idx.push(i);
  const m = idx.length, S = new Float32Array(m * 3);
  idx.forEach((p, j) => { S[j * 3] = rgb[p * 3]; S[j * 3 + 1] = rgb[p * 3 + 1]; S[j * 3 + 2] = rgb[p * 3 + 2] });
  let seed = 12345; const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
  const C = [[S[0], S[1], S[2]]], d2 = new Float32Array(m).fill(Infinity);
  const dist = (j, c) => { const a = S[j * 3] - c[0], b = S[j * 3 + 1] - c[1], e = S[j * 3 + 2] - c[2]; return a * a + b * b + e * e };
  while (C.length < k) {
    let tot = 0; for (let j = 0; j < m; j++) { d2[j] = Math.min(d2[j], dist(j, C[C.length - 1])); tot += d2[j] }
    if (tot < 1) break;
    let r = rnd() * tot, j = 0; for (; j < m - 1; j++) { r -= d2[j]; if (r <= 0) break }
    C.push([S[j * 3], S[j * 3 + 1], S[j * 3 + 2]]);
  }
  const lab = new Uint8Array(m), near = (r, g, b) => { let best = 0, bd = Infinity; for (let c = 0; c < C.length; c++) { const a = r - C[c][0], e = g - C[c][1], f = b - C[c][2], d = a * a + e * e + f * f; if (d < bd) { bd = d; best = c } } return best };
  for (let it = 0; it < 15; it++) {
    const sum = C.map(() => [0, 0, 0, 0]);
    for (let j = 0; j < m; j++) { const c = lab[j] = near(S[j * 3], S[j * 3 + 1], S[j * 3 + 2]); sum[c][0] += S[j * 3]; sum[c][1] += S[j * 3 + 1]; sum[c][2] += S[j * 3 + 2]; sum[c][3]++ }
    sum.forEach((s, c) => { if (s[3]) C[c] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]] });
  }
  const labels = new Uint8Array(n), area = new Array(C.length).fill(0), box = C.map(() => [Infinity, Infinity, -1, -1]), col = C.map(() => [0, 0, 0]);
  for (let i = 0; i < n; i++) {
    const r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2], c = labels[i] = near(r, g, b), x = i % w, y = (i / w) | 0, bx = box[c];
    area[c]++; col[c][0] += r; col[c][1] += g; col[c][2] += b;
    if (x < bx[0]) bx[0] = x; if (y < bx[1]) bx[1] = y; if (x > bx[2]) bx[2] = x; if (y > bx[3]) bx[3] = y;
  }
  const keep = C.map((_, c) => c).filter(c => area[c] > 0).sort((a, b) => area[b] - area[a]), remap = new Uint8Array(C.length);
  keep.forEach((c, i) => { remap[c] = i });
  for (let i = 0; i < n; i++) labels[i] = remap[labels[i]];
  const hex = v => Math.round(v).toString(16).padStart(2, '0');
  const groups = keep.map((c, i) => { const a = area[c], rgbv = col[c].map(v => v / a); return { id: i, colour: '#' + rgbv.map(hex).join(''), rgb: rgbv.map(Math.round), box: [box[c][0], box[c][1], box[c][2] - box[c][0] + 1, box[c][3] - box[c][1] + 1], area: a } });
  return { labels, groups };
}

// ---------- strokes ----------
function integral(g, w, h) {
  const I = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row } }
  return (x0, y0, x1, y1) => I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0]; // sum over [x0,x1) x [y0,y1)
}
// a 0/1 map of the lines to trace: dark lines on light paper (line art) or strong edges (photos, paintings)
export function lineMap({ w, h, rgb }, detail = 1) {
  const n = w * h, g = new Uint8Array(n), hist = new Uint32Array(256);
  for (let i = 0; i < n; i++) { g[i] = lumOf(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]); hist[g[i]]++ }
  let med = 0; for (let v = 0, c = 0; v < 256; v++) { c += hist[v]; if (c >= n / 2) { med = v; break } }
  const dark = med < 100; // light lines on a dark ground (chalkboard, blueprint): look for lines on the inverted picture
  if (dark) { hist.fill(0); for (let i = 0; i < n; i++) { g[i] = 255 - g[i]; hist[g[i]]++ } }
  let acc = 0, paper = 255; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= 0.95 * n) { paper = v; break } }
  let light = 0; for (let v = Math.max(0, paper - 25); v < 256; v++) light += hist[v];
  const mask = new Uint8Array(n), mode = light > 0.55 * n ? 'lines' : 'edges';
  if (mode === 'lines') {
    const sum = integral(g, w, h), R = Math.max(4, Math.round(Math.min(w, h) / 80)), C = 14 / detail;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - R), y0 = Math.max(0, y - R), x1 = Math.min(w, x + R + 1), y1 = Math.min(h, y + R + 1), mean = sum(x0, y0, x1, y1) / ((x1 - x0) * (y1 - y0)), v = g[y * w + x];
      if (v < mean - C && v < paper - 30) mask[y * w + x] = 1;
    }
  } else {
    const sum = integral(g, w, h), b = new Float32Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const x0 = Math.max(0, x - 1), y0 = Math.max(0, y - 1), x1 = Math.min(w, x + 2), y1 = Math.min(h, y + 2); b[y * w + x] = sum(x0, y0, x1, y1) / ((x1 - x0) * (y1 - y0)) }
    const mag = new Uint16Array(n), mh = new Uint32Array(1024);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, gx = b[i - w + 1] + 2 * b[i + 1] + b[i + w + 1] - b[i - w - 1] - 2 * b[i - 1] - b[i + w - 1], gy = b[i + w - 1] + 2 * b[i + w] + b[i + w + 1] - b[i - w - 1] - 2 * b[i - w] - b[i - w + 1];
      mag[i] = Math.min(1023, Math.round(Math.hypot(gx, gy))); mh[mag[i]]++;
    }
    const want = Math.min(0.25, 0.07 * detail) * n; let thr = 1023, c = 0; for (; thr > 0; thr--) { c += mh[thr]; if (c >= want) break }
    thr = Math.max(thr, 24); for (let i = 0; i < n; i++) if (mag[i] >= thr) mask[i] = 1;
  }
  return { mask, mode, dark };
}
// Zhang-Suen thinning in place: lines become one pixel wide
export function thin(m, w, h) {
  for (let x = 0; x < w; x++) { m[x] = 0; m[(h - 1) * w + x] = 0 } for (let y = 0; y < h; y++) { m[y * w] = 0; m[y * w + w - 1] = 0 }
  let list = []; for (let i = 0; i < w * h; i++) if (m[i]) list.push(i);
  for (let changed = true; changed;) {
    changed = false;
    for (let pass = 0; pass < 2; pass++) {
      const del = [];
      for (const i of list) {
        if (!m[i]) continue;
        const p2 = m[i - w], p3 = m[i - w + 1], p4 = m[i + 1], p5 = m[i + w + 1], p6 = m[i + w], p7 = m[i + w - 1], p8 = m[i - 1], p9 = m[i - w - 1];
        const B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9; if (B < 2 || B > 6) continue;
        const A2 = (!p2 && p3) + (!p3 && p4) + (!p4 && p5) + (!p5 && p6) + (!p6 && p7) + (!p7 && p8) + (!p8 && p9) + (!p9 && p2); if (A2 !== 1) continue;
        if (pass === 0 ? (p2 && p4 && p6) || (p4 && p6 && p8) : (p2 && p4 && p8) || (p2 && p6 && p8)) continue;
        del.push(i);
      }
      for (const i of del) m[i] = 0; if (del.length) changed = true;
    }
    list = list.filter(i => m[i]);
  }
  return m;
}
const N8 = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
// skeleton pixels into polylines (lists of pixel indices): from line ends first, then whatever is left (junction pieces, loops)
export function trace(sk, w, h) {
  const vis = new Uint8Array(w * h), out = [], nb = (c, f) => { const x = c % w, y = (c / w) | 0; for (const [dx, dy] of N8) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X; if (sk[j] && f(j)) return j } return -1 };
  const extend = pts => {
    let c = pts[pts.length - 1];
    for (let j; (j = nb(c, q => !vis[q])) >= 0;) { vis[j] = 1; pts.push(j); c = j }
    const recent = new Set(pts.slice(-3)), join = nb(c, q => vis[q] && !recent.has(q)); if (join >= 0 && pts.length > 1) pts.push(join);
  };
  const go = s => { vis[s] = 1; const pts = [s]; extend(pts); pts.reverse(); extend(pts); out.push(pts) };
  const deg = i => { let d = 0; nb(i, () => { d++; return false }); return d };
  for (let i = 0; i < w * h; i++) if (sk[i] && !vis[i] && deg(i) === 1) go(i);
  for (let i = 0; i < w * h; i++) if (sk[i] && !vis[i]) go(i);
  return out;
}
export function simplify(pts, eps = 0.8) {
  if (pts.length < 3) return pts.slice();
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(), [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1;
    let best = -1, bd = eps;
    for (let i = a + 1; i < b; i++) { const d = L > 1e-9 ? Math.abs(dy * (pts[i][0] - ax) - dx * (pts[i][1] - ay)) / L : Math.hypot(pts[i][0] - ax, pts[i][1] - ay); if (d > bd) { bd = d; best = i } }
    if (best >= 0) { keep[best] = 1; st.push([a, best], [best, b]) }
  }
  return pts.filter((_, i) => keep[i]);
}
export const polyLen = p => { let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return L };

// the strokes of a picture, unordered: { strokes: [{ points, len }], mode, width }
export function strokesFrom(img, { detail = 1 } = {}) {
  const { w, h } = img, { mask, mode, dark } = lineMap(img, detail), diag = Math.hypot(w, h);
  let on = 0; for (let i = 0; i < mask.length; i++) on += mask[i];
  const sk = thin(Uint8Array.from(mask), w, h); let sc = 0; for (let i = 0; i < sk.length; i++) sc += sk[i];
  const minLen = Math.max(3, diag * 0.0045) / detail, strokes = [];
  for (const run of trace(sk, w, h)) {
    const pts = simplify(run.map(i => [i % w, (i / w) | 0]), 0.8), len = polyLen(pts);
    if (len >= minLen) strokes.push({ points: pts, len });
  }
  const width = clamp(on / Math.max(1, sc), 1.5, mode === 'edges' ? 2.5 : Math.max(1.5, diag * 0.01));
  return { strokes, mode, width, dark };
}

// pen order: long shapes first, then detail; next stroke = nearest free end to where the pen stopped (may reverse it);
// when nothing is near, the next stroke in top-left to bottom-right reading order
export function order(strokes, w, h) {
  const diag = Math.hypot(w, h), big = diag * 0.05, out = [];
  let px = 0, py = 0;
  for (const tier of [strokes.filter(s => s.len >= big), strokes.filter(s => s.len < big)]) {
    const n = tier.length; if (!n) continue;
    const C = Math.max(16, diag / 40), gw = Math.ceil(w / C) + 1, gh = Math.ceil(h / C) + 1, cells = Array.from({ length: gw * gh }, () => []);
    const end = e => { const p = tier[e >> 1].points; return e & 1 ? p[p.length - 1] : p[0] };
    const cell = (x, y) => clamp(Math.floor(y / C), 0, gh - 1) * gw + clamp(Math.floor(x / C), 0, gw - 1);
    for (let e = 0; e < n * 2; e++) { const [x, y] = end(e); cells[cell(x, y)].push(e) }
    const key = s => Math.min(...[0, 1].map(k => { const [x, y] = end(s * 2 + k); return x + y })), reading = [...Array(n).keys()].sort((a, b) => key(a) - key(b));
    const used = new Uint8Array(n), far = diag * 0.08, maxR = Math.ceil(far / C) + 1; let rp = 0;
    for (let k = 0; k < n; k++) {
      let best = -1, bd = Infinity; const cx = clamp(Math.floor(px / C), 0, gw - 1), cy = clamp(Math.floor(py / C), 0, gh - 1);
      for (let r = 0; r <= maxR; r++) {
        if (best >= 0 && bd <= (r - 1) * C) break;
        for (let yy = cy - r; yy <= cy + r; yy++) for (let xx = cx - r; xx <= cx + r; xx++) {
          if (yy < 0 || xx < 0 || yy >= gh || xx >= gw || (Math.abs(yy - cy) !== r && Math.abs(xx - cx) !== r)) continue;
          for (const e of cells[yy * gw + xx]) { if (used[e >> 1]) continue; const [x, y] = end(e), d = Math.hypot(x - px, y - py); if (d < bd) { bd = d; best = e } }
        }
      }
      if (best < 0 || bd > far) { while (used[reading[rp]]) rp++; const s = reading[rp], [ax, ay] = end(s * 2), [bx, by] = end(s * 2 + 1); best = s * 2 + (bx + by < ax + ay ? 1 : 0) }
      const s = best >> 1; used[s] = 1; let pts = best & 1 ? tier[s].points.slice().reverse() : tier[s].points;
      const a = pts[0], z = pts[pts.length - 1];
      if (pts.length > 3 && Math.hypot(a[0] - z[0], a[1] - z[1]) < 3) { // a closed loop: start it at its point nearest the pen
        let bi = 0, bv = Infinity; pts.forEach((p, i) => { const d = Math.hypot(p[0] - px, p[1] - py); if (d < bv) { bv = d; bi = i } });
        if (bi > 0 && bi < pts.length - 1) pts = [...pts.slice(bi, -1), ...pts.slice(0, bi + 1)];
      }
      out.push({ ...tier[s], points: pts }); [px, py] = pts[pts.length - 1];
    }
  }
  return out;
}

// everything plan writes: ordered strokes (with ids and colour groups) and the colour groups
export function makePlan(img, { detail = 1, groups = 6 } = {}) {
  const { strokes, mode, width, dark } = strokesFrom(img, { detail }), q = quantise(img, groups);
  const list = order(strokes, img.w, img.h).map((s, i) => { const m = s.points[s.points.length >> 1]; return { id: i, points: s.points, len: s.len, group: q.labels[Math.round(m[1]) * img.w + Math.round(m[0])] } });
  return { w: img.w, h: img.h, mode, dark, width, strokes: list, groups: q.groups, labels: q.labels };
}

// ---------- drawing helpers ----------
function disk(w, h, x, y, r, f) {
  const x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(w - 1, Math.ceil(x + r)), y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(h - 1, Math.ceil(y + r)), r2 = r * r + 0.25;
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) { const dx = xx - x, dy = yy - y; if (dx * dx + dy * dy <= r2) f(yy * w + xx) }
}
// walks a polyline every `step` pixels: f(x, y, distance, total)
function walkLine(pts, step, f) {
  const L = polyLen(pts); if (pts.length < 2 || L < 1e-6) { f(pts[0][0], pts[0][1], 0, 0); return }
  let seg = 0, segStart = 0;
  for (let d = 0; ; d += step) {
    if (d > L) d = L;
    while (seg < pts.length - 2 && segStart + Math.hypot(pts[seg + 1][0] - pts[seg][0], pts[seg + 1][1] - pts[seg][1]) < d) { segStart += Math.hypot(pts[seg + 1][0] - pts[seg][0], pts[seg + 1][1] - pts[seg][1]); seg++ }
    const a = pts[seg], b = pts[seg + 1], sl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = clamp((d - segStart) / sl, 0, 1);
    f(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, d, L);
    if (d >= L) break;
  }
}
function pointAt(pts, cum, d) {
  if (pts.length < 2) return pts[0];
  let i = 1; while (i < cum.length - 1 && cum[i] < d) i++;
  const a = pts[i - 1], b = pts[i], u = clamp((d - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1), 0, 1);
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
}
const easeT = p => p + A * Math.sin(2 * Math.PI * p) / (2 * Math.PI); // time share used when a share p of the stroke is drawn
function easeInv(t) { let a = 0, b = 1; for (let k = 0; k < 20; k++) { const m = (a + b) / 2; if (easeT(m) < t) a = m; else b = m } return (a + b) / 2 }
function fillPoly(out, w, h, pts, c, alpha = 1) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) }
  x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(w - 1, Math.ceil(x1)); y1 = Math.min(h - 1, Math.ceil(y1));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    let pos = 0, neg = 0;
    for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length], cr = (bx - ax) * (y + 0.5 - ay) - (by - ay) * (x + 0.5 - ax); if (cr > 0) pos++; else if (cr < 0) neg++ }
    if (pos && neg) continue;
    const o = (y * w + x) * 3; for (let k = 0; k < 3; k++) out[o + k] = Math.round(out[o + k] * (1 - alpha) + c[k] * alpha);
  }
}
// a simple pen, our own drawing: tip at (x, y), body going up and to the right
function drawPen(out, w, h, x, y, L) {
  const d = [0.57, -0.82], nv = [0.82, 0.57], at = (a, s, ox = 0, oy = 0) => [x + ox + d[0] * a * L + nv[0] * s * L, y + oy + d[1] * a * L + nv[1] * s * L];
  const quad = (a0, a1, hw, c, al = 1, ox = 0, oy = 0) => fillPoly(out, w, h, [at(a0, -hw, ox, oy), at(a1, -hw, ox, oy), at(a1, hw, ox, oy), at(a0, hw, ox, oy)], c, al);
  const sx = L * 0.05, sy = L * 0.07;
  fillPoly(out, w, h, [at(0, 0, sx, sy), at(0.13, -0.045, sx, sy), at(0.13, 0.045, sx, sy)], [0, 0, 0], 0.18); quad(0.13, 1, 0.055, [0, 0, 0], 0.18, sx, sy);
  fillPoly(out, w, h, [at(0, 0), at(0.13, -0.045), at(0.13, 0.045)], [196, 170, 130]);
  fillPoly(out, w, h, [at(0, 0), at(0.04, -0.014), at(0.04, 0.014)], [25, 25, 28]);
  quad(0.13, 0.32, 0.05, [48, 48, 54]); quad(0.32, 0.95, 0.055, [52, 98, 178]); quad(0.34, 0.93, 0.01, [130, 168, 225], 1); quad(0.95, 1, 0.055, [30, 58, 112]);
}
function drawHandImage(out, w, h, x, y, hi) {
  const ox = Math.round(x - hi.tip[0]), oy = Math.round(y - hi.tip[1]);
  for (let j = 0; j < hi.h; j++) { const Y = oy + j; if (Y < 0 || Y >= h) continue; for (let i = 0; i < hi.w; i++) { const X = ox + i; if (X < 0 || X >= w) continue; const s = (j * hi.w + i) * 4, a = hi.rgba[s + 3] / 255; if (!a) continue; const o = (Y * w + X) * 3; for (let k = 0; k < 3; k++) out[o + k] = Math.round(out[o + k] * (1 - a) + hi.rgba[s + k] * a) } }
}
export function loadHand(file, tip, H) {
  const p = readImage(file, 'hand photo'), { width: w, height: h, channels: ch, depth, data } = p, s = depth === 16 ? 8 : 0, rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) { const g = k => data[i * ch + k] >> s; if (ch <= 2) { rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = g(0); rgba[i * 4 + 3] = ch === 2 ? g(1) : 255 } else { rgba[i * 4] = g(0); rgba[i * 4 + 1] = g(1); rgba[i * 4 + 2] = g(2); rgba[i * 4 + 3] = ch === 4 ? g(3) : 255 } }
  let hi = { w, h, rgba, tip };
  if (h > 0.6 * H) { // too big for the frame: scale to half the frame height (nearest pixel)
    const f = 0.5 * H / h, nw = Math.max(1, Math.round(w * f)), nh = Math.max(1, Math.round(h * f)), o = new Uint8Array(nw * nh * 4);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { const sx = Math.min(w - 1, Math.floor(x / f)), sy = Math.min(h - 1, Math.floor(y / f)); for (let k = 0; k < 4; k++) o[(y * nw + x) * 4 + k] = rgba[(sy * w + sx) * 4 + k] }
    hi = { w: nw, h: nh, rgba: o, tip: [tip[0] * f, tip[1] * f] };
  }
  return hi;
}

// ---------- the timeline ----------
// cues: [{ box: [x,y,w,h], from, to }] (may be empty). Returns the state frameAt draws from.
export function prepare(img, plan, { seconds = 12, ink = 0.6, pen = 'marker', cues = [], hand = { kind: 'pen' } } = {}) {
  const { w, h, rgb } = img, n = w * h, diag = Math.hypot(w, h), inkShare = clamp(ink, 0.05, 1);
  const lastTo = cues.reduce((m, c) => Math.max(m, c.to), 0); if (lastTo > seconds) seconds = lastTo + Math.min(1, lastTo * 0.15);
  const tail = Math.min(1, seconds * 0.15), D = seconds - tail;
  const region = new Uint8Array(n);
  cues.forEach((c, k) => { const [bx, by, bw, bh] = c.box.map(Math.round); for (let y = Math.max(0, by); y < Math.min(h, by + bh); y++) for (let x = Math.max(0, bx); x < Math.min(w, bx + bw); x++) if (!region[y * w + x]) region[y * w + x] = k + 1 });
  const firstFrom = cues.length ? Math.min(...cues.map(c => c.from)) : D;
  const jobs = [{ t0: 0, t1: cues.length ? Math.min(D, Math.max(firstFrom, 0.1 * D)) : D }, ...cues.map(c => ({ t0: c.from, t1: c.to }))];
  const groups = plan.groups, G = groups.length, lightest = groups.reduce((a, g) => lumOf(...g.rgb) > lumOf(...a.rgb) ? g : a, groups[0]), paper = plan.dark ? groups[0].rgb : lightest.rgb; // dark ground: the board is the main colour
  const inkT = new Float32Array(n).fill(Infinity), fillT = new Float32Array(n).fill(Infinity), washT = pen === 'ink' ? new Float32Array(n).fill(Infinity) : null;
  const R0 = pen === 'pencil' ? Math.max(0.7, plan.width * 0.3) : pen === 'marker' ? Math.max(1.2, plan.width / 2 + 0.4) : Math.max(1, plan.width * 0.6);
  const byJob = jobs.map(() => []), segs = [];
  for (const s of plan.strokes) { const m = s.points[s.points.length >> 1]; byJob[region[clamp(Math.round(m[1]), 0, h - 1) * w + clamp(Math.round(m[0]), 0, w - 1)]].push(s) }
  // pixel lists per (job, colour group)
  const cnt = new Int32Array(jobs.length * G + 1); for (let i = 0; i < n; i++) cnt[region[i] * G + plan.labels[i] + 1]++;
  for (let k = 1; k < cnt.length; k++) cnt[k] += cnt[k - 1];
  const at = Int32Array.from(cnt), pix = new Int32Array(n); for (let i = 0; i < n; i++) pix[at[region[i] * G + plan.labels[i]]++] = i;
  jobs.forEach((job, r) => {
    const list = byJob[r], span = Math.max(0, job.t1 - job.t0), inkSpan = list.length ? span * inkShare : 0;
    if (list.length) {
      const L = list.reduce((a, s) => a + Math.max(1, s.len), 0), gap = Math.min(0.06, 0.25 * inkSpan / list.length), per = (inkSpan - gap * (list.length - 1)) / L; let t = job.t0;
      for (const s of list) {
        const dur = Math.max(1, s.len) * per, seg = { kind: 'stroke', t0: t, t1: t + dur, pts: s.points }, cum = [0];
        for (let i = 1; i < s.points.length; i++) cum.push(cum[i - 1] + Math.hypot(s.points[i][0] - s.points[i - 1][0], s.points[i][1] - s.points[i - 1][1]));
        seg.cum = cum; segs.push(seg);
        walkLine(s.points, 0.5, (x, y, d, len) => {
          const p = len ? d / len : 1, tt = t + easeT(p) * dur, speed = 1 / (1 + A * Math.cos(2 * Math.PI * p));
          let r0 = R0; if (pen === 'brush' || pen === 'ink') r0 = R0 * clamp(Math.min(d, len - d) / (R0 * 4), 0.3, 1) * (1.25 - 0.3 * speed);
          disk(w, h, x, y, r0, j => { if (pen === 'pencil' && hash(j) < 0.15) return; if (tt < inkT[j]) inkT[j] = tt });
          if (washT && Math.round(d / 0.5) % 3 === 0) disk(w, h, x, y, R0 * 2.4, j => { if (tt < washT[j]) washT[j] = tt });
        });
        t += dur + gap;
      }
    }
    // colour: groups present here, paper-like ones at once, the rest largest first, each a scribbled hatch
    const f0 = job.t0 + inkSpan, fills = [];
    for (let g = 0; g < G; g++) {
      const a = cnt[r * G + g], b = cnt[r * G + g + 1]; if (b <= a) continue;
      const c = groups[g].rgb, near = Math.hypot(c[0] - paper[0], c[1] - paper[1], c[2] - paper[2]) < 20;
      if (!near) { fills.push({ g, a, b }); continue }
      // the paper's own group: pixels that match the paper show at once, paler marks in it get a pass of their own, last
      let m = a; for (let k = a; k < b; k++) { const i = pix[k], o = i * 3; if (Math.hypot(rgb[o] - paper[0], rgb[o + 1] - paper[1], rgb[o + 2] - paper[2]) < 9) { fillT[i] = job.t0; pix[k] = pix[m]; pix[m++] = i } }
      if (b > m) fills.push({ g, a: m, b, late: true });
    }
    fills.sort((p, q) => (p.late || 0) - (q.late || 0) || (q.b - q.a) - (p.b - p.a));
    const wsum = fills.reduce((s, f) => s + Math.sqrt(f.b - f.a), 0), fspan = Math.max(0, job.t1 - f0); let t = f0;
    for (const f of fills) {
      const dur = wsum ? fspan * Math.sqrt(f.b - f.a) / wsum : 0, s = Math.max(6, diag / 28);
      let umin = Infinity, umax = -Infinity, vmin = Infinity, vmax = -Infinity;
      const uv = k => { const i = pix[k], x = i % w, y = (i / w) | 0, u = (x + y) * SQ; return [u, (x - y) * SQ + Math.sin(u * 0.045) * s * 0.35] };
      for (let k = f.a; k < f.b; k++) { const [u, v] = uv(k); if (u < umin) umin = u; if (u > umax) umax = u; if (v < vmin) vmin = v; if (v > vmax) vmax = v }
      const nl = Math.max(1, Math.ceil((vmax - vmin + 1e-6) / s)), du = Math.max(1e-6, umax - umin);
      for (let k = f.a; k < f.b; k++) {
        const [u, v] = uv(k), line = Math.min(nl - 1, Math.floor((v - vmin) / s)); let un = (u - umin) / du; if (line & 1) un = 1 - un;
        fillT[pix[k]] = t + clamp((line + clamp(un + (hash(pix[k]) - 0.5) * 0.06, 0, 1)) / nl, 0, 1) * dur;
      }
      if (dur > 0) segs.push({ kind: 'fill', t0: t, t1: t + dur, umin, umax, vmin, s, nl });
      t += dur;
    }
  });
  segs.sort((a, b) => a.t0 - b.t0);
  const pc = PENS[pen] || PENS.marker, inkCol = new Uint8Array(n * 3), washCol = washT ? new Uint8Array(n * 3) : null;
  for (let i = 0; i < n; i++) {
    const o = i * 3, l = lumOf(rgb[o], rgb[o + 1], rgb[o + 2]), own = plan.dark ? l > 140 : l < 110, grain = pen === 'pencil' ? hash(i * 7 + 3) * (plan.dark ? -55 : 55) : 0, base = plan.dark ? CHALK : pc;
    for (let k = 0; k < 3; k++) { const v = clamp(Math.round((own ? rgb[o + k] : base[k]) + grain), 0, 255); inkCol[o + k] = v; if (washCol) washCol[o + k] = Math.round(paper[k] * 0.8 + v * 0.2) }
  }
  const st = { w, h, rgb, seconds, tail, inkT, fillT, washT, inkCol, washCol, paper, segs, hand, L: clamp(0.3 * Math.min(w, h), 30, 400) };
  st.drawEnd = segs.reduce((m, s) => Math.max(m, s.t1), 0); st.lastPos = segs.length ? posIn(segs.reduce((a, s) => s.t1 >= a.t1 ? s : a), Infinity) : null;
  return st;
}
function posIn(seg, t) {
  const p = clamp((t - seg.t0) / ((seg.t1 - seg.t0) || 1), 0, 1);
  if (seg.kind === 'stroke') return pointAt(seg.pts, seg.cum, easeInv(p) * seg.cum[seg.cum.length - 1]);
  const k = Math.min(seg.nl - 1, Math.floor(p * seg.nl)), al = p * seg.nl - k, un = k & 1 ? 1 - al : al, u = seg.umin + un * (seg.umax - seg.umin), v = seg.vmin + (k + 0.5) * seg.s;
  return [(u + v) * SQ, (u - v) * SQ];
}
// where the pen tip is at time t (null: out of the frame)
export function handAt(st, t) {
  const segs = st.segs; if (!segs.length || t >= st.seconds) return null;
  if (t > st.drawEnd) { const k = clamp((t - st.drawEnd) / ((st.seconds - st.drawEnd) || 1), 0, 1) ** 2, [ax, ay] = st.lastPos, ex = st.w * 1.15 + st.L * 0.2, ey = st.h * 1.15 + st.L; return [ax + (ex - ax) * k, ay + (ey - ay) * k] }
  let lo = 0, hi = segs.length - 1, i = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (segs[m].t0 <= t) { i = m; lo = m + 1 } else hi = m - 1 }
  if (i < 0) return posIn(segs[0], segs[0].t0);
  const seg = segs[i]; if (t <= seg.t1) return posIn(seg, t);
  const a = posIn(seg, seg.t1), nx = segs[i + 1]; if (!nx) return a;
  const b = posIn(nx, nx.t0), f = clamp((t - seg.t1) / ((nx.t0 - seg.t1) || 1), 0, 1), e = f * f * (3 - 2 * f);
  return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e];
}
// one frame at time t (seconds), RGB bytes
export function frameAt(st, t) {
  const { w, h, rgb, inkT, fillT, washT, inkCol, washCol, paper } = st, n = w * h;
  if (t >= st.seconds - 1e-6) return Uint8Array.from(rgb);
  const out = new Uint8Array(n * 3);
  for (let i = 0, o = 0; i < n; i++, o += 3) {
    if (fillT[i] <= t) { out[o] = rgb[o]; out[o + 1] = rgb[o + 1]; out[o + 2] = rgb[o + 2] }
    else if (inkT[i] <= t) { out[o] = inkCol[o]; out[o + 1] = inkCol[o + 1]; out[o + 2] = inkCol[o + 2] }
    else if (washT && washT[i] <= t) { out[o] = washCol[o]; out[o + 1] = washCol[o + 1]; out[o + 2] = washCol[o + 2] }
    else { out[o] = paper[0]; out[o + 1] = paper[1]; out[o + 2] = paper[2] }
  }
  const p = st.hand.kind === 'none' ? null : handAt(st, t);
  if (p) { if (st.hand.kind === 'image') drawHandImage(out, w, h, p[0], p[1], st.hand.img); else drawPen(out, w, h, p[0], p[1], st.L) }
  return out;
}

// ---------- voice plans ----------
const srtTime = s => { const m = /(\d+):(\d+):(\d+)[,.](\d+)/.exec(s); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 10 ** m[4].length : NaN };
export function parseSrt(text) { const out = []; for (const m of text.replace(/\r/g, '').matchAll(/(\d+:\d+:\d+[,.]\d+)\s*-->\s*(\d+:\d+:\d+[,.]\d+)/g)) out.push({ from: srtTime(m[1]), to: srtTime(m[2]) }); return out }
export function readVoicePlan(file) {
  if (!fs.existsSync(file)) fail(`no plan at ${file}`);
  let j; try { j = JSON.parse(fs.readFileSync(file, 'utf8')) } catch { fail(`${path.basename(file)} is not valid JSON`) }
  let cues;
  if (Array.isArray(j)) cues = j.map(c => ({ box: c && c.box, from: +(c && c.from), to: +(c && c.to) }));
  else if (j && j.srt && Array.isArray(j.boxes)) {
    const sp = path.resolve(path.dirname(file), j.srt); if (!fs.existsSync(sp)) fail(`no subtitle file at ${sp}`);
    const subs = parseSrt(fs.readFileSync(sp, 'utf8')); if (subs.length !== j.boxes.length) fail(`the subtitles have ${subs.length} cues but the plan has ${j.boxes.length} boxes: give one box per cue`);
    cues = subs.map((s, i) => ({ box: j.boxes[i], ...s }));
  } else fail('the --plan file must be a list of { "box": [x,y,w,h], "from": s, "to": s } or { "srt": "subs.srt", "boxes": [...] }');
  if (cues.length > 250) fail('a plan can have at most 250 boxes');
  cues.forEach((c, i) => { if (!Array.isArray(c.box) || c.box.length !== 4 || c.box.some(v => !Number.isFinite(+v)) || !(c.from >= 0) || !(c.to > c.from)) fail(`plan entry ${i + 1} needs a box [x,y,w,h] and from < to (seconds)`); c.box = c.box.map(Number) });
  return cues;
}

// ---------- handwriting ----------
const GLYPHS = {
  A: '0,6 2,0 4,6|0.8,3.8 3.2,3.8', B: '0,6 0,0 2.8,0 3.6,0.7 3.6,2.2 2.8,3 0,3|2.8,3 3.8,3.8 3.8,5.2 2.9,6 0,6', C: '3.8,0.8 3,0 1,0 0,1 0,5 1,6 3,6 3.8,5.2',
  D: '0,0 0,6 2.5,6 4,4.5 4,1.5 2.5,0 0,0', E: '4,0 0,0 0,6 4,6|0,3 3,3', F: '4,0 0,0 0,6|0,3 3,3', G: '3.8,0.8 3,0 1,0 0,1 0,5 1,6 3,6 4,5 4,3.5 2.2,3.5',
  H: '0,0 0,6|4,0 4,6|0,3 4,3', I: '1,0 3,0|2,0 2,6|1,6 3,6', J: '1.5,0 4,0|3,0 3,5 2,6 1,6 0,5', K: '0,0 0,6|4,0 0,3.6|1.2,2.6 4,6', L: '0,0 0,6 4,6',
  M: '0,6 0,0 2,3.5 4,0 4,6', N: '0,6 0,0 4,6 4,0', O: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0', P: '0,6 0,0 3,0 4,0.8 4,2.4 3,3.2 0,3.2',
  Q: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0|2.5,4.5 4,6.3', R: '0,6 0,0 3,0 4,0.8 4,2.4 3,3.2 0,3.2|1.8,3.2 4,6', S: '4,0.8 3,0 1,0 0,0.8 0,2.2 1,3 3,3 4,3.8 4,5.2 3,6 1,6 0,5.2',
  T: '0,0 4,0|2,0 2,6', U: '0,0 0,5 1,6 3,6 4,5 4,0', V: '0,0 2,6 4,0', W: '0,0 1,6 2,2.5 3,6 4,0', X: '0,0 4,6|4,0 0,6', Y: '0,0 2,3 4,0|2,3 2,6', Z: '0,0 4,0 0,6 4,6',
  0: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0|3.5,0.8 0.5,5.2', 1: '1,1.2 2.2,0 2.2,6|1,6 3.4,6', 2: '0,1 1,0 3,0 4,1 4,2.2 0,6 4,6', 3: '0,0.8 1,0 3,0 4,0.8 4,2.2 3,3 1.5,3|3,3 4,3.8 4,5.2 3,6 1,6 0,5.2',
  4: '3,6 3,0 0,4.2 4,4.2', 5: '4,0 0.4,0 0,2.8 1,2.4 3,2.4 4,3.4 4,5 3,6 1,6 0,5.2', 6: '3.6,0.4 2.6,0 1,0 0,1.2 0,5 1,6 3,6 4,5 4,3.6 3,2.8 1,2.8 0,3.6', 7: '0,0 4,0 1.5,6',
  8: '2,3 1,2.4 0.4,1.6 0.6,0.6 1.4,0 2.6,0 3.4,0.6 3.6,1.6 3,2.4 2,3 0.8,3.6 0,4.6 0.4,5.6 1.4,6 2.6,6 3.6,5.6 4,4.6 3.2,3.6 2,3', 9: '4,2.4 3,3.2 1,3.2 0,2.4 0,1 1,0 3,0 4,1 4,5 3,6 1,6 0.4,5.6',
  '.': '2,5.6 2,6', ',': '2.2,5.4 2.2,6 1.6,6.8', '!': '2,0 2,4.2|2,5.6 2,6', '?': '0,1 1,0 3,0 4,1 4,2 2,3.4 2,4.2|2,5.6 2,6', "'": '2,0 2,1.5', '"': '1.4,0 1.4,1.5|2.6,0 2.6,1.5',
  '-': '0.8,3.4 3.2,3.4', ':': '2,1.8 2,2.2|2,5.6 2,6', ';': '2,1.8 2,2.2|2.2,5.4 2.2,6 1.6,6.8', '(': '2.8,-0.2 1.6,1 1.2,3 1.6,5 2.8,6.2', ')': '1.2,-0.2 2.4,1 2.8,3 2.4,5 1.2,6.2',
  '/': '4,0 0,6', '+': '2,1.8 2,4.6|0.6,3.2 3.4,3.2', '=': '0.6,2.4 3.4,2.4|0.6,4 3.4,4',
  i: '2,2.6 2,6|2,1.1 2,1.4', j: '2.5,2.6 2.5,6.6 1.5,7.2 0.6,6.8|2.5,1.1 2.5,1.4', l: '2,0 2,6', t: '1.8,1 1.8,5.4 2.4,6 3.2,6|0.8,2.6 3,2.6',
};
const glyph = ch => {
  const raw = GLYPHS[ch] ?? GLYPHS[ch.toUpperCase()]; if (raw === undefined) return null;
  const small = !(ch in GLYPHS) && ch !== ch.toUpperCase();
  return raw.split('|').map(s => s.trim().split(/\s+/).map(p => { const [x, y] = p.split(',').map(Number); return small ? [0.3 + x * 0.85, 6 - (6 - y) * 0.62] : [x, y] }));
};
// the built-in single-stroke hand: strokes in writing order and their thickness
export function builtinText(text, W, H) {
  const lines = String(text).split(/\\n|\n/), adv = 5, lh = 9, maxC = Math.max(1, ...lines.map(l => l.length));
  const s = Math.min(W * 0.86 / (maxC * adv - 1), H * 0.7 / (lines.length * lh - 3)), thick = Math.max(1.5, s * 0.42), y0 = (H - (lines.length * lh - 3) * s) / 2, strokes = [];
  let seed = 7; const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff) - 0.5;
  lines.forEach((line, li) => {
    const x0 = (W - (line.length * adv - 1) * s) / 2;
    [...line].forEach((ch, ci) => { const g = glyph(ch); if (!g) return; for (const st of g) strokes.push(st.map(([gx, gy]) => [+(x0 + (ci * adv + gx) * s + rnd() * 0.12 * s).toFixed(1), +(y0 + (li * lh + gy) * s + rnd() * 0.12 * s).toFixed(1)])) });
  });
  return { strokes, thick };
}
// orders thinned text strokes letter by letter: lines top to bottom, letters (ink columns) left to right
function byLetters(strokes, mask, w, h) {
  const rows = new Uint8Array(h), cols = new Uint8Array(w);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) rows[y] = 1;
  const spans = a => { const out = []; let s = -1; for (let i = 0; i <= a.length; i++) { const on = i < a.length && a[i]; if (on && s < 0) s = i; if (!on && s >= 0) { out.push([s, i]); s = -1 } } return out };
  const lineSpans = spans(rows), centre = s => [s.points.reduce((a, p) => a + p[0], 0) / s.points.length, s.points.reduce((a, p) => a + p[1], 0) / s.points.length];
  const out = [];
  lineSpans.forEach(([a, b]) => {
    cols.fill(0); for (let y = a; y < b; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) cols[x] = 1;
    const mine = strokes.filter(s => { const c = centre(s)[1]; return c >= a - 1 && c < b + 1 });
    for (const [l, r] of spans(cols)) out.push(...order(mine.filter(s => { const c = centre(s)[0]; return c >= l - 1 && c < r + 1 }), w, h));
  });
  const seen = new Set(out.map(s => s.points)); return out.concat(strokes.filter(s => !seen.has(s.points)));
}
export function writePicture(text, W, H, font) {
  const ff = font ? ffmpegPath() : null;
  if (font && !fs.existsSync(font)) fail(`no font at ${font}`);
  if (ff && !ffmpegHas('drawtext')) fail('text in a font needs an ffmpeg with drawtext (libfreetype), and this one has none (on a Mac: brew install ffmpeg-full). Or give the letters as a picture to trace', 2);
  if (ff) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'drawon-text-'));
    try {
      const lines = String(text).split(/\\n|\n/), maxC = Math.max(1, ...lines.map(l => l.length)), size = Math.round(Math.min(H * 0.6 / lines.length, W * 1.5 / maxC));
      fs.copyFileSync(font, path.join(tmp, 'font' + path.extname(font))); fs.writeFileSync(path.join(tmp, 't.txt'), lines.join('\n'));
      const q = spawnSync(ff, ['-y', '-v', 'error', '-f', 'lavfi', '-i', `color=white:s=${W}x${H}`, '-vf', `drawtext=fontfile=font${path.extname(font)}:textfile=t.txt:fontsize=${size}:fontcolor=black:x=(w-text_w)/2:y=(h-text_h)/2`, '-frames:v', '1', 'o.png'], { cwd: tmp });
      if (q.status !== 0) fail(`ffmpeg could not set the text in that font (${String(q.stderr).trim().split('\n').pop()})`, 2);
      const img = toRgb(decodePng(fs.readFileSync(path.join(tmp, 'o.png')))), { mask } = lineMap(img, 1);
      const found = strokesFrom(img, { detail: 1.5 }), strokes = byLetters(found.strokes, mask, W, H);
      return { img, strokes, width: found.width, how: 'font' };
    } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
  }
  const { strokes: lines, thick } = builtinText(text, W, H), rgb = new Uint8Array(W * H * 3).fill(255);
  for (const p of lines) walkLine(p, 0.5, (x, y) => disk(W, H, x, y, thick / 2, j => { rgb[j * 3] = 20; rgb[j * 3 + 1] = 20; rgb[j * 3 + 2] = 24 }));
  return { img: { w: W, h: H, rgb }, strokes: lines.map(points => ({ points, len: polyLen(points) })), width: thick, how: font ? 'built-in (no ffmpeg for the font)' : 'built-in' };
}

// ---------- output ----------
function previewPng(img, strokes) {
  const { w, h, rgb } = img, out = new Uint8Array(w * h * 3);
  for (let i = 0; i < out.length; i++) out[i] = 255 - Math.round((255 - rgb[i]) * 0.15);
  const n = strokes.length, r = Math.max(0.8, Math.hypot(w, h) / 1200);
  strokes.forEach((s, k) => {
    const hue = 270 * k / Math.max(1, n - 1), f = (m) => { const q = (m + hue / 60) % 6; return Math.round(255 * (1 - Math.max(0, Math.min(q, 4 - q, 1)))) }, c = [f(5), f(3), f(1)].map(v => Math.round(v * 0.85));
    walkLine(s.points, 0.5, (x, y) => disk(w, h, x, y, r, j => { out[j * 3] = c[0]; out[j * 3 + 1] = c[1]; out[j * 3 + 2] = c[2] }));
  });
  return encodePng(w, h, out, { channels: 3, filters: 1 });
}
function planJson(img, plan) {
  return JSON.stringify({ w: img.w, h: img.h, mode: plan.mode, dark: !!plan.dark, width: +plan.width.toFixed(2), strokes: plan.strokes.map(s => ({ id: s.id, points: s.points.map(p => [+p[0].toFixed(1), +p[1].toFixed(1)]), len: +s.len.toFixed(1), group: s.group })), groups: plan.groups.map(({ id, colour, box, area }) => ({ id, colour, box, area })) });
}
function writeFrames(st, out, fps, mp4) {
  const dir = path.join(out, 'frames'); fs.mkdirSync(dir, { recursive: true });
  const n = Math.max(2, Math.round(st.seconds * fps));
  for (let k = 0; k < n; k++) fs.writeFileSync(path.join(dir, `f${String(k + 1).padStart(5, '0')}.png`), encodePng(st.w, st.h, frameAt(st, k * st.seconds / (n - 1)), { channels: 3, filters: 1 }));
  for (const f of fs.readdirSync(dir)) { const m = /^f(\d{5})\.png$/.exec(f); if (m && +m[1] > n) fs.rmSync(path.join(dir, f)) } // stale frames from a longer earlier run
  const join = `ffmpeg -y -framerate ${fps} -i "${path.join(dir, 'f%05d.png')}" -vf "pad=ceil(iw/2)*2:ceil(ih/2)*2" -c:v libx264 -pix_fmt yuv420p -crf 18 "${path.join(out, 'drawon.mp4')}"`;
  let note = '';
  if (mp4) {
    const ff = ffmpegPath();
    if (!ff) note = `\nno ffmpeg found: join the frames later with\n  ${join}`;
    else {
      const q = spawnSync(ff, ['-y', '-v', 'error', '-framerate', String(fps), '-i', path.join(dir, 'f%05d.png'), '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', path.join(out, 'drawon.mp4')]);
      note = q.status === 0 ? `\nvideo: ${path.join(out, 'drawon.mp4')}` : `\nffmpeg could not join the frames; try\n  ${join}`;
    }
  }
  return `wrote ${n} frames (${st.seconds.toFixed(2)} s at ${fps} fps, ${st.w}x${st.h}) to ${dir}${note}`;
}
function selfTest() {
  const W = 120, H = 90, rgb = new Uint8Array(W * H * 3).fill(255), put = (x, y, c) => rgb.set(c, (y * W + x) * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (x >= 10 && x <= 50 && y >= 20 && y <= 60) put(x, y, (x < 13 || x > 47 || y < 23 || y > 57) ? [0, 0, 0] : [200, 40, 40]); const d = Math.hypot(x - 85, y - 45); if (d <= 20) put(x, y, d > 17 ? [0, 0, 0] : [40, 70, 200]) }
  const img = { w: W, h: H, rgb }, plan = makePlan(img, { groups: 4 }), lines = [];
  const check = (what, ok) => { lines.push((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) throw new Refuse(lines.join('\n') + '\ndrawon self-check failed', 1) };
  check('lines found on line art', plan.mode === 'lines' && plan.strokes.length >= 2);
  check('both shapes traced', plan.strokes.some(s => s.points.some(p => p[0] < 52)) && plan.strokes.some(s => s.points.some(p => p[0] > 66)));
  let jump = 0; for (let i = 1; i < plan.strokes.length; i++) { const a = plan.strokes[i - 1].points.at(-1), b = plan.strokes[i].points[0]; jump += Math.hypot(a[0] - b[0], a[1] - b[1]) }
  check('pen order keeps jumps short', jump / Math.max(1, plan.strokes.length - 1) < 0.5 * Math.hypot(W, H));
  check('colour groups found, largest first', plan.groups.length >= 3 && plan.groups.every((g, i) => !i || g.area <= plan.groups[i - 1].area));
  const st = prepare(img, plan, { seconds: 2, ink: 0.5 }), first = frameAt(st, 0), last = frameAt(st, 2);
  let ink = 0; for (let i = 0; i < first.length; i += 3) if (first[i] < 200 && Math.abs(first[i] - first[i + 1]) < 10) ink++;
  check('first frame is paper (pen aside)', ink < 0.05 * W * H);
  check('last frame is the picture', Buffer.from(last).equals(Buffer.from(rgb)));
  const p = handAt(st, 0.3); check('the pen tip sits on a line', p && plan.strokes.some(s => s.points.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 25)));
  const txt = builtinText('Hi', 200, 100); check('built-in letters, H before i', txt.strokes.length === 5 && Math.max(...txt.strokes.slice(0, 3).flat().map(q => q[0])) < Math.min(...txt.strokes.slice(3).flat().map(q => q[0])));
  check('subtitles read', parseSrt('1\n00:00:01,200 --> 00:00:04,000\nhi\n').length === 1);
  return lines.join('\n') + '\ndrawon self-check passed';
}

// ---------- command line ----------
function parse(argv) {
  const flags = {}, pos = [];
  for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) { const v = argv[i + 1]; if (v === undefined || v.startsWith('--')) fail(`${a} needs a value`); flags[a.slice(2)] = v; i++ } else pos.push(a) }
  return { flags, pos };
}
const num = (f, k, def, lo, hi) => { if (f[k] === undefined) return def; const v = Number(f[k]); if (!Number.isFinite(v) || v < lo || v > hi) fail(`--${k} must be a number from ${lo} to ${hi}`); return v };
const size = s => { const m = /^(\d+)x(\d+)$/i.exec(s || ''); if (!m || +m[1] < 8 || +m[2] < 8 || +m[1] > 8192 || +m[2] > 8192) fail('--size must look like 1920x1080'); return [+m[1], +m[2]] };
function common(f, img) {
  const pen = f.pen || 'marker'; if (!PENS[pen]) fail('--pen must be marker, pencil, brush or ink');
  const hv = f.hand || 'pen'; let hand;
  if (hv === 'none' || hv === 'pen') hand = { kind: hv };
  else { const m = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(f.tip || ''); if (!m) fail('--hand <hand.png> needs --tip x,y (the pen tip pixel in that photo)'); hand = { kind: 'image', img: loadHand(hv, [+m[1], +m[2]], img.h) } }
  return { pen, hand, fps: num(f, 'fps', 30, 1, 120), mp4: /^(yes|true|1)$/i.test(f.mp4 || '') };
}
function main(argv) {
  const cmd = argv[0], { flags: f, pos } = parse(argv.slice(1));
  if (cmd === 'test') return selfTest();
  if (cmd === 'plan' || cmd === 'render') {
    if (!pos[0]) fail(`node scripts/drawon.mjs ${cmd} <picture.png> [--out <folder>]`);
    let img = readPicture(pos[0]); if (cmd === 'render' && f.size) img = fitTo(img, ...size(f.size));
    const out = path.resolve(f.out || 'drawon-' + path.basename(pos[0]).replace(/\.[^.]+$/, '')), o = cmd === 'render' ? common(f, img) : null;
    const plan = makePlan(img, { detail: num(f, 'detail', 1, 0.1, 10), groups: num(f, 'groups', 6, 2, 16) });
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(path.join(out, 'strokes.json'), planJson(img, plan)); fs.writeFileSync(path.join(out, 'strokes.png'), previewPng(img, plan.strokes));
    const head = `${plan.strokes.length} strokes (${plan.mode === 'lines' ? 'line art' : 'edges of a photo or painting'}), ${plan.groups.length} colour groups: ${path.join(out, 'strokes.json')} and strokes.png`;
    if (cmd === 'plan') return head;
    const cues = f.plan ? readVoicePlan(f.plan) : [];
    const st = prepare(img, plan, { seconds: num(f, 'seconds', 12, 0.2, 3600), ink: num(f, 'ink', 0.6, 0.05, 1), pen: o.pen, cues, hand: o.hand });
    return head + '\n' + writeFrames(st, out, o.fps, o.mp4);
  }
  if (cmd === 'write') {
    if (!pos[0]) fail('node scripts/drawon.mjs write "<text>" [--out <folder>]');
    const [W, H] = size(f.size || '1920x1080'), out = path.resolve(f.out || 'drawon-write'), { img, strokes, width, how } = writePicture(pos[0], W, H, f.font), o = common(f, img);
    const q = quantise(img, 2), plan = { mode: 'lines', width, groups: q.groups, labels: q.labels, strokes: strokes.map((s, i) => { const m = s.points[s.points.length >> 1]; return { id: i, points: s.points, len: s.len, group: q.labels[clamp(Math.round(m[1]), 0, H - 1) * W + clamp(Math.round(m[0]), 0, W - 1)] } }) };
    fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'text.png'), encodePng(W, H, img.rgb, { channels: 3, filters: 1 })); fs.writeFileSync(path.join(out, 'strokes.json'), planJson(img, plan));
    const st = prepare(img, plan, { seconds: num(f, 'seconds', 4, 0.2, 3600), ink: num(f, 'ink', 0.9, 0.05, 1), pen: o.pen, hand: o.hand });
    return `${strokes.length} strokes, ${how} letters\n` + writeFrames(st, out, o.fps, o.mp4);
  }
  fail('node scripts/drawon.mjs plan|render <picture.png> | write "<text>" | test (see the top of the script for flags)');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try { console.log(main(process.argv.slice(2))) }
  catch (e) { if (e instanceof Refuse) { console.error(String(e.message).replace(/\.$/, '')); process.exit(e.exit) } throw e }
}
