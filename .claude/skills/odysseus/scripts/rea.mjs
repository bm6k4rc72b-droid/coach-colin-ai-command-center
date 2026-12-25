#!/usr/bin/env node
// Reverse-engineer a video shot by shot with the bundled rea-video (vendor/rea-video, Apache-2.0, Copyright 2026 JuneYaooo):
// how each shot was made (live action, film footage, AI video, avatar, 3D, 2D, stop-motion, code or template, screen capture,
// a still with pan and zoom, a held frame), AI edits on live action, the overlay layer (subtitle timeline with its style,
// styled text, stickers), voice, music and sound effects (and what each effect lands on), rhythm and key frames, and a remake
// route per shot. Its VIDEO.md package is read layer by layer: the card, the map, video/timeline.md, then one shot file.
//   node scripts/rea.mjs <video|link> [--out folder] [--project folder] [--fast] [--py python]
//        writes VIDEO.md, video/*.md, report.html, stems/ and packaging/ in the out folder (default <name>-rea beside the
//        video, or <project>/study/<name>-rea); prints the verdict, the mix of methods and the next step
//        --fast skips sound separation, OCR and the overlay layer (seconds instead of minutes, no model downloads)
//   node scripts/rea.mjs look <out folder>    the agent is the eyes, free: writes the per-shot task to look at each shot;
//                                             fill review_answers.json as it says, then
//   node scripts/rea.mjs merge <out folder>   merges what the agent saw into the verdict and rewrites the package
//   node scripts/rea.mjs test
// Needs Python 3.10+ with numpy, opencv, onnxruntime, PyYAML and Pillow (--py, else $ODYSSEUS_PY, else python3); never
// installs them, it names what is missing. On first full use rea-video downloads its free sound-separation models (about
// 220 MB, from GitHub releases) and RapidOCR's. Its paid routes (a VLM on an API key, Capsule Cinema remake runs) are not
// started from here: an agent that can see pictures does the looking, and the remake goes through the road and spend.mjs.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { fetchLink } from './study.js';

const HERE = path.dirname(fileURLToPath(import.meta.url)), VENDOR = path.join(HERE, '..', 'vendor', 'rea-video');
const NEED = { numpy: 'numpy', cv2: 'opencv-python-headless', onnxruntime: 'onnxruntime', yaml: 'PyYAML', PIL: 'Pillow' };
// run the bundled package isolated (-I): it reads only its own folder, never a json.py lying beside the video
const RUN = 'import sys; sys.path.insert(0, sys.argv[1]); sys.argv = ["rea-video"] + sys.argv[2:]; from rea_video.cli import main; main()';

export function missing(py) {
  const r = spawnSync(py, ['-I', '-c', `import importlib.util as u, json, sys; print(json.dumps([m for m in ${JSON.stringify(Object.keys(NEED))} if not u.find_spec(m)]), sys.version_info[:2] >= (3, 10))`], { encoding: 'utf8' });
  if (r.error || r.status) return { py: false };
  const s = r.stdout.trim(), i = s.lastIndexOf(' '); // the list itself has spaces when several packages are missing
  return { py: s.slice(i + 1) === 'True', mods: JSON.parse(s.slice(0, i)) };
}
const rea = (py, args, o = {}) => spawnSync(py, ['-I', '-c', RUN, VENDOR, ...args], { encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', ...o.env }, cwd: o.cwd, stdio: o.stdio });

// the card at the top of VIDEO.md: the mix of methods, the confidence, the shot count
export function card(text) {
  const fm = (text.match(/^---\r?\n([\s\S]*?)\r?\n---/) || [])[1] || '', mix = {}; let inMix = false;
  for (const l of fm.split(/\r?\n/)) { if (/^made_mix:/.test(l)) { inMix = true; continue; } if (inMix && /^\s+\w/.test(l)) { const [k, v] = l.trim().split(/:\s*/); mix[k] = +v; } else inMix = false; }
  const num = k => { const m = fm.match(new RegExp(`^${k}:\\s*([\\d.]+)`, 'm')); return m ? +m[1] : null; };
  return { mix, confidence: num('confidence'), shots: num('shots') };
}
const NAMES = { live_action: 'live action', film_footage: 'film footage', ai_video: 'AI video', avatar: 'avatar', cg_3d: '3D render', anim_2d: '2D animation', stop_motion: 'stop-motion', code_render: 'code or template', screen_capture: 'screen capture', still_motion: 'still with pan and zoom', held_frame: 'held frame' };
export const mixLine = mix => Object.entries(mix).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${NAMES[k] || k.replace(/_/g, ' ')} ${Math.round(v * 100)}%`).join(', ');

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), o = {}, pos = []; for (let i = 0; i < a.length; i++) a[i] === '--fast' ? o.fast = true : a[i].startsWith('--') ? o[a[i].slice(2)] = a[++i] : pos.push(a[i]);
  const py = o.py || process.env.ODYSSEUS_PY || 'python3';
  const ready = () => { const m = missing(py); if (!m.py) { console.error(`It needs Python 3.10 or newer (tried "${py}"). Set ODYSSEUS_PY to it, or pass --py.`); process.exit(1); } if (m.mods.length) { console.error(`It needs these Python packages, not installed in ${py}: ${m.mods.map(k => NEED[k]).join(', ')}. Ask the maker, then: "${py}" -m pip install ${m.mods.map(k => NEED[k]).join(' ')}`); process.exit(1); } };
  if (pos[0] === 'test') {
    const ok = (c, t) => { if (!c) { console.error('FAIL ' + t); process.exitCode = 1; } };
    const c = card('---\nvideomd: 1\nshots: 15\nmade_mix:\n  code_render: 0.964\n  cg_3d: 0.036\nconfidence: 0.644\n---\n# x');
    ok(c.shots === 15 && c.confidence === 0.644 && c.mix.code_render === 0.964, 'the card is read: ' + JSON.stringify(c));
    ok(mixLine(c.mix) === 'code or template 96%, 3D render 4%', 'the mix in plain words: ' + mixLine(c.mix));
    ok(fs.existsSync(path.join(VENDOR, 'rea_video', 'cli.py')) && fs.existsSync(path.join(VENDOR, 'LICENSE')) && fs.existsSync(path.join(VENDOR, 'SOURCE.md')), 'rea-video is bundled with its licence and source');
    const m = missing(py);
    if (m.py && !m.mods.length && !spawnSync('ffmpeg', ['-version']).error) { // a real run: two plain cards with a cut, fast mode, its own home
      const d = fs.mkdtempSync(path.join(os.tmpdir(), 'rea-')), v = path.join(d, 'cards.mp4');
      spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x2255aa:s=320x568:d=2:r=24', '-f', 'lavfi', '-i', 'color=c=0xddaa22:s=320x568:d=2:r=24', '-filter_complex', '[0][1]concat=n=2:v=1[v]', '-map', '[v]', '-pix_fmt', 'yuv420p', v]);
      const r = rea(py, ['decompose', v, '-o', path.join(d, 'out'), '--lang', 'en', '--no-vlm', '--no-stems', '--no-ocr', '--no-packaging', '--no-asr', '--no-speakers', '--no-moments'], { cwd: d, env: { REA_VIDEO_HOME: path.join(d, 'home') } });
      const f = path.join(d, 'out', 'VIDEO.md'), k = fs.existsSync(f) ? card(fs.readFileSync(f, 'utf8')) : null;
      ok(k && k.shots >= 2, 'a real run finds the cut between two cards: ' + (k ? JSON.stringify(k) : String(r.stderr).slice(-400)));
      fs.rmSync(d, { recursive: true, force: true });
    }
    if (!process.exitCode) console.log('ok'); process.exit();
  }
  if (pos[0] === 'look' || pos[0] === 'merge') {
    if (!pos[1] || !fs.existsSync(path.join(pos[1], 'breakdown.json'))) { console.error(`node scripts/rea.mjs ${pos[0]} <out folder>: the folder rea.mjs wrote (it has breakdown.json)`); process.exit(1); }
    ready(); const r = rea(py, pos[0] === 'look' ? ['review', pos[1]] : ['apply-review', pos[1], '--by', o.by || 'agent'], { stdio: 'inherit' });
    // rea-video prints some of this in Chinese; the step that matters, in plain English
    if (pos[0] === 'look' && !r.status) console.log(`\nLook at the pictures listed in ${path.join(pos[1], 'review_tasks.json')} (the shots marked first are the least certain), fill ${path.join(pos[1], 'review_answers.json')} as its template says, then: node scripts/rea.mjs merge ${pos[1]}`);
    process.exit(r.status ?? 1);
  }
  if (!pos[0]) { console.error('node scripts/rea.mjs <video|link> [--out folder] [--project folder] [--fast]  |  look <out>  |  merge <out>  |  test'); process.exit(1); }
  ready();
  const link = /^https?:\/\//.test(pos[0]), base = link ? 'link' : path.basename(pos[0]).replace(/\.\w+$/, '');
  const out = path.resolve(o.out || (o.project ? path.join(o.project, 'study', base + '-rea') : link ? base + '-rea' : path.join(path.dirname(pos[0]), base + '-rea')));
  let video = pos[0];
  if (link) { const got = fetchLink(pos[0], path.join(out, 'source')); video = got.video; if (got.info.title) console.log(`"${got.info.title}"${got.info.views != null ? `, ${got.info.views} views` : ''}`); }
  if (!fs.existsSync(video)) { console.error('No video at ' + video); process.exit(1); }
  const flags = ['--lang', 'en', '--no-vlm', ...(o.fast ? ['--no-stems', '--no-ocr', '--no-packaging', '--no-asr', '--no-speakers', '--no-moments'] : [])];
  console.log(`Taking it apart shot by shot${o.fast ? ' (fast)' : ''}: a few minutes for a minute of video${o.fast ? '' : '; the first run also downloads its free sound models (about 220 MB)'}.`);
  fs.mkdirSync(out, { recursive: true });
  const r = rea(py, ['decompose', path.resolve(video), '-o', out, ...flags], { cwd: out });
  fs.writeFileSync(path.join(out, 'rea.log'), (r.stdout || '') + (r.stderr || ''));
  const f = path.join(out, 'VIDEO.md');
  if (r.status || !fs.existsSync(f)) { console.error(`rea-video stopped. Its log: ${path.join(out, 'rea.log')}\n` + String(r.stderr).trim().split('\n').slice(-4).join('\n')); process.exit(1); }
  const k = card(fs.readFileSync(f, 'utf8')), j = (() => { try { return JSON.parse(r.stdout.slice(r.stdout.lastIndexOf('\n{') + 1)); } catch { return {}; } })();
  console.log(`${k.shots} shots, made with (inferred): ${mixLine(k.mix)}; confidence ${k.confidence}.`);
  if (j.verdict) console.log(j.verdict);
  console.log(`Read ${f} first (the card and the map), then video/timeline.md, then one shot file; the report for people: ${path.join(out, 'report.html')}.`);
  console.log(`Live action, AI and 3D were told apart from pixels alone. Look at each shot yourself (free): node scripts/rea.mjs look ${out}`);
}
