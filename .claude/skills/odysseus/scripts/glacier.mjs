import './oops.js'; // plain-English errors
// A glacier you can film: one glacier flowline run with OGGM's ice physics, seen side-on. The bed profile, the ice that
// grows on it and flows down it, the snowline set by the equilibrium line altitude (ELA), and the snow layers carried
// through the ice. The whole run is computed in Node at make time and saved in the page, so every frame is exact and a
// jump back in time gives the same picture. Free: no AI, no credits, no network, nothing to install.
//   node scripts/glacier.mjs make --out <folder> [--years 500] [--seconds 12] [--size 1920x1080]
//        [--bed mountain|valley|"x:z,x:z,..."] [--ela 2900] [--ela-at "0=2900,200=2600,400=3200"] [--start bare|steady]
//        [--dig "x0-x1:depth@year"] [--palette "#rock,#ice,#sky"] [--stripes yes|no] [--counter yes|no]
//        [--fill yes|no] [--caption yes|no]
//        writes <folder>/film.html (window.film = { seconds, ready, draw(t) }) and prints the render.mjs command.
//        --years model years shown over the clip. --bed a preset or your own profile in metres (x along the valley, z
//        height), resampled every 100 m. --ela the starting ELA in metres; --ela-at changes it at given model years (a
//        step, as a scenario: colder, then warmer). --start bare grows the glacier from bare rock (default); steady first
//        runs it under the year-0 ELA until its volume stops changing, then shows the run. --dig digs a bowl-shaped hole
//        x0 to x1 metres along the bed, depth metres deep at its middle, at that model year; the ice above it goes with the
//        rock. --fill yes shows how many years the hole took to fill and the ice to spill over, when it happens.
//        --stripes (default yes) draws the old snow surfaces carried by the ice (isochrones: tracer particles moved by the
//        computed velocity), one stripe every few years so they stay readable. --counter yes shows the model year.
//        --caption yes adds one small line saying what the model leaves out.
//   node scripts/glacier.mjs run [the same physics flags: --years --bed --ela --ela-at --start --dig] --json out.json
//        runs the model only and writes the timeline year by year: ELA, length, volume, terminus, thickest ice, and how
//        full a dug hole is, with the year it filled. An explainer can quote these numbers.
//   node scripts/glacier.mjs test        self-check (no network, no ffmpeg; the browser check runs if a browser starts, else skips)
// What is simplified: one flowline of constant width (300 m, rectangular), seen side-on; no sliding (OGGM's own default,
// fs = 0); no side valleys or tributaries; no calving, lakes or debris; the mass balance is a straight line in height
// (OGGM's LinearMassBalance), fed back to the surface once a year, with no seasons and no weather. The stripes are the
// snow surface of every Nth year, not every year: real annual layers are far too thin to see at this scale. Heights are
// drawn stretched (the caption gives the factor) so a 200 m thick glacier on a 10 km valley stays visible.
// Built from: OGGM/oggm (BSD-3-Clause), the flowline ice flux (Glen's law, shallow-ice approximation) and linear mass
// balance in oggm/core/flowline.py and massbalance.py (ported, commit 4020b730172f83bc3f284cc1686ab11ae427e87e).
// The tracer particles (the SIA vertical velocity profile and our particle equation) and the page are our own code.
//
// OGGM licence (BSD-3-Clause), reproduced as it requires:
//   Copyright (c) 2014-2021, OGGM e.V. and OGGM Contributors
//   All rights reserved.
//   Redistribution and use in source and binary forms, with or without modification, are permitted provided that the
//   following conditions are met:
//   1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following
//      disclaimer.
//   2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the
//      following disclaimer in the documentation and/or other materials provided with the distribution.
//   3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote
//      products derived from this software without specific prior written permission.
//   THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES,
//   INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
//   DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
//   SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
//   SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY,
//   WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
//   OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

class Refuse extends Error { constructor(m, exit = 1) { super(m); this.exit = exit } }
const fail = m => { throw new Refuse(m) };
export const OGGM_SHA = '4020b730172f83bc3f284cc1686ab11ae427e87e';

// ---------- constants: OGGM's own defaults, each with where it is set ----------
export const C = {
  SEC_IN_YEAR: 365 * 24 * 3600, // oggm/cfg.py: SEC_IN_YEAR = 365*24*3600
  G: 9.80665,                   // oggm/cfg.py: G = 9.80665  # gravity (m s-2)
  rho: 900,                     // oggm/params.cfg: ice_density = 900. (kg m-3)
  n: 3,                         // oggm/params.cfg: glen_n = 3.  (Glen's flow law exponent)
  A: 2.4e-24,                   // oggm/params.cfg: glen_a = 2.4e-24 (Glen's creep parameter, Pa-3 s-1, forward runs)
  fs: 0,                        // oggm/params.cfg: fs = 0. (Oerlemans sliding factor: no sliding)
  grad: 3,                      // oggm/core/massbalance.py: LinearMassBalance(ela_h, grad=3.) (mm w.e. yr-1 m-1)
  cfl: 0.02,                    // oggm/params.cfg: cfl_number = 0.02; flowline.py FluxBasedModel: dt = cfl_number * dx / max_u
  minIce: 2,                    // oggm/params.cfg: min_ice_thick_for_length = 2, glacier_length_method = naive (m)
  dx: 100,                      // oggm/tests/funcs.py dummy_constant_bed: map_dx=100. (m between grid points)
  width: 300,                   // oggm/tests/funcs.py dummy_constant_bed: widths=3. grid units x map_dx 100 = 300 m
  diff: 0.4,                    // ours, not OGGM's: also keep dt <= 0.4 dx^2 / max D (the explicit diffusion limit is 0.5)
};
const N = C.n, FD = 2 / (N + 2) * C.A * C.SEC_IN_YEAR, RG = C.rho * C.G; // flowline.py: _fd = 2/(N+2) * glen_a; per year here
// the SIA vertical profile with no sliding (Cuffey and Paterson): u(zeta) = ubar * phi(zeta), zeta = height above bed / H;
// OGGM's surface velocity factor (n+2)/(n+1) (flowline.py _surf_vel_fac) is phi(1). PHI is the integral of phi from 0 to zeta.
const phi = z => { const a = 1 - z, a2 = a * a; return 1.25 * (1 - a2 * a2) };               // n = 3: (n+2)/(n+1) = 1.25
const PHI = z => { const a = 1 - z, a2 = a * a; return 1.25 * (z - (1 - a2 * a2 * a) / 5) };

// ---------- beds ----------
export const BEDS = {
  mountain: 'an alpine valley 18 km long: a headwall from 3500 m, a cirque basin, then a valley floor falling to 1500 m',
  valley: 'the same valley with an overdeepened basin 150 m deep, 4.5 km down (the kind a lake fills when the ice is gone)',
};
const MOUNTAIN = [[0, 3500], [1200, 3100], [3500, 2850], [6000, 2500], [9000, 2150], [18000, 1500]];
function presetBed(name) {
  const pts = [];
  for (let x = 0, k = 0; x <= 18000; x += 100) {
    while (k < MOUNTAIN.length - 2 && MOUNTAIN[k + 1][0] < x) k++;
    const [xa, za] = MOUNTAIN[k], [xb, zb] = MOUNTAIN[k + 1];
    pts.push([x, za + (zb - za) * (x - xa) / (xb - xa) - (name === 'valley' ? 150 * Math.exp(-(((x - 4500) / 700) ** 2)) : 0)]);
  }
  return pts;
}
export function parseBed(s) {
  let pts;
  if (s === undefined || s === 'mountain' || s === 'valley') pts = presetBed(s || 'mountain');
  else {
    pts = String(s).split(',').map(p => { const m = /^\s*(-?\d+(?:\.\d+)?)\s*:\s*(-?\d+(?:\.\d+)?)\s*$/.exec(p); if (!m) fail(`--bed: "${p.trim()}" is not x:z in metres; give "0:3200,4000:2600,12000:1500", or mountain or valley`); return [+m[1], +m[2]] });
    if (pts.length < 2) fail('--bed: give at least two x:z points, like "0:3200,12000:1500", or mountain or valley');
    for (let i = 1; i < pts.length; i++) if (!(pts[i][0] > pts[i - 1][0])) fail('--bed: the x values must rise from point to point');
    if (pts.some(p => p[1] < -500 || p[1] > 9000)) fail('--bed: heights must be between -500 and 9000 m');
  }
  const x0 = pts[0][0], L = pts.at(-1)[0] - x0;
  if (L < 2000 || L > 100000) fail(`--bed: the profile is ${(L / 1000).toFixed(1)} km long; give 2 to 100 km`);
  const nx = Math.floor(L / C.dx), bed = new Float64Array(nx);
  for (let i = 0, k = 0; i < nx; i++) { const x = x0 + (i + 0.5) * C.dx; while (k < pts.length - 2 && pts[k + 1][0] < x) k++; const [xa, za] = pts[k], [xb, zb] = pts[k + 1]; bed[i] = za + (zb - za) * Math.min(1, Math.max(0, (x - xa) / (xb - xa))) }
  return bed;
}
export function parseElaAt(s, ela, years) {
  if (ela !== undefined && !/^-?\d+(\.\d+)?$/.test(String(ela))) fail(`--ela: "${ela}" is not a height in metres`);
  const e0 = ela === undefined ? 2900 : +ela;
  if (e0 < -500 || e0 > 9000) fail('--ela must be between -500 and 9000 m');
  if (s === undefined) return [[0, e0]];
  const list = String(s).split(',').map(p => { const m = /^\s*(\d+)\s*=\s*(-?\d+(?:\.\d+)?)\s*$/.exec(p); if (!m) fail(`--ela-at: "${p.trim()}" is not year=height; give "0=2900,200=2600,400=3200"`); return [+m[1], +m[2]] });
  for (let i = 1; i < list.length; i++) if (!(list[i][0] > list[i - 1][0])) fail('--ela-at: the years must rise from step to step');
  if (list.some(([y, e]) => y > years || e < -500 || e > 9000)) fail(`--ela-at: years must be 0 to --years (${years}) and heights -500 to 9000 m`);
  if (list[0][0] !== 0) list.unshift([0, e0]);
  else if (ela !== undefined && list[0][1] !== e0) fail(`--ela ${e0} and --ela-at 0=${list[0][1]} disagree; give one`);
  return list;
}
export function parseDig(s, nx, years) {
  if (s === undefined) return null;
  const m = /^\s*(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)\s*@\s*(\d+)\s*$/.exec(String(s));
  if (!m) fail(`--dig: "${s}" is not x0-x1:depth@year; give "1500-2500:60@50" (metres along the bed, metres deep, model year)`);
  const [x0, x1, depth, year] = [+m[1], +m[2], +m[3], +m[4]];
  if (!(x1 - x0 >= 2 * C.dx)) fail(`--dig: the hole must be at least ${2 * C.dx} m long (x1 above x0)`);
  if (x1 > nx * C.dx) fail(`--dig: the hole ends at ${x1} m, past the end of the bed (${nx * C.dx} m)`);
  if (!(depth > 0 && depth <= 1000)) fail('--dig: the depth must be above 0 and at most 1000 m');
  if (year > years) fail(`--dig: year ${year} is after the last model year (${years})`);
  return { x0, x1, depth, year };
}

// ---------- the model: OGGM's FluxBasedModel on one rectangular flowline ----------
// H is ice thickness at the grid points (cell centres, x = (i + 0.5) dx); fluxes live on the staggered points between them.
export function simulate(o) {
  const { bed: bed0, years, elaAt, start = 'bare', dig = null, every = 0, saves = 0, dtScale = 1, maxSpin = 10000 } = o;
  const nx = bed0.length, dx = C.dx, bed = Float64Array.from(bed0), H = new Float64Array(nx);
  const slope = new Float64Array(nx + 1), thick = new Float64Array(nx + 1), u = new Float64Array(nx + 1), F = new Float64Array(nx + 1);
  const mb = new Float64Array(nx), div = new Float64Array(nx), Hx = new Float64Array(nx + 1);
  const st = { maxCourant: 0, maxDiffusion: 0, steps: 0, mbIce: 0, mbAll: 0, mbPlus: 0, clip: 0, outflow: 0, minRaw: 0, finite: true, maxH: 0 };
  const elaOf = y => { let e = elaAt[0][1]; for (const [yy, v] of elaAt) if (yy <= y) e = v; return e };
  let ela = elaAt[0][1], track = false;
  const P = []; // tracer particles: { x, m (ice below it, m), layer (birth year), first (first saved state), xs: [], zs: [] }
  let live = [];
  const at = (arr, x) => { const c = x / dx - 0.5; let i = Math.floor(c); if (i < 0) return arr[0]; if (i >= nx - 1) return arr[nx - 1]; const f = c - i; return arr[i] + (arr[i + 1] - arr[i]) * f };
  const atS = (arr, x) => { const e = x / dx; let j = Math.floor(e); if (j < 0) return arr[0]; if (j >= nx) return arr[nx]; const f = e - j; return arr[j] + (arr[j + 1] - arr[j]) * f };

  // one step; returns the dt taken (never past tEnd)
  function step(tLeft) {
    // flowline.py FluxBasedModel.step: staggered surface slope, thickness, velocity (deformation + sliding), flux
    slope[0] = 0;
    for (let j = 1; j < nx; j++) slope[j] = ((bed[j - 1] + H[j - 1]) - (bed[j] + H[j])) / dx;
    slope[nx] = slope[nx - 1];
    for (let j = 1; j < nx; j++) thick[j] = (H[j - 1] + H[j]) / 2;
    thick[0] = H[0]; thick[nx] = H[nx - 1];
    let maxu = 0, maxD = 0;
    for (let j = 0; j <= nx; j++) {
      const r = RG * slope[j], rgs = r * r * r, h = thick[j], h2 = h * h; // (rho g slope)^N with N = 3, sign kept
      u[j] = h2 * h2 * FD * rgs + h2 * C.fs * rgs; // depth-averaged velocity, m/yr: H^(N+1) fd (rho g s)^N + H^(N-1) fs (rho g s)^N
      F[j] = u[j] * thick[j]; // flux per unit width (rectangular bed: section = H * width)
      const au = Math.abs(u[j]); if (au > maxu) maxu = au;
      if (slope[j] !== 0) { const D = Math.abs(F[j] / slope[j]); if (D > maxD) maxD = D }
    }
    // CFL (OGGM) and the diffusion limit (ours)
    let dt = tLeft;
    if (maxu > 1e-12) dt = Math.min(dt, C.cfl * dx / maxu * dtScale);
    if (maxD > 1e-12) dt = Math.min(dt, C.diff * dx * dx / maxD * dtScale);
    st.maxCourant = Math.max(st.maxCourant, dt * maxu / dx); st.maxDiffusion = Math.max(st.maxDiffusion, dt * maxD / dx / dx);
    // tracers move with the velocity of this state, before the thickness changes
    if (track && live.length) {
      for (let i = 0; i < nx; i++) div[i] = (F[i + 1] - F[i]) / dx;
      for (let j = 1; j < nx; j++) Hx[j] = (H[j] - H[j - 1]) / dx;
      Hx[0] = Hx[1]; Hx[nx] = Hx[nx - 1];
      for (const p of live) {
        const h = at(H, p.x); if (h <= 0) { p.dead = true; continue }
        const z = Math.min(1, Math.max(0, p.m / h)), up = atS(u, p.x) * phi(z);
        // material surface through the particle: dm/dt = -dq/dx * PHI(zeta) + u * zeta * dH/dx (no basal melt, no sliding)
        p.m += dt * (-at(div, p.x) * PHI(z) + up * z * atS(Hx, p.x)); p.x += dt * up;
        if (p.m < 0) p.m = 0;
      }
    }
    // mass balance and the new thickness: new_section = section + (flux_in - flux_out) dt/dx + mb dt, clipped at 0
    for (let i = 0; i < nx; i++) {
      const conv = (F[i] - F[i + 1]) * dt / dx, raw = H[i] + conv + mb[i] * dt;
      // the mass balance that acts on ice: wherever there is ice, ice flowing in, or snow left at the end of the step.
      // Where more melts than there is, only the ice there melts (the clip): that is the balance actually applied.
      if (H[i] > 0 || conv > 0 || raw > 0) { st.mbIce += (mb[i] * dt + (raw < 0 ? -raw : 0)) * dx * C.width; if (mb[i] > 0) st.mbPlus += mb[i] * dt * dx * C.width; if (raw < 0) st.clip -= raw * dx * C.width }
      st.mbAll += (mb[i] * dt + (raw < 0 ? -raw : 0)) * dx * C.width;
      if (H[i] > 0 && raw < st.minRaw) st.minRaw = raw;
      H[i] = raw > 0 ? raw : 0;
      if (!Number.isFinite(H[i])) st.finite = false; else if (H[i] > st.maxH) st.maxH = H[i];
    }
    st.outflow += F[nx] * dt * C.width;
    if (track && live.length) {
      let gone = 0;
      for (const p of live) { if (!p.dead) { const h = at(H, p.x); if (p.x >= nx * dx || h < C.minIce || p.m > h + 0.05) p.dead = true } if (p.dead) gone++ }
      if (gone) live = live.filter(p => !p.dead);
    }
    st.steps++;
    return dt;
  }
  const advance = (t, tEnd) => { while (t < tEnd - 1e-9) t += step(tEnd - t); return tEnd };
  const volume = () => { let v = 0; for (let i = 0; i < nx; i++) v += H[i]; return v * dx * C.width };
  const ext = () => { let n = 0, last = -1, mx = 0; for (let i = 0; i < nx; i++) { if (H[i] > C.minIce) { n++; last = i } if (H[i] > mx) mx = H[i] } return { length: n * dx, terminus: last < 0 ? 0 : (last + 1) * dx, maxH: mx } };
  const yearMb = () => { for (let i = 0; i < nx; i++) mb[i] = (bed[i] + H[i] - ela) * C.grad / C.rho }; // massbalance.py: (h - ela_h) * grad / rho, m ice per year
  const seed = layer => { for (let i = 0; i < nx; i++) if (mb[i] > 0 && H[i] > 5) { const p = { x: (i + 0.5) * dx, m: H[i], layer, first: -1, dead: false, xs: [], zs: [] }; P.push(p); live.push(p) } };
  const guard = y => { if (H[nx - 1] > 10) fail(`the glacier reached the end of the bed in model year ${y}; give a longer --bed or a higher --ela`) }; // OGGM raises the same

  // spin-up to a steady state under the year-0 ELA (OGGM has no such switch; it is our convenience)
  let spinYears = 0;
  if (start === 'steady') {
    track = every > 0; let v100 = 0;
    for (let y = 0; ; y++) {
      if (y % 100 === 0 && y > 0) { const v = volume(); if (Math.abs(v - v100) <= 1e-4 * v || y >= maxSpin) { spinYears = y; break } v100 = v }
      yearMb(); if (track && y % every === 0) seed(y); advance(0, 1); guard(-1);
    }
    for (const p of P) p.layer -= spinYears;
  }
  for (const k of Object.keys(st)) if (typeof st[k] === 'number') st[k] = 0;
  st.finite = true;
  track = every > 0;

  // the shown run
  const timeline = [], states = [], sy = j => j * years / (saves - 1);
  let t = 0, j = 0, fillYear = null, removed = 0, holeCells = [], dug = null;
  const holeState = () => { if (!dug) return null; let want = 0, got = 0, full = true; for (const i of holeCells) { const d = dug.bedBefore[i] - bed[i], ice = Math.min(H[i], d); want += d; got += ice; if (bed[i] + H[i] < dug.bedBefore[i]) full = false } return { pct: want ? 100 * got / want : 100, full } };
  const save = () => {
    states.push(Float64Array.from(H));
    if (track) for (const p of live) { if (p.first < 0) p.first = states.length - 1; p.xs.push(p.x); p.zs.push(Math.min(1, p.m / Math.max(1e-9, at(H, p.x)))) }
  };
  const v0 = volume();
  for (let y = 0; y <= years; y++) {
    if (dig && y === dig.year) { // the bowl: deepest at its middle; the ice above it is dug out with the rock
      const bedBefore = Float64Array.from(bed);
      for (let i = 0; i < nx; i++) { const xc = (i + 0.5) * dx; if (xc > dig.x0 && xc < dig.x1) { holeCells.push(i); removed += H[i] * dx * C.width; H[i] = 0; bed[i] -= dig.depth * Math.sin(Math.PI * (xc - dig.x0) / (dig.x1 - dig.x0)) } }
      live = live.filter(p => { const k = p.x > dig.x0 && p.x < dig.x1; if (k) p.dead = true; return !k });
      dug = { bedBefore };
    }
    ela = elaOf(y); yearMb(); // mb_elev_feedback = 'annual' (OGGM's default): the surface height is read once a year
    if (track && y % every === 0 && y < years) seed(y);
    const e = ext(), hs = holeState();
    if (hs && hs.full && fillYear === null && y > dig.year && H[Math.min(nx - 1, Math.floor(dig.x1 / dx) + 1)] > C.minIce) fillYear = y;
    timeline.push({ year: y, ela_m: ela, length_m: e.length, volume_km3: +(volume() / 1e9).toFixed(6), terminus_m: e.terminus, max_thickness_m: +e.maxH.toFixed(1), ...(hs ? { hole_filled_pct: +hs.pct.toFixed(1) } : {}) });
    while (saves && j < saves && sy(j) < y + 1 - 1e-9) { t = advance(t, sy(j)); save(); j++ }
    if (y < years) { t = advance(t, y + 1); guard(y) }
  }
  return { timeline, states, particles: P.filter(p => p.first >= 0), bed0: Float64Array.from(bed0), bed1: dig ? Float64Array.from(bed) : null, fillYear, removedKm3: removed / 1e9, spinYears, stats: { ...st, dV: volume() - v0 }, nx };
}

// ---------- the film page ----------
const hex = s => { const m = /^#?([0-9a-f]{6})$/i.exec(String(s).trim()); return m ? '#' + m[1].toLowerCase() : null };
export function parsePalette(p) {
  if (p === undefined) return ['#675e55', '#d3e8ef', '#e6ebee'];
  const l = String(p).split(',');
  if (l.length !== 3) fail('--palette: give three colours, rock, ice and sky, like "#675e55,#d3e8ef,#e6ebee"');
  return l.map(c => hex(c) || fail(`--palette: "${c.trim()}" is not a colour; use #rrggbb`));
}
export const CAPTION = 'One glacier flowline of constant width, seen side-on: no sliding, no side valleys. Ice flow and mass balance ported from OGGM.';
export const niceEvery = years => [1, 2, 5, 10, 20, 25, 50, 100].find(e => years / e <= 40) || 100;

// ---------- shared by Node and the page (the page carries these functions' own source, so a live change re-runs the same model) ----------
// a run packed for the page: thickness in decimetres and particle tracks, all as 16-bit numbers
export function pack(r, stripes) {
  const nx = r.nx, xmax = nx * C.dx, q = v => Math.max(0, Math.min(65535, Math.round(v))), states = new Uint16Array(r.states.length * nx), meta = [], pos = [];
  r.states.forEach((s, j) => { for (let i = 0; i < nx; i++) states[j * nx + i] = q(s[i] * 10) });
  if (stripes && r.particles.length) { const l0 = r.particles[0].layer; for (const p of r.particles) { meta.push(q(p.layer - l0), q(p.first), q(p.xs.length)); for (let k = 0; k < p.xs.length; k++) pos.push(q(p.xs[k] / xmax * 65535), q(p.zs[k] * 65535)) } }
  return { states, meta: Uint16Array.from(meta), pos: Uint16Array.from(pos) };
}
// the view: from the top of the bed to past the furthest the ice reaches in the run, heights padded
export function viewOf(states, nx, S, bed0, bed1, dig, elaAt) {
  const dx = C.dx; let far = 0;
  for (let j = 0; j < S; j++) for (let i = nx - 1; i >= 0; i--) if (states[j * nx + i] > 5) { far = Math.max(far, (i + 1) * dx); break }
  if (dig) far = Math.max(far, dig.x1);
  const vx1 = Math.min(nx * dx, Math.max(3000, far * 1.25 + 500));
  let zlo = Infinity, zhi = -Infinity;
  for (let i = 0; i < nx && (i + 0.5) * dx <= vx1; i++) { for (const b of [bed0, bed1]) if (b) { zlo = Math.min(zlo, b[i]); zhi = Math.max(zhi, b[i]) } for (let j = 0; j < S; j++) zhi = Math.max(zhi, bed0[i] + states[j * nx + i] / 10) }
  for (const [, e] of elaAt) zhi = Math.max(zhi, Math.min(e, zhi + 300));
  const pad = (zhi - zlo) * 0.08 + 40;
  return [0, Math.round(vx1), Math.round((zlo - pad) * 10) / 10, Math.round((zhi + pad) * 10) / 10];
}
// the live settings a viewer can change, turned into the model's options: one start ELA, one optional change, one hole
export function liveOptions(base, v) {
  const elaAt = [[0, v.ela]];
  if (v.ela_change && v.change_year > 0 && v.change_year <= base.years) elaAt.push([v.change_year, v.ela + v.ela_change]);
  const dig = v.dig ? parseDig(v.dig, base.bed.length, base.years) : null;
  return { bed: base.bed, years: base.years, start: base.start, every: v.stripes ? base.every : 0, saves: base.saves, elaAt, dig };
}

export function page(r, o) {
  const { years, seconds, w, h, palette, stripes, counter, fill, caption, dig, elaAt, every, start, saves } = o, nx = r.nx, dx = C.dx, S = r.states.length;
  const pk = pack(r, stripes), b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64'); // little-endian, as on every machine the page will meet
  const later = elaAt.slice(1), live = { ela: elaAt[0][1], ela_change: later.length ? later.at(-1)[1] - elaAt[0][1] : 0, change_year: later.length ? later[0][0] : Math.round(years / 2), dig: dig ? `${dig.x0}-${dig.x1}:${dig.depth}@${dig.year}` : '', stripes: !!stripes };
  const D = { size: [w, h], seconds, years, nx, dx, S, xmax: nx * dx, view: viewOf(pk.states, nx, S, r.bed0, r.bed1, dig, elaAt),
    bed0: Array.from(r.bed0), bed1: r.bed1 ? Array.from(r.bed1) : null, base: { years, start, every: every || niceEvery(years), saves },
    dig: dig ? { ...dig, fillYear: r.fillYear } : null, ela: elaAt, palette, live,
    show: { stripes: !!stripes, counter: !!counter, fill: !!fill, caption: !!caption }, caption: CAPTION,
    states: b64(pk.states), pmeta: b64(pk.meta), ppos: b64(pk.pos) };
  const model = [`const C = ${JSON.stringify(C)}, N = C.n, FD = 2 / (N + 2) * C.A * C.SEC_IN_YEAR, RG = C.rho * C.G;`,
    `const fail = m => { throw new Error(m) };`, `const phi = ${phi.toString()}, PHI = ${PHI.toString()};`,
    simulate.toString(), parseDig.toString(), pack.toString(), viewOf.toString(), liveOptions.toString()].join('\n');
  return `<!doctype html><html><head><meta charset="utf-8"><title>glacier</title>
<style>html,body{margin:0;background:#000;overflow:hidden}canvas{display:block}</style></head><body>
<canvas id="c" width="${w}" height="${h}" style="width:${w}px;height:${h}px"></canvas>
<!-- glacier.mjs: ${years} model years in ${seconds} s. ${CAPTION} Physics ported from OGGM/oggm (BSD-3-Clause), commit ${OGGM_SHA}. The run as made is precomputed and draw(t) only interpolates saved states; the same model ships below so film.set() can re-run it for a live change. -->
<script>
const DATA = ${JSON.stringify(D)};
</script>
<script>
// the flowline model, the same source glacier.mjs runs in Node
${model}
</script>
<script>
(function () {
const D = DATA, W = D.size[0], HH = D.size[1], nx = D.nx, dx = D.dx, S = D.S;
const c = document.getElementById('c'), g = c.getContext('2d');
const dec = s => { const bin = atob(s), n = bin.length >> 1, out = new Uint16Array(n); for (let i = 0; i < n; i++) out[i] = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8); return out };
let st = dec(D.states), meta = dec(D.pmeta), pos = dec(D.ppos), NP = 0, poff = null;
const index = () => { NP = meta.length / 3; poff = new Int32Array(NP); for (let p = 0, o = 0; p < NP; p++) { poff[p] = o; o += meta[p * 3 + 2] * 2 } };
index();
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, f) => 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * f)).join(',') + ')';
let ROCK, ICE, SKY; const INK = [32, 40, 46], WHITE = [255, 255, 255];
const colours = () => { ROCK = rgb(D.palette[0]); ICE = rgb(D.palette[1]); SKY = rgb(D.palette[2]) }; colours();
const L = W * 0.04, R = W * 0.96, T = HH * 0.13, B = HH * 0.9;
let vx0, vx1, vz0, vz1, kx, kz, ve, zmid, nView;
const setView = () => { [vx0, vx1, vz0, vz1] = D.view; kx = (R - L) / (vx1 - vx0); kz = Math.max(kx, (B - T) / (vz1 - vz0)); ve = kz / kx; zmid = (vz0 + vz1) / 2; nView = Math.min(nx, Math.ceil(vx1 / dx) + 1) };
setView();
const X = x => L + (x - vx0) * kx, Z = z => (T + B) / 2 - (z - zmid) * kz, sy = j => j * D.years / (S - 1);
const elaAt = y => { let e = D.ela[0][1]; for (const [yy, v] of D.ela) if (yy <= y) e = v; return e };
const fs = Math.round(Math.min(W, HH) * 0.042), small = Math.round(Math.min(W, HH) * 0.022);
function frame(year) {
  const s = Math.max(0, Math.min(S - 1, year / D.years * (S - 1)));
  let a = Math.floor(s), b = Math.min(S - 1, a + 1), f = s - a;
  if (D.dig && a !== b && sy(a) < D.dig.year && sy(b) >= D.dig.year) { if (year >= D.dig.year) a = b; else b = a; f = 0 } // no blending across the dig
  return { a, b, f };
}
function paint(t) {
  const year = Math.max(0, Math.min(D.years, t / D.seconds * D.years)), { a, b, f } = frame(year);
  const bed = D.dig && year >= D.dig.year ? D.bed1 : D.bed0, Hh = new Float64Array(nx), ela = elaAt(year);
  for (let i = 0; i < nx; i++) Hh[i] = (st[a * nx + i] + (st[b * nx + i] - st[a * nx + i]) * f) / 10;
  const xc = i => (i + 0.5) * dx;
  // sky
  const sk = g.createLinearGradient(0, 0, 0, HH); sk.addColorStop(0, mix(SKY, INK, 0.1)); sk.addColorStop(1, mix(SKY, WHITE, 0.4));
  g.fillStyle = sk; g.fillRect(0, 0, W, HH);
  // the snowline: the ELA, where a year's snowfall equals its melt
  const ze = Z(ela);
  g.save(); g.setLineDash([small * 0.8, small * 0.6]); g.strokeStyle = mix(SKY, INK, 0.45); g.lineWidth = Math.max(1, small * 0.12);
  g.beginPath(); g.moveTo(L, ze); g.lineTo(R, ze); g.stroke(); g.restore();
  g.fillStyle = mix(SKY, INK, 0.6); g.font = small + 'px Helvetica, Arial, sans-serif'; g.textAlign = 'right'; g.textBaseline = 'bottom';
  g.fillText('snowline (ELA) ' + Math.round(ela) + ' m', R, ze - small * 0.3);
  // rock
  g.beginPath(); g.moveTo(-2, HH + 2); g.lineTo(-2, Z(bed[0])); g.lineTo(X(0), Z(bed[0]));
  for (let i = 0; i < nView; i++) g.lineTo(X(xc(i)), Z(bed[i]));
  const slopeEnd = nView > 1 ? (bed[nView - 1] - bed[nView - 2]) / dx : 0; // the bed carried on to the frame edge at its last slope
  g.lineTo(W + 2, Z(bed[nView - 1] + slopeEnd * ((W + 2 - X(xc(nView - 1))) / kx))); g.lineTo(W + 2, HH + 2); g.closePath();
  const rk = g.createLinearGradient(0, T, 0, HH); rk.addColorStop(0, mix(ROCK, WHITE, 0.08)); rk.addColorStop(1, mix(ROCK, INK, 0.35));
  g.fillStyle = rk; g.fill();
  // the hole's old floor, dotted
  if (D.dig && year >= D.dig.year) {
    g.save(); g.setLineDash([small * 0.3, small * 0.35]); g.strokeStyle = mix(ROCK, WHITE, 0.55); g.lineWidth = Math.max(1, small * 0.1); g.beginPath();
    let on = false; for (let i = 0; i < nView; i++) { if (D.bed1[i] < D.bed0[i] - 0.01 || (i + 1 < nx && D.bed1[i + 1] < D.bed0[i + 1] - 0.01)) { on ? g.lineTo(X(xc(i)), Z(D.bed0[i])) : g.moveTo(X(xc(i)), Z(D.bed0[i])); on = true } else on = false }
    g.stroke(); g.restore();
  }
  // ice: one shape per stretch of ice
  const ice = new Path2D(); let runs = [];
  for (let i = 0; i < nView; i++) if (Hh[i] > 0.05) { let k = i; while (k + 1 < nView && Hh[k + 1] > 0.05) k++; runs.push([i, k]); i = k }
  for (const [i0, i1] of runs) {
    const xs = i0 === 0 ? 0 : xc(i0) - dx / 2, xe = xc(i1) + dx / 2;
    ice.moveTo(X(xs), Z(bed[i0]));
    if (i0 === 0) ice.lineTo(X(0), Z(bed[0] + Hh[0]));
    for (let i = i0; i <= i1; i++) ice.lineTo(X(xc(i)), Z(bed[i] + Hh[i]));
    ice.lineTo(X(xe), Z(bed[i1]));
    for (let i = i1; i >= i0; i--) ice.lineTo(X(xc(i)), Z(bed[i]));
    ice.closePath();
  }
  const ig = g.createLinearGradient(0, Z(vz1), 0, Z(vz0)); ig.addColorStop(0, mix(ICE, WHITE, 0.35)); ig.addColorStop(1, mix(ICE, INK, 0.25));
  g.fillStyle = ig; g.fill(ice);
  // the stripes: old snow surfaces carried by the ice (tracer particles, one line per layer), faded near the top surface
  if (D.show.stripes && NP) {
    g.save(); g.clip(ice); g.lineCap = 'round'; g.lineJoin = 'round';
    const col = mix(ICE, INK, 0.42), lw = Math.max(1, Math.min(W, HH) * 0.0016);
    const atH = x => { const cc = x / dx - 0.5; let i = Math.floor(cc); if (i < 0) return Hh[0]; if (i >= nx - 1) return Hh[nx - 1]; const ff = cc - i; return Hh[i] + (Hh[i + 1] - Hh[i]) * ff };
    const atB = x => { const cc = x / dx - 0.5; let i = Math.floor(cc); if (i < 0) return bed[0]; if (i >= nx - 1) return bed[nx - 1]; const ff = cc - i; return bed[i] + (bed[i + 1] - bed[i]) * ff };
    let p = 0;
    while (p < NP) {
      const layer = meta[p * 3]; let q = p; while (q < NP && meta[q * 3] === layer) q++;
      let px = null, pz = null, pa = 0;
      for (let k = p; k < q; k++) {
        const first = meta[k * 3 + 1], cnt = meta[k * 3 + 2];
        if (a < first || b > first + cnt - 1) { px = null; continue }
        const oa = poff[k] + (a - first) * 2, ob = poff[k] + (b - first) * 2;
        const x = (pos[oa] + (pos[ob] - pos[oa]) * f) / 65535 * D.xmax, ze2 = (pos[oa + 1] + (pos[ob + 1] - pos[oa + 1]) * f) / 65535;
        const hh = atH(x), z = atB(x) + ze2 * hh, depth = (1 - ze2) * hh, al = Math.max(0, Math.min(1, (depth - 1) / 8));
        if (px !== null && Math.abs(x - px) < 4 * dx) { g.strokeStyle = col; g.globalAlpha = 0.6 * Math.min(al, pa); g.lineWidth = lw; g.beginPath(); g.moveTo(X(px), Z(pz)); g.lineTo(X(x), Z(z)); g.stroke() }
        px = x; pz = z; pa = al;
      }
      p = q;
    }
    g.restore(); g.globalAlpha = 1;
  }
  // the surface line: snow-white above the snowline, bare ice below; bare rock above the snowline keeps a snow cover
  g.lineCap = 'round'; g.lineWidth = Math.max(1.5, Math.min(W, HH) * 0.004);
  for (let i = 0; i + 1 < nView; i++) {
    const za = bed[i] + Hh[i], zb = bed[i + 1] + Hh[i + 1], iceHere = Hh[i] > 0.05 || Hh[i + 1] > 0.05, snow = (za + zb) / 2 > ela;
    if (!iceHere && !snow) continue;
    g.strokeStyle = snow ? 'rgb(250,252,253)' : mix(ICE, WHITE, 0.15); g.beginPath(); g.moveTo(X(xc(i)), Z(za)); g.lineTo(X(xc(i + 1)), Z(zb)); g.stroke();
  }
  g.fillStyle = mix(SKY, INK, 0.85); g.textBaseline = 'top';
  if (D.show.counter) { g.textAlign = 'left'; g.font = '600 ' + fs + 'px Helvetica, Arial, sans-serif'; g.fillText('Year ' + Math.floor(year + 1e-6), W * 0.04, HH * 0.04) }
  if (D.show.fill && D.dig && year >= D.dig.year) {
    const fy = D.dig.fillYear, done = fy !== null && year >= fy, mx = X((D.dig.x0 + D.dig.x1) / 2);
    let zt = -Infinity; for (let i = 0; i < nView; i++) { const x = xc(i); if (x > D.dig.x0 - 300 && x < D.dig.x1 + 300) zt = Math.max(zt, D.bed0[i] + Hh[i]) }
    g.textAlign = 'center'; g.textBaseline = 'bottom'; g.font = '600 ' + small + 'px Helvetica, Arial, sans-serif';
    g.fillText(done ? 'Full after ' + (fy - D.dig.year) + ' years: the ice spills over' : 'Hole dug: ' + Math.round(D.dig.depth) + ' m deep', mx, Math.min(Z(zt) - small, HH * 0.9));
  }
  // scale bar, and the caption that says what is left out
  g.textAlign = 'right'; g.textBaseline = 'bottom'; g.font = small + 'px Helvetica, Arial, sans-serif'; g.fillStyle = 'rgba(255,255,255,0.85)';
  const km = 1000 * kx; g.fillRect(R - km, HH * 0.955, km, Math.max(2, small * 0.15)); g.fillText('1 km', R, HH * 0.95);
  if (D.show.caption) { g.textAlign = 'left'; g.fillText(D.caption + ' Heights x' + ve.toFixed(1) + '.', W * 0.04, HH * 0.975) }
}
// live settings: the ELA and the hole re-run the model here (the same source as in Node), so draw(t) stays exact for them
const V = Object.assign({}, D.live), MADE = JSON.stringify(D.live); let now = 0;
const params = [
  { name: 'ela', label: 'Snowline height (ELA) at the start, m', type: 'number', min: 1500, max: 4000, step: 10, value: V.ela, live: true },
  { name: 'ela_change', label: 'ELA change later, m (+ warmer, - colder)', type: 'number', min: -600, max: 600, step: 10, value: V.ela_change, live: true },
  { name: 'change_year', label: 'Model year of the ELA change', type: 'number', min: 1, max: D.years, step: 1, value: V.change_year, live: true },
  { name: 'dig', label: 'Dig a hole: x0-x1:depth@year (metres, year), empty for none', type: 'text', value: V.dig, live: true },
  { name: 'stripes', label: 'Snow layers carried by the ice', type: 'bool', value: V.stripes, live: true },
  { name: 'years', label: 'Model years over the clip (set when made)', type: 'number', min: 1, max: 20000, step: 1, value: D.years, live: false },
];
function rerun() {
  const base = { bed: D.bed0, years: D.years, start: D.base.start, every: D.base.every, saves: S };
  const o = liveOptions(base, V), r = simulate(o), pk = pack(r, V.stripes);
  st = pk.states; meta = pk.meta; pos = pk.pos; index();
  D.bed1 = r.bed1 ? Array.from(r.bed1) : null; D.dig = o.dig ? Object.assign({}, o.dig, { fillYear: r.fillYear }) : null; D.ela = o.elaAt;
  D.view = viewOf(st, nx, S, D.bed0, D.bed1, o.dig, o.elaAt); setView();
}
window.film = { seconds: ${seconds}, ready: Promise.resolve(), draw(t) { now = t; paint(t) }, params,
  set(p) {
    const old = JSON.stringify(V);
    for (const k of Object.keys(p || {})) { const d = params.find(q => q.name === k); if (!d) throw Error('no setting called ' + k); if (!d.live) throw Error(k + ' is set when the page is made'); V[k] = d.type === 'number' ? +p[k] : d.type === 'bool' ? !!p[k] : String(p[k]).trim(); d.value = V[k] }
    const physics = JSON.stringify(Object.assign({}, V, { stripes: 0 })) !== JSON.stringify(Object.assign(JSON.parse(old), { stripes: 0 }));
    D.show.stripes = V.stripes;
    if (physics || (V.stripes && !NP && JSON.stringify(V) !== MADE)) { try { rerun() } catch (e) { Object.assign(V, JSON.parse(old)); for (const d of params) if (d.name in V) d.value = V[d.name]; window.film.error = e.message; paint(now); return false } }
    window.film.error = null; paint(now); return true;
  } };
paint(0);
})();
</script></body></html>`;
}

// ---------- commands ----------
const PHYS = ['years', 'bed', 'ela', 'ela-at', 'start', 'dig'];
const FLAGS = { make: [...PHYS, 'out', 'seconds', 'size', 'palette', 'stripes', 'counter', 'fill', 'caption'], run: [...PHYS, 'json'] };
function parse(cmd, argv) {
  const f = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) fail(`"${a}" is not a flag; flags look like --years 500`);
    const k = a.slice(2); if (!FLAGS[cmd].includes(k)) fail(`unknown flag ${a} for ${cmd}; the flags are --${FLAGS[cmd].join(' --')}`);
    const v = argv[i + 1]; if (v === undefined || v.startsWith('--')) fail(`${a} needs a value`);
    f[k] = v; i++;
  }
  return f;
}
const yes = (f, k, d) => { const v = f[k]; if (v === undefined) return d; if (!/^(yes|no)$/i.test(v)) fail(`--${k} is yes or no`); return /^yes$/i.test(v) };
function physics(f) {
  const years = f.years === undefined ? 500 : +f.years;
  if (!Number.isInteger(years) || years < 1 || years > 20000) fail('--years must be a whole number from 1 to 20000');
  const bed = parseBed(f.bed), elaAt = parseElaAt(f['ela-at'], f.ela, years), dig = parseDig(f.dig, bed.length, years);
  const start = f.start || 'bare'; if (!/^(bare|steady)$/.test(start)) fail('--start is bare or steady');
  return { years, bed, elaAt, dig, start };
}
const km = m => (m / 1000).toFixed(2) + ' km';
function make(f) {
  if (!f.out) fail('--out <folder> is needed: node scripts/glacier.mjs make --out <folder>');
  const ph = physics(f), seconds = f.seconds === undefined ? 12 : +f.seconds;
  if (!(seconds > 0 && seconds <= 600)) fail('--seconds must be above 0 and at most 600');
  const m = /^(\d+)x(\d+)$/.exec(f.size || '1920x1080'); if (!m || +m[1] < 16 || +m[2] < 16 || +m[1] > 8192 || +m[2] > 8192) fail('--size must look like 1920x1080');
  const [w, h] = [+m[1], +m[2]], palette = parsePalette(f.palette), stripes = yes(f, 'stripes', true), counter = yes(f, 'counter', false), fill = yes(f, 'fill', false), caption = yes(f, 'caption', false);
  if (fill && !ph.dig) fail('--fill yes needs a hole: add --dig "x0-x1:depth@year"');
  const every = stripes ? niceEvery(ph.years) : 0, saves = Math.min(2000, Math.round(seconds * 12) + 1);
  const r = simulate({ ...ph, every, saves });
  fs.mkdirSync(f.out, { recursive: true }); const file = path.join(f.out, 'film.html');
  fs.writeFileSync(file, page(r, { ...ph, seconds, w, h, palette, stripes, counter, fill, caption, every, saves }));
  const last = r.timeline.at(-1), posix = p => p.replace(/\\/g, '/');
  const scripts = posix(path.relative(process.cwd(), path.dirname(fileURLToPath(import.meta.url))) || '.');
  return [`wrote ${file} (${ph.years} model years in ${seconds} s, ${w}x${h}${stripes ? `, a stripe every ${every} years` : ''}; at the end: length ${km(last.length_m)}, thickest ${last.max_thickness_m} m${ph.dig ? `, hole ${r.fillYear === null ? 'not full yet' : `full in year ${r.fillYear}`}` : ''})`,
    `make the MP4: node ${scripts}/render.mjs "${posix(file)}" "${posix(path.join(f.out, 'glacier.mp4'))}" --shape ${w}x${h} --fps 30`].join('\n');
}
function runCmd(f) {
  if (!f.json) fail('--json <out.json> is needed: node scripts/glacier.mjs run --json out.json');
  const ph = physics(f), r = simulate(ph);
  const out = { source: `glacier.mjs, physics ported from OGGM/oggm (BSD-3-Clause) commit ${OGGM_SHA}: FluxBasedModel shallow-ice flux, LinearMassBalance`,
    simplified: CAPTION, constants: { glen_a: C.A, glen_n: C.n, ice_density: C.rho, g: C.G, mb_grad_mm_we_per_m: C.grad, fs: C.fs, cfl_number: C.cfl, dx_m: C.dx, width_m: C.width, min_ice_thick_for_length_m: C.minIce },
    years: ph.years, start: ph.start, spinup_years: r.spinYears, ela_at: ph.elaAt, bed_m: Array.from(ph.bed, v => +v.toFixed(1)),
    hole: ph.dig ? { ...ph.dig, removed_ice_km3: +r.removedKm3.toFixed(6), fillYear: r.fillYear, yearsToFill: r.fillYear === null ? null : r.fillYear - ph.dig.year } : null,
    timeline: r.timeline };
  fs.mkdirSync(path.dirname(path.resolve(f.json)), { recursive: true }); fs.writeFileSync(f.json, JSON.stringify(out, null, 1));
  const a = r.timeline[0], z = r.timeline.at(-1);
  return `wrote ${f.json} (${ph.years} years: length ${km(a.length_m)} to ${km(z.length_m)}, volume ${a.volume_km3} to ${z.volume_km3} km3${ph.dig ? `, hole ${r.fillYear === null ? `not full after ${ph.years - ph.dig.year} years` : `full ${r.fillYear - ph.dig.year} years after the dig (year ${r.fillYear})`}` : ''})`;
}

async function selfTest() {
  let pass = 0, failed = 0; const ok = (name, c) => { if (c) pass++; else failed++; console.log((c ? 'ok   ' : 'FAIL ') + name) };
  const bed = parseBed('mountain'), E = e => [[0, e]];
  // steady state
  const Y = 1500, s29 = simulate({ bed, years: Y, elaAt: E(2900) }), tl = s29.timeline, v = k => tl[k].volume_km3;
  ok(`steady: under a constant ELA the volume stops changing (from bare rock, last 100 of ${Y} years: ${(100 * Math.abs(v(Y) - v(Y - 100)) / v(Y)).toFixed(4)}%)`, v(Y) > 0 && Math.abs(v(Y) - v(Y - 100)) / v(Y) < 1e-3 && v(300) < v(Y));
  const s28 = simulate({ bed, years: Y, elaAt: E(2800) }), s30 = simulate({ bed, years: Y, elaAt: E(3000) }), Lof = r => r.timeline.at(-1).length_m;
  ok(`a lower ELA gives a longer glacier (ELA 2800: ${km(Lof(s28))}, 2900: ${km(Lof(s29))}, 3000: ${km(Lof(s30))})`, Lof(s28) > Lof(s29) && Lof(s29) > Lof(s30) && Lof(s30) > 0);
  const rr = simulate({ bed, years: 800, start: 'steady', elaAt: [[0, 2800], [50, 3000]] });
  ok(`a higher ELA makes it retreat (${km(rr.timeline[50].length_m)} to ${km(rr.timeline[800].length_m)}), and it settles near the ELA 3000 length`, rr.timeline[800].length_m < rr.timeline[50].length_m && Math.abs(rr.timeline[800].length_m - Lof(s30)) <= 300 && rr.spinYears > 0);
  // mass
  const mr = simulate({ bed, years: 1200, elaAt: [[0, 2850], [400, 2700], [800, 3050]] }), st = mr.stats, err = Math.abs(st.dV - (st.mbAll - st.outflow)), err2 = Math.abs(st.dV - (st.mbIce - st.outflow));
  ok(`mass: the flux scheme moves ice without making or losing any (bookkeeping error ${(err / st.mbPlus).toExponential(1)} of all accumulation)`, err < 1e-9 * st.mbPlus);
  ok(`mass: volume change equals the integrated mass balance on the ice within ${(100 * err2 / st.mbPlus).toFixed(4)}% of all accumulation (${(st.mbPlus / 1e9).toFixed(2)} km3)`, err2 < 1e-3 * st.mbPlus && st.outflow === 0);
  // time step
  ok(`time step: Courant number at most ${C.cfl} (max ${st.maxCourant.toFixed(4)}) and diffusion number at most ${C.diff} (max ${st.maxDiffusion.toFixed(3)})`, st.maxCourant <= C.cfl + 1e-12 && st.maxDiffusion <= C.diff + 1e-12);
  ok(`time step: no negative ice under the glacier, nothing blows up (thickest ${st.maxH.toFixed(0)} m, lowest raw ${st.minRaw.toFixed(2)} m)`, st.finite && st.maxH < 1000 && st.minRaw > -1);
  const blow = simulate({ bed, years: 300, elaAt: E(2700), dtScale: 40 }).stats;
  ok(`time step: forty times past the limit the same scheme goes wrong (thickest ${blow.finite ? blow.maxH.toExponential(1) : 'NaN'} m, lowest raw ${blow.minRaw.toExponential(1)} m), so the limit is what keeps it sane`, !blow.finite || blow.maxH > 2000 || blow.minRaw < 10 * Math.min(-1, st.minRaw));
  // the dug hole
  const hole = simulate({ bed, years: 400, start: 'steady', elaAt: E(2900), dig: parseDig('1500-2500:60@50', bed.length, 400) });
  ok(`dig: a hole under the ice fills and the year is reported (year ${hole.fillYear}, ${hole.fillYear - 50} years after the dig)`, Number.isInteger(hole.fillYear) && hole.fillYear > 50 && hole.timeline[50].hole_filled_pct < 100 && hole.timeline.at(-1).hole_filled_pct === 100);
  const far = simulate({ bed, years: 200, elaAt: E(3000), dig: parseDig('14000-15000:40@10', bed.length, 200) });
  ok('dig: a hole far past the ice never fills, and says so (null)', far.fillYear === null);
  // the stripes: particles stay in the ice, move downstream, and older layers lie deeper
  const lr = simulate({ bed, years: 300, start: 'steady', elaAt: E(2900), every: 10, saves: 31 }), last = lr.states.length - 1;
  const alive = lr.particles.filter(p => p.first + p.xs.length - 1 === last);
  ok(`stripes: ${lr.particles.length} tracer particles, all inside the ice (0 <= zeta <= 1) and moving only downstream`, lr.particles.length > 100 && lr.particles.every(p => p.zs.every(z => z >= 0 && z <= 1) && p.xs.every((x, k) => k === 0 || x >= p.xs[k - 1] - 1e-9)));
  const col = 1500, depthAt = L => { const ps = alive.filter(p => p.layer === L).map(p => [p.xs.at(-1), p.zs.at(-1)]).sort((a, b) => a[0] - b[0]); for (let k = 1; k < ps.length; k++) if (ps[k - 1][0] <= col && ps[k][0] >= col) return ps[k - 1][1] + (ps[k][1] - ps[k - 1][1]) * (col - ps[k - 1][0]) / Math.max(1e-9, ps[k][0] - ps[k - 1][0]); return null };
  const ls = [...new Set(alive.map(p => p.layer))].sort((a, b) => a - b).map(L => [L, depthAt(L)]).filter(x => x[1] !== null);
  ok(`stripes: at ${col} m down the glacier the ${ls.length} layers found are stacked oldest at the bottom`, ls.length >= 5 && ls.every((x, k) => k === 0 || x[1] > ls[k - 1][1]));
  // same flags, same output; bad flags refused in one line
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'glacier-'));
  try {
    const args = ['--out', dir, '--years', '200', '--seconds', '3', '--size', '200x120', '--dig', '1500-2200:40@40', '--fill', 'yes', '--counter', 'yes'];
    make(parse('make', args)); const h1 = fs.readFileSync(path.join(dir, 'film.html'), 'utf8'); make(parse('make', args)); const h2 = fs.readFileSync(path.join(dir, 'film.html'), 'utf8');
    ok('same flags give the same page, byte for byte, with the film contract', h1 === h2 && /window\.film = \{ seconds: 3, ready/.test(h1));
    // the live settings, without a browser: the page's options rebuild the made run exactly, and each live setting changes the state
    const base = { bed, years: 200, start: 'bare', every: niceEvery(200), saves: 37 }, V0 = { ela: 2900, ela_change: 0, change_year: 100, dig: '1500-2200:40@40', stripes: true };
    const st0 = pack(simulate(liveOptions(base, V0)), true), madeRun = pack(simulate({ bed, years: 200, elaAt: E(2900), dig: parseDig('1500-2200:40@40', bed.length, 200), every: niceEvery(200), saves: 37 }), true);
    const sig = v => { const s = pack(simulate(liveOptions(base, v)), v.stripes); return Buffer.concat([Buffer.from(s.states.buffer), Buffer.from(s.pos.buffer)]).toString('base64') };
    const s0 = sig(V0), sc = sig({ ...V0, ela_change: -150 });
    const each = [sig({ ...V0, ela: 2850 }) !== s0, sc !== s0, sig({ ...V0, ela_change: -150, change_year: 40 }) !== sc, sig({ ...V0, dig: '' }) !== s0, sig({ ...V0, stripes: false }) !== s0];
    ok(`live settings without a browser: the page's options rebuild the made run exactly, and ela, ela_change, change_year, dig and stripes each change it (${each.filter(Boolean).length} of 5)`, Buffer.from(st0.states.buffer).equals(Buffer.from(madeRun.states.buffer)) && Buffer.from(st0.pos.buffer).equals(Buffer.from(madeRun.pos.buffer)) && each.every(Boolean));
    const j1 = path.join(dir, 'a.json'), j2 = path.join(dir, 'b.json'); runCmd(parse('run', ['--years', '150', '--json', j1])); runCmd(parse('run', ['--years', '150', '--json', j2]));
    ok('same flags give the same timeline', fs.readFileSync(j1, 'utf8') === fs.readFileSync(j2, 'utf8'));
    const bad = [['make', ['--out', dir, '--colour', 'red']], ['run', ['--dig', 'here', '--json', j1]], ['run', ['--bed', '0:3000', '--json', j1]], ['run', ['--ela-at', '0=2900,x=1', '--json', j1]],
      ['make', ['--out', dir, '--palette', '#fff']], ['run', ['--years', '-3', '--json', j1]], ['make', ['--out', dir, '--fill', 'yes']], ['run', ['--ela', '1000', '--json', j1]]];
    let refused = 0; for (const [cmd, a] of bad) { try { cmd === 'make' ? make(parse(cmd, a)) : runCmd(parse(cmd, a)) } catch (e) { if (e instanceof Refuse && !/\n/.test(e.message)) refused++ } }
    ok(`bad flags are refused in one line (${refused} of ${bad.length}, a glacier that runs off the bed included)`, refused === bad.length);
    // in a real browser if one starts: seeking is exact, back and forth
    const { findBrowser, open, fileUrl } = await import('./browser.mjs');
    if (!findBrowser()) console.log('skip  browser check (no browser found)');
    else {
      let b; try { b = await open(fileUrl(path.join(dir, 'film.html')), 200, 120) } catch (e) { console.log(`skip  browser check (${e.message.split('\n')[0].slice(0, 120)})`) }
      if (b) try {
        const shot = async t => { await b.run(`Promise.resolve(film.draw(${t})).then(paint)`); return b.shot() };
        const x = await shot(2), y = await shot(0.5), x2 = await shot(2);
        ok('browser: a jump back and forth gives the same frame, and time changes the picture', x.equals(x2) && !x.equals(y) && !b.errors.length);
        // the interactive contract: film.params and film.set
        const ps = await b.run('JSON.stringify(film.params)'), list = JSON.parse(ps), types = ['number', 'choice', 'color', 'bool', 'text'];
        ok(`params: ${list.length} settings, each with a name, label, type, value and live flag (${list.filter(p => p.live).map(p => p.name).join(', ')} live)`, list.length >= 3 && list.length <= 6 && list.every(p => p.name && p.label && types.includes(p.type) && 'value' in p && typeof p.live === 'boolean' && (p.type !== 'number' || (p.min <= p.value && p.value <= p.max))) && list.some(p => !p.live && /set when made/.test(p.label)));
        const made = await shot(2.8), tries = [['ela_change', -150], ['change_year', 40], ['ela', 2850], ['dig', ''], ['stripes', false]];
        let changed = 0, prev = made, ms = 0;
        for (const [k, v] of tries) { const t0 = Date.now(), okSet = await b.run(`film.set(${JSON.stringify({ [k]: v })})`); ms = Math.max(ms, Date.now() - t0); const now = await shot(2.8); if (okSet && !now.equals(prev)) changed++; prev = now }
        await b.run(`film.set(${JSON.stringify({ ela: 2900, ela_change: 0, change_year: 100, dig: '1500-2200:40@40', stripes: true })})`); const back = await shot(2.8);
        ok(`set: each live setting changes the frame (${changed} of ${tries.length}; the slowest re-run took ${ms} ms in the page), and setting them back gives the made frame exactly`, changed === tries.length && back.equals(made) && !b.errors.length);
        ok('set: a hole past the end of the bed is refused and the picture kept', await b.run(`film.set({ dig: '1500-99000:40@40' }) === false && /past the end/.test(film.error)`));
      } finally { await b.close() }
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
  if (failed) throw new Refuse(`glacier self-test: ${failed} failed, ${pass} passed`);
  return `glacier self-test: ${pass} passed`;
}

async function main(argv) {
  const cmd = argv[0];
  if (cmd === 'make') return make(parse('make', argv.slice(1)));
  if (cmd === 'run') return runCmd(parse('run', argv.slice(1)));
  if (cmd === 'test') return selfTest();
  fail('node scripts/glacier.mjs make --out <folder> | run --json out.json | test');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try { console.log(await main(process.argv.slice(2))) }
  catch (e) { if (e instanceof Refuse) { console.error(String(e.message).replace(/\.$/, '')); process.exit(e.exit) } throw e }
}
