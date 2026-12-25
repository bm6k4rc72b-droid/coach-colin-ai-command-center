#!/usr/bin/env node
// Grain that never kicks a still shot. An overlay grain (a texture moved to a new random spot every frame) is right on a moving
// picture and wrong on a near-still one: there the jump reads as the frame kicking (gate, 2026-12-09). So the grain follows
// the picture: measure the picture's own move per frame and hold the grain offset while the picture moves less than --lim,
// for runs of --run frames or more. Two exceptions, both learned on Ramayana Part 1 (2026-12-10):
//   - identical frames in the middle of the film (3 or more in a row, a freeze-hold) keep their grain moving: held grain there
//     makes identical frames and motioncheck reports a FREEZE;
//   - a still run that reaches the last frame (an end card) keeps its grain held: restarting it there trips REPEAT.
//   node scripts/grainhold.mjs base.mp4 --out grain.json [--lim 0.5] [--run 6] [--speed speed.json]
//     base.mp4: the picture WITHOUT grain (the render the grain goes over). grain.json: one number per frame, the grain frame
//     to show (the same number as the frame before = held). The overlay picks its grain offset from it (guides/remotion.md).
//     --lim is in pixels of the picture squashed to 128 x 128: 0.5 is about 4 px a frame on a 1080-wide film.
//   node scripts/grainhold.mjs test
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { spectrum, shift } from './phase.js';

const N = 128;
// the picture's own move per frame (0 for the first), in 128-px units
export function measure(file) {
  const r = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-i', file, '-vf', `scale=${N}:${N}:flags=area,format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 2 ** 31 });
  if (r.error) throw new Error('ffmpeg is not installed or not found (node scripts/doctor.mjs says how to install it).');
  const F = Math.floor((r.stdout ? r.stdout.length : 0) / (N * N)); if (!F) throw new Error(`ffmpeg could not read ${file}: ${String(r.stderr || '').slice(0, 200)}`);
  const speed = [0]; let prev = spectrum(r.stdout, 0, N);
  for (let k = 1; k < F; k++) {
    // identical frames give no peak to read: their move is 0
    let same = true; for (let i = 0; i < N * N; i++) if (r.stdout[k * N * N + i] !== r.stdout[(k - 1) * N * N + i]) { same = false; break; }
    const cur = spectrum(r.stdout, k * N * N, N);
    if (same) speed.push(0); else { const s = shift(prev, cur); speed.push(Math.hypot(s.x, s.y)); }
    prev = cur;
  }
  return speed;
}

// speed per frame -> the grain frame to show per frame
export function holdPlan(speed, { lim = 0.5, run = 6 } = {}) {
  const F = speed.length, zero = speed.map(s => s < 0.0005), dead = zero.map(() => false);
  // identical pictures, 3+ in a row, not reaching the end: grain keeps moving (else FREEZE)
  for (let k = 0; k < F;) { let e = k; while (e < F && zero[e] === zero[k]) e++; if (zero[k] && e - k >= 3 && e < F) for (let j = k; j < e; j++) dead[j] = true; k = e; }
  const slow = speed.map((s, k) => s < lim && !dead[k]), hold = slow.slice();
  // a slow stretch shorter than --run frames is part of a move: grain moves
  for (let k = 0; k < F;) { let e = k; while (e < F && slow[e] === slow[k]) e++; if (slow[k] && e - k < run) for (let j = k; j < e; j++) hold[j] = false; k = e; }
  const g = []; for (let k = 0; k < F; k++) g.push(hold[k] && k > 0 ? g[k - 1] : k);
  return g;
}

function selfTest() {
  const bad = [], t = (name, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) bad.push(`${name}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); };
  const held = g => g.filter((v, k) => k > 0 && v === g[k - 1]).length;
  t('a moving picture: grain moves every frame', held(holdPlan(Array(20).fill(2))), 0);
  t('a slow drift of 8 frames: grain held', holdPlan([0, 2, 2, .01, .01, .01, .01, .01, .01, .01, .01, 2, 2]).slice(2, 11), [2, 2, 2, 2, 2, 2, 2, 2, 2]);
  t('a slow stretch of 4 frames is part of the move', held(holdPlan([0, 2, .1, .1, .1, .1, 2, 2])), 0);
  const mid = holdPlan([0, 2, 2, 0, 0, 0, 0, 0, 0, 2, 2, 2]);
  t('identical frames mid-film keep the grain moving (no FREEZE)', held(mid), 0);
  const end = holdPlan([0, 2, 2, 2, 0.2, 0, 0, 0, 0, 0, 0, 0]);
  t('a still run to the last frame keeps the grain held (no REPEAT)', end.slice(4), [3, 3, 3, 3, 3, 3, 3, 3]);
  // the measurement: a still clip reads 0, a pan reads its speed
  if (!spawnSync('ffmpeg', ['-version']).error) {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'grainhold test ')), tex = path.join(d, 'tex.png'), clip = path.join(d, 'pan.mp4');
    try {
      spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=gray:s=2048x2048,noise=alls=100:allf=t,gblur=sigma=6', '-frames:v', '1', tex]);
      spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-loop', '1', '-framerate', '30', '-i', tex, '-vf', "crop=1024:1024:x='if(lt(n,10),100+n,110+(n-10)*32)':y=100,scale=512:512:flags=area,format=yuv420p", '-t', '1', '-c:v', 'libx264', '-crf', '4', '-preset', 'veryfast', clip]);
      const s = measure(clip); const drift = s.slice(2, 9), pan = s.slice(12, 28);
      t('a 0.5 px drift on 512 reads small but not zero', drift.every(v => v > 0.02 && v < 0.2), true);
      t('a 16 px pan on 512 measures about 4 on 128', pan.every(v => v > 3.5 && v < 4.5), true);
      const g = holdPlan(s); t('the slow opening holds, the pan moves', [held(g.slice(0, 10)) >= 8, held(g.slice(12)) === 0], [true, true]);
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  }
  if (bad.length) { console.log('grainhold self-test: FAILED\n' + bad.join('\n')); process.exit(2); }
  console.log('grainhold self-test: ok (held on slow runs, short runs move, no FREEZE mid-film, no REPEAT on the end card, measured)');
}

const main = !!process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b); } catch { return path.resolve(a) === b; } })(process.argv[1], fileURLToPath(import.meta.url));
if (main) {
  const argv = process.argv.slice(2), opt = k => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : null; };
  if (argv[0] === 'test') selfTest();
  else if (argv[0] && opt('out')) {
    if (!fs.existsSync(argv[0])) { console.error('No file ' + argv[0]); process.exit(1); }
    let speed; try { speed = measure(argv[0]); } catch (e) { console.error(e.message); process.exit(1); }
    const lim = +(opt('lim') || 0.5), run = +(opt('run') || 6), g = holdPlan(speed, { lim, run });
    fs.writeFileSync(opt('out'), JSON.stringify(g));
    if (opt('speed')) fs.writeFileSync(opt('speed'), JSON.stringify(speed.map(s => +s.toFixed(3))));
    const held = g.filter((v, k) => k > 0 && v === g[k - 1]).length;
    console.log(`${g.length} frames, grain held on ${held} (picture moving under ${lim} for ${run}+ frames) -> ${opt('out')}. Check the result: motioncheck.mjs on the finished film shows no CADENCE, FREEZE or REPEAT from the grain.`);
  } else { console.log('node scripts/grainhold.mjs base.mp4 --out grain.json [--lim 0.5] [--run 6] [--speed speed.json]   |   node scripts/grainhold.mjs test'); process.exit(1); }
}
