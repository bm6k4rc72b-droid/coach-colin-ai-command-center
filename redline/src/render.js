// The picture: one renderer, a bloom for the neon and the tail lights, a little grain, and a resolution
// that quietly moves up and down so the frame rate stays put on whatever machine is running it.
import { THREE, AIR, TIER, clamp, lerp, Q_, TEST, G } from './core.js';
import { scene, camera } from './kit.js';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, VignetteEffect, SMAAEffect, ChromaticAberrationEffect, NoiseEffect, BlendFunction } from 'postprocessing';

export let R = null, comp = null;
export const LOOK = { shake: 0, speedLines: 0, heat: 0 };
export const LOAD = { ease: 1 };                 // how much detail the machine can carry: 1 is everything
let ema = 16, hold = 0, scale = 1;

export function setup(canvas) {
  R = new THREE.WebGLRenderer({ canvas, antialias: TIER > 1, powerPreference: 'high-performance', stencil: false });
  R.setPixelRatio(Math.min(devicePixelRatio, TIER > 1 ? 2 : 1.5));
  R.shadowMap.enabled = TIER > 1; R.shadowMap.type = THREE.PCFShadowMap;
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = .9;
  R.outputColorSpace = THREE.SRGBColorSpace;
  comp = new EffectComposer(R, { frameBufferType: THREE.HalfFloatType });
  comp.addPass(new RenderPass(scene, camera));
  const fx = [
    new BloomEffect({ intensity: TIER > 0 ? 1.15 : .7, luminanceThreshold: .62, luminanceSmoothing: .3, mipmapBlur: true, radius: .72 }),
    new VignetteEffect({ darkness: .42, offset: .34 }),
  ];
  if (TIER > 1) {
    const grain = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: true });
    grain.blendMode.opacity.value = .16;      // a film grain, not a sandstorm
    fx.push(grain);
  }
  comp.addPass(new EffectPass(camera, ...fx));
  // the lens effects convolve the picture, so they get a pass of their own
  if (TIER > 0) comp.addPass(new EffectPass(camera, new ChromaticAberrationEffect({ offset: new THREE.Vector2(.0006, .0005), radialModulation: true, modulationOffset: .4 })));
  if (TIER > 1) comp.addPass(new EffectPass(camera, new SMAAEffect()));
  resize();
  addEventListener('resize', resize);
  return R;
}

export function resize() {
  if (!R) return;
  const w = innerWidth, h = innerHeight;
  camera.aspect = w / h; camera.updateProjectionMatrix();
  R.setSize(w, h, false); comp.setSize(w, h);
  comp.setSize(Math.round(w * scale), Math.round(h * scale));
}

/** Watch the frame time and move the resolution and the detail to suit. */
export function pace(ms, dt) {
  if (TEST || Q_.has('fix')) return;
  if (ms > 260) return;
  ema = lerp(ema, ms, .05); hold -= dt; if (hold > 0) return;
  if (ema > 27 && LOAD.ease > .5) LOAD.ease = Math.max(.5, LOAD.ease - .06);
  else if (ema < 13.5 && LOAD.ease < 1) LOAD.ease = Math.min(1, LOAD.ease + .04);
  const want = ema > 23 ? scale - .06 : ema < 13 ? scale + .04 : scale;
  const next = clamp(want, .55, 1);
  if (Math.abs(next - scale) > .015) { scale = next; hold = .7; resize(); }
}

export const quality = () => ({ scale, ema, ease: LOAD.ease });

/** Draw it. The shake is the car's, not the camera operator's: it comes off the road and the engine. */
export const STATS = { calls: 0, tris: 0 };
export function draw(dt) {
  AIR.uTime.value = G.t;
  R.info.autoReset = false; R.info.reset();
  comp.render(dt);
  STATS.calls = R.info.render.calls; STATS.tris = R.info.render.triangles;
}
