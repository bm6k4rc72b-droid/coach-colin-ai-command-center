// ===== Vehicles: cars you drive (and take from their drivers), a helicopter and a jet you fly, with crashes,
// explosions, vehicle guns and missiles. Generated models (Higgsfield image-to-3D, tools/mifblender/models/static_prep.py)
// swap in over box stand-ins as they decode. Used by Ravenmoor's Night-Raven and by Solmar's traffic and law. =====
const VGLB = { coupe: /*__COUPE_GLB__*/ '', police: /*__POLICE_GLB__*/ '', heli: /*__HELI_GLB__*/ '', jet: /*__JET_GLB__*/ '', nightcar: /*__NIGHTCAR_GLB__*/ '' };
// rot turns the model (nose along -x) so its nose points down +z (the game's forward); len is the real length in metres
const VSPEC = {
  coupe: { model: 'coupe', kind: 'car', len: 4.5, rot: Math.PI / 2, maxV: 48, acc: 17, hp: 240, name: 'Vélrós coupé', col: 0xff3aa0 },
  sedan: { model: 'coupe', kind: 'car', len: 4.6, rot: Math.PI / 2, maxV: 40, acc: 13, hp: 220, name: 'sedan', tint: true },
  police: { model: 'police', kind: 'car', len: 5.0, rot: Math.PI / 2, maxV: 46, acc: 16, hp: 320, name: 'patrol cruiser', siren: true, col: 0x223355 },
  fbi: { model: 'police', kind: 'car', len: 5.2, rot: Math.PI / 2, maxV: 48, acc: 17, hp: 420, name: 'federal cruiser', siren: true, tintRGB: [0.12, 0.12, 0.14], col: 0x111111 },
  army: { model: 'police', kind: 'car', len: 5.6, rot: Math.PI / 2, maxV: 38, acc: 12, hp: 700, name: 'army truck', tintRGB: [0.28, 0.33, 0.2], col: 0x3a4a2a },
  nightcar: { model: 'nightcar', kind: 'car', len: 5.8, rot: Math.PI / 2, maxV: 62, acc: 24, hp: 1400, name: 'Night-Raven', guns: true, boost: true, col: 0x111111 },
  heli: { model: 'heli', kind: 'heli', len: 12, rot: Math.PI / 2, hp: 480, name: 'helicopter', guns: true, col: 0x1a2a5a },
  jet: { model: 'jet', kind: 'jet', len: 17, rot: Math.PI / 2, hp: 560, name: 'fighter jet', missiles: true, col: 0x777777 },
};
const VEH = { list: [], drive: null, models: {}, loading: {}, shots: [], wrecks: [], hud: null, camYaw: 0, eng: null, siren: null, sirenOn: 0 };
// whoever runs a city listens for crimes and noise here
let CRIME = (kind, pos, who) => {};
let NOISE = (pos, r) => {};

async function loadVehicleModel(key) {
  if (VEH.models[key] || !VGLB[key]) return VEH.models[key];
  if (VEH.loading[key]) return VEH.loading[key];
  VEH.loading[key] = (async () => {
    try {
      if (!GLTF_LIBS) GLTF_LIBS = Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')]);
      const [{ GLTFLoader }, { MeshoptDecoder }] = await GLTF_LIBS;
      const bin = await glbBytes(VGLB[key]), loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
      const gltf = await loader.parseAsync(bin.buffer, ''); let mesh = null; gltf.scene.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
      if (!mesh) return null; gltf.scene.updateMatrixWorld(true); const geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld); geo.computeBoundingBox();
      const bb = geo.boundingBox, L = bb.max.x - bb.min.x; const m = mesh.material; if (m.map) m.map.anisotropy = 4; m.envMapIntensity = 1.2;
      VEH.models[key] = { geo, mat: m, L, H: bb.max.y - bb.min.y };
    } catch (e) { console.warn('vehicle model ' + key, e && e.message); }
    return VEH.models[key];
  })();
  return VEH.loading[key];
}

class Vehicle {
  constructor(type, x, z, yaw = 0, o = {}) {
    const S = (this.spec = VSPEC[type]); this.type = type; this.realm = o.realm || null; this.tag = o.tag || null;
    this.pos = new THREE.Vector3(x, groundAt(x, z, 99), z); this.yaw = yaw; this.v = 0; this.vy = 0; this.vel = new THREE.Vector3(); this.pitch = 0; this.roll = 0;
    this.hp = S.hp; this.maxHp = S.hp; this.dead = false; this.driver = o.driver || null; this.enterable = o.enterable !== false; this.honkT = 0; this.flash = 0; this.siren = false; this.gunT = 0;
    const g = (this.g = new THREE.Group()); scene.add(g);
    // a box stand-in until the model lands
    const L = S.len, W = S.kind === 'jet' ? L * 0.6 : S.kind === 'heli' ? L * 0.22 : L * 0.42, H = S.kind === 'car' ? L * 0.28 : L * 0.25;
    this.stand = new THREE.Mesh(new THREE.BoxGeometry(W, H, L), new THREE.MeshStandardMaterial({ color: S.col || 0x888888, roughness: 0.4, metalness: 0.5 })); this.stand.position.y = H / 2; g.add(this.stand);
    this.body = null; this.tintRGB = S.tintRGB || (S.tint ? [rr(0.2, 1), rr(0.2, 1), rr(0.2, 1)] : null);
    if (S.kind === 'heli') { const r = (this.rotor = new THREE.Group()); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, L * 0.46), new THREE.MeshStandardMaterial({ color: 0x222222 })); b.position.z = L * 0.23; const h = new THREE.Group(); h.rotation.y = i * Math.PI / 2; h.add(b); r.add(h); } const disc = new THREE.Mesh(new THREE.CircleGeometry(L * 0.47, 32), new THREE.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide })); disc.rotation.x = -Math.PI / 2; r.add(disc); r.position.y = L * 0.34; g.add(r); }
    if (S.siren) { this.lights = [0xff2020, 0x2050ff].map((c, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: c, toneMapped: false, transparent: true })); m.position.set(i ? 0.45 : -0.45, L * 0.33, -0.2); g.add(m); return m; }); }
    // headlights
    if (S.kind === 'car') for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 1.9, 1.6), toneMapped: false })); h.position.set(s * W * 0.33, H * 0.5, L * 0.49); g.add(h); }
    loadVehicleModel(S.model).then((m) => { if (m && !this.dead) this.dress(m); });
    VEH.list.push(this); this.place();
  }
  dress(m) {
    const S = this.spec, k = S.len / m.L; let mat = m.mat;
    if (this.tintRGB) { mat = m.mat.clone(); mat.color = new THREE.Color(...this.tintRGB); }
    const body = new THREE.Mesh(m.geo, mat); body.scale.setScalar(k); body.rotation.y = S.rot; body.castShadow = true; body.receiveShadow = true;
    this.g.add(body); this.body = body; this.stand.visible = false; this.H = m.H * k;
    if (this.rotor) this.rotor.position.y = this.H * 0.98; if (this.lights) for (const l of this.lights) l.position.y = this.H + 0.05;
  }
  get R() { return this.spec.kind === 'car' ? this.spec.len * 0.3 : this.spec.len * 0.22; }
  place() { this.g.position.copy(this.pos); this.g.rotation.set(this.pitch, this.yaw, this.roll, 'YXZ'); }
  damage(n, by) {
    if (this.dead) return; this.hp -= n; this.flash = 1;
    if (this.hp <= 0) this.explode(by);
  }
  explode(by) {
    if (this.dead) return; this.dead = true; this.hp = 0; this.v = 0;
    boom(this.pos.clone().add(_v.set(0, 1, 0)), this.spec.len * 0.9, 90, by === 'player' ? 'player' : null);
    this.g.traverse((o) => { if (o.isMesh && o.material && o.material.color) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.12); } });
    if (this.driver === 'player') { exitVehicle(true); heroHurt(30, this.pos.x, this.pos.z); }
    this.driver = null; VEH.wrecks.push({ v: this, t: 0 });
    if (by === 'player') CRIME(this.tag === 'law' ? 'copcar' : 'wreck', this.pos, this);
  }
  remove() { scene.remove(this.g); const i = VEH.list.indexOf(this); if (i >= 0) VEH.list.splice(i, 1); if (VEH.drive === this) exitVehicle(); }
  fwd(out = _v) { return out.set(Math.sin(this.yaw) * Math.cos(this.pitch), -Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)); }
}

// ---------------------------------------------------------------- explosions and shots
const VFIRE = { list: [] };
function boom(p, R, dmg, by) {
  sparks(p, 60, [2.2, 0.9, 0.2]); sparks(p, 30, [1.6, 1.6, 1.4]); shake(clamp(0.9 - player.pos.distanceTo(p) / 80, 0.1, 0.9)); sfx('boom');
  const fl = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.1, 0.3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  fl.position.copy(p); scene.add(fl); VFIRE.list.push({ m: fl, t: 0, R });
  for (const e of ENEMIES) if (e.active && !e.dead) { const d = e.pos.distanceTo(p); if (d < R) { const dx = e.pos.x - p.x, dz = e.pos.z - p.z, l = Math.hypot(dx, dz) || 1; e.hurt(Math.round(dmg * (1 - d / R) + 10), dx / l, dz / l, 2.2, true, true); if (by === 'player' && e.dead && e.T.lawful) CRIME('killcop', e.pos, e); } }
  for (const v of VEH.list) if (!v.dead) { const d = v.pos.distanceTo(p); if (d < R + v.R) v.damage(dmg * (1 - d / (R + v.R)) + 20, by); }
  if (typeof CROWD !== 'undefined') for (const w of CROWD.list) if (w.alive && w.pos.distanceTo(p) < R) w.kill(by);
  if (!VEH.drive && player.pos.distanceTo(p) < R * 0.8) heroHurt(Math.round(dmg * 0.4 * (1 - player.pos.distanceTo(p) / R)), p.x, p.z);
  NOISE(p, 90);
}
// a shot: a tracer (instant) or a missile (flies)
function fireTracer(from, dir, range, dmg, by, rgb = [2.2, 1.6, 0.6]) {
  const to = from.clone().addScaledVector(dir, range); let hit = null, hd = range;
  for (const e of ENEMIES) { if (!e.active || e.dead) continue; const c = _v.set(e.pos.x, (e.visY ?? e.pos.y) + 1, e.pos.z), t = c.clone().sub(from).dot(dir); if (t < 0 || t > hd) continue; const q = from.clone().addScaledVector(dir, t); if (q.distanceTo(c) < 1.1) { hd = t; hit = e; } }
  let hv = null; for (const v of VEH.list) { if (v.dead || v === VEH.drive) continue; const t = v.pos.clone().sub(from).dot(dir); if (t < 0 || t > hd) continue; const q = from.clone().addScaledVector(dir, t); if (q.distanceTo(v.pos) < v.R + 0.8) { hd = t; hv = v; hit = null; } }
  to.copy(from).addScaledVector(dir, hd); spawnStreak(from, to, rgbCol(rgb, 1.2), 0.12, 0.05); sparks(to, 5, rgb);
  if (hit) { const dx = dir.x, dz = dir.z, l = Math.hypot(dx, dz) || 1; hit.hurt(dmg, dx / l, dz / l, 0.3, false, false); if (by === 'player' && hit.T.lawful) CRIME(hit.dead ? 'killcop' : 'hitcop', hit.pos, hit); }
  if (hv) hv.damage(dmg * 0.8, by);
  if (typeof CROWD !== 'undefined') for (const w of CROWD.list) { if (!w.alive) continue; const t = w.pos.clone().sub(from).dot(dir); if (t < 0 || t > hd) continue; if (from.clone().addScaledVector(dir, t).distanceTo(_v.set(w.pos.x, w.pos.y + 1, w.pos.z)) < 0.9) w.kill(by); }
}
function fireMissile(from, dir, by) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.6, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 1.6, 1.2), toneMapped: false })); m.position.copy(from); m.quaternion.setFromUnitVectors(_v.set(0, 1, 0), dir); scene.add(m);
  VEH.shots.push({ m, p: from.clone(), v: dir.clone().multiplyScalar(110), t: 0, by }); sfx('missile');
}

// ---------------------------------------------------------------- getting in and out
function enterVehicle(v) {
  if (v.dead || VEH.drive) return;
  if (v.driver === 'ai') { v.driver = null; v.v = 0; if (v.onJack) v.onJack(v); CRIME('carjack', v.pos, v); toast(`You pull the driver out of the ${v.spec.name}.`); }
  if (v.tag === 'law') CRIME('stealcop', v.pos, v);
  if (v.tag === 'base') CRIME('stealjet', v.pos, v);
  VEH.drive = v; v.driver = 'player'; COMBAT.atk = null; COMBAT.lock = null; sheathe(true); player.mode = 'stand';
  VEH.savedDist = cam.dist; cam.dist = v.spec.kind === 'jet' ? 26 : v.spec.kind === 'heli' ? 20 : v.spec.len * 1.4 + 4; VEH.camYaw = v.yaw + Math.PI;
  player.ch.root.visible = false; sfx('door');
  const S = v.spec, help = S.kind === 'heli' ? 'W/S fly · A/D turn · Space climb · C descend · Attack fires' : S.kind === 'jet' ? 'W throttle · S brake · A/D turn · Space pull up · C dive · Attack fires missiles' : `W/S drive · A/D steer · Space handbrake${S.boost ? ' · Shift boost' : ''}${S.guns ? ' · Attack fires' : ''}${S.siren ? ' · H siren' : ''}`;
  toast(`${S.name[0].toUpperCase() + S.name.slice(1)}. ${help} · E get out`);
}
function exitVehicle(thrown) {
  const v = VEH.drive; if (!v) return; VEH.drive = null; v.driver = null;
  const side = v.spec.kind === 'jet' ? 5 : v.spec.kind === 'heli' ? 3.2 : 2.4, rx = Math.cos(v.yaw) * side, rz = -Math.sin(v.yaw) * side;
  let x = v.pos.x + rx, z = v.pos.z + rz; const gy = groundAt(x, z, v.pos.y + 2);
  if (v.spec.kind !== 'car' && v.pos.y - gy > 3) { x = v.pos.x; z = v.pos.z; } // bail out of a flying craft: drop straight down
  window.__game.teleport(x, z, Math.max(gy, v.pos.y - 1)); player.yaw = v.yaw; player.ch.root.visible = true; cam.dist = VEH.savedDist || 5.2; if (!thrown) sfx('door');
  if (v.spec.kind !== 'car' && v.pos.y - groundAt(v.pos.x, v.pos.z, v.pos.y) > 4) v.falling = true;
}

// ---------------------------------------------------------------- driving and flying
const _vk = (c) => !!KEYS[c];
function vInput() {
  const t = TOUCHIN.mag > 0.2;
  return { f: (_vk('KeyW') || _vk('ArrowUp') ? 1 : 0) - (_vk('KeyS') || _vk('ArrowDown') ? 1 : 0) + (t ? -TOUCHIN.y : 0), s: (_vk('KeyD') || _vk('ArrowRight') ? 1 : 0) - (_vk('KeyA') || _vk('ArrowLeft') ? 1 : 0) + (t ? TOUCHIN.x : 0), up: _vk('Space') || TOUCH_FLY.up, down: _vk('KeyC') || _vk('ControlLeft') || TOUCH_FLY.down, boost: _vk('ShiftLeft') || _vk('ShiftRight') || TOUCHIN.run };
}
const _vA = new THREE.Vector3(), _vB = new THREE.Vector3();
function driveCar(v, dt, I) {
  const S = v.spec, top = S.maxV * (I.boost && S.boost ? 1.45 : 1);
  if (I.f > 0.1) v.v += S.acc * I.f * dt * (v.v < 0 ? 2.2 : 1); else if (I.f < -0.1) v.v += S.acc * I.f * dt * (v.v > 0 ? 2.4 : 0.6);
  else v.v -= Math.sign(v.v) * Math.min(Math.abs(v.v), 4 * dt);
  if (I.up) v.v -= Math.sign(v.v) * Math.min(Math.abs(v.v), 26 * dt);
  v.v = clamp(v.v, -12, top);
  const steer = clamp(I.s, -1, 1) * (1.9 - Math.min(1, Math.abs(v.v) / 40) * 1.05) * clamp(Math.abs(v.v) / 5, 0, 1) * Math.sign(v.v || 1) * (I.up ? 1.5 : 1);
  v.yaw -= steer * dt; v.roll += (steer * clamp(v.v / 40, -1, 1) * 0.06 - v.roll) * Math.min(1, dt * 6);
  if (I.boost && S.boost && v.v > 20) sparks(_vA.set(v.pos.x - Math.sin(v.yaw) * S.len * 0.5, v.pos.y + 0.8, v.pos.z - Math.cos(v.yaw) * S.len * 0.5), 2, [2, 0.8, 0.3]);
}
function moveCar(v, dt) {
  const S = v.spec, f = v.fwd(_vA); f.y = 0; f.normalize();
  const ox = v.pos.x, oz = v.pos.z;
  v.pos.x += f.x * v.v * dt; v.pos.z += f.z * v.v * dt;
  // two circles, nose and tail, keep it out of walls
  let push = 0;
  for (const s of [0.28, -0.28]) { _vB.set(v.pos.x + f.x * S.len * s, v.pos.y, v.pos.z + f.z * S.len * s); const bx = _vB.x, bz = _vB.z; collideCircle(_vB, S.len * 0.22, 1.4); const dx = _vB.x - bx, dz = _vB.z - bz; if (dx || dz) { v.pos.x += dx; v.pos.z += dz; push += Math.hypot(dx, dz); } }
  if (push > 0.02) { const hit = Math.abs(v.v); if (hit > 14) { v.damage(hit * 1.2); shake(Math.min(0.6, hit / 60)); sfx('crash'); sparks(_vB, 14, [1.6, 1.2, 0.8]); } v.v *= hit > 6 ? -0.25 : 0.6; }
  const gy = groundAt(v.pos.x, v.pos.z, v.pos.y + 1.2); v.pos.y += (gy - v.pos.y) * Math.min(1, dt * 12);
  // other cars, people and foes
  for (const o of VEH.list) { if (o === v || o.dead || o.spec.kind !== 'car') continue; const dx = v.pos.x - o.pos.x, dz = v.pos.z - o.pos.z, d = Math.hypot(dx, dz), m = v.R + o.R; if (d < m && d > 0.01) { const k = (m - d) / d; v.pos.x += dx * k * 0.5; v.pos.z += dz * k * 0.5; o.pos.x -= dx * k * 0.5; o.pos.z -= dz * k * 0.5; const rel = Math.abs(v.v - o.v * Math.cos(o.yaw - v.yaw)); if (rel > 12) { v.damage(rel); o.damage(rel * 1.3, v.driver === 'player' ? 'player' : null); sfx('crash'); } if (o.driver === 'ai') { o.v *= 0.3; o.honkT = 1.5; } v.v *= 0.7; } }
  if (Math.abs(v.v) > 6) {
    for (const e of ENEMIES) { if (!e.active || e.dead) continue; const d = Math.hypot(e.pos.x - v.pos.x, e.pos.z - v.pos.z); if (d < v.R + 0.6 && Math.abs(e.pos.y - v.pos.y) < 2.5) { const n = Math.round(Math.abs(v.v) * 4.5); e.hurt(n, f.x, f.z, 3, true, true); if (v.driver === 'player' && e.T.lawful) CRIME(e.dead ? 'killcop' : 'hitcop', e.pos, e); v.v *= 0.85; } }
    if (typeof CROWD !== 'undefined') for (const w of CROWD.list) if (w.alive && Math.hypot(w.pos.x - v.pos.x, w.pos.z - v.pos.z) < v.R + 0.5) { if (Math.abs(v.v) > 9) w.kill(v.driver === 'player' ? 'player' : null, f); else w.shove(f); }
    if (v.driver !== 'player' && !VEH.drive && Math.hypot(player.pos.x - v.pos.x, player.pos.z - v.pos.z) < v.R + 0.5 && Math.abs(player.pos.y - v.pos.y) < 2) { heroHurt(Math.round(Math.abs(v.v) * 1.5), v.pos.x, v.pos.z); v.v *= 0.2; }
  }
  if (Math.hypot(v.pos.x - ox, v.pos.z - oz) > 30) { v.pos.x = ox; v.pos.z = oz; v.v = 0; } // never tunnel
}
function flyHeli(v, dt, I) {
  const f = v.fwd(_vA); f.y = 0; f.normalize();
  v.vel.x += f.x * I.f * 18 * dt; v.vel.z += f.z * I.f * 18 * dt; v.vel.x *= Math.pow(0.55, dt); v.vel.z *= Math.pow(0.55, dt);
  v.vy += ((I.up ? 9 : 0) - (I.down ? 9 : 0)) * dt; v.vy *= Math.pow(0.3, dt);
  v.yaw -= I.s * 1.5 * dt; v.pitch += (I.f * 0.22 - v.pitch) * Math.min(1, dt * 3); v.roll += (I.s * 0.18 - v.roll) * Math.min(1, dt * 3);
}
function moveAir(v, dt) {
  const S = v.spec;
  if (S.kind === 'jet') { const f = v.fwd(_vA); v.vel.copy(f).multiplyScalar(v.v); if (v.v < 45) v.vel.y = Math.min(v.vel.y, 0); }
  if (S.kind === 'heli' || v.falling) v.vel.y = v.vy;
  if (v.falling) { v.vy -= 20 * dt; v.vel.x *= 0.99; v.vel.z *= 0.99; v.roll += dt * 1.5; }
  v.pos.addScaledVector(v.vel, dt);
  const gy = groundAt(v.pos.x, v.pos.z, v.pos.y + 1);
  if (v.pos.y < gy) { const impact = -v.vel.y; v.pos.y = gy; if (v.falling || impact > 14 || (S.kind === 'jet' && v.v > 60 && v.pitch > 0.2)) { v.falling = false; v.explode(v.driver === 'player' ? 'player' : null); return; } v.vy = Math.max(0, v.vy); if (S.kind === 'jet') v.pitch = Math.min(v.pitch, 0); }
  v.pos.y = Math.min(v.pos.y, 260);
  if (v.pos.y - gy > 0.5) { const b = _vB.copy(v.pos); collideCircle(b, S.len * 0.3, S.len * 0.3); if (b.distanceToSquared(v.pos) > 0.01) { if (S.kind === 'jet' && v.v > 40) { v.explode(v.driver === 'player' ? 'player' : null); return; } v.pos.copy(b); v.vel.multiplyScalar(-0.3); v.damage(30); sfx('crash'); } }
}
function flyJet(v, dt, I) {
  if (I.f > 0.1) v.v += 22 * dt; else if (I.f < -0.1) v.v -= 26 * dt; v.v = clamp(v.v, 0, 150);
  const air = v.pos.y - groundAt(v.pos.x, v.pos.z, v.pos.y + 1) > 1.5, lift = clamp((v.v - 40) / 30, 0, 1);
  v.yaw -= I.s * (air ? 0.9 : 0.6) * dt * (air ? 1 : clamp(v.v / 20, 0, 1)); v.roll += ((air ? I.s * 0.7 : 0) - v.roll) * Math.min(1, dt * 3);
  const want = I.up ? -0.5 * lift : I.down && air ? 0.45 : 0; v.pitch += (want - v.pitch) * Math.min(1, dt * 1.6);
  if (!air && v.pitch > 0) v.pitch = 0;
}

// ---------------------------------------------------------------- the player's craft
const _updatePlayerVeh = updatePlayer;
updatePlayer = function (dt) {
  const v = VEH.drive; if (!v) return _updatePlayerVeh(dt);
  const I = UI_STATE.dialog || COMBAT.dead ? { f: 0, s: 0 } : vInput(), S = v.spec;
  if (S.kind === 'car') driveCar(v, dt, I); else if (S.kind === 'heli') flyHeli(v, dt, I); else flyJet(v, dt, I);
  player.pos.set(v.pos.x, v.pos.y + 0.6, v.pos.z); player.vel.set(0, 0, 0); player.yaw = v.yaw; player.onGround = true;
  player.ch.root.position.copy(player.pos); player.ch.root.visible = false;
  VEH.camYaw += angDiff(VEH.camYaw, v.yaw + Math.PI) * Math.min(1, dt * (Math.abs(v.v) > 3 || S.kind !== 'car' ? 2.6 : 0.4));
  if (!VEH.mouseT || COMBAT.now - VEH.mouseT > 1.2) cam.yaw += angDiff(cam.yaw, VEH.camYaw) * Math.min(1, dt * 3);
};
addEventListener('mousemove', (e) => { if (VEH.drive && (e.movementX || e.buttons)) VEH.mouseT = COMBAT.now; });
const _attackVeh = attack;
attack = function (kind) {
  const v = VEH.drive; if (!v) return _attackVeh(kind);
  if (v.gunT > 0) return;
  const S = v.spec, f = v.fwd(new THREE.Vector3()).normalize();
  if (S.guns) { v.gunT = 0.09; for (const s of [-1, 1]) { const o = v.pos.clone().add(_v.set(Math.cos(v.yaw) * s * 0.9, (v.H || 1.4) * 0.5, -Math.sin(v.yaw) * s * 0.9)).addScaledVector(f, S.len * 0.5); const aim = f.clone(); if (COMBAT.lock && !COMBAT.lock.dead) aim.copy(COMBAT.lock.pos).add(_v.set(0, 1, 0)).sub(o).normalize(); fireTracer(o, aim, 90, S.kind === 'heli' ? 18 : 22, 'player'); } sfx('vgun'); NOISE(v.pos, 70); }
  else if (S.missiles) { v.gunT = 0.5; fireMissile(v.pos.clone().addScaledVector(f, S.len * 0.6).add(_v.set(0, -0.5, 0)), f, 'player'); }
  else { v.gunT = 0.6; sfx('horn'); NOISE(v.pos, 25); }
};
addEventListener('keydown', (e) => { if (e.code === 'KeyH' && VEH.drive && VEH.drive.spec.siren && !e.repeat) { VEH.drive.siren = !VEH.drive.siren; e.stopImmediatePropagation(); } }, true);
const _heroHurtVeh = heroHurt;
heroHurt = function (dmg, fx, fz) { if (VEH.drive) { VEH.drive.damage(dmg * 1.6); return; } return _heroHurtVeh(dmg, fx, fz); };
// E: get in, get out
const _findInteractVeh = findInteract;
findInteract = function () {
  if (VEH.drive) return { label: `Get out of the ${VEH.drive.spec.name}`, veh: VEH.drive, exit: true };
  const b = _findInteractVeh(); let best = null, bd = 1e9;
  for (const v of VEH.list) { if (v.dead || !v.enterable || v.driver === 'player' || v.falling) continue; const d = Math.hypot(v.pos.x - player.pos.x, v.pos.z - player.pos.z); if (d < v.R + 2.4 && Math.abs(v.pos.y - player.pos.y) < 3 && d < bd) { bd = d; best = v; } }
  if (best && (!b || bd < best.R + 1.2)) return { label: best.driver === 'ai' ? `Take the ${best.spec.name}` : `Get in the ${best.spec.name}`, veh: best };
  return b;
};
const _interactVeh = interact;
interact = function () { const it = PROMPT_TARGET; if (it && it.veh && !UI_STATE.dialog) { if (it.exit) exitVehicle(); else enterVehicle(it.veh); return; } return _interactVeh(); };

// ---------------------------------------------------------------- sound
const _sfxVeh = sfx;
sfx = function (name) {
  if (!AUD.ctx) return _sfxVeh(name);
  if (name === 'boom') { noiseBurst(1.6, 0.7, 260); noiseBurst(0.5, 0.5, 1400, 'bandpass'); tone(42, 1.4, 0.35, 'sawtooth', 0.5); return; }
  if (name === 'crash') { noiseBurst(0.35, 0.45, 900, 'bandpass'); tone(90, 0.3, 0.16, 'square', 0.5); return; }
  if (name === 'vgun') { noiseBurst(0.08, 0.25, 2400, 'bandpass'); tone(160, 0.06, 0.08, 'square', 0.5); return; }
  if (name === 'gun') { noiseBurst(0.12, 0.3, 2000, 'bandpass'); noiseBurst(0.3, 0.15, 400); return; }
  if (name === 'missile') { noiseBurst(0.9, 0.3, 700); tone(300, 0.8, 0.07, 'sawtooth', 2); return; }
  if (name === 'horn') { tone(392, 0.45, 0.09, 'square'); tone(494, 0.45, 0.07, 'square'); return; }
  if (name === 'door') { noiseBurst(0.12, 0.2, 600); return; }
  return _sfxVeh(name);
};
function vehAudio(dt) {
  const c = AUD.ctx; if (!c) return;
  if (!VEH.eng) { const g = c.createGain(); g.gain.value = 0; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 40; const o2 = c.createOscillator(); o2.type = 'square'; o2.frequency.value = 20; o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(AUD.master); o.start(); o2.start(); VEH.eng = { g, o, o2, lp };
    const sg = c.createGain(); sg.gain.value = 0; const so = c.createOscillator(); so.type = 'square'; so.frequency.value = 700; const sl = c.createBiquadFilter(); sl.type = 'lowpass'; sl.frequency.value = 2000; so.connect(sl); sl.connect(sg); sg.connect(AUD.master); so.start(); VEH.siren = { g: sg, o: so }; }
  const v = VEH.drive, now = c.currentTime;
  if (v && !v.dead) { const S = v.spec, k = S.kind === 'car' ? Math.abs(v.v) / S.maxV : S.kind === 'heli' ? 0.5 + Math.min(0.5, v.vel.length() / 60) : v.v / 150;
    const base = S.kind === 'heli' ? 18 : S.kind === 'jet' ? 90 : 38; VEH.eng.o.frequency.setTargetAtTime(base + k * (S.kind === 'jet' ? 260 : 120), now, 0.08); VEH.eng.o2.frequency.setTargetAtTime((base + k * 120) / 2, now, 0.08); VEH.eng.lp.frequency.setTargetAtTime(500 + k * 2200, now, 0.1); VEH.eng.g.gain.setTargetAtTime(AUD.muted ? 0 : S.kind === 'heli' ? 0.14 : 0.07 + k * 0.06, now, 0.1);
    if (S.kind === 'heli') VEH.eng.g.gain.setValueCurveAtTime && VEH.eng.lp.frequency.setTargetAtTime(300 + 300 * (Math.sin(COMBAT.now * 70) > 0 ? 1 : 0.4), now, 0.01); }
  else VEH.eng.g.gain.setTargetAtTime(0, now, 0.15);
  let sd = 1e9; for (const o of VEH.list) if (o.siren && !o.dead) sd = Math.min(sd, o.pos.distanceTo(player.pos));
  const sv = sd < 160 && !AUD.muted ? 0.05 * (1 - sd / 160) : 0; VEH.siren.g.gain.setTargetAtTime(sv, now, 0.1); VEH.siren.o.frequency.setTargetAtTime(Math.sin(COMBAT.now * 3) > 0 ? 960 : 720, now, 0.02);
}

// ---------------------------------------------------------------- per frame
function updateVehicles(dt) {
  const here = realmAt(player.pos.x, player.pos.z);
  for (const v of VEH.list) {
    const near = v === VEH.drive || (v.realm ? v.realm === here : !here) && v.pos.distanceTo(player.pos) < 420;
    v.g.visible = near; if (!near) continue;
    v.gunT -= dt; v.flash = Math.max(0, v.flash - dt * 4);
    if (!v.dead) {
      if (v.driver === 'ai' && v.ai) v.ai(v, dt);
      const S = v.spec;
      if (S.kind === 'car') { if (v !== VEH.drive && v.driver !== 'ai') v.v -= Math.sign(v.v) * Math.min(Math.abs(v.v), 8 * dt); moveCar(v, dt); }
      else { if (v !== VEH.drive && !v.falling && v.driver !== 'ai') { v.vel.multiplyScalar(Math.pow(0.5, dt)); if (S.kind === 'jet') v.v = Math.max(0, v.v - 20 * dt); } moveAir(v, dt); }
      if (v.rotor) v.rotor.rotation.y += dt * (v.driver || v.pos.y - groundAt(v.pos.x, v.pos.z, v.pos.y) > 1 ? 32 : 2);
      if (v.lights) { const on = v.siren; v.lights[0].visible = v.lights[1].visible = on || v.tag === 'law'; const ph = Math.sin(COMBAT.now * 14) > 0; v.lights[0].material.opacity = on ? (ph ? 1 : 0.15) : 0.3; v.lights[1].material.opacity = on ? (ph ? 0.15 : 1) : 0.3; }
      if (v.hp < v.maxHp * 0.3 && rand() < dt * 8) sparks(_vA.set(v.pos.x, v.pos.y + (v.H || 1.4), v.pos.z), 2, [0.5, 0.5, 0.5]);
    }
    v.place();
  }
  for (let i = VEH.wrecks.length - 1; i >= 0; i--) { const W = VEH.wrecks[i]; W.t += dt; if (W.t < 8 && rand() < dt * 10) sparks(_vA.set(W.v.pos.x, W.v.pos.y + 1.2, W.v.pos.z), 3, [1.8, 0.6, 0.15]); if (W.t > 40 && W.v.pos.distanceTo(player.pos) > 60) { W.v.remove(); VEH.wrecks.splice(i, 1); } }
  for (let i = VFIRE.list.length - 1; i >= 0; i--) { const F = VFIRE.list[i]; F.t += dt; const k = F.t / 0.6; F.m.scale.setScalar(F.R * (0.3 + k)); F.m.material.opacity = Math.max(0, 1 - k); if (k >= 1) { scene.remove(F.m); F.m.geometry.dispose(); VFIRE.list.splice(i, 1); } }
  for (let i = VEH.shots.length - 1; i >= 0; i--) {
    const s = VEH.shots[i]; s.t += dt; const step = s.v.clone().multiplyScalar(dt); s.p.add(step); s.m.position.copy(s.p); sparks(s.p, 1, [1.6, 1.2, 0.8]);
    let hit = s.t > 4 || pointBlocked(s.p.x, s.p.y, s.p.z) || s.p.y < groundAt(s.p.x, s.p.z, s.p.y + 1) + 0.2;
    if (!hit) for (const e of ENEMIES) if (e.active && !e.dead && e.pos.distanceTo(s.p) < 2.4) { hit = true; break; }
    if (!hit) for (const v of VEH.list) if (!v.dead && v !== VEH.drive && v.pos.distanceTo(s.p) < v.R + 1.5) { hit = true; break; }
    if (!hit && s.target && player.pos.distanceTo(s.p) < 2.5) hit = true;
    if (hit) { boom(s.p, 9, 110, s.by); scene.remove(s.m); VEH.shots.splice(i, 1); }
  }
  // the HUD: speed and hull
  if (!VEH.hud) { const d = document.createElement('div'); d.id = 'vehHud'; d.style.cssText = 'position:fixed;right:16px;bottom:calc(120px + env(safe-area-inset-bottom));padding:8px 12px;border-radius:10px;background:rgba(8,10,14,.72);color:#f2e8d0;font:600 13px Georgia,serif;letter-spacing:.06em;z-index:6;pointer-events:none;min-width:130px'; d.hidden = true; document.body.appendChild(d); VEH.hud = d; }
  const v = VEH.drive; VEH.hud.hidden = !v;
  if (v) { const sp = v.spec.kind === 'car' ? Math.abs(v.v) : v.spec.kind === 'jet' ? v.v : v.vel.length(); VEH.hud.innerHTML = `${Math.round(sp * 3.6)} km/h${v.spec.kind !== 'car' ? ` · alt ${Math.round(v.pos.y - groundAt(v.pos.x, v.pos.z, v.pos.y))} m` : ''}<div style="height:5px;margin-top:5px;border-radius:3px;background:#222"><i style="display:block;height:100%;border-radius:3px;width:${(v.hp / v.maxHp * 100).toFixed(0)}%;background:${v.hp / v.maxHp > 0.35 ? '#7ad07a' : '#e04a3a'}"></i></div>`; }
  try { vehAudio(dt); } catch (e) { /* audio is optional */ }
}
const _updHudVeh = updateCombatHud;
updateCombatHud = function (dt) { try { updateVehicles(dt); } catch (e) { console.warn('vehicles', e); } _updHudVeh(dt); };
setTimeout(() => { if (window.__game) window.__game._veh = () => ({ VEH, VSPEC, Vehicle, enterVehicle, exitVehicle, boom, fireTracer, loadVehicleModel }); }, 0);
