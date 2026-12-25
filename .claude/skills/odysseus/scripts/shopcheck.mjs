#!/usr/bin/env node
// Shop photo check: a product photo is checked against a marketplace's main-image rules before an ad or a shop listing
// uses it: a pure white background, the product filling most of the frame and not cut by the edge, the pixel size and the
// shape. Our own code, no dependencies, no AI, no network; ffmpeg only to read JPG and WebP.
//   node scripts/shopcheck.mjs check <picture.png|jpg|webp> [--market amazon|etsy|shopify|generic] [--json]
//        background: a band 4 px wide round the edge, and everything outside the product's box, must be pure white (each
//        channel 250 or more: our small tolerance, the market says 255). Says what share of the border is off-white, its
//        typical colour, how far below white it is, and which edge is worst.
//        fill: the product is every pixel clearly different from the border colour, grouped into blobs; specks (blobs
//        under 2 % of the biggest) are ignored. Its box's longer side against the frame is the fill. A product touching an
//        edge is reported (it may be cut off).
//        size: the pixel size against the market's minimum (and Shopify's maximum). shape: square, or the market's shape.
//        Background and fill are checked only for markets that ask for a white main image (amazon, generic).
//        Exit 0: passes. Exit 2: one plain line per fault. Exit 1: a bad command or a picture it cannot read.
//        --json prints everything measured, the faults and the rules used. --market defaults to generic.
//   node scripts/shopcheck.mjs test                                      self-check on pictures it draws (no ffmpeg)
//
// Every number in MARKETS names its source and the date it was checked; one we could not read on the market's own help
// page is marked unconfirmed, and a fault from it says so.
// Built from: buluslan/gpt-image2-ecommerce (MIT), its marketplace image rules (references/platform-constraints.md and
// scripts/compliance_check.py: white background from the edge ring, product share, per-platform thresholds). Our own code.

import './oops.js'; // plain-English errors
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { decodePng, encodePng } from './terrain.mjs';

class Refuse extends Error { constructor(m, code = 1) { super(m); this.exit = code } }
const fail = (m, code = 1) => { throw new Refuse(m, code) };

// ---------- the rules ----------
const CHECKED = '2026-12-11';
const AMAZON_SRC = 'Amazon Seller Central product image requirements (help page G1881 needs a seller login, so it could not be read); the figure is the one in buluslan/gpt-image2-ecommerce and in third-party seller guides';
const ETSY_SRC = 'help.etsy.com/hc/en-us/articles/115015663347 (Listing Image Requirements)';
const SHOPIFY_SRC = 'help.shopify.com/en/manual/products/product-media/product-media-types';
const rule = (value, source, confirmed) => ({ value, source, checked: CHECKED, confirmed });
export const MARKETS = {
  amazon: {
    name: 'Amazon',
    white: rule(true, AMAZON_SRC + ': pure white RGB 255,255,255 main image', false),
    fill: rule(0.85, AMAZON_SRC + ': the product fills about 85 % of the frame', false),
    minLong: rule(1000, AMAZON_SRC + ': 1000 px or more on the longest side for zoom', false),
    shape: rule('square', 'buluslan/gpt-image2-ecommerce lists 1:1 for the Amazon main image; Amazon\'s own wording not seen', false),
  },
  etsy: {
    name: 'Etsy',
    white: rule(false, ETSY_SRC + ': no white rule; a listing needs at least one unedited photo of the item on a real background', true),
    minShort: rule(635, ETSY_SRC + ': the first photo at least 635 px wide and high', true),
    recommend: rule(2000, ETSY_SRC + ': at least 2000 px wide and high recommended', true),
    shape: rule('square-or-landscape', ETSY_SRC + ': the first photo landscape or square', true),
  },
  shopify: {
    name: 'Shopify',
    white: rule(false, SHOPIFY_SRC + ': no background rule', true),
    maxSide: rule(5000, SHOPIFY_SRC + ': up to 5000 x 5000 px or 25 megapixels', true),
    maxMp: rule(25, SHOPIFY_SRC + ': up to 25 megapixels', true),
    recommend: rule(2048, SHOPIFY_SRC + ': 2048 x 2048 px usually displays best for square images', true),
  },
  generic: {
    name: 'generic',
    white: rule(true, 'our safe default: the strictest common main-image rule (Amazon\'s, above)', false),
    fill: rule(0.85, 'our safe default: Amazon\'s figure', false),
    minLong: rule(1000, 'our safe default: Amazon\'s figure', false),
    shape: rule('square', 'our safe default: square fits every market\'s grid', false),
  },
};
const WHITE = 250, BAND = 4, PRODUCT_DIFF = 24, AROUND_MAX = 0.01, BORDER_MAX = 0.01, SQUARE_TOL = 0.01;

// ---------- pictures ----------
function ffmpegPath() {
  const e = process.env.ODYSSEUS_FFMPEG; if (e && fs.existsSync(e)) return e;
  try { return spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0 ? 'ffmpeg' : null } catch { return null }
}
// RGB on white plus how many border pixels were see-through
function toRgb({ width: w, height: h, channels: ch, depth, data }) {
  const out = new Uint8Array(w * h * 3), s = depth === 16 ? 8 : 0; let clear = 0;
  for (let i = 0; i < w * h; i++) {
    const g = k => data[i * ch + k] >> s; let r, gg, b, a = 255;
    if (ch <= 2) { r = gg = b = g(0); if (ch === 2) a = g(1) } else { r = g(0); gg = g(1); b = g(2); if (ch === 4) a = g(3) }
    if (a < 255) { const x = i % w, y = (i / w) | 0; if (x < BAND || y < BAND || x >= w - BAND || y >= h - BAND) clear++ }
    const f = a / 255; out[i * 3] = Math.round(r * f + 255 * (1 - f)); out[i * 3 + 1] = Math.round(gg * f + 255 * (1 - f)); out[i * 3 + 2] = Math.round(b * f + 255 * (1 - f));
  }
  return { w, h, rgb: out, clear };
}
export function readPicture(file) {
  if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) fail(`no picture at ${file || '(none given)'}`);
  let buf = fs.readFileSync(file);
  if (!(buf.length > 8 && buf[0] === 137 && buf[1] === 80 && buf[2] === 78 && buf[3] === 71)) {
    const ff = ffmpegPath(); if (!ff) fail(`${path.basename(file)} is not a PNG: ffmpeg is needed for JPG and WebP (install it, or save the picture as PNG)`);
    const tmp = path.join(os.tmpdir(), `shopcheck-${process.pid}-${Date.now()}.png`);
    const q = spawnSync(ff, ['-y', '-v', 'error', '-i', file, '-frames:v', '1', '-pix_fmt', 'rgba', tmp]);
    if (q.status !== 0 || !fs.existsSync(tmp)) fail(`ffmpeg could not read ${path.basename(file)}: save it as a PNG`);
    buf = fs.readFileSync(tmp); fs.rmSync(tmp, { force: true });
  }
  try { return toRgb(decodePng(buf)) } catch (e) { fail(`${path.basename(file)} could not be read (${e.message})`) }
}

// ---------- measuring ----------
const isWhite = (p, i) => p[i] >= WHITE && p[i + 1] >= WHITE && p[i + 2] >= WHITE;
const median = a => { if (!a.length) return 255; const s = Float64Array.from(a).sort(); return s[s.length >> 1] };
const pct = s => s > 0 && s < 0.01 ? (s * 100).toFixed(1) + '%' : Math.round(s * 100) + '%';

// the border band: share not white, per edge, its typical colour (median of the off-white pixels), the border colour
function border({ w, h, rgb }) {
  const band = Math.max(1, Math.min(BAND, Math.floor(Math.min(w, h) / 4)));
  const edges = { top: [0, 0], bottom: [0, 0], left: [0, 0], right: [0, 0] }, off = [[], [], []], all = [[], [], []]; let n = 0, o = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const which = [y < band && 'top', y >= h - band && 'bottom', x < band && 'left', x >= w - band && 'right'].filter(Boolean);
    if (!which.length) continue;
    const i = (y * w + x) * 3, white = isWhite(rgb, i); n++;
    for (let k = 0; k < 3; k++) all[k].push(rgb[i + k]);
    if (!white) { o++; for (let k = 0; k < 3; k++) off[k].push(rgb[i + k]) }
    for (const e of which) { edges[e][0]++; if (!white) edges[e][1]++ }
  }
  const share = {}; for (const e in edges) share[e] = edges[e][0] ? edges[e][1] / edges[e][0] : 0;
  const worst = Object.keys(share).reduce((a, b) => share[b] > share[a] ? b : a, 'top');
  return { band, off: n ? o / n : 0, edges: share, worst, typical: o ? off.map(median) : null, colour: all.map(median) };
}

// the product: pixels clearly different from the border colour, in blobs on a coarse grid; specks dropped
function product({ w, h, rgb }, bg) {
  const s = Math.max(1, Math.ceil(Math.min(w, h) / 250)), gw = Math.ceil(w / s), gh = Math.ceil(h / s);
  const mask = new Uint8Array(w * h), cell = new Uint8Array(gw * gh);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 3, d = Math.max(Math.abs(rgb[i] - bg[0]), Math.abs(rgb[i + 1] - bg[1]), Math.abs(rgb[i + 2] - bg[2]));
    if (d > PRODUCT_DIFF) { mask[y * w + x] = 1; cell[((y / s) | 0) * gw + ((x / s) | 0)] = 1 }
  }
  const label = new Int32Array(gw * gh).fill(-1), sizes = []; // 8-neighbour blobs
  for (let c = 0; c < gw * gh; c++) {
    if (!cell[c] || label[c] >= 0) continue;
    const id = sizes.length, stack = [c]; label[c] = id; let n = 0;
    while (stack.length) {
      const k = stack.pop(), cx = k % gw, cy = (k / gw) | 0; n++;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
        const j = ny * gw + nx; if (cell[j] && label[j] < 0) { label[j] = id; stack.push(j) }
      }
    }
    sizes.push(n);
  }
  if (!sizes.length) return null;
  const big = Math.max(...sizes), keep = sizes.map(n => n >= Math.max(3, 0.02 * big));
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!mask[y * w + x]) continue; const l = label[((y / s) | 0) * gw + ((x / s) | 0)];
    if (l >= 0 && keep[l]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  }
  if (x1 < 0) return null;
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, touches = [x0 === 0 && 'left', y0 === 0 && 'top', x1 === w - 1 && 'right', y1 === h - 1 && 'bottom'].filter(Boolean);
  return { box: [x0, y0, bw, bh], share: Math.max(bw / w, bh / h), touches, blobs: sizes.length, specks: keep.filter(k => !k).length };
}

// share of the pixels outside the product box (padded 1 %) that are not white
function around({ w, h, rgb }, box) {
  const pad = Math.ceil(0.01 * Math.max(w, h)), [bx, by, bw, bh] = box || [0, 0, 0, 0]; let n = 0, o = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (box && x >= bx - pad && x < bx + bw + pad && y >= by - pad && y < by + bh + pad) continue;
    n++; if (!isWhite(rgb, (y * w + x) * 3)) o++;
  }
  return n ? o / n : 0;
}

export function analyse(img, market = 'generic') {
  const M = MARKETS[market]; if (!M) fail('--market must be amazon|etsy|shopify|generic');
  const { w, h } = img, faults = [], notes = [];
  const add = (check, text, r) => faults.push({ check, text: text + (r && !r.confirmed ? ' (unconfirmed rule)' : ''), confirmed: !r || r.confirmed });
  const out = { market, width: w, height: h, pass: true, faults, notes, background: null, fill: null, size: { width: w, height: h }, shape: null, rules: M };
  if (M.white.value) {
    const b = border(img), p = product(img, b.colour), ar = around(img, p && p.box);
    out.background = { borderOff: b.off, edges: b.edges, worstEdge: b.worst, typical: b.typical, borderColour: b.colour, band: b.band, aroundOff: ar };
    if (b.off > BORDER_MAX) {
      const t = b.typical, below = 255 - Math.min(...t);
      add('background', `background: ${pct(b.off)} of the border is not pure white (typical RGB ${t.map(Math.round).join(',')}, ${below} below white), worst at the ${b.worst} edge`, M.white);
    } else if (ar > AROUND_MAX) add('background', `background: ${pct(ar)} of the area around the product is not pure white (a shadow, a gradient or a second object?)`, M.white);
    if (img.clear) notes.push(`the border has ${img.clear} see-through pixels: checked as if on white; flatten it onto pure white before uploading`);
    out.fill = p ? { share: p.share, box: p.box, touches: p.touches, specksIgnored: p.specks } : { share: 0, box: null, touches: [] };
    if (!p) add('fill', 'fill: no product found (the picture is all background)', M.fill);
    else {
      if (M.fill && p.share < M.fill.value) add('fill', `fill: the product fills ${pct(p.share)} of the frame (its longer side); ${M.name} wants about ${pct(M.fill.value)}`, M.fill);
      for (const e of p.touches) add('edge', `edge: the product touches the ${e} edge, so it may be cut off; leave a thin white margin`, M.white);
    }
  } else notes.push(`${M.name} does not ask for a white background, so background and fill were not checked`);
  const long = Math.max(w, h), short = Math.min(w, h);
  if (M.minLong && long < M.minLong.value) add('size', `size: ${w}x${h} is under ${M.name}'s ${M.minLong.value} px on the longest side (needed for zoom)`, M.minLong);
  if (M.minShort && short < M.minShort.value) add('size', `size: ${w}x${h} is under ${M.name}'s ${M.minShort.value} px minimum for width and height`, M.minShort);
  if (M.maxSide && (long > M.maxSide.value || w * h > M.maxMp.value * 1e6)) add('size', `size: ${w}x${h} is over ${M.name}'s ${M.maxSide.value}x${M.maxSide.value} px / ${M.maxMp.value} megapixel limit`, M.maxSide);
  if (M.recommend && short < M.recommend.value) notes.push(`${M.name} recommends ${M.recommend.value} px or more (this is ${w}x${h})`);
  const square = Math.abs(w - h) / long <= SQUARE_TOL;
  out.shape = { square, ratio: +(w / h).toFixed(4) };
  if (M.shape && M.shape.value === 'square' && !square) add('shape', `shape: ${w}x${h} is not square; ${M.name} wants 1:1`, M.shape);
  if (M.shape && M.shape.value === 'square-or-landscape' && !square && h > w) add('shape', `shape: ${w}x${h} is portrait; ${M.name} wants the first photo landscape or square`, M.shape);
  out.pass = !faults.length;
  return out;
}

function report(r, file) {
  const name = path.basename(file), M = MARKETS[r.market];
  const lines = r.pass
    ? [`pass: ${name} meets ${M.name}'s main-image rules (${r.width}x${r.height}${r.fill ? `, product fills ${pct(r.fill.share)}` : ''}${r.background ? ', background pure white' : ''})`]
    : r.faults.map(f => f.text);
  return lines.concat(r.notes.map(n => 'note: ' + n)).join('\n');
}

// ---------- self-test ----------
function selfTest() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shopcheck test ')); let n = 0;
  const draw = (W, H, bg, box, specks = []) => {
    const rgb = new Uint8Array(W * H * 3).fill(bg);
    if (box) for (let y = box[1]; y < box[3]; y++) for (let x = box[0]; x < box[2]; x++) { const i = (y * W + x) * 3; rgb[i] = 200; rgb[i + 1] = 40; rgb[i + 2] = 40 }
    for (const [sx, sy] of specks) { const i = (sy * W + sx) * 3; rgb[i] = rgb[i + 1] = rgb[i + 2] = 0 }
    const f = path.join(dir, `p${n}.png`); fs.writeFileSync(f, encodePng(W, H, rgb, { channels: 3 })); return readPicture(f);
  };
  const ok = (what, c) => { n++; if (!c) fail(`shopcheck self-test failed: ${what}`) };
  try {
    const good = analyse(draw(1200, 1200, 255, [80, 80, 1120, 1120]), 'amazon');
    ok('a centred product on pure white passes', good.pass && Math.abs(good.fill.share - 1040 / 1200) < 0.01);
    const off = analyse(draw(1200, 1200, 238, [80, 80, 1120, 1120]), 'amazon');
    ok('an off-white background fails with its colour', !off.pass && off.faults[0].check === 'background' && /RGB 238,238,238, 17 below white/.test(off.faults[0].text));
    const tiny = analyse(draw(1200, 1200, 255, [560, 560, 640, 640]), 'amazon');
    ok('a tiny product fails fill', tiny.faults.some(f => f.check === 'fill' && /fills 7%/.test(f.text)));
    const cut = analyse(draw(1200, 1200, 255, [100, 100, 1200, 1100]), 'amazon');
    ok('a product cut by the right edge is reported', cut.faults.some(f => f.check === 'edge' && /right edge/.test(f.text)) && cut.background.worstEdge === 'right');
    const speck = analyse(draw(1200, 1200, 255, [300, 80, 900, 1120], [[50, 600], [1150, 30]]), 'amazon');
    ok('specks are ignored for the product box', speck.pass && speck.fill.box[0] === 300 && speck.fill.box[2] === 600);
    const etsy = analyse(draw(900, 700, 180, null), 'etsy');
    ok('Etsy: a grey landscape 900x700 passes', etsy.pass);
    ok('Etsy: a portrait under 635 px fails twice', analyse(draw(500, 700, 255, null), 'etsy').faults.length === 2);
    ok('Shopify: over 5000 px fails', analyse({ w: 6000, h: 10, rgb: new Uint8Array(6000 * 10 * 3).fill(255), clear: 0 }, 'shopify').faults.some(f => f.check === 'size'));
    ok('unconfirmed rules say so', off.faults[0].text.endsWith('(unconfirmed rule)'));
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
  return `shopcheck self-test: ok (${n} checks)`;
}

// ---------- command line ----------
function main(argv) {
  const cmd = argv[0];
  if (cmd === 'test') return { text: selfTest(), code: 0 };
  if (cmd === 'check') {
    const pos = [], f = {};
    for (let i = 1; i < argv.length; i++) { if (argv[i] === '--json') f.json = true; else if (argv[i] === '--market') f.market = argv[++i]; else if (argv[i].startsWith('--')) fail(`unknown flag ${argv[i]}`); else pos.push(argv[i]) }
    if (!pos[0]) fail('node scripts/shopcheck.mjs check <picture.png|jpg|webp> [--market amazon|etsy|shopify|generic] [--json]');
    const market = (f.market || 'generic').toLowerCase(); if (!MARKETS[market]) fail('--market must be amazon|etsy|shopify|generic');
    const r = analyse(readPicture(pos[0]), market); r.file = path.resolve(pos[0]);
    return { text: f.json ? JSON.stringify(r, null, 2) : report(r, pos[0]), code: r.pass ? 0 : 2 };
  }
  fail('node scripts/shopcheck.mjs check <picture> [--market amazon|etsy|shopify|generic] [--json] | test');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try { const { text, code } = main(process.argv.slice(2)); console.log(text); process.exitCode = code }
  catch (e) { if (e instanceof Refuse) { console.error(String(e.message).replace(/\.$/, '')); process.exit(e.exit) } throw e }
}
