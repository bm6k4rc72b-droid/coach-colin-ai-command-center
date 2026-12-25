// The plan of the island, checked without any graphics
import * as M from '../src/map.js'; import { tally } from './lib.mjs'; const T = tally();
T.ok('lots, props, trees', M.LOTS.length > 200 && M.PROPS.length > 800 && M.TREES.length > 300, [M.LOTS.length, M.LOTS.flatMap(l => l.t).length, M.PROPS.length, M.TREES.length, M.SPOTS.length, M.ROOFS.length].join(' '));
const seen = new Set([M.near(0, 0)]), q = [...seen]; while (q.length) for (const n of M.NODES[q.pop()].to) if (!seen.has(n)) { seen.add(n); q.push(n); } T.ok('every corner can be reached', seen.size === M.alive.length, seen.size + '/' + M.alive.length);
let bad = 0; for (const a of M.NODES) for (const t of a.to) { const b = M.NODES[t]; for (let s = 0; s <= 1; s += .02) { const x = a.x + (b.x - a.x) * s, z = a.z + (b.z - a.z) * s; if (M.nearSolids(x, z, 5).length || M.water(x, z)) bad++; } } T.ok('nothing solid stands in a road', !bad, bad);
bad = 0; for (const s of M.SPOTS) if (M.nearSolids(s.x, s.z, 1).length || M.nearProps(s.x, s.z, 1).length) bad++; T.ok('parking spaces are free', bad < 3, bad);
let r = M.route(-300, 200, 250, -300), L = 0; for (let i = 1; i < r.length; i++) L += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); T.ok('a route across town', r.length > 4 && L < 1300, r.length + ' points ' + L.toFixed(0) + ' m');
for (const k in M.PLACES) if (k !== 'boat') T.ok('can stand at ' + k, !M.water(M.PLACES[k].x, M.PLACES[k].z) && !M.nearSolids(M.PLACES[k].x, M.PLACES[k].z, .5, [], 0).length); for (const s of M.SHOPS) if (M.water(s.x, s.z)) T.ok('shop on land', false);
const h = M.ray(0, 1.5, 0, -1, 0, 0, 200); T.ok('a straight line stops at a wall', h.hit && h.d > 20 && h.d < 80, h.d.toFixed(1)); T.ok('walkers have somewhere to go', M.WALK.every(n => n.to.length > 1), M.WALK.length); T.ok('Vale Tower is open underneath', M.floorAt(M.PLACES.vault.x + 20, M.PLACES.vault.z + 3, 0) < 1 && M.ray(M.PLACES.vault.x + 20, 1, M.PLACES.vault.z, 0, 1, 0, 40).d < 10);
T.end();
