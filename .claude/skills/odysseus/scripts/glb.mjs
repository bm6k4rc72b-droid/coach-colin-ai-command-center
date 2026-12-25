#!/usr/bin/env node
// A 3D prop from a local model (image-to-3D, text-to-3D) checked before it goes in a set: read straight from the GLB, no library.
// guides/tools/blender.md, "Local image-to-3D props".
//   node scripts/glb.mjs info prop.glb [--height 0.9]     meshes, triangles, size, open edges (holes) and the scale to real size
//   node scripts/glb.mjs blender prop.glb --height 0.9    a Blender Python script that imports it at real size, standing on the floor
//   node scripts/glb.mjs collide prop.glb [--shape auto|box|sphere|capsule] [--shrink 0.03] [--height 0.9] [--out prop.collide.json]
//        the simple shape a game bumps into (guides/game.md, "The parts a game model needs"): a box, a ball or an upright capsule from
//        the model's own bounds, a little smaller than the model, with the lines for three.js and Rapier. One shape only: a model
//        that fills little of its box (a table, an arch) gets a warning to split it. Idea: wrong-nebula/hullyeah (collision shapes),
//        from its one-line description only; its code was not read and none is used.
//   node scripts/glb.mjs check prop.glb [--height 0.9] [--width 0.5] [--depth 0.5] [--tris 100000] [--floor no]
//        would it pass on a set: parts hanging in the air (touching nothing), pieces lost far away, not standing on its floor, too heavy, and its real size within 10 % of the prop card. Exit 2 with what and where (--floor no: a rider, a lamp), so a prop made in code or by
//        an agent is measured, not only looked at. Idea from gaoypeng/3dcodebench (Apache-2.0), written fresh.
//   node scripts/glb.mjs test
// --height is the prop's real height in metres, from its prop card. glTF is Y-up, 1 unit = 1 metre.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const opts = list => { const o = { _: [] }; for (let i = 0; i < list.length; i++) { const k = list[i]; if (!k.startsWith('--')) { o._.push(k); continue } const v = list[++i]; if (v === undefined) throw Error(`${k} needs a value after it`); o[k.slice(2)] = v } return o };
const SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, COMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

export function readGlb(file) {
  const b = fs.readFileSync(file);
  if (b.length < 20 || b.toString('latin1', 0, 4) !== 'glTF') throw Error(`${path.basename(file)} is not a GLB (binary glTF) file`);
  if (b.readUInt32LE(4) !== 2) throw Error(`${path.basename(file)} is glTF version ${b.readUInt32LE(4)}; only version 2 is read`);
  let at = 12, json = null, bin = null;
  while (at + 8 <= b.length) { const len = b.readUInt32LE(at), type = b.toString('latin1', at + 4, at + 8); const body = b.subarray(at + 8, at + 8 + len); if (type === 'JSON') json = JSON.parse(body.toString('utf8').replace(/[\0\s]+$/, '')); else if (type === 'BIN\0') bin = body; at += 8 + len }
  if (!json) throw Error(`${path.basename(file)} has no JSON chunk`);
  const read = (acc) => { // an accessor's numbers (indices only need this)
    const a = json.accessors[acc], v = json.bufferViews[a.bufferView], n = a.count * COMP[a.type], sz = SIZE[a.componentType], off = (v.byteOffset || 0) + (a.byteOffset || 0), stride = v.byteStride || sz * COMP[a.type];
    const out = new Array(n); for (let i = 0; i < a.count; i++) for (let c = 0; c < COMP[a.type]; c++) { const p = off + i * stride + c * sz; out[i * COMP[a.type] + c] = a.componentType === 5126 ? bin.readFloatLE(p) : sz === 1 ? bin.readUInt8(p) : sz === 2 ? bin.readUInt16LE(p) : bin.readUInt32LE(p) }
    return out;
  };
  if ((json.extensionsRequired || []).length) throw Error(`${path.basename(file)} needs ${json.extensionsRequired.join(', ')} (compressed): open it in Blender and export it again as a plain GLB`);
  if (!bin && (json.buffers || []).length) throw Error(`${path.basename(file)} keeps its data in a separate file (${json.buffers[0].uri || 'a .bin'}): export it as one .glb`);
  // world matrices from the node tree (glTF: column-major, T * R * S), so a scaled or moved node gives its real size
  const mul = (A, B) => { const C = new Array(16).fill(0); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) for (let k = 0; k < 4; k++) C[c * 4 + r] += A[k * 4 + r] * B[c * 4 + k]; return C };
  const local = n => { if (n.matrix) return n.matrix; const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1], [tx, ty, tz] = n.translation || [0, 0, 0];
    return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0, 2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0, 2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1] };
  const nodes = json.nodes || [], uses = [], seen = new Set(), visit = (i, M) => { if (seen.has(i)) return; seen.add(i); const n = nodes[i], W = mul(M, local(n)); if (n.mesh !== undefined) uses.push([n.mesh, W]); for (const c of n.children || []) visit(c, W) };
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], roots = (json.scenes?.[json.scene ?? 0]?.nodes) || nodes.map((_, i) => i).filter(i => !nodes.some(n => (n.children || []).includes(i)));
  roots.forEach(i => visit(i, I)); if (!uses.length) (json.meshes || []).forEach((_, i) => uses.push([i, I]));
  const meshes = json.meshes || [], mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; let tris = 0, open = 0, vol = 0; const pts = [];
  for (const [mi, W] of uses) for (const p of meshes[mi]?.primitives || []) {
    if ((p.mode ?? 4) !== 4) continue; const pa = json.accessors[p.attributes.POSITION];
    if (pa.bufferView === undefined) throw Error(`${path.basename(file)} stores its shapes compressed: export it again as a plain GLB`);
    const pos = read(p.attributes.POSITION), at = k => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]];
    for (let k = 0; k < pa.count; k++) { const [x, y, z] = at(k); for (let d = 0; d < 3; d++) { const v = W[d] * x + W[4 + d] * y + W[8 + d] * z + W[12 + d]; mn[d] = Math.min(mn[d], v); mx[d] = Math.max(mx[d], v) } }
    // edges keyed by where the corners are, not their numbers: a mesh split at its texture seams is still closed
    const key = k => at(k).map(v => Math.round(v * 1e5)).join(','), idx = p.indices !== undefined ? read(p.indices) : Array.from({ length: pa.count }, (_, i) => i), edges = new Map();
    const wp = k => { const [x, y, z] = at(k); return [0, 1, 2].map(d => W[d] * x + W[4 + d] * y + W[8 + d] * z + W[12 + d]) }; for (let k = 0; k < pa.count; k++) pts.push(wp(k)); // volume inside the surface: the sum of the little pyramids from the origin to each triangle
    for (let i = 0; i + 2 < idx.length; i += 3) { const [a, b, c] = [wp(idx[i]), wp(idx[i + 1]), wp(idx[i + 2])]; vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6 }
    for (let i = 0; i + 2 < idx.length; i += 3) { tris++; const c = [key(idx[i]), key(idx[i + 1]), key(idx[i + 2])]; for (const [x, y] of [[c[0], c[1]], [c[1], c[2]], [c[2], c[0]]]) { const e = x < y ? x + '|' + y : y + '|' + x; edges.set(e, (edges.get(e) || 0) + 1) } }
    for (const n of edges.values()) if (n !== 2) open++;
  }
  // how round it is, from where its corners sit (this works on a surface with holes too): seen from above, how far the farthest corner is
  // from the upright axis against half the width (a round post 1, a square one 1.41); and how evenly far every corner is from the middle (a ball)
  const c = mn.map((v, k) => (v + mx[k]) / 2), dist = pts.map(q => Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2])), mean = dist.reduce((a, b) => a + b, 0) / (dist.length || 1);
  const round = { plan: Math.max(0, ...pts.map(q => Math.hypot(q[0] - c[0], q[2] - c[2]))) / (Math.max(mx[0] - mn[0], mx[2] - mn[2]) / 2 || 1), ball: mean / (Math.min(...mx.map((v, k) => v - mn[k])) / 2 || 1), spread: Math.sqrt(dist.reduce((a, b) => a + (b - mean) ** 2, 0) / (dist.length || 1)) / (mean || 1) };
  return { islands: () => islands(uses.flatMap(([mi, W]) => (meshes[mi]?.primitives || []).filter(p => (p.mode ?? 4) === 4).map(p => ({ pos: read(p.attributes.POSITION), idx: p.indices !== undefined ? read(p.indices) : null, W })))), round, meshes: meshes.length, tris, min: mn, max: mx, size: mx.map((v, k) => v - mn[k]), open, volume: Math.abs(vol), materials: (json.materials || []).length, textures: (json.images || []).length };
}

function info(o) {
  const f = o._[1]; if (!f || !fs.existsSync(f)) throw Error('node scripts/glb.mjs info prop.glb [--height 0.9]');
  const g = readGlb(f), [w, h, d] = g.size;
  const lines = [`${path.basename(f)}: ${g.meshes} mesh${g.meshes === 1 ? '' : 'es'}, ${g.tris} triangle${g.tris === 1 ? '' : 's'}, ${g.materials} material(s), ${g.textures} texture(s)`,
    `size: ${w.toFixed(2)} x ${h.toFixed(2)} x ${d.toFixed(2)} (width x height x depth, in model units)`,
    g.open ? `${g.open} open edges: holes or loose faces. Close them (Blender: Select Non-Manifold, then fill) before it casts shadows or prints` : 'closed: no open edges'];
  if (o.height) { const s = Number(o.height) / (h || 1); lines.push(`scale ${s.toPrecision(3)} makes it ${o.height} m tall (its prop card)`) }
  if (g.tris > 100000) lines.push(`${g.tris} triangles is heavy for a prop: decimate it (guides/game.md, "Budgets")`);
  console.log(lines.join('\n'));
}
// The one simple shape a game uses for bumping into a prop, from what readGlb found. Pure: numbers in, the shape out.
export function collider(g, { shape = 'auto', shrink = 0.03, scale = 1 } = {}) {
  const [w, h, d] = g.size.map(v => v * scale), centre = g.min.map((v, k) => +((v + g.max[k]) / 2 * scale).toFixed(4)), box = w * h * d, k = 1 - shrink, n = v => +v.toFixed(4);
  const fill = !g.open && box > 0 ? g.volume * scale ** 3 / box : null, r = g.round;
  let pick = shape, why = 'asked for';
  if (shape === 'auto') {
    if (Math.max(w, h, d) / Math.min(w, h, d) <= 1.15 && r.ball > 0.9 && r.ball < 1.25 && r.spread < 0.1) { pick = 'sphere'; why = 'as wide as tall as deep, with every corner about as far from the middle' }
    else if (h >= 1.6 * Math.max(w, d) && Math.max(w, d) / Math.min(w, d) <= 1.25 && r.plan <= 1.1) { pick = 'capsule'; why = 'tall, about as wide as deep, and round seen from above' }
    else { pick = 'box'; why = fill !== null && fill < 0.35 ? 'no simple shape fits it well, so this is its outer box' : 'neither a ball nor a round upright post' }
  }
  const out = { shape: pick, why, centre, shrink, scale: n(scale), fill: fill === null ? null : n(fill) };
  if (pick === 'box') out.half = [w, h, d].map(v => n(v / 2 * k));
  else if (pick === 'sphere') out.radius = n(Math.min(w, h, d) / 2 * k);
  else { out.radius = n(Math.min(Math.max(w, d) / 2, h / 2) * k); out.halfHeight = n(Math.max(0, h / 2 * k - out.radius)) } // Rapier's capsule: half the straight part, then the radius
  return out;
}
function collide(o) {
  const f = o._[1]; if (!f || !fs.existsSync(f)) throw Error('node scripts/glb.mjs collide prop.glb [--shape auto|box|sphere|capsule] [--shrink 0.03] [--height 0.9] [--out prop.collide.json]');
  const shape = o.shape || 'auto'; if (!['auto', 'box', 'sphere', 'capsule'].includes(shape)) throw Error('--shape is auto, box, sphere or capsule');
  const shrink = o.shrink === undefined ? 0.03 : Number(o.shrink); if (!(shrink >= 0 && shrink <= 0.2)) throw Error('--shrink is how much smaller than the model the shape is, from 0 to 0.2 (0.03 is 3%)');
  if (o.height !== undefined && !(Number(o.height) > 0)) throw Error('--height is the prop\'s real height in metres, such as 0.9');
  const g = readGlb(f); if (!g.tris) throw Error(`${path.basename(f)} has no triangles to bump into`);
  if (Math.min(...g.size) < 1e-6) throw Error(`${path.basename(f)} is flat (${g.size.map(v => v.toFixed(2)).join(' x ')}): a flat card has nothing to bump into. Give it thickness, or use a plane in the game`);
  const c = collider(g, { shape, shrink, scale: o.height ? Number(o.height) / g.size[1] : 1 }), [x, y, z] = c.centre;
  const dims = c.shape === 'box' ? `half ${c.half.map(v => v.toFixed(3)).join(' x ')}` : c.shape === 'sphere' ? `radius ${c.radius.toFixed(3)}` : `radius ${c.radius.toFixed(3)}, half the straight part ${c.halfHeight.toFixed(3)}, upright`;
  c.three = c.shape === 'box' ? `new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(${x}, ${y}, ${z}), new THREE.Vector3(${c.half.map(v => +(v * 2).toFixed(4)).join(', ')}))` : c.shape === 'sphere' ? `new THREE.Sphere(new THREE.Vector3(${x}, ${y}, ${z}), ${c.radius})` : `new Capsule(new THREE.Vector3(${x}, ${+(y - c.halfHeight).toFixed(4)}, ${z}), new THREE.Vector3(${x}, ${+(y + c.halfHeight).toFixed(4)}, ${z}), ${c.radius})  // three/addons/math/Capsule.js`;
  c.rapier = (c.shape === 'box' ? `RAPIER.ColliderDesc.cuboid(${c.half.join(', ')})` : c.shape === 'sphere' ? `RAPIER.ColliderDesc.ball(${c.radius})` : `RAPIER.ColliderDesc.capsule(${c.halfHeight}, ${c.radius})`) + `.setTranslation(${x}, ${y}, ${z})`;
  const lines = [`${path.basename(f)}: ${c.shape} (${c.why}), centre ${c.centre.map(v => v.toFixed(3)).join(', ')}, ${dims}`, `${Math.round(shrink * 100)}% smaller than the model${o.height ? `, sized to ${o.height} m tall` : ', in model units'}; the centre is measured from the model's own origin`, `three.js: ${c.three}`, `Rapier:   ${c.rapier}`];
  if (c.fill !== null && c.fill < 0.35) lines.push(`Warning: the model fills ${Math.round(c.fill * 100)}% of its box (a table, an arch, an L or a thin frame): one shape blocks the empty part too. Split it into a few boxes by hand, one per solid part`);
  if (c.fill === null) lines.push(`${g.open} open edges: how much of its box the model fills could not be measured, so look at the shape in the game`);
  lines.push('Test it in the game: the player cannot walk through it or hit an invisible wall.');
  if (o.out) { if (fs.existsSync(o.out)) throw Error(`${o.out} is already there and is kept: give another --out`); fs.writeFileSync(o.out, JSON.stringify({ file: path.basename(f), ...c }, null, 1) + '\n'); lines.push(`wrote ${o.out}`) }
  console.log(lines.join('\n'));
}
function blender(o) {
  const f = o._[1]; if (!f || !fs.existsSync(f) || !o.height) throw Error('node scripts/glb.mjs blender prop.glb --height <real height in metres>');
  const g = readGlb(f), s = Number(o.height) / (g.size[1] || 1), file = path.resolve(f).replace(/\\/g, '/');
  console.log(`import bpy\nbefore = set(bpy.data.objects)\nbpy.ops.import_scene.gltf(filepath=${JSON.stringify(file)})\nnew = [ob for ob in bpy.data.objects if ob not in before]\nfor ob in new:\n    if ob.parent is None:\n        ob.scale = (ob.scale[0] * ${s}, ob.scale[1] * ${s}, ob.scale[2] * ${s})\nbpy.context.view_layer.update()\nlow = min((ob.matrix_world @ v.co).z for ob in new if ob.type == 'MESH' for v in ob.data.vertices)\nfor ob in new:\n    if ob.parent is None:\n        ob.location.z -= low\nprint('imported ${path.basename(f)} at ${o.height} m tall, standing on the floor')`);
}

// the pieces of a model: triangles that share a corner are one piece, each with its box
function islands(prims) {
  const id = new Map(), P = [], up = [], root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }, T = [];
  for (const { pos, idx, W } of prims) { const n = pos.length / 3, num = new Array(n); for (let k = 0; k < n; k++) { const [x, y, z] = [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]], v = [0, 1, 2].map(d => W[d] * x + W[4 + d] * y + W[8 + d] * z + W[12 + d]), key = v.map(c => Math.round(c * 1e4)).join(); let i = id.get(key); if (i === undefined) { i = P.push(v) - 1; up.push(i); id.set(key, i) } num[k] = i }
    const I = idx || num.map((_, i) => i); for (let i = 0; i + 2 < I.length; i += 3) { const [a, b, c] = [num[I[i]], num[I[i + 1]], num[I[i + 2]]]; T.push([a, b, c]); up[root(b)] = root(a); up[root(c)] = root(a) } }
  const by = new Map(); for (const [a, b, c] of T) { const r = root(a); if (!by.has(r)) by.set(r, { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9], tris: 0 }); const g = by.get(r); g.tris++; for (const i of [a, b, c]) for (let d = 0; d < 3; d++) { g.min[d] = Math.min(g.min[d], P[i][d]); g.max[d] = Math.max(g.max[d], P[i][d]) } }
  return [...by.values()];
}
// would it pass on a set: { bad: [what], notes: [what], parts }
export function check(g, o = {}) {
  const bad = [], notes = [], I = g.islands(), size = Math.max(...g.size), gap = size * 0.012, mm = v => v >= 1 ? v.toFixed(2) + ' ' : v.toFixed(3) + ' '; if (!I.length) return { bad: ['there is nothing in it: no triangles'], notes, parts: 0 };
  // two pieces touch when their boxes meet within about 1 % of the prop
  const apart = (a, b) => Math.hypot(...[0, 1, 2].map(d => Math.max(0, a.min[d] - b.max[d], b.min[d] - a.max[d]))), low = g.min[1], held = new Set(I.filter(p => p.min[1] - low <= gap)); let grew = held.size > 0, left = I.filter(p => !held.has(p)); if (I.length <= 4000) while (grew && left.length) { grew = false; for (const p of left) for (const h of held) if (apart(p, h) <= gap) { held.add(p); grew = true; break } left = left.filter(p => !held.has(p)) } else left = [];
  const big = I.slice().sort((a, b) => b.tris - a.tris)[0], at = p => `at ${p.min.map((v, d) => ((v + p.max[d]) / 2).toFixed(2)).join(', ')}`;
  const lost = I.filter(p => p !== big && I.length > 2 && I.filter(q => q !== p).every(q => apart(p, q) > 1.5 * Math.max(...q.max.map((v, d) => v - q.min[d]), 0.05))); for (const p of lost.slice(0, 4)) bad.push(`a piece of ${p.tris} triangles lies far away from the rest, ${at(p)}: delete it, or join it on`);
  const air = left.filter(p => !lost.includes(p)); if (air.length) { const d = Math.min(...air.flatMap(p => [...held].map(h => apart(p, h)))); bad.push(`${air.length} of ${I.length} pieces ${air.length > 1 ? 'hang' : 'hangs'} in the air (${air.slice(0, 3).map(at).join('; ')}): the nearest gap is ${mm(d)}m. Pieces must touch, or go slightly into each other`) }
  if (o.floor !== 'no' && Math.abs(low) > Math.max(0.002, g.size[1] * 0.02)) bad.push(`not on the floor: its lowest point is at ${mm(low)}m, so it floats or sinks where it is put`);
  for (const [k, d, up, down] of [['height', 1, 'taller', 'shorter'], ['width', 0, 'wider', 'narrower'], ['depth', 2, 'deeper', 'shallower']]) if (o[k] !== undefined) { const want = Number(o[k]); if (!(want > 0)) throw Error(`--${k} is its real size in metres`); if (Math.abs(g.size[d] - want) / want > 0.1) bad.push(`${g.size[d] > want ? up : down} than its card: ${mm(g.size[d])}m, the real one is ${want} m`) }
  const most = Number(o.tris || 100000); if (g.tris > most) bad.push(`${g.tris} triangles, ${most} at most: decimate it (guides/game.md, "Budgets")`); if (Math.min(...g.size) < size * 0.002) notes.push('it is flat: fine for a poster or a leaf, not for a thing seen from the side'); if (g.open) notes.push(`${g.open} open edges: holes, fine when nobody sees inside`); return { bad, notes, parts: I.length };
}
// a GLB from boxes, for the self-test: [x, y, z, w, h, d] each its own mesh
function boxes(list) { const pos = [], idx = []; for (const [x, y, z, w, h, d] of list) { const b = pos.length / 3; for (const a of [0, 1]) for (const c of [0, 1]) for (const e of [0, 1]) pos.push(x + (a - 0.5) * w, y + c * h, z + (e - 0.5) * d); for (const f of [[0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5], [0, 4, 5], [0, 5, 1], [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]]) idx.push(...f.map(i => i + b)) }
  const P = Buffer.from(new Float32Array(pos).buffer), I = Buffer.from(new Uint32Array(idx).buffer), bin = Buffer.concat([P, I]), j = { asset: { version: '2.0' }, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }], buffers: [{ byteLength: bin.length }], bufferViews: [{ buffer: 0, byteLength: P.length }, { buffer: 0, byteOffset: P.length, byteLength: I.length }], accessors: [{ bufferView: 0, componentType: 5126, count: pos.length / 3, type: 'VEC3' }, { bufferView: 1, componentType: 5125, count: idx.length, type: 'SCALAR' }] };
  let t = JSON.stringify(j); t += ' '.repeat((4 - t.length % 4) % 4); const h = (n, k) => { const b = Buffer.alloc(8); b.writeUInt32LE(n, 0); b.write(k, 4, 'latin1'); return b }, all = [h(t.length, 'JSON'), Buffer.from(t), h(bin.length, 'BIN\0'), bin], head = Buffer.alloc(12); head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + all.reduce((n, b) => n + b.length, 0), 8); return Buffer.concat([head, ...all]) }
function selfTest() {
  let bad = 0; const T = (c, m) => { if (!c) { bad++; console.error('FAIL glb: ' + m) } }, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'odysseus-glb-')), go = (list, o = {}) => { const f = path.join(tmp, 'x.glb'); fs.writeFileSync(f, boxes(list)); return check(readGlb(f), o) };
  try {
    const stool = [[0, 0.4, 0, 0.4, 0.05, 0.4], [-0.15, 0, -0.15, 0.04, 0.4, 0.04], [0.15, 0, -0.15, 0.04, 0.4, 0.04], [0.15, 0, 0.15, 0.04, 0.4, 0.04], [-0.15, 0, 0.15, 0.04, 0.4, 0.04]], s = go(stool, { height: 0.45 }); T(!s.bad.length && s.parts === 5, 'a stool whose legs touch the seat passes: ' + JSON.stringify(s));
    T(/hangs? in the air/.test(go([...stool, [0, 0.7, 0, 0.1, 0.1, 0.1]]).bad.join()), 'planted fault: a piece hanging over the seat'); T(/hangs? in the air/.test(go(stool.map((b, i) => i ? [b[0], b[1], b[2], b[3], 0.33, b[5]] : b)).bad.join()), 'planted fault: legs that stop 7 cm short of the seat');
    T(/far away/.test(go([...stool, [6, 0, 0, 0.1, 0.1, 0.1]]).bad.join()), 'planted fault: a piece lost 6 m away'); T(/taller|shorter|high/.test(go(stool, { height: 0.9 }).bad.join()), 'planted fault: half the size of its card'); T(/not on the floor/.test(go(stool.map(b => [b[0], b[1] + 0.3, ...b.slice(2)])).bad.join()), 'planted fault: the whole prop floats');
    T(/triangles/.test(go(stool, { tris: 40 }).bad.join()), 'planted fault: over its budget');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
  console.log(bad ? `glb self-test: ${bad} FAILED` : 'glb self-test: ok'); process.exit(bad ? 1 : 0);
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try {
    const o = opts(process.argv.slice(2)), c = o._[0];
    if (c === 'test') selfTest(); else if (c === 'check') { const f = o._[1]; if (!f || !fs.existsSync(f)) throw Error('node scripts/glb.mjs check prop.glb [--height 0.9]'); const b = check(readGlb(f), o); for (const x of b.notes) console.log('note ' + x); for (const x of b.bad) console.log('REFUSED ' + x); console.log(b.bad.length ? `${b.bad.length} to fix in ${path.basename(f)}` : `ok ${path.basename(f)}: ${b.parts} part${b.parts === 1 ? '' : 's'}, all joined, standing on the floor`); process.exitCode = b.bad.length ? 2 : 0 }
    else if (c === 'info') info(o); else if (c === 'blender') blender(o); else if (c === 'collide') collide(o);
    else throw Error('Use info, check, blender or collide (node scripts/glb.mjs info prop.glb)');
  } catch (e) { if (e?.code) throw e; throw Error(String(e?.message || e).trim().split(/\r?\n/).map(s => s.replace(/\.$/, '')).join('; ')) }
}
