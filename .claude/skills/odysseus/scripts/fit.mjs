// The timing fixer: stretch or squeeze a shot so it lasts exactly its planned time and each event lands on its planned frame,
// using REAL frames only. A frame is repeated or dropped, never blended or made up between two others (blended and
// interpolated frames smear and read slow). The ghost check finds blended frames in any film.
//   node scripts/fit.mjs clip.mp4 --to 2.40 [--anchors "0.80>1.00,1.62>1.90"] [--fps 30] [--max 1.35] [--out clip.fit.mp4]
//       --to: the planned length (from pins.md or order.json); --anchors: source second > planned second for each event that must land
//       (the hand hits the table at 0.80 s in the clip, the pins want it at 1.00 s). Between anchors the speed is even.
//       Refuses (exit 2) any stretch slower than 1/--max or faster than --max: past that the motion reads as slow motion or
//       fast-forward, so re-make or re-cut the shot instead. Prints each stretch's speed, the frames held twice, the frames dropped,
//       and where every anchor landed (frame exact). The clip's own sound is dropped: sound is laid in the mix.
//       Refuses (exit 2) the voice (sound/voice*, vo*, narration*) and any sound file: speech is never retimed; pictures move to it.
//   node scripts/fit.mjs ghosts film.mp4 [--planned "12.3=dissolve into the hall, strip checked"] [--fps 30]
//       a frame that sits between its neighbours (closer to their average than to either) while they differ is a blended frame:
//       a crossfade, frame blending or interpolation. Exit 2 on any not listed in --planned (a planned dissolve). Needs ffmpeg.
//   node scripts/fit.mjs smooth clip.mp4 --fps 60 --why "<what, why, and what was checked>" [--at <second in the film>] [--out clip.smooth.mp4]
//       the one exception: made-up in-between frames (motion interpolation), only with a stated reason, for a shot that needs them
//       (smooth slow motion, a low-frame-rate source). Writes <out>.planned.txt, the window the ghost check then accepts.
//       [--engine auto|rife|ffmpeg] [--model rife-v4.6|rife-anime|<folder>]: RIFE (rife-ncnn-vulkan) when it is installed, else
//       ffmpeg's minterpolate. Built from: nihui/rife-ncnn-vulkan and hzwer/ECCV2022-RIFE, hzwer/Practical-RIFE (MIT).
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { plannedOrExit, plannedFor, readPlanned } from './planned.mjs';

const argv = process.argv.slice(2);
const opt = k => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : undefined; };
const usage = 'node scripts/fit.mjs clip.mp4 --to 2.40 [--anchors "0.8>1.0"] [--max 1.35] [--out x.mp4] | ghosts film.mp4 [--planned "12.3=why"]';
const probe = f => { const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries', 'stream=r_frame_rate,nb_read_frames,width,height', '-of', 'json', f], { encoding: 'utf8' }); const s = JSON.parse(r.stdout || '{}').streams?.[0]; if (!s) return null; const [a, b] = s.r_frame_rate.split('/').map(Number); return { fps: a / (b || 1), n: +s.nb_read_frames, w: s.width, h: s.height }; };

if (argv[0] === 'smooth') {
  const clip = argv[1]; if (!clip || !fs.existsSync(clip)) { console.log('node scripts/fit.mjs smooth clip.mp4 --fps 60 --why "<what, why, checked>" [--at 12.0]'); process.exit(1); }
  const why = opt('why'); if (!why) { console.error('Made-up in-between frames are off by default (they smear and read slow). To make them for this shot, say why with --why "<what, why, and what was checked>"'); process.exit(2); }
  const fps = Number(opt('fps') || 60), at = Number(opt('at') || 0), out = opt('out') || clip.replace(/(\.\w+)$/, '.smooth$1');
  const dur = Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', clip], { encoding: 'utf8' }).stdout) || 0;
  const line = `${at.toFixed(2)}-${(at + dur).toFixed(2)} made-up in-between frames (${fps} fps): ${why}`, tmp = path.join(os.tmpdir(), 'ody-smooth-' + process.pid + '.txt');
  fs.writeFileSync(tmp, `${at}-${at + dur} ${why}\n`); try { readPlanned(tmp) } catch (e) { console.error('The reason is not enough: ' + e.message.replace(/\.$/, '') + '. Say what the shot is, why it needs smooth motion, and what was checked'); process.exit(2) } finally { fs.rmSync(tmp, { force: true }) }
  // the engine: RIFE (rife-ncnn-vulkan, MIT, one portable program, any graphics card, far fewer warped edges) when it is here, else ffmpeg's minterpolate
  const want = opt('engine') || 'auto', rife = [process.env.RIFE, ...(process.env.PATH || '').split(path.delimiter).map(d => path.join(d, 'rife-ncnn-vulkan' + (process.platform === 'win32' ? '.exe' : '')))].find(p => p && fs.existsSync(p));
  if (want === 'rife' && !rife) { console.error('RIFE is not installed. Get rife-ncnn-vulkan (free, MIT) from github.com/nihui/rife-ncnn-vulkan/releases, unzip it, and put its folder on the PATH or set RIFE to the program. Or run with --engine ffmpeg.'); process.exit(1); }
  let r;
  if (rife && want !== 'ffmpeg') {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-rife-')), a = path.join(dir, 'in'), b = path.join(dir, 'out'); fs.mkdirSync(a); fs.mkdirSync(b);
    try {
      r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', clip, path.join(a, '%08d.png')], { encoding: 'utf8' });
      const n = Math.max(2, Math.round(dur * fps)), model = opt('model') || 'rife-v4.6'; // rife-v4.6 for filmed and AI clips; rife-anime for drawn ones (Practical-RIFE's anime weights)
      if (!r.status) r = spawnSync(rife, ['-i', a, '-o', b, '-n', String(n), '-m', path.isAbsolute(model) ? model : path.join(path.dirname(rife), model)], { encoding: 'utf8' });
      if (!r.status) r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(fps), '-i', path.join(b, '%08d.png'), '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', out], { encoding: 'utf8' });
    } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
    if (r.status) { console.error('RIFE stopped: ' + (r.stderr || '').trim().split('\n').pop() + '. Try --engine ffmpeg.'); process.exit(1); }
    console.log('Engine: RIFE (' + (opt('model') || 'rife-v4.6') + ').');
  } else {
    r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', clip, '-vf', `tpad=stop_mode=clone:stop=3,minterpolate=fps=${fps}:mi_mode=mci:mc_mode=aobmc:vsbmc=1,trim=duration=${dur},setpts=PTS-STARTPTS`, '-an', '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', out], { encoding: 'utf8' });
    if (r.status) { console.error('ffmpeg stopped: ' + (r.stderr || '').trim().split('\n').pop()); process.exit(1); }
    console.log('Engine: ffmpeg minterpolate' + (want === 'auto' ? ' (RIFE is not installed; it warps edges far less: github.com/nihui/rife-ncnn-vulkan, free, MIT)' : '') + '.');
  }
  fs.writeFileSync(out + '.planned.txt', line + '\n'); const q = probe(out);
  console.log(`${out}: ${q?.n ?? '?'} frames at ${fps} fps, made-up frames between the real ones.\nPlanned list for the ghost check: --planned ${out}.planned.txt (move the times if the shot sits elsewhere in the film). Watch it at normal speed: if hands, edges or faces warp, use real frames instead (fit.mjs, or film it at a higher rate).`);
  process.exit(0);
}
if (argv[0] === 'ghosts') {
  const film = argv[1]; if (!film || !fs.existsSync(film)) { console.log(usage); process.exit(1); }
  const fps = +(opt('fps') || probe(film)?.fps || 30), W = 64, H = 112;
  const planned = plannedOrExit(opt('planned'));
  const raw = spawnSync('ffmpeg', ['-v', 'error', '-i', film, '-vf', `scale=${W}:${H}:flags=area`, '-pix_fmt', 'gray', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 30 }).stdout;
  const n = Math.floor(raw.length / (W * H)), F = i => raw.subarray(i * W * H, (i + 1) * W * H);
  const dist = (a, b) => { let s = 0; for (let k = 0; k < a.length; k++) s += Math.abs(a[k] - b[k]); return s / a.length; };
  const ghosts = [];
  for (let i = 1; i < n - 1; i++) {
    const a = F(i - 1), f = F(i), b = F(i + 1), ab = dist(a, b); if (ab < 6) continue;
    let mid = 0; for (let k = 0; k < f.length; k++) mid += Math.abs(f[k] - (a[k] + b[k]) / 2); mid /= f.length;
    const da = dist(f, a), db = dist(f, b);
    if (mid < 0.35 * Math.min(da, db) && Math.min(da, db) > 0.25 * ab) ghosts.push(i);
  }
  const unplanned = ghosts.filter(i => !plannedFor(planned, i / fps, i / fps, 0.5));
  console.log(`${film}: ${n} frames, ${ghosts.length} blended frame(s), ${unplanned.length} not planned.`);
  if (unplanned.length) { console.log('  at ' + unplanned.slice(0, 20).map(i => `${(i / fps).toFixed(2)} s (frame ${i})`).join(', ')); console.log('Blended frames smear and slow the picture. Re-time with fit.mjs (repeats and drops real frames) or cut on a real frame; list a wanted dissolve with --planned.'); process.exit(2); }
  console.log('No blended frames: every frame is a real one.'); process.exit(0);
}

const clip = argv[0]; if (!clip || !fs.existsSync(clip) || !opt('to')) { console.log(usage); process.exit(1); }
// the voice is never retimed: one take, and the pictures move to it (guides/sound.md, "Voice first"). The project keeps it as sound/voice*.
if (/^(voice|vo|narration)\b/i.test(path.basename(clip)) || /^(wav|mp3|flac|m4a|aac|ogg|opus)$/i.test(path.extname(clip).slice(1))) { console.log(`REFUSED ${path.basename(clip)} is the voice or other sound: speech is never slowed, sped up or padded to fit a shot. Move the pictures to the voice instead (fit the clip, cut the shot, or hold a frame).`); process.exit(2); }
const P = probe(clip); if (!P) { console.log('Not a video: ' + clip); process.exit(1); }
const fps = +(opt('fps') || Math.round(P.fps)), srcDur = P.n / P.fps, to = +opt('to'), max = +(opt('max') || 1.35);
// the time map: planned seconds -> source seconds, through (0,0), every anchor, and (to, end of clip)
const anchors = (opt('anchors') || '').split(',').filter(Boolean).map(s => s.split('>').map(Number)).sort((a, b) => a[1] - b[1]);
const knots = [[0, 0], ...anchors.map(([src, dst]) => [dst, src]), [to, srcDur]];
const bad = [], speeds = [];
for (let i = 1; i < knots.length; i++) {
  const [t0, s0] = knots[i - 1], [t1, s1] = knots[i];
  if (t1 <= t0 || s1 <= s0) { bad.push(`anchors out of order between ${t0}s and ${t1}s: an event cannot land before the one that comes before it`); continue; }
  const sp = (s1 - s0) / (t1 - t0); speeds.push({ from: t0, to: t1, speed: sp });
  if (sp > max || sp < 1 / max) bad.push(`${t0.toFixed(2)}-${t1.toFixed(2)} s needs speed ${sp.toFixed(2)}x: past ${(1 / max).toFixed(2)}-${max}x it reads as ${sp > 1 ? 'fast-forward' : 'slow motion'}. Re-make or re-cut this shot instead`);
}
speeds.forEach(s => console.log(`  ${s.from.toFixed(2)}-${s.to.toFixed(2)} s: speed ${s.speed.toFixed(3)}x`));
if (bad.length) { bad.forEach(b => console.log('  - ' + b)); process.exit(2); }
const srcAt = t => { for (let i = 1; i < knots.length; i++) if (t <= knots[i][0] + 1e-9) { const [t0, s0] = knots[i - 1], [t1, s1] = knots[i]; return s0 + (t - t0) * (s1 - s0) / (t1 - t0); } return srcDur; };
const outN = Math.round(to * fps), pick = [];
for (let k = 0; k < outN; k++) pick.push(Math.min(P.n - 1, Math.max(0, Math.floor(srcAt(k / fps) * P.fps + 1e-6))));
// every source frame, then the chosen real frames in order
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fit-'));
spawnSync('ffmpeg', ['-v', 'error', '-i', clip, '-fps_mode', 'passthrough', path.join(tmp, 's%05d.png')]);
const seq = path.join(tmp, 'o'); fs.mkdirSync(seq);
pick.forEach((s, k) => fs.copyFileSync(path.join(tmp, `s${String(s + 1).padStart(5, '0')}.png`), path.join(seq, `o${String(k).padStart(5, '0')}.png`)));
const out = opt('out') || clip.replace(/\.[^.]+$/, '') + '.fit.mp4';
const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(fps), '-i', path.join(seq, 'o%05d.png'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '14', out]);
fs.rmSync(tmp, { recursive: true, force: true });
if (r.status) { console.log('ffmpeg failed: ' + r.stderr); process.exit(1); }
let held = 0, longest = 1, run = 1, dropped = 0;
for (let k = 1; k < pick.length; k++) { if (pick[k] === pick[k - 1]) { held++; run++; longest = Math.max(longest, run); } else { run = 1; if (pick[k] - pick[k - 1] > 1) dropped += pick[k] - pick[k - 1] - 1; } }
console.log(`Wrote ${out}: ${outN} frames = ${(outN / fps).toFixed(3)} s (planned ${to} s). Source ${P.n} frames. ${held} held twice, ${dropped} dropped, longest hold ${longest} frames, 0 blended.`);
for (const [src, dst] of anchors) { const k = Math.round(dst * fps); console.log(`  event at source ${src.toFixed(2)} s now lands on frame ${k} (${(k / fps).toFixed(2)} s): shows source frame ${pick[k] ?? '-'} of ${Math.round(src * P.fps)}`); }
if (longest > 2) { console.log(`A frame is held ${longest} times in a row: it will stutter. Ease the anchors or re-make the shot.`); process.exit(2); }
process.exit(0);
