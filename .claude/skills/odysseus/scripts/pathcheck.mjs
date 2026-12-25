// node scripts/pathcheck.mjs film.mp4 [--planned planned.json] [--from s] [--to s] [--trace]
// node scripts/pathcheck.mjs film.mp4 --source render.mp4 [--at 27.8,71.4] [--offset frames] [--span 1.5] [--planned ...]
//   Second opinion on a flag: is the fault in the picture, or did the checker misread a slow push or a light change?
//   Each final frame is compared with its own source-render frame (sub-pixel phase correlation, centre crop, full size).
//   The source window is clean and the offset drifts smoothly (no step of 0.15 px or more a frame): "checker misread", with
//   the numbers, and a line ready for the planned list. A step in the offset: a REAL SLIP made after the render (overlay,
//   grain, a re-time). The source has the flag too: fix the render. The first frame after a seek is skipped (a seek artefact).
//   --at: the flagged seconds (default: every unplanned flag of the final). --offset: source frame = final frame + offset.
//   Learned on Ramayana Part 1 (2026-12-10): flags at 27.8 s (a pan during a dusk light change) and 71.4 s (a 0.3 px push)
//   cost hours; both were the checker, proven only once every final frame was matched to its source frame.
// node scripts/pathcheck.mjs test
// The camera's path, measured to a tenth of a pixel, for the one-frame faults no sheet shows and no size-of-change check sees:
//   STOP   the camera stops for one frame in a move (a frame shown twice), even in a fast, busy shot
//   JUMP   the camera moves about double for one frame (a frame missing)
//   KICK   the camera nudges off its path for one frame (a clamp letting go, two eases meeting, a 1 px pop)
// How: per frame pair inside a shot, shift x, y and zoom are fitted by least squares on the image gradients (Lucas-Kanade,
// 240 px wide, blurred, a second pass that down-weights type and flicker), in pixels of the full frame. A smooth move changes
// speed gradually, so each frame is compared with the median of its two neighbours each side (carried on in a line at a shot's
// first and last frames, so an ease to a stop at a cut is fine). Flagged when off by more than max(0.35 px, 10 % of the speed):
// a smooth ease is off by under 0.1 px. Every shot's worst break is printed, so a pass is a number, not a look.
// Learned on the BTK Short (2026-12-09): a 1-frame hitch at 0.65 s passed frames.mjs and motioncheck.mjs; a planted repeat in a
// fast zoom and a planted 1 px kick passed motioncheck too. Exit 2 when anything unplanned is found. Needs ffmpeg and ffprobe.
import fs from 'node:fs'; import { plannedOrExit, plannedFor } from './planned.mjs'; import { spawnSync } from 'node:child_process'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath } from 'node:url'; import { spectrum, shift } from './phase.js';
const argv = process.argv.slice(2), opt = k => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : null; };
if (argv[0] === 'test') await selfTest();
if (opt('source')) sourceMode();
const src = argv[0]; if (!src || !fs.existsSync(src)) { console.error('usage: node scripts/pathcheck.mjs film.mp4 [--planned planned.json] [--trace]'); process.exit(1); }
const pr = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate', '-of', 'csv=p=0', src], { encoding: 'utf8' });
const [FW, FH, fr] = (pr.stdout || '1080,1920,30/1').trim().split(','), [fa, fb] = (fr || '30/1').split('/');
const FPS = +(opt('fps') || (+fa / (+fb || 1)) || 30), from = +(opt('from') || 0);
const pre = from ? ['-ss', String(from)] : [], len = opt('to') ? ['-t', String(+opt('to') - from)] : [];
const MW = 240, MH = Math.max(2, Math.round(MW * +FH / +FW / 2) * 2), mp = MW * MH, K = +FW / MW, cx = (MW - 1) / 2, cy = (MH - 1) / 2;
const r = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', ...pre, ...len, '-i', src, '-vf', `scale=${MW}:${MH}:flags=area,gblur=sigma=1.2,format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 2 ** 31 });
const M = r.stdout, n = Math.floor((M ? M.length : 0) / mp); if (!n) { console.error('ffmpeg could not read', src, (r.stderr || '').toString()); process.exit(1); }
const t = i => +(from + i / FPS).toFixed(2);
// change and changed area per frame; a cut is a big change over a quarter of the frame or more
const d = new Float64Array(n), area = new Float64Array(n);
for (let i = 1; i < n; i++) { let s = 0, c = 0; for (let k = 0; k < mp; k++) { const a = Math.abs(M[i * mp + k] - M[(i - 1) * mp + k]); s += a; if (a > 24) c++; } d[i] = s / mp; area[i] = c / mp; }
const cuts = [0]; for (let i = 1; i < n; i++) if (d[i] > 14 && area[i] > 0.25) cuts.push(i); cuts.push(n);
// motion from frame i-1 to i: [x, y, zoom at the frame edge], full-frame px. Gauss-Newton: frame i is sampled where the
// current guess says each pixel went, the leftover difference refines the guess, 6 rounds; so moves of several px stay exact
const bil = (o, x, y) => { const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, k = o + y0 * MW + x0;
  return (M[k] * (1 - fx) + M[k + 1] * fx) * (1 - fy) + (M[k + MW] * (1 - fx) + M[k + MW + 1] * fx) * fy; };
const fit = i => {
  const oa = (i - 1) * mp, ob = i * mp; let p = [0, 0, 0];
  for (let it = 0; it < 6; it++) {
    let A11 = 0, A12 = 0, A13 = 0, A22 = 0, A23 = 0, A33 = 0, r1 = 0, r2 = 0, r3 = 0, used = 0;
    for (let y = 3; y < MH - 3; y += 1) for (let x = 3; x < MW - 3; x += 1) {
      const X = x + p[0] + p[2] * (x - cx), Y = y + p[1] + p[2] * (y - cy);
      if (X < 1 || Y < 1 || X > MW - 2 || Y > MH - 2) continue;          // gone out of frame: no evidence
      const k = oa + y * MW + x, gx = (M[k + 1] - M[k - 1]) / 2, gy = (M[k + MW] - M[k - MW]) / 2;
      const res = bil(ob, X, Y) - M[k], gz = gx * (x - cx) + gy * (y - cy), w = it > 1 ? 1 / (1 + (res / 4) ** 2) : 1;
      A11 += w * gx * gx; A12 += w * gx * gy; A13 += w * gx * gz; A22 += w * gy * gy; A23 += w * gy * gz; A33 += w * gz * gz; r1 -= w * gx * res; r2 -= w * gy * res; r3 -= w * gz * res; used++;
    }
    const det = A11 * (A22 * A33 - A23 * A23) - A12 * (A12 * A33 - A23 * A13) + A13 * (A12 * A23 - A22 * A13); if (!det || used < mp / 4) return null;
    const q = [(r1 * (A22 * A33 - A23 * A23) - A12 * (r2 * A33 - A23 * r3) + A13 * (r2 * A23 - A22 * r3)) / det,
               (A11 * (r2 * A33 - A23 * r3) - r1 * (A12 * A33 - A23 * A13) + A13 * (A12 * r3 - r2 * A13)) / det,
               (A11 * (A22 * r3 - r2 * A23) - A12 * (A12 * r3 - r2 * A13) + r1 * (A12 * A23 - A22 * A13)) / det];
    p = p.map((v, j) => v + q[j]);
    if (Math.abs(q[0]) + Math.abs(q[1]) + Math.abs(q[2]) * cx < 0.002) break;
  }
  return [p[0] * K, p[1] * K, p[2] * cx * K];
};
const cutAt = new Set(cuts), V = new Array(n).fill(null);
for (let i = 1; i < n; i++) if (!cutAt.has(i) && d[i] < 30) V[i] = fit(i);   // a cut or a whip is not a camera path
if (argv.includes('--trace')) for (let i = 1; i < n; i++) console.log('trace', t(i), 'change', d[i].toFixed(2), V[i] ? 'x y zoom ' + V[i].map(x => x.toFixed(2)).join(' ') : cutAt.has(i) ? 'cut' : 'not measured');
const L = v => Math.hypot(...v), mid = vs => [0, 1, 2].map(j => { const s = vs.map(v => v[j]).sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; });
const flags = [], shots = [];
for (let c = 0; c + 1 < cuts.length; c++) {
  const a = cuts[c] + 1, z = cuts[c + 1] - 1, ok = j => j >= a && j <= z && V[j]; let worst = 0, last = -9;
  for (let i = a; i <= z; i++) {
    if (!V[i]) continue;
    const e = ok(i - 1) && ok(i + 1) ? mid(ok(i - 2) && ok(i + 2) ? [V[i - 2], V[i - 1], V[i + 1], V[i + 2]] : [V[i - 1], V[i + 1]])
      : ok(i - 1) && ok(i - 2) ? V[i - 1].map((x, j) => 2 * x - V[i - 2][j]) : ok(i + 1) && ok(i + 2) ? V[i + 1].map((x, j) => 2 * x - V[i + 2][j]) : null;
    if (!e) continue;
    const s = L(e), off = L(V[i].map((x, j) => x - e[j])); worst = Math.max(worst, off);
    if (off > Math.max(0.35, 0.1 * s) && i - last > 1) {
      last = i; const along = s > 0.35 ? V[i].reduce((q, x, j) => q + x * e[j], 0) / (s * s) : 1;
      flags.push({ kind: along < .4 ? 'STOP' : along > 1.6 ? 'JUMP' : 'KICK', t: t(i), off, s });
    }
  }
  if (z > a) shots.push(`${t(a)}s ${worst.toFixed(2)}`);
}
const pf = opt('planned'), planned = plannedOrExit(pf);
const isPlanned = f => !!plannedFor(planned, f.t), bad = flags.filter(f => !isPlanned(f));
console.log(`Camera path, worst one-frame break per shot (px of the full frame; flagged above 0.35 or 10 % of the speed): ${shots.join(', ')}`);
console.log(`${n} frames, ${cuts.length - 2} cuts. ${flags.length} path flags, ${bad.length} unplanned.`);
for (const f of flags) console.log(`${isPlanned(f) ? 'planned ' : ''}${f.kind}  ${f.t} s: ${f.off.toFixed(2)} px off a move of ${f.s.toFixed(2)} px a frame`);
if (bad.length) console.log('\nFix the move, never hide it with speed or a blend: find what changes course on that frame (a clamp, two eases meeting, a dropped or doubled frame) and render it again. --trace prints every frame\'s measured move.');
process.exitCode = bad.length ? 2 : 0; // not process.exit(): exiting at once with output still in a pipe can hang the process (seen nested under rigidcheck)

function probe(f) {
  const q = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate', '-of', 'csv=p=0', f], { encoding: 'utf8' });
  const [w, h, r] = (q.stdout || '').trim().split(','), [x, y] = (r || '30/1').split('/');
  if (!+w) { console.error('ffprobe could not read ' + f + ' (node scripts/doctor.mjs says if ffmpeg is installed)'); process.exit(1); }
  return { w: +w, h: +h, fps: +x / (+y || 1) };
}
function sourceMode() {
  const fin = argv[0], srcf = opt('source'), self = fileURLToPath(import.meta.url), STEP = +(opt('step') || 0.15);
  for (const f of [fin, srcf]) if (!f || !fs.existsSync(f)) { console.error('usage: node scripts/pathcheck.mjs final.mp4 --source render.mp4 [--at 27.8,71.4] [--offset frames] [--span 1.5]'); process.exit(1); }
  const P = probe(fin), S = probe(srcf), fps = +(opt('fps') || P.fps), off = Math.round(+(opt('offset') || 0)), span = +(opt('span') || 1.5);
  const pf = opt('planned'); if (pf) plannedOrExit(pf);
  let at = (opt('at') || '').split(',').map(Number).filter(Number.isFinite);
  if (!opt('at')) {
    const q = spawnSync(process.execPath, [self, fin, ...(pf ? ['--planned', pf] : [])], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'pipe'] });
    at = ((q.stdout || '').match(/^(?:STOP|JUMP|KICK)\s+[\d.]+ s/gm) || []).map(l => +l.match(/([\d.]+) s/)[1]);
    if (!at.length) { console.log(`${fin}: no unplanned path flags, nothing to compare.`); process.exit(0); }
  }
  let N = 512; while (N > Math.min(P.w, P.h)) N /= 2;
  let cropY = 0;
  const grab = (f, first, cnt, scale, cy = cropY) => spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-ss', ((first + 0.25) / fps).toFixed(4), '-i', f, '-frames:v', String(cnt),
    '-vf', `${scale ? `scale=${P.w}:${P.h},` : ''}crop=${N}:${N}:(iw-${N})/2:${cy},format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 1 << 30 }).stdout;
  let bad = 0; const lines = [];
  for (const t of at) {
    const f0 = Math.max(0, Math.round((t - span) * fps)), cnt = Math.round(2 * span * fps) + 2, s0 = f0 + off;
    if (s0 < 0) { console.log(`${t} s: the source starts after this frame (--offset ${off}).`); bad++; continue; }
    // 1. is the source itself clean here?
    const ts = t + off / fps, q = spawnSync(process.execPath, [self, srcf, '--from', String(Math.max(0, ts - span)), '--to', String(ts + span)], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'pipe'] });
    const srcFlags = +(((q.stdout || '').match(/(\d+) path flags/) || [])[1] ?? NaN);
    // 2. every final frame against its own source frame
    // the crop row where final and source agree best (captions, titles and grain sit over part of the frame), unless --crop-y
    const sc = S.w !== P.w || S.h !== P.h, rows = opt('crop-y') ? [+opt('crop-y')] : [0.15, 0.35, 0.5, 0.65, 0.85].map(r => Math.round((P.h - N) * r));
    if (rows.length > 1) { let best = -1; for (const y of rows) { const a = grab(srcf, s0 + 1, 3, sc, y), b = grab(fin, f0 + 1, 3, false, y), m = Math.min(a.length, b.length) / (N * N) | 0; let p = 0; for (let k = 1; k < m; k++) p += shift(spectrum(a, k * N * N, N), spectrum(b, k * N * N, N)).peak; if (m > 1 && p / (m - 1) > best) { best = p / (m - 1); cropY = y; } } } else cropY = rows[0];
    const A = grab(srcf, s0, cnt, sc), B = grab(fin, f0, cnt, false), n = Math.min(A.length, B.length) / (N * N) | 0;
    const D = []; for (let k = 1; k < n; k++) D.push({ f: f0 + k, ...shift(spectrum(A, k * N * N, N), spectrum(B, k * N * N, N)) }); // k = 0: the seek artefact
    if (D.length < 3) { console.log(`${t} s: could not read frames ${f0}-${f0 + cnt} of both files.`); bad++; continue; }
    // a cut inside the window starts a new shot (its offset is new); a frame that barely matches its source is left out and counted
    const md = (a, b) => { let s = 0; for (let i = 0; i < N * N; i += 7) s += Math.abs(a[i] - b[i]); return s / (N * N / 7); };
    for (let k = 1; k < D.length; k++) { const o = (k + 1) * N * N, p = k * N * N; D[k].mb = md(B.subarray(o, o + N * N), B.subarray(p, p + N * N)); D[k].ma = md(A.subarray(o, o + N * N), A.subarray(p, p + N * N)); D[k].cut = D[k].mb > 20 || D[k].ma > 20; D[k].lone = (D[k].mb > 20) !== (D[k].ma > 20); }
    if (process.env.PATHCHECK_DEBUG) for (const x of D) console.log(x.f, x.x.toFixed(2), x.y.toFixed(2), x.peak.toFixed(3), x.mb?.toFixed(1), x.ma?.toFixed(1));
    const pk = D.map(d => d.peak).sort((x, y) => x - y)[D.length >> 1], weak = D.filter(d => d.peak < 0.4 * pk || d.peak < 0.01).length;
    let mx = 0, mf = D[0].f, cuts = 0;
    // a step is a change that stays: each offset is the median of 5 readable frames of its own shot, so one noisy reading is not a step
    const runs = [[]]; let lone = []; for (const d of D) { if (d.lone) lone.push(d.f); if (d.cut) { cuts++; runs.push([]); } if (!(d.peak < 0.4 * pk || d.peak < 0.01)) runs.at(-1).push(d); }
    const m5 = (r, k, j) => { const v = r.slice(Math.max(0, k - 2), k + 3).map(d => d[j]).sort((x, y) => x - y); return v[v.length >> 1]; };
    for (const r of runs) for (let k = 1; k < r.length; k++) { const s = Math.hypot(m5(r, k, 'x') - m5(r, k - 1, 'x'), m5(r, k, 'y') - m5(r, k - 1, 'y')); if (s > mx) { mx = s; mf = r[k].f; } }
    const a = D[0], z = D.at(-1), drift = `offset ${a.x.toFixed(2)},${a.y.toFixed(2)} -> ${z.x.toFixed(2)},${z.y.toFixed(2)} px over frames ${a.f}-${z.f}${cuts ? `, ${cuts} cut(s) inside` : ''}${lone.length ? ` (final and source cut on different frames near ${lone.join(', ')}: check the cut timing)` : ''}${weak ? `, ${weak} frame(s) too unlike their source to read` : ''}, crop row y ${cropY}`;
    if (weak > D.length / 4) { bad++; lines.push(`NO MATCH  ${t} s: ${weak} of ${D.length} final frames do not match their source frame. Check --offset (source frame = final frame + offset).`); }
    else if (!Number.isFinite(srcFlags) || srcFlags > 0) { bad++; lines.push(`IN THE SOURCE  ${t} s: the source render has ${Number.isFinite(srcFlags) ? srcFlags : 'unread'} path flag(s) here too. Fix the render (scene, camera, clamp), not the finish.`); }
    else if (mx >= STEP) { bad++; lines.push(`REAL SLIP  ${t} s: the source is clean but the final steps ${mx.toFixed(3)} px against it at frame ${mf} (${(mf / fps).toFixed(2)} s); ${drift}. Something after the render moved (an overlay, grain, a re-time or a re-encode): find it and fix it.`); }
    else lines.push(`checker misread  ${t} s: source clean (0 path flags at ${Math.max(0, ts - span).toFixed(2)}-${(ts + span).toFixed(2)} s), every readable final frame is its own source frame, ${drift}, largest step ${mx.toFixed(3)} px a frame (limit ${STEP}).\n  for the planned list: ${t}=pathcheck misread: source clean, final vs source drift ${a.x.toFixed(2)},${a.y.toFixed(2)}->${z.x.toFixed(2)},${z.y.toFixed(2)} px, largest step ${mx.toFixed(3)} px a frame (frames ${a.f}-${z.f})`);
  }
  console.log(lines.join('\n')); console.log(`${at.length} flag(s) compared with the source: ${at.length - bad} checker misread, ${bad} real.`);
  process.exit(bad ? 2 : 0);
}
async function selfTest() {
  const ff = spawnSync('ffmpeg', ['-version']); if (ff.error) { console.log('pathcheck self-test: ok (skipped: no ffmpeg)'); process.exit(0); }
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pathcheck test ')), self = fileURLToPath(import.meta.url), bad = [];
  const ffm = (...a) => { const q = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...a], { encoding: 'utf8' }); if (q.status) bad.push('ffmpeg: ' + q.stderr.slice(0, 200)); };
  const tex = path.join(d, 'tex.png'), clip = (name, x) => { const f = path.join(d, name); ffm('-loop', '1', '-framerate', '30', '-i', tex, '-vf', `crop=1280:720:x='${x}':y=200,scale=320:180:flags=area,format=yuv420p`, '-t', '2', '-r', '30', '-c:v', 'libx264', '-crf', '6', '-preset', 'veryfast', f); return f; };
  const run = (...a) => { const q = spawnSync(process.execPath, [self, ...a], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'pipe'] }); return { code: q.status, out: (q.stdout || '') + (q.stderr || '') }; };
  try {
    ffm('-f', 'lavfi', '-i', 'color=c=gray:s=2560x1440,noise=alls=100:allf=t,gblur=sigma=4', '-frames:v', '1', tex);
    const src = clip('src.mp4', '400+4*n'), good = clip('good.mp4', '402+4*n'), slip = clip('slip.mp4', '400+4*n+if(gte(n,30),4,0)'), srcBad = clip('srcbad.mp4', '400+4*n+if(gte(n,30),4,0)');
    let r = run(good, '--source', src, '--at', '1.0', '--span', '0.8');
    if (!(r.code === 0 && /checker misread/.test(r.out) && /for the planned list: 1=/.test(r.out))) bad.push('a steady offset is called a misread:\n' + r.out);
    r = run(slip, '--source', src, '--at', '1.0', '--span', '0.8');
    if (!(r.code === 2 && /REAL SLIP/.test(r.out))) bad.push('a 1 px step against a clean source is a real slip:\n' + r.out);
    r = run(srcBad, '--source', srcBad, '--at', '1.0', '--span', '0.8');
    if (!(r.code === 2 && /IN THE SOURCE/.test(r.out))) bad.push('a fault in the source itself is sent back to the render:\n' + r.out);
    r = run(src, '--planned', '1.0');
    if (!(r.code === 1 && /no reason/.test(r.out))) bad.push('a bare planned time is refused:\n' + r.out);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
  if (bad.length) { console.log('pathcheck self-test: FAILED\n' + bad.join('\n')); process.exit(2); }
  console.log('pathcheck self-test: ok (misread proven against the source, real slip, fault in the source, bare planned time refused)');
  process.exit(0);
}
