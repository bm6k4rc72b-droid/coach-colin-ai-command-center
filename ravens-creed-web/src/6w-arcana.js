// ===== Arcana: a spellbook of eight elemental spells cast from a classic blue command window, free aiming at the
// crosshair, and destruction everywhere a shot lands. Ranged spells, gunblade rounds and a thrown weapon (I) all fly
// along the crosshair: they blast holes and scorch into walls, crater the ground and, once a building has taken
// enough, bring the whole thing down in a storm of masonry and dust. 5 opens Magic, 6 recasts the last spell. =====
const ARC = { last: 'ember', menu: false, sel: 0, proj: [], fx: [], tornado: null, quake: null, meteors: [], ward: 0, regen: 0, thrown: null, wdmg: new Map(), collapsed: 0, cands: null, candT: 0 };
const SPELLS = [
  { id: 'ember', name: 'Eldr', el: 'Fire', cost: 18, rgb: [2.6, 1.1, 0.25], desc: 'A hissing fireball that bursts in a ring of flame, setting foes and timber alight.' },
  { id: 'rime', name: 'Hrím', el: 'Ice', cost: 16, rgb: [0.6, 1.4, 2.4], desc: 'Three lances of winter ice. Each one bites, chills and slows.' },
  { id: 'storm', name: 'Þruma', el: 'Thunder', cost: 40, rgb: [1.4, 1.6, 2.6], desc: 'Thor\'s Judgment: a storm-wheel overhead and bolt after bolt on the marked ground.' },
  { id: 'gale', name: 'Hvirfill', el: 'Wind', cost: 24, rgb: [1.2, 2.0, 1.5], desc: 'A howling whirlwind that drags foes in, lifts them high and drops them hard.' },
  { id: 'quake', name: 'Jarðskjálfti', el: 'Earth', cost: 30, rgb: [1.6, 1.1, 0.6], desc: 'The ground splits in a running fault line, hurling foes and craters skyward.' },
  { id: 'starfall', name: 'Stjörnuhrap', el: 'Star', cost: 70, rgb: [2.4, 1.6, 2.6], desc: 'Burning stars fall from a torn sky. Little that stands under them stays standing.' },
  { id: 'mend', name: 'Líkn', el: 'Life', cost: 22, rgb: [0.8, 2.4, 1.0], desc: 'Green light knits your wounds closed and keeps knitting them a while.' },
  { id: 'ward', name: 'Skjaldborg', el: 'Ward', cost: 20, rgb: [1.8, 1.7, 0.8], desc: 'A shield-wall of runes. Blows land at half weight for twelve heartbeats.' },
];
const spellDef = (id) => SPELLS.find((s) => s.id === id);

// ---------------------------------------------------------------- aiming
const _arcRay = new THREE.Vector3(), _arcO = new THREE.Vector3();
function aimRay() { camera.getWorldDirection(_arcRay); _arcO.copy(camera.position); return { o: _arcO.clone(), d: _arcRay.clone() }; }
// march the crosshair ray through the world: foes near the ray, collider boxes (buildings, walls, props) and the ground
function probeWorld(o, d, maxD = 90, skip = 0) {
  const p = new THREE.Vector3(); let foe = null, fd = 1e9;
  for (const e of ENEMIES) {
    if (e.dead || !e.active) continue; const c = _v.set(e.pos.x, (e.visY ?? e.pos.y) + e.T.height * 0.55, e.pos.z), t = c.clone().sub(o).dot(d); if (t < skip || t > maxD) continue;
    const miss = c.clone().sub(o).addScaledVector(d, -t).length(); if (miss < Math.max(0.9, e.T.height * 0.4) + t * 0.012 && t < fd) { fd = t; foe = e; }
  }
  for (let t = skip; t < Math.min(maxD, fd); t += 0.3) {
    p.copy(o).addScaledVector(d, t);
    const th = terrainH(p.x, p.z); if (p.y < th) return { p: p.clone().setY(th), kind: 'ground', n: new THREE.Vector3(0, 1, 0), t };
    for (const c of cellAt(p.x, p.z)) if (c.on && p.y >= c.y0 && p.y <= c.y1 && insideXZ(c, p.x, p.z, 0)) {
      const big = c.hx > 40 || c.hz > 40, top = c.y1 - p.y < 0.45;
      if (big || (top && c.y1 - c.y0 < 0.8)) return { p: p.clone().setY(c.y1), kind: 'ground', n: new THREE.Vector3(0, 1, 0), t, c };
      return { p: p.clone(), kind: 'wall', n: boxNormal(c, p), t, c };
    }
  }
  if (foe) return { p: new THREE.Vector3(foe.pos.x, (foe.visY ?? foe.pos.y) + foe.T.height * 0.55, foe.pos.z), kind: 'foe', e: foe, t: fd };
  return { p: p.copy(o).addScaledVector(d, maxD), kind: 'air', t: maxD };
}
function boxNormal(c, p) {
  const dx = p.x - c.cx, dz = p.z - c.cz, lx = dx * c.cos + dz * c.sin, lz = -dx * c.sin + dz * c.cos, ax = c.hx - Math.abs(lx), az = c.hz - Math.abs(lz), ay = c.y1 - p.y;
  if (ay < ax && ay < az) return new THREE.Vector3(0, 1, 0);
  const n = ax < az ? new THREE.Vector3(Math.sign(lx), 0, 0) : new THREE.Vector3(0, 0, Math.sign(lz));
  return new THREE.Vector3(n.x * c.cos - n.z * c.sin, 0, n.x * c.sin + n.z * c.cos);
}
function aimTarget(maxD = 90) {
  const L = COMBAT.lock && !COMBAT.lock.dead && COMBAT.lock.active ? COMBAT.lock : null;
  if (L) return { p: new THREE.Vector3(L.pos.x, (L.visY ?? L.pos.y) + L.T.height * 0.55, L.pos.z), kind: 'foe', e: L };
  const { o, d } = aimRay(), skip = camera.position.distanceTo(player.pos) + 0.8;
  return probeWorld(o, d, maxD, skip);
}

// ---------------------------------------------------------------- destruction of the world itself
function arcCandidates() {
  if (ARC.cands && COMBAT.now - ARC.candT < 4) return ARC.cands;
  const use = new Map(), list = [];
  scene.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.attributes.position) use.set(o.geometry, (use.get(o.geometry) || 0) + 1); });
  scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o === (TER && TER.mesh)) return;
    const g = o.geometry; if (!g || !g.attributes.position || use.get(g) > 1) return;
    const top = o.parent === scene, near = o.parent && o.parent.parent === scene && g.attributes.position.count >= 1500 && !o.parent.isBone; if (!top && !near) return;
    if (o === ARC.wardMesh) return;
    if (!g.boundingBox) g.computeBoundingBox(); list.push(o);
  });
  ARC.cands = list; ARC.candT = COMBAT.now; return list;
}
const _arcM = new THREE.Matrix4(), _arcBB = new THREE.Box3();
// fold away every vertex inside the building's box (and up to its roof), so the building is really gone
function eraseBox(c, roof) {
  const y0 = c.y0 - 0.05, y1 = c.y1 + roof, ex = c.hx + 0.25, ez = c.hz + 0.25, R = Math.hypot(ex, ez);
  _arcBB.min.set(c.cx - R, y0, c.cz - R); _arcBB.max.set(c.cx + R, y1, c.cz + R);
  let n = 0;
  for (const o of arcCandidates()) {
    o.updateMatrixWorld(); const bb = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); if (!bb.intersectsBox(_arcBB)) continue;
    const P = o.geometry.attributes.position, ident = o.matrixWorld.equals(_arcM.identity()), M = o.matrixWorld; let hit = false;
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i); if (!ident) _v.applyMatrix4(M);
      if (_v.y < y0 || _v.y > y1) continue; const dx = _v.x - c.cx, dz = _v.z - c.cz, lx = dx * c.cos + dz * c.sin, lz = -dx * c.sin + dz * c.cos;
      if (Math.abs(lx) > ex || Math.abs(lz) > ez) continue;
      P.setXYZ(i, NaN, NaN, NaN); hit = true; n++;
    }
    if (hit) { P.needsUpdate = true; }
  }
  return n;
}
function arcScorch(p, n, r) {
  if (!ARC.scorchTex) { const cv = makeCanvas(128), g = cv.getContext('2d'); const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62); grd.addColorStop(0, 'rgba(6,4,3,0.98)'); grd.addColorStop(0.45, 'rgba(18,12,8,0.75)'); grd.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = grd; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 26; i++) { g.strokeStyle = 'rgba(8,6,4,0.6)'; g.lineWidth = 1 + rand() * 2; g.beginPath(); g.moveTo(64, 64); const a = rand() * TAU, l = 30 + rand() * 32; g.lineTo(64 + Math.cos(a) * l, 64 + Math.sin(a) * l); g.stroke(); } ARC.scorchTex = toTex(cv, true, false); }
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshBasicMaterial({ map: ARC.scorchTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  m.position.copy(p).addScaledVector(n, 0.04); m.lookAt(p.clone().add(n)); m.rotateZ(rand() * TAU); scene.add(m); ARC.fx.push({ o: m, t: 0, life: 90, decal: true });
  // keep the ground from filling with decals: past 80, the oldest start fading out
  let cnt = 0; for (const f of ARC.fx) if (f.decal) cnt++; if (cnt > 80) for (const f of ARC.fx) if (f.decal && f.t < f.life * 0.86) { f.t = f.life * 0.86; if (--cnt <= 80) break; }
}
function masonry(p, n, count, size, sp, poolName = 'stone') {
  for (let i = 0; i < count; i++) {
    const s = rr(size * 0.4, size), c = chunk(null, i % 3 ? poolName : 'rock', p.x + rr(-0.4, 0.4), p.y + rr(-0.4, 0.4), p.z + rr(-0.4, 0.4), s, s * rr(0.5, 1), s * rr(0.6, 1.1), rand() * 6); if (!c) break;
    launchChunk(c, n.x * sp * rr(0.4, 1) + rr(-3, 3), Math.abs(n.y) * sp * 0.6 + rr(2, 7), n.z * sp * rr(0.4, 1) + rr(-3, 3), rr(-9, 9), rr(-9, 9), rr(-9, 9));
  }
}
function collapseBuilding(c, p) {
  if (c.collapsed) return; c.collapsed = true; ARC.collapsed++;
  const h = c.y1 - c.y0, roof = Math.min(9, Math.max(3, Math.max(c.hx, c.hz) * 0.9));
  const group = COLL.filter((o) => o.on && Math.hypot(o.cx - c.cx, o.cz - c.cz) < Math.max(c.hx, c.hz) * 0.9 && Math.abs(o.y0 - c.y0) < 2 && o.hx < 40 && o.hz < 40);
  for (const o of group) { disableCollider(o); o.collapsed = true; }
  eraseBox(c, roof); for (const o of group) if (o !== c) eraseBox(o, roof);
  const mid = new THREE.Vector3(c.cx, c.y0 + h * 0.5, c.cz), n = Math.round(clamp(c.hx * c.hz * 1.6 + h * 2, 24, 90));
  for (let i = 0; i < n; i++) {
    const lx = rr(-c.hx, c.hx), lz = rr(-c.hz, c.hz), x = c.cx + lx * c.cos - lz * c.sin, z = c.cz + lx * c.sin + lz * c.cos, y = c.y0 + rr(0.3, h + roof * 0.5), s = rr(0.35, 1.25);
    const ch = chunk(null, i % 4 ? 'stone' : i % 8 ? 'dark' : 'rock', x, y, z, s, s * rr(0.4, 0.9), s * rr(0.6, 1.2), rand() * 6); if (!ch) break;
    const ox = x - p.x, oz = z - p.z, ol = Math.hypot(ox, oz) || 1; launchChunk(ch, ox / ol * rr(1, 6), rr(-1, 5), oz / ol * rr(1, 6), rr(-5, 5), rr(-5, 5), rr(-5, 5));
  }
  for (let i = 0; i < 6; i++) dustBurst(new THREE.Vector3(c.cx + rr(-c.hx, c.hx), c.y0 + rr(0.5, h), c.cz + rr(-c.hz, c.hz)), 30, [0.46, 0.43, 0.4]);
  arcScorch(new THREE.Vector3(c.cx, groundAt(c.cx, c.cz, c.y0 + 0.3) + 0.02, c.cz), new THREE.Vector3(0, 1, 0), Math.max(c.hx, c.hz) * 1.3);
  if (PHYS.ready) rebuildTilesNear(c.cx, c.cz, Math.max(c.hx, c.hz) + 4);
  shake(0.7); sfx('collapse'); impactKick && impactKick(0.6);
  floatText(mid.clone().setY(c.y1 + 1), 'Destroyed', 'crit');
  for (const e of ENEMIES) if (!e.dead && e.active && Math.hypot(e.pos.x - c.cx, e.pos.z - c.cz) < Math.max(c.hx, c.hz) + 2) e.hurt(60, 0, 0, 0, false, true);
}
// blast the world at a point: props break, walls take damage (and fall), the ground craters
function worldBlast(hit, radius, dmg, opt = {}) {
  const p = hit.p; destructDamage(p, radius + 0.5, dmg, opt.force || 9);
  if (hit.kind === 'wall' && hit.c) {
    const c = hit.c; if (c.collapsed) return; const hp = 70 + c.hx * c.hz * 5 + (c.y1 - c.y0) * 6, sm = c.hx < 1.2 && c.hz < 1.2;
    c.dmg = (c.dmg || 0) + dmg; masonry(p, hit.n, Math.round(4 + dmg / 12), 0.35, 6 + dmg * 0.06); dustBurst(p, 10 + dmg / 6, [0.45, 0.42, 0.38]); arcScorch(p, hit.n, clamp(radius * 0.45, 0.5, 2.2)); sfx(dmg > 50 ? 'explode' : 'stoneHit');
    if (c.dmg >= (sm ? hp * 0.4 : hp) && !opt.noCollapse) collapseBuilding(c, p);
  } else if (hit.kind === 'ground') {
    if (radius >= 1.4 && !opt.noCrater) { if (TER && Math.abs(p.y - terrainH(p.x, p.z)) < 0.6 && realmAt(p.x, p.z) == null) crater(p.x, p.z, Math.min(4, radius * 0.75), Math.min(1.6, radius * 0.35)); else { arcScorch(p, hit.n, radius * 0.8); masonry(p, hit.n, 8, 0.3, 8, 'rock'); dustBurst(p, 20, [0.4, 0.36, 0.32]); } }
    else { dustBurst(p, 6, [0.42, 0.38, 0.33]); arcScorch(p, hit.n, 0.6); }
  }
  // nearby walls take splash from big blasts
  if (radius > 2.5) for (const c of cellAt(p.x, p.z)) if (c.on && !c.collapsed && c !== hit.c && c.hx < 40 && c.hz < 40 && insideXZ(c, p.x, p.z, radius * 0.6) && p.y < c.y1 + 2) { c.dmg = (c.dmg || 0) + dmg * 0.5; if (c.dmg > 70 + c.hx * c.hz * 5 + (c.y1 - c.y0) * 6) collapseBuilding(c, p); }
}
function foeBlast(p, radius, dmg, opt = {}) {
  let n = 0;
  for (const e of ENEMIES) {
    if (e.dead || !e.active) continue; const dx = e.pos.x - p.x, dz = e.pos.z - p.z, d = Math.hypot(dx, dz); if (d > radius + 0.5 || Math.abs(e.pos.y - p.y) > radius + 2.5) continue;
    const k = clamp(1 - d / (radius + 0.5) * 0.5, 0.5, 1); e.hurt(Math.round(dmg * k * (1 + 0.05 * (COMBAT.level - 1))), dx / (d || 1), dz / (d || 1), opt.push ?? 2, false, true); n++;
    if (opt.burn && !e.dead) { e.bleed = Math.max(e.bleed || 0, 3); e.bleedDps = Math.max(e.bleedDps || 0, 8); }
    if (opt.chill && !e.dead) e.chill = Math.max(e.chill || 0, opt.chill);
    if (opt.launch && !e.dead && typeof launchBody === 'function') launchBody(e, dx / (d || 1), dz / (d || 1), opt.launch);
  }
  return n;
}

// ---------------------------------------------------------------- projectiles
function glowSprite(rgb, s) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: new THREE.Color(...rgb), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); m.scale.setScalar(s); scene.add(m); return m; }
function launchProjectile(o) {
  const g = new THREE.Group(); g.position.copy(o.from); scene.add(g);
  if (o.kind === 'ember') { g.add(new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.6, 0.5), toneMapped: false }))); }
  if (o.kind === 'rime') { const m = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.5, 6), new THREE.MeshStandardMaterial({ color: 0xbfe8ff, emissive: 0x3a90d0, emissiveIntensity: 1.6, metalness: 0.2, roughness: 0.1, transparent: true, opacity: 0.9 })); m.rotation.x = Math.PI / 2; g.add(m); }
  if (o.kind === 'round') { g.add(new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(...o.rgb), toneMapped: false }))); }
  const halo = glowSprite(o.rgb, o.kind === 'ember' ? 2.4 : 1.2); g.add(halo); halo.position.set(0, 0, 0);
  const P = { ...o, g, t: 0, pos: o.from.clone(), vel: o.dir.clone().multiplyScalar(o.speed), trailT: 0 };
  g.lookAt(P.pos.clone().add(P.vel)); ARC.proj.push(P); return P;
}
function updateProjectiles(dt) {
  for (let i = ARC.proj.length - 1; i >= 0; i--) {
    const P = ARC.proj[i]; P.t += dt;
    if (P.homing && !P.homing.dead && P.homing.active) { const tg = _v.set(P.homing.pos.x, (P.homing.visY ?? P.homing.pos.y) + P.homing.T.height * 0.55, P.homing.pos.z).clone().sub(P.pos).normalize().multiplyScalar(P.speed); P.vel.lerp(tg, Math.min(1, dt * 5)); }
    if (P.gravity) P.vel.y -= P.gravity * dt;
    const step = P.vel.length() * dt, d = P.vel.clone().normalize(), hit = probeWorld(P.pos, d, step + 0.05, 0);
    P.trailT -= dt; if (P.trailT <= 0) { P.trailT = 0.02; PFX.spark.emit(P.pos.x, P.pos.y, P.pos.z, rr(-1, 1), rr(-0.5, 1.5), rr(-1, 1), P.rgb[0] * 0.7, P.rgb[1] * 0.7, P.rgb[2] * 0.7, rr(0.25, 0.5)); }
    if (hit.kind !== 'air' || P.t > (P.life || 3.5)) { scene.remove(P.g); ARC.proj.splice(i, 1); if (hit.kind === 'air') hit.p = P.pos.clone(); P.onHit(hit); continue; }
    P.pos.addScaledVector(P.vel, dt); P.g.position.copy(P.pos); P.g.lookAt(P.pos.clone().add(P.vel));
  }
}
function arcBoom(p, rgb, r) { sparks(p, 50, rgb); dustBurst(p, 14, [rgb[0] * 0.25, rgb[1] * 0.2, rgb[2] * 0.2]); const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 1, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(...rgb), transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); ring.rotation.x = -Math.PI / 2; ring.position.copy(p).add(_v.set(0, 0.15, 0)); scene.add(ring); ARC.fx.push({ o: ring, t: 0, life: 0.6, ring: r }); const fl = glowSprite(rgb, r * 3.4); fl.position.copy(p); ARC.fx.push({ o: fl, t: 0, life: 0.45, flash: true }); const L = new THREE.PointLight(new THREE.Color(...rgb).multiplyScalar(0.5), 60, r * 6, 1.6); L.position.copy(p).add(_v.set(0, 1, 0)); scene.add(L); ARC.fx.push({ o: L, t: 0, life: 0.5, light: 60 }); }

// ---------------------------------------------------------------- the spells
function castFrom() { const hand = new THREE.Vector3(player.pos.x + Math.sin(player.yaw) * 0.6, player.pos.y + 1.5, player.pos.z + Math.cos(player.yaw) * 0.6); return hand; }
function castPose(tg) { if (MOUNT.on) return; player.yaw = COMBAT.faceYaw = Math.atan2(tg.x - player.pos.x, tg.z - player.pos.z); COMBAT.atk = { name: 'cast', t: 0, hit: true }; player.ch.play('cast', 1.3); RUNEGLOW.t = 1.2; }
function canCast(id) { return UI_STATE.started && !COMBAT.dead && !UI_STATE.dialog && !(id === 'storm' && SPELL.cast) && !COMBAT.atk && !STANDOFF.on && player.mode !== 'sit'; }
function castSpell(id, quiet) {
  const S = spellDef(id); if (!S) return false;
  if (!canCast(id)) return false;
  if (SPELL.fp < S.cost) { floatText(player.pos.clone().add(_v.set(0, 2.3, 0)), 'Not enough FP', 'blk'); sfx('choice'); return false; }
  ARC.last = id;
  if (id === 'storm') { const tg = aimTarget(60); castStorm(tg.kind === 'air' ? null : tg.p.clone()); return true; }
  SPELL.fp -= S.cost; const tg = aimTarget(id === 'quake' ? 30 : 90);
  if (!quiet) spellBanner(S);
  if (id === 'ember') { castPose(tg.p); sfx('fireball'); launchProjectile({ kind: 'ember', from: castFrom(), dir: tg.p.clone().sub(castFrom()).normalize(), speed: 30, rgb: S.rgb, homing: tg.e, onHit: (h) => { arcBoom(h.p, S.rgb, 3.4); foeBlast(h.p, 3.4, 62, { burn: true, launch: 9 }); worldBlast(h, 3.4, 75); sfx('explode'); shake(0.45); } }); }
  if (id === 'rime') { castPose(tg.p); for (let k = 0; k < 3; k++) setTimeout(() => { const f = castFrom().add(_v.set(rr(-0.5, 0.5), rr(-0.2, 0.4), rr(-0.5, 0.5))); sfx('ice'); launchProjectile({ kind: 'rime', from: f, dir: tg.p.clone().add(_v.set(rr(-0.5, 0.5), 0, rr(-0.5, 0.5))).sub(f).normalize(), speed: 44, rgb: S.rgb, homing: tg.e, onHit: (h) => { sparks(h.p, 26, [0.8, 1.4, 2.2]); foeBlast(h.p, 1.4, 30, { chill: 3.5, push: 1 }); worldBlast(h, 1.2, 28, { noCrater: true }); iceShards(h.p); } }); }, k * 130); }
  if (id === 'gale') { castPose(tg.p); sfx('wind'); const p = tg.p.clone(); p.y = groundAt(p.x, p.z, p.y + 2); makeTornado(p); }
  if (id === 'quake') { castPose(tg.p); sfx('quake'); const d = tg.p.clone().sub(player.pos); d.y = 0; d.normalize(); ARC.quake = { o: player.pos.clone(), d, t: 0, next: 1.5 }; shake(0.5); }
  if (id === 'starfall') { castPose(tg.p); sfx('meteor'); ENV.flash = Math.max(ENV.flash, 0.4); for (let k = 0; k < 7; k++) { const a = rand() * TAU, r = k === 0 ? 0 : rr(1.5, 7), at = tg.p.clone().add(_v.set(Math.cos(a) * r, 0, Math.sin(a) * r)); at.y = groundAt(at.x, at.z, at.y + 3); setTimeout(() => dropStar(at, S), 350 + k * 330); } }
  if (id === 'mend') { sfx('heal'); const heal = Math.round(COMBAT.maxHp * 0.35); COMBAT.hp = Math.min(COMBAT.maxHp, COMBAT.hp + heal); ARC.regen = 6; floatText(player.pos.clone().add(_v.set(0, 2.4, 0)), '+' + heal, 'xp'); ringFx(player.pos, S.rgb, 3, 1.2); sparks(player.pos.clone().add(_v.set(0, 1.2, 0)), 40, S.rgb); player.ch.play('cast', 1.0); }
  if (id === 'ward') { sfx('ward'); ARC.ward = 12; showWard(true); ringFx(player.pos, S.rgb, 2.4, 0.8); player.ch.play('cast', 1.0); }
  return true;
}
function ringFx(p, rgb, r, life) { const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 1, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(...rgb), transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, p.y + 0.1, p.z); scene.add(ring); ARC.fx.push({ o: ring, t: 0, life, ring: r }); }
function iceShards(p) { for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(0.12, rr(0.6, 1.4), 5), new THREE.MeshStandardMaterial({ color: 0xcfeeff, emissive: 0x2a70b0, emissiveIntensity: 0.8, roughness: 0.1, transparent: true, opacity: 0.85 })); m.position.copy(p).add(_v.set(rr(-0.6, 0.6), 0, rr(-0.6, 0.6))); m.position.y = groundAt(m.position.x, m.position.z, p.y + 1) + 0.3; m.rotation.set(rr(-0.6, 0.6), 0, rr(-0.6, 0.6)); scene.add(m); ARC.fx.push({ o: m, t: 0, life: 4, melt: true }); } }
function dropStar(at, S) {
  const from = at.clone().add(_v.set(rr(-20, 20), 60, rr(-20, 20))), g = new THREE.Group(); g.position.copy(from); scene.add(g);
  g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 1), new THREE.MeshStandardMaterial({ color: 0x3a2a24, emissive: 0xff6a20, emissiveIntensity: 1.4, roughness: 0.8 }))); g.add(glowSprite([2.6, 1.3, 2.2], 7));
  const P = { g, from, at, t: 0, dur: 0.9 }; ARC.meteors.push(P); sfx('whoosh');
}
function makeTornado(p) {
  const g = new THREE.Group(); g.position.copy(p); scene.add(g);
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 1.1, 0.95), transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false });
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(2.6 - i * 0.2, 0.4 + i * 0.1, 11, 24, 6, true), mat.clone()); m.position.y = 5.5; m.userData.sp = 4 + i * 1.6; g.add(m); }
  ARC.tornado = { g, p: p.clone(), t: 0, tick: 0 };
}
function showWard(on) {
  if (!ARC.wardMesh) { ARC.wardMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1.25, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.2, 0.5), wireframe: true, transparent: true, opacity: 0.35, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(ARC.wardMesh); }
  ARC.wardMesh.visible = on;
}
const _heroHurtArc = heroHurt;
heroHurt = function (dmg, fx, fz) { if (ARC.ward > 0) { dmg = Math.round(dmg * 0.5); sparks(player.pos.clone().add(_v.set(0, 1.2, 0)), 10, [1.6, 1.4, 0.5]); } return _heroHurtArc(dmg, fx, fz); };

// ---------------------------------------------------------------- throw your weapon at the crosshair (I)
function throwWeapon() {
  if (ARC.thrown || !UI_STATE.started || COMBAT.dead || UI_STATE.dialog || !COMBAT.sword) return;
  if (!COMBAT.drawn) sheathe(false);
  const tg = aimTarget(45), m = COMBAT.sword.clone(true), from = castFrom(); m.position.copy(from); scene.add(m); COMBAT.sword.visible = false;
  player.yaw = COMBAT.faceYaw = Math.atan2(tg.p.x - player.pos.x, tg.p.z - player.pos.z); player.ch.play('flowB', 0.42); sfx('whoosh');
  ARC.thrown = { m, pos: from.clone(), to: tg.p.clone(), e: tg.e, hit: null, t: 0, back: false, dir: tg.p.clone().sub(from).normalize() };
}
function updateThrown(dt) {
  const T = ARC.thrown; if (!T) return; T.t += dt; T.m.rotation.x += dt * 26;
  if (!T.back) {
    const step = 34 * dt, h = probeWorld(T.pos, T.dir, step + 0.05, 0);
    if (h.kind !== 'air' || T.t > 1.4) {
      const p = h.kind === 'air' ? T.pos.clone() : h.p; sparks(p, 24, [1.6, 1.3, 0.9]); sfx('hit'); shake(0.25);
      if (h.kind !== 'air') { foeBlast(p, 1.4, 34 + 4 * (COMBAT.level - 1), { push: 2.5 }); worldBlast(h, 1.6, 40, { force: 10 }); }
      T.back = true; T.t = 0;
    } else T.pos.addScaledVector(T.dir, step);
  } else {
    const hand = castFrom(), d = hand.clone().sub(T.pos), l = d.length();
    if (l < 0.8 || T.t > 2) { scene.remove(T.m); COMBAT.sword.visible = true; ARC.thrown = null; sfx('draw'); return; }
    T.pos.addScaledVector(d.normalize(), Math.min(l, 40 * dt));
  }
  T.m.position.copy(T.pos);
}
// gunblade rounds fly to the crosshair when there is no foe to aim at, and blast whatever they hit
const _attackArc = attack;
attack = function (kind) {
  const w = weaponDef();
  if (kind === 'heavy' && w.kind === 'gunblade' && w.shot && UI_STATE.started && !COMBAT.dead && !COMBAT.atk && !STANDOFF.on && !MOUNT.on && !UI_STATE.dialog && !shotTarget() && GEAR.rounds > 0) {
    const tg = aimTarget(80); if (tg.kind !== 'air') {
      GEAR.rounds--; GEAR.roundT = 0; if (!COMBAT.drawn) sheathe(false); const from = castFrom(); player.yaw = COMBAT.faceYaw = Math.atan2(tg.p.x - player.pos.x, tg.p.z - player.pos.z);
      spawnStreak(from, tg.p, rgbCol(w.shot, 1.5), 0.28, 0.14); sfx('gunshot'); shake(0.25); arcBoom(tg.p, w.shot, 1.6); worldBlast(tg, 2, 55); foeBlast(tg.p, 1.6, 40); return;
    }
  }
  return _attackArc(kind);
};

// ---------------------------------------------------------------- per-frame
function updateArcana(dt) {
  updateProjectiles(dt); updateThrown(dt);
  if (ARC.regen > 0) { ARC.regen -= dt; COMBAT.hp = Math.min(COMBAT.maxHp, COMBAT.hp + dt * 4); }
  if (ARC.ward > 0) { ARC.ward -= dt; ARC.wardMesh.position.set(player.pos.x, player.pos.y + 1.1, player.pos.z); ARC.wardMesh.rotation.y += dt * 0.8; ARC.wardMesh.material.opacity = 0.22 + 0.12 * Math.sin(COMBAT.now * 6) * (ARC.ward < 2 ? Math.sin(COMBAT.now * 30) : 1); if (ARC.ward <= 0) showWard(false); }
  const T = ARC.tornado;
  if (T) {
    T.t += dt; T.tick -= dt; for (const m of T.g.children) m.rotation.y += m.userData.sp * dt; const fade = Math.min(1, T.t * 3) * (1 - smooth(3.6, 4.4, T.t)); for (const m of T.g.children) m.material.opacity = 0.32 * fade;
    for (const e of ENEMIES) { if (e.dead || !e.active || e.T.boss) continue; const dx = T.p.x - e.pos.x, dz = T.p.z - e.pos.z, d = Math.hypot(dx, dz); if (d < 9 && d > 0.6) { e.pos.x += dx / d * dt * 6; e.pos.z += dz / d * dt * 6; } }
    if (T.tick <= 0) { T.tick = 0.5; foeBlast(T.p, 3, 12, { push: 0.5, launch: T.t > 3 ? 10 : 0 }); destructDamage(T.p, 3, 14, 10); PFX.spark.emit(T.p.x, T.p.y + 1, T.p.z, rr(-4, 4), rr(4, 10), rr(-4, 4), 0.7, 0.9, 0.8, 1); dustBurst(T.p.clone().add(_v.set(0, 0.3, 0)), 8, [0.5, 0.48, 0.42]); }
    if (T.t > 4.4) { scene.remove(T.g); ARC.tornado = null; }
  }
  const Q = ARC.quake;
  if (Q) { Q.t += dt * 16; while (Q.next <= Q.t && Q.next < 28) { const p = Q.o.clone().addScaledVector(Q.d, Q.next); p.y = groundAt(p.x, p.z, p.y + 3); const h = probeWorld(p.clone().add(_v.set(0, 2.5, 0)), Q.d, 2.6, 0); if (h.kind === 'wall') worldBlast(h, 2.5, 60); worldBlast({ p, kind: 'ground', n: new THREE.Vector3(0, 1, 0) }, 2.2, 45); foeBlast(p, 2.6, 46, { launch: 12 }); sparks(p, 20, [1.4, 1.0, 0.6]); Q.next += 2.4; } if (Q.t > 28) ARC.quake = null; }
  for (let i = ARC.meteors.length - 1; i >= 0; i--) {
    const M = ARC.meteors[i]; M.t += dt; const k = Math.min(1, M.t / M.dur); M.g.position.lerpVectors(M.from, M.at, k * k); M.g.rotation.x += dt * 5; PFX.spark.emit(M.g.position.x, M.g.position.y, M.g.position.z, rr(-2, 2), rr(0, 3), rr(-2, 2), 2.2, 1.1, 0.5, rr(0.4, 0.8));
    if (k >= 1) { scene.remove(M.g); ARC.meteors.splice(i, 1); const h = probeWorld(M.at.clone().add(_v.set(0, 4, 0)), new THREE.Vector3(0, -1, 0), 8, 0); if (h.kind === 'air') { h.p = M.at; h.kind = 'ground'; h.n = new THREE.Vector3(0, 1, 0); } arcBoom(h.p, [2.6, 1.3, 1.8], 4); foeBlast(h.p, 4, 76, { burn: true, launch: 14 }); worldBlast(h, 4, 110); sfx('explode'); shake(0.7); hitstop(0.05); }
  }
  for (let i = ARC.fx.length - 1; i >= 0; i--) {
    const f = ARC.fx[i]; f.t += dt; const k = f.t / f.life;
    if (f.ring) { f.o.scale.setScalar(0.5 + f.ring * smooth(0, 1, k)); f.o.material.opacity = 1 - k; }
    else if (f.flash) f.o.material.opacity = 1 - k;
    else if (f.light) f.o.intensity = f.light * (1 - k);
    else if (f.melt) { if (k > 0.7) f.o.scale.multiplyScalar(Math.pow(0.1, dt)); }
    else if (f.decal && k > 0.85) f.o.material.opacity = (1 - k) / 0.15;
    if (k >= 1) { scene.remove(f.o); if (f.o.geometry) f.o.geometry.dispose(); if (f.o.material && f.o.material.dispose) f.o.material.dispose(); ARC.fx.splice(i, 1); }
  }
  updateCommandWindow();
}
const _updCombatHudArc = updateCombatHud;
updateCombatHud = function (dt) { try { updateArcana(dt); } catch (e) { console.warn('arcana', e && e.stack); } _updCombatHudArc(dt); };

// ---------------------------------------------------------------- sound: new layered cues
const _sfxArc = sfx;
sfx = function (name) {
  if (!AUD.ctx) return _sfxArc(name);
  switch (name) {
    case 'fireball': noiseBurst(0.5, 0.22, 900, 'bandpass'); tone(160, 0.5, 0.08, 'sawtooth', -0.5); return;
    case 'explode': noiseBurst(0.12, 0.5, 3200, 'highpass'); noiseBurst(1.4, 0.6, 320); tone(48, 1.2, 0.42, 'sine', -0.6); tone(90, 0.5, 0.18, 'triangle', -0.7); return;
    case 'ice': tone(2400, 0.25, 0.05, 'sine', -0.5); tone(3200, 0.18, 0.03, 'triangle', 0.4, 0.03); noiseBurst(0.18, 0.1, 6000, 'highpass'); return;
    case 'wind': noiseBurst(2.6, 0.24, 500, 'bandpass'); noiseBurst(2.2, 0.16, 1200, 'bandpass'); tone(110, 2.4, 0.05, 'sine', 0.8); return;
    case 'quake': noiseBurst(2.2, 0.6, 140); tone(32, 2.2, 0.45, 'sawtooth', 0.4); tone(55, 1.6, 0.25, 'sine', -0.3); return;
    case 'meteor': tone(900, 1.6, 0.06, 'sawtooth', -0.85); noiseBurst(1.8, 0.25, 700, 'bandpass'); tone(60, 2, 0.2, 'sine', -0.3); return;
    case 'heal': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.9, 0.05, 'sine', 0.02, i * 0.08)); noiseBurst(0.8, 0.05, 4000, 'highpass'); return;
    case 'ward': [220, 330, 440].forEach((f, i) => tone(f, 1.2, 0.07, 'triangle', 0, i * 0.05)); tone(880, 0.6, 0.04, 'sine', 0, 0.2); return;
    case 'collapse': noiseBurst(0.2, 0.55, 2500, 'highpass'); noiseBurst(3.4, 0.7, 260); tone(36, 3, 0.45, 'sawtooth', 0.3); for (let i = 0; i < 9; i++) noiseBurstDelayed(0.2 + i * 0.22, 0.18, 0.3, 500 + rand() * 900); return;
    case 'menu': tone(1320, 0.05, 0.04, 'square'); return;
    case 'menuOk': tone(880, 0.06, 0.05, 'square'); tone(1320, 0.08, 0.04, 'square', 0, 0.05); return;
  }
  return _sfxArc(name);
};

// ---------------------------------------------------------------- the classic blue-window interface and command menu
function ffStyle() {
  if ($('ffStyle')) return;
  const s = document.createElement('style'); s.id = 'ffStyle'; s.textContent = `
body.ffui { --panel: linear-gradient(180deg, rgba(46,72,178,0.93), rgba(14,24,92,0.93)); }
body.ffui .panel, body.ffui #dialog, body.ffui #quest, body.ffui #stats, body.ffui #help, body.ffui #prompt, body.ffui #toast, body.ffui #bossBar, body.ffui .info {
  background: linear-gradient(180deg, rgba(48,74,182,0.94) 0%, rgba(22,36,120,0.94) 55%, rgba(12,20,80,0.95) 100%) !important;
  border: 2px solid #e9ecfb !important; border-radius: 7px !important; box-shadow: 0 0 0 1px rgba(10,14,40,0.9), inset 0 0 0 1px rgba(120,150,255,0.35), 0 8px 22px rgba(0,0,20,0.55) !important;
  color: #fff; text-shadow: 1px 1px 0 #10163a, 0 0 2px rgba(0,0,0,0.6); }
body.ffui .seg { border-color: #e9ecfb; } body.ffui .seg button { background: rgba(18,30,104,0.95); color: #cfd8ff; }
body.ffui .seg button[aria-pressed="true"] { background: linear-gradient(180deg, #8fa8ff, #4a66d8); color: #fff; }
body.ffui .sbar { border: 1px solid #c8d0f4; background: rgba(4,8,30,0.8); border-radius: 2px; }
body.ffui .sbar.hp i { background: linear-gradient(180deg, #9cf0a8, #2fae5a); } body.ffui .sbar.st i { background: linear-gradient(180deg, #ffe58a, #e0a020); }
body.ffui #fpFill { background: linear-gradient(180deg, #a8c8ff, #3a6ae8) !important; }
body.ffui #dlgName, body.ffui #quest b, body.ffui #help h2 { color: #fff; } body.ffui #lvl { color: #ffe48a; }
#cmdWin { position: fixed; right: max(16px, env(safe-area-inset-right, 0px)); bottom: calc(150px + env(safe-area-inset-bottom, 0px)); z-index: 6; min-width: 178px; padding: 8px 10px 8px 8px; font: 700 15px/1.25 var(--f-display, serif); letter-spacing: 0.04em; user-select: none;
  background: linear-gradient(180deg, rgba(48,74,182,0.95), rgba(12,20,80,0.96)); border: 2px solid #e9ecfb; border-radius: 7px; box-shadow: 0 0 0 1px rgba(10,14,40,0.9), 0 8px 22px rgba(0,0,20,0.55); color: #fff; text-shadow: 1px 1px 0 #10163a; }
#cmdWin .row { display: flex; align-items: center; gap: 8px; padding: 3px 6px 3px 22px; position: relative; cursor: pointer; border-radius: 3px; }
#cmdWin .row .k { margin-left: auto; font-size: 11px; color: #b8c4ff; }
#cmdWin .row.on::before { content: '☛'; position: absolute; left: 0; top: 1px; color: #fff; font-size: 16px; animation: ffbob 0.6s ease-in-out infinite alternate; }
#cmdWin .row.dim { color: #8f9acf; }
#cmdWin .fp { margin: 6px 4px 2px; font-size: 11px; color: #cdd6ff; display: flex; gap: 6px; align-items: center; } #cmdWin .fp i { flex: 1; height: 5px; background: rgba(4,8,30,0.8); border: 1px solid #c8d0f4; } #cmdWin .fp b { display: block; height: 100%; background: linear-gradient(180deg, #a8c8ff, #3a6ae8); }
#magWin { position: fixed; right: max(206px, calc(env(safe-area-inset-right, 0px) + 206px)); bottom: calc(150px + env(safe-area-inset-bottom, 0px)); z-index: 7; width: min(460px, calc(100vw - 240px)); padding: 10px 12px; font: 700 15px/1.3 var(--f-display, serif); color: #fff; text-shadow: 1px 1px 0 #10163a;
  background: linear-gradient(180deg, rgba(48,74,182,0.96), rgba(12,20,80,0.97)); border: 2px solid #e9ecfb; border-radius: 7px; box-shadow: 0 0 0 1px rgba(10,14,40,0.9), 0 8px 22px rgba(0,0,20,0.55); }
#magWin .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 2px 14px; } #magWin .sp { position: relative; padding: 3px 6px 3px 22px; display: flex; gap: 6px; cursor: pointer; border-radius: 3px; }
#magWin .sp .c { margin-left: auto; color: #d4dcff; font-variant-numeric: tabular-nums; } #magWin .sp.low { color: #8f9acf; }
#magWin .sp.on::before { content: '☛'; position: absolute; left: 0; top: 1px; animation: ffbob 0.6s ease-in-out infinite alternate; }
#magWin .desc { margin-top: 8px; padding-top: 6px; border-top: 1px solid rgba(233,236,251,0.4); font: 400 13px/1.4 var(--f-body, sans-serif); color: #e4e9ff; min-height: 36px; }
#spellBanner { position: fixed; left: 50%; top: calc(64px + env(safe-area-inset-top, 0px)); transform: translateX(-50%); z-index: 6; padding: 5px 26px; font: 700 18px var(--f-display, serif); letter-spacing: 0.08em; color: #fff; text-shadow: 1px 1px 0 #10163a; pointer-events: none; opacity: 0; transition: opacity 0.2s;
  background: linear-gradient(180deg, rgba(48,74,182,0.95), rgba(12,20,80,0.96)); border: 2px solid #e9ecfb; border-radius: 7px; }
#spellBanner.show { opacity: 1; }
#aimRet { position: fixed; left: 50%; top: 50%; width: 26px; height: 26px; margin: -13px 0 0 -13px; pointer-events: none; z-index: 4; border: 2px solid rgba(255,255,255,0.75); border-radius: 50%; box-shadow: 0 0 0 1px rgba(0,0,0,0.45); opacity: 0.0; transition: opacity 0.2s, transform 0.12s; }
#aimRet::after { content: ''; position: absolute; left: 50%; top: 50%; width: 4px; height: 4px; margin: -2px; background: #fff; border-radius: 50%; }
#aimRet.on { opacity: 0.85; } #aimRet.wall { border-color: #ffb050; } #aimRet.foe { border-color: #ff5060; transform: scale(0.85); }
@keyframes ffbob { from { transform: translateX(-2px); } to { transform: translateX(2px); } }
body.touch #cmdWin { bottom: auto; top: calc(200px + env(safe-area-inset-top, 0px)); right: max(10px, env(safe-area-inset-right, 0px)); min-width: 140px; font-size: 13px; }
body.touch #magWin { right: 10px; left: 10px; width: auto; bottom: auto; top: calc(60px + env(safe-area-inset-top, 0px)); }`;
  document.head.appendChild(s);
  document.body.classList.add('ffui');
  const cw = document.createElement('div'); cw.id = 'cmdWin';
  cw.innerHTML = `<div class="row" data-c="attack">Attack<span class="k">F</span></div><div class="row" data-c="magic">Magic<span class="k">5</span></div><div class="row" data-c="summon">Summon<span class="k">4</span></div><div class="row" data-c="throw">Hurl<span class="k">I</span></div><div class="row" data-c="item">Mead<span class="k">1</span></div><div class="fp">FP<i><b></b></i><span></span></div>`;
  document.body.appendChild(cw);
  cw.addEventListener('click', (e) => { const r = e.target.closest('.row'); if (!r) return; sfx('menuOk'); const c = r.dataset.c; if (c === 'attack') attack('light'); if (c === 'magic') toggleMagic(true); if (c === 'summon' && typeof toggleSummonMenu === 'function') toggleSummonMenu(true); if (c === 'throw') throwWeapon(); if (c === 'item' && typeof drinkFlask === 'function') drinkFlask(); });
  cw.addEventListener('mouseover', (e) => { const r = e.target.closest('.row'); if (!r) return; for (const x of cw.querySelectorAll('.row')) x.classList.toggle('on', x === r); });
  const mw = document.createElement('div'); mw.id = 'magWin'; mw.hidden = true; document.body.appendChild(mw);
  const bn = document.createElement('div'); bn.id = 'spellBanner'; document.body.appendChild(bn);
  const ret = document.createElement('div'); ret.id = 'aimRet'; document.body.appendChild(ret);
}
function renderMagic() {
  const mw = $('magWin'); mw.innerHTML = `<div class="grid">${SPELLS.map((s, i) => `<div class="sp${i === ARC.sel ? ' on' : ''}${SPELL.fp < s.cost ? ' low' : ''}" data-i="${i}">${i + 1}. ${s.name}<span class="c">${s.cost}</span></div>`).join('')}</div><div class="desc"><b>${SPELLS[ARC.sel].el}</b> · ${SPELLS[ARC.sel].desc}</div>`;
  for (const el of mw.querySelectorAll('.sp')) { el.onclick = (e) => { e.stopPropagation(); ARC.sel = +el.dataset.i; pickSpell(); }; el.onmouseenter = () => { if (ARC.sel !== +el.dataset.i) { ARC.sel = +el.dataset.i; sfx('menu'); renderMagic(); } }; }
}
function toggleMagic(on) { ffStyle(); ARC.menu = on ?? !ARC.menu; $('magWin').hidden = !ARC.menu; if (ARC.menu) { ARC.sel = Math.max(0, SPELLS.findIndex((s) => s.id === ARC.last)); renderMagic(); sfx('menuOk'); if (document.pointerLockElement) document.exitPointerLock(); } }
function pickSpell() { const s = SPELLS[ARC.sel]; toggleMagic(false); sfx('menuOk'); setTimeout(() => castSpell(s.id), 60); }
function spellBanner(S) { const b = $('spellBanner'); if (!b) return; b.textContent = S.name; b.classList.add('show'); clearTimeout(ARC.bnT); ARC.bnT = setTimeout(() => b.classList.remove('show'), 1300); }
function updateCommandWindow() {
  const cw = $('cmdWin'); if (!cw) return; cw.hidden = !UI_STATE.started;
  const fp = cw.querySelector('.fp'); fp.querySelector('b').style.width = `${(SPELL.fp / SPELL.maxFp) * 100}%`; fp.querySelector('span').textContent = Math.floor(SPELL.fp);
  const ret = $('aimRet'); if (ret && UI_STATE.started && !UI_STATE.dialog) { ARC.retT = (ARC.retT || 0) - 1; if (ARC.retT <= 0) { ARC.retT = 6; const t = aimTarget(90); ARC.aimKind = t.kind; } ret.className = 'on ' + (ARC.aimKind === 'wall' || ARC.aimKind === 'ground' ? 'wall' : ARC.aimKind === 'foe' ? 'foe' : ''); } else if (ret) ret.className = '';
}
addEventListener('keydown', (e) => {
  if (!UI_STATE.started || (e.target && e.target.tagName === 'INPUT')) return;
  if (ARC.menu) {
    const n = SPELLS.length;
    if (/^Digit[1-8]$/.test(e.code)) { ARC.sel = +e.code.slice(5) - 1; pickSpell(); }
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') { ARC.sel = (ARC.sel + 2) % n; sfx('menu'); renderMagic(); }
    else if (e.code === 'ArrowUp' || e.code === 'KeyW') { ARC.sel = (ARC.sel - 2 + n) % n; sfx('menu'); renderMagic(); }
    else if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'ArrowLeft' || e.code === 'KeyA') { ARC.sel = ARC.sel ^ 1; sfx('menu'); renderMagic(); }
    else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE' || e.code === 'KeyF') pickSpell();
    else if (e.code === 'Escape' || e.code === 'Digit5' || e.code === 'Backspace') toggleMagic(false);
    else return;
    e.preventDefault(); e.stopImmediatePropagation(); return;
  }
  if (e.repeat) return;
  if (e.code === 'Digit5') { toggleMagic(true); e.preventDefault(); }
  else if (e.code === 'Digit6') castSpell(ARC.last);
  else if (e.code === 'KeyI') throwWeapon();
}, true);
const _setupHeroArc = setupHeroCombat;
setupHeroCombat = function () { _setupHeroArc(); try { ffStyle(); } catch (e) { console.warn('ffui', e); } };
setTimeout(() => { if (window.__game) window.__game._arc = () => ({ ARC, SPELL, COLL, SPELLS, castSpell, throwWeapon, aimTarget, probeWorld, worldBlast, collapseBuilding, toggleMagic, eraseBox }); }, 0);
