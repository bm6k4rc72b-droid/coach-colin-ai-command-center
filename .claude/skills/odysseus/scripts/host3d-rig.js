// The body behind host3d.mjs: one skeleton solver for every host (the built-in ones, a VRM, a GLB), the VRM and GLB
// loader with its faces, springs and toon shading, and VRMA clips. Written into the film page by host3d.mjs (imports and
// the word "export" taken off); host3d.mjs test runs the solver in Node with the same three.js.
// Built from: pixiv/three-vrm (MIT, Copyright (c) 2019-2026 pixiv Inc.): the spring bone step, the normalised bone rule,
// the VRMA track rule and the MToon shading terms, rewritten small for a film that can be drawn at any second;
// not-elm/bevy_vrm1 (MIT or Apache-2.0) and tk256ailab/vrm-viewer (MIT) as a second reading of the same format.
// Notices: vendor/host3d/NOTICES.md
import { clamp, smooth, poseAt, readVrm, readBones, readMorphs, VRM_SHAPE, OCULUS_SHAPE, ARKIT_SHAPE, MOOD_VRM, VOWELS } from './host3d-brain.js';

const PARENT = { spine: 'hips', chest: 'spine', upperChest: 'chest', neck: 'upperChest', head: 'neck', leftEye: 'head', rightEye: 'head', jaw: 'head' };
const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Little'];
for (const s of ['left', 'right']) {
  Object.assign(PARENT, { [s + 'Shoulder']: 'upperChest', [s + 'UpperArm']: s + 'Shoulder', [s + 'LowerArm']: s + 'UpperArm', [s + 'Hand']: s + 'LowerArm', [s + 'UpperLeg']: 'hips', [s + 'LowerLeg']: s + 'UpperLeg', [s + 'Foot']: s + 'LowerLeg', [s + 'Toes']: s + 'Foot' });
  for (const f of FINGERS) { const k = f === 'Thumb' ? ['Metacarpal', 'Proximal', 'Distal'] : ['Proximal', 'Intermediate', 'Distal']; PARENT[s + f + k[0]] = s + 'Hand'; PARENT[s + f + k[1]] = s + f + k[0]; PARENT[s + f + k[2]] = s + f + k[1] }
}
const ORDER = []; { const put = b => { if (ORDER.includes(b)) return; if (PARENT[b]) put(PARENT[b]); ORDER.push(b) }; put('hips'); Object.keys(PARENT).forEach(put) }
const chain = side => FINGERS.map(f => (f === 'Thumb' ? ['Metacarpal', 'Proximal', 'Distal'] : ['Proximal', 'Intermediate', 'Distal']).map(k => side + f + k));

// the solver: rest = { bone: Vector3 } in a space where the host faces +z; give it a pose, get each bone's turn from its
// rest (quaternion in that space, before its parent's turn) and where every joint ends up
// stiff: limbs like blocks, the elbow bends only where the pose cannot do without it
export function makeSolver(THREE, rest, stiff = false) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), has = b => !!rest[b];
  const up = b => { let p = PARENT[b]; while (p && !has(p)) p = PARENT[p]; return p };
  const bones = ORDER.filter(has), n = {}, W = {}, P = {}; for (const b of bones) { n[b] = Q(); W[b] = Q(); P[b] = V() }
  const e = new THREE.Euler(), m4 = new THREE.Matrix4(), q1 = Q(), q2 = Q(), I = Q();
  const basis = (u, b, q) => { const x = u.clone().normalize(), z = V().crossVectors(x, b).normalize(), y = V().crossVectors(z, x); return q.setFromRotationMatrix(m4.makeBasis(x, y, z)) };
  const orth = (v, u) => v.clone().addScaledVector(u, -v.dot(u)).normalize();
  const spine = ['spine', 'chest', 'upperChest'].filter(has), neck = ['neck', 'head'].filter(has);
  // limbs: rest directions, lengths and which way they bend
  const limb = (a, b, c, bend) => { if (!has(a) || !has(b) || !has(c)) return null; const u0 = V().subVectors(rest[b], rest[a]), u1 = V().subVectors(rest[c], rest[b]), l0 = u0.length(), l1 = u1.length(); if (l0 < 1e-6 || l1 < 1e-6) return null; u0.normalize(); u1.normalize(); const b0 = orth(bend, u0), N0 = V().crossVectors(u0, b0); return { a, b, c, l0, l1, u0, u1, r0: basis(u0, b0, Q()).invert(), r1: basis(u1, V().crossVectors(N0, u1), Q()).invert() } };
  const arm = {}, leg = {}, hand = {};
  for (const [k, s, sg] of [['L', 'left', 1], ['R', 'right', -1]]) {
    arm[k] = limb(s + 'UpperArm', s + 'LowerArm', s + 'Hand', V(0, 0, 1)); leg[k] = limb(s + 'UpperLeg', s + 'LowerLeg', s + 'Foot', V(0, 0, -1));
    if (arm[k]) { const H = rest[s + 'Hand'], mid = rest[s + 'MiddleProximal'] || rest[s + 'IndexProximal'], f0 = mid ? V().subVectors(mid, H).normalize() : arm[k].u1.clone(); let n0 = orth(Math.abs(f0.y) > 0.8 ? V(-sg, 0, 0) : V(0, -1, 0), f0);
      const ix = rest[s + 'IndexProximal'], lt = rest[s + 'LittleProximal'] || rest[s + 'RingProximal']; if (ix && lt && ix.distanceTo(lt) > 1e-4) { const ac = V().subVectors(ix, lt), g = orth(V().crossVectors(f0, ac).multiplyScalar(sg), f0); if (g.dot(n0) > 0.2) n0 = g } // the palm as the knuckles say
      const dirs = chain(s).map(c => { const d = c.map((b, i) => has(b) ? (has(c[i + 1]) ? V().subVectors(rest[c[i + 1]], rest[b]) : null) : null); for (let i = 1; i < 3; i++) if (!d[i] && d[i - 1]) d[i] = d[i - 1].clone(); return c.map((b, i) => has(b) ? (d[i] && d[i].lengthSq() > 1e-10 ? d[i].clone().normalize() : f0.clone()) : null) });
      const tip = f => { const c = chain(s)[f].filter(has), l = c[c.length - 1], q = c[c.length - 2] || s + 'Hand'; return l ? rest[l].distanceTo(H) + rest[l].distanceTo(rest[q]) * (c.length > 1 ? 1 : 0.9) : 0 };
      hand[k] = { len: Math.max(tip(1), tip(2), 0.2 * (arm[k].l0 + arm[k].l1)), f0, n0, r: basis(f0, n0, Q()).invert(), fingers: chain(s).map((c, fi) => ({ c, axis: fi === 0 ? c.map((b, i) => dirs[0][i] && V().crossVectors(dirs[0][i], f0.clone().addScaledVector(n0, 0.9).normalize()).normalize()) : c.map(() => V().crossVectors(f0, n0).normalize()) })) } }
  }
  const eyes = has('leftEye') && has('rightEye') ? rest.leftEye.clone().add(rest.rightEye).multiplyScalar(0.5) : null;
  const armLen = arm.L ? arm.L.l0 + arm.L.l1 : 0.5, legLen = leg.L ? leg.L.l0 + leg.L.l1 : 0.8;
  const hipsPos = V(), knees = {}, elbows = {};
  const place = b => { const p = up(b); if (!p) { W[b].copy(n[b]); P[b].copy(rest[b]).add(hipsPos); return } W[b].copy(W[p]).multiply(n[b]); P[b].copy(rest[b]).sub(rest[p]).applyQuaternion(W[p]).add(P[p]) };
  const eul = (q, x, y, z) => q.setFromEuler(e.set(x, y, z, 'YXZ'));
  // base: an optional clip { bone: quaternion, hips: Vector3 } the pose is laid over
  function solve(p, o = {}) {
    const base = o.base || null, chin = o.chin, view = o.view || null, from = b => base && base[b] ? n[b].copy(base[b]) : n[b].identity();
    hipsPos.set(p.hips.x * legLen, p.hips.y * legLen, p.hips.z * legLen); if (base && base.move) hipsPos.add(base.move);
    const k = base ? 0.35 : 1;
    for (const b of bones) {
      if (b === 'hips') { from(b).multiply(eul(q1, p.hips.rx * k, p.hips.ry * k, p.hips.rz * k)) }
      else if (spine.includes(b)) { const s = k / spine.length; from(b).multiply(eul(q1, p.spine.rx * s, p.spine.ry * s, p.spine.rz * s)) }
      else if (neck.includes(b)) { const s = neck.length === 1 ? 1 : b === 'neck' ? 0.38 : 0.62, c = base ? 0.8 : 1; from(b).multiply(eul(q1, p.head.rx * s * c, p.head.ry * s * c, p.head.rz * s * c)) }
      else if (/Shoulder$/.test(b)) { const L = b[0] === 'l', a = p.arms[L ? 'L' : 'R']; from(b).multiply(eul(q1, 0, 0, (L ? 1 : -1) * (0.3 * a.s + p.shoulder * 0.35 + 0.1 * clamp(a.p[1] + 0.4)))) }
      else if (arm.L && /UpperArm$|LowerArm$|Hand$/.test(b) && !/Thumb|Index|Middle|Ring|Little/.test(b)) { if (arm[b[0] === 'l' ? 'L' : 'R']) { if (/UpperArm$/.test(b)) reach(b[0] === 'l' ? 'L' : 'R', p, base, chin, view); continue } from(b) }
      else if (/UpperLeg$|LowerLeg$|Foot$/.test(b) && leg[b[0] === 'l' ? 'L' : 'R']) { if (/UpperLeg$/.test(b)) stand(b[0] === 'l' ? 'L' : 'R', base); continue }
      else if (/(Thumb|Index|Middle|Ring|Little)/.test(b)) { const s = b[0] === 'l' ? 'L' : 'R', H = hand[s]; from(b); if (H) { const fi = FINGERS.findIndex(f => b.includes(f)), i = H.fingers[fi].c.indexOf(b), ax = H.fingers[fi].axis[i], c = p.arms[s].c[fi]; if (ax) { const w = base ? p.arms[s].g || 0 : 1; q1.setFromAxisAngle(ax, c * (fi === 0 ? [0.35, 0.6, 0.7][i] : [1.35, 1.65, 1.15][i])); base ? n[b].slerp(q1, w) : n[b].copy(q1) } } }
      else from(b);
      place(b);
    }
    return { n, W, P, hips: hipsPos, elbows, knees };
  }
  // view: what the lens sees { d: its distance, side: half the width at distance 1 with the margin off, low: the bottom edge }.
  // A gesture that would leave the frame folds: the hand comes in and forward, the fingers turn to the lens, the elbow drops.
  // A view may also have x0, turn and cam (the host's place, its turn and the camera's place), and lo and hi (its own part of
  // the picture, -1 to 1). Several views: the hands stay inside all of them, so a cut never moves them.
  function reach(k, p, base, chin, view) {
    const L = arm[k], s = k === 'L' ? 1 : -1, H = hand[k], trunk = up(L.a), Wc = W[spine[spine.length - 1]] || W[trunk] || I, len = L.l0 + L.l1;
    n[L.a].identity(); place(L.a); const S = P[L.a].clone(), dir = v => V(s * v[0], v[1], v[2]).applyQuaternion(Wc);
    const raw = p.arms[k], fold = q => q ? { ...raw, p: [raw.p[0] * (1 - q) - 0.25 * q, raw.p[1] - 0.04 * q, raw.p[2] + 0.3 * q * Math.abs(raw.p[0])], f: [raw.f[0] * (1 - q) - 0.3 * q, raw.f[1], raw.f[2] + 0.8 * q * Math.abs(raw.f[0])], e: [raw.e[0] * (1 - q), raw.e[1] - 0.8 * q, raw.e[2]] } : raw;
    const bent = a => {
    const T = S.clone().add(dir(a.p).multiplyScalar(len)); if (a.chin > 0 && chin && has('head')) { const C = chin.clone().sub(rest.head).applyQuaternion(W.head).add(P.head).add(dir([a.p[0], a.p[1] * 1.1, 0.1]).multiplyScalar(len)); T.lerp(C, a.chin) }
    const d = T.clone().sub(S); let D = d.length(); const far = len * 0.985; if (stiff) { const b = a.b || 0; D += (Math.max(D, far * 0.98) - D) * (1 - b) } const near = Math.abs(L.l0 - L.l1) + len * 0.08; if (D > far) { D = far } if (D < near) D = near; d.normalize(); T.copy(S).addScaledVector(d, D);
    const pole = orth(dir(a.e), d), ca = clamp((L.l0 * L.l0 + D * D - L.l1 * L.l1) / (2 * L.l0 * D), -1, 1), E = S.clone().addScaledVector(d, L.l0 * ca).addScaledVector(pole, L.l0 * Math.sqrt(1 - ca * ca)); return { a, T, E, pole } };
    let g = bent(raw);
    if (view) {
      const views = (Array.isArray(view) ? view : [view]).map(q => { const lo = q.lo ?? -1, hi = q.hi ?? 1, a = q.turn || 0; return { ...q, x0: (q.x0 || 0) - (q.cam || 0), c: Math.cos(a), s: Math.sin(a), mid: (lo + hi) / 2, half: (hi - lo) / 2 } });
      const at = (v, pad) => { let r = 0; for (const q of views) { const low = smooth((q.low - 0.03 - v.y) / 0.1), w = (q.d - (v.z * q.c - v.x * q.s)) * q.side; r = Math.max(r, (Math.abs((q.x0 + v.x * q.c + v.z * q.s) / w - q.mid) + pad / w) / (q.half * (1 + 2.5 * low))) } return r };
      const spread = g => { const f = dir(g.a.f).normalize(), w = V().crossVectors(f, orth(dir(g.a.n), f)), h = H.len; let r = Math.max(at(g.E, len * 0.1), at(g.T.clone().addScaledVector(f, h), h * 0.12)); for (const z of stiff ? [-0.7, 0.7] : [-0.42, 0.42]) r = Math.max(r, at(g.T.clone().addScaledVector(f, h * 0.5).addScaledVector(w, h * z), 0)); return r };
      const r0 = spread(g), knee = 0.82; if (r0 > knee) { const want = knee + (1 - knee) * (1 - Math.exp((knee - r0) / (1 - knee))); let lo = 0, hi = 1; for (let i = 0; i < 16; i++) { const q = (lo + hi) / 2; if (spread(bent(fold(q))) > want) lo = q; else hi = q } g = bent(fold(hi)) } }
    const { a, T, E, pole } = g;
    const u = E.clone().sub(S).normalize(), v = T.clone().sub(E).normalize(), bend = pole.clone().negate(), b1 = orth(bend, u), N = V().crossVectors(u, b1);
    const Wu = basis(u, b1, Q()).multiply(L.r0), Wl = basis(v, V().crossVectors(N, v), Q()).multiply(L.r1), f = dir(a.f).normalize(), pal = orth(dir(a.n), f), Wh = basis(f, pal, Q()).multiply(H.r);
    { // half of the wrist's twist goes into the forearm, as skin does (a block on a hinge keeps its sides straight)
      const r = Wl.clone().invert().multiply(Wh); const t = r.x * L.u1.x + r.y * L.u1.y + r.z * L.u1.z; let g = 2 * Math.atan2(t, r.w); if (g > Math.PI) g -= 2 * Math.PI; if (g < -Math.PI) g += 2 * Math.PI; Wl.multiply(q1.setFromAxisAngle(L.u1, clamp(g, -2, 2) * (stiff ? 0 : 0.55))) }
    const set = (b, w) => { const pr = up(b); n[b].copy(W[pr] || I).invert().multiply(w) };
    set(L.a, Wu); if (base && base[L.a]) { q2.copy(n[L.a]); n[L.a].copy(base[L.a]).slerp(q2, a.g || 0) } place(L.a);
    set(L.b, Wl); if (base && base[L.b]) { q2.copy(W[L.a]).invert(); n[L.b].copy(base[L.b]).slerp(Wu.clone().invert().multiply(Wl), a.g || 0) } place(L.b);
    set(L.c, Wh); if (base && base[L.c]) n[L.c].copy(base[L.c]).slerp(Wl.clone().invert().multiply(Wh), a.g || 0); place(L.c);
    elbows[k] = { hinge: N };
  }
  function stand(k, base) {
    const L = leg[k]; if (base && base[L.a]) { for (const b of [L.a, L.b, L.c]) { n[b].copy(base[b] || I); place(b) } return }
    n[L.a].identity(); place(L.a); const S = P[L.a].clone(), T = rest[L.c].clone(), d = T.clone().sub(S); let D = Math.min(d.length(), (L.l0 + L.l1) * 0.9995); d.normalize(); const pole = orth(V((k === 'L' ? 1 : -1) * 0.12, 0, 1), d), ca = clamp((L.l0 * L.l0 + D * D - L.l1 * L.l1) / (2 * L.l0 * D), -1, 1), E = S.clone().addScaledVector(d, L.l0 * ca).addScaledVector(pole, L.l0 * Math.sqrt(1 - ca * ca)); T.copy(S).addScaledVector(d, D);
    const u = E.clone().sub(S).normalize(), v = T.sub(E).normalize(), b1 = orth(pole.clone().negate(), u), N = V().crossVectors(u, b1);
    n[L.a].copy(W[up(L.a)] || I).invert().multiply(basis(u, b1, Q()).multiply(L.r0)); place(L.a); n[L.b].copy(W[L.a]).invert().multiply(basis(v, V().crossVectors(N, v), Q()).multiply(L.r1)); place(L.b); n[L.c].copy(W[L.b]).invert(); place(L.c); knees[k] = { hinge: N };
  }
  return { solve, bones, rest, armLen, legLen, eyes, has, W, P };
}

// ---------- VRM spring bones: hair, skirts, ears ----------
// The step is the one three-vrm (MIT, pixiv Inc.) uses: carry on, pull back to the rest direction, gravity, keep the length, push out of colliders
export function makeSprings(THREE, vrm, nodes, root) {
  const V = () => new THREE.Vector3(), joints = [], a = V(), b = V(), c = V(), nx = V(), M = new THREE.Matrix4(), MI = new THREE.Matrix4(), seen = new Set(), PRIOR = new Map();
  const groups = vrm.groups.map(g => g.filter(k => nodes[k.node]).map(k => ({ node: nodes[k.node], a: V().fromArray(k.a), b: k.b ? V().fromArray(k.b) : null, r: k.r })));
  const add = (bone, child, s, g, centre) => { if (!bone || seen.has(bone)) return; seen.add(bone); joints.push({ bone, child, s, dir: V().fromArray(s.dir).normalize(), cols: g.flatMap(i => groups[i] || []), centre, cur: V(), prev: V() }) };
  for (const s of vrm.springs) { const ce = s.centre !== undefined ? nodes[s.centre] : null; if (s.joints) for (let i = 0; i + 1 < s.joints.length; i++) add(nodes[s.joints[i].node], nodes[s.joints[i + 1].node], s.joints[i], s.groups, ce); else if (nodes[s.root]) nodes[s.root].traverse(n => { if (n.isBone || !n.isMesh) add(n, n.children.find(k => !k.isMesh) || null, s.all, s.groups, ce) }) }
  const depth = n => { let d = 0; for (; n; n = n.parent) d++; return d }; for (const j of joints) PRIOR.set(j, depth(j.bone)); joints.sort((p, q) => PRIOR.get(p) - PRIOR.get(q));
  root.updateMatrixWorld(true);
  for (const j of joints) { j.q0 = j.bone.quaternion.clone(); j.m0 = j.bone.matrix.clone(); j.tail = j.child ? j.child.position.clone() : j.bone.position.clone().normalize().multiplyScalar(0.07); if (j.tail.lengthSq() < 1e-10) j.tail.set(0, -0.01, 0); j.axis = j.tail.clone().normalize() }
  const toWorld = (j, v) => j.centre ? v.applyMatrix4(j.centre.matrixWorld) : v, toCentre = (j, v) => j.centre ? v.applyMatrix4(MI.copy(j.centre.matrixWorld).invert()) : v;
  const refresh = j => { if (j.bone.parent) { j.bone.parent.updateWorldMatrix(false, false); } j.bone.updateMatrix(); j.bone.matrixWorld.multiplyMatrices(j.bone.parent.matrixWorld, j.bone.matrix) };
  const reset = () => { root.updateMatrixWorld(true); for (const j of joints) { j.bone.quaternion.copy(j.q0); refresh(j); toCentre(j, a.copy(j.tail).applyMatrix4(j.bone.matrixWorld)); j.cur.copy(a); j.prev.copy(a) } };
  const move = dt => { root.updateMatrixWorld(true); for (const j of joints) {
    j.bone.quaternion.copy(j.q0); refresh(j); const pos = b.setFromMatrixPosition(j.bone.matrixWorld), len = a.copy(j.tail).applyMatrix4(j.bone.matrixWorld).distanceTo(pos); M.copy(j.bone.matrixWorld);
    nx.copy(j.cur).add(c.subVectors(j.cur, j.prev).multiplyScalar(1 - j.s.drag)); toWorld(j, nx); nx.addScaledVector(c.copy(j.axis).transformDirection(M), j.s.stiff * dt).addScaledVector(j.dir, j.s.grav * dt);
    nx.sub(pos).normalize().multiplyScalar(len).add(pos);
    for (const k of j.cols) { const A = k.node.localToWorld(a.copy(k.a)); if (k.b) { const B = k.node.localToWorld(k.tmp || (k.tmp = V()).copy(k.b)); B.copy(k.b); k.node.localToWorld(B); const ab = B.sub(A), u = clamp(c.subVectors(nx, A).dot(ab) / Math.max(1e-9, ab.lengthSq())); A.addScaledVector(ab, u) } const gap = k.r + j.s.hit, d = c.subVectors(nx, A), l = d.length(); if (l < gap && l > 1e-6) { nx.addScaledVector(d, (gap - l) / l); nx.sub(pos).normalize().multiplyScalar(len).add(pos) } }
    j.prev.copy(j.cur); j.cur.copy(toCentre(j, a.copy(nx)));
    point(j, nx, M) } };
  const point = (j, at, m) => { const l = c.copy(at).applyMatrix4(MI.copy(m).invert()).normalize(); j.bone.quaternion.setFromUnitVectors(j.axis, l).premultiply(j.q0); refresh(j) };
  const show = () => { root.updateMatrixWorld(true); for (const j of joints) { j.bone.quaternion.copy(j.q0); refresh(j); M.copy(j.bone.matrixWorld); point(j, toWorld(j, nx.copy(j.cur)), M) } };
  return { count: joints.length, reset, move, show, save: () => Float64Array.from(joints.flatMap(j => [j.cur.x, j.cur.y, j.cur.z, j.prev.x, j.prev.y, j.prev.z])), load: s => joints.forEach((j, i) => { j.cur.fromArray(s, i * 6); j.prev.fromArray(s, i * 6 + 3) }) };
}

// ---------- VRMA: a motion clip on the humanoid ----------
export function makeClip(THREE, gltf) {
  const j = gltf.parser.json, x = j.extensions && j.extensions.VRMC_vrm_animation, hb = x && x.humanoid && x.humanoid.humanBones; if (!hb || !gltf.animations.length) return null;
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), clip = gltf.animations[0], def = j.animations[0].channels, A = [], byNode = {}; for (const [n, b] of Object.entries(hb)) if (b && b.node !== undefined) byNode[b.node] = n;
  return Promise.all(Object.values(hb).filter(b => b && b.node !== undefined).map(async b => [b.node, await gltf.parser.getDependency('node', b.node)])).then(list => {
    gltf.scene.updateMatrixWorld(true); const node = Object.fromEntries(list), world = o => o ? o.getWorldQuaternion(Q()) : Q(); let hipY = 1, hipRest = V();
    if (hb.hips) { node[hb.hips.node].getWorldPosition(hipRest); hipY = hipRest.y || 1 }
    const boneParent = b => { let p = PARENT[b]; while (p && !hb[p]) p = PARENT[p]; return p ? node[hb[p].node] : (hb.hips ? node[hb.hips.node].parent : null) };
    clip.tracks.forEach((t, i) => { const c = def[i]; if (!c) return; const b = byNode[c.target.node]; if (!b) return; const o = node[c.target.node], it = t.createInterpolant(); if (c.target.path === 'rotation') A.push({ b, it, pw: world(boneParent(b)), cw: world(o).invert() }); else if (c.target.path === 'translation' && b === 'hips') A.push({ b, it, move: true, m: o.parent ? o.parent.matrixWorld.clone() : new THREE.Matrix4() }) });
    const D = Math.max(0.1, clip.duration), tmp = Q();
    const raw = (t, scaleTo, out, w) => { for (const k of A) { const v = k.it.evaluate(clamp(t, 0, D)); if (k.move) { const p = V().fromArray(v).applyMatrix4(k.m).sub(hipRest).multiplyScalar(scaleTo / hipY); out.move ? out.move.lerp(p, w) : out.move = p } else { tmp.fromArray(v).normalize().premultiply(k.pw).multiply(k.cw); out[k.b] ? out[k.b].slerp(tmp, w) : out[k.b] = tmp.clone() } } };
    return { seconds: D, bones: new Set(A.map(a => a.b)), at(t, hipsHeight) { const out = {}, u = ((t % D) + D) % D, fade = Math.min(0.5, D / 4); raw(u, hipsHeight, out, 1); if (u > D - fade && t >= 0) raw(0, hipsHeight, out, smooth((u - D + fade) / fade)); return out } }; // the seam is eased into the first frame
  });
}

// ---------- toon shading in the manner of MToon ----------
function toonMaterial(THREE, src, t, tex) {
  const m = new THREE.MeshLambertMaterial({ map: src.map || null, color: src.color ? src.color.clone() : new THREE.Color(1, 1, 1), normalMap: src.normalMap || null, emissive: src.emissive ? src.emissive.clone() : new THREE.Color(0), emissiveMap: src.emissiveMap || null, emissiveIntensity: src.emissiveIntensity ?? 1, transparent: src.transparent, opacity: src.opacity, alphaTest: src.alphaTest, side: src.side, depthWrite: src.depthWrite, vertexColors: src.vertexColors });
  if (src.normalScale) m.normalScale.copy(src.normalScale); m.name = src.name;
  const U = { uShade: { value: new THREE.Color().setRGB(...t.shade) }, uShift: { value: t.shift }, uToony: { value: clamp(t.toony, 0, 0.995) }, uShadeMap: { value: tex || null }, uRim: { value: new THREE.Color().setRGB(...(t.rim || [0, 0, 0])) }, uRimPow: { value: Math.max(0.1, t.rimPow || 5) }, uRimLift: { value: t.rimLift || 0 } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uShade, uRim; uniform float uShift, uToony, uRimPow, uRimLift; uniform sampler2D uShadeMap;\nfloat toonLit = 0.0; vec3 toonTint = vec3(0.0); vec3 toonShade = vec3(0.0);`)
      .replace('#include <lights_lambert_pars_fragment>', `varying vec3 vViewPosition; struct LambertMaterial { vec3 diffuseColor; float specularStrength; };
void RE_Direct_Toon(const in IncidentLight l, const in vec3 gp, const in vec3 gn, const in vec3 gv, const in vec3 gc, const in LambertMaterial mt, inout ReflectedLight r){ float d = dot(gn, l.direction) + uShift; float s = clamp((d + 1.0 - uToony) / max(1e-4, 2.0 - 2.0 * uToony), 0.0, 1.0); vec3 c = l.color / 3.2; float p = max(c.r, max(c.g, c.b)); toonLit += s * p; toonTint += s * c; }
void RE_Ind_Toon(const in vec3 irradiance, const in vec3 gp, const in vec3 gn, const in vec3 gv, const in vec3 gc, const in LambertMaterial mt, inout ReflectedLight r){}
#define RE_Direct RE_Direct_Toon
#define RE_IndirectDiffuse RE_Ind_Toon`)
      .replace('#include <opaque_fragment>', `toonShade = uShade${tex ? ' * texture2D(uShadeMap, vMapUv).rgb' : (src.map ? ' * texture2D(map, vMapUv).rgb' : '')};
vec3 tint = toonLit > 1e-4 ? toonTint / toonLit : vec3(1.0); vec3 warm = mix(vec3(1.0), tint, 0.5);
outgoingLight = mix(toonShade * 0.96, diffuseColor.rgb * warm, min(toonLit, 1.0)) + totalEmissiveRadiance;
float fr = pow(clamp(1.0 - dot(normalize(vViewPosition), normalize(normal)) + uRimLift, 0.0, 1.0), uRimPow); outgoingLight += uRim * fr * 0.8;
#include <opaque_fragment>`) };
  m.customProgramCacheKey = () => 'toon' + (tex ? 1 : 0) + (src.map ? 1 : 0); return m;
}
function outline(THREE, mesh, t) {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(...t.lineCol), side: THREE.BackSide, map: mesh.material.map || null, alphaTest: mesh.material.alphaTest || 0 });
  m.onBeforeCompile = s => { s.uniforms.uW = { value: t.line }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uW;').replace('#include <morphtarget_vertex>', '#include <morphtarget_vertex>\ntransformed += normalize(normal) * uW;'); if (m.map) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.a *= texture2D(map, vMapUv).a;') };
  m.customProgramCacheKey = () => 'line' + (m.map ? 1 : 0);
  const o = mesh.isSkinnedMesh ? new THREE.SkinnedMesh(mesh.geometry, m) : new THREE.Mesh(mesh.geometry, m); if (mesh.isSkinnedMesh) o.bind(mesh.skeleton, mesh.bindMatrix); if (mesh.morphTargetInfluences) { o.morphTargetInfluences = mesh.morphTargetInfluences; o.morphTargetDictionary = mesh.morphTargetDictionary } o.frustumCulled = false; o.userData.line = true; return o;
}

// ---------- a host from a file ----------
// VRM 1.0 node constraints (VRMC_node_constraint 1.0): twist bones that copy part of another bone's roll or turn, and
// sleeves and shoulders that aim at the arm. The rules as three-vrm works them out.
export function makeConstraints(THREE, json, nodes) {
  const AX = { X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1], PositiveX: [1, 0, 0], NegativeX: [-1, 0, 0], PositiveY: [0, 1, 0], NegativeY: [0, -1, 0], PositiveZ: [0, 0, 1], NegativeZ: [0, 0, -1] }, by = new Map(), Q = () => new THREE.Quaternion(), V = () => new THREE.Vector3();
  (json.nodes || []).forEach((n, i) => { const c = n.extensions && n.extensions.VRMC_node_constraint && n.extensions.VRMC_node_constraint.constraint, kind = c && ['roll', 'aim', 'rotation'].find(k => c[k]); if (!kind || !nodes[i] || !nodes[c[kind].source]) return; const d = c[kind], src = nodes[d.source]; by.set(i, { kind, o: nodes[i], src, from: d.source, w: d.weight === undefined ? 1 : d.weight, axis: new THREE.Vector3(...(AX[d.rollAxis || d.aimAxis || 'X'] || AX.X)), rest: nodes[i].quaternion.clone(), srcRest: src.quaternion.clone() }) });
  const order = [], seen = new Set(), visit = i => { if (seen.has(i)) return; seen.add(i); const c = by.get(i); if (!c) return; visit(c.from); order.push(c) }; for (const i of by.keys()) visit(i);
  const q = Q(), p = Q(), r = Q(), a = V(), b = V();
  return { count: order.length, apply() { for (const c of order) {
    if (c.kind === 'aim') { c.o.parent.updateWorldMatrix(true, false); c.o.parent.getWorldQuaternion(p); c.src.getWorldPosition(a); c.o.getWorldPosition(b); b.subVectors(a, b).normalize(); a.copy(c.axis).applyQuaternion(c.rest).applyQuaternion(p); q.setFromUnitVectors(a, b); r.copy(p).invert().multiply(q).multiply(p).multiply(c.rest) }
    else if (c.kind === 'rotation') r.copy(c.rest).multiply(q.copy(c.srcRest).invert()).multiply(c.src.quaternion);
    else { q.copy(c.rest).invert().multiply(c.src.quaternion).multiply(p.copy(c.srcRest).invert()).multiply(c.rest); a.copy(c.axis).applyQuaternion(q); p.setFromUnitVectors(c.axis, a).invert(); r.copy(c.rest).multiply(p).multiply(q) }
    c.o.quaternion.copy(c.rest).slerp(r, c.w) } } };
}
export async function loadHost(THREE, gltf, o = {}) {
  const json = gltf.parser.json, vrm = readVrm(json), scene = gltf.scene, root = new THREE.Group(), turn = new THREE.Group(); root.add(turn); turn.add(scene);
  const nodes = await gltf.parser.getDependencies('node'), plain = vrm ? null : readBones(json), bones = vrm ? vrm.bones : plain.bones, morphs = readMorphs(json), jaw = vrm ? (vrm.bones.jaw ?? null) : plain.jaw;
  const meshesOf = n => { const l = []; if (n) { if (n.isMesh) l.push(n); else for (const c of n.children) if (c.isMesh && c.name.startsWith(n.name)) l.push(c); if (!l.length) for (const c of n.children) if (c.isMesh) l.push(c) } return l.filter(x => x.morphTargetInfluences) };
  for (const i of (vrm ? vrm.hide : [])) if (nodes[i]) nodes[i].visible = false;
  scene.traverse(m => { if (m.isMesh) { m.frustumCulled = false; m.castShadow = true; m.receiveShadow = !vrm } });
  if (vrm) { // toon
    const made = new Map(), idx = new Map(), lines = []; for (const [obj, a] of gltf.parser.associations) if (a && a.materials !== undefined && obj.isMaterial) idx.set(obj, a.materials);
    const mats = new Map(); scene.traverse(m => { if (m.isMesh) mats.set(m, m.material) });
    for (const [mesh, mat] of mats) { let i = idx.get(mat); if (i === undefined) i = (json.materials || []).findIndex(k => k.name && k.name === mat.name); const t = vrm.toon[i] || { shade: mat.color ? [mat.color.r * 0.78, mat.color.g * 0.72, mat.color.b * 0.78] : [0.7, 0.65, 0.7], shift: 0, toony: 0.85, line: 0 };
      if (!made.has(mat)) { let tex = null; if (t.shadeTex !== undefined && t.shadeTex !== null) try { tex = await gltf.parser.getDependency('texture', t.shadeTex); tex = tex.clone(); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.needsUpdate = true } catch { tex = null } made.set(mat, toonMaterial(THREE, mat, t, mat.map ? tex : null)) }
      mesh.material = made.get(mat); mesh.castShadow = !mat.transparent; mesh.receiveShadow = false; if (t.line > 0 && !mat.transparent) lines.push([mesh, t]) }
    for (const [mesh, t] of lines) mesh.parent.add(outline(THREE, mesh, t));
  } else scene.traverse(m => { if (m.isMesh && m.material && 'envMapIntensity' in m.material) m.material.envMapIntensity = 0.7 });
  // which way it faces: VRM 0.x looks to -z by its own rule; a GLB by where its left arm is
  scene.updateMatrixWorld(true); const wp = i => nodes[i].getWorldPosition(new THREE.Vector3()); const la = bones.leftUpperArm ?? bones.leftUpperLeg, ra = bones.rightUpperArm ?? bones.rightUpperLeg;
  if (la !== undefined && ra !== undefined ? wp(la).x < wp(ra).x : vrm && vrm.version === '0.x') turn.rotation.y = Math.PI;
  // size: a person of 1.6 whatever the file's units are
  const box = new THREE.Box3(), hull = () => { root.updateMatrixWorld(true); box.makeEmpty(); scene.traverse(m => { if (m.isMesh && m.visible && !m.userData.line) { if (m.isSkinnedMesh) m.computeBoundingBox(); const b = m.isSkinnedMesh ? m.boundingBox : (m.geometry.computeBoundingBox(), m.geometry.boundingBox); box.union(b.clone().applyMatrix4(m.matrixWorld)) } }); return box }; hull();
  const k = 1.6 / Math.max(1e-6, box.max.y - box.min.y); turn.scale.setScalar(k); hull(); turn.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, 0); if (bones.hips !== undefined) { root.updateMatrixWorld(true); const h = wp(bones.hips); turn.position.x -= h.x; turn.position.z -= h.z } else turn.position.z = -(box.min.z + box.max.z) / 2; hull();
  const rest = {}, Q0 = {}, QP = {}; root.updateMatrixWorld(true);
  for (const [b, i] of Object.entries(bones)) if (nodes[i] && (PARENT[b] || b === 'hips')) { rest[b] = wp(i); Q0[b] = nodes[i].getWorldQuaternion(new THREE.Quaternion()); QP[b] = nodes[i].parent.getWorldQuaternion(new THREE.Quaternion()).invert() }
  const solver = rest.head || rest.hips || rest.leftUpperArm ? makeSolver(THREE, rest) : null, top = box.max.y, headY = rest.head ? rest.head.y : top * 0.86, eyeY = solver && solver.eyes ? solver.eyes.y : headY + (top - headY) * 0.42;
  const chin = new THREE.Vector3(rest.head ? rest.head.x : 0, headY - (eyeY - headY) * 0.05, (rest.head ? rest.head.z : 0) + (top - headY) * 0.42);
  const ties = makeConstraints(THREE, json, nodes), springs = vrm && vrm.springs.length ? makeSprings(THREE, vrm, nodes, root) : null;
  // the face: which shapes to drive
  const weights = new Map(), put = (binds, w) => { if (Math.abs(w) < 1e-4) return; for (const b of binds || []) { for (const m of b.meshes || (b.meshes = meshesOf(nodes[b.node]))) { const key = m.uuid + ':' + b.index, v = weights.get(key) || { m, i: b.index, w: 0 }; v.w += w * (b.weight === undefined ? 1 : b.weight); weights.set(key, v) } } };
  const ex = vrm ? vrm.expressions : {}, mode = vrm && VOWELS.some(v => ex[v] && ex[v].binds.length) ? 'vrm' : Object.keys(morphs.oculus).length >= 6 ? 'oculus' : morphs.arkit.jawOpen ? 'arkit' : jaw !== null && nodes[jaw] ? 'jaw' : 'none';
  const jawQ = jaw !== null && nodes[jaw] ? nodes[jaw].quaternion.clone() : null, jawPW = jawQ && nodes[jaw].parent.getWorldQuaternion(new THREE.Quaternion()), eyeQ = {}; for (const b of ['leftEye', 'rightEye']) if (bones[b] !== undefined && nodes[bones[b]]) eyeQ[b] = 1;
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), eu = new THREE.Euler(), hipsLocal = rest.hips ? nodes[bones.hips].position.clone() : null, hipsInv = rest.hips ? nodes[bones.hips].parent.matrixWorld.clone().invert() : null, v3 = new THREE.Vector3();
  function faceTo(p) {
    const m = p.mouth, f = p.face; for (const v of weights.values()) v.m.morphTargetInfluences[v.i] = 0; weights.clear();
    const A = morphs.arkit, ar = n => A[n], talkTo = (table, find) => { const g = m.gain || 1; for (const s in m.shapes) for (const [n, w] of Object.entries(table[s] || {})) put(find(n), m.shapes[s] * w * (s === 'A' || s === 'G' ? 1 : g) * (s === 'A' ? 1 : 1 - m.shut)) };
    const eyesTurn = p.hips.ry + p.spine.ry + p.head.ry, ex0 = clamp(p.gaze.x - eyesTurn, -0.6, 0.6), ey0 = clamp(p.gaze.y + (p.hips.rx + p.spine.rx + p.head.rx), -0.4, 0.4);
    if (mode === 'vrm') {
      const E = n => (ex[n] && ex[n].binds) || null; let feel = {}; for (const e in p.feel) for (const [n, w] of Object.entries(MOOD_VRM[e] || {})) feel[n] = (feel[n] || 0) + w * p.feel[e] * (1 - 0.4 * m.talk);
      let mk = 1, bk = 1, lk = 1; const over = (mode2, w, cur) => mode2 === 'block' ? (w > 0.01 ? 0 : cur) : mode2 === 'blend' ? Math.min(cur, 1 - w) : cur; for (const n in feel) { const w = feel[n], d = ex[n]; if (!d) continue; put(d.binds, d.binary ? (w > 0.5 ? 1 : 0) : w); mk = over(d.mouth, w, mk); bk = over(d.blink, w, bk); lk = over(d.look, w, lk) }
      if (p.arkit && p.arkit.jawOpen !== undefined) { put(E('aa'), clamp(m.jaw * (1 - m.round)) * mk); put(E('ou'), clamp(m.round * 0.9) * mk); put(E('ih'), clamp(m.wide * 0.4) * mk) } else { const g = m.gain || 1; for (const s in m.shapes) for (const [n, w] of Object.entries(VRM_SHAPE[s] || {})) put(E(n), clamp(m.shapes[s] * w * g * (1 - m.shut)) * mk) }
      const lid = clamp(f.lid * 0.8 + f.squint * 0.25), bl = Math.max(f.blinkL, lid) * bk, br = Math.max(f.blinkR, lid) * bk; if (ex.blinkLeft && ex.blinkRight && ex.blinkLeft.binds.length && ex.blinkRight.binds.length) { put(E('blinkLeft'), bl); put(E('blinkRight'), br) } else put(E('blink'), Math.max(bl, br));
      if (vrm.look.type === 'expression') { const L = vrm.look, d = 180 / Math.PI, r = (a, v) => clamp(Math.abs(v) * d / a[0]) * a[1]; put(E(ex0 > 0 ? 'lookLeft' : 'lookRight'), r(L.out, ex0) * lk); put(E(ey0 > 0 ? 'lookUp' : 'lookDown'), r(ey0 > 0 ? L.up : L.down, ey0) * lk) }
    } else {
      if (mode === 'oculus') { if (p.arkit && p.arkit.jawOpen !== undefined && ar('jawOpen')) { for (const n in p.arkit) if (/^(jaw|mouth|tongue)/.test(n)) put(ar(n), p.arkit[n]) } else talkTo(OCULUS_SHAPE, n => morphs.oculus[n]) }
      else if (mode === 'arkit') { if (p.arkit && p.arkit.jawOpen !== undefined) { for (const n in p.arkit) if (/^(jaw|mouth|tongue)/.test(n)) put(ar(n), p.arkit[n]) } else talkTo(ARKIT_SHAPE, ar) }
      const s = Math.max(0, f.smile), d = Math.max(0, -f.smile), two = (n, w) => { put(ar(n + 'Left'), w); put(ar(n + 'Right'), w) };
      if (!(p.arkit && p.arkit.mouthSmileLeft !== undefined)) { two('mouthSmile', s * 0.55 * (1 - 0.35 * m.round)); two('mouthFrown', d * 0.7); two('cheekSquint', s * 0.3) } two('eyeSquint', f.squint * 0.8); two('eyeWide', f.wide * 0.8); two('browDown', f.browDown * 0.9); put(ar('browInnerUp'), clamp(f.browUp * 0.6 + f.browIn)); two('browOuterUp', f.browUp * 0.7);
      put(ar('eyeBlinkLeft'), Math.max(f.blinkL, f.lid * 0.6)); put(ar('eyeBlinkRight'), Math.max(f.blinkR, f.lid * 0.6));
      if (!eyeQ.leftEye) { put(ar('eyeLookOutLeft'), clamp(ex0 * 2)); put(ar('eyeLookInRight'), clamp(ex0 * 2)); put(ar('eyeLookInLeft'), clamp(-ex0 * 2)); put(ar('eyeLookOutRight'), clamp(-ex0 * 2)); two('eyeLookUp', clamp(ey0 * 2.5)); two('eyeLookDown', clamp(-ey0 * 2.5)) }
    }
    for (const v of weights.values()) v.m.morphTargetInfluences[v.i] = clamp(v.w, 0, 1);
    if (jawQ && (mode === 'jaw' || (mode === 'none' && jawQ))) { qa.setFromAxisAngle(v3.set(1, 0, 0), m.jaw * 0.3); nodes[jaw].quaternion.copy(jawPW).invert().multiply(qa).multiply(jawPW).multiply(jawQ) }
    if (vrm ? vrm.look.type !== 'expression' : true) for (const b in eyeQ) { const deg = 180 / Math.PI, L = vrm && vrm.look, out = (b === 'leftEye') === (ex0 > 0), lim = (a, v) => a ? clamp(Math.abs(v) * deg / a[0]) * a[1] / deg * Math.sign(v) : v * 0.8; const yaw = L ? lim(out ? L.out : L.in, ex0) : ex0 * 0.85, pit = L ? lim(ey0 > 0 ? L.up : L.down, ey0) : ey0 * 0.8; qa.setFromEuler(eu.set(-pit, yaw, 0, 'YXZ')); nodes[bones[b]].quaternion.copy(QP[b]).multiply(qa).multiply(Q0[b]) }
  }
  const hh = rest.hips ? rest.hips.y : 0.9;
  function pose(p, base, view, light) { // light: the bones only, for the steps between two pictures
    if (solver) { if (base) for (const s of ['L', 'R']) p.arms[s].g = smooth((p.arms[s].w - 0.6) / 0.4); const r = solver.solve(p, { base, chin, view }); for (const b of solver.bones) { if (b === 'leftEye' || b === 'rightEye' || b === 'jaw') continue; nodes[bones[b]].quaternion.copy(QP[b]).multiply(r.n[b]).multiply(Q0[b]) } if (hipsLocal) nodes[bones.hips].position.copy(v3.copy(rest.hips).add(r.hips).applyMatrix4(hipsInv)) }
    if (!rest.hips) { root.rotation.set(p.spine.rx * 0.5 + (rest.head ? 0 : p.head.rx * 0.4), (p.spine.ry + (rest.head ? 0 : p.head.ry)) * 0.6, (p.spine.rz + (rest.head ? 0 : p.head.rz * 0.5)) * 0.5) }
    if (!light) faceTo(p); ties.apply();
  }
  const found = { mode, constraints: ties.count, springs: springs ? springs.count : 0, arms: !!(solver && rest.leftHand), legs: !!(solver && rest.leftFoot) };
  return { root, solver, chin, pose, found, springs, hipsHeight: hh, marks: { top, eye: eyeY, chin: chin.y, hips: rest.hips ? rest.hips.y : top * 0.5, half: Math.max(0.2, (rest.leftUpperArm ? Math.abs(rest.leftUpperArm.x - rest.rightUpperArm.x) / 2 : (box.max.x - box.min.x) / 2)), width: box.max.x - box.min.x, arm: solver ? solver.armLen : 0, headHalf: (top - headY) * 0.55 }, toon: !!vrm };
}
