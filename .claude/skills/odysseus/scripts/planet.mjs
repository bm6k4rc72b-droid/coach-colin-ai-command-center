#!/usr/bin/env node
// Procedural planets ready to film: a three.js film page with one planet that turns in place under a fixed sun,
// so render.mjs records it like any film and the MP4 loops with no seam. Free: no AI, no credits, no network.
//   node scripts/planet.mjs kinds
//        lists the kinds (one line each) with their default colours.
//   node scripts/planet.mjs make <kind> --out <folder> [--seed 1] [--seconds 10] [--size 1080x1920] [--turns 1]
//                                [--atmosphere yes|no] [--clouds yes|no] [--palette "#hex,..."]
//        writes <folder>/film.html (window.film = { seconds, ready, draw(t) }) and prints the render.mjs command.
//        Kinds: earth, desert, ice, lava, gas (a banded gas giant) and moon (grey, cratered, no water, no atmosphere).
//        The planet turns --turns whole times over --seconds; the camera and the sun stay still, and the clouds drift
//        on a closed circle in noise space, so the frame at t = seconds is frame 0. The same seed gives the same planet.
//        --palette: 2 to 5 colours, low ground to high ground (for gas: the band colours), spread over the layers.
//        three.js comes from the copy bundled at vendor/anidoodle/engine/vendor/three (read from disk, no CDN).
//        Interactive too: film.params lists seed, palette, turns, atmosphere and clouds (live) and the kind (set when
//        made); film.set({ name: value }) changes the live ones and draws the same t again, still a perfect loop.
//   node scripts/planet.mjs test        self-check (no network, no ffmpeg; the browser check runs if a browser starts, else skips)
// Built from: dgreenheck/threejs-procedural-planets (MIT), bundled at vendor/procedural-planets
// (its simplex and fractal terrain noise, layered height colours, bump-mapped lighting with shiny water, and the lit
// noise clouds of its atmosphere, redrawn here as a cloud shell; the craters, the gas bands and the rim are our own code).
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { threePath, findThree, THREE_MISSING } from './three-path.mjs';

class Refuse extends Error { constructor(m, exit = 1) { super(m); this.exit = exit } }
const fail = m => { throw new Refuse(m) };
const here = path.dirname(fileURLToPath(import.meta.url));
export const THREE_FILE = threePath();

// ---------- the loop: the only way time reaches the scene ----------
// f = (t / seconds) % 1, so t = seconds lands on exactly the same numbers as t = 0
export function loopState(t, seconds, turns) {
  const f = ((t / seconds) % 1 + 1) % 1, ph = 2 * Math.PI * f;
  return { angle: ph * turns, cs: [Math.cos(ph), Math.sin(ph)] };
}

// ---------- the kinds ----------
// terrain: the upstream noise settings (type 1 simplex, 2 fractal, 3 ridged fractal; 4 craters and 5 desert are ours; 0 = smooth ball;
// continents adds one broad low-frequency shape to type 2 so land gathers into continents)
// layers: where each of the 5 colours starts (height) and how softly it blends in
export const KINDS = {
  earth: {
    line: 'oceans, beaches, green land and bare peaks under white clouds (the upstream default planet)',
    palette: ['#1f6090', '#50c0a0', '#cebea4', '#6c8a52', '#6c6c6c'], water: true, atmosphere: true, clouds: true,
    terrain: { type: 2, amplitude: 1.19, sharpness: 2.6, offset: -0.016, period: 0.6, persistence: 0.484, lacunarity: 1.8, octaves: 8, continents: 0.3 },
    layers: { at: [0.071, 0.215, 0.372, 1.2], blend: [0.152, 0.152, 0.104, 0.168] },
    light: { ambient: 0.004, diffuse: 1, specular: 2, shininess: 10 }, air: '#86aee0', cloud: { colour: '#f4f4f2', cover: 0.12, opacity: 0.85 }, glow: 0, tilt: 0.41,
  },
  desert: {
    line: 'dune seas with crests running east to west, dark mesas cut by canyons, pale dry lake beds, a low warm sun',
    palette: ['#cbb595', '#b8743f', '#dba66b', '#5e3322', '#8a5636'], water: false, atmosphere: true, clouds: false,
    terrain: { type: 5, amplitude: 1, sharpness: 1, offset: 0, period: 0.9, persistence: 0.5, lacunarity: 2, octaves: 4 },
    layers: { at: [0.055, 0.15, 0.3, 0.47], blend: [0.025, 0.03, 0.05, 0.03] },
    light: { ambient: 0.004, diffuse: 1, specular: 0, shininess: 10, tint: [1, 0.88, 0.72] }, air: '#d9a878', cloud: { colour: '#e8d2b0', cover: 0.35, opacity: 0.5 }, glow: 0, tilt: 0.3,
    sun: [-1, 0.15, 0.3], // lower than the other kinds, so dunes and mesa walls throw long shading
  },
  ice: {
    line: 'frozen seas and ridged white ice sheets with blue-grey shadows, thin high clouds',
    palette: ['#8fa9ba', '#b9ced9', '#e4ecef', '#a9bccb', '#f6f9fa'], water: true, atmosphere: true, clouds: true,
    terrain: { type: 3, amplitude: 0.7, sharpness: 3.0, offset: -0.06, period: 0.8, persistence: 0.5, lacunarity: 2.0, octaves: 8 },
    layers: { at: [0.04, 0.14, 0.3, 0.5], blend: [0.04, 0.06, 0.08, 0.1] },
    light: { ambient: 0.006, diffuse: 1, specular: 0.6, shininess: 24 }, air: '#bcd6e6', cloud: { colour: '#f4f8fa', cover: 0.2, opacity: 0.55 }, glow: 0, tilt: 0.5,
  },
  lava: {
    line: 'black basalt cracked by glowing lava seas that light themselves on the night side (--clouds yes adds dark ash)',
    palette: ['#ff8a2a', '#b8360f', '#231a17', '#352820', '#54453d'], water: false, atmosphere: true, clouds: false,
    terrain: { type: 2, amplitude: 1.0, sharpness: 2.0, offset: -0.02, period: 0.5, persistence: 0.5, lacunarity: 1.9, octaves: 8 },
    layers: { at: [0.03, 0.07, 0.3, 0.8], blend: [0.02, 0.025, 0.1, 0.15] },
    light: { ambient: 0.004, diffuse: 1, specular: 0, shininess: 10 }, air: '#b8603c', cloud: { colour: '#4a403b', cover: 0.25, opacity: 0.7 }, glow: 1.2, tilt: 0.2,
  },
  gas: {
    line: 'a banded gas giant: turbulent cream, tan and rust belts with one oval storm, no surface',
    palette: ['#5e3f2c', '#9b6b49', '#c99f74', '#e7d6b8', '#a7836a'], water: false, atmosphere: true, clouds: false,
    terrain: { type: 0, amplitude: 0, sharpness: 1, offset: 0, period: 0.6, persistence: 0.5, lacunarity: 2, octaves: 5 },
    layers: { at: [0, 0, 0, 0], blend: [0, 0, 0, 0] }, bands: 9,
    light: { ambient: 0.004, diffuse: 1.05, specular: 0, shininess: 10 }, air: '#e3cfae', cloud: { colour: '#ffffff', cover: 1, opacity: 0 }, glow: 0, tilt: 0.12,
  },
  moon: {
    line: 'a grey cratered moon: bowls with raised rims on dusty plains, no water, no atmosphere',
    palette: ['#3f3f3e', '#5f5e5b', '#82807b', '#a3a19b', '#c6c4bd'], water: false, atmosphere: false, clouds: false,
    terrain: { type: 4, amplitude: 0.6, sharpness: 1, offset: 0, period: 0.5, persistence: 0.5, lacunarity: 2.0, octaves: 6 },
    layers: { at: [0.16, 0.24, 0.31, 0.38], blend: [0.05, 0.05, 0.05, 0.05] },
    light: { ambient: 0.002, diffuse: 1.1, specular: 0, shininess: 10 }, air: '#ffffff', cloud: { colour: '#ffffff', cover: 1, opacity: 0 }, glow: 0, tilt: 0.1,
  },
};

// ---------- colours ----------
const hex = s => { const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(s).trim()); if (!m) return null; let h = m[1]; if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255) };
const lin = v => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); // the shaders light in linear colour
// 2 to 5 colours -> linear colours spread over the 5 layers in the order given (2 colours become a 5-step blend), or a
// one-line reason. Shared with the page, which runs it again when film.set changes the palette.
const spread = list => {
  if (list.length < 2 || list.length > 5) return 'palette: give 2 to 5 colours like "#1f6090,#cebea4,#6c8a52", low ground first';
  const cols = []; for (const s of list) { const c = hex(s); if (!c) return `palette: "${String(s).trim()}" is not a colour; use #rrggbb`; cols.push(c) }
  const five = [0, 1, 2, 3, 4].map(i => { const x = i / 4 * (cols.length - 1), a = Math.floor(x), b = Math.min(cols.length - 1, a + 1), k = x - a; return cols[a].map((v, j) => v + (cols[b][j] - v) * k) });
  return { five: five.map(c => c.map(v => +lin(v).toFixed(5))), raw: cols.map(c => c.map(v => +lin(v).toFixed(5))), hexes: list.map(s => String(s).trim().toLowerCase()) };
};
export function parsePalette(p, kind) {
  const r = spread(p ? String(p).split(',') : KINDS[kind].palette);
  return typeof r === 'string' ? fail(r) : r;
}
// the seed moves the noise: a deterministic point far from the origin (simplex repeats every 289)
const seedVec = seed => { const rnd = mulberry(seed * 7919 + 13); return [rnd() * 120 - 60, rnd() * 120 - 60, rnd() * 120 - 60].map(v => +v.toFixed(5)) };

// ---------- live settings: what film.set may change without making the page again ----------
// state: { seed, seedOffset, palette, colours, pal, turns, atmosphere, clouds }; returns a new state or throws one line.
// The page runs this same function, so a setting means the same thing in Node and in the browser.
export function applyParams(state, o) {
  const s = { ...state };
  for (const [k, v] of Object.entries(o || {})) {
    if (k === 'seed') { const n = +v; if (!Number.isInteger(n)) throw Error('seed must be a whole number'); s.seed = n; s.seedOffset = seedVec(n) }
    else if (k === 'palette') { const r = spread(Array.isArray(v) ? v : String(v).split(',')); if (typeof r === 'string') throw Error(r); s.palette = r.hexes; s.colours = r.five; s.pal = r.raw }
    else if (k === 'turns') { const n = +v; if (!Number.isInteger(n) || n < 1) throw Error('turns must be a whole number, 1 or more, so the loop closes'); s.turns = n }
    else if (k === 'atmosphere' || k === 'clouds') s[k] = v === true || /^(yes|true|1)$/i.test(String(v));
    else if (k === 'kind') throw Error('kind is set when the page is made: node scripts/planet.mjs make <kind>');
    else throw Error(`unknown setting "${k}"; the settings are seed, palette, turns, atmosphere, clouds`);
  }
  return s;
}
export function params(kind, state) {
  return [
    { name: 'kind', label: 'Kind (set when made)', type: 'choice', options: Object.keys(KINDS), value: kind, live: false },
    { name: 'seed', label: 'Seed', type: 'number', min: 1, max: 9999, step: 1, value: state.seed, live: true },
    { name: 'palette', label: 'Colours, low ground to high (2 to 5)', type: 'text', value: state.palette.join(','), live: true },
    { name: 'turns', label: 'Turns per loop', type: 'number', min: 1, max: 8, step: 1, value: state.turns, live: true },
    { name: 'atmosphere', label: 'Air rim', type: 'bool', value: state.atmosphere, live: true },
    { name: 'clouds', label: 'Clouds', type: 'bool', value: state.clouds, live: true },
  ];
}

// ---------- the shaders ----------
// the noise block of vendor/procedural-planets/index.html (simplex3 by Ian McEwan, Ashima Arts; fractal3; terrainHeight),
// with a seed offset, a hash and a crater field added (type 4)
const NOISE = `
const float PI = 3.14159265;
uniform vec3 seedOffset;
uniform float continents;
vec4 permute(vec4 x){return mod(((x*34.0)+1.0)*x, 289.0);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159 - 0.85373472095314 * r;}
float simplex3(vec3 v) {
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + 1.0 * C.xxx;
  vec3 x2 = x0 - i2 + 2.0 * C.xxx;
  vec3 x3 = x0 - 1. + 3.0 * C.xxx;
  i = mod(i, 289.0);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 1.0/7.0;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}
float fractal3(vec3 v, float sharpness, float period, float persistence, float lacunarity, int octaves) {
  float n = 0.0, a = 1.0, max_amp = 0.0, P = period;
  for (int i = 0; i < 12; i++) {
    if (i >= octaves) break;
    n += a * simplex3(v / P);
    a *= persistence;
    max_amp += a;
    P /= lacunarity;
  }
  return n / max_amp;
}
vec3 hash33(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
// bowls with raised rims: about half the cells of a 3D grid hold one crater of their own size
float craters(vec3 v, float freq) {
  vec3 p = v * freq, c = floor(p);
  float h = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 cell = c + vec3(float(x), float(y), float(z)), r = hash33(cell);
    if (r.y > 0.5) continue;
    vec3 ctr = cell + 0.5 + 0.35 * (hash33(cell + 17.0) - 0.5);
    float d = length(p - ctr) / (0.16 + 0.3 * r.x);
    h += (d < 1.0 ? d * d - 1.0 : 0.0) + 0.3 * exp(-(d - 1.0) * (d - 1.0) * 14.0);
  }
  return h;
}
// a desert world: dune seas whose crests run east to west (ridged noise squeezed along the latitude, gently warped),
// dark mesas cut by canyons (ridged lines of warped noise), and pale dry lake beds in the lowest basins
// how much of a dry lake bed is here (0..1, soft edges); v already carries the seed offset
float desertLake(vec3 v) { return smoothstep(-0.5, -0.72, fractal3(v, 1.0, 0.9, 0.5, 2.0, 4)); }
// a faint polygon crack net for the salt flats: 1 on a crack between cells, 0 inside one
float saltCracks(vec3 p) {
  vec3 i = floor(p), f = fract(p); float d1 = 9.0, d2 = 9.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(float(x), float(y), float(z)), r = g + hash33(i + g) - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
  }
  return 1.0 - smoothstep(0.0, 0.06, sqrt(d2) - sqrt(d1));
}
float desertHeight(vec3 v) {
  float base = fractal3(v, 1.0, 0.9, 0.5, 2.0, 4);
  vec3 w = v + 0.06 * vec3(simplex3(v * 1.5 + 3.0), simplex3(v * 1.5 + 7.0), simplex3(v * 1.5 + 11.0));
  float dune = pow(1.0 - abs(simplex3(vec3(w.x * 2.5, w.y * 20.0, w.z * 2.5))), 1.6);
  vec3 c = v + 0.2 * vec3(simplex3(v * 2.0 + 1.0), simplex3(v * 2.0 + 2.0), simplex3(v * 2.0 + 4.0));
  float plateau = smoothstep(0.2, 0.26, base);
  // a few big canyons, one scale, with steep walls; the mesa tops stay nearly flat
  float canyon = smoothstep(0.87, 0.94, 1.0 - abs(simplex3(c * 1.7 + 5.0)));
  float h = mix(0.1 + 0.07 * dune, 0.52 + 0.012 * fractal3(v * 3.0, 1.0, 0.5, 0.5, 2.0, 3), plateau);
  h -= canyon * plateau * 0.36;
  // dry lakes: the dunes die away into a dead-flat floor at the level of the dune troughs (no step, so no bevel)
  return mix(h, 0.1, desertLake(v));
}
float terrainHeight(int type, vec3 v, float amplitude, float sharpness, float offset, float period, float persistence, float lacunarity, int octaves) {
  float h = 0.0;
  v += seedOffset;
  if (type == 1) {
    h = amplitude * simplex3(v / period);
  } else if (type == 2) {
    // continents > 0 adds one broad, low-frequency shape first, so land gathers into continents before the detail
    h = amplitude * (fractal3(v, sharpness, period, persistence, lacunarity, octaves) + continents * simplex3(v * 0.8 + 19.0));
    h = amplitude * pow(max(0.0, (h + 1.0) / 2.0), sharpness);
  } else if (type == 3) {
    h = fractal3(v, sharpness, period, persistence, lacunarity, octaves);
    h = amplitude * pow(max(0.0, 1.0 - abs(h)), sharpness);
  } else if (type == 4) {
    float f = fractal3(v, sharpness, period, persistence, lacunarity, octaves);
    h = amplitude * (0.5 + 0.12 * f + 0.2 * craters(v, 2.6) + 0.09 * craters(v + 7.0, 7.0) + 0.04 * craters(v + 3.0, 18.0));
  } else if (type == 5) {
    h = amplitude * desertHeight(v);
  }
  return max(0.0, h + offset);
}
`;
const TERRAIN_UNIFORMS = `
uniform int type;
uniform float radius, amplitude, sharpness, offset, period, persistence, lacunarity, relief;
uniform int octaves;
uniform vec3 sunDir, camPos;
`;
const PLANET_VERT = TERRAIN_UNIFORMS + `
varying vec3 fragPosition;
void main() {
  float h = terrainHeight(type, position, amplitude, sharpness, offset, period, persistence, lacunarity, octaves);
  // relief < 1: the silhouette gets a third of the height (full upstream height reads as lumps on the rim);
  // the shading still uses all of it through the bump normal
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position * (radius + relief * h), 1.0);
  fragPosition = position;
}
`;
// the upstream planet fragment shader: 5 height layers, bump mapping from two nearby heights, diffuse + specular on
// the water. Changes: the sun and the camera come in the planet's own space (the planet turns, the sun does not),
// the tangents are worked out per pixel (no seam at the poles), lava layers glow by themselves, colour leaves as sRGB.
const PLANET_FRAG = TERRAIN_UNIFORMS + `
uniform vec3 color1, color2, color3, color4, color5;
uniform float transition2, transition3, transition4, transition5, blend12, blend23, blend34, blend45;
uniform float bumpStrength, bumpOffset, ambientIntensity, diffuseIntensity, specularIntensity, shininess, glow;
uniform vec3 sunTint;
varying vec3 fragPosition;
void main() {
  vec3 n0 = normalize(fragPosition);
  vec3 T = normalize(cross(abs(n0.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), n0)), B = cross(n0, T);
  float h = terrainHeight(type, n0, amplitude, sharpness, offset, period, persistence, lacunarity, octaves);
  vec3 dx = bumpOffset * T, dy = bumpOffset * B;
  float h_dx = terrainHeight(type, n0 + dx, amplitude, sharpness, offset, period, persistence, lacunarity, octaves);
  float h_dy = terrainHeight(type, n0 + dy, amplitude, sharpness, offset, period, persistence, lacunarity, octaves);
  vec3 pos = n0 * (radius + h), pos_dx = (n0 + dx) * (radius + h_dx), pos_dy = (n0 + dy) * (radius + h_dy);
  vec3 N = normalize(mix(n0, normalize(cross(pos_dx - pos, pos_dy - pos)), bumpStrength));
  vec3 L = normalize(sunDir), V = normalize(camPos - pos), R = reflect(-L, N);
  float diffuse = diffuseIntensity * max(0.0, dot(N, L));
  float specularFalloff = clamp((transition3 - h) / transition3, 0.0, 1.0) * smoothstep(0.0, 0.15, dot(n0, L));
  float specular = specularFalloff * specularIntensity * pow(max(0.0, dot(V, R)), shininess);
  vec3 light = ambientIntensity + (diffuse + specular) * sunTint;
  vec3 c = mix(color1, color2, smoothstep(transition2 - blend12, transition2 + blend12, h));
  c = mix(c, color3, smoothstep(transition3 - blend23, transition3 + blend23, h));
  c = mix(c, color4, smoothstep(transition4 - blend34, transition4 + blend34, h));
  c = mix(c, color5, smoothstep(transition5 - blend45, transition5 + blend45, h));
  // desert: the dry lake beds take colour 1 as a salt flat, with a faint crack net that only shows up close
  if (type == 5) c = mix(c, color1 * (1.0 - 0.07 * saltCracks((n0 + seedOffset) * 120.0)), desertLake(n0 + seedOffset));
  float hot = glow * (1.0 - smoothstep(transition3 - blend23, transition3 + blend23, h));
  gl_FragColor = vec4(pow(clamp(light * c + hot * c, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}
`;
// a gas giant: latitude bands warped by stretched fractal noise, fine streaks, one oval storm, darker towards the rim
const GAS_FRAG = TERRAIN_UNIFORMS + `
uniform vec3 pal[5];
uniform float np, bands, ambientIntensity, diffuseIntensity;
varying vec3 fragPosition;
vec3 ramp(float x) { x = clamp(x, 0.0, 1.0) * (np - 1.0); vec3 c = pal[0]; for (int i = 1; i < 5; i++) { if (float(i) < np) c = mix(c, pal[i], smoothstep(0.0, 1.0, clamp(x - float(i - 1), 0.0, 1.0))); } return c; }
void main() {
  vec3 n0 = normalize(fragPosition), q = n0 + seedOffset;
  float t = n0.y + 0.045 * fractal3(vec3(q.x * 1.3, q.y * 7.0, q.z * 1.3), 1.0, 0.6, 0.5, 2.0, 5)
                 + 0.012 * fractal3(vec3(q.x * 3.0, q.y * 16.0, q.z * 3.0) + 11.0, 1.0, 0.45, 0.5, 2.0, 4);
  float b = 0.5 + 0.5 * sin(t * bands * PI + 1.4 * sin(t * 4.3 + seedOffset.x));
  b = clamp(b + 0.035 * fractal3(vec3(q.x * 2.2, q.y * 24.0, q.z * 2.2), 1.0, 0.5, 0.5, 2.0, 3), 0.0, 1.0);
  vec3 c = ramp(b);
  float lat0 = -0.33, lon0 = seedOffset.y;
  float dlon = mod(atan(n0.z, n0.x) - lon0 + PI, 2.0 * PI) - PI, dlat = asin(clamp(n0.y, -1.0, 1.0)) - lat0;
  float e = length(vec2(dlon * cos(lat0) * 0.5, dlat)) / 0.09;
  float swirl = 0.5 + 0.5 * sin(e * 9.0 + atan(dlat, dlon * 0.5) * 2.0);
  // a pale core with a rust rim, so it reads against both light and dark belts
  vec3 rust = pal[0] * vec3(1.9, 1.25, 0.95);
  c = mix(c, mix(ramp(0.95), rust, 0.35 * swirl + 0.6 * smoothstep(0.35, 0.85, e)), 1.0 - smoothstep(0.8, 1.0, e));
  c *= 1.0 - 0.18 * smoothstep(0.9, 1.0, e) * (1.0 - smoothstep(1.0, 1.3, e));
  vec3 L = normalize(sunDir), V = normalize(camPos - n0 * radius);
  float light = ambientIntensity + diffuseIntensity * max(0.0, dot(n0, L));
  c *= light * (0.72 + 0.28 * max(0.0, dot(n0, V)));
  gl_FragColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}
`;
const SHELL_VERT = `
uniform float shellR;
varying vec3 fragPosition;
void main() { fragPosition = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position * shellR, 1.0); }
`;
// the upstream atmosphere: lit noise clouds (alpha from simplex noise, light from the sun side). Here a shell, not
// sprites, and the noise moves on a closed circle (loopCS = cos, sin of the loop phase) so the clouds loop too
const CLOUD_FRAG = `
uniform vec3 sunDir, cloudColor;
uniform vec2 loopCS;
uniform float cover, cloudOpacity;
varying vec3 fragPosition;
void main() {
  vec3 n0 = normalize(fragPosition);
  vec3 q = vec3(n0.x, n0.y * 2.2, n0.z) + seedOffset * 1.7 + 0.28 * vec3(loopCS.x, loopCS.y, 0.0);
  // big weather systems, broken up by finer noise so the edges fray instead of ending as flat blobs
  float n = fractal3(q, 1.0, 0.6, 0.5, 2.0, 4) + 0.45 * fractal3(q * 3.1 + 5.0, 1.0, 0.35, 0.55, 2.1, 5);
  float a = smoothstep(cover, cover + 0.45, n) * cloudOpacity;
  float lit = smoothstep(-0.12, 0.35, dot(n0, normalize(sunDir)));
  gl_FragColor = vec4(pow(cloudColor * (0.005 + 0.995 * lit), vec3(1.0 / 2.2)), a);
}
`;
// a thin rim of air: brightest at the planet's edge, fading out over the shell, only on the sun side (additive)
const AIR_FRAG = `
uniform vec3 sunDir, camPos, airColor;
uniform float planetR, shellR, strength;
varying vec3 fragPosition;
void main() {
  vec3 p = normalize(fragPosition) * shellR, d = normalize(p - camPos);
  float b = length(cross(camPos, d)), x = (b - planetR) / (shellR - planetR);
  float halo = x > 0.0 ? pow(1.0 - clamp(x, 0.0, 1.0), 2.5) : pow(clamp(b / planetR, 0.0, 1.0), 10.0);
  float sun = smoothstep(-0.3, 0.6, dot(normalize(p), normalize(sunDir)));
  gl_FragColor = vec4(airColor * halo * sun * strength, 1.0);
}
`;

// ---------- the page ----------
const SUN = [-1, 0.35, 0.42]; // towards the sun: upper left, a little in front, so a band of night shows on the right
const r5 = v => +(+v).toFixed(5);
export function page(kind, { seconds = 10, w = 1080, h = 1920, seed = 1, turns = 1, atmosphere, clouds, palette, three = THREE_FILE } = {}) {
  const K = KINDS[kind]; if (!K) fail(`unknown kind "${kind}"; the kinds are ${Object.keys(KINDS).join(', ')}`);
  const pal = parsePalette(palette, kind), air = hex(K.air), cc = hex(K.cloud.colour);
  // the live state (film.set changes it) and the fixed look of the kind
  const state = { seed, seedOffset: seedVec(seed), palette: pal.hexes, colours: pal.five, pal: pal.raw, turns, atmosphere: atmosphere ?? K.atmosphere, clouds: clouds ?? K.clouds };
  const cfg = {
    kind, kinds: Object.keys(KINDS), seconds, w, h, ...state, gas: kind === 'gas',
    terrain: K.terrain, layers: K.layers, light: K.light, glow: K.glow, tilt: K.tilt, bands: K.bands || 0,
    air: air.map(r5), cloud: { colour: cc.map(v => r5(lin(v))), cover: K.cloud.cover, opacity: K.cloud.opacity }, sun: K.sun || SUN,
  };
  const src = pathToFileURL(three).href;
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>planet ${kind}</title>
<style>html,body{margin:0;background:#04060a;overflow:hidden}canvas{display:block}</style></head><body>
<canvas id="c" width="${w}" height="${h}" style="width:${w}px;height:${h}px"></canvas>
<!-- planet ${kind}, palette ${pal.hexes.join(',')}, seed ${seed}, ${turns} turn${turns === 1 ? '' : 's'} in ${seconds} s: frame 0 = the frame at t = seconds.
     Shaders from dgreenheck/threejs-procedural-planets (MIT), bundled in Odysseus at vendor/procedural-planets. -->
<script id="noise" type="x-shader/x-vertex">${NOISE}</script>
<script id="planet-vert" type="x-shader/x-vertex">${PLANET_VERT}</script>
<script id="planet-frag" type="x-shader/x-fragment">${cfg.gas ? GAS_FRAG : PLANET_FRAG}</script>
<script id="shell-vert" type="x-shader/x-vertex">${SHELL_VERT}</script>
<script id="cloud-frag" type="x-shader/x-fragment">${CLOUD_FRAG}</script>
<script id="air-frag" type="x-shader/x-fragment">${AIR_FRAG}</script>
<script type="module">
import * as THREE from '${src}';
const CFG = ${JSON.stringify(cfg)};
const loopState = ${loopState.toString()};
const mulberry = ${mulberry.toString()};
const hex = ${hex.toString()}, lin = ${lin.toString()}, spread = ${spread.toString()}, seedVec = ${seedVec.toString()};
const KINDS = Object.fromEntries(CFG.kinds.map(k => [k, 1]));
const applyParams = ${applyParams.toString()};
const params = ${params.toString()};
const $ = id => document.getElementById(id).textContent, noise = $('noise'), withNoise = s => noise + s;
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(CFG.w, CFG.h, false); renderer.setClearColor(0x04060a, 1);
renderer.debug.onShaderError = (gl, prog, vs, fs) => { throw Error('shader: ' + (gl.getShaderInfoLog(fs) || gl.getShaderInfoLog(vs) || gl.getProgramInfoLog(prog) || 'did not compile').slice(0, 400)) };
const scene = new THREE.Scene(), R = 20, V3 = a => new THREE.Vector3(a[0], a[1], a[2]);
const camera = new THREE.PerspectiveCamera(30, CFG.w / CFG.h, 1, 2000);
// the planet and its air fill about 78% of the short side of the frame
camera.position.set(0, 0, (R * 1.06) / (0.78 * Math.tan(15 * Math.PI / 180) * Math.min(1, CFG.w / CFG.h)));
const sunWorld = V3(CFG.sun).normalize(), sunDir = { value: new THREE.Vector3() }, camPos = { value: new THREE.Vector3() }, seedOffset = { value: V3(CFG.seedOffset) };
const t = CFG.terrain, ly = CFG.layers, li = CFG.light;
const U = {
  type: { value: t.type }, radius: { value: R }, relief: { value: 0.35 }, amplitude: { value: t.amplitude }, sharpness: { value: t.sharpness }, offset: { value: t.offset },
  period: { value: t.period }, persistence: { value: t.persistence }, lacunarity: { value: t.lacunarity }, octaves: { value: t.octaves },
  continents: { value: t.continents || 0 }, sunTint: { value: V3(li.tint || [1, 1, 1]) },
  sunDir, camPos, seedOffset, bumpStrength: { value: 1 }, bumpOffset: { value: 0.001 }, glow: { value: CFG.glow },
  ambientIntensity: { value: li.ambient }, diffuseIntensity: { value: li.diffuse }, specularIntensity: { value: li.specular }, shininess: { value: li.shininess },
  color1: { value: V3(CFG.colours[0]) }, color2: { value: V3(CFG.colours[1]) }, color3: { value: V3(CFG.colours[2]) }, color4: { value: V3(CFG.colours[3]) }, color5: { value: V3(CFG.colours[4]) },
  transition2: { value: ly.at[0] }, transition3: { value: ly.at[1] || 1e-3 }, transition4: { value: ly.at[2] }, transition5: { value: ly.at[3] },
  blend12: { value: ly.blend[0] }, blend23: { value: ly.blend[1] }, blend34: { value: ly.blend[2] }, blend45: { value: ly.blend[3] },
  pal: { value: new Float32Array([0, 1, 2, 3, 4].flatMap(i => CFG.pal[Math.min(i, CFG.pal.length - 1)])) }, np: { value: CFG.pal.length }, bands: { value: CFG.bands },
};
const tilt = new THREE.Group(), spin = new THREE.Group(); tilt.rotation.set(0.18, 0, CFG.tilt); tilt.add(spin); scene.add(tilt);
spin.add(new THREE.Mesh(new THREE.SphereGeometry(1, 192, 192), new THREE.ShaderMaterial({ uniforms: U, vertexShader: withNoise($('planet-vert')), fragmentShader: withNoise($('planet-frag')) })));
const cloudMesh = spin.add(new THREE.Mesh(new THREE.SphereGeometry(1, 128, 128), new THREE.ShaderMaterial({
  uniforms: { shellR: { value: R + t.amplitude * 0.2 + 0.1 }, sunDir, seedOffset, loopCS: { value: new THREE.Vector2(1, 0) }, cloudColor: { value: V3(CFG.cloud.colour) }, cover: { value: CFG.cloud.cover }, cloudOpacity: { value: CFG.cloud.opacity } },
  vertexShader: $('shell-vert'), fragmentShader: withNoise($('cloud-frag')), transparent: true, depthWrite: false }))).children[1];
const airMesh = spin.add(new THREE.Mesh(new THREE.SphereGeometry(1, 128, 128), new THREE.ShaderMaterial({
  uniforms: { shellR: { value: R * 1.045 + t.amplitude * 0.3 }, planetR: { value: R }, sunDir, camPos, airColor: { value: V3(CFG.air) }, strength: { value: 0.55 } },
  vertexShader: $('shell-vert'), fragmentShader: $('air-frag'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))).children[2];
// a few faint stars, fixed in place (the same seed puts them in the same spots)
const stars = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: Math.max(1, CFG.h / 1100), sizeAttenuation: false, vertexColors: true })); scene.add(stars);
const starsFor = seed => { const rnd = mulberry(seed * 31 + 7), pos = [], col = [];
  for (let i = 0; i < 700; i++) { const z = rnd() * 2 - 1, a = rnd() * 2 * Math.PI, s = Math.sqrt(1 - z * z), b = 0.12 + 0.5 * Math.pow(rnd(), 3); pos.push(s * Math.cos(a) * 900, s * Math.sin(a) * 900, -Math.abs(z) * 900 - 200); col.push(b, b, b * 1.04) }
  stars.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); stars.geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)) };
// the live state reaches the scene here (made once at load, again after every film.set)
let state = { seed: CFG.seed, seedOffset: CFG.seedOffset, palette: CFG.palette, colours: CFG.colours, pal: CFG.pal, turns: CFG.turns, atmosphere: CFG.atmosphere, clouds: CFG.clouds };
const apply = () => {
  seedOffset.value.set(...state.seedOffset); starsFor(state.seed);
  state.colours.forEach((c, i) => U['color' + (i + 1)].value.set(c[0], c[1], c[2]));
  U.pal.value = new Float32Array([0, 1, 2, 3, 4].flatMap(i => state.pal[Math.min(i, state.pal.length - 1)])); U.np.value = state.pal.length;
  cloudMesh.visible = !!state.clouds; airMesh.visible = !!state.atmosphere };
apply();
const inv = new THREE.Matrix4(), loopCS = cloudMesh.material.uniforms.loopCS;
window.film = { seconds: ${seconds}, ready: Promise.resolve(), t: 0, draw(t) {
  this.t = t; const s = loopState(t, CFG.seconds, state.turns);
  spin.rotation.y = s.angle; scene.updateMatrixWorld(true); inv.copy(spin.matrixWorld).invert();
  sunDir.value.copy(sunWorld).transformDirection(inv); camPos.value.copy(camera.position).applyMatrix4(inv);
  loopCS.value.set(s.cs[0], s.cs[1]);
  renderer.render(scene, camera) },
  // the settings a viewer may change (the shared player, kit.mjs, reads these); set() changes the live ones and draws the same t again
  params: params(CFG.kind, state),
  set(o) { state = applyParams(state, o); apply(); this.params = params(CFG.kind, state); return this.draw(this.t) } };
window.film.draw(0);
</script></body></html>`;
  return { html, pal, cfg, state };
}
export function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

// ---------- commands ----------
const size = (s, d) => { const m = /^(\d+)x(\d+)$/.exec(s || d); if (!m || +m[1] < 16 || +m[2] < 16) fail(`--size must look like ${d}`); return [+m[1], +m[2]] };
const yesno = (v, name) => v === undefined ? undefined : /^(yes|true|1)$/i.test(v) ? true : /^(no|false|0)$/i.test(v) ? false : fail(`--${name} must be yes or no`);
function parse(argv) {
  const flags = {}, pos = [];
  for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) { const v = argv[i + 1]; if (v === undefined || v.startsWith('--')) fail(`${a} needs a value`); flags[a.slice(2)] = v; i++ } else pos.push(a) }
  return { flags, pos };
}
const posix = p => p.replace(/\\/g, '/');

function make(kind, f) {
  if (!kind) fail('which kind? node scripts/planet.mjs make <kind> --out <folder>; see: node scripts/planet.mjs kinds');
  if (!KINDS[kind]) fail(`unknown kind "${kind}"; the kinds are ${Object.keys(KINDS).join(', ')}`);
  if (!f.out) fail('--out <folder> is needed');
  const seconds = +(f.seconds || 10); if (!(seconds > 0)) fail('--seconds must be a number above 0');
  const turns = +(f.turns || 1); if (!Number.isInteger(turns) || turns < 1) fail('--turns must be a whole number, 1 or more, so the loop closes');
  const seed = +(f.seed || 1); if (!Number.isInteger(seed)) fail('--seed must be a whole number');
  const [w, h] = size(f.size, '1080x1920');
  if (!findThree()) fail(THREE_MISSING);
  const { html, pal, cfg } = page(kind, { seconds, w, h, seed, turns, palette: f.palette, atmosphere: yesno(f.atmosphere, 'atmosphere'), clouds: yesno(f.clouds, 'clouds') });
  fs.mkdirSync(f.out, { recursive: true }); const file = path.join(f.out, 'film.html'); fs.writeFileSync(file, html);
  const scripts = posix(path.relative(process.cwd(), here) || '.');
  return [`wrote ${file} (${kind}, ${w}x${h}, ${turns} turn${turns === 1 ? '' : 's'} in ${seconds} s, seed ${seed}, palette ${pal.hexes.join(',')}, atmosphere ${cfg.atmosphere ? 'yes' : 'no'}, clouds ${cfg.clouds ? 'yes' : 'no'})`,
    `make the MP4: node ${scripts}/render.mjs "${posix(file)}" "${posix(path.join(f.out, 'planet.mp4'))}" --shape ${w}x${h} --fps 30`,
    'the last frame leads straight back into the first, so the MP4 can repeat with no seam (FILM_GPU=1 renders much faster on a GPU)',
    'three.js is read from the skill folder on disk: if the skill folder moves, make the page again'].join('\n');
}

async function selfTest() {
  let pass = 0, failed = 0; const ok = (name, c) => { if (c) pass++; else failed++; console.log((c ? 'ok   ' : 'FAIL ') + name) };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'planet-'));
  try {
    // (a) every kind writes a film page with the contract, its shaders and the bundled three.js
    for (const kind of Object.keys(KINDS)) {
      const o = path.join(dir, kind); make(kind, { out: o, seconds: '4', size: '128x128', seed: '2' });
      const h = fs.readFileSync(path.join(o, 'film.html'), 'utf8'), m = /from '(file:[^']+)'/.exec(h);
      ok(`${kind}: film.html keeps window.film = { seconds, ready, draw(t) } and its shaders`, /window\.film = \{ seconds: 4, ready/.test(h) && /draw\(t\)/.test(h) && /terrainHeight/.test(h) && h.includes(kind === 'gas' ? 'bands * PI' : 'bumpStrength'));
      ok(`${kind}: three.js comes from the bundled copy on disk, nothing from the network`, m && fs.existsSync(fileURLToPath(m[1])) && !/https?:\/\//.test(h));
    }
    ok('moon: no water, no atmosphere, no clouds', !KINDS.moon.water && !KINDS.moon.atmosphere && !KINDS.moon.clouds && KINDS.moon.terrain.offset >= 0);
    // (b) the loop is closed: whole turns at t = 0 and t = seconds give the same numbers, and it moves in between
    for (const [s, n] of [[1, 1], [4, 1], [10, 2], [12.5, 3]]) { const a = loopState(0, s, n), b = loopState(s, s, n), m = loopState(s * 0.37, s, n); ok(`loop closes at ${s} s with ${n} turn(s), and moves between`, a.angle === b.angle && a.cs.every((v, i) => v === b.cs[i]) && Math.abs(a.angle - m.angle) > 0.1) }
    // (c) the same seed gives the same planet, another seed another one
    ok('the same seed gives the same page, another seed a different one', page('earth', { seed: 5 }).html === page('earth', { seed: 5 }).html && page('earth', { seed: 5 }).html !== page('earth', { seed: 6 }).html);
    // (d) refusals in one line
    const me = fileURLToPath(import.meta.url), one = (re, ...a) => { const q = spawnSync(process.execPath, [me, ...a], { encoding: 'utf8' }), t = (q.stdout + q.stderr).trim(); return q.status !== 0 && re.test(t) && !t.includes('\n') };
    ok('a bad kind is refused in one line', one(/unknown kind/, 'make', 'plasma', '--out', path.join(dir, 'x')));
    ok('a malformed palette is refused in one line', one(/palette/, 'make', 'earth', '--out', path.join(dir, 'x'), '--palette', 'red,#zz0000'));
    ok('a palette of one colour is refused in one line', one(/palette/, 'make', 'earth', '--out', path.join(dir, 'x'), '--palette', '#123456'));
    // (e) the interactive contract: film.params lists valid settings, and every live one changes the state
    const st0 = page('earth', { seed: 2 }).state, ps = params('earth', st0), TYPES = ['number', 'choice', 'color', 'bool', 'text'];
    const changed = p => ({ seed: p.value + 1, palette: '#101418,#5a7a52,#e8e0cc', turns: p.value + 1, atmosphere: !p.value, clouds: !p.value })[p.name];
    ok('film.params: 3 to 6 settings, each with a name, label, type, value and live flag', ps.length >= 3 && ps.length <= 6 && ps.every(p => p.name && p.label && TYPES.includes(p.type) && p.value !== undefined && typeof p.live === 'boolean' && (p.type !== 'number' || (p.min < p.max && p.step > 0 && p.value >= p.min && p.value <= p.max)) && (p.type !== 'choice' || p.options.includes(p.value))) && ps.some(p => !p.live && /set when made/.test(p.label)));
    ok('film.set: every live setting changes the state, and a made-only one is refused', ps.filter(p => p.live).every(p => JSON.stringify(applyParams(st0, { [p.name]: changed(p) })) !== JSON.stringify(st0)) && (() => { try { applyParams(st0, { kind: 'moon' }); return false } catch { return true } })());
    ok('film.params and film.set are on the page', /params: params\(CFG\.kind, state\)/.test(page('earth').html) && /set\(o\) \{/.test(page('earth').html));
    // (f) in a real browser if one starts: frame 0 and frame end are the same picture, the middle is not
    const { findBrowser, open, fileUrl } = await import('./browser.mjs');
    if (!findBrowser()) console.log('skip  browser check (no browser found)');
    else for (const kind of Object.keys(KINDS)) {
      let b; try { b = await open(fileUrl(path.join(dir, kind, 'film.html')), 128, 128) } catch (e) { if (/shader/.test(e.message)) { ok(`${kind}: the shaders compile (${e.message.slice(0, 200)})`, false); continue } console.log(`skip  browser check for ${kind} (${e.message.split('\n')[0].slice(0, 120)})`); continue }
      try {
        const shot = async t => { await b.run(`Promise.resolve(film.draw(${t})).then(paint)`); return b.shot() };
        const a = await shot(0), m = await shot(1.5), e = await shot(4);
        ok(`${kind}: rendered frame 0 equals the frame at t = seconds, and t = 1.5 differs`, a.equals(e) && !a.equals(m) && !b.errors.length);
        if (kind === 'earth') { // each live setting changes the picture at the same t
          let before = await shot(1.5); const live = (await b.run('film.params')).filter(p => p.live), moved = [];
          for (const p of live) { await b.run(`Promise.resolve(film.set(${JSON.stringify({ [p.name]: changed(p) })})).then(paint)`); const now = await b.shot(); if (!now.equals(before)) moved.push(p.name); before = now }
          ok(`earth: film.set redraws for every live setting (${moved.join(', ')})`, live.length >= 4 && moved.length === live.length && !b.errors.length);
        }
      } finally { await b.close() }
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
  if (failed) throw new Refuse(`planet self-test: ${failed} failed, ${pass} passed`);
  return `planet self-test: ${pass} passed`;
}

function kinds() {
  return ['kinds (node scripts/planet.mjs make <kind> --out <folder>):',
    ...Object.entries(KINDS).map(([k, v]) => `  ${k.padEnd(7)} ${v.line}\n          colours ${v.palette.join(',')}; atmosphere ${v.atmosphere ? 'yes' : 'no'}, clouds ${v.clouds ? 'yes' : 'no'}`)].join('\n');
}

async function main(argv) {
  const cmd = argv[0], { flags: f, pos } = parse(argv.slice(1));
  if (cmd === 'kinds') return kinds();
  if (cmd === 'make') return make(pos[0], f);
  if (cmd === 'test') return selfTest();
  fail('node scripts/planet.mjs kinds | make <kind> --out <folder> | test');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try { console.log(await main(process.argv.slice(2))) }
  catch (e) { if (e instanceof Refuse) { console.error(String(e.message).replace(/\.$/, '')); process.exit(e.exit) } throw e }
}
