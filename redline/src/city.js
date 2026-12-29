// Turning the map into something you can see. The road is laid as strips with the street lights baked
// into the corners of each strip, so forty lamps down an avenue cost nothing to light at night —
// the light is already in the picture. Buildings and props go up in patches and herds.
import { THREE, AIR, airy, TIER, clamp, lerp, seeded, PI, hypot, min, max } from './core.js';
import * as KIT from './kit.js';
import { scene, camera, Herd, Field, patchwork, materials, uvOf } from './kit.js';
import * as BGU from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as W from './world.js';

export const City = { roads: [], blocks: [], props: null, lamps: null, sky: null, sun: null, lit: 0 };

/** Lamp light at a point on the ground, worked out once when the city is built and painted into the mesh. */
function bake(x, z, grid) {
  let r = .13, g = .14, b = .19;                       // the sky's own contribution on a city night
  const cx = Math.floor(x / 60), cz = Math.floor(z / 60);
  for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) {
    const list = grid.get((cx + a) + ',' + (cz + c)); if (!list) continue;
    for (const L of list) {
      const d2 = (x - L.x) ** 2 + (z - L.z) ** 2;
      if (d2 > 1225) continue;
      const k = (1 - Math.sqrt(d2) / 35) ** 2 * 2.1;
      r += k * .95; g += k * .80; b += k * .52;          // sodium light: warm, and it falls off fast
    }
  }
  return [min(1.8, r), min(1.8, g), min(1.8, b)];
}

/** Put the lamps in a coarse grid so baking a thousand road corners stays quick. */
function lampGrid() {
  const m = new Map();
  for (const L of W.LAMPS) { const k = Math.floor(L.x / 60) + ',' + Math.floor(L.z / 60); if (!m.has(k)) m.set(k, []); m.get(k).push(L); }
  return m;
}

/** One road, as a ribbon of strips with the light baked in and the lane lines drawn on top. */
function ribbon(r, grid) {
  const steps = Math.max(2, Math.round(r.len / 9));
  const pos = [], uv = [], col = [], idx = [];
  const nx = -r.dz, nz = r.dx, half = r.w / 2;
  const [u0, v0] = uvOf('tarmac'), q = .25;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, px = r.x0 + r.dx * r.len * t, pz = r.z0 + r.dz * r.len * t;
    for (let s = -1; s <= 1; s += 2) {
      const x = px + nx * half * s, z = pz + nz * half * s, y = W.ground(x, z) + .02;
      pos.push(x, y, z); uv.push(u0 + (s > 0 ? q * .98 : q * .02), v0 + (t * r.len / 8 % 1) * q * .98);
      col.push(...bake(x, z, grid));
    }
  }
  for (let i = 0; i < steps; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** The white lines: dashes down the middle, solid at the edges. Flat, bright, and cheap. */
function lines(r) {
  const parts = [], nx = -r.dz, nz = r.dx, [u0, v0] = uvOf('paint');
  const put = (x, z, len, wide, c) => {
    const g = new THREE.PlaneGeometry(wide, len).rotateX(-PI / 2).rotateY(Math.atan2(r.dx, r.dz));
    g.translate(x, W.ground(x, z) + .035, z);
    const n = g.attributes.position.count, a = new Float32Array(n * 3), uvs = g.attributes.uv.array;
    for (let i = 0; i < n; i++) { a[i * 3] = c; a[i * 3 + 1] = c; a[i * 3 + 2] = c * .96; uvs[i * 2] = u0 + uvs[i * 2] * .24; uvs[i * 2 + 1] = v0 + uvs[i * 2 + 1] * .24; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g);
  };
  for (let t = 4; t < r.len - 4; t += 11) {
    const px = r.x0 + r.dx * t, pz = r.z0 + r.dz * t;
    put(px, pz, 4.6, .14, .85);                                                   // centre dashes
    for (let l = 1; l < r.lanes / 2; l++) { const s = l * W.LANE; put(px + nx * s, pz + nz * s, 4.6, .11, .6); put(px - nx * s, pz - nz * s, 4.6, .11, .6); }
  }
  const edge = r.w / 2 - .25;
  for (const s of [1, -1]) { const g = new THREE.PlaneGeometry(.16, r.len).rotateX(-PI / 2).rotateY(Math.atan2(r.dx, r.dz)); const mx = (r.x0 + r.x1) / 2 + nx * edge * s, mz = (r.z0 + r.z1) / 2 + nz * edge * s; g.translate(mx, W.ground(mx, mz) + .035, mz); const n = g.attributes.position.count, a = new Float32Array(n * 3).fill(.78), uvs = g.attributes.uv.array; for (let i = 0; i < n; i++) { uvs[i * 2] = u0 + uvs[i * 2] * .24; uvs[i * 2 + 1] = v0 + uvs[i * 2 + 1] * .24; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g); }
  return parts.length ? BGU.mergeGeometries(parts, false) : null;
}

/** A building: a box with window rows, with the light of the street baked into its lowest band. */
function tower(s, grid) {
  const h = s.h, y = s.y || 0, g = new THREE.BoxGeometry(s.w, h, s.d);
  const kind = s.kind === 'docks' ? 'panel' : s.kind === 'hills' ? 'brick' : 'window';
  const [u0, v0] = uvOf(kind), uv = g.attributes.uv.array, pos = g.attributes.position.array;
  const n = g.attributes.position.count, col = new Float32Array(n * 3);
  // one copy of the atlas square per face: a trim sheet is read whole, not tiled, so the window grid
  // stretches with the building instead of collapsing onto a single texel
  for (let i = 0; i < n; i++) {
    uv[i * 2] = u0 + uv[i * 2] * .245; uv[i * 2 + 1] = v0 + uv[i * 2 + 1] * .245;
    const wy = pos[i * 3 + 1] + h / 2;                        // height up this wall
    const lit = bake(s.x + pos[i * 3], s.z + pos[i * 3 + 2], grid);
    const fall = clamp(1 - wy / 16, 0, 1);                    // street light only reaches the first few floors
    // above that the windows are the light: the atlas already has them lit, so leave room for it to show
    const own = kind === 'window' ? .26 : .20;
    col[i * 3] = own + lit[0] * fall; col[i * 3 + 1] = own * .99 + lit[1] * fall; col[i * 3 + 2] = own * 1.06 + lit[2] * fall;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.translate(s.x, y + h / 2, s.z);
  return g;
}

/** The small shapes the city is littered with, each in three sizes so the far ones cost almost nothing. */
function propGeos() {
  const mk = (fn) => [0, 1, 2].map(fn);
  const paintG = (g, c, t = 'metal') => {
    const n = g.attributes.position.count, a = new Float32Array(n * 3), col = new THREE.Color(c), [u0, v0] = uvOf(t);
    const uv = g.attributes.uv ? g.attributes.uv.array : null;
    for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; if (uv) { uv[i * 2] = u0 + uv[i * 2] * .24; uv[i * 2 + 1] = v0 + uv[i * 2 + 1] * .24; } }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
  };
  const cyl = (r1, r2, h, seg) => new THREE.CylinderGeometry(r1, r2, h, seg);
  return {
    bin: mk(l => paintG(cyl(.28, .24, .9, l === 0 ? 10 : l === 1 ? 6 : 4), 0x2e3238).translate(0, .45, 0)),
    hydrant: mk(l => paintG(cyl(.12, .14, .75, l === 0 ? 8 : 4), 0x8a2b22).translate(0, .38, 0)),
    sign: mk(l => BGU.mergeGeometries([paintG(cyl(.05, .05, 2.4, l === 0 ? 6 : 3), 0x4a4f55).translate(0, 1.2, 0), paintG(new THREE.BoxGeometry(.7, .5, .05), 0xb9c0c8, 'paint').translate(0, 2.2, 0)], false)),
    palm: mk(l => BGU.mergeGeometries([paintG(cyl(.14, .2, 5.2, l === 0 ? 7 : 4), 0x4a3b2a).translate(0, 2.6, 0), paintG(new THREE.ConeGeometry(1.5, 1.1, l === 0 ? 7 : 4), 0x1d3a24).translate(0, 5.3, 0)], false)),
    bollard: mk(l => paintG(cyl(.08, .09, .95, l === 0 ? 8 : 4), 0x30343a).translate(0, .48, 0)),
    box: mk(l => paintG(new THREE.BoxGeometry(.6, 1.1, .45), 0x3b4249, 'panel').translate(0, .55, 0)),
    barrier: mk(l => paintG(new THREE.BoxGeometry(.3, .8, 4), 0x9aa0a6, 'kerb').translate(0, .4, 0)),
  };
}

/** A street lamp: a pole, an arm and a head that is drawn bright so the bloom picks it up. */
function lampGeo() {
  const parts = [], paintG = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), col = new THREE.Color(c); for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  parts.push(paintG(new THREE.CylinderGeometry(.09, .12, 7.2, 6).translate(0, 3.6, 0), 0x3a3f45));
  parts.push(paintG(new THREE.BoxGeometry(.08, .08, 1.5).translate(0, 7.1, .7), 0x3a3f45));
  const g = BGU.mergeGeometries(parts, false); g.computeVertexNormals(); return g;
}

/** Build the whole visible city. One call at load; after that it is only ever drawn, never rebuilt. */
export function build() {
  materials();
  const grid = lampGrid();
  // roads and their markings, in patches so a square of the map can be dropped whole
  const roadGeos = [], lineGeos = [];
  for (const r of W.ROADS) { roadGeos.push({ x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2, g: ribbon(r, grid) }); const l = lines(r); if (l) lineGeos.push({ x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2, g: l }); }
  const mergeInto = (list, mat) => patchwork(list, items => {
    const g = BGU.mergeGeometries(items.map(i => i.g), false); if (!g) return null;
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
  }, { cell: 420 });
  City.roads = mergeInto(roadGeos, KIT.cityMat);
  City.lines = mergeInto(lineGeos, KIT.cityMat);

  // the buildings
  const towers = W.SOLID.map(s => ({ x: s.x, z: s.z, g: tower(s, grid) }));
  City.blocks = patchwork(towers, items => {
    const g = BGU.mergeGeometries(items.map(i => i.g), false); if (!g) return null;
    g.computeVertexNormals(); const m = new THREE.Mesh(g, KIT.faceMat); m.castShadow = TIER > 1; m.receiveShadow = true; return m;
  }, { cell: 300 });

  // lamps and their pools of light, as herds that only write what the camera can see
  const lg = lampGeo();
  City.lamps = new Field(W.LAMPS.map(L => ({ ...L, r: .4, tall: 7.4 })), [lg, lg, lg], KIT.cityMat, { R: 260, near: 90, mid: 170, cap: 300 });
  const headG = new THREE.BoxGeometry(.5, .16, .9);
  City.heads = new Herd(headG, KIT.neonMat, 300, { shadow: false, colour: true });
  const poolG = new THREE.PlaneGeometry(9, 16).rotateX(-PI / 2);
  City.pools = new Herd(poolG, new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: .20, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), 300, { shadow: false, colour: false });

  // props
  const geos = propGeos();
  City.props = {};
  for (const k in geos) {
    const items = W.PROPS.filter(p => p.k === k);
    if (!items.length) continue;
    City.props[k] = new Field(items.map(p => ({ ...p, r: .5, tall: k === 'palm' ? 6 : 1.4 })), geos[k], KIT.cityMat, { R: k === 'palm' ? 260 : 170, near: 60, mid: 120, cap: 260 });
  }

  ground(grid);
  sky();
  return { roads: City.roads.length, blocks: City.blocks.length };
}

/**
 * The ground the whole city stands on: one grid, with the hills in it and the lamp light baked into
 * its corners. Everything off the tarmac - pavement, lots, the rise up to the hills - is this mesh.
 */
function ground(grid) {
  const N = 112, span = W.HALF * 2, step = span / N;
  const pos = [], uv = [], col = [], idx = [];
  const [u0, v0] = uvOf('kerb');
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    const x = -W.HALF + i * step, z = -W.HALF + j * step;
    pos.push(x, W.ground(x, z) - .04, z);
    uv.push(u0 + (i % 2 ? .24 : .01), v0 + (j % 2 ? .24 : .01));
    const lit = bake(x, z, grid);
    col.push(.13 + lit[0] * .40, .135 + lit[1] * .40, .16 + lit[2] * .40);
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const a = i * (N + 1) + j;
    idx.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, KIT.cityMat); m.receiveShadow = true; m.frustumCulled = false;
  scene.add(m); City.ground = m;
}

/** Night sky, a moon low over the water, and a ring of far-off towers that are only ever two triangles each. */
function sky() {
  const g = new THREE.SphereGeometry(2400, 24, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, toneMapped: false,
    uniforms: { uTime: AIR.uTime },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vP; uniform float uTime;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec3 d = normalize(vP); float up = clamp(d.y * .5 + .5, 0., 1.);
        vec3 col = mix(vec3(.055, .060, .090), vec3(.012, .016, .034), up);
        col += vec3(.16, .10, .05) * pow(clamp(1. - abs(d.y) * 3.2, 0., 1.), 2.2);   // the city's own glow on the clouds
        vec2 s = floor(d.xz * 190. + d.y * 40.);
        float star = step(.9975, h(s)) * clamp(d.y, 0., 1.);
        col += vec3(star) * (.5 + .5 * sin(uTime * 2. + h(s) * 30.));
        gl_FragColor = vec4(col, 1.);
      }`,
  });
  City.sky = new THREE.Mesh(g, m); City.sky.frustumCulled = false; scene.add(City.sky);
  const moon = new THREE.DirectionalLight(0xc8d8f5, TIER > 0 ? .30 : .22);
  moon.position.set(-600, 420, 900); moon.castShadow = TIER > 1;
  if (moon.castShadow) { moon.shadow.mapSize.set(1024, 1024); moon.shadow.camera.far = 900; const c = moon.shadow.camera; c.left = c.bottom = -110; c.right = c.top = 110; moon.shadow.bias = -.0012; }
  scene.add(moon);
  // the sky above and the sodium glow bouncing off the street below
  scene.add(new THREE.HemisphereLight(0x8fa6d8, 0x6b543a, .30));
  City.sun = moon;
}

/** Every frame: keep the herds fed with whatever is near and in shot. */
export function tick(cam) {
  City.lamps?.draw(cam, (h, p) => h.put(p.x, W.ground(p.x, p.z), p.z, p.ry, 1));
  if (City.heads) {
    City.heads.start(); City.pools.start();
    const live = City.lamps?.live || [];
    for (const p of live) {
      const y = W.ground(p.x, p.z), ax = Math.sin(p.ry) * .7, az = Math.cos(p.ry) * .7;
      City.heads.put(p.x + ax, y + 7.1, p.z + az, p.ry, 1, LAMP_COL);
      if (p.d < 150) City.pools.put(p.x + ax * 2, y + .06, p.z + az * 2, p.ry, 1);
    }
    City.heads.end(); City.pools.end();
  }
  for (const k in City.props) City.props[k].draw(cam, (h, p) => h.put(p.x, W.ground(p.x, p.z), p.z, p.ry, 1));
  if (City.sky) City.sky.position.set(cam.x, 0, cam.z);
  if (City.sun) { City.sun.position.set(cam.x - 240, 320, cam.z + 300); City.sun.target.position.set(cam.x, 0, cam.z); City.sun.target.updateMatrixWorld(); }
}

const LAMP_COL = new THREE.Color(0xffc98a);
