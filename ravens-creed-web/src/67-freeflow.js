// ===== Free-flow brawling: directional chained strikes with leaps, hit combo and score, instant counters on blue
// warnings, gold thrown knives, jumping red attacks, diving shockwave, knockdowns and ground takedowns, cloak stun
// and beatdown, special takedown (x8), throwing axes (every x10), final blow, Huskarl and Draugr, Night Siege =====
const FF = { combo: 0, timer: 0, score: 0, best: 0, counters: 0, takedowns: 0, specialAt: 8, axeAt: 10, axes: 0, fightKills: 0, cloakCD: 0, events: [], swing: 0, buffer: false };
const FLOW = { warp: null };
const KNIVES = [], AXES_FLYING = [];
Object.assign(ETYPES, {
  huskarl: { name: 'Circle Huskarl', height: 1.95, hp: 150, dmg: 16, speed: 3.0, reach: 2.2, windup: 0.65, xp: 60, radius: 0.5, sight: 26, guard: 0.6, red: 0.35, blue: 0, posture: 150, armored: true,
    look: { skin: 0xd8a88a, hair: 0x3a2a1a, top: 0x5a1a1e, sleeve: 0x6e6e72, pants: 0x2a2a30, trim: 0x8a8a8a, fur: 0x4a4038, beard: 0x3a2a1a } },
  draugr: { name: 'Draugr', height: 1.86, hp: 60, dmg: 12, speed: 4.2, reach: 1.9, windup: 0.45, xp: 45, radius: 0.4, sight: 30, guard: 0, red: 0.15, blue: 0, posture: 80, dodge: 0.35, knives: true, rises: true,
    look: { skin: 0x7f8f98, hair: 0x2a3036, top: 0x23272c, sleeve: 0x2d3236, pants: 0x1c2024, trim: 0x46525a, hood: 0x181c20 } },
});
ETYPES.cutthroat.knives = true;
ATK.flowA = { dur: 0.42, hit: 0.15, range: 2.9, arc: 1.15, mult: 1.0, st: 0, lunge: 2.4 };
ATK.flowB = { dur: 0.42, hit: 0.15, range: 2.9, arc: 1.15, mult: 1.05, st: 0, lunge: 2.4 };
ATK.flowC = { dur: 0.6, hit: 0.26, range: 3.1, arc: 1.3, mult: 1.6, st: 0, lunge: 3.2 };
ATK.beat1 = { dur: 0.22, hit: 0.08, range: 2.6, arc: 0.9, mult: 0.45, st: 0, lunge: 0.8 };
ATK.beat2 = { dur: 0.22, hit: 0.08, range: 2.6, arc: 0.9, mult: 0.45, st: 0, lunge: 0.8 };
ATK.gtk = { dur: 0.75, hit: 9, range: 0, arc: 0, mult: 0, st: 0, lunge: 0.4 };
ATK.cloak = { dur: 0.5, hit: 9, range: 0, arc: 0, mult: 0, st: 0, lunge: 0 };
ATK.dive = { dur: 0.6, hit: 9, range: 0, arc: 0, mult: 0, st: 0, lunge: 0 };
Object.assign(COMBAT_POSES, {
  flowA(t, v) { COMBAT_POSES.slash1(t * ATK.slash1.dur / ATK.flowA.dur, v); },
  flowB(t, v) { COMBAT_POSES.slash2(t * ATK.slash2.dur / ATK.flowB.dur, v); },
  flowC(t, v) { COMBAT_POSES.slash3(t * ATK.slash3.dur / ATK.flowC.dur, v); },
  beat1(t, v) { COMBAT_POSES.slash1(t * ATK.slash1.dur / ATK.beat1.dur, v); },
  beat2(t, v) { COMBAT_POSES.slash2(t * ATK.slash2.dur / ATK.beat2.dur, v); },
  gtk(t, v) { COMBAT_POSES.execute(t * 1.45, v); },
  dive(t, v) { COMBAT_POSES.slash3(clamp(t * 0.7, 0, 0.75), v); v[C.tLX] = -1.2; v[C.kLX] = 1.6; v[C.tRX] = -0.6; v[C.kRX] = 1.2; },
  cloak(t, v) { const k = Math.sin(clamp(t / 0.5, 0, 1) * Math.PI); v[C.sLZ] = 1.9 * k; v[C.sRZ] = -1.9 * k; v[C.sLX] = v[C.sRX] = -0.6 * k; v[C.chYaw] = Math.sin(t * 14) * 0.7 * k; v[C.hipY] = 0.86; v[C.spX] = 0.2 * k; },
});

// ---------- combo and score ----------
const ffMult = () => 1 + Math.floor(FF.combo / 5) * 0.1;
function comboHit(n = 1, pts = 10) {
  FF.combo += n; FF.timer = 2.0; FF.best = Math.max(FF.best, FF.combo); FF.score += Math.round(pts * n * ffMult());
  if (FF.combo >= FF.axeAt) { FF.axeAt += 10; if (FF.axes < 3) { FF.axes++; floatText(player.pos.clone().add(_v.set(0, 2.4, 0)), 'Throwing axe', 'xp'); } }
  if (SIEGE.on) SIEGE.best = Math.max(SIEGE.best, FF.combo);
}
function comboBreak() { if (FF.combo >= 3) floatText(player.pos.clone().add(_v.set(0, 2.3, 0)), 'Combo broken', 'hurt'); FF.combo = 0; FF.timer = 0; FF.specialAt = 8; FF.axeAt = 10; }
function ffTakedown(e) { FF.takedowns++; FF.score += Math.round(100 * ffMult()); if (SIEGE.on) SIEGE.takedowns++; }

// ---------- target selection: the foe in the direction you hold ----------
function inputDir() {
  const f = (KEYS.KeyW || KEYS.ArrowUp ? 1 : 0) - (KEYS.KeyS || KEYS.ArrowDown ? 1 : 0) + (TOUCHIN.mag > 0.25 ? -TOUCHIN.y : 0), r = (KEYS.KeyD || KEYS.ArrowRight ? 1 : 0) - (KEYS.KeyA || KEYS.ArrowLeft ? 1 : 0) + (TOUCHIN.mag > 0.25 ? TOUCHIN.x : 0);
  const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
  if (Math.abs(f) + Math.abs(r) < 0.1) return null;
  const x = fx * f - fz * r, z = fz * f + fx * r, l = Math.hypot(x, z); return { x: x / l, z: z / l };
}
function flowTarget(standingOnly) {
  let dir = inputDir(); const L = COMBAT.lock && !COMBAT.lock.dead ? COMBAT.lock : null;
  if (!dir && L) return L.pos.distanceTo(player.pos) < 9 ? L : null;
  if (!dir) dir = { x: -Math.sin(cam.yaw), z: -Math.cos(cam.yaw) };
  let best = null, bs = 1e9;
  for (const e of ENEMIES) {
    if (e.dead || !e.active || e.state === 'executed' || e.held || (standingOnly && e.state === 'down')) continue;
    const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, d = Math.hypot(dx, dz); if (d > 8.5 || Math.abs(e.pos.y - player.pos.y) > 2.5) continue;
    const dot = (dx * dir.x + dz * dir.z) / (d || 1); if (dot < 0.35 && d > 2.4) continue;
    const s = d * (1.8 - dot) + (e.state === 'down' ? 1.2 : 0); if (s < bs) { bs = s; best = e; }
  }
  return best;
}

// ---------- strikes ----------
const SWINGS = ['flowA', 'flowB', 'flowA', 'flowB', 'flowC'];
function startFlowSwing(e) {
  const name = e && e.state === 'stunned' ? (FF.swing++ % 2 ? 'beat2' : 'beat1') : SWINGS[FF.swing++ % SWINGS.length];
  if (e) { COMBAT.faceYaw = player.yaw = Math.atan2(e.pos.x - player.pos.x, e.pos.z - player.pos.z); }
  else COMBAT.faceYaw = player.yaw;
  COMBAT.atk = { name, t: 0, hit: false, target: e }; COMBAT.queued = null; player.ch.play(name, ATK[name].dur); sfx('swing');
  if (e && e.state === 'stunned') { e.beat = (e.beat || 0) + 1; if (e.beat >= 5) FF.events.push({ at: COMBAT.now + ATK.beat1.hit + 0.02, fn: () => beatdownFinish(e) }); }
}
function flowStrike(e) {
  if (!COMBAT.drawn) sheathe(false); COMBAT.drawT = COMBAT.now; if (player.mode !== 'stand') player.mode = 'stand'; COMBAT.block = false;
  if (!e) { startFlowSwing(null); return; }
  if (e.state === 'down') { groundTakedown(e); return; }
  const d = Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z);
  COMBAT.atk = null;
  if (d > 2.2) { FLOW.warp = { e, t: 0, dur: clamp((d - 1.4) / 17, 0.1, 0.36) }; player.yaw = Math.atan2(e.pos.x - player.pos.x, e.pos.z - player.pos.z); player.ch.play(d > 4.5 ? 'dodge' : 'flowA', 0.3); sfx('whoosh'); }
  else startFlowSwing(e);
}
function updateWarp(dt) {
  const w = FLOW.warp; if (!w) return; w.t += dt; const e = w.e;
  if (e.dead || !e.active) { FLOW.warp = null; return; }
  const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, d = Math.hypot(dx, dz), step = Math.min(Math.max(0, d - 1.4), (d / Math.max(0.05, w.dur - w.t + 0.05)) * dt);
  player.pos.x += dx / d * step; player.pos.z += dz / d * step; collideCircle(player.pos, 0.32, 1.7); player.pos.y = groundAt(player.pos.x, player.pos.z, player.pos.y + 0.8); player.visY = player.pos.y;
  player.vel.set(0, 0, 0); player.yaw = Math.atan2(dx, dz);
  if (d < 1.6 || w.t > w.dur + 0.12) { FLOW.warp = null; if (e.state === 'down') groundTakedown(e); else startFlowSwing(e); }
}
function groundTakedown(e) {
  if (!COMBAT.drawn) sheathe(false); const yaw = Math.atan2(e.pos.x - player.pos.x, e.pos.z - player.pos.z); player.yaw = COMBAT.faceYaw = yaw;
  const d = Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z); if (d > 1.6) { player.pos.x = e.pos.x - Math.sin(yaw) * 1.2; player.pos.z = e.pos.z - Math.cos(yaw) * 1.2; collideCircle(player.pos, 0.32, 1.7); }
  COMBAT.atk = { name: 'gtk', t: 0, hit: true }; player.ch.play('gtk', 0.75); sfx('swing'); e.timer = Math.max(e.timer, 1.5);
  FF.events.push({ at: COMBAT.now + 0.34, fn: () => {
    if (e.dead) return; const p = e.pos.clone().add(_v.set(0, 0.3, 0)); bloodBurst(p, 0, 0, 18); shake(0.35); hitstop(0.07); sfx('execute');
    if (e.T.boss) { const dmg = Math.round(e.maxHp * 0.2); e.hp -= dmg; dmgNumber(p, dmg, 'crit'); if (e.hp <= 0) { e.trueKill = true; e.die(Math.sin(yaw), Math.cos(yaw)); } }
    else { floatText(p.clone().add(_v.set(0, 1.2, 0)), 'Ground takedown', 'crit'); e.trueKill = true; e.die(0, 0); ffTakedown(e); gainXP(8); }
    comboHit(1, 30);
  } });
}
function beatdownFinish(e) {
  if (e.dead) return; e.beat = 0; const dx = Math.sin(player.yaw), dz = Math.cos(player.yaw);
  floatText(e.pos.clone().add(_v.set(0, e.T.height + 0.4, 0)), 'Beatdown!', 'crit'); e.state = 'idle'; e.hurt(22, dx, dz, 2, true, true); shake(0.3); comboHit(2, 25);
}
function knockDown(e, t = 2.4) { if (e.dead || e.T.boss) return; e.state = 'down'; e.timer = t; e.ch.action = null; e.kind = 'n'; e.special = null; e.beat = 0; }

// ---------- counters, cloak stun, dive, special, throwing axes ----------
function tryCounter() {
  const att = ENEMIES.filter((e) => e.active && !e.dead && e.state === 'windup' && e.kind !== 'red' && e.special !== 'slam' && e.special !== 'knife' && e.pos.distanceTo(player.pos) < 6.5);
  if (!att.length) return false;
  att.sort((a, b) => a.pos.distanceToSquared(player.pos) - b.pos.distanceToSquared(player.pos));
  const first = att[0], yaw = Math.atan2(first.pos.x - player.pos.x, first.pos.z - player.pos.z); player.yaw = COMBAT.faceYaw = yaw;
  const d = Math.hypot(first.pos.x - player.pos.x, first.pos.z - player.pos.z); if (d > 1.9) { player.pos.x = first.pos.x - Math.sin(yaw) * 1.4; player.pos.z = first.pos.z - Math.cos(yaw) * 1.4; collideCircle(player.pos, 0.32, 1.7); player.pos.y = groundAt(player.pos.x, player.pos.z, player.pos.y + 0.8); player.visY = player.pos.y; }
  if (!COMBAT.drawn) sheathe(false); COMBAT.drawT = COMBAT.now; COMBAT.atk = { name: 'flowB', t: 0.1, hit: true }; player.ch.play('flowB', 0.42); COMBAT.iframes = 0.35; COMBAT.block = false;
  const n = Math.min(3, att.length), dmg = 12 + 4 * (COMBAT.level - 1);
  for (const e of att.slice(0, n)) {
    const ex = e.pos.x - player.pos.x, ez = e.pos.z - player.pos.z, el = Math.hypot(ex, ez) || 1;
    e.ch.action = null; e.kind = 'n'; e.state = 'idle'; e.hurt(dmg, ex / el, ez / el, 2, false, true); if (!e.dead) knockDown(e, 2.2);
    sparks(e.pos.clone().add(_v.set(0, 1.4, 0)), 18, [0.7, 0.88, 1]);
  }
  floatText(player.pos.clone().add(_v.set(0, 2.3, 0)), n > 1 ? `Counter ×${n}` : 'Counter', 'crit'); sfx('deflect'); slowmo(0.22, 0.3); shake(0.15);
  FF.counters += n; if (SIEGE.on) SIEGE.counters += n; comboHit(0, 50 * n);
  return true;
}
function cloakStun() {
  if (FF.cloakCD > 0 || COMBAT.dead || COMBAT.atk || FLOW.warp) return; FF.cloakCD = 1.1;
  if (!COMBAT.drawn) sheathe(false); COMBAT.drawT = COMBAT.now; COMBAT.atk = { name: 'cloak', t: 0, hit: true }; player.ch.play('cloak', 0.5); sfx('whoosh');
  const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw); let n = 0;
  for (const e of ENEMIES) {
    if (e.dead || !e.active || e.held) continue; const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, d = Math.hypot(dx, dz); if (d > 3.4 || (dx * fx + dz * fz) / (d || 1) < -0.2) continue;
    if (!e.aggro) e.alertNow(); e.ch.action = null; e.kind = 'n';
    if (e.T.boss) { e.state = 'stagger'; e.timer = 0.6; } else { e.state = 'stunned'; e.timer = 2.6; e.beat = 0; } n++;
    floatText(e.pos.clone().add(_v.set(0, e.T.height + 0.3, 0)), 'Stunned', 'blk');
  }
  if (n) comboHit(0, 20 * n);
}
const DIVE = { on: false };
function startDive() { DIVE.on = true; player.vy = -20; COMBAT.atk = { name: 'dive', t: 0, hit: true }; player.ch.play('dive', 0.6); if (!COMBAT.drawn) sheathe(false); COMBAT.drawT = COMBAT.now; sfx('whoosh'); }
function diveLand() {
  DIVE.on = false; COMBAT.atk = null; const p = player.pos; let n = 0;
  shake(0.5); sfx('slam'); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; PFX.spark.emit(p.x + Math.cos(a) * 0.6, p.y + 0.2, p.z + Math.sin(a) * 0.6, Math.cos(a) * 7, 1, Math.sin(a) * 7, 0.9, 0.85, 0.7, 0.4); }
  for (const e of ENEMIES) { if (e.dead || !e.active || e.held) continue; const dx = e.pos.x - p.x, dz = e.pos.z - p.z, d = Math.hypot(dx, dz); if (d > 3.8 || Math.abs(e.pos.y - p.y) > 2) continue; e.hurt(14, dx / (d || 1), dz / (d || 1), 2, false, true); if (!e.dead) knockDown(e, 2.2); n++; }
  floatText(p.clone().add(_v.set(0, 2.2, 0)), n ? `Diving strike ×${n}` : 'Diving strike', n ? 'crit' : 'blk');
}
function specialTakedown() {
  if (FF.combo < FF.specialAt || COMBAT.dead || UI_STATE.dialog) return; const e = flowTarget(true); if (!e) return;
  FF.specialAt = FF.combo + 8; execute(e, 'special'); comboHit(1, 60);
}
function throwAxe() {
  if (FF.axes <= 0 || COMBAT.dead || UI_STATE.dialog) return;
  const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
  const tg = ENEMIES.filter((e) => !e.dead && e.active && !e.held && e.pos.distanceTo(player.pos) < 20).map((e) => { const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, d = Math.hypot(dx, dz); return { e, dot: (dx * fx + dz * fz) / (d || 1), d }; }).filter((q) => q.dot > 0.25).sort((a, b) => a.d - b.d).slice(0, 4).map((q) => q.e);
  if (!tg.length) { toast('No foes in front to throw at.'); return; }
  FF.axes--; const m = makeSword(); m.scale.setScalar(0.42); m.position.copy(player.pos).add(_v.set(0, 1.5, 0)); scene.add(m);
  AXES_FLYING.push({ m, targets: tg, i: 0, t: 0 }); player.ch.play('flowB', 0.42); sfx('whoosh');
}
function updateAxes(dt) {
  for (let k = AXES_FLYING.length - 1; k >= 0; k--) {
    const a = AXES_FLYING[k], e = a.targets[a.i]; a.t += dt; a.m.rotation.x += dt * 22;
    if (!e || a.t > 4) { scene.remove(a.m); AXES_FLYING.splice(k, 1); continue; }
    const to = _v.set(e.pos.x, e.pos.y + e.T.height * 0.6, e.pos.z).sub(a.m.position), d = to.length();
    if (d < 0.6 || e.dead) {
      if (!e.dead) { e.hurt(18, to.x / (d || 1), to.z / (d || 1), 1.5, false, false); if (!e.dead && !e.T.boss) { e.state = 'stagger'; e.timer = 1.0; } sparks(a.m.position, 12); sfx('hit'); }
      a.i++; continue;
    }
    const side = new THREE.Vector3(-to.z, 0, to.x).normalize().multiplyScalar(Math.sin(a.t * 5) * 0.4);
    a.m.position.addScaledVector(to.normalize(), Math.min(d, 26 * dt)).addScaledVector(side, dt * 6);
  }
}

// ---------- thrown knives (gold warning) ----------
function throwKnife(e) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.32, 5), new THREE.MeshStandardMaterial({ color: 0xc0c4ca, metalness: 1, roughness: 0.25 }));
  const from = e.pos.clone().add(_v.set(0, 1.5, 0)), to = player.pos.clone().add(new THREE.Vector3(player.vel.x * 0.25, 1.2, player.vel.z * 0.25));
  m.position.copy(from); scene.add(m); const dir = to.sub(from).normalize(); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  KNIVES.push({ m, dir, t: 0, e }); sfx('eswing');
}
function updateKnives(dt) {
  for (let k = KNIVES.length - 1; k >= 0; k--) {
    const kn = KNIVES[k]; kn.t += dt; kn.m.position.addScaledVector(kn.dir, 24 * dt);
    const p = kn.m.position, d = Math.hypot(p.x - player.pos.x, p.z - player.pos.z), dy = p.y - player.pos.y;
    let gone = kn.t > 1.6 || pointBlocked(p.x, p.y, p.z);
    if (!gone && d < 0.6 && dy > 0.2 && dy < 2.0) {
      gone = true;
      if (COMBAT.block && facingFrom(kn.e)) { sparks(p, 10); sfx('block'); floatText(p.clone(), 'Blocked', 'blk'); }
      else if (COMBAT.iframes > 0 || MANTLE.on) floatText(p.clone(), 'Evaded', 'xp');
      else { COMBAT.incoming = null; heroHurt(9, kn.e.pos.x, kn.e.pos.z); }
    }
    if (gone) { scene.remove(kn.m); kn.m.geometry.dispose(); KNIVES.splice(k, 1); }
  }
}

// ---------- enemies: blue warnings, knockdowns, stuns, armour, dodging, knives, rising draugr ----------
const _startStrikeFF = Enemy.prototype.startStrike;
Enemy.prototype.startStrike = function () { _startStrikeFF.call(this); if (this.kind !== 'red') glint(this, 0x55b8ff, this.timer); };
const _strikeFF = Enemy.prototype.strike;
Enemy.prototype.strike = function (d, toP) { if (this.special === 'knife') { this.special = null; this.kind = 'n'; throwKnife(this); return; } _strikeFF.call(this, d, toP); };
const _hurtFF = Enemy.prototype.hurt;
Enemy.prototype.hurt = function (dmg, dx, dz, push, crit, heavy, src) {
  if (this.dead || this.state === 'executed') return; ensureDuel(this);
  const T = this.T, prev = this.state;
  if (T.dodge && !heavy && !['down', 'stunned', 'broken', 'windup'].includes(prev) && rand() < T.dodge) {
    this.kv.set(-dz * 5 * (rand() < 0.5 ? 1 : -1), 0, dx * 5); floatText(this.pos.clone().add(_v.set(0, T.height + 0.2, 0)), 'Dodged', 'blk'); sfx('whoosh'); if (!this.aggro) this.alertNow(); return;
  }
  const hp0 = this.hp; _hurtFF.call(this, dmg, dx, dz, push, crit, heavy, src);
  if (src === 'ally') { if (this.state === 'stagger' && prev !== 'stagger') this.state = prev === 'windup' ? 'idle' : prev; return; }
  if (this.hp < hp0) comboHit(1, 10); else if (FF.combo && !heavy) FF.timer = Math.min(FF.timer, 0.9);
  if (this.dead) return;
  if (prev === 'stunned' && this.state !== 'broken') { this.state = 'stunned'; }
  else if (prev === 'down') { this.state = 'down'; }
  else if (T.armored && !heavy && this.state === 'stagger') { this.state = prev === 'stagger' ? 'idle' : prev; this.ch.action = null; floatText(this.pos.clone().add(_v.set(0, T.height + 0.25, 0)), 'Armoured', 'blk'); }
  else if (heavy && !T.boss && !T.armored && this.state === 'stagger') knockDown(this, 2.2);
};
const _dieFF = Enemy.prototype.die;
Enemy.prototype.die = function (dx = 0, dz = 0) {
  if (this.dead) return;
  if (this.T.rises && !this.trueKill) { this.hp = 1; knockDown(this, 3.4); this.rising = true; floatText(this.pos.clone().add(_v.set(0, 1.2, 0)), 'It stirs… finish it on the ground', 'blk'); return; }
  _dieFF.call(this, dx, dz); FF.fightKills++; if (this.siege) SIEGE.kills++;
  const others = ENEMIES.some((o) => o !== this && !o.dead && o.active && o.aggro && o.pos.distanceTo(player.pos) < 30);
  if (!others && FF.fightKills >= 2 && !COMBAT.dead && CINE.t <= 0 && !STANDOFF.on) {
    slowmo(1.1, 0.16); cine(player.yaw + Math.PI * 0.55, 3.4, 0.14, 1.6); floatText(this.pos.clone().add(_v.set(0, this.T.height + 0.5, 0)), 'Final blow', 'crit'); sfx('execute'); FF.score += Math.round(150 * ffMult());
  }
};
const _updEnemyFF = Enemy.prototype.update;
Enemy.prototype.update = function (dt) {
  const st = this.state;
  if (this.active && !this.dead && (st === 'down' || st === 'stunned')) {
    ensureDuel(this); const ch = this.ch; this.timer -= dt; this.flash = Math.max(0, this.flash - dt * 6); this.mat.emissive.setRGB(this.flash, this.flash * 0.9, this.flash * 0.8 + (st === 'stunned' ? 0.12 : 0));
    if (this.kv.lengthSq() > 1e-4) { this.pos.x += this.kv.x * dt; this.pos.z += this.kv.z * dt; this.kv.multiplyScalar(Math.pow(0.01, dt)); collideCircle(this.pos, this.radius, this.T.height); }
    if (st === 'down') { ch.setState('lie'); if (this.timer <= 0) { this.state = 'stagger'; this.timer = 0.5; this.ch.play('hurt', 0.5); if (this.rising) { this.rising = false; this.hp = Math.round(this.maxHp * 0.5); floatText(this.pos.clone().add(_v.set(0, 1.6, 0)), 'The draugr rises!', 'hurt'); sfx('warnRed'); } } }
    else { ch.setState('idle'); ch.look = Math.sin(COMBAT.now * 7) * 0.6; ch.lookOn = true; this.yaw += Math.sin(COMBAT.now * 5) * dt * 0.8; if (this.timer <= 0) { this.state = 'idle'; this.beat = 0; } }
    this.pos.y = groundAt(this.pos.x, this.pos.z, this.pos.y + 0.4); this.visY += (this.pos.y - this.visY) * Math.min(1, dt * 12);
    ch.root.position.set(this.pos.x, this.visY, this.pos.z); ch.root.rotation.y = this.yaw; ch.root.visible = true; ch.animate(dt); return;
  }
  _updEnemyFF.call(this, dt);
  // knife throwers keep their distance and throw when they don't hold an attack token
  if (this.T.knives && this.aggro && !this.dead && this.active && !this.held && this.state === 'idle' && !hasToken(this)) {
    const d = this.pos.distanceTo(player.pos); this.knifeCD = (this.knifeCD ?? rr(2, 5)) - dt;
    if (this.knifeCD <= 0 && d > 4.5 && d < 14) { this.knifeCD = rr(3.5, 7); this.state = 'windup'; this.special = 'knife'; this.kind = 'gold'; this.timer = 0.7; this.ch.windup = 0.7; this.ch.play('eStrike', 1.0); glint(this, 0xffc555, 0.7); sfx('warnBlue'); }
  }
};

// ---------- player hooks ----------
const _attackFF = attack;
attack = function (kind) {
  if (STANDOFF.on || !UI_STATE.started || COMBAT.dead || UI_STATE.dialog || UI_STATE.saga || UI_STATE.journal || UI_STATE.map || MANTLE.on || COMBAT.stunT > 0) return _attackFF(kind);
  if (kind !== 'light') return _attackFF(kind);
  if (!player.onGround && player.air > 0.12 && !DIVE.on && !COMBAT.atk) { startDive(); return; }
  if (assassinTarget() || brokenTarget() || (COMBAT.riposte && COMBAT.now < COMBAT.riposte.until)) return _attackFF(kind);
  const a = COMBAT.atk;
  if (FLOW.warp || (a && (a.name === 'execute' || a.name === 'gtk' || a.name === 'dive' || a.name === 'cloak' || a.name === 'drawcut'))) { FF.buffer = true; return; }
  if (a && ATK[a.name] && a.t < ATK[a.name].hit) { FF.buffer = true; return; }
  const e = flowTarget(); if (!e && !ENEMIES.some((x) => x.aggro && !x.dead && x.active)) return _attackFF(kind);
  flowStrike(e);
};
const _blockStartFF = blockStart;
blockStart = function () { if (UI_STATE.started && !COMBAT.dead && !STANDOFF.on && !UI_STATE.dialog && !UI_STATE.journal && tryCounter()) return; _blockStartFF(); };
const _heroHurtFF = heroHurt;
heroHurt = function (dmg, fx, fz) {
  const inc = COMBAT.incoming;
  if (inc && inc.kind === 'red' && !player.onGround && player.air > 0.05) { COMBAT.incoming = null; floatText(player.pos.clone().add(_v.set(0, 2.2, 0)), 'Vaulted', 'xp'); comboHit(0, 30); return; }
  const hp0 = COMBAT.hp; _heroHurtFF(dmg, fx, fz); if (COMBAT.hp < hp0) comboBreak();
};
const _combatMoveFF = combatMove;
combatMove = function () { if (FLOW.warp || DIVE.on) return { x: 0, z: 0, speed: 0, lock: true }; return _combatMoveFF(); };
const _interactFF = interact;
interact = function () { if (!UI_STATE.dialog && !PROMPT_TARGET && COMBAT.inFight && player.mode !== 'sit') { cloakStun(); return; } _interactFF(); };

// ---------- per-frame ----------
const _updHeroFF = updateHeroCombat;
updateHeroCombat = function (dt) {
  _updHeroFF(dt);
  updateWarp(dt); updateKnives(dt); updateAxes(dt); updateSiege(dt);
  FF.cloakCD = Math.max(0, FF.cloakCD - dt);
  for (let i = FF.events.length - 1; i >= 0; i--) if (COMBAT.now >= FF.events[i].at) { const ev = FF.events[i]; FF.events.splice(i, 1); ev.fn(); }
  if (DIVE.on && player.onGround) diveLand();
  if (FF.timer > 0) { FF.timer -= dt; if (FF.timer <= 0 && FF.combo) { FF.combo = 0; FF.specialAt = 8; FF.axeAt = 10; } }
  if (!COMBAT.inFight && !SIEGE.on) FF.fightKills = 0;
  const a = COMBAT.atk; if (FF.buffer && !FLOW.warp && (!a || (ATK[a.name] && a.t >= ATK[a.name].hit && !['execute', 'gtk', 'dive', 'cloak', 'drawcut'].includes(a.name)))) { FF.buffer = false; const e = flowTarget(); if (e) flowStrike(e); }
  if (!horn.mesh && window.__game.ready) buildHorn();
};
const _updCombatHudFF = updateCombatHud;
updateCombatHud = function (dt) {
  _updCombatHudFF(dt);
  for (const e of ENEMIES) {
    if (!e.active || e.dead || e.state !== 'windup' || !e.aggro) { e.mark.classList.remove('wblue', 'wred', 'wgold'); continue; }
    const s = project(_v.set(e.pos.x, e.visY + e.T.height + 0.7, e.pos.z)); if (!s.on) continue;
    const k = e.kind === 'red' || e.special === 'slam' ? 'wred' : e.kind === 'gold' ? 'wgold' : 'wblue';
    e.mark.hidden = false; e.mark.textContent = k === 'wred' ? '!' : k === 'wgold' ? '✦' : 'ᛉ'; e.mark.className = 'emark ' + k; e.mark.style.opacity = '1';
    e.mark.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -50%) scale(1.25)`;
  }
  const show = FF.combo > 0 || SIEGE.on; $('comboHud').hidden = !show;
  if (show) {
    $('comboN').textContent = FF.combo; $('comboMult').textContent = `×${ffMult().toFixed(1)}`; $('comboBar').style.width = `${clamp(FF.timer / 2, 0, 1) * 100}%`;
    $('comboScore').textContent = FF.score.toLocaleString();
    $('comboSpecial').hidden = FF.combo < FF.specialAt; $('comboAxes').textContent = FF.axes ? `B  Throwing axe ×${FF.axes}` : ''; $('comboAxes').hidden = !FF.axes;
  }
  if (IS_TOUCH) { $('tbSpecial').hidden = FF.combo < FF.specialAt; $('tbThrow').hidden = !FF.axes; }
  $('siegeHud').hidden = !SIEGE.on; if (SIEGE.on) $('siegeHud').textContent = SIEGE.banner || `${WATCHES[SIEGE.wave] || ''} · ${SIEGE.list.filter((e) => !e.dead).length} remain`;
};

// ---------- Night Siege: three watches around the oath-stone ----------
const WATCHES = ['The First Watch', 'The Second Watch', 'The Last Watch'];
const SIEGE_WAVES = [[['cutthroat', 4], ['wolfhead', 1]], [['cutthroat', 3], ['huskarl', 2], ['wolfhead', 2]], [['draugr', 3], ['huskarl', 2], ['cutthroat', 3]]];
const SIEGE = { on: false, wave: 0, list: [], kills: 0, counters: 0, takedowns: 0, best: 0, next: 0, banner: '' };
const horn = { mesh: null, pos: new THREE.Vector3(STONE.x + 9, PLATEAU.y, STONE.z - 6) };
INTERACT.push({ id: 'siege', pos: horn.pos, r: 2.6, label: 'Sound the war-horn: Night Siege' });
function buildHorn() {
  horn.pos.y = groundAt(horn.pos.x, horn.pos.z, 99); const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.4, 8), MATS.oldWood || MAT.darkWood); post.position.y = 0.7; g.add(post);
  const h = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.07, 8, 16, Math.PI * 1.2), new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.5 })); h.position.y = 1.45; h.rotation.set(0, 0.4, 0.6); g.add(h);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.075, 6, 16, 0.25), MAT.gold); band.position.copy(h.position); band.rotation.copy(h.rotation); g.add(band);
  g.position.copy(horn.pos); g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(g); horn.mesh = g;
}
const _useThingFF = useThing;
useThing = function (it) { if (it.id === 'siege') { startSiege(); return; } _useThingFF(it); };
function startSiege() {
  if (SIEGE.on) return; if (COMBAT.inFight || HOLM.active) { toast('Finish the fight at hand first.'); return; }
  Object.assign(SIEGE, { on: true, wave: -1, list: [], kills: 0, counters: 0, takedowns: 0, best: 0, next: COMBAT.now + 2.5, banner: 'Night Siege' });
  FF.score = 0; FF.combo = 0; FF.fightKills = 0; COMBAT.hp = COMBAT.maxHp;
  setTimeOfDay('night'); setWeather('storm', true); sfx('boss'); player.ch.play('bow', 1.2);
  toast('The horn carries over the fjord. Survive three watches. Counter blue, dodge or jump red, block gold.');
}
function spawnWave(n) {
  SIEGE.wave = n; SIEGE.list = []; SIEGE.banner = ''; floatText(player.pos.clone().add(_v.set(0, 2.6, 0)), WATCHES[n], 'crit'); sfx('alert');
  let k = 0; const total = SIEGE_WAVES[n].reduce((s, q) => s + q[1], 0);
  for (const [type, count] of SIEGE_WAVES[n]) for (let i = 0; i < count; i++) {
    const a = (k++ / total) * TAU + rr(-0.2, 0.2), r = rr(16, 21), x = STONE.x + Math.cos(a) * r, z = STONE.z + Math.sin(a) * r;
    const e = new Enemy(type, new THREE.Vector3(x, groundAt(x, z, 99), z)); e.siege = true; e.respawns = false; e.yaw = a + Math.PI; e.alertNow(); SIEGE.list.push(e);
  }
}
function updateSiege() {
  if (!SIEGE.on) return;
  if (COMBAT.dead) { endSiege(false); return; }
  if (SIEGE.next && COMBAT.now >= SIEGE.next) { SIEGE.next = 0; spawnWave(SIEGE.wave + 1); return; }
  if (!SIEGE.next && SIEGE.list.length && SIEGE.list.every((e) => e.dead)) {
    if (SIEGE.wave >= SIEGE_WAVES.length - 1) endSiege(true);
    else { SIEGE.next = COMBAT.now + 3.5; SIEGE.banner = `${WATCHES[SIEGE.wave]} survived`; COMBAT.hp = Math.min(COMBAT.maxHp, COMBAT.hp + COMBAT.maxHp * 0.35); }
  }
}
function siegeRank(score) { return score >= 9000 ? 'S' : score >= 6000 ? 'A' : score >= 3500 ? 'B' : score >= 1500 ? 'C' : 'D'; }
function endSiege(won) {
  SIEGE.on = false; for (const e of SIEGE.list) if (!e.dead) { e.active = false; e.aggro = false; e.ch.root.visible = false; e.bar.hidden = true; e.mark.hidden = true; }
  if (won) FF.score += 1000;
  $('seTitle').textContent = won ? 'The Night Is Yours' : 'You Fell in the Snow';
  $('seRank').textContent = siegeRank(FF.score);
  const rows = [['Score', FF.score.toLocaleString()], ['Watch reached', `${Math.max(1, SIEGE.wave + 1)} of 3`], ['Foes felled', SIEGE.kills], ['Takedowns', SIEGE.takedowns], ['Best combo', SIEGE.best], ['Counters', SIEGE.counters]];
  $('seStats').innerHTML = ''; for (const [k, v] of rows) { const li = document.createElement('li'); li.innerHTML = '<b></b><span></span>'; li.querySelector('b').textContent = k; li.querySelector('span').textContent = String(v); $('seStats').appendChild(li); }
  $('siegeEnd').hidden = false; UI_STATE.siegeEnd = true; if (document.pointerLockElement) document.exitPointerLock(); if (won) { gainXP(200); sfx('saga'); }
}
function closeSiegeEnd(again) { if (!UI_STATE.siegeEnd) return; $('siegeEnd').hidden = true; UI_STATE.siegeEnd = false; if (!again && UI_STATE.started && !IS_TOUCH) try { canvasEl.requestPointerLock(); } catch (e) { /* ignore */ } if (again) { COMBAT.dead = false; $('death').hidden = true; window.__game.teleport(horn.pos.x - 2, horn.pos.z); startSiege(); } }

// ---------- input ----------
addEventListener('keydown', (e) => { if (!UI_STATE.started || e.repeat) return; if (e.code === 'KeyX') specialTakedown(); else if (e.code === 'KeyB') throwAxe(); else if (e.code === 'Escape') closeSiegeEnd(false); });
(function touchFF() {
  const tap = (id, fn) => $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
  tap('tbSpecial', specialTakedown); tap('tbThrow', throwAxe);
  $('seAgain').addEventListener('click', (e) => { e.stopPropagation(); closeSiegeEnd(true); }); $('seClose').addEventListener('click', (e) => { e.stopPropagation(); closeSiegeEnd(false); });
  $('siegeEnd').addEventListener('pointerdown', (e) => e.stopPropagation());
})();
