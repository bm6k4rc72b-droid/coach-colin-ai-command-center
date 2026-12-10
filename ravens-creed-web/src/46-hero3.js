// ===== Console-grade characters: textured PBR models generated with Higgsfield image-to-3D, skinned in Blender through
// MifBlender to the game's own bone names, meshopt-compressed and inlined by build.mjs. A model takes over a character's
// skinned mesh: the character's bones move onto the model's joints and the arms are bound in the model's A-pose, so
// every existing animation, the dragon ride, ragdolls and weapons keep working. The shapes-built character stays as the
// fallback when a model can't load. This file has the shared loader and binder, and Bjorn. =====
const BJORN_GLB = /*__BJORN_GLB__*/ '';
// Bjorn's model is in its own units: soles at y = -FOOT, scaled by S; HAND is the left palm's grip point (mirrored for
// the right), which his skin has no bone for. The cast models (46-models.js) are exported already in game units.
const HERO_MODEL = { S: 0.935, FOOT: 0.951, HAND: [0.55, 0.0, 0.115], ready: false, hipK: 1, grip: 0.275, seax: 0.2 };
let GLTF_LIBS = null;
// A model is either inlined base64 (standalone page) or 'url:assets/x.glb.txt' (base64 text, a type the artifact host serves) next to the page (the artifact,
// which keeps the page small enough for phones to load).
async function glbBytes(src) {
  if (src.startsWith('url:')) { const r = await fetch(new URL(src.slice(4), document.baseURI)); if (!r.ok) throw new Error(src + ' ' + r.status); if (src.endsWith('.txt')) return Uint8Array.from(atob((await r.text()).trim()), (c) => c.charCodeAt(0)); return new Uint8Array(await r.arrayBuffer()); }
  return Uint8Array.from(atob(src), (c) => c.charCodeAt(0));
}
async function parseCharGLB(b64, toLocal) {
  if (!GLTF_LIBS) GLTF_LIBS = Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')]);
  const [{ GLTFLoader }, { MeshoptDecoder }] = await GLTF_LIBS;
  const bin = await glbBytes(b64);
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.parseAsync(bin.buffer, '');
  let sm = null; gltf.scene.traverse((o) => { if (o.isSkinnedMesh && !sm) sm = o; });
  if (!sm) throw new Error('no skinned mesh');
  gltf.scene.updateMatrixWorld(true);
  // the rest-pose transform of the stored vertices (meshopt quantization folds its scale into the bind matrices)
  const sk = sm.skeleton, M = new THREE.Matrix4().multiplyMatrices(sk.bones[0].matrixWorld, sk.boneInverses[0]).multiply(sm.bindMatrix);
  const src = sm.geometry, g = new THREE.BufferGeometry();
  const GET = ['getX', 'getY', 'getZ', 'getW'], plain = (a, n, T) => { const f = new T(a.count * n); for (let k = 0; k < n; k++) { const get = a[GET[k]].bind(a); for (let i = 0; i < a.count; i++) f[i * n + k] = get(i); } return f; };
  g.setAttribute('position', new THREE.BufferAttribute(plain(src.attributes.position, 3, Float32Array), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(plain(src.attributes.normal, 3, Float32Array), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(plain(src.attributes.uv, 2, Float32Array), 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(plain(src.attributes.skinIndex, 4, Uint16Array), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(plain(src.attributes.skinWeight, 4, Float32Array), 4));
  g.setIndex(src.index.clone());
  toLocal = toLocal || new THREE.Matrix4();
  g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toLocal, M)); g.computeBoundingSphere();
  const P = {};
  for (const b of sk.bones) P[b.name] = b.getWorldPosition(new THREE.Vector3()).applyMatrix4(toLocal);
  return { g, mat: charModelMaterial(sm.material), P, names: sk.bones.map((b) => b.name) };
}
function charModelMaterial(m) {
  if (m.emissiveMap) { m.emissive = new THREE.Color(1.0, 0.45, 0.14); m.emissiveIntensity = 2.4; } else m.emissive = new THREE.Color(0, 0, 0);
  m.side = THREE.FrontSide;
  for (const t of [m.map, m.emissiveMap, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRim = CHARFX.rim; sh.uniforms.uWet = CHARFX.wet; sh.uniforms.uGlow = CHARFX.glow;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRim; uniform float uWet; uniform float uGlow;')
      // rain darkens the cloth and leather and makes everything glossier
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, roughnessFactor * 0.45, uWet); diffuseColor.rgb *= 1.0 - 0.12 * uWet;')
      // carved runes breathe with rune power (a plain emissive colour stays free for hit flashes)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_EMISSIVEMAP\ntotalEmissiveRadiance *= uGlow * 1.45;\n#endif')
      // the same cool rim light every character gets, so they separate from dark backgrounds
      .replace('#include <opaque_fragment>', '{ float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0); outgoingLight += uRim * fr * 0.8; }\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'rc-hero-pbr';
  m.needsUpdate = true; return m;
}
// bind one character to a parsed model; the geometry is shared, each character gets its own skeleton binding
function bindCharModel(ch, model, mat, armOut = 0.05) {
  const { g, P, names } = model, J = ch.J, off = (a, b) => P[a].clone().sub(P[b]), DOWN = new THREE.Vector3(0, -1, 0);
  for (const b of Object.values(J)) b.rotation.set(0, 0, 0);
  // move the game's joints onto the model's: spine, legs and head straight from the model
  J.hips.position.copy(P.hips); J.spine.position.copy(off('spine', 'hips')); J.chest.position.copy(off('chest', 'spine'));
  J.neck.position.copy(off('neck', 'chest')); J.head.position.copy(off('head', 'neck'));
  const bind = []; let grip = 0.275;
  for (const L of ['L', 'R']) {
    J['th' + L].position.copy(off('th' + L, 'hips')); J['sh' + L].position.copy(off('sh' + L, 'th' + L)); J['ft' + L].position.copy(off('ft' + L, 'sh' + L));
    // arms: the rest pose hangs them straight down as before, so the A-pose is folded into the bind
    const u = off('fa' + L, 'ua' + L), f = off('hd' + L, 'fa' + L);
    J['ua' + L].position.copy(off('ua' + L, 'chest')); J['fa' + L].position.set(0, -u.length(), 0);
    const qu = new THREE.Quaternion().setFromUnitVectors(DOWN, u.clone().normalize());
    const qf = new THREE.Quaternion().setFromUnitVectors(DOWN, f.clone().normalize().applyQuaternion(qu.clone().invert()));
    bind.push([J['ua' + L], qu], [J['fa' + L], qf]);
    grip = f.length();
  }
  for (const [b, q] of bind) b.quaternion.copy(q);
  ch.root.updateMatrixWorld(true);
  const mesh = ch.mesh, old = mesh.geometry;
  // bones the game has no twin for (the weightless hand markers) ride on their forearm
  const skel = new THREE.Skeleton(names.map((n) => J[n] || J['fa' + n.slice(-1)]));
  mesh.geometry = g; mesh.material = mat; mesh.bind(skel, mesh.matrixWorld);
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.9);
  for (const [b] of bind) b.quaternion.identity();
  // the model is already game-weight: keep it out of the shapes-built LOD chain
  if (typeof LOD !== 'undefined') { LOD.queue = LOD.queue.filter((c) => c !== ch); LOD.all = LOD.all.filter((c) => c !== ch); }
  if (ch.lods) for (const l of ch.lods) if (l !== g) l.dispose();
  ch.lods = null; if (old !== g) old.dispose();
  if (J.spear) J.spear.position.set(0, -grip, 0.02);
  // the model's legs set the hip height, and the arms hang a little wider to clear its belt and clothes
  const hipK = P.hips.y / 0.92, anim = ch._anim0 || (ch._anim0 = ch.animate.bind(ch)); // re-binding (a hero swap) wraps the original, not the last wrapper
  ch.animate = function (dt) { anim(dt); J.hips.position.y *= hipK; J.uaL.rotation.z += armOut; J.uaR.rotation.z -= armOut; };
  ch.model = model; ch.grip = grip; ch.hipK = hipK;
  return grip;
}
async function loadHeroModel() {
  if (!BJORN_GLB || !player.ch || HERO_MODEL.ready) return;
  try {
    const S = HERO_MODEL.S, toLocal = new THREE.Matrix4().makeScale(S, S, S).multiply(new THREE.Matrix4().makeTranslation(0, HERO_MODEL.FOOT, 0));
    const model = await parseCharGLB(BJORN_GLB, toLocal), [hx, hy, hz] = HERO_MODEL.HAND;
    model.P.hdL = new THREE.Vector3(hx, hy, hz).applyMatrix4(toLocal); model.P.hdR = new THREE.Vector3(-hx, hy, hz).applyMatrix4(toLocal);
    const J = player.ch.J;
    HERO_MODEL.grip = bindCharModel(player.ch, model, model.mat, 0.1); HERO_MODEL.hipK = player.ch.hipK;
    HERO_MODEL.seax = HERO_MODEL.grip * 0.73;
    if (COMBAT.seax && COMBAT.seax.parent === J.faL) COMBAT.seax.position.set(0, -HERO_MODEL.seax, 0.05);
    HERO_MODEL.ready = true;
    if (COMBAT.sword) sheathe(!COMBAT.drawn);
  } catch (e) { console.warn('hero model unavailable, keeping the procedural Bjorn', e && e.message); }
}
// weapons sit in the model's hands and on its back, clear of the fur mantle
const _sheatheHero = sheathe;
sheathe = function (on) {
  _sheatheHero(on);
  if (!HERO_MODEL.ready) return;
  const sw = COMBAT.sword;
  if (on) sw.position.set(0.12, 0.06, -0.3); else sw.position.set(0, -HERO_MODEL.grip, 0.03);
};
