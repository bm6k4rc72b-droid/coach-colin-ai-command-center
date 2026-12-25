#!/usr/bin/env node
// The face gate, measured: how close the face in every frame of a clip stays to the reference face. A number per frame from a free,
// local face model (insightface, buffalo_l), so face drift is caught by a check and not only by an eye.
//   node scripts/face.mjs ref.jpg clip.mp4 [--py <python>] [--fps 2] [--min 0.45] [--out clip.mp4.face.json]
//   node scripts/face.mjs ref.jpg make/            every clip in a folder
//       exit 2 when any sampled frame with a face scores under --min, or a frame that should have a face has none (--allow-empty to permit);
//       exit 1 when the model is not installed: it prints the install command and stops. Never install without the maker's yes.
// --py: a Python with insightface and onnxruntime; else $ODYSSEUS_PY, else python3/python on the PATH.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
const [ref, target] = pos; if (!ref || !target || !fs.existsSync(ref) || !fs.existsSync(target)) { console.log('node scripts/face.mjs ref.jpg clip.mp4|folder [--py python] [--fps 2] [--min 0.45]'); process.exit(1); }
const py = (o.py && o.py !== true && String(o.py)) || process.env.ODYSSEUS_PY || 'python3';
const probe = spawnSync(py, ['-c', 'import insightface, onnxruntime, numpy; print("ok")'], { encoding: 'utf8' });
if (probe.error || probe.status || !/ok/.test(probe.stdout)) {
  console.error(`The face model is not installed for ${py}. Free and local (about 300 MB of model files on first run): ${py} -m pip install insightface onnxruntime opencv-python-headless\nAsk the maker before installing; until then the face gate is the eye check (gate.mjs face, the dailies sheet).`);
  process.exit(1);
}
const HELPER = `
import sys, json, glob, os
import numpy as np, cv2
from insightface.app import FaceAnalysis
app = FaceAnalysis(name='buffalo_l', providers=['CPUExecutionProvider']); app.prepare(ctx_id=0, det_size=(640, 640))
def emb(img):
    f = app.get(img)
    if not f: return None
    f = max(f, key=lambda x: (x.bbox[2]-x.bbox[0])*(x.bbox[3]-x.bbox[1]))
    e = f.normed_embedding; return e
ref = emb(cv2.imread(sys.argv[1]))
if ref is None: print(json.dumps({'error': 'no face in the reference'})); sys.exit(0)
out = []
for p in sorted(glob.glob(os.path.join(sys.argv[2], '*.jpg'))):
    e = emb(cv2.imread(p)); out.append({'frame': os.path.basename(p), 'score': None if e is None else float(np.dot(ref, e))})
print(json.dumps(out))
`;
const clips = fs.statSync(target).isDirectory() ? fs.readdirSync(target).filter(f => /\.(mp4|mov|mkv|webm|jpg|jpeg|png)$/i.test(f)).map(f => path.join(target, f)) : [target];
let worst = 1, bad = 0; const all = {};
for (const clip of clips) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-face-')), fps = +(o.fps || 2);
  if (/\.(jpg|jpeg|png)$/i.test(clip)) fs.copyFileSync(clip, path.join(tmp, 'f0001.jpg'));
  else spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', clip, '-vf', `fps=${fps}`, '-q:v', '2', path.join(tmp, 'f%04d.jpg')]);
  const r = spawnSync(py, ['-c', HELPER, path.resolve(ref), tmp], { encoding: 'utf8', timeout: 1800000 });
  fs.rmSync(tmp, { recursive: true, force: true });
  let res; try { res = JSON.parse((r.stdout.trim().split('\n').pop()) || 'null'); } catch { res = null; }
  if (!res) { console.error(`The face model did not run on ${path.basename(clip)}: ${(r.stderr || '').trim().slice(-300)}`); process.exit(1); }
  if (res.error) { console.error('REFUSED ' + res.error + ': ' + ref); process.exit(2); }
  const min = +(o.min || 0.45), scores = res.map(x => x.score), withFace = scores.filter(x => x !== null), low = res.filter(x => x.score !== null && x.score < min), empty = res.filter(x => x.score === null);
  const lo = withFace.length ? Math.min(...withFace) : null; if (lo !== null) worst = Math.min(worst, lo);
  const t = x => ((+x.frame.slice(1, 5) - 1) / fps).toFixed(1) + ' s';
  const problems = [];
  if (low.length) problems.push(`face drifts under ${min} at ${low.slice(0, 10).map(x => t(x) + ' (' + x.score.toFixed(2) + ')').join(', ')}`);
  if (empty.length && !o['allow-empty'] && withFace.length) problems.push(`no face found at ${empty.slice(0, 10).map(t).join(', ')} (turned away, hidden, or melted; --allow-empty if meant)`);
  if (!withFace.length && !o['allow-empty']) problems.push('no face found in any frame');
  all[path.basename(clip)] = { frames: res.length, min: lo, mean: withFace.length ? +(withFace.reduce((a, b) => a + b, 0) / withFace.length).toFixed(3) : null, low: low.length, empty: empty.length, scores: res };
  for (const p of problems) console.log(`REFUSED ${path.basename(clip)}: ${p}`); bad += problems.length;
  console.log(`${path.basename(clip)}: ${res.length} frames, ${withFace.length} with a face, lowest ${lo === null ? 'none' : lo.toFixed(2)}, mean ${all[path.basename(clip)].mean ?? 'none'} (same person is usually over 0.5; a stranger under 0.3)`);
}
const out = o.out && o.out !== true ? String(o.out) : (clips.length === 1 ? clips[0] + '.face.json' : path.join(target, 'face.json'));
fs.writeFileSync(out, JSON.stringify({ ref: path.resolve(ref), min: +(o.min || 0.45), fps: +(o.fps || 2), clips: all, ran: new Date().toISOString() }, null, 1));
console.log(`Face gate: ${clips.length} clip${clips.length > 1 ? 's' : ''}, lowest score ${worst.toFixed(2)}, ${bad ? bad + ' problem' + (bad > 1 ? 's' : '') : 'the same face throughout'}. Written: ${out}`);
if (bad) console.log(`To repair the failing moments locally instead of remaking: node scripts/facefix.mjs <clip> --report ${out} --ref ${ref} --template face-restore (guides/ai-video.md, "Fixing a shot"). A still under the reel gates is redone, not repaired.`);
process.exit(bad ? 2 : 0);
