// Small shared things: sums, settings, buttons, files, and the air itself (every material in the game breathes the same fog).
import * as THREE from 'three';
export { THREE };
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { PI, sin, cos, abs, min, max, floor, sqrt, atan2, exp, hypot, random, sign, round, pow } = Math, TAU = PI * 2;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, rnd = (a = 1, b) => b === undefined ? random() * a : a + random() * (b - a), pick = a => a[floor(random() * a.length)], damp = (a, b, k, dt) => lerp(a, b, 1 - exp(-k * dt));
export const wrap = a => { a = (a + PI) % TAU; return (a < 0 ? a + TAU : a) - PI; }, turnTo = (a, b, k) => a + clamp(wrap(b - a), -k, k), dampA = (a, b, k, dt) => a + wrap(b - a) * (1 - exp(-k * dt)), h2 = (a, b) => hypot(a.x - b.x, a.z - b.z);
export const Q_ = new URLSearchParams(location.search), TEST = Q_.has('test'), TOUCH = !TEST && matchMedia('(pointer: coarse)').matches || Q_.has('touch'), $ = s => document.querySelector(s);
export const el = (tag, cls = '', html = '', on = document.body) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; if (on) on.append(e); return e; };
let store = {}; try { store = JSON.parse(localStorage.getItem('gutterlight') || '{}'); } catch { }
export const SET = { quality: 'auto', music: .7, sfx: .9, voice: 1, look: 1, invert: 0, shake: 1, bars: 1, rain: 1, subs: 1, hold: 0, ease: 1, ...store.set }, SAVE = { bell: 0, best: {}, night: 0, ...store.save };
export const keep = () => { try { localStorage.setItem('gutterlight', JSON.stringify({ set: SET, save: SAVE })); } catch { } };
export const TIER = (() => { const q = Q_.get('q') || SET.quality; if (q !== 'auto') return { low: 0, medium: 1, high: 2 }[q] ?? 1; if (TEST) return 0; return TOUCH ? 0 : (navigator.hardwareConcurrency || 4) >= 8 ? 2 : 1; })();
export const G = { mode: 'load', t: 0, dt: 0, real: 0, slow: 1, slowT: 0, stop: 0, shake: 0, cut: 0 };
// ---- buttons. Everything asks for an action by name: held, or pressed since the last look
const down = {}, hitT = {}, KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'jump', ShiftLeft: 'dodge', ShiftRight: 'dodge', KeyE: 'hook', KeyF: 'heavy', KeyQ: 'draw', KeyR: 'burst', KeyC: 'crouch', ControlLeft: 'crouch', KeyJ: 'hit', KeyK: 'counter', Escape: 'pause', KeyP: 'pause', Enter: 'ok', KeyV: 'sense', Tab: 'sense' };
export const press = a => { down[a] = 1; hitT[a] = performance.now(); }, lift = a => { down[a] = 0; }, held = a => !!down[a], hit = (a, ms = 170) => { if (hitT[a] && performance.now() - hitT[a] < ms) { hitT[a] = 0; return true; } return false; }, clearKeys = () => { for (const k in down) down[k] = 0; for (const k in hitT) hitT[k] = 0; };
export const move = { x: 0, y: 0 }, look = { x: 0, y: 0 }, stick = { x: 0, y: 0 }; export let device = TOUCH ? 'touch' : 'keys';
addEventListener('keydown', e => { const a = KEYS[e.code]; if (!a) return; if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); device = 'keys'; if (!e.repeat) press(a); });
addEventListener('keyup', e => { const a = KEYS[e.code]; if (a) lift(a); }); addEventListener('blur', clearKeys); addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousedown', e => { if (G.mode !== 'play' || e.target.closest?.('.menu,.tb')) return; if (document.pointerLockElement || TEST) press(e.button === 2 ? 'counter' : e.button === 1 ? 'heavy' : 'hit'); else if (!TOUCH) lock(); }); addEventListener('mouseup', e => { lift(e.button === 2 ? 'counter' : e.button === 1 ? 'heavy' : 'hit'); });
export const lock = () => { if (TOUCH || TEST) return; try { const p = document.querySelector('canvas').requestPointerLock?.(); p?.catch?.(() => { }); } catch { } }, unlock = () => { if (document.pointerLockElement) document.exitPointerLock(); };
addEventListener('mousemove', e => { if (document.pointerLockElement && G.mode === 'play') { look.x += clamp(e.movementX, -120, 120) * .0021 * SET.look; look.y += clamp(e.movementY, -120, 120) * .0021 * SET.look * (SET.invert ? -1 : 1); device = 'keys'; } });
const PB = ['jump', 'dodge', 'hit', 'counter', 'draw', 'hook', 'burst', 'heavy', 'sense', 'pause', 'crouch'], was = []; const padMap = { 0: 'jump', 1: 'dodge', 2: 'hit', 3: 'counter', 4: 'draw', 5: 'hook', 6: 'crouch', 7: 'heavy', 8: 'sense', 9: 'pause', 10: 'dodge', 11: 'burst', 12: 'up_', 13: 'down_' };
export function pads(dt) {
  let x = (held('right') ? 1 : 0) - (held('left') ? 1 : 0), y = (held('up') ? 1 : 0) - (held('back') ? 1 : 0); if (stick.x || stick.y) { x = stick.x; y = stick.y; }
  for (const p of navigator.getGamepads?.() || []) {
    if (!p) continue; const dz = v => abs(v) < .16 ? 0 : (v - sign(v) * .16) / .84, ax = dz(p.axes[0]), ay = dz(p.axes[1]), rx = dz(p.axes[2] || 0), ry = dz(p.axes[3] || 0); if (ax || ay) { x = ax; y = -ay; device = 'pad'; } if (rx || ry) { look.x += rx * abs(rx) * 3.6 * dt * SET.look; look.y += ry * abs(ry) * 2.4 * dt * SET.look * (SET.invert ? -1 : 1); device = 'pad'; }
    p.buttons.forEach((b, i) => { const a = padMap[i]; if (!a) return; if (b.pressed && !was[i]) { press(a); if (i === 0) hitT.ok = performance.now(); device = 'pad'; } else if (!b.pressed && was[i]) lift(a); was[i] = b.pressed; }); break;
  }
  const n = hypot(x, y); move.x = n > 1 ? x / n : x; move.y = n > 1 ? y / n : y;
}
export const buzz = (k, ms) => { for (const p of navigator.getGamepads?.() || []) p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: k, weakMagnitude: k * .7 }).catch(() => { }); if (TOUCH && navigator.vibrate) navigator.vibrate(ms * .4); };
// ---- files
let got = 0, want = 1; export const onLoad = { f: null }; const tell = () => onLoad.f?.(got / want);
export async function file(n) { const r = await fetch('assets/' + n); if (!r.ok) throw new Error(n + ' ' + r.status); const b = await r.arrayBuffer(); got++; tell(); return b; }
export const plan = n => { want = n; }, step = () => { got++; tell(); };
export const unzip = async b => new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
export async function picture(n) { return createImageBitmap(new Blob([await file(n)]), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }
// a sheet of square pictures becomes one stack the graphics card can pick from
export async function stack(n, count, size, to, srgb) { const im = await picture(n), k = document.createElement('canvas'); k.width = k.height = to; const g = k.getContext('2d', { willReadFrequently: true }), D = new Uint8Array(to * to * 4 * count), cols = floor(im.width / size); for (let i = 0; i < count; i++) { g.drawImage(im, i % cols * size, floor(i / cols) * size, size, size, 0, 0, to, to); D.set(g.getImageData(0, 0, to, to).data, i * to * to * 4); if (i % 6 === 5) await new Promise(r => setTimeout(r)); } im.close(); const t = new THREE.DataArrayTexture(D, to, to, count); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = TIER ? 8 : 2; t.needsUpdate = true; return t; }
// ---- the air. Teal and deep, warmer near the street lamps, and it flares when lightning goes off
export const AIR = { uT: { value: 0 }, uFlash: { value: 0 }, uHaze: { value: 1 }, uGlowHue: { value: new THREE.Color(.02, .10, .10) }, uBeacon: { value: 0 }, uDark: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -99, 0, 1)) } };
export const HAZE = `uniform float uT, uFlash, uHaze, uBeacon; uniform vec4 uDark[8];
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }
float fb(vec2 p){ return vn(p) * .55 + vn(p * 2.13 + 7.7) * .3 + vn(p * 4.7 + 3.1) * .15; }
float lit(vec3 p){ float k = 1.; for (int i = 0; i < 8; i++) { vec3 d = p - uDark[i].xyz; k *= 1. - .93 * smoothstep(uDark[i].w, uDark[i].w * .35, length(d * vec3(1., .75, 1.))); } return k; }
vec3 skyc(vec3 d){ float h = max(d.y, 0.); vec3 c = mix(vec3(.030, .078, .088), vec3(.006, .013, .018), smoothstep(0., .55, h)); vec2 q = d.xz / (h + .16); float n = fb(q * .7 + uT * vec2(.012, .02)); c *= .55 + .9 * n; c += vec3(.050, .018, .006) * exp(-h * 9.) ; c += uFlash * vec3(.35, .50, .62) * (.15 + n * n) * smoothstep(-.02, .3, d.y); c += uBeacon * vec3(.05, .34, .30) * exp(-length(q - vec2(0., -1.6)) * .9) ; return c; }
vec3 haze(vec3 c, vec3 w, vec3 eye){ vec3 v = w - eye; float d = length(v); vec3 r = v / max(d, 1e-3); float hh = .5 * (w.y + eye.y); float den = uHaze * (.0062 + .013 * exp(-max(hh, 0.) * .11)); float a = 1. - exp(-pow(d * den, 1.18)); float low = exp(-max(w.y, 0.) * .16);
 vec3 f = mix(vec3(.020, .058, .066), vec3(.085, .040, .016), low * .55 * smoothstep(.35, .75, vn(w.xz * .06 + 3.))); f += vec3(.012, .03, .034) * smoothstep(0., 30., w.y); f *= mix(.55, 1., lit(w)); f += uFlash * vec3(.10, .15, .19); f += uBeacon * vec3(.01, .06, .055) * smoothstep(20., -140., w.z); return mix(c, f, clamp(a, 0., .985)); }`;
Object.assign(THREE.ShaderChunk, {
  fog_pars_vertex: '#ifdef USE_FOG\nvarying vec3 vFW;\n#endif', fog_vertex: `#ifdef USE_FOG\n{ vec4 fw = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nfw = instanceMatrix * fw;\n#endif\nvFW = (modelMatrix * fw).xyz; }\n#endif`,
  fog_pars_fragment: '#ifdef USE_FOG\nvarying vec3 vFW;\n' + HAZE + '\n#endif', fog_fragment: '#ifdef USE_FOG\ngl_FragColor.rgb = haze(gl_FragColor.rgb, vFW, cameraPosition);\n#endif' });
export const airy = s => Object.assign(s.uniforms, AIR);
