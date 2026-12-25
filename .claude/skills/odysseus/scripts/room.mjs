#!/usr/bin/env node
// A floor plan (plan.json) turned into a 3D room or house for DIY, house-tour and real-estate films and for laying out sets:
// walls with thickness and height, doors and windows cut into them, floors, ceilings, simple furniture, plain light.
// Free: three.js from the skill folder, no network, no credits.
//   node scripts/room.mjs example [--out plan.json]
//        a two-bedroom flat (10 x 8 m: living room, kitchen, hall, two bedrooms, bathroom, furnished) to start from
//   node scripts/room.mjs make <plan.json> --out <folder> [--camera walk|orbit|top|corner] [--rooms living,kitchen,...]
//        [--room "<name>"] [--seconds N] [--size 1920x1080] [--cut <m>] [--fov <deg>] [--sun <az>,<el>] [--seed N] [--interactive yes]
//        writes <folder>/film.html (window.film = { seconds, ready, draw(t), params, set }) and prints the render.mjs command.
//        walk: eye-height walk through the rooms (--rooms, names or the start of them, in order; else plan "walk"; else
//        every room from the entrance), each room visited once: it steps into a dead-end room, eases to a stop, looks and
//        backs out still facing the room; level camera (straight verticals, the real-estate rule); at most 28 s by default, --seconds sets the pace. orbit: the dollhouse view, walls cut at 1.5 m
//        with dark caps, one full turn (the last frame leads back into the first). top: straight down, north up, walls
//        cut at 1.2 m, a slow push. corner: a level wide shot from the corner of one room (--room, default the
//        largest) nearest its door, with a slow pan. The sun's shadow box is fitted round the whole set for the whole
//        shot. --interactive yes also writes <folder>/edit.html: the plan to edit by dragging wall corners (every wall
//        end and room corner on that spot moves with it), live checks, a 3D view, and Save (back to plan.json).
//   node scripts/room.mjs plan <plan.json> --out plan.svg [--furniture yes|no]
//        a clean labelled 2D plan: walls, door swings, windows, room names with floor area and size, chained
//        measurements along two sides, overall sizes, a scale bar and a north arrow
//   node scripts/room.mjs check <plan.json> [--json]
//        faults (exit 2): walls that don't meet or that cross, doors or windows that don't fit their wall or overlap,
//        openings taller than the wall, rooms with no door, room edges with no wall, furniture in a wall, furniture
//        overlapping, a door that hits furniture when it swings, the walk path through a wall. Notes (exit 0):
//        unusual sizes (doors 0.7-1.0 x 1.95-2.4 m, ceilings 2.3-3.0 m, corridors under 0.9 m), a walk passing close.
//   node scripts/room.mjs test [--no-browser]
// plan.json: metres, x east, y north, walls on their centre lines.
//   { "name": "Flat", "height": 2.6, "thickness": { "outer": 0.25, "inner": 0.12 }, "floor": "oak",
//     "paint": "#efebe4", "outside": "#d8d1c4", "sun": { "azimuth": 215, "elevation": 38 }, "seed": 1,
//     "walls": [ { "id": "w1", "from": [0, 0], "to": [10, 0] }, ...  (optional: thickness, height, free: true) ],
//     "doors": [ { "at": [5, 0], "width": 0.9, "into": "Hall", "hinge": "start", "kind": "single|double|sliding|opening" } ],
//     "windows": [ { "at": [2.2, 0], "width": 1.8, "height": 1.4, "sill": 0.8 } ],
//     "rooms": [ { "name": "Hall", "poly": [[4.4, 0], ...] } or { "name": "Kitchen", "rect": [x, y, w, d], "floor": "tile" } ],
//     "furniture": [ { "kind": "sofa", "at": [2, 4.07], "rotate": 180 } ],     front faces south at rotate 0, degrees anticlockwise
//     "walk": ["Hall", "Living room", ...] }
//   A door or window "at" is a point on (or within 0.3 m of) its wall, or "wall": "w3" with "at" metres from the wall's start.
//   Floors: oak, walnut, tile, stone, carpet, concrete. Furniture kinds: run example, or see KINDS below.
// three.js r170 is read from the copy bundled in the skill folder (scripts/three-path.mjs, as ocean.mjs and heart.mjs do):
// if the skill folder moves, make the page again.
// Built from (ideas only, our own code): laanlabs/openPlan3D (MIT): walls cut into pieces round their openings (below a
//   sill, above a lintel, between openings), baseboards stopping at doorways, rooms as polygons on wall centre lines, a
//   walkthrough at eye height. viettranx/3dviz-pro-max (MIT): clearances as geometry (door swings tested against
//   furniture), a section plane with capped cuts instead of deleted walls, the three-quarter rest view, a camera path
//   sampled by distance and a shadow box fitted to the shot (scripts/rig3d.mjs).
import './oops.js';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { arcTable, arcAt, trapezoid, fitShadow, restPose, shortFov } from './rig3d.mjs';
import { threePath, findThree, THREE_MISSING } from './three-path.mjs';

class Refuse extends Error { constructor(m, exit = 1) { super(m); this.exit = exit } }
const fail = (m, exit) => { throw new Refuse(m, exit) };
const here = path.dirname(fileURLToPath(import.meta.url));

export const EXAMPLE = {
  name: 'Two-bedroom flat', about: 'A 10 x 8 m flat: hall from the front door, living room, kitchen, two bedrooms and a bathroom off a small landing.',
  height: 2.6, thickness: { outer: 0.25, inner: 0.12 }, floor: 'oak', paint: '#efebe4', outside: '#d8d1c4', sun: { azimuth: 215, elevation: 38 }, seed: 1,
  walls: [
    { id: 'south', from: [0, 0], to: [10, 0] }, { id: 'east', from: [10, 0], to: [10, 8] }, { id: 'north', from: [10, 8], to: [0, 8] }, { id: 'west', from: [0, 8], to: [0, 0] },
    { id: 'hall-west', from: [4.4, 0], to: [4.4, 8] }, { id: 'hall-east', from: [5.6, 0], to: [5.6, 4.6] }, { id: 'living-north', from: [0, 4.6], to: [4.4, 4.6] },
    { id: 'kitchen-north', from: [5.6, 4.6], to: [10, 4.6] }, { id: 'bath-south', from: [4.4, 5.8], to: [7.2, 5.8] }, { id: 'bed2-west', from: [7.2, 4.6], to: [7.2, 8] }
  ],
  doors: [
    { name: 'front door', at: [5.0, 0], width: 0.9, into: 'Hall' }, { at: [4.4, 3.0], width: 0.9, into: 'Living room', hinge: 'end' },
    { at: [5.6, 2.4], width: 0.9, into: 'Kitchen', hinge: 'end' }, { at: [4.4, 5.2], width: 0.8, into: 'Bedroom 1', hinge: 'start' },
    { at: [5.8, 5.8], width: 0.8, into: 'Bathroom' }, { at: [7.2, 5.2], width: 0.8, into: 'Bedroom 2' }
  ],
  windows: [
    { at: [2.2, 0], width: 1.8, height: 1.4, sill: 0.8 }, { at: [8.0, 0], width: 1.4, height: 1.2, sill: 1.0 }, { at: [0, 2.3], width: 1.2, height: 1.4, sill: 0.8 },
    { at: [2.2, 8], width: 1.4, height: 1.3, sill: 0.9 }, { at: [5.8, 8], width: 0.6, height: 0.6, sill: 1.5 }, { at: [8.3, 8], width: 1.2, height: 1.3, sill: 0.9 }, { at: [10, 2.3], width: 1.0, height: 1.2, sill: 1.0 }
  ],
  rooms: [
    { name: 'Hall', poly: [[4.4, 0], [5.6, 0], [5.6, 4.6], [7.2, 4.6], [7.2, 5.8], [4.4, 5.8]], paint: '#d6cbb8' },
    { name: 'Living room', rect: [0, 0, 4.4, 4.6] }, { name: 'Kitchen', rect: [5.6, 0, 4.4, 4.6], floor: 'tile' },
    { name: 'Bedroom 1', rect: [0, 4.6, 4.4, 3.4], floor: 'carpet' }, { name: 'Bathroom', rect: [4.4, 5.8, 2.8, 2.2], floor: 'stone' },
    { name: 'Bedroom 2', rect: [7.2, 4.6, 2.8, 3.4], floor: 'carpet' }
  ],
  furniture: [
    { kind: 'sofa', at: [2.0, 4.07], rotate: 180 }, { kind: 'tv-unit', at: [2.0, 0.33] }, { kind: 'rug', at: [2.0, 2.4], size: [2.4, 1.7, 0.01] },
    { kind: 'coffee-table', at: [2.0, 2.4] }, { kind: 'armchair', at: [0.6, 2.4], rotate: 90 }, { kind: 'plant', at: [3.95, 0.45] }, { kind: 'picture', at: [4.475, 1.6], rotate: 90 },
    { kind: 'counter', at: [9.57, 2.0], size: [3.0, 0.6, 0.9], rotate: -90 }, { kind: 'fridge', at: [9.545, 3.9], rotate: -90 },
    { kind: 'table', at: [7.4, 1.25] }, { kind: 'chair', at: [7.05, 0.57], rotate: 180 }, { kind: 'chair', at: [7.75, 0.57], rotate: 180 },
    { kind: 'chair', at: [7.05, 1.93] }, { kind: 'chair', at: [7.75, 1.93] },
    { kind: 'bed', at: [2.0, 6.87] }, { kind: 'bedside', at: [0.95, 7.67] }, { kind: 'bedside', at: [3.05, 7.67] }, { kind: 'wardrobe', at: [0.43, 5.6], size: [1.4, 0.6, 2.0], rotate: 90 },
    { kind: 'bath', at: [5.315, 7.495] }, { kind: 'toilet', at: [6.75, 7.545] }, { kind: 'basin', at: [6.93, 6.45], rotate: -90 },
    { kind: 'bed', at: [9.42, 6.87], size: [0.9, 2.0, 0.5] }, { kind: 'desk', at: [8.0, 7.595], size: [1.0, 0.55, 0.75] }, { kind: 'chair', at: [8.0, 7.05], rotate: 180 },
    { kind: 'wardrobe', at: [9.27, 4.97], rotate: 180 }
  ],
  walk: ['Hall', 'Living room', 'Kitchen', 'Bedroom 1', 'Bathroom', 'Bedroom 2']
};

// ===================== the core: plain functions, also written into the pages as text =====================
function kinds() {
  return {
    bed: { size: [1.6, 2.0, 0.5], c: '#9fb0ad' }, sofa: { size: [2.0, 0.9, 0.85], c: '#7f8279' }, armchair: { size: [0.85, 0.85, 0.85], c: '#8a7a64' },
    table: { size: [1.4, 0.85, 0.75], c: '#8b6b4c' }, 'coffee-table': { size: [1.1, 0.6, 0.42], c: '#8b6b4c' }, desk: { size: [1.2, 0.6, 0.75], c: '#a07f5e' },
    chair: { size: [0.45, 0.5, 0.9], c: '#6b5a48' }, wardrobe: { size: [1.2, 0.6, 2.0], c: '#9a7656' }, counter: { size: [2.4, 0.6, 0.9], c: '#86978a' },
    fridge: { size: [0.6, 0.65, 1.8], c: '#dedede' }, bath: { size: [1.7, 0.75, 0.55], c: '#f2f2ef' }, toilet: { size: [0.4, 0.65, 0.75], c: '#f4f4f1' },
    basin: { size: [0.5, 0.4, 0.85], c: '#ddd6ca' }, 'tv-unit': { size: [1.6, 0.4, 0.5], c: '#5f554b' }, bookcase: { size: [0.8, 0.3, 1.8], c: '#8b6b4c' },
    bedside: { size: [0.45, 0.4, 0.5], c: '#8b6b4c' }, rug: { size: [2.0, 1.4, 0.01], c: '#b6a58c' }, plant: { size: [0.4, 0.4, 1.0], c: '#5d7a4e' },
    lamp: { size: [0.4, 0.4, 1.6], c: '#efe6d6' }, picture: { size: [0.7, 0.03, 0.5], c: '#5f7482' }, box: { size: [0.5, 0.5, 0.5], c: '#b9b2a6' }
  };
}
function floors() {
  return { oak: { c: '#b48c60', pitch: 1.2, p: 'planks' }, walnut: { c: '#6f5038', pitch: 1.2, p: 'planks' }, tile: { c: '#d8d4cc', pitch: 0.6, p: 'tiles' },
    stone: { c: '#c9c1b3', pitch: 0.4, p: 'tiles' }, carpet: { c: '#a39b8f', pitch: 1, p: 'noise' }, concrete: { c: '#aaa69f', pitch: 2, p: 'noise' } };
}
function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-12;
  const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2, c = Math.max(0, Math.min(1, t));
  return { d: Math.hypot(p[0] - a[0] - c * dx, p[1] - a[1] - c * dy), t, along: t * Math.sqrt(L2), line: Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / Math.sqrt(L2) };
}
function polyArea(poly) { let s = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; s += a[0] * b[1] - b[0] * a[1] } return s / 2 }
function inPoly(p, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
// a CCW polygon moved inwards edge by edge (dist[i] for the edge from poly[i] to poly[i+1])
function insetPoly(poly, dist) {
  const n = poly.length, lines = [];
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
    lines.push({ p: [a[0] + nx * dist[i], a[1] + ny * dist[i]], d: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] });
  }
  const out = [];
  for (let i = 0; i < n; i++) {
    const A = lines[(i + n - 1) % n], B = lines[i], den = A.d[0] * B.d[1] - A.d[1] * B.d[0];
    if (Math.abs(den) < 1e-9) { out.push(B.p.slice()); continue }
    const s = ((B.p[0] - A.p[0]) * B.d[1] - (B.p[1] - A.p[1]) * B.d[0]) / den;
    out.push([A.p[0] + A.d[0] * s, A.p[1] + A.d[1] * s]);
  }
  return out;
}
function furnRect(f) {
  const a = f.rotate * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), w = f.size[0] / 2, d = f.size[1] / 2;
  return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, y]) => [f.at[0] + x * c - y * s, f.at[1] + x * s + y * c]);
}

function resolvePlan(raw) {
  const bad = [], P = JSON.parse(JSON.stringify(raw || {})), K = kinds(), F = floors();
  const isNum = v => typeof v === 'number' && isFinite(v);
  const num = (v, name, lo, hi) => { if (!isNum(v) || v < lo || v > hi) bad.push(name + ' must be a number from ' + lo + ' to ' + hi + ', not ' + JSON.stringify(v)); return v };
  const pt = (v, name) => {
    if (!Array.isArray(v) || v.length !== 2 || !v.every(isNum)) { bad.push(name + ' must be [x, y] in metres, not ' + JSON.stringify(v)); return [0, 0] }
    if (Math.abs(v[0]) > 200 || Math.abs(v[1]) > 200) bad.push(name + ' ' + JSON.stringify(v) + ' is over 200 m out: the plan is in metres (2.4, not 240)');
    return v;
  };
  const col = (v, name) => { if (v !== undefined && !/^#[0-9a-f]{6}$/i.test(v)) bad.push(name + ' must be a colour like #e8e2d6, not ' + JSON.stringify(v)) };
  const known = (o, keys, name) => { if (!o || typeof o !== 'object' || Array.isArray(o)) { bad.push(name + ' must be an object'); return false } for (const k of Object.keys(o)) if (!keys.includes(k)) bad.push(name + ' has an unknown key "' + k + '" (it takes ' + keys.join(', ') + ')'); return true };
  if (!known(P, ['name', 'about', 'height', 'thickness', 'floor', 'paint', 'outside', 'sun', 'walls', 'doors', 'windows', 'rooms', 'furniture', 'walk', 'seed'], 'the plan')) throw new Error(bad.join('; '));
  P.name = String(P.name || 'Plan'); P.height = P.height === undefined ? 2.6 : P.height; num(P.height, 'height', 2, 6);
  const T = P.thickness === undefined ? {} : isNum(P.thickness) ? { outer: P.thickness, inner: P.thickness } : P.thickness;
  if (typeof T !== 'object') bad.push('thickness must be a number or { "outer": 0.25, "inner": 0.12 }');
  P.thickness = { outer: T.outer === undefined ? 0.25 : T.outer, inner: T.inner === undefined ? 0.12 : T.inner };
  num(P.thickness.outer, 'thickness.outer', 0.05, 1); num(P.thickness.inner, 'thickness.inner', 0.05, 1);
  P.floor = P.floor || 'oak'; if (!F[P.floor]) bad.push('floor "' + P.floor + '" is not one of ' + Object.keys(F).join(', '));
  P.paint = P.paint || '#efebe4'; P.outside = P.outside || '#d8d1c4'; col(P.paint, 'paint'); col(P.outside, 'outside');
  P.sun = Object.assign({ azimuth: 215, elevation: 38 }, P.sun || {}); num(P.sun.azimuth, 'sun.azimuth', -360, 360); num(P.sun.elevation, 'sun.elevation', 3, 89);
  P.seed = P.seed === undefined ? 1 : P.seed; if (!Number.isInteger(P.seed)) bad.push('seed must be a whole number');
  if (!Array.isArray(P.walls) || P.walls.length < 3) bad.push(Array.isArray(P.walls) || P.walls === undefined ? 'walls must be a list of at least 3 walls' : 'walls must be a list of walls, like [{ "from": [0, 0], "to": [4, 0] }], not ' + JSON.stringify(P.walls).slice(0, 40));
  const ids = new Set();
  (Array.isArray(P.walls) ? P.walls : []).forEach((w, i) => {
    const name = 'wall ' + (w && w.id ? '"' + w.id + '"' : i + 1);
    if (!known(w, ['id', 'from', 'to', 'thickness', 'height', 'free'], name)) return;
    w.id = String(w.id || 'w' + (i + 1)); if (ids.has(w.id)) bad.push('two walls are called "' + w.id + '"'); ids.add(w.id);
    pt(w.from, name + ' from'); pt(w.to, name + ' to');
    if (w.thickness !== undefined) num(w.thickness, name + ' thickness', 0.05, 1);
    if (w.height !== undefined) num(w.height, name + ' height', 0.3, 6);
    if (Array.isArray(w.from) && Array.isArray(w.to) && [w.from[0], w.from[1], w.to[0], w.to[1]].every(isNum) && Math.hypot(w.to[0] - w.from[0], w.to[1] - w.from[1]) < 0.05) bad.push(name + ' is shorter than 5 cm');
  });
  for (const k of ['doors', 'windows', 'rooms', 'furniture']) { if (P[k] === undefined || P[k] === null) P[k] = []; else if (!Array.isArray(P[k])) { bad.push(k + ' must be a list, like [{ ... }], not ' + JSON.stringify(P[k]).slice(0, 40)); P[k] = [] } }
  const where = (o, name) => {
    if (o.wall !== undefined && !ids.has(String(o.wall))) bad.push(name + ': there is no wall "' + o.wall + '"');
    if (o.at === undefined) { if (o.wall === undefined) bad.push(name + ' needs "at": a point on its wall, or "wall" and "at" in metres from its start') }
    else if (Array.isArray(o.at)) pt(o.at, name + ' at'); else if (!isNum(o.at) || o.wall === undefined) bad.push(name + ' at must be [x, y], or a number of metres with "wall"');
  };
  P.doors.forEach((d, i) => {
    const name = 'door ' + (d && d.name ? '"' + d.name + '"' : i + 1);
    if (!known(d, ['name', 'wall', 'at', 'width', 'height', 'kind', 'hinge', 'into', 'open'], name)) return;
    d.kind = d.kind || 'single'; if (!['single', 'double', 'sliding', 'opening'].includes(d.kind)) bad.push(name + ' kind must be single, double, sliding or opening');
    d.width = d.width === undefined ? (d.kind === 'double' ? 1.4 : d.kind === 'sliding' ? 1.6 : 0.9) : d.width; num(d.width, name + ' width', 0.3, 6);
    d.height = d.height === undefined ? 2.1 : d.height; num(d.height, name + ' height', 1, 5);
    d.hinge = d.hinge || 'start'; if (!['start', 'end'].includes(d.hinge)) bad.push(name + ' hinge must be start or end (the end of its wall the hinge is nearer)');
    d.open = d.open === undefined ? 90 : d.open; num(d.open, name + ' open', 0, 180);
    where(d, name);
  });
  P.windows.forEach((w, i) => {
    const name = 'window ' + (w && w.name ? '"' + w.name + '"' : i + 1);
    if (!known(w, ['name', 'wall', 'at', 'width', 'height', 'sill'], name)) return;
    w.width = w.width === undefined ? 1.2 : w.width; w.height = w.height === undefined ? 1.2 : w.height; w.sill = w.sill === undefined ? 0.9 : w.sill;
    num(w.width, name + ' width', 0.2, 10); num(w.height, name + ' height', 0.2, 5); num(w.sill, name + ' sill', 0, 4); where(w, name);
  });
  const names = new Set();
  P.rooms.forEach((r, i) => {
    const name = 'room ' + (r && r.name ? '"' + r.name + '"' : i + 1);
    if (!known(r, ['name', 'poly', 'rect', 'floor', 'ceiling', 'paint'], name)) return;
    col(r.paint, name + ' paint'); r.paint = r.paint || P.paint;
    if (!r.name) bad.push(name + ' needs a name'); r.name = String(r.name || 'Room ' + (i + 1));
    if (names.has(r.name)) bad.push('two rooms are called "' + r.name + '"'); names.add(r.name);
    if (r.rect) { if (!Array.isArray(r.rect) || r.rect.length !== 4 || !r.rect.every(isNum) || r.rect[2] <= 0 || r.rect[3] <= 0) bad.push(name + ' rect must be [x, y, width, depth]'); else { const [x, y, w, d] = r.rect; r.poly = [[x, y], [x + w, y], [x + w, y + d], [x, y + d]] } delete r.rect }
    if (!Array.isArray(r.poly) || r.poly.length < 3) { bad.push(name + ' needs "poly": [[x, y], ...] (3 corners or more) or "rect": [x, y, width, depth]'); r.poly = [[0, 0], [1, 0], [1, 1]] }
    r.poly.forEach((p, k) => pt(p, name + ' corner ' + (k + 1)));
    if (polyArea(r.poly) < 0) r.poly.reverse();
    r.floor = r.floor || P.floor; if (!F[r.floor]) bad.push(name + ' floor "' + r.floor + '" is not one of ' + Object.keys(F).join(', '));
    r.ceiling = r.ceiling === undefined ? P.height : r.ceiling; num(r.ceiling, name + ' ceiling', 1.8, 6);
  });
  P.furniture.forEach((f, i) => {
    const name = (f && f.name) || (f && f.kind ? f.kind + ' ' + (i + 1) : 'furniture ' + (i + 1));
    if (!known(f, ['kind', 'name', 'at', 'size', 'rotate', 'colour', 'lift'], name)) return;
    f.kind = f.kind || 'box'; if (!K[f.kind]) bad.push(name + ': kind "' + f.kind + '" is not one of ' + Object.keys(K).join(', '));
    f.name = name; pt(f.at, name + ' at');
    f.size = f.size || (K[f.kind] || K.box).size.slice(); if (!Array.isArray(f.size) || f.size.length !== 3 || !f.size.every(v => isNum(v) && v > 0 && v < 20)) { bad.push(name + ' size must be [width, depth, height] in metres'); f.size = [0.5, 0.5, 0.5] }
    f.rotate = f.rotate === undefined ? 0 : f.rotate; num(f.rotate, name + ' rotate', -360, 360);
    f.lift = f.lift === undefined ? (f.kind === 'picture' ? 1.3 : 0) : f.lift; num(f.lift, name + ' lift', 0, 4); col(f.colour, name + ' colour');
  });
  if (P.walk !== undefined) { if (!Array.isArray(P.walk) || !P.walk.length) bad.push('walk must be a list of room names'); else for (const n of P.walk) if (!names.has(String(n))) bad.push('walk names "' + n + '", which is not a room') }
  if (bad.length) throw new Error(bad.join('; '));
  return P;
}

// the plan with everything worked out: wall directions, sides, ends, openings, rooms, passages
function analyse(raw) {
  const P = resolvePlan(raw), TOL = 0.02;
  const rooms = P.rooms.map(r => ({ name: r.name, poly: r.poly, floor: r.floor, ceiling: r.ceiling, paint: r.paint }));
  const roomAt = p => { for (const r of rooms) if (inPoly(p, r.poly)) return r.name; return null };
  const walls = P.walls.map(w => {
    const L = Math.hypot(w.to[0] - w.from[0], w.to[1] - w.from[1]), u = [(w.to[0] - w.from[0]) / L, (w.to[1] - w.from[1]) / L], n = [-u[1], u[0]];
    let one = 0, two = 0, left = 0, right = 0;
    for (let k = 1; k < 8; k++) {
      const m = [w.from[0] + u[0] * L * k / 8, w.from[1] + u[1] * L * k / 8];
      const a = roomAt([m[0] + n[0] * 0.08, m[1] + n[1] * 0.08]), b = roomAt([m[0] - n[0] * 0.08, m[1] - n[1] * 0.08]);
      if (a && b) two++; else if (a || b) { one++; if (a) left++; else right++ }
    }
    const outer = one > two;
    return { id: w.id, from: w.from, to: w.to, L, u, n, outer, outside: outer ? (left >= right ? 'right' : 'left') : null, free: !!w.free,
      t: w.thickness !== undefined ? w.thickness : outer ? P.thickness.outer : P.thickness.inner, height: w.height !== undefined ? w.height : P.height, openings: [] };
  });
  const byId = Object.fromEntries(walls.map(w => [w.id, w]));
  // the ends: each runs into the walls it meets by half their thickness, so corners close
  for (const w of walls) for (const end of [0, 1]) {
    const E = end ? w.to : w.from; let ext = 0, meets = [];
    for (const o of walls) if (o !== w && segDist(E, o.from, o.to).d < TOL) { ext = Math.max(ext, o.t / 2); meets.push(o.id) }
    w['ext' + end] = ext; w['meets' + end] = meets;
  }
  const place = (o, kind, i) => {
    let w = o.wall !== undefined ? byId[String(o.wall)] : null, along;
    if (Array.isArray(o.at)) {
      if (!w) { let best = 0.3; for (const c of walls) { const s = segDist(o.at, c.from, c.to); if (s.d < best && s.t > -0.01 && s.t < 1.01) { best = s.d; w = c } } }
      if (w) along = segDist(o.at, w.from, w.to).along;
    } else if (w) along = o.at === undefined ? w.L / 2 : o.at;
    const label = (kind === 'door' ? 'door ' : 'window ') + (o.name ? '"' + o.name + '"' : i + 1);
    return { w, along, label };
  };
  const doors = [], windows = [], lost = [];
  P.doors.forEach((d, i) => {
    const { w, along, label } = place(d, 'door', i);
    if (!w) { lost.push({ what: label, at: d.at }); return }
    const p = [w.from[0] + w.u[0] * along, w.from[1] + w.u[1] * along];
    const left = roomAt([p[0] + w.n[0] * 0.2, p[1] + w.n[1] * 0.2]), right = roomAt([p[0] - w.n[0] * 0.2, p[1] - w.n[1] * 0.2]);
    let side = d.into === 'left' ? 1 : d.into === 'right' ? -1 : d.into ? (d.into === left ? 1 : d.into === right ? -1 : 0) : (left && !right ? 1 : right && !left ? -1 : 1);
    const o = { type: 'door', label, name: d.name || null, kind: d.kind, wall: w.id, along, width: d.width, z0: 0, z1: d.height, hinge: d.hinge, open: d.open, side, into: d.into || null, p, left, right };
    if (d.into && !['left', 'right'].includes(d.into) && side === 0) { o.badInto = d.into; o.side = 1 }
    doors.push(o); w.openings.push(o);
  });
  P.windows.forEach((x, i) => {
    const { w, along, label } = place(x, 'window', i);
    if (!w) { lost.push({ what: label, at: x.at }); return }
    const o = { type: 'window', label, wall: w.id, along, width: x.width, z0: x.sill, z1: x.sill + x.height, p: [w.from[0] + w.u[0] * along, w.from[1] + w.u[1] * along] };
    windows.push(o); w.openings.push(o);
  });
  for (const w of walls) w.openings.sort((a, b) => a.along - b.along);
  // rooms: which wall backs each edge, the inner outline, area, a clear spot to stand
  const furniture = P.furniture.map(f => Object.assign({}, f, { colour: f.colour || (kinds()[f.kind] || kinds().box).c, rect: furnRect(f), floorItem: f.size[2] < 0.05 }));
  for (const r of rooms) {
    r.edges = r.poly.map((a, i) => {
      const b = r.poly[(i + 1) % r.poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let cover = 0, t = 0, ids = [];
      for (const w of walls) {
        if (segDist(a, w.from, w.to).line > TOL || segDist(b, w.from, w.to).line > TOL) continue;
        const s0 = segDist(a, w.from, w.to).along, s1 = segDist(b, w.from, w.to).along, lo = Math.max(0, Math.min(s0, s1)), hi = Math.min(w.L, Math.max(s0, s1));
        if (hi - lo > 1e-6) { cover += hi - lo; t = Math.max(t, w.t); ids.push(w.id) }
      }
      return { a, b, L, cover: Math.min(cover, L), t, walls: ids };
    });
    r.inner = insetPoly(r.poly, r.edges.map(e => e.cover > 0.5 * e.L ? e.t / 2 : 0));
    r.area = polyArea(r.inner);
    const xs = r.inner.map(p => p[0]), ys = r.inner.map(p => p[1]);
    r.box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    r.rect = r.inner.length === 4 && r.inner.every((p, i) => { const q = r.inner[(i + 1) % 4]; return Math.abs(p[0] - q[0]) < 1e-6 || Math.abs(p[1] - q[1]) < 1e-6 });
    let cx = 0, cy = 0; for (const p of r.inner) { cx += p[0]; cy += p[1] } r.centroid = [cx / r.inner.length, cy / r.inner.length];
    // the spot to stand in: clear of walls and furniture, near the middle
    const solid = furniture.filter(f => !f.floorItem && inPoly(f.at, r.poly));
    let best = null;
    for (let x = r.box[0] + 0.05; x < r.box[2]; x += 0.1) for (let y = r.box[1] + 0.05; y < r.box[3]; y += 0.1) {
      const q = [x, y]; if (!inPoly(q, r.inner)) continue;
      let clear = Infinity;
      for (let i = 0; i < r.inner.length; i++) clear = Math.min(clear, segDist(q, r.inner[i], r.inner[(i + 1) % r.inner.length]).d);
      for (const f of solid) { if (inPoly(q, f.rect)) { clear = -1; break } for (let i = 0; i < 4; i++) clear = Math.min(clear, segDist(q, f.rect[i], f.rect[(i + 1) % 4]).d) }
      const score = Math.min(clear, 0.9) - 0.25 * Math.hypot(x - r.centroid[0], y - r.centroid[1]) / Math.sqrt(Math.max(r.area, 1));
      if (!best || score > best.score) best = { q, score, clear };
    }
    r.spot = best ? best.q : r.centroid.slice(); r.spotClear = best ? best.clear : 0;
    r.label = (inPoly(r.centroid, r.inner) ? r.centroid : r.spot).slice();
  }
  // passages: doors, and edges two rooms share with no wall (open plan)
  const passages = [];
  for (const d of doors) if (d.kind !== undefined) { const w = byId[d.wall]; passages.push({ via: d.label, door: d, a: d.right, b: d.left, p: d.p, n: w.n, width: d.width, wall: w.id }) }
  rooms.forEach((r, i) => r.edges.forEach(e => {
    if (e.cover > 0.5 * e.L) return;
    for (const s of rooms.slice(i + 1)) for (const f of s.edges) {
      if (segDist(f.a, e.a, e.b).line > TOL || segDist(f.b, e.a, e.b).line > TOL) continue;
      const s0 = segDist(f.a, e.a, e.b).along, s1 = segDist(f.b, e.a, e.b).along, lo = Math.max(0, Math.min(s0, s1)), hi = Math.min(e.L, Math.max(s0, s1));
      if (hi - lo < 0.6) continue;
      const u = [(e.b[0] - e.a[0]) / e.L, (e.b[1] - e.a[1]) / e.L], m = (lo + hi) / 2, p = [e.a[0] + u[0] * m, e.a[1] + u[1] * m];
      e.open = s.name; f.open = r.name;
      passages.push({ via: 'the open side between ' + r.name + ' and ' + s.name, a: r.name, b: s.name, p, n: [u[1], -u[0]], width: hi - lo, wall: null });
    }
  }));
  const pts = walls.flatMap(w => [w.from, w.to]);
  const tMax = Math.max(...walls.map(w => w.t)) / 2;
  const bounds = [Math.min(...pts.map(p => p[0])) - tMax, Math.min(...pts.map(p => p[1])) - tMax, Math.max(...pts.map(p => p[0])) + tMax, Math.max(...pts.map(p => p[1])) + tMax];
  return { plan: P, walls, byId, doors, windows, lost, rooms, furniture, passages, bounds, height: Math.max(...walls.map(w => w.height)) };
}

// the solid pieces of a wall round its openings: [{ a, b, z0, z1 }] along the wall (a and b in metres from its start)
function wallPieces(w) {
  const lo = -w.ext0, hi = w.L + w.ext1;
  const holes = w.openings.map(o => ({ l: o.along - o.width / 2, r: o.along + o.width / 2, b: o.z0, t: Math.min(o.z1, w.height) }));
  const edges = [...new Set([lo, hi, ...holes.flatMap(h => [h.l, h.r]).filter(x => x > lo && x < hi)])].sort((a, b) => a - b);
  const out = [];
  for (let i = 1; i < edges.length; i++) {
    const l = edges[i - 1], r = edges[i], hs = holes.filter(h => h.l < r - 1e-9 && h.r > l + 1e-9).sort((a, b) => a.b - b.b);
    let bottom = 0; const add = (z0, z1) => { if (z1 - z0 > 1e-4) out.push({ a: l, b: r, z0, z1 }) };
    for (const h of hs) { if (h.b > bottom) add(bottom, h.b); bottom = Math.max(bottom, h.t) }
    add(bottom, w.height);
  }
  // join neighbours with the same heights, so a plain wall is one piece
  const merged = [];
  for (const p of out) { const q = merged.find(m => Math.abs(m.b - p.a) < 1e-9 && m.z0 === p.z0 && m.z1 === p.z1); if (q) q.b = p.b; else merged.push(Object.assign({}, p)) }
  return merged;
}

// the walk: rooms in order, through doors and open sides, turning round in dead ends; points in plan metres
function walkRoute(M, order) {
  const R = Object.fromEntries(M.rooms.map(r => [r.name, r])), notes = [];
  if (!M.rooms.length) return { points: [], notes: ['there are no rooms to walk through'], rooms: [] };
  const links = name => M.passages.filter(q => q.a === name || q.b === name);
  const other = (q, name) => q.a === name ? q.b : q.a;
  const entrance = M.passages.find(q => (q.a === null) !== (q.b === null) && q.door);
  const first = order && order.length ? order[0] : entrance ? (entrance.a || entrance.b) : M.rooms[0].name;
  let want = order && order.length ? order.slice() : [];
  if (!want.length) { const seen = new Set(), go = n => { if (!n || seen.has(n)) return; seen.add(n); want.push(n); for (const q of links(n)) go(other(q, n)) }; go(first); for (const r of M.rooms) if (!seen.has(r.name)) notes.push(r.name + ' cannot be reached from ' + first) }
  // the shortest chain of passages between two rooms
  const hop = (from, to) => {
    const prev = { [from]: null }, queue = [from];
    while (queue.length) { const n = queue.shift(); if (n === to) break; for (const q of links(n)) { const m = other(q, n); if (m && !(m in prev)) { prev[m] = { q, n }; queue.push(m) } } }
    if (!(to in prev)) return null;
    const chain = []; for (let n = to; prev[n]; n = prev[n].n) chain.unshift({ q: prev[n].q, to: n });
    return chain;
  };
  const solid = M.furniture.filter(f => !f.floorItem);
  const clearAt = q => {
    let c = Infinity;
    for (const w of M.walls) { const s = segDist(q, w.from, w.to); if (s.t > -0.05 && s.t < 1.05) c = Math.min(c, s.d - w.t / 2) }
    for (const f of solid) { if (inPoly(q, f.rect)) return -1; for (let i = 0; i < 4; i++) c = Math.min(c, segDist(q, f.rect[i], f.rect[(i + 1) % 4]).d) }
    return c;
  };
  // how far to step through a passage into a room: half the clear depth, 0.3 to 0.8 m
  const depth = (q, dir) => { let k = 0.3; while (k < 1.6 && clearAt([q.p[0] + q.n[0] * dir * (k + 0.1), q.p[1] + q.n[1] * dir * (k + 0.1)]) > 0.25) k += 0.1; return Math.max(0.3, Math.min(0.8, k / 2 + 0.15)) };
  const sideOf = (q, name) => q.b === name ? 1 : -1;
  const approach = (q, name) => { const s = sideOf(q, name), k = depth(q, s); return [q.p[0] + q.n[0] * s * k, q.p[1] + q.n[1] * s * k] };
  const steps = [{ room: first, via: null }];
  for (let i = 1; i < want.length; i++) {
    const chain = hop(steps[steps.length - 1].room, want[i]);
    if (!chain) { notes.push('no way from ' + steps[steps.length - 1].room + ' to ' + want[i]); continue }
    for (const c of chain) steps.push({ room: c.to, via: c.q });
  }
  // tags ride with the points: stop (ease to a halt and hold), lookStart / lookEnd (from here to there the eye stays on target)
  const pts = [], tags = [], wanted = new Set(want), done = new Set(), put = (p, tag) => { pts.push(p); tags.push(tag || {}) };
  if (entrance && first === (entrance.a || entrance.b) && !(order && order.length && order[0] !== first)) {
    const s = sideOf(entrance, first);
    put([entrance.p[0] - entrance.n[0] * s * 0.7, entrance.p[1] - entrance.n[1] * s * 0.7]); put(entrance.p.slice()); put(approach(entrance, first));
    steps[0].via = entrance;
  }
  for (let i = 0; i < steps.length; i++) {
    const st = steps[i], r = R[st.room], into = st.via, out = steps[i + 1] ? steps[i + 1].via : null; let dead = false;
    if (wanted.has(st.room) && !done.has(st.room)) {
      done.add(st.room);
      if (into && out === into) {
        // a dead end: step in through the door, ease to a stop, look, and back out still facing the room
        // (turning round inside a small room fills the frame with a blank wall)
        // step in no further than leaves 1.7 m of room in front (a small room is seen from its doorway), at most 1.4 m
        const s = sideOf(into, st.room), n = [into.n[0] * s, into.n[1] * s]; let A = approach(into, st.room), I = null, deep = 0;
        while (deep < 8 && inPoly([into.p[0] + n[0] * (deep + 0.1), into.p[1] + n[1] * (deep + 0.1)], r.poly)) deep += 0.1;
        const kmax = Math.max(0.3, Math.min(1.4, deep - 1.7));
        for (let k = 0.6; k <= kmax + 1e-9; k += 0.1) { const q = [into.p[0] + n[0] * k, into.p[1] + n[1] * k]; if (!inPoly(q, r.inner) || clearAt(q) < 0.4) break; I = q }
        if (!I) { const k = Math.min(kmax, 0.45); I = [into.p[0] + n[0] * k, into.p[1] + n[1] * k] }
        const kA = (A[0] - into.p[0]) * n[0] + (A[1] - into.p[1]) * n[1], kI = (I[0] - into.p[0]) * n[0] + (I[1] - into.p[1]) * n[1];
        if (kA > kI - 0.2) { A = [into.p[0] + n[0] * Math.max(0.1, kI - 0.25), into.p[1] + n[1] * Math.max(0.1, kI - 0.25)]; pts[pts.length - 1] = A.slice() }
        // look at what is in the room (the middle of its furniture), else across its middle
        const g = [r.centroid[0] - into.p[0], r.centroid[1] - into.p[1]], gl = Math.hypot(g[0], g[1]) || 1, stuff = solid.filter(f => inPoly(f.at, r.poly));
        const top = stuff.length ? stuff.reduce((s, f) => s + f.lift + f.size[2], 0) / stuff.length : 1.0;
        const target = stuff.length ? [stuff.reduce((s, f) => s + f.at[0], 0) / stuff.length, stuff.reduce((s, f) => s + f.at[1], 0) / stuff.length] : [r.centroid[0] + g[0] / gl, r.centroid[1] + g[1] / gl];
        if (!pts.length) put(A.slice());
        // the eye turns to the room from the hall side of its door, so it already looks in while it steps through
        Object.assign(tags[Math.max(0, tags.length - 3)], { lookStart: true, target, top });
        put(I.slice(), { stop: true }); put(A.slice()); dead = A;
      } else {
        const C = r.spot, L0 = pts[pts.length - 1], nx = out ? approach(out, st.room) : null;
        // a room's middle that lies past the next door is skipped: walking on to it and back is a hairpin, and turning round
        // in a hall fills the frame with the wall beside it
        const back = L0 && nx && (() => { const v1 = [C[0] - L0[0], C[1] - L0[1]], v2 = [nx[0] - C[0], nx[1] - C[1]], l1 = Math.hypot(...v1), l2 = Math.hypot(...v2); return l1 > 0.05 && l2 > 0.05 && (v1[0] * v2[0] + v1[1] * v2[1]) < -0.5 * l1 * l2 })();
        if (!back && (!pts.length || Math.hypot(L0[0] - C[0], L0[1] - C[1]) > 0.4)) put(C.slice());
      }
    }
    // out of a dead end, the eye stays on the room until the camera stands outside its door, then it stops and turns there
    if (out) { const s = out; put(dead ? dead.slice() : approach(s, st.room)); put(s.p.slice()); put(approach(s, steps[i + 1].room), dead ? { lookEnd: true, turn: true } : null) }
  }
  const clean = [], ctags = [];
  pts.forEach((p, i) => {
    if (clean.length && Math.hypot(p[0] - clean[clean.length - 1][0], p[1] - clean[clean.length - 1][1]) <= 0.05) { Object.assign(ctags[ctags.length - 1], tags[i]); return }
    clean.push(p.map(v => Math.round(v * 1000) / 1000)); ctags.push(Object.assign({}, tags[i]));
  });
  return { points: clean, tags: ctags, notes, rooms: [...new Set(steps.map(s => s.room))], order: want };
}

// how far the eye sees from q along heading a: to the nearest wall piece standing at eye height (door openings are open), at most 8 m
function sightAt(segs, q, a) {
  const dx = Math.cos(a), dy = Math.sin(a); let best = 8;
  for (const [A, B, half] of segs) {
    const ex = B[0] - A[0], ey = B[1] - A[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue;
    const s = ((A[0] - q[0]) * ey - (A[1] - q[1]) * ex) / den, u = ((A[0] - q[0]) * dy - (A[1] - q[1]) * dx) / den;
    if (s > 0 && u >= 0 && u <= 1) best = Math.min(best, Math.max(0, s - half));
  }
  return best;
}
// the walk worked out once: the route, its curve, where it stops, where the eye holds on a room, which way it turns, its timing.
// Speed eases to a halt at each stop and at both ends. Holds are in seconds: 0.8 s looking into a dead end, and outside its
// door as long as the turn takes at 75 degrees a second, turning the way that keeps a long view (down the hall, not into the
// wall beside the door). The film is the plan's seconds, or by default the time at 0.75 m/s plus the holds, at most 28 s.
function walkPlan(M, order, seconds, eye) {
  const route = walkRoute(M, order), P = route.points.length > 1 ? route.points : [M.rooms[0].spot, [M.rooms[0].spot[0] + 0.01, M.rooms[0].spot[1]]];
  const T = arcTable(P), per = 48, dAt = i => T.cum[Math.min(T.cum.length - 1, i * per)], E = eye || 1.55, RATE = 90 * Math.PI / 180;
  const segs = []; for (const w of M.walls) for (const pc of wallPieces(w)) if (pc.z0 <= E && pc.z1 >= E) segs.push([[w.from[0] + w.u[0] * pc.a, w.from[1] + w.u[1] * pc.a], [w.from[0] + w.u[0] * pc.b, w.from[1] + w.u[1] * pc.b], w.t / 2]);
  const stops = [], holds = [], looks = [], turns = []; let open = null;
  (route.tags || []).forEach((tg, i) => {
    const d = dAt(i);
    if (tg.stop) { stops.push(d); holds.push([d, 0.6]) }
    if (tg.lookEnd && open) {
      looks.push({ d0: open.d0, d1: d, target: open.target, top: open.top });
      if (tg.turn) {
        // turn to face where the eye goes next: the next room's look if it starts within 1.6 m, else the next point on the way
        const H = P[i]; let nx = null; for (let j = i + 1; j < P.length; j++) { if (Math.hypot(P[j][0] - H[0], P[j][1] - H[1]) > 1.6) break; if (route.tags[j].lookStart) { nx = route.tags[j].target; break } }
        if (!nx) for (let j = i + 1; j < P.length; j++) if (Math.hypot(P[j][0] - H[0], P[j][1] - H[1]) > 0.5) { nx = P[j]; break }
        if (nx) {
          const a0 = Math.atan2(open.target[1] - H[1], open.target[0] - H[0]), a1 = Math.atan2(nx[1] - H[1], nx[0] - H[0]), short = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)), long = short > 0 ? short - 2 * Math.PI : short + 2 * Math.PI;
          const view = sw => { let m = 8; for (let k = 1; k < 8; k++) m = Math.min(m, sightAt(segs, H, a0 + sw * k / 8)); return m };
          const vs = view(short), vl = view(long), sw = (vs >= 1.6 || vs >= vl) ? short : long;
          stops.push(d); holds.push([d, Math.abs(sw) / RATE + 0.3]); turns.push({ d, way: Math.sign(sw) });
        }
      }
      open = null;
    }
    if (tg.lookStart) open = { d0: d, target: tg.target, top: tg.top };
  });
  stops.sort((x, y) => x - y); holds.sort((x, y) => x[0] - y[0]);
  // moving time in metres at top speed 1, then holds added in seconds once the length is known
  const h = 0.01, ends = [0, ...stops, T.length], mv = [[0, 0]]; let um = 0;
  for (let d = 0; d < T.length - 1e-9; d += h) { const d1 = Math.min(T.length, d + h); let m = Infinity; for (const s of ends) m = Math.min(m, Math.abs((d + d1) / 2 - s)); um += (d1 - d) / Math.max(0.12, Math.min(1, Math.sqrt(m / 0.6))); mv.push([d1, um]) }
  let Hs = holds.reduce((s, x) => s + x[1], 0);
  const natural = Math.max(4, Math.round(Math.min(28, um / 0.75 + Hs) * 10) / 10), secs = seconds || natural;
  const shrink = Hs > secs * 0.6 ? secs * 0.6 / Hs : 1; Hs *= shrink;
  const U = um / (1 - Hs / secs), ds = [0], ts = [0]; let k = 0, extra = 0;
  for (let j = 1; j < mv.length; j++) {
    ds.push(mv[j][0]); ts.push(mv[j][1] + extra);
    while (k < holds.length && holds[k][0] <= mv[j][0] + 1e-9) { if (holds[k][0] > mv[j - 1][0] - 1e-9) { extra += holds[k][1] * shrink * U / secs; ds.push(mv[j][0]); ts.push(mv[j][1] + extra) } k++ }
  }
  return { route, T, stops, looks, turns, segs, ds, ts, U: ts[ts.length - 1], seconds: secs, natural };
}
// where the walk passes close to a wall or furniture (sampled every 10 cm)
function walkClearance(M, table) {
  const solid = M.furniture.filter(f => !f.floorItem), hits = {};
  for (let d = 0; d <= table.length; d += 0.1) {
    const q = arcAt(table, d);
    for (const w of M.walls) {
      const s = segDist(q, w.from, w.to); if (s.t < -0.1 || s.t > 1.1) continue;
      const along = s.along; if (along < -w.ext0 || along > w.L + w.ext1) continue;
      if (w.openings.some(o => o.type === 'door' && along > o.along - o.width / 2 + 0.05 && along < o.along + o.width / 2 - 0.05)) continue;
      const gap = s.line - w.t / 2;
      if (gap < 0.2 && (!hits[w.id] || gap < hits[w.id].gap)) hits[w.id] = { what: 'wall ' + w.id, gap, at: q.map(v => Math.round(v * 100) / 100) };
    }
    for (const f of solid) {
      let gap = Infinity; if (inPoly(q, f.rect)) gap = -0.01; else for (let i = 0; i < 4; i++) gap = Math.min(gap, segDist(q, f.rect[i], f.rect[(i + 1) % 4]).d);
      if (gap < 0.15 && (!hits[f.name] || gap < hits[f.name].gap)) hits[f.name] = { what: 'the ' + f.name, gap, at: q.map(v => Math.round(v * 100) / 100) };
    }
  }
  return Object.values(hits);
}

function checkPlan(M) {
  const F = [], N = [], r2 = v => Math.round(v * 100) / 100, P2 = p => '[' + r2(p[0]) + ', ' + r2(p[1]) + ']';
  const TOL = 0.02;
  for (const l of M.lost) F.push(l.what + ' at ' + P2(l.at) + ' is not on any wall (nothing within 0.3 m): put "at" on a wall centre line');
  // walls that don't meet, cross or overlap
  for (const w of M.walls) for (const end of [0, 1]) {
    if (w.free || w['meets' + end].length) continue;
    const E = end ? w.to : w.from; let near = null;
    for (const o of M.walls) if (o !== w) { const s = segDist(E, o.from, o.to); if (!near || s.d < near.d) near = { d: s.d, o, q: [o.from[0] + (o.to[0] - o.from[0]) * Math.max(0, Math.min(1, s.t)), o.from[1] + (o.to[1] - o.from[1]) * Math.max(0, Math.min(1, s.t))] } }
    F.push('wall ' + w.id + ' ' + (end ? 'end' : 'start') + ' ' + P2(E) + ' meets no wall' + (near && near.d < 0.6 ? ': it misses ' + near.o.id + ' by ' + r2(near.d) + ' m; move it to ' + P2(near.q) : '; join it to a wall, or mark it "free": true'));
  }
  M.walls.forEach((a, i) => M.walls.slice(i + 1).forEach(b => {
    const d1 = [a.to[0] - a.from[0], a.to[1] - a.from[1]], d2 = [b.to[0] - b.from[0], b.to[1] - b.from[1]], den = d1[0] * d2[1] - d1[1] * d2[0];
    if (Math.abs(den) < 1e-9) {
      if (segDist(b.from, a.from, a.to).line > TOL || segDist(b.to, a.from, a.to).line > TOL) return;
      const s0 = segDist(b.from, a.from, a.to).along, s1 = segDist(b.to, a.from, a.to).along, lap = Math.min(a.L, Math.max(s0, s1)) - Math.max(0, Math.min(s0, s1));
      if (lap > 0.05) F.push('walls ' + a.id + ' and ' + b.id + ' lie on top of each other for ' + r2(lap) + ' m: delete one or shorten it');
      return;
    }
    const s = ((b.from[0] - a.from[0]) * d2[1] - (b.from[1] - a.from[1]) * d2[0]) / den, t = ((b.from[0] - a.from[0]) * d1[1] - (b.from[1] - a.from[1]) * d1[0]) / den;
    const m1 = TOL / a.L, m2 = TOL / b.L;
    if (s > m1 && s < 1 - m1 && t > m2 && t < 1 - m2) F.push('walls ' + a.id + ' and ' + b.id + ' cross at ' + P2([a.from[0] + d1[0] * s, a.from[1] + d1[1] * s]) + ' without a joint: split both there');
  }));
  // openings
  for (const w of M.walls) {
    const lo = w.ext0 + 0.05, hi = w.L - w.ext1 - 0.05;
    w.openings.forEach((o, i) => {
      const l = o.along - o.width / 2, r = o.along + o.width / 2;
      if (o.width > hi - lo + 1e-9) F.push(o.label + ' (' + r2(o.width) + ' m wide) is wider than wall ' + w.id + ', which has ' + r2(Math.max(0, hi - lo)) + ' m clear between its corners');
      else if (l < lo - 1e-9 || r > hi + 1e-9) F.push(o.label + ' runs ' + r2(Math.max(lo - l, r - hi)) + ' m past the corner of wall ' + w.id + ': move its centre to ' + P2([w.from[0] + w.u[0] * Math.min(Math.max(o.along, lo + o.width / 2), hi - o.width / 2), w.from[1] + w.u[1] * Math.min(Math.max(o.along, lo + o.width / 2), hi - o.width / 2)]));
      const nx = w.openings[i + 1];
      if (nx && nx.along - nx.width / 2 < r + 0.1) F.push(o.label + ' and ' + nx.label + ' overlap on wall ' + w.id + ' (they need 0.1 m of wall between them)');
      if (o.z1 > w.height - 0.1 + 1e-9) F.push(o.label + ' is ' + r2(o.z1) + ' m to its top, but wall ' + w.id + ' is ' + r2(w.height) + ' m: it needs 0.1 m of wall above it');
      if (o.type === 'door') {
        if (o.badInto) F.push(o.label + ' opens "into" ' + o.badInto + ', which is on neither side of it (' + (o.left || 'outside') + ' / ' + (o.right || 'outside') + ')');
        const single = o.kind === 'single' || o.kind === 'opening';
        if (single && (o.width < 0.7 || o.width > 1.0)) N.push(o.label + ' is ' + r2(o.width) + ' m wide; house doors are 0.7 to 1.0 m (0.9 is usual)');
        if (o.z1 < 1.95 || o.z1 > 2.4) N.push(o.label + ' is ' + r2(o.z1) + ' m tall; house doors are 1.95 to 2.4 m (2.1 is usual)');
        if (!o.left && !o.right) F.push(o.label + ' has no room on either side');
      } else {
        if (!w.outer) N.push(o.label + ' is in an inside wall (' + w.id + ')');
        if (o.z0 < 0.3) N.push(o.label + ' has a sill of ' + r2(o.z0) + ' m: a floor-length window, or a slip?');
      }
    });
  }
  // rooms
  for (const r of M.rooms) {
    const ways = M.passages.filter(q => q.a === r.name || q.b === r.name);
    if (!ways.length) F.push(r.name + ' has no door');
    for (const e of r.edges) if (e.cover < e.L - 0.05 && !e.open && e.L - e.cover > 0.05) F.push(r.name + ': ' + r2(e.L - e.cover) + ' m of its side from ' + P2(e.a) + ' to ' + P2(e.b) + ' has no wall and no room beyond it');
    if (r.ceiling < 2.3 || r.ceiling > 3.0) N.push(r.name + ' ceiling ' + r2(r.ceiling) + ' m; homes are 2.3 to 3.0 m (2.4 to 2.7 usual)');
    const short = Math.min(r.box[2] - r.box[0], r.box[3] - r.box[1]);
    if (short < 0.9) N.push(r.name + ' is ' + r2(short) + ' m across at its narrowest: a corridor needs 0.9 m');
    if (r.area < 1.5) N.push(r.name + ' is only ' + r2(r.area) + ' m2');
  }
  // furniture: in a wall, overlapping, in a door's swing (clearances as geometry)
  const solid = M.furniture.filter(f => !f.floorItem), K = kinds();
  const sample = f => { const pts = [], R = f.rect; for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) { const a = R[i], b = R[(i + 1) % 4]; pts.push([a[0] + (b[0] - a[0]) * k / 5, a[1] + (b[1] - a[1]) * k / 5]) } pts.push(f.at); return pts };
  for (const f of M.furniture) {
    if (!M.rooms.some(r => inPoly(f.at, r.poly))) F.push('the ' + f.name + ' at ' + P2(f.at) + ' is in no room');
    let worst = null;
    for (const w of M.walls) for (const q of sample(f)) {
      const s = segDist(q, w.from, w.to); if (s.along < -w.ext0 || s.along > w.L + w.ext1) continue;
      const into = w.t / 2 - s.line; if (into > 0.01 && (!worst || into > worst.into)) worst = { into, w };
    }
    if (worst) F.push('the ' + f.name + ' runs ' + r2(worst.into) + ' m into wall ' + worst.w.id);
    const def = (K[f.kind] || K.box).size;
    if (f.kind !== 'box' && f.kind !== 'rug' && f.kind !== 'counter' && f.size.some((v, i) => v > def[i] * 1.6 || v < def[i] * 0.4)) N.push('the ' + f.name + ' is ' + f.size.map(r2).join(' x ') + ' m; a usual ' + f.kind + ' is ' + def.join(' x ') + ' m');
  }
  solid.forEach((a, i) => solid.slice(i + 1).forEach(b => {
    let deep = 0; for (const q of sample(a)) if (inPoly(q, b.rect)) { let d = Infinity; for (let k = 0; k < 4; k++) d = Math.min(d, segDist(q, b.rect[k], b.rect[(k + 1) % 4]).d); deep = Math.max(deep, d) }
    for (const q of sample(b)) if (inPoly(q, a.rect)) { let d = Infinity; for (let k = 0; k < 4; k++) d = Math.min(d, segDist(q, a.rect[k], a.rect[(k + 1) % 4]).d); deep = Math.max(deep, d) }
    if (deep > 0.02 && !(a.lift >= b.lift + b.size[2] || b.lift >= a.lift + a.size[2])) F.push('the ' + a.name + ' and the ' + b.name + ' overlap by ' + r2(deep) + ' m');
  }));
  for (const d of M.doors) {
    if (d.kind === 'opening') continue;
    for (const leaf of doorLeaves(M, d)) {
      const hit = new Set(), front = new Set();
      for (let a = 0; a <= 90; a += 6) for (let k = 1; k <= 6; k++) {
        const ang = a * Math.PI / 180, q = [leaf.h[0] + (leaf.u[0] * Math.cos(ang) + leaf.s[0] * Math.sin(ang)) * leaf.w * k / 6, leaf.h[1] + (leaf.u[1] * Math.cos(ang) + leaf.s[1] * Math.sin(ang)) * leaf.w * k / 6];
        for (const f of solid) if (f.lift < 1.9 && inPoly(q, f.rect)) hit.add(f.name);
      }
      for (const s of [1, -1]) for (let k = 1; k <= 6; k++) for (const m of [-0.35, 0, 0.35]) {
        const q = [d.p[0] + leaf.n[0] * s * k * 0.1 + leaf.wu[0] * m * d.width, d.p[1] + leaf.n[1] * s * k * 0.1 + leaf.wu[1] * m * d.width];
        for (const f of solid) if (!hit.has(f.name) && inPoly(q, f.rect)) front.add(f.name);
      }
      for (const n of hit) F.push(d.label + ' hits the ' + n + ' when it swings open (a ' + r2(leaf.w) + ' m leaf, 90 degrees)');
      for (const n of front) N.push('the ' + n + ' stands within 0.6 m of ' + d.label + ': no room to step through');
    }
  }
  return { faults: F, notes: N };
}
// the leaves of a door: hinge point h, closed direction u, swing direction s, leaf width w (plan metres)
function doorLeaves(M, d) {
  const w = M.byId[d.wall], s = [w.n[0] * d.side, w.n[1] * d.side], face = w.t / 2;
  const at = k => [w.from[0] + w.u[0] * k + s[0] * face, w.from[1] + w.u[1] * k + s[1] * face];
  const base = { s, n: w.n, wu: w.u };
  if (d.kind === 'double') return [Object.assign({ h: at(d.along - d.width / 2), u: w.u, w: d.width / 2 }, base), Object.assign({ h: at(d.along + d.width / 2), u: [-w.u[0], -w.u[1]], w: d.width / 2 }, base)];
  if (d.kind === 'sliding') return [];
  return [d.hinge === 'end' ? Object.assign({ h: at(d.along + d.width / 2), u: [-w.u[0], -w.u[1]], w: d.width }, base) : Object.assign({ h: at(d.along - d.width / 2), u: w.u, w: d.width }, base)];
}

// a clean labelled plan as SVG text
function planSvg(M, opt) {
  const o = opt || {}, S = o.scale || 56, m = 96, [x0, y0, x1, y1] = M.bounds;
  const W = Math.round((x1 - x0) * S + 2 * m), H = Math.round((y1 - y0) * S + 2 * m + 24);
  const X = x => +(m + (x - x0) * S).toFixed(1), Y = y => +(m + 24 + (y1 - y) * S).toFixed(1), r2 = v => (Math.round(v * 100) / 100).toFixed(2);
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/[<]/g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const poly = (pts, attr) => '<polygon points="' + pts.map(p => X(p[0]) + ',' + Y(p[1])).join(' ') + '" ' + attr + '/>';
  const line = (a, b, attr) => '<line x1="' + X(a[0]) + '" y1="' + Y(a[1]) + '" x2="' + X(b[0]) + '" y2="' + Y(b[1]) + '" ' + attr + '/>';
  const FL = floors(), tint = c => { const n = parseInt(c.slice(1), 16), mix = k => Math.round(((n >> k) & 255) * 0.22 + 255 * 0.78); return 'rgb(' + mix(16) + ',' + mix(8) + ',' + mix(0) + ')' };
  const out = ['<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" font-family="Helvetica, Arial, sans-serif">',
    '<rect width="' + W + '" height="' + H + '" fill="#ffffff"/>', '<text x="' + m + '" y="34" font-size="20" font-weight="600" fill="#222">' + esc(M.plan.name) + '</text>'];
  for (const r of M.rooms) out.push(poly(r.poly, 'fill="' + tint(FL[r.floor].c) + '" stroke="none"'));
  if (o.furniture !== false) for (const f of M.furniture) out.push(poly(f.rect, f.floorItem ? 'fill="none" stroke="#b9b1a4" stroke-width="1" stroke-dasharray="4 3"' : 'fill="#f7f5f1" stroke="#8f887d" stroke-width="1.2"'));
  // walls cut at 1.2 m: every opening is a gap
  for (const w of M.walls) {
    const holes = w.openings.map(q => [q.along - q.width / 2, q.along + q.width / 2]).sort((a, b) => a[0] - b[0]);
    let a = -w.ext0; const segs = [];
    for (const h of holes) { if (h[0] > a) segs.push([a, h[0]]); a = Math.max(a, h[1]) }
    if (w.L + w.ext1 > a) segs.push([a, w.L + w.ext1]);
    for (const [p, q] of segs) {
      const A = [w.from[0] + w.u[0] * p, w.from[1] + w.u[1] * p], B = [w.from[0] + w.u[0] * q, w.from[1] + w.u[1] * q], h = w.t / 2;
      out.push(poly([[A[0] + w.n[0] * h, A[1] + w.n[1] * h], [B[0] + w.n[0] * h, B[1] + w.n[1] * h], [B[0] - w.n[0] * h, B[1] - w.n[1] * h], [A[0] - w.n[0] * h, A[1] - w.n[1] * h]], 'fill="#2f2d2a"'));
    }
    for (const q of w.openings) {
      const A = [w.from[0] + w.u[0] * (q.along - q.width / 2), w.from[1] + w.u[1] * (q.along - q.width / 2)], B = [w.from[0] + w.u[0] * (q.along + q.width / 2), w.from[1] + w.u[1] * (q.along + q.width / 2)], h = w.t / 2;
      if (q.type === 'window') for (const k of [h, 0, -h]) out.push(line([A[0] + w.n[0] * k, A[1] + w.n[1] * k], [B[0] + w.n[0] * k, B[1] + w.n[1] * k], 'stroke="#2f2d2a" stroke-width="' + (k ? 1.2 : 2) + '"'));
      else if (q.kind === 'sliding') { const s = q.side; for (const k of [0.25, 0.55]) out.push(line([A[0] + w.n[0] * h * k * s + w.u[0] * (k > 0.4 ? q.width * 0.45 : 0), A[1] + w.n[1] * h * k * s + w.u[1] * (k > 0.4 ? q.width * 0.45 : 0)], [B[0] + w.n[0] * h * k * s - w.u[0] * (k > 0.4 ? 0 : q.width * 0.45), B[1] + w.n[1] * h * k * s - w.u[1] * (k > 0.4 ? 0 : q.width * 0.45)], 'stroke="#2f2d2a" stroke-width="2"')) }
      else if (q.kind !== 'opening') for (const lf of doorLeaves(M, q)) {
        const tip = [lf.h[0] + lf.s[0] * lf.w, lf.h[1] + lf.s[1] * lf.w], shut = [lf.h[0] + lf.u[0] * lf.w, lf.h[1] + lf.u[1] * lf.w];
        const sweep = (lf.u[0] * lf.s[1] - lf.u[1] * lf.s[0]) > 0 ? 0 : 1;
        out.push(line(lf.h, tip, 'stroke="#2f2d2a" stroke-width="2"'));
        out.push('<path d="M' + X(tip[0]) + ' ' + Y(tip[1]) + ' A' + (lf.w * S).toFixed(1) + ' ' + (lf.w * S).toFixed(1) + ' 0 0 ' + sweep + ' ' + X(shut[0]) + ' ' + Y(shut[1]) + '" fill="none" stroke="#6f6a63" stroke-width="1" stroke-dasharray="3 2"/>');
      }
    }
  }
  for (const r of M.rooms) {
    const [lx, ly] = r.label, size = r.rect ? r2(r.box[2] - r.box[0]) + ' x ' + r2(r.box[3] - r.box[1]) + ' m' : '';
    out.push('<text x="' + X(lx) + '" y="' + (Y(ly) - 4) + '" font-size="14" font-weight="600" text-anchor="middle" fill="#222">' + esc(r.name) + '</text>');
    out.push('<text x="' + X(lx) + '" y="' + (Y(ly) + 13) + '" font-size="11.5" text-anchor="middle" fill="#555">' + (Math.round(r.area * 10) / 10).toFixed(1) + ' m²' + (size ? ' · ' + size : '') + '</text>');
  }
  // chained measurements along the south and west sides, overall sizes to the outside faces
  const tick = (x, y, vertical) => vertical ? '<line x1="' + (x - 5) + '" y1="' + (y + 5) + '" x2="' + (x + 5) + '" y2="' + (y - 5) + '" stroke="#444" stroke-width="1"/>' : '<line x1="' + (x - 5) + '" y1="' + (y + 5) + '" x2="' + (x + 5) + '" y2="' + (y - 5) + '" stroke="#444" stroke-width="1"/>';
  const tO = Math.max(...M.walls.map(w => w.t)) / 2, cx0 = x0 + tO, cy0 = y0 + tO, cx1 = x1 - tO, cy1 = y1 - tO;
  const onLine = (k, v) => [...new Set(M.walls.flatMap(w => [w.from, w.to]).filter(p => Math.abs(p[k] - v) < 0.03).map(p => Math.round(p[1 - k] * 1000) / 1000))].sort((a, b) => a - b);
  const chain = (vals, k) => {
    const res = [];
    if (k === 0) { // along the south side: x values, drawn below
      const yA = Y(y0) + 30, yB = Y(y0) + 58;
      res.push('<line x1="' + X(vals[0]) + '" y1="' + yA + '" x2="' + X(vals[vals.length - 1]) + '" y2="' + yA + '" stroke="#444" stroke-width="1"/>');
      vals.forEach((v, i) => { res.push(tick(X(v), yA)); if (i) res.push('<text x="' + ((X(v) + X(vals[i - 1])) / 2) + '" y="' + (yA - 5) + '" font-size="11" text-anchor="middle" fill="#333">' + r2(v - vals[i - 1]) + '</text>') });
      res.push('<line x1="' + X(x0) + '" y1="' + yB + '" x2="' + X(x1) + '" y2="' + yB + '" stroke="#444" stroke-width="1"/>', tick(X(x0), yB), tick(X(x1), yB), '<text x="' + ((X(x0) + X(x1)) / 2) + '" y="' + (yB - 5) + '" font-size="11.5" font-weight="600" text-anchor="middle" fill="#222">' + r2(x1 - x0) + '</text>');
    } else { // along the west side: y values, drawn to the left
      const xA = X(x0) - 30, xB = X(x0) - 58;
      res.push('<line x1="' + xA + '" y1="' + Y(vals[0]) + '" x2="' + xA + '" y2="' + Y(vals[vals.length - 1]) + '" stroke="#444" stroke-width="1"/>');
      vals.forEach((v, i) => { res.push(tick(xA, Y(v), true)); if (i) { const yy = (Y(v) + Y(vals[i - 1])) / 2; res.push('<text x="' + (xA - 5) + '" y="' + yy + '" font-size="11" text-anchor="middle" fill="#333" transform="rotate(-90 ' + (xA - 5) + ' ' + yy + ')">' + r2(v - vals[i - 1]) + '</text>') } });
      const yy = (Y(y0) + Y(y1)) / 2;
      res.push('<line x1="' + xB + '" y1="' + Y(y0) + '" x2="' + xB + '" y2="' + Y(y1) + '" stroke="#444" stroke-width="1"/>', tick(xB, Y(y0), true), tick(xB, Y(y1), true), '<text x="' + (xB - 5) + '" y="' + yy + '" font-size="11.5" font-weight="600" text-anchor="middle" fill="#222" transform="rotate(-90 ' + (xB - 5) + ' ' + yy + ')">' + r2(y1 - y0) + '</text>');
    }
    return res;
  };
  const sx = onLine(1, cy0), wy = onLine(0, cx0);
  if (sx.length > 1) out.push(...chain(sx, 0)); if (wy.length > 1) out.push(...chain(wy, 1));
  // scale bar and north arrow
  const bx = X(x1) - 3 * S, by = H - 22;
  for (let i = 0; i < 3; i++) out.push('<rect x="' + (bx + i * S) + '" y="' + (by - 6) + '" width="' + S + '" height="6" fill="' + (i % 2 ? '#fff' : '#333') + '" stroke="#333" stroke-width="1"/>');
  for (let i = 0; i <= 3; i++) out.push('<text x="' + (bx + i * S) + '" y="' + (by + 11) + '" font-size="10" text-anchor="middle" fill="#333">' + i + (i === 3 ? ' m' : '') + '</text>');
  const nx = W - 40, ny = 46;
  out.push('<path d="M' + nx + ' ' + (ny - 18) + ' L' + (nx + 8) + ' ' + (ny + 8) + ' L' + nx + ' ' + (ny + 3) + ' L' + (nx - 8) + ' ' + (ny + 8) + ' Z" fill="#333"/>', '<text x="' + nx + '" y="' + (ny + 22) + '" font-size="12" font-weight="600" text-anchor="middle" fill="#333">N</text>');
  out.push('<text x="' + m + '" y="' + (H - 14) + '" font-size="10" fill="#777">Metres. Chains measure wall centres; the bold line is overall, to the outside faces.</text>');
  if (o.handles) for (const c of o.handles) out.push('<circle class="h" data-k="' + c.k + '" cx="' + X(c.p[0]) + '" cy="' + Y(c.p[1]) + '" r="7" fill="#e5533d" fill-opacity="0.85" stroke="#fff" stroke-width="2" style="cursor:move"/>');
  out.push('</svg>');
  return { svg: out.join('\n'), W, H, X, Y, S, m, x0, y1 };
}

// ===================== the 3D page (written into film.html and edit.html as text) =====================
function buildWorld(THREE, M, st) {
  const scene = new THREE.Scene(), V = (x, y, z) => new THREE.Vector3(x, z, -y), FL = floors(), rnd0 = mulberry(M.plan.seed * 7919 + 17);
  scene.background = new THREE.Color('#dfe5e8');
  const cut = st.cut > 0 ? st.cut : null, inside = !cut;
  const mat = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: new THREE.Color(c), roughness: 0.88, metalness: 0 }, o || {}));
  const paint = mat(M.plan.paint, { roughness: 0.93 }), outside = mat(M.plan.outside, { roughness: 0.95 }), capM = mat('#35312d', { roughness: 1 }), trim = mat('#f1eee8', { roughness: 0.6 }), paints = {};
  const add = (geo, m, pos, rotY, shadow) => { const me = new THREE.Mesh(geo, m); me.position.copy(pos); if (rotY) me.rotation.y = rotY; me.castShadow = shadow !== false; me.receiveShadow = true; scene.add(me); return me };
  // a box standing on z0 in plan space: centre (x, y), along direction ang (radians), size len x dep x ht, clipped at the cut
  const box = (x, y, z0, len, dep, ht, ang, m, keep) => {
    let z1 = z0 + ht; if (cut && !keep) { if (z0 >= cut) return null; z1 = Math.min(z1, cut) }
    if (z1 - z0 < 1e-4) return null;
    return add(new THREE.BoxGeometry(len, z1 - z0, dep), m, V(x, y, (z0 + z1) / 2), ang);
  };
  const tex = (kind, colour, seed) => {
    const F = FL[kind], c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), rnd = mulberry(seed), px = 512 / F.pitch;
    const base = new THREE.Color(colour), hsl = {}; base.getHSL(hsl);
    const shade = k => { const q = new THREE.Color().setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l * k))); return '#' + q.getHexString() };
    g.fillStyle = colour; g.fillRect(0, 0, 512, 512);
    if (F.p === 'planks') {
      const rows = Math.round(F.pitch / 0.15), hgt = 512 / rows;
      for (let r = 0; r < rows; r++) { let x = -rnd() * 512; while (x < 512) { const L = (0.5 + rnd() * 0.9) * px; for (const dx of [0, 512]) { g.fillStyle = shade(0.86 + rnd() * 0.24); g.fillRect(x - dx, r * hgt, L, hgt) } g.fillStyle = 'rgba(40,25,10,0.35)'; g.fillRect(((x % 512) + 512) % 512, r * hgt, 1.5, hgt); x += L } }
      g.globalAlpha = 0.07; for (let i = 0; i < 900; i++) { g.fillStyle = rnd() < 0.5 ? '#2a1a0c' : '#ffffff'; g.fillRect(rnd() * 512, Math.floor(rnd() * rows) * hgt + rnd() * hgt, 20 + rnd() * 80, 1) } g.globalAlpha = 1;
      for (let r = 0; r <= rows; r++) { g.fillStyle = 'rgba(40,25,10,0.45)'; g.fillRect(0, r * hgt - 1, 512, 1.5) }
    } else if (F.p === 'tiles') {
      g.globalAlpha = 0.18; for (let i = 0; i < 3000; i++) { g.fillStyle = rnd() < 0.5 ? '#ffffff' : '#000000'; g.fillRect(rnd() * 512, rnd() * 512, 2, 2) } g.globalAlpha = 1;
      g.fillStyle = shade(0.8); g.fillRect(0, 0, 512, 4); g.fillRect(0, 0, 4, 512);
    } else { g.globalAlpha = 0.12; for (let i = 0; i < 26000; i++) { g.fillStyle = rnd() < 0.5 ? '#ffffff' : '#000000'; g.fillRect(rnd() * 512, rnd() * 512, 1.5, 1.5) } g.globalAlpha = 1 }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / F.pitch, 1 / F.pitch); t.anisotropy = 8; return t;
  };
  // ground and floors
  const ground = add(new THREE.PlaneGeometry(160, 160), mat('#b4b3a4', { roughness: 1 }), V((M.bounds[0] + M.bounds[2]) / 2, (M.bounds[1] + M.bounds[3]) / 2, -0.01), 0, false); ground.rotation.x = -Math.PI / 2;
  M.rooms.forEach((r, i) => {
    const sh = new THREE.Shape(r.poly.map(p => new THREE.Vector2(p[0], p[1]))), F = FL[r.floor];
    const fl = add(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ map: tex(r.floor, F.c, M.plan.seed * 101 + i), roughness: F.p === 'planks' ? 0.62 : F.p === 'tiles' ? 0.4 : 0.95 }), V(0, 0, 0), 0, false);
    fl.rotation.x = -Math.PI / 2;
    if (inside) {
      const ce = add(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color: '#f6f4ef', roughness: 0.95, side: THREE.DoubleSide, emissive: '#f3efe8', emissiveIntensity: 0.42 }), V(0, 0, r.ceiling), 0, true); ce.rotation.x = -Math.PI / 2;
      const lamp = new THREE.PointLight('#fff1de', st.lamp, 0, 2); lamp.position.copy(V(r.label[0], r.label[1], r.ceiling - 0.3)); scene.add(lamp);
      add(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 24), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff4e2', emissiveIntensity: 1 }), V(r.label[0], r.label[1], r.ceiling - 0.03), 0, false);
    }
  });
  if (inside) { const b = M.bounds; add(new THREE.BoxGeometry(b[2] - b[0], 0.25, b[3] - b[1]), mat('#8f8a84'), V((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, M.height + 0.16), 0, true) }
  // walls: pieces round the openings, baseboards on the room sides, dark caps where the section cuts them
  for (const w of M.walls) {
    // each face takes the paint of the room on its side (box face 4 looks to the wall's right, -n; face 5 to its left, +n)
    const ang = Math.atan2(w.u[1], w.u[0]), inM = paint, side = (k, s) => { const q = [w.from[0] + w.u[0] * k + w.n[0] * s * (w.t / 2 + 0.1), w.from[1] + w.u[1] * k + w.n[1] * s * (w.t / 2 + 0.1)], r = M.rooms.find(x => inPoly(q, x.poly)); return r && r.paint !== M.plan.paint ? (paints[r.paint] || (paints[r.paint] = mat(r.paint, { roughness: 0.93 }))) : paint };
    for (const pc of wallPieces(w)) {
      let z1 = pc.z1; const capped = cut && z1 > cut; if (cut) { if (pc.z0 >= cut) continue; z1 = Math.min(z1, cut) }
      const mid = (pc.a + pc.b) / 2, cx = w.from[0] + w.u[0] * mid, cy = w.from[1] + w.u[1] * mid;
      const right = w.outside === 'right' ? outside : side(mid, -1), left = w.outside === 'left' ? outside : side(mid, 1);
      add(new THREE.BoxGeometry(pc.b - pc.a, z1 - pc.z0, w.t), [inM, inM, capped ? capM : inM, inM, right, left], V(cx, cy, (pc.z0 + z1) / 2), ang);
      if (pc.z0 === 0 && z1 > 0.1) for (const s of [1, -1]) {
        if ((s === 1 && w.outside === 'left') || (s === -1 && w.outside === 'right')) continue;
        const a = pc.a, b = pc.b, m2 = (a + b) / 2;
        box(w.from[0] + w.u[0] * m2 + w.n[0] * s * (w.t / 2 + 0.006), w.from[1] + w.u[1] * m2 + w.n[1] * s * (w.t / 2 + 0.006), 0, b - a, 0.012, 0.08, ang, trim);
      }
    }
    for (const o of w.openings) {
      const P = k => [w.from[0] + w.u[0] * k, w.from[1] + w.u[1] * k];
      if (o.type === 'window') {
        const fr = mat('#f3f1ec', { roughness: 0.5 }), W = o.width, z0 = o.z0, z1 = Math.min(o.z1, w.height), d = 0.07;
        for (const k of [-1, 1]) { const p = P(o.along + k * (W / 2 - 0.025)); box(p[0], p[1], z0, 0.05, d, z1 - z0, ang, fr) }
        const p = P(o.along); box(p[0], p[1], z0, W, d, 0.05, ang, fr); box(p[0], p[1], z1 - 0.05, W, d, 0.05, ang, fr);
        if (W > 1.0) box(p[0], p[1], z0, 0.04, d, z1 - z0, ang, fr);
        const gl = box(p[0], p[1], z0 + 0.05, W - 0.1, 0.01, z1 - z0 - 0.1, ang, new THREE.MeshStandardMaterial({ color: '#b7cbd3', roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false }));
        if (gl) gl.castShadow = false;
        if (w.outside) { const s = w.outside === 'right' ? 1 : -1; box(p[0] + w.n[0] * s * (w.t / 2 + 0.04), p[1] + w.n[1] * s * (w.t / 2 + 0.04), z0 - 0.03, W + 0.1, 0.12, 0.03, ang, trim) }
      } else {
        const W = o.width, z1 = Math.min(o.z1, w.height), dep = w.t + 0.03;
        for (const k of [-1, 1]) { const p = P(o.along + k * (W / 2 + 0.035)); box(p[0], p[1], 0, 0.07, dep, z1 + 0.07, ang, trim) }
        const p = P(o.along); box(p[0], p[1], z1, W + 0.14, dep, 0.07, ang, trim);
        const leafM = mat('#ebe7df', { roughness: 0.55 }), knob = mat('#8d8a84', { roughness: 0.35, metalness: 1 });
        if (o.kind === 'sliding') { const s = o.side, q = P(o.along + W * 0.42); box(q[0] + w.n[0] * s * (w.t / 2 + 0.03), q[1] + w.n[1] * s * (w.t / 2 + 0.03), 0, W * 0.52, 0.04, z1 - 0.01, ang, leafM) }
        for (const lf of (o.kind === 'opening' ? [] : doorLeaves(M, o))) {
          const a = o.open * Math.PI / 180, dir = [lf.u[0] * Math.cos(a) + lf.s[0] * Math.sin(a), lf.u[1] * Math.cos(a) + lf.s[1] * Math.sin(a)];
          const c = [lf.h[0] + dir[0] * lf.w / 2 + lf.s[0] * 0.02, lf.h[1] + dir[1] * lf.w / 2 + lf.s[1] * 0.02], la = Math.atan2(dir[1], dir[0]);
          box(c[0], c[1], 0.01, lf.w - 0.02, 0.04, z1 - 0.02, la, leafM);
          const k = [lf.h[0] + dir[0] * (lf.w - 0.08), lf.h[1] + dir[1] * (lf.w - 0.08)], nn = [-dir[1], dir[0]];
          for (const s of [1, -1]) box(k[0] + nn[0] * s * 0.045 + lf.s[0] * 0.02, k[1] + nn[1] * s * 0.045 + lf.s[1] * 0.02, 1.0, 0.12, 0.025, 0.025, la, knob);
        }
      }
    }
  }
  // furniture: simple boxes, cylinders and balls by kind (whole, never cut: the cut is a view of the walls)
  const shapeOf = s => s === 'cyl' ? new THREE.CylinderGeometry(0.5, 0.5, 1, 24) : s === 'ball' ? new THREE.IcosahedronGeometry(0.5, 2) : new THREE.BoxGeometry(1, 1, 1);
  const cache = {};
  for (const f of M.furniture) {
    const a = f.rotate * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), mats = cache;
    for (const p of furnParts(f.kind, f.size[0], f.size[1], f.size[2], f.colour)) {
      const key = p.c + (p.e ? 'e' : ''); const m = mats[key] || (mats[key] = mat(p.c, { roughness: p.r || 0.8, metalness: p.metal ? 1 : 0 }));
      const me = new THREE.Mesh(shapeOf(p.s), m), x = f.at[0] + p.x * cs - p.y * sn, y = f.at[1] + p.x * sn + p.y * cs;
      me.scale.set(p.w, p.h, p.d); me.position.copy(V(x, y, f.lift + p.z + p.h / 2)); me.rotation.y = a;
      me.castShadow = !f.floorItem; me.receiveShadow = true; scene.add(me);
    }
  }
  // light: a sky fill, a sun with its shadow box fitted round the set, ceiling lamps inside
  scene.add(new THREE.HemisphereLight('#ffffff', '#b3a796', inside ? st.fill : st.fill * 0.9));
  const el = st.sunEl * Math.PI / 180, az = st.sunAz * Math.PI / 180, toLight = [Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)];
  const sun = new THREE.DirectionalLight('#fff3e2', st.sun); sun.castShadow = true;
  const b = M.bounds, pad = inside ? 0.5 : 3, corners = [];
  for (const x of [b[0] - pad, b[2] + pad]) for (const y of [b[1] - pad, b[3] + pad]) for (const z of [0, M.height + 0.3]) corners.push([x, z, -y]);
  const fit = fitShadow(corners, toLight, { texel: 0.012, max: 4096 });
  sun.position.set(...fit.position); sun.target.position.set(...fit.target); scene.add(sun, sun.target);
  Object.assign(sun.shadow.camera, { left: fit.left, right: fit.right, top: fit.top, bottom: fit.bottom, near: fit.near, far: fit.far });
  sun.shadow.camera.updateProjectionMatrix(); sun.shadow.mapSize.set(fit.mapSize, fit.mapSize); sun.shadow.bias = fit.bias; sun.shadow.normalBias = fit.normalBias; sun.shadow.radius = 2;
  return { scene, fit, rnd0 };
}
function furnParts(kind, w, d, h, c) {
  const P = [], b = (x, y, z, W, D, H, col, s, extra) => P.push(Object.assign({ s: s || 'box', x, y, z, w: W, d: D, h: H, c: col || c }, extra || {}));
  const wood = '#8b6b4c', white = '#eeece6';
  if (kind === 'bed') {
    b(0, 0, 0, w, d, 0.3, wood); b(0, -0.04, 0.3, w - 0.06, d - 0.14, Math.max(0.05, h - 0.3), white); b(0, d / 2 - 0.03, 0, w, 0.06, 1.0, wood);
    const n = w > 1.2 ? 2 : 1; for (let i = 0; i < n; i++) b(-w / 2 + (i + 0.5) * w / n, d / 2 - 0.3, h, w / n - 0.14, 0.36, 0.12, '#f7f6f2');
    b(0, -d / 2 + 0.03 + d * 0.3, h, w - 0.02, d * 0.6, 0.07, c);
  } else if (kind === 'sofa' || kind === 'armchair') {
    b(0, 0, 0.06, w, d, 0.36, c); b(0, d / 2 - 0.1, 0.06, w, 0.2, h - 0.06, c); for (const s of [-1, 1]) b(s * (w / 2 - 0.09), 0, 0.06, 0.18, d, 0.56, c);
    b(0, -0.08, 0.42, w - 0.38, d - 0.26, 0.1, c); for (const s of [-1, 1]) for (const t of [-1, 1]) b(s * (w / 2 - 0.08), t * (d / 2 - 0.08), 0, 0.04, 0.04, 0.06, '#3b3632');
  } else if (kind === 'table' || kind === 'coffee-table' || kind === 'desk') {
    b(0, 0, h - 0.04, w, d, 0.04, c); for (const s of [-1, 1]) for (const t of [-1, 1]) b(s * (w / 2 - 0.06), t * (d / 2 - 0.06), 0, 0.05, 0.05, h - 0.04, c);
  } else if (kind === 'chair') {
    for (const s of [-1, 1]) for (const t of [-1, 1]) b(s * (w / 2 - 0.03), t * (d / 2 - 0.03), 0, 0.035, 0.035, 0.44, c);
    b(0, 0, 0.44, w, d, 0.04, c); b(0, d / 2 - 0.02, 0.48, w, 0.035, h - 0.48, c);
  } else if (kind === 'wardrobe' || kind === 'bedside' || kind === 'fridge') {
    b(0, 0, 0, w, d, h, c);
    if (kind === 'fridge') { b(0, -d / 2 - 0.002, h * 0.62, w - 0.02, 0.004, 0.006, '#9a9a9a'); b(w / 2 - 0.06, -d / 2 - 0.02, h * 0.66, 0.02, 0.03, 0.3, '#9a9a9a', 'box', { metal: 1, r: 0.3 }) }
    else if (kind === 'bedside') b(0, -d / 2 - 0.002, h * 0.62, w - 0.04, 0.004, 0.006, '#6e5a46');
    else { b(0, -d / 2 - 0.002, 0.05, 0.008, 0.004, h - 0.1, '#a39d93'); for (const s of [-1, 1]) b(s * 0.05, -d / 2 - 0.015, h * 0.48, 0.02, 0.03, 0.22, '#7d7870', 'box', { metal: 1, r: 0.3 }) }
  } else if (kind === 'counter') {
    b(0, 0.04, 0, w, d - 0.08, 0.1, '#5d5852'); b(0, 0.01, 0.1, w, d - 0.03, h - 0.14, c); b(0, 0, h - 0.04, w, d, 0.04, '#55514b');
    for (let x = -w / 2 + 0.6; x < w / 2 - 0.05; x += 0.6) b(x, -d / 2 + 0.019, 0.12, 0.006, 0.004, h - 0.18, '#b9b3a9');
  } else if (kind === 'bath') {
    b(0, 0, 0, w, d, 0.18, c); b(0, -d / 2 + 0.05, 0, w, 0.1, h, c); b(0, d / 2 - 0.05, 0, w, 0.1, h, c); b(-w / 2 + 0.05, 0, 0, 0.1, d, h, c); b(w / 2 - 0.05, 0, 0, 0.1, d, h, c);
  } else if (kind === 'toilet') {
    b(0, d / 2 - 0.09, 0, w, 0.18, h, c); b(0, -0.07, 0, w * 0.85, d - 0.26, 0.38, c, 'cyl'); b(0, -0.07, 0.38, w * 0.88, d - 0.24, 0.03, '#ffffff', 'cyl');
  } else if (kind === 'basin') {
    b(0, 0, 0, w, d, h - 0.05, c); b(0, 0, h - 0.05, w, d, 0.05, '#f4f4f1'); b(0, d / 2 - 0.06, h, 0.03, 0.03, 0.18, '#9a9a9a', 'box', { metal: 1, r: 0.3 });
  } else if (kind === 'tv-unit') {
    b(0, 0, 0, w, d, h, c); const tw = Math.min(1.3, w * 0.8); b(0, d / 2 - 0.12, h, 0.3, 0.16, 0.02, '#2a2a2c'); b(0, d / 2 - 0.12, h + 0.02, 0.05, 0.05, 0.08, '#2a2a2c'); b(0, d / 2 - 0.12, h + 0.08, tw, 0.04, tw * 0.57, '#1b1b1d', 'box', { r: 0.25 });
  } else if (kind === 'bookcase') {
    b(-w / 2 + 0.01, 0, 0, 0.02, d, h, c); b(w / 2 - 0.01, 0, 0, 0.02, d, h, c); b(0, d / 2 - 0.005, 0, w, 0.01, h, c);
    const books = ['#7b3b32', '#2f4a5e', '#c9b58f', '#4e5d3f', '#a0784e', '#e1ddd2'];
    for (let k = 0; k < 5; k++) { const z = k * (h - 0.02) / 4; b(0, 0, z, w - 0.02, d, 0.02, c); if (k < 4) { let x = -w / 2 + 0.03, i = k * 3; while (x < w / 2 - 0.08) { const bw = 0.025 + ((i * 7) % 5) * 0.008; b(x + bw / 2, 0.01, z + 0.02, bw, d - 0.06, (h - 0.02) / 4 * (0.62 + ((i * 5) % 4) * 0.07), books[i % books.length]); x += bw + 0.003; i++ } } }
  } else if (kind === 'rug') { b(0, 0, 0, w, d, Math.max(h, 0.008), c, 'box', { r: 1 }) }
  else if (kind === 'plant') { const pd = Math.min(w, d) * 0.7; b(0, 0, 0, pd, pd, 0.3, '#a0603d', 'cyl'); b(0, 0, 0.28, w, d, h - 0.28, c, 'ball') }
  else if (kind === 'picture') { b(0, 0, 0, w, d, h, '#3d332b'); b(0, -d / 2 - 0.002, 0.05, w - 0.1, 0.004, h - 0.1, '#ece6da'); b(0, -d / 2 - 0.004, 0.09, w - 0.18, 0.004, h - 0.18, c, 'box', { r: 0.6 }) }
  else if (kind === 'lamp') { b(0, 0, 0, 0.3, 0.3, 0.03, '#3b3632', 'cyl'); b(0, 0, 0.03, 0.03, 0.03, h - 0.35, '#3b3632', 'cyl'); b(0, 0, h - 0.32, w, d, 0.3, c, 'cyl') }
  else b(0, 0, 0, w, d, h, c);
  return P;
}
// where the camera is at time t: { pos, look, fov, up } in plan metres (z up)
function shotAt(M, S, t) {
  const st = S.state, aspect = S.w / S.h;
  if (st.camera === 'walk') {
    const W = S.walk, T = W.T, dist = tt => { const tau = Math.max(0, Math.min(1, W.seconds > 0 ? tt / W.seconds : 0)) * W.U; let lo = 0, hi = W.ts.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (W.ts[m] <= tau) lo = m; else hi = m } const span = W.ts[hi] - W.ts[lo]; return span > 1e-12 ? W.ds[lo] + (W.ds[hi] - W.ds[lo]) * (tau - W.ts[lo]) / span : W.ds[lo] }, d = dist(t), p = arcAt(T, d);
    const end = T.pts[T.pts.length - 1], prev = T.pts[Math.max(0, T.pts.length - 2)], tl = Math.hypot(end[0] - prev[0], end[1] - prev[1]) || 1, tan = [(end[0] - prev[0]) / tl, (end[1] - prev[1]) / tl];
    const raw = dd => {
      const q0 = arcAt(T, dd); let ax = 0, ay = 0, k = 0;
      // in a dead end, from the doorway in and back out again, the eye stays on the room
      // never stare at a blank wall: when the centre line meets a wall close by (here or a step on), the eye swings the least
      // way to the open side, the side with the longer view, at most "most" 3.75-degree steps (3d-recipes: never film a blank wall)
      const swing = (hx, hy, most, ahead) => {
        // a heading counts as open when a cone 7.5 degrees wide round it is (the eye lags a little behind where it is told to look)
        const ray = a => Math.min(sightAt(W.segs, q0, a), ahead ? sightAt(W.segs, ahead, a) : 8), near = a => Math.min(ray(a - Math.PI / 48), ray(a), ray(a + Math.PI / 48)), a0 = Math.atan2(hy, hx);
        if (near(a0) >= 1.6) return [hx, hy];
        for (let k = 1; k <= most; k++) { const c = [a0 + k * Math.PI / 48, a0 - k * Math.PI / 48].map(a => [a, near(a)]).sort((x, y) => y[1] - x[1])[0]; if (c[1] >= 2.2) return [Math.cos(c[0]), Math.sin(c[0])] }
        return [hx, hy];
      };
      for (const L of W.looks) if (dd >= L.d0 - 1.2 && dd <= L.d1 + 1e-9) { const gx = L.target[0] - q0[0], gy = L.target[1] - q0[1], gl = Math.hypot(gx, gy); if (gl > 0.2) return swing(gx / gl, gy / gl, 8, null) }
      // points 0.5 to 3 m further on, until the path folds back toward the eye (a turn-round), so the eye never looks back down the path
      let far = 0;
      for (let s = 0.5; s <= 3.01; s += 0.25) { const q = dd + s <= T.length ? arcAt(T, dd + s) : [end[0] + tan[0] * (dd + s - T.length), end[1] + tan[1] * (dd + s - T.length)], r = Math.hypot(q[0] - q0[0], q[1] - q0[1]); if (r < far - 0.05) break; far = Math.max(far, r); ax += q[0]; ay += q[1]; k++ }
      if (!k) { const q = arcAt(T, Math.min(T.length, dd + 0.3)); ax = q[0]; ay = q[1]; k = 1 }
      let hx = ax / k - q0[0], hy = ay / k - q0[1]; const hl = Math.hypot(hx, hy); if (hl < 1e-6) { hx = tan[0]; hy = tan[1] } else { hx /= hl; hy /= hl }
      // in a room, the eye drifts toward the middle of the room while it lies ahead (people look into a room, not at the wall beside them)
      const room = M.rooms.find(r => r.area > 5 && inPoly(q0, r.inner));
      if (room) {
        const cx = room.label[0] - q0[0], cy = room.label[1] - q0[1], cl = Math.hypot(cx, cy), front = cl > 1e-6 ? (cx * hx + cy * hy) / cl : 0;
        let edge = Infinity; for (let i = 0; i < room.inner.length; i++) edge = Math.min(edge, segDist(q0, room.inner[i], room.inner[(i + 1) % room.inner.length]).d);
        const w = 0.5 * Math.max(0, Math.min(1, (cl - 0.5) / 1.2)) * Math.max(0, front) * Math.min(1, edge / 0.7);
        if (w > 0) { hx = hx * (1 - w) + cx / cl * w; hy = hy * (1 - w) + cy / cl * w; const n = Math.hypot(hx, hy); hx /= n; hy /= n }
      }
      return swing(hx, hy, 24, arcAt(T, Math.min(T.length, dd + 0.6)));
    };
    // the eye turns toward the way ahead at most 90 degrees a second, eased: worked out once on a fixed 60 Hz grid from t = 0
    // (the same table whatever frame is drawn first), then read by interpolation, so draw(t) depends on t alone and never whips
    if (!S.heads || S.heads.key !== S.seconds + ':' + T.length) {
      const dt = 1 / 60, n = Math.ceil(S.seconds / dt) + 2, out = new Float64Array(n), first = raw(dist(0));
      // how far the eye can see along a heading: to the nearest wall piece that stands at eye height (door openings are open)
      const sight = (q, a) => sightAt(W.segs, q, a);
      let cur = Math.atan2(first[1], first[0]), way = 0;
      for (let i = 0; i < n; i++) {
        const q = arcAt(T, dist(i * dt)), h = raw(dist(i * dt)), want = Math.atan2(h[1], h[0]); let diff = Math.atan2(Math.sin(want - cur), Math.cos(want - cur));
        // a big turn goes the way that keeps a long view (down a hall, not into the wall beside it); both open: the short way
        const dd = dist(i * dt), tn = W.turns.find(x => Math.abs(x.d - dd) < 0.02);
        if (tn && Math.abs(diff) > 0.5) way = tn.way;
        else if (Math.abs(diff) < 0.5) way = 0;
        else if (Math.abs(diff) > Math.PI / 2 && !way) {
          const long = diff > 0 ? diff - 2 * Math.PI : diff + 2 * Math.PI, open = d => { let m = 8; const span = Math.abs(d) / (90 * Math.PI / 180); for (let k = 1; k < 8; k++) m = Math.min(m, sight(arcAt(T, dist(i * dt + span * k / 8)), cur + d * k / 8)); return m };
          const os = open(diff), ol = open(long); way = (os >= 1.6 || os >= ol) ? Math.sign(diff) : Math.sign(long);
        }
        if (way && Math.sign(diff) !== way && Math.abs(diff) > 0.5) diff = diff > 0 ? diff - 2 * Math.PI : diff + 2 * Math.PI;
        const stepMax = 90 * Math.PI / 180 * dt; diff *= 1 - Math.exp(-dt / 0.3); cur += Math.max(-stepMax, Math.min(stepMax, diff)); out[i] = cur;
      }
      S.heads = { key: S.seconds + ':' + T.length, dt, out };
    }
    const H = S.heads, x = Math.max(0, Math.min(H.out.length - 1.001, t / H.dt)), i0 = Math.floor(x), yaw = H.out[i0] + (H.out[i0 + 1] - H.out[i0]) * (x - i0);
    const hx = Math.cos(yaw), hy = Math.sin(yaw);
    // looking into a room, the eye tilts down toward the tops of its furniture (at most 12 degrees, eased over 0.5 m); walking, it stays level
    let tilt = 0;
    for (const L of W.looks) if (d > L.d0 && d < L.d1) { const w = Math.min(1, (d - L.d0) / 0.5, (L.d1 - d) / 0.5), far = Math.max(0.5, Math.hypot(L.target[0] - p[0], L.target[1] - p[1])); tilt = w * Math.min(12 * Math.PI / 180, Math.max(0, Math.atan2(st.eye - L.top, far))) }
    return { pos: [p[0], p[1], st.eye], look: [p[0] + hx * 3, p[1] + hy * 3, st.eye - 3 * Math.tan(tilt)], fov: shortFov(st.fov, aspect) };
  }
  const b = M.bounds, c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, M.height * 0.3], R = Math.hypot(b[2] - b[0], b[3] - b[1]) / 2 * 0.74;
  const smooth = x => x * x * x * (x * (x * 6 - 15) + 10), u = S.seconds > 0 ? Math.max(0, Math.min(1, t / S.seconds)) : 0;
  if (st.camera === 'orbit') { const r = restPose(c, R, { az: 35 + 360 * u, el: 38, fov: st.fov, fill: 0.86, aspect }); return { pos: r.position, look: r.target, fov: r.fov } }
  if (st.camera === 'top') { const r = restPose([c[0], c[1], 0], Math.max(b[2] - b[0], b[3] - b[1]) / 2 * 1.08, { az: 0, el: 89.9, fov: st.fov, fill: 0.86 + 0.07 * smooth(u), aspect }); return { pos: r.position, look: r.target, fov: r.fov, up: [0, 1, 0] } }
  const C = S.corner, a = C.yaw + (smooth(u) - 0.5) * 2 * st.pan * Math.PI / 180;
  return { pos: [C.p[0], C.p[1], st.eye], look: [C.p[0] + Math.cos(a) * 3, C.p[1] + Math.sin(a) * 3, st.eye], fov: shortFov(st.fov, aspect) };
}
// the corner shot: from the room corner nearest its door, level, looking across the room
function cornerShot(M, name) {
  const r = M.rooms.find(q => q.name === name) || M.rooms.slice().sort((a, b) => b.area - a.area)[0];
  const doors = M.doors.filter(d => d.left === r.name || d.right === r.name), hinges = doors.flatMap(d => doorLeaves(M, d).map(l => l.h));
  const leaves = doors.flatMap(d => doorLeaves(M, d).map(l => { const a = d.open * Math.PI / 180; return { h: l.h, w: l.w, d: [l.u[0] * Math.cos(a) + l.s[0] * Math.sin(a), l.u[1] * Math.cos(a) + l.s[1] * Math.sin(a)] } }));
  const solid = M.furniture.filter(f => !f.floorItem), n = r.inner.length; let best = null;
  for (let i = 0; i < n; i++) {
    const p = r.inner[i], a = r.inner[(i + n - 1) % n], b = r.inner[(i + 1) % n];
    const ua = [a[0] - p[0], a[1] - p[1]], ub = [b[0] - p[0], b[1] - p[1]], la = Math.hypot(...ua), lb = Math.hypot(...ub);
    const bis = [ua[0] / la + ub[0] / lb, ua[1] / la + ub[1] / lb], bl = Math.hypot(...bis); if (bl < 1e-6) continue;
    const q = [p[0] + bis[0] / bl * 0.4, p[1] + bis[1] / bl * 0.4]; if (!inPoly(q, r.inner)) continue;
    if (solid.some(f => { for (let k = 0; k < 4; k++) if (segDist(q, f.rect[k], f.rect[(k + 1) % 4]).d < 0.25) return true; return inPoly(q, f.rect) })) continue;
    if (hinges.some(h => Math.hypot(h[0] - q[0], h[1] - q[1]) < 1.0)) continue;
    const yaw = Math.atan2(r.centroid[1] - q[1], r.centroid[0] - q[0]);
    // an open door leaf close in front of the lens blocks the shot
    if (leaves.some(l => { for (let k = 0; k <= 4; k++) { const p = [l.h[0] + l.d[0] * l.w * k / 4, l.h[1] + l.d[1] * l.w * k / 4], a = Math.atan2(p[1] - q[1], p[0] - q[0]) - yaw, da = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (da < 0.9 && Math.hypot(p[0] - q[0], p[1] - q[1]) < 2.6) return true } return false })) continue;
    const dd = doors.length ? Math.min(...doors.map(d => Math.hypot(d.p[0] - q[0], d.p[1] - q[1]))) : 0;
    const look = [r.centroid[0] - q[0], r.centroid[1] - q[1]], score = -dd + 0.3 * Math.hypot(...look);
    if (!best || score > best.score) best = { score, p: q, yaw: Math.atan2(look[1], look[0]) };
  }
  if (!best) { const q = r.spot, look = [r.centroid[0] - q[0] + 1e-3, r.centroid[1] - q[1]]; best = { p: q, yaw: Math.atan2(look[1], look[0]) } }
  return { room: r.name, p: best.p, yaw: best.yaw };
}

function pageMain(THREE, CFG) {
  const M = analyse(CFG.plan), S = { w: CFG.w, h: CFG.h, state: Object.assign({}, CFG.state), seconds: CFG.seconds, walk: null, ramp: 0, corner: null };
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(CFG.w, CFG.h, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const camera = new THREE.PerspectiveCamera(50, CFG.w / CFG.h, 0.05, 500);
  let world = null;
  const ROOMS = M.rooms.map(r => r.name);
  const params = () => [
    { name: 'camera', label: 'Camera: walk through, orbit (dollhouse), top (plan view) or corner (one room)', type: 'choice', options: ['walk', 'orbit', 'top', 'corner'], value: S.state.camera, live: true },
    { name: 'room', label: 'Room for the corner shot', type: 'choice', options: ROOMS, value: S.state.room || S.corner.room, live: true },
    { name: 'cut', label: 'Section cut height in metres for orbit and top (0 = full walls, ceilings on)', type: 'number', min: 0, max: 4, step: 0.05, value: S.state.cut, live: true },
    { name: 'fov', label: 'Field of view across the shorter side, degrees', type: 'number', min: 20, max: 90, step: 1, value: S.state.fov, live: true },
    { name: 'sunAz', label: 'Sun azimuth, degrees from north', type: 'number', min: 0, max: 360, step: 1, value: S.state.sunAz, live: true },
    { name: 'sunEl', label: 'Sun elevation, degrees', type: 'number', min: 3, max: 89, step: 1, value: S.state.sunEl, live: true },
  ];
  const DEF = { walk: { cut: 0, fov: 60 }, orbit: { cut: 1.5, fov: 35 }, top: { cut: 1.2, fov: 30 }, corner: { cut: 0, fov: 66 } };
  const prepare = () => {
    const st = S.state;
    if (world) world.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose() }) });
    world = buildWorld(THREE, M, st);
    S.walk = walkPlan(M, M.plan.walk, CFG.secondsGiven ? S.seconds : 0, st.eye);
    S.corner = cornerShot(M, st.room);
    if (st.camera === 'walk' && CFG.autoSeconds) S.seconds = S.walk.natural;
    window.film.seconds = S.seconds; window.film.params = params();
  };
  const draw = t => {
    const s = shotAt(M, S, t), V = p => new THREE.Vector3(p[0], p[2], -p[1]);
    camera.fov = s.fov; camera.aspect = CFG.w / CFG.h; camera.position.copy(V(s.pos));
    camera.up.set(0, 1, 0); if (s.up) camera.up.copy(V(s.up)).normalize();
    camera.lookAt(V(s.look)); camera.updateProjectionMatrix(); renderer.render(world.scene, camera);
  };
  window.film = { seconds: S.seconds, fps: CFG.fps, t: 0, ready: Promise.resolve(), params: [], route: null,
    draw(t) { this.t = t; draw(t) },
    set(o) {
      const st = Object.assign({}, S.state);
      for (const [k, v] of Object.entries(o || {})) {
        if (!['camera', 'room', 'cut', 'fov', 'sunAz', 'sunEl'].includes(k)) throw Error('unknown setting ' + k + ' (it takes camera, room, cut, fov, sunAz, sunEl)');
        if (k === 'camera') { if (!DEF[v]) throw Error('camera must be walk, orbit, top or corner'); if (v !== st.camera) { Object.assign(st, DEF[v]); if (!CFG.secondsGiven) S.seconds = { walk: S.seconds, orbit: 16, top: 8, corner: 8 }[v] } }
        if (k === 'room' && !ROOMS.includes(v)) throw Error('room must be one of ' + ROOMS.join(', '));
        st[k] = k === 'camera' || k === 'room' ? v : +v;
      }
      S.state = st; CFG.autoSeconds = !CFG.secondsGiven && st.camera === 'walk'; prepare(); draw(this.t); return Promise.resolve();
    } };
  prepare(); window.film.route = S.walk.route; draw(0);
}

// the editor: the plan as SVG with a handle on every corner, live checks, a 3D view, Save
function editMain(THREE, CFG) {
  let raw = JSON.parse(JSON.stringify(CFG.plan)), M = analyse(raw);
  // points given as "at" become wall + metres, and rects become polygons, so corners can move them all
  for (const k of ['doors', 'windows']) (raw[k] || []).forEach((o, i) => { const list = k === 'doors' ? M.doors : M.windows, lab = (k === 'doors' ? 'door ' : 'window ') + (o.name ? '"' + o.name + '"' : i + 1), m = list.find(q => q.label === lab); if (m) { o.wall = m.wall; o.at = Math.round(m.along * 1000) / 1000 } });
  (raw.rooms || []).forEach(r => { if (r.rect) { const [x, y, w, d] = r.rect; r.poly = [[x, y], [x + w, y], [x + w, y + d], [x, y + d]]; delete r.rect } });
  const $ = id => document.getElementById(id), snap = () => +$('snap').value || 0.05;
  const handles = () => { const seen = []; for (const w of raw.walls) for (const p of [w.from, w.to]) if (!seen.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.02)) seen.push(p.slice()); return seen.map((p, k) => ({ k, p })) };
  let H = handles(), drag = null, view = null, last = JSON.stringify(raw), history = [];
  const paint = () => {
    let res; try { M = analyse(raw); res = checkPlan(M) } catch (e) { $('checks').innerHTML = '<li class="f">' + e.message + '</li>'; return }
    view = planSvg(M, { handles: H, scale: CFG.scale }); $('plan').innerHTML = view.svg;
    $('checks').innerHTML = (res.faults.map(f => '<li class="f">' + f + '</li>').join('') + res.notes.map(n => '<li class="n">' + n + '</li>').join('')) || '<li class="ok">No faults.</li>';
    $('status').textContent = res.faults.length + ' fault' + (res.faults.length === 1 ? '' : 's') + ', ' + res.notes.length + ' note' + (res.notes.length === 1 ? '' : 's');
  };
  const toPlan = ev => { const svg = $('plan').querySelector('svg'), r = svg.getBoundingClientRect(), k = view.W / r.width; return [view.x0 + ((ev.clientX - r.left) * k - view.m) / view.S, view.y1 - ((ev.clientY - r.top) * k - view.m - 24) / view.S] };
  $('plan').addEventListener('pointerdown', ev => { const c = ev.target.closest('.h'); if (!c) return; drag = { k: +c.dataset.k, from: H[+c.dataset.k].p.slice() }; history.push(JSON.stringify(raw)); ev.preventDefault() });
  window.addEventListener('pointermove', ev => {
    if (!drag) return; const g = snap(); let p = toPlan(ev).map(v => Math.round(v / g) * g);
    // hold the line: within 0.15 m of the old x or y, keep it (walls stay square)
    if (Math.abs(p[0] - drag.from[0]) < 0.15) p[0] = drag.from[0]; if (Math.abs(p[1] - drag.from[1]) < 0.15) p[1] = drag.from[1];
    p = p.map(v => Math.round(v * 1000) / 1000);
    const old = H[drag.k].p, same = q => Math.hypot(q[0] - old[0], q[1] - old[1]) < 0.02;
    for (const w of raw.walls) for (const e of ['from', 'to']) if (same(w[e])) w[e] = p.slice();
    for (const r of raw.rooms || []) r.poly = r.poly.map(q => same(q) ? p.slice() : q);
    H[drag.k].p = p; paint();
  });
  window.addEventListener('pointerup', () => { if (drag) { drag = null; H = handles(); paint(); rebuild() } });
  // the 3D view: drag to turn, wheel to come closer
  const cv = $('view'), renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.NeutralToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 500); let az = 35, el = 40, zoom = 0.74, world = null;
  const render = () => {
    if (!world) return; const w = cv.clientWidth, h = cv.clientHeight; renderer.setSize(w, h, false);
    const b = M.bounds, c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 1], R = Math.hypot(b[2] - b[0], b[3] - b[1]) / 2 * zoom, r = restPose(c, R, { az, el, fov: 35, fill: 0.86, aspect: w / h });
    camera.aspect = w / h; camera.fov = r.fov; camera.position.set(r.position[0], r.position[2], -r.position[1]); camera.lookAt(c[0], c[2], -c[1]); camera.updateProjectionMatrix(); renderer.render(world.scene, camera);
  };
  const rebuild = () => { try { M = analyse(raw); world = buildWorld(THREE, M, Object.assign({}, CFG.state, { cut: +$('cut').value })); render() } catch (e) { } };
  let spin = null; cv.addEventListener('pointerdown', e => { spin = [e.clientX, e.clientY, az, el] });
  window.addEventListener('pointermove', e => { if (!spin) return; az = spin[2] - (e.clientX - spin[0]) * 0.4; el = Math.max(5, Math.min(89, spin[3] + (e.clientY - spin[1]) * 0.3)); render() });
  window.addEventListener('pointerup', () => { spin = null });
  cv.addEventListener('wheel', e => { zoom = Math.max(0.4, Math.min(2.5, zoom * (e.deltaY > 0 ? 1.08 : 0.93))); render(); e.preventDefault() }, { passive: false });
  $('cut').addEventListener('change', rebuild); window.addEventListener('resize', render);
  $('undo').onclick = () => { if (!history.length) return; raw = JSON.parse(history.pop()); H = handles(); paint(); rebuild() };
  const text = () => JSON.stringify(raw, null, 2) + '\n';
  $('save').onclick = async () => {
    try {
      if (window.showSaveFilePicker) { const fh = await window.showSaveFilePicker({ suggestedName: CFG.file, types: [{ description: 'Plan', accept: { 'application/json': ['.json'] } }] }); const s = await fh.createWritable(); await s.write(text()); await s.close(); $('status').textContent = 'saved ' + fh.name; return }
    } catch (e) { if (e && e.name === 'AbortError') return }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text()], { type: 'application/json' })); a.download = CFG.file; a.click(); $('status').textContent = 'downloaded ' + CFG.file + ': move it over the old plan';
  };
  $('copy').onclick = () => navigator.clipboard.writeText(text()).then(() => { $('status').textContent = 'copied the plan JSON' });
  window.editor = { get plan() { return raw }, get model() { return M }, handles: () => H, check: () => checkPlan(analyse(raw)) };
  window.editor.move = (k, p) => { const old = H[k].p, same = q => Math.hypot(q[0] - old[0], q[1] - old[1]) < 0.02; history.push(JSON.stringify(raw)); for (const w of raw.walls) for (const e of ['from', 'to']) if (same(w[e])) w[e] = p.slice(); for (const r of raw.rooms || []) r.poly = r.poly.map(q => same(q) ? p.slice() : q); H = handles(); paint(); rebuild() };
  paint(); rebuild();
}

const CORE = [kinds, floors, mulberry, segDist, polyArea, inPoly, insetPoly, furnRect, resolvePlan, analyse, wallPieces, walkRoute, sightAt, walkPlan, walkClearance, checkPlan, doorLeaves, planSvg,
  buildWorld, furnParts, shotAt, cornerShot, arcTable, arcAt, trapezoid, fitShadow, restPose, shortFov];
export { kinds, floors, resolvePlan, analyse, wallPieces, walkRoute, sightAt, walkPlan, walkClearance, checkPlan, planSvg, doorLeaves, furnParts, shotAt, cornerShot, insetPoly, polyArea };

// ===================== the command line =====================
const esc = s => s.replace(/<\//g, '<\\/');
function readPlan(file) {
  if (!file) fail('which plan? give the path to a plan.json (make one with: node scripts/room.mjs example --out plan.json)');
  if (!fs.existsSync(file)) fail(`no file at ${path.resolve(file)}`);
  let raw; try { raw = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, '')) } catch (e) { fail(`${file} is not valid JSON: ${e.message.split('\n')[0]}`) }
  try { return { raw, M: analyse(raw) } } catch (e) { fail(`the plan has problems: ${e.message}`) }
}
function report(M) {
  const res = checkPlan(M), W = walkPlan(M, M.plan.walk), route = W.route, notesW = [];
  if (route.points.length > 1) for (const h of walkClearance(M, W.T)) (h.gap < 0.02 ? res.faults : res.notes).push(`the walk passes ${h.gap < 0 ? 'through' : Math.round(h.gap * 100) + ' cm from'} ${h.what} near [${h.at.join(', ')}]${h.gap < 0.02 ? ': move it or set "walk"' : ''}`);
  for (const n of route.notes) notesW.push(n);
  res.notes.push(...notesW);
  return { ...res, route, walk: W };
}
export function filmPage(raw, M, o) {
  const cfg = { plan: raw, w: o.w, h: o.h, fps: o.fps, seconds: o.seconds, secondsGiven: o.secondsGiven, autoSeconds: !o.secondsGiven && o.state.camera === 'walk', state: o.state };
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(M.plan.name.replace(/</g, ''))}: ${o.state.camera}</title>
<style>html,body{margin:0;background:#dfe5e8;overflow:hidden}canvas{display:block}</style></head><body>
<canvas id="c" width="${o.w}" height="${o.h}" style="width:${o.w}px;height:${o.h}px"></canvas>
<!-- made by room.mjs (Odysseus): a floor plan as a 3D set. draw(t) places the camera from t alone; the same plan and seed give the same film. -->
<script type="module">
import * as THREE from ${JSON.stringify(pathToFileURL(o.three).href)};
${CORE.map(f => esc(f.toString())).join('\n')}
${esc(pageMain.toString())}
pageMain(THREE, ${esc(JSON.stringify(cfg))});
</script></body></html>`;
}
export function editPage(raw, M, o) {
  const cfg = { plan: raw, file: o.file, scale: 56, state: o.state };
  return `<!doctype html><html><head><meta charset="utf-8"><title>Edit ${esc(M.plan.name.replace(/</g, ''))}</title>
<style>body{margin:0;font:14px/1.4 Helvetica,Arial,sans-serif;color:#222;background:#f3f1ed;display:grid;grid-template-columns:minmax(0,1.25fr) minmax(320px,1fr);height:100vh}
#left{overflow:auto;padding:12px}#plan svg{max-width:100%;height:auto;background:#fff;box-shadow:0 1px 3px #0002;touch-action:none}#right{display:flex;flex-direction:column;border-left:1px solid #ddd;min-height:0}
#view{width:100%;height:48vh;display:block;cursor:grab;background:#dfe5e8}#bar{display:flex;gap:8px;align-items:center;padding:8px 10px;flex-wrap:wrap;border-bottom:1px solid #ddd}
button{font:inherit;padding:5px 12px;border:1px solid #bbb;background:#fff;border-radius:4px;cursor:pointer}button.main{background:#222;color:#fff;border-color:#222}
#checks{margin:0;padding:8px 10px 20px 28px;overflow:auto;flex:1}li{margin:3px 0}li.f{color:#a3271a}li.n{color:#6a5d2c}li.ok{color:#2c6a35;list-style:none}#status{color:#555;margin-left:auto}</style></head><body>
<div id="left"><div id="plan"></div><p style="color:#666;max-width:60em">Drag a red handle to move a corner: every wall end and room corner on that spot moves with it. Moves snap to the grid and hold a line within 15 cm, so walls stay square. Doors and windows keep their distance from the start of their wall. Save writes the plan back to <b>${esc(o.file)}</b> (or downloads it); then run <code>node scripts/room.mjs make</code> again.</p></div>
<div id="right"><canvas id="view"></canvas><div id="bar"><button class="main" id="save">Save plan</button><button id="copy">Copy JSON</button><button id="undo">Undo</button>
<label>snap <select id="snap"><option value="0.01">1 cm</option><option value="0.05" selected>5 cm</option><option value="0.1">10 cm</option></select></label><label>cut <select id="cut"><option value="1.5" selected>1.5 m</option><option value="1.2">1.2 m</option><option value="0">none</option></select></label><span id="status"></span></div>
<ul id="checks"></ul></div>
<script type="module">
import * as THREE from ${JSON.stringify(pathToFileURL(o.three).href)};
${CORE.map(f => esc(f.toString())).join('\n')}
${esc(editMain.toString())}
editMain(THREE, ${esc(JSON.stringify(cfg))});
</script></body></html>`;
}

const posix = p => p.replace(/\\/g, '/');
const yes = (v, name) => v === undefined ? false : /^(yes|true|1)$/i.test(v) ? true : /^(no|false|0)$/i.test(v) ? false : fail(`--${name} must be yes or no, not "${v}"`);
function make(file, f) {
  const { raw, M } = readPlan(file);
  if (!f.out) fail('make needs --out <folder>');
  const camera = f.camera || 'walk'; if (!['walk', 'orbit', 'top', 'corner'].includes(camera)) fail(`--camera must be walk, orbit, top or corner, not "${camera}"`);
  const sm = /^(\d{2,5})x(\d{2,5})$/.exec(f.size || '1920x1080'); if (!sm) fail(`--size must look like 1920x1080, not "${f.size}"`);
  const [w, h] = [+sm[1], +sm[2]]; if (w < 16 || h < 16 || w > 7680 || h > 7680) fail(`--size must be from 16x16 to 7680x7680, not "${f.size}"`);
  if (f.room !== undefined && !M.rooms.some(r => r.name === f.room)) fail(`--room "${f.room}" is not a room; the rooms are ${M.rooms.map(r => r.name).join(', ')}`);
  const DEF = { walk: { cut: 0, fov: 60, seconds: 0 }, orbit: { cut: 1.5, fov: 35, seconds: 16 }, top: { cut: 1.2, fov: 30, seconds: 8 }, corner: { cut: 0, fov: 66, seconds: 8 } }[camera];
  const cut = f.cut === undefined ? DEF.cut : +f.cut; if (!(cut >= 0 && cut <= 6)) fail(`--cut must be metres from 0 (no cut) to 6, not "${f.cut}"`);
  const fov = f.fov === undefined ? DEF.fov : +f.fov; if (!(fov >= 15 && fov <= 100)) fail(`--fov must be degrees from 15 to 100, not "${f.fov}"`);
  let sunAz = M.plan.sun.azimuth, sunEl = M.plan.sun.elevation;
  if (f.sun !== undefined) { const m = /^(-?[\d.]+),([\d.]+)$/.exec(f.sun); if (!m || +m[2] < 3 || +m[2] > 89) fail(`--sun must be <azimuth>,<elevation> in degrees (elevation 3 to 89), like 215,38, not "${f.sun}"`); sunAz = +m[1]; sunEl = +m[2] }
  if (f.seed !== undefined) { if (!/^-?\d+$/.test(f.seed)) fail(`--seed must be a whole number, not "${f.seed}"`); raw.seed = +f.seed }
  if (f.rooms !== undefined) { if (camera !== 'walk') fail('--rooms is for --camera walk'); raw.walk = pickRooms(M, f.rooms) }
  const plan = analyse(raw);
  const res = report(plan), route = res.route;
  let seconds = f.seconds === undefined ? DEF.seconds : +f.seconds; if (f.seconds !== undefined && !(seconds >= 1 && seconds <= 3600)) fail(`--seconds must be a number from 1 to 3600, not "${f.seconds}"`);
  if (camera === 'walk') { if (route.points.length < 2) fail(`there is no walk: ${route.notes.join('; ') || 'add rooms and doors'}`); if (f.seconds === undefined) seconds = res.walk.natural }
  if (!findThree()) fail(THREE_MISSING);
  const state = { camera, cut, fov, sunAz, sunEl, room: f.room || null, eye: camera === 'walk' ? 1.55 : 1.45, pan: 10, fill: cut ? 1.5 : 1.25, sun: cut ? 2.6 : 2.4, lamp: 3.2 };
  fs.mkdirSync(f.out, { recursive: true });
  const out = path.join(f.out, 'film.html');
  fs.writeFileSync(out, filmPage(raw, plan, { w, h, fps: 30, seconds, secondsGiven: f.seconds !== undefined, state, three: threePath() }));
  const lines = [`wrote ${out} (${plan.plan.name}, ${camera}, ${w}x${h}, ${seconds} s${camera === 'walk' ? `, ${route.order.join(' > ')}, ${res.walk.T.length.toFixed(1)} m of walk` : ''}${cut ? `, walls cut at ${cut} m` : ''})`];
  if (yes(f.interactive, 'interactive')) {
    const ed = path.join(f.out, 'edit.html'); fs.writeFileSync(ed, editPage(raw, plan, { file: path.basename(file), state: Object.assign({}, state, { cut: 1.5, fill: 1.5, sun: 2.6 }), three: threePath() }));
    lines.push(`wrote ${ed}: open it in Chrome or Edge, drag the corners, then Save (pick ${path.resolve(file)} to write over it)`);
  }
  if (res.faults.length) lines.push(`check: ${res.faults.length} fault${res.faults.length === 1 ? '' : 's'} (node scripts/room.mjs check "${posix(file)}"): ${res.faults[0]}`);
  lines.push(`render: node "${posix(path.join(here, 'render.mjs'))}" "${posix(out)}" "${posix(path.join(f.out, camera + '.mp4'))}" --fps 30 --shape ${w}x${h}`);
  lines.push('three.js is read from the skill folder on disk: if the skill folder moves, make the page again');
  return lines.join('\n');
}
// --rooms living,kitchen: each name matches a room exactly, else the one room whose name starts with it, else contains it (any case)
function pickRooms(M, list) {
  const names = M.rooms.map(r => r.name), out = [];
  for (const raw of String(list).split(',').map(s => s.trim()).filter(Boolean)) {
    const w = raw.toLowerCase(), exact = names.filter(n => n.toLowerCase() === w), starts = names.filter(n => n.toLowerCase().startsWith(w)), has = names.filter(n => n.toLowerCase().includes(w));
    const hit = exact.length ? exact : starts.length ? starts : has;
    if (!hit.length) fail(`--rooms: no room is called "${raw}"; the rooms are ${names.join(', ')}`);
    if (hit.length > 1) fail(`--rooms: "${raw}" could be ${hit.join(' or ')}; give more of the name`);
    out.push(hit[0]);
  }
  if (!out.length) fail('--rooms needs room names, like --rooms living,kitchen');
  return out;
}
function planCmd(file, f) {
  const { M } = readPlan(file);
  if (!f.out) fail('plan needs --out plan.svg');
  if (!/\.svg$/i.test(f.out)) fail(`--out must end in .svg, not "${f.out}"`);
  const furn = f.furniture === undefined ? true : yes(f.furniture, 'furniture');
  fs.mkdirSync(path.dirname(path.resolve(f.out)), { recursive: true });
  const p = planSvg(M, { furniture: furn });
  fs.writeFileSync(f.out, p.svg + '\n');
  return `wrote ${f.out} (${p.W}x${p.H} px, ${M.rooms.length} rooms, ${M.rooms.reduce((s, r) => s + r.area, 0).toFixed(1)} m2 inside)`;
}
function checkCmd(file, f) {
  const { M } = readPlan(file), res = report(M);
  if (f.json !== undefined) { const o = JSON.stringify({ faults: res.faults, notes: res.notes, walk: res.route.order }, null, 2); if (res.faults.length) { console.log(o); process.exitCode = 2; return '' } return o }
  const lines = res.faults.map(x => 'fault: ' + x).concat(res.notes.map(x => 'note:  ' + x));
  if (!res.faults.length) lines.unshift(`ok: no faults in ${M.walls.length} walls, ${M.doors.length} doors, ${M.windows.length} windows, ${M.rooms.length} rooms, ${M.furniture.length} pieces of furniture`);
  if (res.faults.length) { console.log(lines.join('\n')); process.exitCode = 2; return '' }
  return lines.join('\n');
}

// ===================== self-test =====================
async function selfTest(f) {
  let pass = 0, bad = 0; const ok = (n, c) => { c ? pass++ : bad++; console.log((c ? 'ok   ' : 'FAIL ') + n) };
  const { temp } = await import('./browser.mjs');
  const dir = path.join(temp(), "a room's test"); fs.mkdirSync(dir, { recursive: true });
  const me = fileURLToPath(import.meta.url), run = (...a) => spawnSync(process.execPath, [me, ...a], { encoding: 'utf8' });
  const one = (re, ...a) => { const q = run(...a), t = (q.stdout + q.stderr).trim(); return q.status === 1 && re.test(t) && !t.includes('\n') };
  let skipped = '';
  try {
    const planFile = path.join(dir, 'plan.json');
    let q = run('example', '--out', planFile); ok('example writes a plan', q.status === 0 && fs.existsSync(planFile));
    const raw = JSON.parse(fs.readFileSync(planFile, 'utf8')), M = analyse(raw);
    ok('the example is a two-bedroom flat with six rooms, a kitchen, a bathroom and furniture', M.rooms.length === 6 && M.rooms.filter(r => /Bedroom/.test(r.name)).length === 2 && M.furniture.length > 15);
    q = run('check', planFile); ok('the example checks clean (exit 0)', q.status === 0 && /^ok: no faults/.test(q.stdout));
    ok('outer walls are found and thicker; inner walls thinner', M.walls.filter(w => w.outer).length === 4 && M.walls.every(w => w.t === (w.outer ? 0.25 : 0.12)));
    const liv = M.rooms.find(r => r.name === 'Living room');
    ok(`room areas are measured inside the walls (living room ${liv.area.toFixed(2)} m2 = 4.215 x 4.415)`, Math.abs(liv.area - (4.4 - 0.125 - 0.06) * (4.6 - 0.125 - 0.06)) < 1e-6);
    ok('every door has a room on its inner side, the front door opens into the hall from outside', M.doors.every(d => d.left || d.right) && M.doors.some(d => d.name === 'front door' && (d.left === 'Hall') !== (d.right === 'Hall') && !(d.left && d.right)));
    // wall pieces round openings
    const south = M.byId.south, pcs = wallPieces(south);
    ok('a wall with a door and two windows is cut into the right pieces (below sills, above heads, between)', pcs.some(p => p.z0 === 0 && Math.abs(p.z1 - 0.8) < 1e-9) && pcs.some(p => Math.abs(p.z0 - 2.1) < 1e-9 && p.z1 === 2.6) && pcs.some(p => p.z0 === 0 && p.z1 === 2.6) && !pcs.some(p => p.z0 < 2.1 && p.z1 > 0 && p.a < 5.0 && p.b > 5.0));
    ok('wall ends run into the walls they meet (corners close)', south.ext0 === 0.125 && south.ext1 === 0.125 && M.byId['hall-east'].ext1 === 0.06);
    // faults it must find
    const broken = JSON.parse(JSON.stringify(EXAMPLE));
    broken.walls.find(w => w.id === 'hall-east').to = [5.6, 4.3];                // a wall that stops short
    broken.doors = broken.doors.filter(d => d.into !== 'Bedroom 2');                // a room with no door
    broken.doors.push({ at: [2.2, 4.6], width: 5.2 });                              // a door wider than its wall
    broken.furniture.push({ kind: 'bookcase', at: [5.85, 2.4], rotate: -90 });      // in the kitchen door's swing
    broken.furniture.push({ kind: 'box', at: [10.0, 1.0], size: [0.5, 0.5, 0.5] }); // through the east wall
    broken.walls.push({ id: 'cross', from: [1, 1], to: [3, 3], free: true });       // crosses nothing; free ends allowed
    broken.walls.push({ id: 'x2', from: [1, 3], to: [3, 1], free: true });          // crosses "cross"
    const bf = path.join(dir, 'broken.json'); fs.writeFileSync(bf, JSON.stringify(broken));
    q = run('check', bf); const out = q.stdout;
    ok('check exits 2 on faults', q.status === 2);
    ok('check finds the wall that stops short, says by how much and where to move it', /wall hall-east end \[5\.6, 4\.3\] meets no wall: it misses kitchen-north by 0\.3 m; move it to \[5\.6, 4\.6\]/.test(out));
    ok('check finds the door wider than its wall', /door 6 \(5\.2 m wide\) is wider than wall living-north/.test(out));
    ok('check finds the room with no door', /Bedroom 2 has no door/.test(out));
    ok('check finds the door that hits furniture when it swings (clearance as geometry)', /door 3 hits the bookcase/.test(out));
    ok('check finds furniture through a wall', /the box 27 runs 0\.\d+ m into wall east/.test(out));
    ok('check finds crossing walls and where to split them', /walls cross and x2 cross at \[2, 2\]/.test(out));
    const narrow = JSON.parse(JSON.stringify(EXAMPLE)); narrow.doors[1].width = 1.3; narrow.rooms[0].ceiling = 2.1;
    const r2 = (() => { const m = analyse(narrow); return checkPlan(m) })();
    ok('unusual sizes are notes, not faults (a 1.3 m door, a 2.1 m ceiling)', r2.notes.some(n => /1\.3 m wide; house doors are 0\.7 to 1\.0/.test(n)) && r2.notes.some(n => /Hall ceiling 2\.1 m/.test(n)) && !r2.faults.length);
    // the walk
    const W = walkPlan(M, M.plan.walk), route = W.route, T = W.T;
    ok(`the walk visits every room in order from outside the front door (${route.order.join(' > ')}, ${T.length.toFixed(1)} m)`, route.order.join() === EXAMPLE.walk.join() && route.points[0][1] < 0 && T.length > 10);
    ok(`the default walk is brief: each room once, ${W.natural} s (at most 28)`, W.natural <= 28 && W.natural >= 10);
    const near = walkClearance(M, T);
    ok(`the walk keeps clear of walls and furniture (closest ${near.length ? Math.min(...near.map(h => h.gap)).toFixed(2) : 'over 0.2'} m)`, near.every(h => h.gap > 0.02));
    ok(`each dead-end room is a step in, a stop, a step back out facing it and a turn outside its door (${W.looks.length} held looks, ${W.turns.length} turns on the spot outside)`, W.looks.length === 4 && W.turns.length === 4 && W.stops.length === 8 && !route.notes.length);
    { const S = { w: 1280, h: 720, seconds: W.natural, walk: W, state: { camera: 'walk', eye: 1.55, fov: 60 } }; let worst = 0, prev = null, facing = 1;
      for (let fr = 0; fr <= W.natural * 30; fr++) {
        const s = shotAt(M, S, fr / 30), yaw = Math.atan2(s.look[1] - s.pos[1], s.look[0] - s.pos[0]);
        if (prev !== null) worst = Math.max(worst, Math.abs(Math.atan2(Math.sin(yaw - prev), Math.cos(yaw - prev))) * 180 / Math.PI * 30); prev = yaw;
        // backing out of a dead end, the eye stays on the room
        for (const L of W.looks) { const dd = Math.hypot(s.pos[0] - arcAt(T, L.d1)[0], s.pos[1] - arcAt(T, L.d1)[1]); const back = W.stops.find(x => x > L.d0 && x < L.d1);
          const dNow = (() => { let lo = 0, hi = W.ts.length - 1, tau = fr / 30 / W.natural * W.U; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (W.ts[m] <= tau) lo = m; else hi = m } return W.ds[lo] })();
          if (back !== undefined && dNow > back + 0.05 && dNow < L.d1 - 0.05 && dd > 0) { const gx = L.target[0] - s.pos[0], gy = L.target[1] - s.pos[1], c = (Math.cos(yaw) * gx + Math.sin(yaw) * gy) / Math.hypot(gx, gy); facing = Math.min(facing, c) } } }
      ok(`the eye turns at most 90 degrees a second (worst ${worst.toFixed(0)}) and backs out of dead ends facing the room (worst ${Math.round(Math.acos(Math.max(-1, Math.min(1, facing))) * 180 / Math.PI)} degrees off)`, worst <= 91 && facing > 0.7); }
    { // never film a blank wall: the centre ray of every frame, and a fan of 13 rays across the middle 60 degrees of the view
      const S = { w: 1920, h: 1080, seconds: W.natural, walk: W, state: { camera: 'walk', eye: 1.55, fov: 60 } }; let run0 = null, longest = [0, 0], fan = [0, 0];
      for (let fr = 0; fr <= W.natural * 30; fr++) {
        const t = fr / 30, s = shotAt(M, S, t), yaw = Math.atan2(s.look[1] - s.pos[1], s.look[0] - s.pos[0]), d = sightAt(W.segs, s.pos, yaw);
        let near = 0; for (let k = -6; k <= 6; k++) if (sightAt(W.segs, s.pos, yaw + k * Math.PI / 36) < 1) near++;
        if (near / 13 > fan[0]) fan = [near / 13, t];
        if (d < 1) { if (run0 === null) run0 = t; if (t - run0 > longest[0]) longest = [t - run0, run0] } else run0 = null;
      }
      ok(`the walk never stares at a wall: the centre ray is within 1 m of one for at most 0.4 s at a time (longest ${longest[0].toFixed(2)} s from ${longest[1].toFixed(2)} s, only while turning at a door), and never more than 2/3 of the middle of the view is (worst ${Math.round(fan[0] * 100)} % at ${fan[1].toFixed(2)} s)`, longest[0] <= 0.4 && fan[0] <= 2 / 3); }
    q = run('make', planFile, '--out', path.join(dir, 'two'), '--camera', 'walk', '--rooms', 'living,kitchen', '--seconds', '12', '--size', '480x270');
    ok('--rooms living,kitchen visits just those, in order, and --seconds sets the length', q.status === 0 && /walk, 480x270, 12 s, Living room > Kitchen,/.test(q.stdout));
    ok('--rooms refuses a name that fits two rooms, in one line', one(/--rooms: "bed" could be Bedroom 1 or Bedroom 2/, 'make', planFile, '--out', dir, '--rooms', 'living,bed'));
    const bad2 = JSON.parse(JSON.stringify(EXAMPLE)); bad2.walk = ['Hall', 'Nowhere'];
    ok('a walk naming a room that is not there is refused', (() => { try { analyse(bad2); return false } catch (e) { return /walk names "Nowhere"/.test(e.message) } })());
    // the plan SVG
    const svgFile = path.join(dir, 'plan.svg'); q = run('plan', planFile, '--out', svgFile); const svg = fs.existsSync(svgFile) ? fs.readFileSync(svgFile, 'utf8') : '';
    ok('plan writes an SVG with every room name, its area, the overall sizes and a scale bar', q.status === 0 && EXAMPLE.rooms.every(r => svg.includes('>' + r.name + '<')) && /18\.6 m²/.test(svg) && />10\.25</.test(svg) && />8\.25</.test(svg) && />3 m</.test(svg));
    ok('plan chains the south side between wall centres (4.40, 1.20, 4.40)', />4\.40</.test(svg) && />1\.20</.test(svg));
    ok('plan draws door swings and windows', (svg.match(/stroke-dasharray="3 2"/g) || []).length === 6 && (svg.match(/stroke-width="2"\/>/g) || []).length >= 7 + 6);
    q = run('plan', planFile, '--out', svgFile, '--furniture', 'no'); ok('--furniture no leaves the furniture out', q.status === 0 && (fs.readFileSync(svgFile, 'utf8').match(/fill="#f7f5f1"/g) || []).length === 0);
    // make: every camera writes a page with the contract
    for (const cam of ['walk', 'orbit', 'top', 'corner']) {
      q = run('make', planFile, '--out', path.join(dir, cam), '--camera', cam, '--size', '480x270', ...(cam === 'corner' ? ['--room', 'Living room'] : []));
      const h = fs.existsSync(path.join(dir, cam, 'film.html')) ? fs.readFileSync(path.join(dir, cam, 'film.html'), 'utf8') : '', m3 = /from "(file:[^"]+)"/.exec(h);
      ok(`make --camera ${cam} writes film.html with the film contract and the render command`, q.status === 0 && /window\.film = \{ seconds/.test(h) && /draw\(t\)/.test(h) && /render: node ".*render\.mjs" ".*film\.html" ".*\.mp4" --fps 30 --shape 480x270/.test(q.stdout));
      if (cam === 'walk') ok('three.js comes from the bundled copy on disk, nothing from the network', m3 && fs.existsSync(fileURLToPath(m3[1])) && !/https?:\/\//.test(h.replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '')));
    }
    { const odd = path.join(dir, "it's skill", 'odysseus', 'three.module.js'), st = { camera: 'orbit' };
      const lit = h => { const m = /\nimport \* as THREE from (.+);\n/.exec(h); try { return m && JSON.parse(m[1]) } catch { return null } };
      ok("the three.js import is a valid string when the skill folder has an apostrophe (film and editor pages)", lit(filmPage(raw, M, { w: 64, h: 36, fps: 30, seconds: 2, state: st, three: odd })) === pathToFileURL(odd).href && lit(editPage(raw, M, { file: 'p.json', state: st, three: odd })) === pathToFileURL(odd).href); }
    q = run('make', planFile, '--out', path.join(dir, 'ed'), '--camera', 'orbit', '--interactive', 'yes');
    const ed = fs.existsSync(path.join(dir, 'ed', 'edit.html')) ? fs.readFileSync(path.join(dir, 'ed', 'edit.html'), 'utf8') : '';
    ok('--interactive yes writes edit.html with handles, checks, a 3D view and Save', q.status === 0 && /editMain\(THREE/.test(ed) && /showSaveFilePicker/.test(ed) && /id="checks"/.test(ed));
    const p1 = fs.readFileSync(path.join(dir, 'walk', 'film.html'), 'utf8');
    run('make', planFile, '--out', path.join(dir, 'walk2'), '--camera', 'walk', '--size', '480x270');
    ok('the same plan and seed give the same page', p1 === fs.readFileSync(path.join(dir, 'walk2', 'film.html'), 'utf8'));
    // refusals, one line each
    ok('a bad camera is refused in one line', one(/--camera must be walk, orbit, top or corner/, 'make', planFile, '--out', dir, '--camera', 'drone'));
    ok('an unknown flag is refused in one line', one(/unknown flag --colour/, 'make', planFile, '--out', dir, '--colour', 'red'));
    ok('a room that is not there is refused in one line', one(/--room "Garage" is not a room/, 'make', planFile, '--out', dir, '--camera', 'corner', '--room', 'Garage'));
    ok('a plan in centimetres is refused in one line', (() => { const c = JSON.parse(JSON.stringify(EXAMPLE)); c.walls[0].to = [1000, 0]; const f2 = path.join(dir, 'cm.json'); fs.writeFileSync(f2, JSON.stringify(c)); return one(/over 200 m out: the plan is in metres/, 'check', f2) })());
    ok('an unknown key in the plan is refused in one line', (() => { const c = JSON.parse(JSON.stringify(EXAMPLE)); c.doors[0].colour = 'red'; const f2 = path.join(dir, 'key.json'); fs.writeFileSync(f2, JSON.stringify(c)); return one(/door "front door" has an unknown key "colour"/, 'check', f2) })());
    { const wj = (n, o) => { const f2 = path.join(dir, n + '.json'); fs.writeFileSync(f2, JSON.stringify(o)); return f2 };
      ok('walls that are not a list are refused in one line', one(/walls must be a list of walls, like/, 'check', wj('w5', { walls: 5 })) && one(/walls must be a list of walls/, 'check', wj('wstr', { walls: 'abc' })));
      ok('a wall without a "to" point is refused in one line', one(/wall 1 to must be \[x, y\] in metres, not undefined/, 'check', wj('wto', { walls: [{ from: [0, 0] }, { from: [0, 0], to: [4, 0] }, { from: [4, 0], to: 'x' }] })));
      ok('doors, windows, rooms or furniture that are not lists are refused in one line', ['doors', 'windows', 'rooms', 'furniture'].every(k => one(new RegExp(k + ' must be a list'), 'check', wj('nl' + k, { ...JSON.parse(JSON.stringify(EXAMPLE)), [k]: k === 'rooms' ? { name: 'x' } : 'x' })))); }
    ok('a --size over 7680 is refused in one line', one(/--size must be from 16x16 to 7680x7680/, 'make', planFile, '--out', dir, '--size', '99999x99999'));
    ok('plan without --out says so in one line', one(/plan needs --out plan\.svg/, 'plan', planFile));
    ok('every core function runs from its own text (as the pages carry it)', (() => { try { const src = CORE.map(fn => fn.toString()).join('\n'); const g = new Function(src + '\nreturn checkPlan(analyse(' + JSON.stringify(EXAMPLE) + ')).faults.length;'); return g() === 0 } catch (e) { console.log('      ' + e.message); return false } })());
    // the browser: the pages run, draw(t) is a pure function of t, cameras differ, the editor moves corners
    if (f['no-browser']) skipped = 'browser part (--no-browser)';
    else {
      const { findBrowser, open, openPage, fileUrl } = await import('./browser.mjs');
      if (!findBrowser()) skipped = 'browser part (no browser found)';
      else {
        // a browser is here, so a page that does not open is a failure, never a skip
        let b; try { b = await open(fileUrl(path.join(dir, 'walk', 'film.html')), 480, 270) } catch (e) { ok('browser: the walk page opens (' + e.message.split('\n')[0].slice(0, 160) + ')', false) }
        if (b) try {
          const shot = async t => { await b.run(`Promise.resolve(film.draw(${t})).then(paint)`); return b.shot() };
          const secs = await b.run('film.seconds'), a = await shot(secs * 0.4), m = await shot(secs * 0.6), a2 = await shot(secs * 0.4);
          ok(`browser: the walk page runs (${secs} s) and draw(t) gives the same frame after a jump`, !b.errors.length && a.equals(a2) && !a.equals(m));
          // no frame may be mostly one flat colour (a blank wall filling the lens): every 0.5 s, the share of pixels within
          // 48 (summed RGB) of the frame's main colour, on a 160 x 90 copy; the old turn-round in a dead end scored 75 %
          const flat = await b.run(`(() => { const c = document.getElementById('c'), k = document.createElement('canvas'); k.width = 160; k.height = 90; const g = k.getContext('2d', { willReadFrequently: true }); let worst = [0, 0];
            for (let t = 0; t <= film.seconds + 1e-9; t += 0.5) { film.draw(t); g.drawImage(c, 0, 0, 160, 90); const p = g.getImageData(0, 0, 160, 90).data, bins = new Map();
              for (let i = 0; i < p.length; i += 4) { const key = (p[i] >> 5) * 64 + (p[i + 1] >> 5) * 8 + (p[i + 2] >> 5), q = bins.get(key) || [0, 0, 0, 0]; q[0]++; q[1] += p[i]; q[2] += p[i + 1]; q[3] += p[i + 2]; bins.set(key, q) }
              const top = [...bins.values()].sort((x, y) => y[0] - x[0])[0], m = [top[1] / top[0], top[2] / top[0], top[3] / top[0]]; let near = 0;
              for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - m[0]) + Math.abs(p[i + 1] - m[1]) + Math.abs(p[i + 2] - m[2]) < 48) near++;
              const share = near / (p.length / 4); worst.push(t + ':' + Math.round(share * 100)); if (share > worst[0]) { worst[0] = share; worst[1] = t } } return [worst[0], worst[1], worst.slice(2).join(' ')] })()`);
          ok(`browser: no walk frame is mostly one flat colour (every 0.5 s; worst ${Math.round(flat[0] * 100)} % at ${flat[1]} s, limit 70 %)`, flat[0] <= 0.7);
          if (process.env.ROOM_FLAT) console.log('      flat by time: ' + flat[2]);          const ps = await b.run('film.params.map(p => p.name + ":" + p.type).join()');
          ok('browser: film.params lists camera, room, cut, fov and the sun', ps === 'camera:choice,room:choice,cut:number,fov:number,sunAz:number,sunEl:number');
          const before = await shot(1); await b.run('film.set({ camera: "orbit" })'); const orb = await shot(1); await b.run('film.set({ sunAz: 90 })'); const sunMoved = await shot(1);
          ok('browser: film.set switches the camera and moves the sun (the picture changes each time)', !b.errors.length && !before.equals(orb) && !orb.equals(sunMoved));
          const loop = await b.run('(async () => { const s = film.seconds; film.draw(0); const a = document.getElementById("c").toDataURL(); film.draw(s); return a === document.getElementById("c").toDataURL() })()');
          ok('browser: the orbit closes (t = 0 and t = seconds are the same frame)', loop === true);
        } finally { await b.close() }
        let e; try { e = await openPage(fileUrl(path.join(dir, 'ed', 'edit.html')), 1280, 800) } catch (x) { ok('browser: the editor page opens (' + x.message.split('\n')[0].slice(0, 160) + ')', false) }
        if (e) try {
          for (let i = 0; i < 100 && !(await e.run('!!window.editor')); i++) await new Promise(r => setTimeout(r, 100));
          const n0 = await e.run('editor.handles().length'), k = await e.run('editor.handles().findIndex(h => h.p[0] === 5.6 && h.p[1] === 0)');
          await e.run(`editor.move(${k}, [5.9, 0])`);
          const moved = await e.run('JSON.stringify([editor.plan.walls.find(w => w.id === "hall-east").from, editor.plan.rooms.find(r => r.name === "Hall").poly[1], editor.plan.rooms.find(r => r.name === "Kitchen").poly[0]])');
          ok(`browser: the editor has a handle on every corner (${n0}) and moving one moves the wall end and both rooms' corners`, n0 >= 14 && moved === '[[5.9,0],[5.9,0],[5.9,0]]' && !e.errors.length);
          const c2 = await e.run('JSON.stringify(editor.check().faults.length)'), shown = await e.run('document.getElementById("checks").textContent.length > 0 && document.querySelectorAll("#plan circle.h").length');
          ok(`browser: the editor re-checks after the move (${c2} faults) and redraws the handles (${shown})`, c2 === '0' && shown === n0);
        } finally { await e.close() }
      }
    }
  } finally { fs.rmSync(path.dirname(dir), { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
  if (bad) throw new Refuse(`room self-test: ${bad} failed, ${pass} passed${skipped ? '; skipped: ' + skipped : ''}`);
  return `room self-test: ${pass} passed${skipped ? '; skipped: ' + skipped : ''}`;
}

const FLAGS = { example: ['out'], make: ['out', 'camera', 'room', 'rooms', 'seconds', 'size', 'cut', 'fov', 'sun', 'seed', 'interactive'], plan: ['out', 'furniture'], check: ['json'], test: ['no-browser'] };
function parse(cmd, list) {
  const a = { _: [] };
  for (let i = 0; i < list.length; i++) {
    const x = list[i];
    if (!x.startsWith('--')) { a._.push(x); continue }
    const k = x.slice(2);
    if (!FLAGS[cmd].includes(k)) fail(`unknown flag ${x} for ${cmd} (it takes ${FLAGS[cmd].map(f => '--' + f).join(' ') || 'no flags'})`);
    if (k === 'no-browser' || k === 'json') { a[k] = true; continue }
    if (i + 1 >= list.length || list[i + 1].startsWith('--')) fail(`${x} needs a value`);
    a[k] = list[++i];
  }
  return a;
}
async function main(argv) {
  const [cmd, ...rest] = argv;
  if (!cmd || !FLAGS[cmd]) fail(`${cmd ? 'unknown command ' + cmd : 'no command'}: use example, make <plan.json> --out <folder>, plan <plan.json> --out plan.svg, check <plan.json> or test`);
  const a = parse(cmd, rest);
  const one = () => { if (a._.length > 1) fail(`${cmd} takes one plan, not "${a._.join(' ')}"`); return a._[0] };
  if (cmd === 'example') { if (a._.length) fail('example takes no names'); const s = JSON.stringify(EXAMPLE, null, 2) + '\n'; if (!a.out) return s.trimEnd(); fs.mkdirSync(path.dirname(path.resolve(a.out)), { recursive: true }); fs.writeFileSync(a.out, s); return `wrote ${a.out} (${EXAMPLE.name}); next: node scripts/room.mjs check "${posix(a.out)}"` }
  if (cmd === 'make') return make(one(), a);
  if (cmd === 'plan') return planCmd(one(), a);
  if (cmd === 'check') return checkCmd(one(), a);
  if (a._.length) fail('test takes no names');
  return selfTest(a);
}
if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try { const r = await main(process.argv.slice(2)); if (r) console.log(r) }
  catch (e) { if (e instanceof Refuse) { console.error('room: ' + String(e.message).replace(/^room: /, '')); process.exit(e.exit) } throw e }
}
