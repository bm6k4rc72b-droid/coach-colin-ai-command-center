// B1s, B2s, turrets, adaptive tactics, reinforcements, LAAT pass and a Separatist gunship.
const FOES = []; let LAAT = null, GUNSHIP = null, REINF = 0;
function spawnFoes() {
  FOES.length = 0; REINF = 0;
  const add = (kind, x, z, yaw = PI) => {
    const body = makeDroid(kind); const hp = kind === 'b2' ? 160 : kind === 'turret' ? 90 : 55;
    const f = { kind, side: 'foe', pos: V3(x, H(x, z), z), yaw, hp, max: hp, alive: true, fight: false, cool: rnd(.2, 1), gun: 'dc15s', ammo: 40, reserve: 200, g: body.g, post: V3(x, 0, z), adapt: 0 };
    f.g.position.copy(f.pos); f.g.rotation.y = yaw; FOES.push(f);
  };
  add('b1', -6, 30); add('b1', 4, 32); add('b1', 10, 28); add('b1', -12, 36); add('b2', 0, 40); add('turret', 8, 46, PI); add('turret', -8, 47, PI);
  LAAT = makeLaat(0x8a9094, true); LAAT.pos.set(-40, 28, -30); LAAT.t = 0;
  GUNSHIP = null;
}
function makeLaat(col, friendly) {
  const g = new THREE.Group();
  const m = mat(col, { r: .4, m: .45 });
  addMesh(g, new THREE.BoxGeometry(2.2, 1.3, 7.2), m, 0, 0, 0);
  addMesh(g, new THREE.BoxGeometry(8.5, .18, 1.4), m, 0, .2, .4);
  addMesh(g, new THREE.BoxGeometry(1.2, .8, 1.6), mat(0x223038, { r: .2, m: .3 }), 0, .3, 3.2);
  scene.add(g); return { g, pos: g.position, friendly, t: 0, cool: 0 };
}
function foesTick(dt) {
  if (LAAT) {
    LAAT.t += dt; LAAT.pos.x += 14 * dt; LAAT.pos.z += 6 * dt; LAAT.g.position.copy(LAAT.pos); LAAT.g.rotation.y = .4;
    if (LAAT.pos.x > 70) { scene.remove(LAAT.g); LAAT = null; }
  }
  if (ALARM.lv >= 2 && !GUNSHIP && !MISSION.tower) {
    GUNSHIP = makeLaat(0x5a4038, false); GUNSHIP.pos.set(30, 22, 10); toast('Gunship', 'Separatist gunship on a search pass.');
  }
  if (GUNSHIP) {
    GUNSHIP.t += dt; GUNSHIP.pos.x = 18 * sin(GUNSHIP.t * .25); GUNSHIP.pos.z = 18 + 10 * cos(GUNSHIP.t * .2); GUNSHIP.pos.y = 20;
    GUNSHIP.g.position.copy(GUNSHIP.pos); GUNSHIP.cool -= dt;
    if (GUNSHIP.cool <= 0 && ALARM.lv >= 2) { GUNSHIP.cool = .35; const dir = me.pos.clone().sub(GUNSHIP.pos).normalize(); spawnBolt(GUNSHIP.pos.clone(), dir, { spd: 64, dmg: 10, col: 0xff4422 }, 'foe', GUNSHIP); }
  }
  for (const f of FOES) {
    if (!f.alive) { if (f.g) f.g.position.y = f.pos.y + .2; continue; }
    f.cool = Math.max(0, f.cool - dt);
    const d = f.pos.distanceTo(me.pos);
    // They do not open fire until the player is seen up close, fires, or the alarm is up.
    const seen = d < (f.kind === 'turret' ? 38 : 26) && (ALARM.lv > 0 || d < 16 || RULE.fire === 'free');
    if (seen) { f.fight = true; raiseAlarm(f.pos); }
    if (f.fight) {
      f.yaw = atan2(me.pos.x - f.pos.x, me.pos.z - f.pos.z);
      if (f.kind !== 'turret') {
        const cover = HABIT.loud > 2 ? 1 : 0; // adaptive: after loud play they keep more distance
        const want = 10 + cover * 4;
        if (d > want + 2) { f.pos.x += sin(f.yaw) * 2.2 * dt; f.pos.z += cos(f.yaw) * 2.2 * dt; }
        if (d < want - 3) { f.pos.x -= sin(f.yaw) * 1.6 * dt; f.pos.z -= cos(f.yaw) * 1.6 * dt; }
      }
      if (f.cool <= 0 && d < 48) { f.cool = f.kind === 'b2' ? .28 : .55; const from = f.pos.clone(); from.y += 1.3; const dir = me.pos.clone().sub(from).setY(me.pos.y + 1.1 - from.y).normalize(); dir.x += rnd(-.03, .03); dir.z += rnd(-.03, .03); spawnBolt(from, dir.normalize(), { spd: 62, dmg: f.kind === 'b2' ? 14 : 9, col: 0xff3a22 }, 'foe', f); if (random() < .08) { snd('droid'); caption('foe', pick(['Roger roger.', 'Blast them!', 'Open fire.'])); } }
    } else if (f.kind !== 'turret') {
      f.yaw += sin(G.t * .4 + f.pos.x) * dt * .4;
    }
    f.pos.y = H(f.pos.x, f.pos.z); f.g.position.copy(f.pos); f.g.rotation.y = f.yaw;
    if (f.kind !== 'turret') { const bob = f.fight ? 3.2 : 1.2; f.g.position.y += abs(sin(G.t * bob + f.pos.x)) * .04; }
  }
  if (ALARM.lv >= 2) {
    ALARM.t -= dt;
    if (ALARM.t < 18 && REINF < 2 && FOES.filter(f => f.alive).length < 12) { REINF++; FOES.push(...[]); spawnRein(); }
  }
}
function spawnRein() {
  for (let i = 0; i < 3; i++) {
    const kind = HABIT.boom > 0 || i === 0 ? 'b2' : 'b1';
    const x = rnd(-16, 16), z = 62; const body = makeDroid(kind);
    const f = { kind, side: 'foe', pos: V3(x, H(x, z), z), yaw: PI, hp: kind === 'b2' ? 160 : 55, max: 160, alive: true, fight: true, cool: .4, gun: 'dc15s', ammo: 40, reserve: 99, g: body.g, post: V3(x, 0, z) };
    f.g.position.copy(f.pos); FOES.push(f);
  }
  toast('Reinforcements', 'More droids from the tower.');
}
const HABIT = { loud: 0, boom: 0, hack: 0 };
