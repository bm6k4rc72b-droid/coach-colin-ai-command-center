// ===== The Saber Lab: Coach Colin's Revan-inspired saber lab, brought into the game for every plasma blade.
//  * TVÍEGGR, "the Two-Edged": the chrome sentinel hilt from the lab's exploded-view art (emitter shroud with fins,
//    focusing lens, a twin crystal chamber of violet and crimson, a glowing plasma gate, power cell, ribbed grip
//    and a vented pommel), plus three more hilt styles: Bastion crossguard, Viper black-and-gold, Scarred warlord;
//  * BLADES like the lab's: a white-hot core in graduated additive aura layers, a living shimmer, ignition that
//    runs up from the emitter and retracts back into it, an obsidian blade wrapped in violet lightning, a pure
//    white blade, polished-gold or chrome finish, single blade, double-bladed staff or two sabers at once;
//  * SIX CRYSTALS with the lab's stats and abilities: Revenant counter resonance, Inferno overdrive strike, Tempest
//    lightning reversal, Aegis absorption, Obsidian lightning aura, White luminous edge;
//  * THE LAB'S SOUND ENGINE: looping hum that swells in after ignition, layered ignition and shutdown with a hum
//    layer whose pitch and filter sweep, three rotating swing takes, clash, limiter and soft ceiling, emitter
//    (Banshee / Thunder) swing shaping, core (Overcharged / Abyss) idle shaping, pommel echo (Sealed / Vented /
//    Cathedral), crystal pitch. The lab plays licensed-for-personal-use font recordings; here every sound bank is
//    synthesised in the browser so the game can be shared publicly;
//  * BLASTER DEFLECTION: block with a plasma blade drawn and Solmar's gunfire bounces back at the shooter; clash
//    sparks in the crystal's colour; a 45-second deflection training drill against a seeker orb;
//  * MOTION CONTROL on phones (swing the phone to swing the blade) and HAND CONTROL with a webcam (pinch to guard,
//    flick to strike), as in the lab. Open the lab with O (or the ⚔ button). =====
const SL_CRYSTALS = {
  revenant: { name: 'Revenant amethyst', color: '#b36aff', damage: 18, shieldCost: 25, pitch: 0.9, ability: 'Counter resonance', desc: 'Deflects return 8 damage to the attacker. A balanced dueling crystal.' },
  inferno: { name: 'Inferno ruby', color: '#ff305b', damage: 26, shieldCost: 32, pitch: 0.72, ability: 'Overdrive strike', desc: 'Heavier strikes that burn longer, with a heavier guard-stamina cost.' },
  tempest: { name: 'Tempest sapphire', color: '#59dfff', damage: 16, shieldCost: 25, pitch: 1.14, ability: 'Lightning reversal', desc: 'A deflect throws a 24-damage bolt of lightning back at the attacker.' },
  aegis: { name: 'Aegis emerald', color: '#64ffc7', damage: 14, shieldCost: 16, pitch: 0.82, ability: 'Lightning absorption', desc: 'Cheap blocking. Every deflect restores 12 health.' },
  obsidian: { name: 'Obsidian black', color: '#a994ff', damage: 18, shieldCost: 25, pitch: 0.78, ability: 'Lightning aura', desc: 'An opaque black blade in a violet-white lightning aura that shocks foes close by.' },
  white: { name: 'Pure white', color: '#ffffff', damage: 18, shieldCost: 25, pitch: 1, ability: 'Luminous edge', desc: 'A brilliant white blade with a silver halo. Its cuts break guards faster.' },
};
const SL_HILTS = ['Tvíeggr · chrome sentinel', 'Bastion · crossguard', 'Viper · black & gold fins', 'Scarred warlord · battle damaged'];
const SL_EMITTERS = ['Classic · clean swing', 'Banshee · raised sweep', 'Thunder · deep sweep'];
const SL_CORES = ['Stable · steady idle', 'Overcharged · raised idle pitch', 'Abyss · deep filtered idle'];
const SL_POMMELS = ['Sealed · short punch', 'Vented · metallic resonance', 'Cathedral · long echo'];
const SL_MODES = { single: 'Single blade', staff: 'Double-bladed staff', dual: 'Dual wield · two sabers' };
const SL_BANKS = { unicorn: 'Unicorn · Saberwave (default)', auto: 'Match the hilt and crystal', orig: 'Aggressive · original recording', lost: 'Lost & Found', bright: 'Brightsaber', red: 'Red Knight', generator: 'Generator', dusk: 'Duskwarden', afterglow: 'Afterglow · new recording', tierfon: 'Tierfon Protocol · new recording' };
const SL_KEY = 'rc-saberlab-v1';
const SABERLAB = { crystal: 'revenant', hilt: 0, emitter: 0, core: 0, pommel: 0, mode: 'single', finish: 'chrome', bank: 'unicorn', open: false, ign: 0, on: false, offhand: null, lastTip: new THREE.Vector3(), spd: 0, swingT: 0, auraT: 0, motion: false, hand: null, train: null, blocks: 0 };
try { Object.assign(SABERLAB, JSON.parse(localStorage.getItem(SL_KEY) || '{}'), { open: false, ign: 0, on: false, offhand: null, motion: false, hand: null, train: null }); } catch (e) { /* private mode */ }
if (!SL_CRYSTALS[SABERLAB.crystal]) SABERLAB.crystal = 'revenant'; if (!SL_MODES[SABERLAB.mode]) SABERLAB.mode = 'single'; if (!SABERLAB.bv) SABERLAB.bank = 'unicorn'; SABERLAB.bv = 2; if (!SL_BANKS[SABERLAB.bank]) SABERLAB.bank = 'unicorn'; // Unicorn became the default sound (bv 2) // banks saved before the recordings
function slSave() { try { const { crystal, hilt, emitter, core, pommel, mode, finish, bank, bv } = SABERLAB; localStorage.setItem(SL_KEY, JSON.stringify({ crystal, hilt, emitter, core, pommel, mode, finish, bank, bv })); } catch (e) { /* private mode */ } }
const slHexRGB = (hex, k = 2.2) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };
const _slA = new THREE.Vector3(), _slB = new THREE.Vector3();

// which crystal a plasma weapon carries: the forged saber uses the lab's choice, the others their own
const SL_WEAPON_CRYSTAL = { skuggeldr: 'inferno', himinbrandr: 'tempest', grasvigr: 'aegis', fjolubrandr: 'revenant' };
function slWeapon() { const w = WEAPONS.find((x) => x.id === GEAR.weapon); return w && w.plasma ? w : null; }
function slCrystalOf(w) { return w && w.id === 'tvieggr' ? SABERLAB.crystal : (w && SL_WEAPON_CRYSTAL[w.id]) || 'revenant'; }
let SL_CUR = null; // the weapon being built right now

// ---------------------------------------------------------------- the blade
// a white-hot core, then graduated additive aura layers: the lab's recipe (radius .11 → .42 over a 5.4 blade),
// scaled to a one-metre blade; the group's origin sits on the emitter so ignition grows it upward
function slBlade(rgb, L, crystal) {
  const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner); const k = L / 5.4 * 0.62, mats = [];
  const black = crystal === 'obsidian', white = crystal === 'white';
  for (let i = 0; i < 7; i++) {
    const radius = (i === 0 ? (black ? 0.14 : 0.11) : 0.135 + (i - 1 + (black ? 1 : 0)) * 0.045) * k, opacity = i === 0 ? 1 : 0.3 * Math.exp(-(i - 1) * 0.42) * (black ? 0.5 : 1);
    const col = i === 0 ? (black ? new THREE.Color(0.01, 0.01, 0.03) : new THREE.Color(2.6, 2.6, 2.6)) : white ? new THREE.Color(1.5, 1.6, 1.9) : new THREE.Color(...rgb);
    const m = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity, depthWrite: i === 0 && black, blending: i === 0 && black ? THREE.NormalBlending : THREE.AdditiveBlending, toneMapped: false });
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, Math.max(0.01, L - radius * 2), 5, 14), m); mesh.position.y = L / 2; mesh.renderOrder = i === 0 && black ? 6 : 3; mesh.castShadow = false; inner.add(mesh); mats.push(m); // the black core draws over its own glow
  }
  if (black) { // violet-white lightning wound round the black blade
    const am = new THREE.LineBasicMaterial({ color: new THREE.Color(1.6, 1.3, 2.4), transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    g.userData.aura = []; for (let j = 0; j < 4; j++) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(34 * 3), 3)); const line = new THREE.Line(geo, am); line.frustumCulled = false; line.renderOrder = 4; inner.add(line); g.userData.aura.push(line); }
  }
  inner.scale.y = 0.001; g.userData.inner = inner; g.userData.L = L; g.userData.mats = mats; return g;
}

// ---------------------------------------------------------------- the hilts (grip at the origin, blade along +y)
function slHilt(g, style, o) {
  const gold = SABERLAB.finish === 'gold' && o.forged, chrome = gmat(gold ? 0xd4a640 : o.hilt || 0xc8ccd2, { r: gold ? 0.24 : 0.18 }), dark = gmat(0x14151a, { m: 0.55, r: 0.42 }), grip = gmat(0x0c0c0e, { m: 0.2, r: 0.75 });
  const copper = gmat(0xb06a3a, { r: 0.35 }), vio = glowMat([1.6, 0.5, 2.6]), red = glowMat([2.6, 0.25, 0.3]), cr = glowMat(o.rgb);
  if (style === 0) { // Tvíeggr, from the exploded-view art, pommel to emitter
    g.add(at(gsph(0.033, chrome, 16, 10), 0, -0.13, 0)); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.add(at(gsph(0.007, dark, 6, 4), Math.cos(a) * 0.031, -0.13, Math.sin(a) * 0.031)); }
    g.add(at(gsph(0.012, red, 8, 6), 0, -0.162, 0));
    g.add(at(gcyl(0.03, 0.03, 0.03, chrome, 18), 0, -0.1, 0));
    g.add(at(gcyl(0.027, 0.027, 0.12, grip, 18), 0, -0.03, 0)); for (let i = 0; i < 9; i++) g.add(at(gcyl(0.029, 0.029, 0.006, dark, 18), 0, -0.083 + i * 0.013, 0));
    g.add(at(gcyl(0.031, 0.031, 0.05, chrome, 18), 0, 0.055, 0)); g.add(at(gbox(0.012, 0.03, 0.008, vio), 0, 0.055, 0.03));
    const gate = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.005, 6, 24), vio); gate.rotation.x = Math.PI / 2; gate.position.y = 0.085; g.add(gate);
    g.add(at(gcyl(0.026, 0.026, 0.05, dark, 12), 0, 0.11, 0)); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; g.add(at(gcyl(0.003, 0.003, 0.05, chrome, 6), Math.cos(a) * 0.028, 0.11, Math.sin(a) * 0.028)); }
    const c1 = at(new THREE.Mesh(new THREE.OctahedronGeometry(0.012), vio), -0.008, 0.11, 0.018); c1.scale.y = 1.5; g.add(c1); const c2 = at(new THREE.Mesh(new THREE.OctahedronGeometry(0.011), red), 0.01, 0.112, 0.018); c2.scale.y = 1.5; g.add(c2); g.userData.crystals = [c1, c2];
    g.add(at(gcyl(0.03, 0.03, 0.012, chrome, 18), 0, 0.14, 0)); g.add(at(gcyl(0.018, 0.018, 0.006, glowMat([1.4, 1.2, 2.2]), 14), 0, 0.149, 0));
    g.add(at(gcyl(0.028, 0.034, 0.09, chrome, 18), 0, 0.2, 0)); g.add(at(gcyl(0.035, 0.03, 0.02, dark, 18), 0, 0.25, 0));
    for (const s of [-1, 1]) g.add(at(gbox(0.006, 0.1, 0.02, chrome), s * 0.036, 0.215, 0, 0, 0, s * 0.12));
    g.add(at(gbox(0.01, 0.02, 0.008, red), 0, 0.2, 0.033));
  } else if (style === 1) { // Bastion: a crossguard of short vented quillons
    g.add(at(gcyl(0.03, 0.03, 0.05, dark, 14), 0, -0.11, 0)); g.add(at(gcyl(0.028, 0.028, 0.2, chrome, 16), 0, 0.02, 0));
    for (let i = 0; i < 7; i++) g.add(at(gcyl(0.031, 0.031, 0.01, dark, 16), 0, -0.06 + i * 0.022, 0));
    g.add(at(gcyl(0.03, 0.04, 0.08, dark, 16), 0, 0.2, 0));
    for (const s of [-1, 1]) { g.add(at(gcyl(0.013, 0.01, 0.06, chrome, 8), s * 0.05, 0.215, 0, 0, 0, Math.PI / 2)); const q = slBlade(o.rgb, 0.14, o.crystal); q.rotation.z = -s * Math.PI / 2; q.position.set(s * 0.08, 0.215, 0); g.add(q); g.userData.blades.push(q); }
  } else if (style === 2) { // Viper: black body, gold fins, an angled emitter
    const gm = gmat(0xd4a640, { r: 0.24 }); g.add(at(gcyl(0.028, 0.022, 0.05, gm, 14), 0, -0.12, 0)); g.add(at(gcyl(0.027, 0.027, 0.24, dark, 16), 0, 0.02, 0));
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; g.add(at(gbox(0.006, 0.16, 0.018, gm), Math.cos(a) * 0.03, 0.0, Math.sin(a) * 0.03, 0, -a, 0)); }
    g.add(at(gcyl(0.026, 0.036, 0.07, gm, 16), 0, 0.18, 0)); g.add(at(gbox(0.012, 0.03, 0.008, cr), 0, 0.06, 0.03));
  } else { // Scarred warlord: battle-damaged black and chrome, scorch and loose copper
    g.add(at(gcyl(0.032, 0.03, 0.05, chrome, 14), 0, -0.11, 0)); g.add(at(gcyl(0.028, 0.028, 0.22, dark, 16), 0, 0.02, 0));
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.add(at(gbox(0.01, 0.12, 0.008, chrome), Math.cos(a) * 0.029, -0.02, Math.sin(a) * 0.029, 0, -a, 0)); }
    for (let i = 0; i < 14; i++) { const a = i * 1.7; g.add(at(gbox(0.01 + (i % 3) * 0.004, 0.0015, 0.003, i % 3 ? gmat(0x24201c, { m: 0.1, r: 0.9 }) : copper), Math.sin(a) * 0.03, 0.06 + (i % 6) * 0.008, Math.cos(a) * 0.03, 0, a, 0.4 + i * 0.09)); }
    g.add(at(gcyl(0.03, 0.035, 0.08, chrome, 16), 0, 0.2, 0)); g.add(at(gbox(0.016, 0.03, 0.01, red), 0, 0.09, 0.03));
  }
}
// the game's own plasma blades keep their original hilts
function slClassicHilt(g, o) {
  const metal = gmat(o.hilt || 0x9aa0a8, { r: 0.25 }), dark = gmat(0x1a1a1e, { r: 0.4 });
  g.add(at(gcyl(0.026, 0.026, 0.26, metal, 14), 0, 0.02, 0)); for (let i = 0; i < 6; i++) g.add(at(gcyl(0.029, 0.029, 0.016, dark, 14), 0, -0.08 + i * 0.035, 0));
  g.add(at(gcyl(0.03, 0.036, 0.07, metal, 14), 0, 0.18, 0)); g.add(at(gcyl(0.036, 0.022, 0.03, dark, 14), 0, 0.23, 0));
  g.add(at(gbox(0.012, 0.05, 0.02, glowMat(o.rgb)), 0.03, 0.05, 0)); g.add(at(gsph(0.03, metal, 12, 8), 0, -0.12, 0));
  if (o.cross) for (const s of [-1, 1]) { g.add(at(gcyl(0.014, 0.01, 0.14, dark, 8), s * 0.06, 0.2, 0, 0, 0, Math.PI / 2)); const q = slBlade(o.rgb, 0.16, o.crystal); q.rotation.z = -s * Math.PI / 2; q.position.set(s * 0.12, 0.2, 0); g.add(q); g.userData.blades.push(q); }
}
// every plasma blade in the game is now built by the lab
makePlasmaBlade = function (o) {
  const w = SL_CUR, forged = !!(w && w.id === 'tvieggr'), crystal = slCrystalOf(w);
  const rgb = forged ? slHexRGB(SL_CRYSTALS[crystal].color, crystal === 'white' ? 1.6 : 2.3) : o.rgb;
  const opt = { ...o, rgb, crystal, forged }, g = new THREE.Group(); g.userData.blades = [];
  if (forged) slHilt(g, SABERLAB.hilt | 0, opt); else slClassicHilt(g, opt);
  const L = o.len || 1.05, main = slBlade(rgb, L, crystal); main.position.y = 0.26; g.add(main); g.userData.blades.push(main);
  if (SABERLAB.mode === 'staff') { const rear = slBlade(rgb, L * 0.92, crystal); rear.rotation.z = Math.PI; rear.position.y = -0.15; g.add(rear); g.userData.blades.push(rear); }
  g.userData.crystal = crystal; g.userData.rgb = rgb;
  finishWeapon(g, new THREE.Vector3(0, 0.26 + L, 0), new THREE.Vector3(0, 0.3, 0)); for (const b of g.userData.blades) b.traverse((x) => { if (x.isMesh) x.castShadow = false; });
  return g;
};
WEAPONS.push({ id: 'tvieggr', name: 'Tvíeggr', kind: 'katana', plasma: true, price: 0, blurb: "The Two-Edged: a chrome sentinel hilt with a twin crystal chamber, violet and crimson, light and dark in one blade. Forge it your way in the Saber Lab (O): hilt, crystal, emitter, core, pommel, single, staff or two at once.", trail: [1.3, 0.5, 2.2], stats: { spd: 1.16, dmg: 1.15, reach: 0.28, arc: 1.15 }, make: () => makePlasmaBlade({ rgb: [1.5, 0.6, 2.5], len: 1.08 }) });
GEAR.owned.add('weapon:tvieggr');
for (const w of WEAPONS) if (w.plasma) { const mk = w.make; w.make = () => { SL_CUR = w; try { return mk(); } finally { SL_CUR = null; } }; }
// the forged saber's trail follows its crystal
function slTrail() { const w = WEAPONS.find((x) => x.id === 'tvieggr'); const c = SL_CRYSTALS[SABERLAB.crystal]; w.trail = slHexRGB(c.color, SABERLAB.crystal === 'white' ? 1.4 : 1.9); }
slTrail();

// ---------------------------------------------------------------- two sabers: the second rides the off hand
function slOffhand() {
  const J = player.ch && player.ch.J, w = slWeapon(), want = !!(w && SABERLAB.mode === 'dual' && J);
  if (SABERLAB.offhand && (!want || SABERLAB.offhand.userData.wid !== w.id || SABERLAB.offhand.userData.cfg !== slCfgKey())) { const m = SABERLAB.offhand; if (m.parent) m.parent.remove(m); SABERLAB.offhand = null; }
  if (!want) { if (COMBAT.seax) COMBAT.seax.visible = true; return; }
  if (!SABERLAB.offhand) { SL_CUR = w; try { SABERLAB.offhand = w.make(); } finally { SL_CUR = null; } SABERLAB.offhand.userData.wid = w.id; SABERLAB.offhand.userData.cfg = slCfgKey(); }
  const m = SABERLAB.offhand; if (COMBAT.seax) COMBAT.seax.visible = false;
  if (COMBAT.drawn) { if (m.parent !== J.faL) J.faL.add(m); m.position.set(0, -(HERO_MODEL.ready ? HERO_MODEL.grip : 0.275), 0.03); m.rotation.set(Math.PI / 2, 0, 0); }
  else { if (m.parent !== J.hips) J.hips.add(m); m.position.set(-0.2, 0, 0.05); m.rotation.set(0.2, 0, Math.PI + 0.25); }
}
const slCfgKey = () => [SABERLAB.crystal, SABERLAB.hilt, SABERLAB.mode, SABERLAB.finish].join('|');
const _sheatheSL = sheathe;
sheathe = function (on) { _sheatheSL(on); try { slOffhand(); } catch (e) { /* hero not ready */ } };

// ---------------------------------------------------------------- the sound engine (the lab's SaberAudio and its recordings)
// The lab plays recorded saber clips, not a synth: the user-supplied Saberwave / "Lost & Found" sound-font demo excerpts
// (vendor/saber-audio, lossless FLAC of the lab's WAVs, credits in source.json). They ship as one base64 pack, inline in
// the standalone page and as saberpack.txt beside the artifact. Bank logic, rates, gains, echoes and the ignition hum
// sweep follow the lab's saber-audio.mjs line for line. If the pack can't load, the old synthesised bank stands in.
const SL_PACK = /*__SABERPACK__*/ '';
// Unicorn (the default) is cut from Saberwave FX's "Unicorn" sound-font sneak-peek reel the user picked: it carries
// three swings, its own clash and its own power-off, which the lab's banks borrow from the base set
const SL_REC_BANKS = ['unicorn', 'lost', 'bright', 'red', 'generator', 'dusk', 'afterglow', 'tierfon'];
const SL_BANK_EXTRA = { unicorn: ['swing3', 'clash', 'retract'] };
const SL_SAMPLES = ['ignite', 'hum', 'swing-1-aggressive', 'swing-2-aggressive', 'swing-3-aggressive', 'clash', 'retract', 'training-blaster', ...SL_REC_BANKS.flatMap((b) => ['ignite', 'hum', 'swing1', 'swing2', 'block', ...(SL_BANK_EXTRA[b] || [])].map((k) => b + '-' + k))];
const SL_BANK_P = { orig: { f0: 84, det: 1.018, sub: 0.55, drive: 3.2, cut: 900, crack: 0.15, air: 0.12, swing: 1.0 } }; // the synth fallback's voice
function slAutoBank() {
  if (SABERLAB.bank !== 'auto') return SABERLAB.bank; const w = slWeapon();
  if (w && w.id === 'tvieggr') return ['orig', 'red', 'generator', 'red'][SABERLAB.hilt | 0] || 'orig'; // the lab's own hilt → bank picks
  return { inferno: 'red', tempest: 'bright', aegis: 'afterglow', revenant: 'orig', obsidian: 'dusk', white: 'tierfon' }[slCrystalOf(w)] || 'orig';
}
async function slLoadSamples(ctx) {
  let src = SL_PACK; if (!src) throw new Error('no saber sound pack in this build');
  if (src.startsWith('url:')) { const r = await fetch(new URL(src.slice(4), document.baseURI)); if (!r.ok) throw new Error('saberpack ' + r.status); src = await r.text(); }
  const pack = JSON.parse(src), out = {};
  await Promise.all(SL_SAMPLES.map(async (name) => { if (!pack[name]) throw new Error('missing ' + name); const bytes = Uint8Array.from(atob(pack[name]), (ch) => ch.charCodeAt(0)); out[name] = await ctx.decodeAudioData(bytes.buffer); }));
  return out;
}
// render a buffer offline from a node graph
async function slRender(sr, dur, build) {
  const oc = new OfflineAudioContext(1, Math.ceil(sr * dur), sr); build(oc, oc.destination, dur); return oc.startRendering();
}
function slNoise(oc, dur, seed = 1) { const b = oc.createBuffer(1, Math.ceil(oc.sampleRate * dur), oc.sampleRate), d = b.getChannelData(0); let s = seed * 9301 + 49297; for (let i = 0; i < d.length; i++) { s = (s * 9301 + 49297) % 233280; d[i] = s / 116640 - 1; } const n = oc.createBufferSource(); n.buffer = b; return n; }
function slShaper(oc, drive) { const ws = oc.createWaveShaper(), c = new Float32Array(1025); for (let i = 0; i < c.length; i++) { const x = i / 512 - 1; c[i] = Math.tanh(x * drive) / Math.tanh(drive); } ws.curve = c; return ws; }
function slHumVoice(oc, out, P, t0, dur, fMul = 1) { // the bank's hum: detuned saws, a sub, drive, a lowpass and air
  const lp = oc.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = P.cut; lp.Q.value = 2.2; const sh = slShaper(oc, P.drive), g = oc.createGain(); g.gain.value = 0.32;
  const oscs = [['sawtooth', P.f0], ['sawtooth', P.f0 * P.det], ['sine', P.f0 / 2]].map(([type, f], i) => { const o = oc.createOscillator(); o.type = type; o.frequency.value = Math.round(f * fMul); const og = oc.createGain(); og.gain.value = i === 2 ? P.sub : 0.5; o.connect(og); og.connect(lp); o.start(t0); o.stop(t0 + dur); return o; });
  lp.connect(sh); sh.connect(g); g.connect(out);
  if (P.air) { const n = slNoise(oc, dur, 3), bp = oc.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 0.8; const ng = oc.createGain(); ng.gain.value = P.air * 0.25; n.connect(bp); bp.connect(ng); ng.connect(out); n.start(t0); }
  if (P.pulse) { const l = oc.createOscillator(); l.frequency.value = P.pulse; const lg = oc.createGain(); lg.gain.value = 0.12; l.connect(lg); lg.connect(g.gain); l.start(t0); l.stop(t0 + dur); }
  if (P.crack) { const cb = oc.createBuffer(1, Math.ceil(oc.sampleRate * dur), oc.sampleRate), d = cb.getChannelData(0); for (let k = 0; k < dur * 26 * P.crack; k++) { const at0 = Math.floor(Math.random() * (d.length - 400)); for (let j = 0; j < 300; j++) d[at0 + j] += (Math.random() * 2 - 1) * Math.exp(-j / 50) * 0.7; } const cs = oc.createBufferSource(); cs.buffer = cb; const hp = oc.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800; const cg = oc.createGain(); cg.gain.value = 0.22; cs.connect(hp); hp.connect(cg); cg.connect(out); cs.start(t0); }
  return { oscs, lp, g };
}
async function slSynthBank(sr, name) {
  const P = SL_BANK_P[name] || SL_BANK_P.orig, B = {};
  // hum: rendered long, then the tail crossfaded into the head so it loops without a seam
  const hum = await slRender(sr, 1.35, (oc, out) => { slHumVoice(oc, out, P, 0, 1.35); });
  { const N = Math.floor(sr * 1.15), X = Math.floor(sr * 0.2), src = hum.getChannelData(0), b = new AudioBuffer({ length: N, sampleRate: sr, numberOfChannels: 1 }), d = b.getChannelData(0); for (let i = 0; i < N; i++) d[i] = src[i]; for (let i = 0; i < X; i++) { const k = i / X; d[i] = src[i] * k + src[N + i] * (1 - k); } B.hum = b; }
  B.ignite = await slRender(sr, 1.15, (oc, out, dur) => {
    const v = slHumVoice(oc, out, P, 0, dur); for (const o of v.oscs) { const f = o.frequency.value; o.frequency.setValueAtTime(f * 0.3, 0); o.frequency.exponentialRampToValueAtTime(f * 1.25, 0.22); o.frequency.exponentialRampToValueAtTime(f, 0.6); }
    v.lp.frequency.setValueAtTime(200, 0); v.lp.frequency.exponentialRampToValueAtTime(P.cut * 3.5, 0.18); v.lp.frequency.exponentialRampToValueAtTime(P.cut, 0.9);
    v.g.gain.setValueAtTime(0, 0); v.g.gain.linearRampToValueAtTime(0.5, 0.04); v.g.gain.linearRampToValueAtTime(0.3, 1.1);
    const n = slNoise(oc, dur, 7), bp = oc.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(600, 0); bp.frequency.exponentialRampToValueAtTime(4200, 0.25); const ng = oc.createGain(); ng.gain.setValueAtTime(0.0001, 0); ng.gain.linearRampToValueAtTime(0.55, 0.03); ng.gain.exponentialRampToValueAtTime(0.001, 0.55); n.connect(bp); bp.connect(ng); ng.connect(out); n.start(0);
    const z = oc.createOscillator(); z.type = 'square'; z.frequency.setValueAtTime(60, 0); z.frequency.exponentialRampToValueAtTime(900, 0.16); const zg = oc.createGain(); zg.gain.setValueAtTime(0.18, 0); zg.gain.exponentialRampToValueAtTime(0.001, 0.2); z.connect(zg); zg.connect(out); z.start(0); z.stop(0.25);
  });
  B.retract = await slRender(sr, 0.85, (oc, out, dur) => {
    const v = slHumVoice(oc, out, P, 0, dur); for (const o of v.oscs) { const f = o.frequency.value; o.frequency.setValueAtTime(f * 1.1, 0); o.frequency.exponentialRampToValueAtTime(f * 0.22, dur); }
    v.lp.frequency.setValueAtTime(P.cut * 2.5, 0); v.lp.frequency.exponentialRampToValueAtTime(90, dur); v.g.gain.setValueAtTime(0.45, 0); v.g.gain.exponentialRampToValueAtTime(0.001, dur);
    const n = slNoise(oc, dur, 11), bp = oc.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(3000, 0); bp.frequency.exponentialRampToValueAtTime(300, 0.5); const ng = oc.createGain(); ng.gain.setValueAtTime(0.3, 0); ng.gain.exponentialRampToValueAtTime(0.001, 0.5); n.connect(bp); bp.connect(ng); ng.connect(out); n.start(0);
  });
  for (let k = 0; k < 3; k++) B['swing' + k] = await slRender(sr, 0.85, (oc, out, dur) => { // a pass of the blade: the hum bends and opens, a whoosh rides on top
    const pk = 0.28 + k * 0.05, up = (1.45 + k * 0.18) * P.swing, v = slHumVoice(oc, out, P, 0, dur);
    for (const o of v.oscs) { const f = o.frequency.value; o.frequency.setValueAtTime(f * 0.92, 0); o.frequency.exponentialRampToValueAtTime(f * up, pk); o.frequency.exponentialRampToValueAtTime(f * 0.86, dur); }
    v.lp.frequency.setValueAtTime(P.cut * 0.7, 0); v.lp.frequency.exponentialRampToValueAtTime(P.cut * 4.5, pk); v.lp.frequency.exponentialRampToValueAtTime(P.cut * 0.6, dur);
    v.g.gain.setValueAtTime(0.0001, 0); v.g.gain.exponentialRampToValueAtTime(0.65, pk); v.g.gain.exponentialRampToValueAtTime(0.001, dur);
    const n = slNoise(oc, dur, 13 + k), bp = oc.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4; bp.frequency.setValueAtTime(380, 0); bp.frequency.exponentialRampToValueAtTime(2600 + k * 500, pk); bp.frequency.exponentialRampToValueAtTime(420, dur);
    const ng = oc.createGain(); ng.gain.setValueAtTime(0.0001, 0); ng.gain.exponentialRampToValueAtTime(0.5, pk); ng.gain.exponentialRampToValueAtTime(0.001, dur); n.connect(bp); bp.connect(ng); ng.connect(out); n.start(0);
  });
  const clash = (dur, bright, seed) => slRender(sr, dur, (oc, out) => { // the bite of blade on blade: a crack, a metallic ring and a thump
    const n = slNoise(oc, dur, seed), hp = oc.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800 * bright; const ng = oc.createGain(); ng.gain.setValueAtTime(0.9, 0); ng.gain.exponentialRampToValueAtTime(0.001, 0.28); n.connect(hp); hp.connect(ng); ng.connect(out); n.start(0);
    for (const [f, a] of [[1180, 0.22], [1730, 0.16], [2410, 0.12], [3150, 0.08]]) { const o = oc.createOscillator(); o.type = 'sine'; o.frequency.value = f * bright; const g = oc.createGain(); g.gain.setValueAtTime(a, 0); g.gain.exponentialRampToValueAtTime(0.0005, dur * 0.8); o.connect(g); g.connect(out); o.start(0); o.stop(dur); }
    const o = oc.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(P.f0 * 1.6, 0); o.frequency.exponentialRampToValueAtTime(P.f0 * 0.5, 0.3); const sh = slShaper(oc, P.drive + 1), g = oc.createGain(); g.gain.setValueAtTime(0.5, 0); g.gain.exponentialRampToValueAtTime(0.001, 0.35); o.connect(sh); sh.connect(g); g.connect(out); o.start(0); o.stop(0.4);
  });
  B.clash = await clash(0.65, 1, 21); B.block = await clash(0.45, 1.25, 23);
  B.blaster = await slRender(sr, 0.4, (oc, out) => { const o = oc.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(1700, 0); o.frequency.exponentialRampToValueAtTime(200, 0.28); const lp = oc.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3000; const g = oc.createGain(); g.gain.setValueAtTime(0.35, 0); g.gain.exponentialRampToValueAtTime(0.001, 0.34); o.connect(lp); lp.connect(g); g.connect(out); o.start(0); o.stop(0.4); });
  return B;
}
async function slSynthFallback(sr) { const B = await slSynthBank(sr, 'orig'); return { ignite: B.ignite, hum: B.hum, retract: B.retract, 'swing-1-aggressive': B.swing0, 'swing-2-aggressive': B.swing1, 'swing-3-aggressive': B.swing2, clash: B.clash, 'training-blaster': B.blaster }; }
class SLAudio {
  constructor() { this.ctx = null; this.buffers = {}; this.loading = null; this.recorded = false; this.bank = 'orig'; this.voices = []; this.powerVoices = []; this.swingIndex = 0; this.igniteAt = -10; this.igniteDuration = 1; this.humSource = null; }
  build() {
    const c = (this.ctx = AUD.ctx); this.out = c.createGain(); this.out.gain.value = 0.5;
    const limit = c.createDynamicsCompressor(); limit.threshold.value = -12; limit.knee.value = 10; limit.ratio.value = 6; limit.attack.value = 0.003; limit.release.value = 0.16; this.out.connect(limit);
    const ceiling = c.createWaveShaper(), curve = new Float32Array(4097); for (let i = 0; i < curve.length; i++) { const x = i * 2 / (curve.length - 1) - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a <= 0.75 ? a : 0.75 + 0.23 * Math.tanh((a - 0.75) / 0.23)); } ceiling.curve = curve; ceiling.oversample = '2x';
    limit.connect(ceiling); ceiling.connect(AUD.master);
    this.hum = c.createGain(); this.hum.gain.value = 0; this.humFilter = c.createBiquadFilter(); this.humFilter.type = 'lowpass'; this.humFilter.frequency.value = 18000; this.hum.connect(this.humFilter); this.humFilter.connect(this.out);
    this.loading = slLoadSamples(c).then((b) => { this.recorded = true; return b; }).catch((e) => { console.warn('saber recordings unavailable, synthesising', e && e.message); return slSynthFallback(c.sampleRate); })
      .then((b) => { this.buffers = b; this.startHum(); return b; });
  }
  ready() { if (!AUD.ctx) return false; if (!this.ctx) this.build(); const name = slAutoBank(); if (name !== this.bank) this.setBank(name); return !!this.buffers.hum; }
  setBank(bank) { this.bank = SL_REC_BANKS.includes(bank) ? bank : 'orig'; if (this.buffers.hum) this.startHum(); }
  humBuffer() { return this.buffers[this.bank + '-hum'] || this.buffers.hum; }
  startHum() { if (this.humSource) { try { this.humSource.stop(); } catch (e) { /* stopped */ } this.humSource.disconnect(); } const s = (this.humSource = this.ctx.createBufferSource()); s.buffer = this.humBuffer(); s.loop = true; s.connect(this.hum); s.start(); }
  profile() { const w = slWeapon(); return { hilt: w && w.id === 'tvieggr' ? SABERLAB.hilt | 0 : 0, crystal: SL_CRYSTALS[slCrystalOf(w)].pitch, emitter: SABERLAB.emitter | 0, core: SABERLAB.core | 0, pommel: SABERLAB.pommel | 0 }; }
  rate() { const p = this.profile(); return Math.max(0.65, Math.min(1.5, (p.crystal / 0.9) * (1 + p.hilt * 0.025) * (p.core === 2 ? 0.88 : p.core === 1 ? 1.08 : 1))); }
  update(speed, ignited) {
    if (!this.ready()) return; const t = this.ctx.currentTime, p = this.profile();
    const u = Math.max(0, Math.min(1, (t - this.igniteAt) / this.igniteDuration)), duck = 0.12 + 0.43 * u * u * (3 - 2 * u);
    this.hum.gain.setTargetAtTime(ignited ? duck : 0, t, 0.09);
    if (this.humSource) this.humSource.playbackRate.setTargetAtTime(this.rate(), t, 0.12);
    this.humFilter.frequency.setTargetAtTime(p.core === 2 ? 2800 : 18000, t, 0.1);
  }
  // which recording a cue plays, exactly as the lab picks it (the game's own 'hit' borrows the clash)
  sampleFor(kind) {
    let name = kind; if (kind === 'swing') name = 'swing-' + (1 + (this.swingIndex++ % 3)) + '-aggressive';
    const own = this.buffers[this.bank + '-swing3'] ? 3 : 2; // Unicorn cycles three swings, the lab's banks two
    if (this.bank !== 'orig' && kind === 'swing') name = this.bank + '-swing' + (1 + ((this.swingIndex - 1) % own));
    if (['clash', 'saber-block', 'blaster-block', 'lightning', 'hit'].includes(kind)) name = this.bank === 'orig' ? 'clash' : this.bank + '-block';
    if (['clash', 'lightning', 'hit'].includes(kind) && this.buffers[this.bank + '-clash']) name = this.bank + '-clash';
    if (kind === 'blaster') name = 'training-blaster';
    return this.buffers[name] || this.buffers[{ swing: 'swing-1-aggressive', blaster: 'training-blaster' }[kind] || 'clash'];
  }
  event(kind, intensity = 1) {
    if (!this.ready()) return; if (kind === 'ignite' || kind === 'retract') { this.powerSound(kind); return; }
    const c = this.ctx, t = c.currentTime, p = this.profile(), buffer = this.sampleFor(kind);
    if (!buffer) return;
    while (this.voices.length >= 6) { const oldest = this.voices.shift(); try { oldest.stop(); } catch (e) { /* stopped */ } }
    const source = c.createBufferSource(), gain = c.createGain(), filter = c.createBiquadFilter(); source.buffer = buffer;
    let rate = this.rate() * (kind === 'swing' ? (p.emitter === 1 ? 1.08 : p.emitter === 2 ? 0.78 : 0.9) : 1); if (kind === 'lightning') rate *= 1.28; if (kind === 'blaster-block') rate *= 1.22; if (kind === 'saber-block') rate *= 0.83; if (kind === 'hit') rate *= 0.7;
    source.playbackRate.value = rate; filter.type = 'lowpass'; filter.frequency.value = p.emitter === 2 && kind === 'swing' ? 4200 : 18000;
    gain.gain.value = kind === 'swing' ? 1.0 + clamp(intensity, 0, 1) * 0.5 : ['clash', 'saber-block', 'blaster-block'].includes(kind) ? 1.1 : kind === 'hit' ? 0.7 : 0.85;
    source.connect(filter); filter.connect(gain); gain.connect(this.out);
    let delay, echo; if (p.pommel > 0 || kind === 'swing') { delay = c.createDelay(0.5); echo = c.createGain(); delay.delayTime.value = p.pommel === 0 ? 0.105 : p.pommel === 1 ? 0.085 : 0.17; echo.gain.value = p.pommel === 0 ? 0.12 : p.pommel === 1 ? 0.16 : 0.24; gain.connect(delay); delay.connect(echo); echo.connect(this.out); }
    this.voices.push(source); source.start(); source.onended = () => { this.voices = this.voices.filter((v) => v !== source); source.disconnect(); filter.disconnect(); setTimeout(() => { gain.disconnect(); if (delay) delay.disconnect(); if (echo) echo.disconnect(); }, 550); };
  }
  powerSound(kind) {
    const c = this.ctx, t = c.currentTime, ignite = kind === 'ignite';
    for (const v of this.powerVoices) { v.gain.gain.cancelScheduledValues(t); v.gain.gain.setTargetAtTime(0, t, 0.018); try { v.source.stop(t + 0.09); } catch (e) { /* stopped */ } }
    this.powerVoices = []; const buffer = this.buffers[this.bank !== 'orig' ? this.bank + '-' + kind : kind] || this.buffers[kind]; // the lab's banks have no power-off of their own: base retract if (!buffer) return;
    const rate = this.rate() * (ignite ? 0.96 : 1.02), duration = buffer.duration / rate;
    if (ignite) { this.igniteAt = t; this.igniteDuration = duration; } else this.hum.gain.setTargetAtTime(0, t, 0.12);
    const play = (buf, level, lowpass, layer = false) => {
      const source = c.createBufferSource(), gain = c.createGain(), filter = c.createBiquadFilter(); source.buffer = buf; filter.type = 'lowpass'; filter.Q.value = 0.5; filter.frequency.value = lowpass;
      let length = duration;
      if (layer) { source.loop = true; length = ignite ? Math.min(1.15, duration) : Math.min(0.7, duration); source.playbackRate.setValueAtTime(this.rate() * (ignite ? 0.58 : 1), t); source.playbackRate.exponentialRampToValueAtTime(this.rate() * (ignite ? 1.05 : 0.42), t + length); filter.frequency.setValueAtTime(ignite ? 160 : 1000, t); filter.frequency.exponentialRampToValueAtTime(ignite ? 1300 : 100, t + length); } else source.playbackRate.value = rate;
      gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(level, t + (ignite ? (layer ? 0.15 : 0.035) : 0.025)); gain.gain.linearRampToValueAtTime(level * (ignite ? 0.8 : 0.7), t + length * 0.48); gain.gain.linearRampToValueAtTime(0, t + length);
      source.connect(filter); filter.connect(gain); gain.connect(this.out);
      const delay = c.createDelay(0.3), echo = c.createGain(); delay.delayTime.value = ignite ? 0.085 : 0.065; echo.gain.value = ignite ? 0.14 : 0.07; gain.connect(delay); delay.connect(echo); echo.connect(this.out);
      const voice = { source, gain }; this.powerVoices.push(voice); source.start(t); source.stop(t + length + 0.01); source.onended = () => { this.powerVoices = this.powerVoices.filter((v) => v !== voice); source.disconnect(); filter.disconnect(); setTimeout(() => { gain.disconnect(); delay.disconnect(); echo.disconnect(); }, 300); };
    };
    play(buffer, ignite ? 1.4 : 0.95, ignite ? 11000 : 6500); play(this.humBuffer(), ignite ? 0.8 : 0.38, 1200, true);
  }
}
const slAudio = new SLAudio();
// the lab replaces the old plasma synth: the game's saber cues now go through the engine
const _sfxSL = sfx;
sfx = function (name) {
  const w = slWeapon(), lab = w && COMBAT.drawn && AUD.ctx && slAudio.ready();
  if (lab) {
    if (name === 'saberOn' || name === 'saberOff') return; // ignition is played by the blade itself
    if (name === 'saberSwing') return slAudio.event('swing', 0.8);
    if (name === 'saberHit') return slAudio.event('hit');
    if (name === 'block') return slAudio.event('saber-block');
    if (name === 'deflect') { _sfxSL(name); return slAudio.event('clash'); }
    if (name === 'guardBreak') { _sfxSL(name); return slAudio.event('clash'); }
  }
  return _sfxSL(name);
};
updateSaber = function (dt) { slUpdate(dt); };

// ---------------------------------------------------------------- crystals at work
const _onStrikeHitSL = onStrikeHit;
onStrikeHit = function (e, w, key, dmg) {
  _onStrikeHitSL(e, w, key, dmg);
  if (!w || !w.plasma || e.dead || !e.active) return; const c = slCrystalOf(w), C = SL_CRYSTALS[c];
  const bonus = Math.round(dmg * Math.max(0, C.damage / 18 - 1) * 0.6); if (bonus > 0) e.hurt(bonus, 0, 0, 0, false, false);
  if (c === 'inferno') e.burn = Math.max(e.burn || 0, 4);
  if (c === 'white') { e.posture = Math.min(e.maxPosture, (e.posture || 0) + e.maxPosture * 0.12); if (e.posture >= e.maxPosture && e.breakGuard) e.breakGuard(); }
  if (SABERLAB.mode === 'staff' && rand() < 0.5 && typeof phantomArm === 'function') phantomArm(e, dmg * 0.5, slWeaponRGB());
  if (SABERLAB.mode === 'dual' && rand() < 0.6) { const off = Math.round(dmg * 0.4); e.hurt(off, 0, 0, 0.3, false, false); sparks(_slA.set(e.pos.x, (e.visY ?? e.pos.y) + e.T.height * 0.6, e.pos.z), 10, slWeaponRGB()); }
};
const slWeaponRGB = () => (COMBAT.sword && COMBAT.sword.userData.rgb) || [1.5, 0.5, 2.3];
function slBolt(from, e, dmg) { // a crystal's lightning thrown back along the blade
  const to = _slB.set(e.pos.x, (e.visY ?? e.pos.y) + e.T.height * 0.6, e.pos.z).clone(); let a = from.clone();
  for (let i = 1; i <= 5; i++) { const b = from.clone().lerp(to, i / 5); if (i < 5) b.add(_slA.set(rr(-0.4, 0.4), rr(-0.4, 0.4), rr(-0.4, 0.4))); spawnStreak(a, b, [1.2, 1.6, 2.8], 0.06, 0.18); a = b; }
  sparks(to, 18, [1.2, 1.6, 2.8]); e.hurt(dmg, 0, 0, 0.6, false, false); slAudio.event('lightning');
}
const _deflectSL = deflect;
deflect = function (e) {
  const r = _deflectSL(e); const w = slWeapon(); if (!w || !COMBAT.drawn) return r;
  const c = slCrystalOf(w), mid = player.pos.clone().lerp(e.pos, 0.5).add(_slA.set(0, 1.45, 0)); SABERLAB.blocks++;
  sparks(mid, 26, slWeaponRGB());
  if (c === 'revenant' && !e.dead) { e.hurt(8, 0, 0, 0.4, false, false); floatText(mid.clone(), 'Resonance', 'crit'); }
  if (c === 'tempest' && !e.dead) slBolt(mid, e, 24);
  if (c === 'aegis') { COMBAT.hp = Math.min(COMBAT.maxHp, COMBAT.hp + 12); floatText(player.pos.clone().add(_slA.set(0, 2.2, 0)), '+12', 'xp'); }
  return r;
};
// guard stamina follows the crystal's shield cost
const _heroHurtSL = heroHurt;
heroHurt = function (dmg, fx, fz) {
  const w = slWeapon(), guard = w && COMBAT.drawn && COMBAT.block, st = COMBAT.st;
  _heroHurtSL(dmg, fx, fz);
  if (guard && COMBAT.st < st) { const k = SL_CRYSTALS[slCrystalOf(w)].shieldCost / 25; COMBAT.st = Math.max(0, st - (st - COMBAT.st) * k); sparks(player.pos.clone().add(_slA.set(Math.sin(player.yaw) * 0.5, 1.4, Math.cos(player.yaw) * 0.5)), 12, slWeaponRGB()); }
};

// ---------------------------------------------------------------- blaster deflection
// block with a plasma blade drawn and gunfire meets the blade: a timed block sends it back into the shooter
function slFacing(x, z) { return Math.abs(angDiff(player.yaw, Math.atan2(x - player.pos.x, z - player.pos.z))) < 1.5; }
function slShooterNear(from) { let best = null, bd = 3.5; for (const e of ENEMIES) { if (e.dead || !e.active) continue; const d = Math.hypot(e.pos.x - from.x, e.pos.z - from.z); if (d < bd) { bd = d; best = e; } } return best; }
function slTryDeflectShot(from, dmg, rgb) {
  const w = slWeapon(); if (!w || !COMBAT.drawn || !COMBAT.block || COMBAT.dead || (typeof VEH !== 'undefined' && VEH.drive) || !slFacing(from.x, from.z)) return false;
  const tip = COMBAT.sword && COMBAT.sword.userData.tip ? COMBAT.sword.localToWorld(_slA.copy(COMBAT.sword.userData.tip).multiplyScalar(0.6)).clone() : player.pos.clone().add(_slA.set(0, 1.3, 0));
  spawnStreak(from, tip, rgbCol(rgb, 1.2), 0.07, 0.05); sparks(tip, 14, slWeaponRGB()); slAudio.event('blaster-block');
  const timed = COMBAT.now - COMBAT.parryT < 0.5, cost = SL_CRYSTALS[slCrystalOf(w)].shieldCost * 0.25; COMBAT.st = Math.max(0, COMBAT.st - (timed ? cost * 0.3 : cost)); COMBAT.lastSt = COMBAT.now;
  const back = slShooterNear(from), aim = back ? _slB.set(back.pos.x, (back.visY ?? back.pos.y) + back.T.height * 0.6, back.pos.z).clone() : from.clone().add(_slB.set(rr(-2, 2), rr(-1, 1), rr(-2, 2)));
  if (timed || rand() < 0.45) { spawnStreak(tip, aim, rgbCol(rgb, 1.4), 0.08, 0.06); if (back) { back.hurt(Math.max(12, dmg * 2), 0, 0, 0.5, false, false); floatText(aim.clone(), 'Reflected', 'crit'); } }
  else spawnStreak(tip, tip.clone().add(_slB.set(rr(-6, 6), rr(2, 6), rr(-6, 6))), rgbCol(rgb, 1), 0.06, 0.05);
  SABERLAB.blocks++; if (typeof phChi === 'function') phChi(4); return true;
}
if (typeof lawShot === 'function') { const _lawShotSL = lawShot; lawShot = function (from, dmg, acc, rgb = [2.4, 1.7, 0.6]) { if (slTryDeflectShot(from, dmg, rgb)) return; return _lawShotSL(from, dmg, acc, rgb); }; }

// ---------------------------------------------------------------- deflection training: a seeker orb fires bolts for 45 seconds
function startSaberTraining() {
  if (SABERLAB.train) return stopSaberTraining(true);
  if (!slWeapon()) { const w = WEAPONS.find((x) => x.id === 'tvieggr'); GEAR.owned.add('weapon:tvieggr'); setGear('weapon', w.id, true); }
  if (!COMBAT.drawn) sheathe(false);
  const orb = new THREE.Group(), body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 12), gmat(0x2a2c32, { r: 0.3 })), eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), glowMat([2.6, 0.4, 0.3]));
  eye.position.z = 0.2; orb.add(body); orb.add(eye); for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.012, 6, 24), gmat(0x8a8e94, { r: 0.2 })); r.rotation.set(i * 1.1, i * 0.7, 0); orb.add(r); } scene.add(orb);
  SABERLAB.train = { orb, eye, t: 0, turn: -1, blocks: 0, hits: 0, hp: 60 }; closeSaberLab(); toast('Deflection drill: the seeker fires every few seconds. Hold block (right mouse / Q) facing it to send the bolts back. 45 seconds.');
}
function stopSaberTraining(early) {
  const T = SABERLAB.train; if (!T) return; scene.remove(T.orb); T.orb.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); SABERLAB.train = null;
  toast(early ? 'Drill stopped.' : `Drill over: ${T.blocks} bolts deflected, ${T.hits} taken${T.hp <= 0 ? ', and the seeker is scrap.' : '.'}`);
}
function updateTraining(dt) {
  const T = SABERLAB.train; if (!T) return; T.t += dt; const ph = (T.t % 2.8) / 2.8, turn = Math.floor(T.t / 2.8);
  const a = T.t * 0.6, p = player.pos; T.orb.position.set(p.x + Math.sin(player.yaw + Math.sin(a) * 0.9) * 4.2, p.y + 1.8 + Math.sin(T.t * 2.1) * 0.25, p.z + Math.cos(player.yaw + Math.sin(a) * 0.9) * 4.2);
  T.orb.lookAt(p.x, p.y + 1.3, p.z); T.orb.rotation.z += dt; const warn = ph > 0.28 && ph < 0.5; T.eye.material.color.setRGB(warn ? 2.8 : 1.2, warn ? 1.4 : 0.2, 0.2);
  if (ph >= 0.5 && T.turn !== turn) {
    T.turn = turn; const from = T.orb.position.clone(); slAudio.event('blaster');
    if (COMBAT.drawn && COMBAT.block && slFacing(from.x, from.z)) {
      const tip = player.pos.clone().add(_slA.set(Math.sin(player.yaw) * 0.6, 1.4, Math.cos(player.yaw) * 0.6)); spawnStreak(from, tip, [2.6, 0.5, 0.4], 0.07, 0.06); sparks(tip, 16, slWeaponRGB()); slAudio.event('blaster-block');
      T.blocks++; if (COMBAT.now - COMBAT.parryT < 0.6) { spawnStreak(tip, from, [2.6, 0.5, 0.4], 0.07, 0.06); T.hp -= 12; sparks(from, 20, [2.6, 0.8, 0.4]); floatText(from.clone(), 'Reflected', 'crit'); }
    } else { spawnStreak(from, player.pos.clone().add(_slA.set(0, 1.2, 0)), [2.6, 0.5, 0.4], 0.07, 0.06); T.hits++; COMBAT.hp = Math.max(1, COMBAT.hp - 6); shake(0.12); floatText(player.pos.clone().add(_slA.set(0, 2, 0)), 'Hit', 'hurt'); }
  }
  if (T.t >= 45 || T.hp <= 0) stopSaberTraining(false);
}

// ---------------------------------------------------------------- motion control (phones) and hand control (webcam)
async function slMotionToggle() {
  if (SABERLAB.motion) { removeEventListener('devicemotion', slOnMotion); SABERLAB.motion = false; return 'Motion control off.'; }
  if (!window.isSecureContext) return 'Motion control needs HTTPS.'; const api = window.DeviceMotionEvent; if (!api) return 'This device has no motion sensors.';
  try { if (typeof api.requestPermission === 'function' && (await api.requestPermission()) !== 'granted') return 'Motion permission denied.'; } catch (e) { return 'Motion permission error: ' + (e.name || 'request error'); }
  addEventListener('devicemotion', slOnMotion); SABERLAB.motion = true; SABERLAB.motionAt = 0; return 'Motion control on: swing the phone to swing the blade.';
}
function slOnMotion(ev) { // the lab's readMotion: rotation speed in degrees a second
  const r = ev.rotationRate; if (!r) return; const n = (v) => (Number.isFinite(v) ? v : 0), speed = Math.min(1200, Math.hypot(n(r.alpha), n(r.beta), n(r.gamma)));
  SABERLAB.motionSpd = speed; const now = performance.now();
  if (speed > 360 && now - (SABERLAB.motionAt || 0) > 380 && UI_STATE.started && !SABERLAB.open) { SABERLAB.motionAt = now; attack(speed > 720 ? 'heavy' : 'light'); slAudio.event('swing', clamp((speed - 360) / 600, 0, 1)); }
}
async function slHandToggle(status) {
  if (SABERLAB.hand) { slHandStop(); return 'Hand control off.'; }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return 'No camera available here. Open the game directly in Safari or Chrome over HTTPS.';
  const H = (SABERLAB.hand = { video: document.createElement('video'), model: null, last: null, pinch: false, flickAt: 0, raf: 0 });
  try {
    status('Requesting camera permission…'); const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    if (SABERLAB.hand !== H) { stream.getTracks().forEach((t) => t.stop()); return 'Hand control off.'; }
    H.stream = stream; const v = H.video; v.srcObject = stream; v.muted = true; v.playsInline = true; v.id = 'slCam'; document.body.appendChild(v); await v.play();
    status('Loading the hand-tracking model…');
    const base = 'https://cdn.jsdelivr' + '.net/npm/@mediapipe/tasks-vision' + '@0.10.14'; // split so build tools leave it alone
    const { FilesetResolver, HandLandmarker } = await import(/* @vite-ignore */ base + '/vision_bundle.mjs');
    const files = await FilesetResolver.forVisionTasks(base + '/wasm');
    H.model = await HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task', delegate: 'GPU' }, runningMode: 'VIDEO', numHands: 1 });
    if (SABERLAB.hand !== H) return 'Hand control off.';
    const loop = () => { if (SABERLAB.hand !== H) return; H.raf = requestAnimationFrame(loop); if (v.readyState < 2) return; let res = null; try { res = H.model.detectForVideo(v, performance.now()); } catch (e) { return; } slHandGesture(H, res && res.landmarks && res.landmarks[0]); };
    loop(); return 'Hand control on: pinch thumb and index to guard, flick your hand to strike.';
  } catch (e) { slHandStop(); return 'Hand control could not start: ' + ((e && e.message) || e); }
}
function slHandGesture(H, pts) { // the lab's gestureFromLandmarks: index tip position, and a pinch against palm width
  if (!pts || pts.length < 21) { if (H.pinch) { H.pinch = false; blockEnd(); } H.last = null; return; }
  const p = pts[8], th = pts[4], b = pts[5], pk = pts[17], palm = Math.hypot(b.x - pk.x, b.y - pk.y); if (palm < 0.025) return;
  const pinch = Math.hypot(p.x - th.x, p.y - th.y) / palm < 0.36, now = performance.now();
  if (pinch !== H.pinch) { H.pinch = pinch; if (pinch) blockStart(); else blockEnd(); }
  if (H.last) { const sp = Math.hypot(p.x - H.last.x, p.y - H.last.y) / Math.max(0.001, (now - H.last.t) / 1000); if (!pinch && sp > 2.2 && now - H.flickAt > 420) { H.flickAt = now; attack(sp > 4 ? 'heavy' : 'light'); } }
  H.last = { x: p.x, y: p.y, t: now };
}
function slHandStop() { const H = SABERLAB.hand; if (!H) return; SABERLAB.hand = null; cancelAnimationFrame(H.raf); if (H.stream) H.stream.getTracks().forEach((t) => t.stop()); if (H.video.parentNode) H.video.remove(); try { if (H.model) H.model.close(); } catch (e) { /* closed */ } if (H.pinch) blockEnd(); }

// ---------------------------------------------------------------- the Saber Lab panel
(function slPanel() {
  const css = document.createElement('style');
  css.textContent = '#saberLab{position:fixed;top:calc(16px + env(safe-area-inset-top));right:16px;bottom:16px;width:min(340px,calc(100vw - 32px));overflow:auto;z-index:40;padding:16px 16px 18px;border-radius:14px;background:rgba(10,8,18,.88);border:1px solid rgba(187,119,255,.35);box-shadow:0 0 40px rgba(120,60,200,.25);color:#e8e0f4;font:13px/1.4 system-ui,sans-serif;backdrop-filter:blur(8px)}#saberLab h2{margin:0 0 2px;font:600 18px Georgia,serif;letter-spacing:.06em;color:#d7b8ff}#saberLab .sub{margin:0 0 12px;color:#a99cc0;font-size:12px}#saberLab label{display:block;margin:9px 0 3px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#b9a8d8}#saberLab select{width:100%;padding:7px 8px;border-radius:8px;border:1px solid rgba(187,119,255,.3);background:#151020;color:#f0e8ff;font-size:13px}#saberLab .ab{margin:6px 0 0;padding:8px 10px;border-radius:8px;background:rgba(187,119,255,.08);font-size:12px;color:#d8cdea}#saberLab .row{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}#saberLab button{flex:1 1 45%;padding:8px 6px;border-radius:8px;border:1px solid rgba(187,119,255,.4);background:#1c1430;color:#f0e8ff;font-size:12px;cursor:pointer}#saberLab button.pri{background:linear-gradient(90deg,#5a2a9a,#9a3a7a);border-color:#c79aff}#saberLab .st{margin-top:10px;min-height:18px;font-size:12px;color:#c9b8e8}#saberLab .sw{display:flex;gap:6px;margin-top:6px}#saberLab .sw i{flex:1;height:18px;border-radius:5px;cursor:pointer;border:2px solid transparent}#saberLab .sw i.on{border-color:#fff}#slCam{position:fixed;left:16px;bottom:96px;width:160px;height:120px;object-fit:cover;transform:scaleX(-1);border-radius:10px;border:1px solid rgba(187,119,255,.5);z-index:39;opacity:.85}';
  document.head.appendChild(css);
  const el = document.createElement('div'); el.id = 'saberLab'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Saber Lab');
  const opts = (list) => (Array.isArray(list) ? list.map((n, i) => `<option value="${i}">${n}</option>`) : Object.entries(list).map(([k, n]) => `<option value="${k}">${n}</option>`)).join('');
  el.innerHTML = `<h2>✦ Saber Lab</h2><p class="sub">Forge Tvíeggr and tune every plasma blade you carry. O or Esc to close.</p>
  <label for="slHilt">Hilt</label><select id="slHilt">${opts(SL_HILTS)}</select>
  <label for="slCrystal">Crystal</label><select id="slCrystal">${Object.entries(SL_CRYSTALS).map(([k, c]) => `<option value="${k}">${c.name} · ${c.ability.toLowerCase()}</option>`).join('')}</select>
  <div class="sw" id="slSw">${Object.entries(SL_CRYSTALS).map(([k, c]) => `<i data-k="${k}" title="${c.name}" style="background:${k === 'obsidian' ? 'linear-gradient(90deg,#000 40%,' + c.color + ')' : c.color}"></i>`).join('')}</div>
  <p class="ab" id="slAb"></p>
  <label for="slMode">Blade</label><select id="slMode">${opts(SL_MODES)}</select>
  <label for="slFinish">Finish</label><select id="slFinish"><option value="chrome">Chrome</option><option value="gold">Polished gold</option></select>
  <label for="slEmitter">Emitter · swing sound</label><select id="slEmitter">${opts(SL_EMITTERS)}</select>
  <label for="slCore">Core · idle hum</label><select id="slCore">${opts(SL_CORES)}</select>
  <label for="slPommel">Pommel · echo</label><select id="slPommel">${opts(SL_POMMELS)}</select>
  <label for="slBank">Sound bank</label><select id="slBank">${opts(SL_BANKS)}</select>
  <div class="row"><button class="pri" id="slEquip">Equip Tvíeggr</button><button id="slIgnite">Ignite / retract</button><button id="slSwing">Test swing</button><button id="slClash">Test clash</button></div>
  <div class="row"><button id="slTrain">Deflection drill</button><button id="slMotion">Motion control</button><button id="slHand">Hand control</button><button id="slClose">Close</button></div>
  <p class="st" id="slSt" role="status"></p>`;
  document.body.appendChild(el);
})();
function slRefreshPanel() {
  const S = SABERLAB, set = (id, v) => { const e = $(id); if (e) e.value = String(v); };
  set('slHilt', S.hilt); set('slCrystal', S.crystal); set('slMode', S.mode); set('slFinish', S.finish); set('slEmitter', S.emitter); set('slCore', S.core); set('slPommel', S.pommel); set('slBank', S.bank);
  const w = slWeapon(), c = SL_CRYSTALS[S.crystal]; $('slAb').innerHTML = `<b>${c.ability}.</b> ${c.desc} Damage ${c.damage} · guard cost ${c.shieldCost}.` + (w && w.id !== 'tvieggr' ? `<br>You carry ${w.name} (${SL_CRYSTALS[slCrystalOf(w)].name}); hilt, crystal and finish apply to Tvíeggr, the rest to every plasma blade.` : '');
  document.querySelectorAll('#slSw i').forEach((i) => i.classList.toggle('on', i.dataset.k === S.crystal));
  $('slMotion').textContent = S.motion ? 'Motion: on' : 'Motion control'; $('slHand').textContent = S.hand ? 'Hand: on' : 'Hand control'; $('slTrain').textContent = S.train ? 'Stop drill' : 'Deflection drill';
}
function applySaberLab() {
  slSave(); slTrail(); const w = slWeapon();
  if (w) { const drawn = COMBAT.drawn; equipWeapon(w.id); if (drawn && !COMBAT.drawn) sheathe(false); if (COMBAT.drawn) { SABERLAB.ign = 0.02; if (AUD.ctx) slAudio.event('ignite'); } }
  try { slOffhand(); } catch (e) { /* hero not ready */ }
  slRefreshPanel();
}
function openSaberLab() {
  if (!UI_STATE.started || UI_STATE.forge || UI_STATE.dialog) return; SABERLAB.open = true; $('saberLab').hidden = false; if (document.pointerLockElement) document.exitPointerLock();
  if (slWeapon() && !COMBAT.drawn) sheathe(false); slRefreshPanel(); $('slSt').textContent = slWeapon() ? '' : 'Equip Tvíeggr to see your saber in hand.';
}
function closeSaberLab() { SABERLAB.open = false; const el = $('saberLab'); if (el) el.hidden = true; }
(function slWire() {
  const on = (id, f) => { const e = $(id); if (e) e.addEventListener('change', f); };
  on('slHilt', (e) => { SABERLAB.hilt = +e.target.value; applySaberLab(); }); on('slCrystal', (e) => { SABERLAB.crystal = e.target.value; applySaberLab(); });
  on('slMode', (e) => { SABERLAB.mode = e.target.value; applySaberLab(); }); on('slFinish', (e) => { SABERLAB.finish = e.target.value; applySaberLab(); });
  on('slEmitter', (e) => { SABERLAB.emitter = +e.target.value; slSave(); slAudio.event('swing', 1); }); on('slCore', (e) => { SABERLAB.core = +e.target.value; slSave(); });
  on('slPommel', (e) => { SABERLAB.pommel = +e.target.value; slSave(); slAudio.event('clash'); }); on('slBank', (e) => { SABERLAB.bank = e.target.value; slSave(); $('slSt').textContent = 'Sound bank: ' + SL_BANKS[slAutoBank()] + (slAudio.recorded ? ' · recorded' : ''); slAudio.event('swing'); });
  document.querySelectorAll('#slSw i').forEach((i) => i.addEventListener('click', () => { SABERLAB.crystal = i.dataset.k; applySaberLab(); }));
  const click = (id, f) => { const e = $(id); if (e) e.addEventListener('click', (ev) => { ev.preventDefault(); f(); }); };
  click('slEquip', () => { GEAR.owned.add('weapon:tvieggr'); setGear('weapon', 'tvieggr', true); saveLoadout(); sheathe(false); slOffhand(); slRefreshPanel(); $('slSt').textContent = 'Tvíeggr in hand.'; });
  click('slIgnite', () => { if (!slWeapon()) return; sheathe(COMBAT.drawn); });
  click('slSwing', () => slAudio.event('swing', 1)); click('slClash', () => { slAudio.event('clash'); sparks(player.pos.clone().add(_slA.set(Math.sin(player.yaw) * 0.6, 1.4, Math.cos(player.yaw) * 0.6)), 24, slWeaponRGB()); });
  click('slTrain', () => startSaberTraining());
  click('slMotion', async () => { $('slSt').textContent = await slMotionToggle(); slRefreshPanel(); });
  click('slHand', async () => { $('slSt').textContent = await slHandToggle((t) => { $('slSt').textContent = t; }); slRefreshPanel(); });
  click('slClose', closeSaberLab);
})();
// while the lab is open its keys belong to it
addEventListener('keydown', (e) => {
  if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  if (e.code === 'KeyO' && !e.repeat && UI_STATE.started && !UI_STATE.forge && !UI_STATE.dialog) { e.stopImmediatePropagation(); if (SABERLAB.open) closeSaberLab(); else openSaberLab(); return; }
  if (!SABERLAB.open) return; if (e.code === 'Escape') { closeSaberLab(); e.stopImmediatePropagation(); return; }
  if (!(e.target && /SELECT|INPUT/.test(e.target.tagName))) e.stopImmediatePropagation();
}, true);
setTimeout(() => { const ref = $('tbDragon'); if (!ref || $('tbSaber')) return; const b = ref.cloneNode(false); b.id = 'tbSaber'; b.textContent = '⚔'; b.title = 'Saber Lab (O)'; ref.after(b); b.addEventListener('click', (ev) => { ev.preventDefault(); if (SABERLAB.open) closeSaberLab(); else openSaberLab(); }); }, 0);

// ---------------------------------------------------------------- per frame: ignition, shimmer, aura, swing sound
function slBladesOf(m) { return (m && m.userData && m.userData.blades) || []; }
function slUpdate(dt) {
  const w = slWeapon(), on = !!(w && COMBAT.drawn && !UI_STATE.forge);
  if (on !== SABERLAB.on) { SABERLAB.on = on; if (UI_STATE.started && AUD.ctx && slAudio.ready()) slAudio.event(on ? 'ignite' : 'retract'); }
  SABERLAB.ign += ((on ? 1 : 0) - SABERLAB.ign) * Math.min(1, dt * 8);
  const t = performance.now(), core = SABERLAB.core | 0, flick = core === 1 ? 2.2 : 1, shimmer = 1 + (Math.sin(t * 0.017) * 0.016 + Math.sin(t * 0.039) * 0.009) * flick;
  const blades = slBladesOf(COMBAT.sword).concat(slBladesOf(SABERLAB.offhand));
  for (const b of blades) {
    const inner = b.userData.inner; inner.scale.set(shimmer, Math.max(0.001, SABERLAB.ign), shimmer); inner.visible = SABERLAB.ign > 0.01;
    if (b.userData.aura) { const L = b.userData.L, ph = t * 0.001; for (let k = 0; k < b.userData.aura.length; k++) { const a = b.userData.aura[k].geometry.attributes.position; for (let i = 0; i < 34; i++) { const u = i / 33, ang = u * 19 + k * Math.PI / 2 + ph * 3, r = (0.19 + 0.1 * Math.abs(Math.sin(i * 2.1 + ph * 7 + k))) * L / 5.4; a.setXYZ(i, Math.cos(ang) * r, 0.01 + u * L * 0.98, Math.sin(ang) * r); } a.needsUpdate = true; } }
  }
  if (COMBAT.sword && COMBAT.sword.userData.crystals) { const [c1, c2] = COMBAT.sword.userData.crystals; c1.rotation.y = t * 0.0005; c2.rotation.y = -t * 0.0006; }
  // tip speed drives the hum and fires the swing takes, as the lab's motion speed does
  let spd = 0; const m = COMBAT.sword; if (on && m && m.userData.tip) { m.localToWorld(_slA.copy(m.userData.tip)); spd = dt > 0 ? _slA.distanceTo(SABERLAB.lastTip) / dt : 0; SABERLAB.lastTip.copy(_slA); }
  SABERLAB.spd += (Math.min(spd, 40) - SABERLAB.spd) * Math.min(1, dt * 14); SABERLAB.swingT -= dt;
  if (AUD.ctx) { slAudio.update(SABERLAB.spd, on && SABERLAB.ign > 0.3); if (on && SABERLAB.spd > 9 && SABERLAB.swingT <= 0) { SABERLAB.swingT = 0.28; slAudio.event('swing', clamp((SABERLAB.spd - 9) / 12, 0, 1)); } }
  // obsidian's lightning aura shocks foes in reach
  SABERLAB.auraT -= dt;
  if (on && slCrystalOf(w) === 'obsidian' && SABERLAB.auraT <= 0) { SABERLAB.auraT = 0.6; for (const e of ENEMIES) { if (e.dead || !e.active || e.T.lawful === false) continue; if (Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z) < 2.4 && e.aggro) { e.hurt(4, 0, 0, 0, false, false); sparks(_slB.set(e.pos.x, (e.visY ?? e.pos.y) + e.T.height * 0.6, e.pos.z), 6, [1.6, 1.3, 2.4]); } } }
  updateTraining(dt);
}
setTimeout(() => { if (window.__game) window.__game._saber = () => ({ SABERLAB, SL_CRYSTALS, SL_BANKS, slAudio, openSaberLab, closeSaberLab, applySaberLab, startSaberTraining, stopSaberTraining, slTryDeflectShot, slAutoBank, slBladesOf, initAudio, AUD, SL_SAMPLES }); }, 0);
