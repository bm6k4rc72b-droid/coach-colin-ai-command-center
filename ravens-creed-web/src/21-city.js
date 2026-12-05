// ===== Valdrheim grown into a walled city: a northern palisade with a gate and towers facing the mountains, new
// districts, a market square, sheep pens, crowds, and breakable props everywhere (crates, barrels, stalls, walls, boulders) =====
const CITY = { gate: null, gatePos: new THREE.Vector3(72, 0, -87), wallZ: -87, sections: [], crowd: [] };
const CITY_HOUSES = [[10, -75, 0], [26, -76, 0], [42, -74, 0], [12, -60, Math.PI], [28, -61, Math.PI], [44, -59, Math.PI], [100, -74, 0], [116, -75, 0], [132, -73, 0], [102, -59, Math.PI], [118, -58, Math.PI], [134, -57, Math.PI], [139, -30, Math.PI / 2], [140, -12, Math.PI / 2], [96, 40, Math.PI], [112, 44, Math.PI], [18, -2, Math.PI / 2], [140, 6, Math.PI / 2]];
function buildCity() {
  const b = BATCH.town, z = CITY.wallZ;
  // palisade sections (breakable) with a gate and two gate towers
  const run = (a, b2) => { for (let x = a; x < b2 - 0.5; x += 6) { const len = Math.min(6, b2 - x); CITY.sections.push(makePalisade(x + len / 2, z, 0, len)); } };
  run(-4, CITY.gatePos.x - 3); run(CITY.gatePos.x + 3, 148);
  CITY.gatePos.y = terrainH(CITY.gatePos.x, z); CITY.gate = makeGate(CITY.gatePos.x, z, 0, 6);
  for (const s of [-1, 1]) {
    const tx = CITY.gatePos.x + s * 4.6, g = terrainH(tx, z);
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cyl(b, MATS.oldWood, tx + dx * 1.1, g, z + dz * 1.1, 0.18, 0.16, 7.5, 6, true);
    B(b, MATS.plank, tx, g + 5.2, z, 3, 0.25, 3, 0, true); B(b, MATS.oldWood, tx, g + 5.45, z - 1.4, 3, 1, 0.15, 0, false); B(b, MATS.oldWood, tx, g + 5.45, z + 1.4, 3, 1, 0.15, 0, false);
    roofSlabs(b, MATS.shingle, tx, z, 0, 3.4, 3.4, g + 6.4, 1.6, 0.4); torch(b, tx - s * 1.6, g + 3, z + 1.6, 0);
  }
  // houses in the new districts
  for (const [x, zz, rot] of CITY_HOUSES) { const h = longhouse(b, x, zz, rot, rr(11, 14), rr(6.5, 7.8), { roof: rand() < 0.6 ? MATS.thatch : MATS.shingle }); TOWN_POINTS.push({ p: h.doorOut.clone(), zone: 'city' }); }
  // market square
  for (const [x, zz, rot] of [[26, -31, 0], [34, -31, 0], [42, -31, 0], [26, -17, Math.PI], [34, -17, Math.PI], [42, -17, Math.PI]]) makeStall(x, zz, rot);
  for (let i = 0; i < 16; i++) TOWN_POINTS.push({ p: new THREE.Vector3(rr(22, 46), 0, rr(-28, -20)), zone: 'city' });
  // streets
  for (let x = 6; x <= 140; x += 8) for (const zz of [-67, -46, 22]) TOWN_POINTS.push({ p: new THREE.Vector3(x + rr(-2, 2), 0, zz + rr(-2, 2)), zone: 'city' });
  // sheep pens of dry stone
  for (const [x, zz, rot, len] of [[22, 28, 0, 12], [22, 42, 0, 12], [16, 35, Math.PI / 2, 13], [28, 35, Math.PI / 2, 5]]) makeStoneWall(x, zz, rot, len);
  // crates and barrels by houses, the market and the gate
  const spots = [[20, -24], [48, -24], [30, -12], [66, -82], [78, -82], [60, -50], [90, -50], [106, -66], [126, -66], [18, -66], [36, -68], [130, -20], [100, 28], [120, 36], [52, 8], [8, 20], [88, -20], [58, 30]];
  spots.forEach(([x, zz], i) => { if (i % 3 === 0) makeBarrel(x, zz); else makeCrateStack(x, zz); if (i % 2) makeBarrel(x + 1.6, zz + 0.8); });
  // boulders on the mountain slope above the wall, and a few inside
  for (const [x, zz, r] of [[28, -112, 2.2], [52, -118, 1.8], [96, -110, 2.4], [124, -116, 2], [80, -126, 2.6], [10, -105, 1.6], [140, -104, 1.8], [146, 40, 1.5], [-2, 44, 1.4]]) makeBoulder(x, zz, r);
}
// a bigger crowd for the city (fewer on phones)
const CROWD_NAMES = ['Sigvald', 'Thyra', 'Eyvind', 'Ingrid', 'Bersi', 'Ragnhild', 'Hakon', 'Solveig', 'Vigdis', 'Grim', 'Torunn', 'Ulf', 'Signy', 'Kolbein', 'Aud', 'Ottar', 'Helga', 'Steinar', 'Ylva', 'Gunnar', 'Ase', 'Bard', 'Rannveig', 'Leif', 'Gyda', 'Snorri', 'Jorunn', 'Alf'];
const CROWD_OCC = ['potter', 'tanner', 'baker', 'fletcher', 'comb-maker', 'weaver', 'cooper', 'farmer', 'cook', 'trader', 'stable-hand', 'jeweller'];
function spawnCrowd() {
  const n = IS_TOUCH || LITE ? 12 : CROWD_NAMES.length, pts = TOWN_POINTS.filter((q) => q.zone === 'city');
  for (let i = 0; i < n; i++) {
    const name = CROWD_NAMES[i], fem = /a$|d$|n$|e$|ild$|run$|unn$/.test(name) && !['Sigvald', 'Eyvind', 'Hakon', 'Grim', 'Kolbein', 'Ottar', 'Steinar', 'Gunnar', 'Bard', 'Leif', 'Alf', 'Ulf', 'Bersi', 'Aud'].includes(name);
    const look = { name, height: rr(1.6, 1.88), skin: pick(SKINS), hair: pick(HAIRS), hairStyle: fem ? pick(['long', 'bun']) : 'short', beard: fem ? null : rand() < 0.7 ? pick(HAIRS) : null, top: pick([0x5a4a3a, 0x6a5a48, 0x4a5a6a, 0x7a3a2a, 0x5a6a4a, 0x3a4a5a]), trim: pick([0x9e2430, 0xb8913f, 0x24427e]), pants: 0x3a3028, boots: 0x241c16, belt: 0x3a2618, dress: fem ? pick([0x6a5a48, 0x4a5a6a, 0x7a5a3a, 0x5a3a4a]) : null, dressLen: 0.86, dressFlare: 0.3, apron: fem && rand() < 0.5 ? 0xd8ccb0 : null };
    const s = pick(pts).p, p = new Person('Crowd' + i, name, look, V(s.x, s.z), { occ: pick(CROWD_OCC), zone: 'city' }); p.mode = 'wander'; CITY.crowd.push(p);
  }
}
