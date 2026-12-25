#!/usr/bin/env node
// Ornament borders grown in code: a vine, a laurel, a Greek key or a running wave around a title card, a frame, a map or a chapter page. Clean
// vector shapes (no picture model, no font), the same seed gives the same border, and the film version grows on screen from the bottom up.
//   node scripts/ornament.mjs <vine|laurel|key|wave> --out border.svg [--size 1080x1920] [--ink "#1d2b22"] [--leaf "#3d6b4a"] [--accent "#b8452f"]
//        [--paper none|"#f3ead7"] [--margin 70] [--weight 1] [--density 1] [--seed 1] [--sides all|top,bottom]
//   node scripts/ornament.mjs vine --film <folder> [--seconds 4]      film.html that grows it (render.mjs film.html border.mov --alpha, or --paper for a card)
//   node scripts/ornament.mjs test
// The middle stays empty: the band never reaches further in than about twice the margin, and the script says the free box for the words.
// Ideas only, our own code: kevinraymond/florilegium (MIT), ornament grown by rules and drawn as vector curves.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rng = s => { let a = (s * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } };
const TAU = Math.PI * 2, r1 = v => Math.round(v * 10) / 10;
// a leaf from its base: length l, width b, turned by a, with a slight bend
function leaf(x, y, a, l, b, bend = .18) {
  const c = Math.cos(a), s = Math.sin(a), side = k => Array.from({ length: 17 }, (_, i) => { const t = i / 16, w = Math.sin(Math.PI * Math.pow(t, .72)) * b / 2, u = l * t, v = k * w + bend * l * Math.sin(Math.PI * t) * .5; return [x + u * c - v * s, y + u * s + v * c] });
  return [...side(1), ...side(-1).reverse()];
}
// a petal: round at its far end
const petal = (x, y, a, l, b) => { const c = Math.cos(a), s = Math.sin(a), side = k => Array.from({ length: 15 }, (_, i) => { const t = i / 14, w = k * b / 2 * Math.sin(Math.PI * Math.pow(t, 1.75)) ** .8, u = l * t; return [x + u * c - w * s, y + u * s + w * c] }); return [...side(1), ...side(-1).reverse()] };
const disc = (x, y, r, n = 18) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(TAU * i / n), y + r * Math.sin(TAU * i / n)]);
// a curl that starts at x, y going the way a, and winds inward: turns times round, clockwise when way is 1
function curl(x, y, a, r, way, turns = 1.35) {
  const p = [], n = Math.round(46 * turns); let px = x, py = y, h = a; const len = r * TAU * turns * .56, step = len / n;
  for (let i = 0; i <= n; i++) { p.push([px, py]); const t = i / n; h += way * step / (r * (1 - .86 * t)); px += Math.cos(h) * step; py += Math.sin(h) * step } return p;
}
// one side of the frame as a function of the distance along it: the point, the way it runs, and the way in
const sideOf = (x0, y0, x1, y1) => { const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L; return { L, at: (s, v) => [x0 + ux * s - uy * v, y0 + uy * s + ux * v], a: Math.atan2(uy, ux) } }; // v grows inward, for sides walked clockwise

export function ornament(kind, o = {}) {
  const [W, H] = String(o.size || '1080x1920').split('x').map(Number), m = +(o.margin ?? Math.round(Math.min(W, H) * .065)), wt = +(o.weight ?? 1), den = +(o.density ?? 1), rand = rng(+(o.seed ?? 1)), C = { ink: o.ink || '#1d2b22', leaf: o.leaf || '#3d6b4a', accent: o.accent || '#b8452f' }, items = [];
  if (!(W >= 64 && H >= 64)) throw Error('--size is WIDTHxHEIGHT in pixels, as in 1080x1920'); if (!(m > 0 && m * 4 < Math.min(W, H))) throw Error(`--margin must be above 0 and under a quarter of the short side (${Math.floor(Math.min(W, H) / 4)})`); if (!(wt > 0 && wt <= 4) || !(den >= .4 && den <= 2.5)) throw Error('--weight is 0.1 to 4 and --density 0.4 to 2.5');
  const want = String(o.sides || 'all'), names = ['top', 'right', 'bottom', 'left'], on = want === 'all' ? names : want.split(',').map(x => x.trim()), odd = on.find(x => !names.includes(x)); if (odd) throw Error(`--sides knows top, right, bottom and left, not "${odd}"`);
  const x0 = m, y0 = m, x1 = W - m, y1 = H - m, full = on.length === 4, S = { top: sideOf(x0, y0, x1, y0), right: sideOf(x1, y0, x1, y1), bottom: sideOf(x1, y1, x0, y1), left: sideOf(x0, y1, x0, y0) };
  // when it grows: from the middle of the bottom, up both sides, to the middle of the top
  const when = ([x, y]) => { const P = W / 2 + H + W / 2, dx = Math.abs(x - W / 2), low = H - y; return Math.min(1, Math.max(0, y > H - m * 2 ? dx / P : y < m * 2 ? (W / 2 + H + (W / 2 - dx)) / P : (W / 2 + low) / P)) * .8 };
  const last = (a, b) => b - a > .05 ? b : Math.min(1, Math.max(a, b) + .05); // a long stem keeps pace with the growth, a short curl takes its own moment
  const ribbon = (pts, w, c, t0 = when(pts[0]), t1 = last(t0, when(pts.at(-1)))) => { if (when(pts.at(-1)) < t0 - .05) { pts = [...pts].reverse(); t0 = when(pts[0]); t1 = last(t0, when(pts.at(-1))) } const n = pts.length; items.push({ k: 'r', c, t: [r1(t0 * 1e3) / 1e3, r1(Math.max(t1, t0 + .02) * 1e3) / 1e3], p: pts.map(([x, y], i) => [r1(x), r1(y), r1(Math.max(.4, typeof w === 'function' ? w(i / (n - 1)) : w))]) }) };
  // after: what sits on the end of a curl waits until the curl is there
  const shape = (pts, base, c, late = .04, after = .012) => { const t = Math.min(.92, when(base) + after); items.push({ k: 's', c, t: [r1(t * 1e3) / 1e3, Math.min(1, r1((t + .02 + late + .1) * 1e3) / 1e3)], o: base.map(r1), p: pts.map(q => q.map(r1)) }) };
  const flower = (x, y, r) => { const n = 5 + Math.floor(rand() * 2), a0 = rand() * TAU; for (let i = 0; i < n; i++) shape(petal(x, y, a0 + TAU * i / n, r, r * .92), [x, y], C.accent, .06); shape(disc(x, y, r * .24), [x, y], C.ink, .09) };
  if (kind === 'vine') {
    const amp = m * .3, w0 = 5 * wt * m / 70, corner = full ? m * 1.05 : 0;
    for (const nm of on) {
      const s = S[nm], L = s.L - corner * 2, n = Math.max(3, 2 * Math.round((L * den / (m * 1.75) - 1) / 2) + 1), P = L / n, mid = L / 2; // an odd number of waves, mirrored about the top of the middle one, so the stem has no kink
      const pt = d => [d, amp * Math.sin(Math.PI * d / P)], dir = d => Math.atan2(pt(d + 2)[1] - pt(d - 2)[1], 4), N = Math.round(mid / 6);
      // the left half is grown in the side's own flat space, then laid down twice, the second time mirrored, so both halves match exactly
      const both = f => { for (const flip of [0, 1]) f(pts => pts.map(([d, v]) => s.at(corner + (flip ? L - d : d), v))) }, stem = Array.from({ length: N + 1 }, (_, i) => pt(mid * i / N)); both(g => ribbon(g(stem), w0, C.ink));
      const put = (pts, base, c, late, after) => both(g => shape(g(pts), g([base])[0], c, late, after)), bloom = (p, r, after, c1 = both) => { const n = 5 + Math.floor(rand() * 2), a0 = rand() * TAU; c1(g => { for (let i = 0; i < n; i++) shape(g(petal(p[0], p[1], a0 + TAU * i / n, r, r * .92)), g([p])[0], C.accent, .06, after); shape(g(disc(p[0], p[1], r * .24)), g([p])[0], C.ink, .09, after) }) };
      for (let i = 0; i < (n - 1) / 2; i++) {
        const up = i % 2 ? -1 : 1, d = P * (i + .5), leaves = [[-.3, -1], [-.05, -1], [.2, -1], [.38, 1]];
        // a curl fills the hollow of each wave, turning against it
        const at = d - P * .36, p = pt(at), R = Math.min(P * .27, m * .46), c = curl(p[0], p[1], dir(at) - up * .1, R, -up, 1.3), e = c.at(-1); both(g => ribbon(g(c), t => w0 * (.95 - .72 * t), C.ink));
        if (i % 3 === 1) bloom(e, m * .17, .05); else put(disc(e[0], e[1], w0 * (.95 + .3 * rand())), e, C.accent, .08, .05);
        for (const [q, sd] of leaves) { const dd = d + P * q; if (dd < 2) continue; const o2 = pt(dd), l = m * (.36 + .12 * rand()); put(leaf(o2[0], o2[1], dir(dd) + sd * up * (.7 + .25 * rand()), l, l * .42, .16 * sd), o2, C.leaf) }
        const k = c[Math.round(c.length * .3)]; put(leaf(k[0], k[1], Math.atan2(k[1] - p[1], k[0] - p[0]) + up * .9, m * .28, m * .12), k, C.leaf);
      }
      const top = pt(mid), out = top[1] > 0 ? -1 : 1; for (const q of [.35, 1.05]) put(leaf(top[0], top[1], Math.PI - q * out, m * .5, m * .2, 0), top, C.leaf); bloom(top, m * .27, .012, f => f(pts => pts.map(([d, v]) => s.at(corner + d, v))));
    }
    if (full) for (const [x, y, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x1, y1, -1, -1], [x0, y1, 1, -1]]) { // two curls and a flower hold each corner
      const f = p => p.map(([u, v]) => [x + sx * u, y + sy * v]), q = m * 1.05;
      for (const sw of [0, 1]) { const c = curl(q, 0, Math.PI + .35, m * .42, 1, 1.15).map(([u, v]) => sw ? [v, u] : [u, v]); ribbon(f(c), t => w0 * (1 - .7 * t), C.ink); const e = f([c.at(-1)])[0]; shape(disc(e[0], e[1], w0), e, C.accent, .08, .05); const b = f([c[12]])[0]; shape(leaf(b[0], b[1], Math.atan2(sy * (sw ? -.4 : -.9), sx * (sw ? -.9 : -.4)), m * .34, m * .14), b, C.leaf) }
      const [fx, fy] = f([[m * .16, m * .16]])[0]; flower(fx, fy, m * .3);
    }
  } else if (kind === 'laurel') {
    const w0 = 3.4 * wt * m / 70;
    for (const nm of on) {
      const s = S[nm], half = s.L / 2, step = m * .42 / den, gap = full ? m * .5 : 0; ribbon([s.at(half, 0), s.at(gap, 0)], w0, C.ink); ribbon([s.at(half, 0), s.at(s.L - gap, 0)], w0, C.ink);
      for (const go of [-1, 1]) for (let d = step * .5, i = 0; d < half - gap - step * .3; d += step, i++) { const [x, y] = s.at(half + go * d, 0), a = s.a + (go < 0 ? Math.PI : 0), l = m * (.5 + .05 * rand()); for (const sd of [1, -1]) shape(leaf(x, y, a + sd * .62, l, l * .34, -.12 * sd), [x, y], C.leaf); if (i % 3 === 1) { const b = s.at(half + go * (d + step * .45), (i % 2 ? 1 : -1) * m * .13); shape(disc(b[0], b[1], w0 * 1.5), b, C.accent, .08) } }
      flower(...s.at(half, 0), m * .26);
    }
    if (full) for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) { flower(x, y, m * .34) }
  } else if (kind === 'key' || kind === 'wave') {
    const band = m * .8, lw = Math.max(2, band * .1 * wt), inset = full ? band : 0;
    for (const nm of on) {
      const s = S[nm], L = s.L - inset * 2, aim = kind === 'key' ? band * 1.25 : band * 1.15, n = Math.max(2, Math.round(L * den / aim)), P = L / n, y = u => -band / 2 + u * band;
      for (const e of [-.68, .68]) ribbon([s.at(full ? band * e - lw * .4 : 0, band * e), s.at(full ? s.L - band * e + lw * .4 : s.L, band * e)], lw * .8, C.ink); // the outer line runs past the corner, the inner one stops before it
      const half = []; for (let i = 0; i < n; i++) {
        let u; if (kind === 'key') u = [[0, 1], [0, 0], [.8, 0], [.8, .75], [.4, .75], [.4, .5], [.6, .5], [.6, .25], [.2, .25], [.2, 1], [1, 1]];
        else { u = Array.from({ length: 15 }, (_, k) => { const t = k / 14; return [.62 * t, 1 - Math.sin(t * Math.PI / 2) ** 1.6 * .98] }); const cx = .62, cy = .44; for (let k = 1; k <= 40; k++) { const t = k / 40, a = -Math.PI / 2 + t * TAU * 1.12, r = .43 * (1 - .74 * t); u.push([cx + r * Math.cos(a) * band / P, cy + r * Math.sin(a)]) } }
        const mir = s.L > 0 && i >= n / 2 && n % 2 === 0, f = mir ? u.map(([a, b]) => [1 - a, b]).reverse() : u; half.push(f.map(([a, b]) => s.at(inset + (i + a) * P, -y(b)))); // the right half mirrors the left
      }
      if (kind === 'key') for (const u of half) ribbon(u, lw, C.ink); else for (const u of half) { ribbon(u, t => lw * 1.5 * (1 - .45 * t), C.ink); const e = u.length && (Math.hypot(u[0][0] - u[1][0], u[0][1] - u[1][1]) < Math.hypot(u.at(-1)[0] - u.at(-2)[0], u.at(-1)[1] - u.at(-2)[1]) ? u[0] : u.at(-1)); shape(disc(e[0], e[1], lw * 1.1), e, C.accent, .06) }
      if (kind === 'wave') ribbon([s.at(inset, -y(1)), s.at(s.L - inset, -y(1))], lw, C.ink);
    }
    if (full) for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) for (const [k, q] of [[.42, 1], [.14, 0]]) { const b = band * k, p = [[x - b, y - b], [x + b, y - b], [x + b, y + b], [x - b, y + b]]; if (q) ribbon([...p, p[0], p[1]], lw, C.ink, when([x, y]), when([x, y]) + .1); else shape(p, [x, y], C.accent) }
  } else throw Error(`There is no ornament "${kind}": vine, laurel, key or wave`);
  // the free box for the words, measured from what was drawn on the sides that hold it
  let l = 0, t = 0, r = W, b = H; for (const it of items) for (const [x, y] of it.p) { const nx = Math.min(x, W - x), ny = Math.min(y, H - y); if (nx / W <= ny / H || !(on.includes('top') || on.includes('bottom'))) { if (x < W / 2) { if (on.includes('left')) l = Math.max(l, x) } else if (on.includes('right')) r = Math.min(r, x) } else if (y < H / 2) { if (on.includes('top')) t = Math.max(t, y) } else if (on.includes('bottom')) b = Math.min(b, y) }
  const pad = m * .4; return { w: W, h: H, items, free: { x: Math.ceil(l + (l ? pad : 0)), y: Math.ceil(t + (t ? pad : 0)), w: Math.floor(r - (r < W ? pad : 0) - l - (l ? pad : 0)), h: Math.floor(b - (b < H ? pad : 0) - t - (t ? pad : 0)) }, paper: o.paper && o.paper !== 'none' ? o.paper : null };
}
// a ribbon as one filled outline, so its width can change along the way
export function outline(p) {
  const L = [], R = [], n = p.length, dir = i => { const a = p[i], b = p[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d] };
  for (let i = 0; i < n; i++) { const a = dir(Math.max(0, i - 1)), b = dir(Math.min(n - 2, i)), w = p[i][2] / 2; let nx = -(a[1] + b[1]), ny = a[0] + b[0]; const q = Math.hypot(nx, ny); if (q < .2) { nx = -b[1]; ny = b[0] } else { const k = Math.min(2, 2 / q); nx = nx / q * k; ny = ny / q * k } L.push([p[i][0] + nx * w, p[i][1] + ny * w]); R.push([p[i][0] - nx * w, p[i][1] - ny * w]) } return [...L, ...R.reverse()]; // a square corner stays square
}
export function svg(o) {
  const d = p => 'M' + p.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L') + 'Z';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${o.w} ${o.h}" width="${o.w}" height="${o.h}">${o.paper ? `<rect width="100%" height="100%" fill="${o.paper}"/>` : ''}${o.items.map(i => `<path fill="${i.c}" d="${d(i.k === 'r' ? outline(i.p) : i.p)}"/>`).join('')}</svg>\n`;
}
export const film = (o, seconds) => `<!doctype html><meta charset="utf-8"><title>Ornament</title><body style="margin:0;overflow:hidden;background:${o.paper || 'transparent'}"><canvas id="c" width="${o.w}" height="${o.h}"></canvas>
<script>
// grows from the middle of the bottom, up both sides, to the middle of the top; made by ornament.mjs
const D = ${JSON.stringify({ w: o.w, h: o.h, items: o.items })}, S = ${seconds}, x = document.getElementById('c').getContext('2d'), outline = ${outline.toString()};
const ease = t => 1 - Math.pow(1 - t, 3), poly = (p, c) => { x.fillStyle = c; x.beginPath(); p.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.closePath(); x.fill() };
window.film = { seconds: S, smooth: true, draw(t) { x.clearRect(0, 0, D.w, D.h); const g = Math.min(1, t / (S * .86)); for (const i of D.items) { const u = Math.min(1, Math.max(0, (g - i.t[0]) / (i.t[1] - i.t[0]))); if (!u) continue;
  if (i.k === 'r') { const n = Math.max(2, Math.ceil(u * i.p.length)); poly(outline(i.p.slice(0, n).map((q, k) => [q[0], q[1], q[2] * Math.min(1, .25 + (n - k) / 8 + (u === 1 ? 1 : 0))])), i.c) } else { const e = ease(u), [a, b] = i.o; poly(i.p.map(q => [a + (q[0] - a) * e, b + (q[1] - b) * e]), i.c) } } } };
</script>`;

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const av = process.argv.slice(2), kind = av.shift(), o = {}; for (let i = 0; i < av.length; i += 2) o[av[i].replace(/^--/, '')] = av[i + 1];
  if (kind === 'test') { selfTest(); process.exit(0) }
  if (!kind || (!o.out && !o.film)) { console.error('Use: ornament.mjs <vine|laurel|key|wave> --out border.svg [--size 1080x1920] [--seed 1]   or   --film <folder> [--seconds 4]'); process.exit(1) }
  let r; try { r = ornament(kind, o) } catch (e) { console.error(e.message); process.exit(1) }
  if (o.out) { fs.mkdirSync(path.dirname(path.resolve(o.out)), { recursive: true }); fs.writeFileSync(o.out, svg(r)); console.log(`Wrote ${o.out}: ${kind}, ${r.items.length} shapes, ${r.w}x${r.h}`) }
  if (o.film) { const s = +(o.seconds || 4); if (!(s > 0)) { console.error('--seconds must be above 0'); process.exit(1) } fs.mkdirSync(o.film, { recursive: true }); fs.writeFileSync(path.join(o.film, 'film.html'), film(r, s)); console.log(`Wrote ${path.join(o.film, 'film.html')}: it grows in ${s} s (render.mjs)`) }
  console.log(`Free for the words: ${r.free.w}x${r.free.h} at ${r.free.x},${r.free.y}`);
}

function selfTest() {
  const T = (c, m) => { if (!c) { console.error('FAIL ornament: ' + m); process.exit(1) } };
  for (const k of ['vine', 'laurel', 'key', 'wave']) for (const size of ['1080x1920', '1920x1080', '1080x1080']) {
    const o = ornament(k, { size }), [W, H] = size.split('x').map(Number), P = o.items.flatMap(i => i.p), m = Math.round(Math.min(W, H) * .065), what = `${k} ${size}`;
    T(o.items.length > 20 && P.every(q => q.every(Number.isFinite)), what + ': every point is a number'); T(P.every(([x, y]) => x >= 0 && y >= 0 && x <= W && y <= H), what + ': nothing leaves the frame ' + JSON.stringify(P.find(([x, y]) => x < 0 || y < 0 || x > W || y > H)));
    T(P.every(([x, y]) => Math.min(x, y, W - x, H - y) <= m * 2.1), what + ': the middle stays empty'); T(o.items.every(i => i.t[0] >= 0 && i.t[1] <= 1.0001 && i.t[1] > i.t[0]), what + ': every part has its time'); T(o.free.w > W * .55 && o.free.h > H * .55, what + ': the free box ' + JSON.stringify(o.free));
    const f = o.free; T(!P.some(([x, y]) => x > f.x && x < f.x + f.w && y > f.y && y < f.y + f.h), what + ': the free box is free');
  }
  { const q = outline([[0, 0, 10], [100, 0, 10], [100, 100, 10]]); T(q.some(([x, y]) => Math.abs(x - 105) < .01 && Math.abs(y + 5) < .01) && q.some(([x, y]) => Math.abs(x - 95) < .01 && Math.abs(y - 5) < .01), 'a square corner stays square: ' + JSON.stringify(q)) }
  { const o = ornament('vine'), st = o.items.filter(i => i.k === 'r' && i.p.length > 60), at = (r, q) => { let b = 0, d = 1e9; r.p.forEach((z, i) => { const e = Math.hypot(z[0] - q[0], z[1] - q[1]); if (e < d) { d = e; b = i } }); return [d, r.t[0] + (r.t[1] - r.t[0]) * b / (r.p.length - 1)] }; let early = 0; for (const i of o.items.filter(i => i.k === 's')) { const [d, t] = st.map(r => at(r, i.o)).sort((a, b) => a[0] - b[0])[0]; if (d < 3 && i.t[0] < t - .035) early++ } T(early === 0, 'no leaf before its stem: ' + early) }
  T(svg(ornament('vine', { seed: 3 })) === svg(ornament('vine', { seed: 3 })) && svg(ornament('vine', { seed: 3 })) !== svg(ornament('vine', { seed: 4 })), 'one seed, one border');
  { const o = ornament('vine', { sides: 'top' }), k = o.items.filter(i => i.k === 'r').flatMap(i => i.p.map(([x, y]) => `${Math.round(Math.abs(x - 540))},${Math.round(y)},${x < 540}`)), s = new Set(k); T([...s].filter(q => !s.has(q.replace(/true|false/, z => z === 'true' ? 'false' : 'true'))).length < s.size * .06, 'the two halves of a side mirror each other') }
  T(!/undefined|NaN/.test(svg(ornament('wave', { sides: 'top,bottom' }))) && ornament('key', { sides: 'top' }).items.every(i => i.p.every(([, y]) => y < 400)), 'only the sides asked for');
  for (const [k, o, re] of [['rose', {}, /no ornament "rose"/], ['vine', { margin: 900 }, /--margin/], ['vine', { sides: 'up' }, /not "up"/], ['vine', { size: 'big' }, /--size/]]) { let m = ''; try { ornament(k, o) } catch (e) { m = e.message } T(re.test(m), 'a wrong option is said: ' + re) }
  console.log('ornament self-test: ok');
}
