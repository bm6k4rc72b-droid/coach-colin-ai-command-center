#!/usr/bin/env node
// The true sun for any place and moment: where it stands, where shadows fall, when it rises and sets, and a Sun lamp aimed
// the same way in Blender or three.js. Zero dependencies, nothing leaves this computer.
//   node scripts/sun.mjs at <lat>,<lon> "<YYYY-MM-DD HH:MM[:SS]>" [--tz +05:30|Asia/Colombo] [--json]
//        azimuth (degrees from north, clockwise), elevation (refraction-corrected), zenith, the shadow per metre of height
//        and its direction in words, and the light: day, golden hour, blue hour, civil/nautical/astronomical twilight or night.
//        Fine detail: [--height <m above sea>] [--pressure <hPa>] [--temp <C>] [--deltat <s>] [--fast yes] (Grena3, 2010-2110)
//   node scripts/sun.mjs day <lat>,<lon> <YYYY-MM-DD> [--tz ...] [--twilight civil|nautical|astronomical] [--json]
//        dawn, sunrise, the morning and evening golden and blue hours, solar noon, sunset and dusk; says it plainly when the
//        sun never sets (polar day) or never rises (polar night)
//   node scripts/sun.mjs light <lat>,<lon> "<date time>" [--tz ...] --for blender|three|json [--north +y|-y|+x|-x] [--distance 100]
//        Blender: the Sun lamp's rotation_euler in radians and a one-line bpy snippet; three.js: the DirectionalLight position;
//        both with a sun and sky colour hint by elevation (warm low, neutral high) and the axes spelled out
//   node scripts/sun.mjs find <lat>,<lon> <YYYY-MM-DD> --elevation 6 [--rising yes|no] [--tz ...]
//        the time the sun stands at that height (6 = golden-hour light, -4 = golden/blue line, -6 = end of civil twilight)
//   node scripts/sun.mjs page <lat>,<lon> --out <folder> [--date 2026-06-21] [--time 12:00] [--tz ...] [--seconds 12] [--size 1080x1080]
//        writes <folder>/film.html: a top-down block of buildings with their true shadows and the sun's path drawn as a ring
//        (edge = horizon, centre = straight up). It keeps the film contract (window.film = { seconds, ready, draw(t) }, t
//        sweeping one day), so render.mjs records it; window.film.params lists the live settings (hour, day, city, lat, lon,
//        utc, sweep) and window.film.set({ name: value }) redraws. Setting hour turns sweep off, so that hour holds at any t
//        (dragging the hour moves the shadows); sweep: true brings the day sweep back. The SPA code above is written into the page, so it computes live.
//   node scripts/sun.mjs test        self-test
// Axes: Blender Z up, X east, north +Y (what osm.mjs and terrain.mjs OBJ files become through Blender's default OBJ import,
// and what Blender's Sun Position add-on assumes); three.js and the OBJ files Y up, X east, -Z north.
// import { sunPosition, sunTimes } from './sun.mjs'
//   sunPosition(lat, lon, date, {elevation, pressure, temperature, deltaT}) -> {azimuth, elevation, zenith, trueElevation, ...}
//   sunTimes(lat, lon, 'YYYY-MM-DD', {twilight, tz, deltaT}) -> {dawn, sunrise, solarNoon, sunset, dusk, golden, blue, polar}
// Built from: klausbrunner/solarpositioning (MIT), NREL SPA (Reda & Andreas 2004) and sunrise/sunset (ported, commit 72addfa7c900b4f4be65591774bd34ec84dd57c0)
import './oops.js'; // plain-English errors
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';

const D = Math.PI / 180, rad = d => d * D, deg = r => r / D;
const limitTo = (d, max) => { const r = d % max, l = r < 0 ? r + max : r; return l >= max ? 0 : l };
const poly = (x, c) => { let s = c[c.length - 1]; for (let i = c.length - 2; i >= 0; i--) s = x * s + c[i]; return s };
const say = m => { const e = new Error(m); e.sun = true; return e };

// ---------- SPA periodic terms (Reda & Andreas 2004, tables A4.2 and A4.3, as in solarpositioning) ----------
const TERMS_L = [
  [[175347046, 0, 0], [3341656, 4.6692568, 6283.07585], [34894, 4.6261, 12566.1517], [3497, 2.7441, 5753.3849], [3418, 2.8289, 3.5231], [3136, 3.6277, 77713.7715], [2676, 4.4181, 7860.4194], [2343, 6.1352, 3930.2097], [1324, 0.7425, 11506.7698], [1273, 2.0371, 529.691], [1199, 1.1096, 1577.3435], [990, 5.233, 5884.927], [902, 2.045, 26.298], [857, 3.508, 398.149], [780, 1.179, 5223.694], [753, 2.533, 5507.553], [505, 4.583, 18849.228], [492, 4.205, 775.523], [357, 2.92, 0.067], [317, 5.849, 11790.629], [284, 1.899, 796.298], [271, 0.315, 10977.079], [243, 0.345, 5486.778], [206, 4.806, 2544.314], [205, 1.869, 5573.143], [202, 2.458, 6069.777], [156, 0.833, 213.299], [132, 3.411, 2942.463], [126, 1.083, 20.775], [115, 0.645, 0.98], [103, 0.636, 4694.003], [102, 0.976, 15720.839], [102, 4.267, 7.114], [99, 6.21, 2146.17], [98, 0.68, 155.42], [86, 5.98, 161000.69], [85, 1.3, 6275.96], [85, 3.67, 71430.7], [80, 1.81, 17260.15], [79, 3.04, 12036.46], [75, 1.76, 5088.63], [74, 3.5, 3154.69], [74, 4.68, 801.82], [70, 0.83, 9437.76], [62, 3.98, 8827.39], [61, 1.82, 7084.9], [57, 2.78, 6286.6], [56, 4.39, 14143.5], [56, 3.47, 6279.55], [52, 0.19, 12139.55], [52, 1.33, 1748.02], [51, 0.28, 5856.48], [49, 0.49, 1194.45], [41, 5.37, 8429.24], [41, 2.4, 19651.05], [39, 6.17, 10447.39], [37, 6.04, 10213.29], [37, 2.57, 1059.38], [36, 1.71, 2352.87], [36, 1.78, 6812.77], [33, 0.59, 17789.85], [30, 0.44, 83996.85], [30, 2.74, 1349.87], [25, 3.16, 4690.48]],
  [[628331966747, 0, 0], [206059, 2.678235, 6283.07585], [4303, 2.6351, 12566.1517], [425, 1.59, 3.523], [119, 5.796, 26.298], [109, 2.966, 1577.344], [93, 2.59, 18849.23], [72, 1.14, 529.69], [68, 1.87, 398.15], [67, 4.41, 5507.55], [59, 2.89, 5223.69], [56, 2.17, 155.42], [45, 0.4, 796.3], [36, 0.47, 775.52], [29, 2.65, 7.11], [21, 5.34, 0.98], [19, 1.85, 5486.78], [19, 4.97, 213.3], [17, 2.99, 6275.96], [16, 0.03, 2544.31], [16, 1.43, 2146.17], [15, 1.21, 10977.08], [12, 2.83, 1748.02], [12, 3.26, 5088.63], [12, 5.27, 1194.45], [12, 2.08, 4694], [11, 0.77, 553.57], [10, 1.3, 6286.6], [10, 4.24, 1349.87], [9, 2.7, 242.73], [9, 5.64, 951.72], [8, 5.3, 2352.87], [6, 2.65, 9437.76], [6, 4.67, 4690.48]],
  [[52919, 0, 0], [8720, 1.0721, 6283.0758], [309, 0.867, 12566.152], [27, 0.05, 3.52], [16, 5.19, 26.3], [16, 3.68, 155.42], [10, 0.76, 18849.23], [9, 2.06, 77713.77], [7, 0.83, 775.52], [5, 4.66, 1577.34], [4, 1.03, 7.11], [4, 3.44, 5573.14], [3, 5.14, 796.3], [3, 6.05, 5507.55], [3, 1.19, 242.73], [3, 6.12, 529.69], [3, 0.31, 398.15], [3, 2.28, 553.57], [2, 4.38, 5223.69], [2, 3.75, 0.98]],
  [[289, 5.844, 6283.076], [35, 0, 0], [17, 5.49, 12566.15], [3, 5.2, 155.42], [1, 4.72, 3.52], [1, 5.3, 18849.23], [1, 5.97, 242.73]],
  [[114, 3.142, 0], [8, 4.13, 6283.08], [1, 3.84, 12566.15]],
  [[1, 3.14, 0]],
];
const TERMS_B = [
  [[280, 3.199, 84334.662], [102, 5.422, 5507.553], [80, 3.88, 5223.69], [44, 3.7, 2352.87], [32, 4, 1577.34]],
  [[9, 3.9, 5507.55], [6, 1.73, 5223.69]],
];
const TERMS_R = [
  [[100013989, 0, 0], [1670700, 3.0984635, 6283.07585], [13956, 3.05525, 12566.1517], [3084, 5.1985, 77713.7715], [1628, 1.1739, 5753.3849], [1576, 2.8469, 7860.4194], [925, 5.453, 11506.77], [542, 4.564, 3930.21], [472, 3.661, 5884.927], [346, 0.964, 5507.553], [329, 5.9, 5223.694], [307, 0.299, 5573.143], [243, 4.273, 11790.629], [212, 5.847, 1577.344], [186, 5.022, 10977.079], [175, 3.012, 18849.228], [110, 5.055, 5486.778], [98, 0.89, 6069.78], [86, 5.69, 15720.84], [86, 1.27, 161000.69], [65, 0.27, 17260.15], [63, 0.92, 529.69], [57, 2.01, 83996.85], [56, 5.24, 71430.7], [49, 3.25, 2544.31], [47, 2.58, 775.52], [45, 5.54, 9437.76], [43, 6.01, 6275.96], [39, 5.36, 4694], [38, 2.39, 8827.39], [37, 0.83, 19651.05], [37, 4.9, 12139.55], [36, 1.67, 12036.46], [35, 1.84, 2942.46], [33, 0.24, 7084.9], [32, 0.18, 5088.63], [32, 1.78, 398.15], [28, 1.21, 6286.6], [28, 1.9, 6279.55], [26, 4.59, 10447.39]],
  [[103019, 1.10749, 6283.07585], [1721, 1.0644, 12566.1517], [702, 3.142, 0], [32, 1.02, 18849.23], [31, 2.84, 5507.55], [25, 1.32, 5223.69], [18, 1.42, 1577.34], [10, 5.91, 10977.08], [9, 1.42, 6275.96], [9, 0.27, 5486.78]],
  [[4359, 5.7846, 6283.0758], [124, 5.579, 12566.152], [12, 3.14, 0], [9, 3.63, 77713.77], [6, 1.87, 5573.14], [3, 5.47, 18849.23]],
  [[145, 4.273, 6283.076], [7, 3.92, 12566.15]],
  [[4, 2.56, 6283.08]],
];
const NUTATION = [[297.85036, 445267.11148, -0.0019142, 1 / 189474], [357.52772, 35999.05034, -0.0001603, -1 / 300000], [134.96298, 477198.867398, 0.0086972, 1 / 56250], [93.27191, 483202.017538, -0.0036825, 1 / 327270], [125.04452, -1934.136261, 0.0020708, 1 / 450000]];
const TERMS_Y = [[0, 0, 0, 0, 1], [-2, 0, 0, 2, 2], [0, 0, 0, 2, 2], [0, 0, 0, 0, 2], [0, 1, 0, 0, 0], [0, 0, 1, 0, 0], [-2, 1, 0, 2, 2], [0, 0, 0, 2, 1], [0, 0, 1, 2, 2], [-2, -1, 0, 2, 2], [-2, 0, 1, 0, 0], [-2, 0, 0, 2, 1], [0, 0, -1, 2, 2], [2, 0, 0, 0, 0], [0, 0, 1, 0, 1], [2, 0, -1, 2, 2], [0, 0, -1, 0, 1], [0, 0, 1, 2, 1], [-2, 0, 2, 0, 0], [0, 0, -2, 2, 1], [2, 0, 0, 2, 2], [0, 0, 2, 2, 2], [0, 0, 2, 0, 0], [-2, 0, 1, 2, 2], [0, 0, 0, 2, 0], [-2, 0, 0, 2, 0], [0, 0, -1, 2, 1], [0, 2, 0, 0, 0], [2, 0, -1, 0, 1], [-2, 2, 0, 2, 2], [0, 1, 0, 0, 1], [-2, 0, 1, 0, 1], [0, -1, 0, 0, 1], [0, 0, 2, -2, 0], [2, 0, -1, 2, 1], [2, 0, 1, 2, 2], [0, 1, 0, 2, 2], [-2, 1, 1, 0, 0], [0, -1, 0, 2, 2], [2, 0, 0, 2, 1], [2, 0, 1, 0, 0], [-2, 0, 2, 2, 2], [-2, 0, 1, 2, 1], [2, 0, -2, 0, 1], [2, 0, 0, 0, 1], [0, -1, 1, 0, 0], [-2, -1, 0, 2, 1], [-2, 0, 0, 0, 1], [0, 0, 2, 2, 1], [-2, 0, 2, 0, 1], [-2, 1, 0, 2, 1], [0, 0, 1, -2, 0], [-1, 0, 1, 0, 0], [-2, 1, 0, 0, 0], [1, 0, 0, 0, 0], [0, 0, 1, 2, 0], [0, 0, -2, 2, 2], [-1, -1, 1, 0, 0], [0, 1, 1, 0, 0], [0, -1, 1, 2, 2], [2, -1, -1, 2, 2], [0, 0, 3, 2, 2], [2, -1, 0, 2, 2]];
const TERMS_PE = [[-171996, -174.2, 92025, 8.9], [-13187, -1.6, 5736, -3.1], [-2274, -0.2, 977, -0.5], [2062, 0.2, -895, 0.5], [1426, -3.4, 54, -0.1], [712, 0.1, -7, 0], [-517, 1.2, 224, -0.6], [-386, -0.4, 200, 0], [-301, 0, 129, -0.1], [217, -0.5, -95, 0.3], [-158, 0, 0, 0], [129, 0.1, -70, 0], [123, 0, -53, 0], [63, 0, 0, 0], [63, 0.1, -33, 0], [-59, 0, 26, 0], [-58, -0.1, 32, 0], [-51, 0, 27, 0], [48, 0, 0, 0], [46, 0, -24, 0], [-38, 0, 16, 0], [-31, 0, 13, 0], [29, 0, 0, 0], [29, 0, -12, 0], [26, 0, 0, 0], [-22, 0, 0, 0], [21, 0, -10, 0], [17, -0.1, 0, 0], [16, 0, -8, 0], [-16, 0.1, 7, 0], [-15, 0, 9, 0], [-13, 0, 7, 0], [-12, 0, 6, 0], [11, 0, 0, 0], [-10, 0, 5, 0], [-8, 0, 3, 0], [7, 0, -3, 0], [-7, 0, 0, 0], [-7, 0, 3, 0], [-7, 0, 3, 0], [6, 0, 0, 0], [6, 0, -3, 0], [6, 0, -3, 0], [-6, 0, 3, 0], [-6, 0, 3, 0], [5, 0, 0, 0], [-5, 0, 3, 0], [-5, 0, 3, 0], [-5, 0, 3, 0], [4, 0, 0, 0], [4, 0, 0, 0], [4, 0, 0, 0], [-4, 0, 0, 0], [-4, 0, 0, 0], [-4, 0, 0, 0], [3, 0, 0, 0], [-3, 0, 0, 0], [-3, 0, 0, 0], [-3, 0, 0, 0], [-3, 0, 0, 0], [-3, 0, 0, 0], [-3, 0, 0, 0], [-3, 0, 0, 0]];
const OBLIQUITY = [84381.448, -4680.93, -1.55, 1999.25, -51.38, -249.67, -39.05, 7.12, 27.87, 5.79, 2.45];

// ---------- time ----------
export const julianDay = ms => 2440587.5 + ms / 86400000;
// TT minus UT1 in seconds (Espenak & Meeus polynomials, extended past 2005 as in solarpositioning)
export function deltaT(year) {
  const p = (t, ...c) => poly(t, c);
  if (year < -500) return p((year - 1820) / 100, -20, 0, 32);
  if (year < 500) return p(year / 100, 10583.6, -1014.41, 33.78311, -5.952053, -0.1798452, 0.022174192, 0.0090316521);
  if (year < 1600) return p((year - 1000) / 100, 1574.2, -556.01, 71.23472, 0.319781, -0.8503463, -0.005050998, 0.0083572073);
  if (year < 1700) return p(year - 1600, 120, -0.9808, -0.01532, 1 / 7129);
  if (year < 1800) return p(year - 1700, 8.83, 0.1603, -0.0059285, 0.00013336, -1 / 1174000);
  if (year < 1860) return p(year - 1800, 13.72, -0.332447, 0.0068612, 0.0041116, -0.00037436, 0.0000121272, -0.0000001699, 0.000000000875);
  if (year < 1900) return p(year - 1860, 7.62, 0.5737, -0.251754, 0.01680668, -0.0004473624, 1 / 233174);
  if (year < 1920) return p(year - 1900, -2.79, 1.494119, -0.0598939, 0.0061966, -0.000197);
  if (year < 1941) return p(year - 1920, 21.2, 0.84493, -0.0761, 0.0020936);
  if (year < 1961) return p(year - 1950, 29.07, 0.407, -1 / 233, 1 / 2547);
  if (year < 1986) return p(year - 1975, 45.45, 1.067, -1 / 260, -1 / 718);
  if (year < 2005) return p(year - 2000, 63.86, 0.3345, -0.060374, 0.0017275, 0.000651814, 0.00002373599);
  if (year < 2015) return p(year - 2005, 64.69, 0.293);
  if (year < 2026.5) return p(year - 2015, 67.62, 0.293, 0.08753166427153103, -0.020049795884351372, 0.0009758496126416308);
  if (year <= 3000) return p(year - 2026.5, 69.14, 0.28805287963416737, 0.0057380400318460655);
  throw say('no delta T estimate past the year 3000: pass deltaT yourself');
}
const yearOf = ms => { const d = new Date(ms); return d.getUTCFullYear() + d.getUTCMonth() / 12 + 0.5 / 12 };
const toMs = date => { const ms = date instanceof Date ? date.getTime() : typeof date === 'number' ? date : Date.parse(date); if (!Number.isFinite(ms)) throw say(`"${date}" is not a date and time`); return ms };
function checkPlace(lat, lon) {
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) throw say(`latitude ${lat} is outside -90 to 90 (south is negative)`);
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) throw say(`longitude ${lon} is outside -180 to 180 (west is negative)`);
}

// ---------- SPA (steps 1-11 depend on the time only) ----------
const lbr = (jme, terms) => poly(jme, terms.map(t => t.reduce((s, [a, b, c]) => s + a * Math.cos(b + c * jme), 0))) / 1e8;
function spaTime(jd, dT) {
  const jde = jd + dT / 86400, jc = (jd - 2451545) / 36525, jce = (jde - 2451545) / 36525, jme = jce / 10;
  const L = limitTo(deg(lbr(jme, TERMS_L)), 360), B = limitTo(deg(lbr(jme, TERMS_B)), 360), r = lbr(jme, TERMS_R);
  const theta = limitTo(L + 180, 360), beta = rad(-B);
  const x = NUTATION.map(c => poly(jce, c));
  let dpsi = 0, deps = 0;
  for (let i = 0; i < TERMS_PE.length; i++) {
    let s = 0; for (let j = 0; j < 5; j++) s += x[j] * TERMS_Y[i][j];
    const [a, b, c, d] = TERMS_PE[i]; dpsi += (a + b * jce) * Math.sin(rad(s)); deps += (c + d * jce) * Math.cos(rad(s));
  }
  dpsi /= 36e6; deps /= 36e6;
  const epsDeg = poly(jme / 10, OBLIQUITY) / 3600 + deps, eps = rad(epsDeg);
  const lambda = rad(theta + dpsi - 20.4898 / (3600 * r));
  const nu0 = limitTo(280.46061837 + 360.98564736629 * (jd - 2451545) + jc * jc * (0.000387933 - jc / 38710000), 360);
  const nu = nu0 + dpsi * Math.cos(eps);
  const alpha = limitTo(deg(Math.atan2(Math.sin(lambda) * Math.cos(eps) - Math.tan(beta) * Math.sin(eps), Math.cos(lambda))), 360);
  const delta = deg(Math.asin(Math.sin(beta) * Math.cos(eps) + Math.cos(beta) * Math.sin(eps) * Math.sin(lambda)));
  return { r, nu, alpha, delta };
}
function topocentric(lat, lon, height, p) {
  const H = limitTo(p.nu + lon - p.alpha, 360), h = rad(H), xi = rad(8.794 / (3600 * p.r)), phi = rad(lat), sp = Math.sin(phi), cp = Math.cos(phi), delta = rad(p.delta);
  const u = Math.atan(0.99664719 * Math.tan(phi)), x = Math.cos(u) + height * cp / 6378140, y = 0.99664719 * Math.sin(u) + height * sp / 6378140;
  const x1 = Math.cos(delta) - x * Math.sin(xi) * Math.cos(h), dAlpha = Math.atan2(-x * Math.sin(xi) * Math.sin(h), x1);
  const dPrime = Math.atan2((Math.sin(delta) - y * Math.sin(xi)) * Math.cos(dAlpha), x1), hp = h - dAlpha;
  const elevation = deg(Math.asin(Math.max(-1, Math.min(1, sp * Math.sin(dPrime) + cp * Math.cos(dPrime) * Math.cos(hp)))));
  const azimuth = limitTo(limitTo(deg(Math.atan2(Math.sin(hp), Math.cos(hp) * sp - Math.tan(dPrime) * cp)), 360) + 180, 360);
  return { elevation, azimuth, hourAngle: H, declination: deg(dPrime) };
}
const usable = (P, T) => Number.isFinite(P) && Number.isFinite(T) && P > 0 && P < 3000 && T > -273 && T < 273;
const spaRefraction = (e, P, T) => P / 1010 * (283 / (273 + T)) * 1.02 / (60 * Math.tan(rad(e + 10.3 / (e + 5.11))));

// ---------- Grena3 (Grena 2012, "five new algorithms", algorithm 3): fast, about 0.01 degrees, 2010-2110 ----------
function grena3(lat, lon, ms, dT, P, T) {
  const t = julianDay(ms) - 2473459.5, tE = t + 1.1574e-5 * dT, w = 0.0172019715 * tE;
  const lambda = -1.388803 + 1.720279216e-2 * tE + 3.3366e-2 * Math.sin(w - 0.06172) + 3.53e-4 * Math.sin(2 * w - 0.1163);
  const sEps = Math.sin(4.089567e-1 - 6.19e-9 * tE), cEps = Math.sqrt(1 - sEps * sEps);
  let alpha = Math.atan2(Math.sin(lambda) * cEps, Math.cos(lambda)); if (alpha < 0) alpha += 2 * Math.PI;
  const sD = Math.sin(lambda) * sEps, cD = Math.sqrt(1 - sD * sD);
  let H = 1.7528311 + 6.300388099 * t + rad(lon) - alpha; H = ((H + Math.PI) % (2 * Math.PI)) - Math.PI; if (H < -Math.PI) H += 2 * Math.PI;
  const sP = Math.sin(rad(lat)), cP = Math.sqrt(1 - sP * sP), s0 = Math.max(-1, Math.min(1, sP * sD + cP * cD * Math.cos(H)));
  const e = Math.asin(s0) - 4.26e-5 * Math.sqrt(1 - s0 * s0), g = Math.atan2(Math.sin(H), Math.cos(H) * sP - sD * cP / cD);
  let z = Math.PI / 2 - e; if (usable(P, T) && e > 0) z -= 0.08422 * (P / 1000) / ((273 + T) * Math.tan(e + 0.003138 / (e + 0.08919)));
  return { azimuth: limitTo(deg(g + Math.PI), 360), zenith: deg(z), trueElevation: deg(e), hourAngle: limitTo(deg(H), 360), declination: deg(Math.asin(sD)) };
}

// The sun as seen from one place at one moment. elevation is the refraction-corrected (apparent) height above the horizon;
// trueElevation is the geometric one. pressure NaN (or refraction:false) turns refraction off.
export function sunPosition(lat, lon, date, { elevation = 0, pressure = 1013.25, temperature = 15, deltaT: dT, refraction = true, algorithm = 'spa' } = {}) {
  checkPlace(lat, lon); const ms = toMs(date), y = yearOf(ms);
  if (y < -2000 || y >= 6001) throw say('the sun can be placed from the year -2000 to 6000 only');
  if (!Number.isFinite(elevation) || elevation < -500 || elevation > 9000) throw say(`observer height ${elevation} m is not on this planet's surface (-500 to 9000 m)`);
  const dt = dT ?? deltaT(y), P = refraction ? pressure : NaN;
  if (algorithm === 'grena3') {
    if (y < 2010 || y > 2111) throw say('the fast sun (Grena3) works from 2010 to 2110 only: leave --fast off');
    const g = grena3(lat, lon, ms, dt, P, temperature); return { ...g, elevation: 90 - g.zenith, deltaT: dt, algorithm };
  }
  const t = topocentric(lat, lon, elevation, spaTime(julianDay(ms), dt));
  let zenith = 90 - t.elevation; if (usable(P, temperature) && t.elevation > -0.83337) zenith -= spaRefraction(t.elevation, P, temperature);
  return { azimuth: t.azimuth, zenith, elevation: 90 - zenith, trueElevation: t.elevation, hourAngle: t.hourAngle, declination: t.declination, deltaT: dt, algorithm: 'spa' };
}

// ---------- events: a port of SolarEvents' bracketed crossing search (ms instead of Java instants) ----------
const TOL_MS = 100, TOL_H = TOL_MS / 3.6e6;
const eventPos = (jd, lat, lon, dT) => topocentric(lat, lon, 0, spaTime(jd, dT));
function search(start, end, curvature, roundoff, f) {
  const hours = (end - start) / 3.6e6; if (hours === 0) return null;
  const at = t => t === hours ? end : Math.min(end, start + t * 3.6e6), jdOf = t => julianDay(at(t));
  let left = 65536; const value = t => { if (left-- <= 0) throw say('the sun search ran too long; try a shorter span'); return f(jdOf(t)) };
  const widthH = (a, b) => (jdOf(b) - jdOf(a)) * 24;
  function refine(s, e, a, b) { // ITP (Oliveira & Takahashi 2020)
    const scale = 0.2 / (e - s); let maxW = TOL_H; while (maxW < e - s) maxW *= 2;
    while (e - s > TOL_H) {
      const w = e - s, mid = s + w / 2, interp = a === b ? mid : s - a * w / (b - a), toward = mid - interp;
      const trunc = interp + Math.sign(toward) * Math.min(scale * w * w, Math.abs(toward)), radius = Math.max(0, maxW - w / 2);
      const trial = mid + Math.max(-radius, Math.min(radius, trunc - mid)), v = value(trial);
      if (v > 0) { e = trial; b = v } else { s = trial; a = v }
      maxW /= 2;
    }
    return e;
  }
  function find(s, e, a, b) {
    const w = widthH(s, e), cw2 = curvature * w * w, slope = cw2 / 2 + 2 * roundoff, change = b - a;
    if (change <= -slope || ((a > 0) === (b > 0) && Math.min(Math.abs(a), Math.abs(b)) > cw2 / 8 + roundoff)) return NaN;
    if (a < 0 && b >= 0 && change > slope) return refine(s, e, a, b);
    const dur = e - s; if (dur <= TOL_H) return a < 0 && b > 0 ? e : NaN;
    let mid = s + dur / 2, m = value(mid);
    if (m === 0 && (a !== 0 || b !== 0)) { mid += Math.min(TOL_H, dur / 4); m = value(mid) }
    const l = find(s, mid, a, m); return Number.isNaN(l) ? find(mid, e, m, b) : l;
  }
  const b = value(hours), c = find(0, hours, value(0), b);
  if (Number.isNaN(c) && b === 0) { const before = Math.max(0, hours - TOL_H), w = widthH(before, hours); if (-value(before) > curvature * w * w / 2 + 2 * Number.EPSILON) return end }
  return Number.isNaN(c) ? null : at(c);
}
const nextTransit = (s, e, lon, dT) => search(s, e, 0.1, 1e-9, jd => Math.sin(rad(eventPos(jd, 0, lon, dT).hourAngle)));
function nextCrossing(s, e, lat, lon, dT, h, dir) {
  const cl = Math.abs(Math.cos(rad(lat))), sh = Math.sin(rad(h));
  return search(s, e, 0.1 * cl + 0.0001, 1e-12 + 1e-9 * cl, jd => dir * (Math.sin(rad(eventPos(jd, lat, lon, dT).elevation)) - sh));
}
function collect(start, end, next) {
  const out = []; let cursor = start - TOL_MS;
  for (let i = 0; i < 50; i++) { const ev = next(cursor, end); if (ev === null || ev >= end) break; cursor = ev; if (ev >= start) out.push(Math.max(ev, start)) }
  return out;
}
// every crossing of each geometric elevation (degrees, unrefracted solar centre) between two instants, and the transits
export function sunEvents(lat, lon, start, end, horizons, dT) {
  checkPlace(lat, lon);
  const transits = collect(start, end, (s, e) => nextTransit(s, e, lon, dT)), e0 = eventPos(julianDay(start), lat, lon, dT).elevation, out = { transits };
  for (const h of horizons) {
    if (!(h >= -90 && h <= 90)) throw say(`sun elevation ${h} is outside -90 to 90 degrees`);
    const d = Math.sin(rad(e0)) - Math.sin(rad(h));
    out[h] = { state: Math.abs(d) <= 1e-8 ? 'on' : d > 0 ? 'above' : 'below', rises: collect(start, end, (s, e) => nextCrossing(s, e, lat, lon, dT, h, 1)), sets: collect(start, end, (s, e) => nextCrossing(s, e, lat, lon, dT, h, -1)) };
  }
  return out;
}

// ---------- time zones: a fixed offset (+05:30, -7, UTC) or an IANA name (Asia/Colombo), through Intl ----------
const fmts = {};
function fixedOffset(tz) {
  if (/^(utc|gmt|z)$/i.test(tz)) return 0;
  const m = String(tz).match(/^(?:utc|gmt)?([+-])(\d{1,2})(?::?(\d{2}))?$/i); if (!m) return null;
  const v = +m[2] * 60 + +(m[3] || 0); if (+m[2] > 14 || +(m[3] || 0) > 59) throw say(`time zone ${tz} is not a real offset (-12:00 to +14:00)`);
  return (m[1] === '-' ? -1 : 1) * v;
}
export function zoneOffset(tz, ms) { // minutes east of UTC at that instant
  const f = fixedOffset(tz); if (f !== null) return f;
  try { fmts[tz] ||= new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', era: 'short' }) }
  catch { throw say(`unknown time zone "${tz}": use an offset like +05:30 or a name like Asia/Colombo`) }
  const s = Math.floor(ms / 1000) * 1000, p = Object.fromEntries(fmts[tz].formatToParts(new Date(s)).map(x => [x.type, x.value]));
  const y = p.era === 'BC' ? 1 - +p.year : +p.year, d = new Date(0); d.setUTCFullYear(y, +p.month - 1, +p.day); d.setUTCHours(+p.hour, +p.minute, +p.second, 0);
  return Math.round((d.getTime() - s) / 60000);
}
function localMs(y, mo, d, h, mi, s, tz) {
  const g = new Date(0); g.setUTCFullYear(y, mo - 1, d); g.setUTCHours(h, mi, 0, 0); const guess = g.getTime() + s * 1000;
  let ms = guess - zoneOffset(tz, guess) * 60000; ms = guess - zoneOffset(tz, ms) * 60000; return ms;
}
function parseDate(text, withTime) {
  const m = String(text || '').trim().match(/^(-?\d{1,4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?)?$/);
  if (!m || (withTime && m[4] === undefined)) throw say(`"${text}" is not a ${withTime ? 'date and time like "2026-06-21 16:30"' : 'date like 2026-06-21'}`);
  const [y, mo, d, h = 0, mi = 0] = m.slice(1, 6).map(v => v === undefined ? undefined : +v), s = +(m[6] || 0);
  const dim = new Date(Date.UTC(2000, mo, 0)).getUTCDate() + (mo === 2 && !((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0) ? -1 : 0);
  if (mo < 1 || mo > 12 || d < 1 || d > dim || h > 23 || mi > 59 || s >= 60) throw say(`"${text}" is not a real date${withTime ? ' and time' : ''}`);
  return { y, mo, d, h, mi, s };
}
const pad = n => String(n).padStart(2, '0');
const offLabel = m => (m < 0 ? '-' : '+') + pad(Math.floor(Math.abs(m) / 60)) + ':' + pad(Math.abs(m) % 60);
function clock(ms, tz, { date = false, seconds = false } = {}) {
  if (ms === null || ms === undefined) return '--:--'; if (ms instanceof Date) ms = ms.getTime();
  const step = seconds ? 1000 : 60000, t = new Date(Math.round((ms + zoneOffset(tz, ms) * 60000) / step) * step);
  return (date ? `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())} ` : '') + `${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}` + (seconds ? ':' + pad(t.getUTCSeconds()) : '');
}

// ---------- one local day ----------
const TWILIGHT = { civil: -6, nautical: -12, astronomical: -18 }, SUNRISE = -50 / 60, GOLD_HI = 6, GOLD_LO = -4, BLUE_LO = -6;
// date: 'YYYY-MM-DD' (or a Date, read in tz). All times come back as Date objects (null when that moment does not happen).
export function sunTimes(lat, lon, date, { twilight = 'civil', tz = 'UTC', deltaT: dT } = {}) {
  checkPlace(lat, lon);
  if (!(twilight in TWILIGHT)) throw say(`twilight "${twilight}" is not one of civil, nautical, astronomical`);
  let p; if (date instanceof Date) { const t = new Date(date.getTime() + zoneOffset(tz, date.getTime()) * 60000); p = { y: t.getUTCFullYear(), mo: t.getUTCMonth() + 1, d: t.getUTCDate() } } else p = parseDate(date, false);
  const start = localMs(p.y, p.mo, p.d, 0, 0, 0, tz), next = new Date(Date.UTC(2000, p.mo - 1, p.d + 1)), end = localMs(p.y + (next.getUTCFullYear() - 2000), next.getUTCMonth() + 1, next.getUTCDate(), 0, 0, 0, tz);
  const year = p.y + (p.mo - 0.5) / 12; if (year < -2000 || year >= 6001) throw say('the sun can be placed from the year -2000 to 6000 only');
  const dt = dT ?? deltaT(year), tw = TWILIGHT[twilight], ev = sunEvents(lat, lon, start, end, [SUNRISE, tw, GOLD_HI, GOLD_LO, BLUE_LO], dt);
  const first = a => a.length ? new Date(a[0]) : null, last = a => a.length ? new Date(a[a.length - 1]) : null, S = ev[SUNRISE];
  const noon = ev.transits.length ? ev.transits[0] : null, noonPos = noon === null ? null : sunPosition(lat, lon, noon, { deltaT: dt });
  const polar = !S.rises.length && !S.sets.length ? (S.state === 'below' ? 'night' : 'day') : null;
  const rise = first(S.rises), set = last(S.sets);
  return {
    date: `${p.y}-${pad(p.mo)}-${pad(p.d)}`, tz, offset: offLabel(zoneOffset(tz, start)), start: new Date(start), end: new Date(end), deltaT: dt, twilight,
    dawn: first(ev[tw].rises), sunrise: rise, solarNoon: noon === null ? null : new Date(noon), sunset: set, dusk: last(ev[tw].sets),
    golden: { morning: { start: first(ev[GOLD_LO].rises), end: first(ev[GOLD_HI].rises) }, evening: { start: last(ev[GOLD_HI].sets), end: last(ev[GOLD_LO].sets) } },
    blue: { morning: { start: first(ev[BLUE_LO].rises), end: first(ev[GOLD_LO].rises) }, evening: { start: last(ev[GOLD_LO].sets), end: last(ev[BLUE_LO].sets) } },
    noonElevation: noonPos && noonPos.elevation, noonAzimuth: noonPos && noonPos.azimuth,
    polar, daylightMinutes: polar === 'day' ? 1440 : polar === 'night' ? 0 : rise && set && set > rise ? Math.round((set - rise) / 60000) : null,
    states: Object.fromEntries([[SUNRISE, 'sunrise'], [tw, 'twilight'], [GOLD_HI, 'golden-high'], [GOLD_LO, 'golden-low']].map(([h, k]) => [k, ev[h].state])),
  };
}

// ---------- words, shadows and lamps ----------
const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const compass = az => COMPASS[Math.round(limitTo(az, 360) / 45) % 8];
export function phase(trueEl) {
  if (trueEl >= GOLD_HI) return { name: 'day', words: 'day: the sun is more than 6° up' };
  if (trueEl >= SUNRISE) return { name: 'golden hour', words: 'golden hour: the sun is up but under 6°, warm light and long shadows' };
  if (trueEl >= GOLD_LO) return { name: 'golden hour', words: 'golden hour, civil twilight: the sun is just below the horizon, the sky still glows warm' };
  if (trueEl >= BLUE_LO) return { name: 'blue hour', words: 'blue hour, civil twilight: the sun is 4 to 6° down, a deep blue sky and no shadows' };
  if (trueEl >= -12) return { name: 'nautical twilight', words: 'nautical twilight: the sun is 6 to 12° down, the horizon still faintly visible' };
  if (trueEl >= -18) return { name: 'astronomical twilight', words: 'astronomical twilight: the sun is 12 to 18° down, almost full dark' };
  return { name: 'night', words: 'night: the sun is more than 18° down' };
}
export function shadow(pos) {
  if (pos.elevation <= 0) return { perMetre: null, direction: null, words: 'no shadow from the sun: it is below the horizon' };
  const perMetre = 1 / Math.tan(rad(pos.elevation)), direction = limitTo(pos.azimuth + 180, 360), r = Math.round(perMetre * 10) / 10;
  const words = perMetre < 0.05 ? 'shadows fall almost straight down, under the object' : `shadows point ${compass(direction)}, ${r < 0.1 ? perMetre.toFixed(2) : r.toFixed(1)}× as long as the object is tall`;
  return { perMetre, direction, words };
}
const BANDS = [ // [from elevation, sun colour, sky colour, mood]
  [-90, null, '#141c33', 'night: no sun lamp, a dim blue sky or moonlight only'],
  [-6, null, '#2c4373', 'blue hour: no sun lamp (or strength 0), a bright blue sky fill and no cast shadow'],
  [-4, '#ff9a5a', '#6f8fc9', 'warm afterglow: the sun is just under the horizon; a faint warm rim, mostly cool sky fill'],
  [0, '#ffb46b', '#6f8fc9', 'warm, low golden light, long shadows; pay for the warmth with a cool sky fill'],
  [6, '#ffd2a1', '#8fb0dc', 'warm morning or afternoon light, shadows still long'],
  [15, '#ffeedd', '#a6c4ea', 'warm-neutral daylight'],
  [35, '#fff9f2', '#b7d4f5', 'neutral high sun, hard short shadows'],
];
export function skyHint(el) { const b = BANDS.filter(x => el >= x[0]).pop(); return { sun: b[1], sky: b[2], mood: b[3] } }
const lin = h => [1, 3, 5].map(i => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return Math.round((c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4) * 1000) / 1000 });
const NORTH = { '+y': 0, '-x': 90, '-y': 180, '+x': 270 }; // where north lies, counter-clockwise from +Y seen from above
// a Blender Sun lamp shines down its local -Z: rotation_euler (XYZ) turns +Z toward the sun. Z up, north on the axis given.
export function blenderSun(pos, north = '+y') {
  if (!(north in NORTH)) throw say(`--north ${north} is not one of +y, -y, +x, -x`);
  const z = limitTo(180 - pos.azimuth + NORTH[north] + 180, 360) - 180;
  return [rad(90 - pos.elevation), 0, rad(z)];
}
// three.js: Y up, X east, -Z north; a DirectionalLight shines from its position toward its target
export function threeSun(pos, distance = 100) {
  const a = rad(pos.azimuth), e = rad(pos.elevation);
  return [Math.sin(a) * Math.cos(e) * distance, Math.sin(e) * distance, -Math.cos(a) * Math.cos(e) * distance];
}

// ---------- the interactive page: a block of buildings with true shadows and the sun's path as a ring ----------
export const CITIES = [['Colombo', 6.9271, 79.8612, 5.5], ['Singapore', 1.3521, 103.8198, 8], ['London', 51.5074, -0.1278, 0], ['New York', 40.7128, -74.006, -5], ['Cairo', 30.0444, 31.2357, 2], ['Sydney', -33.8688, 151.2093, 10], ['Quito', -0.1807, -78.4678, -5], ['Reykjavik', 64.1466, -21.9426, 0], ['Longyearbyen', 78.2232, 15.6267, 1]];
const dayOfYear = (y, mo, d) => Math.round((Date.UTC(y, mo - 1, d) - Date.UTC(y, 0, 1)) / 864e5) + 1;
export function pageParams({ lat, lon, utc, day, hour, city, sweep = true }) {
  return [
    { name: 'hour', label: 'Time of day (local clock, hours)', type: 'number', min: 0, max: 24, step: 0.05, options: null, value: hour, live: true },
    { name: 'day', label: 'Day of the year (1 = 1 January)', type: 'number', min: 1, max: 365, step: 1, options: null, value: day, live: true },
    { name: 'city', label: 'Place', type: 'choice', min: null, max: null, step: null, options: [...CITIES.map(c => c[0]), 'custom'], value: city, live: true },
    { name: 'lat', label: 'Latitude (south negative)', type: 'number', min: -89.9, max: 89.9, step: 0.01, options: null, value: lat, live: true },
    { name: 'lon', label: 'Longitude (west negative)', type: 'number', min: -180, max: 180, step: 0.01, options: null, value: lon, live: true },
    { name: 'utc', label: 'Clock offset from UTC (hours)', type: 'number', min: -12, max: 14, step: 0.25, options: null, value: utc, live: true },
    { name: 'sweep', label: 'Sweep the day (setting the hour turns it off)', type: 'bool', min: null, max: null, step: null, options: null, value: sweep, live: true },
  ];
}
// what the page runs: the same SPA code as this file, written into it as text so the page needs nothing else
function pageEngine() {
  const consts = { D, TERMS_L, TERMS_B, TERMS_R, NUTATION, TERMS_Y, TERMS_PE, OBLIQUITY, COMPASS, BANDS, SUNRISE, GOLD_HI, GOLD_LO, BLUE_LO, CITIES };
  const arrows = { rad, deg, limitTo, poly, say, lbr, usable, spaRefraction, julianDay, yearOf, toMs, compass };
  return Object.entries(consts).map(([k, v]) => `const ${k} = ${JSON.stringify(v)};`).join('\n') + '\n' + Object.entries(arrows).map(([k, v]) => `const ${k} = ${v.toString()};`).join('\n') + '\n'
    + [deltaT, checkPlace, spaTime, topocentric, grena3, sunPosition, phase, shadow, skyHint].map(f => f.toString().replace(/^export /, '')).join('\n');
}
export function sunPage({ lat, lon, utc, day, hour = 12, city = 'custom', year = 2026, seconds = 12, W = 1080, H = 1080 }) {
  const P = pageParams({ lat, lon, utc, day, hour, city });
  return `<!doctype html><html><head><meta charset="utf-8"><title>sun and shadows</title>
<style>html,body{margin:0;background:#20242c;overflow:hidden}canvas{display:block}</style></head><body>
<canvas id="c" width="${W}" height="${H}" style="width:${W}px;height:${H}px"></canvas>
<!-- sun.mjs page: true sun (NREL SPA, ported from klausbrunner/solarpositioning, MIT). Top-down, north up. t sweeps one day. -->
<script>
${pageEngine()}
const YEAR = ${year}, W = ${W}, H = ${H}, cv = document.getElementById('c'), g = cv.getContext('2d');
const P = ${JSON.stringify(P)};
let S = Object.fromEntries(P.map(p => [p.name, p.value]));
// the block: [x, y, width, depth, height] in metres, x east, y south, around a square
const BLOCK = [[-34, -30, 18, 14, 24], [-10, -32, 12, 12, 9], [10, -28, 22, 10, 15], [-36, -4, 12, 20, 6], [22, -6, 12, 26, 33], [-30, 22, 24, 12, 12], [2, 20, 14, 14, 4], [-6, -6, 10, 10, 1.5]];
const RING = Math.min(W, H) * 0.36, SCALE = RING / 70, CX = W / 2, CY = H / 2 + Math.min(W, H) * 0.045, sx = x => CX + x * SCALE, sy = y => CY + y * SCALE;
function msOf(st) { return Date.UTC(YEAR, 0, Math.round(st.day)) + (st.hour - st.utc) * 3600000 }
function hull(pts) { pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const p of pts) { while (lo.length > 1 && c(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p) }
  for (const p of pts.reverse()) { while (up.length > 1 && c(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p) }
  return lo.slice(0, -1).concat(up.slice(0, -1)) }
const mix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const two = n => String(n).padStart(2, '0');
function render() {
  const ms = msOf(S), pos = sunPosition(S.lat, S.lon, ms), up = pos.elevation > 0, ph = phase(pos.trueElevation), hint = skyHint(pos.elevation), sh = shadow(pos);
  const night = Math.max(0, Math.min(1, (0.5 - pos.trueElevation) / 10));
  g.fillStyle = mix('#d9d2c3', '#1d2333', night); g.fillRect(0, 0, W, H);
  g.fillStyle = mix('#c9c1b0', '#262c3d', night); g.fillRect(sx(-46), sy(-42), 92 * SCALE, 82 * SCALE);
  // shadows: each box's base and its roof pushed away from the sun, hulled
  if (up) {
    const k = 1 / Math.tan(pos.elevation * Math.PI / 180), a = (pos.azimuth + 180) * Math.PI / 180, dx = Math.sin(a) * k, dy = -Math.cos(a) * k;
    g.fillStyle = 'rgba(40,44,70,' + (0.55 - 0.25 * Math.min(1, k / 8)).toFixed(3) + ')';
    g.beginPath(); // one path for every shadow, filled once, so overlaps do not darken twice
    for (const [x, y, w, d, h] of BLOCK) { const c = [[x, y], [x + w, y], [x + w, y + d], [x, y + d]], pts = c.concat(c.map(([u, v]) => [u + dx * h, v + dy * h])), hl = hull(pts);
      hl.forEach(([u, v], i) => i ? g.lineTo(sx(u), sy(v)) : g.moveTo(sx(u), sy(v))); g.closePath() }
    g.fill('nonzero');
    const sk = 1 / Math.tan(pos.elevation * Math.PI / 180), stickX = -14, stickY = 12; // a 2 m stick in the square
    g.strokeStyle = 'rgba(40,44,70,0.8)'; g.lineWidth = 4; g.beginPath(); g.moveTo(sx(stickX), sy(stickY)); g.lineTo(sx(stickX + dx * 2), sy(stickY + dy * 2)); g.stroke();
  }
  for (const [x, y, w, d, h] of BLOCK) { g.fillStyle = mix(mix('#f3ece0', '#8a8fa3', Math.min(1, h / 40) * 0.5), '#3a4154', night); g.fillRect(sx(x), sy(y), w * SCALE, d * SCALE);
    g.strokeStyle = mix('#6d6658', '#11151f', night); g.lineWidth = 1.5; g.strokeRect(sx(x), sy(y), w * SCALE, d * SCALE);
    g.fillStyle = mix('#5b5547', '#9aa3bb', night); g.font = '15px sans-serif'; g.textAlign = 'center'; g.fillText(h + ' m', sx(x + w / 2), sy(y + d / 2) + 5) }
  g.fillStyle = mix('#3b3a36', '#dde3f0', night); g.beginPath(); g.arc(sx(-14), sy(12), 5, 0, 7); g.fill();
  // the sky ring: the horizon is the circle, the zenith its centre; north up, east right
  g.strokeStyle = mix('#7a7264', '#5d6680', night); g.lineWidth = 2; g.beginPath(); g.arc(CX, CY, RING, 0, 7); g.stroke();
  for (const [t, deg] of [['N', 0], ['E', 90], ['S', 180], ['W', 270]]) { const r = deg * Math.PI / 180; g.fillStyle = mix('#4a4538', '#c9d0e2', night); g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.fillText(t, CX + Math.sin(r) * (RING + 26), CY - Math.cos(r) * (RING + 26) + 9) }
  const ring = (az, el) => { const r = RING * (90 - el) / 90, a = az * Math.PI / 180; return [CX + Math.sin(a) * r, CY - Math.cos(a) * r] };
  const day0 = Date.UTC(YEAR, 0, Math.round(S.day)) - S.utc * 3600000; let pen = false; g.strokeStyle = '#f2a03d'; g.lineWidth = 4; g.setLineDash([]); g.beginPath();
  for (let m = 0; m <= 1440; m += 6) { const p = sunPosition(S.lat, S.lon, day0 + m * 60000); if (p.elevation > 0) { const [u, v] = ring(p.azimuth, p.elevation); pen ? g.lineTo(u, v) : g.moveTo(u, v); pen = true } else pen = false }
  g.stroke();
  for (let hr = 0; hr < 24; hr++) { const p = sunPosition(S.lat, S.lon, day0 + hr * 3600000); if (p.elevation > 0) { const [u, v] = ring(p.azimuth, p.elevation); g.fillStyle = '#f2a03d'; g.beginPath(); g.arc(u, v, 4, 0, 7); g.fill(); g.fillStyle = '#7a5520'; g.font = '13px sans-serif'; g.fillText(String(hr), u, v - 9) } }
  if (up) { const [u, v] = ring(pos.azimuth, pos.elevation); g.fillStyle = hint.sun || '#ffd27a'; g.strokeStyle = '#b8741c'; g.lineWidth = 3; g.beginPath(); g.arc(u, v, 16, 0, 7); g.fill(); g.stroke() }
  // words
  const tm = Math.round(S.hour * 60) % 1440, hh = Math.floor(tm / 60), mm = tm % 60, date = new Date(Date.UTC(YEAR, 0, Math.round(S.day)));
  const off = (S.utc < 0 ? '-' : '+') + two(Math.floor(Math.abs(S.utc))) + ':' + two(Math.round((Math.abs(S.utc) % 1) * 60));
  g.textAlign = 'left'; g.fillStyle = mix('#2d2a24', '#e8ecf5', night); g.font = 'bold 30px sans-serif';
  g.fillText((S.city !== 'custom' ? S.city + '  ' : '') + date.toISOString().slice(0, 10) + '  ' + two(hh) + ':' + two(mm) + ' (UTC' + off + ')', 28, 46);
  g.font = '22px sans-serif';
  g.fillText('sun ' + pos.azimuth.toFixed(1) + '° from north, ' + pos.elevation.toFixed(1) + '° up  ·  ' + ph.name, 28, 80);
  g.fillText(sh.words, 28, 110);
  g.font = '15px sans-serif'; g.fillText(S.lat.toFixed(4) + ', ' + S.lon.toFixed(4) + '  ·  NREL SPA, top-down, north up, the ring is the sky (edge = horizon)', 28, H - 22);
}
// a viewer who sets the hour wants that hour held: sweep turns off unless they set sweep in the same call
function apply(obj, fromDraw) {
  const next = Object.assign({}, S);
  for (const k of Object.keys(obj || {})) {
    const p = P.find(q => q.name === k); if (!p) throw Error('unknown setting "' + k + '"; the settings are ' + P.map(q => q.name).join(', '));
    let v = obj[k];
    if (p.type === 'number') { v = +v; if (!isFinite(v)) throw Error(k + ' must be a number'); v = Math.min(p.max, Math.max(p.min, v)) }
    else if (p.type === 'bool') v = v === true || v === 1 || /^(true|yes|1)$/i.test(String(v));
    else if (!p.options.includes(v)) throw Error(k + ' must be one of ' + p.options.join(' | '));
    next[k] = v;
  }
  if (!fromDraw && obj && 'hour' in obj && !('sweep' in obj)) next.sweep = false;
  if ('city' in (obj || {}) && next.city !== 'custom') { const c = CITIES.find(c => c[0] === next.city); next.lat = c[1]; next.lon = c[2]; if (!('utc' in obj)) next.utc = c[3] }
  else if ('lat' in (obj || {}) || 'lon' in (obj || {})) next.city = 'custom';
  S = next; for (const p of P) p.value = S[p.name];
}
window.film = { seconds: ${seconds}, ready: Promise.resolve(), params: P,
  draw(t) { if (S.sweep) apply({ hour: (((t / this.seconds) % 1) + 1) % 1 * 24 }, true); render() },
  set(obj) { apply(obj); render(); return Object.assign({}, S) },
  state() { return Object.assign({}, S) } };
render();
</script></body></html>
`;
}

// ---------- self-test ----------
function selfTest() {
  const out = [], T = (t, f) => { let ok = false, note = ''; try { const r = f(); ok = r === true || (r && r.ok); note = r && r.note || '' } catch (e) { note = e.message } out.push([t, ok, note]) };
  const near = (a, b, tol) => Math.abs(a - b) <= tol;
  T('NREL SPA example: Golden CO, 2003-10-17 12:30:30 -7h, azimuth 194.34024 and zenith 50.11162 to 0.001°', () => {
    const p = sunPosition(39.742476, -105.1786, '2003-10-17T12:30:30-07:00', { elevation: 1830.14, pressure: 820, temperature: 11, deltaT: 67 });
    const ea = p.azimuth - 194.34024, ez = p.zenith - 50.11162;
    return { ok: Math.abs(ea) < 0.001 && Math.abs(ez) < 0.001, note: `azimuth ${p.azimuth.toFixed(6)} (off ${ea.toExponential(2)}°), zenith ${p.zenith.toFixed(6)} (off ${ez.toExponential(2)}°)` };
  });
  T('repo: the same case to the repo\'s 1e-6° (194.340241, 50.111622) and unrefracted zenith 50.1279', () => {
    const o = { elevation: 1830.14, pressure: 820, temperature: 11, deltaT: 67 }, p = sunPosition(39.742476, -105.1786, '2003-10-17T12:30:30-07:00', o), u = sunPosition(39.742476, -105.1786, '2003-10-17T12:30:30-07:00', { ...o, refraction: false });
    return near(p.azimuth, 194.340241, 1e-6) && near(p.zenith, 50.111622, 1e-6) && near(u.zenith, 50.1279, 1e-4);
  });
  T('repo: southern solstice 2012-12-22 12:00Z at 41°S (359.08592, 17.5658) and 3°S (180.790356, 20.4285)', () => {
    const o = { elevation: 100, deltaT: 0, pressure: 1000, temperature: 20 }, a = sunPosition(-41, 0, '2012-12-22T12:00:00Z', o), b = sunPosition(-3, 0, '2012-12-22T12:00:00Z', o);
    return near(a.azimuth, 359.08592, 1e-4) && near(a.zenith, 17.5658, 1e-4) && near(b.azimuth, 180.790356, 1e-4) && near(b.zenith, 20.4285, 1e-4);
  });
  T('repo: five rows of NREL spa.c reference data (1910 to 2210, four sites) to 1e-6°', () => {
    const rows = [['1910-03-15T00:30:00Z', -36.840556, 174.74, 0.188643, 34.269919], ['2010-09-15T06:30:00Z', -36.840556, 174.74, 270.397528, 94.554291], ['1910-09-15T18:30:00Z', -15.793889, -47.882778, 286.217529, 53.64794], ['2110-12-15T18:30:00Z', 78.22, 15.65, 289.20379, 117.656076], ['2210-12-15T03:30:00Z', 1.283333, 103.833333, 139.901287, 32.661324]];
    let worst = 0; for (const [t, la, lo, az, ze] of rows) { const p = sunPosition(la, lo, t, { deltaT: 0, pressure: 1000, temperature: 10 }); worst = Math.max(worst, Math.abs(p.azimuth - az), Math.abs(p.zenith - ze)) }
    return { ok: worst <= 1e-6, note: `worst ${worst.toExponential(2)}°` };
  });
  T('repo: far future 6000-06-21 12:00Z at 45°N, unrefracted zenith 22.139936713', () => near(sunPosition(45, 0, '6000-06-21T12:00:00Z', { deltaT: 0, refraction: false }).zenith, 22.139936713, 1e-6));
  T('repo: Grena3 (fast) Berlin 2015-06-28 17:45:12Z, azimuth 291.232854, zenith 76.799924 within its 0.01°', () => { const p = sunPosition(52.509663, 13.376481, '2015-06-28T17:45:12Z', { deltaT: 68, pressure: 1000, temperature: 20, algorithm: 'grena3' }); return near(p.azimuth, 291.232854, 0.01) && near(p.zenith, 76.799924, 0.01) });
  const usno = (la, lo, day, rise, set, tw = 'civil', h = 'sunrise') => {
    const t = sunTimes(la, lo, day, { tz: 'UTC', deltaT: 69.184, twilight: tw }), r = h === 'sunrise' ? t.sunrise : t.dawn, s = h === 'sunrise' ? t.sunset : t.dusk;
    const at = hm => Date.parse(`${day}T${hm}:00Z`), er = Math.abs(r - at(rise)) / 1000, es = Math.abs(s - at(set)) / 1000;
    return { ok: er <= 60 && es <= 60, note: `off ${Math.round(er)} s and ${Math.round(es)} s` };
  };
  T('repo USNO: Auckland 2020-06-15 sunrise 19:32, sunset 05:11 UTC, within a minute', () => usno(-36.833333, 174.8, '2020-06-15', '19:32', '05:11'));
  T('repo USNO: Anchorage 2020-06-15 sunrise 12:21, sunset 07:40 UTC, within a minute', () => usno(61.216667, -149.866667, '2020-06-15', '12:21', '07:40'));
  T('repo USNO: Singapore 2020-03-25 sunrise 23:07, sunset 11:14 UTC, within a minute', () => usno(1.283333, 103.833333, '2020-03-25', '23:07', '11:14'));
  T('repo USNO: Brasilia 2020-12-15 sunrise 08:35, sunset 21:39 UTC, within a minute', () => usno(-15.8, -47.85, '2020-12-15', '08:35', '21:39'));
  T('repo USNO: Anchorage 2020-12-15 civil dawn 18:08, dusk 01:42 UTC, within a minute', () => usno(61.216667, -149.866667, '2020-12-15', '18:08', '01:42', 'civil', 'twilight'));
  T('repo USNO: Anchorage 2020-06-15 has no civil dusk (light all night)', () => { const t = sunTimes(61.216667, -149.866667, '2020-06-15', { tz: 'UTC', deltaT: 69.184 }); return !t.dawn && !t.dusk && t.states.twilight === 'above' });
  T('polar day: Longyearbyen 2020-06-15 (repo) and 2026-06-21, the sun never sets', () => ['2020-06-15', '2026-06-21'].every(d => { const t = sunTimes(78.216667, 15.633333, d, { tz: 'Europe/Oslo' }); return t.polar === 'day' && !t.sunrise && !t.sunset && t.solarNoon }));
  T('polar night: Longyearbyen 2020-12-15 (repo) and 2026-12-21, the sun never rises', () => ['2020-12-15', '2026-12-21'].every(d => { const t = sunTimes(78.216667, 15.633333, d, { tz: 'Europe/Oslo' }); return t.polar === 'night' && !t.sunrise && !t.sunset && t.noonElevation < -10 }));
  T('Singapore near-zero noon shadow at the March equinox (2026-03-20)', () => { const t = sunTimes(1.3521, 103.8198, '2026-03-20', { tz: 'Asia/Singapore' }), s = shadow(sunPosition(1.3521, 103.8198, t.solarNoon)); return { ok: s.perMetre < 0.05, note: `noon ${clock(t.solarNoon, 'Asia/Singapore')}, shadow ${s.perMetre.toFixed(3)} m per m` } });
  T('Auckland: the June noon sun stands in the north, about 30° up', () => { const t = sunTimes(-36.8485, 174.7633, '2026-06-21', { tz: 'Pacific/Auckland' }); return { ok: (t.noonAzimuth > 359 || t.noonAzimuth < 1) && near(t.noonElevation, 29.8, 1), note: `azimuth ${t.noonAzimuth.toFixed(2)}°, elevation ${t.noonElevation.toFixed(1)}°` } });
  T('transit is solar noon: the hour angle is zero and the azimuth due south at 40°N', () => { const t = sunTimes(40, -3, '2026-04-10', { tz: 'Europe/Madrid' }), p = sunPosition(40, -3, t.solarNoon); return near(p.azimuth, 180, 0.01) });
  T('golden and blue hours sit in order: blue, golden low, sunrise, golden high (Colombo 21 June)', () => { const t = sunTimes(6.9271, 79.8612, '2026-06-21', { tz: 'Asia/Colombo' }); return t.blue.morning.start < t.golden.morning.start && t.golden.morning.start < t.sunrise && t.sunrise < t.golden.morning.end && t.golden.evening.start < t.sunset && t.sunset < t.golden.evening.end && t.golden.evening.end < t.blue.evening.end });
  T('time zones: an IANA name and its fixed offset give the same day; summer time is applied', () => { const a = sunTimes(51.5, -0.12, '2026-06-21', { tz: 'Europe/London' }), b = sunTimes(51.5, -0.12, '2026-06-21', { tz: '+01:00' }); return a.sunrise.getTime() === b.sunrise.getTime() && a.offset === '+01:00' });
  T('Blender rotation_euler turns the lamp\'s +Z onto the sun (north +Y and -Y), three.js position points at it', () => {
    const p = { azimuth: 123.4, elevation: 21 }, a = rad(p.azimuth), e = rad(p.elevation), want = [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)];
    const z = ([x, , c]) => [Math.sin(c) * Math.sin(x), -Math.cos(c) * Math.sin(x), Math.cos(x)], g = z(blenderSun(p)), h = z(blenderSun(p, '-y')), t = threeSun(p, 1);
    return [0, 1, 2].every(i => near(g[i], want[i], 1e-12)) && near(h[0], -want[0], 1e-12) && near(h[1], -want[1], 1e-12) && near(t[0], want[0], 1e-12) && near(t[1], want[2], 1e-12) && near(t[2], -want[1], 1e-12);
  });
  T('words: shadow direction, length and light phase', () => shadow({ azimuth: 135, elevation: 45 }).words === 'shadows point north-west, 1.0× as long as the object is tall' && phase(3).name === 'golden hour' && phase(-5).name === 'blue hour' && phase(-10).name === 'nautical twilight' && phase(-15).name === 'astronomical twilight' && phase(-20).name === 'night' && phase(30).name === 'day');
  T('bad input is refused in one plain line', () => [() => sunPosition(95, 0, '2026-01-01T00:00:00Z'), () => sunPosition(0, 200, '2026-01-01T00:00:00Z'), () => sunPosition(0, 0, 'soon'), () => sunTimes(0, 0, '2026-13-45'), () => sunTimes(0, 0, '2026-02-30'), () => sunTimes(0, 0, '2026-06-21', { tz: 'Mars/Olympus' }), () => sunTimes(0, 0, '2026-06-21', { twilight: 'dim' }), () => sunPosition(0, 0, '1999-01-01T00:00:00Z', { algorithm: 'grena3' })].every(f => { try { f(); return false } catch (e) { return e.sun && !e.message.includes('\n') } }));
  T('page: film contract, seven live params, a set hour holds still at any t (9 != 16), sweep back on moves again, and its embedded SPA gives the same sun as this file', () => {
    const html = sunPage({ lat: 6.9271, lon: 79.8612, utc: 5.5, day: 172, hour: 16.5, city: 'Colombo' }), js = html.match(/<script>([\s\S]*)<\/script>/)[1];
    let log = []; // every drawing call with its arguments: the frame, as text
    const fake = { getContext: () => new Proxy({}, { get: (o, k) => k in o ? o[k] : (...a) => { log.push(String(k) + a.map(v => typeof v === 'number' ? v.toFixed(2) : v).join()) }, set: (o, k, v) => (o[k] = v, true) }) }, win = {};
    new Function('window', 'document', js)(win, { getElementById: () => fake });
    const f = win.film, names = f.params.map(p => p.name).join(), keys = f.params.every(p => ['name', 'label', 'type', 'min', 'max', 'step', 'options', 'value', 'live'].every(k => k in p) && p.live);
    const frame = t => { log = []; f.draw(t); return log.join('|') };
    f.draw(f.seconds / 2); const noon = f.state().hour === 12 && f.state().sweep === true;
    f.set({ hour: 9 }); const a2 = frame(2), a8 = frame(8), held = a2 === a8 && f.state().hour === 9 && f.state().sweep === false;
    f.set({ hour: 16 }); const moved = frame(2) !== a2;
    f.set({ sweep: true }); const swept = frame(2) !== frame(8) && f.state().sweep === true;
    const s = f.set({ city: 'Sydney' }), swapped = s.lat === -33.8688 && s.utc === 10; f.set({ lat: 10 }); const custom = f.state().city === 'custom';
    let refused = false; try { f.set({ colour: 1 }) } catch (e) { refused = /unknown setting/.test(e.message) }
    const here = sunPosition(6.9271, 79.8612, Date.UTC(2026, 5, 21, 11)), there = new Function('document', js.replace(/window\.film = [\s\S]*$/, '') + '; return sunPosition(6.9271, 79.8612, Date.UTC(2026, 5, 21, 11))')({ getElementById: () => fake });
    return typeof f.seconds === 'number' && f.ready instanceof Promise && names === 'hour,day,city,lat,lon,utc,sweep' && keys && noon && held && moved && swept && swapped && custom && refused && here.azimuth === there.azimuth && !/https?:\/\//.test(html);
  });
  let failed = 0; for (const [t, ok, note] of out) { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${t}${note ? '  (' + note + ')' : ''}`) }
  console.log(`sun self-test: ${out.length - failed} passed, ${failed} failed`);
  return failed;
}

// ---------- command line ----------
const USE = 'use: node scripts/sun.mjs at <lat>,<lon> "<YYYY-MM-DD HH:MM>" [--tz +05:30|Asia/Colombo] [--json] | day <lat>,<lon> <YYYY-MM-DD> [--tz ...] [--twilight civil|nautical|astronomical] | light <lat>,<lon> "<date time>" [--tz ...] --for blender|three|json [--north +y] | find <lat>,<lon> <YYYY-MM-DD> --elevation 6 [--rising yes|no] [--tz ...] | page <lat>,<lon> --out <folder> [--date YYYY-MM-DD] [--time HH:MM] [--tz ...] | test';
function place(s) {
  const m = String(s || '').match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/); if (!m) throw say(`"${s || ''}" is not a place: give latitude,longitude like 6.9271,79.8612 (south and west negative)`);
  const lat = +m[1], lon = +m[2]; checkPlace(lat, lon); return { lat, lon };
}
const f2 = (x, n = 2) => (Math.round(x * 10 ** n) / 10 ** n).toFixed(n);
function main() {
  const argv = process.argv.slice(2), o = {}, pos = [];
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
  const [cmd, where, when] = pos;
  if (cmd === 'test') process.exit(selfTest() ? 1 : 0);
  if (!['at', 'day', 'light', 'find', 'page'].includes(cmd)) throw say(USE);
  const { lat, lon } = place(where), tz = typeof o.tz === 'string' ? o.tz : 'UTC', tzNote = o.tz ? '' : ' (times in UTC; add --tz Asia/Colombo or --tz +05:30 for local time)';
  const num = (k, d) => { if (o[k] === undefined) return d; const v = Number(o[k]); if (!Number.isFinite(v)) throw say(`--${k} wants a number (got "${o[k]}")`); return v };
  if (cmd === 'at' || cmd === 'light') {
    const p = parseDate(when, true), ms = localMs(p.y, p.mo, p.d, p.h, p.mi, p.s, tz), off = offLabel(zoneOffset(tz, ms));
    const pos2 = sunPosition(lat, lon, ms, { elevation: num('height', 0), pressure: num('pressure', 1013.25), temperature: num('temp', 15), deltaT: o.deltat === undefined ? undefined : num('deltat'), algorithm: o.fast === 'yes' ? 'grena3' : 'spa' });
    const sh = shadow(pos2), ph = phase(pos2.trueElevation), hint = skyHint(pos2.elevation), local = `${clock(ms, tz, { date: true, seconds: p.s > 0 })} (${tz}, ${off})`;
    if (cmd === 'at') {
      if (o.json) return console.log(JSON.stringify({ lat, lon, time: new Date(ms).toISOString(), local, ...pos2, shadow: sh, phase: ph.name, sky: hint }, null, 1));
      console.log(`Sun at ${lat}, ${lon} on ${local}${tzNote}`);
      console.log(`  azimuth    ${f2(pos2.azimuth, 3)}° from north, clockwise (the sun is in the ${compass(pos2.azimuth)})`);
      console.log(`  elevation  ${f2(pos2.elevation, 3)}° above the horizon, refraction-corrected (${f2(pos2.trueElevation, 3)}° without the air)`);
      console.log(`  zenith     ${f2(pos2.zenith, 3)}°`);
      console.log(`  shadow     ${sh.perMetre === null ? 'none' : `${f2(sh.perMetre)} m per metre of height, toward ${f2(sh.direction, 1)}°`}`);
      console.log(`  In words: ${sh.words}.`);
      console.log(`  Light: ${ph.words}.`);
      return;
    }
    const want = o.for; if (!['blender', 'three', 'json'].includes(want)) throw say('--for wants blender, three or json');
    const north = typeof o.north === 'string' ? o.north.toLowerCase() : '+y', eul = blenderSun(pos2, north), three = threeSun(pos2, num('distance', 100)), r4 = v => Math.round(v * 1e4) / 1e4;
    const below = pos2.elevation <= 0 ? `The sun is ${f2(-pos2.elevation, 1)}° below the horizon: light the scene with the sky, not a sun lamp (the angles below still aim one).` : '';
    const sunCol = hint.sun || '#ffffff', axes = north === '+y' ? 'north is +Y, east is +X' : `north is ${north.toUpperCase()}`;
    if (want === 'json') return console.log(JSON.stringify({ lat, lon, time: new Date(ms).toISOString(), local, azimuth: pos2.azimuth, elevation: pos2.elevation, sky: hint, blender: { rotation_euler: eul.map(r4), axes: `Z up, ${axes}, the lamp shines down its -Z`, color: lin(sunCol) }, three: { position: three.map(r4), axes: 'Y up, X east, -Z is north; the light shines from position toward its target' } }, null, 1));
    console.log(`Sun at ${lat}, ${lon} on ${local}${tzNote}: azimuth ${f2(pos2.azimuth, 2)}°, elevation ${f2(pos2.elevation, 2)}°.`);
    if (below) console.log(below);
    if (want === 'blender') {
      console.log(`Blender Sun lamp rotation_euler (radians, XYZ): (${eul.map(r4).join(', ')})`);
      console.log(`  import bpy; L = bpy.data.lights.new('Sun', 'SUN'); o = bpy.data.objects.new('Sun', L); bpy.context.scene.collection.objects.link(o); o.rotation_euler = (${eul.map(r4).join(', ')}); L.color = (${lin(sunCol).join(', ')})`);
      console.log(`Axes: Z up, ${axes} (as osm.mjs and terrain.mjs OBJ files land through Blender's default OBJ import, and as Blender's Sun Position add-on assumes); the lamp shines down its own -Z. Use --north -y if your set faces the other way.`);
    } else {
      console.log(`three.js: const sun = new THREE.DirectionalLight(0x${sunCol.slice(1)}, 3); sun.position.set(${three.map(r4).join(', ')}); sun.target.position.set(0, 0, 0); scene.add(sun, sun.target);`);
      console.log('Axes: Y up, X east, -Z is north (as osm.mjs and terrain.mjs write their OBJ files); the light shines from its position toward its target, so move both together. For shadows, size sun.shadow.camera to the set.');
    }
    console.log(`Colour: sun ${hint.sun || 'off'}, sky ${hint.sky}: ${hint.mood}.`);
    return;
  }
  if (cmd === 'page') {
    if (typeof o.out !== 'string') throw say('page wants --out <folder> for film.html');
    const dp = parseDate(typeof o.date === 'string' ? o.date : '2026-06-21', false), tm = String(typeof o.time === 'string' ? o.time : '12:00').match(/^(\d{1,2}):(\d{2})$/);
    if (!tm || +tm[1] > 23 || +tm[2] > 59) throw say(`--time "${o.time}" is not a time like 16:30`);
    const sz = String(typeof o.size === 'string' ? o.size : '1080x1080').match(/^(\d{3,4})x(\d{3,4})$/); if (!sz) throw say(`--size "${o.size}" is not a size like 1080x1080`);
    const noonMs = Date.UTC(dp.y, dp.mo - 1, dp.d, 12), utc = o.tz ? zoneOffset(tz, noonMs) / 60 : Math.round(lon / 15 * 2) / 2;
    const known = CITIES.find(c => Math.abs(c[1] - lat) < 0.01 && Math.abs(c[2] - lon) < 0.01), secs = num('seconds', 12); if (secs <= 0 || secs > 600) throw say('--seconds wants 1 to 600');
    const html = sunPage({ lat, lon, utc, day: Math.min(365, dayOfYear(dp.y, dp.mo, dp.d)), hour: +tm[1] + tm[2] / 60, city: known ? known[0] : 'custom', year: dp.y, seconds: secs, W: +sz[1], H: +sz[2] });
    const file = path.join(o.out, 'film.html');
    fs.mkdirSync(o.out, { recursive: true }); fs.writeFileSync(file, html);
    console.log(`wrote ${file}: ${known ? known[0] : `${lat}, ${lon}`} on ${dp.y}-${pad(dp.mo)}-${pad(dp.d)}, clock UTC${offLabel(utc * 60)}${o.tz ? '' : ' (guessed from the longitude; pass --tz for the real zone)'}; the film sweeps one day in ${secs} s.`);
    console.log(`  live settings (window.film.params, window.film.set): ${pageParams({}).map(q => q.name).join(', ')}`);
    console.log(`  render it: node scripts/render.mjs "${file}" "${path.join(o.out, 'sun.mp4')}" --shape ${sz[1]}x${sz[2]}`);
    return;
  }
  const p = parseDate(when, false), day = `${p.y}-${pad(p.mo)}-${pad(p.d)}`;
  if (cmd === 'day') {
    const t = sunTimes(lat, lon, day, { tz, twilight: typeof o.twilight === 'string' ? o.twilight : 'civil', deltaT: o.deltat === undefined ? undefined : num('deltat') }), c = d => clock(d && d.getTime(), tz);
    if (o.json) return console.log(JSON.stringify(t, null, 1));
    const tw = `${t.twilight}, ${TWILIGHT[t.twilight]}°`, span = (a, b) => `${c(a)} to ${c(b)}`;
    console.log(`Sun on ${t.date} at ${lat}, ${lon} (${tz === t.offset ? tz : `${tz}, ${t.offset}`})${tzNote}`);
    if (t.polar === 'day') console.log(`  The sun never sets on this day (polar day): it circles the sky for all 24 hours.`);
    if (t.polar === 'night') console.log(`  The sun never rises on this day (polar night).${t.noonElevation !== null ? ` At its highest it is ${f2(-t.noonElevation, 1)}° below the horizon: ${phase(t.noonElevation).name} at most.` : ''}`);
    const rows = [[`dawn (${tw})`, t.dawn, t.states.twilight === 'above' && !t.dawn ? 'no dawn: it never gets darker than that' : null], ['morning blue hour', null, span(t.blue.morning.start, t.blue.morning.end)], ['morning golden hour', null, span(t.golden.morning.start, t.golden.morning.end)],
      ['sunrise', t.sunrise, t.polar ? 'none' : null], ['solar noon', t.solarNoon, null], ['evening golden hour', null, span(t.golden.evening.start, t.golden.evening.end)], ['sunset', t.sunset, t.polar ? 'none' : null], ['evening blue hour', null, span(t.blue.evening.start, t.blue.evening.end)],
      [`dusk (${tw})`, t.dusk, t.states.twilight === 'above' && !t.dusk ? 'no dusk: it never gets darker than that' : null]];
    for (const [k, v, alt] of rows) console.log(`  ${k.padEnd(28)} ${alt || c(v)}${k === 'solar noon' && t.solarNoon ? `  (sun ${t.noonElevation < 0 ? `${f2(-t.noonElevation, 1)}° below the horizon` : `${f2(t.noonElevation, 1)}° up`} in the ${compass(t.noonAzimuth)}; ${shadow({ azimuth: t.noonAzimuth, elevation: t.noonElevation }).words})` : ''}`);
    if (!t.polar && (!t.sunrise || !t.sunset)) console.log(`  This day has ${t.sunrise ? 'a sunrise but no sunset' : 'a sunset but no sunrise'}: the sun crosses the horizon only once.`);
    if (t.daylightMinutes !== null) console.log(`  daylight ${Math.floor(t.daylightMinutes / 60)} h ${t.daylightMinutes % 60} min. Golden hour here means the sun between -4° and 6°, blue hour between -6° and -4°; "--:--" means the sun does not reach that height today.`);
    return;
  }
  // find
  if (o.elevation === undefined || o.elevation === true) throw say('find wants --elevation <degrees>, e.g. --elevation 6 for golden-hour light');
  const h = num('elevation'); if (h < -90 || h > 90) throw say(`sun elevation ${h} is outside -90 to 90 degrees`);
  const rising = o.rising === undefined ? null : o.rising === 'yes' ? true : o.rising === 'no' ? false : (() => { throw say('--rising wants yes or no') })();
  const year = p.y + (p.mo - 0.5) / 12, dt = o.deltat === undefined ? deltaT(year) : num('deltat'), start = localMs(p.y, p.mo, p.d, 0, 0, 0, tz), nx = new Date(Date.UTC(2000, p.mo - 1, p.d + 1)), end = localMs(p.y + nx.getUTCFullYear() - 2000, nx.getUTCMonth() + 1, nx.getUTCDate(), 0, 0, 0, tz);
  const ev = sunEvents(lat, lon, start, end, [h], dt)[h], list = [...(rising !== false ? ev.rises.map(t => [t, 'rising']) : []), ...(rising !== true ? ev.sets.map(t => [t, 'setting']) : [])].sort((a, b) => a[0] - b[0]);
  console.log(`Sun ${h}° ${h >= 0 ? 'up' : 'below the horizon'} on ${day} at ${lat}, ${lon} (${tz}, ${offLabel(zoneOffset(tz, start))})${tzNote}`);
  if (!list.length) console.log(`  The sun does not ${rising === true ? 'rise through' : rising === false ? 'sink through' : 'cross'} ${h}° on this day: it stays ${ev.state === 'below' ? 'below' : 'above'} it${ev.state === 'below' ? '' : ' all day'}.`);
  for (const [t, k] of list) console.log(`  ${clock(t, tz, { seconds: true })}  ${k}, the sun's centre ${Math.abs(h)}° ${h >= 0 ? 'above' : 'below'} the horizon (geometric, before refraction)`);
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try { main() } catch (e) { if (!e.sun) throw e; console.error(e.message); process.exit(2) }
}
