#!/usr/bin/env node
// A grey-box blockout with a recorded camera move, for the camera-reference route (guides/ai-video.md, "Camera reference").
// A small JSON describes the room, the stand-ins, an optional foreground pillar and the camera path; this writes a headless
// Blender script, runs it, and gives back the camera-move mp4 (the video reference a model copies) and its first frame
// (the picture the start frame is painted over). Free: nothing here spends credits.
//   node scripts/blockout.mjs example > shot01.blockout.json        a filled-in example (the storybook test shot)
//   node scripts/blockout.mjs shot01.blockout.json [--out <folder>] [--dry]
//        writes <out>/blockout.py and blockout.plan.json, renders, and writes camera-move.mp4, first-frame.png, last-frame.png
//        --dry writes the script and the plan only (no Blender); BLENDER=<path> picks the Blender to run
//   node scripts/blockout.mjs check shot01.blockout.json [--json]      finds camera-path faults on the plan alone (no Blender), before any
//        render or prompt: the camera inside a box, a stand-in (a 0.25 m cylinder) or outside the room; the target or a stand-in's
//        head or feet leaving the frame (the target also within 5 % of an edge); an orbit centred more than 0.3 m off its stand-in;
//        a box or stand-in covering the target for over a third of the shot (the planned pillar excepted); the camera within 0.3 m
//        of a surface. Prints "ok: no faults in N frames" (exit 0) or one line per fault with its frames and a fix (exit 2)
//   node scripts/blockout.mjs paths                                    the camera paths and what each one is for
//   node scripts/blockout.mjs test                                     self-check (the maths always; a tiny render when Blender is installed)
//
// The JSON (every key but camera has a default; lengths in metres, angles in degrees, colours as #rrggbb):
//   { "size": [1280, 720], "fps": 24, "seconds": 8,
//     "room": { "w": 8, "d": 8, "h": 3, "walls": ["back", "left"], "window": { "wall": "back", "x": -0.6, "w": 1.2, "h": 1.5, "sill": 0.75 } },
//     "boxes": [ { "name": "table", "at": [0, 1.2, 0.45], "size": [1.8, 0.9, 0.9], "colour": "#664d33" } ],
//     "standins": [ { "name": "clockmaker", "at": [0.3, 1.95], "height": 1.6 } ],
//     "target": [0.3, 1.8, 1.0],                       what the camera looks at (default: the first stand-in's chest)
//     "pillar": { "at": "end", "gap": 0.4 },           a foreground pillar that fills the frame at the end (or "start") for a pillar wipe
//     "camera": { "path": "orbit", "lens": 35, "from": -35, "to": 28, "radius": 4.2, "height": 1.45, "ease": "in" } }
//   ease: inout (default), in, out or linear. With a pillar the default is "in" for one at the end and "out" for one at the start,
//   so the camera passes the pillar at full speed and the wipe takes a few frames instead of a second of plain wood.
// Built from (ideas only, in our own words, no code taken): alchaincyf/seedance-skill (MIT): check the blockout camera path for
//   geometry faults before writing the prompt; HaD0Yun/CozyClay (AGPL-3.0): browser previs with several cuts, the idea only.
import './oops.js';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';

const PATHS = {
  orbit: 'circles the target at one distance (from/to are angles; 0 is straight in front). The storybook move; reveals depth and sells the room as 3D.',
  'push-in': 'moves straight toward the target (from/to are distances). Builds attention on a face or an object.',
  'pull-out': 'moves straight away from the target (from/to are distances). Reveals where we are, or ends a scene.',
  truck: 'slides sideways past the scene, looking straight ahead (from/to are x offsets). Good with foreground objects passing.',
  pan: 'stands still and turns (from/to are angles the view swings through). A look around a room.',
  crane: 'rises or falls at one distance (from/to are heights). An opening or a closing.',
  static: 'does not move. For a held shot where only the character acts.'
};
const DEF = { size: [1280, 720], fps: 24, seconds: 8, camera: { path: 'orbit', lens: 35, ease: 'inout' } };
const CAM_DEF = {
  orbit: { from: -35, to: 28, radius: 4.2, height: 1.45 },
  'push-in': { from: 5, to: 2.2, angle: 0, height: 1.45 },
  'pull-out': { from: 2.2, to: 5, angle: 0, height: 1.45 },
  truck: { from: -1.5, to: 1.5, distance: 4, height: 1.45 },
  pan: { from: -30, to: 30, distance: 4, height: 1.45 },
  crane: { from: 0.6, to: 2.6, distance: 4.5, angle: 0 },
  static: { distance: 4, angle: 0, height: 1.45 }
};

const EXAMPLE = {
  about: 'Storybook test shot (2026-12-09): an old clockmaker behind his bench, slow orbit left to right, ending as a pillar crosses frame.',
  size: [1280, 720], fps: 24, seconds: 8,
  room: { w: 8, d: 8, h: 3, walls: ['back', 'left'], window: { wall: 'back', x: -0.6, w: 1.2, h: 1.5, sill: 0.75 } },
  boxes: [
    { name: 'table', at: [0, 1.2, 0.45], size: [1.8, 0.9, 0.9], colour: '#664d33' },
    { name: 'cloth', at: [0.2, 1.2, 0.92], size: [1.0, 0.7, 0.04], colour: '#b3140f' },
    { name: 'machine', at: [-0.6, 1.3, 1.05], size: [0.45, 0.25, 0.3], colour: '#1f1f1f' }
  ],
  standins: [{ name: 'clockmaker', at: [0.3, 1.95], height: 1.6 }],
  target: [0.3, 1.8, 1.0],
  pillar: { at: 'end', gap: 0.4 },
  camera: { path: 'orbit', lens: 35, from: -35, to: 28, radius: 4.2, height: 1.45 }
};

const rad = d => d * Math.PI / 180, r3 = v => v.map(x => Math.round(x * 1000) / 1000);
const ease = (t, k) => k === 'linear' ? t : k === 'in' ? t * t : k === 'out' ? 1 - (1 - t) * (1 - t) : t * t * (3 - 2 * t);
const hex = c => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); if (!m) return null; const n = parseInt(m[1], 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, 1].map(x => Math.round(x * 1000) / 1000) };

// horizontal field of view in radians (Blender's default 36 mm sensor, fitted to the longer side)
export function hfov(lens, w, h) { const big = 2 * Math.atan(18 / lens); return w >= h ? big : 2 * Math.atan(Math.tan(big / 2) * w / h) }

// fill defaults and check the numbers a model will accept (a reference video must be 2 to 30 s at 24 fps or more)
export function resolve(spec) {
  const s = JSON.parse(JSON.stringify(spec || {})), bad = [];
  s.size = s.size || DEF.size; s.fps = s.fps || DEF.fps; s.seconds = s.seconds || DEF.seconds;
  const p = (s.camera && s.camera.path) || 'orbit';
  if (!PATHS[p]) bad.push(`camera.path "${p}" is not one of: ${Object.keys(PATHS).join(', ')}`);
  s.camera = { ...DEF.camera, ...(CAM_DEF[p] || {}), ...(s.camera || {}), path: p };
  if (s.pillar && !(spec.camera && spec.camera.ease)) s.camera.ease = s.pillar.at === 'start' ? 'out' : 'in';
  if (!['inout', 'in', 'out', 'linear'].includes(s.camera.ease)) bad.push(`camera.ease "${s.camera.ease}" is not inout, in, out or linear`);
  if (s.fps < 24) bad.push(`fps ${s.fps}: reference videos need 24 fps or more`);
  if (s.seconds < 2 || s.seconds > 30) bad.push(`seconds ${s.seconds}: reference videos must be 2 to 30 s`);
  if (!Array.isArray(s.size) || s.size.length !== 2 || s.size.some(n => !(n >= 16))) bad.push('size must be [width, height] in pixels');
  s.standins = s.standins || []; s.boxes = s.boxes || [];
  for (const b of s.boxes) if (!Array.isArray(b.at) || b.at.length !== 3 || !Array.isArray(b.size) || b.size.length !== 3) bad.push(`box "${b.name || '?'}" needs at [x, y, z] and size [w, d, h]`);
  for (const b of [...s.boxes, ...s.standins]) if (b.colour && !hex(b.colour)) bad.push(`"${b.name || '?'}" colour ${b.colour} is not #rrggbb`);
  if (!s.target) { const c = s.standins[0]; s.target = c ? [c.at[0], c.at[1] - 0.15, (c.height || 1.6) * 0.62] : [0, 0, 1] }
  if (bad.length) throw new Error('The blockout JSON has problems:\n  ' + bad.join('\n  '));
  s.frames = Math.round(s.fps * s.seconds);
  return s;
}

// camera and look-at point for every frame, from the path preset
export function cameraPath(s) {
  const c = s.camera, T = s.target, n = s.frames, out = [];
  for (let f = 0; f < n; f++) {
    const t = ease(n === 1 ? 0 : f / (n - 1), c.ease), lerp = (a, b) => a + (b - a) * t;
    let pos, look = T;
    if (c.path === 'orbit') { const a = rad(lerp(c.from, c.to) - 90); pos = [T[0] + c.radius * Math.cos(a), T[1] + c.radius * Math.sin(a), c.height] }
    else if (c.path === 'push-in' || c.path === 'pull-out') { const a = rad(c.angle - 90), d = lerp(c.from, c.to); pos = [T[0] + d * Math.cos(a), T[1] + d * Math.sin(a), c.height] }
    else if (c.path === 'truck') { const x = lerp(c.from, c.to); pos = [T[0] + x, T[1] - c.distance, c.height]; look = [T[0] + x, T[1], T[2]] }
    else if (c.path === 'pan') { pos = [T[0], T[1] - c.distance, c.height]; const a = rad(lerp(c.from, c.to)); look = [pos[0] + Math.sin(a) * c.distance, pos[1] + Math.cos(a) * c.distance, T[2]] }
    else if (c.path === 'crane') { const a = rad(c.angle - 90); pos = [T[0] + c.distance * Math.cos(a), T[1] + c.distance * Math.sin(a), lerp(c.from, c.to)] }
    else { const a = rad(c.angle - 90); pos = [T[0] + c.distance * Math.cos(a), T[1] + c.distance * Math.sin(a), c.height] }
    out.push({ pos: r3(pos), look: r3(look) });
  }
  return out;
}

// a square pillar on the line from the camera to what it looks at, wide enough to cover the whole frame at that frame
export function pillarFor(s, cams) {
  if (!s.pillar) return null;
  const P = s.pillar, k = P.at === 'start' ? cams[0] : cams[cams.length - 1], gap = P.gap || 0.4;
  const dx = k.look[0] - k.pos[0], dy = k.look[1] - k.pos[1], L = Math.hypot(dx, dy) || 1;
  if (gap >= L) throw new Error(`pillar.gap ${gap} m is past the target (${L.toFixed(2)} m away): use a smaller gap`);
  const width = 2 * gap * Math.tan(hfov(s.camera.lens, s.size[0], s.size[1]) / 2) * 1.25, h = (s.room && s.room.h) || 3.2;
  return { name: 'pillar', at: r3([k.pos[0] + dx / L * gap, k.pos[1] + dy / L * gap, h / 2]), size: r3([width, width, h]), colour: P.colour || '#402e1f', when: P.at === 'start' ? 'start' : 'end' };
}

// floor, walls and a window gap with a bright pane, from the room card
export function roomBoxes(R) {
  if (!R) return [];
  const w = R.w || 8, d = R.d || 8, h = R.h || 3, t = 0.2, wall = '#8c806b', out = [{ name: 'floor', at: [0, 0, -0.05], size: [w, d, 0.1], colour: '#594733' }];
  const W = R.window, walls = R.walls || ['back', 'left'];
  for (const side of walls) {
    const along = side === 'back' ? w : d, mk = (a0, a1, z0, z1, nm) => {
      const c = (a0 + a1) / 2, len = a1 - a0, z = (z0 + z1) / 2, zh = z1 - z0;
      if (len <= 0 || zh <= 0) return;
      if (side === 'back') out.push({ name: nm, at: [c, d / 2, z], size: [len, t, zh], colour: wall });
      else out.push({ name: nm, at: [side === 'left' ? -w / 2 : w / 2, c, z], size: [t, len, zh], colour: wall });
    };
    if (W && (W.wall || 'back') === side) {
      const x0 = (W.x || 0) - (W.w || 1.2) / 2, x1 = (W.x || 0) + (W.w || 1.2) / 2, s0 = W.sill ?? 0.75, s1 = s0 + (W.h || 1.5);
      mk(-along / 2, x0, 0, h, `wall_${side}_a`); mk(x1, along / 2, 0, h, `wall_${side}_b`); mk(x0, x1, 0, s0, `wall_${side}_low`); mk(x0, x1, s1, h, `wall_${side}_top`);
      const cx = (x0 + x1) / 2, cz = (s0 + s1) / 2;
      out.push(side === 'back' ? { name: 'window_light', at: [cx, d / 2 + 0.15, cz], size: [x1 - x0, 0.05, s1 - s0], colour: '#fff2cc' }
        : { name: 'window_light', at: [side === 'left' ? -w / 2 - 0.15 : w / 2 + 0.15, cx, cz], size: [0.05, x1 - x0, s1 - s0], colour: '#fff2cc' });
    } else mk(-along / 2, along / 2, 0, h, `wall_${side}`);
  }
  return out.map(b => ({ ...b, at: r3(b.at), size: r3(b.size) }));
}

// when the pillar starts to enter the frame and when it covers it whole (0-based frames), seen from above:
// covered when the pillar's near half-width spans the whole view, clear when its far corners are outside it
export function wipe(P) {
  if (!P.pillar) return null;
  const half = hfov(P.lens, P.size[0], P.size[1]) / 2, w = P.pillar.size[0], at = P.pillar.at;
  const state = c => {
    const vx = c.look[0] - c.pos[0], vy = c.look[1] - c.pos[1], px = at[0] - c.pos[0], py = at[1] - c.pos[1], dist = Math.hypot(px, py);
    let b = Math.atan2(py, px) - Math.atan2(vy, vx); b = Math.atan2(Math.sin(b), Math.cos(b));
    const inner = Math.atan2(w / 2, dist), outer = Math.asin(Math.min(1, w * 0.7072 / dist));
    if (Math.abs(b) > Math.PI / 2) return 'clear';
    return inner - Math.abs(b) >= half ? 'covered' : Math.abs(b) - outer >= half ? 'clear' : 'partly';
  };
  const S = P.cams.map(state), n = S.length;
  if (P.pillar.when === 'start') { const covered = S.lastIndexOf('covered'), clear = S.indexOf('clear', Math.max(0, covered)); return { covered, clear, ok: S[0] === 'covered' && clear > 0 } }
  const covered = S.indexOf('covered'), clear = S.lastIndexOf('clear', covered < 0 ? n - 1 : covered); return { clear, covered, ok: S[n - 1] === 'covered' && covered > 0 };
}

export function plan(spec) {
  const s = resolve(spec), cams = cameraPath(s), pillar = pillarFor(s, cams);
  const boxes = [...roomBoxes(s.room), ...s.boxes.map(b => ({ ...b, colour: b.colour || '#999999' })), ...(pillar ? [pillar] : [])];
  const standins = s.standins.map(c => ({ name: c.name || 'standin', at: c.at, height: c.height || 1.6, colour: c.colour || '#b3b3b8' }));
  return { size: s.size, fps: s.fps, seconds: s.seconds, frames: s.frames, lens: s.camera.lens, camera: s.camera, target: s.target, boxes, standins, pillar, cams };
}
const withWipe = P => (P.wipe = wipe(P), P);

// ---- check: geometry faults on the plan alone (no Blender), frame by frame, before anything is rendered or prompted ----
const STAND_R = 0.25, NEAR = 0.3;
const sub = (p, q) => p.map((x, i) => x - q[i]), dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l) };
const inBox = (p, b) => [0, 1, 2].every(i => Math.abs(p[i] - b.at[i]) < b.size[i] / 2);
const boxDist = (p, b) => Math.hypot(...[0, 1, 2].map(i => Math.max(0, Math.abs(p[i] - b.at[i]) - b.size[i] / 2)));
const axisDist = (p, c) => Math.hypot(p[0] - c.at[0], p[1] - c.at[1]);
const inCyl = (p, c) => axisDist(p, c) < STAND_R && p[2] >= 0 && p[2] <= c.height;
const cylDist = (p, c) => Math.hypot(Math.max(0, axisDist(p, c) - STAND_R), Math.max(0, -p[2], p[2] - c.height));
// does the segment p -> q pass through the box (slab test), leaving out its two ends
function segBox(p, q, b) {
  let t0 = 0.02, t1 = 0.98;
  for (let i = 0; i < 3; i++) {
    const d = q[i] - p[i], lo = b.at[i] - b.size[i] / 2, hi = b.at[i] + b.size[i] / 2;
    if (Math.abs(d) < 1e-9) { if (p[i] < lo || p[i] > hi) return false; continue }
    let u = (lo - p[i]) / d, v = (hi - p[i]) / d; if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return false;
  }
  return true;
}
const segCyl = (p, q, c) => { for (let k = 1; k < 48; k++) { const t = 0.02 + 0.96 * k / 48; if (inCyl(p.map((x, i) => x + (q[i] - x) * t), c)) return true } return false };

// where a point lands in the picture: [-1, 1] across and up is inside the frame; null when it is behind the camera.
// The lens is fitted like Blender's 36 x 24 full-frame back: 36 mm across the longer side, scaled to the output aspect.
export function project(cam, p, lens, w, h) {
  const f = unit(sub(cam.look, cam.pos)), r = unit(cross(f, [0, 0, 1])), u = cross(r, f), v = sub(p, cam.pos), z = dot(v, f);
  if (z <= 0.01) return null;
  const tx = Math.tan(hfov(lens, w, h) / 2), ty = tx * h / w;
  return [dot(v, r) / z / tx, dot(v, u) / z / ty];
}

export function check(spec) {
  const P = plan(spec), c = P.camera, n = P.frames, T = P.target, room = spec && spec.room ? { w: spec.room.w || 8, d: spec.room.d || 8, h: spec.room.h || 3 } : null;
  const param = { orbit: 'radius', 'push-in': 'to distance', 'pull-out': 'from distance', truck: 'distance', pan: 'distance', crane: 'distance', static: 'distance' }[c.path];
  const backOff = dl => c.path === 'orbit' ? `make the radius ${(c.radius + dl).toFixed(1)} m or more` : c.path === 'push-in' ? `end the push-in at ${(c.to + dl).toFixed(1)} m or more` : c.path === 'pull-out' ? `start the pull-out at ${(c.from + dl).toFixed(1)} m or more` : `move the camera ${dl.toFixed(2)} m further back (a larger ${param})`;
  const solid = P.boxes.filter(b => b.name !== 'pillar' && b.name !== 'window_light');
  const subj = P.standins.slice().sort((p, q) => axisDist(T, p) - axisDist(T, q))[0] || null;
  const chest = s => `"target": [${r3([s.at[0], s.at[1] - 0.15, s.height * 0.62]).join(', ')}]`;
  const hits = new Map(), hit = (f, key, kind, what, fix, score = 0) => {
    if (!hits.has(key)) hits.set(key, []); hits.get(key).push({ f, kind, what, fix, score });
  };
  const seen = P.standins.map(() => false), firstIn = [];
  const occl = new Map();
  for (let f = 0; f < n; f++) {
    const k = P.cams[f], p = k.pos; let inside = false;
    // the camera inside something, or outside the room
    for (const b of P.boxes) if (b.name !== 'window_light' && inBox(p, b)) {
      inside = true; const top = b.at[2] + b.size[2] / 2;
      if (b.name === 'floor') hit(f, 'in:floor', 'outside-room', 'the camera is below the floor', 'raise the camera to 0.3 m or more');
      else if (/^wall_/.test(b.name)) hit(f, 'in:' + b.name, 'inside-box', `the camera goes through the wall "${b.name}"`, `shorten the ${param} so the camera stays in the room`);
      else hit(f, 'in:' + b.name, 'inside-box', `the camera is inside the box "${b.name}"`, top < 2.2 ? `raise the camera to ${(top + NEAR).toFixed(1)} m, or change the ${param} so the path misses it` : `change the ${param} so the path misses it`);
    }
    for (const s of P.standins) if (inCyl(p, s)) {
      inside = true; const dl = STAND_R + NEAR - axisDist(p, s);
      hit(f, 'in:' + s.name, 'too-close', `the camera is too close to the stand-in "${s.name}" (inside its body, ${axisDist(p, s).toFixed(2)} m from its middle)`, backOff(dl), dl);
    }
    if (room) {
      const out = p[2] > room.h ? ['above', `the camera is outside the room (above the ${room.h} m ceiling)`, c.path === 'crane' ? `lower the camera: end the crane at ${(room.h - NEAR).toFixed(1)} m or less` : `lower the camera to ${(room.h - NEAR).toFixed(1)} m or less`]
        : Math.abs(p[0]) > room.w / 2 || Math.abs(p[1]) > room.d / 2 ? ['side', 'the camera is outside the room (past its walls)', `shorten the ${param} so the camera stays inside the ${room.w} x ${room.d} m room`] : null;
      if (out) { inside = true; hit(f, 'out:' + out[0], 'outside-room', out[1], out[2]) }
    }
    // closer than 0.3 m to a surface (a near-clip, or the lens through a wall)
    if (!inside) {
      for (const b of solid) { const d = boxDist(p, b); if (d < NEAR) { const top = b.at[2] + b.size[2] / 2; hit(f, 'near:' + b.name, 'too-close', `the camera passes ${d.toFixed(2)} m from the ${b.name} (too close: under ${NEAR} m clips the lens)`, b.name === 'floor' || p[2] >= top ? `raise the camera to ${(top + NEAR).toFixed(1)} m` : /^wall_/.test(b.name) ? `shorten the ${param} by ${(NEAR - d).toFixed(2)} m` : `move the path ${(NEAR - d).toFixed(2)} m clear of the ${b.name} (change the ${param})`, NEAR - d) } }
      for (const s of P.standins) { const d = cylDist(p, s); if (d < NEAR) hit(f, 'near:' + s.name, 'too-close', `the camera passes ${d.toFixed(2)} m from the stand-in "${s.name}" (too close: under ${NEAR} m)`, backOff(NEAR - d), NEAR - d) }
    }
    // the subject in the picture (a pan only turns about the target, so the target is not held there)
    if (c.path !== 'pan') {
      const q = project(k, T, P.lens, P.size[0], P.size[1]), m = q ? Math.max(Math.abs(q[0]), Math.abs(q[1])) : 9;
      const fx = c.path === 'truck' ? 'shorten the truck (from/to) or step back (a larger distance)' : 'aim the camera at the target';
      if (m > 1) hit(f, 'target-out', 'subject-out', 'the target leaves the frame', fx);
      else if (m > 0.9) hit(f, 'target-edge', 'subject-edge', 'the target is within 5 % of the frame edge', fx);
      P.standins.forEach((s, i) => {
        const head = project(k, [s.at[0], s.at[1], s.height * 0.875], P.lens, P.size[0], P.size[1]), feet = project(k, [s.at[0], s.at[1], 0], P.lens, P.size[0], P.size[1]);
        const isIn = v => v && Math.abs(v[0]) <= 1 && Math.abs(v[1]) <= 1, sideOut = v => !v || Math.abs(v[0]) > 1;
        if (f === 0) firstIn[i] = isIn(head) || isIn(feet);
        if (s !== subj && !firstIn[i]) return; // a stand-in out of the shot from the start is off screen by plan
        const fix = `aim at the stand-in's chest (${chest(s)}) or pull the camera back`;
        if (!isIn(head)) hit(f, 'head:' + s.name, 'subject-out', `the head of "${s.name}" leaves the frame`, fix);
        if (sideOut(feet)) hit(f, 'feet:' + s.name, 'subject-out', `"${s.name}" leaves the frame at the side`, fix);
      });
    }
    // something between the camera and the target (the planned pillar is meant to)
    for (const b of solid) if (b.name !== 'floor' && !inBox(T, b) && segBox(p, T, b)) occl.set(b.name, [...(occl.get(b.name) || []), f]);
    for (const s of P.standins) if (!inCyl(T, s) && segCyl(p, T, s)) occl.set(s.name, [...(occl.get(s.name) || []), f]);
  }
  if (c.path === 'orbit' && subj && axisDist(T, subj) > NEAR) {
    hit(0, 'off-centre', 'off-centre', `the orbit is off-centre: it circles a point ${axisDist(T, subj).toFixed(2)} m from "${subj.name}", so the subject drifts across the frame`, `aim at the stand-in's chest: ${chest(subj)}`);
    hits.get('off-centre')[0].to = n - 1; // the whole shot
  }
  const faults = [];
  for (const [, hs] of hits) {
    let run = [hs[0]];
    const flush = () => { const w = run.reduce((x, y) => y.score > x.score ? y : x); faults.push({ kind: w.kind, from: run[0].f + 1, to: (run.at(-1).to ?? run.at(-1).f) + 1, what: w.what, fix: w.fix }) };
    for (const h of hs.slice(1)) { if (h.f === run.at(-1).f + 1) run.push(h); else { flush(); run = [h] } }
    flush();
  }
  for (const [name, fs_] of occl) if (fs_.length > n / 3) {
    const b = solid.find(x => x.name === name), top = b ? b.at[2] + b.size[2] / 2 : (P.standins.find(x => x.name === name) || {}).height;
    faults.push({ kind: 'covered', from: fs_[0] + 1, to: fs_.at(-1) + 1, what: `"${name}" stands between the camera and the target on ${fs_.length} of ${n} frames`, fix: top && top < 2.2 ? `raise the camera to ${(top + 0.5).toFixed(1)} m to see over it, or move the camera sideways` : `move the camera sideways or move "${name}"` });
  }
  return { frames: n, fps: P.fps, faults: faults.sort((x, y) => x.from - y.from) };
}
const faultLine = (f, fps) => `${f.from === f.to ? 'frame ' + f.from : `frames ${f.from}-${f.to}`} (${((f.from - 1) / fps).toFixed(2)}-${((f.to - 1) / fps).toFixed(2)} s): ${f.what}. Fix: ${f.fix}`;

// the Blender script: every number is baked in, so the .py alone rebuilds the shot
export function python(P, framesDir) {
  const J = x => JSON.stringify(x);
  return `# Grey-box blockout written by Odysseus scripts/blockout.mjs. Run: blender -b --factory-startup -P blockout.py
import bpy, json
P = json.loads(${J(JSON.stringify({ size: P.size, fps: P.fps, frames: P.frames, lens: P.lens, boxes: P.boxes.map(b => ({ ...b, colour: hex(b.colour) })), standins: P.standins.map(c => ({ ...c, colour: hex(c.colour) })), cams: P.cams }))})
OUT = ${J(framesDir.replace(/\\/g, '/') + '/f_')}
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'BLENDER_WORKBENCH'
sh = sc.display.shading
sh.light = 'STUDIO'; sh.color_type = 'OBJECT'; sh.show_shadows = True; sh.show_cavity = True
sc.render.resolution_x, sc.render.resolution_y = P['size']
sc.render.resolution_percentage = 100
sc.render.fps = P['fps']
sc.frame_start, sc.frame_end = 1, P['frames']
sc.render.image_settings.file_format = 'PNG'
sc.render.filepath = OUT
for b in P['boxes']:
    bpy.ops.mesh.primitive_cube_add(location=b['at'])
    o = bpy.context.object; o.name = b['name']; o.scale = [v / 2 for v in b['size']]; o.color = b['colour']
for c in P['standins']:
    h = c['height']; x, y = c['at']
    bpy.ops.mesh.primitive_cylinder_add(radius=h * 0.16, depth=h * 0.75, location=(x, y, h * 0.375)); o = bpy.context.object; o.name = c['name'] + '_body'; o.color = c['colour']
    bpy.ops.mesh.primitive_uv_sphere_add(radius=h * 0.11, location=(x, y, h * 0.875)); o = bpy.context.object; o.name = c['name'] + '_head'; o.color = c['colour']
look = bpy.data.objects.new('look', None); sc.collection.objects.link(look)
cd = bpy.data.cameras.new('cam'); cd.lens = P['lens']; cd.clip_start = 0.05
cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); sc.camera = cam
k = cam.constraints.new('TRACK_TO'); k.target = look; k.track_axis = 'TRACK_NEGATIVE_Z'; k.up_axis = 'UP_Y'
for f, c in enumerate(P['cams'], start=1):
    cam.location = c['pos']; cam.keyframe_insert('location', frame=f)
    look.location = c['look']; look.keyframe_insert('location', frame=f)
bpy.ops.render.render(animation=True)
`;
}

function findBlender() {
  if (process.env.BLENDER) return process.env.BLENDER;
  const which = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['blender'], { encoding: 'utf8' });
  if (which.status === 0 && which.stdout.trim()) return which.stdout.trim().split(/\r?\n/)[0];
  if (process.platform === 'win32') { const d = 'C:/Program Files/Blender Foundation'; try { return fs.readdirSync(d).sort().reverse().map(v => path.join(d, v, 'blender.exe')).find(f => fs.existsSync(f)) || null } catch { return null } }
  for (const f of ['/Applications/Blender.app/Contents/MacOS/Blender', '/snap/bin/blender']) if (fs.existsSync(f)) return f;
  return null;
}

// write the script and plan; with Blender, render and encode. Returns what it made.
export function build(spec, out, { dry = false } = {}) {
  const P = withWipe(plan(spec)); fs.mkdirSync(out, { recursive: true });
  const framesDir = path.join(out, 'frames'), py = path.join(out, 'blockout.py');
  fs.writeFileSync(py, python(P, path.resolve(framesDir)));
  fs.writeFileSync(path.join(out, 'blockout.plan.json'), JSON.stringify({ ...P, cams: undefined, first: P.cams[0], last: P.cams.at(-1) }, null, 2));
  if (dry) return { P, py };
  const bl = findBlender(); if (!bl) throw new Error('Blender is not installed or not found. Install it from blender.org (free), or set BLENDER=<path to blender>. --dry writes blockout.py without it.');
  fs.rmSync(framesDir, { recursive: true, force: true }); fs.mkdirSync(framesDir, { recursive: true });
  const r = spawnSync(bl, ['-b', '--factory-startup', '-P', py], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const got = fs.readdirSync(framesDir).filter(f => /^f_\d+\.png$/.test(f)).sort();
  if (r.status !== 0 || got.length !== P.frames) throw new Error(`Blender rendered ${got.length} of ${P.frames} frames. Its last words:\n${String(r.stderr || r.stdout || '').trim().split('\n').slice(-8).join('\n')}`);
  const mp4 = path.join(out, 'camera-move.mp4'), first = path.join(out, 'first-frame.png'), last = path.join(out, 'last-frame.png');
  const e = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(P.fps), '-i', path.join(framesDir, 'f_%04d.png'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-r', String(P.fps), mp4], { encoding: 'utf8' });
  if (e.error || e.status !== 0) throw new Error('ffmpeg could not make the mp4: ' + (e.error ? e.error.message : e.stderr));
  fs.copyFileSync(path.join(framesDir, got[0]), first); fs.copyFileSync(path.join(framesDir, got.at(-1)), last);
  // a pillar at the start hides the first frame: the start picture is painted over the first clear frame instead
  const clear = P.wipe && P.pillar.when === 'start' && P.wipe.clear > 0 ? path.join(out, 'clear-frame.png') : null;
  if (clear) fs.copyFileSync(path.join(framesDir, got[P.wipe.clear]), clear);
  fs.rmSync(framesDir, { recursive: true, force: true });
  return { P, py, mp4, first, last, clear };
}

const NEXT = P => [
  'Next (guides/ai-video.md, "Camera reference"):',
  (P.pillar && P.pillar.when === 'start' ? '  1. Open clear-frame.png and first-frame.png. The framing of clear-frame.png is the framing of the start picture' : '  1. Open first-frame.png and last-frame.png. The framing of the first is the framing of the start frame') + (P.pillar ? `; the pillar must fill the ${P.pillar.when === 'start' ? 'first' : 'last'} frame (the wipe point).` : '.'),
  `  2. Paint the start frame over ${P.pillar && P.pillar.when === 'start' ? 'clear-frame.png (the first frame the pillar has left)' : 'first-frame.png'} with the character sheet and the location card (an image model that takes references). Approve the face first (the face gate).`,
  '  3. Seedance 2.5 with the start frame and the character sheet as image references and camera-move.mp4 as the video reference; the prompt says what each controls. State the price and run spend.mjs --check before it.',
  '     Or free, on your own graphics card: node scripts/local.mjs run --template camera --image <start frame> --camera camera-move.mp4 (a depth control: first node scripts/local.mjs run --template depth --video camera-move.mp4; guides/local-ai.md, "Acting it yourself")'
];

const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i < 0 ? null : a.splice(i, 2)[1] }, flag = k => { const i = a.indexOf(k); if (i < 0) return false; a.splice(i, 1); return true };
const main = !!process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url));
if (main) {
  if (a[0] === 'test') await selfTest();
  else if (a[0] === 'example') console.log(JSON.stringify(EXAMPLE, null, 2));
  else if (a[0] === 'check') {
    const json = flag('--json'), f = a[1];
    if (!f) { console.error('Use: node scripts/blockout.mjs check <shot.blockout.json> [--json]'); process.exit(1) }
    if (!fs.existsSync(f)) { console.error(`blockout check: file not found: ${f}`); process.exit(1) }
    let r; try { r = check(JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, ''))) } catch (e) { console.error('blockout check: ' + String(e.message).replace(/:?\s*\n\s*/g, ': ').replace(/\.$/, '')); process.exit(1) }
    if (json) console.log(JSON.stringify(r.faults, null, 2));
    else if (!r.faults.length) console.log(`ok: no faults in ${r.frames} frames`);
    else for (const x of r.faults) console.log(faultLine(x, r.fps));
    process.exit(r.faults.length ? 2 : 0);
  }
  else if (a[0] === 'paths') for (const [k, v] of Object.entries(PATHS)) console.log(`${k.padEnd(9)} ${v}  Defaults: ${JSON.stringify(CAM_DEF[k])}`);
  else if (a[0] && fs.existsSync(a[0])) {
    const out = arg('--out') || path.join(path.dirname(path.resolve(a[0])), 'blockout'), dry = flag('--dry');
    const spec = JSON.parse(fs.readFileSync(a[0], 'utf8')), r = build(spec, out, { dry });
    console.log(dry ? `Wrote ${r.py} and blockout.plan.json (no render: --dry).` : `Made ${r.mp4} (${r.P.seconds} s, ${r.P.fps} fps, ${r.P.size.join('x')}), first-frame.png and last-frame.png in ${out}.`);
    const W = r.P.wipe, sec = f => (f / r.P.fps).toFixed(2) + ' s';
    console.log(`Camera: ${r.P.camera.path}, ${r.P.lens} mm, ease ${r.P.camera.ease}.`);
    if (W) console.log(`Pillar: ${r.P.pillar.size[0]} m wide at ${r.P.pillar.at.slice(0, 2).join(', ')}. ` + (r.P.pillar.when === 'start' ? `It covers the frame to ${sec(W.covered)} and is gone by ${sec(W.clear)}.` : `It starts to enter at ${sec(W.clear)} and covers the frame from ${sec(W.covered)}.`) + (W.ok ? '' : ' WARNING: it never covers the whole frame; move it closer (a smaller gap) or widen it.'));
    if (!dry) console.log(NEXT(r.P).join('\n'));
  } else { console.error('Use: node scripts/blockout.mjs <shot.blockout.json> [--out folder] [--dry] | check <shot.blockout.json> [--json] | example | paths | test'); process.exit(1) }
}

async function selfTest() {
  const ok = (c, m) => { if (!c) { console.error('FAIL ' + m); process.exit(1) } };
  const P = plan(EXAMPLE), T = P.target, d = c => Math.hypot(c.pos[0] - T[0], c.pos[1] - T[1]);
  ok(P.frames === 192 && P.cams.length === 192, '8 s at 24 fps is 192 frames');
  ok(P.cams.every(c => Math.abs(d(c) - 4.2) < 0.01), 'an orbit keeps its radius on every frame (an arc, not a straight chord)');
  ok(P.cams[0].pos[0] < T[0] && P.cams.at(-1).pos[0] > T[0], 'the orbit goes left to right');
  ok(Math.abs(P.cams[1].pos[0] - P.cams[0].pos[0]) < Math.abs(P.cams[96].pos[0] - P.cams[95].pos[0]), 'the move eases in');
  const step = i => Math.hypot(P.cams[i].pos[0] - P.cams[i - 1].pos[0], P.cams[i].pos[1] - P.cams[i - 1].pos[1]);
  ok(step(191) > step(96), 'with a pillar at the end the camera reaches it at full speed (a quick wipe, not a slow stop behind it)');
  const W = wipe(P); ok(W.ok && W.covered <= 191 && W.covered - W.clear <= 18 && W.clear > 150, 'the end wipe crosses in under 0.75 s (a safe bound), in the last second (clear ' + W.clear + ', covered ' + W.covered + ')');
  const S = { ...EXAMPLE, pillar: { at: 'start' }, camera: { ...EXAMPLE.camera, from: 28, to: -35 } }, WS = wipe(plan(S));
  ok(plan(S).camera.ease === 'out' && WS.ok && WS.covered >= 0 && WS.clear - WS.covered <= 18 && WS.clear < 40, 'a start pillar covers the first frame and clears early (covered ' + WS.covered + ', clear ' + WS.clear + ')');
  const L = P.cams.at(-1), pl = P.pillar, gap = Math.hypot(pl.at[0] - L.pos[0], pl.at[1] - L.pos[1]);
  const need = 2 * gap * Math.tan(hfov(35, 1280, 720) / 2);
  ok(Math.abs(gap - 0.4) < 0.01 && pl.size[0] >= need, 'the pillar sits 0.4 m in front of the last camera and is wider than the frame there');
  const v = plan({ ...EXAMPLE, size: [720, 1280] }); ok(v.pillar.size[0] < pl.size[0], 'a vertical frame needs a narrower pillar');
  const push = plan({ ...EXAMPLE, pillar: null, camera: { path: 'push-in' } }); ok(d(push.cams[0]) > d(push.cams.at(-1)) && Math.abs(d(push.cams.at(-1)) - 2.2) < 0.01, 'a push-in closes in');
  const pan = plan({ ...EXAMPLE, pillar: null, camera: { path: 'pan' } }); ok(pan.cams.every(c => c.pos.join() === pan.cams[0].pos.join()) && pan.cams[0].look[0] < pan.cams.at(-1).look[0], 'a pan stands still and turns');
  const cr = plan({ ...EXAMPLE, pillar: null, camera: { path: 'crane', from: 0.5, to: 3 } }); ok(cr.cams[0].pos[2] === 0.5 && cr.cams.at(-1).pos[2] === 3, 'a crane rises');
  ok(roomBoxes(EXAMPLE.room).filter(b => /^wall_back/.test(b.name)).length === 4 && roomBoxes(EXAMPLE.room).some(b => b.name === 'window_light'), 'the back wall is built around the window');
  for (const [bad, why] of [[{ fps: 12 }, 'fps'], [{ seconds: 40 }, 'seconds'], [{ camera: { path: 'whip' } }, 'path'], [{ boxes: [{ name: 'x', at: [0, 0] }] }, 'box'], [{ pillar: { gap: 9 } }, 'gap']]) {
    let threw = false; try { plan({ ...EXAMPLE, ...bad }) } catch { threw = true } ok(threw, 'refuses a bad ' + why);
  }
  const K = o => check({ ...EXAMPLE, pillar: null, ...o }).faults, has = (fl, kind, re) => fl.some(x => x.kind === kind && re.test(x.what) && x.fix);
  ok(check(EXAMPLE).faults.length === 0, 'check: the example shot has no faults (got ' + JSON.stringify(check(EXAMPLE).faults[0]) + ')');
  ok(has(K({ camera: { path: 'orbit', from: -20, to: 20, radius: 0.6, height: 0.6 } }), 'inside-box', /table/), 'check: an orbit through the table is inside a box');
  ok(has(K({ target: [0.3, 1.95, 1.4], camera: { path: 'push-in', from: 3, to: 0.1, height: 1.4 } }), 'too-close', /clockmaker/), 'check: a push-in to 0.1 m from the face is too close');
  ok(has(K({ target: [1.3, 1.95, 1.0] }), 'off-centre', /clockmaker/), 'check: an orbit 1 m off the stand-in is off-centre');
  ok(has(K({ camera: { path: 'crane', from: 1, to: 4 } }), 'outside-room', /ceiling/), 'check: a crane through the ceiling is outside the room');
  ok(has(K({ boxes: [{ name: 'shelf', at: [0.3, 0, 1.2], size: [1.5, 0.3, 2.4] }], camera: { path: 'static' } }), 'covered', /shelf/), 'check: a tall shelf between camera and target covers it');
  ok(has(K({ camera: { path: 'truck', from: -3, to: 3, distance: 2 } }), 'subject-out', /target/), 'check: a wide truck loses the target');
  ok(/TRACK_TO/.test(python(P, '/tmp/x')) && /cams/.test(python(P, '/tmp/x')), 'the Blender script carries the camera keys');
  const bl = findBlender(), ff = spawnSync('ffmpeg', ['-version']).status === 0;
  if (bl && ff) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'blockout-test-'));
    const r = build({ ...EXAMPLE, size: [128, 72], seconds: 2, fps: 24 }, tmp);
    const probe = spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames,width,height', '-of', 'csv=p=0', r.mp4], { encoding: 'utf8' }).stdout.trim();
    ok(probe === '128,72,48', 'the render makes a 48-frame 128x72 mp4 (got ' + probe + ')');
    ok(fs.statSync(r.first).size > 0 && fs.statSync(r.last).size > 0 && !fs.existsSync(path.join(tmp, 'frames')), 'first and last frames kept, the frame folder cleaned up');
    fs.rmSync(tmp, { recursive: true, force: true });
    console.log('blockout self-test: ok (with a real 2 s render in ' + path.basename(path.dirname(bl)) + ')');
  } else console.log('blockout self-test: ok (maths only; ' + (bl ? 'ffmpeg' : 'Blender') + ' not found, so no render)');
}
