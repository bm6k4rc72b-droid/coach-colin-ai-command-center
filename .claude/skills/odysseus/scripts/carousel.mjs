#!/usr/bin/env node
// Carousel and image posts from a finished video or a script, for image-first platforms. Free and local (ffmpeg).
// Ideas from article2media, open-carrusel, social-cards-engine, wrap-anything and others (grow finds), written fresh.
//   node scripts/carousel.mjs from-video <film.mp4> [--slides 6..10] [--for instagram|instagram-square|tiktok|xiaohongshu|linkedin]
//        [--hook "words on slide 1"] [--fit crop|pad] [--brand brand.json] [--out folder]   the strongest frames, platform size
//   node scripts/carousel.mjs from-script <script.txt|md> [--for ...] [--brand brand.json] [--out folder]   one text card per paragraph
//   node scripts/carousel.mjs long <film.mp4|slides folder> --out long.png [--slides 8]   one tall stitched image
//   node scripts/carousel.mjs recap data.csv --year 2026 [--for ...] [--out folder]   a year-in-review card set (title,views,published)
//   node scripts/carousel.mjs check <folder> [--for instagram]   sizes, slide count, text inside the safe margins
//   node scripts/carousel.mjs test
// Posting stays with the maker: nothing here posts. To schedule, hand the folder to upload.mjs queue.
import './oops.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { hasDrawtext } from './drawtext.mjs';

export const PLATFORMS = {
  instagram: { w: 1080, h: 1350, max: 20, safe: { x: 80, top: 90, bottom: 130 } },
  'instagram-square': { w: 1080, h: 1080, max: 20, safe: { x: 80, top: 80, bottom: 110 } },
  tiktok: { w: 1080, h: 1920, max: 35, safe: { x: 90, top: 180, bottom: 440, right: 190 } },
  xiaohongshu: { w: 1080, h: 1440, max: 18, safe: { x: 72, top: 100, bottom: 150 } },
  linkedin: { w: 1080, h: 1350, max: 20, safe: { x: 80, top: 80, bottom: 110 } },
};
const FONTS = ['C:/Windows/Fonts/arialbd.ttf', 'C:/Windows/Fonts/segoeuib.ttf', '/System/Library/Fonts/Supplemental/Arial Bold.ttf', '/Library/Fonts/Arial Bold.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/TTF/DejaVuSans-Bold.ttf'];
const CJK_FONTS = ['C:/Windows/Fonts/msyhbd.ttc', 'C:/Windows/Fonts/msyh.ttc', '/System/Library/Fonts/PingFang.ttc', '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'];
export const DEFAULT_BRAND = { font: null, colors: { background: '#111418', text: '#F4F1EA', accent: '#E8B04A' }, margins: 96, logo: null, handle: '', minFont: 44 };
export const LAYOUTS = ['cover', 'point', 'quote', 'number', 'end'];
const run = (c, a, o = {}) => spawnSync(c, a, { encoding: o.raw ? 'buffer' : 'utf8', maxBuffer: 1 << 28, windowsHide: true, timeout: 600000, cwd: o.cwd });
const has = c => run(process.platform === 'win32' ? 'where' : 'which', [c]).status === 0;
const hex = c => '0x' + String(c || '#000000').replace('#', '').slice(0, 6);
const pad2 = n => String(n).padStart(2, '0');
const clock = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(0).padStart(2, '0')}`;
const isCjk = ch => /[\u3000-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(ch);

export function loadBrand(file) {
  const b = file ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  return { ...DEFAULT_BRAND, ...b, colors: { ...DEFAULT_BRAND.colors, ...(b.colors || {}) } };
}
// rough width of a string in a bold sans at size 1
export function textWidth(s) {
  let w = 0; for (const ch of s) w += isCjk(ch) ? 1 : /[A-Z]/.test(ch) ? 0.68 : /[mwMW@%]/.test(ch) ? 0.85 : /[ilj.,'!:;|\s]/.test(ch) ? 0.3 : /[tfr]/.test(ch) ? 0.38 : 0.58;
  return w;
}
export function wrap(text, size, width) {
  const lines = [];
  for (const para of String(text).split('\n')) {
    const tokens = para.match(/[\u3000-\u9fff\uac00-\ud7af\uff00-\uffef]|[^\s\u3000-\u9fff\uac00-\ud7af\uff00-\uffef]+|\s+/g) || [''];
    let cur = '';
    for (const t of tokens) {
      const next = cur + t;
      if (textWidth(next.trim()) * size <= width || !cur.trim()) { cur = next; continue; }
      lines.push(cur.trim()); cur = /^\s+$/.test(t) ? '' : t;
    }
    lines.push(cur.trim());
  }
  return lines;
}
// largest size from max down to min where the text fits the box; null when even min does not fit
export function fitText(text, { w, h, max, min = 44, lineGap = 1.25 }) {
  for (let s = max; s >= min; s -= 2) {
    const lines = wrap(text, s, w);
    if (lines.every(l => textWidth(l) * s <= w) && lines.length * s * lineGap <= h) return { size: s, lines, lineH: Math.round(s * lineGap) };
  }
  return null;
}
// a script to slides: paragraphs (blank-line split, markdown marks dropped); first = cover, last = end, [quote]/[number] or a leading stat picks a layout
export function parseScript(txt) {
  const paras = txt.replace(/\r/g, '').split(/\n\s*\n/).map(p => p.split('\n').map(l => l.replace(/^\s*(#+|[-*]|\d+[.)])\s+/, '').trim()).filter(Boolean).join('\n')).filter(Boolean);
  return paras.map((p, i) => {
    let layout = i === 0 ? 'cover' : i === paras.length - 1 && paras.length > 1 ? 'end' : 'point', text = p;
    const tag = p.match(/^\[(cover|point|quote|number|end)\]\s*/i); if (tag) { layout = tag[1].toLowerCase(); text = p.slice(tag[0].length); }
    else if (layout === 'point' && /^["“'].+["”']/.test(p)) layout = 'quote';
    else if (layout === 'point' && /^[$€£]?\d[\d,.]*\s*(%|[kKmMbB]\b|x\b)?/.test(p) && p.split(/\s+/)[0].length <= 8) layout = 'number';
    return { layout, text };
  });
}
// where each layout puts its text; returns the text blocks (box, size range, colour, align) inside the safe area
export function layoutBoxes(slide, P, brand, n, total) {
  const m = Math.max(brand.margins || 0, P.safe.x), top = Math.max(brand.margins || 0, P.safe.top), bottom = Math.max(brand.margins || 0, P.safe.bottom);
  const W = P.w - m - Math.max(m, P.safe.right || 0), x = m, y0 = top, H = P.h - top - bottom, c = brand.colors, min = brand.minFont || 44;
  const tag = { box: { x, y: P.h - bottom - 60, w: W, h: 60 }, text: `${n}/${total}${brand.handle ? '   ' + brand.handle : ''}`, max: 34, min: 26, color: c.accent, align: 'left' };
  if (slide.layout === 'cover') return [{ box: { x, y: y0 + H * 0.2, w: W, h: H * 0.6 }, text: slide.text, max: 120, min, color: c.text, align: 'center', bar: true }, tag];
  if (slide.layout === 'quote') return [{ box: { x, y: y0, w: W, h: 160 }, text: '“', max: 160, min: 100, color: c.accent, align: 'left' },
    { box: { x, y: y0 + 180, w: W, h: H - 280 }, text: slide.text.replace(/^["“']|["”']$/g, ''), max: 76, min, color: c.text, align: 'left' }, tag];
  if (slide.layout === 'number') { const [num, ...rest] = slide.text.split(/\s+/);
    return [{ box: { x, y: y0 + H * 0.15, w: W, h: H * 0.35 }, text: num, max: 240, min: 90, color: c.accent, align: 'center' },
      { box: { x, y: y0 + H * 0.52, w: W, h: H * 0.38 }, text: rest.join(' ') || ' ', max: 68, min, color: c.text, align: 'center' }, tag]; }
  if (slide.layout === 'end') return [{ box: { x, y: y0 + H * 0.25, w: W, h: H * 0.45 }, text: slide.text, max: 92, min, color: c.text, align: 'center', bar: true },
    { box: { x, y: y0 + H * 0.74, w: W, h: 70 }, text: brand.handle || ' ', max: 48, min: 30, color: c.accent, align: 'center' }];
  return [{ box: { x, y: y0, w: W, h: 120 }, text: pad2(n), max: 96, min: 60, color: c.accent, align: 'left' },
    { box: { x, y: y0 + 150, w: W, h: H - 250 }, text: slide.text, max: 80, min, color: c.text, align: 'left' }, tag];
}
function pickFont(brand, texts) {
  const cjk = texts.some(t => [...t].some(isCjk));
  if (brand.font) { if (!fs.existsSync(brand.font)) throw new Error(`the brand font file is missing: ${path.basename(brand.font)}. Fix "font" in brand.json`); return brand.font; }
  const f = (cjk ? CJK_FONTS : []).concat(FONTS).find(p => fs.existsSync(p));
  if (!f) throw new Error('no font file found. Put a .ttf path in brand.json as "font"');
  return f;
}
// text without ffmpeg's drawtext (Homebrew's ffmpeg has no freetype): each line drawn with the brand font in a headless
// browser onto a transparent picture the size of the card, which ffmpeg lays over the background. Same lines, sizes and places.
// items: [{ text, x, w, align: 'left'|'center', y, size, color, box: { color, alpha, border } }]
function textLayer(out, file, W, H, items, fontFile) {
  const job = path.join(out, '.layer.json'); fs.writeFileSync(job, JSON.stringify({ file: path.join(out, file), W, H, items, font: path.resolve(out, fontFile) }));
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), 'layer', job], { encoding: 'utf8', timeout: 120000 });
  fs.rmSync(job, { force: true });
  if (r.status !== 0 || !fs.existsSync(path.join(out, file))) throw new Error(`this ffmpeg has no drawtext, and the text could not be drawn in a browser either: ${((r.stderr || r.stdout || '').trim().split('\n').pop() || 'no browser').slice(0, 200)}. Install Chrome or Edge, or an ffmpeg built with freetype`);
}
async function drawLayer(jobFile) {
  const J = JSON.parse(fs.readFileSync(jobFile, 'utf8')), { openPage } = await import('./browser.mjs');
  const page = await openPage('about:blank', J.W, J.H);
  try {
    const font = fs.readFileSync(J.font).toString('base64'), fmt = /\.otf$/i.test(J.font) ? 'opentype' : 'truetype';
    const png = await page.run(`(async () => {
      const J = ${JSON.stringify({ W: J.W, H: J.H, items: J.items })};
      const ff = new FontFace('card', 'url(data:font/${fmt};base64,${font})'); await ff.load(); document.fonts.add(ff);
      const c = document.createElement('canvas'); c.width = J.W; c.height = J.H; const g = c.getContext('2d'); g.textBaseline = 'top';
      for (const it of J.items) {
        g.font = it.size + 'px card'; const w = g.measureText(it.text).width, x = it.align === 'center' ? it.x + (it.w - w) / 2 : it.x;
        if (it.box) { g.fillStyle = it.box.color; g.globalAlpha = it.box.alpha; g.fillRect(x - it.box.border, it.y - it.box.border, w + 2 * it.box.border, it.size + 2 * it.box.border); g.globalAlpha = 1; }
        g.fillStyle = it.color; g.fillText(it.text, x, it.y);
      }
      return c.toDataURL('image/png').split(',')[1];
    })()`);
    fs.writeFileSync(J.file, Buffer.from(png, 'base64'));
  } finally { await page.close(); }
}

// draw one card with ffmpeg: background, accent bar, each line its own drawtext from a text file (no escaping), optional logo
function drawCard(out, file, blocks, P, brand, fontName) {
  const tmp = [], f = [], layer = [], dt = hasDrawtext();
  blocks.forEach((b, bi) => {
    const fit = fitText(b.text, { w: b.box.w, h: b.box.h, max: b.max, min: b.min });
    const total = fit.lines.length * fit.lineH, yTop = Math.round(b.box.y + (b.box.h - total) / 2);
    if (b.bar) f.push(`drawbox=x=${b.box.x}:y=${Math.max(0, yTop - 60)}:w=140:h=12:color=${hex(brand.colors.accent)}:t=fill`);
    fit.lines.forEach((l, li) => {
      if (!dt) { layer.push({ text: l || ' ', x: Math.round(b.box.x), w: Math.round(b.box.w), align: b.align === 'center' ? 'center' : 'left', y: yTop + li * fit.lineH, size: fit.size, color: '#' + hex(b.color).slice(2) }); return; }
      const tf = `.t_${bi}_${li}.txt`; fs.writeFileSync(path.join(out, tf), l || ' '); tmp.push(tf);
      const xs = b.align === 'center' ? `${b.box.x}+(${Math.round(b.box.w)}-text_w)/2` : String(Math.round(b.box.x));
      f.push(`drawtext=fontfile=${fontName}:textfile=${tf}:expansion=none:fontsize=${fit.size}:fontcolor=${hex(b.color)}:x=${xs}:y=${yTop + li * fit.lineH}`);
    });
  });
  const logo = brand.logo && fs.existsSync(brand.logo) ? brand.logo : null, lay = layer.length ? '.layer.png' : null;
  if (lay) { textLayer(out, lay, P.w, P.h, layer, fontName); tmp.push(lay); }
  const li = lay ? 2 : 1, chain = `[0]${f.join(',') || 'null'}${lay ? '[b0];[b0][1]overlay=0:0' : ''}[bg]` + (logo ? `;[${li}]scale=140:-1[lg];[bg][lg]overlay=W-w-${P.safe.x}:${P.safe.top}` : '');
  const r = run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=${hex(brand.colors.background)}:s=${P.w}x${P.h}`, ...(lay ? ['-i', lay] : []), ...(logo ? ['-i', path.resolve(logo)] : []),
    '-filter_complex', chain, ...(logo ? [] : ['-map', '[bg]']), '-frames:v', '1', file], { cwd: out });
  tmp.forEach(t => fs.rmSync(path.join(out, t), { force: true }));
  if (r.status !== 0) throw new Error(`ffmpeg could not draw ${file}: ${(r.stderr || '').split('\n')[0]}`);
}
function needFfmpeg() { if (!has('ffmpeg')) throw new Error('ffmpeg is not installed. Ask the maker before installing it (winget install Gyan.FFmpeg, brew install ffmpeg or apt install ffmpeg)'); }
const platformOf = k => { const P = PLATFORMS[k || 'instagram']; if (!P) throw new Error(`unknown platform "${k}". Use one of: ${Object.keys(PLATFORMS).join(', ')}`); return P; };

// cards from a list of {layout,text}: refuses before drawing when any slide's text is too long
export function planCards(slides, P, brand) {
  if (slides.length > P.max) throw new Error(`${slides.length} slides is more than this platform takes (${P.max}). Cut or merge paragraphs`);
  return slides.map((s, i) => {
    const blocks = layoutBoxes(s, P, brand, i + 1, slides.length);
    for (const b of blocks) if (!fitText(b.text, { w: b.box.w, h: b.box.h, max: b.max, min: b.min }))
      throw new Error(`slide ${i + 1} (${s.layout}) has too much text to stay readable: "${b.text.slice(0, 40)}...". Shorten it or split it into two paragraphs`);
    return { ...s, blocks };
  });
}
export function renderCards(slides, o) {
  needFfmpeg(); const P = platformOf(o.for), brand = loadBrand(o.brand), out = path.resolve(o.out); fs.mkdirSync(out, { recursive: true });
  const plan = planCards(slides, P, brand), font = pickFont(brand, slides.map(s => s.text)), fontName = '.font' + path.extname(font);
  fs.copyFileSync(font, path.join(out, fontName));
  try { plan.forEach((s, i) => { s.file = `slide${pad2(i + 1)}.png`; drawCard(out, s.file, s.blocks, P, brand, fontName); }); }
  finally { fs.rmSync(path.join(out, fontName), { force: true }); }
  writeManifest(out, o.for || 'instagram', P, plan.map(s => ({ file: s.file, layout: s.layout, caption: s.text.replace(/\n/g, ' '), boxes: s.blocks.map(b => b.box) })));
  return plan;
}
function writeManifest(out, name, P, slides) {
  fs.writeFileSync(path.join(out, 'slides.json'), JSON.stringify({ platform: name, w: P.w, h: P.h, safe: P.safe, slides }, null, 1));
  fs.writeFileSync(path.join(out, 'slides.md'), `# Carousel for ${name} (${P.w}x${P.h}, ${slides.length} slides)\n\n` +
    slides.map((s, i) => `${i + 1}. ${s.file}: ${s.caption}`).join('\n') +
    `\n\nPost caption: ${slides[0] ? slides[0].caption : ''} (save this post, more inside)\n\nPosting stays with you. To schedule it, hand this folder to upload.mjs queue.\n`);
}

// from-video: which seconds to use. One per equal stretch of the film, the strongest cut in it, else its middle
export function pickTimes(dur, cuts, n) {
  const seg = dur / n, out = [];
  for (let i = 0; i < n; i++) {
    const a = i * seg, b = a + seg, inside = cuts.filter(c => c.t >= a && c.t < b - 0.3).sort((x, y) => y.score - x.score);
    out.push(+(inside.length ? Math.min(inside[0].t + 0.3, b - 0.05) : a + seg / 2).toFixed(2));
  }
  return out;
}
// crop when the crop keeps at least 60% of the picture, else pad with the brand background
export const fitMode = (sw, sh, w, h) => { const keep = Math.min(sw / sh, w / h) / Math.max(sw / sh, w / h); return keep >= 0.6 ? 'crop' : 'pad'; };
function probe(file) {
  const r = run('ffmpeg', ['-hide_banner', '-i', file]), e = r.stderr || '';
  const d = e.match(/Duration: (\d+):(\d+):([\d.]+)/), s = e.match(/Video:.*?(\d{2,5})x(\d{2,5})/);
  if (!d || !s) throw new Error(`could not read the film ${path.basename(file)}. Is it a video file?`);
  return { dur: +d[1] * 3600 + +d[2] * 60 + +d[3], w: +s[1], h: +s[2] };
}
function scenes(file) {
  const e = run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-vf', "select='gt(scene,0.25)',metadata=print", '-an', '-f', 'null', '-']).stderr || '';
  return [...e.matchAll(/pts_time:([\d.]+)[\s\S]*?lavfi\.scene_score=([\d.]+)/g)].map(m => ({ t: +m[1], score: +m[2] }));
}
const sig = (file, t) => { const g = run('ffmpeg', ['-v', 'error', '-ss', String(t), '-i', file, '-frames:v', '1', '-vf', 'scale=8:8,format=rgb24', '-f', 'rawvideo', '-'], { raw: true }).stdout; return g && g.length === 192 ? [...g] : null; };
export const sigDiff = (a, b) => a && b ? a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length : Infinity;
function subsAt(file) {
  const base = file.replace(/\.[^.]+$/, ''), f = ['.srt', '.vtt'].map(e => base + e).find(fs.existsSync); if (!f) return () => '';
  const toS = s => { const p = s.replace(',', '.').split(':').map(Number); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]; };
  const cues = [...fs.readFileSync(f, 'utf8').replace(/\r/g, '').matchAll(/([\d:.,]+)\s+-->\s+([\d:.,]+)[^\n]*\n([\s\S]*?)(?:\n\n|$)/g)].map(m => ({ a: toS(m[1]), b: toS(m[2]), text: m[3].replace(/<[^>]+>/g, '').replace(/\n/g, ' ').trim() }));
  return t => (cues.find(c => t >= c.a && t <= c.b) || {}).text || '';
}
export function fromVideo(film, o) {
  needFfmpeg(); const P = platformOf(o.for), brand = loadBrand(o.brand), out = path.resolve(o.out); fs.mkdirSync(out, { recursive: true });
  const n = Math.max(2, Math.min(P.max, +o.slides || 8)), info = probe(film), cuts = scenes(film), sub = subsAt(film);
  let times = pickTimes(info.dur, cuts, n * 2), kept = [];
  for (const t of times) { const s = sig(film, t); if (!s) continue; const mean = s.reduce((a, b) => a + b, 0) / 192;
    if (mean < 14 && times.length > n) continue; if (kept.some(k => sigDiff(k.s, s) < 8)) continue; kept.push({ t, s }); }
  if (kept.length > n) { const pick = []; for (let i = 0; i < n; i++) pick.push(kept[Math.floor(i * kept.length / n)]); kept = pick; }
  const mode = o.fit || fitMode(info.w, info.h, P.w, P.h), bg = hex(brand.colors.background);
  const vf = mode === 'crop' ? `scale=${P.w}:${P.h}:force_original_aspect_ratio=increase,crop=${P.w}:${P.h}` : `scale=${P.w}:${P.h}:force_original_aspect_ratio=decrease,pad=${P.w}:${P.h}:(ow-iw)/2:(oh-ih)/2:color=${bg}`;
  const slides = kept.map((k, i) => {
    const file = `slide${pad2(i + 1)}.png`;
    const r = run('ffmpeg', ['-v', 'error', '-y', '-ss', String(k.t), '-i', path.resolve(film), '-frames:v', '1', '-vf', `${vf},setsar=1`, file], { cwd: out });
    if (r.status !== 0) throw new Error(`could not grab the frame at ${clock(k.t)}: ${(r.stderr || '').split('\n')[0]}`);
    return { file, layout: 'frame', caption: sub(k.t) || `(${clock(k.t)}) write one line for this slide`, boxes: [] };
  });
  if (o.hook && slides[0]) {
    const box = { x: P.safe.x, y: Math.round(P.h * 0.62), w: P.w - P.safe.x - Math.max(P.safe.x, P.safe.right || 0), h: Math.round(P.h * 0.2) };
    if (!fitText(o.hook, { ...box, max: 96, min: brand.minFont || 44 })) throw new Error('slide 1 hook is too long to stay readable. Use fewer words');
    const font = pickFont(brand, [o.hook]), fontName = '.font' + path.extname(font), fit = fitText(o.hook, { ...box, max: 96, min: brand.minFont || 44 });
    fs.copyFileSync(font, path.join(out, fontName)); const y = Math.round(box.y + (box.h - fit.lines.length * fit.lineH) / 2);
    const dt = hasDrawtext(); if (!dt) textLayer(out, '.hooklayer.png', P.w, P.h, fit.lines.map((l, li) => ({ text: l, x: 0, w: P.w, align: 'center', y: y + li * fit.lineH, size: fit.size, color: '#ffffff', box: { color: '#000000', alpha: 0.55, border: 18 } })), fontName);
    const f = !dt ? [] : fit.lines.map((l, li) => { fs.writeFileSync(path.join(out, `.h${li}.txt`), l); return `drawtext=fontfile=${fontName}:textfile=.h${li}.txt:expansion=none:fontsize=${fit.size}:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=18:x=(w-text_w)/2:y=${y + li * fit.lineH}`; });
    const r = dt ? run('ffmpeg', ['-v', 'error', '-y', '-i', slides[0].file, '-vf', f.join(','), '.hook.png'], { cwd: out }) : run('ffmpeg', ['-v', 'error', '-y', '-i', slides[0].file, '-i', '.hooklayer.png', '-filter_complex', '[0][1]overlay=0:0', '.hook.png'], { cwd: out });
    fs.rmSync(path.join(out, '.hooklayer.png'), { force: true });
    if (r.status !== 0) throw new Error(`ffmpeg could not draw the hook on ${slides[0].file}: ${(r.stderr || '').split('\n')[0]}`);
    fs.renameSync(path.join(out, '.hook.png'), path.join(out, slides[0].file));
    fit.lines.forEach((_, li) => fs.rmSync(path.join(out, `.h${li}.txt`), { force: true })); fs.rmSync(path.join(out, fontName), { force: true });
    slides[0].caption = o.hook; slides[0].boxes = [box];
  }
  writeManifest(out, o.for || 'instagram', P, slides);
  return { slides, mode, cuts: cuts.length, dur: info.dur };
}
export function longImage(src, o) {
  needFfmpeg(); const outFile = path.resolve(o.out || 'long.png');
  let dir = src, tmp = null;
  if (!fs.statSync(src).isDirectory()) { tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carousel-')); fromVideo(src, { ...o, out: tmp, hook: null, for: 'instagram-square' }); dir = tmp; }
  const imgs = fs.readdirSync(dir).filter(f => /\.(png|jpe?g)$/i.test(f)).sort().map(f => path.join(dir, f));
  if (!imgs.length) throw new Error('no pictures in that folder');
  const w = +o.width || 1080, ins = imgs.flatMap(f => ['-i', f]);
  const chain = imgs.map((_, i) => `[${i}]scale=${w}:-2,setsar=1[s${i}]`).join(';') + ';' + imgs.map((_, i) => `[s${i}]`).join('') + (imgs.length > 1 ? `vstack=inputs=${imgs.length}[v]` : 'null[v]');
  const r = run('ffmpeg', ['-v', 'error', '-y', ...ins, '-filter_complex', chain, '-map', '[v]', '-frames:v', '1', outFile]);
  if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
  if (r.status !== 0) throw new Error(`could not stitch the long image: ${(r.stderr || '').split('\n')[0]}`);
  return { file: outFile, count: imgs.length, size: imageSize(outFile) };
}

// recap: a CSV (title,views,published) to year-in-review numbers. Plain neutral cards, no streaming-service branding
export function parseCsv(txt) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < txt.length; i++) { const ch = txt[i];
    if (q) { if (ch === '"' && txt[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { row.push(cur); cur = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && txt[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; } else cur += ch; }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  const head = rows.shift().map(h => h.trim().toLowerCase());
  return rows.filter(r => r.some(c => c.trim())).map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])));
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const short = n => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M' : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'K' : String(n);
export function recapStats(rows, year) {
  const vids = rows.map(r => ({ title: r.title, views: +String(r.views || 0).replace(/[^\d.]/g, '') || 0, d: new Date(r.published) }))
    .filter(v => !isNaN(v.d) && v.d.getUTCFullYear() === +year);
  if (!vids.length) throw new Error(`no videos published in ${year} in that file. Check the year and the "published" column`);
  const byMonth = Array(12).fill(0); vids.forEach(v => { byMonth[v.d.getUTCMonth()] += v.views; });
  const best = byMonth.indexOf(Math.max(...byMonth));
  return { year: +year, count: vids.length, total: vids.reduce((s, v) => s + v.views, 0), top: [...vids].sort((a, b) => b.views - a.views).slice(0, 5), bestMonth: MONTHS[best], bestMonthViews: byMonth[best] };
}
export const recapSlides = s => [
  { layout: 'cover', text: `${s.year} in review` }, { layout: 'number', text: `${short(s.total)} views across the year` },
  { layout: 'number', text: `${s.count} videos posted` },
  { layout: 'point', text: 'Top videos\n' + s.top.slice(0, 3).map((v, i) => `${i + 1}. ${v.title.length > 38 ? v.title.slice(0, 36) + '…' : v.title} (${short(v.views)})`).join('\n') },
  { layout: 'number', text: `${short(s.bestMonthViews)} views in ${s.bestMonth}, the best month` }, { layout: 'end', text: `Thank you for watching. On to ${s.year + 1}` }];

// check: picture sizes from the file header, the count, and the text boxes from slides.json against the safe margins
export function imageSize(file) {
  const b = fs.readFileSync(file);
  if (b.slice(1, 4).toString() === 'PNG') return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b[0] === 0xff && b[1] === 0xd8) for (let i = 2; i < b.length - 9;) { if (b[i] !== 0xff) { i++; continue; } const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) }; i += 2 + b.readUInt16BE(i + 2); }
  return null;
}
export function checkSlides(items, P, manifest) {
  const problems = [];
  if (items.length > P.max) problems.push(`${items.length} slides, the platform takes ${P.max} at most`);
  if (items.length < 2) problems.push('a carousel needs at least 2 slides');
  for (const it of items) if (!it.size || it.size.w !== P.w || it.size.h !== P.h) problems.push(`${it.file} is ${it.size ? it.size.w + 'x' + it.size.h : 'not a picture'}, needs ${P.w}x${P.h}`);
  for (const s of (manifest && manifest.slides) || []) for (const b of s.boxes || []) {
    if (b.x < P.safe.x - 1 || b.y < P.safe.top - 1 || b.x + b.w > P.w - Math.max(P.safe.x, P.safe.right || 0) + 1 || b.y + b.h > P.h - P.safe.bottom + 1) problems.push(`${s.file}: text runs outside the safe margins`);
  }
  return problems;
}
export function check(dir, name) {
  const P = platformOf(name), files = fs.readdirSync(dir).filter(f => /\.(png|jpe?g)$/i.test(f)).sort();
  const mf = path.join(dir, 'slides.json'), manifest = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf, 'utf8')) : null;
  return { problems: checkSlides(files.map(f => ({ file: f, size: imageSize(path.join(dir, f)) })), P, manifest), count: files.length, margins: !!manifest };
}

function selfTest() {
  const fail = m => { console.log(`FAIL carousel: ${m}`); process.exit(1); }, ok = (c, m) => { if (!c) fail(m); };
  const brand = loadBrand(), P = PLATFORMS.instagram;
  const sl = parseScript('# Stop scrolling: this changes everything\n\n73% of people never notice\n\n"Look closer," she said.\n\nThe fix takes two minutes.\n\nFollow for part two');
  ok(sl.map(s => s.layout).join() === 'cover,number,quote,point,end', 'script layouts ' + sl.map(s => s.layout));
  ok(fitText('Short hook', { w: 900, h: 600, max: 120 }).size === 120, 'short text keeps the big size');
  ok(fitText('word '.repeat(400), { w: 900, h: 600, max: 80, min: 44 }) === null, 'too-long text should not fit');
  let msg = ''; try { planCards([{ layout: 'cover', text: 'Hi' }, { layout: 'point', text: 'long words here '.repeat(120) }, { layout: 'end', text: 'Bye' }], P, brand); } catch (e) { msg = e.message; }
  ok(/slide 2/.test(msg), 'refusal names slide 2: ' + msg);
  msg = ''; try { planCards(Array(21).fill({ layout: 'point', text: 'x' }), P, brand); } catch (e) { msg = e.message; } ok(/20/.test(msg), 'more than 20 slides refused');
  ok(wrap('一二三四五六七八九十', 100, 350).length >= 3, 'CJK text wraps');
  const t = pickTimes(10, [{ t: 1, score: 0.4 }, { t: 1.5, score: 0.9 }, { t: 7, score: 0.5 }], 4);
  ok(t.length === 4 && t[0] === 1.8 && t[1] === 3.75 && t[2] === 7.3, 'pickTimes ' + t);
  ok(fitMode(1920, 1080, 1080, 1350) === 'pad' && fitMode(1080, 1920, 1080, 1350) === 'crop', 'fitMode');
  const rows = parseCsv('title,views,published\n"Ep 1, the start",1200,2026-01-05\nEp 2,50000,2026-03-02\nEp 3,30000,2026-03-20\nOld,999999,2025-12-01\n');
  const st = recapStats(rows, 2026);
  ok(st.count === 3 && st.total === 81200 && st.bestMonth === 'March' && st.bestMonthViews === 80000 && st.top[0].title === 'Ep 2' && rows[0].title === 'Ep 1, the start', 'recap numbers ' + JSON.stringify(st));
  ok(short(81200) === '81K' && short(1500) === '1.5K', 'short numbers');
  ok(checkSlides([{ file: 'a.png', size: { w: 1080, h: 1080 } }], P, null).length === 2, 'check finds wrong size and too few');
  ok(checkSlides([{ file: 'a.png', size: { w: 1080, h: 1350 } }, { file: 'b.png', size: { w: 1080, h: 1350 } }], P, { slides: [{ file: 'a.png', boxes: [{ x: 10, y: 100, w: 100, h: 100 }] }] }).length === 1, 'check finds text outside margins');
  for (const s of sl) for (const b of layoutBoxes(s, PLATFORMS.tiktok, brand, 1, 5)) ok(checkSlides([], { ...PLATFORMS.tiktok, max: 99 }, { slides: [{ file: 'x', boxes: [b.box] }] }).filter(p => /margins/.test(p)).length === 0, `${s.layout} box inside tiktok margins`);
  if (!has('ffmpeg')) { console.log('carousel self-test: ok (pure functions only; ffmpeg not found)'); return; }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carousel-test-')), film = path.join(dir, 'clip.mp4');
  try {
    const r = run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=red:s=320x180:d=1.5', '-f', 'lavfi', '-i', 'testsrc2=s=320x180:d=1.5', '-f', 'lavfi', '-i', 'color=c=blue:s=320x180:d=1.5',
      '-filter_complex', '[0][1][2]concat=n=3:v=1:a=0,format=yuv420p', film]);
    ok(r.status === 0, 'could not make the test clip');
    const v = fromVideo(film, { out: path.join(dir, 'v'), slides: 3, for: 'instagram', hook: 'Three colours' });
    const cv = check(path.join(dir, 'v'), 'instagram');
    ok(v.slides.length >= 2 && v.slides.length <= 3 && cv.problems.length === 0, 'from-video slides: ' + cv.problems.join('; '));
    fs.writeFileSync(path.join(dir, 's.txt'), 'Hook line here\n\n42% fewer steps\n\nFollow for more');
    renderCards(parseScript(fs.readFileSync(path.join(dir, 's.txt'), 'utf8')), { out: path.join(dir, 's'), for: 'tiktok' });
    const cs = check(path.join(dir, 's'), 'tiktok'); ok(cs.count === 3 && cs.problems.length === 0, 'from-script cards: ' + cs.problems.join('; '));
    const L = longImage(path.join(dir, 's'), { out: path.join(dir, 'long.png') }); ok(L.size.w === 1080 && L.size.h === 1920 * 3 * 1080 / 1080, 'long image size ' + JSON.stringify(L.size));
    renderCards(recapSlides(st), { out: path.join(dir, 'r'), for: 'xiaohongshu' }); ok(check(path.join(dir, 'r'), 'xiaohongshu').problems.length === 0, 'recap cards');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  console.log('carousel self-test: ok');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), cmd = a.shift(); if (cmd === 'test') { selfTest(); process.exit(0); }
if (cmd === 'layer') { await drawLayer(a[0]); process.exit(0); }
  const opt = k => { const i = a.indexOf(k); return i < 0 ? null : a.splice(i, 2)[1]; };
  const o = { for: opt('--for') || 'instagram', brand: opt('--brand'), out: opt('--out'), slides: opt('--slides'), hook: opt('--hook'), fit: opt('--fit'), year: opt('--year'), width: opt('--width') };
  const src = a[0], usage = () => { console.log('node scripts/carousel.mjs from-video <film> | from-script <script> | long <film|folder> --out long.png | recap data.csv --year 2026 | check <folder> [--for instagram]'); process.exit(1); };
  if (!src) usage();
  if (cmd === 'check') { const c = check(src, o.for); console.log(c.problems.length ? `${c.count} slides, ${c.problems.length} problem(s):\n- ` + c.problems.join('\n- ') : `${c.count} slides, all ${PLATFORMS[o.for].w}x${PLATFORMS[o.for].h}, count fine${c.margins ? ', text inside the safe margins' : ' (no slides.json, so text margins not checked)'}.`); process.exit(c.problems.length ? 1 : 0); }
  if (cmd === 'long') { const L = longImage(src, o); console.log(`Long image: ${L.file} (${L.count} pictures, ${L.size.w}x${L.size.h}).`); process.exit(0); }
  o.out = o.out || path.join(path.dirname(path.resolve(src)), `carousel-${o.for}`);
  if (cmd === 'from-video') { const v = fromVideo(src, o); console.log(`${v.slides.length} slides (${v.mode}, ${v.cuts} cuts found in ${v.dur.toFixed(1)} s) in ${o.out}. Captions in slides.md. Posting stays with you.`); }
  else if (cmd === 'from-script') { const p = renderCards(parseScript(fs.readFileSync(src, 'utf8')), o); console.log(`${p.length} cards (${p.map(s => s.layout).join(', ')}) in ${o.out}. Posting stays with you.`); }
  else if (cmd === 'recap') { if (!o.year) { console.log('Say which year: --year 2026'); process.exit(1); } const s = recapStats(parseCsv(fs.readFileSync(src, 'utf8')), o.year);
    renderCards(recapSlides(s), o); console.log(`${s.year}: ${s.count} videos, ${s.total} views, best month ${s.bestMonth} (${s.bestMonthViews}). Top: ${s.top[0].title}. Cards in ${o.out}.`); }
  else usage();
}
