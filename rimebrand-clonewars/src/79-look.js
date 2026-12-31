// Skinned Clone Wars bodies bound to the existing Rimebrand skeleton, so walk, foot planting and saber clips drive them.
const CWMAT = {
  skin: [0xc4a07a, .62, .04], pale: [0xe6d6cc, .55, .03], hairA: [0x3a2418, .78, 0], hairO: [0x6b4a32, .74, 0], hairG: [0x8a8680, .7, 0],
  navy: [0x3a4258, .74, .1], brown: [0x5a4030, .74, .04], tan: [0xc4a67c, .78, .03], cream: [0xe0ccaa, .74, 0], black: [0x2a2428, .8, .04],
  wine: [0x3a1616, .8, .03], steel: [0x6a6e74, .38, .72], gold: [0x8c6a38, .4, .62], leather: [0x2a1c14, .7, .08], boot: [0x161210, .55, .12],
  white: [0xdcdad4, .42, .2], blue: [0x2a62b8, .4, .28], orange: [0xc86a22, .42, .22], eye: [0x141210, .3, 0], pupil: [0x050505, .25, 0],
  scar: [0x734038, .6, 0], dtan: [0xb8945c, .5, .34], gun: [0x6c7a84, .38, .55], dark: [0x1e1e22, .5, .42], comm: [0x3a3a36, .45, .4],
  bone: [0xc8c2b4, .45, .28]
};
const cwMats = {};
function cwMat(id) { const c = CWMAT[id] || CWMAT.steel; return cwMats[id] ||= new THREE.MeshStandardMaterial({ color: c[0], roughness: c[1], metalness: c[2], emissive: c[0], emissiveIntensity: id === 'eye' ? 1.4 : .16 }); }
let CWCAST = null;
function cwLoadCast() {
  if (CWCAST) return CWCAST;
  const el = document.querySelector('.cast'); if (!el) return null;
  const u = Uint8Array.from(atob(el.textContent.trim()), c => c.charCodeAt(0)); el.remove();
  const hl = new DataView(u.buffer, u.byteOffset, u.byteLength).getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(u.subarray(8, 8 + hl)));
  const base = 8 + hl; CWCAST = { head, buf: u.buffer, base, off: u.byteOffset }; return CWCAST;
}
function cwGeo(kind) {
  const C = cwLoadCast(); if (!C || !C.head.kinds[kind]) return null;
  const k = C.head.kinds[kind], dv = new DataView(C.buf, C.off + C.base + k.off);
  let o = 0; const nv = k.nv, ni = k.ni;
  const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), sw = new Float32Array(nv * 4), si = new Uint16Array(nv * 4);
  for (let i = 0; i < nv * 3; i++) { pos[i] = dv.getFloat32(o, true); o += 4; }
  for (let i = 0; i < nv * 3; i++) { nrm[i] = dv.getFloat32(o, true); o += 4; }
  const rawI = []; for (let i = 0; i < nv * 4; i++) rawI.push(dv.getUint8(o++));
  for (let i = 0; i < nv * 4; i++) { sw[i] = dv.getFloat32(o, true); o += 4; }
  const idx = new Uint32Array(ni); for (let i = 0; i < ni; i++) { idx[i] = dv.getUint32(o, true); o += 4; }
  return { pos, nrm, rawI, sw, idx, ranges: k.ranges, bones: C.head.bones };
}
function cwClear(A) {
  if (!A) return;
  if (A.cwHair) { A.cwHair.parent && A.cwHair.parent.remove(A.cwHair); A.cwHair = null; }
  if (A.cwRoot) { if (A.b && A.b.hips && A.cwRoot.children.includes(A.b.hips) && A.mesh) A.mesh.add(A.b.hips); A.cwRoot.parent && A.cwRoot.parent.remove(A.cwRoot); A.cwRoot.traverse(o => { if (o.geometry && o.userData.cw) o.geometry.dispose(); }); }
  A.cwRoot = null; if (A.mesh) A.mesh.visible = true;
}
function cwBind(A, kind) {
  const src = cwGeo(kind); if (!src || !A.mesh || !A.mesh.skeleton) return null;
  const map = src.bones.map(n => Math.max(0, A.names.indexOf(n)));
  const si = new Float32Array(src.rawI.length); for (let i = 0; i < si.length; i++) si[i] = map[src.rawI[i]] ?? 0;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(src.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(src.nrm, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(src.sw, 4));
  g.setIndex(new THREE.BufferAttribute(src.idx, 1));
  const mats = [];
  for (const [id, at, count] of src.ranges) { g.addGroup(at, count, mats.length); mats.push(cwMat(id)); }
  const mesh = new THREE.SkinnedMesh(g, mats);
  mesh.userData.cw = 1; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
  mesh.bind(A.mesh.skeleton, A.mesh.bindMatrix);
  A.inner.add(mesh); mesh.add(A.b.hips); mesh.bind(A.mesh.skeleton, A.mesh.bindMatrix); A.mesh.visible = false;
  return mesh;
}
function cwDeka(A) {
  const g = new THREE.Group(); g.userData.cw = 1;
  const shell = cwMat('gun'), dark = cwMat('dark'), eye = new THREE.MeshStandardMaterial({ color: 0xff3a22, emissive: 0xff2208, emissiveIntensity: 1.4 });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.62, 16, 12), shell); ball.scale.set(1.15, .72, 1.15); ball.position.y = .7; ball.castShadow = true; g.add(ball);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(.28, 12, 8), dark); dome.position.set(0, .95, .28); g.add(dome);
  for (const s of [-1, 1]) { const gun = new THREE.Mesh(new THREE.CylinderGeometry(.045, .05, .55, 8), dark); gun.rotation.x = Math.PI / 2; gun.position.set(s * .28, .72, .55); g.add(gun); }
  const shield = new THREE.Mesh(new THREE.SphereGeometry(.95, 16, 12), new THREE.MeshBasicMaterial({ color: 0x66aaff, transparent: true, opacity: .12, depthWrite: false })); shield.position.y = .75; g.add(shield);
  const e = new THREE.Mesh(new THREE.BoxGeometry(.16, .05, .04), eye); e.position.set(0, .98, .52); g.add(e);
  A.g.add(g); if (A.mesh) A.mesh.visible = false; return g;
}
function cwLook(A, kind) {
  if (!A || !A.b || !A.b.head) return; cwClear(A);
  if (kind === 'deka') { A.cwRoot = cwDeka(A); A.cwKind = kind; return; }
  const mesh = cwBind(A, kind === 'trooper501' || kind === 'trooper212' ? 'clone' : kind);
  A.cwRoot = mesh; A.cwKind = kind;
  if (mesh) mesh.visible = A === bodyA ? !!cam.third : true;
}
function cwSync(A) {
  if (!A || !A.cwRoot) return;
  if (A.cwKind === 'deka') { A.cwRoot.position.set(0, 0, 0); A.cwRoot.visible = !A.mesh || A.g.visible; return; }
  const show = A === bodyA ? !!cam.third : (!A.mesh || A.g.visible);
  A.cwRoot.visible = show;
  if (A.mesh) A.mesh.visible = false;
  if (A === bodyA) { A.cutting = !!saber.on && (!!A.act || !!me.guard); }
  if (A.cwHair) {
    const want = clamp((A.mv || 0) * .35 + (A.act ? .25 : 0), 0, .55);
    A.cwHairV = lerp(A.cwHairV || 0, want, .12);
    A.cwHair.rotation.x = A.cwHairV + Math.sin(G.t * 3.2) * .03;
  }
}
const cwFoeKind = k => k === 'berserker' || k === 'weigh' ? 'b2' : k === 'wraith' ? 'deka' : k === 'cutthroat' ? 'commando' : k === 'captain' || k === 'owl' ? 'ventress' : k === 'first' ? 'dooku' : 'b1';
function cwGrievous(D) {
  if (!D || D.cwBody) return;
  if (D.mesh) D.mesh.visible = false;
  const g = D.cwBody = new THREE.Group(); D.g.add(g);
  const bone = cwMat('bone'), dark = cwMat('dark'), steel = cwMat('steel');
  const eye = new THREE.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xffaa22, emissiveIntensity: 1.8 });
  const bladeM = new THREE.MeshBasicMaterial({ color: 0x8fd4ff });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m; };
  add(new THREE.SphereGeometry(.42, 16, 12), bone, 0, 3.15, .55).scale.set(.85, 1.15, 1.05);
  add(new THREE.BoxGeometry(.62, .16, .12), eye, 0, 3.12, .92);
  add(new THREE.BoxGeometry(.5, .08, .18), dark, 0, 2.92, .78);
  add(new THREE.CylinderGeometry(.16, .22, 1.15, 10), dark, 0, 2.45, .28, .55);
  add(new THREE.CylinderGeometry(.38, .48, 1.15, 12), bone, 0, 1.85, .05, .15);
  add(new THREE.BoxGeometry(.7, .55, .42), dark, 0, 1.55, -.02);
  add(new THREE.CylinderGeometry(.28, .34, .7, 10), bone, 0, 1.15, -.08);
  const cape = add(new THREE.BoxGeometry(1.15, 1.7, .05), cwMat('black'), 0, 1.7, -.42, .18);
  D.cwCape = cape;
  D.cwArms = [];
  const blades = [0x7ec8ff, 0x7dff9a, 0x6eb6ff, 0x9dffb0];
  [[.62, 2.15, .35, -.55, 0], [-.62, 2.15, .35, .55, 1], [.48, 1.72, .22, -1.05, 2], [-.48, 1.72, .22, 1.05, 3]].forEach(([x, y, z, rz, i]) => {
    const arm = new THREE.Group(); arm.position.set(x, y, z); arm.rotation.z = rz; g.add(arm);
    const u = new THREE.Mesh(new THREE.CylinderGeometry(.09, .075, .85, 8), bone); u.position.y = -.4; u.castShadow = true; arm.add(u);
    const f = new THREE.Mesh(new THREE.CylinderGeometry(.07, .05, .8, 8), dark); f.position.set(0, -1.15, .12); f.rotation.x = .35; arm.add(f);
    const claw = new THREE.Mesh(new THREE.SphereGeometry(.08, 8, 6), steel); claw.position.set(0, -1.55, .28); arm.add(claw);
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .42, 8), steel); hilt.position.set(0, -1.78, .42); hilt.rotation.x = 1.1; arm.add(hilt);
    const blade = new THREE.Mesh(new THREE.CylinderGeometry(.028, .016, 1.15, 8), bladeM.clone()); blade.material.color.set(blades[i]); blade.position.set(0, -2.35, .85); blade.rotation.x = 1.1; arm.add(blade);
    D.cwArms.push(arm);
  });
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(.13, .1, .85, 8), bone, s * .28, .85, -.05);
    add(new THREE.SphereGeometry(.12, 8, 6), dark, s * .32, .42, .02);
    add(new THREE.CylinderGeometry(.1, .08, .7, 8), dark, s * .34, .28, .08, .15);
    add(new THREE.BoxGeometry(.22, .1, .42), bone, s * .36, .06, .16);
  }
}
function cwBossLook(A, who) { if (who === 'grievous') { cwGrievous(typeof drake !== 'undefined' ? drake : null); return; } cwLook(A, who); }
function cwHero() { const c = store.coat; return c === 'obiwan' || c === 'rex' || c === 'cody' || c === 'trooper501' || c === 'trooper212' ? c : 'anakin'; }
function cwDressLook() {
  if (!bodyA) return;
  const k = cwHero(); cwLook(bodyA, k === 'trooper501' || k === 'trooper212' ? 'clone' : k);
  if (!bodyA.trail) { bodyA.trail = new Trail([.35, 1.15, 2.4]); }
  bodyA.trailOn = bodyA.saber && bodyA.saber.sc; bodyA.trailTip = [.22, 1.22]; bodyA.cutting = !!saber.on;
  cwHair(bodyA, k);
}
function cwHair(A, kind) {
  if (A.cwHair) { A.cwHair.parent && A.cwHair.parent.remove(A.cwHair); A.cwHair = null; }
  if (kind !== 'anakin' && kind !== 'obiwan' || !A.b.head) return;
  const g = A.cwHair = new THREE.Group(); A.b.head.add(g);
  const mat = cwMat(kind === 'anakin' ? 'hairA' : 'hairO');
  const n = kind === 'anakin' ? 7 : 4, len = kind === 'anakin' ? .26 : .1;
  for (let i = 0; i < n; i++) {
    const lock = new THREE.Mesh(new THREE.CylinderGeometry(.012, .02, len, 6), mat);
    const a = (i / n - .5) * 1.6;
    lock.position.set(Math.sin(a) * .09, .02 - len * .35, -.06 - Math.cos(a) * .02);
    lock.rotation.x = .35; g.add(lock);
  }
  A.cwHairV = 0;
}
function switchJedi() { dress(cwHero() === 'obiwan' ? 'anakin' : 'obiwan'); cwDressLook(); save(); toastSmall(cwHero() === 'obiwan' ? 'Obi-Wan Kenobi' : 'Anakin Skywalker'); }
function cwRagdoll(f) {
  if (!f || !f.A || f.A.cwRag) return;
  const kind = f.A.cwKind; if (!kind || kind === 'ventress' || kind === 'dooku') return;
  f.A.cwRag = 1; if (f.A.cwRoot) f.A.cwRoot.visible = false;
  const bits = kind === 'b2' ? [[0, 1.2, 0, .28, .22, .18], [-.3, 1.1, 0, .08, .28, .08], [.3, 1.1, 0, .08, .28, .08], [-.12, .45, 0, .08, .32, .08], [.12, .45, 0, .08, .32, .08], [0, 1.65, 0, .14, .1, .12]]
    : [[0, 1.25, 0, .1, .2, .07], [-.16, 1.15, 0, .04, .26, .04], [.16, 1.15, 0, .04, .26, .04], [-.08, .45, 0, .04, .32, .04], [.08, .45, 0, .04, .32, .04], [0, 1.7, .02, .06, .16, .06]];
  f.cwBits = [];
  for (const [x, y, z, hx, hy, hz] of bits) {
    const mat = cwMat(kind === 'b2' ? 'gun' : kind === 'commando' ? 'comm' : 'dtan');
    const m = new THREE.Mesh(new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2), mat); m.castShadow = true; scene.add(m);
    const body = RW.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(f.pos.x + x, f.pos.y + y, f.pos.z + z).setLinvel((Math.random() - .5) * 3, 2 + Math.random() * 2, (Math.random() - .5) * 3).setAngvel({ x: Math.random() * 4, y: Math.random() * 4, z: Math.random() * 4 }));
    RW.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setDensity(.6), body);
    f.cwBits.push({ m, body });
  }
  if (Math.random() < .7) sparks(f.mid(), 16);
}
function cwRagTick() {
  for (const f of FOES) if (f.cwBits) for (const b of f.cwBits) { const t = b.body.translation(), r = b.body.rotation(); b.m.position.set(t.x, t.y, t.z); b.m.quaternion.set(r.x, r.y, r.z, r.w); }
}
function forceRend() {
  if (!me.alive || me.held || me.sky || !saber.on) return;
  if (me.fo < 28) { toastSmall('Not enough Force for Force Rend'); return; }
  me.fo -= 28; me.pushT = .45; bodyA.play('swing', .55); sabSnd('swing', { v: 1.1, r: .8 });
  const d = aim(), p = EYE.clone().addScaledVector(d, 2.2);
  G.stop = .1; G.shake = max(G.shake, .45); G.slow = max(G.slow, .35);
  ring(p, 6, sabC(), .45, { air: 1 });
  for (let i = 0; i < 48; i++) { const a = rnd(0, 6.3); puff(me.pos.x, me.pos.y + 1.2, me.pos.z, { sp: .6, vx: cos(a) * rnd(4, 10), vy: rnd(1, 4), vz: sin(a) * rnd(4, 10), c: [0.45, 0.85, 1.6], s: rnd(.08, .22), l: .7, g: -1 }); }
  for (let i = 0; i < 10; i++) puff(p.x, p.y, p.z, { sp: .4, vx: d.x * rnd(2, 6), vy: rnd(.4, 2), vz: d.z * rnd(2, 6), c: [.5, 1.1, 2.2], s: rnd(.12, .28), l: .8, g: -1.4 });
  for (const f of FOES) if (f.alive() && f.mid().distanceTo(p) < 5.5) { f.hurt(34 * dmgK(), f.mid(), { me: 1, heavy: 1, pierce: 1, dir: d }); if (f.v) f.v.addScaledVector(d, 6); }
  for (const L of LOOSE) if (L.m.position.distanceTo(p) < 7) { L.b.wakeUp(); L.b.applyImpulse({ x: d.x * 8, y: 4, z: d.z * 8 }, true); }
  toastSmall('Force Rend');
}
{
  const t0 = Actor.prototype.tick;
  Actor.prototype.tick = function (dt) {
    if (this === bodyA && this.cwKind === 'anakin' && !this.act) this.poses.push([{ chest: [.08, -.12, 0], uaR: [-.15, .2, 0] }, .35]);
    if (this === bodyA && this.cwKind === 'obiwan' && !this.act) this.poses.push([{ hips: [0, -.2, 0], uaR: [-1.05, .35, 0], faR: [-1.15, 0, 0], uaL: [-.7, -.2, 0] }, .55]);
    t0.call(this, dt); cwSync(this);
  };
  const d0 = Actor.prototype.drop;
  Actor.prototype.drop = function () { cwClear(this); d0.call(this); };
  const k0 = Foe.prototype.kill;
  Foe.prototype.kill = function (o) { const r = k0.call(this, o); cwRagdoll(this); return r; };
  const drop0 = Foe.prototype.drop;
  Foe.prototype.drop = function () { if (this.cwBits) { for (const b of this.cwBits) { scene.remove(b.m); RW.removeRigidBody(b.body); } this.cwBits = null; } drop0.call(this); };
}
