#!/usr/bin/env node
// The maker's own footage library: every clip watched once by code, its usable seconds and facts kept in a sidecar beside it,
// then searched by words or by a picture, matched to the lines of a script, or checked before footage someone else filmed
// is used as evidence. Our own code, no dependencies; ffmpeg and ffprobe read the clips.
//   node scripts/footage.mjs log <folder> [--fps 1] [--force]
//        every video in the folder and below (mp4 mov mkv webm m4v): the file's facts (length, size, frame rate, creation
//        time, camera and encoder tags, GPS when present), a contact sheet in <folder>/.footage/sheets/, a few small colour
//        signatures for --like, and a score for every second (--fps scored moments a second, default 1): sharpness
//        (Laplacian variance of a small grey frame), shake (the best whole-frame shift between neighbouring frames and how
//        jerkily it changes, so a steady pan is not shake), move (what is left after that shift: subject motion, a cut,
//        smear) and exposure (share of crushed blacks and clipped whites; a white-background graphic counts as clipped). Writes <clip>.footage.json beside each clip with the usable ranges, the best range,
//        the words of a <clip>.transcript.json or .srt beside it, and empty describe and tags. A clip whose quick hash
//        (first and last 4 MB plus the size) matches its sidecar is skipped ("cached"): footage is never watched twice.
//        --force watches it again (describe and tags are kept).
//   node scripts/footage.mjs describe <folder>
//        for every sidecar with an empty describe: a contact sheet in <folder>/.footage/sheets/ and one line saying which
//        sidecar to fill (describe, tags) after looking at which sheet. Nothing is guessed: a person or an agent looks once.
//   node scripts/footage.mjs search "<words>" <folder> [--top 8]
//        ranks the clips by the words against describe, tags, transcript words and the file name (lower case, simple
//        stemming, no synonyms); prints the file, its best range and the words that matched.
//   node scripts/footage.mjs search --like <picture.png|jpg> <folder> [--top 8]
//        ranks the clips by how much their sampled frames look like the picture (8x8 mean colours in Lab plus a difference
//        hash). Neither search is a learned model; a free local CLIP-style model can plug in later.
//   node scripts/footage.mjs pick <script.txt> <folder> [--out picks.json] [--edl cut.edl] [--edl-fps 24]
//        one clip range per narration line (blank lines and [stage notes] skipped): the clip whose words match the line
//        best, then the best usable window of the line's speaking length (words / 2.5 a second, at least 2 s) inside it.
//        A clip is not used twice while another one matches. Writes picks.json [{ line, file, from, to, why }] (default:
//        beside the script) and, with --edl, a CMX 3600 EDL like scripts/handoff.mjs writes.
//   node scripts/footage.mjs vlog <folder> [--seconds 45] [--each 3] [--out picks.json] [--edl cut.edl] [--edl-fps 24]
//        a vlog from raw clips with no script or voice: the steadiest, sharpest --each seconds of every clip, in the order
//        they were shot (creation time, then name); when they do not all fit in --seconds, the weakest clips are left out.
//        Clips with no usable seconds are left out and named. Writes picks.json in the same shape as pick, and --edl.
//        Idea from znyupup/ai-video-editing-skill (MIT), our own code.
//   node scripts/footage.mjs frames <clip> [--n 3] [--gap 2] [--out folder]
//        the sharpest steady frames of one clip saved as JPGs (at least --gap seconds apart), for a thumbnail or a cover:
//        the same scores as log, read from the clip itself. Idea from thumbnail best-frame pickers, our own code.
//   node scripts/footage.mjs verify <clip or picture>
//        a checklist for footage someone else filmed: the file's own facts (creation time, device, encoder, GPS, re-encodes
//        hinted by the encoder tag), frames saved to <name>.verify/ for a reverse image search (Google Lens, Bing Visual
//        Search, Yandex Images; nothing is opened) and the questions to answer by hand. It decides nothing (exit 0).
//   node scripts/footage.mjs test        self-check (no ffmpeg needed)
// ffmpeg and ffprobe come from PATH, or ODYSSEUS_FFMPEG and ODYSSEUS_FFPROBE. search and pick read sidecars only.
//
// Built from: ideas only, in our own words; the code is our own. grayhatdevelopers/vidxp (MIT) for finding footage by a
// description; hahadu4520/vlog-cut (no licence stated: ideas only) for a vlogger's clip library cut to a script;
// FireRedTeam/FireRed-OpenStoryline (Apache-2.0) for search feeding a rough cut; UditAkhourii/cdaf (MIT) for a cached,
// hash-checked description kept beside each clip; 6v17/VideoSeek (AGPL-3.0: ideas only) for searching by words or by a
// screenshot; dtsola/xiaoyaosearch (no licence stated: ideas only) for a local media search; Fagan1024/smart-video-editor
// (MIT) for scoring the usable seconds of a clip; jamditis/claude-skills-journalism (MIT) for checking viral footage.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { decodePng } from './terrain.mjs';

const FF = process.env.ODYSSEUS_FFMPEG || 'ffmpeg', FP = process.env.ODYSSEUS_FFPROBE || 'ffprobe';
const VIDEO = /\.(mp4|mov|mkv|webm|m4v)$/i, PICTURE = /\.(png|jpe?g|webp|bmp|gif|tiff?)$/i;
const GW = 160;            // grey frames are this wide for the scores
const PER = 4;             // frames read per scored moment (shake compares neighbours)
// shake: how much the whole-frame shift jumps between neighbouring frame pairs (pixels at 160 wide; a steady pan is 0);
// move: what is left after the best shift (subject motion, cuts, motion blur); 40 of 255 is a cut or a frame smeared through
const SHAKE_MAX = 2.5, MOVE_MAX = 40, EXPO_MAX = 0.4, SHARP_FLOOR = 8, SHARP_REL = 0.3;
const SITES = [['Google Lens', 'https://lens.google.com'], ['Bing Visual Search', 'https://www.bing.com/visualsearch'], ['Yandex Images', 'https://yandex.com/images']];
const NOT_LEARNED = 'simple matching, not a learned search model; a free local CLIP-style model can plug in later';
class Stop extends Error { constructor(m, code = 1) { super(m); this.code = code } }

// ---------- the scores (pure) ----------
// Laplacian variance of a grey frame: high when edges are crisp, low when blurred
export function sharpness(g, w, h) {
  let s = 0, s2 = 0, n = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const p = y * w + x, v = 4 * g[p] - g[p - 1] - g[p + 1] - g[p - w] - g[p + w]; s += v; s2 += v * v; n++ }
  return n ? s2 / n - (s / n) ** 2 : 0;
}
// the best whole-frame shift from a to b (searched on every second pixel) and the mean absolute difference left after it
export function shake(a, b, w, h, max = Math.max(4, Math.round(w * 0.08))) {
  const m = Math.min(max, Math.floor(w / 4), Math.floor(h / 4));
  const diff = (dx, dy, step) => { let s = 0, n = 0; for (let y = m; y < h - m; y += step) for (let x = m; x < w - m; x += step) { s += Math.abs(a[y * w + x] - b[(y + dy) * w + x + dx]); n++ } return n ? s / n : 0 };
  let best = [0, 0], low = Infinity;
  // a small cost per pixel of shift: a moving subject on a still shot does not drag the whole-frame shift with it
  for (let dy = -m; dy <= m; dy++) for (let dx = -m; dx <= m; dx++) { const d = diff(dx, dy, 2) * (1 + 0.03 * (Math.abs(dx) + Math.abs(dy))); if (d < low - 1e-9) { low = d; best = [dx, dy] } }
  // a shift that explains little (under a fifth of the difference) is a moving subject, not the camera
  if (best[0] || best[1]) { const z = diff(0, 0, 2); if (low > 0.8 * z) best = [0, 0] }
  return { shift: best, diff: diff(best[0], best[1], 1) };
}
// share of crushed blacks and clipped whites
export const exposure = g => { let n = 0; for (let i = 0; i < g.length; i++) if (g[i] <= 6 || g[i] >= 250) n++; return g.length ? n / g.length : 0 };
// joins the good moments into [from, to] ranges in seconds
export function usableRanges(seconds, fps = 1) {
  const out = []; let cur = null;
  for (const s of seconds) { if (s.ok) { if (cur && Math.abs(cur[1] - s.t) < 1e-6) cur[1] = +(s.t + 1 / fps).toFixed(3); else { cur = [s.t, +(s.t + 1 / fps).toFixed(3)]; out.push(cur) } } else cur = null }
  return out;
}
// scores per moment from grey frames: frames[i] of size w x h, PER frames per moment
export function scoreSeconds(frames, w, h, fps = 1, per = PER) {
  const sec = [];
  for (let k = 0; k * per < frames.length; k++) {
    const grp = frames.slice(k * per, (k + 1) * per), sh = grp.map(f => sharpness(f, w, h)), ex = grp.map(exposure), pairs = [];
    for (let i = 1; i < grp.length; i++) pairs.push(shake(grp[i - 1], grp[i], w, h));
    let jit = 0; for (let i = 1; i < pairs.length; i++) jit += Math.hypot(pairs[i].shift[0] - pairs[i - 1].shift[0], pairs[i].shift[1] - pairs[i - 1].shift[1]);
    jit = pairs.length > 1 ? jit / (pairs.length - 1) : 0;
    const diff = pairs.length ? pairs.reduce((a, p) => a + p.diff, 0) / pairs.length : 0;
    sec.push({ t: +(k / fps).toFixed(3), sharp: +(sh.reduce((a, b) => a + b, 0) / sh.length).toFixed(1), shake: +jit.toFixed(2), move: +diff.toFixed(1), expo: +(ex.reduce((a, b) => a + b, 0) / ex.length).toFixed(3) });
  }
  const sorted = sec.map(s => s.sharp).sort((a, b) => a - b), med = sorted.length ? sorted[sorted.length >> 1] : 0;
  for (const s of sec) s.ok = s.sharp >= Math.max(SHARP_FLOOR, SHARP_REL * med) && s.shake < SHAKE_MAX && s.move < MOVE_MAX && s.expo < EXPO_MAX;
  return sec;
}
// the n sharpest usable moments, each at least gap seconds from the others (with nothing usable, the sharpest of all)
export function bestFrames(seconds, n = 3, gap = 2) {
  const pool = seconds.some(s => s.ok) ? seconds.filter(s => s.ok) : seconds, out = [];
  for (const s of [...pool].sort((a, b) => b.sharp - a.sharp)) { if (out.length >= n) break; if (out.every(o => Math.abs(o.t - s.t) >= gap)) out.push(s) }
  return out;
}
// the longest usable range (ties: the sharper one)
export function bestRange(seconds, usable, fps = 1) {
  let best = null, key = -1;
  for (const r of usable) { const s = seconds.filter(x => x.t >= r[0] - 1e-6 && x.t < r[1] - 1e-6), k = (r[1] - r[0]) * 1e6 + s.reduce((a, x) => a + x.sharp, 0) / (s.length || 1); if (k > key) { key = k; best = r } }
  return best;
}

// ---------- picture likeness (pure) ----------
const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 };
const fLab = t => t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116;
export function lab(r, g, b) {
  const R = lin(r), G = lin(g), B = lin(b);
  const x = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, y = 0.2126 * R + 0.7152 * G + 0.0722 * B, z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const fx = fLab(x), fy = fLab(y), fz = fLab(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
const blockMeans = (rgb, w, h, nx, ny) => { const out = []; for (let by = 0; by < ny; by++) for (let bx = 0; bx < nx; bx++) { const x0 = Math.floor(bx * w / nx), x1 = Math.max(x0 + 1, Math.floor((bx + 1) * w / nx)), y0 = Math.floor(by * h / ny), y1 = Math.max(y0 + 1, Math.floor((by + 1) * h / ny)); let r = 0, g = 0, b = 0, n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const p = (y * w + x) * 3; r += rgb[p]; g += rgb[p + 1]; b += rgb[p + 2]; n++ } out.push([r / n, g / n, b / n]) } return out };
// a small colour-layout signature of an RGB picture: 8x8 mean colours in Lab and a 64-bit difference hash
export function signature(rgb, w, h) {
  const labs = blockMeans(rgb, w, h, 8, 8).flatMap(([r, g, b]) => lab(r, g, b).map(v => +v.toFixed(1)));
  const grey = blockMeans(rgb, w, h, 9, 8).map(([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b);
  let bits = ''; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits += grey[y * 9 + x] < grey[y * 9 + x + 1] ? '1' : '0';
  let hash = ''; for (let i = 0; i < 64; i += 4) hash += parseInt(bits.slice(i, i + 4), 2).toString(16);
  return { lab: labs, hash };
}
// 0 (nothing alike) to 1 (the same): mean colour difference per block and the hash distance
export function likeness(a, b) {
  let de = 0; for (let i = 0; i < 64; i++) de += Math.hypot(a.lab[i * 3] - b.lab[i * 3], a.lab[i * 3 + 1] - b.lab[i * 3 + 1], a.lab[i * 3 + 2] - b.lab[i * 3 + 2]);
  let ham = 0; for (let i = 0; i < 16; i++) { let x = parseInt(a.hash[i], 16) ^ parseInt(b.hash[i], 16); while (x) { ham += x & 1; x >>= 1 } }
  return Math.max(0, 1 - (de / 64) / 100 - 0.5 * ham / 64);
}

// ---------- words (pure) ----------
const STOP = new Set('a an the and or but of in on at to for with by from as is are was were be been it its this that these those i me my we our you your he she they them his her their there here then than so very just into onto over under up down out not no do does did have has had will would can could should all any some every each while when where what who'
  .split(' '));
export function stem(w) {
  w = w.toLowerCase().replace(/'s$/, '');
  if (w.length > 4 && w.endsWith('ies')) w = w.slice(0, -3) + 'y';
  else if (w.length > 5 && w.endsWith('ing')) { w = w.slice(0, -3); if (/([^aeiouls])\1$/.test(w)) w = w.slice(0, -1) }
  else if (w.length > 4 && w.endsWith('ed')) { w = w.slice(0, -2); if (/([^aeiouls])\1$/.test(w)) w = w.slice(0, -1) }
  else if (w.length > 4 && /(ss|x|ch|sh)es$/.test(w)) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  if (w.length > 3 && w.endsWith('e')) w = w.slice(0, -1);
  return w;
}
export const tokens = s => String(s || '').toLowerCase().split(/[^\p{L}\p{N}']+/u).map(x => x.replace(/^'+|'+$/g, '')).filter(x => x.length > 1 && !STOP.has(x)).map(stem);
const FIELDS = [['describe', 3], ['tags', 3], ['name', 2], ['words', 1]];
// how well words match one sidecar: each query word counts once, at the weight of the best field it is found in
export function scoreWords(query, car) {
  const q = [...new Set(Array.isArray(query) ? query : tokens(query))];
  const bag = { describe: new Set(tokens(car.describe)), tags: new Set(tokens((car.tags || []).join(' '))), name: new Set(tokens(path.basename(String(car.file || '')).replace(/\.\w+$/, '').replace(/[_-]+/g, ' '))), words: new Set(tokens((car.words || []).map(x => x.text).join(' '))) };
  let score = 0; const matched = [];
  for (const w of q) { const f = FIELDS.find(([k]) => bag[k].has(w)); if (f) { score += f[1]; matched.push(w) } }
  return { score, matched };
}
// the best usable window of len seconds in a sidecar (sharp, steady); a shorter usable range when none is long enough
export function window(car, len) {
  const sec = car.seconds || [], step = sec.length > 1 ? sec[1].t - sec[0].t : 1, us = car.usable || [];
  const mean = (a, b) => { const s = sec.filter(x => x.t >= a - 1e-6 && x.t < b - 1e-6); return s.length ? s.reduce((k, x) => k + Math.log1p(x.sharp || 0) - (x.shake || 0) - (x.move || 0) / 20, 0) / s.length : 0 };
  let best = null;
  for (const [a, b] of us) if (b - a >= len - 1e-6) for (let s = a; s + len <= b + 1e-6; s += step) { const v = mean(s, s + len); if (!best || v > best.v) best = { from: +s.toFixed(3), to: +(s + len).toFixed(3), v, short: false } }
  if (best) return best;
  const longest = us.slice().sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]))[0];
  if (longest) return { from: longest[0], to: longest[1], short: true };
  const d = (car.facts && car.facts.duration) || len;
  return { from: 0, to: +Math.min(len, d).toFixed(3), short: true, none: true };
}
// narration lines: blank lines and [stage notes] skipped, notes inside a line removed
export const scriptLines = text => String(text).split(/\r?\n/).map(l => l.replace(/\[[^\]]*\]/g, '').trim()).filter(Boolean);
// a vlog with no script: the best each-second window of every clip in shooting order, the weakest dropped to fit
export function vlogPicks(cars, seconds = 45, each = 3) {
  const all = cars.map(c => ({ c, w: window(c.car, each) }));
  const dropped = all.filter(x => x.w.none || !(x.c.car.usable || []).length).map(x => x.c.rel);
  let keep = all.filter(x => !dropped.includes(x.c.rel)); const n = Math.max(1, Math.floor(seconds / each + 1e-9));
  if (keep.length > n) keep = keep.slice().sort((a, b) => (b.w.v ?? -1e9) - (a.w.v ?? -1e9)).slice(0, n);
  const when = x => String((x.c.car.facts && x.c.car.facts.created) || '\uffff'); // undated clips after the dated ones
  keep.sort((a, b) => when(a).localeCompare(when(b)) || a.c.rel.localeCompare(b.c.rel));
  return { picks: keep.map(x => ({ line: '', file: x.c.rel, from: x.w.from, to: x.w.to, why: x.w.short ? 'shorter than --each: its longest usable range' : 'steadiest, sharpest window' })), dropped, left: all.length - dropped.length - keep.length };
}
// one clip range per line; cars: [{ rel, car }]
export function pickLines(lines, cars) {
  const used = new Set(), usableLen = c => (c.usable || []).reduce((a, [x, y]) => a + y - x, 0);
  return lines.map(line => {
    const n = line.split(/\s+/).filter(Boolean).length, len = Math.max(2, +(n / 2.5).toFixed(2)), q = tokens(line);
    const sc = cars.map(c => ({ c, ...scoreWords(q, c.car) }));
    const by = (a, b) => b.score - a.score || usableLen(b.c.car) - usableLen(a.c.car);
    let pick = sc.filter(x => x.score > 0 && !used.has(x.c.rel)).sort(by)[0], why;
    if (pick) why = `matched ${pick.matched.join(', ')}`;
    else if ((pick = sc.filter(x => x.score > 0).sort(by)[0])) why = `matched ${pick.matched.join(', ')} (used again: no other clip matches)`;
    else if ((pick = sc.filter(x => !used.has(x.c.rel)).sort((a, b) => usableLen(b.c.car) - usableLen(a.c.car))[0])) why = 'no words matched: the unused clip with the most usable time';
    else { pick = sc.sort((a, b) => usableLen(b.c.car) - usableLen(a.c.car))[0]; why = 'no words matched and every clip is used'; }
    if (!pick) return { line, file: null, from: 0, to: 0, why: 'no clips' };
    used.add(pick.c.rel);
    const w = window(pick.c.car, len);
    if (w.none) why += '; no usable seconds in this clip';
    else if (w.short) why += `; its longest usable range is shorter than the line (${len} s)`;
    return { line, file: pick.c.rel, from: w.from, to: w.to, why };
  });
}
// CMX 3600, in the same shape as scripts/handoff.mjs writes
export const tc = (f, fps) => [f / fps / 3600, f / fps / 60 % 60, f / fps % 60, f % fps].map(x => String(Math.floor(x)).padStart(2, '0')).join(':');
export function edl(title, picks, fps = 24) {
  const L = [`TITLE: ${title}`, 'FCM: NON-DROP FRAME', '']; let rec = 0, i = 0;
  for (const p of picks) { if (!p.file) continue; const a = Math.round(p.from * fps), b = Math.max(a + 1, Math.round(p.to * fps)), len = b - a;
    L.push(`${String(++i).padStart(3, '0')}  AX       V     C        ${tc(a, fps)} ${tc(b, fps)} ${tc(rec, fps)} ${tc(rec + len, fps)}`, `* FROM CLIP NAME: ${path.basename(p.file)}`, ''); rec += len }
  return L.join('\n');
}
// transcript words beside a clip: [{ from, to, text }]
export function parseSrt(s) { const out = []; for (const b of String(s).replace(/\r/g, '').split(/\n\n+/)) { const m = /(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)\n([\s\S]*)/.exec(b); if (m) out.push({ from: +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000, to: +m[5] * 3600 + +m[6] * 60 + +m[7] + +m[8] / 1000, text: m[9].replace(/<[^>]+>/g, '').replace(/\n/g, ' ').trim() }) } return out }
export function parseTranscript(j) {
  const list = Array.isArray(j) ? j : j.segments || j.words || j.chunks || [];
  return list.map(x => ({ from: +(x.start ?? x.from ?? (x.timestamp && x.timestamp[0]) ?? 0), to: +(x.end ?? x.to ?? (x.timestamp && x.timestamp[1]) ?? 0), text: String(x.text ?? x.word ?? '').trim() })).filter(x => x.text);
}
function wordsBeside(clip) {
  const base = clip.replace(/\.\w+$/, '');
  for (const p of [clip + '.transcript.json', base + '.transcript.json']) if (fs.existsSync(p)) try { return parseTranscript(JSON.parse(fs.readFileSync(p, 'utf8'))) } catch { }
  for (const p of [clip + '.srt', base + '.srt']) if (fs.existsSync(p)) return parseSrt(fs.readFileSync(p, 'utf8'));
  return [];
}

// ---------- files ----------
export function quickHash(file) {
  const size = fs.statSync(file).size, fd = fs.openSync(file, 'r'), h = crypto.createHash('sha256'), M = 4 * 1024 * 1024;
  try { const a = Buffer.alloc(Math.min(M, size)); fs.readSync(fd, a, 0, a.length, 0); h.update(a); if (size > M) { const b = Buffer.alloc(Math.min(M, size - M)); fs.readSync(fd, b, 0, b.length, size - b.length); h.update(b) } } finally { fs.closeSync(fd) }
  h.update(String(size)); return h.digest('hex');
}
const walk = (d, re) => { const out = []; for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) { if (e.name.startsWith('.') || /\.verify$/.test(e.name)) continue; const p = path.join(d, e.name); if (e.isDirectory()) out.push(...walk(p, re)); else if (re.test(e.name)) out.push(p) } return out };
const sidecarOf = clip => clip + '.footage.json';
function loadCars(dir) {
  return walk(dir, /\.footage\.json$/i).map(p => { try { return { rel: path.relative(dir, p.replace(/\.footage\.json$/i, '')), side: p, car: JSON.parse(fs.readFileSync(p, 'utf8')) } } catch { return null } }).filter(Boolean);
}
const needFolder = d => { if (!d) throw new Stop('a folder is needed: node scripts/footage.mjs <log|describe|search|pick> ... <folder>'); if (!fs.existsSync(d) || !fs.statSync(d).isDirectory()) throw new Stop(`no such folder: ${d}`); return d };
const hasTool = t => !spawnSync(t, ['-version'], { encoding: 'utf8' }).error;
const needFfmpeg = () => { if (!hasTool(FF) || !hasTool(FP)) throw new Stop('ffmpeg and ffprobe are needed and were not found: install them (winget install Gyan.FFmpeg, brew install ffmpeg or apt install ffmpeg) or set ODYSSEUS_FFMPEG and ODYSSEUS_FFPROBE') };

// ---------- ffmpeg readers ----------
function probe(file) {
  const r = spawnSync(FP, ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', file], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status) throw new Stop(`ffprobe could not read ${path.basename(file)}: ${String(r.stderr).trim().split('\n').pop()}`);
  const j = JSON.parse(r.stdout), v = (j.streams || []).find(s => s.codec_type === 'video'), F = j.format || {};
  const tags = {}; for (const t of [F.tags, v && v.tags, ...(j.streams || []).map(s => s.tags)]) for (const [k, x] of Object.entries(t || {})) if (!(k.toLowerCase() in tags)) tags[k.toLowerCase()] = x;
  const pick = re => { const k = Object.keys(tags).find(x => re.test(x)); return k ? String(tags[k]) : null };
  const [fa, fb] = String((v && (v.avg_frame_rate !== '0/0' ? v.avg_frame_rate : v.r_frame_rate)) || '0/1').split('/');
  let rot = 0; if (v) { rot = +(v.tags && v.tags.rotate) || 0; for (const sd of v.side_data_list || []) if (sd.rotation != null) rot = +sd.rotation }
  const swap = Math.abs(rot) % 180 === 90;
  return {
    video: !!v, duration: +(+F.duration || +(v && v.duration) || 0).toFixed(3), size: +F.size || fs.statSync(file).size,
    fps: +(+fa / (+fb || 1)).toFixed(3) || null, width: v ? (swap ? v.height : v.width) : null, height: v ? (swap ? v.width : v.height) : null, codec: v ? v.codec_name : null,
    created: pick(/^creation_time$|creationdate$/), make: pick(/(^|\.)make$/), model: pick(/(^|\.)model$/), software: pick(/(^|\.)software$/),
    encoder: pick(/^encoder$/) || pick(/encoder/), handler: pick(/^handler_name$/), gps: pick(/iso6709|^location(-\w+)?$/), container: F.format_name || null,
  };
}
function rawFrames(file, vf, frameBytes) {
  const r = spawnSync(FF, ['-v', 'error', '-i', file, '-vf', vf, '-f', 'rawvideo', '-'], { maxBuffer: 2 ** 31 - 1 });
  const B = r.stdout || Buffer.alloc(0), out = []; for (let o = 0; o + frameBytes <= B.length; o += frameBytes) out.push(B.subarray(o, o + frameBytes));
  return out;
}
function sheet(file, out, dur) {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const n = 8, r = spawnSync(FF, ['-v', 'error', '-y', '-i', file, '-vf', `fps=${n}/${Math.max(dur, 0.5)},scale=240:-2,tile=4x2`, '-frames:v', '1', '-q:v', '3', out], { encoding: 'utf8' });
  return !r.status && fs.existsSync(out);
}
const sheetPath = (dir, rel) => path.join(dir, '.footage', 'sheets', rel.replace(/[\\/]/g, '__') + '.jpg');
function readPicture(p) {
  if (/\.png$/i.test(p)) {
    const d = decodePng(fs.readFileSync(p)), n = d.width * d.height, rgb = new Uint8Array(n * 3), k = d.depth === 16 ? 257 : 1;
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) rgb[i * 3 + c] = Math.round(d.data[i * d.channels + (d.channels >= 3 ? c : 0)] / k);
    return { rgb, w: d.width, h: d.height };
  }
  needFfmpeg();
  const f = rawFrames(p, 'scale=64:64:flags=area,format=rgb24', 64 * 64 * 3);
  if (!f.length) throw new Stop(`could not read the picture ${path.basename(p)}`);
  return { rgb: f[0], w: 64, h: 64 };
}

// ---------- commands ----------
function logOne(file, dir, fps) {
  const f = probe(file); if (!f.video) return null;
  const GH = Math.max(8, Math.round(GW * (f.height || 9) / (f.width || 16) / 2) * 2);
  const grey = rawFrames(file, `fps=${fps * PER},scale=${GW}:${GH}:flags=area,format=gray`, GW * GH);
  const seconds = scoreSeconds(grey, GW, GH, fps), usable = usableRanges(seconds, fps);
  const step = Math.max(1, f.duration / 12), look = rawFrames(file, `fps=1/${step.toFixed(3)},scale=32:32:flags=area,format=rgb24`, 32 * 32 * 3).map((b, i) => ({ t: +(i * step).toFixed(2), ...signature(b, 32, 32) }));
  const rel = path.relative(dir, file), sp = sheetPath(dir, rel), sh = sheet(file, sp, f.duration);
  return { facts: f, seconds, usable, best: bestRange(seconds, usable, fps), look, sheet: sh ? path.relative(path.dirname(file), sp).replace(/\\/g, '/') : null };
}
function cmdFrames(file, o) {
  if (!file || !fs.existsSync(file)) throw new Stop('node scripts/footage.mjs frames <clip> [--n 3] [--gap 2] [--out folder]');
  needFfmpeg();
  const f = probe(file); if (!f.video) throw new Stop(`${path.basename(file)} has no picture to take a still from`);
  const fps = f.duration > 120 ? 1 : 2, GH = Math.max(8, Math.round(GW * (f.height || 9) / (f.width || 16) / 2) * 2);
  const seconds = scoreSeconds(rawFrames(file, `fps=${fps * PER},scale=${GW}:${GH}:flags=area,format=gray`, GW * GH), GW, GH, fps);
  const picks = bestFrames(seconds, Math.max(1, +(o.n || 3)), +(o.gap || 2)), out = path.resolve(o.out || path.join(path.dirname(file), path.basename(file).replace(/\.[^.]+$/, '') + '.stills'));
  if (!picks.length) throw new Stop(`no frames could be read from ${path.basename(file)}`);
  fs.mkdirSync(out, { recursive: true });
  const usable = seconds.some(s => s.ok);
  picks.forEach((p, i) => {
    const t = Math.min(Math.max(0, f.duration - 0.05), p.t + 0.5 / fps), name = `still-${i + 1}-${t.toFixed(2).replace('.', 's')}.jpg`;
    const r = spawnSync(FF, ['-v', 'error', '-y', '-ss', t.toFixed(3), '-i', file, '-frames:v', '1', '-q:v', '2', path.join(out, name)], { encoding: 'utf8' });
    console.log(r.status ? `could not save the frame at ${t.toFixed(2)} s` : `${name}  at ${t.toFixed(2)} s  sharpness ${p.sharp}, shake ${p.shake}`);
  });
  console.log(`${picks.length} still${picks.length > 1 ? 's' : ''} in ${out}${usable ? '' : ' (no second of this clip is steady and sharp: these are the least bad)'}. Sharpest first; the choice of face and moment is the maker's. Next: node scripts/thumb.mjs --pic <still> --text "..." <folder>`);
}
function cmdLog(dir, o) {
  needFolder(dir); needFfmpeg();
  const fps = Math.max(0.25, Math.min(10, +(o.fps || 1))), clips = walk(dir, VIDEO), lines = [];
  if (!clips.length) throw new Stop(`no videos (mp4 mov mkv webm m4v) in ${dir}`);
  let fresh = 0, usableS = 0, n = 0;
  for (const c of clips) {
    const rel = path.relative(dir, c), sp = sidecarOf(c), hash = quickHash(c);
    let old = null; try { old = JSON.parse(fs.readFileSync(sp, 'utf8')) } catch { }
    if (old && old.sha256 === hash && !o.force) { n++; usableS += (old.usable || []).reduce((a, [x, y]) => a + y - x, 0); lines.push(`cached ${rel}`); continue }
    let r = null; try { r = logOne(c, dir, fps) } catch (e) { lines.push(`skipped ${rel}: ${e.message}`); continue }
    if (!r) { lines.push(`skipped ${rel}: no video stream`); continue }
    const car = { file: path.basename(c), sha256: hash, logged: new Date().toISOString(), fps, facts: r.facts, seconds: r.seconds, usable: r.usable, best: r.best, words: wordsBeside(c), describe: (old && old.describe) || '', tags: (old && old.tags) || [], look: r.look, sheet: r.sheet };
    fs.writeFileSync(sp, JSON.stringify(car, null, 1));
    const u = r.usable.reduce((a, [x, y]) => a + y - x, 0); usableS += u; fresh++; n++;
    lines.push(`logged ${rel}: ${r.facts.duration.toFixed(1)} s, ${u.toFixed(1)} s usable${r.best ? `, best ${r.best[0]}-${r.best[1]} s` : ''}`);
  }
  if (lines.length > 20) { const lf = path.join(dir, '.footage', 'log.txt'); fs.mkdirSync(path.dirname(lf), { recursive: true }); fs.writeFileSync(lf, lines.join('\n') + '\n'); console.log(`(${lines.length} lines in ${lf})`) }
  else console.log(lines.join('\n'));
  console.log(`${n} clips, ${fresh} new, ${(usableS / 60).toFixed(1)} usable minutes in total. Next: node scripts/footage.mjs describe ${dir}`);
}
function cmdDescribe(dir) {
  needFolder(dir);
  const cars = loadCars(dir).filter(c => !String(c.car.describe || '').trim()), ff = hasTool(FF), lines = [];
  if (!loadCars(dir).length) throw new Stop(`no sidecars in ${dir}: run node scripts/footage.mjs log ${dir} first`);
  for (const c of cars) {
    const clip = path.join(dir, c.rel), sp = sheetPath(dir, c.rel);
    if (!fs.existsSync(sp)) { if (!ff) { lines.push(`${c.side}: no sheet and no ffmpeg to make one; look at the clip itself`); continue } sheet(clip, sp, (c.car.facts && c.car.facts.duration) || 1) }
    lines.push(`fill describe and tags in ${c.side} after looking at ${sp}`);
  }
  if (!cars.length) { console.log('every clip already has a describe'); return }
  if (lines.length > 12) { const tf = path.join(dir, '.footage', 'describe-todo.txt'); fs.mkdirSync(path.dirname(tf), { recursive: true }); fs.writeFileSync(tf, lines.join('\n') + '\n'); console.log(`${lines.length} clips to describe: the list is in ${tf}`) }
  else console.log(lines.join('\n'));
  console.log('Describe what is seen in plain words (who, what, where, light, shot size); tags are short words. Nothing is guessed by the script.');
}
function cmdSearch(pos, o) {
  const like = o.like, dir = needFolder(like ? pos[0] : pos[1]), top = Math.max(1, +(o.top || 8)), cars = loadCars(dir);
  if (!like && !String(pos[0] || '').trim()) throw new Stop('node scripts/footage.mjs search "<words>" <folder> [--top 8] (or --like <picture> <folder>)');
  if (!cars.length) throw new Stop(`no sidecars in ${dir}: run node scripts/footage.mjs log ${dir} first`);
  const rng = c => c.car.best ? `${c.car.best[0]}-${c.car.best[1]} s` : 'no usable range';
  if (like) {
    if (!fs.existsSync(like)) throw new Stop(`no such picture: ${like}`);
    const p = readPicture(like), q = signature(p.rgb, p.w, p.h);
    const r = cars.map(c => { let best = { s: 0, t: null }; for (const l of c.car.look || []) { const s = likeness(q, l); if (s > best.s) best = { s, t: l.t } } return { c, ...best } }).filter(x => x.t !== null).sort((a, b) => b.s - a.s).slice(0, top);
    console.log(`Clips that look like ${path.basename(like)} (colour layout and a difference hash: ${NOT_LEARNED}):`);
    if (!r.length) console.log('  no clip has frame signatures: run log again with --force');
    r.forEach((x, i) => console.log(`${String(i + 1).padStart(2)}. ${x.c.rel}  ${Math.round(x.s * 100)}% alike near ${x.t} s  best ${rng(x.c)}`));
    return;
  }
  const r = cars.map(c => ({ c, ...scoreWords(pos[0], c.car) })).filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, top);
  console.log(`Clips for "${pos[0]}" (words against describe, tags, transcript and name: ${NOT_LEARNED}):`);
  if (!r.length) console.log('  no clip matches; fill describe and tags first (node scripts/footage.mjs describe ' + dir + ')');
  r.forEach((x, i) => console.log(`${String(i + 1).padStart(2)}. ${x.c.rel}  best ${rng(x.c)}  matched: ${x.matched.join(', ')}`));
}
function cmdPick(pos, o) {
  const sf = pos[0]; if (!sf || !fs.existsSync(sf)) throw new Stop('node scripts/footage.mjs pick <script.txt> <folder> [--out picks.json] [--edl cut.edl]');
  const dir = needFolder(pos[1]), cars = loadCars(dir); if (!cars.length) throw new Stop(`no sidecars in ${dir}: run node scripts/footage.mjs log ${dir} first`);
  const lines = scriptLines(fs.readFileSync(sf, 'utf8')); if (!lines.length) throw new Stop(`no narration lines in ${sf}`);
  const picks = pickLines(lines, cars).map(p => ({ ...p, file: p.file && p.file.replace(/\\/g, '/') }));
  const out = o.out || path.join(path.dirname(sf), 'picks.json'); fs.writeFileSync(out, JSON.stringify(picks, null, 1));
  picks.slice(0, 8).forEach((p, i) => console.log(`${String(i + 1).padStart(2)}. ${p.file} ${p.from}-${p.to} s  (${p.why})`));
  if (picks.length > 8) console.log(`... ${picks.length - 8} more in ${out}`);
  console.log(`${picks.length} lines, ${new Set(picks.map(p => p.file)).size} clips: wrote ${out}`);
  if (o.edl) { fs.writeFileSync(o.edl, edl(path.basename(sf).replace(/\.\w+$/, ''), picks, +(o['edl-fps'] || 24))); console.log(`wrote ${o.edl}: import the clips from ${dir} first, then the EDL (Resolve: File > Import > Timeline)`) }
}
function cmdVlog(pos, o) {
  const dir = needFolder(pos[0]), cars = loadCars(dir); if (!cars.length) throw new Stop(`no sidecars in ${dir}: run node scripts/footage.mjs log ${dir} first`);
  const seconds = +(o.seconds || 45), each = +(o.each || 3);
  if (!(seconds > 0) || !(each > 0) || each > seconds) throw new Stop('--seconds and --each are seconds above 0, and --each is no longer than --seconds');
  const r = vlogPicks(cars, seconds, each), picks = r.picks.map(p => ({ ...p, file: p.file.replace(/\\/g, '/') }));
  if (!picks.length) throw new Stop(`no clip in ${dir} has usable seconds (all blurred, shaking or dark): nothing to cut`);
  const out = o.out || path.join(dir, 'picks.json'); fs.writeFileSync(out, JSON.stringify(picks, null, 1));
  picks.forEach((p, i) => console.log(`${String(i + 1).padStart(2)}. ${p.file} ${p.from}-${p.to} s  (${p.why})`));
  const total = picks.reduce((a, p) => a + p.to - p.from, 0);
  console.log(`${picks.length} clips in shooting order, ${total.toFixed(1)} s: wrote ${out}` + (r.left ? `; ${r.left} weaker clip${r.left > 1 ? 's' : ''} left out to fit --seconds ${seconds}` : '') + (r.dropped.length ? `; no usable seconds in ${r.dropped.join(', ')}` : ''));
  if (o.edl) { fs.writeFileSync(o.edl, edl(path.basename(path.resolve(dir)), picks, +(o['edl-fps'] || 24))); console.log(`wrote ${o.edl}: import the clips from ${dir} first, then the EDL`); }
}
function cmdVerify(file) {
  if (!file || !fs.existsSync(file) || fs.statSync(file).isDirectory()) throw new Stop('node scripts/footage.mjs verify <clip or picture> (a file that exists)');
  needFfmpeg();
  const f = probe(file), pic = PICTURE.test(file) || !f.duration, out = path.join(path.dirname(file), path.basename(file).replace(/\.\w+$/, '') + '.verify');
  fs.mkdirSync(out, { recursive: true });
  let saved = 0;
  if (pic) { const r = spawnSync(FF, ['-v', 'error', '-y', '-i', file, '-frames:v', '1', '-q:v', '2', path.join(out, 'picture.jpg')]); saved = r.status ? 0 : 1 }
  else for (let k = 0; k < 6; k++) { const t = (f.duration * (k + 0.5) / 6).toFixed(2), p = path.join(out, `frame_${String(k + 1).padStart(2, '0')}_${t}s.jpg`); const r = spawnSync(FF, ['-v', 'error', '-y', '-ss', t, '-i', file, '-frames:v', '1', '-q:v', '2', p]); if (!r.status && fs.existsSync(p)) saved++ }
  const hints = [], enc = [f.encoder, f.software, f.handler].filter(Boolean).join(' ');
  if (!f.created) hints.push('no creation time in the file: often a download, a screen recording or a re-save, not the camera original');
  if (/lavf|lavc|ffmpeg|handbrake/i.test(enc)) hints.push(`re-encoded by an ffmpeg-based tool (${enc.slice(0, 60)}): not the camera's own file`);
  if (/premiere|after effects|davinci|resolve|final cut|capcut|inshot|imovie|vn video|kinemaster|photoshop|lightroom|gimp|canva/i.test(enc)) hints.push(`passed through an editor (${enc.slice(0, 60)})`);
  if (/whatsapp|telegram|instagram|tiktok|facebook|twitter|youtube/i.test(enc + ' ' + path.basename(file))) hints.push('the tags or name point to a social app: it was shared, so find the first upload');
  if (!f.make && !f.model) hints.push('no camera make or model in the tags');
  console.log(`Verify ${path.basename(file)} before using it as evidence (this decides nothing):`);
  console.log(`  facts: ${pic ? 'picture' : f.duration.toFixed(1) + ' s'}, ${f.width}x${f.height}${f.fps && !pic ? ', ' + f.fps + ' fps' : ''}, ${(f.size / 1e6).toFixed(1)} MB, ${f.codec || '?'} in ${f.container || '?'}`);
  console.log(`  created: ${f.created || 'not in the file'}; device: ${[f.make, f.model].filter(Boolean).join(' ') || 'not in the file'}; encoder: ${enc || 'not in the file'}; GPS: ${f.gps || 'none'}`);
  for (const h of hints) console.log('  note: ' + h);
  console.log(`  ${saved} frame${saved === 1 ? '' : 's'} saved in ${out}: drop them into ${SITES.map(([n, u]) => `${n} (${u})`).join(', ')}. Nothing was opened or uploaded.`);
  console.log('  answer by hand:');
  for (const q of ['Where was it first uploaded, by whom, and when? (the oldest copy the reverse searches find)', 'Does the place match: signs, buildings, roads, plants, language, number plates?' + (f.gps ? ` The GPS tag says ${f.gps}.` : ''), 'Does the weather match the date? Run node scripts/weather.mjs <place> <date> and compare sky, ground and wind.', 'Do the shadows match the hour (their length and direction against the sun at that place and time)?', 'Has it been cut, slowed, mirrored or cropped? Compare with the first upload.', 'Can the person who filmed it be reached to confirm?']) console.log('   - ' + q);
}
function selfTest() {
  const ok = (c, t) => { if (!c) throw new Stop('footage self-test FAIL: ' + t, 2) };
  const W = 48, H = 36, img = f => { const a = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) a[y * W + x] = f(x, y); return a };
  const ch = img((x, y) => ((x >> 2) + (y >> 2)) & 1 ? 220 : 30), flat = img(() => 128);
  ok(sharpness(ch, W, H) > 100 * (sharpness(flat, W, H) + 1), 'sharpness');
  const sc = img((x, y) => 128 + 80 * Math.sin(x / 4) * Math.cos(y / 5)), mv = img((x, y) => sc[y * W + Math.max(0, x - 2)]);
  const s = shake(sc, mv, W, H); ok(s.shift[0] === 2 && s.diff < 3, 'a shifted copy is not shake');
  ok(exposure(img(() => 0)) === 1 && exposure(flat) === 0, 'exposure');
  ok(JSON.stringify(usableRanges([{ t: 0, ok: true }, { t: 1, ok: false }, { t: 2, ok: true }, { t: 3, ok: true }])) === '[[0,1],[2,4]]', 'usable ranges');
  ok(stem('running') === stem('runs') && stem('dogs') === stem('dog'), 'stemming');
  ok(scoreWords('dog park', { describe: 'a dog', tags: ['park'], file: 'x.mp4' }).score === 6, 'word score');
  const rgb = (r, g, b) => { const a = new Uint8Array(16 * 16 * 3); for (let i = 0; i < 256; i++) a.set([r, g, b], i * 3); return a };
  const red = signature(rgb(220, 20, 30), 16, 16), blue = signature(rgb(20, 30, 220), 16, 16);
  ok(likeness(red, red) > 0.99 && likeness(red, blue) < 0.5, 'picture likeness');
  const P = pickLines(['the dog', 'the dog again'], [{ rel: 'a.mp4', car: { describe: 'dog', usable: [[0, 5]], seconds: [] } }, { rel: 'b.mp4', car: { describe: 'dog', usable: [[1, 4]], seconds: [] } }]);
  ok(P[0].file === 'a.mp4' && P[1].file === 'b.mp4', 'no reuse while another clip matches');
  ok(/^001 {2}AX/m.test(edl('t', [{ file: 'a.mp4', from: 0, to: 2 }])), 'edl');
  ok(parseSrt('1\n00:00:01,000 --> 00:00:02,500\nhello\n').length === 1, 'srt');
  // stills: the sharpest steady moments, spread apart; a blurred or shaken second is never picked while a usable one is left
  const secs = [10, 90, 85, 20, 70, 95].map((sharp, t) => ({ t, sharp, ok: t !== 5 }));
  const bf = bestFrames(secs, 2, 2);
  ok(bf.length === 2 && bf[0].t === 1 && bf[1].t === 4, 'best frames: sharpest usable first, the next at least the gap away (not its neighbour, not the unusable one)');
  ok(bestFrames(secs.map(x => ({ ...x, ok: false })), 1, 2)[0].t === 5 && bestFrames([], 3, 2).length === 0, 'best frames: with nothing usable the sharpest is still offered; an empty clip gives none');
  console.log('footage self-test: ok');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try {
    const argv = process.argv.slice(2), o = {}, pos = [], bools = new Set(['force']);
    for (let i = 1; i < argv.length; i++) if (argv[i].startsWith('--')) { const k = argv[i].slice(2); o[k] = bools.has(k) ? true : argv[++i] } else pos.push(argv[i]);
    const cmd = argv[0];
    if (cmd === 'log') cmdLog(pos[0], o);
    else if (cmd === 'describe') cmdDescribe(pos[0]);
    else if (cmd === 'search') cmdSearch(pos, o);
    else if (cmd === 'pick') cmdPick(pos, o);
    else if (cmd === 'vlog') cmdVlog(pos, o);
    else if (cmd === 'verify') cmdVerify(pos[0]);
    else if (cmd === 'frames') cmdFrames(pos[0], o);
    else if (cmd === 'test') selfTest();
    else throw new Stop('node scripts/footage.mjs <log|describe|search|pick|vlog|frames|verify|test> ... (see the top of the file)');
  } catch (e) {
    console.error(e instanceof Stop ? e.message : String(e && e.message || e).split('\n')[0].replace(/\.$/, ''));
    process.exit(e instanceof Stop ? e.code : 1);
  }
}
