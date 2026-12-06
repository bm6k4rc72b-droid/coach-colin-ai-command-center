// ===== Rapier ragdolls: when a foe or a guard dies close by, its skeleton becomes eleven rigid bodies joined at the
// hips, spine, neck, shoulders (ball joints), elbows and knees (hinges), thrown by the blow that killed it. Bodies
// collide with the terrain, buildings and debris, then freeze once settled =====
const RAG = { list: [], max: IS_TOUCH ? 4 : 8 };
const RAG_SEG = [
  // bone, parent body bone, shape, size [r or hx,hy,hz], segment direction (+1 up, -1 down), joint
  ['hips', null, 'box', [0.15, 0.1, 0.11], 0, null],
  ['spine', 'hips', 'cap', [0.13], 1, 'ball'],
  ['neck', 'spine', 'ball', [0.115], 1, 'ball'],
  ['uaL', 'spine', 'cap', [0.06], -1, 'ball'], ['faL', 'uaL', 'cap', [0.05], -1, 'hinge'],
  ['uaR', 'spine', 'cap', [0.06], -1, 'ball'], ['faR', 'uaR', 'cap', [0.05], -1, 'hinge'],
  ['thL', 'hips', 'cap', [0.075], -1, 'ball'], ['shL', 'thL', 'cap', [0.06], -1, 'hinge'],
  ['thR', 'hips', 'cap', [0.075], -1, 'ball'], ['shR', 'thR', 'cap', [0.06], -1, 'hinge'],
];
const SEG_LEN = { spine: ['spine', 'neck'], uaL: ['uaL', 'faL'], uaR: ['uaR', 'faR'], thL: ['thL', 'shL'], thR: ['thR', 'shR'], shL: ['shL', 'ftL'], shR: ['shR', 'ftR'] };
const _rq = new THREE.Quaternion(), _rq2 = new THREE.Quaternion(), _rp = new THREE.Vector3(), _rm = new THREE.Matrix4(), _rs = new THREE.Vector3();
function makeRagdoll(ch, vel, spin) {
  if (!PHYS.ready || RAG.list.length >= RAG.max) return null;
  const R = PHYS.R, W = PHYS.world, J = ch.J, k = ch.k; ch.root.updateMatrixWorld(true);
  ensureTiles(ch.root.position.x, ch.root.position.z, 10);
  const bodies = {}, wp = (b) => b.getWorldPosition(new THREE.Vector3()), wq = (b) => b.getWorldQuaternion(new THREE.Quaternion());
  const groups = (0x0004 << 16) | 0x0003;
  for (const [name, , shape, size, dir] of RAG_SEG) {
    const bone = J[name], p = wp(bone), q = wq(bone);
    const b = W.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }).setLinvel(vel.x, vel.y, vel.z).setAngularDamping(1.2).setLinearDamping(0.2).setCcdEnabled(true));
    let desc;
    if (shape === 'box') desc = R.ColliderDesc.cuboid(size[0] * k, size[1] * k, size[2] * k);
    else if (shape === 'ball') desc = R.ColliderDesc.ball(size[0] * k).setTranslation(0, 0.15 * k, 0);
    else { const [a, c] = SEG_LEN[name] || [name, name], len = Math.max(0.12, wp(J[a]).distanceTo(wp(J[c] || J[a])) + (name.startsWith('fa') ? 0.3 * k : 0)), r = size[0] * k, hh = Math.max(0.01, len / 2 - r); desc = R.ColliderDesc.capsule(hh, r).setTranslation(0, dir * len / 2, 0); }
    W.createCollider(desc.setDensity(name === 'hips' || name === 'spine' ? 1.6 : 1.0).setFriction(0.9).setRestitution(0.05).setCollisionGroups(groups), b);
    bodies[name] = b;
  }
  for (const [name, parent, , , , joint] of RAG_SEG) {
    if (!parent) continue; const pb = bodies[parent], cb = bodies[name];
    const pp = pb.translation(), pq = pb.rotation(); _rm.compose(_rp.set(pp.x, pp.y, pp.z), _rq.set(pq.x, pq.y, pq.z, pq.w), _rs.set(1, 1, 1)).invert();
    const c = cb.translation(), a1 = _rp.set(c.x, c.y, c.z).applyMatrix4(_rm);
    const data = joint === 'hinge' ? R.JointData.revolute({ x: a1.x, y: a1.y, z: a1.z }, { x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }) : R.JointData.spherical({ x: a1.x, y: a1.y, z: a1.z }, { x: 0, y: 0, z: 0 });
    W.createImpulseJoint(data, pb, cb, true);
  }
  if (spin) bodies.spine.setAngvel({ x: spin.x, y: spin.y, z: spin.z }, true);
  const rg = { ch, bodies, t: 0, done: false }; RAG.list.push(rg); return rg;
}
function driveRagdoll(rg) {
  const ch = rg.ch, J = ch.J, hb = rg.bodies.hips.translation();
  ch.root.position.set(hb.x, hb.y - 0.92 * ch.k, hb.z); ch.root.updateMatrixWorld(true);
  for (const [name] of RAG_SEG) {
    const bone = J[name], b = rg.bodies[name], r = b.rotation(), parent = bone.parent;
    parent.getWorldQuaternion(_rq2); bone.quaternion.copy(_rq2.invert().multiply(_rq.set(r.x, r.y, r.z, r.w)));
    if (name === 'hips') { const t = b.translation(); bone.position.copy(parent.worldToLocal(_rp.set(t.x, t.y, t.z))); }
    bone.updateMatrixWorld(true);
  }
}
function updateRagdolls(dt) {
  for (let i = RAG.list.length - 1; i >= 0; i--) {
    const rg = RAG.list[i]; rg.t += dt; driveRagdoll(rg);
    const settled = rg.t > 1.5 && Object.values(rg.bodies).every((b) => b.isSleeping() || b.linvel().y * b.linvel().y + b.linvel().x * b.linvel().x + b.linvel().z * b.linvel().z < 0.02);
    if (settled || rg.t > 7) { for (const b of Object.values(rg.bodies)) PHYS.world.removeRigidBody(b); rg.done = true; RAG.list.splice(i, 1); }
  }
}
function ragdollFor(owner, vx, vy, vz) {
  if (!PHYS.ready || owner.rag || owner.pos.distanceTo(player.pos) > 45) return false;
  owner.ch.action = null; const rg = makeRagdoll(owner.ch, new THREE.Vector3(vx, vy, vz), new THREE.Vector3(rr(-3, 3), rr(-2, 2), rr(-3, 3)));
  if (!rg) return false; owner.rag = rg; return true;
}
// enemies: the killing blow throws the body
const _dieRag = Enemy.prototype.die;
Enemy.prototype.die = function (dx = 0, dz = 0) {
  const was = this.dead; _dieRag.call(this, dx, dz); if (was || !this.dead) return;
  const f = this.fly, kv = this.kv || _v.set(0, 0, 0);
  const vx = f ? f.vx : kv.x * 0.6 + dx * 2, vy = f ? f.vy : 1.2, vz = f ? f.vz : kv.z * 0.6 + dz * 2;
  if (ragdollFor(this, vx, vy, vz)) { this.fly = null; this.kv && this.kv.set(0, 0, 0); }
};
const _updRag = Enemy.prototype.update;
Enemy.prototype.update = function (dt) {
  if (this.rag) {
    const ch = this.ch; this.timer += dt; ch.root.visible = this.pos.distanceTo(player.pos) < 140;
    if (!this.rag.done) { this.pos.copy(ch.root.position); this.visY = this.pos.y; return; }
    if (this.timer > 8) { ch.root.position.y -= dt * 0.25; if (this.timer > 14) ch.root.visible = false; }
    if (this.timer > 45 && this.respawns && this.pos.distanceTo(player.pos) > 30) { this.rag = null; this.revive(); this.ch.root.rotation.set(0, this.yaw, 0); }
    return;
  }
  _updRag.call(this, dt);
};
const _reviveRag = Enemy.prototype.revive;
Enemy.prototype.revive = function () { this.rag = null; _reviveRag.call(this); this.ch.root.visible = true; };
// guards fall the same way
const _guardHurtRag = Guard.prototype.hurt;
Guard.prototype.hurt = function (dmg, fx, fz) { const was = this.dead; _guardHurtRag.call(this, dmg, fx, fz); if (!was && this.dead) { const d = Math.hypot(this.pos.x - fx, this.pos.z - fz) || 1; ragdollFor(this, (this.pos.x - fx) / d * 3, 1.5, (this.pos.z - fz) / d * 3); } };
const _guardUpdRag = Guard.prototype.update;
Guard.prototype.update = function (dt) { if (this.rag) { if (!this.rag.done) this.pos.copy(this.ch.root.position); return; } _guardUpdRag.call(this, dt); };
// ragdolls step with the debris world
const _updDestructRag = updateDestruct;
updateDestruct = function (dt) {
  if (PHYS.ready && RAG.list.length && !DEBRIS.some((c) => c.body)) { PHYS.acc += Math.min(dt, 0.05); let n = 0; while (PHYS.acc >= 1 / 60 && n < 3) { PHYS.world.step(); PHYS.acc -= 1 / 60; n++; } }
  _updDestructRag(dt); updateRagdolls(dt);
};
