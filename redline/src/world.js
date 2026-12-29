// The city, grown from one number. Streets first, then the blocks between them, then what stands on the blocks.
// Nothing here is stored in a file: the same seed always lays down the same town, which is why the whole
// map costs four bytes instead of a hundred megabytes.
import { seeded, clamp, PI, abs, min, max, floor, hypot } from './core.js';

export const HALF = 1400;                       // the city is this many metres from the middle to the edge
export const LANE = 5.4, ROAD = LANE * 4;       // two lanes each way

export const SOLID = [];                        // boxes you cannot drive through, and that block the view
export const BLOCKS = [];                       // the city blocks: where buildings and lots live
export const ROADS = [];                        // every straight of tarmac, as a line with a width
export const NODES = [];                        // junctions, for routes and for traffic
export const LAMPS = [];                        // street lights, baked into the road rather than lit live
export const PROPS = [];                        // small things: bins, hydrants, signs, barriers, palms
export const ZONES = [];                        // named places, for the map and for where races start

let R = seeded(1), SEED = 1;

const clear = () => { for (const a of [SOLID, BLOCKS, ROADS, NODES, LAMPS, PROPS, ZONES]) a.length = 0; };

/** A straight of road from one point to another. Everything the player drives on is one of these. */
function road(x0, z0, x1, z1, lanes = 4, kind = 'street') {
  const dx = x1 - x0, dz = z1 - z0, len = hypot(dx, dz);
  const r = { x0, z0, x1, z1, len, dx: dx / len, dz: dz / len, w: lanes * LANE, lanes, kind, i: ROADS.length };
  ROADS.push(r); return r;
}

/** Distance from a point to a road's centre line, and how far along it that point is. */
export function onRoad(r, x, z) {
  const t = clamp(((x - r.x0) * r.dx + (z - r.z0) * r.dz) / r.len, 0, 1);
  const px = r.x0 + r.dx * r.len * t, pz = r.z0 + r.dz * r.len * t;
  return { d: hypot(x - px, z - pz), t, x: px, z: pz };
}

/** The nearest piece of tarmac to a point: used by the car, the map and every AI driver. */
export function nearestRoad(x, z) {
  let best = null, bd = 1e9;
  for (const r of ROADS) { const o = onRoad(r, x, z); if (o.d < bd) { bd = o.d; best = { r, ...o }; } }
  return best;
}

/** Is this point on tarmac at all? Off the road the grip drops and the car slows. */
export const onTarmac = (x, z) => { const n = nearestRoad(x, z); return n && n.d < n.r.w / 2 + 1.2; };

/** Ground height. The city has a hill quarter and a flat harbour, so the camera has something to do. */
export function ground(x, z) {
  const hill = Math.max(0, 1 - hypot(x + 760, z + 640) / 820);
  const ridge = Math.max(0, 1 - abs(z - 900) / 260) * Math.max(0, 1 - abs(x) / 1100);
  return hill * hill * 46 + ridge * 9;
}

const box = (x, z, w, d, h, o = {}) => { SOLID.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h, x, z, w, d, ...o }); return SOLID[SOLID.length - 1]; };

/** Build the town. One call, one seed, and the whole map exists. */
export function build(seed = 20260110) {
  clear(); SEED = seed >>> 0; R = seeded(SEED);
  const grid = [];
  // avenues run north to south, streets east to west, with the spacing wandering so it never reads as graph paper
  let x = -HALF + 120;
  while (x < HALF - 120) { grid.push({ a: 'x', v: x }); x += 118 + R() * 150; }
  let z = -HALF + 120; const zs = [];
  while (z < HALF - 120) { zs.push(z); z += 118 + R() * 150; }
  for (const v of grid) road(v.v, -HALF, v.v, HALF, v.v % 3 === 0 ? 6 : 4, 'avenue');
  for (const v of zs) road(-HALF, v, HALF, v, 4, 'street');

  // the ring: a wide highway loop with long straights, which is where the top-end builds get to breathe
  const ring = HALF - 70;
  road(-ring, -ring, ring, -ring, 6, 'highway'); road(ring, -ring, ring, ring, 6, 'highway');
  road(ring, ring, -ring, ring, 6, 'highway'); road(-ring, ring, -ring, -ring, 6, 'highway');
  // the mile: the long straight everyone measures themselves on, out along the docks
  road(-ring + 40, 1180, ring - 40, 1180, 8, 'mile');
  // the tunnel under the hill, where the lamps are baked and the exhaust echoes
  road(-980, -520, -520, -520, 4, 'tunnel');

  // blocks between the streets, and what stands on them
  const xs = grid.map(g => g.v);
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
    const x0 = xs[i] + ROAD / 2 + 4, x1 = xs[i + 1] - ROAD / 2 - 4;
    const z0 = zs[j] + ROAD / 2 + 4, z1 = zs[j + 1] - ROAD / 2 - 4;
    const w = x1 - x0, d = z1 - z0; if (w < 24 || d < 24) continue;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, r = R();
    const downtown = hypot(cx, cz) < 520, docks = cz > 760, hills = ground(cx, cz) > 12;
    const B = { x0, x1, z0, z1, x: cx, z: cz, w, d, kind: docks ? 'docks' : hills ? 'hills' : downtown ? 'downtown' : 'town' };
    BLOCKS.push(B);
    if (r < .06) { B.kind = 'lot'; continue; }                       // an empty lot: somewhere to meet
    const tall = downtown ? 40 + R() * 150 : docks ? 10 + R() * 16 : hills ? 9 + R() * 14 : 14 + R() * 34;
    // a block is two or three buildings, not one slab
    const n = w > 90 && R() > .4 ? 2 : 1, m = d > 90 && R() > .4 ? 2 : 1;
    for (let a = 0; a < n; a++) for (let b = 0; b < m; b++) {
      const bw = w / n - 6, bd = d / m - 6;
      const bx = x0 + w / n * (a + .5), bz = z0 + d / m * (b + .5);
      const h = tall * (.7 + R() * .6);
      box(bx, bz, bw, bd, h, { kind: B.kind, seed: (R() * 1e6) | 0, y: ground(bx, bz) });
    }
  }

  // lamps down every street, two sides, and the glow they leave on the tarmac is baked in, not lit
  for (const r of ROADS) {
    const step = r.kind === 'highway' || r.kind === 'mile' ? 64 : 38;
    for (let t = step / 2; t < r.len; t += step) {
      const px = r.x0 + r.dx * t, pz = r.z0 + r.dz * t, s = r.w / 2 + 1.6;
      const nx = -r.dz, nz = r.dx;
      LAMPS.push({ x: px + nx * s, z: pz + nz * s, ry: Math.atan2(-nx, -nz), kind: r.kind });
      if (r.kind !== 'street' || R() > .35) LAMPS.push({ x: px - nx * s, z: pz - nz * s, ry: Math.atan2(nx, nz), kind: r.kind });
    }
  }

  // the places worth naming: where races start and where the map puts a pin
  ZONES.push(
    { id: 'garage', name: 'The Lockup', x: -120, z: 60, r: 40, kind: 'garage' },
    { id: 'mile', name: 'Harbour Mile', x: -ring + 80, z: 1180, r: 60, kind: 'drag' },
    { id: 'ring', name: 'Ring Road', x: 0, z: -ring, r: 70, kind: 'circuit' },
    { id: 'hills', name: 'Cedar Rise', x: -760, z: -640, r: 80, kind: 'sprint' },
    { id: 'tunnel', name: 'Low Tunnel', x: -750, z: -520, r: 50, kind: 'sprint' },
    { id: 'docks', name: 'Dock Seven', x: 620, z: 980, r: 70, kind: 'circuit' },
    { id: 'dyno', name: 'Rollers', x: -60, z: 60, r: 20, kind: 'dyno' },
  );

  // street furniture, pooled and instanced later
  for (const r of ROADS) {
    if (r.kind === 'highway') { for (let t = 0; t < r.len; t += 26) { const nx = -r.dz, nz = r.dx, s = r.w / 2 + .9; PROPS.push({ k: 'barrier', x: r.x0 + r.dx * t + nx * s, z: r.z0 + r.dz * t + nz * s, ry: Math.atan2(r.dx, r.dz) }); PROPS.push({ k: 'barrier', x: r.x0 + r.dx * t - nx * s, z: r.z0 + r.dz * t - nz * s, ry: Math.atan2(r.dx, r.dz) }); } continue; }
    for (let t = 20; t < r.len; t += 30 + R() * 50) {
      const nx = -r.dz, nz = r.dx, s = r.w / 2 + 2.6 + R() * 1.4, side = R() > .5 ? 1 : -1;
      const kinds = ['bin', 'hydrant', 'sign', 'palm', 'bollard', 'box'];
      PROPS.push({ k: kinds[(R() * kinds.length) | 0], x: r.x0 + r.dx * t + nx * s * side, z: r.z0 + r.dz * t + nz * s * side, ry: R() * 6.28 });
    }
  }
  return { seed: SEED, roads: ROADS.length, blocks: BLOCKS.length, solids: SOLID.length, lamps: LAMPS.length, props: PROPS.length };
}

/** Is anything solid standing at this point, and how tall? Used for collisions and for the occlusion grid. */
export function solidAt(x, z, pad = 0) {
  for (const s of SOLID) if (x > s.x0 - pad && x < s.x1 + pad && z > s.z0 - pad && z < s.z1 + pad) return s;
  return null;
}

/** Push a point out of anything it has driven into, and say how hard it hit. */
export function unstick(x, z, r = 1.1) {
  const s = solidAt(x, z, r); if (!s) return null;
  const dx0 = x - (s.x0 - r), dx1 = (s.x1 + r) - x, dz0 = z - (s.z0 - r), dz1 = (s.z1 + r) - z;
  const m = min(dx0, dx1, dz0, dz1);
  if (m === dx0) return { x: s.x0 - r, z, nx: -1, nz: 0, depth: m };
  if (m === dx1) return { x: s.x1 + r, z, nx: 1, nz: 0, depth: m };
  if (m === dz0) return { x, z: s.z0 - r, nx: 0, nz: -1, depth: m };
  return { x, z: s.z1 + r, nx: 0, nz: 1, depth: m };
}

export const seed = () => SEED;
