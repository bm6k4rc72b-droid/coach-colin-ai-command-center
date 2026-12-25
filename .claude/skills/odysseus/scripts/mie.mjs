#!/usr/bin/env node
// Mie scattering for spheres: how much light a droplet stops, scatters and absorbs at each wavelength, and the colour of
// light after it has passed through a cloud of same-size droplets. Zero dependencies, nothing leaves this computer.
//   node scripts/mie.mjs q --m 1.33 --wavelength 550 --diameter 1000 [--medium 1.00027316] [--json]
//        Qext, Qsca, Qabs (efficiencies: cross-section over the droplet's shadow area) and g (the asymmetry parameter).
//        --m is the droplet's refractive index, complex with absorption: 1.33, 1.5+0.01i, 1.77+0.63j. Lengths in nm.
//   node scripts/mie.mjs colour --diameter 800 [--m 1.33] [--depth 1] [--json]
//        the colour of daylight (CIE D65) after crossing a cloud of droplets of one size, by Beer-Lambert per wavelength
//        (380 to 780 nm every 10 nm), then CIE 1931 colour matching functions to XYZ to sRGB. --depth is the cloud's
//        optical depth at 550 nm. Prints the true colour, the hue at full brightness, and what each band kept.
//   node scripts/mie.mjs moon --out <folder> [--from 100 --to 3000] [--seconds 10] [--depth 2] [--m 1.33] [--size 1080x1920]
//        writes <folder>/film.html: a moon seen through droplets that fatten over the clip, its colour computed per frame
//        with the same code, and a row of small moons showing each step. Film contract: window.film = { seconds, ready,
//        draw(t) }; window.film.params (mode, diameter, depth, m, labels) and window.film.set({...}) redraw live.
//   node scripts/mie.mjs test        self-test (extinction paradox, Rayleigh's λ^-4, PyMieScatt's own values, colour turn)
// import { mieQ, mieAB, cloudColour } from './mie.mjs'
//   mieQ(m, wavelength, diameter, { nMedium }) -> { Qext, Qsca, Qabs, g, Qpr, Qback, Qratio }   (m: 1.33, '1.5+0.01i' or [re, im])
//   mieAB(m, x) -> { an: [[re, im]...], bn: [[re, im]...] }   the Mie coefficients a_n, b_n for n = 1..nmax
// Physics: Bohren, C. F. and Huffman, D. R. (1983). Absorption and Scattering of Light by Small Particles. Wiley.
//   a_n, b_n from Riccati-Bessel functions (upward recurrence, B&H 4.88) and the logarithmic derivative D_n(mx) by
//   downward recurrence (B&H eq. 4.89); efficiencies B&H 4.61-4.62; small particles (x <= 0.05) by Rayleigh, B&H 5.8-5.11.
// Colour tables: the official CIE datasets (files.cie.co.at, Publications-datasets), the 1 nm values taken every 10 nm, 380-780 nm:
//   CIE 1931 colour-matching functions, 2 degree observer (CIE 018:2019 dataset), doi:10.25039/CIE.DS.xvudnb9b,
//   CIE_xyz_1931_2deg.csv sha256 fa663e3535a7e0763a745993a1f0a192eb0275ac46ad2d1befd7626841e713c1;
//   CIE standard illuminant D65, doi:10.25039/CIE.DS.hjfjmt59, CIE_std_illum_D65.csv sha256
//   e76f210bffff3d552ef7113025da5f325d5dfec200dd4b878b1a2f3a507032cb (both downloaded 2026-12-11); sRGB matrix IEC 61966-2-1.
// Built from: bsumlin/PyMieScatt (MIT), PyMieScatt/Mie.py MieQ and Mie_ab ported line by line
//   (commit 1e79410c21fc9ef36088dd06fee83a31aa42b0dc, Mie.py blob 740069e6e923fd1fecc6ede24998385a2a1f8c9e)
import './oops.js'; // plain-English errors
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';

// ---------- the Mie core: plain functions, also written into the film page so it computes the same numbers live ----------
export function mieCore() {
  const C = (re, im = 0) => [re, im], add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  const div = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d] };
  const sc = (a, k) => [a[0] * k, a[1] * k], abs = a => Math.hypot(a[0], a[1]);
  // numpy's round: halves go to the even neighbour (np.round(2.5) == 2), so nmax matches PyMieScatt exactly
  const npRound = v => { const f = Math.floor(v), r = v - f; return r > 0.5 ? f + 1 : r < 0.5 ? f : (f % 2 === 0 ? f : f + 1) };
  const toM = m => typeof m === 'number' ? C(m, 0) : Array.isArray(m) ? C(+m[0], +(m[1] || 0)) : m;
  // Mie_ab: the coefficients a_n and b_n (B&H 4.88), n = 1..nmax
  function mieAB(m, x) {
    m = toM(m); const mx = sc(m, x), nmax = npRound(2 + x + 4 * Math.cbrt(x)), nmx = npRound(Math.max(nmax, abs(mx)) + 16);
    // Riccati-Bessel psi_n(x) = x j_n(x) and chi_n(x) = -x y_n(x) by upward recurrence from psi_-1 = cos x, psi_0 = sin x,
    // chi_-1 = -sin x, chi_0 = cos x (what PyMieScatt gets from scipy's jv and yv)
    const psi = new Float64Array(nmax + 1), chi = new Float64Array(nmax + 1);
    psi[0] = Math.sin(x); chi[0] = Math.cos(x);
    let pm = Math.cos(x), cm = -Math.sin(x);
    for (let n = 1; n <= nmax; n++) { const k = (2 * n - 1) / x; psi[n] = k * psi[n - 1] - pm; chi[n] = k * chi[n - 1] - cm; pm = psi[n - 1]; cm = chi[n - 1] }
    // logarithmic derivative D_n(mx) by downward recurrence from D_(nmx-1) = 0 (B&H eq. 4.89)
    const D = new Array(nmx).fill(null).map(() => C(0, 0));
    for (let i = nmx - 1; i > 1; i--) { const q = div(C(i, 0), mx); D[i - 1] = sub(q, div(C(1, 0), add(D[i], q))) }
    const an = [], bn = [];
    for (let n = 1; n <= nmax; n++) {
      const Dn = D[n], nx = C(n / x, 0), da = add(div(Dn, m), nx), db = add(mul(m, Dn), nx);
      const p = C(psi[n]), p1 = C(psi[n - 1]), xi = C(psi[n], -chi[n]), xi1 = C(psi[n - 1], -chi[n - 1]);
      an.push(div(sub(mul(da, p), p1), sub(mul(da, xi), xi1)));
      bn.push(div(sub(mul(db, p), p1), sub(mul(db, xi), xi1)));
    }
    return { an, bn, nmax };
  }
  // RayleighMieQ (B&H 5.8-5.11); PyMieScatt divides m and the wavelength by the medium here, kept as it is
  function rayleighQ(m, wavelength, diameter, nMedium) {
    m = sc(m, 1 / nMedium); wavelength /= nMedium; const x = Math.PI * diameter / wavelength;
    if (x === 0) return { Qext: 0, Qsca: 0, Qabs: 0, g: 1.5, Qpr: 0, Qback: 0, Qratio: 0 };
    const m2 = mul(m, m), LL = div(sub(m2, C(1)), add(m2, C(2))), qsca = 8 * (LL[0] ** 2 + LL[1] ** 2) * x ** 4 / 3, qabs = 4 * x * LL[1];
    return { Qext: qsca + qabs, Qsca: qsca, Qabs: qabs, g: 0, Qpr: qsca + qabs, Qback: 1.5 * qsca, Qratio: 1.5 };
  }
  // MieQ: efficiencies and g. As in PyMieScatt, m is divided by the medium but the size parameter uses the vacuum wavelength
  function mieQ(m, wavelength, diameter, opt = {}) {
    const nMedium = opt.nMedium ?? 1.00027316; m = sc(toM(m), 1 / nMedium);
    const x = Math.PI * diameter / wavelength;
    if (x === 0) return { Qext: 0, Qsca: 0, Qabs: 0, g: 1.5, Qpr: 0, Qback: 0, Qratio: 0 };
    if (x <= (opt.rayleigh ?? 0.05)) return rayleighQ(m, wavelength, diameter, nMedium);
    const { an, bn, nmax } = mieAB(m, x), x2 = x * x;
    let ext = 0, sca = 0, gs = 0, bk = [0, 0];
    for (let i = 0; i < nmax; i++) {
      const n = i + 1, n1 = 2 * n + 1, n2 = n * (n + 2) / (n + 1), n3 = n1 / (n * (n + 1)), a = an[i], b = bn[i];
      const a1 = i + 1 < nmax ? an[i + 1] : [0, 0], b1 = i + 1 < nmax ? bn[i + 1] : [0, 0];
      ext += n1 * (a[0] + b[0]); sca += n1 * (a[0] ** 2 + a[1] ** 2 + b[0] ** 2 + b[1] ** 2);
      gs += n2 * (a[0] * a1[0] + a[1] * a1[1] + b[0] * b1[0] + b[1] * b1[1]) + n3 * (a[0] * b[0] + a[1] * b[1]);
      bk = add(bk, sc(sub(a, b), n1 * (n % 2 ? -1 : 1)));
    }
    const qext = 2 / x2 * ext, qsca = 2 / x2 * sca, g = 4 / (qsca * x2) * gs, qback = (bk[0] ** 2 + bk[1] ** 2) / x2;
    return { Qext: qext, Qsca: qsca, Qabs: qext - qsca, g, Qpr: qext - qsca * g, Qback: qback, Qratio: qback / qsca };
  }
  return { mieQ, mieAB, npRound, C };
}
export const { mieQ, mieAB } = mieCore();

// ---------- colour: CIE 1931 2-degree CMFs and D65, 380..780 nm every 10 nm (official CIE datasets, see the header) ----------
export const LAMBDA = Array.from({ length: 41 }, (_, i) => 380 + 10 * i);
export const CMF = [ // [xbar, ybar, zbar], CIE 018:2019 dataset, 1931 2-degree, every 10 nm
  [0.001368, 0.000039, 0.006450001], [0.004243, 0.00012, 0.02005001], [0.01431, 0.000396, 0.06785001], [0.04351, 0.00121, 0.2074],
  [0.13438, 0.004, 0.6456], [0.2839, 0.0116, 1.3856], [0.34828, 0.023, 1.74706], [0.3362, 0.038, 1.77211],
  [0.2908, 0.06, 1.6692], [0.19536, 0.09098, 1.28764], [0.09564, 0.13902, 0.8129501], [0.03201, 0.20802, 0.46518],
  [0.0049, 0.323, 0.272], [0.0093, 0.503, 0.1582], [0.06327, 0.71, 0.07824999], [0.1655, 0.862, 0.04216],
  [0.2904, 0.954, 0.0203], [0.4334499, 0.9949501, 0.008749999], [0.5945, 0.995, 0.0039], [0.7621, 0.952, 0.0021],
  [0.9163, 0.87, 0.001650001], [1.0263, 0.757, 0.0011], [1.0622, 0.631, 0.0008], [1.0026, 0.503, 0.00034],
  [0.8544499, 0.381, 0.00019], [0.6424, 0.265, 0.00004999999], [0.4479, 0.175, 0.00002], [0.2835, 0.107, 0],
  [0.1649, 0.061, 0], [0.0874, 0.032, 0], [0.04677, 0.017, 0], [0.0227, 0.00821, 0],
  [0.01135916, 0.004102, 0], [0.005790346, 0.002091, 0], [0.002899327, 0.001047, 0], [0.001439971, 0.00052, 0],
  [0.0006900786, 0.0002492, 0], [0.0003323011, 0.00012, 0], [0.0001661505, 0.00006, 0], [0.00008307527, 0.00003, 0],
  [0.00004150994, 0.00001499, 0]];
export const D65 = [ // CIE standard illuminant D65, every 10 nm
  49.9755, 54.6482, 82.7549, 91.486, 93.4318, 86.6823, 104.865, 117.008, 117.812, 114.861, 115.923, 108.811, 109.354, 107.802,
  104.79, 107.689, 104.405, 104.046, 100, 96.3342, 95.788, 88.6856, 90.0062, 89.5991, 87.6987, 83.2886, 83.6992, 80.0268,
  80.2146, 82.2778, 78.2842, 69.7213, 71.6091, 74.349, 61.604, 69.8856, 75.087, 63.5927, 46.4182, 66.8054, 63.3828];

// the colour code, also written into the page: transmissions per wavelength -> XYZ -> sRGB
export function colourCore(L, CMF, S) {
  const Yw = S.reduce((s, v, i) => s + v * CMF[i][1], 0);
  const gam = v => v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055, cl = v => Math.min(1, Math.max(0, v));
  const hex = c => '#' + c.map(v => Math.round(cl(v) * 255).toString(16).padStart(2, '0')).join('');
  function fromT(T) { // T[i]: the fraction of light kept at L[i]
    let X = 0, Y = 0, Z = 0;
    for (let i = 0; i < L.length; i++) { const w = S[i] * T[i]; X += w * CMF[i][0]; Y += w * CMF[i][1]; Z += w * CMF[i][2] }
    X /= Yw; Y /= Yw; Z /= Yw;
    const lin = [3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z, -0.9692660 * X + 1.8760108 * Y + 0.0415560 * Z, 0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z];
    const pos = lin.map(v => Math.max(0, v)), top = Math.max(...pos) || 1;
    const rgb = lin.map(v => gam(cl(v))), full = pos.map(v => gam(v / top)); // full: the hue at full brightness
    return { X, Y, Z, x: X / (X + Y + Z || 1), y: Y / (X + Y + Z || 1), rgb, hex: hex(rgb), full, fullHex: hex(full) };
  }
  // a plain name for the hue at full brightness
  function name(full) {
    const [r, g, b] = full, mx = Math.max(r, g, b), mn = Math.min(r, g, b), s = mx ? (mx - mn) / mx : 0;
    if (s < 0.06) return 'white';
    let h = mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4; h = (h * 60 + 360) % 360;
    const pale = s < 0.25 ? 'pale ' : '';
    return pale + (h < 12 ? 'red' : h < 22 ? 'ember red' : h < 42 ? 'orange' : h < 66 ? 'yellow' : h < 160 ? 'green' : h < 195 ? 'cyan' : h < 255 ? 'blue' : h < 285 ? 'violet' : h < 335 ? 'pink' : 'rose red');
  }
  return { fromT, name, hex };
}
const colours = colourCore(LAMBDA, CMF, D65);

// the light after a cloud of droplets of one diameter, optical depth `depth` at 550 nm (Beer-Lambert per wavelength)
export function cloudColour(diameter, { m = 1.33, depth = 1, nMedium } = {}) {
  const q = LAMBDA.map(l => mieQ(m, l, diameter, { nMedium }).Qext), q550 = q[LAMBDA.indexOf(550)];
  const T = q.map(v => Math.exp(-depth * v / q550)), c = colours.fromT(T);
  return { diameter, m, depth, Qext: q, T, ...c, name: colours.name(c.full) };
}

// ---------- arguments and refusals ----------
const USE = 'use: node scripts/mie.mjs q --m 1.33 --wavelength 550 --diameter 1000 | colour --diameter 800 [--m 1.33] [--depth 1] | moon --out <folder> [--from 100 --to 3000] [--seconds 10] | test';
const refuse = m => { console.error(m); process.exit(1) };
const argv = list => { const a = { _: [] }; for (let i = 0; i < list.length; i++) list[i].startsWith('--') ? a[list[i].slice(2)] = list[i + 1] !== undefined && !list[i + 1].startsWith('--') ? list[++i] : 'yes' : a._.push(list[i]); return a };
export function parseM(s) {
  if (s === undefined || s === 'yes') refuse('--m needs a refractive index, like 1.33 or 1.5+0.01i');
  const t = String(s).replace(/\s+/g, ''), r = /^([+]?\d*\.?\d+(?:e[+-]?\d+)?)(?:([+-])(\d*\.?\d+(?:e[+-]?\d+)?)[ij])?$/i.exec(t);
  if (!r) refuse(`--m ${s} is not a refractive index: give it like 1.33 or 1.5+0.01i`);
  const re = +r[1], im = r[3] ? (r[2] === '-' ? -1 : 1) * +r[3] : 0;
  if (!(re > 0) || re > 10) refuse(`--m ${s}: the real part must be above 0 and at most 10`);
  if (im < 0) refuse(`--m ${s}: the absorbing part must be 0 or positive (write 1.5+0.01i, as Bohren and Huffman do)`);
  return [re, im];
}
const num = (a, k, def, lo, hi, what) => {
  if (a[k] === undefined) { if (def === undefined) refuse(`--${k} is needed: ${what}`); return def }
  const v = Number(a[k]); if (!Number.isFinite(v) || v < lo || v > hi) refuse(`--${k} ${a[k]} is not a number from ${lo} to ${hi} (${what})`); return v;
};
const fmtD = d => d >= 1000 ? (d / 1000).toFixed(d >= 10000 ? 0 : 2).replace(/\.?0+$/, '') + ' µm' : Math.round(d) + ' nm';

// ---------- the moon film page ----------
function moonPage(o) {
  const CFG = JSON.stringify(o);
  return `<!doctype html><html><head><meta charset="utf-8"><title>Moon through droplets: Mie colour</title>
<style>html,body{margin:0;background:#04060c;overflow:hidden}canvas{display:block}</style></head><body>
<canvas id="c" width="${o.w}" height="${o.h}"></canvas>
<script>
// Built by scripts/mie.mjs moon. Mie theory after Bohren and Huffman (1983), ported from PyMieScatt (MIT); CIE 1931 colour.
const CFG = ${CFG};
const { mieQ } = (${mieCore.toString()})();
const COL = (${colourCore.toString()})(CFG.L, CFG.CMF, CFG.S);
const cv = document.getElementById('c'), cx = cv.getContext('2d'), W = cv.width, H = cv.height, U = Math.min(W, H) / 1080;
const state = { mode: 'sweep', diameter: CFG.from, depth: CFG.depth, m: CFG.m[0], mi: CFG.m[1], labels: true };
const memo = new Map();
function colourAt(d) { // Beer-Lambert per wavelength, depth at 550 nm
  const key = [d.toFixed(3), state.depth, state.m, state.mi].join('|'); if (memo.has(key)) return memo.get(key);
  const m = [state.m, state.mi], q = CFG.L.map(l => mieQ(m, l, d).Qext), q550 = q[CFG.L.indexOf(550)];
  const T = q.map(v => Math.exp(-state.depth * v / q550)), c = COL.fromT(T);
  const r = { ...c, name: COL.name(c.full), T, bluer: T[CFG.L.indexOf(450)] > T[CFG.L.indexOf(650)] };
  if (memo.size > 4000) memo.clear(); memo.set(key, r); return r;
}
// the diameter at time t: log sweep from -> to, held still for half a second at each end
const dAt = t => { const u = Math.min(1, Math.max(0, (t - 0.5) / Math.max(0.1, CFG.seconds - 1))); return CFG.from * Math.pow(CFG.to / CFG.from, u) };
// a fixed starfield and the moon's seas (seeded, so every draw is the same)
let s = 12345; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
const STARS = Array.from({ length: 260 }, () => [rnd() * W, rnd() * H * 0.8, 0.4 + rnd() * 1.3, 0.25 + rnd() * 0.6]);
// the near side's seas as seen from the north, roughly where they sit: [x, y, rx, ry, tilt], in moon radii (x east = right)
const SEAS = [
  [-0.55, -0.02, 0.26, 0.46, 0.15],  // Oceanus Procellarum
  [-0.26, -0.40, 0.25, 0.21, -0.2],  // Mare Imbrium
  [0.15, -0.36, 0.15, 0.14, 0],      // Mare Serenitatis
  [0.30, -0.06, 0.20, 0.14, 0.3],    // Mare Tranquillitatis
  [0.64, -0.26, 0.10, 0.08, 0],      // Mare Crisium
  [0.52, 0.16, 0.09, 0.13, 0.2],     // Mare Fecunditatis
  [-0.16, 0.34, 0.17, 0.11, 0]];     // Mare Nubium
const CRATERS = [[-0.16, 0.66, 0.05], [-0.12, -0.08, 0.035], [-0.36, -0.14, 0.03], [0.08, 0.56, 0.03]]; // Tycho, Copernicus, Kepler-ish, a southern one
const rgba = (c, a) => 'rgba(' + c.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255)).join(',') + ',' + a + ')';
function moon(x, y, R, col, glow) {
  const c = col.full, lum = Math.min(1, 0.55 + 2 * col.Y); // dimmer when the cloud takes more light (the eye adapts, so not as dim as Y)
  const k = c.map(v => v * lum);
  if (glow) { const g = cx.createRadialGradient(x, y, R * 0.9, x, y, R * 3.2); g.addColorStop(0, rgba(k, 0.32)); g.addColorStop(0.35, rgba(k, 0.10)); g.addColorStop(1, rgba(k, 0)); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, R * 3.2, 0, 6.283); cx.fill() }
  cx.save(); cx.beginPath(); cx.arc(x, y, R, 0, 6.283); cx.clip();
  const g = cx.createRadialGradient(x - R * 0.25, y - R * 0.3, R * 0.1, x, y, R * 1.05); g.addColorStop(0, rgba(k.map(v => v * 1.0), 1)); g.addColorStop(1, rgba(k.map(v => v * 0.74), 1));
  cx.fillStyle = g; cx.fillRect(x - R, y - R, 2 * R, 2 * R);
  const sea = k.map(v => v * 0.6); // soft-edged seas: each a radial fade, squashed into its ellipse
  for (const [sx, sy, rx, ry, a] of SEAS) {
    cx.save(); cx.translate(x + sx * R, y + sy * R); cx.rotate(a); cx.scale(rx / ry, 1);
    const g2 = cx.createRadialGradient(0, 0, 0, 0, 0, ry * R); g2.addColorStop(0, rgba(sea, 0.5)); g2.addColorStop(0.7, rgba(sea, 0.4)); g2.addColorStop(1, rgba(sea, 0));
    cx.fillStyle = g2; cx.beginPath(); cx.arc(0, 0, ry * R, 0, 6.283); cx.fill(); cx.restore();
  }
  if (R > 60) for (const [sx, sy, r] of CRATERS) { // a few bright young craters, soft
    const g3 = cx.createRadialGradient(x + sx * R, y + sy * R, 0, x + sx * R, y + sy * R, r * R * 2.2); g3.addColorStop(0, rgba(k.map(v => Math.min(1, v * 1.15)), 0.55)); g3.addColorStop(1, rgba(k, 0));
    cx.fillStyle = g3; cx.beginPath(); cx.arc(x + sx * R, y + sy * R, r * R * 2.2, 0, 6.283); cx.fill() }
  cx.restore();
}
// the line under the moon; "an" before a vowel sound (every colour name here starts with its own sound: orange, ember, ...)
// the first half names the bands that get through best and are stopped most, read from the transmission over 400-700 nm
const band = l => l < 450 ? 'violet' : l < 495 ? 'blue' : l < 570 ? 'green' : l < 590 ? 'yellow' : l < 620 ? 'orange' : 'red';
function ends(T) { let hi = -1, lo = -1; CFG.L.forEach((l, i) => { if (l < 400 || l > 700) return; if (hi < 0 || T[i] > T[hi]) hi = i; if (lo < 0 || T[i] < T[lo]) lo = i }); return { best: band(CFG.L[hi]), worst: band(CFG.L[lo]), peak: CFG.L[hi] } }
const caption = col => { const e = ends(col.T); return e.best + ' light gets through best, ' + (e.worst === e.best ? 'all bands nearly alike' : e.worst + ' is stopped most') + ': ' + (/^[aeiou]/i.test(col.name) ? 'an ' : 'a ') + col.name + ' moon' };
function draw(t) {
  const d = state.mode === 'sweep' ? dAt(t) : state.diameter, col = colourAt(d);
  cx.fillStyle = '#04060c'; cx.fillRect(0, 0, W, H);
  const sky = cx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#05070f'); sky.addColorStop(1, '#0b0f1c'); cx.fillStyle = sky; cx.fillRect(0, 0, W, H);
  for (const [x, y, r, a] of STARS) { cx.fillStyle = 'rgba(220,228,255,' + (a * 0.7) + ')'; cx.fillRect(x, y, r * U, r * U) }
  const big = Math.min(W * 0.30, H * 0.20), my = H * (W > H ? 0.42 : 0.38);
  moon(W / 2, my, big, col, true);
  // the row of small moons: each step of the sweep, lit once the droplets have grown that far
  const n = CFG.row.length, gap = W / (n + 1), r = Math.min(gap * 0.34, 56 * U), ry = H * (W > H ? 0.80 : 0.75);
  cx.textAlign = 'center'; cx.textBaseline = 'top';
  CFG.row.forEach((dd, i) => {
    const x = gap * (i + 1), on = state.mode !== 'sweep' || dd <= d * 1.0001;
    if (on) moon(x, ry, r, colourAt(dd), false); else { cx.strokeStyle = 'rgba(200,210,235,0.22)'; cx.lineWidth = 1.5 * U; cx.beginPath(); cx.arc(x, ry, r, 0, 6.283); cx.stroke() }
    if (state.labels) { cx.fillStyle = on ? 'rgba(230,234,245,0.85)' : 'rgba(200,210,235,0.35)'; cx.font = (20 * U) + 'px Segoe UI, Arial, sans-serif'; cx.fillText(CFG.rowLabels[i], x, ry + r + 12 * U) }
  });
  if (state.labels) {
    cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; cx.fillStyle = 'rgba(240,243,250,0.95)';
    cx.font = '600 ' + (54 * U) + 'px Segoe UI, Arial, sans-serif';
    cx.fillText('droplets ' + (d >= 1000 ? (d / 1000).toFixed(2) + ' µm' : Math.round(d) + ' nm'), W / 2, my + big + 120 * U);
    cx.font = (30 * U) + 'px Segoe UI, Arial, sans-serif'; cx.fillStyle = 'rgba(220,226,240,0.8)';
    cx.fillText(caption(col), W / 2, my + big + 170 * U);
    cx.font = (18 * U) + 'px Segoe UI, Arial, sans-serif'; cx.fillStyle = 'rgba(200,208,228,0.55)';
    cx.fillText('Mie theory (Bohren & Huffman 1983), water m = ' + state.m + (state.mi ? '+' + state.mi + 'i' : '') + ', optical depth ' + state.depth + ' at 550 nm, CIE 1931 colour', W / 2, H - 36 * U);
  }
  window.film.t = t; window.film.d = d; window.film.colour = col.hex; window.film.caption = caption(col);
}
const params = () => [
  { name: 'mode', label: 'Droplets: sweep over the clip, or hold one size', type: 'choice', options: ['sweep', 'hold'], value: state.mode, live: true },
  { name: 'diameter', label: 'Droplet diameter (nm), when held', type: 'number', min: CFG.from, max: CFG.to, step: 10, value: Math.round(state.diameter), live: true },
  { name: 'depth', label: 'Optical depth at 550 nm', type: 'number', min: 0.2, max: 6, step: 0.1, value: state.depth, live: true },
  { name: 'm', label: 'Refractive index (real part)', type: 'number', min: 1.05, max: 2, step: 0.01, value: state.m, live: true },
  { name: 'labels', label: 'Labels', type: 'bool', value: state.labels, live: true }];
window.film = { seconds: CFG.seconds, ready: Promise.resolve(), t: 0, draw(t) { draw(t); return Promise.resolve() }, params: params(),
  set(o) {
    for (const [k, v] of Object.entries(o || {})) {
      if (k === 'mode') { if (!['sweep', 'hold'].includes(v)) throw Error('mode is sweep or hold'); state.mode = v }
      else if (k === 'diameter') { const n = +v; if (!(n > 0)) throw Error('diameter must be above 0'); state.diameter = n; if (!('mode' in o)) state.mode = 'hold' }
      else if (k === 'depth') { const n = +v; if (!(n > 0)) throw Error('depth must be above 0'); state.depth = n }
      else if (k === 'm') { const n = +v; if (!(n > 1)) throw Error('m must be above 1'); state.m = n }
      else if (k === 'labels') state.labels = v === true || v === 'true' || v === 1;
      else throw Error('no setting called ' + k);
    }
    memo.clear(); this.params = params(); return this.draw(this.t);
  } };
draw(0);
</script></body></html>`;
}

// ---------- self-test ----------
const REF = [ // PyMieScatt Mie.py @1e79410 MieQ(..., asDict=True), default medium 1.00027316, run with numpy 2.5.5 / scipy 1.18.1
  { m: [1.77, 0.63], w: 375, d: 300, Qext: 2.858236611405033, Qsca: 1.314726287688887, Qabs: 1.543510323716146, g: 0.7251642264687953, Qback: 0.2013103345718991 },
  { m: [1.33, 0], w: 550, d: 1000, Qext: 3.92411996802069, Qsca: 3.92411996802069, Qabs: 0, g: 0.855801380885437, Qback: 0.5030693899205823 },
  { m: [1.5, 0.01], w: 532, d: 200, Qext: 0.40806005444392607, Qsca: 0.37130598356922984, Qabs: 0.03675407087469623, g: 0.2898679107158072, Qback: 0.23203847667958524 },
  { m: [1.33, 0], w: 450, d: 800, Qext: 3.875601401240785, Qsca: 3.8756014012407847, Qabs: 0, g: 0.8560815521400448, Qback: 0.4359048329934603 },
  { m: [1.55, 0.001], w: 633, d: 5000, Qext: 2.096228553060938, Qsca: 1.9845010800713774, Qabs: 0.11172747298956054, g: 0.7343832859137607, Qback: 0.6238463856648887 },
  { m: [1.5, 0], w: 550, d: 5, Qext: 1.5321720698843432e-07, Qsca: 1.5321720698843432e-07, Qabs: 0, g: 0, Qback: 2.2982581048265148e-07 },
  { m: [1.33, 0], w: 550, d: 100000, Qext: 2.0355667223334692, Qsca: 2.0355667223334692, Qabs: 0, g: 0.8811388974775818, Qback: 3.5090446350941407 }];
const REF_AB = { m: [1.33, 0.01], x: 3, an: [[0.5150835990249389, -0.47132694652984747], [0.3479888777055075, -0.45605590671572227], [0.055501394693178226, -0.21135895966467247], [0.0020144947766538275, -0.032085004898284065]],
  bn: [[0.7260795276722447, -0.41784506057972426], [0.4073851370727555, -0.45479800390533864], [0.014159524755970633, -0.09522549739405814], [0.00041722905511739955, -0.008285185425270201]] };

// where the light turns blue: the smallest diameter at which 450 nm gets through better than 650 nm
export function colourTurn({ m = 1.33, from = 100, to = 3000, stepNm = 5 } = {}) {
  for (let d = from; d <= to; d += stepNm) { const a = mieQ(m, 450, d).Qext, b = mieQ(m, 650, d).Qext; if (a < b) return d }
  return null;
}

async function test() {
  let pass = 0, fail = 0; const ok = (name, c, extra = '') => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + name + (extra ? '  (' + extra + ')' : '')) };
  const rel = (a, b) => Math.abs(a - b) / Math.max(Math.abs(b), 1e-300);
  // 1. extinction paradox
  const big = [1e4, 3e4, 1e5].map(d => mieQ(1.33, 550, d).Qext);
  ok('extinction paradox: Qext tends to 2 for large droplets (x = 57, 171, 571)', Math.abs(big[2] - 2) < 0.05 && Math.abs(big[1] - 2) < 0.08, big.map(v => v.toFixed(4)).join(', '));
  const absorb = mieQ([1.5, 0.5], 550, 1e5);
  ok('extinction paradox holds for an absorbing sphere too (Qext ~ 2; Qabs ~ 1 minus surface reflection)', Math.abs(absorb.Qext - 2) < 0.03 && absorb.Qabs > 0.8 && absorb.Qabs < 1, `Qext ${absorb.Qext.toFixed(4)}, Qabs ${absorb.Qabs.toFixed(4)}`);
  // 2. Rayleigh
  const r4 = mieQ(1.33, 400, 20).Qsca / mieQ(1.33, 800, 20).Qsca, csca = w => mieQ(1.33, w, 10).Qsca;
  ok("Rayleigh: a 20 nm droplet scatters 400 nm light 16x more than 800 nm (λ^-4) within 2%", Math.abs(r4 / 16 - 1) < 0.02, 'ratio ' + r4.toFixed(3));
  const slope = Math.log(csca(700) / csca(350)) / Math.log(700 / 350);
  ok('Rayleigh: the slope of log Qsca against log λ is -4 within 0.05 for 10 nm droplets', Math.abs(slope + 4) < 0.05, 'slope ' + slope.toFixed(4));
  const ray = mieQ(1.33, 550, 30), x = Math.PI * 30 / 550, mm = 1.33 / 1.00027316, LL = (mm * mm - 1) / (mm * mm + 2), qr = 8 / 3 * x ** 4 * LL * LL;
  ok('Rayleigh: the full Mie series at x = 0.17 agrees with 8/3 x^4 |(m²-1)/(m²+2)|² within 1%', rel(ray.Qsca, qr) < 0.01, `${ray.Qsca.toExponential(4)} vs ${qr.toExponential(4)}`);
  // 3. PyMieScatt's own values
  let worst = 0;
  for (const r of REF) { const q = mieQ(r.m, r.w, r.d); for (const k of ['Qext', 'Qsca', 'g', 'Qback']) { const e = Math.abs(q[k] - r[k]) / Math.max(1e-12, Math.abs(r[k]) || 1); if (r[k] !== 0) worst = Math.max(worst, e) } if (Math.abs(q.Qabs - r.Qabs) > 1e-9) worst = Math.max(worst, 1) }
  ok(`PyMieScatt MieQ: ${REF.length} (m, λ, d) cases match Qext, Qsca, Qabs, g, Qback to 1e-6 relative`, worst < 1e-6, 'worst ' + worst.toExponential(2));
  const ab = mieAB([1.33 / 1.00027316 * 1.00027316, 0.01], 3); let wab = 0;
  REF_AB.an.forEach((a, i) => { wab = Math.max(wab, Math.hypot(ab.an[i][0] - a[0], ab.an[i][1] - a[1]) / Math.hypot(...a), Math.hypot(ab.bn[i][0] - REF_AB.bn[i][0], ab.bn[i][1] - REF_AB.bn[i][1]) / Math.hypot(...REF_AB.bn[i])) });
  ok('PyMieScatt Mie_ab(1.33+0.01i, x=3): a1..a4 and b1..b4 match to 1e-6 relative', wab < 1e-6 && ab.nmax === 11, 'worst ' + wab.toExponential(2) + ', nmax ' + ab.nmax);
  const { npRound } = mieCore();
  ok("nmax rounds halves to even, as numpy does (2.5 -> 2, 3.5 -> 4)", npRound(2.5) === 2 && npRound(3.5) === 4 && npRound(3.49) === 3);
  // 4. colour tables and the colour turn
  const wp = colours.fromT(LAMBDA.map(() => 1)), sy = CMF.reduce((s, c) => s + c[1], 0) * 10;
  ok('CIE tables: D65 through the 1931 functions lands on the D65 white point (0.3127, 0.3290) within 0.001', Math.abs(wp.x - 0.3127) < 0.001 && Math.abs(wp.y - 0.3290) < 0.001, `x ${wp.x.toFixed(4)} y ${wp.y.toFixed(4)}`);
  ok('CIE tables: the sum of ybar over 380-780 nm is 106.86 within 0.1%', Math.abs(sy / 106.857 - 1) < 0.001, sy.toFixed(3));
  ok('no cloud (depth 0) leaves daylight white', cloudColour(800, { depth: 0 }).fullHex === '#ffffff');
  const turn = colourTurn();
  ok('colour turn: blue (450 nm) gets through better than red (650 nm) from about 1 µm (650 to 1300 nm)', turn >= 650 && turn <= 1300, 'turn at ' + turn + ' nm');
  const seq = [150, 900, 1050, 1100, 1300].map(d => cloudColour(d, { depth: 2 })), [small, , , , blue] = seq;
  ok('150 nm droplets redden the light (red kept more than blue)', small.T[LAMBDA.indexOf(650)] > small.T[LAMBDA.indexOf(450)] && small.full[0] > small.full[2], small.name + ' ' + small.fullHex);
  ok('the moon goes orange, ember, pink, violet, blue as droplets grow 150 nm -> 1.3 µm (depth 2)', /orange/.test(seq[0].name) && /ember|orange/.test(seq[1].name) && /pink|rose/.test(seq[2].name) && /violet/.test(seq[3].name) && /blue/.test(seq[4].name) && blue.full[2] > blue.full[0], seq.map(c => c.diameter + ' ' + c.name).join(', '));
  // 5. the film page
  const { mkdtempSync, rmSync, readFileSync } = fs, os = await import('node:os'), dir = mkdtempSync(path.join(os.tmpdir(), 'mie '));
  try {
    const page = path.join(dir, 'film.html'); makeMoon({ out: dir, from: 100, to: 3000, seconds: 6, depth: 2, m: [1.33, 0], w: 540, h: 960 });
    const h = readFileSync(page, 'utf8');
    ok('moon page keeps the film contract (seconds, ready, draw(t)), params and set(), and no network', /window\.film = \{ seconds: CFG\.seconds, ready:/.test(h) && /draw\(t\)/.test(h) && /set\(o\)/.test(h) && /name: 'diameter'/.test(h) && !/https?:\/\//.test(h));
    // run the page's own script in a stub canvas: same diameter and colour for the same t, also after a jump back
    const stub = () => new Proxy(function () { }, { get: (t, k) => k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() { } }) : (k in t ? t[k] : stub()), set: () => true, apply: () => stub() });
    const src = /<script>([\s\S]*)<\/script>/.exec(h)[1], win = {};
    new Function('window', 'document', src)(win, { getElementById: () => ({ width: 540, height: 960, getContext: () => stub() }) });
    const F = win.film, ps = F.params, TYPES = ['number', 'choice', 'color', 'bool', 'text'];
    ok('moon page: 3 to 6 params, each with name, label, type, value and live, diameter among them', ps.length >= 3 && ps.length <= 6 && ps.every(p => p.name && p.label && TYPES.includes(p.type) && p.value !== undefined && typeof p.live === 'boolean') && ps.some(p => p.name === 'diameter' && p.live));
    await F.draw(1); const c1 = F.colour, d1 = F.d; await F.draw(5); const c5 = F.colour; await F.draw(1);
    ok('moon page: draw(t) is the same after a jump back, and the moon changes colour over the clip', F.colour === c1 && F.d === d1 && c1 !== c5, `${c1} at 1 s, ${c5} at 5 s`);
    const want = cloudColour(F.d, { depth: 2 }).hex;
    ok('moon page: the colour it draws is the colour the command line computes', F.colour === want, F.colour + ' vs ' + want);
    await F.set({ diameter: 1000 }); const held = F.colour; await F.draw(0.2);
    ok('moon page: set({ diameter }) holds that size at every t', F.colour === held && F.d === 1000 && held === cloudColour(1000, { depth: 2 }).hex, held);
    const caps = new Set(), bandOf = l => l < 450 ? 'violet' : l < 495 ? 'blue' : l < 570 ? 'green' : l < 590 ? 'yellow' : l < 620 ? 'orange' : 'red'; let wrongBest = null;
    for (let d = 100; d <= 3000; d += 25) {
      await F.set({ diameter: d }); caps.add(F.caption);
      const T = cloudColour(d, { depth: 2 }).T, vis = LAMBDA.map((l, i) => [l, T[i]]).filter(([l]) => l >= 400 && l <= 700), peak = vis.reduce((a, b) => b[1] > a[1] ? b : a)[0];
      if (!F.caption.startsWith(bandOf(peak) + ' light gets through best')) wrongBest = `${d} nm: peak ${peak} nm, caption "${F.caption}"`;
    }
    ok('moon page: the band named as getting through best is where the transmitted spectrum peaks, every 25 nm from 100 nm to 3 µm', !wrongBest, wrongBest || '117 sizes');
    const badA = [...caps].filter(c => /\ba [aeiou]/i.test(c));
    ok(`moon page: no caption has "a" before a vowel sound (${caps.size} captions, 100 nm to 3 µm)`, !badA.length && [...caps].some(c => / an orange moon/.test(c)), badA[0] || [...caps].filter(c => / an /.test(c)).slice(0, 2).join(' | '));
  } finally { rmSync(dir, { recursive: true, force: true }) }
  // 6. refusals, one line each
  const { spawnSync } = await import('node:child_process'), me = fileURLToPath(import.meta.url);
  const no = (name, want, ...a) => { const q = spawnSync(process.execPath, [me, ...a], { encoding: 'utf8' }), t = (q.stdout + q.stderr).trim(); ok(name, q.status !== 0 && want.test(t) && t.split('\n').length === 1, t) };
  no('refuses a broken refractive index in one line', /refractive index/, 'q', '--m', 'water', '--wavelength', '550', '--diameter', '1000');
  no('refuses an absorbing part below zero in one line', /absorbing part/, 'q', '--m', '1.5-0.1i', '--wavelength', '550', '--diameter', '1000');
  no('refuses a negative diameter in one line', /--diameter/, 'colour', '--diameter', '-5');
  no('refuses a missing wavelength in one line', /--wavelength/, 'q', '--m', '1.33', '--diameter', '1000');
  no('refuses moon without --out in one line', /--out/, 'moon');
  no('refuses from >= to in one line', /--from/, 'moon', '--out', path.join(dir, 'x'), '--from', '900', '--to', '300');
  no('refuses an unknown command in one line', /use: node scripts\/mie\.mjs/, 'dance');
  console.log(`mie self-test: ${pass} passed, ${fail} failed` + (turn ? `; the light turns blue at ${turn} nm (water, 450 vs 650 nm)` : ''));
  if (fail) process.exit(1);
}

function makeMoon(o) {
  fs.mkdirSync(o.out, { recursive: true });
  const n = o.w > o.h ? 9 : 7, row = Array.from({ length: n }, (_, i) => o.from * Math.pow(o.to / o.from, i / (n - 1)));
  const html = moonPage({ seconds: o.seconds, from: o.from, to: o.to, depth: o.depth, m: o.m, w: o.w, h: o.h, row, rowLabels: row.map(fmtD), L: LAMBDA, CMF, S: D65 });
  const file = path.join(o.out, 'film.html'); fs.writeFileSync(file, html); return file;
}

// ---------- command line ----------
if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = argv(process.argv.slice(2)), cmd = a._[0];
  if (cmd === 'q') {
    const m = parseM(a.m ?? '1.33'), w = num(a, 'wavelength', undefined, 1, 1e7, 'the wavelength in nm'), d = num(a, 'diameter', undefined, 0.001, 1e7, 'the diameter in nm');
    const nMedium = num(a, 'medium', 1.00027316, 1, 3, 'the refractive index around the droplet'), q = mieQ(m, w, d, { nMedium }), x = Math.PI * d / w;
    if (a.json) console.log(JSON.stringify({ m, wavelength: w, diameter: d, x, ...q }, null, 1));
    else console.log(`m ${m[0]}${m[1] ? '+' + m[1] + 'i' : ''}, wavelength ${w} nm, diameter ${d} nm, size parameter x = ${x.toFixed(4)}${x <= 0.05 ? ' (Rayleigh)' : ''}\n` +
      `Qext ${q.Qext.toPrecision(8)}  (extinction efficiency)\nQsca ${q.Qsca.toPrecision(8)}  (scattering)\nQabs ${q.Qabs.toPrecision(8)}  (absorption)\ng    ${q.g.toPrecision(8)}  (asymmetry: 0 even, 1 all forward)`);
  } else if (cmd === 'colour' || cmd === 'color') {
    const d = num(a, 'diameter', undefined, 1, 1e6, 'the droplet diameter in nm'), m = parseM(a.m ?? '1.33'), depth = num(a, 'depth', 1, 0, 50, 'the optical depth at 550 nm');
    const c = cloudColour(d, { m, depth }), at = l => c.T[LAMBDA.indexOf(l)];
    if (a.json) console.log(JSON.stringify({ diameter: d, m, depth, hex: c.hex, fullHex: c.fullHex, name: c.name, xy: [c.x, c.y], Y: c.Y, kept: Object.fromEntries(LAMBDA.map((l, i) => [l, c.T[i]])) }, null, 1));
    else console.log(`droplets ${fmtD(d)} (m ${m[0]}${m[1] ? '+' + m[1] + 'i' : ''}), optical depth ${depth} at 550 nm, daylight (D65) behind\n` +
      `true colour ${c.hex} (brightness Y ${c.Y.toFixed(3)}), hue at full brightness ${c.fullHex}: ${c.name}\n` +
      `kept: 450 nm ${(100 * at(450)).toFixed(1)}%, 550 nm ${(100 * at(550)).toFixed(1)}%, 650 nm ${(100 * at(650)).toFixed(1)}%: ` + (at(450) > at(650) ? 'blue light is stopped least' : 'blue light is stopped most') + `\nCIE 1931 xy (${c.x.toFixed(4)}, ${c.y.toFixed(4)})`);
  } else if (cmd === 'moon') {
    if (!a.out || a.out === 'yes') refuse('moon needs --out <folder> for film.html');
    const from = num(a, 'from', 100, 10, 1e5, 'the smallest droplet diameter in nm'), to = num(a, 'to', 3000, 10, 1e5, 'the largest droplet diameter in nm');
    if (from >= to) refuse(`--from ${from} must be smaller than --to ${to}`);
    const seconds = num(a, 'seconds', 10, 1, 600, 'the clip length'), depth = num(a, 'depth', 2, 0.05, 20, 'the optical depth at 550 nm'), m = parseM(a.m ?? '1.33');
    const sz = /^(\d+)x(\d+)$/.exec(a.size || '1080x1920'); if (!sz || +sz[1] < 64 || +sz[2] < 64 || +sz[1] > 4096 || +sz[2] > 4096) refuse(`--size ${a.size} should be like 1080x1920 (64 to 4096 each)`);
    const file = makeMoon({ out: a.out, from, to, seconds, depth, m, w: +sz[1], h: +sz[2] }), turn = colourTurn({ m, from, to });
    console.log(`wrote ${file}\ndroplets ${fmtD(from)} to ${fmtD(to)} over ${seconds} s, optical depth ${depth}; ` + (turn ? `the light turns blue at ${fmtD(turn)}` : 'the light does not turn blue in this range') +
      `\nlive settings: mode, diameter, depth, m, labels (window.film.set)\nrender: node scripts/render.mjs "${file}" moon.mp4 --shape ${sz[1]}x${sz[2]}`);
  } else if (cmd === 'test') await test();
  else refuse(USE);
}
