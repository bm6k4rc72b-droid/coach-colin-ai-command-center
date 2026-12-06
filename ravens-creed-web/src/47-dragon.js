// ===== Ashwing, a rideable dragon: articulated neck and tail chains, wings with a live membrane, flap/glide/bank
// flight, summon (3), mount and dismount (E), fly anywhere on the map, cast storms from the saddle =====
const DRAGON2 = { root: null, state: 'away', pos: new THREE.Vector3(), yaw: 0, pitch: 0, roll: 0, speed: 0, vy: 0, flap: 0, flapK: 0, t: 0, neck: [], tail: [], wings: [], legs: [], from: null, to: null, prevYaw: 0, fold: 1 };
const MOUNT = { on: false, savedDist: 5.2 };
function scaleNormalTex() {
  const S = 128, c = makeCanvas(S), g = c.getContext('2d'), img = g.createImageData(S, S), d = img.data;
  const h = (x, y) => { const r = 16, row = Math.floor(y / (r * 0.75)), xo = (x + (row % 2) * r / 2) % r, yo = y % (r * 0.75); return Math.min(1, Math.hypot(xo - r / 2, (yo - r * 0.2) * 1.3) / (r * 0.55)); };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const dx = h(x + 1, y) - h(x - 1 < 0 ? S - 1 : x - 1, y), dy = h(x, y + 1) - h(x, y - 1 < 0 ? S - 1 : y - 1), i = (y * S + x) * 4; d[i] = 128 + dx * 90; d[i + 1] = 128 + dy * 90; d[i + 2] = 255; d[i + 3] = 255; }
  g.putImageData(img, 0, 0); const t = toTex(c, false, true); t.repeat.set(6, 6); return t;
}
function buildDragon() {
  const nm = scaleNormalTex();
  const scale = new THREE.MeshStandardMaterial({ color: 0x23262c, roughness: 0.45, metalness: 0.2, normalMap: nm, normalScale: new THREE.Vector2(1.2, 1.2) });
  const belly = new THREE.MeshStandardMaterial({ color: 0x5a3a2a, roughness: 0.6, normalMap: nm });
  const bone = new THREE.MeshStandardMaterial({ color: 0xd8cbb0, roughness: 0.5 });
  const memb = new THREE.MeshStandardMaterial({ color: 0x3a1c16, emissive: 0x2a0c04, roughness: 0.75, side: THREE.DoubleSide });
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xffa030, toneMapped: false });
  const S = (r, sx, sy, sz, m = scale) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), m); o.scale.set(sx, sy, sz); o.castShadow = true; return o; };
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); DRAGON2.body = body;
  body.add(S(1, 1.3, 1.15, 2.7)); const ch = S(1, 1.2, 1.1, 1.3); ch.position.set(0, 0.1, 1.9); body.add(ch); const hp = S(1, 1.0, 0.95, 1.2); hp.position.set(0, 0, -2.1); body.add(hp);
  const bl = S(1, 1.05, 0.7, 2.6, belly); bl.position.set(0, -0.45, 0.2); body.add(bl);
  for (let i = 0; i < 9; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.6, 6), bone); sp.position.set(0, 1.12 - Math.abs(i - 4) * 0.04, 2.4 - i * 0.6); sp.rotation.x = -0.4; body.add(sp); }
  // neck chain and head
  let parent = body, z0 = 2.8;
  for (let i = 0; i < 7; i++) { const seg = new THREE.Group(); seg.position.set(0, i === 0 ? 0.5 : 0.08, i === 0 ? z0 : 0.62); parent.add(seg); const r = 0.78 - i * 0.05; seg.add(S(r, 1, 0.95, 1.05)); const sp = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.4, 5), bone); sp.position.set(0, r * 0.9, 0); sp.rotation.x = -0.4; seg.add(sp); DRAGON2.neck.push(seg); parent = seg; }
  const head = new THREE.Group(); head.position.set(0, 0.15, 0.75); parent.add(head); DRAGON2.head = head;
  head.add(S(0.55, 1, 0.85, 1.25)); const snout = S(0.4, 1, 0.7, 1.6); snout.position.set(0, -0.08, 0.75); head.add(snout);
  const jaw = new THREE.Group(); jaw.position.set(0, -0.25, 0.15); head.add(jaw); const jm = S(0.32, 1, 0.45, 1.9, belly); jm.position.set(0, -0.05, 0.55); jaw.add(jm); DRAGON2.jaw = jaw;
  for (const s of [1, -1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), eyeM); e.position.set(s * 0.33, 0.12, 0.45); head.add(e);
    for (let k = 0; k < 2; k++) { const hn = new THREE.Mesh(new THREE.ConeGeometry(0.09 - k * 0.02, 0.9 - k * 0.3, 7), bone); hn.position.set(s * (0.28 - k * 0.12), 0.32, -0.35 - k * 0.15); hn.rotation.set(-1.9, 0, s * 0.3); head.add(hn); }
  }
  // tail chain with a spade
  parent = body;
  for (let i = 0; i < 12; i++) { const seg = new THREE.Group(); seg.position.set(0, i === 0 ? 0 : -0.02, i === 0 ? -3.2 : -0.62); parent.add(seg); const r = 0.75 * (1 - i / 13); seg.add(S(Math.max(0.12, r), 1, 0.9, 1.15)); DRAGON2.tail.push(seg); parent = seg; }
  const spade = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.1, 4), scale); spade.position.z = -0.7; spade.rotation.set(-Math.PI / 2, 0, Math.PI / 4); spade.scale.set(1, 1, 0.25); parent.add(spade);
  // legs
  for (const [x, z] of [[0.95, 1.6], [-0.95, 1.6], [0.85, -1.9], [-0.85, -1.9]]) {
    const hip = new THREE.Group(); hip.position.set(x, -0.5, z); body.add(hip); const up = S(0.38, 1, 1.6, 1); up.position.y = -0.5; hip.add(up);
    const knee = new THREE.Group(); knee.position.y = -1.1; hip.add(knee); const lo = S(0.26, 1, 1.7, 1); lo.position.y = -0.45; knee.add(lo);
    const foot = S(0.3, 1.1, 0.4, 1.5); foot.position.set(0, -0.95, 0.2); knee.add(foot); for (let c = -1; c <= 1; c++) { const cl = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 5), bone); cl.position.set(c * 0.15, -1.0, 0.62); cl.rotation.x = Math.PI / 2; knee.add(cl); }
    DRAGON2.legs.push({ hip, knee });
  }
  // wings: shoulder > elbow > wrist with four fingers; the membrane is rebuilt every frame from the joints
  for (const s of [1, -1]) {
    const sh = new THREE.Group(); sh.position.set(s * 1.0, 0.75, 1.3); body.add(sh);
    const ua = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 2.6, 8), scale); ua.rotation.z = Math.PI / 2; ua.position.x = s * 1.3; sh.add(ua);
    const el = new THREE.Group(); el.position.x = s * 2.6; sh.add(el); const fa = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 3.0, 8), scale); fa.rotation.z = Math.PI / 2; fa.position.x = s * 1.5; el.add(fa);
    const wr = new THREE.Group(); wr.position.x = s * 3.0; el.add(wr); const claw = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.4, 5), bone); claw.position.set(s * 0.1, 0.2, 0.15); wr.add(claw);
    const fingers = []; for (let k = 0; k < 4; k++) { const f = new THREE.Group(); wr.add(f); const len = [5.2, 5.6, 4.8, 3.6][k]; const fm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.08, len, 6), scale); fm.rotation.z = Math.PI / 2; fm.position.x = s * len / 2; f.add(fm); const tip = new THREE.Object3D(); tip.position.x = s * len; f.add(tip); fingers.push({ f, tip, len, k }); }
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9 * 3), 3));
    mg.setIndex([0, 1, 8, 1, 2, 8, 2, 7, 8, 2, 3, 4, 2, 4, 5, 2, 5, 6, 2, 6, 7]);
    const mesh = new THREE.Mesh(mg, memb); mesh.castShadow = true; mesh.frustumCulled = false; root.add(mesh);
    DRAGON2.wings.push({ s, sh, el, wr, fingers, mesh, hipAnchor: new THREE.Vector3(s * 0.8, 0.5, -2.2) });
  }
  root.scale.setScalar(1.15); root.visible = false; scene.add(root); DRAGON2.root = root;
}
const _wv = new THREE.Vector3();
function poseDragon(dt) {
  const D = DRAGON2, flying = D.state === 'flying' || D.state === 'arriving' || D.state === 'leaving', t = D.t;
  D.fold += ((flying ? 0 : 1) - D.fold) * Math.min(1, dt * 3);
  const glide = flying && D.flapK < 0.3;
  D.flap += dt * (flying ? lerp(3.2, 6.5, D.flapK) : 0);
  const fl = flying ? Math.sin(D.flap) * lerp(0.15, 0.75, D.flapK) + (glide ? 0.08 : 0) : 0;
  for (const w of D.wings) {
    const s = w.s, fold = D.fold;
    w.sh.rotation.set(0, s * lerp(0.15, 0.9, fold), s * lerp(fl, 1.15, fold));
    w.el.rotation.set(0, s * lerp(-0.25 - (flying ? Math.max(0, -Math.sin(D.flap)) * 0.35 * D.flapK : 0), -2.6, fold), 0);
    w.wr.rotation.set(0, s * lerp(0.1, 2.4, fold), 0);
    for (const f of w.fingers) f.f.rotation.set(0, s * lerp(-0.15 - f.k * 0.38, -0.08 - f.k * 0.08, fold), s * lerp(-0.05 * f.k, 0, fold));
    const P = w.mesh.geometry.attributes.position, pts = [w.sh, w.el, w.wr, ...w.fingers.map((q) => q.tip)];
    D.root.updateMatrixWorld(true);
    pts.forEach((o, i) => { o.getWorldPosition(_wv); D.root.worldToLocal(_wv); P.setXYZ(i, _wv.x, _wv.y, _wv.z); });
    _wv.copy(w.hipAnchor); P.setXYZ(7, _wv.x, _wv.y, _wv.z); P.setXYZ(8, s * 0.7, 0.6, -0.2);
    P.needsUpdate = true; w.mesh.geometry.computeVertexNormals(); w.mesh.geometry.computeBoundingSphere();
  }
  // neck and tail follow with lag; head looks around when idle
  const turn = angDiff(D.prevYaw, D.yaw) / Math.max(dt, 1e-3); D.prevYaw = D.yaw;
  D.neck.forEach((n, i) => { n.rotation.set(flying ? 0.04 - D.pitch * 0.05 : -0.12 + Math.sin(t * 0.7 + i) * 0.03, clamp(-turn * 0.03, -0.12, 0.12) + (flying ? 0 : Math.sin(t * 0.4) * 0.06), 0); });
  D.head.rotation.set(flying ? 0.15 : 0.35 + Math.sin(t * 0.5) * 0.08, flying ? 0 : Math.sin(t * 0.3) * 0.3, 0);
  D.jaw.rotation.x = D.roar > 0 ? 0.6 * Math.sin(Math.min(1, D.roar) * Math.PI) : 0.04 + Math.sin(t * 1.3) * 0.02;
  D.tail.forEach((n, i) => { n.rotation.set(flying ? 0.03 + Math.sin(t * 2 + i * 0.5) * 0.02 : 0.05, Math.sin(t * (flying ? 1.5 : 0.8) - i * 0.45) * (flying ? 0.05 : 0.12) + clamp(turn * 0.02, -0.08, 0.08), 0); });
  D.legs.forEach((l, i) => { l.hip.rotation.x = flying ? (i < 2 ? -0.9 : 0.9) : 0; l.knee.rotation.x = flying ? (i < 2 ? 1.4 : 0.8) : 0; });
  D.body.position.y = flying ? 0 : 2.35 + Math.sin(t * 1.1) * 0.05; D.body.scale.set(1, 1 + (flying ? 0 : Math.sin(t * 1.1) * 0.012), 1);
  D.root.position.copy(D.pos); D.root.rotation.set(-D.pitch * 0.6, D.yaw, D.roll, 'YXZ');
}
function landingSpot() {
  for (let k = 0; k < 24; k++) { const a = player.yaw + Math.PI / 2 + (k % 2 ? 1 : -1) * Math.floor(k / 2) * 0.35, r = 9 + (k % 4); const x = player.pos.x + Math.sin(a) * r, z = player.pos.z + Math.cos(a) * r, g = terrainH(x, z); if (groundAt(x, z, g + 20) - g < 0.2 && Math.abs(terrainH(x + 3, z) - g) + Math.abs(terrainH(x, z + 3) - g) < 2.4 && g > SEA_Y + 0.5) return new THREE.Vector3(x, g, z); }
  return new THREE.Vector3(player.pos.x + 8, terrainH(player.pos.x + 8, player.pos.z), player.pos.z);
}
function summonDragon() {
  if (!DRAGON2.root || !UI_STATE.started) return; const D = DRAGON2;
  if (MOUNT.on) { dismount(); return; }
  if (D.state === 'landed' || D.state === 'arriving') { if (D.state === 'landed') { D.state = 'leaving'; D.to = D.pos.clone().add(_v.set(-Math.sin(D.yaw) * 120, 90, -Math.cos(D.yaw) * 120)); toast('Ashwing takes to the sky.'); } return; }
  D.to = landingSpot(); D.from = D.to.clone().add(_v.set(-Math.sin(player.yaw) * 140, 85, -Math.cos(player.yaw) * 140)); D.pos.copy(D.from); D.state = 'arriving'; D.root.visible = true; D.flapK = 0.4; D.roar = 1; sfx('roar');
  toast('You blow the dragon-horn. Ashwing answers from the clouds.');
}
function mountDragon() { const D = DRAGON2; if (D.state !== 'landed') return; MOUNT.on = true; MOUNT.savedDist = cam.dist; cam.dist = 13; cam.cur = 13; D.speed = 0; D.vy = 0; COMBAT.lock = null; standUp(); player.mode = 'stand'; sfx('grab'); toast('W fly · mouse steer · Space climb · C dive · Shift soar · 2 storm · E land'); }
// stepping off the saddle: clear the dragon's pitch and bank from the rider and stand him back up
function resetRider() {
  const ch = player.ch; ch.root.rotation.set(0, player.yaw, 0, 'XYZ'); ch.sitH = 0.6; ch.setState('idle');
  ch.root.position.set(player.pos.x, player.visY, player.pos.z); ch.root.updateMatrixWorld(true);
}
function dismount() {
  const D = DRAGON2; if (!MOUNT.on) return;
  const g = groundAt(D.pos.x, D.pos.z, D.pos.y + 2); if (D.pos.y - g > 7) { toast('Fly lower to land (under 7 m).'); return; }
  D.state = 'landed'; D.pos.y = terrainH(D.pos.x, D.pos.z); D.pitch = 0; D.roll = 0; MOUNT.on = false; cam.dist = MOUNT.savedDist;
  const sx = D.pos.x + Math.cos(D.yaw) * 3.2, sz = D.pos.z - Math.sin(D.yaw) * 3.2; player.pos.set(sx, groundAt(sx, sz, D.pos.y + 3), sz); player.visY = player.pos.y; player.vy = 0; player.onGround = true; player.mode = 'stand'; player.yaw = D.yaw; resetRider(); sfx('land');
}
function rideDragon(dt) {
  const D = DRAGON2, run = KEYS.ShiftLeft || KEYS.ShiftRight || TOUCHIN.run, fwd = KEYS.KeyW || KEYS.ArrowUp || (TOUCHIN.mag > 0.25 && TOUCHIN.y < -0.2), up = KEYS.Space || TOUCH_FLY.up, down = KEYS.KeyC || KEYS.ControlLeft || TOUCH_FLY.down;
  const g = groundAt(D.pos.x, D.pos.z, D.pos.y + 3);
  if (D.state === 'landed') { if (fwd || up) { D.state = 'flying'; D.vy = 9; D.speed = 6; sfx('flap'); } }
  else {
    const target = fwd ? (run ? 44 : 24) : 9; D.speed += (target - D.speed) * Math.min(1, dt * (fwd ? 0.9 : 0.5));
    let wantYaw = cam.yaw + Math.PI; if (IS_TOUCH && TOUCHIN.mag > 0.25) wantYaw = D.yaw - TOUCHIN.x * 1.6;
    const yr = clamp(angDiff(D.yaw, wantYaw), -1.2, 1.2) * Math.min(1, dt * 1.6); D.yaw += yr; D.roll += (clamp(-yr / Math.max(dt, 1e-3) * 0.5, -0.7, 0.7) - D.roll) * Math.min(1, dt * 3);
    const wantPitch = clamp((cam.pitch - 0.25) * 1.2, -0.7, 0.8) * (fwd ? 1 : 0.3) + (up ? -0.5 : 0) + (down ? 0.6 : 0); D.pitch += (wantPitch - D.pitch) * Math.min(1, dt * 2);
    D.vy += ((up ? 10 : 0) - (down ? 12 : 0) - D.pitch * D.speed * 0.8 - D.vy) * Math.min(1, dt * 2);
    if (!fwd && !up && D.speed < 11) D.vy -= 2 * dt;
    D.flapK += (((fwd && !run) || up ? 1 : run ? 0.35 : 0.15) - D.flapK) * Math.min(1, dt * 2);
    const fx = Math.sin(D.yaw), fz = Math.cos(D.yaw); D.pos.x += fx * D.speed * dt; D.pos.z += fz * D.speed * dt; D.pos.y += D.vy * dt;
    D.pos.x = clamp(D.pos.x, WORLD.minX + 10, WORLD.maxX - 10); D.pos.z = clamp(D.pos.z, WORLD.minZ + 10, WORLD.maxZ - 10); D.pos.y = Math.min(D.pos.y, 260);
    const ahead = groundAt(D.pos.x + fx * 6, D.pos.z + fz * 6, D.pos.y + 6), floor = Math.max(g, ahead) + 2.2;
    if (D.pos.y < floor) { D.pos.y += (floor - D.pos.y) * Math.min(1, dt * 8); D.vy = Math.max(D.vy, 0); if (!fwd && !up && D.speed < 12) { D.state = 'landed'; D.pos.y = terrainH(D.pos.x, D.pos.z); D.pitch = 0; D.roll = 0; sfx('land'); shake(0.25); } }
    if (Math.sin(D.flap) > 0.95 && D.flapK > 0.5 && (D.flapSnd = (D.flapSnd || 0) + 1) % 2) sfx('flap');
  }
  // the rider sits in the saddle
  D.root.updateMatrixWorld(true); const saddle = D.body.localToWorld(_wv.set(0, 1.35, 1.2)).clone();
  player.pos.copy(saddle); player.visY = saddle.y; player.yaw = D.yaw; player.vel.set(0, 0, 0); player.vy = 0; player.onGround = true;
  const ch = player.ch; ch.sitH = 0.62; ch.setState('sit'); ch.root.position.copy(saddle).add(_v.set(0, -0.55, 0)); ch.root.rotation.set(-D.pitch * 0.6, D.yaw, D.roll, 'YXZ'); ch.animate(dt);
}
const TOUCH_FLY = { up: false, down: false };
function updateDragon(dt) {
  const D = DRAGON2; if (!D.root || D.state === 'away') return; D.t += dt; D.roar = Math.max(0, (D.roar || 0) - dt * 0.8);
  if (D.state === 'arriving' || D.state === 'leaving') {
    const to = D.to, dx = to.x - D.pos.x, dy = to.y - D.pos.y, dz = to.z - D.pos.z, d = Math.hypot(dx, dy, dz);
    D.yaw += angDiff(D.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 2); D.pitch = clamp(-dy / Math.max(d, 1), -0.6, 0.6) * 0.8;
    const sp = clamp(d * 0.9, 6, 34); D.pos.x += dx / d * sp * dt; D.pos.y += dy / d * sp * dt; D.pos.z += dz / d * sp * dt; D.flapK = d < 25 ? 1 : 0.35;
    if (d < 1.2) { if (D.state === 'arriving') { D.state = 'landed'; D.pos.copy(to); D.pitch = 0; sfx('land'); shake(0.3); dustBurst(to.clone().add(_v.set(0, 0.5, 0)), 24, [0.4, 0.38, 0.34]); } else { D.state = 'away'; D.root.visible = false; } }
  }
  if (D.state === 'landed' && !MOUNT.on) { D.pitch = 0; D.roll *= 0.9; D.speed = 0; }
  poseDragon(dt);
}
