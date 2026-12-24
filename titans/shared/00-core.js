// Shared by both games: helpers, input, model loading and the painted material.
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
// ---- keys, mouse, pads, touch
const key = {}, hit = {}, mouse = { dx: 0, dy: 0 }, stick = { x: 0, y: 0 }, IO = { lock: () => false, paused: () => { } }; let locked = false, touchOn = false;
const press = k => { if (!key[k]) hit[k] = 1; key[k] = 1; }, release = k => { key[k] = 0; };
addEventListener('keydown', e => { if (/^(Tab|Space|Arrow|Slash|Quote)/.test(e.code)) e.preventDefault(); if (!e.repeat) press(e.code); audioStart(); }); addEventListener('keyup', e => release(e.code)); addEventListener('blur', () => { for (const k in key) key[k] = 0; });
canvas.addEventListener('mousedown', e => { audioStart(); if (touchOn || !IO.lock()) return; if (!locked && !TEST) { try { const p = canvas.requestPointerLock(); p && p.catch && p.catch(() => { }); } catch { } if (e.button === 0) return; } press('M' + e.button); });
addEventListener('mouseup', e => release('M' + e.button)); addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === canvas; if (was && !locked) IO.paused(); });
addEventListener('mousemove', e => { if (locked) { mouse.dx += clamp(e.movementX, -120, 120); mouse.dy += clamp(e.movementY, -120, 120); } });
const padWas = [{}, {}]; let padUsed = false;
function pollPads(maps) {   // maps[i](axes, ) = button number -> key code; returns the sticks
  const P = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [], out = []; maps.forEach((M, i) => { const p = P[i]; if (!p) return; const dz = v => abs(v) < .18 ? 0 : v; out[i] = [0, 1, 2, 3].map(j => dz(p.axes[j] || 0)); p.buttons.forEach((b, j) => { const k = M[j]; if (!k) return; if (b.pressed && !padWas[i][j]) { press(k); padWas[i][j] = 1; padUsed = true; audioStart(); } if (!b.pressed && padWas[i][j]) { release(k); padWas[i][j] = 0; } }); }); return out;
}
// ---- close-up grain for everything, and the marble, gold, skin, hair and silk of the finest models (their metal value says which)
const GRAIN = `float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  vec3 bumped(vec3 n, vec3 vp, float h){ vec3 sx = dFdx(vp), sy = dFdy(vp); vec2 d = vec2(dFdx(h), dFdy(h)); vec3 r1 = cross(sy, n), r2 = cross(n, sx); float k = dot(sx, r1); vec3 g = sign(k) * (d.x * r1 + d.y * r2); return normalize(max(abs(k), 1e-9) * n - g); }`;
const GRAIN_COL = `
  float gN = smoothstep(26., 5., length(vViewPosition)) * step(vM.w, .02) * step(vM.z, .02), gH = 0.; if (gN > 0.) { gH = n3(vP * 19.) * .6 + n3(vP * vec3(47., 31., 47.)) * .4 - .5; diffuseColor.rgb *= 1. + gH * .42 * gN; gH *= gN; }`;
const FINE = `vec2 crack(vec3 p){ vec3 i = floor(p), f = fract(p); float a = 9., b = 9.; for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) { vec3 g = vec3(x, y, z), c = i + g; vec3 r = g + vec3(h3(c + .5), h3(c + 31.5), h3(c + 67.5)) - f; float d = dot(r, r); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return vec2(sqrt(b) - sqrt(a), a); }`;
const FINE_COL = `
  float fSk = 0., fR = vM.x, fM = vM.y, fH = 0., near1 = smoothstep(16., 3., length(vViewPosition)); vec3 fE = vec3(0.);
  if (abs(fM - .3) < .04) { fM = 0.; vec3 q = vP + (vec3(n3(vP * 23.), n3(vP * 23. + 9.), n3(vP * 23. + 17.)) - .5) * .034; float w = fwidth(q.x) + fwidth(q.y) + fwidth(q.z); vec2 c = crack(q * vec3(15., 10., 15.)); float m = n3(vP * 8. + 3.), t = .012 + .055 * m * m * m, v = smoothstep(t + w * 11., t * .3, c.x) * smoothstep(.30, .52, m + .12) * mix(1., .55, smoothstep(.002, .012, w)); float s = 1. - abs(n3(q * 17. + 40.) * 2. - 1.); s = pow(s, 9.); float cl = n3(vP * 9. + 20.);
    diffuseColor.rgb *= mix(vec3(1.), vec3(.80, .77, .74), smoothstep(.45, .85, cl) * .55); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.80, .62, .40), s * .6); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78, .46, .12), v); fM = v; fR = mix(fR + cl * .1, .3, v); fH = (v * .0009 * smoothstep(.0022, .0006, w) + cl * .0002) * near1; fE = vec3(.55, .27, .05) * v * .12 + diffuseColor.rgb * vec3(.075, .05, .02); }
  else if (abs(fM - .2) < .03) { fM = 0.; float st = mix(.5, n3(vP * vec3(260., 22., 120.)), near1); diffuseColor.rgb *= .5 + 1.1 * st; fR = .62 + .18 * st; fH = st * .0006 * near1 * near1; }
  else if (abs(fM - .15) < .025) { fM = 0.; float st = n3(vP * vec3(330., 330., 330.)); diffuseColor.rgb *= .95 + .08 * st; fE = diffuseColor.rgb * pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.) * .12; }
  else if (abs(fM - .1) < .03) { fM = 0.; fSk = 1.; float a = n3(vP * 420.), b = n3(vP * 60.); { float ln = dot(diffuseColor.rgb, vec3(.3, .6, .1)); diffuseColor.rgb = mix(vec3(ln), diffuseColor.rgb, .80) * vec3(.93 + .13 * b, .9 + .15 * b, .9 + .14 * b); } fR = .46 + .16 * a; fH = a * .00022 * near1; fE = diffuseColor.rgb * vec3(.05, .020, .014); }
  else if (abs(fM - .5) < .06) { fM = 0.; float a = n3(vP * 420.), b = n3(vP * 42.); diffuseColor.rgb *= .86 + .28 * b; vec3 q = vP + (vec3(n3(vP * 17.), n3(vP * 17. + 9.), n3(vP * 17. + 17.)) - .5) * .06; vec2 c = crack(q * vec3(8.5, 6.5, 8.5)); float w = .015 + .10 * uRage * n3(vP * 6. + 3.), v = smoothstep(w + .05, w * .3, c.x), core = smoothstep(w * .55, 0., c.x); fR = .52 + .22 * a - .1 * uRage; fH = (a * .00020 + b * .0006 - v * .0016) * near1; diffuseColor.rgb *= 1. - v * mix(.22, .85, uRage); float pu = .75 + .35 * sin(uT * 5. + vP.y * 9.); fE = uRageC * (v * 1.1 + core * 3.4) * uRage * uRage * pu + diffuseColor.rgb * vec3(.08, .03, .02); }
  else if (abs(fM - .8) < .04) { fM = 1.; float n = n3(vP * 21.) + .35 * n3(vP * 44. + 5.), l = abs(fract(n * 2.6) - .5) * 2., e = mix(.8, smoothstep(.2, .55, l), smoothstep(7., 2., length(vViewPosition))); diffuseColor.rgb *= mix(.66, 1.04, e); fR = mix(.5, .32, e); fH = e * .0010 * near1; }
  else if (fM > .85) { fM = 1.; diffuseColor.rgb *= .9 + .2 * n3(vP * 90.); }
  if (uWet > .01) { float rn = smoothstep(.45, .8, n3(vP * vec3(60., 9., 60.) + vec3(0., uT * .7, 0.))), we = uWet * (.45 + .55 * rn); diffuseColor.rgb *= 1. - (fSk > .5 ? .06 : .30) * we; fR = mix(fR, fSk > .5 ? .24 : .30, we * .75); fH += rn * .00035 * near1 * uWet; }`;
// a face: uFace = x of the eyes, their height, their depth, on; uTalk = jaw, lids, brow, lips drawn in
const FACE_V = `if (uFace.w > .5) { vec3 f = position - vec3(0., uFace.yz); vec2 e = vec2(abs(f.x) - uFace.x, f.y); float front = smoothstep(-.075, -.02, f.z), ed = length(e);
      if (front > 0. && ed > .0001 && abs(aM.x - .078) > .006) { float lid = smoothstep(.0168, .0125, ed) * step(-.0065, e.y) * uTalk.y; float ny = mix(e.y, -.0062 + e.y * .10, lid); transformed.y += ny - e.y; float dz = sqrt(max(.0157 * .0157 - e.x * e.x - ny * ny, 0.)); transformed.z = mix(transformed.z, max(transformed.z, uFace.z + dz), lid); }
      if (abs(aM.y - .2) < .03 && ed < .026 && e.y < -.0015) transformed.z -= .0045 * front; if (abs(aM.y - .1) < .03) { float lc = smoothstep(.018, .008, abs(f.y + .072)) * smoothstep(.036, .022, abs(f.x)) * front; vColor.rgb *= mix(vec3(1.), vec3(.96, 1.10, 1.09), lc); }
      float jaw = smoothstep(-.0705, -.0745, f.y) * front * smoothstep(-.175, -.13, f.y), mw = smoothstep(.048, .012, abs(f.x)); transformed.y -= uTalk.x * jaw * (.0035 + .0085 * mw); transformed.z -= uTalk.x * jaw * .0035; float ul = smoothstep(-.0745, -.0705, f.y) * smoothstep(-.050, -.064, f.y) * front * mw; transformed.y += uTalk.x * ul * .0018; float lp = smoothstep(.020, .006, abs(f.y + .072)) * smoothstep(.052, .020, abs(f.x)) * front; transformed.x *= 1. - .22 * uTalk.w * lp; transformed.z += .0035 * uTalk.w * lp;
      float br = smoothstep(.012, .020, f.y) * smoothstep(.050, .030, f.y) * smoothstep(.050, .020, abs(f.x)) * front; transformed.y += uTalk.z * br * .0045; }`;
// ---- the painted material: vertex colour, shade and glow are baked into every model
function paint(o = {}) {
  const u = { flash: { value: new THREE.Color(0, 0, 0) }, fade: { value: 0 }, turn: { value: 0 }, turnC: { value: new THREE.Color(.5, .5, .5) }, rage: { value: 0 }, rageC: { value: new THREE.Color(1, .32, .08) }, rim: { value: o.rim ?? .35 }, face: { value: new THREE.Vector4() }, talk: { value: new THREE.Vector4() } }, m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, envMapIntensity: o.fine ? 1.25 : .55 }); m.u = u;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uT, uFlash: u.flash, uFade: u.fade, uRage: u.rage, uTurn: u.turn, uTurnC: u.turnC, uRageC: u.rageC, uRim: u.rim, uFace: u.face, uTalk: u.talk, uWet: GALE.wet });
    s.vertexShader = s.vertexShader.replace('#include <color_pars_vertex>', THREE.ShaderChunk.color_pars_vertex.replaceAll('varying', 'centroid varying')).replace('#include <normal_pars_vertex>', THREE.ShaderChunk.normal_pars_vertex.replaceAll('varying', 'centroid varying')).replace('#include <common>', '#include <common>\nattribute vec4 aM; centroid varying vec4 vM; centroid varying vec3 vP; uniform float uT; uniform vec4 uFace, uTalk;').replace('#include <begin_vertex>', `#include <begin_vertex>
      ${o.fine ? FACE_V : ''}
      vM = aM; vP = position; if (aM.w > 0.) { vec4 q = vec4(position, 1.);
      #ifdef USE_INSTANCING
      q = instanceMatrix * q;
      #endif
      vec3 w = (modelMatrix * q).xyz; float g = sin(uT * .5 + w.x * .02) * .5 + .7; transformed.x += aM.w * g * (sin(uT * 1.6 + w.x * .35 + w.z * .2) * .14 + sin(uT * 4.3 + w.x * 1.7 + w.y) * .035); transformed.z += aM.w * g * cos(uT * 1.3 + w.z * .4) * .1; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <color_pars_fragment>', THREE.ShaderChunk.color_pars_fragment.replaceAll('varying', 'centroid varying')).replace('#include <normal_pars_fragment>', THREE.ShaderChunk.normal_pars_fragment.replaceAll('varying', 'centroid varying')).replace('#include <common>', '#include <common>\ncentroid varying vec4 vM; centroid varying vec3 vP; uniform vec3 uFlash, uRageC, uTurnC; uniform float uWet; uniform float uT, uFade, uRim, uRage, uTurn; float h3(vec3 p){ return fract(sin(dot(floor(p), vec3(12.9, 78.2, 37.7))) * 43758.5); }' + GRAIN + (o.fine ? FINE : ''))
      .replace('#include <color_fragment>', 'vec3 cw = pow(clamp(vColor.rgb, 0., 1.), vec3(2.2)); diffuseColor.rgb *= cw; if (uFade > 0. && h3(gl_FragCoord.xyz * vec3(.5, .5, 0.)) < uFade) discard;' + (o.fine ? FINE_COL + ' if (uTurn > 0.) { float e = uTurn * 2.3 - .15 - vP.y + (n3(vP * 9.) - .5) * .25, t = smoothstep(-.02, .06, e); vec3 tc = uTurnC * (.6 + .8 * n3(vP * 30.)); diffuseColor.rgb = mix(diffuseColor.rgb, tc, t); fM *= 1. - t; fR = mix(fR, .28, t); fE = mix(fE, uTurnC * .12, t) + uTurnC * 5. * smoothstep(.09, 0., abs(e)); }' : GRAIN_COL))
      .replace('#include <roughnessmap_fragment>', o.fine ? 'float roughnessFactor = fR;' : 'float roughnessFactor = clamp(vM.x + gH * .25, .05, 1.);').replace('#include <metalnessmap_fragment>', o.fine ? 'float metalnessFactor = fM;' : 'float metalnessFactor = vM.y;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif (vM.w > .001) normal = normalize(vNormal);\nnormal = bumped(normal, -vViewPosition, ' + (o.fine ? 'fH' : 'gH * gN * .016') + ');')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += cw * vM.z * 4.2 + uFlash' + (o.fine ? ' + fE' : '') + ';')
      .replace('#include <opaque_fragment>', 'float rm = pow(1. - clamp(dot(normal, geometryViewDir), 0., 1.), 3.); outgoingLight += rm * uRim * (cw + .08) * (hemisphereLights0());\n#include <opaque_fragment>'.replace('(hemisphereLights0())', '(ambientLightColor + .6)').replace('#include <opaque_fragment>', 'if (!(dot(outgoingLight, vec3(1.)) < 2e3)) outgoingLight = diffuseColor.rgb * .3; ' + (o.fine ? '\n#if NUM_DIR_LIGHTS > 0\nif (fSk > .5) { float wl = dot(normal, directionalLights[0].direction) * .5 + .5; outgoingLight += diffuseColor.rgb * directionalLights[0].color * vec3(.060, .017, .009) * smoothstep(.22, .50, wl) * smoothstep(.80, .52, wl); }\n#endif\noutgoingLight = min(outgoingLight, diffuseColor.rgb * 9. + totalEmissiveRadiance + 1.6);' : '') + '\n#include <opaque_fragment>'));
  }; m.customProgramCacheKey = () => o.fine ? 'fine' : 'paint'; return m;
}
const MAT = paint(), GEO = {}, HEAD = {};
const unpack = async b64 => { const raw = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); const buf = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); return buf; };
async function loadModels(b64) {
  const buf = await unpack(b64), hl = new DataView(buf).getUint32(0, true);
  const HD = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))); Object.assign(HEAD, HD); const base = 4 + hl, al = n => n + (-n & 3);
  for (const k in HD) {
    const e = HEAD[k], n = e.n, g = new THREE.BufferGeometry(); let o = base + e.o; const P = new Uint16Array(buf, o, n * 3), p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) { const a = i % 3; p[i] = e.lo[a] + P[i] / 65535 * (e.hi[a] - e.lo[a]); } o = al(o + n * 6 - base - e.o) + base + e.o;
    const step = (T, m) => { const a = new T(buf, o, n * m); o += al(n * m); return a; };
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(step(Int8Array, 3), 3, true)); g.setAttribute('color', new THREE.BufferAttribute(step(Uint8Array, 3), 3, true)); g.setAttribute('aM', new THREE.BufferAttribute(step(Uint8Array, 4), 4, true));
    if (e.rig) { const I = step(Uint8Array, 2), W = step(Uint8Array, 1), si = new Uint8Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = I[i * 2]; si[i * 4 + 1] = I[i * 2 + 1]; sw[i * 4] = W[i] / 255; sw[i * 4 + 1] = 1 - W[i] / 255; } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); }
    g.setIndex(new THREE.BufferAttribute(e.wide ? new Uint32Array(buf, o, e.t * 3) : new Uint16Array(buf, o, e.t * 3), 1)); g.computeBoundingSphere(); GEO[k] = g;
  } return Object.keys(HD);
}
const G = { mode: 'title', t: 0, slow: 0, stop: 0, shake: 0 };
