// Procedural Phase I clones, Jedi, B1 and B2. Readable silhouettes; a Blender art pass can replace these later.
const MATS = {};
const mat = (c, o = {}) => { const k = c + JSON.stringify(o); return MATS[k] ||= new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? .55, metalness: o.m ?? .15, emissive: o.e || 0x000000, emissiveIntensity: o.ei || 0 }); };
function bone(name, parent, x, y, z, bones) { const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z); parent.add(b); bones[name] = b; return b; }
function addMesh(parent, geo, material, x, y, z, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; parent.add(m); return m;
}
function makeHuman(kind, mark) {
  const g = new THREE.Group(), bones = {};
  const hips = bone('hips', g, 0, .92, 0, bones);
  const spine = bone('spine', hips, 0, .12, 0, bones);
  const chest = bone('chest', spine, 0, .16, 0, bones);
  bone('neck', chest, 0, .16, 0, bones); const head = bone('head', bones.neck, 0, .12, 0, bones);
  const thL = bone('thL', hips, .11, -.04, 0, bones), shL = bone('shL', thL, 0, -.42, 0, bones); bone('ftL', shL, 0, -.42, .04, bones);
  const thR = bone('thR', hips, -.11, -.04, 0, bones), shR = bone('shR', thR, 0, -.42, 0, bones); bone('ftR', shR, 0, -.42, .04, bones);
  const uaL = bone('uaL', chest, .22, .1, 0, bones), faL = bone('faL', uaL, 0, -.28, 0, bones); bone('hdL', faL, 0, -.24, 0, bones);
  const uaR = bone('uaR', chest, -.22, .1, 0, bones), faR = bone('faR', uaR, 0, -.28, 0, bones); bone('hdR', faR, 0, -.24, 0, bones);
  const white = mat(0xe8e4dc, { r: .42, m: .18 }), black = mat(0x1a1a1c, { r: .7 }), trim = mat(mark, { r: .4, m: .25 });
  if (kind === 'jedi') {
    const robe = mat(0x5c3d2a, { r: .88 }), tunic = mat(0xd2c09a, { r: .82 }), skin = mat(0xc4a07a, { r: .7 });
    addMesh(chest, new THREE.BoxGeometry(.4, .36, .22), tunic, 0, .02, 0);
    addMesh(chest, new THREE.CylinderGeometry(.28, .34, .7, 10), robe, 0, -.18, -.02);
    addMesh(hips, new THREE.CylinderGeometry(.22, .3, .42, 10), robe, 0, -.16, 0);
    addMesh(head, new THREE.SphereGeometry(.125, 14, 12), skin, 0, .05, 0);
    addMesh(head, new THREE.SphereGeometry(.15, 12, 10), robe, 0, .08, -.02);
    addMesh(uaL, new THREE.CylinderGeometry(.06, .055, .28, 8), robe, 0, -.14, 0);
    addMesh(uaR, new THREE.CylinderGeometry(.06, .055, .28, 8), robe, 0, -.14, 0);
    addMesh(thL, new THREE.CylinderGeometry(.075, .07, .4, 8), robe, 0, -.2, 0);
    addMesh(thR, new THREE.CylinderGeometry(.075, .07, .4, 8), robe, 0, -.2, 0);
  } else {
    addMesh(chest, new THREE.BoxGeometry(.44, .36, .26), white, 0, .02, 0);
    addMesh(chest, new THREE.BoxGeometry(.46, .1, .28), trim, 0, .12, .01);
    addMesh(chest, new THREE.BoxGeometry(.2, .16, .3), white, 0, -.02, .02);
    addMesh(hips, new THREE.BoxGeometry(.38, .18, .24), white, 0, -.05, 0);
    addMesh(hips, new THREE.BoxGeometry(.16, .22, .12), black, 0, -.08, .1);
    const helm = addMesh(head, new THREE.SphereGeometry(.15, 16, 12), white, 0, .06, 0); helm.scale.set(1, 1.12, 1.05);
    addMesh(head, new THREE.BoxGeometry(.2, .055, .06), black, 0, .05, .125);
    addMesh(head, new THREE.BoxGeometry(.045, .12, .04), black, 0, -.01, .13);
    addMesh(head, new THREE.BoxGeometry(.24, .045, .18), trim, 0, .16, -.01);
    addMesh(head, new THREE.BoxGeometry(.05, .08, .08), trim, .14, .08, 0);
    addMesh(uaL, new THREE.SphereGeometry(.09, 10, 8), white, 0, 0, 0);
    addMesh(uaR, new THREE.SphereGeometry(.09, 10, 8), white, 0, 0, 0);
    addMesh(uaL, new THREE.CylinderGeometry(.065, .06, .26, 8), white, 0, -.14, 0);
    addMesh(uaR, new THREE.CylinderGeometry(.065, .06, .26, 8), white, 0, -.14, 0);
    addMesh(faL, new THREE.CylinderGeometry(.055, .05, .24, 8), white, 0, -.12, 0);
    addMesh(faR, new THREE.CylinderGeometry(.055, .05, .24, 8), white, 0, -.12, 0);
    addMesh(thL, new THREE.CylinderGeometry(.085, .075, .4, 8), white, 0, -.2, 0);
    addMesh(thR, new THREE.CylinderGeometry(.085, .075, .4, 8), white, 0, -.2, 0);
    addMesh(shL, new THREE.CylinderGeometry(.07, .065, .38, 8), white, 0, -.18, 0);
    addMesh(shR, new THREE.CylinderGeometry(.07, .065, .38, 8), white, 0, -.18, 0);
    addMesh(bones.ftL, new THREE.BoxGeometry(.1, .06, .2), white, 0, -.02, .04);
    addMesh(bones.ftR, new THREE.BoxGeometry(.1, .06, .2), white, 0, -.02, .04);
  }
  g.userData = { bones, kind }; scene.add(g);
  return { g, bones, kind };
}
function makeDroid(kind) {
  const g = new THREE.Group();
  if (kind === 'b1') {
    const tan = mat(0xc2a06a, { r: .48, m: .35 }), dark = mat(0x3a3228, { r: .5, m: .4 });
    addMesh(g, new THREE.CylinderGeometry(.07, .09, .7, 8), tan, 0, 1.15, 0);
    addMesh(g, new THREE.BoxGeometry(.14, .34, .2), tan, 0, 1.66, .02);
    addMesh(g, new THREE.BoxGeometry(.22, .07, .16), dark, 0, 1.7, .1);
    addMesh(g, new THREE.CylinderGeometry(.03, .03, .16, 6), dark, 0, 1.9, 0);
    addMesh(g, new THREE.CylinderGeometry(.045, .045, .7, 6), tan, .16, 1.15, 0);
    addMesh(g, new THREE.CylinderGeometry(.045, .045, .7, 6), tan, -.16, 1.15, 0);
    addMesh(g, new THREE.CylinderGeometry(.05, .06, .85, 6), tan, .08, .42, 0);
    addMesh(g, new THREE.CylinderGeometry(.05, .06, .85, 6), tan, -.08, .42, 0);
    addMesh(g, new THREE.BoxGeometry(.22, .28, .12), dark, 0, 1.2, -.14);
  } else if (kind === 'b2') {
    const blu = mat(0x6d7c88, { r: .4, m: .55 }), dark = mat(0x2a3136, { r: .45, m: .5 });
    addMesh(g, new THREE.BoxGeometry(.7, .85, .46), blu, 0, 1.15, 0);
    addMesh(g, new THREE.BoxGeometry(.38, .28, .32), blu, 0, 1.72, .04);
    addMesh(g, new THREE.BoxGeometry(.28, .08, .1), mat(0xff3a22, { e: 0xff2208, ei: 1.4 }), 0, 1.74, .16);
    addMesh(g, new THREE.BoxGeometry(.22, .7, .22), blu, .46, 1.1, 0);
    addMesh(g, new THREE.BoxGeometry(.22, .7, .22), blu, -.46, 1.1, 0);
    addMesh(g, new THREE.CylinderGeometry(.12, .14, .7, 8), dark, .18, .4, 0);
    addMesh(g, new THREE.CylinderGeometry(.12, .14, .7, 8), dark, -.18, .4, 0);
  } else {
    const metal = mat(0x4a4038, { r: .4, m: .6 });
    addMesh(g, new THREE.CylinderGeometry(.45, .55, .4, 10), metal, 0, .25, 0);
    addMesh(g, new THREE.SphereGeometry(.28, 10, 8), metal, 0, .7, 0);
    addMesh(g, new THREE.CylinderGeometry(.06, .06, .7, 8), metal, 0, .7, .4).rotation.x = PI / 2;
  }
  scene.add(g); return { g, kind };
}
function walkPose(body, t, sp) {
  if (motionApply(body, 1 / 60, sp)) return;
  const b = body.bones; if (!b) return;
  const w = Math.min(1, sp / 2.2), s = sin(t * (6 + sp));
  b.thL.rotation.x = s * .55 * w; b.thR.rotation.x = -s * .55 * w;
  b.shL.rotation.x = Math.max(0, -s) * .6 * w; b.shR.rotation.x = Math.max(0, s) * .6 * w;
  b.uaL.rotation.x = -s * .35 * w; b.uaR.rotation.x = s * .35 * w;
}
