// ===== GALDRAHÖLL, the Hall of Spells: a third realm behind a star-gate in Valdrheim's square.
// A snowy village street of crooked, lamp-lit houses (Galdragata) runs down to a black lake. A long arched
// bridge crosses the water to a towered school-castle of galdr-singers, with a great hall of floating
// candles under an enchanted night ceiling, an armillary sphere turning in the courtyard and broom-riders
// circling the spires. Under the castle lies the Undercroft: cells, a potion vault, a crypt and the
// wyrm-skull vault of Ormvaldr, the Hollow Magister. An original design. =====
const GAL = {
  C: new THREE.Vector3(2600, 0, 0), U: new THREE.Vector3(2600, 0, 560), built: false, under: false, saved: null,
  candles: null, candleBase: [], flames: null, lakeLights: null, riders: [], sphere: null, torches: null, bubbles: null,
  light: null, foes: [], boss: null, bossDown: false, chest: false, spawn: null, downOut: null, upOut: null,
};
const inUndercroft = (x, z) => Math.abs(x - GAL.U.x) < 200 && Math.abs(z - GAL.U.z) < 200;
const _realmAtGal = realmAt;
realmAt = function (x, z) { if ((Math.abs(x - GAL.C.x) < 300 && Math.abs(z - GAL.C.z) < 300) || inUndercroft(x, z)) return 'galdra'; return _realmAtGal(x, z); };

const galRep = (tex, rx, ry) => { if (!tex) return null; const t = tex.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.needsUpdate = true; return t; };
// a gable roof: a triangle w wide and h tall, run d long (ridge along local z)
function galGable(b, mat, x, y, z, w, d, h, ry = 0, tilt = 0) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); scaleUV(g, 0.25, 0.25);
  b.add(mat, g, xform(x, y, z, ry, 0, tilt));
}
// a wall from (x0,z0) to (x1,z1)
function galWall(b, mat, x0, z0, x1, z1, h, th, col = true, y0 = 0) { const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz); return B(b, mat, (x0 + x1) / 2, y0, (z0 + z1) / 2, L + th, h, th, Math.atan2(-dz, dx), col, 3); }
function galLitMat(draw, rgb = [1.6, 1.05, 0.5]) { return new THREE.MeshBasicMaterial({ map: rcCanvas(128, 256, draw), color: new THREE.Color(...rgb), toneMapped: false, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }); }
const galArchWin = (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(8, h - 6); g.lineTo(8, w / 2); g.arc(w / 2, w / 2, w / 2 - 8, Math.PI, 0); g.lineTo(w - 8, h - 6); g.fill(); g.fillStyle = 'rgba(60,40,20,1)'; g.fillRect(w / 2 - 3, 20, 6, h); for (let y = 70; y < h; y += 46) g.fillRect(8, y, w - 16, 5); };
function galSign(text, col = '#f0d890', bg = '#2a1c14') {
  const t = rcCanvas(512, 128, (g) => { g.fillStyle = bg; g.fillRect(0, 0, 512, 128); g.strokeStyle = col; g.lineWidth = 6; g.strokeRect(8, 8, 496, 112); g.font = 'bold 46px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 6; g.fillText(text, 256, 66); });
  return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.8, side: THREE.DoubleSide });
}

// ---------------------------------------------------------------- the star-gate in Valdrheim
const GAL_DOOR = [52, 41, 2.75];
function buildGaldraDoor() {
  const DB = new Batch('galdoor'), [x0, z0, yaw] = GAL_DOOR, y = groundAt(x0, z0, 99);
  const stone = new THREE.MeshStandardMaterial({ color: 0x3a3550, map: TEX.rock, roughness: 0.6 }), gold = new THREE.MeshStandardMaterial({ color: 0xd8c070, metalness: 0.9, roughness: 0.3 });
  const c = Math.cos(yaw), s = Math.sin(yaw), L = (lx, lz) => [x0 + lx * c + lz * s, z0 - lx * s + lz * c];
  for (const sd of [-1, 1]) { const [px, pz] = L(sd * 2.6, 0); B(DB, stone, px, y, pz, 0.9, 6.2, 0.9, yaw, true); DB.add(gold, new THREE.OctahedronGeometry(0.5), xform(px, y + 6.9, pz, yaw)); }
  { const [px, pz] = L(0, 0); B(DB, stone, px, y + 6.2, pz, 6.1, 0.8, 1.0, yaw, false); }
  const disc = new THREE.Mesh(new THREE.CircleGeometry(2.25, 48), new THREE.MeshBasicMaterial({ map: swirlTex('#ffe39a', '#3a2a8a'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  disc.position.set(x0, y + 3.0, z0); disc.rotation.y = yaw; disc.scale.set(1, 1.3, 1); scene.add(disc);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.12, 8, 48), gold); ring.position.copy(disc.position); ring.rotation.y = yaw; ring.scale.set(1, 1.3, 1); scene.add(ring);
  // a crescent moon and three stars over the arch
  const moon = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.16, 8, 24, Math.PI * 1.3), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.8, 1.1), toneMapped: false }));
  moon.position.set(x0, y + 8.0, z0); moon.rotation.set(0, yaw, 2.2); scene.add(moon);
  const [ix, iz] = L(0, 2.2); REALM.doors.galdra = { disc, ring, pos: new THREE.Vector3(x0, y, z0), out: new THREE.Vector3(ix, y, iz), yaw };
  INTERACT.push({ id: 'door_galdra', pos: new THREE.Vector3(x0, y + 1, z0), r: 3.4, label: 'Step through the Star-Gate' });
  DB.build(scene);
}

// ---------------------------------------------------------------- the village, the lake and the castle
function buildGaldraholl() {
  const C = GAL.C, b = new Batch('galdra'), P = (x, z) => [C.x + x, C.z + z];
  const stoneM = std(TEX.brick, 0x9a948c), stoneD = std(TEX.brick, 0x6c6862), slate = std(TEX.roof, 0x3e4656, 0.7), snow = MAT.snowRock || std(TEX.snow, 0xffffff);
  const cobble = std(TEX.cobble, 0xb0a898), grassM = std(galRep(TEX.snow || TEX.grass, 90, 45), 0xb8c0cc, 0.95), snowRoof = std(TEX.snow, 0xf2f5fa, 0.8);
  const timber = rcCanvas(256, 256, (g) => { g.fillStyle = '#e6dcc6'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(90,70,40,${Math.random() * 0.08})`; g.fillRect(Math.random() * 256, Math.random() * 256, 4, 4); } g.fillStyle = '#3a2618'; g.fillRect(0, 0, 256, 14); g.fillRect(0, 122, 256, 12); g.fillRect(0, 0, 14, 256); g.fillRect(121, 0, 14, 256); g.lineWidth = 11; g.strokeStyle = '#3a2618'; g.beginPath(); g.moveTo(14, 122); g.lineTo(121, 14); g.moveTo(135, 14); g.lineTo(242, 122); g.moveTo(14, 134); g.lineTo(121, 242); g.stroke(); });
  const houseM = [new THREE.MeshStandardMaterial({ map: timber, color: 0xffffff, roughness: 0.9 }), new THREE.MeshStandardMaterial({ map: timber, color: 0xd8c8f0, roughness: 0.9 }), new THREE.MeshStandardMaterial({ map: timber, color: 0xf0d0b0, roughness: 0.9 })];
  const houseWin = galLitMat((g) => { g.clearRect(0, 0, 128, 256); g.fillStyle = '#fff'; g.fillRect(10, 10, 108, 236); g.fillStyle = '#2a1a10'; g.fillRect(60, 10, 8, 236); g.fillRect(10, 124, 108, 8); }, [1.7, 1.1, 0.5]);
  const hallWin = galLitMat((g) => galArchWin(g, 128, 256), [1.8, 1.2, 0.55]);
  const iron = MAT.metal, gold = MAT.gold || new THREE.MeshStandardMaterial({ color: 0xd8b050, metalness: 0.9, roughness: 0.3 }), wood = MAT.darkWood, lantern = MAT.lantern;
  const pineM = std(null, 0x1d3526, 0.9), trunkM = MAT.bark || MAT.timber;

  // ground: the village shore, the lake bed under dark water, the castle shore
  const gv = new THREE.Mesh(new THREE.PlaneGeometry(440, 205), grassM); gv.rotation.x = -Math.PI / 2; gv.position.set(C.x, 0.01, C.z + 117.5); gv.receiveShadow = true; scene.add(gv);
  const gc = new THREE.Mesh(new THREE.PlaneGeometry(440, 145), grassM); gc.rotation.x = -Math.PI / 2; gc.position.set(C.x, 0.01, C.z - 147.5); gc.receiveShadow = true; scene.add(gc);
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(440, 90), std(TEX.rock, 0x2a2e30)); bed.rotation.x = -Math.PI / 2; bed.position.set(C.x, -4, C.z - 30); scene.add(bed);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(440, 90), new THREE.MeshStandardMaterial({ color: 0x0e1a26, roughness: 0.06, metalness: 0.7, transparent: true, opacity: 0.92 })); water.rotation.x = -Math.PI / 2; water.position.set(C.x, -2.4, C.z - 30); scene.add(water);
  addCollider(C.x, C.z, 220, 220, 0, -2, 0);
  realmFence(C, 190);
  // shore embankments and low parapets keep feet out of the lake
  for (const z of [15, -75]) { B(b, stoneD, C.x, -4, C.z + z, 440, 4, 1.4, 0, false, 3); for (const sd of [-1, 1]) B(b, stoneM, C.x + sd * 98, 0, C.z + z + (z > 0 ? -0.4 : 0.4), 184, 1.1, 0.8, 0, true, 3); }
  // the bridge: a stone deck on arches, lanterns on its parapets
  { const [bx] = P(0, 0); B(b, stoneM, bx, -1.2, C.z - 30, 12, 1.2, 92, 0, false, 3);
    for (const sd of [-1, 1]) B(b, stoneM, bx + sd * 6.3, 0, C.z - 30, 0.8, 1.2, 92, 0, true, 3);
    for (let z = 7.5; z > -75; z -= 15) { B(b, stoneD, bx, -4.2, C.z + z, 10, 3.2, 3, 0, false, 3); }
    for (let z = 0; z > -75; z -= 15) b.add(stoneD, new THREE.TorusGeometry(6, 0.9, 6, 18, Math.PI), xform(bx, -7.4, C.z + z, Math.PI / 2, 0, 0, 1, 1, 1.4));
    for (let z = 10; z > -75; z -= 12) for (const sd of [-1, 1]) { B(b, iron, bx + sd * 6.3, 1.2, C.z + z, 0.15, 2.2, 0.15, 0, false); b.add(lantern, new THREE.BoxGeometry(0.4, 0.55, 0.4), xform(bx + sd * 6.3, 3.6, C.z + z)); } }

  // ---------- Galdragata: the village street
  { const st = [P(0, 0)[0], C.z + 100]; B(b, cobble, st[0], 0, st[1], 9, 0.06, 170, 0, false, 3);
    const signs = { 100: ['VÍGDÍS · WANDWRIGHT', '#b8e0ff', '#141a30'], 124: ['THE GILDED CAULDRON', '#ffd070', '#2a1810'], 76: ['HUNANGSBÚÐ · SWEETS', '#ffb0d0', '#2a1020'], 52: ['UGLUHÚS · OWLERY', '#d8e8c0', '#1a2014'] };
    let n = 0;
    for (let z = 160; z >= 30; z -= 12) for (const sd of [-1, 1]) {
      n++; if (z === 88 && sd > 0) continue; // an alley down to the shore
      const w = rr(8.5, 10.5), d = rr(8, 10), h = rr(6.5, 10.5), x = C.x + sd * (5 + d / 2 + 0.5), zz = C.z + z, m = houseM[n % 3], tilt = rr(-0.035, 0.035);
      b.add(m, boxGeo(d, h, w, 8), xform(x, h / 2, zz, 0, 0, tilt)); addCollider(x, zz, d / 2, w / 2, 0, 0, h);
      galGable(b, n % 2 ? slate : snowRoof, x - tilt * h * 0.5, h, zz, w + 1.0, d + 1.4, rr(4.5, 6.5), Math.PI / 2, tilt);
      B(b, stoneD, x - sd * 1.5, h, zz + w * 0.3, 1.1, 5.5, 1.1, 0, false);
      // windows and a door on the street face
      const fx = x - sd * (d / 2 + 0.04);
      for (const wz of [-w * 0.28, w * 0.28]) { b.add(houseWin, new THREE.PlaneGeometry(1.3, 1.9), xform(fx, h * 0.68, zz + wz, sd > 0 ? -Math.PI / 2 : Math.PI / 2)); if (rand() < 0.7) b.add(houseWin, new THREE.PlaneGeometry(1.2, 1.6), xform(fx, 2.0, zz + wz, sd > 0 ? -Math.PI / 2 : Math.PI / 2)); }
      B(b, wood, fx, 0, zz, 0.12, 2.6, 1.4, 0, false);
      const sg = signs[z]; if (sg && sd < 0) { const sm = galSign(sg[0], sg[1], sg[2]); b.add(sm, new THREE.BoxGeometry(0.1, 0.9, 3.6), xform(fx - sd * 1.6, 3.6, zz)); B(b, iron, fx - sd * 0.8, 4.1, zz, 1.6, 0.1, 0.1, 0, false); }
    }
    // the wandwright's window: three staves float in a blue glow
    GAL.wand = new THREE.Vector3(C.x - 4.2, 0.5, C.z + 100);
    INTERACT.push({ id: 'galdraShop', pos: GAL.wand.clone(), r: 3.0, label: "Enter Vígdís's wand-shop" });
    // lamps
    for (let z = 166; z >= 26; z -= 14) for (const sd of [-1, 1]) { const x = C.x + sd * 4.4; B(b, iron, x, 0, C.z + z, 0.18, 4.2, 0.18, 0, true); b.add(lantern, new THREE.BoxGeometry(0.5, 0.7, 0.5), xform(x, 4.5, C.z + z)); b.add(iron, new THREE.ConeGeometry(0.45, 0.4, 4), xform(x, 5.05, C.z + z, Math.PI / 4)); } }

  // pines, and mountains past the fence
  for (let i = 0; i < 340; i++) {
    const a = rand() * TAU, r = rr(40, 330), lx = Math.cos(a) * r, lz = Math.sin(a) * r;
    if (Math.abs(lx) < 26 && lz > 10) continue; if (lz < 18 && lz > -78) continue; if (Math.abs(lx) < 80 && lz < -70 && lz > -210) continue; if (Math.abs(lx) < 10) continue;
    const [x, z] = P(lx, lz), h = rr(8, 17); cyl(b, trunkM, x, 0, z, 0.35, 0.25, 2, 6); b.add(pineM, new THREE.ConeGeometry(h * 0.3, h, 7), xform(x, 1.5 + h / 2, z)); b.add(snow, new THREE.ConeGeometry(h * 0.12, h * 0.25, 7), xform(x, 1.5 + h * 0.9, z));
    if (r < 185) addCollider(x, z, 0.5, 0.5, 0, 0, 6);
  }
  for (let i = 0; i < 46; i++) { const a = i / 46 * TAU + rr(-0.05, 0.05), r = rr(300, 380), [x, z] = P(Math.cos(a) * r, Math.sin(a) * r), h = rr(70, 160), w = Math.min(80, h * rr(0.4, 0.55)); b.add(stoneD, new THREE.ConeGeometry(w, h, 7), xform(x, h / 2 - 4, z, rand())); b.add(snow, new THREE.ConeGeometry(w * 0.36, h * 0.36, 7), xform(x, h * 0.82 - 4, z, rand())); }

  // ---------- the castle
  const tower = (x, z, r, h, roofH, slits = 6) => {
    cyl(b, stoneM, x, 0, z, r, r * 0.94, h, 16); solidCyl(x, z, r, 0, h);
    cyl(b, stoneD, x, h - 0.4, z, r + 0.7, r + 0.7, 1.2, 16);
    b.add(slate, new THREE.ConeGeometry(r * 1.3, roofH, 16), xform(x, h + 0.8 + roofH / 2, z));
    b.add(gold, new THREE.SphereGeometry(0.4, 8, 6), xform(x, h + 0.8 + roofH, z));
    for (let k = 0; k < slits; k++) { const a = k / slits * TAU + 0.3, yy = h * (0.35 + 0.5 * ((k * 7) % slits) / slits); b.add(hallWin, new THREE.PlaneGeometry(0.9, 1.9), xform(x + Math.sin(a) * (r + 0.05), yy, z + Math.cos(a) * (r + 0.05), a)); }
  };
  const wallTop = (x0, z0, x1, z1, h, th) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(L / 2.6); for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; B(b, stoneM, x, h, z, 1.3, 1.4, 1.3, Math.atan2(-(z1 - z0), x1 - x0), false); } };
  const CX = C.x, CZ = C.z, H = 14;
  // curtain walls with a gate
  galWall(b, stoneM, CX - 70, CZ - 80, CX - 5, CZ - 80, H, 3); galWall(b, stoneM, CX + 5, CZ - 80, CX + 70, CZ - 80, H, 3);
  galWall(b, stoneM, CX - 70, CZ - 80, CX - 70, CZ - 200, H, 3); galWall(b, stoneM, CX + 70, CZ - 80, CX + 70, CZ - 200, H, 3); galWall(b, stoneM, CX - 70, CZ - 200, CX + 70, CZ - 200, H, 3);
  for (const [a, c] of [[[-70, -80], [-5, -80]], [[5, -80], [70, -80]], [[-70, -80], [-70, -200]], [[70, -80], [70, -200]], [[-70, -200], [70, -200]]]) wallTop(CX + a[0], CZ + a[1], CX + c[0], CZ + c[1], H, 3);
  B(b, stoneM, CX, 9, CZ - 80, 10, 13, 3.4, 0, false); // the gatehouse block over the arch
  b.add(stoneD, new THREE.TorusGeometry(5, 0.6, 6, 16, Math.PI), xform(CX, 9, CZ - 78.2));
  for (const sd of [-1, 1]) tower(CX + sd * 8.5, CZ - 80, 4.5, 26, 11, 4);
  // the gate clock
  { const face = new THREE.Mesh(new THREE.CircleGeometry(2.4, 40), new THREE.MeshStandardMaterial({ color: 0xf2ead0, emissive: 0x6a5a30, emissiveIntensity: 0.7 })); face.position.set(CX, 17.5, CZ - 78.25); scene.add(face);
    const hand = (len, w) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, len, 0.05), MAT.black); m.geometry.translate(0, len / 2, 0); m.position.set(CX, 17.5, CZ - 78.15); scene.add(m); return m; };
    GAL.clock = [hand(2.0, 0.12), hand(1.4, 0.2)]; }
  for (const [x, z] of [[-70, -80], [70, -80], [-70, -200], [70, -200]]) tower(CX + x, CZ + z, 7, 34, 17, 8);
  tower(CX + 46, CZ - 176, 5.5, 62, 22, 10); // the Star Tower
  b.add(MAT.gold || gold, new THREE.TorusGeometry(7, 0.25, 6, 32), xform(CX + 46, 58, CZ - 176, 0, Math.PI / 2));
  tower(CX - 50, CZ - 118, 5, 42, 16, 7); tower(CX + 50, CZ - 108, 4, 32, 13, 5); tower(CX - 38, CZ - 186, 6, 48, 18, 8); tower(CX + 30, CZ - 196, 4.5, 38, 14, 6);
  // a covered bridge between two towers
  B(b, stoneM, CX - 44, 26, CZ - 152, 3, 4, 58, 0, false); galGable(b, slate, CX - 44, 30, CZ - 152, 4, 58, 2.5, 0);

  // the great hall: a walk-in hall of long tables, floating candles and a night-sky ceiling
  { const x0 = CX, z0 = CZ - 173, hw = 24, hd = 23, hh = 20;
    galWall(b, stoneM, x0 - hw, z0 + hd, x0 - 4, z0 + hd, hh, 1.5); galWall(b, stoneM, x0 + 4, z0 + hd, x0 + hw, z0 + hd, hh, 1.5);
    B(b, stoneM, x0, 8, z0 + hd, 8, hh - 8, 1.5, 0, false);
    b.add(stoneD, new THREE.TorusGeometry(4, 0.5, 6, 14, Math.PI), xform(x0, 8, z0 + hd + 0.8));
    galWall(b, stoneM, x0 - hw, z0 - hd, x0 + hw, z0 - hd, hh, 1.5); galWall(b, stoneM, x0 - hw, z0 - hd, x0 - hw, z0 + hd, hh, 1.5); galWall(b, stoneM, x0 + hw, z0 - hd, x0 + hw, z0 + hd, hh, 1.5);
    galGable(b, slate, x0, hh, z0, 2 * hw + 3, 2 * hd + 3, 14, 0);
    for (let z = z0 - hd + 5; z <= z0 + hd - 5; z += 6.5) for (const sd of [-1, 1]) b.add(hallWin, new THREE.BoxGeometry(1.7, 9, 2.8), xform(x0 + sd * hw, 9.5, z));
    b.add(hallWin, new THREE.BoxGeometry(7, 12, 1.7), xform(x0, 11, z0 - hd));
    const stars = rcCanvas(1024, 1024, (g) => { const gr = g.createLinearGradient(0, 0, 1024, 1024); gr.addColorStop(0, '#0a1030'); gr.addColorStop(0.5, '#1a1240'); gr.addColorStop(1, '#081828'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 9; i++) { const r = g.createRadialGradient(Math.random() * 1024, Math.random() * 1024, 0, Math.random() * 1024, Math.random() * 1024, 260); r.addColorStop(0, 'rgba(120,80,200,0.25)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 1024, 1024); } for (let i = 0; i < 1400; i++) { const s = Math.random(); g.fillStyle = `rgba(255,${230 + Math.random() * 25 | 0},${200 + Math.random() * 55 | 0},${0.4 + s * 0.6})`; g.beginPath(); g.arc(Math.random() * 1024, Math.random() * 1024, s * s * 2.6 + 0.4, 0, TAU); g.fill(); } });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(2 * hw - 1.5, 2 * hd - 1.5), new THREE.MeshBasicMaterial({ map: stars, toneMapped: false, side: THREE.DoubleSide })); sky.rotation.x = Math.PI / 2; sky.position.set(x0, hh - 0.2, z0); scene.add(sky); GAL.hallSky = sky;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(2 * hw - 1.5, 2 * hd - 1.5), std(galRep(TEX.cobble, 12, 12), 0x8a7e70)); fl.rotation.x = -Math.PI / 2; fl.position.set(x0, 0.03, z0); fl.receiveShadow = true; scene.add(fl);
    // four house tables and the high table
    const houses = [['ᚹ', '#3a5a8a', '#d8d8e8'], ['ᛒ', '#8a3a2a', '#e8c070'], ['ᚺ', '#2e5a36', '#d8e0b0'], ['ᚠ', '#5a3a7a', '#e0d0f0']];
    houses.forEach(([rune, bg, fg], i) => {
      const x = x0 - 15 + i * 10; B(b, wood, x, 0, z0 + 2, 2.2, 0.85, 30, 0, true); for (const sd of [-1, 1]) B(b, wood, x + sd * 1.7, 0, z0 + 2, 0.6, 0.48, 30, 0, true);
      for (let z = z0 - 11; z <= z0 + 15; z += 2.2) for (const sd of [-1, 1]) b.add(gold, new THREE.CylinderGeometry(0.07, 0.05, 0.22, 6), xform(x + sd * 0.6, 0.96, z));
      const bt = rcCanvas(128, 256, (g) => { g.fillStyle = bg; g.fillRect(0, 0, 128, 256); g.fillStyle = fg; g.fillRect(0, 0, 128, 10); g.beginPath(); g.moveTo(0, 220); g.lineTo(64, 256); g.lineTo(128, 220); g.lineTo(128, 256); g.lineTo(0, 256); g.fillStyle = '#000'; g.globalCompositeOperation = 'destination-out'; g.fill(); g.globalCompositeOperation = 'source-over'; g.fillStyle = fg; g.font = 'bold 96px Georgia, serif'; g.textAlign = 'center'; g.fillText(rune, 64, 140); });
      const bm = new THREE.MeshStandardMaterial({ map: bt, side: THREE.DoubleSide, transparent: true, alphaTest: 0.5, roughness: 0.9 });
      b.add(bm, new THREE.PlaneGeometry(3, 7), xform(x, 12, z0 - hd + 0.9));
      for (const sd of [-1, 1]) if (i % 2 === (sd > 0 ? 1 : 0)) b.add(bm, new THREE.PlaneGeometry(2.4, 6), xform(x0 + sd * (hw - 0.85), 13, z0 + 14 - i * 6, sd > 0 ? -Math.PI / 2 : Math.PI / 2));
    });
    B(b, stoneD, x0, 0, z0 - hd + 5, 30, 0.35, 6, 0, false); B(b, wood, x0, 0.35, z0 - hd + 5, 20, 0.85, 2, 0, true);
    for (let k = -4; k <= 4; k++) B(b, wood, x0 + k * 2.2, 0.35, z0 - hd + 3.5, 0.9, 2.6, 0.2, 0, false);
    // the candles: an instanced flock, bobbing over the tables
    const N = 220, cm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.055, 0.06, 0.45, 6), new THREE.MeshStandardMaterial({ color: 0xf4ecd8, emissive: 0x3a2a10, roughness: 0.6 }), N);
    const fg = new THREE.BufferGeometry(), fp = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { const p = new THREE.Vector3(x0 + rr(-hw + 3, hw - 3), rr(8.5, 15.5), z0 + rr(-hd + 3, hd - 3)); GAL.candleBase.push({ p, ph: rand() * TAU }); fp.set([p.x, p.y + 0.32, p.z], i * 3); }
    fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); cm.frustumCulled = false; scene.add(cm); GAL.candles = cm;
    const flames = new THREE.Points(fg, new THREE.PointsMaterial({ size: 0.5, map: DOT_TEX, color: new THREE.Color(2.2, 1.4, 0.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); flames.frustumCulled = false; scene.add(flames); GAL.flames = flames;
    GAL.hall = { x: x0, z: z0, hw, hd };
  }

  // the courtyard: an armillary sphere, a glasshouse, and the stair down to the Undercroft
  { const [ax, az] = P(0, -112); cyl(b, stoneD, ax, 0, az, 2.4, 2.8, 1.6, 12); solidCyl(ax, az, 2.6, 0, 1.6); cyl(b, stoneM, ax, 1.6, az, 0.5, 0.7, 2.4, 10);
    const sph = new THREE.Group(); sph.position.set(ax, 7, az); for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(2.6 - i * 0.45, 0.09, 6, 40), gold); sph.add(r); } sph.add(new THREE.Mesh(new THREE.SphereGeometry(0.7, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.3, 2.2), toneMapped: false }))); scene.add(sph); GAL.sphere = sph;
    const glass = new THREE.MeshStandardMaterial({ color: 0x9ad8b0, transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.2, emissive: 0x0a3a1a, side: THREE.DoubleSide });
    const [gx, gz] = P(36, -96); B(b, glass, gx, 0, gz, 16, 5, 9, 0, true); galGable(b, glass, gx, 5, gz, 9.5, 16, 3, Math.PI / 2);
    for (let k = -3; k <= 3; k++) B(b, iron, gx + k * 2.6, 0, gz + 4.55, 0.12, 5, 0.12, 0, false);
    for (let i = 0; i < 14; i++) b.add(MAT.hedge || pineM, new THREE.SphereGeometry(rr(0.6, 1.2), 8, 6), xform(gx + rr(-6.5, 6.5), 0.9, gz + rr(-3, 3)));
    const [hx, hz] = P(-42, -128); B(b, stoneD, hx, 0, hz, 8, 6, 8, 0, true); b.add(slate, new THREE.ConeGeometry(6.4, 4, 4), xform(hx, 8, hz, Math.PI / 4));
    b.add(MAT.black, new THREE.PlaneGeometry(3.2, 4.2), xform(hx, 2.1, hz + 4.02)); b.add(stoneM, new THREE.TorusGeometry(1.6, 0.3, 6, 12, Math.PI), xform(hx, 4.2, hz + 4.1));
    for (let k = 0; k < 3; k++) B(b, stoneM, hx, 0, hz + 4.6 + k * 0.6, 3.6, 0.12, 0.6, 0, false);
    for (const sd of [-1, 1]) { b.add(lantern, new THREE.BoxGeometry(0.35, 0.5, 0.35), xform(hx + sd * 2.3, 3.6, hz + 4.3)); }
    GAL.downOut = new THREE.Vector3(hx, 0.2, hz + 7.5);
    INTERACT.push({ id: 'galdraDown', pos: new THREE.Vector3(hx, 0.5, hz + 4.8), r: 3.2, label: 'Descend into the Undercroft' }); }

  // the lake: floating lights and lantern boats
  { const n = 160, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([C.x + rr(-180, 180), rr(-1.5, 9), C.z + rr(-72, 12)], i * 3); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.9, map: DOT_TEX, color: new THREE.Color(1.6, 1.4, 0.8), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); scene.add(pts); GAL.lakeLights = pts;
    for (let i = 0; i < 6; i++) { const [x, z] = P(rr(-150, 150) + (i % 2 ? 30 : -30), rr(-60, 5)); b.add(wood, new THREE.BoxGeometry(1.6, 0.5, 4), xform(x, -2.2, z, rand())); b.add(lantern, new THREE.BoxGeometry(0.3, 0.45, 0.3), xform(x, -1.3, z)); } }

  // broom-riders circling the spires
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group(), robe = new THREE.MeshStandardMaterial({ color: [0x2a1a40, 0x3a1a1a, 0x1a2a3a, 0x1e2a1a, 0x2a2a2a][i], roughness: 0.9 });
    g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), wood), 0, 0, 0, Math.PI / 2, 0, 0));
    g.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.8, 8), MAT.thatch || wood), 0, 0, -1.4, -Math.PI / 2, 0, 0));
    g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 0.9, 8), robe), 0, 0.5, 0.1, -0.3, 0, 0));
    g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), MAT.plasterCream || robe), 0, 1.05, 0.25));
    g.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 8), robe), 0, 1.35, 0.22));
    g.scale.setScalar(1.3); scene.add(g); GAL.riders.push({ g, r: rr(45, 110), h: rr(32, 62), sp: rr(0.12, 0.22) * (i % 2 ? 1 : -1), ph: i * 1.3 });
  }

  // the star-gate home, at the head of the village street
  const home = P(0, 178), hd = new THREE.Mesh(new THREE.CircleGeometry(2.25, 48), new THREE.MeshBasicMaterial({ map: swirlTex('#ffe39a', '#3a2a8a'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  hd.position.set(home[0], 3, home[1] + 2); hd.scale.set(1, 1.3, 1); scene.add(hd); GAL.home = hd;
  for (const sd of [-1, 1]) B(b, stoneD, home[0] + sd * 2.7, 0, home[1] + 2, 0.9, 6.2, 0.9, 0, true); B(b, stoneD, home[0], 6.2, home[1] + 2, 6.1, 0.8, 1.0, 0, false);
  INTERACT.push({ id: 'galdraHome', pos: new THREE.Vector3(home[0], 0.5, home[1]), r: 3.2, label: 'Step back through the Star-Gate' });
  GAL.spawn = new THREE.Vector3(home[0], 0.2, home[1] - 6);
  const gl = new THREE.PointLight(0xffc890, 0, 40, 1.5); scene.add(gl); GAL.light = gl;
  b.build(scene);
}

// ---------------------------------------------------------------- the Undercroft
function buildUndercroft() {
  const U = GAL.U, b = new Batch('undercroft'), HT = 7.5, TH = 1.2, GAP = 6;
  const dstone = std(TEX.brick, 0x5e5a54), dfloor = std(TEX.cobble, 0x5a554e), iron = MAT.metal, wood = MAT.darkWood, bone = std(null, 0xd8d0b8, 0.8);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), dfloor); dfloor.map = dfloor.map && dfloor.map.clone(); if (dfloor.map) { dfloor.map.repeat.set(50, 50); dfloor.map.needsUpdate = true; }
  fl.rotation.x = -Math.PI / 2; fl.position.set(U.x, 0.01, U.z); fl.receiveShadow = true; scene.add(fl);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), std(galRep(TEX.rock, 40, 40), 0x2a2724, 0.95, { side: THREE.DoubleSide })); ceil.rotation.x = Math.PI / 2; ceil.position.set(U.x, HT, U.z); scene.add(ceil);
  addCollider(U.x, U.z, 120, 120, 0, -2, 0); realmFence(U, 110);
  const X = (x) => U.x + x, Z = (z) => U.z + z;
  const segX = (x0, x1, z) => { if (x1 - x0 > 0.1) B(b, dstone, X((x0 + x1) / 2), 0, Z(z), x1 - x0 + TH, HT, TH, 0, true, 3); };
  const segZ = (z0, z1, x) => { if (z1 - z0 > 0.1) B(b, dstone, X(x), 0, Z((z0 + z1) / 2), TH, HT, z1 - z0 + TH, 0, true, 3); };
  const torchPts = [];
  const torch = (x, y, z) => { B(b, iron, X(x), y - 0.5, Z(z), 0.18, 0.6, 0.18, 0, false); torchPts.push(X(x), y + 0.25, Z(z)); };
  function room(cx, cz, w, d, doors) {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    for (const [side, z] of [['n', z0], ['s', z1]]) { if (doors.includes(side)) { segX(x0, cx - GAP / 2, z); segX(cx + GAP / 2, x1, z); B(b, dstone, X(cx), 4.5, Z(z), GAP, HT - 4.5, TH, 0, false); } else segX(x0, x1, z); }
    for (const [side, x] of [['w', x0], ['e', x1]]) { if (doors.includes(side)) { segZ(z0, cz - GAP / 2, x); segZ(cz + GAP / 2, z1, x); B(b, dstone, X(x), 4.5, Z(cz), TH, HT - 4.5, GAP, 0, false); } else segZ(z0, z1, x); }
    for (const [tx, tz] of [[x0 + 0.8, cz - d * 0.25], [x0 + 0.8, cz + d * 0.25], [x1 - 0.8, cz - d * 0.25], [x1 - 0.8, cz + d * 0.25]]) torch(tx, 3.6, tz);
  }
  const corNS = (x, za, zb) => { segZ(za, zb, x - 3.5); segZ(za, zb, x + 3.5); for (let z = za + 4; z < zb - 2; z += 9) torch(x - 2.7, 3.6, z); };
  const corEW = (z, xa, xb) => { segX(xa, xb, z - 3.5); segX(xa, xb, z + 3.5); for (let x = xa + 4; x < xb - 2; x += 9) torch(x, 3.6, z - 2.7); };
  room(0, 70, 22, 20, ['n']); corNS(0, 12, 60);
  room(0, 0, 44, 24, ['s', 'n', 'w']); corEW(0, -38, -22);
  room(-50, 0, 24, 24, ['e']); corNS(0, -35, -12);
  room(0, -50, 30, 30, ['s', 'n']); corNS(0, -92, -65);
  room(0, -118, 52, 52, ['s']);
  // the stair back up
  for (let k = 0; k < 6; k++) B(b, dstone, X(0), 0, Z(74 + k * 0.9), 6, 0.45 * (k + 1), 0.9, 0, false);
  GAL.upOut = new THREE.Vector3(X(0), 0.2, Z(70));
  INTERACT.push({ id: 'galdraUp', pos: new THREE.Vector3(X(0), 0.5, Z(76)), r: 3.2, label: 'Climb back to the courtyard' });
  // the cell block: barred cells on the east side
  for (const zs of [-1, 1]) { const zb = zs * 5; for (let x = 8.2; x < 22; x += 0.42) cyl(b, iron, X(x), 0, Z(zb), 0.05, 0.05, HT, 6); B(b, iron, X(15), 0, Z(zb), 14, HT, 0.12, 0, true); B(b, iron, X(15), 3.0, Z(zb), 14, 0.12, 0.16, 0, false);
    for (const x of [8, 12.7, 17.3]) segZ(Math.min(zb, zs * 12), Math.max(zb, zs * 12), x);
    for (const x of [10.3, 15, 19.6]) { b.add(bone, new THREE.SphereGeometry(0.18, 8, 6), xform(X(x), 0.18, Z(zs * 9))); for (let k = 0; k < 4; k++) b.add(bone, new THREE.CylinderGeometry(0.04, 0.04, 0.6, 5), xform(X(x + rr(-0.6, 0.6)), 0.05, Z(zs * 9 + rr(-0.6, 0.6)), rand() * 3, Math.PI / 2)); B(b, iron, X(x), 2.2, Z(zs * 11.3), 0.06, 1.6, 0.06, 0, false); } }
  // the potion vault
  const goo = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 1.8, 0.5), toneMapped: false }), bubbles = [];
  for (const [cx, cz] of [[-55, -6], [-55, 6], [-46, -8]]) { cyl(b, MAT.black, X(cx), 0, Z(cz), 1.0, 1.3, 1.4, 14); solidCyl(X(cx), Z(cz), 1.3, 0, 1.4); b.add(goo, new THREE.CircleGeometry(1.15, 16), xform(X(cx), 1.36, Z(cz), 0, -Math.PI / 2)); bubbles.push([X(cx), Z(cz)]); }
  for (let k = 0; k < 3; k++) { B(b, wood, X(-61.2), 0.8 + k * 1.5, Z(0), 1.2, 0.12, 20, 0, false); for (let i = 0; i < 22; i++) b.add(i % 3 ? MAT.glassBottle : goo, new THREE.CylinderGeometry(0.1, 0.13, 0.45, 6), xform(X(-61.2 + rr(-0.3, 0.3)), 1.15 + k * 1.5, Z(-9.5 + i * 0.9))); }
  B(b, wood, X(-61.2), 0, Z(0), 1.3, 4.6, 0.3, 0, true);
  b.add(goo, new THREE.RingGeometry(3.2, 3.5, 40), xform(X(-50), 0.04, Z(0), 0, -Math.PI / 2)); b.add(goo, new THREE.RingGeometry(2.0, 2.15, 6), xform(X(-50), 0.045, Z(0), 0, -Math.PI / 2));
  { const n = 60, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const [x, z] = bubbles[i % 3]; p.set([x + rr(-0.8, 0.8), 1.4 + rand() * 1.5, z + rr(-0.8, 0.8)], i * 3); } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.3, map: DOT_TEX, color: new THREE.Color(0.5, 2.0, 0.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); scene.add(pts); GAL.bubbles = pts; }
  // the crypt: sarcophagi and pillars
  for (const sd of [-1, 1]) for (const z of [-42, -50, -58]) { B(b, dstone, X(sd * 7), 0, Z(z), 1.4, 1.0, 2.8, 0, true); B(b, std(TEX.brick, 0x8a847a), X(sd * 7), 1.0, Z(z), 1.6, 0.25, 3.0, 0, false); b.add(bone, new THREE.SphereGeometry(0.2, 8, 6), xform(X(sd * 7), 1.35, Z(z - 1.0))); }
  for (const [x, z] of [[-11, -40], [11, -40], [-11, -60], [11, -60]]) { cyl(b, dstone, X(x), 0, Z(z), 1.1, 1.1, HT, 10); solidCyl(X(x), Z(z), 1.1, 0, HT); }
  // the wyrm vault: a ring of pillars, two channels of green fire and a great stone skull
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.2, x = Math.cos(a) * 18, z = -118 + Math.sin(a) * 18; cyl(b, dstone, X(x), 0, Z(z), 1.4, 1.2, HT, 10); solidCyl(X(x), Z(z), 1.4, 0, HT); }
  for (const sd of [-1, 1]) { B(b, dstone, X(sd * 10), 0, Z(-118), 2.4, 0.3, 40, 0, false); b.add(goo, new THREE.PlaneGeometry(1.6, 39), xform(X(sd * 10), 0.32, Z(-118), 0, -Math.PI / 2)); }
  { const sk = std(TEX.rock, 0xb8b0a0, 0.8), eye = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.2, 0.8), toneMapped: false }), z = -140;
    B(b, sk, X(0), 0, Z(z), 9, 5.5, 6, 0, true); B(b, sk, X(0), 0, Z(z + 5), 7, 1.6, 6, 0, false); B(b, sk, X(0), 3.8, Z(z + 4.4), 6, 1.8, 5, 0, false);
    for (const sd of [-1, 1]) { b.add(sk, new THREE.ConeGeometry(0.9, 5, 8), xform(X(sd * 4), 6.0, Z(z - 1), 0, -0.5, -sd * 0.7)); b.add(eye, new THREE.SphereGeometry(0.55, 10, 8), xform(X(sd * 2.2), 4.4, Z(z + 3.1))); }
    for (let k = -3; k <= 3; k++) { b.add(sk, new THREE.ConeGeometry(0.22, 1.0, 5), xform(X(k * 0.85), 3.4, Z(z + 6.6), 0, Math.PI)); b.add(sk, new THREE.ConeGeometry(0.22, 0.9, 5), xform(X(k * 0.85), 2.0, Z(z + 7.2))); } }
  GAL.chestPos = new THREE.Vector3(X(0), 0, Z(-128)); B(b, wood, X(0), 0, Z(-128), 1.8, 1.1, 1.1, 0, true); B(b, MAT.gold || iron, X(0), 1.1, Z(-128), 1.9, 0.2, 1.2, 0, false);
  INTERACT.push({ id: 'galdraChest', pos: GAL.chestPos.clone(), r: 2.8, label: "Open the Magister's coffer" });
  GAL.vault = new THREE.Vector3(X(0), 0, Z(-118));
  // torch flames
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(torchPts), 3)); const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.9, map: DOT_TEX, color: new THREE.Color(2.4, 1.2, 0.35), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); scene.add(pts); GAL.torches = pts; }
  b.build(scene);
}

// ---------------------------------------------------------------- staves for sale, and one in the vault
function makeStaff(o) {
  const g = new THREE.Group(), wood = gmat(o.wood, { m: 0.05, r: 0.7 }), metal = gmat(o.metal || 0xc8a860, { r: 0.3 }), glow = glowMat(o.glow);
  const L = 1.3, top = L - 0.28;
  g.add(at(gcyl(0.026, 0.017, L, wood, 8), 0, L / 2 - 0.28, 0));
  for (let i = 0; i < 4; i++) g.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.007, 5, 12), metal), 0, -0.2 + i * 0.3, 0, Math.PI / 2, 0, 0));
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU, p = gcyl(0.009, 0.005, 0.22, metal, 5); p.position.set(Math.cos(a) * 0.035, top + 0.09, Math.sin(a) * 0.035); p.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4); g.add(p); }
  let head;
  if (o.head === 'crystal') { head = new THREE.Mesh(new THREE.OctahedronGeometry(0.075), glow); head.scale.set(1, 1.7, 1); }
  else if (o.head === 'flame') { head = new THREE.Group(); for (let i = 0; i < 4; i++) head.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16 + i * 0.03, 6), glow), Math.cos(i * 1.6) * 0.025, 0.02 + i * 0.01, Math.sin(i * 1.6) * 0.025)); }
  else if (o.head === 'serpent') { head = new THREE.Group(); head.add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), glow)); const c = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.014, 6, 20, Math.PI * 1.6), metal); c.rotation.x = Math.PI / 2; head.add(c); head.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.08, 6), metal), 0.085, 0.04, 0, 0, 0, -0.6)); }
  else head = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 10), glow);
  head.position.y = top + 0.19; g.add(head);
  return finishWeapon(g, new THREE.Vector3(0, top + 0.25, 0), new THREE.Vector3(0, 0.3, 0));
}
WEAPONS.push(
  { id: 'stjornustafr', name: 'Stjörnustafr', kind: 'key', elem: 'light', price: 150, blurb: "The Star-Staff: rowan bound in gold, a captured star in its cradle. Vígdís's first and favourite. Its finishers burst with starlight that mends you.", trail: [1.3, 1.2, 0.8], stats: { spd: 1.08, dmg: 1.02, reach: 0.4, arc: 1.15 }, make: () => makeStaff({ wood: 0x8a6a48, glow: [1.6, 1.5, 1.0] }) },
  { id: 'hrimstafr', name: 'Hrímstafr', kind: 'key', elem: 'frost', price: 165, blurb: 'The Rime-Staff: pale birch and a long ice crystal that never melts. Every blow chills; finishers shatter a ring of frost.', trail: [0.5, 1.0, 1.6], stats: { spd: 1.05, dmg: 1.06, reach: 0.4, arc: 1.15 }, make: () => makeStaff({ wood: 0xd8d4c8, metal: 0xaac0d8, glow: [0.6, 1.2, 1.9], head: 'crystal' }) },
  { id: 'eldstafr', name: 'Eldstafr', kind: 'key', elem: 'fire', price: 165, blurb: 'The Ember-Staff: blackthorn with a crown of living flame. Every blow kindles; finishers erupt.', trail: [1.6, 0.5, 0.12], stats: { spd: 1.04, dmg: 1.08, reach: 0.4, arc: 1.15 }, make: () => makeStaff({ wood: 0x2a1c14, metal: 0xc86a30, glow: [1.9, 0.6, 0.12], head: 'flame' }) },
  { id: 'ormstafr', name: 'Ormstafr', kind: 'key', elem: 'dark', price: 320, blurb: "The Wyrm-Staff, taken from Ormvaldr's coffer: a serpent of black iron coiled round a green-burning eye. It drinks a little life with every blow.", trail: [0.5, 1.6, 0.6], stats: { spd: 1.1, dmg: 1.2, reach: 0.45, arc: 1.2 }, make: () => makeStaff({ wood: 0x1a1a1e, metal: 0x2a2a30, glow: [0.5, 2.0, 0.7], head: 'serpent' }) },
);
SHOPS.galdra = { title: 'Vígdís the Wandwright', sub: 'Staves of rowan, birch and blackthorn, each one sung awake. Buy one and it is yours. (She will sell you steel too, if you must.)', slots: ['weapon'] };

// ---------------------------------------------------------------- foes in the Undercroft
Object.assign(ETYPES, {
  galGhoul: { ...ETYPES.cutthroat, name: 'Undercroft Ghoul', hp: 80, xp: 50, sight: 20, look: { skin: 0x8c9a86, hair: 0x1a1a1a, top: 0x2a2e2a, sleeve: 0x2e332e, pants: 0x1e201e, trim: 0x4a8a5a, hood: 0x1a1d1a } },
  galWarden: { ...ETYPES.wolfhead, name: 'Crypt Warden', hp: 170, xp: 85, sight: 22, look: { skin: 0xa8a8a0, hair: 0x1a1a1a, top: 0x30343a, sleeve: 0x3a3e44, pants: 0x1a1c20, trim: 0x7a9a7a, helmet: 0x4a4e55, beard: 0x3a3a3a } },
  galBoss: { ...ETYPES.berserker, name: 'Ormvaldr, the Hollow Magister', hp: 1150, dmg: 26, xp: 600, sight: 28, height: 2.35, posture: 340, boss: true, look: { skin: 0xc8c8d0, hair: 0xe8e8e8, top: 0x1a1030, sleeve: 0x2a1a48, pants: 0x140c22, trim: 0x6aff9a, fur: 0x1a1a24, beard: 0xd8d8d8 } },
});
Object.assign(CAST_FOE, { galGhoul: 'cutthroat', galWarden: 'wolfhead', galBoss: 'berserker' });

const _buildCityGal = buildCity;
buildCity = function () {
  _buildCityGal();
  try { buildGaldraDoor(); buildGaldraholl(); buildUndercroft(); GAL.built = true; } catch (e) { console.warn('Galdraholl', e && e.stack); }
};
const _spawnEnemiesGal = spawnEnemies;
spawnEnemies = function () {
  _spawnEnemiesGal();
  if (!GAL.built) return;
  const U = GAL.U, put = (type, x, z, respawn = true) => { const e = new Enemy(type, new THREE.Vector3(U.x + x, 0.2, U.z + z)); e.yaw = rand() * TAU; e.respawns = respawn; e.realm = 'galdra'; GAL.foes.push(e); return e; };
  for (const [x, z] of [[0, 36], [-10, 4], [6, -4], [-50, 7], [-50, -5], [0, -62], [0, -78]]) put('galGhoul', x, z);
  for (const [x, z] of [[-2, -7], [-45, 0], [-5, -45], [5, -55], [-5, -100], [5, -100]]) put('galWarden', x, z);
  GAL.boss = put('galBoss', 0, -122, false);
};
const _useThingGal = useThing;
useThing = function (it) {
  const hop = (text, to, yaw) => { fade(900, text, () => { window.__game.teleport(to.x, to.z, to.y + 0.05); player.yaw = yaw; cam.yaw = yaw + Math.PI; }); sfx('rune'); };
  if (it.id === 'door_galdra') return hop('Through the Star-Gate…', GAL.spawn, Math.PI);
  if (it.id === 'galdraHome') { const d = REALM.doors.galdra; return hop('Home to Valdrheim…', d.out, d.yaw); }
  if (it.id === 'galdraDown') return hop('Down the long stair, into the cold…', new THREE.Vector3(GAL.U.x, 0.2, GAL.U.z + 70), Math.PI);
  if (it.id === 'galdraUp') return hop('Up into the moonlight…', GAL.downOut, 0);
  if (it.id === 'galdraShop') { openShop('galdra'); return; }
  if (it.id === 'galdraChest') {
    if (!GAL.bossDown) { toast('An iron-bound coffer, sealed with a green rune that bites the hand. Its master still walks.'); return; }
    if (GAL.chest) { toast('The coffer is empty.'); return; }
    GAL.chest = true; FLAGS.SILVER = flag('SILVER') + 500; FLAGS.GALDRA = 1; GEAR.owned.add('weapon:ormstafr'); GEAR.owned.add('rune:frost');
    sfx('saga'); floatText(it.pos.clone().add(_v.set(0, 1.5, 0)), '+500 silver', 'silver');
    toast("The Magister's coffer: 500 silver and Ormstafr, the Wyrm-Staff. Equip it at any forge."); return;
  }
  return _useThingGal(it);
};
const _locationAtGal = locationAt;
locationAt = function (x, z) {
  if (inUndercroft(x, z)) return z - GAL.U.z < -90 ? 'The Undercroft · the Wyrm Vault' : 'Galdrahöll · the Undercroft';
  if (Math.abs(x - GAL.C.x) < 300 && Math.abs(z - GAL.C.z) < 300) { const H = GAL.hall; if (H && Math.abs(x - H.x) < H.hw && Math.abs(z - H.z) < H.hd) return 'Galdrahöll · the Great Hall'; return z - GAL.C.z < -75 ? 'Galdrahöll · the castle' : z - GAL.C.z < 15 ? 'Galdrahöll · the long bridge' : 'Galdragata · the village'; }
  return _locationAtGal(x, z);
};

const _gM4 = new THREE.Matrix4();
function updateGaldra(dt) {
  if (!GAL.built) return;
  const t = COMBAT.now || TIME, p = player.pos, here = realmAt(p.x, p.z) === 'galdra', under = here && inUndercroft(p.x, p.z), night = clamp(1 - ENV.daylight * 1.3, 0, 1);
  if (GAL.home) GAL.home.rotation.z -= dt * 0.8;
  if (here !== !!GAL.here) { GAL.here = here; if (here && !under) toast('Galdrahöll. Snow on the roofs, and every window lit for the singers of galdr.'); }
  // the Undercroft is always deep night
  if (under !== GAL.under) {
    if (under) { GAL.saved = { hour: ENV.hour, weather: ENV.weather }; setWeather('clear', true); toast('The Undercroft. Something under the castle is breathing.'); }
    else if (GAL.saved) { ENV.hour = GAL.saved.hour; setWeather(GAL.saved.weather, true); GAL.saved = null; }
    GAL.under = under;
  }
  if (under) ENV.hour = 23.5;
  if (!here) { GAL.light.intensity = 0; return; }
  GAL.light.position.set(p.x, p.y + 6, p.z); GAL.light.intensity = under ? 55 : 8 + 30 * night; GAL.light.distance = under ? 34 : 40;
  if (GAL.clock) { GAL.clock[0].rotation.z = -t * 0.5; GAL.clock[1].rotation.z = -t * 0.04; }
  if (!under) {
    GAL.sphere.rotation.y += dt * 0.4; GAL.sphere.children[0].rotation.x += dt * 0.7; GAL.sphere.children[1].rotation.y += dt * 0.9; GAL.sphere.children[2].rotation.x -= dt * 0.5;
    const L = GAL.lakeLights.geometry.attributes.position; for (let i = 0; i < L.count; i++) L.setY(i, L.getY(i) + Math.sin(t * 0.7 + i) * dt * 0.3); L.needsUpdate = true;
    const cx = GAL.C.x, cz = GAL.C.z - 140;
    for (const r of GAL.riders) { const a = t * r.sp + r.ph, s = Math.sign(r.sp); r.g.position.set(cx + Math.cos(a) * r.r, r.h + Math.sin(t * 0.9 + r.ph) * 2, cz + Math.sin(a) * r.r); r.g.rotation.set(0, -a + (s > 0 ? Math.PI : 0), s * 0.35); }
    const H = GAL.hall; if (Math.hypot(p.x - H.x, p.z - H.z) < 140) {
      const F = GAL.flames.geometry.attributes.position;
      GAL.candleBase.forEach((c, i) => { const y = c.p.y + Math.sin(t * 0.9 + c.ph) * 0.3; _gM4.makeTranslation(c.p.x, y, c.p.z); GAL.candles.setMatrixAt(i, _gM4); F.setXYZ(i, c.p.x, y + 0.3, c.p.z); });
      GAL.candles.instanceMatrix.needsUpdate = true; F.needsUpdate = true; GAL.flames.material.size = 0.48 + Math.sin(t * 13) * 0.04;
    }
  } else {
    GAL.torches.material.size = 0.9 + Math.sin(t * 11) * 0.08 + Math.sin(t * 7.3) * 0.06;
    const Bb = GAL.bubbles.geometry.attributes.position; for (let i = 0; i < Bb.count; i++) { let y = Bb.getY(i) + dt * 0.8; if (y > 3) y = 1.4; Bb.setY(i, y); } Bb.needsUpdate = true;
    const K = GAL.boss; if (K && !K.dead && Math.hypot(p.x - GAL.vault.x, p.z - GAL.vault.z) < 24) { if (!K.aggro) { K.alertNow(); toast('Ormvaldr, the Hollow Magister, rises from the wyrm-skull throne.'); } COMBAT.boss = K; }
    if (K && K.dead && !GAL.bossDown) { GAL.bossDown = true; sfx('saga'); toast("The Hollow Magister falls. The green seal on his coffer gutters out."); }
  }
  for (const e of GAL.foes) if (e.ch.model && !e._tint) { e._tint = true; if (e.mat && e.mat.color) e.mat.color.setRGB(...(e === GAL.boss ? [0.62, 0.55, 0.78] : e.type === 'galGhoul' ? [0.55, 0.66, 0.56] : [0.62, 0.64, 0.7])); if (e === GAL.boss) e.ch.root.scale.setScalar(1.12); }
}
const _updHudGal = updateCombatHud;
updateCombatHud = function (dt) { try { updateGaldra(dt); } catch (e) { console.warn('galdra', e); } _updHudGal(dt); };
setTimeout(() => { if (window.__game) window.__game._gal = () => ({ GAL, realmAt, makeStaff }); }, 0);
