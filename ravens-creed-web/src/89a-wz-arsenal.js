// ===== The Arc's arsenal: weapons, armour suits and the procedural soldier rigs (all original designs).
// Three human armour lines: the Einherjar Legion's sealed assault plate, the Hunter clans' duraplate with T-slit helm
// and jetpack, and the Bastion Chapter's towering power armour. Four Vharr Dominion breeds and their Hierarch. =====
const WZ_WPN = {
  // Einherjar Legion
  storm: { name: 'VK-7 Storm Rifle', fac: 'Legion', kind: 'hit', dmg: 9, rpm: 620, auto: true, mag: 36, res: 252, spread: 0.02, adsSpread: 0.008, zoom: 1.3, recoil: 0.011, range: 120, head: 1.6, snd: 'rifle', tr: [3, 2.2, 1], rel: 2.1, rank: 1, cost: 0, cat: 'Assault', model: 'bullpup' },
  carbine: { name: 'BR-9 Burst Carbine', fac: 'Legion', kind: 'hit', dmg: 14, rpm: 1000, burst: 3, burstGap: 0.34, mag: 36, res: 216, spread: 0.006, adsSpread: 0.002, zoom: 2, recoil: 0.014, range: 160, head: 2.6, snd: 'carbine', tr: [3, 2.2, 1], rel: 2.2, rank: 1, cost: 0, cat: 'Precision', model: 'carbine' },
  magnum: { name: 'M-12 Sidearm', fac: 'Legion', kind: 'hit', dmg: 30, rpm: 300, mag: 12, res: 84, spread: 0.012, adsSpread: 0.003, zoom: 2, recoil: 0.03, range: 110, head: 2.8, snd: 'pistol', tr: [3, 2.2, 1], rel: 1.6, rank: 1, cost: 0, cat: 'Sidearm', model: 'pistol' },
  breacher: { name: 'Breacher Shotgun', fac: 'Legion', kind: 'hit', dmg: 11, pellets: 10, rpm: 75, mag: 8, res: 40, spread: 0.085, adsSpread: 0.07, zoom: 1.15, recoil: 0.07, range: 30, head: 1.2, snd: 'shotgun', tr: [3, 2, 1], rel: 0.55, shell: true, rank: 4, cost: 900, cat: 'Close quarters', model: 'shotgun' },
  longspear: { name: 'Longspear Rifle', fac: 'Legion', kind: 'hit', dmg: 100, rpm: 55, mag: 4, res: 24, spread: 0.05, adsSpread: 0.0004, zoom: 5, zoom2: 10, scope: true, recoil: 0.09, range: 500, head: 3, pierce: true, snd: 'sniper', tr: [3, 3, 3], trW: 0.05, rel: 2.8, rank: 8, cost: 2200, cat: 'Sniper', model: 'sniper' },
  fenrir: { name: 'Fenrir Rocket Launcher', fac: 'Legion', kind: 'proj', proj: 'rocket', speed: 48, dmg: 240, splash: 7, rpm: 60, mag: 2, res: 6, spread: 0.004, adsSpread: 0.001, zoom: 2, recoil: 0.12, range: 400, head: 1, snd: 'boom', rel: 3.2, rank: 14, cost: 3800, cat: 'Heavy', model: 'launcher', rgb: [3, 1.8, 0.6] },
  // Hunter clans
  ionlance: { name: 'Ion Lance', fac: 'Hunter', kind: 'proj', proj: 'bolt', speed: 190, dmg: 72, rpm: 75, mag: 6, res: 36, spread: 0.03, adsSpread: 0.0008, zoom: 3.5, scope: true, recoil: 0.06, range: 300, head: 2.6, snd: 'ion', rel: 2.4, rank: 5, cost: 1500, cat: 'Marksman', model: 'lance', rgb: [3.2, 0.5, 0.35], size: 0.07, stretch: 9 },
  blaster: { name: 'Duraplate Blaster', fac: 'Hunter', kind: 'proj', proj: 'bolt', speed: 130, dmg: 24, rpm: 320, mag: 20, res: 140, spread: 0.012, adsSpread: 0.004, zoom: 1.8, recoil: 0.02, range: 140, head: 2, snd: 'blaster', rel: 1.4, rank: 3, cost: 600, cat: 'Sidearm', model: 'blaster', rgb: [3.2, 0.45, 0.3], size: 0.05, stretch: 8 },
  flamer: { name: 'Wrist Flamer', fac: 'Hunter', kind: 'flame', dmg: 110, rpm: 900, auto: true, mag: 100, res: 300, spread: 0.12, adsSpread: 0.12, zoom: 1, recoil: 0.002, range: 10, head: 1, snd: 'flame', rel: 2, rank: 10, cost: 2400, cat: 'Close quarters', model: 'wrist' },
  darts: { name: 'Swarm Darts', fac: 'Hunter', kind: 'darts', dmg: 85, splash: 2.4, rpm: 90, mag: 4, res: 12, spread: 0.02, adsSpread: 0.02, zoom: 1.5, recoil: 0.03, range: 120, head: 1, snd: 'dart', rel: 2.6, rank: 18, cost: 4200, cat: 'Heavy', model: 'darts', rgb: [3, 1.6, 0.6] },
  // Bastion Chapter
  bolter: { name: 'Mass-Bolt Rifle', fac: 'Bastion', kind: 'proj', proj: 'bolt', speed: 150, dmg: 26, splash: 1.3, rpm: 420, auto: true, mag: 30, res: 180, spread: 0.022, adsSpread: 0.01, zoom: 1.5, recoil: 0.024, range: 150, head: 1.7, snd: 'bolt', rel: 2.6, rank: 7, cost: 1900, cat: 'Assault', model: 'bolter', rgb: [3, 2.2, 1.2], size: 0.05, stretch: 6 },
  boltpistol: { name: 'Heavy Bolt Pistol', fac: 'Bastion', kind: 'proj', proj: 'bolt', speed: 140, dmg: 38, splash: 1, rpm: 240, mag: 10, res: 70, spread: 0.014, adsSpread: 0.005, zoom: 1.8, recoil: 0.045, range: 110, head: 2.2, snd: 'bolt', rel: 1.8, rank: 6, cost: 1100, cat: 'Sidearm', model: 'boltpistol', rgb: [3, 2.2, 1.2], size: 0.05, stretch: 6 },
  plasma: { name: 'Plasma Incinerator', fac: 'Bastion', kind: 'proj', proj: 'plasma', speed: 75, dmg: 58, splash: 2.8, rpm: 170, auto: true, heat: 14, mag: 0, res: 0, spread: 0.01, adsSpread: 0.004, zoom: 1.6, recoil: 0.03, range: 160, head: 1.4, snd: 'plasma', rel: 0, rank: 12, cost: 3200, cat: 'Heavy', model: 'plasmagun', rgb: [1.2, 2.2, 3.6], size: 0.16, stretch: 2.4 },
  chainblade: { name: 'Chainblade', fac: 'Bastion', kind: 'melee', dmg: 150, rpm: 110, mag: 0, res: 0, spread: 0, zoom: 1, recoil: 0, range: 3.4, head: 1, snd: 'chain', rel: 0, rank: 9, cost: 2000, cat: 'Melee', model: 'chainblade' },
  // Vharr weapons: picked up from the fallen
  vplasma: { name: 'Vharr Plasma Repeater', fac: 'Vharr', kind: 'proj', proj: 'plasma', speed: 55, dmg: 13, rpm: 460, auto: true, heat: 6, mag: 0, res: 0, spread: 0.03, adsSpread: 0.02, zoom: 1.3, recoil: 0.01, range: 120, head: 1.2, snd: 'vplasma', rel: 0, rank: 99, cost: 0, cat: 'Alien', model: 'vharr', rgb: [3, 0.5, 3], size: 0.12, stretch: 3, pickup: true },
  shard: { name: 'Vharr Shard Caster', fac: 'Vharr', kind: 'proj', proj: 'shard', speed: 46, dmg: 11, homing: 3.2, rpm: 520, auto: true, mag: 24, res: 72, spread: 0.03, adsSpread: 0.02, zoom: 1.3, recoil: 0.008, range: 90, head: 1, snd: 'shard', rel: 2, rank: 99, cost: 0, cat: 'Alien', model: 'shard', rgb: [3.2, 0.7, 2.4], size: 0.06, stretch: 4, pickup: true },
  // AI-only arms
  spit: { name: 'Skrel Spitter', ai: true, kind: 'proj', proj: 'plasma', speed: 36, dmg: 8, rpm: 220, burst: 3, burstGap: 1.4, snd: 'plasma', rgb: [1, 3, 0.6], size: 0.11, stretch: 2.5, range: 70, spread: 0.05 },
  sting: { name: 'Kyth Sting', ai: true, kind: 'proj', proj: 'plasma', speed: 34, dmg: 7, rpm: 160, burst: 2, burstGap: 1.2, snd: 'shard', rgb: [2.6, 3, 0.6], size: 0.08, stretch: 3, range: 50, spread: 0.06 },
  maul: { name: 'Star-Maul', ai: true, kind: 'melee', dmg: 42, rpm: 60, range: 3.4, snd: 'melee' },
  glaive: { name: 'Energy Glaive', ai: true, kind: 'melee', dmg: 65, rpm: 70, range: 3, snd: 'melee' },
};
const WZ_PLAYER_WPNS = Object.keys(WZ_WPN).filter((k) => !WZ_WPN[k].ai);
const WZ_COATS = { std: { name: 'Standard issue' }, desert: { name: 'Dune', col: 0xb8a074 }, arctic: { name: 'Arctic', col: 0xd8dde2 }, raven: { name: 'Raven Black', col: 0x16171a, trim: 0xd8b050 }, gold: { name: 'Gold Commendation', col: 0xd8a83a, metal: 1 }, onyx: { name: 'Onyx Plasma', col: 0x101216, glow: 0x40e0ff } };

// ---------------------------------------------------------------- materials, shared and cached
const WZMC = new Map();
function wzMat(color, rough = 0.5, metal = 0.3, extra = {}) {
  const k = [color, rough, metal, extra.emissive || 0, extra.basic ? 1 : 0, extra.side || 0].join('|'); let m = WZMC.get(k); if (m) return m;
  if (extra.basic) m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(extra.boost || 2.6), toneMapped: false });
  else m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive: extra.emissive || 0, emissiveIntensity: extra.ei || 1, side: extra.side || THREE.FrontSide });
  WZMC.set(k, m); return m;
}
const WZG = {};
const wg = (k, f) => WZG[k] || (WZG[k] = f());
const G_SPH = () => wg('sph', () => new THREE.SphereGeometry(1, 16, 12)), G_HEMI = () => wg('hemi', () => new THREE.SphereGeometry(1, 16, 8, 0, TAU, 0, Math.PI / 2)), G_BOX = () => wg('box', () => wzRoundBox(0.09)),
  G_CYL = () => wg('cyl', () => new THREE.CylinderGeometry(1, 1, 1, 12)), G_CAP = () => wg('cap', () => new THREE.CapsuleGeometry(1, 1, 4, 10)), G_CONE = () => wg('cone', () => new THREE.ConeGeometry(1, 1, 10)), G_TOR = () => wg('tor', () => new THREE.TorusGeometry(1, 0.12, 8, 24));
function wm(parent, geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); m.castShadow = true; parent.add(m); return m; }
const wgp = () => new THREE.Group();

// ---------------------------------------------------------------- armour looks
const WZ_PALETTE = [0x5c6646, 0x3c4a2e, 0x7a7e84, 0xd8dde2, 0x1c1e22, 0xb8a074, 0x2c4a7a, 0x1e3a5a, 0x7a2020, 0xb03028, 0xd88a2a, 0xd8b050, 0x4a2a6a, 0x2a7a6a, 0x9a9ea6, 0x5a3a2a, 0xe8e0c8, 0x40a0d8];
const WZ_VISORS = { gold: 0xd8a030, silver: 0xb8c4cc, cyan: 0x3ad8e8, crimson: 0xc02028, emerald: 0x20b068, black: 0x111214, violet: 0x8a40e0, sunset: 0xff7a30 };
const WZ_ARMOR_SETS = { legion: 'Einherjar Mk VII Assault Plate', hunter: 'Hunter Clan Duraplate', bastion: 'Bastion Chapter Power Armour', crimson: 'Crimson Veinplate', aegis: 'Aegis-C Command Plate', sovereign: 'Ivory Sovereign Regalia' };
const WZ_ATTACH = { none: 'None', antenna: 'Comms antenna', crest: 'Raven-feather crest', horns: 'Valdrheim horns', plume: 'Centurion plume', halo: 'Hard-light halo', rangefinder: 'Hunter rangefinder' };
function wzLookMats(L) {
  const coat = L.coat ? WZ_COATS[L.coat] : null;
  return {
    p: wzMat(L.prim ?? 0x5c6646, ...({ hunter: [0.32, 0.62], aegis: [0.28, 0.75], crimson: [0.35, 0.55] }[L.style] || [0.45, 0.45])), s: wzMat(L.sec ?? 0x2e3328, 0.5, 0.35), u: wzMat(L.under || 0x23262a, 0.85, 0.1),
    v: wzMat(L.visor ?? (L.style === "bastion" ? 0xc02018 : 0xd8a030), 0.08, 1), t: wzMat(L.trim || 0xc8a040, 0.3, 0.95), gl: wzMat(L.glow || 0xff3020, 0, 0, { basic: true }), cloth: wzMat(L.cloth || L.sec || 0x3a3630, 0.95, 0, { side: THREE.DoubleSide }),
  };
}
// helmet, chest, shoulders, arms, legs and back for each style; parts can be mixed
const WZ_PARTS = {
  helmet: {
    legion(g, M) { wm(g, G_SPH(), M.p, 0, 0.12, -0.005, 0.135, 0.15, 0.155); wm(g, G_BOX(), M.s, 0, 0.035, 0.07, 0.19, 0.085, 0.1); wm(g, G_SPH(), M.v, 0, 0.118, 0.078, 0.112, 0.068, 0.088); wm(g, G_BOX(), M.p, 0, 0.268, -0.01, 0.03, 0.04, 0.2); for (const s of [-1, 1]) wm(g, G_CYL(), M.s, s * 0.132, 0.1, -0.01, 0.035, 0.03, 0.035, 0, 0, Math.PI / 2); },
    hunter(g, M) { wm(g, G_CYL(), M.p, 0, 0.1, 0, 0.125, 0.2, 0.13); wm(g, G_HEMI(), M.p, 0, 0.2, 0, 0.125, 0.085, 0.13); wm(g, G_BOX(), M.v, 0, 0.135, 0.119, 0.17, 0.032, 0.03); wm(g, G_BOX(), M.v, 0, 0.075, 0.119, 0.045, 0.095, 0.03); for (const s of [-1, 1]) wm(g, G_BOX(), M.p, s * 0.1, 0.06, 0.095, 0.02, 0.08, 0.07, 0, s * 0.4, 0); },
    bastion(g, M) { wm(g, G_SPH(), M.p, 0, 0.12, -0.01, 0.15, 0.16, 0.165); wm(g, G_BOX(), M.s, 0, 0.09, 0.115, 0.19, 0.13, 0.07); for (let k = 0; k < 3; k++) wm(g, G_BOX(), M.u, 0, 0.035 + k * 0.022, 0.152, 0.08, 0.01, 0.02); wm(g, G_CONE(), M.s, 0, 0.05, 0.175, 0.04, 0.07, 0.04, Math.PI / 2); for (const s of [-1, 1]) wm(g, G_CYL(), M.gl, s * 0.05, 0.13, 0.152, 0.03, 0.02, 0.03, Math.PI / 2); },
  },
  chest: {
    legion(g, M) { wm(g, G_CYL(), M.u, 0, 0.25, 0, 0.15, 0.45, 0.12); wm(g, G_SPH(), M.p, 0, 0.4, 0.02, 0.23, 0.2, 0.155); wm(g, G_BOX(), M.s, 0, 0.21, 0.09, 0.19, 0.1, 0.07); wm(g, G_TOR(), M.s, 0, 0.58, 0, 0.1, 0.1, 0.12, Math.PI / 2); wm(g, G_BOX(), M.p, 0, 0.38, -0.11, 0.34, 0.3, 0.06); wm(g, G_BOX(), M.gl, 0.08, 0.46, 0.16, 0.04, 0.012, 0.01); },
    hunter(g, M) { wm(g, G_SPH(), M.cloth, 0, 0.32, 0, 0.2, 0.27, 0.14); for (const s of [-1, 1]) wm(g, G_BOX(), M.p, s * 0.075, 0.42, 0.125, 0.135, 0.13, 0.035, 0, 0, s * 0.12); wm(g, G_BOX(), M.p, 0, 0.27, 0.12, 0.13, 0.09, 0.03); wm(g, G_TOR(), M.u, 0, 0.12, 0, 0.17, 0.17, 0.3, Math.PI / 2); for (const s of [-1, 1]) wm(g, G_BOX(), M.u, s * 0.12, 0.12, 0.1, 0.05, 0.06, 0.04); },
    bastion(g, M) { wm(g, G_BOX(), M.p, 0, 0.39, -0.01, 0.46, 0.34, 0.3); wm(g, G_SPH(), M.p, 0, 0.42, 0.05, 0.25, 0.2, 0.17); for (const s of [-1, 1]) wm(g, G_BOX(), M.t, s * 0.09, 0.46, 0.21, 0.17, 0.04, 0.02, 0, 0, s * 0.35); wm(g, G_SPH(), M.t, 0, 0.445, 0.215, 0.035, 0.035, 0.03); for (let k = 0; k < 3; k++) wm(g, G_BOX(), M.s, 0, 0.21 - k * 0.06, 0.02, 0.27 - k * 0.02, 0.055, 0.22); for (const s of [-1, 0, 1]) wm(g, G_BOX(), M.p, s * 0.1, 0.0, 0.1, 0.09, 0.16, 0.03, -0.1); },
  },
  shoulder: {
    legion(g, M, s) { wm(g, G_HEMI(), M.p, s * 0.03, 0.02, 0, 0.12, 0.1, 0.13, 0, 0, s * -0.3); wm(g, G_BOX(), M.s, s * 0.08, -0.04, 0, 0.03, 0.08, 0.2, 0, 0, s * -0.3); },
    hunter(g, M, s) { if (s > 0) wm(g, G_HEMI(), M.p, s * 0.02, 0.02, 0, 0.1, 0.08, 0.11, 0, 0, s * -0.35); else wm(g, G_BOX(), M.p, s * 0.04, 0.01, 0, 0.08, 0.03, 0.12, 0, 0, s * -0.4); },
    bastion(g, M, s) { wm(g, G_HEMI(), M.p, s * 0.07, 0.04, 0, 0.2, 0.17, 0.22, 0, 0, s * -0.2); wm(g, G_TOR(), M.t, s * 0.07, 0.02, 0, 0.2, 0.22, 0.6, Math.PI / 2, 0, s * -0.2); if (s > 0) wm(g, G_BOX(), wzMat(0xe8dcc0, 0.9, 0), s * 0.14, -0.06, 0.12, 0.05, 0.12, 0.01, 0, 0, 0.2); },
  },
  arm: {
    legion(up, fo, M) { wm(up, G_CAP(), M.u, 0, -0.14, 0, 0.055, 0.09, 0.055); wm(up, G_SPH(), M.s, 0, -0.28, 0, 0.055, 0.055, 0.055); wm(fo, G_BOX(), M.p, 0, -0.12, 0, 0.1, 0.22, 0.1); wm(fo, G_BOX(), M.u, 0, -0.27, 0.01, 0.07, 0.09, 0.09); },
    hunter(up, fo, M) { wm(up, G_CAP(), M.cloth, 0, -0.14, 0, 0.05, 0.09, 0.05); wm(fo, G_CYL(), M.p, 0, -0.12, 0, 0.05, 0.2, 0.05); wm(fo, G_BOX(), M.gl, 0, -0.1, 0.05, 0.03, 0.04, 0.01); wm(fo, G_BOX(), M.u, 0, -0.26, 0.01, 0.065, 0.08, 0.08); },
    bastion(up, fo, M) { wm(up, G_CAP(), M.p, 0, -0.14, 0, 0.075, 0.08, 0.075); wm(up, G_SPH(), M.s, 0, -0.28, 0, 0.075, 0.075, 0.075); wm(fo, G_CYL(), M.p, 0, -0.12, 0, 0.08, 0.22, 0.08); wm(fo, G_BOX(), M.s, 0, -0.27, 0.01, 0.09, 0.1, 0.1); },
  },
  leg: {
    legion(th, kn, M) { wm(th, G_CAP(), M.u, 0, -0.2, 0, 0.075, 0.14, 0.075); wm(th, G_BOX(), M.p, 0, -0.2, 0.06, 0.12, 0.24, 0.06); wm(kn, G_SPH(), M.s, 0, 0, 0.05, 0.065, 0.065, 0.06); wm(kn, G_BOX(), M.p, 0, -0.2, 0.01, 0.12, 0.34, 0.13); wm(kn, G_BOX(), M.u, 0, -0.42, 0.05, 0.12, 0.08, 0.24); },
    hunter(th, kn, M) { wm(th, G_CAP(), M.cloth, 0, -0.2, 0, 0.07, 0.14, 0.07); wm(th, G_BOX(), M.p, 0.02, -0.18, 0.05, 0.1, 0.18, 0.04); wm(kn, G_SPH(), M.p, 0, 0, 0.05, 0.05, 0.05, 0.05); wm(kn, G_CYL(), M.p, 0, -0.2, 0.01, 0.06, 0.32, 0.065); wm(kn, G_BOX(), M.u, 0, -0.42, 0.05, 0.11, 0.08, 0.23); },
    bastion(th, kn, M) { wm(th, G_CAP(), M.p, 0, -0.2, 0, 0.09, 0.14, 0.09); wm(kn, G_SPH(), M.s, 0, 0, 0.06, 0.09, 0.09, 0.08); wm(kn, G_BOX(), M.p, 0, -0.2, 0.01, 0.15, 0.34, 0.16); wm(kn, G_BOX(), M.s, 0, -0.42, 0.05, 0.15, 0.1, 0.28); },
  },
  back: {
    legion(g, M) { wm(g, G_BOX(), M.s, 0, 0.36, -0.16, 0.3, 0.32, 0.12); return []; },
    hunter(g, M, R, kit) { const n = []; for (const s of [-1, 1]) { if (!kit) { wm(g, G_CYL(), M.p, s * 0.075, 0.36, -0.17, 0.055, 0.3, 0.055); wm(g, G_CONE(), M.s, s * 0.075, 0.55, -0.17, 0.055, 0.08, 0.055); } const f = wm(g, G_CONE(), wzMat(0x40a0ff, 0, 0, { basic: true, boost: 3 }), s * 0.075, 0.12, -0.17, 0.05, 0.3, 0.05, Math.PI); f.visible = false; f.castShadow = false; n.push(f); } const cape = new THREE.Mesh(wg('cape', () => { const c = new THREE.PlaneGeometry(0.46, 0.95, 1, 6); c.translate(0, -0.475, 0); return c; }), M.cloth); cape.position.set(0, 0.56, -0.2); cape.castShadow = true; g.add(cape); R.cape = cape; return n; },
    bastion(g, M) { wm(g, G_BOX(), M.p, 0, 0.42, -0.25, 0.5, 0.42, 0.24); for (const s of [-1, 1]) { wm(g, G_CYL(), M.u, s * 0.15, 0.7, -0.31, 0.05, 0.26, 0.05); wm(g, G_CYL(), M.t, s * 0.15, 0.84, -0.31, 0.055, 0.02, 0.055); } for (let k = 0; k < 3; k++) wm(g, G_BOX(), M.u, 0, 0.32 + k * 0.08, -0.375, 0.3, 0.03, 0.02); return []; },
  },
  attach: {
    antenna(g, M) { wm(g, G_CYL(), M.u, -0.1, 0.32, -0.05, 0.006, 0.28, 0.006); },
    crest(g) { const f = wzMat(0x111114, 0.9, 0); for (let k = 0; k < 5; k++) wm(g, G_BOX(), f, 0, 0.27, -0.03, 0.012, 0.03, 0.26, -0.5 + k * 0.25, 0, 0); },
    horns(g) { const h = wzMat(0xe8dcc0, 0.6, 0); for (const s of [-1, 1]) { wm(g, G_CONE(), h, s * 0.16, 0.2, 0, 0.035, 0.18, 0.035, 0, 0, s * -1.0); wm(g, G_CONE(), h, s * 0.24, 0.31, 0, 0.022, 0.12, 0.022, 0, 0, s * -0.2); } },
    plume(g) { wm(g, G_BOX(), wzMat(0xa01818, 0.95, 0), 0, 0.3, -0.03, 0.03, 0.1, 0.3); },
    halo(g) { wm(g, G_TOR(), wzMat(0xffd070, 0, 0, { basic: true, boost: 2 }), 0, 0.2, -0.17, 0.16, 0.16, 0.2); },
    rangefinder(g, M) { wm(g, G_CYL(), M.u, 0.14, 0.2, 0.0, 0.012, 0.16, 0.012); wm(g, G_BOX(), M.gl, 0.12, 0.14, 0.09, 0.01, 0.05, 0.05); },
  },
};
// a full soldier rig: root > hips > torso > (head, shoulders > elbows), hips > thighs > knees
function wzRig(L) {
  const R = { root: wgp(), hips: wgp(), torso: wgp(), head: wgp(), sL: wgp(), sR: wgp(), eL: wgp(), eR: wgp(), tL: wgp(), tR: wgp(), kL: wgp(), kR: wgp(), fL: wgp(), fR: wgp(), gun: wgp(), jets: [], L, H: L.H || 1.86, alien: L.alien || null, phase: rand() * TAU };
  const M = wzLookMats(L); R.M = M;
  R.root.add(R.hips); R.hips.position.y = 0.95; R.hips.add(R.torso); R.torso.position.y = 0.06; R.torso.add(R.head); R.head.position.y = 0.6;
  R.torso.add(R.sL, R.sR); R.sL.position.set(0.21, 0.5, 0); R.sR.position.set(-0.21, 0.5, 0); R.sL.add(R.eL); R.sR.add(R.eR); R.eL.position.y = -0.28; R.eR.position.y = -0.28;
  R.hips.add(R.tL, R.tR); R.tL.position.set(0.11, 0, 0); R.tR.position.set(-0.11, 0, 0); R.tL.add(R.kL); R.tR.add(R.kR); R.kL.position.y = -0.44; R.kR.position.y = -0.44; R.kL.add(R.fL); R.kR.add(R.fR); R.fL.position.y = R.fR.position.y = -0.4; // ankles: the baked mesh bends its boots on these
  R.torso.add(R.gun); R.gun.position.set(-0.13, 0.33, 0.24);
  if (L.alien) WZ_ALIEN[L.alien](R, L);
  else wzDress(R, L);
  const k = R.H / 1.86; R.root.scale.set(k * (R.bulk || 1), k, k * (R.bulk || 1));
  R.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return R;
}
// the armour on a rig: the Blender-modelled kit pieces (assets/wzkit.glb) where they are loaded, the primitive builds otherwise
function wzDress(R, L) {
  const M = R.M, P = L.parts || { helmet: L.style, chest: L.style, shoulders: L.style, arms: L.style, legs: L.style, back: L.style };
  wm(R.hips, G_BOX(), M.u, 0, -0.02, 0, 0.3, 0.16, 0.2); if (P.chest === 'bastion') wm(R.hips, G_BOX(), M.p, 0, 0.0, 0, 0.34, 0.14, 0.24);
  wzKit(R.hips, 'hips_' + P.chest, M);
  if (!wzKit(R.head, 'helm_' + P.helmet, M)) WZ_PARTS.helmet[P.helmet](R.head, M); if (L.attach && WZ_PARTS.attach[L.attach]) WZ_PARTS.attach[L.attach](R.head, M);
  if (!wzKit(R.torso, 'chest_' + P.chest, M)) WZ_PARTS.chest[P.chest](R.torso, M);
  const sh = P.shoulders;
  if (!wzKit(R.sL, 'shoulder_' + sh, M)) WZ_PARTS.shoulder[sh](R.sL, M, 1);
  if (!wzKit(R.sR, sh === 'hunter' ? 'shoulder_hunterR' : 'shoulder_' + sh, M, true)) WZ_PARTS.shoulder[sh](R.sR, M, -1);
  for (const [u, f] of [[R.sL, R.eL], [R.sR, R.eR]]) if (!(wzKit(u, 'arm_' + P.arms + '_up', M) && wzKit(f, 'arm_' + P.arms + '_fo', M))) WZ_PARTS.arm[P.arms](u, f, M);
  for (const [t, k] of [[R.tL, R.kL], [R.tR, R.kR]]) if (!(wzKit(t, 'leg_' + P.legs + '_th', M) && wzKit(k, 'leg_' + P.legs + '_kn', M))) WZ_PARTS.leg[P.legs](t, k, M);
  R.jets = (P.back === 'hunter' ? WZ_PARTS.back.hunter(R.torso, M, R, wzKit(R.torso, 'back_hunter', M)) : wzKit(R.torso, 'back_' + P.back, M) ? [] : WZ_PARTS.back[P.back](R.torso, M, R)) || [];
  R.bulk = P.chest === 'bastion' ? 1.12 : P.chest === 'aegis' ? 1.06 : 1;
}
// swap the armour on a live rig (when the kit finishes loading after units were already on the field)
function wzRedress(R) {
  if (!R || R.L.alien) return;
  for (const k of ['hips', 'torso', 'head', 'sL', 'sR', 'eL', 'eR', 'tL', 'tR', 'kL', 'kR']) for (const c of [...R[k].children]) if (c.isMesh || c.userData.kit) R[k].remove(c);
  R.cape = null; wzDress(R, R.L); R.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
}
// the Vharr Dominion
const WZ_ALIEN = {
  skrel(R, L) { const shell = wzMat(0xc06a2a, 0.4, 0.3), skin = wzMat(0x3a8a7a, 0.7, 0.05), eye = wzMat(0x80ff60, 0, 0, { basic: true }), sac = wzMat(0x60ff90, 0, 0, { basic: true, boost: 1.4 });
    R.hips.position.y = 0.62; wm(R.hips, G_SPH(), skin, 0, 0, 0, 0.17, 0.12, 0.14); wm(R.torso, G_SPH(), shell, 0, 0.22, -0.04, 0.3, 0.24, 0.3, 0.5); wm(R.torso, G_SPH(), skin, 0, 0.16, 0.08, 0.18, 0.16, 0.14); wm(R.torso, G_SPH(), sac, 0, 0.34, -0.26, 0.13, 0.13, 0.11);
    R.head.position.set(0, 0.24, 0.2); wm(R.head, G_SPH(), skin, 0, 0.04, 0.06, 0.11, 0.1, 0.13); for (let k = 0; k < 4; k++) wm(R.head, G_SPH(), eye, (k % 2 - 0.5) * 0.08, 0.07 + (k > 1 ? 0.03 : 0), 0.16, 0.018, 0.018, 0.018); for (const s of [-1, 1]) wm(R.head, G_CONE(), shell, s * 0.04, -0.03, 0.15, 0.015, 0.07, 0.015, 2.6);
    R.sL.position.set(0.17, 0.2, 0.08); R.sR.position.set(-0.17, 0.2, 0.08); for (const [s, e] of [[R.sL, R.eL], [R.sR, R.eR]]) { wm(s, G_CAP(), skin, 0, -0.1, 0, 0.04, 0.12, 0.04); e.position.y = -0.2; wm(e, G_CAP(), skin, 0, -0.1, 0, 0.035, 0.1, 0.035); wm(e, G_SPH(), shell, 0, -0.2, 0, 0.05, 0.04, 0.05); }
    for (const [t, k] of [[R.tL, R.kL], [R.tR, R.kR]]) { wm(t, G_CAP(), skin, 0, -0.12, 0, 0.055, 0.1, 0.055); k.position.y = -0.28; wm(k, G_CAP(), shell, 0, -0.14, 0, 0.05, 0.12, 0.05); wm(k, G_BOX(), shell, 0, -0.3, 0.05, 0.1, 0.05, 0.18); }
    R.gun.position.set(-0.1, 0.18, 0.3); R.legLen = 0.62; },
  vharr(R, L) { const armor = wzMat(L.prim || 0x4a2c6a, 0.3, 0.6), skin = wzMat(0x5a6a7a, 0.6, 0.1), glow = wzMat(L.glow || 0xd040ff, 0, 0, { basic: true }), trim = wzMat(L.trim || 0x9a8ab0, 0.3, 0.8);
    R.hips.position.y = 1.08; wm(R.hips, G_BOX(), armor, 0, 0, 0, 0.28, 0.16, 0.2); wm(R.torso, G_CYL(), skin, 0, 0.25, 0, 0.12, 0.45, 0.1); wm(R.torso, G_SPH(), armor, 0, 0.44, 0.02, 0.24, 0.17, 0.15); wm(R.torso, G_BOX(), glow, 0, 0.36, 0.15, 0.14, 0.012, 0.01); for (const s of [-1, 1]) { wm(R.torso, G_CONE(), trim, s * 0.2, 0.62, -0.04, 0.05, 0.22, 0.05, -0.3, 0, s * -0.5); }
    wm(R.torso, G_BOX(), armor, 0, 0.42, -0.14, 0.3, 0.3, 0.07);
    R.head.position.y = 0.64; wm(R.head, G_SPH(), skin, 0, 0.08, 0.05, 0.1, 0.11, 0.2); wm(R.head, G_SPH(), armor, 0, 0.14, -0.02, 0.11, 0.09, 0.17); wm(R.head, G_CONE(), trim, 0, 0.2, -0.16, 0.035, 0.26, 0.05, -1.9); for (let k = 0; k < 4; k++) wm(R.head, G_CONE(), skin, (k % 2 - 0.5) * 0.09, 0.0 + (k > 1 ? -0.03 : 0), 0.2, 0.018, 0.12, 0.018, 1.9 + (k > 1 ? 0.3 : 0)); for (const s of [-1, 1]) wm(R.head, G_SPH(), glow, s * 0.05, 0.11, 0.2, 0.016, 0.012, 0.012);
    R.sL.position.set(0.24, 0.52, 0); R.sR.position.set(-0.24, 0.52, 0); for (const [s, e, sd] of [[R.sL, R.eL, 1], [R.sR, R.eR, -1]]) { wm(s, G_HEMI(), armor, sd * 0.03, 0.03, 0, 0.12, 0.1, 0.14, 0, 0, sd * -0.3); wm(s, G_CAP(), skin, 0, -0.16, 0, 0.05, 0.12, 0.05); e.position.y = -0.32; wm(e, G_CYL(), armor, 0, -0.13, 0, 0.06, 0.24, 0.06); wm(e, G_BOX(), skin, 0, -0.29, 0.02, 0.07, 0.1, 0.09); }
    for (const [t, k] of [[R.tL, R.kL], [R.tR, R.kR]]) { wm(t, G_CAP(), armor, 0, -0.22, 0, 0.08, 0.16, 0.08); k.position.y = -0.46; wm(k, G_CAP(), skin, 0, -0.2, 0, 0.05, 0.18, 0.05); wm(k, G_BOX(), armor, 0, -0.44, 0.08, 0.1, 0.06, 0.28); }
    R.digi = true; R.gun.position.set(-0.13, 0.33, 0.28); },
  gorrak(R, L) { const fur = wzMat(0x4a3a2c, 0.95, 0), plate = wzMat(0x8a6a3a, 0.35, 0.7), skin = wzMat(0x6a5a4c, 0.8, 0), eye = wzMat(0xff8020, 0, 0, { basic: true });
    R.bulk = 1.25; R.hips.position.y = 0.92; wm(R.hips, G_SPH(), fur, 0, 0, 0, 0.26, 0.18, 0.2); wm(R.torso, G_SPH(), fur, 0, 0.34, 0, 0.36, 0.34, 0.28); wm(R.torso, G_SPH(), plate, 0, 0.42, 0.1, 0.32, 0.24, 0.2); wm(R.torso, G_BOX(), plate, 0, 0.5, -0.2, 0.5, 0.3, 0.12); for (let k = 0; k < 4; k++) wm(R.torso, G_CONE(), plate, (k - 1.5) * 0.12, 0.72, -0.22, 0.04, 0.16, 0.04, -0.4);
    R.head.position.set(0, 0.58, 0.14); wm(R.head, G_SPH(), skin, 0, 0.06, 0.04, 0.13, 0.12, 0.14); wm(R.head, G_BOX(), plate, 0, 0.14, 0.02, 0.2, 0.06, 0.2); for (const s of [-1, 1]) { wm(R.head, G_SPH(), eye, s * 0.05, 0.09, 0.15, 0.015, 0.015, 0.015); wm(R.head, G_CONE(), wzMat(0xe8dcc0, 0.5, 0), s * 0.06, -0.01, 0.15, 0.018, 0.08, 0.018, -0.4); }
    R.sL.position.set(0.32, 0.5, 0); R.sR.position.set(-0.32, 0.5, 0); for (const [s, e, sd] of [[R.sL, R.eL, 1], [R.sR, R.eR, -1]]) { wm(s, G_SPH(), plate, sd * 0.04, 0.04, 0, 0.17, 0.14, 0.17); wm(s, G_CAP(), fur, 0, -0.15, 0, 0.1, 0.12, 0.1); e.position.y = -0.32; wm(e, G_CAP(), skin, 0, -0.14, 0, 0.09, 0.13, 0.09); wm(e, G_SPH(), skin, 0, -0.32, 0.02, 0.1, 0.08, 0.1); }
    for (const [t, k] of [[R.tL, R.kL], [R.tR, R.kR]]) { wm(t, G_CAP(), fur, 0, -0.2, 0, 0.11, 0.14, 0.11); wm(k, G_CAP(), skin, 0, -0.2, 0, 0.09, 0.14, 0.09); wm(k, G_BOX(), plate, 0, -0.42, 0.04, 0.16, 0.08, 0.28); }
    R.gun.position.set(-0.24, 0.26, 0.3); },
  kyth(R, L) { const chit = wzMat(0x2a4a2a, 0.3, 0.5), wing = new THREE.MeshStandardMaterial({ color: 0x9ad8c0, transparent: true, opacity: 0.4, side: THREE.DoubleSide, roughness: 0.2, metalness: 0.3, emissive: 0x204030 }), eye = wzMat(0xff3a20, 0, 0, { basic: true });
    R.hips.position.y = 0; wm(R.torso, G_SPH(), chit, 0, 0, 0, 0.18, 0.14, 0.38); wm(R.torso, G_SPH(), chit, 0, 0.02, -0.42, 0.1, 0.09, 0.22); wm(R.torso, G_CONE(), chit, 0, -0.02, -0.68, 0.04, 0.18, 0.04, -Math.PI / 2);
    R.head.position.set(0, 0.04, 0.38); wm(R.head, G_SPH(), chit, 0, 0, 0, 0.1, 0.09, 0.12); for (const s of [-1, 1]) wm(R.head, G_SPH(), eye, s * 0.05, 0.03, 0.08, 0.025, 0.025, 0.02);
    R.wings = []; for (const s of [-1, 1]) for (const z of [0.08, -0.12]) { const w = new THREE.Group(); w.position.set(s * 0.12, 0.1, z); const p = new THREE.Mesh(wg('wing', () => { const g = new THREE.PlaneGeometry(0.9, 0.26); g.translate(0.45, 0, 0); g.rotateX(-Math.PI / 2); return g; }), wing); p.scale.x = s; w.add(p); R.torso.add(w); R.wings.push({ w, s }); }
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) wm(R.torso, G_CYL(), chit, s * 0.1, -0.14, 0.1 - k * 0.15, 0.012, 0.22, 0.012, 0.3, 0, s * 0.4);
    R.gun.position.set(0, -0.08, 0.4); R.fly = true; },
  hierarch(R, L) { WZ_ALIEN.vharr(R, { prim: 0x8a6a20, glow: 0xff60ff, trim: 0xf0d080 }); const gold = wzMat(0xd8a83a, 0.25, 1), cape = wzMat(0x4a0e3a, 0.9, 0, { side: THREE.DoubleSide });
    wm(R.head, G_CONE(), gold, 0, 0.3, -0.1, 0.06, 0.4, 0.08, -1.6); for (const s of [-1, 1]) wm(R.head, G_CONE(), gold, s * 0.1, 0.22, -0.08, 0.03, 0.24, 0.04, -1.2, 0, s * 0.6);
    const c = new THREE.Mesh(wg('bigcape', () => { const g = new THREE.PlaneGeometry(0.6, 1.4, 1, 6); g.translate(0, -0.7, 0); return g; }), cape); c.position.set(0, 0.6, -0.2); R.torso.add(c); R.cape = c;
    for (const s of [R.sL, R.sR]) wm(s, G_HEMI(), gold, 0, 0.06, 0, 0.18, 0.14, 0.2); },
};
// ---------------------------------------------------------------- gun models (grip at the origin, barrel along +z)
function wzGunMats(coat, W) {
  const C = WZ_COATS[coat] || WZ_COATS.std, base = W.fac === 'Vharr' ? 0x5a3a7a : W.fac === 'Bastion' ? 0x2a2a30 : W.fac === 'Hunter' ? 0x3a3c40 : 0x3e4436;
  return { body: wzMat(C.col ?? base, C.metal ? 0.22 : 0.5, C.metal ? 1 : 0.55), dark: wzMat(0x1a1b1e, 0.55, 0.6), trim: wzMat(C.trim || (W.fac === 'Bastion' ? 0xc8a040 : 0x8a9096), 0.3, 0.9),
    glow: wzMat(C.glow || (W.fac === 'Hunter' ? 0xff3020 : W.fac === 'Vharr' ? 0xe040ff : W.fac === 'Bastion' ? 0x60b0ff : 0x40e0ff), 0, 0, { basic: true }) };
}
function wzGun(id, coat = 'std') {
  const W = WZ_WPN[id], g = wgp(), M = wzGunMats(coat, W), b = (m, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => wm(g, G_BOX(), m, x, y, z, sx, sy, sz, rx, ry, rz), c = (m, x, y, z, r, l, rx = Math.PI / 2) => wm(g, G_CYL(), m, x, y, z, r, l, r, rx);
  let muz = 0.6, my = 0.03, sightY = 0.1;
  switch (W.model) {
    case 'bullpup': b(M.body, 0, 0.04, 0.12, 0.075, 0.13, 0.62); b(M.dark, 0, 0.12, 0.16, 0.03, 0.04, 0.3); b(M.dark, 0, -0.06, -0.1, 0.05, 0.16, 0.09, 0.25); b(M.dark, 0, -0.07, 0.04, 0.035, 0.1, 0.05, -0.2); c(M.dark, 0, 0.03, 0.5, 0.017, 0.16); b(M.glow, 0, 0.115, 0.05, 0.03, 0.012, 0.04); b(M.body, 0, 0.02, 0.36, 0.085, 0.09, 0.2); muz = 0.58; break;
    case 'carbine': b(M.body, 0, 0.03, 0.16, 0.06, 0.11, 0.66); c(M.dark, 0, 0.11, 0.18, 0.024, 0.22); b(M.dark, 0, -0.07, 0.1, 0.045, 0.14, 0.07, 0.2); b(M.dark, 0, -0.06, -0.02, 0.035, 0.1, 0.05, -0.2); b(M.body, 0, 0.02, -0.16, 0.05, 0.1, 0.14); c(M.dark, 0, 0.03, 0.55, 0.015, 0.12); sightY = 0.135; muz = 0.62; break;
    case 'pistol': b(M.body, 0, 0.05, 0.08, 0.042, 0.07, 0.26); b(M.dark, 0, -0.05, -0.01, 0.038, 0.13, 0.06, -0.25); c(M.dark, 0, 0.05, 0.23, 0.012, 0.06); b(M.glow, 0, 0.088, 0.0, 0.02, 0.008, 0.02); muz = 0.26; my = 0.05; sightY = 0.09; break;
    case 'shotgun': b(M.body, 0, 0.04, 0.12, 0.07, 0.11, 0.56); c(M.dark, 0, 0.06, 0.48, 0.022, 0.22); c(M.dark, 0, 0.0, 0.42, 0.018, 0.3); b(M.dark, 0, 0.0, 0.32, 0.06, 0.06, 0.16); b(M.dark, 0, -0.06, -0.02, 0.035, 0.1, 0.05, -0.2); b(M.body, 0, 0.02, -0.2, 0.05, 0.1, 0.2); muz = 0.6; my = 0.06; break;
    case 'sniper': b(M.body, 0, 0.03, 0.18, 0.06, 0.1, 0.84); c(M.dark, 0, 0.04, 0.78, 0.015, 0.4); b(M.dark, 0, 0.04, 0.99, 0.05, 0.04, 0.07); c(M.dark, 0, 0.13, 0.2, 0.03, 0.34); c(M.glow, 0, 0.13, 0.375, 0.026, 0.01); b(M.dark, 0, -0.07, 0.08, 0.04, 0.12, 0.07, 0.25); b(M.body, 0, 0.0, -0.22, 0.05, 0.12, 0.24); muz = 1.03; my = 0.04; sightY = 0.13; break;
    case 'launcher': for (const s of [-1, 1]) c(M.body, s * 0.07, 0.12, 0.3, 0.07, 0.95); b(M.dark, 0, 0.12, 0.3, 0.06, 0.1, 0.5); b(M.dark, 0, -0.03, 0.05, 0.04, 0.12, 0.06); b(M.glow, 0, 0.2, 0.0, 0.05, 0.02, 0.03); muz = 0.78; my = 0.12; sightY = 0.22; break;
    case 'lance': b(M.body, 0, 0.03, 0.2, 0.045, 0.07, 0.8); c(M.dark, 0, 0.035, 0.78, 0.013, 0.45); for (let k = 0; k < 4; k++) wm(g, G_TOR(), M.trim, 0, 0.035, 0.62 + k * 0.08, 0.025, 0.025, 0.3); c(M.dark, 0, 0.1, 0.18, 0.022, 0.24); b(M.glow, 0, 0.068, 0.3, 0.012, 0.006, 0.3); b(M.dark, 0, -0.06, 0.03, 0.035, 0.11, 0.05, -0.2); b(M.body, 0, 0.0, -0.2, 0.04, 0.09, 0.2); muz = 1.02; sightY = 0.12; break;
    case 'blaster': b(M.body, 0, 0.05, 0.1, 0.045, 0.075, 0.3); c(M.dark, 0, 0.05, 0.3, 0.014, 0.14); b(M.glow, 0, 0.09, 0.08, 0.012, 0.006, 0.18); b(M.dark, 0, -0.05, -0.01, 0.04, 0.13, 0.06, -0.25); c(M.dark, 0, 0.11, 0.08, 0.012, 0.09); muz = 0.37; my = 0.05; break;
    case 'wrist': b(M.body, 0.0, 0.02, 0.06, 0.07, 0.06, 0.16); c(M.dark, 0, 0.02, 0.16, 0.02, 0.06); b(M.glow, 0, 0.056, 0.05, 0.04, 0.005, 0.05); muz = 0.2; sightY = 0.05; break;
    case 'darts': b(M.body, 0.0, 0.03, 0.06, 0.08, 0.08, 0.18); for (let k = 0; k < 4; k++) c(M.dark, (k % 2 - 0.5) * 0.035, 0.03 + (k > 1 ? 0.025 : -0.01), 0.16, 0.01, 0.06); muz = 0.2; sightY = 0.07; break;
    case 'bolter': b(M.body, 0, 0.04, 0.12, 0.11, 0.16, 0.6); b(M.dark, 0, -0.1, 0.12, 0.08, 0.18, 0.12, 0.15); b(M.dark, 0, 0.05, 0.47, 0.07, 0.07, 0.16); b(M.dark, 0, 0.14, 0.2, 0.03, 0.04, 0.3); b(M.trim, 0, 0.05, 0.12, 0.115, 0.03, 0.08); b(M.dark, 0, -0.08, -0.06, 0.05, 0.13, 0.06, -0.2); b(M.body, 0, 0.02, -0.2, 0.08, 0.12, 0.2); muz = 0.56; my = 0.05; sightY = 0.16; break;
    case 'boltpistol': b(M.body, 0, 0.05, 0.08, 0.07, 0.1, 0.28); b(M.dark, 0, -0.06, 0.0, 0.05, 0.14, 0.07, -0.25); b(M.dark, 0, 0.05, 0.25, 0.05, 0.05, 0.08); b(M.trim, 0, 0.1, 0.06, 0.05, 0.015, 0.06); muz = 0.3; my = 0.05; sightY = 0.11; break;
    case 'plasmagun': b(M.body, 0, 0.04, 0.12, 0.09, 0.13, 0.56); for (let k = 0; k < 3; k++) wm(g, G_TOR(), M.trim, 0, 0.04, 0.36 + k * 0.06, 0.06, 0.06, 0.4); c(M.glow, 0, 0.04, 0.42, 0.028, 0.18); b(M.glow, 0, 0.115, 0.06, 0.05, 0.02, 0.16); b(M.dark, 0, -0.07, -0.02, 0.045, 0.12, 0.06, -0.2); muz = 0.55; sightY = 0.14; break;
    case 'chainblade': c(M.dark, 0, 0, -0.02, 0.022, 0.2, 0); b(M.trim, 0, 0.0, 0.08, 0.16, 0.03, 0.05); b(M.body, 0, 0.02, 0.18, 0.07, 0.1, 0.14); b(M.dark, 0, 0.01, 0.6, 0.025, 0.11, 0.8); for (let k = 0; k < 14; k++) b(M.trim, 0, 0.065, 0.24 + k * 0.055, 0.03, 0.02, 0.03); g.rotation.x = -0.9; muz = 0.9; break;
    case 'vharr': wm(g, G_SPH(), M.body, 0, 0.04, 0.15, 0.07, 0.07, 0.3); wm(g, G_SPH(), M.glow, 0, 0.06, 0.2, 0.035, 0.035, 0.12); for (const s of [-1, 1]) wm(g, G_CONE(), M.body, s * 0.07, 0.04, 0.32, 0.025, 0.2, 0.025, Math.PI / 2); b(M.dark, 0, -0.05, 0.02, 0.04, 0.1, 0.05); muz = 0.45; break;
    case 'shard': wm(g, G_SPH(), M.body, 0, 0.04, 0.12, 0.06, 0.08, 0.25); for (let k = 0; k < 6; k++) wm(g, G_CONE(), wzMat(0xff70d0, 0, 0, { basic: true }), (k % 3 - 1) * 0.03, 0.12 + (k > 2 ? 0.03 : 0), 0.0 + (k % 3) * 0.05, 0.012, 0.1, 0.012, -0.5); b(M.dark, 0, -0.05, 0.0, 0.04, 0.1, 0.05); muz = 0.38; break;
  }
  g.userData = { muz: new THREE.Vector3(0, my, muz), sightY };
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return g;
}
// the first-person view model: gloved hands, armoured forearms and the gun
function wzViewModel(id, look, coat) {
  const g = wgp(), gun = wzGun(id, coat), M = wzLookMats(look); g.add(gun);
  const W = WZ_WPN[id], wrist = W.model === 'wrist' || W.model === 'darts', melee = W.model === 'chainblade';
  const fr = wgp(); fr.position.set(0.0, -0.06, -0.06); fr.rotation.set(0.35, 0, 0); gun.add(fr);
  wm(fr, G_BOX(), M.p, 0, -0.03, -0.2, 0.1, 0.1, 0.34); wm(fr, G_BOX(), M.u, 0, 0.0, 0.0, 0.08, 0.09, 0.1);
  if (!wrist && !melee) { const fl = wgp(); fl.position.set(-0.04, -0.04, 0.32); fl.rotation.set(0.25, -0.55, 0); gun.add(fl); wm(fl, G_BOX(), M.p, 0, -0.03, -0.24, 0.1, 0.1, 0.36); wm(fl, G_BOX(), M.u, 0, 0, 0.0, 0.08, 0.08, 0.1); }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.renderOrder = 10; } });
  g.userData = { gun, W };
  return g;
}
