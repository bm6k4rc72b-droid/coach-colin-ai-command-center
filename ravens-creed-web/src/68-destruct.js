// ===== Physics (Rapier rigid bodies, with a light fallback) and destruction: pre-fractured crates, barrels, market
// stalls, palisades, stone walls, the city gate and mountain boulders break into debris; big blasts crater the terrain =====
const PHYS = { R: null, world: null, ready: false, tiles: new Map(), acc: 0, failed: false };
async function initPhysics() {
  try { const R = await import('rapier'); await R.init(); PHYS.R = R; PHYS.world = new R.World({ x: 0, y: -22, z: 0 }); PHYS.ready = true; }
  catch (e) { PHYS.failed = true; console.warn('Rapier unavailable, using fallback debris physics', e && e.message); }
}
// static world is built lazily in 32 m tiles around debris: a terrain trimesh plus the colliders standing on it
const TILE = 32;
function tileKey(tx, tz) { return tx * 10000 + tz; }
function buildTile(tx, tz) {
  const R = PHYS.R, W = PHYS.world, x0 = tx * TILE, z0 = tz * TILE, N = TILE / 2, verts = new Float32Array((N + 1) * (N + 1) * 3), idx = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = x0 + i * 2, z = z0 + j * 2, o = (j * (N + 1) + i) * 3; verts[o] = x; verts[o + 1] = terrainH(x, z); verts[o + 2] = z; }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const t = { ground: W.createCollider(R.ColliderDesc.trimesh(verts, new Uint32Array(idx)).setFriction(0.9)), boxes: [] };
  for (const c of COLL) {
    if (!c.on || c.cx < x0 || c.cx >= x0 + TILE || c.cz < z0 || c.cz >= z0 + TILE || c.hx > 40) continue;
    const a = Math.atan2(c.sin, c.cos), q = new THREE.Quaternion().setFromAxisAngle(UPV, a);
    c.rc = W.createCollider(R.ColliderDesc.cuboid(c.hx, (c.y1 - c.y0) / 2, c.hz).setTranslation(c.cx, (c.y0 + c.y1) / 2, c.cz).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })); t.boxes.push(c);
  }
  PHYS.tiles.set(tileKey(tx, tz), t);
}
function ensureTiles(x, z, r = 12) { if (!PHYS.ready) return; for (let tx = Math.floor((x - r) / TILE); tx <= Math.floor((x + r) / TILE); tx++) for (let tz = Math.floor((z - r) / TILE); tz <= Math.floor((z + r) / TILE); tz++) if (!PHYS.tiles.has(tileKey(tx, tz))) buildTile(tx, tz); }
function rebuildTilesNear(x, z, r) {
  if (!PHYS.ready) return;
  for (const [k, t] of PHYS.tiles) { const tx = Math.floor(k / 10000 + 0.00001), tz = k - tx * 10000; if (x + r < tx * TILE || x - r > (tx + 1) * TILE || z + r < tz * TILE || z - r > (tz + 1) * TILE) continue; PHYS.world.removeCollider(t.ground, false); t.ground = null; }
  for (const [k, t] of PHYS.tiles) if (!t.ground) { for (const c of t.boxes) if (c.rc) { PHYS.world.removeCollider(c.rc, false); c.rc = null; } PHYS.tiles.delete(k); }
  ensureTiles(x, z, r);
}
function disableCollider(c) { c.on = false; if (c.rc && PHYS.ready) { PHYS.world.removeCollider(c.rc, false); c.rc = null; } }

// ---------- instanced debris pools ----------
const POOLS = {};
const DEBRIS = [], DESTRUCT = [];
function pool(name) {
  if (POOLS[name]) return POOLS[name];
  const mats = { wood: MATS.plank || MAT.wood, dark: MATS.oldWood || MAT.darkWood, stone: MATS.stone || MAT.stone, rock: MAT.rock, red: MATS.sail || MAT.red, cloth: MAT.cream, iron: MAT.metal };
  let geo = new THREE.BoxGeometry(1, 1, 1);
  if (name === 'rock') { geo = new THREE.IcosahedronGeometry(0.6, 1); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i); const n = 0.75 + vnoise(_v.x * 3 + 5, _v.y * 3 + _v.z * 2) * 0.5; p.setXYZ(i, _v.x * n, _v.y * n * 0.85, _v.z * n); } geo.computeVertexNormals(); }
  const cap = name === 'rock' ? 1800 : 2600, im = new THREE.InstancedMesh(geo, mats[name], cap); im.count = 0; im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
  return (POOLS[name] = { im, n: 0, cap, name });
}
const _dm = new THREE.Matrix4(), _dq = new THREE.Quaternion(), _ds = new THREE.Vector3(), _de = new THREE.Euler();
function chunk(obj, poolName, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) {
  const P = pool(poolName); if (P.n >= P.cap) return null;
  const c = { P, i: P.n++, pos: new THREE.Vector3(x, y, z), q: new THREE.Quaternion().setFromEuler(_de.set(rx, ry, rz)), s: new THREE.Vector3(sx, sy, sz), body: null, vel: null, av: null, t: 0, state: 'static' };
  P.im.count = P.n; writeChunk(c); if (obj) obj.chunks.push(c); return c;
}
function writeChunk(c) { _dm.compose(c.pos, c.q, c.s); c.P.im.setMatrixAt(c.i, _dm); c.P.im.instanceMatrix.needsUpdate = true; }
function newDestructible(kind, x, z, r, hp, coll) { const o = { kind, center: new THREE.Vector3(x, groundAt(x, z, 99), z), r, hp, maxHp: hp, chunks: [], colls: coll ? [coll] : [], broken: false }; DESTRUCT.push(o); return o; }
// ---------- builders ----------
function makeCrateStack(x, z, n = 1 + Math.floor(rand() * 3)) {
  const g = terrainH(x, z), o = newDestructible('crate', x, z, 1.2, 30 * n);
  for (let k = 0; k < n; k++) { const cx = x + (k === 2 ? 0.55 : k * 1.1 - 0.55 * (n > 1)), cy = g + (k === 2 ? 1.1 : 0), ry = rand() * 0.4; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let l = 0; l < 2; l++) chunk(o, (i + j + l) % 2 ? 'wood' : 'dark', cx + (i - 0.5) * 0.5, cy + 0.27 + l * 0.52, z + (j - 0.5) * 0.5, 0.5, 0.52, 0.5, ry); }
  o.colls.push(addCollider(x + (n > 1 ? 0 : 0), z, n > 1 ? 1.1 : 0.55, 0.55, 0, g, g + (n > 2 ? 2.2 : 1.1))); return o;
}
function makeBarrel(x, z) {
  const g = terrainH(x, z), o = newDestructible('barrel', x, z, 0.7, 25);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; chunk(o, i % 2 ? 'wood' : 'dark', x + Math.cos(a) * 0.36, g + 0.55, z + Math.sin(a) * 0.36, 0.26, 1.1, 0.08, -a + Math.PI / 2); }
  chunk(o, 'iron', x, g + 0.2, z, 0.78, 0.06, 0.78); chunk(o, 'iron', x, g + 0.9, z, 0.78, 0.06, 0.78); chunk(o, 'wood', x, g + 1.08, z, 0.66, 0.06, 0.66);
  o.colls.push(addCollider(x, z, 0.42, 0.42, 0, g, g + 1.1)); return o;
}
function makeStall(x, z, rot) {
  const g = terrainH(x, z), o = newDestructible('stall', x, z, 2.2, 60), L = frame(x, z, rot);
  for (const [lx, lz] of [[-1.4, -0.8], [1.4, -0.8], [-1.4, 0.8], [1.4, 0.8]]) { const [px, pz] = L(lx, lz); chunk(o, 'dark', px, g + 1.2, pz, 0.14, 2.4, 0.14, rot); }
  for (let i = 0; i < 3; i++) { const [px, pz] = L(-1 + i, 0.75); chunk(o, 'wood', px, g + 0.5, pz, 0.95, 0.9, 0.5, rot); }
  for (let i = 0; i < 4; i++) { const [px, pz] = L(-1.15 + i * 0.77, 0); chunk(o, i % 2 ? 'cloth' : 'red', px, g + 2.5, pz, 0.76, 0.06, 2.0, rot, 0.25); }
  for (let i = 0; i < 4; i++) { const [px, pz] = L(-1 + i * 0.66, 0.75); chunk(o, 'rock', px, g + 1.05, pz, 0.22, 0.2, 0.22, rand() * 3); }
  o.colls.push(addCollider(x, z, 1.5, 0.9, rot, g, g + 2.5)); return o;
}
function makePalisade(x, z, rot, len) {
  const g = terrainH(x, z), o = newDestructible('palisade', x, z, len / 2 + 0.5, 140), L = frame(x, z, rot), n = Math.round(len / 0.5);
  for (let i = 0; i < n; i++) { const lx = -len / 2 + (i + 0.5) * (len / n), [px, pz] = L(lx, 0), h = 3.6 + Math.sin(i * 7.3) * 0.3; chunk(o, i % 3 ? 'dark' : 'wood', px, terrainH(px, pz) + h / 2 - 0.3, pz, 0.44, h, 0.44, rot + Math.sin(i) * 0.05); }
  for (const y of [1.0, 2.6]) for (let s = 0; s < 2; s++) { const [px, pz] = L(-len / 4 + s * len / 2, -0.3); chunk(o, 'wood', px, g + y, pz, len / 2, 0.16, 0.12, rot); }
  o.colls.push(addCollider(x, z, len / 2, 0.3, rot, g - 0.3, g + 3.6)); return o;
}
function makeStoneWall(x, z, rot, len, h = 1.4) {
  const g = terrainH(x, z), o = newDestructible('wall', x, z, len / 2 + 0.5, 220), L = frame(x, z, rot), bw = 0.85, bh = 0.42;
  for (let r = 0; r * bh < h; r++) for (let i = 0; i * bw < len; i++) { const lx = -len / 2 + i * bw + (r % 2) * bw * 0.5 + bw * 0.5; if (lx > len / 2) continue; const [px, pz] = L(lx, 0); chunk(o, 'stone', px, g + bh / 2 + r * bh, pz, bw * 0.96, bh * 0.94, 0.55, rot + (rand() - 0.5) * 0.06); }
  o.colls.push(addCollider(x, z, len / 2, 0.3, rot, g, g + h)); return o;
}
function makeBoulder(x, z, r) {
  const g = terrainH(x, z), o = newDestructible('boulder', x, z, r + 0.5, 280);
  for (let i = 0; i < 12 + r * 4; i++) { const u = rand() * TAU, v = Math.acos(rr(-0.3, 1)), rad = r * Math.cbrt(rand()) * 0.75, s = rr(0.45, 0.85) * r * 0.75; chunk(o, 'rock', x + Math.sin(v) * Math.cos(u) * rad, g + r * 0.55 + Math.cos(v) * rad * 0.8, z + Math.sin(v) * Math.sin(u) * rad, s, s * 0.9, s, rand() * 6, rand(), rand()); }
  o.colls.push(addCollider(x, z, r * 0.8, r * 0.8, 0, g, g + r * 1.4)); return o;
}
function makeGate(x, z, rot, w = 6) {
  const g = terrainH(x, z), o = newDestructible('gate', x, z, w / 2 + 0.5, 420), L = frame(x, z, rot), n = 12;
  for (let i = 0; i < n; i++) { const [px, pz] = L(-w / 2 + (i + 0.5) * (w / n), 0); chunk(o, i % 2 ? 'wood' : 'dark', px, g + 2.1, pz, w / n * 0.96, 4.2, 0.22, rot); }
  for (const y of [0.9, 2.2, 3.5]) { const [px, pz] = L(0, -0.18); chunk(o, 'iron', px, g + y, pz, w * 0.96, 0.14, 0.06, rot); }
  o.colls.push(addCollider(x, z, w / 2, 0.25, rot, g, g + 4.2)); return o;
}
// ---------- breaking ----------
function destructDamage(p, radius, dmg, force = 8) {
  let n = 0;
  for (const o of DESTRUCT) {
    if (o.broken) continue; const d = Math.hypot(o.center.x - p.x, o.center.z - p.z) - o.r; if (d > radius || Math.abs(o.center.y - p.y) > radius + 4) continue;
    o.hp -= dmg * (d <= 0 ? 1 : clamp(1 - d / radius, 0.3, 1)); n++;
    if (o.hp <= 0) breakObj(o, p, force); else { sparks(o.center.clone().add(_v.set(0, 1, 0)), 6, [0.8, 0.7, 0.5]); sfx(o.kind === 'wall' || o.kind === 'boulder' ? 'stoneHit' : 'woodHit'); }
  }
  return n;
}
function breakObj(o, p, force) {
  o.broken = true; for (const c of o.colls) disableCollider(c);
  if (PHYS.ready) ensureTiles(o.center.x, o.center.z, o.r + 8);
  const stony = o.kind === 'wall' || o.kind === 'boulder';
  for (const c of o.chunks) {
    const dir = _v.copy(c.pos).sub(p); dir.y = Math.max(0.2, dir.y + 0.6); const l = dir.length() || 1; dir.divideScalar(l);
    const sp = force * rr(0.55, 1.15) / Math.max(1, l * 0.25);
    launchChunk(c, dir.x * sp, dir.y * sp + rr(1, 4), dir.z * sp, rr(-8, 8), rr(-8, 8), rr(-8, 8));
  }
  dustBurst(o.center.clone().add(_v.set(0, 0.8, 0)), stony ? 26 : 16, stony ? [0.42, 0.4, 0.38] : [0.36, 0.3, 0.24]);
  sfx(stony ? 'crumble' : 'woodBreak'); shake(stony ? 0.3 : 0.15);
}
function launchChunk(c, vx, vy, vz, ax, ay, az) {
  c.state = 'dyn'; c.t = 0;
  if (PHYS.ready && DEBRIS.filter((d) => d.body).length < 420) {
    const R = PHYS.R, b = PHYS.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(c.pos.x, c.pos.y, c.pos.z).setRotation({ x: c.q.x, y: c.q.y, z: c.q.z, w: c.q.w }).setLinvel(vx, vy, vz).setAngvel({ x: ax, y: ay, z: az }).setLinearDamping(0.15).setAngularDamping(0.4));
    const hx = Math.max(0.03, c.s.x / 2), hy = Math.max(0.03, c.s.y / 2), hz = Math.max(0.03, c.s.z / 2);
    PHYS.world.createCollider((c.P.name === 'rock' ? R.ColliderDesc.ball(Math.max(hx, hy, hz) * 0.75) : R.ColliderDesc.cuboid(hx, hy, hz)).setDensity(c.P.name === 'rock' || c.P.name === 'stone' ? 2.4 : 0.7).setFriction(0.85).setRestitution(0.18), b);
    c.body = b;
  } else { c.vel = new THREE.Vector3(vx, vy, vz); c.av = new THREE.Vector3(ax, ay, az); }
  DEBRIS.push(c);
}
// dust and splinters
let DUST = null;
function dustBurst(p, n, col) {
  if (!DUST) DUST = new Particles(500, 0.9, false);
  for (let i = 0; i < n; i++) DUST.emit(p.x + rr(-0.8, 0.8), p.y + rr(-0.3, 0.6), p.z + rr(-0.8, 0.8), rr(-2, 2), rr(0.4, 2.5), rr(-2, 2), col[0] * rr(0.85, 1.1), col[1] * rr(0.85, 1.1), col[2] * rr(0.85, 1.1), rr(1.2, 2.6));
  for (let i = 0; i < n; i++) PFX.blood.emit(p.x, p.y, p.z, rr(-5, 5), rr(1, 6), rr(-5, 5), col[0] * 0.8, col[1] * 0.8, col[2] * 0.8, rr(1, 3));
}
// ---------- craters ----------
const SCORCH = [];
function crater(x, z, r, depth) {
  const W = TER.sx + 1;
  for (let iz = 0; iz <= TER.sz; iz++) { const wz = WORLD.minZ + iz * TER.cellZ; if (Math.abs(wz - z) > r) continue; for (let ix = 0; ix <= TER.sx; ix++) { const wx = WORLD.minX + ix * TER.cellX, d = Math.hypot(wx - x, wz - z); if (d > r) continue; const k = 1 - d / r; TH[iz * W + ix] -= depth * k * k * (3 - 2 * k) - (d > r * 0.75 ? depth * 0.25 * Math.sin((d / r - 0.75) * Math.PI * 4) : 0); } }
  const m = TER.mesh; if (m) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const vx = p.getX(i), vz = p.getZ(i); if (Math.abs(vx - x) <= r + 2 && Math.abs(vz - z) <= r + 2) p.setY(i, terrainH(vx, vz)); } p.needsUpdate = true; m.geometry.computeVertexNormals(); }
  for (const [, g] of GRASS.tiles) for (const im of g.children) { if (!im.isInstancedMesh) continue; let ch = false; for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, _dm); const e = _dm.elements; if (Math.hypot(e[12] - x, e[14] - z) < r * 0.85) { _dm.makeScale(0, 0, 0); im.setMatrixAt(i, _dm); ch = true; } } if (ch) im.instanceMatrix.needsUpdate = true; }
  if (!SCORCH.tex) { const c = makeCanvas(128), g = c.getContext('2d'), grd = g.createRadialGradient(64, 64, 6, 64, 64, 62); grd.addColorStop(0, 'rgba(10,8,6,0.95)'); grd.addColorStop(0.6, 'rgba(20,16,12,0.6)'); grd.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = grd; g.fillRect(0, 0, 128, 128); SCORCH.tex = toTex(c, true, false); }
  const dm = new THREE.Mesh(new THREE.CircleGeometry(r * 1.15, 24), new THREE.MeshBasicMaterial({ map: SCORCH.tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  dm.rotation.x = -Math.PI / 2; dm.position.set(x, terrainH(x, z) + 0.06, z); scene.add(dm); SCORCH.push(dm);
  const gy = terrainH(x, z); for (let i = 0; i < 10 + r * 2; i++) { const a = rand() * TAU, rd = rr(0, r * 0.7), s = rr(0.18, 0.5); const c = chunk(null, 'rock', x + Math.cos(a) * rd, gy + 0.3, z + Math.sin(a) * rd, s, s * 0.8, s, rand() * 6); if (c) launchChunk(c, Math.cos(a) * rr(3, 9), rr(6, 14), Math.sin(a) * rr(3, 9), rr(-10, 10), rr(-10, 10), rr(-10, 10)); }
  dustBurst(new THREE.Vector3(x, gy + 0.5, z), 30, [0.38, 0.34, 0.3]);
  if (PHYS.ready) rebuildTilesNear(x, z, r + 2);
  // anything standing on the crater settles into it
  if (Math.hypot(player.pos.x - x, player.pos.z - z) < r) player.onGround = false;
}
// ---------- per-frame ----------
function updateDestruct(dt) {
  if (PHYS.ready && DEBRIS.some((c) => c.body)) {
    PHYS.acc += Math.min(dt, 0.05); let n = 0; PHYS.world.timestep = 1 / 60;
    while (PHYS.acc >= 1 / 60 && n < 3) { PHYS.world.step(); PHYS.acc -= 1 / 60; n++; }
  }
  for (let k = DEBRIS.length - 1; k >= 0; k--) {
    const c = DEBRIS[k]; c.t += dt;
    if (c.body) {
      const t = c.body.translation(), r = c.body.rotation(); c.pos.set(t.x, t.y, t.z); c.q.set(r.x, r.y, r.z, r.w);
      if ((c.t > 3 && c.body.isSleeping()) || c.t > 9 || c.pos.y < -20) { PHYS.world.removeRigidBody(c.body); c.body = null; c.state = 'rest'; }
    } else if (c.vel) {
      c.vel.y -= 22 * dt; c.pos.addScaledVector(c.vel, dt); _de.set(c.av.x * dt, c.av.y * dt, c.av.z * dt); c.q.multiply(_dq.setFromEuler(_de));
      const g = groundAt(c.pos.x, c.pos.z, c.pos.y + 0.5) + c.s.y * 0.4; if (c.pos.y < g) { c.pos.y = g; c.vel.y *= -0.3; c.vel.x *= 0.6; c.vel.z *= 0.6; c.av.multiplyScalar(0.6); if (Math.abs(c.vel.y) < 1) { c.vel = null; c.state = 'rest'; } }
    }
    if (c.state === 'rest') { if (c.t > 40) { c.s.multiplyScalar(Math.pow(0.2, dt)); if (c.s.x < 0.02) { c.s.set(0, 0, 0); writeChunk(c); DEBRIS.splice(k, 1); continue; } } else if (!c.body && !c.vel && c.t > 12) { DEBRIS.splice(k, 1); writeChunk(c); continue; } }
    writeChunk(c);
  }
  if (DUST) DUST.update(dt, -0.6);
}
// melee and dive hits break props too
const _resolveHitDestruct = resolveHit;
resolveHit = function (A, name) {
  _resolveHitDestruct(A, name);
  const p = player.pos.clone().add(_v.set(Math.sin(player.yaw) * 1.6, 1, Math.cos(player.yaw) * 1.6));
  destructDamage(p, 1.4, 14 * A.mult * (name === 'heavy' ? 2 : 1), name === 'heavy' ? 9 : 6);
};
