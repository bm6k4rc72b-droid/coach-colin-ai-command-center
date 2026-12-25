#!/usr/bin/env node
// Lens blur on a finished picture: one distance sharp, the rest soft the way a real lens does it (round bright spots, clean edges round
// the subject), and a focus pull from one thing to another as a clip. Free, on this computer, no AI.
//   node scripts/focus.mjs blur pic.jpg --depth depth.png --at 0.5,0.4 [--blur 1.6] [--range 0.05] [--near white|black] [--out soft.png]
//        sharp at the spot named in --at (shares of the width and height); --blur is the biggest softness, in % of the width
//   node scripts/focus.mjs blur pic.jpg --cut subject.png [--floor 0.62] [--out soft.png]
//        no depth picture: a cut-out of the subject (cutout.mjs) stays sharp and what is behind goes soft; --floor is how far down the
//        picture the ground begins, so the ground sharpens toward the subject's feet instead of floating them on fog
//   node scripts/focus.mjs pull pic.jpg --depth depth.png --at 0.3,0.5 --to 0.8,0.4 [--seconds 3] [--fps 24] [--hold 0.6] [--out pull.mp4]
//        the focus moves from the first spot to the second
//   node scripts/focus.mjs test
// A depth picture is grey, near things lighter (or --near black): from Blender (Z pass, or a mist pass), from a three.js scene, or from any
// free depth tool the maker has. Its edges must sit on the picture's edges. A set rendered in 3D should use the camera's own blur instead.
// Idea from vivoCameraResearch/MagicBokeh (idea only; that one is an AI model). The gather, with a nearer thing never smeared over by what
// is behind it, is the single-pass method Dennis Gustafsson published; written fresh.
import './oops.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';

const TO = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2), back = v => Math.round(Math.min(1, v) ** (1 / 2.2) * 255);
export const ease = t => t * t * (3 - 2 * t);
// one band of rows. Every sample round a pixel counts only if its own blur is wide enough to reach that pixel; a thing further away than
// the pixel may spread no wider than twice the pixel's own blur, so the background never washes over a sharp subject
function rows({ w, h, px, D, out, y0, y1, focus, max, range }) {
  const P = new Uint8Array(px), Z = new Float32Array(D), O = new Uint8Array(out), G = Math.PI * (3 - Math.sqrt(5)), size = z => { const d = Math.abs(z - focus) - range; return d <= 0 ? 0 : Math.min(1, d / 0.45) * max }, step = Math.max(0.5, max / 18);
  const S = []; for (let r = step, a = 0; r < max; a += G, r += step / r) S.push([Math.cos(a) * r, Math.sin(a) * r, r]);
  for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, z = Z[i], own = size(z); let R = TO[P[i * 3]], Gn = TO[P[i * 3 + 1]], B = TO[P[i * 3 + 2]], n = 1, moved = false;
    for (const [dx, dy, r] of S) {
      const u = Math.round(x + dx), v = Math.round(y + dy); if (u < 0 || v < 0 || u >= w || v >= h) continue;
      const j = v * w + u; let s = size(Z[j]); if (Z[j] < z && s > own * 2) s = own * 2; let m = (s - r + 0.5); m = m <= 0 ? 0 : m >= 1 ? 1 : m * m * (3 - 2 * m);
      if (m === 0) { R += R / n; Gn += Gn / n; B += B / n } else { moved = true; const k = j * 3; R += R / n * (1 - m) + TO[P[k]] * m; Gn += Gn / n * (1 - m) + TO[P[k + 1]] * m; B += B / n * (1 - m) + TO[P[k + 2]] * m } n++;
    }
    if (!moved) { O[i * 3] = P[i * 3]; O[i * 3 + 1] = P[i * 3 + 1]; O[i * 3 + 2] = P[i * 3 + 2] } else { O[i * 3] = back(R / n); O[i * 3 + 1] = back(Gn / n); O[i * 3 + 2] = back(B / n) }
  }
}
const share = a => { const s = new SharedArrayBuffer(a.byteLength); new Uint8Array(s).set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); return s };
// the same few helpers work on every frame; each takes a band of rows, then the next one that is waiting
let crew = null; const HELPERS = Math.max(1, Math.min(8, os.cpus().length - 2)), kept = new WeakMap(), once = a => { if (!kept.has(a)) kept.set(a, share(a)); return kept.get(a) };
export async function gather({ w, h, px }, D, { focus, max, range }) {
  const out = new SharedArrayBuffer(w * h * 3), job = { focus, max, range, w, h, px: once(px), D: once(D), out };
  if (w * h < 60000 || HELPERS === 1) { rows({ ...job, y0: 0, y1: h }); return new Uint8Array(out) }
  crew ??= Array.from({ length: HELPERS }, () => new Worker(fileURLToPath(import.meta.url), { workerData: { lens: true } })); const bands = HELPERS * 3; let next = 0;
  await Promise.all(crew.map(t => new Promise((ok, no) => { const give = () => { if (next >= bands) { t.off('message', give); t.off('error', no); t.off('exit', gone); return ok() } const k = next++; t.postMessage({ ...job, y0: Math.floor(h * k / bands), y1: Math.floor(h * (k + 1) / bands) }) }, gone = () => no(Error('a helper stopped in the middle of a frame: run it again')); t.on('message', give); t.on('error', no); t.on('exit', gone); give() })));
  return new Uint8Array(out);
}
const rest = async () => { const c = crew; crew = null; if (c) await Promise.all(c.map(t => t.terminate())) };
// a cut-out's alpha -> distances: the subject 1, the back 0, the ground rising to the subject's feet from where it begins
export function cutDepth(alpha, w, h, floor) {
  let feet = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (alpha[y * w + x] > 128) feet = y;
  const D = new Float32Array(w * h), top = floor === undefined ? h : floor * h; for (let y = 0; y < h; y++) { const g = y <= top ? 0 : Math.min(1, (y - top) / Math.max(1, feet - top)); for (let x = 0; x < w; x++) D[y * w + x] = Math.max(g, alpha[y * w + x] > 96 ? 1 : 0) } return D;
}
// the distance at a named spot: the middle one of a small patch, so one noisy dot does not decide
export function depthAt(D, w, h, [u, v]) { const x = Math.round(u * (w - 1)), y = Math.round(v * (h - 1)), r = Math.max(1, w / 200 | 0), a = []; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < w && Y < h) a.push(D[Y * w + X]) } a.sort((p, q) => p - q); return a[a.length >> 1] }
// the picture as ffmpeg decodes it, with its size from the same reading: a phone photo is stored lying down and turned on the way in, so ffprobe's size is not it
const photo = f => { const r = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-frames:v', '1', '-pix_fmt', 'rgb24', '-c:v', 'ppm', '-f', 'image2pipe', '-'], { maxBuffer: 1 << 30 }); if (r.error) throw Error('ffmpeg is needed (guides/tools/ffmpeg.md)'); const m = /^P6\s(\d+)\s(\d+)\s255\s/.exec(r.stdout.subarray(0, 40).toString('latin1')); if (r.status || !m) throw Error(`${path.basename(f)} is not a picture ffmpeg can read: ${String(r.stderr).trim().split('\n').pop()}`); return { w: +m[1], h: +m[2], px: new Uint8Array(r.stdout.subarray(m[0].length)) } };
const raw = (f, fmt, w, h) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-frames:v', '1', '-vf', `${fmt === 'alpha' ? 'format=rgba,alphaextract,' : ''}scale=${w}:${h}:flags=bilinear,format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 1 << 30 }); if (r.error) throw Error('ffmpeg is needed (guides/tools/ffmpeg.md)'); if (r.status) throw Error(`could not read ${path.basename(f)}: ${String(r.stderr).trim().split('\n').pop()}`); return new Uint8Array(r.stdout) };
const spot = (s, k) => { const p = String(s ?? '').split(',').map(Number); if (p.length !== 2 || p.some(v => !(v >= 0 && v <= 1))) throw Error(`--${k} is a spot as shares of the picture, e.g. 0.5,0.4`); return p };

async function work(cmd, f, o) {
  const pct = o.blur === undefined ? 1.6 : +o.blur, range = o.range === undefined ? 0.05 : +o.range; if (!(pct > 0 && pct <= 5)) throw Error('--blur is a % of the width, over 0 and up to 5'); if (!(range >= 0 && range < 0.5)) throw Error('--range is how deep the sharp part is, 0 to 0.5 of the depth picture');
  const P = photo(f), { w, h } = P; let D, focus = 1;
  if (o.cut) { const a = raw(o.cut, 'alpha', w, h); const n = a.reduce((s, v) => s + (v > 128), 0) / a.length; if (n < 0.005 || n > 0.97) throw Error(`${path.basename(o.cut)} has no cut-out in it (${(n * 100).toFixed(0)} % of it is solid): it must be the same picture with a clear background (cutout.mjs)`); D = cutDepth(a, w, h, o.floor === undefined ? undefined : +o.floor) }
  else { const g = raw(o.depth, 'gray', w, h); let lo = 255, hi = 0; for (const v of g) { if (v < lo) lo = v; if (v > hi) hi = v } if (hi - lo < 12) throw Error(`${path.basename(o.depth)} is all one grey: there is no distance in it`); D = Float32Array.from(g, v => (o.near === 'black' ? hi - v : v - lo) / (hi - lo)); focus = depthAt(D, w, h, spot(o.at, 'at')) }
  const max = pct / 100 * w;
  if (cmd === 'blur') {
    const out = o.out || f.replace(/\.\w+$/, '') + '-focus.png', r = await gather(P, D, { focus, max, range }), z = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${w}x${h}`, '-i', '-', '-frames:v', '1', out], { input: r }); if (z.status) throw Error('ffmpeg could not write ' + out);
    let kept = 0; for (let i = 0; i < w * h; i++) if (Math.abs(D[i] - focus) <= range) kept++; kept /= w * h; console.log(`Wrote ${out}: sharp at distance ${focus.toFixed(2)} (${(kept * 100).toFixed(0)} % of the picture), up to ${max.toFixed(0)} px soft. Look at hair and edges at full size.`); if (kept > 0.9) console.log('Nearly all of it is in focus: a smaller --range, or another spot.'); return;
  }
  if (o.cut) throw Error('A pull needs --depth: a cut-out knows only two distances'); const B = depthAt(D, w, h, spot(o.to, 'to')), secs = +(o.seconds || 3), fps = +(o.fps || 24), hold = +(o.hold ?? 0.6), n = Math.round(secs * fps), out = o.out || f.replace(/\.\w+$/, '') + '-pull.mp4'; if (Math.abs(B - focus) < 0.08) throw Error(`Both spots are at the same distance (${focus.toFixed(2)} and ${B.toFixed(2)}), so nothing would move`); if (!(secs > 2 * hold)) throw Error('--seconds must be longer than the two holds');
  const enc = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${w}x${h}`, '-r', String(fps), '-i', '-', '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', out], { stdio: ['pipe', 'inherit', 'inherit'] }), end = new Promise(ok => enc.on('close', ok)); let lastF = null, frame = null; const began = Date.now();
  for (let i = 0; i < n; i++) { const t = Math.max(0, Math.min(1, (i / fps - hold) / (secs - 2 * hold))), F = focus + (B - focus) * ease(t); if (F !== lastF) { frame = await gather(P, D, { focus: F, max, range }); lastF = F } if (!enc.stdin.write(frame)) await new Promise(ok => enc.stdin.once('drain', ok)); if (i && i % fps === 0) console.log(`${i} of ${n} frames, ${((Date.now() - began) / 1000 / i).toFixed(1)} s each`) }
  enc.stdin.end(); if (await end) throw Error('ffmpeg could not write ' + out); console.log(`Wrote ${out}: ${secs} s, the focus goes from distance ${focus.toFixed(2)} to ${B.toFixed(2)}.`);
}

async function selfTest() {
  let bad = 0; const T = (c, m) => { if (!c) { bad++; console.error('FAIL focus: ' + m) } };
  // a red square near, in front of a far black and white fence
  const W = 160, H = 120, px = new Uint8Array(W * H * 3), D = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, near = x > 50 && x < 110 && y > 30 && y < 90; D[i] = near ? 0.9 : 0.1; px.set(near ? [220, 20, 20] : (x >> 3) % 2 ? [230, 230, 230] : [20, 20, 20], i * 3) }
  const P = { w: W, h: H, px }, at = (o, x, y) => [...o.subarray((y * W + x) * 3, (y * W + x) * 3 + 3)], spread = (o, y) => { let lo = 255, hi = 0; for (let x = 8; x < 42; x++) { const v = o[(y * W + x) * 3 + 1]; lo = Math.min(lo, v); hi = Math.max(hi, v) } return hi - lo };
  const a = await gather(P, D, { focus: 0.9, max: 9, range: 0.05 }); T(at(a, 80, 60).join() === '220,20,20' && at(a, 52, 60)[0] > 200 && at(a, 52, 60)[1] < 40, 'the near square stays sharp to its edge: ' + at(a, 52, 60)); T(spread(a, 60) < 130 && spread(px, 60) === 210, 'the fence behind goes soft: ' + spread(a, 60));
  const by = at(a, 47, 60); T(by[0] - by[1] < 40, 'planted fault: a plain blur would bleed the square red into the fence beside it; here it does not: ' + by);
  const b = await gather(P, D, { focus: 0.1, max: 9, range: 0.05 }); T(spread(b, 10) > 200, 'focused far, the fence is sharp: ' + spread(b, 10)); { const e = at(b, 47, 60), was = at(px, 47, 60); T(e[0] - e[1] > 25, 'and the near square spreads softly over it: ' + e + ' was ' + was) }
  T((await gather(P, D, { focus: 0.9, max: 0.4, range: 0.05 })).every((v, i) => v === px[i]), 'no blur asked, nothing changed');
  // a small bright lamp becomes a disc, not a dim smear
  const dark = new Uint8Array(W * H * 3).fill(8); for (let y = 58; y < 62; y++) for (let x = 78; x < 82; x++) dark.set([255, 240, 200], (y * W + x) * 3); const l = await gather({ w: W, h: H, px: dark }, new Float32Array(W * H).fill(0.1), { focus: 0.9, max: 8, range: 0.05 }), on = [...Array(W).keys()].filter(x => l[(60 * W + x) * 3] > 40).length; T(on >= 11, 'a lamp out of focus is a disc about as wide as the blur: ' + on);
  const f = cutDepth(new Uint8Array(100 * 100).map((_, i) => { const x = i % 100, y = i / 100 | 0; return x > 40 && x < 60 && y > 20 && y < 90 ? 255 : 0 }), 100, 100, 0.6); T(f[50 * 100 + 50] === 1 && f[10 * 100 + 5] === 0 && f[89 * 100 + 5] > 0.85 && f[65 * 100 + 5] < 0.4, 'the ground comes forward to the feet: ' + [f[89 * 100 + 5], f[65 * 100 + 5]]);
  const big = { w: 400, h: 300, px: new Uint8Array(400 * 300 * 3).map((_, i) => i % 251) }, bd = new Float32Array(400 * 300).map((_, i) => (i % 400) / 400); const g1 = await gather(big, bd, { focus: 0.2, max: 4, range: 0.05 }), g2 = await gather(big, bd, { focus: 0.2, max: 4, range: 0.05 }), g3 = await gather(big, bd, { focus: 0.8, max: 4, range: 0.05 }); T(g1.every((v, i) => v === g2[i]) && g1.some((v, i) => v !== g3[i]), 'the helpers give the same frame twice, and another one for another distance'); await rest();
  T(depthAt(D, W, H, [0.5, 0.5]) > 0.85 && depthAt(D, W, H, [0.05, 0.5]) < 0.15, 'the spot named is the distance used'); T(ease(0) === 0 && ease(1) === 1 && Math.abs(ease(0.5) - 0.5) < 1e-9, 'a pull starts and lands softly');
  // a phone photo is stored lying down with a note to turn it: 160x120 in the file, 120x160 to the eye. White floor strip at the bottom
  if (spawnSync('ffmpeg', ['-version']).status === 0) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-focus-')), p = n => path.join(tmp, n), ff = (...a) => spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { encoding: 'utf8' }), run = (...a) => spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...a], { encoding: 'utf8' });
    const size = f => String(spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout).trim();
    try {
      ff('-f', 'lavfi', '-i', 'color=c=0x204060:s=160x120,drawbox=x=130:y=0:w=30:h=120:color=white:t=fill', '-frames:v', '1', p('flat.jpg')); const j = fs.readFileSync(p('flat.jpg')), note = Buffer.from('ffe100224578696600004d4d002a00000008000101120003000000010006000000000000', 'hex'); fs.writeFileSync(p('phone.jpg'), Buffer.concat([j.subarray(0, 2), note, j.subarray(2)]));
      ff('-f', 'lavfi', '-i', 'color=c=black:s=120x160,drawbox=x=30:y=40:w=60:h=80:color=white:t=fill', '-frames:v', '1', p('depth.png')); ff('-f', 'lavfi', '-i', 'color=c=black@0:s=120x160,format=rgba,drawbox=x=30:y=40:w=60:h=80:color=red@1:t=fill:replace=1', '-frames:v', '1', p('cut.png'));
      const a = run('blur', p('phone.jpg'), '--depth', p('depth.png'), '--at', '0.5,0.5', '--out', p('a.png')), b = run('blur', p('phone.jpg'), '--cut', p('cut.png'), '--out', p('b.png')), c = run('pull', p('phone.jpg'), '--depth', p('depth.png'), '--at', '0.5,0.5', '--to', '0.05,0.05', '--seconds', '0.5', '--hold', '0.1', '--fps', '10', '--out', p('c.mp4'));
      T(size(p('phone.jpg')) === '160,120', 'the test photo is stored lying down'); for (const [n, r] of [['a.png', a], ['b.png', b], ['c.mp4', c]]) T(r.status === 0 && size(p(n)) === '120,160', `planted fault: an upright phone photo stays upright (${n}): ${size(p(n))} ${r.stderr}`);
      const o = a.status === 0 && spawnSync('ffmpeg', ['-v', 'error', '-i', p('a.png'), '-f', 'rawvideo', '-pix_fmt', 'gray', '-']).stdout; T(o && o[150 * 120 + 60] > 240 && o[10 * 120 + 60] < 90 && o[80 * 120 + 110] < 90, 'and its floor is at the bottom');
    } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
  } else console.log('focus self-test: no ffmpeg, so only the sums were tried');
  console.log(bad ? `focus self-test: ${bad} FAILED` : 'focus self-test: ok'); process.exit(bad ? 1 : 0);
}

if (!isMainThread) { if (workerData?.lens) parentPort.on('message', job => { rows(job); parentPort.postMessage('done') }) }
else if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const argv = process.argv.slice(2), o = {}, pos = [];
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[++i]; else pos.push(argv[i]);
  const [cmd, f] = pos;
  if (cmd === 'test') await selfTest();
  else if (['blur', 'pull'].includes(cmd) && f && fs.existsSync(f) && (o.depth || o.cut)) { try { await work(cmd, f, o) } finally { await rest() } }
  else { console.log('node scripts/focus.mjs blur pic.jpg --depth depth.png --at 0.5,0.4 | blur pic.jpg --cut subject.png [--floor 0.62] | pull pic.jpg --depth depth.png --at x,y --to x,y [--seconds 3] | test'); process.exit(1) }
}
