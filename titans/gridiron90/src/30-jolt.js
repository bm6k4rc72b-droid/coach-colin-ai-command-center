// Jolt ragdolls for big hits. Gameplay stays kinematic; a huge tackle hands the body to Jolt.
let JOLT = null, joltSys = null, joltBodies = null;
const ragdolls = [];

async function bootJolt() {
  JOLT = await initJolt();
  const settings = new JOLT.JoltSettings();
  settings.mMaxWorkerThreads = 1;
  const layers = 2;
  const pair = new JOLT.ObjectLayerPairFilterTable(layers);
  pair.EnableCollision(0, 1); pair.EnableCollision(1, 1);
  const broad = new JOLT.BroadPhaseLayerInterfaceTable(layers, layers);
  broad.MapObjectToBroadPhaseLayer(0, new JOLT.BroadPhaseLayer(0));
  broad.MapObjectToBroadPhaseLayer(1, new JOLT.BroadPhaseLayer(1));
  settings.mObjectLayerPairFilter = pair;
  settings.mBroadPhaseLayerInterface = broad;
  settings.mObjectVsBroadPhaseLayerFilter = new JOLT.ObjectVsBroadPhaseLayerFilterTable(broad, layers, pair, layers);
  const jolt = new JOLT.JoltInterface(settings);
  JOLT._joltKeep = jolt;
  joltSys = jolt.GetPhysicsSystem();
  joltBodies = joltSys.GetBodyInterface();
  const floor = joltBodies.CreateBody(new JOLT.BodyCreationSettings(
    new JOLT.BoxShape(new JOLT.Vec3(80, 0.2, 80), 0.02, null),
    new JOLT.RVec3(0, -0.2, 0), JOLT.Quat.prototype.sIdentity(),
    JOLT.EMotionType_Static, 0
  ));
  joltBodies.AddBody(floor.GetID(), JOLT.EActivation_DontActivate);
  return true;
}

function addDyn(hx, hy, hz, x, y, z) {
  const body = joltBodies.CreateBody(new JOLT.BodyCreationSettings(
    new JOLT.BoxShape(new JOLT.Vec3(hx, hy, hz), 0.02, null),
    new JOLT.RVec3(x, y, z), JOLT.Quat.prototype.sIdentity(),
    JOLT.EMotionType_Dynamic, 1
  ));
  joltBodies.AddBody(body.GetID(), JOLT.EActivation_Activate);
  return body;
}

function spawnRagdoll(p, ix, iz, power) {
  if (!joltBodies) return null;
  const parts = {
    hips: addDyn(0.16, 0.1, 0.12, p.x, 0.95, p.z),
    torso: addDyn(0.18, 0.22, 0.12, p.x, 1.32, p.z),
    head: addDyn(0.12, 0.12, 0.12, p.x, 1.72, p.z),
    legL: addDyn(0.07, 0.28, 0.07, p.x - 0.12, 0.48, p.z),
    legR: addDyn(0.07, 0.28, 0.07, p.x + 0.12, 0.48, p.z),
    armL: addDyn(0.06, 0.22, 0.06, p.x - 0.34, 1.28, p.z),
    armR: addDyn(0.06, 0.22, 0.06, p.x + 0.34, 1.28, p.z)
  };
  const hit = parts.torso;
  hit.AddImpulse(new JOLT.Vec3(ix * power, 2.2 + power * 0.15, iz * power));
  parts.head.AddImpulse(new JOLT.Vec3(ix * power * 0.4, power * 0.25, iz * power * 0.4));
  parts.hips.AddAngularImpulse(new JOLT.Vec3(iz * power * 0.3, power * 0.2, -ix * power * 0.3));
  const doll = { p, parts, t: 0, life: 2.4 };
  ragdolls.push(doll);
  p.rag = doll;
  return doll;
}

function stepJolt(dt) {
  if (!JOLT || !JOLT._joltKeep) return;
  JOLT._joltKeep.Step(Math.min(dt, 1 / 30), 1);
  for (let i = ragdolls.length - 1; i >= 0; i--) {
    const d = ragdolls[i]; d.t += dt;
    const hp = d.parts.hips.GetPosition();
    d.p.x = hp.GetX(); d.p.z = hp.GetZ(); d.p.y = Math.max(0, hp.GetY() - 0.9);
    if (d.t > d.life) {
      for (const k in d.parts) {
        joltBodies.RemoveBody(d.parts[k].GetID());
        joltBodies.DestroyBody(d.parts[k].GetID());
      }
      d.p.rag = null; d.p.y = 0; d.p.down = 0.8;
      ragdolls.splice(i, 1);
    }
  }
}

function syncRagdollMesh(mesh, doll) {
  const set = (obj, body) => {
    const p = body.GetPosition(), q = body.GetRotation();
    obj.position.set(p.GetX(), p.GetY(), p.GetZ());
    obj.quaternion.set(q.GetX(), q.GetY(), q.GetZ(), q.GetW());
  };
  // Keep the grouped mesh, but tip it from the hips so the hit reads even if pieces stay parented.
  const p = doll.parts.hips.GetPosition(), q = doll.parts.hips.GetRotation();
  mesh.position.set(p.GetX(), Math.max(0.05, p.GetY() - 0.85), p.GetZ());
  mesh.quaternion.set(q.GetX(), q.GetY(), q.GetZ(), q.GetW());
  mesh.rotateX(1.15);
  const tp = doll.parts.torso.GetPosition();
  mesh.userData.torso.rotation.x = Math.max(-1.2, Math.min(1.2, (tp.GetY() - p.GetY()) * 0.4));
  void set;
}
