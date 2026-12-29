// People: loads the sculpted cast and plays recordings of real movement on them.
import { Stride } from './stride.js'; import { wkSee } from './wicked.js';
import { THREE, V3, PI, TAU, sin, cos, abs, min, max, floor, sqrt, atan2, exp, hypot, random, clamp, lerp, sm, damp, wrap, file, airy, SAFE, stack, TIER } from './core.js';
import { scene, camera, GEO, HEAD, models } from './kit.js'; import { Levels } from './levels.js'; import { Motion } from './motion.js'; export { GEO, HEAD }; import { faceU, faceShader, faceGo } from './facekit.js'; import { Rag, RN } from './ragdoll.js';
// the library stands with its feet wide apart, ready for a fight: bring the legs and arms in, and straighten up
const HIP = 8190; function ease(c) { if (!c) return; for (let f = c.s; f < c.s + c.l; f++) { const o = f * MW; for (const [b, k] of [[3, .68], [4, .6], [5, .6], [6, .68], [7, .6], [8, .6], [9, .3], [11, .3]]) { if (b > 8 && c === CLIP.talk) continue; const i = o + b * 4, sg = MI[i + 3] < 0 ? -1 : 1; let x = MI[i] * (1 - k), y = MI[i + 1] * (1 - k), z = MI[i + 2] * (1 - k), w = MI[i + 3] + (sg * 32767 - MI[i + 3]) * k; const l = 32767 / Math.hypot(x, y, z, w); MI[i] = x * l; MI[i + 1] = y * l; MI[i + 2] = z * l; MI[i + 3] = w * l; } MI[o + 53] = MI[o + 53] + (HIP - MI[o + 53]) * .8; } }
export const CLIP = {}; let MI = null, MW = 55; const BN = ['hips', 'spine', 'chest', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR', 'uaL', 'faL', 'uaR', 'faR']; let clothC, clothN;
export async function loadPeople() {
  await Promise.all([file('stride.bin').then(Stride.load), file('moves.bin').then(b => { const hl = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))); MW = h.w; MI = new Int16Array(b, 4 + hl); for (const [n, s, l, lp, h2, lb] of h.acts) CLIP[n] = { s, l, lp, hit: h2 / 30, T: (l - 1) / 30, limb: lb }; for (const n of ['idle', 'talk']) ease(CLIP[n]); }), ...['nell', 'tino', 'goon', 'cop'].map(n => models(n + '.bin')), stack('cloth_c.webp', 5, 512, TIER ? 512 : 256, 1).then(t => clothC = t), stack('cloth_n.webp', 5, 512, TIER ? 512 : 256, 0).then(t => clothN = t)]);
}
const WANT = {}, IN = { n_vale: 'vale', n_vest: 'vest', n_bea: 'bea', o_c5: 'bea', o_c3: 'bea', o_c4: 'kid', o_c1: 'kid' }; export const need = (...L) => Promise.all(L.map(k => HEAD[k] ? 1 : WANT[IN[k]] ||= models(IN[k] + '.bin')));   // the rest of the cast arrive when first wanted
// cloth, leather, steel and skin from one small set of photographs. from/to: the colour of the jacket, and what to dye it
export function paint(o = {}) {
  const u = { flash: { value: new THREE.Color(0, 0, 0) }, from: { value: new THREE.Color(o.from ?? 0) }, to: { value: new THREE.Color(o.to ?? 0) }, dye: { value: 0 }, mud: { value: 0 }, ghost: { value: 0 }, ...faceU() };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, envMapIntensity: .8 }); m.u = u;
  m.onBeforeCompile = s => {
    airy(s); Object.assign(s.uniforms, { uFl: u.flash, uFrom: u.from, uTo: u.to, uDye: u.dye, uMud: u.mud, uGhost: u.ghost, tClC: { value: clothC }, tClN: { value: clothN } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aM; varying vec4 vM; varying vec3 vP, vPN;`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvM = aM; vP = ${o.cape ? 'vec3(uv * vec2(1.3, 1.2), 0.)' : 'position'}; vPN = ${o.cape ? 'vec3(0., 0., 1.)' : 'normal'};`);
    if (!o.cape) faceShader(s, u); s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', SAFE); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nprecision highp sampler2DArray; varying vec4 vM; varying vec3 vP, vPN; uniform sampler2DArray tClC, tClN; uniform vec3 uFl, uFrom, uTo; uniform float uDye, uGhost, uMud;
vec3 slopeP(vec3 N, vec3 p, vec2 uv, vec2 sl){ vec3 a = dFdx(p), b = dFdy(p); vec2 c = dFdx(uv), d = dFdy(uv); vec3 e = cross(b, N), f = cross(N, a); vec3 T = e * c.x + f * d.x, B = e * c.y + f * d.y; float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12)); return normalize(N + (T * sl.x - B * sl.y) * k); }`)
      .replace('#include <color_fragment>', `vec3 cw = pow(clamp(vColor.rgb, 0., 1.), vec3(2.2)); float fM = vM.y, fR = vM.x, fE = vM.z; vec3 an = abs(vPN); vec2 q = an.x > an.y && an.x > an.z ? vP.zy : an.y > an.z ? vP.xz : vP.xy; float ly = 1., sc = 3.4, k = 1.; bool skin = abs(fM - .1) < .03;
 if (abs(fM - .15) < .03) { ly = 1.; sc = 4.2; fM = 0.; } else if (abs(fM - .35) < .06) { ly = 3.; sc = 2.6; fM = .55; } else if (fM > .7) { ly = 4.; sc = 3.2; k = .55; } else if (skin) { k = 0.; fM = 0.; } else if (abs(fM - .2) < .04) { ly = 2.; sc = 3.; k = .4; fM = 0.; } else { ly = 0.; sc = 2.8; fM = 0.; }
 vec2 uvq = q * sc; vec3 tc = texture(tClC, vec3(uvq, ly)).rgb, tn = texture(tClN, vec3(uvq, ly)).rgb; float tl = dot(tc, vec3(.33)); if (fE < .3) cw *= mix(1., clamp(tl * (ly < .5 ? 5.5 : ly < 1.5 ? 4.6 : ly < 2.5 ? 4.6 : 3.4), .35, 1.8), k * .8); fR = clamp(mix(fR, tn.z, k * .45), .08, 1.);
 float dr = smoothstep(.50, .74, vn(vP.xy * vec2(46., 7.) + vec2(vP.z * 40., uT * .8))), wetb = uWet * step(.2, uRain) * .62; fR = mix(fR, .20, wetb * (.45 + .4 * dr) * (skin ? .5 : 1.)); cw *= 1. - .22 * wetb; if (uMud > .01) { float sp = vn(vP.xy * 17. + vP.z * 9.) * .6 + vn(vP.zy * 47.) * .4, mk = (1. - smoothstep(.02, 1.05, vP.y)) * .8 + sp * .45, th = 1.22 - uMud * 1.05, md = smoothstep(th, th + .12, mk); cw = mix(cw, vec3(.085, .053, .030) * (.7 + .8 * sp), md); fR = mix(fR, mix(.92, .45, uWet), md); k *= 1. - md; } if (uDye > .5) { float m = max(cw.r, max(cw.g, cw.b)), mf = max(uFrom.r, max(uFrom.g, uFrom.b)); float e = length(cw / max(m, .003) - uFrom / mf); cw = mix(cw, uTo * m / mf, smoothstep(.34, .16, e) * step(.012, m)); } diffuseColor.rgb = cw; if (uGhost > 0. && h21(floor(gl_FragCoord.xy)) < uGhost) discard;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = fR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = fM;').replace('#include <normal_fragment_maps>', 'normal = slopeP(normal, -vViewPosition, uvq, (tn.xy * 2. - 1.) * k * .9 + vec2(0., dr * .06));')
      
      .replace('#include <opaque_fragment>', `float rm = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.2); outgoingLight += rm * skyb(vec3(0., .3, 0.)) * (cw * 1.2 + .06) * .6; outgoingLight += cw * step(.2, fE) * fE * 3. + uFl; outgoingLight = min(outgoingLight, vec3(30.)); if (!(dot(outgoingLight, vec3(1.)) < 1e3)) outgoingLight = diffuseColor.rgb * .1;\n#include <opaque_fragment>`);
  }; m.defines = { ...m.defines, LIE_K: '.4' }; m.customProgramCacheKey = () => 'body' + (o.cape ? 1 : 0); return m;
}
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), va = V3(), vb = V3(), Y = V3(0, 1, 0), eu = new THREE.Euler();
// one moment of a recording, written into a flat pose: 13 turns, then where the hips are
export function sample(c, t, out, back) { let u = t * 30; const L = c.l - 1; if (c.lp === 1) { u %= L; if (u < 0) u += L; } else if (c.lp === 2) { u = ((u % (2 * L)) + 2 * L) % (2 * L); if (u > L) u = 2 * L - u; } else u = clamp(u, 0, L); if (back) u = L - u; const f = min(L - 1, floor(u)), g = u - f, a = (c.s + f) * MW, e = a + MW; for (let i = 0; i < 13; i++) { const o = i * 4; let d = 0; for (let k = 0; k < 4; k++) d += MI[a + o + k] * MI[e + o + k]; const s = d < 0 ? -1 : 1; for (let k = 0; k < 4; k++) out[o + k] = (MI[a + o + k] * (1 - g) + MI[e + o + k] * g * s) / 32767; } for (let k = 52; k < 55; k++) out[k] = (MI[a + k] * (1 - g) + MI[e + k] * g) / 32767 * 4; return out; }
const UP = [0, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1]; function mix(A, B, w, mask) { if (w <= 0) return A; for (let i = 0; i < 13; i++) { if (mask && !mask[i]) continue; const o = i * 4; let d = 0; for (let k = 0; k < 4; k++) d += A[o + k] * B[o + k]; const s = d < 0 ? -w : w; let n = 0; for (let k = 0; k < 4; k++) { A[o + k] = A[o + k] * (1 - w) + B[o + k] * s; n += A[o + k] ** 2; } n = 1 / sqrt(n || 1); for (let k = 0; k < 4; k++) A[o + k] *= n; } if (!mask) for (let k = 52; k < 55; k++) A[k] = lerp(A[k], B[k], w); return A; }
const T1 = new Float32Array(55), T2 = new Float32Array(55);
const LEGB = [['thL', 'shL', 'ftL'], ['thR', 'shR', 'ftR']], [k1, k2, k3, k4, k5, k6, k7] = Array.from({ length: 7 }, () => V3()), qk = new THREE.Quaternion(), qf = new THREE.Quaternion(), qt = new THREE.Quaternion();
export const bodies = new Set(); const LIMB = { ...LEGB, RHand: ['uaR', 'faR', 'hdR'], LHand: ['uaL', 'faL', 'hdL'], LFoot: LEGB[0], RFoot: LEGB[1] };
export class Body {
  constructor(model, o = {}) {
    const e = HEAD[model]; this.g = new THREE.Group(); this.inner = new THREE.Group(); this.g.add(this.inner); this.model = model; this.mat = paint(o); this.wm = this.mat; this.b = {}; const bones = Object.keys(e.rig).map(k => { const b = this.b[k] = new THREE.Bone(), [x, y, z, p] = e.rig[k], q = p ? e.rig[p] : [0, 0, 0]; b.position.set(x - q[0], y - q[1], z - q[2]); if (p) this.b[p].add(b); return b; });
    this.mesh = new THREE.SkinnedMesh(GEO[model], this.mat); this.mesh.add(this.b.hips); this.mesh.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(bones)); this.mesh.frustumCulled = false; this.lod = 0; this.mesh.castShadow = this.mesh.receiveShadow = true; this.inner.add(this.mesh); scene.add(this.g); this.s = o.s || 1; this.g.scale.setScalar(this.s); this.th = e.rig.thL[1]; this.hy = e.rig.hips[1]; this.fy = e.rig.ftL[1];
    this.pos = this.g.position; this.ry = 0; this.sp = 0; this.dir = 0; this.ph = random(); this.set = { idle: 'idle', walk: 'walk', jog: 'jog', run: 'sprint', ...(o.set || {}) }; this.P = new Float32Array(55); this.F = new Float32Array(55); this.fw = 0; this.ft = 1; this.act = null; this.over = null; this.lean = V3(); this.jolt = V3(); this.jv = V3(); this.ground = 1; this.look = null; this.lk = 0; this.key = ''; this.hung = []; sample(CLIP.idle, random(), this.P); bodies.add(this);
  }
  snap(t = .14) { this.F.set(this.P); this.fw = 1; this.ft = t; }
  play(n, o = {}) { const c = CLIP[n]; if (!c) throw new Error('clip ' + n); this.snap(o.fade ?? .11); this.act = { n, c, t: o.from || 0, rate: 1, to: o.to ?? c.T, ...o }; return this.act; }
  stop(t = .2) { if (this.act) { this.snap(t); this.act = null; } }
  overlay(n, o = {}) { if (this.over && this.over.n === n && this.over.on) return Object.assign(this.over, o); return this.over = { n, c: CLIP[n], t: o.from || 0, rate: 1, w: this.over ? this.over.w * .5 : 0, on: 1, in: 9, out: 7, ...o }; }
  unlay(n) { if (this.over && (!n || this.over.n === n)) this.over.on = 0; }
  shove(x, y, z) { this.jv.x += x; this.jv.y += y; this.jv.z += z; }
  // go limp, from exactly this pose. v: how fast the whole body is moving
  limp(o = {}) { if (this.rag) { this.rag.gone(); } const r = {}; for (const k in HEAD[this.model].rig) r[k] = HEAD[this.model].rig[k].slice(0, 3); this.g.updateMatrixWorld(true); const R = this.rag = new Rag(r, this.s, k => new THREE.Vector3().setFromMatrixPosition(this.b[k].matrixWorld), o); this.unlay(); this.act = null; this.look = null; this.F.set(this.P); this.fw = 1; this.ft = .10; if (this.mm) { this.mm.live = 0; this.mm.ry = null; } return R; }
  // the limp body, handed to the bones
  flop(dt) {
    const R = this.rag, P = this.P, g = qa.setFromAxisAngle(Y, this.ry).clone(), gi = g.clone().invert(), par = { spine: 'hips', chest: 'spine', thL: 'hips', shL: 'thL', ftL: 'shL', thR: 'hips', shR: 'thR', ftR: 'shR', uaL: 'chest', faL: 'uaL', uaR: 'chest', faR: 'uaR' }; R.tick(dt); this.pos.set(R.hip.x, this.pos.y, R.hip.z); const fl = R.floor ??= this.pos.y; this.pos.y = fl;
    RN.forEach((k, i) => { qb.copy(par[k] ? qk.copy(R.Q[par[k]]).invert() : gi).multiply(R.Q[k]); P[i * 4] = qb.x; P[i * 4 + 1] = qb.y; P[i * 4 + 2] = qb.z; P[i * 4 + 3] = qb.w; }); P[52] = P[54] = 0; P[53] = ((R.hip.y - fl) / this.s - this.hy + this.th) * .955 / this.th; if (this.fw > 0) { mix(P, this.F, this.fw); this.fw = max(0, this.fw - dt / this.ft); }
    for (let i = 0; i < 13; i++) this.b[BN[i]].quaternion.fromArray(P, i * 4); this.b.hips.position.set(0, P[53] * this.th / .955 + this.hy - this.th, 0); if (this.b.neck) { const c = R.Q.chest; qk.copy(c).invert().multiply(R.nod).multiply(c); qf.identity().slerp(qk, .5); this.b.neck.quaternion.copy(qf); this.b.head.quaternion.copy(qf); }
    this.inner.rotation.set(0, 0, 0); this.g.rotation.y = this.ry; this.g.updateMatrixWorld(true); wkSee(this); this.mesh.skeleton.update(); this.light(dt);
  }
  // back on its feet: the same pose, seen from the way the getting-up recording faces
  rise(rate = 1.35) { const R = this.rag; if (!R) return; const L = R.lie(), ry = L.back ? L.head + PI : L.head, d = wrap(ry - this.ry); qa.setFromAxisAngle(Y, -d); qb.fromArray(this.P, 0).premultiply(qa).toArray(this.P, 0); this.ry = wrap(ry); this.rag = null; R.gone(); const f = R.floorNow ?? this.pos.y; this.P[53] += (this.pos.y - f) / this.s * .955 / this.th; this.pos.y = f; this.fo = 0; for (const k of ['x', 'y', 'z']) this.jolt[k] = this.jv[k] = 0; if (this.b.neck) { this.b.neck.quaternion.identity(); this.b.head.quaternion.identity(); } this.play(L.back ? 'upback' : 'up1', { rate, fade: .35, out: .3 }); return this.act; }
  // a hand or foot goes exactly to a spot in the world: how a punch really lands, and how feet stay on a board
  reach(j, at, w = 1) { const [T, S, A] = LIMB[j].map(n => this.b[n]), a = k1.setFromMatrixPosition(T.matrixWorld), b = k2.setFromMatrixPosition(S.matrixWorld), c = k3.setFromMatrixPosition(A.matrixWorld), t = k4.copy(c).lerp(at, w), L1 = a.distanceTo(b), L2 = b.distanceTo(c), d0 = a.distanceTo(c), d = min(t.distanceTo(a), (L1 + L2) * .998); this.bend(T, S, A, a, b, c, t, L1, L2, d, d0); this.b.hips.updateMatrixWorld(true); }
  bend(T, S, A, a, b, c, t, L1, L2, d, d0) {
    const ang = q => Math.acos(clamp((L1 * L1 + L2 * L2 - q * q) / (2 * L1 * L2), -1, 1));
    k5.subVectors(b, a); k6.subVectors(c, b); k7.crossVectors(k5, k6); if (k7.lengthSq() < 1e-7) k7.set(cos(this.ry), 0, -sin(this.ry)); k7.normalize(); qa.setFromAxisAngle(k7, ang(d0) - ang(d)); c.sub(b).applyQuaternion(qa).add(b); S.getWorldQuaternion(qk); A.getWorldQuaternion(qf); qk.premultiply(qa); k5.subVectors(c, a).normalize(); k6.subVectors(t, a).normalize(); qb.setFromUnitVectors(k5, k6); qk.premultiply(qb);
    T.getWorldQuaternion(qt).premultiply(qb); T.quaternion.copy(T.parent.getWorldQuaternion(qa).invert().multiply(qt)); S.quaternion.copy(qa.copy(qt).invert().multiply(qk)); A.quaternion.copy(qa.copy(qk).invert().multiply(qf));
  }
  // a foot that the recording has on the floor stays where it landed, and the leg bends to reach it
  plant(dt) {
    const m = this.mm, live = m && m.live && !this.act, H = this.hold ||= [0, 1].map(() => ({ on: 0, x: 0, z: 0, ox: 0, oz: 0 })); let did = 0; for (let j = 0; j < 2; j++) {
      const h = H[j], [T, S, A] = LEGB[j].map(n => this.b[n]); vb.setFromMatrixPosition(A.matrixWorld); if (live && m.on[j] && this.ground > 0) { if (!h.on) { h.on = 1; h.x = vb.x + h.ox; h.z = vb.z + h.oz; } h.ox = h.x - vb.x; h.oz = h.z - vb.z; const d = hypot(h.ox, h.oz), M = .20 * this.s; if (d > M * 1.6) { h.on = 0; } else if (d > M) { h.ox *= M / d; h.oz *= M / d; } } else h.on = 0; if (!h.on) { const e = exp(-dt * 11); h.ox *= e; h.oz *= e; }
      if (abs(h.ox) + abs(h.oz) < .004) continue; did = 1; const a = k1.setFromMatrixPosition(T.matrixWorld), b = k2.setFromMatrixPosition(S.matrixWorld), c = k3.copy(vb), t = k4.set(c.x + h.ox, c.y, c.z + h.oz), L1 = a.distanceTo(b), L2 = b.distanceTo(c), d = min(t.distanceTo(a), (L1 + L2) * .998), d0 = a.distanceTo(c); this.bend(T, S, A, a, b, c, t, L1, L2, d, d0);
    } if (did) this.b.hips.updateMatrixWorld(true);
  }
  // starts, stops, turns and runs come from motion matching; standing still, sneaking and stepping sideways keep the clips
  go(dt, sp, P) {
    const S = this.set, m = this.mm ||= Stride.make(), dr = wrap(this.dir); this.still = sp > .12 ? 0 : (this.still || 0) + dt; const on = Stride.ready && !this.act && this.ground > 0 && S.walk === 'walk' && S.jog === 'jog' && S.run === 'sprint' && abs(dr) < .85 && this.still < (m.live ? .4 : .01);
    if (!on) { if (m.live) { m.live = 0; m.ry = null; if (!this.act) this.snap(.26); } return false; } if (!m.live) { P.set(this.P); this.fw = 0; } return Stride.tick(m, dt, sp * .955 / this.th, dr, this.ry, P, m.live ? 0 : this.P[53]);
  }
  // The further off a person stands, the fewer triangles they are worth. The lighter copies
  // share the first one's points, skin and weights, so the skeleton keeps working.
  far(d) {
    const want = d < 20 ? 0 : d < 46 ? 1 : 2;
    if (want === this.lod) return;
    const g = Levels.of(GEO[this.model], want);
    if (!g) return;
    this.lod = want; this.mesh.geometry = g;
  }

  tick(dt) {
    this.far(hypot(camera.position.x - this.pos.x, camera.position.z - this.pos.z));
    if (this.rag) return this.flop(dt); const S = this.set, sp = this.sp / this.s; let a, b, w, len; if (sp < 1.6) { a = S.idle; b = S.walk; w = sm(.05, 1.3, sp); } else if (sp < 4.4) { a = S.walk; b = S.jog; w = sm(1.6, 3.6, sp); } else { a = S.jog; b = S.run; w = sm(4.6, 7.4, sp); }
    const V = { [S.walk]: 1.45, [S.jog]: 3.7, [S.run]: 7.3 }, L = lerp(a === S.idle ? CLIP[b].T : CLIP[a].T, CLIP[b].T, w), v = lerp(a === S.idle ? V[b] : V[a], V[b], w); const bk = abs(wrap(this.dir)) > 1.9; this.ph += dt / L * clamp(sp / v, .55, 1.5) * (bk ? -1 : 1) * (sp > .05 ? 1 : 0); this.it = (this.it || 0) + dt; const ph = this.ph - floor(this.ph);
    const P = T1, go = this.go(dt, sp, P); if (!go) { sample(CLIP[a], a === S.idle ? this.it : ph * CLIP[a].T, P); mix(P, sample(CLIP[b], ph * CLIP[b].T, T2), w); } P[52] = P[54] = 0;
    if (sp > .1 && !this.act && !go) { const y = clamp(bk ? wrap(this.dir + PI) : wrap(this.dir), -1.2, 1.2) * min(1, sp); if (abs(y) > .02) { qa.setFromAxisAngle(Y, y); qb.set(P[0], P[1], P[2], P[3]).premultiply(qa); P[0] = qb.x; P[1] = qb.y; P[2] = qb.z; P[3] = qb.w; qa.setFromAxisAngle(Y, -y * .8); qb.set(P[4], P[5], P[6], P[7]).premultiply(qa); P[4] = qb.x; P[5] = qb.y; P[6] = qb.z; P[7] = qb.w; } }
    const A = this.act; if (A) { A.t += dt * A.rate; if (A.ease) A.rate = lerp(A.rate, A.ease, 1 - exp(-A.ek * dt || 0)); if (A.t >= A.to && !A.c.lp && !A.stay) { this.act = null; this.snap(A.out ?? .22); A.done?.(); } else { sample(A.c, min(A.t, A.to), P, A.back); P[52] *= A.root || 0; P[54] *= A.root || 0; } }
    const O = this.over; if (O) { O.t += dt * O.rate; if (!O.c.lp && !O.stay && O.t > O.c.T - .1) O.on = 0; O.w = clamp(O.w + (O.on ? O.in : -O.out) * dt); if (O.w <= 0 && !O.on) this.over = null; else mix(P, sample(O.c, O.t, T2, O.back), sm(0, 1, O.w) * (O.k ?? 1), O.mask || UP); }
    if (this.fw > 0) { mix(P, this.F, sm(0, 1, this.fw)); this.fw = max(0, this.fw - dt / this.ft); } this.P.set(P);
    for (let i = 0; i < 13; i++) { const o = i * 4; this.b[BN[i]].quaternion.set(P[o], P[o + 1], P[o + 2], P[o + 3]); } const h = this.b.hips; h.position.set(P[52], P[53] * this.th / .955 + this.hy - this.th, P[54]);
    // knocks travel through the spine like a spring
    const J = this.jolt, W = this.jv; for (const k of ['x', 'y', 'z']) { W[k] += (-J[k] * 170 - W[k] * 13) * dt; J[k] += W[k] * dt; } const add = (n, x, y, z) => { eu.set(x, y, z); this.b[n].quaternion.multiply(qa.setFromEuler(eu)); }; add('spine', J.x * .5 + this.lean.x * .4, J.y * .4, J.z * .5 + this.lean.z * .5); add('chest', J.x * .6 + this.lean.x * .3, J.y * .5, J.z * .5);
    if (this.b.neck) { let hx = -.05, hyw = 0; if (this.look) { hyw = clamp(wrap(atan2(this.look.x - this.pos.x, this.look.z - this.pos.z) - this.ry), -1.1, 1.1); hx = clamp(-atan2(this.look.y - this.pos.y - 1.6, max(.5, hypot(this.look.x - this.pos.x, this.look.z - this.pos.z))), -.6, .6); } const q = 1 - exp(-7 * dt); this.lk = lerp(this.lk, hyw, q); this.lp = lerp(this.lp || 0, hx, q); eu.set(this.lp * .4 - J.x * .5, this.lk * .4, 0); this.b.neck.quaternion.setFromEuler(eu); eu.set(this.lp * .5 - J.x * .6, this.lk * .5, 0); this.b.head.quaternion.setFromEuler(eu); }
    // ---- what motion matching does not give us. The recordings carry the gait, the counter-rotation and the arm swing;
    // these are the parts that depend on what the body is doing right now: the chest and head trailing the hips, the lean
    // into acceleration and into a turn, and the dip, stretch and fold of a jump.
    {
      const M = this.M ||= Motion.state(), MT = this.MT ||= Object.fromEntries(['hips', 'spine', 'chest', 'head', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR', 'uaL', 'faL', 'uaR', 'faR'].map(n => [n, [0, 0, 0]])), MK = this.MK ||= { y: 0, rx: 0, rz: 0 };
      for (const n in MT) { const v = MT[n]; v[0] = v[1] = v[2] = 0; } MK.y = MK.rx = MK.rz = 0;
      const sp = this.sp, acc = (sp - (M.pv || 0)) / max(.004, dt), vy = (this.pos.y - (M.py ?? this.pos.y)) / max(.004, dt), turn = wrap(this.ry - (M.pry ?? this.ry)) / max(.004, dt);
      M.pv = sp; M.py = this.pos.y; M.pry = this.ry;
      if (Motion.ON.overlap) Motion.overlap(MT, M, dt, 1);
      if (Motion.ON.lean) Motion.lean(M, MT, MK, dt, acc, clamp(turn, -9, 9), sp, 0);
      if (Motion.ON.jump && !this.rag) Motion.jump(M, MT, MK, dt, this.ground > 0 ? 0 : 1, clamp(vy, -22, 22), this.s);
      for (const n in MT) { const v = MT[n]; if (v[0] || v[1] || v[2]) add(n, v[0], v[1], v[2]); }
      if (MK.y) this.b.hips.position.y += MK.y * .7;
      this.inner.rotation.z = MK.rz * .5;
    }
    this.g.rotation.y = this.ry; this.inner.rotation.x = this.lean.y; this.post?.(dt); this.g.updateMatrixWorld(true);
    if (this.ground > 0) { const f = min(va.setFromMatrixPosition(this.b.ftL.matrixWorld).y, vb.setFromMatrixPosition(this.b.ftR.matrixWorld).y) - this.pos.y - this.fy * this.s; const lying = P[53] < .5; if (!lying) { this.fo = lerp(this.fo || 0, clamp(f, -.25, .25), 1 - exp(-22 * dt)); h.position.y -= this.fo / this.s * this.ground; this.g.updateMatrixWorld(true); } }
    this.plant(dt); this.touch?.(dt); wkSee(this); this.mesh.skeleton.update(); this.light(dt);
  }
  light(dt) { faceGo(this, dt); const f = this.mat.u.flash.value; f.multiplyScalar(exp(-dt * 14)); }
  at(n, x = 0, y = 0, z = 0, out = V3()) { return out.set(x, y, z).applyMatrix4(this.b[n].matrixWorld); }
  arm(n, bone = 'hdR', p = [0, -.075, .02], r = [1.45, 0, 0], o = {}) { const m = new THREE.Mesh(GEO[n], o.mat || this.wm); m.position.set(...p); m.rotation.set(...r); m.castShadow = true; m.frustumCulled = false; this.b[bone].add(m); this.hung.push(m); return m; }
  gone() { this.rag?.gone(); scene.remove(this.g); this.mat.dispose(); if (this.wm !== this.mat) this.wm.dispose(); this.mesh.skeleton.dispose(); bodies.delete(this); }
}
