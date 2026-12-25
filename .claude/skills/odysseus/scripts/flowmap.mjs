#!/usr/bin/env node
// Flows between places as a map: curved arrows whose width grows with the count (square-root scale), places as labelled dots,
// a legend with three sample widths, on a plain map background fitted to the data. Writes SVG.
//   node scripts/flowmap.mjs <flows.csv> [--places places.csv] [--size 1920x1080] [--look ink|paper|night|blueprint] [--out flowmap.svg] [--png yes]
//        flows.csv: from,to,count (and the coordinates either in places.csv as name,lat,lon, or in flows.csv itself as
//        from_lat,from_lon,to_lat,to_lon). --png yes also writes a PNG beside each SVG through Chrome or Edge (browser.mjs).
//   node scripts/flowmap.mjs <flows.csv> ... --frames <n> --out-dir <dir>
//        n SVG frames (frame-001.svg ...) where each arrow grows from its source, the biggest flow first: a marching reveal
//        to sequence in the edit (with --png yes, frame-001.png ... for ffmpeg -framerate 12 -i frame-%03d.png).
//   node scripts/flowmap.mjs test   self-check
// Errors are one line: exit 1 for wrong input.
// Built from (ideas only, our own code): FlowmapBlue/FlowmapBlue (flowmap.blue; its licence is non-commercial, so no code was
// taken, only the idea of curved, count-weighted flow arrows between located places), hopechen067/MapStage (MIT) for a map
// that builds itself up as a staged reveal.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { look, parseSize, svgToPng, Use } from './osm.mjs';

// CSV with quotes ("Madrid, Spain"), a header row, blank lines skipped; rows as objects keyed by lower-case header
export function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  const s = String(text).replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { if (ch === '"' && s[i + 1] === '"') { cell += '"'; i++ } else if (ch === '"') q = false; else cell += ch }
    else if (ch === '"') q = true; else if (ch === ',') { row.push(cell); cell = '' } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && s[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = '' } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row) }
  const live = rows.filter(r => r.some(c => c.trim() !== '')); if (!live.length) return [];
  const head = live[0].map(h => h.trim().toLowerCase());
  return live.slice(1).map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])));
}

// flows with coordinates: [{ from, to, count, a: [lat, lon], b: [lat, lon] }]
export function joinFlows(flows, places, file = 'flows.csv') {
  if (!flows.length) throw new Use(`${file} has no rows: it needs a header from,to,count and one row per flow`);
  if (!('from' in flows[0] && 'to' in flows[0] && 'count' in flows[0])) throw new Use(`${file} needs the columns from,to,count`);
  const at = new Map((places || []).map(p => [p.name, [+p.lat, +p.lon]])), num = v => v !== '' && Number.isFinite(+v);
  for (const p of places || []) if (!p.name || !num(p.lat) || !num(p.lon)) throw new Use(`places.csv row "${p.name || '?'}" needs name,lat,lon with numbers`);
  return flows.map((f, i) => {
    if (!num(f.count) || +f.count <= 0) throw new Use(`row ${i + 2} of ${file}: count "${f.count}" is not a positive number`);
    const own = k => num(f[k + '_lat']) && num(f[k + '_lon']) ? [+f[k + '_lat'], +f[k + '_lon']] : null;
    const a = own('from') || at.get(f.from), b = own('to') || at.get(f.to), miss = !a ? f.from : !b ? f.to : null;
    if (miss) throw new Use(`"${miss}" in ${file} has no row in ${places ? 'places.csv' : 'a places file'}: add it there (name,lat,lon) or give from_lat,from_lon,to_lat,to_lon`);
    return { from: f.from, to: f.to, count: +f.count, a, b };
  });
}

const r1 = v => Math.round(v * 10) / 10, esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const nice = v => { if (v <= 0) return 0; const p = 10 ** Math.floor(Math.log10(v)), m = v / p; return (m >= 5 ? 5 : m >= 2 ? 2 : 1) * p };
const niceSample = v => { const p = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1); return Math.max(1, Math.round(v / p) * p) };
export const widthOf = (c, max, wmax) => Math.max(1.5, wmax * Math.sqrt(c / max));
// how far each arrow (sorted biggest first) has grown at time t in 0..1: each takes two slots, one starting per slot
export const growAt = (t, i, k, D = 2) => Math.min(1, Math.max(0, (t * (k - 1 + D) - i) / D));

export function flowSvg(list, { size = [1920, 1080], look: l = 'ink', grow = null } = {}) {
  const C = look(l), [W, H] = size, S = Math.min(W, H), max = Math.max(...list.map(f => f.count)), wmax = S * 0.03;
  const places = new Map(); for (const f of list) for (const [n, p] of [[f.from, f.a], [f.to, f.b]]) { const e = places.get(n) || { p, total: 0 }; e.total += f.count; places.set(n, e) }
  const lat0 = [...places.values()].reduce((s, e) => s + e.p[0], 0) / places.size, k = Math.cos(lat0 * Math.PI / 180);
  const raw = ([lat, lon]) => [lon * k, -lat], all = [...places.values()].map(e => raw(e.p));
  const x0 = Math.min(...all.map(p => p[0])), x1 = Math.max(...all.map(p => p[0])), y0 = Math.min(...all.map(p => p[1])), y1 = Math.max(...all.map(p => p[1]));
  const m = S * 0.12, legH = S * 0.2, sx = Math.max(x1 - x0, 1), sy = Math.max(y1 - y0, 1), sc = Math.min((W - 2 * m) / sx, (H - 2 * m - legH) / sy);
  const ox = W / 2 - (x0 + x1) / 2 * sc, oy = (H - legH) / 2 - (y0 + y1) / 2 * sc, P = ll => { const [x, y] = raw(ll); return [ox + x * sc, oy + y * sc] };
  // a faint graticule so the background reads as a map
  const step = nice(Math.max(x1 - x0, y1 - y0, 1) / 5) || 1, grid = [];
  for (let lon = Math.floor((-ox / sc) / k / step) * step; lon * k * sc + ox <= W; lon += step) grid.push(`M${r1(ox + lon * k * sc)},0V${H}`);
  for (let lat = Math.floor(((oy - H) / sc) / step) * step; oy - lat * sc >= 0; lat += step) grid.push(`M0,${r1(oy - lat * sc)}H${W}`);
  const rad = e => Math.max(4, S * 0.006 + S * 0.012 * Math.sqrt(e.total / max));
  const order = [...list].sort((a, b) => b.count - a.count);
  const arrows = [...order].reverse().map(f => {
    const i = order.indexOf(f), g = grow ? grow(i, order.length) : 1, w = widthOf(f.count, max, wmax);
    const A = P(f.a), B = P(f.b), dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1, c = [(A[0] + B[0]) / 2 - dy * 0.22, (A[1] + B[1]) / 2 + dx * 0.22];
    const pts = []; for (let j = 0; j <= 64; j++) { const t = j / 64, u = 1 - t; pts.push([u * u * A[0] + 2 * u * t * c[0] + t * t * B[0], u * u * A[1] + 2 * u * t * c[1] + t * t * B[1]]) }
    const cum = [0]; for (let j = 1; j < pts.length; j++) cum.push(cum[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]));
    const at = s => { let j = 1; while (j < cum.length - 1 && cum[j] < s) j++; const t = (s - cum[j - 1]) / ((cum[j] - cum[j - 1]) || 1), p = pts[j - 1], q = pts[j]; return [[p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], Math.atan2(q[1] - p[1], q[0] - p[0])] };
    const s0 = rad(places.get(f.from)) + 3, s1 = cum[cum.length - 1] - rad(places.get(f.to)) - 4, tipS = s0 + Math.max(0, s1 - s0) * g, hl = Math.max(9, w * 2.2), hw = Math.max(6, w * 1.4);
    let body = '';
    if (g > 0 && s1 > s0) {
      const shaft = []; for (let s = s0; s < tipS - hl; s += 6) shaft.push(at(s)[0]); if (tipS - hl > s0) shaft.push(at(tipS - hl)[0]);
      const [tip, ang] = at(tipS), ca = Math.cos(ang), sa = Math.sin(ang), bx = tip[0] - ca * hl, by = tip[1] - sa * hl;
      if (shaft.length > 1) body += `<path d="M${shaft.map(p => r1(p[0]) + ',' + r1(p[1])).join('L')}" fill="none" stroke="${C.accent}" stroke-width="${r1(w)}" stroke-linecap="butt" opacity="0.85"/>`;
      body += `<path d="M${r1(tip[0])},${r1(tip[1])}L${r1(bx - sa * hw)},${r1(by + ca * hw)}L${r1(bx + sa * hw)},${r1(by - ca * hw)}Z" fill="${C.accent}" opacity="0.85"/>`;
    }
    return `<g class="flow" data-from="${esc(f.from)}" data-to="${esc(f.to)}" data-count="${f.count}" data-width="${r1(w)}" data-grow="${g.toFixed(3)}">${body}</g>`;
  }).join('\n');
  const fsz = Math.round(S * 0.022), dots = [...places].map(([n, e]) => { const [x, y] = P(e.p), r = rad(e); return `<g class="place"><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${C.text}"/><text x="${r1(x)}" y="${r1(y - r - fsz * 0.45)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${fsz}" fill="${C.text}" stroke="${C.bg}" stroke-width="${r1(fsz * 0.22)}" paint-order="stroke">${esc(n)}</text></g>` }).join('\n');
  const samples = [max, max / 4, max / 16].map(niceSample), lx = m * 0.6, ly = H - legH * 0.85;
  const legend = `<g class="legend"><text x="${r1(lx)}" y="${r1(ly)}" font-family="Helvetica, Arial, sans-serif" font-size="${fsz}" fill="${C.text}">Flow</text>` + samples.map((c, i) => { const w = widthOf(c, max, wmax), y = ly + fsz * 1.1 + i * Math.max(wmax * 1.3, fsz * 1.5); return `<g class="legend-sample" data-count="${c}"><line x1="${r1(lx)}" y1="${r1(y)}" x2="${r1(lx + S * 0.08)}" y2="${r1(y)}" stroke="${C.accent}" stroke-width="${r1(w)}"/><text x="${r1(lx + S * 0.1)}" y="${r1(y + fsz * 0.35)}" font-family="Helvetica, Arial, sans-serif" font-size="${r1(fsz * 0.85)}" fill="${C.text}">${c.toLocaleString('en')}</text></g>` }).join('') + '</g>';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<!-- Flow map, ${list.length} flows, look ${l}. Made by flowmap.mjs. -->
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<path class="grid" d="${grid.join('')}" stroke="${C.grid}" stroke-width="1" fill="none"/>
${arrows}
${dots}
${legend}
</svg>
`;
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
const readCsv = f => { if (!f || !fs.existsSync(f)) throw new Use(`file not found: ${f ? path.resolve(f) : '(none given)'}`); return parseCsv(fs.readFileSync(f, 'utf8')) };

async function main(a) {
  const o = opts(a, ['places', 'size', 'look', 'out', 'frames', 'out-dir', 'png']), size = parseSize(o.size || '1920x1080'), l = o.look || 'ink'; look(l);
  const list = joinFlows(readCsv(o._[0]), o.places ? readCsv(o.places) : null, path.basename(o._[0])), png = /^(yes|true|1)$/i.test(o.png || '');
  if (o.frames !== undefined) {
    const n = +o.frames; if (!(Number.isInteger(n) && n >= 2 && n <= 2000)) throw new Use('--frames is a whole number of frames, 2 to 2000');
    if (!o['out-dir']) throw new Use('--frames needs --out-dir <folder> for the frame files');
    const dir = o['out-dir']; fs.mkdirSync(dir, { recursive: true }); const pairs = [];
    for (let f = 0; f < n; f++) { const svg = path.join(dir, `frame-${String(f + 1).padStart(3, '0')}.svg`); fs.writeFileSync(svg, flowSvg(list, { size, look: l, grow: (i, k) => growAt(f / (n - 1), i, k) })); pairs.push([svg, svg.replace(/\.svg$/, '.png')]) }
    if (png) await svgToPng(pairs, ...size);
    console.log(`wrote ${n} frames to ${path.resolve(dir)} (${size.join('x')}, ${l}): ${list.length} arrows grow biggest first.\n${png ? 'PNG frames written: ffmpeg -framerate 12 -i frame-%03d.png -pix_fmt yuv420p reveal.mp4' : 'For PNG frames add --png yes (Chrome or Edge), then: ffmpeg -framerate 12 -i frame-%03d.png -pix_fmt yuv420p reveal.mp4'}`);
    return;
  }
  const out = o.out || 'flowmap.svg'; fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.writeFileSync(out, flowSvg(list, { size, look: l }));
  if (png) await svgToPng([[out, out.replace(/\.svg$/i, '') + '.png']], ...size);
  console.log(`wrote ${path.resolve(out)} (${size.join('x')}, ${l}): ${list.length} flows between ${new Set(list.flatMap(f => [f.from, f.to])).size} places.${png ? ' PNG written beside it.' : ' For a PNG add --png yes (Chrome or Edge), or open the svg in a browser.'}`);
}

function selfTest() {
  const ok = [], no = [], t = (name, f) => { let r = false; try { r = !!f() } catch { } (r ? ok : no).push(name) };
  t('csv with quotes', () => { const r = parseCsv('name,lat,lon\r\n"A, B",1,2\n\n'); return r.length === 1 && r[0].name === 'A, B' && r[0].lon === '2' });
  t('flows join their places', () => joinFlows([{ from: 'a', to: 'b', count: '3' }], [{ name: 'a', lat: '1', lon: '2' }, { name: 'b', lat: '3', lon: '4' }])[0].b[1] === 4);
  t('a missing place is named', () => { try { joinFlows([{ from: 'a', to: 'z', count: '1' }], [{ name: 'a', lat: '1', lon: '1' }]) } catch (e) { return /"z"/.test(e.message) } });
  t('square-root widths', () => Math.abs(widthOf(25, 100, 20) - 10) < 1e-9);
  t('growth starts with the first, ends with all', () => growAt(0, 0, 3) === 0 && growAt(0.25, 0, 3) > growAt(0.25, 1, 3) && growAt(1, 2, 3) === 1);
  t('svg has arrows, places and a legend', () => { const s = flowSvg(joinFlows([{ from: 'a', to: 'b', count: '9', from_lat: '0', from_lon: '0', to_lat: '5', to_lon: '5' }], null), { size: [400, 300] }); return /class="flow"/.test(s) && (s.match(/class="place"/g) || []).length === 2 && (s.match(/class="legend-sample"/g) || []).length === 3 });
  if (no.length) { console.error(`flowmap self-check: ${no.length} failed: ${no.join('; ')}`); process.exit(1) }
  console.log(`flowmap self-check: ${ok.length} passed`);
}

const USE = 'node scripts/flowmap.mjs <flows.csv> [--places places.csv] [--size 1920x1080] [--look ink|paper|night|blueprint] [--out flowmap.svg] [--frames <n> --out-dir <dir>] | test';
if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2);
  try { if (a[0] === 'test') selfTest(); else if (!a.length) throw new Use(USE); else await main(a) }
  catch (e) { if (e instanceof Use) { console.error(e.message.trim().replace(/\.$/, '')); process.exit(e.code) } throw e }
}
