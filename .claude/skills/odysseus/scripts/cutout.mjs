#!/usr/bin/env node
// Cut a subject out of a still with rembg (github.com/danielgatis/rembg, MIT), the model picked for the job, then measure the
// edge: the share of soft edge pixels that still carry the old background's colour (the halo that shows on a new ground).
//   node scripts/cutout.mjs <picture|folder> [--out folder] [--kind person|drawn|thing] [--matting] [--py python]
//        writes <name>.png with a clear background and <name>.check.jpg (the cut-out on dark and on light, for the eye)
//        person: birefnet-portrait (hair), drawn: isnet-anime (ink and cel), thing: birefnet-general (the default)
//        exit 2 when an edge keeps over 25% of the old background; --matting softens and cleans hair and fur edges
//   node scripts/cutout.mjs test
// Needs Python with rembg (--py, else $ODYSSEUS_PY, else python3); it never installs it and says what to install. rembg downloads
// its model on first use (about 170 MB for BiRefNet). Whole clips need video matting instead: guides/clean.md.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const MODELS = { person: 'birefnet-portrait', drawn: 'isnet-anime', thing: 'birefnet-general' };
export const model = kind => MODELS[kind] || MODELS.thing;
const PICS = /\.(png|jpe?g|webp|bmp)$/i;
// the Python side: cut each picture, write the check sheet, and measure the halo against the old background's colour
const PY = String.raw`
import sys, json, numpy as np
from PIL import Image
from rembg import remove, new_session
model, matting, out, files = sys.argv[1], sys.argv[2] == '1', sys.argv[3], sys.argv[4:]
s = new_session(model); res = []
for f in files:
    src = Image.open(f).convert('RGB'); cut = remove(src, session=s, alpha_matting=matting).convert('RGBA')
    import os; name = os.path.splitext(os.path.basename(f))[0]; cut.save(os.path.join(out, name + '.png'))
    w, h = cut.size; sheet = Image.new('RGB', (w * 2, h))
    for i, g in enumerate(((24, 24, 28), (236, 236, 232))): bg = Image.new('RGBA', (w, h), g + (255,)); bg.alpha_composite(cut); sheet.paste(bg.convert('RGB'), (i * w, 0))
    sheet.thumbnail((1600, 1600)); sheet.save(os.path.join(out, name + '.check.jpg'), quality=88)
    a = np.asarray(cut)[..., 3] / 255.0; rgb = np.asarray(src).astype(float); out_mask = a < 0.05; ring = (a > 0.05) & (a < 0.95)
    halo = None
    if out_mask.sum() > 100 and ring.sum() > 50:
        bgc = np.median(rgb[out_mask], axis=0); d = np.sqrt(((rgb[ring] - bgc) ** 2).sum(axis=1)); halo = float((d < 40).mean())
    res.append({'file': f, 'png': os.path.join(out, name + '.png'), 'kept': float((a > 0.5).mean()), 'halo': halo})
print(json.dumps(res))
`;

export function cutout(inputs, { out, kind = 'thing', matting = false, py = process.env.ODYSSEUS_PY || 'python3' } = {}) {
  const has = spawnSync(py, ['-I', '-c', 'import importlib.util as u; print(bool(u.find_spec("rembg")))'], { encoding: 'utf8' });
  if (has.error || has.status) throw Error(`It needs Python (tried "${py}"). Set ODYSSEUS_PY, or pass --py.`);
  if (has.stdout.trim() !== 'True') throw Error(`rembg is not installed in ${py}. Ask the maker, then: "${py}" -m pip install "rembg[cpu]"`);
  fs.mkdirSync(out, { recursive: true });
  const r = spawnSync(py, ['-I', '-c', PY, model(kind), matting ? '1' : '0', out, ...inputs], { encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, PYTHONUTF8: '1' } });
  if (r.status) throw Error('rembg stopped: ' + String(r.stderr).trim().split('\n').slice(-3).join(' '));
  return JSON.parse(r.stdout.trim().split('\n').pop());
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), o = {}, pos = []; for (let i = 0; i < a.length; i++) a[i] === '--matting' ? o.matting = true : a[i].startsWith('--') ? o[a[i].slice(2)] = a[++i] : pos.push(a[i]);
  if (pos[0] === 'test') {
    const ok = (c, t) => { if (!c) { console.error('FAIL ' + t); process.exitCode = 1; } };
    ok(model('person') === 'birefnet-portrait' && model('drawn') === 'isnet-anime' && model() === 'birefnet-general' && model('cat') === 'birefnet-general', 'the model fits the job');
    const py = o.py || process.env.ODYSSEUS_PY || 'python3', live = spawnSync(py, ['-I', '-c', 'import rembg'], { encoding: 'utf8' });
    if (!live.error && !live.status && !spawnSync('ffmpeg', ['-version']).error) { // a real cut: a yellow disc on green
      const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cutout-')), f = path.join(d, 'disc.png');
      spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x22aa44:s=320x320', '-vf', "geq=r='if(lt(hypot(X-160,Y-160),90),240,34)':g='if(lt(hypot(X-160,Y-160),90),200,170)':b='if(lt(hypot(X-160,Y-160),90),40,68)'", '-frames:v', '1', f]);
      const [r] = cutout([f], { out: path.join(d, 'out'), py });
      ok(fs.existsSync(r.png) && r.kept > 0.15 && r.kept < 0.5, 'the disc is kept and the green taken away: ' + JSON.stringify(r));
      fs.rmSync(d, { recursive: true, force: true });
    }
    if (!process.exitCode) console.log('ok'); process.exit();
  }
  if (!pos[0]) { console.error('node scripts/cutout.mjs <picture|folder> [--out folder] [--kind person|drawn|thing] [--matting]'); process.exit(1); }
  const files = fs.statSync(pos[0]).isDirectory() ? fs.readdirSync(pos[0]).filter(f => PICS.test(f) && !/\.check\./.test(f)).map(f => path.join(pos[0], f)) : [pos[0]];
  if (!files.length) { console.error('No pictures in ' + pos[0]); process.exit(1); }
  const out = o.out || path.join(fs.statSync(pos[0]).isDirectory() ? pos[0] : path.dirname(pos[0]), 'cutouts');
  console.log(`Cutting ${files.length} picture${files.length > 1 ? 's' : ''} with ${model(o.kind)}${o.matting ? ' and matting' : ''} (the first run downloads the model).`);
  const res = cutout(files, { out, kind: o.kind, matting: !!o.matting, py: o.py || undefined });
  let bad = 0;
  for (const r of res) {
    const h = r.halo == null ? 'edge not measured (no plain background to compare)' : `${Math.round(r.halo * 100)}% of the edge keeps the old background`;
    const fail = r.halo != null && r.halo > 0.25; if (fail) bad++;
    console.log(`${fail ? 'HALO' : 'ok  '} ${path.basename(r.png)}: ${Math.round(r.kept * 100)}% of the picture kept; ${h}`);
  }
  console.log(`Look at the .check.jpg beside each cut-out (dark and light ground) in ${out}.`);
  if (bad) { console.log(`${bad} with a halo: run again with --matting, or a closer --kind; then check the edges moving (guides/clean.md).`); process.exit(2); }
}
