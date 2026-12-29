// The drawing kit: one scene, one camera, one atlas, and the two ways everything gets drawn —
// herds (many copies of one shape in a single call) and patches (a batch per square of the map,
// so the card can throw away a whole square the moment it goes out of shot).
import { THREE, AIR, airy, TIER, clamp, seeded } from './core.js';
import { Eye, sees, inView } from './view.js';
import { Levels } from './levels.js';

export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(64, 1.7, .15, 2800);
camera.rotation.order = 'YXZ'; scene.add(camera);

/**
 * One texture for the whole city: tarmac, kerb, concrete, brick, window, neon and metal, drawn into
 * a single sheet at load. Every building, road and prop reads from this one picture, so the card
 * never has to swap textures mid-frame.
 */
export function trimSheet(size = 1024) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), cell = size / 4, R = seeded(99);
  const noise = (x, y, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(255,255,255,${R() * a})`; g.fillRect(x + R() * w, y + R() * h, 1 + R() * 3, 1 + R() * 2); } };
  const tile = (i, j, base, fn) => { const x = i * cell, y = j * cell; g.fillStyle = base; g.fillRect(x, y, cell, cell); fn(x, y); };
  tile(0, 0, '#23262b', (x, y) => { noise(x, y, cell, cell, 2600, .05); for (let k = 0; k < 40; k++) { g.strokeStyle = `rgba(0,0,0,${R() * .3})`; g.beginPath(); g.moveTo(x + R() * cell, y + R() * cell); g.lineTo(x + R() * cell, y + R() * cell); g.stroke(); } });     // tarmac
  tile(1, 0, '#565c64', (x, y) => { noise(x, y, cell, cell, 1400, .09); g.fillStyle = 'rgba(0,0,0,.25)'; for (let k = 0; k < 8; k++) g.fillRect(x, y + k * cell / 8, cell, 1); });                                                                                         // kerb and concrete
  tile(2, 0, '#5a4038', (x, y) => { for (let r = 0; r < 22; r++) for (let b = 0; b < 11; b++) { g.fillStyle = `rgb(${86 + R() * 34 | 0},${52 + R() * 20 | 0},${44 + R() * 16 | 0})`; g.fillRect(x + b * cell / 11 + (r % 2 ? cell / 22 : 0) + 1, y + r * cell / 22 + 1, cell / 11 - 2, cell / 22 - 2); } });  // brick
  tile(3, 0, '#0a0d13', (x, y) => { for (let r = 0; r < 16; r++) for (let b = 0; b < 12; b++) { const lit = R(); g.fillStyle = lit > .52 ? `rgba(${235 + R() * 20 | 0},${205 + R() * 45 | 0},${140 + R() * 100 | 0},${.75 + R() * .25})` : `rgba(26,34,52,${.5 + R() * .4})`; g.fillRect(x + b * cell / 12 + 2, y + r * cell / 16 + 2, cell / 12 - 4, cell / 16 - 5); } });  // windows at night, most of them with someone home
  tile(0, 1, '#3c4149', (x, y) => { noise(x, y, cell, cell, 900, .06); });                                                                                                                                                                                                 // plain metal
  tile(1, 1, '#c8ccd2', (x, y) => { g.fillStyle = '#e8ecf2'; g.fillRect(x, y, cell, cell); noise(x, y, cell, cell, 500, .2); });                                                                                                                                            // paint and lines
  tile(2, 1, '#131519', (x, y) => { const grd = g.createLinearGradient(x, y, x, y + cell); grd.addColorStop(0, '#2b3350'); grd.addColorStop(1, '#0a0c12'); g.fillStyle = grd; g.fillRect(x, y, cell, cell); });                                                             // shutter and panel
  tile(3, 1, '#20242b', (x, y) => { for (let k = 0; k < 10; k++) { g.strokeStyle = `rgba(${120 + R() * 120 | 0},${160 + R() * 80 | 0},255,.5)`; g.lineWidth = 1 + R() * 2; g.beginPath(); g.moveTo(x + 6, y + k * cell / 10); g.lineTo(x + cell - 6, y + k * cell / 10); g.stroke(); } });  // neon strips
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = TIER ? 8 : 2; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export let ATLAS = null;
export const UV = { tarmac: [0, 0], kerb: [1, 0], brick: [2, 0], window: [3, 0], metal: [0, 1], paint: [1, 1], panel: [2, 1], neon: [3, 1] };

/** One paint for the whole city. Everything that is not a car or a light uses this. */
export let cityMat = null, neonMat = null, faceMat = null;
export function materials() {
  ATLAS = trimSheet(TIER ? 1024 : 512);
  cityMat = airy(new THREE.MeshStandardMaterial({ map: ATLAS, vertexColors: true, roughness: .82, metalness: .06 }), { key: 'city', bake: .22 });
  // the buildings read their own windows as light: the lit ones in the atlas are the city's glow,
  // which is why forty floors of windows cost nothing to light
  faceMat = airy(new THREE.MeshStandardMaterial({ map: ATLAS, emissiveMap: ATLAS, emissive: 0xffffff, emissiveIntensity: .42, vertexColors: true, roughness: .9, metalness: .02 }), { key: 'face', bake: .09 });
  neonMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  return { cityMat, neonMat, faceMat };
}

/** Pick the atlas square a face should read from, as an offset to add to a 0..1 uv. */
export const uvOf = k => {
  // the sheet is drawn on a canvas, whose rows run downwards, while texture coordinates run upwards
  const [i, j] = UV[k] || UV.metal; return [i / 4, (3 - j) / 4];
};

/**
 * A herd: one shape, many copies, one draw call. Copies are written fresh every frame, so a herd
 * is also where the view test pays off — anything the camera cannot see is simply never written.
 */
export class Herd {
  constructor(geo, mat, cap = 256, o = {}) {
    this.m = new THREE.InstancedMesh(geo, mat, cap); this.cap = cap; this.n = 0;
    this.m.frustumCulled = false; this.m.castShadow = o.shadow ?? false; this.m.receiveShadow = o.receive ?? true;
    this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // only make room for per-copy colour when something is going to write it: an unwritten colour
    // buffer is all zeroes, which would paint every copy black
    if (o.colour) { this.m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); this.m.instanceColor.setUsage(THREE.DynamicDrawUsage); }
    scene.add(this.m); this.X = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(0, 0, 0, 'YXZ'); this.P = new THREE.Vector3(); this.S = new THREE.Vector3(1, 1, 1);
  }
  start() { this.n = 0; }
  put(x, y, z, ry = 0, s = 1, col = null, rx = 0, rz = 0) {
    if (this.n >= this.cap) return false;
    this.E.set(rx, ry, rz); this.Q.setFromEuler(this.E); this.P.set(x, y, z);
    this.S.set(s.x ?? s, s.y ?? s, s.z ?? s);
    this.X.compose(this.P, this.Q, this.S); this.m.setMatrixAt(this.n, this.X);
    if (col && this.m.instanceColor) this.m.setColorAt(this.n, col);
    this.n++; return true;
  }
  end() {
    this.m.count = this.n; this.m.instanceMatrix.needsUpdate = true;
    if (this.m.instanceColor) this.m.instanceColor.needsUpdate = true;
  }
}

/**
 * Patchwork: the same shape laid down once, split into squares of the map. Each square is its own
 * batch with its own bounding sphere, so the card drops the ones behind you without being asked twice.
 */
export function patchwork(items, make, o = {}) {
  const cell = o.cell || 240, at = o.at || (t => [t.x, t.z]), B = new Map();
  for (const t of items) {
    const [x, z] = at(t), key = Math.floor(x / cell) + ',' + Math.floor(z / cell);
    if (!B.has(key)) B.set(key, []); B.get(key).push(t);
  }
  const out = [];
  for (const list of B.values()) {
    const m = make(list); if (!m) continue;
    m.frustumCulled = true;
    if (m.isInstancedMesh) m.computeBoundingSphere(); else m.geometry.computeBoundingSphere();
    scene.add(m); out.push(m);
  }
  return out;
}

/**
 * A field of small things — bins, signs, palms — kept in a ring around the camera, each at the level
 * of detail its distance deserves, and each asked whether it can be seen at all before it is written.
 */
export class Field {
  constructor(items, geos, mat, o = {}) {
    this.items = items; this.R = o.R || 220; this.near = o.near || 60; this.mid = o.mid || 130;
    this.herds = geos.map((g, i) => new Herd(Levels.of(g, i), mat, o.cap || 420, { shadow: i === 0 && TIER > 0 }));
    this.fx = 0; this.fz = 0; this.at = new THREE.Vector3(1e9, 0, 1e9); this.live = [];
  }
  /** Keep the list of what is nearby, and only redo it when the camera has moved or turned. */
  gather(cam) {
    const moved = this.at.distanceToSquared(cam) > 81, turned = (this.fx * Eye.fx + this.fz * Eye.fz) < .985;
    if (!moved && !turned) return;
    this.at.copy(cam); this.fx = Eye.fx; this.fz = Eye.fz; this.live.length = 0;
    for (const p of this.items) {
      const dx = p.x - cam.x, dz = p.z - cam.z, d2 = dx * dx + dz * dz;
      if (d2 > this.R * this.R) continue;
      if (!sees(p.x, p.z, (p.r || .6) + 1.5, (p.y || 0) + (p.tall || 3))) continue;
      p.d = Math.sqrt(d2); this.live.push(p);
    }
  }
  draw(cam, put) {
    this.gather(cam);
    for (const h of this.herds) h.start();
    for (const p of this.live) {
      const lod = p.d < this.near ? 0 : p.d < this.mid ? 1 : 2;
      put(this.herds[Math.min(lod, this.herds.length - 1)], p);
    }
    for (const h of this.herds) h.end();
  }
}

/** A flat card that always faces the camera: how a far-off tree or lamp costs two triangles instead of two hundred. */
export function billboards(n, mat) {
  const g = new THREE.PlaneGeometry(1, 1);
  const h = new Herd(g, mat, n, { shadow: false });
  h.m.onBeforeRender = () => { };
  return h;
}

export { Levels, Eye, sees, inView };
