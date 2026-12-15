// ===== Recast Navigation (MIT, recast-navigation-js): enemies path around buildings, walls and wreckage =====
// A navmesh is voxelised from the terrain and every solid collider in a 120 m square around the player. It is rebuilt
// when the player moves far, and shortly after anything is destroyed. Chasing and returning enemies steer along the
// Detour straight path, so they go round a house instead of grinding into its wall. Without it they walk straight as before.
const NAV = { ready: false, failed: false, R: null, G: null, mesh: null, query: null, cx: 1e9, cz: 1e9, y: 0, size: 120, dirtyT: -1, builds: 0, ms: 0, polys: 0, used: 0, buildT: 0 };
async function loadNav() {
  try {
    const [R, G] = await Promise.all([import('@recast-navigation/core'), import('@recast-navigation/generators')]);
    await R.init(); NAV.R = R; NAV.G = G; NAV.ready = true;
  } catch (e) { NAV.failed = true; console.warn('Recast unavailable, enemies walk straight at you', e && e.message); }
}
function navGeometry(cx, cz, half) {
  const pos = [], idx = [], step = 2, N = Math.round(half * 2 / step), x0 = cx - half, z0 = cz - half;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = x0 + i * step, z = z0 + j * step; pos.push(x, terrainH(x, z), z); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  // solid colliders become boxes: their tops are floors (decks, plazas, stairs), their sides are walls
  let boxes = 0;
  for (const c of COLL) {
    if (!c.on || c.hx > 60 || c.hz > 60 || c.y1 - c.y0 < 0.15) continue;
    const r = Math.max(c.hx, c.hz) * 1.42; if (c.cx + r < x0 || c.cx - r > cx + half || c.cz + r < z0 || c.cz - r > cz + half) continue;
    const b = pos.length / 3;
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const lx = sx * c.hx, lz = sz * c.hz, x = c.cx + lx * c.cos - lz * c.sin, z = c.cz + lx * c.sin + lz * c.cos; pos.push(x, c.y0, z); }
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const lx = sx * c.hx, lz = sz * c.hz, x = c.cx + lx * c.cos - lz * c.sin, z = c.cz + lx * c.sin + lz * c.cos; pos.push(x, c.y1, z); }
    // top (two windings so it reads as a floor whichever way the box is rotated), sides
    idx.push(b + 4, b + 6, b + 5, b + 4, b + 7, b + 6, b + 4, b + 5, b + 6, b + 4, b + 6, b + 7);
    for (let k = 0; k < 4; k++) { const a0 = b + k, a1 = b + ((k + 1) % 4), t0 = a0 + 4, t1 = a1 + 4; idx.push(a0, a1, t1, a0, t1, t0, a0, t1, a1, a0, t0, t1); }
    boxes++;
  }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx), boxes };
}
function buildNav(cx, cz) {
  if (!NAV.ready) return false;
  const t0 = performance.now(), half = NAV.size / 2, g = navGeometry(cx, cz, half);
  const cfg = { cs: 0.4, ch: 0.25, walkableSlopeAngle: 48, walkableHeight: 7, walkableClimb: 2, walkableRadius: 2, maxEdgeLen: 24, maxSimplificationError: 1.3, minRegionArea: 6, mergeRegionArea: 20, maxVertsPerPoly: 6, detailSampleDist: 6, detailSampleMaxError: 1 };
  let res; try { res = NAV.G.generateSoloNavMesh(g.pos, g.idx, cfg); } catch (e) { console.warn('navmesh build failed', e && e.message); return false; }
  if (!res || !res.success) { console.warn('navmesh build failed', res && res.error); return false; }
  if (NAV.query) NAV.query.destroy(); if (NAV.mesh) NAV.mesh.destroy();
  NAV.mesh = res.navMesh; NAV.query = new NAV.R.NavMeshQuery(NAV.mesh); NAV.cx = cx; NAV.cz = cz; NAV.builds++; NAV.boxes = g.boxes;
  NAV.ms = Math.round(performance.now() - t0);
  try { let n = 0; const tiles = NAV.mesh.getMaxTiles(); for (let i = 0; i < tiles; i++) { const t = NAV.mesh.getTile(i), h = t && t.header(); if (h) n += h.polyCount(); } NAV.polys = n; } catch { NAV.polys = -1; }
  for (const e of ENEMIES) e.nav = null;
  return true;
}
// steer: return the heading along the navmesh path to the target, or `want` unchanged when there is no usable path
const _nv0 = { x: 0, y: 0, z: 0 }, _nv1 = { x: 0, y: 0, z: 0 }, NAV_EXT = { x: 2.5, y: 6, z: 2.5 };
function navSteer(e, target, want, dt) {
  if (!NAV.query) return want;
  const half = NAV.size / 2 - 3; if (Math.abs(e.pos.x - NAV.cx) > half || Math.abs(e.pos.z - NAV.cz) > half || Math.abs(target.x - NAV.cx) > half || Math.abs(target.z - NAV.cz) > half) return want;
  const d = Math.hypot(target.x - e.pos.x, target.z - e.pos.z); if (d < 2.2) return want;
  let n = e.nav; if (!n) n = e.nav = { t: rand() * 0.3, path: null, i: 1 };
  n.t -= dt || 0.016;
  if (n.t <= 0 || !n.path) {
    n.t = 0.35 + rand() * 0.15;
    _nv0.x = e.pos.x; _nv0.y = e.pos.y + 0.2; _nv0.z = e.pos.z; _nv1.x = target.x; _nv1.y = target.y + 0.2; _nv1.z = target.z;
    let r; try { r = NAV.query.computePath(_nv0, _nv1, { halfExtents: NAV_EXT }); } catch (x) { r = null; NAV.err = x && x.message; }
    if (r && !r.success) NAV.fails = (NAV.fails || 0) + 1; else if (r) NAV.paths = (NAV.paths || 0) + 1;
    n.path = r && r.success && r.path && r.path.length >= 2 ? r.path : null; n.i = 1;
  }
  if (!n.path) return want;
  while (n.i < n.path.length - 1 && Math.hypot(n.path[n.i].x - e.pos.x, n.path[n.i].z - e.pos.z) < 0.9) n.i++;
  const p = n.path[n.i]; if (n.i < n.path.length - 1) NAV.used++;
  return Math.atan2(p.x - e.pos.x, p.z - e.pos.z);
}
// keep a navmesh around the player while anything is hunting them; rebuild soon after the world changes
function updateNav(dt) {
  if (!NAV.ready) return;
  NAV.buildT -= dt;
  if (NAV.dirtyT > 0) { NAV.dirtyT -= dt; if (NAV.dirtyT <= 0) { NAV.dirtyT = -1; NAV.cx = 1e9; } }
  const far = Math.abs(player.pos.x - NAV.cx) > 38 || Math.abs(player.pos.z - NAV.cz) > 38;
  if (!far || NAV.buildT > 0) return;
  let hunted = !NAV.mesh; for (const e of ENEMIES) if (!e.dead && e.active && e.aggro) { hunted = true; break; }
  if (!hunted) return;
  NAV.buildT = 1.5; buildNav(Math.round(player.pos.x / 4) * 4, Math.round(player.pos.z / 4) * 4);
}
const _disableCollNav = disableCollider;
disableCollider = function (c) { _disableCollNav(c); if (NAV.mesh) NAV.dirtyT = NAV.dirtyT > 0 ? NAV.dirtyT : 0.8; };
const _updDestructNav = updateDestruct;
updateDestruct = function (dt) { _updDestructNav(dt); updateNav(dt); };
loadNav();
setTimeout(() => { if (window.__game) window.__game._nav = () => ({ NAV, buildNav, navSteer, navGeometry }); }, 0);
