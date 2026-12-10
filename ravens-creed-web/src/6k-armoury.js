// ===== Four more armour sets, each a full textured model worn as a hero (chosen in the creator's Hero tab, or later at
// the smiths): the Wolf-Shroud, the White Pilgrim, the Gilded Wing-Paladin and the Greenwood Ranger. Made like the
// Stormwraith (Higgsfield reference and image-to-3D, rigged with char_rig.py). All original designs. =====
const SHROUD_GLB = /*__SHROUD_GLB__*/ '';
const PILGRIM_GLB = /*__PILGRIM_GLB__*/ '';
const PALADIN_GLB = /*__PALADIN_GLB__*/ '';
const RANGER_GLB = /*__RANGER_GLB__*/ '';
const ARMOUR_SETS = {
  shroud: { src: SHROUD_GLB, k: 1.07, hud: 'Bjorn · Wolf-Shroud', name: 'The Wolf-Shroud', glyph: 'ᚹ', col: '#2a2a2e', blurb: 'Black wool and blacker steel: a hooded night-stalker with a hidden mask, bone-white runes stitched down the tabard and a lantern at the hip.' },
  pilgrim: { src: PILGRIM_GLB, k: 1.07, mul: 0.55, hud: 'Bjorn · White Pilgrim', name: 'The White Pilgrim', glyph: 'ᛟ', col: '#d8d2c4', blurb: 'An ivory hooded mantle over mirror-bright silver lames, a visored face-plate and a pilgrim\'s long linen tabard.' },
  paladin: { src: PALADIN_GLB, k: 1.07, mul: 0.68, hud: 'Bjorn · Wing-Paladin', name: 'The Gilded Wing-Paladin', glyph: 'ᛏ', col: '#c9a040', blurb: 'Engraved silver and gold plate, a winged great-helm and pale feathers falling from shoulder and hip.' },
  ranger: { src: RANGER_GLB, k: 1.07, hud: 'Bjorn · Greenwood Ranger', name: 'The Greenwood Ranger', glyph: 'ᛚ', col: '#3f5a2a', blurb: 'A moss-green hooded mantle with a ragged hem, leaf-etched dark steel and a tabard stitched with gold spirals.' },
};
for (const [id, a] of Object.entries(ARMOUR_SETS)) { HEROES.push({ id, name: a.name, blurb: a.blurb, glyph: a.glyph, col: a.col }); GEAR.owned.add('hero:' + id); }
const _heroModelArm = heroModel;
heroModel = async function (id) {
  const a = ARMOUR_SETS[id]; if (!a) return _heroModelArm(id);
  if (HERO_SEL.models[id]) return HERO_SEL.models[id];
  if (!a.src) return null;
  const m = await parseCharGLB(a.src, new THREE.Matrix4().makeScale(a.k, a.k, a.k));
  if (a.mul && m && m.mat && m.mat.color) m.mat.color.multiplyScalar(a.mul);
  return HERO_SEL.models[id] = m;
};
const _heroHudArm = heroHud;
heroHud = function () { _heroHudArm(); const a = ARMOUR_SETS[GEAR.hero], el = document.querySelector('#stats .hero'); if (a && el) el.textContent = a.hud; };
setTimeout(() => { if (window.__game) window.__game._arm = () => ({ ARMOUR_SETS, HERO_SEL, setHero }); }, 0);
