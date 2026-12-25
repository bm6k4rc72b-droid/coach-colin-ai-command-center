#!/usr/bin/env node
// The hands, measured: a free local hand model (mediapipe HandLandmarker) finds every hand in every sampled frame, so an extra hand,
// a hand the model cannot make sense of (melted, fused) or two fingertips merged into one is a refusal and not something an eye
// has to catch on a sheet. A clean sixth finger drawn in proportion still passes: the dailies sheet stays.
//   node scripts/hands.mjs clip.mp4|still.png|folder [--py <python>] [--fps 2] [--max 2] [--min 0.6] [--out file.json]
//       exit 2 when a frame shows more than --max hands, a hand under --min confidence, or two fingertips closer than 8% of the hand's own length (judged only on hands big enough, wrist to knuckle over 8% of the frame; a small hand in a wide shot is the dailies sheet's to judge);
//       exit 1 when the model is not installed: it prints the install command and stops. Never install without the maker's yes.
// --py: a Python with mediapipe; else $ODYSSEUS_PY, else python3. The landmark file: $ODYSSEUS_HAND_MODEL, else ~/.cache/hyperframes/hand_landmarker.task.
import './oops.js';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
const [target] = pos; if (!target || !fs.existsSync(target)) { console.log('node scripts/hands.mjs clip.mp4|still.png|folder [--py python] [--fps 2] [--max 2] [--min 0.6]'); process.exit(1); }
const py = (o.py && o.py !== true && String(o.py)) || process.env.ODYSSEUS_PY || 'python3';
const model = process.env.ODYSSEUS_HAND_MODEL || path.join(os.homedir(), '.cache', 'hyperframes', 'hand_landmarker.task');
const probe = spawnSync(py, ['-c', 'import mediapipe, cv2, numpy; print("ok")'], { encoding: 'utf8' });
if (probe.error || probe.status || !/ok/.test(probe.stdout)) { console.error(`The hand model is not installed for ${py}. Free and local: ${py} -m pip install mediapipe opencv-python-headless\nAsk the maker before installing; until then the hands are the eye check (the dailies sheet, gate.mjs clip).`); process.exit(1); }
if (!fs.existsSync(model)) { console.error(`No hand landmark file at ${model}. Free (8 MB): download hand_landmarker.task from the mediapipe models site into that folder, or set ODYSSEUS_HAND_MODEL. Ask the maker first.`); process.exit(1); }
const HELPER = `
import sys, json, glob, os, math
import cv2, mediapipe as mp
from mediapipe.tasks import python as mpp
from mediapipe.tasks.python import vision
opt = vision.HandLandmarkerOptions(base_options=mpp.BaseOptions(model_asset_path=sys.argv[1]), num_hands=6, min_hand_detection_confidence=0.3)
det = vision.HandLandmarker.create_from_options(opt)
TIPS = [4, 8, 12, 16, 20]
out = []
for p in sorted(glob.glob(os.path.join(sys.argv[2], '*.jpg'))):
    img = cv2.imread(p); h, w = img.shape[:2]
    r = det.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(img, cv2.COLOR_BGR2RGB)))
    hands = []
    for lm, hd in zip(r.hand_landmarks, r.handedness):
        tips = [(lm[i].x, lm[i].y) for i in TIPS]
        size = math.dist((lm[0].x, lm[0].y), (lm[9].x, lm[9].y)) or 1e-6  # wrist to the middle finger's base: the hand's own scale
        merged = min(math.dist(a, b) for i, a in enumerate(tips) for b in tips[i+1:]) / size
        hands.append({'conf': float(hd[0].score), 'merged': float(merged), 'size': float(size)})
    out.append({'frame': os.path.basename(p), 'hands': hands})
print(json.dumps(out))
`;
const clips = fs.statSync(target).isDirectory() ? fs.readdirSync(target).filter(f => /\.(mp4|mov|mkv|webm|jpg|jpeg|png)$/i.test(f)).map(f => path.join(target, f)) : [target];
let bad = 0; const all = {}, fps = +(o.fps || 2), max = +(o.max || 2), min = +(o.min || 0.6);
for (const clip of clips) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-hands-'));
  if (/\.(jpg|jpeg|png)$/i.test(clip)) spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', clip, path.join(tmp, 'f0001.jpg')]);
  else spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', clip, '-vf', `fps=${fps}`, '-q:v', '2', path.join(tmp, 'f%04d.jpg')]);
  const r = spawnSync(py, ['-c', HELPER, model, tmp], { encoding: 'utf8', timeout: 1800000 });
  fs.rmSync(tmp, { recursive: true, force: true });
  let res; try { res = JSON.parse(r.stdout.trim().split('\n').pop() || 'null'); } catch { res = null; }
  if (!res) { console.error(`The hand model did not run on ${path.basename(clip)}: ${(r.stderr || '').trim().slice(-300)}`); process.exit(1); }
  const t = x => ((+x.frame.slice(1, 5) - 1) / fps).toFixed(1) + ' s';
  const many = res.filter(x => x.hands.length > max), weak = res.filter(x => x.hands.some(h => h.conf < min)), fused = res.filter(x => x.hands.some(h => h.size >= 0.08 && h.merged < 0.08)); // two tips closer than 8% of the hand's own length on a hand big enough to judge (wrist to knuckle over 8% of the frame): not a grip, a merge
  const problems = [];
  if (many.length) problems.push(`more than ${max} hands at ${many.slice(0, 10).map(x => t(x) + ' (' + x.hands.length + ')').join(', ')}: an extra person or a stray hand`);
  if (weak.length) problems.push(`a hand the model cannot make sense of at ${weak.slice(0, 10).map(t).join(', ')}: melted or fused fingers, a wrong grip`);
  if (fused.length) problems.push(`fingertips merged at ${fused.slice(0, 10).map(t).join(', ')}`);
  const seen = res.filter(x => x.hands.length).length;
  all[path.basename(clip)] = { frames: res.length, withHands: seen, many: many.length, weak: weak.length, fused: fused.length, frames_: res };
  for (const p of problems) console.log(`REFUSED ${path.basename(clip)}: ${p}`); bad += problems.length;
  console.log(`${path.basename(clip)}: ${res.length} frames, ${seen} with hands, most hands in one frame ${Math.max(0, ...res.map(x => x.hands.length))}`);
}
const out = o.out && o.out !== true ? String(o.out) : (clips.length === 1 ? clips[0] + '.hands.json' : path.join(target, 'hands.json'));
fs.writeFileSync(out, JSON.stringify({ max, min, clips: all, ran: new Date().toISOString() }, null, 1));
console.log(`Hands: ${clips.length} clip${clips.length > 1 ? 's' : ''}, ${bad ? bad + ' problem' + (bad > 1 ? 's' : '') : 'every hand whole and accounted for'}. Written: ${out}`);
process.exit(bad ? 2 : 0);
