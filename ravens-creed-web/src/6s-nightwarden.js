// ===== Ravenmoor's vigilante: THE NIGHT WARDEN, a raven-cowled hunter of hunters who keeps the Belfry Yard, and
// the Night-Raven, his winged armoured car, parked by the Timeline Door for you to take. The Warden fights in
// three phases: blade combos and volleys of raven-darts; then smoke-vanish ambushes and diving strikes from the
// belfry; then, wounded, he calls the Gutter-Reavers he has broken to his side and whirls his cape like a blade.
// An original character. =====
CAST_GLB.warden = /*__WARDEN_GLB__*/ '';
Object.assign(ETYPES, {
  wardenBoss: { ...ETYPES.berserker, name: 'The Night Warden', hp: 1700, dmg: 22, speed: 5.4, reach: 2.4, windup: 0.42, xp: 950, sight: 40, height: 2.0, posture: 440, boss: true, look: { skin: 0x2a2a2e, hair: 0x0a0a0a, top: 0x1a1a1e, sleeve: 0x222226, pants: 0x141418, trim: 0x8a7a40, fur: 0x101012, beard: 0x0a0a0a } },
});
CAST_FOE.wardenBoss = 'warden';
const WARDEN = { boss: null, yard: null, down: false, darts: [], mode: null, t: 0, cool: 4, summonT: 0, phase: 1, car: null, tower: null, intro: false };

function buildBelfryYard() {
  const C = REALM.raven, b = new Batch('belfry'), dark = new THREE.MeshStandardMaterial({ color: 0x24252a, roughness: 0.6, metalness: 0.3, map: TEX.rock });
  const [x0, z0] = [C.x + 110, C.z + 22]; WARDEN.yard = new THREE.Vector3(x0, 0, z0);
  // the old belfry on the north edge: a stone tower with a broken clock and a bell
  const tx = x0, tz = z0 - 22; B(b, dark, tx, 0, tz, 9, 30, 9, 0, true, 4); B(b, dark, tx, 30, tz, 10.5, 1.2, 10.5, 0, false);
  for (const [px, pz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) B(b, dark, tx + px, 31.2, tz + pz, 1, 7, 1, 0, false);
  b.add(dark, new THREE.ConeGeometry(7.5, 9, 4), xform(tx, 42.7, tz, Math.PI / 4));
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.1, 2.6, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0x6a5a30, metalness: 0.9, roughness: 0.35, side: THREE.DoubleSide })); bell.position.set(tx, 34, tz); scene.add(bell); WARDEN.bell = bell;
  const face = new THREE.Mesh(new THREE.CircleGeometry(3.2, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.9, 1.2), toneMapped: false, fog: false })); face.position.set(tx, 24, tz + 4.56); scene.add(face);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, m = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.5, 0.05), MAT.black); m.position.set(tx + Math.sin(a) * 2.7, 24 + Math.cos(a) * 2.7, tz + 4.6); m.rotation.z = -a; scene.add(m); }
  // edge-lit so it reads against the black sky: amber strips up the corners, a red beacon on the spire, a lamp on the bell
  const glow = addMat([1.4, 0.9, 0.35], 0.85); glow.fog = false;
  for (const [px, pz] of [[-4.55, -4.55], [4.55, -4.55], [-4.55, 4.55], [4.55, 4.55]]) b.add(glow, new THREE.BoxGeometry(0.22, 30, 0.22), xform(tx + px, 15, tz + pz));
  b.add(glow, new THREE.BoxGeometry(10.6, 0.25, 0.25), xform(tx, 30.1, tz + 5.3)); b.add(glow, new THREE.BoxGeometry(10.6, 0.25, 0.25), xform(tx, 30.1, tz - 5.3));
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.2, 0.15), toneMapped: false, fog: false })); beacon.position.set(tx, 47.4, tz); scene.add(beacon); WARDEN.beacon = beacon;
  const bl = new THREE.PointLight(0xffb060, 40, 26, 1.6); bl.position.set(tx, 33, tz + 3); scene.add(bl);
  const crack = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.6), MAT.black); crack.position.set(tx + 0.9, 24.4, tz + 4.62); crack.rotation.z = 0.5; scene.add(crack);
  // crates, a burnt-out car and the searchlights that sweep the yard
  for (let i = 0; i < 9; i++) { const a = rr(0, TAU), r = rr(12, 22), x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r * 0.7 + 4; B(b, MAT.darkWood || dark, x, 0, z, rr(1.2, 2), rr(1, 1.8), rr(1.2, 2), rand(), true); }
  WARDEN.lights = [];
  for (const sd of [-1, 1]) { const g = new THREE.CylinderGeometry(4, 0.4, 60, 16, 1, true); g.translate(0, 30, 0); const m = new THREE.Mesh(g, addMat([0.5, 0.5, 0.4], 0.12)); m.position.set(x0 + sd * 24, 0.5, z0 + 24); m.material.fog = false; scene.add(m); WARDEN.lights.push(m); }
  INTERACT.push({ id: 'wardenBell', pos: new THREE.Vector3(tx, 0.5, tz + 6), r: 3.2, label: 'Ring the Belfry bell' });
  b.build(scene);
}
function buildNightRaven() {
  const C = REALM.raven; const v = new Vehicle('nightcar', C.x + 10, C.z + 150, Math.PI, { realm: 'raven' }); WARDEN.car = v; v.enterable = true;
}
const _buildCityWarden = buildCity;
buildCity = function () { _buildCityWarden(); try { if (REALM.built) { buildBelfryYard(); buildNightRaven(); } } catch (e) { console.warn('Belfry Yard', e && e.stack); } };
const _spawnEnemiesWarden = spawnEnemies;
spawnEnemies = function () {
  _spawnEnemiesWarden(); if (!WARDEN.yard) return;
  const e = new Enemy('wardenBoss', new THREE.Vector3(WARDEN.yard.x, 0.2, WARDEN.yard.z - 12)); e.yaw = 0; e.respawns = false; e.realm = 'raven'; WARDEN.boss = e; REALM.foes.push(e);
};
const _useThingWarden = useThing;
useThing = function (it) {
  if (it.id === 'wardenBell') { sfx('saga'); shake(0.2); WARDEN.bellT = 3; if (WARDEN.boss && !WARDEN.boss.dead) { WARDEN.boss.alertNow(); toast('The bell tolls over Ravenmoor. Something lands on the belfry roof.'); } else toast('The bell tolls. Nobody answers it now.'); return; }
  return _useThingWarden(it);
};

// raven-darts: thrown steel feathers that you can dodge through
function throwDarts(e, n = 3) {
  for (let i = 0; i < n; i++) {
    const from = new THREE.Vector3(e.pos.x, e.visY + 1.5, e.pos.z), to = new THREE.Vector3(player.pos.x, player.pos.y + 1.1, player.pos.z), dir = to.sub(from).normalize();
    dir.applyAxisAngle(_v.set(0, 1, 0), (i - (n - 1) / 2) * 0.16);
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.6, 4), new THREE.MeshStandardMaterial({ color: 0x0a0a0a, metalness: 0.8, roughness: 0.3, emissive: 0x220000 })); m.position.copy(from); m.quaternion.setFromUnitVectors(_v.set(0, 1, 0), dir); scene.add(m);
    WARDEN.darts.push({ m, p: from, v: dir.multiplyScalar(30), t: 0 });
  }
  sfx('eswing');
}
function smokePuff(p, R = 3.5) {
  for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0x2a2a2e, transparent: true, opacity: 0.8, depthWrite: false })); m.position.set(p.x + rr(-1.5, 1.5), p.y + rr(0.3, 2), p.z + rr(-1.5, 1.5)); scene.add(m); VFIRE.list.push({ m, t: rr(-0.4, 0), R: R * rr(0.6, 1) }); }
  noiseBurst && sfx('crash');
}
const _enemyUpdateWarden = Enemy.prototype.update;
Enemy.prototype.update = function (dt) {
  if (this.type !== 'wardenBoss' || this.dead || !this.aggro || !this.active) return _enemyUpdateWarden.call(this, dt);
  const W = WARDEN, e = this, ch = e.ch, hp = e.hp / e.maxHp;
  W.phase = hp > 0.66 ? 1 : hp > 0.33 ? 2 : 3;
  if (W.phase === 3 && !W.p3) { W.p3 = true; W.summonT = 0; toast('The Warden staggers, then whistles. Broken Reavers drop from the rooftops to fight for him.'); }
  if (!W.mode) {
    W.cool -= dt; W.summonT -= dt;
    const d = Math.hypot(player.pos.x - e.pos.x, player.pos.z - e.pos.z);
    if (W.phase === 3 && W.summonT <= 0) { W.summonT = 26; for (let i = 0; i < 3; i++) { const a = rand() * TAU, t = new Enemy('ravenThug', new THREE.Vector3(W.yard.x + Math.cos(a) * 18, 0.2, W.yard.z + Math.sin(a) * 18)); t.respawns = false; t.realm = 'raven'; REALM.foes.push(t); t.alertNow(); } }
    if (W.cool <= 0 && e.state !== 'windup' && e.state !== 'stagger') {
      const r = rand(), opts = W.phase === 1 ? ['darts'] : W.phase === 2 ? ['darts', 'smoke', 'dive'] : ['smoke', 'dive', 'cape', 'darts'];
      W.mode = d > 7 && rand() < 0.5 ? 'darts' : opts[Math.floor(r * opts.length)]; W.t = 0; W.cool = W.phase === 1 ? rr(5, 7) : rr(3.2, 5);
      if (W.mode === 'smoke') { smokePuff(_v.set(e.pos.x, e.visY, e.pos.z).clone()); ch.root.visible = false; }
      if (W.mode === 'dive') { W.from = e.pos.clone(); ch.play('slam', 1.6); }
      if (W.mode === 'cape') { telegraph(e.pos, 4.8, 0.7); ch.play('slam', 1.2); }
    } else return _enemyUpdateWarden.call(this, dt);
  }
  // a special move in progress: the Warden is ours this frame
  W.t += dt; const toP = Math.atan2(player.pos.x - e.pos.x, player.pos.z - e.pos.z); e.yaw += angDiff(e.yaw, toP) * Math.min(1, dt * 6);
  if (W.mode === 'darts') { if (W.t > 0.35 && !W.thrown) { W.thrown = true; throwDarts(e, W.phase === 1 ? 3 : 5); ch.play('eStrike', 0.5); } if (W.t > 0.9) { W.mode = null; W.thrown = false; } }
  else if (W.mode === 'smoke') {
    if (W.t > 1.4 && !W.appeared) { W.appeared = true; const a = player.yaw + Math.PI, x = player.pos.x + Math.sin(a) * 2.4, z = player.pos.z + Math.cos(a) * 2.4; e.pos.set(x, groundAt(x, z, player.pos.y + 2), z); e.visY = e.pos.y; ch.root.visible = true; smokePuff(e.pos.clone()); ch.play('eStrike', 0.6); glint(e, 0xff2a1a, 0.4); }
    if (W.t > 1.85 && !W.struck) { W.struck = true; const d = Math.hypot(player.pos.x - e.pos.x, player.pos.z - e.pos.z); if (d < 3.4) heroHurt(30, e.pos.x, e.pos.z); sfx('eswing'); }
    if (W.t > 2.3) { W.mode = null; W.appeared = W.struck = false; }
  } else if (W.mode === 'dive') {
    if (W.t < 0.8) { e.pos.y = groundAt(e.pos.x, e.pos.z, 99) + Math.sin(W.t / 0.8 * Math.PI / 2) * 14; e.visY = e.pos.y; }
    else if (!W.marked) { W.marked = true; W.target = player.pos.clone(); telegraph(W.target, 4.2, 0.6); }
    else if (W.t < 1.4) { const k = (W.t - 0.8) / 0.6; e.pos.x += (W.target.x - e.pos.x) * Math.min(1, dt * 8); e.pos.z += (W.target.z - e.pos.z) * Math.min(1, dt * 8); e.pos.y = groundAt(e.pos.x, e.pos.z, 99) + 14 * (1 - k * k); e.visY = e.pos.y; }
    else if (!W.landed) { W.landed = true; e.pos.y = groundAt(e.pos.x, e.pos.z, e.pos.y + 1); e.visY = e.pos.y; shake(0.6); sfx('slam'); sparks(_v.set(e.pos.x, e.pos.y + 0.2, e.pos.z), 30, [1, 0.9, 0.7]); if (Math.hypot(player.pos.x - e.pos.x, player.pos.z - e.pos.z) < 4.2) heroHurt(34, e.pos.x, e.pos.z); }
    if (W.t > 1.9) { W.mode = null; W.marked = W.landed = false; }
  } else if (W.mode === 'cape') {
    e.yaw += dt * 18; if (W.t > 0.7 && !W.struck) { W.struck = true; spawnArc(_v.set(e.pos.x, e.visY + 1.2, e.pos.z), 0, 'h', [0.6, 0.6, 0.7], 4.6, false, 0.3); spawnArc(_v.set(e.pos.x, e.visY + 1.0, e.pos.z), Math.PI, 'h', [0.6, 0.6, 0.7], 4.6, true, 0.3); if (Math.hypot(player.pos.x - e.pos.x, player.pos.z - e.pos.z) < 4.8) heroHurt(26, e.pos.x, e.pos.z); sfx('eswing'); }
    if (W.t > 1.1) { W.mode = null; W.struck = false; }
  }
  ch.setState('idle'); ch.root.position.set(e.pos.x, e.visY, e.pos.z); ch.root.rotation.y = e.yaw; ch.animate(dt);
  e.flash = Math.max(0, e.flash - dt * 6); e.mat.emissive.setRGB(e.flash, e.flash * 0.9, e.flash * 0.8);
};
function updateWarden(dt) {
  const W = WARDEN; if (!W.yard) return;
  const t = COMBAT.now, p = player.pos, near = realmAt(p.x, p.z) === 'raven';
  for (const [i, m] of (W.lights || []).entries()) m.rotation.set(Math.sin(t * 0.5 + i * 2) * 0.4, 0, Math.cos(t * 0.37 + i) * 0.4);
  if (W.beacon) W.beacon.visible = Math.sin(t * 3) > -0.3;
  if (W.bell) { W.bellT = Math.max(0, (W.bellT || 0) - dt); W.bell.rotation.z = Math.sin(t * 6) * 0.35 * W.bellT / 3; }
  for (let i = W.darts.length - 1; i >= 0; i--) { const D = W.darts[i]; D.t += dt; D.p.addScaledVector(D.v, dt); D.m.position.copy(D.p); let gone = D.t > 2 || pointBlocked(D.p.x, D.p.y, D.p.z); if (!gone && Math.hypot(D.p.x - p.x, D.p.z - p.z) < 0.8 && Math.abs(D.p.y - (p.y + 1)) < 1.1) { gone = true; heroHurt(12, D.p.x - D.v.x, D.p.z - D.v.z); } if (gone) { scene.remove(D.m); W.darts.splice(i, 1); } }
  const K = W.boss; if (!K || !near) return;
  const dy = Math.hypot(p.x - W.yard.x, p.z - W.yard.z);
  if (!K.dead && dy < 30) { if (!K.aggro) { K.alertNow(); } if (!W.intro) { W.intro = true; toast('A shape drops from the belfry, cape spread like wings: the Night Warden. "You do not belong in my city."'); cine && cine(player.yaw + Math.PI, 7, 0.15, 1.6); } COMBAT.boss = K; }
  if (K.dead && !W.down) { W.down = true; sfx('saga'); FLAGS.SILVER = flag('SILVER') + 600; FLAGS.WARDEN = 1; GEAR.owned.add('weapon:himinbrandr'); GEAR.owned.add('weapon:fjolubrandr'); floatText(K.pos.clone().add(_v.set(0, 2.4, 0)), '+600 silver', 'silver'); toast('The Night Warden kneels in the rain. "Then keep it safe yourself." 600 silver, and two plasma blades from his belt: Himinbrandr and Fjólubrandr.'); }
}
const _updHudWarden = updateCombatHud;
updateCombatHud = function (dt) { try { updateWarden(dt); } catch (e) { console.warn('warden', e); } _updHudWarden(dt); };
setTimeout(() => { if (window.__game) window.__game._war = () => WARDEN; }, 0);
