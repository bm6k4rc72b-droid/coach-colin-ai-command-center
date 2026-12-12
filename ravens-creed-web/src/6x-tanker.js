// ===== Operation Black Tide: a rune-portal beside the Neon Rift opens on the deck of a storm-lashed cargo tanker at
// night, where you fight alongside Varg Halloran, a grey-bearded veteran infiltrator, against the Black Tide marines
// of Commander Ostrava. Clear the aft deck, destroy two Deepwalkers (bipedal walker-tanks with chain-guns and missile
// pods) rising from the hold, survive Kagero the cyber-ninja on the forward deck, then bring down Ostrava, the Iron
// Regent, on the bow helipad. All characters, machines and places are original. =====
const TK = { C: new THREE.Vector3(1600, 0, 1200), built: false, here: false, saved: null, spawn: null, foes: [], walkers: [], ninja: null, boss: null, varg: null, vargT: 0, barkT: 8, missiles: [], jets: [], waveT: 0, intro: false };
const TK_HALF = { w: 17, l: 96 };
const inTanker = (x, z) => Math.abs(x - TK.C.x) < 160 && Math.abs(z - TK.C.z) < 160;
const _realmAtTk = realmAt;
realmAt = function (x, z) { return inTanker(x, z) ? 'tanker' : _realmAtTk(x, z); };
const tkQ = () => flag('TK_Q');
const TK_LINES = {
  briefing: ['Varg: Quiet, Raven. Ostrava\'s marines hold the aft deck. We go through them, not around.', 'Varg: Intel says he\'s got Deepwalkers in the hold. Two-legged tanks with chain-guns. Ugly, loud, slow to turn.', 'Varg: Hit them from the flank, and if you\'ve got fire in those hands, use it. Move.'],
  deckClear: 'Varg: Deck\'s clear. Hear that grinding? The hold doors are opening.',
  walkerIntro: 'Varg: Deepwalker! Get under its guns. Rockets when its pods glow, move!',
  walkersDown: 'Varg: Both down. Scrap metal in the rain. Forward deck, the bow\'s where Ostrava is.',
  ninjaIntro: ['Kagero: ...Your shadow is loud.', 'Varg: Cyber-ninja. Don\'t trade blows with it in the open. Spells and steel, Raven, both!'],
  ninjaDown: ['Kagero: The edge... remembers... you.', 'Varg: It\'s down. Whatever was left of the man inside, he\'s finally resting.'],
  bossIntro: ['Ostrava: A Viking and an old dog. The sea will take you both.', 'Varg: That\'s him. Watch the jump-jets. He drops like a hammer.'],
  bossDown: ['Ostrava: The tide... always... comes back.', 'Varg: Not tonight it doesn\'t. Good work, Raven. Let\'s get off this tub.'],
  barks: ['Varg: Contact, left side!', 'Varg: Reloading, cover me!', 'Varg: Nice cut.', 'Varg: Stay low, they\'re sweeping the deck.', 'Varg: Got one!', 'Varg: Don\'t stand in the open.', 'Varg: Watch the containers, they\'re using them.', 'Varg: Keep moving, Raven.'],
};
const tkSay = (t) => toast(t);
const tkSeq = (lines, gap = 3600) => lines.forEach((l, i) => setTimeout(() => tkSay(l), i * gap));

Object.assign(ETYPES, {
  tkMarine: { ...(ETYPES.solSoldier || ETYPES.wolfhead), name: 'Black Tide marine', hp: 150, dmg: 9, speed: 4.6, reach: 20, windup: 0.34, xp: 60, sight: 48, gun: true, acc: 0.46, lawful: false, look: { skin: 0xb89070, hair: 0x1a1a1a, top: 0x1c2a36, sleeve: 0x22303c, pants: 0x18222c, trim: 0x8a1a1a, helmet: 0x26323e, hood: 0x101418, gloves: 0x111111 } },
  tkWalker: { ...ETYPES.berserker, name: 'Deepwalker', hp: 1500, dmg: 24, speed: 2.6, reach: 5.5, windup: 0.9, xp: 600, sight: 70, height: 1.75, radius: 3.2, posture: 9999, boss: true, look: { skin: 0x30363c, hair: 0x30363c, top: 0x30363c, sleeve: 0x30363c, pants: 0x30363c, trim: 0x30363c } },
  tkNinja: { ...ETYPES.berserker, name: 'Kagero, the Hollow Blade', hp: 1900, dmg: 20, speed: 7.6, reach: 2.6, windup: 0.3, xp: 1100, sight: 60, height: 1.86, posture: 420, boss: true, look: { skin: 0x1a1214, hair: 0x0a0a0a, top: 0x2a0c12, sleeve: 0x1a0a0e, pants: 0x14080a, trim: 0xd8a840, helmet: 0x2a0c12, gloves: 0x0e0e10 } },
  tkBoss: { ...ETYPES.berserker, name: 'Commander Ostrava, the Iron Regent', hp: 2800, dmg: 28, speed: 4.4, reach: 3.2, windup: 0.6, xp: 1600, sight: 70, height: 2.35, posture: 600, boss: true, look: { skin: 0xc8a088, hair: 0x9a9a9a, beard: 0x8a8a8a, top: 0x2a2e34, sleeve: 0x3a4048, pants: 0x22262c, trim: 0xb08a3a, fur: 0x1a1c20, gloves: 0x1a1a1a } },
});
WEAPONS.push({ id: 'kageroedge', name: "Kagero's Edge", kind: 'katana', price: 0, reward: true, blurb: 'The cyber-ninja\'s blade, crimson-black with a cyan edge that hums in the rain. Very fast, and every cut bleeds.', trail: [0.3, 1.6, 2.2], stats: { spd: 1.36, dmg: 1.08, reach: 0.25, arc: 1.05 },
  make: () => makeKatana({ len: 0.98, blade: 0x1a0a0e, bladeE: 0x002a30, edge: [0.3, 2.4, 2.8], ito: 0x2a0c12 }) });

// ---------------------------------------------------------------- the ship
function buildTanker() {
  const C = TK.C, b = new Batch('tanker'), W = TK_HALF.w, L = TK_HALF.l;
  const hullM = new THREE.MeshStandardMaterial({ color: 0x5a1c18, roughness: 0.7, metalness: 0.35 });
  const deckM = new THREE.MeshStandardMaterial({ color: 0x3e4a44, roughness: 0.55, metalness: 0.45, map: TEX.rock || null });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8a9096, roughness: 0.4, metalness: 0.8 });
  const white = new THREE.MeshStandardMaterial({ color: 0xd8dcd8, roughness: 0.5, metalness: 0.2 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xd8a820, roughness: 0.5, metalness: 0.3 });
  const contCols = [0x2a5a8a, 0x8a2a2a, 0x2a7a4a, 0xb86a1a, 0x5a5a62].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.4 }));
  const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.0, 1.4), toneMapped: false });
  const red = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.2, 0.15), toneMapped: false });
  // the sea, far below, and the rain-black sky
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900, 80, 80), new THREE.MeshStandardMaterial({ color: 0x0a1620, roughness: 0.18, metalness: 0.6, emissive: 0x020608 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(C.x, -9, C.z); scene.add(sea); TK.sea = sea;
  // deck: a walkable collider floor with the hull dropping away to the water
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, L * 2), deckM); deck.rotation.x = -Math.PI / 2; deck.position.set(C.x, 0.02, C.z); deck.receiveShadow = true; scene.add(deck);
  addCollider(C.x, C.z, W, L, 0, -2, 0);
  { const bowL = 22, s = new THREE.Shape(); s.moveTo(-W, 0); s.lineTo(W, 0); s.lineTo(0, -bowL); s.lineTo(-W, 0); const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, deckM); m.position.set(C.x, 0.02, C.z - L); m.rotation.y = Math.PI; scene.add(m);
    for (let i = 0; i < 6; i++) { const t = i / 6, hw = W * (1 - t); addCollider(C.x, C.z - L - bowL * (t + 1 / 12), Math.max(1, hw), bowL / 12, 0, -2, 0); }
    TK.bow = new THREE.Vector3(C.x, 0, C.z - L - 6); }
  B(b, hullM, C.x - W - 0.4, -10, C.z, 0.8, 10.6, L * 2, 0, false); B(b, hullM, C.x + W + 0.4, -10, C.z, 0.8, 10.6, L * 2, 0, false); B(b, hullM, C.x, -10, C.z + L + 0.4, W * 2 + 1.6, 10.6, 0.8, 0, false);
  // railings: colliders keep you aboard
  for (const sd of [-1, 1]) { addCollider(C.x + sd * (W + 0.2), C.z, 0.25, L, 0, 0, 1.3); for (let z = -L; z <= L; z += 4) cyl(b, yellow, C.x + sd * W, 0, C.z + z, 0.05, 0.05, 1.2, 6); B(b, yellow, C.x + sd * W, 1.1, C.z, 0.08, 0.08, L * 2, 0, false); }
  addCollider(C.x, C.z + L + 0.2, W, 0.25, 0, 0, 1.3);
  for (const sd of [-1, 1]) addCollider(C.x + sd * W * 0.5, C.z - L - 11, 0.25, 12.5, sd * 0.66, 0, 1.3);
  // the stern superstructure and bridge, lit windows, a mast with a red beacon
  { const z = C.z + L - 12; B(b, white, C.x, 0, z, 26, 9, 18, 0, true); B(b, white, C.x, 9, z + 2, 20, 6, 12, 0, true); B(b, white, C.x, 15, z + 3, 24, 3.5, 8, 0, true);
    for (let i = 0; i < 9; i++) B(b, lamp, C.x - 10 + i * 2.5, 16, z - 1.05, 1.6, 1.1, 0.1, 0, false);
    for (let i = 0; i < 6; i++) for (const y of [3, 6]) B(b, lamp, C.x - 10 + i * 4, y, z - 9.05, 1.2, 1, 0.1, 0, false);
    cyl(b, steel, C.x + 6, 18.5, z + 4, 0.25, 0.2, 12, 8); b.add(red, new THREE.SphereGeometry(0.35, 8, 6), xform(C.x + 6, 30.8, z + 4)); TK.beacon = new THREE.Vector3(C.x + 6, 30.8, z + 4);
    B(b, hullM, C.x - 7, 18.5, z + 6, 3.5, 7, 3.5, 0, false); }
  // the open hold amidships (where the Deepwalkers rise) with hatch covers folded back
  { const z = C.z + 2; B(b, MAT.black || hullM, C.x, -0.3, z, 18, 0.3, 26, 0, false); for (const sd of [-1, 1]) B(b, yellow, C.x + sd * 9.6, 0, z, 1.2, 0.9, 26, 0, true); for (const sd of [-1, 1]) B(b, steel, C.x + sd * 12.2, 0.9, z, 3.6, 2.8, 24, sd * 0.25, true); TK.hold = new THREE.Vector3(C.x, 0, z); }
  // container stacks: cover from the marines (and they burst when the rockets hit them)
  const cont = (x, z, h, rot = 0) => { for (let i = 0; i < h; i++) B(b, contCols[(Math.abs(x * 7 + z * 3 + i) | 0) % 5], C.x + x, i * 2.6, C.z + z, 2.5, 2.6, 6.1, rot, true); };
  cont(-12, 58, 2); cont(-12, 50, 1); cont(11, 54, 3); cont(-4, 42, 1, Math.PI / 2); cont(6, 36, 2); cont(-11, 30, 2); cont(12, 28, 1); cont(-12, -22, 2); cont(12, -26, 2); cont(-6, -34, 1, Math.PI / 2);
  // deck pipes, vents, bollards and a pair of cranes
  for (const sd of [-1, 1]) { cyl(b, steel, C.x + sd * 15, 0, C.z, 0.35, 0.35, 0.7, 8); for (let z = -L + 6; z < L - 24; z += 3) B(b, steel, C.x + sd * 15.2, 0.2, C.z + z, 0.5, 0.5, 2.9, 0, false); }
  for (let z = -60; z < 60; z += 14) for (const sd of [-1, 1]) { cyl(b, steel, C.x + sd * 6, 0, C.z + z, 0.4, 0.5, 1.6, 10, true); cyl(b, yellow, C.x + sd * 6, 1.6, C.z + z, 0.55, 0.55, 0.2, 10); }
  for (const [x, z, r] of [[-13, -8, 0.6], [13, 14, -0.7]]) { B(b, yellow, C.x + x, 0, C.z + z, 2.4, 16, 2.4, 0, true); b.add(yellow, new THREE.BoxGeometry(0.9, 0.9, 22), xform(C.x + x, 15.5, C.z + z + Math.cos(r) * 9, r, -0.35, 0)); }
  // deck floodlights on poles
  TK.lights = [];
  for (const [x, z] of [[-14, 46], [14, 20], [-14, -4], [14, -40], [-14, -64]]) { B(b, steel, C.x + x, 0, C.z + z, 0.3, 9, 0.3, 0, true); B(b, lamp, C.x + x * 0.94, 9, C.z + z, 1.2, 0.5, 0.8, 0, false); const l = new THREE.SpotLight(0xfff0d8, 0, 50, 0.7, 0.5, 1.4); l.position.set(C.x + x * 0.94, 9, C.z + z); l.target.position.set(C.x, 0, C.z + z); scene.add(l, l.target); TK.lights.push(l); }
  // the bow helipad
  { const z = C.z - L + 14, pad = new THREE.Mesh(new THREE.CircleGeometry(11, 48), new THREE.MeshStandardMaterial({ color: 0x2a3a32, roughness: 0.6 })); pad.rotation.x = -Math.PI / 2; pad.position.set(C.x, 0.04, z); scene.add(pad);
    const ring = new THREE.Mesh(new THREE.RingGeometry(10, 10.6, 48), new THREE.MeshBasicMaterial({ color: 0xffe060 })); ring.rotation.x = -Math.PI / 2; ring.position.set(C.x, 0.05, z); scene.add(ring);
    const hTex = rcCanvas(256, 256, (g) => { g.fillStyle = '#ffe060'; g.font = 'bold 200px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', 128, 136); });
    const H = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: hTex, transparent: true })); H.rotation.x = -Math.PI / 2; H.position.set(C.x, 0.06, z); scene.add(H); TK.pad = new THREE.Vector3(C.x, 0, z); }
  // the rune-portal home, at the stern rail
  const out = new THREE.Vector3(C.x, 0, C.z + L - 30); TK.spawn = out.clone(); TK.forward = TK.pad.clone();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(2.25, 48), new THREE.MeshBasicMaterial({ map: swirlTex('#9fe8ff', '#20406a'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  disc.position.set(C.x - 8, 3, C.z + L - 24); disc.scale.set(1, 1.3, 1); scene.add(disc); TK.homeDisc = disc;
  for (const sd of [-1, 1]) B(b, steel, C.x - 8 + sd * 2.7, 0, C.z + L - 24, 0.8, 6.2, 0.8, 0, true); B(b, steel, C.x - 8, 6.2, C.z + L - 24, 6.2, 0.7, 0.9, 0, false);
  INTERACT.push({ id: 'tkHome', pos: new THREE.Vector3(C.x - 8, 0.5, C.z + L - 22.5), r: 3.2, label: 'Step back through the rune-portal to Valdrheim' });
  // rain sheets and spray
  { const n = 1400, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([C.x + rr(-60, 60), rr(0, 40), C.z + rr(-120, 120)], i * 3); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); TK.rain = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x9ab0c8, size: 0.12, transparent: true, opacity: 0.6, depthWrite: false })); scene.add(TK.rain); }
  TK.lightRig = new THREE.PointLight(0x8aa8d0, 0, 60, 1.4); scene.add(TK.lightRig);
  b.build(scene);
  // the gate in Valdrheim, beside the Neon Rift
  { const [vx, vz, vyaw] = NEON_GATE, c = Math.cos(vyaw), sn = Math.sin(vyaw), Lc = (lx, lz) => [vx + lx * c + lz * sn, vz - lx * sn + lz * c], [gx, gz] = Lc(-8.5, 0.5), gy = groundAt(gx, gz, 99);
    const VB = new Batch('tankerGate'), dark = new THREE.MeshStandardMaterial({ color: 0x20262c, metalness: 0.8, roughness: 0.35 }), cyanL = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 1.8, 2.4), toneMapped: false });
    for (const sd of [-1, 1]) { const [px, pz] = Lc(-8.5 + sd * 2.6, 0.5); B(VB, dark, px, gy, pz, 0.9, 6.2, 0.9, vyaw, true); B(VB, cyanL, px, gy + 0.3, pz, 0.25, 5.6, 0.95, vyaw, false); }
    { const [px, pz] = Lc(-8.5, 0.5); B(VB, dark, px, gy + 6.2, pz, 6.1, 0.8, 1.0, vyaw, false); }
    VB.build(scene);
    const d = new THREE.Mesh(new THREE.CircleGeometry(2.25, 48), disc.material); d.position.set(gx, gy + 3, gz); d.rotation.y = vyaw; d.scale.set(1, 1.3, 1); scene.add(d); TK.valdDisc = d;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.1), new THREE.MeshBasicMaterial({ map: rcCanvas(512, 128, (g, w, h) => { g.fillStyle = '#060a10'; g.fillRect(0, 0, w, h); g.font = 'bold 58px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#40d0ff'; g.shadowBlur = 22; g.fillStyle = '#d8f4ff'; g.fillText('BLACK TIDE', w / 2, h / 2); }), toneMapped: false, side: THREE.DoubleSide }));
    const [sx, sz] = Lc(-8.5, 1.05); sign.position.set(sx, gy + 7.4, sz); sign.rotation.y = vyaw; scene.add(sign);
    const [ox, oz] = Lc(-8.5, 3.4); TK.valdOut = new THREE.Vector3(ox, groundAt(ox, oz, 99) + 0.2, oz); TK.valdYaw = vyaw;
    INTERACT.push({ id: 'tkGate', pos: new THREE.Vector3(gx, gy + 1, gz), r: 3.4, label: 'Step through the rune-portal: Operation Black Tide' }); }
  TK.built = true;
}

// ---------------------------------------------------------------- the machines and the bosses
function tkFoe(type, x, z, respawn = false) { const e = new Enemy(type, new THREE.Vector3(TK.C.x + x, 0.2, TK.C.z + z)); e.yaw = Math.PI; e.respawns = respawn; e.realm = 'tanker'; e.tk = true; TK.foes.push(e); return e; }
function dressWalker(e) {
  e.ch.root.traverse((o) => { if (o.isMesh) o.visible = false; });
  const g = new THREE.Group(), body = new THREE.MeshStandardMaterial({ color: 0x3a4248, metalness: 0.75, roughness: 0.4 }), dark = new THREE.MeshStandardMaterial({ color: 0x1a1e22, metalness: 0.6, roughness: 0.5 }), hazard = new THREE.MeshStandardMaterial({ color: 0xd8a820, roughness: 0.5 });
  const eye = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.3, 0.2), toneMapped: false });
  const hull = new THREE.Group(); hull.position.y = 6.2; g.add(hull);
  hull.add(at(new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.2, 4.6), body), 0, 0, 0)); hull.add(at(new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.2, 1.6), dark), 0, 0.3, 2.6));
  hull.add(at(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.28, 0.1), eye), 0, 0.42, 3.42)); hull.add(at(new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.3, 4.7), hazard), 0, -1.0, 0));
  for (const sd of [-1, 1]) { const pod = new THREE.Group(); pod.position.set(sd * 2.4, 0.5, -0.2); hull.add(pod); pod.add(new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.2, 2.2), dark)); for (let i = 0; i < 4; i++) pod.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.2, 8), eye), (i % 2 - 0.5) * 0.45, (Math.floor(i / 2) - 0.5) * 0.5, 1.11, Math.PI / 2)); e.pods = e.pods || []; e.pods.push(pod); }
  const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 3.2, 10), dark); gun.rotation.x = Math.PI / 2; gun.position.set(0, -0.6, 3.6); hull.add(gun); e.gun = gun;
  e.legs = [];
  for (const sd of [-1, 1]) { const hip = new THREE.Group(); hip.position.set(sd * 1.5, -1.1, 0); hull.add(hip); const thigh = at(new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.2, 0.9), body), 0, -1.6, 0.4); thigh.rotation.x = -0.35; hip.add(thigh); const knee = new THREE.Group(); knee.position.set(0, -3.1, 0.9); hip.add(knee); knee.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.8, 0.7), dark), 0, -1.3, -0.5, 0.45)); knee.add(at(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.4, 2.2), body), 0, -2.6, -0.6)); e.legs.push({ hip, knee, sd }); }
  e.ch.root.add(g); e.mech = g; e.hullG = hull; e.mechStep = 0; e.lastP = e.pos.clone(); e.mgT = 3; e.rkT = 7;
}
function dressNinja(e) {
  const eye = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 2.4, 2.8), toneMapped: false }), gold = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.1, 0.35), toneMapped: false });
  const d = new THREE.Group(); e.ch.root.add(d); d.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.06), eye), 0, 1.6, 0.11));
  for (let i = 0; i < 5; i++) d.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.22, 0.012), gold), rr(-0.12, 0.12), 1.15 + rr(0, 0.25), 0.12, 0, 0, rr(-0.6, 0.6)));
  const J = e.ch.J; if (J && J.faR) for (const [jt, s] of [[J.faR, 1], [J.faL, -1]]) { if (!jt) continue; const bl = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.95, 0.06), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 2.2, 2.8), toneMapped: false })); bl.position.set(0, -0.62, 0.02 * s); jt.add(bl); }
  e.cloakT = 12; e.dashT = 6;
}
function dressRegent(e) {
  const g = new THREE.Group(); e.ch.root.add(g); const plate = new THREE.MeshStandardMaterial({ color: 0x4a5058, metalness: 0.85, roughness: 0.3 }), glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.2, 0.3), toneMapped: false });
  for (const sd of [-1, 1]) { g.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.5, 0.26), plate), sd * 0.24, 1.18, -0.2)); g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.2, 10), glow), sd * 0.24, 0.88, -0.22)); }
  g.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.2), plate), 0, 1.42, 0.12));
  const J = e.ch.J; if (J && J.faR) { const cannon = new THREE.Group(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, br = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 6), plate); br.position.set(Math.cos(a) * 0.06, -0.5, Math.sin(a) * 0.06); cannon.add(br); } J.faR.add(cannon); e.cannon = cannon; }
  e.jetT = 9; e.mgT = 2; e.phase = 1;
}

// ---------------------------------------------------------------- spawning and the mission
function tkSpawnDeck() { for (const [x, z] of [[-8, 34], [6, 40], [10, 30], [-10, 22], [2, 18], [-4, 46], [12, 46], [-12, 38]]) tkFoe('tkMarine', x, z).alertNow(); }
function tkSpawnWalkers() {
  for (const sd of [-1, 1]) { const e = tkFoe('tkWalker', sd * 5, 2 + sd * 6); e.yaw = 0; dressWalker(e); e.rise = 0; e.mech.position.y = -8; TK.walkers.push(e); e.alertNow(); }
  for (const [x, z] of [[-10, -4], [10, 8], [0, -10]]) tkFoe('tkMarine', x, z).alertNow();
  sfx('collapse'); shake(0.5); tkSay(TK_LINES.walkerIntro);
}
function tkSpawnNinja() { const e = tkFoe('tkNinja', 0, -36); dressNinja(e); TK.ninja = e; e.alertNow(); sparks(_v.set(e.pos.x, 1.2, e.pos.z).clone(), 40, [0.4, 2, 2.6]); tkSeq(TK_LINES.ninjaIntro, 2600); if (typeof cine === 'function') cine(player.yaw + Math.PI, 6, 0.12, 1.6); sfx('boss'); }
function tkSpawnBoss() { const e = tkFoe('tkBoss', 0, -TK_HALF.l + 12); dressRegent(e); TK.boss = e; e.alertNow(); tkSeq(TK_LINES.bossIntro, 3000); if (typeof cine === 'function') cine(player.yaw + Math.PI, 8, 0.2, 1.8); sfx('boss'); }
function tkStage(n, msg) { if (tkQ() >= n) return; FLAGS.TK_Q = n; sfx('quest'); if (msg) tkSay(msg); }
function tkObjectives() { const q = tkQ(); return [['Clear the aft deck of Black Tide marines', q >= 2], ['Destroy the two Deepwalkers', q >= 3], ['Defeat Kagero on the forward deck', q >= 4], ['Defeat Commander Ostrava on the bow helipad', q >= 5]]; }
function tkCurrent() { const o = tkObjectives().find((x) => !x[1]); return o ? o[0] : 'Mission complete'; }
function tkReward() {
  if (flag('TK_DONE')) return; FLAGS.TK_DONE = 1; FLAGS.SILVER = flag('SILVER') + 800; gainXP(1500); GEAR.owned.add('weapon:kageroedge'); FLASK.n = FLASK.max;
  floatText(player.pos.clone().add(_v.set(0, 2.4, 0)), '+800 silver', 'silver');
  setTimeout(() => toast("Operation Black Tide complete. You take Kagero's Edge (equip it in the Armoury) and 800 silver."), 6500);
}
function tkArrive() {
  if (!TK.intro) { TK.intro = true; FLAGS.TK_Q = Math.max(1, tkQ()); tkSpawnDeck(); tkSeq(TK_LINES.briefing, 3800); }
  const V = TK.varg; if (V) { V.gone = false; V.mode = 'follow'; V.pos.set(player.pos.x + 2, player.pos.y, player.pos.z + 1); V.visY = V.pos.y; }
}
const _buildCityTk = buildCity;
buildCity = function () { _buildCityTk(); try { buildTanker(); } catch (e) { console.warn('tanker build', e && e.stack); } };
const _setupSideTk = setupSideQuests;
setupSideQuests = function () {
  _setupSideTk(); if (!TK.built) return;
  try {
    const V = new Person('Varg', 'Varg Halloran', { name: 'Varg', height: 1.84, skin: 0xd0a080, hair: 0x9a9a96, hairStyle: 'short', beard: 0xa8a8a4, top: 0x4a5258, sleeve: 0x3a4248, trim: 0x2a2e32, pants: 0x30363c, belt: 0x1a1a1a, gloves: 0x1a1a1a,
      parts(BK, mk, pg, G) { BK.head.push(pg(G.hairCap, 0x8a1a1a, 0, 0.1, -0.012, -0.35, 0, 0, 0.128, 0.13, 0.13)); BK.head.push(pg(G.box(0.012, 0.07, 0.01), 0x9a6a5a, 0.06, 0.05, 0.11, 0, 0, 0.3)); BK.chest.push(pg(G.box(0.08, 0.1, 0.62), 0x1a1c1e, 0.16, 0.02, 0.06, 0.25, 0, 0)); BK.chest.push(pg(G.box(0.3, 0.2, 0.1), 0x2a3036, 0, 0.12, 0.13)); } },
      TK.spawn.clone().add(_v.set(2, 0, 1)), { graph: null, yaw: Math.PI });
    V.hide(); TK.varg = V; V.realm = 'tanker';
  } catch (e) { console.warn('varg', e && e.stack); }
};
const _talkToTk = talkTo;
talkTo = function (n) { if (n && n.id === 'Varg') { const q = tkQ(); openGraph(n, lineGraph(n, [q >= 5 ? 'Varg Halloran. Mission\'s done, Raven. I owe you a drink somewhere that doesn\'t roll.' : 'Varg Halloran. Stay on me, keep your head down, and hit hard. Objective: ' + tkCurrent().toLowerCase() + '.'])); return; } return _talkToTk(n); };
const _useThingTk = useThing;
useThing = function (it) {
  if (it.id === 'tkGate') { fade(1100, 'Through the rune-portal… salt, rain and diesel.', () => { window.__game.teleport(TK.spawn.x, TK.spawn.z, 0.25); player.yaw = Math.PI; cam.yaw = 0; tkArrive(); }); sfx('rune'); return; }
  if (it.id === 'tkHome') { fade(900, 'Back through the portal, home to Valdrheim…', () => { if (TK.varg) TK.varg.hide(); window.__game.teleport(TK.valdOut.x, TK.valdOut.z, TK.valdOut.y + 0.05); player.yaw = TK.valdYaw; cam.yaw = TK.valdYaw + Math.PI; }); sfx('rune'); return; }
  return _useThingTk(it);
};
const _onEnemyKilledTk = onEnemyKilled;
onEnemyKilled = function (e) {
  _onEnemyKilledTk(e); if (!e.tk) return;
  if (e.type === 'tkWalker') { arcBoom && arcBoom(_v.set(e.pos.x, 5, e.pos.z).clone(), [2.6, 1.2, 0.4], 6); sfx('explode'); sfx('collapse'); shake(0.9); if (e.mech) { e.mech.rotation.z = 0.5; e.mech.position.y = -3; } for (let i = 0; i < 3; i++) setTimeout(() => { if (typeof arcBoom === 'function') arcBoom(_v.set(e.pos.x + rr(-3, 3), rr(2, 6), e.pos.z + rr(-3, 3)).clone(), [2.6, 1.0, 0.3], 3); sfx('explode'); }, 400 + i * 450); }
  if (e === TK.ninja) { COMBAT.boss = null; tkSeq(TK_LINES.ninjaDown, 2600); tkStage(4, null); }
  if (e === TK.boss) { COMBAT.boss = null; tkSeq(TK_LINES.bossDown, 3000); tkStage(5, null); tkReward(); }
};
function tkFire(from, dmg, acc, rgb = [2.6, 1.6, 0.6]) { if (typeof lawShot === 'function') lawShot(from, dmg, acc, rgb); }
function tkRocket(from, to) {
  const m = new THREE.Group(); m.add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.9, 8), new THREE.MeshStandardMaterial({ color: 0x4a4a4a, metalness: 0.6 }))); m.children[0].rotation.x = Math.PI / 2; m.add(glowSprite([2.6, 1.2, 0.3], 1.6)); m.position.copy(from); scene.add(m);
  telegraph(to.clone(), 3.2, 1.6); TK.missiles.push({ m, from: from.clone(), to: to.clone(), t: 0, dur: 1.6 }); sfx('whoosh');
}
function updateTanker(dt) {
  if (!TK.built) return;
  const p = player.pos, here = inTanker(p.x, p.z), t = COMBAT.now || TIME;
  if (TK.homeDisc) TK.homeDisc.rotation.z -= dt * 0.8; if (TK.valdDisc) TK.valdDisc.rotation.z -= dt * 0.8;
  if (here !== TK.here) {
    if (here) { TK.saved = { hour: ENV.hour, weather: ENV.weather }; setWeather('storm', true); toast('Operation Black Tide. The North Sea, a long way from home.'); }
    else if (TK.saved) { ENV.hour = TK.saved.hour; setWeather(TK.saved.weather, true); TK.saved = null; if (TK.varg) TK.varg.hide(); }
    TK.here = here;
  }
  for (const e of TK.foes) e.active = here || e.aggro;
  if (!here) { TK.lightRig.intensity = 0; for (const l of TK.lights) l.intensity = 0; return; }
  ENV.hour = 1.2; if (ENV.weather !== 'storm') setWeather('storm', true);
  for (const l of TK.lights) l.intensity = 90; TK.lightRig.position.set(p.x, p.y + 8, p.z); TK.lightRig.intensity = 18;
  if (p.y < -5) { window.__game.teleport(TK.spawn.x, TK.spawn.z, 0.25); toast('Varg: Man overboard! ...Got you. Stay off the rails.'); }
  // the sea heaves, the rain drives across the deck
  const P = TK.sea.geometry.attributes.position; for (let i = 0; i < P.count; i += 1) { const x = P.getX(i), y = P.getY(i); P.setZ(i, Math.sin(x * 0.05 + t * 0.9) * 1.2 + Math.cos(y * 0.07 + t * 0.6) * 0.9); } P.needsUpdate = true; if (((t * 10) | 0) % 10 === 0) TK.sea.geometry.computeVertexNormals();
  const R = TK.rain.geometry.attributes.position; for (let i = 0; i < R.count; i++) { let y = R.getY(i) - dt * 34, x = R.getX(i) + dt * 6; if (y < 0) { y = 40; x = p.x + rr(-60, 60); R.setZ(i, p.z + rr(-60, 60)); } R.setXYZ(i, x, y, R.getZ(i)); } R.needsUpdate = true;
  // the mission beats
  const q = tkQ(), deckLeft = TK.foes.filter((e) => e.type === 'tkMarine' && !e.dead && e.pos.z > TK.C.z + 14).length;
  if (q === 1 && TK.intro && deckLeft === 0 && TK.foes.some((e) => e.type === 'tkMarine')) { tkStage(2, TK_LINES.deckClear); TK.walkT = 2.5; }
  if (TK.walkT > 0) { TK.walkT -= dt; if (TK.walkT <= 0) tkSpawnWalkers(); }
  if (q === 2 && TK.walkers.length === 2 && TK.walkers.every((w) => w.dead)) { tkStage(3, TK_LINES.walkersDown); }
  if (q === 3 && !TK.ninja && p.z < TK.C.z - 20) tkSpawnNinja();
  if (q === 4 && !TK.boss && p.z < TK.C.z - TK_HALF.l + 40) tkSpawnBoss();
  // Deepwalkers: rise from the hold, stride, chain-gun bursts and rocket salvos
  for (const w of TK.walkers) {
    if (w.dead) { if (w.mech) { w.mech.position.y = Math.max(-4, w.mech.position.y - dt * 0.6); } continue; }
    if (w.pos.y < -3) { w.pos.set(TK.hold.x + rr(-4, 4), 0.2, TK.hold.z + rr(-6, 6)); w.visY = 0.2; }
    if (w.rise < 1) { w.rise = Math.min(1, w.rise + dt * 0.35); w.mech.position.y = -8 * (1 - w.rise); if (w.rise < 1) continue; }
    COMBAT.boss = TK.walkers.filter((x) => !x.dead).sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p))[0];
    const moved = w.pos.distanceTo(w.lastP); w.lastP.copy(w.pos); w.mechStep += moved * 0.9;
    for (const L of w.legs) { const ph = w.mechStep + (L.sd > 0 ? Math.PI : 0); L.hip.rotation.x = Math.sin(ph) * 0.35; L.knee.rotation.x = Math.max(0, -Math.cos(ph)) * 0.5; }
    w.hullG.position.y = 6.2 + Math.abs(Math.sin(w.mechStep)) * 0.25; w.hullG.rotation.z = Math.sin(w.mechStep) * 0.03;
    w.mgT -= dt; w.rkT -= dt; const d = w.pos.distanceTo(p);
    if (w.mgT <= 0 && d < 45) { w.mgT = 3.2; for (let k = 0; k < 6; k++) setTimeout(() => { if (!w.dead) tkFire(new THREE.Vector3(w.pos.x + Math.sin(w.yaw) * 3.6, 5.8, w.pos.z + Math.cos(w.yaw) * 3.6), 5, 0.3, [2.8, 1.4, 0.4]); }, k * 90); }
    if (w.rkT <= 0 && d < 60 && d > 6) { w.rkT = 8.5; for (const pod of w.pods) pod.children.slice(1).forEach((c) => c.material.color.setRGB(3.4, 1.6, 0.3)); setTimeout(() => { if (w.dead) return; for (let k = 0; k < 4; k++) setTimeout(() => { if (!w.dead) tkRocket(new THREE.Vector3(w.pos.x + rr(-2, 2), 7.5, w.pos.z), p.clone().add(_v.set(rr(-3.5, 3.5), 0, rr(-3.5, 3.5)))); }, k * 160); }, 700); }
  }
  for (let i = TK.missiles.length - 1; i >= 0; i--) {
    const M = TK.missiles[i]; M.t += dt; const k = Math.min(1, M.t / M.dur), pos = M.from.clone().lerp(M.to, k); pos.y += Math.sin(k * Math.PI) * 12; M.m.lookAt(pos); M.m.position.copy(pos); PFX.spark.emit(pos.x, pos.y, pos.z, rr(-1, 1), rr(0, 2), rr(-1, 1), 1.6, 0.8, 0.3, 0.5);
    if (k >= 1) { scene.remove(M.m); TK.missiles.splice(i, 1); const g = groundAt(M.to.x, M.to.z, 3); const h = { p: new THREE.Vector3(M.to.x, g, M.to.z), kind: 'ground', n: new THREE.Vector3(0, 1, 0) }; if (typeof arcBoom === 'function') arcBoom(h.p, [2.6, 1.2, 0.35], 3); if (Math.hypot(p.x - M.to.x, p.z - M.to.z) < 3.2) heroHurt(18, M.to.x, M.to.z); if (typeof worldBlast === 'function') worldBlast(h, 3, 70); sfx('explode'); shake(0.35); }
  }
  // Kagero: phase-dashes behind you, and cloaks when hurt
  const N = TK.ninja;
  if (N && !N.dead) {
    COMBAT.boss = N; N.dashT -= dt; N.cloakT -= dt;
    if (N.dashT <= 0 && N.aggro && N.state !== 'windup') { N.dashT = rr(4.5, 6.5); const a = player.yaw + Math.PI + rr(-0.6, 0.6); sparks(_v.set(N.pos.x, 1.2, N.pos.z).clone(), 24, [0.4, 2, 2.6]); N.pos.set(p.x + Math.sin(a) * 2.2, N.pos.y, p.z + Math.cos(a) * 2.2); N.yaw = Math.atan2(p.x - N.pos.x, p.z - N.pos.z); sparks(_v.set(N.pos.x, 1.2, N.pos.z).clone(), 24, [0.4, 2, 2.6]); sfx('whoosh'); N.state = 'windup'; N.timer = 0.35; N.ch.play && N.ch.play('eStrike', 0.6); }
    const cloaked = N.hp < N.maxHp * 0.5 && N.cloakT < 3; if (N.cloakT < 0) N.cloakT = 12;
    N.mat.transparent = cloaked; N.mat.opacity = cloaked ? 0.12 + 0.08 * Math.sin(t * 20) : 1;
  }
  // Ostrava: rotary-cannon bursts, jump-jet slams, reinforcements, then overdrive
  const K = TK.boss;
  if (K && !K.dead) {
    COMBAT.boss = K; K.mgT -= dt; K.jetT -= dt; const d = K.pos.distanceTo(p);
    if (K.phase === 1 && K.hp < K.maxHp * 0.55) { K.phase = 2; tkSay('Ostrava: Marines! To me!'); for (const [x, z] of [[-10, -70], [10, -72], [-6, -60], [6, -58]]) tkFoe('tkMarine', x, z).alertNow(); }
    if (K.phase === 2 && K.hp < K.maxHp * 0.3) { K.phase = 3; tkSay('Ostrava: Overdrive!'); K.T = { ...K.T, speed: K.T.speed * 1.35, windup: K.T.windup * 0.75 }; }
    if (K.cannon) K.cannon.rotation.y += dt * (K.mgT < 0.6 ? 30 : 2);
    if (K.mgT <= 0 && d > 4 && d < 40) { K.mgT = K.phase === 3 ? 2 : 3; for (let k = 0; k < 8; k++) setTimeout(() => { if (!K.dead) tkFire(new THREE.Vector3(K.pos.x + Math.sin(K.yaw) * 0.8, K.visY + 1.5, K.pos.z + Math.cos(K.yaw) * 0.8), 4, 0.45, [2.8, 1.8, 0.6]); }, k * 70); }
    if (K.jetT <= 0 && !K.jet && d > 5) { K.jetT = K.phase === 3 ? 6 : 9; K.jet = { t: 0, from: K.pos.clone(), to: p.clone() }; telegraph(p.clone(), 5, 1.2); sfx('wind'); tkSay(rand() < 0.5 ? 'Varg: He\'s jumping! Move!' : 'Varg: Incoming from above!'); }
    if (K.jet) { const J = K.jet; J.t += dt; const k = Math.min(1, J.t / 1.2); K.pos.lerpVectors(J.from, J.to, k); K.pos.y = J.from.y + Math.sin(k * Math.PI) * 9; K.visY = K.pos.y; PFX.spark.emit(K.pos.x, K.pos.y + 0.8, K.pos.z, rr(-1, 1), rr(-6, -2), rr(-1, 1), 2.4, 1.2, 0.3, 0.6);
      if (k >= 1) { K.jet = null; K.pos.y = groundAt(K.pos.x, K.pos.z, 2); const h = { p: K.pos.clone(), kind: 'ground', n: new THREE.Vector3(0, 1, 0) }; if (typeof arcBoom === 'function') arcBoom(h.p, [2.4, 1.4, 0.5], 5); if (Math.hypot(p.x - K.pos.x, p.z - K.pos.z) < 5) heroHurt(28, K.pos.x, K.pos.z); if (typeof worldBlast === 'function') worldBlast(h, 4, 60, { noCrater: true }); sfx('explode'); shake(0.7); } }
  }
  // Varg: covers you with his rifle and keeps up the chatter
  const V = TK.varg;
  if (V && !V.gone) {
    TK.vargT -= dt; TK.barkT -= dt;
    if (TK.vargT <= 0) { TK.vargT = rr(0.9, 1.5); let best = null, bd = 32; for (const e of TK.foes) { if (e.dead || !e.active) continue; const dd = e.pos.distanceTo(V.pos); if (dd < bd) { bd = dd; best = e; } }
      if (best) { const from = new THREE.Vector3(V.pos.x, V.visY + 1.4, V.pos.z), to = new THREE.Vector3(best.pos.x, (best.visY ?? best.pos.y) + best.T.height * 0.6 * (best.type === 'tkWalker' ? 3.5 : 1), best.pos.z); V.yaw = Math.atan2(to.x - from.x, to.z - from.z); spawnStreak(from, to, [2.4, 2.0, 1.2], 0.07, 0.06); sfx('gun'); best.hurt(best.T.boss ? 9 : 16, 0, 0, 0.2, false, false); if (best.dead) { if (rand() < 0.5) tkSay(TK_LINES.barks[4]); } } }
    if (TK.barkT <= 0) { TK.barkT = rr(14, 24); if (TK.foes.some((e) => !e.dead && e.aggro)) tkSay(pick(TK_LINES.barks)); }
  }
}
const _updCombatHudTk = updateCombatHud;
updateCombatHud = function (dt) { try { updateTanker(dt); } catch (e) { console.warn('tanker', e && e.stack); } _updCombatHudTk(dt); };
const _questTargetTk = questTarget;
questTarget = function () {
  if (TK.built && inTanker(player.pos.x, player.pos.z) && tkQ() >= 1 && tkQ() < 5) {
    const q = tkQ(), alive = (l) => l.filter((e) => !e.dead).sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos))[0];
    if (q === 1) { const e = alive(TK.foes.filter((x) => x.type === 'tkMarine')); if (e) return e.pos; }
    if (q === 2) { const e = alive(TK.walkers); return e ? e.pos : TK.hold; }
    if (q === 3) return TK.ninja && !TK.ninja.dead ? TK.ninja.pos : new THREE.Vector3(TK.C.x, 0, TK.C.z - 30);
    if (q === 4) return TK.boss && !TK.boss.dead ? TK.boss.pos : TK.pad;
  }
  return _questTargetTk();
};
const _updateHudTk = updateHud;
updateHud = function (dt) { _updateHudTk(dt); if (TK.built && inTanker(player.pos.x, player.pos.z) && tkQ() >= 1) { const el = $('questSide'); el.hidden = false; el.textContent = `Operation Black Tide: ${tkCurrent()}`; } };
const _locationAtTk = locationAt;
locationAt = function (x, z) { if (inTanker(x, z)) { const lz = z - TK.C.z; return lz > 50 ? 'The tanker Grey Maren · the stern' : lz > -24 ? 'The tanker Grey Maren · midships' : 'The tanker Grey Maren · the bow'; } return _locationAtTk(x, z); };
setTimeout(() => { if (window.__game) window.__game._tk = () => ({ TK, tkQ, tkSpawnWalkers, tkSpawnNinja, tkSpawnBoss, tkArrive, tkObjectives, useThing, FLAGS }); }, 0);
