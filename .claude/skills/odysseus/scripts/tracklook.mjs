#!/usr/bin/env node
// The "machine vision" overlay look, made from the footage itself: whatever moves in the clip gets thin corner brackets, an id
// and an honest readout (id, x/y, speed in px/s, frame number), with a thin scan line and a frame counter, in one colour.
//   node scripts/tracklook.mjs <clip.mp4> [--out tracked.mp4] [--boxes 6] [--look green|amber|white] [--labels yes|no]
//                                         [--size WxH] [--json tracks.json] [--frames overlay-folder]
//     reads small grey frames with ffmpeg, finds moving things (difference against a running background, threshold, connected
//     blobs), keeps the biggest --boxes, follows them frame to frame (nearest centre, an id kept while the thing lives), smooths
//     the boxes, then draws the overlay at full size (or --size) as a PNG sequence with transparency (--frames, default
//     <out>_overlay) and lays it over the clip into --out (default <clip>_tracked.mp4). --json writes the tracks.
//   node scripts/tracklook.mjs test        self-check on synthetic frames, no ffmpeg needed
// Honest by design: it only says what it measured. No made-up labels like "PERSON 98%": it does not know what the thing is.
// Works best on a still camera; a moving camera makes the whole frame "move" and gives big or no boxes.
// ffmpeg and ffprobe from PATH, or ODYSSEUS_FFMPEG / ODYSSEUS_FFPROBE.
// Built from: amirmushichge/machine-vision (MIT, the idea of the tracked-overlay look). Our own code, zero dependencies.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// ---- tracking (pure) ---------------------------------------------------------------------------------------------------
// frames: grey Uint8Arrays of w*h. Returns one foreground mask (Uint8Array, 1 = moving) per frame.
// The background starts as the per-pixel median of up to 15 frames spread over the first `window` frames (so a thing moving at the start
// leaves no ghost) and then follows the clip slowly where nothing moves;
// when most of the frame changes at once (a cut) it starts again from that frame, and a "moving" pixel that has not changed
// for `hold` frames joins the background (so a thing that left, or stopped, leaves no ghost box behind).
export function background(frames, w, h, { thr = 22, alpha = 0.04, cut = 0.35, hold = 24, window = 72 } = {}) {
  const n = frames.length, N = w * h; if (!n) return [];
  const span = Math.min(n, window), pick = Array.from({ length: Math.min(15, span) }, (_, k) => frames[Math.floor(k * (span - 1) / Math.max(1, Math.min(15, span) - 1))]);
  const bg = new Float32Array(N), col = new Array(pick.length), still = new Uint16Array(N);
  for (let i = 0; i < N; i++) { for (let k = 0; k < pick.length; k++) col[k] = pick[k][i]; col.sort((a, b) => a - b); bg[i] = col[col.length >> 1]; }
  let prev = frames[0];
  return frames.map(f => {
    let sum = 0; for (let i = 0; i < N; i++) sum += Math.abs(f[i] - bg[i]);
    const t = Math.max(thr, 3 * sum / N), m = new Uint8Array(N); // noisy footage raises the bar
    let on = 0;
    for (let i = 0; i < N; i++) {
      const d = f[i] - bg[i];
      if (Math.abs(d) > t) { m[i] = 1; on++; bg[i] += alpha * 0.1 * d; still[i] = Math.abs(f[i] - prev[i]) < 8 ? still[i] + 1 : 0; if (still[i] > hold) { bg[i] = f[i]; m[i] = 0; still[i] = 0; } }
      else { bg[i] += alpha * d; still[i] = 0; }
    }
    prev = f;
    if (on > N * cut) { bg.set(f); m.fill(0); still.fill(0); } // a cut or a big camera move: start the background again from this frame
    return m;
  });
}
const morph = (m, w, h, grow) => { const o = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = grow ? 0 : 1; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j, n = X < 0 || Y < 0 || X >= w || Y >= h ? 0 : m[Y * w + X]; if (grow && n) v = 1; if (!grow && !n) v = 0; } o[y * w + x] = v; } return o; };
// mask -> blobs, biggest first: [{ x0, y0, x1, y1, area, cx, cy }]. Speckle is opened away, near parts are joined.
export function blobs(mask, w, h, { minArea = Math.max(6, w * h * 0.0015), maxArea = w * h * 0.5 } = {}) {
  const m = morph(morph(morph(mask, w, h, false), w, h, true), w, h, true), seen = new Uint8Array(w * h), out = [], st = [];
  for (let s = 0; s < w * h; s++) {
    if (!m[s] || seen[s]) continue;
    let x0 = w, y0 = h, x1 = 0, y1 = 0, area = 0, sx = 0, sy = 0; st.push(s); seen[s] = 1;
    while (st.length) {
      const p = st.pop(), x = p % w, y = (p - x) / w; area++; sx += x; sy += y;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1]) if (q >= 0 && m[q] && !seen[q]) { seen[q] = 1; st.push(q); }
    }
    if (area >= minArea && area <= maxArea) out.push({ x0, y0, x1, y1, area, cx: sx / area, cy: sy / area });
  }
  return out.sort((a, b) => b.area - a.area);
}
// blobs per frame -> tracks [{ id, points: [{ f, x0, y0, x1, y1, cx, cy, held }] }]. Nearest predicted centre wins; a track
// missing for up to `keep` frames is held at its prediction (held: true) and ends after that; tracks shorter than minLife go,
// and so do tracks whose centre never travels `minTravel` pixels: a box that never moves is a leftover, not a moving thing.
export function track(perFrame, { boxes = 6, maxDist = 25, keep = 4, minLife = 3, smooth = 0.5, minTravel = 2 } = {}) {
  let next = 1; const live = [], done = [];
  perFrame.forEach((bl, f) => {
    const cand = bl.slice(0, boxes), pairs = [];
    live.forEach((t, ti) => { const p = t.points[t.points.length - 1], px = p.cx + t.vx, py = p.cy + t.vy; cand.forEach((b, bi) => { const d = Math.hypot(b.cx - px, b.cy - py); if (d <= maxDist + Math.sqrt(b.area) / 2) pairs.push([d, ti, bi]); }); });
    pairs.sort((a, b) => a[0] - b[0]);
    const usedT = new Set(), usedB = new Set();
    for (const [, ti, bi] of pairs) {
      if (usedT.has(ti) || usedB.has(bi)) continue; usedT.add(ti); usedB.add(bi);
      const t = live[ti], p = t.points[t.points.length - 1], b = cand[bi], k = smooth, L = (a, c) => a * k + c * (1 - k);
      const q = { f, x0: L(p.x0 + t.vx, b.x0), y0: L(p.y0 + t.vy, b.y0), x1: L(p.x1 + t.vx, b.x1), y1: L(p.y1 + t.vy, b.y1), cx: L(p.cx + t.vx, b.cx), cy: L(p.cy + t.vy, b.cy), held: false };
      t.vx = 0.6 * t.vx + 0.4 * (q.cx - p.cx); t.vy = 0.6 * t.vy + 0.4 * (q.cy - p.cy); t.miss = 0; t.points.push(q);
    }
    for (let ti = live.length - 1; ti >= 0; ti--) {
      if (usedT.has(ti)) continue;
      const t = live[ti], p = t.points[t.points.length - 1];
      if (++t.miss > keep) { live.splice(ti, 1); done.push(t); continue; }
      t.points.push({ ...p, f, x0: p.x0 + t.vx, x1: p.x1 + t.vx, y0: p.y0 + t.vy, y1: p.y1 + t.vy, cx: p.cx + t.vx, cy: p.cy + t.vy, held: true });
    }
    cand.forEach((b, bi) => { if (!usedB.has(bi)) live.push({ id: next++, vx: 0, vy: 0, miss: 0, points: [{ f, x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, cx: b.cx, cy: b.cy, held: false }] }); });
  });
  done.push(...live);
  const out = done.map(t => { const pts = t.points.slice(); while (pts.length && pts[pts.length - 1].held) pts.pop(); return { born: t.id, points: pts }; })
    .filter(t => t.points.length >= minLife && Math.max(...t.points.map(p => Math.hypot(p.cx - t.points[0].cx, p.cy - t.points[0].cy))) >= minTravel).sort((a, b) => a.born - b.born);
  return out.map((t, i) => ({ id: i + 1, points: t.points }));
}

// ---- drawing --------------------------------------------------------------------------------------------------------------
const G = { 0: '01110100011001110101110011000101110', 1: '00100011000010000100001000010001110', 2: '01110100010000100010001000100011111', 3: '11110000010000101110000010000111110', 4: '00010001100101010010111110001000010', 5: '11111100001111000001000011000101110', 6: '00110010001000011110100011000101110', 7: '11111000010001000100010000100001000', 8: '01110100011000101110100011000101110', 9: '01110100011000101111000010001001100', A: '01110100011000111111100011000110001', C: '01110100011000010000100001000101110', D: '11110100011000110001100011000111110', E: '11111100001000011110100001000011111', F: '11111100001000011110100001000010000', I: '01110001000010000100001000010001110', K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111', M: '10001110111010110101100011000110001', N: '10001110011010110011100011000110001', O: '01110100011000110001100011000101110', P: '11110100011000111110100001000010000', R: '11110100011000111110101001001010001', S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100', V: '10001100011000110001100010101000100', X: '10001100010101000100010101000110001', Y: '10001100010101000100001000010000100', '/': '00001000100001000100010000100010000', ':': '00000011000110000000011000110000000', '.': '00000000000000000000000000110001100', '-': '00000000000000011111000000000000000', '#': '01010010101111101010111110101001010' };
export const LOOKS = { green: [90, 255, 140], amber: [255, 180, 40], white: [240, 240, 240] };
export function canvas(W, H) {
  const px = new Uint8Array(W * H * 4);
  const dot = (x, y, c, a) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4, A = Math.round(a * 255); if (A >= px[i + 3]) { px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = A; } };
  const rect = (x, y, w, h, c, a) => { for (let j = Math.max(0, y | 0); j < Math.min(H, (y + h) | 0); j++) for (let i = Math.max(0, x | 0); i < Math.min(W, (x + w) | 0); i++) dot(i, j, c, a); };
  const text = (s, x, y, sc, c, a = 1) => { for (const ch of String(s).toUpperCase()) { const g = G[ch]; if (g) for (let r = 0; r < 7; r++) for (let q = 0; q < 5; q++) if (g[r * 5 + q] === '1') rect(x + q * sc, y + r * sc, sc, sc, c, a); x += 6 * sc; } };
  const textW = (s, sc) => String(s).length * 6 * sc - sc;
  return { W, H, px, dot, rect, text, textW, clear: () => px.fill(0) };
}
// one overlay frame: boxes [{ id, x0, y0, x1, y1, speed }] in canvas pixels
export function drawFrame(cv, boxes, f, { color = LOOKS.green, labels = true, total = 0 } = {}) {
  const { W, H } = cv, s = Math.max(1, Math.round(Math.min(W, H) / 540)), t = Math.max(1, Math.round(Math.min(W, H) / 720)), pad = 12 * s;
  cv.clear();
  const sy = Math.floor(((f * 6 * s) % (H + 40 * s)) - 20 * s); // the scan line walks down the frame
  cv.rect(0, sy, W, t, color, 0.28); for (let k = 1; k <= 6; k++) cv.rect(0, sy - k * 3 * t, W, t, color, 0.04 * (7 - k) / 2);
  const placed = [], hit = (a) => placed.some(p => a[0] < p[0] + p[2] && p[0] < a[0] + a[2] && a[1] < p[1] + p[3] && p[1] < a[1] + a[3]);
  for (const b of boxes) {
    const x0 = Math.round(b.x0), y0 = Math.round(b.y0), x1 = Math.round(b.x1), y1 = Math.round(b.y1), bw = x1 - x0, bh = y1 - y0, L = Math.max(4 * s, Math.min(24 * s, Math.round(Math.min(bw, bh) / 4)));
    for (const [cx, cy, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) { cv.rect(dx > 0 ? cx : cx - L + t, dy > 0 ? cy : cy - t + 1, L, t, color, 0.95); cv.rect(dx > 0 ? cx : cx - t + 1, dy > 0 ? cy : cy - L + t, t, L, color, 0.95); }
    const mx = (x0 + x1) >> 1, my = (y0 + y1) >> 1; cv.rect(mx - 3 * s, my, 6 * s + t, t, color, 0.7); cv.rect(mx, my - 3 * s, t, 6 * s + t, color, 0.7);
    const idt = '#' + String(b.id).padStart(2, '0');
    let lx = x0, ly = y0 - 10 * s - 3 * s, full = false;
    if (labels) {
      const lines = [`${idt}  ${Math.round(b.speed)} PX/S`, `X ${Math.round((x0 + x1) / 2)}  Y ${Math.round((y0 + y1) / 2)}`, `F ${String(f).padStart(5, '0')}`];
      const lw = Math.max(...lines.map(l => cv.textW(l, s))) + 6 * s, lh = lines.length * 9 * s + 4 * s;
      lx = x0; ly = y0 - lh - 3 * s; if (ly < 0) ly = y1 + 3 * s; if (lx + lw > W) lx = W - lw;
      if (!hit([lx, ly, lw, lh])) { full = true; placed.push([lx, ly, lw, lh]); cv.rect(lx, ly, lw, lh, [0, 0, 0], 0.4); lines.forEach((l, i) => cv.text(l, lx + 3 * s, ly + 3 * s + i * 9 * s, s, color, i ? 0.8 : 1)); }
    }
    if (!full) { // no room for the readout (or --labels no): the id alone, where it does not cover another label
      const tw = cv.textW(idt, s) + 2 * s; let tx = x0, ty = Math.max(0, y0 - 10 * s); if (hit([tx, ty, tw, 9 * s])) ty = Math.min(H - 9 * s, y1 + 3 * s);
      if (!hit([tx, ty, tw, 9 * s])) { placed.push([tx, ty, tw, 9 * s]); cv.text(idt, tx, ty, s, color); }
    }
  }
  const fc = `F ${String(f).padStart(6, '0')}`, tk = `TRK ${String(boxes.length).padStart(2, '0')}${total ? ' / ' + total : ''}`;
  cv.text(tk, pad, pad, s, color, 0.9);
  cv.text(fc, W - pad - cv.textW(fc, s), H - pad - 7 * s, s, color, 0.9);
}
// RGBA -> PNG bytes (zlib from Node, no dependency)
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = b => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4), td = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4); len.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); };
export function png(W, H, rgba) {
  const raw = Buffer.alloc((W * 4 + 1) * H); for (let y = 0; y < H; y++) Buffer.from(rgba.buffer, rgba.byteOffset + y * W * 4, W * 4).copy(raw, y * (W * 4 + 1) + 1);
  const hd = Buffer.alloc(13); hd.writeUInt32BE(W, 0); hd.writeUInt32BE(H, 4); hd[8] = 8; hd[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', zlib.deflateSync(raw, { level: 3 })), chunk('IEND', Buffer.alloc(0))]);
}
// tracks (analysis pixels) -> per-frame boxes in output pixels, with speed in output px/s
export function framesOf(tracks, n, sx, sy, fps) {
  const per = Array.from({ length: n }, () => []);
  for (const t of tracks) {
    let v = 0;
    t.points.forEach((p, i) => {
      if (i) { const q = t.points[i - 1], d = Math.hypot((p.cx - q.cx) * sx, (p.cy - q.cy) * sy) * fps / Math.max(1, p.f - q.f); v = i === 1 ? d : 0.8 * v + 0.2 * d; }
      if (p.f < n) per[p.f].push({ id: t.id, x0: p.x0 * sx, y0: p.y0 * sy, x1: (p.x1 + 1) * sx, y1: (p.y1 + 1) * sy, cx: (p.cx + 0.5) * sx, cy: (p.cy + 0.5) * sy, speed: v, held: p.held });
    });
  }
  return per;
}

// ---- CLI ------------------------------------------------------------------------------------------------------------------
if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const argv = process.argv.slice(2), o = {}, pos = [];
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[++i]; else pos.push(argv[i]);
  const USE = 'node scripts/tracklook.mjs <clip.mp4> [--out tracked.mp4] [--boxes 6] [--look green|amber|white] [--labels yes|no] [--size WxH] [--json tracks.json]';
  if (pos[0] === 'test') {
    const ok = (c, t) => { if (!c) { console.error('FAIL ' + t); process.exit(1); } };
    const w = 80, h = 60, sq = (fr, x, y) => { for (let j = y; j < y + 7; j++) for (let i = x; i < x + 7; i++) fr[j * w + i] = 210; };
    const mov = Array.from({ length: 24 }, (_, k) => { const fr = new Uint8Array(w * h); for (let i = 0; i < fr.length; i++) fr[i] = 50 + (i * 7919 + k * 31) % 5; sq(fr, 3 + 2 * k, 6); sq(fr, 68, 50 - 2 * k); return fr; });
    const tr = track(background(mov, w, h).map(m => blobs(m, w, h)));
    ok(tr.length === 2, `two moving squares, two tracks (got ${tr.length})`);
    const right = tr.find(t => t.points.at(-1).cx - t.points[0].cx > 15), up = tr.find(t => t.points.at(-1).cy - t.points[0].cy < -15);
    ok(right && up && right.id !== up.id, 'one goes right, one goes up, each with its own id');
    ok(track(background(Array.from({ length: 10 }, () => new Uint8Array(w * h).fill(80)), w, h).map(m => blobs(m, w, h))).length === 0, 'a still clip has no tracks');
    const per = framesOf(tr, 24, 4, 4, 24); ok(per[12].length === 2 && per[12][0].speed > 100, 'boxes per frame with a speed');
    const cv = canvas(320, 240); drawFrame(cv, per[12], 12, { total: 2 }); let lit = 0; for (let i = 3; i < cv.px.length; i += 4) if (cv.px[i]) lit++;
    ok(lit > 200 && lit < 320 * 240 / 3, 'the overlay draws brackets and text on a clear background');
    const p = png(2, 1, new Uint8Array([255, 0, 0, 255, 0, 0, 0, 0])); ok(p.subarray(1, 4).toString() === 'PNG' && p.readUInt32BE(16) === 2, 'PNG header');
    console.log('tracklook self-test: ok'); process.exit(0);
  }
  const clip = pos[0];
  if (!clip) { console.error(USE); process.exit(1); }
  if (!fs.existsSync(clip)) { console.error(`No clip at ${clip}`); process.exit(1); }
  const FF = process.env.ODYSSEUS_FFMPEG || 'ffmpeg', FP = process.env.ODYSSEUS_FFPROBE || 'ffprobe';
  if (spawnSync(FF, ['-version']).error || spawnSync(FP, ['-version']).error) { console.error('tracklook needs ffmpeg and ffprobe: put them on PATH or set ODYSSEUS_FFMPEG and ODYSSEUS_FFPROBE'); process.exit(1); }
  const color = LOOKS[(o.look || 'green').toLowerCase()]; if (!color) { console.error(`No look "${o.look}": use green, amber or white`); process.exit(1); }
  const nb = +(o.boxes || 6); if (!(nb >= 1 && nb <= 50)) { console.error('--boxes takes 1 to 50'); process.exit(1); }
  const pr = spawnSync(FP, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate', '-of', 'json', clip], { encoding: 'utf8' });
  let V; try { V = JSON.parse(pr.stdout).streams[0]; } catch {} if (!V || !V.width) { console.error(`ffprobe found no picture in ${clip}`); process.exit(1); }
  const W = +V.width, H = +V.height, [fa, fb] = String(V.r_frame_rate || '30/1').split('/'), fps = (+fa / (+fb || 1)) || 30;
  let OW = W, OH = H; if (o.size) { const m = /^(\d+)x(\d+)$/i.exec(o.size); if (!m) { console.error('--size takes WxH, like 1080x1920'); process.exit(1); } OW = +m[1] & ~1; OH = +m[2] & ~1; }
  const aw = Math.min(160, W) & ~1, ah = Math.max(2, Math.round(aw * H / W / 2) * 2);
  const rd = spawnSync(FF, ['-v', 'error', '-i', clip, '-vf', `scale=${aw}:${ah}:flags=area,format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 2 ** 31 - 1 });
  const N = Math.floor((rd.stdout?.length || 0) / (aw * ah));
  if (!N) { console.error(`ffmpeg could not read frames from ${clip}`); process.exit(1); }
  const frames = Array.from({ length: N }, (_, k) => new Uint8Array(rd.stdout.buffer, rd.stdout.byteOffset + k * aw * ah, aw * ah));
  const tracks = track(background(frames, aw, ah).map(m => blobs(m, aw, ah)), { boxes: nb });
  const sx = OW / aw, sy = OH / ah, per = framesOf(tracks, N, sx, sy, fps);
  const base = clip.replace(/\.\w+$/, ''), out = o.out || base + '_tracked.mp4', dir = o.frames || out.replace(/\.\w+$/, '') + '_overlay';
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (/^o\d{5}\.png$/.test(f)) fs.rmSync(path.join(dir, f));
  const cv = canvas(OW, OH), labels = !/^(no|off|0|false)$/i.test(o.labels || 'yes');
  per.forEach((bx, f) => { drawFrame(cv, bx.slice(0, nb), f, { color, labels, total: tracks.length }); fs.writeFileSync(path.join(dir, `o${String(f).padStart(5, '0')}.png`), png(OW, OH, cv.px)); });
  if (o.json) fs.writeFileSync(o.json, JSON.stringify({ clip: path.basename(clip), fps, width: OW, height: OH, frames: N, tracks: tracks.map(t => ({ id: t.id, points: t.points.map(p => ({ f: p.f, t: +(p.f / fps).toFixed(3), x0: Math.round(p.x0 * sx), y0: Math.round(p.y0 * sy), x1: Math.round((p.x1 + 1) * sx), y1: Math.round((p.y1 + 1) * sy), held: p.held })) })) }, null, 1));
  const mx = spawnSync(FF, ['-v', 'error', '-y', '-i', clip, '-framerate', String(fps), '-i', path.join(dir, 'o%05d.png'), '-filter_complex', `[0:v]scale=${OW}:${OH},setsar=1[b];[b][1:v]overlay=0:0:shortest=1:format=auto,format=yuv420p[v]`, '-map', '[v]', '-map', '0:a?', '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-c:a', 'copy', out], { encoding: 'utf8' });
  if (mx.status) { console.error(`ffmpeg could not lay the overlay over the clip: ${(mx.stderr || '').trim().split('\n').pop()}`); process.exit(1); }
  console.log(`wrote ${out}: ${tracks.length} tracks over ${N} frames (overlay PNGs in ${dir}${o.json ? ', tracks in ' + o.json : ''})`);
}
