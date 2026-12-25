#!/usr/bin/env node
// Mix and check the sound of a video. See guides/sound.md. Needs ffmpeg.
//   node scripts/mix.mjs --check film.mp4 [--for youtube]
//   node scripts/mix.mjs --voice voice.wav [--music song.mp3] [--sfx effects.wav] [--ambience room.wav] mix.wav [--for reels]
//     [--music-gain -16] [--duck 10] [--clean light|normal|off]
// The voice is cleaned (low cut, light noise cut, de-ess, gentle compression), the music dips under the voice,
// and the whole mix is set to the platform's loudness in two passes, with peaks kept under the limit.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const argv = process.argv.slice(2), a = { _: [] };
for (let i = 0; i < argv.length; i++) argv[i].startsWith('--') ? a[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true : a._.push(argv[i]);

// loudness targets: integrated LUFS and true peak (dBTP)
const TARGET = {
  youtube: [-14, -1], shorts: [-14, -1], reels: [-14, -1], tiktok: [-14, -1], facebook: [-14, -1],
  podcast: [-16, -1], broadcast: [-23, -1], cinema: [-24, -2]
};
const plat = (a.for || 'youtube').toLowerCase();
if (!TARGET[plat]) { console.error('Unknown --for. Use: ' + Object.keys(TARGET).join(', ')); process.exit(1); }
const [TI, TP] = TARGET[plat];

const ff = args => spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
const need = f => { if (!f || !fs.existsSync(f)) { console.error('File not found: ' + f); process.exit(1); } };

function measure(file) {
  const r = ff(['-i', file, '-vn', '-af', `loudnorm=I=${TI}:TP=${TP}:LRA=11:print_format=json`, '-f', 'null', '-']);
  const m = r.stderr.match(/\{[\s\S]*?"input_i"[\s\S]*?\}/);
  if (!m) { console.error('ffmpeg could not measure ' + file + '\n' + r.stderr.slice(-400)); process.exit(1); }
  return JSON.parse(m[0]);
}

if (a.check) {
  const f = a.check === true ? a._[0] : a.check; need(f);
  const m = measure(f), I = +m.input_i, P = +m.input_tp, L = +m.input_lra, problems = [];
  // silence at the start and long gaps
  const s = ff(['-i', f, '-vn', '-af', 'silencedetect=n=-45dB:d=0.6', '-f', 'null', '-']).stderr;
  const starts = [...s.matchAll(/silence_start: ([\d.]+)/g)].map(x => +x[1]), ends = [...s.matchAll(/silence_end: ([\d.]+)/g)].map(x => +x[1]);
  console.log(`${path.basename(f)}: loudness ${I.toFixed(1)} LUFS (target ${TI} for ${plat}), true peak ${P.toFixed(1)} dBTP (limit ${TP}), range ${L.toFixed(1)} LU`);
  if (I < -60) problems.push('No sound found.');
  else {
    if (Math.abs(I - TI) > 1.5) problems.push(`${I > TI ? 'Too loud' : 'Too quiet'} by ${Math.abs(I - TI).toFixed(1)} dB. The platform will turn it ${I > TI ? 'down, squashing the peaks' : 'up only a little, or not at all'}. Run the mix again with --for ${plat}.`);
    if (P > TP) problems.push(`Peaks reach ${P.toFixed(1)} dBTP: they may crackle after upload. Keep them under ${TP}.`);
    if (L > 15 && plat !== 'cinema') problems.push(`Range ${L.toFixed(1)} LU: quiet parts will be lost on a phone speaker. Compress the voice or lift the quiet parts.`);
    if (L < 3) problems.push(`Range ${L.toFixed(1)} LU: flat and tiring. Let the music breathe between lines.`);
    if (starts[0] === 0 && ends[0] > 0.6) problems.push(`${ends[0].toFixed(1)} s of silence at the start. Vertical video must make sound from the first frame.`);
    const gaps = ends.map((e, i) => e - (starts[i] ?? e)).filter(g => g > 2.5);
    if (gaps.length) problems.push(`${gaps.length} silent gap(s) longer than 2.5 s. Fill with room tone or music, unless the silence is the point.`);
  }
  console.log(problems.length ? 'To fix:\n- ' + problems.join('\n- ') : 'No problems found. Now listen once on a phone speaker and once on headphones.');
  process.exit(problems.length ? 2 : 0);
}

const out = a._[0];
if (!a.voice && !a.music) {
  console.log('node scripts/mix.mjs --voice voice.wav [--music song.mp3] [--sfx effects.wav] [--ambience room.wav] mix.wav [--for ' + Object.keys(TARGET).join('|') + ']\nnode scripts/mix.mjs --check film.mp4 [--for youtube]');
  process.exit(1);
}
if (!out) { console.error('Give the output file, for example mix.wav'); process.exit(1); }
for (const k of ['voice', 'music', 'sfx', 'ambience']) if (a[k]) need(a[k]);

const ins = [], fc = [];
let n = 0, mix = [];
const clean = a.clean || 'normal';
if (a.voice) {
  ins.push('-i', a.voice); const v = n++;
  const chain = clean === 'off' ? 'anull' : [
    'highpass=f=80', // rumble, handling noise, air conditioning
    clean === 'normal' ? 'afftdn=nf=-25' : 'afftdn=nf=-35', // steady hiss, gently
    'deesser=i=0.4', // harsh s sounds
    'acompressor=threshold=-20dB:ratio=3:attack=8:release=180:makeup=3' // even level
  ].join(',');
  fc.push(`[${v}:a]aformat=sample_rates=48000:channel_layouts=stereo,${chain},asplit=2[vo][vk]`);
  mix.push('[vo]');
}
if (a.music) {
  ins.push('-i', a.music); const m = n++;
  const g = a['music-gain'] ?? -16, duck = +(a.duck ?? 10);
  fc.push(`[${m}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=${g}dB[mu]`);
  if (a.voice) {
    // the music dips by about --duck dB whenever the voice speaks, and comes back in the pauses
    const ratio = Math.max(2, Math.min(20, 1 + duck / 2));
    fc.push(`[mu][vk]sidechaincompress=threshold=0.02:ratio=${ratio}:attack=25:release=450:makeup=1[md]`);
    mix.push('[md]');
  } else mix.push('[mu]');
} else if (a.voice) fc.push('[vk]anullsink');
for (const k of ['sfx', 'ambience']) if (a[k]) {
  ins.push('-i', a[k]); const s = n++;
  fc.push(`[${s}:a]aformat=sample_rates=48000:channel_layouts=stereo${k === 'ambience' ? ',volume=-10dB' : ''}[${k}]`);
  mix.push(`[${k}]`);
}
fc.push(`${mix.join('')}amix=inputs=${mix.length}:duration=longest:normalize=0[pre]`);

const tmp = path.join(os.tmpdir(), 'mix-' + process.pid + '.wav');
let r = ff(['-y', '-v', 'error', ...ins, '-filter_complex', fc.join(';'), '-map', '[pre]', '-ar', '48000', '-c:a', 'pcm_s24le', tmp]);
if (r.status) { console.error(r.stderr); process.exit(1); }
const m = measure(tmp);
r = ff(['-y', '-v', 'error', '-i', tmp, '-af', `loudnorm=I=${TI}:TP=${TP}:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`, '-ar', '48000', out]);
fs.rmSync(tmp, { force: true });
if (r.status) { console.error(r.stderr); process.exit(1); }
const f = measure(out);
console.log(`wrote ${out}: ${(+f.input_i).toFixed(1)} LUFS, peak ${(+f.input_tp).toFixed(1)} dBTP (target ${TI} / ${TP} for ${plat})`);
console.log(`Put it on the video: node scripts/finish.mjs picture.mp4 film.mp4 --audio ${out}   Then check: node scripts/mix.mjs --check film.mp4 --for ${plat}`);
