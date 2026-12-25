#!/usr/bin/env node
// Movement cycles measured: a sprite sheet, a GIF, a clip or a folder of frames checked against guides/motion-cycles.md.
//   node scripts/cycles.mjs sheet.png --cells 16 [--rows 1] [--kind walk|run|idle|jump|attack] [--fps 25] [--seconds 0.64] [--loop yes|no] [--out strip.png]
//   node scripts/cycles.mjs walk.gif | clip.mp4 | frames/     (every frame; a folder of numbered PNGs)
//   node scripts/cycles.mjs test
// Fails (exit 2) on: scale (height changes > 6 %, outside a jump or attack), ground (feet leave the shared ground line by > 2 px
// in a walk, run or idle), drift (the centre wanders > 8 % of the width in a cycle on the spot), duplicates (two neighbours the
// same picture), seam (the loop's last-to-first change is 0 or more than twice the usual change), cells (a sheet not a whole
// number of cells, or the character touching a cell edge: no padding), speed (frames / fps not the --seconds asked).
// The character is the alpha (or, with no alpha, what differs from the corner colour). Writes a strip with each frame's box and
// the ground line for the eye. The joint-by-joint look (rule 12) is still done by eye. Needs ffmpeg and ffprobe; nothing else.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ff = (args, opt = {}) => spawnSync('ffmpeg', ['-v', 'error', ...args], { maxBuffer: 1 << 30, ...opt });
function size(f) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f], { encoding: 'utf8' });
  const [w, h] = String(r.stdout).trim().split(/[,\s]+/).map(Number); if (!w || !h) throw Error(`cannot read ${f} as a picture or video (is ffmpeg installed?)`); return { w, h };
}
// every frame of a file as RGBA buffers
function frames(f) {
  const { w, h } = size(f), r = ff(['-i', f, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-']); const b = r.stdout, n = Math.floor(b.length / (w * h * 4));
  if (!n) throw Error(`no frames read from ${f}`); return { w, h, list: Array.from({ length: n }, (_, i) => b.subarray(i * w * h * 4, (i + 1) * w * h * 4)) };
}
// cut a sheet into cells
function cells(img, cols, rows) {
  const cw = img.w / cols, ch = img.h / rows, out = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const b = Buffer.alloc(cw * ch * 4); for (let y = 0; y < ch; y++) img.list[0].copy(b, y * cw * 4, ((r * ch + y) * img.w + c * cw) * 4, ((r * ch + y) * img.w + c * cw + cw) * 4); out.push(b);
  }
  return { w: cw, h: ch, list: out };
}
// what is the character: alpha, or distance from the corner colour
function measure(F) {
  const { w, h } = F, alpha = F.list.some(b => { for (let i = 3; i < b.length; i += 4) if (b[i] < 250) return true; return false; });
  return F.list.map(b => {
    const bg = [b[0], b[1], b[2]]; let x0 = w, x1 = -1, y0 = h, y1 = -1, sx = 0, n = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, on = alpha ? b[i + 3] > 128 : Math.abs(b[i] - bg[0]) + Math.abs(b[i + 1] - bg[1]) + Math.abs(b[i + 2] - bg[2]) > 60;
      if (on) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; sx += x; n++; } }
    return n ? { x0, x1, y0, y1, h: y1 - y0 + 1, w: x1 - x0 + 1, cx: sx / n, n } : null;
  });
}
const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 4) s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) + Math.abs(a[i + 3] - b[i + 3]); return s / (a.length / 4); };

export function check(F, o = {}) {
  const kind = o.kind || 'walk', loop = o.loop !== 'no', bad = [], good = [], M = measure(F), n = F.list.length;
  if (n < 2) return { bad: ['only one frame: a cycle needs at least 2'], good, M };
  const empty = M.map((m, i) => m ? -1 : i).filter(i => i >= 0); if (empty.length) bad.push(`empty frame(s): ${empty.map(i => i + 1).join(', ')}`);
  const V = M.filter(Boolean); if (!V.length) return { bad, good, M };
  const still = /^(walk|run|idle|sneak)$/.test(kind), H = V.map(m => m.h), hMax = Math.max(...H), hMin = Math.min(...H);
  if (!/^(jump|attack|fall|knock)/.test(kind)) { const v = (hMax - hMin) / hMax; if (v > 0.06) bad.push(`scale: the height changes ${(v * 100).toFixed(0)} % between frames (${hMin} to ${hMax} px); a cycle keeps one scale (more than 6 %)`); else good.push(`scale steady (${(v * 100).toFixed(1)} %)`); }
  if (still) { const g = V.map(m => m.y1), gm = Math.max(...g), off = M.map((m, i) => m && gm - m.y1 > 2 ? i + 1 : 0).filter(Boolean);
    // a run has flight frames: up to a quarter may leave the ground
    if (off.length > (kind === 'run' ? Math.ceil(n / 4) : 0)) bad.push(`ground: frame(s) ${off.join(', ')} leave the ground line by more than 2 px (floating feet)`); else good.push('feet on one ground line');
    const C = V.map(m => m.cx), dr = (Math.max(...C) - Math.min(...C)) / Math.max(...V.map(m => m.w)); if (dr > 0.08) bad.push(`drift: the body's centre wanders ${(dr * 100).toFixed(0)} % of its width across the cycle (on the spot it should stay put)`); else good.push('no sideways drift'); }
  const D = F.list.map((b, i) => i ? diff(F.list[i - 1], b) : 0).slice(1), dup = D.map((d, i) => d < 0.05 ? `${i + 1}-${i + 2}` : '').filter(Boolean);
  if (dup.length) bad.push(`duplicates: frames ${dup.join(', ')} are the same picture (a copy instead of an in-between)`); else good.push('every frame its own pose');
  if (loop) { const s = diff(F.list[n - 1], F.list[0]), med = [...D].sort((a, b) => a - b)[Math.floor(D.length / 2)] || 0;
    if (s < 0.05) bad.push('seam: the last frame is the first frame again (a held frame at the loop)');
    else if (med && s > 2 * med) bad.push(`seam: the loop jumps (last to first changes ${(s / med).toFixed(1)}x a usual step)`); else good.push('the loop closes smoothly'); }
  const edge = M.map((m, i) => m && (m.x0 === 0 || m.y0 === 0 || m.x1 === F.w - 1 || (m.y1 === F.h - 1 && o.sheet && !o.flush)) ? i + 1 : 0).filter(Boolean);
  if (o.sheet && edge.length) bad.push(`cells: the character touches the cell edge in frame(s) ${edge.join(', ')} (leave padding)`);
  if (o.fps && o.seconds) { const want = +o.seconds, got = n / +o.fps; if (Math.abs(got - want) > 0.02) bad.push(`speed: ${n} frames at ${o.fps} fps last ${got.toFixed(2)} s, not ${want} s; use ${(n / want).toFixed(2)} fps`); else good.push(`${n} frames at ${o.fps} fps = ${got.toFixed(2)} s`); }
  return { bad, good, M };
}
// the strip for the eye: each frame with its box and the ground line
function strip(F, M, out) {
  const { w, h } = F, n = F.list.length, W = w * n, b = Buffer.alloc(W * h * 4), g = Math.max(...M.filter(Boolean).map(m => m.y1));
  F.list.forEach((f, k) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = (y * w + x) * 4, d = (y * W + k * w + x) * 4, a = f[s + 3] / 255, bg = ((x >> 3) + (y >> 3)) % 2 ? 200 : 230;
    for (let c = 0; c < 3; c++) b[d + c] = Math.round(f[s + c] * a + bg * (1 - a)); b[d + 3] = 255; }
    const m = M[k]; const px = (x, y, r, gg, bb) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const d = (y * W + k * w + x) * 4; b[d] = r; b[d + 1] = gg; b[d + 2] = bb; };
    for (let x = 0; x < w; x++) px(x, g, 255, 0, 160);
    if (m) { for (let x = m.x0; x <= m.x1; x++) { px(x, m.y0, 0, 160, 255); px(x, m.y1, 0, 160, 255); } for (let y = m.y0; y <= m.y1; y++) { px(m.x0, y, 0, 160, 255); px(m.x1, y, 0, 160, 255); } }
    for (let y = 0; y < h; y++) px(w - 1, y, 90, 90, 90); });
  const raw = path.join(os.tmpdir(), `cycles-${process.pid}.rgba`); fs.writeFileSync(raw, b);
  ff(['-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${h}`, '-i', raw, '-vf', `scale=${Math.min(W * Math.max(1, Math.floor(1600 / W)), 3200)}:-1:flags=neighbor`, out]); fs.rmSync(raw, { force: true });
}

function load(src, o) {
  if (fs.statSync(src).isDirectory()) { const fl = fs.readdirSync(src).filter(f => /\.png$/i.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    if (!fl.length) throw Error(`no PNG frames in ${src}`); const L = fl.map(f => frames(path.join(src, f))); return { w: L[0].w, h: L[0].h, list: L.map(x => x.list[0]) }; }
  const F = frames(src);
  if (o.cells) { const cols = +o.cells, rows = +(o.rows || 1); if (F.w % cols || F.h % rows) throw Error(`cells: the sheet is ${F.w}x${F.h}, which is not ${cols} x ${rows} whole cells`); return cells(F, cols, rows); }
  return F;
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), o = {}, pos = [];
  for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) o[a[i].slice(2)] = a[i + 1] === undefined || a[i + 1].startsWith('--') ? true : a[++i]; else pos.push(a[i]);
  if (pos[0] === 'test') {
    let bad = 0; const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
    // synthetic walk: a 10x20 box on a 32x32 cell, legs that swing, on one ground line
    const mk = (n, f) => ({ w: 32, h: 32, list: Array.from({ length: n }, (_, k) => { const b = Buffer.alloc(32 * 32 * 4); f(k, (x, y) => { if (x >= 0 && y >= 0 && x < 32 && y < 32) { const i = (y * 32 + x) * 4; b[i] = 200; b[i + 1] = 80; b[i + 2] = 40; b[i + 3] = 255; } }); return b; }) });
    const body = (k, p, dy = 0, dx = 0, s = 1) => { for (let y = 6 + dy; y < 22; y++) for (let x = 11 + dx; x < 21 + dx; x++) p(x, Math.round(28 - (28 - y) * s)); const sw = Math.round(4 * Math.sin(k / 8 * 2 * Math.PI)); for (let y = 22; y <= 28; y++) { p(13 + dx + Math.round(sw * (y - 22) / 6), y + Math.min(0, dy)); p(18 + dx - Math.round(sw * (y - 22) / 6), y + Math.min(0, dy)); } };
    const walk = mk(8, (k, p) => body(k, p, k % 2));
    const r1 = check(walk, { kind: 'walk', fps: 12.5, seconds: 0.64, sheet: true });
    ok(!r1.bad.length, `a clean 8-frame walk passes (${r1.bad.join('; ') || r1.good.join(', ')})`);
    ok(check(mk(8, (k, p) => body(k, p, k === 3 ? -5 : 0)), { kind: 'walk' }).bad.some(b => /^ground/.test(b)), 'a floating frame fails the ground line');
    ok(check(mk(8, (k, p) => body(k, p, 0, 0, k === 5 ? 1.3 : 1)), { kind: 'walk' }).bad.some(b => /^scale/.test(b)), 'a frame drawn bigger fails the scale');
    ok(check(mk(8, (k, p) => body(k === 4 ? 3 : k, p)), { kind: 'walk' }).bad.some(b => /^duplicates/.test(b)), 'a copied frame fails as a duplicate');
    ok(check(mk(8, (k, p) => body(k, p, 0, k)), { kind: 'walk' }).bad.some(b => /^drift/.test(b)), 'a body that slides sideways fails the drift');
    ok(check(walk, { fps: 25, seconds: 0.64 }).bad.some(b => /^speed/.test(b) && /12\.50 fps/.test(b)), 'the wrong fps for the cycle length names the right one');
    ok(!check(mk(8, (k, p) => body(k, p, k === 3 ? -5 : 0, 0, k === 3 ? 0.8 : 1)), { kind: 'jump' }).bad.some(b => /^(scale|ground)/.test(b)), 'a jump may leave the ground and stretch');
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cycles-')), sheet = path.join(tmp, 'sheet.png'), raw = path.join(tmp, 's.rgba'), S = Buffer.alloc(256 * 32 * 4);
    walk.list.forEach((f, k) => { for (let y = 0; y < 32; y++) f.copy(S, (y * 256 + k * 32) * 4, y * 32 * 4, (y + 1) * 32 * 4); }); fs.writeFileSync(raw, S);
    ff(['-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '256x32', '-i', raw, sheet]);
    const R = spawnSync(process.execPath, [fileURLToPath(import.meta.url), sheet, '--cells', '8', '--fps', '12.5', '--seconds', '0.64', '--out', path.join(tmp, 'strip.png')], { encoding: 'utf8' });
    ok(R.status === 0 && /PASS/.test(R.stdout) && fs.existsSync(path.join(tmp, 'strip.png')), 'a real sprite sheet PNG is cut into cells, passes and gets its strip');
    const R2 = spawnSync(process.execPath, [fileURLToPath(import.meta.url), sheet, '--cells', '7'], { encoding: 'utf8' });
    ok(R2.status !== 0 && /whole cells/.test(R2.stdout + R2.stderr), 'a cell count that does not divide the sheet is refused');
    fs.rmSync(tmp, { recursive: true, force: true });
    process.exit(bad ? 2 : 0);
  }
  const src = pos[0]; if (!src || !fs.existsSync(src)) { console.log('node scripts/cycles.mjs <sheet.png --cells N | clip.gif | clip.mp4 | frames/> [--kind walk|run|idle|jump|attack] [--fps 25] [--seconds 0.64] [--loop no] [--out strip.png]'); process.exit(1); }
  const F = load(src, o), r = check(F, { ...o, sheet: !!o.cells });
  const out = o.out && o.out !== true ? o.out : src.replace(/[\\/]$/, '').replace(/\.[a-z0-9]+$/i, '') + '.cycle.png'; strip(F, r.M, out);
  console.log(`${F.list.length} frames, ${F.w}x${F.h} each, kind ${o.kind || 'walk'}`);
  r.good.forEach(g => console.log('  ok    ' + g)); r.bad.forEach(b => console.log('  FAIL  ' + b));
  console.log(`Strip for the eye: ${out}`);
  console.log(r.bad.length ? `NOT PASSED: ${r.bad.length} problem(s). Fix those frames, then look at every frame (guides/motion-cycles.md, rule 12).` : 'PASS on the numbers. Now look at every frame and the loop at half speed (guides/motion-cycles.md, rule 12).');
  process.exit(r.bad.length ? 2 : 0);
}
