#!/usr/bin/env node
// The phone look, measured: a video meant to pass as a phone shot (an AI DIY reel, a UGC ad, a commercial) is flagged by viewers and
// by the platforms when it is too clean: no sensor noise, edges sharper than any lens, colours richer than any room, a camera nothing
// holds. This measures those four on every clip (OpenCV, free and local) and refuses the ones no phone produces; --fix writes a copy
// with mild grain, a touch of softening, ordinary colours and a slight handheld sway.
//   node scripts/real.mjs clip.mp4|folder [--project <folder>] [--world camera|drawn] [--py <python>] [--fps 2] [--out file.json]
//                        [--noise 1.2] [--sharp 900] [--sat 0.45] [--fix <out.mp4|folder>] [--shake 1]
//       exit 2 when a clip is too clean (noise under --noise levels in flat areas), too sharp (edge energy over --sharp with low noise)
//       or too saturated (mean saturation over --sat); a camera that never moves is a note (a propped phone is real too), and --fix adds
//       the sway only with --shake. exit 1 when OpenCV is missing (prints the install command, installs nothing).
// Judged only in a camera's world (see physics.mjs: --world, or --project's pipeline and Look line); a drawn style is clean on purpose.
// Thresholds come from three AI reels and the look of compressed phone video; they are starting points, not law: say so when one is close.
import './oops.js';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
const [target] = pos; if (!target || !fs.existsSync(target)) { console.log('node scripts/real.mjs clip.mp4|folder [--project folder] [--world camera|drawn] [--fix out.mp4] [--shake 1]'); process.exit(1); }

const DRAWN = /\b(drawn|drawing|cutouts?|stick[- ]figure|claymation|clay|pixel|painted|painting|animation|animated|cartoon|cel|flat|collage|sketch|ink|woodblock|print|diagram|motion graphics|kinetic|3d toon|low[- ]poly|stop[- ]motion|puppet)\b/i;
const CAMERA = /\b(photoreal(istic)?|realistic|live[- ]action|footage|filmed|video model|camera|phone|handheld|documentary|cinematic|film look|ugc|commercial|diy)\b/i;
let world = o.world && o.world !== true ? String(o.world) : null, why = world ? `--world ${world}` : '';
if (!world && o.project && o.project !== true) {
  const d = String(o.project), read = f => { try { return fs.readFileSync(path.join(d, f), 'utf8'); } catch { return ''; } };
  let pipeline = ''; try { pipeline = JSON.parse(read('project.json')).pipeline || ''; } catch { }
  const look = (read('brief.md').match(/^\**Look:?\**:?\s*(.+)$/mi) || [])[1] || '';
  if (['ai', 'talk', 'film', 'footage'].includes(pipeline)) { world = 'camera'; why = `pipeline ${pipeline}`; }
  else if (CAMERA.test(look) && !DRAWN.test(look)) { world = 'camera'; why = 'the Look line: ' + look.slice(0, 60); }
  else if (DRAWN.test(look) || pipeline) { world = 'drawn'; why = pipeline ? `pipeline ${pipeline}` : 'the Look line: ' + look.slice(0, 60); }
}
if (!world) { world = 'camera'; why = 'no project or Look line given, so judged as a camera\'s world'; }
if (world !== 'camera') { console.log(`Phone look: not judged, this style is clean on purpose (${why}).`); process.exit(0); }

const py = (o.py && o.py !== true && String(o.py)) || process.env.ODYSSEUS_PY || 'python3';
const probe = spawnSync(py, ['-c', 'import cv2, numpy; print("ok")'], { encoding: 'utf8' });
if (probe.error || probe.status || !/ok/.test(probe.stdout)) { console.error(`OpenCV is not installed for ${py}. Free and local: ${py} -m pip install opencv-python-headless numpy\nAsk the maker before installing anything; --py names another Python, or set ODYSSEUS_PY.`); process.exit(1); }

const HELPER = `
import sys, json, cv2, numpy as np
path, fps, width = sys.argv[1], float(sys.argv[2]), 640
cap = cv2.VideoCapture(path); src = cap.get(cv2.CAP_PROP_FPS) or 25
step = max(1, int(round(src / fps))); prev = None; rows = []; i = 0
while True:
    ok = cap.grab()
    if not ok: break
    if i % step == 0:
        ok, f = cap.retrieve()
        if not ok: break
        h0, w0 = f.shape[:2]; f = cv2.resize(f, (width, int(h0 * width / w0))); g = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY)
        gf = g.astype(np.float32)
        resid = gf - cv2.medianBlur(g, 3).astype(np.float32)  # what a 3x3 median takes out: sensor noise lives here
        gx, gy = cv2.Sobel(gf, cv2.CV_32F, 1, 0), cv2.Sobel(gf, cv2.CV_32F, 0, 1); grad = np.hypot(gx, gy)
        flat = (grad < 24) & (gf > 20) & (gf < 235)  # plain areas, not blown out: noise is measured where there is no detail to confuse it
        noise = float(resid[flat].std()) if flat.sum() > 2000 else float(resid.std())
        sharp = float(cv2.Laplacian(gf, cv2.CV_32F).var())  # edge energy
        hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV); v = hsv[..., 2] > 40
        sat = float(hsv[..., 1][v].mean() / 255.0) if v.sum() > 1000 else 0.0
        move = None
        if prev is not None:
            (dx, dy), _ = cv2.phaseCorrelate(prev, gf); move = float(np.hypot(dx, dy))  # the frame's own shift: the camera
        rows.append({'t': round(i / src, 2), 'noise': round(noise, 3), 'sharp': round(sharp, 1), 'sat': round(sat, 3), 'move': None if move is None else round(move, 3)})
        prev = gf
    i += 1
print(json.dumps({'rows': rows}))
`;
const clips = fs.statSync(target).isDirectory() ? fs.readdirSync(target).filter(f => /\.(mp4|mov|mkv|webm)$/i.test(f)).sort().map(f => path.join(target, f)) : [target];
const NOISE = +(o.noise || 1.2), SHARP = +(o.sharp || 900), SAT = +(o.sat || 0.45);
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const res = [], bad = [];
for (const c of clips) {
  const r = spawnSync(py, ['-c', HELPER, c, String(o.fps || 2)], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status || !r.stdout.trim()) { console.error(`${path.basename(c)}: ${(r.stderr || '').trim().split('\n').pop()}`); process.exit(1); }
  const rows = JSON.parse(r.stdout).rows, name = path.basename(c);
  const noise = med(rows.map(x => x.noise)), sharp = med(rows.map(x => x.sharp)), sat = med(rows.map(x => x.sat));
  const moves = rows.map(x => x.move).filter(x => x !== null), still = moves.length ? moves.filter(m => m < 0.15).length / moves.length : 1;
  const one = { clip: name, noise: +noise.toFixed(2), sharp: +sharp.toFixed(0), sat: +sat.toFixed(3), still: +still.toFixed(2), faults: [] };
  if (noise < NOISE) one.faults.push(`too clean: noise ${noise.toFixed(2)} in flat areas (a phone leaves over ${NOISE}); add grain (real.mjs --fix)`);
  if (sharp > SHARP && noise < NOISE * 1.5) one.faults.push(`too sharp: edge energy ${sharp.toFixed(0)} with little noise (over ${SHARP}); soften a touch (real.mjs --fix)`);
  if (sat > SAT) one.faults.push(`too saturated: mean saturation ${sat.toFixed(2)} (a room on a phone sits under ${SAT}); pull colour back (real.mjs --fix)`);
  if (still > 0.9) console.log(`note ${name}: the camera never moves (${Math.round(still * 100)}% of frames still): a propped phone is real, but say so in the brief, or add the sway (real.mjs --fix --shake 1)`);
  for (const f of one.faults) bad.push(`${name}: ${f}`);
  res.push(one);
}
for (const b of bad) console.log('REFUSED ' + b);
if (o.fix && o.fix !== true) {
  const outDir = clips.length > 1 || fs.statSync(target).isDirectory() ? String(o.fix) : null; if (outDir) fs.mkdirSync(outDir, { recursive: true });
  const shake = o.shake ? +o.shake : 0;
  for (const c of clips) {
    const dst = outDir ? path.join(outDir, path.basename(c)) : String(o.fix); if (path.resolve(dst) === path.resolve(c)) { console.error('--fix never overwrites the source: give another name'); process.exit(1); }
    const sway = shake ? `,crop=iw-16:ih-16:x='8+${(3 * shake).toFixed(1)}*sin(t*1.7)+${(1.5 * shake).toFixed(1)}*sin(t*4.3)':y='8+${(2 * shake).toFixed(1)}*cos(t*1.3)+${(1.5 * shake).toFixed(1)}*sin(t*3.1)',scale=iw+16:ih+16:flags=lanczos` : '';
    const vf = `unsharp=5:5:-0.25:5:5:0,eq=saturation=0.93,noise=alls=7:allf=t+u${sway}`;
    const f = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', c, '-vf', vf, '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'copy', dst], { encoding: 'utf8' });
    if (f.status) { console.error('ffmpeg: ' + (f.stderr || '').trim().slice(-300)); process.exit(1); }
    console.log(`fixed ${path.basename(c)} -> ${dst} (mild grain, a touch softer, colour 93%${shake ? ', handheld sway' : ''}); run real.mjs on it again to see the numbers`);
  }
}
const out = o.out && o.out !== true ? String(o.out) : (clips.length > 1 || fs.statSync(target).isDirectory() ? path.join(target, 'real.json') : target + '.real.json');
fs.writeFileSync(out, JSON.stringify({ world, why, limits: { noise: NOISE, sharp: SHARP, sat: SAT }, clips: res, ran: new Date().toISOString() }, null, 1));
console.log(`Phone look: ${clips.length} clips judged as a camera's world (${why}), ${bad.length ? bad.length + ' refused' : 'noise, edges and colour within what a phone gives'}. Written: ${out}`);
process.exit(bad.length ? 2 : 0);
