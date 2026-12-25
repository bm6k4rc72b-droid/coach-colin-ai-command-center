#!/usr/bin/env node
// Land as a heightmap, for map shots and landscape sets: a real place from free open elevation tiles, or an invented land
// made from seeded noise and worn down by rain. Both give the same two files (a 16-bit greyscale height.png and a
// height.json with the metres), and "mesh" turns them into an OBJ for Blender or three.js. Free: no key, no credits.
//   node scripts/terrain.mjs real <lat>,<lon> [--km 10] [--zoom 12] [--out <folder>]
//        fetches the Terrain Tiles on AWS (Terrarium PNGs) around the point, stitches them and crops a square --km wide;
//        writes <out>/height.png and <out>/height.json (default folder: terrain-real). --zoom 1 to 15 (12 is about 38 m a pixel
//        at the equator). ODYSSEUS_TERRAIN_TILES=<folder> reads <folder>/{z}/{x}/{y}.png instead of the network.
//   node scripts/terrain.mjs gen [--seed 1] [--size 512] [--erode 40000] [--out <folder>]
//        an invented land: fractal simplex noise from the seed (same seed, same land), then --erode raindrops that carry
//        and drop sediment (0 turns erosion off). Same two files (default folder: terrain-gen-<seed>).
//   node scripts/terrain.mjs mesh <folder> [--step 4] [--height 1]
//        writes <folder>/terrain.obj (a grid with normals and UVs, metres to scale, heights times --height) and prints how
//        to use it in Blender and in three.js.
//   node scripts/terrain.mjs rivers [--seed 1] [--size 256] [--years 2e6] [--uplift 1e-3] [--k-soft 5e-5] [--k-hard 5e-6]
//        [--hard mask.png | --hard-text "ODYSSEUS" | --hard-draw "x,y x,y; x,y ..."] [--island yes|no] [--out <folder>]
//        [--dt 1000] [--m 0.5] [--n 1] [--tol 0.01] [--look relief|map|ink]
//        land rising --uplift metres a year (an island whose coast is the outlet, or with --island no a block drained at
//        its edges) while rivers cut it: D8 routing, implicit stream power E = K A^m S^n, pits filled each step. K is
//        --k-hard where the rock mask is dark (a PNG, a word, or strokes from 0 to 1) and --k-soft elsewhere. Writes the
//        same height.png + height.json as gen (so mesh works on it), rivers.png (drainage area, log), rock.png (hard rock
//        dark) and relief.png, and says when steady state is reached (the mean height changes by under --tol of uplift).
//   node scripts/terrain.mjs rivers ... --film <folder> [--seconds 10] [--look relief|map|ink]
//        writes <folder>/film.html instead (size 128 unless --size): the island rises, rivers cut in from the coast and
//        hard rock stands as ridges. window.film = { seconds, ready, draw(t), params, set() }: snapshots made here, draw(t)
//        blends them; look, sun, shading, uplift, K, rain and more hard rock are live (the model re-runs in the page).
//   node scripts/terrain.mjs test                                       self-check (no network)
//
// rivers: ported from landlab/landlab (MIT), FastscapeEroder stream power, D8 flow routing and Lithology
// (Barnhart et al. 2018) (commit 7c746b54dd921f94ca1c404555677ad26bfd7d66); pits by Priority-Flood + epsilon (Barnes et al. 2014).
//
// Built from: ideas only, code is our own. mapterhorn/mapterhorn (BSD-3-Clause) for free open elevation tiles;
// zymazza/mazzap (MIT) and dogum/procedural-art (Apache-2.0) for fetching real elevation for a named place;
// IceCreamYou/THREE.Terrain (MIT) and danemadsen/nerthus (MIT) for heightmaps as displaced planes and grids;
// Jaysmito101/TerraForge3D (MIT) and ottolink-dev/HighMap (LGPL-2.1, erosion ideas only) for raindrop and slope erosion;
// joshforisha/open-simplex-noise (Unlicense) for seeded simplex noise.
import './oops.js';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const LICENCE = 'Terrain Tiles on AWS (open data; credit: Mapzen, USGS, NASA SRTM and others, see their attribution page)';
const TILE_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
const GEN_TOP = 1200; // an invented land rises from 0 to about this many metres
const GEN_MPP = 30;   // and each pixel of it is this many metres wide

// ---------- PNG ----------
const CRC = new Uint32Array(256);
for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0 }
function crc32(buf) { let c = 0xffffffff; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
function chunk(type, data) {
  const len = Buffer.alloc(4), t = Buffer.from(type, 'latin1'), c = Buffer.alloc(4);
  len.writeUInt32BE(data.length); c.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, c]);
}
const SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const paeth = (a, b, c) => { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c };

// A PNG from samples: channels 1 (grey), 2 (grey+alpha), 3 (RGB) or 4 (RGBA), depth 8 or 16. filters: a row filter number
// (0 to 4) or a list cycled down the rows, so the decoder can be tested on every filter type.
export function encodePng(width, height, samples, { channels = 1, depth = 8, filters = 0 } = {}) {
  const type = { 1: 0, 2: 4, 3: 2, 4: 6 }[channels], bpp = channels * depth / 8, stride = width * bpp;
  const raw = Buffer.alloc(height * stride);
  for (let i = 0; i < width * height * channels; i++) { if (depth === 16) raw.writeUInt16BE(samples[i] & 0xffff, i * 2); else raw[i] = samples[i] & 255 }
  const out = Buffer.alloc(height * (stride + 1)), list = [].concat(filters);
  for (let y = 0; y < height; y++) {
    const f = list[y % list.length], o = y * (stride + 1), r = y * stride; out[o] = f;
    for (let x = 0; x < stride; x++) {
      const v = raw[r + x], a = x >= bpp ? raw[r + x - bpp] : 0, b = y ? raw[r - stride + x] : 0, c = y && x >= bpp ? raw[r - stride + x - bpp] : 0;
      out[o + 1 + x] = (f === 0 ? v : f === 1 ? v - a : f === 2 ? v - b : f === 3 ? v - ((a + b) >> 1) : v - paeth(a, b, c)) & 255;
    }
  }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(width, 0); ih.writeUInt32BE(height, 4); ih[8] = depth; ih[9] = type;
  return Buffer.concat([SIG, chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(out)), chunk('IEND', Buffer.alloc(0))]);
}
// the heightmap format: one 16-bit grey sample per pixel
export const encodePng16 = (width, height, values) => encodePng(width, height, values, { channels: 1, depth: 16 });

// Reads a non-interlaced PNG (grey, grey+alpha, RGB, RGBA or palette; 8 or 16 bits) into { width, height, channels, depth, data }.
// data holds every sample in order (palette images come back as RGB).
export function decodePng(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 8 || !buf.subarray(0, 8).equals(SIG)) throw new Error('this file is not a PNG');
  let p = 8, w = 0, h = 0, depth = 0, type = 0, inter = 0, pal = null; const idat = [];
  while (p + 8 <= buf.length) {
    const len = buf.readUInt32BE(p), t = buf.toString('latin1', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len); p += 12 + len;
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; type = d[9]; inter = d[12] }
    else if (t === 'PLTE') pal = d;
    else if (t === 'IDAT') idat.push(d);
    else if (t === 'IEND') break;
  }
  const ch = CHANNELS[type];
  if (!w || !ch || !(depth === 8 || depth === 16 || (type === 3 && depth === 8))) throw new Error(`this PNG kind is not supported (colour type ${type}, ${depth}-bit)`);
  if (inter) throw new Error('interlaced PNGs are not supported');
  const z = zlib.inflateSync(Buffer.concat(idat)), bpp = ch * depth / 8, stride = w * bpp, raw = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = z[y * (stride + 1)], s = y * (stride + 1) + 1, r = y * stride;
    for (let x = 0; x < stride; x++) {
      const v = z[s + x], a = x >= bpp ? raw[r + x - bpp] : 0, b = y ? raw[r - stride + x] : 0, c = y && x >= bpp ? raw[r - stride + x - bpp] : 0;
      raw[r + x] = (f === 0 ? v : f === 1 ? v + a : f === 2 ? v + b : f === 3 ? v + ((a + b) >> 1) : f === 4 ? v + paeth(a, b, c) : NaN) & 255;
      if (f > 4) throw new Error(`a PNG row has an unknown filter (${f})`);
    }
  }
  if (type === 3) {
    if (!pal) throw new Error('a palette PNG has no palette');
    const data = new Uint8Array(w * h * 3); for (let i = 0; i < w * h; i++) { data[i * 3] = pal[raw[i] * 3]; data[i * 3 + 1] = pal[raw[i] * 3 + 1]; data[i * 3 + 2] = pal[raw[i] * 3 + 2] }
    return { width: w, height: h, channels: 3, depth: 8, data };
  }
  const n = w * h * ch, data = depth === 16 ? new Uint16Array(n) : new Uint8Array(n);
  for (let i = 0; i < n; i++) data[i] = depth === 16 ? raw.readUInt16BE(i * 2) : raw[i];
  return { width: w, height: h, channels: ch, depth, data };
}

// ---------- real land ----------
// Terrarium tiles keep metres in the colour: red*256 + green + blue/256, less 32768
export const terrarium = (r, g, b) => r * 256 + g + b / 256 - 32768;
const WORLD = 40075016.686; // metres round the equator
export const metresPerPixel = (lat, zoom) => WORLD * Math.cos(lat * Math.PI / 180) / (256 * 2 ** zoom);
// global pixel position of a point at a zoom (Web Mercator, 256-pixel tiles)
export function worldPixel(lat, lon, zoom) {
  const n = 256 * 2 ** zoom, s = Math.sin(lat * Math.PI / 180);
  return { x: (lon + 180) / 360 * n, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n };
}
export function parsePoint(s) {
  const m = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(String(s || ''));
  if (!m) return { error: `"${s || ''}" is not a coordinate: write latitude,longitude in degrees, for example 46.5763,7.9904` };
  const lat = +m[1], lon = +m[2];
  if (Math.abs(lat) > 85) return { error: `latitude ${lat} is out of range: the map tiles reach from -85 to 85 degrees` };
  if (Math.abs(lon) > 180) return { error: `longitude ${lon} is out of range: it must be from -180 to 180 degrees` };
  return { lat, lon };
}

async function getTile(z, x, y) {
  const local = process.env.ODYSSEUS_TERRAIN_TILES;
  if (local) {
    const f = path.join(local, String(z), String(x), y + '.png');
    if (!fs.existsSync(f)) throw Object.assign(new Error(`tile ${z}/${x}/${y} is not in ${local}`), { plain: true });
    return fs.readFileSync(f);
  }
  const url = TILE_URL.replace('{z}', z).replace('{x}', x).replace('{y}', y);
  let res;
  try { res = await fetch(url, { signal: AbortSignal.timeout(30000) }) } catch (e) { throw Object.assign(new Error(`could not download elevation tile ${z}/${x}/${y} (${e.cause && e.cause.code || e.name || 'no connection'})`), { net: true }) }
  if (!res.ok) throw Object.assign(new Error(`the elevation server said ${res.status} for tile ${z}/${x}/${y}`), { net: true });
  return Buffer.from(await res.arrayBuffer());
}

export async function realLand(lat, lon, km, zoom) {
  const mpp = metresPerPixel(lat, zoom), size = Math.max(2, Math.round(km * 1000 / mpp)), c = worldPixel(lat, lon, zoom), n = 2 ** zoom;
  const x0 = Math.round(c.x - size / 2), y0 = Math.round(c.y - size / 2);
  const tx0 = Math.floor(x0 / 256), tx1 = Math.floor((x0 + size - 1) / 256), ty0 = Math.floor(y0 / 256), ty1 = Math.floor((y0 + size - 1) / 256);
  if (ty0 < 0 || ty1 >= n) throw Object.assign(new Error('that square runs off the top or bottom of the map: use a smaller --km or a point nearer the equator'), { plain: true, code: 2 });
  const want = []; for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) want.push([tx, ty]);
  const heights = new Float64Array(size * size);
  for (let i = 0; i < want.length; i += 8) {
    const got = await Promise.all(want.slice(i, i + 8).map(([tx, ty]) => getTile(zoom, ((tx % n) + n) % n, ty)));
    got.forEach((buf, k) => {
      const [tx, ty] = want[i + k], t = decodePng(buf), ch = t.channels;
      if (ch < 3) throw new Error(`tile ${zoom}/${tx}/${ty} is not a colour Terrarium tile`);
      for (let py = 0; py < t.height; py++) {
        const gy = ty * 256 + py - y0; if (gy < 0 || gy >= size) continue;
        for (let px = 0; px < t.width; px++) {
          const gx = tx * 256 + px - x0; if (gx < 0 || gx >= size) continue;
          const o = (py * t.width + px) * ch; heights[gy * size + gx] = terrarium(t.data[o], t.data[o + 1], t.data[o + 2]);
        }
      }
    });
  }
  return { heights, size, mpp, tiles: want.length };
}
export const tileCount = (lat, lon, km, zoom) => { const mpp = metresPerPixel(lat, zoom), size = Math.round(km * 1000 / mpp), c = worldPixel(lat, lon, zoom); const a = v => Math.floor((v - size / 2) / 256), b = v => Math.floor((v + size / 2) / 256); return { size, count: (b(c.x) - a(c.x) + 1) * (b(c.y) - a(c.y) + 1) } };

// ---------- invented land ----------
function rng(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const GRAD = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7071, 0.7071], [-0.7071, 0.7071], [0.7071, -0.7071], [-0.7071, -0.7071]];
// seeded 2D simplex noise: returns f(x, y) in about -1..1
export function simplex(seed) {
  const r = rng(seed), p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]] }
  const perm = new Uint8Array(512); for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const F = 0.5 * (Math.sqrt(3) - 1), G = (3 - Math.sqrt(3)) / 6;
  return (x, y) => {
    const s = (x + y) * F, i = Math.floor(x + s), j = Math.floor(y + s), t = (i + j) * G, x0 = x - (i - t), y0 = y - (j - t);
    const i1 = x0 > y0 ? 1 : 0, j1 = 1 - i1, pts = [[x0, y0, 0, 0], [x0 - i1 + G, y0 - j1 + G, i1, j1], [x0 - 1 + 2 * G, y0 - 1 + 2 * G, 1, 1]];
    let sum = 0;
    for (const [dx, dy, ox, oy] of pts) {
      let a = 0.5 - dx * dx - dy * dy; if (a <= 0) continue;
      const g = GRAD[perm[((i + ox) & 255) + perm[(j + oy) & 255]] & 7]; a *= a; sum += a * a * (g[0] * dx + g[1] * dy);
    }
    return 70 * sum;
  };
}
// a size×size fractal noise field, 0..1, the same for the same seed
export function noise(size, seed = 1, { octaves = 6, scale = 3, lacunarity = 2, gain = 0.5 } = {}) {
  const f = simplex(seed), out = new Float64Array(size * size);
  let lo = Infinity, hi = -Infinity;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let amp = 1, fr = scale / size, v = 0;
    for (let o = 0; o < octaves; o++) { v += amp * f(x * fr + o * 17.3, y * fr - o * 31.7); amp *= gain; fr *= lacunarity }
    out[y * size + x] = v; if (v < lo) lo = v; if (v > hi) hi = v;
  }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo || 1);
  return out;
}
const maxStep = (h, s) => { let m = 0; for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const v = h[y * s + x]; if (x + 1 < s) m = Math.max(m, Math.abs(v - h[y * s + x + 1])); if (y + 1 < s) m = Math.max(m, Math.abs(v - h[(y + 1) * s + x])) } return m };
// Rain erosion, in place on a size×size field: each drop runs downhill, picks up soil where it speeds up and has room,
// drops it where it slows or climbs; then loose slopes steeper than the old land's steepest settle a little.
export function erode(h, size, drops = 40000, seed = 1) {
  const s = size, r = rng(seed * 7919 + 13), before = maxStep(h, s);
  const I = (x, y) => y * s + x;
  const sample = (px, py) => { const x = Math.floor(px), y = Math.floor(py), u = px - x, v = py - y, a = h[I(x, y)], b = h[I(x + 1, y)], c = h[I(x, y + 1)], d = h[I(x + 1, y + 1)];
    return { z: a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v, gx: (b - a) * (1 - v) + (d - c) * v, gy: (c - a) * (1 - u) + (d - b) * u } };
  const RAD = 2;
  for (let n = 0; n < drops; n++) {
    let px = r() * (s - 2), py = r() * (s - 2), dx = 0, dy = 0, speed = 1, water = 1, sed = 0;
    for (let step = 0; step < 40; step++) {
      const x = Math.floor(px), y = Math.floor(py), u = px - x, v = py - y, here = sample(px, py);
      dx = dx * 0.05 - here.gx * 0.95; dy = dy * 0.05 - here.gy * 0.95;
      const len = Math.hypot(dx, dy); if (len < 1e-12) break; dx /= len; dy /= len;
      px += dx; py += dy;
      if (px < 0 || py < 0 || px >= s - 1 || py >= s - 1) break;
      const dz = sample(px, py).z - here.z, cap = Math.max(-dz, 0.0005) * speed * water * 4;
      if (sed > cap || dz > 0) {
        const put = dz > 0 ? Math.min(dz, sed) : (sed - cap) * 0.3; sed -= put;
        h[I(x, y)] += put * (1 - u) * (1 - v); h[I(x + 1, y)] += put * u * (1 - v); h[I(x, y + 1)] += put * (1 - u) * v; h[I(x + 1, y + 1)] += put * u * v;
      } else {
        const take = Math.min((cap - sed) * 0.3, -dz); let wsum = 0; const cells = [];
        for (let oy = -RAD; oy <= RAD; oy++) for (let ox = -RAD; ox <= RAD; ox++) {
          const cx = x + ox, cy = y + oy; if (cx < 0 || cy < 0 || cx >= s || cy >= s) continue;
          const w = Math.max(0, RAD - Math.hypot(ox + 0.5 - u, oy + 0.5 - v)); if (w > 0) { cells.push([I(cx, cy), w]); wsum += w }
        }
        for (const [k, w] of cells) { const got = Math.min(h[k], take * w / wsum); h[k] -= got; sed += got }
      }
      speed = Math.sqrt(Math.max(0, speed * speed - dz * 4)); water *= 0.99;
    }
  }
  // settle: no face may stay steeper than most of the old land's steepest
  const talus = before * 0.6;
  for (let it = 0; it < 60; it++) {
    let moved = false;
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) for (const [ox, oy] of [[1, 0], [0, 1]]) {
      const nx = x + ox, ny = y + oy; if (nx >= s || ny >= s) continue;
      const a = I(x, y), b = I(nx, ny), d = h[a] - h[b];
      if (Math.abs(d) > talus) { const m = (Math.abs(d) - talus) / 2 * Math.sign(d); h[a] -= m; h[b] += m; moved = true }
    }
    if (!moved) break;
  }
  return h;
}

// ---------- files ----------
export function writeHeightmap(out, heights, size, meta) {
  let lo = Infinity, hi = -Infinity; for (const v of heights) { if (v < lo) lo = v; if (v > hi) hi = v }
  const minM = Math.round(lo * 100) / 100, maxM = Math.round(hi * 100) / 100, span = maxM - minM, q = new Uint16Array(size * size);
  for (let i = 0; i < q.length; i++) q[i] = span > 0 ? Math.max(0, Math.min(65535, Math.round((heights[i] - minM) / span * 65535))) : 0;
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'height.png'), encodePng16(size, size, q));
  const json = { ...meta, size, minM, maxM, metresPerPixel: Math.round(meta.metresPerPixel * 1000) / 1000 };
  fs.writeFileSync(path.join(out, 'height.json'), JSON.stringify(json, null, 2) + '\n');
  return json;
}
export function readHeightmap(dir) {
  const jf = path.join(dir, 'height.json'), pf = path.join(dir, 'height.png');
  if (!fs.existsSync(jf) || !fs.existsSync(pf)) throw Object.assign(new Error(`${dir} has no height.png and height.json: make them first with terrain.mjs real or gen`), { plain: true });
  const j = JSON.parse(fs.readFileSync(jf, 'utf8')), p = decodePng(fs.readFileSync(pf));
  if (p.channels !== 1 || p.width !== j.size || p.height !== j.size) throw Object.assign(new Error('height.png does not match height.json (size or kind): make them again'), { plain: true });
  const top = p.depth === 16 ? 65535 : 255, m = new Float64Array(p.data.length);
  for (let i = 0; i < m.length; i++) m[i] = j.minM + p.data[i] / top * (j.maxM - j.minM);
  return { json: j, m };
}
export function meshObj({ json, m }, step = 4, exag = 1) {
  const s = json.size, mpp = json.metresPerPixel, idx = []; for (let i = 0; i < s; i += step) idx.push(i);
  const n = idx.length, H = (x, y) => m[Math.min(s - 1, Math.max(0, y)) * s + Math.min(s - 1, Math.max(0, x))] * exag, half = (s - 1) / 2;
  const v = [], vt = [], vn = [], f = [];
  for (const y of idx) for (const x of idx) {
    v.push(`v ${((x - half) * mpp).toFixed(2)} ${H(x, y).toFixed(2)} ${((y - half) * mpp).toFixed(2)}`);
    vt.push(`vt ${(x / (s - 1)).toFixed(5)} ${(1 - y / (s - 1)).toFixed(5)}`);
    const nx = (H(x - step, y) - H(x + step, y)) / (2 * step * mpp), nz = (H(x, y - step) - H(x, y + step)) / (2 * step * mpp), l = Math.hypot(nx, 1, nz);
    vn.push(`vn ${(nx / l).toFixed(4)} ${(1 / l).toFixed(4)} ${(nz / l).toFixed(4)}`);
  }
  for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++) {
    const a = r * n + c + 1, b = a + 1, d = a + n, e = d + 1, k = i => `${i}/${i}/${i}`;
    f.push(`f ${k(a)} ${k(d)} ${k(b)}`, `f ${k(b)} ${k(d)} ${k(e)}`);
  }
  return { text: `# terrain.mjs mesh: ${json.source || 'terrain'}, ${n}x${n} points, ${mpp * step} m apart, heights x${exag}\n` + [...v, ...vt, ...vn, ...f].join('\n') + '\n', n, width: (s - 1) * mpp };
}

// ---------- rivers ----------
// Rivers cut into rising land: D8 flow routing and drainage area (landlab FlowDirectorD8 + FlowAccumulator with the
// Braun & Willett 2013 donor stack), stream-power incision E = K A^m S^n solved implicitly downstream-first (landlab
// FastscapeEroder, Braun & Willett 2013), K set per cell by the rock type at the surface (landlab Lithology, Barnhart,
// Hutton, Gasparini & Tucker, JOSS 2018, doi 10.21105/joss.00979) and pits filled each step (Priority-Flood + epsilon,
// Barnes, Lehman & Mulla 2014, standing in for landlab's depression finder). Ported from landlab/landlab (MIT) at the
// commit below; read as data, the code here is ours. Every model function is self-contained, so film.html ships the
// very same source and can re-run it in the page.
export const LANDLAB_SHA = '7c746b54dd921f94ca1c404555677ad26bfd7d66';
export const RIVER_DEFAULTS = {
  years: 2e6,  // model years for a run (our choice: long enough for soft rock to reach steady state at these K)
  uplift: 1e-3, // m/yr: U = 0.001 in docs/source/tutorials/lithology/lithology_and_litholayers.ipynb (the FastscapeEroder run)
  dt: 1000,    // yr: dt = 1000 in the same notebook
  kSoft: 5e-5, kHard: 5e-6, // 1/yr for m = 0.5: a tenfold soft/hard contrast, as attrs2 {"K_sp": {0: 0.0001, 1: 0.00001}} in that notebook (absolute values: the brief's)
  m: 0.5, n: 1, // m_sp = 0.5, n_sp = 1.0: FastscapeEroder.__init__ defaults, src/landlab/components/stream_power/fastscape_stream_power.py
  tol: 0.01,   // steady state: the mean height changes by less than 1% of the uplift rate (our choice)
  dx: GEN_MPP, // metres a cell, as gen
};

// Priority-Flood + epsilon: out = the lowest surface over z that drains every cell to a base cell (pits filled)
export function riverFill(z, s, base, out, eps) {
  const N = s * s, done = new Uint8Array(N), hk = new Float64Array(N + 1), hi = new Int32Array(N + 1), DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1];
  let hn = 0;
  const push = (v, i) => { let c = hn++; while (c > 0) { const p = (c - 1) >> 1; if (hk[p] < v || (hk[p] === v && hi[p] < i)) break; hk[c] = hk[p]; hi[c] = hi[p]; c = p } hk[c] = v; hi[c] = i };
  const pop = () => { const top = hi[0]; hn--; if (!hn) return top; const v = hk[hn], j = hi[hn]; let c = 0;
    for (;;) { let l = 2 * c + 1; if (l >= hn) break; if (l + 1 < hn && (hk[l + 1] < hk[l] || (hk[l + 1] === hk[l] && hi[l + 1] < hi[l]))) l++; if (hk[l] > v || (hk[l] === v && hi[l] > j)) break; hk[c] = hk[l]; hi[c] = hi[l]; c = l }
    hk[c] = v; hi[c] = j; return top };
  for (let i = 0; i < N; i++) if (base[i]) { out[i] = z[i]; done[i] = 1; push(z[i], i) }
  while (hn) {
    const c = pop(), x = c % s, y = (c - x) / s;
    for (let k = 0; k < 8; k++) {
      const nx = x + DX[k], ny = y + DY[k]; if (nx < 0 || ny < 0 || nx >= s || ny >= s) continue;
      const j = ny * s + nx; if (done[j]) continue; done[j] = 1; out[j] = Math.max(z[j], out[c] + eps); push(out[j], j);
    }
  }
  return out;
}
// D8: each cell drains to its steepest-descent neighbour of eight (diagonals dx*sqrt 2 away); base cells drain to themselves
export function riverD8(z, s, base, dx, rcv, len) {
  const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1], diag = dx * Math.SQRT2;
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const i = y * s + x; rcv[i] = i; len[i] = dx; if (base[i]) continue;
    let best = 0;
    for (let k = 0; k < 8; k++) {
      const nx = x + DX[k], ny = y + DY[k]; if (nx < 0 || ny < 0 || nx >= s || ny >= s) continue;
      const j = ny * s + nx, d = k < 4 ? dx : diag, sl = (z[i] - z[j]) / d;
      if (sl > best) { best = sl; rcv[i] = j; len[i] = d }
    }
  }
}
// the donor stack: every cell after the cell it drains into (downstream first), filled from the base cells
export function riverStack(rcv, N, stack, off, don, cur) {
  off.fill(0);
  for (let i = 0; i < N; i++) if (rcv[i] !== i) off[rcv[i] + 1]++;
  for (let i = 0; i < N; i++) off[i + 1] += off[i];
  for (let i = 0; i < N; i++) cur[i] = off[i];
  for (let i = 0; i < N; i++) if (rcv[i] !== i) don[cur[rcv[i]]++] = i;
  let h = 0, t = 0;
  for (let i = 0; i < N; i++) if (rcv[i] === i) stack[t++] = i;
  while (h < t) { const c = stack[h++]; for (let k = off[c]; k < off[c + 1]; k++) stack[t++] = don[k] }
  return t;
}
// drainage area: each cell's own area plus everything that drains through it (upstream first)
export function riverArea(stack, t, rcv, cellArea, A) {
  A.fill(cellArea);
  for (let k = t - 1; k >= 0; k--) { const i = stack[k]; if (rcv[i] !== i) A[rcv[i]] += A[i] }
}
// implicit stream power (Braun & Willett 2013): z_new - z_old + K dt (rain A)^m ((z_new - z_rcv) / L)^n = 0, solved
// downstream first so z_rcv is already the new one; n = 1 in closed form, otherwise Newton. Never below the receiver.
export function riverErode(stack, t, rcv, len, z, K, A, m, n, dt, rain) {
  for (let k = 0; k < t; k++) {
    const i = stack[k], r = rcv[i]; if (r === i || z[i] <= z[r]) continue;
    const F = K[i] * dt * Math.pow(rain * A[i], m) / Math.pow(len[i], n);
    if (n === 1) { z[i] = (z[i] + F * z[r]) / (1 + F); continue }
    const h0 = z[i]; let h = h0;
    for (let it = 0; it < 40; it++) {
      const d = h - z[r]; if (d <= 0) { h = z[r]; break }
      const f = h - h0 + F * Math.pow(d, n), fp = 1 + n * F * Math.pow(d, n - 1), next = Math.max(z[r], h - f / fp);
      if (Math.abs(next - h) < 1e-9) { h = next; break } h = next;
    }
    z[i] = h;
  }
}
// one run: uplift every land cell, fill pits, route, accumulate, erode; base cells stay at their height (sea level).
// P = { s, dx, z0, base, hard, uplift, kSoft, kHard, m, n, years, dt, rain, tol }. onStep(step, z, A, steps, dt) after each step.
export function riverRun(P, onStep) {
  const s = P.s, N = s * s, dx = P.dx, cell = dx * dx, base = P.base, hard = P.hard, rain = P.rain || 1, tol = P.tol || 0.01;
  const z = Float64Array.from(P.z0), zf = new Float64Array(N), K = new Float64Array(N), A = new Float64Array(N), len = new Float64Array(N);
  const rcv = new Int32Array(N), stack = new Int32Array(N), off = new Int32Array(N + 1), don = new Int32Array(N), cur = new Int32Array(N);
  for (let i = 0; i < N; i++) { K[i] = hard[i] ? P.kHard : P.kSoft; rcv[i] = i } // Lithology: rock type id -> K at the surface
  const steps = Math.max(1, Math.round(P.years / P.dt)), h = P.years / steps, need = Math.max(5, Math.round(steps * 0.02));
  let land = 0; for (let i = 0; i < N; i++) if (!base[i]) land++;
  const mean = () => { let a = 0; for (let i = 0; i < N; i++) if (!base[i]) a += z[i]; return land ? a / land : 0 };
  let prev = mean(), quiet = 0, steady = null, rate = Infinity;
  A.fill(cell); if (onStep) onStep(0, z, A, steps, h);
  for (let step = 1; step <= steps; step++) {
    for (let i = 0; i < N; i++) if (!base[i]) z[i] += P.uplift * h;
    riverD8(z, s, base, dx, rcv, len);
    let pit = false; for (let i = 0; i < N; i++) if (rcv[i] === i && !base[i]) { pit = true; break }
    if (pit) { riverFill(z, s, base, zf, 1e-4); z.set(zf); riverD8(z, s, base, dx, rcv, len) } // fill only when a cell has nowhere to drain
    const t = riverStack(rcv, N, stack, off, don, cur);
    riverArea(stack, t, rcv, cell, A);
    riverErode(stack, t, rcv, len, z, K, A, P.m, P.n, h, rain);
    const mu = mean(); rate = Math.abs(mu - prev) / h; prev = mu;
    if (rate < tol * P.uplift) { if (++quiet >= need && steady === null) steady = (step - need + 1) * h } else quiet = 0;
    if (onStep) onStep(step, z, A, steps, h);
  }
  return { z, A, rcv, steady, rate, steps, dt: h, mean: prev, land };
}
// a run kept as S snapshots, the k-th at (k / (S - 1))^2 of the years: heights as 16-bit of the highest point, drainage area as 8-bit log
export function riverCollect(P, S) {
  const N = P.s * P.s, cell = P.dx * P.dx, lnN = Math.log(N), zs = [], as = []; let at = 0;
  const res = riverRun(P, (step, z, A, steps) => {
    while (at < S && Math.round((at / (S - 1)) ** 2 * steps) === step) { // spaced as the square of clip time: dense early, when the land changes fast
      zs.push(Float64Array.from(z)); const q = new Uint8Array(N);
      for (let i = 0; i < N; i++) q[i] = Math.max(0, Math.min(255, Math.round(255 * Math.log(A[i] / cell) / lnN)));
      as.push(q); at++;
    }
  });
  let top = 0; for (const a of zs) for (let i = 0; i < N; i++) if (a[i] > top) top = a[i]; top = top || 1;
  const Z = new Uint16Array(S * N), LA = new Uint8Array(S * N);
  for (let k = 0; k < S; k++) { for (let i = 0; i < N; i++) Z[k * N + i] = Math.round(zs[k][i] / top * 65535); LA.set(as[k], k * N) }
  return { Z, LA, top, steady: res.steady, rate: res.rate, steps: res.steps, dt: res.dt };
}
// "x,y x,y; x,y ..." (0 to 1 across and down, ';' between strokes) -> { strokes } or { error }
export function riverStrokes(str) {
  const strokes = [];
  for (const part of String(str || '').split(';')) {
    const pts = part.trim().split(/\s+/).filter(Boolean); if (!pts.length) continue; const st = [];
    for (const p of pts) {
      const m = /^(-?\d*\.?\d+),(-?\d*\.?\d+)$/.exec(p);
      if (!m || +m[1] < 0 || +m[1] > 1 || +m[2] < 0 || +m[2] > 1) return { error: `"${p}" is not a point: write x,y from 0 to 1 (across, down), points split by spaces, strokes by ;` };
      st.push([+m[1], +m[2]]);
    }
    strokes.push(st);
  }
  if (!strokes.length) return { error: 'no points to draw: write x,y pairs from 0 to 1, for example "0.2,0.5 0.8,0.5"' };
  return { strokes };
}
// marks a stroke of width w cells into a size s mask
export function riverStroke(mask, s, pts, w) {
  const r = Math.max(0.5, w / 2), dot = (cx, cy) => {
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(s - 1, Math.ceil(cy + r)); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(s - 1, Math.ceil(cx + r)); x++)
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) mask[y * s + x] = 1;
  };
  const P = pts.map(([x, y]) => [x * s, y * s]);
  if (P.length === 1) dot(P[0][0], P[0][1]);
  for (let k = 0; k + 1 < P.length; k++) { const [ax, ay] = P[k], [bx, by] = P[k + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 2)); for (let j = 0; j <= n; j++) dot(ax + (bx - ax) * j / n, ay + (by - ay) * j / n) }
  return mask;
}
// a picture of the land: heights z (m), log drainage la (0 to 255), upscaled by o.scale with bilinear heights, shaded by a
// sun at o.sun degrees (0 = from the top, clockwise), o.ex times the relief. o.look: relief, map or ink. Returns RGBA.
export function riverPicture(z, la, s, dx, o) {
  const sc = o.scale || 4, R = s * sc, px = new Uint8ClampedArray(R * R * 4), H = new Float32Array(R * R), SEA = new Float32Array(R * R), HD = new Float32Array(R * R), COV = new Float32Array(R * R);
  const base = o.base, hard = o.hard, top = Math.max(1, o.top || 1), ex = o.ex || 1, look = o.look || 'relief', d = dx / sc;
  for (let Y = 0; Y < R; Y++) {
    const fy = Math.min(s - 1, Math.max(0, (Y + 0.5) / sc - 0.5)), y0 = Math.min(s - 2, Math.floor(fy)), v = fy - y0;
    for (let X = 0; X < R; X++) {
      const fx = Math.min(s - 1, Math.max(0, (X + 0.5) / sc - 0.5)), x0 = Math.min(s - 2, Math.floor(fx)), u = fx - x0;
      const a = y0 * s + x0, b = a + 1, c = a + s, e = c + 1, w0 = (1 - u) * (1 - v), w1 = u * (1 - v), w2 = (1 - u) * v, w3 = u * v, k = Y * R + X;
      H[k] = z[a] * w0 + z[b] * w1 + z[c] * w2 + z[e] * w3; SEA[k] = base[a] * w0 + base[b] * w1 + base[c] * w2 + base[e] * w3; HD[k] = hard[a] * w0 + hard[b] * w1 + hard[c] * w2 + hard[e] * w3;
    }
  }
  const az = (o.sun == null ? 315 : o.sun) * Math.PI / 180, alt = 40 * Math.PI / 180, lx = Math.sin(az) * Math.cos(alt), ly = -Math.cos(az) * Math.cos(alt), lz = Math.sin(alt);
  const ramp = (stops, f) => { f = Math.max(0, Math.min(1, f)); let j = 0; while (j < stops.length - 2 && f > stops[j + 1][0]) j++; const [fa, ca] = stops[j], [fb, cb] = stops[j + 1], t = (f - fa) / (fb - fa || 1); return [0, 1, 2].map(q => ca[q] + (cb[q] - ca[q]) * t) };
  const RELIEF = [[0, [92, 124, 76]], [0.15, [122, 144, 86]], [0.35, [168, 158, 108]], [0.6, [146, 124, 100]], [0.82, [184, 174, 164]], [1, [242, 240, 234]]];
  const MAP = [[0, [196, 218, 176]], [0.3, [228, 228, 188]], [0.65, [222, 198, 162]], [1, [242, 234, 222]]];
  const nice = x => { const p = Math.pow(10, Math.floor(Math.log10(x))), q = x / p; return (q < 1.5 ? 1 : q < 3.5 ? 2 : q < 7.5 ? 5 : 10) * p }, ci = nice(top / 10);
  const PAPER = [242, 236, 224], INK = [30, 26, 22];
  const mix = (c, k, a) => [c[0] + (k[0] - c[0]) * a, c[1] + (k[1] - c[1]) * a, c[2] + (k[2] - c[2]) * a];
  for (let Y = 0; Y < R; Y++) for (let X = 0; X < R; X++) {
    const k = Y * R + X, xl = X > 0 ? k - 1 : k, xr = X < R - 1 ? k + 1 : k, yu = Y > 0 ? k - R : k, yd = Y < R - 1 ? k + R : k;
    const gx = (H[xr] - H[xl]) / (d * (xr - xl || 1)), gy = (H[yd] - H[yu]) / (d * ((yd - yu) / R || 1)), nx = -ex * gx, ny = -ex * gy, nl = Math.hypot(nx, ny, 1);
    const sh = Math.max(0, (nx * lx + ny * ly + lz) / nl), sea = Math.max(0, Math.min(1, (SEA[k] - 0.35) / 0.3)), f = H[k] / top;
    const band = Math.floor(H[k] / ci), cont = !sea && (Math.floor(H[xr] / ci) !== band || Math.floor(H[yd] / ci) !== band);
    const coast = (SEA[k] > 0.5) !== (SEA[xr] > 0.5) || (SEA[k] > 0.5) !== (SEA[yd] > 0.5);
    let col;
    if (look === 'map') {
      col = ramp(MAP, f).map(q => q * (0.72 + 0.49 * sh));
      if (cont) col = mix(col, [150, 108, 78], 0.55);
      if (HD[k] > 0.5 && ((X - Y) % 6 + 6) % 6 < 1.4) col = mix(col, [176, 70, 64], 0.45);
      col = mix(col, [168, 200, 216], sea); if (coast) col = [58, 98, 138];
    } else if (look === 'ink') {
      const dark = Math.max(0, Math.min(1, (0.6 - sh) * 1.8)), hatch = ((X + Y) % 5) / 5 < dark * 0.85;
      col = hatch ? INK : PAPER; if (cont) col = mix(col, INK, 0.45);
      const water = Y % 7 === 0 ? mix([228, 223, 210], INK, 0.22) : [228, 223, 210];
      col = mix(col, water, sea); if (coast) col = INK;
    } else {
      col = ramp(RELIEF, f).map(q => q * (0.3 + 1.1 * sh));
      col = mix(col, [36, 70, 100], sea);
    }
    px[k * 4] = col[0]; px[k * 4 + 1] = col[1]; px[k * 4 + 2] = col[2]; px[k * 4 + 3] = 255;
  }
  // rivers: a line from each cell to the cell it drains into, wider with more drainage area
  const N = s * s, rcv = new Int32Array(N), len = new Float64Array(N), laMin = Math.round(255 * Math.log(o.minCells || 40) / Math.log(N));
  riverD8(z, s, base, dx, rcv, len);
  const stamp = (cx, cy, r) => { for (let y = Math.max(0, Math.floor(cy - r - 1)); y <= Math.min(R - 1, Math.ceil(cy + r + 1)); y++) for (let x = Math.max(0, Math.floor(cx - r - 1)); x <= Math.min(R - 1, Math.ceil(cx + r + 1)); x++) { const a = Math.max(0, Math.min(1, r + 0.5 - Math.hypot(x + 0.5 - cx, y + 0.5 - cy))), q = y * R + x; if (a > COV[q]) COV[q] = a } };
  for (let i = 0; i < N; i++) {
    const r = rcv[i]; if (r === i || base[i] || la[i] < laMin) continue;
    const ax = (i % s + 0.5) * sc, ay = (Math.floor(i / s) + 0.5) * sc, bx = (r % s + 0.5) * sc, by = (Math.floor(r / s) + 0.5) * sc;
    const w = sc * (0.16 + 0.5 * (la[i] - laMin) / Math.max(1, 255 - laMin)), n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2);
    for (let j = 0; j <= n; j++) stamp(ax + (bx - ax) * j / n, ay + (by - ay) * j / n, w);
  }
  const RC = look === 'map' ? [42, 98, 168] : look === 'ink' ? INK : [62, 112, 160];
  for (let q = 0; q < R * R; q++) if (COV[q] > 0) { const a = COV[q] * (1 - Math.max(0, Math.min(1, (SEA[q] - 0.35) / 0.3))); for (let c = 0; c < 3; c++) px[q * 4 + c] = px[q * 4 + c] + (RC[c] - px[q * 4 + c]) * a }
  return { R, px };
}

// 5x7 capitals and digits for --hard-text (one row a number, five bits)
const FONT = { A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30], E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17], I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31], M: [17, 27, 21, 21, 17, 17, 17], N: [17, 17, 25, 21, 19, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16], Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 21, 10], X: [17, 17, 10, 4, 10, 17, 17], Y: [17, 17, 17, 10, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
  0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31], 3: [31, 2, 4, 2, 1, 17, 14], 4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14], 6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8], 8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 2, 12], ' ': [0, 0, 0, 0, 0, 0, 0], '-': [0, 0, 0, 31, 0, 0, 0] };
// the word as hard rock: block capitals across the middle, widthFrac of the land wide
export function textMask(text, s, widthFrac = 0.66) {
  const t = String(text).toUpperCase(), mask = new Uint8Array(s * s), cols = t.length * 6 - 1, sc = widthFrac * s / cols, x0 = (s - cols * sc) / 2, y0 = (s - 7 * sc) / 2;
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const fx = (x + 0.5 - x0) / sc, fy = (y + 0.5 - y0) / sc; if (fx < 0 || fy < 0 || fy >= 7 || fx >= cols) continue;
    const ch = Math.floor(fx / 6), cx = Math.floor(fx - ch * 6); if (cx > 4) continue;
    if ((FONT[t[ch]][Math.floor(fy)] >> (4 - cx)) & 1) mask[y * s + x] = 1;
  }
  return mask;
}
// dark pixels of a PNG (grey under half) are hard rock, sampled nearest onto the grid; see-through pixels are soft
export function pngMask(buf, s) {
  const p = decodePng(buf), topv = p.depth === 16 ? 65535 : 255, ch = p.channels, mask = new Uint8Array(s * s);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const sx = Math.min(p.width - 1, Math.floor((x + 0.5) * p.width / s)), sy = Math.min(p.height - 1, Math.floor((y + 0.5) * p.height / s)), o = (sy * p.width + sx) * ch;
    const lum = ch >= 3 ? 0.299 * p.data[o] + 0.587 * p.data[o + 1] + 0.114 * p.data[o + 2] : p.data[o], alpha = ch === 2 ? p.data[o + 1] : ch === 4 ? p.data[o + 3] : topv;
    mask[y * s + x] = alpha >= topv / 2 && lum < topv / 2 ? 1 : 0;
  }
  return mask;
}
// the starting land: an island (sea cells and the edge are the outlets, at sea level) or a block (only the edge),
// land a metre of seeded roughness above the sea so the first rivers have somewhere to start
export function riverLand(s, seed = 1, island = true) {
  const N = s * s, base = new Uint8Array(N), z0 = new Float64Array(N), r = rng(seed * 104729 + 7), shape = island ? noise(s, seed + 101, { octaves: 4, scale: 2.2 }) : null;
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const i = y * s + x, edge = x === 0 || y === 0 || x === s - 1 || y === s - 1;
    const v = island ? 1 - Math.hypot(x - (s - 1) / 2, y - (s - 1) / 2) / (0.43 * s) + (shape[i] - 0.5) * 0.55 : 1;
    base[i] = edge || v <= 0 ? 1 : 0; z0[i] = base[i] ? 0 : r();
  }
  return { base, z0 };
}
const RIVER_FLAGS = ['seed', 'size', 'years', 'uplift', 'k-soft', 'k-hard', 'hard', 'hard-text', 'hard-draw', 'island', 'out', 'film', 'seconds', 'look', 'dt', 'm', 'n', 'tol'];
// checks the rivers flags: returns the options, or { error } in one line
export function riverOptions(o) {
  if (o._ && o._.length) return { error: `"${o._[0]}" is not a flag; flags look like --years 2e6` };
  for (const k of Object.keys(o)) if (k !== '_' && !RIVER_FLAGS.includes(k)) return { error: `unknown flag --${k} for rivers; the flags are --${RIVER_FLAGS.join(' --')}` };
  const D = RIVER_DEFAULTS, out = {}, film = o.film !== undefined;
  const nums = [['seed', 1, 0, 2 ** 31, true], ['size', film ? 128 : 256, 16, 1024, true], ['years', D.years, 1000, 1e9], ['uplift', D.uplift, 1e-7, 0.1], ['k-soft', D.kSoft, 1e-10, 1], ['k-hard', D.kHard, 1e-10, 1], ['dt', D.dt, 1, 1e7], ['m', D.m, 0.1, 1.5], ['n', D.n, 0.5, 3], ['tol', D.tol, 1e-5, 0.5], ['seconds', 10, 1, 600]];
  for (const [k, d, lo, hi, int] of nums) {
    if (o[k] === undefined) { out[k] = d; continue }
    const v = Number(o[k]); if (!Number.isFinite(v) || v < lo || v > hi || (int && !Number.isInteger(v))) return { error: `--${k} must be ${int ? 'a whole number' : 'a number'} from ${lo} to ${hi}` };
    out[k] = v;
  }
  const hs = ['hard', 'hard-text', 'hard-draw'].filter(k => o[k] !== undefined);
  if (hs.length > 1) return { error: `give one of --hard, --hard-text or --hard-draw, not ${hs.map(k => '--' + k).join(' and ')}` };
  for (const k of ['hard', 'hard-text', 'hard-draw', 'out', 'film', 'look', 'island']) if (o[k] !== undefined && (o[k] === null || String(o[k]).trim() === '')) return { error: `--${k} needs a value` };
  if (o['hard-text'] !== undefined && !/^[A-Za-z0-9 -]{1,24}$/.test(o['hard-text'])) return { error: '--hard-text can use A to Z, 0 to 9, spaces and -, at most 24 characters' };
  if (o['hard-draw'] !== undefined) { const st = riverStrokes(o['hard-draw']); if (st.error) return { error: '--hard-draw: ' + st.error }; out.strokes = st.strokes }
  if (o.island !== undefined && !/^(yes|no)$/.test(o.island)) return { error: '--island must be yes or no' };
  if (o.look !== undefined && !/^(relief|map|ink)$/.test(o.look)) return { error: '--look must be relief, map or ink' };
  if (out.years / out.dt > 200000) return { error: `${out.years} years at --dt ${out.dt} is over 200000 steps: use a larger --dt` };
  return Object.assign(out, { hard: o.hard, text: o['hard-text'], island: o.island !== 'no', out: o.out, film: o.film, look: o.look || 'relief', draw: o['hard-draw'] });
}
function riverMask(op, s) {
  if (op.hard) { const f = path.resolve(op.hard); if (!fs.existsSync(f)) throw Object.assign(new Error(`--hard: ${op.hard} is not there`), { plain: true }); return { mask: pngMask(fs.readFileSync(f), s), what: 'mask ' + path.basename(f) } }
  if (op.text) return { mask: textMask(op.text, s), what: `the word ${op.text.toUpperCase()}` };
  const mask = new Uint8Array(s * s); if (op.strokes) for (const st of op.strokes) riverStroke(mask, s, st, Math.max(2, s / 36));
  return { mask, what: op.strokes ? `a drawing of ${op.strokes.length} stroke${op.strokes.length > 1 ? 's' : ''}` : 'none' };
}
const fmtYears = y => y >= 1e6 ? `${+(y / 1e6).toFixed(2)} million years` : `${Math.round(y).toLocaleString('en-US')} years`;
function riverParams(op, land, mask) {
  return { s: op.size, dx: RIVER_DEFAULTS.dx, z0: land.z0, base: land.base, hard: mask, uplift: op.uplift, kSoft: op['k-soft'], kHard: op['k-hard'], m: op.m, n: op.n, years: op.years, dt: op.dt, tol: op.tol, rain: 1 };
}
const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
// film.html: snapshots made here, draw(t) only blends two of them; the model ships in the page for live changes
function riverFilm(op, land, mask, what) {
  const S = 64, P = riverParams(op, land, mask);
  P.dt = Math.max(op.dt, op.years / 400); // 400 implicit steps at most, so the page can re-run the model quickly
  const t0 = Date.now(), r = riverCollect(P, S), ms = Date.now() - t0;
  const D = { s: op.size, dx: P.dx, years: op.years, dt: P.dt, m: op.m, n: op.n, tol: op.tol, seconds: op.seconds, S, top: r.top, steady: r.steady, brush: Math.max(2, op.size / 36),
    live: { look: op.look, sun: 315, shade: 2, counter: true, uplift: op.uplift, k_soft: op['k-soft'], k_hard: op['k-hard'], rain: 1, hard_draw: '' },
    z: b64(r.Z), la: b64(r.LA), z0: b64(land.z0), base: b64(land.base), hard: b64(mask), what, sha: LANDLAB_SHA };
  const fns = [riverFill, riverD8, riverStack, riverArea, riverErode, riverRun, riverCollect, riverStrokes, riverStroke, riverPicture].map(f => f.toString()).join('\n');
  return { ms, r, html: `<!doctype html><html><head><meta charset="utf-8"><title>rivers: ${what}</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#101418}canvas{display:block;width:100vw;height:100vh}</style></head><body><canvas id="c"></canvas>
<!-- terrain.mjs rivers: ${fmtYears(op.years)} of uplift and river incision in ${op.seconds} s. Stream power (FastscapeEroder), D8 routing and Lithology ported from landlab/landlab (MIT), commit ${LANDLAB_SHA}. The run as made is precomputed (${S} snapshots) and draw(t) blends two of them; the same model ships below so film.set() can re-run it for a live change. -->
<script>
(function () {
${fns}
const D = ${JSON.stringify(D)};
const bytes = t => { const b = atob(t), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u };
const s = D.s, N = s * s, S = D.S, z0 = new Float64Array(bytes(D.z0).buffer), base = bytes(D.base), H0 = bytes(D.hard);
let Z = new Uint16Array(bytes(D.z).buffer), LA = bytes(D.la), TOP = D.top, HARD = H0, STEADY = D.steady;
const MADE_Z = Z, MADE_LA = LA, V = Object.assign({}, D.live), MODEL = ['uplift', 'k_soft', 'k_hard', 'rain', 'hard_draw'], key = () => JSON.stringify(MODEL.map(k => V[k])), MADE = key();
const params = [
  { name: 'look', label: 'Look', type: 'choice', options: ['relief', 'map', 'ink'], value: V.look, live: true },
  { name: 'sun', label: 'Sun direction, degrees (0 = from the top)', type: 'number', min: 0, max: 360, step: 5, value: V.sun, live: true },
  { name: 'shade', label: 'Shading strength (relief exaggeration)', type: 'number', min: 0.5, max: 6, step: 0.1, value: V.shade, live: true },
  { name: 'counter', label: 'Show the years', type: 'bool', value: V.counter, live: true },
  { name: 'uplift', label: 'Uplift, m a year', type: 'number', min: 0.0001, max: 0.01, step: 0.0001, value: V.uplift, live: true },
  { name: 'k_soft', label: 'Soft rock erodibility K', type: 'number', min: 1e-6, max: 5e-4, step: 1e-6, value: V.k_soft, live: true },
  { name: 'k_hard', label: 'Hard rock erodibility K', type: 'number', min: 1e-7, max: 5e-4, step: 1e-7, value: V.k_hard, live: true },
  { name: 'rain', label: 'Rain (water per area, times)', type: 'number', min: 0.25, max: 4, step: 0.05, value: V.rain, live: true },
  { name: 'hard_draw', label: 'More hard rock: x,y x,y (0 to 1), ; between strokes, or drag on the picture', type: 'text', value: V.hard_draw, live: true },
  { name: 'years', label: 'Model years over the clip (set when made)', type: 'number', min: 1000, max: 1e9, step: 1000, value: D.years, live: false },
];
function rerun() {
  const hard = Uint8Array.from(H0);
  if (V.hard_draw.trim()) { const st = riverStrokes(V.hard_draw); if (st.error) throw Error(st.error); for (const p of st.strokes) riverStroke(hard, s, p, D.brush) }
  const r = riverCollect({ s, dx: D.dx, z0, base, hard, uplift: V.uplift, kSoft: V.k_soft, kHard: V.k_hard, m: D.m, n: D.n, years: D.years, dt: D.dt, tol: D.tol, rain: V.rain }, S);
  Z = r.Z; LA = r.LA; TOP = r.top; HARD = hard; STEADY = r.steady;
}
const cv = document.getElementById('c'), g = cv.getContext('2d'), off = document.createElement('canvas'), og = off.getContext('2d');
const zt = new Float64Array(N), lt = new Float64Array(N); let now = 0;
const BG = { relief: '#24465f', map: '#a8c8d8', ink: '#e4dfd2' }, FG = { relief: 'rgba(255,255,255,0.85)', map: '#2a4a66', ink: '#1e1a16' };
function paint(t) {
  const W = cv.width = Math.max(2, innerWidth), Hh = cv.height = Math.max(2, innerHeight);
  // model time eases in (snapshots are spaced the same way): the rise and first cuts get the screen time
  const c = Math.min(1, Math.max(0, t / (D.seconds * 0.9))), f = c * c, p = c * (S - 1), k = Math.min(S - 2, Math.floor(p)), u = p - k;
  for (let i = 0; i < N; i++) { zt[i] = (Z[k * N + i] * (1 - u) + Z[(k + 1) * N + i] * u) / 65535 * TOP; lt[i] = LA[k * N + i] * (1 - u) + LA[(k + 1) * N + i] * u }
  const pic = riverPicture(zt, lt, s, D.dx, { look: V.look, sun: V.sun, ex: V.shade, scale: Math.max(2, Math.min(6, Math.round(768 / s))), base, hard: HARD, top: TOP });
  off.width = off.height = pic.R; og.putImageData(new ImageData(pic.px, pic.R, pic.R), 0, 0);
  g.fillStyle = BG[V.look]; g.fillRect(0, 0, W, Hh);
  const side = Math.min(W, Hh) * 0.94, x0 = (W - side) / 2, y0 = (Hh - side) / 2; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(off, x0, y0, side, side);
  if (V.counter) { const fs = Math.max(10, Math.round(Hh * 0.032)); g.font = fs + 'px Helvetica, Arial, sans-serif'; g.fillStyle = FG[V.look]; g.textBaseline = 'bottom'; g.textAlign = 'left';
    const y = f * D.years; g.fillText(y >= 1e6 ? (y / 1e6).toFixed(2) + ' million years' : y >= 1000 ? Math.round(y / 1000) + ' thousand years' : Math.round(y) + ' years', Math.max(x0, W * 0.03) + fs * 0.6, Hh - fs * 0.8) }
}
// drag on the picture to draw more hard rock; the model re-runs when the stroke ends
let stroke = null;
const at = e => { const W = cv.width, Hh = cv.height, side = Math.min(W, Hh) * 0.94, x0 = (W - side) / 2, y0 = (Hh - side) / 2, r = cv.getBoundingClientRect(), x = ((e.clientX - r.left) * W / r.width - x0) / side, y = ((e.clientY - r.top) * Hh / r.height - y0) / side; return x >= 0 && y >= 0 && x <= 1 && y <= 1 ? x.toFixed(3) + ',' + y.toFixed(3) : null };
cv.addEventListener('pointerdown', e => { const q = at(e); if (q) stroke = [q] });
cv.addEventListener('pointermove', e => { if (!stroke) return; const q = at(e); if (q && q !== stroke[stroke.length - 1]) stroke.push(q) });
cv.addEventListener('pointerup', () => { if (!stroke) return; const add = stroke.join(' '); stroke = null; window.film.set({ hard_draw: (V.hard_draw.trim() ? V.hard_draw + '; ' : '') + add }) });
addEventListener('resize', () => paint(now));
window.film = { seconds: D.seconds, ready: Promise.resolve(), params, error: null,
  draw(t) { now = t; paint(t) },
  set(p) {
    const old = Object.assign({}, V);
    for (const k of Object.keys(p || {})) {
      const d = params.find(q => q.name === k); if (!d) { window.film.error = 'no setting called ' + k; return false } if (!d.live) { window.film.error = k + ' is set when the page is made'; return false }
      const v = d.type === 'number' ? +p[k] : d.type === 'bool' ? !!p[k] : String(p[k]);
      if (d.type === 'number' && !(v >= d.min && v <= d.max)) { Object.assign(V, old); window.film.error = k + ' must be from ' + d.min + ' to ' + d.max; return false }
      if (d.type === 'choice' && !d.options.includes(v)) { Object.assign(V, old); window.film.error = k + ' must be one of ' + d.options.join(', '); return false }
      V[k] = v;
    }
    if (key() !== JSON.stringify(MODEL.map(k => old[k]))) {
      try { if (key() === MADE) { Z = MADE_Z; LA = MADE_LA; TOP = D.top; HARD = H0; STEADY = D.steady } else rerun() }
      catch (e) { Object.assign(V, old); window.film.error = e.message; paint(now); return false }
    }
    for (const d of params) if (d.name in V) d.value = V[d.name];
    window.film.error = null; paint(now); return true;
  },
  get steady() { return STEADY } };
paint(0);
})();
</script></body></html>
` };
}

// ---------- self-check ----------
function selfTest() {
  const out = [], T = (t, ok) => out.push([t, !!ok]);
  const w = 7, h = 5, rgba = Array.from({ length: w * h * 4 }, (_, i) => (i * 37 + 11) % 256);
  const back = decodePng(encodePng(w, h, rgba, { channels: 4, filters: [0, 1, 2, 3, 4] }));
  T('PNG round trip, RGBA with all five row filters', back.width === w && back.channels === 4 && Array.from(back.data).every((v, i) => v === rgba[i]));
  const g16 = Array.from({ length: 9 * 4 }, (_, i) => (i * 4099) % 65536), b16 = decodePng(encodePng16(9, 4, g16));
  T('PNG round trip, 16-bit grey', b16.depth === 16 && Array.from(b16.data).every((v, i) => v === g16[i]));
  const a = noise(48, 5), b = noise(48, 5), c = noise(48, 6);
  T('noise is the same for the same seed and differs for another', a.every((v, i) => v === b[i]) && a.some((v, i) => v !== c[i]));
  const base = noise(64, 3), worn = erode(Float64Array.from(base), 64, 3000, 3);
  T('erosion lowers the steepest slope', maxStep(worn, 64) < maxStep(base, 64));
  T('Terrarium decode of known pixels (128,0,0 is 0 m; 127,206,0 is -50 m; 132,210,128 is 1234.5 m)', terrarium(128, 0, 0) === 0 && terrarium(127, 206, 0) === -50 && terrarium(132, 210, 128) === 1234.5);
  T('coordinates: good ones read, bad ones refused', !parsePoint('46.5,7.9').error && parsePoint('95,1').error && parsePoint('paris').error);
  // rivers
  { const s = 12, N = s * s, dx = 10, z = new Float64Array(N), base = new Uint8Array(N), rcv = new Int32Array(N), len = new Float64Array(N), st = new Int32Array(N), A = new Float64Array(N);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) z[y * s + x] = x + y; base[0] = 1;
    riverD8(z, s, base, dx, rcv, len); const t = riverStack(rcv, N, st, new Int32Array(N + 1), new Int32Array(N), new Int32Array(N)); riverArea(st, t, rcv, dx * dx, A);
    let grows = true; for (let i = 0; i < N; i++) if (rcv[i] !== i && !(A[rcv[i]] > A[i])) grows = false;
    T('rivers: on a tilted plane drainage area grows downstream and the outlet drains the whole grid', t === N && grows && A[0] === N * dx * dx); }
  const land = riverLand(24, 2), D = RIVER_DEFAULTS, P = (o = {}) => Object.assign({ s: 24, dx: D.dx, z0: land.z0, base: land.base, hard: new Uint8Array(576), uplift: D.uplift, kSoft: D.kSoft, kHard: D.kHard, m: D.m, n: D.n, years: 2e5, dt: D.dt, tol: D.tol }, o);
  const big = [riverRun(P({ years: 2e6, dt: 2e5, kSoft: 1e-3 })), riverRun(P({ years: 2e6, dt: 2e5, kSoft: 1e-3, n: 2 }))];
  T('rivers: huge steps (n = 1 and n = 2) give no NaN and no height below sea level', big.every(r => r.z.every(v => Number.isFinite(v) && v >= 0)) && big.every(r => r.z.some(v => v > 0)));
  const blk = riverLand(24, 2, false), st = riverRun(P({ z0: blk.z0, base: blk.base, years: 3e6, dt: 5000 }));
  T(`rivers: under steady uplift with one K the mean height converges (steady at ${st.steady} years)`, st.steady !== null && st.rate < D.tol * D.uplift);
  const b32 = riverLand(32, 4, false), hard = new Uint8Array(1024); for (let y = 0; y < 32; y++) for (let x = 12; x < 20; x++) hard[y * 32 + x] = 1;
  const hr = riverRun({ s: 32, dx: D.dx, z0: b32.z0, base: b32.base, hard, uplift: D.uplift, kSoft: D.kSoft, kHard: D.kHard, m: D.m, n: D.n, years: 4e7, dt: 4e4, tol: D.tol });
  let hi = 0, hn = 0, lo = 0, ln = 0; for (let i = 0; i < 1024; i++) if (!b32.base[i]) { if (hard[i]) { hi += hr.z[i]; hn++ } else { lo += hr.z[i]; ln++ } }
  T(`rivers: at steady state hard rock stands higher than soft (${Math.round(hi / hn)} m against ${Math.round(lo / ln)} m)`, hr.steady !== null && hi / hn > 1.5 * (lo / ln));
  const r1 = riverRun(P()), r2 = riverRun(P()), l3 = riverLand(24, 3), r3 = riverRun(P({ z0: l3.z0, base: l3.base }));
  T('rivers: the same seed gives the same land, another seed another', r1.z.every((v, i) => v === r2.z[i]) && r1.z.some((v, i) => v !== r3.z[i]));
  const bads = [{ _: [], bogus: '1' }, { _: [], size: 'abc' }, { _: [], 'hard-text': 'é!' }, { _: [], island: 'maybe' }, { _: [], 'hard-draw': '2,3' }, { _: [], hard: 'a.png', 'hard-text': 'AB' }, { _: ['stray'] }].map(riverOptions);
  T('rivers: bad flags are refused in one line, good ones read', bads.every(b => b.error && !/\n/.test(b.error)) && !riverOptions({ _: [] }).error && riverOptions({ _: [], 'hard-draw': '0.1,0.5 0.9,0.5' }).strokes.length === 1);
  T('rivers: --hard-text draws the word as hard rock', (m => m.some(v => v) && !m[0])(textMask('ODYSSEUS', 128)));
  return out;
}

// ---------- command line ----------
const fail = (msg, code = 1) => { console.error(String(msg).replace(/\.\s*$/, '')); process.exit(code) };
function flags(args) {
  const o = { _: [] };
  for (let i = 0; i < args.length; i++) { if (args[i].startsWith('--')) { o[args[i].slice(2)] = args[i + 1]; i++ } else o._.push(args[i]) }
  return o;
}
const num = (o, k, d, lo, hi, int) => {
  if (o[k] === undefined) return d;
  const v = Number(o[k]); if (!Number.isFinite(v) || v < lo || v > hi || (int && !Number.isInteger(v))) fail(`--${k} must be ${int ? 'a whole number' : 'a number'} from ${lo} to ${hi}`);
  return v;
};
const USE = 'use: node scripts/terrain.mjs real <lat>,<lon> [--km 10] [--zoom 12] [--out <folder>] | gen [--seed 1] [--size 512] [--erode 40000] [--out <folder>] | mesh <folder> [--step 4] [--height 1] | rivers [--seed 1] [--size 256] [--years 2e6] [--hard-text WORD] [--film <folder>] | test';

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const [cmd, ...rest] = process.argv.slice(2), o = flags(rest);
  try {
    if (cmd === 'real') {
      const pt = parsePoint(o._[0]); if (pt.error) fail(pt.error);
      const km = num(o, 'km', 10, 0.1, 500), zoom = num(o, 'zoom', 12, 1, 15, true), { size, count } = tileCount(pt.lat, pt.lon, km, zoom);
      if (size > 8192) fail(`that would be ${size} pixels across: use a smaller --km or a lower --zoom`, 2);
      if (count > 100) fail(`that needs ${count} map tiles: use a smaller --km or a lower --zoom (100 at most)`, 2);
      const out = path.resolve(o.out || 'terrain-real'), land = await realLand(pt.lat, pt.lon, km, zoom);
      const j = writeHeightmap(out, land.heights, land.size, { lat: pt.lat, lon: pt.lon, km, zoom, metresPerPixel: land.mpp, source: process.env.ODYSSEUS_TERRAIN_TILES ? 'Terrarium tiles from ' + process.env.ODYSSEUS_TERRAIN_TILES : TILE_URL, licence: LICENCE });
      console.log(`real land ${pt.lat},${pt.lon}: ${j.size}x${j.size} px, ${j.metresPerPixel} m a pixel, ${j.minM} to ${j.maxM} m, from ${land.tiles} tiles -> ${path.join(out, 'height.png')}`);
    } else if (cmd === 'gen') {
      const seed = num(o, 'seed', 1, 0, 2 ** 31, true), size = num(o, 'size', 512, 16, 4096, true), drops = num(o, 'erode', 40000, 0, 5e6, true);
      const h = noise(size, seed); if (drops > 0) erode(h, size, drops, seed);
      for (let i = 0; i < h.length; i++) h[i] *= GEN_TOP;
      const out = path.resolve(o.out || `terrain-gen-${seed}`), j = writeHeightmap(out, h, size, { seed, km: Math.round(size * GEN_MPP / 10) / 100, metresPerPixel: GEN_MPP, source: `generated, seed ${seed}`, erosion: drops, licence: 'made by terrain.mjs, yours to use' });
      console.log(`invented land, seed ${seed}${drops ? `, ${drops} raindrops` : ', no erosion'}: ${size}x${size} px, ${j.minM} to ${j.maxM} m -> ${path.join(out, 'height.png')}`);
    } else if (cmd === 'mesh') {
      if (!o._[0]) fail('name the folder with height.png and height.json: node scripts/terrain.mjs mesh <folder>');
      const dir = path.resolve(o._[0]), step = num(o, 'step', 4, 1, 512, true), exag = num(o, 'height', 1, 0, 100), hm = readHeightmap(dir);
      const { text, n, width } = meshObj(hm, step, exag), f = path.join(dir, 'terrain.obj'); fs.writeFileSync(f, text);
      const relief = Math.round((hm.json.maxM - hm.json.minM) * exag * 100) / 100, w = Math.round(width);
      console.log(`wrote ${f}: ${n}x${n} points, ${w} m wide, ${relief} m of relief`);
      console.log(`Blender: File > Import > Wavefront (.obj) (Y up), or a ${w} m plane, subdivided, with a Displace modifier using height.png (Non-Color, Midlevel 0, Strength ${relief})`);
      console.log(`three.js: new PlaneGeometry(${w}, ${w}, 255, 255) rotated -90 degrees on X, a material with displacementMap = height.png and displacementScale = ${relief} (browsers read the PNG at 8 bits; load terrain.obj with OBJLoader for full detail)`);
    } else if (cmd === 'rivers') {
      const op = riverOptions(o); if (op.error) fail(op.error);
      const s = op.size, land = riverLand(s, op.seed, op.island), { mask, what } = riverMask(op, s), shape = op.island ? 'island' : 'land block';
      if (op.film) {
        const dir = path.resolve(op.film), { html, ms, r } = riverFilm(op, land, mask, what), f = path.join(dir, 'film.html');
        fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, html);
        console.log(`wrote ${f}: ${s}x${s} ${shape}, ${fmtYears(op.years)} in ${r.steps} steps of ${Math.round(r.dt)} yr, ${op.seconds} s, hard rock ${what}; ${r.steady !== null ? 'steady state at ' + fmtYears(r.steady) : 'no steady state yet'}; the model re-runs in the page in about ${ms} ms (Node time)`);
        console.log(`render: node "${path.join(path.dirname(fileURLToPath(import.meta.url)), 'render.mjs')}" "${f}" "${path.join(dir, 'rivers.mp4')}" --fps 30 --shape 16:9`);
      } else {
        const t0 = Date.now(), r = riverRun(riverParams(op, land, mask)), out = path.resolve(op.out || `terrain-rivers-${op.seed}`), N = s * s, cell = RIVER_DEFAULTS.dx ** 2;
        const j = writeHeightmap(out, r.z, s, { seed: op.seed, km: Math.round(s * RIVER_DEFAULTS.dx / 10) / 100, metresPerPixel: RIVER_DEFAULTS.dx, source: `rivers, seed ${op.seed}`, licence: 'made by terrain.mjs, yours to use',
          rivers: { shape, years: op.years, steps: r.steps, dt: r.dt, uplift: op.uplift, kSoft: op['k-soft'], kHard: op['k-hard'], m: op.m, n: op.n, hard: what, steadyYear: r.steady, meanM: Math.round(r.mean * 100) / 100, ported: `landlab/landlab (MIT) commit ${LANDLAB_SHA}` } });
        const la = new Uint8Array(N), lnN = Math.log(N); for (let i = 0; i < N; i++) la[i] = land.base[i] ? 0 : Math.max(0, Math.min(255, Math.round(255 * Math.log(r.A[i] / cell) / lnN)));
        fs.writeFileSync(path.join(out, 'rivers.png'), encodePng(s, s, la));
        fs.writeFileSync(path.join(out, 'rock.png'), encodePng(s, s, Array.from(mask, v => v ? 0 : 255)));
        const pic = riverPicture(r.z, la, s, RIVER_DEFAULTS.dx, { look: op.look, sun: 315, ex: 2, scale: Math.max(1, Math.min(4, Math.round(1024 / s))), base: land.base, hard: mask, top: j.maxM }), rgb = new Uint8Array(pic.R * pic.R * 3);
        for (let i = 0; i < pic.R * pic.R; i++) { rgb[i * 3] = pic.px[i * 4]; rgb[i * 3 + 1] = pic.px[i * 4 + 1]; rgb[i * 3 + 2] = pic.px[i * 4 + 2] }
        fs.writeFileSync(path.join(out, 'relief.png'), encodePng(pic.R, pic.R, rgb, { channels: 3 }));
        const sec = ((Date.now() - t0) / 1000).toFixed(1);
        console.log(`rivers, seed ${op.seed}, ${shape}: ${s}x${s} px, ${fmtYears(op.years)} in ${r.steps} steps (${sec} s), hard rock ${what}, ${j.minM} to ${j.maxM} m -> ${path.join(out, 'height.png')}`);
        console.log(r.steady !== null ? `steady state at ${fmtYears(r.steady)}: uplift balanced by erosion (mean height changing by under ${op.tol * 100}% of the uplift rate)` : `no steady state yet: the mean height still changes by ${(r.rate / op.uplift * 100).toFixed(1)}% of the uplift rate; try more --years`);
        console.log(`also rivers.png (drainage area, log), rock.png (hard rock dark) and relief.png (${op.look}); a mesh: node scripts/terrain.mjs mesh "${out}"`);
      }
    } else if (cmd === 'test') {
      const r = selfTest(); for (const [t, ok] of r) console.log((ok ? 'ok   ' : 'FAIL ') + t);
      const n = r.filter(x => !x[1]).length; console.log(n ? `${n} failed` : 'all passed'); process.exit(n ? 1 : 0);
    } else fail(USE);
  } catch (e) {
    if (e && e.net) fail(`${e.message}. Check the internet connection and try again, or point ODYSSEUS_TERRAIN_TILES at a folder of tiles`, 2);
    if (e && e.plain) fail(e.message, e.code || 1);
    throw e;
  }
}
