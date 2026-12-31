// Rapier debris, same engine Ombra uses for falling pieces. Copied in spirit, not by editing Ombra.
let RW = null; const DEB = [];
async function debrisInit() {
  await RAPIER.init();
  RW = new RAPIER.World({ x: 0, y: -18, z: 0 });
  const floor = RW.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  RW.createCollider(RAPIER.ColliderDesc.cuboid(220, 1, 220).setTranslation(0, -1, 10).setFriction(.92), floor);
}
function debrisBox(w, h, d, x, y, z, vx, vy, vz, color = 0x8a5a38) {
  if (!RW) return null;
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: .86, metalness: .08 }));
  m.castShadow = m.receiveShadow = true; scene.add(m);
  const b = RW.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setLinvel(vx, vy, vz).setAngvel({ x: rnd(-4, 4), y: rnd(-4, 4), z: rnd(-4, 4) }));
  RW.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setRestitution(.18).setFriction(.8).setDensity(1.1), b);
  const dbr = { m, b, l: 14 }; DEB.push(dbr); return dbr;
}
function debrisTick(dt) {
  if (!RW) return;
  RW.timestep = Math.min(dt, 1 / 30); RW.step();
  for (let i = DEB.length - 1; i >= 0; i--) {
    const d = DEB[i]; d.l -= dt; const t = d.b.translation(), q = d.b.rotation();
    if (d.l <= 0 || t.y < -40) { scene.remove(d.m); RW.removeRigidBody(d.b); DEB.splice(i, 1); continue; }
    d.m.position.set(t.x, t.y, t.z); d.m.quaternion.set(q.x, q.y, q.z, q.w);
  }
}
