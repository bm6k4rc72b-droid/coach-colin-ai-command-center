#!/usr/bin/env node
// Living stills and matched pairs: a finished picture that moves only where it should, and two pictures that differ only by the cause.
// Free and local: plain JavaScript and ffmpeg, no video model, no credits. guides/style-kits.md ("Picture-book science Short").
//   node scripts/living.mjs make still.png --areas areas.json --out clip.mp4 [--seconds 4] [--fps 30]
//       areas.json is a list. Each area has a box, [left, top, right, bottom] as shares of the picture (0 to 1, from the top left), and a kind:
//         { "kind": "flow", "box": [0.34, 0.39, 0.57, 0.45], "flow": [-1, 0.15] }   water, lava, spray, steam: the picture inside the box
//             streams along flow ([right, down] on screen; a length of 1 travels a tenth of the box in one loop, 2 at most)
//         { "kind": "shimmer", "box": [...] }                                        still water, heat: a small wobble in place
//         { "kind": "glow", "box": [...] }                                           a hot seam, a lamp: the bright parts rise and fall, nothing shifts
//       Everything outside the boxes is the still, untouched on every frame. A box fades in over its outer eighth, so no edge shows.
//       The clip loops: its last frame leads back into its first. Hands, faces, tools and anything that changes shape stay outside every box.
//   node scripts/living.mjs pair a.png b.png
//       two shots that show a cause (before and after, with and without): the camera must be the same, so only the cause differs.
//       Exit 2 when the two are the same picture, or when under half of the picture stays put (the angle, the scale or the framing moved).
//       Made for renders from one saved camera. Two pictures drawn apart by an image model will not pass, and should not.
//   node scripts/living.mjs test
// Exit 2 on a refused areas file or a failed pair. Needs ffmpeg and ffprobe.
// Ideas (moving only marked patches of a finished picture; a matched pair for a comparison) from the 3D science shorts kit (MIT). This file is new code.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const KINDS = ['flow', 'shimmer', 'glow'];

// what is wrong with an areas list, in words; [] when it can be used
export function faults(areas) {
  if (!Array.isArray(areas) || !areas.length) return ['the areas file must be a list with at least one area'];
  const out = [];
  areas.forEach((a, i) => {
    const n = `area ${i + 1}`;
    if (!a || !KINDS.includes(a.kind)) { out.push(`${n}: kind must be one of ${KINDS.join(', ')}`); return; }
    const b = a.box;
    if (!Array.isArray(b) || b.length !== 4 || b.some(v => !Number.isFinite(v) || v < 0 || v > 1)) out.push(`${n}: box must be [left, top, right, bottom], each from 0 to 1`);
    else if (b[2] <= b[0] || b[3] <= b[1]) out.push(`${n}: box right must be past left, and bottom past top`);
    if (a.kind === 'flow') {
      const f = a.flow;
      if (!Array.isArray(f) || f.length !== 2 || f.some(v => !Number.isFinite(v))) out.push(`${n}: a flow area needs flow: [right, down], such as [-1, 0.15]`);
      else if (Math.hypot(f[0], f[1]) < 0.05) out.push(`${n}: flow has no direction (both numbers are 0)`);
      else if (Math.abs(f[0]) > 2 || Math.abs(f[1]) > 2) out.push(`${n}: flow numbers stay between -2 and 2`);
    }
  });
  return out;
}

// one frame: the still (rgb24, w by h) with each area moved for phase p (0 to 1; p and p + 1 give the same frame)
export function frameAt(still, w, h, areas, p) {
  p -= Math.floor(p); // whole loops are dropped first, so frame 0 and the frame one loop on are the same bytes
  const out = Buffer.from(still), TAU = Math.PI * 2;
  for (const a of areas) {
    const x0 = Math.floor(a.box[0] * w), y0 = Math.floor(a.box[1] * h), x1 = Math.max(x0 + 1, Math.ceil(a.box[2] * w)), y1 = Math.max(y0 + 1, Math.ceil(a.box[3] * h));
    const bw = x1 - x0, bh = y1 - y0, fade = Math.max(1, Math.min(bw, bh) / 8);
    // the still's colour at a point, kept inside the box so nothing from outside is pulled in
    const at = (x, y, c) => {
      x = Math.min(x1 - 1, Math.max(x0, x)); y = Math.min(y1 - 1, Math.max(y0, y));
      const xa = Math.floor(x), ya = Math.floor(y), xb = Math.min(x1 - 1, xa + 1), yb = Math.min(y1 - 1, ya + 1), fx = x - xa, fy = y - ya;
      const g = (X, Y) => still[(Y * w + X) * 3 + c];
      return (g(xa, ya) * (1 - fx) + g(xb, ya) * fx) * (1 - fy) + (g(xa, yb) * (1 - fx) + g(xb, yb) * fx) * fy;
    };
    const f1 = p - Math.floor(p), f2 = (p + 0.5) - Math.floor(p + 0.5), w1 = 1 - Math.abs(2 * f1 - 1); // two copies half a loop apart, cross-faded: no jump when one starts over
    const tx = a.kind === 'flow' ? a.flow[0] * bw / 10 : 0, ty = a.kind === 'flow' ? a.flow[1] * bh / 10 : 0;
    const amp = Math.max(1, w / 720), wave = Math.max(8, w / 45);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (y * w + x) * 3; let k = Math.min(1, Math.min(x - x0 + 1, x1 - x, y - y0 + 1, y1 - y) / fade);
      // a glow pulses only what is already bright (the seam, the lamp), so a box drawn too wide does not show as a rectangle
      if (a.kind === 'glow') k *= Math.min(1, Math.max(0, ((still[i] * 0.3 + still[i + 1] * 0.59 + still[i + 2] * 0.11) - 150) / 60));
      for (let c = 0; c < 3; c++) {
        let v;
        if (a.kind === 'flow') v = at(x - tx * (f1 - 0.5), y - ty * (f1 - 0.5), c) * w1 + at(x - tx * (f2 - 0.5), y - ty * (f2 - 0.5), c) * (1 - w1);
        else if (a.kind === 'shimmer') v = at(x + amp * Math.sin(TAU * (p + y / wave)), y + amp * Math.cos(TAU * (p + x / wave)), c);
        else v = still[i + c] * (1 + 0.12 * Math.sin(TAU * p));
        out[i + c] = Math.max(0, Math.min(255, Math.round(still[i + c] * (1 - k) + v * k)));
      }
    }
  }
  return out;
}

const sizeOf = file => { const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file], { encoding: 'utf8' }); const [w, h] = (r.stdout || '').trim().split(',').map(Number); if (!(w > 0 && h > 0)) throw new Error('Could not read the size of ' + file + '. Is it a picture?'); return { w, h }; };
const pixels = (file, w, h, fmt) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-frames:v', '1', '-vf', `scale=${w}:${h}:flags=area`, '-pix_fmt', fmt, '-f', 'rawvideo', '-'], { maxBuffer: 1 << 30 }); if (r.status !== 0 || !r.stdout.length) throw new Error('ffmpeg could not read ' + file); return r.stdout; };

export async function make(stillFile, areas, out, { seconds = 4, fps = 30 } = {}) {
  const { w, h } = sizeOf(stillFile), still = pixels(stillFile, w, h, 'rgb24'), n = Math.max(2, Math.round(seconds * fps));
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${w}x${h}`, '-r', String(fps), '-i', '-', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const closed = new Promise((res, rej) => { ff.on('close', c => c === 0 ? res() : rej(new Error('ffmpeg could not write ' + out))); ff.on('error', rej); });
  for (let i = 0; i < n; i++) if (!ff.stdin.write(frameAt(still, w, h, areas, i / n))) await new Promise(r => ff.stdin.once('drain', r));
  ff.stdin.end(); await closed;
  return { w, h, frames: n };
}

// two shots of one cause: how much of the picture stays put, how much changed, and where the rest went
export function pairOf(a, b, W = 180, H = 320) {
  const B = 12, R = 4; let textured = 0, fixed = 0, changed = 0; const moved = [];
  for (let by = R; by + B + R <= H; by += B) for (let bx = R; bx + B + R <= W; bx += B) {
    let mean = 0, tex = 0, zero = 0;
    for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) { const i = (by + y) * W + bx + x; mean += a[i]; zero += Math.abs(a[i] - b[i]); }
    mean /= B * B; zero /= B * B;
    for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) tex += Math.abs(a[(by + y) * W + bx + x] - mean);
    if (zero > 6) changed++;
    if (tex / (B * B) <= 3) continue; // a flat block says nothing about where the camera is
    textured++;
    if (zero <= 4) { fixed++; continue; }
    let best = Infinity, sx = 0, sy = 0;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      let s = 0;
      for (let y = 0; y < B && s <= best; y++) for (let x = 0; x < B; x++) s += Math.abs(a[(by + y) * W + bx + x] - b[(by + y + dy) * W + bx + x + dx]);
      if (s < best) { best = s; sx = dx; sy = dy; }
    }
    if (best / (B * B) <= 4 && (sx || sy)) moved.push([sx, sy]);
  }
  const blocks = Math.floor((H - 2 * R) / B) * Math.floor((W - 2 * R) / B), mid = k => { const v = moved.map(m => m[k]).sort((p, q) => p - q); return v.length ? v[v.length >> 1] : 0; };
  return { textured, fixed: textured ? fixed / textured : 0, changed: changed / blocks, slid: textured ? moved.length / textured : 0, shift: [mid(0) / W, mid(1) / H] };
}
export function pairVerdict(r) {
  const pc = v => (100 * v).toFixed(0) + ' %';
  if (r.textured < 12) return { ok: false, line: 'PAIR FAIL  too little detail in the first picture to tell where the camera is (a plain backdrop): add something fixed to the set, or check the pair by eye' };
  if (r.changed === 0) return { ok: false, line: 'PAIR FAIL  the two pictures are the same: nothing shows the cause' };
  if (r.fixed < 0.5) return { ok: false, line: `PAIR FAIL  only ${pc(r.fixed)} of the picture stays put (it needs half). ` + (r.slid > 0.3 ? `The set sits about ${pc(Math.abs(r.shift[0]))} of the width to the ${r.shift[0] > 0 ? 'right' : 'left'} and ${pc(Math.abs(r.shift[1]))} of the height ${r.shift[1] > 0 ? 'down' : 'up'} in the second: the framing moved.` : 'No steady shift explains it: the angle, the scale or the light changed.') + ' Render both from one saved camera and change only the cause.' };
  return { ok: true, line: `PAIR PASS  ${pc(r.fixed)} of the picture stays put and ${pc(r.changed)} of it changed. Not judged: whether what changed is the cause the line names.` };
}

async function selfTest() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'living-')), me = fileURLToPath(import.meta.url), bad = [], ok = (c, t) => { if (!c) bad.push(t); };
  const ff = (...args) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { encoding: 'utf8' }); if (r.status !== 0) { console.error('living self-test: ffmpeg failed\n' + r.stderr); process.exit(1); } };
  const cli = (...args) => spawnSync(process.execPath, [me, ...args], { encoding: 'utf8' });
  const P = n => path.join(tmp, n), waves = "nullsrc=size=360x640,geq=lum='128+50*sin(X/23)+45*sin(Y/17)+40*sin((X+2*Y)/31)+35*sin((3*X-Y)/41)':cb=128:cr=128";
  ff('-f', 'lavfi', '-i', waves, '-frames:v', '1', P('a.png'));
  // ---- a living still ----
  const w = 360, h = 640, still = pixels(P('a.png'), w, h, 'rgb24'), box = [0.2, 0.3, 0.6, 0.5], areas = [{ kind: 'flow', box, flow: [1, 0] }];
  const inside = (f, g) => { let d = 0, n = 0; for (let y = 0.35 * h | 0; y < 0.45 * h; y++) for (let x = 0.3 * w | 0; x < 0.5 * w; x++) { d += Math.abs(f[(y * w + x) * 3] - g[(y * w + x) * 3]); n++; } return d / n; };
  const outside = (f, g) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((x < Math.floor(box[0] * w) || x >= Math.ceil(box[2] * w) || y < Math.floor(box[1] * h) || y >= Math.ceil(box[3] * h)) && [0, 1, 2].some(c => f[(y * w + x) * 3 + c] !== g[(y * w + x) * 3 + c])) return false; return true; };
  const f0 = frameAt(still, w, h, areas, 0), fq = frameAt(still, w, h, areas, 0.25);
  ok(inside(f0, fq) > 2, 'flow: the picture inside the box moves between two moments');
  ok(outside(f0, still) && outside(fq, still), 'flow: every pixel outside the box is the still, byte for byte');
  ok(f0.equals(frameAt(still, w, h, areas, 1)), 'flow: the loop closes (the frame after the last is the first)');
  { let jump = 0; for (let i = 0; i < 30; i++) jump = Math.max(jump, inside(frameAt(still, w, h, areas, i / 30), frameAt(still, w, h, areas, (i + 1) / 30))); ok(jump < inside(f0, fq), 'flow: no frame jumps (each step is smaller than a quarter loop)'); }
  for (const kind of ['shimmer', 'glow']) { const ar = [{ kind, box }], g0 = frameAt(still, w, h, ar, 0), g1 = frameAt(still, w, h, ar, 0.25); ok(inside(g0, g1) > 0.5 && outside(g1, still) && g0.equals(frameAt(still, w, h, ar, 1)), kind + ': moves inside, still outside, loop closes'); }
  { const dim = Buffer.alloc(w * h * 3, 90), ar = [{ kind: 'glow', box }]; ok(frameAt(dim, w, h, ar, 0.25).equals(dim), 'glow: a box over a dim, flat patch changes nothing (no rectangle shows)'); }
  ok(faults(areas).length === 0, 'a good areas list has no faults');
  ok(/from 0 to 1/.test(faults([{ kind: 'flow', box: [0.2, 0.3, 1.6, 0.5], flow: [1, 0] }]).join()), 'a box past the picture is refused');
  ok(/needs flow/.test(faults([{ kind: 'flow', box }]).join()), 'a flow area with no direction given is refused');
  ok(/kind must be/.test(faults([{ kind: 'lava', box }]).join()), 'an unknown kind is refused, with the kinds named');
  fs.writeFileSync(P('areas.json'), JSON.stringify(areas)); fs.writeFileSync(P('bad.json'), JSON.stringify([{ kind: 'flow', box }]));
  const m = cli('make', P('a.png'), '--areas', P('areas.json'), '--out', P('clip.mp4'), '--seconds', '1');
  const probe = spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames,width,height', '-of', 'csv=p=0', P('clip.mp4')], { encoding: 'utf8' }).stdout.trim();
  ok(m.status === 0 && probe === '360,640,30', 'make writes a clip of the still\'s size and the asked length (got "' + probe + '", exit ' + m.status + ')');
  if (fs.existsSync(P('clip.mp4'))) { // the written clip, not only the frames in memory: still outside the box, moving inside
    const raw = spawnSync('ffmpeg', ['-v', 'error', '-i', P('clip.mp4'), '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 30 }).stdout, fr = i => raw.subarray(i * w * h * 3, (i + 1) * w * h * 3);
    let edge = 0, n = 0; for (let y = 0; y < 0.2 * h; y++) for (let x = 0; x < w; x++) { edge += Math.abs(fr(0)[(y * w + x) * 3] - fr(8)[(y * w + x) * 3]); n++; }
    ok(raw.length === 30 * w * h * 3 && edge / n < 1 && inside(fr(0), fr(8)) > 2, 'the written clip is still above the box and moving inside it');
  }
  const mb = cli('make', P('a.png'), '--areas', P('bad.json'), '--out', P('no.mp4'));
  ok(mb.status === 2 && /needs flow/.test(mb.stdout + mb.stderr) && !fs.existsSync(P('no.mp4')), 'make refuses a bad areas file and writes nothing');
  // ---- a matched pair ----
  ff('-i', P('a.png'), '-f', 'lavfi', '-i', 'color=c=white:size=120x160', '-filter_complex', '[0][1]overlay=x=120:y=240', '-frames:v', '1', P('cause.png'));
  ff('-f', 'lavfi', '-i', waves.replace('360x640', '380x640'), '-vf', 'crop=360:640:6:0', '-frames:v', '1', P('shift.png'));
  ff('-i', P('a.png'), '-vf', 'crop=300:534:30:53,scale=360:640', '-frames:v', '1', P('zoom.png'));
  ff('-f', 'lavfi', '-i', 'color=c=gray:size=360x640', '-frames:v', '1', P('flat.png'));
  const pair = (x, y) => cli('pair', P(x), P(y)), p1 = pair('a.png', 'cause.png'), p2 = pair('a.png', 'a.png'), p3 = pair('a.png', 'shift.png'), p4 = pair('a.png', 'zoom.png'), p5 = pair('flat.png', 'cause.png');
  ok(p1.status === 0 && /PAIR PASS/.test(p1.stdout) && /Not judged/.test(p1.stdout), 'pair: same camera, one thing added passes, and says what it did not judge');
  ok(p2.status === 2 && /the same/.test(p2.stdout), 'pair: the same picture twice fails');
  ok(p3.status === 2 && /framing moved/.test(p3.stdout) && /to the left/.test(p3.stdout), 'pair: a camera slid sideways fails, and says which way the set went');
  ok(p4.status === 2 && /PAIR FAIL/.test(p4.stdout), 'pair: a closer second shot fails');
  ok(p5.status === 2 && /too little detail/.test(p5.stdout), 'pair: a plain backdrop is not passed on a guess');
  fs.rmSync(tmp, { recursive: true, force: true });
  if (bad.length) { console.log(`living self-test: FAILED (${bad.length})\n` + bad.join('\n')); process.exit(1); }
  console.log('living self-test: ok (flow, shimmer and glow move only inside their box and loop; bad areas refused; a written clip; five pairs)'); process.exit(0);
}

const main = !!process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b); } catch { return path.resolve(a) === b; } })(process.argv[1], fileURLToPath(import.meta.url));
if (main) {
  const argv = process.argv.slice(2), o = {}, pos = [];
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
  const usage = () => { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//   ') || l.startsWith('//       ')).map(l => l.slice(3)).join('\n')); process.exit(1); };
  if (pos[0] === 'test') await selfTest();
  else if (pos[0] === 'make') {
    if (!pos[1] || !fs.existsSync(pos[1]) || typeof o.areas !== 'string' || !fs.existsSync(o.areas) || typeof o.out !== 'string') usage();
    let areas; try { areas = JSON.parse(fs.readFileSync(o.areas, 'utf8')); } catch { areas = null; }
    const bad = faults(areas);
    if (bad.length) { console.log('Not made: ' + bad.join('; ') + '.'); process.exit(2); }
    const r = await make(pos[1], areas, o.out, { seconds: +(o.seconds || 4), fps: +(o.fps || 30) });
    console.log(`Made ${o.out}: ${r.frames} frames, ${r.w}x${r.h}, ${areas.length} moving area${areas.length === 1 ? '' : 's'}; the rest is the still. Watch its start, middle and end before it goes in the edit: a box that touches a hand, a face or a wall edge shows there.`);
  } else if (pos[0] === 'pair') {
    if (!pos[1] || !pos[2] || !fs.existsSync(pos[1]) || !fs.existsSync(pos[2])) usage();
    const sa = sizeOf(pos[1]), sb = sizeOf(pos[2]);
    if (Math.abs(sa.w / sa.h - sb.w / sb.h) > 0.01) { console.log(`PAIR FAIL  the two pictures have different shapes (${sa.w}x${sa.h} and ${sb.w}x${sb.h})`); process.exit(2); }
    const v = pairVerdict(pairOf(pixels(pos[1], 180, 320, 'gray'), pixels(pos[2], 180, 320, 'gray')));
    console.log(v.line); process.exit(v.ok ? 0 : 2);
  } else usage();
}
