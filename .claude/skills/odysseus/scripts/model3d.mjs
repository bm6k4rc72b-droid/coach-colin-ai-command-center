#!/usr/bin/env node
// A finished 3D model from a plain request, free: built in code from real-size parts (data/models.json), no AI, no credits.
//   node scripts/model3d.mjs make "<request>" --out <folder> [--colour red|#c0392b] [--seconds 6] [--size 1080]
//        writes model.glb (real size, metres, Y up, standing on the floor), viewer.html (one file: spin it with the mouse,
//        opens on double-click, works offline), turntable.mp4 (one slow turn), poster.png, model.json, then runs the check.
//   node scripts/model3d.mjs make --from <your.glb> --out <folder>      the same viewer, turntable, poster and check for a model you bring
//   node scripts/model3d.mjs list                                       what it can build, with the words that find each one
//   node scripts/model3d.mjs check <folder>                             the 3D final check: one line per check, exit 1 on any FAIL
//   node scripts/model3d.mjs test                                       self-test (no browser needed)
// A request with no recipe is refused in one line with the list, never a wrong model. Add a recipe in data/models.json.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readGlb, check as propCheck } from './glb.mjs';
import { threePath, needThree } from './three-path.mjs';
import { inlineLocal, diskLinks, stem } from './kit.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), skill = path.join(here, '..'), ADDONS = path.join(skill, 'vendor', 'three-addons');
export const RECIPES = () => JSON.parse(fs.readFileSync(path.join(skill, 'data', 'models.json'), 'utf8')).recipes;
export const COLOURS = { red: '#c0392b', orange: '#e67e22', yellow: '#f1c40f', gold: '#d4a017', green: '#2e8b57', blue: '#2f6fb5', navy: '#1f3a68', teal: '#1f8a8a', purple: '#7d3c98', violet: '#8e44ad', pink: '#e88bb0', white: '#f4f4f2', black: '#1c1c1e', grey: '#8a8d91', gray: '#8a8d91', silver: '#c0c4c9', brown: '#7b4b2a', beige: '#d9c7a3', cream: '#f1e6cf', mint: '#98d8b8', turquoise: '#36b5a8' };

// ---------- the request: which recipe, which colour ----------
const toks = s => String(s).toLowerCase().match(/[a-z0-9#]+/g) || [];
export function pick(request, recipes = RECIPES()) {
  const w = toks(request), st = w.map(stem); let best = null;
  for (const [name, r] of Object.entries(recipes)) {
    let sc = 0; if (w.includes(name) || st.includes(stem(name))) sc += 3;
    for (const x of r.words || []) if (w.includes(x) || st.includes(stem(x))) sc += 2;
    if (sc && (!best || sc > best.sc)) best = { name, sc };
  }
  return best && best.name;
}
// the first colour word that is not the background's ("a red mug on a blue background": red)
export function colourOf(request, which = 'subject') {
  const w = toks(request), bgAt = w.findIndex((x, i) => /^(background|backdrop|wall)$/.test(x) || (x === 'on' && /^(background|backdrop)$/.test(w[i + 2] || '')));
  const isBg = i => bgAt >= 0 && i >= bgAt - 2 && i <= bgAt + 2 && w.slice(i, bgAt + 3).some(x => /^(background|backdrop|wall)$/.test(x));
  for (let i = 0; i < w.length; i++) { const c = COLOURS[w[i]] || (/^#[0-9a-f]{6}$/.test(w[i]) ? w[i] : null); if (c && (which === 'bg') === isBg(i)) return c }
  return null;
}

// ---------- shapes (three.js conventions, so the winding faces out) ----------
const V = (x, y, z) => [x, y, z], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] };
// a group is one smooth surface: its normals are averaged where corners meet; separate groups keep a hard edge
function smooth(pos, idx) {
  const acc = new Map(), key = p => p.map(v => Math.round(v * 1e6)).join(',');
  for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [pos[idx[i]], pos[idx[i + 1]], pos[idx[i + 2]]], n = cross(sub(b, a), sub(c, a)); for (const k of [a, b, c].map(key)) { const s = acc.get(k) || [0, 0, 0]; acc.set(k, [s[0] + n[0], s[1] + n[1], s[2] + n[2]]) } }
  return pos.map(p => norm(acc.get(key(p)) || [0, 1, 0]));
}
const group = (pos, idx) => ({ pos, idx, nor: smooth(pos, idx) });
function box([w, h, d]) {
  const F = [[[1, 0, 0], [0, 0, -1], [0, 1, 0], w / 2, d / 2, h / 2], [[-1, 0, 0], [0, 0, 1], [0, 1, 0], w / 2, d / 2, h / 2], [[0, 1, 0], [1, 0, 0], [0, 0, -1], h / 2, w / 2, d / 2], [[0, -1, 0], [1, 0, 0], [0, 0, 1], h / 2, w / 2, d / 2], [[0, 0, 1], [1, 0, 0], [0, 1, 0], d / 2, w / 2, h / 2], [[0, 0, -1], [-1, 0, 0], [0, 1, 0], d / 2, w / 2, h / 2]];
  return F.map(([n, u, v, o, su, sv]) => { const at = (a, b) => [0, 1, 2].map(k => n[k] * o + u[k] * a * su + v[k] * b * sv); return { pos: [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], idx: [0, 1, 2, 0, 2, 3], nor: [n, n, n, n] } });
}
function cyl({ rt = 0.5, rb = 0.5, h = 1, seg = 32 }) {
  const pos = [], idx = []; for (let y = 0; y <= 1; y++) for (let x = 0; x <= seg; x++) { const r = y * (rb - rt) + rt, t = x / seg * 2 * Math.PI; pos.push(V(r * Math.sin(t), -y * h + h / 2, r * Math.cos(t))) }
  for (let x = 0; x < seg; x++) { const a = x, b = seg + 1 + x, c = seg + 2 + x, d = x + 1; idx.push(a, b, d, b, c, d) }
  const out = [group(pos, idx)];
  for (const [r, y, up] of [[rt, h / 2, 1], [rb, -h / 2, -1]]) { if (r <= 0) continue; const p = [V(0, y, 0)], ix = []; for (let x = 0; x <= seg; x++) { const t = x / seg * 2 * Math.PI; p.push(V(r * Math.sin(t), y, r * Math.cos(t))) } for (let x = 1; x <= seg; x++) up > 0 ? ix.push(0, x, x + 1) : ix.push(0, x + 1, x); out.push({ pos: p, idx: ix, nor: p.map(() => [0, up, 0]) }) }
  return out;
}
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s) };
const lumpy = (d, amt) => { let n = 0; for (const [f, a] of [[1.7, 0.5], [3.3, 0.3], [6.1, 0.2]]) n += a * (Math.sin(d[0] * f * 2.1 + 1.3) * Math.sin(d[1] * f * 1.7 + 0.7) * Math.sin(d[2] * f * 2.3 + 2.1) + (hash(Math.round(d[0] * f), Math.round(d[1] * f), Math.round(d[2] * f)) - 0.5) * 0.6); return 1 + amt * n };
// half: only the lower half (a hull, a bowl), open on top: put a lid on it
function sphere({ r = 0.5, ws = 32, hs = 16, noise = 0, half = false }) {
  const pos = [], g = [], idx = [];
  for (let iy = 0; iy <= hs; iy++) { const row = []; for (let ix = 0; ix <= ws; ix++) { const u = ix / ws, v = iy / hs, d = [-Math.cos(u * 2 * Math.PI) * Math.sin(v * Math.PI), Math.cos(v * Math.PI), Math.sin(u * 2 * Math.PI) * Math.sin(v * Math.PI)], k = noise ? lumpy(d, noise) : 1; row.push(pos.length); pos.push(d.map(c => c * r * k)) } g.push(row) }
  for (let iy = half ? hs / 2 : 0; iy < hs; iy++) for (let ix = 0; ix < ws; ix++) { const a = g[iy][ix + 1], b = g[iy][ix], c = g[iy + 1][ix], d = g[iy + 1][ix + 1]; if (iy !== 0) idx.push(a, b, d); if (iy !== hs - 1) idx.push(b, c, d) }
  return [group(pos, idx)];
}
// a profile turned round the Y axis; split at sharp corners so a rim stays crisp
function lathe({ pts, seg = 48 }) {
  const runs = [[pts[0]]];
  for (let i = 1; i < pts.length; i++) { runs[runs.length - 1].push(pts[i]); if (i < pts.length - 1) { const a = sub([...pts[i], 0], [...pts[i - 1], 0]), b = sub([...pts[i + 1], 0], [...pts[i], 0]), cos = (a[0] * b[0] + a[1] * b[1]) / ((Math.hypot(a[0], a[1]) * Math.hypot(b[0], b[1])) || 1); if (cos < Math.cos(Math.PI / 4)) runs.push([pts[i]]) } }
  return runs.filter(r => r.length > 1).map(run => { const pos = [], idx = [], n = run.length;
    for (let i = 0; i <= seg; i++) { const t = i / seg * 2 * Math.PI; for (const [r, y] of run) pos.push(V(r * Math.sin(t), y, r * Math.cos(t))) }
    for (let i = 0; i < seg; i++) for (let j = 0; j < n - 1; j++) { const a = j + i * n, b = j + (i + 1) * n, c = j + 1 + (i + 1) * n, d = j + 1 + i * n; idx.push(a, b, d, c, d, b) }
    return group(pos, idx) });
}
function torus({ R = 0.4, r = 0.1, rs = 16, ts = 48, arc = 360, start = 0 }) {
  const pos = [], idx = [], A = arc / 180 * Math.PI, S = start / 180 * Math.PI;
  for (let j = 0; j <= rs; j++) for (let i = 0; i <= ts; i++) { const u = S + i / ts * A, v = j / rs * 2 * Math.PI; pos.push(V((R + r * Math.cos(v)) * Math.cos(u), (R + r * Math.cos(v)) * Math.sin(u), r * Math.sin(v))) }
  for (let j = 1; j <= rs; j++) for (let i = 1; i <= ts; i++) { const a = (ts + 1) * j + i - 1, b = (ts + 1) * (j - 1) + i - 1, c = (ts + 1) * (j - 1) + i, d = (ts + 1) * j + i; idx.push(a, b, d, b, c, d) }
  return [group(pos, idx)];
}
const flatten = gs => gs.flatMap(g => { const pos = [], idx = [], nor = []; for (let i = 0; i < g.idx.length; i += 3) { const t = [g.pos[g.idx[i]], g.pos[g.idx[i + 1]], g.pos[g.idx[i + 2]]], n = norm(cross(sub(t[1], t[0]), sub(t[2], t[0]))); for (const p of t) { idx.push(pos.length); pos.push(p); nor.push(n) } } return [{ pos, idx, nor }] });
const SHAPES = { box: a => box(a), cyl: a => (a.flat ? flatten(cyl(a)) : cyl(a)), sphere, lathe, torus };

// part placement: scale, then rotate (x, then y, then z), then move; normals turned the same way
function place(gs, { p = [0, 0, 0], r = [0, 0, 0], k = 1 }) {
  const K = Array.isArray(k) ? k : [k, k, k], [ax, ay, az] = r.map(d => d * Math.PI / 180);
  const rot = v => { let [x, y, z] = v; [y, z] = [y * Math.cos(ax) - z * Math.sin(ax), y * Math.sin(ax) + z * Math.cos(ax)]; [x, z] = [x * Math.cos(ay) + z * Math.sin(ay), -x * Math.sin(ay) + z * Math.cos(ay)]; [x, y] = [x * Math.cos(az) - y * Math.sin(az), x * Math.sin(az) + y * Math.cos(az)]; return [x, y, z] };
  return gs.map(g => ({ idx: g.idx, pos: g.pos.map(v => rot(v.map((c, i) => c * K[i])).map((c, i) => c + p[i])), nor: g.nor.map(n => norm(rot(n.map((c, i) => c / K[i])))) }));
}

// ---------- the model: parts with materials, stood on the floor, centred ----------
export function build(name, { colour } = {}) {
  const R = RECIPES()[name]; if (!R) throw Error(`No recipe "${name}"`);
  const mats = Object.fromEntries(Object.entries(R.materials).map(([k, m]) => [k, { ...m, c: k === 'main' && colour ? colour : m.c }]));
  const parts = R.parts.map((pt, i) => ({ name: `${name}-${i + 1}`, m: pt.m, groups: place(SHAPES[pt.s](pt.a || {}), pt) }));
  const all = parts.flatMap(p => p.groups.flatMap(g => g.pos)), mn = [0, 1, 2].map(i => Math.min(...all.map(v => v[i]))), mx = [0, 1, 2].map(i => Math.max(...all.map(v => v[i])));
  const shift = [-(mn[0] + mx[0]) / 2, -mn[1], -(mn[2] + mx[2]) / 2];
  for (const p of parts) for (const g of p.groups) g.pos = g.pos.map(v => v.map((c, i) => c + shift[i]));
  return { name, parts, mats, size: mx.map((v, i) => +(v - mn[i]).toFixed(4)) };
}
const lin = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map(c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }) };
// glTF 2.0 binary: one node and one mesh per part, one material per recipe material
export function glb(model) {
  const json = { asset: { version: '2.0', generator: 'Odysseus model3d.mjs' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: model.name, children: [] }], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [{}] };
  const mi = {}; for (const [k, m] of Object.entries(model.mats)) { mi[k] = json.materials.length; json.materials.push({ name: k, doubleSided: true, pbrMetallicRoughness: { baseColorFactor: [...lin(m.c), m.o ?? 1], metallicFactor: m.m ?? 0, roughnessFactor: m.r ?? 0.5 }, ...(m.e ? { emissiveFactor: lin(m.e) } : {}), ...(m.o < 1 ? { alphaMode: 'BLEND' } : {}) }) }
  const chunks = []; let off = 0;
  const view = (buf, target) => { const pad = (4 - buf.length % 4) % 4; chunks.push(buf, Buffer.alloc(pad)); json.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: buf.length, target }); off += buf.length + pad; return json.bufferViews.length - 1 };
  for (const p of model.parts) {
    const pos = p.groups.flatMap(g => g.pos), nor = p.groups.flatMap(g => g.nor); let base = 0; const idx = [];
    for (const g of p.groups) { for (const i of g.idx) idx.push(i + base); base += g.pos.length }
    const f32 = a => { const b = Buffer.alloc(a.length * 12); a.forEach((v, i) => { b.writeFloatLE(v[0], i * 12); b.writeFloatLE(v[1], i * 12 + 4); b.writeFloatLE(v[2], i * 12 + 8) }); return b };
    const ib = Buffer.alloc(idx.length * 4); idx.forEach((v, i) => ib.writeUInt32LE(v, i * 4));
    const mn = [0, 1, 2].map(k => Math.min(...pos.map(v => v[k]))), mx = [0, 1, 2].map(k => Math.max(...pos.map(v => v[k]))), a0 = json.accessors.length;
    json.accessors.push({ bufferView: view(f32(pos), 34962), componentType: 5126, count: pos.length, type: 'VEC3', min: mn, max: mx }, { bufferView: view(f32(nor), 34962), componentType: 5126, count: nor.length, type: 'VEC3' }, { bufferView: view(ib, 34963), componentType: 5125, count: idx.length, type: 'SCALAR' });
    json.meshes.push({ name: p.name, primitives: [{ attributes: { POSITION: a0, NORMAL: a0 + 1 }, indices: a0 + 2, material: mi[p.m] ?? 0 }] });
    json.nodes[0].children.push(json.nodes.length); json.nodes.push({ name: p.name, mesh: json.meshes.length - 1 });
  }
  const bin = Buffer.concat(chunks); json.buffers[0].byteLength = bin.length;
  let js = Buffer.from(JSON.stringify(json)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 0x20)]);
  const head = Buffer.alloc(12); head.write('glTF', 0, 'latin1'); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
  const ch = (b, t) => { const h = Buffer.alloc(8); h.writeUInt32LE(b.length, 0); h.write(t, 4, 'latin1'); return Buffer.concat([h, b]) };
  return Buffer.concat([head, ch(js, 'JSON'), ch(bin, 'BIN\0')]);
}

// ---------- the page: a viewer you spin with the mouse, and a film page render.mjs can draw ----------
// mode turntable: one slow turn over `seconds`; mode still: one hero angle (picture route). bg: [top, bottom] colours.
export function pageHtml({ glbFile, seconds = 6, mode = 'turntable', bg = ['#f3f1ec', '#d8d3ca'], floor = null, title = 'model' }) {
  const url = f => pathToFileURL(f).href, data = 'data:model/gltf-binary;base64,' + fs.readFileSync(glbFile).toString('base64');
  return `<!doctype html><html><head><meta charset="utf-8"><title>${title.replace(/[<&]/g, '')}</title><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;overflow:hidden;background:linear-gradient(${bg[0]},${bg[1]})}canvas{display:block;width:100vw;height:100vh;touch-action:none}#tip{position:fixed;left:0;right:0;bottom:14px;text-align:center;font:13px system-ui,sans-serif;color:#555;opacity:.8;pointer-events:none}</style>
<script type="importmap">${JSON.stringify({ imports: { three: url(threePath()) } })}</script></head><body><canvas id="c"></canvas><div id="tip">Drag to turn, scroll to zoom</div>
<script type="module">
import * as THREE from 'three';
import { GLTFLoader } from ${JSON.stringify(url(path.join(ADDONS, 'loaders', 'GLTFLoader.js')))};
import { OrbitControls } from ${JSON.stringify(url(path.join(ADDONS, 'controls', 'OrbitControls.js')))};
import { RoomEnvironment } from ${JSON.stringify(url(path.join(ADDONS, 'environments', 'RoomEnvironment.js')))};
const SECONDS = ${+seconds}, MODE = ${JSON.stringify(mode)}, FLOOR = ${JSON.stringify(floor)}, GLB = ${JSON.stringify(data)};
const canvas = document.getElementById('c'), r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
const cam = new THREE.PerspectiveCamera(30, 1, 0.001, 1000), key = new THREE.DirectionalLight(0xffffff, 1.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; scene.add(key, key.target, new THREE.HemisphereLight(0xffffff, 0x8a8070, 0.35));
const pivot = new THREE.Group(); scene.add(pivot); let ready, driven = false, controls, centre = new THREE.Vector3(), pts = [];
// fit the camera to the model's own outline (every angle it turns through, for a turntable), not a sphere round it,
// so a long jet fills a tall frame and a tall rocket a wide one
function frame() { const w = innerWidth, h = innerHeight; r.setSize(w, h, false); cam.aspect = w / h; const tv = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2), th = tv * cam.aspect, m = 0.84;
  const d = new THREE.Vector3(Math.sin(0.6) * Math.cos(0.32), Math.sin(0.32), Math.cos(0.6) * Math.cos(0.32)), fw = d.clone().negate(), rt = new THREE.Vector3().crossVectors(fw, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(rt, fw);
  let D = 0; for (const p of pts) { const q = p.clone().sub(centre), x = Math.abs(q.dot(rt)), y = Math.abs(q.dot(up)), z = q.dot(fw); D = Math.max(D, x / (th * m) - z, y / (tv * m) - z) }
  cam.position.copy(centre).addScaledVector(d, D); cam.near = D / 100; cam.far = D * 100; cam.lookAt(centre); cam.updateProjectionMatrix(); }
window.film = { seconds: SECONDS, ready: ready = new Promise((ok, no) => {
  const b = Uint8Array.from(atob(GLB.split(',')[1]), c => c.charCodeAt(0));
  new GLTFLoader().parse(b.buffer, '', g => {
    const m = g.scene; m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true } }); pivot.add(m);
    const bb = new THREE.Box3().setFromObject(m), s = bb.getBoundingSphere(new THREE.Sphere()); m.position.x -= (bb.min.x + bb.max.x) / 2; m.position.z -= (bb.min.z + bb.max.z) / 2; m.position.y -= bb.min.y;
    const H = bb.max.y - bb.min.y, X = (bb.max.x - bb.min.x) / 2, Z = (bb.max.z - bb.min.z) / 2; centre.set(0, H / 2, 0);
    if (MODE === 'turntable') { const rr = Math.hypot(X, Z); for (let k = 0; k < 32; k++) for (const y of [0, H]) pts.push(new THREE.Vector3(rr * Math.cos(k / 32 * Math.PI * 2), y, rr * Math.sin(k / 32 * Math.PI * 2))) }
    else for (const x of [-X, X]) for (const y of [0, H]) for (const z of [-Z, Z]) pts.push(new THREE.Vector3(x, y, z));
    const R = s.radius; key.position.set(R * 2.2, R * 4, R * 3); key.target.position.copy(centre); Object.assign(key.shadow.camera, { left: -R * 2, right: R * 2, top: R * 2, bottom: -R * 2, near: R * 0.1, far: R * 12 }); key.shadow.camera.updateProjectionMatrix(); key.shadow.bias = -0.0005; key.shadow.normalBias = R * 0.01;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(R * 40, R * 40), FLOOR ? new THREE.MeshStandardMaterial({ color: FLOOR, roughness: 0.85 }) : new THREE.ShadowMaterial({ opacity: 0.22 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    frame(); ok(1);
  }, e => no(e));
}), draw(t) { driven = true; document.getElementById('tip').style.display = 'none'; pivot.rotation.y = MODE === 'turntable' ? (t / SECONDS) * Math.PI * 2 : 0; r.render(scene, cam) } };
ready.then(() => { controls = new OrbitControls(cam, canvas); controls.target.copy(centre); controls.enableDamping = true; controls.autoRotate = MODE === 'turntable'; controls.autoRotateSpeed = 60 / SECONDS;
  addEventListener('resize', () => { frame(); controls.update() });
  const loop = () => { if (!driven) { controls.update(); r.render(scene, cam) } requestAnimationFrame(loop) }; loop(); });
</script></body></html>`;
}
// one file with nothing on disk: three.js, the loader, the controls and the model all inside it
export function writePage(file, opts) {
  const { html, notes } = inlineLocal(pageHtml(opts), path.dirname(file)); fs.writeFileSync(file, html);
  const left = diskLinks(html); if (left.length || notes.length) throw Error(`${path.basename(file)} still points at files on disk (${[...left, ...notes].slice(0, 3).join('; ')})`);
  return file;
}
export function render(page, out, args) {
  const q = spawnSync(process.execPath, [path.join(here, 'render.mjs'), page, out, ...args], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (q.status !== 0 || !fs.existsSync(out)) throw Error(`render.mjs did not make ${path.basename(out)}: ${(q.stderr || q.stdout || '').trim().split('\n').slice(-2).join(' ')}`);
}

// ---------- the 3D final check ----------
// pixels of a picture or a video frame, grey, small: for blank, flat and cut-off tests
export function grey(file, { w = 96, at } = {}) {
  const q = spawnSync('ffmpeg', ['-v', 'error', ...(at !== undefined ? ['-ss', String(at)] : []), '-i', file, '-frames:v', '1', '-vf', `scale=${w}:-2:flags=area,format=rgb24`, '-f', 'rawvideo', '-'], { maxBuffer: 1 << 24 });
  if (q.status !== 0 || !q.stdout.length) throw Error(`ffmpeg could not read ${path.basename(file)}`);
  return { px: q.stdout, w, h: q.stdout.length / w / 3, ch: 3 };
}
// what stands out from the backdrop: the backdrop is guessed from the four corners (a gradient allowed)
export function subject({ px, w, h, ch = 1 }) {
  const at = (x, y, c) => px[(y * w + x) * ch + c], corner = (x0, y0, c) => { const v = []; for (let y = y0; y < y0 + 3; y++) for (let x = x0; x < x0 + 3; x++) v.push(at(x, y, c)); v.sort((a, b) => a - b); return v[4] };
  const C = [[0, 0], [w - 3, 0], [0, h - 3], [w - 3, h - 3]].map(([x, y]) => [...Array(ch).keys()].map(c => corner(x, y, c)));
  let n = 0, mean = 0, sd = 0, x0 = w, x1 = -1, y0 = h, y1 = -1; const edge = { top: 0, bottom: 0, left: 0, right: 0 }, L = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / (w - 1), v = y / (h - 1); let d = 0, l = 0;
    for (let c = 0; c < ch; c++) { const bg = (C[0][c] * (1 - u) + C[1][c] * u) * (1 - v) + (C[2][c] * (1 - u) + C[3][c] * u) * v, p = at(x, y, c); d = Math.max(d, Math.abs(p - bg)); l += p / ch }
    L.push(l); mean += l; if (d > 14) { n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); if (y === 0) edge.top++; if (y === h - 1) edge.bottom++; if (x === 0) edge.left++; if (x === w - 1) edge.right++ } }
  mean /= w * h; for (const l of L) sd += (l - mean) ** 2; sd = Math.sqrt(sd / (w * h));
  return { fill: n / (w * h), span: n ? Math.max((x1 - x0 + 1) / w, (y1 - y0 + 1) / h) : 0, sd, cut: Object.entries(edge).filter(([k, v]) => v > (/top|bottom/.test(k) ? w : h) * 0.04).map(([k]) => k) };
}
// a backdrop the subject stands out from: a light subject gets a dark backdrop
export function backdropFor(hex) { const n = parseInt(String(hex || '#888888').slice(1), 16), l = (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; return l > 0.72 ? ['#6b7480', '#3f454e'] : ['#f3f1ec', '#d8d3ca'] }
const dur = f => +(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout || 0);
export function check(dir) {
  const rows = [], T = (what, ok, why = '') => rows.push([ok, what, why]), f = n => path.join(dir, n);
  let meta = {}; try { meta = JSON.parse(fs.readFileSync(f('model.json'), 'utf8')) } catch { }
  let g = null; try { g = readGlb(f('model.glb')) } catch (e) { T('model.glb reads as a glTF 2.0 binary', false, e.message) }
  if (g) {
    T('model.glb reads as a glTF 2.0 binary', true);
    T('the model has faces, within budget', g.tris > 0 && g.tris <= 300000, g.tris ? `${g.tris} triangles: over 300,000 is too heavy for a page or a game; simplify it (Blender: Decimate)` : 'no triangles: the file is empty');
    T('real size: between 1 cm and 60 m tall, standing on the floor', g.size[1] >= 0.01 && g.size[1] <= 60 && Math.abs(g.min[1]) < 1e-3 * Math.max(1, g.size[1]), `${g.size[1].toFixed(3)} m tall, lowest point at ${g.min[1].toFixed(3)} m: scale it to metres (glb.mjs info --height) and stand it on y = 0`);
    if (meta.size) T('the file is the size the recipe built', meta.size.every((v, i) => Math.abs(v - g.size[i]) <= 0.005 * Math.max(1, v) + 1e-4), `made ${meta.size.join(' x ')} m, the file says ${g.size.map(v => v.toFixed(3)).join(' x ')} m`);
    if (!meta.from) { const hang = propCheck(g).bad.filter(x => /in the air|far away/.test(x)); T('every piece touches another (nothing hangs in the air)', !hang.length, hang.join('; ')) }
    rows.push([true, `note: ${g.open ? g.open + ' open edges (fine to look at; close them before 3D printing)' : 'closed: no open edges'}`, '']);
  }
  const html = fs.existsSync(f('viewer.html')) ? fs.readFileSync(f('viewer.html'), 'utf8') : '';
  T('viewer.html is one file that opens on double-click (nothing on disk, no internet)', !!html && !diskLinks(html).length && !/(src|href)=["']https?:/i.test(html) && /OrbitControls/.test(html) && /gltf-binary;base64/.test(html), html ? 'it still names a file or a web address; make it again with model3d.mjs make' : 'viewer.html is missing');
  const mp4 = f('turntable.mp4');
  if (!HAS_FFMPEG()) { T('the turntable and poster', null, 'ffmpeg and ffprobe are not installed, so the frames were not looked at: install ffmpeg, then run the check again'); return rows }
  if (!fs.existsSync(mp4)) T('turntable.mp4 is there', false, 'missing: make it again with model3d.mjs make');
  else {
    const d = dur(mp4); T('turntable.mp4 plays for at least 2 s', d >= 2, `it is ${d.toFixed(1)} s`);
    const fr = [0.1, 0.25, 0.5, 0.75, 0.9].map(k => grey(mp4, { at: (d * k).toFixed(2) })), s = fr.map(subject);
    T('every turntable frame shows the model (not blank, not empty)', s.every(x => x.fill > 0.02 && x.sd > 4), `frames at 10-90%: ${s.map(x => (x.fill * 100).toFixed(0) + '%').join(', ')} of the frame is model`);
    T('the model is never cut off at an edge of the turntable', s.every(x => !x.cut.length), `cut at the ${[...new Set(s.flatMap(x => x.cut))].join(', ')}: the camera is too close`);
    let diff = 0; for (let i = 0; i < fr[0].px.length; i++) diff += Math.abs(fr[0].px[i] - fr[2].px[i]); diff /= fr[0].px.length;
    T('the turntable turns (frames differ)', diff > 0.8, 'the start and the middle look the same: the model does not turn');
  }
  if (fs.existsSync(f('poster.png'))) { const s = subject(grey(f('poster.png'))); T('poster.png shows the whole model', s.fill > 0.02 && !s.cut.length, s.cut.length ? `cut at the ${s.cut.join(', ')}` : 'the poster is empty') }
  return rows;
}
// a row is [true, what] passed, [false, what, why] failed, [null, what, why] could not run: NOT RUN counts as a failure,
// because what was never checked must not be delivered
export const HAS_FFMPEG = () => spawnSync('ffmpeg', ['-version']).status === 0 && spawnSync('ffprobe', ['-version']).status === 0;
export function report(rows, tool) {
  let bad = 0; for (const [ok, what, why] of rows) { if (ok !== true) bad++; console.log((ok === true ? 'ok   ' : ok === null ? 'NOT RUN ' : 'FAIL ') + what + (ok !== true && why ? ': ' + why : '')) }
  console.log(bad ? `${bad} failed` : `${tool} check: ok`); return bad;
}

// ---------- make ----------
export function make({ request = '', from, out, colour, seconds = 6, size = 1080 }) {
  if (!out) throw Error('Say where: --out <folder>');
  needThree(); fs.mkdirSync(out, { recursive: true });
  let meta;
  if (from) { if (!fs.existsSync(from)) throw Error(`File not found: ${from}`); const g = readGlb(from); fs.copyFileSync(from, path.join(out, 'model.glb')); meta = { from: path.resolve(from), size: g.size.map(v => +v.toFixed(4)), tris: g.tris } }
  else {
    const name = pick(request); if (!name) throw Error(`No free 3D recipe matches "${request}". It can build: ${Object.keys(RECIPES()).join(', ')}. Or bring a model: model3d.mjs make --from your.glb --out <folder>`);
    const col = colour ? (COLOURS[String(colour).toLowerCase()] || colour) : colourOf(request), m = build(name, { colour: col });
    fs.writeFileSync(path.join(out, 'model.glb'), glb(m)); meta = { request, recipe: name, colour: col || null, size: m.size, parts: m.parts.length };
  }
  fs.writeFileSync(path.join(out, 'model.json'), JSON.stringify({ ...meta, made: new Date().toISOString(), tool: 'model3d.mjs' }, null, 2));
  const page = writePage(path.join(out, 'viewer.html'), { glbFile: path.join(out, 'model.glb'), seconds, bg: backdropFor(meta.colour || (meta.recipe && RECIPES()[meta.recipe].materials.main?.c)), title: meta.recipe || path.basename(from || 'model') });
  render(page, path.join(out, 'turntable.mp4'), ['--fps', '30', '--shape', `${size}x${size}`]);
  render(page, path.join(out, 'poster.png'), ['--still', '0', '--shape', `${size}x${size}`]);
  return meta;
}

// ---------- the self-test: shapes, files and the check itself, no browser ----------
function selfTest() {
  let bad = 0; const T = (t, f) => { let ok = false; try { ok = !!f() } catch (e) { t += ` (${e.message})` } if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + t) };
  const tmp = fs.mkdtempSync(path.join(process.env.TEMP || process.env.TMPDIR || '/tmp', 'm3d-'));
  T('a beginner request finds its recipe ("a red coffee mug", "a little sailboat", "Concorde")', () => pick('a red coffee mug') === 'mug' && pick('make me a little sailboat') === 'boat' && pick('a 3D model of Concorde') === 'plane' && pick('a gold trophy cup') === 'trophy');
  T('an unknown thing finds nothing (refused, never a wrong model)', () => pick('a giraffe') === null);
  T('the colour asked for goes on the model, not the background', () => colourOf('a red mug on a blue background') === COLOURS.red && colourOf('a red mug on a blue background', 'bg') === COLOURS.blue);
  for (const name of Object.keys(RECIPES())) T(`${name}: builds, writes a GLB that reads back at the same size, standing on the floor`, () => { const m = build(name), f = path.join(tmp, name + '.glb'); fs.writeFileSync(f, glb(m)); const g = readGlb(f); return g.tris > 0 && m.size.every((v, i) => Math.abs(v - g.size[i]) < 1e-3) && Math.abs(g.min[1]) < 1e-6 });
  T('a box faces out (its top normal points up)', () => { const top = box([1, 1, 1])[2]; return top.nor[0][1] === 1 && cross(sub(top.pos[1], top.pos[0]), sub(top.pos[2], top.pos[0]))[1] > 0 });
  T('a lathe faces out (the side of a cup points away from its middle)', () => { const g = lathe({ pts: [[0, 0], [1, 0], [1, 1], [0, 1]] }); const side = g[1]; const i = side.pos.findIndex(p => p[1] > 0.4 && p[1] < 0.6 && Math.abs(p[2] - 1) < 1e-6) ?? 0; return side.nor.some((n, k) => side.pos[k][2] > 0.99 && n[2] > 0.9) });
  T('the 3D check fails a folder with a broken model and nothing else', () => { const d = path.join(tmp, 'broken'); fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'model.glb'), 'not a model'); const r = check(d); return r.filter(x => !x[0]).length >= 3 });
  T('the 3D check fails a viewer that still points at disk', () => { const d = path.join(tmp, 'disk'); fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'viewer.html'), '<script type="module">import x from "file:///C:/three.module.js"</script>OrbitControls gltf-binary;base64'); return check(d).some(([ok, w]) => !ok && /one file/.test(w)) });
  T('the 3D check fails a blank turntable', () => { if (!HAS_FFMPEG()) return true; const d = path.join(tmp, 'blankturn'); fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'model.glb'), glb(build('mug'))); spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0xe8e4dc:s=360x360:d=3', '-pix_fmt', 'yuv420p', path.join(d, 'turntable.mp4')]); return check(d).some(([ok, w]) => ok === false && /every turntable frame/.test(w)) });
  T('the backdrop test: a flat picture is blank, a shape in the middle is not cut, a shape off the edge is', () => { const w = 40, h = 40, mk = f => { const px = Buffer.alloc(w * h, 230); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (f(x, y)) px[y * w + x] = 60; return { px, w, h } };
    const blank = subject(mk(() => false)), mid = subject(mk((x, y) => x > 12 && x < 28 && y > 10 && y < 30)), off = subject(mk((x, y) => x > 25 && y > 10 && y < 30));
    return blank.fill === 0 && mid.fill > 0.1 && !mid.cut.length && off.cut.includes('right') });
  console.log(bad ? `${bad} failed` : 'model3d self-test: ok'); return bad;
}

const isMain = process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url));
if (isMain) {
  const argv = process.argv.slice(2), o = { _: [] }; for (let i = 0; i < argv.length; i++) argv[i].startsWith('--') ? o[argv[i].slice(2)] = argv[++i] : o._.push(argv[i]);
  const [cmd, ...rest] = o._;
  if (cmd === 'list') { for (const [n, r] of Object.entries(RECIPES())) console.log(`${n.padEnd(10)} ${(r.words || []).join(', ')}`); process.exit(0) }
  if (cmd === 'test') process.exit(selfTest() ? 1 : 0);
  if (cmd === 'check') { if (!rest[0]) { console.error('node scripts/model3d.mjs check <folder>'); process.exit(1) } process.exit(report(check(rest[0]), 'model3d') ? 1 : 0) }
  if (cmd === 'make') {
    const meta = make({ request: rest.join(' '), from: o.from, out: o.out, colour: o.colour || o.color, seconds: +(o.seconds || 6), size: +(o.size || 1080) });
    console.log(`Made ${meta.recipe ? `a ${meta.recipe}` : 'your model'} (${meta.size.join(' x ')} m) in ${path.resolve(o.out)}: model.glb, viewer.html (double-click to spin it), turntable.mp4, poster.png.`);
    process.exit(report(check(o.out), 'model3d') ? 1 : 0);
  }
  console.error('node scripts/model3d.mjs make "<request>" --out <folder> | make --from model.glb --out <folder> | list | check <folder> | test'); process.exit(1);
}
