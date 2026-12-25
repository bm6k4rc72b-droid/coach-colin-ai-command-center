#!/usr/bin/env node
// Checks every sound effect file before it goes in a film: the faults a listener hears as cheap, measured, no model needed.
//   node scripts/sfxcheck.mjs <file or folder> [--hit] [--loop]   exit 2 when any file has a fault; --loop: beds that loop, full level at both ends
//   --hit: impacts, slams and punches also get the hit-shape checks (a slow build-up, a second attack)
// Faults: silent (peak under -60 dBFS); a loud first or last sample (a click at the cut, over -40 dB re peak); clipping
// (a sample over full scale, or 3 equal samples at 0.99 or more); DC offset (over -40 dB re peak); a gap of exact zeros over
// 4 ms inside the sound; a cut tail (still falling at the end and ending above -50 dB re peak); clicks (a 1 ms burst of
// edge energy 18 dB over both neighbours, away from the attack).
// Ported in our own words from earshot's model-free check (Leonxlnx/earshot, MIT: forge/sfx.py, forge/polish.py).
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const fadeEnds = x => { const y = Float32Array.from(x), n = Math.min(480, y.length >> 1); for (let i = 0; i < n; i++) { y[i] *= i / n; y[y.length - 1 - i] *= i / n; } return y; };
const SR = 48000, db =x => 20 * Math.log10(Math.max(x, 1e-12));
export function samples(f) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-vn', '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
  if (r.status !== 0) throw Error(`ffmpeg could not read ${f}`);
  const b = r.stdout; return new Float32Array(b.buffer, b.byteOffset, Math.floor(b.length / 4));
}
// frame levels in dB over h samples
const frames = (x, h) => { const e = []; for (let i = 0; i + h <= x.length; i += h) { let s = 0; for (let k = 0; k < h; k++) s += x[i + k] * x[i + k]; e.push(10 * Math.log10(s / h + 1e-24)); } return e; };

export function check(x, { hit = false, loop = false } = {}) {
  if (loop) return check(fadeEnds(x), { hit: false }).filter(f => !/^(edge|cut tail)/.test(f)); // a loop runs edge to edge on purpose
  const faults = []; let peak = 0, sum = 0;
  for (const v of x) { const a = Math.abs(v); if (a > peak) peak = a; sum += v; }
  if (!x.length || db(peak) < -60) return ['silent: the loudest sample is under -60 dBFS'];
  const rel = d => peak * Math.pow(10, d / 20);
  if (Math.abs(x[0]) > rel(-40) || Math.abs(x[x.length - 1]) > rel(-40)) faults.push('edge: the first or last sample is loud (over -40 dB re peak), it clicks at the cut: fade a few ms in and out');
  let over = 0, run = 1, flat = 0;
  for (let i = 0; i < x.length; i++) { if (Math.abs(x[i]) > 1) over++; if (i && x[i] === x[i - 1] && Math.abs(x[i]) >= 0.99) { if (++run >= 3) flat++; } else run = 1; }
  if (over || flat) faults.push(`clipping: ${over ? over + ' samples over full scale' : ''}${over && flat ? ', ' : ''}${flat ? 'flat tops at full scale' : ''}: lower the level and render again`);
  if (Math.abs(sum / x.length) > rel(-40)) faults.push(`DC offset: the wave sits ${db(Math.abs(sum / x.length) / peak).toFixed(0)} dB re peak off zero: high-pass at 20 Hz`);
  // exact zeros inside the sound (between its first and last non-zero sample)
  // (only the audible part: a tail fading at the last bits of a 16-bit file steps to zero and back, which no ear hears)
  const loud = rel(-60); let a = 0, b = x.length - 1; while (a < b && Math.abs(x[a]) < loud) a++; while (b > a && Math.abs(x[b]) < loud) b--;
  for (let i = a, z = 0; i <= b; i++) { z = x[i] === 0 ? z + 1 : 0; if (z > SR * 0.004) { faults.push(`gap: ${((i - z + 1) / SR).toFixed(3)} s has over 4 ms of digital silence inside the sound`); break; } }
  // a cut tail: the level still falling over the last 150-40 ms, and the end still loud
  const ms = SR / 1000, L = frames(x, 10 * ms), P = db(peak) - 3; // 10 ms RMS frames; a sine's RMS is 3 dB under its peak
  if (L.length >= 16) {
    const t1 = L.length - 15, t2 = L.length - 4, slope = (L[t2] - L[t1]) / ((t2 - t1) * 0.01), end = Math.max(...L.slice(-4));
    if (slope < -20 && end > P - 50) faults.push(`cut tail: the sound is still dying away (${slope.toFixed(0)} dB/s) when it stops, ${(end - P).toFixed(0)} dB under its peak: let it ring out or fade`);
  }
  // clicks: second-difference energy in 1 ms frames, a lone spike over both neighbours, not at the attack
  const d2 = new Float32Array(x.length); for (let i = 1; i < x.length - 1; i++) d2[i] = x[i + 1] - 2 * x[i] + x[i - 1];
  const D = frames(d2, ms), E = frames(x, ms); let att = 0; for (let i = 1; i < E.length; i++) if (E[i] > E[att]) att = i;
  for (let i = 1; i < D.length - 1; i++) {
    if (Math.abs(i - att) <= 3 || D[i] < db(peak) - 60 || D[i] - D[i - 1] < 18 || D[i] - D[i + 1] < 18 || Math.abs(D[i - 1] - D[i + 1]) > 8) continue;
    let tot = 0, top = [0, 0]; for (let k = i * ms; k < (i + 1) * ms; k++) { const e = d2[k] * d2[k]; tot += e; if (e > top[0]) top = [e, top[0]]; else if (e > top[1]) top[1] = e; }
    if (tot && (top[0] + top[1]) / tot >= 0.6) { faults.push(`click at ${(i / 1000).toFixed(3)} s: a one-sample jump the ear hears as a tick`); break; }
  }
  if (hit) {
    // build-up: from -30 dB to -6 dB re the loudest frame in more than 100 ms reads as a swell, not a hit
    // on 10 ms frames: 1 ms frames ripple with a low note's cycles
    const top = Math.max(...L), pk = L.indexOf(top), a30 = L.findIndex(v => v > top - 30), a6 = L.findIndex(v => v > top - 6);
    if (a30 >= 0 && (a6 - a30) * 10 > 100) faults.push(`slow attack: ${(a6 - a30) * 10} ms from -30 to -6 dB; a hit lands in under 100 ms`);
    // a second attack: after the hit dips 10 dB, it climbs back within 6 dB of the peak inside 0.5 s
    let dipped = false; for (let i = pk + 1; i < Math.min(L.length, pk + 50); i++) { if (L[i] < top - 10) dipped = true; else if (dipped && L[i] > top - 6) { faults.push(`second attack at ${(i / 100).toFixed(2)} s: two hits stacked in one sound`); break; } }
  }
  return faults;
}

const AUDIO = /\.(wav|mp3|ogg|flac|m4a|aiff?|webm)$/i;
if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), hit = a.includes('--hit'), loop = a.includes('--loop'), target = a.find(s => !s.startsWith('--'));
  if (!target || !fs.existsSync(target)) { console.log('node scripts/sfxcheck.mjs <file or folder> [--hit]'); process.exit(1); }
  const files = fs.statSync(target).isDirectory() ? fs.readdirSync(target).filter(f => AUDIO.test(f)).sort().map(f => path.join(target, f)) : [target];
  if (!files.length) { console.log(`No sound files in ${target}.`); process.exit(1); }
  let bad = 0;
  for (const f of files) { const F = check(samples(f), { hit, loop }); if (F.length) bad++; console.log(`${F.length ? 'FAIL' : 'ok  '}  ${path.basename(f)}${F.length ? '\n      ' + F.join('\n      ') : ''}`); }
  console.log(`${files.length - bad} of ${files.length} clean.`);
  process.exit(bad ? 2 : 0);
}
