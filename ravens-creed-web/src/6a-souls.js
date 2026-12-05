// ===== Souls-like combat (default style): committed, stamina-driven swings, sprint drains stamina, rolls with
// i-frames, backstabs, healing mead flasks (1), Raven Shrines as checkpoints (rest refills, respawns foes), a death
// screen and respawn at the last shrine. Free-flow brawling stays available as an option (K or the title screen) =====
const STYLE = { mode: 'souls' };
try { const m = localStorage.getItem('rc-style'); if (m === 'freeflow' || m === 'souls') STYLE.mode = m; } catch (e) { /* storage blocked */ }
const souls = () => STYLE.mode === 'souls';
function setStyle(m, quiet) { STYLE.mode = m; try { localStorage.setItem('rc-style', m); } catch (e) { /* ignore */ } applyStyle(); if (!quiet) toast(m === 'souls' ? 'Combat: Souls-like. Every swing commits; watch your stamina.' : 'Combat: free-flow brawler. Chain strikes and counters.'); for (const b of document.querySelectorAll('[data-style]')) b.setAttribute('aria-pressed', b.dataset.style === m); }
const ATK_BASE = {}; for (const k of ['slash1', 'slash2', 'slash3', 'heavy']) ATK_BASE[k] = { ...ATK[k] };
function applyStyle() {
  const s = souls();
  ATK.slash1.st = s ? 16 : ATK_BASE.slash1.st; ATK.slash2.st = s ? 16 : ATK_BASE.slash2.st; ATK.slash3.st = s ? 22 : ATK_BASE.slash3.st; ATK.heavy.st = s ? 32 : ATK_BASE.heavy.st;
  ATK.slash1.dur = s ? 0.62 : ATK_BASE.slash1.dur; ATK.slash2.dur = s ? 0.62 : ATK_BASE.slash2.dur; ATK.slash1.hit = s ? 0.27 : ATK_BASE.slash1.hit; ATK.slash2.hit = s ? 0.27 : ATK_BASE.slash2.hit;
  ATK.heavy.dur = s ? 1.15 : ATK_BASE.heavy.dur; ATK.heavy.hit = s ? 0.62 : ATK_BASE.heavy.hit; ATK.heavy.mult = s ? 3.1 : ATK_BASE.heavy.mult;
}
// ---------- flasks ----------
const FLASK = { n: 4, max: 4, drink: null };
ATK.drink = { dur: 1.15, hit: 9, range: 0, arc: 0, mult: 0, st: 0, lunge: 0 };
COMBAT_POSES.drink = (t, v) => { const k = smooth(0, 0.3, t) * (1 - smooth(0.9, 1.15, t)); v[C.sLX] = -1.6 * k; v[C.sLZ] = 0.5 * k; v[C.eLX] = -2.2 * k; v[C.hdX] = -0.35 * k; v[C.chX] = -0.1 * k; };
function drinkFlask() {
  if (!UI_STATE.started || COMBAT.dead || UI_STATE.dialog || COMBAT.atk || COMBAT.dash || FLASK.drink || MOUNT.on) return;
  if (FLASK.n <= 0) { floatText(player.pos.clone().add(_v.set(0, 2.2, 0)), 'The mead horn is empty', 'blk'); sfx('choice'); return; }
  FLASK.n--; FLASK.drink = { t: 0, healed: false }; COMBAT.faceYaw = player.yaw; COMBAT.atk = { name: 'drink', t: 0, hit: true }; player.ch.play('drink', 1.15); sfx('drink');
}
function updateFlask(dt) {
  const d = FLASK.drink; if (!d) return; d.t += dt;
  if (!d.healed && d.t > 0.55) { d.healed = true; const h = Math.round(COMBAT.maxHp * 0.55); COMBAT.hp = Math.min(COMBAT.maxHp, COMBAT.hp + h); floatText(player.pos.clone().add(_v.set(0, 2.2, 0)), `+${h}`, 'xp'); sparks(player.pos.clone().add(_v.set(0, 1.4, 0)), 12, [1, 0.8, 0.4]); }
  if (d.t > 1.15 || COMBAT.dead) FLASK.drink = null;
}
// ---------- shrines ----------
const SHRINES = [];
const SHRINE_SPOTS = [['Shrine of the Oath-Stone', 60, 16], ['Harbour Shrine', -118, 92], ['Cliff Town Shrine', -98, 10], ['Shrine of the West Wood', -196, -24]];
let RESPAWN = null;
function buildShrines() {
  const stoneM = MATS.stone || MAT.stone, flameM = new THREE.MeshBasicMaterial({ color: 0x9fd0ff, toneMapped: false });
  for (const [name, x, z] of SHRINE_SPOTS) {
    const g = groundAt(x, z, 99), grp = new THREE.Group(); grp.position.set(x, g, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.4, 8), stoneM); base.position.y = 0.2; grp.add(base);
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.8, 0.35), MATS.runes || stoneM); pillar.position.y = 1.3; grp.add(pillar);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 7), flameM); fl.position.y = 2.5; grp.add(fl);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: 0x8fc0ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glow.position.y = 2.5; glow.scale.setScalar(2.4); grp.add(glow);
    grp.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(grp); addCollider(x, z, 0.6, 0.6, 0, g, g + 2.2);
    const s = { name, pos: new THREE.Vector3(x, g, z), fl, glow, lit: false }; SHRINES.push(s);
    INTERACT.push({ id: 'shrine', shrine: s, pos: s.pos.clone().add(_v.set(0, 0, 1.2)), r: 2.6, label: `Rest at the ${name}` });
    TORCHES.push({ p: new THREE.Vector3(x, g + 2.5, z), interior: true });
  }
  RESPAWN = SHRINES[0];
}
function restAtShrine(s) {
  if (COMBAT.inFight) { toast('You cannot rest while foes are near.'); return; }
  RESPAWN = s; s.lit = true; COMBAT.hp = COMBAT.maxHp; COMBAT.st = COMBAT.maxSt; FLASK.n = FLASK.max; SPELL.fp = SPELL.maxFp;
  for (const e of ENEMIES) if (e.respawns && (e.dead || e.hp < e.maxHp) && e.pos.distanceTo(player.pos) > 25) { e.revive(); e.fly = null; }
  player.ch.play('bow', 1.6); sfx('rune'); fade(1200, `${s.name}. Your wounds close; the mead horn is full.`);
}
const _useThingSouls = useThing;
useThing = function (it) { if (it.id === 'shrine') { restAtShrine(it.shrine); return; } _useThingSouls(it); };
// ---------- death and respawn ----------
const _respawnSouls = respawn;
respawn = function () {
  $('death').classList.remove('souls');
  if (!souls() || !RESPAWN || HOLM.active) { _respawnSouls(); return; }
  COMBAT.dead = false; COMBAT.hp = COMBAT.maxHp; COMBAT.st = COMBAT.maxSt; FLASK.n = FLASK.max; $('death').hidden = true;
  if (holmgangRespawn()) return;
  window.__game.teleport(RESPAWN.pos.x + 1.5, RESPAWN.pos.z + 1.5); player.yaw = 0;
  for (const e of ENEMIES) if (e.respawns && !e.invader) { e.revive(); e.fly = null; } else if (!e.dead && !e.invader) { e.hp = e.maxHp; e.aggro = false; e.pos.copy(e.spawn); }
  toast(`You wake at the ${RESPAWN.name}.`);
};
const _heroHurtSouls = heroHurt;
heroHurt = function (dmg, fx, fz) {
  const wasDead = COMBAT.dead; if (MOUNT.on) return; _heroHurtSouls(souls() ? Math.round(dmg * 1.15) : dmg, fx, fz);
  if (!wasDead && COMBAT.dead && souls()) { $('death').classList.add('souls'); $('deathTitle').textContent = 'YOU FELL'; $('deathSub').textContent = 'The ravens circle. Rise at the last shrine…'; FLASK.drink = null; }
  else if (!wasDead && COMBAT.dead) { $('deathTitle').textContent = 'You fall in the mud'; $('deathSub').textContent = 'Rising again…'; }
};
// ---------- backstabs on any foe from behind ----------
function backstabTarget() {
  for (const e of ENEMIES) {
    if (e.dead || !e.active || e.T.boss || e.held || ['windup', 'down', 'executed', 'broken'].includes(e.state)) continue;
    const dx = player.pos.x - e.pos.x, dz = player.pos.z - e.pos.z, d = Math.hypot(dx, dz); if (d > 1.9 || Math.abs(e.pos.y - player.pos.y) > 1.2) continue;
    if (Math.abs(angDiff(e.yaw, Math.atan2(dx, dz))) > 2.3 && Math.abs(angDiff(player.yaw, Math.atan2(-dx, -dz))) < 0.9) return e;
  }
  return null;
}
TAKEDOWN_TEXT.backstab = 'Backstab';
// ---------- hooks ----------
const _attackSouls = attack;
attack = function (kind) {
  if (MOUNT.on || FLASK.drink) return;
  if (!souls()) return _attackSouls(kind);
  if (STANDOFF.on) return _attackSouls(kind);
  if (kind === 'light' && !COMBAT.atk && !COMBAT.dash && UI_STATE.started && !COMBAT.dead && !UI_STATE.dialog) {
    if (!player.onGround && player.air > 0.12 && !DIVE.on) { startDive(); return; }
    const b = backstabTarget(); if (b && b.aggro) { execute(b, 'backstab'); return; }
  }
  // souls: no free-flow leaps, counters or chained taps beyond one buffered swing
  return _attackFF(kind);
};
const _blockStartSouls = blockStart;
blockStart = function () { if (souls()) return _blockStartFF(); _blockStartSouls(); };
const _interactSouls = interact;
interact = function () { if (souls() && !UI_STATE.dialog && !PROMPT_TARGET && COMBAT.inFight) return; if (!UI_STATE.dialog && !PROMPT_TARGET && DRAGON2.state === 'landed' && !MOUNT.on && DRAGON2.pos.distanceTo(player.pos) < 8) { mountDragon(); return; } if (MOUNT.on && !UI_STATE.dialog) { dismount(); return; } _interactSouls(); };
const _combatMoveSouls = combatMove;
combatMove = function () {
  if (FLASK.drink) return { mul: 0.35 };
  const o = _combatMoveSouls(); if (o) return o;
  if (souls() && (KEYS.ShiftLeft || KEYS.ShiftRight || TOUCHIN.run) && COMBAT.st <= 1) return { mul: 0.45 };
  return null;
};
const _updHeroSouls = updateHeroCombat;
updateHeroCombat = function (dt) {
  _updHeroSouls(dt); updateFlask(dt);
  if (souls()) {
    const sprint = (KEYS.ShiftLeft || KEYS.ShiftRight || TOUCHIN.run) && Math.hypot(player.vel.x, player.vel.z) > 5 && player.onGround && !MOUNT.on;
    if (sprint) { COMBAT.st = Math.max(0, COMBAT.st - 9 * dt); COMBAT.lastSt = COMBAT.now - 0.2; }
    else if (!COMBAT.atk && !COMBAT.dash && !COMBAT.block && COMBAT.now - COMBAT.lastSt > 0.6) COMBAT.st = Math.max(0, COMBAT.st - 30 * dt * 0.25);
  }
  for (const s of SHRINES) { const k = 0.8 + 0.2 * Math.sin(COMBAT.now * 6 + s.pos.x); s.glow.scale.setScalar(2.4 * k * (RESPAWN === s ? 1.25 : 1)); s.fl.scale.y = k; }
};
applyStyle();
