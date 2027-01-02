// Last Assize: Mortal Kombat vs Dragon Ball. Personal fan project. Ki, beams, flight, arenas, finishers.
const BODYMAP = { scorpion: 'cutthroat', subzero: 'thorvald', raiden: 'wraith', liukang: 'hild', kitana: 'sigrid', shaokahn: 'eirik', goku: 'pilgrim', vegeta: 'paladin', piccolo: 'ranger', gohan: 'hild', frieza: 'shroud', cell: 'berserker' };
const SKY = ['goku', 'vegeta', 'piccolo', 'gohan', 'frieza', 'cell'];
const IRON = ['scorpion', 'subzero', 'raiden', 'liukang', 'kitana', 'shaokahn'];
const ARENAS = {
  pit: { n: 'The Pit', sky: [.02, .03, .07], fog: [.04, .05, .1], floor: 0x3a342c, sun: 0xc8d4ff },
  throne: { n: "Shao Kahn's Throne", sky: [.08, .03, .02], fog: [.12, .05, .03], floor: 0x4a3020, sun: 0xffb070 },
  reach: { n: 'Namek', sky: [.18, .42, .22], fog: [.22, .4, .24], floor: 0x3d7a48, sun: 0xd8ffd0 },
  ring: { n: 'World Tournament', sky: [.4, .62, .9], fog: [.5, .66, .84], floor: 0xd8c49a, sun: 0xfff2d0 },
};
let ARENA = 'pit', clashBeams = [], vsOn = 0, finishT = 0, arenaRoot = null, pitRails = [], ringEdge = null, courtHidden = 0;
const clashCast = (id, n, t, plea, o) => {
  CAST[id] = { n, t, plea, hold: o.hold || 'box', s: o.s || 1, spd: o.spd || 3.6, pw: o.pw || 1, col: o.col, c: o.c, moves: o.moves || {}, el: o.el, tough: o.tough, boss: o.boss, form: o.form, sky: SKY.includes(id), S: { s0: o.S[0], s1: o.S[1], s2: o.S[2] }, sup: o.sup, sen: o.sen, end: o.end, sn: o.sn || 'strike' };
};
const beamMove = (n, d, o = {}) => sp(n, mv(o.clip || 'beamcast', o.s || 18, o.a || 22, o.r || 22, d, 16, 6.2, { fx: 'x', g: { k: 'beam', el: o.el }, multi: 5, k: .9, beam: 1, shot: 1, ...o }));
clashCast('scorpion', 'Scorpion', 'Spectre of the Shirai Ryu', 'Get over here!', { el: 'fire', col: '#e0b020', c: [2.4, .7, .15], hold: 'fence', spd: 3.9, S: [bolt('Spear', { el: 'fire', geo: 'slug', v: 14, clip: 'spear' }, 8), bolt('Hellfire', { el: 'fire', geo: 'orb', v: 11 }, 8), dash('Teleport Punch', { clip: 'thrust', metal: 0 }, 10)], sup: 'Toasty', sen: 'Spine Rip', end: 'Scorpion coils the spear. The fire goes out, and he is already gone.' });
clashCast('subzero', 'Sub-Zero', 'Lin Kuei cryomancer', 'This fight is over.', { el: 'ice', col: '#8fd0e8', c: [.7, 1.5, 2.1], hold: 'fence', spd: 3.5, S: [bolt('Ice Ball', { el: 'ice', geo: 'shard', v: 10, clip: 'ice' }, 8), bind('Ice Clone', 6), dash('Slide', { clip: 'sweep', metal: 0 }, 9)], sup: 'Deep Freeze', sen: 'Spine Rip', end: 'Sub-Zero leaves a statue of ice where the loser stood.' });
clashCast('raiden', 'Raiden', 'God of Thunder', 'You will kneel.', { el: 'storm', col: '#8ab4ff', c: [.7, 1.2, 2.8], hold: 'regal', spd: 3.4, pw: 1.06, S: [sky('Lightning', { el: 'storm' }), blink('Teleport'), bolt('Torpedo', { el: 'storm', geo: 'shard', v: 14 }, 8)], sup: 'Electric Fly', sen: 'Shocked', end: 'Raiden lowers his hat. The thunder has already passed.' });
clashCast('liukang', 'Liu Kang', 'Shaolin champion', 'Show me what you have.', { el: 'fire', col: '#ff6a32', c: [2.6, .7, .12], hold: 'box', spd: 4.1, S: [bolt('Fireball', { el: 'fire', geo: 'orb', v: 12 }, 8), sp('Bicycle Kick', mv('bicycle', 12, 22, 16, 3.2, 16, 1.8, { multi: 5, limb: 'ftR', k: 1.2, step: 3 })), dash('Flying Kick', { clip: 'upper', metal: 0, up: 8 }, 10)], sup: 'Dragon Fire', sen: 'Arcade Drop', end: 'Liu Kang bows. The fire stays in his hands.' });
clashCast('kitana', 'Kitana', 'Princess of Edenia', 'You are no match.', { el: 'leaf', col: '#7aa0e0', c: [1.6, .5, 1.1], hold: 'fence', spd: 4.3, pw: .94, s: .96, S: [bolt('Fan Toss', { el: 'leaf', geo: 'shard', n: 2, fan: 1.1, v: 12 }, 5), dash('Square Wave', { clip: 'swing', metal: 0 }, 10), rise('Fan Lift', { el: 'leaf' }, 9)], sup: 'Kiss of Death', sen: 'Fan Decap', end: 'Kitana closes both fans. The cut was already finished.' });
clashCast('shaokahn', 'Shao Kahn', 'Emperor of Outworld', 'It is official. You will die.', { el: 'fire', col: '#d4a24a', c: [2.2, 1.4, .4], hold: 'heavy', s: 1.16, spd: 2.9, pw: 1.16, tough: 1.22, boss: 1, S: [bolt('Spear', { el: 'fire', geo: 'slug', v: 13 }, 9), dash('Shoulder Charge', { armor: 1 }, 13), wave('Taunt', { el: 'fire' })], sup: 'Wrath Hammer', sen: 'Emperor Drop', end: 'Shao Kahn laughs. The throne is still his.' });
clashCast('goku', 'Goku', 'Saiyan raised on Earth', 'I can still go further.', { el: 'gold', col: '#f0b040', c: [2.3, 1.5, .4], hold: 'box', spd: 4.2, S: [beamMove('Kamehameha', 2.8, { el: 'gold' }), blink('Instant Transmission'), dash('Dragon Fist', { clip: 'knee', metal: 0, up: 8 }, 10)], sup: 'Spirit Bomb', sen: 'Sent Skyward', end: 'Goku grins, and the gold leaves his hair.' });
CAST.goku.gold = 1;
clashCast('vegeta', 'Vegeta', 'Prince of all Saiyans', 'You are already finished.', { el: 'gold', col: '#7aa0f0', c: [1.2, 1.4, 2.4], hold: 'box', spd: 3.9, pw: 1.08, S: [beamMove('Galick Gun', 2.7, { el: 'gold' }), beamMove('Final Flash', 3.1, { el: 'gold', s: 22, a: 26 }), dash('Amazing Impact', { clip: 'knee', metal: 0 }, 11)], sup: 'Final Flash Barrage', sen: 'Cast Down', end: 'Vegeta turns away. He has already decided the result.' });
clashCast('piccolo', 'Piccolo', 'Namekian guardian', 'Leave this place standing.', { el: 'leaf', col: '#6fbf62', c: [.6, 1.8, .5], hold: 'pole', spd: 3.7, s: 1.06, S: [beamMove('Special Beam Cannon', 2.4, { el: 'leaf', a: 18 }), dash('Demon Rush', { metal: 0 }, 10), ward('Regeneration', { el: 'leaf', heal: 6 }, 5)], sup: 'Hellzone Grenade', sen: 'Returned to Namek', end: 'Piccolo sets a hand on the floor and waits.' });
clashCast('gohan', 'Gohan', 'Scholar and fighter', 'I am not done yet.', { el: 'gold', col: '#f0c060', c: [2.2, 1.6, .5], hold: 'box', spd: 4.0, s: .94, S: [beamMove('Masenko', 2.5, { el: 'gold' }), dash('Flying Kick', { clip: 'knee', metal: 0, up: 7 }, 9), bolt('Ki Blast', { el: 'gold', geo: 'orb', v: 12 }, 7)], sup: 'Father-Son Kamehameha', sen: 'Sent Home', end: 'Gohan bows, once to the winner and once to the ring.' });
clashCast('frieza', 'Frieza', 'Emperor of the universe', 'You may scream. It changes nothing.', { el: 'void', col: '#d080e0', c: [1.6, .5, 2.2], hold: 'regal', spd: 3.8, pw: 1.08, S: [bolt('Death Beam', { el: 'void', geo: 'shard', v: 16 }, 8), bolt('Death Saucer', { el: 'void', geo: 'coin', v: 11 }, 8), beamMove('Death Ball', 2.6, { el: 'void' })], sup: 'Nova Strike', sen: 'Unmade', end: 'Frieza smiles and leaves the ring as if it had never been worth the trip.' });
clashCast('cell', 'Cell', 'Perfect warrior', 'I am the last draft.', { el: 'void', col: '#b8d080', c: [1.1, 1.6, .7], hold: 'heavy', s: 1.1, spd: 3.5, pw: 1.14, tough: 1.2, boss: 1, S: [beamMove('Kamehameha', 2.7, { el: 'void' }), dash('Perfect Rush', { armor: 1 }, 12), bind('Absorb', 6)], sup: 'Solar Kamehameha', sen: 'Undone', end: 'Cell comes apart, and none of the pieces try to stand up.' });

COURT.length = 0; COURT.push(...IRON, ...SKY);
HALL.length = 0;
const openClash = id => !!CAST[id] && (!(CAST[id].boss) || store.won);

const UE2A = { pelvis: 'hips', spine_01: 'spine', spine_02: 'chest', spine_03: 'chest', neck_01: 'neck', head: 'head', upperarm_l: 'uaL', lowerarm_l: 'faL', hand_l: 'hdL', upperarm_r: 'uaR', lowerarm_r: 'faR', hand_r: 'hdR', thigh_l: 'thL', calf_l: 'shL', foot_l: 'ftL', thigh_r: 'thR', calf_r: 'shR', foot_r: 'ftR' };
// Hero rigs keep Mixamo-style names. Fighting poses are authored on the Actor bones and retargeted here.
const MIX2A = { Hips: 'hips', Spine02: 'spine', Spine01: 'chest', Spine: 'chest', neck: 'neck', Head: 'head', LeftArm: 'uaL', LeftForeArm: 'faL', LeftHand: 'hdL', RightArm: 'uaR', RightForeArm: 'faR', RightHand: 'hdR', LeftUpLeg: 'thL', LeftLeg: 'shL', LeftFoot: 'ftL', LeftToeBase: 'ftL', RightUpLeg: 'thR', RightLeg: 'shR', RightFoot: 'ftR', RightToeBase: 'ftR' };
const MIX_ORDER = ['Hips', 'Spine02', 'Spine01', 'Spine', 'neck', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'];
const _rq = new THREE.Quaternion(), _rp = new THREE.Quaternion(), _rd = new THREE.Quaternion(), _rg = new THREE.Quaternion();
const _hv1 = new THREE.Vector3(), _hv2 = new THREE.Vector3(), _hv3 = new THREE.Vector3(), _hv4 = new THREE.Vector3(), _hv5 = new THREE.Vector3(), _hv6 = new THREE.Vector3(), _hq = new THREE.Quaternion();
const _hm = new THREE.Matrix4(), _hm2 = new THREE.Matrix4();
const MIX_ARM = { LeftShoulder: 1, LeftArm: 1, LeftForeArm: 1, LeftHand: 1, RightShoulder: 1, RightArm: 1, RightForeArm: 1, RightHand: 1 };
// Rest orientations are stored in each character's own frame, so a later turn of the fighter does not twist the retarget.
function relQuat(obj, frame, out) {
  obj.getWorldQuaternion(out);
  frame.getWorldQuaternion(_rg);
  return out.premultiply(_rg.invert());
}
const GLB = {};
async function loadClashBodies() {
  const loader = new GLTFLoader();
  const tags = [...document.querySelectorAll('.glb')];
  for (const e of tags) {
    const name = e.dataset.n, raw = Uint8Array.from(atob(e.textContent.trim()), c => c.charCodeAt(0));
    await new Promise((res, rej) => loader.parse(raw.buffer, '', g => { GLB[name] = g; res(); }, rej));
  }
}
function dressClash(f) {
  const g = GLB[f.id]; if (!g) return;
  if (f.clash && f.clash.root) f.clash.root.parent && f.clash.root.parent.remove(f.clash.root);
  const root = cloneSkinned(g.scene);
  root.traverse(o => {
    o.frustumCulled = false;
    if (o.isMesh || o.isSkinnedMesh) {
      o.castShadow = o.receiveShadow = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const cloned = mats.map(m => {
        if (!m) return m;
        const c = m.clone();
        c.side = THREE.DoubleSide;
        if (LITE) { c.normalMap = null; c.roughness = Math.max(c.roughness || 0.5, 0.55); }
        return c;
      });
      o.material = Array.isArray(o.material) ? cloned : cloned[0];
    }
  });
  // Hero meshes face +Z in glTF; the fight faces along X.
  const bones = {};
  root.traverse(o => { if (o.isBone) bones[o.name] = o; });
  const hero = !!bones.Hips;
  root.rotation.y = hero ? -Math.PI / 2 : 0;
  if (!hero) {
    if (bones.upperarm_l) bones.upperarm_l.rotation.z = -1.15;
    if (bones.upperarm_r) bones.upperarm_r.rotation.z = 1.15;
  }
  f.a.mesh.visible = false;
  // Sit on the Actor's inner pivot so hit leans and ragdoll tumbles move the mesh with the hips.
  f.a.inner.add(root);
  root.updateWorldMatrix(true, true);
  f.clash = { root, bones, rest: {}, hero, srcRest: {}, dstRest: {}, hipY: bones.Hips ? bones.Hips.position.y : 0 };
  for (const n in bones) f.clash.rest[n] = bones[n].quaternion.clone();
  if (hero) {
    const saved = {};
    for (const n of MIX_ORDER) { const src = f.a.b[MIX2A[n]]; if (src) { saved[n] = src.quaternion.clone(); src.quaternion.identity(); } }
    f.a.g.updateWorldMatrix(true, true);
    root.updateWorldMatrix(true, true);
    for (const n of MIX_ORDER) {
      const src = f.a.b[MIX2A[n]], dst = bones[n];
      if (!src || !dst) continue;
      f.clash.srcRest[n] = relQuat(src, f.a.inner, new THREE.Quaternion());
      f.clash.dstRest[n] = relQuat(dst, root, new THREE.Quaternion());
      if (saved[n]) src.quaternion.copy(saved[n]);
    }
    f.a.g.updateWorldMatrix(true, true);
  }
}
// Hero hit reaction is posed on the Mixamo bones. Retargeting the Actor hit clip folds this rig forward.
function heroRecoil(f) {
  const B = f.clash.bones, R = f.clash.rest;
  const u = clamp(1 - f.t / Math.max(10, (f.T || 18) * 0.8), 0.2, 1);
  const aim = (n, x, y, z) => {
    const dst = B[n], rest = R[n];
    if (!dst || !rest) return;
    _rq.copy(rest);
    _rp.setFromEuler(new THREE.Euler(x * u, y * u, z * u, 'XYZ'));
    _rq.multiply(_rp);
    dst.quaternion.slerp(_rq, Math.min(1, 0.35 + u));
    dst.updateWorldMatrix(false, true);
  };
  aim('Hips', 0, 0, 0);
  aim('Spine02', -0.34, 0, 0);
  aim('Spine01', -0.24, 0, 0);
  aim('Spine', -0.14, 0, 0);
  aim('neck', -0.16, 0, 0);
  aim('Head', -0.42, 0, 0);
  aim('LeftUpLeg', 0.08, 0, 0.04);
  aim('RightUpLeg', 0.04, 0, -0.04);
  aim('LeftLeg', 0.18, 0, 0);
  aim('RightLeg', 0.12, 0, 0);
  aim('LeftFoot', 0, 0, 0);
  aim('RightFoot', 0, 0, 0);
  if (B.Hips) B.Hips.position.y = f.clash.hipY - 0.03 * u;
}
function heroPos(o, v) {
  o.updateWorldMatrix(true, false);
  return v.setFromMatrixPosition(o.matrixWorld);
}
// Point a hero bone so its child follows a world direction. Shortest-arc aim keeps the T-pose bind from swinging the limb out of the fight plane.
function heroAim(dst, child, dir) {
  if (!dst || !child || !dst.parent) return;
  heroPos(dst, _hv1); heroPos(child, _hv2);
  _hv3.copy(_hv2).sub(_hv1);
  if (_hv3.lengthSq() < 1e-8 || dir.lengthSq() < 1e-8) return;
  _hv3.normalize();
  _hv4.copy(dir).normalize();
  if (_hv3.dot(_hv4) > 0.9995) return;
  _hq.setFromUnitVectors(_hv3, _hv4);
  dst.matrixWorld.decompose(_hv5, _rp, _hv6);
  _rp.premultiply(_hq);
  // The right-side fighter is mirrored with scale.x = -1. A parent quaternion drops that reflection, so the local rotation is taken from the full parent matrix.
  _hm.compose(_hv5, _rp, _hv6);
  _hm2.copy(dst.parent.matrixWorld).invert().multiply(_hm);
  _hv1.copy(dst.position); _hv2.copy(dst.scale);
  _hm2.decompose(dst.position, dst.quaternion, dst.scale);
  dst.position.copy(_hv1); dst.scale.copy(_hv2);
  dst.updateWorldMatrix(false, true);
}
function heroAimSeg(dst, child, from, to) {
  if (!from || !to) return;
  heroPos(from, _hv1); heroPos(to, _hv2);
  heroAim(dst, child, _hv4.copy(_hv2).sub(_hv1));
}
function heroAimAxis(dst, child, src) {
  if (!src) return;
  src.updateWorldMatrix(true, false);
  heroAim(dst, child, _hv4.set(0, 1, 0).transformDirection(src.matrixWorld));
}
// Hunyuan heroes rest in a T-pose. The fight rig rests with the arms down, so rotation deltas leave the guard out to the sides.
// Shoulders, arms, forearms and hands are aimed at the fight rig's limb directions instead.
function heroArms(f) {
  const a = f.a.b, B = f.clash.bones;
  f.a.g.updateWorldMatrix(true, true);
  f.clash.root.updateWorldMatrix(true, true);
  heroAimSeg(B.LeftShoulder, B.LeftArm, a.chest, a.uaL);
  heroAimSeg(B.LeftArm, B.LeftForeArm, a.uaL, a.faL);
  heroAimSeg(B.LeftForeArm, B.LeftHand, a.faL, a.hdL);
  heroAimAxis(B.LeftHand, B.LeftHand_End, a.hdL);
  heroAimSeg(B.RightShoulder, B.RightArm, a.chest, a.uaR);
  heroAimSeg(B.RightArm, B.RightForeArm, a.uaR, a.faR);
  heroAimSeg(B.RightForeArm, B.RightHand, a.faR, a.hdR);
  heroAimAxis(B.RightHand, B.RightHand_End, a.hdR);
}
function syncClash(f) {
  if (!f.clash) return;
  const a = f.a, B = f.clash.bones, R0 = f.clash.rest;
  if (f.clash.hero) {
    a.g.updateWorldMatrix(true, true);
    f.clash.root.updateWorldMatrix(true, true);
    for (const n of MIX_ORDER) {
      if (MIX_ARM[n]) continue;
      const src = a.b[MIX2A[n]], dst = B[n];
      if (!src || !dst || !f.clash.srcRest[n]) continue;
      relQuat(src, a.inner, _rq);
      _rd.copy(_rq).multiply(_rp.copy(f.clash.srcRest[n]).invert());
      _rd.multiply(f.clash.dstRest[n]);
      f.clash.root.getWorldQuaternion(_rq);
      _rd.premultiply(_rq);
      dst.parent.getWorldQuaternion(_rp);
      dst.quaternion.copy(_rp.invert()).multiply(_rd);
      dst.updateWorldMatrix(false, true);
    }
    if (B.Hips) B.Hips.position.y = f.clash.hipY + (a.b.hips.position.y - a.hipY);
    if (f.st === 'hit' && !(f.rag && f.rag.full) && !(f.phys && f.phys.full)) heroRecoil(f);
    heroArms(f);
  } else {
    for (const ue in UE2A) {
      const src = a.b[UE2A[ue]], dst = B[ue];
      if (!src || !dst) continue;
      dst.quaternion.copy(R0[ue]).multiply(src.quaternion);
    }
  }
  if (f.id === 'goku') {
    const gold = f.form > 0;
    f.clash.root.traverse(o => {
      if (!(o.isMesh || o.isSkinnedMesh) || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m || !/hair/i.test(m.name || '')) continue;
        if (gold) { m.color.setRGB(1.25, 0.86, 0.16); m.emissive && m.emissive.setRGB(0.55, 0.32, 0.04); m.emissiveIntensity = 0.8; }
        else { m.color.setRGB(0.03, 0.025, 0.02); m.emissive && m.emissive.setRGB(0, 0, 0); m.emissiveIntensity = 0; }
      }
    });
    if (!gold) return;
    if (!LITE && random() < 0.5) puff(f.x + rnd(-.3, .3), f.y + rnd(.2, 1.8), rnd(-.2, .2), { c: [2.4, 1.8, .4], l: .35, s: .08, g: -3, sp: .4, vy: 1.4 });
  }
}

function hideCourt() {
  if (courtHidden) return;
  courtHidden = 1;
  if (scene.userData.floor) scene.userData.floor.visible = false;
  for (const o of scene.userData.courtBits || []) { o.userData.court = 1; o.visible = false; }
  for (const f of fires) if (f.l) f.l.visible = false;
}
function arenaMesh(geo, color, x, y, z, sx = 1, sy = 1, sz = 1, rough = 0.7) {
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: rough < 0.4 ? 0.35 : 0.04 }));
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = m.receiveShadow = true; m.userData.arena = 1;
  arenaRoot.add(m); return m;
}
function buildArena(id) {
  if (arenaRoot) { scene.remove(arenaRoot); arenaRoot.traverse(o => { if (o.geometry && o.geometry !== GEO.box) o.geometry.dispose?.(); }); }
  arenaRoot = new THREE.Group(); arenaRoot.userData.arena = 1; scene.add(arenaRoot);
  pitRails = []; ringEdge = null;
  const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 12), cone = new THREE.ConeGeometry(1, 1, 8), sph = new THREE.SphereGeometry(1, 12, 8);
  if (id === 'pit') {
    arenaMesh(box, 0x2a241c, 0, -0.08, 0, 14, 0.16, 2.3, 0.85);
    arenaMesh(box, 0x1a120c, 0, -3.2, 0, 28, 0.2, 16, 1);
    for (let i = -8; i <= 8; i++) arenaMesh(cone, 0xc8c2b4, i * 1.05, -1.15, (i % 2 ? 1.55 : -1.55), 0.16, 2.3, 0.16, 0.4);
    arenaMesh(sph, 0xdde6ff, -6.5, 4.6, -9, 0.85, 0.85, 0.85, 0.25).material.emissive = new THREE.Color(0xaabbdd);
    // Near rail sits behind the fight camera line so it no longer cuts the fighters in half.
    for (const z of [-1.7, 3.15]) for (let i = -5; i <= 5; i++) {
      const post = arenaMesh(cyl, 0x3a3028, i * 1.15, 0.55, z, 0.08, 1.1, 0.08, 0.6);
      pitRails.push(post);
    }
    for (const z of [-1.7, 3.15]) arenaMesh(box, 0x4a3a2c, 0, 1.05, z, 12.2, 0.08, 0.08, 0.55);
    arenaMesh(sph, 0xdde6ff, 8, 9, -14, 1.3, 1.3, 1.3, 0.3).material.emissive = new THREE.Color(0x8899bb);
    arenaMesh(box, 0x0a1020, 0, 6, -18, 40, 16, 0.4, 1);
  } else if (id === 'throne') {
    arenaMesh(box, 0x3a281c, 0, -0.06, 0, 16, 0.12, 8, 0.8);
    arenaMesh(box, 0x5a4030, 0, 0.85, -4.4, 3.4, 1.7, 1.5, 0.55);
    arenaMesh(box, 0x6a4a28, 0, 2.35, -4.8, 2.6, 1.8, 0.35, 0.45);
    arenaMesh(box, 0x3a2418, 0, 1.7, -4.55, 1.5, 0.18, 0.7, 0.5);
    for (const x of [-5.2, -2.6, 2.6, 5.2]) { arenaMesh(cyl, 0x4a3828, x, 2.0, -4.6, 0.32, 4.0, 0.32, 0.7); const flame = arenaMesh(sph, 0xff7a30, x, 4.15, -4.6, 0.32, 0.42, 0.32, 0.3); flame.material.emissive = new THREE.Color(0xff6622); }
    for (const x of [-3.6, 3.6]) arenaMesh(box, 0x8a2018, x, 2.5, -5.3, 0.9, 2.2, 0.05, 0.8);
    arenaMesh(box, 0x1a0c08, 0, 5, -12, 28, 12, 0.4, 1);
  } else if (id === 'reach') {
    arenaMesh(box, 0x2f6a3c, 0, -0.05, 0, 18, 0.1, 10, 0.9);
    const water = arenaMesh(box, 0x2a6a88, 0, -0.12, -6.5, 22, 0.04, 6, 0.15); water.material.metalness = 0.4; water.material.roughness = 0.18;
    for (const [x, z, s] of [[-5.2, -3.4, 1.25], [5.4, -3.6, 1.1], [-2.4, -4.6, 0.9], [3.2, -4.8, 1.05], [0.2, -5.4, 0.8]]) {
      arenaMesh(cyl, 0x6a4a32, x, 0.7 * s, z, 0.16 * s, 1.4 * s, 0.16 * s, 0.8);
      arenaMesh(sph, 0x3d8a48, x, 1.7 * s, z, 0.9 * s, 0.7 * s, 0.9 * s, 0.7);
    }
    for (const x of [-8, 8]) arenaMesh(cone, 0x6a7a62, x, 1.4, -5, 0.7, 2.8, 0.7, 0.85);
    arenaMesh(box, 0x3a7a40, 0, 6, -14, 36, 14, 0.3, 1);
  } else {
    arenaMesh(box, 0xe6d3a4, 0, 0.02, 0, 12, 0.08, 8, 0.55);
    for (let i = -5; i <= 5; i++) arenaMesh(box, 0xc4ae82, i * 1.05, 0.07, 0, 0.04, 0.02, 7.6, 0.6);
    ringEdge = arenaMesh(box, 0x8a7050, 0, 0.12, 4.1, 12.2, 0.18, 0.22, 0.7);
    arenaMesh(box, 0x8a7050, 0, 0.12, -4.1, 12.2, 0.18, 0.22, 0.7);
    arenaMesh(box, 0xc8b48a, 0, 1.7, -5.6, 4.4, 3.4, 1.3, 0.7);
    arenaMesh(cone, 0xb44432, 0, 3.8, -5.6, 2.7, 1.3, 2.3, 0.6);
    for (let r = 0; r < 3; r++) for (let i = -7; i <= 7; i++) {
      const x = i * 0.72, z = -4.3 - r * 0.38, y = 0.55 + r * 0.42;
      arenaMesh(cyl, i % 2 ? 0xc45a3a : 0x2a3a5a, x, y, z, 0.12, 0.55, 0.1, 0.7);
      arenaMesh(sph, 0xd8b090, x, y + 0.38, z, 0.13, 0.13, 0.13, 0.6);
    }
    arenaMesh(box, 0x87b4e0, 0, 6, -14, 36, 14, 0.3, 1);
  }
}
function breakArena(x, power) {
  if (ARENA === 'pit' && pitRails.length && (power > 8 || abs(x) > 4.2)) {
    const post = pitRails.find(p => p.visible && abs(p.position.x - x) < 2.2) || pitRails.find(p => p.visible);
    if (post) { post.visible = false; for (let i = 0; i < 8; i++) chunk('plank', V3(post.position.x, 0.6, post.position.z), V3(rnd(-3, 3), rnd(2, 5), rnd(-2, 2)), rnd(.3, .7), { l: 10 }); }
  }
  if (ARENA === 'ring' && ringEdge && ringEdge.visible && power > 12) {
    ringEdge.visible = false; ringEdge.scale.y = 0.02;
    for (let i = 0; i < 10; i++) chunk('plank', V3(rnd(-4, 4), 0.2, 4.1), V3(rnd(-2, 2), rnd(1, 4), rnd(1, 3)), rnd(.3, .6), { l: 10 });
  }
}
function setArena(id) {
  ARENA = ARENAS[id] ? id : 'pit';
  const A = ARENAS[ARENA];
  scene.background = new THREE.Color(...A.sky);
  if (scene.fog) { scene.fog.color.setRGB(...A.fog); scene.fog.density = ARENA === 'ring' ? 0.008 : ARENA === 'reach' ? 0.012 : 0.018; }
  sun.color.setHex(A.sun);
  if (floorM) floorM.color.setHex(A.floor);
  scene.userData.arena = ARENA;
  hemi.color.setHex(ARENA === 'reach' ? 0x8fbf78 : ARENA === 'ring' ? 0xcfe4ff : ARENA === 'throne' ? 0xc48a62 : 0x6a7a9a);
  backL.color.setHex(ARENA === 'reach' ? 0xb6e0a0 : ARENA === 'ring' ? 0xfff4d8 : 0x7fc4d8);
  hideCourt();
  buildArena(ARENA);
}

// beam clash
function beamTick() {
  const beams = shots.filter(s => s.beam);
  for (let i = 0; i < beams.length; i++) for (let j = i + 1; j < beams.length; j++) {
    const a = beams[i], b = beams[j];
    if (a.f === b.f) continue;
    if (abs(a.x - b.x) < 1.6 && abs(a.y - b.y) < 0.7) {
      if (!R.clash) { R.clash = { a: a.f, b: b.f, t: 0, pa: 0, pb: 0, x: (a.x + b.x) / 2 }; cry('Beam Clash', 'mash punch', 2); }
      a.hold = b.hold = 1;
    }
  }
  if (R && R.clash) {
    const c = R.clash; c.t++;
    const mash = f => { const o = f.i === 1 && R.mode === 'case' ? { J: random() < 0.08 + (R.lv || .5) * 0.1 } : human(f.i); if (o.J || o.K || o.L) { if (f === c.a) c.pa++; else c.pb++; } };
    mash(c.a); mash(c.b);
    const mid = c.x + (c.pa - c.pb) * 0.04;
    flash(V3(mid, 1.3, .4), [2.2, 2.0, 1.2], 18, .12, 8);
    if (c.t > 90 || abs(c.pa - c.pb) > 14) {
      const win = c.pa === c.pb ? null : c.pa > c.pb ? c.a : c.b;
      shots.forEach(s => { if (s.beam) s.t = 999; });
      if (win) { const lose = foe(win); strike(win, lose, { ...BASE.dk, d: 16, k: 6, up: 4, big: 1, sp: 1, beam: 1, superHit: 1 }); }
      R.clash = null; cry(win ? win.C.n : 'Even', win ? 'breaks the clash' : '', 1.2);
    }
  }
}

function fireBeam(f) {
  const y = 1.28 * f.C.s, x = f.x + f.face * .9;
  const E = EL[f.C.el] || EL.gold;
  const o = new THREE.Mesh(g3('beam'), beamMat(E.c.map(v => .6 + v * .9), E.c));
  scene.add(o);
  shots.push({ f, m: f.m, t: 0, beam: 1, x, y, p: V3(x, y, .05), vx: f.face * 7.5, o, l: 70, E });
  E.snd();
}

// wrap shot step end to draw beams and clash
const _shotsStep = shotsStep;
shotsStep = function () {
  for (const s of shots) if (s.beam && s.o && !s.hold) {
    const L = 2.4; s.o.scale.set(L, .16 + .03 * sin(s.t), .16); s.o.position.set(s.x + s.vx * 0.02, s.y, .05);
    s.o.material.uniforms.L.value = L * 5;
  }
  _shotsStep();
  for (const s of shots) if (s.beam && s.o) { s.o.rotation.set(0, s.vx < 0 ? PI : 0, 0); s.o.position.set(s.x, s.y, .05); }
  beamTick();
};

const _fire = fire;
fire = function (f, fx) {
  if (f.m && f.m.beam) return fireBeam(f);
  return _fire(f, fx);
};

const _moveFx = moveFx;
moveFx = function (f) {
  if (f.m && f.m.beam && f.t === f.m.s) fireBeam(f);
  return _moveFx(f);
};

const _connect = connect;
connect = function (f, m, src) {
  const r = _connect(f, m, src);
  return r;
};

const _strike = strike;
strike = function (f, e, m, src) {
  _strike(f, e, m, src);
  if (e && e.hp > 0) hitImpulse(f, e, m);
  else if (e) startRagdoll(e, f.face, 0.6, 14, 1);
  if (e && (m.big || m.k > 4 || m.superHit)) breakArena(e.x, m.superHit ? 16 : (m.k || 6));
  if (f.m && /Spear/.test(f.m.n || '') && f.id === 'scorpion') cry('Get over here!', '', 0.8);
  // squash
  if (e && e.a) { e.a.g.scale.y = e.C.s * 0.92; setTimeout(() => { if (e.a) e.a.g.scale.y = e.C.s; }, 80); }
};

const _control = control;
control = function (f, o) {
  if (R && R.clash) return;
  // flight / hover for sky fighters
  if (f.C.sky && f.airb && o.u && f.st !== 'atk') { f.fly = 1; f.vy = lerp(f.vy, 0.4, 0.2); f.vx = o.x * f.spd * 1.15; f.st = 'jump'; f.a.fly = 1; if (!LITE && f.t % 3 === 0) { const ghost = f.a.g; void ghost; puff(f.x - f.vx * .04, f.y + 1, 0, { c: f.C.c, a: .25, l: .25, s: .2, g: 0, sp: 0 }); } }
  else if (!f.airb) { f.fly = 0; f.a.fly = 0; }
  // air dash
  if (f.airb && o.x && f.lastTap !== o.x && G.t - (f.tapT || -9) < .24 && f.tapD === o.x) { f.vx = o.x * f.spd * 2.8; f.tapT = -9; }
  // transform
  if (f.id === 'goku' && o.O && o.d && f.meter >= 200 && f.form <= 0 && f.free) { f.meter -= 200; f.form = 720; f.a.play('transform', 1.2); say(f.i, 'Super Saiyan', 'gold hair and aura'); SFX.super(f.id); return; }
  return _control(f, o);
};

const _body = body;
body = function (f) {
  if (f.fly && f.airb) { f.vy *= 0.86; f.y = max(0.4, f.y); }
  _body(f);
  // head track
  const e = foe(f); if (e && f.a && f.free) f.a.look = clamp((e.x - f.x) * f.face * 0.15, -0.6, 0.6);
};

const _dress = dress;
dress = function (f, dt) {
  _dress(f, dt);
  syncClash(f);
  if (f.form > 0 && f.a.mat && f.a.mat.u) f.a.mat.u.rage.value = 0.55;
};

const _ko = ko;
ko = function (f, e, m) {
  _ko(f, e, m);
  if (R.st === 'verdict') { cry('Finish Him', 'press Special', 3.2); finishT = 1; }
};

function takeClash(k) {
  if (!openClash(k)) return;
  SFX.pick(); const i = chosen[0] ? 1 : 0; chosen[i] = k; if (i === 0) { store.last = k; keep(); }
  if (mode === 'case') { ladder = { me: k, i: 0, run: [...IRON, ...SKY].filter(q => q !== k && !CAST[q].boss).sort(() => random() - .5).slice(0, 4).concat(SKY.includes(k) ? 'shaokahn' : 'cell') }; return showVs(ladder.me, ladder.run[0], () => nextCase()); }
  picked = null; if (i === 0) return cards(); showVs(chosen[0], chosen[1], () => enter(mode, chosen[0], chosen[1]));
}
function showVs(a, b, then) {
  vsOn = 1; screenTo('vs'); G.mode = 'vs';
  const A = CAST[a], B = CAST[b];
  $('#vs').innerHTML = `<div class="vsbox"><div><b style="color:${A.col}">${A.n}</b><span>${A.t}</span></div><em>VS</em><div><b style="color:${B.col}">${B.n}</b><span>${B.t}</span></div></div><div class="arenas">${Object.entries(ARENAS).map(([k, v]) => `<button data-ar="${k}" class="${(store.arena || 'pit') === k ? 'sel' : ''}">${v.n}</button>`).join('')}</div><button class="main" id="vsgo">Fight</button>`;
  document.querySelectorAll('[data-ar]').forEach(btn => btn.onclick = () => { store.arena = btn.dataset.ar; keep(); setArena(store.arena); showVs(a, b, then); });
  $('#vsgo').onclick = () => { vsOn = 0; then(); };
}
function clashCards() {
  const n = chosen[0] ? 1 : 0; $('#select .who').textContent = mode === 'versus' ? (n ? 'Second player, choose' : 'First player, choose') : mode === 'practice' && n ? 'Choose who to practise on' : 'Choose a fighter';
  $('#tabs').innerHTML = ['Mortal Kombat', 'Dragon Ball'].map((n, i) => `<button data-tab="${i}" class="${i === tab ? 'sel' : ''}">${n}</button>`).join('');
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { SFX.ui(); tab = +b.dataset.tab; clashCards(); hover([IRON, SKY][tab].includes(cursor) ? cursor : [IRON, SKY][tab][0]); });
  const list = [IRON, SKY][tab];
  $('#cards').innerHTML = list.map(k => `<button data-f="${k}" style="--c:${CAST[k].col}" ${openClash(k) ? '' : 'disabled'}><b>${openClash(k) ? CAST[k].n : 'Sealed'}</b><span>${openClash(k) ? CAST[k].t : 'Win a ladder to open'}</span></button>`).join('');
  document.querySelectorAll('#cards button').forEach(b => { b.onpointerenter = b.onfocus = () => hover(b.dataset.f); b.onclick = () => { if (touchOn && picked !== b.dataset.f) { picked = b.dataset.f; SFX.ui(); return hover(picked); } takeClash(b.dataset.f); }; });
}
function clashHover(k) {
  if (!CAST[k] || !COURT.includes(k)) k = COURT[0];
  cursor = k; look(k);
  const C = CAST[k];
  $('#bio').innerHTML = `<h2 style="color:${C.col}">${C.n}</h2><p>${C.t}. ${C.plea}</p><ul>${['s0', 's1', 's2'].map(s => `<li><span>${CMD[s].map(c => `<kbd>${c}</kbd>`).join('')}</span>${C.S[s].n}</li>`).join('')}<li><span><kbd>O</kbd></span>${C.sup}</li>${C.gold ? '<li><span><kbd>Down</kbd><kbd>O</kbd></span>Super Saiyan</li>' : ''}</ul>`;
  document.querySelectorAll('#cards button').forEach(b => b.classList.toggle('sel', b.dataset.f === k));
}
const _reflectClash = reflect;
reflect = function () {
  _reflectClash();
  if (arenaRoot && scene.userData.floor) scene.userData.floor.visible = false;
};
function clashAfterBegin() {
  cryT = 0; const cryEl = document.querySelector('#cry'); if (cryEl) cryEl.classList.remove('on');
  for (const id of ['#say0', '#say1']) { const e = document.querySelector(id); if (e) e.classList.remove('on'); }
  if (typeof sayT !== 'undefined') { sayT[0] = 0; sayT[1] = 0; }
  setArena(store.arena || 'pit');
  for (const f of P) dressClash(f);
  if (R && R.mode !== 'practice') cry('Round ' + (R.round || 1), 'Fight', 1.1);
}
async function swapBody(id, buf) {
  const loader = new GLTFLoader();
  const raw = buf instanceof ArrayBuffer ? buf : buf.buffer;
  await new Promise((res, rej) => loader.parse(raw, '', g => { GLB[id] = g; res(); }, rej));
  for (const f of (typeof P !== 'undefined' ? P : [])) if (f && f.id === id) dressClash(f);
  if (typeof show !== 'undefined' && show && show.id === id) dressClash(show);
}
function clashAfterSentence(f) {
  const e = foe(f);
  startRagdoll(e, f.face, 1, 16, 1);
  if (f.C.sky) { e.vy = 14; e.vx = f.face * 2; cry(f.C.sen, 'skyward', 2); }
  else cry(f.C.sen, '', 2);
}
