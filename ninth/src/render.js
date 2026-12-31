// The camera's last word: ambient shade, glow, long horizontal flares, a warm film grade, grain, and a picture that stays smooth.
import { THREE, clamp, lerp, min, max, floor, TIER, SET, G, TEST, exp, Q_, AIR } from './core.js'; import { scene, camera } from './kit.js'; import { Sky, City } from './city.js';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, SMAAEffect, Effect, EffectAttribute, BlendFunction, ToneMappingEffect, ToneMappingMode } from 'postprocessing'; import { N8AOPostPass } from 'n8ao';
export let R, comp, grade, sharp; export const LOOK = { hurt: 0, sat: 1, dark: 0, slow: 0, bars: 0 };
// How much detail the machine can carry. 1 is everything; a struggling machine thins the grass
// and pulls the street furniture in before anything else is given up.
export const LOAD = { ease: 1 };
class Streak extends Effect {   // light pulled sideways, the way old wide lenses do it
  constructor() { super('Streak', 'uniform sampler2D tK; void mainImage(const in vec4 c, const in vec2 uv, out vec4 o){ vec3 k = texture2D(tK, uv).rgb; o = vec4(c.rgb + k * vec3(.75, .90, 1.1) * .09, c.a); }', { blendFunction: BlendFunction.NORMAL, uniforms: new Map([['tK', new THREE.Uniform(null)]]) }); const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.a = new THREE.WebGLRenderTarget(8, 8, o); this.b = new THREE.WebGLRenderTarget(8, 8, o); this.m = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: 0 }, f: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform float d, f; void main(){ vec3 s = vec3(0.); float w = 0.; for (int i = -6; i <= 6; i++) { float k = exp(-float(i * i) * .05); vec3 c = min(texture2D(t, u + vec2(float(i) * d, 0.)).rgb, vec3(24.)); if (f > .5) c = max(c - 2.2, 0.); s += c * k; w += k; } gl_FragColor = vec4(s / w, 1.); }', depthTest: false, depthWrite: false }); this.s = new THREE.Scene(); this.s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m)); this.c = new THREE.Camera(); }
  setSize(w, h) { this.a.setSize(max(4, w >> 2), max(4, h >> 2)); this.b.setSize(max(4, w >> 2), max(4, h >> 2)); }
  update(r, i) { const u = this.m.uniforms, go = (src, dst, d, f) => { u.t.value = src; u.d.value = d; u.f.value = f; r.setRenderTarget(dst); r.render(this.s, this.c); }; go(i.texture, this.a, .0022, 1); go(this.a.texture, this.b, .010, 0); go(this.b.texture, this.a, .030, 0); r.setRenderTarget(null); this.uniforms.get('tK').value = this.a.texture; }
}
// light you can see in the air. From the eye out along every ray, ask the sun's own shadow map whether that bit of air is lit: buildings, trees and people cut real shafts
class Shafts extends Effect {
  constructor() { super('Shafts', 'uniform sampler2D tK; uniform vec2 uPx; void mainImage(const in vec4 c, const in vec2 uv, out vec4 o){ vec3 k = vec3(0.); for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) k += texture2D(tK, uv + vec2(float(i), float(j)) * uPx * 1.35).rgb; o = vec4(c.rgb + k / 9., c.a); }', { blendFunction: BlendFunction.NORMAL, attributes: EffectAttribute.DEPTH, uniforms: new Map([['tK', new THREE.Uniform(null)], ['uPx', new THREE.Uniform(new THREE.Vector2())]]) });
    this.a = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false }); this.m = new THREE.ShaderMaterial({ uniforms: { tD: { value: null }, tS: { value: null }, uV: { value: new THREE.Matrix4() }, uS: { value: new THREE.Matrix4() }, uE: { value: new THREE.Vector3() }, uD: AIR.uSunD, uC: AIR.uSunC, uT: AIR.uT, uK: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `precision highp sampler2DShadow; varying vec2 u; uniform sampler2D tD; uniform sampler2DShadow tS; uniform mat4 uV, uS; uniform vec3 uE, uD, uC; uniform float uT, uK;
void main(){ vec4 q = uV * vec4(vec3(u, texture2D(tD, u).r) * 2. - 1., 1.); vec3 v = q.xyz / q.w - uE; float L = length(v), D = min(L, 78.); v /= L; float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), a = 0.; const int N = ${TIER > 1 ? 20 : 12};
 for (int i = 0; i < N; i++) { float f = (float(i) + j) / float(N), d = D * f; vec3 p = uE + v * d; vec4 s = uS * vec4(p, 1.); s.xyz /= s.w; float in_ = step(.004, min(min(s.x, 1. - s.x), min(s.y, 1. - s.y))) * step(s.z, 1.); float lit = in_ > .5 ? texture(tS, vec3(s.xy, s.z - .0015)) : .5; a += lit * exp(-max(p.y, 0.) * .035) * (.75 + .5 * sin(p.x * .31 + p.y * .9 + uT * .22) * sin(p.z * .23 - uT * .15)); }
 float c = max(dot(v, uD), 0.), g = .62, ph = (1. - g * g) / pow(1. + g * g - 2. * g * c, 1.5); gl_FragColor = vec4(min(uC * (a / float(N)) * D * .0024 * (ph + .25) * uK, vec3(6.)), 1.); }`, depthTest: false, depthWrite: false }); this.s = new THREE.Scene(); this.s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m)); this.c = new THREE.Camera(); this.uniforms.get('tK').value = this.a.texture; }
  setDepthTexture(t) { this.m.uniforms.tD.value = t; }
  setSize(w, h) { w = max(4, w >> 2); h = max(4, h >> 2); this.a.setSize(w, h); this.uniforms.get('uPx').value.set(1 / w, 1 / h); }
  update(r) { const u = this.m.uniforms, sh = City.sun?.shadow, k = Sky.shaft || 0; r.setRenderTarget(this.a); if (k > .01 && sh?.map?.depthTexture && u.tD.value) { u.tS.value = sh.map.depthTexture; u.uS.value.copy(sh.matrix); u.uV.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); u.uE.value.setFromMatrixPosition(camera.matrixWorld); u.uK.value = k; r.render(this.s, this.c); } else r.clear(); r.setRenderTarget(null); }
}
class Grade extends Effect {
  constructor() { super('Grade', `uniform float uHurt, uSat, uDark, uSlow, uTm, uAsp, uGold; float hh(vec2 p){ p = fract(p * vec2(443.89, 441.42)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
void mainImage(const in vec4 c, const in vec2 uv, out vec4 o){ vec2 q = uv - .5; float r = dot(q * vec2(1., .82), q * vec2(1., .82)) * 2.; vec3 x = c.rgb; float ca = r * (.0022 + .007 * uSlow + .006 * uHurt); x.r = texture2D(inputBuffer, uv + q * ca).r; x.b = texture2D(inputBuffer, uv - q * ca).b; x = mix(c.rgb, x, step(.0004, ca));
 float l = dot(x, vec3(.2126, .7152, .0722)); vec3 sh = vec3(.93, 1.0, 1.08), hi = vec3(1.05, 1.0, .93); sh = mix(sh, vec3(.90, .99, 1.10), uGold); hi = mix(hi, vec3(1.10, 1.0, .85), uGold); x *= mix(sh, hi, smoothstep(.12, .7, l)); x = mix(vec3(l), x, 1.12 * uSat); x = mix(x, x * x * (3. - 2. * x), .22); x *= 1. - .32 * smoothstep(.3, 1.3, r * 1.3); x = mix(x, vec3(l * .9, l * .85, l * .75), uSlow * .3); x = mix(x, vec3(.55, .03, .02) * (.35 + l), uHurt * smoothstep(.10, .75, r)); x *= 1. - uDark; x *= 1. + (hh(uv * vec2(uAsp, 1.) * 900. + fract(uTm) * 17.) - .5) * .07; o = vec4(max(x, 0.), c.a); }`, { uniforms: new Map([['uHurt', new THREE.Uniform(0)], ['uSat', new THREE.Uniform(1)], ['uDark', new THREE.Uniform(0)], ['uSlow', new THREE.Uniform(0)], ['uTm', new THREE.Uniform(0)], ['uAsp', new THREE.Uniform(1.7)], ['uGold', new THREE.Uniform(0)]]) }); }
  update(r, i, dt) { const u = this.uniforms; u.get('uHurt').value = LOOK.hurt; u.get('uSat').value = LOOK.sat; u.get('uDark').value = LOOK.dark; u.get('uSlow').value = LOOK.slow; u.get('uTm').value += .017; u.get('uGold').value = Sky.gold || 0; u.get('uAsp').value = innerWidth / innerHeight; }
}
// Contrast-adaptive sharpening, after AMD's FidelityFX idea (github.com/GPUOpen-Effects/FidelityFX-FSR2, MIT): when dynamic
// resolution has dropped and the picture is being stretched back up, the lost edges are put back by weighting each pixel
// against the four around it, with the weight falling where the neighbourhood is already high in contrast, so flat sky and
// bright edges are left alone and nothing rings. Its strength follows how far the resolution fell, so at full resolution it
// costs one pass that does nothing and at .55 it does the most work.
class Sharp extends Effect {
  constructor() {
    super('Sharp', `uniform float uK; uniform vec2 uD;
void mainImage(const in vec4 c, const in vec2 uv, out vec4 o){
  if (uK < .004) { o = c; return; }
  vec3 n = texture2D(inputBuffer, uv - vec2(0., uD.y)).rgb, s = texture2D(inputBuffer, uv + vec2(0., uD.y)).rgb;
  vec3 w = texture2D(inputBuffer, uv - vec2(uD.x, 0.)).rgb, e = texture2D(inputBuffer, uv + vec2(uD.x, 0.)).rgb;
  vec3 mn = min(min(min(n, s), min(w, e)), c.rgb), mx = max(max(max(n, s), max(w, e)), c.rgb);
  // how much room is left before a pixel clips, over how much contrast is already here: the adaptive part
  vec3 room = min(mn, 1. - mx) / max(mx, vec3(1e-4));
  vec3 k = clamp(room, 0., 1.) * uK;                       // never past .2, so the divisor below stays well clear of zero
  vec3 r = (c.rgb - (n + s + w + e) * k) / (1. - 4. * k);   // the sharpening filter itself: the middle against its four sides
  o = vec4(clamp(mix(c.rgb, r, .85), mn, mx), c.a);
}`, { uniforms: new Map([['uK', new THREE.Uniform(0)], ['uD', new THREE.Uniform(new THREE.Vector2())]]) });
  }
  update() { const u = this.uniforms, px = R.getPixelRatio(); u.get('uK').value = clamp((1 - scale) * .42, 0, .2); u.get('uD').value.set(1 / max(2, innerWidth * px), 1 / max(2, innerHeight * px)); }
}
let scale = 1, ema = 16, hold = 3, calm = 0, wait = 18, tried = 99, sharpP, gradeP; const base = () => min(devicePixelRatio, [1, 1.35, 2][TIER]);
export function setup() {
  R = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: false }); R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.NoToneMapping; R.toneMappingExposure = 1.75; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.info.autoReset = false; document.body.prepend(R.domElement); R.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); setTimeout(() => location.reload(), 600); });
  comp = new EffectComposer(R, { frameBufferType: THREE.HalfFloatType, multisampling: 0 }); comp.addPass(new RenderPass(scene, camera)); if (TIER) { const n = new N8AOPostPass(scene, camera, 100, 100); Object.assign(n.configuration, { aoRadius: 1.3, distanceFalloff: .8, intensity: 1.5, halfRes: TIER < 2, gammaCorrection: false, color: new THREE.Color(0, 0, 0) }); n.setQualityMode(TIER > 1 ? 'Medium' : 'Performance'); comp.addPass(n); }
  grade = new Grade(); sharp = new Sharp(); const fx = [new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.0, luminanceSmoothing: .6, intensity: .85, radius: .72 })]; if (TIER) fx.unshift(new Shafts(), new Streak()); comp.addPass(new EffectPass(camera, ...fx, new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }))); gradeP = new EffectPass(camera, grade); comp.addPass(gradeP); if (TIER) { gradeP = new EffectPass(camera, new SMAAEffect()); comp.addPass(gradeP); }
  sharpP = new EffectPass(camera, sharp); comp.addPass(sharpP);   // last, and a pass of its own: it reads its neighbours, and they have to be graded and smoothed already
  addEventListener('resize', size); rescale(1);

}
export function size() { const w = innerWidth, h = innerHeight; R.setPixelRatio(base() * scale); R.setSize(w, h); comp.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); document.body.classList.toggle('tall', h > w); }
// if the machine is struggling, draw fewer pixels; if it is coasting, draw more. Checked slowly, so it never flickers
export function rescale(s, on = s < .995) { scale = s; sharpP.enabled = on; sharpP.renderToScreen = on; gradeP.renderToScreen = !on; size(); }   // when the sharpen rests, the pass before it has to be the one that reaches the screen
export function pace(ms, dt) { if (TEST || Q_.has('fix')) return; if (ms > 250) return; ema = lerp(ema, ms, .04); hold -= dt; tried += dt; calm = ema < 18.4 && (scale < 1 || LOAD.ease < 1) ? calm + dt : 0;   // a sixty-a-second screen never reports quicker than 16.7 ms, so a long steady spell is also a reason to try
  if (hold > 0) return; if (ema > 27 && LOAD.ease > .5) LOAD.ease = max(.5, LOAD.ease - .06); else if ((ema < 13.5 || calm > wait) && LOAD.ease < 1) LOAD.ease = min(1, LOAD.ease + .04); let s = scale; if (ema > 22 && scale > .55) { s = max(.55, scale * .88); if (tried < 14) wait = min(300, wait * 2); tried = 99; } else if (scale < 1 && (ema < 14.5 || calm > wait)) { s = min(1, scale * 1.08); if (ema >= 14.5) tried = 0; } if (s !== scale) { calm = 0; rescale(s); hold = 2.5; ema = 17; } else hold = .8; }
export function draw(dt) { R.info.reset(); R.toneMappingExposure = Sky.expo; comp.render(dt); }
