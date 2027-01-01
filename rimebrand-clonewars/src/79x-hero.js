// Realistic Anakin. Mesh2Motion clips already sit on this Mixamo-style skeleton,
// so an AnimationMixer plays them directly. The saber stays on saber_socket.
const CWHERO = { gltf: null, clips: null, low: false, pairs: null, root: null, skin: null, bones: null, mixer: null, actions: null, cur: null, t: 0, landT: 0, wasAir: false, parryT: 0, dead: false };
const HERO_BONES = ['Hips', 'Spine02', 'Spine01', 'Spine', 'neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot', 'Cape_C_01', 'Cape_L_01', 'Cape_R_01'];
const HV = new THREE.Vector3();
// Strike moment inside each attack clip, as a fraction of the clip. Playback is warped so that moment lands on the game hit window.
const HERO_STRIKE = { Light1: .34, Light2: .50, Light3: .36, Heavy: .48 };
const HAIM = new THREE.Vector3(), HCUR = new THREE.Vector3(), HQ = new THREE.Quaternion(), HW = new THREE.Quaternion(), HP = new THREE.Quaternion();

async function cwHeroLoad() {
  CWHERO.low = !!touchOn || /[?&]lowhero/.test(location.search) || !!store.heroLow;
  const el = document.querySelector('script.anakin'); if (!el || CWHERO.low) return;
  const bytes = Uint8Array.from(atob(el.textContent.trim()), c => c.charCodeAt(0)); el.remove();
  const gltf = await cwParse(cwLoader(), bytes);
  CWHERO.gltf = gltf;
  gltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; o.userData.hero = 1; } });
  const clipEl = document.querySelector('script.anakinm');
  if (clipEl) {
    const raw = Uint8Array.from(atob(clipEl.textContent.trim()), c => c.charCodeAt(0)); clipEl.remove();
    const packed = await cwParse(cwLoader(), raw);
    CWHERO.clips = {};
    for (const clip of packed.animations) CWHERO.clips[clip.name] = clip;
  }
}
function cwHeroClear() {
  if (bodyA && bodyA.saber && bodyA.saberSocket && bodyA.saber.g.parent === bodyA.saberSocket && bodyA.b && bodyA.b.hdR) {
    bodyA.b.hdR.add(bodyA.saber.g); bodyA.saber.g.position.set(0, -.07, .02); bodyA.saber.g.rotation.set(Math.PI / 2, 0, 0); bodyA.saberSocket = bodyA.b.hdR;
  }
  if (CWHERO.mixer) { CWHERO.mixer.stopAllAction(); CWHERO.mixer = null; }
  if (CWHERO.root) { CWHERO.root.parent && CWHERO.root.parent.remove(CWHERO.root); CWHERO.root = null; }
  CWHERO.pairs = null; CWHERO.skin = null; CWHERO.bones = null; CWHERO.actions = null; CWHERO.cur = null; CWHERO.dead = false;
}
function cwHeroFit(root) {
  root.scale.setScalar(1); root.position.set(0, 0, 0);
  root.parent && root.parent.updateMatrixWorld(true); root.updateMatrixWorld(true);
  const base = root.parent ? root.parent.getWorldPosition(new THREE.Vector3()).y : 0;
  const footL = root.getObjectByName('LeftFoot'), footR = root.getObjectByName('RightFoot'), head = root.getObjectByName('Head');
  footL.getWorldPosition(HV); const y0 = HV.y - base; footR.getWorldPosition(HV); const yF = Math.min(y0, HV.y - base);
  head.getWorldPosition(HV); const h = Math.max(.4, HV.y - base + .16 - yF);
  const s = 1.78 / h; root.scale.setScalar(s); root.position.y = -yF * s;
}
function cwHeroShow(A) {
  if (!CWHERO.gltf || !A || A !== bodyA || cwHero() !== 'anakin') { cwHeroClear(); return false; }
  cwHeroClear();
  const root = cloneSkinned(CWHERO.gltf.scene);
  root.traverse(o => { if (o.isSkinnedMesh) { o.castShadow = true; o.frustumCulled = false; } });
  let skin = null; root.traverse(o => { if (o.isSkinnedMesh) skin = o; });
  if (skin) skin.skeleton.pose();
  A.g.add(root); cwHeroFit(root);
  const bones = {};
  root.traverse(o => { if (o.isBone) bones[o.name] = o; });
  CWHERO.root = root; CWHERO.skin = skin; CWHERO.bones = bones;
  CWHERO.pairs = HERO_BONES.filter(n => bones[n]).map(n => [n, n]);
  CWHERO.t = G.t || 0; CWHERO.landT = 0; CWHERO.wasAir = false; CWHERO.parryT = 0;
  if (CWHERO.clips) { CWHERO.mixer = new THREE.AnimationMixer(root); CWHERO.actions = {}; }
  if (A.cwRoot) A.cwRoot.visible = false;
  const sock = root.getObjectByName('saber_socket');
  if (sock && A.saber) {
    sock.add(A.saber.g);
    A.saber.g.position.set(0, 0, 0);
    A.saber.g.rotation.set(0, 0, 0);
    A.saber.g.scale.setScalar(1);
    A.saberSocket = sock;
  }
  cwHeroPose();
  return true;
}
function heroAction(name) {
  if (!CWHERO.mixer || !CWHERO.clips || !CWHERO.clips[name]) return null;
  return CWHERO.actions[name] || (CWHERO.actions[name] = CWHERO.mixer.clipAction(CWHERO.clips[name]));
}
function heroStopExcept(keep) {
  for (const [name, other] of Object.entries(CWHERO.actions || {})) if (name !== keep) other.stop();
}
function heroPlay(name, fade, loop) {
  const act = heroAction(name); if (!act) return null;
  if (CWHERO.cur !== name) {
    const prevName = CWHERO.cur;
    for (const [otherName, other] of Object.entries(CWHERO.actions || {})) if (otherName !== name && otherName !== prevName) other.stop();
    act.reset();
    act.enabled = true;
    act.paused = false;
    act.setEffectiveTimeScale(1);
    act.setEffectiveWeight(1);
    act.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    act.clampWhenFinished = !loop;
    const prev = prevName && CWHERO.actions[prevName];
    if (prev && prev !== act) act.crossFadeFrom(prev, fade, false);
    act.play();
    CWHERO.cur = name;
  } else act.paused = false;
  return act;
}
function heroSnap(name) {
  // Attack clips are scrubbed to the game clock. A crossfade would stay at weight 0 while the mixer is held, so the previous pose would never leave.
  const act = heroAction(name); if (!act) return null;
  heroStopExcept(name);
  if (CWHERO.cur !== name || !act.isRunning()) {
    act.reset();
    act.enabled = true;
    act.setEffectiveTimeScale(1);
    act.setEffectiveWeight(1);
    act.setLoop(THREE.LoopOnce, 1);
    act.clampWhenFinished = true;
    act.play();
    CWHERO.cur = name;
  }
  act.paused = true;
  act.setEffectiveWeight(1);
  return act;
}
function heroWarp(act, clipName, gameT, gameD, hitT) {
  const clip = CWHERO.clips[clipName]; if (!clip || !act) return;
  const strike = HERO_STRIKE[clipName] ?? .5;
  const u = clamp(gameT / Math.max(.05, gameD), 0, 1);
  const hit = clamp((hitT || gameD * .45) / Math.max(.05, gameD), .18, .78);
  const cu = u < hit ? u / hit * strike : strike + (u - hit) / Math.max(.05, 1 - hit) * (1 - strike);
  act.time = clamp(cu, 0, 1) * clip.duration;
}
function heroChoice() {
  if (!me.alive) return { name: 'Death', loop: false, fade: .08 };
  if (me.hurtT > .28) return { name: 'HitReact', loop: false, fade: .06 };
  const act = me.act;
  if (act && act.k === 'heavy') return { name: 'Heavy', loop: false, fade: .06, warp: true };
  if (act && act.k === 'cut') return { name: ['Light1', 'Light2', 'Light3', 'Light1'][act.i || 0], loop: false, fade: .05, warp: true };
  if (CWHERO.parryT > 0) return { name: 'Parry', loop: false, fade: .04 };
  if (me.guard && me.kickT > 0) return { name: 'GuardHit', loop: false, fade: .04 };
  if (me.guard) return { name: 'Guard', loop: true, fade: .1 };
  if (key.KeyX || wardOn > .2) return { name: 'ForceHold', loop: true, fade: .1 };
  if (key.KeyF || me.arc) return { name: 'ForcePushShove', loop: false, fade: .08 };
  if (me.held || key.KeyE) return { name: 'ForcePushTwoHand', loop: false, fade: .08 };
  if (me.pushT > 0 || me.q) return { name: me.q && me.q.full ? 'ForcePushShove' : 'ForcePush', loop: false, fade: .06 };
  if (me.dash > 0) {
    if (me.rush > .2 && (me.speed || 0) > 6) return { name: 'SwordDash', loop: false, fade: .05 };
    const rel = me.dd ? wrap(Math.atan2(me.dd.x, me.dd.z) - (me.face || 0)) : 0;
    return { name: rel > .6 ? 'DodgeRight' : rel < -.6 ? 'DodgeLeft' : 'Dodge', loop: false, fade: .05 };
  }
  if (!me.ground) return { name: (me.v.y || 0) > .4 ? 'Jump' : 'Fall', loop: (me.v.y || 0) <= .4, fade: .08 };
  if (CWHERO.landT > 0) return { name: 'Land', loop: false, fade: .06 };
  const sp = me.speed || 0, armed = !!saber.on;
  if (sp > 5.4) return { name: armed ? 'RunArmed' : 'Run', loop: true, fade: .12 };
  if (sp > .35) return { name: armed ? 'WalkArmed' : 'Walk', loop: true, fade: .12 };
  return { name: armed ? 'IdleArmed' : 'Idle', loop: true, fade: .14 };
}
function cwHeroPose() {
  const root = CWHERO.root; if (!root || !bodyA) return;
  const now = G.t || 0, dt = clamp(now - (CWHERO.t || now), 0, .05); CWHERO.t = now;
  if (CWHERO.parryT > 0) CWHERO.parryT -= dt;
  if (CWHERO.landT > 0) CWHERO.landT -= dt;
  if (!me.ground) CWHERO.wasAir = true;
  else if (CWHERO.wasAir) { CWHERO.wasAir = false; CWHERO.landT = .32; }
  if (CWHERO.mixer) {
    const pick = heroChoice();
    if (pick.warp && me.act) {
      const act = heroSnap(pick.name);
      heroWarp(act, pick.name, me.act.t, me.act.d, me.act.tt);
      CWHERO.mixer.update(0);
    } else {
      heroPlay(pick.name, pick.fade, pick.loop);
      CWHERO.mixer.update(dt);
    }
  }
  root.updateMatrixWorld(true);
  if (CWHERO.skin) CWHERO.skin.skeleton.update();
  heroAimBlade();
  root.visible = !!cam.third && bodyA.g.visible;
}
function heroAimBlade() {
  // Armed idle and locomotion keep the hand in the Mesh2Motion pose, but this socket aims the lit blade into the floor. Turn the hilt so the blade points forward out of the fist.
  if (!bodyA.saber) return;
  if (!saber.on || !/^(Idle|Walk|Run)/.test(CWHERO.cur || '')) {
    bodyA.saber.g.quaternion.identity();
    bodyA.saber.g.updateMatrixWorld(true);
    return;
  }
  const tip = bodyA.saber.tipW(1), hilt = bodyA.saber.tipW(0);
  HCUR.copy(tip).sub(hilt); if (HCUR.lengthSq() < 1e-6) return; HCUR.normalize();
  const face = bodyA.ry || 0;
  HAIM.set(Math.sin(face), .04, Math.cos(face)).normalize();
  HQ.setFromUnitVectors(HCUR, HAIM);
  bodyA.saber.g.getWorldQuaternion(HW);
  bodyA.saber.g.parent.getWorldQuaternion(HP);
  bodyA.saber.g.quaternion.copy(HP.invert().multiply(HQ.multiply(HW)));
  bodyA.saber.g.updateMatrixWorld(true);
}
{
  const look0 = cwLook;
  cwLook = function (A, kind) { look0(A, kind); if (kind === 'anakin') cwHeroShow(A); else if (A === bodyA) cwHeroClear(); };
  const sync0 = cwSync;
  cwSync = function (A) { sync0(A); if (A === bodyA && CWHERO.root) { cwHeroPose(); if (A.cwRoot) A.cwRoot.visible = false; } };
  const parry0 = typeof parryPose === 'function' ? parryPose : null;
  if (parry0) parryPose = function (good) { CWHERO.parryT = good ? .42 : .28; return parry0(good); };
}
