// Realistic Anakin. The GLB bind pose is already upright; the old retarget copied the game rig's
// crouched combat stance onto Mixamo rest rotations and folded him over. Poses below are local
// offsets from that bind pose, so idle stays standing and the saber socket keeps its authored aim.
const CWHERO = { gltf: null, low: false, pairs: null, root: null, skin: null, rest: null, bones: null, phase: 0, t: 0 };
const HERO_BONES = ['Hips', 'Spine02', 'Spine01', 'Spine', 'neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot', 'Cape_C_01', 'Cape_L_01', 'Cape_R_01'];
const HQ = new THREE.Quaternion(), HE = new THREE.Euler(), HV = new THREE.Vector3();

async function cwHeroLoad() {
  CWHERO.low = !!touchOn || /[?&]lowhero/.test(location.search) || !!store.heroLow;
  const el = document.querySelector('script.anakin'); if (!el || CWHERO.low) return;
  const bytes = Uint8Array.from(atob(el.textContent.trim()), c => c.charCodeAt(0)); el.remove();
  const gltf = await cwParse(cwLoader(), bytes);
  CWHERO.gltf = gltf;
  gltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; o.userData.hero = 1; } });
}
function cwHeroClear() {
  if (bodyA && bodyA.saber && bodyA.saberSocket && bodyA.saber.g.parent === bodyA.saberSocket && bodyA.b && bodyA.b.hdR) {
    bodyA.b.hdR.add(bodyA.saber.g); bodyA.saber.g.position.set(0, -.07, .02); bodyA.saber.g.rotation.set(Math.PI / 2, 0, 0); bodyA.saberSocket = bodyA.b.hdR;
  }
  if (CWHERO.root) { CWHERO.root.parent && CWHERO.root.parent.remove(CWHERO.root); CWHERO.root = null; }
  CWHERO.pairs = null; CWHERO.skin = null; CWHERO.rest = null; CWHERO.bones = null;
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
  const rest = {}, bones = {};
  root.traverse(o => { if (o.isBone) { rest[o.name] = { q: o.quaternion.clone(), p: o.position.clone() }; bones[o.name] = o; } });
  CWHERO.root = root; CWHERO.skin = skin; CWHERO.rest = rest; CWHERO.bones = bones;
  CWHERO.pairs = HERO_BONES.filter(n => bones[n]).map(n => [n, n]);
  CWHERO.phase = 0; CWHERO.t = G.t || 0;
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
function heroPut(name, x, y, z) {
  const b = CWHERO.bones[name], r = CWHERO.rest[name]; if (!b || !r) return;
  b.quaternion.copy(r.q).multiply(HQ.setFromEuler(HE.set(x, y, z)));
}
function heroReset() {
  const rest = CWHERO.rest, bones = CWHERO.bones;
  for (const n in rest) { const b = bones[n]; if (!b) continue; b.quaternion.copy(rest[n].q); b.position.copy(rest[n].p); }
}
function heroLerp(a, b, t) { return a + (b - a) * t; }
function heroSmooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
// Keyframes are [time, x, y, z] local offsets. Time is 0..1 across the move.
function heroKey(keys, u) {
  if (u <= keys[0][0]) return keys[0];
  for (let i = 1; i < keys.length; i++) if (u <= keys[i][0]) {
    const a = keys[i - 1], b = keys[i], t = heroSmooth((u - a[0]) / Math.max(1e-4, b[0] - a[0]));
    return [u, heroLerp(a[1], b[1], t), heroLerp(a[2], b[2], t), heroLerp(a[3], b[3], t)];
  }
  return keys[keys.length - 1];
}
function heroClip(clip, u) { for (const n in clip) { const k = heroKey(clip[n], u); heroPut(n, k[1], k[2], k[3]); } }

const HERO_READY = { x: -.08, y: .02, z: -.04 };
const CUTS = [
  { // 1: wind up to the right, then cut across the chest to the left
    Hips: [[0, 0, 0, 0], [.22, 0, .14, 0], [.46, .03, -.16, 0], [1, 0, 0, 0]],
    Spine: [[0, .02, 0, 0], [.22, .06, .14, 0], [.46, .06, -.12, 0], [1, .02, 0, 0]],
    RightShoulder: [[0, 0, 0, 0], [.22, 0, 0, 1.4], [.34, -.2, 0, -.2], [.46, 0, 0, -1], [.72, 0, 0, -.25], [1, 0, 0, 0]],
    RightArm: [[0, HERO_READY.x, HERO_READY.y, HERO_READY.z], [.22, .3, .4, -.8], [.34, -1.4, -1.2, .6], [.46, -1.1, -.8, .7], [.72, -.35, -.15, .15], [1, HERO_READY.x, HERO_READY.y, HERO_READY.z]],
    RightForeArm: [[0, -.04, 0, 0], [.22, .4, 0, 0], [.34, -.1, 0, 0], [.46, -.1, 0, 0], [1, -.04, 0, 0]],
    RightHand: [[0, .28, 0, 0], [.22, .15, 0, 0], [.34, .15, 0, 0], [.46, .15, 0, 0], [1, .28, 0, 0]],
    LeftArm: [[0, -.06, 0, .05], [.22, -.4, -.1, .22], [.46, -.55, .15, .3], [1, -.06, 0, .05]],
    LeftForeArm: [[0, -.12, 0, 0], [.46, -.4, 0, 0], [1, -.12, 0, 0]],
    LeftUpLeg: [[0, 0, 0, 0], [.46, -.28, 0, 0], [1, 0, 0, 0]],
    RightUpLeg: [[0, 0, 0, 0], [.22, -.18, 0, 0], [.46, .16, 0, 0], [1, 0, 0, 0]]
  },
  { // 2: return cut from the left back across to the right
    Hips: [[0, 0, 0, 0], [.22, 0, -.14, 0], [.46, .03, .16, 0], [1, 0, 0, 0]],
    Spine: [[0, .02, 0, 0], [.22, .06, -.12, 0], [.46, .06, .14, 0], [1, .02, 0, 0]],
    RightShoulder: [[0, 0, 0, 0], [.22, 0, 0, -1], [.34, 0, 0, .2], [.46, 0, 0, .6], [.72, 0, 0, .2], [1, 0, 0, 0]],
    RightArm: [[0, HERO_READY.x, HERO_READY.y, HERO_READY.z], [.22, -1.1, -.8, .7], [.34, -1.25, -.9, .55], [.46, -1.4, -.8, .6], [.72, -.3, -.1, .05], [1, HERO_READY.x, HERO_READY.y, HERO_READY.z]],
    RightForeArm: [[0, -.04, 0, 0], [.22, -.1, 0, 0], [.34, -.45, 0, 0], [.46, -.8, 0, 0], [1, -.04, 0, 0]],
    RightHand: [[0, .28, 0, 0], [.22, .15, 0, 0], [.34, .18, 0, 0], [.46, .2, 0, 0], [1, .28, 0, 0]],
    LeftArm: [[0, -.06, 0, .05], [.22, -.55, .15, .3], [.46, -.4, -.1, .22], [1, -.06, 0, .05]],
    LeftForeArm: [[0, -.12, 0, 0], [.22, -.4, 0, 0], [1, -.12, 0, 0]],
    RightUpLeg: [[0, 0, 0, 0], [.46, -.26, 0, 0], [1, 0, 0, 0]],
    LeftUpLeg: [[0, 0, 0, 0], [.46, .16, 0, 0], [1, 0, 0, 0]]
  },
  { // 3: overhead diagonal, blade high, then down in front
    Hips: [[0, 0, 0, 0], [.26, -.06, -.1, 0], [.5, .1, .12, 0], [1, 0, 0, 0]],
    Spine: [[0, .02, 0, 0], [.26, -.18, 0, 0], [.5, .22, .04, 0], [1, .02, 0, 0]],
    RightShoulder: [[0, 0, 0, 0], [.26, -.25, 0, .15], [.5, 0, 0, -.85], [1, 0, 0, 0]],
    RightArm: [[0, HERO_READY.x, HERO_READY.y, HERO_READY.z], [.12, -1.05, -.55, .15], [.26, -1.6, -1.4, .7], [.5, -1.05, -.7, .55], [.76, -.4, -.1, .08], [1, HERO_READY.x, HERO_READY.y, HERO_READY.z]],
    RightForeArm: [[0, -.04, 0, 0], [.26, -1.2, 0, 0], [.5, -.15, 0, 0], [1, -.04, 0, 0]],
    RightHand: [[0, .28, 0, 0], [.26, .15, 0, 0], [.5, .15, 0, 0], [1, .28, 0, 0]],
    LeftArm: [[0, -.06, 0, .05], [.26, -1.15, .1, .25], [.5, -.35, 0, .15], [1, -.06, 0, .05]],
    LeftForeArm: [[0, -.12, 0, 0], [.26, -.45, 0, 0], [1, -.12, 0, 0]],
    LeftUpLeg: [[0, 0, 0, 0], [.5, -.32, 0, 0], [1, 0, 0, 0]],
    RightLeg: [[0, 0, 0, 0], [.5, .28, 0, 0], [1, 0, 0, 0]]
  },
  { // rising fourth cut, so the existing chain still reads
    Spine: [[0, .02, 0, 0], [.22, .16, .1, 0], [.48, -.12, -.14, 0], [1, .02, 0, 0]],
    RightShoulder: [[0, 0, 0, 0], [.22, 0, 0, .7], [.48, 0, 0, -1.05], [1, 0, 0, 0]],
    RightArm: [[0, HERO_READY.x, HERO_READY.y, HERO_READY.z], [.22, -.2, .35, -.35], [.48, -1.15, -.7, .55], [1, HERO_READY.x, HERO_READY.y, HERO_READY.z]],
    RightForeArm: [[0, -.04, 0, 0], [.22, .2, 0, 0], [.48, -.35, 0, 0], [1, -.04, 0, 0]],
    RightHand: [[0, .28, 0, 0], [.48, .1, 0, 0], [1, .28, 0, 0]],
    LeftArm: [[0, -.06, 0, .05], [.48, -.7, .1, .28], [1, -.06, 0, .05]],
    LeftUpLeg: [[0, 0, 0, 0], [.48, -.22, 0, 0], [1, 0, 0, 0]]
  }
];
const HEAVY = {
  Hips: [[0, 0, 0, 0], [.3, -.08, -.1, 0], [.52, .12, .12, 0], [1, 0, 0, 0]],
  Spine: [[0, .02, 0, 0], [.3, -.22, 0, 0], [.52, .24, .04, 0], [.78, .1, 0, 0], [1, .02, 0, 0]],
  RightShoulder: [[0, 0, 0, 0], [.3, -.22, 0, .18], [.52, 0, 0, .2], [1, 0, 0, 0]],
  RightArm: [[0, HERO_READY.x, HERO_READY.y, HERO_READY.z], [.12, -1.05, -.55, .15], [.3, -1.6, -1.4, .7], [.52, -1.6, -.8, .7], [.78, -.4, -.08, .08], [1, HERO_READY.x, HERO_READY.y, HERO_READY.z]],
  RightForeArm: [[0, -.04, 0, 0], [.12, -.7, 0, 0], [.3, -1.2, 0, 0], [.52, .4, 0, 0], [1, -.04, 0, 0]],
  RightHand: [[0, .28, 0, 0], [.3, .15, 0, 0], [.52, .15, 0, 0], [1, .28, 0, 0]],
  LeftArm: [[0, -.06, 0, .05], [.3, -1.2, .12, .22], [.52, -.4, 0, .12], [1, -.06, 0, .05]],
  LeftForeArm: [[0, -.12, 0, 0], [.3, -.5, 0, 0], [.52, -.15, 0, 0], [1, -.12, 0, 0]],
  LeftUpLeg: [[0, 0, 0, 0], [.52, -.38, 0, 0], [1, 0, 0, 0]],
  RightUpLeg: [[0, 0, 0, 0], [.52, .14, 0, 0], [1, 0, 0, 0]],
  LeftLeg: [[0, 0, 0, 0], [.52, .32, 0, 0], [1, 0, 0, 0]]
};
const GUARD = {
  Spine: [[0, .05, .06, 0], [1, .05, .06, 0]],
  RightArm: [[0, -.45, .05, -.1], [1, -.45, .05, -.1]],
  RightForeArm: [[0, -1.35, 0, 0], [1, -1.35, 0, 0]],
  RightHand: [[0, -.35, -1, .1], [1, -.35, -1, .1]],
  LeftArm: [[0, -.5, -.4, .6], [1, -.5, -.4, .6]],
  LeftForeArm: [[0, -1, .2, 0], [1, -1, .2, 0]],
  LeftHand: [[0, 0, .15, 0], [1, 0, .15, 0]],
  LeftUpLeg: [[0, -.1, 0, .04], [1, -.1, 0, .04]],
  RightUpLeg: [[0, .08, 0, -.04], [1, .08, 0, -.04]],
  LeftLeg: [[0, .16, 0, 0], [1, .16, 0, 0]],
  RightLeg: [[0, .14, 0, 0], [1, .14, 0, 0]]
};
const FORCE = {
  Spine: [[0, .02, -.18, 0], [1, .02, -.18, 0]],
  LeftShoulder: [[0, 0, 0, -.15], [1, 0, 0, -.15]],
  LeftArm: [[0, -.2, .15, -1.7], [1, -.2, .15, -1.7]],
  LeftForeArm: [[0, -.08, 0, 0], [1, -.08, 0, 0]],
  LeftHand: [[0, -.1, 0, 0], [1, -.1, 0, 0]],
  RightArm: [[0, -.1, .04, -.06], [1, -.1, .04, -.06]],
  RightForeArm: [[0, -.06, 0, 0], [1, -.06, 0, 0]],
  RightHand: [[0, .28, 0, 0], [1, .28, 0, 0]]
};
const HIT = {
  Spine: [[0, .04, 0, 0], [.35, -.2, .25, .12], [1, .04, 0, 0]],
  Head: [[0, 0, 0, 0], [.35, -.15, .2, 0], [1, 0, 0, 0]],
  RightArm: [[0, 0, 0, 0], [.35, .15, .35, -.1], [1, 0, 0, 0]],
  LeftUpLeg: [[0, 0, 0, 0], [.4, .2, 0, 0], [1, 0, 0, 0]]
};
const DEATH = {
  Hips: [[0, 0, 0, 0], [.45, -1.15, .2, .15], [1, -1.45, .25, .2]],
  Spine: [[0, .04, 0, 0], [1, .2, 0, 0]],
  LeftArm: [[0, 0, 0, 0], [1, -.3, 0, .5]],
  RightArm: [[0, 0, 0, 0], [1, -.2, 0, -.4]],
  LeftUpLeg: [[0, 0, 0, 0], [1, -.3, 0, 0]],
  RightUpLeg: [[0, 0, 0, 0], [1, .15, 0, 0]]
};

function heroLoco(sp, grounded, vy, t) {
  const walk = grounded ? heroSmooth((sp - .25) / 1.6) : 0;
  const run = grounded ? heroSmooth((sp - 3.8) / 3.2) : 0;
  const stride = heroLerp(.46, .9, run) * walk;
  const cadence = heroLerp(1.7, 2.9, run);
  if (walk > .02) CWHERO.phase = (CWHERO.phase + (t) * cadence * heroLerp(.9, 1.2, run)) % 1;
  const ph = CWHERO.phase * Math.PI * 2, sw = Math.sin(ph), sw2 = Math.sin(ph + Math.PI);
  const kneeL = Math.max(0, Math.sin(ph + .55)) * heroLerp(.62, .95, run) * walk;
  const kneeR = Math.max(0, Math.sin(ph + Math.PI + .55)) * heroLerp(.62, .95, run) * walk;
  const lean = .02 + walk * .04 + run * .16;
  const breath = Math.sin((G.t || 0) * 1.7) * .012 * (1 - walk);
  heroPut('Hips', lean * .12, sw * .08 * walk, sw * .04 * walk);
  heroPut('Spine02', lean * .4 + breath, -sw * .06 * walk, 0);
  heroPut('Spine01', lean * .35, -sw * .05 * walk, 0);
  heroPut('Spine', lean * .4 + breath, sw * .05 * walk, 0);
  heroPut('Head', -.03 - lean * .25, 0, 0);
  heroPut('LeftUpLeg', sw * stride, 0, .04);
  heroPut('RightUpLeg', sw2 * stride, 0, -.04);
  heroPut('LeftLeg', kneeL, 0, 0);
  heroPut('RightLeg', kneeR, 0, 0);
  heroPut('LeftFoot', -kneeL * .4, 0, 0);
  heroPut('RightFoot', -kneeR * .4, 0, 0);
  const arm = heroLerp(.42, .85, run) * walk;
  heroPut('LeftArm', -sw * arm, 0, .1);
  heroPut('RightArm', -.1 + sw * arm * .12, .02, -.04);
  heroPut('LeftForeArm', -.12 - Math.max(0, -sw) * .28 * walk, 0, 0);
  heroPut('RightForeArm', -.06, 0, 0);
  heroPut('RightHand', .46 + walk * .42, 0, 0);
  if (!grounded) {
    const jump = vy > .4;
    heroPut('Spine', jump ? -.08 : .1, 0, 0);
    heroPut('LeftUpLeg', jump ? -.7 : -.25, 0, .05);
    heroPut('RightUpLeg', jump ? -.35 : .2, 0, -.05);
    heroPut('LeftLeg', jump ? 1.05 : .45, 0, 0);
    heroPut('RightLeg', jump ? .7 : .55, 0, 0);
    heroPut('LeftArm', jump ? -.55 : -.25, 0, .35);
    heroPut('RightArm', jump ? -.35 : -.15, 0, -.2);
    heroPut('RightHand', .42, 0, 0);
  }
  const cape = .04 + walk * .12 + run * .1 + (!grounded ? .16 : 0);
  heroPut('Cape_C_01', cape + Math.sin((G.t || 0) * 3) * .03, 0, 0);
  heroPut('Cape_L_01', cape * .8, 0, .04);
  heroPut('Cape_R_01', cape * .8, 0, -.04);
  const hips = CWHERO.bones.Hips, rest = CWHERO.rest.Hips;
  if (hips && rest) hips.position.z = rest.p.z + Math.abs(sw) * .012 * walk;
}

function actSafe(act) { return act && (act.k === 'cut' || act.k === 'heavy'); }
function cwHeroPose() {
  const root = CWHERO.root; if (!root || !CWHERO.bones || !bodyA) return;
  const now = G.t || 0, dt = clamp(now - (CWHERO.t || now), 0, .05); CWHERO.t = now;
  heroReset();
  const sp = me.ground ? (me.speed || 0) : 0;
  heroLoco(sp, !!me.ground, me.v.y, dt);
  if (!saber.on) {
    heroPut('RightArm', 0, 0, 0); heroPut('RightForeArm', 0, 0, 0); heroPut('RightHand', 0, 0, 0); heroPut('LeftArm', 0, 0, 0); heroPut('LeftForeArm', 0, 0, 0);
  } else if (!(actSafe(me.act) || me.guard || me.pushT > 0 || me.held || me.arc || wardOn > .2) && (me.speed || 0) < .35) {
    heroPut('RightArm', -.28, .04, -.06); heroPut('RightForeArm', -.08, 0, 0); heroPut('RightHand', .52, 0, 0);
    heroPut('LeftArm', -.06, 0, .05); heroPut('LeftForeArm', -.12, 0, 0);
  }
  const act = me.act;
  if (act && (act.k === 'cut' || act.k === 'heavy')) {
    let u = clamp(act.t / Math.max(.05, act.d), 0, 1);
    if (act.tt) { const peak = act.k === 'heavy' ? .52 : .46, hit = clamp(act.tt / act.d, .18, .78); u = u < hit ? u / hit * peak : peak + (u - hit) / Math.max(.05, 1 - hit) * (1 - peak); }
    heroClip(act.k === 'heavy' ? HEAVY : CUTS[act.i || 0] || CUTS[0], u);
  } else if (me.guard) heroClip(GUARD, 1);
  else if (me.pushT > 0 || me.held || me.arc || wardOn > .2) heroClip(FORCE, 1);
  if (me.hurtT > 0 && me.alive) heroClip(HIT, 1 - me.hurtT / .5);
  if (!me.alive) {
    const u = clamp((me.deadT || 0) / .7, 0, 1);
    heroClip(DEATH, u);
    const hips = CWHERO.bones.Hips, rest = CWHERO.rest.Hips;
    if (hips && rest) hips.position.y = rest.p.y - u * .42;
  }
  root.updateMatrixWorld(true);
  if (CWHERO.skin) CWHERO.skin.skeleton.update();
  root.visible = !!cam.third && bodyA.g.visible;
}
{
  const look0 = cwLook;
  cwLook = function (A, kind) { look0(A, kind); if (kind === 'anakin') cwHeroShow(A); else if (A === bodyA) cwHeroClear(); };
  const sync0 = cwSync;
  cwSync = function (A) { sync0(A); if (A === bodyA && CWHERO.root) { cwHeroPose(); if (A.cwRoot) A.cwRoot.visible = false; } };
}
