// popin.mjs: an object that appears (or vanishes) in one frame and STAYS, inside a shot, while the camera moves smoothly.
//   node scripts/popin.mjs film.mp4 [--planned film.planned.json] [--json out.json]
// BLINK (frames.mjs) catches a patch that changes for one frame and comes back; this catches the step that does not come back:
// a set piece switched on mid-shot, a prop popping in, a shadow snapping on. Ramayana Part 1, 2026-12-10: a dark red block
// appeared behind the bow at 31.47 s and stayed for the rest of the shot; every other check passed and the maker saw it at once.
// A patch (16 x 28 grid) is flagged when its change across one frame is over 7 levels and over 4 times its own typical change
// in the 6 frames before and after, the frame as a whole changes under 30 % as much (not a cut), and the patch stays at its new
// value (the 6 frames after are closer to the new frame than to the old). A planned moment with a reason is skipped. Exit 2 on a flag.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
const a = process.argv.slice(2), opt = k => { const i = a.indexOf('--' + k); return i >= 0 ? a[i + 1] : null; }, f = a.find(x => !x.startsWith('--') && a[a.indexOf(x) - 1]?.startsWith('--') !== true);
if (!f) { console.log('usage: node popin.mjs film.mp4 [--planned film.planned.json] [--json out.json]'); process.exit(1); }
const pr = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout.trim().split('/');
const fps = +pr[0] / (+pr[1] || 1), GX = 16, GY = 28, W = GX * 8, H = GY * 8;
const r = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-vf', `scale=${W}:${H}:flags=area,format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 2 ** 31 });
const B = r.stdout, n = Math.floor(B.length / (W * H));
const P = new Float32Array(n * GX * GY);
for (let i = 0; i < n; i++) for (let gy = 0; gy < GY; gy++) for (let gx = 0; gx < GX; gx++) { let s = 0; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) s += B[i * W * H + (gy * 8 + y) * W + gx * 8 + x]; P[(i * GY + gy) * GX + gx] = s / 64; }
const p = (i, k) => P[i * GX * GY + k], K = GX * GY;
const D = new Float32Array(n); for (let i = 1; i < n; i++) { let s = 0; for (let k = 0; k < K; k++) s += Math.abs(p(i, k) - p(i - 1, k)); D[i] = s / K; }
const pj = opt('planned') && fs.existsSync(opt('planned')) ? JSON.parse(fs.readFileSync(opt('planned'), 'utf8').replace(/^﻿/, '')) : [];
// a caption's window excuses only the caption band (rows 17-24 of 28 on a vertical film), never the picture above it: on Ramayana
// Part 1 the block popped in 0.05 s after a caption change and the whole-frame excuse hid it
const pt = pj.flatMap(q => !q || typeof q !== 'object' || !String(q.why || '').trim() ? [] : (q.from != null ? [[+q.from, +q.to]] : [[+q.t - .1, +q.t + .1]]).map(w => [...w, /caption/i.test(q.why)]));
const CAPROW = r_ => r_ >= 17 && r_ <= 24;
const flags = [];
for (let i = 7; i < n - 7; i++) {
  const t = i / fps, here = pt.filter(([x, y]) => t >= x - .05 && t <= y + .05); if (here.some(w => !w[2])) continue; const capOnly = here.length > 0;
  const big = []; let med = [];
  for (let k = 0; k < K; k++) med.push(Math.abs(p(i, k) - p(i - 1, k))); med.sort((x, y) => x - y); const fm = med[K >> 1];
  for (let k = 0; k < K; k++) {
    if (capOnly && CAPROW(Math.floor(k / GX))) continue; const d = Math.abs(p(i, k) - p(i - 1, k)); if (d < 7 || d < 6 * (fm + .5)) continue;
    let typ = 0; for (let j = i - 6; j <= i + 6; j++) if (j !== i) typ += Math.abs(p(j, k) - p(j - 1, k)); typ /= 12;
    if (d < 4 * (typ + .3)) continue;
    let stay = 0; for (let j = i + 1; j <= i + 6; j++) if (Math.abs(p(j, k) - p(i, k)) < Math.abs(p(j, k) - p(i - 1, k))) stay++;
    if (stay >= 5) big.push(k);
  }
  if (big.length && D[i] < 0.3 * Math.max(...big.map(k => Math.abs(p(i, k) - p(i - 1, k))))) {
    flags.push({ t: +t.toFixed(2), frame: i, patches: big.length, where: big.slice(0, 4).map(k => `x${k % GX} y${Math.floor(k / GX)}`).join(' ') });
    i += 6;
  }
}
for (const g of flags) console.log(`POP-IN  ${g.t.toFixed(2)} s (frame ${g.frame}): ${g.patches} patch(es) change in one frame and stay (${g.where}, grid ${GX}x${GY})`);
console.log(`${n} frames, POPIN ${flags.length ? 'FAIL ' + flags.length : 'PASS'}`);
if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify(flags, null, 1));
process.exit(flags.length ? 2 : 0);
