// Player, camera, loop and the test hooks the smoke test drives.
const me = { pos: V3(0, 0, -26), yaw: 0, hp: 140, max: 140, alive: true, side: 'squad', jedi: true, saberOn: true, gun: 'saber', ammo: 1, reserve: 1, cool: 0, swing: 0, g: null, bones: null };
const cam = { yaw: 0, pitch: -.1, dist: 5.4 };
let playerBody = null, saberMesh = null;
function buildMe() {
  playerBody = makeHuman(store.jedi ? 'jedi' : 'clone', 0x3d6ad6);
  me.g = playerBody.g; me.bones = playerBody.bones;
  saberMesh = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 1.15, 8), new THREE.MeshBasicMaterial({ color: 0x66c8ff, fog: false }));
  saberMesh.position.set(0, -.7, 0); me.bones.hdR.add(saberMesh);
}
function restyleMe() {
  if (me.g) scene.remove(me.g); if (saberMesh) scene.remove(saberMesh);
  playerBody = makeHuman(me.jedi ? 'jedi' : 'clone', 0x3d6ad6);
  me.g = playerBody.g; me.bones = playerBody.bones;
  saberMesh = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1.35, 8), new THREE.MeshBasicMaterial({ color: me.saberCol || 0x66c8ff, fog: false }));
  const glow = new THREE.PointLight(me.saberCol || 0x66c8ff, 2.2, 6, 2); saberMesh.add(glow);
  scene.add(saberMesh);
  saberMesh.visible = !!me.jedi;
}
function meTick(dt) {
  if (!me.alive || G.mode !== 'play') return;
  cam.yaw -= mouse.dx * .0022; cam.pitch = clamp(cam.pitch - mouse.dy * .002, -1.1, .7); mouse.dx = mouse.dy = 0;
  me.yaw = cam.yaw;
  let f = (key.KeyW ? 1 : 0) - (key.KeyS ? 1 : 0), s = (key.KeyD ? 1 : 0) - (key.KeyA ? 1 : 0);
  const sp = (key.ShiftLeft ? 7.2 : 4.4) * (key.KeyC ? .55 : 1);
  if (f || s) { const l = hypot(f, s); f /= l; s /= l; const nx = me.pos.x + (sin(cam.yaw) * f + cos(cam.yaw) * s) * sp * dt; const nz = me.pos.z + (cos(cam.yaw) * f - sin(cam.yaw) * s) * sp * dt; if (!blocked(nx, nz)) { me.pos.x = nx; me.pos.z = nz; } }
  me.pos.y = H(me.pos.x, me.pos.z);
  me.cool = Math.max(0, me.cool - dt); me.swing = Math.max(0, me.swing - dt);
  if ((key.M0 || hit.M0) && !wheelOn && !typing) fireWeapon(me);
  if (hit.KeyR) { me.ammo = WEAP[me.gun].mag; }
  if (hit.Digit1) me.gun = me.jedi ? 'saber' : 'dc15a';
  if (hit.Digit2) me.gun = 'dc15s';
  if (hit.Digit3) me.gun = 'nade';
  if (hit.Digit4) me.gun = 'rocket';
  if (hit.Digit5 && me.jedi) me.gun = 'saber';
  if (hit.KeyF) { if (hypot(me.pos.x - TERM.pos.x, me.pos.z - TERM.pos.z) < 2.4) tryHack(); else if (me.jedi) swingSaber(me); }
  if (hit.KeyX || hit.KeyQ) wheel(!wheelOn);
  if (hit.KeyT) comms(!typing);
  if (hit.KeyV) micStart();
  me.g.position.copy(me.pos); me.g.rotation.y = me.yaw;
  walkPose(me, G.t, hypot(f, s) * sp);
  if (saberMesh) { saberMesh.visible = !!me.jedi && me.gun === 'saber'; saberMesh.material.color.setHex(me.saberCol || 0x66c8ff); saberMesh.position.set(me.pos.x + cos(me.yaw) * .38, me.pos.y + 1.15, me.pos.z - sin(me.yaw) * .38); saberMesh.rotation.set(.2, me.yaw, .15 + (me.swing > 0 ? 1.1 : 0)); }
  saberHum(!!me.jedi && me.gun === 'saber' && G.mode === 'play');
  const back = cam.dist, cy = me.pos.y + 1.7;
  camera.position.set(me.pos.x - sin(cam.yaw) * back, cy + 1.3 - cam.pitch * 1.4, me.pos.z - cos(cam.yaw) * back);
  camera.lookAt(me.pos.x + sin(cam.yaw) * 6, me.pos.y + 1.4, me.pos.z + cos(cam.yaw) * 6);
  if (G.shake > 0) { camera.position.x += rnd(-.2, .2) * G.shake; camera.position.y += rnd(-.15, .15) * G.shake; G.shake *= .86; }
}
function titleView() {
  camera.position.set(-8, H(-8, -34) + 3.2, -34); camera.lookAt(0, H(0, -22) + 1.4, -18);
}
let last = performance.now();
function frame(now) {
  const raw = Math.min(.05, (now - last) / 1000); last = now;
  const dt = raw * (G.slow < 1 ? G.slow : 1); if (G.slow < 1) G.slow = Math.min(1, G.slow + raw * .5);
  G.t += dt; G.hot = Math.max(0, G.hot - dt);
  tickAfter(dt);
  if (G.mode === 'play') { meTick(dt); squadTick(dt); foesTick(dt); boltsTick(dt); debrisTick(dt); missionTick(dt); hud(); }
  else titleView();
  musicTick(raw);
  for (const k in hit) hit[k] = 0;
  renderFrame();
  requestAnimationFrame(frame);
}
async function boot() {
  try {
    resize(); buildLights(); motionLoad(); await debrisInit(); buildWorld(); buildMe(); uiSetup();
    await setupPost();
    show('title'); $('#load').classList.add('off');
    window.CW = {
      ready: true, G, me, MATES, FOES, TOWER, TERM, MISSION, ALARM, BOLTS, GFX,
      startDesert, command, wheel, collapseTower, hitTower, fireWeapon, swingSaber, tryHack,
      tone: renderer.toneMapping, n8: () => !!GFX.n8on,
      step(dt) { meTick(dt); squadTick(dt); foesTick(dt); boltsTick(dt); debrisTick(dt); missionTick(dt); hud(); renderFrame(); },
      shotCombat() { RULE.fire = 'free'; ALARM.lv = 2; G.hot = 7; me.gun = me.jedi ? 'saber' : 'dc15a'; me.saberOn = true; me.swing = .4; if (saberMesh) saberMesh.visible = true; for (let i = 0; i < 8; i++) spawnBolt(V3(me.pos.x + rnd(-1.2, 1.2), me.pos.y + 1.5, me.pos.z + 2 + i * 1.2), V3(0, .01, 1), { spd: 6, dmg: 8, col: 0x6ec8ff }, 'squad', me); for (let i = 0; i < 6; i++) spawnBolt(V3(me.pos.x + rnd(-2, 2), me.pos.y + 1.45, me.pos.z + 9 + i), V3(0, 0, -1), { spd: 6, dmg: 6, col: 0xff3a22 }, 'foe', FOES[0]); for (const f of FOES) if (f.alive) f.fight = true; renderFrame(); }
    };
    requestAnimationFrame(frame);
  } catch (e) { console.error(e); $('#load span').textContent = 'Could not start: ' + e.message; }
}
boot();
