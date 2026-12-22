// ===== The Arc's soldiers and the shooting: squad AI (Yuka steering when it loads), ballistics and plasma, shields,
// grenades, melee, the player's weapons, and the first- and third-person cameras. =====
const WZ_KIND = {
  marine: { team: 'ally', name: 'Legion marine', hp: 100, sh: 70, speed: 4.6, H: 1.86, look: 'legion', wpn: ['storm', 'storm', 'carbine', 'breacher'], acc: 0.34, sight: 80 },
  bastion: { team: 'ally', name: 'Bastion brother', hp: 460, sh: 0, armor: 0.45, speed: 3.9, H: 2.25, look: 'bastion', wpn: ['bolter'], acc: 0.42, sight: 85 },
  hunter: { team: 'ally', name: 'Hunter', hp: 170, sh: 90, speed: 5.2, H: 1.84, look: 'hunter', wpn: ['ionlance'], acc: 0.55, sight: 110 },
  skrel: { team: 'foe', name: 'Skrel thrall', hp: 46, sh: 0, speed: 4.9, H: 1.35, look: 'skrel', wpn: ['spit'], acc: 0.3, sight: 62, xp: 30, flee: true, blood: [0.1, 0.7, 0.55] },
  vharr: { team: 'foe', name: 'Vharr warrior', hp: 120, sh: 110, speed: 5.3, H: 2.3, look: 'vharr', wpn: ['vplasma', 'vplasma', 'shard'], acc: 0.4, sight: 78, xp: 80, dodge: true, blood: [0.55, 0.25, 0.85] },
  zealot: { team: 'foe', name: 'Vharr zealot', hp: 150, sh: 170, speed: 6.4, H: 2.35, look: 'zealot', wpn: ['glaive'], melee: true, sight: 70, xp: 140, dodge: true, blood: [0.55, 0.25, 0.85] },
  gorrak: { team: 'foe', name: 'Gorrak ravager', hp: 520, sh: 0, armor: 0.3, speed: 4.4, H: 2.6, look: 'gorrak', wpn: ['maul'], melee: true, charge: true, sight: 70, xp: 160, blood: [0.5, 0.3, 0.1] },
  kyth: { team: 'foe', name: 'Kyth swarmer', hp: 40, sh: 0, speed: 9, H: 1.0, look: 'kyth', wpn: ['sting'], acc: 0.35, sight: 70, xp: 35, fly: true, blood: [0.6, 0.8, 0.2] },
  hierarch: { team: 'foe', name: 'Hierarch Zhal-Varok', hp: 5200, sh: 1800, armor: 0.2, speed: 4.6, H: 3.4, look: 'hierarch', wpn: ['maul'], melee: true, boss: true, sight: 120, xp: 2500, blood: [0.6, 0.2, 0.9] },
};
const WZ_LOOKS = {
  legion: () => ({ style: 'legion', prim: [0x5c6646, 0x4a5636, 0x6a705a, 0x7a7e84][rand() * 4 | 0], sec: 0x2e3328, visor: [0xd8a030, 0xff8a30, 0xb8c4cc][rand() * 3 | 0], attach: rand() < 0.3 ? 'antenna' : 'none' }),
  bastion: () => ({ style: 'bastion', prim: [0x6c6e6a, 0x5e605c, 0x1e3a7a][rand() * 3 | 0], sec: 0x3a3c3e, trim: 0xd8b050, glow: 0xff2a20, cloth: 0x5a3424, H: 2.25 }),
  hunter: () => ({ style: 'hunter', prim: [0x3f6f63, 0x4a7a6a, 0xb8c4cc][rand() * 3 | 0], sec: 0x6a2a2a, trim: 0xc8a040, cloth: 0x4a3426, visor: 0x111214, glow: 0xff3020, attach: 'rangefinder' }),
  crimson: () => ({ style: 'crimson', prim: 0x7a1418, sec: 0x2a1214, under: 0x1a1416, trim: 0xe8e0d8, visor: 0xff2030, glow: 0xff2030 }),
  aegis: () => ({ style: 'aegis', prim: 0x17181b, sec: 0x2c2d31, under: 0x101113, trim: 0xd8a838, visor: 0x111214, glow: 0xff2a20, H: 1.92 }),
  skrel: () => ({ alien: 'skrel', H: 1.35 }), vharr: () => ({ alien: 'vharr', H: 2.3 }), zealot: () => ({ alien: 'vharr', prim: 0x8a7020, glow: 0xffa020, trim: 0xf0d080, H: 2.35 }),
  gorrak: () => ({ alien: 'gorrak', H: 2.6 }), kyth: () => ({ alien: 'kyth', H: 1.0 }), hierarch: () => ({ alien: 'hierarch', H: 3.4 }),
};
const WZ_PT = { isPlayer: true, team: 'ally', H: 1.8, vel: new THREE.Vector3(), get pos() { return player.pos; }, get dead() { return WZ.dead || !WZ.on; } };
let WZ_UID = 0;
class WzUnit {
  constructor(kind, pos, o = {}) {
    const K = WZ_KIND[kind]; this.id = ++WZ_UID; this.kind = kind; this.K = K; this.team = K.team; this.name = o.name || K.name; this.hero = o.hero || null;
    const df = this.team === 'foe' ? [0.75, 1, 1.35][WZ.diff] : 1;
    this.pos = pos.clone(); this.pos.y = K.fly ? pos.y + 6 : groundAt(pos.x, pos.z, pos.y + 2); this.vel = new THREE.Vector3(); this.yaw = o.yaw ?? rand() * TAU; this.pitch = 0;
    this.maxHp = this.hp = K.hp * df * (o.hpMul || 1); this.maxSh = this.sh = K.sh * df; this.shT = 0; this.H = K.H; this.armor = K.armor || 0;
    this.wpn = o.wpn || K.wpn[rand() * K.wpn.length | 0]; this.W = WZ_WPN[this.wpn]; this.acc = (K.acc || 0.4) * (this.team === 'foe' ? [0.7, 1, 1.25][WZ.diff] : 1);
    this.rig = wzRig(o.look || WZ_LOOKS[K.look]()); scene.add(this.rig.root); this.rig.root.position.copy(this.pos);
    if (this.W.model) this.rig.gun.add(wzGun(this.wpn)); else if (this.wpn === 'maul') this.rig.gun.add(wzMaul(kind === 'hierarch')); else if (this.wpn === 'glaive') this.rig.gun.add(wzGlaive());
    if (this.maxSh > 0 && (kind === 'vharr' || kind === 'zealot' || kind === 'hierarch' || kind === 'hunter' || kind === 'marine')) this.shell = wzShieldShell(this);
    this.tgt = null; this.vis = false; this.thinkT = rand() * 0.3; this.fireT = rr(0.5, 1.5); this.burst = 0; this.goal = this.pos.clone(); this.anchor = this.pos.clone(); this.off = new THREE.Vector3(rr(-9, 9), 0, rr(-7, 7));
    this.dead = false; this.deathT = 0; this.dv = new THREE.Vector3(); this.spin = 0; this.flinch = 0; this.swing = 0; this.pDmgT = -99; this.down = 0; this.strafe = 0; this.strafeT = 0; this.flee = 0; this.charge = 0; this.seenT = 0;
    if (WZ.Y && !K.fly) this.yv = wzYukaVehicle(this);
    (this.team === 'ally' ? WZ.allies : WZ.foes).push(this); WZ.units.push(this);
  }
  eye(v) { return v.set(this.pos.x, this.pos.y + this.H * 0.9, this.pos.z); }
  center(v) { return v.set(this.pos.x, this.pos.y + this.H * (this.K.fly ? 0 : 0.58), this.pos.z); }
  remove() { scene.remove(this.rig.root); if (this.shell) scene.remove(this.shell); if (this.yv && WZ.yMgr) WZ.yMgr.remove(this.yv); const L = this.team === 'ally' ? WZ.allies : WZ.foes; L.splice(L.indexOf(this), 1); WZ.units.splice(WZ.units.indexOf(this), 1); }
}
function wzMaul(big) { const g = wgp(), s = big ? 1.4 : 1; wm(g, G_CYL(), wzMat(0x2a2030, 0.5, 0.6), 0, 0, 0.3 * s, 0.03 * s, 1.0 * s, 0.03 * s, Math.PI / 2); wm(g, G_BOX(), wzMat(0x6a4a2a, 0.4, 0.7), 0, 0, 0.82 * s, 0.32 * s, 0.22 * s, 0.22 * s); wm(g, G_SPH(), wzMat(big ? 0xff60ff : 0xff8030, 0, 0, { basic: true }), 0, 0, 0.82 * s, 0.1 * s, 0.1 * s, 0.13 * s); return g; }
function wzGlaive() { const g = wgp(); wm(g, G_CYL(), wzMat(0x3a2a20, 0.5, 0.5), 0, 0, 0.1, 0.02, 0.3, 0.02, Math.PI / 2); for (const s of [-1, 1]) wm(g, G_CONE(), wzMat(0x70d0ff, 0, 0, { basic: true, boost: 3 }), s * 0.06, 0, 0.52, 0.04, 0.7, 0.015, Math.PI / 2, 0, s * 0.15); return g; }
const WZ_SHELL_MAT = () => wg('shellMat', () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 0 }, uC: { value: new THREE.Color(0.6, 1.4, 3) }, uT: { value: 0 } },
  vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform float uA; uniform vec3 uC; uniform float uT; varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.0); float hex = 0.6 + 0.4 * sin(vP.y * 40.0 + uT * 6.0) * sin(vP.x * 40.0); gl_FragColor = vec4(uC * f * hex * uA, 1.0); }` }));
function wzShieldShell(u) { const m = new THREE.Mesh(wg('shellGeo', () => new THREE.SphereGeometry(1, 20, 14)), WZ_SHELL_MAT().clone()); m.scale.set(u.H * 0.28, u.H * 0.55, u.H * 0.22); m.visible = false; m.material.uniforms.uC.value = u.team === 'foe' ? new THREE.Color(2.4, 1.2, 3.2) : new THREE.Color(0.8, 1.8, 3.2); scene.add(m); u.shellA = 0; return m; }
function wzYukaVehicle(u) {
  const Y = WZ.Y, v = new Y.Vehicle(); v.maxSpeed = u.K.speed; v.maxForce = 40; v.mass = 1; v.boundingRadius = 0.6; v.updateNeighborhood = true; v.neighborhoodRadius = 3.2; v.position.set(u.pos.x, 0, u.pos.z);
  const arrive = new Y.ArriveBehavior(new Y.Vector3(u.pos.x, 0, u.pos.z), 2.4, 0.6), sep = new Y.SeparationBehavior(); sep.weight = 2.2; v.steering.add(arrive); v.steering.add(sep); v.arrive = arrive; WZ.yMgr.add(v); return v;
}
function wzLoadYuka() {
  if (WZ.yLoading) return; WZ.yLoading = true;
  import('https://cdn.jsdelivr.net/npm/yuka@0.7.8/build/yuka.module.js').then((Y) => { WZ.Y = Y; WZ.yMgr = new Y.EntityManager(); for (const u of WZ.units) if (!u.dead && !u.K.fly) u.yv = wzYukaVehicle(u); }).catch((e) => { WZ.yErr = String(e && e.message || e); });
  import('https://cdn.jsdelivr.net/npm/three-mesh-bvh@0.10.1/build/index.module.js').then((M) => {
    THREE.Mesh.prototype.raycast = M.acceleratedRaycast; for (const m of WZ.solid) { try { m.geometry.computeBoundsTree = M.computeBoundsTree; m.geometry.computeBoundsTree(); } catch (e) { /* plain raycast */ } } WZ.bvh = M;
  }).catch((e) => { WZ.bvhErr = String(e && e.message || e); });
}
// ---------------------------------------------------------------- ray casts against the world
const _rc = new THREE.Raycaster(), _ro = new THREE.Vector3(), _rd = new THREE.Vector3(), _rh = new THREE.Vector3(), _ra = new THREE.Vector3(), _rb = new THREE.Vector3();
function wzRayWorld(o, d, max, out) {
  if (WZ.bvh) { _rc.set(o, d); _rc.near = 0; _rc.far = max; _rc.firstHitOnly = true; const h = _rc.intersectObjects(WZ.solid, false)[0]; let t = h ? h.distance : max; const tc = wzRayColliders(o, d, Math.min(t, max)); t = Math.min(t, tc); if (out) out.copy(o).addScaledVector(d, t); return t; }
  const t = wzRayMarch(o, d, max); if (out) out.copy(o).addScaledVector(d, t); return t;
}
function wzRayMarch(o, d, max) { for (let t = 0.3; t < max; t += 0.4) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (pointBlocked(x, y, z)) { let a = t - 0.4, b = t; for (let k = 0; k < 5; k++) { const m = (a + b) / 2; if (pointBlocked(o.x + d.x * m, o.y + d.y * m, o.z + d.z * m)) b = m; else a = m; } return b; } } return max; }
function wzRayColliders(o, d, max) { for (let t = 0.3; t < max; t += 0.5) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; for (const c of cellAt(x, z)) if (c.on && c.y1 - c.y0 < 60 && y > c.y0 && y < c.y1 && insideXZ(c, x, z, 0)) return t; } return max; }
function wzLOS(a, b) { const d = a.distanceTo(b), n = Math.ceil(d / 1.0); for (let i = 1; i < n; i++) { const t = i / n; if (pointBlocked(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t))) return false; } return true; }
// ray against a unit: head sphere and body capsule (three spheres)
function wzRayUnit(o, d, u, max) {
  if (u.K.fly) { u.center(_ra); return wzRaySphere(o, d, _ra, 0.45, max) ? { t: _rh.t, head: false } : null; }
  const k = u.crouch ? 0.72 : 1, H = u.H * k, best = { t: max, head: false }; let hit = false;
  const parts = [[0.9, 0.085, true], [0.66, 0.2, false], [0.46, 0.17, false], [0.24, 0.13, false]];
  for (const [h, r, head] of parts) { _ra.set(u.pos.x, u.pos.y + H * h, u.pos.z); const rad = u.H * r * (u.rig.bulk || 1) * (head ? 1 : 0.9); if (wzRaySphere(o, d, _ra, rad, best.t)) { best.t = _rh.t; best.head = head; hit = true; } }
  return hit ? best : null;
}
function wzRaySphere(o, d, c, r, max) { const ox = c.x - o.x, oy = c.y - o.y, oz = c.z - o.z, t = ox * d.x + oy * d.y + oz * d.z; if (t < 0 || t - r > max) return false; const d2 = ox * ox + oy * oy + oz * oz - t * t; if (d2 > r * r) return false; const th = t - Math.sqrt(r * r - d2); if (th > max) return false; _rh.t = Math.max(0, th); return true; }

// ---------------------------------------------------------------- damage
function wzDamage(u, amt, info = {}) {
  if (u.dead || amt <= 0) return;
  if (u.hero && u.down > 0) return;
  if (info.from === 'player' && u.team === 'ally') return;
  if (u.kind === 'hierarch' && WZ.bossShield) { wzSoundAt('shieldHit', u.center(_ra), 0.8); if (u.shell) u.shellA = 1; if (info.from === 'player') wzHud.hit(false, true); return; }
  const type = info.type || 'ballistic'; let shHit = false;
  if (u.sh > 0) { const m = type === 'plasma' ? 1.6 : type === 'ballistic' ? 0.8 : type === 'melee' ? 1.2 : 1; u.sh -= amt * m; u.shT = 0; shHit = true; if (u.shell) u.shellA = 1; if (u.sh <= 0) { u.sh = 0; wzSoundAt('shieldPop', u.center(_ra), 1); wzSparks(_ra, 14, _rb.set(0, 1, 0), [1.4, 1.8, 3.2]); } }
  else { const hm = info.head ? (info.headMul || 1.5) : 1; u.hp -= amt * hm * (1 - u.armor * (type === 'explosive' ? 0.3 : 1)); u.flinch = 0.25; if (info.pos) wzBlood(info.pos, u.K.blood || [0.45, 0.05, 0.04], info.head ? 12 : 6); }
  if (info.from === 'player') { u.pDmgT = WZ.t; wzHud.hit(info.head && !shHit, false); if (!u.tgt || u.tgt !== WZ_PT) { u.tgt = WZ_PT; u.vis = true; } }
  else if (info.from && info.from.team) { if (!u.tgt || rand() < 0.3) u.tgt = info.from; }
  if (u.hp <= 0) {
    if (u.hero) { u.hp = 1; u.down = 12; u.sh = 0; wzRadioBark(u.hero + ' is down! Cover me!', u.hero, 'ally'); return; }
    wzKill(u, info);
  }
}
function wzKill(u, info) {
  u.dead = true; u.deathT = 0; u.hp = 0; if (u.yv && WZ.yMgr) { WZ.yMgr.remove(u.yv); u.yv = null; }
  const dir = info.dir ? _ra.copy(info.dir) : _ra.set(Math.sin(u.yaw), 0, Math.cos(u.yaw)).negate();
  const f = info.type === 'explosive' ? 9 : info.type === 'melee' ? 6 : info.head ? 3 : 2.2;
  u.dv.set(dir.x * f, info.type === 'explosive' ? rr(5, 9) : 1.5, dir.z * f); u.spin = (rand() - 0.5) * (info.type === 'explosive' ? 8 : 2); u.fallDir = Math.sign(dir.x * Math.sin(u.yaw) + dir.z * Math.cos(u.yaw)) || 1;
  if (u.shell) u.shell.visible = false;
  if (u.team === 'foe' && !u.K.boss && rand() < 0.35 && WZ_WPN[u.wpn] && WZ_WPN[u.wpn].pickup) wzDropWeapon(u.wpn, u.pos);
  if (info.from === 'player') wzOnKill(u, info);
  else if (u.team === 'foe' && WZ.t - u.pDmgT < 5) wzOnAssist(u);
  if (u.team === 'ally' && !u.hero && rand() < 0.3) wzRadioBark(['Man down!', 'We lost one!', 'Medic! ...no, he’s gone.', 'They got Tobin!'][rand() * 4 | 0], 'Legion', 'ally');
  if (u.team === 'foe' && u.kind === 'vharr') for (const s of WZ.foes) if (s.kind === 'skrel' && !s.dead && s.pos.distanceTo(u.pos) < 14 && rand() < 0.6) s.flee = 5;
  if (WZ.m && WZ.m.onKill) WZ.m.onKill(u, info);
}
function wzDropWeapon(id, pos) {
  const W = WZ_WPN[id], g = wzGun(id); g.position.set(pos.x + rr(-0.5, 0.5), groundAt(pos.x, pos.z, pos.y + 1) + 0.12, pos.z + rr(-0.5, 0.5)); g.rotation.set(0, rand() * TAU, Math.PI / 2); scene.add(g);
  WZ.pickups.push({ id, g, pos: g.position, mag: W.mag || 0, res: Math.round((W.res || 0) * 0.5), t: 0 });
  if (WZ.pickups.length > 14) { const o = WZ.pickups.shift(); scene.remove(o.g); }
}
function wzExplode(p, r, dmg, from, wpn, type = 'explosive') {
  wzBoom(p, r * 0.7);
  for (const u of WZ.units.slice()) { if (u.dead) { const d = u.pos.distanceTo(p); if (d < r * 1.4) { _ra.copy(u.pos).sub(p).setY(0).normalize(); u.dv.addScaledVector(_ra, 8 * (1 - d / (r * 1.4))).setY(u.dv.y + 5); } continue; }
    const d = u.center(_rb).distanceTo(p); if (d > r) continue; if (from === 'player' && u.team === 'ally') continue; if (from && from.team && from.team === u.team) continue;
    _ra.copy(u.pos).sub(p).setY(0); if (_ra.lengthSq() < 0.01) _ra.set(1, 0, 0); _ra.normalize();
    wzDamage(u, dmg * Math.pow(1 - d / r, 0.7), { type, from, wpn, dir: _ra.clone(), pos: _rb.clone(), splash: true }); }
  if (WZ.pylons) for (const py of WZ.pylons) if (py.alive && py.g.visible && py.pos.distanceTo(p) < r + 1) wzPylonHit(py, dmg * 0.8, from);
  if (WZ.on && !WZ.dead) { const d = _rb.set(player.pos.x, player.pos.y + 1, player.pos.z).distanceTo(p); if (d < r) wzHurt(dmg * Math.pow(1 - d / r, 0.8) * (from === 'player' ? 0.45 : 0.8), 'explosive', p, from === 'player' ? null : from); }
}
// the player takes a hit
function wzHurt(amt, type, src, by) {
  if (WZ.dead || !WZ.on || amt <= 0 || WZ.god) return;
  amt *= [0.6, 1, 1.4][WZ.diff];
  if (WZ.abil.os > 0) { const a = Math.min(WZ.abil.os, amt); WZ.abil.os -= a; amt -= a; }
  if (amt <= 0) return;
  const hadSh = WZ.sh > 0;
  if (WZ.sh > 0) { WZ.sh -= amt * (type === 'plasma' ? 1.2 : 1); if (WZ.sh < 0) { WZ.hp += WZ.sh * 0.5; WZ.sh = 0; } wzSound('shieldHit', 0.35); }
  else { WZ.hp -= amt; FEEL.shake = Math.min(0.6, FEEL.shake + 0.12); }
  if (hadSh && WZ.sh <= 0) wzSound('shieldPop', 0.7);
  WZ.shT = 0; WZ.hurtT = WZ.t; WZ.rechargeOn = false; if (src) wzHud.dmgDir(src);
  if (by && by.pos) WZ.killer = by;
  if (WZ.hp <= 0) wzDie(by);
}
function wzDie(by) {
  if (WZ.dead) return; WZ.dead = true; WZ.deadT = 0; WZ.hp = 0; WZ.sh = 0; WZ.lastKiller = by || null; WZ.streak = 0; WZ.multi = 0; WZ.trig = false; WZ.aimHeld = false;
  if (WZ.prof) { WZ.prof.deaths++; if (WZ.m) WZ.m.deaths = (WZ.m.deaths || 0) + 1; }
  wzHud.death(by ? (by.name || 'a Vharr') : 'the battlefield'); wzSound('roar', 0.15, 0.6);
}
function wzRespawn() {
  WZ.dead = false; WZ.hp = WZ.maxHp; WZ.sh = WZ.maxSh; WZ.shT = 9; WZ.abil.fuel = 1;
  const at = WZ.checkpoint || WZ.spawn; window.__game.teleport(at.x + rr(-2, 2), at.z + rr(-2, 2), at.y + 0.05); player.vy = 0;
  wzLoadout(true); wzHud.respawn();
}

// ---------------------------------------------------------------- projectiles and grenades
function wzShootProj(o, dir, W, team, from, opts = {}) {
  const p = { pos: o.clone(), prev: o.clone(), v: dir.clone().multiplyScalar(W.speed), team, from, wpn: W, dmg: (opts.dmg || W.dmg), splash: W.splash || 0, type: W.proj === 'rocket' || W.splash > 2 ? 'explosive' : W.proj === 'bolt' && W.fac === 'Bastion' ? 'ballistic' : W.proj === 'bolt' ? 'plasma' : 'plasma',
    rgb: W.rgb || [3, 1, 3], size: W.size || 0.1, stretch: W.stretch || 3, life: (W.range || 120) / W.speed + 0.3, homing: W.homing || opts.homing || 0, tgt: opts.tgt || null, rocket: W.proj === 'rocket' || opts.rocket, dead: false };
  if (p.rocket) { p.size = 0.09; p.stretch = 5; p.rgb = [3, 2, 1]; }
  WZ.proj.push(p); return p;
}
const _pv = new THREE.Vector3(), _pc = new THREE.Vector3(), _pd = new THREE.Vector3();
function wzSegSphere(a, b, c, r) { _pd.copy(b).sub(a); const L2 = _pd.lengthSq(); let t = L2 > 1e-8 ? _pv.copy(c).sub(a).dot(_pd) / L2 : 0; t = clamp(t, 0, 1); _pv.copy(a).addScaledVector(_pd, t); return _pv.distanceToSquared(c) < r * r; }
function wzProjUpdate(dt) {
  for (const p of WZ.proj) {
    if (p.dead) continue; p.life -= dt; if (p.life <= 0) { p.dead = true; if (p.rocket) wzExplode(p.pos, p.splash || 6, p.dmg, p.from, p.wpn); continue; }
    if (p.homing && p.tgt && !p.tgt.dead) { (p.tgt.isPlayer ? _pc.set(player.pos.x, player.pos.y + 1.1, player.pos.z) : p.tgt.center(_pc)).sub(p.pos).normalize().multiplyScalar(p.v.length()); p.v.lerp(_pc, Math.min(1, dt * p.homing)); }
    p.prev.copy(p.pos); p.pos.addScaledVector(p.v, dt);
    if (p.rocket && rand() < 0.8) wzEmit('smoke', p.prev, _pv.set(rr(-0.3, 0.3), rr(0, 0.5), rr(-0.3, 0.3)), rr(0.8, 1.6), 0.35, [0.55, 0.53, 0.5], { grow: 3, drag: 1.5 });
    else if (rand() < 0.35) wzEmit('add', p.prev, _pv.set(0, 0, 0), 0.12, p.size * 2.2, p.rgb, { drag: 4 });
    let hit = null, head = false;
    const foes = p.team === 'ally' ? WZ.foes : WZ.allies;
    for (const u of foes) { if (u.dead) continue; u.center(_pc); const r = u.K.fly ? 0.5 : u.H * 0.24 * (u.rig.bulk || 1) + p.size; if (_pc.distanceToSquared(p.pos) > 64) continue; if (wzSegSphere(p.prev, p.pos, _pc, r)) { hit = u; _pc.set(u.pos.x, u.pos.y + u.H * 0.9, u.pos.z); head = !u.K.fly && wzSegSphere(p.prev, p.pos, _pc, u.H * 0.09 + p.size); break; } }
    if (!hit && p.team === 'foe' && WZ.on && !WZ.dead) { _pc.set(player.pos.x, player.pos.y + (player.mode === 'crouch' ? 0.65 : 0.95), player.pos.z); if (wzSegSphere(p.prev, p.pos, _pc, 0.5 + p.size)) hit = WZ_PT; else if (p.pos.distanceToSquared(_pc) < 4 && !p.whiz) { p.whiz = true; wzSound('whiz', 0.5); } }
    if (!hit && WZ.barrier && WZ.barrier.t > 0 && p.team === 'foe' && p.pos.distanceTo(WZ.barrier.pos) < 4.2 && p.prev.distanceTo(WZ.barrier.pos) >= 4.2) { p.dead = true; wzSparks(p.pos, 6, _pv.set(0, 1, 0), [1, 2, 3.2]); continue; }
    const blocked = !hit && pointBlocked(p.pos.x, p.pos.y, p.pos.z);
    if (!hit && !blocked) continue;
    p.dead = true;
    if (p.splash > 1.2) { wzExplode(p.pos, p.splash, p.dmg, p.from, p.wpn, p.type === 'explosive' ? 'explosive' : p.type); continue; }
    if (hit === WZ_PT) { wzHurt(p.dmg, p.type, p.prev, p.from); wzSparks(p.pos, 5, _pv.set(0, 1, 0), p.rgb); continue; }
    if (hit) { _pd.copy(p.v).normalize(); wzDamage(hit, p.dmg, { type: p.type, head, headMul: p.wpn.head || 1.5, from: p.from, wpn: p.wpn, dir: _pd.clone(), pos: p.pos.clone() }); if (p.splash) wzBoom(p.pos, 0.8, [3, 2, 1], true); }
    else { wzSparks(p.pos, 6, _pv.set(0, 1, 0), p.rgb); if (p.splash) wzBoom(p.pos, 0.8, [3, 2, 1], true); }
  }
  if (WZ.proj.length > 300 || (WZ.proj.length && WZ.proj[0].dead)) WZ.proj = WZ.proj.filter((p) => !p.dead);
}
function wzThrow(type, from = 'player', o = null, dir = null) {
  if (from === 'player') { if (type === 'frag' ? WZ.frag <= 0 : WZ.sticky <= 0) { wzSound('empty'); return; } if (type === 'frag') WZ.frag--; else WZ.sticky--; }
  const pos = o ? o.clone() : camera.position.clone().addScaledVector(_pd.set(0, 0, -1).applyQuaternion(camera.quaternion), 0.8).add(_pv.set(0, -0.25, 0));
  const d = dir || _pd.set(0, 0, -1).applyQuaternion(camera.quaternion);
  const v = d.clone().multiplyScalar(type === 'sticky' ? 20 : 18).add(_pv.set(0, 3.6, 0)); if (from === 'player') v.add(_pv.set(player.vel.x, 0, player.vel.z));
  WZ.nades.push({ pos, v, type, t: 0, fuse: type === 'frag' ? 2.2 : 2.4, from, stuck: null, off: new THREE.Vector3(), dead: false, glow: type === 'sticky' ? [0.6, 1.6, 3.6] : from !== 'player' ? [3, 0.6, 3] : [3, 1.2, 0.4], mesh: null });
  if (from === 'player') { wzSound('pin', 0.5); WZ.throwT = 0.35; }
}
function wzNadeUpdate(dt) {
  for (const g of WZ.nades) {
    if (g.dead) continue; g.t += dt;
    if (g.stuck) { if (g.stuck.dead && !g.stuck.isPlayer) g.stuck = null; else (g.stuck.isPlayer ? _pv.set(player.pos.x, player.pos.y + 1, player.pos.z) : g.stuck.center(_pv)).add(g.off), g.pos.copy(_pv); }
    else {
      g.v.y -= 15 * dt; const nx = g.pos.x + g.v.x * dt, ny = g.pos.y + g.v.y * dt, nz = g.pos.z + g.v.z * dt;
      if (g.type === 'sticky' && !g.settled) { const L = g.from === 'player' ? WZ.foes : WZ.allies; for (const u of L) { if (u.dead) continue; if (u.center(_pc).distanceTo(_pv.set(nx, ny, nz)) < u.H * 0.3 + 0.2) { g.stuck = u; g.off.copy(_pv).sub(_pc); if (g.from === 'player') { wzMedalLater('stuck', u); u.stuckBy = 'player'; } break; } } if (!g.stuck && g.from !== 'player' && WZ.on) { if (_pc.set(player.pos.x, player.pos.y + 1, player.pos.z).distanceTo(_pv.set(nx, ny, nz)) < 0.6) { g.stuck = WZ_PT; g.off.set(0, 0, 0); wzToast('Stuck! Get clear of your squad!'); } } }
      if (!g.stuck) {
        const gy = groundAt(nx, nz, g.pos.y + 0.3);
        if (ny <= gy + 0.06) { g.pos.set(nx, gy + 0.06, nz); if (g.type === 'sticky') { g.v.set(0, 0, 0); g.settled = true; } else { g.v.y *= -0.32; g.v.x *= 0.6; g.v.z *= 0.6; if (Math.abs(g.v.y) > 1.5) wzSoundAt('pin', g.pos, 0.3, 0.5); } }
        else if (pointBlocked(nx, ny, nz)) { if (g.type === 'sticky') { g.v.set(0, 0, 0); g.settled = true; } else { g.v.x *= -0.4; g.v.z *= -0.4; g.v.y *= 0.5; } }
        else g.pos.set(nx, ny, nz);
      }
    }
    if (g.t >= g.fuse) { g.dead = true; wzExplode(g.pos, g.type === 'frag' ? 6.5 : 5, g.from === 'player' ? 160 : 110, g.from, { name: g.type === 'frag' ? 'Frag grenade' : 'Sticky plasma', nade: g.type }, g.type === 'frag' ? 'explosive' : 'plasma'); }
  }
  if (WZ.nades.length > 20 || (WZ.nades.length && WZ.nades[0].dead)) WZ.nades = WZ.nades.filter((g) => !g.dead);
}

// ---------------------------------------------------------------- unit brains
const _ue = new THREE.Vector3(), _ut = new THREE.Vector3(), _uv = new THREE.Vector3(), _uw = new THREE.Vector3();
function wzThink(u) {
  const K = u.K, foes = u.team === 'ally' ? WZ.foes : WZ.allies;
  let best = null, bd = K.sight * (WZ.m && WZ.m.sightMul || 1);
  if (u.team === 'foe' && WZ.on && !WZ.dead && WZ.abil.camo <= 0) { const d = u.pos.distanceTo(player.pos); if (d < bd) { best = WZ_PT; bd = d * 0.8; } }
  for (const v of foes) { if (v.dead || (v.hero && v.down > 0)) continue; const d = u.pos.distanceTo(v.pos); if (d < bd) { best = v; bd = d; } }
  u.tgt = best; u.vis = false;
  if (best) { u.eye(_ue); (best.isPlayer ? _ut.set(player.pos.x, player.pos.y + 1.4, player.pos.z) : best.eye(_ut)); u.vis = wzLOS(_ue, _ut); if (u.vis) u.seenT = WZ.t; }
  if (u.flee > 0 || (K.flee && u.hp < u.maxHp * 0.3 && rand() < 0.3)) { u.flee = Math.max(u.flee, 3); const away = best ? _uv.copy(u.pos).sub(best.pos).setY(0).normalize() : _uv.set(0, 0, -1); u.goal.copy(u.pos).addScaledVector(away, 12); return; }
  if (K.melee && best) { const d = u.pos.distanceTo(best.pos); if (d < 40) { u.goal.copy(best.pos); u.charge = d < 16 && K.charge ? 1 : 0; return; } }
  if (K.fly) { const c = best ? best.pos : u.anchor, a = WZ.t * 0.8 + u.id; u.goal.set(c.x + Math.cos(a) * 9, (best ? best.pos.y : terrainH(c.x, c.z)) + 6 + Math.sin(a * 1.7) * 2, c.z + Math.sin(a) * 9); return; }
  const W = u.W, inRange = best && u.vis && u.pos.distanceTo(best.pos) < (W.range || 60) * 0.85;
  if (inRange) {
    u.strafeT -= 0.3; if (u.strafeT <= 0) { u.strafeT = rr(1.2, 3); u.strafe = rand() < 0.35 ? 0 : (rand() < 0.5 ? -1 : 1); u.crouch = u.team === 'ally' && rand() < 0.35; }
    _uv.copy(best.pos).sub(u.pos).setY(0).normalize(); u.goal.copy(u.pos).addScaledVector(_uw.set(-_uv.z, 0, _uv.x), u.strafe * 4);
    if (K.dodge && rand() < 0.08) u.goal.addScaledVector(_uw, (rand() < 0.5 ? -1 : 1) * 5);
    const ad = u.pos.distanceTo(u.anchor); if (ad > 26) u.goal.lerp(u.anchor, 0.5);
  } else { u.crouch = false; u.goal.copy(u.anchor).add(u.off); if (best && u.pos.distanceTo(u.goal) < 4 && !u.vis) u.goal.lerp(best.pos, 0.35); }
  if (u.team === 'foe' && u.kind === 'vharr' && best && u.vis && rand() < 0.02 * (WZ.diff + 1) && u.pos.distanceTo(best.pos) < 26) { u.eye(_ue); _uv.copy(best.isPlayer ? player.pos : best.pos).sub(_ue).setY(0); const d = _uv.length(); _uv.normalize().setY(0.35).normalize(); wzThrow('sticky', u, _ue, _uv.multiplyScalar(Math.min(1.1, d / 18))); }
}
function wzUnitFire(u, dt) {
  const W = u.W, t = u.tgt; if (!t || t.dead || !u.vis || u.flee > 0 || (u.hero && u.down > 0)) return;
  u.fireT -= dt; if (u.fireT > 0) return;
  const tp = t.isPlayer ? _ut.set(player.pos.x, player.pos.y + (player.mode === 'crouch' ? 0.7 : 1.05), player.pos.z) : t.center(_ut), d = u.pos.distanceTo(t.pos);
  if (W.kind === 'melee') { if (d < W.range + (u.K.boss ? 1 : 0)) { u.swing = 0.01; u.fireT = 60 / W.rpm * rr(0.8, 1.3); setTimeout(() => wzMeleeLand(u, t), 260); } else u.fireT = 0.2; return; }
  if (u.burst <= 0) { u.burst = W.burst || (3 + rand() * 5 | 0); u.fireT = W.burstGap || rr(0.6, 1.4); return; }
  u.burst--; u.fireT = 60 / W.rpm * rr(0.9, 1.15);
  const R = u.rig; R.gun.updateWorldMatrix(true, false); const mz = R.gun.localToWorld(_ue.set(0, 0.04, 0.5)); u.kick = 1;
  const spread = (W.spread || 0.03) + (1 - u.acc) * 0.05 + (t.isPlayer && WZ.abil.camo > 0 ? 0.2 : 0);
  if (t.vel) _ut.addScaledVector(t.isPlayer ? player.vel : t.vel, d / (W.speed || 400) * rand());
  const dir = _uv.copy(_ut).sub(mz).normalize(); dir.x += (rand() - 0.5) * spread * 2; dir.y += (rand() - 0.5) * spread * 2; dir.z += (rand() - 0.5) * spread * 2; dir.normalize();
  const near = mz.distanceTo(camera.position);
  if (W.kind === 'hit') {
    const hitP = rand() < u.acc * clamp(1.4 - d / 90, 0.25, 1) * (t.crouch ? 0.8 : 1);
    const end = hitP ? _uw.copy(_ut) : _uw.copy(mz).addScaledVector(dir, d + rr(1, 8));
    wzTracer(mz, end, W.tr || [3, 2, 1], 0.03); if (hitP && !t.isPlayer) wzDamage(t, W.dmg * (W.pellets ? W.pellets * 0.6 : 1) * (W.burst ? 1 : 1), { type: 'ballistic', from: u, wpn: W, dir: dir.clone(), pos: _uw.clone() });
    if (!hitP && near < 160) wzSparks(end, 2, _pv.set(0, 1, 0));
  } else wzShootProj(mz, dir, W, u.team, u, { tgt: W.homing ? t : null });
  if (near < 140) { wzMuzzle(mz, dir, W.rgb ? W.rgb.map((c) => c * 0.8) : [3, 2, 0.8], 0.6); if (near < 70 || rand() < 0.35) wzSoundAt(W.snd, mz, u.team === 'foe' ? 0.9 : 0.75); }
}
function wzMeleeLand(u, t) {
  if (u.dead || !t || t.dead) return; const d = u.pos.distanceTo(t.pos); if (d > u.W.range + 1.2) return;
  const big = u.K.boss; if (t.isPlayer) { wzHurt(u.W.dmg * (big ? 1.4 : 1), 'melee', u.pos, u); player.vy = big ? 7 : 3; _uv.copy(player.pos).sub(u.pos).setY(0).normalize(); player.vel.addScaledVector(_uv, big ? 12 : 6); }
  else wzDamage(t, u.W.dmg * 2, { type: 'melee', from: u, dir: _uv.copy(t.pos).sub(u.pos).setY(0).normalize().clone(), pos: t.center(_ut).clone() });
  wzSoundAt('melee', u.pos, 1, big ? 0.6 : 1); if (big) wzBoom(_ut.copy(u.pos).addScaledVector(_uv.set(Math.sin(u.yaw), 0, Math.cos(u.yaw)), 2.5), 1.8, [3, 1, 3]);
}
function wzUnitMove(u, dt) {
  const K = u.K;
  if (u.hero && u.down > 0) { u.down -= dt; u.vel.multiplyScalar(0.8); if (u.down <= 0) { u.hp = u.maxHp * 0.5; wzRadioBark(u.hero + ': I’m up. Back in the fight.', u.hero, 'ally'); } return; }
  if (u.flee > 0) u.flee -= dt;
  let sp = K.speed * (u.charge ? 1.6 : u.crouch ? 0.45 : 1) * (u.flee > 0 ? 1.2 : 1);
  if (K.fly) { _uv.copy(u.goal).sub(u.pos); const L = _uv.length(); if (L > 0.1) _uv.multiplyScalar(Math.min(sp, L * 2) / L); u.vel.lerp(_uv, Math.min(1, dt * 2.5)); u.pos.addScaledVector(u.vel, dt); const gy = terrainH(u.pos.x, u.pos.z) + 2; if (u.pos.y < gy) u.pos.y = gy; }
  else {
    if (u.yv) { u.yv.maxSpeed = sp; u.yv.arrive.target.set(u.goal.x, 0, u.goal.z); _uv.set(u.yv.velocity.x, 0, u.yv.velocity.z); }
    else { _uv.copy(u.goal).sub(u.pos).setY(0); const L = _uv.length(); if (L > 0.6) _uv.multiplyScalar(sp * Math.min(1, L / 3) / L); else _uv.set(0, 0, 0);
      for (const v of (u.team === 'ally' ? WZ.allies : WZ.foes)) { if (v === u || v.dead) continue; const dx = u.pos.x - v.pos.x, dz = u.pos.z - v.pos.z, d2 = dx * dx + dz * dz; if (d2 < 4 && d2 > 1e-4) { const k = (2 - Math.sqrt(d2)) * 2.5; _uv.x += dx / Math.sqrt(d2) * k; _uv.z += dz / Math.sqrt(d2) * k; } } }
    u.vel.x += (_uv.x - u.vel.x) * Math.min(1, dt * 7); u.vel.z += (_uv.z - u.vel.z) * Math.min(1, dt * 7);
    u.pos.x += u.vel.x * dt; u.pos.z += u.vel.z * dt;
    collideCircle(u.pos, 0.42 * (u.rig.bulk || 1), u.H);
    const g = groundAt(u.pos.x, u.pos.z, u.pos.y + 0.6); u.pos.y = g > u.pos.y ? g : Math.max(g, u.pos.y - dt * 9);
    if (u.yv) u.yv.position.set(u.pos.x, 0, u.pos.z);
  }
  const face = u.tgt && (u.vis || K.melee) ? Math.atan2(u.tgt.pos.x - u.pos.x, u.tgt.pos.z - u.pos.z) : Math.hypot(u.vel.x, u.vel.z) > 0.4 ? Math.atan2(u.vel.x, u.vel.z) : u.yaw;
  u.yaw += angDiff(u.yaw, face) * Math.min(1, dt * 8);
  if (u.tgt && u.vis) { const ty = u.tgt.isPlayer ? player.pos.y + 1 : u.tgt.pos.y + u.tgt.H * 0.6, d = Math.hypot(u.tgt.pos.x - u.pos.x, u.tgt.pos.z - u.pos.z); u.pitch = clamp(-Math.atan2(ty - (u.pos.y + u.H * 0.8), d), -0.8, 0.8); } else u.pitch *= 0.9;
  if (u.sh < u.maxSh) { u.shT += dt; if (u.shT > 5) u.sh = Math.min(u.maxSh, u.sh + u.maxSh * 0.3 * dt); }
}
// ---------------------------------------------------------------- the animator, shared by soldiers, aliens and the player's body
function wzAnim(R, dt, s) {
  const sp = Math.hypot(s.vx, s.vz), fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), fwd = s.vx * fx + s.vz * fz, side = s.vx * fz - s.vz * fx;
  if (R.wings) { for (const w of R.wings) w.w.rotation.z = w.s * Math.sin(WZ.t * 38 + w.s) * 0.7; R.torso.rotation.x = clamp(-fwd * 0.04, -0.4, 0.4) + s.pitch * 0.3; R.torso.rotation.z = clamp(side * 0.05, -0.5, 0.5); return; }
  const k = R.digi ? -1 : 1, stride = (R.legLen || 0.9) * 2.1;
  R.phase += sp * dt / stride * TAU * (fwd < -0.3 * sp ? -1 : 1);
  const amp = clamp(sp / 5, 0, 1) * (s.crouch ? 0.4 : 0.75), ph = R.phase;
  let legYaw = 0; if (sp > 0.6) legYaw = clamp(Math.atan2(side, Math.abs(fwd) + 0.01), -1.0, 1.0) * (fwd < 0 ? -1 : 1);
  R.hips.rotation.y += (legYaw * 0.8 - R.hips.rotation.y) * Math.min(1, dt * 8); R.torso.rotation.y = -R.hips.rotation.y;
  const base = R.L.alien === 'skrel' ? 0.62 : R.L.alien === 'gorrak' ? 0.92 : R.digi ? 1.08 : 0.95;
  let tL = Math.sin(ph) * amp, tR = -Math.sin(ph) * amp, kL = Math.max(0, Math.sin(ph - 1.3)) * amp * 1.4, kR = Math.max(0, Math.sin(ph + Math.PI - 1.3)) * amp * 1.4, hy = base - Math.abs(Math.sin(ph)) * 0.04 * amp;
  if (R.digi) { tL -= 0.45; tR -= 0.45; kL = 0.9 + kL * 0.5; kR = 0.9 + kR * 0.5; }
  if (s.crouch) { tL -= 1.1; tR -= 1.1; kL += 1.75 * k; kR += 1.75 * k; hy -= 0.36; }
  if (s.air) { tL = -0.7; tR = -0.25; kL = 1.1 * k; kR = 0.6 * k; }
  if (s.dead) { tL = 0.2; tR = -0.4; kL = 0.5; kR = 0.2; }
  R.tL.rotation.x = tL; R.tR.rotation.x = tR; R.kL.rotation.x = R.digi ? kL : kL; R.kR.rotation.x = R.digi ? kR : kR;
  R.hips.position.y = hy;
  const fl = s.flinch || 0, kick = s.kick || 0;
  R.torso.rotation.x = s.pitch * 0.55 - fl * 0.5 - kick * 0.05 + (s.crouch ? 0.15 : 0); R.head.rotation.x = s.pitch * 0.45;
  R.torso.rotation.z = Math.sin(ph) * 0.03 * amp;
  if (s.swing > 0) { const q = s.swing; R.sR.rotation.set(lerp(-2.8, -0.2, smooth(0.25, 0.6, q)), 0, -0.2); R.eR.rotation.x = lerp(-0.6, -0.1, q); R.sL.rotation.set(-0.4, 0, 0.3); R.eL.rotation.x = -0.6; R.torso.rotation.y += lerp(0.6, -0.5, smooth(0.25, 0.6, q)); }
  else if (s.unarmed) { R.sL.rotation.set(-Math.sin(ph) * amp * 0.8, 0, 0.1); R.sR.rotation.set(Math.sin(ph) * amp * 0.8, 0, -0.1); R.eL.rotation.x = -0.4; R.eR.rotation.x = -0.4; }
  else { R.sR.rotation.set(-0.62, 0, 0.18); R.eR.rotation.x = -0.95; R.sL.rotation.set(-1.05, 0, -0.62); R.eL.rotation.x = -0.55; }
  if (s.melee2) { R.sR.rotation.x = -1.9; R.eR.rotation.x = -0.2; }
  if (R.cape) R.cape.rotation.x = clamp(0.1 + sp * 0.07 + (s.air ? 0.6 : 0), 0, 1.1) + Math.sin(WZ.t * 3 + R.phase) * 0.04;
  for (const j of R.jets) j.visible = !!s.jet;
}
function wzUnitsUpdate(dt) {
  if (WZ.yMgr) { try { WZ.yMgr.update(dt); } catch (e) { /* steering hiccup */ } }
  for (const u of WZ.units.slice()) {
    const R = u.rig;
    if (u.dead) {
      u.deathT += dt; u.dv.y -= 18 * dt; u.pos.addScaledVector(u.dv, dt); const g = groundAt(u.pos.x, u.pos.z, u.pos.y + 0.5); if (u.pos.y < g) { u.pos.y = g; u.dv.y = Math.abs(u.dv.y) > 3 ? -u.dv.y * 0.25 : 0; u.dv.x *= 0.7; u.dv.z *= 0.7; }
      if (u.K.fly) { R.root.rotation.z += dt * 6; } else { const ft = Math.min(1, u.deathT * 1.55), fall = ft < 1 ? ft * ft * ft : 1 - Math.max(0, 0.05 * Math.sin((u.deathT - 0.645) * 22) * Math.exp(-(u.deathT - 0.645) * 9)); R.root.rotation.x = (u.fallDir || 1) * -fall * Math.PI / 2 * 0.95; R.root.rotation.y = u.yaw + u.spin * Math.min(1, u.deathT); }
      R.root.position.copy(u.pos); if (u.deathT < 1) wzAnim(R, dt, { vx: 0, vz: 0, yaw: u.yaw, pitch: 0.4, dead: true, unarmed: true });
      if (u.deathT > 14) { R.root.position.y -= (u.deathT - 14) * 0.6; if (u.deathT > 16) u.remove(); }
      continue;
    }
    u.thinkT -= dt; if (u.thinkT <= 0) { u.thinkT = rr(0.22, 0.38); try { wzThink(u); } catch (e) { /* keep fighting */ } }
    wzUnitMove(u, dt); wzUnitFire(u, dt);
    if (u.swing > 0) { u.swing += dt * 2.2; if (u.swing >= 1) u.swing = 0; }
    u.flinch = Math.max(0, u.flinch - dt * 2); u.kick = Math.max(0, (u.kick || 0) - dt * 8);
    R.root.position.copy(u.pos); R.root.rotation.y = u.yaw; R.root.rotation.x = 0;
    if (u.hero && u.down > 0) { R.root.rotation.x = -1.2; R.root.position.y += 0.3; }
    const far = u.pos.distanceToSquared(camera.position) > 160 * 160; R.root.visible = !far || u.K.fly || u.K.boss;
    if (!far) wzAnim(R, dt, { vx: u.vel.x, vz: u.vel.z, yaw: u.yaw, pitch: u.pitch, crouch: u.crouch, flinch: u.flinch, kick: u.kick, swing: u.swing, unarmed: u.W.kind === 'melee' && !u.swing && !u.K.boss && u.kind !== 'zealot', jet: false });
    if (u.shell) { u.shellA = Math.max(0, u.shellA - dt * 2.5); u.shell.visible = u.shellA > 0.02; if (u.shell.visible) { u.shell.position.set(u.pos.x, u.pos.y + u.H * 0.55, u.pos.z); u.shell.material.uniforms.uA.value = u.shellA; u.shell.material.uniforms.uT.value = WZ.t; } }
  }
}

// ---------------------------------------------------------------- the player's weapons
function wzLoadout(full) {
  const E = WZ.prof.equip; WZ.wpn = E.weapons.slice(0, 2).map((id) => ({ id, mag: WZ_WPN[id].mag, res: WZ_WPN[id].res, heat: 0, over: false }));
  WZ.slot = 0; WZ.frag = 2 + (wzPerk('bandolier') ? 2 : 0); WZ.sticky = 2 + (wzPerk('bandolier') ? 1 : 0); WZ.reloadT = 0; WZ.fireT = 0; if (full) { WZ.abil.cd = 0; WZ.abil.fuel = 1; }
  wzBuildPlayerModels();
}
function wzBuildPlayerModels() {
  const E = WZ.prof.equip, L = wzPlayerLook();
  if (WZ.rig) scene.remove(WZ.rig.root);
  WZ.rig = wzRig(L); scene.add(WZ.rig.root); const S = WZ.wpn[WZ.slot]; WZ.rigGun = wzGun(S.id, E.coat[S.id] || 'std'); WZ.rig.gun.add(WZ.rigGun);
  if (WZ.vm) camera.remove(WZ.vm); WZ.vm = wzViewModel(S.id, L, E.coat[S.id] || 'std'); camera.add(WZ.vm); if (!camera.parent) scene.add(camera);
  WZ.vm.visible = WZ.on && WZ.view === 'first';
}
function wzPlayerLook() { const E = WZ.prof.equip; return { style: E.parts.chest, parts: E.parts, prim: E.prim, sec: E.sec, visor: WZ_VISORS[E.visor] || 0xd8a030, attach: E.attach, glow: E.parts.helmet === 'bastion' || E.parts.helmet === 'aegis' ? 0xff2a20 : E.parts.helmet === 'sovereign' ? 0xfff0c0 : 0xff3020, trim: E.parts.chest === 'crimson' ? 0xe8e0d8 : 0xd8a838, cloth: E.sec, H: E.parts.chest === 'bastion' ? 2.1 : E.parts.chest === 'aegis' ? 1.92 : 1.86 }; }
function wzCurW() { const S = WZ.wpn[WZ.slot]; return S ? WZ_WPN[S.id] : WZ_WPN.storm; }
function wzSwap(i) {
  if (WZ.dead) return; const n = i ?? (WZ.slot + 1) % WZ.wpn.length; if (n === WZ.slot || !WZ.wpn[n]) return;
  WZ.slot = n; WZ.reloadT = 0; WZ.swapT = 0.45; WZ.zoomLvl = 0; wzSound('reload', 0.35, 1.4); wzBuildPlayerModels();
}
function wzReload() {
  const S = WZ.wpn[WZ.slot], W = WZ_WPN[S.id]; if (!W.mag || WZ.reloadT > 0 || S.mag >= W.mag || S.res <= 0 || W.kind === 'melee') return;
  WZ.reloadT = W.rel * (wzPerk('fasthands') ? 0.7 : 1); WZ.reloadDur = WZ.reloadT; wzSound('reload', 0.5); WZ.zoomLvl = 0;
}
function wzFinishReload() { const S = WZ.wpn[WZ.slot], W = WZ_WPN[S.id]; const need = W.mag - S.mag, take = Math.min(need, S.res); S.mag += take; S.res -= take; }
const _fo = new THREE.Vector3(), _fd = new THREE.Vector3(), _fm = new THREE.Vector3(), _fh = new THREE.Vector3();
function wzMuzzleWorld(out) {
  if (WZ.view === 'first' && WZ.vm && WZ.vm.visible) { const g = WZ.vm.userData.gun; g.updateWorldMatrix(true, false); return g.localToWorld(out.copy(g.userData.muz)); }
  if (WZ.rigGun) { WZ.rigGun.updateWorldMatrix(true, false); return WZ.rigGun.localToWorld(out.copy(WZ.rigGun.userData.muz)); }
  return out.copy(camera.position);
}
function wzAimRay(o, d) { camera.getWorldPosition(o); d.set(0, 0, -1).applyQuaternion(camera.quaternion); if (WZ.view === 'third') { const along = _fh.set(player.pos.x, player.pos.y + 1.5, player.pos.z).sub(o).dot(d); o.addScaledVector(d, Math.max(0, along - 0.3)); } }
function wzFire() {
  const S = WZ.wpn[WZ.slot], W = WZ_WPN[S.id];
  if (WZ.dead || WZ.reloadT > 0 || WZ.swapT > 0 || WZ.meleeT > 0 || WZ.fireT > 0 || UI_STATE.dialog || WZ.ui) return;
  if (W.kind === 'melee') { wzMelee(true); WZ.fireT = 60 / W.rpm; return; }
  if (W.heat) { if (S.over) return; } else if (S.mag <= 0) { if (WZ.trigEdge) wzSound('empty', 0.6); WZ.trigEdge = false; wzReload(); return; }
  if (!W.auto && !W.burst && !WZ.trigEdge) return; WZ.trigEdge = false;
  if (W.burst) { if (WZ.burst > 0) return; WZ.burst = W.burst; WZ.burstT = 0; return; }
  wzFireOne(S, W);
}
function wzFireOne(S, W) {
  if (W.heat) { S.heat += W.heat; if (S.heat >= 100) { S.over = true; wzSound('shieldPop', 0.5, 1.6); } } else { if (S.mag <= 0) return; S.mag--; }
  WZ.fireT = 60 / W.rpm; WZ.lastShotAt = WZ.t; WZ.kick = 1; WZ.prof.shots++;
  wzAimRay(_fo, _fd); const ads = WZ.aim > 0.5, moving = Math.hypot(player.vel.x, player.vel.z) > 1.5;
  const spread = (ads ? W.adsSpread : W.spread) * (moving ? 1.35 : 1) * (player.mode === 'crouch' ? 0.7 : 1) * (player.onGround ? 1 : 1.6) * (wzPerk('steady') ? 0.75 : 1) * (1 + WZ.bloom);
  WZ.bloom = Math.min(1.2, WZ.bloom + (W.auto ? 0.08 : 0.25));
  const mz = wzMuzzleWorld(_fm).clone();
  cam.pitch -= W.recoil * (ads ? 0.6 : 1) * (wzPerk('steady') ? 0.7 : 1); cam.yaw += (rand() - 0.5) * W.recoil * 0.5;
  wzSound(W.snd, W.snd === 'sniper' || W.snd === 'boom' ? 0.75 : 0.55, W.kind === 'proj' && W.snd === 'boom' ? 1.4 : 1);
  if (W.kind === 'flame') { wzFlame(mz, _fd, W); return; }
  wzMuzzle(mz, _fd, W.rgb || [3, 2, 0.8], W.snd === 'sniper' ? 1.6 : 0.9);
  if (W.kind === 'darts') { wzDarts(mz, W); return; }
  const n = W.pellets || 1;
  for (let i = 0; i < n; i++) {
    const d = _fh.copy(_fd); d.x += (rand() - 0.5) * spread * 2; d.y += (rand() - 0.5) * spread * 2; d.z += (rand() - 0.5) * spread * 2; d.normalize();
    if (W.kind === 'proj') { const aimT = wzRayWorld(_fo, d, W.range || 200, null), aimP = _rb.copy(_fo).addScaledVector(d, Math.min(aimT, wzRayUnitsFirst(_fo, d, aimT))); const pd = _ra.copy(aimP).sub(mz).normalize(); wzShootProj(mz, pd, W, 'ally', 'player', { tgt: W.homing ? wzNearestToRay(_fo, d, 0.15, W.range) : null }); continue; }
    wzHitscan(_fo, d, W, mz);
  }
  wzHud.shot();
}
function wzRayUnitsFirst(o, d, max) { let t = max; for (const u of WZ.foes) { if (u.dead) continue; const h = wzRayUnit(o, d, u, t); if (h) t = h.t; } return t; }
function wzNearestToRay(o, d, cone, range) { let best = null, bs = cone; for (const u of WZ.foes) { if (u.dead) continue; u.center(_ra).sub(o); const L = _ra.length(); if (L > range) continue; const a = Math.acos(clamp(_ra.dot(d) / L, -1, 1)); if (a < bs) { bs = a; best = u; } } return best; }
function wzHitscan(o, d, W, mz) {
  const range = W.range, wt = wzRayWorld(o, d, range, null); let t = wt; const hits = [];
  for (const u of WZ.foes) { if (u.dead) continue; const h = wzRayUnit(o, d, u, W.pierce ? wt : t); if (!h) continue; if (W.pierce) hits.push({ u, ...h }); else if (h.t < t) { t = h.t; hits[0] = { u, ...h }; } }
  if (W.pierce) hits.sort((a, b) => a.t - b.t);
  const end = _rb.copy(o).addScaledVector(d, hits.length && !W.pierce ? hits[0].t : wt);
  wzTracer(mz, end, W.tr || [3, 2.2, 1], W.trW || 0.03, W.snd === 'sniper' ? 900 : 520);
  if (W.snd === 'sniper') for (let k = 0; k < 18; k++) wzEmit('smoke', _ra.copy(mz).lerp(end, k / 18), _pv.set(0, 0.2, 0), rr(0.8, 1.4), 0.07, [0.8, 0.82, 0.85], { grow: 2, drag: 1 });
  if (!hits.length) { if (wt < range) { wzSparks(end, 4, _pv.copy(d).negate()); if (rand() < 0.3) wzSoundAt('hit', end, 0.25, 0.6); } return; }
  for (const h of hits) { const p = _ra.copy(o).addScaledVector(d, h.t).clone(); const dist = h.t; wzDamage(h.u, W.dmg * (dist > W.range * 0.6 && W.kind !== 'hit' ? 0.8 : 1), { type: 'ballistic', head: h.head, headMul: W.head, from: 'player', wpn: W, dir: d.clone(), pos: p, dist }); }
}
function wzFlame(mz, d, W) {
  for (let k = 0; k < 5; k++) wzEmit('add', mz, _pv.copy(d).multiplyScalar(rr(12, 18)).add(_ra.set(rr(-1, 1), rr(-0.5, 1), rr(-1, 1)).multiplyScalar(2)), rr(0.35, 0.6), rr(0.25, 0.5), [3.2, 1.4, 0.35], { grow: 3, drag: 2.5, g: -3 });
  wzLight(mz, [1, 0.5, 0.15], 20, 0.08);
  for (const u of WZ.foes) { if (u.dead) continue; u.center(_ra).sub(mz); const L = _ra.length(); if (L > W.range || _ra.dot(d) / L < 0.86) continue; wzDamage(u, W.dmg * WZ.fireT, { type: 'fire', from: 'player', wpn: W, dir: d.clone(), pos: u.center(_rb).clone() }); u.burn = 2; }
}
function wzDarts(mz, W) {
  wzAimRay(_fo, _fd); const c = []; for (const u of WZ.foes) { if (u.dead) continue; u.center(_ra).sub(_fo); const L = _ra.length(); if (L > W.range) continue; const a = _ra.dot(_fd) / L; if (a > 0.9) c.push([a, u]); }
  c.sort((a, b) => b[0] - a[0]); const T = c.slice(0, 4).map((x) => x[1]);
  for (let k = 0; k < 4; k++) { const d = _fh.copy(_fd).add(_ra.set(rr(-0.15, 0.15), rr(0.05, 0.25), rr(-0.15, 0.15))).normalize(); setTimeout(() => wzShootProj(mz, d, { ...W, speed: 38, proj: 'dart', range: 160, homing: 4 }, 'ally', 'player', { tgt: T[k % Math.max(1, T.length)] || null, homing: T.length ? 4 : 0 }), k * 90); }
}
function wzMelee(weapon = false) {
  if (WZ.dead || WZ.meleeT > 0) return; const W = wzCurW(), chain = weapon && W.kind === 'melee';
  WZ.meleeT = chain ? 0.45 : 0.6; WZ.reloadT = 0; wzSound(chain ? 'chain' : 'melee', 0.6);
  let best = null, bd = chain ? W.range : 2.9; const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
  for (const u of WZ.foes) { if (u.dead) continue; const dx = u.pos.x - player.pos.x, dz = u.pos.z - player.pos.z, d = Math.hypot(dx, dz); if (d > bd + u.H * 0.15 || Math.abs(u.pos.y - player.pos.y) > 2.5) continue; if ((dx * fx + dz * fz) / (d || 1) < 0.5) continue; best = u; bd = d; }
  if (!best) return; const dx = best.pos.x - player.pos.x, dz = best.pos.z - player.pos.z, L = Math.hypot(dx, dz) || 1;
  player.vel.x += dx / L * 6; player.vel.z += dz / L * 6;
  const behind = Math.sin(best.yaw) * dx / L + Math.cos(best.yaw) * dz / L > 0.55 && !best.K.boss;
  const dmg = (chain ? W.dmg : 75) * (behind ? 12 : 1) * (wzPerk('brawler') ? 1.35 : 1);
  setTimeout(() => { if (best.dead) return; const pos = best.center(_rb).clone(); wzDamage(best, dmg, { type: 'melee', from: 'player', wpn: chain ? W : { name: 'Melee', melee: true }, dir: _ra.set(dx / L, 0, dz / L).clone(), pos, behind }); if (chain) wzSparks(pos, 14, _pv.set(0, 1, 0)); FEEL.shake = Math.min(0.8, FEEL.shake + 0.25); }, 120);
}
