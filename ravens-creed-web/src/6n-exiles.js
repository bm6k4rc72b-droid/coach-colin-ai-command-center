// ===== Two more heroes, original designs: Hrafnkell the Exile (a wild-haired mercenary with a single raven wing, a
// ragged crimson scarf and a bandage-wrapped greatsword) and Fölvir the Pale Blade (a tall warlord with waist-long
// ash-white hair, a black longcoat and a katana nearly twice his arm's length). Each brings his own blade when chosen. =====
const EXILE_GLB = /*__EXILE_GLB__*/ '';
const FOLVIR_GLB = /*__FOLVIR_GLB__*/ '';
function makeWrappedBuster() {
  const g = makeBuster({ steel: 0x6f757e, glow: [0.55, 0.6, 0.7], fang: false });
  const cloth = new THREE.MeshStandardMaterial({ color: 0xd8ceb4, roughness: 0.95, map: TEX.fabric || null });
  for (let i = 0; i < 11; i++) { const y = 0.36 + i * 0.105, s = i % 2 ? 1 : -1; g.add(at(gbox(0.34, 0.03, 0.05, cloth), 0.03, y, 0, 0, 0, s * 0.55)); }
  for (let i = 0; i < 3; i++) g.add(at(gbox(0.016, 0.22 + i * 0.06, 0.012, cloth), 0.16 + i * 0.02, 0.3 - i * 0.05, 0.01, 0, 0, -0.25 - i * 0.12));
  return g;
}
WEAPONS.push(
  { id: 'bandvargr', name: 'Bandvargr', kind: 'buster', price: 170, blurb: "The Bound Wolf: Hrafnkell's slab of a greatsword, its edge wrapped in grave-linen so it will not cut the hand that carries it. Unwrapped by the swing.", trail: [0.85, 0.85, 0.95], stats: { spd: 0.8, dmg: 1.7, reach: 0.6, arc: 1.4 }, make: makeWrappedBuster },
  { id: 'langnott', name: 'Langnótt', kind: 'katana', price: 220, blurb: "The Long Night: Fölvir's pale katana, longer than a tall man, its edge cold and blue-white. It reaches across a room.", trail: [0.75, 0.85, 1.3], stats: { spd: 1.08, dmg: 1.08, reach: 0.95, arc: 1.1 }, make: () => makeKatana({ len: 1.8, blade: 0xd8dde6, bladeE: 0x0a1020, edge: [1.6, 1.9, 2.6], ito: 0x16161a, tsuba: 'black' }) },
);
Object.assign(ARMOUR_SETS, {
  exile: { src: EXILE_GLB, k: 1.05, hud: 'Hrafnkell the Exile', name: 'Hrafnkell the Exile', glyph: 'ᚺ', col: '#7a1a24', weapon: 'bandvargr', blurb: 'A mercenary cast out of his own war-band: wild ash-blond hair, a ragged crimson scarf, one raven wing he never asked for. He carries Bandvargr, a greatsword wrapped in grave-linen.' },
  folvir: { src: FOLVIR_GLB, k: 1.1, hud: 'Fölvir the Pale Blade', name: 'Fölvir the Pale Blade', glyph: 'ᚠ', col: '#b8bcc4', weapon: 'langnott', blurb: 'A cold, tall warlord with waist-long ash-white hair and a black longcoat under a wolf-fur mantle. He fights with Langnótt, a katana longer than a man.' },
});
for (const id of ['exile', 'folvir']) { const a = ARMOUR_SETS[id]; HEROES.push({ id, name: a.name, blurb: a.blurb, glyph: a.glyph, col: a.col }); GEAR.owned.add('hero:' + id); }
// choosing one of them in the creator hands him his own blade
const _setHeroExile = setHero;
setHero = async function (id, quiet) {
  const a = ARMOUR_SETS[id], give = !quiet && a && a.weapon && UI_STATE.forge && SHOP.id === 'creator';
  if (give) { GEAR.owned.add('weapon:' + a.weapon); setGear('weapon', a.weapon, true); }
  await _setHeroExile(id, quiet);
  if (give && GEAR.hero === id) { if (GEAR.weapon !== a.weapon) setGear('weapon', a.weapon, true); sheathe(false); player.ch.guard = 1; if (UI_STATE.forge) renderShop(); }
};
