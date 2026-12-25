import './oops.js'; // plain-English errors
// ascii.mjs: a photo becomes an animated ASCII portrait, and a black hole bends a page of text, as film pages (window.film = { seconds, ready, draw(t) })
// that render.mjs records. Every frame is a pure function of t: seekable, the same seed gives the same motion, and with --loop yes frame 0 equals t = seconds.
// Each page also carries film.params (the settings a viewer can change) and film.set({...}), which applies them and redraws the current t.
//   node scripts/ascii.mjs make <photo.png|jpg> --out <folder> [--seconds 6] [--size 1080x1920] [--cols 120] [--charset classic|blocks|dense|custom:" .:-=+*#%@"]
//        [--color mono|photo|palette:"#bg,#fg"] [--motion none|breathe|scan|rain|glitch] [--loop yes] [--seed 1] [--exposure 1.7] [--weight bold|normal]      writes <folder>/film.html
//        --exposure (0.5 to 2) is a gain on glyph brightness with bolder midtone glyphs; it rolls off toward white, so highlights never clip
//        --weight bold draws heavier glyphs (bold plus a thin same-colour outline, about 1.3 times the ink), so a portrait reads on a phone
//        --cols defaults to 90 (phone-sized glyphs on a 1080-wide frame)
//   node scripts/ascii.mjs still <photo> --out art.png [--txt art.txt] [same flags] [--t 0]   one frame (the PNG needs Chrome or Edge; --txt alone needs nothing)
//   node scripts/ascii.mjs lens --text "<text or file>" --out <folder> [--mass 1] [--path "x,y>x,y"] [--seconds 8] [--size 1080x1920] [--cols 90] [--seed 1]
//        a page of text that a black hole moves across and bends (path points are fractions of the frame, 0,0 top left)
//   node scripts/ascii.mjs test   self-check on pictures it draws (adds a browser seek check when Chrome or Edge is here)
// Brightness to glyphs: on a dark ground (mono, photo, or a palette whose ground is darker than its ink) the glyphs are the light, so light areas get dense
// glyphs and dark areas sparse ones; on a light ground (a palette whose ground is lighter) the glyphs are ink, so dark areas get the dense glyphs.
// The renderer is the studio's own tone-to-glyph core (auto levels, local detail, its contrast curve, colour and glow) and its glyph motion, extracted into
// a clean page; its WebGL displacement warp and background separation (a model from a CDN) are left out. The lens is horizon's ray tracer ported to plain
// JavaScript, one ray per cell, without the letters it eats.
// Built from: Ethannju/ascii-portrait (MIT, code only; its demo pictures are not included), bundled at vendor/ascii-portrait
// Built from: SiddDevZ/horizon (MIT), bundled at vendor/horizon
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { decodePng } from './terrain.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const fail = m => { throw Error(m) };

// ---------- the core: pure functions, shared word for word by this script and the page (it is copied in with toString) ----------
export function core() {
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) };
  const bump = (x, a, b) => Math.sin(Math.PI * clamp((x - a) / (b - a)));
  const lerp = (a, b, t) => a + (b - a) * t;
  const TAU = Math.PI * 2;
  // light-to-dense; classic and dense are the studio's 19 and 27 levels
  const CHARSETS = { classic: ".,:'\"/rcxuasSPARmWB", dense: ".,'\"/rtzxYyausSA4KU8RmDNBWM", blocks: ' ░▒▓█' };
  const MOTIONS = ['none', 'breathe', 'scan', 'rain', 'glitch'];
  const mid = (v, a) => { const t = clamp(v); return t < 0.5 ? 0.5 * Math.pow(t * 2, a) : 1 - 0.5 * Math.pow((1 - t) * 2, a) };
  const hex = s => { const h = s.length === 4 ? s.replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3') : s; return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) };
  const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const seedHash = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v) };
  // the cell grid: the studio's cells are 1.4 times as tall as wide, the font 1.4375 times the width
  const grid = (W, H, cols) => { const cx = W / cols, cy = cx * 1.4, rows = Math.max(1, Math.floor(H / cy)); return { cols, rows, cx, cy, oy: (H - rows * cy) / 2, font: cx * 1.4375 } };
  // colour: mono and photo sit on black; a palette gives its own ground and ink
  function colors(color) {
    if (color === 'mono' || color === 'photo') return { bg: [0, 0, 0], fg: [255, 255, 255], light: false };
    const [bg, fg] = color.slice(8).split(',').map(hex); return { bg, fg, light: lum(bg) > lum(fg) };
  }
  // src: { w, h, rgb } already cropped to the frame's shape. o: { W, H, cols, chars, color }
  function build(src, o) {
    const g = grid(o.W, o.H, o.cols), { cols, rows } = g, n = cols * rows, glyphs = [...o.chars], N = glyphs.length, C = colors(o.color);
    const e = o.exposure ?? 1, expo = v => v * e / (1 + (e - 1) * v); // gain e at black, slope 1/e at white, f(1) = 1
    const R = new Float32Array(n), G = new Float32Array(n), Bl = new Float32Array(n), L = new Float32Array(n);
    const kx = src.w / o.W, ky = src.h / o.H;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { // box average of each cell
      const x0 = Math.min(src.w - 1, Math.floor(c * g.cx * kx)), x1 = Math.max(x0 + 1, Math.min(src.w, Math.floor((c + 1) * g.cx * kx)));
      const y0 = Math.min(src.h - 1, Math.floor((g.oy + r * g.cy) * ky)), y1 = Math.max(y0 + 1, Math.min(src.h, Math.floor((g.oy + (r + 1) * g.cy) * ky)));
      let sr = 0, sg = 0, sb = 0, k = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const p = (y * src.w + x) * 3; sr += src.rgb[p]; sg += src.rgb[p + 1]; sb += src.rgb[p + 2]; k++ }
      const i = r * cols + c; R[i] = sr / k; G[i] = sg / k; Bl[i] = sb / k; L[i] = (0.2126 * R[i] + 0.7152 * G[i] + 0.0722 * Bl[i]) / 255;
    }
    // auto levels from percentiles, so a stray highlight or deep noise does not waste the glyph range
    const sorted = Float32Array.from(L).sort(), pc = a => sorted[Math.max(0, Math.min(n - 1, Math.round((n - 1) * a)))];
    const black = pc(0.025), range = Math.max(0.16, pc(0.995) - black), tone = L.map(l => clamp((l - black) / range));
    const at = (x, y) => tone[Math.max(0, Math.min(rows - 1, y)) * cols + Math.max(0, Math.min(cols - 1, x))];
    const amount = 1 - 12 * 0.0032; // the studio's default contrast, -12
    const gi = new Int16Array(n), col = new Uint8ClampedArray(n * 3), alpha = new Float32Array(n), light = new Float32Array(n), height = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = i % cols, y = (i / cols) | 0, t = tone[i];
      const smooth = (at(x - 1, y - 1) + at(x + 1, y - 1) + at(x - 1, y + 1) + at(x + 1, y + 1) + (at(x, y - 1) + at(x - 1, y) + at(x + 1, y) + at(x, y + 1)) * 2 + t * 4) / 16;
      const edge = Math.min(1, Math.hypot((at(x + 1, y) - at(x - 1, y)) * 0.5, (at(x, y + 1) - at(x, y - 1)) * 0.5) * 4.2);
      const pit = Math.min(1, Math.max(0, smooth - t) * 5.5);
      const contrasted = mid(clamp(smooth + (t - smooth) * 1.16), amount), sh = clamp((contrasted - 0.7) / 0.3);
      const analyzed = Math.pow(contrasted - 0.045 * Math.sin(Math.PI * sh), 1.02);
      const l = clamp(mid(L[i], amount) * 0.8 + analyzed * 0.2);
      const density = C.light ? clamp(1 - l + edge * 0.07 + pit * 0.055) : clamp(l + edge * 0.07 - pit * 0.055);
      const grain = ((((x * 13 + y * 17) % 29) / 28) - 0.5) * 0.62; // the studio's fixed print grain
      gi[i] = Math.max(0, Math.min(N - 1, Math.round(density * (N - 1) + grain)));
      let rgb;
      if (o.color === 'photo') { // the studio's colour: hue from the photo, lightness from the curve, softer yellows, no chroma at black and white
        const cl = 0.2126 * R[i] + 0.7152 * G[i] + 0.0722 * Bl[i];
        const ym = clamp((Math.min(R[i], G[i]) - Bl[i]) / 90) * (0.35 + (1 - clamp(Math.abs(R[i] - G[i]) / 120)) * 0.65), yc = 1 - ym * 0.14;
        const cr = cl + (R[i] - cl) * yc, cg = cl + (G[i] - cl) * yc, cb = cl + (Bl[i] - cl) * yc, ol = 0.2126 * cr + 0.7152 * cg + 0.0722 * cb;
        const env = Math.pow(Math.sin(Math.PI * l), 0.72), tl = 255 * l;
        rgb = [tl + (cr - ol) * env, tl + (cg - ol) * env, tl + (cb - ol) * env];
      } else if (o.color === 'mono') rgb = [255 * l, 255 * l, 255 * l];
      else { const k = C.light ? 0.25 + 0.75 * density : l; rgb = C.bg.map((v, j) => v + (C.fg[j] - v) * expo(k)) }
      // exposure: a gain on glyph brightness that rolls off toward white, so 1 stays 1 and highlights never clip
      if (!o.color.startsWith('palette:')) rgb = rgb.map(v => 255 * expo(clamp(v / 255)));
      col[i * 3] = rgb[0]; col[i * 3 + 1] = rgb[1]; col[i * 3 + 2] = rgb[2];
      alpha[i] = C.light ? 1 : Math.min(1, 0.96 + Math.abs(l - 0.5) * 0.08 + Math.max(0, e - 1) * 0.08 * Math.sin(Math.PI * l)); light[i] = l; height[i] = smooth;
    }
    return { g, glyphs, gi, col, alpha, light, height, bg: C.bg, hi: C.light ? C.fg : [255, 255, 255], lightGround: C.light };
  }
  // the glyph and brightness of every cell at time t. o: { motion, seconds, loop, seed, strength }
  function frame(B, t, o) {
    const n = B.gi.length, gi = Int16Array.from(B.gi), m = new Float32Array(n).fill(1), glow = new Float32Array(n);
    const S = clamp((o.strength ?? 82) / 100); if (o.motion === 'none' || S <= 0) return { gi, m, glow };
    const P = o.loop ? o.seconds : 6, u = (((t / P) % 1) + 1) % 1, phase = u * TAU, sd = (o.seed || 0) * 13.37;
    const { cols, rows } = B.g, N = B.glyphs.length, top = N - 1, set = (i, d) => { gi[i] = Math.max(0, Math.min(top, B.gi[i] + d)) };
    // glitch: the studio's character tide, whole steps per loop so it closes
    const steps = Math.max(1, Math.round(P * 1000 / (420 - S * 120)));
    for (let i = 0; i < n; i++) {
      const x = i % cols, y = (i / cols) | 0, v = y / rows;
      if (o.motion === 'breathe') { // the studio's breathing light, plus a sparse glyph twinkle
        m[i] = 1 + (Math.sin(phase + v * 8) * 0.035 + Math.sin(phase + v * 5.4 + B.height[i] * 1.8) * 0.09) * S;
        if (B.light[i] < 0.12 || seedHash(x, y, 2.7 + sd) > 0.18 * (0.52 + S * 0.48)) continue;
        const pulse = Math.pow(Math.max(0, Math.sin(phase + seedHash(x, y, 8.3 + sd) * TAU)), 6.2) * 0.78; if (pulse < 0.22) continue;
        set(i, (seedHash(x, y, 14.1 + sd) > 0.5 ? 1 : -1) * (pulse > 0.76 ? 2 : 1)); glow[i] = pulse * 0.13 * S;
      } else if (o.motion === 'scan') { // one bright line sweeps down once a loop; glyphs in it step denser
        const d = Math.min(Math.abs(v - u), 1 - Math.abs(v - u)), band = Math.exp(-Math.pow(d / 0.035, 2)) * (0.7 + 0.3 * seedHash(x, y, 20.4 + sd));
        if (band < 0.02) continue; m[i] = 1 + band * 0.35 * S; glow[i] = band * 0.3 * S; if (band > 0.4 && B.light[i] > 0.05) set(i, band > 0.8 ? 2 : 1);
      } else if (o.motion === 'rain') { // columns of falling glyphs, each a whole number of laps per loop
        if (seedHash(x, 0, 7.3 + sd) > 0.35 + 0.3 * S) continue;
        const laps = 1 + Math.floor(seedHash(x, 0, 5.1 + sd) * 3), len = 6 + Math.floor(seedHash(x, 0, 9.9 + sd) * 10);
        const head = (((seedHash(x, 0, 6.2 + sd) + u * laps) % 1) * (rows + len)), d = head - y; if (d < 0 || d >= len) continue;
        const f = 1 - d / len; m[i] = 1 + f * 0.6 * S; glow[i] = (d < 1 ? 0.55 : f * 0.2) * S; set(i, Math.round(f * 2));
      } else if (o.motion === 'glitch') {
        const gate = seedHash(x, y, 2.7 + sd); if (B.light[i] < 0.08 || gate > 0.52) continue;
        const k = clamp(S * 1.18), breath = 0.58 + (0.5 + 0.5 * Math.sin(phase)) * 0.42, cx = Math.floor(x / 4), cy = Math.floor(y / 3);
        const local = u * steps + seedHash(cx, cy, 40.2 + sd) * 0.96, tick = Math.floor(local) % steps, prog = local - Math.floor(local);
        if (gate > (0.2 + breath * 0.32) * (0.68 + k * 0.32)) continue;
        const rp = Math.pow(Math.max(0, Math.sin(phase + seedHash(x, y, 8.3 + sd) * TAU)), 4.2);
        const ribbon = Math.pow(Math.max(0, Math.sin(y * 0.36 + x * 0.06 + Math.sin(y * 0.095 - phase) * 1.15 - phase * 2)), 3) * (0.58 + seedHash(x, y, 20.4 + sd) * 0.42);
        const burst = Math.pow(clamp((seedHash(cx, cy, tick + 48.2 + sd) - 0.56) / 0.44), 0.68) * breath;
        const pulse = Math.max(rp * 0.64 * breath, ribbon * breath, burst) * Math.pow(Math.sin(Math.PI * prog), 0.72); if (pulse < 0.035) continue;
        const dir = seedHash(x, y, tick + 66.7 + sd) > 0.5 ? 1 : -1, dist = 1 + Math.floor(seedHash(x, y, tick + 81.4 + sd) * (pulse > 0.7 ? 5 : 4));
        set(i, dir * dist); glow[i] = pulse * 0.22 * k;
      }
    }
    return { gi, m, glow };
  }
  const ink = (B, F, i) => {
    const k = F.m[i], w = F.glow[i], c = [0, 1, 2].map(j => { const v = Math.min(255, B.col[i * 3 + j] * k); return Math.round(v + (B.hi[j] - v) * w) });
    return `rgba(${c[0]},${c[1]},${c[2]},${Math.min(1, B.alpha[i] + w * 0.12).toFixed(3)})`;
  };
  const text = (B, F) => { const gi = F ? F.gi : B.gi, out = []; for (let r = 0; r < B.g.rows; r++) { let s = ''; for (let c = 0; c < B.g.cols; c++) s += B.glyphs[gi[r * B.g.cols + c]]; out.push(s) } return out.join('\n') + '\n' };

  // ---------- the lens: horizon's ray tracer, one ray per cell ----------
  const K = 17.5, CAM_D = 50, PAGE_D = 25, RIN = 3.0, ROUT = 9.5, RAMP = ' .:-=+*#%@';
  const THEME = { bg: [18, 17, 14], ink: [242, 241, 236], pink: [255, 43, 143] };
  // set like a book: printable ASCII only, indented paragraphs, a short text runs on as one long paragraph
  function typeset(src, cols, rows) {
    const clean = src.replace(/\r/g, '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s*[—–]\s*/g, ', ').replace(/…/g, '...').replace(/\t/g, ' ').replace(/[^\x20-\x7e\n]/g, '');
    let paras = clean.split(/\n\s*\n/).map(p => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
    const len = paras.join(' ').length; if (len && len < 900) paras = [Array(Math.ceil(cols * rows / len) + 1).fill(paras.join(' ')).join(' ')];
    const mx = Math.max(2, Math.round(cols * 0.045)), top = Math.max(1, Math.round(rows * 0.04)), bot = top, width = Math.max(8, cols - mx * 2), lines = [];
    for (let guard = 0; lines.length < rows && guard < 60 && paras.length; guard++) for (const [pi, p] of paras.entries()) {
      let line = pi === 0 && lines.length === 0 ? '' : '  ';
      for (let w of p.split(/ +/)) {
        while (w.length > width) { if (line.trim()) { lines.push(line); line = '' } lines.push(w.slice(0, width)); w = w.slice(width) }
        if (!line.trim()) line += w; else if (line.length + 1 + w.length <= width) line += ' ' + w; else { lines.push(line); line = w }
      }
      if (line) lines.push(line);
    }
    const page = new Uint8Array(cols * rows); let li = 0;
    for (let r = top; r < rows - bot && li < lines.length; r++, li++) for (let i = 0; i < lines[li].length && mx + i < cols; i++) page[r * cols + mx + i] = lines[li].charCodeAt(i) - 32;
    return { page, box: [mx, top, cols - mx, rows - bot] };
  }
  const fract = v => v - Math.floor(v);
  const hash2 = (x, y) => { let px = fract(x * 123.34), py = fract(y * 456.21); const d = px * (px + 45.32) + py * (py + 45.32); px += d; py += d; return fract(px * py) };
  const h3 = (x, y, z) => { x = fract(x * 0.3183099 + 0.1) * 17; y = fract(y * 0.3183099 + 0.1) * 17; z = fract(z * 0.3183099 + 0.1) * 17; return fract(x * y * z * (x + y + z)) };
  const vnoise = (x, y, z) => {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z); let fx = x - ix, fy = y - iy, fz = z - iz;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz); const H = (a, b, c) => h3(ix + a, iy + b, iz + c);
    return lerp(lerp(lerp(H(0, 0, 0), H(1, 0, 0), fx), lerp(H(0, 1, 0), H(1, 1, 0), fx), fy), lerp(lerp(H(0, 0, 1), H(1, 0, 1), fx), lerp(H(0, 1, 1), H(1, 1, 1), fx), fy), fz);
  };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len3 = a => Math.hypot(a[0], a[1], a[2]);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // where the hole is at t: along the path's points, eased at both ends
  function holeAt(pts, t, seconds) {
    const u = ss(0, 1, clamp(t / seconds)), segs = []; let total = 0;
    for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(d); total += d }
    if (!total) return pts[0].slice(); let want = u * total;
    for (let i = 0; i < segs.length; i++) { if (want <= segs[i] || i === segs.length - 1) { const f = segs[i] ? clamp(want / segs[i]) : 0; return [lerp(pts[i][0], pts[i + 1][0], f), lerp(pts[i][1], pts[i + 1][1], f)] } want -= segs[i] }
  }
  // o: { W, H, cols, page, box, mass, path, seconds, seed, accent } -> per cell: glyph code, tone, pink, kind
  function lens(t, o) {
    const cw = o.W / o.cols, ch = cw * 13 / 11, cols = o.cols, rows = Math.max(1, Math.floor(o.H / ch)), gw = cols * cw, gh = rows * ch, unit = Math.min(gw * (gh > gw ? 1.12 : 1), gh);
    const S = 0.45 * o.mass, I = { m: ss(0.42, 2.05, t), disk: ss(0.8, 1.55, t), rout: lerp(RIN + 0.6, ROUT, ss(0.85, 2.35, t)), flash: 1 + 0.4 * bump(t, 1.85, 3.0), dot: ss(0.28, 0.42, t) * (1 - ss(0.95, 1.35, t)) };
    const rs = S * I.m, hp = holeAt(o.path, t, o.seconds), hx = (hp[0] - 0.5) * gw / unit, hy = -(hp[1] - 0.5) * gh / unit;
    const tilt = 9 * Math.PI / 180, roll = -0.09, rz = v => [v[0] * Math.cos(roll) - v[1] * Math.sin(roll), v[0] * Math.sin(roll) + v[1] * Math.cos(roll), v[2]];
    const N = rz([0, Math.cos(tilt), -Math.sin(tilt)]), U = rz([1, 0, 0]), V = cross(N, U);
    const diskW = I.disk, rin = RIN * rs, rout = I.rout * rs, spinT = t, bright = I.flash, thE2 = r => 2 * r * PAGE_D * CAM_D / (K * K * (CAM_D + PAGE_D));
    const thetaE = Math.sqrt(thE2(rs)), lensK = ss(0.05, 0.6, rs / Math.max(S, 0.01)), tE = Math.sqrt(thE2(Math.max(rs, 0.02))), tap0 = tE, tap1 = tE * 0.38 + 0.015;
    const dotX = Math.floor((gw / 2 + hx * unit) / cw), dotY = Math.floor((gh / 2 - hy * unit) / ch), salt = (o.seed || 0) * 0.731;
    const diskAt = (x, dir) => {
      const rr = len3(x); if (rr < rin * 0.9 || rr > rout) return 0;
      const rn = rr / rs, a2 = Math.atan2(dot(x, V), dot(x, U)) - ((2.4 * Math.pow(rn, -1.5) * spinT) % TAU), c = [Math.cos(a2) * 1.6, Math.sin(a2) * 1.6, rn * 1.25];
      const nz = vnoise(c[0], c[1], c[2]) * 0.5 + vnoise(c[0] * 2 + 7, c[1] * 2 + 7, c[2] * 3.4 + 7) * 0.32 + vnoise(c[0] * 4 + 13, c[1] * 4 + 13, c[2] * 8 + 13) * 0.18;
      const bands = 0.12 + 1.45 * ss(0.34, 0.8, nz), prof = Math.pow(rin / rr, 1.5) * ss(rin * 0.9, rin * 1.15, rr) * (1 - ss(rout * 0.42, rout, rr));
      const vd = cross(N, x), vl = len3(vd) || 1, beta = clamp(Math.sqrt(0.5 / Math.max(rn - 1, 0.4)), 0, 0.55);
      const dop = Math.sqrt(1 - beta * beta) / (1 - beta * dot(vd, dir) / vl), grav = Math.sqrt(Math.max(1 - 1 / rn, 0.05));
      return 2.6 * prof * bands * Math.pow(dop * grav, 2);
    };
    const trace = (qx, qy) => { // light bent around the hole: em disk light, hp how much page shows, off where the ray lands, ring, cap (fell in)
      const R = { em: 0, hp: 1, ox: 0, oy: 0, ring: 0, cap: 0 }; if (rs < 1e-4) return R;
      const ro = [0, 0, -CAM_D], rl = Math.hypot(qx * K / CAM_D, qy * K / CAM_D, 1), rd = [qx * K / CAM_D / rl, qy * K / CAM_D / rl, 1 / rl];
      let p = ro.slice(), v = rd.slice(); const hc = cross(p, v), k = 1.5 * rs * dot(hc, hc); let tr = 1, rmin = 1e3; R.hp = 0;
      for (let i = 0; i < 220; i++) {
        const r = len3(p); rmin = Math.min(rmin, r); if (r < rs) { tr = 0; R.cap = 1; break }
        const dt = clamp(0.065 * r, 0.04 * rs, 4), r5 = r ** 5, a = p.map(c => -k * c / r5), pn = p.map((c, j) => c + v[j] * dt + 0.5 * a[j] * dt * dt);
        const rn = len3(pn), rn5 = rn ** 5, an = pn.map(c => -k * c / rn5); v = v.map((c, j) => c + 0.5 * (a[j] + an[j]) * dt);
        const s0 = dot(p, N), s1 = dot(pn, N);
        if (diskW > 0 && s0 * s1 <= 0 && s0 !== s1) {
          const f = s0 / (s0 - s1), x = p.map((c, j) => lerp(c, pn[j], f)), vl = len3(v) || 1, e = diskAt(x, v.map(c => -c / vl)) * diskW * bright;
          R.em += tr * e; tr *= 1 - clamp(e * 0.45, 0, 0.94); if (tr < 0.02) break;
        }
        if (pn[2] >= PAGE_D) {
          const f = (PAGE_D - p[2]) / (pn[2] - p[2]), x = [lerp(p[0], pn[0], f), lerp(p[1], pn[1], f)], s = (PAGE_D - ro[2]) / rd[2], x0 = [rd[0] * s, rd[1] * s];
          R.ox = (x[0] - x0[0]) * CAM_D / (K * (CAM_D + PAGE_D)); R.oy = (x[1] - x0[1]) * CAM_D / (K * (CAM_D + PAGE_D)); R.hp = tr; break;
        }
        p = pn; if (rn > CAM_D * 1.7) break;
      }
      R.ring = diskW * 0.7 * Math.exp(-Math.pow((rmin / rs - 1.53) / 0.045, 2)); return R;
    };
    const n = cols * rows, glyph = new Uint8Array(n), tone = new Float32Array(n), pink = new Uint8Array(n), kind = new Uint8Array(n);
    const STAR = 10, ramp = [...RAMP].map(c => c.charCodeAt(0) - 32);
    for (let row = 0; row < rows; row++) for (let cx = 0; cx < cols; cx++) {
      const i = row * cols + cx, hc = hash2(cx + 17 + salt, row + 17);
      let qx = (cx * cw + cw * 0.5 - gw * 0.5) / unit, qy = -((row * ch + ch * 0.5 - gh * 0.5) / unit); qx -= hx; qy -= hy;
      const T = trace(qx, qy), lc = 1 - Math.exp(-1.6 * (T.em + T.ring)), rq = Math.hypot(qx, qy), rqr = rq * K;
      let m = lc, tn = lc, pg = 0, pageT = 0;
      const inBox = cx >= o.box[0] && row >= o.box[1] && cx < o.box[2] && row < o.box[3];
      if (T.hp > 0.03 && inBox) {
        const tap = Math.exp(-Math.pow(Math.max(rq - tap0, 0) / tap1, 2)), px = Math.floor(cx + 0.5 + T.ox * tap * unit / cw), py = Math.floor(row + 0.5 - T.oy * tap * unit / ch);
        if (px >= 0 && py >= 0 && px < cols && py < rows && o.page[py * cols + px]) {
          pg = o.page[py * cols + px];
          const ringB = thetaE > 0 ? Math.exp(-Math.pow((rq / thetaE - 1.05) / 0.55, 2)) : 0, glow = 0.16 * diskW * Math.exp(-rqr / (rs * 7 || 1));
          pageT = (lerp(0.4, 1, 0.8 * ringB * lensK) + glow) * Math.min(1, T.hp * 1.15 + 0.05);
        }
      }
      let gi = 0, outT = 0, pk = 0, kd = 0;
      if (T.cap > 0.5 && lc < 0.3) { m = 0; pg = 0 }
      if (m > 0.07 && tn > 0.04) { gi = ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(tn * (ramp.length - 1) + 0.5 + (hc - 0.5) * 0.3)))]; outT = tn; pk = T.em > 3 && hc > 0.3 ? 1 : 0 }
      if (gi === 0 && pg > 0) { gi = pg; outT = Math.max(pageT, lc); pk = 0; kd = 1 }
      if (I.dot > 0 && cx === dotX && row === dotY) { gi = STAR; pk = 1; outT = I.dot; kd = 0 }
      glyph[i] = gi; tone[i] = clamp(outT); pink[i] = o.accent === false ? 0 : pk; kind[i] = kd;
    }
    return { cols, rows, cw, ch, glyph, tone, pink, kind, hole: [hx, hy] };
  }
  const lensInk = (L, i) => {
    const c = L.pink[i] ? THEME.pink : THEME.ink, t = L.tone[i], k = L.pink[i] ? Math.max(t, 0.6) : L.kind[i] ? t : 0.3 + 0.7 * ss(0, 0.85, t);
    return `rgb(${THEME.bg.map((v, j) => Math.round(v + (c[j] - v) * k)).join(',')})`;
  };
  return { CHARSETS, MOTIONS, grid, build, frame, ink, text, typeset, lens, lensInk, holeAt, THEME, hex };
}
const C = core();

// ---------- flags ----------
const KNOWN = { make: 'out seconds size cols charset color motion loop seed exposure weight', still: 'out txt seconds size cols charset color motion loop seed exposure weight t', lens: 'text out mass path seconds size cols seed' };
function flags(argv, cmd) {
  const a = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) { a._.push(argv[i]); continue }
    const k = argv[i].slice(2); if (!KNOWN[cmd].split(' ').includes(k)) fail(`unknown flag --${k} for ${cmd} (it takes ${KNOWN[cmd].split(' ').map(x => '--' + x).join(' ')})`);
    if (argv[i + 1] === undefined) fail(`--${k} needs a value`); a[k] = argv[++i];
  }
  return a;
}
const unq = s => String(s).replace(/^["']|["']$/g, '');
const num = (a, k, def, lo, hi, whole) => { if (a[k] === undefined) return def; const v = Number(a[k]); if (!Number.isFinite(v) || v < lo || v > hi || (whole && !Number.isInteger(v))) fail(`--${k} must be a ${whole ? 'whole ' : ''}number from ${lo} to ${hi}, not ${a[k]}`); return v };
export function options(a, kind = 'portrait') {
  const size = String(a.size || '1080x1920'), sm = /^(\d+)x(\d+)$/.exec(size); if (!sm || +sm[1] < 64 || +sm[2] < 64 || +sm[1] > 7680 || +sm[2] > 7680) fail(`--size must be WIDTHxHEIGHT in pixels, like 1080x1920, not ${size}`);
  const o = { W: +sm[1], H: +sm[2], seconds: num(a, 'seconds', kind === 'lens' ? 8 : 6, 0.5, 600), seed: num(a, 'seed', 1, 0, 1e9, true) };
  if (kind === 'lens') {
    o.cols = num(a, 'cols', 90, 16, 400, true); o.mass = num(a, 'mass', 1, 0, 4);
    const ps = unq(a.path || '0.15,0.3>0.85,0.7'); if (!/^\s*-?[\d.]+\s*,\s*-?[\d.]+(\s*>\s*-?[\d.]+\s*,\s*-?[\d.]+)*\s*$/.test(ps)) fail(`--path must be points like "0.2,0.3>0.8,0.7" (fractions of the frame), not ${ps}`);
    o.path = ps.split('>').map(p => p.split(',').map(Number)); if (o.path.flat().some(v => !Number.isFinite(v) || v < -0.5 || v > 1.5)) fail(`--path points must be fractions of the frame between -0.5 and 1.5, not ${ps}`);
    if (o.path.length === 1) o.path.push(o.path[0].slice());
    if (a.text === undefined || !String(a.text).trim()) fail('--text needs the words for the page, or a text file');
    const tf = unq(a.text); o.text = fs.existsSync(tf) && fs.statSync(tf).isFile() ? fs.readFileSync(tf, 'utf8') : tf; if (!o.text.trim()) fail('--text is empty');
    return o;
  }
  o.cols = num(a, 'cols', 90, 8, 600, true);
  const cs = unq(a.charset || 'classic'); if (cs.startsWith('custom:')) { o.chars = cs.slice(7); if ([...o.chars].length < 2) fail('--charset custom: needs at least two glyphs, light to dense, like custom:" .:-=+*#%@"') }
  else if (C.CHARSETS[cs]) o.chars = C.CHARSETS[cs]; else fail(`--charset must be classic, blocks, dense or custom:"<glyphs light to dense>", not ${cs}`);
  o.charset = cs;
  const co = unq(a.color || 'mono'); if (co.startsWith('palette:')) { const p = unq(co.slice(8)).split(','); if (p.length !== 2 || !p.every(x => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(x.trim()))) fail(`--color palette: needs two colours "#ground,#ink", like palette:"#f4efe6,#1a1714", not ${co.slice(8)}`); o.color = 'palette:' + p.map(x => x.trim().toLowerCase()).join(',') }
  else if (co === 'mono' || co === 'photo') o.color = co; else fail(`--color must be mono, photo or palette:"#ground,#ink", not ${co}`);
  o.motion = String(a.motion || 'breathe'); if (!C.MOTIONS.includes(o.motion)) fail(`--motion must be ${C.MOTIONS.join(', ')}, not ${o.motion}`);
  const lp = String(a.loop || 'yes'); if (!/^(yes|no)$/.test(lp)) fail(`--loop must be yes or no, not ${lp}`); o.loop = lp === 'yes';
  o.strength = 82; o.exposure = num(a, 'exposure', 1.7, 0.5, 2);
  o.weight = String(a.weight || 'bold'); if (!/^(bold|normal)$/.test(o.weight)) fail(`--weight must be bold or normal, not ${o.weight}`);
  return o;
}

// ---------- pictures ----------
function ffmpegPath() {
  const e = process.env.ODYSSEUS_FFMPEG; if (e && fs.existsSync(e)) return e;
  try { return spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0 ? 'ffmpeg' : null } catch { return null }
}
// RGB from a PNG, or a JPG or WebP through ffmpeg (the same way as shopcheck.mjs)
export function readPhoto(file) {
  if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) fail(`no photo at ${file || '(none given)'}: give a PNG or JPG`);
  let buf = fs.readFileSync(file);
  if (!(buf.length > 8 && buf[0] === 137 && buf[1] === 80 && buf[2] === 78 && buf[3] === 71)) {
    const ff = ffmpegPath(); if (!ff) fail(`${path.basename(file)} is not a PNG: ffmpeg is needed for JPG and WebP (install it, or save the photo as PNG)`);
    const tmp = path.join(os.tmpdir(), `ascii-${process.pid}-${Date.now()}.png`);
    const q = spawnSync(ff, ['-y', '-v', 'error', '-i', file, '-frames:v', '1', '-pix_fmt', 'rgb24', tmp]);
    if (q.status !== 0 || !fs.existsSync(tmp)) fail(`ffmpeg could not read ${path.basename(file)}: save it as a PNG`);
    buf = fs.readFileSync(tmp); fs.rmSync(tmp, { force: true });
  }
  let p; try { p = decodePng(buf) } catch (e) { fail(`${path.basename(file)} could not be read (${e.message})`) }
  const { width: w, height: h, channels: ch, depth, data } = p, s = depth === 16 ? 8 : 0, rgb = new Uint8Array(w * h * 3);
  for (let i = 0; i < w * h; i++) { const g = k => data[i * ch + k] >> s; const a = ch === 4 ? g(3) / 255 : ch === 2 ? g(1) / 255 : 1; for (let k = 0; k < 3; k++) rgb[i * 3 + k] = Math.round((ch <= 2 ? g(0) : g(k)) * a) }
  return { w, h, rgb };
}
// crop the photo to the frame's shape (centred, like the studio's cover fit) and scale it to a quarter of the frame: the page samples cells from this
export function fitPhoto(src, W, H) {
  const w = Math.max(16, Math.round(W / 4)), h = Math.max(16, Math.round(H / 4)), s = Math.max(w / src.w, h / src.h), cw = w / s, chh = h / s, x0 = (src.w - cw) / 2, y0 = (src.h - chh) / 2, rgb = new Uint8Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { // box average over the source pixels each work pixel covers
    const sx0 = Math.floor(x0 + x / s), sx1 = Math.max(sx0 + 1, Math.floor(x0 + (x + 1) / s)), sy0 = Math.floor(y0 + y / s), sy1 = Math.max(sy0 + 1, Math.floor(y0 + (y + 1) / s));
    let r = 0, g = 0, b = 0, k = 0;
    for (let yy = Math.max(0, sy0); yy < Math.min(src.h, sy1); yy++) for (let xx = Math.max(0, sx0); xx < Math.min(src.w, sx1); xx++) { const p = (yy * src.w + xx) * 3; r += src.rgb[p]; g += src.rgb[p + 1]; b += src.rgb[p + 2]; k++ }
    const q = (y * w + x) * 3; rgb[q] = k ? r / k : 0; rgb[q + 1] = k ? g / k : 0; rgb[q + 2] = k ? b / k : 0;
  }
  return { w, h, rgb };
}

// ---------- the settings a viewer can change (film.params) ----------
export function params(kind, o) {
  if (kind === 'lens') return [
    { name: 'mass', label: 'Mass', type: 'number', min: 0, max: 4, step: 0.05, value: o.mass, live: true },
    { name: 'path', label: 'Path (x,y>x,y)', type: 'text', value: o.path.map(p => p.join(',')).join('>'), live: true },
    { name: 'text', label: 'Text', type: 'text', value: o.text, live: true },
    { name: 'cols', label: 'Columns', type: 'number', min: 16, max: 400, step: 1, value: o.cols, live: true },
    { name: 'accent', label: 'Pink accent', type: 'bool', value: true, live: true }];
  return [
    { name: 'cols', label: 'Columns', type: 'number', min: 8, max: 600, step: 1, value: o.cols, live: true },
    { name: 'charset', label: 'Glyphs', type: 'choice', options: ['classic', 'dense', 'blocks', ...(o.charset.startsWith('custom:') ? [o.charset] : [])], value: o.charset, live: true },
    { name: 'color', label: 'Colour', type: 'choice', options: ['mono', 'photo', ...(o.color.startsWith('palette:') ? [o.color] : ['palette:#f4efe6,#1a1714'])], value: o.color, live: true },
    { name: 'motion', label: 'Motion', type: 'choice', options: C.MOTIONS, value: o.motion, live: true },
    { name: 'exposure', label: 'Exposure', type: 'number', min: 0.5, max: 2, step: 0.05, value: o.exposure ?? 1.7, live: true },
    { name: 'weight', label: 'Glyph weight', type: 'choice', options: ['bold', 'normal'], value: o.weight || 'bold', live: true }];
}
// a patch from film.set, checked the same way as the flags; returns the new options
export function apply(kind, o, patch) {
  const n = { ...o };
  for (const [k, v] of Object.entries(patch || {})) {
    const p = params(kind, o).find(x => x.name === k); if (!p) throw Error(`no setting called ${k}`);
    if (p.type === 'number') { const x = Number(v); if (!Number.isFinite(x) || x < p.min || x > p.max) throw Error(`${k} must be from ${p.min} to ${p.max}`); n[k] = p.step === 1 ? Math.round(x) : x }
    else if (p.type === 'bool') n[k] = !!v;
    else if (k === 'charset') { const c = String(v); if (c.startsWith('custom:') && [...c.slice(7)].length > 1) n.chars = c.slice(7); else if (C.CHARSETS[c]) n.chars = C.CHARSETS[c]; else throw Error(`unknown charset ${c}`); n.charset = c }
    else if (k === 'color') { const c = String(v); if (!(c === 'mono' || c === 'photo' || /^palette:#[0-9a-f]{3,6},#[0-9a-f]{3,6}$/i.test(c))) throw Error(`unknown colour ${c}`); n.color = c }
    else if (k === 'motion') { if (!C.MOTIONS.includes(v)) throw Error(`unknown motion ${v}`); n.motion = v }
    else if (k === 'path') { const pts = String(v).split('>').map(p => p.split(',').map(Number)); if (!pts.length || pts.some(p => p.length !== 2 || p.some(q => !Number.isFinite(q)))) throw Error('path must be like 0.2,0.3>0.8,0.7'); n.path = pts.length === 1 ? [pts[0], pts[0]] : pts }
    else if (k === 'weight') { if (!/^(bold|normal)$/.test(v)) throw Error(`weight must be bold or normal`); n.weight = v }
    else n[k] = String(v);
  }
  return n;
}

// ---------- the film page ----------
const FONT = '"Consolas", "DejaVu Sans Mono", "Menlo", "Courier New", monospace';
function pageHtml(kind, o, src) {
  const data = { kind, o, src: src ? { w: src.w, h: src.h, b64: Buffer.from(src.rgb).toString('base64') } : null, params: params(kind, o) };
  const bg = kind === 'lens' ? '#12110e' : '#000';
  return `<!doctype html>
<html><head><meta charset="utf-8"><title>ASCII ${kind === 'lens' ? 'lens' : 'portrait'}</title>
<!-- made by Odysseus scripts/ascii.mjs. Built from: Ethannju/ascii-portrait (MIT, code only) and SiddDevZ/horizon (MIT) -->
<style>html,body{margin:0;background:${bg};overflow:hidden}canvas{display:block}</style></head>
<body><canvas id="c" width="${o.W}" height="${o.H}"></canvas>
<script>
const CORE = (${core.toString()})();
const PARAMS_OF = ${params.toString()};
const APPLY = ${apply.toString()};
const DATA = ${JSON.stringify(data)};
const KIND = DATA.kind, FONT = ${JSON.stringify(FONT)};
const C = CORE, params = (k, o) => PARAMS_OF(k, o);
const cv = document.getElementById('c'), x = cv.getContext('2d');
let O = DATA.o, B = null, glowCv = null, page = null, lastT = 0;
const SRC = DATA.src ? { w: DATA.src.w, h: DATA.src.h, rgb: Uint8Array.from(atob(DATA.src.b64), c => c.charCodeAt(0)) } : null;
function rebuild() {
  if (KIND === 'lens') { const g = C.lens(0, { ...O, page: new Uint8Array(1), box: [0, 0, 0, 0], mass: 0 }); page = C.typeset(O.text, g.cols, g.rows); return }
  B = C.build(SRC, O);
  glowCv = null; if (B.lightGround) return; // the studio's soft glow under the brightest glyphs, dark grounds only
  glowCv = document.createElement('canvas'); glowCv.width = O.W; glowCv.height = O.H; const gx = glowCv.getContext('2d');
  gx.font = (O.weight !== 'normal' ? '700 ' : '400 ') + B.g.font + 'px ' + FONT; gx.textAlign = 'center'; gx.textBaseline = 'middle';
  for (let i = 0; i < B.gi.length; i++) { const h = Math.max(0, Math.min(1, (B.light[i] - 0.76) / 0.22)); if (h <= 0.01) continue;
    gx.fillStyle = 'rgba(' + B.col[i * 3] + ',' + B.col[i * 3 + 1] + ',' + B.col[i * 3 + 2] + ',' + (h * 0.32) + ')';
    gx.fillText(B.glyphs[B.gi[i]], Math.round((i % B.g.cols + 0.5) * B.g.cx), Math.round(B.g.oy + (((i / B.g.cols) | 0) + 0.5) * B.g.cy)) }
}
function paintPortrait(t) {
  const F = C.frame(B, t, O), g = B.g;
  x.globalAlpha = 1; x.filter = 'none'; x.fillStyle = 'rgb(' + B.bg.join(',') + ')'; x.fillRect(0, 0, O.W, O.H);
  if (glowCv) { x.globalAlpha = 0.18; x.filter = 'blur(2.4px)'; x.drawImage(glowCv, 0, 0); x.filter = 'none'; x.globalAlpha = 1 }
  // bold: the bold face plus a thin outline in the glyph's own colour, about 1.3 times the ink of the studio's 600 weight
  const bold = O.weight !== 'normal'; x.font = (bold ? '700 ' : '400 ') + g.font + 'px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = g.font * 0.055;
  for (let i = 0; i < F.gi.length; i++) { const ch = B.glyphs[F.gi[i]]; if (ch === ' ') continue; const ink = C.ink(B, F, i), X = Math.round((i % g.cols + 0.5) * g.cx), Y = Math.round(g.oy + (((i / g.cols) | 0) + 0.5) * g.cy);
    x.fillStyle = ink; x.fillText(ch, X, Y); if (bold) { x.strokeStyle = ink; x.strokeText(ch, X, Y) } }
  return F;
}
function paintLens(t) {
  const L = C.lens(t, { ...O, page: page.page, box: page.box });
  x.fillStyle = 'rgb(' + C.THEME.bg.join(',') + ')'; x.fillRect(0, 0, O.W, O.H);
  const oy = (O.H - L.rows * L.ch) / 2; x.font = (L.cw * 1.62).toFixed(2) + 'px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let i = 0; i < L.glyph.length; i++) { if (!L.glyph[i]) continue; x.fillStyle = C.lensInk(L, i);
    x.fillText(String.fromCharCode(32 + L.glyph[i]), Math.round((i % L.cols + 0.5) * L.cw), Math.round(oy + (((i / L.cols) | 0) + 0.5) * L.ch)) }
  return L;
}
let last = null;
window.film = {
  seconds: ${o.seconds},
  ready: document.fonts.ready.then(() => { rebuild(); return true }),
  draw(t) { lastT = t; last = KIND === 'lens' ? paintLens(t) : paintPortrait(t); },
  params: DATA.params,
  set(patch) { O = APPLY(KIND, O, patch); for (const p of window.film.params) if (p.name in patch) p.value = patch[p.name]; rebuild(); window.film.draw(lastT); return Promise.resolve(true) },
  state() { return KIND === 'lens' ? { kind: KIND, cols: last && last.cols, rows: last && last.rows, mass: O.mass, hole: last && last.hole } : { kind: KIND, cols: B.g.cols, rows: B.g.rows, charset: O.charset, color: O.color, motion: O.motion, text: C.text(B) } }
};
</script></body></html>
`;
}
// apply() and params() are copied into the page by toString: they may only use C (the page has its own C) and plain JavaScript

// ---------- commands ----------
function make(kind, o, src, out) {
  fs.mkdirSync(out, { recursive: true }); const f = path.join(out, 'film.html');
  fs.writeFileSync(f, pageHtml(kind, o, src)); return f;
}
const renderCmd = (f, o) => `node "${path.join(here, 'render.mjs')}" "${f}" "${path.join(path.dirname(f), kind2name(f))}" --shape ${o.W}x${o.H} --fps 24`;
const kind2name = () => 'film.mp4';
async function shoot(file, o, t, png) { // one frame to a PNG through Chrome or Edge
  const { openPage, findBrowser } = await import('./browser.mjs'); if (!findBrowser()) fail('the PNG needs Chrome or Edge (or set CHROME); --txt alone needs no browser');
  const b = await openPage(pathToFileURL(path.resolve(file)).href, o.W, o.H);
  try { await b.run(`Promise.resolve(film.ready).then(() => film.draw(${+t})).then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(1)))))`); fs.writeFileSync(png, await b.shot()); if (b.errors.length) fail('page error: ' + b.errors[0]) } finally { await b.close() }
}

async function selfTest() {
  let pass = 0, bad = 0; const T = (name, f) => { let ok = false, why = ''; try { ok = !!f() } catch (e) { why = ' (' + e.message + ')' } ok ? pass++ : bad++; console.log((ok ? 'ok   ' : 'FAIL ') + name + why) };
  // a picture drawn here: the left half dark, the right half light, and a light face oval in the middle of a dark frame
  const halves = (w, h) => { const rgb = new Uint8Array(w * h * 3); for (let i = 0; i < w * h; i++) { const v = i % w < w / 2 ? 18 : 232; rgb.fill(v, i * 3, i * 3 + 3) } return { w, h, rgb } };
  const base = options({ size: '540x960', cols: '60' }), src = fitPhoto(halves(400, 700), base.W, base.H);
  const avg = (B, left) => { let s = 0, k = 0; for (let i = 0; i < B.gi.length; i++) { const c = i % B.g.cols; if (left ? c < B.g.cols / 2 - 2 : c > B.g.cols / 2 + 2) { s += B.gi[i]; k++ } } return s / k };
  const dark = C.build(src, base), pal = C.build(src, { ...base, color: 'palette:#f4efe6,#1a1714' });
  T('on a dark ground the light half gets the dense glyphs (glyphs are the light)', () => avg(dark, false) > avg(dark, true) + 10);
  T('on a light ground the mapping inverts: the dark half gets the dense glyphs (glyphs are ink)', () => avg(pal, true) > avg(pal, false) + 10);
  T('the densest glyph of the classic set is used for the light half', () => text(dark).includes('B') || text(dark).includes('W'));
  function text(B) { return C.text(B) }
  const g80 = C.build(fitPhoto(halves(300, 500), 1080, 1920), options({ cols: '80' }));
  T('--cols 80 at 1080x1920 gives 80 columns and floor(1920 / (13.5 * 1.4)) = 101 rows', () => g80.g.cols === 80 && g80.g.rows === 101 && g80.gi.length === 80 * 101);
  for (const cs of ['classic', 'dense', 'blocks', 'custom: .:-=+*#%@']) { const B = C.build(src, options({ size: '540x960', cols: '37', charset: cs })), L = C.text(B).replace(/\n$/, '').split('\n'); T(`text output with ${cs.split(':')[0]}: ${B.g.rows} lines, every one 37 glyphs wide`, () => L.length === B.g.rows && L.every(l => [...l].length === 37)) }
  const same = (a, b) => a.gi.every((v, i) => v === b.gi[i]) && a.m.every((v, i) => v === b.m[i]) && a.glow.every((v, i) => v === b.glow[i]);
  for (const motion of ['breathe', 'scan', 'rain', 'glitch']) {
    const o = { ...base, motion }, F = t => C.frame(dark, t, o);
    T(`${motion}: the same seed gives the same motion, another seed different motion`, () => same(F(1.3), F(1.3)) && !same(F(1.3), C.frame(dark, 1.3, { ...o, seed: 2 })));
    T(`${motion}: the loop closes (t = 0 equals t = seconds) and moves in between`, () => same(F(0), F(o.seconds)) && same(F(0.5), F(o.seconds + 0.5)) && !same(F(0), F(o.seconds / 3)));
  }
  T('motion none leaves every glyph as the still', () => same(C.frame(dark, 2, { ...base, motion: 'none' }), { gi: dark.gi, m: new Float32Array(dark.gi.length).fill(1), glow: new Float32Array(dark.gi.length) }));
  { // exposure: brighter on average, and the brightest 1% keeps its detail instead of flattening at white
    const ramp = (w, h) => { const rgb = new Uint8Array(w * h * 3); for (let i = 0; i < w * h; i++) rgb.fill(Math.round(255 * (0.8 * (i % w) / (w - 1) + 0.2 * ((i / w) | 0) / (h - 1))), i * 3, i * 3 + 3); return { w, h, rgb } }; // a diagonal ramp
    const rs = fitPhoto(ramp(400, 700), 540, 960), lumas = e => { const B = C.build(rs, { ...base, exposure: e }), out = []; for (let i = 0; i < B.gi.length; i++) out.push((0.2126 * B.col[i * 3] + 0.7152 * B.col[i * 3 + 1] + 0.0722 * B.col[i * 3 + 2]) * B.alpha[i]); return out.sort((a, b) => a - b) };
    const mean = a => a.reduce((s, v) => s + v, 0) / a.length, top = a => a.slice(Math.floor(a.length * 0.99)), at255 = a => a.filter(v => v >= 254.5).length / a.length;
    const lo = lumas(1), hi = lumas(2), d = lumas(1.25);
    T('exposure: 1.25 and 2 raise the mean glyph brightness over 1, step by step', () => mean(d) > mean(lo) * 1.08 && mean(hi) > mean(d) * 1.08);
    T('exposure 2: the brightest 1% stays unclipped (still graded, no more cells at pure white than at exposure 1)', () => { const t = top(hi); return t[t.length - 1] - t[0] > 3 && at255(hi) <= at255(lo) + 0.002 && hi.every(v => v <= 255) });
    T('--exposure outside 0.5 to 2 is refused in one line', () => { try { options({ exposure: '3' }) } catch (e) { return /exposure/.test(e.message) && !/\n/.test(e.message) } return false });
  }
  const refused = (a, want) => { try { options(a) } catch (e) { return want.test(e.message) && !/\n/.test(e.message) } return false };
  T('bad flags are refused in one line: charset, colour, motion, cols, size, loop', () => refused({ charset: 'emoji' }, /charset/) && refused({ color: 'palette:#zz0000,#fff' }, /colou?r/) && refused({ motion: 'spin' }, /motion/) && refused({ cols: '2' }, /cols/) && refused({ size: 'big' }, /size/) && refused({ loop: 'maybe' }, /loop/) && refused({ weight: 'heavy' }, /weight/));
  T('the defaults: 90 columns, exposure 1.7, bold glyphs', () => { const d = options({}); return d.cols === 90 && d.exposure === 1.7 && d.weight === 'bold' });
  T('a lens path that is not x,y>x,y is refused in one line', () => { try { options({ text: 'x', path: '0.2;0.3' }, 'lens') } catch (e) { return /path/.test(e.message) && !/\n/.test(e.message) } return false });
  // film.params and film.set
  const kinds = { portrait: base, lens: options({ text: 'a page of words', size: '540x960', cols: '50' }, 'lens') };
  for (const [kind, o] of Object.entries(kinds)) {
    const P = params(kind, o);
    T(`${kind}: params lists 3 to 6 settings, each named, typed, with a value and live marked`, () => P.length >= 3 && P.length <= 6 && P.every(p => p.name && p.label && ['number', 'choice', 'color', 'bool', 'text'].includes(p.type) && 'value' in p && typeof p.live === 'boolean' && (p.type !== 'number' || (p.min <= p.value && p.value <= p.max)) && (p.type !== 'choice' || p.options.includes(p.value))));
  }
  T('portrait: set({ cols: 90, motion: "rain" }) changes the grid and the motion', () => { const n = apply('portrait', base, { cols: 90, motion: 'rain' }), B = C.build(src, n); return B.g.cols === 90 && n.motion === 'rain' && !same(C.frame(B, 1, n), C.frame(B, 1, { ...n, motion: 'breathe' })) });
  T('set() refuses a bad value', () => { try { apply('portrait', base, { motion: 'spin' }) } catch { return true } return false });
  // the lens
  const lo = kinds.lens, L0 = (t, extra = {}) => { const g = C.lens(0, { ...lo, page: new Uint8Array(1), box: [0, 0, 0, 0], mass: 0 }), pg = C.typeset(lo.text, g.cols, g.rows); return { pg, L: C.lens(t, { ...lo, ...extra, page: pg.page, box: pg.box }) } };
  { const { pg, L } = L0(5, { mass: 0 }); T('lens: with no mass the page is the typeset text, unbent', () => L.glyph.every((v, i) => v === pg.page[i])) }
  { const { pg, L } = L0(5), cx = Math.round(((C.holeAt(lo.path, 5, lo.seconds)[0]) * L.cols)), cy = Math.round(C.holeAt(lo.path, 5, lo.seconds)[1] * L.rows);
    let near = 0, far = 0; for (let i = 0; i < L.glyph.length; i++) { const d = Math.hypot(i % L.cols - cx, (i / L.cols | 0) - cy), diff = L.glyph[i] !== pg.page[i]; if (d < 6) near += diff; else if (d > 30) far += diff }
    T('lens: the mass bends the letters near the hole and leaves far ones alone', () => near > 20 && far < near);
    T('lens: the same t gives the same frame (seekable)', () => { const b = L0(5).L; return b.glyph.every((v, i) => v === L.glyph[i]) && b.tone.every((v, i) => v === L.tone[i]) });
    T('lens: set({ mass }) changes the frame', () => { const h = L0(5, { mass: 2 }).L; return h.glyph.some((v, i) => v !== L.glyph[i]) }); }
  T('lens: the hole follows the path, from its first point to its last', () => { const a = C.holeAt([[0.1, 0.2], [0.9, 0.8]], 0, 8), b = C.holeAt([[0.1, 0.2], [0.9, 0.8]], 8, 8); return a[0] === 0.1 && a[1] === 0.2 && Math.abs(b[0] - 0.9) < 1e-9 && Math.abs(b[1] - 0.8) < 1e-9 });
  // in a browser: draw t = 1, jump, draw t = 1 again: the same pixels; and frame 0 equals t = seconds
  const { findBrowser, openPage } = await import('./browser.mjs');
  if (!findBrowser() || process.env.FILM_ENGINE === 'canvas') console.log('skip  browser seek check (no Chrome or Edge here)');
  else {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ascii test ')); try {
      const small = { ...base, W: 270, H: 480, cols: 40 }, pages = [['portrait', make('portrait', small, fitPhoto(halves(200, 300), 270, 480), path.join(dir, 'p'))], ['lens', make('lens', { ...lo, W: 270, H: 480, cols: 40 }, null, path.join(dir, 'l'))]];
      for (const [kind, f] of pages) {
        const b = await openPage(pathToFileURL(f).href, 270, 480);
        try {
          const shot = async t => { await b.run(`Promise.resolve(film.ready).then(() => film.draw(${t})).then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(1)))))`); return b.shot() };
          const a1 = await shot(1); await shot(4.2); const a2 = await shot(1);
          T(`${kind} in the browser: t = 1, a jump to 4.2, then t = 1 again gives the same pixels`, () => a1.equals(a2));
          if (kind === 'portrait') { const z = await shot(0), e = await shot(small.seconds); T('portrait in the browser: frame 0 equals the frame at t = seconds', () => z.equals(e)) }
          const before = await b.run('JSON.stringify(film.state())'); await b.run(`film.set(${kind === 'lens' ? '{ mass: 2.5 }' : '{ cols: 30 }'})`); const after = await b.run('JSON.stringify(film.state())'); const a3 = await shot(1);
          T(`${kind} in the browser: film.set() changes the state and the frame`, () => before !== after && !a3.equals(a1));
          if (kind === 'portrait') {
            const meanOf = buf => { const p = decodePng(buf), c = p.channels; let s = 0; for (let i = 0; i < p.width * p.height; i++) s += 0.2126 * p.data[i * c] + 0.7152 * p.data[i * c + 1] + 0.0722 * p.data[i * c + 2]; return s / (p.width * p.height) };
            const bold = meanOf(await shot(1)); await b.run(`film.set({ weight: 'normal' })`); const normal = meanOf(await shot(1));
            T(`portrait in the browser: bold glyphs carry more ink than normal ones (${(bold / normal).toFixed(2)} times)`, () => bold > normal * 1.15);
          }
          T(`${kind} in the browser: no page errors`, () => b.errors.length === 0);
        } finally { await b.close() }
      }
    } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
  }
  console.log(`ascii self-test: ${pass} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const [cmd, ...rest] = process.argv.slice(2);
  const usage = 'node scripts/ascii.mjs make <photo> --out <folder> | still <photo> --out art.png [--txt art.txt] | lens --text "<text or file>" --out <folder> | test';
  if (cmd === 'test') await selfTest();
  else if (cmd === 'make' || cmd === 'still') {
    const a = flags(rest, cmd), o = options(a), photo = a._[0]; if (!photo) fail('give a photo: ' + usage);
    if (cmd === 'make' && !a.out) fail('--out <folder> is needed: the page is written there as film.html');
    if (cmd === 'still' && !a.out && !a.txt) fail('--out art.png or --txt art.txt is needed');
    const src = fitPhoto(readPhoto(photo), o.W, o.H);
    if (cmd === 'make') { const f = make('portrait', o, src, a.out); console.log(`wrote ${f} (${o.cols} columns, ${o.motion}, ${o.seconds} s${o.loop ? ', loops' : ''})\nrender it: ${renderCmd(f, o)}`) }
    else {
      const B = C.build(src, o), t = num(a, 't', 0, 0, 1e6);
      if (a.txt) { fs.mkdirSync(path.dirname(path.resolve(a.txt)), { recursive: true }); fs.writeFileSync(a.txt, C.text(B, C.frame(B, t, o))); console.log(`wrote ${a.txt} (${B.g.cols} x ${B.g.rows} glyphs)`) }
      if (a.out) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ascii-still-')); try { const f = make('portrait', o, src, dir); fs.mkdirSync(path.dirname(path.resolve(a.out)), { recursive: true }); await shoot(f, o, t, a.out); console.log(`wrote ${a.out}`) } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) } }
    }
  } else if (cmd === 'lens') {
    const a = flags(rest, cmd), o = options(a, 'lens'); if (!a.out) fail('--out <folder> is needed: the page is written there as film.html');
    const f = make('lens', o, null, a.out); console.log(`wrote ${f} (mass ${o.mass}, ${o.path.length} path points, ${o.seconds} s)\nrender it: ${renderCmd(f, o)}`);
  } else fail(usage);
}
