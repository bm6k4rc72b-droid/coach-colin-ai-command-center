// The small shared things: maths, settings, the save file, and the night air every material breathes.
import * as THREE from 'three';
export { THREE };
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const { PI, sin, cos, abs, min, max, floor, ceil, round, sqrt, atan2, exp, hypot, random, sign, pow } = Math, TAU = PI * 2;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
export const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rnd = (a = 1, b = 0) => b + random() * (a - b), pick = a => a[(random() * a.length) | 0];
export const wrap = a => { a = (a + PI) % TAU; return (a < 0 ? a + TAU : a) - PI; };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - exp(-k * dt));
export const mph = v => v * 2.2369363, kph = v => v * 3.6, fmt = (n, d = 0) => n.toFixed(d);

/** One number makes the whole city: this is the thread every random choice is pulled from. */
export function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// The same modules run in a browser and on a bare node, so the dyno and the tests can use them with no page at all.
const WEB = typeof window !== 'undefined';
export const Q_ = new URLSearchParams(WEB ? location.search : ''), TEST = Q_.has('test');
export const TOUCH = WEB && (!TEST && matchMedia('(pointer: coarse)').matches || Q_.has('touch'));
export const $ = s => WEB ? document.querySelector(s) : null;
export const el = (tag, cls = '', html = '', on = WEB ? document.body : null) => {
  if (!WEB) return {};
  const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; if (on) on.append(e); return e;
};

const store = (() => { try { return JSON.parse((WEB && localStorage.getItem('redline')) || '{}'); } catch { return {}; } })();
export const SET = { quality: 'auto', music: .6, sfx: .9, assist: 1, cam: 'chase', units: 'mph', shake: 1, ...store.set };
export const FRESH = () => ({ cash: 9500, car: 'coupe', builds: {}, owned: ['coupe'], won: [], best: {}, miles: 0, seed: 20260110 });
export const SAVE = { ...FRESH(), ...store.save };
export const keep = () => { try { if (WEB) localStorage.setItem('redline', JSON.stringify({ set: SET, save: SAVE })); } catch { } };
export const wipe = () => { Object.assign(SAVE, FRESH()); keep(); };

/** How much machine we are on. The whole game reads this before it decides how much to draw. */
export const TIER = (() => {
  if (Q_.has('q')) return { low: 0, mid: 1, high: 2 }[Q_.get('q')] ?? 1;
  if (!WEB) return 2;
  const m = navigator.deviceMemory || 4, c = navigator.hardwareConcurrency || 4;
  if (TOUCH) return m >= 6 && c >= 8 ? 1 : 0;
  return m >= 8 && c >= 8 ? 2 : m >= 4 ? 1 : 0;
})();

/** The night itself: fog, street-light colour and the wet in the road, shared by every material. */
export const AIR = {
  uFog: { value: new THREE.Vector4(0.030, 0.034, 0.052, 1.5) },     // rgb and how thick
  uNight: { value: 1 }, uWet: { value: .35 }, uTime: { value: 0 }, uSun: { value: new THREE.Vector3(.16, .18, .26) },
  uHead: { value: new THREE.Vector4(0, 0, 0, 0) },                // where the player's headlights are pointing
};

/** Every material in the game gets the same air put into it, so nothing ever looks cut out of the night. */
export function airy(m, o = {}) {
  if (Q_.has('nofog')) return m;
  m.onBeforeCompile = s => {
    s.uniforms.uFog = AIR.uFog; s.uniforms.uNight = AIR.uNight; s.uniforms.uWet = AIR.uWet; s.uniforms.uTime = AIR.uTime;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uFog; uniform float uNight, uWet, uTime; varying vec3 vWp;')
      // baked light: the colour painted into the mesh is added as light, not multiplied into the paint,
      // which is what baking a lamp into a wall actually means
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (o.bake ? `totalEmissiveRadiance += vColor.rgb * ${(+o.bake).toFixed(3)};` : ''))
      .replace('#include <dithering_fragment>', `
        float d = length(vWp - cameraPosition);
        float f = 1. - exp(-d * uFog.w * .0016);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uFog.rgb * (1. + .4 * uNight), clamp(f, 0., .96));
        #include <dithering_fragment>`);
    o.tweak?.(s);
  };
  m.customProgramCacheKey = () => 'air' + (o.key || '');
  return m;
}

/** The running state of the game, so any part can ask what is going on. */
export const G = { t: 0, dt: 0, frame: 0, mode: 'load', paused: 0, ms: 16, hour: 22 };
