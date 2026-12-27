// ---- the last of the realism list: hot air that bends what is behind it, sun through leaves, a stick with a round dead zone
const HZN = 8, HZ = Array.from({ length: HZN }, () => new THREE.Vector4()), HZD = new Float32Array(HZN), hzN = { value: 0 }, HZP = V3(), BOILS = [];
Object.assign(pOut.uniforms, { hzN, hz: { value: HZ }, hzD: { value: HZD } });
pOut.fragmentShader = pOut.fragmentShader.replace('float lz(vec2 u)', `uniform int hzN; uniform vec4 hz[${HZN}]; uniform float hzD[${HZN}]; float lz(vec2 u)`).replace('vec2 asp = vec2(1., d.x / d.y), bq', `if (hzN > 0) { float zb = lz(vo); vec2 sh = vec2(0.); for (int i = 0; i < ${HZN}; i++) { if (i >= hzN) break; vec2 q = (vo - hz[i].xy) * vec2(d.y / d.x, 1.) / hz[i].z; float m = exp(-dot(q, q) * 2.2) * hz[i].w * step(hzD[i], zb); if (m < .02) continue; float a = vo.y * 95. - uT * 15., b = vo.x * 120. + float(i) * 2.; sh += m * vec2(sin(a + sin(b * .7) * 1.6) + .5 * sin(a * 2.3 + b), .6 * cos(a * .8 + b)); } vo += sh * .0032; }
  vec2 asp = vec2(1., d.x / d.y), bq`); pOut.needsUpdate = true;
function hot(p, r, k) { const i = hzN.value; if (i >= HZN || k < .03) return; HZP.copy(p).applyMatrix4(camera.matrixWorldInverse); const w = -HZP.z; if (w < .6 || w > 160) return; const s = r * camera.projectionMatrix.elements[5] / w * .5; HZP.applyMatrix4(camera.projectionMatrix); if (abs(HZP.x) > 1.3 || abs(HZP.y) > 1.3) return; HZ[i].set(HZP.x * .5 + .5, HZP.y * .5 + .5, clamp(s, .01, .5), min(k, 1.4)); HZD[i] = w - r * .5; hzN.value++; }
const boil = (p, r) => { BOILS.push({ p: p.clone(), r, t: 0 }); if (BOILS.length > 5) BOILS.shift(); };
function haze(dt) {
  hzN.value = 0; if (Q3.lo) return; camera.updateMatrixWorld(); for (const b of BLASTS) hot(b.p, b.r * 2.6, 1); for (let i = BOILS.length - 1; i >= 0; i--) { const b = BOILS[i]; b.t += dt; b.p.y += dt * 2.2; if (b.t > 2.4) { BOILS.splice(i, 1); continue; } hot(b.p, b.r * (1 + b.t * .4), 1.2 * (1 - b.t / 2.4)); }
  for (const j of JETS) if (j.m.visible && j.o === 1) hot(j.m.position.clone().addScaledVector(j.d, .9 + j.k * .8), .9 + j.k * .7, j.k * .9); if (me.form) hot(me.chest, 2.2, .55);
}
let leafM = null; const uSV = { value: V3() }, uSC = { value: V3() };
function leafMat() {
  if (leafM) return leafM; leafM = paint(); const was = leafM.onBeforeCompile; leafM.onBeforeCompile = (s, r) => { was.call(leafM, s, r); Object.assign(s.uniforms, { uSV, uSC }); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSV, uSC;').replace('#include <opaque_fragment>', `{ vec3 q = diffuseColor.rgb; float hi9 = max(q.r, max(q.g, q.b)), lf = smoothstep(.30, .62, (hi9 - min(q.r, min(q.g, q.b))) / max(hi9, .01)) * (q.g > q.r * .92 ? 1. : smoothstep(2., 3., q.r / max(q.g, .01))); float bk = pow(max(dot(normalize(vViewPosition), -uSV), 0.), 3.); outgoingLight += q * uSC * vec3(1.05, 1.15, .45) * lf * (bk * .95 + .05); }\n#include <opaque_fragment>`); };
  leafM.customProgramCacheKey = () => 'stitch-leaf'; return leafM;
}
function realTick(dt) { uSV.value.copy(SUND).transformDirection(camera.matrixWorldInverse); if (MIX) uSC.value.copy(MIX.sun).multiplyScalar(MIX.si * .34); haze(dt); }
const round_ = a => { if (!a) return a; const f = (x, y) => { const l = hypot(x, y); if (l < .001) return [0, 0]; const k = clamp((l - .16) / .80) ** 1.35 / l; return [x * k, y * k]; }; return [...f(a[0], a[1]), ...f(a[2], a[3])]; };
