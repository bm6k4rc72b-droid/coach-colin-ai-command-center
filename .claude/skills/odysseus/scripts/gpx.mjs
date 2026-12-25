#!/usr/bin/env node
// GPS track to a route the map films can fly over. Free and local: no network, no credits. Ideas only (written fresh).
//   node scripts/gpx.mjs <track.gpx|.kml|.geojson> --out route.json [--simplify 10] [--keys 24] [--seconds 20] [--name "Ridge walk"]
//        reads the track points (lat, lon, elevation), simplifies them (Ramer-Douglas-Peucker, tolerance in metres),
//        and writes GeoJSON that route.mjs film reads as it is (a Start and End point and one walk leg), plus a "route"
//        block: distance_km, climb_m, descent_m, min/max elevation, the kept points, and camera keyframes along the way
//        (t seconds, lat, lon, ele, heading in degrees, pitch that tips down on climbs and up on descents).
//   node scripts/gpx.mjs svg route.json --out preview.svg
//        draws a quick preview: the route from above, start and end marked, and the elevation profile under it.
//   node scripts/gpx.mjs test        self-test, no network
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const R = 6371008.8, rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
class Use extends Error {}

export function haversine(a, b) {
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
export function bearing(a, b) {
  const y = Math.sin(rad(b.lon - a.lon)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon));
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

const num = v => (v === undefined || v === null || v === '' ? null : Number.isFinite(+v) ? +v : null);
export function parseTrack(text, name = '') {
  const t = String(text).trim(), pts = [];
  if (t.startsWith('{')) {
    const g = JSON.parse(t), feats = g.type === 'FeatureCollection' ? g.features : g.type === 'Feature' ? [g] : [{ geometry: g }];
    for (const f of feats) {
      const geo = f?.geometry; if (!geo) continue;
      const lines = geo.type === 'LineString' ? [geo.coordinates] : geo.type === 'MultiLineString' ? geo.coordinates : [];
      for (const l of lines) for (const c of l) pts.push({ lat: +c[1], lon: +c[0], ele: num(c[2]) });
    }
  } else if (/<gpx[\s>]/i.test(t)) {
    const re = /<(trkpt|rtept)\b([^>]*?)(\/>|>([\s\S]*?)<\/\1>)/gi; let m, kind = null;
    while ((m = re.exec(t))) {
      if (kind && m[1].toLowerCase() !== kind) continue; kind = kind || m[1].toLowerCase();
      const lat = m[2].match(/lat\s*=\s*["']([^"']+)/i), lon = m[2].match(/lon\s*=\s*["']([^"']+)/i), ele = (m[4] || '').match(/<ele>([^<]+)<\/ele>/i);
      if (lat && lon) pts.push({ lat: +lat[1], lon: +lon[1], ele: num(ele?.[1]) });
    }
  } else if (/<kml[\s>]/i.test(t)) {
    const gx = [...t.matchAll(/<gx:coord>([^<]+)<\/gx:coord>/gi)];
    if (gx.length) for (const m of gx) { const [lon, lat, ele] = m[1].trim().split(/\s+/); pts.push({ lat: +lat, lon: +lon, ele: num(ele) }); }
    else for (const m of t.matchAll(/<LineString\b[\s\S]*?<coordinates>([\s\S]*?)<\/coordinates>/gi))
      for (const c of m[1].trim().split(/\s+/)) { const [lon, lat, ele] = c.split(','); pts.push({ lat: +lat, lon: +lon, ele: num(ele) }); }
  } else throw new Use(`${name || 'the file'} is not GPX, KML or GeoJSON: export the track from your app as .gpx and try again`);
  const ok = pts.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180);
  if (ok.length < 2) throw new Use(`${name || 'the file'} has fewer than 2 track points: is it a track and not only waypoints?`);
  return ok;
}

// Ramer-Douglas-Peucker on a local flat projection, tolerance in metres; iterative so long tracks do not overflow
export function simplify(pts, tol) {
  if (!(tol > 0) || pts.length < 3) return pts.slice();
  const lat0 = rad(pts.reduce((s, p) => s + p.lat, 0) / pts.length), xy = pts.map(p => [rad(p.lon) * Math.cos(lat0) * R, rad(p.lat) * R]);
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); let best = -1, bi = -1; const [ax, ay] = xy[a], [bx, by] = xy[b], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy);
    for (let i = a + 1; i < b; i++) { const d = L ? Math.abs(dy * xy[i][0] - dx * xy[i][1] + bx * ay - by * ax) / L : Math.hypot(xy[i][0] - ax, xy[i][1] - ay); if (d > best) { best = d; bi = i } }
    if (best > tol) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

export function stats(pts) {
  let dist = 0, up = 0, down = 0; const cum = [0]; const eles = pts.map(p => p.ele).filter(e => e !== null);
  for (let i = 1; i < pts.length; i++) {
    dist += haversine(pts[i - 1], pts[i]); cum.push(dist);
    if (pts[i].ele !== null && pts[i - 1].ele !== null) { const d = pts[i].ele - pts[i - 1].ele; if (d > 0) up += d; else down -= d; }
  }
  return { distance_m: dist, climb_m: up, descent_m: down, min_ele: eles.length ? Math.min(...eles) : null, max_ele: eles.length ? Math.max(...eles) : null, cum };
}

function at(pts, cum, d) {
  d = Math.max(0, Math.min(cum.at(-1), d)); let i = 1; while (i < cum.length - 1 && cum[i] < d) i++;
  const span = cum[i] - cum[i - 1] || 1, f = (d - cum[i - 1]) / span, a = pts[i - 1], b = pts[i];
  const ele = a.ele !== null && b.ele !== null ? a.ele + (b.ele - a.ele) * f : a.ele ?? b.ele;
  return { lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f, ele };
}
// camera keys evenly by distance: heading looks ahead, pitch follows the slope over the look-ahead window
export function cameraKeys(pts, cum, { keys = 24, seconds = 20, base = -35 } = {}) {
  const total = cum.at(-1), ahead = Math.max(30, total / Math.max(keys, 2)), out = [];
  for (let k = 0; k < keys; k++) {
    const d = total * k / (keys - 1), p = at(pts, cum, d), q = at(pts, cum, Math.min(total, d + ahead)), back = at(pts, cum, Math.max(0, d - ahead));
    const look = q.lat === p.lat && q.lon === p.lon ? back : q, h = look === back ? bearing(p, back) + 180 : bearing(p, look);
    const run = Math.max(1, haversine(back, q)), grade = p.ele === null || q.ele === null || back.ele === null ? 0 : (q.ele - back.ele) / run;
    const pitch = Math.max(-75, Math.min(-10, base - deg(Math.atan(grade)) * 0.6));
    out.push({ t: +(seconds * k / (keys - 1)).toFixed(3), lat: +p.lat.toFixed(6), lon: +p.lon.toFixed(6), ele: p.ele === null ? null : +p.ele.toFixed(1), heading: +(h % 360).toFixed(1), pitch: +pitch.toFixed(1), at_km: +(d / 1000).toFixed(3) });
  }
  return out;
}

export function buildRoute(pts, o = {}) {
  const full = stats(pts), kept = simplify(pts, o.simplify ?? 10), s = stats(kept);
  const coords = kept.map(p => p.ele === null ? [+p.lon.toFixed(6), +p.lat.toFixed(6)] : [+p.lon.toFixed(6), +p.lat.toFixed(6), +p.ele.toFixed(1)]);
  const pt = (name, p, i) => ({ type: 'Feature', properties: { name, stop: i }, geometry: { type: 'Point', coordinates: [+p.lon.toFixed(6), +p.lat.toFixed(6)] } });
  return {
    type: 'FeatureCollection', name: o.name || '',
    route: { points_in: pts.length, points_kept: kept.length, simplify_m: o.simplify ?? 10, distance_km: +(full.distance_m / 1000).toFixed(3), climb_m: Math.round(full.climb_m), descent_m: Math.round(full.descent_m), min_ele: full.min_ele, max_ele: full.max_ele, seconds: o.seconds ?? 20, camera: cameraKeys(kept, s.cum, { keys: o.keys ?? 24, seconds: o.seconds ?? 20 }) },
    features: [pt('Start', kept[0], 0), pt('End', kept.at(-1), 1), { type: 'Feature', properties: { from: 'Start', to: 'End', by: 'walk', km: +(s.distance_m / 1000).toFixed(3), seconds: o.seconds ?? 20 }, geometry: { type: 'LineString', coordinates: coords } }],
  };
}

export function previewSvg(route, W = 800, H = 900) {
  const line = route.features.find(f => f.geometry?.type === 'LineString'); if (!line) throw new Use('no route line in that file: make it with gpx.mjs first');
  const c = line.geometry.coordinates, lat0 = rad(c.reduce((s, p) => s + p[1], 0) / c.length);
  const xs = c.map(p => p[0] * Math.cos(lat0)), ys = c.map(p => -p[1]), pad = 40, mapH = H * 0.7;
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], k = Math.min((W - 2 * pad) / (x1 - x0 || 1e-9), (mapH - 2 * pad) / (y1 - y0 || 1e-9));
  const P = i => [(pad + (xs[i] - x0) * k + (W - 2 * pad - (x1 - x0) * k) / 2).toFixed(1), (pad + (ys[i] - y0) * k).toFixed(1)];
  const path_ = c.map((_, i) => P(i).join(',')).join(' ');
  let cum = [0]; for (let i = 1; i < c.length; i++) cum.push(cum[i - 1] + haversine({ lat: c[i - 1][1], lon: c[i - 1][0] }, { lat: c[i][1], lon: c[i][0] }));
  const el = c.map(p => p[2] ?? 0), e0 = Math.min(...el), e1 = Math.max(...el), top = mapH + 20, ph = H - top - 30;
  const prof = c.map((_, i) => `${(pad + cum[i] / (cum.at(-1) || 1) * (W - 2 * pad)).toFixed(1)},${(top + ph - (el[i] - e0) / (e1 - e0 || 1) * ph).toFixed(1)}`).join(' ');
  const [sx, sy] = P(0), [ex, ey] = P(c.length - 1), r = route.route || {};
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="sans-serif">
<rect width="100%" height="100%" fill="#f4efe4"/>
<polyline points="${path_}" fill="none" stroke="#c2410c" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
<circle cx="${sx}" cy="${sy}" r="8" fill="#15803d"/><circle cx="${ex}" cy="${ey}" r="8" fill="#1e293b"/>
<polyline points="${pad},${top + ph} ${prof} ${W - pad},${top + ph}" fill="#c2410c33" stroke="#c2410c" stroke-width="2"/>
<text x="${pad}" y="${H - 8}" font-size="16" fill="#1e293b">${r.distance_km ?? '?'} km, climb ${r.climb_m ?? '?'} m, ${c.length} points${r.name ? '' : ''}</text>
</svg>\n`;
}

function selfTest() {
  const fail = m => { console.log(`FAIL gpx: ${m}`); process.exit(1); };
  const gpx = `<?xml version="1.0"?><gpx version="1.1"><trk><trkseg>${Array.from({ length: 101 }, (_, i) => `<trkpt lat="${(46 + i * 0.0005).toFixed(6)}" lon="${(7 + i * 0.0005 + (i % 2) * 0.000001).toFixed(7)}"><ele>${1000 + i * 2}</ele></trkpt>`).join('')}</trkseg></trk></gpx>`;
  const pts = parseTrack(gpx); if (pts.length !== 101 || pts[100].ele !== 1200) fail('gpx parse');
  const kml = `<kml><Placemark><LineString><coordinates>7,46,10 7.01,46.01,20 7.02,46.0,5</coordinates></LineString></Placemark></kml>`;
  const k = parseTrack(kml); if (k.length !== 3 || k[1].ele !== 20) fail('kml parse');
  const gj = parseTrack(JSON.stringify({ type: 'LineString', coordinates: [[0, 0], [0, 1]] })); if (gj.length !== 2) fail('geojson parse');
  if (Math.abs(haversine({ lat: 0, lon: 0 }, { lat: 0, lon: 1 }) - 111195) > 50) fail('haversine');
  if (Math.abs(bearing({ lat: 0, lon: 0 }, { lat: 1, lon: 0 })) > 0.01 || Math.abs(bearing({ lat: 0, lon: 0 }, { lat: 0, lon: 1 }) - 90) > 0.01) fail('bearing');
  const s = simplify(pts, 5); if (s.length !== 2) fail(`straight line should simplify to 2 points, got ${s.length}`);
  if (simplify(k, 1).length !== 3) fail('a bend must be kept');
  const r = buildRoute(pts, { simplify: 5, keys: 5, seconds: 10 });
  if (r.route.climb_m !== 200 || r.route.camera.length !== 5 || r.route.camera[4].t !== 10) fail('route block');
  if (!(r.route.camera[0].pitch < -35)) fail('pitch should tip down on a climb');
  if (Math.abs(r.route.camera[0].heading - 34.7) > 2) fail(`heading ${r.route.camera[0].heading}`);
  const legs = r.features.filter(f => f.geometry.type === 'LineString'), stops = r.features.filter(f => f.geometry.type === 'Point');
  if (legs.length !== 1 || stops.length !== 2 || legs[0].properties.by !== 'walk') fail('route.mjs shape');
  if (!previewSvg(r).includes('<polyline')) fail('svg');
  try { parseTrack('hello'); fail('accepted junk'); } catch (e) { if (!(e instanceof Use)) throw e; }
  try { parseTrack('<gpx><wpt lat="1" lon="2"/></gpx>'); fail('accepted waypoints only'); } catch (e) { if (!(e instanceof Use)) throw e; }
  console.log('gpx self-test: ok');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), o = {}, pos = [];
  for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) o[a[i].slice(2)] = a[i + 1] === undefined || a[i + 1].startsWith('--') ? true : a[++i]; else pos.push(a[i]);
  if (pos[0] === 'test') { selfTest(); process.exit(0); }
  const usage = () => { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter(l => /^\/\/ {2,}/.test(l)).map(l => l.slice(3)).join('\n')); process.exit(1); };
  try {
    if (pos[0] === 'svg') {
      if (!pos[1] || !fs.existsSync(pos[1])) throw new Use(`route file not found: ${pos[1] || '(none given)'}`);
      const out = o.out && o.out !== true ? o.out : pos[1].replace(/\.\w+$/, '') + '.svg';
      fs.writeFileSync(out, previewSvg(JSON.parse(fs.readFileSync(pos[1], 'utf8')))); console.log(`Preview: ${path.resolve(out)}`);
    } else if (pos[0]) {
      if (!fs.existsSync(pos[0])) throw new Use(`track file not found: ${pos[0]}`);
      if (!o.out || o.out === true) throw new Use('say where to write it: --out route.json');
      const pts = parseTrack(fs.readFileSync(pos[0], 'utf8'), path.basename(pos[0]));
      const r = buildRoute(pts, { simplify: o.simplify ? +o.simplify : 10, keys: o.keys ? Math.max(2, +o.keys | 0) : 24, seconds: o.seconds ? +o.seconds : 20, name: o.name === true ? '' : o.name });
      fs.writeFileSync(o.out, JSON.stringify(r, null, 1) + '\n');
      const q = r.route; console.log(`${q.points_in} points in, ${q.points_kept} kept (${q.simplify_m} m), ${q.distance_km} km, climb ${q.climb_m} m, descent ${q.descent_m} m, ${q.camera.length} camera keys.\nWrote ${path.resolve(o.out)}\nFilm it: node scripts/route.mjs film ${o.out} --out <folder>   Preview: node scripts/gpx.mjs svg ${o.out}`);
    } else usage();
  } catch (e) { if (e instanceof Use || e instanceof SyntaxError) { console.error(e.message); process.exit(1); } throw e; }
}
