// ===== The longship model: built in Blender through MifBlender (tools/mifblender/models/longship.py), exported to
// glTF, meshopt-compressed and inlined by build.mjs. It replaces the simple harbour ships: clinker hull, dragon prow,
// curled stern, striped sail that fills with the wind, painted shields, and oars run out on the ships at sea =====
const LONGSHIP_GLB = /*__LONGSHIP_GLB__*/ '';
const SHIPGLB = { ready: false, src: null };
async function loadLongshipModel() {
  if (!LONGSHIP_GLB) return;
  try {
    const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')]);
    const bin = Uint8Array.from(atob(LONGSHIP_GLB), (c) => c.charCodeAt(0));
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.parseAsync(bin.buffer, '');
    gltf.scene.traverse((o) => { if (o.isMesh) { o.castShadow = !o.name.includes('Rigging'); o.receiveShadow = true; o.material.side = THREE.DoubleSide; } });
    SHIPGLB.src = gltf.scene;
    for (const s of SHIPS) swapShip(s);
    SHIPGLB.ready = true;
  } catch (e) { console.warn('longship model unavailable, keeping the simple ships', e && e.message); }
}
// dequantize the meshes under obj into plain floats in root's space, so they can be animated vertex by vertex
// (a part with two materials, like the striped sail, loads as a group of meshes)
function bakeParts(root, obj) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), parts = [];
  obj.traverse((o) => { if (o.isMesh) parts.push(o); });
  for (const o of parts) {
    const g = o.geometry.clone();
    for (const k of ['position', 'normal']) { const a = g.attributes[k]; if (!a) continue; const f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); } g.setAttribute(k, new THREE.BufferAttribute(f, 3)); }
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    o.geometry = g; root.add(o); o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.set(1, 1, 1);
  }
  return parts.map((o) => ({ m: o, base: o.geometry.attributes.position.array.slice() }));
}
function swapShip(s) {
  for (const c of [...s.g.children]) { s.g.remove(c); if (c.geometry) c.geometry.dispose(); }
  const m = SHIPGLB.src.clone(true); m.position.y = -0.35; // the model's waterline sits at its origin
  s.g.add(m);
  const oars = m.getObjectByName('Longship_Oars');
  if (oars) oars.visible = s.g.position.z > 160; // moored ships keep their oars shipped
  s.sailParts = bakeParts(m, m.getObjectByName('Longship_Sail'));
}
const _updateShipsGLB = updateShips;
updateShips = function (t, wind) {
  if (!SHIPGLB.ready) return _updateShipsGLB(t, wind);
  const wk = Math.min(1.2, wind.length() / 6);
  for (const s of SHIPS) {
    s.g.position.y = s.y + Math.sin(t * 0.9 + s.ph) * 0.18; s.g.rotation.z = Math.sin(t * 0.7 + s.ph) * 0.03; s.g.rotation.x = Math.sin(t * 0.5 + s.ph) * 0.02;
    if (!s.g.visible || s.g.position.distanceToSquared(camera.position) > 160 * 160) continue;
    // the sail breathes forward with the wind, pinned along the yard
    for (const { m, base: b } of s.sailParts) {
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = b[i * 3 + 1], z = b[i * 3 + 2], k = Math.min(1, Math.max(0, (10.7 - y) / 7.2)) * Math.max(0, 1 - (z / 5.2) * (z / 5.2));
        p.setX(i, b[i * 3] + k * (wk * 0.55 - 0.25 + 0.18 * Math.sin(t * 2.6 + y * 0.7 + z * 0.5 + s.ph) * (0.4 + wk)));
      }
      p.needsUpdate = true; m.geometry.computeVertexNormals();
    }
  }
};
