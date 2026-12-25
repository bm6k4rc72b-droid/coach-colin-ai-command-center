#!/usr/bin/env node
// Look only at what changed: a new cut beside the one that was already looked at, four frames a second, small but sharp
// enough that one changed digit in a caption counts. The parts that are the same pictures (also when they moved in time) are named and left out; the parts that are new go on one sheet. A second round of
// review then costs the pictures that changed, not the whole film again.
//   node scripts/changed.mjs <new film> --old <film already looked at | its .seen file> [--sheet changed.jpg] [--json out.json]
//   node scripts/changed.mjs mark <film> [--out <name>.seen]     what this version looked like, kept small, so the old film itself can go
//   node scripts/changed.mjs test
// The watchdog marks every cut it gives a verdict on and runs this by itself at the next review (watchdog/<stage>-changed.jpg).
// It saves looks, not checks: every measured check still runs on every frame, and the last look before delivery is the whole film.
// Exit 0: nothing changed. Exit 2: changed parts. Ideas only, our own code: putervision/vision-memory-mcp (licence unclear), frames already seen
// are not looked at again.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { label } from './drawtext.mjs';

const FPS = 4, SIDE = 270, G = 30, NOISE = 9; // a patch's average colour may move this much (0 to 255) between two encodes of one picture
const FINE = 26; // and any spot 3 x 3 in the small picture (12 x 12 in a 1080 film) this much. Measured on two real films: 14 at most in a rougher encode, 21 in one made again at 720, 160 for one digit
const need = r => { if (r.error) throw Error('ffmpeg is not installed, so the films cannot be compared'); return r };
// the film small, four frames a second: 270 on its short side, so one digit of a caption is still there, white on yellow too. Light and both colour planes of each
// frame, read from a file when they are needed (a long film would not fit in memory), beside the average colours of G x G patches (a fast first look).
// A .seen file is this small film itself, so it is read the same way
export function seen(film) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'seen ')), raw = path.join(dir, 'f.y4m'); let fd = null; const close = () => { if (fd !== null) fs.closeSync(fd); fd = null; fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) };
  try {
    const r = need(spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', film, '-an', '-vf', small, '-pix_fmt', 'yuv444p', '-f', 'yuv4mpegpipe', raw], { encoding: 'utf8' })); if (r.status || !fs.existsSync(raw)) throw Error(`This film could not be read: ${film}`);
    fd = fs.openSync(raw, 'r'); const h = Buffer.alloc(200); fs.readSync(fd, h, 0, 200, 0); const line = h.toString('latin1').split('\n')[0], W = +/ W(\d+)/.exec(line)?.[1], H = +/ H(\d+)/.exec(line)?.[1]; if (!W || !H) throw Error(`This film could not be read: ${film}`);
    const area = W * H, size = area * 3, step = size + 6, head = line.length + 1, n = Math.floor((fs.fstatSync(fd).size - head) / step); if (!n) throw Error(`This film could not be read: ${film}`); // each frame starts with the word FRAME and a line end
    const planes = [[0, W, H], [area, W, H], [area * 2, W, H]], cache = new Map();
    const frame = i => { let b = cache.get(i); if (!b) { b = Buffer.alloc(size); fs.readSync(fd, b, 0, size, head + i * step + 6); cache.set(i, b); if (cache.size > 12) cache.delete(cache.keys().next().value) } return b };
    const CELL = G * G * 3, data = new Uint8Array(n * CELL), light = [];
    for (let i = 0; i < n; i++) { const b = frame(i); let all = 0; planes.forEach(([at, w, hh], k) => { const sum = new Float64Array(G * G), num = new Uint32Array(G * G); for (let y = 0; y < hh; y++) { const gy = Math.floor(y * G / hh) * G; for (let x = 0; x < w; x++) { const c = gy + Math.floor(x * G / w), v = b[at + y * w + x]; sum[c] += v; num[c]++; if (!k) all += v } } for (let c = 0; c < G * G; c++) data[i * CELL + k * G * G + c] = Math.round(sum[c] / (num[c] || 1)) }); light.push(all / area) }
    return { n, W, H, CELL, data, light, planes, frame, close };
  } catch (e) { close(); throw e }
}
const small = `fps=${FPS},scale='if(gt(iw,ih),-2,${SIDE})':'if(gt(iw,ih),${SIDE},-2)':flags=area`;
export function mark(film, out) {
  const r = need(spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', film, '-an', '-vf', small, '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv444p', '-f', 'matroska', out], { encoding: 'utf8' })); if (r.status) throw Error(`This film could not be read: ${film}`);
  const s = seen(out); s.close(); return s.n / FPS;
}
// two frames without one spot that differs: a spot is the average of 3 x 3 points, because one point alone also moves with the encoder's noise
function fine(a, b, planes) {
  for (const [at, w, h] of planes) for (let y = 0, p = at; y < h; y++) for (let x = 0; x < w; x++, p++) if (Math.abs(a[p] - b[p]) > FINE) {
    for (let cy = Math.max(1, y - 1); cy <= Math.min(h - 2, y + 1); cy++) for (let cx = Math.max(1, x - 1); cx <= Math.min(w - 2, x + 1); cx++) { let t = 0; for (let j = -1; j <= 1; j++) for (let q = at + (cy + j) * w + cx - 1, e = q + 3; q < e; q++) t += a[q] - b[q]; if (Math.abs(t) > FINE * 9) return false }
  }
  return true;
}
// each new frame's twin in the old film, or -1
export function twins(a, b) {
  if (a.W !== b.W || a.H !== b.H) return Array(a.n).fill(-1); // another shape: every picture is new
  const { CELL } = a, same = (i, j) => { if (j < 0 || j >= b.n) return false; for (let k = 0, p = i * CELL, q = j * CELL; k < CELL; k++) if (Math.abs(a.data[p + k] - b.data[q + k]) > NOISE) return false; return fine(a.frame(i), b.frame(j), a.planes) };
  const order = b.light.map((m, j) => [m, j]).sort((x, y) => x[0] - y[0]), out = []; let off = 0;
  for (let i = 0; i < a.n; i++) {
    let j = [i + off, i, i + off - 1, i + off + 1].find(x => same(i, x));
    if (j === undefined) { const m = a.light[i]; let lo = 0, hi = order.length; while (lo < hi) { const c = (lo + hi) >> 1; if (order[c][0] < m - 2) lo = c + 1; else hi = c } const near = []; for (; lo < order.length && order[lo][0] <= m + 2; lo++) near.push(order[lo][1]); near.sort((x, y) => Math.abs(x - i - off) - Math.abs(y - i - off)); j = near.find(x => same(i, x)) }
    if (j === undefined) out.push(-1); else { off = j - i; out.push(j) }
  }
  return out;
}
const spans = (n, test) => { const o = []; for (let i = 0; i < n; i++) if (test(i)) { const l = o.at(-1); if (l && i - l[1] <= 2) l[1] = i + 1; else o.push([i, i + 1]) } return o.map(([s, e]) => [s / FPS, e / FPS]) };
export function compare(neu, old) {
  const a = seen(neu); let b, t; try { b = seen(old); t = twins(a, b) } finally { a.close(); b?.close() } const used = new Set(t); let cut = 0, moved = 0; // a jump in the old film where the new one plays on: something was taken out, or put in another order
  for (let i = 1; i < t.length; i++) if (t[i] >= 0 && t[i - 1] >= 0 && Math.abs(t[i] - t[i - 1] - 1) > 2) cut++; for (let i = 0; i < t.length; i++) if (t[i] >= 0 && Math.abs(t[i] - i) > 2) moved++;
  const changed = spans(a.n, i => t[i] < 0), joins = []; for (let i = 1; i < t.length; i++) if (t[i] >= 0 && t[i - 1] >= 0 && Math.abs(t[i] - t[i - 1] - 1) > 2) joins.push(i / FPS);
  return { seconds: a.n / FPS, was: b.n / FPS, changed, joins, gone: spans(b.n, j => !used.has(j)).filter(([s, e]) => e - s >= .5), moved: moved / FPS, look: changed.reduce((s, [x, y]) => s + y - x, 0) };
}
const clock = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
export const words = c => c.changed.length || c.joins.length ? `Changed since the version already looked at: ${[...c.changed.map(([s, e]) => `${clock(s)} to ${clock(e)}`), ...c.joins.map(j => `a new cut at ${clock(j)}`)].join(', ')} (${c.look.toFixed(1)} of ${c.seconds.toFixed(1)} s).${c.moved ? ` ${c.moved.toFixed(1)} s are the same pictures at another time.` : ''}${c.gone.length ? ` Gone from the old version: ${c.gone.map(([s, e]) => `${clock(s)} to ${clock(e)}`).join(', ')}.` : ''}` : `The same pictures as the version already looked at (${c.seconds.toFixed(1)} s)${c.gone.length ? `; gone from the old version: ${c.gone.map(([s, e]) => `${clock(s)} to ${clock(e)}`).join(', ')}` : ''}.`;
// the changed parts, half a second more at each side, two frames a second, eight across
export function sheetOf(film, c, out) {
  const parts = [...c.changed, ...c.joins.map(j => [j, j])].map(([s, e]) => [Math.max(0, s - .5), Math.min(c.seconds, e + .5)]); if (!parts.length) return 0;
  const all = parts.flatMap(([s, e]) => Array.from({ length: Math.max(1, Math.ceil((e - s) * 2)) }, (_, i) => +(s + i / 2).toFixed(2))), times = [...new Set(all)].sort((x, y) => x - y), step = Math.ceil(times.length / 96), pick = times.filter((_, i) => i % step === 0);
  const f = pick.map(t => `between(t,${t},${(t + .049).toFixed(3)})`).join('+');
  const r = need(spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', film, '-an', '-vf', `fps=20,select='${f}',scale=240:-2${label(`drawtext=text='%{pts\\:hms}':x=4:y=4:fontsize=14:fontcolor=white:box=1:boxcolor=black@0.6`)},tile=8x${Math.ceil(pick.length / 8)}`, '-frames:v', '1', '-q:v', '4', out], { encoding: 'utf8' }));
  if (r.status || !fs.existsSync(out)) throw Error('The sheet could not be made: ' + (r.stderr || '').trim().split('\n').pop()); return pick.length;
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf('--' + k); return i < 0 ? null : a.splice(i, 2)[1] };
  if (a[0] === 'test') { selfTest(); process.exit(0) }
  const old = opt('old'), sheet = opt('sheet'), json = opt('json'), out = opt('out'), gone = f => { if (!f || !fs.existsSync(f)) { console.error(f ? `There is no file at ${f}` : 'Use: changed.mjs <new film> --old <film already looked at | .seen file> [--sheet changed.jpg]   or   changed.mjs mark <film>'); process.exit(1) } };
  try {
    if (a[0] === 'mark') { gone(a[1]); const o = out || a[1].replace(/\.\w+$/, '') + '.seen'; console.log(`Marked as looked at: ${mark(a[1], o).toFixed(1)} s in ${o} (${Math.round(fs.statSync(o).size / 1024)} KB)`); process.exit(0) }
    gone(a[0]); gone(old); const c = compare(a[0], old); console.log(words(c)); if (json) fs.writeFileSync(json, JSON.stringify(c, null, 1) + '\n');
    if (sheet) { const n = sheetOf(a[0], c, sheet); if (n) console.log(`Changed sheet: ${sheet} (${n} frames; a whole sheet at the same rate would hold ${Math.ceil(c.seconds * 2)})`) }
    process.exit(c.changed.length || c.joins.length ? 2 : 0);
  } catch (e) { console.error(String(e.message).replace(/\.$/, '')); process.exit(1) }
}

function selfTest() {
  const T = (c, m) => { if (!c) { console.error('FAIL changed: ' + m); process.exit(1) } }, d = fs.mkdtempSync(path.join(os.tmpdir(), 'changed ')), p = n => path.join(d, n);
  if (spawnSync('ffmpeg', ['-version']).error) { console.log('changed self-test: SKIPPED, ffmpeg is not installed'); return }
  const mk = (out, vf, crf = 20, src = 'testsrc2=s=360x640:r=25:d=8') => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', src, '-vf', vf, '-c:v', 'libx264', '-crf', String(crf), '-pix_fmt', 'yuv420p', p(out)], { encoding: 'utf8' }); T(r.status === 0, 'ffmpeg: ' + r.stderr) };
  try {
    mk('old.mp4', 'null'); mk('same.mp4', 'null', 26); T(compare(p('same.mp4'), p('old.mp4')).changed.length === 0, 'another encode of the same cut is the same: ' + JSON.stringify(compare(p('same.mp4'), p('old.mp4'))));
    mk('small.mp4', "drawbox=x=40:y=500:w=60:h=24:c=white:t=fill:enable='between(t,3,3.9)'"); const s = compare(p('small.mp4'), p('old.mp4')); T(s.changed.length === 1 && Math.abs(s.changed[0][0] - 3) <= .3 && Math.abs(s.changed[0][1] - 4) <= .3, 'one small word that changed is found, with its seconds: ' + JSON.stringify(s));
    mk('late.mp4', "select='not(between(t,2,2.999))',setpts=N/25/TB"); const l = compare(p('late.mp4'), p('old.mp4')); T(!l.changed.length && l.joins.length === 1 && Math.abs(l.joins[0] - 2) <= .3 && l.gone.length === 1 && l.moved > 4, 'a second taken out: only the join is new: ' + JSON.stringify(l));
    mark(p('old.mp4'), p('old.seen')); T(fs.statSync(p('old.seen')).size < 1500000 && JSON.stringify(compare(p('small.mp4'), p('old.seen'))) === JSON.stringify(s), 'the small mark gives the same answer as the film');
    const n = sheetOf(p('small.mp4'), s, p('s.jpg')); T(n >= 3 && n <= 6 && fs.statSync(p('s.jpg')).size > 1000, 'the sheet holds only the changed part: ' + n);
    // one digit or two swapped letters in a caption 42 px high, drawn from bars as on a pocket calculator, so no font is needed: a b c d e f g = top, upper right, lower right, bottom, lower left, upper left, middle
    const BAR = { a: [0, 0, 40, 11], b: [29, 0, 11, 38], c: [29, 32, 11, 38], d: [0, 59, 40, 11], e: [0, 32, 11, 38], f: [0, 0, 11, 38], g: [0, 30, 40, 10] }, SEG = { 0: 'abcdef', 1: 'bc', 4: 'bcfg', 6: 'acdefg', 8: 'abcdefg', 9: 'abcdfg', t: 'defg', h: 'cefg', e: 'abdefg' };
    const say = s => [...s].flatMap((c, i) => [...SEG[c]].map(k => { const [x, y, w, h] = BAR[k]; return `drawbox=x=${400 + i * 34 + Math.round(x * .6)}:y=${1300 + Math.round(y * .6)}:w=${Math.round(w * .6)}:h=${Math.round(h * .6)}:c=white:t=fill` })).join(','), BIG = 'testsrc2=s=1080x1920:r=25:d=1.5', cap = (o, s, crf) => mk(o, say(s), crf, BIG);
    cap('1940.mp4', '1940'); cap('1940b.mp4', '1940', 28); mark(p('1940.mp4'), p('1940.seen')); T(!compare(p('1940b.mp4'), p('1940.mp4')).changed.length && !compare(p('1940b.mp4'), p('1940.seen')).changed.length, 'the same caption in another encode is the same');
    for (const [was, now] of [['1940', '1948'], ['6', '8'], ['teh', 'the']]) { cap('was.mp4', was); cap('now.mp4', now); mark(p('was.mp4'), p('was.seen')); for (const o of ['was.mp4', 'was.seen']) T(compare(p('now.mp4'), p(o)).look > 1.2, `a caption changed from ${was} to ${now} is found (${o})`) }
    mk('new.mp4', 'null', 20, 'mandelbrot=s=360x640:r=25,trim=duration=3'); const w = compare(p('new.mp4'), p('old.mp4')); T(w.look > 2.4, 'another film is all new: ' + JSON.stringify(w));
  } finally { fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
  console.log('changed self-test: ok');
}
