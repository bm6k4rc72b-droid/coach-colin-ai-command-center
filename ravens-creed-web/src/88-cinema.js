// ===== Cinema pass: the large-format look pushed further. Film-stock grades baked on top of the IMAX grade (free
// GlassMeter LUTs, CC BY 4.0), an anamorphic lens pass (blue horizontal streaks off bright lights, red-orange film
// halation round highlights, a touch of sharpening for that crisp large-format edge), a mastering bus for the sound
// (glue compressor, limiter and a convolution hall whose size follows the place you stand in), sharper shadows and
// brighter metal, grounded combat stances per weapon, and summons that arrive like a set-piece. =====
const CINEMA = { effect: null, pass: null, streak: 0.55, hal: 0.4, sharp: 0.22, bus: null, wet: 0.12 };

// ---------------------------------------------------------------- film-stock grades over the IMAX base
function filmLutSampler(key) {
  const raw = atob(FILM_LUTS[key].d), N = 17, d = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) d[i] = raw.charCodeAt(i);
  const at = (r, g, b) => { const i = ((b * N + g) * N + r) * 3; return [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255]; };
  return (c) => {
    const f = c.map((v) => clamp(v, 0, 1) * (N - 1)), i0 = f.map((v) => Math.min(N - 2, Math.floor(v))), t = f.map((v, k) => v - i0[k]), o = [0, 0, 0];
    for (let dz = 0; dz < 2; dz++) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      const w = (dx ? t[0] : 1 - t[0]) * (dy ? t[1] : 1 - t[1]) * (dz ? t[2] : 1 - t[2]), s = at(i0[0] + dx, i0[1] + dy, i0[2] + dz); o[0] += s[0] * w; o[1] += s[1] * w; o[2] += s[2] * w;
    }
    return o;
  };
}
const FILM_PRESETS = [['IMAX · Tungsten 800 film', 't800', 0.55], ['IMAX · Portrait 400 film', 'portra', 0.7], ['IMAX · Slide 50 film', 'velvia', 0.6], ['IMAX · Vivid 100 film', 'ektar', 0.65]];
function bakeFilmLuts() {
  const base = IMAX.luts && IMAX.luts.imax; if (!base || IMAX.luts.film_t800) return;
  const N = LUT_N, src = base.image.data;
  for (const [name, key, amt] of FILM_PRESETS) {
    const film = filmLutSampler(key), d = new Uint8Array(N * N * N * 4);
    for (let i = 0; i < N * N * N; i++) { const g = [src[i * 4] / 255, src[i * 4 + 1] / 255, src[i * 4 + 2] / 255], f = film(g); for (let k = 0; k < 3; k++) d[i * 4 + k] = Math.round(clamp(g[k] + (f[k] - g[k]) * amt, 0, 1) * 255); d[i * 4 + 3] = 255; }
    const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.generateMipmaps = false; t.needsUpdate = true;
    IMAX.luts['film_' + key] = t;
  }
  for (const [name] of FILM_PRESETS) if (!IMAX.names.includes(name)) IMAX.names.push(name);
  try { const v = +localStorage.getItem('rc-grade'); if (v >= 4 && v < IMAX.names.length) { IMAX.preset = v; applyGradePreset(); } } catch (e) {}
}
const _applyGradeCine = applyGradePreset;
applyGradePreset = function () {
  if (IMAX.effect && IMAX.preset >= 4) { const p = FILM_PRESETS[IMAX.preset - 4]; if (p && IMAX.luts['film_' + p[1]]) { IMAX.effect.uniforms.get('lutA').value = IMAX.luts['film_' + p[1]]; return; } }
  return _applyGradeCine();
};
const _imaxEffectCine = imaxEffect;
imaxEffect = function (P) { const r = _imaxEffectCine(P); try { bakeFilmLuts(); } catch (e) { console.warn('film luts', e && e.message); } return r; };

// ---------------------------------------------------------------- anamorphic lens, halation, sharpening
const CINEMA_FRAG = `uniform float uStreak, uHal, uSharp;
  vec3 hi(vec2 p, float t) { return max(texture2D(inputBuffer, p).rgb - t, 0.0); }
  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec3 c = inputColor.rgb; vec2 tx = texelSize;
    vec3 n = texture2D(inputBuffer, uv + vec2(tx.x, 0.0)).rgb + texture2D(inputBuffer, uv - vec2(tx.x, 0.0)).rgb + texture2D(inputBuffer, uv + vec2(0.0, tx.y)).rgb + texture2D(inputBuffer, uv - vec2(0.0, tx.y)).rgb;
    c += (c - n * 0.25) * uSharp;
    vec3 s = vec3(0.0);
    for (int i = 1; i <= 14; i++) { float o = float(i) * tx.x * 7.0, k = exp(-float(i) * 0.22); s += (hi(uv + vec2(o, 0.0), 0.8) + hi(uv - vec2(o, 0.0), 0.8)) * k; }
    c += s * vec3(0.32, 0.55, 1.0) * uStreak * 0.5;
    vec3 h = vec3(0.0);
    for (int i = 1; i <= 4; i++) { float o = float(i) * 2.2; h += hi(uv + vec2(o * tx.x, 0.0), 0.7) + hi(uv - vec2(o * tx.x, 0.0), 0.7) + hi(uv + vec2(0.0, o * tx.y), 0.7) + hi(uv - vec2(0.0, o * tx.y), 0.7); }
    c += dot(h, vec3(0.333)) * vec3(1.0, 0.32, 0.12) * uHal * 0.18;
    outputColor = vec4(max(c, 0.0), inputColor.a); }`;
const _setupComposerCine = setupComposer;
setupComposer = async function () {
  await _setupComposerCine();
  try {
    if (!PP.ok || !composer || IS_TOUCH || LITE) return;
    const P = PP.lib;
    CINEMA.effect = new P.Effect('rcCinema', CINEMA_FRAG, { attributes: P.EffectAttribute.CONVOLUTION, uniforms: new Map([['uStreak', new THREE.Uniform(CINEMA.streak)], ['uHal', new THREE.Uniform(CINEMA.hal)], ['uSharp', new THREE.Uniform(CINEMA.sharp)]]) });
    CINEMA.pass = new P.EffectPass(camera, CINEMA.effect);
    const i = composer.passes.indexOf(PP.caPass); composer.addPass(CINEMA.pass, i >= 0 ? i : undefined);
  } catch (e) { console.warn('cinema pass', e && e.message); CINEMA.pass = null; }
};
const _updatePostCine = updatePost;
updatePost = function (dt) {
  _updatePostCine(dt);
  if (!CINEMA.effect) return; const u = CINEMA.effect.uniforms, night = clamp(1 - ENV.daylight * 1.3, 0, 1);
  u.get('uStreak').value = CINEMA.streak * (0.45 + 0.75 * night) * (IMAX.preset === 3 ? 0 : 1); u.get('uHal').value = CINEMA.hal * (IMAX.preset === 3 ? 0 : 1); u.get('uSharp').value = CINEMA.sharp;
  if (CINEMA.pass) CINEMA.pass.enabled = !(window.__game.fps && window.__game.fps < 24 && UI_STATE.started);
};

// ---------------------------------------------------------------- the sound: a mastering bus with a hall
function impulse(ctx, sec, decay) { const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay) * (i < ctx.sampleRate * 0.012 ? i / (ctx.sampleRate * 0.012) : 1); } return b; }
function cinemaBus() {
  const ctx = AUD.ctx; if (!ctx || CINEMA.bus || !AUD.master) return;
  try {
    const glue = ctx.createDynamicsCompressor(); glue.threshold.value = -18; glue.knee.value = 12; glue.ratio.value = 3; glue.attack.value = 0.012; glue.release.value = 0.22;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -2.5; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.09;
    const lowShelf = ctx.createBiquadFilter(); lowShelf.type = 'lowshelf'; lowShelf.frequency.value = 110; lowShelf.gain.value = 3.5;
    const air = ctx.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 9000; air.gain.value = 2;
    const verb = ctx.createConvolver(); verb.buffer = impulse(ctx, 2.6, 3.2); const wet = ctx.createGain(); wet.gain.value = CINEMA.wet; const pre = ctx.createBiquadFilter(); pre.type = 'highpass'; pre.frequency.value = 220;
    AUD.master.disconnect(); AUD.master.connect(lowShelf); lowShelf.connect(air); air.connect(glue); AUD.master.connect(pre); pre.connect(verb); verb.connect(wet); wet.connect(glue); glue.connect(lim); lim.connect(ctx.destination);
    CINEMA.bus = { glue, lim, wet, verb };
  } catch (e) { console.warn('cinema bus', e && e.message); CINEMA.bus = { failed: true }; }
}
const _sfxCine = sfx;
sfx = function (name) {
  if (AUD.ctx && !CINEMA.bus) cinemaBus();
  _sfxCine(name);
  if (!AUD.ctx) return;
  // a sub-bass body under every heavy impact, and a short metallic ring under clashes
  if (name === 'hit' || name === 'heavyHit' || name === 'crit') tone(62, 0.22, 0.11, 'sine', -0.5);
  else if (name === 'parry' || name === 'block' || name === 'clang') tone(1760, 0.5, 0.02, 'sine', -0.08);
  else if (name === 'boom' || name === 'thunderNear') tone(34, 1.4, 0.2, 'sine', -0.3);
};

// ---------------------------------------------------------------- picture: sharper shadows, brighter metal
function cinemaMaterials() {
  if (!IS_TOUCH && !LITE && sun.shadow.mapSize.x < 4096) { sun.shadow.mapSize.set(4096, 4096); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } sun.shadow.radius = 2.5; sun.shadow.normalBias = 0.035; }
  const seen = new Set();
  scene.traverse((o) => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) { if (!m || seen.has(m) || !m.isMeshStandardMaterial) continue; seen.add(m); if (m.metalness > 0.5) m.envMapIntensity = Math.max(m.envMapIntensity ?? 1, 1.45); else if (m.roughness < 0.45) m.envMapIntensity = Math.max(m.envMapIntensity ?? 1, 1.15); } });
}

// ---------------------------------------------------------------- grounded combat stances
const _poseCine = Char.prototype.pose;
Char.prototype.pose = function (state, v) {
  _poseCine.call(this, state, v);
  if (this !== player.ch) return; const g = this.guard || 0; if (g < 0.02 || state !== 'idle') return;
  const kind = (weaponDef() || {}).kind, t = COMBAT.now || 0, br = Math.sin(t * 1.9) * 0.025, sway = Math.sin(t * 0.8) * 0.04;
  const S = { katana: [0.42, 0.55, 0.32, 0.06], buster: [0.18, 0.7, 0.45, 0.1], plasma: [0.3, 0.45, 0.28, 0.05], key: [0.3, 0.5, 0.3, 0.05], gunblade: [0.35, 0.5, 0.3, 0.06] }[kind] || [0.28, 0.5, 0.3, 0.06];
  const [blade, knee, thigh, drop] = S;
  v[C.chYaw] = (v[C.chYaw] || 0) + (blade + sway) * g; v[C.hipYaw] = (v[C.hipYaw] || 0) - blade * 0.4 * g;
  v[C.tLX] = (v[C.tLX] || 0) - thigh * g; v[C.kLX] = (v[C.kLX] || 0) + knee * g; v[C.tRX] = (v[C.tRX] || 0) + thigh * 0.35 * g; v[C.kRX] = (v[C.kRX] || 0) + knee * 0.7 * g;
  if (v[C.hipY] !== undefined) v[C.hipY] -= drop * g; v[C.spX] = (v[C.spX] || 0) + (0.08 + br) * g; v[C.nkX] = (v[C.nkX] || 0) - 0.06 * g;
};

// ---------------------------------------------------------------- summons arrive like a set-piece
const SUMMON_CINE_LIGHT = new THREE.PointLight(0xffffff, 0, 40, 1.4); scene.add(SUMMON_CINE_LIGHT);
const _startSummonCine = startSummon;
startSummon = function (i) {
  const before = SUMMON.on; _startSummonCine(i); if (!SUMMON.on || SUMMON.on === before) return;
  const S = SUMMON.on, rgb = S.glow || [1.6, 1.4, 0.8];
  if (typeof cine === 'function') cine(player.yaw + Math.PI * 0.72, 10, 0.32, 2.4);
  impactKick(0.5); ENV.flash = Math.max(ENV.flash, 0.35);
  for (let k = 0; k < 3; k++) setTimeout(() => { if (typeof ringFx === 'function') ringFx(player.pos, rgb, 6 + k * 4, 1.1); }, k * 220);
  // one light kept in the scene for every summon: adding and removing a light makes three.js recompile every material
  const L = SUMMON_CINE_LIGHT; L.color.setRGB(...rgb).multiplyScalar(0.6); L.position.copy(player.pos).add(_v.set(0, 3, 0));
  const t0 = performance.now(), tick = () => { const k = (performance.now() - t0) / 2600; L.intensity = 120 * Math.sin(Math.min(1, k) * Math.PI); if (k < 1) requestAnimationFrame(tick); else L.intensity = 0; }; tick();
  sfx('ward');
};

const _setupHeroCine = setupHeroCombat;
setupHeroCombat = function () { _setupHeroCine(); setTimeout(() => { try { cinemaMaterials(); } catch (e) { console.warn('cinema mats', e); } }, 0); };
setTimeout(() => { if (window.__game) window.__game._cine = () => ({ CINEMA, IMAX, FILM_LUTS, bakeFilmLuts, cinemaMaterials }); }, 0);
