#!/usr/bin/env node
import './oops.js'; // plain-English errors
// Volumetric 3D clouds for films: a raymarched cloud layer over a curved earth, lit by a real sky (Rayleigh and Mie
// scattering), on a film page that render.mjs records. Free: no AI, no credits, no network, no three.js (raw WebGL 2).
// Commands:
//   node scripts/clouds.mjs skies
//        lists the skies, the cameras and the sun and wind formats.
//   node scripts/clouds.mjs make --out <folder> [--sky cumulus|stratus|storm|sunset|overcast|clear] [--cover 0-1]
//        [--sun <hour like 15 or 15:30, or degrees like 8deg or 8deg,250>] [--wind <km/h,from degrees>]
//        [--camera still|drift|flythrough|timelapse] [--size 1920x1080] [--fps 24] [--seconds 8] [--seed 1]
//        [--quality draft|normal|high] [--weather <file from weather.mjs --json> --hour <h>] [--alpha]
//        writes <folder>/film.html (window.film = { seconds, ready, draw(t), params, set }) and prints the render.mjs command.
//        --weather takes the cloud cover, the wind, the kind of sky (from the weather code) and the true sun for that place,
//        day and hour (--hour 0-23.99, between two rows the two are blended); --sky, --cover, --wind or --sun still win.
//        --alpha also writes matte.html and cloudsonly.html: clouds only, no sky, for laying the clouds over another film;
//        make prints the two render commands and the ffmpeg line that joins them into a ProRes 4444 .mov with alpha.
//   node scripts/clouds.mjs test        self-test (no network; the browser part runs when a browser is installed, and a page that will not open there fails)
// Deterministic: draw(t) reads time only from t. The wind moves the clouds by wind * t, the shapes boil by t, the camera
// path and (timelapse) the sun are functions of t, and the ray-march jitter is a fixed per-pixel pattern. No history,
// no accumulation, no clock: the same t gives the same picture after any jump, and the same seed gives the same sky.
// Built from: lovisdotio/cloud-lab (MIT, Copyright (c) 2026 Lovis Odin), read for its method and adapted, no file copied:
// the several-lobe Henyey-Greenstein phase mix (its weights .22, .335 @ g .64, .043 @ g .89, .13 @ g -.28), multiple
// scattering as successive orders with shorter optical depths and broader lobes (after Wrenninge 2015), the camera owning
// time (no implicit clock), coordinate advection instead of a fluid solver, and dithered output against banding.
// The cloud shape recipe (Perlin-Worley base eroded by Worley detail, height gradients) follows Schneider, "The real-time
// volumetric cloudscapes of Horizon Zero Dawn" (SIGGRAPH 2015); the sky is the classic single-scatter Rayleigh + Mie model.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { sunPosition, zoneOffset } from './sun.mjs';

class Refuse extends Error { constructor(m, exit = 1) { super(m); this.exit = exit } }
const fail = m => { throw new Refuse(m) };
const here = path.dirname(fileURLToPath(import.meta.url));
const posix = p => p.replace(/\\/g, '/');

// ---------- the skies ----------
// base/top km above the ground; cover 0..1; sigma extinction per km at full density; erode 0..1 detail erosion;
// shape km per tile of the shape noise; tall 0..1 how much dense cover grows towers; vis km visibility (haze);
// cirrus 0..1 high ice cloud; sunMul, ambMul dim the light (storm and overcast decks above); hour default sun; wind km/h,from
export const SKIES = {
  cumulus: { line: 'fair-weather cumulus: white heaps with flat grey bases and gaps of blue', type: 0,
    base: 1.3, top: 3.6, cover: 0.42, sigma: 46, erode: 0.3, shape: 7, tall: 0.45, vis: 70, cirrus: 0.35, sunMul: 1, ambMul: 1, hour: 15, wind: [15, 250] },
  stratus: { line: 'a low, even grey sheet with soft lumps underneath (a dull day, or morning fog lifting)', type: 1,
    base: 0.45, top: 1.25, cover: 0.9, sigma: 34, erode: 0.32, shape: 11, tall: 0, vis: 22, cirrus: 0, sunMul: 1, ambMul: 0.9, hour: 11, wind: [8, 240] },
  storm: { line: 'towering storm clouds with dark heavy bases under a dimmed sky', type: 2,
    base: 0.9, top: 7.5, cover: 0.6, sigma: 70, erode: 0.28, shape: 12, tall: 1, vis: 28, cirrus: 0, sunMul: 0.55, ambMul: 0.6, hour: 16.5, wind: [35, 230] },
  sunset: { line: 'scattered mid-level clouds lit from below by a low sun, a warm sky and a glowing horizon', type: 0,
    base: 2.4, top: 3.9, cover: 0.45, sigma: 40, erode: 0.33, shape: 6, tall: 0.35, vis: 80, cirrus: 0.6, sunMul: 1, ambMul: 1, hour: 18.12, wind: [10, 260] },
  overcast: { line: 'a full grey cover with darker rolls and no sun to be seen', type: 3,
    base: 0.8, top: 2.4, cover: 1, sigma: 40, erode: 0.28, shape: 12, tall: 0, vis: 26, cirrus: 0, sunMul: 1, ambMul: 0.95, hour: 12, wind: [12, 250] },
  clear: { line: 'a clear blue sky with a few small cumulus and thin high cirrus', type: 0,
    base: 1.3, top: 2.6, cover: 0.16, sigma: 42, erode: 0.32, shape: 5, tall: 0.4, vis: 90, cirrus: 0.5, sunMul: 1, ambMul: 1, hour: 10.5, wind: [10, 250] },
};
export const CAMERAS = {
  still: 'on the ground looking up at the sky, the sun just off the frame; the clouds move with the wind',
  drift: 'the same view slowly panning across the sky (about 2 degrees a second)',
  flythrough: 'flying through the layer at plane speed (about 600 km/h); above the deck for stratus and overcast',
  timelapse: 'the still view at 120x: one film second is two minutes, the clouds race and boil and the sun moves',
};
export const QUALITY = { draft: { scale: 0.34, steps: 48, light: 5 }, normal: { scale: 0.5, steps: 80, light: 6 }, high: { scale: 0.75, steps: 128, light: 7 } };
// the place and day an hour without --weather is read at: 40 N on the prime meridian at the March equinox (sunrise about 6, sunset about 18)
export const DEFAULT_PLACE = { lat: 40, lon: 0, date: '2026-03-20', tz: 'UTC' };
export const ALOFT = 1.8; // wind at cloud height is about this many times the 10 m wind weather.mjs reports
export const TIMELAPSE = 120;

// ---------- the sun ----------
// "15", "15:30", "7.5" -> an hour; "8deg", "8deg,250", "8Â°" -> elevation (and azimuth, degrees from north clockwise)
export function parseSun(s) {
  const t = String(s).trim().toLowerCase();
  let m = /^(-?\d+(?:\.\d+)?)\s*(?:deg|d|Â°)(?:\s*,\s*(-?\d+(?:\.\d+)?))?$/.exec(t);
  if (m) {
    const el = +m[1], az = m[2] === undefined ? null : +m[2];
    if (el < -6 || el > 90) fail(`--sun ${s}: the elevation must be from -6 to 90 degrees`);
    if (az !== null && (az < 0 || az >= 360)) fail(`--sun ${s}: the azimuth must be from 0 to 359 degrees (from north, clockwise)`);
    return { elevation: el, azimuth: az };
  }
  m = /^(\d{1,2})(?::(\d{2}))?$/.exec(t) || /^(\d{1,2}\.\d+)$/.exec(t);
  if (m) { const h = m[2] !== undefined ? +m[1] + +m[2] / 60 : +m[1]; if (h >= 24 || (m[2] !== undefined && +m[2] >= 60)) fail(`--sun ${s}: an hour runs from 0 to 23:59`); return { hour: h } }
  fail(`--sun ${s}: give an hour (15 or 15:30) or an elevation in degrees (8deg, or 8deg,250 with the azimuth)`);
}
// the true sun at a local hour of a day at a place (tz an IANA name or +hh:mm)
export function sunAt(place, hour) {
  const [y, mo, d] = place.date.split('-').map(Number), g = new Date(0); g.setUTCFullYear(y, mo - 1, d); g.setUTCHours(0, 0, 0, 0);
  const guess = g.getTime() + hour * 3600e3; let ms = guess - zoneOffset(place.tz, guess) * 60000; ms = guess - zoneOffset(place.tz, ms) * 60000;
  const p = sunPosition(place.lat, place.lon, new Date(ms));
  return { elevation: p.elevation, azimuth: p.azimuth };
}

// ---------- the weather ----------
// the sky a WMO weather code asks for
export function skyForCode(code, cloud) {
  if (code === 45 || code === 48) return 'stratus';
  if (code >= 95 || (code >= 80 && code <= 82)) return 'storm';
  if (code === 3 || (code >= 51 && code <= 77) || code === 85 || code === 86) return 'overcast';
  if (cloud >= 85) return 'overcast';
  if (cloud < 12) return 'clear';
  return 'cumulus';
}
// "14:00", "14:00:00" or "2026-06-21T14:00" -> minutes after midnight; anything else -> null
const minutes = s => { const m = /^(?:\d{4}-\d{2}-\d{2}[T ])?(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(String(s ?? '').trim()); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null };
// the weather.mjs --json file at one hour: cover, wind, sky and the sun. Every number is read with Number() and checked, so
// "40" works and 1e9 or "lots" is refused in one line instead of making a 500 000 000 km/h wind
export function fromWeather(w, hour) {
  const need = '--weather needs the file weather.mjs --json writes (place, lat, lon, date and hours)';
  if (!w || typeof w !== 'object' || Array.isArray(w) || !Array.isArray(w.hours)) fail(need);
  const lat = Number(w.lat), lon = Number(w.lon);
  if (w.lat == null || w.lat === '' || !Number.isFinite(lat) || lat < -90 || lat > 90) fail(`--weather: "lat" must be a latitude from -90 to 90, not ${JSON.stringify(w.lat ?? null)}`);
  if (w.lon == null || w.lon === '' || !Number.isFinite(lon) || lon < -180 || lon > 180) fail(`--weather: "lon" must be a longitude from -180 to 180, not ${JSON.stringify(w.lon ?? null)}`);
  if (typeof w.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(w.date) || Number.isNaN(Date.parse(w.date + 'T00:00:00Z'))) fail(`--weather: "date" must be a day like 2026-06-21, not ${JSON.stringify(w.date ?? null)}`);
  if (!(hour >= 0 && hour < 24)) fail('--hour must be an hour of the day from 0 to 23.99');
  const field = (h, key, lo, hi, i) => {
    if (h[key] == null || h[key] === '') return null; const n = Number(h[key]);
    if (!Number.isFinite(n) || n < lo || n > hi) fail(`--weather: hour ${i + 1}${typeof h.time === 'string' ? ' (' + h.time.slice(0, 20) + ')' : ''}: "${key}" must be a number from ${lo} to ${hi}, not ${JSON.stringify(h[key]).slice(0, 30)}`);
    return n;
  };
  // rows that are not objects or have no clock time are skipped; numbers in the rest are checked
  const rows = [];
  w.hours.forEach((h, i) => {
    if (!h || typeof h !== 'object' || Array.isArray(h)) return; const m = minutes(h.time); if (m === null) return;
    rows.push({ time: String(h.time).trim().slice(-8).replace(/^[T ]/, ''), m, cloud: field(h, 'cloud', 0, 100, i), wind: field(h, 'wind', 0, 200, i), dir: field(h, 'dir', 0, 360, i), code: field(h, 'code', 0, 99, i), rain: field(h, 'rain', 0, 500, i), weather: typeof h.weather === 'string' ? h.weather : undefined });
  });
  if (!rows.length) fail(`--weather: no hour in the file has a clock time like "14:00" (it has ${w.hours.length} row${w.hours.length === 1 ? '' : 's'}); run weather.mjs --json again`);
  rows.sort((a, b) => a.m - b.m); const at = hour * 60;
  if (at < rows[0].m || at > rows[rows.length - 1].m) fail(`--hour ${hour}: the weather file has ${rows[0].time} to ${rows[rows.length - 1].time}; run weather.mjs again with --hours 0-23`);
  let i = rows.findIndex(r => r.m >= at); const b = rows[i], a = rows[Math.max(0, b.m === at ? i : i - 1)], k = b.m === a.m ? 0 : (at - a.m) / (b.m - a.m);
  const mix = key => a[key] == null ? b[key] : b[key] == null ? a[key] : a[key] + (b[key] - a[key]) * k;
  const near = k < 0.5 ? a : b, cloud = mix('cloud') ?? 50, wind = mix('wind') ?? 10;
  // wind directions blend the short way round
  const da = a.dir ?? b.dir ?? 250, db = b.dir ?? da, dd = ((db - da + 540) % 360) - 180, dir = ((da + dd * k) % 360 + 360) % 360;
  const sky = skyForCode(near.code ?? null, cloud);
  const place = { lat, lon, date: w.date, tz: typeof w.timezone === 'string' && w.timezone ? w.timezone : 'UTC' };
  const sun = sunAt(place, hour);
  return { sky, cover: Math.max(0, Math.min(1, cloud / 100)), wind: [Math.round(wind * 10) / 10, Math.round(dir)], sun, rain: mix('rain') || 0,
    note: `${w.place || `${w.lat},${w.lon}`} ${w.date} at ${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.round((hour % 1) * 60)).padStart(2, '0')}: ${near.weather || (near.code != null ? 'weather code ' + near.code : 'no weather given')}, cloud ${Math.round(cloud)}%, wind ${Math.round(wind)} km/h from ${Math.round(dir)} degrees, sun ${sun.elevation.toFixed(1)} degrees up`,
    licence: w.licence || '' };
}

// ---------- the settings ----------
const num = (v, name, lo, hi, int = false) => { const n = +v; if (v === undefined || v === '' || !Number.isFinite(n) || n < lo || n > hi || (int && !Number.isInteger(n))) fail(`${name} must be ${int ? 'a whole number' : 'a number'} from ${lo} to ${hi}, not "${v}"`); return n };
export function parseWind(s) {
  const m = /^\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*$/.exec(String(s));
  if (!m) fail(`--wind ${s}: give the speed in km/h and the direction it blows from in degrees, like 20,250`);
  if (+m[1] > 250) fail(`--wind ${s}: the speed must be 0 to 250 km/h`); if (+m[2] >= 360) fail(`--wind ${s}: the direction must be 0 to 359 degrees`);
  return [+m[1], +m[2]];
}
export function settings(f = {}) {
  const sky = f.sky ?? 'cumulus'; if (!SKIES[sky]) fail(`unknown sky "${sky}": use ${Object.keys(SKIES).join(', ')}`);
  const camera = f.camera ?? 'still'; if (!CAMERAS[camera]) fail(`unknown camera "${camera}": use ${Object.keys(CAMERAS).join(', ')}`);
  const frame = f.frame ?? (camera === 'flythrough' ? 'horizon' : 'sky'); if (!['sky', 'horizon'].includes(frame)) fail(`--frame must be sky or horizon, not "${frame}"`);
  const quality = f.quality ?? 'normal'; if (!QUALITY[quality]) fail(`--quality must be ${Object.keys(QUALITY).join(', ')}, not "${quality}"`);
  const S = SKIES[sky], m = /^(\d+)x(\d+)$/.exec(String(f.size ?? '1920x1080'));
  if (!m || +m[1] < 16 || +m[2] < 16 || +m[1] > 7680 || +m[2] > 4320) fail(`--size must be WIDTHxHEIGHT like 1920x1080 (16 to 7680 wide), not "${f.size}"`);
  const seconds = num(f.seconds ?? 8, '--seconds', 0.1, 600), fps = num(f.fps ?? 24, '--fps', 1, 120), seed = num(f.seed ?? 1, '--seed', 0, 4294967295, true);
  const cover = num(f.cover ?? S.cover, '--cover', 0, 1);
  const wind = f.wind === undefined ? S.wind : Array.isArray(f.wind) ? f.wind : parseWind(f.wind);
  let sun = f.sun === undefined ? { hour: S.hour } : typeof f.sun === 'object' ? f.sun : parseSun(f.sun);
  const place = f.place || DEFAULT_PLACE;
  if (sun.hour !== undefined) sun = { ...sunAt(place, sun.hour), hour: sun.hour };
  if (sun.azimuth == null) sun = { ...sun, azimuth: 250 };
  return { sky, camera, frame, quality, w: +m[1], h: +m[2], seconds, fps, seed, cover, wind, alpha: !!f.alpha, layer: f.layer || 'full',
    sun: { elevation: Math.round(sun.elevation * 1000) / 1000, azimuth: Math.round(sun.azimuth * 1000) / 1000, hour: sun.hour ?? null, lat: place.lat, lon: place.lon, date: place.date, tz: place.tz },
    look: { ...S }, Q: QUALITY[quality], aloft: ALOFT, timelapse: TIMELAPSE, note: f.note || '' };
}

// ---------- the page ----------
const GLSL_COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D;
const float RE = 6371.0, RA = 6471.0, PI = 3.14159265;
vec2 sphere(vec3 o, vec3 d, float r){ float b = dot(o, d), c = dot(o, o) - r*r, q = b*b - c; if (q < 0.0) return vec2(-1.0, -2.0); q = sqrt(q); return vec2(-b - q, -b + q); }
float hgn(float mu, float g){ float d = 1.0 + g*g - 2.0*g*mu; return (1.0 - g*g) / (d * sqrt(d)); }
`;
// the noise volumes, baked once on the GPU from the seed (tileable: every lattice wraps at its period)
const BAKE_FS = GLSL_COMMON + `
uniform float uZ, uN; uniform uint uSeed; uniform int uKind; out vec4 o;
uvec3 pcg3(uvec3 v){ v = v*1664525u + 1013904223u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; v ^= v >> 16u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; return v; }
vec3 h33(vec3 c, float per){ vec3 w = mod(c, per); uvec3 u = pcg3(uvec3(w) + uvec3(uSeed*747796405u, uSeed*2891336453u + 7u, uSeed*277803737u + 13u)); return vec3(u & 0xffffffu) / 16777216.0; }
float worley(vec3 p, float per){ vec3 i = floor(p), f = p - i; float d = 9.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 c = vec3(x, y, z), r = c + h33(i + c, per) - f; d = min(d, dot(r, r)); }
  return clamp(1.0 - sqrt(d), 0.0, 1.0); }
float grad(vec3 c, vec3 f, float per){ vec3 g = normalize(h33(c, per)*2.0 - 1.0 + 1e-4); return dot(g, f); }
float perlin(vec3 p, float per){ vec3 i = floor(p), f = p - i, u = f*f*f*(f*(f*6.0 - 15.0) + 10.0);
  float a = mix(mix(mix(grad(i, f, per), grad(i + vec3(1,0,0), f - vec3(1,0,0), per), u.x), mix(grad(i + vec3(0,1,0), f - vec3(0,1,0), per), grad(i + vec3(1,1,0), f - vec3(1,1,0), per), u.x), u.y),
                mix(mix(grad(i + vec3(0,0,1), f - vec3(0,0,1), per), grad(i + vec3(1,0,1), f - vec3(1,0,1), per), u.x), mix(grad(i + vec3(0,1,1), f - vec3(0,1,1), per), grad(i + vec3(1,1,1), f - vec3(1,1,1), per), u.x), u.y), u.z);
  return a; }
float pfbm(vec3 p, float f){ float s = 0.0, a = 1.0, n = 0.0; for (int i = 0; i < 4; i++) { s += a * perlin(p*f, f); n += a; a *= 0.5; f *= 2.0; } return clamp(s/n*0.9 + 0.5, 0.0, 1.0); }
float wfbm(vec3 p, float f){ return worley(p*f, f)*0.625 + worley(p*f*2.0, f*2.0)*0.25 + worley(p*f*4.0, f*4.0)*0.125; }
float remap(float v, float a, float b, float c, float d){ return c + (v - a) * (d - c) / (b - a); }
void main(){ vec3 q = vec3(gl_FragCoord.xy, uZ + 0.5) / uN;
  if (uKind == 0) { float w = wfbm(q, 4.0); o = vec4(clamp(remap(pfbm(q, 4.0), 0.0, 1.0, w, 1.0), 0.0, 1.0), wfbm(q, 8.0), wfbm(q, 16.0), worley(q*24.0, 24.0)); }
  else o = vec4(wfbm(q, 2.0), wfbm(q, 4.0), worley(q*8.0, 8.0), 1.0); }`;
// the clouds and the sky, at a fraction of the frame size: out0 = cloud light (premultiplied) and what of the sky still shows
// through (transmittance); out1 = the sky (and ground) behind
const CLOUD_FS = GLSL_COMMON + `
uniform vec2 uRes; uniform vec3 uCam, uSun, uSunCol, uAmbTop, uAmbBot, uFogCol, uGround; uniform mat3 uBasis; uniform float uTan, uAspect;
uniform float uMarchShift; uniform float uTh, uBase, uTop, uCover, uSigma, uErode, uShape, uTall, uVis, uCirrus, uEvolve, uMie, uSunI, uSkyGrey; uniform vec2 uWind, uCirrusWind;
uniform int uType, uSteps, uLight, uGroundOn; uniform sampler3D uShapeTex, uDetailTex;
layout(location = 0) out vec4 oCloud; layout(location = 1) out vec4 oSky;
const vec3 BR = vec3(5.8e-3, 13.5e-3, 33.1e-3); const float BM = 21e-3, HR = 8.0, HM = 1.2;
// ozone: it takes red and green out of the long sunset path, so the sky overhead stays blue at dusk instead of going teal
// (Hillaire's coefficients; its column is about 1.9 times the Rayleigh one, so it rides on the Rayleigh depth)
const vec3 BO = vec3(0.65e-3, 1.881e-3, 0.085e-3) * 1.9;
float remap(float v, float a, float b, float c, float d){ return c + (v - a) * (d - c) / (b - a); }
// the sky: single scattering along the view ray from the camera to the edge of the air (or the ground)
vec3 atmo(vec3 o, vec3 d, out float tGround){
  vec2 a = sphere(o, d, RA), g = sphere(o, d, RE); float L = a.y; tGround = -1.0;
  if (g.x > 0.0) { L = g.x; tGround = g.x; }
  float ds = L / 12.0, oR = 0.0, oM = 0.0; vec3 sR = vec3(0), sM = vec3(0);
  for (int i = 0; i < 12; i++) {
    vec3 p = o + d * ds * (float(i) + 0.5); float h = length(p) - RE, dR = exp(-h/HR)*ds, dM = exp(-h/HM)*ds; oR += dR; oM += dM;
    vec2 ls = sphere(p, uSun, RA); float ll = ls.y / 4.0, lR = 0.0, lM = 0.0; bool lit = sphere(p, uSun, RE).x < 0.0;
    for (int j = 0; j < 4; j++) { float hh = length(p + uSun * ll * (float(j) + 0.5)) - RE; lR += exp(-hh/HR)*ll; lM += exp(-hh/HM)*ll; }
    if (lit) { vec3 att = exp(-((BR + BO)*(oR + lR) + BM*uMie*1.1*(oM + lM))); sR += dR*att; sM += dM*att; }
  }
  float mu = dot(d, uSun), pR = 3.0/(16.0*PI)*(1.0 + mu*mu), g2 = 0.76*0.76, pM = 3.0/(8.0*PI)*((1.0 - g2)*(1.0 + mu*mu))/((2.0 + g2)*pow(1.0 + g2 - 2.0*0.76*mu, 1.5));
  vec3 c = uSunI * (sR*BR*pR + sM*BM*uMie*pM);
  if (tGround > 0.0) c += uGround * exp(-((BR + BO)*oR + BM*uMie*oM));
  return c;
}
// the cloud density at a point (km): coverage from a slow weather field, a Perlin-Worley shape eroded by Worley detail
float heightShape(float h, float wc){
  // a deck is thick under its rolls and thin between them: its top follows the cover, so the light through it varies
  if (uType == 1) return smoothstep(0.0, 0.08, h) * (1.0 - smoothstep(0.15 + 0.25 * wc, 0.35 + 0.65 * wc, h));
  if (uType == 3) return smoothstep(0.0, 0.07, h) * (1.0 - smoothstep(0.2 + 0.25 * wc, 0.4 + 0.6 * wc, h));
  float top = mix(0.22, 1.0, pow(wc, 1.3) * uTall + (1.0 - uTall) * 0.35);
  return smoothstep(0.0, 0.035, h) * (1.0 - smoothstep(top * 0.3, top, h));
}
float coverage(vec2 xz, float lod){
  vec2 q = mat2(0.8, -0.6, 0.6, 0.8) * xz;
  // explicit levels everywhere: texture() takes its level from neighbouring pixels, which inside the ray march may have
  // left the loop already, and software GL then reads whatever those lanes last held (frames stop repeating)
  vec4 n = textureLod(uShapeTex, vec3(q / (uShape * 5.3), uEvolve * 0.004 + 0.31), max(lod - 2.1, 0.0));
  vec4 m = textureLod(uShapeTex, vec3(q / (uShape * 1.9) + 0.37, uEvolve * 0.009 + 0.73), max(lod - 0.7, 0.0));
  float v = n.r * 0.6 + m.g * 0.4;
  // heaps of many sizes: each heap is a cell of this field, so where a slow field (about 60 km across) says so, the field
  // is read at twice the scale and its cells, the heaps, come out twice as big; the sky does not repeat one size to the
  // horizon. (Both fields spread alike, so the threshold keeps the same share of sky covered.)
  if (uType == 0) {
    float big = smoothstep(0.4, 0.65, textureLod(uShapeTex, vec3(mat2(0.6, 0.8, -0.8, 0.6) * xz / (uShape * 9.7), 0.66), max(lod - 1.0, 0.0)).b);
    if (big > 0.0) {
      vec2 q2 = q * 0.5 + vec2(3.7, 1.9);
      float v2 = textureLod(uShapeTex, vec3(q2 / (uShape * 5.3), uEvolve * 0.004 + 0.31), max(lod - 1.1, 0.0)).r * 0.6 + textureLod(uShapeTex, vec3(q2 / (uShape * 1.9) + 0.37, uEvolve * 0.009 + 0.73), max(lod + 0.3, 0.0)).g * 0.4;
      v = mix(v, v2, big);
    }
  }
  return smoothstep(uTh - 0.04, uTh + 0.2, v) * smoothstep(-0.01, 0.04, uCover);
}
// lod: the level for the cloud shapes; clod: the level for the cover field (the pixel's own, also in the light march)
// the detail tile: about 0.6 km for cumulus, so its billows run from about 300 m down to 70 m (and 25 m close up)
const float DSC = 0.085;
float density(vec3 p, float h, bool fine, float lod, float clod){
  if (h <= 0.0 || h >= 1.0) return 0.0;
  vec2 xz = p.xz - uWind;
  float wc = coverage(xz, clod);
  if (uType != 0) {
    vec4 r = textureLod(uShapeTex, vec3(mat2(0.94, -0.34, 0.34, 0.94) * xz / vec2(uShape * 3.1, uShape * 1.2), 0.57 + uEvolve * 0.003), max(clod - 2.5, 0.0));
    vec4 r2 = textureLod(uShapeTex, vec3(xz / (uShape * 0.45), 0.21 + uEvolve * 0.006), max(lod - 4.0, 0.0));
    // a deck: everywhere covered, thicker and thinner in long rolls, its underside lumpy
    if (uType != 2) wc = mix(clamp(0.45 + wc, 0.0, 1.0), 1.0, uCover * 0.5) * mix(0.35, 1.0, smoothstep(0.25, 0.75, r.r)) * mix(0.55, 1.0, smoothstep(0.2, 0.8, r2.g));
    // a storm: ragged, sagging bases under the towers
    h = h + ((r.g - 0.5) * (uType == 2 ? 0.12 : 0.55) + (r2.r - 0.5) * (uType == 2 ? 0.1 : 0.2)) * (1.0 - h);
    // a deck's underside: lumps a few hundred metres across hanging from it, shaded by the light from below
    if (uType != 2) h += (textureLod(uDetailTex, vec3(xz.x, 0.3, xz.y) / (uShape * 0.13) + vec3(0.0, uEvolve * 0.01, 0.0), max(lod - 1.0, 0.0)).r - 0.5) * 0.3 * (1.0 - h);
  }
  if (wc < 0.01) return 0.0;
  // the thin fringe of the cover field grows only specks (small torn bits that hang alone in the sky): it is let go
  if (uType == 0) wc *= smoothstep(0.08, 0.32, wc);
  vec3 sp = vec3(xz.x, h * (uTop - uBase) - uEvolve * 0.02, xz.y) / uShape;
  // the fine detail first bends the shape (billows and torn edges, as cloud-lab does), then carves a little
  vec3 dp = vec3(xz.x, h * (uTop - uBase), xz.y) / (uShape * DSC) + vec3(0.0, -uEvolve * 0.11, uEvolve * 0.03);
  vec3 d = fine ? textureLod(uDetailTex, dp, lod).rgb : vec3(0.5);
  vec3 wv = fine ? textureLod(uDetailTex, dp * 0.37 + 0.5, lod + 1.5).gbr : vec3(0.5);
  sp += (wv - 0.5) * 0.07 * uErode / 0.3;
  vec4 s = textureLod(uShapeTex, sp, max(lod - 3.3, 0.0));
  float low = s.g * 0.625 + s.b * 0.25 + s.a * 0.125;
  float base = clamp(remap(s.r, low - 1.0, 1.0, 0.0, 1.0), 0.0, 1.0);
  base *= heightShape(h, wc);
  float c = clamp(remap(base, 1.0 - wc, 1.0, 0.0, 1.0), 0.0, 1.0) * wc;
  if (c <= 0.0) return 0.0;
  if (fine) {
    float f = d.r * 0.625 + d.g * 0.25 + d.b * 0.125;
    // close up, a finer octave of billows on top of the detail: the cauliflower edge of a near cumulus
    float near = 1.0 - clamp(lod / 2.5, 0.0, 1.0);
    if (near > 0.0) f = mix(f, f * 0.55 + textureLod(uDetailTex, dp * 3.1 + 0.31, lod + 1.6).r * 0.45, near);
    f = mix(f, 1.0 - f, clamp(h * 5.0, 0.0, 1.0));
    // the carving is strongest on near clouds (big on screen: crisp cauliflower edges) and fades with the pixel's footprint
    c = clamp(remap(c, f * uErode * mix(1.15, 0.35, clamp(lod / 4.0, 0.0, 1.0)), 1.0, 0.0, 1.0), 0.0, 1.0);
  }
  // the faint outer fringe is cut and the rest steepened: the silhouette sits on an iso-surface of the eroded 3D noise
  // (crisp billows on near clouds), not on a kilometre-wide fade of the cover field
  // (cut at 0.1: lower, the tops of single noise cells that only just reach the cover make small torn specks alone in the sky)
  if (uType == 0) c = clamp((c - 0.1) / mix(0.16, 0.6, clamp(lod / 4.0, 0.0, 1.0)), 0.0, 1.0);
  return 1.0 - (1.0 - c) * (1.0 - c) * (1.0 - c);
}
float alt(vec3 p){ return length(p + vec3(0.0, RE, 0.0)) - RE; }
float lightDepth(vec3 p, float lod){
  // four short steps toward the sun at full detail, then two long ones read from blurred mip levels (a cone, not a line):
  // long point samples of a sharp field flicker from pixel to pixel
  float od = 0.0, s = 0.05, t = 0.0;
  for (int i = 0; i < 4; i++) { if (i >= uLight) break; t += s; vec3 q = p + uSun * (t - s*0.5); float h = (alt(q) - uBase) / (uTop - uBase); if (h >= 1.0) break; od += density(q, h, false, 3.3 + max(max(lod - 3.3, 2.0), log2(s * 128.0 / uShape) + 0.5), lod) * s; s *= 1.75; }
  for (int i = 0; i < 2; i++) { float L = i == 0 ? 0.7 : 1.6; vec3 q = p + uSun * (t + L * 0.6 + float(i) * 0.7); float h = (alt(q) - uBase) / (uTop - uBase); od += density(q, h, false, 3.3 + log2(L * 128.0 / uShape) + 1.2, lod) * L; }
  return od;
}
float phase(float mu, float k){ return 0.22 + 0.335*hgn(mu, 0.64*k) + 0.043*hgn(mu, 0.89*k) + 0.13*hgn(mu, -0.28*k); }
void main(){
  vec2 uv = gl_FragCoord.xy / uRes * 2.0 - 1.0;
  vec3 rd = normalize(uBasis * vec3(uv.x * uTan * uAspect, uv.y * uTan, 1.0));
  vec3 o = uCam + vec3(0.0, RE, 0.0); float tg;
  vec3 sky = atmo(o, rd, tg);
  if (tg > 0.0) sky = uGround + uAmbTop * 0.06 + uSunCol * max(uSun.y, 0.0) * 0.004; // land lit by the sun and the sky
  float grey = uSkyGrey * (tg > 0.0 ? 0.5 : smoothstep(-0.05, 0.25, rd.y) * 0.6 + 0.4);
  // the horizon whitens; seen from up high, the long low path below the level line would draw a dark rim, so it is haze
  // the horizon is haze on both sides: far land fades into it and the sky above whitens into it, so they meet without a line
  grey = max(grey, tg > 0.0 ? exp(rd.y * 4.0) : (rd.y < 0.0 ? 1.0 : exp(-rd.y * 9.0)));
  sky = mix(sky, uFogCol, grey);
  if (uGroundOn == 0 && tg > 0.0) sky = vec3(0.0);
  // the shell of the cloud layer: below it, inside it or above it
  float r0 = length(o), rb = RE + uBase, rt = RE + uTop, t0 = 0.0, t1 = -1.0; bool inside = false;
  vec2 gb = sphere(o, rd, rb), gt = sphere(o, rd, rt), ge = sphere(o, rd, RE);
  if (r0 < rb) { if (ge.x < 0.0) { t0 = gb.y; t1 = gt.y; } }
  else if (r0 <= rt) { inside = true; t1 = gt.y; if (gb.x > 0.0) t1 = gb.x; }
  else if (gt.x > 0.0) { t0 = gt.x; t1 = gb.x > 0.0 ? gb.x : gt.y; }
  float tFull = t1; t1 = min(t1, min(t0 + 60.0, 160.0));
  float mu = dot(rd, uSun), T = 1.0, wsum = 0.0, dsum = 0.0; vec3 col = vec3(0);
  uvec2 pq = uvec2(gl_FragCoord.xy); uint hq = pq.x * 1973u + pq.y * 9277u + 26699u; hq = (hq ^ (hq >> 15u)) * 2246822519u; hq = (hq ^ (hq >> 13u)) * 3266489917u; hq ^= hq >> 16u;
  // a narrow jitter: a full step of it leaves bright grains on low-sun clouds, none at all leaves slice bands
  float jit = fract(0.5 + (float(hq & 0xffffu) / 65536.0 - 0.5) * 0.35 + uMarchShift);
  if (t1 > t0) {
    float n = float(uSteps) * mix(1.0, 1.8, 1.0 - abs(rd.y)), ds = (t1 - t0) / n, t = t0 + ds * jit;
    float ph0 = phase(mu, 1.0), ph1 = phase(mu, 0.5), ph2 = phase(mu, 0.25);
    bool dense = false; int empty = 0; float seq = jit;
    for (int i = 0; i < 600; i++) {
      if (t >= t1 || T < 0.01) break;
      // finer steps inside cloud, where the sunlit skin is only tens of metres deep; full steps through clear air
      // steps grow with distance (a near cloud is sampled every few tens of metres, so its edge is sharp; far ones coarser)
      float coarse = inside ? clamp(0.03 + 0.025 * t, 0.03, max(ds, 0.03)) : clamp(t * 0.035, 0.03, ds);
      // each step's length wanders a little, by a per-pixel sequence: equal steps put every sample of neighbouring pixels on
      // the same shells, which draws the cloud's surface as stacked slices (terraces); wandering steps scatter the shells
      seq = fract(seq + 0.6180339);
      float step = coarse * (dense ? 0.3 : 1.0) * (0.75 + 0.5 * seq);
      vec3 p = uCam + rd * t; float a = alt(p), h = (a - uBase) / (uTop - uBase);
      float lod = log2(1.0 + t * uTan * 2.0 / uRes.y / (uShape * DSC / 32.0) * 0.7);
      float d = density(p, h, lod < 4.5, lod, lod);
      if (uType == 0) d *= 1.0 - smoothstep(uVis * 0.25, uVis * 0.7, t); // far heaps thin out into the haze before they turn to popcorn
      // entering a cloud from clear air: step back and come in again with fine steps, so where the surface is found does not
      // jump from one coarse step to the next across the picture (the other source of terraces)
      if (d > 0.002 && !dense) { dense = true; empty = 0; t = max(t - coarse, t0); continue; }
      if (d > 0.002) empty = 0; else if (dense && ++empty > 8) dense = false;
      if (d > 0.002) {
        float od = lightDepth(p, lod) * uSigma;
        // the octaves of light scattered many times inside the cloud (Wrenninge): they reach deep and keep a thick heap's
        // shaded side luminous; the fourth reaches furthest but is kept faint (strong, it fills every core with dim sun colour:
        // at dusk that is the brown of the old look)
        float sun = ph0 * exp(-od) + 0.6 * ph1 * exp(-od * 0.36) + 0.36 * ph2 * exp(-od * 0.13) + 0.018 * exp(-od * 0.05);
        // the dark rim of the powder effect, kept gentle (strong, it drew the undersides as solid brown)
        float powder = 1.0 - exp(-od * 2.2);
        sun *= mix(powder, 1.0, 0.62 + 0.38 * max(mu, 0.0));
        // the base is lit by the sky all round it (half the dome, seen from the side) as well as by the ground below: without
        // the sky's share a low sun leaves every underside a flat muddy brown
        vec3 amb = mix(uAmbBot + uAmbTop * 0.42, uAmbTop * mix(0.55, 1.0, clamp(h * 1.4, 0.0, 1.0)), clamp(h * 2.5, 0.0, 1.0)) * mix(1.0, exp(-od * 0.12), 0.4);
        amb = max(amb, (uAmbTop * 0.26 + uSunCol * 0.0008) * (uType == 1 || uType == 3 ? exp(-od * 0.05) : 1.0)); // light bounced inside the cloud never lets a core go black
        // a heap stands in the open sky: its shade gathers skylight from most of the dome (the deck types sit under their own cover)
        if (uType == 0) amb *= 1.8;
        vec3 S = uSunCol * sun * (1.9 / (4.0 * PI)) + amb;
        float e = d * uSigma, st = exp(-e * step), w = T * (1.0 - st);
        col += S * w; wsum += w; dsum += w * t; T *= st;
      }
      t += step;
    }
  }
  // aerial perspective: far clouds fade into the haze of the horizon
  float depth = wsum > 0.0 ? dsum / wsum : 0.0, fogT = exp(-depth / uVis);
  vec3 fog = mix(sky, uFogCol, 0.35);
  col = col * fogT + fog * (1.0 - T) * (1.0 - fogT);
  // seen from above, a deck that runs on past the march's reach is still there: it fades into the haze, not into a gap
  if (r0 > rt && tFull > t1 + 0.01 && uCover > 0.6) { col += fog * T * smoothstep(0.6, 0.9, uCover); T *= 1.0 - smoothstep(0.6, 0.9, uCover); }
  // high cirrus: a thin sheet at 9 km streaked along the wind, behind the low clouds
  if (uCirrus > 0.0 && tg < 0.0) {
    vec2 gc = sphere(o, rd, RE + 9.0); float tc = r0 < RE + 9.0 ? gc.y : -1.0;
    if (tc > 0.0 && tc < 400.0) {
      vec2 xz = (uCam + rd * tc).xz - uCirrusWind, wd = normalize(uCirrusWind + vec2(1e-3, 0.0));
      vec2 q = vec2(dot(xz, wd), dot(xz, vec2(-wd.y, wd.x))) * vec2(1.0/34.0, 1.0/13.0);
      float cl = clamp(log2(tc / 25.0), 0.0, 5.0);
      vec4 a = textureLod(uShapeTex, vec3(q, 0.43 + uEvolve * 0.002), cl), b = textureLod(uDetailTex, vec3(q * vec2(1.5, 7.0), 0.6), cl);
      float c = smoothstep(0.58, 0.9, a.r * 0.75 + a.g * 0.25) * smoothstep(0.25, 0.75, b.r * 0.7 + b.g * 0.3) * uCirrus * 0.32 * exp(-tc / 300.0) * (1.0 - uCover * 0.7);
      vec3 cc = uSunCol * (0.6 * hgn(mu, 0.75) + 0.4) / (4.0 * PI) * 0.9 + uAmbTop * 0.9;
      col += T * c * cc; T *= 1.0 - c;
    }
  }
  // the last few degrees above the level line are haze: the far cloud field melts into the same colour the land fades to,
  // so the sky and the ground meet without a bright line or a cut
  if (tg < 0.0) { float hz = exp(-max(rd.y, 0.0) * 9.0); col = mix(col, uFogCol * (1.0 - T), hz * 0.85); }
  oCloud = vec4(col, T); oSky = vec4(sky, 1.0);
}`;
// the full-size pass: the sun's disc, tone mapping, dither and a little grain
const FINAL_FS = GLSL_COMMON + `
uniform sampler2D uCloud, uSkyTex; uniform vec2 uRes; uniform vec3 uCam, uSun, uSunCol; uniform mat3 uBasis; uniform float uTan, uAspect, uExposure, uFrame; uniform int uLayer;
out vec4 o;
vec3 aces(vec3 x){ return clamp((x*(2.51*x + 0.03))/(x*(2.43*x + 0.59) + 0.14), 0.0, 1.0); }
vec3 srgb(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
float hash(vec3 p){ uvec3 v = uvec3(ivec3(p)); v = v*1664525u + 1013904223u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; v ^= v >> 16u; v.x += v.y*v.z; return float(v.x & 0xffffu) / 65535.0; }
void main(){
  vec2 uv = gl_FragCoord.xy / uRes; vec3 sky = texture(uSkyTex, uv).rgb;
  // a small tent filter over the half-size cloud buffer: it hides the ray-march jitter without softening the shapes
  vec2 px = 1.0 / vec2(textureSize(uCloud, 0));
  px *= 0.5;
  vec4 c = texture(uCloud, uv) * 0.25 + (texture(uCloud, uv + vec2(px.x, 0.0)) + texture(uCloud, uv - vec2(px.x, 0.0)) + texture(uCloud, uv + vec2(0.0, px.y)) + texture(uCloud, uv - vec2(0.0, px.y))) * 0.125
         + (texture(uCloud, uv + px) + texture(uCloud, uv - px) + texture(uCloud, uv + vec2(px.x, -px.y)) + texture(uCloud, uv + vec2(-px.x, px.y))) * 0.0625;
  vec3 rd = normalize(uBasis * vec3((uv.x*2.0 - 1.0) * uTan * uAspect, (uv.y*2.0 - 1.0) * uTan, 1.0));
  float mu = dot(rd, uSun), above = sphere(uCam + vec3(0.0, RE, 0.0), rd, RE).x < 0.0 ? 1.0 : 0.0;
  float r = acos(clamp(mu, -1.0, 1.0)) / 0.00465;
  vec3 disc = r < 1.0 ? uSunCol * 9.0 * (0.4 + 0.6 * sqrt(1.0 - r*r)) : vec3(0.0);
  vec3 glow = uSunCol * (0.02 * pow(max(mu, 0.0), 900.0) + 0.004 * pow(max(mu, 0.0), 90.0));
  vec3 hdr = (sky + (disc + glow) * above) * c.a + c.rgb, outc;
  float a = 1.0;
  if (uLayer == 0) outc = srgb(aces(hdr * uExposure));
  else if (uLayer == 1) { float al = 1.0 - c.a; outc = srgb(aces(c.rgb / max(al, 0.004) * uExposure)); }
  else outc = vec3(1.0 - c.a);
  // a triangular dither of one step against banding, and (in the full picture) a light film grain, both fixed by the frame
  float n1 = hash(vec3(gl_FragCoord.xy, uFrame)), n2 = hash(vec3(gl_FragCoord.yx + 911.0, uFrame + 37.0));
  outc += (n1 + n2 - 1.0) / 255.0;
  if (uLayer == 0) outc += (n1 - 0.5) * 0.012;
  o = vec4(clamp(outc, 0.0, 1.0), a);
}`;
const VS = `#version 300 es
in vec2 aP; void main(){ gl_Position = vec4(aP, 0.0, 1.0); }`;

// the page's own script: sets up WebGL 2, bakes the noise, and draws a frame for any t
const PAGE_JS = String.raw`
const ATM = { RE: 6371, RA: 6471, BR: [5.8e-3, 13.5e-3, 33.1e-3], BO: [0.65e-3 * 1.9, 1.881e-3 * 1.9, 0.085e-3 * 1.9], BM: 21e-3, HR: 8, HM: 1.2 };
const SUN_I = 22, D2R = Math.PI / 180;
const cv = document.getElementById('c'); cv.width = CFG.w; cv.height = CFG.h;
const gl = cv.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, alpha: false, depth: false });
if (!gl) throw Error('clouds: this browser has no WebGL 2');
const half = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
function prog(fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error('clouds: shader: ' + gl.getShaderInfoLog(sh)); gl.attachShader(p, sh) }
  gl.bindAttribLocation(p, 0, 'aP'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error('clouds: shader link: ' + gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name) }
  return { p, u };
}
const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
const P = { bake: prog(BAKE_FS), cloud: prog(CLOUD_FS), final: prog(FINAL_FS) };
function vol(n) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, t); gl.texStorage3D(gl.TEXTURE_3D, Math.log2(n) + 1, gl.RGBA8, n, n, n);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t;
}
const SHAPE_N = 128, DETAIL_N = 32, shapeTex = vol(SHAPE_N), detailTex = vol(DETAIL_N), fb = gl.createFramebuffer();
let bakedSeed = null;
function bake(seed) {
  gl.useProgram(P.bake.p); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.disable(gl.BLEND);
  gl.uniform1ui(P.bake.u.uSeed, seed >>> 0);
  for (const [tex, n, kind] of [[shapeTex, SHAPE_N, 0], [detailTex, DETAIL_N, 1]]) {
    gl.viewport(0, 0, n, n); gl.uniform1f(P.bake.u.uN, n); gl.uniform1i(P.bake.u.uKind, kind);
    for (let z = 0; z < n; z++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, 0, z); gl.drawBuffers([gl.COLOR_ATTACHMENT0]); gl.uniform1f(P.bake.u.uZ, z); gl.drawArrays(gl.TRIANGLES, 0, 3) }
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, null, 0, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, tex); gl.generateMipmap(gl.TEXTURE_3D);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.finish(); bakedSeed = seed;
}
// the low-resolution targets for the cloud pass
let low = null;
function targets() {
  const w = Math.max(8, Math.round(CFG.w * CFG.Q.scale)), h = Math.max(8, Math.round(CFG.h * CFG.Q.scale));
  if (low && low.w === w && low.h === h) return low;
  const mk = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, half ? gl.RGBA16F : gl.RGBA8, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t };
  const a = mk(), b = mk(), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, b, 0);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('clouds: this browser cannot draw into the cloud buffers');
  return (low = { w, h, a, b, f });
}
// the sky on the CPU (same model as the shader): the sun's colour at cloud height and the light of the sky around
function sph(o, d, r) { const b = o[0]*d[0] + o[1]*d[1] + o[2]*d[2], c = o[0]*o[0] + o[1]*o[1] + o[2]*o[2] - r*r, q = b*b - c; if (q < 0) return [-1, -2]; const s = Math.sqrt(q); return [-b - s, -b + s] }
const add = (o, d, t) => [o[0] + d[0]*t, o[1] + d[1]*t, o[2] + d[2]*t], len = v => Math.hypot(v[0], v[1], v[2]);
function transmit(o, d, mie) {
  if (sph(o, d, ATM.RE)[0] > 0) return [0, 0, 0];
  const L = sph(o, d, ATM.RA)[1], n = 24, ds = L / n; let r = 0, m = 0;
  for (let i = 0; i < n; i++) { const h = len(add(o, d, ds * (i + 0.5))) - ATM.RE; r += Math.exp(-h / ATM.HR) * ds; m += Math.exp(-h / ATM.HM) * ds }
  return ATM.BR.map((b, k) => Math.exp(-((b + ATM.BO[k]) * r + ATM.BM * mie * 1.1 * m)));
}
function skyCPU(o, d, sun, mie) {
  const g = sph(o, d, ATM.RE), L = g[0] > 0 ? g[0] : sph(o, d, ATM.RA)[1], n = 16, ds = L / n; let oR = 0, oM = 0; const sR = [0, 0, 0], sM = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const p = add(o, d, ds * (i + 0.5)), h = len(p) - ATM.RE, dR = Math.exp(-h / ATM.HR) * ds, dM = Math.exp(-h / ATM.HM) * ds; oR += dR; oM += dM;
    if (sph(p, sun, ATM.RE)[0] > 0) continue;
    const ll = sph(p, sun, ATM.RA)[1] / 6; let lR = 0, lM = 0;
    for (let j = 0; j < 6; j++) { const hh = len(add(p, sun, ll * (j + 0.5))) - ATM.RE; lR += Math.exp(-hh / ATM.HR) * ll; lM += Math.exp(-hh / ATM.HM) * ll }
    for (let k = 0; k < 3; k++) { const a = Math.exp(-((ATM.BR[k] + ATM.BO[k]) * (oR + lR) + ATM.BM * mie * 1.1 * (oM + lM))); sR[k] += dR * a; sM[k] += dM * a }
  }
  const mu = d[0]*sun[0] + d[1]*sun[1] + d[2]*sun[2], pR = 3 / (16 * Math.PI) * (1 + mu*mu), g2 = 0.76 * 0.76, pM = 3 / (8 * Math.PI) * ((1 - g2) * (1 + mu*mu)) / ((2 + g2) * Math.pow(1 + g2 - 2 * 0.76 * mu, 1.5));
  return [0, 1, 2].map(k => SUN_I * (sR[k] * ATM.BR[k] * pR + sM[k] * ATM.BM * mie * pM));
}
// the weather field's values, measured at 5% steps (they hardly change with the seed): --cover 0.4 puts the threshold
// where 40% of the field lies above it, so about 40% of the sky (seen from above) holds cloud
const COVER_Q = [0.346, 0.522, 0.549, 0.567, 0.581, 0.592, 0.603, 0.613, 0.621, 0.63, 0.638, 0.647, 0.656, 0.664, 0.674, 0.683, 0.694, 0.707, 0.722, 0.745, 0.883];
function coverTh(cover) { const x = Math.max(0, Math.min(1, 1 - cover)) * 20, i = Math.min(19, Math.floor(x)); return COVER_Q[i] + (COVER_Q[i + 1] - COVER_Q[i]) * (x - i) - 0.04 }
const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
// the sun's direction: x east, y up, z south (so north is -z)
function sunDir(el, az) { const e = el * D2R, a = az * D2R; return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)] }
// everything that changes with t
function state(t) {
  const L = CFG.look, lapse = CFG.camera === 'timelapse' ? CFG.timelapse : 1, real = t * lapse;
  // the sun: fixed, or in a timelapse moving at 15 degrees an hour along its arc (elevation and azimuth from the true sun)
  let el = CFG.sun.elevation, az = CFG.sun.azimuth;
  if (lapse > 1 && CFG.sunPath) { const k = real / 3600, p = CFG.sunPath, i = Math.min(p.length - 2, Math.max(0, Math.floor(k * 4))), f = k * 4 - i; el = p[i][0] + (p[i + 1][0] - p[i][0]) * f; az = p[i][1] + (((p[i + 1][1] - p[i][1] + 540) % 360) - 180) * f }
  const elL = Math.max(el, -2.5), sd = sunDir(elL, az), mie = 1 + (1 - Math.min(1, L.vis / 80)) * 3 + CFG.cover * 1.5;
  const at = [0, ATM.RE + (L.base + L.top) / 2, 0], tr = transmit(at, sd, mie), night = Math.max(0, Math.min(1, (el + 2.5) / 3));
  const sunCol = tr.map(v => v * SUN_I * L.sunMul * night * (1 - 0.55 * Math.pow(CFG.cover, 3) * (L.type === 3 ? 1 : 0.4)));
  // the light of the open sky: the clear sky averaged over the upper half, dimmed and greyed by the cover above
  const o = [0, ATM.RE + 0.002, 0], dirs = [[0, 1, 0], [0.7, 0.7, 0], [-0.7, 0.7, 0], [0, 0.7, 0.7], [0, 0.7, -0.7], [0.94, 0.34, 0], [-0.94, 0.34, 0], [0, 0.34, 0.94], [0, 0.34, -0.94]];
  // weighted toward the zenith: a cloud's shaded top and sides face the open sky above, not the glowing horizon, so at dusk
  // its shade is the blue of the sky overhead rather than a dim orange (which read as brown)
  const wts = [5, 1, 1, 1, 1, 0.4, 0.4, 0.4, 0.4], wsum = wts.reduce((a, b) => a + b, 0);
  let amb = [0, 0, 0]; dirs.forEach((d, i) => { const c = skyCPU(o, d, sd, mie); amb = amb.map((v, k) => v + c[k] * wts[i] / wsum) });
  const sunLum = lum(sunCol), grey = lum(amb) + sunLum * Math.max(0.05, sd[1]) * 0.05;
  const cov = CFG.cover, fogCol = [grey * 0.92, grey * 0.96, grey * 1.02].map(v => v * L.ambMul * (1 - 0.35 * cov * (L.type === 2 ? 1 : 0.5)));
  const ambTop = amb.map((v, k) => (v * (1 - cov * 0.5) + fogCol[k] * cov * 0.5) * 0.75 * L.ambMul), groundE = sunLum * Math.max(0, sd[1]) * (1 - 0.7 * cov) + lum(amb) * 2;
  const ambBot = [0.10, 0.10, 0.09].map(v => v * groundE * 0.12 * L.ambMul);
  const ground = [0.055, 0.06, 0.045].map(v => v * groundE / Math.PI);
  // the camera
  const cam = camera(t, az, el);
  // exposure: from the light of the open sky, the cloud cover and the sun
  // a camera adapts only part of the way: a storm or a dusk stays darker than a sunny noon (0.6 = how far it adapts)
  const key = lum(ambTop) + sunLum * 0.022 * Math.max(0.15, 1 - 0.75 * cov) + 1e-4, KEY = 0.62;
  const exposure = 0.62 / KEY * Math.pow(KEY / key, 0.6) * CFG.exposureMul;
  const wv = CFG.wind[0] * CFG.aloft / 3600, wd = (CFG.wind[1] + 180) * D2R; // km/s, toward
  return { real, sd, sunCol, ambTop, ambBot, fogCol, ground, mie, cam, exposure, el,
    wind: [Math.sin(wd) * wv * real, -Math.cos(wd) * wv * real], cirrusWind: [Math.sin(wd) * wv * 1.9 * real + 0.001, -Math.cos(wd) * wv * 1.9 * real], evolve: real * CFG.boil };
}
// cameras: position in km (y = height above the ground), yaw = compass heading, pitch up, roll
function camera(t, sunAz, sunEl) {
  const L = CFG.look, T = CFG.seconds, u = T > 0 ? t / T - 0.5 : 0;
  const face = ((CFG.yaw ?? (sunAz + (sunEl > 25 ? 150 : 52))) % 360 + 360) % 360;
  if (CFG.camera === 'flythrough') {
    const above = L.type === 1 || L.type === 3, y = above ? L.top + 0.18 : L.base + (L.top - L.base) * (L.type === 2 ? 0.22 : 0.38);
    const h = face * D2R, v = 0.17; // km/s
    return { pos: [Math.sin(h) * v * t, y + 0.03 * Math.sin(t * 0.7), -Math.cos(h) * v * t], yaw: face + 3 * Math.sin(t * 0.21), pitch: above ? -4 : 1.5, roll: 2.5 * Math.sin(t * 0.33), fov: 62 };
  }
  // --frame sky (the default): tilted up until the lowest corner is above the horizon, no ground at all;
  // --frame horizon: the horizon low in the frame, with hazy land under it
  const pitch = CFG.pitch ?? (CFG.frame === 'horizon' ? (L.type === 1 || L.type === 3 ? 18 : L.type === 2 ? 17 : 22) : 32);
  if (CFG.camera === 'drift') return { pos: [0, 0.002, 0], yaw: face + 2.2 * u * T, pitch, roll: 0, fov: 58 };
  return { pos: [0, 0.002, 0], yaw: face, pitch, roll: 0, fov: 58 };
}
function basis(c) {
  const y = c.yaw * D2R, p = c.pitch * D2R, r = c.roll * D2R;
  const f = [Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)];
  let rt = [Math.cos(y), 0, Math.sin(y)]; let up = [rt[1]*f[2] - rt[2]*f[1], rt[2]*f[0] - rt[0]*f[2], rt[0]*f[1] - rt[1]*f[0]];
  const cr = Math.cos(r), sr = Math.sin(r), r2 = rt.map((v, i) => v * cr + up[i] * sr), u2 = up.map((v, i) => v * cr - rt[i] * sr);
  return [...r2, ...u2, ...f];
}
let curT = 0;
function draw(t) {
  t = +t || 0; curT = t;
  if (bakedSeed !== CFG.seed) bake(CFG.seed);
  const s = state(t), L = CFG.look, lo = targets(), B = basis(s.cam), tan = Math.tan(s.cam.fov / 2 * D2R);
  // nothing the cloud pass draws into stays bound for reading, and each pass ends before the next starts (software GL
  // splits a frame into bands across threads; without this a band could read last frame's clouds)
  for (const u of [2, 3]) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, null) }
  gl.bindFramebuffer(gl.FRAMEBUFFER, lo.f); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.viewport(0, 0, lo.w, lo.h);
  const c = P.cloud; gl.useProgram(c.p);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, shapeTex); gl.uniform1i(c.u.uShapeTex, 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, detailTex); gl.uniform1i(c.u.uDetailTex, 1);
  const U = (n, f, ...v) => c.u[n] && gl['uniform' + f](c.u[n], ...v);
  U('uRes', '2f', lo.w, lo.h); U('uCam', '3fv', s.cam.pos); U('uSun', '3fv', s.sd); U('uSunCol', '3fv', s.sunCol); U('uAmbTop', '3fv', s.ambTop); U('uAmbBot', '3fv', s.ambBot);
  U('uFogCol', '3fv', s.fogCol); U('uGround', '3fv', s.ground); gl.uniformMatrix3fv(c.u.uBasis, false, B); U('uTan', '1f', tan); U('uAspect', '1f', CFG.w / CFG.h);
  U('uTh', '1f', coverTh(CFG.cover)); U('uBase', '1f', L.base); U('uTop', '1f', L.top); U('uCover', '1f', CFG.cover); U('uSigma', '1f', L.sigma); U('uErode', '1f', L.erode); U('uShape', '1f', L.shape); U('uTall', '1f', L.tall);
  U('uVis', '1f', L.vis); U('uCirrus', '1f', CFG.layer === 'full' || CFG.layer === 'clouds' || CFG.layer === 'matte' ? L.cirrus : 0); U('uEvolve', '1f', s.evolve); U('uMie', '1f', s.mie); U('uSunI', '1f', SUN_I);
  U('uMarchShift', '1f', CFG.marchShift || 0); U('uSkyGrey', '1f', Math.pow(CFG.cover, 2) * (L.type === 0 ? 0.5 : 0.85)); U('uWind', '2fv', s.wind); U('uCirrusWind', '2fv', s.cirrusWind);
  U('uType', '1i', L.type); U('uSteps', '1i', CFG.Q.steps); U('uLight', '1i', CFG.Q.light); U('uGroundOn', '1i', 1);
  gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, CFG.w, CFG.h);
  const F = P.final; gl.useProgram(F.p);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, lo.a); gl.uniform1i(F.u.uCloud, 2);
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, lo.b); gl.uniform1i(F.u.uSkyTex, 3);
  gl.uniform2f(F.u.uRes, CFG.w, CFG.h); gl.uniform3fv(F.u.uCam, s.cam.pos); gl.uniform3fv(F.u.uSun, s.sd); gl.uniform3fv(F.u.uSunCol, s.sunCol);
  gl.uniformMatrix3fv(F.u.uBasis, false, B); gl.uniform1f(F.u.uTan, tan); gl.uniform1f(F.u.uAspect, CFG.w / CFG.h); gl.uniform1f(F.u.uExposure, s.exposure);
  gl.uniform1f(F.u.uFrame, Math.round(t * CFG.fps)); gl.uniform1i(F.u.uLayer, { full: 0, clouds: 1, matte: 2 }[CFG.layer] ?? 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.finish();
  return s;
}
// the live settings: film.params lists them, film.set({ name: value }) changes them and draws the current t again
const PARAMS = () => [
  { name: 'sky', label: 'Sky', type: 'choice', options: Object.keys(CFG.skies), value: CFG.sky, live: true },
  { name: 'cover', label: 'Cloud cover', type: 'number', min: 0, max: 1, step: 0.01, value: CFG.cover, live: true },
  { name: 'sunElevation', label: 'Sun height (degrees)', type: 'number', min: -6, max: 90, step: 0.5, value: CFG.sun.elevation, live: true },
  { name: 'sunAzimuth', label: 'Sun direction (degrees from north)', type: 'number', min: 0, max: 359, step: 1, value: CFG.sun.azimuth, live: true },
  { name: 'windSpeed', label: 'Wind (km/h)', type: 'number', min: 0, max: 250, step: 1, value: CFG.wind[0], live: true },
  { name: 'camera', label: 'Camera', type: 'choice', options: ['still', 'drift', 'flythrough', 'timelapse'], value: CFG.camera, live: true },
  { name: 'frame', label: 'Frame (sky: tilted up, no ground; horizon: ground and haze)', type: 'choice', options: ['sky', 'horizon'], value: CFG.frame, live: true },
];
function set(o) {
  for (const [k, v] of Object.entries(o || {})) {
    if (k === 'sky') { if (!CFG.skies[v]) throw Error('clouds: unknown sky ' + v); CFG.sky = v; CFG.look = { ...CFG.skies[v] } }
    else if (k === 'cover') CFG.cover = Math.max(0, Math.min(1, +v));
    else if (k === 'sunElevation') { CFG.sun.elevation = Math.max(-6, Math.min(90, +v)); CFG.sunPath = null }
    else if (k === 'sunAzimuth') { CFG.sun.azimuth = ((+v % 360) + 360) % 360; CFG.sunPath = null }
    else if (k === 'windSpeed') CFG.wind = [Math.max(0, +v), CFG.wind[1]];
    else if (k === 'camera') { if (!['still', 'drift', 'flythrough', 'timelapse'].includes(v)) throw Error('clouds: unknown camera ' + v); CFG.camera = v }
    else if (k === 'frame') { if (!['sky', 'horizon'].includes(v)) throw Error('clouds: unknown frame ' + v); CFG.frame = v }
    else if (k === 'seed') CFG.seed = (+v) >>> 0;
    else if (k === 'marchShift') CFG.marchShift = +v; // for the self-test only: moves where the march samples fall
    else throw Error('clouds: no setting ' + k);
  }
  window.film.params = PARAMS();
  return draw(curT);
}
const ready = new Promise(r => requestAnimationFrame(() => { bake(CFG.seed); r(true) }));
window.film = { seconds: CFG.seconds, ready, draw, params: PARAMS(), set, smooth: true };
window.clouds = { CFG, state, half };
`;
export function page(o, layer = 'full') {
  const L = SKIES[o.sky];
  // a timelapse moves the sun: its true path at the hour's place, in quarter hours, for the length of the film at 120x
  let sunPath = null;
  if (o.camera === 'timelapse' && o.sun.hour != null) {
    const span = o.seconds * TIMELAPSE / 3600, place = { lat: o.sun.lat, lon: o.sun.lon, date: o.sun.date, tz: o.sun.tz };
    sunPath = []; for (let k = 0; k <= Math.ceil(span * 4) + 1; k++) { const p = sunAt(place, Math.min(23.99, o.sun.hour + k / 4)); sunPath.push([Math.round(p.elevation * 1000) / 1000, Math.round(p.azimuth * 1000) / 1000]) }
  }
  const cfg = { sky: o.sky, camera: o.camera, frame: o.frame, quality: o.quality, w: o.w, h: o.h, seconds: o.seconds, fps: o.fps, seed: o.seed, cover: o.cover, wind: o.wind, sun: o.sun, sunPath,
    look: L, skies: SKIES, Q: o.Q, aloft: o.aloft, timelapse: o.timelapse, boil: 1, exposureMul: 1, layer, yaw: null, pitch: null };
  const bg = layer === 'full' ? '#000' : '#000';
  return `<!doctype html>
<html><head><meta charset="utf-8"><title>clouds: ${o.sky}, ${o.camera}</title>
<style>html,body{margin:0;background:${bg};overflow:hidden}canvas{display:block;width:${o.w}px;height:${o.h}px}</style></head>
<body><canvas id="c"></canvas>
<script>
const CFG = ${JSON.stringify(cfg)};
const VS = ${JSON.stringify(VS)};
const BAKE_FS = ${JSON.stringify(BAKE_FS)};
const CLOUD_FS = ${JSON.stringify(CLOUD_FS)};
const FINAL_FS = ${JSON.stringify(FINAL_FS)};
${PAGE_JS}
</script></body></html>
`;
}

// ---------- the commands ----------
const FLAGS = new Set(['out', 'sky', 'cover', 'sun', 'wind', 'camera', 'size', 'fps', 'seconds', 'seed', 'quality', 'weather', 'hour', 'alpha', 'frame']);
export function parse(argv) {
  const f = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]; if (!a.startsWith('--')) fail(`unexpected "${a}": every setting is a --flag (node scripts/clouds.mjs make --out <folder>)`);
    const k = a.slice(2); if (!FLAGS.has(k)) fail(`unknown flag --${k}: use ${[...FLAGS].map(x => '--' + x).join(', ')}`);
    if (k === 'alpha') { const v = argv[i + 1]; if (v === 'yes' || v === 'no') { f.alpha = v === 'yes'; i++ } else if (v && !v.startsWith('--')) fail(`--alpha takes no value (or yes/no), not "${v}"`); else f.alpha = true; continue }
    const v = argv[i + 1]; if (v === undefined || v.startsWith('--')) fail(`--${k} needs a value`); f[k] = v; i++;
  }
  return f;
}
export function make(f) {
  if (!f.out) fail('make needs --out <folder>');
  let w = null, place;
  if (f.weather !== undefined) {
    if (f.hour === undefined) fail('--weather needs --hour <h> (0 to 23.99): the hour of that day to show');
    let j; try { j = JSON.parse(fs.readFileSync(f.weather, 'utf8')) } catch (e) { fail(`--weather ${f.weather}: ${e.code === 'ENOENT' ? 'no such file' : 'not the JSON that weather.mjs --json writes'}`) }
    w = fromWeather(j, num(f.hour, '--hour', 0, 23.99)); place = { lat: j.lat, lon: j.lon, date: j.date, tz: j.timezone || 'UTC' };
  } else if (f.hour !== undefined) fail('--hour goes with --weather <file>; for the sun alone use --sun 15:30');
  // with --weather the hour is read at that place and day, so --sun 15:30 and the timelapse sun path are true there too
  const o = settings({ ...f, place, sky: f.sky ?? w?.sky, cover: f.cover ?? w?.cover, wind: f.wind ?? w?.wind,
    sun: f.sun ?? (w ? { hour: +f.hour } : undefined), note: w?.note });
  fs.mkdirSync(f.out, { recursive: true });
  const file = path.join(f.out, 'film.html'); fs.writeFileSync(file, page(o));
  const R = posix(path.join(here, 'render.mjs')), q = p => `"${posix(p)}"`, shape = `--shape ${o.w}x${o.h} --fps ${o.fps}`;
  const lines = [`wrote ${file} (${o.sky}, cover ${o.cover}, camera ${o.camera}, sun ${o.sun.elevation.toFixed(1)} degrees up at ${Math.round(o.sun.azimuth)}, wind ${o.wind[0]} km/h from ${o.wind[1]}, ${o.w}x${o.h}, ${o.seconds} s, seed ${o.seed}, ${o.quality})`];
  if (w) lines.push(`weather: ${w.note}`, w.licence);
  if (o.sun.elevation < -2.5) lines.push(`note: the sun is ${o.sun.elevation.toFixed(1)} degrees below the horizon; night skies are not built, so this is a dim late-dusk sky`);
  lines.push(`make the MP4: node ${q(R)} ${q(file)} ${q(path.join(f.out, 'clouds.mp4'))} ${shape}`);
  if (o.alpha) {
    const cf = path.join(f.out, 'cloudsonly.html'), mf = path.join(f.out, 'matte.html');
    fs.writeFileSync(cf, page(o, 'clouds')); fs.writeFileSync(mf, page(o, 'matte'));
    const cm = path.join(f.out, 'cloudsonly.mp4'), mm = path.join(f.out, 'matte.mp4'), mov = path.join(f.out, 'clouds-alpha.mov');
    lines.push(`--alpha: wrote ${cf} (the clouds' own colour, no sky) and ${mf} (white where there is cloud)`,
      `  node ${q(R)} ${q(cf)} ${q(cm)} ${shape}`, `  node ${q(R)} ${q(mf)} ${q(mm)} ${shape}`,
      `  ffmpeg -y -i ${q(cm)} -i ${q(mm)} -filter_complex "[1:v]format=gray[a];[0:v][a]alphamerge,format=yuva444p10le" -c:v prores_ks -profile:v 4444 ${q(mov)}`,
      '  lay clouds-alpha.mov over a sky, a backdrop or another film; the matte is soft, so thin cloud lets what is under it show');
  }
  // measured at 1920x1080 (normal: 710 s for 150 frames on the software renderer, 25 s with FILM_GPU=1, encoding included)
  const px = (o.w * o.h) / (1920 * 1080), qk = { draft: 0.4, normal: 1, high: 2.6 }[o.quality], n = o.fps * o.seconds;
  const sw = 4.7 * qk * px * n, gpu = 0.17 * qk * px * n + 2, mins = s => s < 90 ? `about ${Math.max(1, Math.round(s))} s` : `about ${Math.round(s / 60)} min`;
  lines.push(`speed: ${mins(sw)} for this film on the software renderer (about ${(4.7 * qk * px).toFixed(1)} s a frame); with FILM_GPU=1 before the command (a graphics card) ${mins(gpu)}`);
  return lines.join('\n');
}
function skies() {
  return ['skies (node scripts/clouds.mjs make --out <folder> --sky <sky>):', ...Object.entries(SKIES).map(([k, v]) => `  ${k.padEnd(9)} ${v.line}\n            layer ${v.base}-${v.top} km, cover ${v.cover}, sun at ${String(Math.floor(v.hour)).padStart(2, '0')}:${String(Math.round(v.hour % 1 * 60)).padStart(2, '0')} unless --sun, wind ${v.wind[0]} km/h from ${v.wind[1]}`),
    'cameras (--camera):', ...Object.entries(CAMERAS).map(([k, v]) => `  ${k.padEnd(10)} ${v}`),
    'quality (--quality): draft (a third of the size, fast look), normal (half size), high (three quarters, more steps)',
    `--sun 15 or 15:30 is an hour at ${DEFAULT_PLACE.lat} N on ${DEFAULT_PLACE.date} (or at the --weather place and day); --sun 8deg or 8deg,250 is the height (and compass direction)`,
    `--wind 20,250 is 20 km/h at 10 m blowing from 250 degrees (WSW); clouds move ${ALOFT}x that, as wind aloft does`].join('\n');
}

async function selfTest() {
  let pass = 0, failed = 0; const ok = (name, c) => { if (c) pass++; else failed++; console.log((c ? 'ok   ' : 'FAIL ') + name) };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "clouds it's ")), cfgOf = h => JSON.parse(/\nconst CFG = (\{.*\});\n/.exec(h)[1]);
  let skipped = '';
  try {
    // (a) every sky writes a film page with the contract and no network
    for (const sky of Object.keys(SKIES)) {
      const o = path.join(dir, sky); make({ out: o, sky, seconds: '3', size: '160x90' });
      const h = fs.readFileSync(path.join(o, 'film.html'), 'utf8');
      ok(`${sky}: film.html keeps window.film = { seconds, ready, draw(t), params, set } with its sky and no network`, /window\.film = \{ seconds: CFG\.seconds, ready, draw, params: PARAMS\(\), set/.test(h) && cfgOf(h).sky === sky && cfgOf(h).look.base === SKIES[sky].base && !/https?:\/\//.test(h) && !/Date\.now|performance\.now|Math\.random/.test(h));
    }
    // (b) the same seed gives the same page; another seed changes only the seed
    const A = page(settings({ seed: 5 })), B = page(settings({ seed: 5 })), C = page(settings({ seed: 6 }));
    ok('the same settings give the same page; another seed changes only the seed', A === B && A !== C && JSON.stringify({ ...cfgOf(A), seed: 0 }) === JSON.stringify({ ...cfgOf(C), seed: 0 }));
    // (c) the sun: hours at the default place, degrees, refusals
    const noon = sunAt(DEFAULT_PLACE, 12), six = sunAt(DEFAULT_PLACE, 6.1), eve = sunAt(DEFAULT_PLACE, 17.9);
    ok('sun: at 40 N on the equinox noon is about 50 degrees up in the south, 6:06 and 17:54 sit near the horizon east and west', Math.abs(noon.elevation - 50) < 1.5 && Math.abs(noon.azimuth - 180) < 5 && Math.abs(six.elevation) < 3.5 && six.azimuth < 100 && Math.abs(eve.elevation) < 3.5 && eve.azimuth > 260);
    ok('sun: "15:30", "7.5", "8deg" and "8deg,120" read as hours and degrees', parseSun('15:30').hour === 15.5 && parseSun('7.5').hour === 7.5 && parseSun('8deg').elevation === 8 && parseSun('8deg,120').azimuth === 120);
    // (d) the weather file: cover, wind, sky and the true sun at the hour, blended between rows
    const wj = { place: 'Testville', lat: 51.5, lon: -0.12, date: '2026-06-21', timezone: 'Europe/London', sunrise: '04:43', sunset: '21:21', licence: 'Open-Meteo test',
      hours: [{ time: '14:00', cloud: 40, wind: 10, dir: 350, code: 2, weather: 'partly cloudy', rain: 0 }, { time: '15:00', cloud: 60, wind: 20, dir: 10, code: 2, weather: 'partly cloudy', rain: 0 },
        { time: '16:00', cloud: 100, wind: 30, dir: 200, code: 95, weather: 'thunderstorm', rain: 4 }] };
    const w = fromWeather(wj, 14.5), ws = fromWeather(wj, 16), lon = sunAt({ lat: 51.5, lon: -0.12, date: '2026-06-21', tz: 'Europe/London' }, 13);
    ok('weather: 14:30 blends cover 0.5 and wind 15 km/h from 0 degrees (the short way round), cumulus, sun high in the SW', Math.abs(w.cover - 0.5) < 1e-9 && w.wind[0] === 15 && w.wind[1] === 0 && w.sky === 'cumulus' && w.sun.elevation > 50 && w.sun.azimuth > 190 && w.sun.azimuth < 240);
    ok('weather: a thunderstorm code gives the storm sky; London on midsummer 13:00 BST is the solar noon, about 62 degrees up', ws.sky === 'storm' && Math.abs(lon.elevation - 62) < 1.5 && Math.abs(lon.azimuth - 180) < 8);
    ok('weather: codes map to skies (fog stratus, rain overcast, showers storm, clear clear)', skyForCode(45, 90) === 'stratus' && skyForCode(63, 90) === 'overcast' && skyForCode(81, 50) === 'storm' && skyForCode(0, 5) === 'clear' && skyForCode(1, 40) === 'cumulus');
    const wf = path.join(dir, 'w.json'); fs.writeFileSync(wf, JSON.stringify(wj));
    const out = make({ out: path.join(dir, 'wx'), weather: wf, hour: '15', size: '160x90', seconds: '2' }), wc = cfgOf(fs.readFileSync(path.join(dir, 'wx', 'film.html'), 'utf8'));
    ok('weather: make --weather --hour 15 takes cover 0.6, 20 km/h from 10 degrees and the Testville sun, and prints the licence', wc.cover === 0.6 && wc.wind.join() === '20,10' && wc.sun.lat === 51.5 && wc.sun.hour === 15 && /Testville/.test(out) && /Open-Meteo test/.test(out));
    const tl = cfgOf(page(settings({ camera: 'timelapse', sun: '17', seconds: 10 })));
    ok('timelapse: the page carries the true sun path for 20 minutes of sky (10 s at 120x), setting as it goes', tl.sunPath.length >= 3 && tl.sunPath[tl.sunPath.length - 1][0] < tl.sunPath[0][0]);
    // (e) alpha writes the two layer pages and the join command
    const ao = make({ out: path.join(dir, 'al'), alpha: true, size: '160x90', seconds: '2' });
    ok('--alpha writes cloudsonly.html and matte.html and prints the ProRes 4444 join', fs.existsSync(path.join(dir, 'al', 'matte.html')) && cfgOf(fs.readFileSync(path.join(dir, 'al', 'matte.html'), 'utf8')).layer === 'matte' && /alphamerge[\s\S]*prores_ks -profile:v 4444/.test(ao));
    // (f) refusals in one line
    const me = fileURLToPath(import.meta.url), one = (re, ...a) => { const q = spawnSync(process.execPath, [me, ...a], { encoding: 'utf8' }), t = (q.stdout + q.stderr).trim(); return q.status !== 0 && re.test(t) && !t.includes('\n') };
    const x = path.join(dir, 'x');
    ok('an unknown sky, camera or flag is refused in one line', one(/unknown sky/, 'make', '--out', x, '--sky', 'nimbus') && one(/unknown camera/, 'make', '--out', x, '--camera', 'drone') && one(/unknown flag --colour/, 'make', '--out', x, '--colour', 'red'));
    ok('a bad --cover, --sun, --wind, --size or --seed is refused in one line', one(/--cover/, 'make', '--out', x, '--cover', '2') && one(/--sun/, 'make', '--out', x, '--sun', 'noonish') && one(/--wind/, 'make', '--out', x, '--wind', 'fast') && one(/--size/, 'make', '--out', x, '--size', 'big') && one(/--seed/, 'make', '--out', x, '--seed', '1.5'));
    // the weather file's numbers are read with Number() and range-checked; junk rows are skipped; no rows or a bad date is refused
    const wTry = (wx, h = 12) => { try { return fromWeather(wx, h) } catch (e) { return e.message } }, base = { place: 'X', lat: 51.5, lon: -0.1, date: '2026-06-01', timezone: 'Europe/London' };
    const strw = wTry({ ...base, hours: [{ time: '12:00', cloud: '40', wind: '15', dir: '210' }, null, 'junk', [1], { time: 'noon' }] });
    ok('weather: "40" as text reads as 40 %, rows that are not objects or have no clock time are passed over', typeof strw === 'object' && strw.cover === 0.4 && strw.wind.join() === '15,210');
    ok('weather: cloud 4010, wind 1e9, dir 400, no rows, a bad date and lat "north" are each refused in one line',
      [[{ ...base, hours: [{ time: '12:00', cloud: 4010 }] }, /"cloud" must be a number from 0 to 100, not 4010/], [{ ...base, hours: [{ time: '12:00', wind: 1e9 }] }, /"wind" must be a number from 0 to 200/],
        [{ ...base, hours: [{ time: '12:00', dir: 400 }] }, /"dir" must be a number from 0 to 360/], [{ ...base, hours: [{ time: 'bad' }] }, /no hour in the file has a clock time/],
        [{ ...base, hours: [] }, /no hour in the file has a clock time/], [{ ...base, date: 'someday', hours: [{ time: '12:00' }] }, /"date" must be a day like 2026-06-21, not "someday"/],
        [{ ...base, lat: 'north', hours: [{ time: '12:00' }] }, /"lat" must be a latitude from -90 to 90/]].every(([wx, re]) => { const m = wTry(wx); return typeof m === 'string' && re.test(m) && !m.includes('\n') }));
    ok('--hour without --weather, --weather without --hour and a missing --out are refused in one line', one(/--hour goes with --weather/, 'make', '--out', x, '--hour', '9') && one(/--weather needs --hour/, 'make', '--out', x, '--weather', wf) && one(/--out/, 'make') && one(/--hour/, 'make', '--out', x, '--weather', wf, '--hour', '3'));
    // (g) in a real browser: seekable, seeded, moving, no banding steps, every sky draws
    const { findBrowser, open, fileUrl } = await import('./browser.mjs');
    if (!findBrowser()) skipped = 'browser check (no browser found)';
    else {
      const bp = path.join(dir, 'b'); make({ out: bp, sky: 'cumulus', seconds: '4', size: '192x108', quality: 'draft', camera: 'drift' });
      let b; try { b = await open(fileUrl(path.join(bp, 'film.html')), 192, 108) } catch (e) { b = null; ok(`the page opens in the browser that is here (${e.message.split('\n')[0].slice(0, 300)})`, false) } // a browser is here, so a page that does not open is a failure, never a skip
      if (b) try {
        const shot = async t => { await b.run(`Promise.resolve(film.draw(${t})).then(paint)`); return b.shot() };
        const s1 = await shot(2), m = await shot(3.5); await shot(0.2); const s2 = await shot(2);
        ok('browser: t = 2, then 3.5 and 0.2, then 2 again gives the same picture, and t = 3.5 differs', s1.equals(s2) && !s1.equals(m));
        // the same seed baked again gives the same frame; another seed another sky
        await b.run('Promise.resolve(film.set({ seed: 9 })).then(paint)'); const s9 = await shot(2);
        await b.run('Promise.resolve(film.set({ seed: 1 })).then(paint)'); const s1b = await shot(2);
        ok('browser: another seed gives another sky; the first seed baked again gives the same frame', !s9.equals(s1) && s1b.equals(s1));
        let all = true;
        for (const sky of Object.keys(SKIES)) { await b.run(`Promise.resolve(film.set(${JSON.stringify({ sky })})).then(paint)`); const px = await b.run('(()=>{const g=document.getElementById("c").getContext("webgl2"),p=new Uint8Array(4*192*108);g.readPixels(0,0,192,108,g.RGBA,g.UNSIGNED_BYTE,p);let s=0,lo=255,hi=0;for(let i=0;i<p.length;i+=4){const v=(p[i]+p[i+1]+p[i+2])/3;s+=v;lo=Math.min(lo,v);hi=Math.max(hi,v)}return [s/(p.length/4),lo,hi]})()'); if (!(px[0] > 15 && px[0] < 245 && px[2] - px[1] > 12)) { all = false; console.log(`      ${sky}: mean ${px[0].toFixed(0)}, range ${px[1].toFixed(0)}-${px[2].toFixed(0)}`) } }
        ok('browser: every sky draws a picture that is neither black, white nor flat', all && !b.errors.length);
        // the seam check: in the horizon frame no row in the lower three quarters jumps sharply in brightness from the next
        // (a hard bright line or a cut between sky and ground); the jump is measured on the mean of each row
        let seam = true;
        for (const sky of Object.keys(SKIES)) {
          await b.run(`Promise.resolve(film.set(${JSON.stringify({ sky, frame: 'horizon' })})).then(paint)`);
          const jump = await b.run('(()=>{const W=192,H=108,g=document.getElementById("c").getContext("webgl2"),p=new Uint8Array(4*W*H);g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,p);const r=[];for(let y=0;y<H;y++){let s=0;for(let x=0;x<W;x++){const i=4*(y*W+x);s+=(p[i]+p[i+1]+p[i+2])/3}r.push(s/W)}let m=0;for(let y=1;y<H*0.75;y++)m=Math.max(m,Math.abs(r[y]-r[y-1]));return m})()');
          if (!(jump < 9)) { seam = false; console.log(`      ${sky}: a row-to-row jump of ${jump.toFixed(1)} near the horizon`) }
        }
        await b.run("Promise.resolve(film.set({ sky: 'cumulus', frame: 'sky' })).then(paint)");
        ok('browser: no seam line at the horizon (no row-to-row jump of 9 or more in the lower three quarters, every sky)', seam && !b.errors.length);
        const params = JSON.parse(await b.run('JSON.stringify(film.params)'));
        // the terrace check: move where the ray march samples fall (half a step) and draw again; if the clouds' surfaces
        // depended on the step grid (stacked slices, terraces) the picture changes in bands; it must barely change
        let terr = true;
        for (const sky of ['cumulus', 'storm', 'sunset']) {
          const grab = '(()=>{const W=192,H=108,g=document.getElementById("c").getContext("webgl2"),p=new Uint8Array(4*W*H);g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,p);return Array.from(p)})()';
          await b.run(`Promise.resolve(film.set(${JSON.stringify({ sky, frame: 'sky', marchShift: 0 })})).then(paint)`); const a = await b.run(grab);
          await b.run(`Promise.resolve(film.set({ marchShift: 0.5 })).then(paint)`); const c2 = await b.run(grab);
          let diff = 0;
          for (let i = 0; i < a.length; i += 4) diff += Math.abs(a[i] + a[i + 1] + a[i + 2] - c2[i] - c2[i + 1] - c2[i + 2]) / 3;
          diff /= 192 * 108;
          const lim = sky === 'storm' ? 0.6 : 0.25; // measured: the stepped march gave 0.6 / 1.09 / 0.37, the wandering one 0.08 / 0.34 / 0.04
          if (!(diff < lim)) { terr = false; console.log(`      ${sky}: moving the march samples changes the picture by ${diff.toFixed(2)} levels on average`) }
        }
        await b.run("Promise.resolve(film.set({ sky: 'cumulus', marchShift: 0 })).then(paint)");
        ok('browser: no terraces (moving the ray march samples half a step changes cumulus and sunset by under 0.25 levels, storm under 0.6)', terr && !b.errors.length);
        ok('browser: film.params lists sky, cover, sun, wind and camera', ['sky', 'cover', 'sunElevation', 'sunAzimuth', 'windSpeed', 'camera'].every(n => params.some(p => p.name === n)) && !b.errors.length);
      } finally { await b.close() }
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
  if (failed) throw new Refuse(`clouds self-test: ${failed} failed, ${pass} passed${skipped ? '; skipped: ' + skipped : ''}`);
  return `clouds self-test: ${pass} passed${skipped ? '; skipped: ' + skipped : ''}`;
}

async function main(argv) {
  const cmd = argv[0];
  if (cmd === 'skies') return skies();
  if (cmd === 'make') return make(parse(argv.slice(1)));
  if (cmd === 'test') { if (argv.length > 1) fail(`test takes no flags, not "${argv[1]}"`); return selfTest() }
  fail('node scripts/clouds.mjs skies | make --out <folder> [--sky cumulus] [--cover 0.4] [--sun 15:30] [--wind 20,250] [--camera still] [--weather <file> --hour 15] [--alpha] | test');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try { console.log(await main(process.argv.slice(2))) }
  catch (e) { if (e instanceof Refuse || e?.sun) { console.error(String(e.message).replace(/\.$/, '')); process.exit(e.exit || 1) } throw e }
}
