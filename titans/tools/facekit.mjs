// The same living faces for Ninth & Nowhere, which is built from modules: node titans/tools/facekit.mjs writes ninth/src/facekit.js.
import { readFileSync as R, writeFileSync as W } from 'node:fs'; const T = new URL('../', import.meta.url), core = R(new URL('shared/00-core.js', T), 'utf8'), i = core.indexOf('const FACE_V ='), j = core.indexOf('// ---- the painted material', i);
const map = R(new URL('shared/31-facemap.js', T), 'utf8'), run = R(new URL('shared/32-faces.js', T), 'utf8');
const out = `// written by titans/tools/facekit.mjs from titans/shared: change it there
import { THREE, PI, sin, abs, min, max, exp, hypot, random, clamp } from './core.js'; import { GEO } from './kit.js'; const G = { t: 0 }, rnd = (a, b) => a + random() * (b - a);
${map}${core.slice(i, j)}${run}
export const faceU = () => ({ face: { value: new THREE.Vector4() }, talk: { value: new THREE.Vector4() }, moA: { value: new THREE.Vector4() }, moB: { value: new THREE.Vector4() } });
export function faceShader(s, u) { const m = faceMaps(); Object.assign(s.uniforms, { uFace: u.face, uTalk: u.talk, uMoA: u.moA, uMoB: u.moB, uFmP: m[0], uFmN: m[1] }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\\nuniform vec4 uFace, uTalk;').replace('void main() {', FACE_FN + '\\nvoid main() {').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\\n moodAt(position); if (dot(moodN, moodN) > 1e-6) objectNormal = normalize(objectNormal + moodN);').replace('#include <begin_vertex>', '#include <begin_vertex>\\ntransformed += moodP;' + FACE_V); }
export function faceGo(A, dt) { G.t = performance.now() / 1000; const u = A.mat.u; if (!u.moA) return; if (u.flash.value.r > .045) A.fcHurt = .7; A.fcBusy = A.act && A.act.c.hit > 0 ? 1 : 0; faceRun(A, dt); if (!A.fcEyes) return;
  const say = A.fcTalk || A.act?.n === 'talk' || A.over?.n === 'talk', T = u.talk.value, S = A.fcSay ||= {}, q = say ? sin(G.t * 9.3 + A.fcPh) * sin(G.t * 5.1) : 0; S.oo = max(0, q) * .5; S.ee = max(0, -q) * .4; if (say) T.x += (abs(sin(G.t * 7.7 + A.fcPh)) * (.45 + .4 * sin(G.t * 3.1)) - T.x) * min(1, dt * 18); }
`;
W(new URL('../ninth/src/facekit.js', T), out); console.log('faces written');
