// Breakable brick, crystal, glass and crates. Brick walls use Daedala's bond solver on this game's Rapier world.
// Glass and crystal use Daedala Voronoi cells, held until a hit, then thrown as shards. Shatterlab's material split
// (brick stays bonded, glass and crystal break into shards) is the pattern; the WebGPU solvers are not used.
const CWFRAC = { walls: [], panes: [], crates: [], bits: [], cols: new Map(), cap: 72 };
const FRAC_BRICK = [0.34, 0.16, 0.11], FRAC_JOINT = 0.018;
function cwFracClear() {
  for (const w of CWFRAC.walls) { for (const p of w.pieces) { if (p.m) scene.remove(p.m); if (p.b) RW.removeRigidBody(p.b); } if (w.net && w.net.ground) RW.removeRigidBody(w.net.ground); }
  for (const p of CWFRAC.panes) { if (p.m) scene.remove(p.m); if (p.col) RW.removeCollider(p.col, false); if (p.body) RW.removeRigidBody(p.body); }
  for (const c of CWFRAC.crates) { if (c.m) scene.remove(c.m); if (c.b) RW.removeRigidBody(c.b); }
  for (const b of CWFRAC.bits) { if (b.m) scene.remove(b.m); if (b.b) RW.removeRigidBody(b.b); }
  CWFRAC.walls.length = 0; CWFRAC.panes.length = 0; CWFRAC.crates.length = 0; CWFRAC.bits.length = 0; CWFRAC.cols.clear();
}
function cwFracBit(m, b, life = 14) { CWFRAC.bits.push({ m, b, age: 0, life }); scene.add(m); }
function cwFracCap() {
  while (CWFRAC.bits.length > CWFRAC.cap) { const b = CWFRAC.bits.shift(); scene.remove(b.m); if (b.b) RW.removeRigidBody(b.b); }
}
function cwFracWall(x, y, z, bricks = 6, courses = 7) {
  const wall = brickWall({ origin: [x, y, z], bricks, courses, split: 1, brick: FRAC_BRICK, joint: FRAC_JOINT, seed: 4 + bricks, footing: true });
  const pieces = wall.pieces.map((p, i) => {
    const [mn, mx] = p.brickBox, hx = (mx[0] - mn[0]) * .48, hy = (mx[1] - mn[1]) * .48, hz = (mx[2] - mn[2]) * .48;
    const b = RW.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(p.c[0], p.c[1], p.c[2]));
    const col = RW.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setDensity(1624).setFriction(.85), b);
    const m = new THREE.Mesh(new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2), new THREE.MeshStandardMaterial({ color: i % 3 ? 0x8a4a38 : 0x7a4032, roughness: .86 }));
    m.position.set(p.c[0], p.c[1], p.c[2]); m.castShadow = true; scene.add(m);
    const piece = { b, col, m, c: p.c, wall: null }; CWFRAC.cols.set(col.handle, piece); return piece;
  });
  const net = createBondNetwork(RAPIER, RW, { bodyOf: k => pieces[k].b, colliderOf: k => pieces[k].col, list: wall.bonds, soften: 80000, damping: .5 });
  const W0 = { pieces, net, bonds0: net.alive }; pieces.forEach(p => p.wall = W0); CWFRAC.walls.push(W0); return W0;
}
function cwFracPane(x, y, z, w, h, kind) {
  const body = RW.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z));
  const col = RW.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, .04).setFriction(.2), body);
  const mat = new THREE.MeshStandardMaterial({ color: kind === 'crystal' ? 0x7ad7ff : 0xb9e7ff, transparent: true, opacity: kind === 'crystal' ? .55 : .32, roughness: .12, metalness: .05 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .06), mat); m.position.set(x, y, z); scene.add(m);
  const pane = { body, col, m, x, y, z, w, h, kind, hp: kind === 'crystal' ? 2 : 1, cracks: 0 }; CWFRAC.cols.set(col.handle, pane); CWFRAC.panes.push(pane); return pane;
}
function cwFracCrate(x, y, z) {
  const b = RW.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setAngularDamping(.5));
  const col = RW.createCollider(RAPIER.ColliderDesc.cuboid(.38, .38, .38).setDensity(420).setFriction(.7), b);
  const m = new THREE.Mesh(new THREE.BoxGeometry(.76, .76, .76), new THREE.MeshStandardMaterial({ color: 0x8a6232, roughness: .8 }));
  m.position.set(x, y, z); scene.add(m); const crate = { b, col, m, hp: 2 }; CWFRAC.cols.set(col.handle, crate); CWFRAC.crates.push(crate); return crate;
}
function cwFracShatter(pane, dir) {
  if (pane.gone) return; pane.gone = 1; scene.remove(pane.m); RW.removeCollider(pane.col, false); RW.removeRigidBody(pane.body); CWFRAC.cols.delete(pane.col.handle);
  const seeds = [], R = bondSeeded(9 + pane.x * 10); for (let i = 0; i < 10; i++) seeds.push([pane.x + (R() - .5) * pane.w * .8, pane.y + (R() - .5) * pane.h * .8, pane.z]);
  const cells = voronoiCells([pane.x - pane.w / 2, pane.y - pane.h / 2, pane.z - .03], [pane.x + pane.w / 2, pane.y + pane.h / 2, pane.z + .03], seeds);
  for (const cell of cells) {
    const geo = new THREE.BoxGeometry(.16 + R() * .12, .14 + R() * .16, .03);
    const m = new THREE.Mesh(geo, pane.m.material);
    const b = RW.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(cell.c[0], cell.c[1], cell.c[2]).setLinvel((dir?.x || 0) * 3 + (R() - .5) * 2, 1 + R() * 2, (dir?.z || 0) * 3 + (R() - .5) * 2).setAngvel({ x: R() * 6, y: R() * 6, z: R() * 6 }));
    RW.createCollider(RAPIER.ColliderDesc.cuboid(.08, .08, .02).setDensity(900), b); m.position.set(cell.c[0], cell.c[1], cell.c[2]); cwFracBit(m, b, 10);
  }
  cwFracCap(); sabSnd('clash', { v: .7, r: 1.25 }); snd('crack', { p: V3(pane.x, pane.y, pane.z), v: .8 });
}
function cwFracBreakCrate(c, dir) {
  if (c.gone) return; c.gone = 1; const t = c.b.translation(); scene.remove(c.m); RW.removeRigidBody(c.b); CWFRAC.cols.delete(c.col.handle);
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(.7, .08, .34), c.m.material);
    const b = RW.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(t.x + (i % 3 - 1) * .12, t.y, t.z).setLinvel((dir?.x || 0) * 2 + (Math.random() - .5) * 3, 2 + Math.random() * 2, (dir?.z || 0) * 2));
    RW.createCollider(RAPIER.ColliderDesc.cuboid(.35, .04, .17).setDensity(300), b); cwFracBit(m, b, 12);
  }
  cwFracCap(); snd('crack', { p: V3(t.x, t.y, t.z), v: .7 });
}
function cwFracSnap(piece, radius, power) {
  const wall = piece.wall; if (!wall) return 0; let n = 0;
  for (const B of wall.net.list) {
    if (!B.alive) continue; const a = B.a >= 0 ? wall.pieces[B.a] : null, b = B.b >= 0 ? wall.pieces[B.b] : null, p = a || b; if (!p) continue;
    const t = p.b.translation(), d = hypot(t.x - piece.b.translation().x, t.y - piece.b.translation().y, t.z - piece.b.translation().z);
    if (d < radius && (power > 18 || d < radius * .55)) { B.alive = false; n++; }
  }
  return n;
}
function cwFracRelease(wall) {
  const keep = new Set(), q = [];
  wall.net.list.forEach(B => { if (B.alive && B.a < 0 && B.b >= 0) { keep.add(B.b); q.push(B.b); } });
  while (q.length) { const i = q.pop(); for (const B of wall.net.list) { if (!B.alive) continue; const o = B.a === i ? B.b : B.b === i ? B.a : -2; if (o >= 0 && !keep.has(o)) { keep.add(o); q.push(o); } } }
  wall.pieces.forEach((p, i) => { if (!p.b || keep.has(i) || p.b.isDynamic()) return; p.b.setBodyType(RAPIER.RigidBodyType.Dynamic, true); p.b.setLinvel({ x: (Math.random() - .5) * 1.4, y: 1.2, z: 1.6 + Math.random() }, true); });
}
function cwFracHit(p, r, power, dir, o = {}) {
  if (!p || !RW) return 0; let n = 0; const D = dir || V3();
  for (const wall of CWFRAC.walls) for (const piece of wall.pieces) {
    if (!piece.b) continue; const t = piece.b.translation(), d = hypot(t.x - p.x, t.y - p.y, t.z - p.z); if (d > r + .3) continue;
    if (power > 8) n += cwFracSnap(piece, o.heavy || power > 40 ? r * 1.3 : r * .7, power);
  }
  for (const wall of CWFRAC.walls) cwFracRelease(wall);
  for (const wall of CWFRAC.walls) for (const piece of wall.pieces) {
    if (!piece.b || !piece.b.isDynamic()) continue; const t = piece.b.translation(), d = hypot(t.x - p.x, t.y - p.y, t.z - p.z); if (d > r + .4) continue;
    const k = (o.heavy ? 7 : 3.2) * (1 - d / (r + .4)); piece.b.applyImpulse({ x: D.x * k, y: Math.abs(D.y) * k + 1.2, z: D.z * k }, true);
  }
  for (const pane of CWFRAC.panes) if (!pane.gone && hypot(pane.x - p.x, pane.y - p.y, pane.z - p.z) < r + .6) { pane.cracks++; pane.hp -= power > 20 ? 2 : 1; pane.m.material.opacity = Math.max(.12, pane.m.material.opacity - .08); if (pane.hp <= 0 || o.heavy) cwFracShatter(pane, D); else snd('crack', { p, v: .45, r: 1.4 }); n++; }
  for (const c of CWFRAC.crates) if (!c.gone) { const t = c.b.translation(); if (hypot(t.x - p.x, t.y - p.y, t.z - p.z) < r + .5) { c.hp -= o.heavy || power > 24 ? 2 : 1; c.b.applyImpulse({ x: D.x * 4, y: 2, z: D.z * 4 }, true); if (c.hp <= 0) cwFracBreakCrate(c, D); n++; } }
  if (n) { sabSnd(power > 30 ? 'clash' : 'block', { v: .55, r: power > 30 ? .9 : 1.15 }); G.shake = Math.max(G.shake, .12); }
  return n;
}
function cwFracYank(p) {
  let best = null, bd = 2.4; for (const wall of CWFRAC.walls) for (const piece of wall.pieces) { if (!piece.b) continue; const t = piece.b.translation(), d = hypot(t.x - p.x, t.y - p.y, t.z - p.z); if (d < bd) { bd = d; best = piece; } }
  if (!best) return null; cwFracSnap(best, .55, 80); cwFracRelease(best.wall); best.b.wakeUp(); best.b.applyImpulse({ x: (me.pos.x - best.b.translation().x) * 2, y: 3, z: (me.pos.z - best.b.translation().z) * 2 }, true); sabSnd('swing', { v: .5, r: 1.1 }); return best;
}
function cwFracApply(dt) { for (const w of CWFRAC.walls) { if (!w.pieces.some(p => p.b && p.b.isDynamic())) continue; const h = Math.min(dt, 1 / 30) / 4; for (let i = 0; i < 4; i++) w.net.apply(h); cwFracRelease(w); } }
function cwFracSync(dt) {
  for (const wall of CWFRAC.walls) for (const p of wall.pieces) { if (!p.b) continue; const t = p.b.translation(), q = p.b.rotation(); p.m.position.set(t.x, t.y, t.z); p.m.quaternion.set(q.x, q.y, q.z, q.w); }
  for (const c of CWFRAC.crates) if (!c.gone) { const t = c.b.translation(), q = c.b.rotation(); c.m.position.set(t.x, t.y, t.z); c.m.quaternion.set(q.x, q.y, q.z, q.w); }
  for (let i = CWFRAC.bits.length - 1; i >= 0; i--) { const b = CWFRAC.bits[i]; b.age += dt; const t = b.b.translation(), q = b.b.rotation(); b.m.position.set(t.x, t.y, t.z); b.m.quaternion.set(q.x, q.y, q.z, q.w); if (b.age > b.life || t.y < -40) { scene.remove(b.m); RW.removeRigidBody(b.b); CWFRAC.bits.splice(i, 1); } }
}
function cwFracOf(col) { return col && CWFRAC.cols.get(col.handle); }
function cwFracPlace() {
  if (!RW) return; cwFracClear();
  const ox = W ? W.ox : 0, id = W ? W.id : -1;
  if (id < 0) { cwFracWall(2.4, H(2.4, -24), -24, 6, 7); cwFracPane(-3.2, H(-3.2, -22) + 1.15, -22, 1.8, 2.1, 'crystal'); cwFracCrate(1.2, H(1.2, -26) + .4, -26); }
  else if (id === 2) { cwFracPane(ox - 4.6, 1.2, 8, 1.6, 2.2, 'glass'); cwFracPane(ox + 4.6, 1.2, 22, 1.6, 2.2, 'glass'); cwFracPane(ox - 4.6, 1.2, 40, 1.6, 2.2, 'glass'); }
  else if (id === 4) { cwFracWall(ox + 3.2, 0, -48, 6, 7); cwFracPane(ox - 3.4, 1.15, -44, 1.7, 2.1, 'crystal'); cwFracCrate(ox - 2, .4, -52); cwFracCrate(ox - 1.1, .4, -52); }
  else if (id === 5) { cwFracWall(ox + 2.6, 0, -54, 6, 7); cwFracCrate(ox - 2.2, .4, -56); cwFracCrate(ox + 1.4, .4, -50); }
}
function cwFracBreakTest() { const w = CWFRAC.walls[0]; if (!w) return 0; const p = w.pieces[Math.floor(w.pieces.length / 2)]; const t = p.b.translation(); return cwFracHit(V3(t.x, t.y, t.z), 1.4, 80, V3(0, .2, 1), { heavy: 1 }); }
