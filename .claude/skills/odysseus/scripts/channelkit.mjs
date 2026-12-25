#!/usr/bin/env node
// A new channel's branding kit, free and local: name ideas, a brand mark drawn in code, the maker's own logo (traced to SVG
// when potrace is installed), and one mark fanned out to every platform's avatar, banner and icon size, then checked.
// Ideas from generalizingai/shadowcast (MIT) and MohamedAbdallah-14/prompt-to-asset (MIT), written fresh. No AI, no key.
//   node scripts/channelkit.mjs names "<topic>" [--words "tiny,why,deep"] [--count 12]   name ideas and handle forms
//   node scripts/channelkit.mjs mark --name "Tiny Orbit" [--initials TO] [--shape circle|squircle|hexagon|shield]
//        [--brand <folder with .agents/brand.md>] [--colors "#base,#ink,#accent"] [--out mark.svg]   a monogram mark as SVG
//   node scripts/channelkit.mjs logo <logo.svg|logo.png> --out <folder> [--threshold 128] [--colors ...]   the maker's own logo
//   node scripts/channelkit.mjs fanout <mark.svg|logo.svg|logo.png> --name "Tiny Orbit" [--tagline "Space, small"]
//        [--brand <folder>] [--colors ...] [--only youtube,x] --out <folder>   every platform size + contact sheet + kit.md
//   node scripts/channelkit.mjs check <kit folder>   pixel sizes, avatars inside the circle, banner text inside the safe area
//   node scripts/channelkit.mjs test
// Nothing here posts, uploads, signs in or checks a handle online: the maker checks name availability on each site.
// The upload calendar already exists: node scripts/upload.mjs queue (guides/stats.md, "upload queue").
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { textWidth, imageSize } from './carousel.mjs';

class Use extends Error {}
const run = (c, a, o = {}) => spawnSync(c, a, { encoding: o.raw ? 'buffer' : 'utf8', maxBuffer: 1 << 28, windowsHide: true, timeout: o.timeout || 120000 });
const has = c => run(process.platform === 'win32' ? 'where' : 'which', [c]).status === 0;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const r1 = n => Math.round(n * 10) / 10;

// every size: id (file name), w, h, kind (avatar = round crop, icon = square, banner = name inside the safe area), upload spot
export const SIZES = [
  { id: 'youtube-avatar', w: 800, h: 800, kind: 'avatar', where: 'YouTube Studio > Customisation > Branding > Picture' },
  { id: 'youtube-banner', w: 2560, h: 1440, kind: 'banner', safe: { x: 507, y: 508, w: 1546, h: 423 }, where: 'YouTube Studio > Customisation > Branding > Banner image' },
  { id: 'youtube-watermark', w: 150, h: 150, kind: 'icon', where: 'YouTube Studio > Customisation > Branding > Video watermark' },
  { id: 'tiktok-avatar', w: 200, h: 200, kind: 'avatar', where: 'TikTok app > Profile > Edit profile > Change photo' },
  { id: 'instagram-avatar', w: 320, h: 320, kind: 'avatar', where: 'Instagram > Edit profile > Edit picture' },
  { id: 'x-avatar', w: 400, h: 400, kind: 'avatar', where: 'X > Profile > Edit profile > profile photo' },
  { id: 'x-header', w: 1500, h: 500, kind: 'banner', safe: { x: 360, y: 90, w: 1080, h: 300 }, where: 'X > Profile > Edit profile > header photo' },
  { id: 'facebook-profile', w: 720, h: 720, kind: 'avatar', where: 'Facebook Page > profile picture > Update' },
  { id: 'facebook-cover', w: 1640, h: 624, kind: 'banner', safe: { x: 222, y: 122, w: 1196, h: 380 }, where: 'Facebook Page > Edit cover photo > Upload' },
  { id: 'twitch-avatar', w: 256, h: 256, kind: 'avatar', where: 'Twitch > Settings > Profile > Profile Picture' },
  { id: 'twitch-banner', w: 1200, h: 480, kind: 'banner', safe: { x: 100, y: 90, w: 1000, h: 300 }, where: 'Twitch > Settings > Profile > Profile Banner' },
  { id: 'linkedin-avatar', w: 400, h: 400, kind: 'avatar', where: 'LinkedIn > profile or page > logo / photo' },
  { id: 'linkedin-banner', w: 1584, h: 396, kind: 'banner', safe: { x: 440, y: 60, w: 1060, h: 276 }, where: 'LinkedIn > profile or page > background / cover image' },
  { id: 'favicon-32', w: 32, h: 32, kind: 'icon', where: 'Website: <link rel="icon" sizes="32x32">' },
  { id: 'favicon-48', w: 48, h: 48, kind: 'icon', where: 'Website: <link rel="icon" sizes="48x48">' },
];
const STRIPE = 0.025; // the accent stripe along a banner's bottom edge (decoration, outside the safe area on purpose)

// ---------- names ----------
// big brands a new channel name should not lean on (trademark trouble, search confusion); a starting list, not a legal check
export const BIG_BRANDS = ['youtube', 'google', 'disney', 'netflix', 'nike', 'apple', 'marvel', 'pixar', 'amazon', 'tesla', 'cocacola', 'pepsi', 'nintendo', 'sony',
  'playstation', 'xbox', 'adidas', 'spotify', 'tiktok', 'instagram', 'facebook', 'meta', 'microsoft', 'lego', 'pokemon', 'starbucks', 'mcdonalds', 'samsung',
  'redbull', 'nasa', 'bbc', 'cnn', 'hbo', 'vice', 'vox', 'ted', 'mrbeast', 'kurzgesagt', 'vsauce', 'veritasium', 'nationalgeographic', 'natgeo', 'discovery',
  'twitch', 'roblox', 'minecraft', 'fortnite', 'barbie', 'hasbro', 'mattel', 'ikea', 'gucci', 'chanel', 'rolex', 'ferrari', 'porsche', 'openai', 'chatgpt', 'wikipedia'];
const STOP = new Set('a an the and or of for to in on at with about my our your how why what is are be by from it this that videos video channel'.split(' '));
const SUFFIX = ['Lab', 'Files', 'Club', 'Works', 'Daily', 'Notes', 'Tales', 'Room', 'Shed', 'Hour', 'Desk', 'Map', 'Way', 'Box'];
const PREFIX = ['The', 'Tiny', 'Deep', 'Odd', 'Plain', 'Little', 'Pocket', 'Quiet', 'Bright'];
const cap = w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
export const syllables = w => (String(w).toLowerCase().replace(/e\b/g, '').match(/[aeiouy]+/g) || ['x']).length;
export function clash(name) {
  const flat = String(name).toLowerCase().replace(/[^a-z]/g, '');
  return BIG_BRANDS.filter(b => b.length >= 4 ? flat.includes(b) : new RegExp(`(^|[^a-z])${b}([^a-z]|$)`).test(String(name).toLowerCase()));
}
export function handles(name) {
  const flat = String(name).toLowerCase().replace(/[^a-z ]/g, '').trim(), j = flat.replace(/\s+/g, '');
  return { plain: '@' + j, dotted: '@' + flat.replace(/\s+/g, '.'), underscore: '@' + flat.replace(/\s+/g, '_'), the: j.startsWith('the') ? '@' + j + 'tv' : '@the' + j };
}
export function sayable(name) {
  const flat = String(name).toLowerCase().replace(/[^a-z]/g, '');
  return flat.length >= 4 && flat.length <= 16 && !/\d/.test(name) && !/[bcdfghjklmnpqrstvwxz]{4,}/.test(flat) && String(name).split(/\s+/).reduce((s, w) => s + syllables(w), 0) <= 5;
}
export function names(topic, words = [], count = 12) {
  const plain = t => String(t).normalize('NFD').replace(/\p{M}/gu, ''); // café -> cafe, über -> uber
  const seeds = [...new Set([...plain(topic).split(/[^A-Za-z]+/), ...words.flatMap(w => plain(w).split(/[^A-Za-z]+/))]
    .map(w => w.toLowerCase()).filter(w => w.length >= 3 && !STOP.has(w)))];
  if (!seeds.length) throw new Use('Give a topic with at least one word in Latin letters: node scripts/channelkit.mjs names "space facts" --words "tiny,orbit". For a name in another script, write it yourself and draw it with mark --name "..." --initials AB.');
  const out = new Map(), add = (n, why) => { n = n.replace(/\s+/g, ' ').trim(); if (sayable(n) && !out.has(n.toLowerCase())) out.set(n.toLowerCase(), { name: n, why }); };
  for (const s of seeds) {
    for (const x of SUFFIX) add(`${cap(s)} ${x}`, 'topic word + a short ending');
    if (!PREFIX.some(p => p.toLowerCase() === s)) for (const p of PREFIX) add(`${p} ${cap(s)}`, 'a small word + the topic');
  }
  for (const a of seeds) for (const b of seeds) if (a !== b) add(`${cap(a)} ${cap(b)}`, 'two of your words');
  const score = c => { const f = c.name.replace(/\s/g, ''), w = c.name.split(' ');
    return Math.abs(f.length - 9) + syllables(c.name) * 0.8 - (w.length > 1 && w[0][0].toLowerCase() === w[1][0].toLowerCase() ? 3 : 0) + (c.why.startsWith('two') ? -1 : 0); };
  return [...out.values()].sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name)).slice(0, count)
    .map(c => ({ ...c, handles: handles(c.name), clash: clash(c.name) }));
}

// ---------- brand colours and type ----------
export const DEFAULT_COLORS = { base: '#111418', ink: '#F4F1EA', accent: '#E8B04A' };
export function parseBrandMd(text) {
  const pick = k => (String(text).match(new RegExp(`^\\s*-\\s*${k}\\s+(#[0-9a-fA-F]{3,8})`, 'im')) || [])[1];
  const font = (String(text).match(/^\s*-\s*Headings:\s*([^,(\n]+)/im) || [])[1];
  return { colors: { base: pick('Base'), ink: pick('Ink'), accent: pick('Accent') }, font: font ? font.trim() : null };
}
export function colorsFrom(o = {}, dir = process.cwd()) {
  let c = { ...DEFAULT_COLORS }, font = null, from = 'the default dark pack';
  const f = path.join(o.brand && o.brand !== true ? o.brand : dir, '.agents', 'brand.md');
  if (fs.existsSync(f)) { const b = parseBrandMd(fs.readFileSync(f, 'utf8')); for (const k in b.colors) if (b.colors[k]) c[k] = b.colors[k]; font = b.font; from = f; }
  else if (o.brand && o.brand !== true) throw new Use(`No brand file at ${f}. Draft one with node scripts/brand.mjs draft <folder> --business "...", or pass --colors "#base,#ink,#accent".`);
  if (o.colors && o.colors !== true) {
    const p = String(o.colors).split(',').map(s => s.trim());
    if (!p.every(x => /^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(x)) || p.length < 2) throw new Use('--colors takes 2 or 3 hex colours, base first: --colors "#111418,#F4F1EA,#E8B04A"');
    c = { base: p[0], ink: p[1], accent: p[2] || p[1] }; from = '--colors';
  }
  return { colors: c, font, from };
}
const rgb = h => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(x => x + x).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
const lum = h => { const [r, g, b] = rgb(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// ---------- the mark ----------
export function initials(name) {
  const w = String(name).split(/[^A-Za-z]+/).filter(x => x && !STOP.has(x.toLowerCase()));
  const all = w.length ? w : String(name).split(/[^A-Za-z]+/).filter(Boolean);
  if (!all.length) throw new Use('The name needs at least one letter for the initials (or pass --initials AB).');
  return (all.length === 1 ? all[0][0] : all[0][0] + all[1][0]).toUpperCase();
}
// shapes in a 1000 box; fit = how far the shape reaches from the centre, as a share of the box width
export const SHAPES = {
  circle: { el: '<circle cx="500" cy="500" r="470"/>', fit: 0.47, cy: 500 },
  squircle: { el: '<rect x="90" y="90" width="820" height="820" rx="230"/>', fit: 0.49, cy: 500 },
  hexagon: { el: `<polygon points="${[0, 1, 2, 3, 4, 5].map(k => { const a = (-90 + 60 * k) * Math.PI / 180; return `${r1(500 + 470 * Math.cos(a))},${r1(500 + 470 * Math.sin(a))}`; }).join(' ')}"/>`, fit: 0.47, cy: 500 },
  shield: { el: '<path d="M500 40 L900 160 V480 C900 720 720 880 500 960 C280 880 100 720 100 480 V160 Z"/>', fit: 0.53, cy: 470 },
};
export function markSvg({ name, initials: ini, shape = 'circle', colors = DEFAULT_COLORS, font }) {
  const S = SHAPES[shape]; if (!S) throw new Use(`--shape is one of ${Object.keys(SHAPES).join(', ')}`);
  const letters = String(ini || initials(name)).replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase();
  if (!letters) throw new Use('--initials needs one or two letters');
  const fill = colors.accent, letter = contrast(colors.base, fill) >= contrast(colors.ink, fill) ? colors.base : colors.ink;
  const size = letters.length === 1 ? 560 : 430, ff = esc([font, 'Arial', 'Helvetica', 'sans-serif'].filter(Boolean).map(f => /\s/.test(f) ? `'${f}'` : f).join(', '));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000" data-fit="${S.fit}">
  <title>${esc(name || letters)} mark</title>
  <g fill="${fill}">${S.el}</g>
  <g fill="none" stroke="${letter}" stroke-width="14" opacity="0.55" transform="translate(500 ${S.cy}) scale(0.86) translate(-500 -${S.cy})">${S.el}</g>
  <text x="500" y="${S.cy}" text-anchor="middle" dominant-baseline="central" font-family="${ff}" font-weight="700" font-size="${size}" letter-spacing="-10" fill="${letter}">${esc(letters)}</text>
</svg>
`;
}

// ---------- art (a mark, an SVG logo or a PNG logo), placed inside another SVG ----------
export function readArt(file) {
  const ext = path.extname(file).toLowerCase();
  if (ext === '.png') { const s = imageSize(file); if (!s) throw new Use(`${file} is not a PNG picture.`);
    return { kind: 'png', w: s.w, h: s.h, fit: Math.hypot(s.w, s.h) / 2 / s.w, data: fs.readFileSync(file).toString('base64'), file }; }
  if (ext !== '.svg') throw new Use('The mark or logo must be an .svg or a .png file.');
  return { ...parseSvg(fs.readFileSync(file, 'utf8')), file };
}
export function parseSvg(text) {
  const m = String(text).match(/<svg\b[^>]*>/i); if (!m) throw new Use('That file has no <svg> element.');
  const tag = m[0], attr = k => (tag.match(new RegExp(`\\s${k}="([^"]*)"`, 'i')) || [])[1];
  let vb = attr('viewBox'); const num = v => parseFloat(String(v || '').replace(/pt|px/, ''));
  if (!vb) { const w = num(attr('width')), h = num(attr('height')); if (!(w > 0 && h > 0)) throw new Use('The SVG has no viewBox and no width/height: open it in an editor and save it with a size.'); vb = `0 0 ${w} ${h}`; }
  const [, , w, h] = vb.trim().split(/[\s,]+/).map(Number), fit = parseFloat(attr('data-fit'));
  const inner = String(text).slice(String(text).indexOf(tag) + tag.length, String(text).lastIndexOf('</svg>'));
  // potrace writes a transform on its group and a pt-sized root: keeping the inner part and the viewBox keeps its look
  return { kind: 'svg', vb, w, h, fit: fit > 0 ? fit : Math.hypot(w, h) / 2 / w, inner, preserve: attr('preserveAspectRatio') };
}
function place(art, x, y, w, h) {
  if (art.kind === 'png') return `<image x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" preserveAspectRatio="xMidYMid meet" href="data:image/png;base64,${art.data}"/>`;
  return `<svg x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" viewBox="${art.vb}" preserveAspectRatio="xMidYMid meet">${art.inner}</svg>`;
}

// ---------- layouts: where the art and the name go in each size ----------
export function layout(size, art, { name = '', tagline = '' } = {}) {
  const { w: W, h: H } = size, a = art.w / art.h;
  if (size.kind === 'avatar') {
    const R = Math.min(W, H) / 2; let aw = 0.9 * R / art.fit, ah = aw / a;
    if (ah > 0.96 * H) { ah = 0.96 * H; aw = ah * a; } if (aw > 0.96 * W) { aw = 0.96 * W; ah = aw / a; }
    return { circle: { cx: W / 2, cy: H / 2, r: R }, art: { x: (W - aw) / 2, y: (H - ah) / 2, w: aw, h: ah }, reach: art.fit * aw };
  }
  if (size.kind === 'icon') { let aw = 0.92 * W, ah = aw / a; if (ah > 0.92 * H) { ah = 0.92 * H; aw = ah * a; } return { art: { x: (W - aw) / 2, y: (H - ah) / 2, w: aw, h: ah } }; }
  const s = size.safe, pad = 0.1 * s.h, inner = { x: s.x + pad, y: s.y + pad, w: s.w - 2 * pad, h: s.h - 2 * pad };
  let ah = inner.h, aw = ah * a; if (aw > inner.w * 0.4) { aw = inner.w * 0.4; ah = aw / a; }
  const gap = 0.12 * inner.h, room = inner.w - aw - gap, k = 1.08;
  if (!String(name).trim()) throw new Use('Banners carry the channel name: pass --name "Your Channel".');
  let fs1 = Math.min(inner.h * (tagline ? 0.42 : 0.5), room / (textWidth(name) * k));
  let fs2 = tagline ? Math.min(fs1 * 0.42, room / (textWidth(tagline) * k)) : 0;
  if (fs1 < inner.h * 0.16) throw new Use(`The name "${name}" is too long for the ${size.id} safe area: shorten it (or drop the tagline).`);
  const tw = Math.max(textWidth(name) * fs1, textWidth(tagline) * fs2) * k, th = fs1 * 1.2 + (tagline ? fs2 * 1.5 : 0);
  const gx = inner.x + (inner.w - (aw + gap + tw)) / 2, cy = inner.y + inner.h / 2;
  return { safe: s, art: { x: gx, y: cy - ah / 2, w: aw, h: ah }, text: { x: gx + aw + gap, y: cy - th / 2, w: tw, h: th }, fs1, fs2,
    stripe: { x: 0, y: H - Math.round(H * STRIPE), w: W, h: Math.round(H * STRIPE) } };
}
export function sizeSvg(size, art, L, { colors, font, name, tagline, scale = 1 }) {
  const { w: W, h: H } = size, ff = esc([font, 'Arial', 'Helvetica', 'sans-serif'].filter(Boolean).map(f => /\s/.test(f) ? `'${f}'` : f).join(', '));
  let body = `<rect width="${W}" height="${H}" fill="${colors.base}"/>` + place(art, L.art.x, L.art.y, L.art.w, L.art.h);
  if (size.kind === 'banner') {
    const t = L.text, y1 = t.y + L.fs1 * 0.92;
    body += `<rect x="${L.stripe.x}" y="${L.stripe.y}" width="${L.stripe.w}" height="${L.stripe.h}" fill="${colors.accent}"/>`;
    body += `<text x="${r1(t.x)}" y="${r1(y1)}" font-family="${ff}" font-weight="700" font-size="${r1(L.fs1)}" fill="${colors.ink}">${esc(name)}</text>`;
    if (tagline) body += `<text x="${r1(t.x)}" y="${r1(y1 + L.fs2 * 1.5)}" font-family="${ff}" font-weight="400" font-size="${r1(L.fs2)}" fill="${colors.accent}">${esc(tagline)}</text>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W * scale}" height="${H * scale}" viewBox="0 0 ${W} ${H}">${body}</svg>\n`;
}

// ---------- geometry check (from kit.json) and pixel check (from the PNG) ----------
export function checkGeometry(entry) {
  const p = [], L = entry.layout, e = 0.5; if (!L) return p;
  if (entry.kind === 'avatar') {
    const c = L.circle, a = L.art, d = Math.hypot(a.x + a.w / 2 - c.cx, a.y + a.h / 2 - c.cy);
    if (d + L.reach > c.r + e) p.push(`${entry.file}: the mark reaches past the round crop (${r1(d + L.reach)} px from the centre, the circle is ${r1(c.r)})`);
  }
  if (entry.kind === 'banner') for (const [k, b] of [['name', L.text], ['mark', L.art]]) {
    const s = L.safe; if (b.x < s.x - e || b.y < s.y - e || b.x + b.w > s.x + s.w + e || b.y + b.h > s.y + s.h + e) p.push(`${entry.file}: the ${k} runs outside the ${s.w}x${s.h} safe area`);
  }
  return p;
}
export function pixels(file) {
  const r = run('ffmpeg', ['-v', 'error', '-i', file, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { raw: true });
  if (r.status !== 0) throw new Use(`ffmpeg could not read ${file}.`); return r.stdout;
}
// count pixels that differ from the background where nothing but background may be: outside the circle, or outside the safe area
export function strayPixels(buf, W, H, { circle, safe, skip } = {}, tol = 40) {
  const bg = [buf[0], buf[1], buf[2]]; let stray = 0, looked = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (circle && Math.hypot(x + 0.5 - circle.cx, y + 0.5 - circle.cy) <= circle.r * 0.985) continue;
    if (safe && x >= safe.x && x < safe.x + safe.w && y >= safe.y && y < safe.y + safe.h) continue;
    if (skip && x >= skip.x && x < skip.x + skip.w && y >= skip.y && y < skip.y + skip.h) continue;
    const i = (y * W + x) * 3; looked++;
    if (Math.abs(buf[i] - bg[0]) > tol || Math.abs(buf[i + 1] - bg[1]) > tol || Math.abs(buf[i + 2] - bg[2]) > tol) stray++;
  }
  return { stray, looked };
}
export function check(dir) {
  const kf = path.join(dir, 'kit.json'), kit = fs.existsSync(kf) ? JSON.parse(fs.readFileSync(kf, 'utf8')) : null, problems = [], ok = [];
  const entries = kit ? kit.files : SIZES.filter(s => fs.existsSync(path.join(dir, s.id + '.png'))).map(s => ({ ...s, file: s.id + '.png' }));
  if (!entries.length) throw new Use(`No kit in ${dir}: make one with node scripts/channelkit.mjs fanout <mark.svg> --name "..." --out ${dir}`);
  const pix = has('ffmpeg');
  for (const e of entries) {
    const f = path.join(dir, e.file); if (!fs.existsSync(f)) { problems.push(`${e.file} is missing`); continue; }
    const s = imageSize(f); if (!s || s.w !== e.w || s.h !== e.h) { problems.push(`${e.file} is ${s ? s.w + 'x' + s.h : 'not a picture'}, needs ${e.w}x${e.h}`); continue; }
    problems.push(...checkGeometry(e));
    if (pix && e.kind !== 'icon') {
      const area = e.kind === 'avatar' ? { circle: { cx: e.w / 2, cy: e.h / 2, r: Math.min(e.w, e.h) / 2 } } : e.layout ? { safe: e.layout.safe, skip: e.layout.stripe } : null;
      if (area) { const { stray, looked } = strayPixels(pixels(f), e.w, e.h, area);
        if (stray > Math.max(2, looked * 0.001)) problems.push(`${e.file}: ${stray} pixels of mark or text sit ${e.kind === 'avatar' ? 'outside the round crop' : 'outside the safe area'}`); }
    }
    ok.push(`${e.file} ${e.w}x${e.h}`);
  }
  return { problems, ok, kit: !!kit, pixels: pix };
}

// ---------- rendering: SVG to PNG with a headless Edge or Chrome (ffmpeg builds rarely read SVG) ----------
const BROWSERS = () => [process.env.ODYSSEUS_BROWSER, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  'google-chrome', 'chromium', 'chromium-browser', 'microsoft-edge'].filter(Boolean);
export function findBrowser() { for (const b of BROWSERS()) { if (path.isAbsolute(b) || /[\\/]/.test(b) ? fs.existsSync(b) : has(b)) return b; } return null; }
let FF = true;
function renderer() {
  FF = has('ffmpeg');
  const b = findBrowser(); if (!b) throw new Use('No Edge or Chrome found to draw the SVGs as PNG. Install one, or set ODYSSEUS_BROWSER to its path. The SVGs are written either way.');
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'channelkit-browser-'));
  const shot = (svgFile, png, w, h) => { try { fs.unlinkSync(png); } catch {}
    run(b, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--default-background-color=00000000', '--no-first-run',
      `--user-data-dir=${prof}`, `--screenshot=${path.resolve(png)}`, `--window-size=${w},${h}`, pathToFileURL(path.resolve(svgFile)).href], { timeout: 90000 });
    return fs.existsSync(png); };
  return { shot, done: () => { try { fs.rmSync(prof, { recursive: true, force: true }); } catch {} } };
}

// ---------- logo: the maker's own file ----------
export function logo(file, o = {}) {
  if (!fs.existsSync(file)) throw new Use(`No file at ${file}.`);
  const out = o.out && o.out !== true ? o.out : path.dirname(path.resolve(file)); fs.mkdirSync(out, { recursive: true });
  const ext = path.extname(file).toLowerCase();
  if (ext === '.svg') { parseSvg(fs.readFileSync(file, 'utf8')); const dest = path.join(out, 'logo.svg'); if (path.resolve(file) !== path.resolve(dest)) fs.copyFileSync(file, dest); return { file: dest, traced: false, note: 'SVG kept as it is (already a vector).' }; }
  if (ext !== '.png') throw new Use('The logo must be an .svg or a .png file.');
  const s = imageSize(file), keep = path.join(out, 'logo.png'); if (!s) throw new Use(`${file} is not a PNG picture.`);
  if (path.resolve(file) !== path.resolve(keep)) fs.copyFileSync(file, keep);
  if (!has('potrace')) return { file: keep, traced: false, note: 'potrace is not installed, so the PNG is kept and used as it is (fine for every size here if it is at least 800 px). To trace it to SVG, install potrace (free, GPL; this script only calls it): Windows: scoop install potrace, or the zip from potrace.sourceforge.net on PATH; Mac: brew install potrace; Linux: sudo apt install potrace. Then run logo again.' };
  if (!has('ffmpeg')) throw new Use('Tracing needs ffmpeg to make the black-and-white bitmap. Run node scripts/doctor.mjs for how to install it.');
  const T = Math.max(1, Math.min(254, parseInt(o.threshold, 10) || 128)), pbm = path.join(out, 'logo-trace.pbm'), svg = path.join(out, 'logo.svg');
  const ink = colorsFrom(o, o.brand && o.brand !== true ? o.brand : process.cwd()).colors.ink;
  // flatten any see-through parts onto white, then dark pixels become the shape potrace traces
  const f = run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-f', 'lavfi', '-i', `color=c=white:s=${s.w}x${s.h}`, '-filter_complex',
    `[0]format=rgba[f];[1][f]overlay=shortest=1,format=gray,lut=c0='if(lt(val,${T}),0,255)'`, '-frames:v', '1', '-pix_fmt', 'monob', pbm]);
  if (f.status !== 0 || !fs.existsSync(pbm)) throw new Use('ffmpeg could not make the bitmap to trace: ' + String(f.stderr).split('\n')[0]);
  // potrace is GPL: it is only called here as a separate program, none of its code is copied
  const p = run('potrace', [pbm, '-s', '-o', svg, '-C', ink, '--flat']); try { fs.unlinkSync(pbm); } catch {}
  if (p.status !== 0 || !fs.existsSync(svg)) throw new Use('potrace could not trace it: ' + String(p.stderr).split('\n')[0] + ' The PNG is kept and works as the logo.');
  return { file: svg, traced: true, note: `Traced with potrace at threshold ${T} in ${ink}; the PNG is kept beside it. A logo with gradients or photos traces badly: then use logo.png.` };
}

// ---------- fanout ----------
export function fanout(src, o = {}) {
  if (!src || !fs.existsSync(src)) throw new Use(`No mark or logo at ${src}. Make one: node scripts/channelkit.mjs mark --name "..." --out mark.svg`);
  if (!o.out || o.out === true) throw new Use('Say where the kit goes: --out <folder>');
  const name = o.name && o.name !== true ? String(o.name) : '', tagline = o.tagline && o.tagline !== true ? String(o.tagline) : '';
  const art = readArt(src), { colors, font, from } = colorsFrom(o, o.brand && o.brand !== true ? o.brand : process.cwd());
  const only = o.only && o.only !== true ? String(o.only).split(',').map(s => s.trim().toLowerCase()) : null;
  const sizes = SIZES.filter(s => !only || only.some(p => s.id.startsWith(p)));
  if (!sizes.length) throw new Use(`--only matched nothing. Platforms: ${[...new Set(SIZES.map(s => s.id.split('-')[0]))].join(', ')}`);
  const out = o.out, svgDir = path.join(out, 'svg'); fs.mkdirSync(svgDir, { recursive: true });
  const plans = sizes.map(s => ({ s, L: layout(s, art, { name, tagline }) })); // every layout first: a name too long stops before anything is drawn
  const R = renderer(), files = [];
  try {
    for (const { s, L } of plans) {
      const png = path.join(out, s.id + '.png'), svg = path.join(svgDir, s.id + '.svg');
      fs.writeFileSync(svg, sizeSvg(s, art, L, { colors, font, name, tagline }));
      const k = Math.max(s.w, s.h) < 300 && FF ? Math.ceil(512 / Math.min(s.w, s.h)) : 1; // tiny sizes: draw big, then shrink cleanly (ffmpeg); without it, drawn at size
      if (k === 1) { if (!R.shot(svg, png, s.w, s.h)) throw new Use(`The browser could not draw ${s.id}.`); }
      else { const big = path.join(svgDir, s.id + '@big.svg'), bigPng = path.join(svgDir, s.id + '@big.png');
        fs.writeFileSync(big, sizeSvg(s, art, L, { colors, font, name, tagline, scale: k }));
        if (!R.shot(big, bigPng, s.w * k, s.h * k)) throw new Use(`The browser could not draw ${s.id}.`);
        const f = run('ffmpeg', ['-v', 'error', '-y', '-i', bigPng, '-vf', `scale=${s.w}:${s.h}:flags=lanczos`, png]);
        fs.rmSync(big, { force: true }); fs.rmSync(bigPng, { force: true }); if (f.status !== 0) throw new Use(`ffmpeg could not shrink ${s.id}: ${String(f.stderr).split('\n')[0]}`); }
      files.push({ file: s.id + '.png', id: s.id, w: s.w, h: s.h, kind: s.kind, where: s.where, layout: L });
    }
    const kit = { name, tagline, art: path.basename(src), colors, font, colorsFrom: from === '--colors' || from.startsWith('the default') ? from : 'brand.md', made: new Date().toISOString().slice(0, 10), files };
    fs.writeFileSync(path.join(out, 'kit.json'), JSON.stringify(kit, null, 1));
    fs.writeFileSync(path.join(out, 'kit.md'), kitMd(kit));
    const sheet = contactSheet(out, files, colors, name), sheetSvgFile = path.join(svgDir, 'contact-sheet.svg');
    fs.writeFileSync(sheetSvgFile, sheet.svg); if (!R.shot(sheetSvgFile, path.join(out, 'contact-sheet.png'), sheet.w, sheet.h)) throw new Use('The browser could not draw the contact sheet.');
  } finally { R.done(); }
  return { out, files, sheet: path.join(out, 'contact-sheet.png') };
}
function kitMd(kit) {
  const rows = kit.files.map(f => `| ${f.file} | ${f.w}x${f.h} | ${f.kind === 'avatar' ? 'round crop' : f.kind === 'banner' ? 'name inside the safe area' : 'square'} | ${f.where} |`).join('\n');
  return `# Channel kit: ${kit.name || kit.art}

Made ${kit.made} by channelkit.mjs from ${kit.art}. Colours: base ${kit.colors.base}, ink ${kit.colors.ink}, accent ${kit.colors.accent} (from ${kit.colorsFrom})${kit.font ? `, type ${kit.font}` : ''}.
Contact sheet: contact-sheet.png (dashed lines show each round crop and each banner safe area). The SVG of every size is in svg/.

| File | Size | Fit | Where it goes |
|---|---|---|---|
${rows}

- Avatars keep the mark inside the circle every platform crops to; the name is only on banners.
- YouTube shows only the middle 1546x423 of the banner on phones: the name sits inside it. Other banners keep clear of where the profile photo overlaps.
- Check before uploading: node scripts/channelkit.mjs check <this folder>
- Name and handle availability: check them yourself on each site. Nothing here signs in, posts or uploads.
- Upload calendar for the first videos: node scripts/upload.mjs queue add <video> --at <time> --platform <name>
`;
}
function contactSheet(dir, files, colors, name) {
  const cols = 4, cw = 440, ch = 330, iw = 400, ih = 250, head = 90, W = cols * cw + 40, H = head + Math.ceil(files.length / cols) * ch + 20;
  let body = `<rect width="${W}" height="${H}" fill="#24272c"/><text x="40" y="58" font-family="Arial, sans-serif" font-weight="700" font-size="34" fill="#f2f2f2">${esc(name || 'Channel kit')} - ${files.length} files</text>`;
  files.forEach((f, i) => {
    const x0 = 20 + (i % cols) * cw + 20, y0 = head + Math.floor(i / cols) * ch, k = Math.min(iw / f.w, ih / f.h, f.w <= 64 ? 3 : 1), w = f.w * k, h = f.h * k, x = x0 + (iw - w) / 2, y = y0 + (ih - h) / 2;
    const data = fs.readFileSync(path.join(dir, f.file)).toString('base64');
    body += `<rect x="${x0}" y="${y0}" width="${iw}" height="${ih}" fill="#1a1c20"/><image x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" href="data:image/png;base64,${data}" style="image-rendering:${f.w <= 64 ? 'pixelated' : 'auto'}"/>`;
    if (f.kind === 'avatar') body += `<circle cx="${r1(x + w / 2)}" cy="${r1(y + h / 2)}" r="${r1(Math.min(w, h) / 2)}" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-dasharray="6 5" opacity="0.8"/>`;
    if (f.kind === 'banner') { const s = f.layout.safe; body += `<rect x="${r1(x + s.x * k)}" y="${r1(y + s.y * k)}" width="${r1(s.w * k)}" height="${r1(s.h * k)}" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-dasharray="6 5" opacity="0.8"/>`; }
    body += `<text x="${x0}" y="${y0 + ih + 30}" font-family="Arial, sans-serif" font-weight="700" font-size="20" fill="#f2f2f2">${esc(f.id)}</text>`;
    body += `<text x="${x0}" y="${y0 + ih + 56}" font-family="Arial, sans-serif" font-size="17" fill="#a9adb4">${f.w}x${f.h} - ${f.kind === 'avatar' ? 'round crop' : f.kind === 'banner' ? 'safe area dashed' : 'square'}</text>`;
  });
  return { w: W, h: H, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>\n` };
}

// ---------- self-test: no network, no browser ----------
function selfTest() {
  const fail = m => { console.log(`FAIL channelkit: ${m}`); process.exit(1); }, ok = (c, m) => { if (!c) fail(m); };
  const N = names('space facts for curious kids', ['tiny', 'orbit']);
  ok(N.length >= 8 && N.every(n => !/\d/.test(n.name) && /^@[a-z]+$/.test(n.handles.plain) && /^@[a-z_]+$/.test(n.handles.underscore)), 'names and handles: ' + N.map(n => n.name));
  ok(N.every(n => sayable(n.name)), 'every name sayable');
  ok(clash('Disney Daily').includes('disney') && clash('Tiny Orbit').length === 0 && clash('Ted Talks Lab').includes('ted') && clash('Tedious Lab').length === 0, 'brand clash list');
  ok(!sayable('Strngth Lab') && !sayable('Lab 42') && sayable('Tiny Orbit'), 'sayable');
  let msg = ''; try { names('the of a'); } catch (e) { msg = e.message; } ok(/Latin letters/.test(msg), 'empty topic refused');
  ok(names('café über facts').some(n => /Cafe/.test(n.name)), 'accented words stay whole');
  ok(initials('The Tiny Orbit') === 'TO' && initials('orbit') === 'O', 'initials');
  const b = parseBrandMd('# Brand: X\n## Colours\n- Base #FAF7F2: backgrounds\n- Ink #1F1A17: text\n- Accent #C2410C: one thing\n## Type (free fonts)\n- Headings: Fraunces (Google Fonts)\n');
  ok(b.colors.base === '#FAF7F2' && b.colors.ink === '#1F1A17' && b.colors.accent === '#C2410C' && b.font === 'Fraunces', 'brand.md parse ' + JSON.stringify(b));
  ok(colorsFrom({ colors: '#000000,#ffffff,#ff0000' }).colors.accent === '#ff0000', '--colors');
  msg = ''; try { colorsFrom({ colors: 'red' }); } catch (e) { msg = e.message; } ok(/hex/.test(msg), 'bad colours refused');
  for (const shape of Object.keys(SHAPES)) {
    const svg = markSvg({ name: 'Tiny Orbit', shape, colors: DEFAULT_COLORS }), art = parseSvg(svg);
    ok(art.w === 1000 && art.fit === SHAPES[shape].fit && /TO<\/text>/.test(svg), 'mark ' + shape);
    for (const s of SIZES) { const L = layout(s, art, { name: 'The Tiny Orbit Files', tagline: 'Space, explained small' });
      const p = checkGeometry({ file: s.id, kind: s.kind, layout: L }); ok(p.length === 0, `${shape} ${s.id}: ${p.join('; ')}`); }
  }
  const wide = { kind: 'png', w: 1200, h: 400, fit: Math.hypot(1200, 400) / 2 / 1200 };
  for (const s of SIZES) ok(checkGeometry({ file: s.id, kind: s.kind, layout: layout(s, wide, { name: 'Orbit' }) }).length === 0, 'wide logo ' + s.id);
  ok(markSvg({ name: 'x', colors: { base: '#ffffff', ink: '#111111', accent: '#ffee00' } }).includes('fill="#111111">X'), 'letters pick the colour that reads on the accent');
  msg = ''; try { layout(SIZES[1], parseSvg(markSvg({ name: 'A' })), { name: 'An extremely long channel name that will never fit anywhere at all on a banner' }); } catch (e) { msg = e.message; } ok(/too long/.test(msg), 'long name refused');
  const bad = { file: 'b', kind: 'banner', layout: { safe: { x: 100, y: 100, w: 500, h: 200 }, art: { x: 120, y: 120, w: 50, h: 50 }, text: { x: 90, y: 120, w: 300, h: 60 } } };
  ok(checkGeometry(bad).length === 1, 'banner text outside safe area caught');
  ok(checkGeometry({ file: 'a', kind: 'avatar', layout: { circle: { cx: 100, cy: 100, r: 100 }, art: { x: 0, y: 0, w: 200, h: 200 }, reach: 141 } }).length === 1, 'avatar reaching past the circle caught');
  const W = 40, H = 40, buf = Buffer.alloc(W * H * 3, 20); ok(strayPixels(buf, W, H, { circle: { cx: 20, cy: 20, r: 20 } }).stray === 0, 'clean avatar pixels');
  buf[0 * 3 + 1 * W * 3 + 0] = 250; buf[(1 * W + 1) * 3] = 250; ok(strayPixels(buf, W, H, { circle: { cx: 20, cy: 20, r: 20 } }).stray === 2, 'stray corner pixels caught');
  ok(SIZES.length === 15 && SIZES.every(s => s.kind !== 'banner' || (s.safe.x >= 0 && s.safe.y >= 0 && s.safe.x + s.safe.w <= s.w && s.safe.y + s.safe.h <= s.h)), 'size table');
  const yb = SIZES.find(s => s.id === 'youtube-banner'); ok(yb.safe.w === 1546 && yb.safe.h === 423 && Math.abs(yb.safe.x * 2 + yb.safe.w - yb.w) <= 1 && Math.abs(yb.safe.y * 2 + yb.safe.h - yb.h) <= 1, 'YouTube safe area centred');
  console.log('channelkit self-test: ok');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), o = {}, pos = [];
  for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) o[a[i].slice(2)] = a[i + 1] === undefined || a[i + 1].startsWith('--') ? true : a[++i]; else pos.push(a[i]);
  const usage = () => { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter(l => /^\/\/ {2,}/.test(l)).map(l => l.slice(3)).join('\n')); process.exit(1); };
  try {
    const cmd = pos[0];
    if (cmd === 'test') { selfTest(); process.exit(0); }
    if (cmd === 'names') {
      if (!pos[1]) usage(); const N = names(pos[1], o.words && o.words !== true ? String(o.words).split(',') : [], parseInt(o.count, 10) || 12);
      for (const n of N) console.log(`${n.name.padEnd(20)} ${n.handles.plain}  ${n.handles.underscore}  ${n.handles.the}${n.clash.length ? `   CLASH: close to ${n.clash.join(', ')}, pick another` : ''}`);
      console.log('\nHandles: YouTube and Instagram take dots or underscores, X takes underscores only, TikTok dots or underscores. No digits on purpose.\nAvailability is not checked here: search each name on every platform (and a trademark search) yourself before you settle.');
    } else if (cmd === 'mark') {
      if (!o.name || o.name === true) throw new Use('Say the channel name: --name "Tiny Orbit"');
      const { colors, font, from } = colorsFrom(o, o.brand && o.brand !== true ? o.brand : process.cwd()), out = o.out && o.out !== true ? o.out : 'mark.svg';
      fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
      fs.writeFileSync(out, markSvg({ name: o.name, initials: o.initials !== true ? o.initials : null, shape: o.shape && o.shape !== true ? o.shape : 'circle', colors, font }));
      console.log(`Wrote ${path.resolve(out)} (${o.shape || 'circle'}, colours from ${from}). Next: node scripts/channelkit.mjs fanout ${out} --name "${o.name}" --out kit`);
    } else if (cmd === 'logo') { if (!pos[1]) usage(); const r = logo(pos[1], o); console.log(`${r.file}\n${r.note}`); }
    else if (cmd === 'fanout') {
      const r = fanout(pos[1], o), c = check(r.out);
      console.log(`${r.files.length} files in ${r.out}: ${r.files.map(f => f.id).join(', ')}.\nContact sheet: ${r.sheet}\nkit.md lists each file, its size and where it goes.`);
      console.log(c.problems.length ? `Check found ${c.problems.length} problem(s):\n- ${c.problems.join('\n- ')}` : 'Check: every size right, avatars inside the circle, banner text inside the safe area' + (c.pixels ? '.' : ' (ffmpeg not found: the pixels were not checked, and the small sizes were drawn at size; install ffmpeg for both).'));
      console.log('Nothing was posted or uploaded. Upload calendar: node scripts/upload.mjs queue'); process.exit(c.problems.length ? 1 : 0);
    } else if (cmd === 'check') {
      if (!pos[1]) usage(); const c = check(pos[1]);
      console.log(c.problems.length ? `${c.ok.length} files, ${c.problems.length} problem(s):\n- ${c.problems.join('\n- ')}`
        : `${c.ok.length} files, every size right${c.kit ? ', avatars inside the circle, banner text inside the safe area' : ' (no kit.json, so only sizes and round crops were checked)'}${c.pixels ? '' : ' (ffmpeg not found: pixels not checked)'}.`);
      process.exit(c.problems.length ? 1 : 0);
    } else usage();
  } catch (e) { if (e instanceof Use) { console.error(e.message); process.exit(1); } throw e; }
}
