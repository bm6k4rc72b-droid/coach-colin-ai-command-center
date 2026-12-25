#!/usr/bin/env node
// Planet surface textures as flat PNG maps (equirectangular, 2:1) to wrap on a sphere in Blender or three.js. Pure JS,
// no AI, no credits, no network. (planet.mjs films a whole planet; this only paints the map.) Ideas only, written fresh.
//   node scripts/planettex.mjs gas --seed 7 --out jupiter.png [--size 2048x1024] [--palette jupiter|saturn|neptune|custom.json] [--storms 4]
//        a gas giant: latitude bands, turbulence warped along the bands, oval storms that swirl. Wraps with no seam left to right.
//        custom.json: { "bands": ["#hex", ...], "storm": "#hex" } (2 to 12 band colours).
//   node scripts/planettex.mjs rocky --seed 3 --out mars.png [--size 2048x1024]    dusty highlands, dark plains, craters
//   node scripts/planettex.mjs ice --seed 5 --out europa.png [--size 2048x1024]     pale ice with long brown cracks
//   node scripts/planettex.mjs test        self-test, no network
// Same seed, same map. In Blender: Image Texture on a UV Sphere (its default UVs are equirectangular).
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

class Use extends Error {}
export const PALETTES = {
  jupiter: { bands: ['#e8d9c0', '#c9a27e', '#f2e6d2', '#a8764f', '#ddc4a0', '#8a5a3c', '#efe2cc', '#b8906a'], storm: '#b5462e' },
  saturn: { bands: ['#f0e2b6', '#d8c08a', '#e9d6a4', '#c4a870', '#f5ead0', '#bfa678'], storm: '#f7f1de' },
  neptune: { bands: ['#3f6fd8', '#2f56b8', '#5a8be8', '#2a4aa0', '#4c7fe0', '#6c9cf0'], storm: '#1a2a6a' },
};

// ---------- PNG (RGB, 8 bit) ----------
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
export const crc32 = buf => { let c = -1; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (type, data) => { const t = Buffer.from(type, 'latin1'), len = Buffer.alloc(4), crc = Buffer.alloc(4); len.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(Buffer.concat([t, data]))); return Buffer.concat([len, t, data, crc]); };
export function encodePng(w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; rgb.copy ? rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3) : raw.set(rgb.subarray(y * w * 3, (y + 1) * w * 3), y * (w * 3 + 1) + 1); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}

// ---------- noise ----------
export function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function makeNoise(seed) {
  const perm = new Uint8Array(512), r = rng(seed * 2654435761), p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const G = [[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1], [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]];
  const f = t => t * t * t * (t * (t * 6 - 15) + 10), lerp = (a, b, t) => a + (b - a) * t;
  const g = (h, x, y, z) => { const v = G[h % 12]; return v[0] * x + v[1] * y + v[2] * z; };
  const n3 = (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z; const xi = X & 255, yi = Y & 255, zi = Z & 255;
    const u = f(x), v = f(y), w = f(z), A = perm[xi] + yi, B = perm[xi + 1] + yi;
    const AA = perm[A] + zi, AB = perm[A + 1] + zi, BA = perm[B] + zi, BB = perm[B + 1] + zi;
    return lerp(lerp(lerp(g(perm[AA], x, y, z), g(perm[BA], x - 1, y, z), u), lerp(g(perm[AB], x, y - 1, z), g(perm[BB], x - 1, y - 1, z), u), v),
      lerp(lerp(g(perm[AA + 1], x, y, z - 1), g(perm[BA + 1], x - 1, y, z - 1), u), lerp(g(perm[AB + 1], x, y - 1, z - 1), g(perm[BB + 1], x - 1, y - 1, z - 1), u), v), w);
  };
  const fbm = (x, y, z, oct = 5) => { let s = 0, a = 0.5, fr = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * n3(x * fr, y * fr, z * fr); n += a; a *= 0.5; fr *= 2.03; } return s / n; };
  return { n3, fbm };
}
const hex = h => { const m = String(h).replace('#', ''); if (!/^[0-9a-f]{6}$/i.test(m)) throw new Use(`"${h}" is not a colour: use #rrggbb`); return [0, 2, 4].map(i => parseInt(m.slice(i, i + 2), 16)); };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export function loadPalette(p = 'jupiter') {
  if (PALETTES[p]) return PALETTES[p];
  if (!fs.existsSync(p)) throw new Use(`no palette "${p}": use jupiter, saturn, neptune or a .json file with "bands" and "storm"`);
  let j; try { j = JSON.parse(fs.readFileSync(p, 'utf8')); } catch { throw new Use(`${path.basename(p)} is not valid JSON`); }
  if (!Array.isArray(j.bands) || j.bands.length < 2 || j.bands.length > 12) throw new Use(`${path.basename(p)} needs "bands": 2 to 12 colours`);
  j.bands.forEach(hex); hex(j.storm || '#ffffff'); return { bands: j.bands, storm: j.storm || '#ffffff' };
}

// ---------- painters: each returns an RGB Buffer; longitude sampled on the sphere so the wrap is seamless ----------
export function paint(kind, { w = 2048, h = 1024, seed = 1, palette = 'jupiter', storms = 4 } = {}) {
  const N = makeNoise(seed), r = rng(seed + 99), out = Buffer.alloc(w * h * 3);
  const pal = kind === 'gas' ? loadPalette(palette) : null, bands = pal ? pal.bands.map(hex) : null;
  const widths = pal ? Array.from({ length: 22 }, () => 0.5 + r()) : null, wsum = widths?.reduce((a, b) => a + b, 0);
  const bandCol = pal ? Array.from({ length: 22 }, (_, i) => bands[(i * 3 + Math.floor(r() * bands.length)) % bands.length]) : null;
  const stormList = kind === 'gas' ? Array.from({ length: storms }, (_, i) => ({ lon: r() * 2 * Math.PI, lat: (r() - 0.5) * 1.6, rx: 0.12 + r() * (i ? 0.12 : 0.25), ry: 0, spin: (r() < 0.5 ? -1 : 1) * (3 + r() * 3) })).map(s => ({ ...s, ry: s.rx * (0.45 + r() * 0.15) })) : [];
  const stormCol = pal ? hex(pal.storm) : null;
  const craters = kind === 'rocky' ? Array.from({ length: 140 }, () => ({ x: r() * 2 - 1, y: r() * 2 - 1, z: r() * 2 - 1, s: 0.005 + r() ** 3 * 0.08 })).map(c => { const l = Math.hypot(c.x, c.y, c.z) || 1; return { x: c.x / l, y: c.y / l, z: c.z / l, s: c.s }; }) : [];
  const rk = kind === 'rocky' ? { low: hex('#5a2e1c'), mid: hex('#a8532f'), high: hex('#d9915e'), dust: hex('#e8b98a') } : null;
  const ik = kind === 'ice' ? { ice: hex('#eef3f6'), blue: hex('#bcd2e0'), crack: hex('#8a5a3c') } : null;
  for (let y = 0; y < h; y++) {
    const lat0 = (0.5 - (y + 0.5) / h) * Math.PI;
    for (let x = 0; x < w; x++) {
      let lon = (x + 0.5) / w * 2 * Math.PI, lat = lat0, col, tint = 0;
      if (kind === 'gas') {
        for (const s of stormList) { // swirl the sample point inside each oval
          let dl = lon - s.lon; dl -= Math.round(dl / (2 * Math.PI)) * 2 * Math.PI; const dx = dl * Math.cos(s.lat), dy = lat - s.lat, d = Math.hypot(dx / s.rx, dy / s.ry);
          if (d < 1.6) { const a = s.spin * (1 - Math.min(d, 1.6) / 1.6) ** 2, ca = Math.cos(a), sa = Math.sin(a), nx = dx * ca - dy * sa * s.rx / s.ry, ny = (dx * sa * s.ry / s.rx + dy * ca); lon = s.lon + nx / Math.cos(s.lat); lat = s.lat + ny; tint = Math.max(tint, 1 - smooth(0.55, 1.05, d)); }
        }
        const cl = Math.cos(lat), px = cl * Math.cos(lon), py = cl * Math.sin(lon), pz = Math.sin(lat);
        const warp = N.fbm(px * 2.2, py * 2.2, pz * 9, 5), fine = N.fbm(px * 7 + 11, py * 7, pz * 30, 4);
        let b = (pz + 1) / 2 + warp * 0.06 + fine * 0.012; b = (b - Math.floor(b)) * wsum;
        let i = 0, acc = 0; while (i < widths.length - 1 && acc + widths[i] < b) acc += widths[i++];
        const t = (b - acc) / widths[i], next = bandCol[(i + 1) % bandCol.length];
        col = mix(bandCol[i], next, smooth(0.7, 1, t));
        col = mix(col, [255, 245, 230], clamp(fine * 0.35, 0, 0.12)); col = mix(col, [40, 25, 15], clamp(-fine * 0.3, 0, 0.1));
        if (tint > 0) col = mix(col, stormCol, tint * clamp(0.7 + warp * 1.5 + fine * 0.6, 0.4, 0.9));
        col = mix(col, mix(col, [0, 0, 0], 0.35), smooth(0.75, 1, Math.abs(pz)) * 0.6); // darker poles
      } else {
        const cl = Math.cos(lat), px = cl * Math.cos(lon), py = cl * Math.sin(lon), pz = Math.sin(lat);
        if (kind === 'rocky') {
          let e = N.fbm(px * 2, py * 2, pz * 2, 6) * 0.5 + 0.5 + N.fbm(px * 9, py * 9, pz * 9, 4) * 0.08;
          for (const c of craters) { const d = Math.acos(clamp(px * c.x + py * c.y + pz * c.z, -1, 1)) / c.s; if (d < 1.3) e += d < 1 ? -0.12 * (1 - d * d) : 0.06 * (1.3 - d) / 0.3; }
          col = e < 0.45 ? mix(rk.low, rk.mid, smooth(0.3, 0.45, e)) : mix(rk.mid, rk.high, smooth(0.45, 0.7, e));
          col = mix(col, rk.dust, clamp(N.fbm(px * 4 + 5, py * 4, pz * 4, 3) * 0.8, 0, 0.35));
          col = mix(col, [245, 245, 250], smooth(0.965, 0.985, Math.abs(pz) + N.fbm(px * 6, py * 6, pz * 6, 3) * 0.02));
        } else {
          col = mix(ik.ice, ik.blue, clamp(N.fbm(px * 3, py * 3, pz * 3, 5) + 0.4));
          let c = 0; for (const k of [3, 6, 12]) c = Math.max(c, 1 - Math.abs(N.n3(px * k + k, py * k, pz * k)) * (25 + k * 3));
          col = mix(col, ik.crack, clamp(c, 0, 0.8) * (0.5 + 0.5 * clamp(N.fbm(px * 2 + 9, py * 2, pz * 2, 3) + 0.5)));
        }
      }
      const o = (y * w + x) * 3; out[o] = clamp(col[0], 0, 255); out[o + 1] = clamp(col[1], 0, 255); out[o + 2] = clamp(col[2], 0, 255);
    }
  }
  return out;
}

export function parseSize(s = '2048x1024') { const m = String(s).match(/^(\d+)x(\d+)$/); if (!m || +m[1] < 16 || +m[2] < 8 || +m[1] > 16384) throw new Use('--size is WIDTHxHEIGHT, e.g. 2048x1024 (keep it 2:1 for a sphere)'); return [+m[1], +m[2]]; }

function selfTest() {
  const fail = m => { console.log(`FAIL planettex: ${m}`); process.exit(1); };
  if (crc32(Buffer.from('IEND')) !== 0xae426082) fail('crc32');
  const png = encodePng(2, 1, Buffer.from([255, 0, 0, 0, 255, 0]));
  if (png.subarray(1, 4).toString() !== 'PNG' || !png.includes(Buffer.from('IDAT'))) fail('png header');
  const idat = png.indexOf(Buffer.from('IDAT')), len = png.readUInt32BE(idat - 4), raw = zlib.inflateSync(png.subarray(idat + 4, idat + 4 + len));
  if (raw.length !== 7 || raw[1] !== 255 || raw[5] !== 255) fail('png pixels');
  for (const k of ['gas', 'rocky', 'ice']) {
    const w = 128, h = 64, a = paint(k, { w, h, seed: 7 }), b = paint(k, { w, h, seed: 7 });
    if (!a.equals(b)) fail(`${k}: same seed must give the same map`);
    let seam = 0, inner = 0; for (let y = 0; y < h; y++) { const L = (y * w) * 3, Rr = (y * w + w - 1) * 3, M = (y * w + w / 2) * 3; seam += Math.abs(a[L] - a[Rr]); inner += Math.abs(a[M] - a[M + 3]); }
    if (seam > inner * 3 + h * 6) fail(`${k}: visible seam at the wrap (${seam} vs ${inner})`);
    if (new Set(Array.from({ length: 200 }, (_, i) => a[i * 37 % a.length])).size < 10) fail(`${k}: map is flat`);
  }
  const g = paint('gas', { w: 64, h: 64, seed: 3, storms: 0 }); let vert = 0, horiz = 0;
  for (let y = 1; y < 63; y++) for (let x = 1; x < 63; x++) { const o = (y * 64 + x) * 3; horiz += Math.abs(g[o] - g[o + 3]); vert += Math.abs(g[o] - g[o + 64 * 3]); }
  if (!(vert > horiz)) fail('gas bands should change more down the map than across it');
  if (paint('gas', { w: 32, h: 16, seed: 1 }).equals(paint('gas', { w: 32, h: 16, seed: 2 }))) fail('seed ignored');
  for (const bad of ['nope', 'x2']) try { bad === 'x2' ? parseSize(bad) : loadPalette(bad); fail(`accepted ${bad}`); } catch (e) { if (!(e instanceof Use)) throw e; }
  console.log('planettex self-test: ok');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), o = {}, pos = [];
  for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) o[a[i].slice(2)] = a[i + 1] === undefined || a[i + 1].startsWith('--') ? true : a[++i]; else pos.push(a[i]);
  if (pos[0] === 'test') { selfTest(); process.exit(0); }
  if (!['gas', 'rocky', 'ice'].includes(pos[0])) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter(l => /^\/\/ {2,}/.test(l)).map(l => l.slice(3)).join('\n')); process.exit(1); }
  try {
    const [w, h] = parseSize(o.size === true ? undefined : o.size), seed = o.seed ? +o.seed | 0 : 1, out = o.out && o.out !== true ? o.out : `${pos[0]}-${seed}.png`;
    const t0 = Date.now(), px = paint(pos[0], { w, h, seed, palette: o.palette === true ? 'jupiter' : o.palette || 'jupiter', storms: o.storms ? +o.storms | 0 : 4 });
    fs.writeFileSync(out, encodePng(w, h, px));
    console.log(`${pos[0]} planet, seed ${seed}, ${w}x${h}, ${((Date.now() - t0) / 1000).toFixed(1)} s.\nWrote ${path.resolve(out)} (equirectangular: wrap it on a UV sphere)`);
  } catch (e) { if (e instanceof Use) { console.error(e.message); process.exit(1); } throw e; }
}
