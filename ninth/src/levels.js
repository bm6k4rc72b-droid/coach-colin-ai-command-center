// made by titans/tools/wickedkit.mjs from titans/shared/34-levels.js: change it there
import { THREE } from './core.js';
import { MeshoptSimplifier as SIMPLE } from 'meshoptimizer/simplifier';
// The further off a thing is, the fewer triangles it needs. Each shape gets two lighter copies that share its points, worked out once, the first time it is far away.
// The idea of a ladder of detail for a whole landscape is M-Terrain's (github.com/mohsenph69/Godot-MTerrain-plugin, MIT).
const Levels = (() => {
  const seen = new WeakMap(), ON = { on: 1 }; let G3 = null; const use = T => { G3 = T; };
  // points joined by triangles share one piece of the picture; points of different pieces must never stand in for each other
  function patches(I, n) { const U = new Uint32Array(n).map((_, i) => i), top = i => { while (U[i] !== i) i = U[i] = U[U[i]]; return i; }; for (let i = 0; i < I.count; i += 3) { const a = top(I.getX(i)); U[top(I.getX(i + 1))] = a; U[top(I.getX(i + 2))] = a; } for (let i = 0; i < n; i++) U[i] = top(i); return U; }
  function thin(g, cells) {   // every small cell keeps one of its points; triangles that fall flat are dropped
    const P = g.attributes.position, n = P.count, I = g.index, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const v = P.getComponent(i, k); if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } const big = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / cells, M = new Map(), isl = g.attributes.uv && I ? patches(I, n) : null, rep = new Uint32Array(n), out = [], had = new Set(), N = g.attributes.normal;
    for (let i = 0; i < n; i++) { const f = N ? (N.getX(i) > .5 ? 1 : N.getX(i) < -.5 ? 2 : 0) * 9 + (N.getY(i) > .5 ? 1 : N.getY(i) < -.5 ? 2 : 0) * 3 + (N.getZ(i) > .5 ? 1 : N.getZ(i) < -.5 ? 2 : 0) : 0, k = Math.round((P.getX(i) - lo[0]) / big) + ',' + Math.round((P.getY(i) - lo[1]) / big) + ',' + Math.round((P.getZ(i) - lo[2]) / big), q = k + ',' + f + (isl ? ',' + isl[i] : ''); if (!M.has(q)) M.set(q, i); rep[i] = M.get(q); if (!M.has(k)) M.set(k, M.size); }
    const cell = i => Math.round((P.getX(i) - lo[0]) / big) + ',' + Math.round((P.getY(i) - lo[1]) / big) + ',' + Math.round((P.getZ(i) - lo[2]) / big), c = I ? I.count : n; for (let i = 0; i < c; i += 3) { const v = [0, 1, 2].map(j => rep[I ? I.getX(i + j) : i + j]), w = v.map(cell); if (w[0] === w[1] || w[1] === w[2] || w[0] === w[2]) continue; const key = [...w].sort().join('|'); if (had.has(key)) continue; had.add(key); out.push(...v); }
    const t = new G3.BufferGeometry(); for (const k in g.attributes) t.setAttribute(k, g.attributes[k]); t.setIndex(out); if (!g.boundingSphere) g.computeBoundingSphere(); t.boundingSphere = g.boundingSphere; t.boundingBox = g.boundingBox; return t;
  }
  // people: meshoptimizer's simplifier (github.com/zeux/meshoptimizer, MIT) closes up folds of cloth without opening cracks along them
  function fold(g, l) { const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = U ? null : g.attributes.color, w = U ? 5 : C ? 6 : 3, n = P.count, I = g.index, p = new Float32Array(n * 3), a = new Float32Array(n * w); for (let i = 0; i < n; i++) { p[i * 3] = P.getX(i); p[i * 3 + 1] = P.getY(i); p[i * 3 + 2] = P.getZ(i); a[i * w] = N.getX(i); a[i * w + 1] = N.getY(i); a[i * w + 2] = N.getZ(i); if (U) { a[i * w + 3] = U.getX(i); a[i * w + 4] = U.getY(i); } else if (C) { a[i * w + 3] = C.getX(i); a[i * w + 4] = C.getY(i); a[i * w + 5] = C.getZ(i); } }
    const want = Math.floor(I.count * (l === 1 ? .3 : .07) / 3) * 3, r = SIMPLE.simplifyWithAttributes(Uint32Array.from(I.array), p, 3, a, w, (l === 1 ? [.25, .25, .25, .6, .6, .6] : [.1, .1, .1, .2, .2, .2]).slice(0, w), null, want, l === 1 ? .02 : .08, l === 1 ? [] : ['Prune'])[0]; const t = new G3.BufferGeometry(); for (const k in g.attributes) t.setAttribute(k, g.attributes[k]); t.setIndex(new G3.BufferAttribute(n < 65536 ? new Uint16Array(r) : r, 1)); if (!g.boundingSphere) g.computeBoundingSphere(); t.boundingSphere = g.boundingSphere; t.boundingBox = g.boundingBox; return t; }
  let ready = 0; SIMPLE.ready.then(() => { ready = 1; });
  const tris = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
  // level 1 and 2 of a shape. Something already simple stays as it is
  function of(g, l) { if (!ON.on || l <= 0) return g; let L = seen.get(g); if (!L) seen.set(g, L = [g, null, null]); if (!L[l]) { const T = tris(g); if (T < 160) L[l] = g; else { const t = ready && g.index && g.attributes.skinIndex && g.attributes.normal ? fold(g, l) : thin(g, g.attributes.uv && g.attributes.skinIndex ? l === 1 ? 46 : 20 : l === 1 ? 26 : 10); L[l] = tris(t) < 12 ? of(g, l - 1) : tris(t) > T * .9 ? g : t; } } return L[l]; }
  return { use, of, patches, tris, ON };
})();
Levels.use(THREE);
export { Levels };
