// Readable Clone Wars bodies, drawn on top of the original rig and synced to its bones.
const cwM = (c, r = .62, m = .08) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const CWV = new THREE.Vector3();
function cwAdd(p, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) { const q = new THREE.Mesh(geo, mat); q.position.set(x, y, z); q.scale.set(sx, sy, sz); q.castShadow = true; p.add(q); return q; }
function cwClear(A) { if (!A) return; if (A.cwRoot) { scene.remove(A.cwRoot); A.cwRoot.traverse(o => o.geometry && o.geometry.dispose()); } A.cwRoot = null; if (A.mesh) A.mesh.visible = true; }
function cwBone(A, name, x, y, z) { const b = A.b[name]; if (!b) return CWV.set(x, y, z); b.updateWorldMatrix(true, false); return CWV.setFromMatrixPosition(b.matrixWorld); }
function cwLook(A, kind) {
  if (!A || !A.b || !A.b.head) return; cwClear(A); if (A.mesh) A.mesh.visible = false;
  const g = A.cwRoot = new THREE.Group(); scene.add(g); g.userData.kind = kind; g.userData.actor = A;
  const skin = cwM(0xc4a07a, .68), hairA = cwM(0x3b2618, .8), hairO = cwM(0x6d4c34, .76), beard = cwM(0x5c4332, .82);
  const jedi = kind === 'anakin' || kind === 'obiwan' || kind === 'ventress' || kind === 'dooku';
  if (jedi) {
    const robe = cwM(kind === 'anakin' ? 0x2a211c : kind === 'obiwan' ? 0xcbb892 : kind === 'ventress' ? 0x1a1216 : 0x1c1410, .9);
    const tunic = cwM(kind === 'anakin' ? 0x3c2c24 : kind === 'obiwan' ? 0xe4d4b4 : 0x3a221c, .84);
    cwAdd(g, new THREE.SphereGeometry(.13, 14, 12), kind === 'ventress' ? cwM(0xe6d2c4, .6) : skin, 0, 1.58, 0).name = 'head';
    if (kind === 'anakin') { cwAdd(g, new THREE.SphereGeometry(.145, 12, 10), hairA, 0, 1.64, -.02, 1.05, .85, 1.12); cwAdd(g, new THREE.BoxGeometry(.18, .16, .08), hairA, 0, 1.52, -.1); cwAdd(g, new THREE.BoxGeometry(.05, .14, .08), hairA, -.12, 1.54, 0); cwAdd(g, new THREE.BoxGeometry(.05, .14, .08), hairA, .12, 1.54, 0); }
    else if (kind === 'obiwan') { cwAdd(g, new THREE.SphereGeometry(.14, 12, 10), hairO, 0, 1.66, -.02, 1.02, .62, 1.05); cwAdd(g, new THREE.BoxGeometry(.11, .07, .05), beard, 0, 1.5, .11); cwAdd(g, new THREE.BoxGeometry(.13, .035, .04), beard, 0, 1.55, .11); }
    else if (kind === 'ventress') cwAdd(g, new THREE.SphereGeometry(.14, 12, 8), cwM(0xf0e6dc, .7), 0, 1.66, -.01, 1, .42, 1);
    else { cwAdd(g, new THREE.SphereGeometry(.13, 12, 8), cwM(0x2a2420, .7), 0, 1.66, -.02, 1, .48, 1); cwAdd(g, new THREE.BoxGeometry(.1, .03, .04), cwM(0x1a1614, .6), 0, 1.54, .11); }
    cwAdd(g, new THREE.BoxGeometry(.34, .3, .18), tunic, 0, 1.28, 0);
    cwAdd(g, new THREE.CylinderGeometry(.22, .3, .7, 12), robe, 0, 1.02, 0);
    cwAdd(g, new THREE.BoxGeometry(.4, .72, .07), robe, 0, .95, -.16);
    for (const s of [-1, 1]) { cwAdd(g, new THREE.CylinderGeometry(.055, .05, .52, 8), robe, s * .24, 1.18, 0); cwAdd(g, new THREE.CylinderGeometry(.07, .06, .7, 8), robe, s * .1, .48, 0); }
  } else if (kind === 'clone' || kind === 'rex' || kind === 'cody') {
    const white = cwM(0xe8e4dc, .4, .22), black = cwM(0x121214, .7), mark = cwM(kind === 'cody' ? 0xd08a2a : 0x2f6fbf, .4, .25);
    cwAdd(g, new THREE.SphereGeometry(.15, 14, 12), white, 0, 1.6, 0, 1, 1.12, 1.05);
    cwAdd(g, new THREE.BoxGeometry(.2, .05, .04), black, 0, 1.58, .13);
    cwAdd(g, new THREE.BoxGeometry(.035, .1, .03), black, 0, 1.5, .14);
    cwAdd(g, new THREE.BoxGeometry(.22, .035, .16), mark, 0, 1.72, -.01);
    cwAdd(g, new THREE.BoxGeometry(.4, .34, .22), white, 0, 1.22, 0);
    cwAdd(g, new THREE.BoxGeometry(.42, .07, .24), mark, 0, 1.36, .01);
    for (const s of [-1, 1]) { cwAdd(g, new THREE.CylinderGeometry(.06, .055, .5, 8), white, s * .26, 1.16, 0); cwAdd(g, new THREE.CylinderGeometry(.075, .065, .72, 8), white, s * .1, .46, 0); }
  } else if (kind === 'b2') {
    const blu = cwM(0x6d7c88, .38, .55), eye = new THREE.MeshStandardMaterial({ color: 0xff3a22, emissive: 0xff2208, emissiveIntensity: 1.5 });
    cwAdd(g, new THREE.BoxGeometry(.28, .2, .22), blu, 0, 1.62, .02);
    cwAdd(g, new THREE.BoxGeometry(.22, .045, .03), eye, 0, 1.64, .13);
    cwAdd(g, new THREE.BoxGeometry(.5, .46, .32), blu, 0, 1.18, 0);
    for (const s of [-1, 1]) { cwAdd(g, new THREE.BoxGeometry(.14, .5, .14), blu, s * .34, 1.16, 0); cwAdd(g, new THREE.CylinderGeometry(.09, .08, .7, 8), blu, s * .12, .42, 0); }
  } else {
    const tan = cwM(kind === 'commando' ? 0x3f3c36 : 0xc4a46e, .46, .38), dark = cwM(0x2e2922, .5, .4);
    cwAdd(g, new THREE.BoxGeometry(.12, .34, .14), tan, 0, 1.68, .02);
    cwAdd(g, new THREE.BoxGeometry(.16, .05, .12), dark, 0, 1.78, .06);
    cwAdd(g, new THREE.CylinderGeometry(.012, .012, .16, 6), dark, 0, 1.94, 0);
    cwAdd(g, new THREE.BoxGeometry(.16, .38, .1), tan, 0, 1.22, 0);
    cwAdd(g, new THREE.BoxGeometry(.14, .16, .08), dark, 0, 1.2, -.1);
    for (const s of [-1, 1]) { cwAdd(g, new THREE.CylinderGeometry(.028, .024, .58, 6), tan, s * .16, 1.16, 0); cwAdd(g, new THREE.CylinderGeometry(.032, .028, .74, 6), tan, s * .07, .42, 0); }
  }
  cwSync(A);
}
function cwSync(A) {
  const g = A && A.cwRoot; if (!g) return; const p = A.pos || A.g.position; g.position.set(p.x, p.y, p.z); g.rotation.y = A.ry || 0; g.visible = !A.mesh || A.g.visible;
}
const cwFoeKind = k => k === 'berserker' || k === 'weigh' ? 'b2' : k === 'wraith' ? 'deka' : k === 'cutthroat' ? 'commando' : k === 'captain' || k === 'owl' ? 'ventress' : k === 'first' ? 'dooku' : 'b1';
function cwBossLook(A, who) { if (who === 'grievous') { if (A && A.mat && A.mat.u && A.mat.u.rageC) A.mat.u.rageC.value.setRGB(1.5, 1.55, 1.7); return; } cwLook(A, who); }
function cwHero() { const c = store.coat; return c === 'obiwan' || c === 'rex' || c === 'cody' || c === 'trooper501' || c === 'trooper212' ? c : 'anakin'; }
function cwDressLook() { if (!bodyA) return; const k = cwHero(); cwLook(bodyA, k === 'trooper501' || k === 'trooper212' ? 'clone' : k); }
function switchJedi() { dress(cwHero() === 'obiwan' ? 'anakin' : 'obiwan'); cwDressLook(); save(); toastSmall(cwHero() === 'obiwan' ? 'Obi-Wan Kenobi' : 'Anakin Skywalker'); }
{ const t0 = Actor.prototype.tick; Actor.prototype.tick = function (dt) { t0.call(this, dt); cwSync(this); }; const d0 = Actor.prototype.drop; Actor.prototype.drop = function () { cwClear(this); d0.call(this); }; }
