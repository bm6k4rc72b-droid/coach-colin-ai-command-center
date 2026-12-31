// Procedural football bodies with position stances and a readable run cycle.
const SKIN = [0x6b4632, 0x8d5a3c, 0xc48a62, 0xe0b089, 0x5a3828];
function jerseyTex(team, num, name, home) {
  const T = TEAMS[team].colors;
  const bg = home ? T.pri : T.road;
  const fg = home ? T.num : T.roadNum;
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; g.font = 'bold 120px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(num), w / 2, h * 0.46);
    g.font = 'bold 28px sans-serif'; g.fillText(name.split(' ').pop().toUpperCase(), w / 2, h * 0.82);
    g.fillStyle = home ? T.sec : T.pri;
    g.fillRect(0, 18, w, 10); g.fillRect(0, h - 28, w, 10);
  });
}

function makePlayer(team, rec, home) {
  const [pos, num, name] = rec;
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: SKIN[num % SKIN.length], roughness: 0.62 });
  const jersey = new THREE.MeshStandardMaterial({ map: jerseyTex(team, num, name, home), roughness: 0.55 });
  const pants = new THREE.MeshStandardMaterial({ color: TEAMS[team].colors.pants, roughness: 0.6 });
  const helmC = TEAMS[team].colors.helm;
  const helm = new THREE.MeshPhysicalMaterial({ color: helmC, metalness: 0.35, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.12 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.4 });

  const hips = new THREE.Group(); hips.position.y = 0.92; g.add(hips);
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.24), pants); hips.add(pelvis);
  const torso = new THREE.Group(); torso.position.y = 0.28; hips.add(torso);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.28), jersey); chest.position.y = 0.16; chest.castShadow = true; torso.add(chest);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.34), jersey); pad.position.y = 0.4; torso.add(pad);
  const head = new THREE.Group(); head.position.y = 0.58; torso.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), skin); head.add(skull);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 12), helm); helmet.scale.set(1, 0.92, 1.05); helmet.position.y = 0.02; helmet.castShadow = true; head.add(helmet);
  const mask = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 10), dark); mask.position.set(0, -0.02, 0.14); mask.rotation.x = 0.4; head.add(mask);

  function limb(parent, x, mat, len, rad) {
    const p = new THREE.Group(); p.position.set(x, 0, 0); parent.add(p);
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(rad, len, 3, 6), mat); m.position.y = -len / 2; m.castShadow = true; p.add(m);
    return p;
  }
  const armL = limb(torso, -0.32, jersey, 0.28, 0.055); armL.position.y = 0.36;
  const armR = limb(torso, 0.32, jersey, 0.28, 0.055); armR.position.y = 0.36;
  const foreL = limb(armL, 0, skin, 0.26, 0.045); foreL.position.y = -0.32;
  const foreR = limb(armR, 0, skin, 0.26, 0.045); foreR.position.y = -0.32;
  const legL = limb(hips, -0.12, pants, 0.36, 0.07);
  const legR = limb(hips, 0.12, pants, 0.36, 0.07);
  const shinL = limb(legL, 0, pants, 0.34, 0.055); shinL.position.y = -0.4;
  const shinR = limb(legR, 0, pants, 0.34, 0.055); shinR.position.y = -0.4;

  g.scale.setScalar(1.55);
  const shade = new THREE.Mesh(new THREE.CircleGeometry(0.42, 12), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }));
  shade.rotation.x = -Math.PI / 2; shade.position.y = 0.02; g.add(shade);
  g.userData = { hips, torso, head, armL, armR, foreL, foreR, legL, legR, shinL, shinR, phase: Math.random() * 6 };
  scene.add(g);
  return g;
}

function posePlayer(mesh, p, t) {
  const u = mesh.userData;
  const spd = Math.hypot(p.vx, p.vz);
  const run = Math.min(1, spd / 6.5);
  u.phase += spd * 0.085 + 0.02;
  const s = Math.sin(u.phase), c = Math.cos(u.phase);
  mesh.position.set(p.x, p.y || 0, p.z);
  mesh.rotation.y = p.yaw;
  u.hips.position.y = 0.92 + Math.abs(s) * 0.03 * run;
  u.torso.rotation.x = 0.08 + run * 0.18 + (p.stance === 'drop' ? -0.05 : 0);
  u.legL.rotation.x = s * 0.85 * run;
  u.legR.rotation.x = -s * 0.85 * run;
  u.shinL.rotation.x = Math.max(0, -s) * 0.7 * run;
  u.shinR.rotation.x = Math.max(0, s) * 0.7 * run;
  u.armL.rotation.x = -s * 0.7 * run;
  u.armR.rotation.x = s * 0.7 * run;
  u.foreL.rotation.x = -0.4; u.foreR.rotation.x = -0.4;

  if (p.stance === 'stance' || p.stance === 'passset') {
    u.hips.position.y = 0.78; u.torso.rotation.x = 0.55;
    u.legL.rotation.x = -0.7; u.legR.rotation.x = -0.55;
    u.armL.rotation.x = -1.1; u.armR.rotation.x = -1.1;
    u.foreL.rotation.x = -0.8; u.foreR.rotation.x = -0.8;
  } else if (p.stance === 'backpedal') {
    u.torso.rotation.x = -0.08;
    u.legL.rotation.x = s * 0.45; u.legR.rotation.x = -s * 0.45;
    u.armL.rotation.z = 0.4; u.armR.rotation.z = -0.4;
  } else if (p.stance === 'drop') {
    u.armR.rotation.x = -1.3; u.foreR.rotation.x = -1.1;
    u.armL.rotation.x = -0.4;
  } else if (p.stance === 'throw') {
    u.armR.rotation.x = -2.2; u.foreR.rotation.x = -0.2;
    u.torso.rotation.y = -0.4;
  } else if (p.stance === 'kick') {
    u.legR.rotation.x = -1.4; u.torso.rotation.x = -0.15;
  } else if (p.stance === 'dive') {
    mesh.rotation.x = 0.9; u.armL.rotation.x = -2.2; u.armR.rotation.x = -2.2;
  }
  if (p.juke) { u.hips.rotation.z = p.juke * 0.35; }
  else u.hips.rotation.z *= 0.8;
  void t; void c;
}
