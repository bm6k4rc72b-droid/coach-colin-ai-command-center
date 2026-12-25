import './oops.js'; // plain-English errors
// Journeys on a map along their real route: ships follow the world's shipping lanes (through the straits, round the capes),
// planes fly true great circles, walks go straight. A trip becomes GeoJSON, then a film page the renderer records: the route
// grows along its length, a ship, plane, car or dot rides it, turns to its heading and pauses at each named stop, and the
// camera follows with easing. Plain map background in the flowmap looks (ink, paper, night, blueprint) with a graticule and
// the shipping lanes drawn faint behind. Free: no AI, no credits, no network (roads only with --online yes).
//   node scripts/route.mjs line "<Name:lat,lon > Name:lat,lon ...>" | stops.csv --out trip.geojson [--by sea|road|air|walk]
//        [--online yes]. stops.csv: name,lat,lon (and a by column for how each stop was reached). --by takes one mode for
//        every leg or one per leg ("sea,sea,air"); default air. sea: shortest path over the lane network (Dijkstra), each stop
//        joined to the nearest point on a lane by a straight line from shore (it says so when that line is long). air: great circle.
//        walk: straight line. road: the OSRM public demo server, only with --online yes (its policy is printed). Also writes
//        <out>.source.txt with the credits. Longitudes may run past ±180 so a leg stays one continuous line.
//   node scripts/route.mjs film trip.geojson --out <folder> [--seconds auto|<n>] [--size 1080x1920] [--look ink|paper|night|blueprint]
//        [--marker auto|ship|plane|car|dot] [--camera follow|fit|follow-tilt] [--labels yes|no] [--hold 0.8] [--lanes no|yes]  (the faint lane network, off unless asked)
//        writes <folder>/film.html (window.film = { seconds, ready, draw(t), params, set() }: deterministic and seekable; in a
//        browser the map pans with a drag and zooms with the wheel, a double click resets) and <folder>/source.txt, and prints
//        the render command. A leg's own "seconds" property in the GeoJSON sets its length; otherwise legs share the time by
//        distance (constant speed, eased into each stop).
//   node scripts/route.mjs test   self-test, no network
// Not included: triptrail's MapLibre globe and satellite/vector tiles. They need MapLibre from a CDN and live tile servers
// (with their own terms and rate limits), and a film must render offline and the same every time, so this draws its own flat map.
// Errors are one line: exit 1 for wrong input.
// Built from: Fangyuan025/triptrail (MIT), its sea-route network and journey animation (commit a6ce96e0395baf4b3a0ecea2652302d517c26a75);
// marnet from Eurostat SeaRoute (EUPL-1.2; github.com/eurostat/searoute), itself from the Oak Ridge National Laboratory CTA
// Global Shipping Lane Network (2000), densified by searoute-js (johnx25bd/searoute, MPL-2.0). Not for navigation.
// Ideas taken: snap to the nearest lane node then Dijkstra over lane edges; great circles by slerp; a timeline that is a pure
// function of time; a look-ahead heading. Our own: constant-speed legs eased into stops, turning during the pause, a camera
// smoothed by an exact Gaussian blur of its zoom targets, the flat map looks.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { PALETTES, look, parseSize, Use } from './osm.mjs';
import { parseCsv } from './flowmap.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const MARNET = path.join(HERE, '..', 'vendor', 'triptrail', 'marnet.json');
// land shapes shared with earthdata.mjs (Natural Earth 1:110m, public domain); coarse: small islands are missing
export const LAND = path.join(HERE, '..', 'data', 'land-110m.json');
export const LAND_50 = path.join(HERE, '..', 'data', 'land-50m.json'), LAND_ISLANDS = path.join(HERE, '..', 'data', 'land-10m-islands.json');
export function loadLand(file = LAND) { try { return JSON.parse(fs.readFileSync(file, 'utf8')) } catch { return null } }
// the finest land that suits the frame: 1:50m plus the 1:10m islands 50m leaves out (Lipari, Vulcano, Stromboli) for a
// regional trip, 1:110m when the box is wider than FINE_DEG (a world trip would only carry detail no one can see)
export const FINE_DEG = 60;
export function landFor(box) {
  const wide = Math.max(box[2] - box[0], box[3] - box[1]) > FINE_DEG, fine = !wide && [loadLand(LAND_50), loadLand(LAND_ISLANDS)];
  if (fine && fine[0] && fine[1]) return { name: '50m', files: fine, credit: 'Land: Natural Earth 1:50m with 1:10m islands (public domain), data/land-50m.json and data/land-10m-islands.json.' };
  // fallback: the regional trip wanted 1:50m but this copy has no land-50m/land-10m-islands (an installed plugin leaves them out)
  const fallback = !wide && !(fs.existsSync(LAND_50) && fs.existsSync(LAND_ISLANDS));
  const c = loadLand(LAND); return c ? { name: '110m', files: [c], credit: 'Land: Natural Earth 1:110m (public domain), data/land-110m.json.', fallback } : { name: '', files: [], credit: '', fallback };
}
export const TRIPTRAIL_SHA = 'a6ce96e0395baf4b3a0ecea2652302d517c26a75';
export const MARNET_CREDIT = 'Sea lanes: Eurostat SeaRoute "marnet" network (EUPL-1.2), based on the Oak Ridge National Laboratory CTA Global Shipping Lane Network (2000), via searoute-js (MPL-2.0) and triptrail (MIT). Not for navigation.';
const OSRM = 'https://router.project-osrm.org';
export const OSRM_POLICY = 'OSRM public demo server (router.project-osrm.org, run by FOSSGIS): reasonable non-commercial use only, at most 1 request per second, no uptime guarantee; road data © OpenStreetMap contributors (ODbL), credit it. Policy: https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server';
export const MODES = ['sea', 'road', 'air', 'walk'];
const MARKERS = ['auto', 'ship', 'plane', 'car', 'dot'], CAMERAS = ['follow', 'fit', 'follow-tilt'], FAR_KM = 50;
const USE = 'use: node scripts/route.mjs line "<Name:lat,lon > Name:lat,lon>" | stops.csv --out trip.geojson [--by sea|road|air|walk] [--online yes] | film trip.geojson --out <folder> [--seconds auto] [--size 1080x1920] [--look ink|paper|night|blueprint] [--marker auto|ship|plane|car|dot] [--camera follow|fit|follow-tilt] [--labels yes] [--hold 0.8] | test';

// ---------- the sphere ----------
const R = 6371.0088, RAD = Math.PI / 180;
export const hav = (a, b) => { const dLa = (b[1] - a[1]) * RAD, dLo = (b[0] - a[0]) * RAD, h = Math.sin(dLa / 2) ** 2 + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(h))) };
export const dLon = (a, b) => { let d = b - a; while (d > 180) d -= 360; while (d < -180) d += 360; return d };
export const pathKm = c => { let s = 0; for (let i = 1; i < c.length; i++) s += hav(c[i - 1], c[i]); return s };
// points from a (not included) to b (included), straight in lon/lat, about stepKm apart
function densify(a, b, stepKm) { const n = Math.max(1, Math.ceil(hav(a, b) / stepKm)), out = []; for (let i = 1; i <= n; i++) out.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); return out }
// the great circle from a to b by slerp on the unit sphere, about stepKm apart, longitudes continuous from a
export function greatCircle(a, b, stepKm = 25) {
  const v = p => [Math.cos(p[1] * RAD) * Math.cos(p[0] * RAD), Math.cos(p[1] * RAD) * Math.sin(p[0] * RAD), Math.sin(p[1] * RAD)];
  const va = v(a), vb = v(b), om = Math.acos(Math.max(-1, Math.min(1, va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2])));
  if (om < 1e-9) return [a.slice(), b.slice()];
  if (Math.PI - om < 1e-6) throw new Use('those two stops are opposite each other on the globe, so no single great circle joins them: add a stop between');
  const n = Math.max(32, Math.ceil(om * R / stepKm)), pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n, s1 = Math.sin((1 - t) * om) / Math.sin(om), s2 = Math.sin(t * om) / Math.sin(om), x = s1 * va[0] + s2 * vb[0], y = s1 * va[1] + s2 * vb[1], z = s1 * va[2] + s2 * vb[2]; pts.push([Math.atan2(y, x) / RAD, Math.atan2(z, Math.hypot(x, y)) / RAD]) }
  pts[0][0] = a[0]; for (let i = 1; i < pts.length; i++) pts[i][0] = pts[i - 1][0] + dLon(pts[i - 1][0], pts[i][0]);
  return pts;
}

// ---------- the sea-lane network ----------
let SEA = null;
export function seaGraph(file = MARNET) {
  if (SEA) return SEA;
  if (!fs.existsSync(file)) throw new Use(`the sea-lane network is not in this copy of Odysseus (${file}; installed plugins leave it out): get the full repo: git clone https://github.com/shihaanhussain/odysseus, or use --by air or --by walk`);
  const gj = JSON.parse(fs.readFileSync(file, 'utf8')), id = new Map(), lon = [], lat = [], adj = [], lines = [];
  const norm = l => { const x = ((l % 360) + 540) % 360 - 180; return x === 180 ? -180 : x };
  const node = c => { const k = norm(c[0]).toFixed(3) + ',' + c[1].toFixed(3); let i = id.get(k); if (i === undefined) { i = lon.length; id.set(k, i); lon.push(norm(c[0])); lat.push(c[1]); adj.push([]) } return i };
  for (const f of gj.features || []) {
    const g = f.geometry || {}, ls = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
    for (const l of ls) { lines.push(l); for (let i = 1; i < l.length; i++) { const a = node(l[i - 1]), b = node(l[i]); if (a === b) continue; const w = hav(l[i - 1], l[i]); adj[a].push(b, w); adj[b].push(a, w) } }
  }
  // the network has small islands of lanes that join nothing; stops snap only to the big connected part
  const comp = new Int32Array(lon.length).fill(-1), size = [];
  for (let s = 0; s < lon.length; s++) { if (comp[s] >= 0) continue; const c = size.length, st = [s]; comp[s] = c; let n = 0; while (st.length) { const x = st.pop(); n++; for (let j = 0; j < adj[x].length; j += 2) if (comp[adj[x][j]] < 0) { comp[adj[x][j]] = c; st.push(adj[x][j]) } } size.push(n) }
  let main = size.indexOf(Math.max(...size));
  // pieces whose end misses the main network by 2 km or less are drawing slips, not separate seas: join them at the closest pair
  const mainIds = []; for (let i = 0; i < lon.length; i++) if (comp[i] === main) mainIds.push(i);
  const pieces = new Map(); for (let i = 0; i < lon.length; i++) if (comp[i] !== main) (pieces.get(comp[i]) || pieces.set(comp[i], []).get(comp[i])).push(i);
  for (const ids of pieces.values()) {
    let bd = Infinity, bi = -1, bj = -1; for (const i of ids) for (const j of mainIds) { if (Math.abs(lat[i] - lat[j]) > 0.05) continue; const d = hav([lon[i], lat[i]], [lon[j], lat[j]]); if (d < bd) { bd = d; bi = i; bj = j } }
    if (bd <= 2) { adj[bi].push(bj, bd); adj[bj].push(bi, bd); for (const i of ids) comp[i] = main }
  }
  const edges = []; for (let i = 0; i < lon.length; i++) if (comp[i] === main) for (let j = 0; j < adj[i].length; j += 2) if (adj[i][j] > i) edges.push(i, adj[i][j]);
  return SEA = { lon, lat, adj, comp, main, lines, edges, n: lon.length };
}
// the nearest point on any lane edge of the main network (flat-earth projection around p, fine at lane-edge lengths)
export function nearestOnLane(g, p) {
  const c = Math.cos(p[1] * RAD); let best = { d2: Infinity };
  for (let e = 0; e < g.edges.length; e += 2) {
    // b is placed from a along the edge's own short way, the same way the snap point is placed below
    const a = g.edges[e], b = g.edges[e + 1], ax0 = dLon(p[0], g.lon[a]), ax = ax0 * c, ay = g.lat[a] - p[1], bx = (ax0 + dLon(g.lon[a], g.lon[b])) * c, by = g.lat[b] - p[1];
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, u = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0, x = ax + dx * u, y = ay + dy * u, d2 = x * x + y * y;
    if (d2 < best.d2) best = { d2, a, b, u };
  }
  const q = [g.lon[best.a] + dLon(g.lon[best.a], g.lon[best.b]) * best.u, g.lat[best.a] + (g.lat[best.b] - g.lat[best.a]) * best.u];
  return { ...best, at: q, km: hav(p, q), toA: hav(q, [g.lon[best.a], g.lat[best.a]]), toB: hav(q, [g.lon[best.b], g.lat[best.b]]) };
}
// Dijkstra with a binary heap from several starts (node, starting distance) over the whole network: distances and back-links
export function dijkstra(g, starts) {
  const dist = new Float64Array(g.n).fill(Infinity), prev = new Int32Array(g.n).fill(-1), done = new Uint8Array(g.n), h = [];
  const push = (d, i) => { h.push([d, i]); let k = h.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (h[p][0] <= h[k][0]) break;[h[p], h[k]] = [h[k], h[p]]; k = p } };
  const pop = () => { const top = h[0], last = h.pop(); if (h.length) { h[0] = last; let k = 0; for (; ;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < h.length && h[l][0] < h[m][0]) m = l; if (r < h.length && h[r][0] < h[m][0]) m = r; if (m === k) break;[h[m], h[k]] = [h[k], h[m]]; k = m } } return top };
  for (const [i, d] of starts) if (d < dist[i]) { dist[i] = d; push(d, i) }
  while (h.length) { const [d, k] = pop(); if (done[k]) continue; done[k] = 1; const a = g.adj[k]; for (let j = 0; j < a.length; j += 2) { const nd = d + a[j + 1]; if (nd < dist[a[j]]) { dist[a[j]] = nd; prev[a[j]] = k; push(nd, a[j]) } } }
  return { dist, prev };
}
// a sea leg: shore A, straight to the nearest point on a lane, along the lanes (shortest), off at the lane point nearest B, to B.
// Joining the lane part-way along an edge (not at its nearest node) avoids a spike out to a node and straight back.
export function seaLeg(A, B, g = seaGraph()) {
  const a = nearestOnLane(g, A), b = nearestOnLane(g, B), { dist, prev } = dijkstra(g, [[a.a, a.toA], [a.b, a.toB]]);
  let best = Infinity, end = -1; for (const [i, d] of [[b.a, b.toA], [b.b, b.toB]]) if (dist[i] + d < best) { best = dist[i] + d; end = i }
  const same = (a.a === b.a && a.b === b.b) || (a.a === b.b && a.b === b.a), direct = same ? hav(a.at, b.at) : Infinity;
  if (!(best < Infinity) && !same) throw new Use('no sea route joins those two stops on the lane network');
  let ids = [];
  if (direct > best) { ids = [end]; while (prev[ids[ids.length - 1]] >= 0) ids.push(prev[ids[ids.length - 1]]); ids.reverse() }
  const pts = [A.slice()], go = (c, step) => { const p = pts[pts.length - 1], q = [p[0] + dLon(p[0], c[0]), c[1]]; for (const d of densify(p, q, step)) pts.push(d) };
  go(a.at, 5); for (const i of ids) go([g.lon[i], g.lat[i]], 20); go(b.at, 20); go(B, 5);
  return { coords: pts, ids, shore: [a.km, b.km], on: [a, b] };
}

// ---------- stops ----------
const num = v => v !== '' && v !== undefined && Number.isFinite(+v);
function checkStop(name, lat, lon, where) {
  if (!name) throw new Use(`${where}: a stop needs a name, like "Troy:39.957,26.239"`);
  if (!num(lat) || !num(lon)) throw new Use(`${where}: stop "${name}" needs numbers for lat,lon, like "Troy:39.957,26.239"`);
  if (Math.abs(+lat) > 90) throw new Use(`${where}: stop "${name}" has latitude ${lat}, past 90: give lat first, then lon`);
  if (Math.abs(+lon) > 180) throw new Use(`${where}: stop "${name}" has longitude ${lon}, past 180`);
  return { name, lat: +lat, lon: +lon };
}
export function parseStops(arg) {
  if (!arg) throw new Use('give the stops, like "Troy:39.957,26.239 > Ithaca:38.37,20.72", or a CSV file with name,lat,lon');
  let stops;
  if (/\.csv$/i.test(arg)) {
    if (!fs.existsSync(arg)) throw new Use(`file not found: ${path.resolve(arg)}`);
    const rows = parseCsv(fs.readFileSync(arg, 'utf8'));
    if (!rows.length || !('name' in rows[0] && 'lat' in rows[0] && 'lon' in rows[0])) throw new Use(`${path.basename(arg)} needs a header name,lat,lon (and optionally by) and one row per stop`);
    stops = rows.map((r, i) => ({ ...checkStop(r.name, r.lat, r.lon, `row ${i + 2} of ${path.basename(arg)}`), by: (r.by || r.mode || '').toLowerCase() || null }));
  } else {
    stops = String(arg).split('>').map(s => s.trim()).filter(Boolean).map(p => {
      const m = /^(.*?)\s*:\s*([-+]?\d+(?:\.\d+)?)\s*,\s*([-+]?\d+(?:\.\d+)?)\s*$/.exec(p);
      if (!m) throw new Use(`stop "${p}" is not Name:lat,lon, like "Troy:39.957,26.239"`);
      return { ...checkStop(m[1].trim(), m[2], m[3], 'stops'), by: null };
    });
  }
  if (stops.length < 2) throw new Use('a trip needs at least two stops, joined with >, like "Troy:39.957,26.239 > Ithaca:38.37,20.72"');
  return stops;
}
export function legModes(stops, by) {
  const n = stops.length - 1;
  let list = by ? String(by).split(',').map(s => s.trim().toLowerCase()) : stops.slice(1).map(s => s.by || 'air');
  if (by && list.length === 1) list = Array(n).fill(list[0]);
  if (list.length !== n) throw new Use(`--by has ${list.length} modes for ${n} legs: give one mode for all, or one per leg like "${Array(n).fill('sea').join(',')}"`);
  for (const m of list) if (!MODES.includes(m)) throw new Use(`"${m}" is not a way to travel here: sea, road, air or walk`);
  return list;
}

async function roadLeg(A, B) {
  const url = `${OSRM}/route/v1/driving/${A[0]},${A[1]};${B[0]},${B[1]}?overview=full&geometries=geojson`;
  let r; try { r = await fetch(url, { headers: { 'User-Agent': 'odysseus-route/1.0 (journey map films)' } }) } catch (e) { throw new Use(`could not reach the OSRM server (${e.message}): check the connection, or use --by air`) }
  if (r.status === 429) throw new Use('the OSRM server says too many requests: wait a minute and try again, or use --by air');
  const j = await r.json().catch(() => ({}));
  if (j.code !== 'Ok' || !j.routes || !j.routes[0]) throw new Use(`OSRM found no road between those stops (${j.code || 'HTTP ' + r.status}): use --by air or --by walk for that leg`);
  return j.routes[0].geometry.coordinates;
}

function sourceText(modes) {
  const used = new Set(modes), L = [`Made by Odysseus scripts/route.mjs on ${new Date().toISOString().slice(0, 10)}. Stops as given by the maker.`];
  if (used.has('sea')) L.push(`Sea legs: shortest path over the lane network (Dijkstra), each stop joined to the nearest point on a lane by a straight line. ${MARNET_CREDIT} Data: vendor/triptrail/marnet.json.`);
  if (used.has('air')) L.push('Air legs: great circles on a sphere of radius 6371 km, computed here.');
  if (used.has('walk')) L.push('Walk legs: straight lines between the stops.');
  if (used.has('road')) L.push(`Road legs: ${OSRM_POLICY}`);
  L.push(`Method after Fangyuan025/triptrail (MIT), commit ${TRIPTRAIL_SHA}.`);
  const credit = [used.has('sea') ? 'Sea lanes: Eurostat SeaRoute (EUPL-1.2)' : '', used.has('road') ? '© OpenStreetMap contributors, routes by OSRM' : ''].filter(Boolean);
  if (credit.length) L.push(`Credit on screen or in the description: ${credit.join('; ')}.`);
  return L.join('\n') + '\n';
}

function opts(list, allowed) {
  const o = { _: [] };
  for (let i = 0; i < list.length; i++) {
    if (!list[i].startsWith('--')) { o._.push(list[i]); continue }
    const k = list[i].slice(2); if (!allowed.includes(k)) throw new Use(`--${k} is not a flag here: ${allowed.map(a => '--' + a).join(', ')}`);
    if (list[i + 1] === undefined) throw new Use(`--${k} needs a value`); o[k] = list[++i];
  }
  return o;
}
const yes = (v, flag, def) => { if (v === undefined) return def; if (/^(yes|true|1)$/i.test(v)) return true; if (/^(no|false|0)$/i.test(v)) return false; throw new Use(`${flag} is yes or no`) };

export async function line(a, say = console.log) {
  const o = opts(a, ['out', 'by', 'online']), stops = parseStops(o._[0]), modes = legModes(stops, o.by), online = yes(o.online, '--online', false);
  if (modes.includes('road') && !online) throw new Use(`road legs ask the OSRM public routing server on the internet, so they need --online yes (reasonable non-commercial use, 1 request a second); without it use --by air or --by walk for a straight line`);
  if (modes.includes('road')) say(`Roads from ${OSRM_POLICY}`);
  const out = o.out || 'trip.geojson', legs = [], notes = [];
  for (let i = 0; i < modes.length; i++) {
    const s = stops[i], t = stops[i + 1], A = [s.lon, s.lat], B = [t.lon, t.lat], m = modes[i], p = { from: s.name, to: t.name, by: m };
    let c;
    if (m === 'sea') {
      const r = seaLeg(A, B); c = r.coords; p.shore_km = r.shore.map(k => Math.round(k * 10) / 10);
      r.shore.forEach((k, j) => { if (k > FAR_KM) notes.push(`${j ? t.name : s.name} is ${Math.round(k)} km from the nearest sea lane (inland, or where the network is thin): the straight line from it to the lane may cross land`) });
    } else if (m === 'air') c = greatCircle(A, B);
    else if (m === 'walk') { const q = [A[0] + dLon(A[0], B[0]), B[1]]; c = [A, ...densify(A, q, 2)] }
    else { if (i) await new Promise(r => setTimeout(r, 1100)); c = await roadLeg(A, B) }
    p.km = Math.round(pathKm(c) * 10) / 10;
    legs.push({ type: 'Feature', properties: p, geometry: { type: 'LineString', coordinates: c.map(q => [Math.round(q[0] * 1e5) / 1e5, Math.round(q[1] * 1e5) / 1e5]) } });
  }
  const gj = { type: 'FeatureCollection', name: stops.map(s => s.name).join(' > '), route: { made: 'Odysseus scripts/route.mjs', triptrail: TRIPTRAIL_SHA, modes },
    features: [...stops.map((s, i) => ({ type: 'Feature', properties: { name: s.name, stop: i }, geometry: { type: 'Point', coordinates: [s.lon, s.lat] } })), ...legs] };
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(gj)); fs.writeFileSync(out + '.source.txt', sourceText(modes));
  say(`wrote ${path.resolve(out)}: ${stops.length} stops, ${legs.length} legs.`);
  for (const l of legs) say(`  ${l.properties.from} > ${l.properties.to}: ${l.properties.by}, ${l.properties.km} km${l.properties.shore_km ? ` (stops ${l.properties.shore_km.join(' km and ')} km from the lanes)` : ''}`);
  for (const n of new Set(notes)) say('  note: ' + n);
  say(`wrote ${path.resolve(out + '.source.txt')} (credits). Film it: node scripts/route.mjs film "${out}" --out <folder>`);
  return gj;
}

// ---------- trip to film data (world units: x = lon·cos(lat0), y = -lat, in degrees) ----------
export function readTrip(file) {
  if (!file || !fs.existsSync(file)) throw new Use(`file not found: ${file ? path.resolve(file) : '(none given)'}: make one with node scripts/route.mjs line ... --out trip.geojson`);
  let g; try { g = JSON.parse(fs.readFileSync(file, 'utf8')) } catch { throw new Use(`${path.basename(file)} is not GeoJSON`) }
  if (!Array.isArray(g.features)) throw new Use(`${path.basename(file)} has no features list: it is not GeoJSON`);
  let stops = g.features.filter(f => f.geometry?.type === 'Point').map((f, i) => ({ name: String(f.properties?.name ?? `Stop ${i + 1}`), lon: +f.geometry.coordinates[0], lat: +f.geometry.coordinates[1] }));
  const legs = g.features.filter(f => f.geometry?.type === 'LineString' && f.geometry.coordinates.length >= 2).map(f => ({ by: MODES.includes(f.properties?.by) ? f.properties.by : 'walk', coords: f.geometry.coordinates.map(c => [+c[0], +c[1]]), seconds: +f.properties?.seconds > 0 ? +f.properties.seconds : null }));
  if (!legs.length) throw new Use(`${path.basename(file)} has no route line in it: make it with node scripts/route.mjs line`);
  if (stops.length !== legs.length + 1) stops = [{ name: 'Start', lon: legs[0].coords[0][0], lat: legs[0].coords[0][1] }, ...legs.map((l, i) => ({ name: i === legs.length - 1 ? 'End' : `Stop ${i + 1}`, lon: l.coords.at(-1)[0], lat: l.coords.at(-1)[1] }))];
  for (const l of legs) for (const c of l.coords) if (!Number.isFinite(c[0]) || !Number.isFinite(c[1])) throw new Use(`${path.basename(file)} has a broken coordinate in a route line`);
  return { name: g.name || '', stops, legs };
}
export function filmData(trip, g = null, landGj = null) {
  // one continuous run of longitudes: each leg starts where the last one ended
  let prev = trip.legs[0].coords[0][0]; const legs = [], ll = [];
  for (const l of trip.legs) { const shift = prev + dLon(prev, l.coords[0][0]) - l.coords[0][0], c = l.coords.map(p => [p[0] + shift, p[1]]); for (let i = 1; i < c.length; i++) c[i][0] = c[i - 1][0] + dLon(c[i - 1][0], c[i][0]); legs.push({ ...l, coords: c }); prev = c.at(-1)[0]; ll.push(...c) }
  const stopLL = [legs[0].coords[0], ...legs.map(l => l.coords.at(-1))];
  const lats = ll.map(p => p[1]), lons = ll.map(p => p[0]), box = [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)];
  const k = Math.max(0.2, Math.cos((box[1] + box[3]) / 2 * RAD)), r4 = v => Math.round(v * 1e4) / 1e4, W = p => [r4(p[0] * k), r4(-p[1])];
  const lanes = [], land = [], pad = Math.max(8, 0.6 * Math.max(box[2] - box[0], box[3] - box[1])), c0 = (box[0] + box[2]) / 2, flat = c => c.flatMap(p => W(p).map(v => Math.round(v * 1000) / 1000));
  const inside = p => p[0] >= box[0] - pad && p[0] <= box[2] + pad && p[1] >= box[1] - pad && p[1] <= box[3] + pad;
  if (g) for (const l of g.lines) { // the shipping lanes near the trip, drawn faint behind it
    const c = [[c0 + dLon(c0, l[0][0]), l[0][1]]]; for (let i = 1; i < l.length; i++) c.push([c[i - 1][0] + dLon(c[i - 1][0], l[i][0]), l[i][1]]); if (c.some(inside)) lanes.push(flat(c));
  }
  // landGj: one GeoJSON, a list of them, or a function that picks them for the trip's box (see landFor)
  const pick = typeof landGj === 'function' ? landGj([box[0] - pad, box[1] - pad, box[2] + pad, box[3] + pad]) : { files: landGj ? [].concat(landGj) : [] };
  for (const gj of pick.files) for (const f of gj?.features || []) { // land rings whose box meets the trip's, moved by whole turns to sit beside it
    const gm = f.geometry || {}, polys = gm.type === 'Polygon' ? [gm.coordinates] : gm.type === 'MultiPolygon' ? gm.coordinates : [];
    for (const poly of polys) for (const [ri, ring0] of poly.entries()) {
      // longitudes made continuous; a ring that goes once round the globe (Antarctica) is closed over its pole
      const ring = [ring0[0].slice()]; for (let i = 1; i < ring0.length; i++) ring.push([ring[i - 1][0] + dLon(ring[i - 1][0], ring0[i][0]), ring0[i][1]]);
      if (Math.abs(ring.at(-1)[0] - ring[0][0]) > 180) { const pole = ring.reduce((s, p) => s + p[1], 0) < 0 ? -90 : 90; ring.push([ring.at(-1)[0], pole], [ring[0][0], pole]) }
      const lo = ring.map(p => p[0]), la = ring.map(p => p[1]), mid = (Math.min(...lo) + Math.max(...lo)) / 2, sh = c0 + dLon(c0, mid) - mid;
      const rb = [Math.min(...lo) + sh, Math.min(...la), Math.max(...lo) + sh, Math.max(...la)];
      if (rb[2] < box[0] - pad || rb[0] > box[2] + pad || rb[3] < box[1] - pad || rb[1] > box[3] + pad) continue;
      // the page fills nonzero: every outer ring turns one way, every hole (the Caspian) the other way
      const r = ring.map(p => [p[0] + sh, p[1]]); let area = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) area += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]);
      land.push(flat((area < 0) !== (ri > 0) ? r.reverse() : r));
    }
  }
  return { k: r4(k), name: trip.name, landName: pick.name || '', landCredit: pick.credit || '', stops: trip.stops.map((s, i) => { const [x, y] = W(stopLL[i]); return { name: s.name, x, y } }), legs: legs.map(l => ({ by: l.by, km: Math.round(pathKm(l.coords) * 10) / 10, seconds: l.seconds, pts: l.coords.map(W) })), lanes, land };
}

// ---------- the film's clock, marker and camera: one function the page and the self-test both run ----------
export function routeCore() {
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u) };
  const erf = x => { const s = x < 0 ? -1 : 1; x = Math.abs(x); const t = 1 / (1 + 0.3275911 * x); return s * (1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)) };
  const Phi = z => 0.5 * (1 + erf(z / Math.SQRT2));
  const angDiff = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d };
  // constant speed with a short speed-up after each stop and a slow-down into the next (position 0..1 for time 0..1)
  const ramp = (u, e = 0.18) => { u = clamp(u, 0, 1); const v = 1 / (1 - e); if (u < e) return v * u * u / (2 * e); if (u > 1 - e) { const r = 1 - u; return 1 - v * r * r / (2 * e) } return v * (u - e / 2) };
  function pointAt(L, s) {
    s = clamp(s, 0, L.len); let lo = 1, hi = L.cum.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (L.cum[m] < s) lo = m + 1; else hi = m }
    const a = L.pts[lo - 1], b = L.pts[lo], seg = L.cum[lo] - L.cum[lo - 1] || 1e-12, u = (s - L.cum[lo - 1]) / seg;
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  }
  // heading: the chord over a short stretch of the leg around s, so corners in the lanes turn smoothly
  const headAt = (L, s) => { const w = L.len * 0.035, a = pointAt(L, s - w), b = pointAt(L, s + w); return Math.atan2(b[1] - a[1], b[0] - a[0]) };
  const boxOf = pts => { let b = [Infinity, Infinity, -Infinity, -Infinity]; for (const p of pts) b = [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])]; return b };
  function timeline(D, P, aspect) {
    const legs = D.legs.map(l => { const cum = [0]; for (let i = 1; i < l.pts.length; i++) cum.push(cum[i - 1] + Math.hypot(l.pts[i][0] - l.pts[i - 1][0], l.pts[i][1] - l.pts[i - 1][1])); return { by: l.by, km: l.km, seconds: l.seconds, pts: l.pts, cum, len: cum[cum.length - 1] || 1e-9, box: boxOf(l.pts) } });
    const n = legs.length, hold = Math.max(0.2, +P.hold || 0), lead = 1, tail = Math.max(1, hold), pull = 1.8, minLeg = 0.8;
    const kmSum = legs.reduce((s, l) => s + l.km, 0) || 1;
    let T = +P.seconds > 0 ? +P.seconds - lead - hold * (n - 1) - tail - pull : clamp(2.4 * n + kmSum / 1500, 5, 50); T = Math.max(T, minLeg * n);
    const durs = legs.map(l => l.seconds > 0 ? l.seconds : minLeg + (T - minLeg * n) * l.km / kmSum);
    const segs = [], arrive = [0], depart = []; let t = 0; const add = (type, d, o) => { segs.push(Object.assign({ type, a: t, b: t + d }, o)); t += d };
    add('lead', lead, { leg: 0 }); depart.push(t);
    legs.forEach((L, i) => { add('leg', durs[i], { leg: i }); arrive.push(t); if (i < n - 1) { add('hold', hold, { leg: i }); depart.push(t) } });
    add('tail', tail, { leg: n - 1 }); add('pull', pull, { leg: n - 1 }); depart.push(Infinity);
    const all = boxOf([...legs.flatMap(l => l.pts), ...D.stops.map(s => [s.x, s.y])]);
    const spanOf = (b, pad, floor) => Math.max(floor, Math.max(b[2] - b[0], (b[3] - b[1]) * aspect) * pad);
    const fit = { cx: (all[0] + all[2]) / 2, cy: (all[1] + all[3]) / 2, span: spanOf(all, 1.3, 2) };
    const ls = legs.map(L => Math.min(fit.span, spanOf(L.box, 1.6, Math.max(2, fit.span * 0.45))));
    const zoom = segs.map(s => ({ a: s.a, b: s.b, v: Math.log(s.type === 'lead' || s.type === 'pull' ? fit.span : s.type === 'leg' ? ls[s.leg] : s.type === 'hold' ? 0.8 * Math.min(ls[s.leg], ls[s.leg + 1]) : 0.8 * ls[s.leg]) }));
    zoom[0].a = -1e9; zoom[zoom.length - 1].b = 1e9;
    return { legs, segs, arrive, depart, total: t, fit, zoom, stops: D.stops, n };
  }
  // the heading a viewer sees: a short Gaussian average (about ±0.4 s) of the path heading, so sharp lane corners turn over
  // a moment instead of in one frame
  function heading_(TL, t) {
    const sig = 0.2, N = 16; let x = 0, y = 0;
    for (let i = 0; i <= N; i++) { const o = (i / N * 4 - 2) * sig, w = Math.exp(-0.5 * (o / sig) ** 2), h = state(TL, t + o, true).heading; x += w * Math.cos(h); y += w * Math.sin(h) }
    return Math.atan2(y, x);
  }
  function state(TL, t, raw) {
    const { segs, legs } = TL, tt = clamp(t, 0, TL.total);
    let sg = segs[segs.length - 1]; for (const s of segs) if (tt < s.b) { sg = s; break }
    const u = clamp((tt - sg.a) / ((sg.b - sg.a) || 1), 0, 1), leg = sg.leg, L = legs[leg];
    const s = sg.type === 'lead' ? 0 : sg.type === 'leg' ? ramp(u) * L.len : L.len, reveal = legs.map((_, i) => i < leg ? 1 : i === leg ? s / L.len : 0);
    let heading = headAt(L, s), kind = L.by, swap = 1, holdStop = sg.type === 'lead' ? 0 : -1;
    if (sg.type === 'hold') { const N = legs[leg + 1]; heading += angDiff(heading, headAt(N, 0)) * smooth(u); holdStop = leg + 1; if (N.by !== kind) { swap = Math.abs(Math.cos(Math.PI * u)); if (u >= 0.5) kind = N.by } }
    if (sg.type === 'tail' || sg.type === 'pull') holdStop = legs.length;
    let along = s; for (let i = 0; i < leg; i++) along += legs[i].len;
    if (!raw) heading = heading_(TL, tt);
    return { t: tt, phase: sg.type, seg: sg, u, leg, s, pos: pointAt(L, s), heading, kind, swap, holdStop, reached: sg.type === 'lead' || sg.type === 'leg' ? leg + 1 : leg + 2, reveal, along };
  }
  // where the camera wants to look: the overview at the start and end, the marker in between (continuous everywhere)
  function target(TL, t) {
    const f = [TL.fit.cx, TL.fit.cy], first = [TL.stops[0].x, TL.stops[0].y], last = [TL.stops[TL.stops.length - 1].x, TL.stops[TL.stops.length - 1].y], mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    if (t <= 0) return f; if (t >= TL.total) return f;
    const st = state(TL, t, true);
    if (st.phase === 'lead') return mix(f, first, smooth(st.u));
    if (st.phase === 'pull') return mix(last, f, smooth(st.u));
    return st.pos;
  }
  // camera: the centre is a Gaussian average of where it wants to look (a little ahead); the zoom is the exact Gaussian blur
  // of its piecewise targets (erf), so it never steps, at stops or anywhere
  function camera(TL, t, mode) {
    if (mode === 'fit') return { cx: TL.fit.cx, cy: TL.fit.cy, span: TL.fit.span };
    const ahead = 0.25, sig = 0.45, N = 40; let sx = 0, sy = 0, sw = 0;
    for (let i = 0; i <= N; i++) { const o = (i / N * 4 - 2) * sig, w = Math.exp(-0.5 * (o / sig) ** 2), c = target(TL, t + ahead + o); sx += w * c[0]; sy += w * c[1]; sw += w }
    const zs = 0.7; let lz = 0; for (const z of TL.zoom) lz += z.v * (Phi((z.b - t - ahead) / zs) - Phi((z.a - t - ahead) / zs));
    return { cx: sx / sw, cy: sy / sw, span: Math.exp(lz) };
  }
  // a polygon cut to a rectangle (Sutherland–Hodgman), so the canvas never gets a continent-sized path far off screen
  function clipPoly(P, x0, y0, x1, y1) {
    const sides = [[p => p[0] >= x0, (a, b) => [x0, a[1] + (b[1] - a[1]) * (x0 - a[0]) / (b[0] - a[0])]], [p => p[0] <= x1, (a, b) => [x1, a[1] + (b[1] - a[1]) * (x1 - a[0]) / (b[0] - a[0])]],
      [p => p[1] >= y0, (a, b) => [a[0] + (b[0] - a[0]) * (y0 - a[1]) / (b[1] - a[1]), y0]], [p => p[1] <= y1, (a, b) => [a[0] + (b[0] - a[0]) * (y1 - a[1]) / (b[1] - a[1]), y1]]];
    for (const [inside, cut] of sides) {
      if (!P.length) break; const out = [];
      for (let i = 0; i < P.length; i++) { const a = P[(i + P.length - 1) % P.length], b = P[i], ia = inside(a), ib = inside(b); if (ib) { if (!ia) out.push(cut(a, b)); out.push(b) } else if (ia) out.push(cut(a, b)) }
      P = out;
    }
    return P;
  }
  // stop names placed so none overlaps another, a dot or the marker, and all stay in the frame: 8 places round each
  // dot, then the same 8 farther out with a short leader line; the name being visited is placed first
  function placeLabels(items, obstacles, W, H, S) {
    const m = S * 0.012, g = S * 0.016, pad = S * 0.004, out = [], dirs = [[1, 0], [-1, 0], [0.7, -0.7], [-0.7, -0.7], [0.7, 0.7], [-0.7, 0.7], [0, -1], [0, 1]];
    const area = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]) + pad) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]) + pad);
    const order = items.map((_, i) => i).sort((i, k) => (items[k].em - items[i].em) || (items[i].j - items[k].j));
    for (const i of order) {
      const it = items[i], [x, y] = it.q, w = it.w, h = it.h; let best = null;
      [1, 2.6, 4.2].forEach((R, ri) => dirs.forEach(([dx, dy], di) => {
        const cx = x + dx * g * R, cy = y + dy * g * R, bx = dx > 0.1 ? cx : dx < -0.1 ? cx - w : cx - w / 2, by = dy > 0.1 ? cy : dy < -0.1 ? cy - h : cy - h / 2, b = [bx, by, bx + w, by + h];
        const off = Math.max(0, m - b[0]) + Math.max(0, b[2] - (W - m)) + Math.max(0, m - b[1]) + Math.max(0, b[3] - (H - m));
        let ov = 0; for (const o of obstacles) ov += area(b, o); for (const p of out) ov += area(b, p.box);
        const score = off * 1e6 + ov * 1e3 + ri * 100 + di; if (!best || score < best.score) best = { score, box: b, ri, off };
      }));
      let b = best.box; if (best.off > 0) { const sx = Math.max(0, m - b[0]) - Math.max(0, b[2] - (W - m)), sy = Math.max(0, m - b[1]) - Math.max(0, b[3] - (H - m)); b = [b[0] + sx, b[1] + sy, b[2] + sx, b[3] + sy] }
      out.push({ j: it.j, box: b, lead: best.ri > 0 || best.off > 0 });
    }
    return out.sort((a, b) => a.j - b.j);
  }
  return { timeline, state, camera, target, pointAt, headAt, ramp, smooth, angDiff, clamp, clipPoly, placeLabels };
}

// ---------- the page ----------
export function pageHtml(D, init, [W, H]) {
  const j = v => JSON.stringify(v).replace(/</g, '\\u003c');
  const PARAMS = [
    { name: 'look', label: 'Look', type: 'choice', options: Object.keys(PALETTES), value: init.look, live: true },
    { name: 'marker', label: 'Marker', type: 'choice', options: MARKERS, value: init.marker, live: true },
    { name: 'camera', label: 'Camera', type: 'choice', options: CAMERAS, value: init.camera, live: true },
    { name: 'labels', label: 'Stop names', type: 'bool', value: init.labels, live: true },
    { name: 'hold', label: 'Pause at each stop (s)', type: 'number', min: 0.2, max: 4, step: 0.1, value: init.hold, live: true },
    { name: 'lanes', label: 'Shipping lanes behind', type: 'bool', value: init.lanes, live: true },
  ];
  return `<!doctype html>
<html><head><meta charset="utf-8"><title>${String(D.name || 'route').replace(/[<&]/g, '')}</title>
<!-- Journey map made by Odysseus scripts/route.mjs. ${MARNET_CREDIT} -->
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}canvas{display:block;margin:0 auto;height:100vh;width:auto;max-width:100vw;object-fit:contain;touch-action:none;cursor:grab}</style>
</head><body><canvas id="c" width="${W}" height="${H}"></canvas>
<script>
const DATA = ${j(D)}, PALETTES = ${j(PALETTES)}, INIT = ${j(init)}, PARAMS = ${j(PARAMS)};
const CORE = (${routeCore.toString()})();
(function () {
  const RAD = Math.PI / 180, cv = document.getElementById('c'), ctx = cv.getContext('2d'), W = cv.width, H = cv.height, S = Math.min(W, H), FONT = 'Helvetica, Arial, sans-serif';
  const P = Object.assign({}, INIT), user = { px: 0, py: 0, z: 1 }, clamp = CORE.clamp;
  let TL = CORE.timeline(DATA, P, W / H), lastT = 0, view = { sc: 1 };
  const nice = v => { const p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p; return (m >= 5 ? 5 : m >= 2 ? 2 : 1) * p };
  const KIND = { sea: 'ship', air: 'plane', road: 'car', walk: 'dot' };
  function marker(kind, q, ang, m, C) {
    ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(ang); ctx.scale(m, m); ctx.lineWidth = 0.12; ctx.strokeStyle = C.bg; ctx.fillStyle = C.accent; ctx.lineJoin = 'round';
    ctx.beginPath();
    if (kind === 'ship') { ctx.moveTo(1, 0); ctx.quadraticCurveTo(0.55, 0.42, 0, 0.42); ctx.lineTo(-0.95, 0.34); ctx.lineTo(-0.95, -0.34); ctx.lineTo(0, -0.42); ctx.quadraticCurveTo(0.55, -0.42, 1, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = C.bg; ctx.fillRect(-0.6, -0.18, 0.5, 0.36) }
    else if (kind === 'plane') { const h = [[1, 0], [0.8, 0.09], [0.22, 0.12], [-0.08, 0.86], [-0.3, 0.86], [-0.12, 0.12], [-0.66, 0.1], [-0.86, 0.38], [-0.98, 0.38], [-0.9, 0]]; h.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); for (let i = h.length - 2; i > 0; i--) ctx.lineTo(h[i][0], -h[i][1]); ctx.closePath(); ctx.fill(); ctx.stroke() }
    else if (kind === 'car') { const r = 0.2; ctx.moveTo(-0.9 + r, -0.45); ctx.lineTo(0.9 - r, -0.45); ctx.quadraticCurveTo(0.9, -0.45, 0.9, -0.45 + r); ctx.lineTo(0.9, 0.45 - r); ctx.quadraticCurveTo(0.9, 0.45, 0.9 - r, 0.45); ctx.lineTo(-0.9 + r, 0.45); ctx.quadraticCurveTo(-0.9, 0.45, -0.9, 0.45 - r); ctx.lineTo(-0.9, -0.45 + r); ctx.quadraticCurveTo(-0.9, -0.45, -0.9 + r, -0.45); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = C.bg; ctx.fillRect(0.18, -0.32, 0.26, 0.64) }
    else { ctx.arc(0, 0, 0.42, 0, Math.PI * 2); ctx.fill(); ctx.stroke() }
    ctx.restore();
  }
  function draw(t) {
    lastT = t; const C = PALETTES[P.look] || PALETTES.ink, st = CORE.state(TL, t), c0 = CORE.camera(TL, t, P.camera);
    const cam = { cx: c0.cx + user.px, cy: c0.cy + user.py, span: c0.span / user.z }, sc = W / cam.span, tilt = P.camera === 'follow-tilt';
    const sp = Math.sin(tilt ? 40 * RAD : 0), cp = Math.cos(tilt ? 40 * RAD : 0), Dz = H * 1.6, oy = tilt ? H * 0.62 : H / 2;
    const pr = (x, y) => { const dx = (x - cam.cx) * sc; let dy = (y - cam.cy) * sc; if (!tilt) return [W / 2 + dx, oy + dy]; dy = Math.min(dy, Dz / sp * 0.8); const z = Dz - dy * sp; return [W / 2 + Dz * dx / z, oy + Dz * dy * cp / z] };
    const poly = pts => { ctx.beginPath(); for (let i = 0; i < pts.length; i++) { const q = pr(pts[i][0], pts[i][1]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]) } };
    view = { sc }; if (window.film) window.film.view = { cx: cam.cx, cy: cam.cy, sc, oy, tilt, k: DATA.k, W, H };
    ctx.setLineDash([]); ctx.globalAlpha = 1; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.fillStyle = DATA.land.length ? C.water : C.bg; ctx.fillRect(0, 0, W, H);
    // graticule, as flowmap draws it (over the sea; the land covers it)
    const hx = cam.span * (tilt ? 2.5 : 0.8), hy = cam.span / (W / H) * (tilt ? 3 : 0.8), x0 = cam.cx - hx, x1 = cam.cx + hx, y0 = cam.cy - hy, y1 = cam.cy + hy, step = nice(cam.span / DATA.k / 5);
    ctx.strokeStyle = C.grid; ctx.lineWidth = Math.max(1, S * 0.0012);
    for (let lon = Math.floor(x0 / DATA.k / step) * step, i = 0; lon * DATA.k <= x1 && i < 300; lon += step, i++) { poly([[lon * DATA.k, y0], [lon * DATA.k, y1]]); ctx.stroke() }
    for (let lat = Math.floor(-y1 / step) * step, i = 0; lat <= -y0 && i < 300; lat += step, i++) { poly([[x0, -lat], [x1, -lat]]); ctx.stroke() }
    // land in the paper colour with a thin coast
    // every ring projected, then cut to a margin round the frame (the cut edges lie off screen), then filled nonzero
    if (DATA.land.length) { ctx.beginPath(); for (const l of DATA.land) { const pts = []; for (let i = 0; i < l.length; i += 2) pts.push(pr(l[i], l[i + 1])); const c = CORE.clipPoly(pts, -W * 0.25, -H * 0.25, W * 1.25, H * 1.25); if (c.length < 3) continue; c.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath() } ctx.fillStyle = C.bg; ctx.fill('nonzero'); ctx.globalAlpha = 0.35; ctx.strokeStyle = C.text; ctx.lineWidth = Math.max(1, S * 0.0012); ctx.stroke(); ctx.globalAlpha = 1 }
    // the shipping lanes, faint
    if (P.lanes && DATA.lanes.length) { ctx.globalAlpha = DATA.land.length ? 0.35 : 0.7; ctx.strokeStyle = DATA.land.length ? C.bg : C.water; ctx.lineWidth = Math.max(1, S * 0.0018); ctx.beginPath(); for (const l of DATA.lanes) for (let i = 0; i < l.length; i += 2) { const q = pr(l[i], l[i + 1]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]) } ctx.stroke(); ctx.globalAlpha = 1 }
    // the route so far: sea and road solid, air dashed, walk dotted
    const lw = S * 0.0065; ctx.strokeStyle = C.accent; ctx.lineWidth = lw;
    TL.legs.forEach((L, i) => { const f = st.reveal[i]; if (f <= 0) return; const e = f * L.len, pts = []; for (let j = 0; j < L.pts.length && L.cum[j] < e; j++) pts.push(L.pts[j]); pts.push(CORE.pointAt(L, e)); ctx.setLineDash(L.by === 'air' ? [lw * 2.6, lw * 2] : L.by === 'walk' ? [0.1, lw * 2] : []); poly(pts); ctx.stroke() });
    ctx.setLineDash([]);
    // stops: reached ones filled, the ones ahead as rings; a ring spreads on arrival
    DATA.stops.forEach((s0, j) => { const q = pr(s0.x, s0.y), done = j < st.reached; ctx.beginPath(); ctx.arc(q[0], q[1], S * (done ? 0.0085 : 0.006), 0, Math.PI * 2); if (done) { ctx.fillStyle = C.text; ctx.fill() } else { ctx.globalAlpha = 0.45; ctx.strokeStyle = C.text; ctx.lineWidth = S * 0.002; ctx.stroke(); ctx.globalAlpha = 1 } });
    if ((st.phase === 'hold' || st.phase === 'tail') && st.holdStop >= 0) { const a = clamp((st.t - st.seg.a) / 0.7, 0, 1), s0 = DATA.stops[st.holdStop], q = pr(s0.x, s0.y); if (a < 1) { ctx.globalAlpha = 1 - a; ctx.strokeStyle = C.accent; ctx.lineWidth = S * 0.003; ctx.beginPath(); ctx.arc(q[0], q[1], S * (0.01 + 0.045 * a), 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1 } }
    // names: each fades in on arrival and grows while the marker waits there
    // the marker, turned to its heading as seen on screen (placed now so the names can keep clear of it)
    const kind = P.marker === 'auto' ? KIND[st.kind] || 'dot' : P.marker, m = S * 0.03 * (P.marker === 'auto' ? Math.max(0.05, st.swap) : 1), q = pr(st.pos[0], st.pos[1]);
    const labels = [];
    if (P.labels) {
      const items = [];
      DATA.stops.forEach((s0, j) => {
        const arr = TL.arrive[j], a = j === 0 ? 1 : clamp((st.t - arr) / 0.35, 0, 1); if (a <= 0) return;
        const p = pr(s0.x, s0.y); if (p[0] < 0 || p[1] < 0 || p[0] > W || p[1] > H) return; // a stop off the frame keeps its name off it too
        const em = clamp((st.t - arr + (j === 0 ? 1 : 0)) / 0.3, 0, 1) * clamp((TL.depart[j] + 0.3 - st.t) / 0.3, 0, 1), size = Math.round(S * 0.028 * (1 + 0.25 * em));
        ctx.font = '600 ' + size + 'px ' + FONT; items.push({ j, a, em, size, q: p, w: ctx.measureText(s0.name).width + size * 0.28, h: size * 1.25 });
      });
      const r = S * 0.009, obstacles = DATA.stops.map(s0 => { const p = pr(s0.x, s0.y); return [p[0] - r, p[1] - r, p[0] + r, p[1] + r] }).concat([[q[0] - m, q[1] - m, q[0] + m, q[1] + m]]);
      for (const L of CORE.placeLabels(items, obstacles, W, H, S)) {
        const it = items.find(x => x.j === L.j), b = L.box, name = DATA.stops[L.j].name; labels.push({ name, box: b.map(v => Math.round(v * 10) / 10), lead: L.lead });
        ctx.globalAlpha = it.a * (0.8 + 0.2 * it.em);
        if (L.lead) { const nx = clamp(it.q[0], b[0], b[2]), ny = clamp(it.q[1], b[1], b[3]); ctx.strokeStyle = C.text; ctx.lineWidth = Math.max(1, S * 0.0016); ctx.beginPath(); ctx.moveTo(it.q[0], it.q[1]); ctx.lineTo(nx, ny); ctx.stroke() }
        ctx.font = '600 ' + it.size + 'px ' + FONT; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.lineWidth = it.size * 0.28; ctx.strokeStyle = C.bg; ctx.fillStyle = C.text;
        const lx = b[0] + it.size * 0.14, ly = (b[1] + b[3]) / 2; ctx.strokeText(name, lx, ly); ctx.fillText(name, lx, ly); ctx.globalAlpha = 1;
      }
    }
    if (window.film) window.film.labels = labels;
    const e = cam.span * 1e-3, q2 = pr(st.pos[0] + Math.cos(st.heading) * e, st.pos[1] + Math.sin(st.heading) * e);
    marker(kind, q, Math.atan2(q2[1] - q[1], q2[0] - q[0]), m, C);
  }
  function set(o) {
    for (const k of Object.keys(o || {})) {
      const p = PARAMS.find(x => x.name === k); if (!p) throw Error(k + ' is not a setting here: ' + PARAMS.map(x => x.name).join(', '));
      let v = o[k];
      if (p.type === 'number') { v = +v; if (!Number.isFinite(v)) throw Error(k + ' is a number'); v = Math.min(p.max, Math.max(p.min, v)) }
      else if (p.type === 'bool') v = v === true || v === 1 || /^(yes|true|1)$/i.test(String(v));
      else if (p.type === 'choice' && p.options.indexOf(v) < 0) throw Error(k + ' is one of ' + p.options.join(', '));
      p.value = v; P[k] = v;
      if (k === 'hold') { TL = CORE.timeline(DATA, P, W / H); window.film.seconds = TL.total }
    }
    draw(Math.min(lastT, TL.total)); return window.film;
  }
  window.film = { seconds: TL.total, ready: Promise.resolve(), smooth: true, draw, params: PARAMS, set };
  // a viewer can pan (drag) and zoom (wheel) the map; a double click puts the camera back. A render never touches these.
  if (cv.addEventListener) {
    let drag = null;
    cv.addEventListener('wheel', e => { e.preventDefault(); user.z = clamp(user.z * Math.exp(-e.deltaY * 0.0015), 0.2, 40); draw(lastT) }, { passive: false });
    cv.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; if (cv.setPointerCapture) cv.setPointerCapture(e.pointerId) });
    cv.addEventListener('pointermove', e => { if (!drag) return; const f = W / cv.getBoundingClientRect().width; user.px -= (e.clientX - drag[0]) * f / view.sc; user.py -= (e.clientY - drag[1]) * f / view.sc; drag = [e.clientX, e.clientY]; draw(lastT) });
    cv.addEventListener('pointerup', () => { drag = null });
    cv.addEventListener('dblclick', () => { user.px = 0; user.py = 0; user.z = 1; draw(lastT) });
  }
  draw(0);
})();
</script></body></html>
`;
}

export async function film(a, say = console.log) {
  const o = opts(a, ['out', 'seconds', 'size', 'look', 'marker', 'camera', 'labels', 'hold', 'lanes']), trip = readTrip(o._[0]);
  if (!o.out) throw new Use('give --out <folder> for film.html');
  const size = parseSize(o.size || '1080x1920'), l = o.look || 'ink'; look(l);
  const marker = (o.marker || 'auto').toLowerCase(), camera = (o.camera || 'follow').toLowerCase();
  if (!MARKERS.includes(marker)) throw new Use(`--marker ${o.marker} is not a marker: ${MARKERS.join(', ')}`);
  if (!CAMERAS.includes(camera)) throw new Use(`--camera ${o.camera} is not a camera: ${CAMERAS.join(', ')}`);
  const hold = o.hold === undefined ? 0.8 : +o.hold; if (!(Number.isFinite(hold) && hold >= 0.2 && hold <= 4)) throw new Use('--hold is the pause at each stop in seconds, 0.2 to 4');
  let seconds = 0; if (o.seconds !== undefined && o.seconds !== 'auto') { seconds = +o.seconds; if (!(Number.isFinite(seconds) && seconds > 0 && seconds <= 600)) throw new Use('--seconds is auto or a length in seconds up to 600') }
  const init = { look: l, marker, camera, labels: yes(o.labels, '--labels', true), hold, lanes: yes(o.lanes, '--lanes', false), seconds };
  // the lanes are only drawn behind the trip, so a copy without marnet.json still films air and walk trips, without them
  let picked = null; const lanesHere = fs.existsSync(MARNET) || !!SEA;
  const D = filmData(trip, lanesHere ? seaGraph() : null, box => (picked = landFor(box))), TL = routeCore().timeline(D, init, size[0] / size[1]);
  if (seconds && TL.total > seconds + 0.01) throw new Use(`--seconds ${seconds} is too short for ${D.legs.length} legs with ${hold} s at each stop: give at least ${Math.ceil(TL.total)}, or auto`);
  fs.mkdirSync(o.out, { recursive: true });
  const page = path.join(o.out, 'film.html'); fs.writeFileSync(page, pageHtml(D, init, size));
  const src = o._[0] + '.source.txt'; fs.writeFileSync(path.join(o.out, 'source.txt'), (fs.existsSync(src) ? fs.readFileSync(src, 'utf8') : sourceText(D.legs.map(x => x.by))) + (D.land.length ? D.landCredit + '\n' : 'Land: not drawn (the data/land-*.json files are missing).\n'));
  const mp4 = path.join(o.out, 'route.mp4'), R = path.join(HERE, 'render.mjs'), stills = [0.5, TL.arrive[1], TL.arrive[Math.ceil(D.legs.length / 2)] - 0.4, TL.total - 0.1].map(v => Math.max(0, v).toFixed(2)).join(',');
  say(`wrote ${path.resolve(page)}: ${D.stops.length} stops, ${D.legs.length} legs (${D.legs.map(x => x.by).join(', ')}), ${TL.total.toFixed(1)} s at ${size.join('x')}, look ${l}, marker ${marker}, camera ${camera}, land ${D.landName || 'none'}.`);
  say(`wrote ${path.resolve(path.join(o.out, 'source.txt'))} (credits: put them on screen or in the description).`);
  if (picked && picked.fallback) say('note: data/land-50m.json and data/land-10m-islands.json are not in this copy (installed plugins leave them out), so the land is the coarser 1:110m and small islands are missing. For the finer coast, get the full repo: git clone https://github.com/shihaanhussain/odysseus');
  if (!lanesHere) say('note: vendor/triptrail/marnet.json is not in this copy, so no shipping lanes are drawn behind the trip. For them, get the full repo: git clone https://github.com/shihaanhussain/odysseus');
  say(`Render: node "${R}" "${page}" "${mp4}" --fps 30 --shape ${size.join('x')}`);
  say(`Contact sheet: node "${R}" "${page}" "${path.join(o.out, 'sheet.jpg')}" --shape ${size.join('x')} --still ${stills}`);
  say('Open film.html in a browser to look around: drag to pan, wheel to zoom, double click to reset.');
}

// ---------- self-test (no network) ----------
function fakePage(html) {
  const js = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>')), log = [], W = +/width="(\d+)"/.exec(html)[1], H = +/height="(\d+)"/.exec(html)[1];
  const fmt = v => typeof v === 'number' ? v.toFixed(2) : String(v);
  // a tiny recorder: every fill keeps its path (untransformed draws only) so a colour can be read back at a pixel
  let style = '', depth = 0, pathNow = [], fills = [], font = 10;
  const own = { measureText: s => ({ width: String(s).length * font * 0.58 }), save: () => { depth++ }, restore: () => { depth-- }, beginPath: () => { pathNow = [] }, moveTo: (x, y) => { pathNow.push([[x, y]]) }, lineTo: (x, y) => { pathNow.length ? pathNow.at(-1).push([x, y]) : pathNow.push([[x, y]]) },
    fill: rule => { if (!depth) fills.push({ style, rule: rule || 'nonzero', sub: pathNow.map(s => s.slice()) }) }, fillRect: (x, y, w, h) => { if (!depth) fills.push({ style, sub: [[[x, y], [x + w, y], [x + w, y + h], [x, y + h]]] }) } };
  const ctx = new Proxy({}, { get: (o, k) => (...x) => { log.push(String(k) + '(' + x.map(fmt).join(',') + ')'); if (own[k]) return own[k](...x) }, set: (o, k, v) => { log.push(String(k) + '=' + fmt(v)); if (k === 'fillStyle') style = v; if (k === 'font') font = +(/(\d+)px/.exec(v) || [0, 10])[1]; return true } });
  const win = {}; vm.runInNewContext(js, { window: win, document: { getElementById: () => ({ width: W, height: H, getContext: () => ctx }) } });
  const wind = (sub, x, y) => { let w = 0, c = 0; for (const s of sub) for (let i = 0, j = s.length - 1; i < s.length; j = i++) { const [xi, yi] = s[i], [xj, yj] = s[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) { c++; w += yj > yi ? 1 : -1 } } return [w, c] };
  const colourAt = (x, y) => { for (let i = fills.length - 1; i >= 0; i--) { const [w, c] = wind(fills[i].sub, x, y); if (fills[i].rule === 'evenodd' ? c % 2 : w) return fills[i].style } return null };
  // the colour drawn at a latitude, longitude (flat cameras), or null when it is off the frame
  const colourOf = (lat, lon) => { const v = win.film.view, x = W / 2 + (lon * v.k - v.cx) * v.sc, y = v.oy + (-lat - v.cy) * v.sc; return x < 0 || y < 0 || x >= W || y >= H ? null : colourAt(x, y) };
  return { film: win.film, frame: t => { log.length = 0; fills = []; win.film.draw(t); return log.join('|') }, colourOf, fills: () => fills };
}
export async function selfTest() {
  const ok = [], no = [], t = async (name, f) => { let r = false; try { r = !!(await f()) } catch (e) { name += ' (' + e.message + ')' } (r ? ok : no).push(name) };
  const g = seaGraph(), C = routeCore();
  const P = { Piraeus: [23.63, 37.94], Venice: [12.33, 45.43], Marseille: [5.36, 43.3], Alexandria: [29.88, 31.2], Barcelona: [2.17, 41.38], Genoa: [8.93, 44.41], Naples: [14.27, 40.84], Tunis: [10.3, 36.82] };
  const land = { 'the Peloponnese (Tripoli)': [22.37, 37.51], 'central Italy (Perugia)': [12.39, 43.11], 'Sicily (Enna)': [14.28, 37.57], 'Sardinia': [9.0, 40.1], 'Corsica': [9.1, 42.15], 'Crete': [24.9, 35.2], 'Calabria': [16.3, 39.0] };
  const pairs = [['Piraeus', 'Venice'], ['Marseille', 'Alexandria'], ['Barcelona', 'Genoa'], ['Naples', 'Tunis']], legs = {};
  for (const [a, b] of pairs) legs[a + b] = seaLeg(P[a], P[b], g);
  await t('sea routes between Mediterranean ports use only marnet edges between the shore links', () => Object.values(legs).every(r => r.ids.length > 2 && [r.on[0].a, r.on[0].b].includes(r.ids[0]) && [r.on[1].a, r.on[1].b].includes(r.ids.at(-1)) && r.ids.every((id, i) => !i || g.adj[r.ids[i - 1]].some((v, j) => j % 2 === 0 && v === id))));
  await t('every Odyssey stop (Troy to Ithaca) finds a lane within 60 km', () => [[26.239, 39.957], [25.55, 40.87], [23.2, 36.44], [10.86, 33.81], [15.16, 37.56], [14.95, 38.47], [13.05, 41.23], [15.6, 38.2], [20.72, 38.37]].every(p => { const n = nearestOnLane(g, p); return n.km < 60 && Math.abs(hav(p, n.at) - n.km) < 1e-6 }));
  await t('a ship leaving a stop joins the lane part-way, with no spike out and back (Troy, Ismaros, Cape Malea)', () => {
    const S3 = [[26.239, 39.957], [25.55, 40.87], [23.2, 36.44]], D3 = filmData({ name: 't', stops: [{ name: 'a' }, { name: 'b' }, { name: 'c' }], legs: [{ by: 'sea', coords: seaLeg(S3[0], S3[1], g).coords }, { by: 'sea', coords: seaLeg(S3[1], S3[2], g).coords }] }, null), T3 = C.timeline(D3, { hold: 0.8 }, 9 / 16);
    let last = null; for (let x = 0; x <= T3.total; x += 1 / 60) { const h = C.state(T3, x).heading; if (last !== null && Math.abs(C.angDiff(last, h)) > 12 * RAD) return false; last = h } return true;
  });
  await t('sea routes never pass within 15 km of known inland points', () => Object.values(legs).every(r => { const d = r.coords.flatMap((p, i) => i ? densify(r.coords[i - 1], p, 3) : [p]); return Object.values(land).every(L => Math.min(...d.map(p => hav(p, L))) > 15) }));
  await t('the Piraeus to Venice route rounds the Peloponnese or takes the Corinth canal, then runs up the Adriatic', () => { const c = legs.PiraeusVenice.coords; return c.some(p => p[0] < 21.5 && p[1] < 40.5 && p[1] > 36) && c.some(p => p[1] > 42 && p[0] > 13 && p[0] < 19.5) });
  await t('each sea route is longer than its great circle but less than twice it', () => pairs.every(([a, b]) => { const s = pathKm(legs[a + b].coords), gc = hav(P[a], P[b]); return s > gc && s < 2 * gc }));
  await t('the air route lies on the great circle: London to New York midpoint latitude matches the midpoint formula', () => {
    const A = [-0.4543, 51.47], B = [-73.7781, 40.6413], c = greatCircle(A, B, 5);
    const f1 = A[1] * RAD, f2 = B[1] * RAD, dl = (B[0] - A[0]) * RAD, bx = Math.cos(f2) * Math.cos(dl), by = Math.cos(f2) * Math.sin(dl), lat = Math.atan2(Math.sin(f1) + Math.sin(f2), Math.sqrt((Math.cos(f1) + bx) ** 2 + by ** 2)) / RAD, lon = A[0] + Math.atan2(by, Math.cos(f1) + bx) / RAD;
    // the line's own halfway point (by distance along it) against the textbook midpoint
    const half = pathKm(c) / 2; let s = 0, m = c[0]; for (let i = 1; i < c.length; i++) { const d = hav(c[i - 1], c[i]); if (s + d >= half) { const u = (half - s) / d; m = [c[i - 1][0] + (c[i][0] - c[i - 1][0]) * u, c[i - 1][1] + (c[i][1] - c[i - 1][1]) * u]; break } s += d }
    return Math.abs(m[1] - lat) < 0.02 && Math.abs(m[0] - lon) < 0.05 && lat > 52 && Math.abs(pathKm(c) - hav(A, B)) < 1;
  });
  await t('a flight across the date line stays one continuous line (Tokyo to Los Angeles)', () => { const c = greatCircle([139.78, 35.55], [-118.41, 33.94]); return c.every((p, i) => !i || Math.abs(p[0] - c[i - 1][0]) < 5) && c.at(-1)[0] > 180 });
  const D = filmData({ name: 'test', stops: [{ name: 'Piraeus' }, { name: 'Venice' }, { name: 'Genoa' }], legs: [{ by: 'sea', coords: legs.PiraeusVenice.coords }, { by: 'air', coords: greatCircle(P.Venice, P.Genoa) }] }, g, loadLand());
  await t('the film data carries the shipping lanes and, when data/land-110m.json is there, the land near the trip', () => D.lanes.length > 20 && (!fs.existsSync(LAND) || D.land.length > 3));
  const TL = C.timeline(D, { hold: 0.8 }, 9 / 16), ts = Array.from({ length: Math.ceil(TL.total * 60) + 1 }, (_, i) => i / 60);
  await t('the marker moves only forward along the line, and pauses at the stop', () => { const a = ts.map(x => C.state(TL, x).along); const h = TL.segs.find(s => s.type === 'hold'); return a.every((v, i) => !i || v >= a[i - 1] - 1e-9) && C.state(TL, h.a + 0.1).along === C.state(TL, h.b - 0.1).along && a.at(-1) > a[0] });
  await t('the marker turns smoothly, during the pause too (no heading step over 12 degrees a frame)', () => ts.every((x, i) => !i || Math.abs(C.angDiff(C.state(TL, ts[i - 1]).heading, C.state(TL, x).heading)) < 12 * RAD));
  for (const mode of ['follow', 'follow-tilt', 'fit']) await t(`the ${mode} camera is continuous (no jump over 2% of the frame or 2% zoom in a 60 fps frame)`, () => { const c = ts.map(x => C.camera(TL, x, mode)); return c.every((v, i) => !i || (Math.hypot(v.cx - c[i - 1].cx, v.cy - c[i - 1].cy) / v.span < 0.02 && Math.abs(Math.log(v.span / c[i - 1].span)) < 0.02)) });
  await t('the follow camera keeps the marker in the frame', () => ts.every(x => { const c = C.camera(TL, x, 'follow'), p = C.state(TL, x).pos; return Math.abs(p[0] - c.cx) < c.span / 2 && Math.abs(p[1] - c.cy) < c.span * 16 / 9 / 2 }));
  await t('the timeline is deterministic (same t, same state and camera)', () => JSON.stringify([C.state(TL, 3.3), C.camera(TL, 3.3, 'follow')]) === JSON.stringify([C.state(TL, 3.3), C.camera(TL, 3.3, 'follow')]));
  const init = { look: 'ink', marker: 'auto', camera: 'follow', labels: true, hold: 0.8, lanes: true, seconds: 0 }, pg = fakePage(pageHtml(D, init, [540, 960]));
  await t('the page sets window.film with seconds, ready, draw and a frame that draws', () => pg.film.seconds > 3 && typeof pg.film.draw === 'function' && pg.film.ready && pg.frame(2).length > 50);
  await t('the page draws the same frame twice for the same t (seekable)', () => pg.frame(4.2) === pg.frame(4.2) && pg.frame(1) !== pg.frame(4.2));
  const types = ['number', 'choice', 'color', 'bool', 'text'];
  await t('film.params lists 3 to 6 valid settings', () => { const p = pg.film.params; return Array.isArray(p) && p.length >= 3 && p.length <= 6 && p.every(x => typeof x.name === 'string' && typeof x.label === 'string' && types.includes(x.type) && typeof x.live === 'boolean' && x.value !== undefined && (x.type !== 'choice' || x.options.includes(x.value)) && (x.type !== 'number' || (x.min <= x.value && x.value <= x.max && x.step > 0))) });
  await t('film.set on each live setting changes the frame', () => pg.film.params.filter(p => p.live).every(p => {
    const at = pg.film.seconds * 0.55, before = pg.frame(at), keep = p.value;
    const tries = p.type === 'choice' ? p.options.filter(v => v !== keep) : p.type === 'bool' ? [!keep] : [Math.min(p.max, keep + p.step * 10), Math.max(p.min, keep - p.step * 3)];
    const changed = tries.some(v => { pg.film.set({ [p.name]: v }); return pg.frame(at) !== before });
    pg.film.set({ [p.name]: keep }); return changed && pg.frame(at) === before;
  }));
  await t('film.set refuses an unknown setting or a bad choice', () => { let n = 0; try { pg.film.set({ colour: 1 }) } catch { n++ } try { pg.film.set({ look: 'neon' }) } catch { n++ } return n === 2 });
  if (fs.existsSync(LAND)) {
    // the Odyssey (Troy to Ithaca by sea), with a walk on to Ankara so Anatolia is in the overview too
    const OD = [[26.239, 39.957], [25.55, 40.87], [23.2, 36.44], [10.86, 33.81], [15.16, 37.56], [14.95, 38.47], [13.05, 41.23], [15.6, 38.2], [20.72, 38.37]];
    const odLegs = OD.slice(1).map((p, i) => ({ by: 'sea', coords: seaLeg(OD[i], p, g).coords })), stops = ['Troy', 'Ismaros', 'Cape Malea', 'Djerba', 'Sicily', 'Aeolia (Lipari)', "Circe's isle", 'Strait of Messina', 'Ithaca', 'Ankara'].map(name => ({ name }));
    odLegs.push({ by: 'walk', coords: [OD.at(-1), ...densify(OD.at(-1), [32.85, 39.93], 10)] });
    const OD_D = filmData({ name: 'odyssey', stops, legs: odLegs }, g, landFor), op = fakePage(pageHtml(OD_D, { ...init, lanes: false, labels: false }, [1920, 1080]));
    const LANDP = { 'central Italy': [42.5, 12.8], 'the Peloponnese': [37.5, 22.3], 'Tunisia': [34.5, 9.5], 'Anatolia': [39, 32] }, SEAP = { 'the Ionian': [37.5, 18.5], 'the Tyrrhenian': [40, 12] };
    const views = [['fit', 0.5], ['follow', 0.5], ['follow', op.film.seconds * 0.45], ['follow-tilt', op.film.seconds * 0.45]];
    await t('the Odyssey frame paints land in the land colour and sea in the sea colour (Italy, Peloponnese, Tunisia, Anatolia; Ionian, Tyrrhenian)', () => {
      const seen = new Set();
      for (const [cam, at] of views) {
        op.film.set({ camera: cam }); op.frame(at); if (op.film.view.tilt) continue; // tilted frames are checked below by count only
        for (const [n, [la, lo]] of Object.entries(LANDP)) { const c = op.colourOf(la, lo); if (c === null) continue; if (c !== PALETTES.ink.bg) throw Error(`${n} is ${c} in the ${cam} view`); seen.add(n) }
        for (const [n, [la, lo]] of Object.entries(SEAP)) { const c = op.colourOf(la, lo); if (c === null) continue; if (c !== PALETTES.ink.water) throw Error(`${n} is ${c} in the ${cam} view`); seen.add(n) }
      }
      return seen.size === 6;
    });
    await t('land paths are cut to the frame margin (even the Afro-Eurasia ring) and filled nonzero', () => views.every(([cam, at]) => {
      op.film.set({ camera: cam }); op.frame(at); const L = op.fills().filter(f => f.style === PALETTES.ink.bg && f.rule === 'nonzero'), pts = L.flatMap(f => f.sub.flat());
      return L.length === 1 && pts.length > 20 && pts.every(([x, y]) => x >= -480.01 && x <= 2400.01 && y >= -270.01 && y <= 1350.01);
    }));
    // stop names on the Odyssey, as the film shows them (1080x1920): never on top of each other, never past the edge
    const lp = fakePage(pageHtml(OD_D, { ...init, labels: true, lanes: false }, [1080, 1920])), TLo = C.timeline(OD_D, { hold: 0.8 }, 1080 / 1920);
    const labelFrames = [['fit', lp.film.seconds - 0.05], ['follow', lp.film.seconds - 0.05], ...TLo.arrive.map(a => ['follow', a + 0.4]), ...TLo.arrive.map(a => ['fit', a + 0.4])];
    await t('stop names never overlap and stay inside the frame (Odyssey overview and every stop, follow and fit)', () => {
      let most = 0;
      for (const [cam, at] of labelFrames) {
        lp.film.set({ camera: cam }); lp.frame(at); const L = lp.film.labels; most = Math.max(most, L.length);
        for (const a of L) if (a.box[0] < 0 || a.box[1] < 0 || a.box[2] > 1080 || a.box[3] > 1920) throw Error(`${a.name} goes past the edge at ${at.toFixed(2)} s (${cam})`);
        for (let i = 0; i < L.length; i++) for (let k = i + 1; k < L.length; k++) { const a = L[i].box, b = L[k].box; if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) throw Error(`${L[i].name} and ${L[k].name} overlap at ${at.toFixed(2)} s (${cam})`) }
      }
      return most >= 9;
    });
    // nonzero winding of a film's land rings at a place: the same rule the page fills with
    const windAt = (D, la, lo) => { const x = lo * D.k, y = -la; let w = 0; for (const r of D.land) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i], yi = r[i + 1], xj = r[j], yj = r[j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) w += yj > yi ? 1 : -1 } return w };
    if (fs.existsSync(LAND_50) && fs.existsSync(LAND_ISLANDS)) {
      await t('a regional trip gets the fine land, and Ithaca, Lipari and Djerba are inside land polygons', () => OD_D.landName === '50m' && [[38.43, 20.67], [38.48, 14.95], [33.8, 10.9], [37.5, 14.2]].every(([la, lo]) => windAt(OD_D, la, lo) !== 0) && windAt(OD_D, 38.3, 15.0) === 0 && windAt(OD_D, 38.1, 15.6) === 0);
      await t('the fine land files stay small (under 1.5 MB together) and name Natural Earth, public domain', () => fs.statSync(LAND_50).size + fs.statSync(LAND_ISLANDS).size < 1.5e6 && [LAND_50, LAND_ISLANDS].every(f => /Natural Earth/.test(loadLand(f).source) && /public domain/i.test(loadLand(f).source)));
    }
    const world = filmData({ name: 'w', stops: [{ name: 'A' }, { name: 'B' }], legs: [{ by: 'air', coords: greatCircle([-0.45, 51.47], [79.88, 7.18]) }] }, g, landFor);
    await t('a world-wide trip keeps the light 1:110m land', () => world.landName === '110m' && world.land.length > 3);
    const cas = filmData({ name: 'c', stops: [{ name: 'A' }, { name: 'B' }], legs: [{ by: 'air', coords: greatCircle([44.8, 41.7], [58.4, 37.95]) }] }, g, landFor);
    await t('a lake hole stays water: the Caspian is not filled, the land round it is', () => windAt(cas, 42, 50.5) === 0 && windAt(cas, 40, 45) !== 0 && windAt(cas, 45, 55) !== 0);
  }
  const refused = async (f, rx) => { try { await f() } catch (e) { return e instanceof Use && rx.test(e.message) && !/\n/.test(e.message) } return false };
  await t('road without --online yes is refused in one line', () => refused(() => line(['A:51.5,-0.12 > B:48.85,2.35', '--by', 'road', '--out', 'never.geojson'], () => { }), /--online yes/));
  await t('bad stops are refused in one line', async () => (await refused(() => parseStops('Troy:39.9,26.2 > Atlantis'), /Atlantis/)) && (await refused(() => parseStops('A:95,10 > B:1,1'), /latitude/)) && (await refused(() => parseStops('A:1,1'), /two stops/)) && (await refused(() => legModes(parseStops('A:1,1 > B:2,2'), 'boat'), /boat/)));
  await t('stops parse with names that have spaces and minus signs', () => { const s = parseStops('Cape Malea: 36.44, 23.2 > Rio de Janeiro:-22.9,-43.17'); return s[0].name === 'Cape Malea' && s[1].lat === -22.9 && s[1].lon === -43.17 });
  console.log(`route self-test: ${ok.length} passed, ${no.length} failed${no.length ? ': ' + no.join('; ') : ''}`);
  if (no.length) process.exitCode = 1;
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2);
  try { if (a[0] === 'test') await selfTest(); else if (a[0] === 'line') await line(a.slice(1)); else if (a[0] === 'film') await film(a.slice(1)); else throw new Use(USE) }
  catch (e) { if (e instanceof Use) { console.error(e.message.trim().replace(/\.$/, '')); process.exit(e.code) } throw e }
}
