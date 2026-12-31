// Clone Wars: Geonosis. Helpers, renderer with ACES, input. Ombra is left untouched; this game stands on its own.
const { sin, cos, abs, min, max, PI, hypot, floor, atan2, sqrt, pow, exp, random, sign, round } = Math;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
const wrap = a => { a = (a + PI) % (2 * PI); return a < 0 ? a + PI : a - PI; };
const rnd = (a, b) => a + random() * (b - a), pick = a => a[floor(random() * a.length)];
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), $ = q => document.querySelector(q);
const hash2 = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const vnoise = (x, y) => { const a = floor(x), b = floor(y), u = x - a, v = y - b, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v); return lerp(lerp(hash2(a, b), hash2(a + 1, b), s), lerp(hash2(a, b + 1), hash2(a + 1, b + 1), s), t); };
const fbm = (x, y, o = 4) => { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x, y); n += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; } return s / n; };
const canvas = $('#view'), TEST = /[?&]test/.test(location.search);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, TEST ? 1 : 1.6));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, .12, 900);
scene.fog = new THREE.FogExp2(0xc47848, 0.0072);
scene.background = new THREE.Color(0xc98452);
const key = {}, hit = {}, mouse = { dx: 0, dy: 0 }; let locked = false;
const press = k => { if (!key[k]) hit[k] = 1; key[k] = 1; }, release = k => { key[k] = 0; };
addEventListener('keydown', e => { if (/^(Tab|Space|Arrow)/.test(e.code)) e.preventDefault(); if (!e.repeat) press(e.code); audioStart(); });
addEventListener('keyup', e => release(e.code));
canvas.addEventListener('mousedown', e => { audioStart(); if (!TEST && !locked) { canvas.requestPointerLock?.(); } press('M' + e.button); });
addEventListener('mouseup', e => release('M' + e.button));
addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; });
addEventListener('mousemove', e => { if (locked || TEST) { mouse.dx += e.movementX || 0; mouse.dy += e.movementY || 0; } });
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); if (GFX.composer) GFX.composer.setSize(w, h); if (GFX.n8) GFX.n8.setSize(w, h); }
addEventListener('resize', resize);
const G = { t: 0, mode: 'title', shake: 0, slow: 1, hot: 0 };
const AFTER = []; const after = (t, f) => AFTER.push({ t, f });
function tickAfter(dt) { for (let i = AFTER.length - 1; i >= 0; i--) { AFTER[i].t -= dt; if (AFTER[i].t <= 0) { const f = AFTER[i].f; AFTER.splice(i, 1); f(); } } }
