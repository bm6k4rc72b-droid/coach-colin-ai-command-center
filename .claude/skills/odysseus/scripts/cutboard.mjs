#!/usr/bin/env node
// A storyboard made in code from the film's own cutouts: free, no image model, minutes not hours.
// One frame per shot of pins.md: a colour per set, the cast of the shot's first pin in its pose and position, and the shot's
// number, time, place and words. Plus a contact sheet and board.html (frame, words, what it shows, place and move per shot).
// It is for order, cast and staging, not the look: the look gate still needs one real still beside the reference.
// Learned on Ramayana Part 2 (2026-12-10): a board from the Part 1 cutouts was read and corrected shot by shot in one pass.
//   node scripts/cutboard.mjs pins.md --cutouts <folder> [--props <folder>] [--out <folder>] [--shape 9:16|16:9|1:1]
//        [--colours sets.json] [--alias "army=crowd_soldiers,citizens=crowd_citizens"] [--title "Part 2"]
//   Cutouts: <folder>/<name>/<name>_<pose>.png or <folder>/<name>_<pose>.png (transparent PNG, any size). The pose is matched
//   from the cast line's own words ("Rama@left, kneeling" picks rama_kneel.png), else a front or three-quarter view.
//   sets.json: { "throne hall": "#3a1418", "forest": "#1e3018" } (a word or regex of the place -> colour); else each place
//   gets its own steady colour from its name.
//   Writes <out>/shotNN.png, <out>/sheet.jpg and <out>/board.html (default <out>: board/ beside pins.md).
//   node scripts/cutboard.mjs test
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { hasDrawtext } from './drawtext.mjs';

// pins.md -> [{ id, a, b, f: { Shows, Words, Place, Move, Cast (first pin's) } }]
export function readPins(text) {
  const shots = [];
  for (const l of text.split(/\r?\n/)) {
    let m = l.match(/^## Shot (\S+)\s*\|\s*([\d.]+)\s*-\s*([\d.]+)\s*s/); if (m) { shots.push({ id: m[1], a: +m[2], b: +m[3], f: {} }); continue; }
    m = l.match(/^- \*\*([\w ]+)\*\*:\s*(.*)$/); const s = shots.at(-1); if (m && s && !(m[1] in s.f)) s.f[m[1]] = m[2].trim();
  }
  return shots;
}

// "Rama@left, kneeling; Sita@right, seated" -> [{ who, pos, how }]
export function readCast(line) {
  return String(line || '').split(';').map(c => c.trim()).filter(c => c && !/^(none|no one|nobody|empty)\b/i.test(c)).map(c => {
    const [who, rest = ''] = c.split('@'), pos = (rest.match(/^\s*(left|centre|center|right)/i) || [])[1] || 'centre';
    return { who: who.trim(), pos: pos.toLowerCase(), how: rest.trim() };
  });
}

const POSE = [[/kneel/i, 'kneel'], [/seated|sitting|sits|on the throne/i, 'seated|sit|throne'], [/leap|jump/i, 'leap|jump'], [/bow|draw|releas|aim/i, 'aim|bendbow|bow'],
  [/back to camera|from behind|turned away/i, 'back'], [/walk|strid|march|charg|run/i, 'walk|run'], [/lying|sleep|asleep/i, 'sleep|lying|fallen'], [/fall/i, 'fall|fallen'],
  [/crouch/i, 'crouch'], [/torch/i, 'torch'], [/stagger/i, 'stagger'], [/facing camera|to camera|front/i, 'front'], [/facing (left|right)|profile/i, 'side|34']];
const pngs = d => fs.existsSync(d) && fs.statSync(d).isDirectory() ? fs.readdirSync(d).filter(f => /\.png$/i.test(f)).map(f => path.join(d, f)) : [];
const key = s => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

// the cutout for one cast member in one pose: a file path or null
export function pick(dirs, who, how, alias = {}) {
  const k = alias[key(who)] || key(who);
  // <name>_<pose>.png, or one word before it (prop_ring.png, prop_ring_lit.png)
  const re = new RegExp(`^(?:[a-z0-9]+_)?${k}(?:_(.*))?$`), pose = f => (key(path.basename(f, '.png')).match(re) || [])[1] || '';
  let pool = [];
  for (const d of dirs) { pool = pngs(path.join(d, k)); if (pool.length) break; pool = pngs(d).filter(f => re.test(key(path.basename(f, '.png')))); if (pool.length) break; }
  if (!pool.length) return null;
  const words = key(how).split('_').filter(w => w.length > 2);
  const own = pool.find(f => pose(f) && words.some(w => w.startsWith(pose(f)) || pose(f).startsWith(w))); if (own) return own;
  for (const [re, want] of POSE) if (re.test(how)) { const hit = pool.find(f => new RegExp(`^(${want})$`).test(pose(f))); if (hit) return hit; }
  return pool.find(f => /^(34|front|stand|standing|neutral)$/.test(pose(f))) || pool[0];
}

// a steady colour from a place's name (dark enough for white type), or from sets.json
export function colourFor(place, sets = {}) {
  for (const [k, c] of Object.entries(sets)) { let re; try { re = new RegExp(k, 'i'); } catch { re = null; } if (re ? re.test(place) : place.toLowerCase().includes(k.toLowerCase())) return c; }
  let h = 0; for (const ch of key(place) || 'x') h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const hue = h % 360, s = 0.35, l = 0.2, f = n => { const k = (n + hue / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return '#' + [f(0), f(8), f(4)].map(v => v.toString(16).padStart(2, '0')).join('');
}

const wrap = (t, w) => { const out = []; let cur = ''; for (const word of String(t).split(/\s+/).filter(Boolean)) { if ((cur + ' ' + word).trim().length > w) { if (cur) out.push(cur.trim()); cur = word; } else cur += ' ' + word; } if (cur.trim()) out.push(cur.trim()); return out; };
const esc = s => s.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
const html = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const FONTS = ['C:/Windows/Fonts/georgia.ttf', 'C:/Windows/Fonts/arial.ttf', '/System/Library/Fonts/Supplemental/Georgia.ttf', '/Library/Fonts/Arial.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf', '/usr/share/fonts/TTF/DejaVuSerif.ttf'];

export function makeBoard(pinsFile, o = {}) {
  if (!fs.existsSync(pinsFile)) throw new Error(`No pins file at ${pinsFile}. Make it with: node scripts/pins.mjs sheet script.txt`);
  const shots = readPins(fs.readFileSync(pinsFile, 'utf8'));
  if (!shots.length) throw new Error('No shots in ' + path.basename(pinsFile) + ': blocks start with "## Shot 01 | 0.00-2.40 s | normal".');
  const out = path.resolve(o.out || path.join(path.dirname(pinsFile), 'board')); fs.mkdirSync(out, { recursive: true });
  const dirs = [o.cutouts, o.props].filter(Boolean).map(d => path.resolve(d)), props = o.props ? path.resolve(o.props) : null;
  const sets = o.colours ? JSON.parse(fs.readFileSync(o.colours, 'utf8')) : {};
  const alias = Object.fromEntries(String(o.alias || '').split(',').map(x => x.split('=').map(key)).filter(x => x.length === 2 && x[0] && x[1]));
  const [aw, ah] = String(o.shape || '9:16').split(':').map(Number), W = aw >= ah ? 960 : 540, H = Math.round(W * ah / aw / 2) * 2;
  const font = FONTS.find(f => fs.existsSync(f)), text = hasDrawtext(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cutboard ')), S = W / 540;
  try {
    shots.forEach((s, si) => {
      const place = (s.f.Place || '').replace(/\s*\(.*?\)/g, '').trim(), bg = colourFor(place || 'none', sets);
      const castLine = s.f.Cast || '';
      s.cast = readCast(castLine).map(c => ({ ...c, file: pick(dirs, c.who, c.how, alias) }));
      const pics = s.cast.filter(c => c.file), n = pics.length, hgt = Math.round((n > 2 ? 0.44 : 0.58) * H);
      const inputs = ['-f', 'lavfi', '-i', `color=c=${bg}:s=${W}x${H}`], fc = []; let last = '0:v';
      const X = { left: 0.25, centre: 0.5, center: 0.5, right: 0.75 };
      pics.forEach((c, i) => {
        inputs.push('-i', c.file);
        const x = Math.round(W * (n > 1 && c.pos === 'centre' ? (i + 0.5) / n : X[c.pos])), flip = /facing left/i.test(c.how) ? ',hflip' : '';
        const ch = props && c.file.startsWith(props) ? Math.round(0.25 * H) : hgt, cw = Math.round(W * 0.92 / Math.max(1, n));
        fc.push(`[${i + 1}:v]scale=${cw}:${ch}:force_original_aspect_ratio=decrease${flip}[c${i}]`, `[${last}][c${i}]overlay=x=${x}-overlay_w/2:y=${Math.round(H * 0.69)}-overlay_h:format=auto[o${i}]`); last = `o${i}`;
      });
      const rows = [[`${s.id}   ${s.a.toFixed(1)}-${s.b.toFixed(1)} s`, 26, 24, 'white'], [place.slice(0, 44), 22, 60, 'white@0.8'],
        ...wrap(`"${(s.f.Words || '').replace(/^"|"$/g, '')}"`, Math.round(34 * S)).slice(0, 3).map((t, i) => [t, 28, H - 260 + i * 36, 'white']),
        ...wrap(s.f.Shows || '', Math.round(44 * S)).slice(0, 3).map((t, i) => [t, 20, H - 130 + i * 26, 'white@0.65'])];
      const dt = text ? rows.map(([t, sz, y, col], i) => { const tf = path.join(tmp, `${si}_${i}.txt`); fs.writeFileSync(tf, t); return `drawtext=${font ? `fontfile='${esc(font)}':` : ''}textfile='${esc(tf)}':fontsize=${sz}:fontcolor=${col}:x=24:y=${y}:shadowx=2:shadowy=2`; }) : [];
      fc.push(`[${last}]${dt.length ? dt.join(',') : 'null'},format=rgb24[out]`);
      s.png = `shot${s.id}.png`;
      const r = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...inputs, '-filter_complex', fc.join(';'), '-map', '[out]', '-frames:v', '1', path.join(out, s.png)], { encoding: 'utf8' });
      if (r.error) throw new Error('ffmpeg is not installed or not found (node scripts/doctor.mjs says how to install it).');
      if (r.status) throw new Error(`Shot ${s.id}: ffmpeg could not draw the frame: ${r.stderr.slice(0, 300)}`);
    });
    // the contact sheet: every frame small, in order
    const list = path.join(tmp, 'list.txt'), cols = Math.min(9, shots.length), rowsN = Math.ceil(shots.length / cols), tw = aw >= ah ? 320 : 180, th = Math.round(tw * H / W / 2) * 2;
    fs.writeFileSync(list, shots.map(s => `file '${path.join(out, s.png).replace(/\\/g, '/').replace(/'/g, "'\\''")}'\nduration 1`).join('\n') + '\n');
    const sh = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-vf', `scale=${tw}:${th},tile=${cols}x${rowsN}`, '-frames:v', '1', path.join(out, 'sheet.jpg')], { encoding: 'utf8' });
    if (sh.status) throw new Error('ffmpeg could not make the contact sheet: ' + sh.stderr.slice(0, 300));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  const missing = [...new Set(shots.flatMap(s => s.cast.filter(c => !c.file).map(c => c.who)))];
  const title = o.title || path.basename(path.dirname(path.resolve(pinsFile)));
  const cards = shots.map(s => `<div class=s><img src="${html(s.png)}"><p><b>${html(s.id)}</b> ${s.a.toFixed(2)}-${s.b.toFixed(2)} s<br><i>${html(s.f.Words)}</i><br>${html(s.f.Shows)}<br><small>${html(s.f.Place)} | ${html(s.f.Move)}</small>${s.cast.some(c => !c.file) ? `<br><small class=m>no cutout: ${html(s.cast.filter(c => !c.file).map(c => c.who).join(', '))}</small>` : ''}</p></div>`).join('\n');
  fs.writeFileSync(path.join(out, 'board.html'), `<!doctype html><meta charset=utf-8><title>${html(title)} board</title><style>body{background:#111;color:#ddd;font:14px Georgia,serif;margin:20px}.s{display:inline-block;width:${aw >= ah ? 420 : 280}px;vertical-align:top;margin:8px}img{width:100%;border:1px solid #333}small{color:#999}.m{color:#e88}</style><h2>${html(title)}: ${shots.length} shots (a code board from the cutouts; say "shot N: ..." to change one)</h2>\n${cards}\n`);
  return { shots: shots.length, out, missing };
}

function selfTest() {
  const bad = [], t = (name, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) bad.push(`${name}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); };
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cutboard test ')), cut = path.join(d, 'cutouts');
  try {
    t('cast line', readCast('Hero@left, kneeling; Guard@right, facing left'), [{ who: 'Hero', pos: 'left', how: 'left, kneeling' }, { who: 'Guard', pos: 'right', how: 'right, facing left' }]);
    t('no cast', readCast('none'), []);
    t('a place keeps its colour', colourFor('Throne hall'), colourFor('throne hall'));
    t('sets.json wins', colourFor('the throne hall', { 'throne': '#112233' }), '#112233');
    fs.mkdirSync(path.join(cut, 'hero'), { recursive: true });
    const png = (f, c) => spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=${c}:s=60x120,format=rgba`, '-frames:v', '1', f]);
    const ff = png(path.join(cut, 'hero', 'hero_front.png'), 'red');
    if (ff.error) { console.log('cutboard self-test: ok (skipped the drawing: no ffmpeg)'); return; }
    png(path.join(cut, 'hero', 'hero_kneel.png'), 'orange'); png(path.join(cut, 'guard_34.png'), 'blue'); png(path.join(cut, 'prop_ring.png'), 'yellow');
    t('the pose from the cast words', path.basename(pick([cut], 'Hero', 'left, kneeling at the altar')), 'hero_kneel.png');
    t('a front view when no pose matches', path.basename(pick([cut], 'Hero', 'centre, thinking')), 'hero_front.png');
    t('a flat cutout folder works', path.basename(pick([cut], 'Guard', 'right')), 'guard_34.png');
    t('a prop with a prefix', path.basename(pick([cut], 'Ring', 'centre, in her palm')), 'prop_ring.png');
    t('an alias', path.basename(pick([cut], 'Soldiers', 'right', { soldiers: 'guard' })), 'guard_34.png');
    const pins = path.join(d, 'pins.md');
    fs.writeFileSync(pins, ['# Pins', '', '## Shot 01 | 0.00-1.50 s | normal', '', '- **Shows**: the hero kneels at the altar', '- **Words**: "It began here"', '- **Place**: Temple (night)', '- **Move**: slow push in', '',
      '### Pin 01.1 @ 0.00 s (frame 0)', '', '- **Cast**: Hero@left, kneeling; Guard@right, facing left', '',
      '## Shot 02 | 1.50-3.00 s | normal', '', '- **Shows**: an empty courtyard <at dusk>', '- **Words**: "Then nothing"', '- **Place**: Courtyard', '- **Move**: static', '', '### Pin 02.1 @ 1.50 s (frame 45)', '', '- **Cast**: none', '',
      '## Shot 03 | 3.00-4.00 s | normal', '', '- **Shows**: the queen', '- **Words**: "Until she came"', '- **Place**: Temple', '- **Move**: static', '', '### Pin 03.1 @ 3.00 s (frame 90)', '', '- **Cast**: Queen@centre, standing', ''].join('\n'));
    const r = makeBoard(pins, { cutouts: cut, title: 'Test' }), b = path.join(d, 'board');
    t('three frames', ['shot01.png', 'shot02.png', 'shot03.png'].map(f => fs.existsSync(path.join(b, f))), [true, true, true]);
    t('a contact sheet', fs.existsSync(path.join(b, 'sheet.jpg')), true);
    const h = fs.readFileSync(path.join(b, 'board.html'), 'utf8');
    t('board.html lists every shot, text escaped', [(h.match(/class=s>/g) || []).length, h.includes('&lt;at dusk&gt;')], [3, true]);
    t('a missing cutout is named', r.missing, ['Queen']);
    const pr = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', path.join(b, 'shot01.png')], { encoding: 'utf8' });
    t('a 9:16 frame', (pr.stdout || '').trim(), '540,960');
    let msg = ''; try { makeBoard(path.join(d, 'none.md'), {}); } catch (e) { msg = e.message; } t('no pins file is refused', /No pins file/.test(msg), true);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
  if (bad.length) { console.log('cutboard self-test: FAILED\n' + bad.join('\n')); process.exit(2); }
  console.log('cutboard self-test: ok (pins read, poses picked, set colours, frames, sheet, board.html, missing cutouts named)');
}

const main = !!process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b); } catch { return path.resolve(a) === b; } })(process.argv[1], fileURLToPath(import.meta.url));
if (main) {
  const argv = process.argv.slice(2), o = {}, pos = [];
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
  if (pos[0] === 'test') selfTest();
  else if (pos[0] && o.cutouts) {
    const r = makeBoard(pos[0], o);
    console.log(`${r.shots} shots -> ${path.join(r.out, 'shotNN.png')}, sheet.jpg, board.html. No cutout for: ${r.missing.join(', ') || 'none'}.`);
  } else { console.log('node scripts/cutboard.mjs pins.md --cutouts <folder> [--props <folder>] [--out <folder>] [--shape 9:16] [--colours sets.json] [--alias "a=b"]   |   node scripts/cutboard.mjs test'); process.exit(1); }
}
