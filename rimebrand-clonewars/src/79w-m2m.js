// Mesh2Motion clips retargeted onto the game rig. Obi-Wan, clones, droids and the saber bosses play these.
// Droideka is a rolling shell and Grievous is an unskinned four-arm mesh, so neither rig can take the clips.
const CWM2M = { clips: null, bones: ['hips', 'spine', 'chest', 'neck', 'head', 'uaL', 'faL', 'hdL', 'uaR', 'faR', 'hdR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR'] };
const M2Q = new THREE.Quaternion(), M2R = new THREE.Quaternion();
function cwM2MLoad() {
  const el = document.querySelector('script.m2m'); if (!el) return;
  CWM2M.clips = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(el.textContent.trim()), c => c.charCodeAt(0)))).clips;
  el.remove();
}
function m2mSample(clip, t) {
  const span = Math.max(1e-4, clip.duration);
  let u = clip.loop ? (t % span) / span : clamp(t / span, 0, 1);
  const f = clip.frames, x = u * (f - 1), i = Math.min(f - 2, Math.floor(x)), a = x - i;
  return { i, j: i + 1, a };
}
function m2mApply(A, name, t, rate) {
  const clip = CWM2M.clips && CWM2M.clips[name]; if (!clip || !A || !A.b) return false;
  const s = m2mSample(clip, t * (rate || 1));
  for (const bn of CWM2M.bones) {
    const bone = A.b[bn], q = clip.bones[bn] && clip.bones[bn].q; if (!bone || !q) continue;
    const i = s.i * 4, j = s.j * 4;
    M2Q.set(q[i], q[i + 1], q[i + 2], q[i + 3]);
    M2R.set(q[j], q[j + 1], q[j + 2], q[j + 3]);
    bone.quaternion.copy(M2Q).slerp(M2R, s.a);
  }
  const hp = clip.bones.hips.p;
  if (hp && A.b.hips) {
    const i = s.i * 3, j = s.j * 3;
    A.b.hips.position.set(hp[i] + (hp[j] - hp[i]) * s.a, hp[i + 1] + (hp[j + 1] - hp[i + 1]) * s.a, hp[i + 2] + (hp[j + 2] - hp[i + 2]) * s.a);
  }
  if (A.mesh && A.mesh.skeleton) A.mesh.skeleton.update();
  A.m2mClip = name;
  return true;
}
function m2mOwner(A) {
  if (A === bodyA) return { kind: 'player', foe: null, ally: null };
  for (const f of FOES) if (f.A === A) return { kind: 'foe', foe: f, ally: null };
  for (const a of ALLIES) if (a.A === A) return { kind: 'ally', foe: null, ally: a };
  return null;
}
function m2mPick(A, who) {
  const kind = A.cwKind;
  if (kind === 'deka' || !kind) return null;
  const jedi = kind === 'obiwan' || kind === 'anakin' || kind === 'ventress' || kind === 'dooku';
  const droid = kind === 'b1' || kind === 'b2' || kind === 'commando';
  const clone = kind === 'clone' || kind === 'rex' || kind === 'cody';
  if (!jedi && !droid && !clone) return null;
  if (who && who.kind === 'foe') {
    const f = who.foe;
    if (f.st === 'dead' || !f.alive()) return { name: 'Death', loop: false, rate: 1 };
    if (f.st === 'stag' || A.flash > .35) return { name: 'HitReact', loop: false, rate: 1.2 };
    if (jedi && (f.st === 'wind' || f.st === 'hit')) return { name: f.boss ? 'Heavy' : 'Light1', loop: false, rate: 1 };
    if (jedi && f.guardUp > .4) return { name: 'Guard', loop: true, rate: 1 };
    if ((droid || clone) && (f.st === 'wind' || f.st === 'hit' || f.shots > 0)) return { name: 'RifleFire', loop: false, rate: droid ? .75 : 1 };
    const sp = A.mv || 0;
    if (sp > 4.2) return { name: jedi ? 'RunArmed' : 'RifleRun', loop: true, rate: droid ? .62 : 1 };
    if (sp > .4) return { name: jedi ? 'WalkArmed' : droid ? 'Walk' : 'RifleWalk', loop: true, rate: droid ? .55 : 1 };
    return { name: jedi ? 'IdleArmed' : clone ? 'RifleIdle' : 'Idle', loop: true, rate: droid ? .7 : 1 };
  }
  if (who && who.kind === 'ally') {
    const a = who.ally;
    if (!a.up) return { name: 'Death', loop: false, rate: 1 };
    if (A.flash > .3) return { name: 'HitReact', loop: false, rate: 1.2 };
    if (a.shots > 0) return { name: 'RifleFire', loop: false, rate: 1 };
    const sp = A.mv || 0;
    if (sp > 4.2) return { name: 'RifleRun', loop: true, rate: 1 };
    if (sp > .4) return { name: 'RifleWalk', loop: true, rate: 1 };
    return { name: 'RifleIdle', loop: true, rate: 1 };
  }
  // player on the low-poly Anakin, Obi-Wan, or a clone coat
  if (!me.alive) return { name: 'Death', loop: false, rate: 1 };
  if (me.hurtT > .28) return { name: 'HitReact', loop: false, rate: 1.1 };
  if (jedi || kind === 'anakin') {
    const act = me.act;
    if (act && act.k === 'heavy') return { name: 'Heavy', loop: false, rate: 1, warp: true };
    if (act && act.k === 'cut') return { name: ['Light1', 'Light2', 'Light3', 'Light1'][act.i || 0], loop: false, rate: 1, warp: true };
    if (me.guard && me.kickT > 0 && CWM2M.clips.GuardHit) return { name: 'GuardHit', loop: false, rate: 1 };
    if (me.guard) return { name: 'Guard', loop: true, rate: 1 };
    if ((key.KeyX || wardOn > .2) && CWM2M.clips.ForceHold) return { name: 'ForceHold', loop: true, rate: 1 };
    if ((key.KeyF || me.arc) && CWM2M.clips.ForcePushShove) return { name: 'ForcePushShove', loop: false, rate: 1 };
    if ((me.held || key.KeyE) && CWM2M.clips.ForcePushTwoHand) return { name: 'ForcePushTwoHand', loop: false, rate: 1 };
    if (me.pushT > 0 || me.held || me.arc || me.q || wardOn > .2) return { name: me.q && me.q.full && CWM2M.clips.ForcePushShove ? 'ForcePushShove' : 'ForcePush', loop: false, rate: 1 };
    const sp = me.ground ? (me.speed || 0) : 0;
    if (sp > 5.4) return { name: 'RunArmed', loop: true, rate: 1 };
    if (sp > .35) return { name: 'WalkArmed', loop: true, rate: 1 };
    return { name: saber.on ? 'IdleArmed' : 'Idle', loop: true, rate: 1 };
  }
  const sp = me.ground ? (me.speed || 0) : 0;
  if (sp > 5.4) return { name: 'RifleRun', loop: true, rate: 1 };
  if (sp > .35) return { name: 'RifleWalk', loop: true, rate: 1 };
  return { name: 'RifleIdle', loop: true, rate: 1 };
}
function cwM2MSync(A) {
  if (!CWM2M.clips || !A || !A.cwRoot || A.cwKind === 'deka') return;
  if (A === bodyA && CWHERO.root) return;
  const who = m2mOwner(A); if (!who) return;
  const pick = m2mPick(A, who); if (!pick) return;
  const now = G.t || 0;
  if (!A.m2m || A.m2m.name !== pick.name) A.m2m = { name: pick.name, t0: now };
  let t = now - A.m2m.t0;
  if (pick.warp && me.act && A === bodyA) {
    const clip = CWM2M.clips[pick.name];
    const strike = pick.name === 'Heavy' ? .58 : .52;
    const u = clamp(me.act.t / Math.max(.05, me.act.d), 0, 1);
    const hit = clamp((me.act.tt || me.act.d * .45) / Math.max(.05, me.act.d), .18, .78);
    const cu = u < hit ? u / hit * strike : strike + (u - hit) / Math.max(.05, 1 - hit) * (1 - strike);
    t = cu * clip.duration;
    m2mApply(A, pick.name, t, 1);
    return;
  }
  if (!pick.loop) {
    const clip = CWM2M.clips[pick.name];
    if (clip && t > clip.duration) t = clip.duration;
  }
  m2mApply(A, pick.name, t, pick.rate);
}
{
  const sync0 = cwSync;
  cwSync = function (A) { sync0(A); cwM2MSync(A); };
}
