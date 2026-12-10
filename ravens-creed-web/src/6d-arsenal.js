// ===== Arsenal: forged weapons (the Dane axe, crimson katanas, buster swords and gunblades), armour worn on the hero
// (helms, shoulders, capes, dyes and rune colours), the hero creator shown on first start, and the shop panel that the
// smiths of Smiths' Row use (6f-market.js). Combat feel per weapon lives in 6e-strikes.js. =====
const GEAR = { weapon: 'axe', helm: 'none', shoulders: 'none', cape: 'none', dye: 'weathered', rune: 'ember', etch: 0, owned: new Set(), parts: {}, glowMats: [], rounds: 6, roundT: 0 };
const LOADOUT_KEY = 'rc-loadout-v1';
const gmat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, metalness: o.m ?? 0.95, roughness: o.r ?? 0.32, map: o.map || null, side: o.side || THREE.FrontSide, emissive: o.e ?? 0x000000 });
const glowMat = (rgb) => new THREE.MeshBasicMaterial({ color: new THREE.Color(rgb[0], rgb[1], rgb[2]), toneMapped: false });
const GM = {};
function gearMats() {
  if (GM.steel) return GM;
  Object.assign(GM, {
    steel: gmat(0xbfc4cb, { r: 0.24 }), iron: gmat(0x5e6268, { r: 0.5, map: TEX.rock }), dark: gmat(0x24262a, { r: 0.42 }), gold: gmat(0xc9a040, { r: 0.28 }),
    black: gmat(0x111113, { m: 0.3, r: 0.55 }), leather: gmat(0x3a2618, { m: 0, r: 0.85, map: TEX.fabric }), redLeather: gmat(0x5a1410, { m: 0, r: 0.8, map: TEX.fabric }),
    bone: gmat(0xd9cdb2, { m: 0, r: 0.6 }), fur: gmat(0x4a3526, { m: 0, r: 1, map: TEX.fabric }), greyFur: gmat(0x77726a, { m: 0, r: 1, map: TEX.fabric }),
    dragon: gmat(0x7a1418, { m: 0.85, r: 0.3 }), feather: gmat(0x0c0c10, { m: 0.1, r: 0.5, side: THREE.DoubleSide }),
  });
  return GM;
}
const runeRGB = () => (RUNES.find((r) => r.id === GEAR.rune) || RUNES[0]).rgb;
function runeGlow(k = 1) { const c = runeRGB(), m = glowMat([c[0] * 2.2 * k, c[1] * 2.2 * k, c[2] * 2.2 * k]); GEAR.glowMats.push({ m, k }); return m; }
function recolorRuneGlow() { const c = runeRGB(); for (const g of GEAR.glowMats) g.m.color.setRGB(c[0] * 2.2 * g.k, c[1] * 2.2 * g.k, c[2] * 2.2 * g.k); }

// ---------- mesh helpers (weapons: grip at the origin, blade along +y, edge toward +x) ----------
function plate(pts, depth, mat, bevel = 0.003) {
  const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 4 }); g.translate(0, 0, -depth / 2);
  return new THREE.Mesh(g, mat);
}
const gcyl = (r0, r1, h, mat, seg = 10, open = false, ts = 0, tl = TAU) => new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, seg, 1, open, ts, tl), mat);
const gbox = (x, y, z, mat) => new THREE.Mesh(new THREE.BoxGeometry(x, y, z), mat);
const gsph = (r, mat, ws = 12, hs = 8, t0 = 0, tl = Math.PI) => new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs, 0, TAU, t0, tl), mat);
const at = (m, x, y, z, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; };
function taperedHorn(pts, r0, mat, seg = 16) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(curve, seg, r0, 8, false), P = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) { curve.getPointAt(i / seg, c); const k = 1 - 0.88 * (i / seg); for (let j = 0; j <= 8; j++) { const n = i * 9 + j; v.fromBufferAttribute(P, n).sub(c).multiplyScalar(k).add(c); P.setXYZ(n, v.x, v.y, v.z); } }
  g.computeVertexNormals(); return new THREE.Mesh(g, mat);
}
function finishWeapon(g, tip, base, muzzle) { g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); g.userData.tip = tip; g.userData.base = base; if (muzzle) g.userData.muzzle = muzzle; return g; }

function makeKatana(o) {
  const M = gearMats(), g = new THREE.Group(), L = o.len, y0 = 0.27, N = 16, edge = [], spine = [], hamon = [];
  for (let i = 0; i <= N; i++) { const t = i / N, y = y0 + t * L, c = -0.075 * t * t, w = lerp(0.036, 0.027, t); edge.push([c + w * 0.55, y]); spine.push([c - w * 0.45, y]); hamon.push([c + w * 0.55 - 0.009, y]); }
  const tipY = y0 + L + 0.075, tipX = -0.075 - 0.012;
  const bladeM = new THREE.MeshStandardMaterial({ color: o.blade, metalness: 0.92, roughness: 0.18, emissive: o.bladeE || 0x000000 });
  g.add(plate([...edge, [tipX + 0.006, tipY], ...spine.slice().reverse()], 0.007, bladeM, 0.002));
  g.add(plate([...edge, [tipX + 0.006, tipY], ...hamon.slice().reverse()], 0.0105, glowMat(o.edge), 0));
  g.add(at(gbox(0.042, 0.036, 0.022, M.gold), -0.004, 0.252, 0));
  const tsuba = gcyl(0.052, 0.052, 0.013, o.tsuba === 'gold' ? M.gold : M.black, 16); tsuba.position.y = 0.228; g.add(tsuba);
  if (o.tsuba !== 'gold') for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, s = at(new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.035, 5), M.dark), Math.cos(a) * 0.058, 0.228, Math.sin(a) * 0.058, 0, 0, 0); s.rotation.z = -Math.cos(a) * Math.PI / 2; s.rotation.x = Math.sin(a) * Math.PI / 2; g.add(s); }
  g.add(at(gcyl(0.017, 0.018, 0.32, M.black, 8), 0, 0.065, 0));
  const ito = new THREE.MeshStandardMaterial({ color: o.ito, metalness: 0.1, roughness: 0.7 });
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) g.add(at(gbox(0.017, 0.017, 0.006, ito), 0, -0.07 + i * 0.043, s * 0.016, 0, 0, Math.PI / 4));
  g.add(at(gcyl(0.02, 0.019, 0.022, M.gold, 10), 0, -0.1, 0));
  return finishWeapon(g, new THREE.Vector3(-0.085, y0 + L, 0), new THREE.Vector3(-0.012, y0 + 0.12, 0));
}
function makeBuster(o) {
  const M = gearMats(), g = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: o.steel, metalness: 0.95, roughness: 0.42, map: TEX.rock });
  const spine = []; if (o.fang) { for (let y = 1.3; y > 0.36; y -= 0.09) spine.push([-0.1, y], [-0.142, y - 0.045]); } else spine.push([-0.1, 1.38]);
  g.add(plate([[-0.1, 0.27], [0.13, 0.27], [0.155, 0.34], [0.155, 1.24], [0.05, 1.52], ...(o.fang ? [[-0.1, 1.38]] : []), ...spine, [-0.1, 0.36]], 0.03, steel, 0.007));
  g.add(plate([[-0.03, 0.38], [0.05, 0.38], [0.05, 1.18], [0.01, 1.24], [-0.03, 1.18]], 0.038, M.dark, 0));
  const glow = glowMat(o.glow);
  for (let i = 0; i < 6; i++) { const y = 0.46 + i * 0.13; g.add(at(gbox(0.012, 0.075, 0.042, glow), 0.01, y, 0)); g.add(at(gbox(0.034, 0.011, 0.042, glow), 0.01 + (i % 2 ? 0.01 : -0.01), y + (i % 3 - 1) * 0.024, 0, 0, 0, i % 2 ? 0.7 : -0.7)); }
  g.add(at(gbox(0.38, 0.07, 0.075, M.iron), 0.02, 0.235, 0));
  for (const s of [-1, 1]) g.add(at(gsph(0.034, M.gold), 0.02 + s * 0.2, 0.235, 0));
  g.add(at(gcyl(0.024, 0.026, 0.4, M.leather, 8), 0, 0.01, 0));
  for (let i = 0; i < 4; i++) g.add(at(gcyl(0.028, 0.028, 0.014, M.gold, 8), 0, -0.14 + i * 0.1, 0));
  g.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.012, 6, 14), M.gold), 0, -0.235, 0));
  return finishWeapon(g, new THREE.Vector3(0.06, 1.46, 0), new THREE.Vector3(0.03, 0.45, 0));
}
function makeGunblade(o) {
  const M = gearMats(), g = new THREE.Group(), bladeM = new THREE.MeshStandardMaterial({ color: o.blade, metalness: 0.95, roughness: 0.2 }), acc = gmat(o.accent, { r: 0.35 });
  const edge = []; for (let i = 0; i <= 10; i++) { const y = 0.36 + i * 0.075; edge.push([0.052 + (o.wavy ? Math.sin(i * 1.9) * 0.012 : 0), y]); }
  g.add(plate([[-0.022, 0.36], ...edge, [0.0, 1.26], [-0.024, 1.14]], 0.012, bladeM, 0.003));
  g.add(plate([[-0.006, 0.4], [0.004, 0.4], [0.004, 1.1], [-0.006, 1.12]], 0.015, glowMat(o.glow), 0));
  g.add(at(gcyl(0.014, 0.014, 0.78, M.dark, 10), -0.038, 0.62, 0)); g.add(at(gcyl(0.019, 0.019, 0.03, acc, 10), -0.038, 1.0, 0));
  g.add(at(gbox(0.11, 0.13, 0.055, M.dark), -0.012, 0.27, 0)); g.add(at(gbox(0.115, 0.02, 0.06, acc), -0.012, 0.335, 0));
  const drum = at(gcyl(0.036, 0.036, 0.075, acc, 12), -0.04, 0.2, 0); g.add(drum);
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6; g.add(at(gcyl(0.008, 0.008, 0.078, M.black, 6), -0.04 + Math.cos(a) * 0.022, 0.2, Math.sin(a) * 0.022)); }
  g.add(at(gbox(0.02, 0.05, 0.016, M.dark), -0.085, 0.16, 0, 0, 0, 0.5));
  g.add(at(gcyl(0.02, 0.021, 0.27, M.leather, 8), 0, 0.0, 0)); g.add(at(gcyl(0.024, 0.024, 0.02, acc, 8), 0, -0.14, 0));
  g.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 12, Math.PI), M.dark), -0.042, 0.12, 0, 0, 0, Math.PI / 2));
  return finishWeapon(g, new THREE.Vector3(0.0, 1.24, 0), new THREE.Vector3(0.02, 0.45, 0), new THREE.Vector3(-0.038, 1.02, 0));
}

// ---------- catalogues ----------
const WEAPONS = [
  { id: 'axe', name: "Raven's Bite", kind: 'axe', price: 0, blurb: "Bjorn's bearded Dane axe. Balanced, honest and always hungry.", trail: [0.45, 0.95, 1.0], stats: { spd: 1, dmg: 1, reach: 0, arc: 1 }, make: () => makeSword() },
  { id: 'blodmani', name: 'Blóðmáni', kind: 'katana', price: 90, blurb: 'The Crimson Moon: a blood-red katana traded up the eastern rivers and re-cut with runes. Fast, and every cut bleeds.', trail: [1.0, 0.1, 0.14], stats: { spd: 1.3, dmg: 0.86, reach: 0.15, arc: 1 }, make: () => makeKatana({ len: 0.86, blade: 0x8e0b14, bladeE: 0x3a0004, edge: [2.6, 0.12, 0.16], ito: 0x101012, tsuba: 'gold' }) },
  { id: 'helthorn', name: "Hel's Thorn", kind: 'katana', price: 140, blurb: 'A black nodachi whose edge burns red, longer than a man is tall. It reaches where others cannot, and it bleeds them too.', trail: [0.9, 0.04, 0.22], stats: { spd: 1.14, dmg: 1.0, reach: 0.55, arc: 1.05 }, make: () => makeKatana({ len: 1.12, blade: 0x17171b, edge: [2.9, 0.08, 0.12], ito: 0x7a0c10, tsuba: 'black' }) },
  { id: 'jotunbane', name: 'Jötunbane', kind: 'buster', price: 150, blurb: 'A rune-cut slab of iron as wide as a door, forged to fell frost giants. Slow, and nothing stays standing.', trail: [1.1, 0.55, 0.15], stats: { spd: 0.74, dmg: 1.75, reach: 0.6, arc: 1.35 }, make: () => makeBuster({ steel: 0x8d939b, glow: [2.4, 1.1, 0.25], fang: false }) },
  { id: 'fenrir', name: "Fenrir's Cleaver", kind: 'buster', price: 180, blurb: 'A blackened buster sword with a wolf-fang spine and a frost-blue heart. It hits like the wolf at the end of the world.', trail: [0.4, 0.8, 1.25], stats: { spd: 0.8, dmg: 1.6, reach: 0.5, arc: 1.4 }, make: () => makeBuster({ steel: 0x3a3e46, glow: [0.4, 1.3, 2.7], fang: true }) },
  { id: 'thunderfang', name: 'Thunderfang', kind: 'gunblade', price: 160, blurb: "A dwarf-forged gunblade: a six-chamber drum at the guard, Thor's spark in every round. Pull the trigger mid-swing, or shoot from afar.", trail: [0.5, 0.8, 1.4], shot: [0.6, 0.9, 1.8], stats: { spd: 1.05, dmg: 1.05, reach: 0.2, arc: 1 }, make: () => makeGunblade({ blade: 0xc4c9d0, accent: 0x223349, glow: [0.6, 1.2, 2.8], wavy: false }) },
  { id: 'surtr', name: "Surtr's Ember", kind: 'gunblade', price: 200, blurb: 'A flame-edged gunblade of black iron and gold. Its rounds burn like Muspelheim.', trail: [1.3, 0.45, 0.1], shot: [1.8, 0.6, 0.15], stats: { spd: 1.0, dmg: 1.14, reach: 0.2, arc: 1 }, make: () => makeGunblade({ blade: 0x2a2426, accent: 0xc9a040, glow: [2.8, 0.9, 0.15], wavy: true }) },
];
// helms are built in the hero's head-bone space (the model's head joint sits just above the jaw)
const ARMFIT = { head: [0, 0.088, -0.006], r: 0.122, shoulderUp: 0.035, cape: [0, 0.3, -0.165] };
function helmDome(mat, r = ARMFIT.r, cut = 0.56) { const m = gsph(r, mat, 24, 12, 0, Math.PI * cut); m.scale.set(1, 1.06, 1.12); return m; }
const HELMS = [
  { id: 'none', name: 'Bare-headed', price: 0, blurb: 'Let them see your face, and your braids.' },
  { id: 'jarl', name: 'Horned Jarl Helm', price: 70, blurb: 'Iron dome, gold brow-band and ram horns. Saga-painters love it; real Vikings would laugh. Wear it anyway.', make() { const M = gearMats(), g = new THREE.Group(); g.add(helmDome(M.iron)); g.add(at(new THREE.Mesh(new THREE.TorusGeometry(ARMFIT.r * 1.02, 0.013, 6, 28), M.gold), 0, 0.012, 0, Math.PI / 2, 0, 0)).children[1].scale.set(1, 1.12, 1); g.add(at(gbox(0.022, 0.1, 0.014, M.iron), 0, -0.03, ARMFIT.r * 1.12)); for (const s of [-1, 1]) g.add(taperedHorn([[s * 0.1, 0.05, 0], [s * 0.19, 0.08, 0.02], [s * 0.25, 0.17, 0.05], [s * 0.23, 0.27, 0.1]], 0.026, M.bone)); return g; } },
  { id: 'raven', name: 'Raven-crest Helm', price: 80, blurb: "Black iron with a beaked crest and a fan of raven feathers. Odin's birds will think you're kin.", make() { const M = gearMats(), g = new THREE.Group(); g.add(helmDome(M.black)); const beak = at(new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.16, 6), M.black), 0, 0.11, 0.13, Math.PI / 2 + 0.35, 0, 0); g.add(beak); for (const s of [-1, 1]) g.add(at(gsph(0.011, runeGlow(1.1)), s * 0.03, 0.12, 0.1)); for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.28; g.add(at(gbox(0.03, 0.22, 0.004, M.feather), Math.sin(a) * 0.1, 0.15 + Math.cos(a) * 0.06, -0.1, -0.5, 0, -a)); } g.add(at(gbox(0.022, 0.09, 0.014, M.black), 0, -0.03, ARMFIT.r * 1.12)); return g; } },
  { id: 'wolf', name: 'Wolf-pelt Hood', price: 55, blurb: "An úlfheðnar's hood: the wolf's head over yours, its hide down your back.", make() { const M = gearMats(), g = new THREE.Group(), d = helmDome(M.greyFur, ARMFIT.r * 1.12, 0.6); g.add(d); g.add(at(gsph(0.075, M.greyFur), 0, 0.1, 0.1)).children[1].scale.set(0.9, 0.55, 1.35); g.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.07, 6), M.greyFur), 0, 0.105, 0.21, Math.PI / 2, 0, 0)); for (const s of [-1, 1]) { g.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 5), M.greyFur), s * 0.07, 0.16, -0.01, -0.2, 0, -s * 0.3)); g.add(at(gsph(0.01, runeGlow(0.9)), s * 0.035, 0.13, 0.17)); } g.add(at(gbox(0.28, 0.3, 0.03, M.greyFur), 0, -0.12, -0.13, 0.25, 0, 0)); return g; } },
  { id: 'spectacle', name: 'Gjermundbu Helm', price: 90, blurb: 'A spectacle-guarded war helm with a mail aventail, the kind found in a chieftain\'s grave.', make() { const M = gearMats(), g = new THREE.Group(); g.add(helmDome(M.steel)); g.add(at(new THREE.Mesh(new THREE.TorusGeometry(ARMFIT.r * 1.06, 0.011, 6, 20, Math.PI), M.iron), 0, 0.012, 0, 0, Math.PI / 2, 0)).children[1].scale.set(1, 1.06, 1.12); for (const s of [-1, 1]) g.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 14), M.iron), s * 0.04, -0.012, ARMFIT.r * 1.08)); g.add(at(gbox(0.018, 0.07, 0.012, M.iron), 0, -0.03, ARMFIT.r * 1.1)); const av = at(gcyl(ARMFIT.r * 1.08, ARMFIT.r * 1.02, 0.13, M.iron, 22, true, 0.75, TAU - 1.5), 0, -0.055, 0); av.material = gmat(0x55585e, { r: 0.6, map: TEX.rock, side: THREE.DoubleSide }); av.scale.z = 1.12; g.add(av); return g; } },
  { id: 'ashcrown', name: 'Crown of Ash', price: 120, blurb: 'A circlet of black iron whose tines burn with your rune-light. Worn by those the norns have marked.', make() { const M = gearMats(), g = new THREE.Group(); g.add(at(new THREE.Mesh(new THREE.TorusGeometry(ARMFIT.r * 0.98, 0.012, 6, 28), M.dark), 0, 0.04, 0, Math.PI / 2, 0, 0)).children[0].scale.set(1, 1.12, 1); const gl = runeGlow(1); for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.36, h = 0.06 + (4 - Math.abs(i - 4)) * 0.018; g.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.011, h, 5), i % 2 ? M.dark : gl), Math.sin(a) * ARMFIT.r * 0.98, 0.04 + h / 2, Math.cos(a) * ARMFIT.r * 1.1, 0, 0, 0)); } g.add(at(new THREE.Mesh(new THREE.OctahedronGeometry(0.02), gl), 0, 0.06, ARMFIT.r * 1.12)); return g; } },
];
// one shoulder piece, built for the left side (+x); the right side is mirrored
const SHOULDERS = [
  { id: 'none', name: 'Unarmoured', price: 0, blurb: 'Just the fur mantle Bjorn came with.' },
  { id: 'iron', name: 'Lamellar Pauldrons', price: 60, blurb: 'Layered iron lames riveted with gold. They turn a blade and ring when struck.', make() { const M = gearMats(), g = new THREE.Group(); for (let i = 0; i < 3; i++) { const c = gsph(0.105 - i * 0.004, M.iron, 16, 6, 0, Math.PI * 0.42); c.scale.set(1.05, 0.55, 1.15); c.position.set(i * 0.035, -i * 0.045, 0); c.rotation.z = -0.45 - i * 0.2; g.add(c); } for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45; g.add(at(gsph(0.009, M.gold, 6, 4), 0.02 + Math.sin(a) * 0.01, 0.02, Math.cos(a) * 0.1)); } return g; } },
  { id: 'bear', name: 'Bear-king Mantle', price: 70, blurb: "A whole bear's shoulders of fur, claws still on. Warm in the snow, terrible in the shieldwall.", make() { const M = gearMats(), g = new THREE.Group(), f = gsph(0.13, M.fur, 14, 8); f.scale.set(1.15, 0.55, 1.25); f.rotation.z = -0.35; g.add(f); for (let i = 0; i < 3; i++) g.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.06, 5), M.bone), 0.1, -0.06, -0.04 + i * 0.04, 0, 0, Math.PI - 0.4)); return g; } },
  { id: 'dragon', name: 'Dragonscale Spaulders', price: 110, blurb: 'Red scales cut from Nidhogg\'s kin, rimmed in gold, each crowned with a horn.', make() { const M = gearMats(), g = new THREE.Group(); for (let i = 0; i < 4; i++) { const c = gsph(0.1, M.dragon, 14, 6, 0, Math.PI * 0.38); c.scale.set(1, 0.5, 1.05); c.position.set(i * 0.03, 0.02 - i * 0.04, 0); c.rotation.z = -0.4 - i * 0.18; g.add(c); const rim = at(new THREE.Mesh(new THREE.TorusGeometry(0.093, 0.006, 4, 18), M.gold), i * 0.03, 0.02 - i * 0.04 - 0.02, 0, Math.PI / 2, 0, 0); rim.rotation.y = 0; rim.rotation.z = -0.4 - i * 0.18; rim.scale.set(1, 1.05, 1); g.add(rim); } for (const z of [-0.04, 0.04]) g.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.12, 6), M.bone), 0.02, 0.09, z, 0, 0, -0.5)); return g; } },
  { id: 'bone', name: 'Bone-spike Pauldrons', price: 50, blurb: 'Boiled leather studded with the horns of beasts the owner killed. Mostly the owner.', make() { const M = gearMats(), g = new THREE.Group(), c = gsph(0.1, M.redLeather, 14, 6, 0, Math.PI * 0.45); c.scale.set(1, 0.6, 1.1); c.rotation.z = -0.45; g.add(c); for (let i = 0; i < 3; i++) g.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.12 - Math.abs(i - 1) * 0.03, 6), M.bone), 0.03, 0.08, (i - 1) * 0.05, 0, 0, -0.55)); return g; } },
];
const CAPES = [
  { id: 'none', name: 'No cape', price: 0, blurb: 'Nothing to catch on branches. Or blades.' },
  { id: 'crimson', name: 'Blood-crimson Cape', price: 30, color: '#8a1520', trim: '#d9a640', rune: 'ᚱ', blurb: 'Deep red wool with a gold knot border and the raven rune.' },
  { id: 'raven', name: 'Raven-black Cloak', price: 30, color: '#141418', trim: '#8a8f98', rune: 'ᚹ', blurb: 'Black as Huginn, with a silver hem. Good for nights on the rooftops.' },
  { id: 'wolf', name: 'Wolf-grey Cloak', price: 25, color: '#5d5a55', trim: '#2a2622', rune: 'ᚢ', blurb: 'Undyed wool the colour of a winter wolf.' },
  { id: 'fjord', name: 'Fjord-blue Mantle', price: 35, color: '#1f3a6a', trim: '#e0c27a', rune: 'ᛉ', blurb: 'A jarl\'s blue, dyed with costly woad, gold at the hem.' },
];
const DYES = [
  { id: 'weathered', name: 'Weathered steel', price: 0, mul: [1, 1, 1], blurb: 'The armour as the forge left it.' },
  { id: 'blood', name: 'Blood-washed', price: 15, mul: [1.08, 0.62, 0.58], blurb: 'Leather and steel stained a deep red.' },
  { id: 'night', name: 'Night-black', price: 15, mul: [0.5, 0.52, 0.6], blurb: 'Soot-blackened for raids in the dark.' },
  { id: 'frost', name: 'Frost-bitten', price: 15, mul: [0.82, 0.95, 1.12], blurb: 'Pale and blue, like the mountains above the wall.' },
  { id: 'gilded', name: 'Gilded', price: 25, mul: [1.15, 0.96, 0.66], blurb: 'Gold-washed, for a man who wants to be seen.' },
];
const RUNES = [
  { id: 'ember', name: 'Ember', price: 0, rgb: [1, 0.45, 0.1], blurb: 'The forge-fire glow Bjorn was born with.' },
  { id: 'frost', name: 'Frost', price: 30, rgb: [0.3, 0.75, 1.0], blurb: 'The cold blue of Niflheim.' },
  { id: 'seidr', name: 'Seiðr violet', price: 30, rgb: [0.72, 0.36, 1.0], blurb: 'The colour of a völva\'s trance.' },
  { id: 'blood', name: 'Blood', price: 30, rgb: [1.0, 0.08, 0.1], blurb: 'Runes fed on what you have killed.' },
  { id: 'fel', name: 'Wyrd green', price: 30, rgb: [0.35, 1.0, 0.3], blurb: 'Witch-light from the western wood.' },
];
const ETCH = [
  { id: 'e1', lvl: 1, name: 'First etching', price: 60, blurb: 'Runes of biting on the blade: +12% damage.' },
  { id: 'e2', lvl: 2, name: 'Second etching', price: 120, blurb: 'Deeper runes, blooded at the oath-stone: +24% damage.' },
  { id: 'e3', lvl: 3, name: 'Third etching', price: 220, blurb: 'The carver\'s masterwork: +36% damage.' },
];
const ALE = [
  { id: 'mead', name: 'A horn of mead', price: 6, blurb: 'Heals you fully and refills your healing flasks.' },
  { id: 'round', name: 'A round for the hall', price: 20, blurb: 'Buy every drinker a horn. They will remember your name.' },
  { id: 'saga', name: 'Ask the skald for a saga', price: 0, blurb: 'A story for free, if you sit and listen.' },
];
const SLOT_LIST = { weapon: WEAPONS, helm: HELMS, shoulders: SHOULDERS, cape: CAPES, dye: DYES, rune: RUNES, etch: ETCH, ale: ALE };
const SLOT_LABEL = { weapon: 'Weapon', helm: 'Helm', shoulders: 'Shoulders', cape: 'Cape', dye: 'Armour dye', rune: 'Rune glow', etch: 'Rune-etching', ale: 'The bar' };
GEAR.owned = new Set(Object.entries(SLOT_LIST).filter(([k]) => k !== 'etch' && k !== 'ale').flatMap(([k, l]) => l.filter((o) => !o.price).map((o) => k + ':' + o.id)));
const weaponDef = () => WEAPONS.find((w) => w.id === GEAR.weapon) || WEAPONS[0];

// ---------- equipping ----------
function equipWeapon(id) {
  const w = WEAPONS.find((x) => x.id === id) || WEAPONS[0], drawn = COMBAT.drawn, old = COMBAT.sword;
  if (old && old.parent) old.parent.remove(old);
  GEAR.weapon = w.id; COMBAT.sword = w.make(); sheathe(!drawn);
  if (typeof applyWeaponStats === 'function') applyWeaponStats();
}
function clearPart(k) { const p = GEAR.parts[k]; if (!p) return; for (const m of Array.isArray(p) ? p : [p]) { if (m.parent) m.parent.remove(m); m.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); } GEAR.parts[k] = null; }
function capeTexture(c) {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const x = cv.getContext('2d');
  x.fillStyle = c.color; x.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(${rand() < 0.5 ? '0,0,0' : '255,255,255'},${rr(0.02, 0.06)})`; x.fillRect(rr(0, 128), rr(0, 256), 1, rr(3, 14)); }
  x.fillStyle = c.trim; x.fillRect(0, 226, 128, 30); x.fillRect(0, 0, 7, 256); x.fillRect(121, 0, 7, 256);
  x.fillStyle = c.color; for (let i = 0; i < 16; i++) { x.beginPath(); x.moveTo(i * 8, 234); x.lineTo(i * 8 + 4, 242); x.lineTo(i * 8 + 8, 234); x.fill(); }
  x.globalAlpha = 0.55; x.fillStyle = c.trim; x.font = 'bold 72px serif'; x.textAlign = 'center'; x.fillText(c.rune, 64, 150);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const CAPE_W = 6, CAPE_H = 10;
function buildCape(c) {
  const g = new THREE.PlaneGeometry(0.62, 1.02, CAPE_W, CAPE_H), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: capeTexture(c), roughness: 0.92, metalness: 0, side: THREE.DoubleSide }));
  m.userData.base = Float32Array.from(g.attributes.position.array); m.castShadow = true; m.frustumCulled = false; return m;
}
function updateCape(dt) {
  const m = GEAR.parts.cape; if (!m) return; const P = m.geometry.attributes.position, B = m.userData.base, t = COMBAT.now || TIME;
  const sp = Math.min(1.4, Math.hypot(player.vel.x, player.vel.z) / 6) + (COMBAT.atk ? 0.35 : 0) + (player.onGround ? 0 : 0.5), wind = 0.25 + (ENV.wind ? ENV.wind.length() : 0) * 0.3;
  for (let i = 0; i < P.count; i++) {
    const bx = B[i * 3], by = B[i * 3 + 1], j = clamp((0.51 - by) / 1.02, 0, 1), w = lerp(0.72, 1.12, j);
    const flut = Math.sin(t * (4 + sp * 3) + j * 4.2 + bx * 6) * 0.025 * j * (0.4 + sp + wind);
    P.setXYZ(i, bx * w, by - 0.51 + Math.sin(bx * 9 + t * 2) * 0.004 * j, -(0.03 * j + (0.05 + sp * 0.32) * Math.pow(j, 1.6)) + flut);
  }
  P.needsUpdate = true; m.geometry.computeVertexNormals();
}
function applyArmour() {
  const ch = player.ch, J = ch && ch.J; if (!J) return; GEAR.glowMats = GEAR.glowMats.filter((g) => g.weapon);
  for (const k of ['helm', 'shoulders', 'cape']) clearPart(k);
  const h = HELMS.find((x) => x.id === GEAR.helm);
  if (h && h.make) { const g = h.make(); g.position.set(...ARMFIT.head); g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); J.head.add(g); GEAR.parts.helm = g; }
  const s = SHOULDERS.find((x) => x.id === GEAR.shoulders);
  if (s && s.make) { const L = s.make(), R = s.make(); R.scale.x = -1; for (const p of [L, R]) { p.traverse((o) => { if (o.isMesh) { o.castShadow = true; if (p === R) { o.material = o.material.clone(); o.material.side = THREE.DoubleSide; } } }); J.chest.add(p); } GEAR.parts.shoulders = [L, R]; }
  const c = CAPES.find((x) => x.id === GEAR.cape);
  if (c && c.color) { const m = buildCape(c); m.position.set(...ARMFIT.cape); J.chest.add(m); GEAR.parts.cape = m; updateCape(0); }
  const mat = ch.model && ch.model.mat;
  if (mat) { const d = (DYES.find((x) => x.id === GEAR.dye) || DYES[0]).mul; mat.color.setRGB(d[0], d[1], d[2]); if (mat.emissiveMap) { const r = runeRGB(); mat.emissive.setRGB(r[0] * 2.4, r[1] * 2.4, r[2] * 2.4); } }
  recolorRuneGlow();
}
const _shW = new THREE.Vector3();
function updateShoulders() {
  const p = GEAR.parts.shoulders, J = player.ch && player.ch.J; if (!p || !J) return;
  for (const [m, b] of [[p[0], J.uaL], [p[1], J.uaR]]) { b.getWorldPosition(_shW); J.chest.worldToLocal(_shW); m.position.set(_shW.x * 0.94, _shW.y + ARMFIT.shoulderUp, _shW.z); }
}
function setGear(slot, id, silent) {
  if (slot === 'weapon') equipWeapon(id); else { GEAR[slot] = id; applyArmour(); }
  if (!silent) saveLoadout();
}
function saveLoadout() { try { localStorage.setItem(LOADOUT_KEY, JSON.stringify({ weapon: GEAR.weapon, helm: GEAR.helm, shoulders: GEAR.shoulders, cape: GEAR.cape, dye: GEAR.dye, rune: GEAR.rune })); } catch (e) { /* private mode */ } }
function readLoadout() { try { const s = JSON.parse(localStorage.getItem(LOADOUT_KEY) || 'null'); return s && typeof s === 'object' ? s : null; } catch (e) { return null; } }
function applyLoadout(o) {
  for (const k of ['helm', 'shoulders', 'cape', 'dye', 'rune']) if (o[k] && SLOT_LIST[k].some((x) => x.id === o[k])) { GEAR[k] = o[k]; GEAR.owned.add(k + ':' + o[k]); }
  if (o.weapon && WEAPONS.some((w) => w.id === o.weapon)) GEAR.owned.add('weapon:' + o.weapon);
  equipWeapon(o.weapon || 'axe'); applyArmour();
}
const _loadHeroArs = loadHeroModel;
loadHeroModel = async function () { await _loadHeroArs(); const o = readLoadout(); GEAR.saved = !!o; applyLoadout(o || {}); };

// ---------- creator and shop panel ----------
const SHOPS = {
  creator: { title: 'Forge your saga', sub: "Choose the steel and the look Bjorn carries into Valdrheim. The smiths on Smiths' Row can change it later.", slots: ['weapon', 'helm', 'shoulders', 'cape', 'dye', 'rune'], free: true },
  forge: { title: "Brand's Forge", sub: 'Steel, fire and the song of the hammer. Buy a blade once and it is yours to carry.', slots: ['weapon'] },
  armoury: { title: "Hallgerd's Armoury", sub: 'Helms, mantles and cloaks, fitted while you wait.', slots: ['helm', 'shoulders', 'cape', 'dye'] },
  runes: { title: "Runa's Rune-hut", sub: 'The carver can wake your runes in another colour, or etch your blade so it bites deeper.', slots: ['rune', 'etch'] },
  alehouse: { title: 'The Salted Horn', sub: 'Mead, a fire and a skald who never forgets a name.', slots: ['ale'] },
};
const SHOP = { id: null, slot: null, pick: null, spin: 0, back: null };
UI_STATE.forge = false;
(function shopDom() {
  const css = document.createElement('style');
  css.textContent = `
#forgeUI { position: fixed; right: 18px; top: 18px; bottom: 18px; width: min(420px, calc(100vw - 32px)); z-index: 60; display: flex; flex-direction: column; padding: 18px 18px 14px; gap: 10px; background: rgba(12, 15, 18, 0.86); }
#forgeUI .fg-title { font-family: var(--f-display); font-size: 24px; letter-spacing: 0.06em; color: var(--ink); margin: 0; }
#forgeUI .fg-sub { font-size: 13px; color: var(--ink-dim); line-height: 1.4; margin: 0; }
#forgeUI .fg-silver { font-family: var(--f-display); color: var(--gilt); font-size: 14px; letter-spacing: 0.06em; }
#forgeUI .fg-tabs { display: flex; flex-wrap: wrap; gap: 6px; }
#forgeUI .fg-tabs button { font-size: 13px; padding: 6px 11px; border-radius: 999px; border: 1px solid rgba(232, 206, 140, 0.35); background: rgba(246, 231, 193, 0.05); color: var(--ink); cursor: pointer; }
#forgeUI .fg-tabs button[aria-pressed="true"] { background: rgba(232, 206, 140, 0.22); border-color: var(--gilt); }
#forgeUI .fg-list { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 7px; padding-right: 4px; min-height: 0; }
#forgeUI .fg-card { display: grid; grid-template-columns: 34px 1fr auto; gap: 10px; align-items: center; text-align: left; padding: 9px 11px; border-radius: 9px; border: 1px solid rgba(232, 206, 140, 0.22); background: rgba(246, 231, 193, 0.04); color: var(--ink); cursor: pointer; font: inherit; }
#forgeUI .fg-card:hover { border-color: rgba(232, 206, 140, 0.55); }
#forgeUI .fg-card[aria-pressed="true"] { border-color: var(--gilt); background: rgba(232, 206, 140, 0.16); box-shadow: 0 0 0 1px rgba(232, 206, 140, 0.4); }
#forgeUI .fg-card b { font-family: var(--f-display); font-size: 15px; letter-spacing: 0.03em; display: block; }
#forgeUI .fg-card span { font-size: 12px; color: var(--ink-dim); line-height: 1.35; display: block; margin-top: 2px; }
#forgeUI .fg-sw { width: 34px; height: 34px; border-radius: 7px; border: 1px solid rgba(255, 255, 255, 0.18); display: grid; place-items: center; font-family: var(--f-display); font-size: 15px; color: #fff; }
#forgeUI .fg-tag { font-size: 12px; color: var(--gilt); white-space: nowrap; }
#forgeUI .fg-tag.no { color: #e07a7a; }
#forgeUI .fg-foot { display: flex; gap: 8px; justify-content: flex-end; }
#forgeUI .fg-foot button { font-family: var(--f-display); letter-spacing: 0.08em; padding: 10px 18px; border-radius: 999px; border: 1px solid rgba(232, 206, 140, 0.45); background: rgba(246, 231, 193, 0.06); color: var(--ink); cursor: pointer; font-size: 14px; }
#forgeUI .fg-foot .go { background: linear-gradient(180deg, #c9a14a, #8a6a2a); color: #1b140a; border-color: var(--gilt); font-weight: 700; }
#forgeHint { position: fixed; left: 18px; bottom: 18px; z-index: 59; font-size: 12px; color: var(--ink-dim); padding: 8px 12px; }
#titleForge { margin-top: 10px; font-family: var(--f-display); letter-spacing: 0.1em; font-size: 14px; padding: 9px 22px; border-radius: 999px; border: 1px solid rgba(232, 206, 140, 0.55); background: rgba(246, 231, 193, 0.06); color: var(--ink); cursor: pointer; }
.ftxt.silver { color: #e9d38a; font-size: 15px; } .ftxt.bark { color: #f3ead2; font-size: 15px; font-style: italic; font-family: var(--f-body); font-weight: 600; } .ftxt.chain { color: #ff4a4a; font-size: 22px; }
#gunHud { position: fixed; left: 50%; bottom: 96px; transform: translateX(-50%); z-index: 20; font-size: 18px; letter-spacing: 4px; color: #ffd27a; text-shadow: 0 0 8px rgba(255, 160, 60, 0.6), 0 2px 3px #000; pointer-events: none; }
@media (max-width: 720px) { #forgeUI { top: auto; height: 58vh; right: 8px; left: 8px; width: auto; bottom: 8px; padding: 14px; } #forgeUI .fg-title { font-size: 20px; } #forgeHint { display: none; } }`;
  document.head.appendChild(css);
  const el = document.createElement('div'); el.id = 'forgeUI'; el.className = 'panel'; el.hidden = true;
  el.innerHTML = '<div><h2 class="fg-title"></h2><p class="fg-sub"></p></div><div class="fg-silver"></div><div class="fg-tabs" role="tablist"></div><div class="fg-list"></div><div class="fg-foot"></div>';
  document.body.appendChild(el);
  const hint = document.createElement('div'); hint.id = 'forgeHint'; hint.className = 'panel'; hint.hidden = true; hint.textContent = 'Drag to turn Bjorn around'; document.body.appendChild(hint);
  const gun = document.createElement('div'); gun.id = 'gunHud'; gun.hidden = true; document.body.appendChild(gun);
  for (const ev of ['pointerdown', 'mousedown', 'click', 'wheel', 'touchstart']) el.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
})();
const owned = (slot, o) => SHOP.id === 'creator' || !o.price || GEAR.owned.has(slot + ':' + o.id) || (slot === 'etch' && GEAR.etch >= o.lvl);
const equipped = (slot, o) => (slot === 'etch' ? GEAR.etch >= o.lvl : slot === 'ale' ? false : GEAR[slot] === o.id);
function swatch(slot, o) {
  if (slot === 'cape') return o.color ? `<div class="fg-sw" style="background:${o.color};color:${o.trim}">${o.rune}</div>` : '<div class="fg-sw">–</div>';
  if (slot === 'dye') { const m = o.mul; return `<div class="fg-sw" style="background:rgb(${Math.min(255, 150 * m[0])},${Math.min(255, 150 * m[1])},${Math.min(255, 155 * m[2])})"></div>`; }
  if (slot === 'rune') { const c = o.rgb; return `<div class="fg-sw" style="background:#111;color:rgb(${c[0] * 255},${c[1] * 255},${c[2] * 255});text-shadow:0 0 8px rgb(${c[0] * 255},${c[1] * 255},${c[2] * 255})">ᚱ</div>`; }
  if (slot === 'weapon') { const c = o.trail; return `<div class="fg-sw" style="background:linear-gradient(135deg,#15181c,rgb(${Math.min(255, c[0] * 160)},${Math.min(255, c[1] * 160)},${Math.min(255, c[2] * 160)}))">${{ axe: 'ᛏ', katana: '刀', buster: 'ᛒ', gunblade: 'ᚷ' }[o.kind]}</div>`; }
  return `<div class="fg-sw" style="background:rgba(255,255,255,0.06)">${{ helm: 'ᛗ', shoulders: 'ᛟ', etch: 'ᛊ', ale: 'ᛞ' }[slot] || ''}</div>`;
}
function renderShop() {
  const S = SHOPS[SHOP.id], el = $('forgeUI'); if (!S) return;
  el.querySelector('.fg-title').textContent = S.title; el.querySelector('.fg-sub').textContent = S.sub;
  el.querySelector('.fg-silver').textContent = S.free ? 'Everything is yours to choose' : `Your purse: ${flag('SILVER')} silver`;
  const tabs = el.querySelector('.fg-tabs'); tabs.hidden = S.slots.length < 2;
  tabs.innerHTML = S.slots.map((s) => `<button role="tab" data-slot="${s}" aria-pressed="${s === SHOP.slot}">${SLOT_LABEL[s]}</button>`).join('');
  const list = SLOT_LIST[SHOP.slot];
  el.querySelector('.fg-list').innerHTML = list.map((o) => {
    const own = owned(SHOP.slot, o), eq = equipped(SHOP.slot, o), price = SHOP.id === 'creator' ? (eq ? 'Chosen' : '') : SHOP.slot === 'ale' ? (o.price ? `${o.price} silver` : 'Free') : eq ? 'Equipped' : own ? 'Owned' : `${o.price} silver`;
    const poor = !own && !eq && o.price > flag('SILVER');
    return `<button class="fg-card" data-id="${o.id}" aria-pressed="${eq}">${swatch(SHOP.slot, o)}<div><b>${o.name}</b><span>${o.blurb}</span></div><div class="fg-tag${poor ? ' no' : ''}">${price}</div></button>`;
  }).join('');
  el.querySelector('.fg-foot').innerHTML = S.free ? '<button data-act="random">Randomise</button><button class="go" data-act="begin">Begin the saga</button>' : '<button class="go" data-act="leave">Leave</button>';
}
function shopPick(id) {
  const slot = SHOP.slot, o = SLOT_LIST[slot].find((x) => x.id === id); if (!o) return;
  if (slot === 'ale') { if (o.price > flag('SILVER')) { toast(`You need ${o.price} silver.`); return; } FLAGS.SILVER = flag('SILVER') - o.price; aleAction(o.id); renderShop(); return; }
  if (slot === 'etch') {
    if (GEAR.etch >= o.lvl) return; if (o.lvl > GEAR.etch + 1) { toast('The carver works one etching at a time.'); return; }
    if (o.price > flag('SILVER')) { toast(`You need ${o.price} silver.`); sfx('choice'); return; }
    FLAGS.SILVER = flag('SILVER') - o.price; GEAR.etch = o.lvl; if (typeof applyWeaponStats === 'function') applyWeaponStats(); sfx('rune'); toast(`${o.name}: your blade bites deeper.`); renderShop(); return;
  }
  if (!owned(slot, o)) {
    if (o.price > flag('SILVER')) { toast(`${o.name} costs ${o.price} silver. You have ${flag('SILVER')}.`); sfx('choice'); return; }
    FLAGS.SILVER = flag('SILVER') - o.price; GEAR.owned.add(slot + ':' + o.id); sfx('quest'); toast(`Bought: ${o.name}.`);
  } else sfx('choice');
  if (SHOP.id === 'creator') GEAR.owned.add(slot + ':' + o.id);
  setGear(slot, o.id); if (slot === 'weapon' && (UI_STATE.forge || !UI_STATE.started)) { sheathe(false); player.ch.guard = 1; }
  renderShop();
}
function aleAction(id) {
  if (id === 'mead') { COMBAT.hp = COMBAT.maxHp; FLASK.n = FLASK.max; sfx('quest'); toast('Warm mead, a seat by the fire. Wounds close and your flasks are full again.'); }
  else if (id === 'round') { alignDelta('Honor', 3); sfx('saga'); toast('"To Bjorn!" The whole yard drinks your health.'); }
  else { sfx('rune'); toast(pick(['The skald sings of Ivar the Boneless, carried into battle on a shield.', 'The skald tells of the jötunn who stole Thor\'s hammer and the wedding dress Thor wore to steal it back.', 'The skald sings of a raven-marked warrior who walked out of the fjord fog. Everyone looks at you.', 'The skald tells of Fenrir, bound by a ribbon made of a cat\'s footfall and a mountain\'s roots.'])); }
}
function openShop(id) {
  const S = SHOPS[id]; if (!S) return;
  SHOP.id = id; SHOP.slot = S.slots[0]; UI_STATE.forge = true; $('forgeUI').hidden = false; $('forgeHint').hidden = id !== 'creator';
  SHOP.back = { dist: cam.dist, pitch: cam.pitch }; SHOP.spin = 0; SHOP.camT = 0;
  if (document.pointerLockElement) try { document.exitPointerLock(); } catch (e) { /* ignore */ }
  if (id !== 'alehouse') { SHOP.drawn = COMBAT.drawn; sheathe(false); }
  renderShop();
}
function closeShop() {
  if (!UI_STATE.forge) return; const wasCreator = SHOP.id === 'creator';
  UI_STATE.forge = false; $('forgeUI').hidden = true; $('forgeHint').hidden = true;
  if (SHOP.back) { cam.dist = SHOP.back.dist; cam.pitch = SHOP.back.pitch; }
  if (SHOP.id !== 'alehouse') sheathe(!SHOP.drawn);
  player.ch.guard = 0; SHOP.id = null;
  if (!wasCreator && UI_STATE.started && !IS_TOUCH) try { const p = canvasEl.requestPointerLock && canvasEl.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* drag fallback */ }
}
$('forgeUI').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.slot) { SHOP.slot = b.dataset.slot; renderShop(); return; }
  if (b.dataset.id) { shopPick(b.dataset.id); return; }
  if (b.dataset.act === 'leave') closeShop();
  else if (b.dataset.act === 'random') { for (const s of SHOPS.creator.slots) setGear(s, pick(SLOT_LIST[s]).id, true); saveLoadout(); sheathe(false); player.ch.guard = 1; sfx('choice'); renderShop(); }
  else if (b.dataset.act === 'begin') { saveLoadout(); closeShop(); sheathe(true); startGame(); }
});
addEventListener('keydown', (e) => { if (UI_STATE.forge && e.code === 'Escape') { if (SHOP.id === 'creator') { closeShop(); $('title').hidden = false; } else closeShop(); } });
// the creator opens from the title screen the first time; later starts go straight in
function openCreator() { $('title').hidden = true; openShop('creator'); }
setTimeout(() => { $('startBtn').removeEventListener('click', startGame); $('startBtn').addEventListener('click', () => { if (UI_STATE.started) return; if (readLoadout()) startGame(); else openCreator(); }); }, 0);
(function titleForgeButton() { const b = document.createElement('button'); b.id = 'titleForge'; b.hidden = true; b.textContent = 'Customise your hero'; b.addEventListener('click', (e) => { e.stopPropagation(); openCreator(); }); const s = $('startBtn'); s.insertAdjacentElement('afterend', b); const br = document.createElement('div'); s.insertAdjacentElement('afterend', br); })();
// the creator's turntable: drag to spin, camera framed on Bjorn's front
let _spinX = null;
addEventListener('pointerdown', (e) => { if (SHOP.id === 'creator' && !e.target.closest('#forgeUI')) _spinX = e.clientX; });
addEventListener('pointermove', (e) => { if (_spinX !== null) { SHOP.spin += (e.clientX - _spinX) * 0.01; _spinX = e.clientX; } });
addEventListener('pointerup', () => { _spinX = null; });

// ---------- silver from fallen foes, so the smiths have customers ----------
const _dieArs = Enemy.prototype.die;
Enemy.prototype.die = function (...a) {
  const was = this.dead; _dieArs.apply(this, a);
  if (!was && this.dead && !this.noLoot) { const s = Math.max(3, Math.round(this.T.xp * 0.3 * rr(0.75, 1.3))); FLAGS.SILVER = flag('SILVER') + s; floatText(this.pos.clone().add(_v.set(0, this.T.height + 0.7, 0)), `+${s} silver`, 'silver'); }
};

// ---------- block game input while a panel is open ----------
const _attackArs = attack; attack = function (k) { if (UI_STATE.forge) return; return _attackArs(k); };
const _dodgeArs = dodge; dodge = function () { if (UI_STATE.forge) return; return _dodgeArs(); };
const _interactArs = interact; interact = function () { if (UI_STATE.forge) return; return _interactArs(); };
const _blockArs = blockStart; blockStart = function () { if (UI_STATE.forge) return; return _blockArs(); };
const _lockArs = toggleLock; toggleLock = function () { if (UI_STATE.forge) return; return _lockArs(); };

// while a panel is open the camera frames Bjorn from the front, set to the left so the panel doesn't cover him
const _camArs = updateCamera, _cf = new THREE.Vector3(), _cl = new THREE.Vector3();
updateCamera = function (dt) {
  _camArs(dt); if (!UI_STATE.forge) return;
  const yaw = player.ch.root.rotation.y + SHOP.spin, wide = innerWidth > 720, d = wide ? 3.3 : 3.9, side = wide ? 0.62 : 0, h = player.visY ?? player.pos.y;
  const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  _cl.set(player.pos.x + rx * side, h + (wide ? 1.12 : 0.75), player.pos.z + rz * side);
  _cf.set(player.pos.x + fx * d + rx * side, h + 1.35, player.pos.z + fz * d + rz * side);
  if (!SHOP.camT) { SHOP.camP = _cf.clone(); SHOP.camL = _cl.clone(); SHOP.camT = 1; } else { SHOP.camP.lerp(_cf, Math.min(1, dt * 6)); SHOP.camL.lerp(_cl, Math.min(1, dt * 6)); }
  camera.position.copy(SHOP.camP); camera.lookAt(SHOP.camL);
};
// ---------- per frame: cape cloth, shoulder pieces that follow the arms, creator camera, gunblade rounds ----------
const _hudArs = updateCombatHud;
updateCombatHud = function (dt) {
  _hudArs(dt);
  if (UI_STATE.forge) {
    for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight']) KEYS[k] = false;
    cam.yaw = player.ch.root.rotation.y + SHOP.spin;
    if (SHOP.id === 'creator') player.ch.guard = 1;
  }
  const tf = $('titleForge'); if (tf) tf.hidden = $('startBtn').hidden || UI_STATE.started;
  updateCape(dt); updateShoulders();
  const w = weaponDef(), gh = $('gunHud');
  if (w.kind === 'gunblade') { GEAR.roundT += dt; if (GEAR.rounds < 6 && GEAR.roundT > 1.4) { GEAR.rounds++; GEAR.roundT = 0; } }
  const showGun = w.kind === 'gunblade' && COMBAT.drawn && UI_STATE.started && !UI_STATE.forge; gh.hidden = !showGun; if (showGun) gh.textContent = '●'.repeat(GEAR.rounds) + '○'.repeat(6 - GEAR.rounds);
};
setTimeout(() => { window.__game._z = () => ({ UI: UI_STATE, toggleLock, GEAR, WEAPONS, HELMS, SHOULDERS, CAPES, DYES, RUNES, SHOP, setGear, equipWeapon, applyArmour, openShop, closeShop, openCreator, ARMFIT }); }, 0);
