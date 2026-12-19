// ===== The Crimson Raven: a playable hero built without image-to-3D. An original caped vigilante in black and
// blood-red scaled armour, a cowl crowned with swept-back raven feathers, red eye slits, red rune-veins and a
// raven-and-lightning sigil on chest and cape. The body is Microsoft Rocketbox's Sports_Male_01 (MIT, through
// ch-bas/rocketbox-threejs); the armour, cowl, crests and cape are grown off it and baked in Blender by
// tools/mifblender/models/crimson_raven.py, then rigged with char_rig.py like the rest of the cast. =====
const CRIMSON_GLB = /*__CRIMSON_GLB__*/ '';
const CRIMSON = { id: 'crimson', k: 1.07, hud: 'The Crimson Raven', glowT: 0 };
HEROES.push({ id: 'crimson', name: 'The Crimson Raven', blurb: 'A night-hunter in black scale and blood-red plate: a feather-crowned cowl, eyes like embers, rune-veins that burn when he fights and a torn cape that bears the raven and the bolt.', glyph: 'ᚺ', col: '#8a1018' });
GEAR.owned.add('hero:crimson');
const _heroModelCrimson = heroModel;
heroModel = async function (id) {
  if (id !== 'crimson') return _heroModelCrimson(id);
  if (HERO_SEL.models.crimson) return HERO_SEL.models.crimson;
  if (!CRIMSON_GLB) return null;
  const m = await parseCharGLB(CRIMSON_GLB, new THREE.Matrix4().makeScale(CRIMSON.k, CRIMSON.k, CRIMSON.k));
  // the baked glow is already blood-red: light it white so it stays red (the cast default is an ember orange)
  if (m && m.mat) { m.mat.emissive = new THREE.Color(1, 0.55, 0.5); m.mat.emissiveIntensity = 2.6; CRIMSON.mat = m.mat; }
  return HERO_SEL.models.crimson = m;
};
const _heroHudCrimson = heroHud;
heroHud = function () { _heroHudCrimson(); const el = document.querySelector('#stats .hero'); if (GEAR.hero === 'crimson' && el) el.textContent = CRIMSON.hud; };
// his veins and eyes flare when he strikes or is struck, then settle to a slow ember pulse
const _updateCharFxCrimson = updateCharFx;
updateCharFx = function () {
  _updateCharFxCrimson();
  const m = CRIMSON.mat; if (!m || GEAR.hero !== 'crimson') return;
  const t = performance.now() / 1000, hit = (typeof COMBAT !== 'undefined' && COMBAT.atk) ? 1 : 0;
  CRIMSON.glowT += ((hit ? 1 : 0) - CRIMSON.glowT) * 0.12;
  m.emissiveIntensity = 2.1 + 0.5 * Math.sin(t * 2.2) + 2.4 * CRIMSON.glowT;
};
setTimeout(() => { if (window.__game) window.__game._crimson = () => ({ CRIMSON, HERO_SEL, setHero, heroModel }); }, 0);
