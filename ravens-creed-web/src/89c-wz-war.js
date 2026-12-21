// ===== The war: radio and story, the mission director, dropships, the mortar line, the Hierarch, Firefight, and the
// battle that rages on the horizon whether or not you are in it. =====
const WZ_VOICE = { MUNINN: { col: '#7fe3ff', pitch: 1.35, rate: 1.05 }, VARN: { col: '#ffd27a', pitch: 0.95, rate: 1.0 }, OSTROW: { col: '#a8e07a', pitch: 0.75, rate: 1.05 }, VANE: { col: '#8ab0ff', pitch: 0.55, rate: 0.92 }, ROOK: { col: '#ff9a7a', pitch: 1.1, rate: 1.0 }, KESTREL: { col: '#c0d8ff', pitch: 1.2, rate: 1.1 }, HEL: { col: '#e0b0ff', pitch: 1.15, rate: 1.0 }, HIERARCH: { col: '#ff6af0', pitch: 0.4, rate: 0.85 }, Legion: { col: '#a8c890', pitch: 0.9, rate: 1.1 } };
const WZ_NAMES = { MUNINN: 'MUNINN (your helmet AI)', VARN: 'Commander Astrid Varn', OSTROW: 'Sgt. Kade Ostrow', VANE: 'Brother-Captain Aldric Vane', ROOK: 'Saxa Rook, Hunter', KESTREL: 'Kestrel, dropship pilot', HEL: 'Lt. Mara Hel', HIERARCH: 'Hierarch Zhal-Varok', Legion: 'Legion' };
function wzRadio(lines, opts = {}) { for (const l of lines) WZ.radio.push({ who: l[0], text: l[1], dur: l[2] || 1.6 + l[1].length * 0.055, prio: opts.prio ?? 1 }); }
function wzRadioBark(text, who, side) { if (WZ.radio.length > 2) return; const key = Object.keys(WZ_NAMES).find((k) => who && who.includes(k === 'OSTROW' ? 'Ostrow' : k === 'VANE' ? 'Vane' : k === 'ROOK' ? 'Rook' : k === 'HEL' ? 'Hel' : '§')) || 'Legion'; WZ.radio.push({ who: key, text, dur: 1.4 + text.length * 0.05, prio: 0 }); }
function wzRadioUpdate(dt) {
  if (WZ.radioCur) { WZ.radioT -= dt; if (WZ.radioT > 0) return; WZ.radioCur = null; wzHud.radio(null); }
  const n = WZ.radio.shift(); if (!n) return; WZ.radioCur = n; WZ.radioT = n.dur; wzHud.radio(n); wzSound('radio', 0.35);
  if (WZ.prof && WZ.prof.voice && 'speechSynthesis' in window && !AUD.muted) { try { const u = new SpeechSynthesisUtterance(n.text), V = WZ_VOICE[n.who] || WZ_VOICE.Legion; u.pitch = V.pitch; u.rate = V.rate; u.volume = 0.8; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { /* no voices */ } }
}
// ---------------------------------------------------------------- dropships
function wzShipModel(team) {
  const g = wgp();
  if (team === 'foe') { const hull = wzMat(0x4a3260, 0.3, 0.6), glow = wzMat(0xe040ff, 0, 0, { basic: true }); wm(g, G_SPH(), hull, 0, 0, 0, 2.6, 1.6, 6.4); wm(g, G_SPH(), hull, 0, 0.6, -3.6, 1.4, 1, 2.6); for (const s of [-1, 1]) { wm(g, G_SPH(), hull, s * 3.2, -0.2, 0.6, 1.2, 0.8, 4.2, 0, 0, s * 0.3); wm(g, G_SPH(), glow, s * 3.4, -0.6, -2.8, 0.5, 0.3, 0.6); } wm(g, G_BOX(), glow, 0, -1.5, 0.8, 1.6, 0.06, 3.4); }
  else { const hull = wzMat(0x6a7064, 0.5, 0.5), dark = wzMat(0x2a2e32, 0.6, 0.5), glow = wzMat(0x60c0ff, 0, 0, { basic: true }); wm(g, G_BOX(), hull, 0, 0, 0, 3.4, 2.6, 9); wm(g, G_BOX(), hull, 0, 0.4, 5.6, 2.4, 1.8, 2.6, 0.2); wm(g, G_BOX(), dark, 0, 0.9, 6.2, 2, 0.6, 1.2, 0.35); wm(g, G_BOX(), hull, 0, 0.6, -5.8, 1.2, 1.2, 4, -0.1); wm(g, G_BOX(), hull, 0, 2.2, -7.2, 0.3, 2.4, 1.6); for (const s of [-1, 1]) { wm(g, G_BOX(), hull, s * 3.4, 0.2, -0.5, 3.4, 0.4, 2.6); wm(g, G_CYL(), dark, s * 4.8, 0.2, -0.5, 0.8, 2.4, 0.8, Math.PI / 2); wm(g, G_CYL(), glow, s * 4.8, 0.2, -1.75, 0.6, 0.05, 0.6, Math.PI / 2); } }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(g); return g;
}
function wzDropship(team, to, squad, o = {}) {
  const a = o.from ?? (team === 'foe' ? rr(-0.6, 0.6) - Math.PI / 2 : Math.PI / 2 + rr(-0.5, 0.5)), from = new THREE.Vector3(to.x + Math.cos(a) * 280, to.y + 110, to.z + Math.sin(a) * 280);
  const S = { g: wzShipModel(team), team, from, to: to.clone().setY(to.y + (o.land ? 2.2 : team === 'foe' ? 6.5 : 4.5)), squad: squad.slice(), t: 0, ph: 'in', dur: o.dur || 9, hold: o.hold || 2.6, mi: WZ.mi, land: o.land, onLand: o.onLand, sndT: 0, tag: o.tag };
  S.g.position.copy(from); WZ.ships2 = WZ.ships2 || []; WZ.ships2.push(S); return S;
}
function wzShipsUpdate(dt) {
  if (!WZ.ships2) return;
  for (const S of WZ.ships2) {
    S.t += dt; const g = S.g;
    if (S.ph === 'in') { const k = Math.min(1, S.t / S.dur), e = 1 - Math.pow(1 - k, 3); g.position.lerpVectors(S.from, S.to, e); g.position.y += Math.sin(k * Math.PI) * 18 * (1 - k); _ra.copy(S.to).sub(S.from); g.rotation.y = Math.atan2(_ra.x, _ra.z); g.rotation.x = (1 - k) * 0.15; if (k >= 1) { S.ph = 'hold'; S.t = 0; } }
    else if (S.ph === 'hold') { g.position.y = S.to.y + Math.sin(WZ.t * 2) * 0.25; g.rotation.x *= 0.9;
      if (S.squad.length && S.t > 0.5) { const kind = S.squad.shift(); const off = new THREE.Vector3(rr(-2, 2), 0, rr(-2, 2)); const u = new WzUnit(kind, g.position.clone().add(off).setY(g.position.y - 1.5), { yaw: g.rotation.y }); u.pos.y = g.position.y - 1.5; u.mi = S.mi; u.tag = S.tag; u.anchor.copy(S.team === 'foe' ? (WZ.foeAt || S.to) : (WZ.allyAt || S.to)); S.t = 0.15; if (S.onUnit) S.onUnit(u); }
      if (!S.squad.length && S.t > S.hold) { S.ph = 'out'; S.t = 0; if (S.onLand) { S.onLand(S); S.onLand = null; } } }
    else { const k = S.t / 7; g.position.y += dt * (6 + k * 30); g.position.x += Math.sin(g.rotation.y) * dt * (10 + k * 60); g.position.z += Math.cos(g.rotation.y) * dt * (10 + k * 60); g.rotation.x = -0.25 * Math.min(1, k * 3); if (S.t > 8) { scene.remove(g); S.dead = true; } }
    S.sndT -= dt; if (S.sndT <= 0) { S.sndT = 0.8; if (g.position.distanceTo(camera.position) < 150) wzSoundAt('jet', g.position, 0.9, 0.6); wzEmit('add', _ra.copy(g.position).add(_rb.set(0, -1.5, 0)), _rb.set(0, -4, 0), 0.4, 1.2, S.team === 'foe' ? [2, 0.5, 2.4] : [0.8, 1.6, 3]); }
  }
  WZ.ships2 = WZ.ships2.filter((s) => !s.dead);
}
const WZ_SQUADS = { thralls: ['skrel', 'skrel', 'skrel', 'skrel', 'vharr'], warriors: ['vharr', 'vharr', 'skrel', 'skrel'], zealots: ['zealot', 'zealot', 'vharr'], ravager: ['gorrak', 'skrel', 'skrel'], heavy: ['gorrak', 'vharr', 'vharr', 'zealot'] };
function wzSite(k, dy = 0) { const s = WZ_SITES[k]; const [x, z] = wzP(s.x, s.z); return new THREE.Vector3(x, s.h + dy, z); }
function wzL(lx, lz) { const [x, z] = wzP(lx, lz); return new THREE.Vector3(x, wzGround(lx, lz), z); }
function wzKyth(n, at, mi) { for (let i = 0; i < n; i++) { const a = rand() * TAU, u = new WzUnit('kyth', new THREE.Vector3(at.x + Math.cos(a) * 60, at.y + 10, at.z + Math.sin(a) * 60)); u.mi = mi; u.anchor.copy(at); } }
function wzMissionFoes() { return WZ.foes.filter((u) => !u.dead && u.mi === WZ.mi); }
// ---------------------------------------------------------------- the five missions
const WZ_MISSIONS = [
  { id: 'gate', title: 'Hold the Gate', sub: 'Firebase Gjallar is under assault. Repel the Vharr landers with your squad.',
    intro: [['MUNINN', 'Neural link established. Good morning, Einherjar. You fell in Valdrheim, and the Valkyries chose you for one more war.'], ['VARN', 'This is Commander Astrid Varn, Firebase Gjallar. Welcome to the Arc of Aurvangr: a world built in a ring around a dying star.'], ['VARN', 'The Vharr Dominion is draining that star to feed their fleet. If it dies, the Arc falls, and every gate between the realms goes dark. Valdrheim too.'], ['OSTROW', 'Landers inbound, north wire! Skrel thralls and a Vharr pack. Einherjar, on me. Hold the gate!']],
    outro: [['VARN', 'Gjallar holds. Good work. They hit us because they are blind without the Relay Spire... and they took it at dawn.'], ['MUNINN', 'The Spire is an Elder Warden machine. Retake it and I can see the whole battlefield.']],
    start(m) { m.waves = 0; m.next = 3; m.need = 4; WZ.allyAt = wzL(0, 208); WZ.foeAt = wzSite('base'); WZ.checkpoint = WZ.spawn; },
    update(m, dt) { m.next -= dt; const alive = wzMissionFoes().length; if (m.waves < m.need && (alive < 4 || m.next < -25) && m.next <= 0) { m.waves++; const sq = m.waves === m.need ? ['ravager', 'warriors'] : m.waves === 1 ? ['thralls', 'thralls'] : ['thralls', 'warriors']; sq.forEach((k, i) => wzDropship('foe', wzL((i ? 1 : -1) * rr(14, 30), rr(150, 175)), WZ_SQUADS[k])); m.next = 12; if (m.waves === m.need) wzRadio([['OSTROW', 'Big one on the last lander! Ravager! Focus fire!']]); }
      return m.waves >= m.need && alive === 0 && !(WZ.ships2 || []).some((s) => s.team === 'foe' && s.mi === WZ.mi && s.squad.length); },
    obj(m) { return m.waves < m.need ? `Repel the assault: wave ${Math.max(1, m.waves)} of ${m.need}` : `Clear the last of the attackers (${wzMissionFoes().length} left)`; }, marker() { return wzSite('base', 2); }, reward: { xp: 900, rc: 250 } },
  { id: 'relay', title: 'Echoes on the Wire', sub: 'Retake the Relay Spire in no-man’s-land and hold it while MUNINN uplinks.',
    intro: [['OSTROW', 'Squad, push north to the Spire. Stay in cover and stay alive.'], ['ROOK', 'I will take the high ground. Mind your heads, Legion.']],
    outro: [['MUNINN', 'Uplink live. I am inside the Warden network... Three plasma mortars dug in on the ridges. They have been shelling Gjallar all morning.'], ['VARN', 'Then shut them down. Breaching charges are on your belt, Einherjar.'], ['VANE', 'The Bastion Chapter will draw their fire. Strike while their eyes are on us.']],
    start(m) { m.ph = 'clear'; m.cap = 0; m.waves = 0; WZ.allyAt = wzSite('relay').add(new THREE.Vector3(0, 0, 30)); WZ.foeAt = wzSite('relay'); for (const k of ['skrel', 'skrel', 'skrel', 'skrel', 'vharr', 'vharr', 'zealot', 'skrel']) { const u = new WzUnit(k, wzL(rr(-14, 14), -6 + rr(-14, 14))); u.mi = WZ.mi; u.anchor.copy(WZ.foeAt); } },
    update(m, dt) { const R = wzSite('relay'), near = player.pos.distanceTo(_ra.set(R.x, player.pos.y, R.z)) < 12 && player.pos.y > R.y - 0.6, foesNear = WZ.foes.filter((u) => !u.dead && u.pos.distanceTo(R) < 15).length;
      if (m.ph === 'clear' && wzMissionFoes().filter((u) => u.pos.distanceTo(R) < 30).length <= 1) { m.ph = 'hold'; WZ.allyAt = R.clone(); wzRadio([['MUNINN', 'Spire is clear. Stand on the platform and I will start the uplink. They will not like it.']]); }
      if (m.ph === 'hold') { if (near && !foesNear) m.cap = Math.min(1, m.cap + dt / 28); m.contested = near && foesNear > 0;
        if (m.cap > 0.25 && m.waves === 0 || m.cap > 0.6 && m.waves === 1) { m.waves++; wzDropship('foe', wzL(rr(-30, 30), -45), WZ_SQUADS[m.waves === 1 ? 'warriors' : 'zealots']); wzRadio([['MUNINN', m.waves === 1 ? 'Counter-attack from the north. Hold the Spire!' : 'Zealots! Energy blades. Do not let them close.']]); } }
      if (WZ.relay) WZ.relay.cap = m.cap;
      return m.cap >= 1; },
    obj(m) { return m.ph === 'clear' ? 'Retake the Relay Spire: clear the defenders' : m.contested ? `Uplink contested! Clear the platform (${Math.round(m.cap * 100)}%)` : `Hold the Spire platform: uplink ${Math.round(m.cap * 100)}%`; }, marker() { return wzSite('relay', 2); },
    done() { WZ.relay.owner = 'ally'; WZ.checkpoint = wzSite('relay').add(new THREE.Vector3(0, 0.3, 16)); }, reward: { xp: 1200, rc: 350 } },
  { id: 'mortars', title: 'Break the Mortar Line', sub: 'Plant breaching charges on the three Vharr plasma mortars.',
    intro: [['OSTROW', 'Three batteries: west ridge, east ridge, and the deep one by the citadel road. Pick your order.']],
    outro: [['VARN', 'The mortar line is silent... Wait. A distress beacon, east ridge. Squad Hel went down in the first assault. They are alive.'], ['ROOK', 'I have hunted Vharr for twelve winters. They will be stripping that wreck for prisoners. Let us spoil their day.']],
    start(m) { m.left = 3; WZ.allyAt = null; for (const k of ['batA', 'batB', 'batC']) { const S = WZ.sites[k]; if (!S.alive) { m.left--; continue; } for (const t of ['skrel', 'skrel', 'vharr', k === 'batC' ? 'zealot' : 'skrel']) { const u = new WzUnit(t, S.pos.clone().add(new THREE.Vector3(rr(-8, 8), 0, rr(-8, 8)))); u.mi = WZ.mi; u.anchor.copy(S.pos); } } },
    update(m, dt) { m.left = ['batA', 'batB', 'batC'].filter((k) => WZ.sites[k].alive).length; return m.left === 0; },
    obj(m) { return `Destroy the plasma mortars: ${3 - m.left} of 3 down`; }, marker() { let best = null, bd = 1e9; for (const k of ['batA', 'batB', 'batC']) { const S = WZ.sites[k]; if (!S.alive) continue; const d = S.pos.distanceTo(player.pos); if (d < bd) { bd = d; best = S.pos; } } return best; },
    done() { WZ.checkpoint = wzSite('relay').add(new THREE.Vector3(0, 0.3, 16)); }, reward: { xp: 1500, rc: 450 } },
  { id: 'hel', title: 'Squad Hel', sub: 'Reach the downed dropship on the east ridge and hold until the evac ship lands.',
    intro: [['HEL', 'This is Lieutenant Mara Hel. Three of us left. Vharr on all sides. Anyone hearing this, we could use a miracle.'], ['OSTROW', 'Hold on, Hel. The Einherjar is inbound.']],
    outro: [['HEL', 'Owe you one, Einherjar. The Hierarch is in the citadel to the north. He is the one holding the siphon open.'], ['VARN', 'This is it. Every soldier we have is moving on the citadel. End him, and the star breathes again.']],
    start(m) { m.ph = 'reach'; m.t = 0; m.waves = 0; const C = WZ.sites.crash; WZ.allyAt = C.clone(); WZ.foeAt = C.clone();
      if (!m.helSpawned) { m.helSpawned = true; new WzUnit('marine', C.clone().add(new THREE.Vector3(2, 0, 4)), { hero: 'HEL', name: 'Lt. Mara Hel', look: { style: 'legion', prim: 0x6a3a6a, sec: 0x2a2a30, visor: 0xc0a0ff, attach: 'plume' } }); for (let i = 0; i < 2; i++) new WzUnit('marine', C.clone().add(new THREE.Vector3(-3 + i * 2, 0, 6))); }
      for (const k of ['skrel', 'skrel', 'skrel', 'vharr', 'vharr', 'skrel']) { const a = rand() * TAU, u = new WzUnit(k, C.clone().add(new THREE.Vector3(Math.cos(a) * 22, 0, Math.sin(a) * 22))); u.mi = WZ.mi; u.anchor.copy(C); } },
    update(m, dt) { const C = WZ.sites.crash;
      if (m.ph === 'reach' && player.pos.distanceTo(C) < 26) { m.ph = 'defend'; m.t = 70; wzRadio([['KESTREL', 'Kestrel inbound. Seventy seconds out! Keep that landing zone clear!']]); }
      if (m.ph === 'defend') { m.t -= dt; const due = Math.floor((70 - m.t) / 16); if (due > m.waves && m.waves < 4) { m.waves++; if (m.waves === 2) { wzKyth(5, C, WZ.mi); wzRadio([['ROOK', 'Swarmers in the air! Kyth! Shoot them down!']]); } else wzDropship('foe', C.clone().add(new THREE.Vector3(rr(-25, 25), 0, rr(-30, -18))), WZ_SQUADS[m.waves === 4 ? 'heavy' : 'warriors']); }
        if (m.t <= 8 && !m.evac) { m.evac = wzDropship('ally', C.clone().add(new THREE.Vector3(-14, 0, 14)), [], { land: true, dur: 8, hold: 5, from: Math.PI / 2, onLand: () => { m.landed = true; } }); }
        if (m.t <= 0 && m.landed) return true; }
      return false; },
    obj(m) { return m.ph === 'reach' ? 'Reach the crash site on the east ridge' : m.t > 0 ? `Defend Squad Hel until evac: ${Math.ceil(m.t)}s` : 'Evac landing... hold on!'; }, marker() { return WZ.sites.crash.clone().setY(WZ.sites.crash.y + 3); },
    done() { WZ.checkpoint = WZ.sites.crash.clone().add(new THREE.Vector3(-10, 0.3, 12)); }, reward: { xp: 1800, rc: 550 } },
  { id: 'hierarch', title: 'The Hierarch Falls', sub: 'Breach the citadel, break the shield pylons, and end Hierarch Zhal-Varok.',
    intro: [['VANE', 'Bastion Chapter, form on me. When the Einherjar reaches the gate, we breach.'], ['MUNINN', 'The citadel’s hard-light gate is fed from inside. The brothers’ charges will crack it.']],
    outro: [['MUNINN', 'The siphon is collapsing... The star is breathing. The Arc holds. Every gate holds.'], ['VARN', 'All units, this is Varn. We won the day. The war goes on, but today the ring is ours. Einherjar... thank you.']],
    start(m) { m.ph = 'approach'; m.t = 0; WZ.allyAt = WZ.gateWall.pos.clone().add(new THREE.Vector3(0, 0, 22)); WZ.foeAt = WZ.sites.citadel.clone();
      for (const k of ['vharr', 'vharr', 'skrel', 'skrel', 'skrel', 'zealot']) { const u = new WzUnit(k, WZ.gateWall.pos.clone().add(new THREE.Vector3(rr(-20, 20), 0, rr(8, 24)))); u.mi = WZ.mi; u.anchor.copy(WZ.gateWall.pos).add(new THREE.Vector3(0, 0, 12)); } },
    update(m, dt) {
      const G = WZ.gateWall, C = WZ.sites.citadel;
      if (m.ph === 'approach' && player.pos.distanceTo(G.pos) < 40) { m.ph = 'breach'; m.t = 5; wzRadio([['VANE', 'Charges set! Brothers, cover your eyes!']]); }
      if (m.ph === 'breach') { m.t -= dt; if (m.t <= 0) { G.open = true; G.c.on = false; G.m.visible = false; wzBoom(G.pos.clone().setY(G.pos.y + 3), 6); wzExplode(G.pos.clone().setY(G.pos.y + 1), 5, 200, { team: 'ally', name: 'Bastion charge' }, null); m.ph = 'court'; WZ.allyAt = C.clone().add(new THREE.Vector3(0, 0, 26)); WZ.foeAt = C.clone(); for (const k of ['zealot', 'zealot', 'vharr', 'vharr', 'gorrak']) { const u = new WzUnit(k, C.clone().add(new THREE.Vector3(rr(-20, 20), 0, rr(-18, 6)))); u.mi = WZ.mi; u.anchor.copy(C); } wzRadio([['OSTROW', 'Gate is down! Go, go, go!']]); } }
      if (m.ph === 'court' && player.pos.distanceTo(C) < 38) { m.ph = 'boss'; wzBossStart(m); }
      if (m.ph === 'boss') return wzBossUpdate(m, dt);
      return false; },
    obj(m) { if (m.ph === 'approach') return 'Advance on the citadel gate'; if (m.ph === 'breach') return 'Hold while the Bastion breach the gate'; if (m.ph === 'court') return 'Storm the courtyard'; const B = m.boss; if (!B) return 'Defeat the Hierarch'; return WZ.bossShield ? `Break the shield pylons (${WZ.pylons.filter((p) => p.alive && p.g.visible).length} left)` : 'The Hierarch is exposed! Hit him with everything!'; },
    marker(m) { if (m.ph === 'approach' || m.ph === 'breach') return WZ.gateWall.pos.clone().setY(WZ.gateWall.pos.y + 3); if (m.ph === 'court') return WZ.sites.citadel.clone().setY(WZ.sites.citadel.y + 3); if (WZ.bossShield) { const p = WZ.pylons.find((q) => q.alive && q.g.visible); return p ? p.pos : null; } return m.boss ? m.boss.pos.clone().setY(m.boss.pos.y + 3.6) : null; },
    done() { WZ.bossShield = false; }, reward: { xp: 3000, rc: 1000 } },
];
// ---------------------------------------------------------------- the Hierarch
function wzBossStart(m) {
  WZ.cine = 4; const T = WZ.sites.throne; const B = new WzUnit('hierarch', T.clone().add(new THREE.Vector3(0, 0, 8)), { yaw: 0 }); B.mi = WZ.mi; B.anchor.copy(WZ.sites.citadel); m.boss = B; m.bph = 1; m.slamT = 6; m.barrageT = 4;
  for (const p of WZ.pylons) { p.alive = true; p.hp = p.max; p.g.visible = true; p.link.visible = true; p.c.on = true; } WZ.bossShield = true; if (B.shell) B.shellA = 1;
  wzRadio([['HIERARCH', 'Little ghost of a dead world. Your star is a lantern, and I will drink its light.'], ['MUNINN', 'His shield is fed by the three pylons around the courtyard. Break them!']]);
  wzSound('roar', 1, 0.7); wzHud.boss(B);
}
function wzPylonHit(py, dmg, from) { if (!py.alive) return; py.hp -= dmg; if (from === 'player') wzHud.hit(false, false); if (py.hp <= 0) { py.alive = false; py.g.visible = false; py.link.visible = false; py.c.on = false; wzBoom(py.pos, 3.2, [3, 0.6, 3]); if (from === 'player') wzAward('pylon'); } }
function wzBossUpdate(m, dt) {
  const B = m.boss; if (!B) return false;
  if (B.dead) { WZ.bossShield = false; wzHud.boss(null); if (!m.victory) { m.victory = true; wzAward('kingslayer'); WZ.cine = 6; } return true; }
  for (const p of WZ.pylons) if (p.g.visible) { p.orb.rotation.y += dt * 2; const a = p.pos, b = _ra.set(B.pos.x, B.pos.y + B.H * 0.6, B.pos.z), mid = _rb.copy(a).add(b).multiplyScalar(0.5); p.link.position.copy(mid); p.link.scale.set(1, a.distanceTo(b), 1); p.link.quaternion.setFromUnitVectors(_pv.set(0, 1, 0), _pc.copy(b).sub(a).normalize()); }
  WZ.bossShield = WZ.pylons.some((p) => p.alive && p.g.visible); if (WZ.bossShield && B.shell) B.shellA = Math.max(B.shellA, 0.35);
  const f = B.hp / B.maxHp;
  if (m.bph === 1 && f < 0.55) { m.bph = 2; wzRadio([['HIERARCH', 'Enough! Kneel before the Dominion!']]); for (const p of WZ.pylons.slice(0, 2)) { p.alive = true; p.hp = p.max * 0.8; p.g.visible = true; p.link.visible = true; p.c.on = true; } for (const k of ['zealot', 'zealot']) { const u = new WzUnit(k, WZ.sites.throne.clone().add(new THREE.Vector3(rr(-8, 8), 0, 6))); u.mi = WZ.mi; u.anchor.copy(WZ.sites.citadel); } wzSound('roar', 1, 0.6); }
  if (m.bph === 2 && f < 0.22) { m.bph = 3; B.K = { ...B.K, speed: 6.4 }; wzRadio([['HIERARCH', 'I will tear this ring from the sky myself!'], ['MUNINN', 'He is enraged. Keep moving. Do not let him corner you.']]); wzSound('roar', 1, 0.5); }
  m.slamT -= dt; m.barrageT -= dt;
  const d = B.pos.distanceTo(player.pos);
  if (m.slamT <= 0 && d < 10 && !WZ.dead) { m.slamT = m.bph === 3 ? 4 : 6.5; B.swing = 0.01; setTimeout(() => { if (B.dead) return; wzBoom(B.pos.clone().setY(B.pos.y + 0.5), 4.5, [3, 0.8, 3]); const pd = B.pos.distanceTo(player.pos); if (pd < 9 && player.onGround) { wzHurt(55 * (1 - pd / 10), 'explosive', B.pos, B); player.vy = 8; } }, 420); }
  if (m.barrageT <= 0 && !WZ.dead && d < 70) { m.barrageT = m.bph === 3 ? 3 : 5; const W = WZ_WPN.vplasma; for (let k = 0; k < (m.bph === 3 ? 12 : 8); k++) setTimeout(() => { if (B.dead) return; const o = _rb.set(B.pos.x, B.pos.y + B.H * 0.75, B.pos.z).clone(); const dir = _pv.set(player.pos.x, player.pos.y + 1, player.pos.z).sub(o).normalize(); dir.x += rr(-0.12, 0.12); dir.y += rr(-0.04, 0.1); dir.z += rr(-0.12, 0.12); wzShootProj(o, dir.normalize(), { ...W, dmg: 16, speed: 40, size: 0.22 }, 'foe', B); wzSoundAt('vplasma', o, 0.6, 0.7); }, k * 110); }
  return false;
}
// ---------------------------------------------------------------- the mission director
function wzStartMission(i, replay = false) {
  for (const u of WZ.foes.slice()) if (u.mi != null) u.remove();
  WZ.mi = i; const M = WZ_MISSIONS[i]; WZ.m = { M, i, kills: 0, deaths: 0, t: 0, el: 0, startXp: WZ.prof.xp, medals: 0, replay };
  if (i === 2) for (const k of ['batA', 'batB', 'batC']) { const S = WZ.sites[k]; if (!S.alive && replay) { S.alive = true; S.g.visible = true; S.planted = 0; } }
  if (i === 4) { WZ.gateWall.open = false; WZ.gateWall.c.on = true; WZ.gateWall.m.visible = true; for (const p of WZ.pylons) { p.g.visible = false; p.link.visible = false; p.c.on = false; } }
  M.start(WZ.m); wzRadio(M.intro); wzHud.title(`MISSION ${i + 1}`, M.title, M.sub); WZ.cine = Math.max(WZ.cine, 3.2); wzHud.objective();
}
function wzMissionUpdate(dt) {
  if (WZ.ff) return wzFirefightUpdate(dt);
  const m = WZ.m; if (!m) return; m.el += dt; // the mission's own clock; m.t is each mission's countdown
  let done = false; try { done = m.M.update(m, dt); } catch (e) { console.warn('mission', e); }
  if (!done) return;
  const M = m.M, P = WZ.prof; if (M.done) M.done(m);
  if (!P.done.includes(M.id)) P.done.push(M.id);
  wzRadio(M.outro); wzAward('mission', M); if (!m.deaths) wzAward('flawless');
  wzGain(M.reward.xp * [0.8, 1, 1.5][WZ.diff], M.reward.rc * [0.8, 1, 1.5][WZ.diff], M.title);
  wzChallenge('missions', 1); wzHud.summary(m); WZ.m = null;
  const next = WZ.mi + 1; P.mis = Math.max(P.mis, next); wzSave();
  if (next < WZ_MISSIONS.length) setTimeout(() => { if (WZ.on && !WZ.m && !WZ.ff) wzStartMission(next); }, 9000);
  else setTimeout(() => { if (!WZ.on) return; wzHud.title('VICTORY', 'The Arc of Aurvangr holds', 'Firefight unlocked: endless waves at the Relay Spire. Press Tab for the War Room.'); P.ffUnlocked = true; wzSave(); }, 9000);
}
// ---------------------------------------------------------------- Firefight: endless waves at the Relay Spire
function wzStartFirefight() {
  for (const u of WZ.foes.slice()) u.remove(); WZ.m = null; WZ.mi = -1;
  WZ.ff = { wave: 0, next: 4, lives: 3, kills: 0, score: 0, t: 0 }; WZ.allyAt = wzSite('relay'); WZ.foeAt = wzSite('relay'); WZ.checkpoint = wzSite('relay').add(new THREE.Vector3(0, 0.3, 14));
  window.__game.teleport(WZ.checkpoint.x, WZ.checkpoint.z, WZ.checkpoint.y + 0.05); wzHud.title('FIREFIGHT', 'Endless War', 'Survive the waves. Every fifth wave is a bonus round.'); wzRadio([['MUNINN', 'They are coming in waves. How long can one Einherjar hold?']]);
}
function wzFirefightUpdate(dt) {
  const F = WZ.ff; F.t += dt; const alive = WZ.foes.filter((u) => !u.dead && u.mi === -2).length;
  if (alive === 0 && !(WZ.ships2 || []).some((s) => s.team === 'foe' && s.squad.length)) { F.next -= dt; if (F.next <= 0) {
    if (F.wave > 0) { const b = 120 + F.wave * 40; wzGain(b, Math.round(b / 3), 'Wave ' + F.wave + ' survived'); wzChallenge('waves', 1); if (F.wave > (WZ.prof.ffBest || 0)) { WZ.prof.ffBest = F.wave; wzSave(); } }
    F.wave++; F.next = 10; const n = F.wave, R = wzSite('relay'), bonus = n % 5 === 0;
    wzHud.title('WAVE ' + n, bonus ? 'Bonus round: Kyth swarm' : n % 3 === 0 ? 'Heavy assault' : 'Incoming', '');
    if (bonus) wzKyth(6 + n, R, -2); else { const sq = n % 3 === 0 ? ['heavy', 'zealots'] : n < 3 ? ['thralls'] : ['thralls', 'warriors']; for (let k = 0; k < Math.min(3, 1 + (n / 3 | 0)); k++) { const a = rand() * TAU, S = wzDropship('foe', R.clone().add(new THREE.Vector3(Math.cos(a) * 34, 0, Math.sin(a) * 34)), WZ_SQUADS[sq[k % sq.length]]); S.mi = -2; } }
  } }
}
// ---------------------------------------------------------------- allies: the squad, the heroes and reinforcements
function wzSpawnAllies() {
  const B = WZ.spawn;
  new WzUnit('marine', B.clone().add(new THREE.Vector3(3, 0, -6)), { hero: 'OSTROW', name: 'Sgt. Kade Ostrow', wpn: 'carbine', look: { style: 'legion', prim: 0x7a7e84, sec: 0x2e3328, visor: 0xff8a30, attach: 'crest' } });
  new WzUnit('bastion', B.clone().add(new THREE.Vector3(-6, 0, -10)), { hero: 'VANE', name: 'Brother-Captain Aldric Vane', look: { style: 'bastion', prim: 0x7a1a1a, sec: 0x1a1a1e, trim: 0xd8b050, glow: 0x40ff60, attach: 'plume', H: 2.3 } });
  new WzUnit('hunter', B.clone().add(new THREE.Vector3(8, 0, -8)), { hero: 'ROOK', name: 'Saxa Rook' });
  new WzUnit('bastion', B.clone().add(new THREE.Vector3(-10, 0, -14)));
  new WzUnit('marine', B.clone().add(new THREE.Vector3(12, 0, -16)), { hero: 'CROWE', name: 'Vigil Sera Crowe', wpn: 'carbine', look: WZ_LOOKS.crimson() });
  new WzUnit('bastion', B.clone().add(new THREE.Vector3(0, 0, -12)), { hero: 'CALDER', name: 'Commander Calder', look: WZ_LOOKS.aegis(), hpMul: 1.2 });
  for (let i = 0; i < 8; i++) new WzUnit('marine', B.clone().add(new THREE.Vector3(rr(-14, 14), 0, rr(-30, -18))));
}
function wzAlliesUpdate(dt) {
  const heroes = WZ.allies.filter((u) => u.hero), pa = _ra.set(player.pos.x, player.pos.y, player.pos.z);
  for (const u of WZ.allies) { if (u.dead) continue; const base = u.hero ? pa.clone().add(_rb.set(Math.sin(u.id) * 6, 0, Math.cos(u.id) * 6)) : WZ.allyAt || pa; u.anchor.copy(base); if (!u.hero && !WZ.allyAt) u.anchor.copy(pa); }
  WZ.reinT = (WZ.reinT || 30) - dt;
  const grunts = WZ.allies.filter((u) => !u.dead && !u.hero).length;
  if (WZ.reinT <= 0 && grunts < 7) { WZ.reinT = 45; const at = (WZ.checkpoint || WZ.spawn).clone(); wzDropship('ally', at.clone().add(new THREE.Vector3(rr(-6, 6), 0, rr(-6, 6))), ['marine', 'marine', 'marine', 'marine', grunts < 3 ? 'bastion' : 'marine'], { from: Math.PI / 2 }); wzRadioBark('Kestrel: Reinforcements on the deck!', 'KESTREL', 'ally'); }
  // patrols keep no-man's-land alive between missions
  WZ.patrolT = (WZ.patrolT || 20) - dt;
  const free = WZ.foes.filter((u) => !u.dead && u.mi == null).length, cap = WZ_TOUCH ? 4 : 7;
  if (WZ.patrolT <= 0 && free < cap && !WZ.ff) { WZ.patrolT = rr(25, 40); const lz = rr(-120, 80), lx = rr(-160, 160); const S = wzDropship('foe', wzL(lx, lz), WZ_SQUADS[rand() < 0.6 ? 'thralls' : 'warriors']); S.mi = null; }
  for (const u of WZ.foes) if (u.mi == null && !u.dead) u.anchor.copy(WZ.allyAt || pa);
}
// ---------------------------------------------------------------- the mortar line shells Gjallar while it stands
function wzMortarsUpdate(dt) {
  for (const k of ['batA', 'batB', 'batC']) {
    const S = WZ.sites[k]; if (!S) continue;
    if (S.planted > 0) { S.planted -= dt; if (Math.floor(S.planted * 4) % 2 === 0) wzEmit('add', S.pos.clone().setY(S.pos.y + 1), _pv.set(0, 0, 0), 0.1, 0.4, [3, 0.3, 0.2]); if (S.planted % 1 < dt) wzSoundAt('beep', S.pos, 1); if (S.planted <= 0) { S.alive = false; S.g.visible = false; wzBoom(S.pos.clone().setY(S.pos.y + 1.5), 8, [3, 0.8, 3]); wzExplode(S.pos, 7, 300, 'player', { name: 'Breaching charge' }); wzAward('battery'); wzRadio([['MUNINN', ['Battery down. Two to go.', 'Second battery down. One left.', 'That is the last of them. The mortar line is broken.'][2 - ['batA', 'batB', 'batC'].filter((q) => WZ.sites[q].alive).length] || 'Battery down.']]); } continue; }
    if (!S.alive) continue;
    S.fireT -= dt; if (S.fireT > 0) continue; S.fireT = rr(6, 11);
    const tgt = wzSite('base').add(new THREE.Vector3(rr(-34, 34), 0, rr(-26, 26)));
    if (WZ.mi >= 2 && WZ.mi !== 2 && rand() < 0.5) continue;
    WZ.mortars = WZ.mortars || []; const o = S.pos.clone().setY(S.pos.y + 4), T = 4.2, v = tgt.clone().sub(o).divideScalar(T); v.y = (tgt.y - o.y) / T + 0.5 * 14 * T;
    WZ.mortars.push({ p: o, v, t: 0 }); wzSoundAt('vplasma', o, 1.2, 0.35); wzMuzzle(o, _pv.set(0, 1, 0), [3, 0.5, 3], 2);
  }
  if (!WZ.mortars) return;
  for (const s of WZ.mortars) { if (s.dead) continue; s.t += dt; s.v.y -= 14 * dt; s.p.addScaledVector(s.v, dt); wzEmit('add', s.p, _pv.set(0, 0, 0), 0.3, 0.9, [3, 0.6, 3.2]); if (s.p.y <= terrainH(s.p.x, s.p.z) + 0.3 || s.t > 8) { s.dead = true; wzExplode(s.p, 6, 70, { team: 'foe', name: 'Plasma mortar', pos: s.p.clone() }, null, 'plasma'); } }
  WZ.mortars = WZ.mortars.filter((s) => !s.dead);
}
// ---------------------------------------------------------------- the war on the horizon
function wzAmbientUpdate(dt) {
  WZ.ambT = (WZ.ambT || 0) - dt;
  if (WZ.ambT <= 0) { WZ.ambT = rr(0.12, 0.45) * (WZ_TOUCH ? 1.6 : 1);
    const a = rand() * TAU, r = rr(110, 420), c = _ra.set(player.pos.x + Math.cos(a) * r, 0, player.pos.z + Math.sin(a) * r); c.y = terrainH(c.x, c.z) + 1.2;
    const b = _rb.copy(c).add(_pv.set(rr(-60, 60), 0, rr(-60, 60))); b.y = terrainH(b.x, b.z) + 1.2;
    const n = 2 + rand() * 5 | 0, ally = rand() < 0.5, A = c.clone(), Bv = b.clone();
    for (let k = 0; k < n; k++) setTimeout(() => wzTracer(ally ? A : Bv, (ally ? Bv : A).clone().add(_pv.set(rr(-3, 3), rr(-1, 2), rr(-3, 3))), ally ? [3, 2.2, 1] : [2.6, 0.6, 3], 0.08, 260), k * 90);
    if (rand() < 0.12) { const p = b.clone(); wzBoom(p, rr(2, 4), rand() < 0.5 ? [3, 1.6, 0.5] : [3, 0.6, 3], true); wzSoundAt('boom', p, 1.3, 0.8); }
    else if (rand() < 0.4) wzSoundAt('farshot', A, 1.4);
  }
  // capital ships trade fire in the clouds
  for (const S of WZ.ships) { S.g.position.y = S.base.y + Math.sin(WZ.t * 0.1 + S.ph) * 8; S.fireT -= dt; if (S.fireT > 0) continue; S.fireT = rr(5, 14);
    const tgt = new THREE.Vector3(WZ.C.x + rr(-700, 700), 0, WZ.C.z + (S.kind === 'v' ? rr(400, 900) : rr(-900, -400))); tgt.y = inWarzone(tgt.x, tgt.z) ? terrainH(tgt.x, tgt.z) : -10;
    const o = S.g.position.clone(), d = tgt.clone().sub(o), L = d.length(); const beam = new THREE.Mesh(new THREE.CylinderGeometry(S.kind === 'v' ? 3 : 1.4, S.kind === 'v' ? 3 : 1.4, L, 8, 1, true), new THREE.MeshBasicMaterial({ color: S.kind === 'v' ? new THREE.Color(3, 0.5, 3.2) : new THREE.Color(1, 2, 3.2), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
    beam.position.copy(o).addScaledVector(d, 0.5); beam.quaternion.setFromUnitVectors(_pv.set(0, 1, 0), d.normalize()); scene.add(beam); WZ.beams = WZ.beams || []; WZ.beams.push({ m: beam, t: 0 });
    wzLight(tgt.clone().setY(tgt.y + 20), S.kind === 'v' ? [2, 0.5, 2] : [0.8, 1.5, 2.5], 300, 0.6); setTimeout(() => wzSoundAt('boom', camera.position.clone().add(tgt.clone().sub(camera.position).normalize().multiplyScalar(300)), 1.6, 0.5), 600);
  }
  if (WZ.beams) { for (const b of WZ.beams) { b.t += dt; b.m.material.opacity = Math.max(0, 0.8 - b.t * 1.2); if (b.t > 0.7) { scene.remove(b.m); b.m.geometry.dispose(); b.dead = true; } } WZ.beams = WZ.beams.filter((b) => !b.dead); }
  // fighters streak overhead
  WZ.fightT = (WZ.fightT || 6) - dt;
  if (WZ.fightT <= 0) { WZ.fightT = rr(6, 14); const ally = rand() < 0.5, a = rand() * TAU, from = new THREE.Vector3(player.pos.x + Math.cos(a) * 500, rr(60, 140), player.pos.z + Math.sin(a) * 500), to = new THREE.Vector3(player.pos.x - Math.cos(a) * 500, from.y + rr(-20, 30), player.pos.z - Math.sin(a) * 500);
    const g = wgp(); wm(g, G_CONE(), wzMat(ally ? 0x7a8088 : 0x4a3258, 0.4, 0.6), 0, 0, 0, 1.2, 6, 1.2, Math.PI / 2); for (const s of [-1, 1]) wm(g, G_BOX(), wzMat(ally ? 0x7a8088 : 0x4a3258, 0.4, 0.6), s * 2, 0, -1, 3.2, 0.15, 1.6, 0, 0, s * 0.15); scene.add(g); WZ.fighters.push({ g, from, to, t: 0, dur: rr(4, 7), ally }); }
  for (const f of WZ.fighters) { f.t += dt; const k = f.t / f.dur; f.g.position.lerpVectors(f.from, f.to, k); f.g.lookAt(f.to); if (rand() < 0.5) wzEmit('smoke', f.g.position, _pv.set(0, 0, 0), 2.5, 1.4, [0.85, 0.86, 0.88], { grow: 2, drag: 0.5 }); if (k > 0.45 && !f.snd) { f.snd = true; wzSoundAt('jet', f.g.position, 3, 0.5); } if (k >= 1) { scene.remove(f.g); f.dead = true; } }
  WZ.fighters = WZ.fighters.filter((f) => !f.dead);
  // fires on the wrecks
  for (const F of WZ.fires) { if (F.p.distanceToSquared(player.pos) > 170 * 170) continue; if (rand() < 0.5) wzEmit('add', _pv.copy(F.p).add(_pc.set(rr(-0.6, 0.6), 0, rr(-0.6, 0.6))), _pc.set(rr(-0.3, 0.3), rr(1.5, 3), rr(-0.3, 0.3)), rr(0.4, 0.8), rr(0.4, 0.8) * F.s, [3, 1.3, 0.3], { grow: -0.5, drag: 0.5, g: -1 }); if (rand() < 0.25) wzEmit('smoke', _pv.copy(F.p).setY(F.p.y + 1), _pc.set(rr(-0.5, 0.5) + ENV.wind.x * 0.5, rr(2, 3.5), rr(-0.5, 0.5) + ENV.wind.z * 0.5), rr(5, 9), rr(1.2, 2) * F.s, [0.12, 0.115, 0.11], { grow: 3, drag: 0.15 }); }
}
