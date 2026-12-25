#!/usr/bin/env node
// Words on screen, read back: a free local OCR (RapidOCR) reads every caption, label and title in the frames, and refuses a word
// that is in no text of the project (a typo, a model's made-up lettering), a word cut by the frame edge, and a thumbnail or title
// whose words cannot be read at phone-feed size.
//   node scripts/ocr.mjs film.mp4|thumb.jpg|folder --project <folder> [--py <python>] [--fps 1] [--small 0.25] [--out file.json]
//       the project's words: script.txt, say.md, title.txt, description.txt, brief.md and out/*.txt; add more with --words a.txt,b.txt
//       exit 2 on an unknown word of 4 letters or more, a word box within 1.5% of the frame edge, or a still whose words vanish at --small scale;
//       exit 1 when there is nothing to read with: it prints the install command and stops. Never install without the maker's yes.
//   No Python? On Windows 10 and 11 the reader that comes with Windows is used by itself (ocr-win.js): nothing to install, and a word it
//       reads two ways is left alone. ODYSSEUS_OCR=python turns that off. RapidOCR, when it is there, still goes first.
//   node scripts/ocr.mjs test
//   node scripts/ocr.mjs film.mp4.ocr.json ...   the same checks on a reading already saved (after fixing the words files), no model needed
//   --overlap: also refuse (exit 2) a line that read clean until another label moved onto it (sample at --fps 8 or more). Colliding
//       lines come back garbled, joined or not at all, never as two overlapping boxes, so that is what it looks for; tight line
//       spacing is left alone. Labels that collide in every frame are refused as unknown words; a light touch that still reads is the eye check.
import './oops.js';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { winReader, readFolder, misread } from './ocr-win.js';

const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
if (pos[0] === 'test' && !fs.existsSync('test')) { await selfTest(); process.exit(0); }
const [target] = pos; if (!target || !fs.existsSync(target)) { console.log('node scripts/ocr.mjs film.mp4|thumb.jpg|folder --project <folder> [--py python] [--fps 1] [--small 0.25] [--overlap]'); process.exit(1); }
const py = (o.py && o.py !== true && String(o.py)) || process.env.ODYSSEUS_PY || 'python3';
const saved = /\.json$/i.test(target) ? JSON.parse(fs.readFileSync(target, 'utf8')).clips : null; // a reading made earlier
const probe = saved ? { status: 0, stdout: 'ok' } : spawnSync(py, ['-c', 'import rapidocr_onnxruntime, cv2; print("ok")'], { encoding: 'utf8' });
const windows = !saved && (probe.error || probe.status || !/ok/.test(probe.stdout)) && !(o.py && o.py !== true) && winReader(); // no Python: the reader Windows already has
if (!windows && (probe.error || probe.status || !/ok/.test(probe.stdout))) { console.error(`The OCR model is not installed for ${py}. Free and local (about 60 MB): ${py} -m pip install rapidocr-onnxruntime opencv-python-headless\nAsk the maker before installing; until then the words on screen are the eye check (the frame sheet, caption by caption).`); process.exit(1); }
// the project's own words: anything on screen should be one of them
const proj = o.project && o.project !== true ? String(o.project) : null;
const wordFiles = [...(proj ? ['script.txt', 'say.md', 'title.txt', 'description.txt', 'brief.md', 'board/shots.md'].map(f => path.join(proj, f)) : []), ...(proj && fs.existsSync(path.join(proj, 'out')) ? fs.readdirSync(path.join(proj, 'out')).filter(f => f.endsWith('.txt')).map(f => path.join(proj, 'out', f)) : []), ...(o.words && o.words !== true ? String(o.words).split(',') : [])].filter(fs.existsSync);
const known = new Set(wordFiles.flatMap(f => fs.readFileSync(f, 'utf8').toLowerCase().match(/[a-z][a-z'-]+/g) || []));
if (!wordFiles.length) { console.error('No project words to check against: --project <folder> (script.txt, title.txt, description.txt) or --words a.txt'); process.exit(1); }
const HELPER = `
import sys, json, glob, os, cv2
from rapidocr_onnxruntime import RapidOCR
ocr = RapidOCR()
small = float(sys.argv[2])
out = []
for p in sorted(glob.glob(os.path.join(sys.argv[1], '*.jpg'))):
    img = cv2.imread(p); h, w = img.shape[:2]
    r, _ = ocr(img); r = r or []
    words = [{'text': t, 'conf': float(c), 'box': [min(x for x, y in b) / w, min(y for x, y in b) / h, max(x for x, y in b) / w, max(y for x, y in b) / h]} for b, t, c in r]
    item = {'frame': os.path.basename(p), 'words': words}
    if small and small < 1 and words:
        s = cv2.resize(img, (max(32, int(w * small)), max(32, int(h * small))), interpolation=cv2.INTER_AREA)
        rs, _ = ocr(s); item['small'] = [t for b, t, c in (rs or [])]
    out.append(item)
print(json.dumps(out))
`;
const clips = saved ? Object.keys(saved) : fs.statSync(target).isDirectory() ? fs.readdirSync(target).filter(f => /\.(mp4|mov|mkv|webm|jpg|jpeg|png)$/i.test(f)).map(f => path.join(target, f)) : [target];
let bad = 0, fps = +(o.fps || 1); const all = {}, small = +(o.small || 0.25);
const tokens = s => (s.toLowerCase().match(/[a-z][a-z'-]+/g) || []);
// the model often drops the space between two words ("bronzearrives"): a run made only of the project's words is those words
const split = k => { if (known.has(k)) return [k]; const at = [[]]; for (let j = 2; j <= k.length; j++) for (let i = 0; i <= j - 2; i++) if (at[i] && known.has(k.slice(i, j))) { at[j] = [...at[i], k.slice(i, j)]; break } return at[k.length] || null; };
// words on words: line A read clean in the frame before, line B beside it was closing in (or the spot now reads as junk), and A is gone
export function collisions(frames) {
  const clean = w => w.conf >= 0.6 && tokens(w.text).some(k => k.length >= 4) && tokens(w.text).every(k => k.length < 4 || split(k)), words = w => tokens(w.text).flatMap(k => split(k) || [k]);
  const meet = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3], gap = (a, b) => Math.max(a[1], b[1]) - Math.min(a[3], b[3]), out = [];
  const at = (f, w) => f && f.words.find(x => x !== w && words(x).some(k => k.length >= 4 && words(w).includes(k)));
  for (let i = 1; i < frames.length; i++) { const was = frames[i - 1].words.filter(clean), now = frames[i].words;
    for (const A of was) for (const B of was) { if (A === B || !(A.box[0] < B.box[2] && B.box[0] < A.box[2])) continue;
      const tall = Math.min(A.box[3] - A.box[1], B.box[3] - B.box[1]); if (gap(A.box, B.box) > tall * 0.6) continue;
      const key = words(A).filter(k => k.length >= 4).sort((x, y) => y.length - x.length)[0]; if (now.some(w => meet(w.box, A.box) && words(w).includes(key))) continue;
      const a2 = at(frames[i - 2], A), b2 = at(frames[i - 2], B), closing = a2 && b2 && gap(a2.box, b2.box) - gap(A.box, B.box) > tall * 0.1, junk = now.some(w => w.conf >= 0.6 && !clean(w) && meet(w.box, A.box) && meet(w.box, B.box));
      if (closing || junk) if (!out.some(x => x.i === i)) out.push({ a: A.text, b: B.text, i }); } }
  return out;
}
for (const clip of clips) {
  const still = /\.(jpg|jpeg|png)$/i.test(clip), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-ocr-'));
  if (saved) fps = saved[clip].fps || 1;
  else if (still) spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', clip, path.join(tmp, 'f0001.jpg')]);
  else spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', clip, '-vf', `fps=${fps}`, '-q:v', '2', path.join(tmp, 'f%04d.jpg')]);
  let r = null, seen = null; if (windows) try { seen = readFolder(tmp, still ? small : 0); } catch (e) { r = { stderr: String(e.message || e) }; } else if (!saved) r = spawnSync(py, ['-c', HELPER, tmp, still ? String(small) : '0'], { encoding: 'utf8', timeout: 1800000 });
  fs.rmSync(tmp, { recursive: true, force: true });
  let res; if (saved) res = saved[clip].frames_; else if (windows) res = seen; else try { res = JSON.parse(r.stdout.trim().split('\n').pop() || 'null'); } catch { res = null; }
  if (!res) { console.error(`The OCR did not run on ${path.basename(clip)}: ${(r.stderr || '').trim().slice(-300)}`); process.exit(1); }
  const t = x => still ? path.basename(clip) : ((+x.frame.slice(1, 5) - 1) / fps).toFixed(1) + ' s';
  const unknown = [], edge = [], problems = [];
  for (const f of res) for (const w of f.words) {
    if (w.conf < 0.6) continue; // a smudge the model is unsure of is not a word
    for (const k of tokens(w.text)) if (k.length >= 4 && !split(k) && !(windows && (split(k.replace(/['-]+$/, '')) || misread(k, w, res, split)))) unknown.push(`${k} at ${t(f)}`);
    const [x0, y0, x1, y1] = w.box; if (x0 < 0.015 || y0 < 0.015 || x1 > 0.985 || y1 > 0.985) edge.push(`"${w.text}" at ${t(f)}`);
  }
  const uniq = a => [...new Set(a)];
  if (o.overlap) { const over = collisions(res).map(c => `"${c.b}" and "${c.a}" at ${t(res[c.i])}`); if (over.length) problems.push(`words on top of other words (a line stops reading when the other meets it): ${uniq(over).slice(0, 8).join(', ')}`); }
  if (unknown.length) problems.push(`words in no text of the project (a typo, made-up lettering, or two labels on top of each other): ${uniq(unknown).slice(0, 12).join(', ')}`);
  if (edge.length) problems.push(`text touching the frame edge: ${uniq(edge).slice(0, 8).join(', ')}`);
  if (still && res[0] && res[0].small !== undefined) { const big = uniq(res[0].words.filter(w => w.conf >= 0.6).flatMap(w => tokens(w.text))), seen = new Set(res[0].small.flatMap(tokens)); const lost = big.filter(k => k.length >= 3 && !seen.has(k)); if (big.length && lost.length) problems.push(`not readable at ${Math.round(small * 100)}% size (a phone feed): ${lost.slice(0, 10).join(', ')}`); }
  const count = res.reduce((a, f) => a + f.words.length, 0);
  all[path.basename(clip)] = { fps: still ? 0 : fps, frames: res.length, words: count, unknown: uniq(unknown), edge: uniq(edge), frames_: res };
  for (const p of problems) console.log(`REFUSED ${path.basename(clip)}: ${p}`); bad += problems.length;
  console.log(`${path.basename(clip)}: ${res.length} frame${res.length > 1 ? 's' : ''}, ${count} words read, ${uniq(unknown).length} unknown, ${uniq(edge).length} on the edge`);
}
const out = o.out && o.out !== true ? String(o.out) : saved ? target : (clips.length === 1 ? clips[0] + '.ocr.json' : path.join(target, 'ocr.json'));
fs.writeFileSync(out, JSON.stringify({ words: wordFiles, clips: all, ran: new Date().toISOString() }, null, 1));
console.log(`Words on screen: ${clips.length} file${clips.length > 1 ? 's' : ''}, ${bad ? bad + ' problem' + (bad > 1 ? 's' : '') : 'every word known, whole and readable'}. Written: ${out}`);
process.exit(bad ? 2 : 0);

// ---- self-test: the agreement rule on made readings; on Windows also a real picture, read with nothing installed
async function selfTest() {
  const { agree, misread } = await import('./ocr-win.js'); let bad = 0; const T = (c, m) => { if (!c) { bad++; console.error('FAIL ocr: ' + m); } };
  const w = (text, x0, y0, x1, y1) => ({ text, box: [x0, y0, x1, y1] });
  const a = agree([w("don't go downl", 0.1, 0.8, 0.4, 0.83), w('Galloping Gertie', 0.2, 0.2, 0.8, 0.25)], [w("don't go down", 0.1, 0.8, 0.39, 0.83), w('Galloping Gertie', 0.2, 0.2, 0.8, 0.25)]);
  T(a[1].conf === 0.9, 'a line both readings agree on is trusted'); T(a[0].conf < 0.6, 'planted fault: a line read two ways (a cursor taken for a letter) is a smudge, never a typo');
  T(agree([w('BRIDGE', 0.1, 0.1, 0.3, 0.2)], [w('BRIDGE', 0.6, 0.7, 0.8, 0.8)])[0].conf < 0.6, 'the same word somewhere else is not agreement');
  T(agree([w('one two', 0, 0, 0.4, 0.1)], [])[0].conf < 0.6, 'a line only one reading saw is a smudge');
  const f = (t, x = 0.1) => ({ words: [{ text: t, conf: 0.9, box: [x, 0.1, x + 0.3, 0.2] }] }), K = k => ['finest', 'motors', 'bridge', 'watch', 'twist', 'fell', 'the', 'in'].includes(k), m = (word, ...film) => misread(word, film[0].words[0], film, K);
  T(m('mtors', f('FINEST MTORS'), f('FINEST MOTORS')), 'one letter lost in some frames, right in the others, is the reader, not a typo');
  T(m('mtors', f('FNEST MTORS'), f('FINEST M0TORS'), f('Finest motors.')), 'two slips on one line, right two frames on, with the line still there between them');
  T(!m('brigde', f('brigde'), f('brigde')), 'planted fault: a typo that is there in every frame stays a typo'); T(!m('mtors', f('FINEST MTORS'), f('FINEST MOTORS', 0.6)), 'the right word somewhere else excuses nothing');
  T(!m('brigde', f('The brigde fell in 1940'), f('Watch the bridge twist')), 'planted fault: the next caption stands in the same place and spells the word right; the typo in this one is still a typo');
  T(!m('brigde', f('The brigde fell in 1940'), f('The bridge fell in 1941')), 'planted fault: a line with another number is another line');
  T(!m('brigde', f('The brigde fell'), f('Watch it twist'), f('The bridge fell')), 'planted fault: the same line shown again later, spelled right, does not excuse the first time');
  T(!m('brigde', f('brigde'), f('bridge')), 'planted fault: captions of one word have no rest of the line to agree, so nothing is excused');
  const { ffmpegHas } = await import('./drawtext.mjs');
  if (winReader() && !ffmpegHas('drawtext')) console.log('ocr self-test: this ffmpeg cannot draw text, so the real reading was not tried');
  else if (winReader()) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-ocr-test-')), font = 'C\\:/Windows/Fonts/arial.ttf', put = (t, y, s) => `drawtext=fontfile='${font}':text='${t}':x=80:y=${y}:fontsize=${s}:fontcolor=white`;
    try {
      const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x203040:s=1080x600', '-vf', [put('The brigde fell in 1940', 120, 72), put('watch it twist', 320, 60)].join(','), '-frames:v', '1', path.join(tmp, 'f0001.jpg')], { encoding: 'utf8' });
      if (r.status === 0) { const got = readFolder(tmp, 0.25)[0], line = got.words.find(x => /1940/.test(x.text));
        T(line && /brigde/.test(line.text) && line.conf > 0.6, 'planted fault: a typo on a real picture is read as it is written: ' + JSON.stringify(got.words)); T(line && line.box[0] > 0.05 && line.box[0] < 0.1 && line.box[1] > 0.15 && line.box[1] < 0.3, 'the box is where the words are: ' + JSON.stringify(line && line.box)); T(Array.isArray(got.small), 'a small copy is read too'); }
      else console.log('ocr self-test: ffmpeg drew no test picture, so the real reading was not tried');
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  }
  console.log(bad ? `ocr self-test: ${bad} FAILED` : 'ocr self-test: ok' + (winReader() ? ' (with a real reading by Windows)' : ' (rules only: no Windows reader here)')); process.exit(bad ? 1 : 0);
}
