// ACES is on the renderer. Bloom, n8ao contact shadows, and a haze that leaves explosions bright.
const GFX = { composer: null, n8: null, bloom: null };
async function setupPost() {
  try {
    const { EffectComposer } = await import('three/examples/jsm/postprocessing/EffectComposer.js');
    const { RenderPass } = await import('three/examples/jsm/postprocessing/RenderPass.js');
    const { UnrealBloomPass } = await import('three/examples/jsm/postprocessing/UnrealBloomPass.js');
    const { OutputPass } = await import('three/examples/jsm/postprocessing/OutputPass.js');
    const composer = new EffectComposer(renderer);
    let usedN8 = false;
    try {
      const n8 = new N8AOPass(scene, camera, innerWidth, innerHeight);
      n8.configuration.aoRadius = 2.4;
      n8.configuration.distanceFalloff = 1.1;
      n8.configuration.intensity = 2.6;
      n8.configuration.gammaCorrection = false;
      n8.configuration.halfRes = true;
      composer.addPass(n8); GFX.n8 = n8; usedN8 = true;
    } catch (e) { console.warn('n8ao off', e); composer.addPass(new RenderPass(scene, camera)); }
    const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.42, 0.62, 0.78);
    composer.addPass(bloom); GFX.bloom = bloom;
    composer.addPass(new OutputPass());
    GFX.composer = composer; GFX.n8on = usedN8;
  } catch (e) { console.warn('post off', e); GFX.composer = null; }
}
function renderFrame() { if (GFX.composer) GFX.composer.render(); else renderer.render(scene, camera); }
function buildLights() {
  scene.add(new THREE.HemisphereLight(0xffd2a8, 0x6a3a22, 0.72));
  const sun = new THREE.DirectionalLight(0xffe1b0, 2.35); sun.position.set(-48, 72, 28); sun.castShadow = true;
  sun.shadow.mapSize.set(TEST ? 1024 : 2048, TEST ? 1024 : 2048);
  sun.shadow.camera.near = 8; sun.shadow.camera.far = 220;
  sun.shadow.camera.left = sun.shadow.camera.bottom = -90; sun.shadow.camera.right = sun.shadow.camera.top = 90;
  sun.shadow.bias = -0.0003; scene.add(sun); GFX.sun = sun;
  const fill = new THREE.DirectionalLight(0xff8a4a, 0.28); fill.position.set(40, 18, -30); scene.add(fill);
}
