// The car, built in code from the same numbers the simulation reads. Fit a widebody and the arches really
// are wider; drop the springs and it really does sit lower; bolt on the big wing and it is the wing that
// the drag model is charging you for. One mesh for the shell, four for the wheels, so they can turn.
import { THREE, clamp, PI, seeded } from './core.js';
import { airy } from './core.js';
import * as BGU from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const paint = (g, c) => {
  const n = g.attributes.position.count, a = new Float32Array(n * 3), col = new THREE.Color(c);
  for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
};
const at = (g, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => { g.scale(sx, sy, sz); if (ry) g.rotateY(ry); g.translate(x, y, z); return g; };

/** The shells the garage offers. Each is a set of proportions, not a model file. */
export const SHELLS = {
  coupe: { name: 'Kessel Nine coupe', len: 4.42, cab: .52, nose: .34, tail: .30, roof: 1.30, wedge: .06, mass: 1310, wheelbase: 2.62 },
  muscle: { name: 'Cordell Brute', len: 4.92, cab: .46, nose: .40, tail: .28, roof: 1.37, wedge: .02, mass: 1620, wheelbase: 2.78 },
  hatch: { name: 'Minnow GT hatch', len: 3.96, cab: .58, nose: .26, tail: .18, roof: 1.42, wedge: .03, mass: 1150, wheelbase: 2.48 },
  sedan: { name: 'Ardent Four-door', len: 4.74, cab: .54, nose: .32, tail: .30, roof: 1.41, wedge: .04, mass: 1480, wheelbase: 2.82 },
  exotic: { name: 'Halcyon Mid-engine', len: 4.48, cab: .40, nose: .26, tail: .40, roof: 1.17, wedge: .10, mass: 1390, wheelbase: 2.66 },
  wagon:  { name: 'Mesa Estate', len: 4.84, cab: .62, nose: .32, tail: .30, roof: 1.48, wedge: .02, mass: 1560, wheelbase: 2.80 },
};

/**
 * Build the shell for a spec. Returns one merged geometry with colours baked into the points —
 * one draw call for the whole car, whatever the kit on it.
 */
export function shell(spec, shellId = 'coupe') {
  const S = SHELLS[shellId] || SHELLS.coupe, B = spec.body || {}, L = spec.look || {};
  const w = (B.width ?? 1.84), half = w / 2, len = S.len, ride = B.ride ?? .13;
  const col = L.col ?? 0x16233f, dark = 0x101216, glass = 0x0b1420, trim = 0x23262c;
  const parts = [];
  const body = y => clamp(y, 0, 1);
  // the main tub, a touch narrower at the roof so it reads as a car and not a brick
  parts.push(paint(at(box(w * .96, .52, len * .96), 0, .50 + ride, 0), col));
  parts.push(paint(at(box(w * .88, .30, len * .62), 0, .80 + ride - S.wedge, -len * .02), col));
  // cabin: a wedge of glass between the pillars
  const cabLen = len * S.cab;
  parts.push(paint(at(box(w * .80, .44, cabLen), 0, 1.04 + ride - S.wedge, -len * .03), glass));
  parts.push(paint(at(box(w * .82, .10, cabLen * .9), 0, S.roof + ride - S.wedge, -len * .03), col));
  // bonnet and boot decks
  parts.push(paint(at(box(w * .90, .10, len * S.nose), 0, .82 + ride, len * .5 - len * S.nose * .5 - .05), col));
  parts.push(paint(at(box(w * .90, .10, len * S.tail), 0, .84 + ride - S.wedge * .5, -len * .5 + len * S.tail * .5 + .05), col));
  // arches: wider with a widebody kit, and they are what the camera reads as stance
  const flare = (B.widebody ? .09 : .02);
  for (const sx of [-1, 1]) for (const sz of [1, -1]) {
    parts.push(paint(at(box(.14 + flare, .34, 1.16), sx * (half - .02 + flare * .5), .62 + ride, sz * (S.wheelbase / 2)), col));
  }
  // bumpers, sills and the splitter the aero model is charging for
  parts.push(paint(at(box(w * .98, .26, .22), 0, .40 + ride, len * .5 - .06), dark));
  parts.push(paint(at(box(w * .98, .28, .24), 0, .40 + ride, -len * .5 + .06), dark));
  for (const sx of [-1, 1]) parts.push(paint(at(box(.10, .14, len * .52), sx * (half - .04 + flare * .5), .30 + ride, 0), trim));
  if (B.splitter > 0) parts.push(paint(at(box(w * (1 + .06 * B.splitter), .035, .16 + .30 * B.splitter), 0, .24 + ride * .6, len * .5 + .06 + .12 * B.splitter), 0x15171a));
  if (B.diffuser > 0) { for (let i = -2; i <= 2; i++) parts.push(paint(at(box(.05, .16 + .10 * B.diffuser, .42 + .3 * B.diffuser), i * (w * .17), .24 + ride * .5, -len * .5 - .12), 0x15171a)); }
  // the wing, built from its uprights and its element, at the height the player paid for
  if (B.wing > .05) {
    const span = w * (B.wing > .8 ? 1.02 : .86), hgt = 1.02 + ride + (B.wing > .8 ? .22 : .02) + (B.ducktail ? -.16 : 0);
    for (const sx of [-1, 1]) parts.push(paint(at(box(.05, .26 + .22 * B.wing, .16), sx * span * .36, hgt - .14, -len * .46), trim));
    parts.push(paint(at(box(span, .035 + .02 * B.wing, .16 + .20 * B.wing), 0, hgt, -len * .47), trim));
    if (B.wing > 1.2) parts.push(paint(at(box(span, .03, .14), 0, hgt - .14, -len * .44), trim));
  }
  // mirrors, scoop and the pipes out of the back
  for (const sx of [-1, 1]) parts.push(paint(at(box(.16, .07, .10), sx * (half + .04), 1.00 + ride, cabLen * .36), trim));
  if (L.induct === 'turbo' || L.induct === 'super') parts.push(paint(at(box(w * .34, .10, len * .16), 0, .89 + ride, len * .22), dark));
  const pipes = L.cyl >= 8 ? 2 : 1;
  for (let i = 0; i < pipes; i++) for (const sx of (pipes > 1 ? [-1, 1] : [1])) parts.push(paint(at(new THREE.CylinderGeometry(.045, .05, .18, 8).rotateX(PI / 2), sx * (w * .22 + i * .1), .34 + ride, -len * .5 - .06), 0x6a6f76));
  const g = BGU.mergeGeometries(parts, false);
  g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}

/** Headlights, tail lights and the glow under the sills: drawn bright so the bloom catches them. */
export function lamps(spec, shellId = 'coupe') {
  const S = SHELLS[shellId] || SHELLS.coupe, B = spec.body || {}, w = B.width ?? 1.84, half = w / 2, len = S.len, ride = B.ride ?? .13;
  const parts = [];
  for (const sx of [-1, 1]) parts.push(paint(at(box(.34, .10, .06), sx * (half - .28), .74 + ride, len * .5 - .02), 0xfff0d0));
  for (const sx of [-1, 1]) parts.push(paint(at(box(.36, .09, .05), sx * (half - .28), .78 + ride, -len * .5 + .02), 0xff2a2a));
  const g = BGU.mergeGeometries(parts, false); g.computeVertexNormals(); return g;
}

/** A wheel: rim, spokes and a tyre whose width and sidewall come straight off the fitted tyre. */
export function wheel(tyre) {
  const rim = (tyre.rim ?? 18) * 25.4 / 1000 / 2, side = (tyre.width ?? 245) * (tyre.profile ?? 40) / 100 / 1000;
  const r = rim + side, w = (tyre.width ?? 245) / 1000;
  const parts = [];
  parts.push(paint(new THREE.CylinderGeometry(r, r, w, 20, 1).rotateZ(PI / 2), 0x0d0e10));
  parts.push(paint(new THREE.CylinderGeometry(rim, rim, w * 1.02, 18, 1).rotateZ(PI / 2), 0xb9bfc6));
  for (let i = 0; i < 6; i++) parts.push(paint(at(box(w * .9, rim * 1.7, .035), 0, 0, 0, 0, 1, 1, 1).rotateX(i * PI / 6), 0x8e949b));
  const g = BGU.mergeGeometries(parts, false); g.computeVertexNormals(); g.userData = { r };
  return g;
}

/** Put a whole car together: shell, lights, four wheels, and the colours the player chose. */
export function buildCar(spec, shellId = 'coupe', mats) {
  const grp = new THREE.Group();
  const L = spec.look || {};
  const bodyMat = mats.body.clone();
  bodyMat.roughness = L.rough ?? .28; bodyMat.metalness = L.metal ? .9 : .35;
  const g = shell(spec, shellId), mesh = new THREE.Mesh(g, bodyMat);
  mesh.castShadow = true; mesh.receiveShadow = true; grp.add(mesh);
  const lam = new THREE.Mesh(lamps(spec, shellId), mats.lamp); grp.add(lam);
  const wg = wheel(spec.drive?.tyre || { width: 245, profile: 40, rim: 18 });
  const S = SHELLS[shellId] || SHELLS.coupe, B = spec.body || {};
  const half = (B.width ?? 1.84) / 2 - .02 + (B.widebody ? .05 : 0), r = wg.userData.r;
  const wheels = [];
  for (const [i, [sx, sz]] of [[-1, 1], [1, 1], [-1, -1], [1, -1]].entries()) {
    const m = new THREE.Mesh(wg, mats.body); m.castShadow = true;
    m.position.set(sx * half, r, sz * S.wheelbase / 2); grp.add(m); wheels.push(m);
  }
  const glow = L.glow ? new THREE.Mesh(new THREE.PlaneGeometry((B.width ?? 1.84) * 1.5, S.len * 1.2).rotateX(-PI / 2),
    new THREE.MeshBasicMaterial({ color: L.glow, transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })) : null;
  if (glow) { glow.position.y = .04; grp.add(glow); }
  return { grp, mesh, lamps: lam, wheels, glow, r, shellId, spec };
}
