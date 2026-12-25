#!/usr/bin/env node
// Fixes for raw footage that the rest of Odysseus did not have: shaky, interlaced, grainy, tilted, letterboxed clips, a face or
// plate to blur, a light proxy to edit with, and a clip played backwards. Each command re-encodes once (H.264, CRF 18, sound copied
// where it can be), never touches the source, and prints what it wrote and how long it is.
//   node scripts/clipfix.mjs steady <in> [--strength 16]          smooths hand shake (ffmpeg deshake; a tripod shot needs none)
//   node scripts/clipfix.mjs deinterlace <in>                     removes the comb lines of old camcorder or TV footage (bwdif)
//   node scripts/clipfix.mjs denoise <in> [--amount 4]            calms low-light grain (hqdn3d; 2 light .. 8 heavy, soft past that)
//   node scripts/clipfix.mjs straighten <in> --deg -1.5           levels a tilted horizon, zoomed just enough to hide the corners
//   node scripts/clipfix.mjs bars <in>                            finds black bars and crops them off (cropdetect, then crop)
//   node scripts/clipfix.mjs blur <in> --box x,y,w,h [--from 2 --to 5]   blurs one area (a face, a number plate) for that span
//   node scripts/clipfix.mjs proxy <in> [--height 540]            a small, fast-to-scrub copy to cut with (never larger than the source); relink to the original
//   node scripts/clipfix.mjs reverse <in>                         plays it backwards, sound too (held in memory: keep it under a minute)
//   node scripts/clipfix.mjs gif <in> [--width 960] [--fps 20] [--from 2 --to 5]   a GIF with its own palette (two passes), never wider than the source
//                            gif <in> --pixel [--times 3]         pixel art: scaled by a whole number with hard edges, no dither
//   node scripts/clipfix.mjs shake <in> [--kind breath|handheld|walk] [--amount 1] [--seed 1]   adds held-camera movement to a locked-off
//                                                                 clip or render, zoomed just enough that no edge shows; no sound change
//                            shake --track 120 --fps 30 [--kind ..] the same movement as numbers (JSON) for a three.js or Blender camera
//   node scripts/clipfix.mjs span <in> --from 2.1 --to 3.4 [--box x,y,w,h] [--out folder]    a clip with only a bad second or a bad patch:
//        cuts out just that piece with the good frame before and after it (the start and end pictures for the new take) and patch.json
//   node scripts/clipfix.mjs mend <that folder> <new-take.mp4> [--out x.mp4]    puts the new take in that place: its length, size and
//        colour fitted, only the box replaced (soft edge) when there is one, every other frame and the sound kept. Exit 2 when the
//        join jumps, the frame count changed, or the rest of the picture moved. So one second is paid for again, not the whole clip.
// Every command takes --out. Times are seconds. Trims, joins and quality-free cuts: scripts/lossless.mjs; resizing and speed: fit.mjs.
// Built from: kajisho5/ffmpeg-skill (MIT, ideas only, our own code): stabilize, deinterlace, denoise, straighten, cropdetect, redact,
// proxy and reverse, the jobs that suite had and Odysseus did not. mattdesl/gifenc (MIT, idea only: a small GIF export with its own
// palette; ffmpeg makes ours) and EatTheFuture/camera_shakify (code GPL-3.0, ideas only, none of its code or data: camera shake as a
// ready track laid over a finished camera). Our shake is three slow sine waves per axis, sized from guides/camera.md.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const FF = process.env.ODYSSEUS_FFMPEG || 'ffmpeg', FP = process.env.ODYSSEUS_FFPROBE || 'ffprobe';
const run = (bin, a) => { const r = spawnSync(bin, a, { encoding: 'utf8', maxBuffer: 1 << 28 }); if (r.error) throw Error(`${bin} was not found: install ffmpeg (guides/tools/ffmpeg.md) and run this again`); return r; };
const ENC = ['-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-pix_fmt', 'yuv420p'];

// the zoom that hides the empty corners after turning a w x h picture by deg degrees
export function rotZoom(w, h, deg) { const a = Math.abs(deg) * Math.PI / 180; return +Math.max((w * Math.cos(a) + h * Math.sin(a)) / w, (w * Math.sin(a) + h * Math.cos(a)) / h).toFixed(4); }
// "x,y,w,h" -> numbers, or null
export function box(s) { const p = String(s ?? '').split(',').map(Number); return p.length === 4 && p.every(n => Number.isInteger(n) && n >= 0) && p[2] > 0 && p[3] > 0 ? p : null; }
// the crop most frames agree on, from cropdetect's lines
export function commonCrop(text) { const n = {}; for (const m of String(text).matchAll(/crop=(\d+:\d+:\d+:\d+)/g)) n[m[1]] = (n[m[1]] || 0) + 1; const best = Object.entries(n).sort((a, b) => b[1] - a[1])[0]; return best ? best[0] : null; }
// GIF: a frame lasts a whole number of hundredths of a second, so only these rates play evenly
export const GIF_FPS = [10, 20, 25, 50];
export function gifFilter(o, info) {
  const pal = o.pixel ? ['palettegen=max_colors=256:reserve_transparent=0', 'paletteuse=dither=none'] : ['palettegen=stats_mode=diff', 'paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle'];
  const size = o.pixel ? `scale=iw*${o.times}:ih*${o.times}:flags=neighbor` : `scale=${Math.min(o.width, info.w)}:-2:flags=lanczos`;
  return `fps=${o.fps},${size},split[a][b];[a]${pal[0]}[p];[b][p]${pal[1]}`;
}
// Held-camera movement. amp: the largest move as a share of the frame height; roll in degrees; hz: the three waves of each axis.
// Handheld follows guides/camera.md (a cycle every 18 to 26 frames at 24 fps: 0.9 to 1.3 Hz); breath is a tripod with a person behind it.
export const SHAKES = { breath: { amp: 0.0025, roll: 0.08, hz: [0.23, 0.41, 0.67] }, handheld: { amp: 0.007, roll: 0.25, hz: [0.93, 1.31, 2.17] }, walk: { amp: 0.015, roll: 0.5, hz: [1.83, 0.97, 2.89] } };
const WEIGHT = [0.6, 0.3, 0.1]; // sums to 1, so a wave sum never passes its amplitude
// nine phases from the seed (three per axis: x, y, roll), the same on every machine
export function phases(seed) { let v = (Math.floor(seed) * 2654435761 + 12345) >>> 0; return Array.from({ length: 9 }, () => { v = (Math.imul(v, 1664525) + 1013904223) >>> 0; return +(v / 4294967296 * 2 * Math.PI).toFixed(4); }); }
const AXIS = [1, 1.13, 0.71]; // x, y and roll run at slightly different speeds, so the path never repeats as a circle
// where the camera is at t seconds: x and y as shares of the frame height, roll in degrees
export function shakeAt(kind, t, seed = 1, amount = 1) {
  const k = SHAKES[kind], ph = phases(seed), wave = a => WEIGHT.reduce((sum, w, i) => sum + w * Math.sin(2 * Math.PI * k.hz[i] * AXIS[a] * t + ph[a * 3 + i]), 0);
  return { x: +(k.amp * amount * wave(0)).toFixed(6), y: +(k.amp * amount * wave(1)).toFixed(6), roll: +(k.roll * amount * wave(2)).toFixed(5) };
}
// the same waves as an ffmpeg expression in t (no commas, so it needs no escaping inside a filter)
const waveExpr = (k, a, ph) => WEIGHT.map((w, i) => `${w}*sin(${+(2 * Math.PI * k.hz[i] * AXIS[a]).toFixed(5)}*t+${ph[a * 3 + i]})`).join('+');
// the crop that follows the track inside the turned picture: small enough that neither the move nor the turn reaches an edge
export function shakePlan(kind, info, seed = 1, amount = 1) {
  const k = SHAKES[kind], px = k.amp * amount * info.h, roll = k.roll * amount, zr = rotZoom(info.w, info.h, roll);
  const ch = Math.floor((info.h / zr - 2 * px * Math.max(1, info.h / info.w) - 2) / 2) * 2, cw = Math.floor(ch * info.w / info.h / 2) * 2; // 2 px spare for rounding
  return { px: +px.toFixed(2), roll, cw, ch, zoom: +(info.h / ch).toFixed(3) };
}
export function shakeFilter(kind, info, seed = 1, amount = 1) {
  const k = SHAKES[kind], ph = phases(seed), p = shakePlan(kind, info, seed, amount);
  return `rotate=a='${+(p.roll * Math.PI / 180).toFixed(6)}*(${waveExpr(k, 2, ph)})':ow=iw:oh=ih,crop=w=${p.cw}:h=${p.ch}:x='(iw-ow)/2+${p.px}*(${waveExpr(k, 0, ph)})':y='(ih-oh)/2+${p.px}*(${waveExpr(k, 1, ph)})',scale=${info.w}:${info.h}:flags=lanczos`;
}
// the filter each command runs (pure, so the self-test can check it)
export function filter(cmd, o, info) {
  if (cmd === 'steady') return `deshake=rx=${o.strength}:ry=${o.strength}`;
  if (cmd === 'deinterlace') return 'bwdif=mode=send_frame';
  if (cmd === 'denoise') return `hqdn3d=${o.amount}:${o.amount}:${o.amount * 1.5}:${o.amount * 1.5}`;
  if (cmd === 'straighten') { const z = rotZoom(info.w, info.h, o.deg); return `rotate=${o.deg}*PI/180,scale=iw*${z}:-2,crop=${info.w}:${info.h}`; }
  if (cmd === 'proxy') return `scale=-2:'min(ih,${o.height})'`;
  if (cmd === 'reverse') return 'reverse';
  if (cmd === 'blur') { const [x, y, w, h] = o.box, en = o.to > o.from ? `:enable='between(t,${o.from},${o.to})'` : ''; return `[0:v]split[a][b];[b]crop=${w}:${h}:${x}:${y},boxblur=lr='min(w,h)/5':lp=3:cr='min(cw,ch)/5':cp=3[c];[a][c]overlay=${x}:${y}${en}[v]`; }
  return null;
}

function probe(f) {
  const q = run(FP, ['-v', 'error', '-show_entries', 'stream=codec_type,width,height:format=duration', '-of', 'json', f]);
  if (q.status) throw Error(`ffprobe could not read ${f}: ${String(q.stderr).trim().split('\n').pop()}`);
  const j = JSON.parse(q.stdout), v = j.streams.find(s => s.codec_type === 'video');
  if (!v) throw Error(`${f} has no picture`);
  return { w: v.width, h: v.height, secs: +j.format.duration || 0, sound: j.streams.some(s => s.codec_type === 'audio') };
}

// ---- a bad second, or a bad patch, made again and put back: span cuts it out, mend puts the new take in its place
const FRAC = s => { const [a, b] = String(s).split('/'); return +a / (+b || 1) };
export const spanFrames = (from, to, fps, total) => { const a = Math.max(0, Math.round(from * fps)), b = Math.min(total, Math.round(to * fps)); return b > a && !(a === 0 && b >= total) ? [a, b] : null; };
export const retime = (take, need) => need / take;
const midOf = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
// a join is a jump when it moves far more than the clip itself does from frame to frame
export const seam = (around, jump) => { const m = midOf(around), most = Math.max(m * 3, m + 3); return { ok: jump <= most, jump: +jump.toFixed(2), most: +most.toFixed(2) }; };
const GW = 96, GH = 54, tiny = (f, vf = '', seek = []) => { const r = spawnSync(FF, ['-v', 'error', ...seek, '-i', f, '-vf', `${vf ? vf + ',' : ''}scale=${GW}:${GH}:flags=area,format=rgb24`, '-f', 'rawvideo', '-'], { maxBuffer: 1 << 30 }), n = GW * GH * 3; if (r.status) throw Error('ffmpeg: ' + String(r.stderr).trim().split('\n').pop()); return Array.from({ length: Math.floor(r.stdout.length / n) }, (_, i) => r.stdout.subarray(i * n, (i + 1) * n)); };
const SAME = [[1, 0], [1, 0], [1, 0]]; // a colour fit: value x gain + offset, for red, green and blue
const apart = (a, b, inBox = () => true, fit = SAME) => { let s = 0, n = 0; for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (inBox(x, y)) for (let c = 0; c < 3; c++) { const i = (y * GW + x) * 3 + c; s += Math.abs(Math.max(0, Math.min(255, a[i] * fit[c][0] + fit[c][1])) - b[i]); n++; } return n ? s / n : 0; };
// the straight line that turns the take's colours into the clip's, from the frames that meet; a wild one (another picture) is held in
const lean = (pairs, inBox) => [0, 1, 2].map(c => { let n = 0, sa = 0, sb = 0, saa = 0, sab = 0; for (const [a, b] of pairs) for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (inBox(x, y)) { const i = (y * GW + x) * 3 + c, p = a[i], q = b[i]; if (p < 6 || p > 249) continue; n++; sa += p; sb += q; saa += p * p; sab += p * q; }
  const v = n * saa - sa * sa; let g = n > 20 && v > 0 ? (n * sab - sa * sb) / v : 1; g = Math.max(0.8, Math.min(1.25, g)); const o = n ? (sb - g * sa) / n : 0; return [+g.toFixed(4), +Math.max(-40, Math.min(40, o)).toFixed(2)]; });
export const alike = (a, b) => { const m = /All:([\d.]+)/.exec(run(FF, ['-hide_banner', '-i', a, '-i', b, '-lavfi', 'ssim', '-f', 'null', '-']).stderr); return m ? +m[1] : 0; };
const facts = f => { const j = JSON.parse(run(FP, ['-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries', 'stream=width,height,avg_frame_rate,r_frame_rate,nb_read_packets', '-of', 'json', f]).stdout).streams[0]; return { w: j.width, h: j.height, rate: j.avg_frame_rate, steady: Math.abs(FRAC(j.avg_frame_rate) - FRAC(j.r_frame_rate)) < 0.02, fps: FRAC(j.avg_frame_rate), total: +j.nb_read_packets }; };

export function span(f, from, to, bx, dir) {
  const I = facts(f); if (!I.steady) throw Error(`${path.basename(f)} has an uneven frame rate, so frames cannot be counted: make it even first (scripts/fit.mjs, or any export at a fixed rate)`);
  const s = spanFrames(from, to, I.fps, I.total); if (!s) throw Error(`--from and --to mark part of the clip (it is ${(I.total / I.fps).toFixed(2)} s long)`);
  const [a, b] = s; fs.mkdirSync(dir, { recursive: true });
  const still = (n, name) => { const r = run(FF, ['-v', 'error', '-y', '-i', f, '-vf', `select=eq(n\\,${n})`, '-frames:v', '1', path.join(dir, name)]); if (r.status) throw Error('ffmpeg: ' + String(r.stderr).trim().split('\n').pop()); };
  if (a > 0) still(a - 1, 'before.png'); if (b < I.total) still(b, 'after.png'); still((a + b) >> 1, 'bad.png');
  run(FF, ['-v', 'error', '-y', '-i', f, '-vf', `trim=start_frame=${a}:end_frame=${b},setpts=PTS-STARTPTS`, '-an', ...ENC, path.join(dir, 'span.mp4')]);
  const P = { clip: path.resolve(f), a, b, box: bx, ...I, dir, frames: b - a, seconds: +((b - a) / I.fps).toFixed(3) }; fs.writeFileSync(path.join(dir, 'patch.json'), JSON.stringify(P, null, 1)); return P;
}

export function mend(dir, take, out) {
  const P = JSON.parse(fs.readFileSync(path.join(dir, 'patch.json'), 'utf8')), need = P.frames, why = [];
  if (!fs.existsSync(P.clip)) throw Error(`The clip is not at ${P.clip} any more`);
  const bx = P.box, inBox = bx ? (x, y) => x >= bx[0] / P.w * GW && x < (bx[0] + bx[2]) / P.w * GW && y >= bx[1] / P.h * GH && y < (bx[1] + bx[3]) / P.h * GH : () => true;
  const src = tiny(P.clip), T = tiny(take, `fps=${P.rate}`), L = T.length; if (L < 2) throw Error(`${path.basename(take)} has no moving picture in it`);
  const pre = P.a > 0 ? src[P.a - 1] : null, post = P.b < P.total ? src[P.b] : null;
  // where in the take to cut: the whole of it sped to fit, or the stretch of the right length that joins best at both ends
  const cost = (i, j, off) => (pre ? apart(T[i], pre, inBox, off) : 0) + (post ? apart(T[j], post, inBox, off) : 0);
  const tone = (i, j) => lean([pre && [T[i], pre], post && [T[j], post]].filter(Boolean), inBox);
  const ways = [{ how: L === need ? 'as it is' : `the whole take at ${(L / need).toFixed(2)}x speed`, i: 0, j: L - 1, k: need / L, extra: L > need * 1.6 || L < need * 0.6 ? 6 : 0 }];
  for (let i = 0; i + need <= L; i++) ways.push({ how: `${(i / P.fps).toFixed(2)} to ${((i + need) / P.fps).toFixed(2)} s of the take`, i, j: i + need - 1, k: 1, extra: 0.01 });
  for (const w of ways) { w.off = tone(w.i, w.j); w.cost = cost(w.i, w.j, w.off); const as = cost(w.i, w.j, SAME); if (as - w.cost < 1.5) { w.off = SAME; w.cost = as; } w.cost += w.extra; } // a colour is moved only when that clearly brings the pictures together
  const W = ways.sort((x, y) => x.cost - y.cost)[0];
  const off = W.off, changed = off.some(([g, o]) => Math.abs(g * 128 + o - 128) > 1), feather = bx ? Math.max(2, Math.round(Math.min(bx[2], bx[3]) * 0.06)) : 0;
  const fit = `[1:v]fps=${P.rate},trim=start_frame=${W.i}:end_frame=${W.j + 1},setpts=(PTS-STARTPTS)*${W.k},fps=${P.rate},scale=${P.w}:${P.h}:flags=lanczos,setsar=1,format=gbrp,lutrgb=r='clip(val*${off[0][0]}+${off[0][1]},0,255)':g='clip(val*${off[1][0]}+${off[1][1]},0,255)':b='clip(val*${off[2][0]}+${off[2][1]},0,255)',tpad=stop_mode=clone:stop_duration=1,trim=end_frame=${need},setpts=PTS-STARTPTS+${P.a}/(${P.rate})/TB`;
  const mask = bx ? `[t0];color=black:s=${P.w}x${P.h}:r=${P.rate}:d=${(P.total / P.fps).toFixed(3)},format=gray,drawbox=x=${bx[0] + feather}:y=${bx[1] + feather}:w=${Math.max(2, bx[2] - 2 * feather)}:h=${Math.max(2, bx[3] - 2 * feather)}:color=white:t=fill,lut=y='clip((val-16)*255/219,0,255)',gblur=sigma=${feather / 2},setpts=PTS+${P.a}/(${P.rate})/TB[m];[t0]format=yuva444p[t1];[t1][m]alphamerge=shortest=1[t]` : `,format=yuv420p[t]`;
  const r = run(FF, ['-v', 'error', '-y', '-i', P.clip, '-i', take, '-filter_complex', `${fit}${mask};[0:v][t]overlay=enable='between(n,${P.a},${P.b - 1})':eof_action=pass:format=auto,format=yuv420p[v]`, '-map', '[v]', '-map', '0:a?', '-c:a', 'copy', '-c:v', 'libx264', '-crf', '15', '-preset', 'medium', '-frames:v', String(P.total), out]);
  if (r.status) throw Error('ffmpeg: ' + String(r.stderr).trim().split('\n').pop());
  // what came out: every frame there, the rest untouched, both joins no bigger than the clip's own movement
  const now = tiny(out), G = facts(out); if (G.total !== P.total) why.push(`it has ${G.total} frames, the clip has ${P.total}`);
  const moves = (F, a, b) => { const o = []; for (let i = Math.max(1, a); i < Math.min(F.length, b); i++) o.push(apart(F[i], F[i - 1], inBox)); return o; }, around = [...moves(src, P.a - 24, P.a), ...moves(src, P.b + 1, P.b + 25)];
  const joins = [P.a > 0 && ['start', P.a], P.b < P.total && ['end', P.b]].filter(Boolean).map(([n, i]) => ({ n, at: +(i / P.fps).toFixed(2), ...seam(around, apart(now[i], now[i - 1], inBox)) }));
  for (const j of joins) if (!j.ok) why.push(`the picture jumps at the ${j.n} of the new piece (${j.at} s: ${j.jump} against ${j.most} at most)`);
  let moved = 0; for (let i = 0; i < Math.min(src.length, now.length); i++) moved = Math.max(moved, i < P.a || i >= P.b ? apart(src[i], now[i]) : bx ? apart(src[i], now[i], (x, y) => x < (bx[0] - 8) / P.w * GW - 1 || x > (bx[0] + bx[2] + 8) / P.w * GW + 1 || y < (bx[1] - 8) / P.h * GH - 1 || y > (bx[1] + bx[3] + 8) / P.h * GH + 1) : 0);
  if (bx && joins.some(j => !j.ok)) why.push(`with a box, the usual reason is a box drawn too tight: its soft edge needs ${feather * 2} px of good picture all round the fault, and no caption that changes inside it`);
  if (moved > 3) why.push(`the rest of the picture changed (${moved.toFixed(1)} levels)`);
  return { ok: !why.length, why, frames: G.total, how: W.how, colour: changed ? off.map(([g, o]) => Math.round(g * 128 + o - 128)) : [0, 0, 0], joins, moved: +moved.toFixed(2) };
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const argv = process.argv.slice(2), o = {}, pos = [];
  for (let i = 0; i < argv.length; i++) if (argv[i] === '--pixel') o.pixel = true; else if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[++i]; else pos.push(argv[i]);
  const CMDS = ['steady', 'deinterlace', 'denoise', 'straighten', 'bars', 'blur', 'proxy', 'reverse', 'gif', 'shake', 'span', 'mend'];
  const USE = `node scripts/clipfix.mjs <${CMDS.join('|')}> <in> [options] [--out x.mp4]   (top of the file lists each command's options)`;
  const [cmd, f] = pos, fail = m => { console.error(m); process.exit(1); };
  if (cmd === 'test') {
    const ok = (c, t) => { if (!c) fail('FAIL ' + t); };
    ok(rotZoom(1920, 1080, 0) === 1 && rotZoom(1920, 1080, 2) > 1.03 && rotZoom(1920, 1080, -2) === rotZoom(1920, 1080, 2), 'straighten zoom');
    ok(box('10,20,100,50').join() === '10,20,100,50' && box('1,2,3') === null && box('1,2,0,4') === null && box('a,b,c,d') === null, 'box');
    ok(commonCrop('x crop=1920:800:0:140 y crop=1920:800:0:140 crop=1920:1080:0:0') === '1920:800:0:140' && commonCrop('nothing') === null, 'common crop');
    ok(/between\(t,2,5\)/.test(filter('blur', { box: [1, 2, 3, 4], from: 2, to: 5 })) && !/enable/.test(filter('blur', { box: [1, 2, 3, 4], from: 0, to: 0 })), 'blur span');
    ok(/palettegen=stats_mode=diff/.test(gifFilter({ fps: 20, width: 960 }, { w: 320, h: 240 })) && /scale=320:-2/.test(gifFilter({ fps: 20, width: 960 }, { w: 320, h: 240 })), 'a GIF is never wider than its source');
    ok(/flags=neighbor/.test(gifFilter({ fps: 20, pixel: true, times: 3 }, { w: 64, h: 64 })) && /dither=none/.test(gifFilter({ fps: 20, pixel: true, times: 3 }, { w: 64, h: 64 })), 'pixel art: hard edges, no dither');
    ok(GIF_FPS.every(f => Number.isInteger(100 / f)) && !Number.isInteger(100 / 30), 'GIF rates are whole hundredths of a second');
    for (const kind of Object.keys(SHAKES)) { // the planted fault: a track that leaves the margin would bring a black edge in
      const k = SHAKES[kind], pts = Array.from({ length: 600 }, (_, i) => shakeAt(kind, i / 30, 7)), mean = pts.reduce((a, p) => a + p.x, 0) / pts.length;
      ok(pts.every(p => Math.abs(p.x) <= k.amp && Math.abs(p.y) <= k.amp && Math.abs(p.roll) <= k.roll), `${kind}: the track stays inside its amplitude`);
      ok(Math.abs(mean) < k.amp * 0.2 && new Set(pts.map(p => p.x)).size > 500, `${kind}: it moves, around the centre`);
      for (const [w, h] of [[1920, 1080], [1080, 1920], [320, 240]]) { const p = shakePlan(kind, { w, h }, 7, 3), slackY = h / rotZoom(w, h, p.roll) - p.ch, slackX = w / rotZoom(w, h, p.roll) - p.cw; ok(slackY >= 2 * p.px && slackX >= 2 * p.px && p.cw % 2 === 0 && p.ch % 2 === 0, `${kind} ${w}x${h}: the crop never reaches an edge, even at --amount 3`); }
    }
    ok(JSON.stringify(shakeAt('handheld', 1.5, 4)) === JSON.stringify(shakeAt('handheld', 1.5, 4)) && shakeAt('handheld', 1.5, 4).x !== shakeAt('handheld', 1.5, 5).x, 'the same seed gives the same track, another seed another');
    ok(!/,/.test(shakeFilter('walk', { w: 320, h: 240 }).replace(/,crop=|,scale=/g, '')), 'the shake expressions hold no comma');
    // span and mend: numbers first, then a real clip with a planted flash
    ok(spanFrames(1, 2, 24, 96).join() === '24,48' && spanFrames(0, 9, 24, 96) === null && spanFrames(2, 1, 24, 96) === null, 'span in whole frames, never the whole clip');
    ok(Math.abs(retime(4, 1.5) - 0.375) < 1e-9 && retime(1.5, 1.5) === 1, 'a longer take is sped to fit');
    ok(seam([1, 1.2, 0.9, 1.1], 1.3).ok && !seam([1, 1.2, 0.9, 1.1], 9).ok && seam([0, 0, 0], 0.6).ok, 'a jump is judged against the clip\'s own movement');
    if (!spawnSync(FF, ['-version']).error) {
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'odysseus-mend-')), P = n => path.join(tmp, n), mk = (vf, out, d = 3) => run(FF, ['-v', 'error', '-y', '-f', 'lavfi', '-i', `testsrc2=s=320x180:r=24:d=${d}`, '-f', 'lavfi', '-i', `sine=300:d=${d}`, '-vf', vf, '-c:v', 'libx264', '-crf', '12', '-pix_fmt', 'yuv420p', '-shortest', P(out)]);
      try {
        mk("drawbox=x=100:y=50:w=90:h=70:color=red:t=fill:enable='between(n,24,35)'", 'bad.mp4'); mk('null', 'good.mp4');
        const d = span(P('bad.mp4'), 1, 1.5, null, P('patch')); ok(fs.existsSync(path.join(d.dir, 'before.png')) && fs.existsSync(path.join(d.dir, 'after.png')) && d.frames === 12, 'span keeps the good frame on each side: ' + d.frames);
        run(FF, ['-v', 'error', '-y', '-ss', '1', '-t', '0.5', '-i', P('good.mp4'), '-vf', 'eq=brightness=0.06', '-c:v', 'libx264', '-crf', '12', P('take.mp4')]);
        const m = mend(d.dir, P('take.mp4'), P('fixed.mp4')); ok(m.ok && m.frames === 72, 'the good take goes in, no frame lost: ' + JSON.stringify(m)); ok(probe(P('fixed.mp4')).sound, 'the sound stays');
        ok(alike(P('fixed.mp4'), P('good.mp4')) > 0.95 && alike(P('fixed.mp4'), P('good.mp4')) > alike(P('bad.mp4'), P('good.mp4')), 'the mended clip is the good one');
        mk('hue=h=140,negate', 'other.mp4', 1); const w = mend(d.dir, P('other.mp4'), P('wrong.mp4')); ok(!w.ok && /jumps/.test(w.why.join()), 'planted fault: a take that does not join is refused: ' + JSON.stringify(w));
        const b = span(P('bad.mp4'), 1, 1.5, [90, 40, 120, 90], P('patchbox')); run(FF, ['-v', 'error', '-y', '-ss', '1', '-t', '0.5', '-i', P('good.mp4'), '-c:v', 'libx264', '-crf', '12', P('plain.mp4')]); const n = mend(b.dir, P('plain.mp4'), P('boxed.mp4')); ok(n.ok && alike(P('boxed.mp4'), P('good.mp4')) > 0.95, 'only the box is replaced: ' + JSON.stringify(n));
        const mid = (x, y) => x > 38 && x < 54 && y > 20 && y < 32, left = apart(tiny(P('boxed.mp4'))[30], tiny(P('good.mp4'))[30], mid); ok(left < 6, 'nothing of the old piece shines through: ' + left.toFixed(1));
      } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
    }
    console.log('clipfix self-test: ok'); process.exit(0);
  }
  if (!CMDS.includes(cmd)) fail(USE);
  const kind = o.kind || 'handheld', numOf = (k, d, lo, hi) => { const v = o[k] === undefined ? d : Number(o[k]); if (!Number.isFinite(v) || v < lo || v > hi) fail(`--${k} is a number from ${lo} to ${hi}`); return v; };
  if (cmd === 'shake' && !SHAKES[kind]) fail(`--kind is breath, handheld or walk (not "${kind}")`);
  if (cmd === 'shake' && o.track !== undefined) { // the track as numbers, for a camera in code
    const n = numOf('track', 0, 1, 100000), fps = numOf('fps', 30, 1, 240), seed = numOf('seed', 1, 0, 1e9), amount = numOf('amount', 1, 0.1, 3);
    console.log(JSON.stringify({ kind, seed, amount, fps, unit: 'x and y are shares of the frame height (three.js: times the visible height at the subject), roll is degrees; add them to the finished camera, never feed them back into it', frames: Array.from({ length: n }, (_, i) => shakeAt(kind, i / fps, seed, amount)) }, null, 1)); process.exit(0);
  }
  if (!f || !fs.existsSync(f)) fail(f ? `No file ${f}` : USE);
  if (cmd === 'span') { if (o.from === undefined || o.to === undefined) fail('span needs --from and --to in seconds, e.g. --from 2.1 --to 3.4'); let bx = null; if (o.box !== undefined) { bx = box(o.box); const i = probe(f); if (!bx || bx[0] + bx[2] > i.w || bx[1] + bx[3] > i.h) fail(`--box is x,y,w,h inside the ${i.w}x${i.h} picture`); }
    const P = span(f, +o.from, +o.to, bx, o.out || f.replace(/(\.\w+)?$/, '-patch')); console.log(`${P.dir}: ${P.frames} frames (${P.seconds} s) out of ${P.total}${bx ? ', only the box' : ''}.\nMake the new take with ${P.a ? 'before.png as its start picture' : 'no start picture (the piece opens the clip)'}${P.b < P.total ? ' and after.png as its end picture' : ''}, the same prompt as the clip and what was wrong named (bad.png shows it). If the tool's shortest clip is much longer than ${P.seconds} s, widen --from and --to first. Paid tool: spend.mjs --check before it.\nThen: node scripts/clipfix.mjs mend ${P.dir} <new-take.mp4>`); process.exit(0); }
  if (cmd === 'mend') { const take = pos[2]; if (!take || !fs.existsSync(take) || !fs.existsSync(path.join(f, 'patch.json'))) fail('node scripts/clipfix.mjs mend <the folder span made> <new-take.mp4>'); const clip = JSON.parse(fs.readFileSync(path.join(f, 'patch.json'), 'utf8')).clip, to = o.out || clip.replace(/(\.\w+)?$/, '-mended.mp4'); if (path.resolve(to) === path.resolve(clip)) fail('--out is the source: clipfix never writes over the original');
    const m = mend(f, take, to); console.log(`${m.ok ? 'wrote' : 'REFUSED'} ${to}: ${m.how}${m.colour.some(Boolean) ? `, colour fitted (mid grey moves ${m.colour.join(', ')})` : ''}, ${m.frames} frames; joins ${m.joins.map(j => `${j.at} s: ${j.jump} (most ${j.most})`).join(', ')}${m.ok ? '. Watch it once at normal speed' : '. ' + m.why.join('; ')}`); process.exit(m.ok ? 0 : 2); }
  const info = probe(f), out = o.out || (cmd === 'gif' ? f.replace(/(\.\w+)?$/, '.gif') : f.replace(/(\.\w+)?$/, `-${cmd}.mp4`));
  if (path.resolve(out) === path.resolve(f)) fail('--out is the source: clipfix never writes over the original');
  const num = (k, d, lo, hi) => { const v = o[k] === undefined ? d : Number(o[k]); if (!Number.isFinite(v) || v < lo || v > hi) fail(`--${k} is a number from ${lo} to ${hi}`); return v; };
  const opt = { strength: num('strength', 16, 1, 64), amount: cmd === 'denoise' ? num('amount', 4, 0.5, 20) : 4, height: num('height', 540, 144, 2160), from: num('from', 0, 0, 1e6), to: num('to', 0, 0, 1e6) };
  if (cmd === 'straighten') { if (o.deg === undefined) fail('straighten needs --deg, the tilt to undo (negative turns it clockwise), e.g. --deg -1.5'); opt.deg = num('deg', 0, -45, 45); }
  if (cmd === 'blur') { opt.box = box(o.box); if (!opt.box) fail('blur needs --box x,y,w,h in pixels of the picture, e.g. --box 820,300,160,160 (frames.mjs or a still shows where)'); const [x, y, w, h] = opt.box; if (x + w > info.w || y + h > info.h) fail(`--box runs off the ${info.w}x${info.h} picture`); if (o.to !== undefined && opt.to <= opt.from) fail('--to must be after --from'); }
  if (cmd === 'reverse' && info.secs > 60) fail(`${f} is ${info.secs.toFixed(0)} s long: reverse holds every frame in memory, so trim it under a minute first (scripts/lossless.mjs trim)`);
  if (cmd === 'gif') {
    const g = { fps: o.fps === undefined ? 20 : Number(o.fps), pixel: !!o.pixel, times: 3, width: 960 };
    if (!GIF_FPS.includes(g.fps)) fail(`--fps ${o.fps}: a GIF counts time in hundredths of a second, so only some rates hold every frame for the same time. Use 10, 20, 25 or 50`);
    if (g.pixel) { if (o.width !== undefined) fail('--pixel scales by a whole number, never to a fixed width: use --times 2, 3 or 4 instead of --width'); g.times = num('times', 3, 1, 8); if (!Number.isInteger(g.times)) fail('--times is a whole number from 1 to 8'); } else { if (o.times !== undefined) fail('--times belongs to --pixel'); g.width = num('width', 960, 16, 3840); }
    if (o.to !== undefined && opt.to <= opt.from) fail('--to must be after --from');
    const span = [...(opt.from ? ['-ss', String(opt.from)] : []), ...(o.to !== undefined ? ['-t', String(opt.to - opt.from)] : [])];
    const r = run(FF, ['-v', 'error', '-y', ...span, '-i', f, '-filter_complex', gifFilter(g, info), '-loop', '0', out]); if (r.status) fail('ffmpeg: ' + String(r.stderr).trim().split('\n').pop());
    const q = probe(out), mb = fs.statSync(out).size / 1048576;
    console.log(`wrote ${out}: gif, ${q.w}x${q.h}, ${g.fps} fps, ${q.secs.toFixed(2)} s, ${mb.toFixed(2)} MB${g.pixel ? `; pixel art: scaled ${g.times}x with hard edges, no dither` : ''} (source untouched; no sound in a GIF)`); process.exit(0);
  }
  let vf = filter(cmd, opt, info), shook = '', moved = '';
  if (cmd === 'shake') { const seed = num('seed', 1, 0, 1e9), amount = num('amount', 1, 0.1, 3), p = shakePlan(kind, info, seed, amount); if (p.ch < info.h / 2) fail(`--amount ${amount} would zoom this ${info.w}x${info.h} picture past 2x: lower it`); vf = shakeFilter(kind, info, seed, amount); shook = ` (${kind}, seed ${seed})`; moved = `\nit moves up to ${p.px} px and turns up to ${p.roll} degrees, zoomed ${p.zoom}x so no edge shows; the sound is copied as it was`; }
  if (cmd === 'bars') {
    const d = run(FF, ['-hide_banner', '-i', f, '-t', String(Math.min(info.secs || 10, 60)), '-vf', 'cropdetect=24:2:0', '-f', 'null', '-']);
    const c = commonCrop(d.stderr); if (!c) fail(`ffmpeg found no crop in ${f}`);
    const [cw, ch] = c.split(':').map(Number); if (cw === info.w && ch === info.h) { console.log(`no black bars in ${f}: nothing to crop`); process.exit(0); }
    vf = `crop=${c}`; console.log(`black bars found: keeping ${cw}x${ch} of ${info.w}x${info.h}`);
  }
  const a = ['-v', 'error', '-y', '-i', f, ...(cmd === 'blur' ? ['-filter_complex', vf, '-map', '[v]', '-map', '0:a?'] : ['-vf', vf]), ...ENC];
  if (info.sound) a.push(...(cmd === 'reverse' ? ['-af', 'areverse', '-c:a', 'aac', '-b:a', '192k'] : cmd === 'proxy' ? ['-c:a', 'aac', '-b:a', '128k'] : ['-c:a', 'copy']));
  if (cmd === 'proxy') a.splice(a.indexOf('-crf') + 1, 1, '26');
  const r = run(FF, [...a, out]); if (r.status) fail('ffmpeg: ' + String(r.stderr).trim().split('\n').pop());
  const g = probe(out); console.log(`wrote ${out}: ${cmd}${shook}, ${g.w}x${g.h}, ${g.secs.toFixed(2)} s (source ${info.w}x${info.h}, ${info.secs.toFixed(2)} s, untouched)${moved}`);
}
