#!/usr/bin/env node
// A finished picture from a plain request, free: the subject built in 3D (model3d.mjs recipes), lit in a studio and rendered
// in the shape asked for. No AI, no credits, no style sample.
//   node scripts/still.mjs make "<request>" --out <folder> [--shape 4:5|1:1|9:16|16:9|WxH] [--colour red] [--bg blue]
//        writes picture.png and picture.json, then runs the finish check. "a red mug on a blue background" puts the red on
//        the mug and the blue behind it. --from your.glb pictures a model you bring.
//   node scripts/still.mjs check <picture.png> [--shape 4:5] [--sample <style picture>]   the picture finish check, exit 1 on any FAIL
//   node scripts/still.mjs test                                                           self-test (ffmpeg, no browser)
// A subject with no recipe is refused in one line with the list (model3d.mjs list), never a wrong picture.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { RECIPES, COLOURS, pick, colourOf, build, glb, writePage, render, grey, subject, report, backdropFor, HAS_FFMPEG } from './model3d.mjs';
import { needThree } from './three-path.mjs';
import { sizes } from './browser.mjs';

const shapeOf = s => { const v = sizes[s || '4:5'] || String(s).split('x').map(Number); if (!(v[0] >= 64 && v[1] >= 64)) throw Error(`--shape is 4:5, 1:1, 9:16, 16:9, 4:3 or WxH (1080x1350), not "${s}"`); return v };
const mix = (h, k) => { const n = parseInt(h.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v + (255 - v) * k)); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('') };
const probe = f => { const q = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f], { encoding: 'utf8' }); const [w, h] = (q.stdout || '').trim().split(',').map(Number); return w && h ? [w, h] : null };

export function make({ request = '', from, out, shape = '4:5', colour, bg }) {
  if (!out) throw Error('Say where: --out <folder>');
  needThree(); fs.mkdirSync(out, { recursive: true }); const [w, h] = shapeOf(shape);
  const g = path.join(out, 'subject.glb'); let meta;
  if (from) { fs.copyFileSync(from, g); meta = { from: path.resolve(from) } }
  else {
    const name = pick(request); if (!name) throw Error(`No free picture subject matches "${request}". It can picture: ${Object.keys(RECIPES()).join(', ')}. Or bring a model: still.mjs make --from your.glb --out <folder>`);
    const col = colour ? (COLOURS[String(colour).toLowerCase()] || colour) : colourOf(request);
    fs.writeFileSync(g, glb(build(name, { colour: col }))); meta = { request, subject: name, colour: col || RECIPES()[name].materials.main?.c || null };
  }
  const back = bg ? (COLOURS[String(bg).toLowerCase()] || bg) : colourOf(request, 'bg'), b = back ? [mix(back, 0.55), mix(back, 0.25)] : backdropFor(meta.colour);
  const page = writePage(path.join(out, 'picture.html'), { glbFile: g, mode: 'still', bg: b, title: meta.subject || 'picture' });
  const pic = path.join(out, 'picture.png'); render(page, pic, ['--still', '0', '--shape', `${w}x${h}`]);
  fs.writeFileSync(path.join(out, 'picture.json'), JSON.stringify({ ...meta, background: back || 'studio grey', size: [w, h], made: new Date().toISOString(), tool: 'still.mjs' }, null, 2));
  return { ...meta, pic, size: [w, h] };
}

// the picture finish check: the right size, something in it, the subject whole and a fair size, not a stock sample
export function check(file, { shape, sample } = {}) {
  const rows = [], T = (what, ok, why = '') => rows.push([ok, what, why]);
  if (!HAS_FFMPEG()) { T('the picture', null, 'ffmpeg and ffprobe are not installed, so the picture was not looked at: install ffmpeg, then run the check again'); return rows }
  const sz = fs.existsSync(file) ? probe(file) : null; T('the picture opens', !!sz, fs.existsSync(file) ? 'it is not a picture ffmpeg can read' : 'file not found: ' + file);
  if (!sz) return rows;
  if (shape) { const [w, h] = shapeOf(shape); T(`it is ${w}x${h} (${shape})`, sz[0] === w && sz[1] === h, `it is ${sz.join('x')}`) }
  else T('it is big enough to post (1080 px or more on its short side)', Math.min(...sz) >= 1080, `it is ${sz.join('x')}: render it at 1080 or more`);
  const s = subject(grey(file, { w: 160 }));
  T('it is not blank (something stands out from the backdrop)', s.fill >= 0.02, 'almost all of it is one colour (98% or more matches the backdrop): the render failed or the subject is missing'); // not overall variance: flat and minimal styles are two clean colours and pass
  T('the subject is a fair size (it spans at least a third of the frame one way, and leaves some backdrop)', s.span >= 0.33 && s.fill <= 0.85, s.span < 0.33 ? `it spans only ${(s.span * 100).toFixed(0)}% of the frame: move the camera in` : `it covers ${(s.fill * 100).toFixed(0)}% of the frame: give it room`);
  T('the subject is whole (not cut off at an edge)', !s.cut.length, `cut at the ${s.cut.join(', ')}: give it room`);
  if (sample) { const q = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-i', sample, '-filter_complex', '[0]scale=256:256,format=gray[a];[1]scale=256:256,format=gray[b];[a][b]ssim=stats_file=-', '-f', 'null', '-'], { encoding: 'utf8' }); const m = /All:([\d.]+)/.exec((q.stderr || '') + (q.stdout || '')) || /All:([\d.]+)/.exec(q.stdout || ''), v = m ? +m[1] : NaN;
    T('it is not the style\'s sample picture', Number.isFinite(v) && v < 0.9, Number.isFinite(v) ? `it matches the sample (SSIM ${v.toFixed(2)}): make the subject asked for` : 'could not compare it with the sample') }
  return rows;
}

function selfTest() {
  let bad = 0; const T = (t, f) => { let ok = false; try { ok = !!f() } catch (e) { t += ` (${e.message})` } if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + t) };
  const tmp = fs.mkdtempSync(path.join(process.env.TEMP || process.env.TMPDIR || '/tmp', 'still-')), mk = (n, vf) => { const f = path.join(tmp, n); spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0xe8e4dc:s=1080x1350', '-frames:v', '1', ...(vf ? ['-vf', vf] : []), f]); return f };
  const good = mk('good.png', 'drawbox=x=340:y=360:w=400:h=640:color=0x2f6fb5:t=fill'), blank = mk('blank.png'), cut = mk('cut.png', 'drawbox=x=800:y=420:w=400:h=520:color=0x2f6fb5:t=fill'), tiny = mk('tiny.png', 'drawbox=x=520:y=650:w=40:h=40:color=0x2f6fb5:t=fill');
  const fails = (f, o, re) => check(f, o).some(([ok, w]) => !ok && re.test(w)), clean = (f, o) => check(f, o).every(([ok]) => ok);
  T('a picture with a whole subject passes', () => clean(good, { shape: '4:5' }));
  { const flat = path.join(tmp, 'flat.png'); spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=blue:s=1080x1350', '-frames:v', '1', '-vf', 'drawbox=x=340:y=425:w=400:h=500:color=red:t=fill', flat]);
    T('a flat two-colour graphic (red box on blue) passes: flat styles are not blank', () => clean(flat, { shape: '4:5' })); }
  T('a blank picture fails', () => fails(blank, {}, /blank/));
  T('a subject cut off at the edge fails', () => fails(cut, {}, /whole/));
  T('a subject too small to see fails', () => fails(tiny, {}, /fair size/));
  T('the wrong size fails', () => fails(good, { shape: '16:9' }, /1920x1080/));
  T('the style\'s own sample picture fails', () => fails(good, { sample: good }, /sample/));
  T('a missing file fails in one line', () => fails(path.join(tmp, 'nope.png'), {}, /opens/));
  T('"a red mug on a blue background": the mug is red, the backdrop blue', () => pick('a red mug on a blue background') === 'mug' && colourOf('a red mug on a blue background') === COLOURS.red && colourOf('a red mug on a blue background', 'bg') === COLOURS.blue);
  console.log(bad ? `${bad} failed` : 'still self-test: ok'); return bad;
}

const isMain = process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url));
if (isMain) {
  const argv = process.argv.slice(2), o = { _: [] }; for (let i = 0; i < argv.length; i++) argv[i].startsWith('--') ? o[argv[i].slice(2)] = argv[++i] : o._.push(argv[i]);
  const [cmd, ...rest] = o._;
  if (cmd === 'test') process.exit(selfTest() ? 1 : 0);
  if (cmd === 'check') { if (!rest[0]) { console.error('node scripts/still.mjs check <picture.png> [--shape 4:5] [--sample <file>]'); process.exit(1) } process.exit(report(check(rest[0], { shape: o.shape, sample: o.sample }), 'still') ? 1 : 0) }
  if (cmd === 'make') {
    const r = make({ request: rest.join(' '), from: o.from, out: o.out, shape: o.shape || '4:5', colour: o.colour || o.color, bg: o.bg });
    console.log(`Made a ${r.size.join('x')} picture of ${r.subject ? 'a ' + r.subject : 'your model'}: ${r.pic}`);
    process.exit(report(check(r.pic, { shape: o.shape || '4:5' }), 'still') ? 1 : 0);
  }
  console.error('node scripts/still.mjs make "<request>" --out <folder> [--shape 4:5] | check <picture.png> | test'); process.exit(1);
}
