#!/usr/bin/env node
// Flocks made in our own code: starling murmurations, birds crossing the sky, fish schools, insect swarms and top-down crowds,
// as film pages the renderer records. Free: no AI, no credits, no installs.
//   node scripts/flock.mjs kinds
//        lists the kinds (one line each) with their default count and colours.
//   node scripts/flock.mjs make <kind> --out <folder> [--count 300] [--seconds 10] [--size 1080x1920] [--seed 1]
//                              [--palette "#bg,#bird"] [--path "x,y x,y ..."]
//        writes <folder>/film.html: a Canvas 2D flock on a page that keeps the film contract
//        (window.film = { seconds, ready, draw(t) }), so render.mjs records it like any film; prints the render command.
//        Every kind is the same three rules (separation, alignment, cohesion) with its own weights, speeds, sight radius
//        and marks that face their heading. Starlings are the exception: a thin 3D sheet (7 nearest neighbours) seen by
//        a fixed camera as it banks, drawn as plain faint dots, so its folds go dark where it turns edge-on. Fish flash as they turn and wiggle their tails, swarms jitter, crowds walk and sway.
//        --path: waypoints as fractions of the frame (0,0 top left, 1,1 bottom right; a little outside is off screen).
//        An attractor passes waypoint k at k/(n-1) of the clip and the flock steers after it, so a flock can be sent
//        somewhere on cue; repeat a point to hold it there. Each kind has its own default path (fish pass a rock).
//        Deterministic and seekable: the page simulates with a fixed step (60 a second) from before t = 0 with a seeded
//        random generator and keeps a checkpoint every half second, so draw(t) gives the same picture for the same t,
//        in any order, including after a jump back. Same seed, same flock.
//   node scripts/flock.mjs make life --out <folder> [--types 6] [--count 2000] [--matrix random|"<rows>"] [--seed 1]
//                              [--dims 2|3] [--seconds 10] [--size 1080x1920] [--palette "#bg,#type1,#type2,..."]
//        particle life: types that attract or repel each other by a matrix (row i says how type i feels each type,
//        -1 to 1, rows split by ";"), forming cells and creatures that chase. Plain JS, no WebGPU needed, on a torus;
//        --dims 3 adds depth (far particles smaller and fainter). Deterministic and seekable like the flocks.
//   node scripts/flock.mjs test        self-check in Node, no browser (the page check runs if a browser starts, else skips)
// Interactive: every page also sets window.film.params (the 3 to 6 settings a viewer may change, each with live: true or
// false) and window.film.set({ name: value }), which rebuilds the simulation from 0 and draws the current t again. Flocks:
// count, separation, alignment, cohesion, speed, seed. Life: matrix seed, friction, radius, count (types is set when made).
// The simulation is one function, flockCore(): the tool runs it in Node and inlines its source text into the page, so
// both run the exact same code.
// Built from: kreptiliri/murmuration (MIT), the boids rules in boids.py and PHYSICS.md (ported, commit
// bb5872d46ba77525a7d6ec66cee0e7b08cd277ba); Craig Reynolds' boids (1987); kajukabla/3d-life-sim (MIT, commit
// c482627d7c966053d060c6043fd16851eaa337dc), its species_affinity matrix generator (ported bit for bit; see
// vendor/particle-life/SOURCE.md); the particle-life force curve as in Jeffrey Ventrella's Clusters and Tom Mohr's
// particle life (the idea, our own code).
// What is ported as is: soft-edged neighbour weights, the capped 1/d separation, the weighted means divided by
// max(sum of weights, 1), alignment minus min(sum, 1) times the bird's own velocity, cohesion over its radius, the
// per-rule force cap and the speed floor and ceiling, all rules reading the same unchanged state. What is ours: an
// open frame instead of a torus, a grid for neighbours, 1/d measured with the separation radius at 4 (boids.py: 20),
// alignment in units of the top speed, a separate cap for separation, and the film's extras (path attractor with a
// zone where its pull fades, soft frame walls, the fish rock, wander, and bodies: two marks closer than a body width
// are pushed apart after each step) added after the three rules.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

class Refuse extends Error { constructor(m, exit = 1) { super(m); this.exit = exit } }
const fail = m => { throw new Refuse(m) };

// ---------- the simulation core: self-contained, because its source text is inlined into the page ----------
export function flockCore() {
  // World units: the short side of the frame is 100. Speeds in units a second.
  const KINDS = {
    // starlings are their own 3D simulation (makeStarlings below): a broad thin sheet, 7 nearest neighbours, seen by a
    // fixed camera as it banks and turns. Sizes are fractions of the frame width (len, across, depth); sep and floor are
    // fractions of the mean spacing between birds
    starlings: { line: 'a murmuration: thousands of starlings in a thin 3D sheet that banks and folds into dark waves as a falcon cuts through it', count: 12000, dotPx: 2, alpha: 0.55,
      len: 0.7, across: 0.42, depth: 0.075, sep: 0.9, wSep: 2, wAli: 2.5, wCoh: 0.6, kh: 0.25, kL: 2, kEnv: 2, accel: 30, cruise: 10, min: 7, max: 13,
      fold: 0.045, warm: 4, falcon: 1, floor: 0.3, coh: 3, shape: 'starling', path: '0.5,0.48', palette: ['#d9d5ca', '#1b1918'] },
    birds: { line: 'a loose flock of birds crossing the frame, wings beating', count: 40,
      sep: 6, ali: 16, coh: 30, soft: 0.25, sepCap: 5, sepMax: 1, maxForce: 0.3, wSep: 1.8, wAli: 0.8, wCoh: 1, accel: 30, min: 13, max: 20,
      seek: 0.5, arrive: 0, walls: 0, margin: 0, noise: 0.08, warm: 3, aim: 1, core: 2, floor: 1.5, shape: 'gull',
      path: '0.08,0.62 1.3,0.36', palette: ['#e6e1d6', '#2a2724'] },
    fish: { line: 'a school of fish that splits around a rock and joins again', count: 220,
      sep: 2.2, ali: 5, coh: 8, soft: 0.25, sepCap: 5, sepMax: 1, maxForce: 0.3, wSep: 1.6, wAli: 1.1, wCoh: 0.35, accel: 45, min: 9, max: 16,
      seek: 0.3, arrive: 0, walls: 0, margin: 0, noise: 0, warm: 3, core: 0.9, floor: 0.4, shape: 'fish', rock: [0.5, 0.48, 11],
      path: '0.5,0.12 0.5,0.92', palette: ['#1e454c', '#d7e0da'] },
    swarm: { line: 'an insect swarm (or drones): loose, jittery, held round a point', count: 260,
      sep: 2.5, ali: 3, coh: 10, soft: 0.25, sepCap: 20, sepMax: 2, maxForce: 0.3, wSep: 1.4, wAli: 0.25, wCoh: 0.5, accel: 60, min: 4, max: 14,
      seek: 0.5, zone: 14, arrive: 0, walls: 0.6, margin: 8, noise: 0.6, warm: 2, core: 0.35, floor: 0.1, shape: 'insect',
      path: '0.48,0.45 0.55,0.5 0.46,0.56 0.52,0.47', palette: ['#ece7dc', '#23201c'] },
    crowd: { line: 'people seen from above, walking together, slow, keeping their distance', count: 120,
      sep: 5.5, ali: 6, coh: 12, soft: 0.25, sepCap: 5, sepMax: 1, maxForce: 0.3, wSep: 2.5, wAli: 0.5, wCoh: 0.2, accel: 12, min: 0, max: 6,
      seek: 0.5, arrive: 0, march: 0.12, walls: 0.6, margin: 6, noise: 0.1, warm: 2, aim: 1, core: 2.4, floor: 1.8, shape: 'person',
      path: '0.5,0.68 0.5,0.34', palette: ['#cdc6b8', '#2d2926'] },
  };

  // life is not a flock (no three rules): its own kind, listed with the others
  const LIFE = { line: 'particle life: types that attract or repel each other by a matrix, forming cells and creatures (2D or 3D)', count: 2000, types: 6,
    palette: ['#141310', '#e8c26a', '#d0643c', '#8fb87a', '#e9e2d0', '#6fa3a0', '#b9895c', '#c9b04a', '#a65d4d'] };

  // a seeded random generator (mulberry32) and a stateless hash for per-step noise, so checkpoints need no generator state
  const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } };
  const hash = (a, b) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b + 0x632be5ab) | 0, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15; return (h >>> 0) / 4294967296 };

  // "x,y x,y" to [[x,y], ...]; null if malformed
  const parsePath = s => { const p = String(s).trim().split(/\s+/).map(q => q.split(',').map(Number)); return p.length && p.every(q => q.length === 2 && q.every(Number.isFinite)) ? p : null };

  // the attractor: uniform Catmull-Rom through the waypoints, waypoint k at k/(n-1) of the clip, a straight line beyond both
  // ends (before t = 0 it comes in along the first segment, so the flock is already under way when the clip starts)
  function attractor(pts, t, seconds) {
    const n = pts.length; if (n === 1) return pts[0].slice();
    const T = seconds / (n - 1), P = i => i < 0 ? [2 * pts[0][0] - pts[1][0], 2 * pts[0][1] - pts[1][1]] : i >= n ? [2 * pts[n - 1][0] - pts[n - 2][0], 2 * pts[n - 1][1] - pts[n - 2][1]] : pts[i];
    if (t <= 0) return [pts[0][0] + (pts[1][0] - pts[0][0]) / T * t, pts[0][1] + (pts[1][1] - pts[0][1]) / T * t];
    if (t >= seconds) { const a = pts[n - 2], b = pts[n - 1], e = t - seconds; return [b[0] + (b[0] - a[0]) / T * e, b[1] + (b[1] - a[1]) / T * e] }
    const u = t / T, k = Math.min(n - 2, Math.floor(u)), f = u - k, p0 = P(k - 1), p1 = P(k), p2 = P(k + 1), p3 = P(k + 2), f2 = f * f, f3 = f2 * f;
    return [0, 1].map(c => 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * f + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * f2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * f3));
  }

  // the soft edge of boids.py: weight 1 up to (1 - soft) * r, falling in a straight line to 0 at r
  const RING = [0, 0, -1, 0, 1, 0, 0, -1, 0, 1, -1, -1, 1, -1, -1, 1, 1, 1]; // a grid cell, then the eight round it
  const edge = (d, r, soft) => d >= r ? 0 : soft === 0 ? 1 : Math.min(1, (r - d) / (soft * r));

  // ---------- starlings: a thin 3D sheet seen by a fixed camera ----------
  // Each bird heeds its 7 nearest neighbours (topological, as Ballerini et al. 2008 measured in real starling flocks):
  // a short push apart, alignment (the strongest rule) and a gentle pull together. A soft layer spring keeps the flock a
  // thin sheet, about 9 times wider than deep, with a slow fold travelling through it; a soft rim keeps its outline;
  // nothing pulls a bird to a point. The camera follows the flock's centre (the "roost spring" acts on the centre only)
  // and the sheet banks and turns slowly, so at times it is seen edge-on: a fold seen edge-on is many birds deep along
  // the line of sight, and the plain semi-opaque dots go near-black there by themselves. The falcon dives through the
  // sheet and every bird near it flees: a hole opens and a flash of turning spreads round it.
  function makeStarlings(o = {}) {
    const K = Object.assign({}, KINDS.starlings, o.params || {}), spd = o.speed || 1;
    const w = o.w || 1080, h = o.h || 1920, sc = 100 / Math.min(w, h), W = w * sc, H = h * sc;
    const N = o.count || K.count, seconds = o.seconds || 10, seed = o.seed === undefined ? 1 : o.seed, rate = 60, dt = 1 / rate;
    const warm = o.warm === undefined ? K.warm : o.warm; if (o.falcon !== undefined) K.falcon = o.falcon ? 1 : 0;
    // sizes are of the frame width, but in a wide frame of a width the height can hold (so 16:9 keeps the sheet in frame)
    const B0 = Math.min(W, 1.4 * H), L = K.len * B0, A = K.across * B0, T = K.depth * B0, sp = Math.cbrt(Math.PI / 4 * L * A * T / N), sepR = K.sep * sp;
    const v0 = K.cruise * spd, vmin = K.min * spd, vmax = K.max * spd, FR = 0.1 * B0, fa = K.fold * B0;
    const FIELDS = ['x', 'y', 'z', 'vx', 'vy', 'vz'], S = {}, nx = {}, st = { x: new Float64Array(N), y: new Float64Array(N), vx: new Float64Array(N), vy: new Float64Array(N) };
    for (const f of FIELDS) { S[f] = new Float64Array(N); nx[f] = new Float64Array(N) }
    const r = rng(seed * 2654435761 + 12345);
    for (let i = 0; i < N; i++) { const a = r() * 2 * Math.PI, q = Math.sqrt(r()); S.x[i] = Math.cos(a) * q * L / 2; S.z[i] = Math.sin(a) * q * A / 2; S.y[i] = (r() - 0.5) * T;
      // o.scatter: every bird starts heading its own way (for the order test); otherwise the flock starts flying one way
      const u = r() * 2 - 1, ph = r() * 2 * Math.PI, sq = Math.sqrt(1 - u * u), dx = o.scatter ? sq * Math.cos(ph) : 1, dy = o.scatter ? u : (r() - 0.5) * 0.3, dz = o.scatter ? sq * Math.sin(ph) : (r() - 0.5) * 0.3, m = Math.hypot(dx, dy, dz);
      S.vx[i] = dx / m * v0; S.vy[i] = dy / m * v0; S.vz[i] = dz / m * v0 }
    // the fold: the layer the birds keep to, a slow wave travelling along the sheet
    const fold = (x, z, t) => fa * Math.sin(2 * Math.PI * (x / (0.8 * L) - t / 6)) * Math.cos(Math.PI * 0.5 * z / A);
    // the falcon, relative to the flock's centre: a fast pass through the sheet, along it and across it
    const falconLocal = t => { const x = 0.42 * L * Math.sin(2 * Math.PI * t / 8.5), z = 0.32 * A * Math.sin(2 * Math.PI * t / 5.3 + 1); return [x, fold(x, z, t), z] };
    // the turn and the bank of the whole sheet, and where on screen its centre is (the roost), all slow and smooth
    const bank = t => 0.2 + 1.05 * Math.sin(2 * Math.PI * t / 9 + 0.3), yaw = t => 0.55 * Math.sin(2 * Math.PI * t / 13 + 1) + 0.35 * Math.sin(2 * Math.PI * t / 7.3);
    const roost = t => [W * (0.5 + 0.03 * Math.sin(0.37 * t + 0.5)), H * (0.47 + 0.02 * Math.sin(0.29 * t + 2))], Fc = 3 * B0;
    let n = 0, cx = 0, cy = 0, cz = 0; const marks = new Map(), every = 30;
    const save = () => { const c = {}; for (const f of FIELDS) c[f] = S[f].slice(); marks.set(n, c) };
    const load = k => { const c = marks.get(k); for (const f of FIELDS) S[f].set(c[f]); n = k };
    save();
    const centre = () => { cx = cy = cz = 0; for (let i = 0; i < N; i++) { cx += S.x[i] / N; cy += S.y[i] / N; cz += S.z[i] / N } };
    const g = Math.max(sepR, 1.6 * sp), head = [], next = new Int32Array(N), bd = new Float64Array(7), bi = new Int32Array(7);
    function step() {
      const t = n / rate - warm, { x, y, z, vx, vy, vz } = S; centre();
      let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
      for (let i = 0; i < N; i++) { x0 = Math.min(x0, x[i]); x1 = Math.max(x1, x[i]); y0 = Math.min(y0, y[i]); y1 = Math.max(y1, y[i]); z0 = Math.min(z0, z[i]); z1 = Math.max(z1, z[i]) }
      const c = Math.max(g, (x1 - x0) / 96, (y1 - y0) / 96, (z1 - z0) / 96), nx_ = Math.floor((x1 - x0) / c) + 1, ny_ = Math.floor((y1 - y0) / c) + 1, nz_ = Math.floor((z1 - z0) / c) + 1;
      head.length = nx_ * ny_ * nz_; head.fill(-1);
      const gi = (a, lo, m) => Math.min(m - 1, Math.floor((a - lo) / c));
      for (let i = 0; i < N; i++) { const k = (gi(z[i], z0, nz_) * ny_ + gi(y[i], y0, ny_)) * nx_ + gi(x[i], x0, nx_); next[i] = head[k]; head[k] = i }
      const [fx0, fy0, fz0] = falconLocal(t), fpx = cx + fx0, fpy = cy + fy0, fpz = cz + fz0;
      for (let i = 0; i < N; i++) {
        // the 7 nearest, from the 27 cells round this one
        let cnt = 0; const ax = gi(x[i], x0, nx_), ay = gi(y[i], y0, ny_), az = gi(z[i], z0, nz_);
        for (let kz = Math.max(0, az - 1); kz <= Math.min(nz_ - 1, az + 1); kz++) for (let ky = Math.max(0, ay - 1); ky <= Math.min(ny_ - 1, ay + 1); ky++) for (let kx = Math.max(0, ax - 1); kx <= Math.min(nx_ - 1, ax + 1); kx++)
          for (let j = head[(kz * ny_ + ky) * nx_ + kx]; j >= 0; j = next[j]) { if (j === i) continue; const d2 = (x[i] - x[j]) ** 2 + (y[i] - y[j]) ** 2 + (z[i] - z[j]) ** 2;
            if (cnt < 7 || d2 < bd[6]) { let p = Math.min(cnt, 6); while (p > 0 && bd[p - 1] > d2) { bd[p] = bd[p - 1]; bi[p] = bi[p - 1]; p-- } bd[p] = d2; bi[p] = j; if (cnt < 7) cnt++ } }
        let sx = 0, sy = 0, sz = 0, lx = 0, ly = 0, lz = 0, hx = 0, hy = 0, hz = 0;
        for (let q = 0; q < cnt; q++) { const j = bi[q], d = Math.sqrt(bd[q]) || 1e-9, dx = x[i] - x[j], dy = y[i] - y[j], dz = z[i] - z[j];
          if (d < sepR) { const k = (sepR - d) / sepR / d; sx += dx * k; sy += dy * k; sz += dz * k }
          lx += vx[j]; ly += vy[j]; lz += vz[j]; hx -= dx; hy -= dy; hz -= dz }
        const m = Math.max(1, cnt);
        let ax_ = sx * K.wSep + (lx / m - vx[i]) / vmax * K.wAli * (cnt ? 1 : 0) + Math.max(-1, Math.min(1, hx / m / sp)) * K.wCoh;
        let ay_ = sy * K.wSep + (ly / m - vy[i]) / vmax * K.wAli * (cnt ? 1 : 0) + Math.max(-1, Math.min(1, hy / m / sp)) * K.wCoh;
        let az_ = sz * K.wSep + (lz / m - vz[i]) / vmax * K.wAli * (cnt ? 1 : 0) + Math.max(-1, Math.min(1, hz / m / sp)) * K.wCoh;
        // keep flying along the sheet (weak), keep to the layer (the fold), stay inside the outline (only past it)
        ax_ += (v0 - vx[i]) / vmax * K.kh; ay_ += -vy[i] / vmax * K.kh; az_ += -vz[i] / vmax * K.kh;
        ay_ += -Math.max(-2, Math.min(2, (y[i] - cy - fold(x[i] - cx, z[i] - cz, t)) / T)) * K.kL;
        const ex = (x[i] - cx) / (L / 2), ez = (z[i] - cz) / (A / 2), e = Math.hypot(ex, ez); if (e > 1) { const k = Math.min(2, e - 1) * K.kEnv / e; ax_ -= ex * k; az_ -= ez * k }
        // a bird near the falcon flees hard and fast (up to 1.7 times top speed): that is the hole and the flash
        let top = vmax;
        if (K.falcon) { const dx = x[i] - fpx, dy = y[i] - fpy, dz = z[i] - fpz, d = Math.hypot(dx, dy, dz) || 1e-9; if (d < FR) { const k = 14 * (1 - d / FR) / d; ax_ += dx * k; ay_ += dy * k; az_ += dz * k; top = vmax * (1 + 0.7 * (1 - d / FR)) } }
        let ux = vx[i] + ax_ * K.accel * dt, uy = vy[i] + ay_ * K.accel * dt, uz = vz[i] + az_ * K.accel * dt; const s = Math.hypot(ux, uy, uz) || 1e-9;
        const cl = s > top ? top / s : s < vmin ? vmin / s : 1; ux *= cl; uy *= cl; uz *= cl;
        nx.x[i] = x[i] + ux * dt; nx.y[i] = y[i] + uy * dt; nx.z[i] = z[i] + uz * dt; nx.vx[i] = ux; nx.vy[i] = uy; nx.vz[i] = uz;
      }
      for (const f of FIELDS) S[f].set(nx[f]);
      n++; if (n % every === 0 && !marks.has(n)) save();
    }
    // camera: local x (along the sheet) to screen x, local z (across) to screen y, local y (the thin way) into depth;
    // bank turns the sheet about its length, yaw about the screen's vertical, then a gentle perspective
    const project = (px, py, pz, t, vel) => {
      const b = bank(t), yw = yaw(t), y1 = py * Math.cos(b) - pz * Math.sin(b), z1 = py * Math.sin(b) + pz * Math.cos(b);
      const X = px * Math.cos(yw) + y1 * Math.sin(yw), Z = -px * Math.sin(yw) + y1 * Math.cos(yw), Y = z1;
      if (vel) return [X, Y]; const [rx, ry] = roost(t), k = Fc / (Fc + Z); return [rx + X * k, ry + Y * k] };
    function stepTo(k) {
      if (k < n || (k - n > every && marks.has(Math.floor(k / every) * every))) { let c = Math.floor(k / every) * every; while (!marks.has(c)) c -= every; if (c > n || k < n) load(c) }
      while (n < k) step();
      const t = n / rate - warm; centre();
      for (let i = 0; i < N; i++) { const p = project(S.x[i] - cx, S.y[i] - cy, S.z[i] - cz, t), v = project(S.vx[i], S.vy[i], S.vz[i], t, true); st.x[i] = p[0]; st.y[i] = p[1]; st.vx[i] = v[0]; st.vy[i] = v[1] }
      return st;
    }
    const at = t => stepTo(Math.max(0, Math.round((t + warm) * rate)));
    return { kind: 'starlings', K, N, W, H, w, h, sc, seconds, warm, rate, rock: null, st, local: S, sp, base: B0, FR, sepR, link: 2.5 * sp, at, stepTo, attractor: roost,
      falcon: t => { if (!K.falcon) return null; const [a, b, c] = falconLocal(t); return project(a, b, c, t) }, falconLocal: t => { const [a, b, c] = falconLocal(t); return [cx + a, cy + b, cz + c] },
      get t() { return n / rate - warm }, get step() { return n } };
  }

  function makeSim(kind, o = {}) {
    if (kind === 'starlings') return makeStarlings(o);
    const K = Object.assign({}, KINDS[kind], o.params || {}), spd = o.speed || 1; K.min *= spd; K.max *= spd; K.accel *= spd;
    const w = o.w || 1080, h = o.h || 1920, sc = 100 / Math.min(w, h), W = w * sc, H = h * sc;
    const N = o.count || K.count, seconds = o.seconds || 10, seed = o.seed === undefined ? 1 : o.seed, rate = 60, dt = 1 / rate;
    const warm = o.warm === undefined ? K.warm : o.warm, pts = (o.path || parsePath(K.path)).map(([x, y]) => [x * W, y * H]);
    if (o.falcon !== undefined) K.falcon = o.falcon ? 1 : 0;
    // the roost (starlings, unless you give a path): a slow, smooth drift of sines that stays in the middle of the frame
    // (x 0.36..0.64, y 0.36..0.6 of it); otherwise the path
    const roost = K.roost && !o.path, goal = roost ? t => [W * (0.5 + 0.07 * Math.sin(0.37 * t + 0.5) + 0.03 * Math.sin(0.83 * t + 1.3)), H * (0.48 + 0.08 * Math.sin(0.29 * t + 2) + 0.04 * Math.sin(0.71 * t))] : t => attractor(pts, t, seconds);
    // the falcon: a point that loops through the flock round the goal, slower than a dive (top speed about 20 units a
    // second, a little above the birds' 14); birds within FR of it turn hard away, and alignment passes the turn on to their neighbours: the waves
    const FR = 7, falconAt = t => { const [gx, gy] = goal(t); return [gx + 16 * Math.sin(2 * Math.PI * t / 9 + 0.4), gy + 20 * Math.sin(2 * Math.PI * t / 7)] };
    const rock = K.rock ? [K.rock[0] * W, K.rock[1] * H, K.rock[2]] : null, cell = Math.max(K.coh, K.ali, K.sep), reach2 = cell * cell;
    const FIELDS = ['x', 'y', 'vx', 'vy', 'bank', 'ph', 'wa', 'dens'], st = {}, nx = {};
    for (const f of FIELDS) { st[f] = new Float64Array(N); nx[f] = new Float64Array(N) }
    // the start: a disc round where the attractor is at the start of the warm-up, random headings at cruise speed
    const r = rng(seed * 2654435761 + 12345), [cx, cy] = goal(-warm), spread = Math.sqrt(N) * K.sep * (K.spread || 0.6), cruise = (Math.max(K.min, 1) + K.max) / 2;
    // K.aim: start everyone heading along the path (within +-0.6 rad) instead of every way (people do not start milling)
    const [ex, ey] = goal(-warm + 0.5), aimHd = Math.atan2(ey - cy, ex - cx);
    for (let i = 0; i < N; i++) { const a = r() * 2 * Math.PI, rad = spread * Math.sqrt(r()), u = r(), hd = K.aim ? aimHd + (u - 0.5) * 1.2 : u * 2 * Math.PI; st.x[i] = cx + Math.cos(a) * rad; st.y[i] = cy + Math.sin(a) * rad; st.vx[i] = Math.cos(hd) * cruise; st.vy[i] = Math.sin(hd) * cruise; st.ph[i] = r() * 2 * Math.PI; st.wa[i] = r() * 2 * Math.PI }
    let n = 0; const marks = new Map(), every = 30, salt = (seed * 7919) | 0;
    const save = () => { const c = {}; for (const f of FIELDS) c[f] = st[f].slice(); marks.set(n, c) };
    const load = k => { const c = marks.get(k); for (const f of FIELDS) st[f].set(c[f]); n = k };
    save();
    const head = [], next = new Int32Array(N), push = new Float64Array(2 * N), bhead = [], bnext = new Int32Array(N);
    const cap = (v, m) => { const l = Math.hypot(v[0], v[1]); return l > m ? [v[0] / l * m, v[1] / l * m] : v };
    function step() {
      const { x, y, vx, vy } = st, t = n / rate - warm, [ax, ay] = goal(t), [fkx, fky] = K.falcon ? falconAt(t) : [0, 0];
      const [gvx, gvy] = K.march ? (([a, b], [c, d]) => [(c - a) / 0.2, (d - b) / 0.2])(goal(t - 0.1), goal(t + 0.1)) : [0, 0];
      // the neighbour grid, rebuilt each step over the flock's current box (birds far away share the edge cells)
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < N; i++) { if (x[i] < x0) x0 = x[i]; if (x[i] > x1) x1 = x[i]; if (y[i] < y0) y0 = y[i]; if (y[i] > y1) y1 = y[i] }
      const cols = Math.min(200, Math.floor((x1 - x0) / cell) + 1), rows = Math.min(200, Math.floor((y1 - y0) / cell) + 1);
      head.length = cols * rows; head.fill(-1);
      const cx = i => Math.min(cols - 1, Math.floor((x[i] - x0) / cell)), cy = i => Math.min(rows - 1, Math.floor((y[i] - y0) / cell));
      for (let i = 0; i < N; i++) { const c = cy(i) * cols + cx(i); next[i] = head[c]; head[c] = i }
      for (let i = 0; i < N; i++) {
        let sx = 0, sy = 0, sw = 0, lx = 0, ly = 0, lw = 0, hx = 0, hy = 0, hw = 0;
        // K.nmax (starlings): a bird heeds only its first nmax neighbours in reach, its own cell first, then the ring round it
        // (real starlings heed about seven neighbours, not a distance; it also keeps thousands of birds fast)
        const gx = cx(i), gy = cy(i), cap9 = K.nmax || Infinity; let seen = 0;
        scan: for (let q = 0; q < 9; q++) { const xx = gx + RING[2 * q], yy = gy + RING[2 * q + 1]; if (xx < 0 || yy < 0 || xx >= cols || yy >= rows) continue;
          for (let j = head[yy * cols + xx]; j >= 0; j = next[j]) {
            if (j === i) continue;
            const dx = x[i] - x[j], dy = y[i] - y[j], d2 = dx * dx + dy * dy; if (d2 >= reach2) continue; const d = Math.sqrt(d2); if (++seen > cap9) break scan;
            if (d < K.sep && d > 0) { const wt = edge(d, K.sep, K.soft), m = Math.min(1 / (d * 4 / K.sep), K.sepCap); sx += dx / d * m * wt; sy += dy / d * m * wt; sw += wt } // 1/d, capped, with the radius at 4
            if (d < K.ali) { const wt = edge(d, K.ali, K.soft); lx += vx[j] * wt; ly += vy[j] * wt; lw += wt }
            if (d < K.coh) { const wt = edge(d, K.coh, K.soft); hx -= dx * wt; hy -= dy * wt; hw += wt }
          } }
        // the three rules of boids.py, each weighted then capped on its own
        const sepF = cap([sx / Math.max(1, sw) * K.wSep, sy / Math.max(1, sw) * K.wSep], K.sepMax || K.maxForce);
        const aliF = cap([(lx / Math.max(1, lw) - Math.min(1, lw) * vx[i]) / K.max * K.wAli, (ly / Math.max(1, lw) - Math.min(1, lw) * vy[i]) / K.max * K.wAli], K.maxForce);
        const cohF = cap([hx / Math.max(1, hw) / K.coh * K.wCoh, hy / Math.max(1, hw) / K.coh * K.wCoh], K.maxForce);
        let fx = sepF[0] + aliF[0] + cohF[0], fy = sepF[1] + aliF[1] + cohF[1];
        // the film's extras: follow the attractor, stay in frame, go round the rock, wander
        // (inside the zone round the attractor the pull fades, so the flock fills a region instead of piling on one point)
        // march (crowd): walk with the path at its own pace, drifting toward it, instead of heading for one point and milling there
        if (K.march) { const ux = gvx + (ax - x[i]) * K.march, uy = gvy + (ay - y[i]) * K.march, e = cap([(ux - vx[i]) / K.max * K.seek, (uy - vy[i]) / K.max * K.seek], 2 * K.maxForce); fx += e[0]; fy += e[1] }
        // the roost: only birds farther than K.hold from it are pulled back (harder the farther out), so the flock is held
        // in a region it moves freely inside, instead of being squeezed onto one point (that crushed it into a black blob)
        else if (K.seek && roost) { const dx = ax - x[i], dy = ay - y[i], d = Math.hypot(dx, dy) || 1, wk = K.seek * Math.max(0, Math.min(1, (d - K.hold) / K.zone)); if (wk > 0) { const e = cap([(dx / d * K.max - vx[i]) / K.max * wk, (dy / d * K.max - vy[i]) / K.max * wk], 2 * K.maxForce); fx += e[0]; fy += e[1] } }
        else if (K.seek) { const dx = ax - x[i], dy = ay - y[i], d = Math.hypot(dx, dy) || 1, s = K.max * (K.arrive ? Math.min(1, d / K.arrive) : 1), wk = K.seek * (K.zone ? Math.min(1, d / K.zone) : 1), e = cap([(dx / d * s - vx[i]) / K.max * wk, (dy / d * s - vy[i]) / K.max * wk], 2 * K.maxForce); fx += e[0]; fy += e[1] }
        if (K.walls) { const m = K.margin, p = (a, lo, hi) => a < lo + m ? ((lo + m - a) / m) ** 2 : a > hi - m ? -(((a - hi + m) / m) ** 2) : 0; fx += K.walls * Math.max(-3, Math.min(3, p(x[i], 0, W))); fy += K.walls * Math.max(-3, Math.min(3, p(y[i], 0, H))) }
        if (rock) { // look ahead: a rock in the way pushes sideways, away from the side its centre is on (so the school parts), and close by straight out
          const dx = x[i] - rock[0], dy = y[i] - rock[1], d = Math.hypot(dx, dy) || 1, s0 = Math.hypot(vx[i], vy[i]) || 1, hx = vx[i] / s0, hy = vy[i] / s0;
          const along = -(dx * hx + dy * hy), lat = -dx * hy + dy * hx, look = 22, wide = rock[2] + 4;
          if (along > 0 && along < look + rock[2] && Math.abs(lat) < wide) { const k = 1.6 * (1 - along / (look + rock[2])) * (0.4 + 0.6 * (1 - Math.abs(lat) / wide)), side = lat >= 0 ? 1 : -1; fx -= side * hy * k; fy += side * hx * k }
          const reach = rock[2] + 4; if (d < reach) { const k = ((reach - d) / 4) * 1.5; fx += dx / d * k; fy += dy / d * k } }
        if (K.falcon) { const dx = x[i] - fkx, dy = y[i] - fky, d = Math.hypot(dx, dy) || 1; if (d < FR) { const k = 8 * (1 - d / FR) ** 2; fx += dx / d * k; fy += dy / d * k } }
        let wa = st.wa[i];
        if (K.noise) { wa += (hash(i + salt, n) - 0.5) * 1.6; fx += Math.cos(wa) * K.noise; fy += Math.sin(wa) * K.noise }
        // velocity: add the forces, then the speed floor and ceiling of boids.py
        let ux = vx[i] + fx * K.accel * dt, uy = vy[i] + fy * K.accel * dt; const sp = Math.hypot(ux, uy);
        if (sp > K.max) { ux = ux / sp * K.max; uy = uy / sp * K.max } else if (sp > 0 && sp < K.min) { ux = ux / sp * K.min; uy = uy / sp * K.min } else if (sp === 0 && K.min > 0) { const a = hash(i + salt, n + 1) * 2 * Math.PI; ux = Math.cos(a) * K.min; uy = Math.sin(a) * K.min }
        let px = x[i] + ux * dt, py = y[i] + uy * dt;
        if (rock) { const dx = px - rock[0], dy = py - rock[1], d = Math.hypot(dx, dy), m = rock[2] + 1; if (d < m) { const k = m / (d || 1); px = rock[0] + dx * k; py = rock[1] + dy * k } }
        // what the drawing needs: how hard it turns (bank), its wing, tail or stride phase, how crowded it is
        const s0 = Math.hypot(vx[i], vy[i]) || 1, s1 = Math.hypot(ux, uy) || 1, turn = (vx[i] * uy - vy[i] * ux) / (s0 * s1) / dt;
        nx.x[i] = px; nx.y[i] = py; nx.vx[i] = ux; nx.vy[i] = uy; nx.wa[i] = wa; nx.dens[i] = lw;
        nx.bank[i] = st.bank[i] * 0.88 + 0.12 * turn;
        nx.ph[i] = (st.ph[i] + dt * (K.shape === 'starling' ? 22 + 6 * hash(i + salt, 7) : K.shape === 'gull' ? 7 + 2 * hash(i + salt, 7) : K.shape === 'fish' ? 6 + 0.9 * s1 : K.shape === 'insect' ? 40 : 1.8 * s1)) % (2 * Math.PI * 1000);
      }
      // bodies: after the move, two marks closer than K.core are pushed apart, half each (the grid of this step still
      // finds them: nobody moves a whole cell in one step)
      for (let it = 0; K.core && it < (K.relax || 1); it++) {
        // its own fine grid (cells a body wide), so a dense flock stays cheap; two marks on the very same spot part along a hashed direction
        let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
        for (let i = 0; i < N; i++) { const a = nx.x[i], b = nx.y[i]; if (a < bx0) bx0 = a; if (a > bx1) bx1 = a; if (b < by0) by0 = b; if (b > by1) by1 = b }
        const bc = Math.max(K.core, (bx1 - bx0) / 250, (by1 - by0) / 250), bcols = Math.floor((bx1 - bx0) / bc) + 1, brows = Math.floor((by1 - by0) / bc) + 1;
        bhead.length = bcols * brows; bhead.fill(-1);
        const bxi = i => Math.min(bcols - 1, Math.floor((nx.x[i] - bx0) / bc)), byi = i => Math.min(brows - 1, Math.floor((nx.y[i] - by0) / bc));
        for (let i = 0; i < N; i++) { const c = byi(i) * bcols + bxi(i); bnext[i] = bhead[c]; bhead[c] = i }
        for (let i = 0; i < N; i++) { let qx = 0, qy = 0; const gx = bxi(i), gy = byi(i);
          for (let yy = Math.max(0, gy - 1); yy <= Math.min(brows - 1, gy + 1); yy++) for (let xx = Math.max(0, gx - 1); xx <= Math.min(bcols - 1, gx + 1); xx++)
            for (let j = bhead[yy * bcols + xx]; j >= 0; j = bnext[j]) { if (j === i) continue; const dx = nx.x[i] - nx.x[j], dy = nx.y[i] - nx.y[j], d2 = dx * dx + dy * dy;
              if (d2 === 0) { const a = hash(Math.min(i, j) + salt, Math.max(i, j)) * 2 * Math.PI, sg = i < j ? 1 : -1; qx += sg * Math.cos(a) * K.core / 2; qy += sg * Math.sin(a) * K.core / 2 }
              else if (d2 < K.core * K.core) { const d = Math.sqrt(d2), k = (K.core - d) / 2 / d; qx += dx * k; qy += dy * k } }
          push[2 * i] = qx; push[2 * i + 1] = qy }
        for (let i = 0; i < N; i++) { nx.x[i] += push[2 * i]; nx.y[i] += push[2 * i + 1] }
      }
      for (const f of FIELDS) st[f].set(nx[f]);
      n++; if (n % every === 0 && !marks.has(n)) save();
    }
    function stepTo(k) {
      if (k < n || (k - n > every && marks.has(Math.floor(k / every) * every))) { let c = Math.floor(k / every) * every; while (!marks.has(c)) c -= every; if (c > n || k < n) load(c) }
      while (n < k) step();
      return st;
    }
    const at = t => stepTo(Math.max(0, Math.round((t + warm) * rate)));
    return { kind, K, N, W, H, w, h, sc, seconds, warm, rate, rock, st, at, stepTo, attractor: goal, falcon: t => K.falcon ? falconAt(t) : null, get t() { return n / rate - warm }, get step() { return n } };
  }

  // ---------- life: particle life, types that attract or repel each other by a matrix ----------
  // The matrix generator is kajukabla/3d-life-sim's species_affinity (WGSL, realtimeGpuSim3d.ts), ported bit for bit:
  // pcg_hash over the f32 bits of (i * types + j + 0.5, seed * 97.13 + 3), mapped to -1..1 (with 3 types, its i * 3 + j).
  const f32b = new Float32Array(1), u32b = new Uint32Array(f32b.buffer), bits = v => { f32b[0] = v; return u32b[0] };
  const pcg = s => { const state = (Math.imul(s, 747796405) + 2891336453) >>> 0, word = Math.imul(((state >>> ((state >>> 28) + 4)) ^ state) >>> 0, 277803737) >>> 0; return ((word >>> 22) ^ word) >>> 0 };
  const hashF = (x, y) => pcg((bits(x) ^ pcg(bits(y))) >>> 0) / 4294967295;
  const affinity = (i, j, seed, types = 3) => hashF(Math.fround(Math.fround(i * types + j) + 0.5), Math.fround(Math.fround(Math.fround(seed) * Math.fround(97.13)) + 3)) * 2 - 1;
  // the particle-life force curve (the common rule, as in Ventrella's Clusters and Tom Mohr's particle life): r is the
  // distance over the radius; below beta everyone is pushed apart, above it the matrix entry a sets a tent-shaped pull
  // (a > 0) or push (a < 0) that peaks halfway between beta and 1 and is gone at the radius
  const lifeForce = (r, a, beta = 0.3) => r < beta ? r / beta - 1 : r < 1 ? a * (1 - Math.abs(2 * r - 1 - beta) / (1 - beta)) : 0;
  const lifeMatrix = (spec, types, seed) => {
    if (!spec || spec === 'random') return Array.from({ length: types }, (_, i) => Array.from({ length: types }, (_, j) => affinity(i, j, seed, types)));
    const rows = String(spec).split(/[;/]/).map(r => r.trim().split(/[\s,]+/).map(Number));
    return rows.length === types && rows.every(r => r.length === types && r.every(v => Number.isFinite(v) && v >= -1 && v <= 1)) ? rows : null;
  };
  function makeLife(o = {}) {
    const w = o.w || 1080, h = o.h || 1920, sc = 100 / Math.min(w, h), W = w * sc, H = h * sc, dims = o.dims === 3 ? 3 : 2, D = dims === 3 ? 40 : 1;
    const T = o.types || 6, N = o.count || 2000, seconds = o.seconds || 10, seed = o.seed === undefined ? 1 : o.seed, rate = 60, dt = 1 / rate;
    const R = o.radius || 9, half = o.friction || 0.04, fric = Math.pow(0.5, dt / half), push = 10, warm = o.warm === undefined ? 2 : o.warm;
    const M = o.matrixRows || lifeMatrix(o.matrix, T, o.matrixSeed === undefined ? seed : o.matrixSeed);
    const st = { x: new Float64Array(N), y: new Float64Array(N), z: new Float64Array(N), vx: new Float64Array(N), vy: new Float64Array(N), vz: new Float64Array(N), type: new Int32Array(N) };
    const r = rng(seed * 2654435761 + 777);
    for (let i = 0; i < N; i++) { st.x[i] = r() * W; st.y[i] = r() * H; st.z[i] = dims === 3 ? r() * D : 0; st.type[i] = i % T }
    const F = ['x', 'y', 'z', 'vx', 'vy', 'vz'], nx = {}; for (const f of F) nx[f] = new Float64Array(N);
    const cols = Math.max(3, Math.floor(W / R)), rows = Math.max(3, Math.floor(H / R)), cw = W / cols, ch = H / rows, head = new Int32Array(cols * rows), next = new Int32Array(N);
    const wrapd = (d, L) => d > L / 2 ? d - L : d < -L / 2 ? d + L : d;
    let n = 0; const marks = new Map(), every = 30;
    const save = () => { const c = {}; for (const f of F) c[f] = st[f].slice(); marks.set(n, c) }, load = k => { const c = marks.get(k); for (const f of F) st[f].set(c[f]); n = k };
    save();
    function step() {
      const { x, y, z, vx, vy, vz, type } = st; head.fill(-1);
      for (let i = 0; i < N; i++) { const c = (Math.min(rows - 1, Math.floor(y[i] / ch))) * cols + Math.min(cols - 1, Math.floor(x[i] / cw)); next[i] = head[c]; head[c] = i }
      for (let i = 0; i < N; i++) {
        let ax = 0, ay = 0, az = 0; const gx = Math.min(cols - 1, Math.floor(x[i] / cw)), gy = Math.min(rows - 1, Math.floor(y[i] / ch)), row = M[type[i]];
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          const c = ((gy + oy + rows) % rows) * cols + (gx + ox + cols) % cols;
          for (let j = head[c]; j >= 0; j = next[j]) { if (j === i) continue;
            const dx = wrapd(x[j] - x[i], W), dy = wrapd(y[j] - y[i], H), dz = dims === 3 ? wrapd(z[j] - z[i], D) : 0, d2 = dx * dx + dy * dy + dz * dz;
            if (d2 >= R * R || d2 === 0) continue; const d = Math.sqrt(d2), f = lifeForce(d / R, row[type[j]]) / d; ax += dx * f; ay += dy * f; az += dz * f }
        }
        const ux = vx[i] * fric + ax * R * push * dt, uy = vy[i] * fric + ay * R * push * dt, uz = vz[i] * fric + az * R * push * dt;
        nx.vx[i] = ux; nx.vy[i] = uy; nx.vz[i] = uz;
        nx.x[i] = ((x[i] + ux * dt) % W + W) % W; nx.y[i] = ((y[i] + uy * dt) % H + H) % H; nx.z[i] = dims === 3 ? ((z[i] + uz * dt) % D + D) % D : 0;
      }
      for (const f of F) st[f].set(nx[f]);
      n++; if (n % every === 0 && !marks.has(n)) save();
    }
    function stepTo(k) {
      if (k < n || (k - n > every && marks.has(Math.floor(k / every) * every))) { let c = Math.floor(k / every) * every; while (!marks.has(c)) c -= every; if (c > n || k < n) load(c) }
      while (n < k) step(); return st;
    }
    const at = t => stepTo(Math.max(0, Math.round((t + warm) * rate)));
    return { kind: 'life', K: { shape: 'life' }, N, T, M, W, H, D, dims, w, h, sc, seconds, warm, rate, st, at, stepTo, get step() { return n } };
  }
  const meanSpeed = st => { let s = 0; for (let i = 0; i < st.x.length; i++) s += Math.hypot(st.vx[i], st.vy[i], st.vz ? st.vz[i] : 0); return s / st.x.length };

  // ---------- a film: the sim behind a page, its params (for a player's sliders) and set() ----------
  // Any change rebuilds the simulation from 0: it is deterministic, so draw(t) stays the same picture for the same params.
  function makeFilm(kind, opts) {
    const o = Object.assign({}, opts), K = KINDS[kind] || {};
    const params = kind === 'life' ? [
      { name: 'matrixSeed', label: 'Attraction matrix (seed)', type: 'number', min: 0, max: 9999, step: 1, value: o.matrixSeed === undefined ? (o.seed === undefined ? 1 : o.seed) : o.matrixSeed, live: true },
      { name: 'friction', label: 'Friction (half-life, s)', type: 'number', min: 0.005, max: 0.5, step: 0.005, value: o.friction || 0.04, live: true },
      { name: 'radius', label: 'Radius (sight)', type: 'number', min: 3, max: 25, step: 0.5, value: o.radius || 9, live: true },
      { name: 'count', label: 'Particles', type: 'number', min: 50, max: 6000, step: 10, value: o.count || 2000, live: true },
      { name: 'types', label: 'Types (set when made)', type: 'number', min: 2, max: 12, step: 1, value: o.types || 6, live: false },
    ] : [
      { name: 'count', label: 'Count', type: 'number', min: 2, max: kind === 'starlings' ? 20000 : 6000, step: 1, value: o.count || K.count, live: true },
      { name: 'falcon', label: 'Falcon (makes the waves)', type: 'bool', value: o.falcon === undefined ? !!K.falcon : !!o.falcon, live: true },
      { name: 'wSep', label: 'Separation', type: 'number', min: 0, max: 6, step: 0.05, value: K.wSep, live: true },
      { name: 'wAli', label: 'Alignment', type: 'number', min: 0, max: 3, step: 0.05, value: K.wAli, live: true },
      { name: 'wCoh', label: 'Cohesion', type: 'number', min: 0, max: 2, step: 0.05, value: K.wCoh, live: true },
      { name: 'speed', label: 'Speed', type: 'number', min: 0.25, max: 3, step: 0.05, value: o.speed || 1, live: true },
    ];
    let sim; const build = () => { sim = kind === 'life' ? makeLife(o) : makeSim(kind, o) }; build();
    function set(v) {
      for (const [k, val] of Object.entries(v || {})) {
        const p = params.find(q => q.name === k); if (!p) throw Error(`no param "${k}"; the params are ${params.map(q => q.name).join(', ')}`);
        if (!p.live) throw Error(`"${k}" is set when the page is made`);
        if (p.type === 'bool') { if (![true, false, 'yes', 'no', 1, 0].includes(val)) throw Error(`${k} must be true or false`); p.value = o[k] = val === true || val === 'yes' || val === 1; continue }
        const num = +val; if (!Number.isFinite(num) || num < p.min || num > p.max) throw Error(`${k} must be ${p.min} to ${p.max}`);
        p.value = p.step >= 1 ? Math.round(num) : num;
        if (['wSep', 'wAli', 'wCoh'].includes(k)) o.params = Object.assign({}, o.params, { [k]: p.value }); else o[k] = p.value;
      }
      build();
    }
    return { params, set, at: t => { sim.at(t); return sim }, get sim() { return sim } };
  }

  // the order parameter: the length of the mean heading (0 = every way, 1 = all one way)
  const order = st => { let x = 0, y = 0; const N = st.x.length; for (let i = 0; i < N; i++) { const s = Math.hypot(st.vx[i], st.vy[i]) || 1; x += st.vx[i] / s; y += st.vy[i] / s } return Math.hypot(x, y) / N };
  // groups: birds closer than link are in the same group (union-find); sizes, largest first
  function groups(st, link) {
    const N = st.x.length, p = Int32Array.from({ length: N }, (_, i) => i), f = i => { while (p[i] !== i) { p[i] = p[p[i]]; i = p[i] } return i };
    const ord = Array.from({ length: N }, (_, i) => i).sort((a, b) => st.x[a] - st.x[b]);
    const Z = st.z || null; // in 3D when the state has z
    for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) { const i = ord[a], j = ord[b]; if (st.x[j] - st.x[i] > link) break; if (Math.hypot(st.x[i] - st.x[j], st.y[i] - st.y[j], Z ? Z[i] - Z[j] : 0) < link) p[f(i)] = f(j) }
    const c = new Map(); for (let i = 0; i < N; i++) { const r = f(i); c.set(r, (c.get(r) || 0) + 1) }
    return [...c.values()].sort((a, b) => b - a);
  }
  // how many birds have a neighbour nearer than r
  function tooClose(st, r) {
    const N = st.x.length, ord = Array.from({ length: N }, (_, i) => i).sort((a, b) => st.x[a] - st.x[b]), hit = new Uint8Array(N);
    const Z = st.z || null;
    for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) { const i = ord[a], j = ord[b]; if (st.x[j] - st.x[i] >= r) break; if (Math.hypot(st.x[i] - st.x[j], st.y[i] - st.y[j], Z ? Z[i] - Z[j] : 0) < r) hit[i] = hit[j] = 1 }
    return hit.reduce((s, v) => s + v, 0);
  }
  function minDist(st) {
    const N = st.x.length, ord = Array.from({ length: N }, (_, i) => i).sort((a, b) => st.x[a] - st.x[b]); let m = Infinity;
    for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) { const i = ord[a], j = ord[b]; if (st.x[j] - st.x[i] >= m) break; m = Math.min(m, Math.hypot(st.x[i] - st.x[j], st.y[i] - st.y[j])) }
    return m;
  }

  // ---------- drawing (page only, but kept here so the page and the tool share one source) ----------
  const rgb = s => { const h = s.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) };
  const mix = (a, b, f) => a.map((v, i) => Math.round(v + (b[i] - v) * f));
  const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  // life: soft dots, one colour per type (pal[1..] cycled); in 3D the far ones are smaller and fainter, drawn first
  function drawLife(ctx, sim, pal) {
    const { st, N, sc, w, h, dims, D } = sim, s = 1 / sc, bg = rgb(pal[0]), cols = pal.slice(1).map(rgb), B = dims === 3 ? 6 : 1;
    ctx.fillStyle = css(bg); ctx.fillRect(0, 0, w, h);
    for (let b = 0; b < B; b++) for (let t = 0; t < sim.T; t++) {
      const near = dims === 3 ? (b + 0.5) / B : 1, c = cols[t % cols.length], rad = (0.35 + 0.35 * near) * s;
      ctx.fillStyle = css(mix(bg, c, 0.35 + 0.65 * near)); ctx.beginPath();
      for (let i = t; i < N; i += sim.T) { if (dims === 3 && Math.min(B - 1, Math.floor(st.z[i] / D * B)) !== b) continue; const x = st.x[i] * s, y = st.y[i] * s; ctx.moveTo(x + rad, y); ctx.arc(x, y, rad, 0, 2 * Math.PI) }
      ctx.fill();
    }
  }
  // starlings: one plain dot a bird, about 1.5 px at 1080p, alpha 0.35, each filled on its own so overlaps add up:
  // darkness comes only from how many birds stack along the line of sight (an edge-on fold goes near-black by itself).
  // The falcon is a small dark bird about 8 px across at 1080p.
  function drawStarlings(ctx, sim, fg, s) {
    const { st, N, w, K } = sim, px = w / 1080, dot = Math.max(1, (K.dotPx || 1.5) * px);
    ctx.fillStyle = css(fg, K.alpha || 0.35);
    for (let i = 0; i < N; i++) ctx.fillRect(st.x[i] * s - dot / 2, st.y[i] * s - dot / 2, dot, dot);
    const f = sim.falcon && sim.falcon(sim.t);
    if (f) { const p = Math.max(1, px), x = f[0] * s, y = f[1] * s, r = 4.5 * p, fl = 0.5 * Math.sin(sim.t * 14);
      // two swept wings (a stroke 2 px thick at 1080p, flapping) and a small body
      ctx.strokeStyle = css(fg, 1); ctx.lineWidth = 2 * p; ctx.lineCap = 'round'; ctx.beginPath();
      ctx.moveTo(x - r, y - r * fl); ctx.quadraticCurveTo(x - r * 0.45, y - r * 0.1, x, y + r * 0.15); ctx.quadraticCurveTo(x + r * 0.45, y - r * 0.1, x + r, y - r * fl); ctx.stroke();
      ctx.fillStyle = css(fg, 1); ctx.beginPath(); ctx.ellipse(x, y + r * 0.3, 1.2 * p, 2.2 * p, 0, 0, 2 * Math.PI); ctx.fill() }
  }
  function drawFrame(ctx, sim, pal) {
    if (sim.kind === 'life') return drawLife(ctx, sim, pal);
    const { st, N, K, sc, w, h } = sim, s = 1 / sc, bg = rgb(pal[0]), fg = rgb(pal[1]), shape = K.shape;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, css(mix(bg, [255, 255, 255], shape === 'fish' ? 0.1 : 0.05))); g.addColorStop(1, css(mix(bg, [0, 0, 0], shape === 'fish' ? 0.25 : 0.06)));
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    if (sim.rock) { const [rx, ry, rr] = sim.rock, R = rr * s, rc = mix(bg, [0, 0, 0], 0.5), gr = ctx.createRadialGradient(rx * s - R * 0.3, ry * s - R * 0.35, R * 0.1, rx * s, ry * s, R * 1.05);
      gr.addColorStop(0, css(mix(rc, [255, 255, 255], 0.12))); gr.addColorStop(1, css(mix(rc, [0, 0, 0], 0.35))); ctx.fillStyle = css(bg.map(v => v * 0.6), 0.35); ctx.beginPath(); ctx.arc(rx * s + R * 0.08, ry * s + R * 0.12, R * 1.06, 0, 7); ctx.fill(); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(rx * s, ry * s, R, 0, 7); ctx.fill() }
    if (shape === 'starling') return drawStarlings(ctx, sim, fg, s);
    const B = 8, bins = Array.from({ length: B }, () => []);
    for (let i = 0; i < N; i++) {
      const sp = Math.hypot(st.vx[i], st.vy[i]), hd = sp > 1e-6 ? Math.atan2(st.vy[i], st.vx[i]) : st.wa[i];
      let k;
      if (shape === 'starling') { const bank = Math.min(1, Math.abs(st.bank[i]) * 0.5); k = Math.min(B - 1, Math.floor((0.1 + 0.03 * st.dens[i] + 0.35 * bank) * B * 0.999)) } // denser and banking = darker
      else if (shape === 'fish') k = Math.min(B - 1, Math.max(0, Math.floor((0.5 + 0.5 * Math.cos(hd - 0.9)) * B * 0.999))); // light catches the flanks as they turn
      else if (shape === 'person') k = Math.floor(hash(i, 99) * B * 0.999);
      else k = B - 1;
      bins[Math.max(0, k)].push([i, hd]);
    }
    const P = (x, y, f, r, c, sn) => [(x + f * c - r * sn) * s, (y + f * sn + r * c) * s]; // local (forward, right) to pixels
    for (let b = 0; b < B; b++) {
      if (!bins[b].length) continue; const lvl = (b + 0.5) / B;
      if (shape === 'starling') {
        ctx.fillStyle = css(fg, Math.min(0.97, 0.25 + 0.75 * lvl)); ctx.beginPath();
        for (const [i, hd] of bins[b]) { const c = Math.cos(hd), sn = Math.sin(hd), x = st.x[i], y = st.y[i], bank = Math.min(1.3, Math.abs(st.bank[i]) * 0.35);
          const span = 0.7 * (0.45 + 0.55 * Math.abs(Math.cos(st.ph[i]))) * (0.3 + 0.7 * Math.cos(bank)), L = 0.42;
          const a = P(x, y, L, 0, c, sn), l = P(x, y, -0.05, -span, c, sn), t = P(x, y, -L, 0, c, sn), rr = P(x, y, -0.05, span, c, sn);
          ctx.moveTo(a[0], a[1]); ctx.lineTo(l[0], l[1]); ctx.lineTo(t[0], t[1]); ctx.lineTo(rr[0], rr[1]); ctx.closePath() }
        ctx.fill();
      } else if (shape === 'gull') {
        ctx.strokeStyle = css(fg, 0.92); ctx.lineWidth = Math.max(1.2, 0.26 * s); ctx.lineJoin = ctx.lineCap = 'round'; ctx.beginPath();
        // a bird against the sky, seen from the side: the familiar soft "M", wings beating up and down, tilted a little
        // with the climb or dive of its heading
        for (const [i] of bins[b]) { const x = st.x[i] * s, y = st.y[i] * s, f = Math.sin(st.ph[i]), tilt = Math.max(-0.35, Math.min(0.35, 0.5 * Math.atan2(st.vy[i], Math.abs(st.vx[i]) + 1e-9))) * Math.sign(st.vx[i] || 1);
          const ct = Math.cos(tilt), stl = Math.sin(tilt), Q = (u, v) => [x + (u * ct - v * stl) * s, y + (u * stl + v * ct) * s], span = 1.4, lift = 0.75 * f, elbow = -0.35 - 0.25 * f;
          const pts = [Q(-span, -lift), Q(-0.6, elbow), Q(0, 0.12), Q(0.6, elbow), Q(span, -lift)];
          ctx.moveTo(pts[0][0], pts[0][1]); ctx.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]); ctx.quadraticCurveTo(pts[3][0], pts[3][1], pts[4][0], pts[4][1]) }
        ctx.stroke();
      } else if (shape === 'fish') {
        ctx.fillStyle = css(mix(mix(fg, bg, 0.55), fg, lvl), 0.95); ctx.beginPath();
        for (const [i, hd] of bins[b]) { const c = Math.cos(hd), sn = Math.sin(hd), x = st.x[i], y = st.y[i], wg = Math.sin(st.ph[i]), ta = hd + Math.PI + 0.45 * wg, bend = 0.12 * wg;
          const m = P(x, y, 0, bend, c, sn); ctx.moveTo(m[0] + 1.25 * s * c, m[1] + 1.25 * s * sn); ctx.ellipse(m[0], m[1], 1.25 * s, 0.36 * s, hd, 0, 2 * Math.PI);
          const tb = P(x, y, -1.05, bend, c, sn), tc = Math.cos(ta), ts = Math.sin(ta);
          ctx.moveTo(tb[0], tb[1]); ctx.lineTo(tb[0] + (0.75 * tc - 0.42 * ts) * s, tb[1] + (0.75 * ts + 0.42 * tc) * s); ctx.lineTo(tb[0] + (0.75 * tc + 0.42 * ts) * s, tb[1] + (0.75 * ts - 0.42 * tc) * s); ctx.closePath() }
        ctx.fill();
      } else if (shape === 'insect') {
        ctx.fillStyle = css(mix(bg, [255, 255, 255], 0.5), 0.45); ctx.beginPath();
        for (const [i, hd] of bins[b]) { const c = Math.cos(hd), sn = Math.sin(hd), x = st.x[i], y = st.y[i], wl = 0.18 + 0.12 * Math.abs(Math.sin(st.ph[i]));
          for (const side of [-1, 1]) { const q = P(x, y, 0.02, side * 0.3, c, sn); ctx.moveTo(q[0] + wl * s, q[1]); ctx.ellipse(q[0], q[1], wl * s, 0.13 * s, hd + side * 1.2, 0, 2 * Math.PI) } }
        ctx.fill(); ctx.fillStyle = css(fg, 0.9); ctx.beginPath();
        for (const [i, hd] of bins[b]) { const c = Math.cos(hd), sn = Math.sin(hd), x = st.x[i] * s, y = st.y[i] * s; ctx.moveTo(x + 0.32 * s * c, y + 0.32 * s * sn); ctx.ellipse(x, y, 0.32 * s, 0.17 * s, hd, 0, 2 * Math.PI) }
        ctx.fill();
      } else if (shape === 'person') {
        const body = mix(fg, bg, 0.05 + 0.45 * lvl), hair = mix(fg, [0, 0, 0], 0.35);
        ctx.fillStyle = css([0, 0, 0], 0.13); ctx.beginPath();
        for (const [i, hd] of bins[b]) { const x = (st.x[i] + 0.45) * s, y = (st.y[i] + 0.55) * s; ctx.moveTo(x + 1.25 * s, y); ctx.ellipse(x, y, 1.25 * s, 0.9 * s, hd + Math.PI / 2, 0, 2 * Math.PI) }
        ctx.fill(); ctx.fillStyle = css(body); ctx.beginPath();
        for (const [i, hd] of bins[b]) { const a = hd + Math.PI / 2 + 0.14 * Math.sin(st.ph[i]) * Math.min(1, Math.hypot(st.vx[i], st.vy[i]) / 2), x = st.x[i] * s, y = st.y[i] * s; ctx.moveTo(x + 1.15 * s * Math.cos(a), y + 1.15 * s * Math.sin(a)); ctx.ellipse(x, y, 1.15 * s, 0.6 * s, a, 0, 2 * Math.PI) }
        ctx.fill(); ctx.fillStyle = css(hair); ctx.beginPath();
        for (const [i, hd] of bins[b]) { const x = (st.x[i] + 0.08 * Math.cos(hd)) * s, y = (st.y[i] + 0.08 * Math.sin(hd)) * s; ctx.moveTo(x + 0.5 * s, y); ctx.arc(x, y, 0.5 * s, 0, 2 * Math.PI) }
        ctx.fill();
      }
    }
  }

  return { KINDS, LIFE, rng, hash, parsePath, attractor, edge, makeSim, order, groups, minDist, tooClose, drawFrame, affinity, lifeForce, lifeMatrix, makeLife, meanSpeed, makeFilm };
}

const CORE = flockCore();
export const KINDS = CORE.KINDS;
const ALL = { ...KINDS, life: CORE.LIFE };

// ---------- the page ----------
// window.film.params lists what a viewer can change (a player page makes sliders from it); film.set({ name: value })
// applies them, rebuilds the simulation from 0 (it is deterministic) and draws the current t again.
export function page(kind, { seconds = 10, w = 1080, h = 1920, count, seed = 1, palette, path: pth, falcon, types, matrix, dims } = {}) {
  const K = ALL[kind], pal = palette || K.palette, opts = { count: count || K.count, seconds, seed, w, h, ...(pth ? { path: pth } : {}), ...(falcon !== undefined ? { falcon } : {}), ...(kind === 'life' ? { types: types || K.types, matrix: matrix || 'random', dims: dims || 2 } : {}) };
  return `<!doctype html><html><head><meta charset="utf-8"><title>flock ${kind}</title>
<style>html,body{margin:0;background:${pal[0]};overflow:hidden}canvas{display:block}</style></head><body>
<canvas id="c" width="${w}" height="${h}" style="width:${w}px;height:${h}px"></canvas>
<!-- flock ${kind}, ${opts.count} marks, palette ${pal.join(',')}, seed ${seed}: deterministic and seekable, draw(t) is the same picture for the same t and params -->
<script>
${flockCore.toString()}
const C = flockCore(), F = C.makeFilm(${JSON.stringify(kind)}, ${JSON.stringify(opts)}), pal = ${JSON.stringify(pal)};
const ctx = document.getElementById('c').getContext('2d'); let now = 0;
window.film = { seconds: ${seconds}, ready: Promise.resolve(), draw(t) { now = t; C.drawFrame(ctx, F.at(t), pal) }, params: F.params, set(v) { F.set(v); window.film.draw(now) } };
window.film.draw(0);
</script></body></html>`;
}

// ---------- commands ----------
const FLAGS = ['out', 'count', 'seconds', 'size', 'seed', 'palette', 'path', 'falcon', 'types', 'matrix', 'dims'];
function parse(argv) {
  const flags = {}, pos = [];
  for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) { if (!FLAGS.includes(a.slice(2))) fail(`unknown flag ${a}; the flags are ${FLAGS.map(f => '--' + f).join(', ')}`); const v = argv[i + 1]; if (v === undefined || v.startsWith('--')) fail(`${a} needs a value`); flags[a.slice(2)] = v; i++ } else pos.push(a) }
  return { flags, pos };
}
const posix = p => p.replace(/\\/g, '/');
const HEX = /^#[0-9a-f]{6}$/i;

export function options(kind, f) {
  if (!kind) fail('which kind? node scripts/flock.mjs make <kind> --out <folder>; see: node scripts/flock.mjs kinds');
  if (!ALL[kind]) fail(`unknown kind "${kind}"; the kinds are ${Object.keys(ALL).join(', ')}`);
  const life = kind === 'life';
  for (const k of life ? ['path', 'falcon'] : ['types', 'matrix', 'dims']) if (f[k] !== undefined) fail(`--${k} is for ${life ? 'the flocks, not life' : 'life only'}`);
  const m = /^(\d+)x(\d+)$/.exec(f.size || '1080x1920'); if (!m || +m[1] < 64 || +m[2] < 64 || +m[1] > 4096 || +m[2] > 4096) fail('--size must look like 1080x1920 (64 to 4096 a side)');
  const seconds = f.seconds === undefined ? 10 : +f.seconds; if (!(seconds > 0 && seconds <= 120)) fail('--seconds must be a number above 0, at most 120');
  const cmax = kind === 'starlings' ? 20000 : 6000, count = f.count === undefined ? ALL[kind].count : +f.count; if (!Number.isInteger(count) || count < 2 || count > cmax) fail(`--count must be a whole number from 2 to ${cmax}`);
  const seed = f.seed === undefined ? 1 : +f.seed; if (!Number.isInteger(seed) || seed < 0) fail('--seed must be a whole number, 0 or more');
  let palette; if (f.palette !== undefined) { palette = f.palette.split(',').map(s => s.trim().toLowerCase()); if ((life ? palette.length < 2 : palette.length !== 2) || !palette.every(c => HEX.test(c))) fail(life ? '--palette must be the background then one or more particle colours, like "#141310,#e8c26a,#d0643c"' : '--palette must be two colours, the background then the marks, like "#d9d5ca,#1b1918"') }
  let pth; if (f.path !== undefined) { pth = CORE.parsePath(f.path); if (!pth || pth.some(p => p.some(v => v < -1 || v > 2))) fail('--path must be waypoints "x,y x,y ..." as fractions of the frame (0,0 top left, 1,1 bottom right; -1 to 2 allowed)') }
  if (f.falcon !== undefined && !['yes', 'no'].includes(f.falcon)) fail('--falcon must be yes or no');
  const o = { seconds, w: +m[1], h: +m[2], count, seed, palette, path: pth, ...(f.falcon !== undefined ? { falcon: f.falcon === 'yes' } : {}) };
  if (life) {
    o.types = f.types === undefined ? CORE.LIFE.types : +f.types; if (!Number.isInteger(o.types) || o.types < 2 || o.types > 12) fail('--types must be a whole number from 2 to 12');
    o.dims = f.dims === undefined ? 2 : +f.dims; if (o.dims !== 2 && o.dims !== 3) fail('--dims must be 2 or 3');
    o.matrix = f.matrix === undefined ? 'random' : f.matrix.trim();
    if (o.matrix !== 'random' && !CORE.lifeMatrix(o.matrix, o.types, seed)) fail(`--matrix must be random or ${o.types} rows of ${o.types} numbers from -1 to 1, rows split by ";" (row i says how type i feels each type)`);
  }
  return o;
}

function make(kind, f) {
  const o = options(kind, f); if (!f.out) fail('--out <folder> is needed');
  fs.mkdirSync(f.out, { recursive: true }); const file = path.join(f.out, 'film.html'); fs.writeFileSync(file, page(kind, o));
  const scripts = posix(path.relative(process.cwd(), path.dirname(fileURLToPath(import.meta.url))) || '.');
  return [`wrote ${file} (${kind}, ${o.count} marks, ${o.w}x${o.h}, ${o.seconds} s, palette ${(o.palette || ALL[kind].palette).join(',')}, seed ${o.seed}${o.path ? ', your path' : ''}${kind === 'life' ? `, ${o.types} types, ${o.matrix === 'random' ? 'random matrix' : 'your matrix'}, ${o.dims}D` : ''})`,
    `make the MP4: node ${scripts}/render.mjs "${posix(file)}" "${posix(path.join(f.out, 'flock.mp4'))}" --shape ${o.w}x${o.h} --fps 30`].join('\n');
}

function kinds() {
  return ['kinds (node scripts/flock.mjs make <kind> --out <folder>):', ...Object.entries(ALL).map(([k, v]) => `  ${k.padEnd(9)} ${v.line} (${v.count} by default, palette ${v.palette.join(',')})`)].join('\n');
}

async function selfTest() {
  let pass = 0, failed = 0; const ok = (name, c) => { if (c) pass++; else failed++; console.log((c ? 'ok   ' : 'FAIL ') + name) };
  const C = CORE, same = (a, b) => ['x', 'y', 'vx', 'vy'].every(f => a[f].every((v, i) => v === b[f][i])), snap = st => ({ x: st.x.slice(), y: st.y.slice(), vx: st.vx.slice(), vy: st.vy.slice() });
  // (a) determinism: same seed, same positions; another seed, others
  { const a = C.makeSim('starlings', { seed: 4, count: 600 }), b = C.makeSim('starlings', { seed: 4, count: 600 }), c = C.makeSim('starlings', { seed: 5, count: 600 });
    ok('same seed, same positions at 5 s', same(a.at(5), b.at(5))); ok('another seed, other positions', !same(snap(a.at(5)), c.at(5))) }
  // (b) seeking: back, forward past checkpoints, and frame by frame all agree with a straight run
  { const a = C.makeSim('fish', { seed: 2 }), ref = C.makeSim('fish', { seed: 2 }), want = {};
    for (const t of [1, 2.5, 4, 7.25, 9.9]) want[t] = snap(ref.at(t));
    a.at(9.9); ok('seek back from 9.9 s to 2.5 s gives the straight run\'s state', same(a.at(2.5), want[2.5]));
    ok('then forward to 7.25 s, the same', same(a.at(7.25), want[7.25])); ok('then back to 1 s, the same', same(a.at(1), want[1]));
    a.at(0); for (let t = 0; t <= 4; t += 1 / 30) a.at(t); ok('frame by frame to 4 s, the same', same(a.at(4), want[4]));
    const s1 = snap(a.at(9.9)); ok('the same t twice, the same state', same(a.at(9.9), s1)) }
  // per kind: separation floor, one group, the picture draws
  const samples = sim => { const out = []; for (let t = 0; t <= sim.seconds + 1e-9; t += 0.5) out.push([t, snap(sim.at(t)), C.order(sim.st)]); return out };
  const runs = {};
  for (const kind of Object.keys(KINDS)) {
    const sim = C.makeSim(kind, { seed: 1 }), K = KINDS[kind], ss = samples(sim); runs[kind] = ss;
    if (kind === 'starlings') {
      // the 3D sheet: separation and grouping are measured in 3D (birds overlap on screen by design, that is the shading);
      // size, the frame and the shape are measured on the projected picture, 15 times a second
      let worstFrac = 0, worst = 1, inside = 0, frames = 0, sheet = 0, wMin = Infinity, wMax = 0;
      for (let t = 0; t <= sim.seconds + 1e-9; t += 1 / 15) {
        const st = sim.at(t); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (let i = 0; i < sim.N; i++) { x0 = Math.min(x0, st.x[i]); x1 = Math.max(x1, st.x[i]); y0 = Math.min(y0, st.y[i]); y1 = Math.max(y1, st.y[i]) }
        const bw = x1 - x0, bh = y1 - y0, asp = Math.max(bw, bh) / Math.max(1e-9, Math.min(bw, bh));
        frames++; if (x0 >= 0 && y0 >= 0 && x1 <= sim.W && y1 <= sim.H) inside++; if (asp >= 1.3 && asp <= 6) sheet++; wMin = Math.min(wMin, bw / sim.W); wMax = Math.max(wMax, bw / sim.W);
        if (frames % 15 === 1) { worst = Math.min(worst, C.groups(sim.local, sim.link)[0] / sim.N); if (t >= 1) worstFrac = Math.max(worstFrac, C.tooClose(sim.local, K.floor * sim.sp) / sim.N) }
      }
      ok(`starlings: separation keeps 95% of birds at least ${K.floor} of the mean spacing from their nearest in 3D after 1 s (worst ${(worstFrac * 100).toFixed(2)}% nearer)`, worstFrac <= 0.05);
      ok(`starlings: one flock the whole clip (the largest group in 3D never below ${(worst * 100).toFixed(1)}%, need 95%)`, worst >= 0.95);
      ok(`starlings: the whole flock is inside the frame in ${inside} of ${frames} frames (need 95%)`, inside >= 0.95 * frames);
      ok(`starlings: the flock spans ${(wMin * 100).toFixed(0)}-${(wMax * 100).toFixed(0)}% of the frame width (need within 55-80%, aim 60-75%)`, wMin >= 0.55 && wMax <= 0.8);
      ok(`starlings: a sheet, never a round blob (box aspect 1.3-6 in ${sheet} of ${frames} frames, need 80%)`, sheet >= 0.8 * frames);
    } else {
      const md = Math.min(...ss.filter(([t]) => t >= 1).map(([, s]) => C.minDist(s)));
      ok(`${kind}: separation keeps every pair at least ${K.floor} apart after 1 s (closest ${md.toFixed(2)})`, md >= K.floor);
      if (kind !== 'fish') { const worst = Math.min(...ss.filter(([t]) => t >= 1).map(([, s]) => C.groups(s, K.coh)[0] / sim.N)); ok(`${kind}: cohesion keeps the flock one group (the largest group never below ${(worst * 100).toFixed(0)}%, need 90%)`, worst >= 0.9) }
    }
    let calls = 0; const fake = new Proxy({}, { get: (o, k) => k in o ? o[k] : (k === 'createLinearGradient' || k === 'createRadialGradient') ? () => ({ addColorStop() { } }) : () => { calls++ }, set: (o, k, v) => { o[k] = v; return true } });
    let drew = true; try { C.drawFrame(fake, sim, K.palette) } catch { drew = false } ok(`${kind}: a frame draws without error (${calls} canvas calls)`, drew && calls > sim.N);
  }
  // fish: one school, split by the rock, one school again
  { const K = KINDS.fish, ss = runs.fish, big = s => C.groups(s, K.coh).filter(g => g >= 0.1 * K.count);
    const first = big(ss[0][1]).length, splitAt = ss.findIndex(([, s]) => big(s).length >= 2), endBig = C.groups(ss.at(-1)[1], K.coh)[0] / K.count;
    ok(`fish: one school at the start, split in two around the rock at ${splitAt >= 0 ? ss[splitAt][0] + ' s' : 'never'}, one school again at the end (${(endBig * 100).toFixed(0)}%)`, first === 1 && splitAt > 0 && endBig >= 0.9) }
  // the falcon: birds near it fly away from it (their speed away from it, averaged, is well above zero), and without it
  // the same birds do not; the turn spreads, so the flock with the falcon differs from the flock without it far from it too
  // (in 3D, round the falcon's own point in the sheet) and it opens a hole: fewer birds close to it than without it
  { const on = C.makeSim('starlings', { seed: 2, count: 4000 }), off = C.makeSim('starlings', { seed: 2, count: 4000, falcon: false }); let away = 0, awayOff = 0, n = 0, nOff = 0, inOn = 0, inOff = 0;
    for (let t = 1; t <= 8; t += 0.5) {
      for (const [sim, add, cnt] of [[on, v => { away += v; n++ }, () => inOn++], [off, v => { awayOff += v; nOff++ }, () => inOff++]]) { sim.at(t); const S = sim.local, f = sim.falconLocal(t), R = 0.7 * sim.FR;
        for (let i = 0; i < sim.N; i++) { const dx = S.x[i] - f[0], dy = S.y[i] - f[1], dz = S.z[i] - f[2], d = Math.hypot(dx, dy, dz); if (d < R && d > 0) add((S.vx[i] * dx + S.vy[i] * dy + S.vz[i] * dz) / d); if (d < R / 2) cnt() } } }
    const a = away / Math.max(1, n), b = awayOff / Math.max(1, nOff);
    ok(`falcon: birds near it fly away from it (mean speed away ${a.toFixed(1)} units/s against ${b.toFixed(1)} with no falcon)`, n > 20 && a > 1.5 && a > b + 1.5);
    ok(`falcon: it cuts a hole (${inOn} birds close to it over the clip against ${inOff} with no falcon, need under half)`, inOn < 0.5 * inOff);
    ok('falcon: off by --falcon no and the live param; the falcon point is gone', off.falcon(2) === null && on.falcon(2) !== null) }
  // the crowd starts already walking (no milling in the first frame): their headings agree from t = 0
  { const sim = C.makeSim('crowd', { seed: 1 }), o0 = C.order(sim.at(0)), o1 = C.order(sim.at(1)); ok(`crowd: already walking together in the first frame (order ${o0.toFixed(2)} at 0 s, ${o1.toFixed(2)} at 1 s, need 0.8)`, o0 > 0.8 && o1 > 0.8) }
  // alignment: the order parameter rises from a random start; without alignment it stays lower; starlings pass 0.8
  // (the three rules alone, 60 marks, no attractor and no wander: only the soft frame walls, which turn birds every way,
  // are left besides the rules, so nothing but alignment can line them up)
  // (starlings are left out here: their wide separation scatters 60 bare birds; the whole flock's own order test follows)
  for (const kind of ['birds', 'fish', 'crowd']) {
    // global order of 60 marks with no seeking or noise, one seed; alignment on must beat it off by 0.1
    const bare = { seek: 0, noise: 0, aim: 0, march: 0, falcon: 0 }, on = C.makeSim(kind, { seed: 3, warm: 0, count: 60, params: bare }), off = C.makeSim(kind, { seed: 3, warm: 0, count: 60, params: { ...bare, wAli: 0 } });
    const o0 = C.order(on.at(0)), oEnd = C.order(on.at(on.seconds)), oOff = C.order(off.at(off.seconds));
    ok(`${kind}: alignment raises the order from a random start (${o0.toFixed(2)} to ${oEnd.toFixed(2)}; with alignment off ${oOff.toFixed(2)})`, o0 < 0.35 && oEnd > o0 + 0.2 && oEnd > oOff + 0.1);
  }
  { const on = C.makeSim('starlings', { seed: 3, warm: 0, count: 3000, scatter: true }); let best = 0, when = 0; for (let t = 0; t <= on.seconds; t += 0.25) { const o = C.order(on.at(t)); if (o > best) { best = o; when = t } }
    ok(`starlings: from a random start the order passes 0.8 within the clip (best ${best.toFixed(2)} at ${when} s)`, best > 0.8) }
  // the path: the attractor passes each waypoint on its cue, and the flock follows it
  { const p = [[0.2, 0.2], [0.8, 0.5], [0.3, 0.8]], sim = C.makeSim('birds', { seed: 1, path: p }), close = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9;
    ok('path: waypoint k is reached at k/(n-1) of the clip', close(sim.attractor(0), [0.2 * sim.W, 0.2 * sim.H]) && close(sim.attractor(5), [0.8 * sim.W, 0.5 * sim.H]) && close(sim.attractor(10), [0.3 * sim.W, 0.8 * sim.H]));
    const near = p.map(() => Infinity);
    for (let t = 0; t <= 12; t += 0.25) { const st = sim.at(t); let mx = 0, my = 0; for (let i = 0; i < sim.N; i++) { mx += st.x[i] / sim.N; my += st.y[i] / sim.N } p.forEach((q, k) => { near[k] = Math.min(near[k], Math.hypot(mx - q[0] * sim.W, my - q[1] * sim.H)) }) }
    ok(`path: the flock's centre passes near every waypoint in turn (closest ${near.map(v => v.toFixed(0)).join(', ')} units, each under 25)`, near.every(v => v < 25)) }
  // life: the matrix generator, the force curve, determinism and seeking, a chaser
  { const L = C.lifeForce, near = (a, b) => Math.abs(a - b) < 1e-12;
    ok('life: the force curve (push -1 at 0, 0 at beta 0.3, peak a at 0.65, 0 at the radius, none beyond)', near(L(0, 1), -1) && near(L(0.15, 1), -0.5) && near(L(0.3, 0.8), 0) && near(L(0.65, 0.8), 0.8) && near(L(0.65, -0.5), -0.5) && near(L(0.475, 1), 0.5) && near(L(1, 1), 0) && L(1.2, 1) === 0);
    const m = C.lifeMatrix('random', 3, 7), m2 = C.lifeMatrix('random', 3, 7), m3 = C.lifeMatrix('random', 3, 8);
    ok('life: the random matrix (kajukabla\'s species_affinity) is in -1..1, the same for the same seed, other for another', m.flat().every(v => v >= -1 && v <= 1) && JSON.stringify(m) === JSON.stringify(m2) && JSON.stringify(m) !== JSON.stringify(m3) && new Set(m.flat()).size === 9);
    ok('life: a matrix of rows is read, a wrong one refused', JSON.stringify(C.lifeMatrix('1,0.5;-0.5,1', 2)) === '[[1,0.5],[-0.5,1]]' && C.lifeMatrix('1,2;0,0', 2) === null && C.lifeMatrix('1,0', 2) === null);
    const opt = { count: 400, types: 4, seed: 3, seconds: 6 }, a = C.makeLife(opt), b = C.makeLife(opt), c = C.makeLife({ ...opt, seed: 4 }), lsnap = s => s.x.slice();
    const want = lsnap(b.at(2)); a.at(5); ok('life: the same seed gives the same state, and seeking back gives it again', lsnap(a.at(2)).every((v, i) => v === want[i]) && lsnap(c.at(2)).some((v, i) => v !== want[i]));
    const a3 = C.makeLife({ ...opt, dims: 3 }), b3 = C.makeLife({ ...opt, dims: 3 }); a3.at(4); const z3 = b3.at(2).z.slice(); ok('life 3D: the same, and the particles spread in depth', a3.at(2).z.every((v, i) => v === z3[i]) && Math.max(...z3) - Math.min(...z3) > 20);
    // a chaser: type 0 is drawn to type 1, type 1 runs from type 0; with the pull made mutual the same pair settles
    const chase = C.makeLife({ count: 300, types: 2, seed: 1, matrix: '0.6,1;-1,0.6' }), calm = C.makeLife({ count: 300, types: 2, seed: 1, matrix: '0.6,0.6;0.6,0.6' });
    const sc = C.meanSpeed(chase.at(8)), sm = C.meanSpeed(calm.at(8)); ok(`life: a chaser matrix keeps moving (mean speed ${sc.toFixed(2)} against ${sm.toFixed(2)} when the pull is mutual)`, sc > 2 * sm && sc > 1) }
  // the page's params and set(): valid entries, and every live one changes the state (no browser needed)
  for (const kind of [...Object.keys(KINDS), 'life']) {
    const base = kind === 'life' ? { count: 300, types: 3, seconds: 4 } : { count: 60, seconds: 4 }, F = C.makeFilm(kind, base), types = ['number', 'choice', 'color', 'bool', 'text'];
    const valid = F.params.length >= 3 && F.params.length <= 6 && F.params.every(p => p.name && p.label && types.includes(p.type) && typeof p.live === 'boolean' && (p.type !== 'number' || (p.min <= p.value && p.value <= p.max && p.step > 0)) && (p.live || /set when made/.test(p.label)));
    const t = 2, ref = Array.from(F.at(t).st.x); let changed = [];
    for (const p of F.params.filter(q => q.live)) { const G = C.makeFilm(kind, base), v = p.type === 'bool' ? !p.value : p.value + p.step * (p.value + p.step * 3 <= p.max ? 3 : -3); G.set({ [p.name]: v }); const x = Array.from(G.at(t).st.x); if (x.length !== ref.length || x.some((q, i) => q !== ref[i])) changed.push(p.name) }
    let refused = false; try { F.set({ nope: 1 }) } catch { refused = true }
    ok(`${kind}: params lists ${F.params.length} valid entries; set() on each live one changes the state (${changed.join(', ')}); an unknown name is refused`, valid && changed.length === F.params.filter(q => q.live).length && refused);
  }
  // refusals, one line each
  for (const [args, want] of [[['make', 'bats', '--out', 'x'], /unknown kind/], [['make', 'fish', '--out', 'x', '--palette', '#123'], /palette/], [['make', 'fish', '--out', 'x', '--path', '0.2'], /path/], [['make', 'fish', '--out', 'x', '--count', '0'], /count/], [['make', 'fish', '--out', 'x', '--seconds', 'soon'], /seconds/], [['make', 'fish', '--out', 'x', '--size', 'big'], /size/], [['make', 'fish', '--wings', '2'], /unknown flag --wings/], [['fly'], /kinds \| make/], [['make', 'life', '--out', 'x', '--dims', '4'], /dims/], [['make', 'life', '--out', 'x', '--types', '3', '--matrix', '1,0;0,1'], /matrix/], [['make', 'fish', '--out', 'x', '--types', '3'], /life only/], [['make', 'life', '--out', 'x', '--path', '0.1,0.1'], /not life/], [['make', 'starlings', '--out', 'x', '--falcon', 'maybe'], /falcon must be yes or no/], [['make', 'life', '--out', 'x', '--falcon', 'yes'], /not life/]]) {
    let msg = ''; try { await main(args) } catch (e) { msg = e instanceof Refuse ? e.message : 'crash: ' + e.message }
    ok(`refused in one line: ${args.join(' ')}`, want.test(msg) && !msg.includes('\n'));
  }
  // the page in a real browser, if one starts: draw(t) after a jump back is the same picture
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flock-'));
  try {
    const { findBrowser, open, fileUrl } = await import('./browser.mjs');
    if (!findBrowser()) console.log('skip  browser check (no browser found)');
    else { fs.writeFileSync(path.join(dir, 'film.html'), page('fish', { seconds: 4, w: 216, h: 384, count: 60 }));
      let b; try { b = await open(fileUrl(path.join(dir, 'film.html')), 216, 384) } catch (e) { console.log(`skip  browser check (${e.message.split('\n')[0].slice(0, 120)})`) }
      if (b) try { const shot = async t => { await b.run(`Promise.resolve(film.draw(${t})).then(paint)`); return b.shot() };
        const a = await shot(3), m = await shot(1), c = await shot(3); ok('page: the same t after a jump back is the same picture, another t differs', a.equals(c) && !a.equals(m) && !b.errors.length) } finally { await b.close() } }
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
  if (failed) throw new Refuse(`flock self-test: ${failed} failed, ${pass} passed`);
  return `flock self-test: ${pass} passed`;
}

async function main(argv) {
  const cmd = argv[0], { flags: f, pos } = parse(argv.slice(1));
  if (cmd === 'kinds') return kinds();
  if (cmd === 'make') return make(pos[0], f);
  if (cmd === 'test') return selfTest();
  fail('node scripts/flock.mjs kinds | make <kind> --out <folder> | test');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try { console.log(await main(process.argv.slice(2))) }
  catch (e) { if (e instanceof Refuse) { console.error(String(e.message).replace(/\.$/, '')); process.exit(e.exit) } throw e }
}
