// Loads the baked shapes, and the one paint that covers street furniture, roofs, trees, cars and the crowd.
import { THREE, file, unzip, AIR, airy, SAFE, TIER, max } from './core.js';
export const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1.7, .12, 2600), GEO = {}, HEAD = {}; scene.fog = new THREE.Fog(0, 1, 2); scene.add(camera); camera.rotation.order = 'YXZ';
export const flat = new Set();   // things the wet road's mirror should leave out
const al = n => n + (-n & 3);
export async function models(n) {
  const buf = await unzip(await file(n)), hl = new DataView(buf).getUint32(0, true), HD = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), base = 4 + hl; Object.assign(HEAD, HD);
  for (const k in HD) {
    const e = HD[k], n = e.n, g = new THREE.BufferGeometry(); let o = base + e.o; const take = (T, m) => { const a = new T(buf, o, n * m); o += al(n * m * T.BYTES_PER_ELEMENT); return a; };
    if (e.poses) {   // a walker: every step is a row of numbers
      const D = new Int16Array(buf, o, n * 4 * e.poses); o += al(n * 8 * e.poses); const t = new THREE.DataTexture(new Int16Array(D), n, e.poses, THREE.RGBAIntegerFormat, THREE.ShortType); t.internalFormat = 'RGBA16I'; t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; e.tex = t; const p = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) p[i * 3 + c] = D[i * 4 + c] / 8000; g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3).fill(.577), 3));
    } else { const P = take(Uint16Array, 3), p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) { const a = i % 3; p[i] = e.lo[a] + P[i] / 65535 * (e.hi[a] - e.lo[a]); } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(take(Int8Array, 3)), 3, true)); }
    g.setAttribute('color', new THREE.BufferAttribute(take(Uint8Array, 3), 3, true)); g.setAttribute('aM', new THREE.BufferAttribute(take(Uint8Array, 4), 4, true));
    if (e.rig) { const I = take(Uint8Array, 2), W = take(Uint8Array, 1), si = new Uint8Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = I[i * 2]; si[i * 4 + 1] = I[i * 2 + 1]; sw[i * 4] = W[i] / 255; sw[i * 4 + 1] = 1 - W[i] / 255; } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); }
    g.setIndex(new THREE.BufferAttribute(e.wide ? new Uint32Array(buf, o, e.t * 3) : new Uint16Array(buf, o, e.t * 3), 1)); g.computeBoundingSphere(); GEO[k] = g;
  }
}
// clothes, hair and skin the crowd chooses from
const C = h => { const c = new THREE.Color(h); return c; }; export const PAL = { skin: [0xe0b496, 0xd2a07c, 0xb98058, 0x96603e, 0x6c4028, 0x4a2a1a], hair: [0x120d0a, 0x2a1a10, 0x4a2e1a, 0x8a5e30, 0x9a9890, 0x6a2a14], out: [0x22262c, 0x2c3a4c, 0x6a4a2c, 0x8a8478, 0x4a5240, 0x7a2424, 0xb0a48c, 0x1c4a4a, 0xc49a3a, 0x54586a, 0xd8d4c8, 0x9a4a5c], bot: [0x1c2028, 0x2a3a54, 0x3c4048, 0x5a5040, 0x141416, 0x6a6458] };
const all = [...PAL.skin, ...PAL.hair, ...PAL.out, ...PAL.bot].map(C); while (all.length < 32) all.push(C(0x888888)); export const PI0 = { skin: 0, hair: 6, out: 12, bot: 24 };
const NORM = 'uniform highp isampler2D tPose; attribute vec4 aI, aT; flat varying vec4 vI, vT; vec3 octa(int v){ int a = v + 32768; vec2 e = vec2(float(a / 256), float(a - a / 256 * 256)) / 255. * 2. - 1.; vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.); return normalize(n); } ivec4 pose(int r){ return texelFetch(tPose, ivec2(gl_VertexID, r), 0); }';
const PEDP = `{ float P = aI.x; int a = int(floor(P)), b = aI.y > .5 ? (a + 1 >= int(aI.z) ? 0 : a + 1) : a; ivec4 A = pose(a), B = pose(b); float k = fract(P); transformed = mix(vec3(A.xyz), vec3(B.xyz), k) / 8000.; }`;
export function kitMat(kind, tex) {   // kind: '', 'car', 'ped', 'tree'
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: kind === 'car' || kind === 'ped' ? THREE.FrontSide : THREE.DoubleSide, envMapIntensity: 1 });
  m.onBeforeCompile = s => {
    airy(s); if (kind === 'ped') { s.uniforms.tPose = { value: tex }; s.uniforms.uPal = { value: all }; }
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aM; varying vec4 vM; varying vec3 vP; ${kind === 'ped' ? NORM : 'attribute vec4 aI; flat varying vec4 vI;'} ${kind === 'car' ? 'attribute vec4 aD; flat varying vec3 vIC;' : ''} uniform float uT, uNight;`);
    if (kind === 'ped') s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = octa(pose(int(floor(aI.x))).w); objectNormal.xz = objectNormal.xz; vT = aT;');
    s.vertexShader = s.vertexShader.replace('#include <color_vertex>', kind === 'car' ? 'vColor.rgb = vec3(color); vIC = instanceColor.rgb;' : '#include <color_vertex>').replace('#include <begin_vertex>', `#include <begin_vertex>\nvM = aM; vI = aI; vP = position; float fl = floor(aM.w * 255. / 8. + .5);
 ${kind === 'ped' ? PEDP : kind === 'tree' ? 'if (fl > 19.5) { vec3 w0 = (instanceMatrix * vec4(position, 1.)).xyz; transformed.xz += sin(uT * vec2(1.3, 1.1) + w0.xz * .6 + position.yy) * .05; }' : kind === 'car' ? `
 { vec2 h = vec2(transformed.x, transformed.z); vec4 w = vec4(max(h.x, 0.) * max(h.y, 0.), max(-h.x, 0.) * max(h.y, 0.), max(h.x, 0.) * max(-h.y, 0.), max(-h.x, 0.) * max(-h.y, 0.)); w = smoothstep(vec4(.25), vec4(2.2), w); float q = dot(w, aD), n = sin(position.x * 5.1 + position.y * 7.3 + position.z * 3.7) * .5 + sin(position.z * 9.1 - position.y * 5.) * .3; transformed.xz *= 1. - q * (.075 + .06 * n); transformed.y -= q * (.05 + .10 * n) * smoothstep(.5, 1.2, position.y); }` : `
 if (fl > 16.5 && fl < 17.5 && position.y > 3.2) transformed.y -= .36 * aI.x;`}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vM; flat varying vec4 vI; varying vec3 vP; ${kind === 'ped' ? 'flat varying vec4 vT; uniform vec3 uPal[32];' : ''} ${kind === 'car' ? 'flat varying vec3 vIC;' : ''}`)
      .replace('#include <color_fragment>', `float fl = floor(vM.w * 255. / 8. + .5); vec3 cw = pow(vColor.rgb, vec3(2.2)); cw = max(cw, vec3(.018)); float fR = vM.x, fM = vM.y, fE = vM.z; vec3 gl = vec3(0.);
 if (fl > 8.5 && fl < 9.5) gl = cw * fE * mix(.25, 7., uNight);
 ${kind === '' || kind === 'tree' ? `if (fl > 16.5 && fl < 18.5) { if (vP.y > 3.2) { cw = vI.x < .5 ? vec3(1., .03, .015) : vI.x < 1.5 ? vec3(1., .42, .02) : vec3(.03, 1., .42); gl = cw * mix(5., 9., uNight); } else { bool walk = fl > 17.5; gl = cw * ((walk ? vI.y > .5 : vI.y < .5) ? 5. : .03); } }
 if (fl > 19.5) { float a = h21(floor(vP.xz * 1.7) + floor(vP.y * 2.)); cw = mix(vec3(.10, .17, .04), vec3(.24, .25, .06), a) * mix(.62, 1.15, smoothstep(2., 8., vP.y)); if (vI.z > .5) cw = mix(cw, vec3(.42, .13, .02), .75 * a + .2); }
 if (fl > 5.5 && fl < 6.5) { cw = mix(cw, vec3(.45, .55, .55), .15); fR = .08; }` : ''}
 ${kind === 'car' ? `if (fl > .5 && fl < 1.5) { cw = vIC; float ds = vn(vP.zy * vec2(3., 6.) + vP.x); cw *= 1. - .12 * smoothstep(.2, .0, vP.y - .25) ; fR = .26; fM = .30; float dk = smoothstep(.55, .75, vn(vP.zy * 7. + vP.x * 5.)) * vI.w; cw = mix(cw, vec3(.10, .09, .085), dk); fR = mix(fR, .8, dk); }
 float burnt = clamp(vI.w - 1., 0., 1.); cw = mix(cw, vec3(.012) + .02 * vn(vP.zy * 6.), burnt); fR = mix(fR, .95, burnt); fM *= 1. - burnt; float ok = 1. - burnt;
 if (fl > 1.5 && fl < 2.5) gl = cw * (vI.x * 9. + vI.y * 1.6) * ok; if (fl > 2.5 && fl < 3.5) gl = cw * vI.y * 9. * ok; if (fl > 8.5 && fl < 9.5) gl *= ok; float bl = step(.5, fract(uT * 1.6)); if (fl > 3.5 && fl < 4.5) gl = cw * 6. * bl * step(.5, vI.z) * step(vI.z, 1.5) * ok; if (fl > 4.5 && fl < 5.5) gl = cw * 6. * bl * step(1.5, vI.z) * step(vI.z, 2.5) * ok;
 if (fl > 6.5 && fl < 8.5) { float s = fract(uT * 2.2 + (fl > 7.5 ? .5 : 0.)); gl = cw * step(2.5, vI.z) * step(s, .5) * step(.5, fract(uT * 13.)) * 22. * ok; }` : ''}
 ${kind === 'ped' ? `if (fl > 9.5 && fl < 16.5) { vec3 o = uPal[int(vT.z + .5)]; cw = fl < 10.5 ? uPal[int(vT.x + .5)] : fl < 11.5 ? uPal[int(vT.y + .5)] : fl < 12.5 ? o : fl < 13.5 ? mix(vec3(.62, .60, .56), o.brg, .25) : fl < 14.5 ? uPal[int(vT.w + .5)] : fl < 15.5 ? o.gbr * .8 + .04 : vec3(.05, .042, .036) + .25 * step(.6, fract(vT.z * .37)); }` : ''}
 diffuseColor.rgb = cw;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(fR, fR * .45, uWet * .7 * step(.3, vFWy())), .05, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = fM * .6;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gl;').replace('#include <dithering_fragment>', SAFE).replace('void main() {', 'float vFWy(){ return vFW.y; }\nvoid main() {');
  }; m.customProgramCacheKey = () => 'kit' + kind; return m;
}
const depthPed = tex => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = s => { s.uniforms.tPose = { value: tex }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + NORM).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + PEDP); }; m.customProgramCacheKey = () => 'pedd'; return m; };
// a crowd of the same thing, filled afresh whenever something changes
export class Herd {
  constructor(geo, mat, cap, o = {}) {
    const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); this.I = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.I.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aI', this.I); if (o.car) { this.D = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.D.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aD', this.D); } if (o.ped) { this.T = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.T.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aT', this.T); }
    const m = this.mesh = new THREE.InstancedMesh(g, mat, cap); m.frustumCulled = false; m.castShadow = o.shadow !== 0; m.receiveShadow = true; m.count = 0; m.visible = false; if (o.car) m.setColorAt(0, new THREE.Color()); if (o.ped) m.customDepthMaterial = depthPed(o.tex); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.cap = cap; this.n = 0; scene.add(m); if (o.flat) flat.add(m);
  }
  start() { this.n = 0; }
  add(M, a = 0, b = 0, c = 0, d = 0) { if (this.n >= this.cap) return -1; const i = this.n++; M.toArray(this.mesh.instanceMatrix.array, i * 16); const A = this.I.array, o = i * 4; A[o] = a; A[o + 1] = b; A[o + 2] = c; A[o + 3] = d; return i; }
  end() { const m = this.mesh; m.count = this.n; m.visible = this.n > 0; if (!this.n) return; for (const [a, k] of [[m.instanceMatrix, 16], [this.I, 4], [this.D, 4], [this.T, 4], [m.instanceColor, 3]]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * k); a.needsUpdate = true; } }
}
// things that never move: only the ones near you are handed to the graphics card
export class Field {
  constructor(list, geoOf, mat, R, o = {}) { this.R = R; this.B = new Map(); this.o = o; const N = {}; for (const p of list) { const k = Math.floor(p.x / 48) * 1000 + Math.floor(p.z / 48); if (!this.B.has(k)) this.B.set(k, []); this.B.get(k).push(p); N[p.k] = (N[p.k] || 0) + 1; p.M = new THREE.Matrix4().makeRotationY(p.ry || 0).scale(new THREE.Vector3().setScalar(p.s || 1)).setPosition(p.x, p.y || 0, p.z); } this.H = {}; for (const k in N) if (geoOf(k)) this.H[k] = new Herd(geoOf(k), mat, N[k] + 4, o); this.at = new THREE.Vector3(1e9, 0, 0); }
  tick(eye, force) { if (!force && Math.hypot(eye.x - this.at.x, eye.z - this.at.z) < 9) return; this.at.copy(eye); for (const k in this.H) this.H[k].start(); const R = this.R, a = Math.floor(eye.x / 48), b = Math.floor(eye.z / 48), q = Math.ceil(R / 48); for (let i = a - q; i <= a + q; i++) for (let j = b - q; j <= b + q; j++) for (const p of this.B.get(i * 1000 + j) || []) { if (p.gone || !this.H[p.k]) continue; const d = Math.hypot(p.x - eye.x, p.z - eye.z); if (d > R || p.r2 && d > p.r2) continue; p.slot = this.H[p.k].add(p.M, p.a || 0, p.b || 0, p.c || 0, 0); } for (const k in this.H) this.H[k].end(); }
}
