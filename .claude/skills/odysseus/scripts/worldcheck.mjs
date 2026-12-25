import './oops.js'; // plain-English errors
// A browser check for three.js films: opens any film page (window.film), draws fixed times from fixed cameras,
// screenshots them and measures what can be measured, then prints a sheet and a plain verdict. Reads only.
//   node scripts/worldcheck.mjs check <film.html> [--views 3] [--at 1.5,4,9] [--out <folder>] [--size WxH]
//        [--preset <name>] [--refs <folder>] [--strict]
//        --views n: n cameras per time. View 1 is the film's own camera (the real frame, post effects and all);
//        views 2..n circle the scene's main subject at equal angles (rendered straight from the film's scene and
//        renderer, without its post effects), when the hook finds the scene. --at: the times in seconds (default:
//        10 %, 50 % and 90 % of the film). --size: the window (default: the size the film page draws at).
//        --preset <name>: also compare every shot with that art direction's measured bands (see presets).
//        --refs <folder>: also compare with reference photos (jpg/png, the folder and one level down; needs ffmpeg).
//        Writes <out>/shots/*.png, <out>/sheet.jpg (rows = times, columns = views) and <out>/report.json; the
//        default <out> is a worldcheck folder beside the film. Exit 2 on FAIL (or on LOOK with --strict).
//        MUST FIX (FAIL): page errors; a blank or one-colour frame; the same t drawn twice gives a different
//        picture (draw(t) must not depend on what was drawn before); pixels that blink on and off from frame to
//        frame (z-fighting, unseeded noise).
//        LOOK: flat lighting (low contrast or a narrow tonal range), crushed blacks, clipped whites, banding in
//        smooth gradients, an empty frame (most of it without detail), near and far planes with the same
//        brightness, contrast and colour (no depth), one colour everywhere, one uniform green, oversaturation,
//        objects hanging above the surface under them, coplanar surfaces that will z-fight, and anything far
//        from the --preset bands or the --refs.
//   node scripts/worldcheck.mjs presets [<name>] [--json]
//        lists the art-direction presets (light, fog, palette, lens) a film can take; with a name, the full preset
//        (three.js-ready numbers: tone mapping exposure, sun, hemisphere fill, FogExp2, lens mm and field of view,
//        palette, signature, what kills it, reference searches, and the measured bands --preset checks).
//   node scripts/worldcheck.mjs test     self-test (measures made-up pictures; the browser part draws two small
//        three.js films, a clean one and a broken one, if a browser starts)
// Needs Chrome or Edge and ffmpeg. FILM_GPU=1 draws on the graphics card (software GL is slow for heavy films).
// Learned from StarKnightt/world-taste (MIT): its world-check thresholds (contrast 0.025 / 0.09, clipped 6 %, crushed
// 12 %, saturation 0.68, uniform green) and its 20 art directions, which are the presets here (vendor/world-taste).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { hookScript, FIND } from './threehook.mjs';
import { threePath } from './three-path.mjs';

const ME = 'worldcheck';
const fail = m => { const e = Error(m); e.plain = true; throw e; };
const q = p => `"${p}"`;

// ---------------------------------------------------------------- presets
// From world-taste references/art-directions.md (MIT, see vendor/world-taste/NOTICES.md): sun, fill, fog, exposure,
// palette words, signature, kills-it, reference searches. Added here: palette hex, a lens and the bands.
// key: the light level the bands assume (day, low = golden hour and dawn, dusk, night).
const P = (name, title, el, sun, si, hs, hg, hi, fog, fd, exp, pal, mm, key, sig, kills, refs) => ({ name, title, sun: { elevation: el, color: sun, intensity: si }, hemi: { sky: hs, ground: hg, intensity: hi }, fog: { color: fog, density: fd }, exposure: exp, palette: pal, lens: { mm }, key, signature: sig, kills, references: refs });
export const PRESETS = [
  P('golden-coast', 'Golden hour coast', 6, '#ffbf7a', 3.2, '#a9c4e8', '#5a4636', 0.5, '#e6b98f', 0.006, 0.85, ['#e8a25a', '#2f7f86', '#efe0c2', '#3a3430'], 35, 'low', 'a path of sun glint on the water leading to the camera', 'water the same brightness as the sky; no wet darkening where waves hit sand', ['golden hour rocky coast', 'sunset sea stack', 'Big Sur sunset']),
  P('toon-countryside', 'Toon countryside afternoon', 35, '#fff1d6', 2.6, '#9cc9ff', '#6b7d3a', 0.7, '#cfe3f5', 0.004, 0.95, ['#5fae3b', '#8cc4f2', '#ffffff', '#c8463a'], 35, 'day', 'big stacked cumulus clouds and hand-painted foliage edges', 'realistic textures mixed with flat toon shading; clouds as flat sprites', ['Japanese countryside rice fields summer', 'anime background art rural road']),
  P('misty-pines', 'Misty pine valley at sunrise', 4, '#ffd2a1', 2.2, '#b8c9d9', '#3a4436', 0.6, '#c9d3d8', 0.018, 0.9, ['#36564f', '#a9b4b8', '#e8cf9a', '#25302c'], 50, 'low', 'fog layers between ridges, each ridge lighter than the one in front', 'one uniform fog density; dark pines with no rim light', ['foggy pine valley sunrise', 'Pacific Northwest morning mist']),
  P('desert-sunset', 'Desert sunset', 3, '#ff9a55', 3.5, '#8f8bc9', '#7a4a2e', 0.45, '#d79a74', 0.005, 0.85, ['#a8502e', '#6b5a9a', '#e0b062', '#4a2e2a'], 35, 'low', 'long shadows across dunes and purple sky in the shadowed side', 'grey shadows; sand with no ripple detail near the camera', ['Monument Valley sunset', 'red rock desert golden hour']),
  P('neon-rain', 'Neon night street after rain', -10, '#7f94c9', 0.3, '#1b2140', '#120d14', 0.25, '#2a2440', 0.02, 1.1, ['#e0389a', '#2cd4e6', '#ff9a3c', '#121018'], 35, 'night', 'wet asphalt reflecting every sign', 'dry roads; every light the same colour; pure black areas', ['rainy night street neon Tokyo', 'wet street reflections night']),
  P('tropical-noon', 'Tropical island noon', 70, '#fff6e3', 3.6, '#8ec5ff', '#d9c9a3', 0.6, '#cde6f5', 0.002, 0.8, ['#3fd0c8', '#1b4f9a', '#f4ecd8', '#3f8f3a'], 24, 'day', 'clear shallow water where you see sand and caustics through it', 'the same water colour everywhere; palms as cones', ['Maldives shallow water aerial', 'tropical beach palm noon']),
  P('festival-dusk', 'Summer festival at dusk', -2, '#ff9a6b', 0.8, '#4c5c9c', '#3a2a2a', 0.5, '#5a5070', 0.01, 1.05, ['#ff9a3c', '#2c3c7c', '#c8343a', '#f2ece4'], 50, 'dusk', 'strings of lanterns with soft bloom against a blue-hour sky', 'every lantern the same brightness; sky already pitch black', ['Japanese summer festival lanterns dusk', 'yatai stalls night']),
  P('jungle-trail', 'Jungle trail', 55, '#fff0c8', 2.8, '#a7c49a', '#2f2a1d', 0.55, '#9fb38f', 0.02, 0.9, ['#9acd32', '#6b7a2a', '#2e8b57', '#1c2418', '#6b4a2a'], 35, 'day', 'dappled light patches on the path and hanging vines in front of the camera', 'one green; no light shafts; foliage that stops at mid-height', ['rainforest trail sun rays', 'Costa Rica jungle path']),
  P('alpine-valley', 'Mountain valley ride, late afternoon', 18, '#ffd9a3', 3.0, '#a3c3e6', '#6b5a3a', 0.55, '#b9cde0', 0.004, 0.9, ['#d4b25a', '#2c4a36', '#e8eef6', '#8aa6c8'], 24, 'day', 'wind waves rolling across tall grass, peaks fading into blue haze', 'peaks as sharp as the foreground; frozen grass', ['alpine meadow late afternoon', 'Dolomites golden grass']),
  P('roadside-dawn', 'Quiet roadside at dawn', 2, '#ffc8a8', 1.8, '#c4c9e0', '#4a4744', 0.6, '#d8cdd0', 0.009, 0.95, ['#e8b8c0', '#8a8c90', '#ffb45a', '#4a4744'], 35, 'low', 'one warm practical light in a cool scene', 'several competing warm lights; harsh midday contrast', ['empty road dawn', 'roadside motel morning']),
  P('snowy-village', 'Snowy village morning', 12, '#ffe2c4', 2.6, '#b7cdf0', '#d7dfea', 0.7, '#dfe6f0', 0.008, 0.75, ['#f4f6fa', '#9fb4dc', '#ffb860', '#3a2c24'], 35, 'day', 'blue shadows on snow and warm light from windows', 'white snow with grey shadows (they must be blue); clipped snow everywhere', ['snowy village morning', 'Hallstatt winter']),
  P('autumn-forest', 'Autumn forest', 25, '#ffd59a', 2.8, '#b5c8dc', '#5a3b22', 0.55, '#d6b98f', 0.01, 0.9, ['#e07a2a', '#b8322a', '#e8c040', '#5a7a3a', '#6a4a2a'], 35, 'day', 'backlit leaves glowing and leaves on the ground', 'all trees one orange; bare ground under coloured trees', ['autumn forest path backlit', 'Vermont fall foliage']),
  P('rainy-city', 'Rainy city afternoon', 50, '#d8dde6', 1.2, '#aab4c3', '#3d3f45', 0.9, '#9aa3b0', 0.012, 1.0, ['#6a6e76', '#9aa0a8', '#2c2e34', '#f2c230'], 35, 'day', 'puddles reflecting buildings and umbrellas as the only colour', 'sharp sun shadows in a rain scene; dry surfaces', ['rainy street afternoon reflections', 'overcast city puddles']),
  P('cliff-town', 'Sunlit cliffside town (Mediterranean)', 40, '#fff1dc', 3.4, '#7fb3ef', '#e2d2b8', 0.6, '#cfe2f2', 0.002, 0.8, ['#f6f2ea', '#2c5aa8', '#c8643a', '#1a3a78'], 35, 'day', 'bright bounced light inside shadows of white walls', 'grey-white walls; shadows without bounce light', ['Positano', 'Santorini street']),
  P('lake-cabin', 'Lakeside cabin evening', 5, '#ffb27a', 2.4, '#8fa7cf', '#3a3328', 0.5, '#c7a98e', 0.006, 0.9, ['#5a7aa8', '#1e2e24', '#ffb060', '#c89a78'], 50, 'low', 'a perfect reflection of trees and sky in still water', 'reflection that does not match the scene; ripples on still water', ['still lake reflection sunset cabin', 'Canadian lake evening']),
  P('savanna', 'Savanna golden grass', 10, '#ffc77d', 3.2, '#c9b9a0', '#7a5a2e', 0.5, '#e0bf8c', 0.006, 0.85, ['#d8a848', '#2a2218', '#e8945a', '#a8886a'], 85, 'low', 'a single acacia silhouette against a huge low sun', 'green grass; dense trees (it is mostly open)', ['Serengeti sunset acacia', 'savanna golden hour']),
  P('black-sand', 'Volcanic black-sand beach', 15, '#ffe0c2', 2.0, '#a7b2bf', '#2b2a2a', 0.7, '#b8c0c8', 0.01, 1.0, ['#2a2a2c', '#f2f4f4', '#6a7a88', '#4a6a3a'], 24, 'day', 'bright white foam lines on black sand', 'sand as pure black; foam that does not follow the shoreline', ['Reynisfjara black sand beach', 'Iceland basalt coast']),
  P('kyoto-blue-hour', 'Old Japanese street at blue hour', -4, '#9fb0e6', 0.4, '#3c4f8c', '#2a2420', 0.5, '#4a5070', 0.012, 1.05, ['#2c3a78', '#ffb05a', '#3a2a20', '#c8a878'], 50, 'dusk', 'warm windows and lanterns against a deep blue sky that still has colour', 'black sky; neon-bright lanterns', ['Kyoto Gion blue hour', 'Takayama old town evening']),
  P('wildflower-meadow', 'Wildflower meadow, spring noon', 60, '#fffaf0', 3.0, '#9ccbff', '#6a8a3a', 0.7, '#d6e8f5', 0.003, 0.85, ['#6aa83a', '#f2d230', '#8a5ac8', '#f4f2ea'], 50, 'day', 'flowers in clumps and drifts, not evenly scattered', 'confetti flowers spread evenly; one flower colour', ['wildflower meadow spring', 'alpine flowers close up']),
  P('canyon-river', 'Canyon river, morning', 30, '#ffe1b5', 3.0, '#9fc0e4', '#8a5a3a', 0.65, '#d2b9a0', 0.004, 0.85, ['#e07a3a', '#6a5a8a', '#4a7a5a', '#c8a080'], 24, 'day', 'bounced orange light from the lit wall into the shaded side', 'both walls lit the same; a clear blue river (canyon rivers are green or brown)', ['Antelope canyon', 'Zion Narrows morning']),
];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const lumOf = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const satOf = c => { const mx = Math.max(...c), mn = Math.min(...c); return mx ? (mx - mn) / mx : 0; };
// the bands --preset checks: brightness from the light level; saturation measured from the palette hex (mean HSV
// saturation, +-0.22); warmth from the sun colour (red minus blue of the sun, as a sign the frame should follow)
const BRIGHT = { day: [0.3, 0.78], low: [0.2, 0.65], dusk: [0.08, 0.45], night: [0.04, 0.35] };
export function presetFull(p) {
  const fov = +(2 * Math.atan(12 / p.lens.mm) * 180 / Math.PI).toFixed(1), s = p.palette.map(hex), ms = s.reduce((a, c) => a + satOf(c), 0) / s.length, sun = hex(p.sun.color);
  return {
    ...p, renderer: { toneMapping: 'ACESFilmicToneMapping', toneMappingExposure: p.exposure },
    fog: { type: 'FogExp2', ...p.fog, note: 'for scenes 200 to 600 units across; scale the density down for bigger worlds' },
    lens: { mm: p.lens.mm, fov, note: 'vertical field of view of a full-frame (24 mm tall) camera: PerspectiveCamera(fov, ...)' },
    bands: { brightness: BRIGHT[p.key], contrastMin: p.fog.density >= 0.015 ? 0.06 : 0.09, saturation: [+Math.max(0, ms - 0.22).toFixed(2), +Math.min(1, ms + 0.22).toFixed(2)], warm: sun[0] - sun[2] > 0.15 ? 'warm' : sun[2] - sun[0] > 0.1 ? 'cool' : 'neutral', paletteLuminance: +(s.reduce((a, c) => a + lumOf(c), 0) / s.length).toFixed(2) },
  };
}
function presets(rest) {
  const json = rest.includes('--json'), name = rest.find(a => !a.startsWith('--'));
  const bad = rest.find(a => a.startsWith('--') && a !== '--json'); if (bad) fail(`unknown flag ${bad}; presets takes a name and --json`);
  if (name) {
    const p = PRESETS.find(x => x.name === name); if (!p) fail(`no preset "${name}"; the presets are ${PRESETS.map(x => x.name).join(', ')}`);
    const f = presetFull(p);
    if (json) return console.log(JSON.stringify(f, null, 2));
    console.log(`${f.name}: ${f.title}
  sun        elevation ${f.sun.elevation} deg, ${f.sun.color}, intensity ${f.sun.intensity} (DirectionalLight)
  fill       HemisphereLight(${f.hemi.sky}, ${f.hemi.ground}, ${f.hemi.intensity})
  fog        FogExp2(${f.fog.color}, ${f.fog.density})   ${f.fog.note}
  exposure   ${f.exposure} with ACES Filmic (lower it before touching bloom if whites clip)
  lens       ${f.lens.mm} mm = fov ${f.lens.fov} deg
  palette    ${f.palette.join(' ')}
  signature  ${f.signature}
  kills it   ${f.kills}
  references ${f.references.map(r => `"${r}"`).join(', ')}
  bands      brightness ${f.bands.brightness.join('-')}, contrast over ${f.bands.contrastMin}, saturation ${f.bands.saturation.join('-')}, ${f.bands.warm} light (checked by worldcheck check --preset ${f.name})`);
    return;
  }
  if (json) return console.log(JSON.stringify(PRESETS.map(presetFull), null, 2));
  for (const p of PRESETS.map(presetFull)) console.log(`${p.name.padEnd(18)} sun ${String(p.sun.elevation).padStart(3)} deg ${p.sun.color}  fog ${p.fog.density}  exposure ${p.exposure}  lens ${p.lens.mm} mm  ${p.title}`);
  console.log(`node scripts/worldcheck.mjs presets <name> for the full numbers; --preset <name> on check compares shots with its bands`);
}

// ---------------------------------------------------------------- measuring pictures
// a picture: { w, h, rgb: Uint8Array (w*h*3) }
const L = (r, g, b) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
export function grey(img) { const n = img.w * img.h, g = new Uint8Array(n); for (let i = 0, j = 0; i < n; i++, j += 3) g[i] = Math.round(L(img.rgb[j], img.rgb[j + 1], img.rgb[j + 2]) * 255); return g; }
export function measure(img) {
  const { w, h, rgb } = img, n = w * h, hist = new Float64Array(12), lh = new Uint32Array(256);
  let sL = 0, sL2 = 0, sS = 0, clip = 0, crush = 0, colourful = 0, chromaW = 0, warmS = 0, greens = 0, gh = 0, gh2 = 0, gl = 0, gl2 = 0;
  for (let i = 0, j = 0; i < n; i++, j += 3) {
    const r = rgb[j] / 255, g = rgb[j + 1] / 255, b = rgb[j + 2] / 255, l = 0.2126 * r + 0.7152 * g + 0.0722 * b, mx = Math.max(r, g, b), mn = Math.min(r, g, b), c = mx - mn, s = mx ? c / mx : 0;
    sL += l; sL2 += l * l; sS += s; lh[Math.min(255, Math.round(l * 255))]++; warmS += r - b;
    if (l > 0.985) clip++; if (l < 0.02) crush++;
    if (c > 0.08) {
      let hu = mx === r ? ((g - b) / c) % 6 : mx === g ? (b - r) / c + 2 : (r - g) / c + 4; hu *= 60; if (hu < 0) hu += 360;
      hist[Math.floor(hu / 30) % 12] += c; chromaW += c; colourful++;
      if (hu >= 65 && hu <= 165 && s > 0.2 && mx > 0.1) { greens++; gh += hu; gh2 += hu * hu; gl += l; gl2 += l * l; }
    }
  }
  const mean = sL / n, std = Math.sqrt(Math.max(0, sL2 / n - mean * mean));
  const pct = p => { let k = 0, t = p * n; for (let v = 0; v < 256; v++) { k += lh[v]; if (k >= t) return v / 255; } return 1; };
  // detail: share of a 16 x 9 grid of cells whose own luminance spread is over 1.2 %
  const gx = 16, gy = 9; let detail = 0;
  for (let cy = 0; cy < gy; cy++) for (let cx = 0; cx < gx; cx++) {
    const x0 = Math.floor(cx * w / gx), x1 = Math.floor((cx + 1) * w / gx), y0 = Math.floor(cy * h / gy), y1 = Math.floor((cy + 1) * h / gy);
    let a = 0, a2 = 0, k = 0;
    for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { const j = (y * w + x) * 3, l = L(rgb[j], rgb[j + 1], rgb[j + 2]); a += l; a2 += l * l; k++; }
    if (k && Math.sqrt(Math.max(0, a2 / k - (a / k) ** 2)) > 0.012) detail++;
  }
  // the most colour in any 60-degree arc of hue (two neighbouring 30-degree bins)
  const dom = chromaW ? Math.max(...[...hist].map((v, i) => v + hist[(i + 1) % 12])) / chromaW : 0;
  return {
    brightness: +mean.toFixed(3), contrast: +std.toFixed(3), range: +(pct(0.95) - pct(0.05)).toFixed(3), saturation: +(sS / n).toFixed(3),
    clipped: +(clip / n * 100).toFixed(2), crushed: +(crush / n * 100).toFixed(2), detail: +(detail / (gx * gy) * 100).toFixed(0),
    colourful: +(colourful / n * 100).toFixed(1), oneHue: +(dom * 100).toFixed(0), warmth: +(warmS / n).toFixed(3),
    green: +(greens / n * 100).toFixed(1), greenHueSpread: greens > n * 0.05 ? +Math.sqrt(Math.max(0, gh2 / greens - (gh / greens) ** 2)).toFixed(1) : null,
    greenLightSpread: greens > n * 0.05 ? +Math.sqrt(Math.max(0, gl2 / greens - (gl / greens) ** 2)).toFixed(3) : null,
  };
}
// banding: the share of the frame covered by long flat runs that step by 1 to 3 levels into another long flat run,
// along rows and along columns (8-bit luminance). A clean gradient steps every few pixels with noise between;
// a flat fill is one run with no step. Long runs are at least 1/160 of the frame width (6 px at 960).
// A band is a contour: the step sits at nearly the same place on the lines above and below. Dither and grain also
// leave long equal runs, but their steps land at random, so only steps with a step within 2 px on both neighbouring
// lines count (tuned on the ocean film's dithered sky, which reads 28 % without this and 7 % with it; the same scene drawn raw, undithered, reads 50 %).
export function banding(g, w, h) {
  const R = Math.max(5, Math.round(w / 160));
  const scan = (len, lines, at) => {
    const steps = []; // per line: the run boundaries that join two long runs by a small step, as [start of run before, end of run after, boundary]
    for (let a = 0; a < lines; a++) {
      const list = []; let s = 0, prevS = -1, prevE = -1, prevV = -1;
      for (let b = 1; b <= len; b++) {
        if (b < len && g[at(a, b)] === g[at(a, s)]) continue;
        const v = g[at(a, s)], runL = b - s;
        if (runL >= R && prevS >= 0 && prevE - prevS >= R) { const d = Math.abs(v - prevV); if (d >= 1 && d <= 3) list.push([prevS, b, s]); }
        prevS = s; prevE = b; prevV = v; s = b;
      }
      steps.push(list);
    }
    const near = (list, x) => { for (const st of list) if (Math.abs(st[2] - x) <= 2) return true; return false; };
    const hit = new Uint8Array(w * h); let cover = 0;
    for (let a = 1; a < lines - 1; a++) for (const st of steps[a]) {
      if (!near(steps[a - 1], st[2]) || !near(steps[a + 1], st[2])) continue;
      for (let k = st[0]; k < st[1]; k++) { const i = at(a, k); if (!hit[i]) { hit[i] = 1; cover++; } }
    }
    return cover;
  };
  const rows = scan(w, h, (y, x) => y * w + x), cols = scan(h, w, (x, y) => y * w + x);
  return +(Math.max(rows, cols) / (w * h) * 100).toFixed(1);
}
// pixels that blink: different in the middle frame of three while the first and last agree (z-fighting, noise)
// With the frame width w the camera's own motion is taken out first: the shift that best lines the middle frame up with
// the first, and with the last, is found (up to 40 pixels across, 12 down, on every 4th pixel), and a pixel only counts
// when its middle value is found nowhere within 3 pixels (plus half the shift) of where it came from in the first frame or goes to in the
// last. An edge or a thin bar carried a few pixels by a pan brings its value along (that is motion, not blinking); a
// z-fighting patch shows a surface that is not there in the frames either side.
function shiftOf(p, q, w, h) {
  let best = [0, 0], low = Infinity;
  for (let dy = -12; dy <= 12; dy += 1) for (let dx = -40; dx <= 40; dx += 1) {
    let s = 0, n = 0;
    for (let y = 16; y < h - 16; y += 4) { const yy = y - dy; if (yy < 0 || yy >= h) continue; for (let x = 44; x < w - 44; x += 4) { s += Math.abs(q[y * w + x] - p[yy * w + x - dx]); n++ } }
    if (n && s / n < low) { low = s / n; best = [dx, dy] }
  }
  return best;
}
export function blink(a, b, c, w = 0) {
  const h = w ? a.length / w : 0, sa = w ? shiftOf(a, b, w, h) : [0, 0], sc = w ? shiftOf(c, b, w, h) : [0, 0];
  // parts nearer or farther than most of the frame move more or less than the shift found: the window grows by half the shift
  const near = (f, x, y, v, s) => { const R = 3 + Math.ceil(Math.max(Math.abs(s[0]), Math.abs(s[1])) / 2); for (let yy = Math.max(0, y - R); yy <= Math.min(h - 1, y + R); yy++) for (let xx = Math.max(0, x - R); xx <= Math.min(w - 1, x + R); xx++) if (Math.abs(f[yy * w + xx] - v) < 12) return true; return false };
  let k = 0;
  for (let i = 0; i < a.length; i++) if (Math.abs(b[i] - a[i]) > 40 && Math.abs(b[i] - c[i]) > 40 && Math.abs(a[i] - c[i]) < 12) {
    if (w) { const x = i % w, y = (i - x) / w; if (near(a, x - sa[0], y - sa[1], b[i], sa) || near(c, x - sc[0], y - sc[1], b[i], sc)) continue }
    k++;
  }
  return +(k / a.length * 100).toFixed(3);
}
export function diff(a, b) { let s = 0, big = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); s += d; if (d > 40) big++; } return { mean: +(s / a.length).toFixed(2), big: +(big / a.length * 100).toFixed(2) }; }
// box-shrink a picture to w2 x h2 (for the depth comparison)
function shrink(img, w2, h2) {
  const out = new Float32Array(w2 * h2 * 3);
  for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) {
    const x0 = Math.floor(x * img.w / w2), x1 = Math.max(x0 + 1, Math.floor((x + 1) * img.w / w2)), y0 = Math.floor(y * img.h / h2), y1 = Math.max(y0 + 1, Math.floor((y + 1) * img.h / h2));
    let r = 0, g = 0, b = 0, k = 0;
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { const j = (yy * img.w + xx) * 3; r += img.rgb[j]; g += img.rgb[j + 1]; b += img.rgb[j + 2]; k++; }
    const o = (y * w2 + x) * 3; out[o] = r / k / 255; out[o + 1] = g / k / 255; out[o + 2] = b / k / 255;
  }
  return out;
}
const stats = (px, list) => {
  let a = 0, a2 = 0, s = 0; for (const i of list) { const r = px[i * 3], g = px[i * 3 + 1], b = px[i * 3 + 2], l = 0.2126 * r + 0.7152 * g + 0.0722 * b, mx = Math.max(r, g, b); a += l; a2 += l * l; s += mx ? (mx - Math.min(r, g, b)) / mx : 0; }
  const n = list.length || 1, m = a / n; return { l: m, c: Math.sqrt(Math.max(0, a2 / n - m * m)), s: s / n };
};
// depth planes: with a depth map (view distance per pixel, 0 = nothing drawn there), the nearest third of what is
// drawn against the farthest third plus the empty background: how far apart their brightness, contrast and colour
// are. Without one, the picture's two Otsu tone classes. Returns { sep, how, planes }.
export function planes(img, depth, dw, dh) {
  if (depth && depth.length === dw * dh) {
    const px = shrink(img, dw, dh), on = []; for (let i = 0; i < depth.length; i++) if (depth[i] > 0) on.push(i);
    if (on.length > depth.length * 0.05) {
      const ds = on.map(i => depth[i]).sort((a, b) => a - b), q = p => ds[Math.min(ds.length - 1, Math.floor(p * ds.length))];
      const span = (q(0.9) - q(0.1)) / q(0.9);
      if (span > 0.15) {
        const near = on.filter(i => depth[i] <= q(0.33)), far = on.filter(i => depth[i] >= q(0.67)).concat([...depth.keys()].filter(i => depth[i] === 0));
        const A = stats(px, near), B = stats(px, far);
        return { sep: +(Math.abs(A.l - B.l) + Math.abs(A.c - B.c) + 0.5 * Math.abs(A.s - B.s)).toFixed(3), how: 'depth', planes: { near: +A.l.toFixed(3), far: +B.l.toFixed(3) } };
      }
      // one subject at one distance: against the empty background behind it, when there is one
      const empty = [...depth.keys()].filter(i => depth[i] === 0);
      if (empty.length > depth.length * 0.1) { const A = stats(px, on), B = stats(px, empty); return { sep: +(Math.abs(A.l - B.l) + Math.abs(A.c - B.c) + 0.5 * Math.abs(A.s - B.s)).toFixed(3), how: 'subject/background', planes: { near: +A.l.toFixed(3), far: +B.l.toFixed(3) } }; }
      return { sep: null, how: 'depth: one plane', planes: null };
    }
  }
  // Otsu on luminance: the separation of the two tone classes against their own spread
  const g = grey(img), hst = new Float64Array(256); for (const v of g) hst[v]++;
  let sum = 0; for (let v = 0; v < 256; v++) sum += v * hst[v];
  let wB = 0, sB = 0, best = 0, th = 0; for (let v = 0; v < 256; v++) { wB += hst[v]; if (!wB) continue; const wF = g.length - wB; if (!wF) break; sB += v * hst[v]; const mB = sB / wB, mF = (sum - sB) / wF, bw = wB * wF * (mB - mF) ** 2; if (bw > best) { best = bw; th = v; } }
  let n0 = 0, m0 = 0, n1 = 0, m1 = 0; for (const v of g) v <= th ? (n0++, m0 += v) : (n1++, m1 += v);
  return { sep: n0 && n1 ? +((m1 / n1 - m0 / n0) / 255).toFixed(3) : 0, how: 'tones', planes: null };
}

// ---------------------------------------------------------------- findings
// thresholds (tuned 2026-12-15 on heart, terrainviewer and ocean films; world-taste's where noted)
export const T = { blank: 0.025, flat: 0.09, range: 0.28, clipped: 6, crushed: 12, sat: 0.68, band: 12, detail: 30, sep: 0.035, oneHue: 88, blinkLook: 0.05, blinkFail: 0.5, seekMean: 2, seekBig: 1 };
export function judge(shot, opts = {}) {
  const m = shot.m, must = [], look = [], tag = `[${shot.name}]`;
  if (m.contrast < T.blank && m.detail < 10) { must.push(`${tag} the frame is almost one flat colour (contrast ${m.contrast}): a blank or broken render`); return { must, look }; }
  if (m.contrast < T.flat || (m.range < T.range && !shot.orbit)) look.push(`${tag} flat lighting: contrast ${m.contrast}, tonal range ${m.range} (5-95 %); give the light one clear direction, darker shadow sides, a rim`);
  if (m.clipped > T.clipped) look.push(`${tag} ${m.clipped} % of the frame is blown-out white: lower the exposure before touching bloom`);
  if (m.crushed > T.crushed && !opts.dark) look.push(`${tag} ${m.crushed} % of the frame is near black: shadows are crushed (fill light, a lighter background or a lifted black level)`);
  if (m.saturation > T.sat) look.push(`${tag} very saturated (${m.saturation}): real scenes rarely go this hot outside neon`);
  if (!shot.orbit && m.detail < T.detail) look.push(`${tag} an empty frame: only ${m.detail} % of it has any detail; move closer, add a foreground or set dressing`);
  if (m.band > T.band) look.push(`${tag} banding: ${m.band} % of the frame is flat steps of one to three levels (dither the gradient, add grain or use a float target)`);
  if (!shot.orbit && m.colourful > 30 && m.oneHue > T.oneHue && m.contrast < 0.16) look.push(`${tag} one colour everywhere: ${m.oneHue} % of the colour is one hue; add a second, opposite hue (warm key against cool fill)`);
  if (m.green > 15 && m.greenHueSpread !== null && m.greenHueSpread < 9 && m.greenLightSpread < 0.07) look.push(`${tag} foliage is one uniform green (hue spread ${m.greenHueSpread} deg): vary hue and brightness per plant`);
  if (shot.planes && shot.planes.sep !== null && shot.planes.sep < T.sep) look.push(`${tag} no depth: near and far ${shot.planes.how === 'depth' ? 'planes' : 'tones'} differ by only ${shot.planes.sep} in brightness, contrast and colour; add haze or fog that lifts the distance, light the subject apart from the background`);
  if (opts.preset && !shot.orbit) {
    const b = opts.preset.bands;
    if (m.brightness < b.brightness[0] || m.brightness > b.brightness[1]) look.push(`${tag} brightness ${m.brightness} is outside ${opts.preset.name}'s ${b.brightness.join('-')}`);
    if (m.contrast < b.contrastMin) look.push(`${tag} contrast ${m.contrast} is under ${opts.preset.name}'s ${b.contrastMin}`);
    if (m.saturation < b.saturation[0] || m.saturation > b.saturation[1]) look.push(`${tag} saturation ${m.saturation} is outside ${opts.preset.name}'s ${b.saturation.join('-')}`);
    if (b.warm === 'warm' && m.warmth < 0) look.push(`${tag} the light reads cool (warmth ${m.warmth}); ${opts.preset.name} is warm`);
    if (b.warm === 'cool' && m.warmth > 0.05) look.push(`${tag} the light reads warm (warmth ${m.warmth}); ${opts.preset.name} is cool`);
  }
  if (opts.refs && !shot.orbit) {
    const r = opts.refs, db = m.brightness - r.brightness, dc = m.contrast - r.contrast, ds = m.saturation - r.saturation;
    if (Math.abs(db) > 0.12) look.push(`${tag} ${db > 0 ? 'brighter' : 'darker'} than the references (${m.brightness} against ${r.brightness})`);
    if (dc < -0.05) look.push(`${tag} flatter than the references (contrast ${m.contrast} against ${r.contrast})`);
    if (Math.abs(ds) > 0.15) look.push(`${tag} ${ds > 0 ? 'more' : 'less'} saturated than the references (${m.saturation} against ${r.saturation})`);
  }
  return { must, look };
}

// ---------------------------------------------------------------- pictures through ffmpeg
const FF = process.env.FFMPEG || 'ffmpeg';
function haveFfmpeg() { const r = spawnSync(FF, ['-version'], { stdio: 'ignore' }); return !r.error && r.status === 0; }
function decode(buf) {
  let w, h;
  if (buf[0] === 0x89 && buf[1] === 0x50) { w = buf.readUInt32BE(16); h = buf.readUInt32BE(20); }
  const r = spawnSync(FF, ['-v', 'error', '-i', '-', '-frames:v', '1', ...(w ? [] : ['-vf', 'scale=960:-2']), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { input: buf, maxBuffer: 1 << 29 });
  if (r.status || r.error) fail('ffmpeg could not read a picture: ' + String(r.stderr || r.error).trim().split('\n').pop());
  if (!w) { // a reference photo (jpg): ask for its size after the scale
    const p = spawnSync(FF, ['-v', 'error', '-i', '-', '-frames:v', '1', '-vf', 'scale=960:-2', '-f', 'image2pipe', '-c:v', 'png', '-'], { input: buf, maxBuffer: 1 << 28 });
    w = p.stdout.readUInt32BE(16); h = p.stdout.readUInt32BE(20);
  }
  return { w, h, rgb: new Uint8Array(r.stdout.buffer, r.stdout.byteOffset, w * h * 3) };
}
function refsMetrics(dir) {
  if (!fs.existsSync(dir)) fail(`--refs folder not found: ${path.resolve(dir)}`);
  const files = []; const look = (d, deep) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory() && deep) look(p, false); else if (/\.(jpe?g|png|webp)$/i.test(e.name)) files.push(p); } };
  look(dir, true); if (!files.length) fail(`no jpg, png or webp pictures in --refs ${path.resolve(dir)}`);
  const ms = files.map(f => measure(decode(fs.readFileSync(f)))), avg = k => +(ms.reduce((a, m) => a + m[k], 0) / ms.length).toFixed(3);
  return { count: files.length, brightness: avg('brightness'), contrast: avg('contrast'), saturation: avg('saturation') };
}

// ---------------------------------------------------------------- the page side (runs in the frame the hook found)
// W.__odyWC: views around the subject, a depth map, floating objects, coplanar surfaces. three comes from the page's
// own import map (the same copy the film uses), else from the bundled file.
const PAGE = `(function(W, URL3){
  var reg = W.__ody3, T = null;
  function three(){ if (T) return Promise.resolve(T); return W.eval('import("three")').catch(function(){ return W.eval('import(' + JSON.stringify(URL3) + ')'); }).then(function(m){ T = m; return m; }); }
  function items(m){ var out = []; m.scene.updateMatrixWorld(true); m.scene.traverseVisible(function(o){ if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return; var g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); var b = g.boundingBox.clone().applyMatrix4(o.matrixWorld); if (!isFinite(b.min.x) || !isFinite(b.max.x)) return; var s = b.getSize(new T.Vector3()); out.push({ o: o, b: b, s: s, d: s.length() }); }); return out; }
  function subject(list){ var ds = list.map(function(i){ return i.d; }).sort(function(a, b){ return a - b; }), cut = (ds[Math.floor(ds.length * 0.75)] || 1) * 12, box = new T.Box3(); list.forEach(function(i){ if (i.d <= cut && i.d > 0) box.union(i.b); }); if (box.isEmpty()) list.forEach(function(i){ box.union(i.b); }); return box; }
  function names(o){ var p = [], x = o; while (x && p.length < 3) { if (x.name) p.unshift(x.name); x = x.parent; } return p.join('/') || o.type + '#' + o.id; }
  function related(a, b){ var x = a; while (x) { if (x === b) return true; x = x.parent; } x = b; while (x) { if (x === a) return true; x = x.parent; } return false; }
  W.__odyWC = {
    info: function(){ var m = reg.main(); if (!m) return null; var lights = 0; m.scene.traverseVisible(function(o){ if (o.isLight) lights++; });
      var bg = m.scene.background; return { rev: reg.rev, meshes: m.meshes, renderers: reg.renderers.length, camera: m.camera.type, fov: m.camera.fov || null, near: m.camera.near, far: m.camera.far, lights: lights,
        fog: m.scene.fog ? (m.scene.fog.isFogExp2 ? 'exp2 ' + m.scene.fog.density : 'linear ' + m.scene.fog.near + '-' + m.scene.fog.far) : null, background: bg ? (bg.isColor ? '#' + bg.getHexString() : bg.isTexture ? 'texture' : 'other') : null,
        environment: !!m.scene.environment, toneMapping: m.renderer.toneMapping, exposure: m.renderer.toneMappingExposure, shadows: !!(m.renderer.shadowMap && m.renderer.shadowMap.enabled) }; },
    view: function(i, n){ return three().then(function(){ var m = reg.main(); if (!m) return 'no scene';
      var list = items(m), box = subject(list); if (box.isEmpty()) return 'empty scene';
      var c = m.camera, cam = c.clone(), ctr = box.getCenter(new T.Vector3()), rad = box.getSize(new T.Vector3()).length() / 2, wp = c.getWorldPosition(new T.Vector3());
      var az = Math.atan2(wp.x - ctr.x, wp.z - ctr.z) + i * 2 * Math.PI / n, el = 0.35, fov = (cam.isPerspectiveCamera ? cam.fov : 50) * Math.PI / 180, dist = rad / Math.sin(fov / 2) * 0.85;
      cam.position.set(ctr.x + dist * Math.cos(el) * Math.sin(az), ctr.y + dist * Math.sin(el), ctr.z + dist * Math.cos(el) * Math.cos(az));
      cam.near = Math.max(dist / 2000, Math.min(c.near, dist / 10)); cam.far = Math.max(c.far, dist * 6); cam.up.set(0, 1, 0); cam.lookAt(ctr); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
      var r = m.renderer; reg.hold = false; r.setRenderTarget(null); reg.full(r, T.Vector4, function(){ r.__odyRender.call(r, m.scene, cam); }); reg.hold = true; return 'ok'; }); },
    depth: function(w, h){ return three().then(function(){ var m = reg.main(); if (!m) return null; var r = m.renderer, s = m.scene;
      var mat = new T.ShaderMaterial({ vertexShader: 'varying float vz; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vz = -mv.z; gl_Position = projectionMatrix * mv; }', fragmentShader: 'varying float vz; void main(){ gl_FragColor = vec4(vz, 0.0, 0.0, 1.0); }', side: T.DoubleSide });
      var rt = new T.WebGLRenderTarget(w, h, { type: T.FloatType }), bg = s.background, fog = s.fog, ov = s.overrideMaterial, cc = r.getClearColor(new T.Color()), ca = r.getClearAlpha(), prev = r.getRenderTarget();
      var held = reg.hold; reg.hold = false; s.background = null; s.fog = null; s.overrideMaterial = mat; r.setClearColor(0x000000, 0); reg.full(r, T.Vector4, function(){ r.setRenderTarget(rt); r.clear(); r.__odyRender.call(r, s, m.camera); });
      var buf = new Float32Array(w * h * 4); r.readRenderTargetPixels(rt, 0, 0, w, h, buf);
      s.background = bg; s.fog = fog; s.overrideMaterial = ov; r.setClearColor(cc, ca); r.setRenderTarget(prev); rt.dispose(); mat.dispose(); reg.hold = held;
      var out = new Array(w * h); for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) { var v = buf[((h - 1 - y) * w + x) * 4]; out[y * w + x] = v > 0 && isFinite(v) ? +v.toPrecision(4) : 0; } return out; }); },
    floating: function(){ return three().then(function(){ var m = reg.main(); if (!m) return null; var list = items(m).filter(function(i){ return !i.o.isInstancedMesh && !i.o.isSkinnedMesh && i.d > 0; });
      var all = new T.Box3(); list.forEach(function(i){ all.union(i.b); }); var size = all.getSize(new T.Vector3()).length(), rc = new T.Raycaster(), down = new T.Vector3(0, -1, 0), up = new T.Vector3(0, 1, 0), out = [];
      var cands = list.slice().sort(function(a, b){ return b.d - a.d; }).slice(0, 150);
      cands.forEach(function(a){ if (a.d < size * 0.004) return; var others = list.filter(function(b){ return b !== a && !related(a.o, b.o); }).map(function(b){ return b.o; });
        var p = new T.Vector3((a.b.min.x + a.b.max.x) / 2, a.b.min.y + a.s.y * 0.001, (a.b.min.z + a.b.max.z) / 2); rc.set(p, down); rc.far = size; var hit = rc.intersectObjects(others, false)[0];
        if (!hit) return; if (hit.face) { var nw = hit.face.normal.clone().transformDirection(hit.object.matrixWorld); if (nw.y < 0.3) return; } var gap = hit.distance, under = list.find(function(b){ return b.o === hit.object; });
        if (!under || Math.max(under.s.x, under.s.z) < Math.max(a.s.x, a.s.z) * 1.5) return;
        if (gap < Math.max(size * 0.01, a.d * 0.08)) return;
        rc.set(new T.Vector3(p.x, a.b.max.y - a.s.y * 0.001, p.z), up); rc.far = a.d * 0.25; if (rc.intersectObjects(others, false).length) return;
        out.push({ name: names(a.o), gap: +gap.toPrecision(3), size: +a.d.toPrecision(3), over: names(under.o) }); });
      return { checked: cands.length, size: +size.toPrecision(3), floating: out.slice(0, 8), more: Math.max(0, out.length - 8) }; }); },
    coplanar: function(){ return three().then(function(){ var m = reg.main(); if (!m) return null; var flat = [], rc = new T.Raycaster();
      // real overlap, not boxes overlapping: some point of a 7 x 7 grid over the shared box lies on both faces (two rooms'
      // floors meeting at a wall have boxes that touch but no point in common); rays come from both sides (one-sided faces)
      var both = function(A, B, lo, hi){ var ks = ['x', 'y', 'z'].filter(function(k){ return k !== A.k; }), span = Math.max(A.mx, B.mx);
        for (var u = 0; u < 7; u++) for (var v = 0; v < 7; v++) { var p = new T.Vector3(); p[ks[0]] = lo[ks[0]] + (hi[ks[0]] - lo[ks[0]]) * (u + 0.5) / 7; p[ks[1]] = lo[ks[1]] + (hi[ks[1]] - lo[ks[1]]) * (v + 0.5) / 7;
          var on = function(o){ for (var s = -1; s <= 1; s += 2) { var q = p.clone(), d = new T.Vector3(); q[A.k] = A.at - s * span; d[A.k] = s; rc.set(q, d); rc.far = span * 2; var h = rc.intersectObject(o, false)[0]; if (h && Math.abs(h.point[A.k] - A.at) <= span * 1e-3) return true; } return false; };
          if (on(A.i.o) && on(B.i.o)) return true; }
        return false; };
      items(m).forEach(function(i){ var mt = i.o.material; if (Array.isArray(mt)) mt = mt[0]; if (!mt || mt.transparent || mt.depthTest === false || mt.depthWrite === false || mt.polygonOffset) return; var mx = Math.max(i.s.x, i.s.y, i.s.z); if (!(mx > 0)) return;
        ['x', 'y', 'z'].forEach(function(k){ if (i.s[k] <= mx * 1e-4) flat.push({ i: i, k: k, at: (i.b.min[k] + i.b.max[k]) / 2, mx: mx }); }); });
      var out = [];
      for (var a = 0; a < flat.length && out.length < 8; a++) for (var b = a + 1; b < flat.length && out.length < 8; b++) { var A = flat[a], B = flat[b]; if (A.k !== B.k || related(A.i.o, B.i.o)) continue;
        // the gap allowed scales with the smaller face (a floor a centimetre over a 50 m ground is fine; two tiles at one height are not)
        if (Math.abs(A.at - B.at) > Math.min(A.mx, B.mx) * 2e-4) continue; var area = 1, small = 1, lo = {}, hi = {};
        ['x', 'y', 'z'].forEach(function(k){ if (k === A.k) return; lo[k] = Math.max(A.i.b.min[k], B.i.b.min[k]); hi[k] = Math.min(A.i.b.max[k], B.i.b.max[k]); area *= Math.max(0, hi[k] - lo[k]); small *= Math.min(A.i.s[k], B.i.s[k]); });
        if (!(area > small * 0.01) || !both(A, B, lo, hi)) continue;
        out.push({ a: names(A.i.o), b: names(B.i.o), axis: A.k, at: +A.at.toPrecision(4) }); }
      return { planes: flat.length, pairs: out }; }); }
  };
  return true;
})`;

// ---------------------------------------------------------------- check
async function check(rest) {
  const allowed = ['views', 'at', 'out', 'size', 'preset', 'refs', 'strict'], a = { _: [] };
  for (let i = 0; i < rest.length; i++) { const k = rest[i]; if (!k.startsWith('--')) { a._.push(k); continue; } const n = k.slice(2); if (!allowed.includes(n)) fail(`unknown flag ${k}; check takes --${allowed.join(', --')}`); if (n === 'strict') a.strict = true; else { const v = rest[++i]; if (v === undefined || v.startsWith('--')) fail(`${k} needs a value`); a[n] = v; } }
  const film = a._[0]; if (!film) fail('usage: node scripts/worldcheck.mjs check <film.html> [--views 3] [--at 1,4] [--out <folder>]');
  if (a._.length > 1) fail(`one film at a time; got ${a._.length}: ${a._.join(', ')}`);
  if (!fs.existsSync(film)) fail('film page not found: ' + path.resolve(film));
  const views = a.views === undefined ? 3 : +a.views; if (!Number.isInteger(views) || views < 1 || views > 8) fail('--views must be a whole number from 1 to 8');
  let at = null; if (a.at !== undefined) { at = a.at.split(',').map(Number); if (!at.length || at.some(t => !(t >= 0))) fail('--at must be times in seconds, like 1.5,4,9'); }
  let size = null; if (a.size !== undefined) { const m = /^(\d{2,5})x(\d{2,5})$/.exec(a.size); if (!m) fail('--size must look like 1920x1080'); size = [+m[1], +m[2]]; }
  const preset = a.preset === undefined ? null : PRESETS.find(p => p.name === a.preset); if (a.preset !== undefined && !preset) fail(`no preset "${a.preset}"; node scripts/worldcheck.mjs presets lists them`);
  if (!haveFfmpeg()) fail('ffmpeg is not installed (worldcheck reads its screenshots with it); run doctor.mjs to see how to get it');
  const refs = a.refs ? refsMetrics(a.refs) : null;
  const out = path.resolve(a.out || path.join(path.dirname(path.resolve(film)), 'worldcheck')), shotsDir = path.join(out, 'shots');
  fs.mkdirSync(shotsDir, { recursive: true });
  const { openPage } = await import('./browser.mjs');
  const url = pathToFileURL(path.resolve(film)).href, URL3 = pathToFileURL(threePath()).href;
  const t0 = Date.now(), b = await openPage(url, size ? size[0] : 1920, size ? size[1] : 1080, { init: [hookScript({})], args: ['--allow-file-access-from-files'] });
  const report = { film: path.resolve(film), at: new Date().toISOString(), shots: [], must: [], look: [], notes: [] };
  let info = null, depthW = 0, depthH = 0, times = [];
  try {
    for (let i = 0; ; i++) { if (b.errors.length) fail('the film page stopped with an error: ' + b.errors[0]); if (await b.run('!!window.film').catch(() => false)) break; if (i > 300) fail('the page never set window.film (is it a film page?)'); await new Promise(r => setTimeout(r, 100)); }
    await b.run('Promise.all([document.fonts.ready, window.film.ready]).then(()=>1)');
    await b.run('window.paint=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1)))),1');
    if (!size) { // the size the film draws at: its biggest canvas or iframe
      const s = await b.run(`(()=>{let best=[0,0];for(const e of document.querySelectorAll('canvas,iframe')){const r=e.getBoundingClientRect();if(r.width*r.height>best[0]*best[1])best=[Math.round(r.width),Math.round(r.height)]}return best})()`);
      size = s[0] >= 64 && s[1] >= 64 ? s : [1920, 1080];
      if (size[0] !== 1920 || size[1] !== 1080) await b.send('Emulation.setDeviceMetricsOverride', { width: size[0], height: size[1], deviceScaleFactor: 1, mobile: false });
    }
    const seconds = +(await b.run('film.seconds')) || 0, fps = +(await b.run('film.fps||24')) || 24;
    times = (at || [0.1, 0.5, 0.9].map(f => f * seconds)).map(t => Math.round(Math.min(t, Math.max(0, seconds - 1 / fps)) * fps) / fps);
    const release = `(()=>{(function w(x){try{if(x.__ody3)x.__ody3.hold=false;for(let i=0;i<x.frames.length;i++)w(x.frames[i])}catch(e){}})(window);return 1})()`;
    const draw = async t => { await b.run(release); await b.run(`Promise.resolve(film.draw(${t})).then(paint)`); };
    const shot = async name => { const buf = await b.shot(); const f = path.join(shotsDir, name + '.png'); fs.writeFileSync(f, buf); return { buf, file: f }; };
    const pageOk = async () => b.run(`(()=>{const W=${FIND};if(!W)return false;if(!W.__odyWC)(${PAGE})(W,${JSON.stringify(URL3)});return true})()`);
    const inPage = expr => b.run(`(()=>{const W=${FIND};return W&&W.__odyWC?Promise.resolve(W.__odyWC.${expr}):null})()`);
    const grid = [];
    for (const [ti, t] of times.entries()) {
      const row = [], label = `t${t.toFixed(2)}`;
      await draw(t);
      const f = await shot(`${label}-film`); row.push(f.file);
      const s = { name: `${label} film`, t, view: 1, file: f.file, img: decode(f.buf) };
      const found = await pageOk().catch(() => false);
      if (found && !info) { info = await inPage('info()').catch(() => null); depthW = Math.min(320, size[0]); depthH = Math.round(depthW * size[1] / size[0]); }
      if (found) { const d = await inPage(`depth(${depthW},${depthH})`).catch(e => { report.notes.push('depth map: ' + e.message.split('\n')[0]); return null; }); s.depth = d; }
      report.shots.push(s);
      if (found && ti === Math.floor(times.length / 2)) {
        report.floating = await inPage('floating()').catch(e => ({ error: e.message.split('\n')[0] }));
        report.coplanar = await inPage('coplanar()').catch(e => ({ error: e.message.split('\n')[0] }));
      }
      for (let v = 2; v <= views; v++) {
        if (!found) { if (ti === 0) report.notes.push(`views 2-${views} skipped: the hook found no three.js scene (only the film's own camera was shot)`); break; }
        const r = await inPage(`view(${v - 1},${views})`).catch(e => 'error: ' + e.message.split('\n')[0]);
        if (r !== 'ok') { if (ti === 0) report.notes.push(`view ${v}: ${r}`); continue; }
        await b.run('paint()'); const g = await shot(`${label}-view${v}`); row.push(g.file);
        report.shots.push({ name: `${label} view${v}`, t, view: v, file: g.file, img: decode(g.buf), orbit: true });
      }
      grid.push(row);
    }
    // flicker: three frames in a row at the middle time; seek: the first time drawn again after the others
    const tm = times[Math.floor(times.length / 2)], fr = [];
    let fw = 0; for (let k = 0; k < 3; k++) { await draw(tm + k / fps); const im = decode(await b.shot()); fw = im.w; fr.push(grey(im)); }
    report.blink = blink(fr[0], fr[1], fr[2], fw);
    await draw(times[0]); const again = grey(decode(await b.shot())), first = report.shots.find(s => s.view === 1);
    report.seek = diff(grey(first.img), again);
    report.info = info; report.size = size; report.seconds = seconds; report.fps = fps; report.times = times; report.secondsTaken = Math.round((Date.now() - t0) / 1000);
    if (b.errors.length) report.must.push(`the page threw ${b.errors.length} error(s); first: ${b.errors[0]}`);
    // write the sheet: rows = times, columns = views
    const cols = Math.max(...grid.map(r => r.length)), list = path.join(out, 'sheet.txt');
    const tiles = grid.flatMap(r => r.concat(Array(cols - r.length).fill(r[0])));
    fs.writeFileSync(list, tiles.map(f => `file '${f.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'));
    const tw = Math.min(640, Math.round(1920 / cols)), sheet = path.join(out, 'sheet.jpg');
    const sr = spawnSync(FF, ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-vf', `scale=${tw}:-2,tile=${cols}x${grid.length}:padding=4:color=white`, '-frames:v', '1', '-q:v', '3', sheet]);
    fs.rmSync(list, { force: true });
    report.sheet = sr.status ? null : sheet;
  } finally { await b.close(); }
  // measure and judge
  const dark = info && info.background && /^#/.test(info.background) && L(...hex(info.background).map(v => v * 255)) < 0.03; // a black stage is chosen, not crushed
  for (const s of report.shots) {
    s.m = measure(s.img); s.m.band = banding(grey(s.img), s.img.w, s.img.h);
    s.planes = s.orbit ? null : planes(s.img, s.depth, depthW, depthH);
    // views 2..n are framings made by the check, not frames of the film: shown and measured, never judged
    if (!s.orbit) { const j = judge(s, { preset: preset && presetFull(preset), refs, dark }); report.must.push(...j.must); report.look.push(...j.look); }
    delete s.img; delete s.depth;
  }
  if (report.blink > T.blinkFail) report.must.push(`${report.blink} % of the pixels blink on and off between three frames in a row at ${+times[Math.floor(times.length / 2)].toFixed(2)} s: z-fighting or unseeded noise`);
  else if (report.blink > T.blinkLook) report.look.push(`${report.blink} % of the pixels blink between three frames in a row: look for z-fighting (coplanar faces, a near plane too close) or noise that is not seeded`);
  if (report.seek.mean > T.seekMean || report.seek.big > T.seekBig) report.must.push(`drawing ${+times[0].toFixed(2)} s again after the other times gives a different picture (mean difference ${report.seek.mean} levels, ${report.seek.big} % of pixels changed a lot): draw(t) must not depend on what was drawn before`);
  if (report.floating && report.floating.floating && report.floating.floating.length) report.look.push(`floating: ${report.floating.floating.map(f => `${f.name} hangs ${f.gap} above ${f.over}`).join('; ')}${report.floating.more ? ` and ${report.floating.more} more` : ''} (put it on the ground or give it a contact shadow, unless it flies)`);
  if (report.coplanar && report.coplanar.pairs && report.coplanar.pairs.length) report.look.push(`coplanar faces that will z-fight: ${report.coplanar.pairs.map(p => `${p.a} and ${p.b} (${p.axis} = ${p.at})`).join('; ')} (move one by a hair, or polygonOffset)`);
  if (preset) report.preset = preset.name; if (refs) report.refs = refs;
  report.verdict = report.must.length ? 'FAIL' : report.look.length ? 'LOOK' : 'PASS';
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1));
  // print
  const I = report.info;
  console.log(`worldcheck: ${path.basename(path.dirname(report.film))}/${path.basename(report.film)} at ${report.size.join('x')}, ${report.seconds} s, took ${report.secondsTaken} s`);
  console.log(I ? `scene: three r${I.rev || '?'}, ${I.meshes} meshes, ${I.lights} lights, ${I.camera}${I.fov ? ' fov ' + Math.round(I.fov) : ''}, fog ${I.fog || 'none'}, background ${I.background || 'none'}${I.environment ? ', environment map' : ''}, exposure ${I.exposure}, shadows ${I.shadows ? 'on' : 'off'}` : 'scene: not reached (no three.js renderer seen by the hook; picture checks only)');
  console.log('shot              bright contr range  sat  clip% crush% band% detail% hue% depth');
  for (const s of report.shots) { const m = s.m; console.log(`${s.name.padEnd(17)} ${String(m.brightness).padEnd(6)} ${String(m.contrast).padEnd(5)} ${String(m.range).padEnd(5)} ${String(m.saturation).padEnd(5)} ${String(m.clipped).padEnd(5)} ${String(m.crushed).padEnd(6)} ${String(m.band).padEnd(5)} ${String(m.detail).padEnd(7)} ${String(m.oneHue).padEnd(4)} ${s.planes ? (s.planes.sep === null ? s.planes.how : s.planes.sep + ' (' + s.planes.how + ')') : '-'}`); }
  console.log(`flicker: ${report.blink} % blink; seek: ${report.seek.mean} mean levels, ${report.seek.big} % changed${report.floating && !report.floating.error ? `; floating: ${report.floating.floating.length} of ${report.floating.checked} checked` : ''}${report.coplanar && !report.coplanar.error ? `; coplanar pairs: ${report.coplanar.pairs.length} of ${report.coplanar.planes} flat faces` : ''}`);
  for (const n of report.notes) console.log('note: ' + n);
  for (const m of report.must) console.log('MUST FIX ' + m);
  for (const m of report.look) console.log('LOOK     ' + m);
  if (report.sheet) console.log(`sheet: ${q(report.sheet)} (rows = times ${times0(report)}, columns = the film camera${views > 1 ? ' then views 2-' + views + ' (framed by the check, not judged)' : ''})`);
  console.log(`report: ${q(path.join(out, 'report.json'))}`);
  console.log(`verdict: ${report.verdict}${report.verdict === 'PASS' ? ': nothing measurable is wrong; the numbers find broken renders, your eyes find slop (look at the sheet)' : report.verdict === 'LOOK' ? `: ${report.look.length} thing(s) to look at on the sheet` : `: ${report.must.length} thing(s) must be fixed`}`);
  if (report.verdict === 'FAIL' || (a.strict && report.verdict === 'LOOK')) process.exitCode = 2;
  return report;
}
const times0 = r => r.times.map(t => +t.toFixed(2) + ' s').join(', ');

// ---------------------------------------------------------------- self-test
function img(w, h, f) { const rgb = new Uint8Array(w * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = f(x, y), j = (y * w + x) * 3; rgb[j] = c[0]; rgb[j + 1] = c[1]; rgb[j + 2] = c[2]; } return { w, h, rgb }; }
async function selfTest() {
  let n = 0; const ok = (c, m) => { if (!c) throw Error(`${ME} self-test failed: ${m}`); n++; };
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
  // a lit scene: a gradient sky with grain, a darker ground with texture, a bright subject
  const good = img(320, 180, (x, y) => { const g = rnd() * 14 - 7; if (y < 80) return [150 + y * 0.6 + g, 180 + y * 0.4 + g, 230 + g]; if (x > 130 && x < 190 && y < 150) return [230 + g, 160 + g, 90 + g]; return [50 + (x * 7 % 47) + g, 90 + (y * 5 % 31) + g, 40 + (x * 3 % 29) + g]; });
  const blank = img(320, 180, () => [40, 40, 44]);
  const flat = img(320, 180, () => { const v = 110 + rnd() * 30; return [v, v + 2, v - 2]; });
  const banded = img(320, 180, (x, y) => { const v = Math.floor(y / 180 * 24) + 60; return [v, v, v + 2]; });
  const crushed = img(320, 180, (x, y) => (x < 200 ? [2, 2, 3] : [200, 150 + (y % 9), 90]));
  const oneHue = img(320, 180, (x, y) => [20, 60 + (x % 40), 160 + (y % 30)]);
  const mg = measure(good), J = s => judge({ name: 'x', m: { ...measure(s), band: banding(grey(s), s.w, s.h) }, planes: planes(s) });
  ok(J(good).must.length === 0 && J(good).look.length === 0, 'a lit, textured frame passes: ' + JSON.stringify(J(good)));
  ok(J(blank).must.length === 1 && /blank/.test(J(blank).must[0]), 'a one-colour frame must be fixed');
  ok(J(flat).must.length === 0 && J(flat).look.some(l => /flat lighting/.test(l)), 'a low-contrast frame is flat lighting, not blank');
  ok(banding(grey(banded), 320, 180) > 50 && J(banded).look.some(l => /banding/.test(l)), 'a stepped gradient is banding');
  ok(banding(grey(good), 320, 180) < T.band, 'a grainy gradient is not banding');
  ok(banding(grey(blank), 320, 180) === 0, 'a flat fill has no steps');
  ok(J(crushed).look.some(l => /near black/.test(l)), 'crushed blacks are seen');
  ok(judge({ name: 'x', m: { ...measure(crushed), band: 0 } }, { dark: true }).look.every(l => !/near black/.test(l)), 'a chosen black stage is not crushed');
  ok(measure(oneHue).oneHue > 95 && J(oneHue).look.some(l => /one colour/.test(l)), 'one hue everywhere is seen');
  ok(mg.oneHue < 80 && mg.detail > 60, 'the good frame has several hues and detail');
  // blink and seek
  const a = grey(good), bb = Uint8Array.from(a), c = Uint8Array.from(a); for (let i = 0; i < bb.length; i += 50) bb[i] = bb[i] > 128 ? 0 : 255;
  ok(blink(a, bb, c) > 1.5 && blink(a, a, a) === 0, 'blinking pixels are counted, still ones are not');
  const moving = grey(img(320, 180, (x, y) => [(x + 3) * 2 % 256, 0, 0])), moving2 = grey(img(320, 180, (x, y) => [(x + 6) * 2 % 256, 0, 0])), moving0 = grey(img(320, 180, (x) => [x * 2 % 256, 0, 0]));
  ok(blink(moving0, moving, moving2) < T.blinkLook, 'steady motion does not blink');
  ok(blink(a, bb, c, 320) > 1.5, 'blinking pixels are still counted when nearby pixels are compared');
  // a thin bright line on a flat grey moving 3 pixels a frame: every pixel it crosses is lit in the middle frame only, the
  // pattern the old count took for blinking; compared with its neighbours it is motion
  const line = o => grey(img(320, 180, (x, y) => (Math.abs(x - 100 - (y >> 4) - o) < 1.5 ? [250, 250, 250] : [90, 90, 90])));
  ok(blink(line(0), line(3), line(6)) > 0.5 && blink(line(0), line(3), line(6), 320) === 0, 'a thin line moving three pixels a frame is motion, not blinking: ' + blink(line(0), line(3), line(6)) + ' % by the old count, ' + blink(line(0), line(3), line(6), 320) + ' % now');
  ok(diff(a, a).mean === 0 && diff(a, bb).big > 1, 'seek difference');
  // depth planes: hazy distance separates, a flat world with the same tone near and far does not
  const dw = 32, dh = 18, depth = Array.from({ length: dw * dh }, (_, i) => 1 + Math.floor(i / dw) * 3);
  const hazy = img(320, 180, (x, y) => { const v = 60 + y; return [v, v, v + 10]; }), same = img(320, 180, (x, y) => { const v = 100 + ((x * 13 + y * 7) % 9); return [v, v, v]; });
  ok(planes(hazy, depth, dw, dh).sep > T.sep && planes(hazy, depth, dw, dh).how === 'depth', 'near and far planes apart: ' + JSON.stringify(planes(hazy, depth, dw, dh)));
  ok(planes(same, depth, dw, dh).sep < T.sep, 'near and far planes alike are flagged');
  ok(planes(same, Array(dw * dh).fill(5), dw, dh).how === 'depth: one plane', 'one plane is not judged');
  // presets
  ok(PRESETS.length === 20 && new Set(PRESETS.map(p => p.name)).size === 20, '20 presets with unique names');
  const pf = presetFull(PRESETS[0]); ok(pf.lens.fov === 37.8 && pf.bands.warm === 'warm' && pf.bands.brightness[0] === 0.2, 'preset numbers: 35 mm = 37.8 deg, golden coast is warm');
  ok(presetFull(PRESETS.find(p => p.name === 'neon-rain')).bands.warm === 'cool', 'neon rain is cool');
  ok(judge({ name: 'x', m: { ...mg, band: 0 } }, { preset: presetFull(PRESETS.find(p => p.name === 'neon-rain')) }).look.some(l => /brightness/.test(l)), 'a day frame is outside the night preset');
  // the browser part: a clean three.js film and a broken one
  const { findBrowser } = await import('./browser.mjs');
  let skipped = null;
  if (!findBrowser()) skipped = 'no Chrome or Edge'; else if (!haveFfmpeg()) skipped = 'no ffmpeg';
  if (!skipped) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "worldcheck 'test' ")), U3 = pathToFileURL(threePath()).href;
    const page = broken => `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#000}canvas{display:block}</style>
<script type="importmap">{"imports":{"three":${JSON.stringify(U3)}}}</script></head><body><script type="module">
import * as THREE from 'three';
const W = 480, H = 270, r = new THREE.WebGLRenderer({ antialias: true }); r.setSize(W, H); document.body.appendChild(r.domElement);
r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true;
// seeded grain on the sky and the ground, as a finished film has (flat fills band)
let g = 3; const grain = (w, h, f) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'), d = x.createImageData(w, h); for (let i = 0; i < w * h; i++) { const [r, gg, b] = f(i % w, Math.floor(i / w)), n = ((g = g * 16807 % 2147483647) / 2147483647 - 0.5) * 18; d.data[i * 4] = r + n; d.data[i * 4 + 1] = gg + n; d.data[i * 4 + 2] = b + n; d.data[i * 4 + 3] = 255; } x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
const s = new THREE.Scene(); s.background = grain(480, 270, (x, y) => [130 + y * 0.25, 165 + y * 0.2, 220]); s.fog = new THREE.FogExp2('#c8d4e0', 0.03);
const cam = new THREE.PerspectiveCamera(38, W / H, 0.1, 200);
s.add(new THREE.HemisphereLight('#a3c3e6', '#6b5a3a', 1.2)); const sun = new THREE.DirectionalLight('#ffd9a3', 2.6); sun.position.set(5, 8, 3); sun.castShadow = true; s.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60, 30, 30), new THREE.MeshStandardMaterial({ color: '#ffffff', map: (() => { const t = grain(256, 256, () => [107, 122, 58]); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(8, 8); return t; })() })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.name = 'ground'; s.add(ground);
let k = 1; const rnd = () => (k = k * 16807 % 2147483647) / 2147483647;
for (let i = 0; i < 40; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4 + rnd() * 2, 0.6), new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(0.05 + rnd() * 0.5, 0.5, 0.45) })); b.position.set((rnd() - 0.5) * 30, 0, -rnd() * 30); b.position.y = b.geometry.parameters.height / 2; b.castShadow = true; s.add(b); }
const hero = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshStandardMaterial({ color: '#e07a3a', roughness: 0.4 })); hero.name = 'hero'; hero.castShadow = true; s.add(hero);
${broken ? `hero.position.y = 4; const z1 = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ color: '#ff0000' })); z1.rotation.x = -Math.PI / 2; z1.position.set(4, 0, 2); z1.name = 'decal'; s.add(z1);
const z2 = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ color: '#0000ff' })); z2.rotation.x = -Math.PI / 2; z2.position.set(4.5, 0, 2.5); z2.name = 'decal2'; s.add(z2);
let calls = 0;` : `hero.position.y = 1;
// two room floors meeting at a wall, a centimetre over the ground: their boxes touch but no point lies on both, and a
// centimetre is plenty over a 60 m ground (the old check called both pairs z-fighting)
for (const x of [-4, 0]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshStandardMaterial({ color: '#8a7a66' })); f.rotation.x = -Math.PI / 2; f.position.set(x, 0.01, -12); f.name = 'floor' + x; s.add(f); }`}
function draw(t) { ${broken ? 'calls++; hero.material.color.setHSL((calls * 0.13) % 1, 0.7, 0.5);' : ''} cam.position.set(Math.sin(t * 0.2) * 9, 3.2, 9 + Math.cos(t * 0.2) * 2); cam.lookAt(0, 1, 0); r.render(s, cam); }
window.film = { seconds: 4, fps: 24, ready: Promise.resolve(), draw };
</script></body></html>`;
    fs.writeFileSync(path.join(dir, 'clean.html'), page(false)); fs.writeFileSync(path.join(dir, 'broken.html'), page(true));
    const log = console.log; let lines = []; console.log = (...x) => lines.push(x.join(' '));
    let clean, broken;
    try { clean = await check([path.join(dir, 'clean.html'), '--out', path.join(dir, 'clean out')]); broken = await check([path.join(dir, 'broken.html'), '--out', path.join(dir, 'broken out')]); }
    finally { console.log = log; }
    process.exitCode = 0;
    ok(clean.info && clean.info.meshes >= 40 && clean.info.rev === '170', 'the hook finds the scene: ' + JSON.stringify(clean.info));
    ok(clean.shots.length === 9 && fs.existsSync(clean.sheet), '3 times x 3 views and a sheet');
    ok(clean.verdict === 'PASS' && clean.blink < T.blinkLook, 'the clean film has nothing to fix or look at: ' + clean.must.concat(clean.look).join(' | '));
    ok(clean.shots.filter(s => s.view === 1).every(s => s.planes && s.planes.how === 'depth'), 'depth maps are read from the scene');
    ok(broken.floating.floating.some(f => /hero/.test(f.name)), 'the floating ball is found: ' + JSON.stringify(broken.floating));
    ok(broken.coplanar.pairs.some(p => /decal/.test(p.a + p.b)), 'the coplanar decals are found: ' + JSON.stringify(broken.coplanar));
    ok(broken.blink > T.blinkLook && !broken.coplanar.pairs.some(p => /hero|Mesh/.test(p.a + p.b)), 'the decals z-fighting under the moving camera still blink (' + broken.blink + ' %), and only flat faces that really overlap are paired');
    ok(broken.verdict === 'FAIL' && broken.must.some(m => /draw\(t\)/.test(m)), 'a film whose picture depends on draw order fails the seek check');
    fs.rmSync(dir, { recursive: true, force: true });
  }
  console.log(`${ME} self-test: ${n} passed${skipped ? '; skipped: the browser part (' + skipped + ')' : ''}`);
}

// ---------------------------------------------------------------- main
if (((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b); } catch { return path.resolve(a) === b; } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const [cmd, ...rest] = process.argv.slice(2);
  const run = async () => {
    if (cmd === 'check') await check(rest);
    else if (cmd === 'presets') presets(rest);
    else if (cmd === 'test') await selfTest();
    else fail('commands: check <film.html> [--views 3] [--at 1,4] [--out <folder>] [--size WxH] [--preset <name>] [--refs <folder>] [--strict] | presets [<name>] [--json] | test');
  };
  run().catch(e => { console.error(e.plain ? e.message : (e && e.message) || String(e)); process.exit(1); });
}
