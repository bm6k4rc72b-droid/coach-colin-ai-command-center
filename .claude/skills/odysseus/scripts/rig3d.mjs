#!/usr/bin/env node
// Three measured camera and light helpers any three.js film page can use (room.mjs uses all three). Plain functions with no
// outside names, so a page can carry them as text: `${arcTable}` (Function.prototype.toString) inside a <script>.
// Commands:
//   node scripts/rig3d.mjs demo        prints what each helper gives for a small example (a 6 x 4 m room, a 3-point walk)
//   node scripts/rig3d.mjs test        self-test
// import { arcTable, arcAt, trapezoid, fitShadow, restPose, shortFov } from './rig3d.mjs'
//   arcTable(points, perSegment = 48, round = 0.4) -> { pts, cum, length }   a smooth path along 2D or 3D points: straight
//        between them, each corner rounded on its inside (from `round` before it to `round` after, at most 45 % of either
//        span), never swinging out past a corner; sampled densely (sample i * perSegment is where point i is passed), with
//        the distance along it at every sample. arcAt(table, d) -> the point d metres along it.
//        Sampling by distance, not by the curve parameter, keeps a camera at one speed: the raw parameter runs fast on
//        long spans and slow on short ones (3dviz-pro-max, "Curves and tubes with a continuous swept frame").
//   trapezoid(u, ramp) -> the share of the distance covered at time share u (0..1) for a walk that speeds up over the
//        first `ramp` of the time, holds one speed, and slows down over the last `ramp`. ramp 0 is constant speed.
//   fitShadow(corners, toLight, { texel = 0.02, max = 4096, pad = 0.3 }) -> { target, position, left, right, top, bottom,
//        near, far, mapSize, texel, normalBias, bias }: a directional light's shadow box fitted round every corner the shot
//        will see (the whole set over the whole move, so nothing pops in or crawls as the camera moves), the map size
//        from a wanted size per shadow texel, and a normal bias of 1.2 texels (3dviz-pro-max, "Size the shadow-casting
//        volume" and "Temporal shadow and exposure stability"). corners: [[x,y,z], ...] in any Y-up or Z-up frame;
//        toLight: the direction towards the light in the same frame. Freeze the map when nothing moves.
//   restPose(center, radius, { az = 35, el = 20, fov = 40, fill = 0.8, aspect = 16/9, up = 'z' }) -> { position, target,
//        fov, distance }: the three-quarter rest view (two faces and the top show) with the subject's bounding sphere
//        filling `fill` of the frame's shorter side; az 0 is in front (-y for up 'z', +z for up 'y'), positive turns
//        towards +x; fov is the field across the shorter side, and the returned fov is three.js's vertical one
//        (3dviz-pro-max, "Authored viewpoints": product 35-50, interiors 55-75, one fov per scene).
//   shortFov(fovShort, aspect) -> the vertical fov (degrees) that gives fovShort across the shorter side of the frame.
// Built from: viettranx/3dviz-pro-max (MIT): the ideas and starting numbers named above, in our own code.
import './oops.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function arcTable(points, perSegment, round) {
  const n = points.length, per = perSegment || 48, R = round === undefined ? 0.4 : round;
  if (n === 0) return { pts: [], cum: [], length: 0 };
  if (n === 1) return { pts: [points[0].slice()], cum: [0], length: 0 };
  const sub = (a, b) => a.map((v, k) => v - b[k]), dot = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0), len = v => Math.sqrt(dot(v, v));
  const dist = (a, b) => len(sub(a, b)), lerp = (a, b, f) => a.map((v, k) => v + (b[k] - v) * f);
  // each corner is rounded by a quadratic curve from a point on the span in to a point on the span out, with the corner as its
  // control point: the curve stays inside the triangle they make, so it never swings out past the corner the way a
  // Catmull-Rom spline does (22 cm outside a 3 m right angle), and its direction never jumps. Straight runs stay straight.
  const cut = points.map((p, i) => {
    if (i === 0 || i === n - 1) return 0;
    const a = sub(p, points[i - 1]), b = sub(points[i + 1], p), la = len(a), lb = len(b);
    if (la < 1e-9 || lb < 1e-9 || dot(a, b) / (la * lb) > 0.9998) return 0;
    return Math.min(0.45 * la, 0.45 * lb, R);
  });
  const A = i => lerp(points[i], points[i - 1], cut[i] / dist(points[i], points[i - 1])), B = i => lerp(points[i], points[i + 1], cut[i] / dist(points[i], points[i + 1]));
  // a dense line along the whole curve, with the distance along it where each point is passed (a corner: its curve's middle)
  const dense = [points[0].slice()], marks = [0]; let run = 0;
  const add = q => { run += dist(dense[dense.length - 1], q); dense.push(q) };
  for (let i = 1; i < n; i++) {
    if (!cut[i]) { add(points[i].slice()); marks.push(run); continue }
    const a = A(i), b = B(i), p = points[i]; add(a);
    for (let s = 1; s <= 64; s++) { const t = s / 64, q = a.map((v, k) => (1 - t) * (1 - t) * v + 2 * (1 - t) * t * p[k] + t * t * b[k]); add(q); if (s === 32) marks.push(run) }
  }
  const dcum = [0]; for (let i = 1; i < dense.length; i++) dcum.push(dcum[i - 1] + dist(dense[i - 1], dense[i]));
  const at = d => { let lo = 0, hi = dcum.length - 1; if (d <= 0) return dense[0].slice(); if (d >= dcum[hi]) return dense[hi].slice(); while (hi - lo > 1) { const m = (lo + hi) >> 1; if (dcum[m] <= d) lo = m; else hi = m } return lerp(dense[lo], dense[hi], (d - dcum[lo]) / ((dcum[hi] - dcum[lo]) || 1)) };
  // per samples for each span, evenly by distance, so sample i * per is where point i is passed
  const pts = [points[0].slice()];
  for (let i = 0; i < n - 1; i++) for (let s = 1; s <= per; s++) pts.push(i === n - 2 && s === per ? points[n - 1].slice() : at(marks[i] + (marks[i + 1] - marks[i]) * s / per));
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
  return { pts, cum, length: cum[cum.length - 1] };
}

export function arcAt(table, d) {
  const { pts, cum, length } = table;
  if (!pts.length) return null;
  if (d <= 0 || pts.length === 1) return pts[0].slice();
  if (d >= length) return pts[pts.length - 1].slice();
  let lo = 0, hi = cum.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= d) lo = m; else hi = m }
  const f = (d - cum[lo]) / ((cum[hi] - cum[lo]) || 1);
  return pts[lo].map((v, k) => v + (pts[hi][k] - v) * f);
}

export function trapezoid(u, ramp) {
  const x = Math.max(0, Math.min(1, u)), r = Math.max(0, Math.min(0.5, ramp || 0));
  if (r === 0) return x;
  const v = 1 / (1 - r); // top speed, so the whole area is 1
  if (x < r) return v * x * x / (2 * r);
  if (x > 1 - r) { const y = 1 - x; return 1 - v * y * y / (2 * r) }
  return v * (x - r / 2);
}

export function fitShadow(corners, toLight, opt) {
  const o = opt || {}, texelWant = o.texel || 0.02, max = o.max || 4096, pad = o.pad === undefined ? 0.3 : o.pad;
  const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l] };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const back = norm(toLight); // the light camera looks along -back
  const ref = Math.abs(back[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1];
  const right = norm(cross(ref, back)), up = cross(back, right);
  let r0 = Infinity, r1 = -Infinity, u0 = Infinity, u1 = -Infinity, b0 = Infinity, b1 = -Infinity;
  for (const c of corners) {
    const x = dot(c, right), y = dot(c, up), z = dot(c, back);
    r0 = Math.min(r0, x); r1 = Math.max(r1, x); u0 = Math.min(u0, y); u1 = Math.max(u1, y); b0 = Math.min(b0, z); b1 = Math.max(b1, z);
  }
  r0 -= pad; r1 += pad; u0 -= pad; u1 += pad;
  const cx = (r0 + r1) / 2, cy = (u0 + u1) / 2, half = Math.max(r1 - r0, u1 - u0) / 2;
  const target = [0, 1, 2].map(k => right[k] * cx + up[k] * cy + back[k] * b0);
  const distance = (b1 - b0) + 1 + pad, position = target.map((v, k) => v + back[k] * distance);
  let mapSize = 256; while (mapSize < max && 2 * half / mapSize > texelWant) mapSize *= 2;
  const texel = 2 * half / mapSize;
  const r4 = v => Math.round(v * 1e4) / 1e4;
  return { target: target.map(r4), position: position.map(r4), left: r4(-half), right: r4(half), top: r4(half), bottom: r4(-half),
    near: 0.05, far: r4(distance + 0.5), mapSize, texel: r4(texel), normalBias: r4(texel * 1.2), bias: -0.0002 };
}

export function shortFov(fovShort, aspect) {
  const a = aspect || 16 / 9;
  if (a >= 1) return fovShort;
  return 2 * Math.atan(Math.tan(fovShort * Math.PI / 360) / a) * 180 / Math.PI;
}

export function restPose(center, radius, opt) {
  const o = opt || {}, az = (o.az === undefined ? 35 : o.az) * Math.PI / 180, el = (o.el === undefined ? 20 : o.el) * Math.PI / 180;
  const fov = o.fov || 40, fill = o.fill || 0.8, aspect = o.aspect || 16 / 9;
  // the sphere's angular radius takes `fill` of half the shorter side's field
  const distance = radius / Math.sin(Math.min(Math.PI / 2 - 1e-3, fill * fov * Math.PI / 360));
  const h = Math.cos(el) * distance, v = Math.sin(el) * distance;
  const position = o.up === 'y'
    ? [center[0] + Math.sin(az) * h, center[1] + v, center[2] + Math.cos(az) * h]
    : [center[0] + Math.sin(az) * h, center[1] - Math.cos(az) * h, center[2] + v];
  const r4 = x => Math.round(x * 1e4) / 1e4;
  // the same rule as shortFov, written out so the function carries no outside names
  const vfov = aspect >= 1 ? fov : 2 * Math.atan(Math.tan(fov * Math.PI / 360) / aspect) * 180 / Math.PI;
  return { position: position.map(r4), target: center.slice(), fov: r4(vfov), distance: r4(distance) };
}

// ---------- commands ----------
function demo() {
  const t = arcTable([[0, 0], [3, 0], [3, 3]]);
  const lines = [`arcTable through (0,0) (3,0) (3,3): ${t.length.toFixed(3)} m long, ${t.pts.length} samples`];
  for (const u of [0, 0.25, 0.5, 0.75, 1]) { const d = trapezoid(u, 0.15) * t.length, p = arcAt(t, d); lines.push(`  t ${u.toFixed(2)}: ${d.toFixed(2)} m along, at (${p.map(v => v.toFixed(2)).join(', ')})`) }
  const box = []; for (const x of [0, 6]) for (const y of [0, 4]) for (const z of [0, 2.6]) box.push([x, z, -y]);
  const s = fitShadow(box, [0.5, 0.8, 0.3]);
  lines.push(`fitShadow for a 6 x 4 x 2.6 m room, sun up and to the side: box ${(s.right - s.left).toFixed(2)} m, map ${s.mapSize}, ${(s.texel * 100).toFixed(1)} cm a texel, normalBias ${s.normalBias}`);
  const r = restPose([3, 2, 1.3], 3.85, { aspect: 9 / 16 });
  lines.push(`restPose for that room in 9:16: camera at (${r.position.join(', ')}), ${r.distance} m away, vertical fov ${r.fov}`);
  return lines.join('\n');
}

function test() {
  let pass = 0, bad = 0; const ok = (n, c) => { c ? pass++ : bad++; console.log((c ? 'ok   ' : 'FAIL ') + n) };
  const L = arcTable([[0, 0], [10, 0]]);
  ok('a straight two-point curve is as long as the line', Math.abs(L.length - 10) < 1e-6);
  ok('arcAt walks it by distance', arcAt(L, 2.5).every((v, k) => Math.abs(v - [2.5, 0][k]) < 1e-6) && arcAt(L, -1)[0] === 0 && arcAt(L, 99)[0] === 10);
  const C = arcTable([[0, 0, 0], [4, 0, 0], [4, 0.2, 0], [4, 6, 1]]);
  ok('the curve passes through both ends and close by every corner (within 5 cm here), sample i x 48 nearest point i', [[0, 0, 0], [4, 0, 0], [4, 0.2, 0], [4, 6, 1]].every((p, i) => { const q = C.pts[i * 48]; return Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < (i === 0 || i === 3 ? 1e-9 : 0.05) }));
  let step = [], prev = arcAt(C, 0); for (let i = 1; i <= 1000; i++) { const q = arcAt(C, C.length * i / 1000); step.push(Math.hypot(q[0] - prev[0], q[1] - prev[1], q[2] - prev[2])); prev = q }
  ok(`equal times give equal steps on an uneven curve (steps ${Math.min(...step).toFixed(4)} to ${Math.max(...step).toFixed(4)} m)`, Math.max(...step) / Math.min(...step) < 1.05);
  ok('centripetal: no loop at the close pair of points (never runs back past x = 4.05)', C.pts.every(p => p[0] < 4.05));
  { const corners = [[[0, 0], [3, 0], [3, 3]], [[0, 0], [3, 0], [3, 0.3]], [[0, 0], [0.3, 0], [0.3, 3]], [[0, 0], [3, 0], [3, 3], [0, 3]], [[-2, 0], [0, 0], [3, 0], [3, 3], [3, 5]]];
    let worst = 0; for (const P of corners) for (const q of arcTable(P).pts) worst = Math.max(worst, q[0] - 3, -q[1], P.length === 4 ? q[1] - 3 : 0);
    ok(`the curve stays inside a right-angle corner, never out past it (worst ${(worst * 100).toFixed(1)} cm outside)`, worst < 1e-9);
    const S = arcTable([[0, 0], [2, 0], [2, 2], [4, 2]]), mid = arcAt(S, S.length / 2);
    ok('it still rounds the corner on the inside (an S bend is a curve, not two right angles)', S.pts.some(q => q[0] < 2 - 0.05 && q[1] > 0.05) && Math.abs(mid[0] - 2) < 0.2); }
  ok('trapezoid starts at 0, ends at 1, keeps going up and is symmetric', trapezoid(0, 0.2) === 0 && Math.abs(trapezoid(1, 0.2) - 1) < 1e-12 && [...Array(99)].every((_, i) => trapezoid((i + 1) / 100, 0.2) > trapezoid(i / 100, 0.2)) && Math.abs(trapezoid(0.3, 0.2) + trapezoid(0.7, 0.2) - 1) < 1e-12);
  ok('trapezoid with no ramp is constant speed, and its speed is continuous at the ramp ends', trapezoid(0.37, 0) === 0.37 && Math.abs((trapezoid(0.2001, 0.2) - trapezoid(0.2, 0.2)) - (trapezoid(0.2, 0.2) - trapezoid(0.1999, 0.2))) < 1e-7);
  const box = []; for (const x of [0, 6]) for (const y of [0, 2.6]) for (const z of [0, -4]) box.push([x, y, z]);
  const s = fitShadow(box, [0.4, 1, 0.2]);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], back = (v => { const l = Math.hypot(...v); return v.map(x => x / l) })([0.4, 1, 0.2]);
  ok('fitShadow: the light sits on the light side of every corner, and far reaches past the farthest', box.every(c => dot(s.position, back) > dot(c, back)) && box.every(c => dot(s.position, back) - dot(c, back) < s.far));
  ok(`fitShadow: map size a power of two with texels about 2 cm or less (${s.mapSize}, ${s.texel} m)`, (s.mapSize & (s.mapSize - 1)) === 0 && s.texel <= 0.02 && s.normalBias > 0 && s.normalBias < 0.05);
  ok('fitShadow: a box 10 times wider asks for a bigger map, capped at max', fitShadow(box.map(c => c.map(v => v * 10)), [0.4, 1, 0.2]).mapSize === 4096 && fitShadow(box.map(c => c.map(v => v * 10)), [0.4, 1, 0.2], { max: 2048 }).mapSize === 2048);
  const r = restPose([0, 0, 0], 2, { fov: 40, fill: 0.8 });
  const ang = Math.asin(2 / r.distance) * 180 / Math.PI;
  ok(`restPose: the sphere fills 80 % of the shorter side (${(ang / 20 * 100).toFixed(1)} %)`, Math.abs(ang - 16) < 1e-3);
  ok('restPose: in front and to the right, above (az 35, el 20, z up)', r.position[0] > 0 && r.position[1] < 0 && r.position[2] > 0 && Math.abs(Math.atan2(r.position[2], Math.hypot(r.position[0], r.position[1])) * 180 / Math.PI - 20) < 0.01);
  ok('restPose and shortFov: 9:16 widens the vertical fov so the shorter side keeps 40', Math.abs(restPose([0, 0, 0], 1, { aspect: 9 / 16 }).fov - shortFov(40, 9 / 16)) < 1e-3 && shortFov(40, 9 / 16) > 60 && shortFov(40, 16 / 9) === 40);
  ok('every helper carries no outside names (it runs from its own text)', [arcTable, arcAt, trapezoid, fitShadow, restPose, shortFov].every(f => { try { const g = new Function(`return (${f.toString()})`)(); return typeof g === 'function' } catch { return false } })
    && new Function(`return (${restPose.toString()})`)()([0, 0, 0], 1, {}).distance > 0 && new Function(`return (${fitShadow.toString()})`)()(box, [0, 1, 0]).mapSize > 0);
  if (bad) throw new Error(`rig3d self-test: ${bad} failed, ${pass} passed`);
  return `rig3d self-test: ${pass} passed`;
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const [cmd, ...rest] = process.argv.slice(2);
  try {
    if (rest.length) throw new Error(`${cmd} takes nothing more, not "${rest.join(' ')}"`);
    if (cmd === 'demo') console.log(demo());
    else if (cmd === 'test') console.log(test());
    else throw new Error(cmd ? `unknown command ${cmd}: use demo or test` : 'no command: use demo or test');
  } catch (e) { console.error(/^rig3d/.test(e.message) ? e.message : 'rig3d: ' + e.message); process.exit(1) }
}
