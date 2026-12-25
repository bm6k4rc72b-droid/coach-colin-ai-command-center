#!/usr/bin/env node
// Frame-by-frame study of one moving thing: a reference and our rebuild, read to the frame and compared until they match.
// guides/frame-study.md says when and how. Node 18+, ffmpeg and ffprobe; capture also needs Chrome or Edge (browser.mjs).
//   node scripts/framestudy.mjs frames <video|gif> --out <dir> [--fps 10] [--start 0:03] [--end 0:08] [--crop x,y,w,h] [--width 800] [--probe]
//        numbered PNG frames of a time range at a fixed rate, and frames.json (frame i is at start + (i-1)/fps)
//   node scripts/framestudy.mjs sheet <video|gif|frames dir> --out <sheet.jpg> [--fps 10] [--start] [--end] [--cols 6] [--width 240]
//        labelled contact sheets (frame number and time under every frame), 36 to a page: sheet-01.jpg, sheet-02.jpg ...
//   node scripts/framestudy.mjs track <video|frames dir> --out <track.json> [--region x,y,w,h] [--bg auto|median|first|last|#rrggbb|plate.png] [--fps N]
//        a per-frame value track of what moves against the background: centre (cx, cy), box (x, y, w, h), area, brightness
//   node scripts/framestudy.mjs capture <url|page.html> --out <dir> [--selector css] [--track "css, css"] [--trigger load|none|hover|click|scroll|move|drag]
//        [--target css] [--path "fx,fy;fx,fy"] [--duration 3000] [--fps 25] [--viewport 1440x900] [--pre-roll 200] [--wait-before 800] [--pre-js code]
//        a web page on a virtual clock, frame by frame: frames/, inspect.json (CSS and WAAPI animations, keyframes, styles, fonts,
//        libraries) and track.json (box, opacity and transform of each tracked element on every animation frame)
//   node scripts/framestudy.mjs ease --track <track.json> --prop <cx|cy|x|y|w|h|area|opacity|translateX|translateY|scale|rotate> [--selector css]
//        [--from-ms T --to-ms T] [--compare-track other.json]   |   --series '[[ms, value], ...]'
//        delay, visible duration, overshoot, the easing family and the best-fitting named easings with their fitted duration
//   node scripts/framestudy.mjs activity <video|frames dir> [--region x,y,w,h] [--start] [--end] [--fps N]
//        how much changes each frame, as bars; the motion window (first and last changed frame) and the easing family by the frames rule
//   node scripts/framestudy.mjs compare <reference> <rebuild> [--region x,y,w,h] [--out dir] [--sheet compare.jpg] [--offset K]
//        [--motion-threshold 0.08] [--pixel 0.02]   timing offset, per-frame difference, where they diverge; exit 2 when they do not match
//   node scripts/framestudy.mjs spec <spec.md> [--from <capture dir|video>] [--target "..."] [--destination "..."] [--fidelity motion-faithful]
//        the motion spec, rows filled from what was measured; the rest is read off the sheets before any rebuild
//   node scripts/framestudy.mjs test
// Not ported: reanimate's WebGL, WebGPU and canvas tracer (gl.ts, gl-hooks.js) and its asset saver; the method is in the guide.
//
// Ported to Node from the reanimate skill (frames.ts, sheet.ts, capture.ts, inpage/clock.js, easing.ts, compare.ts, lib.ts,
// references/analysis.md and verify.md), rewritten on ffmpeg and Odysseus's own browser driver instead of Bun, Playwright,
// pngjs and pixelmatch. Its notice, kept as the licence asks:
//
//   MIT License
//
//   Copyright (c) 2026 Niaz Morshed
//
//   Permission is hereby granted, free of charge, to any person obtaining a copy
//   of this software and associated documentation files (the "Software"), to deal
//   in the Software without restriction, including without limitation the rights
//   to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
//   copies of the Software, and to permit persons to whom the Software is
//   furnished to do so, subject to the following conditions:
//
//   The above copyright notice and this permission notice shall be included in all
//   copies or substantial portions of the Software.
//
//   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
//   IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
//   FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
//   AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
//   LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
//   OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
//   SOFTWARE.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { label } from './drawtext.mjs';

// ---------- small helpers (lib.ts) ----------
export function parseTime(v) {   // "1:23.5" | "83.5" | "83.5s" | "1500ms" -> seconds
  if (v == null || v === true) return undefined;
  const s = String(v).trim();
  if (s.endsWith('ms')) return Number(s.slice(0, -2)) / 1000;
  if (s.includes(':')) { const [m, sec] = s.split(':'); return Number(m) * 60 + Number(sec); }
  return Number(s.replace(/s$/, ''));
}
export function parseRect(v) {
  if (!v || v === true) return undefined;
  const p = String(v).split(',').map(Number);
  if (p.length !== 4 || p.some(n => !Number.isFinite(n))) throw Error(`bad box "${v}": give x,y,w,h in pixels`);
  return { x: p[0], y: p[1], w: p[2], h: p[3] };
}
const num = (v, d) => v == null || v === true || !Number.isFinite(+v) ? d : +v;
const pad = (n, w = 4) => String(n).padStart(w, '0');
const ffmpeg = (args, enc = 'buffer') => spawnSync('ffmpeg', ['-hide_banner', ...args], { encoding: enc, maxBuffer: 1 << 30, windowsHide: true });
const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const isDir = p => fs.existsSync(p) && fs.statSync(p).isDirectory();

// duration, size and frame rate of a video or gif
export function probe(src) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate,avg_frame_rate:format=duration', '-of', 'json', src], { encoding: 'utf8' });
  if (r.error) throw Error('ffprobe is not installed (it comes with ffmpeg). doctor.mjs says how to get it.');
  const j = JSON.parse(r.stdout || '{}'), s = (j.streams || [])[0];
  if (!s) throw Error('No picture in ' + src + ' (is it a video or a gif?)');
  const rate = x => { const [a, b] = String(x || '0/1').split('/').map(Number); return b ? a / b : 0 };
  let fps = rate(s.r_frame_rate); if (!fps || fps > 120) fps = rate(s.avg_frame_rate) || 25;
  return { width: s.width, height: s.height, fps: +fps.toFixed(3), seconds: +(+(j.format || {}).duration || 0).toFixed(3) };
}

// a video, a frames folder, or a capture folder (with frames/ inside): the ffmpeg input and what it is
export function source(src, fpsOpt) {
  if (!fs.existsSync(src)) throw Error('File not found: ' + path.resolve(src));
  if (isDir(src) && isDir(path.join(src, 'frames'))) src = path.join(src, 'frames');
  if (isDir(src)) {
    const files = fs.readdirSync(src).filter(f => /^\d+\.(png|jpg)$/i.test(f)).sort();
    if (!files.length) throw Error('No numbered frames (0001.png ...) in ' + src);
    const [n, ext] = files[0].split('.'), meta = [path.join(src, 'frames.json'), path.join(src, '..', 'frames.json')].find(p => fs.existsSync(p));
    const fps = num(fpsOpt, meta ? num(readJson(meta).fps, 25) : 25), first = probe(path.join(src, files[0]));
    return { dir: src, fps, width: first.width, height: first.height, count: files.length, args: ['-framerate', String(fps), '-start_number', String(+n), '-i', path.join(src, '%0' + n.length + 'd.' + ext)] };
  }
  const p = probe(src);
  return { file: src, fps: num(fpsOpt, p.fps), width: p.width, height: p.height, seconds: p.seconds, args: ['-i', src] };
}

// every frame as grey pixels at an analysis size: { W, H, n, fps, start, at(i) }
export function decode(src, o = {}) {
  const S = source(src, o.fps), crop = o.region;
  const cw = crop ? crop.w : S.width, ch = crop ? crop.h : S.height;
  const W = Math.max(2, Math.round(Math.min(o.width || 160, cw) / 2) * 2), H = Math.max(2, Math.round(ch * W / cw / 2) * 2);
  const start = S.dir ? 0 : o.start || 0;
  const vf = [S.dir ? null : `fps=${S.fps}`, crop && `crop=${crop.w}:${crop.h}:${crop.x}:${crop.y}`, `scale=${W}:${H}:flags=area`, 'format=gray'].filter(Boolean).join(',');
  const args = ['-v', 'error', ...(start && !S.dir ? ['-ss', String(start)] : []), ...S.args, ...(o.end != null && !S.dir ? ['-t', String(o.end - start)] : []), '-vf', vf, '-f', 'rawvideo', '-'];
  const r = ffmpeg(args);
  if (r.error) throw Error('ffmpeg is not installed. doctor.mjs says how to get it.');
  if (r.status !== 0) throw Error('ffmpeg could not read ' + src + ': ' + String(r.stderr).slice(-300));
  const px = W * H, n = Math.floor(r.stdout.length / px);
  if (!n) throw Error('No frames in that range of ' + src);
  return { W, H, n, fps: S.fps, start, src: S, region: crop, at: i => r.stdout.subarray(i * px, (i + 1) * px) };
}

// ---------- activity: how much changes from one frame to the next (compare.ts) ----------
const DIFF = 24; // a grey level change bigger than this counts as a changed pixel (pixelmatch's 0.1, roughly)
export function mismatch(a, b, th = DIFF) { let c = 0; for (let k = 0; k < a.length; k++) if (Math.abs(a[k] - b[k]) > th) c++; return c / a.length }
export function activity(V) { const A = [0]; for (let i = 1; i < V.n; i++) A.push(mismatch(V.at(i - 1), V.at(i))); return A }
export function motionWindow(act, fps, floor = 0.002) {
  let first = -1, last = -1; act.forEach((v, i) => { if (v > floor) { if (first < 0) first = i; last = i } });
  const peak = act.indexOf(Math.max(...act));
  return { first, last, peak, startS: first < 0 ? null : +((first - 1) / fps).toFixed(3), durationS: first < 0 ? 0 : +((last - first + 1) / fps).toFixed(3) };
}
// The frames-only rule (analysis.md): how far it has got at a third and at two thirds of its time. More than half the way at a
// third: ease-out. Symmetric (the two add to about one): linear when a third is near a third, else ease-in-out. Otherwise ease-in.
export function family(f13, f23) {
  if (f13 == null || f23 == null) return 'no motion';
  const s = f13 + f23;
  if (Math.abs(s - 1) < 0.2) return f13 >= 0.27 ? 'linear' : 'ease-in-out';
  return s > 1 ? 'ease-out' : 'ease-in';
}
const lerpAt = (P, x) => { const i = Math.floor(x), f = x - i; return i >= P.length - 1 ? P[P.length - 1] : P[i] + (P[i + 1] - P[i]) * f };
// from activity bars: progress is the share of all change seen so far (bars are speed when one thing moves over a plain ground)
export function activityShape(act, win) {
  if (win.first < 0) return { family: 'no motion' };
  const seg = act.slice(win.first, win.last + 1), tot = seg.reduce((a, b) => a + b, 0), P = [0];
  for (const v of seg) P.push(P.at(-1) + v / tot);
  const m = seg.length, f13 = lerpAt(P, m / 3), f23 = lerpAt(P, 2 * m / 3);
  return { family: win.last - win.first + 1 >= act.length * 0.9 ? 'steady (moves the whole time: a loop, a pan or a clock)' : family(f13, f23), f13: +f13.toFixed(3), f23: +f23.toFixed(3) };
}
const bar = v => '#'.repeat(Math.min(40, Math.round(v * 400))) || '.';

// ---------- track: what moves against the background, frame by frame ----------
export function track(src, o = {}) {
  const V = decode(src, { ...o, width: o.width || 320 }), px = V.W * V.H, th = num(o.threshold, 40);
  const crop = V.region || { x: 0, y: 0, w: V.src.width, h: V.src.height }, sx = crop.w / V.W, sy = crop.h / V.H;
  let bg;
  const want = String(o.bg || 'auto');
  if (want === 'first') bg = Uint8Array.from(V.at(0)); else if (want === 'last') bg = Uint8Array.from(V.at(V.n - 1));
  else if (/^#?[0-9a-f]{6}$/i.test(want)) { const n = parseInt(want.replace('#', ''), 16), y = Math.round(0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)); bg = new Uint8Array(px).fill(y) }
  else if (want !== 'median' && want !== 'auto') { if (!fs.existsSync(want)) throw Error('--bg is first, last, median, auto, #rrggbb or a picture of the empty ground; not found: ' + want); bg = Uint8Array.from(decode(want, { width: V.W, region: o.region }).at(0)) }
  else if (want === 'auto') { // the first frame, except where the first and last differ (the thing moved away): there, the value nearer the ground's usual level
    const a = V.at(0), b = V.at(V.n - 1), hist = new Uint32Array(256); for (const v of a) hist[v]++; const mode = hist.indexOf(Math.max(...hist));
    bg = new Uint8Array(px); for (let k = 0; k < px; k++) bg[k] = Math.abs(a[k] - b[k]) <= th ? a[k] : Math.abs(a[k] - mode) <= Math.abs(b[k] - mode) ? a[k] : b[k];
  }
  else { // the median of up to 101 frames: what stays most of the time is the ground
    const pick = [...new Set(Array.from({ length: Math.min(101, V.n) }, (_, k) => Math.round(k * (V.n - 1) / Math.max(1, Math.min(100, V.n - 1)))))], col = new Uint8Array(pick.length);
    bg = new Uint8Array(px);
    for (let k = 0; k < px; k++) { pick.forEach((f, j) => col[j] = V.at(f)[k]); col.sort(); bg[k] = col[col.length >> 1] }
  }
  const samples = [];
  for (let i = 0; i < V.n; i++) {
    const f = V.at(i); let a = 0, sx_ = 0, sy_ = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, br = 0;
    for (let y = 0, k = 0; y < V.H; y++) for (let x = 0; x < V.W; x++, k++) { br += f[k]; if (Math.abs(f[k] - bg[k]) > th) { a++; sx_ += x; sy_ += y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y } }
    const t = +((V.start + i / V.fps) * 1000).toFixed(1), r = v => +v.toFixed(2);
    samples.push(a ? { t, cx: r(crop.x + (sx_ / a + 0.5) * sx), cy: r(crop.y + (sy_ / a + 0.5) * sy), x: r(crop.x + x0 * sx), y: r(crop.y + y0 * sy), w: r((x1 - x0 + 1) * sx), h: r((y1 - y0 + 1) * sy), area: +(a / px).toFixed(5), bright: r(br / px) }
      : { t, cx: null, cy: null, x: null, y: null, w: null, h: null, area: 0, bright: r(br / px) });
  }
  return { kind: 'frame-track', source: path.resolve(src), fps: V.fps, origin: V.start * 1000, region: V.region || null, background: want, threshold: th, note: 't in ms of source time; cx, cy, x, y, w, h in source pixels; area is the share of the region that differs from the background', samples };
}

// ---------- easing fit (easing.ts) ----------
function matrixPart(tr) {
  const id = { tx: 0, ty: 0, sx: 1, sy: 1, rot: 0 };
  if (!tr || tr === 'none') return id;
  const m = String(tr).match(/matrix(3d)?\(([^)]+)\)/); if (!m) return id;
  const v = m[2].split(',').map(Number);
  if (m[1]) return { tx: v[12], ty: v[13], sx: Math.hypot(v[0], v[1]), sy: Math.hypot(v[4], v[5]), rot: Math.atan2(v[1], v[0]) * 180 / Math.PI };
  return { tx: v[4], ty: v[5], sx: Math.hypot(v[0], v[1]), sy: Math.hypot(v[2], v[3]), rot: Math.atan2(v[1], v[0]) * 180 / Math.PI };
}
// [t ms, value] pairs from a frame track (track) or a page track (capture), plus the time origin (the trigger, or the range start)
export function seriesFromTrack(t, selector, prop) {
  const out = [];
  if (t.kind === 'frame-track') {
    if (!(prop in t.samples[0])) throw Error(`no "${prop}" in a frame track: use cx, cy, x, y, w, h, area or bright`);
    for (const s of t.samples) if (s[prop] != null) out.push([s.t, s[prop]]);
    return { series: out, origin: t.origin ?? (out[0] || [0])[0] };
  }
  const sel = selector || (t.selectors || [])[0];
  for (const s of t.samples || []) {
    const e = s.els?.[sel]; if (!e) continue;
    const mp = matrixPart(e.transform), v = { x: e.x, y: e.y, w: e.w, h: e.h, opacity: e.opacity, translateX: mp.tx, translateY: mp.ty, scale: mp.sx, scaleX: mp.sx, scaleY: mp.sy, rotate: mp.rot, scrollY: s.scrollY };
    if (!(prop in v)) throw Error(`unknown property ${prop}; use one of ${Object.keys(v).join(', ')}`);
    out.push([s.t, v[prop]]);
  }
  if (!out.length) throw Error(`"${sel}" is not in that track (its selectors: ${(t.selectors || []).join(', ')})`);
  return { series: out, origin: 0 };
}
const bez = (x1, y1, x2, y2) => t => { let lo = 0, hi = 1, u = t; for (let i = 0; i < 30; i++) { u = (lo + hi) / 2; const x = 3 * (1 - u) ** 2 * u * x1 + 3 * (1 - u) * u ** 2 * x2 + u ** 3; if (x < t) lo = u; else hi = u } return 3 * (1 - u) ** 2 * u * y1 + 3 * (1 - u) * u ** 2 * y2 + u ** 3 };
export const EASINGS = {
  'linear': t => t,
  'ease': bez(0.25, 0.1, 0.25, 1), 'ease-in': bez(0.42, 0, 1, 1), 'ease-out': bez(0, 0, 0.58, 1), 'ease-in-out': bez(0.42, 0, 0.58, 1),
  'cubic-bezier(0.4,0,0.2,1) material standard': bez(0.4, 0, 0.2, 1),
  'cubic-bezier(0.2,0,0,1) material emphasized': bez(0.2, 0, 0, 1),
  'cubic-bezier(0.16,1,0.3,1) easeOutExpo': bez(0.16, 1, 0.3, 1),
  'cubic-bezier(0.22,1,0.36,1) easeOutQuint': bez(0.22, 1, 0.36, 1),
  'cubic-bezier(0.33,1,0.68,1) easeOutCubic': bez(0.33, 1, 0.68, 1),
  'cubic-bezier(0.25,1,0.5,1) easeOutQuart': bez(0.25, 1, 0.5, 1),
  'cubic-bezier(0.5,1,0.89,1) easeOutQuad': bez(0.5, 1, 0.89, 1),
  'cubic-bezier(0.65,0,0.35,1) easeInOutCubic': bez(0.65, 0, 0.35, 1),
  'cubic-bezier(0.83,0,0.17,1) easeInOutQuint': bez(0.83, 0, 0.17, 1),
  'cubic-bezier(0.87,0,0.13,1) easeInOutExpo': bez(0.87, 0, 0.13, 1),
  'cubic-bezier(0.76,0,0.24,1) easeInOutQuart': bez(0.76, 0, 0.24, 1),
  'cubic-bezier(0.45,0,0.55,1) easeInOutQuad': bez(0.45, 0, 0.55, 1),
  'cubic-bezier(0.32,0,0.67,0) easeInCubic': bez(0.32, 0, 0.67, 0),
  'cubic-bezier(0.7,0,0.84,0) easeInExpo': bez(0.7, 0, 0.84, 0),
  'cubic-bezier(0.34,1.56,0.64,1) easeOutBack': bez(0.34, 1.56, 0.64, 1),
  'cubic-bezier(0.68,-0.6,0.32,1.6) easeInOutBack': bez(0.68, -0.6, 0.32, 1.6),
  "cubic-bezier(0.19,1,0.22,1) 'expo' (common in landing pages)": bez(0.19, 1, 0.22, 1),
  "cubic-bezier(0.77,0,0.175,1) 'power3.inOut' (gsap)": bez(0.77, 0, 0.175, 1),
  'cubic-bezier(0.075,0.82,0.165,1) easeOutCirc': bez(0.075, 0.82, 0.165, 1),
  'cubic-bezier(0.23,1,0.32,1) ease-out-quint variant': bez(0.23, 1, 0.32, 1),
};
export function fit(series, origin) {
  if (series.length < 4) throw Error('Not enough samples (the element is missing from the track, or the window is too narrow).');
  const t0 = origin ?? series[0][0], start = series[0][1], end = series.at(-1)[1], range = end - start, eps = Math.max(Math.abs(range) * 0.01, 0.002);
  let firstChange = series.findIndex(([, v]) => Math.abs(v - start) > eps), lastChange = series.length - 1;
  for (let i = series.length - 1; i > 0; i--) if (Math.abs(series[i][1] - end) > eps) { lastChange = Math.min(series.length - 1, i + 1); break }
  if (firstChange < 1) firstChange = 1;
  const delayMs = series[firstChange - 1][0] - t0, durMs = series[lastChange][0] - series[firstChange - 1][0];
  const overshoot = range === 0 ? 0 : Math.max(0, (Math.max(...series.map(([, v]) => (v - start) * Math.sign(range))) - Math.abs(range)) / Math.abs(range));
  // the duration is free (1x to 2x the visible one): expo-like curves have long tails under the 1 % floor
  const fits = [];
  if (range && durMs > 0) {
    // the move began somewhere between the last frame at rest and the first that moved: try four starts in that gap
    const base = series[firstChange - 1][0], gap = series[firstChange][0] - base, raw = series.slice(firstChange - 1).map(([t, v]) => [t - base, (v - start) / range]);
    for (const [name, fn] of Object.entries(EASINGS)) {
      let best = { rmse: Infinity, durationMs: durMs, shift: 0 };
      for (let q = 0; q < 4; q++) { const sh = gap * q / 4; for (let k = 0.8; k <= 2.0001; k += 0.04) { const d = durMs * k, err = Math.sqrt(raw.reduce((s, [t, y]) => s + (fn(Math.min(1, Math.max(0, (t - sh) / d))) - y) ** 2, 0) / raw.length); if (err < best.rmse) best = { rmse: err, durationMs: Math.round(d), shift: sh } } }
      fits.push({ name, rmse: +best.rmse.toFixed(4), durationMs: best.durationMs, startMs: Math.round(base - t0 + best.shift) });
    }
    fits.sort((x, y) => x.rmse - y.rmse);
  }
  // the frames rule on the value itself, over the visible window
  let fam = 'no motion', f13 = null, f23 = null;
  if (range && lastChange > firstChange - 1) {
    const w = series.slice(firstChange - 1, lastChange + 1), b = w[0][0], d = w.at(-1)[0] - b, at = x => { const t = b + d * x; for (let i = 1; i < w.length; i++) if (w[i][0] >= t) { const [ta, va] = w[i - 1], [tb, vb] = w[i]; return (va + (vb - va) * (t - ta) / (tb - ta || 1) - start) / range } return 1 };
    f13 = +at(1 / 3).toFixed(3); f23 = +at(2 / 3).toFixed(3); fam = family(f13, f23);
  }
  if (overshoot > 0.02) fam = 'back or spring (overshoots, then returns)';
  const top = fits[0];
  return { samples: series.length, start: +start.toFixed(3), end: +end.toFixed(3), change: +range.toFixed(3), delayMs: Math.round(delayMs), visibleDurationMs: Math.round(durMs), overshootPct: +(overshoot * 100).toFixed(1), family: fam, f13, f23,
    verdict: overshoot > 0.02 ? 'spring-like or back easing (overshoots)' : top ? `${top.name} over ~${top.durationMs} ms from ~${top.startMs} ms${top.rmse < 0.03 ? ' (good fit)' : top.rmse < 0.08 ? ' (approximate)' : ' (poor fit: several steps, a spring or scroll-linked?)'}` : 'no motion',
    bestFits: fits.slice(0, 5), note: 'visibleDurationMs runs until the value is within 1 % of its end; durationMs in bestFits is the fitted, declared duration' };
}
export function compareSeries(a, b) {   // both tracks have t = 0 at their trigger (or range start): compare at the same t
  const at = (s, t) => { let best = s[0]; for (const p of s) if (Math.abs(p[0] - t) < Math.abs(best[0] - t)) best = p; return best[1] };
  const diffs = a.map(([t, v]) => +(at(b, t) - v).toFixed(2));
  return { otherSamples: b.length, maxAbsDiff: Math.max(...diffs.map(Math.abs)), meanAbsDiff: +(diffs.reduce((s, d) => s + Math.abs(d), 0) / diffs.length).toFixed(2) };
}

// ---------- compare a rebuild with the reference, frame by frame (compare.ts, verify.md) ----------
export function compare(refSrc, rebSrc, o = {}) {
  const ref = decode(refSrc, o), reb = decode(rebSrc, { ...o, fps: o.fps ?? ref.fps, width: ref.W });
  const fps = ref.fps, warnings = [];
  if (Math.abs(reb.fps - ref.fps) > 0.01) warnings.push(`frame rates differ: reference ${ref.fps}, rebuild ${reb.fps}; the rebuild was read at the reference's rate`);
  if (reb.H !== ref.H) warnings.push(`shapes differ: reference ${ref.W}x${ref.H}, rebuild ${reb.W}x${reb.H} at analysis size; capture the rebuild at the reference's size and crop`);
  const capOf = s => { for (const p of [path.join(s, 'capture.json'), path.join(s, '..', 'capture.json')]) if (fs.existsSync(p)) return readJson(p); return null }, cr = capOf(refSrc), cb = capOf(rebSrc);
  if (cr && cb) for (const k of ['viewport', 'fps', 'trigger', 'duration', 'preRoll', 'clock', 'seed', 'rafHz']) if (JSON.stringify(cr[k] ?? null) !== JSON.stringify(cb[k] ?? null)) warnings.push(`captures differ in ${k}: reference ${JSON.stringify(cr[k])}, rebuild ${JSON.stringify(cb[k])}; capture both the same way before reading the numbers`);
  const ra = activity(ref), ba = activity(reb), rw = motionWindow(ra, fps), bw = motionWindow(ba, fps);
  // the shift that lines the two up: the first frame each one moves; with no motion on a side, the best match of the activity curves
  let offset = o.offset != null ? +o.offset : rw.first >= 0 && bw.first >= 0 ? bw.first - rw.first : 0;
  if (o.offset == null && (rw.first < 0 || bw.first < 0)) { const max = num(o.maxShift, 15); let best = -1; for (const k of Array.from({ length: 2 * max + 1 }, (_, i) => i - max).sort((x, y) => Math.abs(x) - Math.abs(y) || y - x)) { let s = 0; for (let i = 0; i < ra.length; i++) { const j = i + k; if (j >= 0 && j < ba.length) s += ra[i] * ba[j] } if (s > best + 1e-9) { best = s; offset = k } } }
  const frames = [];
  for (let i = 0; i < ref.n; i++) { const j = i + offset; frames.push({ i, t: +(ref.start + i / fps).toFixed(3), j: j >= 0 && j < reb.n && reb.H === ref.H ? j : null, mismatch: j >= 0 && j < reb.n && reb.H === ref.H ? +mismatch(ref.at(i), reb.at(j)).toFixed(4) : null }) }
  const done = frames.filter(f => f.mismatch != null), mean = done.reduce((s, f) => s + f.mismatch, 0) / Math.max(1, done.length);
  const rest = [...done.map(f => f.mismatch)].sort((a, b) => a - b)[done.length >> 1] || 0, lim = Math.max(o.pixel ? +o.pixel : 0.02, rest * 3);
  const diverge = []; for (const f of done) if (f.mismatch > lim) { const L = diverge.at(-1); if (L && f.i === L.to + 1) { L.to = f.i; L.worst = Math.max(L.worst, f.mismatch) } else diverge.push({ from: f.i, to: f.i, worst: f.mismatch }) }
  const rs = activityShape(ra, rw), bs = activityShape(ba, bw), d = (x, y) => x == null || y == null ? null : +(y - x).toFixed(3);
  const timing = { startS: d(rw.startS, bw.startS), endS: rw.first < 0 || bw.first < 0 ? null : +((bw.last - rw.last) / fps).toFixed(3), durationS: d(rw.durationS, bw.durationS), peakS: +((bw.peak - rw.peak) / fps).toFixed(3) };
  const tl = num(o.motionThreshold, 0.08), worstT = Math.max(...[timing.startS, timing.endS, timing.durationS].map(x => Math.abs(x ?? 0)));
  const pass = { timing: rw.first < 0 === bw.first < 0 && worstT <= tl + 1e-9, easing: rs.family === bs.family, pixels: o.pixel ? mean <= +o.pixel : null };
  return { fps, size: [ref.W, ref.H], offset, offsetS: +(offset / fps).toFixed(3), warnings, motion: { reference: { ...rw, ...rs }, rebuild: { ...bw, ...bs } }, timing, motionThreshold: tl, meanMismatch: +mean.toFixed(4), diverge: diverge.map(x => ({ ...x, fromS: +(ref.start + x.from / fps).toFixed(2), toS: +(ref.start + x.to / fps).toFixed(2) })), pass, ok: pass.timing && pass.easing && pass.pixels !== false, activity: { reference: ra.map(v => +v.toFixed(4)), rebuild: ba.map(v => +v.toFixed(4)) }, frames };
}
export function compareReport(r, refName, rebName) {
  const R = r.motion.reference, B = r.motion.rebuild, s = x => x == null ? '-' : (x > 0 ? '+' : '') + x.toFixed(2) + ' s';
  return [`# Frame by frame: ${refName} against ${rebName}`, '', ...r.warnings.map(w => '- WARNING: ' + w),
    `- ${r.frames.length} reference frames at ${r.fps} fps. Timing offset: the rebuild runs ${r.offset ? (r.offset > 0 ? r.offset + ' frames (' + s(r.offsetS) + ') late' : -r.offset + ' frames (' + s(-r.offsetS) + ') early') : 'in step'} (lined up on the first frame each one moves).`,
    `- Motion: reference frames ${R.first}-${R.last} (starts ${R.startS ?? '-'} s, ${R.durationS} s, ${R.family}); rebuild ${B.first}-${B.last} (starts ${B.startS ?? '-'} s, ${B.durationS} s, ${B.family}).`,
    `- Timing error (rebuild minus reference): start ${s(r.timing.startS)}, end ${s(r.timing.endS)}, duration ${s(r.timing.durationS)}, peak ${s(r.timing.peakS)}: ${r.pass.timing ? 'PASS' : 'FAIL'} (limit ${r.motionThreshold} s).`,
    `- Easing family: ${R.family} against ${B.family}: ${r.pass.easing ? 'PASS' : 'FAIL'}.`,
    `- Per-frame difference once lined up: mean ${(r.meanMismatch * 100).toFixed(2)} %${r.pass.pixels == null ? ' (read as a trend; add --pixel 0.02 for a pixel-faithful copy)' : r.pass.pixels ? ' PASS' : ' FAIL'}.`,
    r.diverge.length ? `- They diverge at: ${r.diverge.slice(0, 8).map(x => `frames ${x.from}-${x.to} (${x.fromS}-${x.toS} s, worst ${(x.worst * 100).toFixed(1)} %)`).join('; ')}` : '- No stretch where they diverge.',
    '', r.ok ? 'MATCH: timing and easing agree. Now read the compare sheet state by state.' : 'NO MATCH: fix the smallest thing the numbers point at (guides/frame-study.md, "Reading failures"), render again, compare again.',
    '', '## Activity per frame (how much changed since the frame before)', '', '```', 'frame   t(s)   reference                                 rebuild',
    ...r.frames.map(f => `${String(f.i).padStart(5)} ${f.t.toFixed(2).padStart(6)}   ${bar(r.activity.reference[f.i]).padEnd(40)}  ${f.j == null ? '' : bar(r.activity.rebuild[f.j])}`), '```'].join('\n');
}
// reference | rebuild | difference, one row per frame (every --every frames), 8 rows a page: <name>-01.jpg ...
export function compareSheet(refSrc, rebSrc, out, { offset = 0, every = 2, width = 320, fps } = {}) {
  const A = source(refSrc, fps), B = source(rebSrc, fps ?? A.fps), h = Math.max(2, Math.round(A.height * width / A.width / 2) * 2);
  const cut = k => k > 0 ? `trim=start_frame=${k},setpts=PTS-STARTPTS,` : '', base = out.replace(/\.(jpe?g|png)$/i, ''), pat = base + '-%02d.jpg';
  const lab = t => label(`drawtext=text='${t}':x=4:y=4:fontsize=14:fontcolor=yellow:box=1:boxcolor=black`);
  const g = `[0:v]${A.dir ? '' : `fps=${A.fps},`}${cut(-offset)}scale=${width}:${h},format=gbrp,split[r][r2];[1:v]${B.dir ? '' : `fps=${A.fps},`}${cut(offset)}scale=${width}:${h},format=gbrp,split[b][b2];[r2][b2]blend=all_mode=difference,lutrgb=r=val*3:g=val*3:b=val*3[d];[r]null${lab("ref %{n}  %{pts\\:hms}")}[rl];[b]null${lab('rebuild')}[bl];[d]null${lab('difference')}[dl];[rl][bl][dl]hstack=inputs=3,select='not(mod(n\\,${every}))',tile=1x8:padding=4:color=black,format=yuv420p`;
  for (const f of fs.existsSync(path.dirname(path.resolve(base))) ? fs.readdirSync(path.dirname(path.resolve(base))) : []) if (f.startsWith(path.basename(base) + '-') && /-\d\d\.jpg$/.test(f)) fs.rmSync(path.join(path.dirname(path.resolve(base)), f));
  const r = ffmpeg(['-v', 'error', '-y', ...A.args, ...B.args, '-filter_complex', g, '-fps_mode', 'vfr', '-q:v', '4', pat]);
  if (r.status !== 0) throw Error('ffmpeg could not make the compare sheet: ' + String(r.stderr).slice(-300));
  const dir = path.dirname(path.resolve(base)); return fs.readdirSync(dir).filter(f => f.startsWith(path.basename(base) + '-') && /-\d\d\.jpg$/.test(f)).sort().map(f => path.join(dir, f));
}

// ---------- frames and labelled sheets (frames.ts, sheet.ts) ----------
export function extractFrames(src, out, o = {}) {
  const p = probe(src), fps = num(o.fps, 10), start = o.start || 0, crop = o.crop, w = o.width ? +o.width : 0;
  fs.mkdirSync(out, { recursive: true }); for (const f of fs.readdirSync(out)) if (/^\d+\.png$/.test(f)) fs.rmSync(path.join(out, f));
  const vf = [`fps=${fps}`, crop && `crop=${crop.w}:${crop.h}:${crop.x}:${crop.y}`, w && `scale=${w}:-2`].filter(Boolean).join(',');
  const r = ffmpeg(['-v', 'error', '-y', ...(start ? ['-ss', String(start)] : []), '-i', src, ...(o.end != null ? ['-t', String(o.end - start)] : []), '-vf', vf, '-fps_mode', 'passthrough', path.join(out, '%04d.png')]);
  if (r.status !== 0) throw Error('ffmpeg could not cut frames from ' + src + ': ' + String(r.stderr).slice(-300));
  const count = fs.readdirSync(out).filter(f => /^\d+\.png$/.test(f)).length;
  const meta = { source: path.resolve(src), seconds: p.seconds, width: p.width, height: p.height, sourceFps: p.fps, fps, count, start, end: o.end ?? null, crop: crop || null, outWidth: w || null, note: 'frame i (the 1-based file name) is at t = start + (i-1)/fps seconds of the source' };
  fs.writeFileSync(path.join(out, 'frames.json'), JSON.stringify(meta, null, 2) + '\n');
  return meta;
}
export function contactSheet(src, out, o = {}) {
  const S = source(src, o.fps), fps = num(o.fps, S.dir ? S.fps : 10), cols = num(o.cols, 6), rows = num(o.rows, 6), w = num(o.width, 240), base = out.replace(/\.(jpe?g|png)$/i, '');
  const trim = !S.dir && (o.start || o.end != null) ? `trim=start=${o.start || 0}${o.end != null ? ':end=' + o.end : ''},` : '';
  const vf = `${trim}${S.dir ? '' : `fps=${fps},`}scale=${w}:-2${label(`drawtext=text='#%{n}  %{pts\\:hms}':x=3:y=3:fontsize=13:fontcolor=yellow:box=1:boxcolor=black`)},pad=iw+6:ih+6:3:3:black,tile=${cols}x${rows}`;
  const dir = path.dirname(path.resolve(base)); fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (f.startsWith(path.basename(base) + '-') && /-\d\d\.jpg$/.test(f)) fs.rmSync(path.join(dir, f));
  const r = ffmpeg(['-v', 'error', '-y', ...S.args, '-vf', vf, '-fps_mode', 'vfr', '-q:v', '4', base + '-%02d.jpg']);
  if (r.status !== 0) throw Error('ffmpeg could not make the sheet: ' + String(r.stderr).slice(-300));
  return fs.readdirSync(dir).filter(f => f.startsWith(path.basename(base) + '-') && /-\d\d\.jpg$/.test(f)).sort().map(f => path.join(dir, f));
}

// ---------- the motion spec (analysis.md) ----------
export const PATTERNS = 'fade-up stagger, text reveal, clip/mask reveal, scale-in, hover lift, marquee, scroll-linked, pinned, parallax, count-up/typewriter, spring, loader pulse, page transition, shader clock, uniform tween, pointer lag, keyframed glTF';
export function specMd({ name = 'motion', target = '?', destination = '?', fidelity = 'motion-faithful', viewport = '?', fps = '?', capture = '?', trigger = '?', rows = [], structure = [], total = '?', last = '?', style = '' } = {}) {
  return [`# ${name} motion spec`, '', `Target: ${target}   Viewport: ${viewport}   Fps: ${fps}`, `Destination: ${destination}`, `Fidelity: ${fidelity}`, `Reference capture: ${capture}`, '',
    '## Structure (static)', '', '| element | role / selector (ref -> rebuild) | box at rest (x,y,w,h) | notes (overflow, z-index, origin, clip) |', '|---|---|---|---|',
    ...(structure.length ? structure : ['| ? | ? | ? | ? |']), '',
    '## Timeline (t = 0 is the trigger)', '', '| # | element | property | from -> to | start ms | duration ms | easing | stagger / repeat | source |', '|---|---|---|---|---|---|---|---|---|',
    ...(rows.length ? rows.map((r, i) => `| ${i + 1} | ${r.el ?? '?'} | ${r.prop ?? '?'} | ${r.fromTo ?? '?'} | ${r.start ?? '?'} | ${r.dur ?? '?'} | ${r.ease ?? '?'} | ${r.stagger ?? '-'} | ${r.src ?? '?'} |`) : ['| 1 | ? | ? | ? | ? | ? | ? | ? | ? |']), '',
    `Trigger: ${trigger}   (load | enters viewport | hover | click | scroll-linked | loop every N ms)`, `Total length: ${total} ms   Last visible change: ${last} ms`,
    `Pattern: ? (name it from guides/frame-study.md: ${PATTERNS})`, '',
    '## Style facts needed for the motion (and everything, if pixel-faithful)', '', style || 'fonts, sizes, colours, radii, shadows, gaps, assets (where each came from and its licence)', '',
    '## Additions (mixed only)', '', 'what is new, where it lives, and why it does not change the compared region or its timing', '',
    'A row with a "?" means the frames are not read yet. Every row becomes a check: framestudy.mjs compare and ease --compare-track.'].join('\n') + '\n';
}
// one row per shot from a study's per-frame change (study.js frameStats: s is ffmpeg's scene score, 0 still to 1 all changed)
export function shotRows(F, shots, fps) {
  return shots.map(s => {
    const inShot = F.filter(f => f.t >= s.start + 0.5 / (fps || 25) && f.t < s.end), act = inShot.map(f => f.s), peak = Math.max(0, ...act), floor = Math.max(0.004, peak * 0.1);
    if (!inShot.length || peak <= 0.004) return { el: `shot ${s.n} (shot-${pad(s.n, 3)}.jpg)`, prop: 'the picture', fromTo: 'holds still', start: Math.round(s.start * 1000), dur: '-', ease: '-', stagger: 'held ' + (s.end - s.start).toFixed(1) + ' s', src: 'study frames (nothing moves: check that the rebuild keeps it still too)' };
    const w = { first: act.findIndex(v => v > floor), last: act.length - 1 - [...act].reverse().findIndex(v => v > floor) }, sh = activityShape(act, w);
    return { el: `shot ${s.n} (shot-${pad(s.n, 3)}.jpg): ?`, prop: 'picture change: ?', fromTo: '?', start: Math.round(inShot[w.first].t * 1000), dur: Math.round((inShot[w.last].t - inShot[w.first].t) * 1000 + 1000 / (fps || 25)), ease: sh.family, stagger: '-', src: 'study frames (activity); name the element and read from -> to on the grids' };
  });
}
function specFrom(from, o) {
  const rows = [], structure = []; let fps = '?', viewport = '?', trigger = '?', capture = '?', last = '?', total = '?';
  if (isDir(from) && fs.existsSync(path.join(from, 'capture.json'))) {
    const cap = readJson(path.join(from, 'capture.json')); fps = cap.fps; viewport = cap.viewport.join('x'); trigger = cap.trigger; capture = path.resolve(from); total = cap.duration;
    const ins = fs.existsSync(path.join(from, 'inspect.json')) ? readJson(path.join(from, 'inspect.json')) : { animations: [], nodes: [] };
    for (const n of (ins.nodes || []).slice(0, 12)) structure.push(`| ${n.el} | ${n.el} -> ? | ${n.rect.join(',')} | ${Object.entries(n.style).filter(([k]) => /overflow|transform|clip|z-index|position/.test(k)).map(([k, v]) => k + ': ' + v).join('; ') || '-'} |`);
    for (const an of ins.animations || []) {
      const kf = an.keyframes || [], props = [...new Set(kf.flatMap(k => Object.keys(k)).filter(k => !['offset', 'easing', 'composite'].includes(k)))], T = an.timing || {};
      rows.push({ el: an.target, prop: props.join(', ') || an.name, fromTo: props.map(p => `${kf[0]?.[p] ?? '?'} -> ${kf.at(-1)?.[p] ?? '?'}`).join('; '), start: T.delay ?? '?', dur: T.duration ?? '?', ease: (T.easing && T.easing !== 'linear' ? T.easing : kf[0]?.easing) || T.easing || '?', stagger: T.iterations && T.iterations !== 1 ? `repeat ${T.iterations}${T.direction && T.direction !== 'normal' ? ' ' + T.direction : ''}` : '-', src: `inspect.json (${an.kind}${an.name ? ' ' + an.name : ''})` });
    }
    if (fs.existsSync(path.join(from, 'track.json'))) {
      const tr = readJson(path.join(from, 'track.json'));
      for (const sel of tr.selectors || []) for (const prop of ['translateX', 'translateY', 'x', 'y', 'opacity', 'scale', 'rotate', 'w', 'h']) {
        let f; try { const { series, origin } = seriesFromTrack(tr, sel, prop); f = fit(series.filter(([t]) => t >= 0), origin) } catch { continue }
        if (Math.abs(f.change) < (prop === 'opacity' || prop === 'scale' ? 0.02 : 1) || !f.bestFits.length) continue;
        rows.push({ el: sel, prop, fromTo: `${f.start} -> ${f.end}`, start: f.bestFits[0].startMs, dur: f.bestFits[0].durationMs, ease: `${f.family}; best ${f.bestFits[0].name}${f.overshootPct > 2 ? ', overshoots ' + f.overshootPct + ' %' : ''}`, stagger: '-', src: 'track.json + ease' });
        last = Math.max(last === '?' ? 0 : last, f.delayMs + f.visibleDurationMs);
      }
    }
  } else if (from) {
    const V = decode(from, { start: o.start, end: o.end, region: o.region }), act = activity(V), w = motionWindow(act, V.fps), sh = activityShape(act, w);
    fps = V.fps; viewport = `${V.src.width}x${V.src.height}`; capture = path.resolve(from); total = Math.round(V.n / V.fps * 1000);
    if (w.first >= 0) {
      last = Math.round((V.start + w.last / V.fps) * 1000);
      const T = track(from, { start: o.start, end: o.end, region: o.region });
      for (const prop of ['cx', 'cy', 'w', 'h']) { let f; try { const s = seriesFromTrack(T, null, prop); f = fit(s.series, s.origin) } catch { continue } if (Math.abs(f.change) < 2 || !f.bestFits.length) continue; rows.push({ el: '? (what moves against the ground)', prop: { cx: 'centre x', cy: 'centre y', w: 'width', h: 'height' }[prop] + ' (px)', fromTo: `${f.start} -> ${f.end}`, start: f.bestFits[0].startMs, dur: f.bestFits[0].durationMs, ease: `${f.family}; best ${f.bestFits[0].name}${f.overshootPct > 2 ? ', overshoots ' + f.overshootPct + ' %' : ''}`, stagger: '-', src: 'framestudy track + ease' }) }
      if (!rows.length) rows.push({ el: '? (whole frame)', prop: 'picture change', fromTo: '?', start: Math.round(w.startS * 1000), dur: Math.round(w.durationS * 1000), ease: sh.family, stagger: '-', src: 'frames (activity)' });
    }
  }
  return specMd({ name: o.name || path.basename(o.out, '.md').replace(/^spec$/, 'motion'), target: o.target || (from ? path.resolve(from) : '?'), destination: o.destination || '?', fidelity: o.fidelity || 'motion-faithful', viewport, fps, capture, trigger, rows, structure, total, last });
}

// ---------- capture a web page on a virtual clock (capture.ts + inpage/clock.js) ----------
// Runs in the page before any of its scripts. Seeded Math.random; performance.now, Date, timers, requestAnimationFrame,
// document.timeline and every CSS / WAAPI animation follow one clock that only moves when advance(ms) is called.
function CLOCK(CFG) {
  const w = self; if (w.__mcClock) return;
  let s = CFG.seed >>> 0 || 1;
  Math.random = function random() { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
  const N = { setTimeout: w.setTimeout.bind(w), clearTimeout: w.clearTimeout.bind(w), raf: w.requestAnimationFrame.bind(w), caf: w.cancelAnimationFrame.bind(w), perfNow: performance.now.bind(performance), dateNow: Date.now, Date };
  const tsDesc = Object.getOwnPropertyDescriptor(Event.prototype, 'timeStamp'), tlDesc = w.AnimationTimeline && Object.getOwnPropertyDescriptor(AnimationTimeline.prototype, 'currentTime');
  const st = { frozen: false, now: 0, dateOffset: N.dateNow() - N.perfNow(), nextId: 1, seq: 0, nesting: 0, timers: new Map(), rafs: new Map(), tick: 1000 / (CFG.rafHz || 60), nextTick: 0, anims: new Map(), frames: 0, keeper: 0 };
  const now = () => (st.frozen ? st.now : N.perfNow());
  const call = (cb, args) => { try { if (typeof cb === 'string') (0, eval)(cb); else if (typeof cb === 'function') cb.apply(w, args) } catch (e) { N.setTimeout(() => { throw e }) } };
  const arm = t => { t.native = N.setTimeout(() => { if (st.timers.get(t.id) === t && !st.frozen) fire(t) }, Math.max(0, t.due - N.perfNow())) };
  function addTimer(cb, delay, args, interval) {
    const id = st.nextId++, nesting = st.nesting + 1; let d = Math.max(0, Number(delay) || 0);
    if (nesting > 5 || interval) d = Math.max(d, nesting > 5 ? 4 : 1);
    const t = { id, cb, args, delay: d, interval, due: now() + d, seq: st.seq++, nesting, native: null }; st.timers.set(id, t); if (!st.frozen) arm(t); return id;
  }
  function fire(t) { if (t.interval) { t.due = (st.frozen ? t.due : N.perfNow()) + t.delay; t.seq = st.seq++; if (!st.frozen) arm(t) } else st.timers.delete(t.id); const prev = st.nesting; st.nesting = t.nesting; call(t.cb, t.args); st.nesting = prev }
  function clearTimer(id) { const t = st.timers.get(id); if (!t) return; if (t.native !== null) N.clearTimeout(t.native); st.timers.delete(id) }
  w.setTimeout = function setTimeout(cb, d, ...a) { return addTimer(cb, d, a, false) }; w.setInterval = function setInterval(cb, d, ...a) { return addTimer(cb, d, a, true) };
  w.clearTimeout = w.clearInterval = function clearTimeout(id) { clearTimer(id) };
  w.requestIdleCallback = function requestIdleCallback(cb, o) { return addTimer(() => cb({ didTimeout: false, timeRemaining: () => 10 }), Math.min(50, (o && o.timeout) || 1), [], false) }; w.cancelIdleCallback = clearTimer;
  w.requestAnimationFrame = function requestAnimationFrame(cb) { const id = st.nextId++, r = { cb, native: null }; if (!st.frozen) r.native = N.raf(ts => { if (st.rafs.get(id) === r) { st.rafs.delete(id); call(cb, [ts]) } }); st.rafs.set(id, r); return id };
  w.cancelAnimationFrame = function cancelAnimationFrame(id) { const r = st.rafs.get(id); if (!r) return; if (r.native !== null) N.caf(r.native); st.rafs.delete(id) };
  function syncAnims() {   // each running animation is paused when first seen, then seeked with the clock; finite ones are finished at their end
    let list; try { list = document.getAnimations() } catch { return }
    for (const a of list) {
      if (a.timeline && a.timeline !== document.timeline) continue; // scroll and view timelines follow the scroll
      let rec = st.anims.get(a);
      if (!rec || a.playState === 'running') { if (!rec && a.playState !== 'running') continue; rec = { base: a.currentTime || 0, v0: st.now }; st.anims.set(a, rec); try { a.pause() } catch { continue } }
      if (!st.frozen) continue;
      const rate = a.playbackRate || 1, t = rec.base + (st.now - rec.v0) * rate; let end = Infinity; try { end = a.effect ? a.effect.getComputedTiming().endTime : Infinity } catch { }
      if ((rate > 0 && t >= end) || (rate < 0 && t <= 0)) { st.anims.delete(a); try { a.finish() } catch { } continue }
      try { a.currentTime = t } catch { }
    }
  }
  const videos = new Map();
  function syncVideos() { let list; try { list = document.querySelectorAll('video') } catch { return } for (const v of list) { let rec = videos.get(v); if (!rec) { if (v.paused) continue; rec = { base: v.currentTime, v0: st.now }; videos.set(v, rec); try { v.pause() } catch { } } if (!st.frozen) continue; let t = rec.base + (st.now - rec.v0) / 1000 * (v.playbackRate || 1); if (v.loop && v.duration > 0) t %= v.duration; else if (v.duration > 0) t = Math.min(t, v.duration); if (Math.abs(v.currentTime - t) > 0.001) try { v.currentTime = t } catch { } } }
  function runFrame(ts) { st.frames++; syncAnims(); syncVideos(); const due = [...st.rafs.entries()]; st.rafs.clear(); for (const [, r] of due) call(r.cb, [ts]) }
  function keeper() { if (!st.frozen) return; syncAnims(); st.keeper = N.raf(keeper) }
  performance.now = function now_() { return now() };
  function VDate(...a) { if (!new.target) return new N.Date(st.dateOffset + now()).toString(); return a.length ? new N.Date(...a) : new N.Date(st.frozen ? st.dateOffset + st.now : N.dateNow()) }
  VDate.prototype = N.Date.prototype; VDate.now = () => (st.frozen ? Math.round(st.dateOffset + st.now) : N.dateNow()); VDate.parse = N.Date.parse; VDate.UTC = N.Date.UTC;
  Object.defineProperty(VDate.prototype, 'constructor', { value: VDate, writable: true, configurable: true }); w.Date = VDate;
  if (tsDesc && tsDesc.get) Object.defineProperty(Event.prototype, 'timeStamp', { configurable: true, get() { return st.frozen ? st.now : tsDesc.get.call(this) } });
  if (tlDesc && tlDesc.get) Object.defineProperty(AnimationTimeline.prototype, 'currentTime', { configurable: true, get() { return st.frozen && this === document.timeline ? st.now : tlDesc.get.call(this) } });
  const mc = new MessageChannel(), waiting = []; mc.port1.onmessage = () => { const r = waiting.shift(); if (r) r() };
  const yieldTask = () => new Promise(r => { waiting.push(r); mc.port2.postMessage(0) });
  function freeze() { if (st.frozen) return st.now; st.now = N.perfNow(); st.frozen = true; st.nextTick = st.now + st.tick; for (const t of st.timers.values()) if (t.native !== null) { N.clearTimeout(t.native); t.native = null } for (const r of st.rafs.values()) if (r.native !== null) { N.caf(r.native); r.native = null } syncAnims(); keeper(); return st.now }
  async function advance(ms) {
    if (!st.frozen) freeze(); N.caf(st.keeper);
    const target = st.now + Math.max(0, ms);
    for (let guard = 0; guard < 200000; guard++) {
      let next = null; for (const t of st.timers.values()) if (!next || t.due < next.due || (t.due === next.due && t.seq < next.seq)) next = t;
      if (Math.min(next ? next.due : Infinity, st.nextTick) > target) break;
      if (next && next.due <= st.nextTick) { st.now = Math.max(st.now, next.due); fire(next) } else { st.now = st.nextTick; st.nextTick += st.tick; runFrame(st.now) }
      await yieldTask();
    }
    st.now = target; syncAnims(); syncVideos(); keeper(); return st.now;
  }
  w.__mcClock = { virtual: true, seed: CFG.seed, freeze, advance, now: () => now(), busy: () => [...videos.keys()].filter(v => v.seeking).length };
  freeze();
}
// samples every tracked element on every animation frame (installed before the page's scripts, so load motion is caught)
function TRACKER(sels) {
  const w = window; w.__mc = { samples: [], running: true };
  const sample = () => { if (!w.__mc.running) return; const els = {}; for (const s of sels) { let el = null; try { el = document.querySelector(s) } catch { } if (!el) { els[s] = null; continue } const r = el.getBoundingClientRect(), cs = getComputedStyle(el); els[s] = { x: +r.x.toFixed(2), y: +r.y.toFixed(2), w: +r.width.toFixed(2), h: +r.height.toFixed(2), opacity: +(+cs.opacity).toFixed(3), transform: cs.transform, clipPath: cs.clipPath === 'none' ? undefined : cs.clipPath } } w.__mc.samples.push({ t: performance.now(), scrollY: w.scrollY, els }); requestAnimationFrame(sample) };
  requestAnimationFrame(sample);
}
// what the page declares: animations with their timing and keyframes, @keyframes rules, motion-relevant styles, fonts, libraries
function INSPECT(sel) {
  const desc = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.classList.length ? '.' + [...el.classList].slice(0, 4).join('.') : '');
  const root = sel ? document.querySelector(sel) : document.body, w = window, libs = [], has = c => { try { return !!c() } catch { return false } };
  const res = () => performance.getEntriesByType('resource').map(e => e.name).join(' ');
  if (has(() => w.gsap)) libs.push('gsap' + (has(() => w.ScrollTrigger) ? '+ScrollTrigger' : ''));
  if (has(() => w.lottie || w.bodymovin || document.querySelector('lottie-player,dotlottie-player,[data-lottie]'))) libs.push('lottie');
  const canvases = [...document.querySelectorAll('canvas')].map(c => { const r = c.getBoundingClientRect(); return { el: desc(c), size: [c.width, c.height], css: [r.x, r.y, r.width, r.height].map(Math.round) } });
  if (canvases.length) libs.push('canvas (pixels only here: read guides/frame-study.md, "Canvas and WebGL")');
  if (has(() => w.__THREE__ || w.THREE)) libs.push('three.js r' + (w.__THREE__ || (w.THREE && w.THREE.REVISION) || '?'));
  if (has(() => w.PIXI || w.BABYLON || (w.pc && w.pc.Application))) libs.push('pixi, babylon or playcanvas');
  if (has(() => document.querySelector('spline-viewer') || /splinecode/.test(res()))) libs.push('spline');
  if (has(() => /\.(glb|gltf|hdr|ktx2|usdz|splat)(\?|$|\s)/i.test(res()))) libs.push('3d assets');
  if (has(() => w.rive || document.querySelector('canvas[data-rive]'))) libs.push('rive');
  if (has(() => w.anime)) libs.push('anime.js');
  if (has(() => w.Lenis || document.documentElement.classList.contains('lenis'))) libs.push('lenis smooth-scroll');
  if (has(() => w.Webflow || document.querySelector('[data-wf-page]'))) libs.push('webflow');
  if (has(() => document.querySelector('[data-framer-name],[data-framer-component-type]'))) libs.push('framer-sites');
  if (has(() => document.querySelector('[data-projection-id],[data-framer-appear-id]'))) libs.push('framer-motion/motion');
  if (has(() => document.querySelector('.swiper, .splide, .slick-slider, .embla'))) libs.push('carousel library');
  if (has(() => [...document.styleSheets].some(s => { try { return [...s.cssRules].some(r => r.cssText.includes('animation-timeline')) } catch { return false } }))) libs.push('css scroll-driven animations');
  const fonts = [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, '') + ' ' + f.weight + ' ' + f.style))];
  const keyframes = [];
  for (const sheet of document.styleSheets) { let rules; try { rules = sheet.cssRules } catch { keyframes.push({ unreadable: sheet.href }); continue } const walk = list => { for (const r of list) { if (r.type === 7) keyframes.push({ name: r.name, css: r.cssText }); else if (r.cssRules) walk(r.cssRules) } }; walk(rules) }
  const animations = (root ? root.getAnimations({ subtree: true }) : document.getAnimations()).slice(0, 200).map(an => {
    const eff = an.effect, tgt = eff && eff.target; let kf = []; try { kf = eff.getKeyframes().slice(0, 24).map(k => { const o = {}; for (const [p, v] of Object.entries(k)) if (p !== 'computedOffset' && p !== 'composite') o[p] = v; return o }) } catch { }
    return { kind: an.constructor.name, name: an.animationName || an.transitionProperty || an.id || '', target: tgt ? desc(tgt) : null, timing: eff ? eff.getTiming() : null, keyframes: kf, playState: an.playState, timeline: an.timeline && an.timeline.constructor.name };
  });
  const PROPS = ['opacity', 'transform', 'transform-origin', 'transition', 'animation', 'will-change', 'color', 'background-color', 'font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'border-radius', 'box-shadow', 'filter', 'clip-path', 'overflow', 'position', 'z-index', 'display', 'gap', 'padding', 'mask-image'];
  const nodes = [];
  if (root) for (const el of [root, ...root.querySelectorAll('*')].slice(0, 150)) {
    const cs = getComputedStyle(el), r = el.getBoundingClientRect(); if (!r.width && !r.height) continue; const style = {};
    for (const p of PROPS) { const v = cs.getPropertyValue(p); if (!v || ['none', 'normal', 'auto', 'static', 'visible', '0px', 'all', 'all 0s ease 0s', 'rgba(0, 0, 0, 0)', 'matrix(1, 0, 0, 1, 0, 0)'].includes(v) || (p === 'opacity' && v === '1') || p === 'transform-origin') continue; style[p] = v }
    nodes.push({ el: desc(el), rect: [r.x, r.y, r.width, r.height].map(Math.round), text: el.childElementCount === 0 ? (el.textContent || '').trim().slice(0, 60) : undefined, style });
  }
  const rect = root ? root.getBoundingClientRect() : null;
  return { url: location.href, title: document.title, viewport: [innerWidth, innerHeight], scrollY, libs, fonts, canvases, target: sel ? { selector: sel, found: !!root, rect: rect && [rect.x, rect.y, rect.width, rect.height].map(Math.round) } : null, animations, keyframes, nodes };
}
const inPage = (fn, arg) => `(${fn.toString()})(${JSON.stringify(arg)});`;

export async function capture(url, o = {}) {
  const { openPage } = await import('./browser.mjs');
  if (!/^[a-z]+:/i.test(url)) { if (!fs.existsSync(url)) throw Error('File not found: ' + path.resolve(url)); url = (await import('node:url')).pathToFileURL(path.resolve(url)).href; }
  const out = path.resolve(o.out), [VW, VH] = String(o.viewport || '1440x900').split('x').map(Number), fps = num(o.fps, 25), duration = num(o.duration, 3000), trigger = o.trigger || 'load';
  const selector = o.selector || null, target = o.target || selector, padPx = num(o.pad, 0), rafHz = num(o['raf-hz'], 60), seed = num(o.seed, 1);
  const preRoll = trigger === 'load' ? 0 : num(o['pre-roll'], 200), waitBefore = num(o['wait-before'], 800), pathMs = num(o['path-ms'], 400);
  const sels = String(o.track ?? selector ?? '').split(',').map(s => s.trim()).filter(Boolean);
  if (['hover', 'click', 'move', 'drag'].includes(trigger) && !target) throw Error(`--trigger ${trigger} needs --target (or --selector)`);
  if (!['load', 'none', 'hover', 'leave', 'click', 'scroll', 'move', 'drag'].includes(trigger)) throw Error('Unknown --trigger ' + trigger + ': use load, none, hover, leave, click, scroll, move or drag');
  const features = [{ name: 'prefers-reduced-motion', value: o['reduced-motion'] || 'no-preference' }, ...(o['color-scheme'] ? [{ name: 'prefers-color-scheme', value: o['color-scheme'] }] : [])];
  const P = await openPage(url, VW, VH, { init: [inPage(CLOCK, { seed, rafHz }), ...(sels.length ? [inPage(TRACKER, sels)] : [])], args: ['--disable-smooth-scrolling'], features });
  try {
    const run = P.run, mouse = (type, x, y, extra = {}) => P.send('Input.dispatchMouseEvent', { type, x, y, ...extra });
    const advance = async ms => run(`__mcClock.advance(${ms})`);
    const quiet = async () => { const until = Date.now() + num(o['network-wait'], 3000); while (Date.now() < until && (P.busy() || await run('__mcClock.busy()').catch(() => 0) > 0)) await new Promise(r => setTimeout(r, 10)) };
    const settle = async ms => { for (let left = ms; left > 0; left -= 100) { await advance(Math.min(100, left)); await quiet() } };
    const pointAt = async (sel, fx, fy) => { const p = await run(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;const b=e.getBoundingClientRect();return [b.x+b.width*${fx},b.y+b.height*${fy}]})()`); if (!p) throw Error('Not on the page: ' + sel); return p };
    await quiet();
    if (trigger !== 'load') {
      await settle(waitBefore);
      if (o['pre-js']) await run(fs.existsSync(o['pre-js']) ? fs.readFileSync(o['pre-js'], 'utf8') : o['pre-js']);
      if (selector) {
        const found = await run(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)return false;${trigger === 'scroll' ? 'window.scrollTo(0,Math.max(0,scrollY+e.getBoundingClientRect().top-innerHeight-20))' : 'const b=e.getBoundingClientRect();if(b.top<0||b.bottom>innerHeight)e.scrollIntoView({block:"center"})'};return true})()`);
        if (!found) throw Error('Not on the page: ' + selector); await settle(300);
      }
      if (o['pre-hover']) { const [x, y] = await pointAt(o['pre-hover'], 0.5, 0.5); await mouse('mouseMoved', x, y); await settle(num(o['pre-hover-ms'], 1500)) }
    }
    // the trigger as input events at virtual times after t = 0, so a pointer path or a stepped scroll lands on the same frames every time
    const plan = [], hoverAt = String(o['hover-at'] || '0.5,0.5').split(',').map(Number), tick = 1000 / rafHz;
    if (trigger === 'hover') { const [x, y] = await pointAt(target, ...hoverAt); plan.push({ at: 0, go: () => mouse('mouseMoved', x, y) }) }
    if (trigger === 'leave') { const [x, y] = String(o['leave-to'] || `${VW / 2},8`).split(',').map(Number); plan.push({ at: 0, go: () => mouse('mouseMoved', x, y) }) }
    if (trigger === 'click') { const [x, y] = await pointAt(target, ...hoverAt); plan.push({ at: 0, go: async () => { await mouse('mouseMoved', x, y); await mouse('mousePressed', x, y, { button: 'left', clickCount: 1 }); await mouse('mouseReleased', x, y, { button: 'left', clickCount: 1 }) } }) }
    if (trigger === 'move' || trigger === 'drag') {
      const pts = []; for (const p of String(o.path || '0.5,0.5').split(';')) pts.push(await pointAt(target, ...p.split(',').map(Number)));
      const btn = trigger === 'drag' ? { button: 'left', buttons: 1 } : {}, steps = Math.max(1, Math.round(pathMs / tick));
      plan.push({ at: 0, go: async () => { await mouse('mouseMoved', ...pts[0]); if (trigger === 'drag') await mouse('mousePressed', ...pts[0], { button: 'left', clickCount: 1 }) } });
      for (let i = 1; i < pts.length; i++) for (let k = 1; k <= steps; k++) { const f = k / steps, [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; plan.push({ at: (i - 1) * pathMs + f * pathMs, go: () => mouse('mouseMoved', x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, btn) }) }
      if (trigger === 'drag') plan.push({ at: (pts.length - 1) * pathMs, go: () => mouse('mouseReleased', ...pts.at(-1), { button: 'left', clickCount: 1 }) });
    }
    if (trigger === 'scroll') {
      const steps = num(o['scroll-steps'], 12), ms = num(o['scroll-ms'], 600), from = await run('scrollY');
      const to = /^\d+$/.test(String(o['scroll-to'] ?? '')) ? +o['scroll-to'] : await run(`(()=>{const e=document.querySelector(${JSON.stringify(o['scroll-to'] || selector || 'body')});return e?scrollY+e.getBoundingClientRect().top-innerHeight*0.25:scrollY})()`);
      plan.push({ at: 0, go: () => mouse('mouseMoved', VW / 2, VH / 2) });
      for (let i = 0; i < steps; i++) plan.push({ at: i * ms / steps, go: () => mouse('mouseWheel', VW / 2, VH / 2, { deltaX: 0, deltaY: (to - from) / steps }) });
    }
    // the crop: the selector's box at rest (or --clip), in viewport pixels
    let clip = parseRect(o.clip);
    if (!clip && selector) { const b = await run(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)return null;const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()`); if (b) { const x = Math.max(0, Math.floor(b[0] - padPx)), y = Math.max(0, Math.floor(b[1] - padPx)); clip = { x, y, w: Math.min(VW - x, Math.ceil(b[2] + 2 * padPx)), h: Math.min(VH - y, Math.ceil(b[3] + 2 * padPx)) } } }
    if (clip && (clip.w <= 0 || clip.h <= 0)) clip = null;
    const framesDir = path.join(out, 'frames'); fs.mkdirSync(framesDir, { recursive: true }); for (const f of fs.readdirSync(framesDir)) if (/^\d+\.png$/.test(f)) fs.rmSync(path.join(framesDir, f));
    const start = await run('__mcClock.now()'), at0 = start + preRoll, frameMs = 1000 / fps, total = Math.round((preRoll + duration) / frameMs) + 1;
    plan.forEach(p => p.at += at0); plan.sort((x, y) => x.at - y.at);
    let now = start; const advanceTo = async t => { if (t > now + 1e-6) now = await advance(t - now) };
    for (let k = 0; k < total; k++) {
      const ft = start + k * frameMs;
      while (plan.length && plan[0].at <= ft) { const p = plan.shift(); await advanceTo(p.at); await p.go() }
      await advanceTo(ft); await quiet();
      const [sx, sy] = await run('[scrollX,scrollY]');
      fs.writeFileSync(path.join(framesDir, pad(k + 1) + '.png'), await P.shot(clip ? { x: clip.x + sx, y: clip.y + sy, width: clip.w, height: clip.h } : { x: sx, y: sy, width: VW, height: VH }));
    }
    for (const p of plan) { await advanceTo(p.at); await p.go() }
    const samples = sels.length ? await run('(window.__mc.running=false, window.__mc.samples)') : [];
    const inspect = await run(inPage(INSPECT, selector).replace(/;$/, ''));
    const frames = { fps, count: total, preRollMs: preRoll, triggerFrame: Math.round(preRoll / 1000 * fps), clip, viewport: [VW, VH], clock: 'virtual', seed, rafHz, note: 'frame i (1-based file name) is the page at t = (i-1)/fps s, with t = 0 at pre-roll before the trigger (virtual clock: every frame exact)' };
    fs.writeFileSync(path.join(out, 'frames.json'), JSON.stringify(frames, null, 2) + '\n');
    if (sels.length) fs.writeFileSync(path.join(out, 'track.json'), JSON.stringify({ kind: 'page-track', selectors: sels, note: 't in ms, 0 = the trigger; negative samples are before it', samples: samples.map(s => ({ ...s, t: +(s.t - at0).toFixed(1) })) }, null, 1) + '\n');
    fs.writeFileSync(path.join(out, 'inspect.json'), JSON.stringify(inspect, null, 2) + '\n');
    fs.writeFileSync(path.join(out, 'capture.json'), JSON.stringify({ url, viewport: [VW, VH], fps, trigger, target, selector, clip, duration, preRoll, waitBefore, track: sels, clock: 'virtual', seed, rafHz, capturedAt: new Date().toISOString() }, null, 2) + '\n');
    const v = ffmpeg(['-v', 'error', '-y', '-framerate', String(fps), '-i', path.join(framesDir, '%04d.png'), '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '18', path.join(out, 'video.mp4')]);
    return { out, frames: total, fps, clip, animations: inspect.animations.length, keyframes: inspect.keyframes.length, libs: inspect.libs, fonts: inspect.fonts.slice(0, 8), trackSamples: samples.length, video: v.status === 0 ? path.join(out, 'video.mp4') : null, errors: P.errors.slice(0, 3) };
  } finally { await P.close() }
}

// ---------- the command line ----------
function args(list) { const o = { _: [] }; for (let i = 0; i < list.length; i++) { const a = list[i]; if (!a.startsWith('--')) { o._.push(a); continue } const k = a.slice(2), n = list[i + 1]; if (n === undefined || (n.startsWith('--') && !/^--?\d/.test(n))) o[k] = true; else { o[k] = n; i++ } } return o }
function usage() { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1).filter(l => /^\/\/ {3}/.test(l) || /^\/\/ {8}/.test(l)).map(l => l.slice(3)).join('\n')) }
function printFit(f, what) {
  console.log(`${what}: ${f.samples} samples, ${f.start} -> ${f.end} (change ${f.change})`);
  console.log(`delay ${f.delayMs} ms, visible duration ${f.visibleDurationMs} ms, overshoot ${f.overshootPct} %`);
  console.log(`family (frames rule): ${f.family}${f.f13 != null ? ` (${Math.round(f.f13 * 100)} % of the way at a third of the time, ${Math.round(f.f23 * 100)} % at two thirds)` : ''}`);
  console.log(`best fit: ${f.verdict}`); for (const b of f.bestFits.slice(1)) console.log(`  then ${b.name} over ~${b.durationMs} ms (rmse ${b.rmse})`);
}

async function main() {
  const o = args(process.argv.slice(2)), cmd = o._[0], src = o._[1];
  const rng = { start: parseTime(o.start), end: parseTime(o.end), region: parseRect(o.region), fps: o.fps != null && o.fps !== true ? +o.fps : undefined };
  if (cmd === 'test') return selfTest();
  if (cmd === 'frames') {
    if (!src || (!o.out && !o.probe)) return usage();
    if (o.probe) return console.log(JSON.stringify(probe(src), null, 2));
    const m = extractFrames(src, o.out, { fps: o.fps, start: rng.start, end: rng.end, crop: parseRect(o.crop), width: o.width });
    return console.log(`wrote ${m.count} frames at ${m.fps} fps to ${path.resolve(o.out)} (and frames.json). Next: framestudy.mjs sheet ${o.out} --out sheet.jpg`);
  }
  if (cmd === 'sheet') { if (!src || !o.out) return usage(); const p = contactSheet(src, o.out, { fps: rng.fps, start: rng.start, end: rng.end, cols: o.cols, rows: o.rows, width: o.width }); return console.log(`wrote ${p.length} sheet${p.length === 1 ? '' : 's'}:\n` + p.join('\n') + '\nRead every sheet, row by row: the first frame each element moves and the frame it rests.') }
  if (cmd === 'track') {
    if (!src || !o.out) return usage();
    const T = track(src, { ...rng, bg: o.bg, threshold: o.threshold, width: o.width }); fs.writeFileSync(o.out, JSON.stringify(T, null, 1) + '\n');
    const seen = T.samples.filter(s => s.area > 0).length;
    return console.log(`wrote ${o.out}: ${T.samples.length} frames at ${T.fps} fps, something against the background in ${seen}. Next: framestudy.mjs ease --track ${o.out} --prop cx`);
  }
  if (cmd === 'capture') {
    if (!src || !o.out) return usage();
    const r = await capture(src, o);
    console.log(`wrote ${r.frames} frames at ${r.fps} fps to ${path.join(r.out, 'frames')}, inspect.json (${r.animations} animations, ${r.keyframes} @keyframes${r.libs.length ? ', ' + r.libs.join(', ') : ''})${r.trackSamples ? ', track.json (' + r.trackSamples + ' samples)' : ''}${r.video ? ', video.mp4' : ''}.`);
    if (r.errors.length) console.log('The page reported errors (not ours): ' + r.errors.join(' | '));
    return console.log('Next: framestudy.mjs sheet ' + path.join(o.out, 'frames') + ' --out ' + path.join(o.out, 'sheet.jpg') + ', then framestudy.mjs spec ' + path.join(o.out, 'spec.md') + ' --from ' + o.out);
  }
  if (cmd === 'ease') {
    let series, origin, other;
    if (o.series) { series = JSON.parse(o.series); origin = series[0][0] }
    else if (o.track) ({ series, origin } = seriesFromTrack(readJson(o.track), o.selector, o.prop || 'cx'));
    else return usage();
    const lo = num(o['from-ms'], -Infinity), hi = num(o['to-ms'], Infinity); series = series.filter(([t]) => t >= lo && t <= hi);
    const f = fit(series, origin);
    if (o['compare-track']) { other = seriesFromTrack(readJson(o['compare-track']), o['compare-selector'] || o.selector, o.prop || 'cx').series; f.compare = compareSeries(series, other) }
    if (o.json) return console.log(JSON.stringify(f, null, 2));
    printFit(f, o.prop || 'cx');
    if (f.compare) console.log(`against ${o['compare-track']}: mean difference ${f.compare.meanAbsDiff}, worst ${f.compare.maxAbsDiff} (${Math.round(f.compare.meanAbsDiff / Math.max(1e-9, Math.abs(f.change)) * 100)} % of the travel; under 5 % passes)`);
    return;
  }
  if (cmd === 'activity') {
    if (!src) return usage();
    const V = decode(src, rng), act = activity(V), w = motionWindow(act, V.fps), sh = activityShape(act, w);
    if (!o.quiet) for (let i = 0; i < act.length; i++) console.log(`${String(i).padStart(5)} ${(V.start + i / V.fps).toFixed(2).padStart(7)}  ${bar(act[i])}`);
    console.log(w.first < 0 ? 'Nothing changes: a still.' : `Motion: frames ${w.first}-${w.last}, starts ${(V.start + w.startS).toFixed(2)} s, lasts ${w.durationS.toFixed(2)} s (visible), busiest at frame ${w.peak}. Easing by the frames rule: ${sh.family}${sh.f13 != null ? ` (${Math.round(sh.f13 * 100)} % of the change by a third of the time, ${Math.round(sh.f23 * 100)} % by two thirds)` : ''}.`);
    return;
  }
  if (cmd === 'compare') {
    const reb = o._[2]; if (!src || !reb) return usage();
    const r = compare(src, reb, { ...rng, offset: o.offset != null && o.offset !== true ? +o.offset : undefined, maxShift: o['max-shift'], motionThreshold: o['motion-threshold'], pixel: o.pixel && o.pixel !== true ? +o.pixel : undefined });
    const md = compareReport(r, path.basename(src), path.basename(reb));
    if (o.out) { fs.mkdirSync(o.out, { recursive: true }); fs.writeFileSync(path.join(o.out, 'report.md'), md + '\n'); fs.writeFileSync(path.join(o.out, 'report.json'), JSON.stringify(r, null, 1) + '\n') }
    console.log(o.quiet ? md.split('\n## Activity')[0] : md);
    if (o.sheet) { const p = compareSheet(src, reb, o.sheet, { offset: r.offset, every: num(o.every, 2), fps: rng.fps }); console.log(`\nCompare sheets (reference | rebuild | difference, lined up by the offset):\n${p.join('\n')}`) }
    process.exitCode = r.ok ? 0 : 2; return;
  }
  if (cmd === 'spec') {
    if (!src) return usage();
    if (fs.existsSync(src) && !o.force) throw Error(src + ' exists. It may hold rows read by hand: add --force to write it again.');
    fs.writeFileSync(src, specFrom(o.from, { ...rng, out: src, target: o.target, destination: o.destination, fidelity: o.fidelity, name: o.name }));
    return console.log(`wrote ${src}. Fill every "?" from the sheets before any rebuild; each row becomes a check.`);
  }
  usage(); if (cmd) process.exitCode = 1;
}

// ---------- self-test: a box that eases in, read back to the frame ----------
async function selfTest() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'framestudy-')), ok = (c, t) => { if (!c) { console.error('FAIL ' + t); process.exitCode = 1; throw Error('framestudy self-test failed: ' + t) } };
  try {
    // 320x180 at 25 fps for 2.5 s; a white 40 px box slides 240 px from t = 0.5 s for 1 s
    const make = (f, curve, delay = 0.5) => { const p = `clip((t-${delay})/1\\,0\\,1)`, x = curve === 'out' ? `20+240*(1-pow(1-${p}\\,3))` : `20+240*pow(${p}\\,3)`; const r = ffmpeg(['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=black:s=320x180:r=25:d=2.5', '-f', 'lavfi', '-i', 'color=c=white:s=40x40:r=25:d=2.5', '-filter_complex', `[0][1]overlay=x='${x}':y=70:shortest=1,format=yuv420p`, '-c:v', 'libx264', '-crf', '12', path.join(tmp, f)]); ok(r.status === 0, 'ffmpeg made the test clip ' + f + ': ' + String(r.stderr).slice(-200)) };
    make('ref.mp4', 'out'); make('late.mp4', 'out', 0.62); make('in.mp4', 'in');
    const P = probe(path.join(tmp, 'ref.mp4')); ok(P.fps === 25 && P.width === 320, 'probe reads 25 fps and 320 px');
    const m = extractFrames(path.join(tmp, 'ref.mp4'), path.join(tmp, 'frames'), { fps: 10, start: 0.5, end: 1.5 }); ok(m.count >= 9 && m.count <= 11 && fs.existsSync(path.join(tmp, 'frames', 'frames.json')), 'frames: 10 a second over 1 s (' + m.count + ')');
    const sh = contactSheet(path.join(tmp, 'frames'), path.join(tmp, 'sheet.jpg')); ok(sh.length >= 1 && fs.statSync(sh[0]).size > 1000, 'a labelled sheet of the frames');
    const V = decode(path.join(tmp, 'ref.mp4')), act = activity(V), w = motionWindow(act, V.fps), s1 = activityShape(act, w);
    ok(Math.abs(w.startS - 0.5) <= 0.04, `activity: the move starts at 0.5 s (read ${w.startS})`); ok(s1.family === 'ease-out', 'activity: an ease-out reads ease-out (read ' + s1.family + ')');
    const Vi = decode(path.join(tmp, 'in.mp4')), ai = activity(Vi), si = activityShape(ai, motionWindow(ai, Vi.fps)); ok(si.family === 'ease-in', 'activity: an ease-in reads ease-in (read ' + si.family + ')');
    const T = track(path.join(tmp, 'ref.mp4')), { series, origin } = seriesFromTrack(T, null, 'cx'), f = fit(series, origin);
    ok(Math.abs(series[0][1] - 40) < 2 && Math.abs(series.at(-1)[1] - 280) < 2, `track: the box centre goes 40 -> 280 px (read ${series[0][1]} -> ${series.at(-1)[1]})`);
    ok(Math.abs(f.delayMs - 500) <= 40, 'ease: delay 500 ms (read ' + f.delayMs + ')'); ok(f.family === 'ease-out', 'ease: family ease-out (read ' + f.family + ')');
    ok(/Out/.test(f.bestFits[0].name) && Math.abs(f.bestFits[0].durationMs - 1000) <= 100, `ease: an ease-out curve over about 1000 ms is the best fit (read ${f.bestFits[0].name} over ${f.bestFits[0].durationMs} ms)`);
    const same = compare(path.join(tmp, 'ref.mp4'), path.join(tmp, 'ref.mp4')); ok(same.ok && same.offset === 0, 'compare: a clip matches itself');
    const late = compare(path.join(tmp, 'ref.mp4'), path.join(tmp, 'late.mp4')); ok(!late.ok && late.offset === 3 && Math.abs(late.timing.startS - 0.12) < 0.001, `compare: a rebuild 3 frames late is refused with offset +3 frames, +0.12 s (read ${late.offset}, ${late.timing.startS})`);
    ok(late.meanMismatch < 0.01, 'compare: once lined up, the late rebuild matches frame by frame');
    const wrong = compare(path.join(tmp, 'ref.mp4'), path.join(tmp, 'in.mp4')); ok(!wrong.ok && !wrong.pass.easing && wrong.diverge.length > 0, 'compare: an ease-in rebuild of an ease-out is refused and the frames where they diverge are named');
    const cs = compareSheet(path.join(tmp, 'ref.mp4'), path.join(tmp, 'late.mp4'), path.join(tmp, 'cmp.jpg'), { offset: 3, every: 4 }); ok(cs.length >= 1, 'compare sheet: reference, rebuild and difference');
    const spec = specFrom(path.join(tmp, 'ref.mp4'), { out: path.join(tmp, 'spec.md') }); ok(/\| 1 \| \? \(what moves against the ground\) \| centre x \(px\) \| 40(\.\d+)? -> 280/.test(spec) && /ease-out/.test(spec) && /## Structure \(static\)/.test(spec) && /Pattern: \?/.test(spec), 'spec: the template with a measured row');
    const { findBrowser } = await import('./browser.mjs');
    if (!findBrowser()) console.log('capture skipped: no Chrome, Edge or Chromium on this machine');
    else { // a page whose box slides 200 px over 600 ms after 200 ms, easeOutCubic
      const page = path.join(tmp, 'page.html');
      fs.writeFileSync(page, '<!doctype html><style>body{margin:0;background:#111}#box{position:absolute;left:20px;top:40px;width:60px;height:60px;background:#fc0;animation:slide 600ms cubic-bezier(0.33,1,0.68,1) 200ms both}@keyframes slide{from{transform:translateX(0)}to{transform:translateX(200px)}}</style><div id="stage" style="position:relative;width:320px;height:140px"><div id="box"></div></div>');
      const r = await capture(page, { out: path.join(tmp, 'cap'), selector: '#stage', track: '#box', duration: 1000, fps: 25, viewport: '400x200' });
      const ins = readJson(path.join(tmp, 'cap', 'inspect.json')), an = ins.animations.find(a => a.name === 'slide');
      ok(an && an.timing.duration === 600 && an.timing.delay === 200, 'capture: inspect.json has the declared 600 ms animation after 200 ms');
      ok(r.frames === 26 && fs.existsSync(path.join(tmp, 'cap', 'frames', '0026.png')), 'capture: 26 frames for 1 s at 25 fps');
      const ct = seriesFromTrack(readJson(path.join(tmp, 'cap', 'track.json')), '#box', 'translateX'), cf = fit(ct.series.filter(([t]) => t >= 0), ct.origin);
      ok(Math.abs(cf.delayMs - 200) <= 20 && cf.family === 'ease-out' && Math.abs(cf.bestFits[0].durationMs - 600) <= 60, `capture: the track reads 200 ms delay, ease-out, about 600 ms (read ${cf.delayMs}, ${cf.family}, ${cf.bestFits[0].durationMs})`);
      const ca = decode(path.join(tmp, 'cap')), cw = motionWindow(activity(ca), ca.fps); ok(Math.abs(cw.startS - 0.2) <= 0.04, 'capture: the frames show the move starting at 0.2 s (read ' + cw.startS + ')');
    }
    console.log('framestudy self-test: ok');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
}

if ((() => { try { return fs.realpathSync(path.resolve(process.argv[1] || '')) === fs.realpathSync(fileURLToPath(import.meta.url)) } catch { return false } })()) await main();
