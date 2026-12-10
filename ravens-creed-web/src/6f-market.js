// ===== Smiths' Row, the rune-hut and the Salted Horn: buildings you walk up to and use. Brand's forge sells and swaps
// weapons, Hallgerd's armoury fits helms, shoulders, capes and dyes, Runa re-colours your runes and etches your blade,
// and the alehouse has mead, benches to sit on and a skald. Smiths hammer at anvils with sparks and the ring of iron,
// stall-keepers call out their wares, and more townsfolk and children fill the streets. =====
const MARKET = { aleSeats: [], smiths: [], vendors: [], talkers: [], coals: [], grind: null, barkT: 3, built: false, people: [] };
const MARKET_SITES = { forge: [8, -38, Math.PI / 2], armoury: [8, -23.5, Math.PI / 2], runes: [46, 2, -Math.PI / 2], alehouse: [72, 28, -Math.PI / 2] };
const SHOP_VERB = { forge: "Trade with Brand at the forge", armoury: "Get fitted at Hallgerd's armoury", runes: "Ask Runa to carve your runes", alehouse: "Order at the Salted Horn" };
function signTexture(text, sub) {
  return canvasTex(512, 160, (x, w, h) => {
    x.fillStyle = '#3a2618'; x.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(0,0,0,${rr(0.05, 0.15)})`; x.fillRect(0, rr(0, h), w, rr(1, 3)); }
    x.strokeStyle = '#c9a040'; x.lineWidth = 8; x.strokeRect(10, 10, w - 20, h - 20);
    x.fillStyle = '#e8cf8a'; x.textAlign = 'center'; x.font = 'bold 58px Georgia, serif'; x.fillText(text, w / 2, 88); x.font = '30px Georgia, serif'; x.fillStyle = '#d9b870'; x.fillText(sub, w / 2, 132);
  });
}
function addSign(L, lx, lz, y, rot, text, sub) {
  const [x, z] = L(lx, lz), g = new THREE.Group(), M = gearMats();
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.53, 0.06), [M.leather, M.leather, M.leather, M.leather, new THREE.MeshStandardMaterial({ map: signTexture(text, sub), roughness: 0.8 }), new THREE.MeshStandardMaterial({ map: signTexture(text, sub), roughness: 0.8 })]);
  board.position.y = -0.4; g.add(board); for (const s of [-1, 1]) g.add(at(gcyl(0.008, 0.008, 0.3, M.dark, 4), s * 0.7, -0.05, 0));
  g.add(at(gcyl(0.03, 0.03, 1.9, M.dark, 6), 0, 0.12, 0, 0, 0, Math.PI / 2));
  g.position.set(x, y, z); g.rotation.y = rot; g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(g); return g;
}
function shopPoint(id, L, lx, lz, g, r, label) { const [x, z] = L(lx, lz); INTERACT.push({ id: 'shop', shop: id, pos: new THREE.Vector3(x, g, z), r, label }); }
const glowCoal = () => new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.9, 0.2), toneMapped: false });
function placeMesh(m, L, lx, lz, y, rot) { const [x, z] = L(lx, lz); m.position.set(x, y, z); m.rotation.y = rot; m.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(m); return m; }

function buildForge() {
  const [cx, cz, rot] = MARKET_SITES.forge, b = BATCH.town, L = frame(cx, cz, rot), g = terrainH(cx, cz), M = gearMats();
  { const [x, z] = L(0, 0); B(b, MATS.stone, x, g - 0.3, z, 9.4, 0.42, 7.4, rot, false); }
  for (const [lx, lz] of [[-4.3, -3.3], [4.3, -3.3], [-4.3, 3.3], [4.3, 3.3], [0.4, 3.3]]) { const [x, z] = L(lx, lz); cyl(b, MATS.oldWood, x, g, z, 0.17, 0.15, 3.45, 8, true); }
  { const [x, z] = L(0, -3.45); B(b, MATS.plank, x, g, z, 9, 3.3, 0.22, rot, true); }
  { const [x, z] = L(-4.45, 0); B(b, MATS.plank, x, g, z, 0.22, 3.3, 6.8, rot, true); }
  roofSlabs(b, MATS.shingle, cx, cz, rot, 9.6, 7.4, g + 3.3, 1.7, 0.6);
  { const [x, z] = L(-2.2, -2.5); B(b, MATS.stone, x, g, z, 2.4, 1.0, 1.6, rot, true); }
  { const [x, z] = L(-2.2, -3.05); B(b, MATS.stone, x, g + 1.0, z, 1.1, 4.4, 1.0, rot, false); }
  { const [x, z] = L(-2.2, -2.45); B(b, MATS.stone, x, g + 2.05, z, 2.0, 0.5, 1.3, rot, false); }
  const coals = placeMesh(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 1.0), glowCoal()), L, -2.2, -2.4, g + 1.02, rot); coals.castShadow = false; MARKET.coals.push(coals);
  { const [x, z] = L(-0.4, -3.3); torch(b, x, g + 2.3, z, rot); } { const [x, z] = L(3.6, -3.3); torch(b, x, g + 2.3, z, rot); }
  // anvil on its stump, quench barrel, bellows, grindstone
  { const [x, z] = L(0.8, 0.95); cyl(b, MATS.oldWood, x, g, z, 0.34, 0.3, 0.55, 10, true); }
  const anvil = new THREE.Group(); anvil.add(at(gbox(0.3, 0.16, 0.2, M.dark), 0, 0.08, 0), at(gbox(0.62, 0.17, 0.24, M.dark), 0, 0.24, 0), at(gbox(0.66, 0.04, 0.25, M.steel), 0, 0.34, 0), at(new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.3, 8), M.dark), 0.44, 0.27, 0, 0, 0, -Math.PI / 2));
  placeMesh(anvil, L, 0.8, 0.95, g + 0.55, rot + Math.PI / 2);
  { const [x, z] = L(-0.6, -2.6); cyl(b, MATS.oldWood, x, g, z, 0.4, 0.37, 0.9, 12, true); const w = new THREE.Mesh(new THREE.CircleGeometry(0.35, 16), new THREE.MeshStandardMaterial({ color: 0x1a2630, roughness: 0.08, metalness: 0.2 })); w.rotation.x = -Math.PI / 2; w.position.set(x, g + 0.86, z); scene.add(w); }
  const bel = new THREE.Group(); bel.add(at(gbox(0.9, 0.18, 0.55, M.leather), 0, 0, 0), at(gbox(0.95, 0.04, 0.6, M.dark), 0, 0.1, 0), at(gcyl(0.03, 0.03, 0.6, M.dark, 6), -0.7, 0.05, 0, 0, 0, Math.PI / 2));
  MARKET.bellows = placeMesh(bel, L, -3.5, -1.6, g + 0.75, rot + Math.PI / 2);
  { const [x, z] = L(-3.5, -1.6); B(b, MATS.oldWood, x, g, z, 0.9, 0.62, 0.6, rot, true); INTERACT.push({ id: 'bellows', pos: new THREE.Vector3(x, g, z), r: 2.2, label: 'Work the bellows' }); }
  { const [x, z] = L(3.0, -1.8); B(b, MATS.oldWood, x, g, z, 0.9, 0.55, 0.5, rot, true); }
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.13, 20), new THREE.MeshStandardMaterial({ color: 0x8a847a, roughness: 0.9, map: TEX.rock })); wheel.rotation.z = Math.PI / 2; const wg = new THREE.Group(); wg.add(wheel); MARKET.grind = wheel;
  placeMesh(wg, L, 3.0, -1.8, g + 0.98, rot);
  // the weapon rack along the side wall: every blade the forge can make
  { const [x, z] = L(-4.1, 0.2); B(b, MATS.oldWood, x, g + 0.25, z, 0.14, 0.1, 5.6, rot, false); B(b, MATS.oldWood, x, g + 1.55, z, 0.14, 0.1, 5.6, rot, false); }
  WEAPONS.forEach((w, i) => { const m = w.make(); m.rotation.set(0, rot + Math.PI / 2, 0.12); placeMesh(m, L, -3.95, -2.3 + i * 0.85, g + 0.32 + (w.kind === 'buster' ? 0 : 0.08), 0).rotation.set(-0.12, rot + Math.PI / 2, 0); });
  addSign(L, 4.9, 3.6, g + 3.0, rot, "BRAND'S FORGE", 'Blades · Axes · Gunblades');
  shopPoint('forge', L, 1.4, 2.4, g, 3.0, "Brand's Forge: buy and swap weapons");
}
function shieldTexture(a, b2) { return canvasTex(128, 128, (x) => { x.fillStyle = a; x.beginPath(); x.arc(64, 64, 64, 0, TAU); x.fill(); x.fillStyle = b2; for (let i = 0; i < 4; i += 2) { x.beginPath(); x.moveTo(64, 64); x.arc(64, 64, 64, (i * Math.PI) / 2, ((i + 1) * Math.PI) / 2); x.fill(); } x.fillStyle = '#777'; x.beginPath(); x.arc(64, 64, 14, 0, TAU); x.fill(); x.strokeStyle = '#3a2618'; x.lineWidth = 6; x.beginPath(); x.arc(64, 64, 61, 0, TAU); x.stroke(); }); }
function buildArmoury() {
  const [cx, cz, rot] = MARKET_SITES.armoury, b = BATCH.town, L = frame(cx, cz, rot), g = terrainH(cx, cz), M = gearMats();
  { const [x, z] = L(0, 0); B(b, MATS.plank, x, g - 0.25, z, 7.2, 0.35, 5.4, rot, false); }
  for (const [lx, lz] of [[-3.3, -2.3], [3.3, -2.3], [-3.3, 2.3], [3.3, 2.3]]) { const [x, z] = L(lx, lz); cyl(b, MATS.oldWood, x, g, z, 0.15, 0.13, 3.1, 8, true); }
  { const [x, z] = L(0, -2.45); B(b, MATS.plank, x, g, z, 7, 3.0, 0.2, rot, true); }
  roofSlabs(b, MATS.thatch, cx, cz, rot, 7.4, 5.4, g + 3.0, 1.4, 0.5);
  { const [x, z] = L(0, 1.6); B(b, MATS.plank, x, g, z, 3.6, 1.0, 0.6, rot, true); }
  const helms = ['jarl', 'raven', 'wolf', 'spectacle'], shoulders = ['iron', 'bear', 'dragon', 'bone'];
  helms.forEach((id, i) => {
    const lx = -2.6 + i * 1.75, st = new THREE.Group(); st.add(at(gcyl(0.04, 0.05, 1.55, M.leather, 6), 0, 0.78, 0), at(gbox(0.62, 0.06, 0.06, M.leather), 0, 1.38, 0), at(gsph(0.1, M.leather), 0, 1.62, 0));
    const h = HELMS.find((x) => x.id === id).make(); h.scale.setScalar(1.08); h.position.set(0, 1.56, 0); st.add(h);
    const sp = SHOULDERS.find((x) => x.id === shoulders[i]); for (const s of [-1, 1]) { const p = sp.make(); p.scale.set(s * 1.05, 1.05, 1.05); p.position.set(s * 0.26, 1.42, 0); if (s < 0) p.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.side = THREE.DoubleSide; } }); st.add(p); }
    placeMesh(st, L, lx, -1.4, g, rot);
  });
  [['#8a1520', '#d9a640'], ['#1f3a6a', '#e8e0d0'], ['#141418', '#a3283a']].forEach(([a, c], i) => { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 24), [gearMats().leather, new THREE.MeshStandardMaterial({ map: shieldTexture(a, c), roughness: 0.7 }), gearMats().leather]); s.rotation.x = Math.PI / 2; const sg = new THREE.Group(); sg.add(s); placeMesh(sg, L, -2.2 + i * 2.2, -2.28, g + 2.15, rot); });
  const crown = HELMS.find((x) => x.id === 'ashcrown').make(); crown.scale.setScalar(1.1); placeMesh(crown, L, 1.2, 1.6, g + 1.02, rot);
  addSign(L, 3.8, 2.6, g + 2.8, rot, "HALLGERD'S ARMOURY", 'Helms · Mantles · Cloaks');
  shopPoint('armoury', L, 0, 2.6, g, 2.8, "Hallgerd's Armoury: helms, shoulders, capes, dyes");
}
function buildRuneHut() {
  const [cx, cz, rot] = MARKET_SITES.runes, b = BATCH.town, L = frame(cx, cz, rot), g = terrainH(cx, cz);
  const wall = new THREE.CylinderGeometry(2.9, 3.0, 2.4, 20, 1, true); scaleUV(wall, 6, 1);
  b.add(MATS.plank, wall, xform(cx, g + 1.2, cz)); solidCyl(cx, cz, 3.0, g, g + 2.4);
  b.add(MATS.thatch, new THREE.ConeGeometry(3.7, 2.6, 20), xform(cx, g + 3.6, cz));
  { const [x, z] = L(0, 2.95); B(b, MATS.oldWood, x, g, z, 1.2, 2.0, 0.12, rot, false); }
  const [sx, sz] = L(0.6, 4.6), sg = terrainH(sx, sz);
  B(b, MATS.stone, sx, sg - 0.2, sz, 1.0, 2.6, 0.4, rot, true);
  const runes = canvasTex(64, 256, (x, w, h) => { x.fillStyle = 'rgba(0,0,0,0)'; x.clearRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = 'bold 40px serif'; x.textAlign = 'center'; 'ᚱᚨᚢᛖᚾ'.split('').forEach((c, i) => x.fillText(c, w / 2, 45 + i * 46)); });
  const rm = new THREE.MeshBasicMaterial({ map: runes, transparent: true, color: new THREE.Color(1, 0.55, 0.15).multiplyScalar(2.4), toneMapped: false, depthWrite: false });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.9), rm); const [px, pz] = L(0.6, 4.6 + s * 0.215); p.position.set(px, sg + 1.25, pz); p.rotation.y = rot + (s < 0 ? Math.PI : 0); scene.add(p); }
  MARKET.runeMat = rm;
  { const [x, z] = L(-2.6, 4); postTorch(b, x, z); }
  addSign(L, 2.4, 3.7, g + 2.4, rot, "RUNA'S RUNE-HUT", 'Rune-colours · Blade-etching');
  shopPoint('runes', L, 0.6, 5.6, sg, 2.6, "Runa's Rune-hut: rune colours and etching");
}
function buildAlehouse() {
  const [cx, cz, rot] = MARKET_SITES.alehouse, b = BATCH.town, L = frame(cx, cz, rot), g = terrainH(cx, cz);
  // the bar under a lean-to, with barrels behind it
  for (const [lx, lz] of [[-3.6, -4.6], [3.6, -4.6], [-3.6, -2.4], [3.6, -2.4]]) { const [x, z] = L(lx, lz); cyl(b, MATS.oldWood, x, g, z, 0.15, 0.13, 3.0, 8, true); }
  { const [x, z] = L(0, -3.5); roofSlabs(b, MATS.shingle, x, z, rot, 7.6, 2.6, g + 3.0, 0.9, 0.5); }
  { const [x, z] = L(0, -2.7); B(b, MATS.plank, x, g, z, 6.2, 1.1, 0.7, rot, true); }
  for (let i = 0; i < 5; i++) { const [x, z] = L(-2.8 + i * 1.4, -4.2); cyl(b, MATS.oldWood, x, g, z, 0.45, 0.42, 1.0, 12, true); if (i % 2 === 0) cyl(b, MATS.oldWood, x, g + 1.0, z, 0.4, 0.38, 0.9, 12, false); }
  // two long tables with benches you can sit at
  for (const tz of [0, 2.6]) {
    { const [x, z] = L(0, tz); B(b, MATS.plank, x, g + 0.72, z, 4.6, 0.08, 0.95, rot, false); for (const tx of [-1.9, 1.9]) { const [px, pz] = L(tx, tz); B(b, MATS.oldWood, px, g, pz, 0.12, 0.72, 0.8, rot, true); } }
    for (const s of [-1, 1]) {
      const [x, z] = L(0, tz + s * 0.78); B(b, MATS.oldWood, x, g, z, 4.4, 0.44, 0.32, rot, false);
      for (let k = 0; k < 4; k++) { const [px, pz] = L(-1.6 + k * 1.07, tz + s * 0.78); MARKET.aleSeats.push(addSeat(px, g + 0.44, pz, rot + (s < 0 ? 0 : Math.PI))); }
    }
  }
  // fire pit
  const [fx, fz] = L(3.9, 1.3); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; b.add(MATS.stone, new THREE.DodecahedronGeometry(0.22), xform(fx + Math.cos(a) * 0.7, g + 0.1, fz + Math.sin(a) * 0.7)); }
  const fire = new THREE.Group(); for (let i = 0; i < 3; i++) fire.add(at(gcyl(0.07, 0.07, 0.9, gearMats().dark, 6), 0, 0.1, 0, 0, (i * Math.PI) / 3, Math.PI / 2)); const fl = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.9, 8), glowCoal()); fl.position.y = 0.5; fire.add(fl); fire.position.set(fx, g, fz); scene.add(fire); MARKET.coals.push(fl); MARKET.fire = new THREE.Vector3(fx, g + 0.6, fz);
  for (const [lx, lz] of [[-4.6, 3.8], [4.6, 3.8], [-4.6, -1.2]]) { const [x, z] = L(lx, lz); postTorch(b, x, z); }
  addSign(L, -3.6, 4.4, g + 2.6, rot, 'THE SALTED HORN', 'Mead · Ale · Sagas');
  { const [x, z] = L(-3.6, 4.4); cyl(b, MATS.oldWood, x, g, z, 0.12, 0.1, 2.8, 6, true); }
  shopPoint('alehouse', L, 0, -1.7, g, 2.6, 'The Salted Horn: mead, a round, a saga');
}
const _buildCityMk = buildCity;
buildCity = function () { _buildCityMk(); buildForge(); buildArmoury(); buildRuneHut(); buildAlehouse(); MARKET.built = true; };

// ---------- the people of the row ----------
const _poseMk = Char.prototype.pose;
Char.prototype.pose = function (state, v) {
  if (state === 'hammer') {
    _poseMk.call(this, 'idle', v); const ph = (this.t * 0.9) % 1, up = smooth(0.05, 0.62, ph), dn = smooth(0.62, 0.72, ph);
    v[C.sRX] = lerp(-0.7, -2.55, up) * (1 - dn) - 0.75 * dn; v[C.eRX] = lerp(-1.0, -1.5, up) * (1 - dn) - 0.35 * dn; v[C.sRZ] = -0.22; v[C.spX] = 0.3 + 0.15 * dn; v[C.sLX] = -0.95; v[C.eLX] = -0.75; v[C.sLZ] = 0.12; v[C.hipY] = 0.88; v[C.tLX] = -0.3; v[C.kLX] = 0.32; v[C.hdX] = 0.3; return;
  }
  if (state === 'grind') { _poseMk.call(this, 'idle', v); const s = Math.sin(this.t * 5); v[C.spX] = 0.45; v[C.sLX] = v[C.sRX] = -0.95 + 0.12 * s; v[C.eLX] = v[C.eRX] = -0.6; v[C.sLZ] = -0.25; v[C.sRZ] = 0.25; v[C.hipY] = 0.86; v[C.hdX] = 0.35; return; }
  _poseMk.call(this, state, v);
};
function holdTool(p, kind) {
  const M = gearMats(), g = new THREE.Group();
  if (kind === 'hammer') g.add(at(gcyl(0.016, 0.018, 0.42, M.leather, 6), 0, 0.12, 0), at(gbox(0.14, 0.07, 0.07, M.dark), 0, 0.33, 0));
  else g.add(at(gbox(0.02, 0.5, 0.02, M.dark), 0, 0.15, 0));
  g.position.set(0, -0.27, 0.02); g.rotation.set(Math.PI / 2, 0, 0); p.ch.J.faR.add(g);
}
const MARKET_FOLK = [
  ['Brand', 'Brand the smith', 'forge', 0.8, 0.1, 0, 'hammer', { top: 0x4a3a2a, apron: 0x2a1c12, bareArms: true, beard: 0x3a2218, hair: 0x2a1a10, height: 1.86 }],
  ['Kari', 'Kari, Brand\'s apprentice', null, 3.0, -1.1, Math.PI, 'grind', { top: 0x5a4a3a, height: 1.68 }],
  ['Hallgerd', 'Hallgerd the armourer', 'armoury', 0, 0.85, 0, 'tend', { top: 0x6a2a24, trim: 0xb8913f, dress: 0x4a2a24, hair: 0xb8743a, fem: true, height: 1.74 }],
  ['Runa', 'Runa the rune-carver', 'runes', 0.6, 5.3, Math.PI, 'work', { top: 0x2a2a3a, trim: 0x6a5aa0, dress: 0x22222e, hair: 0xe8e0d0, fem: true, height: 1.66 }],
  ['Asgerd', 'Asgerd, keeper of the Salted Horn', 'alehouse', 0, -3.3, 0, 'tend', { top: 0x5a6a4a, apron: 0xd8ccb0, dress: 0x4a5a3a, hair: 0xc9a060, fem: true, height: 1.7 }],
  ['Ottar', 'Ottar Silver-tongue, skald', null, 3.9, 2.4, Math.PI, 'idle', { top: 0x24427e, trim: 0xb8913f, hair: 0x9a9a92, beard: 0x9a9a92, height: 1.78 }],
];
const SITE_OF = { Brand: 'forge', Kari: 'forge', Hallgerd: 'armoury', Runa: 'runes', Asgerd: 'alehouse', Ottar: 'alehouse' };
function folkLook(name, o) {
  const fem = !!o.fem; return { name, height: o.height || rr(1.62, 1.84), skin: pick(SKINS), hair: o.hair ?? pick(HAIRS), hairStyle: fem ? pick(['long', 'bun']) : 'short', beard: fem ? null : o.beard ?? (rand() < 0.6 ? pick(HAIRS) : null), top: o.top, trim: o.trim ?? pick([0x9e2430, 0xb8913f, 0x24427e]), pants: 0x3a3028, boots: 0x241c16, belt: 0x3a2618, dress: o.dress ?? null, dressLen: 0.86, dressFlare: 0.25, apron: o.apron ?? null, bareArms: !!o.bareArms };
}
const XTRA_NAMES = ['Geirmund', 'Hervor', 'Skuli', 'Asvor', 'Thorkel', 'Gudrun', 'Hrafn', 'Ketilrid', 'Orvar', 'Svala', 'Eindridi', 'Ragnfrid', 'Bolli', 'Thorgerd', 'Vestein', 'Arnora', 'Hogni', 'Saldis'];
const KID_NAMES = ['little Ylva', 'little Sigtrygg', 'little Asta', 'little Hjalti', 'little Dalla', 'little Teit'];
const BARKS = ['Herring, fresh off the boats!', 'Amber from the eastern shore!', 'Combs of antler, fine as silk!', 'Furs for the winter, cheap!', 'Silver rings, weighed honest!', 'Whetstones! Keep that edge!', 'Mead by the jug!', 'Wool, dyed in woad!', 'Arrows, fletched with goose!', 'Bread, still warm!'];
const _spawnCrowdMk = spawnCrowd;
spawnCrowd = function () {
  _spawnCrowdMk();
  for (const [id, name, shop, lx, lz, dyaw, idle, o] of MARKET_FOLK) {
    const [cx, cz, rot] = MARKET_SITES[SITE_OF[id]], L = frame(cx, cz, rot), [x, z] = L(lx, lz);
    const p = new Person('Mk' + id, name, folkLook(name.split(' ')[0], o), V(x, z), { occ: 'trade', zone: 'city', yaw: rot + dyaw, idle });
    p.mode = 'stay'; p.shop = shop; MARKET.people.push(p);
    if (idle === 'hammer') { holdTool(p, 'hammer'); MARKET.smiths.push({ p, ph: 0, anvil: new THREE.Vector3(...(() => { const [ax, az] = L(0.8, 0.95); return [ax, terrainH(cx, cz) + 0.92, az]; })()) }); }
    if (id === 'Ottar') MARKET.talkers.push(p);
  }
  // a vendor behind every market stall
  for (const [sx, sz, rot] of [[26, -31, 0], [34, -31, 0], [42, -31, 0], [26, -17, Math.PI], [34, -17, Math.PI], [42, -17, Math.PI]]) {
    const L = frame(sx, sz, rot), [x, z] = L(0, -0.15), name = pick(XTRA_NAMES), p = new Person('Vend' + MARKET.vendors.length, name + ', stall-keeper', folkLook(name, { top: pick([0x5a4a3a, 0x6a5a48, 0x7a3a2a, 0x4a5a6a]), fem: rand() < 0.5 }), V(x, z), { occ: 'trader', zone: 'city', yaw: rot, idle: 'tend' });
    p.mode = 'stay'; MARKET.vendors.push(p);
  }
  // drinkers at the Salted Horn's benches
  const ale = MARKET.aleSeats; [0, 3, 6, 9, 13].forEach((i, k) => { const s = ale[i]; if (!s) return; const n = XTRA_NAMES[(k * 5) % XTRA_NAMES.length], p = new Person('Drink' + k, n, folkLook(n, { top: pick([0x5a4a3a, 0x3a4a5a, 0x6a2a24]), fem: k % 2 === 1 }), V(s.p.x, s.p.z), { occ: 'drinker', zone: 'city', yaw: s.rot, idle: 'sit' }); p.mode = 'stay'; p.ch.sitH = 0.6; s.taken = 'npc'; MARKET.talkers.push(p); });
  // more people on the streets, and children running between them
  const pts = TOWN_POINTS.filter((q) => q.zone === 'city'), n = IS_TOUCH || LITE ? 6 : XTRA_NAMES.length, kids = IS_TOUCH || LITE ? 2 : KID_NAMES.length;
  for (let i = 0; i < n; i++) { const name = XTRA_NAMES[i], s = pick(pts).p, p = new Person('Xtra' + i, name, folkLook(name, { top: pick([0x5a4a3a, 0x6a5a48, 0x4a5a6a, 0x7a3a2a, 0x5a6a4a, 0x3a4a5a]), fem: i % 2 === 1, dress: i % 2 ? pick([0x6a5a48, 0x4a5a6a, 0x7a5a3a]) : null }), V(s.x, s.z), { occ: pick(CROWD_OCC), zone: 'city' }); p.mode = 'wander'; CITY.crowd.push(p); }
  for (let i = 0; i < kids; i++) { const name = KID_NAMES[i], s = pick(pts).p, p = new Person('Kid' + i, name, folkLook(name.split(' ')[1], { top: pick([0x7a5a3a, 0x5a6a4a, 0x6a3a2a]), height: rr(1.12, 1.34), fem: i % 2 === 0, beard: null }), V(s.x, s.z), { occ: 'child', zone: 'city' }); p.mode = 'wander'; CITY.crowd.push(p); }
};

// ---------- talking to a shopkeeper opens their shop ----------
const _talkToMk = talkTo;
talkTo = function (n) { if (n.shop) { player.yaw = Math.atan2(n.pos.x - player.pos.x, n.pos.z - player.pos.z); n.ch.play('talk', 1.6); sfx('greet'); openShop(n.shop); return; } _talkToMk(n); };
const _findInteractMk = findInteract;
findInteract = function () { const r = _findInteractMk(); if (r && r.npc && r.npc.shop) return { ...r, label: SHOP_VERB[r.npc.shop] }; return r; };
const _useThingMk = useThing;
useThing = function (it) {
  if (it.id === 'shop') { openShop(it.shop); return; }
  if (it.id === 'bellows') { MARKET.bellowsT = 1.6; sfx('whoosh'); toast('You pump the bellows. The coals roar white-hot and Brand grunts his thanks.'); return; }
  _useThingMk(it);
};
const _locationAtMk = locationAt;
locationAt = function (x, z) {
  if (x > 0 && x < 20 && z > -46 && z < -16) return "Smiths' Row";
  if (Math.hypot(x - MARKET_SITES.alehouse[0], z - MARKET_SITES.alehouse[1]) < 9) return 'The Salted Horn';
  if (Math.hypot(x - MARKET_SITES.runes[0], z - MARKET_SITES.runes[1]) < 7) return "Runa's Rune-hut";
  if (x > 20 && x < 48 && z > -34 && z < -14) return 'The Market';
  return _locationAtMk(x, z);
};

// ---------- per frame: hammer strikes, forge fire, grindstone, skald, stall-keepers calling ----------
function updateMarket(dt) {
  if (!MARKET.built) return; const now = COMBAT.now || TIME, p = player.pos;
  for (const c of MARKET.coals) { const f = 0.85 + 0.15 * Math.sin(now * 13 + c.id) * Math.sin(now * 7.3) + (MARKET.bellowsT > 0 ? 0.6 : 0); c.material.color.setRGB(2.6 * f, 0.9 * f, 0.2 * f); }
  if (MARKET.bellowsT > 0) { MARKET.bellowsT -= dt; if (MARKET.bellows) MARKET.bellows.scale.y = 0.7 + 0.3 * Math.abs(Math.sin(now * 8)); }
  if (MARKET.grind) MARKET.grind.rotation.x += dt * 9;
  const nearForge = Math.hypot(p.x - MARKET_SITES.forge[0], p.z - MARKET_SITES.forge[1]) < 40;
  for (const s of MARKET.smiths) {
    const ph = (s.p.ch.t * 0.9) % 1; if (s.ph < 0.7 && ph >= 0.7 && nearForge && s.p.ch.root.visible) { sparks(s.anvil, 14, [1, 0.7, 0.3]); if (s.anvil.distanceTo(p) < 24) sfx('clang'); }
    s.ph = ph;
  }
  if (nearForge && rand() < dt * 6 && MARKET.coals[0]) { const c = MARKET.coals[0].position; PFX.spark && PFX.spark.emit(c.x + rr(-0.6, 0.6), c.y + 0.1, c.z + rr(-0.3, 0.3), rr(-0.3, 0.3), rr(1.5, 3.5), rr(-0.3, 0.3), 1, 0.55, 0.2, rr(0.5, 1.1)); }
  if (MARKET.fire && rand() < dt * 5 && MARKET.fire.distanceTo(p) < 40) PFX.spark && PFX.spark.emit(MARKET.fire.x + rr(-0.2, 0.2), MARKET.fire.y + 0.3, MARKET.fire.z + rr(-0.2, 0.2), rr(-0.3, 0.3), rr(1.5, 3), rr(-0.3, 0.3), 1, 0.5, 0.15, rr(0.6, 1.2));
  for (const t of MARKET.talkers) if (!t.ch.action && rand() < dt * 0.25 && t.pos.distanceTo(p) < 30) t.ch.play(rand() < 0.5 ? 'talk' : 'gesture', rr(1.5, 3));
  MARKET.barkT -= dt;
  if (MARKET.barkT <= 0 && UI_STATE.started) {
    MARKET.barkT = rr(4, 8); const v = MARKET.vendors.filter((x) => x.pos.distanceTo(p) < 16 && x.ch.root.visible);
    if (v.length) { const x = pick(v); floatText(x.pos.clone().add(_v.set(0, x.ch.o.height + 0.45, 0)), pick(BARKS), 'bark'); x.ch.play('gesture', 1.8); }
  }
}
const _hudMk = updateCombatHud;
updateCombatHud = function (dt) { _hudMk(dt); updateMarket(dt); };
setTimeout(() => { window.__game._m = () => ({ MARKET, MARKET_SITES }); }, 0);
