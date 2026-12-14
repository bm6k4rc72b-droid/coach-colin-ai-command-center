// ===== Stormflight and the grapple: free flight with a streaming cloth cape, boost dives that break the sound barrier,
// crash-through-walls physics and a ground-shaking landing; Sólgaze, twin eye-beams that scorch and topple buildings;
// and grapples that pick foes up and suplex, giant-swing or pile-drive them, or hurl them through walls. =====
const FLY = { on: false, fov0: 0, tilt: 0, boomT: 0, landT: 0, capeT: 0, wind: null, beamT: 0, beam: null, hold: null, moveI: 0, lastSpace: 0, spd: 0, ok: true };
const WR = { e: null, kind: null, t: 0, dur: 0, p0: null, yaw: 0 }; // the grapple in progress
const THROWN = []; // bodies in flight
const _fv = new THREE.Vector3(), _fw = new THREE.Vector3(), _fq = new THREE.Vector3();
const flyBlocked = () => !UI_STATE.started || UI_STATE.dialog || UI_STATE.map || UI_STATE.forge || (typeof MOUNT !== 'undefined' && MOUNT.on) || (typeof VEH !== 'undefined' && VEH.drive) || COMBAT.dead;
const camFwd = (o = new THREE.Vector3()) => o.set(-Math.sin(cam.yaw) * Math.cos(cam.pitch), -Math.sin(cam.pitch), -Math.cos(cam.yaw) * Math.cos(cam.pitch));
const inRealmXZ = (x, z) => (typeof inSolvangr === 'function' && inSolvangr(x, z)) || (typeof realmAt === 'function' && realmAt(x, z));

// ---------------------------------------------------------------- audio: wind that rises with speed, and the boom
function flyWind() {
  const ctx = AUD.ctx; if (!ctx || FLY.wind) return FLY.wind;
  const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0); let b = 0;
  for (let i = 0; i < len; i++) { b = b * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = b * 6; }
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.7; bp.frequency.value = 500;
  const g = ctx.createGain(); g.gain.value = 0; src.connect(bp); bp.connect(g); g.connect(AUD.master || ctx.destination); src.start();
  return (FLY.wind = { g, bp });
}
function sonicBoom() {
  tone(42, 0.9, 0.5, 'sine', -20); tone(70, 0.5, 0.3, 'sawtooth', -40); noiseBurst(0.7, 0.45, 260); noiseBurst(0.25, 0.3, 2400, 'highpass'); shake(0.6);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 1.1, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.8, 2.2), transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false }));
  ring.position.copy(player.pos).add(_fv.set(0, 1.1, 0)); ring.lookAt(_fw.copy(ring.position).add(_fq.set(player.vel.x, player.vy, player.vel.z))); scene.add(ring); FX_RINGS.push({ m: ring, t: 0, dur: 0.7, s: 14 });
}
const FX_RINGS = [];
function updateRings(dt) { for (let i = FX_RINGS.length - 1; i >= 0; i--) { const r = FX_RINGS[i]; r.t += dt; const k = r.t / r.dur; r.m.scale.setScalar(1 + k * r.s); r.m.material.opacity = 0.8 * (1 - k); if (k >= 1) { scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); FX_RINGS.splice(i, 1); } } }
function shockRing(p, s = 10, rgb = [1.6, 1.4, 1.1]) { const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.2, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(...rgb), transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false })); ring.rotation.x = -Math.PI / 2; ring.position.copy(p).add(_fv.set(0, 0.15, 0)); scene.add(ring); FX_RINGS.push({ m: ring, t: 0, dur: 0.6, s }); }

// ---------------------------------------------------------------- speed lines overlay
function speedLines() {
  let el = $('speedLines'); if (el) return el;
  const st = document.createElement('style'); st.textContent = `#speedLines{position:fixed;inset:-10%;pointer-events:none;z-index:4;opacity:0;background:repeating-conic-gradient(from 0deg,rgba(255,255,255,0) 0deg 2.2deg,rgba(235,242,255,.22) 2.2deg 2.55deg);-webkit-mask-image:radial-gradient(circle,transparent 30%,#000 78%);mask-image:radial-gradient(circle,transparent 30%,#000 78%)}`; document.head.appendChild(st);
  el = document.createElement('div'); el.id = 'speedLines'; document.body.appendChild(el); return el;
}

// ---------------------------------------------------------------- the cape: a Verlet cloth pinned at the shoulders
const CAPE = { N: 7, M: 12, rest: 0.115, pts: null, prev: null, mesh: null, on: false };
function capeAnchor(i, o) { const x = (i / (CAPE.N - 1) - 0.5) * 0.46; return player.ch.root.localToWorld(o.set(x, 1.43, -0.13)); }
function buildFlyCape() {
  const { N, M } = CAPE, g = new THREE.PlaneGeometry(1, 1, N - 1, M - 1), col = new Float32Array(N * M * 3);
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const k = (j * N + i) * 3, trim = j >= M - 1 || i === 0 || i === N - 1, gold = [0.75, 0.55, 0.18], red = [0.42, 0.04, 0.06]; col.set(trim ? gold : red, k); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide, roughness: 0.75, metalness: 0.05 }));
  m.frustumCulled = false; m.castShadow = true; m.visible = false; scene.add(m); CAPE.mesh = m;
  CAPE.pts = Array.from({ length: N * M }, () => new THREE.Vector3()); CAPE.prev = Array.from({ length: N * M }, () => new THREE.Vector3());
}
function capeReset() { player.ch.root.updateMatrixWorld(true); const back = _fw.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw)); for (let j = 0; j < CAPE.M; j++) for (let i = 0; i < CAPE.N; i++) { const k = j * CAPE.N + i; capeAnchor(i, CAPE.pts[k]).addScaledVector(back, j * 0.03).y -= j * CAPE.rest; CAPE.prev[k].copy(CAPE.pts[k]); } }
function updateFlyCape(dt) {
  if (!CAPE.mesh) buildFlyCape();
  const show = (FLY.on || FLY.capeT > 0) && !(typeof GEAR !== 'undefined' && GEAR.parts && GEAR.parts.cape); if (show && !CAPE.on) capeReset(); CAPE.on = show; CAPE.mesh.visible = show; if (!show) return;
  const { N, M, rest, pts, prev } = CAPE, h = Math.min(dt, 1 / 30), t = TIME;
  player.ch.root.updateMatrixWorld(true);
  const vel = _fq.set(player.vel.x, FLY.on ? player.vy : 0, player.vel.z), spd = vel.length();
  for (let j = 1; j < M; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, p = pts[k], q = prev[k], vx = (p.x - q.x) * 0.97, vy = (p.y - q.y) * 0.97, vz = (p.z - q.z) * 0.97; q.copy(p);
    const flut = Math.sin(t * 17 + j * 0.9 + i * 1.7) * Math.min(1, spd / 25) * 0.012 * j / M;
    p.x += vx + flut; p.y += vy - 9.8 * h * h + flut * 0.6; p.z += vz + flut;
  }
  for (let it = 0; it < 8; it++) {
    for (let i = 0; i < N; i++) capeAnchor(i, pts[i]);
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i;
      if (i < N - 1) relax(pts[k], pts[k + 1], rest * 0.66, j === 0);
      if (j < M - 1) relax(pts[k], pts[k + N], rest, j === 0);
    }
  }
  // keep the cloth out of the body: push points behind the back plane in the hero's own space
  const root = player.ch.root;
  for (let k = N; k < N * M; k++) { const l = root.worldToLocal(_fv.copy(pts[k])); if (l.y > 0.25 && l.y < 1.55 && Math.abs(l.x) < 0.32 && l.z > -0.15) { l.z = -0.15; root.localToWorld(l); pts[k].copy(l); } }
  const P = CAPE.mesh.geometry.attributes.position; for (let k = 0; k < N * M; k++) P.setXYZ(k, pts[k].x, pts[k].y, pts[k].z); P.needsUpdate = true; CAPE.mesh.geometry.computeVertexNormals(); CAPE.mesh.geometry.computeBoundingSphere();
}
function relax(a, b, L, pinA) { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 1e-6, f = (d - L) / d; if (pinA) { b.x -= dx * f; b.y -= dy * f; b.z -= dz * f; } else { const h = f * 0.5; a.x += dx * h; a.y += dy * h; a.z += dz * h; b.x -= dx * h; b.y -= dy * h; b.z -= dz * h; } }

// ---------------------------------------------------------------- flight
function takeOff() {
  if (FLY.on || flyBlocked() || WR.e) return false;
  FLY.on = true; FLY.boomT = 0; player.mode = 'stand'; player.onGround = false; player.vy = Math.max(player.vy, 9); if (player.seat) standUp();
  if (!FLY.fov0) FLY.fov0 = camera.fov; flyWind(); sfx('jump'); noiseBurst(0.4, 0.25, 600); shockRing(new THREE.Vector3(player.pos.x, groundAt(player.pos.x, player.pos.z, player.pos.y + 0.5), player.pos.z), 6, [1.2, 1.2, 1.3]);
  toast('Stormflight: WASD to fly where you look · Space rise · C sink · Shift boost · 7 to land'); return true;
}
function land(slam) {
  if (!FLY.on) return; FLY.on = false; FLY.capeT = 2.5; FLY.tilt = 0; player.ch.root.rotation.x = 0; if (FLY.hold) throwHeld(true);
  if (slam) superLanding();
}
function superLanding() {
  const p = player.pos.clone(), g = groundAt(p.x, p.z, p.y + 1); p.y = g;
  if (typeof worldBlast === 'function') worldBlast({ p: p.clone(), kind: 'ground', n: new THREE.Vector3(0, 1, 0) }, 5.5, 140, { force: 14 });
  dustBurst(p.clone().add(_fv.set(0, 0.3, 0)), 50, [0.5, 0.46, 0.4]); shockRing(p, 16); shake(1.1); sfx('quake'); tone(36, 1.1, 0.6, 'sine', -12); noiseBurst(0.8, 0.5, 220);
  for (const e of ENEMIES) { if (e.dead || !e.active) continue; const dx = e.pos.x - p.x, dz = e.pos.z - p.z, d = Math.hypot(dx, dz); if (d < 9) e.hurt(Math.round(70 * (1 - d / 12)), dx / (d || 1), dz / (d || 1), 6, false, true); }
  FLY.landT = 0.55; if (typeof FEEL !== 'undefined') { FEEL.slowT = 0.35; FEEL.slowK = 0.35; }
}
function colliderAt(x, y, z) { for (const c of cellAt(x, z)) if (c.on && y >= c.y0 - 0.1 && y <= c.y1 + 0.1 && insideXZ(c, x, z, 0.15)) return c; return null; }
function updateFlight(dt) {
  const ch = player.ch, k = ch.k;
  let f = (KEYS.KeyW || KEYS.ArrowUp ? 1 : 0) - (KEYS.KeyS || KEYS.ArrowDown ? 1 : 0), r = (KEYS.KeyD || KEYS.ArrowRight ? 1 : 0) - (KEYS.KeyA || KEYS.ArrowLeft ? 1 : 0);
  if (TOUCHIN.mag > 0.12) { f = -TOUCHIN.y; r = TOUCHIN.x; }
  const up = (KEYS.Space ? 1 : 0) - (KEYS.KeyC || KEYS.ControlLeft ? 1 : 0), boost = KEYS.ShiftLeft || KEYS.ShiftRight || TOUCHIN.run;
  const fw = camFwd(_fw), want = _fv.set(0, 0, 0).addScaledVector(fw, f).add(_fq.set(Math.cos(cam.yaw) * r, up, -Math.sin(cam.yaw) * r));
  if (want.lengthSq() > 1) want.normalize();
  const top = boost ? 62 : 21, rate = boost ? 1.8 : 3.2;
  player.vel.x += (want.x * top - player.vel.x) * Math.min(1, dt * rate); player.vel.z += (want.z * top - player.vel.z) * Math.min(1, dt * rate);
  player.vy += (want.y * top + (want.lengthSq() < 0.01 ? Math.sin(TIME * 2.2) * 0.35 : 0) - player.vy) * Math.min(1, dt * rate);
  player.mode = 'stand';
  const spd = Math.hypot(player.vel.x, player.vy, player.vel.z); FLY.spd = spd;
  // crash through whatever is in the way when going fast enough; otherwise stop against it
  const nx = player.pos.x + player.vel.x * dt, ny = player.pos.y + player.vy * dt, nz = player.pos.z + player.vel.z * dt;
  for (const hy of [0.4, 1.1, 1.7]) {
    const c = colliderAt(nx, ny + hy * k, nz); if (!c || ny + 0.05 >= c.y1) continue;
    const huge = c.hx > 40 || c.hz > 40;
    if (spd > 26 && !huge && typeof worldBlast === 'function') {
      worldBlast({ p: new THREE.Vector3(nx, ny + hy * k, nz), kind: 'wall', c, n: _fq.set(-player.vel.x, 0, -player.vel.z).normalize().clone() }, 3.2, 40 * spd, { force: 18 });
      shake(0.8); sfx('collapse'); tone(55, 0.5, 0.4, 'sawtooth', -30);
      if (!c.on) { player.vel.multiplyScalar(0.72); player.vy *= 0.72; break; }
    }
    player.vel.x *= -0.15; player.vel.z *= -0.15; break;
  }
  player.pos.x += player.vel.x * dt; player.pos.z += player.vel.z * dt; player.pos.y += player.vy * dt;
  collideCircle(player.pos, 0.32, playerHeight());
  if (!inRealmXZ(player.pos.x, player.pos.z)) { player.pos.x = clamp(player.pos.x, WORLD.minX + 8, WORLD.maxX - 8); player.pos.z = clamp(player.pos.z, WORLD.minZ + 8, WORLD.maxZ - 8); }
  player.pos.y = Math.min(player.pos.y, 420);
  const g = groundAt(player.pos.x, player.pos.z, player.pos.y + 0.6);
  if (player.pos.y <= g) {
    const fast = player.vy < -24; player.pos.y = g;
    if (fast || want.y <= 0) { player.vy = 0; player.onGround = true; land(fast); }
    else player.vy = Math.max(0, player.vy);
  } else player.onGround = false;
  player.air = 0;
  // sound barrier
  if (spd > 46 && FLY.boomT <= 0) { sonicBoom(); FLY.boomT = 4; } FLY.boomT -= dt; if (spd < 30) FLY.boomT = Math.min(FLY.boomT, 0);
  // face and lean into the flight
  const hs = Math.hypot(player.vel.x, player.vel.z);
  if (hs > 2) player.yaw += angDiff(player.yaw, Math.atan2(player.vel.x, player.vel.z)) * Math.min(1, dt * 8);
  else player.yaw += angDiff(player.yaw, cam.yaw + Math.PI) * Math.min(1, dt * 4);
  const elev = Math.atan2(player.vy, Math.max(hs, 0.001)), lean = clamp(Math.PI / 2 - elev, 0.1, 2.7), tgt = lerp(0.12, lean, clamp((spd - 3) / 12, 0, 1));
  FLY.tilt += (tgt - FLY.tilt) * Math.min(1, dt * 5);
  ch.setState(spd > 6 ? 'fall' : 'jump');
}
function placeFlyer(dt) {
  const ch = player.ch, k = ch.k, hc = 1.0 * k, a = FLY.tilt;
  player.visY = player.pos.y; ch.root.rotation.order = 'YXZ'; ch.root.rotation.y = player.yaw; ch.root.rotation.x = a;
  ch.root.position.set(player.pos.x - Math.sin(player.yaw) * hc * Math.sin(a), player.pos.y + hc - hc * Math.cos(a), player.pos.z - Math.cos(player.yaw) * hc * Math.sin(a));
  ch.capeZ = -0.14; ch.animate(dt);
}
function flightFeel(dt) {
  const spd = FLY.on ? FLY.spd : 0, w = FLY.wind;
  if (w && AUD.ctx) { w.g.gain.value += (clamp(spd / 60, 0, 1) * 0.32 * (AUD.muted ? 0 : 1) - w.g.gain.value) * Math.min(1, dt * 4); w.bp.frequency.value = 300 + spd * 28; }
  if (FLY.fov0) { const tf = FLY.fov0 + (FLY.on ? clamp((spd - 18) / 40, 0, 1) * 16 : 0); if (Math.abs(camera.fov - tf) > 0.05) { camera.fov += (tf - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix(); } }
  const sl = speedLines(), op = FLY.on ? clamp((spd - 24) / 34, 0, 0.85) : 0; sl.style.opacity = op.toFixed(3); if (op > 0) sl.style.transform = `rotate(${(Math.random() * 6).toFixed(2)}deg) scale(${1 + Math.random() * 0.04})`;
  if (FLY.on && spd > 30 && rand() < 0.5) PFX.spark.emit(player.pos.x + rr(-0.6, 0.6), player.pos.y + 1 + rr(-0.6, 0.6), player.pos.z + rr(-0.6, 0.6), -player.vel.x * 0.1, -player.vy * 0.1, -player.vel.z * 0.1, 0.8, 0.9, 1.2, 0.35);
}

// ---------------------------------------------------------------- Sólgaze: twin eye-beams
function beamMesh() {
  const mk = (r, rgb, o) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 8, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(...rgb), transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); m.frustumCulled = false; scene.add(m); return m; };
  return { core: [mk(0.035, [3.2, 1.6, 1.2], 1), mk(0.035, [3.2, 1.6, 1.2], 1)], glow: [mk(0.14, [2.4, 0.3, 0.15], 0.4), mk(0.14, [2.4, 0.3, 0.15], 0.4)], hit: glowSprite([3, 0.9, 0.3], 1.8) };
}
function setBeam(m, a, b) { const d = _fq.copy(b).sub(a), L = d.length(); m.position.copy(a).addScaledVector(d, 0.5); m.scale.set(1, L, 1); m.quaternion.setFromUnitVectors(_fw.set(0, 1, 0), d.normalize()); m.visible = true; }
function updateBeam(dt) {
  const on = KEYS.Digit8 && !flyBlocked() && !WR.e;
  if (!on) { if (FLY.beam) { for (const m of [...FLY.beam.core, ...FLY.beam.glow]) m.visible = false; FLY.beam.hit.visible = false; } return; }
  if (!FLY.beam) FLY.beam = beamMesh();
  const tg = typeof aimTarget === 'function' ? aimTarget(140) : { p: camFwd().multiplyScalar(60).add(camera.position), kind: 'air' };
  if (!FLY.on && tg.p) { player.yaw = Math.atan2(tg.p.x - player.pos.x, tg.p.z - player.pos.z); if (typeof COMBAT !== 'undefined') COMBAT.faceYaw = player.yaw; }
  const root = player.ch.root; root.updateMatrixWorld(true);
  const flick = 1 + Math.sin(TIME * 60) * 0.25;
  [-0.034, 0.034].forEach((x, i) => { const eye = root.localToWorld(new THREE.Vector3(x, 1.635, 0.105)); setBeam(FLY.beam.core[i], eye, tg.p); setBeam(FLY.beam.glow[i], eye, tg.p); FLY.beam.glow[i].scale.x = FLY.beam.glow[i].scale.z = flick; });
  const air = tg.kind === 'air'; FLY.beam.hit.position.copy(tg.p); FLY.beam.hit.visible = !air; FLY.beam.hit.scale.setScalar(1.6 + Math.random() * 0.8);
  FLY.beamT -= dt; if (FLY.beamT > 0) return; FLY.beamT = 0.08;
  if (!air) sparks(tg.p, 6, [2.6, 0.8, 0.3]); noiseBurst(0.09, 0.06, 3200, 'highpass'); tone(120 + Math.random() * 30, 0.09, 0.05, 'sawtooth');
  if (tg.kind === 'foe' && tg.e) { const e = tg.e, dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, d = Math.hypot(dx, dz) || 1; e.hurt(e.T.boss ? 7 : 11, dx / d, dz / d, 0.3, false, false); }
  else if (tg.kind !== 'air' && typeof worldBlast === 'function' && (FLY.beamN = (FLY.beamN || 0) + 1) % 4 === 0) worldBlast(tg, 0.9, 44, { noCrater: true, force: 4 }); // a scorch and a bite out of the wall every third of a second
}

// ---------------------------------------------------------------- grapples and throws
function grabTarget(r) { let best = null, bd = r; for (const e of ENEMIES) { if (e.dead || !e.active || e.held) continue; const d = Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z) + Math.abs(e.pos.y - player.pos.y) * 0.5; if (d < bd) { bd = d; best = e; } } return best; }
function grab() {
  if (flyBlocked()) return;
  if (FLY.hold) { throwHeld(); return; }
  if (WR.e) return;
  const e = grabTarget(FLY.on ? 4.5 : 3.4); if (!e) { toast('Nothing close enough to grab.'); return; }
  if (e.T.boss || (e.T.radius || 0) > 1.5) { const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, d = Math.hypot(dx, dz) || 1; e.hurt(45, dx / d, dz / d, 4, false, true); shake(0.4); sfx('hit'); toast('Too heavy to lift, so you plant a boot in it instead.'); return; }
  e.held = true; e.state = 'stagger'; e.heldRot = 0; COMBAT.lock = null; sfx('hit'); noiseBurst(0.15, 0.2, 500);
  if (FLY.on) { FLY.hold = e; toast('You have them. 9 to hurl them where you look.'); return; }
  const kind = ['suplex', 'swing', 'slam'][FLY.moveI++ % 3];
  Object.assign(WR, { e, kind, t: 0, dur: { suplex: 0.95, swing: 1.35, slam: 1.15 }[kind], p0: player.pos.clone(), yaw: Math.atan2(e.pos.x - player.pos.x, e.pos.z - player.pos.z) });
  player.yaw = WR.yaw; floatText(player.pos.clone().add(_fv.set(0, 2.3, 0)), { suplex: 'Suplex!', swing: 'Giant swing!', slam: 'Pile-driver!' }[kind], 'crit');
}
function throwHeld(drop) {
  const e = FLY.hold || WR.e; if (!e) return; FLY.hold = null; WR.e = null;
  const d = camFwd(new THREE.Vector3()); if (!FLY.on) d.y = Math.max(d.y, 0.08);
  const v = drop ? new THREE.Vector3(player.vel.x, player.vy, player.vel.z) : d.multiplyScalar(FLY.on ? 46 : 32).add(new THREE.Vector3(player.vel.x, player.vy, player.vel.z).multiplyScalar(0.6));
  THROWN.push({ e, v, t: 0 }); e.heldRot = Math.PI / 2; sfx('whoosh'); noiseBurst(0.3, 0.25, 900);
}
function wrestleImpact(e, p, dmg, r, label) {
  const g = groundAt(p.x, p.z, p.y + 1); p.y = g; e.pos.copy(p); e.visY = g; e.held = false; e.heldRot = 0; e.ch.root.rotation.x = 0;
  const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, dd = Math.hypot(dx, dz) || 1;
  e.hurt(dmg, dx / dd, dz / dd, 2, true, true); if (!e.dead) { e.state = 'stagger'; e.timer = 1.1; }
  if (typeof worldBlast === 'function') worldBlast({ p: p.clone(), kind: 'ground', n: new THREE.Vector3(0, 1, 0) }, r, 40, { force: 10, noCrater: r < 3 });
  dustBurst(p.clone().add(_fv.set(0, 0.2, 0)), 30, [0.5, 0.45, 0.4]); shockRing(p, r * 2.2); shake(0.6 + r * 0.08); sfx('quake'); tone(48, 0.6, 0.45, 'sine', -18); noiseBurst(0.35, 0.4, 300);
  for (const o of ENEMIES) { if (o === e || o.dead || !o.active) continue; const ox = o.pos.x - p.x, oz = o.pos.z - p.z, od = Math.hypot(ox, oz); if (od < r + 1.5) o.hurt(Math.round(dmg * 0.4), ox / (od || 1), oz / (od || 1), 5, false, true); }
  if (typeof FEEL !== 'undefined') { FEEL.stop = 0.07; } if (label) floatText(p.clone().add(_fv.set(0, 1.6, 0)), label, 'crit');
}
function updateWrestle(dt) {
  if (!WR.e) return; const e = WR.e; if (e.dead) { e.held = false; WR.e = null; return; }
  WR.t += dt; const t = WR.t, fx = Math.sin(WR.yaw), fz = Math.cos(WR.yaw), k = player.ch.k, P = WR.p0;
  player.pos.x = P.x; player.pos.z = P.z; player.vel.set(0, 0, 0); player.yaw = WR.yaw;
  if (WR.kind === 'suplex') {
    const a = clamp(t / 0.8, 0, 1) * Math.PI, rad = 0.85;
    e.pos.set(P.x + fx * Math.cos(a) * rad, P.y + Math.sin(a) * 1.7 * k, P.z + fz * Math.cos(a) * rad); e.yaw = WR.yaw + Math.PI; e.heldRot = -a;
    player.ch.setState('fall'); player.ch.root.rotation.order = 'YXZ'; player.ch.root.rotation.x = -Math.sin(a) * 0.55;
    if (t >= WR.dur) { player.ch.root.rotation.x = 0; WR.e = null; wrestleImpact(e, new THREE.Vector3(P.x - fx * 1.1, P.y, P.z - fz * 1.1), 70, 2.4, null); }
  } else if (WR.kind === 'swing') {
    const spin = clamp(t / 1.15, 0, 1), ang = WR.yaw + spin * spin * Math.PI * 6, rad = 1.7;
    e.pos.set(P.x + Math.sin(ang) * rad, P.y + 0.7 + spin * 0.5, P.z + Math.cos(ang) * rad); e.yaw = ang + Math.PI; e.heldRot = Math.PI / 2 * spin; player.yaw = ang;
    if (rand() < 0.4) noiseBurst(0.06, 0.08, 700);
    if (t >= 1.15) { WR.e = null; e.held = true; const d = camFwd(new THREE.Vector3()); d.y = 0.12; d.normalize(); THROWN.push({ e, v: d.multiplyScalar(34), t: 0 }); sfx('whoosh'); player.yaw = cam.yaw + Math.PI; }
  } else if (WR.kind === 'slam') {
    const lift = clamp(t / 0.35, 0, 1), hop = t < 0.35 ? 0 : t < 0.75 ? Math.sin((t - 0.35) / 0.4 * Math.PI / 2) * 2.6 : Math.max(0, 2.6 * (1 - (t - 0.75) / 0.25));
    player.pos.y = P.y + hop; player.vy = 0;
    e.pos.set(P.x + fx * 0.2, player.pos.y + (0.8 + lift * 1.3) * k, P.z + fz * 0.2); e.heldRot = Math.PI * lift; e.yaw = WR.yaw;
    if (t >= 1.0) { player.pos.y = P.y; WR.e = null; wrestleImpact(e, new THREE.Vector3(P.x + fx * 0.5, P.y, P.z + fz * 0.5), 90, 4, 'Earth-shaker'); }
  }
  e.visY = e.pos.y;
}
function updateHeld(dt) {
  const e = FLY.hold; if (!e) return; if (e.dead) { e.held = false; FLY.hold = null; return; }
  e.pos.set(player.pos.x + Math.sin(player.yaw) * 0.7, player.pos.y - 0.9, player.pos.z + Math.cos(player.yaw) * 0.7); e.visY = e.pos.y; e.yaw = player.yaw; e.heldRot = FLY.tilt * 0.8; e.state = 'stagger'; e.timer = 1;
}
function updateHurled(dt) {
  for (let i = THROWN.length - 1; i >= 0; i--) {
    const T = THROWN[i], e = T.e; T.t += dt; if (e.dead) { e.held = false; THROWN.splice(i, 1); continue; }
    T.v.y -= 22 * dt; const drag = Math.max(0, 1 - 0.9 * dt); T.v.x *= drag; T.v.z *= drag; const s = T.v.length(), np = e.pos.clone().addScaledVector(T.v, dt); e.heldRot += dt * 9; e.state = 'stagger'; e.timer = 1;
    if (s > 8 && rand() < 0.6) PFX.spark.emit(np.x, np.y + 0.8, np.z, 0, 0, 0, 0.7, 0.7, 0.75, 0.3);
    let done = false;
    const c = colliderAt(np.x, np.y + 0.9, np.z);
    if (c && np.y + 0.4 < c.y1 && s > 6) {
      const big = s * 9 + 40; if (typeof worldBlast === 'function') worldBlast({ p: np.clone().add(_fv.set(0, 0.9, 0)), kind: 'wall', c, n: T.v.clone().negate().setY(0).normalize() }, 2.4, big, { force: 12 });
      e.hurt(Math.round(30 + s * 1.6), T.v.x / s, T.v.z / s, 1, true, true); shake(0.5); sfx('collapse'); tone(60, 0.4, 0.35, 'sawtooth', -30);
      if (c.on) { T.v.x *= -0.25; T.v.z *= -0.25; } else T.v.multiplyScalar(0.6);
    }
    for (const o of ENEMIES) { if (o === e || o.dead || !o.active || o.held) continue; if (Math.hypot(o.pos.x - np.x, o.pos.z - np.z) < 1.3 && Math.abs(o.pos.y - np.y) < 2) { o.hurt(Math.round(25 + s), T.v.x / (s || 1), T.v.z / (s || 1), 6, false, true); sparks(np.clone().add(_fv.set(0, 1, 0)), 14); sfx('hit'); } }
    e.pos.copy(np); e.visY = np.y;
    const g = groundAt(np.x, np.z, np.y + 0.4);
    if (np.y <= g && T.v.y < 0) { if (s > 10) wrestleImpact(e, np, Math.round(20 + s * 1.4), 2.2, null); else { e.pos.y = g; e.held = false; e.heldRot = 0; } done = true; }
    if (T.t > 5 || np.y < -60) { e.held = false; e.heldRot = 0; if (np.y < -60) e.pos.y = g; done = true; }
    if (done) { e.held = false; THROWN.splice(i, 1); }
  }
}
const _enemyUpdFly = Enemy.prototype.update;
Enemy.prototype.update = function (dt) {
  if (this.held && !this.dead) {
    const ch = this.ch; ch.root.visible = true; ch.root.rotation.order = 'YXZ'; ch.root.position.set(this.pos.x, this.pos.y, this.pos.z); ch.root.rotation.y = this.yaw; ch.root.rotation.x = this.heldRot || 0;
    ch.setState('fall'); ch.animate(dt); return;
  }
  if (this.ch.root.rotation.x) this.ch.root.rotation.x = 0;
  return _enemyUpdFly.call(this, dt);
};

// ---------------------------------------------------------------- the player loop and the keys
const _updatePlayerFly = updatePlayer;
updatePlayer = function (dt) {
  if (FLY.on && (flyBlocked() || (typeof MOUNT !== 'undefined' && MOUNT.on))) land(false);
  if (FLY.on) { updateFlight(dt); updateHeld(dt); placeFlyer(dt); }
  else {
    _updatePlayerFly(dt);
    if (player.ch.root.rotation.x && !WR.e) player.ch.root.rotation.x = 0;
    updateWrestle(dt); if (WR.e) { player.visY = player.pos.y; player.ch.root.position.set(player.pos.x, player.pos.y, player.pos.z); player.ch.root.rotation.y = player.yaw; }
    if (FLY.landT > 0) { FLY.landT -= dt; player.ch.setState('crouch'); }
  }
  FLY.capeT = Math.max(0, FLY.capeT - dt);
  updateHurled(dt); updateBeam(dt); updateRings(dt); flightFeel(dt);
  try { updateFlyCape(dt); } catch (e) { console.warn('cape', e && e.message); }
};
addEventListener('keydown', (e) => {
  if (!UI_STATE.started || e.repeat) return;
  const magic = $('magWin') && !$('magWin').hidden;
  if (e.code === 'Space' && !FLY.on && !player.onGround && player.air > 0.12 && !flyBlocked()) takeOff();
  else if (e.code === 'Digit7' && !magic) { if (FLY.on) land(player.pos.y - groundAt(player.pos.x, player.pos.z, player.pos.y + 0.5) > 6 && player.vy < -10); else if (!flyBlocked()) { player.vy = 9; player.onGround = false; takeOff(); } }
  else if (e.code === 'Digit9' && !magic) grab();
});
// command window rows, and the help line
setTimeout(function addRows() {
  const cw = $('cmdWin'); if (!cw) return setTimeout(addRows, 1500); if (cw.querySelector('[data-c="fly"]')) return;
  const fp = cw.querySelector('.fp'), mk = (c, label, key, fn) => { const r = document.createElement('div'); r.className = 'row'; r.dataset.c = c; r.innerHTML = `${label}<span class="k">${key}</span>`; r.addEventListener('click', (ev) => { ev.stopPropagation(); fn(); }); cw.insertBefore(r, fp); };
  mk('fly', 'Fly', '7', () => (FLY.on ? land(false) : (player.vy = 9, player.onGround = false, takeOff()))); mk('grab', 'Grapple', '9', grab); mk('gaze', 'Sólgaze', '8', () => { KEYS.Digit8 = true; setTimeout(() => (KEYS.Digit8 = false), 900); });
}, 2000);
setTimeout(() => { if (window.__game) window.__game._fly = () => ({ FLY, WR, THROWN, CAPE, takeOff, land, grab, throwHeld, superLanding, updateBeam, KEYS, Enemy, gearCape: () => !!(typeof GEAR !== 'undefined' && GEAR.parts && GEAR.parts.cape) }); }, 0);
