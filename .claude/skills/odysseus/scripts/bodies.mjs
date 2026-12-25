#!/usr/bin/env node
// Things that really fall, bounce, roll and stack in a flat code film: a small 2D physics engine worked out once, before the film,
// and played back by time, so every frame can be drawn alone and every render is the same. Blender does this in 3D; this is for
// drawn, paper, stick-figure and data films (coins pouring into a jar, dominoes, a tower of boxes knocked over, letters dropping).
//   node scripts/bodies.mjs demo [--out <folder>]                a world to edit: world.json (a tower, a ball, a ramp)
//   node scripts/bodies.mjs bake world.json [--out <folder>]     works it out and writes
//        tracks.json   every body's x, y and angle on every frame, and hits: what struck what, when and how hard
//        film.html     a film page that plays it (window.film, render.mjs): the bodies as plain shapes, to check or restyle
//        cues.json     one sound cue per hit worth hearing: { t, what, loud 0 to 1 } for sounddesign.mjs or the edit
//        exit 2 when a body falls out of the picture without "leaves": true, starts inside another, or never comes to rest
//   node scripts/bodies.mjs test
// world.json: { "size": [1080, 1920], "seconds": 6, "fps": 30, "gravity": 9.81, "metre": 200,   (pixels in one metre: sets the feel of size)
//   "floor": 1700 (a y, or false), "walls": true,
//   "bodies": [ { "id": "ball", "shape": "circle", "r": 60, "x": 200, "y": 100, "vx": 300, "bounce": 0.6 },
//               { "id": "box1", "shape": "box", "w": 120, "h": 120, "x": 700, "y": 1640, "colour": "#c96" },
//               { "id": "ramp", "shape": "box", "w": 700, "h": 30, "x": 400, "y": 900, "angle": 20, "static": true } ] }
//   also per body: vy, spin (degrees a second), friction (0.5), density (1), "at": 1.5 (held still until then), "word": "text on it",
//   "leaves": true (it may go out of the picture), "repeat": 12 with "every": 0.15 and "spread": 80 (a pour: the same body again and again)
// In your own page: const T = await (await fetch('tracks.json')).json(); with K = kit(...): [x, y, a] = T.frames[id][Math.round(t * T.fps)].
// Ideas from planck.js, Box2D-lite and nape-js (MIT) (impulses solved in small steps); written fresh, no library.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAD = Math.PI / 180, SUB = 1 / 240, IT = 10, hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) };
const cross = (ax, ay, bx, by) => ax * by - ay * bx;
const verts = b => { const c = Math.cos(b.a), s = Math.sin(b.a), W = b.w / 2, H = b.h / 2; return [[-W, -H], [W, -H], [W, H], [-W, H]].map(([x, y]) => [b.x + x * c - y * s, b.y + x * s + y * c]) };

// contacts between two bodies: the normal points from A to B; depth is how far they overlap
export function collide(A, B) {
  if (A.shape === 'circle' && B.shape === 'circle') { const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy), r = A.r + B.r; if (d >= r) return null; const n = d ? [dx / d, dy / d] : [0, 1]; return { n, pts: [[A.x + n[0] * A.r, A.y + n[1] * A.r, r - d]] } }
  if (A.shape === 'circle') { const c = collide(B, A); return c && { n: [-c.n[0], -c.n[1]], pts: c.pts } }
  const VA = verts(A);
  if (B.shape === 'circle') { // the box in its own frame: the nearest point of it to the centre
    const c = Math.cos(A.a), s = Math.sin(A.a), dx = B.x - A.x, dy = B.y - A.y, lx = dx * c + dy * s, ly = -dx * s + dy * c, W = A.w / 2, H = A.h / 2, px = Math.max(-W, Math.min(W, lx)), py = Math.max(-H, Math.min(H, ly));
    let nx = lx - px, ny = ly - py, d = Math.hypot(nx, ny), depth;
    if (d > 0) { if (d >= B.r) return null; nx /= d; ny /= d; depth = B.r - d } else { const ex = W - Math.abs(lx), ey = H - Math.abs(ly); if (ex < ey) { nx = Math.sign(lx) || 1; ny = 0; depth = B.r + ex } else { nx = 0; ny = Math.sign(ly) || 1; depth = B.r + ey } }
    return { n: [nx * c - ny * s, nx * s + ny * c], pts: [[A.x + px * c - py * s, A.y + px * s + py * c, depth]] };
  }
  const VB = verts(B), faces = (P, Q) => { let best = { sep: -Infinity }; for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4], ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey), n = [ey / l, -ex / l]; let m = Infinity; for (const v of Q) m = Math.min(m, (v[0] - a[0]) * n[0] + (v[1] - a[1]) * n[1]); if (m > best.sep) best = { sep: m, i, n, a, b } } return best };
  const fa = faces(VA, VB); if (fa.sep >= 0) return null; const fb = faces(VB, VA); if (fb.sep >= 0) return null;
  const flip = fb.sep > fa.sep + 0.05, ref = flip ? fb : fa, Q = flip ? VA : VB, n = ref.n; // the face that overlaps least decides the push
  let ii = 0, low = Infinity; for (let i = 0; i < 4; i++) { const a = Q[i], b = Q[(i + 1) % 4], ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey), d = (ey / l) * n[0] + (-ex / l) * n[1]; if (d < low) { low = d; ii = i } }
  let seg = [Q[ii], Q[(ii + 1) % 4]]; const tx = -n[1], ty = n[0], clip = (S, nx, ny, o) => { const d = S.map(v => v[0] * nx + v[1] * ny - o), out = S.filter((_, k) => d[k] <= 0); if (d[0] * d[1] < 0) { const u = d[0] / (d[0] - d[1]); out.push([S[0][0] + (S[1][0] - S[0][0]) * u, S[0][1] + (S[1][1] - S[0][1]) * u]) } return out };
  const ta = ref.a[0] * tx + ref.a[1] * ty, tb = ref.b[0] * tx + ref.b[1] * ty, lo = Math.min(ta, tb), hi = Math.max(ta, tb);
  seg = clip(seg, tx, ty, hi); if (seg.length === 2) seg = clip(seg, -tx, -ty, -lo);
  const pts = seg.map(v => [v[0], v[1], -((v[0] - ref.a[0]) * n[0] + (v[1] - ref.a[1]) * n[1])]).filter(p => p[2] > 0);
  return pts.length ? { n: flip ? [-n[0], -n[1]] : n, pts } : null;
}

const NUM = (v, d) => v === undefined ? d : +v;
export function build(world) {
  const [W, H] = world.size || [1080, 1920], out = [], ids = new Set();
  const add = b => { if (ids.has(b.id)) throw Error(`Two bodies are called "${b.id}". Give each its own id.`); ids.add(b.id); out.push(b) };
  (world.bodies || []).forEach((q, k) => {
    if (!['box', 'circle'].includes(q.shape)) throw Error(`Body ${q.id || k + 1}: shape is "box" or "circle", not "${q.shape}".`);
    if (q.shape === 'circle' ? !(q.r > 0) : !(q.w > 0 && q.h > 0)) throw Error(`Body ${q.id || k + 1}: a ${q.shape} needs ${q.shape === 'circle' ? 'r' : 'w and h'}, in pixels.`);
    const n = Math.max(1, Math.round(q.repeat || 1));
    for (let i = 0; i < n; i++) { const id = (q.id || q.shape + (k + 1)) + (n > 1 ? '-' + (i + 1) : ''), area = q.shape === 'circle' ? Math.PI * q.r * q.r : q.w * q.h, m = area * NUM(q.density, 1) / 1e4, still = !!q.static;
      add({ id, shape: q.shape, r: q.r, w: q.w, h: q.h, x: +q.x + (n > 1 ? (hash(i + k * 31) - .5) * 2 * NUM(q.spread, 0) : 0), y: +q.y, a: NUM(q.angle, 0) * RAD + (n > 1 && q.spin ? hash(i * 7 + 3) * 6 : 0), vx: NUM(q.vx, 0), vy: NUM(q.vy, 0), va: NUM(q.spin, 0) * RAD,
        im: still ? 0 : 1 / m, ii: still ? 0 : 1 / (q.shape === 'circle' ? m * q.r * q.r / 2 : m * (q.w * q.w + q.h * q.h) / 12), bounce: NUM(q.bounce, .2), friction: NUM(q.friction, .5), static: still, at: NUM(q.at, 0) + i * NUM(q.every, 0), leaves: !!q.leaves, colour: q.colour || q.color, word: q.word, rest: 0, asleep: false }) }
  });
  const T = 400, edge = (id, x, y, w, h) => add({ id, shape: 'box', x, y, w, h, a: 0, vx: 0, vy: 0, va: 0, im: 0, ii: 0, bounce: 0, friction: .6, static: true, at: 0, edge: true });
  if (world.floor !== false) edge('floor', W / 2, NUM(world.floor, H) + T / 2, W * 5, T);
  if (world.walls) { edge('left wall', -T / 2, H / 2, T, H * 5); edge('right wall', W + T / 2, H / 2, T, H * 5) }
  return { W, H, bodies: out };
}
export function bake(world) {
  const { W, H, bodies: B } = build(world), fps = NUM(world.fps, 30), seconds = NUM(world.seconds, 5), metre = NUM(world.metre, 200), g = NUM(world.gravity, 9.81) * metre, slow = metre * .06, faults = [], hits = [], touching = new Map();
  if (!(fps > 0 && seconds > 0 && metre > 0)) throw Error('fps, seconds and metre must be more than 0.');
  for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { if (B[i].static && B[j].static || B[i].at || B[j].at) continue; const c = collide(B[i], B[j]); if (c && Math.max(...c.pts.map(p => p[2])) > 4) faults.push(`${B[i].id} starts inside ${B[j].id} by ${Math.round(Math.max(...c.pts.map(p => p[2])))} px: move one, or they burst apart`) }
  const N = Math.round(seconds * fps), frames = Object.fromEntries(B.filter(b => !b.edge).map(b => [b.id, []])), snap = () => { for (const b of B) if (!b.edge) frames[b.id].push([+b.x.toFixed(2), +b.y.toFixed(2), +b.a.toFixed(4)]) };
  let t = 0, step = 0; const per = Math.max(1, Math.round(1 / fps / SUB)), h = 1 / fps / per; snap();
  for (let f = 1; f <= N; f++) {
    for (let s = 0; s < per; s++, step++) {
      t = step * h; const live = B.filter(b => b.static || b.at <= t + 1e-9);
      for (const b of live) if (!b.static && !b.asleep) b.vy += g * h;
      const C = []; for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
        const P = live[i], Q = live[j]; if ((P.static || P.asleep) && (Q.static || Q.asleep)) continue;
        const R = b => b.shape === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2; if (Math.abs(P.x - Q.x) > R(P) + R(Q) || Math.abs(P.y - Q.y) > R(P) + R(Q)) continue;
        const c = collide(P, Q); if (!c) continue; const key = P.id + '|' + Q.id, e = Math.max(P.bounce, Q.bounce), mu = Math.sqrt(P.friction * Q.friction), n = c.n; let hard = 0;
        for (const [x, y, d] of c.pts) { const ra = [x - P.x, y - P.y], rb = [x - Q.x, y - Q.y], vn = (Q.vx - Q.va * rb[1] - P.vx + P.va * ra[1]) * n[0] + (Q.vy + Q.va * rb[0] - P.vy - P.va * ra[0]) * n[1], ran = cross(...ra, ...n), rbn = cross(...rb, ...n), tn = [-n[1], n[0]], rat = cross(...ra, ...tn), rbt = cross(...rb, ...tn);
          hard = Math.max(hard, -vn); C.push({ P, Q, n, tn, ra, rb, mu, jn: 0, jt: 0, kn: 1 / (P.im + Q.im + ran * ran * P.ii + rbn * rbn * Q.ii), kt: 1 / (P.im + Q.im + rat * rat * P.ii + rbt * rbt * Q.ii), bias: Math.max(0, d - .5) * .2 / h * .5, back: -vn > metre * .5 ? -vn * e : 0 }) }
        const last = touching.get(key); if (hard > metre * .35 && (last === undefined || t - last > .08)) hits.push({ t: +t.toFixed(3), a: P.id, b: Q.id, speed: Math.round(hard), x: Math.round(c.pts[0][0]), y: Math.round(c.pts[0][1]) }); touching.set(key, t);
        for (const [m, o] of [[P, Q], [Q, P]]) if (m.asleep && (hard > slow * 2 || (!o.static && !o.asleep && Math.hypot(o.vx, o.vy) > slow * 3))) { m.asleep = false; m.rest = 0 }
      }
      const push = (c, x, y) => { const { P, Q, ra, rb } = c; if (!P.asleep) { P.vx -= x * P.im; P.vy -= y * P.im; P.va -= cross(...ra, x, y) * P.ii } if (!Q.asleep) { Q.vx += x * Q.im; Q.vy += y * Q.im; Q.va += cross(...rb, x, y) * Q.ii } };
      for (let k = 0; k < IT; k++) for (const c of C) { const { P, Q, n, tn, ra, rb } = c, dv = () => [Q.vx - Q.va * rb[1] - P.vx + P.va * ra[1], Q.vy + Q.va * rb[0] - P.vy - P.va * ra[0]];
        let v = dv(), j = c.kn * (-(v[0] * n[0] + v[1] * n[1]) + Math.max(c.bias, c.back)), o = c.jn; c.jn = Math.max(0, o + j); j = c.jn - o; push(c, n[0] * j, n[1] * j);
        v = dv(); j = -c.kt * (v[0] * tn[0] + v[1] * tn[1]); o = c.jt; const m = c.mu * c.jn; c.jt = Math.max(-m, Math.min(m, o + j)); j = c.jt - o; push(c, tn[0] * j, tn[1] * j) }
      const held = new Set(C.flatMap(c => [c.P.id, c.Q.id]));
      for (const b of live) { if (b.static || b.asleep) continue; if (held.has(b.id)) { b.va *= 1 - .8 * h; b.vx *= 1 - .2 * h } b.x += b.vx * h; b.y += b.vy * h; b.a += b.va * h;
        const R = b.shape === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2; b.rest = held.has(b.id) && Math.hypot(b.vx, b.vy) < slow && Math.abs(b.va) * R < slow ? b.rest + h : 0; if (b.rest > .4) { b.asleep = true; b.vx = b.vy = b.va = 0 } }
      // what a sleeping thing stood on has gone: it wakes
      if (step % 12 === 0) for (const b of live) if (b.asleep && !live.some(q => { if (q === b || (!q.static && !q.asleep)) return false; const c = collide({ ...b, y: b.y + 2 }, q); return !!c })) { b.asleep = false; b.rest = 0 }
    }
    snap();
  }
  for (const b of B) { if (b.edge || b.static) continue; const R = b.shape === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2, gone = b.x + R < 0 || b.x - R > W || b.y - R > H; if (gone && !b.leaves) faults.push(`${b.id} ends outside the picture (${Math.round(b.x)}, ${Math.round(b.y)}): add "walls": true, a floor, or "leaves": true`);
    else if (!gone && !b.asleep && !b.leaves) faults.push(`${b.id} is still moving at the end: the cut lands mid-move; add seconds, or "leaves": true if that is meant`) }
  return { fps, seconds, size: [W, H], floor: world.floor === false ? null : NUM(world.floor, H), bodies: B.filter(b => !b.edge).map(({ id, shape, r, w, h, colour, word, static: st }) => ({ id, shape, r, w, h, colour, word, static: st })), frames, hits, faults };
}
// one cue a hit, the hardest first in any 60 ms, never a hundred clicks at once
export function cuesOf(T) { const top = Math.max(1, ...T.hits.map(h => h.speed)), out = []; for (const h of T.hits) { const loud = +(h.speed / top).toFixed(2); if (loud < .12) continue; const last = out.at(-1); if (last && h.t - last.t < .06) { if (loud > last.loud) out[out.length - 1] = { t: h.t, what: `${h.a} hits ${h.b}`, loud }; continue } out.push({ t: h.t, what: `${h.a} hits ${h.b}`, loud }) } return out }
export const page = T => `<!DOCTYPE html><meta charset="utf-8"><title>bodies</title><style>html,body{margin:0;background:#f4efe6;overflow:hidden}canvas{display:block}</style><canvas></canvas><script>
// made by scripts/bodies.mjs: the moves are data, worked out once; change the drawing, not the moves
const T = ${JSON.stringify(T).replace(/</g, '\\u003c')};
const cv = document.querySelector('canvas'), c = cv.getContext('2d'), INK = '#1c1a17', PICK = ['#d9573f', '#e9a23b', '#3f7d8c', '#7a9e5f', '#8a5a83'];
const draw = t => { cv.width = innerWidth; cv.height = innerHeight; const k = Math.min(cv.width / T.size[0], cv.height / T.size[1]); c.fillStyle = '#f4efe6'; c.fillRect(0, 0, cv.width, cv.height); c.translate((cv.width - T.size[0] * k) / 2, (cv.height - T.size[1] * k) / 2); c.scale(k, k);
  c.lineWidth = 6; c.lineJoin = c.lineCap = 'round'; c.strokeStyle = INK; if (T.floor !== null) { c.beginPath(); c.moveTo(0, T.floor + 3); c.lineTo(T.size[0], T.floor + 3); c.stroke() }
  const f = Math.max(0, Math.min(T.seconds * T.fps, t * T.fps)), i = Math.floor(f + 1e-6), u = f - i;
  T.bodies.forEach((b, n) => { const F = T.frames[b.id], p = F[Math.min(i, F.length - 1)], q = F[Math.min(i + 1, F.length - 1)], [x, y, a] = p.map((v, m) => v + (q[m] - v) * Math.max(0, u)); c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = b.colour || (b.static ? '#b8ab95' : PICK[n % PICK.length]); c.beginPath(); if (b.shape === 'circle') { c.arc(0, 0, b.r - 3, 0, 7) } else c.rect(-b.w / 2 + 3, -b.h / 2 + 3, b.w - 6, b.h - 6); c.fill(); c.stroke();
    if (b.shape === 'circle' && !b.word) { c.beginPath(); c.moveTo(0, 0); c.lineTo(b.r - 3, 0); c.stroke() } if (b.word) { c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; const m = b.shape === 'circle' ? b.r * 1.5 : b.w * .8; let s = (b.shape === 'circle' ? b.r : b.h * .7); c.font = '700 ' + s + 'px sans-serif'; s *= Math.min(1, m / c.measureText(b.word).width); c.font = '700 ' + s + 'px sans-serif'; c.fillText(b.word, 0, 0) } c.restore() }) };
window.film = { seconds: T.seconds, ready: Promise.resolve(), draw }; draw(0);
</script>
`;
export const DEMO = { size: [1080, 1920], seconds: 6, fps: 30, gravity: 9.81, metre: 200, floor: 1700, walls: true, bodies: [
  { id: 'ramp', shape: 'box', w: 360, h: 30, x: 130, y: 1300, angle: 18, static: true }, { id: 'ball', shape: 'circle', r: 60, x: 70, y: 800, vx: 130, bounce: .1, density: 8, at: .3 },
  ...[0, 1, 2, 3, 4].map(i => ({ id: 'box' + (i + 1), shape: 'box', w: 100, h: 100, x: 470, y: 1650 - i * 100, word: 'TOWER'[4 - i] }))] };

function selfTest() {
  let bad = 0; const T = (ok, name, got) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : '\n     ' + JSON.stringify(got).slice(0, 400))) };
  // a real fall: 5 m under 9.81 takes 1.01 s
  let r = bake({ size: [1000, 1200], seconds: 3, fps: 60, metre: 200, floor: 1100, bodies: [{ id: 'b', shape: 'circle', r: 50, x: 500, y: 50, bounce: 0 }] });
  T(Math.abs(r.hits[0].t - 1.01) < .03, 'a 5 m fall lands after 1.01 s', r.hits[0]); T(!r.faults.length && Math.abs(r.frames.b.at(-1)[1] - 1050) < 2, 'it comes to rest on the floor', [r.faults, r.frames.b.at(-1)]);
  r = bake({ size: [1000, 1200], seconds: 1.8, fps: 60, metre: 200, floor: 1100, bodies: [{ id: 'b', shape: 'circle', r: 50, x: 500, y: 550, bounce: .5, leaves: true }] });
  const top = Math.min(...r.frames.b.slice(Math.ceil(r.hits[0].t * 60) + 1).map(p => p[1])); T(Math.abs((1050 - top) / 500 - .25) < .04, 'bounce 0.5 comes back to a quarter of the height', top);
  // a tower stands
  r = bake({ size: [1000, 1200], seconds: 4, fps: 30, floor: 1100, bodies: Array.from({ length: 6 }, (_, i) => ({ id: 'b' + i, shape: 'box', w: 100, h: 100, x: 500, y: 1050 - i * 100 })) });
  T(!r.faults.length && Object.values(r.frames).every(F => Math.abs(F.at(-1)[0] - 500) < 3 && Math.abs(F.at(-1)[2]) < .02), 'a tower of six boxes stands still', [r.faults, Object.values(r.frames).map(F => F.at(-1))]);
  // friction: a box holds on a 20 degree ramp at friction 0.6 and slides at 0.1
  const ramp = m => { const q = bake({ size: [1000, 1200], seconds: 2, fps: 30, floor: false, bodies: [{ id: 'r', shape: 'box', w: 900, h: 20, x: 500, y: 700, angle: 20, static: true, friction: m }, { id: 'b', shape: 'box', w: 60, h: 60, x: 500 + 40.5 * Math.sin(20 * RAD), y: 700 - 40.5 * Math.cos(20 * RAD), angle: 20, friction: m, leaves: true }] }); return Math.abs(q.frames.b.at(-1)[0] - q.frames.b[0][0]) };
  T(ramp(.6) < 6 && ramp(.1) > 150, 'a box holds on a rough ramp and slides on a smooth one', [ramp(.6), ramp(.1)]);
  // the demo: the ball rolls down and knocks the tower
  r = bake(DEMO); const moved = [1, 2, 3, 4, 5].filter(i => Math.hypot(r.frames['box' + i].at(-1)[0] - 470, r.frames['box' + i].at(-1)[1] - (1650 - (i - 1) * 100)) > 40);
  T(r.hits.some(h => /ball/.test(h.a + h.b) && /box/.test(h.a + h.b)) && r.hits.some(h => /ball/.test(h.a + h.b) && /ramp/.test(h.a + h.b)) && r.frames.ramp && moved.length >= 2 && !r.faults.length, 'the demo ball rolls down the ramp and knocks the tower over', [moved, r.faults, r.hits.slice(0, 5)]);
  const deep = r.bodies.filter(b => !b.static).flatMap((a, i, L) => L.slice(i + 1).map(b => { const at = q => ({ ...q, x: r.frames[q.id].at(-1)[0], y: r.frames[q.id].at(-1)[1], a: r.frames[q.id].at(-1)[2] }), c = collide(at(a), at(b)); return c ? Math.max(...c.pts.map(p => p[2])) : 0 })); T(Math.max(0, ...deep) < 6, 'nothing ends inside another thing', deep);
  T(JSON.stringify(bake(DEMO)) === JSON.stringify(r), 'the same world bakes to the same moves', 0);
  const cues = cuesOf(r); T(cues.length && cues.every((c, i) => c.loud <= 1 && (!i || c.t - cues[i - 1].t >= .06)), 'sound cues come one at a time, loudest 1', cues.slice(0, 4));
  // a pour, and the planted faults
  r = bake({ size: [600, 900], seconds: 6, fps: 30, floor: 850, walls: true, bodies: [{ id: 'coin', shape: 'circle', r: 24, x: 300, y: 60, repeat: 20, every: .12, spread: 60 }] });
  T(r.bodies.length === 20 && r.bodies.every(b => { const p = r.frames[b.id].at(-1); return p[0] > 20 && p[0] < 580 && p[1] < 830 }), 'a pour of 20 coins stays in the box', r.faults);
  r = bake({ size: [600, 900], seconds: 2, fps: 30, floor: 850, bodies: [{ id: 'ball', shape: 'circle', r: 30, x: 300, y: 800, vx: 900 }, { id: 'p', shape: 'box', w: 100, h: 100, x: 100, y: 790 }, { id: 'q', shape: 'box', w: 100, h: 100, x: 150, y: 790 }] });
  T(r.faults.some(f => /ball ends outside/.test(f)) && r.faults.some(f => /p starts inside q by 50/.test(f)), 'planted faults: a ball that leaves and a box that starts inside another are named', r.faults);
  let e = ''; try { bake({ bodies: [{ id: 'x', shape: 'triangle' }] }) } catch (x) { e = x.message } T(/shape is "box" or "circle"/.test(e), 'an unknown shape is refused in plain words', e);
  if (bad) { console.log(`bodies self-test: ${bad} failed`); process.exit(1) } console.log('bodies self-test: ok');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf('--' + k); return i < 0 ? null : a.splice(i, 2)[1] }, out = opt('out'), cmd = a[0];
  if (cmd === 'test') selfTest();
  else if (cmd === 'demo') { const d = path.resolve(out || 'bodies'); fs.mkdirSync(d, { recursive: true }); const f = path.join(d, 'world.json'); if (fs.existsSync(f)) { console.error(f + ' is already there; not overwritten.'); process.exit(1) } fs.writeFileSync(f, JSON.stringify(DEMO, null, 1)); console.log(`Wrote ${f}. Edit it, then: node scripts/bodies.mjs bake ${f}`) }
  else if (cmd === 'bake' && a[1] && fs.existsSync(a[1])) {
    const T = bake(JSON.parse(fs.readFileSync(a[1], 'utf8'))), d = path.resolve(out || path.dirname(a[1])), { faults, ...data } = T; fs.mkdirSync(d, { recursive: true });
    const cues = cuesOf(T); fs.writeFileSync(path.join(d, 'tracks.json'), JSON.stringify(data)); fs.writeFileSync(path.join(d, 'cues.json'), JSON.stringify(cues, null, 1)); fs.writeFileSync(path.join(d, 'film.html'), page(data));
    for (const f of faults) console.log('REFUSED ' + f);
    console.log(`Bodies: ${T.bodies.length} over ${T.seconds} s, ${T.hits.length} hits, ${cues.length} sound cues${cues.length ? ` (first ${cues[0].t} s: ${cues[0].what})` : ''}. Wrote tracks.json, cues.json and film.html in ${d}. Look: node scripts/render.mjs ${path.join(d, 'film.html')} look.jpg --shape ${T.size.join('x')} --still 1,2,3`);
    process.exit(faults.length ? 2 : 0);
  } else { console.log('node scripts/bodies.mjs demo [--out <folder>] | bake world.json [--out <folder>] | test'); process.exit(1) }
}
