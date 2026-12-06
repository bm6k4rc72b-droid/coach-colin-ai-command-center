// ===== Character LODs with meshoptimizer: each character's skinned mesh is welded once, then the simplifier builds
// two lighter index buffers over the same vertices (skin weights, colours and surface ids untouched). Distant
// characters swap to them, which keeps the crowded city and the invasion cheap on phones =====
const LOD = { S: null, ready: false, queue: [], all: [], tris: [0, 0, 0], near: IS_TOUCH ? 14 : 18, far: IS_TOUCH ? 34 : 45 };
async function initLOD() {
  try { const m = await import('meshopt'); LOD.S = m.MeshoptSimplifier; await LOD.S.ready; LOD.ready = true; }
  catch (e) { console.warn('meshoptimizer unavailable, characters keep full detail', e && e.message); }
}
function lodRegister(ch) { LOD.queue.push(ch); }
function buildLOD(ch) {
  const S = LOD.S, src = ch.mesh.geometry;
  const g = mergeVertices(src, 1e-5); if (!g.index) return;
  const pos = g.attributes.position.array, idx = g.index.array instanceof Uint32Array ? g.index.array : new Uint32Array(g.index.array);
  const mk = (ratio, err) => { const [out] = S.simplify(idx, pos, 3, Math.max(3, Math.floor(idx.length * ratio / 3) * 3), err, []); const lg = new THREE.BufferGeometry(); for (const k in g.attributes) lg.setAttribute(k, g.attributes[k]); lg.setIndex(new THREE.BufferAttribute(out, 1)); lg.boundingSphere = src.boundingSphere || g.boundingSphere; return lg; };
  g.boundingSphere = src.boundingSphere; const l1 = mk(0.3, 0.012), l2 = mk(0.09, 0.04);
  ch.lods = [g, l1, l2]; ch.lodLevel = 0; ch.mesh.geometry = g; src.dispose();
  LOD.tris[0] += idx.length / 3; LOD.tris[1] += l1.index.count / 3; LOD.tris[2] += l2.index.count / 3; LOD.all.push(ch);
}
function updateLOD() {
  if (!LOD.ready) return;
  for (let n = 0; n < 2 && LOD.queue.length; n++) { const ch = LOD.queue.shift(); try { buildLOD(ch); } catch (e) { /* keep full mesh */ } }
  const cp = camera.position;
  for (const ch of LOD.all) {
    if (!ch.root.visible) continue; const d = ch.root.position.distanceTo(cp), lv = d < LOD.near ? 0 : d < LOD.far ? 1 : 2;
    if (lv !== ch.lodLevel) { ch.lodLevel = lv; ch.mesh.geometry = ch.lods[lv]; }
  }
}
