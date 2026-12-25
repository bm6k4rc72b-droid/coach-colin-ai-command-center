#!/usr/bin/env node
// Check, correct, match and grade the colour of a video. See guides/colour.md. Needs ffmpeg.
//   node scripts/grade.mjs --check film.mp4                    levels, clipping, colour cast and jumps per shot
//   node scripts/grade.mjs --scopes film.mp4 scopes.jpg [--at 12.5]   a frame with its waveform and vectorscope (skin line drawn)
//   node scripts/grade.mjs --sheet film.mp4 sheet.jpg          one frame from every shot, to see if they match
//   node scripts/grade.mjs in.mp4 out.mp4 [--balance] [--match ref.jpg|ref.mp4] [--look warm-film] [--strength 0.7] [--lut file.cube]
//   node scripts/grade.mjs --looks
// Order inside one run: balance (or match), then the LUT, then the look. Correct before you add a look.
import './oops.js'; // plain-English errors
import { label } from './drawtext.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { directorChain } from './director-look.mjs';

const argv = process.argv.slice(2), a = { _: [] };
for (let i = 0; i < argv.length; i++) argv[i].startsWith('--') ? a[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true : a._.push(argv[i]);
const ff = (args, opt = {}) => spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...args], { encoding: 'utf8', maxBuffer: 1 << 29, ...opt });
const need = f => { if (!f || f === true || !fs.existsSync(f)) { console.error('File not found: ' + f); process.exit(1); } };
const fail = (r, what) => { if (r.error || r.status) { console.error(what + ' failed\n' + (r.stderr || '').slice(-600)); process.exit(1); } };

// a look is an ffmpeg filter chain; each has the feeling it is for
export const LOOKS = {
  natural: ['eq=saturation=1.03', 'true colour, a touch of life: news, vlogs, tutorials, products'],
  'warm-film': ["curves=all='0/0.035 0.5/0.51 1/0.97',colorbalance=rs=0.03:bs=-0.03:rm=0.04:bm=-0.04,eq=saturation=0.94", 'warm, soft, lifted blacks: memories, family, food, slow stories'],
  golden: ['colorbalance=rs=0.05:gs=0.015:bs=-0.06:rm=0.06:gm=0.02:bm=-0.06:rh=0.03:bh=-0.04,eq=saturation=1.06', 'late sun: hope, romance, travel'],
  cold: ['colorbalance=rs=-0.04:bs=0.06:rm=-0.03:bm=0.05,eq=saturation=0.8:contrast=1.05', 'cool and quiet: loneliness, winter, clinical, tech'],
  bleach: ["eq=saturation=0.55:contrast=1.22,curves=all='0/0 0.25/0.2 0.75/0.8 1/1'", 'low colour, hard contrast: war, crime, grit'],
  noir: ["hue=s=0,eq=contrast=1.28,curves=all='0/0 0.3/0.22 0.7/0.78 1/1'", 'black and white with deep shadows: mystery, crime, memory'],
  pastel: ["curves=all='0/0.08 1/0.96',eq=saturation=0.85:brightness=0.02,colorbalance=rh=0.03:bh=0.04", 'soft and light: dreamy, young, lifestyle'],
  faded: ["curves=all='0/0.1 1/0.9',eq=saturation=0.72,colorbalance=rs=0.03:bs=-0.02", 'old print: archive, the past, nostalgia'],
  sepia: ["colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131,curves=all='0/0.05 1/0.95'", 'brown old photograph: history, the distant past'],
  night: ['colorbalance=rs=-0.06:gs=-0.01:bs=0.08:rm=-0.05:bm=0.06,eq=brightness=-0.05:saturation=0.85:contrast=1.08', 'blue night with bright practical lights: night scenes, suspense'],
  'high-key': ["curves=all='0/0.06 0.5/0.62 1/1',eq=saturation=0.92", 'bright and airy: beauty, wellness, clean products'],
  matte: ["curves=all='0/0.06 1/0.94',eq=saturation=0.96", 'flat matte print: fashion, editorial, music'],
  'teal-orange': ['colorbalance=rs=-0.08:bs=0.08:rh=0.06:bh=-0.08,eq=saturation=1.1', 'blockbuster default: use only when the story truly is a blockbuster (see no-slop)']
};

// Director looks (--look nolan): each director's palette in directors.json turned into a grade.
const DIRS = JSON.parse(fs.readFileSync(new URL('./directors.json', import.meta.url), 'utf8')).directors;
for (const d of DIRS) if (d.palette) LOOKS[d.id] = [directorChain(d.palette), d.name + ': ' + d.palette.words];
if (a.director) a.look = a.director;

if (a.looks) {
  for (const [k, [, why]] of Object.entries(LOOKS)) console.log(k.padEnd(12), why);
  console.log('\nUse --look <name> --strength 0.4..1 after correcting (a director id works too: --look nolan). --lut file.cube takes any LUT.');
  process.exit(0);
}

// ---- measuring -------------------------------------------------------------
const KEYS = ['YMIN', 'YLOW', 'YAVG', 'YHIGH', 'YMAX', 'UAVG', 'VAVG', 'SATAVG'];
function stats(file, fps = 4) {
  const isPic = /\.(jpe?g|png|webp|bmp)$/i.test(file);
  const r = ff(['-i', file, '-an', '-vf', (isPic ? '' : `fps=${fps},`) + 'scale=640:-2,format=yuv420p,signalstats,metadata=mode=print', '-f', 'null', '-']);
  fail(r, 'Reading ' + file);
  const frames = []; let cur = null;
  for (const line of r.stderr.split(/\r?\n/)) {
    const t = line.match(/pts_time:([\d.]+)/); if (t) { cur = { t: +t[1] }; frames.push(cur); continue; }
    const m = line.match(/lavfi\.signalstats\.(\w+)=([\d.]+)/); if (m && cur && KEYS.includes(m[1])) cur[m[1]] = +m[2];
  }
  if (!frames.length) { console.error('No frames read from ' + file); process.exit(1); }
  return frames;
}
function cuts(file) {
  const r = ff(['-i', file, '-an', '-vf', 'scale=320:-2,scdet=threshold=12', '-f', 'null', '-']);
  return [...r.stderr.matchAll(/lavfi\.scd\.time: ([\d.]+)/g)].map(m => +m[1]);
}
const duration = f => { const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }); return +r.stdout.trim() || 0; };
const mean = (xs, k) => xs.reduce((s, x) => s + x[k], 0) / xs.length;
const summary = fr => ({ YMIN: Math.min(...fr.map(x => x.YMIN)), YMAX: Math.max(...fr.map(x => x.YMAX)), ...Object.fromEntries(['YLOW', 'YAVG', 'YHIGH', 'UAVG', 'VAVG', 'SATAVG'].map(k => [k, mean(fr, k)])) });
const castName = (du, dv) => { const ang = Math.atan2(dv, du) * 180 / Math.PI; return ang > 60 && ang < 150 ? 'red/orange' : ang >= 150 || ang < -150 ? 'yellow/green' : ang <= -30 && ang > -120 ? 'green/cyan' : ang <= -120 ? 'green' : 'blue/magenta'; };

if (a.check) {
  const f = a.check === true ? a._[0] : a.check; need(f);
  const fr = stats(f), cs = cuts(f), end = duration(f) || fr[fr.length - 1].t;
  const edges = [0, ...cs.filter(t => t > 0.3 && t < end - 0.3), end], shots = [];
  for (let i = 0; i < edges.length - 1; i++) { const part = fr.filter(x => x.t >= edges[i] && x.t < edges[i + 1]); if (part.length) shots.push({ from: edges[i], to: edges[i + 1], ...summary(part) }); }
  const problems = [], fmt = t => t.toFixed(1) + 's';
  console.log(`${f}: ${shots.length} shot(s), ${end.toFixed(1)} s\n`);
  console.log('shot  from     to       black  mid  white  cast        sat');
  shots.forEach((s, i) => {
    const du = s.UAVG - 128, dv = s.VAVG - 128, c = Math.hypot(du, dv);
    console.log(`${String(i + 1).padStart(4)}  ${fmt(s.from).padEnd(8)} ${fmt(s.to).padEnd(8)} ${String(Math.round(s.YLOW)).padStart(5)} ${String(Math.round(s.YAVG)).padStart(4)} ${String(Math.round(s.YHIGH)).padStart(6)}  ${(c > 5 ? castName(du, dv) + ' ' + c.toFixed(0) : 'neutral').padEnd(11)} ${Math.round(s.SATAVG)}`);
    const at = `shot ${i + 1} (${fmt(s.from)})`;
    if (s.YLOW <= 17.5) problems.push(`${at}: a tenth of the picture or more is pure black. Crushed shadows lose detail; lift the black point unless it is a choice.`);
    if (s.YHIGH >= 233) problems.push(`${at}: a tenth of the picture or more is pure white. Bring the highlights down if detail is lost.`);
    if (s.YMIN > 40) problems.push(`${at}: nothing in the frame is black (darkest ${Math.round(s.YMIN)}). It will look grey and washed out unless the look is faded on purpose.`);
    if (s.YMAX < 190) problems.push(`${at}: nothing in the frame is bright (brightest ${Math.round(s.YMAX)}). It will look dull; lift the white point.`);
    if (c > 10) problems.push(`${at}: strong ${castName(du, dv)} cast. Fine for a chosen look; otherwise fix the white balance.`);
    if (s.SATAVG > 60) problems.push(`${at}: very saturated (${Math.round(s.SATAVG)}). Check skin is not orange.`);
    if (i) {
      const p = shots[i - 1], dy = s.YAVG - p.YAVG, dc = Math.hypot(s.UAVG - p.UAVG, s.VAVG - p.VAVG);
      if (Math.abs(dy) > 28) problems.push(`cut at ${fmt(s.from)}: brightness jumps ${dy > 0 ? 'up' : 'down'} by ${Math.abs(Math.round(dy))}. Match it to the shot before, unless the story moves somewhere brighter or darker.`);
      if (dc > 7) problems.push(`cut at ${fmt(s.from)}: colour jumps (${dc.toFixed(0)}). Match the shots (grade.mjs --match).`);
    }
  });
  const all = summary(fr);
  console.log(`\nwhole film: black ${Math.round(all.YLOW)}, mid ${Math.round(all.YAVG)}, white ${Math.round(all.YHIGH)} (on a 16 to 235 scale), saturation ${Math.round(all.SATAVG)}`);
  console.log(problems.length ? '\nTo look at:\n- ' + problems.join('\n- ') : '\nNo colour problems found. Now judge the look by eye.');
  process.exit(0);
}

// ---- scopes and sheet -------------------------------------------------------
// the skin line: all skin tones fall near the direction of a skin colour on the U-V plane
const SKIN = (() => { const [r, g, b] = [0.9, 0.66, 0.52], u = -0.169 * r - 0.331 * g + 0.5 * b, v = 0.5 * r - 0.419 * g - 0.081 * b, n = Math.hypot(u, v); return [u / n, v / n]; })();
if (a.scopes) {
  const f = a.scopes === true ? a._[0] : a.scopes, out = a._[a.scopes === true ? 1 : 0] || 'scopes.jpg'; need(f);
  const at = a.at ? +a.at : Math.max(0, duration(f) / 2);
  // the vectorscope puts U across and V up (top is high V); the line runs from the centre toward skin
  const [su, sv] = SKIN, line = `if(lt(abs((X-128)*(${sv.toFixed(4)})-(128-Y)*(${su.toFixed(4)})),1.1)*gt((X-128)*(${su.toFixed(4)})+(128-Y)*(${sv.toFixed(4)}),0),`;
  const fc = `[0:v]scale=-2:540,format=yuv444p,split=3[p][w][v];[w]waveform=g=green:fl=numbers:s=ire:i=0.04,scale=540:540,format=rgb24[wf];` +
    `[v]vectorscope=m=color3:g=green:i=0.08:e=0,scale=256:256,format=rgb24,geq=r='${line}255,r(X,Y))':g='${line}150,g(X,Y))':b='${line}60,b(X,Y))',scale=540:540[vs];[p]format=rgb24[pp];[pp][wf][vs]hstack=3`;
  const r = ff(['-y', '-ss', String(at), '-i', f, '-frames:v', '1', '-filter_complex', fc, '-q:v', '3', out]); fail(r, 'Scopes');
  console.log(`wrote ${out}: frame at ${at.toFixed(1)} s, waveform (bottom black, top white), vectorscope (orange line = skin)`);
  process.exit(0);
}
if (a.sheet) {
  const f = a.sheet === true ? a._[0] : a.sheet, out = a._[a.sheet === true ? 1 : 0] || 'sheet.jpg'; need(f);
  const end = duration(f), edges = [0, ...cuts(f).filter(t => t > 0.3 && t < end - 0.3), end], dir = fs.mkdtempSync(path.join(os.tmpdir(), 'grade-'));
  const mids = edges.slice(0, -1).map((t, i) => (t + edges[i + 1]) / 2).slice(0, 48);
  mids.forEach((t, i) => fail(ff(['-y', '-ss', String(t), '-i', f, '-frames:v', '1', '-vf', `scale=480:270:force_original_aspect_ratio=decrease,pad=480:270:(ow-iw)/2:(oh-ih)/2${label(`drawtext=text='${i + 1}  ${t.toFixed(1)}s':x=8:y=8:fontsize=20:fontcolor=white:box=1:boxcolor=black@0.6`)}`, path.join(dir, String(i).padStart(3, '0') + '.png')]), 'Frame'));
  const cols = Math.min(4, mids.length), rows = Math.ceil(mids.length / cols);
  fail(ff(['-y', '-framerate', '1', '-i', path.join(dir, '%03d.png'), '-vf', `tile=${cols}x${rows}:padding=6:color=0x222222`, '-frames:v', '1', '-q:v', '3', out]), 'Sheet');
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`wrote ${out}: ${mids.length} shot(s). Faces, blacks and colour should match within each scene.`);
  process.exit(0);
}

// ---- grading -----------------------------------------------------------------
const [src, out] = a._;
if (!src || !out) { console.error('node scripts/grade.mjs in.mp4 out.mp4 [--balance] [--match ref] [--lut file.cube] [--look name] [--strength 0.7]\n       node scripts/grade.mjs --check film.mp4 | --scopes film.mp4 out.jpg | --sheet film.mp4 out.jpg | --looks'); process.exit(1); }
need(src);
if (a.look && !LOOKS[a.look]) { console.error('Unknown look. Run --looks.'); process.exit(1); }
if (a.lut) need(a.lut);
const chain = [], notes = [], clip = (e, lo = 16, hi = 235) => `clip(${e},${lo},${hi})`;
if (a.balance || a.match) {
  const me = summary(stats(src, 2));
  if (a.match) {
    need(a.match); const ref = summary(stats(a.match, 2));
    const k = (ref.YHIGH - ref.YLOW) / Math.max(8, me.YHIGH - me.YLOW), s = Math.min(2, Math.max(0.3, (ref.SATAVG + 1) / (me.SATAVG + 1)));
    chain.push(`lutyuv=y='${clip(`(val-${me.YLOW.toFixed(1)})*${k.toFixed(4)}+${ref.YLOW.toFixed(1)}`)}':u='${clip(`(val-${me.UAVG.toFixed(2)})*${s.toFixed(3)}+${ref.UAVG.toFixed(2)}`, 16, 240)}':v='${clip(`(val-${me.VAVG.toFixed(2)})*${s.toFixed(3)}+${ref.VAVG.toFixed(2)}`, 16, 240)}'`);
    notes.push(`matched to ${a.match}: levels x${k.toFixed(2)}, colour moved ${Math.hypot(ref.UAVG - me.UAVG, ref.VAVG - me.VAVG).toFixed(1)}, saturation x${s.toFixed(2)}`);
  } else {
    // move only the side that is off: the darkest tenth down to near black, the brightest tenth up to near white
    const du = 128 - me.UAVG, dv = 128 - me.VAVG, ys = [];
    const lo = me.YLOW, hi = me.YHIGH, L2 = lo > 40 ? 30 : lo, H2 = hi < 190 ? 205 : hi;
    if (L2 !== lo || H2 !== hi) {
      // stretch around the middle, never more than 2 times: a flat shot pulled too far turns to posterised noise
      const k = Math.min(2, (H2 - L2) / Math.max(8, hi - lo)), mid = (lo + hi) / 2, to = (L2 + H2) / 2, base = to - (mid - lo) * k;
      ys.push(`(val-${mid.toFixed(1)})*${k.toFixed(4)}+${to.toFixed(1)}`);
      notes.push(`levels: darkest tenth ${Math.round(lo)} to ${Math.round(base)}, brightest tenth ${Math.round(hi)} to ${Math.round(base + (hi - lo) * k)}`);
      if (to > mid + 10) notes.push('brightened: if this shot is dark on purpose (night, horror), leave out --balance');
    }
    const shift = Math.hypot(du, dv) > 2 ? 0.7 : 0;
    if (ys.length || shift) chain.push(`lutyuv=y='${ys.length ? clip(ys[0]) : 'val'}':u='${shift ? clip(`val+${(du * shift).toFixed(2)}`, 16, 240) : 'val'}':v='${shift ? clip(`val+${(dv * shift).toFixed(2)}`, 16, 240) : 'val'}'`);
    if (shift) notes.push(`colour cast pulled ${Math.round(shift * 100)}% toward neutral`);
    if (!chain.length) notes.push('balance: already full range and neutral, left alone');
  }
}
if (a.lut) { chain.push(`lut3d=file='${a.lut.replace(/\\/g, '/').replace(/:/g, '\\:')}'`); notes.push('LUT ' + path.basename(a.lut)); }
let fc = `[0:v]format=yuv420p${chain.length ? ',' + chain.join(',') : ''}`;
if (a.look) {
  const s = Math.min(1, Math.max(0, a.strength ? +a.strength : 0.8));
  fc += s >= 0.999 ? `,${LOOKS[a.look][0]}[v]` : `,split[a][b];[b]${LOOKS[a.look][0]},format=yuv420p[g];[g][a]blend=all_mode=normal:all_opacity=${s}[v]`; // the first input is the top layer
  notes.push(`look ${a.look} at ${s}`);
  if (a.look === 'teal-orange') notes.push('teal-orange is the stock trailer look: be sure the story wants it');
} else fc += '[v]';
fc = fc.replace(/\[v\]$/, ',scale=out_range=tv,format=yuv420p[v]');
const r = ff(['-y', '-i', src, '-filter_complex', fc, '-map', '[v]', '-map', '0:a?', '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', '-c:a', 'copy', '-movflags', '+faststart', out], { stdio: ['ignore', 'pipe', 'pipe'] });
fail(r, 'Grading');
console.log('wrote', out, '|', notes.join(' | ') || 'no change asked for');
console.log('Now run: node scripts/grade.mjs --check ' + out);
