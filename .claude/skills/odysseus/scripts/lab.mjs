#!/usr/bin/env node
// The Lab ("professor mode"): one spectacular reference taken apart like a scientist would (guides/lab.md). Observe with
// measures, never from memory; hypothesise with evidence (DATA or GUESS on every claim); experiment against the reference
// with stated tolerances; exceed it; plan the road; learn into Megamind through its tray (nothing is remembered before the
// watchdog's yes). Web pages, site animations and one element copied exactly go to framestudy.mjs instead.
//   node scripts/lab.mjs <link|video|image|folder of frames> [--from s --to s] [--out folder] [--fps 30] [--text-fps 2] [--project <folder>]
//        observe + hypothesise: lab/measures.json, motion.json, motion.png and LAB.md in the out folder (default <name>-lab)
//   node scripts/lab.mjs test <lab folder> <shot n> <our attempt.mp4>   every measure beside the reference: gap, pass or MISS (exit 2)
//   node scripts/lab.mjs better <lab folder> [--pick "2.hits=better,all=match"]   match and better targets; the maker picks per measure
//   node scripts/lab.mjs plan <lab folder> [--project <folder>]   PLAN.md: the pilot (hardest shot) first, the road, tools, prices (never spent)
//   node scripts/lab.mjs test-self
// Reuses brain.mjs study (shots, cuts, words, palette), pathcheck.mjs --trace (camera path, sub-pixel), ocr.mjs (words on
// screen), toolbox.mjs pick (the installed tool), spend.mjs --price (what a paid tool really cost) and Megamind (recall, tray).
import './oops.js'; // plain-English errors, --brain <folder>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DEPTS, scanSkills } from './toolbox.mjs';

// Tolerances: what a viewer notices. "compare" = the same tolerance brain.mjs compare (study.js) uses; the rest are new, here.
const TOL = [
  ['class', 'motion class', 'the same class', 'new'],
  ['speed', 'camera speed (px a frame)', 'within 25 % or 0.5 px', 'new'],
  ['dir', 'direction of the move (degrees)', 'within 25 degrees while both move', 'new'],
  ['flags', 'one-frame path breaks (pathcheck)', 'no more than the reference', 'pathcheck (0.35 px or 10 % of the speed)'],
  ['length', 'shot length (s)', 'within 15 % or 2 frames', 'compare (length 15 %)'],
  ['contrast', 'contrast (luma spread, 0-128)', 'within 15 % or 4', 'new'],
  ['sat', 'colour strength (0-255)', 'within 15 % or 8', 'new'],
  ['black', 'black point (1st percentile, 0-255)', 'within 8 levels', 'new'],
  ['white', 'white point (99th percentile, 0-255)', 'within 8 levels', 'new'],
  ['grain', 'grain (median fine noise, levels)', 'within 35 % or 0.6', 'new'],
  ['vignette', 'vignette (corners / centre brightness)', 'within 0.06', 'new'],
  ['dof', 'depth of field (centre / edge sharpness)', 'within 35 % or 0.3', 'new'],
  ['key', 'key light side (brightest side)', 'the same side', 'new'],
  ['palette', 'palette distance (0 = same)', 'at most 60', 'compare (palette 60)'],
  ['hits', 'sound hit offset to its cut (ms)', 'each within 1 frame', 'new'],
  ['text', 'text size (% of height) and place', 'size within 20 %, centre within 5 % of the frame', 'new'],
];
const NEAR = {
  class: (r, m) => r === m, speed: (r, m) => Math.abs(m - r) <= Math.max(0.5, r * 0.25), dir: (r, m) => r == null || m == null || Math.abs(((m - r + 540) % 360) - 180) <= 25,
  length: (r, m, fps) => Math.abs(m - r) <= Math.max(r * 0.15, 2 / fps), contrast: (r, m) => Math.abs(m - r) <= Math.max(4, r * 0.15), sat: (r, m) => Math.abs(m - r) <= Math.max(8, r * 0.15),
  black: (r, m) => Math.abs(m - r) <= 8, white: (r, m) => Math.abs(m - r) <= 8, grain: (r, m) => Math.abs(m - r) <= Math.max(0.6, r * 0.35), vignette: (r, m) => Math.abs(m - r) <= 0.06,
  dof: (r, m) => Math.abs(m - r) <= Math.max(0.3, r * 0.35), key: (r, m) => r === m, palette: (r, m) => m <= 60,
};
const CLASSES = ['hold', 'linear', 'ease-in', 'ease-out', 'ease-in-out', 'overshoot-spring', 'shake'];
const PAID = /kling|seedance|veo|runway|magnific|higgsfield|\bwan\b|sora|hailuo|minimax|luma|pika|midjourney|flow|grok|elevenlabs|fish/i;

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
const str = k => (o[k] && o[k] !== true ? String(o[k]) : ''), say = (...l) => console.log(l.join('\n')), fail = m => { console.error(m); process.exit(1); };
const node = (script, args) => spawnSync(process.execPath, [path.join(here, script), ...args], { encoding: 'utf8', maxBuffer: 1 << 28, env: process.env, windowsHide: true });
const ff = args => spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-v', 'error', ...args], { maxBuffer: 1 << 30, windowsHide: true });
const r1 = (x, k = 1) => x == null || !Number.isFinite(x) ? null : +x.toFixed(k), mean = a => a.length ? a.reduce((p, x) => p + x, 0) / a.length : 0;
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[s.length >> 1] : (s[(s.length >> 1) - 1] + s[s.length >> 1]) / 2) : 0; };
const rd = f => JSON.parse(fs.readFileSync(f, 'utf8')), wr = (f, j) => fs.writeFileSync(f, JSON.stringify(j, null, 1) + '\n');

// ---------------------------------------------------------------- measures (each used on the reference and on our attempt)
function probe(f) {
  const j = JSON.parse(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height,r_frame_rate:format=duration', '-of', 'json', f], { encoding: 'utf8' }).stdout || '{}');
  const v = (j.streams || []).find(s => s.codec_type === 'video'); if (!v) fail('ffprobe could not read ' + f + ' (node scripts/doctor.mjs says if ffmpeg is installed)');
  const [a, b] = String(v.r_frame_rate || '30/1').split('/').map(Number);
  return { w: v.width, h: v.height, fps: +(a / (b || 1)).toFixed(3) || 30, seconds: +(j.format || {}).duration || 0, audio: (j.streams || []).some(s => s.codec_type === 'audio') };
}
// the camera path, per frame, from pathcheck.mjs --trace (Lucas-Kanade x, y, zoom in px of the full frame, to a tenth of a pixel)
function cameraPath(video, P) {
  const r = node('pathcheck.mjs', [video, '--trace', '--fps', String(P.fps)]), V = [], flags = [];
  for (const l of (r.stdout || '').split(/\r?\n/)) {
    let m = l.match(/^trace ([\d.]+) change [\d.]+ (?:x y zoom (\S+) (\S+) (\S+)|(cut))/); if (m) { V[Math.round(+m[1] * P.fps)] = m[5] ? 'cut' : { x: +m[2], y: +m[3], z: +m[4] }; continue; }
    if ((m = l.match(/^(STOP|JUMP|KICK)\s+([\d.]+) s: ([\d.]+) px/))) flags.push({ kind: m[1], t: +m[2], px: +m[3] });
  }
  if (!V.length) fail('pathcheck.mjs could not read the camera path of ' + video + ': ' + (r.stderr || r.stdout || '').slice(-300));
  return { V, flags };
}
// one shot's move: hold, linear, ease-in, ease-out, ease-in-out, overshoot-spring or shake, from the numbers
function classify(vs) {
  const ok = vs.filter(v => v && v !== 'cut'); if (ok.length < 4) return { class: 'hold', frames: ok.length, note: 'too few frames to read a move', mean: 0, peak: 0 };
  const sp = ok.map(v => Math.hypot(v.x, v.y, v.z)), mx = mean(ok.map(v => v.x)), my = mean(ok.map(v => v.y)), mz = mean(ok.map(v => v.z)), net = Math.hypot(mx, my, mz), avg = mean(sp);
  const base = { frames: ok.length, mean: r1(avg, 2), peak: r1(Math.max(...sp), 2) };
  if (median(sp) < 0.15 && Math.max(...sp) < 0.8) return { class: 'hold', ...base, dir: null, dirName: 'none' };
  const u = net ? [mx / net, my / net, mz / net] : [1, 0, 0], along = ok.map(v => v.x * u[0] + v.y * u[1] + v.z * u[2]);
  let rev = 0; for (let i = 1; i < ok.length; i++) if (ok[i].x * ok[i - 1].x + ok[i].y * ok[i - 1].y + ok[i].z * ok[i - 1].z < 0) rev++;
  const revs = rev / (ok.length - 1), straight = net / (avg || 1), sm = sp.map((_, i) => median(sp.slice(Math.max(0, i - 1), i + 2)));
  const jitter = mean(sp.map((s, i) => Math.abs(s - sm[i]))) / (avg || 1), cv = Math.sqrt(mean(sp.map(s => (s - avg) ** 2))) / (avg || 1);
  const third = k => mean(along.slice(Math.floor(k * along.length / 3), Math.floor((k + 1) * along.length / 3)).map(Math.abs)), T = [third(0), third(1), third(2)];
  // the camera goes the other way to the picture: content moving left is a pan right; content growing is a push in
  const cam = [-mx, -my], dir = Math.abs(mz) > Math.hypot(mx, my) ? null : r1((Math.atan2(cam[1], cam[0]) * 180 / Math.PI + 360) % 360, 0);
  const dirName = dir == null ? (mz > 0 ? 'push in' : 'pull out') : ['right', 'down', 'left', 'up'][Math.round(dir / 90) % 4];
  const res = { ...base, dir, dirName, zoom: r1(mz, 2), cv: r1(cv, 2), reversals: r1(revs, 2), straight: r1(straight, 2), jitter: r1(jitter, 2), thirds: T.map(x => r1(x, 2)) };
  if (straight < 0.35 && revs > 0.2) return { class: 'shake', ...res };
  const pk = along.indexOf(Math.max(...along)), top = along[pk], back = along.slice(pk).filter(a => a < -0.1 * top).length;
  if (back >= 2 && pk < along.length * 0.85 && top > 0.5) return { class: 'overshoot-spring', ...res, overshoot: r1(-Math.min(...along.slice(pk)) / top, 2) };
  if (cv < 0.2) return { class: 'linear', ...res };
  if (T[0] < 0.6 * T[1] && T[2] < 0.6 * T[1]) return { class: 'ease-in-out', ...res };
  if (T[0] < 0.6 * T[2] && T[0] <= T[1]) return { class: 'ease-in', ...res };
  if (T[2] < 0.6 * T[0] && T[2] <= T[1]) return { class: 'ease-out', ...res };
  return { class: revs > 0.25 ? 'shake' : 'linear', ...res, note: `uneven speed (varies ${Math.round(cv * 100)} % frame to frame)` };
}
// layers: a designed frame (a flat page, a card sliding in, captions) is not one camera. Split the shot into a static background and
// moving or changing regions (bands of pixels that change across the shot), block-match each region frame to frame on its own texture
// (flat background ignored), and call it a CAMERA move only when most of the frame changes together. A shot can switch between a
// designed page and a full-frame picture (a card that grows to fill the frame, a cut the study missed): each phase is read on its own.
const gradAt = (f, i, W, H) => { const x = i % W, y = (i / W) | 0; return x > 0 && y > 0 && x < W - 1 && y < H - 1 ? Math.abs(f[i + 1] - f[i - 1]) + Math.abs(f[i + W] - f[i - W]) : 0; };
function pageShare(f, W, H) {   // the share of the frame that is one flat colour (a designed page), not a photographed scene
  const h = new Uint32Array(256); for (const v of f) h[v]++; let mo = 0; for (let v = 1; v < 256; v++) if (h[v] > h[mo]) mo = v;
  let c = 0; for (let i = 0; i < f.length; i += 2) if (Math.abs(f[i] - mo) <= 6 && gradAt(f, i, W, H) < 4) c++; return c / (f.length / 2);
}
export function layers(video, s, P) {
  const W = 160, H = Math.max(2, Math.round(W * P.h / P.w / 2) * 2), n = W * H, sc = P.w / W, dur = s.end - s.start, fps = P.fps || 30;
  if (!(dur > 0.2)) return null;
  const Bf = ff(['-ss', String(s.start), '-t', String(dur), '-i', video, '-vf', `scale=${W}:${H}:flags=area,format=gray`, '-f', 'rawvideo', '-']).stdout, F = [];
  for (let o = 0; Bf && o + n <= Bf.length; o += n) F.push(Bf.subarray(o, o + n));
  if (F.length < 4) return null;
  const pg = F.map(f => pageShare(f, W, H) > 0.3), runs = [];
  pg.forEach((p, k) => { const r = runs[runs.length - 1]; if (r && r.page === p) r.b = k; else runs.push({ page: p, a: k, b: k }); });
  for (let i = 0; i < runs.length; i++) if (runs.length > 1 && runs[i].b - runs[i].a < 5) { const into = runs[i - 1] || runs[i + 1]; into.a = Math.min(into.a, runs[i].a); into.b = Math.max(into.b, runs[i].b); runs.splice(i, 1); i = -1; }
  const phases = runs.map(r => { const t0 = r1(s.start + r.a / fps, 2), t1 = r1(s.start + (r.b + 1) / fps, 2);
    if (!r.page) return { t0, t1, kind: 'picture' };
    const ph = phase(F.slice(r.a, r.b + 1), W, H, sc), nf = f => 1 - pageShare(f, W, H), g0 = nf(F[r.a]), g1 = nf(F[r.b]);
    const scaling = g0 > 0.02 && g1 > 0.02 && (g1 / g0 > 1.15 || g0 / g1 > 1.15);   // a big region that grows or shrinks is scaling, not sliding
    if (scaling) for (const q of ph.regions || []) if (q.moves && q.box.h > 40) { q.moves = false; q.scales = true; q.desc = q.desc.replace(/: .*$/, ': scales with the zoom transition'); }
    return { t0, t1, kind: ph.camera ? 'picture' : 'layout', ...ph, grow: g0 > 0.02 && g1 > 0.02 && (g1 / g0 > 1.15 || g0 / g1 > 1.15) ? [r1(g0 * 100, 0), r1(g1 * 100, 0)] : null }; });
  const lay = phases.filter(p => p.kind === 'layout'), main = lay.sort((a, b) => (b.t1 - b.t0) - (a.t1 - a.t0))[0];
  return { camera: !lay.length, designed: lay.some(p => p.designed), background: main ? main.background : null, regions: main ? main.regions : [], phases };
}
function phase(F, W, H, sc) {
  const n = W * H, grad = (f, i) => gradAt(f, i, W, H);
  const lo = new Uint8Array(n).fill(255), hi = new Uint8Array(n), last = F[F.length - 1];
  for (const f of F) for (let i = 0; i < n; i++) { if (f[i] < lo[i]) lo[i] = f[i]; if (f[i] > hi[i]) hi[i] = f[i]; }
  let stat = 0, flatStat = 0, chg = 0; for (let i = 0; i < n; i++) { const r = hi[i] - lo[i]; if (r < 8) { stat++; if (grad(last, i) < 6) flatStat++; } else if (r >= 16) chg++; }
  const background = { static: r1(stat / n * 100, 0), flat: r1(flatStat / n * 100, 0), changing: r1(chg / n * 100, 0) };
  const designed = stat / n > 0.35 && flatStat / Math.max(1, stat) > 0.7 && chg / n < 0.6;
  if (chg / n >= 0.6) return { camera: true, designed: false, background, regions: [] };
  // bands of rows where enough pixels change, then each band's column extent
  const act = []; for (let y = 0; y < H; y++) { let c = 0; for (let x = 0; x < W; x++) if (hi[y * W + x] - lo[y * W + x] >= 16) c++; act.push(c / W > 0.04); }
  const bands = []; for (let y = 0; y < H; y++) if (act[y]) { const b = bands[bands.length - 1]; if (b && y - b[1] <= 3) b[1] = y; else bands.push([y, y]); }
  const regions = [];
  for (const [y0, y1] of bands.filter(b => b[1] - b[0] >= 2)) {
    let x0 = W, x1 = -1; for (let x = 0; x < W; x++) { let c = 0; for (let y = y0; y <= y1; y++) if (hi[y * W + x] - lo[y * W + x] >= 16) c++; if (c >= Math.max(1, (y1 - y0 + 1) * 0.1)) { x0 = Math.min(x0, x); x1 = x; } }
    if (x1 < x0) continue;
    const R = 12, vs = [];
    for (let k = 1; k < F.length; k++) {   // the region's own texture in the frame before, found again in this frame (SAD over a +-12 px search)
      const a = F[k - 1], b = F[k], pts = [];
      for (let y = Math.max(1, y0); y <= Math.min(H - 2, y1); y++) for (let x = Math.max(1, x0); x <= Math.min(W - 2, x1); x++) if (grad(a, y * W + x) > 20) pts.push(y * W + x);
      if (pts.length < 12) { vs.push({ x: 0, y: 0, z: 0 }); continue; }
      const step = Math.max(1, Math.floor(pts.length / 400)), P2 = pts.filter((_, i) => i % step === 0);
      const cost = (dx, dy) => { let c = 0, m = 0; for (const i of P2) { const x = i % W + dx, y = ((i / W) | 0) + dy; if (x < 0 || y < 0 || x >= W || y >= H) continue; c += Math.abs(a[i] - b[y * W + x]); m++; } return m ? c / m : 1e9; };
      let best = [0, 0], bc = cost(0, 0); const c0 = bc;
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const c = cost(dx, dy); if (c < bc) { bc = c; best = [dx, dy]; } }
      vs.push(c0 <= bc * 1.15 + 1 ? { x: 0, y: 0, z: 0 } : { x: best[0] * sc, y: best[1] * sc, z: 0 });
    }
    const m = classify(vs), sx = vs.reduce((p, v) => p + v.x, 0), sy = vs.reduce((p, v) => p + v.y, 0), moves = Math.hypot(sx, sy) > 2 * sc && m.class !== 'hold';
    const way = Math.abs(sx) >= Math.abs(sy) ? (sx < 0 ? 'left' : 'right') : (sy < 0 ? 'up' : 'down'), from = { left: 'the right', right: 'the left', up: 'below', down: 'above' }[way];
    const box = { x: r1(x0 / W * 100, 0), w: r1((x1 - x0 + 1) / W * 100, 0), y: r1(y0 / H * 100, 0), h: r1((y1 - y0 + 1) / H * 100, 0) };
    const desc = moves ? `${m.class === 'overshoot-spring' ? 'overshoot-spring' : m.class} move ${way} (in from ${from})${m.overshoot ? `, overshoot ${Math.round(m.overshoot * 100)} %` : ''}, ${r1(Math.hypot(sx, sy), 0)} px in all` : 'changes in place (a cut, fade or swap: text or a pictogram)';
    regions.push({ box, moves, way: moves ? way : null, motion: { class: moves ? m.class : 'hold', mean: m.mean, peak: m.peak, overshoot: m.overshoot ?? null, thirds: m.thirds ?? null }, desc: `region at ${box.y}-${r1(box.y + box.h, 0)} % height, ${box.x}-${r1(box.x + box.w, 0)} % width: ${desc}` });
  }
  return { camera: false, designed, background, regions };
}
// the picture of one frame: contrast, colour strength, black and white points, grain, vignette, sharpness centre vs edge, key side, palette
export function picture(video, t, P) {
  const W = 320, H = Math.max(2, Math.round(W * P.h / P.w / 2) * 2), n = W * H;
  const B = ff(['-ss', String(Math.max(0, t)), '-i', video, '-frames:v', '1', '-vf', `scale=${W}:${H}:flags=area,format=rgb24`, '-f', 'rawvideo', '-']).stdout;
  if (!B || B.length < n * 3) return null;
  const Y = new Float64Array(n); let sat = 0;
  for (let i = 0; i < n; i++) { const r = B[3 * i], g = B[3 * i + 1], b = B[3 * i + 2]; Y[i] = 0.299 * r + 0.587 * g + 0.114 * b; sat += Math.max(r, g, b) - Math.min(r, g, b); }
  const s = Float64Array.from(Y).sort(), avg = mean(Y), at = (x, y) => Y[y * W + x];
  const ring = [], mid = []; let lap = 0, lapE = 0, nc = 0, ne = 0, L = 0, R = 0, T = 0, Bo = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const v = at(x, y), rr = Math.hypot((x - W / 2) / (W / 2), (y - H / 2) / (H / 2)) / Math.SQRT2, l = Math.abs(4 * v - at(x - 1, y) - at(x + 1, y) - at(x, y - 1) - at(x, y + 1));
    if (rr > 0.85) ring.push(v); else if (rr < 0.35) mid.push(v);
    if (Math.abs(x - W / 2) < W / 6 && Math.abs(y - H / 2) < H / 6) { lap += l; nc++; } else if (Math.abs(x - W / 2) > W * 0.3 || Math.abs(y - H / 2) > H * 0.3) { lapE += l; ne++; }
    if (x < W / 2) L += v; else R += v; if (y < H / 2) T += v; else Bo += v;
  }
  const half = n / 2, sides = { left: L / half, right: R / half, top: T / half, bottom: Bo / half }, best = Object.entries(sides).sort((a, b) => b[1] - a[1])[0];
  // grain: the median of what a 3x3 blur takes out, on a full-size centre crop (scaling down would hide it)
  const C = Math.min(256, P.w, P.h) & ~1, G = ff(['-ss', String(Math.max(0, t)), '-i', video, '-frames:v', '1', '-vf', `crop=${C}:${C},format=gray`, '-f', 'rawvideo', '-']).stdout;
  const gr = []; if (G && G.length >= C * C) for (let y = 1; y < C - 1; y += 2) for (let x = 1; x < C - 1; x += 2) { let b = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) b += G[(y + j) * C + x + i]; gr.push(Math.abs(G[y * C + x] - b / 9)); }
  return { contrast: r1(Math.sqrt(mean(Array.from(Y, v => (v - avg) ** 2)))), sat: r1(sat / n), black: r1(s[Math.floor(n * 0.01)]), white: r1(s[Math.floor(n * 0.99)]), bright: r1(avg),
    grain: r1(median(gr), 2), vignette: mean(mid) > 5 ? r1(mean(ring) / mean(mid), 2) : null, dof: ne && lapE ? r1((lap / nc) / (lapE / ne), 2) : null,
    key: best[1] - Math.min(...Object.values(sides)) > avg * 0.06 ? best[0] : 'even', palette: palette(B, n) };
}
// the five colours of a frame by share: k-means from luma quantiles (the same frame always gives the same five)
function palette(B, n) {
  const px = []; for (let i = 0; i < n; i += 3) px.push([B[3 * i], B[3 * i + 1], B[3 * i + 2]]);
  px.sort((a, b) => (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2]));
  let c = [0, 1, 2, 3, 4].map(k => [...px[Math.floor((k + 0.5) * px.length / 5)]]), lab = new Array(px.length).fill(0);
  for (let it = 0; it < 8; it++) {
    const acc = c.map(() => [0, 0, 0, 0]);
    px.forEach((p, i) => { let bi = 0, bd = 1e9; c.forEach((q, k) => { const dd = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (dd < bd) { bd = dd; bi = k; } }); lab[i] = bi; acc[bi][0] += p[0]; acc[bi][1] += p[1]; acc[bi][2] += p[2]; acc[bi][3]++; });
    c = c.map((q, k) => acc[k][3] ? acc[k].slice(0, 3).map(v => v / acc[k][3]) : q);
  }
  const share = c.map((_, k) => lab.filter(x => x === k).length / px.length);
  return c.map((q, k) => ({ hex: '#' + q.map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase(), share: r1(share[k], 2) })).sort((a, b) => b.share - a.share);
}
const hexDist = (p, q) => { const a = parseInt(p.slice(1), 16), b = parseInt(q.slice(1), 16); return Math.hypot((a >> 16) - (b >> 16), (a >> 8 & 255) - (b >> 8 & 255), (a & 255) - (b & 255)); };
const palDist = (A, B2) => A && B2 && A.length && B2.length ? Math.round(mean(A.map(c => Math.min(...B2.map(m => hexDist(c.hex, m.hex)))))) : null;
// sound onsets to the sample (5 ms windows, then the first sample over the floor), each classified and timed against its cut
function onsets(video, words, cuts, fps) {
  const SR = 16000, WIN = 80, pcm = af => { const b = ff(['-i', video, '-vn', '-ac', '1', '-ar', String(SR), ...(af ? ['-af', af] : []), '-f', 's16le', '-']).stdout || Buffer.alloc(0); const a = new Int16Array(b.length >> 1); for (let i = 0; i < a.length; i++) a[i] = b.readInt16LE(2 * i); return a; };
  const X = pcm(''), HP = pcm('highpass=f=4000,highpass=f=4000'), nW = Math.floor(X.length / WIN); if (nW < 20) return [];
  const lvl = A => { const R = new Float64Array(nW); for (let w = 0; w < nW; w++) { let s = 0; for (let i = w * WIN; i < (w + 1) * WIN; i++) s += A[i] * A[i]; R[w] = s ? 10 * Math.log10(s / WIN / 32768 / 32768) : -120; } return R; };
  const R = lvl(X), Hf = lvl(HP), Lm = R.map((_, i) => mean(Array.from(R.slice(Math.max(0, i - 4), i + 5)))), out = [];
  const add = (w, slow) => {
    if (out.some(x => Math.abs(x.w - w) < 30)) return;   // one onset per 150 ms
    let t = w * WIN / SR;
    if (!slow) { const floor = Math.pow(10, Math.min(...R.slice(Math.max(0, w - 10), w)) / 20) * 32768, thr = Math.max(40, 4 * floor); for (let i = Math.max(0, (w - 1) * WIN); i < (w + 1) * WIN; i++) if (Math.abs(X[i]) > thr) { t = i / SR; break; } }
    let pk = w; for (let i = w; i < Math.min(nW, w + 300); i++) { if (Lm[i] > Lm[pk]) pk = i; else if (Lm[i] < Lm[pk] - 6) break; }
    let end = pk; while (end < Math.min(nW - 1, pk + 400) && Lm[end] > Lm[pk] - 12) end++;
    // high band: the median over the whole sound, not one window (a voice onset with one sibilant is still a voice)
    const hfAll = []; for (let i = w; i <= Math.max(end, w + 10) && i < nW; i++) if (R[i] > Lm[pk] - 20) hfAll.push(Hf[i] - R[i]);
    out.push({ w, t, slow, attack: Math.round((pk - w) * 5), decay: Math.round((end - pk) * 5), db: Math.round(Lm[pk]), hf: Math.round(median(hfAll)) });
  };
  for (let w = 10; w < nW; w++) { const base = Math.min(...R.slice(w - 10, w)); if (R[w] > -45 && R[w] - base >= 10 && R[w] >= R[w - 1]) add(w, false); }
  for (let w = 10; w < nW - 30; w++) { if (Lm[w] > -35) continue; let j = w; while (j < Math.min(nW - 1, w + 300) && Lm[j + 1] >= Lm[j] - 1) j++; if (Lm[j] - Lm[w] >= 15 && j - w >= 30 && Lm[j] > -35 && Lm[(w + j) >> 1] - Lm[w] >= 4 && !out.some(x => !x.slow && x.w > w && x.w <= j + 10)) { add(w, true); w = j; } }   // a gradual rise, not a flat floor ending in a hit
  out.sort((a, b) => a.t - b.t);
  for (const x of out) {
    const inWord = words.some(q => x.t >= q.a - 0.05 && x.t <= q.b);
    x.kind = x.hf < -22 || (inWord && x.hf < -12) ? 'voice' : x.attack >= 1000 ? 'riser' : x.attack >= 80 ? 'whoosh' : 'hit';
  }
  // a music beat: four or more onsets in a row, evenly spaced (within 10 %), 40 to 240 beats a minute
  const nv = out.filter(x => x.kind !== 'voice');
  for (let i = 0; i + 3 < nv.length; i++) { let j = i + 1; const ioi = nv[i + 1].t - nv[i].t; while (j + 1 < nv.length && Math.abs(nv[j + 1].t - nv[j].t - ioi) <= ioi * 0.1) j++; if (j - i >= 3 && ioi >= 0.25 && ioi <= 1.5) { for (let k = i; k <= j; k++) { nv[k].kind = 'music beat'; nv[k].bpm = Math.round(60 / ioi); } i = j; } }
  return out.map(({ w, ...x }) => { const c = cuts.length ? cuts.reduce((p, q) => Math.abs(q - x.t) < Math.abs(p - x.t) ? q : p) : null; return { ...x, t: +x.t.toFixed(4), cut: c, offset_ms: c == null ? null : Math.round((x.t - c) * 1000), offset_frames: c == null ? null : r1((x.t - c) * fps, 1) }; });
}
// words on screen, through ocr.mjs: each run of a word kept with its first and last sample, size, place and how it came in and went
function screenText(video, lab, words, still) {
  const kw = path.join(lab, 'known-words.txt'), jf = path.join(lab, 'ocr.json'), f = +(str('text-fps') || 2);
  fs.writeFileSync(kw, ['lab', ...words.map(w => w.w)].join(' ') + '\n'); fs.rmSync(jf, { force: true });
  const r = node('ocr.mjs', [video, '--words', kw, '--fps', String(f), '--out', jf]);
  if (!fs.existsSync(jf)) return { measured: false, why: ((r.stderr || r.stdout || '').trim().split(/\r?\n/)[0] || 'ocr.mjs did not run').slice(0, 300) };
  const fr = (Object.values(rd(jf).clips)[0] || {}).frames_ || [], tracks = [];
  fr.forEach((F, k) => { for (const w of F.words.filter(w => w.conf >= 0.6 && /[\p{L}\p{N}]{2}/u.test(w.text))) {   // a lone letter or mark is a smudge, not text
    const key = w.text.toLowerCase().trim(), t = still ? 0 : k / f, size = (w.box[3] - w.box[1]) * 100, cx = (w.box[0] + w.box[2]) * 50, cy = (w.box[1] + w.box[3]) * 50;
    let tr = tracks.find(q => q.key === key && Math.abs(q.lastK - k) <= 1 && Math.abs(q.cy.at(-1) - cy) < 15);
    if (!tr) tracks.push(tr = { key, text: w.text, firstK: k, lastK: k, size: [], cx: [], cy: [] });
    tr.lastK = k; tr.size.push(size); tr.cx.push(cx); tr.cy.push(cy);
  } });
  const how = (a, m) => { const dx = a[0] - m[0], dy = a[1] - m[1]; return Math.hypot(dx, dy) < 3 ? 'cut or fade (no move)' : 'slides from the ' + (Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'top' : 'bottom')); };
  return { measured: true, fps: still ? null : f, precision: still ? 'one still' : `sampled ${f} times a second: on and off are +-${r1(1 / f / 2, 2)} s`, tracks: tracks.map(q => {
    const m = [median(q.cx), median(q.cy)];
    return { text: q.text, on: still ? 0 : r1(q.firstK / f, 2), off: still ? 0 : r1((q.lastK + 1) / f, 2), size: r1(median(q.size)), x: r1(m[0]), y: r1(m[1]), in: how([q.cx[0], q.cy[0]], m), out: how([q.cx.at(-1), q.cy.at(-1)], m) };
  }) };
}
const readWords = f => { try { return (rd(f).transcription || []).map(t => ({ w: t.text.trim(), a: t.offsets.from / 1000, b: t.offsets.to / 1000 })).filter(t => t.w && !/^[\[(]/.test(t.w)); } catch { return []; } };

// ---------------------------------------------------------------- 1. observe and 2. hypothesise
async function observe(src) {
  const isUrl = /^https?:\/\//.test(src); if (!isUrl && !fs.existsSync(src)) fail('Give a link, a video, an image or a folder of frames.');
  if (isUrl && !/youtu|tiktok|instagram|vimeo|x\.com|twitter|facebook|reddit|\.(mp4|mov|webm)(\?|$)/i.test(src)) say('This looks like a web page, not a video. Web pages and site animations: framestudy.mjs capture records them frame by frame on a virtual clock (guides/frame-study.md). Studying it as a video anyway.');
  const name = (isUrl ? 'reference' : path.basename(path.resolve(src)).replace(/\.[^.]+$/, '')).replace(/[^\w-]+/g, '-');
  const out = path.resolve(str('out') || name + '-lab'), lab = path.join(out, 'lab'); fs.mkdirSync(lab, { recursive: true });
  const B = await import('./brain-store.js'); if (!B.sqliteOk()) fail('The Lab needs Node 22.5 or newer (node:sqlite).');
  let video = isUrl ? src : path.resolve(src);
  const still = !isUrl && fs.statSync(video).isFile() && /\.(jpe?g|png|webp|bmp|tiff?)$/i.test(video);
  if (!isUrl && fs.statSync(video).isDirectory()) {   // a folder of frames: one clip at --fps (30), in name order
    const fr = fs.readdirSync(video).filter(f => /\.(jpe?g|png|webp|bmp)$/i.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })); if (fr.length < 2) fail('The folder has fewer than two frames.');
    const fps = +(str('fps') || 30), list = path.join(lab, 'frames.txt'), clip = path.join(lab, 'frames.mp4');
    fs.writeFileSync(list, fr.map(f => `file '${path.join(video, f).replace(/\\/g, '/').replace(/'/g, "'\\''")}'\nduration ${1 / fps}`).join('\n') + '\n');
    const q = ff(['-y', '-f', 'concat', '-safe', '0', '-i', list, '-vf', `fps=${fps},scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p`, '-c:v', 'libx264', '-crf', '12', clip]); if (q.status) fail('ffmpeg could not join the frames: ' + String(q.stderr).slice(-300));
    video = clip; say(`${fr.length} frames joined at ${fps} fps into ${clip} (treated as a clip).`);
  }
  let M;
  if (still) {
    const P = probe(video), pic = picture(video, 0, P), text = screenText(video, lab, [], true);
    M = { source: src, video, still: true, fps: null, w: P.w, h: P.h, seconds: 0, cuts: [], study: null, pathflags: [], onsets: [], text,
      shots: [{ n: 1, start: 0, end: 0, f0: 0, f1: 0, motion: { class: 'hold', note: 'a still: no motion' }, picture: pic, text: text.tracks || [], sound: [] }] };
  } else {
    const st = node('brain.mjs', ['study', video, '--out', path.join(out, 'study'), ...(str('from') ? ['--from', str('from')] : []), ...(str('to') ? ['--to', str('to')] : [])]);
    const id = +(((st.stdout || '').match(/Study #(\d+)/) || [])[1]); if (!id) fail('brain.mjs study did not finish: ' + (st.stderr || st.stdout || '').trim().slice(-400));
    const d = await B.open(), row = d.prepare('SELECT * FROM studies WHERE id = ?').get(id), N = JSON.parse(row.notes || '{}'); video = N.video;
    const P = probe(video), fps = P.fps, cuts = N.spec.cut_times || [], words = readWords(path.join(out, 'study', 'words.json'));
    const { V, flags } = cameraPath(video, P), snd = P.audio ? onsets(video, words, cuts, fps) : [], text = screenText(video, lab, words, false);
    // a picture phase's camera, without the 3 frames at each edge it shares with a layout phase (the switch itself is not a camera move)
    const withCam = L => { const ps = (L && L.phases) || []; ps.forEach((ph, i) => { if (ph.kind === 'picture') ph.motion = classify(V.slice(Math.round(ph.t0 * fps) + 1 + (i > 0 ? 3 : 0), Math.round(ph.t1 * fps) - (i < ps.length - 1 ? 3 : 0))); }); return L; };
    const shots = d.prepare('SELECT n, start, end FROM shots WHERE study = ? ORDER BY n').all(id).map(s => {
      const f0 = Math.round(s.start * fps), f1 = Math.max(f0, Math.round(s.end * fps) - 1), inS = t => t >= s.start && t < s.end;
      return { n: s.n, start: s.start, end: s.end, f0, f1, motion: classify(V.slice(f0 + 1, f1 + 1)), layers: withCam(layers(video, s, P)), picture: picture(video, (s.start + s.end) / 2, P),
        text: (text.tracks || []).filter(q => q.on < s.end && q.off > s.start), sound: snd.filter(x => inS(x.t) && x.kind !== 'voice'), voice_onsets: snd.filter(x => inS(x.t) && x.kind === 'voice').length, pathflags: flags.filter(f => inS(f.t)) };
    });
    M = { source: src, video, still: false, fps, w: P.w, h: P.h, seconds: P.seconds, cuts, study: { id, folder: row.folder, title: row.title }, pathflags: flags, onsets: snd, text, shots };
    wr(path.join(lab, 'motion.json'), { fps, units: 'px of the full frame a frame; x, y = how the picture moved (the camera moved the other way); z = zoom at the frame edge', frames: V.map((v, i) => v && v !== 'cut' ? [r1(i / fps, 3), v.x, v.y, v.z, r1(Math.hypot(v.x, v.y, v.z), 2)] : [r1(i / fps, 3), v === 'cut' ? 'cut' : null]) });
    drawMotion(V, cuts, fps, path.join(lab, 'motion.png'));
  }
  M.tol = TOL.map(([k, n, t, s]) => ({ key: k, measure: n, tolerance: t, from: s })); M.at = new Date().toISOString();
  const d = await B.open(), labJ = path.join(lab, 'lab.json'), J = fs.existsSync(labJ) ? rd(labJ) : {};
  J.project = J.project || (str('project') ? path.basename(path.resolve(str('project'))) : path.basename(out)); J.studyKey = M.study ? `#${M.study.id} ${M.study.title}` : 'still ' + path.basename(video);
  M.hypotheses = hypothesise(d, B, M);
  wr(path.join(lab, 'measures.json'), M); wr(labJ, J);
  fs.writeFileSync(path.join(lab, 'LAB.md'), labMd(M, J));
  // 6. learn: what the reference shows waits in Megamind's tray until the watchdog's yes on research
  let n = 0; for (const h of M.hypotheses.shots) for (const c of h.candidates.slice(0, 2)) {
    n += B.trayAdd(d, J.project, 'research', { t: 'link', a: ['study', J.studyKey], rel: 'shows', b: ['technique', c.technique], how: c.tag === 'DATA' ? 'seen' : 'inferred', src: 'lab.mjs observe' });
    if (c.tool) n += B.trayAdd(d, J.project, 'research', { t: 'link', a: ['technique', c.technique], rel: 'made_with', b: ['tool', c.tool], how: 'inferred', src: 'lab.mjs observe (toolbox pick)' });
  }
  const cls = M.shots.map(s => s.motion.class), hits = M.onsets.filter(x => x.kind !== 'voice');
  say(`Lab: ${M.shots.length} shot(s) measured${M.still ? ' (a still)' : `, ${M.seconds.toFixed(1)} s at ${M.fps} fps`}.`, `Motion: ${CLASSES.map(c => [c, cls.filter(x => x === c).length]).filter(x => x[1]).map(x => x[1] + ' ' + x[0]).join(', ')}.`,
    M.still ? '' : `Layers: ${M.shots.filter(s => s.layers && !s.layers.camera).length} shot(s) hold a locked frame with moving layers (no camera move: ${M.shots.filter(s => s.layers && s.layers.designed).length} a designed layout on a flat page; ${M.shots.filter(s => s.layers && s.layers.phases && s.layers.phases.length > 1).length} switch between the layout and a full-frame picture).`,
    M.still ? '' : `Sound: ${hits.length} non-voice onset(s)${hits.length ? ': ' + hits.slice(0, 8).map(x => `${x.kind} at ${x.t.toFixed(3)} s (${x.offset_ms >= 0 ? '+' : ''}${x.offset_ms} ms from the cut at ${x.cut} s)`).join('; ') : ''}${hits.length > 8 ? '; ...' : ''}.`,
    `Text on screen: ${M.text.measured ? (M.text.tracks.length + ' run(s) of words') : 'not measured (' + M.text.why + ')'}.`,
    `Written: ${path.join(lab, 'LAB.md')} (the frame-accurate table and the hypotheses), measures.json${M.still ? '' : ', motion.json, motion.png'}.`,
    `${n} item(s) wait in Megamind's tray for the watchdog's yes on research (project "${J.project}"; node scripts/megamind.mjs tray).`,
    `Next: node scripts/lab.mjs better ${out}   then   node scripts/lab.mjs plan ${out} --project <folder>`);
}
function drawMotion(V, cuts, fps, file) {
  const W = 1200, H = 260, img = Buffer.alloc(W * H * 3, 18), n = V.length || 1, sp = V.map(v => v && v !== 'cut' ? Math.hypot(v.x, v.y, v.z) : null), top = Math.max(1, ...sp.filter(x => x != null));
  const dot = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H) img.set(c, (y * W + x) * 3); };
  for (const c of cuts) for (let y = 0; y < H; y++) dot(Math.round(c * fps / n * (W - 1)), y, [90, 90, 90]);
  sp.forEach((s, i) => { if (s == null) return; const x = Math.round(i / n * (W - 1)), y = H - 6 - Math.round(s / top * (H - 20)); for (let k = -1; k <= 1; k++) dot(x, y + k, [255, 200, 40]); });
  const raw = file + '.rgb'; fs.writeFileSync(raw, img); ff(['-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-i', raw, '-frames:v', '1', file]); fs.rmSync(raw, { force: true });
}
// the tool for a technique: the right family first (installed skills, best first), then a toolbox pick; never a skill made for
// one character or one reel format (diy-reel-rules, reel-gates) for a generic technique
const FAMILY = [
  [/burned-in text|caption|on-screen text|typography/i, ['kinetic-reel', 'hyperframes'], 'node scripts/captions.mjs --demo demo.jpg'],
  [/motion-graphics|layer|designed layout|card|pictogram/i, ['hyperframes', 'motion-doctrine', 'openmotion-director', 'openmotion-recreate'], 'node scripts/make.mjs --code (a film written as code: guides/code-film.md)'],
  [/depth of field|key light|dolly|push in|pull out|camera move|handheld|camera-shake|locked-off camera/i, ['blender-animation', 'blender-rendering', 'blender-lighting-lookdev'], 'node scripts/camera.mjs --pick list'],
  [/grade|blacks|highlights|contrast|desaturated|saturated|vignette|grain/i, [], 'guides/colour.md'],
  [/whoosh|riser|sound effect|sound accent/i, ['sound-effects'], 'node scripts/mix.mjs --check film.mp4'],
];
const NOT_GENERIC = /reel-rules|reel-gates|^diy-|sophia|inaya|wojak|suppa/i;
let installed = null; const pickCache = {};
export function pickTool(tech, dept) {
  const fam = FAMILY.find(f => f[0].test(tech));
  if (fam) { if (!installed) { try { installed = new Set(scanSkills().map(t => t.name)); } catch { installed = new Set(); } } const hit = fam[1].find(n => installed.has(n)); return hit || `Odysseus: ${fam[2]}`; }
  const q = `${dept} ${tech.replace(/[\d.]+ ?%?|"[^"]*"/g, '').replace(/\s+/g, ' ')}`; if (pickCache[q] !== undefined) return pickCache[q];
  const r = node('toolbox.mjs', ['pick', q]), out = r.stdout || '', [head, tail = ''] = out.split('One skill per department');
  const cands = [...head.matchAll(/^ {2}([\w:.-]+)(?: \(|:)/gm)].map(m => m[1]).concat([...tail.matchAll(/^ {2}(\w+)\s+([\w:.-]+)/gm)].sort((a, b) => (b[1] === dept) - (a[1] === dept)).map(m => m[2]));
  return (pickCache[q] = cands.find(n => !NOT_GENERIC.test(n)) || null);
}
// how each shot was probably made: candidates with the measured evidence, DATA or GUESS, the installed tool, Megamind first
function hypothesise(d, B, M) {
  const tool = pickTool;
  const worked = tech => { const id = B.idOf(d, 'technique', tech); if (!B.getNode(d, id)) return 0; return B.neighbours(d, id).filter(e => e.rel === 'worked_in' && e.dir === 'out').length; };
  const shots = M.shots.map(s => {
    const C = [], m = s.motion, p = s.picture || {}, add = (technique, evidence, tag, dept) => C.push({ technique, evidence, tag, dept });
    const Ly = s.layers, layout = Ly && !Ly.camera, lit = !(Ly && Ly.designed);   // a flat designed page has no lens or light to read
    const cam = (m, when) => {   // the whole-frame camera read, for a shot (or a phase of one) that is a photographed picture
      const mv = `${m.mean} px a frame on average, peak ${m.peak}${m.dirName && m.dirName !== 'none' ? ', camera ' + m.dirName : ''}`;
      if (m.class === 'hold') add(M.still ? 'a single still frame' : 'locked-off camera (no move)' + when, M.still ? 'one image' : `median move under 0.15 px a frame over ${m.frames} frames`, 'DATA', 'camera');
      else if (m.class === 'linear') add('constant-speed keyframed move (linear interpolation) or a scrolling plate' + when, `${mv}; speed varies ${Math.round((m.cv || 0) * 100)} % frame to frame${m.note ? ' (' + m.note + ')' : ''}`, 'DATA', 'camera');
      else if (m.class === 'ease-in' || m.class === 'ease-out' || m.class === 'ease-in-out') add(`keyframed camera move with an ${m.class} curve` + when, `${mv}; mean speed by thirds ${m.thirds.join(' / ')} px a frame`, 'DATA', 'camera');
      else if (m.class === 'overshoot-spring') add('spring or back-ease animation that overshoots and settles' + when, `${mv}; it runs ${Math.round(m.overshoot * 100)} % back past the end of the move`, 'DATA', 'make');
      else if (m.class === 'shake') add('handheld camera or an added camera-shake (wiggle) effect' + when, `the move reverses on ${Math.round(m.reversals * 100)} % of frames and gets only ${Math.round(m.straight * 100)} % of its travel anywhere`, 'DATA', 'camera');
      if (m.dirName === 'push in' || m.dirName === 'pull out') add(`a ${m.dirName} on a still or a dolly (which one is a GUESS)` + when, `zoom ${m.zoom} px a frame at the frame edge, more than any pan`, 'GUESS', 'camera');
      if (m.jitter > 0.3 && m.class !== 'shake' && m.class !== 'hold') add('a shake or jitter on top of the move' + when, `frame-to-frame speed wobbles ${Math.round(m.jitter * 100)} % around its own smooth line`, 'DATA', 'camera');
    };
    if (!layout) cam(s.motion, '');
    else for (const ph of Ly.phases) {   // each phase on its own: a designed page has no camera; each moving layer is its own motion graphic
      const when = Ly.phases.length > 1 ? ` (${ph.t0}-${ph.t1} s)` : '';
      if (ph.kind === 'picture') { if (ph.motion) cam(ph.motion, ' in the full-frame picture' + when); continue; }
      add((ph.designed ? 'a designed layout on a static flat background (no camera move)' : 'a locked-off frame with moving layers (no camera move)') + when, `${ph.background.static} % of the frame never changes (${ph.background.flat} % flat); only ${ph.background.changing} % changes${ph.designed ? '; designed layout: no lighting read' : ''}`, 'DATA', 'look');
      if (ph.grow) add(`a card that scales ${ph.grow[1] > ph.grow[0] ? 'up (into the full-frame picture)' : 'down (out of the full-frame picture)'} (a zoom transition)` + when, `the picture on the page goes from ${ph.grow[0]} % to ${ph.grow[1]} % of the frame`, 'DATA', 'make');
      for (const r of ph.regions.filter(r => r.moves).slice(0, 3)) add(`a motion-graphics layer that slides ${r.way} with an ${r.motion.class} curve` + when, `${r.desc}; mean ${r.motion.mean} px a frame, peak ${r.motion.peak}`, 'DATA', 'make');
      const swaps = ph.regions.filter(r => !r.moves).length; if (swaps) add('layers that cut or fade in place (text or pictograms swapped, not moved)' + when, `${swaps} region(s) change without moving`, 'DATA', 'make');
    }
    if (p.black > 24) add('lifted blacks (a matte or faded grade)', `black point ${p.black} of 255`, 'DATA', 'finish');
    if (p.white != null && p.white < 225) add('rolled-off highlights (a soft white point)', `white point ${p.white} of 255`, 'DATA', 'finish');
    if (p.sat != null && p.sat < 25) add('a desaturated grade', `colour strength ${p.sat} of 255`, 'DATA', 'finish'); else if (p.sat > 110) add('a saturated, punchy grade', `colour strength ${p.sat} of 255`, 'DATA', 'finish');
    if (lit && p.vignette != null && p.vignette < 0.8) add('a vignette (in the grade or the lens: GUESS which)', `corners at ${Math.round(p.vignette * 100)} % of the centre's brightness`, 'DATA', 'finish');
    if (p.grain > 2.5) add('film grain laid over, or real sensor noise (GUESS which)', `fine noise ${p.grain} levels`, 'GUESS', 'finish');
    if (lit && p.dof > 2.2) add('shallow depth of field (a long lens or a depth blur: GUESS which)', `centre ${p.dof}x sharper than the edges`, 'GUESS', 'camera');
    if (lit && p.key && p.key !== 'even') add(`key light from the ${p.key}`, `the ${p.key} side is the brightest (a bright object there would read the same: GUESS it is the light)`, 'GUESS', 'light');
    if (p.contrast > 70) add('a high-contrast look', `luma spread ${p.contrast}`, 'DATA', 'finish'); else if (p.contrast != null && p.contrast < 35) add('a low-contrast, flat look', `luma spread ${p.contrast}`, 'DATA', 'finish');
    for (const q of s.text.slice(0, 3)) add(`burned-in text at ${q.size} % of the height, ${q.in === q.out ? q.in : q.in + ' in, ' + q.out + ' out'}`, `"${q.text}" from ${q.on} to ${q.off} s at ${q.x} %, ${q.y} % of the frame`, 'DATA', 'captions');
    for (const x of s.sound.slice(0, 4)) {
      if (x.kind === 'hit' && Math.abs(x.offset_frames) <= 2) add('a sound effect placed on the cut', `${x.kind} at ${x.t} s, ${x.offset_ms >= 0 ? '+' : ''}${x.offset_ms} ms (${x.offset_frames} frames) from the cut at ${x.cut} s, attack ${x.attack} ms`, 'DATA', 'sound');
      else if (x.kind === 'whoosh' || x.kind === 'riser') add(`a ${x.kind} into the cut`, `${x.kind} starting at ${x.t} s, attack ${x.attack} ms, ${x.offset_ms} ms from the cut at ${x.cut} s`, 'DATA', 'sound');
      else if (x.kind === 'music beat') add('cut to the music beat', `beats at about ${x.bpm} a minute, this one ${x.offset_ms} ms from the cut`, 'DATA', 'edit');
      else add('a sound accent off the cut', `${x.kind} at ${x.t} s, ${x.offset_ms} ms from the cut`, 'DATA', 'sound');
    }
    // Megamind first: a technique that passed a test before leads; then the measured ones in the order found
    for (const c of C) { c.worked = worked(c.technique); c.tool = tool(c.technique, c.dept); c.free = (DEPTS[c.dept] || {}).show; }
    C.sort((a, b) => b.worked - a.worked);
    return { n: s.n, candidates: C };
  });
  const words = [...new Set(shots.flatMap(s => s.candidates.slice(0, 2).map(c => c.technique)))].join(' ');
  const rec = B.megaRecall(d, { words, budget: 600 });
  return { shots, megamind: rec.lines.slice(0, 6), lessons: rec.lessons.slice(0, 2) };
}
function labMd(M, J) {
  const f = t => M.fps ? Math.round(t * M.fps) : 0, H = M.hypotheses, row = s => { const p = s.picture || {}, m = s.motion, L = s.layers, lay = L && !L.camera, flat = L && L.designed;
    const ph1 = ph => ph.kind === 'picture' ? `full-frame picture, camera ${ph.motion ? ph.motion.class : 'not read'}` : `layers: ${[ph.grow ? `the card scales ${ph.grow[1] > ph.grow[0] ? 'up' : 'down'} from ${ph.grow[0]} % to ${ph.grow[1]} % of the frame` : '', ...ph.regions.filter(r => r.moves).map(r => r.desc)].filter(Boolean).join('; ') || 'nothing slides'}${ph.regions.some(r => !r.moves) ? `; ${ph.regions.filter(r => !r.moves).length} region(s) change in place` : ''}; background locked (${ph.background.static} % static)`;
    const move = lay ? L.phases.map(ph => (L.phases.length > 1 ? `${ph.t0}-${ph.t1} s ` : '') + ph1(ph)).join(' / ') : `${m.class}${m.note ? ' (' + m.note + ')' : ''}`;
    return `| ${s.n} | ${s.start}-${s.end} | ${f(s.start)}-${f(s.end) - 1} | ${move} | ${m.mean ?? ''} / ${m.peak ?? ''} | ${lay ? 'locked (layout)' : (m.dirName || '') + (m.dir != null ? ' ' + m.dir + '°' : '')} | ${p.contrast ?? ''} | ${p.sat ?? ''} | ${p.black ?? ''} / ${p.white ?? ''} | ${p.grain ?? ''} | ${flat ? '-' : p.vignette ?? ''} | ${flat ? '-' : p.dof ?? ''} | ${flat ? 'designed layout: no lighting read' : p.key ?? ''} | ${(p.palette || []).map(c => c.hex).join(' ')} | ${s.text.slice(0, 4).map(q => `"${q.text}" ${q.size}%`).join('; ').replace(/\|/g, '/')}${s.text.length > 4 ? ` (+${s.text.length - 4})` : ''} | ${s.sound.map(x => `${x.kind} ${x.offset_ms >= 0 ? '+' : ''}${x.offset_ms} ms`).join('; ')} | ${(s.pathflags || []).length || ''} |`; };
  return [`# Lab: ${M.study ? M.study.title : path.basename(M.video)}`, '', `Source: ${M.source}${M.study ? `  (brain.mjs study #${M.study.id}, ${M.study.folder})` : ''}`,
    M.still ? 'A still: the picture measures on the one frame.' : `${M.seconds.toFixed(2)} s, ${M.w}x${M.h}, ${M.fps} fps, ${M.shots.length} shots. Every number below is measured (measures.json); the curve of every frame is in motion.json and drawn in motion.png.`, '',
    '## Observed, frame by frame', '', 'Move: px of the full frame a frame (mean / peak), from pathcheck.mjs. Grade: 0-255. Hits: signed ms from the nearest cut (+ = after it), to the sample. Flags: pathcheck one-frame breaks.', '',
    '| Shot | Time (s) | Frames | Move | Speed | Camera | Contrast | Colour | Black / white | Grain | Vignette | DOF | Key | Palette | Text on screen | Sound | Flags |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|',
    ...M.shots.map(row), '',
    M.still ? '' : `Sound onsets (voice onsets counted, not listed): ${M.onsets.filter(x => x.kind === 'voice').length} voice; ${M.onsets.filter(x => x.kind !== 'voice').map(x => `${x.t.toFixed(3)} s ${x.kind} (attack ${x.attack} ms, ${x.db} dB, high band ${x.hf} dB, ${x.offset_ms >= 0 ? '+' : ''}${x.offset_ms} ms from ${x.cut} s)`).join('; ') || 'none'}.`,
    `Text on screen: ${M.text.measured ? M.text.precision : 'NOT MEASURED (' + M.text.why + '): the frames are the eye check'}.`, '',
    '## Hypotheses: how each shot was probably made', '', 'DATA = measured above. GUESS = the numbers allow more than one way; the test decides. Tool = toolbox.mjs pick on this machine.', '',
    '### Megamind remembers', ...(H.megamind.length ? H.megamind : ['- nothing known yet for these techniques']), ...H.lessons, '',
    ...H.shots.flatMap(h => [`### Shot ${h.n}`, ...(h.candidates.length ? h.candidates.map((c, i) => `${i + 1}. ${c.technique} [${c.tag}] - evidence: ${c.evidence}. Tool: ${c.tool || 'none picked'}${c.free && !/^Odysseus/.test(c.tool || '') ? `; Odysseus's own: ${c.free}` : ''}.${c.worked ? ` Worked before (Megamind: ${c.worked} passing test(s)): try it first.` : ''}`) : ['- nothing measured stands out: a plain shot']), '']),
    '## Experiment', '', `Make one shot, then: node scripts/lab.mjs test <this folder> <shot n> <attempt.mp4>. Three misses on one shot: change the approach, never a fourth reword.`, '',
    `Megamind: what this lab learned waits in the tray for project "${J.project}" until the watchdog's yes on research (tests: on make).`].join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
}
function labDir(x) { if (!x) fail('Give the lab folder (the --out folder of the first run).'); const a = path.resolve(x); for (const c of [path.join(a, 'lab'), a]) if (fs.existsSync(path.join(c, 'measures.json'))) return c; fail('No lab here: ' + a + ' (run node scripts/lab.mjs <reference> --out <folder> first)'); }

// ---------------------------------------------------------------- 3. experiment
async function test(labArg, n, att) {
  const lab = labDir(labArg), M = rd(path.join(lab, 'measures.json')), J = rd(path.join(lab, 'lab.json')), S = M.shots.find(s => s.n === +n);
  if (!S || !att || !fs.existsSync(att)) fail('Use: node scripts/lab.mjs test <lab folder> <shot n> <our attempt.mp4>' + (S ? '' : ` (shots 1 to ${M.shots.length})`));
  const tf = path.join(lab, 'targets.json'), T = fs.existsSync(tf) ? rd(tf) : { rows: [] }, pick = k => (T.rows.find(r => r.shot === S.n && r.measure === k) || {}).pick === 'better' ? T.rows.find(r => r.shot === S.n && r.measure === k) : null;
  const P = probe(att), fps = P.fps, rows = [], R = (key, name, ref, ours, ok, note) => rows.push({ key, name, ref, ours, ok, note });
  let a0 = 0, a1 = P.seconds, mine;
  if (M.still) mine = { picture: picture(att, 0, P), motion: { class: 'hold' } };
  else {
    const St = await import('./study.js'), cuts = St.findCuts(path.resolve(att), P.seconds), edges = [0, ...cuts, P.seconds];
    if (edges.length - 1 === M.shots.length) { a0 = edges[S.n - 1]; a1 = edges[S.n]; }   // a whole recreation: its shot n; otherwise the attempt is the shot
    const { V, flags } = cameraPath(att, P), f0 = Math.round(a0 * fps), f1 = Math.max(f0, Math.round(a1 * fps) - 1);
    const all = P.audio ? onsets(att, [], [a0, a1], fps) : [], snd = all.filter(x => x.t >= a0 - 0.1 && x.t < a1 && x.kind !== 'voice');
    if (process.env.LAB_DEBUG) console.error(JSON.stringify(all));
    mine = { motion: classify(V.slice(f0 + 1, f1 + 1)), picture: picture(att, (a0 + a1) / 2, P), sound: snd, flags: flags.filter(f => f.t >= a0 && f.t < a1) };
    const m = S.motion, y = mine.motion;
    R('class', 'motion class', m.class, y.class, NEAR.class(m.class, y.class));
    R('speed', 'camera speed (px a frame)', m.mean, y.mean, NEAR.speed(m.mean, y.mean));
    if (m.class !== 'hold' && y.class !== 'hold') R('dir', 'direction (degrees)', m.dir ?? m.dirName, y.dir ?? y.dirName, m.dir == null || y.dir == null ? m.dirName === y.dirName : NEAR.dir(m.dir, y.dir));
    R('flags', 'one-frame path breaks (pathcheck)', (S.pathflags || []).length, mine.flags.length, mine.flags.length <= (S.pathflags || []).length, mine.flags.map(f => f.kind + ' ' + f.t + ' s').join(', '));
    const b = pick('motion'); if (b) R('motion', 'BETTER: clean path', '0 path flags, jitter under 0.15', `${mine.flags.length} flags, jitter ${y.jitter ?? 0}`, !mine.flags.length && (y.jitter ?? 0) < 0.15);
    R('length', 'shot length (s)', r1(S.end - S.start, 2), r1(a1 - a0, 2), NEAR.length(S.end - S.start, a1 - a0, fps));
    // each reference hit needs one of ours at the same offset from the cut, within a frame (or on the frame, if better was picked)
    const hb = pick('hits'), sh = S.sound.filter(x => x.kind === 'hit' || x.kind === 'whoosh' || x.kind === 'riser');
    for (const x of sh) {
      const want = hb ? 0 : Math.round((x.t - (Math.abs(x.t - S.start) < Math.abs(x.t - S.end) ? S.start : S.end)) * 1000), refT = x.t - S.start, ours = all.filter(q => q.t >= a0 - 0.1 && q.t < a1).map(   // timing is the measure; a different kind is shown, not failed (a short clip can read a sound differently)
q => ({ ...q, off: Math.round((q.t - (Math.abs(q.t - a0) < Math.abs(q.t - a1) ? a0 : a1)) * 1000) }));
      const near = ours.sort((p, q) => Math.abs(p.t - a0 - refT) - Math.abs(q.t - a0 - refT))[0];
      R('hits', `${hb ? 'BETTER: ' : ''}${x.kind} offset (ms)`, want, near ? `${near.off}${near.kind !== x.kind ? ' (reads as ' + near.kind + ')' : ''}` : 'none', !!near && Math.abs(near.off - want) <= 1000 / fps + 1);
    }
  }
  const p = S.picture || {}, q = mine.picture || {};
  for (const k of ['contrast', 'sat', 'black', 'white', 'grain', 'vignette', 'dof', 'key']) if (p[k] != null && q[k] != null) R(k, TOL.find(t => t[0] === k)[1], p[k], q[k], NEAR[k](p[k], q[k]));
  const bb = pick('black'), bw = pick('white'); if (bb) R('black', 'BETTER: shadows kept', '>= 4', q.black, q.black >= 4); if (bw) R('white', 'BETTER: highlights kept', '<= 250', q.white, q.white <= 250);
  const pd = palDist(p.palette, q.palette); if (pd != null) R('palette', 'palette distance (0 = same)', 0, pd, NEAR.palette(0, pd));
  if (S.text.length) {   // the biggest words of the shot, read from ours
    const t0 = [...S.text].sort((x, y) => y.size - x.size)[0], tx = screenText(path.resolve(att), fs.mkdtempSync(path.join(os.tmpdir(), 'lab-ocr-')), [{ w: t0.text }], M.still);
    if (!tx.measured) R('text', 'text on screen', `"${t0.text}" ${t0.size} %`, 'NOT MEASURED', null, tx.why);
    else { const mt = tx.tracks.filter(x => M.still || (x.on < a1 && x.off > a0)).sort((x, y) => y.size - x.size)[0], tb = pick('text'), want = tb ? Math.max(5, t0.size) : t0.size;
      R('text', `${tb ? 'BETTER: ' : ''}text size (% of height)`, want, mt ? mt.size : 'none', !!mt && (tb ? mt.size >= want : Math.abs(mt.size - t0.size) <= t0.size * 0.2));
      if (mt) R('text', 'text centre (% x, % y)', `${t0.x}, ${t0.y}`, `${mt.x}, ${mt.y}`, Math.hypot(mt.x - t0.x, mt.y - t0.y) <= 5); }
  }
  const miss = rows.filter(r => r.ok === false), un = rows.filter(r => r.ok == null);
  say(`# Shot ${S.n} of the reference against ${path.basename(att)}${a0 || a1 !== P.seconds ? ` (its shot ${S.n}, ${r1(a0, 2)}-${r1(a1, 2)} s)` : ''}`, '', '| Measure | Reference | Ours | Gap | Tolerance | Result |', '|---|---|---|---|---|---|',
    ...rows.map(r => `| ${r.name} | ${r.ref} | ${r.ours} | ${typeof r.ref === 'number' && typeof r.ours === 'number' ? r1(r.ours - r.ref, 2) : ''} | ${(TOL.find(t => t[0] === r.key) || [, , r.key === 'motion' ? 'pathcheck clean' : ''])[2]} | ${r.ok == null ? 'UNCHECKED' + (r.note ? ': ' + r.note : '') : r.ok ? 'pass' : 'MISS' + (r.note ? ': ' + r.note : '')} |`), '');
  const lf = path.join(lab, 'tests.json'), L = fs.existsSync(lf) ? rd(lf) : {}, hist = L[S.n] = L[S.n] || [];
  hist.push({ at: new Date().toISOString(), file: path.resolve(att), pass: !miss.length, misses: miss.map(r => r.name) }); wr(lf, L);
  const tries = hist.filter(h => !h.pass).length, top = ((M.hypotheses.shots.find(h => h.n === S.n) || {}).candidates || [])[0];
  if (top) { const B = await import('./brain-store.js'), d = await B.open();
    B.trayAdd(d, J.project, 'make', { t: 'link', a: ['technique', top.technique], rel: miss.length ? 'failed_in' : 'worked_in', b: ['result', `${J.studyKey} shot ${S.n}: ${miss.length ? 'missed ' + miss.map(r => r.name).join(', ') : 'passed every measure'}`], src: 'lab.mjs test' }); }
  if (!miss.length) say(`PASS on every measured number${un.length ? `; ${un.length} UNCHECKED (not passed): ${un.map(r => r.name).join(', ')}` : ''}. Now look at both side by side before the maker sees it.`);
  else say(`MISS on ${miss.length}: ${miss.map(r => r.name).join(', ')}. Miss ${tries} on shot ${S.n}.`, tries >= 3 ? 'Three misses on this shot: change the approach (another technique from LAB.md, another tool, a wider or simpler shot), never a fourth reword of the same one.' : 'Fix what missed and test again.');
  process.exitCode = miss.length ? 2 : 0;
}

// ---------------------------------------------------------------- 4. exceed
async function better(labArg) {
  const lab = labDir(labArg), M = rd(path.join(lab, 'measures.json')), J = rd(path.join(lab, 'lab.json')), tf = path.join(lab, 'targets.json'), old = fs.existsSync(tf) ? rd(tf).rows : [];
  const rows = [], add = (shot, measure, match, better, why) => rows.push({ shot, measure, match, better, why, pick: (old.find(r => r.shot === shot && r.measure === measure) || {}).pick || 'match' });
  for (const s of M.shots) {
    const m = s.motion, p = s.picture || {};
    add(s.n, 'motion', `${m.class}, ${m.mean ?? 0} px a frame${m.dirName && m.dirName !== 'none' ? ', ' + m.dirName : ''}`, (s.pathflags || []).length || (m.jitter > 0.3 && m.class !== 'shake') ? '0 path flags, jitter under 0.15 (pathcheck.mjs passes)' : null, (s.pathflags || []).length ? `the reference itself breaks its path ${s.pathflags.length}x (${s.pathflags.map(f => f.kind + ' ' + f.t + ' s').join(', ')})` : m.jitter > 0.3 ? `its speed wobbles ${Math.round(m.jitter * 100)} %` : 'already clean: match it');
    for (const x of s.sound.filter(x => x.kind !== 'music beat')) add(s.n, 'hits', `${x.kind} ${x.offset_ms} ms from the cut`, Math.abs(x.offset_frames) > 1 && Math.abs(x.offset_frames) < 6 && x.kind === 'hit' ? '0 ms: on the frame of the cut' : null, Math.abs(x.offset_frames) >= 6 ? 'an accent away from the cut: match its time in the shot' : Math.abs(x.offset_frames) > 1 ? `it lands ${x.offset_frames} frames off the cut` : 'already on the frame');
    if (p.black != null) add(s.n, 'black', p.black, p.black < 2 ? '>= 4 (shadows kept)' : null, p.black < 2 ? 'crushed: detail lost in the shadows' : 'shadows are fine');
    if (p.white != null) add(s.n, 'white', p.white, p.white > 253 ? '<= 250 (highlights kept)' : null, p.white > 253 ? 'clipped: the highlights are flat white' : 'highlights are fine');
    for (const q of s.text.slice(0, 1)) add(s.n, 'text', `${q.size} % of the height`, q.size < 4 ? '>= 5 % (readable on a phone)' : null, q.size < 4 ? 'too small for a phone feed' : 'readable');
  }
  // the maker's picks: --pick "2.hits=better,all=match"
  for (const pr of str('pick').split(',').map(x => x.trim()).filter(Boolean)) { const m = pr.match(/^(all|\d+)(?:\.(\w+))?=(match|better)$/); if (!m) fail(`Not understood: "${pr}". Use --pick "2.hits=better,all=match".`); for (const r of rows) if ((m[1] === 'all' || r.shot === +m[1]) && (!m[2] || r.measure === m[2])) r.pick = m[3] === 'better' && r.better ? 'better' : 'match'; }
  const B = await import('./brain-store.js'), d = await B.open(), rec = B.megaRecall(d, { words: M.hypotheses.shots.flatMap(h => h.candidates.map(c => c.technique)).join(' '), budget: 600 });
  wr(tf, { rows, avoid: rec.lines.slice(0, 6) });
  const md = ['# Match or better', '', 'Each measure has the reference value (match) and, where it helps, a target that beats it. Pick per measure: node scripts/lab.mjs better <lab> --pick "2.hits=better,all=match". lab.mjs test checks the picked one.', '',
    '| Shot | Measure | Match exactly | Better | Why | Picked |', '|---|---|---|---|---|---|', ...rows.map(r => `| ${r.shot} | ${r.measure} | ${r.match} | ${r.better || '-'} | ${r.why} | ${r.pick} |`), '',
    '## Known faults to avoid (Megamind)', ...(rec.lines.length ? rec.lines.slice(0, 6) : ['- none known yet for these techniques']), ''];
  fs.writeFileSync(path.join(lab, 'BETTER.md'), md.join('\n'));
  say(...md.slice(0, 7 + rows.length), '', `Written: ${path.join(lab, 'BETTER.md')} and targets.json. ${rows.filter(r => r.better).length} measure(s) can beat the reference; ${rows.filter(r => r.pick === 'better').length} picked.`);
}

// ---------------------------------------------------------------- 5. plan
async function plan(labArg) {
  const lab = labDir(labArg), M = rd(path.join(lab, 'measures.json')), lf = path.join(lab, 'lab.json'), J = rd(lf), tf = path.join(lab, 'targets.json'), T = fs.existsSync(tf) ? rd(tf).rows : [];
  const B = await import('./brain-store.js'), d = await B.open(), proj = str('project') ? path.resolve(str('project')) : null;
  if (proj) {   // the lab joins the project: what waits in the tray moves with it, so the project's watchdog yes commits it
    const pn = path.basename(proj); if (pn !== J.project) { d.prepare("UPDATE tray SET project = ? WHERE project = ? AND status = 'pending'").run(pn, J.project); J.project = pn; wr(lf, J); }
  }
  const W = { hold: 0, linear: 1, 'ease-in': 1.5, 'ease-out': 1.5, 'ease-in-out': 2, shake: 2, 'overshoot-spring': 3 };
  const hard = s => (W[s.motion.class] ?? 1) + (s.text.length ? 1 : 0) + 0.5 * s.sound.length + ((s.picture || {}).dof > 2.2 ? 1 : 0) + Math.min(2, (s.motion.peak || 0) / 10) + (s.pathflags || []).length * 0.5;
  const order = [...M.shots].sort((a, b) => hard(b) - hard(a)), H = n => (M.hypotheses.shots.find(h => h.n === n) || { candidates: [] }).candidates;
  const price = t => { if (!t || !PAID.test(t)) return 'free: your computer\'s time'; const r = node('spend.mjs', ['--price', t]); return 'PAID, stated and never spent here: ' + (r.stdout || '').trim().split(/\r?\n/).slice(0, 2).join(' ') + ` Before it: node scripts/spend.mjs <project> --check <amount>, and the maker's yes.`; };
  const road = proj && fs.existsSync(path.join(proj, 'project.json')) ? (node('project.mjs', ['road', proj]).stdout || '').trim() : null;
  for (const s of order.slice(0, 6)) for (const c of H(s.n).slice(0, 1)) B.trayAdd(d, J.project, 'research', { t: 'used', kind: 'technique', key: c.technique, src: 'lab.mjs plan' });
  const tgt = s => T.filter(r => r.shot === s.n).map(r => `${r.measure}: ${r.pick === 'better' && r.better ? 'BETTER ' + r.better : 'match ' + r.match}`);
  const md = [`# Plan: ${M.study ? M.study.title : path.basename(M.video)}`, '', `From the lab in ${lab}. Hardest shot first (the pilot): if it cannot be made to pass, nothing else is worth starting.`, '',
    '## The road', '', road ? '```\n' + road + '\n```' : `No project yet: node scripts/project.mjs new "<title>", then node scripts/lab.mjs plan ${path.dirname(lab)} --project <its folder>. The road: node scripts/project.mjs road <folder>.`,
    '', `Execution goes through the normal road: node scripts/agents.mjs go ${proj || '<project folder>'}. Every stage gate, the watchdog, the look gate and the 6-second preview still apply; the Lab adds the per-shot test below at make.`, '',
    '## Shots, pilot first', '',
    ...order.flatMap((s, i) => { const c = H(s.n)[0] || {}; return [`### ${i ? '' : 'PILOT: '}Shot ${s.n} (${s.start}-${s.end} s, difficulty ${r1(hard(s), 1)})`,
      `- Technique: ${c.technique || 'a plain shot'}${c.tag ? ' [' + c.tag + ']' : ''}${c.worked ? ' (worked before)' : ''}. Other candidates: ${H(s.n).slice(1, 3).map(x => x.technique).join('; ') || 'none'}.`,
      `- Tool: ${c.tool || 'pick one: node scripts/toolbox.mjs pick "' + (c.technique || 'shot') + '"'}. Price: ${price(c.tool || c.technique)}.`,
      `- Measures to hit: ${(tgt(s).length ? tgt(s) : [`motion ${s.motion.class} ${s.motion.mean ?? 0} px a frame`, `black/white ${(s.picture || {}).black}/${(s.picture || {}).white}`]).join('; ')}.`,
      `- Test: node scripts/lab.mjs test ${path.dirname(lab)} ${s.n} <attempt.mp4> (exit 2 on a miss; three misses = change the approach).`, ''] }),
    '## Learn', '', `Techniques, tools and test results wait in Megamind's tray for project "${J.project}" (research and make) and reach memory only with the watchdog's yes. The film's score joins every technique it used when the package is approved (megamind.mjs ladder).`, ''];
  fs.writeFileSync(path.join(lab, 'PLAN.md'), md.join('\n'));
  say(`Plan written: ${path.join(lab, 'PLAN.md')}. Pilot: shot ${order[0].n} (${order[0].motion.class}${H(order[0].n)[0] ? ', ' + H(order[0].n)[0].technique : ''}).${proj ? ` Joined project "${J.project}".` : ' No project yet: add --project <folder>.'}`);
}

// ---------------------------------------------------------------- self-test
async function selfTest() {
  if (spawnSync('ffmpeg', ['-version']).error) { console.log('lab self-test: ok (skipped: no ffmpeg)'); return; }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lab test ')), brain = path.join(tmp, 'brain'), self = fileURLToPath(import.meta.url), bad = [], ok = (c, m) => { if (!c) bad.push(m); };
  const env = { ...process.env, ODYSSEUS_BRAIN: brain }, run = (...a) => { const q = spawnSync(process.execPath, [self, ...a], { encoding: 'utf8', env, maxBuffer: 1 << 26 }); return { code: q.status, out: (q.stdout || '') + (q.stderr || '') }; };
  const ffm = (...a) => { const q = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...a], { encoding: 'utf8' }); if (q.status) bad.push('ffmpeg: ' + q.stderr.slice(-300)); };
  try {
    const tex = path.join(tmp, 'tex.png'); ffm('-f', 'lavfi', '-i', "color=c=gray:s=2560x1440,noise=alls=100:allf=t,gblur=sigma=4,format=rgb24,lutrgb=r='(val-128)*5+128':g='(val-128)*5+128':b='(val-128)*5+128'", '-frames:v', '1', tex);
    // shot 1: 3 s, an ease-in pan (x = 200 + 1000 (n/90)^2); shot 2: 1 s, a held negative; a hit 1 frame (33 ms) after the cut, over a noise floor
    const grade = 'colorlevels=romin=0.1:gomin=0.1:bomin=0.1:romax=0.9:gomax=0.9:bomax=0.9', snd = "aevalsrc=exprs='(random(0)-0.5)*(0.002+1.6*between(t\\,3.0334\\,3.09))':s=48000:d=4";
    const clip = (f, pan, g) => ffm('-loop', '1', '-framerate', '30', '-t', '3', '-i', tex, '-loop', '1', '-framerate', '30', '-t', '1', '-i', tex, '-f', 'lavfi', '-i', snd, '-filter_complex',
      `[0]crop=1280:720:x='${pan}':y=300,scale=640:360,setsar=1[a];[1]crop=1280:720:1200:0,negate,lutrgb=r=val*0.3:g=val*0.5,scale=640:360,setsar=1[b];[a][b]concat=n=2:v=1:a=0${g ? ',' + grade : ''},format=yuv420p[v]`,
      '-map', '[v]', '-map', '2:a', '-t', '4', '-r', '30', '-c:v', 'libx264', '-crf', '12', '-preset', 'veryfast', '-c:a', 'aac', '-b:a', '128k', f);
    const ref = path.join(tmp, 'ref.mp4'), plain = path.join(tmp, 'plain.mp4'), wrong = path.join(tmp, 'wrong.mp4'), good = path.join(tmp, 'good.mp4');
    clip(ref, '200+1000*(n/90)^2', true); clip(plain, '200+1000*(n/90)^2', false); clip(wrong, '200+11*n', false); ffm('-i', ref, '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-c:a', 'copy', good);
    if (bad.length) throw new Error(bad.join('\n'));
    const out = path.join(tmp, 'ref lab'), o1 = run(ref, '--out', out);
    ok(o1.code === 0, 'observe runs:\n' + o1.out.slice(-1500));
    const M = rd(path.join(out, 'lab', 'measures.json')), s1 = M.shots[0], s2 = M.shots[1];
    ok(M.shots.length === 2, 'two shots found: ' + M.shots.length);
    ok(s1 && s1.motion.class === 'ease-in', 'the classifier says ease-in for shot 1: ' + JSON.stringify(s1 && s1.motion));
    ok(s1 && /right/.test(s1.motion.dirName), 'the pan is read as a camera move to the right: ' + (s1 && s1.motion.dirName));
    ok(s2 && s2.motion.class === 'hold', 'the held shot is a hold: ' + (s2 && s2.motion.class));
    // the grade: colorlevels maps v to 25.5 + 0.8 v, so the graded black and white points sit there, within the tolerance
    const P = probe(plain), raw = picture(plain, 1.5, P), gr = picture(ref, 1.5, P);
    ok(Math.abs(gr.black - (25.5 + 0.8 * raw.black)) <= 8 && Math.abs(gr.white - (25.5 + 0.8 * raw.white)) <= 8 && NEAR.sat(raw.sat * 0.8, gr.sat), `the grade reads within tolerance: black ${gr.black} (want ${r1(25.5 + 0.8 * raw.black)}), white ${gr.white} (want ${r1(25.5 + 0.8 * raw.white)}), colour ${gr.sat} (want ${r1(raw.sat * 0.8)})`);
    const hit = M.onsets.find(x => x.kind === 'hit');
    ok(hit && hit.offset_ms >= 25 && hit.offset_ms <= 42, 'the hit reads ~33 ms after the cut: ' + JSON.stringify(M.onsets));
    ok(/ease-in/.test(fs.readFileSync(path.join(out, 'lab', 'LAB.md'), 'utf8')) && fs.existsSync(path.join(out, 'lab', 'motion.png')) && rd(path.join(out, 'lab', 'motion.json')).frames.length >= 100, 'LAB.md, motion.json and motion.png are written');
    const g = run('test', out, '1', good); ok(g.code === 0 && /PASS/.test(g.out), 'the same clip re-encoded passes shot 1:\n' + g.out.slice(-1500));
    const w = run('test', out, '1', wrong); ok(w.code === 2 && /\| motion class \| ease-in \| linear \|[^\n]*MISS/.test(w.out) && /black point[^\n]*MISS/.test(w.out), 'a linear, ungraded attempt exits 2:\n' + w.out.slice(-1500));
    run('test', out, '1', wrong); const w3 = run('test', out, '1', wrong); ok(w3.code === 2 && /change the approach/.test(w3.out), 'the third miss says change the approach');
    const b = run('better', out, '--pick', 'all=better'); ok(b.code === 0 && fs.existsSync(path.join(out, 'lab', 'BETTER.md')), 'better writes BETTER.md:\n' + b.out.slice(-600));
    const pj = path.join(tmp, 'film'); fs.mkdirSync(pj); fs.writeFileSync(path.join(pj, 'project.json'), '{"title":"film"}');
    const p = run('plan', out, '--project', pj); ok(p.code === 0 && /PILOT: Shot 1/.test(fs.readFileSync(path.join(out, 'lab', 'PLAN.md'), 'utf8')), 'plan puts the hardest shot (the ease-in pan) first:\n' + p.out.slice(-600));
    // Megamind: nothing is in memory before the yes; after it, the technique that passed leads the next hypotheses
    process.env.ODYSSEUS_BRAIN = brain; const Bs = await import('./brain-store.js?lab-test'), d = await Bs.open(), tech = 'keyframed camera move with an ease-in curve';
    ok(Bs.trayRows(d).some(r => r.project === 'film' && r.op.t === 'link') && !Bs.getNode(d, Bs.idOf(d, 'technique', tech)), 'what the lab learned waits in the tray (moved to the project), not in memory');
    Bs.commitTray(d, 'film', 'research'); Bs.commitTray(d, 'film', 'make');
    ok(Bs.neighbours(d, Bs.idOf(d, 'technique', tech)).some(e => e.rel === 'worked_in') && Bs.neighbours(d, Bs.idOf(d, 'technique', tech)).some(e => e.rel === 'failed_in') && Bs.neighbours(d, Bs.idOf(d, 'project', 'film')).some(e => e.rel === 'used'), 'after the yes: study -shows-> technique -worked_in/failed_in-> result, and the project used it');
    const H2 = hypothesise(d, Bs, M); ok(H2.shots[0].candidates[0].technique === tech && H2.shots[0].candidates[0].worked >= 1, 'the next hypotheses put the technique that worked first');
    d.close();
    const st = path.join(tmp, 'still lab'), sr = run(path.join(out, 'study', 'shot-001.jpg'), '--out', st); ok(sr.code === 0 && rd(path.join(st, 'lab', 'measures.json')).still, 'a still gets the picture measures:\n' + sr.out.slice(-600));
    // layers: a textured card slides in from the right (ease-out) over a flat white page: no camera, a designed layout, one moving region
    const lay = path.join(tmp, 'layout.mp4'); ffm('-f', 'lavfi', '-i', 'color=c=white:s=576x1024:d=2:r=30', '-i', tex, '-filter_complex', "[1]crop=300:200:0:0[c];[0][c]overlay=x='if(lt(t,1),100+476*(1-t)*(1-t),100)':y=300,format=yuv420p", '-t', '2', '-r', '30', '-c:v', 'libx264', '-crf', '14', '-preset', 'veryfast', lay);
    const Ly = layers(lay, { start: 0, end: 2 }, probe(lay));
    ok(Ly && !Ly.camera && Ly.designed && Ly.regions.some(r => r.moves && r.way === 'left' && /ease-out|overshoot/.test(r.motion.class)), 'a card sliding in over a flat page is a layer, not a camera move: ' + JSON.stringify(Ly));
    // tool picks: a text hypothesis never picks a character or reel-rules skill
    const tp = pickTool('burned-in text at 5 % of the height, cut or fade (no move)', 'captions'); ok(tp && !/diy-reel-rules|reel-gates/.test(tp), 'text picks a captions tool, not diy-reel-rules: ' + tp);
  } catch (e) { bad.push(String(e && e.message || e)); }
  finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  if (bad.length) { console.log('lab self-test: FAILED\n' + bad.join('\n')); process.exit(2); }
  console.log('lab self-test: ok (ease-in read, grade within tolerance, hit 1 frame after the cut, wrong attempt exits 2, three misses, better, plan, tray till the yes, a still, a sliding layer, text tool pick)');
}

// ---------------------------------------------------------------- the command (last, so every helper above is defined)
const cmd = (() => { try { return fs.realpathSync(path.resolve(process.argv[1] || '')) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })() ? pos[0] || '' : null;   // null when imported
if (cmd === null) { /* imported: the exports only */ }
else if (cmd === 'test-self') { if (!(await import('./brain-store.js')).sqliteOk()) fail('The Lab needs Node 22.5 or newer (node:sqlite).'); await selfTest(); process.exit(0); }
else if (cmd === 'test') await test(pos[1], pos[2], pos[3]);
else if (cmd === 'better') await better(pos[1]);
else if (cmd === 'plan') await plan(pos[1]);
else if (cmd) await observe(cmd);
else fail('Use: node scripts/lab.mjs <link|video|image|folder of frames> [--out folder]   (see the top of scripts/lab.mjs)');
