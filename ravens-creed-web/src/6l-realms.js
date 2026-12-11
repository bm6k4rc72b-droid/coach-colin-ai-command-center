// ===== Two realms beyond the map, reached through doors at the edge of Valdrheim's square:
//  * the Dream-Gate opens on DRAUMHEIM, a fairytale park-city: a lantern-lit main street of pastel shopfronts, a hub
//    with a wishing fountain, a white castle of blue spires, a carousel, a great wheel of lights and fireworks by night;
//  * the Timeline Door opens on RAVENMOOR, Valdrheim a thousand winters on: a rain-black gothic metropolis of soot-dark
//    towers, sodium lamps, neon runes and a raven sigil thrown on the clouds, ruled by the Gutter-Reavers.
// Both are original designs. They sit far off the old map (x = +1600 and -1600) on their own ground. =====
const REALM = {
  dream: new THREE.Vector3(1600, 0, 0), raven: new THREE.Vector3(-1600, 0, 0), cur: null, saved: null,
  doors: {}, fw: [], fwT: 0, finale: 0, wheel: null, wheelLights: null, carousel: null, horses: [], castleGlow: null, dreamLight: null,
  ravenLight: null, beams: [], sigil: null, blimp: null, steam: null, foes: [], boss: null, bossDown: false, chest: false, built: false,
};
function realmAt(x, z) { if (Math.abs(z) < 260) { if (Math.abs(x - 1600) < 260) return 'dream'; if (Math.abs(x + 1600) < 260) return 'raven'; } return null; }
// the realms float on their own ground: the old map's terrain does not reach them
const _terrainHRealm = terrainH;
terrainH = function (x, z) { return x > 900 || x < -900 ? -40 : _terrainHRealm(x, z); };
// canvas helpers
function rcCanvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }
const DOT_TEX = rcCanvas(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const addMat = (rgb, o = 0.9) => new THREE.MeshBasicMaterial({ color: new THREE.Color(...rgb), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
function swirlTex(c1, c2) { return rcCanvas(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 4, 128, 128, 128); r.addColorStop(0, '#fff'); r.addColorStop(0.3, c1); r.addColorStop(0.8, c2); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 3; for (let k = 0; k < 6; k++) { g.beginPath(); for (let a = 0; a < 7; a += 0.05) { const rr2 = 8 + a * 16, x = 128 + Math.cos(a + k * 1.05) * rr2, y = 128 + Math.sin(a + k * 1.05) * rr2; a ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } }); }
// a ring of invisible walls round a realm
function realmFence(C, R) { for (const [x, z, hx, hz] of [[0, -R, R, 1], [0, R, R, 1], [-R, 0, 1, R], [R, 0, 1, R]]) addCollider(C.x + x, C.z + z, hx, hz, 0, -5, 30); }

// ---------------------------------------------------------------- the doors in Valdrheim
const DOOR_SPOTS = { dream: [64, 44, 2.6224], raven: [76, 46, 3.0090] }; // just north of the square where Bjorn wakes
function buildRealmDoors() {
  const DB = new Batch('doors'), iron = MAT.iron || new THREE.MeshStandardMaterial({ color: 0x3a3c40, metalness: 0.8, roughness: 0.45 });
  const stone = new THREE.MeshStandardMaterial({ color: 0xe8e2f0, map: TEX.rock, roughness: 0.6 }), gold = new THREE.MeshStandardMaterial({ color: 0xd8b050, metalness: 0.9, roughness: 0.3 });
  const mk = (id, [x, y, z, yaw], frameM, trimM, tex, label) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), L = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    for (const sd of [-1, 1]) { const [px, pz] = L(sd * 2.6, 0); B(DB, frameM, px, y, pz, 0.9, 6.2, 0.9, yaw, true); cyl(DB, trimM, px, y + 6.2, pz, 0.55, 0.0, 1.2, 8); }
    { const [px, pz] = L(0, 0); B(DB, frameM, px, y + 6.2, pz, 6.1, 0.8, 1.0, yaw, false); }
    const disc = new THREE.Mesh(new THREE.CircleGeometry(2.25, 48), new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    disc.position.set(x, y + 3.0, z); disc.rotation.y = yaw; disc.scale.set(1, 1.3, 1); scene.add(disc);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.12, 8, 48), trimM); ring.position.copy(disc.position); ring.rotation.y = yaw; ring.scale.set(1, 1.3, 1); scene.add(ring);
    const [ix, iz] = L(0, 2.2); REALM.doors[id] = { disc, ring, pos: new THREE.Vector3(x, y, z), out: new THREE.Vector3(ix, y, iz), yaw };
    INTERACT.push({ id: 'door_' + id, pos: new THREE.Vector3(x, y + 1, z), r: 3.4, label });
  };
  const [dx, dz, dyaw] = DOOR_SPOTS.dream, [rx, rz, ryaw] = DOOR_SPOTS.raven;
  mk('dream', [dx, groundAt(dx, dz, 99), dz, dyaw], stone, gold, swirlTex('#ffb8f0', '#6aa8ff'), 'Step through the Dream-Gate');
  mk('raven', [rx, groundAt(rx, rz, 99), rz, ryaw], iron, gold, swirlTex('#9a7aff', '#1a2a6a'), 'Open the Timeline Door');
  // the Timeline Door wears a great clock: its hands run backwards
  const rd = REALM.doors.raven, face = new THREE.Group(); face.position.set(rd.pos.x, rd.pos.y + 7.6, rd.pos.z); face.rotation.y = rd.yaw;
  face.add(new THREE.Mesh(new THREE.CircleGeometry(1.3, 40), new THREE.MeshStandardMaterial({ color: 0xf0e8d0, emissive: 0x6a5a30, emissiveIntensity: 0.6 })));
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, t = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.25, 0.05), gold); t.position.set(Math.sin(a) * 1.1, Math.cos(a) * 1.1, 0.03); t.rotation.z = -a; face.add(t); }
  const hand = (len, w) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, len, 0.04), new THREE.MeshStandardMaterial({ color: 0x111111 })); m.geometry.translate(0, len / 2, 0.06); face.add(m); return m; };
  rd.hands = [hand(0.95, 0.06), hand(0.65, 0.1)]; scene.add(face);
  DB.build(scene);
}

// ---------------------------------------------------------------- Draumheim
function buildDraumheim() {
  const C = REALM.dream, b = new Batch('draumheim'), P = (x, z) => [C.x + x, C.z + z];
  const cobble = new THREE.MeshStandardMaterial({ roughness: 0.85, map: rcCanvas(256, 256, (g) => { g.fillStyle = '#b9aea0'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const h = 170 + Math.random() * 40 | 0; g.fillStyle = `rgb(${h},${h - 10},${h - 22})`; g.beginPath(); g.roundRect(x * 32 + (y % 2) * 16 + 2, y * 32 + 2, 28, 28, 7); g.fill(); } }) });
  cobble.map.repeat.set(90, 90);
  const grass = new THREE.MeshStandardMaterial({ color: 0x5f9a46, roughness: 0.95, map: TEX.grass || null });
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, emissive: 0x000000 });
  const blueRoof = new THREE.MeshStandardMaterial({ color: 0x5b8fd6, map: TEX.roof, roughness: 0.5, metalness: 0.1 });
  const pinkRoof = new THREE.MeshStandardMaterial({ color: 0xd88aa8, map: TEX.roof, roughness: 0.5 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xe0b44c, metalness: 0.95, roughness: 0.25 });
  const green = new THREE.MeshStandardMaterial({ color: 0x24503a, metalness: 0.4, roughness: 0.5 });
  const warm = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.6, 0.9), toneMapped: false });
  REALM.castleGlow = white;
  // ground: cobbles in the park, lawns, and a ring of green hills and pines to close the world
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(440, 440), cobble); ground.rotation.x = -Math.PI / 2; ground.position.set(C.x, 0.01, C.z); ground.receiveShadow = true; scene.add(ground);
  addCollider(C.x, C.z, 220, 220, 0, -2, 0);
  realmFence(C, 205);
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, r = rr(215, 250), [x, z] = P(Math.cos(a) * r, Math.sin(a) * r); cyl(b, grass, x, -2, z, rr(30, 45), 2, rr(18, 40), 14); }
  for (let i = 0; i < 160; i++) { const a = rand() * TAU, r = rr(170, 215), [x, z] = P(Math.cos(a) * r, Math.sin(a) * r), h = rr(7, 14); cyl(b, MAT.darkWood || white, x, 0, z, 0.3, 0.2, h * 0.3, 6); cyl(b, green, x, h * 0.25, z, h * 0.32, 0, h, 8); }
  // lawns either side of the main street, with flower beds
  const flowerCols = [0xff7aa8, 0xffd24a, 0xa070ff, 0xff9a5a, 0xffffff];
  const fl = flowerCols.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, emissive: c, emissiveIntensity: 0.12 }));
  // ---- the arrival square and the gate home ----
  const arrive = P(0, 168);
  // ---- Main Street: pastel shopfronts with awnings, warm windows and lamp posts ----
  const pastels = [MAT.plasterRose, MAT.plasterSky, MAT.plasterCream, MAT.plasterOchre, MAT.plasterWhite].filter(Boolean);
  const awn = ['#e04a5a', '#3a7ad6', '#2a9a6a', '#d88a2a', '#8a4ad6'].map((c) => new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide, map: rcCanvas(64, 64, (g) => { g.fillStyle = '#fbf3e4'; g.fillRect(0, 0, 64, 64); g.fillStyle = c; for (let x = 0; x < 64; x += 16) g.fillRect(x, 0, 8, 64); }) }));
  let k = 0;
  for (let z = 150; z >= 54; z -= 12) for (const sd of [-1, 1]) {
    k++; const h = rr(7, 11), x = sd * 13.5, [bx, bz] = P(x, z), m = pastels[k % pastels.length];
    B(b, m, bx, 0, bz, 11, h, 11.2, 0, true);
    // gable roof along the street, a little overhang
    const roof = new THREE.CylinderGeometry(6.6, 6.6, 11.8, 3, 1); roof.rotateZ(Math.PI / 2); roof.rotateY(Math.PI / 2); roof.scale(1, 0.55, 1);
    b.add(k % 3 ? blueRoof : pinkRoof, roof, xform(bx, h + 1.6, bz, 0));
    // shop window, door and two upper windows facing the street, an awning over them
    const fx = bx - sd * 5.55;
    B(b, warm, fx, 0.9, bz - 2.2, 0.12, 2.0, 3.4, 0, false); B(b, MAT.darkWood || green, fx, 0, bz + 3, 0.14, 2.6, 1.4, 0, false);
    for (const dz of [-2.8, 2.8]) B(b, warm, fx, h - 3.2, bz + dz, 0.12, 1.6, 1.2, 0, false);
    b.add(awn[k % awn.length], new THREE.BoxGeometry(2.2, 0.06, 7.5), xform(fx - sd * 1.0, 3.2, bz - 1, 0, 0, sd * 0.35));
    // lamp post with a warm globe
    if (k % 2 === 0) { const [lx, lz] = P(sd * 7.4, z + 6); B(b, green, lx, 0, lz, 0.22, 4.2, 0.22, 0, true); b.add(warm, new THREE.SphereGeometry(0.42, 12, 8), xform(lx, 4.5, lz)); }
  }
  // bunting across the street
  const flagCols = flowerCols.map((c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
  for (let z = 144; z >= 60; z -= 24) for (let i = 0; i < 14; i++) { const t = i / 13, x = lerp(-7.2, 7.2, t), y = 5.6 - Math.sin(t * Math.PI) * 0.9, [fx, fz] = P(x, z); const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.3, 0, 0, 0.3, 0, 0, 0, -0.6, 0]), 3)); tri.computeVertexNormals(); b.add(flagCols[i % flagCols.length], tri, xform(fx, y, fz)); }
  // ---- the hub: a round plaza, flower beds and the wishing fountain ----
  const H = P(0, 20);
  { const lawn = new THREE.Mesh(new THREE.RingGeometry(16, 25, 64), grass); lawn.rotation.x = -Math.PI / 2; lawn.position.set(H[0], 0.03, H[1]); scene.add(lawn); }
  for (let i = 0; i < 260; i++) { const a = rand() * TAU, r = rr(17, 24.5); b.add(fl[i % fl.length], new THREE.SphereGeometry(0.22, 6, 4), xform(H[0] + Math.cos(a) * r, 0.18, H[1] + Math.sin(a) * r)); }
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; if (Math.abs(Math.sin(a)) > 0.97 || Math.abs(Math.cos(a)) > 0.97) continue; b.add(green, new THREE.SphereGeometry(1.1, 10, 8), xform(H[0] + Math.cos(a) * 25.6, 0.8, H[1] + Math.sin(a) * 25.6, 0, 0, 0, 1, 0.8, 1)); }
  cyl(b, white, H[0], 0, H[1], 6.5, 6.5, 0.9, 32); solidCyl(H[0], H[1], 6.5, 0, 0.9);
  cyl(b, white, H[0], 0.9, H[1], 1.0, 0.7, 2.6, 16); cyl(b, white, H[0], 3.5, H[1], 3.0, 2.8, 0.4, 24); cyl(b, white, H[0], 3.9, H[1], 0.5, 0.4, 2.2, 12); cyl(b, gold, H[0], 6.1, H[1], 1.4, 1.2, 0.3, 16);
  b.add(gold, new THREE.OctahedronGeometry(0.9), xform(H[0], 7.4, H[1]));
  const water = new THREE.Mesh(new THREE.CircleGeometry(6.2, 40), new THREE.MeshStandardMaterial({ color: 0x6ac0e8, roughness: 0.05, metalness: 0.2, emissive: 0x1a5070, emissiveIntensity: 0.5, transparent: true, opacity: 0.85 }));
  water.rotation.x = -Math.PI / 2; water.position.set(H[0], 0.82, H[1]); scene.add(water);
  INTERACT.push({ id: 'dreamWish', pos: new THREE.Vector3(H[0], 0.5, H[1] + 7), r: 3.2, label: 'Make a wish at the fountain' });
  // the Locksmith of Dreams sells the key-swords at a little stall
  const st = P(16, 34); B(b, MAT.plasterSky || white, st[0], 0, st[1], 5, 2.6, 3, 0, true); B(b, awn[1], st[0], 2.6, st[1], 5.6, 0.2, 3.6, 0, false); b.add(gold, new THREE.TorusGeometry(0.5, 0.08, 8, 20), xform(st[0], 3.4, st[1] + 1.9));
  INTERACT.push({ id: 'dreamShop', pos: new THREE.Vector3(st[0], 0, st[1] + 2.6), r: 3, label: 'Browse the Locksmith of Dreams' });
  // ---- the castle: a white curtain wall with round towers, a keep, and slender blue spires with gold tips ----
  const tower = (lx, lz, r, h, roofH, m = white, rm = blueRoof) => { const [x, z] = P(lx, lz); cyl(b, m, x, 0, z, r, r * 0.94, h, 20); solidCyl(x, z, r, 0, h); cyl(b, gold, x, h, z, r * 1.15, r * 1.15, 0.35, 20); cyl(b, rm, x, h + 0.35, z, r * 1.22, 0, roofH, 20); cyl(b, gold, x, h + 0.35 + roofH, z, 0.12, 0.02, 2.2, 6); b.add(gold, new THREE.SphereGeometry(0.28, 8, 6), xform(x, h + 0.5 + roofH, z)); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; b.add(warm, new THREE.BoxGeometry(0.7, 1.4, 0.2), xform(x + Math.sin(a) * r * 0.97, h * 0.7, z + Math.cos(a) * r * 0.97, a)); } };
  const wallZ = -45;
  for (const sd of [-1, 1]) { const [x, z] = P(sd * 20, wallZ); B(b, white, x, 0, z, 31, 12, 4, 0, true); for (let i = 0; i < 9; i++) B(b, white, x - 14 + i * 3.5, 12, z, 1.6, 1.4, 4.2, 0, false); }
  { const [x, z] = P(0, wallZ); B(b, white, x, 8.5, z, 9, 3.5, 4, 0, false); b.add(blueRoof, new THREE.CylinderGeometry(0, 6, 5, 4), xform(x, 14.5, z, Math.PI / 4)); B(b, gold, x, 7.8, z + 2.05, 6, 0.4, 0.1, 0, false); }
  for (const sd of [-1, 1]) { tower(sd * 36, wallZ, 5, 20, 13); tower(sd * 36, -80, 4.5, 22, 12); }
  for (const sd of [-1, 1]) { const [x, z] = P(sd * 36, -62.5); B(b, white, x, 0, z, 4, 12, 31, 0, true); }
  { const [x, z] = P(0, -96); B(b, white, x, 0, z, 76, 12, 4, 0, true); }
  // the keep and its spires
  { const [x, z] = P(0, -76); B(b, white, x, 0, z, 34, 24, 22, 0, true); for (let i = 0; i < 6; i++) for (const sd of [-1, 1]) B(b, warm, x - 14 + i * 5.6, 14, z + sd * 11.05, 1.4, 3.2, 0.12, 0, false); B(b, warm, x, 2.5, z + 11.05, 4, 6, 0.14, 0, false); }
  tower(0, -76, 7, 40, 26); tower(-12, -70, 3.2, 33, 15, white, pinkRoof); tower(12, -70, 3.2, 33, 15, white, pinkRoof);
  for (const [lx, lz] of [[-16, -66], [16, -66], [-16, -86], [16, -86]]) tower(lx, lz, 2.6, 28, 11);
  tower(-6, -86, 3.6, 46, 18); tower(7, -84, 2.4, 36, 13, white, pinkRoof); tower(-24, -74, 3, 18, 12); tower(24, -74, 3, 18, 12);
  // banners on the curtain wall
  for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) { const [x, z] = P(sd * (10 + i * 8), wallZ + 2.1); b.add(i % 2 ? pinkRoof : blueRoof, new THREE.PlaneGeometry(1.6, 5), xform(x, 8.4, z)); }
  // ---- the carousel ----
  const car = new THREE.Group(), [cx, cz] = P(-58, 12); car.position.set(cx, 0, cz); scene.add(car); REALM.carousel = car;
  cyl(b, white, cx, 0, cz, 10, 10, 0.6, 36); solidCyl(cx, cz, 10, 0, 0.6);
  cyl(b, gold, cx, 0.6, cz, 1.1, 1.1, 7.2, 16);
  const stripes = new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide, map: rcCanvas(256, 64, (g) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#f6e7f0' : '#e2507a'; g.fillRect(i * 16, 0, 16, 64); } }) });
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(11, 4.2, 32, 1, true), stripes); canopy.position.y = 9.6; car.add(canopy);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 1.2, 32, 1, true), gold); rim.position.y = 7.2; car.add(rim);
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 5), warm); l.position.set(Math.cos(a) * 11.05, 7.2, Math.sin(a) * 11.05); car.add(l); }
  const horseM = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.4 }), saddleM = [new THREE.MeshStandardMaterial({ color: 0xc23a5a, roughness: 0.5 }), new THREE.MeshStandardMaterial({ color: 0x3a6ac2, roughness: 0.5 })];
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU, r = i % 2 ? 6.8 : 8.6, hg = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 6.4, 6), gold);
    pole.position.set(Math.cos(a) * r, 3.9, Math.sin(a) * r); car.add(pole);
    hg.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 1.5), horseM), 0, 0, 0)); hg.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.9, 0.36), horseM), 0, 0.45, 0.72, -0.5)); hg.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.34, 0.68), horseM), 0, 0.92, 1.0, 0.3));
    for (const [lx, lz, rx] of [[-0.18, 0.6, -0.7], [0.18, 0.6, -0.4], [-0.18, -0.6, 0.5], [0.18, -0.6, 0.3]]) hg.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.8, 0.12), horseM), lx, -0.55, lz, rx));
    hg.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.6), saddleM[i % 2]), 0, 0.34, -0.1)); hg.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.5), gold), 0, 0.85, 0.75, -0.3));
    hg.position.set(Math.cos(a) * r, 2.4, Math.sin(a) * r); hg.rotation.y = -a; car.add(hg); REALM.horses.push({ g: hg, ph: i * 0.9 });
  }
  // ---- the great wheel of lights ----
  const [wx, wz] = P(62, -4), wheel = new THREE.Group(); wheel.position.set(wx, 27, wz); scene.add(wheel); REALM.wheel = wheel;
  for (const sd of [-1, 1]) for (const lx of [-7, 7]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 29, 8), white); leg.position.set(wx + lx * 0.5, 13.5, wz + sd * 2.2); leg.rotation.z = lx > 0 ? -0.24 : 0.24; scene.add(leg); }
  addCollider(wx, wz, 5, 3, 0, 0, 4);
  for (const sd of [-1, 1]) { const t = new THREE.Mesh(new THREE.TorusGeometry(22, 0.35, 8, 96), white); t.position.z = sd * 1.4; wheel.add(t); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, sp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 22, 5), white); sp.position.set(Math.cos(a) * 11, Math.sin(a) * 11, 0); sp.rotation.z = a - Math.PI / 2; wheel.add(sp); }
  REALM.gondolas = [];
  const gm = [new THREE.MeshStandardMaterial({ color: 0xe2507a, roughness: 0.5 }), new THREE.MeshStandardMaterial({ color: 0x4a8ad6, roughness: 0.5 }), new THREE.MeshStandardMaterial({ color: 0xf0c040, roughness: 0.5 })];
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, gd = new THREE.Group(); gd.add(at(new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.0, 1.6, 10), gm[i % 3]), 0, -1.6, 0)); gd.add(at(new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.8, 10), white), 0, -0.4, 0)); gd.position.set(Math.cos(a) * 22, Math.sin(a) * 22, 0); wheel.add(gd); REALM.gondolas.push(gd); }
  { const n = 96, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = i / n * TAU; p.set([Math.cos(a) * 22.4, Math.sin(a) * 22.4, 1.6], i * 3); } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.1, map: DOT_TEX, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); wheel.add(pts); REALM.wheelLights = pts; }
  // ---- the gate home, at the arrival square ----
  const gt = new THREE.Mesh(new THREE.CircleGeometry(2.25, 48), new THREE.MeshBasicMaterial({ map: swirlTex('#ffb8f0', '#6aa8ff'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  gt.position.set(arrive[0], 3, arrive[1] + 12); gt.scale.set(1, 1.3, 1); scene.add(gt); REALM.dreamHome = gt;
  for (const sd of [-1, 1]) { B(b, white, arrive[0] + sd * 2.7, 0, arrive[1] + 12, 0.9, 6.2, 0.9, 0, true); cyl(b, gold, arrive[0] + sd * 2.7, 6.2, arrive[1] + 12, 0.55, 0, 1.2, 8); }
  B(b, white, arrive[0], 6.2, arrive[1] + 12, 6.1, 0.8, 1.0, 0, false);
  INTERACT.push({ id: 'realmHome', pos: new THREE.Vector3(arrive[0], 0.5, arrive[1] + 10.5), r: 3.2, label: 'Step back through to Valdrheim' });
  REALM.dreamSpawn = new THREE.Vector3(arrive[0], 0, arrive[1]);
  // wisps: pastel motes drifting over the park
  { const n = 300, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p.set([C.x + rr(-120, 120), rr(1, 30), C.z + rr(-120, 180)], i * 3); const col = new THREE.Color().setHSL(rand(), 0.8, 0.7); c.set([col.r, col.g, col.b], i * 3); } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const w = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.6, map: DOT_TEX, vertexColors: true, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); scene.add(w); REALM.wisps = w; }
  // fireworks: a pool of bursts over the castle
  for (let i = 0; i < 8; i++) { const n = 120, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const m = new THREE.PointsMaterial({ size: 2.2, map: DOT_TEX, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); const p = new THREE.Points(g, m); p.frustumCulled = false; p.visible = false; scene.add(p); REALM.fw.push({ p, v: new Float32Array(n * 3), t: 9, life: 2.4 }); }
  const dl = new THREE.PointLight(0xffc8e8, 0, 60, 1.6); scene.add(dl); REALM.dreamLight = dl;
  b.build(scene);
}
function launchFirework() {
  const f = REALM.fw.find((x) => x.t >= x.life); if (!f) return;
  const C = REALM.dream, c = [C.x + rr(-45, 45), rr(70, 115), C.z + rr(-115, -55)], hue = rand(), P = f.p.geometry.attributes.position, Cc = f.p.geometry.attributes.color, n = P.count, sp = rr(16, 24), two = rand() < 0.35;
  for (let i = 0; i < n; i++) { const u = rr(-1, 1), a = rand() * TAU, s = Math.sqrt(1 - u * u), k = sp * rr(0.85, 1.05); P.setXYZ(i, c[0], c[1], c[2]); f.v.set([Math.cos(a) * s * k, u * k, Math.sin(a) * s * k], i * 3); const col = new THREE.Color().setHSL((hue + (two && i % 2 ? 0.5 : 0)) % 1, 1, 0.62); Cc.setXYZ(i, col.r * 2, col.g * 2, col.b * 2); }
  P.needsUpdate = Cc.needsUpdate = true; f.t = 0; f.life = rr(2.0, 2.8); f.p.visible = true; f.p.material.opacity = 1;
  if (Math.hypot(player.pos.x - C.x, player.pos.z - C.z) < 260) sfx('whoosh');
}

// ---------------------------------------------------------------- Ravenmoor
function buildRavenmoor() {
  const C = REALM.raven, b = new Batch('ravenmoor'), P = (x, z) => [C.x + x, C.z + z];
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x1c1d20, roughness: 0.22, metalness: 0.35, map: TEX.rock });
  const curb = new THREE.MeshStandardMaterial({ color: 0x55575c, roughness: 0.6, map: TEX.rock });
  // facades: soot-dark stone with a grid of windows, some of them lit
  const facade = (base, lit) => { const map = rcCanvas(512, 512, (g) => { g.fillStyle = base; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 2000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; g.fillRect(Math.random() * 512, Math.random() * 512, 3, 3); } g.fillStyle = 'rgba(0,0,0,0.35)'; for (let x = 0; x < 8; x++) g.fillRect(x * 64 + 60, 0, 4, 512); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = '#0b0c10'; g.beginPath(); g.moveTo(x * 64 + 18, y * 64 + 56); g.lineTo(x * 64 + 18, y * 64 + 22); g.quadraticCurveTo(x * 64 + 32, y * 64 + 8, x * 64 + 46, y * 64 + 22); g.lineTo(x * 64 + 46, y * 64 + 56); g.fill(); } });
    const em = rcCanvas(512, 512, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (Math.random() < lit) { const w = Math.random(); g.fillStyle = w < 0.7 ? '#ffb45a' : w < 0.9 ? '#ffe2a0' : '#8ab8ff'; g.beginPath(); g.moveTo(x * 64 + 20, y * 64 + 54); g.lineTo(x * 64 + 20, y * 64 + 23); g.quadraticCurveTo(x * 64 + 32, y * 64 + 11, x * 64 + 44, y * 64 + 23); g.lineTo(x * 64 + 44, y * 64 + 54); g.fill(); } });
    return new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 1.3, roughness: 0.75, metalness: 0.1 }); };
  const fac = [facade('#3b3a3c', 0.26), facade('#3a332e', 0.22), facade('#2e3238', 0.3)];
  const dark = new THREE.MeshStandardMaterial({ color: 0x24252a, roughness: 0.6, metalness: 0.3, map: TEX.rock });
  const copper = new THREE.MeshStandardMaterial({ color: 0x3f6a5c, roughness: 0.5, metalness: 0.6 });
  const sodium = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.3, 0.45), toneMapped: false });
  const red = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.2, 0.15), toneMapped: false });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(440, 440), asphalt); asphalt.map = asphalt.map && asphalt.map.clone(); if (asphalt.map) { asphalt.map.wrapS = asphalt.map.wrapT = THREE.RepeatWrapping; asphalt.map.repeat.set(60, 60); asphalt.map.needsUpdate = true; }
  ground.rotation.x = -Math.PI / 2; ground.position.set(C.x, 0.01, C.z); ground.receiveShadow = true; scene.add(ground);
  addCollider(C.x, C.z, 220, 220, 0, -2, 0);
  realmFence(C, 180);
  // a wall of far towers past the fence, so the city runs on into the rain
  for (let i = 0; i < 90; i++) { const a = i / 90 * TAU, r = rr(200, 260), [x, z] = P(Math.cos(a) * r, Math.sin(a) * r), w = rr(14, 26), h = rr(50, 160); B(b, fac[i % 3], x, 0, z, w, h, w, a, false, 32); }
  // blocks between avenues every 44 m; the Gallows Square is left open for the Hollow Mask
  const SQ = [0, -66]; REALM.ravenSquare = new THREE.Vector3(C.x + SQ[0], 0, C.z + SQ[1]);
  const towers = [];
  for (let i = -4; i < 4; i++) for (let j = -4; j < 4; j++) {
    const bx = i * 44 + 22, bz = j * 44 + 22, [x, z] = P(bx, bz);
    if (Math.hypot(bx - SQ[0], bz - SQ[1]) < 30 || Math.hypot(bx - 110, bz - 22) < 30 || (Math.abs(bx) < 30 && bz > 120)) { B(b, curb, x, 0, z, 33, 0.18, 33, 0, true, 4); continue; }
    B(b, curb, x, 0, z, 33, 0.18, 33, 0, true, 4);
    const r = rand(), d = Math.hypot(bx, bz), hk = Math.pow(clamp(1 - d / 230, 0.15, 1), 1.3), parts = r < 0.35 ? [[0, 0, 26, 26]] : r < 0.7 ? [[0, -7, 26, 11], [0, 7, 26, 11]] : [[-7, -7, 11, 11], [7, -7, 11, 11], [-7, 7, 11, 11], [7, 7, 11, 11]];
    for (const [ox, oz, w, dd] of parts) { const h = Math.round(rr(18, 40) + rr(30, 110) * hk * (parts.length === 1 ? 1 : 0.7)); towers.push([x + ox, z + oz, w, dd, h]); }
  }
  towers.forEach(([x, z, w, d, h], n) => {
    const m = fac[n % 3]; B(b, m, x, 0.18, z, w, h, d, 0, true, 32);
    // gothic ribs on the faces, a cornice, then a set-back crown
    for (const sd of [-1, 1]) { B(b, dark, x + sd * (w / 2 + 0.2), 0.18, z, 0.6, h, 0.9, 0, false); B(b, dark, x, 0.18, z + sd * (d / 2 + 0.2), 0.9, h, 0.6, 0, false); }
    B(b, dark, x, h, z, w + 1.2, 1.0, d + 1.2, 0, false);
    const kind = n % 5, w2 = w * 0.62, d2 = d * 0.62, h2 = h * 0.18;
    if (h > 50) { B(b, m, x, h + 1, z, w2, h2, d2, 0, false, 32); B(b, dark, x, h + 1 + h2, z, w2 + 0.8, 0.8, d2 + 0.8, 0, false); }
    const top = h > 50 ? h + 1.8 + h2 : h + 1;
    if (kind === 0 || kind === 3) { b.add(copper, new THREE.CylinderGeometry(0, Math.min(w2, d2) * 0.7, rr(14, 34), 4), xform(x, top + 10, z, Math.PI / 4)); }
    else if (kind === 1) { for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.add(dark, new THREE.CylinderGeometry(0, 1.2, 7, 4), xform(x + px * w2 * 0.4, top + 3.5, z + pz * d2 * 0.4)); }
    else if (kind === 2) { cyl(b, dark, x + w2 * 0.2, top, z, 2.2, 2.2, 4, 10); b.add(dark, new THREE.ConeGeometry(2.6, 2, 10), xform(x + w2 * 0.2, top + 5, z)); }
    else { B(b, dark, x, top, z, 0.3, 16, 0.3, 0, false); b.add(red, new THREE.SphereGeometry(0.4, 8, 6), xform(x, top + 16.2, z)); }
  });
  // sodium street lamps along every avenue
  for (let a = -176; a <= 176; a += 44) for (let t = -170; t <= 170; t += 22) for (const sd of [-1, 1]) {
    for (const [lx, lz] of [[a + sd * 7, t], [t, a + sd * 7]]) { if (Math.abs(lx) > 175 || Math.abs(lz) > 175) continue; const [x, z] = P(lx, lz); B(b, dark, x, 0, z, 0.2, 5.6, 0.2, 0, false); b.add(sodium, new THREE.BoxGeometry(0.5, 0.25, 0.9), xform(x, 5.6, z)); }
  }
  // neon signs in old runes and new words
  const words = ['MJÖÐ', 'HRAFN', 'KAFFI', 'NÓTT', 'ᚱᚨᚢᛖᚾ', 'GULL', 'BÍÓ', 'HÓTEL'], cols = ['#ff3aa0', '#2af0ff', '#ffd23a', '#9a5aff', '#ff5a3a', '#3aff8a'];
  for (let i = 0; i < 34; i++) { const t = towers[(i * 7) % towers.length]; if (!t) break; const [x, z, w, d] = t, sd = i % 2 ? 1 : -1, col = cols[i % cols.length], word = words[i % words.length];
    const tex = rcCanvas(256, 80, (g) => { g.fillStyle = 'rgba(0,0,0,0.85)'; g.fillRect(0, 0, 256, 80); g.font = 'bold 54px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = col; g.shadowBlur = 18; g.fillStyle = col; g.fillText(word, 128, 42); g.fillText(word, 128, 42); g.strokeStyle = col; g.lineWidth = 3; g.strokeRect(6, 6, 244, 68); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(7, 2.2), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true })); m.position.set(x, rr(5, 9), z + sd * (d / 2 + 0.6)); if (sd < 0) m.rotation.y = Math.PI; scene.add(m); }
  // the Gallows Square: a dead fountain, iron railings and a gibbet
  const [qx, qz] = P(...SQ); cyl(b, dark, qx, 0, qz, 5, 5, 1, 24); solidCyl(qx, qz, 5, 0, 1); cyl(b, dark, qx, 1, qz, 0.8, 0.5, 6, 10); b.add(dark, new THREE.ConeGeometry(1.6, 3, 8), xform(qx, 8.4, qz));
  B(b, dark, qx + 14, 0, qz - 8, 0.5, 7, 0.5, 0, true); B(b, dark, qx + 12.6, 7, qz - 8, 3.4, 0.4, 0.4, 0, false);
  REALM.ravenChest = new THREE.Vector3(qx - 10, 0, qz - 12); B(b, MAT.darkWood || dark, qx - 10, 0, qz - 12, 1.6, 1.0, 1.0, 0, true);
  INTERACT.push({ id: 'ravenChest', pos: REALM.ravenChest.clone(), r: 2.6, label: "Open the Hollow Mask's strongbox" });
  // the raven signal: a lamp on the tallest tower throws a raven sigil onto the clouds
  const tallest = towers.reduce((a, t) => (Math.hypot(t[0] - C.x, t[1] - C.z) < 120 && t[4] > (a ? a[4] : 0) ? t : a), null) || towers[0];
  const sigTex = rcCanvas(512, 512, (g) => { const r = g.createRadialGradient(256, 256, 40, 256, 256, 250); r.addColorStop(0, 'rgba(255,230,150,0.95)'); r.addColorStop(0.8, 'rgba(255,210,120,0.55)'); r.addColorStop(1, 'rgba(255,200,100,0)'); g.fillStyle = r; g.fillRect(0, 0, 512, 512); g.fillStyle = 'rgba(0,0,0,0.92)'; g.beginPath(); g.moveTo(256, 170); g.quadraticCurveTo(300, 200, 330, 240); g.lineTo(440, 200); g.lineTo(370, 280); g.lineTo(470, 300); g.lineTo(350, 320); g.quadraticCurveTo(300, 330, 290, 360); g.lineTo(300, 400); g.lineTo(256, 370); g.lineTo(212, 400); g.lineTo(222, 360); g.quadraticCurveTo(212, 330, 162, 320); g.lineTo(42, 300); g.lineTo(142, 280); g.lineTo(72, 200); g.lineTo(182, 240); g.quadraticCurveTo(212, 200, 256, 170); g.fill(); g.beginPath(); g.moveTo(256, 150); g.lineTo(285, 185); g.lineTo(256, 175); g.fill(); });
  const sig = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshBasicMaterial({ map: sigTex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
  sig.position.set(C.x + 20, 230, C.z - 120); sig.rotation.x = Math.PI / 2 - 0.35; scene.add(sig); REALM.sigil = sig;
  const from = new THREE.Vector3(tallest[0], tallest[4] + 3, tallest[1]), to = sig.position.clone(), len = from.distanceTo(to);
  const beamG = new THREE.CylinderGeometry(22, 1.2, len, 24, 1, true); beamG.translate(0, len / 2, 0);
  const beam = new THREE.Mesh(beamG, addMat([0.55, 0.48, 0.3], 0.22)); beam.position.copy(from); beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()); beam.material.fog = false; scene.add(beam); REALM.beams.push({ m: beam, fixed: true });
  for (let i = 0; i < 3; i++) { const t = towers[(i * 13 + 5) % towers.length], g = new THREE.CylinderGeometry(7, 0.6, 220, 16, 1, true); g.translate(0, 110, 0); const m = new THREE.Mesh(g, addMat([0.35, 0.4, 0.5], 0.12)); m.material.fog = false; m.position.set(t[0], t[4] + 2, t[1]); scene.add(m); REALM.beams.push({ m, ph: i * 2.1 }); }
  // the cloud deck the sigil lands on
  const cloud = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshBasicMaterial({ color: 0x0c0d12, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide, map: rcCanvas(256, 256, (g) => { g.fillStyle = '#888'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? 255 : 0},${Math.random() < 0.5 ? 255 : 0},255,0.05)`; g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 40, 0, TAU); g.fill(); } }) }));
  cloud.rotation.x = Math.PI / 2; cloud.position.set(C.x, 250, C.z); scene.add(cloud);
  // an airship drifts over the towers
  const blimp = new THREE.Group(); blimp.add(at(new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), dark), 0, 0, 0)); blimp.children[0].scale.set(7, 7, 22);
  blimp.add(at(new THREE.Mesh(new THREE.BoxGeometry(3, 2, 7), dark), 0, -7.6, 0)); blimp.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.5, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 2.0, 2.2), toneMapped: false })), 7.05, 0, 0)); blimp.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), red), 0, -8.8, 3));
  scene.add(blimp); REALM.blimp = blimp;
  // steam from the grates
  { const n = 220, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([C.x + (i % 11 - 5) * 44 + 3, rand() * 6, C.z + ((i * 7) % 9 - 4) * 44 - 3], i * 3); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const s = new THREE.Points(g, new THREE.PointsMaterial({ size: 3.2, map: DOT_TEX, color: 0x8a8f99, transparent: true, opacity: 0.22, depthWrite: false })); scene.add(s); REALM.steam = s; }
  // the timeline door home
  const home = P(0, 168), hd = new THREE.Mesh(new THREE.CircleGeometry(2.25, 48), new THREE.MeshBasicMaterial({ map: swirlTex('#9a7aff', '#1a2a6a'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  hd.position.set(home[0], 3, home[1] + 2); hd.scale.set(1, 1.3, 1); scene.add(hd); REALM.ravenHome = hd;
  for (const sd of [-1, 1]) B(b, dark, home[0] + sd * 2.7, 0, home[1] + 2, 0.9, 6.2, 0.9, 0, true); B(b, dark, home[0], 6.2, home[1] + 2, 6.1, 0.8, 1.0, 0, false);
  INTERACT.push({ id: 'realmHome', pos: new THREE.Vector3(home[0], 0.5, home[1]), r: 3.2, label: 'Step back through the Timeline Door' });
  REALM.ravenSpawn = new THREE.Vector3(home[0], 0.2, home[1] - 6);
  const rl = new THREE.PointLight(0xffa050, 0, 45, 1.5); scene.add(rl); REALM.ravenLight = rl;
  b.build(scene);
}

// ---------------------------------------------------------------- foes in Ravenmoor
Object.assign(ETYPES, {
  ravenThug: { ...ETYPES.cutthroat, name: 'Gutter-Reaver', hp: 70, xp: 45, sight: 24, look: { skin: 0xb08a70, hair: 0x111111, top: 0x1a1a1e, sleeve: 0x2a2a30, pants: 0x18181c, trim: 0xa02030, hood: 0x101014 } },
  ravenEnforcer: { ...ETYPES.wolfhead, name: 'Reaver Enforcer', hp: 150, xp: 80, sight: 24, look: { skin: 0xa07a60, hair: 0x1a1a1a, top: 0x2a2a30, sleeve: 0x3a3a40, pants: 0x1a1a20, trim: 0xc0a040, fur: 0x2a2626, beard: 0x2a2020 } },
  ravenBoss: { ...ETYPES.berserker, name: 'Krákuhaus, the Hollow Mask', hp: 950, dmg: 24, xp: 520, sight: 30, height: 2.3, posture: 320, boss: true, look: { skin: 0xd8d0c0, hair: 0x0a0a0a, top: 0x120e14, sleeve: 0x1e1822, pants: 0x0e0c10, trim: 0xd02030, fur: 0x1a1418, beard: 0x0a0a0a } },
});
Object.assign(CAST_FOE, { ravenThug: 'cutthroat', ravenEnforcer: 'wolfhead', ravenBoss: 'berserker' });

const _buildCityRealm = buildCity;
buildCity = function () {
  _buildCityRealm();
  try { buildRealmDoors(); } catch (e) { console.warn('realm doors', e && e.stack); }
  try { buildDraumheim(); } catch (e) { console.warn('Draumheim', e && e.stack); }
  try { buildRavenmoor(); REALM.built = true; } catch (e) { console.warn('Ravenmoor', e && e.stack); }
};
const _spawnEnemiesRealm = spawnEnemies;
spawnEnemies = function () {
  _spawnEnemiesRealm();
  if (!REALM.built) return;
  const C = REALM.raven, put = (type, x, z, respawn = true) => { const e = new Enemy(type, new THREE.Vector3(C.x + x, 0.2, C.z + z)); e.yaw = rand() * TAU; e.respawns = respawn; e.realm = 'raven'; REALM.foes.push(e); return e; };
  for (const [x, z] of [[0, 100], [6, 92], [-44, 66], [44, 66], [-6, 22], [8, 0], [-88, 0], [88, -22], [0, -22], [-44, -110], [44, -110]]) put('ravenThug', x, z);
  for (const [x, z] of [[-8, -48], [10, -50], [0, -84]]) put('ravenEnforcer', x, z);
  REALM.boss = put('ravenBoss', 0, -78, false);
};
const _useThingRealm = useThing;
useThing = function (it) {
  const go = (where) => {
    const into = where === 'dream' ? REALM.dreamSpawn : where === 'raven' ? REALM.ravenSpawn : null;
    fade(900, where === 'dream' ? 'Through the Dream-Gate…' : where === 'raven' ? 'A thousand winters pass in a heartbeat…' : 'Home to Valdrheim…', () => {
      if (into) { window.__game.teleport(into.x, into.z, into.y + 0.05); player.yaw = Math.PI; cam.yaw = 0; }
      else { const d = REALM.doors[REALM.cur] || REALM.doors.dream; window.__game.teleport(d.out.x, d.out.z); player.yaw = d.yaw; cam.yaw = d.yaw + Math.PI; }
    });
    sfx('rune');
  };
  if (it.id === 'door_dream') return go('dream');
  if (it.id === 'door_raven') return go('raven');
  if (it.id === 'realmHome') return go(null);
  if (it.id === 'dreamWish') { ENV.hour = 21.2; setWeather('clear', true); REALM.finale = 9; sfx('saga'); toast('You wish upon the fountain. The lanterns brighten, and the sky over the castle fills with fire.'); return; }
  if (it.id === 'dreamShop') { openShop('dream'); return; }
  if (it.id === 'ravenChest') {
    if (!REALM.bossDown) { toast('A strongbox under the gibbet, locked with three keys. The Hollow Mask carries them.'); return; }
    if (REALM.chest) { toast('The strongbox is empty.'); return; }
    REALM.chest = true; FLAGS.SILVER = flag('SILVER') + 400; FLAGS.RAVENMOOR = 1; for (const k of ['weapon:myrkvalykill', 'rune:blood', 'hero:shroud']) GEAR.owned.add(k);
    sfx('saga'); floatText(it.pos.clone().add(_v.set(0, 1.5, 0)), '+400 silver', 'silver');
    toast("The Hollow Mask's strongbox: 400 silver and Myrkvalykill, the Night-Key."); return;
  }
  return _useThingRealm(it);
};
SHOPS.dream = { title: 'The Locksmith of Dreams', sub: 'Keys for every lock in the world, and a few for locks that are not in it. Buy one and it is yours.', slots: ['weapon'] };
const _locationAtRealm = locationAt;
locationAt = function (x, z) {
  const r = realmAt(x, z);
  if (r === 'dream') return z - REALM.dream.z < -40 ? 'The Castle of Draumheim' : 'Draumheim · the Dream-Park';
  if (r === 'raven') return Math.hypot(x - REALM.ravenSquare.x, z - REALM.ravenSquare.z) < 30 ? 'Ravenmoor · the Gallows Square' : 'Ravenmoor · a thousand winters on';
  return _locationAtRealm(x, z);
};
function updateRealms(dt) {
  if (!REALM.built) return;
  const t = COMBAT.now || TIME, p = player.pos, here = realmAt(p.x, p.z), night = clamp(1 - ENV.daylight * 1.3, 0, 1);
  for (const id in REALM.doors) { const d = REALM.doors[id]; d.disc.rotation.z -= dt * 0.8; if (d.hands) { d.hands[0].rotation.z += dt * 2.4; d.hands[1].rotation.z += dt * 0.2; } }
  if (REALM.dreamHome) REALM.dreamHome.rotation.z -= dt * 0.8; if (REALM.ravenHome) REALM.ravenHome.rotation.z -= dt * 0.8;
  // entering and leaving: Ravenmoor is always night and always raining
  if (here !== REALM.cur) {
    if (REALM.cur === 'raven' && REALM.saved) { ENV.hour = REALM.saved.hour; setWeather(REALM.saved.weather, true); REALM.saved = null; }
    if (here === 'raven') { REALM.saved = { hour: ENV.hour, weather: ENV.weather }; setWeather('rain', true); toast('Ravenmoor. The fjord is gone under stone; the ravens never left.'); }
    if (here === 'dream') toast('Draumheim, where every lantern is lit for you.');
    REALM.cur = here;
  }
  if (here === 'raven') { ENV.hour = 23; if (ENV.weather !== 'rain' && ENV.weather !== 'storm') setWeather('rain', true); }
  if (here && p.y < -6) { const s = here === 'dream' ? REALM.dreamSpawn : REALM.ravenSpawn; window.__game.teleport(s.x, s.z, s.y + 0.05); }
  if (here === 'dream' || Math.abs(p.x - REALM.dream.x) < 400) {
    REALM.carousel.rotation.y += dt * 0.45; for (const h of REALM.horses) h.g.position.y = 2.4 + Math.sin(t * 1.8 + h.ph) * 0.45;
    REALM.wheel.rotation.z += dt * 0.07; for (const g of REALM.gondolas) g.rotation.z = -REALM.wheel.rotation.z;
    const L = REALM.wheelLights.geometry.attributes.color; for (let i = 0; i < L.count; i++) { const c = new THREE.Color().setHSL((i / L.count + t * 0.08) % 1, 1, 0.5 + 0.2 * Math.sin(t * 4 + i * 0.6)); L.setXYZ(i, c.r * 2, c.g * 2, c.b * 2); } L.needsUpdate = true;
    // the castle washes through pastel light by night
    const hue = (t * 0.03) % 1, cg = new THREE.Color().setHSL(hue, 0.7, 0.5); REALM.castleGlow.emissive.copy(cg).multiplyScalar(0.35 * night);
    REALM.wisps.rotation.y = Math.sin(t * 0.05) * 0.05; REALM.wisps.position.y = Math.sin(t * 0.4) * 0.6;
    REALM.dreamLight.position.set(p.x, p.y + 7, p.z); REALM.dreamLight.intensity = here === 'dream' ? 40 * night + 6 : 0;
    REALM.finale = Math.max(0, REALM.finale - dt);
    REALM.fwT -= dt; if ((night > 0.4 || REALM.finale > 0) && here === 'dream' && REALM.fwT <= 0) { launchFirework(); REALM.fwT = REALM.finale > 0 ? rr(0.15, 0.4) : rr(0.6, 1.7); }
    for (const f of REALM.fw) { if (f.t >= f.life) { f.p.visible = false; continue; } f.t += dt; const P = f.p.geometry.attributes.position; for (let i = 0; i < P.count; i++) { f.v[i * 3 + 1] -= 7 * dt; const dr = 1 - 1.1 * dt; f.v[i * 3] *= dr; f.v[i * 3 + 1] *= dr; f.v[i * 3 + 2] *= dr; P.setXYZ(i, P.getX(i) + f.v[i * 3] * dt, P.getY(i) + f.v[i * 3 + 1] * dt, P.getZ(i) + f.v[i * 3 + 2] * dt); } P.needsUpdate = true; f.p.material.opacity = 1 - Math.pow(f.t / f.life, 2); f.p.material.size = 2.2 * (1 - f.t / f.life * 0.5); }
  } else if (REALM.dreamLight) REALM.dreamLight.intensity = 0;
  if (here === 'raven') {
    for (const bm of REALM.beams) if (!bm.fixed) bm.m.rotation.set(Math.sin(t * 0.3 + bm.ph) * 0.35, 0, Math.cos(t * 0.23 + bm.ph) * 0.35);
    REALM.blimp.position.set(REALM.raven.x + Math.cos(t * 0.02) * 120, 150, REALM.raven.z + Math.sin(t * 0.02) * 120); REALM.blimp.rotation.y = -t * 0.02;
    const S = REALM.steam.geometry.attributes.position; for (let i = 0; i < S.count; i++) { let y = S.getY(i) + dt * rr(1, 2.4); if (y > 9) y = 0; S.setY(i, y); } S.needsUpdate = true;
    REALM.ravenLight.position.set(p.x, p.y + 7, p.z); REALM.ravenLight.intensity = 30;
    const K = REALM.boss; if (K && !K.dead && Math.hypot(p.x - REALM.ravenSquare.x, p.z - REALM.ravenSquare.z) < 30) { if (!K.aggro) { K.alertNow(); toast('Krákuhaus, the Hollow Mask, steps out from under the gibbet.'); } COMBAT.boss = K; }
    if (K && K.dead && !REALM.bossDown) { REALM.bossDown = true; sfx('saga'); toast('The Hollow Mask falls. His strongbox under the gibbet is yours.'); }
  } else if (REALM.ravenLight) REALM.ravenLight.intensity = 0;
  // tint the reavers once their cast models land
  for (const e of REALM.foes) if (e.ch.model && !e._tint) { e._tint = true; if (e.mat && e.mat.color) e.mat.color.setRGB(...(e === REALM.boss ? [0.55, 0.5, 0.6] : [0.62, 0.6, 0.66])); if (e === REALM.boss) e.ch.root.scale.setScalar(1.08); }
}
const _updHudRealm = updateCombatHud;
updateCombatHud = function (dt) { try { updateRealms(dt); } catch (e) { console.warn('realms', e); } _updHudRealm(dt); };
setTimeout(() => { if (window.__game) window.__game._rm = () => ({ REALM, realmAt, launchFirework }); }, 0);
