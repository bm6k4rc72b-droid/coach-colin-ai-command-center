// Bolts, rockets, detonators, lightsaber melee and bolt deflection.
const BOLTS = [], SHOTS = [], FX = [];
const WEAP = {
  dc15a: { n: 'DC-15A BLASTER RIFLE', mag: 28, res: 180, dmg: 22, rpm: 420, spd: 78, col: 0x6ec8ff },
  dc15s: { n: 'DC-15S BLASTER', mag: 36, res: 220, dmg: 16, rpm: 620, spd: 72, col: 0x6ec8ff },
  rocket: { n: 'ROCKET LAUNCHER', mag: 1, res: 4, dmg: 180, rpm: 40, spd: 42, col: 0xffc070 },
  nade: { n: 'THERMAL DETONATOR', mag: 1, res: 3, dmg: 90, rpm: 50, spd: 18, col: 0xff8844 },
  saber: { n: 'LIGHTSABER', mag: 1, res: 1, dmg: 70, rpm: 90, spd: 0, col: 0x4aa8ff }
};
function spawnBolt(from, dir, w, side, by) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(.07, .9, 3, 6), new THREE.MeshBasicMaterial({ color: w.col, fog: false }));
  m.quaternion.setFromUnitVectors(V3(0, 1, 0), dir); m.position.copy(from); scene.add(m);
  const glow = new THREE.PointLight(w.col, 1.4, 6, 2); m.add(glow);
  BOLTS.push({ m, v: dir.clone().multiplyScalar(w.spd), life: 1.6, dmg: w.dmg, side, by, col: w.col });
  snd(side === 'foe' ? 'red' : 'blue');
}
function fireWeapon(who) {
  const w = WEAP[who.gun]; if (!w || who.cool > 0) return;
  if (who.gun === 'saber') { swingSaber(who); return; }
  if (who.ammo <= 0) { who.ammo = w.mag; who.reserve = Math.max(0, who.reserve - w.mag); snd('hack'); return; }
  who.ammo--; who.cool = 60 / w.rpm;
  const dir = aimDir(who); const from = who.pos.clone(); from.y += 1.35; from.addScaledVector(dir, .6);
  if (who.gun === 'rocket') { rocketAt(from, dir, who); return; }
  if (who.gun === 'nade') { nadeAt(from, dir, who); return; }
  spawnBolt(from, dir, w, who.side, who);
}
function aimDir(who) {
  if (who === me) { const e = new THREE.Euler(cam.pitch, cam.yaw, 0, 'YXZ'); return V3(0, 0, -1).applyEuler(e).normalize(); }
  const t = who.tgt; if (!t) return V3(sin(who.yaw), 0, cos(who.yaw));
  return t.pos.clone().sub(who.pos).setY((t.pos.y + 1.2) - (who.pos.y + 1.3)).normalize();
}
function rocketAt(from, dir, by) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(.06, .08, .5, 8), new THREE.MeshStandardMaterial({ color: 0x888078, metalness: .5, roughness: .4 }));
  m.quaternion.setFromUnitVectors(V3(0, 1, 0), dir); m.position.copy(from); scene.add(m);
  SHOTS.push({ k: 'rocket', m, v: dir.clone().multiplyScalar(42), life: 3.2, by }); snd('rocket');
}
function nadeAt(from, dir, by) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), new THREE.MeshStandardMaterial({ color: 0x33302c, metalness: .4 }));
  m.position.copy(from); scene.add(m);
  SHOTS.push({ k: 'nade', m, v: dir.clone().multiplyScalar(16).add(V3(0, 4, 0)), life: 1.8, by });
}
function swingSaber(who) {
  who.cool = .38; who.swing = .28; snd('saber');
  const origin = who.pos.clone(); origin.y += 1.2;
  for (const f of FOES) {
    if (!f.alive) continue;
    if (f.pos.distanceTo(who.pos) < 2.6) { hurt(f, 70, who); snd('clash'); }
  }
  burst(origin, 8, [0.4, 0.8, 1.6]);
}
function deflectCheck(b) {
  if (!me.jedi || !me.saberOn || b.side !== 'foe') return false;
  if (b.m.position.distanceTo(me.pos) > 2.3) return false;
  const fwd = aimDir(me); const to = b.m.position.clone().sub(me.pos).normalize();
  if (fwd.dot(to) < .15 && !key.M2) return false;
  b.v.reflect(fwd).multiplyScalar(1.05); b.side = 'squad'; b.by = me; b.col = 0x6ec8ff;
  b.m.material.color.setHex(0x6ec8ff); snd('clash'); me.deflect = (me.deflect || 0) + 1; return true;
}
function boltsTick(dt) {
  for (let i = BOLTS.length - 1; i >= 0; i--) {
    const b = BOLTS[i]; b.life -= dt; b.m.position.addScaledVector(b.v, dt);
    deflectCheck(b);
    let hit = null;
    const list = b.side === 'foe' ? [me, ...MATES] : FOES;
    for (const q of list) { if (!q.alive) continue; if (q.pos.distanceTo(b.m.position) < (q.kind === 'b2' ? 1.05 : .72) && Math.abs(b.m.position.y - (q.pos.y + 1.1)) < 1.3) { hit = q; break; } }
    if (!hit && b.side === 'squad') {
      for (const p of TOWER.pieces) if (p.live && p.m.position.distanceTo(b.m.position) < 3.6) { hitTower(18, b.m.position); hit = TOWER; break; }
    }
    if (hit || b.life <= 0 || b.m.position.y < H(b.m.position.x, b.m.position.z)) {
      if (hit && hit !== TOWER) hurt(hit, b.dmg, b.by);
      burst(b.m.position, 4, b.side === 'foe' ? [1.4, .25, .12] : [.3, .8, 1.5]);
      scene.remove(b.m); BOLTS.splice(i, 1);
    }
  }
  for (let i = SHOTS.length - 1; i >= 0; i--) {
    const s = SHOTS[i]; s.life -= dt;
    if (s.k === 'nade') s.v.y -= 14 * dt;
    s.m.position.addScaledVector(s.v, dt);
    const gy = H(s.m.position.x, s.m.position.z);
    const towerHit = TOWER.pieces.some(p => p.live && p.m.position.distanceTo(s.m.position) < 4.2);
    if (s.life <= 0 || s.m.position.y < gy + .2 || towerHit) {
      boomAt(s.m.position.clone(), s.k === 'rocket' ? 7.5 : 4.2, s.by);
      if (towerHit || s.m.position.distanceTo(V3(TOWER.pos.x, s.m.position.y, TOWER.pos.z)) < 8) hitTower(s.k === 'rocket' ? 120 : 40, s.m.position);
      scene.remove(s.m); SHOTS.splice(i, 1);
    }
  }
  fxTick(dt);
}
function hurt(q, dmg, by) {
  if (!q.alive) return;
  q.hp -= dmg; q.hitT = G.t;
  if (q.hp <= 0) { q.alive = false; q.hp = 0; if (q.g) q.g.rotation.x = 1.2; if (by && by.side === 'squad') STAT.kills++; if (q.side === 'foe') raiseAlarm(q.pos); }
  else if (q.side === 'foe') { q.fight = true; raiseAlarm(q.pos); }
}
function burst(p, n, c) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(rnd(.04, .12), 6, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0], c[1], c[2]), fog: false, transparent: true }));
    m.position.copy(p); scene.add(m); FX.push({ m, v: V3(rnd(-2, 2), rnd(1, 4), rnd(-2, 2)), l: rnd(.25, .55) });
  }
}
function boomAt(p, r, by) {
  snd('boom'); G.shake = Math.max(G.shake, .55); G.slow = .42;
  burst(p, 28, [2.2, .9, .25]); burst(p.clone().setY(p.y + .4), 16, [0.45, .32, .22]);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffb060, fog: false, transparent: true, opacity: .9 }));
  ball.position.copy(p); scene.add(ball); FX.push({ m: ball, v: V3(), l: .45, grow: 9 });
  for (let i = 0; i < 10; i++) debrisBox(rnd(.3, 1.1), rnd(.2, .7), rnd(.3, .9), p.x, p.y + .4, p.z, rnd(-6, 6), rnd(4, 10), rnd(-6, 6));
  for (const q of [me, ...MATES, ...FOES]) if (q.alive && q.pos.distanceTo(p) < r) hurt(q, 40 * (1 - q.pos.distanceTo(p) / r), by);
  if (p.distanceTo(V3(TOWER.pos.x, p.y, TOWER.pos.z)) < r + 3) hitTower(80, p);
}
function fxTick(dt) {
  for (let i = FX.length - 1; i >= 0; i--) {
    const f = FX[i]; f.l -= dt; f.m.position.addScaledVector(f.v, dt); f.v.y -= 6 * dt;
    if (f.grow) f.m.scale.addScalar(f.grow * dt);
    if (f.m.material.opacity !== undefined) f.m.material.opacity = Math.max(0, f.l * 2);
    if (f.l <= 0) { scene.remove(f.m); FX.splice(i, 1); }
  }
}
function hitTower(dmg, at) {
  if (TOWER.down) return;
  TOWER.hp -= dmg / 140;
  const live = TOWER.pieces.filter(p => p.live);
  if (live.length && (dmg > 30 || TOWER.hp < live.length / 10)) {
    const p = live[live.length - 1]; p.live = false; p.m.visible = false;
    debrisBox(2.4, 1.6, 2.4, p.m.position.x, p.m.position.y, p.m.position.z, rnd(-3, 3), rnd(2, 6), rnd(-3, 3), 0x6a6058);
    burst(p.m.position, 10, [1.8, .7, .2]);
  }
  if (TOWER.hp <= 0 || TOWER.pieces.every(p => !p.live)) collapseTower();
}
function collapseTower() {
  if (TOWER.down) return; TOWER.down = true; TOWER.hp = 0;
  G.slow = .32; G.shake = 1.1; snd('boom');
  const base = TOWER.pos;
  for (const p of TOWER.pieces) if (p.live) { p.live = false; p.m.visible = false; debrisBox(2.6, 1.8, 2.6, p.m.position.x, p.m.position.y, p.m.position.z, rnd(-5, 5), rnd(3, 8), rnd(-5, 5), 0x5c534c); }
  if (TOWER.dish) TOWER.dish.visible = false; if (TOWER.lamp) TOWER.lamp.intensity = 0;
  boomAt(V3(base.x, H(base.x, base.z) + 6, base.z), 10, me);
  // Dust wall
  for (let i = 0; i < 24; i++) burst(V3(base.x + rnd(-6, 6), H(base.x, base.z) + rnd(0, 3), base.z + rnd(-6, 6)), 2, [.55, .38, .24]);
  MISSION.tower = true; toast('Tower down', MISSION.path === 'hack' ? 'The bunker hack cut its power.' : 'Rocket strike. The spire is scrap.');
}
