// ===== IMAX-style colour grading with 3D LUTs. Five 32x32x32 lookup tables are generated at start-up (there is no
// licensed IMAX LUT; these are built to the large-format look): a base grade (deep, clean blacks, a soft filmic
// highlight roll-off, teal shadows and warm highlights, olive-emerald foliage, rich skin and steel), a Warm Epic
// and a Bleach Bypass alternative, a moonlit night LUT that fades in after dusk, and a combat LUT that drains
// everything but blood-red as a fight heats up. Cinematic moments (kill-cams, standoffs, the duel) open the frame
// to IMAX's 1.90:1 expanded aspect ratio. L cycles the grade. =====
const IMAX = { preset: 0, names: ['IMAX Large-Format', 'IMAX Warm Epic', 'IMAX Bleach Bypass', 'Original grade'], luts: null, effect: null, night: 0, fight: 0, bars: 0, amt: 1 };
try { const v = +localStorage.getItem('rc-grade'); if (v >= 0 && v < 4) IMAX.preset = v; } catch (e) {}
const LUT_N = 32;
const _lum = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
function _hsv(c) { const [r, g, b] = c, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d > 1e-6) { if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h *= 60; if (h < 0) h += 360; } return [h, mx > 0 ? d / mx : 0, mx]; }
function _rgb(h, s, v) { const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c; const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return [r + m, g + m, b + m]; }
const _band = (h, a, b, soft = 18) => Math.min(smooth(a - soft, a, h), 1 - smooth(b, b + soft, h));
const _sat = (c, s) => { const l = _lum(c); return c.map((v) => l + (v - l) * s); };
// filmic S-curve on a 0..1 display value: dense toe, gentle shoulder
function _film(x, contrast, toe = 0.004) { let y = 0.4 + (x - 0.4) * contrast; if (y < 0.1) y = 0.1 * Math.exp((y - 0.1) / 0.1); if (y > 0.86) y = 0.86 + 0.14 * (1 - Math.exp(-(y - 0.86) / 0.14)); return toe + Math.min(1, y) * (1 - toe); }
function _hueWork(c, o) {
  let [h, s, v] = _hsv(c);
  const green = _band(h, 75, 165), skin = _band(h, 12, 48, 12), sky = _band(h, 185, 240), red = Math.max(_band(h, -20, 14, 10), _band(h, 340, 380, 10));
  h -= green * o.greenShift; s *= 1 - green * o.greenDesat; v *= 1 - green * o.greenDark;
  s *= 1 + skin * o.skinSat; h -= sky * o.skyShift; s *= 1 + sky * o.skySat; s *= 1 + red * (o.redSat || 0);
  s *= 1 - (1 - red) * (o.nonRedDesat || 0);
  return _rgb((h + 360) % 360, Math.min(1, s), Math.min(1, v));
}
function _split(c, sh, hi, k = 1) { const l = _lum(c), a = Math.pow(1 - l, 2.2) * k, b = l * l * k, o = [c[0] + sh[0] * a + hi[0] * b, c[1] + sh[1] * a + hi[1] * b, c[2] + sh[2] * a + hi[2] * b], l2 = _lum(o); return l2 > 1e-4 ? o.map((v) => v * (l / l2)) : o; }
const LUT_LOOKS = {
  imax(c) { c = c.map((x) => _film(x, 1.3)); c = _hueWork(c, { greenShift: 10, greenDesat: 0.08, greenDark: 0.14, skinSat: 0.16, skyShift: 8, skySat: 0.14, redSat: 0.14 }); c = _split(c, [-0.03, 0.012, 0.05], [0.05, 0.016, -0.045]); return _sat(c, 1.12); },
  warm(c) { c = c.map((x) => _film(x, 1.38)); c = _hueWork(c, { greenShift: 16, greenDesat: 0.14, greenDark: 0.16, skinSat: 0.22, skyShift: 12, skySat: 0.18, redSat: 0.16 }); c = _split(c, [-0.045, 0.02, 0.07], [0.08, 0.03, -0.065]); return _sat(c, 1.14); },
  bleach(c) { const l = _lum(c), ov = c.map((x) => (l < 0.5 ? 2 * x * l : 1 - 2 * (1 - x) * (1 - l))); c = c.map((x, i) => x + (ov[i] - x) * 0.5); c = c.map((x) => _film(x, 1.22, 0.002)); c = _hueWork(c, { greenShift: 6, greenDesat: 0.35, greenDark: 0.06, skinSat: 0, skyShift: 5, skySat: 0, redSat: 0.25, nonRedDesat: 0.3 }); return _split(c, [-0.006, 0.004, 0.016], [0.012, 0.01, 0.0]); },
  night(c) { c = c.map((x) => _film(x, 1.1, 0.003)); let [h, s, v] = _hsv(c); const fire = _band(h, 10, 50, 12) * smooth(0.35, 0.7, v); s *= 1 - 0.32 * (1 - fire); c = _rgb(h, s, v); return _split(c, [-0.014, 0.004, 0.04], [-0.006, 0.004, 0.018], 1); },
  // large-format film for the Arc: hard contrast, cool teal shadows, warm skin and fire, desaturated greens and skies
  nolan(c) { c = c.map((x) => _film(Math.pow(x, 0.9), 1.12, 0.012)); c = _hueWork(c, { greenShift: 14, greenDesat: 0.35, greenDark: 0.1, skinSat: 0.05, skyShift: 6, skySat: -0.18, redSat: -0.05 }); c = _split(c, [-0.03, 0, 0.035], [0.035, 0.018, -0.02]); return _sat(c, 0.94); },
  fight(c) { c = c.map((x) => _film(x, 1.14, 0.002)); c = _hueWork(c, { greenShift: 0, greenDesat: 0.22, greenDark: 0.05, skinSat: 0, skyShift: 0, skySat: -0.1, redSat: 0.35, nonRedDesat: 0.16 }); return _split(c, [-0.004, 0.002, 0.012], [0.024, 0.006, -0.012]); },
};
function makeLut(fn) {
  const N = LUT_N, d = new Uint8Array(N * N * N * 4);
  for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) {
    const o = fn([r / (N - 1), g / (N - 1), b / (N - 1)]), i = ((b * N + g) * N + r) * 4;
    d[i] = Math.round(clamp(o[0], 0, 1) * 255); d[i + 1] = Math.round(clamp(o[1], 0, 1) * 255); d[i + 2] = Math.round(clamp(o[2], 0, 1) * 255); d[i + 3] = 255;
  }
  const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.generateMipmaps = false; t.needsUpdate = true; return t;
}
const IMAX_FRAG = `uniform highp sampler3D lutA; uniform highp sampler3D lutN; uniform highp sampler3D lutF; uniform highp sampler3D lutW;
  uniform float uNight, uFight, uAmt, uBars, uWar, uTime;
  vec3 lut(highp sampler3D t, vec3 c) { return texture(t, clamp(c, 0.0, 1.0) * ${((LUT_N - 1) / LUT_N).toFixed(6)} + ${(0.5 / LUT_N).toFixed(6)}).rgb; }
  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec3 c = pow(clamp(inputColor.rgb, 0.0, 1.0), vec3(1.0 / 2.2));
    vec3 g = lut(lutA, c); g = mix(g, lut(lutN, g), uNight); g = mix(g, lut(lutF, g), uFight);
    g = mix(g, lut(lutW, mix(c, g, 0.25)), uWar); // graded from the source: stacking contrast curves crushed the shadows
    c = mix(c, g, uAmt);
    if (uWar > 0.001) { vec2 q = uv - 0.5; c *= mix(1.0, 1.0 - dot(q, q) * 1.15, uWar);
      vec2 gp = floor(uv * vec2(960.0, 540.0)) + fract(uTime * 23.0) * 517.0; float n = fract(sin(dot(gp, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      float lum = dot(c, vec3(0.299, 0.587, 0.114)); c += n * 0.055 * uWar * (1.0 - lum * 0.7); }
    if (uv.y < uBars || uv.y > 1.0 - uBars) c = vec3(0.0);
    outputColor = vec4(pow(c, vec3(2.2)), inputColor.a); }`;
function imaxEffect(P) {
  try {
    IMAX.luts = { imax: makeLut(LUT_LOOKS.imax), warm: makeLut(LUT_LOOKS.warm), bleach: makeLut(LUT_LOOKS.bleach), night: makeLut(LUT_LOOKS.night), fight: makeLut(LUT_LOOKS.fight), nolan: makeLut(LUT_LOOKS.nolan) };
    IMAX.effect = new P.Effect('imaxGrade', IMAX_FRAG, { uniforms: new Map([['lutA', new THREE.Uniform(IMAX.luts.imax)], ['lutN', new THREE.Uniform(IMAX.luts.night)], ['lutF', new THREE.Uniform(IMAX.luts.fight)], ['uNight', new THREE.Uniform(0)], ['uFight', new THREE.Uniform(0)], ['uAmt', new THREE.Uniform(1)], ['uBars', new THREE.Uniform(0)], ['lutW', new THREE.Uniform(IMAX.luts.nolan)], ['uWar', new THREE.Uniform(0)], ['uTime', new THREE.Uniform(0)]]) });
    applyGradePreset(); return [IMAX.effect];
  } catch (e) { console.warn('IMAX grade unavailable', e && e.message); IMAX.effect = null; return []; }
}
function applyGradePreset() {
  if (!IMAX.effect) return; const u = IMAX.effect.uniforms;
  u.get('lutA').value = IMAX.luts[['imax', 'warm', 'bleach', 'imax'][IMAX.preset]];
}
function cycleGrade() { IMAX.preset = (IMAX.preset + 1) % IMAX.names.length; applyGradePreset(); try { localStorage.setItem('rc-grade', IMAX.preset); } catch (e) {} toast('Colour grade: ' + IMAX.names[IMAX.preset]); }
const _updatePostImax = updatePost;
updatePost = function (dt) {
  _updatePostImax(dt);
  if (!IMAX.effect) return; const u = IMAX.effect.uniforms, k = Math.min(1, dt * 2.5);
  IMAX.amt += ((IMAX.preset === 3 ? 0 : 1) - IMAX.amt) * k;
  IMAX.night += (clamp(1 - ENV.daylight * 1.3, 0, 1) * 0.85 - IMAX.night) * k;
  const heat = typeof METAL !== 'undefined' && METAL.state === 'play' ? (METAL.intensity > 1 ? 0.8 : 0.55) : COMBAT.inFight ? 0.45 : 0;
  const war = typeof WZ !== 'undefined' && WZ.on; IMAX.war = (IMAX.war || 0) + ((war ? 1 : 0) - (IMAX.war || 0)) * Math.min(1, dt * 2);
  IMAX.fight += ((war ? heat * 0.3 : heat) - IMAX.fight) * Math.min(1, dt * 1.5);
  // IMAX expanded aspect ratio (1.90:1) during cinematic beats, when the screen is wider than tall
  // the Arc runs in 2.20:1 (70 mm) for its cinematic beats
  const cine = (CINE.t > 0 || STANDOFF.on || (UI_STATE.dialog && !IS_TOUCH)) && !UI_STATE.forge, a = innerWidth / innerHeight;
  const warCine = war && WZ.cine > 0, ratio = warCine ? 2.2 : 1.9;
  IMAX.bars += (((cine || warCine) && a < ratio && a > 1.2 ? (1 - a / ratio) / 2 : 0) - IMAX.bars) * Math.min(1, dt * 5);
  u.get('uAmt').value = IMAX.amt; u.get('uNight').value = IMAX.night; u.get('uFight').value = IMAX.fight; u.get('uBars').value = IMAX.bars;
  u.get('uWar').value = IMAX.war; u.get('uTime').value = (u.get('uTime').value + dt) % 1000;
};
addEventListener('keydown', (e) => { if (e.code === 'KeyL' && !e.repeat && !(e.target && e.target.tagName === 'INPUT')) cycleGrade(); });
setTimeout(() => { if (window.__game) window.__game._grade = () => ({ IMAX, cycleGrade, LUT_LOOKS, makeLut }); }, 0);
