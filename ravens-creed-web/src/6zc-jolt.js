// ===== Jolt Physics (MIT, jrouwe/JoltPhysics.js): masonry that really falls down =====
// When a building collapses, its walls are rebuilt as courses of stone blocks, each a Jolt rigid body standing on a
// patch of terrain and the colliders around it. The blast knocks the blocks nearest to it out, and the walls above
// lose their support and come down under gravity. Flying through a pile, a thrown body or another blast scatters it,
// and fast blocks hurt whoever they land on. Rapier still handles small debris and ragdolls.
const JOLT = { ready: false, failed: false, J: null, iface: null, sys: null, bi: null, blocks: [], sites: [], acc: 0, total: 0, cap: 420, mesh: null, steps: 0 };
const L_STATIC = 0, L_MOVING = 1;
async function loadJolt() {
  try {
    const { default: init } = await import('jolt'); const J = await init(); JOLT.J = J;
    const s = new J.JoltSettings(); s.mMaxBodies = 2048; s.mMaxBodyPairs = 8192; s.mMaxContactConstraints = 4096;
    const ol = new J.ObjectLayerPairFilterTable(2); ol.EnableCollision(L_STATIC, L_MOVING); ol.EnableCollision(L_MOVING, L_MOVING);
    const bp = new J.BroadPhaseLayerInterfaceTable(2, 2); bp.MapObjectToBroadPhaseLayer(L_STATIC, new J.BroadPhaseLayer(0)); bp.MapObjectToBroadPhaseLayer(L_MOVING, new J.BroadPhaseLayer(1));
    s.mObjectLayerPairFilter = ol; s.mBroadPhaseLayerInterface = bp; s.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(bp, 2, ol, 2);
    JOLT.iface = new J.JoltInterface(s); J.destroy(s);
    JOLT.sys = JOLT.iface.GetPhysicsSystem(); JOLT.bi = JOLT.sys.GetBodyInterface(); JOLT.sys.SetGravity(new J.Vec3(0, -22, 0));
    JOLT.v1 = new J.Vec3(0, 0, 0); JOLT.v2 = new J.Vec3(0, 0, 0); JOLT.ready = true;
  } catch (e) { JOLT.failed = true; console.warn('Jolt unavailable, collapses use the debris shower only', e && e.message); }
}
function joltMesh() {
  if (JOLT.mesh) return JOLT.mesh;
  const geo = new THREE.BoxGeometry(1, 1, 1), mat = (typeof MATS !== 'undefined' && MATS.stone) || MAT.stone;
  const im = new THREE.InstancedMesh(geo, mat, JOLT.cap); im.count = 0; im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
  im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(JOLT.cap * 3).fill(1), 3); scene.add(im);
  return (JOLT.mesh = im);
}
// static ground for one collapse: a terrain/floor patch plus the boxes that are still standing around it
function joltSite(cx, cz, half, y0) {
  const J = JOLT.J, tl = new J.TriangleList(), step = 2, N = Math.ceil(half * 2 / step), x0 = cx - half, z0 = cz - half, h = new Float32Array((N + 1) * (N + 1));
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) h[j * (N + 1) + i] = groundAt(x0 + i * step, z0 + j * step, y0 + 0.6);
  const v = (i, j) => new J.Vec3(x0 + i * step, h[j * (N + 1) + i], z0 + j * step);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { tl.push_back(new J.Triangle(v(i, j), v(i, j + 1), v(i + 1, j))); tl.push_back(new J.Triangle(v(i + 1, j), v(i, j + 1), v(i + 1, j + 1))); }
  const ms = new J.MeshShapeSettings(tl), sr = ms.Create(), ids = [];
  if (sr.IsValid()) { const cs = new J.BodyCreationSettings(sr.Get(), new J.RVec3(0, 0, 0), new J.Quat(0, 0, 0, 1), J.EMotionType_Static, L_STATIC); cs.mFriction = 0.9; const b = JOLT.bi.CreateBody(cs); JOLT.bi.AddBody(b.GetID(), J.EActivation_DontActivate); ids.push(b.GetID()); J.destroy(cs); }
  J.destroy(ms); J.destroy(tl);
  for (const c of COLL) {
    if (!c.on || c.hx > 40 || c.hz > 40 || Math.abs(c.cx - cx) > half + c.hx || Math.abs(c.cz - cz) > half + c.hz) continue;
    const q = new THREE.Quaternion().setFromAxisAngle(UPV, Math.atan2(c.sin, c.cos)), hy = Math.max(0.05, (c.y1 - c.y0) / 2);
    const cs = new J.BodyCreationSettings(new J.BoxShape(new J.Vec3(Math.max(0.05, c.hx), hy, Math.max(0.05, c.hz)), 0.02, null), new J.RVec3(c.cx, c.y0 + hy, c.cz), new J.Quat(q.x, q.y, q.z, q.w), J.EMotionType_Static, L_STATIC);
    const b = JOLT.bi.CreateBody(cs); JOLT.bi.AddBody(b.GetID(), J.EActivation_DontActivate); ids.push(b.GetID()); J.destroy(cs);
  }
  const site = { ids, n: 0, t: 0 }; JOLT.sites.push(site); return site;
}
// rebuild a collapsing building's walls as stone courses, then knock them down from the blast point
// a building is several colliders (plinth, thin walls, roof slab): measure the whole footprint in the hit box's frame
function joltFootprint(c) {
  const R = Math.max(c.hx, c.hz) * 0.9 + 1, near = COLL.filter((o) => o.hx < 40 && o.hz < 40 && Math.hypot(o.cx - c.cx, o.cz - c.cz) < R + Math.max(o.hx, o.hz) && (o === c || o.collapsed || (o.on && o.y0 > c.y0 - 1 && o.y0 < c.y0 + 9)));
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, top = c.y1;
  for (const o of near) {
    if (!o.collapsed && o !== c) continue;
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const wx = o.cx + sx * o.hx * o.cos - sz * o.hz * o.sin - c.cx, wz = o.cz + sx * o.hx * o.sin + sz * o.hz * o.cos - c.cz, lx = wx * c.cos + wz * c.sin, lz = -wx * c.sin + wz * c.cos; x0 = Math.min(x0, lx); x1 = Math.max(x1, lx); z0 = Math.min(z0, lz); z1 = Math.max(z1, lz); }
  }
  // roof slabs and upper floors over the footprint count towards the height
  const area = (x1 - x0) * (z1 - z0) / 4;
  for (const o of near) { const wx = o.cx - c.cx, wz = o.cz - c.cz, lx = wx * c.cos + wz * c.sin, lz = -wx * c.sin + wz * c.cos; if (lx > x0 - 0.5 && lx < x1 + 0.5 && lz > z0 - 0.5 && lz < z1 + 0.5 && o.hx * o.hz > area * 0.4) top = Math.max(top, o.y1); }
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, cx = c.cx + mx * c.cos - mz * c.sin, cz = c.cz + mx * c.sin + mz * c.cos;
  const base = Math.max(c.y0, groundAt(cx, cz, c.y0 + 0.5) - 0.05);
  return { cx, cz, cos: c.cos, sin: c.sin, hx: Math.max(1, (x1 - x0) / 2), hz: Math.max(1, (z1 - z0) / 2), y0: base, h: clamp(top - base, 2.4, 7) };
}
function joltCollapse(c0, p) {
  if (!JOLT.ready) return 0;
  const c = joltFootprint(c0), J = JOLT.J, h = c.h, y0 = c.y0, free = JOLT.cap - JOLT.blocks.length; JOLT.lastFoot = c; if (free < 20 || h < 1) return 0;
  const per = 2 * (c.hx * 2 + c.hz * 2); let bl = 1.3, bh = 0.85, thick = 0.55;
  let count = Math.floor(per / bl) * Math.floor(h / bh);
  const budget = Math.min(free, 230); if (count > budget) { const k = Math.sqrt(count / budget); bl *= k; bh *= k; thick = Math.min(1.1, thick * k); count = Math.floor(per / bl) * Math.floor(h / bh); }
  const site = joltSite(c.cx, c.cz, Math.max(c.hx, c.hz) + 16, y0), im = joltMesh();
  const shape = new J.BoxShape(new J.Vec3(bl / 2 - 0.02, bh / 2 - 0.01, thick / 2), 0.03, null); shape.AddRef();
  const courses = Math.floor(h / bh), col = new THREE.Color(), base = 0.55 + rand() * 0.15, wallLean = [0, 1, 2, 3].map(() => (rand() < 0.75 ? rr(0.7, 1.3) : rr(-0.2, 0.3))); // most walls fall out, one may stand
  for (let k = 0; k < courses; k++) {
    for (const [side, len] of [[0, c.hx * 2], [1, c.hz * 2], [2, c.hx * 2], [3, c.hz * 2]]) {
      const n = Math.max(1, Math.floor(len / bl)), w = len / n, off = (k % 2) * 0.5 * w;
      for (let i = 0; i < n; i++) {
        if (JOLT.blocks.length >= JOLT.cap) break;
        const s = -len / 2 + w * (i + 0.5) + (i === n - 1 ? 0 : off);
        let lx, lz, ry;
        if (side === 0) { lx = s; lz = -c.hz + thick / 2; ry = 0; } else if (side === 1) { lx = c.hx - thick / 2; lz = s; ry = Math.PI / 2; } else if (side === 2) { lx = -s; lz = c.hz - thick / 2; ry = 0; } else { lx = -c.hx + thick / 2; lz = -s; ry = Math.PI / 2; }
        const x = c.cx + lx * c.cos - lz * c.sin, z = c.cz + lx * c.sin + lz * c.cos, y = y0 + bh * (k + 0.5) + 0.01;
        const q = new THREE.Quaternion().setFromAxisAngle(UPV, Math.atan2(c.sin, c.cos) + ry);
        const rp = new J.RVec3(x, y, z), rq = new J.Quat(q.x, q.y, q.z, q.w), cs = new J.BodyCreationSettings(shape, rp, rq, J.EMotionType_Dynamic, L_MOVING); J.destroy(rp); J.destroy(rq);
        cs.mFriction = 0.75; cs.mRestitution = 0.08; cs.mLinearDamping = 0.05; cs.mAngularDamping = 0.15;
        const body = JOLT.bi.CreateBody(cs); J.destroy(cs); const id = body.GetID();
        // the blast throws out what's close and kicks the rest off balance; the higher a block, the more it slumps
        // the blast blows out what's near it; every wall also topples outward from the top, so the house folds open
        const dx = x - p.x, dy = y - p.y, dz = z - p.z, dist = Math.hypot(dx, dy, dz) || 1, near = Math.max(0, 1 - dist / 7), up = (y - y0) / h;
        const ox = x - c.cx, oz = z - c.cz, ol = Math.hypot(ox, oz) || 1, out = up * up * rr(3.5, 6.5) * wallLean[side] + up * rr(0.3, 1.2);
        const sp = near * near * 18;
        JOLT.bi.AddBody(id, J.EActivation_Activate);
        JOLT.v1.Set(dx / dist * sp + ox / ol * out + rr(-0.4, 0.4), near * 6 - up * rr(0, 2), dz / dist * sp + oz / ol * out + rr(-0.4, 0.4)); JOLT.v2.Set(rr(-2, 2) * (near + up), rr(-1, 1), rr(-2, 2) * (near + up)); JOLT.bi.SetLinearAndAngularVelocity(id, JOLT.v1, JOLT.v2);
        const idx = JOLT.blocks.length; col.setScalar(base + rand() * 0.25).multiply(_jtint.setRGB(1, 0.97, 0.92)); im.setColorAt(idx, col);
        JOLT.blocks.push({ id, body, site, s: new THREE.Vector3(bl - 0.04, bh - 0.02, thick), t: 0, hitT: 0, pos: new THREE.Vector3(x, y, z), q }); site.n++;
      }
    }
  }
  shape.Release();
  im.count = JOLT.blocks.length; im.instanceColor.needsUpdate = true; JOLT.total += site.n;
  return site.n;
}
const _jtint = new THREE.Color(), _jm = new THREE.Matrix4(), _jq = new THREE.Quaternion(), _jv = new THREE.Vector3(), _js = new THREE.Vector3();
// push blocks away from a point (blasts, thrown bodies, a flyer ploughing through)
function joltPush(p, r, speed, upK = 0.4) {
  if (!JOLT.ready || !JOLT.blocks.length) return 0; let n = 0;
  for (const b of JOLT.blocks) {
    const dx = b.pos.x - p.x, dy = b.pos.y - p.y, dz = b.pos.z - p.z, d = Math.hypot(dx, dy, dz); if (d > r || d < 0.01) continue;
    const k = speed * (1 - d / r); JOLT.bi.ActivateBody(b.id); JOLT.v1.Set(dx / d * k, Math.abs(dy / d) * k * upK + k * upK, dz / d * k); JOLT.bi.SetLinearVelocity(b.id, JOLT.v1); n++;
  }
  return n;
}
function updateJolt(dt) {
  if (!JOLT.ready || !JOLT.blocks.length) return;
  const J = JOLT.J; JOLT.acc += Math.min(dt, 0.05);
  if (JOLT.acc >= 1 / 60) { const steps = Math.min(3, Math.floor(JOLT.acc * 60)); JOLT.iface.Step(steps / 60, steps); JOLT.acc -= steps / 60; JOLT.steps += steps; }
  const im = JOLT.mesh;
  for (let i = JOLT.blocks.length - 1; i >= 0; i--) {
    const b = JOLT.blocks[i]; b.t += dt; b.hitT -= dt;
    const P = b.body.GetPosition(), Q = b.body.GetRotation(); b.pos.set(P.GetX(), P.GetY(), P.GetZ()); b.q.set(Q.GetX(), Q.GetY(), Q.GetZ(), Q.GetW());
    // fast blocks hurt foes they land on
    if (b.hitT <= 0 && b.t < 6) { const v = b.body.GetLinearVelocity(), sp = Math.hypot(v.GetX(), v.GetY(), v.GetZ()); if (sp > 7) for (const e of ENEMIES) { if (e.dead || !e.active) continue; if (Math.abs(e.pos.x - b.pos.x) < e.radius + 0.6 && Math.abs(e.pos.z - b.pos.z) < e.radius + 0.6 && b.pos.y > e.pos.y && b.pos.y < e.pos.y + e.T.height + 0.4) { e.hurt(Math.round(sp * 2.2), v.GetX() / sp, v.GetZ() / sp, 0.8, false, sp > 12); b.hitT = 0.6; break; } } }
    let sc = 1; if (b.t > 30) sc = Math.max(0, 1 - (b.t - 30) / 4);
    const gone = sc <= 0 || b.pos.y < -30;
    if (gone) {
      JOLT.bi.RemoveBody(b.id); JOLT.bi.DestroyBody(b.id); b.site.n--;
      const last = JOLT.blocks.pop(); if (last !== b) { JOLT.blocks[i] = last; im.getColorAt(JOLT.blocks.length, _jtint); im.setColorAt(i, _jtint); im.instanceColor.needsUpdate = true; }
      continue;
    }
    _js.copy(b.s).multiplyScalar(sc); _jm.compose(b.pos, b.q, _js); im.setMatrixAt(i, _jm);
  }
  im.count = JOLT.blocks.length; im.instanceMatrix.needsUpdate = true;
  for (let i = JOLT.sites.length - 1; i >= 0; i--) { const s = JOLT.sites[i]; if (s.n > 0) continue; for (const id of s.ids) { JOLT.bi.RemoveBody(id); JOLT.bi.DestroyBody(id); } JOLT.sites.splice(i, 1); }
  // the flyer and thrown bodies plough through rubble
  if (typeof FLY !== 'undefined' && FLY.on && FLY.spd > 12) joltPush(player.pos.clone().setY(player.pos.y + 1), 2.2, FLY.spd * 0.6, 0.3);
  if (typeof THROWN !== 'undefined') for (const T of THROWN) joltPush(T.e.pos.clone().setY(T.e.pos.y + 0.8), 1.8, T.v.length() * 0.7, 0.3);
}
// hooks: building collapse spawns the masonry; blasts and impacts shove whatever is already lying about
const _collapseJolt = collapseBuilding;
collapseBuilding = function (c, p) { const was = c.collapsed; _collapseJolt(c, p); if (!was && c.collapsed) { const n = joltCollapse(c, p); if (n) { shake(0.4); setTimeout(() => sfx('crumble'), 450); setTimeout(() => sfx('crumble'), 1100); } } };
const _worldBlastJolt = worldBlast;
worldBlast = function (hit, radius, dmg, opt = {}) { const r = _worldBlastJolt(hit, radius, dmg, opt); if (hit && hit.p) joltPush(hit.p, radius + 2.5, Math.min(22, 4 + dmg * 0.12), 0.5); return r; };
const _updDestructJolt = updateDestruct;
updateDestruct = function (dt) { _updDestructJolt(dt); updateJolt(dt); };
loadJolt();
setTimeout(() => { if (window.__game) window.__game._jolt = () => ({ JOLT, joltCollapse, joltPush }); }, 0);
