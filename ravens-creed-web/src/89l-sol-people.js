// ===== The people of Solmar in full: real bodies and faces (MakeHuman's CC0 base, shaped, dressed and thinned in
// Blender by tools/mifblender/models/people.py), bound to the same skeleton everyone else moves on. Two leads with three
// outfits each, nine townsfolk whose clothes and hair are recoloured per person, police, agents, soldiers and a crew. =====
const SOLPEOPLE_SRC = /*__SOLPEOPLE_GLB__*/ '';
const SPEOPLE = { m: null, loading: null, n: 0, W: ['f1', 'm1', 'f2', 'm2', 'f3', 'm3', 'f4', 'm4', 'm5', 'f1', 'm1', 'f3', 'm3', 'f2', 'm5'], foe: { solCop: ['cop_m', 'cop_f'], solAgent: ['agent'], solSoldier: ['soldier'], solThug: ['thug1', 'thug2'] } };
function solPeopleLoad() {
  if (SPEOPLE.loading) return SPEOPLE.loading;
  return (SPEOPLE.loading = (async () => {
    if (!SOLPEOPLE_SRC) return;
    try {
      if (!GLTF_LIBS) GLTF_LIBS = Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')]);
      const [{ GLTFLoader }, { MeshoptDecoder }] = await GLTF_LIBS, bin = await glbBytes(SOLPEOPLE_SRC), loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
      const gltf = await loader.parseAsync(bin.buffer, ''), out = {}; gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse((o) => {
        if (!o.isMesh || !o.userData.P) return; const src = o.geometry, g = new THREE.BufferGeometry();
        for (const [k, n, T] of [['position', 3, Float32Array], ['normal', 3, Float32Array], ['uv', 2, Float32Array], ['color', 3, Float32Array], ['skinIndex', 4, Uint16Array], ['skinWeight', 4, Float32Array]]) { const a = src.attributes[k], f = new T(a.count * n), G = [a.getX, a.getY, a.getZ, a.getW]; for (let c = 0; c < n; c++) for (let i = 0; i < a.count; i++) f[i * n + c] = G[c].call(a, i); g.setAttribute(k, new THREE.BufferAttribute(f, n)); }
        g.setIndex(src.index.clone()); g.applyMatrix4(o.matrixWorld); g.computeBoundingSphere(); const P = {}; for (const [k, v] of Object.entries(o.userData.P)) P[k] = new THREE.Vector3(...v); out[o.name] = { g, P, names: o.userData.bones };
      });
      SPEOPLE.m = out;
    } catch (e) { console.warn('Solmar people', e && e.message); }
  })());
}
// one shader for skin, cloth and hair; tint: slot → colour (1 skin, 2 top, 3 bottoms, 4 shoes, 5 hair, 6 second top)
function solPersonMat(tint = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: 0.6, emissive: 0x000000 }), T = Array.from({ length: 9 }, (_, i) => new THREE.Color(...(tint[i] || [1, 1, 1])));
  m.onBeforeCompile = (s) => {
    s.uniforms.uTint = { value: T }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vRgh; flat varying int vSlot; varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vRgh=uv.y; vSlot=int(uv.x*8.+.5); vRest=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying float vRgh; flat varying int vSlot; varying vec3 vRest; uniform vec3 uTint[9];`).replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb*=uTint[vSlot];').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vRgh,.05,1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
 { float fd=length(vViewPosition); if(vSlot!=1&&vSlot!=0&&fd<7.){ vec3 q=vRest*vec3(720.,720.,720.); float w=(sin(q.x+q.y)*sin(q.y-q.z)); normal=normalize(normal+vec3(dFdx(w),dFdy(w),0.)*.05*smoothstep(7.,2.,fd)); } }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
 { float fr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.); if(vSlot==1) totalEmissiveRadiance+=diffuseColor.rgb*vec3(.10,.035,.02)+diffuseColor.rgb*vec3(1.,.5,.35)*fr*.10; else if(vSlot!=0) totalEmissiveRadiance+=diffuseColor.rgb*fr*.12; }`);
  };
  m.customProgramCacheKey = () => 'solperson'; m.userData.tint = T; return m;
}
const _hx3 = (h) => col3(h);
const SOL_TOPS = [0xf2efe6, 0xff7a6a, 0x2f8f9a, 0xf2c14e, 0x3a5a9a, 0xe88ab0, 0x222630, 0x7ab87a, 0xc85a3a, 0x9a7ac8, 0xdfe8ef], SOL_BOTS = [0x2c3f5e, 0x1c1f26, 0xd8cdb4, 0x7a8896, 0x4a5a42, 0xe9e4d6, 0x5a4030], SOL_SHOES = [0xf2f0ea, 0x20222a, 0xd85a5a, 0x3a6ab0, 0xc8b48a], SOL_HAIRS = [[1, 1, 1], [1, 1, 1], [1.6, 1.2, 0.9], [0.7, 0.7, 0.75], [2.2, 1.7, 1.2]];
function solDress(ch, id, mat) { const M = SPEOPLE.m && SPEOPLE.m[id]; if (!M || ch.model) return false; bindCharModel(ch, M, mat || solPersonMat(), 0.03); ch.mesh.castShadow = true; ch.mesh.frustumCulled = true; return true; }
function solPeopleUpdate() {
  if (!SPEOPLE.m) { if (SOL.here) solPeopleLoad(); return; } let n = 3;
  for (const w of CROWD.list) { if (w.realm !== 'solmar' || w.ch.model || n <= 0) continue; const i = SPEOPLE.n++, id = SPEOPLE.W[i % SPEOPLE.W.length], beach = w.pos.x > SOL.C.x + 208, k = beach && rand() < 0.5 ? 'm3' : id, sk = rr(0.88, 1.12); solDress(w.ch, k, solPersonMat({ 1: [sk, sk * rr(0.97, 1.02), sk], 2: _hx3(pick(SOL_TOPS)), 3: _hx3(pick(SOL_BOTS)), 4: _hx3(pick(SOL_SHOES)), 5: pick(SOL_HAIRS), 6: _hx3(pick(SOL_TOPS)) })); n--; }
  for (const e of ENEMIES) { const L = SPEOPLE.foe[e.type]; if (!L || !e.ch || e.ch.model || n <= 0) continue; const mat = solPersonMat(); if (solDress(e.ch, pick(L), mat)) { e.mat = mat; solArmCop(e); n--; } }
}
// the law carries the same Blender-made guns the player does
function solArmCop(e) {
  const J = e.ch.J, id = { solSoldier: 'gun_rifle', solAgent: 'gun_smg' }[e.type] || 'gun_pistol'; if (!SCITY.geo || !SCITY.geo[id] || e._sgun) return; for (const c of [...J.faR.children]) if (c.isMesh && c.geometry.type === 'BoxGeometry') J.faR.remove(c); if (!SPL.gm) SPL.gm = solKitMat({ clear: true }, 'gun');
  const g = new THREE.Group(); for (const geo of Object.values(SCITY.geo[id])) { const m = new THREE.Mesh(geo, SPL.gm); m.castShadow = true; g.add(m); } g.position.set(0, -(e.ch.grip || 0.3), 0.02); g.rotation.x = Math.PI / 2; J.faR.add(g); e._sgun = g; e._gun = true;
}
{ const _eu = Enemy.prototype.update; Enemy.prototype.update = function (dt) { _eu.call(this, dt); if (this._sgun && !this.dead && this.aggro && this.active) { const J = this.ch.J, two = this.type !== 'solCop' && this.type !== 'solThug'; J.uaR.rotation.set(-1.45, 0, two ? 0.15 : 0.08); J.faR.rotation.x = -0.1; J.uaL.rotation.set(-1.32, 0, -0.55); J.faL.rotation.x = -0.4; } }; }
{ const _u = updateSolmar; updateSolmar = function (dt) { _u(dt); if (SOL.here) solPeopleUpdate(); }; }
// the leads: the same swap, keyed by outfit; until the models land, the simple body stands in
{ const _h = solHero; solHero = function () { const ch = _h(), id = ['marisol', 'dex'][SPL.lead] + (SPL.outfit[SPL.lead] || 0); if (!ch.model && SPEOPLE.m && solDress(ch, id)) { SPL.hero.gunId = null; if (SPL.hero.gun) { SPL.hero.gun.parent.remove(SPL.hero.gun); SPL.hero.gun = null; } } return ch; }; }
{ const _g = solGun; solGun = function () { _g(); const H = SPL.hero; if (H && H.gun && H.ch.grip) H.gun.position.y = -H.ch.grip; }; }
setTimeout(() => { const g = window.__game; if (g && g._solmar) { const o = g._solmar; g._solmar = () => Object.assign(o(), { SPEOPLE }); } }, 0);
