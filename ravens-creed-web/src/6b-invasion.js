// ===== Starting quest "The Reaving of Valdrheim": reavers pour down from the Hrimfell mountains, smash the north gate
// and storm the city. Bjorn fights beside the city guards (allied AI) through three assaults and their warlord.
// Townsfolk run for the hall. Also wires boot steps, input, HUD and per-frame updates for the new systems =====
Object.assign(ETYPES, {
  reaver: { name: 'Hrimfell Reaver', height: 1.84, hp: 75, dmg: 12, speed: 3.9, reach: 2.0, windup: 0.55, xp: 35, radius: 0.42, sight: 60, guard: 0.2, red: 0.12, blue: 0.1, posture: 70,
    look: { skin: 0xc99a78, hair: 0x2a1a10, top: 0x2a1414, sleeve: 0x1e1012, pants: 0x1a1414, trim: 0x5a1010, fur: 0x3a3430, beard: 0x2a1a10, helmet: 0x4a4c50, paint: 0x0c0c0c } },
  reaverBrute: { name: 'Reaver Brute', height: 2.1, hp: 190, dmg: 19, speed: 3.2, reach: 2.4, windup: 0.75, xp: 80, radius: 0.55, sight: 60, guard: 0.4, red: 0.35, blue: 0.15, posture: 170, armored: true,
    look: { skin: 0xb8886a, hair: 0x5a2a14, top: 0x1e1012, sleeve: 0xb8886a, pants: 0x1a1414, trim: 0x8a8a8a, fur: 0x2a2420, beard: 0x5a2a14, bareArms: true, paint: 0x6a0a0a } },
  warlord: { name: 'Grimr Ironjaw, Reaver Warlord', height: 2.2, hp: 620, dmg: 22, speed: 3.6, reach: 2.6, windup: 0.7, xp: 400, radius: 0.6, sight: 80, boss: true, guard: 0.35, red: 0.3, blue: 0.25, posture: 260,
    look: { skin: 0xc0906e, hair: 0x101010, top: 0x3a0e10, sleeve: 0x2a2a2e, pants: 0x151214, trim: 0xb8913f, fur: 0x1e1a18, beard: 0x101010, helmet: 0x2e3034, paint: 0x7a0a0a } },
});
METALS.add(0x4a4c50); METALS.add(0x2e3034);
// ---------- allied city guards ----------
const GUARDS = [];
class Guard {
  constructor(pos, post) {
    this.ch = new Char({ name: 'Guard', height: rr(1.78, 1.92), skin: pick(SKINS), hair: pick(HAIRS), hairStyle: 'short', beard: rand() < 0.7 ? pick(HAIRS) : null, top: 0x2f3e52, sleeve: 0x2f3e52, trim: 0xb8913f, pants: 0x2a2a30, boots: 0x241c16, belt: 0x3a2618, tabard: 0x24427e, hat: 'helmet', spear: true,
      parts(BK, mk, pg, G) { BK.faL.push(pg(G.cyl(0.3, 0.3, 0.04, 18), 0x6a4a2a, 0.05, -0.2, 0.08, 0, 0, Math.PI / 2), pg(G.cyl(0.06, 0.06, 0.05, 10), 0x8a8d92, 0.08, -0.2, 0.08, 0, 0, Math.PI / 2)); } });
    this.mat = makeCharMat(); this.mat.emissive = new THREE.Color(0, 0, 0); this.ch.mesh.material = this.mat; scene.add(this.ch.root);
    this.pos = pos.clone(); this.post = post.clone(); this.yaw = Math.PI; this.visY = pos.y; this.hp = 160; this.maxHp = 160; this.dead = false; this.state = 'idle'; this.timer = 0; this.cool = rr(0.5, 1.5); this.tgt = null; this.flash = 0; this.retarget = 0; this.radius = 0.42;
    GUARDS.push(this);
  }
  hurt(dmg, fx, fz) {
    if (this.dead) return; this.hp -= dmg; this.flash = 1; bloodBurst(this.pos.clone().add(_v.set(0, 1.3, 0)), this.pos.x - fx, this.pos.z - fz, 6); this.ch.play('hurt', 0.4);
    if (this.hp <= 0) { this.dead = true; this.timer = 0; INV.guardsLost++; floatText(this.pos.clone().add(_v.set(0, 2, 0)), 'A guard falls', 'hurt'); }
  }
  update(dt) {
    const ch = this.ch; this.flash = Math.max(0, this.flash - dt * 5); this.mat.emissive.setRGB(this.flash, this.flash * 0.8, this.flash * 0.7);
    const dp = this.pos.distanceTo(player.pos); ch.root.visible = dp < 140;
    if (this.dead) { this.timer += dt; ch.setState('lie'); if (dp < 70) ch.animate(dt); return; }
    this.retarget -= dt;
    if (this.retarget <= 0 || !this.tgt || this.tgt.dead || !this.tgt.active) { this.retarget = 0.6; let best = null, bd = 48; for (const e of ENEMIES) { if (e.dead || !e.active || !e.invader || e.pos.z < CITY.wallZ - 5) continue; const d = e.pos.distanceTo(this.pos); if (d < bd) { bd = d; best = e; } } this.tgt = best; }
    let move = 0, want = this.yaw; const t = this.tgt; this.cool -= dt; this.timer -= dt;
    if (this.state === 'windup') { if (t) want = Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z); if (this.timer <= 0) { this.state = 'recover'; this.timer = 0.5; if (t && !t.dead && t.pos.distanceTo(this.pos) < 2.8) { const dx = t.pos.x - this.pos.x, dz = t.pos.z - this.pos.z, l = Math.hypot(dx, dz) || 1; const hp0 = t.hp; t.hurt(Math.round(rr(9, 14)), dx / l, dz / l, 0.6, false, false, 'ally'); if (t.hp < hp0 && !t.dead && rand() < 0.5) t.tgtAlly = this; sfx('hit'); } } }
    else if (this.state === 'recover') { if (this.timer <= 0) this.state = 'idle'; }
    else if (t) {
      const dx = t.pos.x - this.pos.x, dz = t.pos.z - this.pos.z, d = Math.hypot(dx, dz); want = Math.atan2(dx, dz);
      if (d < 2.2 && this.cool <= 0) { this.state = 'windup'; this.timer = 0.55; this.cool = rr(1.0, 2.0); ch.windup = 0.55; ch.play('eStrike', 1.0); }
      else if (d > 1.9) move = d > 8 ? 4.6 : 3.2;
    } else { const dx = this.post.x - this.pos.x, dz = this.post.z - this.pos.z, d = Math.hypot(dx, dz); if (d > 1.5) { want = Math.atan2(dx, dz); move = 2.4; } }
    this.yaw += angDiff(this.yaw, want) * Math.min(1, dt * 7);
    if (move) { this.pos.x += Math.sin(this.yaw) * move * dt; this.pos.z += Math.cos(this.yaw) * move * dt; ch.phase += move * dt / 1.6 * TAU; }
    for (const o of GUARDS) { if (o === this || o.dead) continue; const ox = this.pos.x - o.pos.x, oz = this.pos.z - o.pos.z, od = Math.hypot(ox, oz); if (od < 0.9 && od > 0.01) { this.pos.x += ox / od * (0.9 - od) * 0.5; this.pos.z += oz / od * (0.9 - od) * 0.5; } }
    collideCircle(this.pos, 0.4, 1.8); this.pos.y = groundAt(this.pos.x, this.pos.z, this.pos.y + 0.5); this.visY += (this.pos.y - this.visY) * Math.min(1, dt * 12);
    ch.setState(move > 3.5 ? 'run' : move > 0 ? 'walk' : 'idle'); ch.stance = t ? 1 : 0;
    ch.root.position.set(this.pos.x, this.visY, this.pos.z); ch.root.rotation.y = this.yaw; if (dp < 70) ch.animate(dt); else if ((this.sk = (this.sk || 0) + 1) % 3 === 0) ch.animate(dt * 3);
  }
}
function allyStormGuard() { /* the storm spares allies */ }
// ---------- reavers: targeting through the gate ----------
const INV = { state: 'off', t: 0, wave: -1, waves: [], spawned: [], killed: 0, total: 0, guardsLost: 0, gateBroken: false, next: 0 };
const INV_WAVES = [
  { from: [70, -158], list: [['reaver', 8]], msg: 'Horns on the Hrimfell! Reavers are coming down the mountain!' },
  { from: [90, -156], list: [['reaver', 7], ['reaverBrute', 2], ['draugr', 1]], msg: 'A second warband breaks from the north-east ridge!' },
  { from: [56, -160], list: [['reaver', 6], ['reaverBrute', 2], ['warlord', 1]], msg: 'Grimr Ironjaw himself leads the last assault!' },
];
INV.total = INV_WAVES.reduce((s, w) => s + w.list.reduce((a, q) => a + q[1], 0), 0);
function reaverTarget(e) {
  e.retarget = (e.retarget || 0) - 1;
  if (e.retarget <= 0 || (e.tgtAlly && e.tgtAlly.dead)) {
    e.retarget = 20; let best = null, bd = 42;
    const pd = COMBAT.dead || MOUNT.on ? 1e9 : e.pos.distanceTo(player.pos); if (pd < bd) { bd = pd * 0.8; best = 'player'; }
    for (const g of GUARDS) { if (g.dead) continue; const d = g.pos.distanceTo(e.pos); if (d < bd) { bd = d; best = g; } }
    e.tgtAlly = best && best !== 'player' ? best : null; e.chasing = !!best;
  }
  let P = e.tgtAlly ? e.tgtAlly.pos : e.chasing ? player.pos : CITY_HEART; e.viaGate = false;
  const inside = (z) => z > CITY.wallZ + 0.5, gx = CITY.gatePos.x;
  if (!inside(e.pos.z) && inside(P.z) && Math.abs(e.pos.x - gx) > 2.2) { _gp.set(gx, 0, CITY.wallZ - (e.pos.z < CITY.wallZ - 6 ? 4 : 0.5)); P = _gp; e.viaGate = true; }
  else if (!inside(e.pos.z) && inside(P.z)) { _gp.set(gx, 0, CITY.wallZ + 3); P = _gp; e.viaGate = true; }
  return P;
}
const _gp = new THREE.Vector3(), CITY_HEART = new THREE.Vector3(70, 32, -45);
const _strikeInv = Enemy.prototype.strike;
Enemy.prototype.strike = function (d, toP) {
  if (this.tgtAlly && !this.tgtAlly.dead && this.special !== 'knife') { const g = this.tgtAlly, gd = g.pos.distanceTo(this.pos); sfx('eswing'); if (gd < this.T.reach + 1) g.hurt(Math.round(this.T.dmg * rr(0.8, 1.1)), this.pos.x, this.pos.z); this.kind = 'n'; return; }
  _strikeInv.call(this, d, toP);
};
const _hurtInv = Enemy.prototype.hurt;
Enemy.prototype.hurt = function (dmg, dx, dz, push, crit, heavy, src) { _hurtInv.call(this, dmg, dx, dz, push, crit, heavy, src); if (src !== 'ally' && this.invader) { this.tgtAlly = null; this.chasing = true; this.retarget = 40; } };
const _updInv = Enemy.prototype.update;
Enemy.prototype.update = function (dt) {
  if (this.invader && !this.dead && this.active) { this.aggro = true; this.aware = 1; this.spawn.copy(this.pos); }
  const px = this.pos.x, pz = this.pos.z;
  if (this.invader && this.unstick > 0) { this.unstick -= dt; const a = this.unstickA; const P = this.tgtPos; this.tgtPos = () => _gp.set(this.pos.x + Math.sin(a) * 6, 0, this.pos.z + Math.cos(a) * 6); _updInv.call(this, dt); this.tgtPos = P; }
  else _updInv.call(this, dt);
  if (this.invader && !this.dead && this.state === 'idle') { this.stuckT = (this.stuckT || 0) + dt; this.moved = (this.moved || 0) + Math.hypot(this.pos.x - px, this.pos.z - pz); if (this.stuckT > 1.2) { if (this.moved < 0.6 && !(this.tgtAlly || this.chasing) ) { this.unstick = 1.2; this.unstickA = this.yaw + (rand() < 0.5 ? 1.3 : -1.3); } this.stuckT = 0; this.moved = 0; } }
  if (this.invader && !this.dead && !this.gateDone && !INV.gateBroken && CITY.gate && Math.hypot(this.pos.x - CITY.gatePos.x, this.pos.z - (CITY.wallZ - 1)) < 4.5) { this.gateDone = true; breakGate(); }
};
function breakGate() {
  if (INV.gateBroken) return; INV.gateBroken = true; if (!CITY.gate.broken) breakObj(CITY.gate, CITY.gatePos.clone().add(_v.set(0, 1.5, -3)), 14);
  sfx('boom'); shake(0.6); toast('The north gate is broken! Reavers in the streets!');
}
function invSpawnWave(n) {
  const W = INV_WAVES[n]; INV.wave = n; toast(W.msg); sfx('alert'); sfx('boss');
  let k = 0;
  for (const [type, count] of W.list) for (let i = 0; i < count; i++) {
    const x = W.from[0] + rr(-14, 14), z = W.from[1] + rr(-8, 8), e = new Enemy(type, new THREE.Vector3(x, groundAt(x, z, 400), z));
    e.invader = true; e.respawns = false; e.aggro = true; e.aware = 1; e.yaw = 0; e.tgtPos = () => reaverTarget(e); e.retarget = k++ * 3; INV.spawned.push(e);
    if (type === 'warlord') { COMBAT.boss = e; INV.boss = e; }
  }
}
function startInvasion() {
  if (INV.state !== 'off') return; INV.state = 'calm'; INV.t = 0;
}
function updateInvasion(dt) {
  if (INV.state === 'off' || INV.state === 'done') return; INV.t += dt;
  if (INV.state === 'calm') { if (INV.t > (FORCE.fastInvasion ? 0.5 : 9)) { INV.state = 'battle'; invSpawnWave(0); evacuate(); } return; }
  INV.killed = INV.spawned.filter((e) => e.dead).length;
  const alive = INV.spawned.filter((e) => !e.dead).length;
  if (!INV.gateBroken && INV.t > 75) breakGate();
  if (INV.wave < INV_WAVES.length - 1 && alive <= 2 && !INV.next) INV.next = INV.t + 5;
  if (INV.next && INV.t > INV.next) { INV.next = 0; invSpawnWave(INV.wave + 1); }
  if (INV.boss && !INV.boss.dead && INV.boss.aggro && !HOLM.active) COMBAT.boss = INV.boss;
  if (INV.wave === INV_WAVES.length - 1 && alive === 0) victory();
}
function evacuate() {
  const door = new THREE.Vector3(HALL.x + HALL.w / 2 + 1.5, 0, HALL.z);
  for (const n of NPCS) if (n.mode === 'wander' && !n.gone && n.alive) { n.fleeing = true; n.mode = 'stay'; n.place(V(door.x, door.z), Math.PI / 2); }
}
function victory() {
  INV.state = 'done'; FLAGS.INV_DONE = 1; COMBAT.boss = null; sfx('saga'); gainXP(400); FLAGS.SILVER = flag('SILVER') + 150; FLASK.max = 5; FLASK.n = 5;
  fade(2200, 'The last reaver falls. Valdrheim stands.', () => { for (const n of NPCS) if (n.fleeing) { n.fleeing = false; n.gone = false; n.mode = 'wander'; const q = pick(TOWN_POINTS.filter((p) => p.zone === n.zone || n.zone === 'city')).p; n.pos.set(q.x, groundAt(q.x, q.z, 99), q.z); n.visY = n.pos.y; } });
  setTimeout(() => toast('The Reaving of Valdrheim: complete. +400 XP, 150 silver, a fifth mead horn. Jarl Eirik wants a word.'), 2600);
}
function updateFleeing() { const door = HALL.x + HALL.w / 2 + 1.5; for (const n of NPCS) if (n.fleeing && !n.gone && Math.hypot(n.pos.x - door, n.pos.z - HALL.z) < 2.5) n.hide(); }
GRAPHS.Eirik.Entries.unshift({ Node: 'E_INV', Conditions: [C_('FlagBelow', 'INV_DONE', 1)] });
GRAPHS.Eirik.Nodes.push({ Id: 'E_INV', Speaker: 'NPC', Line: 'Reavers out of the Hrimfell, raven! Grimr Ironjaw\'s warband. Every blade to the north gate. My guards will stand with you. Talk later, if we live!', Next: '' });
function setupInvasion() {
  for (let i = 0; i < 12; i++) { const x = 60 + (i % 6) * 4.5 - (i < 6 ? 0 : 2), z = i < 6 ? -80 : -74; const p = new THREE.Vector3(x, groundAt(x, z, 99), z); new Guard(p, p); }
  for (const [x, z] of [[34, -24], [100, -30], [52, -60], [120, -62]]) { const p = new THREE.Vector3(x, groundAt(x, z, 99), z); new Guard(p, p); }
}
// ---------- HUD, quest panel, map ----------
const _updateHudInv = updateHud;
updateHud = function (dt) {
  _updateHudInv(dt);
  if (INV.state === 'calm' || INV.state === 'battle') {
    $('questTitle').textContent = 'The Reaving of Valdrheim';
    $('questText').textContent = INV.state === 'calm' ? 'Something stirs on the Hrimfell…' : `Drive the reavers out of Valdrheim (${INV.killed}/${INV.total})`;
    $('questHint').textContent = INV.state === 'calm' ? '' : `${GUARDS.filter((g) => !g.dead).length} guards stand with you · 2 Thor's Judgment · 1 Mead · 3 Dragon`;
  }
  $('fpFill').style.width = `${(SPELL.fp / SPELL.maxFp) * 100}%`; $('flaskN').textContent = `Mead ×${FLASK.n}`;
  if (IS_TOUCH) { $('tbDragon').textContent = MOUNT.on ? 'Land' : DRAGON2.state === 'landed' && DRAGON2.pos.distanceTo(player.pos) < 8 ? 'Mount' : 'Dragon'; }
};
const _questTargetInv = questTarget;
questTarget = function () {
  if (INV.state === 'battle') { let best = null, bd = 1e9; for (const e of INV.spawned) { if (e.dead) continue; const d = e.pos.distanceTo(player.pos); if (d < bd) { bd = d; best = e.pos; } } if (best) return best; }
  return _questTargetInv();
};
const _drawMinimapInv = drawMinimap;
drawMinimap = function () {
  _drawMinimapInv(); if (!GUARDS.length) return;
  const cv = $('minimap'), g = cv.getContext('2d'), S = cv.width, R = S / 2, zoom = 1.6 * (S / 180);
  g.save(); g.beginPath(); g.arc(R, R, R - 3, 0, TAU); g.clip(); g.translate(R, R); g.rotate(cam.yaw); g.scale(zoom, zoom);
  g.fillStyle = '#6cc4ff'; for (const q of GUARDS) { if (q.dead) continue; const dx = (q.pos.x - player.pos.x) / MAPIMG.scale, dz = (q.pos.z - player.pos.z) / MAPIMG.scale; if (Math.abs(dx) < 80 && Math.abs(dz) < 80) { g.beginPath(); g.arc(dx, dz, 1.6, 0, TAU); g.fill(); } }
  if (DRAGON2.state !== 'away' && !MOUNT.on) { const dx = (DRAGON2.pos.x - player.pos.x) / MAPIMG.scale, dz = (DRAGON2.pos.z - player.pos.z) / MAPIMG.scale; g.fillStyle = '#ffa030'; g.beginPath(); g.arc(dx, dz, 3, 0, TAU); g.fill(); }
  g.restore();
};
const _updateCombatHudInv = updateCombatHud;
updateCombatHud = function (dt) {
  _updateCombatHudInv(dt);
  if (souls()) { if (!SIEGE.on) $('comboHud').hidden = true; for (const e of ENEMIES) if (e.mark.classList.contains('wblue') || e.mark.classList.contains('wgold')) { e.mark.hidden = true; e.mark.classList.remove('wblue', 'wgold'); } if (IS_TOUCH) { $('tbSpecial').hidden = true; $('tbThrow').hidden = true; } }
};
// ---------- wiring ----------
const _updatePlayerInv = updatePlayer;
updatePlayer = function (dt) { if (MOUNT.on) { rideDragon(dt); return; } _updatePlayerInv(dt); };
const _updHeroInv = updateHeroCombat;
updateHeroCombat = function (dt) {
  _updHeroInv(dt); updateDestruct(dt); updateMagic(dt); updateDragon(dt); updateInvasion(dt); updateFleeing();
  for (const g of GUARDS) g.update(dt);
  RUNE_MAT.emissiveIntensity = 1.4 + 0.4 * Math.sin(COMBAT.now * 3) + RUNEGLOW.t * 3;
};
const _diveLandInv = diveLand;
diveLand = function () { _diveLandInv(); destructDamage(player.pos, 3.8, 60, 10); };
addEventListener('keydown', (e) => {
  if (!UI_STATE.started || e.repeat || UI_STATE.dialog) return;
  if (e.code === 'Digit1') drinkFlask(); else if (e.code === 'Digit2') castStorm(); else if (e.code === 'Digit3') summonDragon(); else if (e.code === 'KeyK') setStyle(souls() ? 'freeflow' : 'souls');
});
(function touchInv() {
  const tap = (id, fn) => $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
  tap('tbFlask', drinkFlask); tap('tbSpell', castStorm); tap('tbDragon', () => { if (MOUNT.on) dismount(); else if (DRAGON2.state === 'landed' && DRAGON2.pos.distanceTo(player.pos) < 8) mountDragon(); else summonDragon(); });
  for (const [id, k] of [['tbJump', 'up'], ['tbCrouch', 'down']]) { const b = $(id); b.addEventListener('pointerdown', () => { TOUCH_FLY[k] = MOUNT.on; }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => { TOUCH_FLY[k] = false; }); }
  for (const b of document.querySelectorAll('[data-style]')) b.addEventListener('click', (e) => { e.stopPropagation(); setStyle(b.dataset.style, true); });
  for (const b of document.querySelectorAll('[data-style]')) b.setAttribute('aria-pressed', b.dataset.style === STYLE.mode);
})();
const _startGameInv = startGame;
startGame = function () { const was = UI_STATE.started; _startGameInv(); if (!was) { startInvasion(); toast('Valdrheim at dusk. Horns sound from the mountains to the north…'); } };
// ---------- sounds for the new systems ----------
const _sfxInv = sfx;
sfx = function (name) {
  if (!AUD.ctx) return;
  if (name === 'cast') { tone(110, 1.2, 0.12, 'sawtooth', 2.2); noiseBurst(1.0, 0.12, 900, 'bandpass'); }
  else if (name === 'boom') { noiseBurst(1.6, 0.7, 180); tone(40, 1.8, 0.45, 'sine', 0.5); }
  else if (name === 'zap') { noiseBurst(0.25, 0.3, 5200, 'highpass'); tone(1600, 0.15, 0.05, 'square', 0.3); }
  else if (name === 'roar') { tone(70, 2.0, 0.3, 'sawtooth', 0.6); tone(140, 1.6, 0.15, 'square', 0.7, 0.1); noiseBurst(1.8, 0.25, 600); }
  else if (name === 'flap') noiseBurst(0.35, 0.22, 260);
  else if (name === 'drink') { for (let i = 0; i < 4; i++) setTimeout(() => noiseBurst(0.12, 0.08, 500, 'bandpass'), 380 + i * 140); }
  else if (name === 'woodHit') noiseBurst(0.12, 0.2, 900, 'bandpass');
  else if (name === 'stoneHit') { noiseBurst(0.1, 0.22, 2400, 'highpass'); tone(220, 0.08, 0.05, 'square'); }
  else if (name === 'woodBreak') { noiseBurst(0.5, 0.4, 700); for (let i = 0; i < 5; i++) setTimeout(() => noiseBurst(0.08, 0.2, 1400, 'bandpass'), i * 60); }
  else if (name === 'crumble') { noiseBurst(1.2, 0.5, 300); for (let i = 0; i < 8; i++) setTimeout(() => noiseBurst(0.1, 0.18, 1800, 'bandpass'), 80 + i * 90); }
  else _sfxInv(name);
};
setTimeout(() => { window.__game._x = () => ({ PHYS, INV, GUARDS, DRAGON2, SPELL, DESTRUCT, DEBRIS, FLASK, STYLE, MOUNT, CITY, SHRINES, FORCE, castStorm, summonDragon, mountDragon, dismount, drinkFlask, setStyle, breakGate, restAtShrine }); }, 0);
