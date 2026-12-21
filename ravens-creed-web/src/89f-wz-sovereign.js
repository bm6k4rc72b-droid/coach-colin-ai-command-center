// ===== The Pale Sovereign and the Ivory Court: an original hooded tyrant-king in white robes, white plate and gold, an iron
// mask with glowing eye slits, enthroned on the eastern ridge before a gold ring halo among the statues of his old court.
// Mission 6: answer his summons, survive his doom-bolts, and break the marble sentinels that ward him. Beating him unlocks
// his regalia as a sixth armour set. =====
WZ_KIND.sovereign = { team: 'foe', name: 'The Pale Sovereign', hp: 6500, sh: 2400, armor: 0.25, speed: 3.6, H: 2.6, look: 'sovereign', wpn: ['doombolt'], acc: 0.6, boss: true, sight: 140, xp: 3500, blood: [0.95, 0.85, 0.5] };
WZ_KIND.sentinel = { team: 'foe', name: 'Ivory Sentinel', hp: 300, sh: 0, armor: 0.4, speed: 5.4, H: 2.4, look: 'sentinel', wpn: ['glaive'], melee: true, sight: 90, xp: 200, blood: [0.9, 0.88, 0.8] };
WZ_LOOKS.sovereign = () => ({ style: 'sovereign', prim: 0xe8e4da, sec: 0x7e7e7a, under: 0x34343a, trim: 0xd8b050, cloth: 0xf2eee6, visor: 0xfff0c0, glow: 0xfff0c0, H: 2.6 });
WZ_LOOKS.sentinel = () => ({ style: 'bastion', prim: 0xe6e2da, sec: 0xd4d0c8, under: 0xbcb8b0, trim: 0xd8b050, cloth: 0xece8e0, visor: 0xffe0a0, glow: 0xffe0a0, H: 2.4 });
WZ_WPN.doombolt = { name: 'Sovereign Doom-Bolt', ai: true, kind: 'proj', proj: 'plasma', speed: 46, dmg: 14, rpm: 200, burst: 4, burstGap: 1.6, snd: 'vplasma', rgb: [3, 2.6, 1.4], size: 0.2, stretch: 2.5, range: 110, spread: 0.03 };
// without the Blender kit the regalia falls back to the Bastion primitives
for (const cat of ['helmet', 'chest', 'shoulder', 'arm', 'leg', 'back']) WZ_PARTS[cat].sovereign = WZ_PARTS[cat].bastion;

const WZ_IVORY = { built: false, mats: null, throne: null, seated: null, statues: [], T: null };
function wzIvoryMats() {
  if (WZ_IVORY.mats) return WZ_IVORY.mats;
  const marble = new THREE.MeshStandardMaterial({ color: 0xece8e0, roughness: 0.3, metalness: 0.02 });
  return (WZ_IVORY.mats = { m: marble, g: wzMat(0xd8b050, 0.28, 0.95), c: wzMat(0xf0ece2, 0.9, 0, { side: THREE.DoubleSide }), d: wzMat(0x16161a, 0.55, 0.4), banner: wzMat(0xf2eee6, 0.92, 0, { side: THREE.DoubleSide }), rug: wzMat(0x6a1418, 0.95, 0) });
}
// the court's stonework: marble floor, a colonnade open to the south, plinths, banners and braziers
function wzBuildIvory(b) {
  const S = WZ_SITES.ivory, y = S.h, Mt = wzIvoryMats();
  wzGeo(b, Mt.m, new THREE.CylinderGeometry(27, 27.6, 0.5, 56), S.x, y - 0.2, S.z);
  wzGeo(b, Mt.g, new THREE.TorusGeometry(27.1, 0.12, 6, 72), S.x, y + 0.06, S.z, 0, Math.PI / 2);
  wzGeo(b, Mt.rug, new THREE.BoxGeometry(3.6, 0.04, 34), S.x, y + 0.06, S.z + 4); for (const sx of [-1, 1]) wzGeo(b, Mt.g, new THREE.BoxGeometry(0.14, 0.05, 34), S.x + sx * 1.85, y + 0.065, S.z + 4);
  for (let k = 0; k < 14; k++) {
    const a = k / 14 * TAU; if (Math.abs(angDiff(a, Math.PI / 2)) < 0.3) continue; // the gap faces south, toward the war
    const x = S.x + Math.cos(a) * 24.5, z = S.z + Math.sin(a) * 24.5;
    wzGeo(b, Mt.m, new THREE.CylinderGeometry(0.85, 1.0, 10, 16), x, y + 5, z); wzGeo(b, Mt.m, new THREE.BoxGeometry(2.4, 0.5, 2.4), x, y + 0.25, z, a);
    wzGeo(b, Mt.g, new THREE.CylinderGeometry(1.25, 0.9, 0.7, 16), x, y + 10.3, z); wzGeo(b, Mt.m, new THREE.BoxGeometry(2.8, 0.5, 2.8), x, y + 10.9, z, a);
    wzCol(x, z, 1.1, 1.1, 0, y, y + 11);
  }
  const T = { x: S.x, z: S.z - 16 }; WZ_IVORY.T = T;
  // the dais the throne kit stands on, as colliders
  const q = WZ_THRONE_K; for (let k = 0; k < 3; k++) { const [w, d] = [[7, 6], [5.6, 4.8], [4.2, 3.6]][k]; wzCol(T.x, T.z + (-0.4 - k * 0.3) * q, w / 2 * q, d / 2 * q, 0, y - 1, y + (0.3 + k * 0.3) * q); }
  wzCol(T.x, T.z - 1.7 * q, 1.1 * q, 0.7 * q, 0, y, y + 4.4 * q);
  // tall white banners with gold hems behind the throne, braziers either side
  for (const sx of [-1, 1]) {
    for (const off of [4.5, 8]) { wzGeo(b, Mt.banner, new THREE.PlaneGeometry(2, 7.5), T.x + sx * off, y + 6, T.z - 4.2); wzGeo(b, Mt.g, new THREE.BoxGeometry(2.1, 0.18, 0.08), T.x + sx * off, y + 2.3, T.z - 4.18); wzGeo(b, Mt.g, new THREE.CylinderGeometry(0.06, 0.06, 2.5, 8), T.x + sx * off, y + 9.8, T.z - 4.2, 0, 0, Math.PI / 2); }
    const bx = T.x + sx * 4.8, bz = T.z + 3.2;
    wzGeo(b, Mt.m, new THREE.CylinderGeometry(0.35, 0.5, 1.6, 12), bx, y + 0.8, bz); wzGeo(b, Mt.g, new THREE.CylinderGeometry(0.75, 0.4, 0.5, 16), bx, y + 1.85, bz); wzCol(bx, bz, 0.6, 0.6, 0, y, y + 2);
    const [fx, fz] = wzP(bx, bz); WZ.fires.push({ p: new THREE.Vector3(fx, y + 2.3, fz), s: 0.9 });
  }
  // plinths for the statues lining the aisle
  for (const [dx, dz] of WZ_IVORY_STATUES) { wzGeo(b, Mt.m, new THREE.BoxGeometry(2, 1.2, 2), S.x + dx, y + 0.6, S.z + dz); wzGeo(b, Mt.g, new THREE.BoxGeometry(2.06, 0.12, 2.06), S.x + dx, y + 1.14, S.z + dz); wzCol(S.x + dx, S.z + dz, 1, 1, 0, y, y + 1.2); }
  WZ.sites.ivory = wzV(S.x, S.z, y); WZ.sites.ivoryThrone = wzV(T.x, T.z, y);
  wzIvoryDecor();
}
const WZ_THRONE_K = 0.82; // the throne kit is modelled in metres for a giant; scaled to the Sovereign
const WZ_IVORY_STATUES = [[-8, -5], [8, -5], [-10, 4], [10, 4], [-8, 13], [8, 13]];
const WZ_STATUE_LOOKS = ['legion', 'bastion', 'hunter', 'sovereign', 'aegis', 'crimson'];
function wzMarble(R) { const m = wzIvoryMats().m; R.root.traverse((o) => { if (o.isMesh) o.material = m; }); }
// the throne, the seated Sovereign and the statues: rebuilt when the Blender kit arrives so they wear the modelled pieces
function wzIvoryDecor() {
  const I = WZ_IVORY, S = WZ_SITES.ivory, y = S.h, T = I.T; if (!T) return;
  for (const o of [I.throne, I.seated && I.seated.root, ...I.statues.map((s) => s.R.root)]) if (o) scene.remove(o);
  const Mt = wzIvoryMats(), [tx, tz] = wzP(T.x, T.z), g = new THREE.Group(); g.position.set(tx, y, tz); g.scale.setScalar(WZ_THRONE_K); scene.add(g); I.throne = g;
  const list = WZK.geo && WZK.geo.ivory_throne;
  if (list) for (const { slot, g: geo } of list) { const m = new THREE.Mesh(geo, Mt[slot] || Mt.m); m.castShadow = m.receiveShadow = true; g.add(m); }
  else { // primitive stand-in until the kit loads
    for (let k = 0; k < 3; k++) { const [w, d] = [[7, 6], [5.6, 4.8], [4.2, 3.6]][k]; wm(g, new THREE.BoxGeometry(w, 0.3, d), Mt.m, 0, 0.15 + k * 0.3, -0.4 - k * 0.3); }
    wm(g, new THREE.BoxGeometry(1.9, 0.62, 1.35), Mt.m, 0, 1.21, -1.25); wm(g, new THREE.BoxGeometry(1.85, 2.9, 0.4), Mt.m, 0, 2.9, -1.95); wm(g, new THREE.TorusGeometry(2.05, 0.16, 10, 48), Mt.g, 0, 3.9, -2.25);
  }
  // the Sovereign, seated: thighs forward, hands on the armrests, head bowed a little
  const R = wzRig({ ...WZ_LOOKS.sovereign(), H: 2.9 }); R.root.position.set(tx, y + 1.42 - 0.95 * 2.9 / 1.86, tz - 1.08); scene.add(R.root); I.seated = R;
  for (const t of [R.tL, R.tR]) t.rotation.x = -1.5; for (const k of [R.kL, R.kR]) k.rotation.x = 1.5;
  R.sL.rotation.set(-0.3, 0, 0.42); R.sR.rotation.set(-0.3, 0, -0.42); R.eL.rotation.x = R.eR.rotation.x = -1.1; R.head.rotation.x = 0.1;
  R.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  // marble statues of the court's old champions, each in a different armour and pose, facing the aisle
  I.statues = WZ_IVORY_STATUES.map(([dx, dz], i) => {
    const st = WZ_STATUE_LOOKS[i], L = st === 'sovereign' ? WZ_LOOKS.sovereign() : { ...WZ_LOOKS[st](), style: st }, Rs = wzRig({ ...L, H: 2.3 }); wzMarble(Rs);
    const [sx, sz] = wzP(S.x + dx, S.z + dz); Rs.root.position.set(sx, y + 1.2, sz); Rs.root.rotation.y = dx < 0 ? Math.PI / 2 : -Math.PI / 2; scene.add(Rs.root);
    if (i % 3 === 0) { Rs.sL.rotation.x = -2.9; Rs.eL.rotation.x = -0.2; } else if (i % 3 === 1) { Rs.sR.rotation.x = -1.3; Rs.eR.rotation.x = -0.9; Rs.tL.rotation.x = -0.5; Rs.kL.rotation.x = 0.5; } else { Rs.sL.rotation.x = Rs.sR.rotation.x = -0.6; Rs.eL.rotation.x = Rs.eR.rotation.x = -1.2; Rs.head.rotation.x = 0.35; }
    return { R: Rs, pos: new THREE.Vector3(sx, y + 1.2, sz), alive: true };
  });
  I.built = true;
}
{ const _c = wzBuildCitadel; wzBuildCitadel = function (b) { _c(b); try { wzBuildIvory(b); } catch (e) { console.warn('ivory court', e); } }; }
{ const _a = wzKitApply; wzKitApply = function () { _a(); if (WZK.tex && WZ_IVORY.mats && !WZ_IVORY.mats.m.userData.pbr) wzKitPBR(WZ_IVORY.mats.m, 'conc', { map: false, ns: 0.25, arm: false }); if (WZK.geo && WZ_IVORY.built) wzIvoryDecor(); }; }

// the ward: while marble sentinels stand, nothing touches him
{ const _dmg = wzDamage; wzDamage = function (u, amt, info = {}) { if (u && u.kind === 'sovereign' && WZ.sovWard && !u.dead) { wzSoundAt('shieldHit', u.center(_ra), 0.8); if (u.shell) u.shellA = 1; if (info.from === 'player') wzHud.hit(false, true); return; } return _dmg(u, amt, info); }; }

// statues step down from their plinths as sentinels
function wzWakeStatues(n, m) {
  const I = WZ_IVORY; let woke = 0;
  for (const s of I.statues) { if (woke >= n) break; if (!s.alive) continue; s.alive = false; s.R.root.visible = false; woke++;
    wzBoom(s.pos.clone().setY(s.pos.y + 1), 1.6, [2.6, 2.4, 2]); const u = new WzUnit('sentinel', s.pos.clone().add(new THREE.Vector3(0, 0, 0)).setY(s.pos.y - 1.2), { yaw: 0 }); u.mi = WZ.mi; u.anchor.copy(WZ.sites.ivory); m.sentinels.push(u); }
  for (; woke < n; woke++) { const a = rand() * TAU, u = new WzUnit('sentinel', WZ.sites.ivory.clone().add(new THREE.Vector3(Math.cos(a) * 12, 0, Math.sin(a) * 12))); u.mi = WZ.mi; u.anchor.copy(WZ.sites.ivory); m.sentinels.push(u); }
}
function wzIvoryReset() {
  const I = WZ_IVORY; if (I.seated) I.seated.root.visible = true; for (const s of I.statues) { s.alive = true; s.R.root.visible = true; } WZ.sovWard = false;
}

WZ_MISSIONS.push({ id: 'sovereign', title: 'The Pale Sovereign', sub: 'A summons from the Ivory Court on the eastern ridge. Answer it, and end the king who waited out the war.',
  intro: [['MUNINN', 'A signal on the eastern ridge. Old, older than the Vharr. It is coming from the Ivory Court of Aurvangr.'], ['VARN', 'That court has been sealed for a thousand years. Something on that throne has been watching our war like a play.'], ['MUNINN', 'It is addressing you by name, Einherjar. It says: "Come and kneel."']],
  outro: [['MUNINN', 'The Sovereign is gone. The court is silent... and his regalia answers to you now.'], ['VARN', 'Two kings in one day. The Arc will sing about this, Einherjar.']],
  start(m) { m.ph = 'approach'; m.sentinels = []; wzIvoryReset(); WZ.allyAt = WZ.sites.ivory.clone().add(new THREE.Vector3(0, 0, 30)); WZ.foeAt = WZ.sites.ivory.clone();
    for (const k of ['sentinel', 'sentinel', 'vharr', 'vharr', 'skrel', 'skrel']) { const u = new WzUnit(k, WZ.sites.ivory.clone().add(new THREE.Vector3(rr(-12, 12), 0, rr(-8, 6)))); u.mi = WZ.mi; u.anchor.copy(WZ.sites.ivory); } },
  update(m, dt) {
    const C = WZ.sites.ivory;
    if (m.ph === 'approach' && player.pos.distanceTo(C) < 30) { m.ph = 'audience'; m.t = 6.5; WZ.allyAt = C.clone().add(new THREE.Vector3(0, 0, 14)); WZ.cine = 7;
      wzRadio([['SOVEREIGN', 'So. The Valkyries’ last coin finally walks into my court.'], ['SOVEREIGN', 'I watched the Hierarch drink my star. I let him. Now I will take it back, and you with it.'], ['MUNINN', 'He is rising. Einherjar, weapons up!']]); wzSound('roar', 1, 0.45); }
    if (m.ph === 'audience') { m.t -= dt; if (m.t <= 0) wzSovereignStart(m); }
    if (m.ph === 'boss') return wzSovereignUpdate(m, dt);
    return false; },
  obj(m) { if (m.ph === 'approach') return 'Answer the summons at the Ivory Court (east ridge)'; if (m.ph === 'audience') return 'The Sovereign speaks...'; if (WZ.sovWard) return `Shatter the marble sentinels (${m.sentinels.filter((u) => !u.dead).length} left)`; return 'Defeat the Pale Sovereign'; },
  marker(m) { if (m.ph !== 'boss') return WZ.sites.ivoryThrone.clone().setY(WZ.sites.ivoryThrone.y + 5); if (WZ.sovWard) { const s = m.sentinels.find((u) => !u.dead); if (s) return s.pos.clone().setY(s.pos.y + 3); } return m.boss ? m.boss.pos.clone().setY(m.boss.pos.y + 4) : null; },
  done(m) { WZ.sovWard = false; const P = WZ.prof; if (P.owned && P.owned.set && !P.owned.set.includes('sovereign')) { P.owned.set.push('sovereign'); wzSave(); } },
  reward: { xp: 3500, rc: 1200 } });

function wzSovereignStart(m) {
  m.ph = 'boss'; const I = WZ_IVORY; if (I.seated) I.seated.root.visible = false;
  const at = WZ.sites.ivoryThrone.clone().add(new THREE.Vector3(0, 0, 4.5)); wzBoom(at.clone().setY(at.y + 1.5), 3, [3, 2.6, 1.6]);
  const B = new WzUnit('sovereign', at, { yaw: 0 }); B.mi = WZ.mi; B.anchor.copy(WZ.sites.ivory); if (!B.shell && B.maxSh > 0) B.shell = wzShieldShell(B);
  m.boss = B; m.bph = 1; m.slamT = 7; m.barrageT = 3; m.ringT = 9; wzHud.boss(B); WZ.cine = Math.max(WZ.cine, 3);
}
function wzSovereignVolley(B, n, spreadA, dmg) {
  const W = WZ_WPN.doombolt;
  for (let k = 0; k < n; k++) setTimeout(() => { if (B.dead || !WZ.on) return; const o = new THREE.Vector3(B.pos.x, B.pos.y + B.H * 0.8, B.pos.z); const dir = new THREE.Vector3(player.pos.x, player.pos.y + 1, player.pos.z).sub(o).normalize();
    dir.x += rr(-spreadA, spreadA); dir.y += rr(-0.03, 0.08); dir.z += rr(-spreadA, spreadA); wzShootProj(o, dir.normalize(), { ...W, dmg, speed: 44 }, 'foe', B); wzSoundAt('vplasma', o, 0.6, 0.55); }, k * 120);
}
function wzSovereignUpdate(m, dt) {
  const B = m.boss; if (!B) return false;
  const alive = m.sentinels.filter((u) => !u.dead).length; WZ.sovWard = m.bph > 1 && alive > 0 && !B.dead; if (WZ.sovWard && B.shell) B.shellA = Math.max(B.shellA, 0.4);
  if (B.dead) { WZ.sovWard = false; wzHud.boss(null); if (!m.victory) { m.victory = true; wzAward('kingslayer'); WZ.cine = 6; for (const u of m.sentinels) if (!u.dead) wzDamage(u, 9999, { from: 'world', type: 'explosive' }); } return true; }
  const f = B.hp / B.maxHp;
  if (m.bph === 1 && f < 0.6) { m.bph = 2; wzWakeStatues(4, m); wzRadio([['SOVEREIGN', 'Rise, my champions. Your king has need of you.'], ['MUNINN', 'The statues are warding him! Break them and his guard drops.']]); wzSound('roar', 1, 0.5); }
  if (m.bph === 2 && f < 0.3) { m.bph = 3; wzWakeStatues(4, m); B.K = { ...B.K, speed: 5.2 }; wzRadio([['SOVEREIGN', 'I have outlived gods. I will outlive you.'], ['MUNINN', 'He is burning everything he has left. Keep moving!']]); wzSound('roar', 1, 0.42); }
  m.slamT -= dt; m.barrageT -= dt; m.ringT -= dt;
  const d = B.pos.distanceTo(player.pos);
  // the Decree: a gold shockwave when you get close
  if (m.slamT <= 0 && d < 10 && !WZ.dead) { m.slamT = m.bph === 3 ? 4 : 6.5; B.swing = 0.01; setTimeout(() => { if (B.dead) return; wzBoom(B.pos.clone().setY(B.pos.y + 0.5), 5, [3, 2.6, 1.4]); const pd = B.pos.distanceTo(player.pos); if (pd < 10 && player.onGround) { wzHurt(50 * (1 - pd / 11), 'explosive', B.pos, B); player.vy = 9; } }, 450); }
  // doom-bolt barrages, wider and faster as he weakens
  if (m.barrageT <= 0 && !WZ.dead && d < 90) { m.barrageT = m.bph === 3 ? 2.6 : 4.5; wzSovereignVolley(B, m.bph === 3 ? 10 : m.bph === 2 ? 8 : 6, m.bph === 3 ? 0.14 : 0.09, 15); }
  // Judgement: a ring of bolts in every direction (from phase 2)
  if (m.bph > 1 && m.ringT <= 0 && !WZ.dead) { m.ringT = m.bph === 3 ? 6 : 9; const W = WZ_WPN.doombolt, o = new THREE.Vector3(B.pos.x, B.pos.y + 1.4, B.pos.z);
    for (let k = 0; k < 18; k++) { const a = k / 18 * TAU; wzShootProj(o.clone(), new THREE.Vector3(Math.cos(a), 0.02, Math.sin(a)), { ...W, dmg: 12, speed: 26 }, 'foe', B); } wzSoundAt('vplasma', o, 1, 0.4); wzBoom(o, 1.4, [3, 2.6, 1.4]); }
  return false;
}
{ const _sm = wzStartMission; wzStartMission = function (i, replay = false) { if (WZ_MISSIONS[i] && WZ_MISSIONS[i].id === 'sovereign') wzIvoryReset(); WZ.sovWard = false; return _sm(i, replay); }; }
setTimeout(() => { if (window.__game && window.__game._wz) { const _w = window.__game._wz; window.__game._wz = () => ({ ..._w(), WZ_IVORY, wzSovereignStart }); } }, 0);
WZ_VOICE.SOVEREIGN = { col: '#f4e6b8', pitch: 0.5, rate: 0.85 }; WZ_NAMES.SOVEREIGN = 'The Pale Sovereign';

// ---------------------------------------------------------------- straight in from the title screen
// "Fight the Pale Sovereign" starts the game, drops you at the Ivory Court's steps and starts mission 6 at once. The whole
// Arc campaign is open from the start (pick any mission in the War Room, Tab), and the Sovereign's regalia is yours to wear.
function wzJumpToSovereign() {
  const go = () => {
    const at = wzSite('ivory').add(new THREE.Vector3(0, 0.3, 36)); WZ.checkpoint = at.clone(); WZ.staging = 'sovereign';
    if (typeof MOUNT !== 'undefined' && MOUNT.on && window.__game._x) try { window.__game._x().dismount(); } catch (e) { /* on foot already */ }
    window.__game.teleport(at.x, at.z, at.y + 0.05); cam.yaw = 0; // facing north, up the aisle to the throne
    // nothing starts yet: clear stray patrols, then open the Armory so armour and weapons come first
    let n = 0; const wait = setInterval(() => { if (++n > 100) return clearInterval(wait); if (!WZ.on) return; clearInterval(wait); WZ.ff = null;
      for (const u of WZ.foes.slice()) if (u.mi == null && u.pos.distanceTo(at) < 160) u.remove();
      wzOpenUI('armour'); WZ.stagingOpen = true; }, 100);
  };
  if (!UI_STATE.started) { startGame(); setTimeout(go, 50); } else go();
}
function wzSovereignGo() { WZ.staging = null; WZ.stagingOpen = false; wzCloseUI(); wzStartMission(WZ_MISSIONS.findIndex((M) => M.id === 'sovereign'), true); }
// while staging, the Armory carries a banner and its close button becomes "Start the fight"
{ const _r = wzRenderUI; wzRenderUI = function () { _r(); if (!WZ.staging) return; const ui = wzHud.ui, pane = ui && ui.querySelector('.pane'); if (!pane) return;
  if (!pane.querySelector('.sovstage')) { const d = document.createElement('div'); d.className = 'sovstage'; d.innerHTML = '<b>♛ The Pale Sovereign awaits.</b> Choose your armour (Armour tab) and your guns (Weapons tab). Nothing will attack until you press <b>Start the fight</b>.'; const head = pane.querySelector('.head'); head ? head.insertAdjacentElement('afterend', d) : pane.prepend(d); }
  const c = ui.querySelector('.foot [data-close]'); if (c) { c.textContent = '▶ Start the fight'; c.classList.add('sovgo'); } const sp = ui.querySelector('.foot span'); if (sp) sp.textContent = 'Closing the Armory also starts the fight'; }; }
{ const _c = wzUIClick; wzUIClick = function (d) { if (WZ.staging && d && d.close) return wzSovereignGo(); return _c(d); }; }
// the arrival auto-start never fires over the staging; picking a mission in the War Room ends it
{ const _sm2 = wzStartMission; wzStartMission = function (i, replay = false) { if (WZ.staging && !replay) return; WZ.staging = null; return _sm2(i, replay); }; }
{ const st = document.createElement('style'); st.textContent = '#wzUI .sovstage { margin: 8px 0 10px; padding: 10px 14px; border: 1px solid rgba(255, 226, 150, 0.7); border-radius: 8px; background: rgba(216, 176, 80, 0.14); color: #fff3d0; font-size: 14px; line-height: 1.4; } #wzUI .foot .sovgo { background: linear-gradient(180deg, #f4dc9a, #c8963a) !important; color: #1a1406 !important; font-weight: 700; border-color: #ffe7a8 !important; box-shadow: 0 0 16px rgba(216, 176, 80, 0.6); }'; document.head.appendChild(st); }

// closing the Armory any other way (Esc, B) also starts the fight
WZ_SUBS.push(() => { if (WZ.staging && WZ.stagingOpen && !WZ.ui) wzSovereignGo(); });
// a ceasefire as every mission begins: foes hold their fire and nothing hurts you for the first seconds
WZ.grace = 0;
{ const _sm3 = wzStartMission; wzStartMission = function (i, replay = false) { const r = _sm3(i, replay); if (WZ.m) WZ.grace = WZ_MISSIONS[i] && WZ_MISSIONS[i].id === 'sovereign' ? 12 : 8; return r; }; }
{ const _h = wzHurt; wzHurt = function (...a) { if (WZ.grace > 0) return; return _h(...a); }; }
WZ_SUBS.push((dt) => { if (WZ.grace <= 0) return; WZ.grace -= dt; for (const u of WZ.foes) if (!u.dead) { u.fireT = Math.max(u.fireT, 0.6); u.burst = 0; } });
(function sovereignTitleButton() {
  const st = document.createElement('style'); st.textContent = '#titleSov { margin: 0; font-family: var(--f-display); letter-spacing: 0.1em; font-size: 14px; padding: 9px 22px; border-radius: 999px; border: 1px solid rgba(255, 226, 150, 0.85); background: linear-gradient(180deg, rgba(255, 244, 214, 0.22), rgba(216, 176, 80, 0.18)); color: #fff6dc; cursor: pointer; box-shadow: 0 0 18px rgba(216, 176, 80, 0.35); } #titleSov:hover { background: rgba(255, 236, 180, 0.3); }';
  document.head.appendChild(st);
  const b = document.createElement('button'); b.id = 'titleSov'; b.hidden = true; b.textContent = '♛ Fight the Pale Sovereign';
  b.addEventListener('click', (e) => { e.stopPropagation(); wzJumpToSovereign(); });
  const sub = document.querySelector('#title .sub'), anchor = document.getElementById('titleForge') || document.getElementById('startBtn');
  if (sub) { const w = document.createElement('div'); w.style.cssText = 'text-align:center;margin:10px 0 4px'; w.appendChild(b); sub.insertAdjacentElement('afterend', w); } else if (anchor) anchor.insertAdjacentElement('afterend', b); // at the top of the title card, where it is seen
  setInterval(() => { const s = document.getElementById('startBtn'); b.hidden = !s || s.hidden || UI_STATE.started; }, 300);
})();
// every mission is open in the War Room from the start, and the regalia is owned
{ const _load = wzLoad; wzLoad = function () { const p = _load(); p.ffUnlocked = true; if (p.owned && p.owned.set && !p.owned.set.includes('sovereign')) p.owned.set.push('sovereign'); return p; }; }
