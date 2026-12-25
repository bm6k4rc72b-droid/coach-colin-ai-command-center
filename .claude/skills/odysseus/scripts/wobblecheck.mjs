// node scripts/wobblecheck.mjs film.mp4 [--planned planned.json] [--from s] [--to s] [--grid 4x6] [--px 0.25] [--skip 0.66-0.84]
// Run it on the render before captions (the clean picture) AND on the final with --skip over the caption band.
// Wobble: ONE object or region jittering while the whole frame looks smooth (a stool whose outline boils on twos, a prop
// nudged by a clamp, a texture stepping). pathcheck.mjs fits one move to the whole frame at 240 px, so a corner can wobble
// unseen; this splits the frame into a grid of tiles and checks each one alone, at 480 px wide:
//   TILE-KICK  a tile's own move leaves its smooth path for one frame (off the median of its 2 neighbours each side)
//   TILE-TWOS  after the tile is moved back into place, what is left over (its shape changing) is bigger every second frame:
//              lines or texture redrawn on twos against a camera on ones. Reads as jitter on rigid things.
// Zero tolerance (user rule 2026-12-09: "even the tiniest should be fixed"): default limit 0.25 px of the full frame, and a
// two-frame residual pattern of 1.3x or more held for 8+ frames. Tiles with too little texture (flat sky) are skipped.
// Calibrated on Ramayana P1 0:38 (kings' stools, outline boil on twos) against the same frames rendered without the boil.
// Exit 2 when anything unplanned is found. Needs ffmpeg and ffprobe.
import fs from 'node:fs'; import { plannedOrExit, plannedFor } from './planned.mjs'; import { spawnSync } from 'node:child_process';
const argv = process.argv.slice(2), opt = k => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : null; };
const src = argv[0]; if (!src || !fs.existsSync(src)) { console.error('usage: node scripts/wobblecheck.mjs film.mp4 [--planned planned.json] [--grid 4x6] [--px 0.25] [--trace]'); process.exit(1); }
const pr = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate', '-of', 'csv=p=0', src], { encoding: 'utf8' });
const [FW, FH, fr] = (pr.stdout || '1080,1920,30/1').trim().split(','), [fa, fb] = (fr || '30/1').split('/');
const FPS = +(opt('fps') || (+fa / (+fb || 1)) || 30), from = +(opt('from') || 0), LIM = +(opt('px') || 0.25);
const SKIP = opt('skip') ? opt('skip').split('-').map(Number) : null;   // --skip 0.66-0.84: tiles whose middle is in that band of the height (captions)
const [GX, GY] = (opt('grid') || (+FH > +FW ? '4x6' : '6x4')).split('x').map(Number);
const pre = from ? ['-ss', String(from)] : [], len = opt('to') ? ['-t', String(+opt('to') - from)] : [];
const MW = 480, MH = Math.max(2, Math.round(MW * +FH / +FW / 2) * 2), mp = MW * MH, K = +FW / MW;
const r = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', ...pre, ...len, '-i', src, '-vf', `scale=${MW}:${MH}:flags=area,gblur=sigma=0.8,format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 2 ** 31 });
const M = r.stdout, n = Math.floor((M ? M.length : 0) / mp); if (!n) { console.error('ffmpeg could not read', src); process.exit(1); }
const t = i => +(from + i / FPS).toFixed(2);
// cuts: a big change over a quarter of the frame
const d = new Float64Array(n), area = new Float64Array(n);
for (let i = 1; i < n; i++) { let s = 0, c = 0; for (let k = 0; k < mp; k += 2) { const a = Math.abs(M[i * mp + k] - M[(i - 1) * mp + k]); s += a; if (a > 24) c++; } d[i] = s / (mp / 2); area[i] = c / (mp / 2); }
const cuts = [0]; for (let i = 1; i < n; i++) if (d[i] > 14 && area[i] > 0.25) cuts.push(i); cuts.push(n); const cutAt = new Set(cuts);
const bil = (o, x, y) => { const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, k = o + y0 * MW + x0;
  return (M[k] * (1 - fx) + M[k + 1] * fx) * (1 - fy) + (M[k + MW] * (1 - fx) + M[k + MW + 1] * fx) * fy; };
const TW = Math.floor(MW / GX), TH = Math.floor(MH / GY);
// one tile, frame i-1 -> i: shift [x, y] (tile px), the residual after the shift, and the texture strength
const fit = (i, tx, ty, sub) => {   // sub = [sx, sy] fits one quarter of the tile
  const oa = (i - 1) * mp, ob = i * mp; let p = [0, 0], tex = 0, cnt = 0;
  let x0 = tx * TW + 4, x1 = (tx + 1) * TW - 4, y0 = ty * TH + 4, y1 = (ty + 1) * TH - 4;
  if (sub) { const hw = (x1 - x0) / 2, hh = (y1 - y0) / 2; x0 = Math.round(x0 + sub[0] * hw); x1 = Math.round(x0 + hw); y0 = Math.round(y0 + sub[1] * hh); y1 = Math.round(y0 + hh); }
  for (let it = 0; it < 5; it++) {
    let A11 = 0, A12 = 0, A22 = 0, r1 = 0, r2 = 0; tex = 0; cnt = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const X = x + p[0], Y = y + p[1]; if (X < 1 || Y < 1 || X > MW - 2 || Y > MH - 2) continue;
      const k = oa + y * MW + x, gx = (M[k + 1] - M[k - 1]) / 2, gy = (M[k + MW] - M[k - MW]) / 2, res = bil(ob, X, Y) - M[k], w = it > 1 ? 1 / (1 + (res / 4) ** 2) : 1;
      A11 += w * gx * gx; A12 += w * gx * gy; A22 += w * gy * gy; r1 -= w * gx * res; r2 -= w * gy * res; tex += gx * gx + gy * gy; cnt++;
    }
    const det = A11 * A22 - A12 * A12; if (!cnt || det < 1e-6 * (A11 + A22) ** 2 || tex / cnt < 4) return null;   // flat, or one edge direction only
    const q = [(r1 * A22 - A12 * r2) / det, (A11 * r2 - A12 * r1) / det]; p = [p[0] + q[0], p[1] + q[1]];
    if (Math.abs(q[0]) + Math.abs(q[1]) < 0.002) break;
  }
  let res = 0, c2 = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const X = x + p[0], Y = y + p[1]; if (X < 1 || Y < 1 || X > MW - 2 || Y > MH - 2) continue; res += Math.abs(bil(ob, X, Y) - M[oa + y * MW + x]); c2++; }
  return { v: [p[0] * K, p[1] * K], res: res / Math.max(1, c2) };
};
const flags = [], worst = {};
for (let c = 0; c + 1 < cuts.length; c++) {
  const a = cuts[c] + 1, z = cuts[c + 1] - 1; if (z - a < 6) continue;
  for (let ty = 0; ty < GY; ty++) for (let tx = 0; tx < GX; tx++) {
    if (SKIP && (ty + .5) / GY >= SKIP[0] && (ty + .5) / GY <= SKIP[1]) continue;   // the caption band of a final
    const V = []; for (let i = a; i <= z; i++) V[i] = (!cutAt.has(i) && d[i] < 30) ? fit(i, tx, ty) : null;
    const ok = j => j >= a && j <= z && V[j];
    let last = -9;
    for (let i = a + 2; i <= z - 2; i++) {          // TILE-KICK
      if (!ok(i) || !ok(i - 1) || !ok(i + 1) || !ok(i - 2) || !ok(i + 2)) continue;
      const e = [0, 1].map(j => { const s = [V[i - 2], V[i - 1], V[i + 1], V[i + 2]].map(v => v.v[j]).sort((x, y) => x - y); return (s[1] + s[2]) / 2; });
      const off = Math.hypot(V[i].v[0] - e[0], V[i].v[1] - e[1]), sp = Math.hypot(...e), key = `${tx},${ty}`;
      worst[key] = Math.max(worst[key] || 0, off);
      if (off > Math.max(LIM, 0.1 * sp) && i - last > 1) {
        // confirm in the tile's quarters: one rigid thing jumping moves every textured quarter; two layers at different depths
        // (a globe rim against space, a near leaf against far ones) fool one fit but not four (Ramayana P1 2026-12-09)
        const qk = []; for (const sub of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
          const W5 = [-2, -1, 0, 1, 2].map(o => fit(i + o, tx, ty, sub)); if (W5.some(w => !w)) continue;
          const eq = [0, 1].map(j => { const s = [W5[0], W5[1], W5[3], W5[4]].map(w => w.v[j]).sort((x, y) => x - y); return (s[1] + s[2]) / 2; });
          qk.push(Math.hypot(W5[2].v[0] - eq[0], W5[2].v[1] - eq[1]) > Math.max(LIM, 0.1 * Math.hypot(...eq)));
        }
        const kind = qk.length >= 2 ? (qk.every(Boolean) ? 'TILE-KICK' : null) : 'TILE-EDGE';   // EDGE: too little texture in the quarters to confirm: look at it
        if (kind) { last = i; flags.push({ kind, t: t(i), tile: key, txt: `${off.toFixed(2)} px off a move of ${sp.toFixed(2)} px a frame` + (kind === 'TILE-EDGE' ? ' (quarters too plain to confirm: step through these frames by eye)' : ` (all ${qk.length} quarters agree)`) }); }
      }
    }
    let run = 0, start = 0;                       // TILE-TWOS: residual high on alternate frames, held
    for (let i = a + 1; i <= z - 1; i++) {
      if (!ok(i) || !ok(i - 1) || !ok(i + 1)) { run = 0; continue; }
      const nb = (V[i - 1].res + V[i + 1].res) / 2, hi = V[i].res > 1.3 * nb && V[i].res - nb > 0.25, lo = V[i].res * 1.3 < nb && nb - V[i].res > 0.25;
      const sign = hi ? 1 : lo ? -1 : 0, prev = run ? (run % 2 ? 1 : -1) * start : 0;
      if (sign && (!run || sign === -prev)) { if (!run) start = sign; run++; } else run = sign ? 1 : 0, start = sign;
      if (run === 8) flags.push({ kind: 'TILE-TWOS', t: t(i - 7), tile: `${tx},${ty}`, txt: `what is left after the move flips high/low every frame for 8+ frames: lines or texture redrawn on twos` });
    }
  }
}
// one line per moment: tiles flagged within 2 frames of each other are one event
flags.sort((x, y) => x.t - y.t); const ev = [];
for (const f of flags) { const l = ev[ev.length - 1]; if (l && l.kind === f.kind && f.t - l.t <= 2 / FPS + 1e-6) { l.tiles.add(f.tile); l.t2 = f.t; } else ev.push({ ...f, tiles: new Set([f.tile]), t2: f.t }); }
const pf = opt('planned'), planned = plannedOrExit(pf);
const isPlanned = f => !!plannedFor(planned, f.t, f.t2 ?? f.t), bad = ev.filter(f => !isPlanned(f));
console.log(`Wobble, worst one-frame break per tile (px of the full frame, limit ${LIM}): ${Object.entries(worst).sort((x, y) => y[1] - x[1]).slice(0, 6).map(([k, v]) => k + ' ' + v.toFixed(2)).join(', ')}`);
console.log(`${n} frames, ${cuts.length - 2} cuts, ${GX}x${GY} tiles. ${ev.length} wobble flags, ${bad.length} unplanned.`);
for (const f of ev) console.log(`${isPlanned(f) ? 'planned ' : ''}${f.kind}  ${f.t} s${f.t2 !== f.t ? '-' + f.t2 : ''} tiles ${[...f.tiles].join(' ')}: ${f.txt}`);
if (bad.length) console.log('\nFix it where it is made (an outline or texture on twos over a camera on ones, a clamp, a per-object ease), never hide it. Tile x,y counts from the top left.');
process.exitCode = bad.length ? 2 : 0; // not process.exit(): exiting at once with output still in a pipe can hang the process (seen nested under rigidcheck)
