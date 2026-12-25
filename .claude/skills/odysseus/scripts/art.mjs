#!/usr/bin/env node
// The maker's own art (SVG drawings, logos, characters) put into a style (parts/make.md, "Bring your own art").
//   node scripts/art.mjs list <folder>                                     every SVG: size, named parts, colours
//   node scripts/art.mjs keep <folder> --style <slug> [--out <folder>]     keep my drawing: the style's palette, texture and paper on top
//   node scripts/art.mjs redraw <folder> --style <slug> --subject "..."    redraw in the style: an image prompt that uses the art as the reference (costs credits)
//   node scripts/art.mjs triangles <photo> [--points 1200] [--out art.svg] [--seed 1]    a photo redrawn by code as low-poly triangles, free, no AI: art.svg and art.png
//   node scripts/art.mjs stipple <photo> [--dots 5000] [--on ink|light] [--ink "#151515"] [--paper "#f4efe4"] [--out art.svg] [--seed 1]   the same photo as dots (engraving, pointillist), free, no AI; a mostly dark photo is drawn as light dots on dark paper
//        the same photo and seed give the same picture; both print how close the result is to the photo, and refuse a photo they cannot draw
//   node scripts/art.mjs test
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const [cmd, dir, ...rest] = process.argv.slice(2);
const opt = k => { const i = rest.indexOf('--' + k); return i < 0 ? null : rest[i + 1] };
const usage = () => { console.log('node scripts/art.mjs list <folder> | keep <folder> --style <slug> | redraw <folder> --style <slug> --subject "..." | triangles <photo> | stipple <photo> | test'); process.exit(1) };
if (cmd === 'test') { await selfTest(); process.exit(0) }
if (cmd === 'triangles' || cmd === 'stipple') { photoArt(); process.exit(0) }
if (!cmd || !dir) usage();
if (!fs.existsSync(dir)) { console.error('No folder ' + dir + '. Put the SVG files in one folder and give its path.'); process.exit(1) }
const files = fs.readdirSync(dir).filter(f => /\.svg$/i.test(f)).sort();
if (!files.length) { console.error('No .svg files in ' + dir + '. PNG or JPG art works with "redraw"; for "keep", export SVG from the drawing app (Illustrator, Inkscape, Figma, Affinity).'); process.exit(1) }
const S = JSON.parse(fs.readFileSync(new URL('../styles.json', import.meta.url), 'utf8'));
const style = () => {
  const slug = opt('style'); if (!slug) { console.error('Say which style: --style <slug> (node scripts/find.mjs "<words>" lists them).'); process.exit(1) }
  const o = S.find(s => s.slug === slug); if (!o) { console.error('No style ' + slug + '. node scripts/find.mjs "' + slug.replace(/-/g, ' ') + '" lists the closest.'); process.exit(1) }
  return o;
};

// colours
const NAMED = { black: '#151515', white: '#f7f5f0', cream: '#f3e8cf', ivory: '#f4efe1', paper: '#efe6d2', red: '#d23a2f', crimson: '#a51d2d', pink: '#ff5fa2', magenta: '#d6247c', orange: '#f28c28', yellow: '#f6d02f', gold: '#d4a537', ochre: '#c98e2b', green: '#3f9a4a', olive: '#7b7a33', teal: '#1f9e9a', cyan: '#27c3d9', turquoise: '#2bb5a6', blue: '#2f5fd0', navy: '#1c2a52', indigo: '#3b3a8f', purple: '#7a3fa0', violet: '#8a5cd1', brown: '#7a4b2a', sepia: '#8a6a45', tan: '#c9a77c', beige: '#e3d3b2', grey: '#8a8a8a', gray: '#8a8a8a', silver: '#c0c4c8', charcoal: '#36383b', rust: '#b0502a', coral: '#f2705e', mint: '#9fdcc0', lavender: '#b9a7e0', peach: '#f6b99a', sky: '#8cc8f0', burgundy: '#6d1f2c', lime: '#a6d43a', amber: '#f0a63a' };
const hexes = s => [...new Set((s.match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi) || []).map(h => h.length === 4 ? '#' + [...h.slice(1)].map(c => c + c).join('') : h.toLowerCase()))];
const light = h => { const n = parseInt(h.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 };
const palette = o => { const w = (o.palette || '').toLowerCase(); return [...new Set(Object.keys(NAMED).filter(k => new RegExp('\\b' + k + '\\b').test(w)).map(k => NAMED[k]))] };
// shortcut: colours are matched by lightness rank, not hue; good enough for flat art, a maker's own palette.md beats it
const recolour = (src, pal) => {
  const mids = src.filter(h => light(h) > 0.08 && light(h) < 0.94).sort((a, b) => light(a) - light(b)), p = [...pal].sort((a, b) => light(a) - light(b)), map = {};
  mids.forEach((h, i) => { map[h] = p[Math.min(p.length - 1, Math.floor(i * p.length / mids.length))] });
  return map;
};
const has = (o, re) => re.test((o.name + ' ' + o.look + ' ' + (o.group || '')).toLowerCase());
const treatment = o => ({
  wobble: has(o, /ink|crayon|chalk|hand|sketch|brush|watercolou?r|pencil|marker|doodle|scribble|paper|cut ?out|clay|felt|woodblock|linocut/),
  grain: has(o, /grain|halftone|print|riso|paper|film|noise|texture|vintage|retro|screen ?print|woodblock|chalk|crayon/),
  glow: has(o, /neon|glow|light ?trail|synthwave|cyber/),
  ground: has(o, /chalk ?board|blackboard|neon|noir|night|space|dark/) ? '#16181b' : has(o, /paper|print|riso|ink|woodblock|watercolou?r|crayon|pencil|sketch|vintage/) ? '#f1e8d4' : null,
});

if (cmd === 'list') {
  for (const f of files) {
    const s = fs.readFileSync(path.join(dir, f), 'utf8'), vb = (s.match(/viewBox="([^"]+)"/) || [])[1] || 'none';
    const ids = [...s.matchAll(/<(g|path|circle|ellipse|rect|polygon)\b[^>]*\bid="([^"]+)"/g)].map(m => m[2]);
    console.log(`${f}: viewBox ${vb}, ${(s.match(/<path\b/g) || []).length} paths, colours ${hexes(s).join(' ') || 'none named'}`);
    console.log('  parts: ' + (ids.length ? ids.join(', ') : 'none named (name the groups that move, like arm-left, head, mouth, in the drawing app before animating)'));
    if (/<image\b/.test(s)) console.log('  holds a pasted picture: "keep" leaves it as it is; trace it or use "redraw"');
    if (/<text\b/.test(s)) console.log('  holds live text: the font must be installed, or convert text to outlines');
  }
  console.log(`\n${files.length} drawings. Next: node scripts/find.mjs "<topic> <mood>" for three styles, then "art.mjs keep" (free) or "art.mjs redraw" (credits) on each.`);
} else if (cmd === 'keep') {
  const o = style(), t = treatment(o), out = opt('out') || path.join(dir, 'styled-' + o.slug), pal = palette(o);
  fs.mkdirSync(out, { recursive: true });
  const defs = `<defs><filter id="ody-style" x="-5%" y="-5%" width="110%" height="110%">`
    + (t.wobble ? '<feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="3" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="5" xChannelSelector="R" yChannelSelector="G" result="a"/>' : '<feOffset in="SourceGraphic" result="a"/>')
    + (t.glow ? '<feGaussianBlur in="a" stdDeviation="6" result="g"/><feMerge result="a2"><feMergeNode in="g"/><feMergeNode in="g"/><feMergeNode in="a"/></feMerge>' : '<feOffset in="a" result="a2"/>')
    + (t.grain ? '<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="7" result="n"/><feColorMatrix in="n" type="saturate" values="0" result="ng"/><feComposite in="ng" in2="a2" operator="in" result="nm"/><feBlend in="a2" in2="nm" mode="multiply"/>' : '<feOffset in="a2"/>')
    + '</filter></defs>';
  const tiles = [];
  for (const f of files) {
    let s = fs.readFileSync(path.join(dir, f), 'utf8');
    const map = pal.length ? recolour(hexes(s), pal) : {};
    // one pass, so a colour moved to the palette is never moved again; short #abc forms are matched too
    const short = h => h[1] === h[2] && h[3] === h[4] && h[5] === h[6] ? '|#' + h[1] + h[3] + h[5] + '(?![0-9a-f])' : '';
    const keys = Object.keys(map); if (keys.length) s = s.replace(new RegExp(keys.map(k => k + short(k)).join('|'), 'gi'), m => map[(m.length === 4 ? '#' + [...m.slice(1)].map(c => c + c).join('') : m).toLowerCase()]);
    const vb = ((s.match(/viewBox="([^"]+)"/) || [])[1] || '0 0 1000 1000').split(/[\s,]+/).map(Number);
    s = s.replace(/(<svg\b[^>]*>)([\s\S]*)(<\/svg>)/i, (_, a, body, z) => a + defs + (t.ground ? `<rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="${t.ground}"/>` : '') + `<g filter="url(#ody-style)">${body}</g>` + z);
    fs.writeFileSync(path.join(out, f), s);
    tiles.push(`<figure><img src="${f}"><figcaption>${f}</figcaption></figure>`);
    console.log(`${f}: ${Object.keys(map).length} colours moved to the palette, ${[t.wobble && 'hand wobble', t.grain && 'grain', t.glow && 'glow', t.ground && 'ground ' + t.ground].filter(Boolean).join(', ') || 'lines kept clean'}`);
  }
  fs.writeFileSync(path.join(out, 'sheet.html'), `<!DOCTYPE html><meta charset="utf-8"><style>body{margin:0;background:${t.ground || '#e9e6df'};display:grid;grid-template-columns:repeat(${Math.min(3, files.length)},1fr);gap:24px;padding:24px;font:14px sans-serif;color:#777}figure{margin:0}img{width:100%;height:auto;max-height:${files.length > 3 ? 46 : 92}vh;object-fit:contain}</style>${tiles.join('')}<script>window.film={seconds:1,draw(){}}</script>`);
  console.log(`\nWrote ${out} (${files.length} drawings in ${o.name}${pal.length ? ', palette ' + o.palette : ', the drawing\'s own colours: this style names no palette'}).`);
  console.log(`Test frame: node scripts/render.mjs "${path.join(out, 'sheet.html')}" "${path.join(out, 'sheet.jpg')}" --still 0`);
  console.log('Show the sheet to the maker before anything moves. The lines are theirs; only paper, palette, texture and motion come from the style. Animate the named parts in film.html (each SVG loads as an <img> or inline, moved by draw(t)).');
} else if (cmd === 'redraw') {
  const o = style(), subject = opt('subject') || 'the drawing in the reference image';
  const r = spawnSync(process.execPath, [fileURLToPath(new URL('./find.mjs', import.meta.url)), '--prompt', o.slug, '--subject', subject, '--shape', opt('shape') || '16:9'], { encoding: 'utf8' });
  if (r.status) { console.error(r.stderr); process.exit(1) }
  console.log(`Attach these as reference images: ${files.map(f => path.join(dir, f)).join(', ')} (export PNG first if the tool takes no SVG).\n`);
  console.log(`Use the attached drawing as the reference. Keep its characters, shapes, proportions, poses, layout and every named part; redraw only the medium, marks, light and texture in the style below. Do not add people, props or text that are not in the drawing.\n`);
  console.log(r.stdout.trim());
  console.log('\nThis costs credits: say the price first (spend.mjs --check), make one drawing, and get the maker\'s yes that it is still their character before the rest.');
} else usage();

// ---- a photo redrawn by code, no AI: low-poly triangles and ink dots. Written for Odysseus; the ideas (pick points on the edges, Delaunay mesh,
// one flat colour per triangle; weighted Voronoi stippling) are textbook methods, seen in esimov/triangle (MIT) and NHasan143/delaunay-stippler (no licence: nothing copied).
function rng(seed) { let s = (Math.floor(+seed || 1) >>> 0) || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296 }
function circle(a, b, c) {
  const D = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1])), A = a[0] * a[0] + a[1] * a[1], B = b[0] * b[0] + b[1] * b[1], C = c[0] * c[0] + c[1] * c[1];
  const x = (A * (b[1] - c[1]) + B * (c[1] - a[1]) + C * (a[1] - b[1])) / D, y = (A * (c[0] - b[0]) + B * (a[0] - c[0]) + C * (b[0] - a[0])) / D;
  return { x, y, r: (a[0] - x) ** 2 + (a[1] - y) ** 2 };
}
// Bowyer-Watson: add the points one at a time, re-making every triangle whose circle holds the new point
function delaunay(pts) {
  const n = pts.length, xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), d = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 1) * 20, mx = (Math.max(...xs) + Math.min(...xs)) / 2, my = (Math.max(...ys) + Math.min(...ys)) / 2;
  const P = [...pts, [mx - 2 * d, my - d], [mx, my + 2 * d], [mx + 2 * d, my - d]], tri = (a, b, c) => ({ a, b, c, ...circle(P[a], P[b], P[c]) });
  let T = [tri(n, n + 1, n + 2)];
  for (let i = 0; i < n; i++) {
    const [x, y] = P[i], edges = new Map(), keep = [];
    for (const t of T) {
      if ((x - t.x) ** 2 + (y - t.y) ** 2 < t.r) for (const [u, v] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) { const k = u < v ? u * 1e6 + v : v * 1e6 + u; edges.set(k, edges.has(k) ? null : [u, v]) }
      else keep.push(t);
    }
    for (const e of edges.values()) if (e) keep.push(tri(e[0], e[1], i));
    T = keep;
  }
  return T.filter(t => t.a < n && t.b < n && t.c < n).map(t => [t.a, t.b, t.c]);
}
function triArea(p) { return Math.abs((p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1])) / 2 }
// every part of the picture under exactly one triangle: the areas add up to the picture (a gap or an overlap changes the sum)
function covers(tris, w, h) { return Math.abs(tris.reduce((a, p) => a + triArea(p), 0) - w * h) < w * h * 0.002 }
function lumaOf(img) { const L = new Float32Array(img.w * img.h); for (let i = 0; i < L.length; i++) L[i] = 0.299 * img.px[i * 3] + 0.587 * img.px[i * 3 + 1] + 0.114 * img.px[i * 3 + 2]; return L }
// call fn(x, y) for every pixel centre inside the triangle
function fill(p, w, h, fn) {
  const x0 = Math.max(0, Math.floor(Math.min(p[0][0], p[1][0], p[2][0]))), x1 = Math.min(w - 1, Math.ceil(Math.max(p[0][0], p[1][0], p[2][0]))), y0 = Math.max(0, Math.floor(Math.min(p[0][1], p[1][1], p[2][1]))), y1 = Math.min(h - 1, Math.ceil(Math.max(p[0][1], p[1][1], p[2][1])));
  const e = (a, b, x, y) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]), s = Math.sign(e(p[0], p[1], p[2][0], p[2][1])) || 1;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const X = x + 0.5, Y = y + 0.5; if (s * e(p[0], p[1], X, Y) >= 0 && s * e(p[1], p[2], X, Y) >= 0 && s * e(p[2], p[0], X, Y) >= 0) fn(x, y) }
}
function trianglesOf(img, count, seed) {
  const { w, h, px } = img, L = lumaOf(img), E = new Float32Array(w * h), r = rng(seed); let top = 1;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, gx = L[i + 1] - L[i - 1], gy = L[i + w] - L[i - w]; E[i] = Math.abs(gx) + Math.abs(gy); if (E[i] > top) top = E[i] }
  const n = Math.max(12, Math.min(20000, Math.round(+count || 1200))), eps = () => 0.002 + r() * 0.004, pts = [[0, 0], [w, 0], [0, h], [w, h]], seen = new Set();
  const side = Math.max(2, Math.round(Math.sqrt(n) / 2)); // points along the frame, pushed a hair inside so no three sit on one line
  for (let k = 1; k < side; k++) { pts.push([w * k / side, eps()], [w * k / side, h - eps()], [eps(), h * k / side], [w - eps(), h * k / side]) }
  for (let tries = 0; pts.length < n && tries < n * 400; tries++) {
    const x = 1 + r() * (w - 2), y = 1 + r() * (h - 2), i = (y | 0) * w + (x | 0), k = ((y * 2) | 0) * 4 * w + ((x * 2) | 0);
    if (seen.has(k) || r() > 0.04 + E[i] / top) continue;
    seen.add(k); pts.push([x, y]);
  }
  let err = 0;
  const tris = delaunay(pts).map(t => {
    const p = t.map(i => pts[i]), c = [0, 0, 0]; let m = 0;
    fill(p, w, h, (x, y) => { const i = (y * w + x) * 3; c[0] += px[i]; c[1] += px[i + 1]; c[2] += px[i + 2]; m++ });
    if (!m) { const i = (Math.min(h - 1, (p[0][1] + p[1][1] + p[2][1]) / 3 | 0) * w + Math.min(w - 1, (p[0][0] + p[1][0] + p[2][0]) / 3 | 0)) * 3; c[0] = px[i]; c[1] = px[i + 1]; c[2] = px[i + 2]; m = 1 }
    const rgb = c.map(v => Math.round(v / m));
    fill(p, w, h, (x, y) => { const i = (y * w + x) * 3; err += (Math.abs(px[i] - rgb[0]) + Math.abs(px[i + 1] - rgb[1]) + Math.abs(px[i + 2] - rgb[2])) / 3 });
    return { p, rgb };
  });
  return { tris, error: err / (w * h * 255), w, h };
}
// weighted Voronoi stippling: throw the dots where the photo is dark, then move each to the middle of the dark it owns, a few times over
function stipplesOf(img, count, seed, rounds = 12, on = 'auto') {
  const { w, h } = img, L = lumaOf(img), D = new Float32Array(w * h), r = rng(seed); let total = 0;
  for (let i = 0; i < D.length; i++) { D[i] = (1 - L[i] / 255) ** 1.4; total += D[i] }
  const darkness = total / (w * h), inverted = on === 'light' || (on !== 'ink' && darkness > 0.6); // mostly dark: the dots are the light, on dark paper
  if (inverted) { total = 0; for (let i = 0; i < D.length; i++) { D[i] = (L[i] / 255) ** 1.4; total += D[i] } if (total / (w * h) < 0.02) throw new Error('This photo is too dark to draw with dots (under 2 % of it is light). Lighten it first: node scripts/grade.mjs in out --balance.') }
  if (!inverted && darkness < 0.02) throw new Error('This photo is too light to draw with dots (under 2 % of it is dark). Darken it, or raise its contrast first: node scripts/grade.mjs in out --balance.');
  const n = Math.max(20, Math.min(60000, Math.round(+count || 5000))), dots = [];
  for (let tries = 0; dots.length < n && tries < n * 2000; tries++) { const x = r() * w, y = r() * h; if (r() < D[(y | 0) * w + (x | 0)]) dots.push([x, y]) }
  const cell = Math.max(1, Math.sqrt(w * h / dots.length)), gw = Math.ceil(w / cell), gh = Math.ceil(h / cell);
  for (let it = 0; it < rounds; it++) {
    const grid = Array.from({ length: gw * gh }, () => []); dots.forEach((d, i) => grid[Math.min(gh - 1, d[1] / cell | 0) * gw + Math.min(gw - 1, d[0] / cell | 0)].push(i));
    const sx = new Float64Array(dots.length), sy = new Float64Array(dots.length), sm = new Float64Array(dots.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const m = D[y * w + x]; if (m < 0.004) continue;
      const X = x + 0.5, Y = y + 0.5, cx = Math.min(gw - 1, X / cell | 0), cy = Math.min(gh - 1, Y / cell | 0); let best = -1, bd = Infinity;
      for (let ring = 1; ring <= Math.max(gw, gh); ring++) {
        for (let gy = Math.max(0, cy - ring); gy <= Math.min(gh - 1, cy + ring); gy++) for (let gx = Math.max(0, cx - ring); gx <= Math.min(gw - 1, cx + ring); gx++) {
          if (ring > 1 && Math.abs(gx - cx) < ring && Math.abs(gy - cy) < ring) continue; // the inner cells were looked at already
          for (const i of grid[gy * gw + gx]) { const q = (dots[i][0] - X) ** 2 + (dots[i][1] - Y) ** 2; if (q < bd) { bd = q; best = i } }
        }
        if (best >= 0 && bd <= (ring * cell) ** 2) break;
      }
      sx[best] += X * m; sy[best] += Y * m; sm[best] += m;
    }
    dots.forEach((d, i) => { if (sm[i] > 0) { d[0] = sx[i] / sm[i]; d[1] = sy[i] / sm[i] } });
  }
  const radius = Math.sqrt(0.8 * total / (dots.length * Math.PI)); // the dots together cover about as much paper as the photo is dark
  return { dots: dots.map(d => [+d[0].toFixed(3), +d[1].toFixed(3)]), radius, darkness, inverted, ink: dots.length * Math.PI * radius * radius / (w * h), w, h };
}
function photoArt() {
  const stop = m => { console.error(m); process.exit(1) }, photo = dir;
  if (!photo || !fs.existsSync(photo)) stop('No photo ' + (photo || '(none given)') + '. Use: node scripts/art.mjs ' + cmd + ' <photo.jpg or .png> [--out art.svg]');
  const pr = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', photo], { encoding: 'utf8' });
  if (pr.error) stop('This needs ffmpeg and ffprobe to read the photo (node scripts/doctor.mjs says how to add them).');
  const [W, H] = (pr.stdout || '').trim().split(',').map(Number); if (!(W > 1 && H > 1)) stop('Could not read ' + photo + ' as a picture.');
  const base = cmd === 'triangles' ? 480 : 300, w = Math.min(W, Math.round(W >= H ? base : base * W / H)), h = Math.max(2, Math.round(H * w / W)), k = W / w;
  const raw = spawnSync('ffmpeg', ['-v', 'error', '-i', photo, '-frames:v', '1', '-vf', 'scale=' + w + ':' + h + ':flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 28 });
  if (raw.status || raw.stdout.length < w * h * 3) stop('ffmpeg could not read ' + photo + ': ' + String(raw.stderr).trim().slice(-200));
  const img = { w, h, px: new Uint8Array(raw.stdout.buffer, raw.stdout.byteOffset, w * h * 3) }, seed = opt('seed') || 1;
  const out = opt('out') || photo.replace(/\.[^.\\/]+$/, '') + '-' + cmd + '.svg', png = out.replace(/\.svg$/i, '') + '.png';
  const canvas = new Uint8Array(W * H * 3), hex = c => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); if (!m) stop('A colour is six hex digits, like "#151515" (got ' + c + ').'); return [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) }, f2 = v => +v.toFixed(2);
  let svg, said;
  if (cmd === 'triangles') {
    const t = trianglesOf(img, opt('points') || 1200, seed), big = t.tris.map(x => ({ rgb: x.rgb, p: x.p.map(q => [q[0] * k, q[1] * H / h]) }));
    if (!covers(big.map(x => x.p), W, H)) stop('The triangles do not cover the whole photo (a gap or an overlap). Nothing was written; run it again with another --seed and tell the maker this line.');
    for (const x of big) fill(x.p, W, H, (X, Y) => { const i = (Y * W + X) * 3; canvas[i] = x.rgb[0]; canvas[i + 1] = x.rgb[1]; canvas[i + 2] = x.rgb[2] });
    for (let i = 0; i < W * H; i++) if (!canvas[i * 3] && !canvas[i * 3 + 1] && !canvas[i * 3 + 2] && i >= W) { canvas[i * 3] = canvas[(i - W) * 3]; canvas[i * 3 + 1] = canvas[(i - W) * 3 + 1]; canvas[i * 3 + 2] = canvas[(i - W) * 3 + 2] } // the hair-wide rim the frame points leave
    const c = x => 'rgb(' + x.rgb.join(',') + ')';
    svg = big.map(x => '<polygon points="' + x.p.map(q => f2(q[0]) + ',' + f2(q[1])).join(' ') + '" fill="' + c(x) + '" stroke="' + c(x) + '" stroke-width="0.6"/>').join('\n');
    said = big.length + ' triangles; the picture is within ' + (t.error * 100).toFixed(1) + ' % of the photo on average (more --points brings it closer, fewer makes it more low-poly)';
  } else {
    let s; try { s = stipplesOf(img, opt('dots') || 5000, seed, 12, opt('on') || 'auto') } catch (e) { stop(e.message) }
    const ink = hex(opt('ink') || (s.inverted ? '#f4efe4' : '#151515')), paper = hex(opt('paper') || (s.inverted ? '#151515' : '#f4efe4')), R = s.radius * k;
    for (let i = 0; i < W * H; i++) { canvas[i * 3] = paper[0]; canvas[i * 3 + 1] = paper[1]; canvas[i * 3 + 2] = paper[2] }
    for (const d of s.dots) { const cx = d[0] * k, cy = d[1] * H / h; for (let y = Math.max(0, Math.floor(cy - R - 1)); y <= Math.min(H - 1, Math.ceil(cy + R + 1)); y++) for (let x = Math.max(0, Math.floor(cx - R - 1)); x <= Math.min(W - 1, Math.ceil(cx + R + 1)); x++) { const a = Math.max(0, Math.min(1, R + 0.5 - Math.hypot(x + 0.5 - cx, y + 0.5 - cy))); if (a > 0) { const i = (y * W + x) * 3; for (let c = 0; c < 3; c++) canvas[i + c] = Math.round(canvas[i + c] * (1 - a) + ink[c] * a) } } }
    const col = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
    svg = '<rect width="' + W + '" height="' + H + '" fill="' + col(paper) + '"/>\n<g fill="' + col(ink) + '">' + s.dots.map(d => '<circle cx="' + f2(d[0] * k) + '" cy="' + f2(d[1] * H / h) + '" r="' + f2(R) + '"/>').join('') + '</g>';
    said = s.dots.length + ' dots of ' + f2(R) + ' px; the dots cover ' + (s.ink * 100).toFixed(0) + ' % of the page, the photo is ' + (s.darkness * 100).toFixed(0) + ' % dark' + (s.inverted ? ', so it is drawn as light dots on dark paper (--on ink forces ink on paper)' : '') + ' (more --dots gives finer detail)';
  }
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '">\n' + svg + '\n</svg>\n');
  const e = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', W + 'x' + H, '-i', '-', '-frames:v', '1', png], { input: Buffer.from(canvas.buffer), maxBuffer: 1 << 28 });
  if (e.status) stop('ffmpeg could not write ' + png + ': ' + String(e.stderr).trim().slice(-200));
  console.log('Wrote ' + out + ' and ' + png + ' (' + W + 'x' + H + ', seed ' + seed + ', made by code: no AI, no credits).\n' + said + '.\nLook at the PNG before it goes into a film: a face needs more points or dots than a landscape. The SVG scales to any size and its shapes can be animated in film.html.');
}

// ---- self-test (pure functions on pictures made here; the last part needs ffmpeg)
async function selfTest() {
  const ok = (c, m) => { if (!c) { console.error('art self-test failed: ' + m); process.exit(1) } };
  const pic = (w, h, fn) => { const px = new Uint8Array(w * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fn(x, y), i = (y * w + x) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2] } return { w, h, px } };
  // triangles: a true Delaunay mesh that covers the whole picture
  const r = rng(7), pts = [[0, 0], [100, 0], [0, 80], [100, 80], ...Array.from({ length: 60 }, () => [1 + r() * 98, 1 + r() * 78])], T = delaunay(pts);
  const area = t => Math.abs((pts[t[1]][0] - pts[t[0]][0]) * (pts[t[2]][1] - pts[t[0]][1]) - (pts[t[2]][0] - pts[t[0]][0]) * (pts[t[1]][1] - pts[t[0]][1])) / 2;
  ok(Math.abs(T.reduce((a, t) => a + area(t), 0) - 8000) < 1, 'the triangles cover the whole picture, no gap and no overlap');
  ok(T.every(t => { const c = circle(pts[t[0]], pts[t[1]], pts[t[2]]); return pts.every((p, i) => t.includes(i) || (p[0] - c.x) ** 2 + (p[1] - c.y) ** 2 >= c.r - 1e-6) }), 'no point sits inside another triangle\'s circle (Delaunay)');
  ok(covers(T.map(t => t.map(i => pts[i])), 100, 80), 'covers() passes a whole mesh');
  ok(!covers(T.slice(1).map(t => t.map(i => pts[i])), 100, 80), 'planted fault: a mesh with one triangle missing is caught');
  const half = pic(160, 120, x => x < 80 ? [20, 30, 40] : [230, 220, 200]), lo = trianglesOf(half, 300, 1);
  ok(lo.error < 0.03, 'a picture of two flat halves is redrawn to within 3 % (was ' + (lo.error * 100).toFixed(1) + ' %)');
  ok(lo.tris.every(t => { const cx = (t.p[0][0] + t.p[1][0] + t.p[2][0]) / 3; return Math.abs(cx - 80) < 12 || (cx < 80 ? t.rgb[0] < 90 : t.rgb[0] > 160) }), 'each triangle takes the colour of the photo under it');
  const grad = pic(160, 120, (x, y) => [x * 1.5 | 0, y * 2 | 0, 255 - x | 0]);
  ok(trianglesOf(grad, 900, 1).error < trianglesOf(grad, 60, 1).error, 'more triangles follow the photo more closely');
  ok(JSON.stringify(trianglesOf(grad, 200, 5).tris) === JSON.stringify(trianglesOf(grad, 200, 5).tris), 'the same photo and seed give the same triangles');
  // stipple: dots go where the photo is dark, evenly spaced
  const st = stipplesOf(half, 600, 1), dark = st.dots.filter(d => d[0] < 80).length;
  ok(dark / st.dots.length > 0.85, 'dots land on the dark half (' + dark + ' of ' + st.dots.length + ')');
  const spacing = dots => { const nn = dots.map((a, i) => Math.sqrt(Math.min(...dots.map((b, j) => i === j ? Infinity : (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2)))); const mean = nn.reduce((x, y) => x + y, 0) / nn.length; return Math.min(...nn) / mean };
  const flat = pic(120, 120, () => [40, 40, 40]);
  ok(spacing(stipplesOf(flat, 400, 1).dots) > 0.45, 'dots are evenly spaced, none touching (closest pair over the usual gap: ' + spacing(stipplesOf(flat, 400, 1).dots).toFixed(2) + ')');
  ok(spacing(stipplesOf(flat, 400, 1, 0).dots) < 0.3, 'planted fault: dots thrown at random with no spacing pass are caught by the same measure');
  ok(JSON.stringify(stipplesOf(half, 300, 3).dots) === JSON.stringify(stipplesOf(half, 300, 3).dots), 'the same photo and seed give the same dots');
  const night = pic(160, 120, (x, y) => (x - 110) ** 2 + (y - 60) ** 2 < 900 ? [235, 225, 200] : [12, 12, 16]), nd = stipplesOf(night, 500, 1);
  ok(nd.inverted && nd.dots.filter(d => (d[0] - 110) ** 2 + (d[1] - 60) ** 2 < 1200).length / nd.dots.length > 0.85, 'a mostly dark photo is drawn as light dots on dark paper, on its light parts (a page of solid ink shows nothing)');
  ok(!st.inverted && !stipplesOf(night, 500, 1, 12, 'ink').inverted, 'a photo with light and dark keeps ink on paper, and --on ink keeps it whatever the photo');
  let refused = ''; try { stipplesOf(pic(80, 80, () => [252, 252, 252]), 300, 1) } catch (e) { refused = e.message }
  ok(/too light/.test(refused), 'a photo with nothing dark in it is refused in plain words, never filled with random dots');
  ok(st.ink > 0.3 * st.darkness && st.ink < 1.2 * st.darkness, 'the ink on the page follows how dark the photo is (ink ' + st.ink.toFixed(2) + ', photo ' + st.darkness.toFixed(2) + ')');
  // end to end on a real file (ffmpeg)
  const tmp = fs.mkdtempSync(path.join((await import('node:os')).tmpdir(), 'art-')), src = path.join(tmp, 'photo.png');
  const mk = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=320x240', '-frames:v', '1', src]);
  if (mk.error || mk.status) { console.log('art self-test: ok (the pure checks; ffmpeg is not here, so no file was written)'); return }
  for (const c of ['triangles', 'stipple']) {
    const q = spawnSync(process.execPath, [fileURLToPath(import.meta.url), c, src, '--out', path.join(tmp, c + '.svg'), ...(c === 'triangles' ? ['--points', '300'] : ['--dots', '800'])], { encoding: 'utf8' });
    ok(q.status === 0 && /Wrote/.test(q.stdout), c + ' runs on a real photo: ' + (q.stderr || q.stdout).slice(-300));
    ok(/^<svg[^>]*viewBox="0 0 320 240"/.test(fs.readFileSync(path.join(tmp, c + '.svg'), 'utf8')), c + ' writes an SVG the size of the photo');
    const pr = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', path.join(tmp, c + '.png')], { encoding: 'utf8' });
    ok(pr.stdout.trim() === '320,240', c + ' writes a PNG the size of the photo (got ' + pr.stdout.trim() + ')');
  }
  const miss = spawnSync(process.execPath, [fileURLToPath(import.meta.url), 'stipple', path.join(tmp, 'gone.jpg')], { encoding: 'utf8' });
  ok(miss.status === 1 && /No photo/.test(miss.stderr), 'a missing photo is refused in plain words');
  console.log('art self-test: ok');
}
