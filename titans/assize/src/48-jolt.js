// Jolt hit reactions. Gameplay stays on the 60 Hz fight clock; Jolt only poses the body after a blow.
// ?low / LITE skips the WASM world and uses the cheaper Actor spring already in the engine.
let JOLT = null, joltSys = null, joltBodies = null, joltReady = 0;
const JOLT_RAGS = [];
const LOWPHYS = () => LITE || /[?&]low/.test(location.search);

async function bootJolt() {
  if (LOWPHYS() || joltReady) return joltReady;
  try {
    const bin = document.querySelector('#jolt-wasm');
    const opts = {};
    if (bin) {
      const raw = Uint8Array.from(atob(bin.textContent.trim()), c => c.charCodeAt(0));
      opts.wasmBinary = raw.buffer;
    }
    JOLT = await initJolt(opts);
    const settings = new JOLT.JoltSettings();
    settings.mMaxWorkerThreads = 0;
    const layers = 2;
    const pair = new JOLT.ObjectLayerPairFilterTable(layers);
    pair.EnableCollision(0, 1); pair.EnableCollision(1, 1);
    const broad = new JOLT.BroadPhaseLayerInterfaceTable(layers, layers);
    broad.MapObjectToBroadPhaseLayer(0, new JOLT.BroadPhaseLayer(0));
    broad.MapObjectToBroadPhaseLayer(1, new JOLT.BroadPhaseLayer(1));
    settings.mObjectLayerPairFilter = pair;
    settings.mBroadPhaseLayerInterface = broad;
    settings.mObjectVsBroadPhaseLayerFilter = new JOLT.ObjectVsBroadPhaseLayerFilterTable(broad, layers, pair, layers);
    settings.mMaxBodies = 256;
    const jolt = new JOLT.JoltInterface(settings);
    JOLT._keep = jolt;
    joltSys = jolt.GetPhysicsSystem();
    joltBodies = joltSys.GetBodyInterface();
    const floor = joltBodies.CreateBody(new JOLT.BodyCreationSettings(
      new JOLT.BoxShape(new JOLT.Vec3(20, 0.2, 8), 0.02, null),
      new JOLT.RVec3(0, -0.2, 0), JOLT.Quat.prototype.sIdentity(),
      JOLT.EMotionType_Static, 0
    ));
    joltBodies.AddBody(floor.GetID(), JOLT.EActivation_DontActivate);
    for (const x of [-8.2, 8.2]) {
      const wall = joltBodies.CreateBody(new JOLT.BodyCreationSettings(
        new JOLT.BoxShape(new JOLT.Vec3(0.25, 3, 4), 0.02, null),
        new JOLT.RVec3(x, 3, 0), JOLT.Quat.prototype.sIdentity(),
        JOLT.EMotionType_Static, 0
      ));
      joltBodies.AddBody(wall.GetID(), JOLT.EActivation_DontActivate);
    }
    joltReady = 1;
  } catch (e) { console.warn('Jolt unavailable', e); joltReady = 0; }
  return joltReady;
}

function joltBox(hx, hy, hz, x, y, z, mass = 8) {
  const body = joltBodies.CreateBody(new JOLT.BodyCreationSettings(
    new JOLT.BoxShape(new JOLT.Vec3(hx, hy, hz), 0.02, null),
    new JOLT.RVec3(x, y, z), JOLT.Quat.prototype.sIdentity(),
    JOLT.EMotionType_Dynamic, 1
  ));
  joltBodies.AddBody(body.GetID(), JOLT.EActivation_Activate);
  body.SetFriction(0.55);
  body.SetRestitution(0.18);
  void mass;
  return body;
}

function startRagdoll(f, ix, iy, power, full) {
  if (!f) return;
  f.a.jolt(ix, 0, full ? 8 : 3 + power * 0.15);
  f.a.hurt({ x: ix, y: iy, z: 0 }, min(1, power / 12));
  if (LOWPHYS() || !joltReady) {
    f.phys = { cheap: 1, t: 0, life: full ? 1.1 : 0.28, ix, power, full };
    return;
  }
  endRagdoll(f);
  const x = f.x, y = f.y;
  const parts = {
    hips: joltBox(0.16, 0.10, 0.12, x, y + 0.95, 0),
    torso: joltBox(0.18, 0.22, 0.12, x, y + 1.32, 0),
    head: joltBox(0.11, 0.11, 0.11, x, y + 1.70, 0),
    armL: joltBox(0.06, 0.22, 0.06, x - 0.32, y + 1.28, 0),
    armR: joltBox(0.06, 0.22, 0.06, x + 0.32, y + 1.28, 0),
    legL: joltBox(0.07, 0.28, 0.07, x - 0.12, y + 0.48, 0),
    legR: joltBox(0.07, 0.28, 0.07, x + 0.12, y + 0.48, 0),
  };
  const hit = full ? parts.torso : parts.head;
  hit.AddImpulse(new JOLT.Vec3(ix * power, iy * power * 0.35 + (full ? 2.4 : 0.4), 0));
  parts.head.AddImpulse(new JOLT.Vec3(ix * power * 0.45, power * 0.2, 0));
  if (full) {
    parts.hips.AddAngularImpulse(new JOLT.Vec3(0, 0, -ix * power * 0.35));
    parts.armL.AddImpulse(new JOLT.Vec3(ix * power * 0.3, 1.2, 0.4));
    parts.armR.AddImpulse(new JOLT.Vec3(ix * power * 0.3, 1.2, -0.4));
  }
  const doll = { f, parts, t: 0, life: full ? 1.35 : 0.32, full, blend: 1 };
  JOLT_RAGS.push(doll);
  f.rag = doll;
}

function endRagdoll(f) {
  if (!f || !f.rag || f.rag.cheap) { if (f) f.rag = null; return; }
  const d = f.rag;
  for (const k in d.parts) {
    joltBodies.RemoveBody(d.parts[k].GetID());
    joltBodies.DestroyBody(d.parts[k].GetID());
  }
  const i = JOLT_RAGS.indexOf(d);
  if (i >= 0) JOLT_RAGS.splice(i, 1);
  f.rag = null;
}

function stepJolt(dt) {
  if (LOWPHYS()) {
    for (const f of P) if (f && f.phys) {
      f.phys.t += dt;
      const k = 1 - f.phys.t / f.phys.life;
      if (k <= 0) f.phys = null;
      else if (f.clash && f.clash.hero && !f.phys.full) f.a.poses.push([{ spine: [-0.28 * k, 0, 0], chest: [-0.22 * k, 0, 0], head: [-0.38 * k, 0, 0], y: -0.04 * k }, k]);
      else f.a.poses.push([{ rx: f.phys.full ? -0.4 * k : 0, spine: [-0.25 * k, 0, 0], head: [-0.3 * k, 0, 0] }, k]);
    }
    return;
  }
  if (!joltReady || !JOLT_RAGS.length) return;
  JOLT._keep.Step(Math.min(dt, 1 / 30), 1);
  for (let i = JOLT_RAGS.length - 1; i >= 0; i--) {
    const d = JOLT_RAGS[i], f = d.f;
    d.t += dt;
    const hp = d.parts.hips.GetPosition(), hq = d.parts.hips.GetRotation();
    const tp = d.parts.torso.GetPosition(), hd = d.parts.head.GetPosition();
    f.x = clamp(hp.GetX(), -WALL, WALL);
    if (d.full) f.y = Math.max(0, hp.GetY() - 0.92);
    const fade = d.t > d.life * 0.55 ? 1 - (d.t - d.life * 0.55) / (d.life * 0.45) : 1;
    if (f.clash && f.clash.hero && !d.full) {
      // Partial hits stay a standing recoil: lean back, head snaps, feet stay planted.
      f.a.poses.push([{ spine: [-0.32 * fade, 0, 0], chest: [-0.24 * fade, 0, 0], head: [-0.42 * fade, 0, 0], y: -0.05 * fade }, Math.max(0.2, fade)]);
    } else f.a.poses.push([{
      rx: clamp((hq.GetZ() || 0) * 1.4, -1.4, 1.4) * fade,
      rz: clamp((hq.GetX() || 0) * 1.2, -0.8, 0.8) * fade,
      spine: [clamp((tp.GetY() - hp.GetY() - 0.35) * 1.6, -0.8, 0.6) * fade, 0, 0],
      head: [clamp((hd.GetY() - tp.GetY() - 0.32) * 2, -0.7, 0.5) * fade, 0, 0],
      uaL: [-0.4 * fade, 0, 0.5 * fade], uaR: [-0.4 * fade, 0, -0.5 * fade],
    }, Math.max(0.15, fade)]);
    if (d.t >= d.life) {
      endRagdoll(f);
      if (f.st === 'air' || f.st === 'down' || f.y <= 0.02) { f.y = 0; if (f.hp > 0 && f.st !== 'dead') { f.go('rise'); f.inv = 20; f.a.play('win', 0.45); } }
    }
  }
}

function hitImpulse(f, e, m) {
  const power = (m.sp || m.big ? 11 : m.d > 7 ? 7 : 3.2) * (f.C.pw || 1);
  const full = !!(m.sp && (m.beam || m.superHit) || e.hp <= 0);
  const iy = m.up ? 1 : 0.15;
  startRagdoll(e, f.face, iy, power, full);
}
