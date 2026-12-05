// ===== Magic: "Thor's Judgment", a storm called down on a target. A cloud wheel forms overhead, a giant bolt strikes,
// then a barrage of bolts fills a 20 ft (6.1 m) circle: shocks, launches and stuns foes, smashes props, craters the
// ground. FP pool (blue bar). Plus airborne corpses and knocked-back foes with simple ballistic physics =====
const SPELL = { fp: 100, maxFp: 100, cost: 40, cast: null, cd: 0, fx: [], arcs: [] };
const STORM_R = 6.1;
function spellTarget() {
  const L = COMBAT.lock && !COMBAT.lock.dead ? COMBAT.lock : null; if (L) return { p: L.pos.clone(), e: L };
  const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw); let best = null, bs = 1e9;
  for (const e of ENEMIES) { if (e.dead || !e.active) continue; const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, d = Math.hypot(dx, dz); if (d > 38) continue; const dot = (dx * fx + dz * fz) / (d || 1); if (dot < 0.6) continue; const s = d * (2 - dot); if (s < bs) { bs = s; best = e; } }
  if (best) return { p: best.pos.clone(), e: best };
  // otherwise the ground where the camera looks (up to 40 m)
  const o = camera.position.clone(), dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  for (let t = 3; t < 60; t += 0.75) { const q = o.clone().addScaledVector(dir, t); if (pointBlocked(q.x, q.y, q.z) || q.y < terrainH(q.x, q.z)) { if (q.distanceTo(player.pos) > 40) break; return { p: new THREE.Vector3(q.x, groundAt(q.x, q.z, q.y + 1), q.z), e: null }; } }
  const p = player.pos.clone().add(_v.set(Math.sin(player.yaw) * 16, 0, Math.cos(player.yaw) * 16)); p.y = groundAt(p.x, p.z, p.y + 20); return { p, e: null };
}
function castStorm(at) {
  if (!UI_STATE.started || COMBAT.dead || UI_STATE.dialog || SPELL.cast || COMBAT.atk || STANDOFF.on || player.mode === 'sit') return;
  if (SPELL.fp < SPELL.cost) { floatText(player.pos.clone().add(_v.set(0, 2.3, 0)), 'Not enough FP', 'blk'); sfx('choice'); return; }
  SPELL.fp -= SPELL.cost; const tg = at ? { p: at.clone(), e: null } : spellTarget();
  SPELL.cast = { t: 0, p: tg.p, e: tg.e, bolts: 0, next: 0.95, main: false, cloud: makeStormCloud(tg.p) };
  if (!MOUNT.on) { player.yaw = COMBAT.faceYaw = Math.atan2(tg.p.x - player.pos.x, tg.p.z - player.pos.z); COMBAT.atk = { name: 'cast', t: 0, hit: true }; player.ch.play('cast', 1.3); }
  RUNEGLOW.t = 1.6; sfx('cast');
}
ATK.cast = { dur: 1.2, hit: 9, range: 0, arc: 0, mult: 0, st: 0, lunge: 0 };
COMBAT_POSES.cast = (t, v) => { const up = smooth(0, 0.35, t) * (1 - smooth(1.0, 1.25, t)); v[C.sRX] = -3.0 * up; v[C.sRZ] = -0.25; v[C.eRX] = -0.2 * up; v[C.sLX] = -1.2 * up; v[C.sLZ] = 0.6 * up; v[C.eLX] = -1.0 * up; v[C.chX] = -0.18 * up; v[C.hdX] = -0.3 * up; v[C.hipY] = 0.9; v[C.tLX] = -0.3 * up; v[C.kLX] = 0.4 * up; };
const RUNEGLOW = { t: 0 };
// ---------- visuals ----------
let CLOUD_TEX = null;
function makeStormCloud(p) {
  if (!CLOUD_TEX) { const c = makeCanvas(128), g = c.getContext('2d'); for (let i = 0; i < 40; i++) { const x = 64 + rr(-40, 40), y = 64 + rr(-30, 30), r = rr(14, 34), grd = g.createRadialGradient(x, y, 0, x, y, r); grd.addColorStop(0, 'rgba(40,44,56,0.55)'); grd.addColorStop(1, 'rgba(40,44,56,0)'); g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } CLOUD_TEX = toTex(c, true, false); }
  const grp = new THREE.Group(); grp.position.set(p.x, p.y + 38, p.z);
  for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, r = rr(4, 22); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: CLOUD_TEX, color: 0x8a90a8, transparent: true, depthWrite: false, opacity: 0, fog: false })); s.position.set(Math.cos(a) * r, rr(-3, 3), Math.sin(a) * r); s.scale.setScalar(rr(14, 24)); s.userData = { a, r, sp: rr(0.2, 0.5) * (r < 10 ? 1.6 : 1) }; grp.add(s); }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: 0x9fc8ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false, toneMapped: false })); glow.scale.setScalar(26); grp.add(glow); grp.userData.glow = glow;
  scene.add(grp); return grp;
}
const BOLT_CORE = new THREE.MeshBasicMaterial({ color: 0xf2f6ff, transparent: true, depthWrite: false, toneMapped: false, fog: false });
const BOLT_GLOW = new THREE.MeshBasicMaterial({ color: 0x6fa8ff, transparent: true, depthWrite: false, toneMapped: false, fog: false, blending: THREE.AdditiveBlending, opacity: 0.5 });
function boltPath(from, to, jag, n = 16) { const pts = []; for (let i = 0; i <= n; i++) { const t = i / n, p = from.clone().lerp(to, t); if (i > 0 && i < n) p.add(new THREE.Vector3(rr(-1, 1), rr(-0.3, 0.3), rr(-1, 1)).multiplyScalar(jag * Math.sin(t * Math.PI))); pts.push(p); } return pts; }
function spawnBolt(to, radius, life = 0.32) {
  const from = to.clone().add(_v.set(rr(-6, 6), 38, rr(-6, 6))), grp = new THREE.Group(), pts = boltPath(from, to, 4 + radius * 3, 18);
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.05);
  grp.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 70, radius, 5, false), BOLT_CORE.clone()), new THREE.Mesh(new THREE.TubeGeometry(curve, 50, radius * 3.2, 6, false), BOLT_GLOW.clone()));
  for (let b = 0; b < 3; b++) { const s = pts[4 + Math.floor(rand() * 9)], bp = [s]; for (let i = 1; i <= 5; i++) bp.push(bp[i - 1].clone().add(new THREE.Vector3(rr(-3, 3), -rr(2, 5), rr(-3, 3)))); grp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bp), 20, radius * 0.45, 4, false), BOLT_CORE.clone())); }
  scene.add(grp); SPELL.fx.push({ o: grp, t: 0, life });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.2, 48), new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(to.x, to.y + 0.15, to.z); scene.add(ring); SPELL.fx.push({ o: ring, t: 0, life: 0.6, ring: radius > 0.5 ? STORM_R : 2.4 });
  flashLight.position.copy(to).add(_v.set(0, 6, 0)); ENV.flash = Math.max(ENV.flash, (radius > 0.5 ? 0.42 : 0.18) * lerp(1, 0.55, ENV.daylight)); sparks(to.clone().add(_v.set(0, 0.3, 0)), 30, [0.75, 0.88, 1]);
}
function shockArcs(e, t) { SPELL.arcs.push({ e, t }); }
// ---------- damage ----------
function stormHit(p, r, dmg, main) {
  let hits = 0;
  for (const e of ENEMIES) {
    if (e.dead || !e.active) continue; const dx = e.pos.x - p.x, dz = e.pos.z - p.z, d = Math.hypot(dx, dz); if (d > r || Math.abs(e.pos.y - p.y) > 6) continue;
    hits++; const k = 1 - d / r * 0.5, dl = d || 1; if (!e.aggro) e.alertNow();
    e.hurt(Math.round(dmg * k), dx / dl, dz / dl, 0, main, true); shockArcs(e, 2.6); comboHit(0, 40);
    if (e.dead) { launchBody(e, dx / dl, dz / dl, main ? 13 : 8); continue; }
    if (!e.T.boss) { launchBody(e, dx / dl, dz / dl, main ? 9 : 5); e.state = 'stunned'; e.timer = 2.4; } else { e.state = 'stagger'; e.timer = 0.9; }
  }
  destructDamage(p, r, main ? 500 : 120, main ? 16 : 9);
  if (typeof allyStormGuard === 'function') allyStormGuard(p, r);
  return hits;
}
function launchBody(e, dx, dz, power) { if (e.T.boss) return; e.fly = { vx: dx * power * 0.6, vy: power * 0.9, vz: dz * power * 0.6, spin: rr(-6, 6), t: 0 }; e.ch.action = null; }
const _updEnemyMagic = Enemy.prototype.update;
Enemy.prototype.update = function (dt) {
  const f = this.fly;
  if (f && this.active) {
    f.t += dt; f.vy -= 22 * dt; this.pos.x += f.vx * dt; this.pos.z += f.vz * dt; this.pos.y += f.vy * dt; collideCircle(this.pos, this.radius, this.T.height);
    const g = groundAt(this.pos.x, this.pos.z, this.pos.y + 0.5), ch = this.ch;
    ch.setState('lie'); ch.root.rotation.set(f.spin * f.t * 0.6, this.yaw, 0, 'YXZ'); this.visY = this.pos.y; ch.root.position.set(this.pos.x, this.pos.y, this.pos.z); ch.root.visible = true; ch.animate(dt);
    if (this.pos.y <= g && f.vy < 0) { this.pos.y = g; this.fly = null; ch.root.rotation.set(0, this.yaw, 0); dustBurst(this.pos.clone().add(_v.set(0, 0.3, 0)), 6, [0.35, 0.32, 0.28]); sfx('land'); if (!this.dead && this.state !== 'stunned') knockDown(this, 2); }
    return;
  }
  _updEnemyMagic.call(this, dt);
};
// ---------- per-frame ----------
function updateMagic(dt) {
  SPELL.fp = Math.min(SPELL.maxFp, SPELL.fp + dt * 2.2); RUNEGLOW.t = Math.max(0, RUNEGLOW.t - dt);
  const S = SPELL.cast;
  if (S) {
    S.t += dt; const cl = S.cloud; cl.rotation.y += dt * 0.6;
    const form = smooth(0, 0.9, S.t), fade = 1 - smooth(3.0, 4.2, S.t);
    for (const s of cl.children) { if (s === cl.userData.glow) continue; s.material.opacity = 0.85 * form * fade; const u = s.userData; u.a += dt * u.sp; const r = u.r * (1.4 - 0.4 * form); s.position.x = Math.cos(u.a) * r; s.position.z = Math.sin(u.a) * r; }
    cl.userData.glow.material.opacity = (0.15 + 0.6 * Math.random() * form) * fade;
    if (S.e && !S.e.dead) S.p.lerp(S.e.pos, Math.min(1, dt * 4)); S.p.y = groundAt(S.p.x, S.p.z, S.p.y + 3);
    if (!S.main && S.t >= 0.95) {
      S.main = true; spawnBolt(S.p.clone(), 0.75, 0.5); slowmo(0.35, 0.3); shake(0.8); hitstop(0.06); sfx('thunderNear'); sfx('boom');
      stormHit(S.p, STORM_R, 75, true); crater(S.p.x, S.p.z, 3.2, 1.3);
    }
    if (S.main && S.t < 2.6 && S.t >= S.next) { S.next = S.t + rr(0.12, 0.24); const a = rand() * TAU, r = Math.sqrt(rand()) * STORM_R, q = new THREE.Vector3(S.p.x + Math.cos(a) * r, 0, S.p.z + Math.sin(a) * r); q.y = groundAt(q.x, q.z, S.p.y + 4); spawnBolt(q, 0.28, 0.24); stormHit(q, 2.4, 16, false); sfx(rand() < 0.5 ? 'thunderNear' : 'zap'); shake(0.25); }
    if (S.t > 4.3) { scene.remove(S.cloud); SPELL.cast = null; }
  }
  for (let i = SPELL.fx.length - 1; i >= 0; i--) {
    const f = SPELL.fx[i]; f.t += dt; const k = f.t / f.life;
    if (f.ring) { const r = 0.5 + f.ring * smooth(0, 1, k); f.o.scale.setScalar(r); f.o.material.opacity = 1 - k; }
    else f.o.traverse((m) => { if (m.material) m.material.opacity = (1 - k) * (0.5 + 0.5 * Math.random()); });
    if (k >= 1) { scene.remove(f.o); f.o.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); }); SPELL.fx.splice(i, 1); }
  }
  // crackling arcs on shocked foes
  if (!SPELL.arcLines) { SPELL.arcLines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xbfe0ff, transparent: true, toneMapped: false, blending: THREE.AdditiveBlending })); SPELL.arcLines.frustumCulled = false; scene.add(SPELL.arcLines); }
  const pts = [];
  for (let i = SPELL.arcs.length - 1; i >= 0; i--) {
    const a = SPELL.arcs[i]; a.t -= dt; if (a.t <= 0 || !a.e.active) { SPELL.arcs.splice(i, 1); continue; }
    const e = a.e; for (let k = 0; k < 4; k++) { let p = new THREE.Vector3(e.pos.x + rr(-0.4, 0.4), e.visY + rr(0.2, e.T.height), e.pos.z + rr(-0.4, 0.4)); for (let s = 0; s < 3; s++) { const q = p.clone().add(new THREE.Vector3(rr(-0.25, 0.25), rr(-0.25, 0.25), rr(-0.25, 0.25))); pts.push(p.x, p.y, p.z, q.x, q.y, q.z); p = q; } }
  }
  SPELL.arcLines.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); SPELL.arcLines.visible = pts.length > 0;
  CHARFX.glow.value = 0.6 + 0.25 * Math.sin(COMBAT.now * 3) + RUNEGLOW.t * 2.2;
}
