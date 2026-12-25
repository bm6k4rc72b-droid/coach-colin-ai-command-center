// node scripts/flight.mjs film.mp4 [--json out.json] [--fps 30]
// node scripts/flight.mjs test
// The "something moves every frame" gate for continuous-flight cartoon Shorts (guides/flight.md).
// Measures, frame by frame: how much of the picture moves on its own (after taking the camera's own move out),
// dead frames where nothing moves, the longest dead stretch, how often the composition changes, and hard cuts.
// Targets are what 3 in 4 of 19 measured continuous-flight Shorts reach (study: @caesarscales' Ricks Clips kit, MIT).
// Our measurement is block matching in plain JavaScript, not the study's optical flow, so a value near its target is a
// borderline, not a pass. Caption band (57-77 % of the height) is left out, so caption pops do not count as motion.
// Exit 1 when a target fails. Needs ffmpeg.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const argv = process.argv.slice(2);
if (argv[0] === 'test') {
  // three small clips made here: a frozen picture, the same picture panned like a gliding camera, and a box that pops in, slides and pops out once a second
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'flight-')), me = fileURLToPath(import.meta.url), bad = [];
  const still = "nullsrc=size=720x1280:rate=30,trim=end_frame=1,geq=lum='128+50*sin(X/23)+45*sin(Y/17)+40*sin((X+2*Y)/31)+35*sin((3*X-Y)/41)':cb=128:cr=128,loop=loop=89:size=1:start=0,setpts=N/30/TB"; // one picture of soft waves: texture in every direction, no repeat a block could lock onto
  const make = (name, args) => { const out = path.join(tmp, name); const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args, '-t', '3', '-pix_fmt', 'yuv420p', out], { encoding: 'utf8' }); if (r.status !== 0) { console.error('flight self-test: ffmpeg could not make ' + name + '\n' + r.stderr); process.exit(1); } return out; };
  const run = clip => { const j = clip + '.json', r = spawnSync(process.execPath, [me, clip, '--json', j], { encoding: 'utf8' }); return { code: r.status, out: r.stdout, ...(fs.existsSync(j) ? JSON.parse(fs.readFileSync(j, 'utf8')) : {}) }; };
  const ok = (c, t) => { if (!c) bad.push(t); };
  const a = run(make('still.mp4', ['-f', 'lavfi', '-i', still + ',scale=360:640']));
  ok(a.code === 1 && a.results && a.results['dead frames %'] > 90, 'a frozen picture misses the dead-frame target and exits 1');
  ok(a.advice && a.advice['camera moving %'] < 5 && a.advice['actions starting per s'] === 0, 'a frozen picture has no camera move and no action starting');
  const b = run(make('pan.mp4', ['-f', 'lavfi', '-i', still + ",crop=360:640:x='4*n':y=0"]));
  ok(b.results && b.results['anything moving %'] > 90 && b.results['dead frames %'] < 5, 'a panned picture counts as moving on every frame');
  ok(b.advice && b.advice['camera moving %'] > 90, 'a panned picture reads as a moving camera');
  ok(/camera moving %/.test(b.out) && /actions starting per s/.test(b.out), 'both advice lines are printed');
  const c = run(make('box.mp4', ['-f', 'lavfi', '-i', still + ',scale=360:640', '-f', 'lavfi', '-i', 'color=c=white:size=120x120:rate=30', '-filter_complex', "[0][1]overlay=x='20+12*mod(n,30)':y=200:enable='lt(mod(n,30),10)'"]));
  ok(c.advice && c.advice['actions starting per s'] >= 1.3 && c.advice['actions starting per s'] <= 2, 'a box that pops in, slides and pops out once a second counts its 5 pops in 3 s, not every frame of the slide (got ' + (c.advice && c.advice['actions starting per s']) + ')');
  ok(c.advice && c.advice['camera moving %'] < 20, 'a box moving over a fixed picture is not a camera move');
  fs.rmSync(tmp, { recursive: true, force: true });
  if (bad.length) { console.log('flight self-test: FAILED\n' + bad.join('\n')); process.exit(1); }
  console.log('flight self-test: ok (frozen picture, panned picture, a box popping in and out)'); process.exit(0);
}
const file = argv.find(a => !a.startsWith('--') && !/^\d/.test(a));
const opt = k => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : undefined; };
if (!file || !fs.existsSync(file)) { console.error('Usage: node scripts/flight.mjs film.mp4 [--json out.json]'); process.exit(2); }
const FPS = +(opt('fps') || 30);

const W = 180, H = 320, B = 12, R = 4;          // grey frame (the study's 180x320), block size, search radius (pixels)
const capA = Math.floor(0.57 * H), capB = Math.floor(0.77 * H);
const blocks = [];
for (let y = R; y + B + R <= H; y += B) for (let x = R; x + B + R <= W; x += B) {
  if (y + B > capA && y < capB) continue;
  blocks.push([x, y]);
}

function frames(onFrame, w = W, h = H, fmt = 'gray', ch = 1) {
  return new Promise((res, rej) => {
    const p = spawn('ffmpeg', ['-v', 'error', '-i', file, '-vf', `fps=${FPS},scale=${w}:${h}:flags=area`, '-pix_fmt', fmt, '-f', 'rawvideo', '-'], { stdio: ['ignore', 'pipe', 'inherit'] });
    let buf = Buffer.alloc(0); const n = w * h * ch;
    p.stdout.on('data', d => { buf = Buffer.concat([buf, d]); while (buf.length >= n) { onFrame(new Uint8Array(buf.subarray(0, n))); buf = buf.subarray(n); } });
    p.on('close', c => c === 0 ? res() : rej(new Error('ffmpeg failed')));
  });
}

// one block's motion between two frames: best shift by sum of absolute differences, with a texture check
function match(a, b, bx, by) {
  let best = Infinity, bdx = 0, bdy = 0, zero = 0, tex = 0, mean = 0;
  for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) mean += a[(by + y) * W + bx + x];
  mean /= B * B;
  for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) tex += Math.abs(a[(by + y) * W + bx + x] - mean);
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    let s = 0;
    const still = dx === 0 && dy === 0; // the unmoved block is always summed whole: it says whether the block changed at all
    // stop a shift only once it is worse than the best. (Stopping at "as bad" left a later shift unsummed at 0 whenever an earlier one matched
    // exactly, so a clean pan read as no move at all.)
    for (let y = 0; y < B && (s <= best || still); y++) { const ra = (by + y) * W + bx, rb = (by + y + dy) * W + bx + dx; for (let x = 0; x < B; x++) s += Math.abs(a[ra + x] - b[rb + x]); }
    if (dx === 0 && dy === 0) zero = s;
    if (s < best || (s === best && dx * dx + dy * dy < bdx * bdx + bdy * bdy)) { best = s; bdx = dx; bdy = dy; }
  }
  return { dx: bdx, dy: bdy, sad: best / (B * B), zero: zero / (B * B), tex: tex / (B * B) };
}

// least-squares similarity transform (scale, rotation, shift) through the block centres, two passes with outliers dropped
function fit(P, V) {
  let idx = P.map((_, i) => i), m = null;
  for (let pass = 0; pass < 3; pass++) {
    if (idx.length < 4) break;
    let cx = 0, cy = 0, ux = 0, uy = 0;
    for (const i of idx) { cx += P[i][0]; cy += P[i][1]; ux += P[i][0] + V[i][0]; uy += P[i][1] + V[i][1]; }
    cx /= idx.length; cy /= idx.length; ux /= idx.length; uy /= idx.length;
    let sxx = 0, a = 0, bb = 0;
    for (const i of idx) { const x = P[i][0] - cx, y = P[i][1] - cy, u = P[i][0] + V[i][0] - ux, v = P[i][1] + V[i][1] - uy; sxx += x * x + y * y; a += x * u + y * v; bb += x * v - y * u; }
    const p = a / (sxx || 1), q = bb / (sxx || 1);
    m = { p, q, tx: ux - (p * cx - q * cy), ty: uy - (q * cx + p * cy) };
    const err = P.map((pt, i) => Math.hypot(pt[0] + V[i][0] - (m.p * pt[0] - m.q * pt[1] + m.tx), pt[1] + V[i][1] - (m.q * pt[0] + m.p * pt[1] + m.ty)));
    idx = idx.filter(i => err[i] <= 1.0);
  }
  return m || { p: 1, q: 0, tx: 0, ty: 0 };
}

const rows = []; let prev = null; const hist = [];
// the study's composition measure: three 16-bin colour histograms of a 36x64 picture
const histOf = f => { const h = new Float32Array(48), n = f.length / 3; for (let i = 0; i < f.length; i += 3) { h[f[i] >> 4]++; h[16 + (f[i + 1] >> 4)]++; h[32 + (f[i + 2] >> 4)]++; } return h.map(v => v / n); };
await frames(f => hist.push(histOf(f)), 36, 64, 'rgb24', 3);
await frames(f => {
  if (!prev) { prev = f; return; }
  const P = [], V = [], M = [];
  for (const [x, y] of blocks) { const r = match(prev, f, x, y); P.push([x + B / 2, y + B / 2]); V.push([r.dx, r.dy]); M.push(r); }
  const textured = M.map(r => r.tex > 3);
  const tP = P.filter((_, i) => textured[i]), tV = V.filter((_, i) => textured[i]);
  const m = tP.length >= 4 ? fit(tP, tV) : { p: 1, q: 0, tx: 0, ty: 0 };
  const scale = Math.hypot(m.p, m.q), rot = Math.atan2(m.q, m.p) * 180 / Math.PI;
  const camMag = Math.hypot(m.tx + (m.p - 1) * W / 2 - m.q * H / 2, m.ty + m.q * W / 2 + (m.p - 1) * H / 2) + Math.abs(scale - 1) * 90;
  // a block moves on its own when it changed and its own motion is not the camera's
  let moving = 0;
  M.forEach((r, i) => {
    const changed = r.zero > 1.5;
    if (!changed) return;
    const ex = m.p * P[i][0] - m.q * P[i][1] + m.tx - P[i][0], ey = m.q * P[i][0] + m.p * P[i][1] + m.ty - P[i][1];
    const resid = Math.hypot(V[i][0] - ex, V[i][1] - ey);
    if (resid > 0.5 || (r.sad > 6 && r.sad > 0.6 * r.zero)) moving++;   // moved differently, or changed in a way no shift explains (FX, flicker, mouths)
  });
  rows.push({ cam: camMag, local: moving / M.length, scale, rot });
  prev = f;
});

const N = rows.length, dur = (N + 1) / FPS;
const deadF = rows.map(r => r.cam <= 0.08 && r.local <= 0.01);
let run = 0, longest = 0; for (const d of deadF) { run = d ? run + 1 : 0; longest = Math.max(longest, run); }
// composition changes: colour histograms 8 frames apart; a hard cut when one frame holds most of the change
const d1 = [], d8 = [];
for (let i = 1; i < hist.length; i++) d1.push(hist[i].reduce((s, v, k) => s + Math.abs(v - hist[i - 1][k]), 0));
for (let i = 8; i < hist.length; i++) d8.push(hist[i].reduce((s, v, k) => s + Math.abs(v - hist[i - 8][k]), 0));
const ev = [];
for (let i = 0; i < d8.length;) {
  if (d8[i] > 0.9) { let j = i; while (j < d8.length && d8[j] > 0.9) j++; const seg = d1.slice(i, j + 8); const sum = seg.reduce((s, v) => s + v, 0) || 1e-6; ev.push(Math.max(...seg) / sum > 0.5 ? 'cut' : 'soft'); i = j + 8; }
  else i++;
}
const pct = a => 100 * a.filter(Boolean).length / Math.max(a.length, 1);
const res = [
  ['anything moving %', pct(rows.map(r => r.cam > 0.08 || r.local > 0.01)), '>=', 95],
  ['moving on its own %', pct(rows.map(r => r.local > 0.01)), '>=', 91],
  ['dead frames %', pct(deadF), '<=', 4.5],
  ['longest dead stretch s', longest / FPS, '<=', 0.7],
  ['share of the picture moving %', 100 * rows.reduce((s, r) => s + r.local, 0) / Math.max(N, 1), '>=', 30],
  ['new composition every s', dur / Math.max(ev.length, 1), '<=', 2.2],
  ['hard cuts', ev.filter(e => e === 'cut').length, '<=', 2],
];
// an action starting: the share of the picture moving on its own rises 1.2 points or more above its mean over the six frames before,
// counted at most once in 6 frames. A thing popping in or out counts, as it does to the eye. (The study counts one-frame jumps of its optical flow; block matching is too coarse for that.)
let starts = 0, lastStart = -99;
for (let i = 1; i < N; i++) { const a = Math.max(0, i - 6); let m = 0; for (let k = a; k < i; k++) m += rows[k].local; m /= i - a;
  if (rows[i].local - m > 0.012 && i - lastStart > 6) { starts++; lastStart = i; } }
const advisory = [
  ['camera moving %', pct(rows.map(r => r.cam > 0.08)), '>=', 83],
  ['actions starting per s', starts / Math.max(dur, 1e-6), '>=', 1.2],
  ['camera rolling %', pct(rows.map(r => Math.abs(r.rot) > 0.03)), '>=', 25],
  ['pulling back %', pct(rows.map(r => r.scale < 0.9992)), '>=', 14],
];
let fails = 0;
console.log(`${file}: ${dur.toFixed(1)} s, ${N + 1} frames`);
for (const [name, val, op, t] of res) {
  const ok = op === '>=' ? val >= t : val <= t; fails += !ok;
  const near = ok && Math.abs(val - t) <= Math.max(Math.abs(t) * 0.08, 0.3);
  console.log(`${ok ? (near ? 'NEAR' : 'PASS') : 'FAIL'}  ${name.padEnd(30)} ${val.toFixed(2).padStart(7)}   (target ${op} ${t})`);
}
for (const [name, val, op, t] of advisory) console.log(`${val >= t ? 'ok  ' : 'low '}  ${name.padEnd(30)} ${val.toFixed(2).padStart(7)}   (advice ${op} ${t})`);
console.log(fails ? `\n${fails} target(s) missed. Add story actions, people reacting, background life (weather, flames, crowds) and foreground objects the camera glides past, and change the composition more often. Moving the camera more is not the fix.` : '\nAll targets met.');
if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify({ file, seconds: dur, results: Object.fromEntries(res.map(r => [r[0], +r[1].toFixed(3)])), advice: Object.fromEntries(advisory.map(r => [r[0], +r[1].toFixed(3)])), fails }, null, 1));
process.exit(fails ? 1 : 0);
