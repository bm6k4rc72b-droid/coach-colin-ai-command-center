#!/usr/bin/env node
// The last check before a film goes out: flashing that can cause seizures, and whether everyone can see it.
//   node scripts/qc.mjs film.mp4 [--project <folder>] [--thumb thumb.jpg] [--ass captions.ass]
//     flashing: more than 3 flashes in any second over a quarter of the screen, or a saturated red flash, fails (the broadcast
//       rule of thumb behind the Harding test). The film may not go out until it passes.
//     colour-blind sheet: six frames (and the thumbnail) as seen with red-green colour blindness, to look at before the stop
//     frame audit (framegate.mjs): every frame of this file; a skip, a flash or a strobe fails unless --planned lists its seconds
//     captions (--ass): text at least 4% of the frame high, with an outline or a box, so it reads on a phone over any picture
//     --strict-safe (a vertical film): every caption and title the OCR reads on the frames (ocr.mjs, RapidOCR) sits inside the
//       stricter app safe zone, on 1080 by 1920: x 71 to 1027, y 347 to 1426, and below y 868 only x 71 to 886 (the like and share
//       buttons). Reads film.mp4.ocr.json when it is newer than the film, else runs ocr.mjs; --except @SuppA,logo skips a watermark.
//       Without the OCR model it prints "strict-safe NOT RUN: no OCR" and fails: a check asked for and not run is not a pass.
//   With --project it writes out/qc.txt; the finish stage is done only when it says PASS.
//   node scripts/qc.mjs test
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const G = 4, TILES = G * G, AREA = TILES / 4; // a quarter of the screen
// frames: arrays of G*G [r,g,b]; returns the worst second: { flashes, red, at }
export function flashes(frames, fps) {
  const lum = p => 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2], red = p => p[0] > 150 && p[0] / (p[0] + p[1] + p[2] + 1) >= 0.8;
  const ev = []; // per frame: +1 brighter, -1 darker, 0 none, and whether red changed, over a quarter of the screen
  for (let f = 1; f < frames.length; f++) {
    let up = 0, down = 0, r = 0;
    for (let t = 0; t < TILES; t++) { const a = lum(frames[f - 1][t]), b = lum(frames[f][t]), lo = Math.min(a, b);
      if (Math.abs(b - a) >= 26 && lo < 200) b > a ? up++ : down++; if (red(frames[f - 1][t]) !== red(frames[f][t])) r++; }
    ev.push({ d: up >= AREA ? 1 : down >= AREA ? -1 : 0, r: r >= AREA });
  }
  // a flash is a pair of opposite changes; count changes of direction inside every one-second window
  const win = Math.max(1, Math.round(fps)); let worst = { flashes: 0, red: 0, at: 0 };
  for (let s = 0; s < ev.length; s++) {
    let last = 0, turns = 0, reds = 0;
    for (const e of ev.slice(s, s + win)) { if (e.d && e.d !== last) { turns++; last = e.d; } if (e.r) reds++; }
    const fl = Math.floor(turns / 2), rf = Math.floor(reds / 2);
    if (fl > worst.flashes || rf > worst.red) worst = { flashes: Math.max(fl, worst.flashes), red: Math.max(rf, worst.red), at: (s + 1) / fps };
  }
  return worst;
}
// an .ass caption style: [ok, why]
export function captionsOk(ass) {
  const h = +(ass.match(/PlayResY:\s*(\d+)/) || [])[1] || 1080, fmt = (ass.match(/^Format:\s*(Name.*)$/m) || [])[1], st = ass.match(/^Style:\s*(.*)$/gm) || [];
  if (!fmt || !st.length) return [false, 'no caption style found in the .ass file'];
  const k = fmt.split(',').map(x => x.trim()), bad = st.map(l => { const v = l.replace(/^Style:\s*/, '').split(','), g = n => v[k.indexOf(n)];
    const size = +g('Fontsize'), edge = +g('Outline') >= 2 || g('BorderStyle') === '3';
    return size < h * 0.04 ? `${g('Name')}: text ${size}px is under 4% of ${h}px` : !edge ? `${g('Name')}: no outline or box, so it disappears on bright frames` : ''; }).filter(Boolean);
  return [!bad.length, bad.join('; ') || 'captions are big enough and outlined'];
}

// the stricter app safe zone, for a box [x0, y0, x1, y1] given as fractions of the frame: '' when inside, else where it spills
export function strictSafe([x0, y0, x1, y1]) {
  const X0 = x0 * 1080, X1 = x1 * 1080, Y0 = y0 * 1920, Y1 = y1 * 1920, why = [];
  if (X0 < 71) why.push('left of x 71'); if (X1 > 1027) why.push('right of x 1027');
  if (Y0 < 347) why.push('above y 347'); if (Y1 > 1426) why.push('below y 1426');
  if (Y1 > 868 && X1 > 886 && X1 <= 1027) why.push('right of x 886 below y 868, under the buttons');
  return why.join(', ');
}

if (process.argv[2] === 'test') {
  const ok = (c, t) => { if (!c) { console.error('FAIL ' + t); process.exit(1); } }, px = v => Array.from({ length: TILES }, () => v);
  const strobe = Array.from({ length: 48 }, (_, i) => px(i % 2 ? [250, 250, 250] : [10, 10, 10]));
  ok(flashes(strobe, 24).flashes > 3, 'a strobe fails');
  const calm = Array.from({ length: 48 }, (_, i) => px([100 + i, 100 + i, 100 + i])); ok(flashes(calm, 24).flashes === 0, 'a slow fade passes');
  const cuts = Array.from({ length: 48 }, (_, i) => px(Math.floor(i / 12) % 2 ? [220, 220, 220] : [30, 30, 30])); ok(flashes(cuts, 24).flashes <= 3, 'a cut every half second passes');
  const redf = Array.from({ length: 48 }, (_, i) => px(i % 3 ? [240, 20, 20] : [40, 40, 40])); ok(flashes(redf, 24).red > 3, 'red flashing fails');
  const ass = 'PlayResY: 1920\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, Outline, BorderStyle\n';
  ok(captionsOk(ass + 'Style: Bold,Arial,96,&H00FFFFFF,4,1')[0], 'big outlined captions pass'); ok(!captionsOk(ass + 'Style: Thin,Arial,40,&H00FFFFFF,0,1')[0], 'small bare captions fail');
  const bx = (x0, y0, x1, y1) => [x0 / 1080, y0 / 1920, x1 / 1080, y1 / 1920];
  ok(!strictSafe(bx(140, 1000, 860, 1100)), 'a caption in the middle passes'); ok(/below y 1426/.test(strictSafe(bx(140, 1500, 860, 1560))), 'a caption on the bottom rail fails');
  ok(/under the buttons/.test(strictSafe(bx(140, 1000, 960, 1100))), 'a caption under the like buttons fails'); ok(!strictSafe(bx(140, 500, 1000, 600)), 'a wide title up high passes');
  ok(/above y 347/.test(strictSafe(bx(140, 200, 860, 300))), 'a title under the top bar fails');
  console.log('qc self-test: ok'); process.exit(0);
}

const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
const video = pos[0]; if (!video || !fs.existsSync(video)) { console.error('node scripts/qc.mjs film.mp4 [--project <folder>] [--thumb thumb.jpg] [--ass captions.ass] [--planned "12.3=why"] [--strict-safe] [--except @name]'); process.exit(1); }
const probe = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate:format=duration', '-of', 'csv=p=0', video], { encoding: 'utf8' });
const [fr, dur] = probe.stdout.trim().split(/\r?\n/), [n1, n2] = fr.split('/').map(Number), fps = n1 / (n2 || 1), secs = +dur;
// every frame shrunk to a 4 x 4 grid of average colours: enough to see what changes over each quarter of the screen
const raw = spawnSync('ffmpeg', ['-v', 'error', '-i', video, '-vf', `scale=${G}:${G}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 30 }).stdout;
const frames = []; for (let i = 0; i + TILES * 3 <= raw.length; i += TILES * 3) frames.push(Array.from({ length: TILES }, (_, t) => [raw[i + t * 3], raw[i + t * 3 + 1], raw[i + t * 3 + 2]]));
const w = flashes(frames, fps), L = [], fail = [];
if (w.flashes > 3) fail.push(`${w.flashes} flashes in one second around ${w.at.toFixed(1)} s (at most 3)`);
if (w.red > 3) fail.push(`${w.red} red flashes in one second around ${w.at.toFixed(1)} s (at most 3)`);
L.push(fail.length ? `FLASHING: ${fail.join('; ')}. Slow it down, shrink it to under a quarter of the frame, or dim it, then check again.` : `Flashing: passes (worst second: ${w.flashes} flashes).`);
{ const fa = spawnSync(process.execPath, [decodeURIComponent(new URL('./framegate.mjs', import.meta.url).pathname).replace(/^\/(\w:)/, '$1'), 'audit', video, ...(o.planned ? ['--planned', o.planned] : [])], { encoding: 'utf8' });
  const line = (fa.stdout.match(/^Frame audit:.*$/m) || ['Frame audit: could not run (' + (fa.stderr || '').trim().slice(0, 80) + ')'])[0].replace(/ Written:.*$/, '');
  L.push(line + (fa.status === 2 ? ' Flags: ' + fa.stdout.split('\n').filter(l => l.startsWith('FLAG')).map(l => l.slice(7).trim()).join('; ') : '')); if (fa.status) fail.push('frame audit'); }
if (o.ass) { const [ok, why] = captionsOk(fs.readFileSync(o.ass, 'utf8')); L.push(`Captions: ${why}.`); if (!ok) fail.push('captions'); }
if (o['strict-safe']) {
  const dim = (spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', video], { encoding: 'utf8' }).stdout || '').trim().split(',').map(Number);
  if (!(dim[1] > dim[0])) L.push('Strict safe zone: not judged, the film is not vertical (the app overlays sit on a 9:16 frame).');
  else {
    let jf = o.ocr && o.ocr !== true ? String(o.ocr) : video + '.ocr.json', note = '';
    if (!(fs.existsSync(jf) && fs.statSync(jf).mtimeMs >= fs.statSync(video).mtimeMs)) {
      const tmpWords = path.join(path.dirname(path.resolve(video)), '.qc-words.txt'); if (!o.project || o.project === true) fs.writeFileSync(tmpWords, 'x\n');
      const r = spawnSync(process.execPath, [decodeURIComponent(new URL('./ocr.mjs', import.meta.url).pathname).replace(/^\/(\w:)/, '$1'), video, ...(o.project && o.project !== true ? ['--project', o.project] : ['--words', tmpWords]), '--out', jf], { encoding: 'utf8', timeout: 1800000 });
      fs.rmSync(tmpWords, { force: true }); if (r.status === 1) { note = (r.stderr || '').split('\n')[0].slice(0, 160); jf = ''; }
    }
    if (!jf) { L.push(`strict-safe NOT RUN: no OCR (${note}). A check that did not run is not a pass: install the OCR (ocr.mjs) or drop --strict-safe and check every caption and title by eye against x 71 to 1027, y 347 to 1426, x under 886 below y 868.`); fail.push('strict safe zone not run'); }
    else {
      const J = JSON.parse(fs.readFileSync(jf, 'utf8')), skip = new Set(String(o.except && o.except !== true ? o.except : '').toLowerCase().split(',').filter(Boolean)), out = [];
      let n = 0; for (const c of Object.values(J.clips || {})) for (const f of c.frames_ || []) for (const w of f.words || []) {
        if (w.conf < 0.6 || skip.has(String(w.text).toLowerCase().trim())) continue; n++;
        const why = strictSafe(w.box); if (why) out.push(`"${w.text}" at ${(+String(f.frame).replace(/\D/g, '') - 1).toFixed(0)} s (${why})`);
      }
      const uniq = [...new Set(out)];
      L.push(uniq.length ? `STRICT SAFE ZONE: ${uniq.length} caption or title box${uniq.length > 1 ? 'es' : ''} outside x 71 to 1027, y 347 to 1426 (x under 886 below y 868): ${uniq.slice(0, 10).join('; ')}. Move them in, then check again.` : `Strict safe zone: passes (${n} words read, every one inside the app overlays' safe zone).`);
      if (uniq.length) fail.push('strict safe zone');
    }
  }
}
// colour-blind sheet: top row as made, then red-green (deuteranopia) and red-weak (protanopia)
const sheet = path.join(path.dirname(path.resolve(video)), path.basename(video, path.extname(video)) + '_seen.jpg'), ts = [0.1, 0.25, 0.4, 0.55, 0.7, 0.9].map(f => (secs * f).toFixed(2));
const M = { deut: '0.367:0.861:-0.228:0:0.280:0.673:0.047:0:-0.012:0.043:0.969', prot: '0.152:1.053:-0.205:0:0.115:0.786:0.099:0:-0.004:-0.048:1.052' };
const ins = ts.flatMap(t => ['-ss', t, '-i', video]).concat(o.thumb ? ['-i', o.thumb] : []), n = ts.length + (o.thumb ? 1 : 0);
const mix = k => `,colorchannelmixer=${M[k].split(':').map((v, i) => `${'rgb'[Math.floor(i / 4)]}${'rgba'[i % 4]}=${v}`).filter((_, i) => i % 4 !== 3).join(':')}`;
const lab = ['', mix('deut'), mix('prot')], parts = lab.flatMap(s => Array.from({ length: n }, (_, i) => `[${i}:v]scale=320:180:force_original_aspect_ratio=decrease,pad=320:180:-1:-1,setsar=1${s}[c${lab.indexOf(s)}_${i}]`));
const fc = parts.join(';') + ';' + lab.map((_, r) => Array.from({ length: n }, (_, i) => `[c${r}_${i}]`).join('') + `hstack=${n}[row${r}]`).join(';') + ';[row0][row1][row2]vstack=3';
const sh = n > 1 ? spawnSync('ffmpeg', ['-v', 'error', '-y', ...ins, '-filter_complex', fc.replace(/hstack=1/g, 'null'), '-frames:v', '1', '-q:v', '3', sheet]) : { status: 1 };
L.push(sh.status === 0 ? `Colour-blind sheet: ${sheet} (top: as made; middle: red-green blind; bottom: red-weak). Look at it: anything told apart only by red against green needs a shape, a label or a lighter/darker colour.` : 'Colour-blind sheet: could not be made.');
L.push(fail.length ? 'RESULT: FAIL. Do not export or post until it passes.' : 'RESULT: PASS');
console.log(L.join('\n'));
if (o.project) { fs.mkdirSync(path.join(o.project, 'out'), { recursive: true }); fs.writeFileSync(path.join(o.project, 'out', 'qc.txt'), L.join('\n') + '\n'); }
process.exit(fail.length ? 2 : 0);
