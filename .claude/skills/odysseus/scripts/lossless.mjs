#!/usr/bin/env node
// Trim and join video without losing quality: nothing is re-encoded, ffmpeg copies the packets as they are (stream copy), so it
// is fast and the picture is bit for bit the source. The catch: a copied cut can only start on a keyframe. When --from is not on
// one, it says so plainly, names the keyframes either side and starts at the one before (or after, with --snap after).
//   node scripts/lossless.mjs trim <in> --from 12.3 [--to 45 | --secs 10] [--snap before|after] [--out <in>-trim.mp4]
//   node scripts/lossless.mjs join <a> <b> [...] [--out joined.mp4]   refused, with the difference named, when the clips differ
//                                                                     in codec, size, frame rate, pixel format or sound
//   node scripts/lossless.mjs keys <in>                                lists the keyframe times
// The end needs no keyframe but can run a few frames over (the copy ends on whole packets). For a cut on the exact frame, re-encode instead (guides/tools/ffmpeg.md, "Trim"). Times are seconds or h:mm:ss.ms.
// Built from: mifi/lossless-cut (GPL-2.0, ideas only, our own code): stream-copy trims and joins, and the keyframe warning.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const FF = process.env.ODYSSEUS_FFMPEG || 'ffmpeg', FP = process.env.ODYSSEUS_FFPROBE || 'ffprobe';
const run = (bin, a) => { const r = spawnSync(bin, a, { encoding: 'utf8', maxBuffer: 1 << 28 }); if (r.error) throw Error(`${bin} was not found: install ffmpeg (guides/tools/ffmpeg.md) and run this again`); return r; };

// "1:02.5" -> 62.5; plain numbers stay numbers; anything else is NaN
export const secs = v => { if (v === undefined || v === null || v === '') return NaN; const p = String(v).split(':'); if (p.length > 3 || p.some(x => !/^\d+(\.\d+)?$/.test(x))) return NaN; return p.reduce((a, x) => a * 60 + +x, 0); };

// the keyframe a copied cut at `from` really starts on, and the warning when that is not `from` (half a frame is "on" it)
export function plan(keys, from, fps = 30, snap = 'before') {
  const tol = 0.5 / fps, before = [...keys].reverse().find(k => k <= from + tol), after = keys.find(k => k >= from - tol);
  if (before !== undefined && Math.abs(before - from) <= tol) return { start: before, off: 0, warn: '' };
  if (after !== undefined && Math.abs(after - from) <= tol) return { start: after, off: 0, warn: '' };
  const start = snap === 'after' ? (after ?? before) : (before ?? after), off = +(start - from).toFixed(3), f = x => x === undefined ? 'none' : x.toFixed(3);
  return { start, off, warn: `--from ${from} is not on a keyframe, and a lossless cut can only start on one. Keyframes either side: ${f(before)} s and ${f(after)} s. Starting at ${start.toFixed(3)} s (${Math.abs(off).toFixed(3)} s ${off < 0 ? 'early' : 'late'}); use --snap ${snap === 'after' ? 'before' : 'after'} for the other one, or re-encode (guides/tools/ffmpeg.md) for the exact frame.` };
}

// what two clips must share to be joined by copying, and the first thing that differs
export const FIELDS = ['video codec', 'size', 'frame rate', 'pixel format', 'sound codec', 'sound rate', 'sound channels'];
export function differ(a, b) { for (const k of FIELDS) if (String(a[k]) !== String(b[k])) return `${k}: ${a[k] ?? 'none'} against ${b[k] ?? 'none'}`; return ''; }

function probe(f) {
  const q = run(FP, ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt,sample_rate,channels:format=duration', '-of', 'json', f]);
  if (q.status) throw Error(`ffprobe could not read ${f}: ${String(q.stderr).trim().split('\n').pop()}`);
  const j = JSON.parse(q.stdout), v = j.streams.find(s => s.codec_type === 'video'), s = j.streams.find(s => s.codec_type === 'audio');
  if (!v) throw Error(`${f} has no picture`);
  const [n, d] = String(v.r_frame_rate).split('/').map(Number);
  return { secs: +j.format.duration || 0, fps: d ? n / d : n, 'video codec': v.codec_name, size: `${v.width}x${v.height}`, 'frame rate': v.r_frame_rate, 'pixel format': v.pix_fmt, 'sound codec': s?.codec_name, 'sound rate': s?.sample_rate, 'sound channels': s?.channels };
}
function keyframes(f) {
  const q = run(FP, ['-v', 'error', '-select_streams', 'v:0', '-skip_frame', 'nokey', '-show_entries', 'frame=pts_time,best_effort_timestamp_time', '-of', 'csv=p=0', f]);
  const t0 = parseFloat(run(FP, ['-v', 'error', '-show_entries', 'format=start_time', '-of', 'csv=p=0', f]).stdout) || 0; // counted from the file's own start, as --from and -ss are
  return q.stdout.split(/\r?\n/).map(l => parseFloat(l.split(',').find(x => x && x !== 'N/A')) - t0).filter(Number.isFinite).map(x => +Math.max(0, x).toFixed(6)).sort((a, b) => a - b);
}
const done = (r, out) => { if (r.status) throw Error('ffmpeg: ' + String(r.stderr).trim().split('\n').pop()); return out; };

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const argv = process.argv.slice(2), o = {}, pos = [];
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[++i]; else pos.push(argv[i]);
  const USE = 'node scripts/lossless.mjs trim <in> --from 12.3 [--to 45 | --secs 10] [--snap before|after] [--out x.mp4]\n       node scripts/lossless.mjs join <a> <b> [...] [--out joined.mp4]\n       node scripts/lossless.mjs keys <in>';
  const [cmd, ...files] = pos, need = f => { if (!f || !fs.existsSync(f)) { console.error(f ? `No file ${f}` : USE); process.exit(1); } };
  if (cmd === 'test') {
    const ok = (c, t) => { if (!c) { console.error('FAIL ' + t); process.exit(1); } };
    ok(secs('1:02.5') === 62.5 && secs('12') === 12 && Number.isNaN(secs('x')) && Number.isNaN(secs('-3')), 'times');
    ok(plan([0, 2, 4], 2, 30).warn === '' && plan([0, 2, 4], 2.01, 30).off === 0, 'on a keyframe: no warning');
    const p = plan([0, 2, 4], 3, 30); ok(p.start === 2 && /not on a keyframe/.test(p.warn) && /2\.000 s and 4\.000 s/.test(p.warn), 'between keyframes: the one before, named');
    ok(plan([0, 2, 4], 3, 30, 'after').start === 4, '--snap after');
    ok(differ({ size: '1920x1080' }, { size: '1280x720' }) === 'size: 1920x1080 against 1280x720' && differ({ size: 'a' }, { size: 'a' }) === '', 'differences');
    console.log('lossless self-test: ok'); process.exit(0);
  }
  if (cmd === 'keys') { need(files[0]); const k = keyframes(files[0]); console.log(`${k.length} keyframes: ${k.map(x => x.toFixed(3)).join(' ')}`); process.exit(0); }
  if (cmd === 'trim') {
    const f = files[0]; need(f);
    const from = secs(o.from ?? 0); if (!Number.isFinite(from)) { console.error(`--from ${o.from} is not a time: seconds (12.5) or h:mm:ss (1:02.5)`); process.exit(1); }
    if (o.snap && !['before', 'after'].includes(o.snap)) { console.error('--snap is before or after'); process.exit(1); }
    const info = probe(f), to = o.to !== undefined ? secs(o.to) : o.secs !== undefined ? from + secs(o.secs) : info.secs;
    if (!Number.isFinite(to) || to <= from) { console.error(`The end (${o.to ?? o.secs}) must be a time after --from ${from}`); process.exit(1); }
    if (from >= info.secs) { console.error(`--from ${from} is past the end of ${f} (${info.secs.toFixed(2)} s)`); process.exit(1); }
    const p = plan(keyframes(f), from, info.fps, o.snap || 'before');
    if (p.start === undefined || p.start >= to) { console.error(`No keyframe to start on before ${to} s: a lossless trim cannot make this cut; re-encode it (guides/tools/ffmpeg.md)`); process.exit(1); }
    if (p.warn) console.log(p.warn);
    const out = o.out || f.replace(/(\.\w+)$/, '-trim$1');
    done(run(FF, ['-v', 'error', '-y', '-ss', String(p.start), '-i', f, '-t', String(to - p.start), '-map', '0', '-c', 'copy', '-avoid_negative_ts', 'make_zero', out]), out);
    const got = probe(out).secs; console.log(`wrote ${out}: ${p.start.toFixed(3)} s to ${to.toFixed(3)} s of ${path.basename(f)}, copied, not re-encoded (${got.toFixed(2)} s long: a copied end can run a few frames over)`);
    process.exit(0);
  }
  if (cmd === 'join') {
    if (files.length < 2) { console.error(USE); process.exit(1); }
    files.forEach(need);
    const info = files.map(probe);
    for (let i = 1; i < files.length; i++) { const d = differ(info[0], info[i]); if (d) { console.error(`${path.basename(files[i])} does not match ${path.basename(files[0])} (${d}), so they cannot be joined without re-encoding: make them match first (guides/tools/ffmpeg.md, "Join")`); process.exit(1); } }
    const list = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ody-join-')), 'list.txt'), out = o.out || 'joined.mp4';
    fs.writeFileSync(list, files.map(f => `file '${path.resolve(f).replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n') + '\n');
    done(run(FF, ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-map', '0', '-c', 'copy', out]), out);
    console.log(`wrote ${out}: ${files.length} clips, ${info.reduce((a, x) => a + x.secs, 0).toFixed(2)} s, copied, not re-encoded`);
    process.exit(0);
  }
  console.error(USE); process.exit(1);
}
