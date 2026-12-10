// ===== Post-processing with pmndrs/postprocessing: merged effect passes, SMAA, mipmap bloom, SSAO (desktop),
// depth of field for cinematics and dialogue, chromatic aberration on heavy impacts, ACES tone mapping, vignette,
// film grain and the Raven's Creed colour grade as a custom Effect. Falls back to the three.js composer if the
// library can't load. =====
const PP = { lib: null, ok: false, dof: null, dofPass: null, ca: null, caPass: null, ssao: null, aoPass: null, normal: null, grade: null, kick: 0, focus: new THREE.Vector3(), dofK: 0 };
async function loadPost() { try { PP.lib = await import('postprocessing'); PP.ok = true; } catch (e) { console.warn('postprocessing unavailable, keeping the three.js composer', e && e.message); } }
const GRADE_FRAG = `uniform float uRaven, uTime;
  float hh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec3 c = inputColor.rgb; float l = dot(c, vec3(0.299, 0.587, 0.114));
    c += mix(vec3(-0.008, 0.0, 0.022), vec3(0.03, 0.015, -0.016), smoothstep(0.15, 0.7, l));
    c = mix(c, c * c * (3.0 - 2.0 * c), 0.18); c = mix(vec3(l), c, 0.9);
    float chroma = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
    vec3 rs = vec3(l * 0.5) * vec3(0.72, 0.84, 1.15); c = mix(c, mix(rs, c * 1.35, smoothstep(0.2, 0.42, chroma)), uRaven);
    c += (hh(uv * vec2(1931.0, 1087.0) + fract(uTime)) - 0.5) * 0.022;
    outputColor = vec4(clamp(c, 0.0, 1.0), inputColor.a); }`;
const _setupComposerPost = setupComposer;
setupComposer = async function () {
  await loadPost();
  if (!PP.ok) { _setupComposerPost(); return; }
  const P = PP.lib, desktop = !IS_TOUCH && !LITE;
  composer = new P.EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
  composer.addPass(new P.RenderPass(scene, camera));
  if (desktop) {
    PP.normal = new P.NormalPass(scene, camera, { resolutionScale: 0.5 }); composer.addPass(PP.normal);
    PP.ssao = new P.SSAOEffect(camera, PP.normal.texture, { blendFunction: P.BlendFunction.MULTIPLY, samples: 9, rings: 3, distanceThreshold: 0.6, distanceFalloff: 0.12, rangeThreshold: 0.015, rangeFalloff: 0.01, luminanceInfluence: 0.6, radius: 0.06, intensity: 1.6, bias: 0.025, resolutionScale: 0.5, depthAwareUpsampling: true });
    PP.aoPass = new P.EffectPass(camera, PP.ssao); composer.addPass(PP.aoPass);
  }
  PP.dof = new P.DepthOfFieldEffect(camera, { worldFocusDistance: 4, worldFocusRange: 3, bokehScale: 3, resolutionScale: 0.5 });
  PP.dofPass = new P.EffectPass(camera, PP.dof); PP.dofPass.enabled = false; composer.addPass(PP.dofPass);
  const bl = new P.BloomEffect({ mipmapBlur: true, intensity: 0.85, luminanceThreshold: 0.82, luminanceSmoothing: 0.25, radius: 0.7 });
  PP.grade = new P.Effect('rcGrade', GRADE_FRAG, { uniforms: new Map([['uRaven', new THREE.Uniform(0)], ['uTime', new THREE.Uniform(0)]]) });
  const tone = new P.ToneMappingEffect({ mode: P.ToneMappingMode.ACES_FILMIC });
  const vig = new P.VignetteEffect({ offset: 0.32, darkness: 0.55 });
  composer.addPass(new P.EffectPass(camera, bl, tone, PP.grade, ...imaxEffect(P), vig));
  PP.ca = new P.ChromaticAberrationEffect({ offset: new THREE.Vector2(0, 0), radialModulation: true, modulationOffset: 0.2 });
  PP.caPass = new P.EffectPass(camera, PP.ca); composer.addPass(PP.caPass);
  if (desktop) composer.addPass(new P.EffectPass(camera, new P.SMAAEffect({ preset: P.SMAAPreset.HIGH })));
  composer.setSize(innerWidth, innerHeight);
  bloom = { enabled: true }; GRADE.pass = null; initPfx();
};
// pmndrs composer sizing and pixel ratio
const _setPRPost = setPR;
setPR = function (pr) { if (!PP.ok) return _setPRPost(pr); PIXEL_RATIO = pr; renderer.setPixelRatio(pr); if (composer) composer.setSize(innerWidth, innerHeight); };
addEventListener('resize', () => { if (PP.ok && composer) composer.setSize(innerWidth, innerHeight); });
function impactKick(k) { PP.kick = Math.max(PP.kick, k); }
function updatePost(dt) {
  if (!PP.ok || !composer) return;
  PP.grade.uniforms.get('uRaven').value = RAVEN.k; PP.grade.uniforms.get('uTime').value = COMBAT.now;
  // chromatic aberration pulses on heavy impacts, executions and lightning
  PP.kick = Math.max(0, PP.kick - dt * 2.4, FEEL.shake * 0.8, ENV.flash * 0.6);
  PP.ca.offset.set(0.0035 * PP.kick, 0.0022 * PP.kick);
  // depth of field during cinematic shots, standoffs and conversations
  const d = UI_STATE.dialog && UI_STATE.dialog.npc && UI_STATE.dialog.npc.pos;
  const want = CINE.t > 0 || STANDOFF.on || !!d ? 1 : 0; PP.dofK += (want - PP.dofK) * Math.min(1, dt * 4);
  PP.dofPass.enabled = PP.dofK > 0.03;
  if (PP.dofPass.enabled) {
    const tgt = d ? d : STANDOFF.on && STANDOFF.e ? STANDOFF.e.pos : player.pos; PP.focus.lerp(_v.set(tgt.x, tgt.y + 1.4, tgt.z), Math.min(1, dt * 6));
    PP.dof.target = PP.focus; PP.dof.bokehScale = 3.2 * PP.dofK;
  }
  // SSAO off when the frame rate is struggling
  if (PP.aoPass) PP.aoPass.enabled = !(window.__game.fps && window.__game.fps < 30 && UI_STATE.started);
}
const _updCombatHudPost = updateCombatHud;
updateCombatHud = function (dt) { _updCombatHudPost(dt); updatePost(dt); updateLOD(); };
// heavy moments kick the lens
const _shakePost = shake;
shake = function (a) { _shakePost(a); if (a >= 0.3) impactKick(a * 1.4); };
setTimeout(() => { window.__game._y = () => ({ PP, LOD, RAG, SPEAK, speakFreely, CAST, HERO_MODEL }); }, 0);
