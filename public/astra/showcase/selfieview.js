/**
 * Selfie skin view: the visitor's own photo, with what a phone camera can
 * honestly see drawn over it as maps. Cosmetic visuals only — no diagnosis,
 * no skin age, no product advice. Everything is computed on the device from
 * a canvas held in memory; nothing is stored or sent.
 *
 * Maps (all over skin pixels only, from the same colour science as scan.js):
 * - Redness: erythema index EI = 100·log₁₀(R/G) (after Dawson et al. 1980),
 *   shown relative to the face's own median, so the light's colour cancels.
 * - Tone evenness: L* minus its local mean (a box about 10% of the face
 *   wide), so patches a few millimetres across show and the light falling
 *   across the face does not. Darker patches blue, lighter amber.
 * - Shine: near-specular pixels (V > 0.92, S < 0.22).
 * - Fine texture: |L* − its 3×3 mean|, which includes the camera's noise.
 * - Skin tone: the Individual Typology Angle ITA° = atan((L* − 50) / b*)
 *   on the median skin colour (Chardon et al. 1991), a colour description
 *   of the photo, not a phototype.
 *
 * @module astra/showcase/selfieview
 */

import { isSkin, toLab } from './scan.js';

export const MAPS = [
  { id: 'photo', label: 'Photo', legend: 'Your photo, as taken.' },
  { id: 'redness', label: 'Redness', legend: 'Warmer = redder than your own median skin (erythema index).' },
  { id: 'evenness', label: 'Tone evenness', legend: 'Blue = darker patches, amber = lighter patches than the skin around them.' },
  { id: 'shine', label: 'Shine', legend: 'White = near-specular highlights (oil, sweat or just the lamp).' },
  { id: 'texture', label: 'Fine texture', legend: 'Brighter = more fine detail: pores, lines, hair and camera noise.' },
];

/** ITA° bands (Chardon et al. 1991; Del Bino et al. 2006). */
export const ITA_BANDS = [
  { min: 55, label: 'Very light' }, { min: 41, label: 'Light' }, { min: 28, label: 'Intermediate' },
  { min: 10, label: 'Tan' }, { min: -30, label: 'Brown' }, { min: -Infinity, label: 'Dark' },
];
export const itaBand = (ita) => ITA_BANDS.find((b) => ita > b.min).label;

/** Flushed or inflamed skin runs past isSkin()'s Cr ceiling; keep it so redness is not cut out of its own map. */
export function reddish(r, g, b) {
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  return y > 40 && cr > 182 && cr <= 205 && cb >= 72 && cb <= 135;
}

const median = (arr) => {
  if (!arr.length) return NaN;
  const s = Float32Array.from(arr).sort();
  return s[s.length >> 1];
};

/** Summed-area table for fast box means. */
function integral(src, w, h) {
  const I = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y += 1) {
    let row = 0;
    for (let x = 0; x < w; x += 1) {
      row += src[y * w + x];
      I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row;
    }
  }
  return I;
}
function boxSum(I, w, h, x0, y0, x1, y1) {
  x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(w, x1); y1 = Math.min(h, y1);
  const W = w + 1;
  return I[y1 * W + x1] - I[y0 * W + x1] - I[y1 * W + x0] + I[y0 * W + x0];
}

/**
 * Analyse an RGBA image ({ width, height, data }).
 *
 * @returns {object} Per-pixel maps (Float32Array, NaN off skin), the skin
 *   mask, face box, tone (ITA°, band, undertone hint) and zone shares.
 */
export function analyse(img) {
  const { width: w, height: h, data: d } = img;
  const n = w * h;
  const skin = new Uint8Array(n);
  const L = new Float32Array(n);
  const ei = new Float32Array(n).fill(NaN);
  const spec = new Uint8Array(n);
  const aS = [];
  const bS = [];
  const LS = [];
  const eiS = [];
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  // Pass 1: skin by colour. Pass 2: a highlight counts only where skin surrounds it
  // (a shiny nose, not a white cap, a shirt or the wall behind).
  const hi = new Uint8Array(n);
  for (let i = 0; i < n; i += 1) {
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
    L[i] = toLab(r, g, b)[0];
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (mx / 255 > 0.92 && (mx ? (mx - mn) / mx : 0) < 0.22) hi[i] = 1;
    else if (isSkin(r, g, b) || reddish(r, g, b)) skin[i] = 1;
  }
  const ISk = integral(skin, w, h);
  const rr = Math.max(4, Math.round(Math.min(w, h) * 0.06));
  for (let i = 0; i < n; i += 1) {
    if (!hi[i]) continue;
    const x = i % w, y = (i / w) | 0;
    const area = (Math.min(w, x + rr + 1) - Math.max(0, x - rr)) * (Math.min(h, y + rr + 1) - Math.max(0, y - rr));
    if (boxSum(ISk, w, h, x - rr, y - rr, x + rr + 1, y + rr + 1) / area > 0.45) spec[i] = 1;
  }
  for (let i = 0; i < n; i += 1) {
    if (spec[i]) skin[i] = 1;
    if (!skin[i]) continue;
    const x = i % w, y = (i / w) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    if (spec[i]) continue;
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
    ei[i] = 100 * Math.log10(Math.max(1, r) / Math.max(1, g));
    if ((i & 3) === 0) { const [l, a, bb] = toLab(r, g, b); aS.push(a); bS.push(bb); LS.push(l); eiS.push(ei[i]); }
  }
  const skinShare = skin.reduce((s, v) => s + v, 0) / n;
  const medEI = median(eiS);
  const medL = median(LS), medA = median(aS), medB = median(bS);
  // ITA° is defined for b* > 0; a blue or grey cast (b* near or below 0) makes it meaningless.
  const castOK = medB > 4;
  const ita = castOK ? Math.atan((medL - 50) / medB) * 180 / Math.PI : NaN;

  // Local means over skin only.
  const maskedL = new Float32Array(n);
  for (let i = 0; i < n; i += 1) if (skin[i] && !spec[i]) maskedL[i] = L[i];
  const solid = Uint8Array.from(skin, (v, i) => (v && !spec[i] ? 1 : 0));
  const IL = integral(maskedL, w, h), IS = integral(solid, w, h);
  const faceW = Math.max(8, x1 - x0);
  const R = Math.max(3, Math.round(faceW * 0.1));
  const redness = new Float32Array(n).fill(NaN);
  const evenness = new Float32Array(n).fill(NaN);
  const texture = new Float32Array(n).fill(NaN);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      if (!solid[i]) continue;
      redness[i] = ei[i] - medEI;
      const c = boxSum(IS, w, h, x - R, y - R, x + R + 1, y + R + 1);
      if (c > 4) evenness[i] = L[i] - boxSum(IL, w, h, x - R, y - R, x + R + 1, y + R + 1) / c;
      const c3 = boxSum(IS, w, h, x - 1, y - 1, x + 2, y + 2);
      if (c3 >= 6) texture[i] = Math.abs(L[i] - boxSum(IL, w, h, x - 1, y - 1, x + 2, y + 2) / c3);
    }
  }

  // Zones: horizontal thirds of the face box (forehead / mid-face / lower face).
  const zones = ['Forehead', 'Mid-face', 'Lower face'].map((name, k) => {
    const za = y0 + ((y1 - y0) * k) / 3, zb = y0 + ((y1 - y0) * (k + 1)) / 3;
    let s = 0, red = 0, blot = 0, sh = 0, tex = 0;
    for (let y = Math.floor(za); y < zb; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const i = y * w + x;
        if (!skin[i]) continue;
        s += 1;
        if (spec[i]) { sh += 1; continue; }
        if (redness[i] > 4) red += 1;
        if (Math.abs(evenness[i]) > 8) blot += 1;
        if (texture[i] > 3) tex += 1;
      }
    }
    const pct = (v) => (s ? Math.round((100 * v) / s) : 0);
    return { name, redness: pct(red), evenness: pct(blot), shine: pct(sh), texture: pct(tex) };
  });

  return {
    w, h, skin, spec, redness, evenness, texture, box: { x0, y0, x1, y1 }, skinShare,
    tone: {
      ita: castOK ? Math.round(ita) : null, band: castOK ? itaBand(ita) : 'Not readable (colour cast)', L: +medL.toFixed(1), a: +medA.toFixed(1), b: +medB.toFixed(1),
      undertone: medA > 13 && medB < 17 ? 'cool-leaning' : medB > 20 && medA < 12 ? 'warm-leaning' : 'neutral',
    },
    zones,
    quality: skinShare < 0.12 ? 'low: the face fills little of the photo' : medL < 40 ? 'low: dim light' : !castOK ? 'fair: blue or grey colour cast, use daylight' : medL > 85 ? 'fair: very bright light' : 'good',
  };
}

const ramp = (t, stops) => {
  t = Math.max(0, Math.min(1, t));
  const k = Math.min(stops.length - 2, Math.floor(t * (stops.length - 1)));
  const f = t * (stops.length - 1) - k;
  return stops[k].map((v, j) => v + (stops[k + 1][j] - v) * f);
};
const HEAT = [[40, 20, 80], [200, 40, 90], [255, 120, 60], [255, 230, 120]];

/** Paint one map over the photo into an RGBA buffer (Uint8ClampedArray). */
export function paint(photo, A, id) {
  const out = new Uint8ClampedArray(photo.data);
  if (id === 'photo') return out;
  for (let i = 0; i < A.w * A.h; i += 1) {
    const p = i * 4;
    // Off-skin: dim and desaturate so the map reads.
    if (!A.skin[i]) { const g = (out[p] + out[p + 1] + out[p + 2]) / 3 * 0.35; out[p] = out[p + 1] = out[p + 2] = g; continue; }
    let rgb = null, alpha = 0;
    if (id === 'redness' && Number.isFinite(A.redness[i])) { const t = (A.redness[i] - 1) / 9; if (t > 0) { rgb = ramp(t, HEAT); alpha = Math.min(0.85, 0.25 + t); } }
    if (id === 'evenness' && Number.isFinite(A.evenness[i])) {
      const e = A.evenness[i]; const t = Math.min(1, Math.abs(e) / 10);
      if (t > 0.8) { rgb = e < 0 ? [40, 140, 255] : [255, 190, 60]; alpha = t * 0.85; }
    }
    if (id === 'shine' && A.spec[i]) { rgb = [255, 255, 255]; alpha = 0.95; }
    if (id === 'texture' && Number.isFinite(A.texture[i])) { const t = Math.min(1, A.texture[i] / 6); rgb = [56 + 200 * t, 225, 255]; alpha = t * 0.9; }
    const base = [out[p], out[p + 1], out[p + 2]].map((v) => v * 0.55);
    if (rgb) for (let j = 0; j < 3; j += 1) out[p + j] = base[j] * (1 - alpha) + rgb[j] * alpha;
    else for (let j = 0; j < 3; j += 1) out[p + j] = base[j];
  }
  return out;
}

/** Load a File (selfie upload) into a canvas no larger than `max` px tall. */
export function fileToCanvas(file, max = 640) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      const k = Math.min(1, max / im.naturalHeight);
      const c = document.createElement('canvas');
      c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c);
    };
    im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that image')); };
    im.src = url;
  });
}
