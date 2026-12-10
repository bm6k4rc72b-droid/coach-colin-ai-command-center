// ===== Sólvangr, playable: the Causeway of Light runs from the end of the long quay out over the fjord to the Drowned
// Ward, a round plaza of moon-stone around a spirit-well, then a great stair climbs to the Sun-Spire's terrace, where
// Hrímgeirr, the Drowned King, keeps his hoard. Drowned thralls and Sun-Spire wardens hold the way (they re-form
// after a while; the King does not). Wells restore health and mead; fall into the fjord out here and the spirit-
// lights carry you back to the last stone you stood on. All original design. =====
const SOLV = {
  dock: new THREE.Vector3(-60, 1.35, 151), plaza: new THREE.Vector3(0, 6, 330), R: 34, terrace: new THREE.Vector3(20, 18, 425), tIn: 13.5, tOut: 30,
  path: null, foes: [], king: null, kingDown: false, chest: false, safe: new THREE.Vector3(), wet: 0, arrived: false, shards: [], floor: null, lights: [], beam: null,
};
function inSolvangr(x, z) { return x > -95 && x < 80 && z > 140 && z < 470; }
// keep the skyline's scenery spires out of the walkable district
function solvClear(x, z, r) {
  const P = SOLV.plaza, T = SOLV.terrace, dx = T.x - P.x, dz = T.z - P.z, L2 = dx * dx + dz * dz, u = clamp(((x - P.x) * dx + (z - P.z) * dz) / L2, 0, 1);
  return Math.hypot(x - (P.x + dx * u), z - (P.z + dz * u)) > 52 + r;
}
Object.assign(ETYPES, {
  drowned: { ...ETYPES.draugr, name: 'Drowned Thrall', xp: 50, sight: 26, look: { skin: 0x6f8f9a, hair: 0x1a2a30, top: 0x1c2a30, sleeve: 0x22323a, pants: 0x162026, trim: 0x3fa0b0, hood: 0x14202a } },
  drownedGuard: { ...ETYPES.huskarl, name: 'Sun-Spire Warden', hp: 170, xp: 85, sight: 26, look: { skin: 0x7f949c, hair: 0x1a2a30, top: 0x24323c, sleeve: 0x8a98a4, pants: 0x1a2228, trim: 0x9ab0c0, fur: 0x2a3a44, beard: 0x3a4a54 } },
  drownedKing: { ...ETYPES.warlord, name: 'Hrímgeirr, the Drowned King', hp: 900, dmg: 24, xp: 500, sight: 34, height: 2.35, posture: 320, look: { skin: 0x6a8490, hair: 0xb8c8d0, top: 0x1a2430, sleeve: 0x2a3640, pants: 0x121820, trim: 0x8fd0e0, fur: 0x3a4a58, beard: 0xb8c8d0, helmet: 0x2a3440, paint: 0x2a6070 } },
});
Object.assign(CAST_FOE, { drowned: 'cutthroat', drownedGuard: 'wolfhead', drownedKing: 'berserker' });

function solvCanvas(size, draw) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function solvFloorTex(glow) {
  return solvCanvas(1024, (x, S) => {
    const c = S / 2;
    if (!glow) { const g = x.createRadialGradient(c, c, 0, c, c, c); g.addColorStop(0, '#c9d2dc'); g.addColorStop(1, '#7f8a96'); x.fillStyle = g; x.fillRect(0, 0, S, S); for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(40,50,60,${Math.random() * 0.12})`; x.fillRect(Math.random() * S, Math.random() * S, 2 + Math.random() * 6, 1 + Math.random() * 3); } }
    else { x.fillStyle = '#000'; x.fillRect(0, 0, S, S); }
    x.strokeStyle = glow ? 'rgba(130,235,255,0.95)' : 'rgba(40,52,64,0.7)'; x.lineWidth = glow ? 4 : 3;
    for (const r of [0.14, 0.33, 0.6, 0.93]) { x.beginPath(); x.arc(c, c, c * r, 0, Math.PI * 2); x.stroke(); }
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; x.beginPath(); x.moveTo(c + Math.cos(a) * c * 0.33, c + Math.sin(a) * c * 0.33); x.lineTo(c + Math.cos(a) * c * 0.93, c + Math.sin(a) * c * 0.93); x.stroke(); }
    x.fillStyle = glow ? 'rgba(160,240,255,0.95)' : 'rgba(40,52,64,0.6)'; x.font = `${S * 0.035}px serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    const R = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ'; for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2; x.save(); x.translate(c + Math.cos(a) * c * 0.465, c + Math.sin(a) * c * 0.465); x.rotate(a + Math.PI / 2); x.fillText(R[i % R.length], 0, 0); x.restore(); }
  });
}
function buildSolvDistrict() {
  const SB = new Batch('solvangr'), glows = [];
  const moon = new THREE.MeshStandardMaterial({ color: 0xb4bec9, map: TEX.rock, roughness: 0.55, metalness: 0.15 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x3e4955, map: TEX.rock, roughness: 0.6, metalness: 0.3 });
  const glowM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.3, 1.7), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const P = SOLV.plaza, T = SOLV.terrace; P.R = SOLV.R;
  // ---- the Causeway of Light, from the end of the long quay to the Drowned Ward's gate ----
  const path = (SOLV.path = new THREE.QuadraticBezierCurve3(new THREE.Vector3(SOLV.dock.x, 0, SOLV.dock.z), new THREE.Vector3(-62, 0, 245), new THREE.Vector3(P.x, 0, P.z - P.R + 1)));
  const N = 52, edgeL = [], edgeR = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = path.getPoint(t), tg = path.getTangent(t), rot = Math.atan2(tg.x, tg.z), top = lerp(SOLV.dock.y, P.y, smooth(0, 1, t)), sx = Math.cos(rot), sz = -Math.sin(rot);
    B(SB, moon, p.x, top - 0.7, p.z, 5.4, 0.7, 5.4, rot, true);
    for (const s of [-1, 1]) addCollider(p.x + sx * s * 2.8, p.z + sz * s * 2.8, 0.15, 2.4, rot, top - 1, top + 0.95); // parapets
    edgeL.push(new THREE.Vector3(p.x - sx * 2.72, top + 0.04, p.z - sz * 2.72)); edgeR.push(new THREE.Vector3(p.x + sx * 2.72, top + 0.04, p.z + sz * 2.72));
    if (i % 4 === 2) cyl(SB, dark, p.x, -8, p.z, 1.1, 0.8, top - 0.7 + 8, 8, false);
    if (i % 6 === 3) for (const s of [-1, 1]) { const lx = p.x + sx * s * 2.95, lz = p.z + sz * s * 2.95; cyl(SB, dark, lx, top, lz, 0.1, 0.07, 3.1, 6, false); const o = new THREE.SphereGeometry(0.28, 10, 8); o.translate(lx, top + 3.3, lz); glows.push(o); }
  }
  for (const e of [edgeL, edgeR]) glows.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(e), 120, 0.07, 4, false));
  // ---- the Drowned Ward: a round plaza of moon-stone ----
  cyl(SB, moon, P.x, -1.5, P.z, P.R + 1.5, P.R, P.y + 1.5, 48, false);
  for (let k = 0; k < 4; k++) addCollider(P.x, P.z, P.R * 0.93, P.R * 0.93, k * Math.PI / 8, -1.5, P.y);
  const floorM = new THREE.MeshStandardMaterial({ map: solvFloorTex(false), emissiveMap: solvFloorTex(true), emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.45, metalness: 0.2 });
  const fl = new THREE.Mesh(new THREE.CircleGeometry(P.R, 72), floorM); fl.rotation.x = -Math.PI / 2; fl.position.set(P.x, P.y + 0.02, P.z); fl.receiveShadow = true; scene.add(fl); SOLV.floor = floorM;
  // broken colonnade with glowing bands
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * TAU + 0.11; if (Math.abs(Math.sin(a)) > 0.93) continue; // leave the gate and the stair open
    const x = P.x + Math.cos(a) * (P.R - 3.2), z = P.z + Math.sin(a) * (P.R - 3.2), h = i % 3 === 0 ? rr(2.4, 4) : rr(6, 11);
    cyl(SB, moon, x, P.y, z, 1.05, 0.9, h, 12, true); const tr = new THREE.TorusGeometry(1.02, 0.07, 4, 20); tr.rotateX(Math.PI / 2); tr.translate(x, P.y + h * 0.55, z); glows.push(tr);
  }
  for (const [a, len] of [[0.9, 9], [2.6, 7], [4.4, 8]]) { const x = P.x + Math.cos(a) * 17, z = P.z + Math.sin(a) * 17; B(SB, moon, x, P.y, z, 1.8, 1.7, len, a + 0.6, true); }
  // the gate where the causeway arrives, and the spirit-well at the centre
  for (const s of [-1, 1]) cyl(SB, moon, P.x + s * 4.4, P.y, P.z - P.R + 1.5, 1.0, 0.85, 10, 12, true);
  B(SB, dark, P.x, P.y + 10, P.z - P.R + 1.5, 11.5, 1.4, 1.9, 0, false);
  { const g = new THREE.BoxGeometry(8.6, 0.12, 0.2); g.translate(P.x, P.y + 9.9, P.z - P.R + 0.5); glows.push(g); }
  cyl(SB, dark, P.x, P.y, P.z, 4.6, 4.2, 1.1, 24, true);
  { const w = new THREE.CircleGeometry(3.9, 32); w.rotateX(-Math.PI / 2); w.translate(P.x, P.y + 1.0, P.z); glows.push(w); }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.6, 60, 20, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 1.0, 1.3), transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.set(P.x, P.y + 31, P.z); scene.add(beam); SOLV.beam = beam;
  INTERACT.push({ id: 'solvWell', pos: new THREE.Vector3(P.x, P.y, P.z), r: 5.6, label: 'Drink from the spirit-well' });
  // shards of crystal turning slowly over the plaza
  const shardM = new THREE.MeshStandardMaterial({ color: 0x8a7cff, emissive: new THREE.Color(0.45, 0.3, 1.2), emissiveIntensity: 1.2, roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.9 });
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(rr(0.8, 1.6), 0), shardM); m.scale.y = 2.2; scene.add(m); SOLV.shards.push({ m, a: i / 6 * TAU, r: rr(9, 20), y: P.y + rr(11, 19), sp: rr(0.05, 0.12) }); }
  // ---- the great stair up to the Sun-Spire terrace ----
  const tdir = new THREE.Vector3(P.x - T.x, 0, P.z - T.z).normalize(), S1 = T.clone().addScaledVector(tdir, SOLV.tOut - 2);
  const S0 = new THREE.Vector3(6, 0, P.z + Math.sqrt(P.R * P.R - 36) - 3), steps = 27, srot = Math.atan2(S1.x - S0.x, S1.z - S0.z), ssx = Math.cos(srot), ssz = -Math.sin(srot);
  const sl = [], sr = [];
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps, x = lerp(S0.x, S1.x, t), z = lerp(S0.z, S1.z, t), top = P.y + (T.y - P.y) * (i + 1) / steps;
    B(SB, moon, x, -1.5, z, 7.2, top + 1.5, 1.62, srot, true);
    for (const s of [-1, 1]) addCollider(x + ssx * s * 3.75, z + ssz * s * 3.75, 0.2, 0.9, srot, top - 1, top + 1.1);
    sl.push(new THREE.Vector3(x - ssx * 3.55, top + 0.05, z - ssz * 3.55)); sr.push(new THREE.Vector3(x + ssx * 3.55, top + 0.05, z + ssz * 3.55));
  }
  for (const e of [sl, sr]) glows.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(e), 60, 0.07, 4, false));
  SOLV.stairTop = S1.clone(); SOLV.stairTop.y = T.y;
  // ---- the Sun-Spire terrace: a ring of stone around the spire, with parapets ----
  const SEG = 24, midR = (SOLV.tIn + SOLV.tOut) / 2, stairA = Math.atan2(tdir.z, tdir.x);
  for (let k = 0; k < SEG; k++) {
    const a = k / SEG * TAU, x = T.x + Math.cos(a) * midR, z = T.z + Math.sin(a) * midR;
    B(SB, k % 2 ? moon : dark, x, -1.5, z, SOLV.tOut - SOLV.tIn + 0.4, T.y + 1.5, TAU * SOLV.tOut / SEG + 0.6, -a, true);
    let da = Math.abs(((a - stairA + Math.PI) % TAU + TAU) % TAU - Math.PI);
    if (da > 0.27) addCollider(T.x + Math.cos(a) * (SOLV.tOut - 0.3), T.z + Math.sin(a) * (SOLV.tOut - 0.3), 0.3, TAU * SOLV.tOut / SEG / 2 + 0.3, -a, T.y - 1, T.y + 1.1);
  }
  { const r = new THREE.TorusGeometry(SOLV.tOut - 0.3, 0.09, 4, 96); r.rotateX(Math.PI / 2); r.translate(T.x, T.y + 0.06, T.z); glows.push(r); const r2 = new THREE.TorusGeometry(SOLV.tIn + 2, 0.09, 4, 72); r2.rotateX(Math.PI / 2); r2.translate(T.x, T.y + 0.06, T.z); glows.push(r2); }
  // the Sun-Spire itself
  const pts = []; for (let k = 0; k <= 24; k++) { const t = k / 24, y = -2 + t * 232; let r = 12.5 * (1.15 - 0.95 * Math.pow(t, 0.65)); r += 4 * Math.exp(-Math.pow((t - 0.78) / 0.05, 2)); if (t > 0.95) r *= (1 - t) / 0.05 * 0.9 + 0.05; pts.push(new THREE.Vector2(Math.max(0.2, r), y)); }
  const sg = new THREE.LatheGeometry(pts, 24), uv = sg.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 8, uv.getY(k) * 16);
  sg.translate(T.x, 0, T.z); const spire = new THREE.Mesh(sg, SOLVANGR.stone || moon); spire.castShadow = true; scene.add(spire);
  solidCyl(T.x, T.z, 12.8, -2, 240);
  { const d = new THREE.PlaneGeometry(4, 7); d.rotateY(Math.atan2(tdir.x, tdir.z)); d.translate(T.x + tdir.x * 12.9, T.y + 3.5, T.z + tdir.z * 12.9); glows.push(d); }
  for (let k = 0; k < 4; k++) { const a = stairA + Math.PI + (k - 1.5) * 0.55, x = T.x + Math.cos(a) * 24, z = T.z + Math.sin(a) * 24; cyl(SB, dark, x, T.y, z, 0.9, 0.6, 1.6, 10, true); const o = new THREE.OctahedronGeometry(0.6, 0); o.scale(1, 1.8, 1); o.translate(x, T.y + 2.6, z); glows.push(o); }
  // the King's hoard, behind the spire from the stair
  const ca = stairA + Math.PI, cx = T.x + Math.cos(ca) * 22, cz = T.z + Math.sin(ca) * 22;
  B(SB, dark, cx, T.y, cz, 1.8, 1.0, 1.1, -ca, true); B(SB, MAT.metal || dark, cx, T.y + 1.0, cz, 1.85, 0.18, 1.15, -ca, false);
  SOLV.chestPos = new THREE.Vector3(cx, T.y, cz); SOLV.kingPos = new THREE.Vector3(T.x + Math.cos(ca) * 17, T.y, T.z + Math.sin(ca) * 17);
  INTERACT.push({ id: 'solvChest', pos: SOLV.chestPos.clone(), r: 2.6, label: "Open the Drowned King's hoard" });
  // a runestone at the foot of the causeway tells you where it goes
  B(SB, dark, SOLV.dock.x + 3.6, SOLV.dock.y, SOLV.dock.z + 1, 0.9, 2.4, 0.5, 0, true);
  { const g = new THREE.BoxGeometry(0.5, 1.6, 0.04); g.translate(SOLV.dock.x + 3.6, SOLV.dock.y + 1.3, SOLV.dock.z + 0.73); glows.push(g); }
  INTERACT.push({ id: 'solvStone', pos: new THREE.Vector3(SOLV.dock.x + 3.6, SOLV.dock.y, SOLV.dock.z + 1), r: 2.4, label: 'Read the runestone' });
  SB.build(scene);
  for (const g of glows) if (g.attributes.uv) g.deleteAttribute('uv');
  const gm = new THREE.Mesh(mergeGeometries(glows.map((g) => (g.index ? g.toNonIndexed() : g)), false), glowM); gm.frustumCulled = false; gm.renderOrder = 2; scene.add(gm); SOLV.glowM = glowM;
  for (const p of [new THREE.Vector3(P.x, P.y + 6, P.z), new THREE.Vector3(T.x + tdir.x * 20, T.y + 5, T.z + tdir.z * 20)]) { const l = new THREE.PointLight(0x7fe6ff, 0, 46, 1.6); l.position.copy(p); scene.add(l); SOLV.lights.push(l); }
}
const _buildCitySolvD = buildCity;
buildCity = function () { _buildCitySolvD(); try { buildSolvDistrict(); } catch (e) { console.warn('Solvangr district', e && e.stack); } };
// ---- the foes ----
const _spawnEnemiesSolv = spawnEnemies;
spawnEnemies = function () {
  _spawnEnemiesSolv();
  if (!SOLV.path) return;
  const put = (type, x, z, yaw, respawn = true) => { const e = new Enemy(type, new THREE.Vector3(x, groundAt(x, z, 99), z)); e.yaw = yaw ?? rand() * TAU; e.respawns = respawn; e.solv = true; SOLV.foes.push(e); return e; };
  for (const t of [0.42, 0.72]) { const p = SOLV.path.getPoint(t); put('drowned', p.x, p.z, Math.PI); }
  const P = SOLV.plaza; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.4, r = i % 2 ? 12 : 22; put(i % 3 === 2 ? 'drownedGuard' : 'drowned', P.x + Math.cos(a) * r, P.z + Math.sin(a) * r); }
  const S = SOLV.stairTop; for (const s of [-1, 1]) put('drownedGuard', S.x + s * 5, S.z + 3);
  const k = SOLV.kingPos; SOLV.king = put('drownedKing', k.x, k.z, Math.atan2(SOLV.terrace.x - k.x, SOLV.terrace.z - k.z), false);
};
// ---- per frame ----
const _useThingSolv = useThing;
useThing = function (it) {
  if (it.id === 'solvWell') { COMBAT.hp = COMBAT.maxHp; if (typeof FLASK !== 'undefined') FLASK.n = FLASK.max; COMBAT.st = COMBAT.maxSt; sfx('rune'); toast('The spirit-well is cold and bright. Your wounds close and your horn is full again.'); return; }
  if (it.id === 'solvStone') { sfx('rune'); toast('"The Causeway of Light runs to Sólvangr, the drowned city. Its King still holds the Sun-Spire, and his hoard with him."'); return; }
  if (it.id === 'solvChest') {
    if (!SOLV.kingDown) { toast('The hoard is sealed with frost. It will not open while the Drowned King stands.'); return; }
    if (SOLV.chest) { toast('The hoard is empty now. The song of it is yours.'); return; }
    SOLV.chest = true; FLAGS.SILVER = flag('SILVER') + 300; FLAGS.SOLVANGR = 1; for (const k of ['helm:ashcrown', 'weapon:vetrnott', 'rune:seidr']) GEAR.owned.add(k);
    sfx('saga'); floatText(it.pos.clone().add(_v.set(0, 1.5, 0)), '+300 silver', 'silver');
    toast("The Drowned King's hoard: 300 silver, the Crown of Ash, Vetrnótt and the seiðr runes. Wear them from the smiths and the rune-hut."); return;
  }
  return _useThingSolv(it);
};
const _locationAtSolv = locationAt;
locationAt = function (x, z) {
  if (SOLV.path) {
    if (Math.hypot(x - SOLV.terrace.x, z - SOLV.terrace.z) < SOLV.tOut + 2) return 'The Sun-Spire';
    if (Math.hypot(x - SOLV.plaza.x, z - SOLV.plaza.z) < SOLV.R + 2) return 'Sólvangr · the Drowned Ward';
    if (inSolvangr(x, z) && z > 150) return z > 300 ? 'The Great Stair' : 'The Causeway of Light';
  }
  return _locationAtSolv(x, z);
};
function updateSolvDistrict(dt) {
  if (!SOLV.path) return;
  const night = clamp(1 - ENV.daylight * 1.2, 0, 1), t = COMBAT.now || TIME;
  SOLV.glowM.opacity = 0.45 + night * 0.5; SOLV.floor.emissiveIntensity = 0.35 + night * 1.6 + Math.sin(t * 1.3) * 0.1;
  SOLV.beam.material.opacity = 0.1 + night * 0.25; for (const l of SOLV.lights) l.intensity = (0.4 + night * 2.2) * 60;
  for (const s of SOLV.shards) { s.a += s.sp * dt; s.m.position.set(SOLV.plaza.x + Math.cos(s.a) * s.r, s.y + Math.sin(t * 0.7 + s.r) * 0.8, SOLV.plaza.z + Math.sin(s.a) * s.r); s.m.rotation.y += dt * 0.6; }
  // tint the drowned (the cast models land after the world is up) and keep them out of the water
  for (const e of SOLV.foes) {
    if (e.ch.model && !e._tint) { e._tint = true; const c = e === SOLV.king ? [0.62, 0.6, 0.95] : [0.6, 0.82, 0.95]; if (e.mat && e.mat.color) e.mat.color.setRGB(...c); if (e === SOLV.king) e.ch.root.scale.setScalar(1.1); }
    if (!e.dead && e.pos.y < SEA_Y - 0.5) { e.pos.copy(e.spawn); e.visY = e.pos.y; e.aggro = false; e.state = 'idle'; }
  }
  const p = player.pos, here = inSolvangr(p.x, p.z);
  if (here && player.onGround && !player.inWater && p.y > 1) SOLV.safe.copy(p);
  if (here && (player.inWater || p.y < WATER_Y - 1.2)) { SOLV.wet += dt; if (SOLV.wet > 1.4) { if (SOLV.safe.lengthSq() === 0) SOLV.safe.copy(SOLV.dock); SOLV.wet = 0; window.__game.teleport(SOLV.safe.x, SOLV.safe.z, SOLV.safe.y + 0.2); toast('The spirit-lights lift you from the fjord.'); } } else SOLV.wet = 0;
  if (!SOLV.arrived && Math.hypot(p.x - SOLV.plaza.x, p.z - SOLV.plaza.z) < SOLV.R) { SOLV.arrived = true; sfx('saga'); toast('Sólvangr, the drowned city. Its people went into the sea; something of them stayed.'); }
  const K = SOLV.king;
  if (K && !K.dead && Math.hypot(p.x - SOLV.terrace.x, p.z - SOLV.terrace.z) < SOLV.tOut && Math.abs(p.y - SOLV.terrace.y) < 3) { if (!K.aggro) { K.alertNow(); toast('Hrímgeirr, the Drowned King, rises from his throne of frost.'); } COMBAT.boss = K; }
  if (K && K.dead && !SOLV.kingDown) { SOLV.kingDown = true; sfx('saga'); toast("The Drowned King falls. His hoard lies open behind the spire."); }
}
const _updHudSolvD = updateCombatHud;
updateCombatHud = function (dt) { try { updateSolvDistrict(dt); } catch (e) { console.warn('solv', e); } _updHudSolvD(dt); };
setTimeout(() => { if (window.__game) { window.__game._sv = () => SOLV; window.__game._gnd = groundAt; } }, 0);
