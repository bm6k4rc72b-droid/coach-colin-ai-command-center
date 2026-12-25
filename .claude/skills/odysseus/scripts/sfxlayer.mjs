#!/usr/bin/env node
// A thin effect made full, the way sound designers stack a hit, and seamless loops from one recording. ffmpeg only, free.
//   node scripts/sfxlayer.mjs hit <body.wav> <out.wav> [--low 55] [--click] [--tail 0.4]
//        the recording is the body; under it a low thump (a sine falling from --low Hz by about a third, 0.3 s), a 3 ms band-passed
//        click laid right on the body's start (never a click then silence), and a short room tail. Ends with sfxcheck.
//   node scripts/sfxlayer.mjs vary <in.wav> <folder> [--n 3]
//        takes for a repeated cue: each 20 to 40 cents up or down (time moves with it, 1 to 2 %), so no stamp repeats.
//   node scripts/sfxlayer.mjs loop <in.wav> <out.wav> [--seconds 8]
//        a bed that loops without a seam: two halves from different parts of the recording, crossfaded on an equal-power curve.
// Rules from owoevan-dev/sfx-skill (MIT), in our own words: layers are transient, body, low and tail; a recording is a layer,
// so it gets a thump under it; lesser layers sit about 12 dB under the main one; variants move pitch 20-40 cents.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { check, samples } from './sfxcheck.mjs';

const a = process.argv.slice(2), cmd = a[0], pos = a.filter((s, i) => i && !s.startsWith('--') && !a[i - 1].startsWith('--'));
const opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : (a[i + 1] === undefined || a[i + 1].startsWith('--') ? true : a[i + 1]); };
const ff = args => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { encoding: 'utf8' }); if (r.status !== 0) throw Error('ffmpeg: ' + String(r.stderr).trim().split('\n').pop()); };
const dur = f => +spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout.trim() || 0;
const report = f => { const F = check(samples(f), { hit: cmd === 'hit' }); console.log(F.length ? `Check: ${F.join('; ')}` : 'Check: clean (sfxcheck)'); return F.length ? 2 : 0; };

if (cmd === 'hit') {
  const [body, out] = pos; if (!body || !out || !fs.existsSync(body)) throw Error('node scripts/sfxlayer.mjs hit <body.wav> <out.wav> [--low 55] [--click] [--tail 0.4]');
  const low = +opt('low', 55), tail = +opt('tail', 0.4), L = [];
  // the layers start where the body starts (its first sample over a tenth of its peak), never before it
  const B = samples(body); let pk = 0; for (const v of B) pk = Math.max(pk, Math.abs(v)); const on = Math.round(B.findIndex(v => Math.abs(v) > pk / 10) / 48), dl = `adelay=${Math.max(0, on)}:all=1`;
  // the thump: 12 dB under the body, falling by about a third, gone in 0.3 s
  L.push(`aevalsrc='0.25*sin(2*PI*${low}*(t-0.15*t*t/0.3))*exp(-t*12)':s=48000:d=0.6,afade=t=out:st=0.4:d=0.2,${dl}[low]`);
  if (opt('click', false)) L.push(`anoisesrc=d=0.003:c=pink:a=0.5:r=48000,bandpass=f=3000:w=2000,volume=3dB,afade=t=out:st=0.001:d=0.002,${dl}[clk]`);
  const ins = ['[b]', '[low]', ...(opt('click', false) ? ['[clk]'] : [])];
  // the body's own cut end is smoothed and padded, so the mix never steps to silence where the recording stops
  const fc = `[0:a]aformat=sample_rates=48000:channel_layouts=mono,areverse,afade=t=in:d=0.03,areverse,apad=pad_dur=0.5[b];${L.join(';')};${ins.join('')}amix=inputs=${ins.length}:normalize=0:duration=longest,${tail > 0 ? `aecho=0.8:0.6:${Math.round(tail * 120)}:0.25,` : ''}highpass=f=20,alimiter=limit=0.89,atrim=0:${(Math.max(B.length / 48000, 0.6 + on / 1000) + tail + 0.1).toFixed(3)},afade=t=in:d=0.002,areverse,afade=t=in:d=0.15,areverse[o]`;
  ff(['-i', body, '-filter_complex', fc, '-map', '[o]', '-ar', '48000', out]);
  console.log(`Layered: ${out} (body + low thump${opt('click', false) ? ' + click' : ''}${tail > 0 ? ' + room tail' : ''})`);
  process.exit(report(out));
}
if (cmd === 'vary') {
  const [inp, dir] = pos; if (!inp || !dir || !fs.existsSync(inp)) throw Error('node scripts/sfxlayer.mjs vary <in.wav> <folder> [--n 3]');
  fs.mkdirSync(dir, { recursive: true }); const n = Math.min(8, +opt('n', 3)), b = path.basename(inp).replace(/\.[^.]+$/, '');
  for (let i = 1; i <= n; i++) {
    const cents = (i % 2 ? 1 : -1) * (20 + Math.round(20 * (i - 1) / Math.max(1, n - 1))), r = Math.pow(2, cents / 1200), f = path.join(dir, `${b}-v${i}.wav`);
    ff(['-i', inp, '-af', `aresample=48000,asetrate=${Math.round(48000 * r)},aresample=48000`, f]); // any input rate: to 48 kHz first
    console.log(`${path.basename(f)}: ${cents > 0 ? '+' : ''}${cents} cents`);
  }
  process.exit(0);
}
if (cmd === 'loop') {
  const [inp, out] = pos; if (!inp || !out || !fs.existsSync(inp)) throw Error('node scripts/sfxlayer.mjs loop <in.wav> <out.wav> [--seconds 8]');
  const S = +opt('seconds', 8), D = dur(inp), x = Math.min(1, S / 4); // crossfade length
  if (D < S + 2 * x) throw Error(`the recording is ${D.toFixed(1)} s: a ${S} s loop needs at least ${(S + 2 * x).toFixed(1)} s`);
  // part A from the start, part B from later on; B crossfades into A's head so the end flows into the start
  const h = S / 2 + x, bStart = Math.max(h, D - h - 0.01);
  ff(['-i', inp, '-filter_complex', `[0:a]atrim=0:${h},asetpts=N/SR/TB[a];[0:a]atrim=${bStart}:${bStart + h},asetpts=N/SR/TB[b];[b][a]acrossfade=d=${x}:c1=qsin:c2=qsin[m];[m]asplit[m1][m2];[m2]atrim=0:${x},asetpts=N/SR/TB[head];[m1]atrim=${x},asetpts=N/SR/TB[rest];[rest][head]acrossfade=d=${x}:c1=qsin:c2=qsin[o]`, '-map', '[o]', '-ar', '48000', out]);
  console.log(`Loop: ${out}, ${dur(out).toFixed(2)} s, ends where it starts (equal-power crossfades of ${x.toFixed(2)} s).`);
  process.exit(0);
}
console.log('node scripts/sfxlayer.mjs hit <body.wav> <out.wav> [--low 55] [--click] [--tail 0.4] | vary <in.wav> <folder> [--n 3] | loop <in.wav> <out.wav> [--seconds 8]');
process.exit(1);
