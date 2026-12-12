// ===== Draumheim grows: "The Lanterns of Draumheim". Three new districts (the Clockwork Quarter, the Starsea
// Pier and the Thorn Garden), each with a great dream-lantern the Gloomlings have snuffed; a cast of dream-folk to
// meet; a rival key-bearer to duel and win round; and the Lantern-Eater, a giant shadow-moth, waiting behind the
// Morning Door. A keys-and-dreams adventure in the spirit of the great key-sword RPGs, with an all-original cast:
// Queen Ljósa, Sir Bersi of the Glass Shield, Hnoss the star-sprite, Vigdís the Lantern-Wright, Captain Sæunn,
// Dagný the door-painter and Fölvi, the Pale Key-Bearer. =====
const DK = { built: false, lanterns: [], wave: null, rival: null, boss: null, hnoss: null, givers: [], moths: [], gust: null, summonT: 18, mothT: 6, intro: false, gateOpen: false };
const DK_NAME = 'The Lanterns of Draumheim';
const dkQ = () => flag('DK_Q');
const dkLit = () => DK.lanterns.filter((l) => l.lit).length;

Object.assign(ETYPES, {
  dreamGloom: { ...ETYPES.cutthroat, name: 'Gloomling', hp: 46, xp: 30, sight: 26, height: 1.2, speed: (ETYPES.cutthroat.speed || 4) * 1.15, look: { skin: 0x141020, hair: 0x0a0812, top: 0x1a1428, sleeve: 0x1a1428, pants: 0x120e1c, trim: 0x5a3a9a, hood: 0x0e0a16 } },
  dreamKnight: { ...ETYPES.wolfhead, name: 'Dusk-Knight', hp: 140, xp: 75, sight: 28, height: 2.05, look: { skin: 0x1a1626, hair: 0x0a0a10, top: 0x2a2440, sleeve: 0x3a3258, pants: 0x1a1628, trim: 0xb08ae0, helmet: 0x2e2848 } },
  dreamRival: { ...ETYPES.berserker, name: 'Fölvi, the Pale Key-Bearer', hp: 900, dmg: 18, speed: 5.6, xp: 420, sight: 34, height: 1.82, posture: 300, boss: true, look: { skin: 0xe8dcd2, hair: 0xe8e8f0, top: 0x15151c, sleeve: 0x22222c, pants: 0x101016, trim: 0xa0a0c8, hood: 0x101018 } },
  dreamBoss: { ...ETYPES.berserker, name: 'Ljósæta, the Lantern-Eater', hp: 2400, dmg: 26, xp: 1200, sight: 40, height: 3.1, reach: 3.2, posture: 520, boss: true, look: { skin: 0x0c0a14, hair: 0x050408, top: 0x16101e, sleeve: 0x1e1628, pants: 0x0e0a14, trim: 0xffb84a, fur: 0x221a2c } },
});

// ---------------------------------------------------------------- the key-sword you earn
WEAPONS.push({ id: 'draumlykill', name: 'Draumlykill', kind: 'key', elem: 'light', price: 0, reward: true, blurb: 'The Dream-Key, forged from the light of three relit lanterns. A white-gold key-sword with a star-crowned bit and a lantern charm. Its finishers burst with radiance that mends you as it burns them.', trail: [1.5, 1.3, 1.6], stats: { spd: 1.22, dmg: 1.18, reach: 0.25, arc: 1.2 },
  make: () => makeKeySword({ shaft: 0xf4f0ff, guard: 0xffc850, glow: [2.4, 1.9, 2.6], bitShape: 'crystal', charm: 'star', len: 1.02, teeth: [[0.12, 0.08], [0.08, 0.06], [0.14, 0.07]] }) });

// ---------------------------------------------------------------- districts
function buildDreamKeys() {
  const C = REALM.dream; if (!C) return;
  const b = new Batch('dreamkeys'), P = (x, z) => [C.x + x, C.z + z];
  const brass = new THREE.MeshStandardMaterial({ color: 0xc8963a, metalness: 0.9, roughness: 0.3 });
  const copper = new THREE.MeshStandardMaterial({ color: 0x8a5a3a, metalness: 0.7, roughness: 0.45 });
  const plaster = MAT.plasterCream || new THREE.MeshStandardMaterial({ color: 0xf0e4cc, roughness: 0.8 });
  const teal = new THREE.MeshStandardMaterial({ color: 0x2a6a6a, roughness: 0.6 });
  const wood = MAT.lightWood || new THREE.MeshStandardMaterial({ color: 0x9a7048, roughness: 0.8 });
  const dkwood = MAT.darkWood || new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: 0.85 });
  const hedge = new THREE.MeshStandardMaterial({ color: 0x1e5a2e, roughness: 0.9 });
  const thorn = new THREE.MeshStandardMaterial({ color: 0x2a1a22, roughness: 0.7 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.5 });
  const sea = new THREE.MeshStandardMaterial({ color: 0x1a4a8a, roughness: 0.08, metalness: 0.3, emissive: 0x0a1a40, emissiveIntensity: 0.6, transparent: true, opacity: 0.92 });
  const rose = [0xff5a8a, 0xffffff, 0xe0204a, 0xffb0d0].map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.15, roughness: 0.6 }));
  const warm = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.6, 0.9), toneMapped: false });
  DK.gears = [];

  // ---- the Clockwork Quarter (west): crooked workshops, a clock tower and great turning gears ----
  const CW = P(-112, 78); DK.cw = new THREE.Vector3(CW[0], 0, CW[1]);
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU + 0.3, r = 22, x = CW[0] + Math.cos(a) * r, z = CW[1] + Math.sin(a) * r, h = rr(8, 13), rot = -a + Math.PI / 2;
    B(b, i % 2 ? plaster : teal, x, 0, z, 8, h, 8, rot, true);
    b.add(copper, new THREE.ConeGeometry(6.2, 4.5, 4), xform(x, h + 2.2, z, rot + Math.PI / 4));
    b.add(warm, new THREE.BoxGeometry(2.2, 1.6, 0.1), xform(x - Math.cos(a) * 4.06, 3, z - Math.sin(a) * 4.06, rot + Math.PI / 2));
    cyl(b, brass, x + 2, h, z + 2, 0.4, 0.4, 3.5, 8);
  }
  { const [x, z] = [CW[0] - 6, CW[1] - 30]; B(b, plaster, x, 0, z, 7, 26, 7, 0, true); b.add(copper, new THREE.ConeGeometry(5.5, 9, 4), xform(x, 30.5, z, Math.PI / 4));
    const face = new THREE.Mesh(new THREE.CircleGeometry(2.6, 36), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 1.8, 1.3), toneMapped: false })); face.position.set(x, 20, z + 3.56); scene.add(face);
    DK.clockHands = []; for (const [len, w] of [[2.1, 0.12], [1.5, 0.2]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, len, 0.05), MAT.black || white); m.geometry.translate(0, len / 2, 0); m.position.set(x, 20, z + 3.62); scene.add(m); DK.clockHands.push(m); } }
  for (const [dx, dz, r, y, sp] of [[-16, -8, 5, 9, 0.4], [14, -14, 3.6, 12, -0.7], [-4, 18, 4.2, 7, 0.55], [18, 10, 2.6, 10, -1.1]]) {
    const g = new THREE.Group(); g.position.set(CW[0] + dx, y, CW[1] + dz);
    g.add(new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.12, 8, 32), brass));
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, t = new THREE.Mesh(new THREE.BoxGeometry(r * 0.22, r * 0.25, r * 0.2), brass); t.position.set(Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1, 0); t.rotation.z = a; g.add(t); }
    for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(r * 2, r * 0.1, r * 0.08), copper); s.rotation.z = i * Math.PI / 4; g.add(s); }
    g.rotation.y = Math.atan2(dx, dz); scene.add(g); DK.gears.push({ g, sp });
  }

  // ---- the Starsea Pier (east): a starlit lagoon, a long pier, a lighthouse and a moored ship ----
  const SP = P(118, 84); DK.sp = new THREE.Vector3(SP[0], 0, SP[1]);
  const lag = new THREE.Mesh(new THREE.CircleGeometry(44, 48), sea); lag.rotation.x = -Math.PI / 2; lag.position.set(SP[0] + 30, 0.06, SP[1]); scene.add(lag); DK.lagoon = lag;
  for (let i = 0; i < 18; i++) B(b, wood, SP[0] - 6 + i * 2.6, 0, SP[1], 2.4, 0.4, 5, 0, false);
  for (let i = 0; i < 10; i++) for (const s of [-1, 1]) cyl(b, dkwood, SP[0] - 6 + i * 5.2, -1, SP[1] + s * 2.7, 0.25, 0.25, 2.4, 6);
  { const [x, z] = [SP[0] + 40, SP[1] - 14]; cyl(b, white, x, 0, z, 3.4, 2.4, 22, 16, true); for (let i = 0; i < 4; i++) cyl(b, rose[2], x, 3 + i * 5, z, 3.3 - i * 0.24, 3.2 - i * 0.24, 1.4, 16);
    cyl(b, white, x, 22, z, 3, 3, 0.4, 16); B(b, warm, x, 22.4, z, 2.2, 2.4, 2.2, 0, false); b.add(rose[2], new THREE.ConeGeometry(2.6, 3, 16), xform(x, 26.3, z));
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 6, 70, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff2c8, transparent: true, opacity: 0.08, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    beam.geometry.translate(0, 35, 0); beam.rotation.z = Math.PI / 2; const piv = new THREE.Group(); piv.position.set(x, 23.6, z); piv.add(beam); scene.add(piv); DK.beam = piv; }
  { const ship = new THREE.Group(), [x, z] = [SP[0] + 28, SP[1] + 12]; ship.position.set(x, 0.2, z); scene.add(ship); DK.ship = ship;
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(3, 2.2, 18, 12, 1, false, 0, Math.PI), dkwood); hull.rotation.set(Math.PI / 2, 0, Math.PI / 2); hull.scale.set(1, 1, 0.8); ship.add(hull);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 16, 8), dkwood); mast.position.y = 8; ship.add(mast);
    for (const [y, w] of [[11, 8], [6.5, 10]]) { const sail = new THREE.Mesh(new THREE.PlaneGeometry(w, 4.2), new THREE.MeshStandardMaterial({ color: 0xf6eedc, side: THREE.DoubleSide, roughness: 0.8 })); sail.position.set(0, y, 0.3); sail.rotation.y = Math.PI / 2; ship.add(sail); }
    const flagm = new THREE.Mesh(new THREE.PlaneGeometry(2, 1), new THREE.MeshBasicMaterial({ color: 0xffb84a, side: THREE.DoubleSide })); flagm.position.set(0, 16.4, 1); flagm.rotation.y = Math.PI / 2; ship.add(flagm); }
  { const n = 220, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = rand() * TAU, r = Math.sqrt(rand()) * 42; p.set([SP[0] + 30 + Math.cos(a) * r, 0.15 + rand() * 0.1, SP[1] + Math.sin(a) * r], i * 3); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); DK.seaStars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfe4ff, size: 0.35, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(DK.seaStars); }

  // ---- the Thorn Garden (south-west): a rose maze, topiary and a ring of painted doors standing in the air ----
  const TG = P(-102, -84); DK.tg = new THREE.Vector3(TG[0], 0, TG[1]);
  for (const [r, gap] of [[26, 0.0], [18, Math.PI], [11, Math.PI / 2]]) for (let i = 0; i < 28; i++) {
    const a = i / 28 * TAU; if (Math.abs(angDiff(a, gap)) < 0.3) continue;
    const x = TG[0] + Math.cos(a) * r, z = TG[1] + Math.sin(a) * r; B(b, hedge, x, 0, z, r * TAU / 28 + 0.3, 2.6, 1.6, -a + Math.PI / 2, true);
    if (i % 2) b.add(rose[i % rose.length], new THREE.SphereGeometry(0.28, 6, 5), xform(x, 2.7, z));
  }
  for (let i = 0; i < 40; i++) { const a = rand() * TAU, r = rr(28, 36); b.add(thorn, new THREE.ConeGeometry(0.12, rr(1.2, 2.6), 5), xform(TG[0] + Math.cos(a) * r, 0.8, TG[1] + Math.sin(a) * r, 0, rr(-0.4, 0.4), rr(-0.4, 0.4))); }
  DK.doors = [];
  const doorCols = [0xe2507a, 0x3a7ad6, 0xf0c040, 0x2a9a6a, 0x8a4ad6, 0xff8a3a];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU, d = new THREE.Group(); d.position.set(TG[0] + Math.cos(a) * 32, 4 + (i % 2) * 2, TG[1] + Math.sin(a) * 32); d.rotation.y = -a - Math.PI / 2;
    d.add(new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.2, 0.15), new THREE.MeshStandardMaterial({ color: doorCols[i], roughness: 0.5 })));
    const fr = new THREE.Mesh(new THREE.BoxGeometry(2.1, 3.5, 0.1), brass); fr.position.z = -0.05; d.add(fr);
    const kn = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), brass); kn.position.set(0.6, 0, 0.12); d.add(kn);
    scene.add(d); DK.doors.push({ g: d, y: d.position.y, ph: i });
  }

  // ---- the three dream-lanterns, one at the heart of each district ----
  const lanternAt = (id, name, pos) => {
    const g = new THREE.Group(); g.position.copy(pos); scene.add(g);
    cyl(b, brass, pos.x, 0, pos.z, 1.6, 1.8, 0.6, 16, true); cyl(b, MAT.black || copper, pos.x, 0.6, pos.z, 0.35, 0.45, 5.4, 10);
    const cage = new THREE.Group(); cage.position.y = 7.2; g.add(cage);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.6, 0.1), brass); bar.position.set(Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1); cage.add(bar); }
    for (const y of [-1.35, 1.35]) { const ring = new THREE.Mesh(new THREE.CylinderGeometry(y > 0 ? 0.4 : 1.25, 1.25, 0.25, 16), brass); ring.position.y = y; cage.add(ring); }
    const flameM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 0.2, 0.35), toneMapped: false, transparent: true, opacity: 0.9 });
    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 1), flameM); flame.scale.set(1, 1.5, 1); cage.add(flame);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: 0xffd890, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); halo.scale.setScalar(9); cage.add(halo);
    const light = new THREE.PointLight(0xffc870, 0, 40, 1.6); light.position.y = 7.2; g.add(light);
    const L = { id, name, pos: pos.clone(), g, cage, flame, halo, light, lit: false, t: 0 };
    DK.lanterns.push(L);
    INTERACT.push({ id: 'dkLantern_' + id, pos: new THREE.Vector3(pos.x, 0.5, pos.z + 2.4), r: 3.4, label: `Rekindle the ${name}` });
  };
  lanternAt('cw', 'Clockwork Lantern', DK.cw.clone());
  lanternAt('sp', 'Starsea Lantern', new THREE.Vector3(SP[0] - 10, 0, SP[1] - 8));
  lanternAt('tg', 'Thorn Lantern', DK.tg.clone());

  // ---- the castle bridge, where Fölvi waits, and the Morning Door in the meadow behind the castle ----
  DK.bridge = new THREE.Vector3(C.x, 0, C.z - 34);
  const GP = P(0, -134); DK.gate = new THREE.Vector3(GP[0], 0, GP[1]); DK.arena = new THREE.Vector3(GP[0], 0, GP[1] - 18);
  { const r = 30, ring = new THREE.Mesh(new THREE.RingGeometry(r - 1.2, r, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.2, 0.6), toneMapped: false, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(DK.arena.x, 0.05, DK.arena.z); scene.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r - 1.2, 64), new THREE.MeshStandardMaterial({ color: 0x8a82a6, roughness: 0.3, metalness: 0.35 })); disc.rotation.x = -Math.PI / 2; disc.position.set(DK.arena.x, 0.04, DK.arena.z); scene.add(disc);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; cyl(b, white, DK.arena.x + Math.cos(a) * (r + 2), 0, DK.arena.z + Math.sin(a) * (r + 2), 1, 0.8, 7, 12, true); b.add(warm, new THREE.SphereGeometry(0.6, 10, 8), xform(DK.arena.x + Math.cos(a) * (r + 2), 7.6, DK.arena.z + Math.sin(a) * (r + 2))); } }
  for (const s of [-1, 1]) { B(b, white, GP[0] + s * 4.2, 0, GP[1], 1.6, 11, 1.6, 0, true); cyl(b, brass, GP[0] + s * 4.2, 11, GP[1], 0.9, 0, 2.4, 8); }
  B(b, white, GP[0], 11, GP[1], 10, 1.4, 1.8, 0, false);
  { const kh = new THREE.Shape(); kh.absarc(0, 1.2, 1.4, 0, TAU, false); const kh2 = new THREE.Shape(); kh2.moveTo(-0.9, 1); kh2.lineTo(-1.6, -3.4); kh2.lineTo(1.6, -3.4); kh2.lineTo(0.9, 1);
    const swirl = swirlTex('#fff2c8', '#c890ff'), mm = new THREE.MeshBasicMaterial({ map: swirl, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, opacity: 0.25 });
    const door = new THREE.Group(); door.position.set(GP[0], 6.2, GP[1]); door.add(new THREE.Mesh(new THREE.ShapeGeometry(kh, 40), mm), new THREE.Mesh(new THREE.ShapeGeometry(kh2), mm)); scene.add(door); DK.door = door; DK.doorMat = mm; }
  INTERACT.push({ id: 'dkGate', pos: new THREE.Vector3(GP[0], 0.5, GP[1] + 2.6), r: 3.6, label: 'Unlock the Morning Door' });
  b.build(scene);
  DK.built = true;
}

// ---------------------------------------------------------------- the cast
function spawnDreamFolk() {
  const C = REALM.dream; if (!C || !DK.built) return;
  const L = (x, z) => new THREE.Vector3(C.x + x, groundAt(C.x + x, C.z + z, 2), C.z + z);
  const crown = (col, gem) => function (BK, mk, pg, G) { BK.head.push(pg(G.cyl(0.1, 0.11, 0.05, 12), col, 0, 0.17, 0)); for (let i = 0; i < 5; i++) BK.head.push(pg(G.cone(0.018, 0.06, 5), col, Math.cos(i / 5 * TAU) * 0.1, 0.21, Math.sin(i / 5 * TAU) * 0.1)); BK.head.push(pg(G.sph, gem, 0, 0.18, 0.105, 0, 0, 0, 0.025, 0.025, 0.02)); };
  new Person('DkQueen', 'Queen Ljósa of Draumheim', { name: 'Ljósa', height: 1.76, skin: 0xf2d4c0, hair: 0xf4e8c8, hairStyle: 'long', top: 0xe8eefc, trim: 0xe0b44c, dress: 0xb8c8f4, dressLen: 0.95, dressFlare: 0.45, cuffs: 0xe0b44c, parts: crown(0xe0b44c, 0x7ad0ff) }, L(-9, 36), { graph: 'DkQueen', yaw: 0 });
  new Person('DkBersi', 'Sir Bersi of the Glass Shield', { name: 'Bersi', height: 1.95, skin: 0xd8a888, hair: 0x6a4a2a, hairStyle: 'short', beard: 0x6a4a2a, top: 0x9aa8c0, sleeve: 0x7a88a0, trim: 0xe0b44c, pants: 0x3a4250, tabard: 0x3a6ac2,
    parts(BK, mk, pg, G) { BK.chest.push(pg(G.box(0.36, 0.5, 0.04), 0xbfe8ff, -0.26, 0.1, 0.05, 0, 0.3, 0)); BK.head.push(pg(G.hairCap, 0xbcc6d6, 0, 0.1, -0.012, -0.35, 0, 0, 0.13, 0.145, 0.135)); } }, L(7, 156), { graph: 'DkBersi', yaw: Math.PI });
  new Person('DkVigdis', 'Vigdís the Lantern-Wright', { name: 'Vigdís', height: 1.64, skin: 0xe8c0a0, hair: 0xc85a2a, hairStyle: 'bun', top: 0x6a4a2a, trim: 0xc8963a, pants: 0x3a2e22, apron: 0x8a6a48,
    parts(BK, mk, pg, G) { for (const s of [-1, 1]) BK.head.push(pg(G.cyl(0.03, 0.03, 0.02, 10), 0xc8963a, s * 0.04, 0.05, 0.11, Math.PI / 2, 0, 0)); } }, L(-104, 92), { graph: 'DkVigdis', yaw: Math.PI * 0.85 });
  new Person('DkSaeunn', 'Captain Sæunn of the Starsea', { name: 'Sæunn', height: 1.78, skin: 0xb07850, hair: 0x1a1a1a, hairStyle: 'long', top: 0x1a2a4a, sleeve: 0xf0e8d8, trim: 0xe0b44c, pants: 0x2a2420, belt: 0x6a3a1a,
    parts(BK, mk, pg, G) { BK.head.push(pg(G.cyl(0.16, 0.16, 0.025, 14), 0x1a1a24, 0, 0.13, 0), pg(G.cyl(0.09, 0.1, 0.09, 12), 0x1a1a24, 0, 0.17, 0)); } }, L(104, 96), { graph: 'DkSaeunn', yaw: -Math.PI / 2 });
  new Person('DkDagny', 'Dagný the door-painter', { name: 'Dagný', height: 1.5, skin: 0xf0cdb0, hair: 0x2a1a12, hairStyle: 'bun', top: 0xf0c040, trim: 0x3a7ad6, dress: 0x3a7ad6, dressLen: 0.7, dressFlare: 0.35, apron: 0xffffff }, L(-88, -64), { graph: 'DkDagny', yaw: Math.PI * 0.75 });
  const f = new Person('DkFolvi', 'Fölvi, the Pale Key-Bearer', { name: 'Fölvi', height: 1.82, skin: 0xe8dcd2, hair: 0xe8e8f0, hairStyle: 'short', top: 0x15151c, sleeve: 0x22222c, trim: 0xa0a0c8, pants: 0x101016,
    parts(BK, mk, pg, G) { BK.head.push(pg(G.hairCap, 0x101018, 0, 0.06, -0.02, -0.3, 0, 0, 0.135, 0.15, 0.145)); } }, L(0, -34), { graph: 'DkFolvi', yaw: 0 });
  f.hide();
  for (const id of ['DkQueen', 'DkBersi', 'DkVigdis', 'DkSaeunn', 'DkDagny', 'DkFolvi']) { PEOPLE[id].ch.setState('idle'); PEOPLE[id].realm = 'dream'; }
  // Hnoss the star-sprite: a little five-pointed light with two bright eyes who guides you
  const h = new THREE.Group(), star = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? 0.16 : 0.38; i ? star.lineTo(Math.cos(a) * r, Math.sin(a) * r) : star.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(star, { depth: 0.12, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 }), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.0, 0.9), toneMapped: false }));
  body.geometry.center(); h.add(body);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0x1a1430 })); e.position.set(s * 0.08, 0.04, 0.1); h.add(e); }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: 0xffe8a0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.setScalar(1.1); glow.material.opacity = 0.7; h.add(glow); h.scale.setScalar(0.6);
  h.position.set(C.x - 7, 2.6, C.z + 38); scene.add(h); DK.hnoss = h;
  for (const id of ['DkQueen', 'DkFolvi', 'DkVigdis', 'DkSaeunn', 'DkDagny']) { const el = document.createElement('div'); el.className = 'qgiver'; el.hidden = true; $('ebars').appendChild(el); DK.givers.push({ id, el }); }
}
function hnossSays(t) { toast('Hnoss: ' + t); }

// ---------------------------------------------------------------- foes: wisps of shadow on the streets, the rival, the boss
function dkDecorate(e) {
  const h = 1.75, root = e.ch.root, eyeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.0, 0.4), toneMapped: false });
  const deco = new THREE.Group(); root.add(deco); e.dkDeco = deco;
  for (const s of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), eyeM); eye.scale.set(1.3, 0.7, 0.6); eye.position.set(s * 0.045 * h, h * 0.915, 0.07 * h); deco.add(eye); }
  if (e.type === 'dreamGloom') for (const s of [-1, 1]) { const ant = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.42, 5), new THREE.MeshBasicMaterial({ color: 0x0a0810 })); ant.position.set(s * 0.09, h * 1.02, -0.02); ant.rotation.z = -s * 0.45; deco.add(ant); }
  if (e.type === 'dreamBoss') {
    const wingM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.16, 0.08, 0.26), toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 0.94 }), eyeSpot = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.8, 0.4), toneMapped: false, side: THREE.DoubleSide });
    const wing = (s) => { const g = new THREE.Group(), sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(s * 1.5, 2.4, s * 4.2, 2.6, s * 4.4, 0.8); sh.bezierCurveTo(s * 4.0, -0.4, s * 2.6, -0.2, s * 2.2, -0.6); sh.bezierCurveTo(s * 3.2, -1.6, s * 2.8, -3.0, s * 1.4, -2.6); sh.lineTo(0, -0.4);
      g.add(new THREE.Mesh(new THREE.ShapeGeometry(sh, 24), wingM)); const edge = new THREE.Line(new THREE.BufferGeometry().setFromPoints(sh.getPoints(40)), new THREE.LineBasicMaterial({ color: new THREE.Color(2.4, 1.4, 0.5), toneMapped: false })); edge.position.z = 0.02; g.add(edge); const spot = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), eyeSpot); spot.position.set(s * 2.9, 1.2, 0.01); g.add(spot); const spot2 = new THREE.Mesh(new THREE.CircleGeometry(0.28, 16), eyeSpot); spot2.position.set(s * 1.9, -1.6, 0.01); g.add(spot2); return g; };
    const back = new THREE.Group(); back.scale.setScalar(0.62); back.position.set(0, h * 0.72, -0.2); deco.add(back); e.wings = [wing(1), wing(-1)]; back.add(...e.wings);
    for (const s of [-1, 1]) { const ant = new THREE.Mesh(new THREE.ConeGeometry(0.05, 1.1, 5), new THREE.MeshBasicMaterial({ color: 0x2a1a34 })); ant.position.set(s * 0.18, h * 1.08, 0.05); ant.rotation.set(-0.5, 0, -s * 0.5); deco.add(ant); }
    const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: 0x6a3aaa, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6 })); aura.scale.setScalar(4.5); aura.position.y = h * 0.6; deco.add(aura);
  }
}
function dkFoe(type, pos, respawn = false) { const e = new Enemy(type, pos); e.yaw = rand() * TAU; e.respawns = respawn; e.realm = 'dream'; e.dk = true; REALM.foes && REALM.foes.push(e); dkDecorate(e); return e; }
const _spawnEnemiesDk = spawnEnemies;
spawnEnemies = function () {
  _spawnEnemiesDk(); if (!DK.built) return;
  // a few Gloomlings already lurk in the new districts, and come back after a while
  for (const c of [DK.cw, DK.sp, DK.tg]) for (let i = 0; i < 3; i++) { const a = rand() * TAU; dkFoe('dreamGloom', new THREE.Vector3(c.x + Math.cos(a) * 14, 0.2, c.z + Math.sin(a) * 14), true); }
  const r = (DK.rival = dkFoe('dreamRival', new THREE.Vector3(DK.bridge.x, 0.2, DK.bridge.z - 2))); r.yaw = 0; r.active = false;
  const k = (DK.boss = dkFoe('dreamBoss', new THREE.Vector3(DK.arena.x, 0.2, DK.arena.z - 6))); k.yaw = 0; k.active = false;
};

// ---------------------------------------------------------------- quest steps
function dkObjectives() {
  const q = dkQ();
  return [['Speak with Queen Ljósa at the wishing fountain', q >= 1], [`Rekindle the dream-lanterns (${dkLit()}/3)`, dkLit() >= 3 || q >= 2],
    ['Face the Pale Key-Bearer on the castle bridge', q >= 3], ['Hear Fölvi out', q >= 4], ['Unlock the Morning Door and defeat the Lantern-Eater', q >= 5], ['Return to Queen Ljósa', q >= 6]];
}
function dkCurrent() { const o = dkObjectives().find((x) => !x[1]); return o ? o[0] : 'Done'; }
function dkStage(n, msg) { if (dkQ() >= n) return; FLAGS.DK_Q = n; sfx('quest'); toast(msg || `${DK_NAME}: ${dkCurrent()}`); }
function dkLightLantern(L) {
  if (L.lit) return; L.lit = true; L.t = 0; FLAGS['DK_L_' + L.id] = 1; sfx('rune'); sparks(_v.set(L.pos.x, 7.2, L.pos.z).clone(), 60, [1.6, 1.2, 0.5]); gainXP(120);
  const n = dkLit();
  if (n >= 3) { dkStage(2, 'All three lanterns burn again. A pale figure is waiting on the castle bridge.'); setTimeout(() => hnossSays('Somebody\'s on the bridge... somebody with a key like yours, only black.'), 3500); }
  else toast(`The ${L.name} blazes back to life (${n}/3).`);
  if (n === 1) setTimeout(() => hnossSays('One down! See how the street-lamps brighten?'), 3000);
}
function dkStartWave(L) {
  if (DK.wave) { toast('Deal with the Gloomlings first.'); return; }
  const n = L.id === 'sp' ? 5 : 4, foes = [];
  for (let i = 0; i < n; i++) { const a = i / n * TAU + rand() * 0.4, r = rr(7, 11); const e = dkFoe('dreamGloom', new THREE.Vector3(L.pos.x + Math.cos(a) * r, 0.2, L.pos.z + Math.sin(a) * r)); foes.push(e); }
  foes.push(dkFoe('dreamKnight', new THREE.Vector3(L.pos.x, 0.2, L.pos.z - 10)));
  for (const e of foes) { e.alertNow(); sparks(_v.set(e.pos.x, 1, e.pos.z).clone(), 16, [0.6, 0.3, 1.0]); }
  DK.wave = { L, foes }; sfx('alert'); shake(0.2);
  toast(`As you touch the ${L.name}, the shadows around it stand up. Gloomlings!`);
}
function dkFightRival() {
  const r = DK.rival; if (!r || r.dead || DK.rivalOn) return;
  DK.rivalOn = true; r.active = true; r.hp = r.maxHp; r.pos.set(DK.bridge.x, 0, DK.bridge.z - 4); r.pos.y = groundAt(r.pos.x, r.pos.z, 2); r.spawn.copy(r.pos); r.ch.root.visible = true; r.alertNow(); COMBAT.boss = r;
  toast('Fölvi, the Pale Key-Bearer: "So you\'re the one they lit the lanterns for. Show me why it wasn\'t me."');
  if (typeof cine === 'function') cine(player.yaw + Math.PI, 7, 0.15, 1.4); sfx('boss');
}
function dkOpenGate() {
  const k = DK.boss; if (!k || k.dead) return;
  DK.gateOpen = true; DK.doorMat.opacity = 1; sfx('saga'); shake(0.4); ENV.hour = 22.5;
  fade(1200, 'The Morning Door swings open on a night with no stars.', () => {
    k.active = true; k.hp = k.maxHp; k.pos.set(DK.arena.x, 0, DK.arena.z - 9); k.pos.y = groundAt(k.pos.x, k.pos.z, 2); k.spawn.copy(k.pos); k.ch.root.visible = true;
    window.__game.teleport(DK.arena.x, DK.arena.z + 9); player.yaw = Math.PI; cam.yaw = 0;
    setTimeout(() => { k.alertNow(); COMBAT.boss = k; toast('Ljósæta, the Lantern-Eater, unfolds its wings. Every light it has swallowed glows in them.'); sfx('boss'); if (typeof cine === 'function') cine(player.yaw + Math.PI, 11, 0.25, 1.8); }, 500);
  });
}
function dkFinale(npc) {
  if (dkQ() >= 6) return;
  FLAGS.DK_Q = 6; GEAR.owned.add('weapon:draumlykill'); FLAGS.SILVER = flag('SILVER') + 500; gainXP(800); FLASK.n = FLASK.max;
  REALM.finale = 14; ENV.hour = 21.2; sfx('saga');
  floatText(player.pos.clone().add(_v.set(0, 2.4, 0)), '+500 silver', 'silver');
  setTimeout(() => toast('Quest complete: The Lanterns of Draumheim. You receive Draumlykill, the Dream-Key (equip it in the Armoury).'), 600);
  const B = PEOPLE.DkBersi; if (B) { B.place(V(REALM.dream.x - 3, REALM.dream.z + 38), 0); }
  const F = PEOPLE.DkFolvi; if (F) { F.gone = false; F.place(V(REALM.dream.x - 15, REALM.dream.z + 36), 0); }
}

// ---------------------------------------------------------------- interact / events
const _useThingDk = useThing;
useThing = function (it) {
  if (it.id && it.id.startsWith('dkLantern_')) {
    const L = DK.lanterns.find((l) => 'dkLantern_' + l.id === it.id); if (!L) return;
    if (L.lit) { toast(`The ${L.name} burns bright and warm.`); return; }
    if (dkQ() < 1) { toast('A great lantern, cold and dark. Something has eaten its light. Perhaps the Queen at the fountain knows why.'); return; }
    return dkStartWave(L);
  }
  if (it.id === 'dkGate') {
    if (dkQ() >= 5) { toast('The Morning Door stands open on a quiet meadow.'); return; }
    if (dkQ() < 4) { toast('A door-shaped keyhole stands in the meadow, with no door and no key. It is cold to the touch.'); return; }
    return dkOpenGate();
  }
  return _useThingDk(it);
};
const _scriptEventDk = scriptEvent;
scriptEvent = function (key, npc) {
  switch (key) {
    case 'DK_Start': dkStage(1, 'Journal updated: The Lanterns of Draumheim. Rekindle the three dream-lanterns.'); if (DK.hnoss) setTimeout(() => hnossSays('Hi! I\'m Hnoss. I\'ll light the way, that\'s what stars are for. Clockwork Quarter is west, the Starsea Pier east, the Thorn Garden south-west.'), 1200); return;
    case 'DK_BersiJoin': if (PEOPLE.DkBersi) { PEOPLE.DkBersi.mode = 'follow'; FLAGS.DK_BERSI = 1; toast('Sir Bersi of the Glass Shield joins you.'); } return;
    case 'DK_Gift': FLAGS.SILVER = flag('SILVER') + 60; FLAGS['DK_GIFT_' + (npc ? npc.id : 'x')] = 1; FLASK.n = FLASK.max; toast('+60 silver, and your mead flask is refilled.'); return;
    case 'DK_FolviKey': dkStage(4, 'Fölvi gives you the Shadow-Key. The Morning Door lies behind the castle.'); setTimeout(() => hnossSays('A door with no door? Only in Draumheim. Round the back of the castle, quick!'), 2500); return;
    case 'DK_Finale': dkFinale(npc); return;
  }
  return _scriptEventDk(key, npc);
};
const _onEnemyKilledDk = onEnemyKilled;
onEnemyKilled = function (e) {
  _onEnemyKilledDk(e);
  if (e === DK.rival) {
    COMBAT.boss = null; DK.rivalOn = false; dkStage(3, 'Fölvi drops to one knee. "Enough. Enough. Let me talk."');
    DK.revealT = 0.9;
  }
  if (e === DK.boss) {
    COMBAT.boss = null; for (const m of DK.moths) { scene.remove(m.s); } DK.moths.length = 0;
    dkStage(5, 'The Lantern-Eater bursts into a thousand sparks, and every light it swallowed flies home. Return to Queen Ljósa.');
    sparks(_v.set(e.pos.x, 3, e.pos.z).clone(), 160, [1.8, 1.4, 0.6]); REALM.finale = 8; shake(0.6);
    if (e.dkDeco) e.dkDeco.visible = false;
    setTimeout(() => hnossSays('You did it! Look, look at the sky!'), 2500);
  }
};

// ---------------------------------------------------------------- per-frame
function dkPlayerHere() { return typeof realmAt === 'function' && realmAt(player.pos.x, player.pos.z) === 'dream'; }
function updateDreamKeys(dt) {
  if (!DK.built) return;
  const t = COMBAT.now || TIME, here = dkPlayerHere();
  for (const g of DK.gears) g.g.rotation.z += g.sp * dt;
  if (DK.clockHands) { DK.clockHands[0].rotation.z -= dt * 0.6; DK.clockHands[1].rotation.z -= dt * 0.05; }
  if (DK.beam) DK.beam.rotation.y += dt * 0.5;
  if (DK.ship) { DK.ship.rotation.z = Math.sin(t * 0.7) * 0.03; DK.ship.position.y = 0.2 + Math.sin(t * 0.9) * 0.12; }
  if (DK.seaStars) DK.seaStars.material.opacity = 0.6 + 0.3 * Math.sin(t * 1.7);
  for (const d of DK.doors) { d.g.position.y = d.y + Math.sin(t * 0.8 + d.ph) * 0.5; d.g.rotation.z = Math.sin(t * 0.5 + d.ph) * 0.08; }
  if (DK.door) { DK.door.rotation.z = Math.sin(t * 0.4) * 0.02; DK.doorMat.opacity = DK.gateOpen ? 0.4 + 0.1 * Math.sin(t * 3) : dkQ() >= 4 ? 0.45 + 0.25 * Math.sin(t * 2.5) : 0.2; DK.doorMat.map.offset.x = (t * 0.05) % 1; }
  for (const L of DK.lanterns) {
    L.t += dt; L.cage.rotation.y += dt * (L.lit ? 0.6 : 0.1);
    const k = L.lit ? Math.min(1, L.t / 1.5) : 0, fl = 0.9 + 0.1 * Math.sin(t * 9 + L.pos.x);
    L.flame.material.color.setRGB(0.25 + 2.2 * k * fl, 0.2 + 1.6 * k * fl, 0.35 + 0.5 * k); L.flame.rotation.y += dt * 2;
    L.halo.material.opacity = 0.85 * k * fl; L.light.intensity = here ? 60 * k * fl : 0;
  }
  // the wave around a lantern
  if (DK.wave && DK.wave.foes.every((e) => e.dead)) { const L = DK.wave.L; DK.wave = null; dkLightLantern(L); }
  // the rival waits on the bridge once the lanterns are lit
  const q = dkQ(), p = player.pos;
  if (q === 2 && DK.rival && !DK.rival.dead && !DK.rivalOn && Math.hypot(p.x - DK.bridge.x, p.z - DK.bridge.z) < 22) dkFightRival();
  if (DK.revealT > 0 && (DK.revealT -= dt) <= 0) { const e = DK.rival; e.active = false; const F = PEOPLE.DkFolvi; if (F) { F.gone = false; F.pos.copy(e.pos); F.place(e.pos.clone(), Math.atan2(p.x - e.pos.x, p.z - e.pos.z)); F.ch.root.visible = true; } }
  if (DK.rivalOn && DK.rival && !DK.rival.dead) {
    COMBAT.boss = DK.rival; if (COMBAT.dead) { DK.rivalOn = false; DK.rival.active = false; COMBAT.boss = null; }
  }
  if (q === 2 && DK.rival && !DK.rivalOn && !DK.rival.dead) { DK.rival.active = true; DK.rival.ch.root.visible = true; if (!DK.rival.aggro) { DK.rival.pos.set(DK.bridge.x, DK.rival.pos.y, DK.bridge.z - 4); DK.rival.yaw = 0; } }
  // the boss: swarms of ember-moths, then wing-gusts and summoned Gloomlings
  const K = DK.boss;
  if (K && K.active && !K.dead) {
    COMBAT.boss = K; const half = K.hp < K.maxHp * 0.5;
    if (K.wings) { const f = Math.sin(t * (half ? 9 : 5)) * 0.5; K.wings[0].rotation.y = -0.35 - f; K.wings[1].rotation.y = 0.35 + f; }
    if (COMBAT.dead) { K.active = false; COMBAT.boss = null; DK.gateOpen = false; for (const m of DK.moths) scene.remove(m.s); DK.moths.length = 0; }
    DK.mothT -= dt;
    if (DK.mothT <= 0 && K.aggro) {
      DK.mothT = half ? 5 : 8; sfx('whoosh');
      for (let i = 0; i < (half ? 7 : 5); i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: 0xffb040, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(1.1);
        s.position.set(K.pos.x + rr(-2, 2), K.visY + K.T.height * 0.8 + rr(0, 1.5), K.pos.z + rr(-2, 2)); scene.add(s);
        DK.moths.push({ s, v: new THREE.Vector3(rr(-6, 6), rr(2, 6), rr(-6, 6)), life: 4.5 + i * 0.15 });
      }
    }
    if (half) {
      DK.summonT -= dt;
      if (DK.summonT <= 0) { DK.summonT = 22; for (let i = 0; i < 3; i++) { const a = rand() * TAU, e = dkFoe('dreamGloom', new THREE.Vector3(DK.arena.x + Math.cos(a) * 16, 0.2, DK.arena.z + Math.sin(a) * 16)); e.alertNow(); } toast('The Lantern-Eater shakes Gloomlings from its wings.'); }
      if (!DK.gust && K.state !== 'windup' && rand() < dt * 0.12) { DK.gust = { t: 0, c: K.pos.clone() }; telegraph(K.pos.clone(), 8, 1.1); }
    }
    if (!DK.intro && K.aggro) { DK.intro = true; }
  }
  if (DK.gust) { DK.gust.t += dt; if (DK.gust.t > 1.1) { const c = DK.gust.c; if (Math.hypot(p.x - c.x, p.z - c.z) < 8) heroHurt(22, c.x, c.z); sparks(_v.set(c.x, 1, c.z).clone(), 50, [0.6, 0.4, 1.0]); shake(0.35); sfx('whoosh'); DK.gust = null; } }
  for (let i = DK.moths.length - 1; i >= 0; i--) {
    const m = DK.moths[i]; m.life -= dt; const tgt = _v.set(p.x, p.y + 1.2, p.z), d = tgt.clone().sub(m.s.position), dl = d.length();
    m.v.lerp(d.normalize().multiplyScalar(11), Math.min(1, dt * 1.6)); m.s.position.addScaledVector(m.v, dt); m.s.material.rotation += dt * 4;
    if (dl < 1.2) { heroHurt(12, m.s.position.x, m.s.position.z); sparks(m.s.position, 10, [1.6, 0.9, 0.3]); m.life = 0; }
    if (m.life <= 0) { scene.remove(m.s); DK.moths.splice(i, 1); }
  }
  // Hnoss bobs by the Queen until the quest begins, then flies at your shoulder in Draumheim
  if (DK.hnoss) {
    const H = DK.hnoss, follow = q >= 1 && here;
    const tx = follow ? p.x + Math.sin(player.yaw - 0.9) * 1.7 : REALM.dream.x - 7, tz = follow ? p.z + Math.cos(player.yaw - 0.9) * 1.7 : REALM.dream.z + 38, ty = follow ? p.y + 2.1 : 2.6;
    if (follow && H.position.distanceTo(_v.set(tx, ty, tz)) > 30) H.position.set(tx, ty, tz);
    H.position.x += (tx - H.position.x) * Math.min(1, dt * 3); H.position.z += (tz - H.position.z) * Math.min(1, dt * 3); H.position.y += (ty + Math.sin(t * 2.4) * 0.2 - H.position.y) * Math.min(1, dt * 3);
    H.rotation.y = Math.sin(t * 1.3) * 0.6; H.children[0].rotation.z = Math.sin(t * 0.9) * 0.3; H.visible = here || H.position.distanceTo(p) < 120;
  }
  // quest-giver marks
  for (const g of DK.givers) {
    const n = PEOPLE[g.id]; let mark = '';
    if (g.id === 'DkQueen') mark = q === 0 ? '!' : q === 5 ? '?' : '';
    else if (g.id === 'DkFolvi') mark = q === 3 ? '?' : '';
    else if (!flag('DK_GIFT_' + g.id) && q >= 1) { const L = DK.lanterns.find((l) => l.id === { DkVigdis: 'cw', DkSaeunn: 'sp', DkDagny: 'tg' }[g.id]); mark = L && L.lit ? '?' : ''; }
    if (!n || n.gone || !mark || n.pos.distanceTo(p) > 70 || UI_STATE.dialog) { g.el.hidden = true; continue; }
    const s = project(_v.set(n.pos.x, n.visY + 2.35, n.pos.z)); if (!s.on) { g.el.hidden = true; continue; }
    g.el.hidden = false; g.el.textContent = mark; g.el.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -50%)`;
  }
}
function dkTarget() {
  const q = dkQ(), P = PEOPLE;
  if (q === 0) return P.DkQueen && P.DkQueen.pos;
  if (q === 1) { if (DK.wave) { const e = DK.wave.foes.find((x) => !x.dead); if (e) return e.pos; } let best = null, bd = 1e9; for (const L of DK.lanterns) { if (L.lit) continue; const d = L.pos.distanceTo(player.pos); if (d < bd) { bd = d; best = L.pos; } } return best; }
  if (q === 2) return DK.rivalOn && DK.rival ? DK.rival.pos : DK.bridge;
  if (q === 3) return P.DkFolvi && P.DkFolvi.pos;
  if (q === 4) return DK.boss && DK.boss.active && !DK.boss.dead ? DK.boss.pos : DK.gate;
  if (q === 5) return P.DkQueen && P.DkQueen.pos;
  return null;
}
const _questTargetDk = questTarget;
questTarget = function () { if (DK.built && dkPlayerHere() && dkQ() < 6 && (dkQ() > 0 || SIDE.track === 'dream')) { const t = dkTarget(); if (t) return t; } return _questTargetDk(); };
const _updateHudDk = updateHud;
updateHud = function (dt) {
  _updateHudDk(dt);
  const q = dkQ(), show = q >= 1 && q < 6 && (dkPlayerHere() || SIDE.track === 'dream');
  if (show) { const el = $('questSide'); el.hidden = false; el.textContent = `${DK_NAME}: ${dkCurrent()}`; }
};
const _toggleJournalDk = toggleJournal;
toggleJournal = function () {
  _toggleJournalDk(); if (!UI_STATE.journal || !dkQ()) return;
  const box = $('jSide'), q = dkQ(), li = document.createElement('li'); li.className = 'sq' + (q >= 6 ? ' done' : '');
  const head = document.createElement('div'); head.className = 'sqh'; head.textContent = DK_NAME + (q >= 6 ? ' · complete' : ''); li.appendChild(head);
  const ul = document.createElement('ul'); for (const [tx, ok] of dkObjectives()) { const o = document.createElement('li'); o.textContent = (ok ? '✓ ' : '○ ') + tx; o.className = ok ? 'ok' : ''; ul.appendChild(o); } li.appendChild(ul);
  if (q < 6) { const b = document.createElement('button'); b.className = 'trk'; b.textContent = SIDE.track === 'dream' ? 'Tracked' : 'Track'; b.disabled = SIDE.track === 'dream'; b.addEventListener('click', (ev) => { ev.stopPropagation(); SIDE.track = 'dream'; toggleJournal(); toggleJournal(); }); li.appendChild(b); }
  box.appendChild(li);
};
const _locationAtDk = locationAt;
locationAt = function (x, z) {
  if (DK.built && realmAt(x, z) === 'dream') {
    if (Math.hypot(x - DK.cw.x, z - DK.cw.z) < 40) return 'Draumheim · the Clockwork Quarter';
    if (Math.hypot(x - DK.sp.x - 15, z - DK.sp.z) < 50) return 'Draumheim · the Starsea Pier';
    if (Math.hypot(x - DK.tg.x, z - DK.tg.z) < 40) return 'Draumheim · the Thorn Garden';
    if (z - REALM.dream.z < -110) return 'Draumheim · the Morning Meadow';
  }
  return _locationAtDk(x, z);
};
const _updCombatHudDk = updateCombatHud;
updateCombatHud = function (dt) { try { updateDreamKeys(dt); } catch (e) { console.warn('dreamkeys', e && e.stack); } _updCombatHudDk(dt); };
const _buildCityDk = buildCity;
buildCity = function () { _buildCityDk(); try { if (REALM.built) buildDreamKeys(); } catch (e) { console.warn('dreamkeys build', e && e.stack); } };
const _setupSideDk = setupSideQuests;
setupSideQuests = function () { _setupSideDk(); try { spawnDreamFolk(); } catch (e) { console.warn('dream folk', e && e.stack); } };

// ---------------------------------------------------------------- dialogue
GRAPHS.DkQueen = { Id: 'DkQueen', Entries: [
  { Node: 'Q_DONE', Conditions: [C_('FlagAtLeast', 'DK_Q', 6)] },
  { Node: 'Q_TURN', Conditions: [C_('FlagAtLeast', 'DK_Q', 5)] },
  { Node: 'Q_ACTIVE', Conditions: [C_('FlagAtLeast', 'DK_Q', 1)] },
  { Node: 'Q0', Conditions: [] }], Nodes: [
  { Id: 'Q0', Speaker: 'NPC', Line: 'A traveller from the waking world, and with a sword shaped like a key. Then the old rhyme was true. I am Ljósa, and Draumheim is mine to keep. Our three great dream-lanterns have gone dark, one each night, and the dark is learning to walk.',
    Choices: [
      { Text: 'Tell me what to do, my Queen.', Tone: 'Oath', Next: 'Q_YES', Effects: [{ Type: 'Alignment', Axis: 'Honor', Value: 1 }] },
      { Text: 'What does "the dark is learning to walk" mean?', Tone: 'Rune', Next: 'Q_WHO' },
      { Text: 'Not now.', Tone: 'Neutral', Next: '' }] },
  { Id: 'Q_WHO', Speaker: 'NPC', Line: 'Where a light goes out, the shadow it threw stands up on its own. Small ones first, the Gloomlings, all eyes and feelers. Then the Dusk-Knights. Something in the meadow behind my castle is eating the light, and it grows with every lantern.',
    Choices: [{ Text: 'Then I\'ll light them again.', Tone: 'Oath', Next: 'Q_YES' }, { Text: 'Another time.', Tone: 'Neutral', Next: '' }] },
  { Id: 'Q_YES', Speaker: 'NPC', Line: 'Touch each lantern and the shadows will come for you. Beat them and the lantern will remember how to burn. The Clockwork Quarter lies west, the Starsea Pier east, the Thorn Garden south-west. Take Hnoss; she knows every street. And find Sir Bersi at the gate. He has been bored for a hundred years.', OnEnter: [C_('Event', 'DK_Start')], Next: '' },
  { Id: 'Q_ACTIVE', Speaker: 'NPC', Line: 'Every lantern you light, I feel it like a warm hand. Go on, key-bearer. Hnoss will show you the way.', Next: '' },
  { Id: 'Q_TURN', Speaker: 'NPC', Line: 'I saw the lights fly home over the castle. And Fölvi, the boy who carried the black key, stood with you at the end. Draumheim has a keeper again, and a new key. This one was made from the light you won back. It is yours, and so is our thanks, every night, for ever.', OnEnter: [C_('Event', 'DK_Finale')], Next: '' },
  { Id: 'Q_DONE', Speaker: 'NPC', Line: 'The lanterns burn, the doors in the Thorn Garden open on the sea, and the children have started a game called "Key-Bearer". You always win it.', Next: '' }] };
GRAPHS.DkBersi = { Id: 'DkBersi', Entries: [
  { Node: 'B_DONE', Conditions: [C_('FlagAtLeast', 'DK_Q', 6)] },
  { Node: 'B_WITH', Conditions: [C_('FlagAtLeast', 'DK_BERSI', 1)] },
  { Node: 'B_ASK', Conditions: [C_('FlagAtLeast', 'DK_Q', 1)] },
  { Node: 'B0', Conditions: [] }], Nodes: [
  { Id: 'B0', Speaker: 'NPC', Line: 'Halt! Ah, no, carry on, I only say that for practice. Sir Bersi of the Glass Shield, guard of the Dream-Gate. The Queen is at the wishing fountain, and she has a face on her like a snuffed candle. Go and see her.', Next: '' },
  { Id: 'B_ASK', Speaker: 'NPC', Line: 'Lanterns, is it? Gloomlings, Dusk-Knights, things with too many eyes? My shield was cut from a frozen moonbeam. Nothing gets through it. Well, almost nothing.',
    Choices: [{ Text: 'Ride with me, Sir Bersi.', Tone: 'Oath', Next: 'B_JOIN' }, { Text: 'Keep the gate safe.', Tone: 'Neutral', Next: '' }] },
  { Id: 'B_JOIN', Speaker: 'NPC', Line: 'At last! A hundred years of "halt". Lead on; I\'ll be the one shouting.', OnEnter: [C_('Event', 'DK_BersiJoin')], Next: '' },
  { Id: 'B_WITH', Speaker: 'NPC', Line: 'Shield up, key-bearer. If anything with feelers comes near you, it will have to talk to me first.', Next: '' },
  { Id: 'B_DONE', Speaker: 'NPC', Line: 'They\'ll write a song about us. I have asked for a verse about the shield.', Next: '' }] };
const dkHelper = (id, lantern, intro, hint, thanks) => ({ Id: id, Entries: [
  { Node: 'H_DONE', Conditions: [C_('FlagAtLeast', 'DK_GIFT_' + id, 1)] },
  { Node: 'H_THANK', Conditions: [C_('FlagAtLeast', 'DK_L_' + lantern, 1)] },
  { Node: 'H_HINT', Conditions: [C_('FlagAtLeast', 'DK_Q', 1)] },
  { Node: 'H0', Conditions: [] }], Nodes: [
  { Id: 'H0', Speaker: 'NPC', Line: intro, Next: '' },
  { Id: 'H_HINT', Speaker: 'NPC', Line: hint, Next: '' },
  { Id: 'H_THANK', Speaker: 'NPC', Line: thanks, OnEnter: [C_('Event', 'DK_Gift')], Next: '' },
  { Id: 'H_DONE', Speaker: 'NPC', Line: 'Light\'s holding. Thanks to you.', Next: '' }] });
GRAPHS.DkVigdis = dkHelper('DkVigdis', 'cw', 'Mind the gears. I built every lantern in Draumheim, and every gear in this quarter, and I\'m not having some shadow nibble on my best work.',
  'My lantern, in the middle of the square. Touch it and the Gloomlings will come out of the gutters. The big armoured one is a Dusk-Knight: wait for it to swing, then hit it where the plates don\'t meet.',
  'Listen to those gears sing again! Here, a lantern-wright\'s thanks: silver, and a flask of my own mead.');
GRAPHS.DkSaeunn = dkHelper('DkSaeunn', 'sp', 'Captain Sæunn of the Starsea. The lagoon is full of fallen stars, and my ship sails on them when the lantern burns. When it doesn\'t, we sit here and sulk.',
  'The Starsea Lantern stands at the head of the pier. There are more shadows by the water than anywhere else. Five or six at once. Keep your back to the rail.',
  'The lighthouse is turning again! Take this for your trouble. And if you ever want passage to anywhere, ask.');
GRAPHS.DkDagny = dkHelper('DkDagny', 'tg', 'I paint the doors! The ones in the air. Every one opens on somewhere different, but only when the Thorn Lantern is lit. Now they only open on dark.',
  'The Thorn Lantern is in the middle of the maze. Go through the gaps in the hedges. And don\'t step on the roses, they bite now.',
  'The doors are glowing! The yellow one opens on a beach! Here, I saved up my silver for whoever fixed it.');
GRAPHS.DkFolvi = { Id: 'DkFolvi', Entries: [
  { Node: 'F_DONE', Conditions: [C_('FlagAtLeast', 'DK_Q', 4)] },
  { Node: 'F0', Conditions: [] }], Nodes: [
  { Id: 'F0', Speaker: 'NPC', Line: 'I was the first key-bearer they called. Years ago. I came through the gate and the lanterns didn\'t light for me. So I went into the meadow to find out why, and the thing behind the Morning Door told me I could carry the dark instead. It gave me this key.',
    Choices: [
      { Text: 'It lied to you. Come and finish this with me.', Tone: 'Oath', Next: 'F_KEY', Effects: [{ Type: 'Alignment', Axis: 'Honor', Value: 2 }] },
      { Text: 'Give me the key and stay out of my way.', Tone: 'Crown', Next: 'F_KEY', Effects: [{ Type: 'Alignment', Axis: 'Ambition', Value: 2 }] }] },
  { Id: 'F_KEY', Speaker: 'NPC', Line: 'The Shadow-Key opens the Morning Door. The thing behind it eats light. Lanterns, stars, people\'s hopes. It\'s called Ljósæta. Hit the bright spots on its wings, and when it beats them, run. I\'ll be right behind you... once I can stand.', OnEnter: [C_('Event', 'DK_FolviKey')], Next: '' },
  { Id: 'F_DONE', Speaker: 'NPC', Line: 'The lanterns never lit for me. They lit for you. Maybe that\'s fine. Maybe I just carry the dark so nobody else has to.', Next: '' }] };

setTimeout(() => { if (window.__game) window.__game._dk = () => ({ DK, dkQ, dkLit, dkLightLantern, dkStartWave, dkFightRival, dkOpenGate, dkTarget, dkObjectives, PEOPLE, FLAGS, scriptEvent, useThing, WEAPONS, GEAR }); }, 0);
