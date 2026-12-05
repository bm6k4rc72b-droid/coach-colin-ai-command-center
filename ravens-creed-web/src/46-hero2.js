// ===== Bjorn, rebuilt from the user's character references: slicked-back black hair, full black beard, tattoo
// sleeves and neck ink, fur collar, black plate-carrier vest with olive pouches, steel pauldrons and knee guards with
// glowing orange runes, tactical belt and thigh rig, black cargo trousers, heavy boots, gold watch, rune-carved axe =====
makeHero = function () {
  const ink = TATTOO_SKIN, hair = 0x0f0e0e, fur = 0x6e6a63, furDark = 0x585550, nylon = 0x1c1d20, webbing = 0x141517, olive = 0x3b3a2c, steel = 0x5d6066, glow = RUNE_GLOW, gold = 0xd9a640, boot = 0x161616;
  const ch = new Char({
    name: 'Bjorn', height: 1.92, skin: ink, hair, hairStyle: 'short', eyes: 0x6a6a34, top: nylon, sleeve: ink, trim: nylon, pants: 0x1d1e21, boots: boot, belt: webbing, buff: 1.14, beard: hair,
    parts(BK, mk, pg, G) {
      const H = BK.head;
      // slicked-back hair: swept top, volume at the back, tight sides
      for (let i = 0; i < 6; i++) H.push(pg(G.sph, i % 2 ? hair : 0x1c1a18, (i - 2.5) * 0.024, 0.15 - Math.abs(i - 2.5) * 0.008, -0.01, 0.35, 0, 0, 0.022, 0.014, 0.1));
      H.push(pg(G.sph, hair, 0, 0.1, -0.085, 0, 0, 0, 0.088, 0.07, 0.04));
      // full black beard to the chest, cheeks, moustache
      H.push(pg(G.sph, hair, 0, -0.005, 0.06, 0, 0, 0, 0.088, 0.07, 0.062), pg(G.sph, hair, 0, -0.07, 0.065, 0.2, 0, 0, 0.07, 0.085, 0.05), pg(G.sph, hair, 0, -0.12, 0.07, 0.35, 0, 0, 0.05, 0.05, 0.035));
      for (const s of [1, -1]) H.push(pg(G.sph, hair, s * 0.068, 0.03, 0.045, 0, 0, 0, 0.034, 0.055, 0.05), pg(G.sph, hair, s * 0.022, 0.038, 0.106, 0, 0, s * 0.35, 0.03, 0.009, 0.012));
      // face ink: marks under the eye and on the temple
      for (const [x, y, z, rz] of [[0.058, 0.07, 0.085, 0.3], [0.064, 0.058, 0.083, -0.4], [-0.07, 0.115, 0.07, 0.2], [0.02, 0.135, 0.1, 1.5]]) H.push(pg(G.box(0.004, 0.02, 0.004), 0x1a1c20, x, y, z, 0, 0.5, rz));
      // fur collar ringing the neck and heaped on the shoulders
      const furs = [fur, furDark, 0x7a756c, 0x4a4640];
      for (let r = 0; r < 2; r++) for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + r * 0.12, rad = 0.15 + r * 0.035 + Math.sin(i * 2.7) * 0.01, x = Math.cos(a) * rad * 1.05, z = Math.sin(a) * rad * 0.72 - 0.01; BK.chest.push(pg(G.sph, furs[(i + r) % 4], x, 0.3 - r * 0.03 + (z < 0 ? 0.015 : 0) + Math.sin(i * 1.9) * 0.008, z, 0.4 * Math.sin(a), -a, 0.3 * Math.cos(a), 0.035 + (i % 3) * 0.008, 0.05, 0.03)); }
      for (const s of [1, -1]) for (let i = 0; i < 7; i++) BK.chest.push(pg(G.sph, furs[i % 4], s * (0.15 + i * 0.012), 0.285 - i * 0.004, -0.06 + i * 0.022, 0, 0, s * 0.5, 0.04, 0.045, 0.035));
      // plate-carrier vest: front and back plates, MOLLE webbing, pouch row, shoulder straps
      BK.chest.push(pg(G.box(0.34, 0.33, 0.07), nylon, 0, 0.09, 0.095), pg(G.box(0.34, 0.33, 0.07), nylon, 0, 0.09, -0.095));
      for (let r = 0; r < 4; r++) BK.chest.push(pg(G.box(0.3, 0.012, 0.012), webbing, 0, 0.18 - r * 0.035, 0.132));
      BK.chest.push(pg(G.box(0.12, 0.07, 0.012), 0x0d0e10, 0, 0.2, 0.134));
      for (let i = 0; i < 5; i++) BK.chest.push(pg(G.box(0.056, 0.085, 0.05), olive, -0.12 + i * 0.06, -0.04, 0.15), pg(G.box(0.058, 0.02, 0.054), 0x2e2d22, -0.12 + i * 0.06, 0.0, 0.15));
      for (const s of [1, -1]) BK.chest.push(pg(G.box(0.05, 0.12, 0.2), webbing, s * 0.13, 0.25, 0, 0, 0, s * 0.15), pg(G.box(0.07, 0.3, 0.18), nylon, s * 0.165, 0.08, 0));
      // tactical belt with buckle and pouches, thigh holster rig on the right
      BK.spine.push(pg(G.cyl(0.155, 0.155, 0.06, 18), webbing, 0, 0.0, 0, 0, 0, 0, 1.05, 1, 0.85), pg(G.box(0.06, 0.045, 0.02), 0x6e6e72, 0, 0.0, 0.135));
      for (const [x, z, ry] of [[0.12, 0.09, 0.5], [-0.12, 0.09, -0.5], [0.16, -0.02, 1.4], [-0.16, -0.02, -1.4], [0, -0.13, 3.14]]) BK.spine.push(pg(G.box(0.06, 0.08, 0.05), olive, x, -0.01, z, 0, ry));
      BK.thR.push(pg(G.box(0.06, 0.16, 0.07), 0x101012, -0.06, -0.14, 0.02, 0, 0, 0.05), pg(G.cyl(0.082, 0.082, 0.025, 12), webbing, 0, -0.1, 0), pg(G.cyl(0.08, 0.08, 0.025, 12), webbing, 0, -0.2, 0));
      for (const s of [1, -1]) {
        const L = s > 0 ? 'L' : 'R';
        // cargo pockets
        BK['th' + L].push(pg(G.box(0.03, 0.1, 0.09), 0x18191c, s * 0.075, -0.24, 0.0));
        // steel pauldrons, three lames, each carved with glowing runes
        for (let k = 0; k < 3; k++) {
          const y = 0.02 - k * 0.045, w = 0.1 - k * 0.006;
          BK['ua' + L].push(pg(G.sph, steel, s * 0.02, y, 0, 0, 0, s * -0.25, w, 0.05, w * 0.96));
          for (let g = 0; g < 3; g++) { const z = -0.045 + g * 0.045; BK['ua' + L].push(pg(G.box(0.006, 0.042, 0.007), glow, s * (0.099 - k * 0.006), y + 0.005, z, 0, 0, s * -0.2), pg(G.box(0.006, 0.026, 0.007), glow, s * (0.101 - k * 0.006), y + 0.014, z + 0.012, 0.7, 0, s * -0.2)); }
        }
        BK['ua' + L].push(pg(G.cyl(0.07, 0.068, 0.05, 14), nylon, 0, -0.05, 0)); // short sleeve under the plates
        // knee guards with a rune
        BK['sh' + L].push(pg(G.sph, 0x2a2c30, 0, -0.01, 0.055, 0, 0, 0, 0.068, 0.085, 0.04), pg(G.box(0.004, 0.04, 0.004), glow, 0.0, -0.005, 0.097), pg(G.box(0.004, 0.025, 0.004), glow, 0.012, 0.005, 0.096, 0, 0, 0.7));
        // heavy boots: tall shafts, laces, thick soles
        BK['sh' + L].push(pg(G.cyl(0.079, 0.072, 0.2, 16), boot, 0, -0.33, 0));
        for (let i = 0; i < 5; i++) BK['sh' + L].push(pg(G.box(0.05, 0.004, 0.006), 0x3a3a3a, 0, -0.26 - i * 0.03, 0.075, 0, 0, (i % 2 ? 0.4 : -0.4)));
        BK['ft' + L].push(pg(G.box(0.11, 0.03, 0.25), 0x0c0c0c, 0, -0.04, 0.05), pg(G.sph, boot, 0, 0.0, 0.14, 0, 0, 0, 0.058, 0.045, 0.06));
      }
      // gold watch on the left wrist
      BK.faL.push(pg(G.cyl(0.047, 0.047, 0.03, 16), gold, 0, -0.215, 0), pg(G.box(0.03, 0.006, 0.03), 0x101010, 0.0, -0.215, 0.045, Math.PI / 2));
    },
  });
  ch.cape = null; ch.braid = null; ch.capeZ = -0.15; ch.extras = [];
  ch.updateCloth = () => {};
  return ch;
};
// rune-carved bearded axe: leather-wrapped haft, iron collar, engraved blade with glowing runes
const RUNE_MAT = new THREE.MeshStandardMaterial({ color: 0x2a1a0c, emissive: 0xff7a20, emissiveIntensity: 2.2, roughness: 0.5 });
makeSword = function () {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xb4b8be, metalness: 1, roughness: 0.3, map: TEX.rock });
  const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 1.1, 10), new THREE.MeshStandardMaterial({ color: 0x4a2a18, roughness: 0.75, map: TEX.wood })); haft.position.y = 0.38; g.add(haft);
  for (let i = 0; i < 9; i++) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.04, 10), new THREE.MeshStandardMaterial({ color: 0x2a1a12, roughness: 0.6 })); w.position.y = -0.08 + i * 0.05; w.rotation.z = 0.12 * (i % 2 ? 1 : -1); g.add(w); }
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.16, 10), steel); collar.position.y = 0.88; g.add(collar);
  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.04, 0.07, 10), steel); pommel.position.y = -0.17; g.add(pommel);
  const sh = new THREE.Shape(); sh.moveTo(0, -0.07); sh.lineTo(0.09, -0.06); sh.quadraticCurveTo(0.18, -0.24, 0.34, -0.3); sh.quadraticCurveTo(0.4, -0.02, 0.35, 0.22); sh.quadraticCurveTo(0.18, 0.15, 0.09, 0.07); sh.lineTo(0, 0.07); sh.lineTo(0, -0.07);
  const head = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.01, bevelSegments: 2 }), steel); head.geometry.translate(0, 0, -0.011); head.position.set(0.025, 0.88, 0); g.add(head);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.05), steel); back.position.set(-0.05, 0.88, 0); g.add(back);
  for (const side of [1, -1]) for (const [x, y, rz, l] of [[0.17, 0.9, 0, 0.12], [0.17, 0.93, 0.7, 0.06], [0.22, 0.86, 0, 0.1], [0.24, 0.84, -0.7, 0.07], [0.27, 0.9, 0.3, 0.12], [0.13, 0.84, 1.57, 0.05]]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.008, l, 0.004), RUNE_MAT); r.position.set(x, y, side * 0.024); r.rotation.z = rz; g.add(r); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData.tip = new THREE.Vector3(0.37, 0.88, 0); g.userData.base = new THREE.Vector3(0.06, 0.8, 0);
  return g;
};
