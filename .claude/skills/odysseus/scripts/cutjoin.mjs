#!/usr/bin/env node
// Make the cuts tighten.mjs lists, with joins nobody hears. The picture is cut on whole frames; the sound runs 17.5 ms past each side of
// the cut on its own recording and the two overlap on an equal-power curve, so there is no click and not one sample of length is lost
// (an ordinary crossfade shortens the sound and drifts every later caption). A cut that lands while a word is still sounding waits for it.
//   node scripts/cutjoin.mjs film.mp4 [--cuts film.mp4.tighten.json] [--out film-tight.mp4] [--crf 16]
//        prints the new time of every join; then: voicecheck.mjs on the result, and captions made again from it (the old times are gone)
//   node scripts/cutjoin.mjs test
// Built from: kurbaitaev/ghost-editor (MIT), its voice_smooth.py and plan_cut.py: the centred 35 ms overlap and edges taken from the sound.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SR = 48000, CH = 2, HALF = Math.round(0.0175 * SR), LATE = 0.35; // half the overlap; the longest a cut waits for a word to end, s
const ff = (a, o = {}) => { const r = spawnSync(process.env.ODYSSEUS_FFMPEG || 'ffmpeg', ['-v', 'error', ...a], { maxBuffer: 2 ** 31 - 1, ...o }); if (r.error) throw Error('ffmpeg was not found: install it (guides/tools/ffmpeg.md) and run this again'); if (r.status) throw Error('ffmpeg: ' + String(r.stderr).trim().split('\n').pop()); return r.stdout; };

// is anyone speaking, every 10 ms: the floor is the quietest 8% of the film, speech is 14 dB over it
function speaking(pcm) {
  const hop = SR / 100, n = Math.floor(pcm.length / CH / hop), db = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < hop * CH; j++) s += pcm[i * hop * CH + j] ** 2; db[i] = 10 * Math.log10(s / (hop * CH) + 1e-10); }
  const line = Math.max(-60, [...db].sort((a, b) => a - b)[Math.floor(n * 0.08)]) + 14;
  return t => (db[Math.floor(t * 100)] ?? -100) > line;
}
// the pieces to keep, in whole frames: the cuts taken out, each edge moved off a word that is still sounding
export function keep(cuts, frames, fps, talking = () => false) {
  const out = []; let at = 0;
  for (const c of [...cuts].sort((a, b) => a.from - b.from)) {
    let from = c.from, to = c.to; const gap = c.kind === 'gap';
    // only a silent gap may wait for the word's tail; a removed retake or "um" is itself sound, so its edges stay where the words say
    if (gap) { while (from < Math.min(c.from + LATE, to) && talking(from)) from += 0.01; while (to > Math.max(c.to - LATE, from) && talking(to)) to -= 0.01; }
    const a = Math.ceil(from * fps - 1e-6), b = Math.min(frames, Math.floor(to * fps + 1e-6)); if (b - a < 1 || a < at) { if (b > at && a < at) at = b; continue; }
    if (a > at) out.push([at, a]); at = b;
  }
  if (at < frames) out.push([at, frames]); return out;
}
// the sound of those pieces, joined: overlap-add centred on each edit
export function join(pcm, pieces, fps) {
  const pos = f => Math.round(f / fps * SR), total = pieces.reduce((n, [a, b]) => n + pos(b) - pos(a), 0), out = new Float32Array(total * CH), N = pcm.length / CH; let w = 0;
  pieces.forEach(([fa, fb], k) => {
    const a = pos(fa), b = pos(fb), first = k === 0, last = k === pieces.length - 1;
    for (let i = first ? a : a - HALF; i < (last ? b : b + HALF); i++) {
      const o = w + i - a; if (i < 0 || i >= N || o < 0 || o >= total) continue;
      const up = first ? 1 : Math.min(1, (i - (a - HALF)) / (2 * HALF)), down = last ? 1 : Math.min(1, (b + HALF - i) / (2 * HALF)), g = Math.sin(up * Math.PI / 2) * Math.sin(down * Math.PI / 2);
      for (let c = 0; c < CH; c++) out[o * CH + c] += pcm[i * CH + c] * g;
    }
    w += b - a;
  });
  return out;
}
const probe = f => { const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate:format=duration', '-of', 'json', f], { encoding: 'utf8' }), j = JSON.parse(r.stdout || '{}'), [n, d] = String(j.streams?.[0]?.r_frame_rate || '0/1').split('/').map(Number); return { fps: n / d, fr: j.streams?.[0]?.r_frame_rate, seconds: +j.format?.duration || 0 }; };

export function cutjoin(film, cuts, out, crf = 16) {
  const { fps, fr, seconds } = probe(film); if (!fps || !seconds) throw Error(`${film} has no picture to cut`);
  const raw = ff(['-i', film, '-vn', '-af', 'aresample=async=1:first_pts=0', '-ac', String(CH), '-ar', String(SR), '-f', 'f32le', '-']), pcm = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length - raw.length % (4 * CH)));
  const pieces = keep(cuts, Math.floor(seconds * fps + 1e-6), fps, speaking(pcm)); if (!pieces.length) throw Error('the cuts take out the whole film: look at the list again');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cutjoin-')), wav = path.join(tmp, 'a.f32'), snd = join(pcm, pieces, fps);
  try {
    fs.writeFileSync(wav, Buffer.from(snd.buffer)); const vf = `[0:v]fps=${fr},select='${pieces.map(([a, b]) => `between(n,${a},${b - 1})`).join('+')}',setpts=N/(${fr})/TB[v]`; // shortcut: on the command line, about 1,000 cuts on Windows; a filter file beyond that (its option differs between ffmpeg versions)
    ff(['-y', '-i', film, '-f', 'f32le', '-ar', String(SR), '-ac', String(CH), '-i', wav, '-filter_complex', vf, '-map', '[v]', '-map', '1:a', '-r', fr, '-c:v', 'libx264', '-crf', String(crf), '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', out]);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  let t = 0; const joins = pieces.slice(0, -1).map(([a, b]) => +(t += (b - a) / fps).toFixed(2));
  return { pieces, joins, before: seconds, after: pieces.reduce((n, [a, b]) => n + b - a, 0) / fps };
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf('--' + k); return i < 0 ? null : a[i + 1]; };
  if (a[0] === 'test') {
    const ok = (c, t) => { if (!c) { console.error('FAIL ' + t); process.exit(1); } };
    ok(JSON.stringify(keep([{ from: 1, to: 2, kind: 'gap' }], 90, 30)) === '[[0,30],[60,90]]', 'a cut leaves two pieces on whole frames');
    ok(keep([{ from: 1, to: 2, kind: 'gap' }], 90, 30, t => t < 1.2)[0][1] === 36, 'a cut waits for the word to finish');
    ok(keep([{ from: 1, to: 2, kind: 'filler' }], 90, 30, () => true)[0][1] === 30, 'a filler goes even though it is sound');
    ok(JSON.stringify(keep([{ from: 0, to: 1 }, { from: 0.5, to: 2 }], 90, 30)) === '[[60,90]]', 'cuts that overlap are one cut');
    // a steady tone cut in two: no length lost, no click, no dip
    const n = SR * 3, p = new Float32Array(n * CH); for (let i = 0; i < n; i++) p[i * 2] = p[i * 2 + 1] = 0.5 * Math.sin(2 * Math.PI * 200 * i / SR);
    const j = join(p, [[0, 30], [61, 90]], 30); let step = 0; for (let i = 1; i < j.length / 2; i++) step = Math.max(step, Math.abs(j[i * 2] - j[i * 2 - 2]));
    ok(j.length / 2 === Math.round(59 / 30 * SR), 'the sound is exactly as long as the picture'); ok(step < 0.03, 'no click at the join (biggest step ' + step.toFixed(3) + ')');
    console.log('ok'); process.exit(0);
  }
  const film = a.find((x, i) => !x.startsWith('--') && !(a[i - 1] || '').startsWith('--')); if (!film || !fs.existsSync(film)) { console.error('node scripts/cutjoin.mjs film.mp4 [--cuts film.mp4.tighten.json] [--out film-tight.mp4]'); process.exit(1); }
  const cf = opt('cuts') || film + '.tighten.json'; if (!fs.existsSync(cf)) throw Error(`No cut list ${cf}: run tighten.mjs ${film} script.txt first`);
  const list = JSON.parse(fs.readFileSync(cf, 'utf8')), cuts = Array.isArray(list) ? list : list.cuts || [], out = opt('out') || film.replace(/(\.\w+)?$/, '-tight.mp4');
  if (!cuts.length) { console.log('Nothing to cut: the list is empty.'); process.exit(0); }
  if (path.resolve(out) === path.resolve(film)) throw Error('--out is the film itself: the original is never overwritten');
  const r = cutjoin(film, cuts, out, opt('crf') || 16);
  console.log(`${r.joins.length} join${r.joins.length === 1 ? '' : 's'}, ${r.before.toFixed(1)} s to ${r.after.toFixed(1)} s: ${out}\nListen at: ${r.joins.map(t => t.toFixed(2)).join(', ') || 'no join inside the film'} s\nNext: voicecheck.mjs on it, then make the captions again from it (every time after the first cut has moved).`);
}
