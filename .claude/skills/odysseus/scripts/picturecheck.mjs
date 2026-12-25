// node scripts/picturecheck.mjs film.mp4 [--planned planned.json] [--from s] [--to s] [--fps 4] [--trace]
// node scripts/picturecheck.mjs --fringe <folder of PNG cutouts>
// What the picture itself looks like, for the faults no motion or timing check sees because nothing moves wrong:
//   DARK   0.5 s or more where the frame is nearly black (mean luma under 18/255, or most of it under 10 with almost no
//          detail): a character warped out of a set, a light that failed, an empty render. A fade of 0.5 s or less at the
//          very start or end is allowed.
//   VOID   2 s or more where the top third of the frame has almost no detail (its edge energy under 1/6 of the film's own
//          median for that band and under a small fixed floor): a flat gradient sky or a black void behind the cast.
//          Compared with the film itself, so a busy film and a dark inked film are each judged against their own sky.
//   EDGE   black bars or a black strip at an edge: a whole row or column near black with a sharp step to the picture inside.
//          Held over most of the film = a letterbox or pillarbox; in a few frames = a strip from camera shake or a crop.
//   TINT   colour that leaps while the picture stays: the frame keeps its layout (thumbnail correlation 0.8+) but its mean
//          colour (U/V) leaps 16+ the same way in 8 of its 9 parts, holds 0.5 s or more and leaps back inside the same shot
//          (a grade on one piece, a piece rendered with the wrong colour space or light rig). A leap that holds to the cut
//          is read as a lighting beat (an explosion, a strike-word grade) and not flagged; colour across a cut is not judged.
//   FRINGE (--fringe) a light halo round a cutout: over 0.5 % of the 1-3 px band just inside the alpha edge is near-white
//          while the cutout just inside it is not. Comes from a cutout cut off a white background; shows as a glowing outline.
// How: ffmpeg decodes the film at 4 frames a second, 270 px wide, as raw RGB (size and frame rate read from ffprobe).
// Every flag prints its time and number; numbers say where to look, the eye decides (look at the frame). Exit 2 on any
// unplanned fault. --planned takes a JSON list of seconds that are meant (a blackout, a dream sky); a flag within 0.5 s of
// one is shown as planned. Needs ffmpeg and ffprobe; no npm packages.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const argv = process.argv.slice(2), opt = k => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : null; };

// ---------- FRINGE: cutouts before render ----------
if (argv[0] === '--fringe') {
  const dir = argv[1]; if (!dir || !fs.existsSync(dir)) { console.error('usage: node scripts/picturecheck.mjs --fringe <folder of PNG cutouts>'); process.exit(1); }
  const files = fs.statSync(dir).isDirectory() ? fs.readdirSync(dir).filter(f => /\.png$/i.test(f)).map(f => path.join(dir, f)) : [dir];
  let bad = 0, checked = 0;
  for (const f of files) {
    const p = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,pix_fmt', '-of', 'csv=p=0', f], { encoding: 'utf8' });
    const [W, H, pf] = (p.stdout || '').trim().split(','); const w = +W, h = +H;
    if (!w || !h) { console.log(`skip    ${path.basename(f)}: could not read`); continue; }
    if (!/a|pal/.test(pf || '')) { console.log(`skip    ${path.basename(f)}: no alpha (${pf})`); continue; }
    const r = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 2 ** 31 });
    const B = r.stdout; if (!B || B.length < w * h * 4) { console.log(`skip    ${path.basename(f)}: could not decode`); continue; }
    // distance inward from the transparent outside (4-neighbour steps, up to 8)
    const N = w * h, D = new Uint8Array(N).fill(255), q = new Int32Array(N); let qh = 0, qt = 0;
    for (let k = 0; k < N; k++) if (B[k * 4 + 3] < 32) { D[k] = 0; q[qt++] = k; }
    if (!qt) { console.log(`skip    ${path.basename(f)}: fully opaque, no cutout edge`); continue; }
    while (qh < qt) { const k = q[qh++], d = D[k]; if (d >= 8) continue; const x = k % w;
      for (const n of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k - w, k + w]) if (n >= 0 && n < N && D[n] === 255) { D[n] = d + 1; q[qt++] = n; } }
    const white = k => { const R = B[k * 4], G = B[k * 4 + 1], Bl = B[k * 4 + 2], mn = Math.min(R, G, Bl), mx = Math.max(R, G, Bl); return mn > 200 && mx - mn < 30; };
    let edge = 0, halo = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = y * w + x; if (D[k] < 1 || D[k] > 3) continue; edge++;
      if (!white(k)) continue;
      // the cutout just inside (4-7 px in) near this pixel: white too means a white object, not a halo
      let inn = 0, inW = 0;
      for (let dy = -6; dy <= 6; dy += 2) for (let dx = -6; dx <= 6; dx += 2) {
        const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const n = Y * w + X;
        if (D[n] >= 4 && D[n] <= 8) { inn++; if (white(n)) inW++; } }
      if (inn && inW / inn < 0.5) halo++;
    }
    checked++; const pc = edge ? 100 * halo / edge : 0;
    if (pc > 0.5) { bad++; console.log(`FRINGE  ${path.basename(f)}: ${pc.toFixed(1)}% white edge (${halo} of ${edge} edge px)`); }
    else console.log(`ok      ${path.basename(f)}: ${pc.toFixed(2)}% white edge`);
  }
  console.log(bad ? `FRINGE FAIL: ${bad} of ${checked} cutouts have a light halo. Re-cut them (matte choke 1-2 px, or defringe) before rendering.` : `FRINGE PASS: ${checked} cutouts checked`);
  process.exit(bad ? 2 : 0);
}

// ---------- the finished film ----------
const src = argv[0]; if (!src || !fs.existsSync(src)) { console.error('usage: node scripts/picturecheck.mjs film.mp4 [--planned planned.json] [--from s] [--to s]\n       node scripts/picturecheck.mjs --fringe <folder>'); process.exit(1); }
const pr = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate:format=duration', '-of', 'json', src], { encoding: 'utf8' });
if (pr.status) { console.error('ffprobe could not read', src, pr.stderr); process.exit(1); }
const PJ = JSON.parse(pr.stdout), st = PJ.streams[0] || {}, FW = +st.width, FH = +st.height, [fa, fb] = (st.r_frame_rate || '0/1').split('/');
const filmFps = +fa / (+fb || 1), dur = +PJ.format.duration, from = +(opt('from') || 0), to = opt('to') ? +opt('to') : dur;
const RATE = Math.min(+(opt('fps') || 4), filmFps || 4);
const pre = from ? ['-ss', String(from)] : [], len = opt('to') ? ['-t', String(to - from)] : [];
const MW = 270, MH = Math.max(2, Math.round(MW * FH / FW / 2) * 2), mp = MW * MH, fs3 = mp * 3, K = FW / MW;
const r = spawnSync('ffmpeg', ['-v', 'error', ...pre, ...len, '-i', src, '-vf', `fps=${RATE},scale=${MW}:${MH}:flags=area,format=rgb24`, '-f', 'rawvideo', '-'], { maxBuffer: 2 ** 31 });
const M = r.stdout, n = Math.floor((M ? M.length : 0) / fs3); if (!n) { console.error('ffmpeg could not read', src, (r.stderr || '').toString()); process.exit(1); }
const t = i => +(from + i / RATE).toFixed(2), sec = RATE;   // samples per second

// per sample: luma, dark share, detail, top-third detail, U/V, edge strips, a small gray thumbnail for "same picture"
const Y = new Float32Array(n), dark = new Float32Array(n), det = new Float32Array(n), top = new Float32Array(n), U = new Float32Array(n), V = new Float32Array(n);
const strip = { top: new Uint16Array(n), bottom: new Uint16Array(n), left: new Uint16Array(n), right: new Uint16Array(n) };
const CU = new Float32Array(n * 9), CV = new Float32Array(n * 9);   // mean U/V in each ninth of the frame (3x3)
const TW = 27, TH = Math.round(MH / 10), thumbs = [];
const g = new Float32Array(mp);
for (let i = 0; i < n; i++) {
  const o = i * fs3; let sy = 0, su = 0, sv = 0, dk = 0;
  for (let k = 0; k < mp; k++) { const R = M[o + 3 * k], G = M[o + 3 * k + 1], Bl = M[o + 3 * k + 2], l = 0.299 * R + 0.587 * G + 0.114 * Bl;
    const u = -0.169 * R - 0.331 * G + 0.5 * Bl, v = 0.5 * R - 0.419 * G - 0.081 * Bl, c = i * 9 + Math.floor(Math.floor(k / MW) * 3 / MH) * 3 + Math.floor((k % MW) * 3 / MW);
    g[k] = l; sy += l; su += u; sv += v; CU[c] += u; CV[c] += v; if (l < 10) dk++; }
  Y[i] = sy / mp; U[i] = su / mp; V[i] = sv / mp; dark[i] = dk / mp;
  for (let c = i * 9; c < i * 9 + 9; c++) { CU[c] /= mp / 9; CV[c] /= mp / 9; }
  // detail: mean |Laplacian|, whole frame and top third
  let lw = 0, lt = 0, ct = 0; const T3 = Math.floor(MH / 3);
  for (let y = 1; y < MH - 1; y++) for (let x = 1; x < MW - 1; x++) { const k = y * MW + x, L = Math.abs(4 * g[k] - g[k - 1] - g[k + 1] - g[k - MW] - g[k + MW]); lw += L; if (y < T3) { lt += L; ct++; } }
  det[i] = lw / ((MW - 2) * (MH - 2)); top[i] = lt / ct;
  // edge strips: rows/cols from each edge that are near black end to end, followed by a clear step up to picture
  const rowS = (y) => { let s = 0, m = 0; for (let x = 0; x < MW; x++) { const v = g[y * MW + x]; s += v; if (v > m) m = v; } return [s / MW, m]; };
  const colS = (x) => { let s = 0, m = 0; for (let y = 0; y < MH; y++) { const v = g[y * MW + x]; s += v; if (v > m) m = v; } return [s / MH, m]; };
  const run = (get, count) => { let c = 0; while (c < count / 4) { const [a, m] = get(c); if (a < 12 && m < 30) c++; else break; }
    if (!c) return 0; const [a2] = get(Math.min(count - 1, c + 1)); return a2 > 28 ? c : 0; };
  strip.top[i] = run(y => rowS(y), MH); strip.bottom[i] = run(y => rowS(MH - 1 - y), MH);
  strip.left[i] = run(x => colS(x), MW); strip.right[i] = run(x => colS(MW - 1 - x), MW);
  // a 27-wide gray thumbnail, mean removed, for "is it the same picture"
  const th = new Float32Array(TW * TH); let tm = 0;
  for (let ty = 0; ty < TH; ty++) for (let tx = 0; tx < TW; tx++) { let s = 0, c = 0; for (let y = ty * 10; y < Math.min(MH, ty * 10 + 10); y++) for (let x = tx * 10; x < tx * 10 + 10; x++) { s += g[y * MW + x]; c++; } th[ty * TW + tx] = s / c; tm += s / c; }
  tm /= TW * TH; for (let k = 0; k < th.length; k++) th[k] -= tm; thumbs.push(th);
}
const same = (a, b) => { let s = 0; const A = thumbs[a], B = thumbs[b]; for (let k = 0; k < A.length; k++) s += Math.abs(A[k] - B[k]); return s / A.length; };
// correlation of the two thumbnails: 1 = the same layout whatever its brightness or colour, near 0 = another picture
const corr = (a, b) => { let ab = 0, aa = 0, bb = 0; const A = thumbs[a], B = thumbs[b]; for (let k = 0; k < A.length; k++) { ab += A[k] * B[k]; aa += A[k] * A[k]; bb += B[k] * B[k]; } return aa && bb ? ab / Math.sqrt(aa * bb) : 0; };
const chroma = (a, b) => Math.hypot(U[a] - U[b], V[a] - V[b]);
const median = a => { const s = Array.from(a).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
if (argv.includes('--trace')) for (let i = 0; i < n; i++) console.log('trace', t(i), 'Y', Y[i].toFixed(1), 'dark', dark[i].toFixed(2), 'det', det[i].toFixed(2), 'top', top[i].toFixed(2), 'UV', U[i].toFixed(1), V[i].toFixed(1), 'same', i ? same(i, i - 1).toFixed(1) : '-', 'corr', i ? corr(i, i - 1).toFixed(2) : '-', 'dUV', i ? chroma(i, i - 1).toFixed(1) : '-', 'strip', strip.top[i], strip.bottom[i], strip.left[i], strip.right[i]);

const flags = [];
const runs = (test, minLen) => { const out = []; let s = -1; for (let i = 0; i <= n; i++) { const on = i < n && test(i); if (on && s < 0) s = i; if (!on && s >= 0) { if (i - s >= minLen) out.push([s, i - 1]); s = -1; } } return out; };
// DARK
// nearly black AND nearly empty: a dark inked shot with a lit figure on black (detail 4-10) is a composition, not a fault.
// Calibrated on Dune Messiah (candle on black 3.8-4.3, figure on black 7) and Dune Part Two (empty set after the cast vanished 1.9).
const isDark = i => (Y[i] < 18 && det[i] < 2.5) || (dark[i] > 0.5 && det[i] < 2.5) || Y[i] < 4;
for (const [a, z] of runs(isDark, Math.max(2, Math.round(0.5 * sec)))) {
  const L = (z - a + 1) / sec, atEdge = (a === 0 && from === 0) || (z === n - 1 && Math.abs(t(z) + 1 / sec - dur) < 1);
  if (atEdge && L <= 0.5 + 1e-6) continue;
  let my = 0; for (let i = a; i <= z; i++) my += Y[i];
  flags.push({ kind: 'DARK', t: t(a), t2: t(z), msg: `${L.toFixed(1)} s nearly black (mean luma ${(my / (z - a + 1)).toFixed(0)}/255)${atEdge ? ', at the film\'s edge but longer than a 0.5 s fade' : ''}` });
}
// VOID
// only where the rest of the frame is busy (detail at least half the film's median): a candle alone on black (Dune Messiah
// 87 s) is a spare composition, not a missing sky
const topMed = median(top), detMed = median(det), voidCut = Math.min(topMed / 6, 1.2);
for (const [a, z] of runs(i => top[i] < voidCut && !isDark(i) && det[i] >= 0.5 * detMed, Math.round(2 * sec))) {
  let m = 0; for (let i = a; i <= z; i++) m += top[i];
  flags.push({ kind: 'VOID', t: t(a), t2: t(z), msg: `${((z - a + 1) / sec).toFixed(1)} s with a flat top third (detail ${(m / (z - a + 1)).toFixed(2)}, film median ${topMed.toFixed(2)}, limit ${voidCut.toFixed(2)})` });
}
// EDGE
const lit = []; for (let i = 0; i < n; i++) if (!isDark(i) && Y[i] > 25) lit.push(i);
for (const side of ['top', 'bottom', 'left', 'right']) {
  const s = strip[side], has = lit.filter(i => s[i] >= 2);
  if (!lit.length || !has.length) continue;
  const px = Math.round(median(has.map(i => s[i])) * K);
  if (has.length >= 0.5 * lit.length) flags.push({ kind: 'EDGE', t: t(has[0]), t2: t(has[has.length - 1]), msg: `black bar on the ${side}, about ${px} px, in ${Math.round(100 * has.length / lit.length)}% of lit frames (letterbox/pillarbox or a crop)` });
  else for (const [a, z] of runs(i => !isDark(i) && Y[i] > 25 && s[i] >= 2, 2))
    flags.push({ kind: 'EDGE', t: t(a), t2: t(z), msg: `black strip on the ${side}, about ${Math.round(s[a] * K)} px, for ${((z - a + 1) / sec).toFixed(1)} s (camera shake past the set, or a crop)` });
}
// TINT: (1) the picture stays, its colour leaps and stays leapt
// same picture = thumbnail correlation 0.8+ and no lower than the shot's own step either side (a moving camera keeps ~0.9,
// a cut or whip falls under 0.5). Calibrated: planted green grade 0.91-0.96; real cuts in Odyssey/Dune -0.35 to 0.63.
// A light coming on, a sunrise or a dust wash also shifts colour in a held picture, but only where it reaches: a grade or a
// wrong colour space shifts every part of the frame the same way. So the shift must be big (16+) AND the same in 8 of the 9
// ninths (each at least half the mean shift, within ~45 degrees of it). Calibrated: planted green grade 50, 9 of 9 ninths;
// lighting beats in Odyssey (face lit red 42, dust wash 10) and Dune Messiah (sunrise 29, candle 23) are local.
// Whole shots cut in with a wrong colour are not judged here: across a cut, colour is the editor's choice.
const JUMP = 16, cr = i => i > 0 && i < n ? corr(i, i - 1) : 1;
const uniform = (i, b) => { const mu = U[i] - U[b], mv = V[i] - V[b], m = Math.hypot(mu, mv); let c = 0;
  for (let k = 0; k < 9; k++) { const du = CU[i * 9 + k] - CU[b * 9 + k], dv = CV[i * 9 + k] - CV[b * 9 + k], d = Math.hypot(du, dv);
    if (d > 0.5 * m && (du * mu + dv * mv) / (d * m) > 0.7) c++; } return c; };
const cuts = [0]; for (let i = 1; i < n; i++) if (cr(i) < 0.5) cuts.push(i); cuts.push(n);
for (let i = 1; i < n; i++) {
  if (isDark(i) || isDark(i - 1) || cr(i) < 0.8 || cr(i) < Math.min(cr(i - 1), cr(i + 1)) - 0.05 || chroma(i, i - 1) < JUMP) continue;
  if (flags.some(f => f.kind === 'VOID' && t(i) >= f.t - 0.5 && t(i) <= f.t2 + 0.5)) continue;   // a void block already named
  // stays leapt: half a second later still far from the colour before the leap
  const j = Math.min(n - 1, i + Math.round(0.5 * sec)); if (chroma(j, i - 1) < JUMP * 0.7) continue;
  const u9 = uniform(i, i - 1); if (u9 < 8) continue;
  // and leaps back inside the same shot: a piece with the wrong colour. A leap that holds to the shot's end is a lighting beat
  // (an explosion reddens the sky, a strike word turns the frame red); Odyssey's bolt and Dune Messiah's "and kills" are such.
  let back = -1; for (let k = i + 2; k < Math.min(n, i + 40 * sec); k++) { if (cr(k) < 0.5) break; if (chroma(k, i - 1) < JUMP * 0.5 && chroma(k - 1, i - 1) >= JUMP * 0.7) { back = k; break; } }
  if (back < 0) continue;
  flags.push({ kind: 'TINT', t: t(i), t2: t(back - 1), msg: `colour leaps ${chroma(i, i - 1).toFixed(1)} over the whole frame (${u9} of 9 parts; U ${U[i - 1].toFixed(1)}->${U[i].toFixed(1)}, V ${V[i - 1].toFixed(1)}->${V[i].toFixed(1)}) and back at ${t(back)} s, while the picture stays the same shot` });
  i = back;
}
const shots = cuts.slice(1);

const pf = opt('planned'), planned = pf && fs.existsSync(pf) ? JSON.parse(fs.readFileSync(pf, 'utf8')) : [];
// a flag is planned only when planned moments cover its WHOLE span, every 0.5 s of it: one meant flash inside a
// whole-film letterbox once waived the letterbox (2026-12-10 planted-fault run)
const near = s => planned.some(p => Math.abs(p - s) <= 0.5);
const isPlanned = f => { for (let s = f.t; s <= (f.t2 ?? f.t) + 1e-9; s += 0.5) if (!near(s)) return false; return near(f.t2 ?? f.t) }, bad = flags.filter(f => !isPlanned(f));
console.log(`${n} samples at ${RATE} fps (${FW}x${FH}, film ${filmFps.toFixed(2)} fps), ${shots.length} shots. Top-third detail median ${topMed.toFixed(2)}, mean luma median ${median(Y).toFixed(0)}.`);
for (const f of flags) console.log(`${isPlanned(f) ? 'planned ' : ''}${f.kind.padEnd(5)} ${f.t}${f.t2 != null && f.t2 !== f.t ? '-' + f.t2 : ''} s: ${f.msg}`);
console.log(bad.length ? `PICTURE FAIL: ${bad.length} unplanned fault(s). Look at each frame: a meant blackout or sky goes in planned.json, everything else is a fix.` : 'PICTURE PASS');
process.exit(bad.length ? 2 : 0);
