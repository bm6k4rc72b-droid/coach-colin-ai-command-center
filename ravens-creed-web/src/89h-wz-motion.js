// ===== The Arc in motion: soldiers whose feet plant and whose hands hold their weapons, and ground worth standing on. =====
// Legs and arms are solved with two-bone IK every frame. Feet travel at exactly the speed of the ground while they carry
// weight, so they don't skate; the body leans, dips and recoils on springs. Distant units and aliens keep the light animator.
const WZ_AN = { d: new THREE.Vector3(), u: new THREE.Vector3(), n: new THREE.Vector3(), p: new THREE.Vector3(), x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3(), q: new THREE.Quaternion(), qi: new THREE.Quaternion(), m: new THREE.Matrix4(), full: IS_TOUCH ? 30 : 60 };
const WZ_THIGH = 0.44, WZ_SHIN = 0.4, WZ_SOLE = 0.068, WZ_UARM = 0.28, WZ_FARM = 0.27;
// where the hands go on each weapon model, in the gun's frame: [front hand x, y, z], [trigger hand x, y, z]
const WZ_GRIPS = { std: [[0.01, -0.02, 0.2], [0, -0.07, -0.03]], pistol: [[0.02, -0.07, 0.0], [0, -0.06, -0.02]], launcher: [[0.02, -0.02, 0.16], [0, -0.04, 0.03]], one: [null, [0, -0.02, -0.03]] };
WZ_GRIPS.blaster = WZ_GRIPS.pistol; WZ_GRIPS.wrist = WZ_GRIPS.darts = WZ_GRIPS.one;
{ const _g = wzGun; wzGun = function (id, coat) { const g = _g(id, coat); g.userData.model = WZ_WPN[id].model; return g; }; }
const wzSpring = (s, to, k, c, dt) => { s.v += ((to - s.x) * k - s.v * c) * dt; s.x += s.v * dt; return s.x; };
function wzMotion(R) {
  if (R.A) return R.A; const sp = () => ({ x: 0, v: 0 });
  R.tL.rotation.order = R.tR.rotation.order = 'ZXY';
  return (R.A = { vx: 0, vz: 0, fwd: sp(), side: sp(), dip: sp(), twist: sp(), roll: sp(), cape: sp(), rec: sp(), hot: 9, air: 0, wasAir: false, cr: 0, walk: 0, ready: 0, reach: 0, flinch: 0, kick: 0, vy: 0, y: null, seed: rand() * 100, gun0: R.gun.position.clone(), qL: new THREE.Quaternion(), qR: new THREE.Quaternion(), eL: -0.6, eR: -0.9, first: true,
    foot: [1, -1].map((s) => ({ s, x: 0, z: 0, fx: 0, fz: 0, tx: 0, tz: 0, t: 1, set: false, g: 0, down: true })) });
}
// thigh, knee and ankle for a foot at d (ankle position relative to the hip joint, hips frame), sole pitched by `pitch`
function wzLegIK(t, k, f, d, pitch) {
  const l = clamp(d.length(), 0.3, WZ_THIGH + WZ_SHIN - 0.004), a = WZ_THIGH, b = WZ_SHIN;
  const al = Math.acos(clamp((a * a + l * l - b * b) / (2 * a * l), -1, 1)), bend = Math.PI - Math.acos(clamp((a * a + b * b - l * l) / (2 * a * b), -1, 1));
  const x = Math.asin(clamp(-d.z / Math.max(d.length(), 0.01), -1, 1)) - al;
  t.rotation.set(x, 0, Math.atan2(d.x, Math.max(0.05, -d.y))); k.rotation.x = bend; f.rotation.x = clamp(pitch - x - bend, -1.0, 0.9);
}
// upper arm rotation (into q) and elbow angle (returned) that put the hand at h, elbow pointing toward pole; torso frame
function wzArmIK(joint, h, pole, q) {
  const { u, n, p, x, y, z, m } = WZ_AN, a = WZ_UARM, b = WZ_FARM; n.copy(h).sub(joint.position); const l = clamp(n.length(), 0.12, a + b - 0.006); n.normalize();
  p.copy(pole).addScaledVector(n, -pole.dot(n)).normalize(); const c = clamp((a * a + l * l - b * b) / (2 * a * l), -1, 1), s = Math.sqrt(1 - c * c);
  u.copy(n).multiplyScalar(c).addScaledVector(p, s); y.copy(u).negate(); z.copy(n).multiplyScalar(s).addScaledVector(p, -c); x.crossVectors(y, z); q.setFromRotationMatrix(m.makeBasis(x, y, z));
  return -(Math.PI - Math.acos(clamp((a * a + b * b - l * l) / (2 * a * b), -1, 1)));
}
const _wzAnimLight = wzAnim, _hand = new THREE.Vector3(), _pole = new THREE.Vector3(), _eul = new THREE.Euler();
wzAnim = function (R, dt, s) {
  const A = wzMotion(R); dt = Math.min(dt, 0.1);
  if (R.wings) return _wzAnimLight(R, dt, s);
  const root = R.root, K = root.scale.y, sy = Math.sin(s.yaw), cy = Math.cos(s.yaw), near = root.position.distanceToSquared(camera.position) < WZ_AN.full * WZ_AN.full;
  // local velocity and acceleration drive the lean
  const lf = (s.vx * sy + s.vz * cy) / K, ls = (s.vx * cy - s.vz * sy) / K, af = clamp((lf - A.vz) / Math.max(dt, 0.004), -30, 30), as = clamp((ls - A.vx) / Math.max(dt, 0.004), -30, 30); A.vz = lf; A.vx = ls;
  const sp = Math.hypot(lf, ls), run = smooth(2.2, 5.5, sp), N = Math.max(1, Math.ceil(dt / 0.02)), h = dt / N;
  if (s.flinch > A.flinch + 0.02) { A.twist.v += rr(-1, 1) * 7; A.fwd.v -= 3; A.roll.v += rr(-1, 1) * 4; } A.flinch = s.flinch || 0;
  if ((s.kick || 0) > A.kick + 0.2) { A.rec.v += 1.5; A.hot = 0; } A.kick = s.kick || 0; A.hot += dt;
  if (s.air) A.air += dt; else if (A.wasAir) { A.dip.v -= clamp(1.2 + A.air * 1.6, 1.2, 3.4); A.air = 0; for (const f of A.foot) f.set = false; } A.wasAir = !!s.air;
  for (let i = 0; i < N; i++) { wzSpring(A.fwd, clamp(af * 0.014, -0.28, 0.28), 90, 13, h); wzSpring(A.side, clamp(as * 0.012, -0.22, 0.22), 90, 13, h); wzSpring(A.dip, 0, 150, 16, h); wzSpring(A.twist, 0, 120, 14, h); wzSpring(A.roll, 0, 120, 14, h); wzSpring(A.rec, 0, 260, 24, h); wzSpring(A.cape, clamp(0.1 + lf * 0.1 + (s.air ? 0.7 : 0), 0, 1.25), 26, 5.5, h); }
  if (R.alien || !near) { // light path: the original cycle with the new weight on top
    _wzAnimLight(R, dt, s); R.torso.rotation.x += A.fwd.x; R.torso.rotation.z -= A.side.x; R.torso.rotation.y += A.twist.x; R.hips.position.y += A.dip.x * 0.6 + Math.sin(WZ.t * 1.9 + A.seed) * 0.006; R.gun.position.z = A.gun0.z - A.rec.x; A.first = true; R.fL.rotation.x = R.fR.rotation.x = 0; return;
  }
  const ez = (r) => 1 - Math.exp(-dt * r);
  A.cr += ((s.crouch ? 1 : 0) - A.cr) * ez(9); A.walk += ((sp > 0.35 ? 1 : 0) - A.walk) * ez(sp > 0.35 ? 12 : 8); const cr = A.cr, w = A.walk, T = WZ.t + A.seed;
  const dead = !!s.dead, breathe = Math.sin(T * 1.7);
  // ---- gait: one phase, stance feet move with the ground
  const stride = lerp(1.15, 2.35, smooth(0.8, 6.5, sp)) * lerp(1, 0.72, cr), duty = lerp(0.62, 0.36, run), L = Math.min(duty * stride, 0.94);
  R.phase = (R.phase + sp * dt / (L / duty) * TAU) % TAU; const ph = R.phase / TAU;
  const inv = sp > 0.05 ? 1 / sp : 0, dx = ls * inv, dz = lf * inv, back = lf < -0.3 * sp;
  // hips: turn part way into the direction of travel, bob twice a stride, roll onto the standing leg
  let ty = 0; if (sp > 0.6) ty = clamp(Math.atan2(ls, Math.abs(lf) + 0.01), -0.95, 0.95) * (back ? -0.6 : 0.6);
  A.hy = A.hy ?? 0; A.hy += (ty - A.hy) * ez(8);
  const s2 = Math.sin(ph * TAU * 2 + 0.6), s1 = Math.sin(ph * TAU), sway = Math.sin(T * 0.62) * (1 - w);
  let hy = lerp(0.888, 0.6, cr) - w * lerp(0.02, 0.055, run) + s2 * w * lerp(0.012, 0.034, run) + A.dip.x * 0.55 + breathe * 0.003 * (1 - w);
  if (dead) hy = 0.72;
  R.hips.rotation.set(0, A.hy - s1 * w * 0.13, (Math.cos(ph * TAU) * 0.05 * w - A.side.x * 0.3 + sway * 0.02));
  const hipX = sway * 0.028 - Math.cos(ph * TAU) * 0.016 * w;
  // ---- feet in the root's frame
  const probe = !s.air && !dead && root.position.distanceToSquared(camera.position) < 28 * 28; let low = 0; const pose = [];
  for (const f of A.foot) {
    const lat = f.s * lerp(0.125, 0.09, run * w), rest = lerp(f.s > 0 ? 0.09 : -0.07, f.s > 0 ? 0.24 : -0.2, cr); let x, z, y = 0, pitch = 0;
    // standing: feet stay where they were put, and step when the body has moved or turned away from them
    const ix = root.position.x + (lat * cy + rest * sy) * K, iz = root.position.z + (-lat * sy + rest * cy) * K;
    if (!f.set || w > 0.55) { f.x = f.fx = f.tx = ix; f.z = f.fz = f.tz = iz; f.t = 1; f.set = true; }
    else if (f.t >= 1 && Math.hypot(ix - f.x, iz - f.z) > 0.16 * K && A.foot.every((o) => o.t >= 1)) { f.fx = f.x; f.fz = f.z; f.tx = ix; f.tz = iz; f.t = 0; }
    let lift = 0; if (f.t < 1) { f.t = Math.min(1, f.t + dt * 4.2); const e = smooth(0, 1, f.t); f.x = lerp(f.fx, f.tx, e); f.z = lerp(f.fz, f.tz, e); lift = Math.sin(Math.PI * f.t) * 0.09; }
    const wx = (f.x - root.position.x) / K, wz = (f.z - root.position.z) / K; x = wx * cy - wz * sy; z = wx * sy + wz * cy; y = lift; pitch = lift * 1.5;
    // moving
    const p = (ph + (f.s > 0 ? 0 : 0.5)) % 1; let along, gy = 0, gp = 0; const stance = p < duty;
    if (stance) { const q = p / duty; along = L * (0.5 - q); const off = smooth(0.62, 1, q); gp = off * lerp(0.55, 0.95, run) - (1 - smooth(0, 0.16, q)) * lerp(0.28, 0.1, run); gy = off * lerp(0.05, 0.1, run); }
    else { const q = (p - duty) / (1 - duty), e = q * q * (3 - 2 * q); along = L * (e - 0.5); gy = Math.sin(Math.PI * Math.pow(q, 0.8)) * lerp(0.1, 0.3, run) + (1 - smooth(0, 0.3, q)) * lerp(0.05, 0.1, run); gp = lerp(lerp(0.55, 0.95, run), -lerp(0.28, 0.1, run), smooth(0.1, 0.9, q)); }
    if (stance && !f.down && w > 0.6 && probe) wzFootfall(root, A, lat * cy + dx * 0, sp, K, sy, cy, lat, L * dz * 0.5); f.down = stance;
    const gx = lat + dx * along, gz = dz * along; if (back) gp *= -0.35;
    x = lerp(x, gx, w); z = lerp(z, gz, w); y = lerp(y, gy, w); pitch = lerp(pitch, gp, w);
    if (s.air) { const e = smooth(0, 0.22, A.air), up = f.s > 0 ? 1 : 0; x = lerp(x, lat, e); z = lerp(z, up ? 0.24 : -0.16, e); y = lerp(y, up ? 0.34 : 0.16, e); pitch = lerp(pitch, up ? 0.15 : 0.7, e); }
    if (dead) { x = lat * 1.3; z = f.s > 0 ? 0.16 : -0.3; y = f.s > 0 ? 0.02 : 0.16; pitch = f.s > 0 ? 0 : 0.8; }
    // follow the ground under each foot
    let g = 0; if (probe) { const px = root.position.x + (x * cy + z * sy) * K, pz = root.position.z + (-x * sy + z * cy) * K; g = clamp((groundAt(px, pz, root.position.y + 0.35) - root.position.y) / K, -0.32, 0.32); }
    f.g += (g - f.g) * ez(16); low = Math.min(low, f.g); pose.push(x, y + f.g + WZ_SOLE + Math.max(0, pitch) * 0.09, z, pitch);
  }
  R.hips.position.set(hipX, hy + low * 0.9, A.fwd.x * -0.12 - cr * 0.05);
  WZ_AN.qi.setFromEuler(R.hips.rotation).invert();
  [[R.tL, R.kL, R.fL], [R.tR, R.kR, R.fR]].forEach(([t, k, f], i) => { const d = WZ_AN.d.set(pose[i * 4], pose[i * 4 + 1], pose[i * 4 + 2]).sub(R.hips.position).applyQuaternion(WZ_AN.qi).sub(t.position); wzLegIK(t, k, f, d, pose[i * 4 + 3]); });
  // ---- spine and head: the chest squares up to the target while the hips do the running
  const pitch = s.pitch || 0, lean = A.fwd.x + w * lerp(0.02, 0.13, run) * (back ? -0.6 : dz) + cr * 0.2 - (s.flinch || 0) * 0.3;
  R.torso.rotation.set(pitch * 0.5 + lean - A.rec.x * 0.5 + breathe * 0.008, -A.hy + s1 * w * 0.16 + A.twist.x + (s.unarmed || s.swing > 0 ? 0 : -0.1), -A.side.x - Math.cos(ph * TAU) * 0.035 * w + A.roll.x - R.hips.rotation.z);
  const look = A.hot > 4 && sp < 0.5 && !s.unarmed ? Math.sin(T * 0.5) * Math.max(0, Math.sin(T * 0.23)) * 0.55 : 0;
  A.look = (A.look || 0) + (look - (A.look || 0)) * ez(3); R.head.rotation.set(pitch * 0.5 - lean * 0.8 + (dead ? 0.5 : 0), A.look - R.torso.rotation.y - A.hy, -R.torso.rotation.z * 0.7);
  // ---- weapon and arms
  const g0 = A.gun0, held = R.gun.children[0], model = held && held.userData.model, me = R === WZ.rig;
  const rel = me && WZ.reloadT > 0 ? 1 - WZ.reloadT / (WZ.reloadDur || 1) : -1, thr = me && WZ.throwT > 0 ? 1 - WZ.throwT / 0.35 : -1;
  const wantReady = !s.unarmed && !(s.swing > 0) && A.hot > 1.6 && ((sp > 5.2 && dz > 0.5 && !(me && WZ.aim > 0.1)) || (!me && sp < 0.4 && A.hot > 5)) ? 1 : 0; A.ready += (wantReady - A.ready) * ez(A.hot < 0.2 ? 30 : 7); const rd = A.ready;
  const relK = rel >= 0 ? Math.sin(Math.PI * Math.min(1, rel * 1.05)) : 0;
  R.gun.position.set(lerp(g0.x, -0.03, rd) + s1 * 0.012 * w, g0.y + breathe * 0.004 - rd * 0.1 + s2 * 0.012 * w - relK * 0.03, g0.z - A.rec.x * 1.1 - rd * 0.03);
  R.gun.rotation.set(pitch * 0.5 - lean * 0.85 * (1 - rd) + rd * 0.62 - A.rec.x * 0.9 - relK * 0.35, rd * 0.75 - (R.torso.rotation.y + A.hy) * (1 - rd) * 0.9, relK * 0.55);
  const G = WZ_GRIPS[model] || WZ_GRIPS.std; let eL, eR; const q = WZ_AN.q, rate = A.first ? 1 : ez(s.swing > 0 ? 40 : 20);
  const put = (arm, qs, key, e, fast) => { qs.slerp(q, Math.max(rate, fast || 0)); arm.quaternion.copy(qs); A[key] += (e - A[key]) * Math.max(rate, fast || 0); };
  if (s.swing > 0) { // wind up over the shoulder, cut through, follow into the hips
    const k = s.swing, a = smooth(0, 0.28, k) * (1 - smooth(0.34, 0.6, k)), b = smooth(0.34, 0.6, k) * (1 - smooth(0.82, 1, k));
    R.torso.rotation.y += a * 0.75 - b * 0.7; R.torso.rotation.x += b * 0.28 - a * 0.12;
    q.setFromEuler(_eul.set(lerp(-1.0, -2.75, a) + b * 0.45, 0, -0.25 - b * 0.35)); put(R.sR, A.qR, 'eR', -0.35 - a * 1.0);
    q.setFromEuler(_eul.set(-0.7 - a * 0.5 + b * 0.8, 0, 0.35)); put(R.sL, A.qL, 'eL', -0.9);
  } else if (s.unarmed || (R.L.seated)) {
    const am = lerp(0.35, 0.95, run) * w; q.setFromEuler(_eul.set((dead ? -1.5 : 0) + Math.cos(ph * TAU) * am * 0.9, 0, 0.13 + (dead ? 0.6 : 0))); put(R.sL, A.qL, 'eL', -0.3 - run * w * 1.1);
    q.setFromEuler(_eul.set((dead ? -1.1 : 0) - Math.cos(ph * TAU) * am * 0.9, 0, -0.13 - (dead ? 0.7 : 0))); put(R.sR, A.qR, 'eR', -0.3 - run * w * 1.1);
  } else {
    const grip = (o) => _hand.set(o[0], o[1], o[2]).applyEuler(R.gun.rotation).add(R.gun.position);
    grip(G[1]); eR = wzArmIK(R.sR, _hand, _pole.set(-0.75, -1, -0.25), q); put(R.sR, A.qR, 'eR', eR, 0.6);
    if (G[0]) grip(G[0]); else _hand.set(0.24, 0.08, 0.2);
    if (rel >= 0) { // off the magazine, down to the belt, back up with a fresh one, then rack it
      const belt = smooth(0.08, 0.3, rel) * (1 - smooth(0.48, 0.68, rel)), rack = smooth(0.74, 0.84, rel) * (1 - smooth(0.9, 1, rel)); _hand.lerp(_pole.set(0.15, 0.03, 0.12), belt); _hand.z -= rack * 0.14; _hand.y += rack * 0.05; }
    if (thr >= 0) { const wind = 1 - smooth(0.1, 0.5, thr); _hand.lerp(_pole.set(0.32, 0.72, lerp(0.42, -0.18, wind)), 1 - smooth(0.8, 1, thr)); R.torso.rotation.y += 0.3 * wind - 0.15; }
    eL = wzArmIK(R.sL, _hand, _pole.set(0.7, -1, -0.1), q); put(R.sL, A.qL, 'eL', eL, 0.55);
  }
  R.eL.rotation.set(A.eL, 0, 0); R.eR.rotation.set(A.eR, 0, 0); A.first = false;
  if (R.cape) { R.cape.rotation.x = A.cape.x + Math.sin(T * 3.1) * 0.03 + Math.sin(T * 7.3) * 0.012 * sp; R.cape.rotation.z = clamp(-ls * 0.03, -0.2, 0.2) + Math.sin(T * 1.7) * 0.025; }
  for (const j of R.jets) { j.visible = !!s.jet; if (s.jet) j.scale.y = 0.26 + Math.random() * 0.14; }
};
function wzFootfall(root, A, _, sp, K, sy, cy, lat, along) {
  if (sp < 3) return; const x = root.position.x + (lat * cy + along * sy) * K, z = root.position.z + (-lat * sy + along * cy) * K; if (terrainH(x, z) < root.position.y - 0.4) return; // hard floors don't raise dust
  for (let i = 0; i < 2; i++) wzEmit('smoke', _hand.set(x, root.position.y + 0.06, z), _pole.set(rr(-0.5, 0.5), rr(0.25, 0.7), rr(-0.5, 0.5)), rr(0.5, 0.9), rr(0.12, 0.2), [0.42, 0.37, 0.3], { grow: 2.6, drag: 2, g: -0.1 });
}

// ---------------------------------------------------------------- the ground: rock on slopes, broken-up tiling, grass and stones round the player
const WZ_GROUND = { uP: { value: new THREE.Vector2() }, uT: { value: 0 }, uMap: { value: null }, uRock: { value: null }, list: [] };
function wzGroundField() {
  // the terrain's own heights (r) and how much grows there (g), on the terrain mesh's grid so plants sit exactly on it
  const n = 301, S = 680, P = WZ.terrain.geometry.attributes.position, d = new Uint16Array(n * n * 2), half = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < n * n; i++) { const x = P.getX(i), z = P.getZ(i), y = P.getY(i); let m = 0.3 + 0.7 * smooth(-0.3, 0.6, Math.sin(x * 0.07 + Math.sin(z * 0.05) * 2) * Math.cos(z * 0.06 - x * 0.02));
    for (const s of WZ_SITE_LIST) m *= smooth(s.r + 1, s.r + 9, Math.hypot(s.x - x, s.z - z)); for (const c of WZ_CRATERS) m *= smooth(0.7, 1.7, Math.hypot(x - c[0], z - c[1]) / c[2]);
    m *= 1 - smooth(12, 24, y); d[i * 2] = half(y); d[i * 2 + 1] = half(m); }
  const t = new THREE.DataTexture(d, n, n, THREE.RGFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; WZ_GROUND.uMap.value = t;
  const layer = (base, mat, count, tile, sMin, sMax, kind) => {
    const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); g.instanceCount = count;
    const o = new Float32Array(count * 4), r = new Float32Array(count); for (let i = 0; i < count; i++) { o[i * 4] = Math.random() * tile; o[i * 4 + 1] = Math.random() * tile; o[i * 4 + 2] = Math.random() * TAU; o[i * 4 + 3] = lerp(sMin, sMax, Math.pow(Math.random(), kind === 'stone' ? 4 : 1)); r[i] = Math.random(); }
    g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4)); g.setAttribute('aR', new THREE.InstancedBufferAttribute(r, 1));
    mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, { uP: WZ_GROUND.uP, uT: WZ_GROUND.uT, uF: WZ_GROUND.uMap });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aO; attribute float aR; uniform vec2 uP; uniform float uT; uniform sampler2D uF; varying float vTip; varying float vR;`)
        .replace('#include <beginnormal_vertex>', kind === 'stone' ? '#include <beginnormal_vertex>\nobjectNormal.xz = mat2(cos(aO.z), sin(aO.z), -sin(aO.z), cos(aO.z)) * objectNormal.xz;' : 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
        .replace('#include <begin_vertex>', `vec2 q = aO.xy; q -= ${tile.toFixed(1)} * floor((q - uP) / ${tile.toFixed(1)} + 0.5);
          vec2 f = texture2D(uF, ((q + 340.0) / 680.0 * 300.0 + 0.5) / 301.0).rg; float far = distance(q, uP), k = aO.w * smoothstep(${(tile * 0.5).toFixed(1)}, ${(tile * 0.34).toFixed(1)}, far) * step(aR, ${kind === 'stone' ? '0.25 + f.g * 0.75' : 'f.g'}) * step(max(abs(q.x), abs(q.y)), 338.0);
          vec3 transformed = position * k; transformed.xz = mat2(cos(aO.z), sin(aO.z), -sin(aO.z), cos(aO.z)) * transformed.xz; vTip = position.y; vR = aR;
          ${kind === 'stone' ? '' : 'float b = position.y * position.y * k; transformed.x += b * (sin(uT * 1.6 + q.x * 0.21 + q.y * 0.13) * 0.32 + sin(uT * 4.1 + aR * 40.0) * 0.07 + 0.16); vec2 away = q - uP; float push = 1.0 - smoothstep(0.25, 0.95, length(away)); transformed.xz += normalize(away + 0.001) * push * b * 0.7; transformed.y *= 1.0 - push * 0.45;'}
          transformed += vec3(q.x, f.r - ${kind === 'stone' ? '0.02' : '0.03'}, q.y);`);
      if (kind !== 'stone') sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTip; varying float vR;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(vec3(0.075, 0.07, 0.045), mix(vec3(0.27, 0.27, 0.12), vec3(0.46, 0.38, 0.2), fract(vR * 17.0)), smoothstep(0.0, 0.8, vTip));'); };
    mat.customProgramCacheKey = () => 'wzfield-' + kind; const m = new THREE.Mesh(g, mat); m.position.copy(WZ.terrain.position); m.frustumCulled = false; m.receiveShadow = true; scene.add(m); WZ_GROUND.list.push(m); };
  // a tuft: nine bent blades from one root
  const pos = [], ix = []; for (let b = 0; b < 9; b++) { const a = b / 9 * TAU + Math.random(), r = 0.02 + Math.random() * 0.1, hh = 0.55 + Math.random() * 0.45, c = Math.cos(a), s = Math.sin(a), out = 0.12 + Math.random() * 0.25, i = pos.length / 3, W = 0.011;
    pos.push(c * r - s * W, 0, s * r + c * W, c * r + s * W, 0, s * r - c * W, c * (r + out * 0.35) - s * W * 0.7, hh * 0.55, s * (r + out * 0.35) + c * W * 0.7, c * (r + out * 0.35) + s * W * 0.7, hh * 0.55, s * (r + out * 0.35) - c * W * 0.7, c * (r + out), hh, s * (r + out)); ix.push(i, i + 1, i + 2, i + 1, i + 3, i + 2, i + 2, i + 3, i + 4); }
  const tuft = new THREE.BufferGeometry(); tuft.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tuft.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); tuft.setIndex(ix);
  layer(tuft, new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide }), IS_TOUCH ? 3000 : 13000, 58, 0.2, 0.6, 'grass');
  const st = new THREE.IcosahedronGeometry(1, 1), sp = st.attributes.position; for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i), j = 0.78 + 0.3 * Math.abs(Math.sin(x * 5.1 + y * 3.3) * Math.cos(z * 4.7 - y * 2.1)); sp.setXYZ(i, x * j * 1.2, y * j * 0.62, z * j); } st.computeVertexNormals();
  layer(st, new THREE.MeshStandardMaterial({ color: 0x746c60, roughness: 0.95 }), IS_TOUCH ? 500 : 1500, 84, 0.03, 0.34, 'stone');
}
function wzGroundShader() {
  const m = WZ.terrain.material, _obc = m.onBeforeCompile, _key = m.customProgramCacheKey;
  m.onBeforeCompile = function (sh, r) { if (_obc) _obc.call(this, sh, r); sh.uniforms.uRock = WZ_GROUND.uRock;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWG; varying vec3 vNG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWG = position; vNG = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWG; varying vec3 vNG; uniform sampler2D uRock;
      float wgH(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float wgN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wgH(i), wgH(i + vec2(1, 0)), f.x), mix(wgH(i + vec2(0, 1)), wgH(i + 1.0), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 n = normalize(vNG); float big = wgN(vWG.xz * 0.045) * 0.6 + wgN(vWG.xz * 0.17) * 0.4;
        vec3 wide = texture2D(map, vMapUv * 0.17 + 0.37).rgb; diffuseColor.rgb *= mix(0.72, 1.28, big) * mix(vec3(1.0), wide * 2.1, 0.4);
        float cliff = smoothstep(0.93, 0.8, n.y + (wgN(vWG.xz * 0.5) - 0.5) * 0.1); vec3 w = abs(n); w /= w.x + w.y + w.z;
        vec3 rk = texture2D(uRock, vWG.zy * 0.11).rgb * w.x + texture2D(uRock, vWG.xz * 0.11).rgb * w.y + texture2D(uRock, vWG.xy * 0.11).rgb * w.z; float strata = 0.82 + 0.3 * wgN(vec2(vWG.y * 1.3 + big * 3.0, 1.7));
        diffuseColor.rgb = mix(diffuseColor.rgb, rk * vec3(0.62, 0.57, 0.5) * strata, cliff * 0.9); }`); };
  m.customProgramCacheKey = function () { return (_key ? _key.call(this) : '') + 'wzground'; }; m.needsUpdate = true;
}
WZ_SUBS.push((dt) => {
  if (!WZ_GROUND.list.length) { if (!WZ.terrain) return; WZ_GROUND.uRock.value = WZM.rock.map; wzGroundField(); wzGroundShader(); }
  if (WZM.rock.map) WZ_GROUND.uRock.value = WZM.rock.map; // the photographed rock replaces the placeholder when it arrives
  WZ_GROUND.uT.value = WZ.t; WZ_GROUND.uP.value.set(player.pos.x - WZ.C.x, player.pos.z - WZ.C.z); for (const m of WZ_GROUND.list) m.visible = true;
});
{ const _x = wzExit; wzExit = function () { _x(); for (const m of WZ_GROUND.list) m.visible = false; }; }
setTimeout(() => { if (window.__game && window.__game._wz) { const _w = window.__game._wz; window.__game._wz = () => ({ ..._w(), wzAnim, wzAnimLight: _wzAnimLight, WZ_GROUND, WZ_AN }); } }, 0);
