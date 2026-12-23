// Cinderwild: shared helpers, input, model loading and the painted material.
const { sin, cos, abs, min, max, PI, hypot, floor, atan2, sqrt, pow, exp, random, sign, round } = Math;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const wrap = a => { a = (a + PI) % (2 * PI); return a < 0 ? a + PI : a - PI; }, turn = (a, b, k) => a + clamp(wrap(b - a), -k, k), rnd = (a, b) => a + random() * (b - a), pick = a => a[floor(random() * a.length)];
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), $ = q => document.querySelector(q), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const seeded = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash2 = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const vnoise = (x, y) => { const a = floor(x), b = floor(y), u = x - a, v = y - b, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v); return lerp(lerp(hash2(a, b), hash2(a + 1, b), s), lerp(hash2(a, b + 1), hash2(a + 1, b + 1), s), t); };
const fbm = (x, y, o = 4) => { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x, y); n += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; } return s / n; };
// ---- screen, scene, camera
const canvas = $('#view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, .15, 1400), uT = { value: 0 }, TEST = /[?&]test/.test(location.search);
// ---- keys, mouse, pad, touch
const key = {}, hit = {}, mouse = { dx: 0, dy: 0 }, stick = { x: 0, y: 0 }; let locked = false, padOn = false, touchOn = false;
const press = k => { if (!key[k]) hit[k] = 1; key[k] = 1; }, release = k => { key[k] = 0; };
addEventListener('keydown', e => { if (e.code === 'Tab' || e.code === 'Space') e.preventDefault(); if (!e.repeat) press(e.code); audioStart(); }); addEventListener('keyup', e => release(e.code)); addEventListener('blur', () => { for (const k in key) key[k] = 0; });
canvas.addEventListener('mousedown', e => { audioStart(); if (G.mode !== 'play' || touchOn) return; if (!locked && !TEST) { try { const p = canvas.requestPointerLock(); p && p.catch && p.catch(() => { }); } catch { } if (e.button === 0) return; } press('M' + e.button); if (e.button > 2) e.preventDefault(); if (e.button === 3) press('KeyT'); if (e.button === 4) press('KeyZ'); }); addEventListener('wheel', e => { if (G.mode !== 'play' || G.uiOpen) return; if (held) held.d = clamp(held.d - sign(e.deltaY) * .7, 2.8, 11); else cam.zoom = clamp((cam.zoom || 5) + sign(e.deltaY) * .5, 3.4, 8.5); }, { passive: true });
addEventListener('mouseup', e => { release('M' + e.button); if (e.button > 2) e.preventDefault(); if (e.button === 3) release('KeyT'); if (e.button === 4) release('KeyZ'); }); addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === canvas; if (was && !locked && G.mode === 'play' && !G.uiOpen) openPanel('pause'); });
addEventListener('mousemove', e => { if (locked) { mouse.dx += clamp(e.movementX, -120, 120); mouse.dy += clamp(e.movementY, -120, 120); } });
const PADMAP = { 0: 'KeyE', 1: 'Space', 2: 'KeyR', 3: 'KeyG', 4: 'M2', 5: 'M0', 6: 'PadL2', 7: 'PadR2', 9: 'Escape', 8: 'KeyM', 10: 'ShiftLeft', 11: 'KeyQ', 12: 'KeyF', 13: 'KeyI', 14: 'Digit1', 15: 'Digit2' }, PADALT = { 1: 'KeyZ', 2: 'KeyT', 3: 'KeyX', 14: 'Digit3', 15: 'Digit3' }, padWas = {};
function pollPad() {
  const p = navigator.getGamepads && [...navigator.getGamepads()].find(Boolean); if (!p) return; const dz = v => abs(v) < .16 ? 0 : v; const [lx, ly, rx, ry] = [0, 1, 2, 3].map(i => dz(p.axes[i] || 0));
  if (lx || ly || rx || ry) padOn = true; if (padOn && !touchOn) { stick.x = lx; stick.y = -ly; } mouse.dx += rx * 17; mouse.dy += ry * 11;
  p.buttons.forEach((b, i) => { const k = p.buttons[6]?.pressed && PADALT[i] || PADMAP[i]; if (!k || i === 6) return; if (b.pressed && !padWas[i]) { press(k); padWas[i] = k; padOn = true; audioStart(); } if (!b.pressed && padWas[i]) { release(padWas[i]); padWas[i] = 0; } });
}
// ---- the painted material: vertex colour, shade and glow are baked into every model
function paint(o = {}) {
  const u = { flash: { value: new THREE.Color(0, 0, 0) }, fade: { value: 0 }, rim: { value: o.rim ?? .35 } }, m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, envMapIntensity: .55 }); m.u = u;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uT, uFlash: u.flash, uFade: u.fade, uRim: u.rim });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aM; varying vec4 vM; uniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vM = aM; if (aM.w > 0.) { vec4 q = vec4(position, 1.);
      #ifdef USE_INSTANCING
      q = instanceMatrix * q;
      #endif
      vec3 w = (modelMatrix * q).xyz; float g = sin(uT * .5 + w.x * .02) * .5 + .7; transformed.x += aM.w * g * (sin(uT * 1.6 + w.x * .35 + w.z * .2) * .14 + sin(uT * 4.3 + w.x * 1.7 + w.y) * .035); transformed.z += aM.w * g * cos(uT * 1.3 + w.z * .4) * .1; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vM; uniform vec3 uFlash; uniform float uFade, uRim; float h3(vec3 p){ return fract(sin(dot(floor(p), vec3(12.9, 78.2, 37.7))) * 43758.5); }')
      .replace('#include <color_fragment>', 'vec3 cw = pow(vColor.rgb, vec3(2.2)); diffuseColor.rgb *= cw; if (uFade > 0. && h3(gl_FragCoord.xyz * vec3(.5, .5, 0.)) < uFade) discard;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vM.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vM.y;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif (vM.w > .001) normal = normalize(vNormal);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += cw * vM.z * 4.2 + uFlash;')
      .replace('#include <opaque_fragment>', 'float rm = pow(1. - clamp(dot(normal, geometryViewDir), 0., 1.), 3.); outgoingLight += rm * uRim * (cw + .08) * (hemisphereLights0());\n#include <opaque_fragment>'.replace('(hemisphereLights0())', '(ambientLightColor + .6)'));
  }; m.customProgramCacheKey = () => 'paint'; return m;
}
const MAT = paint(), GEO = {}, HEAD = {};
async function loadModels(b64) {
  const raw = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), buf = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), hl = new DataView(buf).getUint32(0, true);
  Object.assign(HEAD, JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)))); const base = 4 + hl, al = n => n + (-n & 3);
  for (const k in HEAD) {
    const e = HEAD[k], n = e.n, g = new THREE.BufferGeometry(); let o = base + e.o; const P = new Uint16Array(buf, o, n * 3), p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) { const a = i % 3; p[i] = e.lo[a] + P[i] / 65535 * (e.hi[a] - e.lo[a]); } o = al(o + n * 6 - base - e.o) + base + e.o;
    const step = (T, m) => { const a = new T(buf, o, n * m); o += al(n * m); return a; };
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(step(Int8Array, 3), 3, true)); g.setAttribute('color', new THREE.BufferAttribute(step(Uint8Array, 3), 3, true)); g.setAttribute('aM', new THREE.BufferAttribute(step(Uint8Array, 4), 4, true));
    if (e.rig) { const I = step(Uint8Array, 2), W = step(Uint8Array, 1), si = new Uint8Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = I[i * 2]; si[i * 4 + 1] = I[i * 2 + 1]; sw[i * 4] = W[i] / 255; sw[i * 4 + 1] = 1 - W[i] / 255; } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); }
    g.setIndex(new THREE.BufferAttribute(e.wide ? new Uint32Array(buf, o, e.t * 3) : new Uint16Array(buf, o, e.t * 3), 1)); g.computeBoundingSphere(); GEO[k] = g;
  }
}
const G = { mode: 'title', uiOpen: null, t: 0, slow: 0, shake: 0, boss: null, lit: {}, chests: {}, slain: {}, quests: {}, taken: {} };
