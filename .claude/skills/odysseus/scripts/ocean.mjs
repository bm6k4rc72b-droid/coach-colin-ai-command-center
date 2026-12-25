#!/usr/bin/env node
// A filmable ocean: a real spectral FFT sea (JONSWAP + TMA spectrum, 3 cascades, foam, caustics, underwater view) on a
// film page, so render.mjs records it like any film. Free: no AI, no credits, no network.
//   node scripts/ocean.mjs seas
//        lists the sea presets (one line each), the times of day and the camera presets.
//   node scripts/ocean.mjs make --out <folder> [--seconds 10] [--size 1920x1080] [--sea calm|choppy|storm|swell]
//                               [--camera above|surface|under|"x,y,z>lookx,looky,lookz"] [--time-of-day noon|golden|dusk|night]
//                               [--seed 1] [--loop yes] [--ui no] [--fft 512] [--supersample 1.5]
//        writes <folder>/film.html (window.film = { seconds, ready, draw(t) }): a patched copy of the bundled page, and
//        prints the render.mjs command. Every patch must match the bundled page exactly once, or make stops.
//        Seekable: the waves are h(k,t) = h0(k)e^{iwt} + conj(h0(-k))e^{-iwt}, a closed form in t, so draw(t) jumps
//        straight to any t (no wall clock). The foam, which upstream builds up frame by frame, is replayed from a
//        cleared buffer over a fixed warm-up before t (steps of 0.2 s over 2.5 decay times, at most 6 s), so a frame
//        depends only on t. --seed seeds the spectrum's random phases (the page's own PCG hash).
//        --loop yes: every wave frequency is rounded to a whole multiple of 2*pi/seconds (Tessendorf's repeat
//        period; none is rounded to 0), the foam drift and the shore-wave phase go round closed circles, and t is
//        read modulo seconds, so the frame at t = seconds is frame 0 and the MP4 repeats with no seam. Waves slower
//        than one cycle per loop are sped up to it: keep --seconds well above the sea's peak period (make warns).
//        --ui no hides the control panel (the boot screen, HUD and touch pads are always hidden on the film page).
//        Interactive too: window.film.params lists the live settings (sea, wind, time of day, camera, camera height,
//        seed) and window.film.set({ name: value }) changes them in the page and draws the current t again.
//        --fft (128, 256, 512, 1024) and --supersample (1 to 2) trade detail for speed.
//   node scripts/ocean.mjs test        self-check (no network, no ffmpeg; the browser check runs if a browser starts, else skips)
// three.js comes from the copy bundled at vendor/anidoodle/engine/vendor/three (r170; the page asked a CDN for r180,
// and uses nothing r170 lacks), read from disk through the page's import map.
// Built from: squall01337/abyssal-ocean (MIT), bundled at vendor/abyssal-ocean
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
export const OCEAN_FILE = path.join(here, '..', 'vendor', 'abyssal-ocean', 'index.html');
const G = 9.81;

// ---------- the seas: the page's own spectrum and water parameters ----------
// windSpeed m/s, fetch km, depth m (TMA shallow-water factor), swell 0..1, spread (directionality) 0..1
export const SEAS = {
  calm: { line: 'light wind over a short fetch in 30 m of water: small, glassy waves, little foam', camH: 2.2,
    P: { windSpeed: 4.5, windDir: 38, fetch: 80, depth: 30, swell: 0.9, spread: 0.7, amplitude: 1.0, choppiness: 0.9, foamThreshold: 0.62, foamStrength: 1.05, foamDecay: 0.42, foamAmount: 0.3, turbidity: 2.2, clarity: 1.6, absorbR: 0.30, absorbG: 0.055, absorbB: 0.030, scatter: '#12707d' } },
  choppy: { line: 'a fresh breeze: steep short waves and scattered whitecaps', camH: 3,
    P: { windSpeed: 13, windDir: 38, fetch: 260, depth: 420, swell: 0.55, spread: 0.7, amplitude: 1.0, choppiness: 1.45, foamThreshold: 0.62, foamStrength: 1.3, foamDecay: 0.38, foamAmount: 1.0, turbidity: 3.0, clarity: 1.0, scatter: '#0f5f6b' } },
  // look (ocean.mjs additions, not upstream): overcast [r,g,b,amount] replaces the clear sky with a low grey deck,
  // sunMul dims the hidden sun, glitter all but removes its sparkles, streak lays foam in lines along the wind, crest keeps whitecaps on the crests, mist hazes the crests
  storm: { line: 'a gale over a long fetch in deep water: big steep swells under a low overcast sky, foam streaking along the wind and breaking on the crests', camH: 4, aboveH: 20, exposure: 0.85, bloom: 0.15,
    look: { overcast: [0.36, 0.39, 0.39, 1], sunMul: 0.3, glitter: 0.05, streak: 1, crest: 1, mist: 1 },
    P: { windSpeed: 26, windDir: 38, fetch: 900, depth: 2000, swell: 0.6, spread: 0.85, amplitude: 2.2, choppiness: 1.7, foamThreshold: 0.62, foamStrength: 1.4, foamDecay: 0.3, foamAmount: 0.8, turbidity: 8.0, clarity: 0.5, absorbR: 0.45, absorbG: 0.09, absorbB: 0.08, scatter: '#3d6e5c' } },
  swell: { line: 'long, regular swell from a far storm under a light local wind: smooth rolling hills, almost no foam', camH: 3.5,
    P: { windSpeed: 6, windDir: 38, fetch: 900, depth: 3000, swell: 1.0, spread: 0.95, amplitude: 1.4, choppiness: 0.85, foamThreshold: 0.62, foamStrength: 1.0, foamDecay: 0.42, foamAmount: 0.35, turbidity: 2.4, clarity: 1.3, scatter: '#0f6b78' } },
};
// ---------- the times of day: the page's Preetham sun and sky ----------
export const TIMES = {
  noon: { line: 'high sun, blue sky, bright water', P: { sunElev: 62, sunAzim: 150, rayleigh: 1.9, mie: 0.0075, sunPower: 2.6, skyGain: 1.0, exposure: 0.95, bloom: 0.35 } },
  golden: { line: 'low warm sun and a glitter path (the page\'s Golden hour)', P: { sunElev: 5.5, sunAzim: 118, rayleigh: 2.4, mie: 0.0075, sunPower: 2.6, skyGain: 1.0, exposure: 1.1, bloom: 0.4 } },
  dusk: { line: 'the sun on the horizon, a red sky, dark water', P: { sunElev: 0.6, sunAzim: 105, rayleigh: 3.0, mie: 0.0075, sunPower: 2.2, skyGain: 1.4, exposure: 1.6, bloom: 0.6 } },
  night: { line: 'moonlight: the sky model with the sun dimmed to a moon, so dark water and one silver glitter path', P: { sunElev: 28, sunAzim: 150, rayleigh: 1.9, mie: 0.0075, sunPower: 0.09, skyGain: 0.012, exposure: 1.6, bloom: 0.7, glitter: 1.6 } },
};
// ---------- the cameras: open sea far from the page's island (above, surface), or on its reef (under) ----------
export const CAMERAS = {
  above: 'about 45 m up (20 m in a storm, so the swells still stand up), looking down at the open sea with the horizon near the top',
  surface: 'just above the waves (higher for rougher seas), looking along the sea toward the sun',
  under: '7 m down on the island\'s reef, looking out over the sand and caustics, with the surface overhead',
};
export function cameraFor(name, sea, time) {
  const m = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)>(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(String(name).replace(/\s+/g, ''));
  if (m) { const v = m.slice(1).map(Number); return { pos: v.slice(0, 3), look: v.slice(3) } }
  // facing the sun, turned 40 degrees off it so the glitter path sits off centre and the low sun does not flood the frame
  const az = (TIMES[time].P.sunAzim - 40) * Math.PI / 180, d = [Math.cos(az), Math.sin(az)], B = [2600, -600];
  const r = v => Math.round(v * 100) / 100;
  if (name === 'above') { const h = SEAS[sea].aboveH || 45; return { pos: [B[0], h, B[1]], look: [r(B[0] + d[0] * h * 4.4), 0, r(B[1] + d[1] * h * 4.4)] } }
  if (name === 'surface') { const h = SEAS[sea].camH; return { pos: [B[0], h, B[1]], look: [r(B[0] + d[0] * 300), r(h * 0.5), r(B[1] + d[1] * 300)] } }
  // under: in 30 m of water off the reef, looking up toward the sun (10 degrees off it) so the light shafts come down at the viewer
  if (name === 'under') { const u = (TIMES[time].P.sunAzim - 10) * Math.PI / 180; return { pos: [640, -6, 300], look: [r(640 + Math.cos(u) * 100), 30, r(300 + Math.sin(u) * 100)] } }
  return null;
}

export const UNDER = { clarity: 0.6, bloom: 0.0, exposure: 0.9 };

// ---------- the loop: the only way time reaches the scene ----------
// w0 = 2*pi/T; every dispersion frequency becomes a whole multiple of it (at least 1), so e^{iwT} = 1 for every wave
export const loopW0 = T => 2 * Math.PI / T;
export const loopFreq = (w, T) => Math.max(1, Math.round(w / loopW0(T))) * loopW0(T);
export const dispersion = (k, depth) => Math.sqrt(G * k * Math.tanh(Math.min(k * depth, 20)));
// in a loop, t is read modulo T, so t = T lands on exactly the numbers of t = 0
export const wrap = (t, T) => T ? ((t % T) + T) % T : t;
// the foam noise drifts 0.05 m/s: in a loop on a closed circle in noise space, else in a straight line (upstream)
export function foamDrift(t, T) { if (!T) return [t * 0.04, -t * 0.03]; const r = 0.05 * T / (2 * Math.PI), ph = 2 * Math.PI * t / T; return [r * Math.cos(ph), r * Math.sin(ph)] }
// the shoreline waves' phase runs at 1.7 rad/s upstream; in a loop at the nearest whole number of turns per loop
export const shoreRate = T => T ? loopFreq(1.7, T) : 1.7;
// JONSWAP peak frequency (the page's own formula): to warn when a loop is too short for the sea
export const peakPeriod = P => 2 * Math.PI / (22 * Math.pow(G * G / (Math.max(P.windSpeed, 0.6) * Math.max(P.fetch * 1000, 100)), 1 / 3));

// ---------- the page ----------
export function settings({ sea = 'calm', time = 'golden', camera = 'surface', seconds = 10, w = 1920, h = 1080, seed = 1, loop = false, ui = true, fft = 512, supersample = 1.5 } = {}) {
  const cam = cameraFor(camera, sea, time), P = { ...mixP(sea, time, camera, SEAS, TIMES, UNDER), scale: supersample, timeScale: 1 };
  const T = loop ? seconds : 0;
  return { sea, time, camera, seconds, w, h, seed, loop, ui, n: fft, cam, P,
    w0: T ? loopW0(T) : 0, shoreW: shoreRate(T), warmup: Math.min(6, 2.5 / P.foamDecay), foamStep: 0.2,
    presets: { seas: SEAS, times: TIMES, under: UNDER } };
}
// the page's parameters for a sea, a time and a camera; the film page runs this same function when a viewer changes them
export function mixP(sea, time, camera, seas, times, under) {
  // the page's own defaults first, so a key one preset sets never sticks when a viewer switches to another
  const S = seas[sea], Tm = times[time], P = { absorbR: 0.34, absorbG: 0.085, absorbB: 0.048, glitter: 1, ...S.P, ...Tm.P };
  P.exposure = Tm.P.exposure * (S.exposure || 1); P.bloom = Tm.P.bloom * (S.bloom ?? 1);
  const L = S.look || {};
  P.overcast = L.overcast || [0, 0, 0, 0]; P.sunPower *= L.sunMul ?? 1; P.glitter *= L.glitter ?? 1; P.streak = L.streak || 0; P.crest = L.crest || 0; P.mist = L.mist || 0;
  // under water upstream blooms the unfogged frame and adds it after its fog, so the far surface washes out white:
  // the under camera has no bloom and slightly murkier water (denser fog, 1/clarity)
  if (camera === 'under') Object.assign(P, under);
  return P;
}
// the look additions: an overcast sky and wind-streaked crest foam for the storm, light shafts, a depth gradient,
// drifting particles and soft foam for the under camera. All of it reads t only through the waves, the foam drift and uTime,
// so seeking and the loop hold. GLSL inside the page's own template strings: no backticks, no dollar-brace
const LOOK_PATCHES = [
  ['sky: the overcast uniform and a small noise', 'uniform float uSkyGain;\nconst float RAY_ZENITH = 8.4e3;',
    `uniform float uSkyGain;
uniform vec4  uOvercast;
float ovHash(vec2 p){ p = fract(p*vec2(127.31, 311.73)); p += dot(p, p + 34.17); return fract(p.x*p.y); }
float ovNoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0 - 2.0*f);
  return mix(mix(ovHash(i), ovHash(i + vec2(1,0)), u.x), mix(ovHash(i + vec2(0,1)), ovHash(i + vec2(1,1)), u.x), u.y); }
const float RAY_ZENITH = 8.4e3;`],
  ['sky: a low overcast deck mixed over the clear sky (CIE overcast: the zenith about 3x the horizon, a darker cloud base)',
    '  return min(((Lin + L0)*0.04 + vec3(0.0, 0.0003, 0.00075))*uSkyGain, vec3(600.0));\n}',
    `  vec3 Lc = min(((Lin + L0)*0.04 + vec3(0.0, 0.0003, 0.00075))*uSkyGain, vec3(600.0));
  if (uOvercast.w > 0.0){
    float y = max(dir.y, 0.0);
    vec2 cp = dir.xz/(y + 0.12)*0.8;
    float cl = ovNoise(cp)*0.55 + ovNoise(cp*2.7 + 3.1)*0.30 + ovNoise(cp*7.3 + 9.7)*0.15;
    vec3 oc = uOvercast.rgb*(1.0 + 2.0*y)/3.0*(1.0 + (cl - 0.5)*1.1*sat(y*6.0));
    Lc = mix(Lc, oc, uOvercast.w);
  }
  return Lc;
}`],
  ['sky: the overcast value', 'uSunE:{value:SUN.E}, uMieG:{value:P.mieG}, uSkyGain:{value:P.skyGain}', 'uSunE:{value:SUN.E}, uMieG:{value:P.mieG}, uSkyGain:{value:P.skyGain}, uOvercast:{value:FILM_OVC}'],
  ['storm foam: streaks along the wind, whitecaps on the crests, faded far off so the distance does not go white',
    '  foam = sat(foam*uFoamAmount*(0.45 + 1.05*fn));',
    `  if (uStreak.z > 0.0){
    vec2 wd = uStreak.xy, q = vec2(dot(vW.xz, wd), dot(vW.xz, vec2(-wd.y, wd.x)));
    float sk = fbm(vec2(q.x*0.07, q.y*0.5) + uFoamDrift*vec2(1.0, 0.15), 4);
    float patchy = smoothstep(0.32, 0.68, fbm(vW.xz*0.012 + 5.3, 3));
    float streak = smoothstep(0.52, 0.76, sk)*(0.4 + 0.6*fbm(q*vec2(0.25, 1.6), 3))*patchy;
    float crest = mix(1.0, sat(vDisp.y*0.32 + 0.25)*1.7, uStreak.w);
    float base = foam*uFoamAmount;
    foam = sat(base*(0.30 + 1.5*fn)*crest + streak*sat(base*2.5 + 0.12)*uStreak.z*0.4);
    foam *= 1.0 - 0.95*smoothstep(150.0, 900.0, dist);
  } else foam = sat(foam*uFoamAmount*(0.45 + 1.05*fn));`],
  ['storm spray: a soft haze blown off the highest, foamiest crests only', '  col = mix(col, foamLit, foam);\n',
    `  col = mix(col, foamLit, foam);
  if (uMist > 0.0){
    float sp = fbm(vW.xz*0.32 + uFoamDrift*6.0, 3);
    float spray = uMist*smoothstep(1.0, 4.0, vDisp.y)*smoothstep(0.38, 0.75, sp)*sat(foam*2.0 + 0.15)*(1.0 - smoothstep(300.0, 2000.0, dist));
    col = mix(col, foamLit*0.8, spray*0.5);
  }
`],
  ['seen from below: the light through Snell\'s window fades out toward the critical angle (Fresnel) instead of a hard edge',
    '    if (dot(rr, rr) < 1e-6) uc = inScat*0.85 + behind*0.15;\n    else                    uc = skyRough(normalize(rr), rough*0.5)*0.92 + inScat*0.10;',
    `    vec3 tir = inScat*0.85 + behind*0.15;
    if (dot(rr, rr) < 1e-6) uc = tir;
    else uc = mix(tir, skyRough(normalize(rr), rough*0.5)*0.92 + inScat*0.10, smoothstep(0.661, 0.84, dot(V, Nb)));`],
  ['foam seen from below: a thin translucent lit layer, not a white cut-out', '    uc = mix(uc, foamLit*0.8, foam*0.6);',
    `    float fb = smoothstep(0.05, 1.0, foam);
    uc = mix(uc, uc*0.6 + inScat*1.4, fb*0.55);`],
  ['under water: the shaft, gradient and particle uniforms and helpers', 'uniform vec3 uUWColor;\n',
    `uniform vec3 uUWColor;
uniform mat4 uGRInv;
uniform vec3 uGRCam, uGRFwd, uGRSunC, uGRAbs;
uniform vec3 uGRSunU;
uniform vec2 uGRDrift;
uniform vec4 uGRLook;
float grHash(vec2 p){ p = fract(p*vec2(233.34, 851.73)); p += dot(p, p + 23.45); return fract(p.x*p.y); }
float grNoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0 - 2.0*f);
  return mix(mix(grHash(i), grHash(i + vec2(1,0)), u.x), mix(grHash(i + vec2(0,1)), grHash(i + vec2(1,1)), u.x), u.y); }
`],
  ['under water: depth-graded fog, light shafts from the surface, drifting particles',
    '    float f = 1.0 - exp(-d*uUWDensity);\n    col = mix(col, uUWColor, sat(f));\n  }',
    `    vec4 wq = uGRInv*vec4(vUv*2.0 - 1.0, 1.0, 1.0);
    vec3 rd = normalize(wq.xyz/wq.w - uGRCam);
    float dist = min(d/max(dot(rd, uGRFwd), 0.05), 2000.0);
    float up = sat(rd.y*0.5 + 0.5);
    vec3 fogC = uUWColor*mix(0.12, 2.4, pow(up, 1.6))*exp(-uGRAbs*max(-uGRCam.y, 0.0)*0.4);
    float f = 1.0 - exp(-dist*uUWDensity);
    col = mix(col, fogC, sat(f));
    // light shafts: streaks radiating from the refracted sun, as perspective draws parallel shafts; their pattern
    // is noise around the sun's axis that drifts and flickers (on the closed drift circle in a loop)
    vec3 sU = uGRSunU, b1 = normalize(cross(sU, abs(sU.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), b2 = cross(sU, b1);
    vec3 pr = rd - sU*dot(rd, sU);
    vec2 ang = vec2(dot(pr, b1), dot(pr, b2))/max(length(pr), 1e-4);
    float n1 = grNoise(ang*9.0 + uGRDrift*0.35), n2 = grNoise(ang*23.0 - uGRDrift*0.6 + 4.7);
    float shaft = pow(sat(n1*0.75 + n2*0.45 - 0.25), 2.2);
    float toward = smoothstep(-0.2, 0.9, dot(rd, sU));
    float column = 1.0 - exp(-min(dist, 120.0)*0.035);
    col += shaft*toward*column*(fogC*5.0 + uGRSunC*uUWColor*1.5)*uGRLook.x;
    vec2 asp = vec2(uTexel.y/uTexel.x, 1.0);
    float snow = 0.0;
    for (int k = 0; k < 3; k++){
      float fk = float(k), sc = 22.0 + fk*20.0;
      vec2 g = vUv*asp*sc + uGRDrift*(1.0 - 0.25*fk) + fk*7.31;
      vec2 ci = floor(g), fr = fract(g);
      float r = grHash(ci + fk*13.1);
      vec2 pp = vec2(grHash(ci + 3.7), grHash(ci + 8.1))*0.7 + 0.15;
      float sz = 0.06 + 0.045*(2.0 - fk);
      snow += step(0.78, r)*smoothstep(sz, sz*0.2, length(fr - pp))*(0.4 + 0.6*grHash(ci + 5.5))*(1.0 - 0.3*fk);
    }
    col += snow*(fogC*2.5 + uGRSunC*uUWColor*1.2 + 0.01)*uGRLook.y;
  }`],
  ['under water: their values', 'uUWColor:{value:new THREE.Vector3(0.02,0.14,0.18)},',
    'uUWColor:{value:new THREE.Vector3(0.02,0.14,0.18)},\n  uGRInv:{value:new THREE.Matrix4()}, uGRCam:{value:new THREE.Vector3()}, uGRFwd:{value:new THREE.Vector3(0,0,-1)},\n  uGRSunC:{value:SUN.color}, uGRAbs:{value:FILM_ABS}, uGRDrift:{value:new THREE.Vector2()}, uGRSunU:{value:new THREE.Vector3(0,1,0)},\n  uGRLook:{value:new THREE.Vector4(1,1,0,0)},'],
];
// [what it changes, the exact text in the bundled page, its replacement]; each must be found exactly once
const PATCHES = cfg => [
  ['three.js from the bundled copy on disk', 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js', pathToFileURL(cfg.three).href],
  ['film CSS: no boot screen, HUD or pads; --ui no hides the panel', '</style>\n</head>', `  /* ocean.mjs film page */\n  #boot,#hud,#pads{display:none!important}\n${cfg.ui ? '' : '  #panel,#tools-show{display:none!important}\n'}</style>\n</head>`],
  ['the settings from ocean.mjs', 'const QS = new URLSearchParams(location.search);', `const QS = new URLSearchParams(location.search);\nconst CFG = ${JSON.stringify({ ...cfg, three: undefined })};\nconst FILM_ABS = new THREE.Vector3(), FILM_OVC = new THREE.Vector4();`],
  ['desktop path always (no phone guess)', "const IS_PHONE = matchMedia('(pointer: coarse)').matches || innerWidth <= 820;", 'const IS_PHONE = false;'],
  ['FFT size from --fft', "const N       = [128,256,512,1024].includes(+QS.get('n')) ? +QS.get('n') : (IS_PHONE ? 256 : 512);", 'const N       = CFG.n;'],
  ['the frame size is the film size', 'function viewSize(){\n', 'function viewSize(){\n  return { w: CFG.w, h: CFG.h };\n'],
  ['keep the frame for the screenshot; stop on a shader error', "powerPreference:'high-performance', stencil:false });", "powerPreference:'high-performance', stencil:false, preserveDrawingBuffer:true });\nrenderer.debug.onShaderError = (g, prog) => { throw new Error('ocean shader failed to compile: ' + g.getProgramInfoLog(prog)); };"],
  ['sea and time-of-day parameters', "  scale: IS_PHONE ? 1.0 : 1.5, wire: false, showFoam: true\n};", "  scale: IS_PHONE ? 1.0 : 1.5, wire: false, showFoam: true\n};\nObject.assign(P, CFG.P);"],
  ['--seed seeds the random phases', 'uAmp:{value:1}, uWindDir:{value:new THREE.Vector2(1,0)}, uSeed:{value:1337}', 'uAmp:{value:1}, uWindDir:{value:new THREE.Vector2(1,0)}, uSeed:{value:CFG.seed}'],
  ['loop: a uniform for the repeat frequency', 'uniform float uN, uL, uTime, uDepth;', 'uniform float uN, uL, uTime, uDepth, uW0;'],
  ['loop: frequencies to whole multiples of 2pi/seconds', '  float w  = sqrt(9.81*kl*tanh(min(kl*uDepth, 20.0)));\n  float c  = cos(w*uTime)', '  float w  = sqrt(9.81*kl*tanh(min(kl*uDepth, 20.0)));\n  if (uW0 > 0.0) w = max(1.0, floor(w/uW0 + 0.5))*uW0;\n  float c  = cos(w*uTime)'],
  ['loop: the repeat frequency value', '{ uH0:{value:null}, uN:{value:N}, uL:{value:1}, uTime:{value:0}, uDepth:{value:1} }', '{ uH0:{value:null}, uN:{value:N}, uL:{value:1}, uTime:{value:0}, uDepth:{value:1}, uW0:{value:CFG.w0} }'],
  ['foam drift and shore phase as uniforms', 'uniform vec2 uResolution;', 'uniform vec2 uResolution;\nuniform vec2 uFoamDrift;\nuniform float uShorePhase;\nuniform vec4 uStreak;\nuniform float uMist;'],
  ['foam drift', 'fbm(vW.xz*0.85 + vec2(uTime*0.04, -uTime*0.03), 4)', 'fbm(vW.xz*0.85 + uFoamDrift, 4)'],
  ['shore phase', 'sin(wd*2.7 - uTime*1.7 + ', 'sin(wd*2.7 - uShorePhase + '],
  ['their values', 'uFogDensity:{value:0.000085}, uGlitter:{value:1.0}', 'uFogDensity:{value:0.000085}, uGlitter:{value:1.0},\n  uFoamDrift:{value:new THREE.Vector2()}, uShorePhase:{value:0}, uStreak:{value:new THREE.Vector4()}, uMist:{value:0}'],
  ...LOOK_PATCHES,
  ['one frame at a time, at time t, no wall clock', 'function loop(now){\n  requestAnimationFrame(loop);\n  const dt = Math.min(0.05, Math.max(0.0005, (now - last)/1000));\n  last = now;\n  simTime += dt*P.timeScale;\n\n  updateCamera(dt);\n  syncUniforms(simTime);\n\n  /* ---- ocean simulation ---- */\n  simulate(simTime, dt);',
    'function loop(simTime){\n  const dt = CFG.foamStep;\n  syncUniforms(simTime);\n  filmUniforms(simTime);\n\n  /* ---- ocean simulation: the foam is replayed from a fixed warm-up before t (ocean.mjs) ---- */\n  filmFoam(simTime);'],
  // upstream lights the seabed with the full sun at any depth; sunlight loses red first on its way down
  ['seabed: sunlight absorbed on its way down', "  if (vW.y < 0.0){\n    float depth = -vW.y;\n    float c = causticTerm(vW);", "  if (vW.y < 0.0){\n    float depth = -vW.y;\n    col *= exp(-uSunAbs*depth/max(uSunDir.y, 0.2));\n    float c = causticTerm(vW);"],
  ['seabed: the absorption uniform', 'uniform float uL1, uL2, uCaustics, uTime, uFogDensity;', 'uniform float uL1, uL2, uCaustics, uTime, uFogDensity;\nuniform vec3 uSunAbs;'],
  ['seabed: its value (the water\'s own absorption)', "uCaustics:{value:1.0}, uTime:{value:0}, uFogDensity:{value:0.000085}", "uCaustics:{value:1.0}, uTime:{value:0}, uFogDensity:{value:0.000085}, uSunAbs:{value:FILM_ABS}"],
  ['the film contract instead of the animation loop', "step('compiling shaders…');\nrequestAnimationFrame(loop);", FILM_TAIL],
];
const FILM_TAIL = `step('compiling shaders…');
/* ══ ocean.mjs: the film contract ══════════════════════════════════════ */
const FILM_T = CFG.loop ? CFG.seconds : 0;
function filmWrap(t){ return FILM_T ? ((t % FILM_T) + FILM_T) % FILM_T : t; }
function filmUniforms(t){
  if (FILM_T){ const ph = 2*Math.PI*t/FILM_T, r = 0.05*FILM_T/(2*Math.PI); oceanU.uFoamDrift.value.set(r*Math.cos(ph), r*Math.sin(ph)); }
  else oceanU.uFoamDrift.value.set(t*0.04, -t*0.03);
  oceanU.uShorePhase.value = CFG.shoreW*t;
  finalPass.u.uTime.value = t;              // film grain; t is already wrapped in a loop
  FILM_ABS.copy(oceanU.uAbsorb.value);      // the seabed's sunlight loses what the water absorbs
  // the look: overcast deck brightness follows the daylight; streaks follow the wind; shafts need the camera's rays
  const oc = P.overcast || [0,0,0,0], day = P.skyGain*Math.min(1, 0.1 + 1.6*Math.max(0, Math.sin(P.sunElev*Math.PI/180)));
  FILM_OVC.set(oc[0]*day, oc[1]*day, oc[2]*day, oc[3]);
  const wa = P.windDir*Math.PI/180;
  oceanU.uStreak.value.set(Math.cos(wa), Math.sin(wa), P.streak || 0, P.crest || 0); oceanU.uMist.value = P.mist || 0;
  const g = finalPass.u; camera.updateMatrixWorld(true);
  g.uGRInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
  g.uGRCam.value.copy(camera.position); camera.getWorldDirection(g.uGRFwd.value);
  g.uGRDrift.value.copy(oceanU.uFoamDrift.value).multiplyScalar(8);   // particles drift 0.4 m/s, on the same closed circle in a loop
  // the sun as seen from under water: bent toward the vertical by refraction
  const se = P.sunElev*Math.PI/180, sa = P.sunAzim*Math.PI/180, zr = Math.asin(Math.cos(se)/1.333);
  g.uGRSunU.value.set(Math.sin(zr)*Math.cos(sa), Math.cos(zr), Math.sin(zr)*Math.sin(sa));
}
function filmFoam(t){                       // foam(t) depends on t alone: clear, then replay the warm-up
  for (let c = 0; c < CASC; c++) for (let i = 0; i < 2; i++){ renderer.setRenderTarget(foamRT[c][i]); renderer.clear(true, false, false); }
  renderer.setRenderTarget(null);
  foamIdx = 0;
  const n = Math.round(Math.min(6, 2.5/P.foamDecay)/CFG.foamStep);   // 2.5 decay times (foam down to 8%), at most 6 s
  for (let i = n; i >= 1; i--) simulate(filmWrap(t - i*CFG.foamStep), CFG.foamStep);
  simulate(t, CFG.foamStep);
}
/* live settings (window.film.params / set): the same presets and camera rule as ocean.mjs */
const SEAS = CFG.presets.seas, TIMES = CFG.presets.times;
${mixP.toString()}
${cameraFor.toString()}
const FILM_S = { sea: CFG.sea, time: CFG.time, camera: CFG.camera, cam: CFG.cam, wind: P.windSpeed, height: CFG.cam.pos[1], seed: CFG.seed };
function filmCamera(){
  const c = FILM_S.cam, dy = FILM_S.height - c.pos[1];
  camera.position.set(c.pos[0], FILM_S.height, c.pos[2]);
  camera.lookAt(c.look[0], c.look[1] + dy, c.look[2]);
  camera.updateMatrixWorld(true);
}
const FILM_PARAMS = [
  { name:'sea', label:'Sea state', type:'choice', options:Object.keys(SEAS), value:FILM_S.sea, live:true },
  { name:'wind', label:'Wind (m/s)', type:'number', min:0.5, max:32, step:0.1, value:FILM_S.wind, live:true },
  { name:'time', label:'Time of day', type:'choice', options:Object.keys(TIMES), value:FILM_S.time, live:true },
  { name:'camera', label:'Camera', type:'choice', options:['above','surface','under'].concat(['above','surface','under'].includes(CFG.camera) ? [] : [CFG.camera]), value:FILM_S.camera, live:true },
  { name:'height', label:'Camera height (m)', type:'number', min:-30, max:120, step:0.5, value:FILM_S.height, live:true },
  { name:'seed', label:'Seed (wave phases)', type:'number', min:0, max:Math.max(9999, CFG.seed), step:1, value:FILM_S.seed, live:true },
];
let FILM_NOW = 0;
function filmSet(o){
  o = o || {};
  for (const k of Object.keys(o)) if (!FILM_PARAMS.some(p => p.name === k)) throw new Error('unknown setting ' + k + '; the settings are ' + FILM_PARAMS.map(p => p.name).join(', '));
  if ('sea' in o && !SEAS[o.sea]) throw new Error('unknown sea ' + o.sea);
  if ('time' in o && !TIMES[o.time]) throw new Error('unknown time of day ' + o.time);
  if ('camera' in o && !cameraFor(o.camera, FILM_S.sea, FILM_S.time)) throw new Error('unknown camera ' + o.camera);
  const S = FILM_S;
  if ('sea' in o || 'time' in o || 'camera' in o){         // a preset: its parameters, its camera, its height
    if ('sea' in o) S.sea = o.sea; if ('time' in o) S.time = o.time; if ('camera' in o) S.camera = o.camera;
    S.cam = cameraFor(S.camera, S.sea, S.time);
    Object.assign(P, mixP(S.sea, S.time, S.camera, SEAS, TIMES, CFG.presets.under));
    S.wind = P.windSpeed; S.height = S.cam.pos[1];
  }
  if ('wind' in o) S.wind = P.windSpeed = Math.min(32, Math.max(0.5, +o.wind));
  if ('height' in o) S.height = +o.height;
  if ('seed' in o) S.seed = h0Pass.u.uSeed.value = Math.max(0, Math.round(+o.seed));
  h0Dirty = true; filmCamera(); REFRESH.forEach(f => f());
  for (const p of FILM_PARAMS) p.value = S[p.name];
  loop(filmWrap(FILM_NOW));
  return Promise.resolve();
}
filmCamera();
window.ocean = { CFG, P, N, state: FILM_S, get under(){ return under; }, get waterY(){ return waterY; } };
loop(filmWrap(0));                          // compiles every shader once
window.film = { seconds: CFG.seconds, ready: Promise.resolve(), params: FILM_PARAMS, set: filmSet,
  draw(t){ FILM_NOW = +t; loop(filmWrap(FILM_NOW)); } };`;

export function page(opts = {}) {
  const cfg = { ...settings(opts), three: opts.three || THREE_FILE };
  let html = fs.readFileSync(opts.source || OCEAN_FILE, 'utf8');
  for (const [what, find, put] of PATCHES(cfg)) {
    const n = html.split(find).length - 1;
    if (n !== 1) fail(`the bundled ocean page has changed: "${what}" matched ${n} times instead of once; update the patches in ocean.mjs`);
    html = html.split(find).join(put);
  }
  return { html, cfg };
}

// ---------- commands ----------
const size = (s, d) => { const m = /^(\d+)x(\d+)$/.exec(s || d); if (!m || +m[1] < 16 || +m[2] < 16) fail(`--size must look like ${d}`); return [+m[1], +m[2]] };
const yesno = (v, name, d) => v === undefined ? d : /^(yes|true|1)$/i.test(v) ? true : /^(no|false|0)$/i.test(v) ? false : fail(`--${name} must be yes or no`);
const KNOWN = ['out', 'seconds', 'size', 'sea', 'camera', 'time-of-day', 'seed', 'loop', 'ui', 'fft', 'supersample'];
function parse(argv) {
  const flags = {}, pos = [];
  for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) { const v = argv[i + 1]; if (v === undefined || v.startsWith('--')) fail(`${a} needs a value`); flags[a.slice(2)] = v; i++ } else pos.push(a) }
  return { flags, pos };
}
const posix = p => p.replace(/\\/g, '/');

export function options(f) {
  for (const k of Object.keys(f)) if (!KNOWN.includes(k)) fail(`unknown flag --${k}; the flags are ${KNOWN.map(x => '--' + x).join(', ')}`);
  const seconds = +(f.seconds || 10); if (!(seconds > 0) || seconds > 600) fail('--seconds must be a number above 0 (at most 600)');
  const sea = f.sea || 'calm'; if (!SEAS[sea]) fail(`unknown sea "${sea}"; the seas are ${Object.keys(SEAS).join(', ')}`);
  const time = f['time-of-day'] || 'golden'; if (!TIMES[time]) fail(`unknown time of day "${time}"; the times are ${Object.keys(TIMES).join(', ')}`);
  const camera = f.camera || 'surface'; if (!cameraFor(camera, sea, time)) fail(`unknown camera "${camera}"; use above, surface, under or "x,y,z>lookx,looky,lookz"`);
  const seed = +(f.seed ?? 1); if (!Number.isInteger(seed) || seed < 0 || seed > 2147483647) fail('--seed must be a whole number from 0 up');
  const fft = +(f.fft || 512); if (![128, 256, 512, 1024].includes(fft)) fail('--fft must be 128, 256, 512 or 1024');
  const supersample = +(f.supersample || 1.5); if (!(supersample >= 1 && supersample <= 2)) fail('--supersample must be a number from 1 to 2');
  const [w, h] = size(f.size, '1920x1080');
  return { seconds, sea, time, camera, seed, fft, supersample, w, h, loop: yesno(f.loop, 'loop', false), ui: yesno(f.ui, 'ui', true) };
}

function make(f) {
  if (!f.out) fail('--out <folder> is needed: node scripts/ocean.mjs make --out <folder>');
  const o = options(f);
  if (!findThree()) fail(THREE_MISSING);
  if (!fs.existsSync(OCEAN_FILE)) fail(`the ocean page is missing at ${OCEAN_FILE}; the vendor/abyssal-ocean folder must be complete`);
  const { html, cfg } = page(o);
  fs.mkdirSync(f.out, { recursive: true }); const file = path.join(f.out, 'film.html'); fs.writeFileSync(file, html);
  const scripts = posix(path.relative(process.cwd(), here) || '.'), Tp = peakPeriod(cfg.P);
  const lines = [`wrote ${file} (${o.sea} sea, ${o.time}, camera ${o.camera}, ${o.w}x${o.h}, ${o.seconds} s, seed ${o.seed}, fft ${o.fft}, loop ${o.loop ? 'yes' : 'no'}, ui ${o.ui ? 'yes' : 'no'})`,
    `make the MP4: node ${scripts}/render.mjs "${posix(file)}" "${posix(path.join(f.out, 'ocean.mp4'))}" --shape ${o.w}x${o.h} --fps 30`,
    'each frame replays the foam warm-up, so it is slow: FILM_GPU=1 renders on the graphics card (about 1 s a frame at 720p there; the software renderer takes tens of seconds)'];
  if (o.loop) lines.push('the last frame leads straight back into the first, so the MP4 can repeat with no seam');
  if (o.loop && o.seconds < 3 * Tp) lines.push(`note: this sea's peak wave period is about ${Tp.toFixed(1)} s; in a ${o.seconds} s loop wave speeds round by up to ${Math.round(50 * Tp / o.seconds)}% and slower waves are sped up to one cycle per loop. ${Math.ceil(3 * Tp)} s or more keeps them true`);
  lines.push('three.js and the ocean page are read from the skill folder on disk: if the skill folder moves, make the page again');
  return lines.join('\n');
}

async function selfTest() {
  let pass = 0, failed = 0; const ok = (name, c) => { if (c) pass++; else failed++; console.log((c ? 'ok   ' : 'FAIL ') + name) };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ocean-')), cfgOf = h => JSON.parse(/\nconst CFG = (\{.*\});\n/.exec(h)[1]);
  try {
    // (a) every sea writes a film page with the contract, every patch in, the bundled three.js and no network
    for (const sea of Object.keys(SEAS)) {
      const o = path.join(dir, sea); make({ out: o, sea, seconds: '4', size: '96x96', fft: '128' });
      const h = fs.readFileSync(path.join(o, 'film.html'), 'utf8'), m = /"three": "(file:[^"]+)"/.exec(h);
      ok(`${sea}: film.html keeps window.film = { seconds, ready, draw(t) } and the FFT ocean`, /window\.film = \{ seconds: CFG\.seconds, ready: Promise\.resolve\(\), params: FILM_PARAMS, set: filmSet/.test(h) && /draw\(t\)/.test(h) && /function cameraFor\(/.test(h) && /function mixP\(/.test(h) && /butterfly/i.test(h) && /jonswap/.test(h) && !/requestAnimationFrame\(loop\)/.test(h));
      ok(`${sea}: three.js comes from the bundled copy on disk, nothing from the network`, m && fs.existsSync(fileURLToPath(m[1])) && !/https?:\/\/(cdn|unpkg|esm)/.test(h));
      ok(`${sea}: its parameters reach the page`, cfgOf(h).P.windSpeed === SEAS[sea].P.windSpeed && cfgOf(h).P.fetch === SEAS[sea].P.fetch && cfgOf(h).P.depth === SEAS[sea].P.depth);
    }
    // (b) the seed: the same seed gives the same page, another seed changes the seed and nothing else
    const A = page({ seed: 5 }).html, B = page({ seed: 5 }).html, C = page({ seed: 6 }).html, ca = cfgOf(A), cc = cfgOf(C);
    ok('the same seed gives the same page; another seed changes only the seed', A === B && A !== C && ca.seed === 5 && cc.seed === 6 && JSON.stringify({ ...ca, seed: 0 }) === JSON.stringify({ ...cc, seed: 0 }) && /uSeed:\{value:CFG\.seed\}/.test(A));
    // (c) the loop maths: every rounded frequency turns a whole number of times in T, none stops, none moves more than half a step
    let good = true;
    for (const T of [4, 6, 10, 23.5]) for (const L of [768, 121, 19]) for (const depth of [3, 30, 3000]) for (let i = 1; i <= 256; i *= 2) {
      const w = dispersion(2 * Math.PI * i / L, depth), q = loopFreq(w, T), turns = q * T / (2 * Math.PI);
      if (Math.abs(turns - Math.round(turns)) > 1e-9 || turns < 1 || (w >= loopW0(T) / 2 && Math.abs(q - w) > loopW0(T) / 2 + 1e-12)) good = false;
      for (const t of [0, 1.3, T * 0.77]) if (Math.abs(Math.cos(q * (t + T)) - Math.cos(q * t)) > 1e-9) good = false;
    }
    ok('loop: rounded wave frequencies repeat exactly every T, stay within half a step, and never stop', good);
    ok('loop: t = T reads as t = 0, and the foam drift and shore phase close their circles', [4, 6, 10].every(T => wrap(T, T) === 0 && wrap(-0.5, T) === T - 0.5 && foamDrift(0, T).every((v, i) => Math.abs(v - foamDrift(T, T)[i]) < 1e-12) && Math.abs(Math.sin(shoreRate(T) * T)) < 1e-9));
    ok('loop: a page with --loop yes carries the repeat frequency, one without carries 0', cfgOf(page({ loop: true, seconds: 6 }).html).w0 === loopW0(6) && cfgOf(page({}).html).w0 === 0);
    // (d) refusals in one line
    const me = fileURLToPath(import.meta.url), one = (re, ...a) => { const q = spawnSync(process.execPath, [me, ...a], { encoding: 'utf8' }), t = (q.stdout + q.stderr).trim(); return q.status !== 0 && re.test(t) && !t.includes('\n') };
    const x = path.join(dir, 'x');
    ok('an unknown sea is refused in one line', one(/unknown sea/, 'make', '--out', x, '--sea', 'tsunami'));
    ok('an unknown camera is refused in one line', one(/unknown camera/, 'make', '--out', x, '--camera', 'drone'));
    ok('an unknown time of day is refused in one line', one(/time of day/, 'make', '--out', x, '--time-of-day', 'teatime'));
    ok('a bad --loop, --seed, --fft or --size is refused in one line', one(/--loop/, 'make', '--out', x, '--loop', 'maybe') && one(/--seed/, 'make', '--out', x, '--seed', '1.5') && one(/--fft/, 'make', '--out', x, '--fft', '300') && one(/--size/, 'make', '--out', x, '--size', 'big'));
    ok('an unknown flag is refused in one line', one(/unknown flag --colour/, 'make', '--out', x, '--colour', 'red'));
    ok('a missing --out is refused in one line', one(/--out/, 'make'));
    // (e) in a real browser if one starts: loop t = 0 equals t = seconds; t = 2 drawn twice with a jump between is the same
    const { findBrowser, open, fileUrl } = await import('./browser.mjs');
    if (!findBrowser()) console.log('skip  browser check (no browser found)');
    else {
      const lp = path.join(dir, 'loop'); make({ out: lp, sea: 'choppy', seconds: '4', size: '96x96', fft: '128', supersample: '1', loop: 'yes', ui: 'no' });
      let b; try { b = await open(fileUrl(path.join(lp, 'film.html')), 96, 96) } catch (e) { b = null; if (/shader|WebGL2|EXT_color/.test(e.message)) ok(`the page starts (${e.message.split('\n')[0].slice(0, 200)})`, false); else console.log(`skip  browser check (${e.message.split('\n')[0].slice(0, 120)})`) }
      if (b) try {
        const shot = async t => { await b.run(`Promise.resolve(film.draw(${t})).then(paint)`); return b.shot() };
        const a = await shot(0), m = await shot(1.5), e = await shot(4);
        ok('browser: with --loop yes the frame at t = 0 equals the frame at t = seconds, and t = 1.5 differs', a.equals(e) && !a.equals(m));
        const s1 = await shot(2); await shot(3.7); await shot(0.3); const s2 = await shot(2);
        ok('browser: t = 2 drawn, then 3.7 and 0.3, then 2 again gives the same picture (seekable, foam included)', s1.equals(s2) && !s1.equals(m));
        ok('browser: the page reports its parameters (seed, sea, fft) and no errors', await b.run('JSON.stringify([ocean.CFG.seed, ocean.P.windSpeed, ocean.N])') === JSON.stringify([1, SEAS.choppy.P.windSpeed, 128]) && !b.errors.length);
        // the interactive contract: film.params lists valid entries, and set() on each live one changes the frame
        const params = JSON.parse(await b.run('JSON.stringify(film.params)')), types = ['number', 'choice', 'color', 'bool', 'text'];
        const valid = Array.isArray(params) && params.length >= 3 && params.length <= 6 && params.every(p => p.name && p.label && types.includes(p.type) && typeof p.live === 'boolean' && 'value' in p &&
          (p.type !== 'choice' || (Array.isArray(p.options) && p.options.includes(p.value))) && (p.type !== 'number' || (p.min <= p.value && p.value <= p.max && p.step > 0)));
        let changes = valid;
        const base = await shot(2);
        for (const p of params.filter(q => q.live)) {
          const alt = p.type === 'choice' ? p.options[(p.options.indexOf(p.value) + 1) % p.options.length] : p.name === 'wind' ? Math.min(p.max, p.value + 8) : p.value + (p.name === 'height' ? 4 : 1);
          await b.run(`Promise.resolve(film.set(${JSON.stringify({ [p.name]: alt })})).then(paint)`); const s = await b.shot();
          await b.run(`Promise.resolve(film.set(${JSON.stringify({ [p.name]: p.value })})).then(paint)`); const back = await b.shot();
          if (s.equals(base) || !back.equals(base)) { changes = false; console.log(`      ${p.name}: set to ${alt} ${s.equals(base) ? 'did not change the frame' : ''}${back.equals(base) ? '' : ' and setting it back did not restore it'}`) }
        }
        ok(`browser: film.params lists ${params.length} valid settings, and set() on each live one changes the frame and setting it back restores it`, changes && !b.errors.length);
        // the storm's sky, streaks and spray and the under camera's shafts and particles loop too
        let looks = true;
        for (const [sea, camera] of [['storm', 'surface'], ['calm', 'under']]) {
          await b.run(`Promise.resolve(film.set(${JSON.stringify({ sea, camera })})).then(paint)`);
          const p0 = await shot(0), p1 = await shot(1.5), p4 = await shot(4);
          if (!p0.equals(p4) || p0.equals(p1)) { looks = false; console.log(`      ${sea} ${camera}: t = 0 and t = 4 ${p0.equals(p4) ? 'match but t = 1.5 does not move' : 'differ'}`) }
        }
        ok('browser: the storm (overcast, streaks, spray) and the under camera (shafts, particles) loop as well', looks && !b.errors.length);
      } finally { await b.close() }
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
  if (failed) throw new Refuse(`ocean self-test: ${failed} failed, ${pass} passed`);
  return `ocean self-test: ${pass} passed`;
}

function seas() {
  return ['seas (node scripts/ocean.mjs make --out <folder> --sea <sea>):',
    ...Object.entries(SEAS).map(([k, v]) => `  ${k.padEnd(7)} ${v.line}\n          wind ${v.P.windSpeed} m/s, fetch ${v.P.fetch} km, depth ${v.P.depth} m, swell ${v.P.swell}, peak period about ${peakPeriod(v.P).toFixed(1)} s`),
    'times of day (--time-of-day):', ...Object.entries(TIMES).map(([k, v]) => `  ${k.padEnd(7)} ${v.line}`),
    'cameras (--camera, or "x,y,z>lookx,looky,lookz" in metres; the island is at 0,0,0, sea level is y = 0):', ...Object.entries(CAMERAS).map(([k, v]) => `  ${k.padEnd(7)} ${v}`)].join('\n');
}

async function main(argv) {
  const cmd = argv[0], { flags: f } = parse(argv.slice(1));
  if (cmd === 'seas') return seas();
  if (cmd === 'make') return make(f);
  if (cmd === 'test') return selfTest();
  fail('node scripts/ocean.mjs seas | make --out <folder> [--sea calm] [--camera surface] [--time-of-day golden] [--loop yes] | test');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try { console.log(await main(process.argv.slice(2))) }
  catch (e) { if (e instanceof Refuse) { console.error(String(e.message).replace(/\.$/, '')); process.exit(e.exit) } throw e }
}
