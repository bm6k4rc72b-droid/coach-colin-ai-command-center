#!/usr/bin/env node
// Dailies: every clip made since the last dailies, on one sheet, audited, watched the same day. A drifting face or a broken
// clip is caught days before the edit, where it is cheap.
//   node scripts/dailies.mjs <project> [--ref face.jpg] [--all]   new clips in make/ (first, middle and last frame each), the frame audit on
//       each, the reference face in the first column when given. Writes dailies/<date>.jpg and .md, remembers what it saw in dailies.json.
//       Exit 2 when any new clip has an unplanned flag: it does not go to the edit.
//   node scripts/dailies.mjs wall <folder of takes | take1.mp4 ...> --out wall.mp4 [--cols 4] [--cell 320] [--seconds 6] [--per 24]
//       every take playing at once on one screen, numbered, to pick by watching them move. More than --per takes: wall-1.mp4, wall-2.mp4 ...
//       No project needed. The idea is Cerzi/videoswarm (GPL-3.0: idea only, no code taken).
//   node scripts/dailies.mjs test
import './oops.js'; // plain-English errors
import { label } from './drawtext.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
if (pos[0] === 'wall') {
  // every take playing at once on one screen, numbered, so the pick is made by watching them move (a still sheet hides motion faults)
  const VID = /\.(mp4|mov|mkv|webm)$/i, die = m => { console.error(m); process.exit(1); };
  const given = pos.slice(1); if (!given.length) die('node scripts/dailies.mjs wall <folder of takes | take1.mp4 take2.mp4 ...> --out wall.mp4 [--cols 4] [--cell 320] [--seconds 6] [--per 24]');
  const clips = given.flatMap(g => fs.existsSync(g) && fs.statSync(g).isDirectory() ? fs.readdirSync(g).filter(n => VID.test(n)).sort().map(n => path.join(g, n)) : [g]);
  const gone = clips.find(c => !fs.existsSync(c)); if (gone) die('File not found: ' + path.resolve(gone));
  if (!clips.length) die(`No clips (.mp4 .mov .mkv .webm) in ${given.join(', ')}.`);
  if (typeof o.out !== 'string') die('Say where to write it: --out wall.mp4');
  const int = (k, def, lo, hi) => { if (o[k] === undefined) return def; const n = +o[k]; if (!Number.isInteger(n) || n < lo || n > hi) die(`--${k} must be a whole number from ${lo} to ${hi}, not "${o[k]}".`); return n; };
  const per = int('per', 24, 1, 48), cell = int('cell', 320, 64, 960) & ~1, seconds = Math.min(60, Math.max(0.5, +o.seconds || 6));
  const dim = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', clips[0]], { encoding: 'utf8' }).stdout.trim().split(',').map(Number);
  if (!(dim[0] > 0 && dim[1] > 0)) die(`${path.basename(clips[0])} has no picture ffprobe can read.`);
  const ch = Math.round(cell * dim[1] / dim[0] / 2) * 2, pages = Math.ceil(clips.length / per);
  for (let p = 0; p < pages; p++) {
    const part = clips.slice(p * per, (p + 1) * per), cols = Math.min(int('cols', Math.min(part.length, Math.ceil(Math.sqrt(part.length * (ch > cell ? 2 : 1)))), 1, 12), part.length), rows = Math.ceil(part.length / cols);
    const out = pages > 1 ? o.out.replace(/(\.\w+)$/, `-${p + 1}$1`) : o.out;
    const fc = part.map((c, i) => `[${i}:v]fps=24,scale=${cell}:${ch}:force_original_aspect_ratio=decrease,pad=${cell}:${ch}:(ow-iw)/2:(oh-ih)/2:black,setsar=1${label(`drawtext=text='${p * per + i + 1}':x=6:y=6:fontsize=${Math.max(14, Math.round(cell / 9))}:fontcolor=white:box=1:boxcolor=black@0.6`)}[c${i}]`).join(';') + ';'
      + (part.length > 1 ? part.map((_, i) => `[c${i}]`).join('') + `xstack=inputs=${part.length}:fill=black:layout=${part.map((_, i) => `${(i % cols) * cell}_${Math.floor(i / cols) * ch}`).join('|')}[x];[x]` : '[c0]') + `pad=${cols * cell}:${rows * ch}:0:0:black[v]`;
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...part.flatMap(c => ['-stream_loop', '-1', '-i', c]), '-filter_complex', fc, '-map', '[v]', '-t', String(seconds), '-an', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '20', out], { encoding: 'utf8' });
    if (r.status) die('ffmpeg could not build the wall: ' + String(r.stderr).trim().split('\n').slice(-2).join(' '));
    console.log(`wrote ${out}: ${part.length} takes, ${cols} across, ${cols * cell}x${rows * ch}, ${seconds} s (a shorter take plays again)`);
    part.forEach((c, i) => console.log(`  ${p * per + i + 1} = ${path.basename(c)}`));
  }
  console.log('Watch it, then say the numbers to keep. Faults a still sheet hides show here: a wobble, a pop, a face that drifts. No sound: the picture is being picked.');
  process.exit(0);
}
if (pos[0] === 'test') {
  const os = await import('node:os'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dailies test ')), W = n => path.join(tmp, n), fails = [], ok = (name, c) => { if (!c) fails.push(name); console.log((c ? 'ok   ' : 'FAIL ') + name); };
  const me = fileURLToPath(import.meta.url), run = (...a) => { const r = spawnSync(process.execPath, [me, ...a], { encoding: 'utf8' }); return { status: r.status, out: (r.stdout + r.stderr).trim() }; };
  const COL = { a: 'red', b: 'green', c: 'blue', d: 'white', e: 'yellow' }; fs.mkdirSync(W('takes'));
  for (const [n, c] of Object.entries(COL)) spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=${c}:s=180x320:r=12:d=${n === 'a' ? 1 : 2}`, '-pix_fmt', 'yuv420p', W('takes/take-' + n + '.mp4')]);
  let r = run('wall', W('takes'), '--cols', '3', '--cell', '90', '--seconds', '2', '--out', W('wall.mp4'));
  const probe = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'csv=p=0', W('wall.mp4')], { encoding: 'utf8' }).stdout.replace(/\s+/g, ',');
  ok(`wall: five takes at three across is one 270x320 film of 2 s (${probe})`, r.status === 0 && /^270,320,2\.0/.test(probe));
  ok('wall: every take is numbered in the list it prints, in name order', /1 = take-a\.mp4/.test(r.out) && /5 = take-e\.mp4/.test(r.out));
  const px = spawnSync('ffmpeg', ['-v', 'error', '-ss', '1.5', '-i', W('wall.mp4'), '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 26 }).stdout, at = (x, y) => px.length >= 270 * 320 * 3 ? [...px.subarray((y * 270 + x) * 3, (y * 270 + x) * 3 + 3)] : [0, 0, 0];
  const A = at(45, 120), B = at(135, 120), C = at(225, 120), D = at(45, 280), E = at(135, 280), F = at(225, 280);
  ok(`wall: each take plays in its own cell (red ${A}, green ${B}, blue ${C}, white ${D}, yellow ${E})`, A[0] > 180 && A[1] < 80 && B[1] > 100 && B[0] < 80 && C[2] > 180 && C[0] < 80 && D.every(v => v > 180) && E[0] > 180 && E[1] > 180 && E[2] < 80);
  ok(`wall: a take shorter than the wall plays again, it does not go black (red at 1.5 s: ${A}); the spare cell is black (${F})`, A[0] > 180 && F.every(v => v < 40));
  r = run('wall', W('takes'), '--cols', '2', '--cell', '90', '--per', '4', '--seconds', '1', '--out', W('p.mp4'));
  ok('wall: more takes than --per go on a second film, and both are named', r.status === 0 && fs.existsSync(W('p-1.mp4')) && fs.existsSync(W('p-2.mp4')) && /p-2\.mp4/.test(r.out));
  fs.mkdirSync(W('empty')); r = run('wall', W('empty'), '--out', W('x.mp4')); ok('wall refuses a folder with no clips in one line', r.status === 1 && /no clips/i.test(r.out) && r.out.split('\n').length === 1);
  r = run('wall', W('takes'), '--cols', '0', '--out', W('x.mp4')); ok('wall refuses --cols 0', r.status === 1 && /--cols/.test(r.out));
  r = run('wall', W('takes')); ok('wall refuses a call with no --out', r.status === 1 && /--out/.test(r.out));
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(fails.length ? `dailies self-test: ${fails.length} failed` : 'dailies self-test: ok'); process.exit(fails.length ? 1 : 0);
}
const d = path.resolve(pos[0] || '.'); if (!fs.existsSync(path.join(d, 'project.json'))) { console.error('No project.json in ' + d + '. node scripts/dailies.mjs <project folder>'); process.exit(1); }
const mk = path.join(d, 'make'), VIDEO = /\.(mp4|mov|mkv|webm)$/i, dd = path.join(d, 'dailies'), seenFile = path.join(dd, 'dailies.json');
fs.mkdirSync(dd, { recursive: true });
const seen = fs.existsSync(seenFile) && !o.all ? JSON.parse(fs.readFileSync(seenFile, 'utf8')) : {};
const clips = fs.existsSync(mk) ? fs.readdirSync(mk).filter(f => VIDEO.test(f)).map(f => path.join(mk, f)).filter(f => { const m = fs.statSync(f).mtimeMs; return !seen[path.basename(f)] || seen[path.basename(f)] < m; }).sort() : [];
if (!clips.length) { console.log('Dailies: nothing new in make/ since the last dailies.'); process.exit(0); }
const date = new Date().toISOString().slice(0, 10), sheet = path.join(dd, date + '.jpg'), rows = [], flagged = [], tmp = [];
const dur = f => +(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout || 0) || 1;
clips.forEach((f, i) => {
  const a = spawnSync(process.execPath, [path.join(here, 'framegate.mjs'), 'audit', f], { encoding: 'utf8' }), line = (a.stdout.match(/^Frame audit:.*$/m) || ['frame audit could not run'])[0].replace(/ Written:.*$/, '');
  const n = (a.stdout.match(/(\d+) unplanned flag/) || [])[1]; if (a.status) flagged.push(path.basename(f));
  const D = dur(f), ins = [0.05, 0.5, 0.95].map(x => (D * x).toFixed(2)), row = path.join(dd, `.row${i}.jpg`); tmp.push(row);
  const fc = (o.ref ? '[0:v]scale=-2:240[r];' : '') + ins.map((_, j) => `[${j + (o.ref ? 1 : 0)}:v]scale=-2:240[f${j}]`).join(';') + ';' + (o.ref ? '[r]' : '') + ins.map((_, j) => `[f${j}]`).join('') + `hstack=inputs=${ins.length + (o.ref ? 1 : 0)}${label(`drawtext=text='${path.basename(f).replace(/[':]/g, ' ')}  ${(n || '?')} flags':x=8:y=8:fontsize=18:fontcolor=white:box=1:boxcolor=black@0.5`)}`;
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...(o.ref ? ['-i', String(o.ref)] : []), ...ins.flatMap(t => ['-ss', t, '-i', f]), '-filter_complex', fc, '-frames:v', '1', '-q:v', '3', row]);
  if (r.status) spawnSync('ffmpeg', ['-v', 'error', '-y', ...(o.ref ? ['-i', String(o.ref)] : []), ...ins.flatMap(t => ['-ss', t, '-i', f]), '-filter_complex', fc.replace(/,drawtext=[^;]*$/, ''), '-frames:v', '1', '-q:v', '3', row]); // no font for drawtext: the row without its label
  rows.push(`- ${path.basename(f)}: ${line}${a.status ? '  FLAGGED' : ''}`);
  seen[path.basename(f)] = Date.now();
});
const ok = tmp.filter(fs.existsSync);
if (ok.length) { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...ok.flatMap(x => ['-i', x]), '-filter_complex', ok.length > 1 ? ok.map((_, j) => `[${j}:v]`).join('') + `vstack=inputs=${ok.length}` : 'null', '-frames:v', '1', '-q:v', '3', sheet]); if (r.status) console.error('could not stack the rows'); }
tmp.forEach(x => fs.rmSync(x, { force: true }));
const md = [`# Dailies ${date}`, '', `${clips.length} new clip${clips.length > 1 ? 's' : ''} in make/${o.ref ? ', the reference face in the first column' : ''}. Sheet: ${sheet}`, '', ...rows, '', flagged.length ? `FLAGGED: ${flagged.join(', ')}. These do not go to the edit: retake or trim, then dailies again.` : 'No flags. Now look: same face, hair, outfit and room in every row? Anything that could be from any other AI video?'];
fs.writeFileSync(path.join(dd, date + '.md'), md.join('\n') + '\n'); fs.writeFileSync(seenFile, JSON.stringify(seen, null, 2) + '\n');
console.log(md.join('\n'));
process.exit(flagged.length ? 2 : 0);
