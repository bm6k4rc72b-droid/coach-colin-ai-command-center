#!/usr/bin/env node
// Real streets and buildings from OpenStreetMap: one Overpass query around a point, then a styled street-map poster plate
// (an SVG backdrop for a map shot) or a set of extruded building blocks (an OBJ for a Blender or three.js set).
//   node scripts/osm.mjs fetch <lat>,<lon> [--m 800] [--out <folder>]
//        one query to the Overpass API for roads, buildings (with height and building:levels), water, parks, grass, forest
//        and railways within --m metres (50 to 3000); writes <out>/osm.json (default folder: osm) with the credit line.
//        ODYSSEUS_OSM_FIXTURE=<file> reads that saved Overpass answer instead of the network (tests, offline work).
//   node scripts/osm.mjs plate <folder> [--look ink|paper|night|blueprint] [--size 1080x1920] [--png yes]
//        <folder>/plate.svg: water, parks, buildings, roads by class (motorway thickest, footway thinnest), railways dashed,
//        cropped to the frame so it is always filled. --png yes also writes plate.png through Chrome or Edge (browser.mjs).
//   node scripts/osm.mjs blocks <folder> [--default-levels 3]
//        <folder>/blocks.obj in metres, Y up (X east, -Z north): one prism per building (height tag, else levels x 3 m,
//        else --default-levels x 3 m), a flat ground and road ribbons.
//   node scripts/osm.mjs voxel <folder> [--size 2] [--look day|dusk|night|snow] [--trees yes] [--roofs yes] [--out voxels.json]
//        [--seed 1] [--default-levels 3]
//        a voxel city of --size metre cells: each cell has a ground class (ground, grass, park, forest, water, rail, path,
//        street, road) and each column runs of voxels bottom to top (walls and roofs by height tag, else levels x 3 m, else
//        the default give or take one floor by the seed; roof shapes only where roof:shape is tagged, else flat; voxel trees
//        on OSM tree nodes and on seeded spots in forests and parks). Written as run-length JSON: ground = [class, count, ...]
//        row by row from the north, cols = [i, j, runs, (z0, length, paint) x runs, ...]; colours from the look, variants
//        per building or tree from the seed.
//   node scripts/osm.mjs flyover <folder> --out <film folder> [--seconds 12] [--size 1920x1080] [--path orbit|line:lat,lon>lat,lon|x,y,z>x,y,z]
//        [--height 120] [--look day|dusk|night|snow] [--voxel 2] [--seed 1] [--trees yes] [--roofs yes]
//        <film folder>/film.html (window.film = { seconds, ready, draw(t), params, set() }) + voxels.js + CREDIT.txt: the voxel
//        city as instanced cubes in three.js (bundled copy, no network), the camera eased along the path (x,y,z: metres from the
//        centre, x east, y up, z south), a soft sun shadow map drawn once per look (deterministic), baked darkening at wall
//        feet and round buildings; prints the render.mjs command. Live params: look, camera height, orbit speed, free fly.
//   node scripts/osm.mjs test   self-check (no network)
// Map data © OpenStreetMap contributors, ODbL 1.0: the credit goes on screen or in the description of anything made with it.
// Errors are one line: exit 1 for a wrong command, 2 for a refused one (a radius too big for the shared server).
// Built from (ideas only, our own code): marceloprates/prettymaps (AGPL-3.0: ideas only, no code) for the poster plate made of
// layered map features in a chosen palette; jonwheatley/pixel-path for buildings standing along a route; nem0/lumixengine_maps
// (MIT) and jstrait/city-tour (MIT) for turning OSM footprints and streets into a 3D city; narmi924/likeness (MIT) and
// PhiloLabs/fable51-worlds (MIT) for real-place sets built from open map data; voxel look and flyover: ideas from
// stared/warsaw-vibe-voxel (MIT, commit 9104d330fd6c8724eb89ccf6ee6d32fa127b7433): per-column voxel runs, per-building
// colour variants by a stable hash, OSM roof:shape for pitched roofs, trees from OSM nodes, a shadow map redrawn only when
// the light changes.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { threePath, findThree, THREE_MISSING } from './three-path.mjs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

export const SOURCE = '© OpenStreetMap contributors, ODbL 1.0: credit this on screen or in the description';
export const CREDIT = '© OpenStreetMap contributors';
const OVERPASS = 'https://overpass-api.de/api/interpreter', MAX_M = 3000;
export class Use extends Error { constructor(m, code = 1) { super(m); this.code = code } }

export const PALETTES = {
  ink: { bg: '#f4efe4', water: '#c9d6d3', park: '#dfe3cf', building: '#2b2b2b', road: '#1a1a1a', rail: '#1a1a1a', text: '#1a1a1a', accent: '#c8402a', grid: '#e2dacb' },
  paper: { bg: '#efe2c8', water: '#a9c3c0', park: '#c9cf9e', building: '#b5543a', road: '#4a3b2a', rail: '#4a3b2a', text: '#4a3b2a', accent: '#b5543a', grid: '#e0d0ae' },
  night: { bg: '#0d1321', water: '#1b2a41', park: '#152a22', building: '#2a3550', road: '#f2c14e', rail: '#8a93a6', text: '#e8e4d8', accent: '#f2c14e', grid: '#18223a' },
  blueprint: { bg: '#1f4e8c', water: '#2a5d9e', park: '#245694', building: '#a9c4e8', road: '#ffffff', rail: '#dbe7f7', text: '#ffffff', accent: '#ffffff', grid: '#2b5a98' },
};
export const look = l => { const p = PALETTES[l || 'ink']; if (!p) throw new Use(`--look ${l} is not a look: ink, paper, night, blueprint`); return p };
// road classes, thickest first, with a real-world width in metres (drawn a little thinner than life)
export const ROADS = [['motorway', 20], ['trunk', 17], ['primary', 14], ['secondary', 11], ['tertiary', 9], ['residential', 6], ['service', 3.5], ['footway', 1.8]];
const ROAD_OF = { motorway: 'motorway', trunk: 'trunk', primary: 'primary', secondary: 'secondary', tertiary: 'tertiary', residential: 'residential', unclassified: 'residential', living_street: 'residential', road: 'residential', service: 'service', footway: 'footway', path: 'footway', cycleway: 'footway', pedestrian: 'footway', steps: 'footway', track: 'footway', bridleway: 'footway', corridor: 'footway' };
export const roadClass = h => ROAD_OF[String(h || '').replace(/_link$/, '')] || null;
const RAILS = /^(rail|light_rail|subway|tram|narrow_gauge|monorail|funicular)$/;

export function parseLatLon(s) {
  const m = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(String(s || '')), lat = m && +m[1], lon = m && +m[2];
  if (!m || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Use('give the centre as lat,lon, like 51.5074,-0.1278');
  return { lat, lon };
}
export const parseSize = s => { const m = /^(\d+)x(\d+)$/.exec(String(s)); if (!m || +m[1] < 16 || +m[2] < 16 || +m[1] > 8192 || +m[2] > 8192) throw new Use(`--size ${s} is not a size: width x height in pixels, like 1080x1920`); return [+m[1], +m[2]] };

export function buildQuery(lat, lon, m) {
  const a = `(around:${m},${lat},${lon})`, both = f => `way${f}${a};relation${f}${a};`;
  return `[out:json][timeout:60];(way["highway"]${a};${both('["building"]')}${both('["natural"="water"]')}${both('["waterway"="riverbank"]')}${both('["leisure"="park"]')}${both('["landuse"~"^(grass|forest)$"]')}way["railway"~"${RAILS.source}"]${a};way["natural"="coastline"]${a};node["natural"="tree"]${a};);out body;>;out skel qt;`;
}

// what a way or relation is: water, park, building, road (with its class) or rail
export function kind(t = {}) {
  if (t.natural === 'water' || t.waterway === 'riverbank') return ['water'];
  if (t.natural === 'coastline') return ['coast'];
  if (t.leisure === 'park' || t.landuse === 'grass' || t.landuse === 'forest') return ['park', t.landuse === 'forest' ? 'forest' : 'park'];
  if (t.building) return ['building'];
  if (t.highway && roadClass(t.highway)) return ['road', roadClass(t.highway)];
  if (t.railway && RAILS.test(t.railway)) return ['rail'];
  return [null];
}

// equirectangular around the centre, in metres: [east, south] (south so SVG y and OBJ z both point down the map)
export const project = (lat0, lon0) => { const k = Math.PI / 180 * 6371008.8, c = Math.cos(lat0 * Math.PI / 180); return (lat, lon) => [(lon - lon0) * k * c, -(lat - lat0) * k] };

// height in metres: the height tag (m or ft), else levels x 3, else the default levels x 3
export function heightOf(t = {}, defLevels = 3) {
  const h = /^\s*(\d+(?:\.\d+)?)\s*(m|ft|')?\s*$/.exec(String(t.height || '').replace(',', '.'));
  if (h && +h[1] > 0) return +(+h[1] * (h[2] === 'ft' || h[2] === "'" ? 0.3048 : 1)).toFixed(2);
  const l = parseFloat(t['building:levels']); if (l > 0) return l * 3;
  return defLevels * 3;
}

// joins way pieces (lists of node ids) into closed rings, as multipolygon members come
export function rings(pieces) {
  const left = pieces.filter(p => p.length > 1).map(p => [...p]), out = [];
  while (left.length) {
    let r = left.shift();
    for (let grew = true; grew && r[0] !== r[r.length - 1];) {
      grew = false;
      for (let i = 0; i < left.length; i++) {
        const p = left[i], end = r[r.length - 1];
        if (p[0] === end) r = r.concat(p.slice(1)); else if (p[p.length - 1] === end) r = r.concat([...p].reverse().slice(1));
        else if (p[p.length - 1] === r[0]) r = p.concat(r.slice(1)); else if (p[0] === r[0]) r = [...p].reverse().concat(r.slice(1)); else continue;
        left.splice(i, 1); grew = true; break;
      }
    }
    if (r.length > 3 && r[0] === r[r.length - 1]) out.push(r);
  }
  return out;
}

// the features of an Overpass answer, projected to metres: { water, park, building, road, rail } of { id, tags, sub, lines | rings }
export function features(data) {
  const els = data.elements || [], nodes = new Map(), ways = new Map();
  for (const e of els) if (e.type === 'node') nodes.set(e.id, e); else if (e.type === 'way') ways.set(e.id, e);
  let c = data.centre;
  if (!c) { const ns = [...nodes.values()]; if (!ns.length) throw new Use('osm.json has no map points: fetch again with a bigger --m'); const lo = k => Math.min(...ns.map(n => n[k])), hi = k => Math.max(...ns.map(n => n[k])); c = { lat: (lo('lat') + hi('lat')) / 2, lon: (lo('lon') + hi('lon')) / 2 } }
  const P = project(c.lat, c.lon), pts = ids => ids.map(i => nodes.get(i)).filter(Boolean).map(n => P(n.lat, n.lon));
  const out = { centre: c, radius: data.radius || 800, water: [], park: [], building: [], road: [], rail: [], coast: [] };
  for (const e of els) {
    if (e.type === 'node' || !e.tags) continue;
    const [k, sub] = kind(e.tags); if (!k) continue;
    if (e.type === 'way') {
      const closed = e.nodes.length > 3 && e.nodes[0] === e.nodes[e.nodes.length - 1], p = pts(e.nodes);
      if (k === 'road' || k === 'rail' || k === 'coast') { if (p.length > 1) out[k].push({ id: e.id, tags: e.tags, sub, line: p }) }
      else if (closed && p.length > 3) out[k].push({ id: e.id, tags: e.tags, sub, rings: [p], outer: 1 });
    } else if (e.type === 'relation' && k !== 'road' && k !== 'rail' && k !== 'coast') {
      const role = r => rings((e.members || []).filter(m => m.type === 'way' && (m.role || 'outer') === r && ways.has(m.ref)).map(m => ways.get(m.ref).nodes));
      const o = role('outer'), i = role('inner'); if (o.length) out[k].push({ id: e.id, tags: e.tags, sub, rings: [...o, ...i].map(pts), outer: o.length });
    }
  }
  return out;
}

// the sea, which OSM never maps as an area: coastline ways keep the land on their left, so the cells just to the right of
// each segment are sea; they flood out to the coastline itself (a wall of cells) and the grid edge. With no coastline
// there is no sea, so an inland area never turns blue. n x n cells of s metres from (x0, z0), x east and z south.
export function seaMask(lines, n, s, x0, z0) {
  const sea = new Uint8Array(n * n); if (!lines.length) return sea;
  const wall = new Uint8Array(n * n), near = new Float32Array(n * n).fill(Infinity), side = new Int8Array(n * n), hw = s, segs = [];
  for (const p of lines) for (let k = 0; k + 1 < p.length; k++) if (p[k][0] !== p[k + 1][0] || p[k][1] !== p[k + 1][1]) segs.push([p[k], p[k + 1]]);
  for (const [[ax, az], [bx, bz]] of segs) { // the wall: every cell within a cell of the line, with which side of it the centre is on
    const dx = bx - ax, dz = bz - az, LL = dx * dx + dz * dz;
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - hw - x0) / s)), i1 = Math.min(n - 1, Math.ceil((Math.max(ax, bx) + hw - x0) / s));
    const j0 = Math.max(0, Math.floor((Math.min(az, bz) - hw - z0) / s)), j1 = Math.min(n - 1, Math.ceil((Math.max(az, bz) + hw - z0) / s));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const cx = x0 + (i + 0.5) * s, cz = z0 + (j + 0.5) * s, t = Math.max(0, Math.min(1, ((cx - ax) * dx + (cz - az) * dz) / LL)), d = Math.hypot(cx - ax - t * dx, cz - az - t * dz), q = j * n + i;
      if (d > hw) continue; wall[q] = 1;
      if (d < near[q]) { near[q] = d; side[q] = (cx - ax) * dz - (cz - az) * dx < 0 ? 1 : -1 } // right of the way (x east, z south) = sea
    }
  }
  const stack = [];
  for (const [[ax, az], [bx, bz]] of segs) { // seeds: a cell and a half to the right of each segment's middle
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), mx = (ax + bx) / 2 + (-dz / L) * 1.5 * s, mz = (az + bz) / 2 + (dx / L) * 1.5 * s;
    const i = Math.floor((mx - x0) / s), j = Math.floor((mz - z0) / s); if (i >= 0 && j >= 0 && i < n && j < n && !wall[j * n + i]) stack.push(j * n + i);
  }
  while (stack.length) { const q = stack.pop(); if (sea[q] || wall[q]) continue; sea[q] = 1; const i = q % n; if (i > 0) stack.push(q - 1); if (i < n - 1) stack.push(q + 1); if (q >= n) stack.push(q - n); if (q < n * n - n) stack.push(q + n) }
  for (let q = 0; q < n * n; q++) if (wall[q] && side[q] > 0) sea[q] = 1;
  return sea;
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const r1 = v => Math.round(v * 10) / 10;

// the sea on the plate: the sea mask over the frame, row runs drawn as rectangles in one path
function seaPath(F, E, X, fill) {
  if (!F.coast.length) return '';
  const cs = Math.max(1, E / 300), n = Math.ceil(2 * E / cs), sea = seaMask(F.coast.map(c => c.line), n, cs, -E, -E); let d = '';
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { if (!sea[j * n + i]) continue; let k = i; while (k + 1 < n && sea[j * n + k + 1]) k++;
    const a = -E + i * cs, b = -E + (k + 1) * cs, z = -E + j * cs; d += 'M' + [[a, z], [b, z], [b, z + cs], [a, z + cs]].map(X).join('L') + 'Z'; i = k }
  return d ? `<path class="water sea" d="${d}" fill="${fill}"/>\n` : '';
}

// the poster plate: the frame is the largest rectangle of the asked aspect inside the fetched circle, so it is always filled
export function plateSvg(data, { look: l = 'ink', size = [1080, 1920] } = {}) {
  const C = look(l), [W, H] = size, F = features(data), half = F.radius * 0.98 * W / Math.hypot(W, H), s = (W / 2) / half;
  const X = ([e, so]) => `${r1(W / 2 + e * s)},${r1(H / 2 + so * s)}`, ring = r => 'M' + r.map(X).join('L') + 'Z', line = p => 'M' + p.map(X).join('L');
  const area = (cls, list, fill) => list.map(f => `<path class="${cls}" d="${f.rings.map(ring).join('')}" fill="${fill}" fill-rule="evenodd"/>`).join('\n');
  const roads = ROADS.slice().reverse().map(([cls, m]) => { const ws = F.road.filter(r => r.sub === cls); return ws.length ? `<path class="road ${cls}" d="${ws.map(r => line(r.line)).join('')}" fill="none" stroke="${C.road}" stroke-width="${r1(Math.max(0.6, m * s * 0.7))}" stroke-linecap="round" stroke-linejoin="round"/>` : '' }).filter(Boolean).join('\n');
  const rw = r1(Math.max(1, 2.5 * s * 0.7)), rail = F.rail.length ? `<path class="rail" d="${F.rail.map(r => line(r.line)).join('')}" fill="none" stroke="${C.rail}" stroke-width="${rw}" stroke-dasharray="${r1(rw * 4)} ${r1(rw * 3)}"/>` : '';
  const fs_ = Math.max(10, Math.round(Math.min(W, H) * 0.018));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<!-- Map data ${esc(SOURCE)}. Centre ${F.centre.lat},${F.centre.lon}, radius ${F.radius} m, look ${l}. Made by osm.mjs. -->
<rect width="${W}" height="${H}" fill="${C.bg}"/>
${area('park', F.park.filter(p => p.sub !== 'forest'), C.park)}
${area('park forest', F.park.filter(p => p.sub === 'forest'), C.park)}
${seaPath(F, half * Math.hypot(W, H) / W, X, C.water)}${area('water', F.water, C.water)}
${roads}
${rail}
${area('building', F.building, C.building)}
<text x="${W - fs_}" y="${H - fs_}" text-anchor="end" font-family="Helvetica, Arial, sans-serif" font-size="${fs_}" fill="${C.text}" opacity="0.75">${CREDIT}</text>
</svg>
`;
}

// the block set: OBJ in metres, Y up, X east, Z south (so -Z is north); faces wound so normals point out and up
export function blocksObj(data, { defaultLevels = 3 } = {}) {
  const F = features(data), R = F.radius, v = [], o = [`# OSM blocks, metres, Y up, X east, -Z north. Map data ${SOURCE}`];
  const n2 = x => +x.toFixed(2), add = (x, y, z) => (v.push(1), o.push(`v ${n2(x)} ${n2(y)} ${n2(z)}`), v.length);
  const cw = p => { let a = 0; for (let i = 0; i < p.length; i++) { const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % p.length]; a += x1 * z2 - x2 * z1 } return a > 0 ? [...p].reverse() : p }; // clockwise in (x, z) faces up
  const face = ids => o.push('f ' + ids.join(' '));
  o.push('o ground'); { const g = [[-R, -R], [R, -R], [R, R], [-R, R]]; face(cw(g).map(([x, z]) => add(x, 0, z))) }
  o.push('o roads');
  for (const r of F.road) {
    const m = (ROADS.find(([c]) => c === r.sub) || [0, 4])[1] / 2, p = r.line, side = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
      side.push([[p[i][0] - dz / L * m, p[i][1] + dx / L * m], [p[i][0] + dz / L * m, p[i][1] - dx / L * m]]);
    }
    for (let i = 0; i + 1 < side.length; i++) face(cw([side[i][0], side[i][1], side[i + 1][1], side[i + 1][0]]).map(([x, z]) => add(x, 0.05, z)));
  }
  let count = 0;
  for (const b of F.building) {
    const h = heightOf(b.tags, defaultLevels); o.push(`o building_${b.id}`); count++;
    for (const ring of b.rings.slice(0, b.outer)) {
      const p = cw(ring.slice(0, -1)), lo = p.map(([x, z]) => add(x, 0, z)), hi = p.map(([x, z]) => add(x, h, z));
      for (let i = 0; i < p.length; i++) { const j = (i + 1) % p.length; face([lo[i], lo[j], hi[j], hi[i]]) }
      face(hi);
    }
  }
  return { text: o.join('\n') + '\n', buildings: count, roads: F.road.length };
}

// ---- the voxel city: a grid of size x size metre cells, a ground class per cell and runs of voxels per column ----
// Each look is a light (sky, fog, sun azimuth from north clockwise / elevation / colour / strength, sky-and-ground light,
// the share of lit windows, the road glow) plus the class colours; walls, roofs and leaves have a few variants picked per
// building or tree from the seed, and the film page adds a small seeded shade to every voxel so no surface is flat.
const VOX_BASE = {
  ground: '#c9c1b1', grass: '#93b46a', park: '#86ae5f', forest: '#5a8440', water: '#4b84b0', rail: '#5f544c', path: '#cbbfa8',
  street: '#7a7b7e', road: '#56575b', trunk: '#6b4b33', base: '#6f5c4a', snow: '#f1f4f7', window: '#ffd49a', conifer: '#3b6540',
  walls: ['#d8ccb6', '#c8b598', '#e4d9c6', '#b8a487', '#d2c2a6', '#cfc8bd', '#c9a98c', '#e0cfae'],
  roofs: ['#9a4f3a', '#a85d44', '#8a463a', '#6f6a64', '#7f7a72'], flats: ['#8e8a84', '#9a958d', '#7e7b77', '#a39e94'],
  leaves: ['#4e8039', '#5a8d41', '#457538', '#629447'],
};
export const VOX_LOOKS = {
  day: { light: { sky: '#b4cfe6', fog: '#c9dbea', sun: [150, 42, '#fff3e0', 3.0], hemi: ['#dce9f6', '#8a7f6c', 0.85], windows: 0, glow: 0 } },
  dusk: { light: { sky: '#e6a07c', fog: '#d89a80', sun: [252, 10, '#ffb27a', 2.6], hemi: ['#8f92c0', '#5c4238', 1.0], windows: 0.14, glow: 0.35 } },
  night: { light: { sky: '#0d1426', fog: '#121b30', sun: [205, 38, '#8aa2d8', 0.5], hemi: ['#3a4a70', '#12141c', 0.7], windows: 0.3, glow: 0.9 } },
  snow: { light: { sky: '#d3dbe3', fog: '#dce3e9', sun: [165, 20, '#fff5e8', 1.8], hemi: ['#e9eff6', '#9ba2aa', 1.3], windows: 0.03, glow: 0 },
    ground: '#e6eaee', grass: '#eef2f5', park: '#ecf0f3', forest: '#e2e8ec', path: '#dde1e5', street: '#a6a9ad', road: '#83868a', water: '#3c5e77', rail: '#6d655f' },
};
export const voxLook = l => { if (!VOX_LOOKS[l]) throw new Use(`--look ${l} is not a voxel look: ${Object.keys(VOX_LOOKS).join(', ')}`); return { ...VOX_BASE, ...VOX_LOOKS[l] } };
export const VOX_CLASSES = ['none', 'ground', 'grass', 'park', 'forest', 'water', 'rail', 'path', 'street', 'road', 'wall', 'roof', 'trunk', 'leaf', 'snow'];
const NAMED = { white: '#f2f0ea', black: '#2a2a2a', grey: '#8c8c8c', gray: '#8c8c8c', silver: '#b8b8b8', red: '#a8463a', maroon: '#7a3a30', brown: '#7a5a40', tan: '#c8ad86', beige: '#ddd0b3', yellow: '#e0c66a', orange: '#d08a4a', pink: '#e0b0a8', blue: '#5a7aa8', green: '#6a8f5a', darkgray: '#5a5a5a', lightgrey: '#c8c8c8', lightgray: '#c8c8c8' };
const colourTag = v => { const s = String(v || '').trim().toLowerCase(); if (/^#[0-9a-f]{6}$/.test(s)) return s; if (/^#[0-9a-f]{3}$/.test(s)) return '#' + [...s.slice(1)].map(c => c + c).join(''); return NAMED[s] || null };
// a small seeded hash, the same in node and in the film page: 0 <= h < 1
export const vhash = (seed, a, b = 0, c = 0) => { let h = (seed * 374761393 + a * 668265263 + b * 2246822519 + c * 3266489917) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 16), 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967296 };
const ROOF_SHAPES = new Set(['gabled', 'hipped', 'half-hipped', 'pyramidal', 'skillion', 'dome', 'onion', 'conical', 'gambrel', 'mansard', 'round', 'saltbox']);
const num = v => { const m = /^\s*(\d+(?:\.\d+)?)/.exec(String(v || '').replace(',', '.')); return m ? +m[1] : NaN };

export function voxelize(data, { size = 2, look: l = 'day', trees = true, roofs = true, seed = 1, defaultLevels = 3 } = {}) {
  const s = +size, L = voxLook(l), F = features(data), R = F.radius, n = Math.ceil(2 * R / s), x0 = -n * s / 2, z0 = x0;
  const CI = Object.fromEntries(VOX_CLASSES.map((c, i) => [c, i])), g = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (Math.hypot(x0 + (i + 0.5) * s, z0 + (j + 0.5) * s) <= R) g[j * n + i] = CI.ground;
  const scan = (rs, f) => { // even-odd fill of rings (holes included) at cell centres
    let lo = Infinity, hi = -Infinity; for (const r of rs) for (const p of r) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]) }
    for (let j = Math.max(0, Math.ceil((lo - z0) / s - 0.5)), j1 = Math.min(n - 1, Math.floor((hi - z0) / s - 0.5)); j <= j1; j++) {
      const zc = z0 + (j + 0.5) * s, xs = [];
      for (const r of rs) for (let k = 0; k + 1 < r.length; k++) { const a = r[k], b = r[k + 1]; if ((a[1] <= zc) !== (b[1] <= zc)) xs.push(a[0] + (zc - a[1]) / (b[1] - a[1]) * (b[0] - a[0])) }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.ceil((xs[k] - x0) / s - 0.5)), i1 = Math.min(n - 1, Math.floor((xs[k + 1] - x0) / s - 0.5)); i <= i1; i++) f(i, j);
    }
  };
  const stroke = (p, hw, f) => { // every cell whose centre is within hw of the line
    for (let k = 0; k + 1 < p.length; k++) {
      const [ax, az] = p[k], [bx, bz] = p[k + 1], dx = bx - ax, dz = bz - az, LL = dx * dx + dz * dz || 1;
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - hw - x0) / s)), i1 = Math.min(n - 1, Math.ceil((Math.max(ax, bx) + hw - x0) / s));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - hw - z0) / s)), j1 = Math.min(n - 1, Math.ceil((Math.max(az, bz) + hw - z0) / s));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const cx = x0 + (i + 0.5) * s, cz = z0 + (j + 0.5) * s, t = Math.max(0, Math.min(1, ((cx - ax) * dx + (cz - az) * dz) / LL));
        if (Math.hypot(cx - ax - t * dx, cz - az - t * dz) <= hw) f(i, j);
      }
    }
  };
  const paint = cls => (i, j) => { if (g[j * n + i]) g[j * n + i] = CI[cls] };
  const green = t => t.landuse === 'forest' ? 'forest' : t.landuse === 'grass' ? 'grass' : 'park';
  for (const cls of ['park', 'grass', 'forest']) for (const p of F.park) if (green(p.tags) === cls) scan(p.rings, paint(cls));
  { const sea = seaMask(F.coast.map(c => c.line), n, s, x0, z0); for (let q = 0; q < n * n; q++) if (sea[q] && g[q]) g[q] = CI.water }
  for (const w of F.water) scan(w.rings, paint('water'));
  const hwOf = m => Math.max(m / 2, s * 0.71); // at least a connected line of cells
  for (const r of F.rail) stroke(r.line, hwOf(2.5), paint('rail'));
  const ROAD_VOX = { footway: 'path', service: 'street', residential: 'street' };
  for (const cls of ['path', 'street', 'road']) for (const r of F.road) if ((ROAD_VOX[r.sub] || 'road') === cls) stroke(r.line, hwOf((ROADS.find(([c]) => c === r.sub) || [0, 4])[1] * 0.85), paint(cls));
  // paints: one per colour in use, with its class
  const paints = [], pk = new Map(), P = (cls, hex) => { const k = cls + hex; if (!pk.has(k)) { pk.set(k, paints.length); paints.push([cls, hex]) } return pk.get(k) };
  const cols = new Map(), top = new Int32Array(n * n), owner = new Int32Array(n * n).fill(-1), blds = [];
  for (const [bi, b] of F.building.entries()) {
    const cells = []; scan(b.rings.slice(0, b.outer), (i, j) => { if (g[j * n + i]) cells.push([i, j]) });
    if (!cells.length) { const r = b.rings[0], c = r.slice(0, -1).reduce((a, p) => [a[0] + p[0] / (r.length - 1), a[1] + p[1] / (r.length - 1)], [0, 0]), i = Math.floor((c[0] - x0) / s), j = Math.floor((c[1] - z0) / s); if (i >= 0 && j >= 0 && i < n && j < n && g[j * n + i]) cells.push([i, j]); else continue }
    const t = b.tags, tagged = !!(num(t.height) > 0 || num(t['building:levels']) > 0), hb = vhash(seed, b.id % 2147483647, 7);
    const H = tagged ? heightOf(t, defaultLevels) : Math.max(1, defaultLevels + (hb < 1 / 3 ? -1 : hb < 2 / 3 ? 0 : 1)) * 3; // untagged: the default, give or take a floor (seeded)
    const shape = roofs && ROOF_SHAPES.has(String(t['roof:shape'] || '').toLowerCase()) ? String(t['roof:shape']).toLowerCase() : 'flat';
    // the footprint's own axes (principal axis of its cells), for gables and hips
    const cx = cells.reduce((a, [i]) => a + i, 0) / cells.length, cz = cells.reduce((a, [, j]) => a + j, 0) / cells.length;
    let sxx = 0, szz = 0, sxz = 0; for (const [i, j] of cells) { sxx += (i - cx) ** 2; szz += (j - cz) ** 2; sxz += (i - cx) * (j - cz) }
    const ang = 0.5 * Math.atan2(2 * sxz, sxx - szz), ux = Math.cos(ang), uz = Math.sin(ang);
    const UV = cells.map(([i, j]) => { const dx = (i - cx) * s, dz = (j - cz) * s; return [dx * ux + dz * uz, -dx * uz + dz * ux, Math.hypot(dx, dz)] });
    const halfL = Math.max(...UV.map(q => Math.abs(q[0]))) + s / 2, halfW = Math.max(...UV.map(q => Math.abs(q[1]))) + s / 2, rmax = Math.max(...UV.map(q => q[2])) + s / 2;
    let roofH = 0;
    if (shape !== 'flat') { roofH = num(t['roof:height']) > 0 ? num(t['roof:height']) : num(t['roof:levels']) > 0 ? num(t['roof:levels']) * 3 : /dome|onion/.test(shape) ? Math.min(rmax, 15) : Math.min(halfW * 0.75, 10) }
    const wall = shape !== 'flat' && num(t.height) > 0 ? Math.max(s, H - roofH) : H;
    const rise = ([u, v, r]) => {
      const a = Math.abs(u), b = Math.abs(v);
      switch (shape) {
        case 'gabled': case 'saltbox': case 'round': case 'gambrel': return roofH * (1 - b / halfW);
        case 'hipped': case 'half-hipped': case 'mansard': return roofH * Math.max(0, Math.min(1 - b / halfW, (halfL - a) / halfW));
        case 'pyramidal': return roofH * Math.max(0, Math.min(1 - b / halfW, 1 - a / halfL));
        case 'skillion': return roofH * (v + halfW) / (2 * halfW);
        case 'dome': case 'onion': return roofH * Math.sqrt(Math.max(0, 1 - (r / rmax) ** 2));
        case 'conical': return roofH * Math.max(0, 1 - r / rmax);
        default: return 0;
      }
    };
    const wallTop = Math.max(1, Math.round(wall / s));
    const wp = P('wall', colourTag(t['building:colour']) || L.walls[Math.floor(hb * 997) % L.walls.length]);
    const rp = P('roof', colourTag(t['roof:colour']) || (shape === 'flat' ? L.flats : L.roofs)[Math.floor(vhash(seed, b.id % 2147483647, 11) * 997) % (shape === 'flat' ? L.flats : L.roofs).length]);
    blds.push({ wallTop, wp, rp });
    cells.forEach(([i, j], k) => { const tp = Math.max(wallTop, Math.round((wall + rise(UV[k])) / s)), q = j * n + i; if (tp > top[q]) { top[q] = tp; owner[q] = blds.length - 1 } });
  }
  for (let q = 0; q < n * n; q++) if (owner[q] >= 0) {
    const { wallTop, wp, rp } = blds[owner[q]], tp = top[q];
    cols.set(q, wallTop < 2 && tp < 2 ? [[0, 1, wp]] : wallTop < 2 ? [[0, tp, rp]] : [[0, wallTop - 1, wp], [wallTop - 1, tp - wallTop + 1, rp]]);
  }
  // trees: OSM tree nodes, then seeded lattices in forests (every 6 m) and parks (every 12 m); never on a building, road or water
  let nTrees = 0;
  if (trees) {
    const Pj = project(F.centre.lat, F.centre.lon), spots = [];
    for (const e of data.elements || []) if (e.type === 'node' && e.tags && e.tags.natural === 'tree') { const [x, z] = Pj(e.lat, e.lon); spots.push([x, z, 0, e.id % 2147483647]) }
    for (const [cls, sp, pr] of [['forest', 6, 0.9], ['park', 12, 0.7]]) {
      const m = Math.ceil(R / sp);
      for (let gz = -m; gz <= m; gz++) for (let gx = -m; gx <= m; gx++) {
        const h1 = vhash(seed, gx, gz, cls === 'forest' ? 1 : 2); if (h1 > pr) continue;
        const x = (gx + vhash(seed, gx, gz, 3) * 0.7 - 0.35) * sp, z = (gz + vhash(seed, gx, gz, 4) * 0.7 - 0.35) * sp, i = Math.floor((x - x0) / s), j = Math.floor((z - z0) / s);
        if (i >= 0 && j >= 0 && i < n && j < n && g[j * n + i] === CI[cls]) spots.push([x, z, cls === 'forest' ? 1 : 2, gx * 7919 + gz]);
      }
    }
    for (const [x, z, kind_, id] of spots) {
      const i = Math.floor((x - x0) / s), j = Math.floor((z - z0) / s), q = j * n + i;
      if (i < 1 || j < 1 || i >= n - 1 || j >= n - 1 || !g[q] || cols.has(q) || ['water', 'road', 'street', 'rail'].includes(VOX_CLASSES[g[q]])) continue;
      const k = 0.8 + 0.45 * vhash(seed, id, 5), conifer = kind_ === 1 && vhash(seed, id, 6) < 0.35;
      const cr = Math.max(1, Math.round(3 * k / s)), th = Math.max(1, Math.round(2.5 * k / s)), ch = Math.max(2, Math.round((conifer ? 8 : 5) * k / s));
      const lp = P('leaf', conifer ? L.conifer : L.leaves[Math.floor(vhash(seed, id, 8) * 997) % L.leaves.length]), tp = P('trunk', L.trunk);
      for (let dj = -cr; dj <= cr; dj++) for (let di = -cr; di <= cr; di++) {
        const d = Math.hypot(di, dj) / (cr + 0.5), qq = (j + dj) * n + i + di; if (d > 1 || i + di < 0 || j + dj < 0 || i + di >= n || j + dj >= n || !g[qq]) continue;
        if (cols.has(qq) && !(di === 0 && dj === 0)) continue;
        let r;
        if (conifer) { const hgt = Math.floor(ch * (1 - d)); if (hgt < 1) continue; r = [th, hgt] }
        else { const hh = ch / 2 * Math.sqrt(1 - d * d), zc = th + ch / 2, a = Math.round(zc - hh), b = Math.round(zc + hh); if (b <= a) continue; r = [Math.max(di || dj ? 1 : th, a), b - Math.max(di || dj ? 1 : th, a)] }
        if (r[1] < 1) continue;
        cols.set(qq, di === 0 && dj === 0 ? [[0, r[0], tp], [r[0], r[1], lp]] : [[r[0], r[1], lp]]);
      }
      nTrees++;
    }
  }
  // snow lies on what faces up: the top voxel of a roof, a wall top or a crown
  if (l === 'snow') { const sp = P('snow', L.snow); for (const [q, runs] of cols) { const r = runs[runs.length - 1], c = paints[r[2]][0]; if (c === 'trunk') continue; if (r[1] > 1) runs.splice(runs.length - 1, 1, [r[0], r[1] - 1, r[2]], [r[0] + r[1] - 1, 1, sp]); else r[2] = sp } }
  const ground = []; for (let q = 0; q < n * n;) { let k = q; while (k < n * n && g[k] === g[q]) k++; ground.push(g[q], k - q); q = k }
  const flat = [], keys = [...cols.keys()].sort((a, b) => a - b); let voxels = 0;
  for (const q of keys) { const runs = cols.get(q); flat.push(q % n, Math.floor(q / n), runs.length); for (const r of runs) { flat.push(...r); voxels += r[1] } }
  const ground_ = {}; for (const c of ['ground', 'grass', 'park', 'forest', 'water', 'rail', 'path', 'street', 'road']) ground_[c] = L[c];
  return { format: 'odysseus-voxels/1', source: SOURCE, credit: CREDIT, centre: F.centre, radius: R, size: s, look: l, seed, n, x0, z0,
    classes: VOX_CLASSES, colours: { ...ground_, base: L.base, window: L.window }, light: L.light, paints, ground, cols: flat,
    stats: { buildings: blds.length, trees: nTrees, roads: F.road.length, water: F.water.length, parks: F.park.length, columns: keys.length, voxels } };
}
// what the voxel grid holds at a point in metres (x east, z south): the ground class and the column's runs, bottom to top
export function voxelAt(v, x, z) {
  const i = Math.floor((x - v.x0) / v.size), j = Math.floor((z - v.z0) / v.size), q = j * v.n + i;
  let c = 0, k = 0; for (; k < v.ground.length; k += 2) { if (q < c + v.ground[k + 1]) break; c += v.ground[k + 1] }
  const out = { i, j, ground: v.classes[v.ground[k]] || 'none', runs: [], top: 0 };
  for (let p = 0; p < v.cols.length;) { const ci = v.cols[p], cj = v.cols[p + 1], m = v.cols[p + 2]; if (ci === i && cj === j) { for (let r = 0; r < m; r++) { const [z0, len, pi] = v.cols.slice(p + 3 + r * 3, p + 6 + r * 3); out.runs.push({ z0, len, cls: v.paints[pi][0], hex: v.paints[pi][1] }); out.top = z0 + len } break } p += 3 + m * 3 }
  return out;
}

// the flyover camera: draw(t) depends only on t. The same function runs in the film page (it is copied in as text).
export function camAt(P, t) {
  const u0 = Math.min(1, Math.max(0, t / P.seconds)), u = u0 * u0 * (3 - 2 * u0); // ease in and out
  if (P.mode === 'orbit') { const a = P.a0 + P.turn * 2 * Math.PI * u; return { pos: [Math.cos(a) * P.r, P.h, Math.sin(a) * P.r], look: [0, P.lookY, 0] } }
  const pts = P.pts, m = pts.length - 1;
  const cr = v => { v = Math.min(1, Math.max(0, v)) * m; const k = Math.min(m - 1, Math.floor(v)), f = v - k, p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(m, k + 2)];
    return [0, 1, 2].map(d => 0.5 * (2 * p1[d] + (p2[d] - p0[d]) * f + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * f * f + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * f * f * f)) };
  const N = 256, acc = [0]; let prev = cr(0); for (let k = 1; k <= N; k++) { const q = cr(k / N); acc.push(acc[k - 1] + Math.hypot(q[0] - prev[0], q[1] - prev[1], q[2] - prev[2])); prev = q }
  const at = w => { const target = Math.min(1, Math.max(0, w)) * acc[N]; let k = 1; while (k < N && acc[k] < target) k++; const f = (target - acc[k - 1]) / ((acc[k] - acc[k - 1]) || 1); return cr((k - 1 + f) / N) }; // even speed along the path
  const pos = at(u), a = at(u - 0.02), b = at(u + 0.02); let fx = b[0] - a[0], fz = b[2] - a[2]; const L = Math.hypot(fx, fz);
  if (L < 1e-6) { fx = P.fwd[0]; fz = P.fwd[1] } else { fx /= L; fz /= L }
  const d = Math.max(40, pos[1] * P.lead);
  return { pos, look: [pos[0] + fx * d, 0, pos[2] + fz * d] };
}
// --path orbit | line:lat,lon>lat,lon[>...] | x,y,z>x,y,z[>...] (metres from the centre: x east, y up, z south)
export function camPath(spec, v, { seconds = 12, height = 120 } = {}) {
  const R = v.radius, P = { seconds, mode: 'line', lead: 1.5, h: height };
  const bad = () => new Use(`--path ${spec} is not a path: orbit, line:lat,lon>lat,lon or x,y,z>x,y,z (metres from the centre, y up)`);
  if (spec === 'orbit') return { ...P, mode: 'orbit', r: R * 0.62, a0: Math.PI / 2, turn: 0.5, lookY: 0 };
  let pts;
  if (/^line:/.test(spec)) { const Pj = project(v.centre.lat, v.centre.lon); pts = spec.slice(5).split('>').map(q => { let c; try { c = parseLatLon(q) } catch { throw bad() } const [x, z] = Pj(c.lat, c.lon); return [x, height, z] }) }
  else pts = spec.split('>').map(q => { const m = /^\s*(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)\s*$/.exec(q); if (!m) throw bad(); return [+m[1], +m[2], +m[3]] });
  if (pts.length < 2) throw bad();
  if (pts.some(p => Math.hypot(p[0], p[2]) > R * 3)) throw new Use(`--path goes more than ${R * 3} m from the centre: keep it over the fetched ${R} m`);
  if (pts.some(p => !(p[1] > 1 && p[1] < 5000))) throw new Use('--path heights are metres above the ground, 1 to 5000');
  const dx = pts[pts.length - 1][0] - pts[0][0], dz = pts[pts.length - 1][2] - pts[0][2], L = Math.hypot(dx, dz);
  if (L < 1) throw new Use('--path starts and ends at the same place: give two points apart, or use orbit');
  return { ...P, pts, fwd: [dx / L, dz / L] };
}

export const THREE_FILE = threePath();
// the live settings of the film page (window.film.params / set): a pure state, so draw(t) stays a function of t and params
export function flyState(base, p = {}) {
  const P = JSON.parse(JSON.stringify(base.path)), look = p.look ?? base.look, height = +(p.height ?? base.height), turn = +(p.turn ?? (P.turn || 0.5));
  if (P.mode === 'orbit') { P.h = height; P.turn = turn }
  else { const k = height / (base.height || 1); P.pts = P.pts.map(q => [q[0], q[1] * k, q[2]]) }
  return { path: P, look, height, turn, free: !!(p.free ?? false) };
}
// the film page: instanced cubes for every voxel that can be seen (a face open to air), a ground plane with one texel a
// cell, a slab edge round the disc, one sun with a soft shadow map drawn once per look (the city and the light never move,
// so every frame is the same function of t), lit windows and a road glow at dusk and night as unlit instances and an
// emissive map. Interactive: window.film.params / set(), and with free on, drag to orbit and the wheel to zoom.
export function flyPage(v, P, { w = 1920, h = 1080, three = THREE_FILE, height = 120, made = {} } = {}) {
  const looks = Object.fromEntries(Object.keys(VOX_LOOKS).map(k => { const L = voxLook(k), c = {}; for (const x of ['ground', 'grass', 'park', 'forest', 'water', 'rail', 'path', 'street', 'road', 'base', 'window', 'snow']) c[x] = L[x]; return [k, { light: L.light, colours: c }] }));
  const params = [
    { name: 'look', label: 'Look', type: 'choice', options: Object.keys(VOX_LOOKS), value: v.look, live: true },
    { name: 'height', label: 'Camera height (m)', type: 'number', min: 10, max: 1000, step: 5, value: height, live: true },
    ...(P.mode === 'orbit' ? [{ name: 'turn', label: 'Orbit speed (turns in the film)', type: 'number', min: 0, max: 3, step: 0.05, value: P.turn, live: true }] : []),
    { name: 'free', label: 'Free fly (drag to orbit, wheel to zoom)', type: 'bool', value: false, live: true },
    { name: 'seed', label: 'Seed (set when made)', type: 'number', min: 0, max: 99999, step: 1, value: v.seed, live: false },
    { name: 'voxel', label: 'Voxel size in metres (set when made)', type: 'number', min: 0.5, max: 10, step: 0.5, value: v.size, live: false },
  ];
  const CFG = { w, h, base: { path: P, look: v.look, height }, looks, params, made };
  const dark = l => /night/.test(l);
  return `<!doctype html><html><head><meta charset="utf-8"><title>voxel flyover</title>
<!-- Map data ${esc(SOURCE)}. Voxel look and flyover: ideas from stared/warsaw-vibe-voxel (MIT). Made by osm.mjs. -->
<style>html,body{margin:0;overflow:hidden;background:${looks[v.look].light.sky}}canvas{display:block;width:100vw;height:100vh}
#credit{position:fixed;right:${Math.round(h * 0.02)}px;bottom:${Math.round(h * 0.016)}px;font:${Math.max(10, Math.round(h * 0.016))}px Helvetica,Arial,sans-serif;color:${dark(v.look) ? '#d8dce6' : '#1c1c1c'};opacity:.72}</style></head>
<body><canvas id="c"></canvas><div id="credit">${esc(CREDIT)}</div>
<script src="voxels.js"></script>
<script type="module">
import * as THREE from '${pathToFileURL(three).href}';
const V = window.ODY_VOXELS, CFG = ${JSON.stringify(CFG)}, s = V.size, n = V.n;
const vhash = ${vhash.toString()};
const camAt = ${camAt.toString()};
const flyState = ${flyState.toString()};
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(CFG.w, CFG.h, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, CFG.w / CFG.h, 1, V.radius * 8);
const hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(); scene.add(hemi, sun, sun.target);
sun.castShadow = true; { const sc = sun.shadow.camera; sc.left = sc.bottom = -V.radius * 1.15; sc.right = sc.top = V.radius * 1.15; sc.near = 1; sc.far = V.radius * 5 }
sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 2.5; sun.shadow.bias = -0.0004; sun.shadow.normalBias = s * 0.15;
// columns, read once
const PA = V.paints.map(([c, hx]) => ({ c, col: new THREE.Color(hx) })), runsOf = new Map(), top = new Int16Array(n * n), solid = new Uint8Array(n * n), inDisc = new Uint8Array(n * n), gcls = new Uint8Array(n * n);
for (let k = 0, q = 0; k < V.ground.length; k += 2) for (let m = 0; m < V.ground[k + 1]; m++, q++) { gcls[q] = V.ground[k]; inDisc[q] = V.ground[k] ? 1 : 0 }
for (let p = 0; p < V.cols.length;) { const i = V.cols[p++], j = V.cols[p++], m = V.cols[p++], rs = []; for (let r = 0; r < m; r++) rs.push([V.cols[p++], V.cols[p++], V.cols[p++]]);
  const q = j * n + i; runsOf.set(q, rs); top[q] = rs[m - 1][0] + rs[m - 1][1]; solid[q] = rs[0][0] === 0 && rs.every((r, x) => !x || r[0] === rs[x - 1][0] + rs[x - 1][1]) ? 1 : 0 }
const occ = (i, j, z) => { if (i < 0 || j < 0 || i >= n || j >= n) return false; const q = j * n + i; if (z < 0) return !!inDisc[q]; if (z >= top[q]) return false; if (solid[q]) return true; for (const r of runsOf.get(q) || []) if (z >= r[0] && z < r[0] + r[1]) return true; return false };
// the voxels that can be seen, once: [i, j, z, paint, side open, column top]
const vis = [];
for (const [q, rs] of runsOf) { const i = q % n, j = (q - i) / n;
  for (const [z0, len, pi] of rs) for (let z = z0; z < z0 + len; z++) {
    const side = !occ(i - 1, j, z) || !occ(i + 1, j, z) || !occ(i, j - 1, z) || !occ(i, j + 1, z), up = !occ(i, j, z + 1); if (!side && !up) continue;
    vis.push(i, j, z, pi, side ? 1 : 0, z === top[q] - 1 ? 1 : 0) } }
const depth = Math.max(2, Math.round(10 / s)), rim = [];
for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = j * n + i; if (inDisc[q] && !(i && j && i < n - 1 && j < n - 1 && inDisc[q - 1] && inDisc[q + 1] && inDisc[q - n] && inDisc[q + n])) rim.push(i, j) }
const edge = new THREE.DataTexture(new Uint8Array([...Array(64)].flatMap((_, k) => { const x = k % 8, y = k >> 3, e = x === 0 || y === 0 || x === 7 || y === 7 ? 205 : 255; return [e, e, e, 255] })), 8, 8);
edge.magFilter = THREE.LinearFilter; edge.minFilter = THREE.LinearMipmapLinearFilter; edge.generateMipmaps = true; edge.needsUpdate = true;
const box = new THREE.BoxGeometry(s, s, s), mat = new THREE.MeshLambertMaterial({ map: edge }), litMat = new THREE.MeshBasicMaterial({ map: edge });
let group = null, builtLook = null;
const instances = (list, material, shadow) => { const k = list.length / 6, m = new THREE.InstancedMesh(box, material, k), a = m.instanceMatrix.array, col = new Float32Array(k * 3);
  for (let x = 0; x < k; x++) { const o = x * 6, b = x * 16; a[b] = a[b + 5] = a[b + 10] = a[b + 15] = 1; a[b + 12] = V.x0 + (list[o] + 0.5) * s; a[b + 13] = (list[o + 2] + 0.5) * s; a[b + 14] = V.z0 + (list[o + 1] + 0.5) * s; col[x * 3] = list[o + 3]; col[x * 3 + 1] = list[o + 4]; col[x * 3 + 2] = list[o + 5] }
  m.instanceColor = new THREE.InstancedBufferAttribute(col, 3); m.castShadow = m.receiveShadow = shadow; m.frustumCulled = false; group.add(m); return m };
const dt = d => { const t = new THREE.DataTexture(d, n, n); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.needsUpdate = true; return t };
function build(look) { // the look: light, sky, ground colours, snow on what faces up, lit windows
  if (builtLook === look) return; const LK = CFG.looks[look], LT = LK.light, C = LK.colours, snow = look === 'snow';
  if (group) { scene.remove(group); group.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.material && o.material !== mat && o.material !== litMat) { o.material.map?.dispose(); o.material.emissiveMap?.dispose(); o.material.dispose() } }) }
  group = new THREE.Group(); scene.add(group);
  scene.background = new THREE.Color(LT.sky); scene.fog = new THREE.Fog(LT.fog, V.radius * 0.9, V.radius * 3.4); document.body.style.background = LT.sky;
  document.getElementById('credit').style.color = look === 'night' ? '#d8dce6' : '#1c1c1c';
  hemi.color.set(LT.hemi[0]); hemi.groundColor.set(LT.hemi[1]); hemi.intensity = LT.hemi[2]; sun.color.set(LT.sun[2]); sun.intensity = LT.sun[3];
  const az = LT.sun[0] * Math.PI / 180, el = LT.sun[1] * Math.PI / 180; sun.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(V.radius * 2.2);
  const cube = [], lit = [], base = [], snowC = new THREE.Color(C.snow), winC = new THREE.Color(C.window), baseC = new THREE.Color(C.base);
  for (let x = 0; x < vis.length; x += 6) { const i = vis[x], j = vis[x + 1], z = vis[x + 2], pa = PA[vis[x + 3]], side = vis[x + 4], hz = vhash(V.seed, i, j, z);
    if (pa.c === 'wall' && side && z * s >= 2 && !(snow && vis[x + 5]) && vhash(V.seed, i, j, z + 7777) < LT.windows) { const k = 0.75 + 0.35 * hz; lit.push(i, j, z, winC.r * k, winC.g * k, winC.b * k); continue }
    const c = snow && vis[x + 5] && pa.c !== 'trunk' ? snowC : pa.col, ao = pa.c === 'wall' ? 0.74 + 0.26 * Math.min(1, z * s / 8) : pa.c === 'trunk' ? 0.85 : 1, sh = (0.94 + 0.12 * hz) * ao;
    cube.push(i, j, z, c.r * sh, c.g * sh, c.b * sh) }
  for (let x = 0; x < rim.length; x += 2) for (let z = -depth; z < 0; z++) { const sh = (0.9 + 0.12 * vhash(V.seed, rim[x], rim[x + 1], z)) * (0.7 + 0.3 * (z + depth) / depth); base.push(rim[x], rim[x + 1], z, baseC.r * sh, baseC.g * sh, baseC.b * sh) }
  if (cube.length) instances(cube, mat, true); if (base.length) instances(base, mat, false); if (lit.length) instances(lit, litMat, false);
  // the ground: one texel a cell, nearest when close and mipmapped far away, darker where it meets a building
  const tex = new Uint8Array(n * n * 4), emis = new Uint8Array(n * n * 4), GC = V.classes.map(c => new THREE.Color(C[c] || '#000000').convertLinearToSRGB()), win = winC.clone().convertLinearToSRGB();
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = j * n + i, o = ((n - 1 - j) * n + i) * 4; if (!inDisc[q]) continue; const c = GC[gcls[q]], cls = V.classes[gcls[q]];
    let near = 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const qq = q + dj * n + di; if (i + di >= 0 && i + di < n && j + dj >= 0 && j + dj < n && top[qq] >= 2 && solid[qq]) near++ }
    const sh = (0.95 + 0.1 * vhash(V.seed, i, j, -99)) * (near ? 0.8 : 1);
    tex[o] = Math.min(255, c.r * 255 * sh); tex[o + 1] = Math.min(255, c.g * 255 * sh); tex[o + 2] = Math.min(255, c.b * 255 * sh); tex[o + 3] = 255;
    const gl = cls === 'road' ? 1 : cls === 'street' ? 0.8 : cls === 'path' ? 0.35 : 0; if (gl) { emis[o] = win.r * 255 * gl; emis[o + 1] = win.g * 255 * gl; emis[o + 2] = win.b * 255 * gl } emis[o + 3] = 255 }
  const gmat = new THREE.MeshLambertMaterial({ map: dt(tex), alphaTest: 0.5 }); if (LT.glow > 0) { gmat.emissiveMap = dt(emis); gmat.emissive = new THREE.Color(1, 1, 1); gmat.emissiveIntensity = LT.glow }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(n * s, n * s).rotateX(-Math.PI / 2), gmat); ground.position.set(V.x0 + n * s / 2, 0, V.z0 + n * s / 2); ground.receiveShadow = true; group.add(ground);
  renderer.shadowMap.needsUpdate = true; builtLook = look; window.film && (window.film.voxels = (cube.length + lit.length) / 6);
}
// free fly: drag to orbit round the point the camera looks at, wheel to zoom; only while free is on (never in a render)
let st = flyState(CFG.base, {}), now = 0, fly = null, drag = null;
const cv = document.getElementById('c');
const startFly = () => { const c = camAt(st.path, now), p = new THREE.Vector3(...c.pos), t = new THREE.Vector3(...c.look), d = p.clone().sub(t); fly = { t, dist: d.length(), yaw: Math.atan2(d.x, d.z), pitch: Math.asin(d.y / d.length()) } };
cv.addEventListener('pointerdown', e => { if (!st.free) return; if (!fly) startFly(); drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId) });
cv.addEventListener('pointermove', e => { if (!drag || !fly) return; fly.yaw -= (e.clientX - drag[0]) * 0.005; fly.pitch = Math.min(1.5, Math.max(0.05, fly.pitch + (e.clientY - drag[1]) * 0.005)); drag = [e.clientX, e.clientY]; window.film.draw(now) });
cv.addEventListener('pointerup', () => { drag = null });
cv.addEventListener('wheel', e => { if (!st.free) return; e.preventDefault(); if (!fly) startFly(); fly.dist = Math.min(V.radius * 4, Math.max(10, fly.dist * Math.exp(e.deltaY * 0.001))); window.film.draw(now) }, { passive: false });
window.film = { seconds: ${P.seconds}, ready: Promise.resolve(), params: CFG.params, made: CFG.made,
  set(p) { const names = CFG.params.filter(x => x.live).map(x => x.name); for (const k of Object.keys(p || {})) if (!names.includes(k)) throw Error(k + ' is not a live param here: ' + names.join(', '));
    const cur = Object.fromEntries(CFG.params.filter(x => x.live).map(x => [x.name, x.value])); Object.assign(cur, p); for (const x of CFG.params) if (x.name in cur) x.value = cur[x.name];
    st = flyState(CFG.base, cur); if (!st.free) fly = null; return this.draw(now) },
  state() { return { ...st, look: builtLook } },
  draw(t) { now = t; build(st.look);
    if (st.free && fly) { const c = Math.cos(fly.pitch); camera.position.set(fly.t.x + Math.sin(fly.yaw) * c * fly.dist, fly.t.y + Math.sin(fly.pitch) * fly.dist, fly.t.z + Math.cos(fly.yaw) * c * fly.dist); camera.lookAt(fly.t) }
    else { const c = camAt(st.path, t); camera.position.set(c.pos[0], c.pos[1], c.pos[2]); camera.lookAt(c.look[0], c.look[1], c.look[2]) }
    renderer.render(scene, camera) } };
window.film.draw(0);
</script></body></html>
`;
}

// SVG files to PNG through an installed Chrome or Edge (browser.mjs); pairs = [[svg, png], ...], all the same size
export async function svgToPng(pairs, w, h) {
  const { openPage } = await import('./browser.mjs'), url = f => pathToFileURL(path.resolve(f)).href;
  const p = await openPage(url(pairs[0][0]), w, h);
  try {
    for (const [i, [svg, png]] of pairs.entries()) {
      if (i) { await p.send('Page.navigate', { url: url(svg) }); for (let k = 0; k < 300 && !(await p.run(`location.href===${JSON.stringify(url(svg))}&&document.readyState==="complete"`).catch(() => false)); k++) await new Promise(r => setTimeout(r, 50)) }
      fs.writeFileSync(png, await p.shot());
    }
  } finally { await p.close() }
}

function opts(list, allowed) {
  const o = { _: [] };
  for (let i = 0; i < list.length; i++) {
    if (!list[i].startsWith('--')) { o._.push(list[i]); continue }
    const k = list[i].slice(2); if (!allowed.includes(k)) throw new Use(`--${k} is not a flag here: ${allowed.map(a => '--' + a).join(', ') || 'none'}`);
    if (list[i + 1] === undefined) throw new Use(`--${k} needs a value`); o[k] = list[++i];
  }
  return o;
}
const readOsm = dir => { const f = path.join(dir || '', 'osm.json'); if (!dir || !fs.existsSync(f)) throw new Use(`no osm.json in ${dir ? path.resolve(dir) : 'that folder'}: run node scripts/osm.mjs fetch <lat>,<lon> --out ${dir || '<folder>'} first`); return JSON.parse(fs.readFileSync(f, 'utf8')) };
const tally = F => `${F.road.length} roads, ${F.building.length} buildings, ${F.water.length} water, ${F.park.length} parks, ${F.rail.length} railways`;

async function fetchOsm(a) {
  const o = opts(a, ['m', 'out']), c = parseLatLon(o._[0]), m = o.m === undefined ? 800 : +o.m, out = o.out || 'osm';
  if (!(m >= 50)) throw new Use('--m is the radius in metres, 50 to 3000');
  if (m > MAX_M) throw new Use(`refused: --m ${m} is more than ${MAX_M} m; the shared Overpass server asks for light use, so fetch a smaller area (or several)`, 2);
  let data;
  if (process.env.ODYSSEUS_OSM_FIXTURE) data = JSON.parse(fs.readFileSync(process.env.ODYSSEUS_OSM_FIXTURE, 'utf8'));
  else {
    let r;
    try { r = await fetch(OVERPASS, { method: 'POST', headers: { 'User-Agent': 'odysseus-osm', 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(buildQuery(c.lat, c.lon, m)), signal: AbortSignal.timeout(90000) }) }
    catch (e) { throw new Use(`the Overpass server did not answer (${e.cause?.code || e.name || 'no network'}): try again later, or set ODYSSEUS_OSM_FIXTURE to a saved answer; the server is shared and asks for light use`) }
    if (!r.ok) throw new Use(`the Overpass server said ${r.status}${r.status === 429 || r.status === 504 ? ' (busy)' : ''}: wait a few minutes and try once more, or set ODYSSEUS_OSM_FIXTURE to a saved answer; the server is shared and asks for light use`);
    try { data = await r.json() } catch { throw new Use('the Overpass server sent something that is not JSON: try again later, or set ODYSSEUS_OSM_FIXTURE to a saved answer') }
  }
  if (!Array.isArray(data.elements)) throw new Use('that answer has no elements list: it is not an Overpass JSON answer');
  const save = { source: SOURCE, centre: c, radius: m, fetched: new Date().toISOString(), ...data, ...{ source: SOURCE, centre: c, radius: m } };
  fs.mkdirSync(out, { recursive: true }); const f = path.join(out, 'osm.json'); fs.writeFileSync(f, JSON.stringify(save));
  console.log(`wrote ${path.resolve(f)}: ${tally(features(save))}\nCredit "${CREDIT}" (ODbL 1.0) on screen or in the description.\nNext: node scripts/osm.mjs plate ${out}  or  node scripts/osm.mjs blocks ${out}`);
}

async function plate(a) {
  const o = opts(a, ['look', 'size', 'png']), size = parseSize(o.size || '1080x1920'), l = o.look || 'ink'; look(l);
  const data = readOsm(o._[0]), f = path.join(o._[0], 'plate.svg'); fs.writeFileSync(f, plateSvg(data, { look: l, size }));
  let png = `For a PNG: add --png yes (it uses Chrome or Edge through browser.mjs), or open plate.svg in a browser.`;
  if (/^(yes|true|1)$/i.test(o.png || '')) { const p = path.join(o._[0], 'plate.png'); await svgToPng([[f, p]], ...size); png = `wrote ${path.resolve(p)}`; }
  console.log(`wrote ${path.resolve(f)} (${size.join('x')}, ${l}): ${tally(features(data))}\n${png}\nCredit "${CREDIT}" on screen or in the description.`);
}

function blocks(a) {
  const o = opts(a, ['default-levels']), d = o['default-levels'] === undefined ? 3 : +o['default-levels'];
  if (!(d > 0 && d < 200)) throw new Use('--default-levels is a number of floors, like 3');
  const data = readOsm(o._[0]), r = blocksObj(data, { defaultLevels: d }), f = path.join(o._[0], 'blocks.obj'); fs.writeFileSync(f, r.text);
  console.log(`wrote ${path.resolve(f)}: ${r.buildings} buildings, ${r.roads} road ribbons, ground ${data.radius * 2} m wide, in metres, Y up.\nImport: Blender File > Import > Wavefront (.obj) with Y up, or three.js OBJLoader. Credit "${CREDIT}".`);
}

const yesno = (v, k) => { if (v === undefined) return true; if (/^(yes|no)$/i.test(v)) return /^yes$/i.test(v); throw new Use(`--${k} is yes or no`) };
function voxOpts(o, data, sizeKey) {
  const size = o[sizeKey] === undefined ? 2 : +o[sizeKey], seed = o.seed === undefined ? 1 : +o.seed, dl = o['default-levels'] === undefined ? 3 : +o['default-levels'], l = o.look || 'day';
  if (!(size >= 0.5 && size <= 10)) throw new Use(`--${sizeKey} is the voxel size in metres, 0.5 to 10`);
  if (!Number.isInteger(seed)) throw new Use('--seed is a whole number');
  if (!(dl > 0 && dl < 200)) throw new Use('--default-levels is a number of floors, like 3');
  voxLook(l);
  if (data && Math.ceil(2 * data.radius / size) > 3000) throw new Use(`--${sizeKey} ${size} is too fine for a ${data.radius} m radius: use ${Math.ceil(2 * data.radius / 3000 * 10) / 10} or more`);
  return { size, seed, defaultLevels: dl, look: l, trees: yesno(o.trees, 'trees'), roofs: yesno(o.roofs, 'roofs') };
}
const voxTally = v => `${v.n}x${v.n} cells of ${v.size} m, ${v.stats.buildings} buildings, ${v.stats.trees} trees, ${v.stats.columns} columns, ${v.stats.voxels} voxels in ${v.cols.length / 3 | 0} numbers`;

function voxel(a) {
  const o = opts(a, ['size', 'look', 'trees', 'roofs', 'out', 'seed', 'default-levels']), data = readOsm(o._[0]), vo = voxOpts(o, data, 'size');
  const v = voxelize(data, vo), f = path.resolve(o._[0], o.out || 'voxels.json'); fs.writeFileSync(f, JSON.stringify(v));
  console.log(`wrote ${f} (${vo.look}): ${voxTally(v)}\nFormat: ground = [class, count, ...] row by row (north first); cols = [i, j, runs, (z0, length, paint) x runs, ...], z up in voxels.\nNext: node scripts/osm.mjs flyover ${o._[0]} --out <film folder>. Credit "${CREDIT}".`);
}

function flyover(a) {
  const o = opts(a, ['out', 'seconds', 'size', 'path', 'height', 'look', 'voxel', 'trees', 'roofs', 'seed', 'default-levels']);
  if (!o.out) throw new Use('--out <film folder> is needed');
  const seconds = o.seconds === undefined ? 12 : +o.seconds, height = o.height === undefined ? 120 : +o.height, [w, h] = parseSize(o.size || '1920x1080');
  if (!(seconds > 0 && seconds <= 600)) throw new Use('--seconds is the length, above 0 and up to 600');
  if (!(height > 1 && height < 5000)) throw new Use('--height is the camera height in metres, 1 to 5000');
  const data = readOsm(o._[0]), vo = voxOpts(o, data, 'voxel');
  if (!findThree()) throw new Use(THREE_MISSING);
  // the page lays snow itself (the look is live there), so its grid is the dry one
  const v = { ...voxelize(data, { ...vo, look: vo.look === 'snow' ? 'day' : vo.look }), look: vo.look }, P = camPath(o.path || 'orbit', v, { seconds, height });
  fs.mkdirSync(o.out, { recursive: true });
  const file = path.join(o.out, 'film.html');
  fs.writeFileSync(path.join(o.out, 'voxels.js'), `window.ODY_VOXELS = ${JSON.stringify(v)};\n`);
  fs.writeFileSync(file, flyPage(v, P, { w, h, height, made: { folder: path.resolve(o._[0]), path: o.path || 'orbit', voxel: vo.size, seed: vo.seed, trees: vo.trees, roofs: vo.roofs } }));
  fs.writeFileSync(path.join(o.out, 'CREDIT.txt'), `Map data ${SOURCE}.\nOn screen: "${CREDIT}" (the film page draws it in the corner).\nVoxel look and flyover: ideas from stared/warsaw-vibe-voxel (MIT).\n`);
  const posix = p => p.replace(/\\/g, '/'), scripts = posix(path.relative(process.cwd(), path.dirname(fileURLToPath(import.meta.url))) || '.');
  console.log([`wrote ${path.resolve(file)} (${vo.look}, ${w}x${h}, ${seconds} s, path ${o.path || 'orbit'}): ${voxTally(v)}`,
    `make the MP4: node ${scripts}/render.mjs "${posix(file)}" "${posix(path.join(o.out, 'flyover.mp4'))}" --shape ${w}x${h} --fps 30`,
    `(FILM_GPU=1 renders much faster on a GPU.) The credit "${CREDIT}" is drawn on screen and written to CREDIT.txt.`,
    'three.js is read from the skill folder on disk: if the skill folder moves, make the page again'].join('\n'));
}

function selfTest() {
  const ok = [], no = [], t = (name, f) => { let r = false; try { r = !!f() } catch { } (r ? ok : no).push(name) };
  const n = (id, lat, lon) => ({ type: 'node', id, lat, lon });
  const data = { centre: { lat: 10, lon: 20 }, radius: 200, elements: [n(1, 10, 20), n(2, 10.001, 20), n(3, 10.001, 20.001), n(4, 10, 20.001), n(5, 9.999, 19.999), n(6, 10.0012, 20.0012),
    { type: 'way', id: 7, nodes: [1, 2, 3, 4, 1], tags: { building: 'yes', 'building:levels': '2' } }, { type: 'way', id: 8, nodes: [5, 6], tags: { highway: 'primary' } }, { type: 'way', id: 9, nodes: [5, 1], tags: { highway: 'path' } }] };
  t('lat,lon parsed and checked', () => parseLatLon('51.5,-0.1').lat === 51.5 && (() => { try { parseLatLon('91,0') } catch (e) { return e instanceof Use } })());
  t('0.001 degree of latitude is about 111 m', () => Math.abs(project(10, 20)(10.001, 20)[1] + 111.2) < 0.2);
  t('heights: height tag, feet, levels, default', () => heightOf({ height: '20 m' }) === 20 && heightOf({ height: '10 ft' }) === 3.05 && heightOf({ 'building:levels': '4' }) === 12 && heightOf({}, 5) === 15);
  t('road classes', () => roadClass('motorway_link') === 'motorway' && roadClass('cycleway') === 'footway' && roadClass('platform') === null);
  t('multipolygon pieces join into a ring', () => rings([[1, 2], [3, 2], [3, 1]]).length === 1);
  t('query asks around the point', () => /around:800,1,2/.test(buildQuery(1, 2, 800)) && /building/.test(buildQuery(1, 2, 800)));
  t('plate: size, credit, two road widths', () => { const s = plateSvg(data, { size: [300, 400] }), w = k => +new RegExp(`class="road ${k}"[^>]*stroke-width="([\\d.]+)"`).exec(s)[1]; return /width="300" height="400"/.test(s) && s.includes(CREDIT) && w('primary') > w('footway') });
  t('blocks: a 2-level prism is 6 m tall', () => Math.max(...blocksObj(data).text.split('\n').filter(l => l.startsWith('v ')).map(l => +l.split(' ')[2])) === 6);
  t('every look has every colour', () => Object.values(PALETTES).every(p => ['bg', 'water', 'park', 'building', 'road', 'rail', 'text', 'accent', 'grid'].every(k => /^#[0-9a-f]{6}$/.test(p[k]))));
  // the voxel city, on a small made-up place: x east and z south in metres from the centre
  const mx = 6371008.8 * Math.PI / 180, nd = (id, x, z) => n(id, 10 - z / mx, 20 + x / (mx * Math.cos(10 * Math.PI / 180)));
  let nid = 1000; const els = [], sqr = (x1, z1, x2, z2, tags) => { const ids = [[x1, z1], [x2, z1], [x2, z2], [x1, z2]].map(([x, z]) => { els.push(nd(++nid, x, z)); return nid }); els.push({ type: 'way', id: ++nid, nodes: [...ids, ids[0]], tags }) };
  const ln = (pts, tags) => { const ids = pts.map(([x, z]) => { els.push(nd(++nid, x, z)); return nid }); els.push({ type: 'way', id: ++nid, nodes: ids, tags }) };
  sqr(-40, -40, -20, -20, { building: 'yes', 'building:levels': '4' }); sqr(20, -40, 40, -20, { building: 'yes', height: '24' });
  sqr(-40, 20, -10, 50, { building: 'yes', 'building:levels': '2', 'roof:shape': 'pyramidal' }); sqr(20, 20, 60, 60, { natural: 'water' });
  sqr(-100, -20, -60, 40, { leisure: 'park' }); ln([[-120, 80], [120, 80]], { highway: 'primary' }); ln([[0, -100], [0, -60]], { highway: 'footway' });
  const vd = { centre: { lat: 10, lon: 20 }, radius: 150, elements: els }, V = voxelize(vd, { size: 2, seed: 3 }), at = (x, z) => voxelAt(V, x, z);
  t('voxel: 4 levels = 6 voxels of 2 m, height 24 = 12, walls under a roof', () => at(-30, -30).top === 6 && at(30, -30).top === 12 && at(-30, -30).runs[0].cls === 'wall' && at(-30, -30).runs.at(-1).cls === 'roof');
  t('voxel: a pyramidal roof rises to the middle (only with roof:shape)', () => at(-25, 35).top > at(-39, 35).top && at(-39, 35).top >= 3 && voxelize(vd, { size: 2, seed: 3, roofs: false }) && voxelAt(voxelize(vd, { size: 2, seed: 3, roofs: false }), -25, 35).top === 3);
  t('voxel: water, park, road and path land in their cells', () => at(40, 40).ground === 'water' && at(-80, 30).ground === 'park' && at(0, 80).ground === 'road' && at(0, 95).ground === 'ground' && at(0, -80).ground === 'path' && at(0, 140).ground === 'ground' && at(149, 149).ground === 'none');
  t('voxel: trees stand in the park, none with --trees no', () => V.stats.trees > 0 && voxelize(vd, { size: 2, seed: 3, trees: false }).stats.trees === 0);
  t('voxel: the same seed gives the same grid, another seed another', () => JSON.stringify(voxelize(vd, { seed: 3 })) === JSON.stringify(V) && JSON.stringify(voxelize(vd, { seed: 4 })) !== JSON.stringify(V));
  { // the sea from coastlines: land on the left of the way, sea on the right; no coastline, no sea
    const cd = (lines, extra = []) => { let k = 5000; const e = []; for (const pts of lines) { const ids = pts.map(([x, z]) => { e.push(nd(++k, x, z)); return k }); e.push({ type: 'way', id: ++k, nodes: ids, tags: { natural: 'coastline' } }) } return { centre: { lat: 10, lon: 20 }, radius: 150, elements: [...e, ...extra] } };
    const diag = voxelize(cd([[[-160, 160], [0, 0], [160, -160]]]), { trees: false }), isl = voxelize(cd([[[-30, 30], [30, 30], [30, -30], [-30, -30], [-30, 30]]]), { trees: false }); // island drawn anticlockwise on a north-up map
    const cnt = (v, c) => { let m = 0; for (let k = 0; k < v.ground.length; k += 2) if (v.classes[v.ground[k]] === c) m += v.ground[k + 1]; return m };
    t('sea: a diagonal coastline makes sea on its right (south-east) only', () => voxelAt(diag, 80, 80).ground === 'water' && voxelAt(diag, 100, 20).ground === 'water' && voxelAt(diag, -80, -80).ground === 'ground' && voxelAt(diag, -20, -100).ground === 'ground' && Math.abs(cnt(diag, 'water') / (cnt(diag, 'water') + cnt(diag, 'ground')) - 0.5) < 0.05);
    t('sea: a closed island keeps land inside and sea outside', () => voxelAt(isl, 0, 0).ground === 'ground' && voxelAt(isl, 20, -20).ground === 'ground' && voxelAt(isl, 80, 0).ground === 'water' && voxelAt(isl, -100, 60).ground === 'water');
    t('sea: no coastline, no sea (only the mapped water)', () => cnt(voxelize(vd, { trees: false }), 'water') === cnt(voxelize({ ...vd, elements: vd.elements.filter(e => !(e.tags && e.tags.natural === 'water')) }, { trees: false }), 'water') + 400 && voxelAt(V, -100, 100).ground !== 'water');
    t('sea: the plate draws it too', () => /class="water sea"/.test(plateSvg(cd([[[-160, 160], [0, 0], [160, -160]]]), { size: [200, 200] })) && !/water sea/.test(plateSvg(vd, { size: [200, 200] })));
  }
  t('voxel: runs, not one entry per voxel', () => V.cols.length < V.stats.voxels * 3 && V.ground.length < V.n * V.n / 4);
  t('voxel: every look builds, snow lies on the roofs', () => Object.keys(VOX_LOOKS).every(l => voxelize(vd, { look: l }).n === 150) && voxelAt(voxelize(vd, { look: 'snow' }), -30, -30).runs.at(-1).cls === 'snow');
  const PO = camPath('orbit', V, { seconds: 12, height: 120 }), PL = camPath('line:10.0005,19.999>9.9995,20.001', V, { seconds: 10, height: 80 });
  t('flyover: the camera is a function of t alone, eased at both ends', () => { const d = (P, a, b) => Math.hypot(...camAt(P, a).pos.map((v, k) => v - camAt(P, b).pos[k])); return JSON.stringify(camAt(PL, 3.3)) === JSON.stringify(camAt(PL, 3.3)) && d(PL, 0, 0.1) < d(PL, 5, 5.1) / 10 && d(PO, 12, 11.9) < d(PO, 6, 6.1) / 10 && Math.abs(camAt(PL, 0).pos[1] - 80) < 1e-9 });
  t('flyover: the page keeps window.film = { seconds, ready, draw(t) }, bundled three.js and the credit', () => { const h = flyPage(V, PO, { w: 320, h: 180 }), m = /from '(file:[^']+)'/.exec(h); return /window\.film = \{ seconds: 12, ready: /.test(h) && /draw\(t\)/.test(h) && m && fs.existsSync(fileURLToPath(m[1])) && h.includes(CREDIT) && !/https?:\/\//.test(h.replace(/<!--[^]*?-->/g, '')) });
  t('flyover: params list valid entries and every live one changes the state', () => {
    const h = flyPage(V, PO, { w: 320, h: 180 }), cfg = JSON.parse(/CFG = (\{.*?\}), s = V\.size/.exec(h)[1]), ps = cfg.params, base = flyState(cfg.base, {});
    const valid = ps.length >= 3 && ps.length <= 6 && ps.every(p => p.name && p.label && ['number', 'choice', 'color', 'bool', 'text'].includes(p.type) && typeof p.live === 'boolean' && (p.type !== 'choice' || p.options.includes(p.value)) && (p.type !== 'number' || (p.value >= p.min && p.value <= p.max)) && (p.live || /set when made/.test(p.label)));
    const alt = p => p.type === 'choice' ? p.options.find(o => o !== p.value) : p.type === 'bool' ? !p.value : p.value + p.step * 4;
    const pose = st => JSON.stringify([camAt(st.path, 5), st.look, st.free]);
    return valid && /params: CFG\.params/.test(h) && /set\(p\)/.test(h) && ps.filter(p => p.live).every(p => pose(flyState(cfg.base, { [p.name]: alt(p) })) !== pose(base)) && pose(flyState(cfg.base, {})) === pose(base);
  });
  t('flyover: a bad path is refused', () => { try { camPath('spiral', V) } catch (e) { return e instanceof Use } });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'osmvox-')), me = fileURLToPath(import.meta.url);
  try {
    fs.writeFileSync(path.join(tmp, 'osm.json'), JSON.stringify(vd));
    const one = (re, ...a) => { const q = spawnSync(process.execPath, [me, ...a], { encoding: 'utf8' }), e = q.stderr.trim(); return q.status === 1 && re.test(e) && !e.includes('\n') };
    t('voxel and flyover: bad flags are refused in one line', () => one(/not a voxel look/, 'voxel', tmp, '--look', 'neon') && one(/voxel size/, 'voxel', tmp, '--size', '0') && one(/yes or no/, 'voxel', tmp, '--trees', 'maybe')
      && one(/is not a path/, 'flyover', tmp, '--out', path.join(tmp, 'f'), '--path', 'spiral') && one(/--out/, 'flyover', tmp) && one(/not a flag here/, 'voxel', tmp, '--shape', '1'));
    t('voxel and flyover: the commands write voxels.json, film.html, voxels.js and CREDIT.txt', () => spawnSync(process.execPath, [me, 'voxel', tmp], { encoding: 'utf8' }).status === 0 && spawnSync(process.execPath, [me, 'flyover', tmp, '--out', path.join(tmp, 'f'), '--size', '320x180'], { encoding: 'utf8' }).status === 0
      && ['voxels.json'].every(f => fs.existsSync(path.join(tmp, f))) && ['film.html', 'voxels.js', 'CREDIT.txt'].every(f => fs.existsSync(path.join(tmp, 'f', f))) && /OpenStreetMap contributors/.test(fs.readFileSync(path.join(tmp, 'f', 'CREDIT.txt'), 'utf8')));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
  if (no.length) { console.error(`osm self-check: ${no.length} failed: ${no.join('; ')}`); process.exit(1) }
  console.log(`osm self-check: ${ok.length} passed`);
}

const USE = 'node scripts/osm.mjs fetch <lat>,<lon> [--m 800] [--out <folder>] | plate <folder> [--look ink|paper|night|blueprint] [--size 1080x1920] | blocks <folder> [--default-levels 3] | voxel <folder> [--size 2] [--look day|dusk|night|snow] [--trees yes] [--roofs yes] [--out voxels.json] | flyover <folder> --out <film folder> [--seconds 12] [--size 1920x1080] [--path orbit] [--height 120] [--look day] | test';
if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const [cmd, ...rest] = process.argv.slice(2);
  try {
    if (cmd === 'fetch') await fetchOsm(rest); else if (cmd === 'plate') await plate(rest); else if (cmd === 'blocks') blocks(rest); else if (cmd === 'voxel') voxel(rest); else if (cmd === 'flyover') flyover(rest); else if (cmd === 'test') selfTest();
    else throw new Use(USE);
  } catch (e) { if (e instanceof Use) { console.error(e.message.trim().replace(/\.$/, '')); process.exit(e.code) } throw e }
}
