#!/usr/bin/env node
// The picture matches the line, measured: a free local picture-and-text model (OpenCLIP ViT-B-32) scores the frame at each script
// line's time against that line's SEE text and against every other line's. A frame that looks more like other lines than its own is
// a picture that contradicts its words (or a cut that landed late), and it is refused. Scores are ranks, not absolutes, so one film's
// style never moves the bar.
//   node scripts/match.mjs film.mp4 script.txt [--py <python>] [--rank 3] [--offset 0.5] [--out film.match.json]
//       --offset: seconds after the line's time to grab the frame (the cut has landed); --rank: the line's own text must be in the top N of all lines
//       exit 2 when any line's frame ranks its own text below --rank; exit 1 when the model is not installed (prints the install, never installs).
// First run downloads the model weights (about 600 MB) into the Python's cache: say so to the maker before the first run.
import './oops.js';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
const [film, script] = pos; if (!film || !script || !fs.existsSync(film) || !fs.existsSync(script)) { console.log('node scripts/match.mjs film.mp4 script.txt [--py python] [--rank 3] [--offset 0.5]'); process.exit(1); }
const py = (o.py && o.py !== true && String(o.py)) || process.env.ODYSSEUS_PY || 'python3';
const probe = spawnSync(py, ['-c', 'import open_clip, torch, PIL; print("ok")'], { encoding: 'utf8' });
if (probe.error || probe.status || !/ok/.test(probe.stdout)) { console.error(`The picture-and-text model is not installed for ${py}. Free and local (about 600 MB of weights on first run): ${py} -m pip install open_clip_torch\nAsk the maker before installing; until then the picture-against-line check is the eye check (the frame sheet beside the script).`); process.exit(1); }
// the lines: [m:ss] SEE: what is on screen  (HEAR: on the same or the next line is not used here)
const lines = [];
for (const l of fs.readFileSync(script, 'utf8').split(/\r?\n/)) { const m = l.match(/^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/); if (!m) continue; const see = (m[3].match(/\bSEE:\s*(.*?)(?=\s+(?:SHOT|HEAR):|$)/i) || [])[1]; if (see && see.trim().length > 2) lines.push({ t: +m[1] * 60 + +m[2], see: see.replace(/\[YOU:[^\]]*\]/g, '').trim() }); }
if (lines.length < 2) { console.error('Need at least two [m:ss] SEE: lines in ' + script); process.exit(1); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-match-')), offset = +(o.offset || 0.5);
lines.forEach((ln, i) => spawnSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(ln.t + offset), '-i', film, '-frames:v', '1', '-q:v', '2', path.join(tmp, `f${String(i + 1).padStart(4, '0')}.jpg`)]));
const HELPER = `
import sys, json, glob, os, torch, open_clip
from PIL import Image
model, _, pre = open_clip.create_model_and_transforms('ViT-B-32', pretrained='laion2b_s34b_b79k')
tok = open_clip.get_tokenizer('ViT-B-32'); model.eval()
texts = json.loads(sys.argv[2])
with torch.no_grad():
    T = model.encode_text(tok(texts)); T = T / T.norm(dim=-1, keepdim=True)
    out = []
    for p in sorted(glob.glob(os.path.join(sys.argv[1], '*.jpg'))):
        I = model.encode_image(pre(Image.open(p).convert('RGB')).unsqueeze(0)); I = I / I.norm(dim=-1, keepdim=True)
        out.append((I @ T.T)[0].tolist())
print(json.dumps(out))
`;
const r = spawnSync(py, ['-c', HELPER, tmp, JSON.stringify(lines.map(l => l.see))], { encoding: 'utf8', timeout: 3600000 });
fs.rmSync(tmp, { recursive: true, force: true });
let S; try { S = JSON.parse(r.stdout.trim().split('\n').pop() || 'null'); } catch { S = null; }
if (!S || S.length !== lines.length) { console.error(`The picture-and-text model did not run: ${(r.stderr || '').trim().slice(-400)}`); process.exit(1); }
const rank = +(o.rank || 3), fmt = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const rows = lines.map((ln, i) => { const own = S[i][i], order = S[i].map((s, j) => [s, j]).sort((a, b) => b[0] - a[0]), pos = order.findIndex(x => x[1] === i) + 1, best = order[0][1]; return { t: ln.t, see: ln.see, own: +own.toFixed(3), rank: pos, looksLike: best === i ? null : lines[best].see }; });
const bad = rows.filter(x => x.rank > rank);
for (const x of bad) console.log(`REFUSED ${fmt(x.t)}: the frame matches its own line ("${x.see.slice(0, 50)}") at rank ${x.rank} of ${lines.length}; it looks more like "${x.looksLike.slice(0, 50)}". A picture that contradicts its words, or a cut that landed late.`);
const out = o.out && o.out !== true ? String(o.out) : film + '.match.json';
fs.writeFileSync(out, JSON.stringify({ script: path.resolve(script), rank, offset, lines: rows, ran: new Date().toISOString() }, null, 1));
console.log(`Picture against line: ${lines.length} lines, ${rows.filter(x => x.rank === 1).length} frames match their own line first, ${bad.length ? bad.length + ' refused' : 'none refused'}. Written: ${out}`);
process.exit(bad.length ? 2 : 0);
