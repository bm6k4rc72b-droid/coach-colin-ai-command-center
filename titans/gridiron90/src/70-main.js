// Boot, frame loop, post stack and test hooks.
let composer = null, bloom = null, bokeh = null;
async function setupPost() {
  if (LITE) return;
  try {
    const { EffectComposer } = await import('three/examples/jsm/postprocessing/EffectComposer.js');
    const { RenderPass } = await import('three/examples/jsm/postprocessing/RenderPass.js');
    const { UnrealBloomPass } = await import('three/examples/jsm/postprocessing/UnrealBloomPass.js');
    const { OutputPass } = await import('three/examples/jsm/postprocessing/OutputPass.js');
    const { BokehPass } = await import('three/examples/jsm/postprocessing/BokehPass.js');
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.28, 0.55, 0.82);
    composer.addPass(bloom);
    bokeh = new BokehPass(scene, camera, { focus: 18, aperture: 0.00015, maxblur: 0.008 });
    bokeh.enabled = false;
    composer.addPass(bokeh);
    composer.addPass(new OutputPass());
  } catch (e) { console.warn('post off', e); composer = null; }
}

function renderFrame() {
  if (bokeh) bokeh.enabled = cam.mode === 'hit';
  if (composer) composer.render();
  else renderer.render(scene, camera);
}

let last = performance.now(), accT = 0;
function frame(now) {
  const raw = Math.min(0.05, (now - last) / 1000); last = now;
  const dt = raw * (G.slow || 1);
  accT += raw;
  if (G.slow < 1) G.slow = Math.min(1, G.slow + raw * 0.45);
  G.hitFlash = Math.max(0, G.hitFlash - raw * 1.5);
  if (G.screen === 'hud' || document.body.classList.contains('playing')) {
    if (G.phase === 'live') tickLive(dt);
    if (G.phase === 'presnap' && (hits.Space || hits.Enter)) {
      if (G.offPlay && G.offPlay.kind === 'kickoff') kickNow();
      else snapBall();
    }
    stepJolt(dt);
    tickAnims(accT);
    const focus = G.carrier || G.ball || { x: 0, z: 0 };
    updateCamera(raw, focus);
    tickCrowd(accT, AUD.hype);
    hud();
    if (G.phase === 'call' && hits.Digit1) { /* play sheet handles clicks */ }
  } else {
    updateCamera(raw, { x: 0, z: 0 });
    tickCrowd(accT, 0.25);
  }
  for (const k in hits) hits[k] = 0;
  renderFrame();
  requestAnimationFrame(frame);
}

async function boot() {
  resize();
  bindMenus();
  clearWorld(); addBowl('sf');
  camera.position.set(24, 14, -22); camera.lookAt(0, 1, 0);
  show('title');
  $('#load').classList.add('off');
  try { await bootJolt(); } catch (e) { console.error('Jolt failed', e); }
  await setupPost();
  window.G90 = {
    ready: true, G, TEAMS, ROSTER, OFF_PLAYS, DEF_PLAYS,
    startGame, snapBall, kickNow, forceBigHit, beginCall,
    step(dt) { if (G.phase === 'live') tickLive(dt); stepJolt(dt); tickAnims(dt); },
    jolt: () => !!joltBodies,
    render: renderFrame,
    viewCrowd() { cam.hold = 1; camera.position.set(6, 24, -42); camera.lookAt(0, 5, -4); renderFrame(); }
  };
  requestAnimationFrame(frame);
}
boot();
