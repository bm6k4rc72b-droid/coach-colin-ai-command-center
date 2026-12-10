// ===== Lykilsverð, the key-swords: blades forged in the shape of great keys, each one cut to open a different
// lock of the world. A ring hand-guard, a long round shaft, a toothed bit at the tip and a charm on a chain at the
// pommel. Each carries an element that bursts from the bit on a finisher (heavy / combo end), and a lesser touch on
// every hit. All original designs. =====
function makeKeySword(o) {
  const M = gearMats(), g = new THREE.Group();
  const metal = gmat(o.shaft, { r: 0.22 }), guardM = gmat(o.guard, { r: 0.28 }), glow = glowMat(o.glow);
  // shaft: grip at the origin, the key's shank runs up +y
  const L = o.len || 0.95;
  g.add(at(gcyl(0.022, 0.018, L, metal, 12), 0, 0.27 + L / 2, 0));
  g.add(at(gcyl(0.008, 0.008, L * 0.9, glow, 6), 0.0, 0.27 + L * 0.47, 0.016));
  // the bit: teeth on the edge side (+x) near the tip, cut per key
  const top = 0.27 + L, teeth = o.teeth || [[0.1, 0.09], [0.06, 0.05], [0.13, 0.06]];
  let y = top - 0.02; for (const [w, h] of teeth) { g.add(at(gbox(w, h, 0.03, metal), w / 2, y - h / 2, 0)); y -= h + 0.018; }
  if (o.bitShape === 'crown') for (let i = 0; i < 3; i++) g.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.08, 5), guardM), 0.03 + i * 0.045, top + 0.02, 0));
  if (o.bitShape === 'flame') for (let i = 0; i < 4; i++) g.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.11 + i * 0.02, 5), glow), 0.02 + i * 0.035, top - 0.05 - i * 0.04, 0, 0, 0, -0.5));
  if (o.bitShape === 'crystal') for (let i = 0; i < 3; i++) g.add(at(new THREE.Mesh(new THREE.OctahedronGeometry(0.045 - i * 0.008), glow), 0.05 + i * 0.04, top - 0.03 - i * 0.07, 0));
  if (o.bitShape === 'bolt') g.add(plate([[0, top], [0.12, top - 0.04], [0.06, top - 0.09], [0.16, top - 0.15], [0.02, top - 0.12], [0.07, top - 0.07]], 0.03, glow, 0));
  if (o.bitShape === 'wing') for (let i = 0; i < 4; i++) g.add(at(plate([[0, 0], [0.16 - i * 0.025, 0.02], [0.12 - i * 0.02, -0.03], [0, -0.02]], 0.012, M.feather, 0.002), 0.01, top - 0.04 - i * 0.05, 0, 0, 0, -0.25 + i * 0.08));
  // crown of the shank: a small finial
  g.add(at(gsph(0.03, guardM, 10, 8), 0, top + 0.01, 0));
  // the ring guard: two arcs sweeping from the shank base round the hand
  for (const s of [-1, 1]) {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 6, 18, Math.PI), guardM);
    arc.position.set(0, 0.12, s * 0.012); arc.rotation.set(0, 0, Math.PI / 2 * s + (s < 0 ? Math.PI : 0)); arc.scale.set(1, 1.35, 1); g.add(arc);
  }
  g.add(at(gcyl(0.03, 0.03, 0.035, guardM, 12), 0, 0.27, 0));
  // grip and pommel ring, with the charm hanging on a short chain
  g.add(at(gcyl(0.02, 0.021, 0.24, M.black, 8), 0, 0.06, 0));
  g.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 14), guardM), 0, -0.09, 0));
  for (let i = 0; i < 3; i++) g.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.01, 0.003, 4, 8), M.steel), 0, -0.13 - i * 0.022, 0, 0, i % 2 ? Math.PI / 2 : 0, 0));
  const charm = o.charm === 'star' ? new THREE.Mesh(new THREE.OctahedronGeometry(0.03), glow) : o.charm === 'raven' ? plate([[0, 0], [0.05, 0.02], [0.03, -0.02], [0.05, -0.05], [0, -0.03], [-0.05, -0.05], [-0.03, -0.02], [-0.05, 0.02]], 0.01, glow, 0) : gsph(0.026, glow, 10, 8);
  g.add(at(charm, 0, -0.21, 0));
  return finishWeapon(g, new THREE.Vector3(0.06, top, 0), new THREE.Vector3(0, 0.45, 0));
}
const KEY_ELEM = {
  light: { rgb: [1.4, 1.25, 0.7], name: 'Radiance' }, fire: { rgb: [1.8, 0.55, 0.12], name: 'Kindle' }, frost: { rgb: [0.55, 1.1, 1.8], name: 'Rime' },
  thunder: { rgb: [0.9, 0.95, 1.9], name: 'Thunderlock' }, dark: { rgb: [0.85, 0.3, 1.5], name: 'Night-drain' },
};
WEAPONS.push(
  { id: 'hjartalykill', name: 'Hjartalykill', kind: 'key', elem: 'light', price: 120, blurb: 'The Heart-Key: a silver key-sword with a gold ring-guard and a crowned bit. Its finishers burst with radiance that mends you as it burns them.', trail: [1.3, 1.15, 0.6], stats: { spd: 1.15, dmg: 1.0, reach: 0.15, arc: 1.1 }, make: () => makeKeySword({ shaft: 0xd6dbe2, guard: 0xd4a83c, glow: [2.2, 1.9, 1.0], bitShape: 'crown', charm: 'star', teeth: [[0.11, 0.08], [0.07, 0.05], [0.12, 0.06]] }) },
  { id: 'eldlykill', name: 'Eldlykill', kind: 'key', elem: 'fire', price: 140, blurb: 'The Ember-Key: black iron, a red-gold guard and a bit of living flame. Every cut kindles; finishers erupt.', trail: [1.6, 0.45, 0.1], stats: { spd: 1.05, dmg: 1.1, reach: 0.15, arc: 1.1 }, make: () => makeKeySword({ shaft: 0x26201e, guard: 0xa8301c, glow: [2.6, 0.8, 0.15], bitShape: 'flame', charm: 'orb', teeth: [[0.09, 0.07], [0.12, 0.05]] }) },
  { id: 'isslykill', name: 'Íslykill', kind: 'key', elem: 'frost', price: 140, blurb: 'The Rime-Key: pale steel crusted with ice crystals. Every cut chills; finishers shatter a ring of frost.', trail: [0.5, 1.0, 1.6], stats: { spd: 1.12, dmg: 1.04, reach: 0.2, arc: 1.1 }, make: () => makeKeySword({ shaft: 0xbfd6e8, guard: 0x6f9fc8, glow: [0.8, 1.7, 2.6], bitShape: 'crystal', charm: 'star', len: 1.0 }) },
  { id: 'thrumulykill', name: 'Þrumulykill', kind: 'key', elem: 'thunder', price: 160, blurb: 'The Thunder-Key: gold and storm-blue with a lightning-bolt bit. Its strikes leap to the next foe; finishers call the bolt down.', trail: [0.8, 0.9, 1.8], stats: { spd: 1.2, dmg: 1.02, reach: 0.15, arc: 1.05 }, make: () => makeKeySword({ shaft: 0x2c3e70, guard: 0xe0b040, glow: [1.4, 1.6, 3.0], bitShape: 'bolt', charm: 'orb', teeth: [[0.06, 0.05]] }) },
  { id: 'myrkvalykill', name: 'Myrkvalykill', kind: 'key', elem: 'dark', price: 180, blurb: 'The Night-Key: violet-black steel, a raven-wing bit and a charm of the dark. It drinks a little life with every cut.', trail: [0.7, 0.2, 1.3], stats: { spd: 1.1, dmg: 1.12, reach: 0.25, arc: 1.15 }, make: () => makeKeySword({ shaft: 0x1a1222, guard: 0x5a2a8a, glow: [1.3, 0.5, 2.4], bitShape: 'wing', charm: 'raven', len: 1.05 }) },
);
// the key-swords hit like a hand-and-a-half sword: a little lunge, wide arcs
function keyBurst(c, el, R, dmg) {
  const E = KEY_ELEM[el]; sparks(c, 40, E.rgb); sparks(c, 20, [1.4, 1.4, 1.4]);
  spawnArc(c, 0, 'h', rgbCol(E.rgb, 1), R, false, 0.35); spawnArc(c, Math.PI, 'h', rgbCol(E.rgb, 1), R, false, 0.35);
  for (const e of ENEMIES) {
    if (e.dead || !e.active || e.pos.distanceTo(c) > R) continue;
    const dx = e.pos.x - c.x, dz = e.pos.z - c.z, d = Math.hypot(dx, dz) || 1;
    e.hurt(Math.round(dmg), dx / d, dz / d, 1, false, true);
    if (el === 'frost') e.chill = Math.max(e.chill || 0, 3);
    if (el === 'fire') { e.bleed = Math.max(e.bleed || 0, 3); e.bleedDps = Math.max(e.bleedDps || 0, 6); }
  }
  if (el === 'light') { COMBAT.hp = Math.min(COMBAT.maxHp || 120, (COMBAT.hp || 0) + 10); floatText(player.pos.clone().add(_v.set(0, 2.2, 0)), '+10', 'xp'); }
  floatText(c.clone().add(_v.set(0, 1.6, 0)), E.name, 'xp'); sfx(el === 'thunder' ? 'thunder' : 'whoosh');
}
const _onStrikeHitKey = onStrikeHit;
onStrikeHit = function (e, w, key, dmg) {
  _onStrikeHitKey(e, w, key, dmg);
  if (w.kind !== 'key') return;
  const el = w.elem, c = new THREE.Vector3(e.pos.x, (e.visY ?? e.pos.y) + e.T.height * 0.55, e.pos.z);
  sparks(c, 14, KEY_ELEM[el].rgb);
  if (el === 'frost') e.chill = Math.max(e.chill || 0, 1.2);
  if (el === 'fire') { e.bleed = Math.max(e.bleed || 0, 2.4); e.bleedDps = Math.max(e.bleedDps || 0, dmg * 0.08 + 2); }
  if (el === 'dark' && !e.dead) COMBAT.hp = Math.min(COMBAT.maxHp || 120, (COMBAT.hp || 0) + Math.max(1, Math.round(dmg * 0.08)));
  if (el === 'thunder' && typeof stormBolt === 'function') {
    let best = null, bd = 9; for (const o of ENEMIES) { if (o === e || o.dead || !o.active) continue; const d = o.pos.distanceTo(e.pos); if (d < bd) { bd = d; best = o; } }
    if (best) { const b = new THREE.Vector3(best.pos.x, (best.visY ?? best.pos.y) + best.T.height * 0.6, best.pos.z); stormBolt(c, b, 0.3, 0.16); best.hurt(Math.round(dmg * 0.35), 0, 0, 0, false, true); sparks(b, 12, KEY_ELEM.thunder.rgb); }
  }
  if (key === 'C' || key === 'H') {
    if (el === 'thunder' && typeof stormBolt === 'function') stormBolt(c.clone().add(_v.set(rr(-2, 2), 14, rr(-2, 2))), c, 0.6, 0.25);
    keyBurst(c, el, 4.2, dmg * 0.45);
  }
};
setTimeout(() => { if (window.__game) window.__game._keys = () => ({ KEY_ELEM, keyBurst, list: WEAPONS.filter((w) => w.kind === 'key').map((w) => w.id) }); }, 0);
