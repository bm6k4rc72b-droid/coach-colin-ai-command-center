// ===== The Iron Warden and the Jade Ronin: two playable heroes and four weapons, built without image-to-3D.
// Original designs: the Warden is a hulking gunmetal siege-trooper in heavy powered plate (red studs and lenses, a gold
// winged-raven crest, a backpack reactor, a leather tabard and a chain); the Ronin a wandering gun-samurai in jade
// lamellar with bronze trim, a slit-visored crested helm, a bandolier and a lamellar skirt. Both are grown off the
// Rocketbox body and baked in Blender by tools/mifblender/models/forge_heroes.py, then rigged with char_rig.py.
// Weapons (grip at the origin, along +y): the Warden's Thunder-Pistol (a heavy sidearm with a serrated bayonet seax:
// cut up close, fire at range) and his Gutting Seax; the Ronin's Jade Long-rifle (bayonet rifle) and the Tide-fork
// trident. =====
const IRONWARDEN_GLB = /*__IRONWARDEN_GLB__*/ ''; // not warden.glb: that is the Night Warden boss
const RONIN_GLB = /*__RONIN_GLB__*/ '';
const FORGE = {
  warden: { glb: () => IRONWARDEN_GLB, hud: 'The Iron Warden', k: 1.07, glow: [1, 0.6, 0.55], gi: 2.2, weapon: 'thunderwarden' },
  ronin: { glb: () => RONIN_GLB, hud: 'The Jade Ronin', k: 1.07, glow: [1, 0.75, 0.55], gi: 1.8, weapon: 'jadelongrifle' },
};
HEROES.push(
  { id: 'warden', name: 'The Iron Warden', blurb: 'A walking siege in gunmetal plate: a grilled helm with red lenses, pauldrons like tower shields, a reactor humming on his back and a gold winged raven on his chest. He breaches with a thunder-pistol and finishes with the seax.', glyph: 'ᛉ', col: '#5d6168' },
  { id: 'ronin', name: 'The Jade Ronin', blurb: 'A masterless gun-samurai in jade lamellar and bronze, a slit-visored crested helm and a rangefinder, a bandolier of rounds across his chest. He shoots from afar with the long-rifle and holds the line with the Tide-fork.', glyph: 'ᛃ', col: '#2c6b5c' },
);
for (const id of Object.keys(FORGE)) GEAR.owned.add('hero:' + id);

// ---------- the weapons ----------
function forgeMats() {
  if (GM.gunmetal) return GM;
  gearMats();
  Object.assign(GM, {
    gunmetal: gmat(0x3a3d42, { r: 0.42 }), knife: new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 0.95, roughness: 0.18 }),
    jade: gmat(0x1f5a4c, { m: 0.5, r: 0.38 }), bronze: gmat(0xa8743a, { r: 0.3 }), wood: gmat(0x4a2c18, { m: 0, r: 0.6 }), red: gmat(0x7a1010, { m: 0.3, r: 0.4, e: 0x220000 }),
  });
  return GM;
}
// a serrated blade outline: straight spine (x = -w*0.35), saw-toothed back half and a clipped tip
function seaxEdge(y0, y1, w, teeth = 6) {
  const pts = [[-w * 0.35, y0]], n = 12;
  for (let i = 0; i <= n; i++) { const t = i / n, y = y0 + (y1 - y0) * t * 0.86; pts.push([w * (1 - 0.25 * t), y]); }
  pts.push([0, y1]);
  for (let i = teeth * 2; i >= 0; i--) { const t = 0.55 + 0.4 * (i / (teeth * 2)), y = y0 + (y1 - y0) * t * 0.9; pts.push([-w * 0.35 - (i % 2 ? 0.014 : 0), y]); }
  return pts;
}
function makeThunderPistol() {
  const M = forgeMats(), g = new THREE.Group();
  g.add(at(gbox(0.05, 0.16, 0.04, M.leather), 0, 0.0, 0, 0, 0, 0.12));                       // grip
  g.add(at(gbox(0.075, 0.36, 0.06, M.gunmetal), -0.005, 0.24, 0));                           // slide/frame
  g.add(at(gbox(0.08, 0.05, 0.064, M.dark), -0.005, 0.1, 0));                                 // trigger block
  g.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.005, 6, 12, Math.PI), M.dark), 0.035, 0.1, 0, 0, 0, -Math.PI / 2));
  g.add(at(gcyl(0.02, 0.02, 0.14, M.dark, 12), -0.005, 0.47, 0));                            // barrel
  g.add(at(gcyl(0.026, 0.026, 0.03, M.red, 12), -0.005, 0.53, 0));                           // muzzle ring
  for (let i = 0; i < 3; i++) g.add(at(gbox(0.08, 0.012, 0.066, M.black), -0.005, 0.15 + i * 0.05, 0)); // vents
  g.add(at(gbox(0.02, 0.05, 0.03, M.red), 0.035, 0.34, 0));                                   // charge cell
  g.add(at(gbox(0.03, 0.08, 0.015, glowMat([0.2, 2.4, 0.5])), -0.045, 0.28, 0));             // ammo readout
  g.add(at(plate(seaxEdge(0.5, 0.92, 0.04), 0.008, M.knife, 0.002), 0.035, 0, 0));           // bayonet seax
  return finishWeapon(g, new THREE.Vector3(0.03, 0.92, 0), new THREE.Vector3(0.03, 0.52, 0), new THREE.Vector3(-0.005, 0.56, 0));
}
function makeGuttingSeax() {
  const M = forgeMats(), g = new THREE.Group();
  g.add(at(gcyl(0.02, 0.022, 0.15, M.black, 8), 0, 0.0, 0));
  for (let i = 0; i < 4; i++) g.add(at(gcyl(0.023, 0.023, 0.008, M.gunmetal, 8), 0, -0.05 + i * 0.033, 0));
  g.add(at(gbox(0.1, 0.02, 0.03, M.gunmetal), 0, 0.085, 0));
  g.add(plate(seaxEdge(0.095, 0.5, 0.042, 7), 0.01, M.knife, 0.002));
  g.add(at(gbox(0.004, 0.3, 0.012, M.red), 0.0, 0.24, 0));                                   // blood groove
  return finishWeapon(g, new THREE.Vector3(0.0, 0.5, 0), new THREE.Vector3(0.0, 0.12, 0));
}
function makeLongRifle() {
  const M = forgeMats(), g = new THREE.Group();
  g.add(at(gbox(0.045, 0.14, 0.04, M.wood), 0, 0.0, 0, 0, 0, 0.15));                         // grip
  g.add(at(gbox(0.06, 0.3, 0.05, M.wood), 0.02, -0.22, 0, 0, 0, 0.1));                       // stock (behind the grip)
  g.add(at(gbox(0.065, 0.32, 0.055, M.jade), -0.01, 0.22, 0));                                // receiver
  g.add(at(gcyl(0.014, 0.016, 0.75, M.dark, 10), -0.01, 0.74, 0));                            // long barrel
  for (let i = 0; i < 3; i++) g.add(at(gcyl(0.02, 0.02, 0.018, M.bronze, 10), -0.01, 0.45 + i * 0.22, 0)); // bands
  g.add(at(gcyl(0.022, 0.022, 0.16, M.dark, 10), -0.06, 0.3, 0)); g.add(at(gcyl(0.026, 0.026, 0.01, glowMat([2.4, 0.9, 0.3]), 10), -0.06, 0.38, 0)); // scope
  g.add(at(gbox(0.012, 0.05, 0.05, M.dark), -0.04, 0.3, 0));
  g.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.005, 6, 12, Math.PI), M.bronze), 0.035, 0.08, 0, 0, 0, -Math.PI / 2));
  g.add(at(plate([[0.0, 1.1], [0.03, 1.13], [0.012, 1.4], [0.0, 1.43], [-0.01, 1.13]], 0.006, M.knife, 0.0015), -0.01, 0, 0)); // bayonet
  return finishWeapon(g, new THREE.Vector3(-0.005, 1.42, 0), new THREE.Vector3(0.0, 0.5, 0), new THREE.Vector3(-0.01, 1.12, 0));
}
function makeTideFork() {
  const M = forgeMats(), g = new THREE.Group();
  g.add(at(gcyl(0.017, 0.017, 1.9, M.black, 8), 0, 0.35, 0));                                // shaft
  for (let i = 0; i < 4; i++) g.add(at(gcyl(0.021, 0.021, 0.025, M.bronze, 8), 0, -0.3 + i * 0.12, 0)); // grip bands
  g.add(at(gsph(0.03, M.bronze, 10, 8), 0, -0.6, 0));                                         // butt
  g.add(at(gbox(0.2, 0.03, 0.03, M.jade), 0, 1.31, 0));                                       // crossbar
  for (const x of [-0.09, 0, 0.09]) {
    const len = x ? 0.26 : 0.34;
    g.add(at(gcyl(0.009, 0.012, len, M.knife, 6), x, 1.31 + len / 2, 0));
    g.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.07, 4), M.knife), x, 1.31 + len + 0.03, 0));
    if (x) g.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.04, 4), M.knife), x - Math.sign(x) * 0.012, 1.31 + len - 0.02, 0, 0, 0, Math.sign(x) * 2.6)); // barbs
  }
  g.add(at(gbox(0.012, 0.18, 0.012, glowMat([0.3, 2.2, 1.6])), 0, 1.15, 0));                 // jade inlay
  return finishWeapon(g, new THREE.Vector3(0, 1.72, 0), new THREE.Vector3(0, 1.3, 0));
}
WEAPONS.push(
  { id: 'thunderwarden', name: "Warden's Thunder-Pistol", kind: 'gunblade', price: 0, blurb: 'A breaching sidearm the size of a forearm, with a serrated seax bolted under the barrel. Cut close, or fire its charged rounds from afar.', trail: [1.2, 0.25, 0.2], shot: [1.9, 0.35, 0.25], stats: { spd: 1.08, dmg: 1.1, reach: -0.1, arc: 0.9 }, make: makeThunderPistol },
  { id: 'gutseax', name: 'Gutting Seax', kind: 'katana', price: 0, blurb: "The Warden's serrated combat seax. Short and brutally fast; every cut bleeds.", trail: [0.95, 0.12, 0.1], stats: { spd: 1.42, dmg: 0.82, reach: -0.25, arc: 0.85 }, make: makeGuttingSeax },
  { id: 'jadelongrifle', name: 'Jade Long-rifle', kind: 'gunblade', price: 0, blurb: "The Ronin's long rifle: jade-lacquered, bronze-banded, with a scope and a bayonet. Its rounds reach far.", trail: [0.3, 1.2, 0.9], shot: [2.2, 0.9, 0.3], stats: { spd: 0.98, dmg: 1.12, reach: 0.35, arc: 0.9 }, make: makeLongRifle },
  { id: 'tidefork', name: 'Tide-fork', kind: 'buster', price: 0, blurb: 'A barbed bronze-and-jade trident on a black haft. Long reach, wide sweeps, and it holds the line.', trail: [0.25, 1.1, 0.95], stats: { spd: 0.92, dmg: 1.35, reach: 0.75, arc: 1.1 }, make: makeTideFork },
);
for (const w of ['thunderwarden', 'gutseax', 'jadelongrifle', 'tidefork']) GEAR.owned.add('weapon:' + w);

// ---------- the heroes ----------
const _heroModelForge = heroModel;
heroModel = async function (id) {
  const F = FORGE[id]; if (!F) return _heroModelForge(id);
  if (HERO_SEL.models[id]) return HERO_SEL.models[id];
  const src = F.glb(); if (!src) return null;
  const m = await parseCharGLB(src, new THREE.Matrix4().makeScale(F.k, F.k, F.k));
  // the baked lenses and readouts carry their own colour: light them near-white
  if (m && m.mat) { m.mat.emissive = new THREE.Color(...F.glow); m.mat.emissiveIntensity = F.gi; F.mat = m.mat; }
  return HERO_SEL.models[id] = m;
};
const _heroHudForge = heroHud;
heroHud = function () { _heroHudForge(); const el = document.querySelector('#stats .hero'); if (FORGE[GEAR.hero] && el) el.textContent = FORGE[GEAR.hero].hud; };
// picked in the creator with the starting axe, each hero takes up his signature weapon
const _setHeroForge = setHero;
setHero = async function (id, quiet) {
  await _setHeroForge(id, quiet);
  const F = FORGE[id]; if (!F || quiet || GEAR.hero !== id || GEAR.weapon !== 'axe' || !UI_STATE.forge || SHOP.id !== 'creator') return;
  setGear('weapon', F.weapon, true); sheathe(false);
};
setTimeout(() => { if (window.__game) window.__game._forge = () => ({ FORGE, HERO_SEL, setHero, heroModel, WEAPONS, setGear: (s, i) => setGear(s, i, true), COMBAT }); }, 0);
