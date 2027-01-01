// Realistic Anakin from the supplied GLB. The game rig still plays idle, run, jump, saber, guard and Force poses.
// Those bone rotations are retargeted onto the Mixamo-style skeleton. Obi-Wan stays on the existing mesh.
const CWHERO = { gltf: null, low: false, pairs: null, root: null };
const HERO_MAP = [['hips', 'Hips'], ['spine', 'Spine02'], ['chest', 'Spine'], ['neck', 'neck'], ['head', 'Head'], ['uaL', 'LeftArm'], ['faL', 'LeftForeArm'], ['hdL', 'LeftHand'], ['uaR', 'RightArm'], ['faR', 'RightForeArm'], ['hdR', 'RightHand'], ['thL', 'LeftUpLeg'], ['shL', 'LeftLeg'], ['ftL', 'LeftFoot'], ['thR', 'RightUpLeg'], ['shR', 'RightLeg'], ['ftR', 'RightFoot']];
async function cwHeroLoad() {
  CWHERO.low = !!touchOn || /[?&]lowhero/.test(location.search) || !!store.heroLow;
  const el = document.querySelector('script.anakin'); if (!el || CWHERO.low) return;
  const bytes = Uint8Array.from(atob(el.textContent.trim()), c => c.charCodeAt(0)); el.remove();
  const gltf = await cwParse(cwLoader(), bytes);
  CWHERO.gltf = gltf;
  gltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; o.userData.hero = 1; } });
}
function cwHeroClear() {
  if (CWHERO.root) { CWHERO.root.parent && CWHERO.root.parent.remove(CWHERO.root); CWHERO.root = null; }
  CWHERO.pairs = null; CWHERO.skin = null;
}
function cwHeroShow(A) {
  if (!CWHERO.gltf || !A || A !== bodyA || cwHero() !== 'anakin') { cwHeroClear(); return false; }
  cwHeroClear();
  const root = cloneSkinned(CWHERO.gltf.scene);
  root.traverse(o => { if (o.isSkinnedMesh) { o.castShadow = true; o.frustumCulled = false; } });
  const box = new THREE.Box3().setFromObject(root), h = Math.max(.2, box.max.y - box.min.y);
  root.scale.setScalar(1.78 / h);
  root.position.y = -box.min.y * (1.78 / h);
  A.g.add(root);
  A.g.updateMatrixWorld(true); root.updateMatrixWorld(true);
  for (const [a] of HERO_MAP) if (A.b[a]) A.b[a].name = a;
  let skin = null; root.traverse(o => { if (o.isSkinnedMesh) skin = o; });
  const names = {}; for (const [a, b] of HERO_MAP) names[b] = a;
  CWHERO.root = root; CWHERO.skin = skin; CWHERO.names = names; CWHERO.pairs = HERO_MAP.filter(([a, b]) => A.b[a] && root.getObjectByName(b));
  if (A.cwRoot) A.cwRoot.visible = false;
  const sock = root.getObjectByName('saber_socket');
  if (sock && A.saber) { sock.add(A.saber.g); A.saber.g.position.set(0, 0, 0); A.saber.g.rotation.set(0, 0, 0); A.saberSocket = sock; }
  cwHeroPose();
  return true;
}
function cwHeroPose() {
  const root = CWHERO.root, skin = CWHERO.skin; if (!root || !skin || !bodyA || !bodyA.mesh) return;
  bodyA.mesh.updateMatrixWorld(true);
  retargetHero(skin, bodyA.mesh, { hip: 'hips', names: CWHERO.names, preserveHipPosition: true });
  root.visible = !!cam.third && bodyA.g.visible;
}
{
  const look0 = cwLook;
  cwLook = function (A, kind) { look0(A, kind); if (kind === 'anakin') cwHeroShow(A); else if (A === bodyA) cwHeroClear(); };
  const sync0 = cwSync;
  cwSync = function (A) { sync0(A); if (A === bodyA && CWHERO.root) { cwHeroPose(); if (A.cwRoot) A.cwRoot.visible = false; } };
}
