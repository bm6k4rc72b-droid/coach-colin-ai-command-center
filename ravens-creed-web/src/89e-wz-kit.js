// ================================================================ the Arc kit: Blender-modelled armour and Poly Haven PBR
// assets/wzkit.glb holds the armour pieces modelled headless in Blender (tools/mifblender/models/wzkit.py), each object
// "<piece>-<slot>" in its body part's frame. build/wzpack.txt holds Poly Haven CC0 textures (vendor/polyhaven): detail,
// normal and ARM maps for armour, weapons, undersuits, concrete, ground, rock and rust, plus the belfast_sunset sky for
// reflections. Everything falls back to the primitive builds and canvas textures until (or unless) they load.
const WZKIT_SRC = /*__WZKIT_GLB__*/ '';
const WZPACK_SRC = /*__WZPACK__*/ '';
const WZK = { geo: null, tex: null, env: null, ready: false, failed: false, loading: null, prevEnv: null };

// a unit box with rounded edges (radius r): every box on the armour, guns and aliens gets soft, light-catching edges
function wzRoundBox(r) {
  // 4 segments a side, the inner rows pulled out to the start of the rounding: two segments round each edge
  const g = new THREE.BoxGeometry(1, 1, 1, 4, 4, 4), P = g.attributes.position, N = g.attributes.normal, h = 0.5 - r, v = new THREE.Vector3(), c = new THREE.Vector3();
  const pull = (x) => (Math.abs(Math.abs(x) - 0.25) < 1e-6 ? Math.sign(x) * h : x);
  for (let i = 0; i < P.count; i++) {
    v.set(pull(P.getX(i)), pull(P.getY(i)), pull(P.getZ(i))); P.setXYZ(i, v.x, v.y, v.z); c.set(clamp(v.x, -h, h), clamp(v.y, -h, h), clamp(v.z, -h, h)); v.sub(c);
    if (v.lengthSq() > 1e-9) { v.normalize(); N.setXYZ(i, v.x, v.y, v.z); c.addScaledVector(v, r); P.setXYZ(i, c.x, c.y, c.z); }
  }
  return g;
}

function wzKitLoad() {
  if (WZK.loading) return WZK.loading;
  WZK.loading = (async () => {
    try {
      const jobs = [];
      if (WZKIT_SRC) jobs.push((async () => {
        if (!GLTF_LIBS) GLTF_LIBS = Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')]);
        const [{ GLTFLoader }, { MeshoptDecoder }] = await GLTF_LIBS;
        const bin = await glbBytes(WZKIT_SRC), loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
        const gltf = await loader.parseAsync(bin.buffer, ''), geo = {};
        gltf.scene.updateMatrixWorld(true);
        gltf.scene.traverse((o) => {
          if (!o.isMesh) return; const [piece, slot] = o.name.split('-'); if (!slot) return;
          // meshopt stores quantized attributes with the scale on the node: copy to floats and bake the node transform
          const src = o.geometry, g = new THREE.BufferGeometry();
          for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = src.attributes[k]; if (!a) continue; const f = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) { f[i * n] = a.getX(i); f[i * n + 1] = a.getY(i); if (n > 2) f[i * n + 2] = a.getZ(i); } g.setAttribute(k, new THREE.BufferAttribute(f, n)); }
          if (src.index) g.setIndex(Array.from(src.index.array));
          g.applyMatrix4(o.matrixWorld); g.computeBoundingSphere();
          (geo[piece] ||= []).push({ slot, g });
        });
        WZK.geo = geo;
      })());
      if (WZPACK_SRC) jobs.push((async () => {
        let txt = WZPACK_SRC; if (txt.startsWith('url:')) { const r = await fetch(new URL(txt.slice(4), document.baseURI)); if (!r.ok) throw new Error('wzpack ' + r.status); txt = await r.text(); }
        const pack = JSON.parse(txt), tex = {}, ld = new THREE.TextureLoader(); WZK.art = {}; for (const k in pack) if (k.startsWith('art_')) { WZK.art[k.slice(4)] = 'data:image/jpeg;base64,' + pack[k]; delete pack[k]; }
        await Promise.all(Object.entries(pack).map(async ([k, b64]) => {
          const t = await ld.loadAsync('data:image/jpeg;base64,' + b64); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
          if (k.endsWith('_d') || k === 'sky_env') t.colorSpace = THREE.SRGBColorSpace; tex[k] = t;
        }));
        WZK.tex = tex;
      })());
      await Promise.all(jobs);
      WZK.ready = true; wzKitApply();
    } catch (e) { WZK.failed = true; console.warn('Arc kit', e); }
  })();
  return WZK.loading;
}

// add a kit piece's meshes to a body-part group with the look's materials; mirror for the right-hand side
function wzKit(g, piece, M, mirror = false) {
  const list = WZK.geo && WZK.geo[piece]; if (!list) return false;
  let tgt = g; if (mirror) { tgt = new THREE.Group(); tgt.scale.x = -1; tgt.userData.kit = true; g.add(tgt); }
  for (const { slot, g: geo } of list) { const m = new THREE.Mesh(geo, M[slot] || M.p); m.castShadow = true; tgt.add(m); }
  return true;
}

// a texture copy with its own tiling (the image is shared)
function wzKitTex(k, rep) { const t = WZK.tex && WZK.tex[k]; if (!t) return null; if (!rep) return t; const c = t.clone(); c.repeat.set(rep, rep); c.needsUpdate = true; return c; }
const WZK_RG = { armor: 0.29, steel: 0.66, tread: 0.59 }; // mean roughness of each ARM map
function wzKitPBR(m, set, o = {}) {
  if (!m || !WZK.tex || m.isMeshBasicMaterial || m.isShaderMaterial || m.userData.pbr) return; m.userData.pbr = set;
  const rep = o.rep || 0, d = wzKitTex(set + '_d', rep), n = wzKitTex(set + '_n', rep), r = wzKitTex(set + '_r', rep);
  if (o.map !== false && d && (!m.map || o.replace)) m.map = d;
  if (n) { m.normalMap = n; m.normalScale.set(o.ns || 0.6, o.ns || 0.6); }
  // the ARM map's roughness (G) varies the material's own value around its tuned level; metalness stays the material's
  if (r && o.arm !== false) { m.roughnessMap = r; m.roughness = Math.min(1, m.roughness / (WZK_RG[set] || 0.6)); }
  m.needsUpdate = true;
}
// which Poly Haven set an armour or weapon material takes
function wzKitSetFor(m) {
  if (m.roughness < 0.15) return null; // visors and lenses stay glassy
  if (m.metalness >= 0.6) return 'armor';
  if (m.metalness < 0.2 && m.roughness >= 0.8) return 'suit';
  return 'steel';
}
function wzKitMat(m) { if (!WZK.tex || !m || m.isMeshBasicMaterial) return; const s = wzKitSetFor(m); if (s) wzKitPBR(m, s); }

// once loaded: texture every material already made, re-dress rigs built with primitives
function wzKitApply() {
  if (!WZK.tex && !WZK.geo) return;
  if (WZK.tex) {
    for (const m of WZMC.values()) wzKitMat(m);
    if (WZM.metal) {
      wzKitPBR(WZM.conc, 'conc', { replace: true, rep: 1 }); wzKitPBR(WZM.metal, 'steel'); wzKitPBR(WZM.dark, 'steel'); wzKitPBR(WZM.olive, 'armor'); wzKitPBR(WZM.pad, 'tread', { replace: true, rep: 2 });
      wzKitPBR(WZM.burnt, 'rust', { replace: true }); wzKitPBR(WZM.rock, 'rock', { replace: true, rep: 2, ns: 1.2 }); wzKitPBR(WZM.warden, 'armor', { map: false }); wzKitPBR(WZM.vharr, 'armor', { map: false, arm: false });
      wzKitPBR(WZM.sand, 'suit', { map: false, arm: false, ns: 1 }); wzKitPBR(WZM.cloth, 'suit', { map: false, arm: false });
    }
    if (WZ.terrain) wzKitPBR(WZ.terrain.material, 'ground', { replace: true, rep: 110, ns: 1.1, arm: false });
    if (WZK.tex.sky_env && !WZK.env) { const t = WZK.tex.sky_env; t.mapping = THREE.EquirectangularReflectionMapping; WZK.env = pmrem.fromEquirectangular(t).texture; }
  }
  if (WZK.geo) { for (const u of WZ.units) if (!u.dead && u.rig) wzRedress(u.rig); if (WZ.rig) wzRedress(WZ.rig); }
}

// the war zone keeps its own sky in the reflections while it is on (the base game's env map follows the hour)
function wzKitEnvUpdate() {
  if (!WZK.env) return;
  if (WZ.on && scene.environment !== WZK.env) { if (scene.environment !== WZK.env) WZK.prevEnv = scene.environment; scene.environment = WZK.env; }
  else if (!WZ.on && scene.environment === WZK.env) { scene.environment = WZK.prevEnv; ENV.lastEnvHour = -99; }
}
// materials made after the kit loaded get their textures as they are made
{ const _wzMat = wzMat; wzMat = function (...a) { const m = _wzMat(...a); if (WZK.tex && !m.userData.pbr) wzKitMat(m); return m; }; }
{ const _wzMats = wzMats; wzMats = function () { const had = !!WZM.metal, r = _wzMats(); if (!had && WZK.ready) wzKitApply(); return r; }; }
{ const _enter = wzEnter; wzEnter = function () { _enter(); wzKitLoad(); }; }
WZ_SUBS.push(() => wzKitEnvUpdate());
{ const _exit = wzExit; wzExit = function () { _exit(); wzKitEnvUpdate(); }; }
// the crimson and Aegis-C sets fall back to the Legion and Bastion primitive builds; Aegis-C is the commander's own
// plate (owned from the start, saves included), Crimson Veinplate unlocks at rank 8
for (const cat of ['helmet', 'chest', 'shoulder', 'arm', 'leg', 'back']) { WZ_PARTS[cat].crimson = WZ_PARTS[cat].legion; WZ_PARTS[cat].aegis = WZ_PARTS[cat].bastion; }
if (WZ_RANK_UNLOCKS[8]) WZ_RANK_UNLOCKS[8].push('set:crimson');
{ const _load = wzLoad; wzLoad = function () { const p = _load(); if (p.owned && p.owned.set && !p.owned.set.includes('aegis')) p.owned.set.push('aegis'); return p; }; }

// the Armory's character sheets: concept art for each armour set (made locally with Open Generative AI's free engine,
// stable-diffusion.cpp + Z-Image Turbo), the set's name and bonus; a click equips the whole set
const WZ_SET_LINES = { legion: 'Balanced assault plate · faster shields', hunter: 'Clan samurai plate · speed and jetpack fuel', bastion: 'Veteran power armour · health and melee', crimson: 'Ribbed plate with energy veins · jetpack fuel', aegis: 'Black-and-gold command plate · faster shields', sovereign: 'Hooded white regalia · defeat the Pale Sovereign to claim it' };
function wzSheetHTML(sets, E) {
  const cards = sets.map((s) => { const own = wzOwns('set', s), on = Object.values(E.parts).every((p) => p === s), art = WZK.art && WZK.art[s], pr = WZ_PRICES.set[s];
    return `<button class="it sheet${on ? ' on' : ''}${own ? '' : ' lock'}" data-fullset="${s}">${art ? `<img src="${art}" alt="">` : ''}<b>${WZ_ARMOR_SETS[s]}</b><small>${WZ_SET_LINES[s] || ''}${own ? '' : ` · ${wzLockText('set', s)}${pr ? ` or ${pr} cr` : ''}`}</small></button>`; }).join('');
  return `<h4>Armour sets</h4><div class="sheets">${cards}</div>`;
}
{ const st = document.createElement('style'); st.textContent = '#wzUI .sheets{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}#wzUI .sheet{display:flex;flex-direction:column;gap:4px;padding:6px}#wzUI .sheet img{width:100%;aspect-ratio:2/3;object-fit:cover;background:#0b0d10;border:1px solid rgba(127,227,255,.2)}#wzUI .sheet b{font-size:13px}'; document.head.appendChild(st); }
